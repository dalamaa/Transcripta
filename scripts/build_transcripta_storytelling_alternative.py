#!/usr/bin/env python3
"""Build one independent story-led cut from approved pictures and cached Eric audio."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/transcripta-phase4-final-voice-preparation-final-narrated-natural-continuity.mp4"
AUDIO_DIR = ROOT / "private/transcripta-final-voice-preparation/elevenlabs-premade-v4/segments"
WORK = ROOT / "private/transcripta-storytelling-alternative"
OUTPUT = ROOT / "private/transcripta-final-storytelling-alternative.mp4"
VISUAL = WORK / "visual.mp4"
NARRATION = WORK / "narration.wav"
MANIFEST = WORK / "timing-manifest.json"

# (editorial beat, output in, output out, approved source in, approved source out)
# Speed changes affect picture only. The actual captured browser activity remains
# in order; the form-entry portion is played faster and static holds are trimmed.
SHOTS = [
    ("opening-brand", 0, 7, 0, 7),
    ("human-cost-photographs", 7, 18, 7.5, 18.5),
    ("question", 18, 20.4, 19, 21.4),
    ("solution-reveal", 20.4, 24.4, 21.5, 25.5),
    ("selene-opens-request", 24.4, 28.4, 25.6, 29.6),
    ("destination-entry", 28.4, 31.9, 29.6, 33.1),
    ("real-form-entry-compressed", 31.9, 35, 33.1, 39.5),
    ("review-and-local-payment", 35, 38.7, 39.5, 43.2),
    ("payment-resolution", 38.7, 43.5, 43.2, 48),
    ("payment-confirmed", 43.5, 45.35, 51.65, 53.5),
    ("request-received", 45.35, 46.4, 53.5, 54.55),
    ("selene-tracks-reference", 46.4, 50.7, 54.55, 58.85),
    ("institution-delivery", 50.7, 55.4, 58.85, 63.55),
    ("recipient-verifies", 55.4, 58.7, 67, 70.6),
    ("selene-sees-delivery", 58.7, 60.9, 72, 74.2),
    ("problem-to-solution-recap", 60.9, 65.75, 72.9, 78.4),
    ("certify-once", 65.75, 69.85, 79, 83.8),
    ("tapeout-policy", 69.85, 77.25, 84, 90),
    ("x-layer-history", 77.25, 84.25, 90, 97),
    ("continuity-during-outages", 84.25, 89.5, 97, 102.25),
    ("progressive-university-adoption", 89.5, 95.85, 104, 109),
    ("actual-mainnet-evidence", 95.85, 100.7, 109, 114),
    ("managed-service", 100.7, 116.65, 114, 129),
    ("illustrative-model-build", 116.65, 122.3, 129, 134.65),
    ("illustrative-result", 122.3, 129.7, 134.65, 142.05),
    ("ecosystem-activity", 129.7, 135.6, 145, 150.8),
    ("tapeout-utility", 135.6, 139.2, 150.8, 155),
    ("closing-brand", 139.2, 146.1, 156, 162.9),
]

# Cached approved narration, original waveforms, shorter editorial gaps.
AUDIO_STARTS = {
    "01": 0, "02": 8.55, "03": 20.5, "04": 24.4, "05": 28.4,
    "06": 35, "07": 38.7, "08": 45.35, "09": 46.4, "10": 50.7,
    "11": 55.4, "12": 60.9, "13": 65.75, "14": 69.85,
    "15": 77.25, "16": 84.25, "17": 89.5, "18": 95.85,
    "19": 100.7, "20": 116.65, "21": 122.3, "22": 129.7,
    "23": 135.6, "25": 139.2,
}


def run(args: list[str], capture: bool = False) -> str:
    result = subprocess.run(args, check=True, text=True, capture_output=capture)
    return result.stdout if capture else ""


def duration(path: Path) -> float:
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                      "-of", "default=noprint_wrappers=1:nokey=1", str(path)], True).strip())


def make_visual() -> None:
    filters = []
    labels = []
    for i, (name, out_a, out_b, src_a, src_b) in enumerate(SHOTS):
        src_length = src_b - src_a
        target = out_b - out_a
        label = f"v{i}"
        # Retiming is confined to moving picture; longer scenes retain their
        # final approved frame for the remaining read time.
        if src_length < target - 0.05:
            transform = f"tpad=stop_mode=clone:stop_duration={target-src_length:.6f},"
        else:
            transform = f"setpts=(PTS-STARTPTS)*{target/src_length:.9f},"
        filters.append(f"[0:v]trim=start={src_a:.6f}:end={src_b:.6f},setpts=PTS-STARTPTS,{transform}fps=30,trim=duration={target:.6f},setpts=PTS-STARTPTS[{label}]")
        labels.append(f"[{label}]")
    filters.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=0,setpts=PTS-STARTPTS[v]")
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(SOURCE),
         "-filter_complex", ";".join(filters), "-map", "[v]", "-an", "-c:v", "libx264",
         "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
         "-movflags", "+faststart", str(VISUAL)])


def make_audio() -> list[dict]:
    files = {p.name[:2]: p for p in AUDIO_DIR.glob("*.mp3") if p.name[:2] in AUDIO_STARTS}
    if len(files) != len(AUDIO_STARTS):
        raise RuntimeError("An approved narration segment is missing")
    inputs = []
    filters = []
    labels = []
    schedule = []
    previous_end = 0.0
    for i, (segment, start) in enumerate(AUDIO_STARTS.items()):
        path = files[segment]
        length = duration(path)
        if start < previous_end - 0.025:
            raise RuntimeError(f"Audio overlap at segment {segment}")
        if start + length > 146.1:
            raise RuntimeError(f"Audio exceeds picture at segment {segment}")
        inputs += ["-i", str(path)]
        filters.append(f"[{i}:a]adelay={round(start*1000)}:all=1[a{i}]")
        labels.append(f"[a{i}]")
        schedule.append({"segment": segment, "file": path.name, "start": start,
                         "duration": round(length, 6), "end": round(start+length, 6)})
        previous_end = start + length
    filters.append("".join(labels) +
                   f"amix=inputs={len(labels)}:duration=longest:dropout_transition=0:normalize=0,"
                   "apad=whole_dur=146.1,atrim=duration=146.1,asetpts=PTS-STARTPTS[a]")
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *inputs,
         "-filter_complex", ";".join(filters), "-map", "[a]", "-c:a", "pcm_s16le",
         "-ar", "44100", "-ac", "2", str(NARRATION)])
    return schedule


def main() -> None:
    if OUTPUT.exists():
        raise FileExistsError(f"Independent alternative already exists: {OUTPUT}")
    WORK.mkdir(exist_ok=True)
    if any(abs(SHOTS[i][2] - SHOTS[i+1][1]) > 0.00001 for i in range(len(SHOTS)-1)):
        raise RuntimeError("Visual timeline has a gap")
    make_visual()
    schedule = make_audio()
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(VISUAL),
         "-i", str(NARRATION), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "192k", "-t", "146.1", "-movflags", "+faststart",
         str(OUTPUT)])
    final_duration = duration(OUTPUT)
    if not 145.8 <= final_duration < 180:
        raise RuntimeError(f"Unexpected duration: {final_duration}")
    manifest = {"source": str(SOURCE.relative_to(ROOT)), "output": str(OUTPUT.relative_to(ROOT)),
                "durationSeconds": final_duration, "voice": "Eric, approved cached ElevenLabs MP3 segments",
                "narrationRegenerated": False, "music": False, "soundEffects": False,
                "visualShots": [dict(name=n, outputStart=a, outputEnd=b, sourceStart=c, sourceEnd=d)
                                for n,a,b,c,d in SHOTS], "narrationSchedule": schedule}
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(OUTPUT), "durationSeconds": final_duration,
                      "manifest": str(MANIFEST)}, indent=2))


if __name__ == "__main__":
    main()
