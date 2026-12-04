#!/usr/bin/env python3
"""Build the private, zero-cost macOS TTS narration rehearsal.

The approved silent presentation is treated as an immutable input. This tool
only writes under private/transcripta-narration-rehearsal/ and records the
source script, requested windows, measured segment durations, and validation
results in a private JSON manifest.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path


REPO = Path(__file__).resolve().parents[1]
MASTER = REPO / "private/transcripta-phase4-final-amendments-silent-preview.mp4"
OUT_ROOT = REPO / "private/transcripta-narration-rehearsal"
SEGMENTS = OUT_ROOT / "segments"
MANIFEST = OUT_ROOT / "timing-manifest.json"
NARRATION_TRACK = OUT_ROOT / "narration-track.wav"
REHEARSAL = OUT_ROOT / "transcripta-phase4-final-amendments-narrated-rehearsal.mp4"

VOICE = "Daniel"
VOICE_LOCALE = "en_GB"
RATE_WPM = 165
MASTER_DURATION = 154.934
MIN_SEGMENT_GAP = 0.18

# The first pair is the approximate window supplied in the rehearsal brief.
# The second pair is the corresponding precise scene boundary from the
# approved 154.934-second master. Segment placement uses the precise boundary.
SEGMENT_DATA = [
    {
        "id": "01-human-cost",
        "brief_start": 0.0,
        "brief_end": 11.0,
        "master_start": 0.0,
        "master_end": 11.175,
        "text": "Imagine losing a scholarship abroad, not because you lack the qualifications, but because your university couldn't or wouldn't deliver your transcript on time.",
    },
    {
        "id": "02-underlying-problems",
        "brief_start": 11.0,
        "brief_end": 23.0,
        "master_start": 11.175,
        "master_end": 22.825,
        "text": "Weeks of waiting. Endless follow-ups. Exorbitant unofficial charges. Graduates lose opportunities, universities lose revenue, and manual processes leave academic records vulnerable to errors and deliberate manipulation.",
    },
    {
        "id": "03-introducing-transcripta",
        "brief_start": 23.0,
        "brief_end": 28.0,
        "master_start": 22.825,
        "master_end": 28.300,
        "text": "Introducing Transcripta. Approve once. Deliver on demand. Verify independently.",
    },
    {
        "id": "04-graduate-experience",
        "brief_start": 28.0,
        "brief_end": 38.0,
        "master_start": 28.300,
        "master_end": 38.050,
        "text": "Meet Selene, a graduate requesting her transcript for international admission. She simply provides her details and selects her destination.",
    },
    {
        "id": "05-payment",
        "brief_start": 38.0,
        "brief_end": 46.0,
        "master_start": 38.050,
        "master_end": 46.375,
        "text": "She reviews her request and completes payment. No repeated visits to the university. No endless follow-ups.",
    },
    {
        "id": "06-institutional-automation",
        "brief_start": 46.0,
        "brief_end": 52.0,
        "master_start": 46.375,
        "master_end": 51.850,
        "text": "Transcripta locates her certified record and automatically authorizes its delivery.",
    },
    {
        "id": "07-recipient-experience",
        "brief_start": 52.0,
        "brief_end": 57.0,
        "master_start": 51.850,
        "master_end": 57.325,
        "text": "The receiving institution can securely access and independently verify her official transcript.",
    },
    {
        "id": "08-fundamental-difference",
        "brief_start": 57.0,
        "brief_end": 70.0,
        "master_start": 57.325,
        "master_end": 70.400,
        "text": "Why repeatedly process an academic record that has already been approved? Transcripta allows universities to reuse certified records, reducing administrative work, human errors and opportunities for unofficial intervention.",
    },
    {
        "id": "09-why-tapeout",
        "brief_start": 70.0,
        "brief_end": 84.0,
        "master_start": 70.400,
        "master_end": 83.950,
        "text": "Every release must pass TapeOut. Is the record certified? Is payment confirmed? Is the recipient authorized? Is the record still valid? If the policy fails, delivery stops.",
    },
    {
        "id": "10-why-x-layer",
        "brief_start": 84.0,
        "brief_end": 98.0,
        "master_start": 83.950,
        "master_end": 98.450,
        "text": "X Layer makes critical transactions and record changes independently verifiable. Records can be corrected, but history cannot simply be erased. We've successfully demonstrated TapeOut-powered execution on X Layer mainnet.",
    },
    {
        "id": "11-infrastructure-continuity",
        "brief_start": 98.0,
        "brief_end": 109.0,
        "master_start": 98.450,
        "master_end": 108.600,
        "text": "Even when university record systems go offline, previously certified and securely preserved transcripts can remain accessible through Transcripta.",
    },
    {
        "id": "12-easy-adoption",
        "brief_start": 109.0,
        "brief_end": 126.0,
        "master_start": 108.600,
        "master_end": 126.425,
        "text": "Powered by TapeOut and X Layer, without the complexity. Our managed platform is designed for non-Web3 users. Universities retain their identity, academic authority and pricing. We start with institutional pilots and expand progressively.",
    },
    {
        "id": "13-commercial-opportunity",
        "brief_start": 126.0,
        "brief_end": 140.0,
        "master_start": 126.425,
        "master_end": 139.975,
        "text": "Just ten universities could generate one point five billion naira in annual transcript payments under our illustrative model, creating recurring commercial opportunities for universities and Transcripta.",
    },
    {
        "id": "14-ecosystem-value-and-closing",
        "brief_start": 140.0,
        "brief_end": 152.0,
        "master_start": 139.975,
        "master_end": 152.100,
        "text": "That's potentially two hundred and fifty thousand X Layer transactions and three hundred thousand TapeOut evaluations. Transcripta. Your transcript, without the wait. Starting with Nigeria. Built for the world.",
    },
]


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


def require_tools() -> None:
    missing = [tool for tool in ("say", "ffmpeg", "ffprobe") if shutil.which(tool) is None]
    if missing:
        raise RuntimeError(f"Missing required local tools: {', '.join(missing)}")
    if not MASTER.exists():
        raise RuntimeError(f"Approved silent master not found: {MASTER}")


def generate_segments() -> list[dict[str, object]]:
    SEGMENTS.mkdir(parents=True, exist_ok=True)
    measured: list[dict[str, object]] = []
    for item in SEGMENT_DATA:
        path = SEGMENTS / f"{item['id']}.aiff"
        run([
            "say",
            "-v",
            VOICE,
            "-r",
            str(RATE_WPM),
            "-o",
            str(path),
            str(item["text"]),
        ])
        duration = probe_duration(path)
        measured_item = {
            **item,
            "file": str(path.relative_to(REPO)),
            "voice": VOICE,
            "voice_locale": VOICE_LOCALE,
            "speech_rate_wpm": RATE_WPM,
            "actual_duration": round(duration, 6),
            "requested_start": item["master_start"],
            "requested_end": round(float(item["master_start"]) + duration, 6),
            "fits_requested_master_window": float(item["master_start"]) + duration <= float(item["master_end"]) + 1e-6,
        }
        measured.append(measured_item)
        print(f"{item['id']}: {duration:.3f}s; window {item['master_end'] - item['master_start']:.3f}s")

    previous_end = -MIN_SEGMENT_GAP
    for item in measured:
        requested_start = float(item["requested_start"])
        actual_start = max(requested_start, previous_end + MIN_SEGMENT_GAP)
        item["actual_start"] = round(actual_start, 6)
        item["actual_end"] = round(actual_start + float(item["actual_duration"]), 6)
        item["shift_from_requested_start"] = round(actual_start - requested_start, 6)
        item["placement_note"] = (
            "started at the precise master scene boundary"
            if item["shift_from_requested_start"] == 0
            else "shifted later to preserve a natural non-overlap pause"
        )
        previous_end = float(item["actual_end"])
    return measured


def build_narration_track(measured: list[dict[str, object]]) -> None:
    # The first input fixes the output duration; each following segment is
    # delayed to its precise master-scene start before being mixed into it.
    inputs = [
        "-f", "lavfi", "-t", f"{MASTER_DURATION:.3f}", "-i",
        "anullsrc=r=48000:cl=mono",
    ]
    filters = ["[0:a]aresample=48000[base]"]
    mix_labels = ["[base]"]
    for index, item in enumerate(measured, start=1):
        inputs.extend(["-i", str(REPO / str(item["file"]))])
        delay_ms = round(float(item["actual_start"]) * 1000)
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


def validate(measured: list[dict[str, object]]) -> dict[str, object]:
    overlaps: list[dict[str, object]] = []
    missing: list[str] = []
    out_of_window: list[dict[str, object]] = []
    for index, item in enumerate(measured):
        if not (SEGMENTS / Path(str(item["file"])).name).exists():
            missing.append(str(item["id"]))
        if not bool(item["fits_requested_master_window"]):
            out_of_window.append({
                "id": item["id"],
                "overrun_seconds": round(float(item["requested_end"]) - float(item["master_end"]), 6),
                "requested_window": [item["master_start"], item["master_end"]],
            })
        if index + 1 < len(measured):
            next_item = measured[index + 1]
            if float(item["actual_end"]) > float(next_item["actual_start"]) + 1e-6:
                overlaps.append({
                    "left": item["id"],
                    "right": next_item["id"],
                    "overlap_seconds": round(float(item["actual_end"]) - float(next_item["actual_start"]), 6),
                })

    track_duration = probe_duration(NARRATION_TRACK)
    rehearsal_duration = probe_duration(REHEARSAL)
    result = {
        "missing_segments": missing,
        "requested_window_overruns": out_of_window,
        "overlaps": overlaps,
        "narration_track_duration": round(track_duration, 6),
        "rehearsal_video_duration": round(rehearsal_duration, 6),
        "master_duration": MASTER_DURATION,
        "video_matches_master_duration": abs(rehearsal_duration - MASTER_DURATION) <= 0.02,
        "audio_track_matches_master_duration": abs(track_duration - MASTER_DURATION) <= 0.02,
        "source_master_unchanged": True,
        "has_background_music": False,
        "has_sound_effects": False,
    }
    if missing or overlaps:
        raise RuntimeError(f"Narration timing validation failed: {json.dumps(result, indent=2)}")
    if not result["video_matches_master_duration"] or not result["audio_track_matches_master_duration"]:
        raise RuntimeError(f"Duration validation failed: {json.dumps(result, indent=2)}")
    return result


def main() -> int:
    require_tools()
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    measured = generate_segments()
    build_narration_track(measured)
    build_rehearsal_video()
    validation = validate(measured)
    manifest = {
        "schema_version": 1,
        "purpose": "temporary zero-cost macOS TTS narration rehearsal",
        "master_video": str(MASTER.relative_to(REPO)),
        "narration_track": str(NARRATION_TRACK.relative_to(REPO)),
        "rehearsal_video": str(REHEARSAL.relative_to(REPO)),
        "master_duration": MASTER_DURATION,
        "voice": VOICE,
        "voice_locale": VOICE_LOCALE,
        "voice_selection_note": "Daniel is an installed en_GB macOS voice. No Nigerian English voice was installed; this is a temporary TTS rehearsal, not the final Nigerian-accent narration.",
        "speech_rate_wpm": RATE_WPM,
        "background_music": False,
        "sound_effects": False,
        "segments": measured,
        "validation": validation,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"manifest": str(MANIFEST), "validation": validation}, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except subprocess.CalledProcessError as error:
        print(f"Command failed with exit code {error.returncode}", file=sys.stderr)
        raise
