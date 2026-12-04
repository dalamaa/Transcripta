#!/usr/bin/env python3
"""Build the second private macOS-TTS narration rehearsal.

The approved silent master is an immutable video input. This builder writes a
separate rehearsal under private/transcripta-second-narration-rehearsal/ and
places each independently synthesized segment at its audited master timestamp.
It never shifts later segments to accommodate an overrun: an overrun is a
validation failure that must be corrected in the segment text or rate.
"""

from __future__ import annotations

import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path


REPO = Path(__file__).resolve().parents[1]
MASTER = REPO / "private/transcripta-phase4-final-amendments-silent-preview.mp4"
OUT_ROOT = REPO / "private/transcripta-second-narration-rehearsal"
SEGMENTS_DIR = OUT_ROOT / "segments"
MANIFEST = OUT_ROOT / "timing-manifest.json"
NARRATION_TRACK = OUT_ROOT / "narration-track.wav"
REHEARSAL = OUT_ROOT / "transcripta-phase4-final-amendments-second-narrated-rehearsal.mp4"

VOICE = "Daniel"
VOICE_LOCALE = "en_GB"
SPEECH_RATE_WPM = 190
# The short proposition lockup gets a modestly faster delivery so all three
# verbs remain audible inside its 2.583-second visual window.
SPEED_OVERRIDES = {"04-proposition": 200}
MASTER_DURATION = 154.934
MIN_GAP = 0.001

TEXT_CHANGES = {
    "04-proposition": {
        "requested_text": "Transcripta. Approve once. Deliver on demand. Verify independently.",
        "final_text": "Transcripta. Approve. Deliver. Verify.",
        "reason": "The full lockup measured 4.365 seconds against a 2.583-second window; the shortened line preserves the brand and three core actions while the full wording remains visible on screen.",
    },
    "08-confirmed": {
        "requested_text": "Request confirmed.",
        "final_text": "Confirmed.",
        "reason": "The requested line measured 1.057 seconds against a 1.050-second window; the shorter confirmation prevents a boundary overrun.",
    },
    "16-tapeout": {
        "requested_text": "TapeOut checks certification, payment, recipient authorization and record validity. If any condition fails, delivery stops.",
        "final_text": "TapeOut checks certification, payment, recipient authorization and validity. Failure stops delivery.",
        "reason": "The requested line measured 7.163 seconds against a 5.933-second window; the shortened line retains the four visible policy concepts and fail-closed behavior.",
    },
    "18-continuity": {
        "requested_text": "Previously certified and securely preserved transcripts can remain accessible during university outages.",
        "final_text": "Previously certified transcripts can remain accessible during university outages.",
        "reason": "The requested line measured 5.201 seconds against a 5.050-second window; security and preservation remain visible in the scene while the spoken line stays synchronized.",
    },
}

# These are the approved visual anchors from docs/NARRATION_VISUAL_SYNC_PLAN.md.
# The 50 ms overlap between segments 4 and 5 is intentional in the source
# windows, but the independently measured audio must not overlap.
SEGMENTS = [
    ("01-opening", 0.000, 4.300, "Imagine losing a scholarship over an undelivered transcript."),
    ("02-problems", 4.300, 15.300, "Your university couldn't or wouldn't deliver it. Repetitive paperwork. Human errors. Exorbitant unofficial charges. Lost institutional revenue. Record manipulation. Infrastructure failures."),
    ("03-transformation", 15.567, 21.200, "Why repeatedly process an academic record that has already been approved?"),
    ("04-proposition", 22.367, 24.950, "Transcripta. Approve. Deliver. Verify."),
    ("05-graduate", 24.900, 29.200, "Meet Selene, a graduate requesting her official transcript."),
    ("06-destination", 29.500, 34.600, "She simply provides her destination and recipient details."),
    ("07-payment", 37.800, 49.450, "She reviews her request and completes payment. No repeated university visits. No endless follow-ups."),
    ("08-confirmed", 49.600, 50.650, "Confirmed."),
    ("09-tracking", 50.750, 55.800, "She can track her request without repeatedly contacting the university."),
    ("10-institution", 56.000, 60.700, "Transcripta automatically authorizes delivery of her certified record."),
    ("11-recipient-access", 60.833, 62.850, "The recipient securely accesses it."),
    ("12-verification", 63.033, 65.450, "The transcript is independently verified."),
    ("13-graduate-confirmation", 65.633, 68.550, "And Selene receives delivery confirmation."),
    ("14-value-bridge", 68.767, 73.050, "Less repetitive work. Greater accountability. More dependable delivery."),
    ("15-record-reuse", 73.200, 78.050, "Certify the record once, and fulfil eligible requests on demand."),
    ("16-tapeout", 78.167, 84.100, "TapeOut checks certification, payment, recipient authorization and validity. Failure stops delivery."),
    ("17-x-layer", 84.233, 89.700, "X Layer preserves verifiable history. Records can be corrected, but history cannot simply be erased."),
    ("18-continuity", 89.700, 94.750, "Previously certified transcripts can remain accessible during university outages."),
    ("19-progressive-adoption", 94.900, 99.800, "Universities retain their existing systems and adopt Transcripta progressively."),
    ("20-mainnet-evidence", 100.000, 104.450, "We've successfully executed TapeOut-powered transactions on X Layer mainnet."),
    ("21-managed-saas", 104.700, 118.700, "Powered by TapeOut and X Layer blockchain technology, without the complexity. Our managed platform makes adoption straightforward for non-Web3 users. Universities retain their identity, academic authority and pricing while Transcripta manages the underlying infrastructure."),
    ("22-commercial-model", 118.967, 127.700, "Our business model builds on an existing paid academic service, creating recurring commercial opportunities for universities and Transcripta."),
    ("23-commercial-result", 128.000, 134.900, "Just ten universities could generate one point five billion naira in annual transcript payments under this illustrative model."),
    ("24-ecosystem-utility", 135.167, 141.300, "Every certification, paid request and delivery authorization creates meaningful X Layer activity."),
    ("25-tapeout-utilization", 141.500, 144.700, "Every authorized delivery also utilizes TapeOut circuits."),
    ("27-closing", 146.500, 154.200, "Transcripta. Your transcript, without the wait. Starting with Nigeria. Built for the world."),
]

COUNTER_DEFECT = {
    "visible_master_value": "299,999",
    "intended_modeled_value": "300,000",
    "calculation": "100,000 delivery authorizations × 3 TapeOut evaluations = 300,000 potential evaluations",
    "cause": "The rendered ecosystem animation is sampled one increment before its terminal counter state as the scene cuts to the closing frame. This is a presentation-rendering artifact, not an arithmetic or activity-model result.",
    "correction_required_before_final_export": "Make the ecosystem counter reach and hold 300,000 before the scene transition, then re-render the silent master before final audio export.",
}


def run(command: list[str]) -> None:
    print("$", " ".join(command))
    subprocess.run(command, check=True)


def probe_duration(path: Path) -> float:
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        check=True,
        capture_output=True,
        text=True,
    )
    return float(result.stdout.strip())


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*", text))


def require_tools() -> None:
    missing = [tool for tool in ("say", "ffmpeg", "ffprobe") if shutil.which(tool) is None]
    if missing:
        raise RuntimeError(f"Missing required local tools: {', '.join(missing)}")
    if not MASTER.exists():
        raise RuntimeError(f"Approved silent master not found: {MASTER}")
    if abs(probe_duration(MASTER) - MASTER_DURATION) > 0.02:
        raise RuntimeError("Approved silent master duration does not match the audited 154.934 seconds")


def synthesize_segments() -> list[dict[str, object]]:
    SEGMENTS_DIR.mkdir(parents=True, exist_ok=True)
    measured: list[dict[str, object]] = []
    for segment_id, start, end, text in SEGMENTS:
        path = SEGMENTS_DIR / f"{segment_id}.aiff"
        speech_rate = SPEED_OVERRIDES.get(segment_id, SPEECH_RATE_WPM)
        run([
            "say",
            "-v",
            VOICE,
            "-r",
            str(speech_rate),
            "-o",
            str(path),
            str(text),
        ])
        duration = probe_duration(path)
        measured.append({
            "id": segment_id,
            "visual_start": start,
            "visual_end": end,
            "text": text,
            "word_count": word_count(text),
            "voice": VOICE,
            "voice_locale": VOICE_LOCALE,
            "speech_rate_wpm": speech_rate,
            "file": str(path.relative_to(REPO)),
            "actual_duration": round(duration, 6),
            "audio_start": start,
            "audio_end": round(start + duration, 6),
            "fits_visual_window": start + duration <= end + 1e-6,
            "text_change": TEXT_CHANGES.get(segment_id),
        })
        print(f"{segment_id}: {duration:.3f}s in {end - start:.3f}s window")
    return measured


def validate_segment_timing(segments: list[dict[str, object]]) -> None:
    overruns = [
        {
            "id": item["id"],
            "overrun_seconds": round(float(item["audio_end"]) - float(item["visual_end"]), 6),
        }
        for item in segments
        if not bool(item["fits_visual_window"])
    ]
    overlaps = []
    for left, right in zip(segments, segments[1:]):
        overlap = float(left["audio_end"]) - float(right["audio_start"])
        if overlap > MIN_GAP:
            overlaps.append({
                "left": left["id"],
                "right": right["id"],
                "overlap_seconds": round(overlap, 6),
            })
    if overruns or overlaps:
        raise RuntimeError(json.dumps({"window_overruns": overruns, "audio_overlaps": overlaps}, indent=2))


def build_narration_track(segments: list[dict[str, object]]) -> None:
    inputs = [
        "-f", "lavfi", "-t", f"{MASTER_DURATION:.3f}", "-i", "anullsrc=r=48000:cl=mono",
    ]
    filters = ["[0:a]aresample=48000[base]"]
    mix_labels = ["[base]"]
    for index, item in enumerate(segments, start=1):
        inputs.extend(["-i", str(REPO / str(item["file"]))])
        delay_ms = round(float(item["audio_start"]) * 1000)
        label = f"[seg{index}]"
        filters.append(f"[{index}:a]aresample=48000,adelay={delay_ms}:all=1{label}")
        mix_labels.append(label)
    filters.append(
        "".join(mix_labels)
        + f"amix=inputs={len(mix_labels)}:duration=first:dropout_transition=0:normalize=0,"
        "alimiter=limit=0.95:attack=5:release=50:level=disabled[aout]"
    )
    run([
        "ffmpeg", "-y", *inputs,
        "-filter_complex", ";".join(filters),
        "-map", "[aout]",
        "-c:a", "pcm_s16le",
        "-ar", "48000",
        "-ac", "1",
        "-t", f"{MASTER_DURATION:.3f}",
        str(NARRATION_TRACK),
    ])


def build_rehearsal_video() -> None:
    run([
        "ffmpeg", "-y",
        "-i", str(MASTER),
        "-i", str(NARRATION_TRACK),
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        "-ac", "1",
        "-t", f"{MASTER_DURATION:.3f}",
        "-movflags", "+faststart",
        str(REHEARSAL),
    ])


def validate(segments: list[dict[str, object]]) -> dict[str, object]:
    validate_segment_timing(segments)
    track_duration = probe_duration(NARRATION_TRACK)
    rehearsal_duration = probe_duration(REHEARSAL)
    validation = {
        "missing_segments": [item["id"] for item in segments if not Path(REPO / str(item["file"])).exists()],
        "window_overruns": [],
        "audio_overlaps": [],
        "narration_track_duration": round(track_duration, 6),
        "rehearsal_video_duration": round(rehearsal_duration, 6),
        "master_duration": MASTER_DURATION,
        "video_matches_master_duration": abs(rehearsal_duration - MASTER_DURATION) <= 0.02,
        "audio_track_matches_master_duration": abs(track_duration - MASTER_DURATION) <= 0.02,
        "video_stream_copied_without_reencode": True,
        "source_master_sha256": sha256(MASTER),
        "has_background_music": False,
        "has_sound_effects": False,
        "counter_defect": COUNTER_DEFECT,
    }
    if validation["missing_segments"]:
        raise RuntimeError(json.dumps(validation, indent=2))
    if not validation["video_matches_master_duration"] or not validation["audio_track_matches_master_duration"]:
        raise RuntimeError(json.dumps(validation, indent=2))
    return validation


def main() -> int:
    require_tools()
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    segments = synthesize_segments()
    validate_segment_timing(segments)
    build_narration_track(segments)
    build_rehearsal_video()
    validation = validate(segments)
    manifest = {
        "schema_version": 1,
        "purpose": "second temporary zero-cost macOS TTS narration rehearsal",
        "master_video": str(MASTER.relative_to(REPO)),
        "rehearsal_video": str(REHEARSAL.relative_to(REPO)),
        "narration_track": str(NARRATION_TRACK.relative_to(REPO)),
        "master_duration": MASTER_DURATION,
        "voice": VOICE,
        "voice_locale": VOICE_LOCALE,
        "voice_selection_note": "Daniel is the existing installed en_GB macOS voice used for the temporary rehearsal. Final narration accent remains a later production decision.",
        "speech_rate_wpm": SPEECH_RATE_WPM,
        "speech_rate_overrides_wpm": SPEED_OVERRIDES,
        "background_music": False,
        "sound_effects": False,
        "segment_placement_policy": "Each segment starts at its audited visual anchor. Subsequent segments are never shifted by an earlier audio duration.",
        "segments": segments,
        "validation": validation,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"manifest": str(MANIFEST), "validation": validation}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
