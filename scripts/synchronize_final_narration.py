#!/usr/bin/env python3
"""Synchronize the cached final narration against rendered visual anchors.

This pass deliberately does not call ElevenLabs. It reuses the already generated
segment files, inserts only measured visual holds, and writes a separate MP4.
The source silent master and the previous narrated master are never overwritten.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any


REPO = Path(__file__).resolve().parents[1]
MASTER = REPO / "private/transcripta-final-voice-preparation/transcripta-phase4-final-voice-preparation-silent-preview-corrected.mp4"
SEGMENTS_DIR = REPO / "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/segments"
OUTPUT_DIR = REPO / "private/transcripta-final-voice-preparation/elevenlabs-premade-v4"
VISUAL_TEMP = OUTPUT_DIR / "synchronization-corrected-visual.mp4"
NARRATION_TEMP = OUTPUT_DIR / "synchronization-corrected-narration.wav"
OUTPUT = OUTPUT_DIR / "transcripta-phase4-final-voice-preparation-final-narrated-synchronized.mp4"
REPORT = OUTPUT_DIR / "synchronization-report.json"

# These are source-master timestamps measured from rendered frames. Each hold
# clones the last frame before the next rendered scene so the existing browser
# footage remains intact while the cached narration gets its required reading
# window.
VISUAL_HOLDS = [
    {
        "sourceCut": 52.533333,
        "duration": 3.5,
        "label": "payment-confirmation-read-window",
        "reason": "Keep the genuine successful payment confirmation visible through the Confirmed line before the request-received transition.",
    },
    {
        "sourceCut": 88.900000,
        "duration": 1.7,
        "label": "tapeout-policy-read-window",
        "reason": "Keep the four-condition TapeOut policy diagram visible through the fail-closed explanation.",
    },
    {
        "sourceCut": 93.900000,
        "duration": 2.0,
        "label": "integrity-read-window",
        "reason": "Keep the X Layer integrity and history evidence visible through the accountability explanation.",
    },
    {
        "sourceCut": 104.400000,
        "duration": 0.8,
        "label": "adoption-read-window",
        "reason": "Keep the institutional adoption path visible through the end of the Universities keep their systems and authority sentence.",
    },
]

# Starts are output-video timestamps. Durations come from the cached MP3 files;
# no audio is regenerated or time-stretched in this pass.
AUDIO_SCHEDULE = {
    "01": 0.000000,
    "02": 9.850000,
    "03": 24.150000,
    "04": 28.000000,
    "05": 31.950000,
    "06": 45.750000,
    "07": 49.400000,
    "08": 55.950000,
    "09": 56.950000,
    "10": 61.250000,
    "11": 65.900000,
    "12": 71.300000,
    "13": 80.950000,
    "14": 86.450000,
    "15": 94.150000,
    "16": 101.150000,
    "17": 106.700000,
    "18": 113.300000,
    "19": 118.000000,
    "20": 133.800000,
    "21": 139.300000,
    "22": 147.100000,
    "23": 152.900000,
    "25": 158.450000,
}

# Segment 02 contains a deliberate pause between “Manipulated records” and
# “Unreliable infrastructure”. Extend that existing pause locally so the
# cached phrase lands on the rendered 503/service-unavailable photograph. The
# MP3 itself is never modified or regenerated.
INTERNAL_AUDIO_ADJUSTMENTS = {
    "02": {
        "splitAt": 6.725333,
        "insertedSilence": 2.500000,
        "reason": "Align the cached Unreliable infrastructure phrase with the rendered 503/service-unavailable photograph.",
    }
}

SEGMENT_FILES = {
    "01": "01-opening-scholarship.mp3",
    "02": "02-problem-consequences.mp3",
    "03": "03-brand-reveal.mp3",
    "04": "04-selene-certified-record.mp3",
    "05": "05-destination-entry.mp3",
    "06": "06-review-payment.mp3",
    "07": "07-no-repeat-work.mp3",
    "08": "08-request-confirmed.mp3",
    "09": "09-count-and-reference.mp3",
    "10": "10-institution-delivery.mp3",
    "11": "11-recipient-verification.mp3",
    "12": "12-five-failures-one-layer.mp3",
    "13": "13-certified-record-reuse.mp3",
    "14": "14-tapeout-four-conditions.mp3",
    "15": "15-x-layer-accountability.mp3",
    "16": "16-infrastructure-continuity.mp3",
    "17": "17-progressive-adoption.mp3",
    "18": "18-mainnet-evidence.mp3",
    "19": "19-managed-saas-adoption.mp3",
    "20": "20-commercial-model.mp3",
    "21": "21-commercial-result.mp3",
    "22": "22-recurring-utility.mp3",
    "23": "23-additional-activity.mp3",
    "25": "25-closing-brand.mp3",
}


def run(command: list[str], *, capture: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        command,
        check=True,
        text=True,
        capture_output=capture,
    )


def duration_seconds(path: Path) -> float:
    result = run(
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
        capture=True,
    )
    return float(result.stdout.strip())


def build_visual_track() -> float:
    filters: list[str] = []
    labels: list[str] = []
    previous = 0.0
    for index, hold in enumerate(VISUAL_HOLDS):
        segment_label = f"v{index}"
        filters.append(
            f"[0:v]trim=start={previous:.6f}:end={hold['sourceCut']:.6f},setpts=PTS-STARTPTS[{segment_label}]"
        )
        held_label = f"h{index}"
        filters.append(
            f"[{segment_label}]tpad=stop_mode=clone:stop_duration={hold['duration']:.6f}[{held_label}]"
        )
        labels.append(f"[{held_label}]")
        previous = float(hold["sourceCut"])

    tail_index = len(VISUAL_HOLDS)
    tail_label = f"v{tail_index}"
    filters.append(
        f"[0:v]trim=start={previous:.6f},setpts=PTS-STARTPTS[{tail_label}]"
    )
    labels.append(f"[{tail_label}]")
    filters.append(
        "".join(labels)
        + f"concat=n={len(labels)}:v=1:a=0,setpts=PTS-STARTPTS[v]"
    )

    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(MASTER),
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[v]",
            "-an",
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
            "-movflags",
            "+faststart",
            str(VISUAL_TEMP),
        ]
    )
    return duration_seconds(VISUAL_TEMP)


def build_narration_track(assembly_duration: float) -> dict[str, dict[str, Any]]:
    inputs: list[str] = []
    filters: list[str] = []
    labels: list[str] = []
    schedule: dict[str, dict[str, Any]] = {}
    for index, segment_id in enumerate(AUDIO_SCHEDULE):
        path = SEGMENTS_DIR / SEGMENT_FILES[segment_id]
        if not path.exists():
            raise FileNotFoundError(path)
        inputs.extend(["-i", str(path)])
        label = f"a{index}"
        start = float(AUDIO_SCHEDULE[segment_id])
        duration = duration_seconds(path)
        adjustment = INTERNAL_AUDIO_ADJUSTMENTS.get(segment_id)
        effective_duration = duration + float(adjustment["insertedSilence"]) if adjustment else duration
        end = start + effective_duration
        if end > assembly_duration + 0.05:
            raise RuntimeError(
                f"Segment {segment_id} ends at {end:.3f}s beyond the {assembly_duration:.3f}s video."
            )
        if adjustment:
            split_at = float(adjustment["splitAt"])
            inserted_silence = float(adjustment["insertedSilence"])
            pre_label = f"{label}pre"
            post_label = f"{label}post"
            filters.append(
                f"[{index}:a]atrim=start=0:end={split_at:.6f},asetpts=PTS-STARTPTS,"
                f"adelay={round(start * 1000)}:all=1[{pre_label}]"
            )
            filters.append(
                f"[{index}:a]atrim=start={split_at:.6f},asetpts=PTS-STARTPTS,"
                f"adelay={round((start + split_at + inserted_silence) * 1000)}:all=1[{post_label}]"
            )
            labels.extend([f"[{pre_label}]", f"[{post_label}]"])
        else:
            delay_ms = round(start * 1000)
            filters.append(f"[{index}:a]adelay={delay_ms}:all=1[{label}]")
            labels.append(f"[{label}]")
        schedule[segment_id] = {
            "filename": SEGMENT_FILES[segment_id],
            "start": round(start, 6),
            "duration": round(effective_duration, 6),
            "end": round(end, 6),
        }
        if adjustment:
            schedule[segment_id]["internalAdjustment"] = adjustment

    filters.append(
        "".join(labels)
        + f"amix=inputs={len(labels)}:duration=longest:dropout_transition=0:normalize=0," 
        f"apad=whole_dur={assembly_duration:.6f},atrim=duration={assembly_duration:.6f},asetpts=PTS-STARTPTS[a]"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            *inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[a]",
            "-c:a",
            "pcm_s16le",
            "-ar",
            "44100",
            "-ac",
            "2",
            str(NARRATION_TEMP),
        ]
    )
    return schedule


def assemble(assembly_duration: float) -> None:
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(VISUAL_TEMP),
            "-i",
            str(NARRATION_TEMP),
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
            "44100",
            "-ac",
            "2",
            "-t",
            f"{assembly_duration:.6f}",
            "-movflags",
            "+faststart",
            str(OUTPUT),
        ]
    )


def validate(schedule: dict[str, dict[str, Any]], visual_duration: float) -> dict[str, Any]:
    final_duration = duration_seconds(OUTPUT)
    previous_end = -1.0
    overlaps: list[dict[str, Any]] = []
    for segment_id, item in schedule.items():
        if item["start"] < previous_end - 0.02:
            overlaps.append({"segmentId": segment_id, "overlapSeconds": round(previous_end - item["start"], 6)})
        previous_end = item["end"]
    if overlaps:
        raise RuntimeError(f"Narration segments overlap: {overlaps}")
    if final_duration >= 180.0:
        raise RuntimeError(f"Corrected video is not below 180 seconds: {final_duration:.3f}")
    if abs(final_duration - visual_duration) > 0.08:
        raise RuntimeError(
            f"Audio/video duration mismatch: video={final_duration:.3f}, visual={visual_duration:.3f}"
        )
    return {
        "finalDurationSeconds": round(final_duration, 6),
        "visualDurationSeconds": round(visual_duration, 6),
        "narrationDurationSeconds": round(duration_seconds(NARRATION_TEMP), 6),
        "segmentOverlaps": overlaps,
        "allCachedAudioReused": True,
        "audioRegenerated": False,
        "backgroundMusic": False,
        "soundEffects": False,
        "under180Seconds": final_duration < 180.0,
    }


def main() -> None:
    if not MASTER.exists():
        raise FileNotFoundError(MASTER)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    source_duration = duration_seconds(MASTER)
    visual_duration = build_visual_track()
    schedule = build_narration_track(visual_duration)
    assemble(visual_duration)
    validation = validate(schedule, visual_duration)

    report = {
        "version": 1,
        "sourceSilentMaster": str(MASTER.relative_to(REPO)),
        "previousNarratedMasterPreserved": "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated.mp4",
        "output": str(OUTPUT.relative_to(REPO)),
        "sourceDurationSeconds": round(source_duration, 6),
        "audioSource": "cached ElevenLabs Eric / eleven_v4 segment MP3s",
        "voiceId": "cjVigY5qzO86Huf0OWal",
        "modelId": "eleven_v4",
        "visualHolds": VISUAL_HOLDS,
        "audioSchedule": schedule,
        "semanticAnchors": [
            {"outputTime": 7.50, "event": "first problem photograph begins", "audio": "01 opening has already established the scholarship stakes"},
            {"outputTime": 12.85, "event": "corruption and revenue leakage photograph begins", "audio": "02 Unofficial charges"},
            {"outputTime": 19.00, "event": "infrastructure interruptions / 503 photograph begins", "audio": "02 Unreliable infrastructure"},
            {"outputTime": 24.15, "event": "dedicated Transcripta brand reveal is stable", "audio": "03 Transcripta"},
            {"outputTime": 28.00, "event": "graduate portal is stable", "audio": "04 Meet Selene"},
            {"outputTime": 49.45, "event": "successful payment confirmation appears", "audio": "07 benefit cadence begins after the local test payment resolves"},
            {"outputTime": 55.95, "event": "payment confirmation remains held", "audio": "08 Confirmed"},
            {"outputTime": 56.50, "event": "request-received state begins", "audio": "09 track request"},
            {"outputTime": 86.00, "event": "TapeOut policy diagram is visible", "audio": "14 TapeOut checks"},
            {"outputTime": 91.50, "event": "X Layer integrity scene begins", "audio": "15 X Layer anchors"},
            {"outputTime": 100.50, "event": "service-continuity scene is visible", "audio": "16 university outages"},
            {"outputTime": 106.60, "event": "institutional adoption scene is visible", "audio": "17 Universities keep their systems"},
            {"outputTime": 112.50, "event": "historical X Layer evidence is visible", "audio": "18 mainnet"},
            {"outputTime": 121.80, "event": "managed SaaS adoption scene is visible", "audio": "19 Transcripta manages the infrastructure"},
            {"outputTime": 140.00, "event": "full commercial amount reaches ₦1,500,000,000", "audio": "21 one point five billion naira"},
            {"outputTime": 147.10, "event": "ecosystem activity scene begins", "audio": "22 recurring utility"},
            {"outputTime": 157.80, "event": "exact ecosystem counters hold at 250,000 and 300,000", "audio": "24 silent visual read hold"},
            {"outputTime": 158.40, "event": "closing brand screen begins", "audio": "25 Transcripta"},
        ],
        "validation": validation,
        "internalAudioAdjustments": INTERNAL_AUDIO_ADJUSTMENTS,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(OUTPUT), "report": str(REPORT), **validation}, indent=2))


if __name__ == "__main__":
    main()
