#!/usr/bin/env python3
"""Read-only integrity check for the user-approved Transcripta video."""

import hashlib
import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
VIDEO = ROOT / "private/phase3-evidence-review/transcripta-final-narrated-candidate.mp4"
EXPECTED_SHA256 = "0de7c9bea720d32455eb08062047bf2f92149d76b592fbdf0c2975443f522681"
EXPECTED_SIZE = 12_363_713
EXPECTED_DURATION = 179.2
EXPECTED_FRAMES = 5_376


def main() -> None:
    if not VIDEO.is_file():
        raise SystemExit(f"Missing approved local video: {VIDEO}")
    digest = hashlib.sha256()
    with VIDEO.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    actual_sha = digest.hexdigest()
    actual_size = VIDEO.stat().st_size
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-count_frames", "-show_entries",
         "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_frames,sample_rate,channels",
         "-of", "json", str(VIDEO)],
        capture_output=True, text=True, check=True,
    )
    data = json.loads(probe.stdout)
    streams = {stream["codec_type"]: stream for stream in data["streams"]}
    picture = streams["video"]
    sound = streams["audio"]
    actual_duration = float(data["format"]["duration"])
    checks = {
        "sha256": actual_sha == EXPECTED_SHA256,
        "fileSizeBytes": actual_size == EXPECTED_SIZE == int(data["format"]["size"]),
        "durationSeconds": actual_duration == EXPECTED_DURATION and actual_duration < 180,
        "picture": picture["codec_name"] == "h264" and picture["width"] == 1920
        and picture["height"] == 1080 and picture["r_frame_rate"] == "30/1"
        and int(picture["nb_read_frames"]) == EXPECTED_FRAMES,
        "sound": sound["codec_name"] == "aac" and sound["sample_rate"] == "48000"
        and sound["channels"] == 1,
    }
    print(json.dumps({"file": str(VIDEO.relative_to(ROOT)), "sha256": actual_sha,
                      "fileSizeBytes": actual_size, "durationSeconds": actual_duration,
                      "checks": checks}, indent=2))
    if not all(checks.values()):
        raise SystemExit("Approved video integrity check failed")


if __name__ == "__main__":
    main()
