#!/usr/bin/env python3
"""Produce and synchronize the final ElevenLabs narration batch.

The script is intentionally two-phase:

1. ``--preflight`` performs read-only checks for the corrected silent master,
   the exact Kyle voice, Eleven v4, the account allowance, and the character
   estimate. It never calls text-to-speech.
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
OUT_ROOT = REPO / "private/transcripta-final-voice-preparation/elevenlabs-kyle-v4"
SEGMENTS_DIR = OUT_ROOT / "segments"
NARRATION_TRACK = OUT_ROOT / "narration-track.wav"
FINAL_VIDEO = OUT_ROOT / "transcripta-phase4-final-voice-preparation-final-narrated.mp4"
PREFLIGHT_REPORT = OUT_ROOT / "preflight-report.json"
PRODUCTION_REPORT = OUT_ROOT / "production-report.json"

API_BASE = os.environ.get("ELEVENLABS_API_BASE", "https://api.elevenlabs.io").rstrip("/")
API_KEY_ENV = "ELEVENLABS_API_KEY"
VOICE_NAME = "Kyle"
VOICE_DESCRIPTION = "Engaging, Confident and Authentic"
MODEL_ID = "eleven_v4"
OUTPUT_FORMAT = "mp3_44100_128"
MASTER_DURATION_TOLERANCE = 0.03
SEGMENT_DURATION_TOLERANCE = 0.03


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
            "format=duration:stream=index,codec_type,codec_name,duration",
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
    voice = exact_voice(voices)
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
    estimate: dict[str, Any] = {
        "inputCharacters": estimated_characters,
        "creditFactor": factor,
        "estimatedCredits": round(estimated_characters * factor, 6) if factor is not None else None,
        "availableCharactersAfterEstimate": (
            available - round(estimated_characters * factor, 6)
            if available is not None and factor is not None
            else None
        ),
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
        "voice": {
            "name": voice.get("name"),
            "description": voice.get("description"),
            "voiceId": voice.get("voice_id"),
            "category": voice.get("category"),
            "labels": voice.get("labels"),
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
        if cached_segment_is_valid(audio_path, metadata_path, expected):
            actual_duration = duration_seconds(audio_path)
            status = "cached"
        else:
            if audio_path.exists() or metadata_path.exists():
                stale_suffix = f".stale-{sha256(audio_path)[:12]}" if audio_path.exists() else ".stale"
                if audio_path.exists():
                    audio_path.rename(audio_path.with_name(audio_path.name + stale_suffix))
                if metadata_path.exists():
                    metadata_path.rename(metadata_path.with_name(metadata_path.name + stale_suffix))
            query = urllib.parse.urlencode({"output_format": OUTPUT_FORMAT})
            payload = api_request(
                "POST",
                f"/v1/text-to-speech/{urllib.parse.quote(voice_id, safe='')}?{query}",
                body={"text": segment["requestText"], "model_id": MODEL_ID},
            )
            if not isinstance(payload, bytes) or not payload:
                raise WorkflowError(f"ElevenLabs returned no audio for segment {segment['id']}")
            atomic_write_bytes(audio_path, payload)
            actual_duration = duration_seconds(audio_path)
            atomic_write_json(
                metadata_path,
                {
                    "segmentId": segment["id"],
                    "filename": filename,
                    "cacheKey": cache_key,
                    "voiceId": voice_id,
                    "voiceName": VOICE_NAME,
                    "modelId": MODEL_ID,
                    "outputFormat": OUTPUT_FORMAT,
                    "requestText": segment["requestText"],
                    "inputCharacters": segment["inputCharacters"],
                    "sha256": sha256(audio_path),
                    "durationSeconds": round(actual_duration, 6),
                },
            )
            status = "generated"
        max_duration = float(segment["maxAudioDuration"])
        if actual_duration > max_duration + SEGMENT_DURATION_TOLERANCE:
            raise WorkflowError(
                f"Segment {segment['id']} overruns its visual window: {actual_duration:.3f}s > {max_duration:.3f}s"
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


def build_narration_track(segments: list[dict[str, Any]], master_duration: float) -> None:
    if not shutil.which("ffmpeg"):
        raise WorkflowError("ffmpeg is required to assemble the narration track")
    inputs = [
        "-f",
        "lavfi",
        "-t",
        f"{master_duration:.3f}",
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
            f"{master_duration:.3f}",
            str(NARRATION_TRACK),
        ]
    )


def build_final_video(master_duration: float) -> None:
    run(
        [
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
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-ac",
            "1",
            "-t",
            f"{master_duration:.3f}",
            "-movflags",
            "+faststart",
            str(FINAL_VIDEO),
        ]
    )


def validate_assembly(master_duration: float, segments: list[dict[str, Any]]) -> dict[str, Any]:
    track_duration = duration_seconds(NARRATION_TRACK)
    final_probe = probe_json(FINAL_VIDEO)
    final_duration = float(final_probe["format"]["duration"])
    streams = final_probe.get("streams", [])
    audio_streams = [stream for stream in streams if stream.get("codec_type") == "audio"]
    video_streams = [stream for stream in streams if stream.get("codec_type") == "video"]
    validation = {
        "masterSha256": sha256(MASTER),
        "masterDurationSeconds": master_duration,
        "narrationTrackDurationSeconds": round(track_duration, 6),
        "finalVideoDurationSeconds": round(final_duration, 6),
        "audioStreamCount": len(audio_streams),
        "videoStreamCount": len(video_streams),
        "videoCodecCopied": True,
        "backgroundMusic": False,
        "soundEffects": False,
        "segmentOverruns": [
            segment["id"]
            for segment in segments
            if not segment["fitsVisualWindow"]
        ],
    }
    if abs(track_duration - master_duration) > MASTER_DURATION_TOLERANCE:
        raise WorkflowError(f"Narration track duration does not match master: {validation}")
    if abs(final_duration - master_duration) > MASTER_DURATION_TOLERANCE:
        raise WorkflowError(f"Final video duration does not match master: {validation}")
    if len(audio_streams) != 1 or len(video_streams) != 1:
        raise WorkflowError(f"Final video must contain exactly one video and one audio stream: {validation}")
    if validation["segmentOverruns"]:
        raise WorkflowError(f"Segment timing validation failed: {validation}")
    return validation


def run_generation(manifest: dict[str, Any]) -> dict[str, Any]:
    report = preflight(manifest)
    segments = spoken_segments(manifest)
    generated = generate_segments(report, segments)
    master_duration = float(manifest["master"]["durationSeconds"])
    build_narration_track(generated, master_duration)
    build_final_video(master_duration)
    validation = validate_assembly(master_duration, generated)
    production = {
        "status": "complete",
        "generationPerformed": True,
        "voice": report["voice"],
        "model": report["model"],
        "outputFormat": OUTPUT_FORMAT,
        "master": report["master"],
        "silentSegmentSkipped": "24",
        "segmentCount": len(generated),
        "segments": generated,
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
