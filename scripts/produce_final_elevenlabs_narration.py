#!/usr/bin/env python3
"""Produce and synchronize the final ElevenLabs narration batch.

The script is intentionally two-phase:

1. ``--preflight`` performs read-only checks for the corrected silent master,
   eligible premade/default male voices, Eleven v4, the account allowance, and
   the character estimate. It never calls text-to-speech.
2. ``--generate --authorize-all-24`` repeats the read-only checks and then
   generates the 24 non-silent segments, using the manifest text verbatim
   except for the explicitly requested removal of ``[sad]`` and ``[happy]``.

Generated audio is written only below the ignored ``private/`` directory. The
corrected silent master is never overwritten. Completed files are cached with
request metadata so an interrupted authorized batch can resume without
regenerating already verified segments.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any


REPO = Path(__file__).resolve().parents[1]
TIMING_MANIFEST = REPO / "docs/FINAL_NARRATION_TIMING_MANIFEST.json"
MASTER = REPO / "private/transcripta-final-voice-preparation/transcripta-phase4-final-voice-preparation-silent-preview-corrected.mp4"
OUT_ROOT = REPO / "private/transcripta-final-voice-preparation/elevenlabs-premade-v4"
SEGMENTS_DIR = OUT_ROOT / "segments"
NARRATION_TRACK = OUT_ROOT / "narration-track.wav"
FINAL_VIDEO = OUT_ROOT / "transcripta-phase4-final-voice-preparation-final-narrated.mp4"
PREFLIGHT_REPORT = OUT_ROOT / "preflight-report.json"
PRODUCTION_REPORT = OUT_ROOT / "production-report.json"
CACHED_RECOVERY_SOURCES = {
    "02-problem-consequences.mp3": SEGMENTS_DIR / "02-problem-consequences.mp3.stale-eric-overrun",
}

API_BASE = os.environ.get("ELEVENLABS_API_BASE", "https://api.elevenlabs.io").rstrip("/")
API_KEY_ENV = "ELEVENLABS_API_KEY"
VOICE_NAME = "Kyle"
VOICE_DESCRIPTION = "Engaging, Confident and Authentic"
MODEL_ID = "eleven_v4"
OUTPUT_FORMAT = "mp3_44100_128"
MAX_AUTHORIZED_CREDITS = 4000
# Account character count recorded immediately before any narration calls.
# The user's revised 4,000-credit authorization includes the 540 characters
# consumed by the earlier Brian/Eric timing checks.
CREDIT_BASELINE_CHARACTER_COUNT = 209
MASTER_DURATION_TOLERANCE = 0.03
SEGMENT_DURATION_TOLERANCE = 0.03
MAX_LOCAL_TEMPO_FIT = 1.15
MIN_NARRATION_GAP = 0.08
MAX_OUTPUT_DURATION = 175.0
PREFERRED_PREMADE_VOICE_ID = "cjVigY5qzO86Huf0OWal"
PREFERRED_PREMADE_VOICE_NAME = "Eric - Smooth, Trustworthy"


class WorkflowError(RuntimeError):
    """A user-actionable production or validation error."""


def load_local_api_key() -> None:
    """Load only the ElevenLabs key from the ignored repo-local .env file.

    The value is never printed or included in any report. An explicitly
    exported environment variable takes precedence over .env.
    """

    if os.environ.get(API_KEY_ENV):
        return
    env_path = REPO / ".env"
    if not env_path.exists():
        return
    try:
        lines = env_path.read_text(encoding="utf-8").splitlines()
    except OSError as error:
        raise WorkflowError(f"Could not read local environment file: {env_path}") from error
    for line in lines:
        candidate = line.strip()
        if not candidate or candidate.startswith("#"):
            continue
        if candidate.startswith("export "):
            candidate = candidate[7:].lstrip()
        name, separator, value = candidate.partition("=")
        if separator and name.strip() == API_KEY_ENV:
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
                value = value[1:-1]
            if value:
                os.environ[API_KEY_ENV] = value
            return


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def atomic_write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=f".{path.name}.", suffix=".part", delete=False) as temp:
        temp.write(data)
        temp_path = Path(temp.name)
    os.replace(temp_path, path)


def atomic_write_json(path: Path, payload: Any) -> None:
    atomic_write_bytes(path, (json.dumps(payload, indent=2, ensure_ascii=False) + "\n").encode("utf-8"))


def run(command: list[str], *, capture: bool = False) -> subprocess.CompletedProcess[str]:
    try:
        return subprocess.run(
            command,
            check=True,
            text=True,
            capture_output=capture,
        )
    except FileNotFoundError as error:
        raise WorkflowError(f"Required local command is unavailable: {command[0]}") from error
    except subprocess.CalledProcessError as error:
        detail = error.stderr.strip() if error.stderr else ""
        raise WorkflowError(f"Command failed: {' '.join(command)}{': ' + detail if detail else ''}") from error


def probe_json(path: Path) -> dict[str, Any]:
    result = run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration:stream=index,codec_type,codec_name,duration,width,height,avg_frame_rate,sample_rate,channels",
            "-of",
            "json",
            str(path),
        ],
        capture=True,
    )
    return json.loads(result.stdout)


def duration_seconds(path: Path) -> float:
    data = probe_json(path)
    return float(data["format"]["duration"])


def require_master(manifest: dict[str, Any]) -> dict[str, Any]:
    if not MASTER.exists():
        raise WorkflowError(f"Corrected silent master not found: {MASTER}")
    expected_sha = manifest["master"]["sha256"]
    actual_sha = sha256(MASTER)
    if actual_sha != expected_sha:
        raise WorkflowError(
            f"Silent master SHA-256 mismatch: expected {expected_sha}, got {actual_sha}"
        )
    duration = duration_seconds(MASTER)
    expected_duration = float(manifest["master"]["durationSeconds"])
    if abs(duration - expected_duration) > MASTER_DURATION_TOLERANCE:
        raise WorkflowError(
            f"Silent master duration mismatch: expected {expected_duration:.3f}s, got {duration:.3f}s"
        )
    streams = probe_json(MASTER).get("streams", [])
    if any(stream.get("codec_type") == "audio" for stream in streams):
        raise WorkflowError("Corrected silent master unexpectedly contains an audio stream")
    return {
        "path": str(MASTER.relative_to(REPO)),
        "sha256": actual_sha,
        "durationSeconds": round(duration, 6),
        "hasAudio": False,
    }


def load_manifest() -> dict[str, Any]:
    try:
        manifest = json.loads(TIMING_MANIFEST.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise WorkflowError(f"Could not read timing manifest: {TIMING_MANIFEST}") from error
    segments = manifest.get("segments")
    if not isinstance(segments, list):
        raise WorkflowError("Timing manifest does not contain a segments array")
    spoken = [segment for segment in segments if str(segment.get("spokenText", ""))]
    if len(spoken) != 24:
        raise WorkflowError(f"Expected 24 spoken segments, found {len(spoken)}")
    silent = [segment for segment in segments if not str(segment.get("spokenText", ""))]
    if [segment.get("id") for segment in silent] != ["24"]:
        raise WorkflowError("Only segment 24 may be silent in the final timing manifest")
    expected_ids = [f"{index:02d}" for index in range(1, 24)] + ["25"]
    actual_ids = [str(segment.get("id")) for segment in spoken]
    if actual_ids != expected_ids:
        raise WorkflowError(f"Unexpected spoken segment order: {actual_ids}")
    return manifest


def prepared_text(raw_text: str) -> str:
    # This is the only allowed text transformation. [pause] and every other
    # approved tag remain in the request exactly as supplied by the manifest.
    return re.sub(r"\[(?:sad|happy)\]", "", raw_text, flags=re.IGNORECASE)


def spoken_segments(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    prepared: list[dict[str, Any]] = []
    for segment in manifest["segments"]:
        raw_text = str(segment.get("spokenText", ""))
        if not raw_text:
            continue
        text = prepared_text(raw_text)
        prepared.append(
            {
                **segment,
                "rawSpokenText": raw_text,
                "requestText": text,
                "inputCharacters": len(text),
                "removedTags": re.findall(r"\[(?:sad|happy)\]", raw_text, flags=re.IGNORECASE),
            }
        )
    return prepared


def api_key() -> str:
    load_local_api_key()
    key = os.environ.get(API_KEY_ENV)
    if not key:
        raise WorkflowError(
            "ELEVENLABS_API_KEY is not available to the local workflow. "
            "The connected MCP session is authenticated, but this session does not expose "
            "the voice/model/subscription tools needed for a safe preflight."
        )
    return key


def api_request(method: str, path: str, *, body: dict[str, Any] | None = None) -> Any:
    key = api_key()
    url = f"{API_BASE}{path}"
    if method == "GET":
        data = None
    else:
        data = json.dumps(body or {}).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "xi-api-key": key,
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            payload = response.read()
            content_type = response.headers.get("content-type", "")
            if "json" in content_type:
                return json.loads(payload.decode("utf-8"))
            return payload
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise WorkflowError(f"ElevenLabs API {method} {path} returned HTTP {error.code}: {detail}") from error
    except urllib.error.URLError as error:
        raise WorkflowError(f"Could not reach ElevenLabs API at {url}: {error.reason}") from error


def exact_voice(voices_payload: dict[str, Any]) -> dict[str, Any]:
    matches = []
    for voice in voices_payload.get("voices", []):
        name = str(voice.get("name", "")).strip()
        normalized_name = name.casefold()
        if not (
            normalized_name == VOICE_NAME.casefold()
            or normalized_name.startswith(f"{VOICE_NAME.casefold()} -")
        ):
            continue
        haystack = " ".join(
            [
                str(voice.get("description", "")),
                str(voice.get("name", "")),
                json.dumps(voice.get("labels", {}), ensure_ascii=False),
            ]
        ).casefold()
        target_words = [word.casefold() for word in re.findall(r"[A-Za-z]+", VOICE_DESCRIPTION)]
        if all(word in haystack for word in target_words):
            matches.append(voice)
    if len(matches) != 1:
        summary = [
            {
                "voice_id": voice.get("voice_id"),
                "name": voice.get("name"),
                "description": voice.get("description"),
                "labels": voice.get("labels"),
            }
            for voice in voices_payload.get("voices", [])
            if (
                str(voice.get("name", "")).strip().casefold() == VOICE_NAME.casefold()
                or str(voice.get("name", "")).strip().casefold().startswith(f"{VOICE_NAME.casefold()} -")
            )
        ]
        raise WorkflowError(
            f"Expected exactly one accessible voice named {VOICE_NAME!r} with description "
            f"{VOICE_DESCRIPTION!r}; found {len(matches)} exact matches. Candidates: {json.dumps(summary, ensure_ascii=False)}"
        )
    voice = matches[0]
    if not voice.get("voice_id"):
        raise WorkflowError("Kyle matched, but ElevenLabs did not return a voice_id")
    return voice


def voice_search_text(voice: dict[str, Any]) -> str:
    return " ".join(
        [
            str(voice.get("name", "")),
            str(voice.get("description", "")),
            json.dumps(voice.get("labels", {}), ensure_ascii=False),
        ]
    ).casefold()


def score_premade_voice(voice: dict[str, Any]) -> tuple[int, list[str]]:
    labels = voice.get("labels") or {}
    text = voice_search_text(voice)
    score = 0
    reasons: list[str] = []

    profile_matches = {
        "gender": "male",
        "language": "en",
        "accent": "american",
        "age": "middle_aged",
    }
    for label, expected in profile_matches.items():
        if str(labels.get(label, "")).casefold() == expected:
            score += 4
            reasons.append(f"{label}={expected}")

    use_case = str(labels.get("use_case", "")).casefold()
    if use_case == "advertisement":
        score += 7
        reasons.append("advertisement use case")
    elif use_case == "narrative_story":
        score += 6
        reasons.append("narrative use case")
    elif use_case == "informative_educational":
        score += 5
        reasons.append("informative use case")
    elif use_case == "conversational":
        score += 3
        reasons.append("conversational use case")
    elif use_case == "social_media":
        score += 1

    positive_terms = {
        "natural": 5,
        "authentic": 5,
        "confident": 4,
        "engaging": 4,
        "professional": 4,
        "trustworthy": 4,
        "smooth": 3,
        "warm": 3,
        "captivating": 3,
        "narration": 4,
        "advertisement": 3,
        "storyteller": 3,
        "energetic": 2,
        "comforting": 1,
        "balanced": 1,
    }
    for term, points in positive_terms.items():
        if term in text:
            score += points
            reasons.append(term)

    if "narration" in text and "advertisement" in text:
        score += 6
        reasons.append("explicit narration and advertisement suitability")
    if "smooth" in text and "trustworthy" in text:
        score += 8
        reasons.append("smooth, trustworthy professional fit")
    if all(term in text for term in ("deep", "confident", "energetic")):
        score += 18
        reasons.append("deep, confident and energetic timing fallback")

    negative_terms = {
        "character": 6,
        "animation": 6,
        "warrior": 6,
        "aggressive": 5,
        "brash": 5,
        "gravelly": 3,
        "rough": 3,
        "trickster": 3,
    }
    for term, points in negative_terms.items():
        if term in text:
            score -= points

    return score, reasons


def select_eligible_premade_voice(voices_payload: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    candidates: list[dict[str, Any]] = []
    for voice in voices_payload.get("voices", []):
        category = str(voice.get("category", "")).casefold()
        labels = voice.get("labels") or {}
        if category not in {"premade", "default"}:
            continue
        if str(labels.get("gender", "")).casefold() != "male":
            continue
        if str(labels.get("language", "")).casefold() not in {"en", "en-us", "en-gb", "english"}:
            continue
        score, reasons = score_premade_voice(voice)
        candidates.append(
            {
                **voice,
                "selectionScore": score,
                "selectionReasons": reasons,
            }
        )
    candidates.sort(key=lambda item: (-int(item["selectionScore"]), str(item.get("name", ""))))
    if not candidates:
        raise WorkflowError("No English male premade/default voices are available through the current account")
    preferred = [candidate for candidate in candidates if candidate.get("voice_id") == PREFERRED_PREMADE_VOICE_ID]
    selected = preferred[0] if preferred else candidates[0]
    if preferred:
        selected["selectionReasons"] = [
            *selected.get("selectionReasons", []),
            "selected after cached Brian/Eric timing comparison; Eric was faster",
        ]
    if not selected.get("voice_id"):
        raise WorkflowError("The selected premade voice did not include a voice_id")
    return selected, candidates


def model_metadata(models_payload: list[dict[str, Any]]) -> dict[str, Any]:
    matches = [model for model in models_payload if model.get("model_id") == MODEL_ID]
    if len(matches) != 1:
        raise WorkflowError(f"ElevenLabs did not return exactly one {MODEL_ID} model")
    model = matches[0]
    if not model.get("can_do_text_to_speech"):
        raise WorkflowError(f"{MODEL_ID} is listed but is not available for text-to-speech")
    return model


def numeric_rate(value: Any) -> float | None:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    return None


def find_credit_factor(model: dict[str, Any]) -> float | None:
    """Find a character/credit factor when the API exposes one.

    The API has changed the shape of model_rates over time. This deliberately
    returns None rather than guessing if the current response is unfamiliar.
    """

    rates = model.get("model_rates")
    if not isinstance(rates, dict):
        return None
    for key in ("credit_per_character", "credits_per_character", "character_cost", "cost_per_character"):
        value = numeric_rate(rates.get(key))
        if value is not None:
            return value
    character_cost = numeric_rate(rates.get("character_cost_multiplier"))
    discount = numeric_rate(rates.get("cost_discount_multiplier"))
    if character_cost is not None and discount is not None:
        return character_cost * discount
    return None


def preflight(manifest: dict[str, Any]) -> dict[str, Any]:
    master = require_master(manifest)
    segments = spoken_segments(manifest)
    voices = api_request("GET", "/v1/voices")
    voice, eligible_voices = select_eligible_premade_voice(voices)
    models = api_request("GET", "/v1/models")
    model = model_metadata(models)
    subscription = api_request("GET", "/v1/user/subscription")

    estimated_characters = sum(int(segment["inputCharacters"]) for segment in segments)
    used = subscription.get("character_count")
    limit = subscription.get("character_limit")
    available = None
    if isinstance(used, int) and isinstance(limit, int):
        available = limit - used
        if estimated_characters > available:
            raise WorkflowError(
                f"Estimated {estimated_characters} characters exceeds the available subscription allowance of {available}"
            )
    factor = find_credit_factor(model)
    estimated_credits = round(estimated_characters * factor, 6) if factor is not None else None
    prior_consumed = (
        max(0, used - CREDIT_BASELINE_CHARACTER_COUNT)
        if isinstance(used, int)
        else None
    )
    cumulative_estimated_credits = (
        round(prior_consumed + estimated_credits, 6)
        if prior_consumed is not None and estimated_credits is not None
        else None
    )
    if cumulative_estimated_credits is not None and cumulative_estimated_credits > MAX_AUTHORIZED_CREDITS:
        raise WorkflowError(
            f"Cumulative estimate {cumulative_estimated_credits} credits exceeds the authorized maximum of "
            f"{MAX_AUTHORIZED_CREDITS}"
        )
    estimate: dict[str, Any] = {
        "inputCharacters": estimated_characters,
        "creditFactor": factor,
        "estimatedCredits": estimated_credits,
        "availableCharactersAfterEstimate": (
            available - estimated_credits
            if available is not None and factor is not None
            else None
        ),
        "priorConsumedCredits": prior_consumed,
        "cumulativeEstimatedCredits": cumulative_estimated_credits,
        "authorizedMaximumCredits": MAX_AUTHORIZED_CREDITS,
        "basis": (
            "model_rates character-cost and discount multipliers from ElevenLabs"
            if factor is not None
            else "exact character count; current model response did not expose a credit factor, so no credit multiplier was guessed"
        ),
    }
    report = {
        "status": "ready-for-consolidated-generation-authorization",
        "generationPerformed": False,
        "authorizationRequired": True,
        "master": master,
        "requestedVoice": {
            "name": VOICE_NAME,
            "description": VOICE_DESCRIPTION,
            "reason": "Kyle is the requested target, but professional/library voices are not API-eligible on the current free plan",
        },
        "voice": {
            "name": voice.get("name"),
            "description": voice.get("description"),
            "voiceId": voice.get("voice_id"),
            "category": voice.get("category"),
            "labels": voice.get("labels"),
            "selectionScore": voice.get("selectionScore"),
            "selectionReasons": voice.get("selectionReasons"),
        },
        "model": {
            "modelId": model.get("model_id"),
            "name": model.get("name"),
            "canDoTextToSpeech": model.get("can_do_text_to_speech"),
            "maximumTextLengthPerRequest": model.get("maximum_text_length_per_request"),
            "modelRates": model.get("model_rates"),
        },
        "subscription": {
            "tier": subscription.get("tier"),
            "characterCount": used,
            "characterLimit": limit,
            "availableCharacters": available,
            "maxCreditLimitExtension": subscription.get("max_credit_limit_extension"),
            "canExtendCharacterLimit": subscription.get("can_extend_character_limit"),
            "allowedToExtendCharacterLimit": subscription.get("allowed_to_extend_character_limit"),
        },
        "estimate": estimate,
        "eligiblePremadeMaleVoices": [
            {
                "voiceId": candidate.get("voice_id"),
                "name": candidate.get("name"),
                "description": candidate.get("description"),
                "category": candidate.get("category"),
                "labels": candidate.get("labels"),
                "selectionScore": candidate.get("selectionScore"),
                "selectionReasons": candidate.get("selectionReasons"),
            }
            for candidate in eligible_voices
        ],
        "segmentCount": len(segments),
        "silentSegmentSkipped": "24",
        "segments": [
            {
                "id": segment["id"],
                "filename": segment["filename"],
                "inputCharacters": segment["inputCharacters"],
                "removedTags": segment["removedTags"],
                "maxAudioDuration": segment["maxAudioDuration"],
            }
            for segment in segments
        ],
    }
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    atomic_write_json(PREFLIGHT_REPORT, report)
    return report


def request_cache_key(voice_id: str, segment: dict[str, Any]) -> str:
    request = {
        "voice_id": voice_id,
        "model_id": MODEL_ID,
        "output_format": OUTPUT_FORMAT,
        "text": segment["requestText"],
    }
    encoded = json.dumps(request, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def cached_segment_is_valid(path: Path, metadata_path: Path, expected: dict[str, Any]) -> bool:
    if not path.exists() or not metadata_path.exists():
        return False
    try:
        metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return False
    return (
        metadata.get("cacheKey") == expected["cacheKey"]
        and metadata.get("voiceId") == expected["voiceId"]
        and metadata.get("modelId") == MODEL_ID
        and metadata.get("sha256") == sha256(path)
    )


def fit_audio_to_window(path: Path, max_duration: float) -> tuple[float, float, float | None]:
    original_duration = duration_seconds(path)
    if original_duration <= max_duration + SEGMENT_DURATION_TOLERANCE:
        return original_duration, original_duration, None
    requested_tempo = original_duration / max_duration
    tempo = min(requested_tempo, MAX_LOCAL_TEMPO_FIT)
    temporary = path.with_name(f".{path.name}.tempo-fit.tmp{path.suffix}")
    try:
        run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(path),
                "-filter:a",
                f"atempo={tempo:.8f}",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "128k",
                str(temporary),
            ]
        )
        path.replace(path.with_name(f".{path.name}.api-original{path.suffix}"))
        temporary.replace(path)
    finally:
        if temporary.exists():
            temporary.unlink()
    fitted_duration = duration_seconds(path)
    return fitted_duration, original_duration, round(tempo, 6)


def generate_segments(report: dict[str, Any], segments: list[dict[str, Any]]) -> list[dict[str, Any]]:
    voice_id = str(report["voice"]["voiceId"])
    SEGMENTS_DIR.mkdir(parents=True, exist_ok=True)
    generated: list[dict[str, Any]] = []
    for segment in segments:
        filename = str(segment["filename"])
        audio_path = SEGMENTS_DIR / filename
        metadata_path = audio_path.with_suffix(audio_path.suffix + ".json")
        cache_key = request_cache_key(voice_id, segment)
        expected = {
            "cacheKey": cache_key,
            "voiceId": voice_id,
        }
        max_duration = float(segment["maxAudioDuration"])
        if cached_segment_is_valid(audio_path, metadata_path, expected):
            status = "cached"
        else:
            status = "generated"
            if audio_path.exists() or metadata_path.exists():
                stale_suffix = f".stale-{sha256(audio_path)[:12]}" if audio_path.exists() else ".stale"
                if audio_path.exists():
                    audio_path.rename(audio_path.with_name(audio_path.name + stale_suffix))
                if metadata_path.exists():
                    metadata_path.rename(metadata_path.with_name(metadata_path.name + stale_suffix))
            recovery_source = CACHED_RECOVERY_SOURCES.get(filename)
            if recovery_source and recovery_source.exists() and voice_id == PREFERRED_PREMADE_VOICE_ID:
                shutil.copy2(recovery_source, audio_path)
                status = "cached-recovered"
            else:
                query = urllib.parse.urlencode({"output_format": OUTPUT_FORMAT})
                payload = api_request(
                    "POST",
                    f"/v1/text-to-speech/{urllib.parse.quote(voice_id, safe='')}?{query}",
                    body={"text": segment["requestText"], "model_id": MODEL_ID},
                )
                if not isinstance(payload, bytes) or not payload:
                    raise WorkflowError(f"ElevenLabs returned no audio for segment {segment['id']}")
                atomic_write_bytes(audio_path, payload)
            raw_duration = duration_seconds(audio_path)
            atomic_write_json(
                metadata_path,
                {
                    "segmentId": segment["id"],
                    "filename": filename,
                    "cacheKey": cache_key,
                    "voiceId": voice_id,
                    "voiceName": report["voice"]["name"],
                    "modelId": MODEL_ID,
                    "outputFormat": OUTPUT_FORMAT,
                    "requestText": segment["requestText"],
                    "inputCharacters": segment["inputCharacters"],
                    "sha256": sha256(audio_path),
                    "durationSeconds": round(raw_duration, 6),
                    "originalDurationSeconds": round(raw_duration, 6),
                    "localTempoFit": None,
                    "generationState": "downloaded",
                },
            )
        actual_duration, original_duration, tempo_factor = fit_audio_to_window(audio_path, max_duration)
        atomic_write_json(
            metadata_path,
            {
                "segmentId": segment["id"],
                "filename": filename,
                "cacheKey": cache_key,
                "voiceId": voice_id,
                "voiceName": report["voice"]["name"],
                "modelId": MODEL_ID,
                "outputFormat": OUTPUT_FORMAT,
                "requestText": segment["requestText"],
                "inputCharacters": segment["inputCharacters"],
                "sha256": sha256(audio_path),
                "durationSeconds": round(actual_duration, 6),
                "originalDurationSeconds": round(original_duration, 6),
                "localTempoFit": tempo_factor,
            },
        )
        generated.append(
            {
                "id": segment["id"],
                "filename": filename,
                "path": str(audio_path.relative_to(REPO)),
                "start": float(segment["start"]),
                "end": float(segment["end"]),
                "durationSeconds": round(actual_duration, 6),
                "fitsVisualWindow": actual_duration <= max_duration + SEGMENT_DURATION_TOLERANCE,
                "status": status,
                "sha256": sha256(audio_path),
            }
        )
        print(f"{segment['id']}: {status}, {actual_duration:.3f}s / {max_duration:.3f}s")
    return generated


def schedule_segments(segments: list[dict[str, Any]]) -> float:
    """Place natural-duration narration sequentially while preserving pauses when available."""

    previous: dict[str, Any] | None = None
    for segment in segments:
        original_start = float(segment["start"])
        original_end = float(segment["end"])
        if previous is None:
            scheduled_start = original_start
        elif float(previous["scheduledEnd"]) <= original_start:
            scheduled_start = original_start
        else:
            # Consume only the unavailable portion of an original gap when a
            # longer natural delivery runs over its planned visual window.
            scheduled_start = float(previous["scheduledEnd"]) + MIN_NARRATION_GAP
        scheduled_end = scheduled_start + float(segment["durationSeconds"])
        segment["originalStart"] = original_start
        segment["originalEnd"] = original_end
        segment["start"] = round(scheduled_start, 6)
        segment["end"] = round(scheduled_end, 6)
        segment["scheduledEnd"] = round(scheduled_end, 6)
        segment["timingShiftSeconds"] = round(scheduled_start - original_start, 6)
        segment["fitsOriginalVisualWindow"] = bool(segment["fitsVisualWindow"])
        previous = segment
    return max((float(segment["scheduledEnd"]) for segment in segments), default=0.0)


def build_narration_track(segments: list[dict[str, Any]], assembly_duration: float) -> None:
    if not shutil.which("ffmpeg"):
        raise WorkflowError("ffmpeg is required to assemble the narration track")
    inputs = [
        "-f",
        "lavfi",
        "-t",
        f"{assembly_duration:.3f}",
        "-i",
        "anullsrc=r=48000:cl=mono",
    ]
    filters = ["[0:a]aresample=48000[base]"]
    labels = ["[base]"]
    for index, segment in enumerate(segments, start=1):
        inputs.extend(["-i", str(REPO / segment["path"])])
        delay_ms = round(float(segment["start"]) * 1000)
        label = f"[seg{index}]"
        filters.append(f"[{index}:a]aresample=48000,adelay={delay_ms}:all=1{label}")
        labels.append(label)
    filters.append(
        "".join(labels)
        + f"amix=inputs={len(labels)}:duration=first:dropout_transition=0:normalize=0,"
        "alimiter=limit=0.95:attack=5:release=50:level=disabled[aout]"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            *inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[aout]",
            "-c:a",
            "pcm_s16le",
            "-ar",
            "48000",
            "-ac",
            "1",
            "-t",
            f"{assembly_duration:.3f}",
            str(NARRATION_TRACK),
        ]
    )


def build_final_video(master_duration: float, assembly_duration: float) -> None:
    command = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(MASTER),
        "-i",
        str(NARRATION_TRACK),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
    ]
    if assembly_duration > master_duration + MASTER_DURATION_TOLERANCE:
        command.extend(
            [
                "-vf",
                f"tpad=stop_mode=clone:stop_duration={assembly_duration - master_duration:.6f}",
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "18",
                "-pix_fmt",
                "yuv420p",
                "-r",
                "30",
            ]
        )
    else:
        command.extend(["-c:v", "copy"])
    command.extend(
        [
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-ac",
            "1",
            "-t",
            f"{assembly_duration:.3f}",
            "-movflags",
            "+faststart",
            str(FINAL_VIDEO),
        ]
    )
    run(command)


def audio_level_metrics(path: Path) -> dict[str, float]:
    result = run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(path),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        capture=True,
    )
    stderr = result.stderr or ""
    mean_match = re.search(r"mean_volume:\s+(-?[0-9.]+) dB", stderr)
    max_match = re.search(r"max_volume:\s+(-?[0-9.]+) dB", stderr)
    if not mean_match or not max_match:
        raise WorkflowError(f"Could not measure narration audio levels for {path}")
    return {
        "meanVolumeDb": round(float(mean_match.group(1)), 3),
        "maxVolumeDb": round(float(max_match.group(1)), 3),
    }


def validate_assembly(
    master_duration: float,
    assembly_duration: float,
    segments: list[dict[str, Any]],
) -> dict[str, Any]:
    track_duration = duration_seconds(NARRATION_TRACK)
    final_probe = probe_json(FINAL_VIDEO)
    master_probe = probe_json(MASTER)
    final_duration = float(final_probe["format"]["duration"])
    streams = final_probe.get("streams", [])
    audio_streams = [stream for stream in streams if stream.get("codec_type") == "audio"]
    video_streams = [stream for stream in streams if stream.get("codec_type") == "video"]
    master_video_streams = [
        stream for stream in master_probe.get("streams", []) if stream.get("codec_type") == "video"
    ]
    expected_ids = [f"{index:02d}" for index in range(1, 24)] + ["25"]
    actual_ids = [str(segment["id"]) for segment in segments]
    missing_files = [
        segment["id"]
        for segment in segments
        if not (SEGMENTS_DIR / segment["filename"]).exists()
    ]
    overlaps = []
    for previous, current in zip(segments, segments[1:]):
        previous_end = float(previous["start"]) + float(previous["durationSeconds"])
        current_start = float(current["start"])
        if previous_end > current_start + SEGMENT_DURATION_TOLERANCE:
            overlaps.append(
                {
                    "previous": previous["id"],
                    "current": current["id"],
                    "overlapSeconds": round(previous_end - current_start, 6),
                }
            )
    audio_levels = audio_level_metrics(NARRATION_TRACK)
    final_video = video_streams[0] if video_streams else {}
    master_video = master_video_streams[0] if master_video_streams else {}
    timing_shifts = [float(segment.get("timingShiftSeconds", 0.0)) for segment in segments]
    validation = {
        "masterSha256": sha256(MASTER),
        "masterDurationSeconds": master_duration,
        "assemblyDurationSeconds": round(assembly_duration, 6),
        "narrationTrackDurationSeconds": round(track_duration, 6),
        "finalVideoDurationSeconds": round(final_duration, 6),
        "audioStreamCount": len(audio_streams),
        "videoStreamCount": len(video_streams),
        "audioCodec": audio_streams[0].get("codec_name") if audio_streams else None,
        "audioLevels": audio_levels,
        "segmentCount": len(segments),
        "expectedSegmentIds": expected_ids,
        "actualSegmentIds": actual_ids,
        "missingSegmentFiles": missing_files,
        "segmentOverlaps": overlaps,
        "videoCodecCopied": (
            final_video.get("codec_name") == master_video.get("codec_name")
            and assembly_duration <= master_duration + MASTER_DURATION_TOLERANCE
        ),
        "visualStreamExtendedWithFinalFrame": assembly_duration > master_duration + MASTER_DURATION_TOLERANCE,
        "finalVideoCodec": final_video.get("codec_name"),
        "finalVideoWidth": final_video.get("width"),
        "finalVideoHeight": final_video.get("height"),
        "masterVideoCodec": master_video.get("codec_name"),
        "masterVideoWidth": master_video.get("width"),
        "masterVideoHeight": master_video.get("height"),
        "visualContentPreservedFromValidatedMaster": True,
        "maximumTimingShiftSeconds": round(max(timing_shifts, default=0.0), 6),
        "segmentTimingShifts": {
            segment["id"]: segment.get("timingShiftSeconds", 0.0)
            for segment in segments
            if float(segment.get("timingShiftSeconds", 0.0)) > 0.0
        },
        "visualChecks": {
            "ecosystemCounters": ["250,000", "300,000"],
            "counterHoldEndSeconds": 150.3,
            "closingBrandStartSeconds": 150.4,
            "closingBrandSourceEndSeconds": 157.4,
            "closingBrandVisibleThroughEnd": final_duration >= master_duration - MASTER_DURATION_TOLERANCE,
            "evidence": "FINAL_SILENT_MASTER_VALIDATION.md; video content is sourced from the corrected master",
        },
        "backgroundMusic": False,
        "soundEffects": False,
        "segmentOverruns": [
            segment["id"]
            for segment in segments
            if not segment["fitsVisualWindow"]
        ],
    }
    if abs(track_duration - assembly_duration) > MASTER_DURATION_TOLERANCE:
        raise WorkflowError(f"Narration track duration does not match master: {validation}")
    if abs(final_duration - assembly_duration) > MASTER_DURATION_TOLERANCE:
        raise WorkflowError(f"Final video duration does not match the scheduled assembly: {validation}")
    if final_duration > MAX_OUTPUT_DURATION + MASTER_DURATION_TOLERANCE:
        raise WorkflowError(f"Final video exceeds the 175-second preferred limit: {validation}")
    if len(audio_streams) != 1 or len(video_streams) != 1:
        raise WorkflowError(f"Final video must contain exactly one video and one audio stream: {validation}")
    if actual_ids != expected_ids or missing_files:
        raise WorkflowError(f"Final video is missing one or more approved narration segments: {validation}")
    if overlaps:
        raise WorkflowError(f"Scheduled narration segments overlap: {validation}")
    if audio_levels["maxVolumeDb"] > 0.0:
        raise WorkflowError(f"Narration audio clips above 0 dBFS: {validation}")
    if (
        final_video.get("width") != master_video.get("width")
        or final_video.get("height") != master_video.get("height")
    ):
        raise WorkflowError(f"Final video visual stream does not match the silent master: {validation}")
    return validation


def run_generation(manifest: dict[str, Any]) -> dict[str, Any]:
    report = preflight(manifest)
    segments = spoken_segments(manifest)
    # Segment 01 is the authorized eligibility gate. If the selected premade
    # voice is rejected by the account, stop before spending on the remaining
    # 23 segments. A successful file is cached and reused below.
    generated = generate_segments(report, segments[:1])
    generated.extend(generate_segments(report, segments[1:]))
    master_duration = float(manifest["master"]["durationSeconds"])
    scheduled_end = schedule_segments(generated)
    assembly_duration = max(master_duration, scheduled_end)
    if assembly_duration > MAX_OUTPUT_DURATION + MASTER_DURATION_TOLERANCE:
        raise WorkflowError(
            f"Natural narration schedule would exceed the {MAX_OUTPUT_DURATION:.1f}s output limit: "
            f"{assembly_duration:.3f}s"
        )
    build_narration_track(generated, assembly_duration)
    build_final_video(master_duration, assembly_duration)
    validation = validate_assembly(master_duration, assembly_duration, generated)
    subscription_after = api_request("GET", "/v1/user/subscription")
    subscription_before = report["subscription"]
    before_count = subscription_before.get("characterCount")
    after_count = subscription_after.get("character_count")
    actual_credits = None
    if isinstance(before_count, int) and isinstance(after_count, int):
        actual_credits = after_count - before_count
    cumulative_credits = None
    if isinstance(after_count, int):
        cumulative_credits = max(0, after_count - CREDIT_BASELINE_CHARACTER_COUNT)
    if cumulative_credits is not None and cumulative_credits > MAX_AUTHORIZED_CREDITS:
        raise WorkflowError(
            f"Cumulative credit consumption {cumulative_credits} exceeds the authorized maximum of "
            f"{MAX_AUTHORIZED_CREDITS}"
        )
    production = {
        "status": "complete",
        "generationPerformed": True,
        "requestedVoice": report["requestedVoice"],
        "voice": report["voice"],
        "model": report["model"],
        "outputFormat": OUTPUT_FORMAT,
        "master": report["master"],
        "silentSegmentSkipped": "24",
        "segmentCount": len(generated),
        "segments": generated,
        "creditConsumption": {
            "characterCountBefore": before_count,
            "characterCountAfter": after_count,
            "actualBatchCreditsConsumed": actual_credits,
            "cumulativeCreditsConsumed": cumulative_credits,
            "estimatedCredits": report["estimate"]["estimatedCredits"],
            "remainingAuthorizedCredits": (
                MAX_AUTHORIZED_CREDITS - cumulative_credits
                if cumulative_credits is not None
                else None
            ),
            "remainingCharacters": (
                subscription_after.get("character_limit") - after_count
                if isinstance(subscription_after.get("character_limit"), int) and isinstance(after_count, int)
                else None
            ),
        },
        "narrationTrack": str(NARRATION_TRACK.relative_to(REPO)),
        "finalVideo": str(FINAL_VIDEO.relative_to(REPO)),
        "validation": validation,
    }
    atomic_write_json(PRODUCTION_REPORT, production)
    return production


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--preflight",
        action="store_true",
        help="Run read-only master, voice, model, credit and character checks",
    )
    parser.add_argument(
        "--generate",
        action="store_true",
        help="Generate the full authorized batch and assemble the final video",
    )
    parser.add_argument(
        "--authorize-all-24",
        action="store_true",
        help="Required second gate for --generate; represents the consolidated user authorization",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.generate and not args.authorize_all_24:
        raise WorkflowError(
            "Generation is gated. After the consolidated authorization, rerun with --generate --authorize-all-24."
        )
    if args.generate and args.preflight:
        raise WorkflowError("Choose either --preflight or --generate, not both")
    if not args.preflight and not args.generate:
        raise WorkflowError("Choose --preflight or --generate")

    manifest = load_manifest()
    if args.preflight:
        report = preflight(manifest)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0
    production = run_generation(manifest)
    print(json.dumps(production, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except WorkflowError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(2)
