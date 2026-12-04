#!/usr/bin/env python3
"""Render a natural-continuity synchronization pass from cached narration.

This pass does not call ElevenLabs, regenerate audio, or alter the cached MP3
waveforms. It retimes the opening visual montage to the existing narration and
keeps measured visual holds for the genuine browser and technical walkthrough.
The earlier narrated and synchronized masters are written nowhere by this
script and remain preserved.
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
OPENING_BASE_TEMP = OUTPUT_DIR / "natural-continuity-opening-base.mp4"
VISUAL_TEMP = OUTPUT_DIR / "natural-continuity-visual.mp4"
NARRATION_TEMP = OUTPUT_DIR / "natural-continuity-narration.wav"
OUTPUT = OUTPUT_DIR / "transcripta-phase4-final-voice-preparation-final-narrated-natural-continuity.mp4"
REPORT = OUTPUT_DIR / "natural-continuity-report.json"

# The source frame audit found the 503/service-unavailable card fully visible
# at 19.0s. The natural cached phrase starts at 16.575s when segment 02 starts
# at 9.85s, so the opening montage is shortened by cutting forward from the
# preceding problem card to the 503 card at exactly that narration point.
OPENING_RETIME = {
    "firstPartEnd": 16.600000,
    "infrastructureSourceStart": 19.000000,
    "infrastructureSourceEnd": 23.600000,
    "questionHold": 0.400000,
    "brandSourceStart": 24.000000,
}

# These are cuts on the shortened opening-base timeline. The source events
# after the opening cut are 2.4s earlier, and each preceding visual hold shifts
# later base cuts forward by its own duration.
VISUAL_HOLDS = [
    {
        "baseCut": 50.133333,
        "sourceCut": 52.533333,
        "duration": 3.5,
        "label": "payment-confirmation-read-window",
        "reason": "Keep the genuine successful payment confirmation visible through the Confirmed line before the request-received transition.",
    },
    {
        "baseCut": 90.000000,
        "sourceCut": 88.900000,
        "duration": 1.7,
        "label": "tapeout-policy-read-window",
        "reason": "Keep the four-condition TapeOut policy diagram visible through the fail-closed explanation.",
    },
    {
        "baseCut": 96.700000,
        "sourceCut": 93.900000,
        "duration": 2.0,
        "label": "integrity-read-window",
        "reason": "Keep the X Layer integrity and history evidence visible through the accountability explanation.",
    },
    {
        "baseCut": 108.200000,
        "sourceCut": 104.400000,
        "duration": 0.8,
        "label": "adoption-read-window",
        "reason": "Keep the institutional adoption path visible through the end of the Universities keep their systems and authority sentence.",
    },
]

# Starts are output-video timestamps. Durations come directly from the cached
# MP3 files; no audio is regenerated, rewritten, or time-stretched.
AUDIO_SCHEDULE = {
    "01": 0.000000,
    "02": 9.850000,
    "03": 21.650000,
    "04": 25.600000,
    "05": 29.550000,
    "06": 43.350000,
    "07": 47.000000,
    "08": 53.550000,
    "09": 54.550000,
    "10": 58.850000,
    "11": 63.500000,
    "12": 68.900000,
    "13": 78.550000,
    "14": 84.050000,
    "15": 91.750000,
    "16": 98.750000,
    "17": 104.300000,
    "18": 110.900000,
    "19": 115.600000,
    "20": 131.400000,
    "21": 136.900000,
    "22": 144.700000,
    "23": 150.500000,
    "25": 156.050000,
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

# All measured final-mix silences above 0.7s are intentional visual windows.
# The natural cached segments have no internal pause above 0.7s at the measured
# -35dB threshold. These values come from silencedetect on the rendered AAC
# track and are included in the report for an explicit editorial assessment.
SILENCE_ASSESSMENTS = [
    {
        "start": 8.065620,
        "end": 9.914600,
        "duration": 1.848980,
        "purpose": "Deliberate opening beat after the scholarship stakes before the problem list begins.",
        "decision": "retain",
    },
    {
        "start": 32.784000,
        "end": 43.414500,
        "duration": 10.630500,
        "purpose": "Genuine browser walkthrough window for destination entry, review, and payment preparation.",
        "decision": "retain",
    },
    {
        "start": 73.113200,
        "end": 78.578900,
        "duration": 5.465700,
        "purpose": "Presentation bridge from the workflow explanation into the technical architecture sequence.",
        "decision": "retain",
    },
    {
        "start": 82.224700,
        "end": 84.094100,
        "duration": 1.869400,
        "purpose": "Technical scene setup before the TapeOut four-condition explanation.",
        "decision": "retain",
    },
    {
        "start": 90.964500,
        "end": 91.797500,
        "duration": 0.832900,
        "purpose": "Short technical transition between the TapeOut policy read and the X Layer integrity scene.",
        "decision": "retain",
    },
    {
        "start": 103.496000,
        "end": 104.321000,
        "duration": 0.824900,
        "purpose": "Short technical transition from infrastructure continuity into institutional adoption.",
        "decision": "retain",
    },
    {
        "start": 110.185000,
        "end": 110.937000,
        "duration": 0.752000,
        "purpose": "Short transition from adoption framing into the separately identified historical mainnet evidence.",
        "decision": "retain",
    },
    {
        "start": 143.801000,
        "end": 144.756000,
        "duration": 0.954900,
        "purpose": "Commercial-result read window before the ecosystem-activity scene begins.",
        "decision": "retain",
    },
    {
        "start": 153.567000,
        "end": 156.094000,
        "duration": 2.526900,
        "purpose": "Intentional ecosystem-counter read window and transition into the closing brand screen.",
        "decision": "retain",
    },
]


def run(command: list[str], *, capture: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, check=True, text=True, capture_output=capture)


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


def build_opening_base() -> float:
    filters = [
        "[0:v]trim=start=0:end=16.600000,setpts=PTS-STARTPTS[o0]",
        "[0:v]trim=start=19.000000:end=23.600000,setpts=PTS-STARTPTS[o1]",
        "[o1]tpad=stop_mode=clone:stop_duration=0.400000[o1h]",
        "[0:v]trim=start=24.000000,setpts=PTS-STARTPTS[o2]",
        "[o0][o1h][o2]concat=n=3:v=1:a=0,setpts=PTS-STARTPTS[v]",
    ]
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
            str(OPENING_BASE_TEMP),
        ]
    )
    return duration_seconds(OPENING_BASE_TEMP)


def build_visual_track() -> float:
    filters: list[str] = []
    labels: list[str] = []
    previous = 0.0
    for index, hold in enumerate(VISUAL_HOLDS):
        segment_label = f"v{index}"
        filters.append(
            f"[0:v]trim=start={previous:.6f}:end={hold['baseCut']:.6f},setpts=PTS-STARTPTS[{segment_label}]"
        )
        held_label = f"h{index}"
        filters.append(
            f"[{segment_label}]tpad=stop_mode=clone:stop_duration={hold['duration']:.6f}[{held_label}]"
        )
        labels.append(f"[{held_label}]")
        previous = float(hold["baseCut"])

    tail_label = f"v{len(VISUAL_HOLDS)}"
    filters.append(f"[0:v]trim=start={previous:.6f},setpts=PTS-STARTPTS[{tail_label}]")
    labels.append(f"[{tail_label}]")
    filters.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=0,setpts=PTS-STARTPTS[v]")

    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(OPENING_BASE_TEMP),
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
    previous_end = 0.0
    for index, segment_id in enumerate(AUDIO_SCHEDULE):
        path = SEGMENTS_DIR / SEGMENT_FILES[segment_id]
        if not path.exists():
            raise FileNotFoundError(path)
        inputs.extend(["-i", str(path)])
        label = f"a{index}"
        start = float(AUDIO_SCHEDULE[segment_id])
        duration = duration_seconds(path)
        end = start + duration
        if start < previous_end - 0.02:
            raise RuntimeError(
                f"Cached segments overlap: {segment_id} starts at {start:.3f}s after {previous_end:.3f}s."
            )
        if end > assembly_duration + 0.05:
            raise RuntimeError(
                f"Segment {segment_id} ends at {end:.3f}s beyond the {assembly_duration:.3f}s video."
            )
        filters.append(f"[{index}:a]adelay={round(start * 1000)}:all=1[{label}]")
        labels.append(f"[{label}]")
        schedule[segment_id] = {
            "filename": SEGMENT_FILES[segment_id],
            "start": round(start, 6),
            "duration": round(duration, 6),
            "end": round(end, 6),
        }
        previous_end = end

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
    overlaps: list[dict[str, Any]] = []
    items = list(schedule.items())
    for (previous_id, previous), (segment_id, current) in zip(items, items[1:]):
        if current["start"] < previous["end"] - 0.02:
            overlaps.append(
                {
                    "segmentId": segment_id,
                    "previousSegmentId": previous_id,
                    "overlapSeconds": round(previous["end"] - current["start"], 6),
                }
            )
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
        "internalArtificialSilenceInserted": False,
        "backgroundMusic": False,
        "soundEffects": False,
        "under180Seconds": final_duration < 180.0,
    }


def main() -> None:
    if not MASTER.exists():
        raise FileNotFoundError(MASTER)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    source_duration = duration_seconds(MASTER)
    opening_base_duration = build_opening_base()
    visual_duration = build_visual_track()
    schedule = build_narration_track(visual_duration)
    assemble(visual_duration)
    validation = validate(schedule, visual_duration)

    report = {
        "version": 2,
        "editingApproach": "natural narration continuity is primary; visuals are retimed forward where the opening montage lagged",
        "sourceSilentMaster": str(MASTER.relative_to(REPO)),
        "previousNarratedMasterPreserved": "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated.mp4",
        "previousSynchronizationCorrectedMasterPreserved": "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated-synchronized.mp4",
        "output": str(OUTPUT.relative_to(REPO)),
        "sourceDurationSeconds": round(source_duration, 6),
        "openingBaseDurationSeconds": round(opening_base_duration, 6),
        "audioSource": "cached ElevenLabs Eric / eleven_v4 segment MP3s",
        "voiceId": "cjVigY5qzO86Huf0OWal",
        "modelId": "eleven_v4",
        "openingRetime": OPENING_RETIME,
        "visualHolds": VISUAL_HOLDS,
        "audioSchedule": schedule,
        "silenceThresholdSeconds": 0.7,
        "silenceAssessment": SILENCE_ASSESSMENTS,
        "semanticAnchors": [
            {"outputTime": 7.50, "event": "first problem photograph begins", "audio": "01 opening has established the scholarship stakes"},
            {"outputTime": 12.85, "event": "corruption and revenue leakage photograph begins", "audio": "02 Unofficial charges"},
            {"outputTime": 16.60, "event": "infrastructure interruptions / 503 photograph begins", "audio": "02 Unreliable infrastructure"},
            {"outputTime": 21.60, "event": "dedicated Transcripta brand reveal is stable", "audio": "03 Transcripta"},
            {"outputTime": 25.60, "event": "graduate portal is stable", "audio": "04 Meet Selene"},
            {"outputTime": 48.00, "event": "right-side Payment confirmed event panel appears", "audio": "07 benefit cadence begins after the local test payment resolves"},
            {"outputTime": 53.55, "event": "payment confirmation remains held", "audio": "08 Confirmed"},
            {"outputTime": 55.00, "event": "central Request received state begins", "audio": "09 track request"},
            {"outputTime": 83.60, "event": "TapeOut policy diagram is visible", "audio": "14 TapeOut checks"},
            {"outputTime": 89.10, "event": "X Layer integrity scene begins", "audio": "15 X Layer anchors"},
            {"outputTime": 98.10, "event": "service-continuity scene is visible", "audio": "16 university outages"},
            {"outputTime": 104.20, "event": "institutional adoption scene is visible", "audio": "17 Universities keep their systems"},
            {"outputTime": 110.10, "event": "historical X Layer evidence is visible", "audio": "18 mainnet"},
            {"outputTime": 119.40, "event": "managed SaaS adoption scene is visible", "audio": "19 Transcripta manages the infrastructure"},
            {"outputTime": 137.60, "event": "full commercial amount reaches ₦1,500,000,000", "audio": "21 one point five billion naira"},
            {"outputTime": 144.70, "event": "ecosystem activity scene begins", "audio": "22 recurring utility"},
            {"outputTime": 155.40, "event": "exact ecosystem counters hold at 250,000 and 300,000", "audio": "24 silent visual read hold"},
            {"outputTime": 156.00, "event": "closing brand screen begins", "audio": "25 Transcripta"},
        ],
        "validation": validation,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(OUTPUT), "report": str(REPORT), **validation}, indent=2))


if __name__ == "__main__":
    main()
