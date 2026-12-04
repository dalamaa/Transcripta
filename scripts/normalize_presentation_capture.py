#!/usr/bin/env python3
"""Normalize a local Playwright presentation capture using rendered frame anchors.

The browser video recorder can produce a WebM whose media clock is stretched
relative to the presentation clock. This command trims the browser pre-roll,
normalizes the captured interval between the first opening frame and the first
closing frame, and writes the silent H.264 master without changing the app.
"""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path


# These anchors were measured from the fresh rendered capture with ffmpeg's
# scene-change audit. They are deliberately kept here as capture evidence, not
# as presentation-controller timing constants.
CAPTURE_START = 1.96
RAW_CLOSING_START = 163.44
TARGET_CLOSING_START = 150.4
MASTER_DURATION = 157.4
NORMALIZE_FACTOR = TARGET_CLOSING_START / (RAW_CLOSING_START - CAPTURE_START)
RAW_END = CAPTURE_START + MASTER_DURATION / NORMALIZE_FACTOR


def run(command: list[str]) -> str:
    completed = subprocess.run(command, check=True, text=True, capture_output=True)
    return completed.stdout.strip()


def duration(path: Path) -> float:
    return float(
        run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(path),
            ]
        )
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="fresh Playwright WebM capture")
    parser.add_argument("output", type=Path, help="silent H.264 MP4 master")
    args = parser.parse_args()

    if not args.input.is_file():
        raise SystemExit(f"input capture not found: {args.input}")
    args.output.parent.mkdir(parents=True, exist_ok=True)

    filter_graph = (
        f"trim=start={CAPTURE_START:.3f}:end={RAW_END:.6f},"
        f"setpts=(PTS-STARTPTS)*{NORMALIZE_FACTOR:.10f},fps=30"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(args.input),
            "-vf",
            filter_graph,
            "-an",
            "-t",
            f"{MASTER_DURATION:.3f}",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(args.output),
        ]
    )

    output_duration = duration(args.output)
    if abs(output_duration - MASTER_DURATION) > 0.01:
        raise SystemExit(
            f"output duration {output_duration:.3f}s is not {MASTER_DURATION:.3f}s"
        )

    print(
        json.dumps(
            {
                "input": str(args.input),
                "output": str(args.output),
                "captureStart": CAPTURE_START,
                "rawClosingStart": RAW_CLOSING_START,
                "targetClosingStart": TARGET_CLOSING_START,
                "rawEnd": round(RAW_END, 6),
                "normalizeFactor": NORMALIZE_FACTOR,
                "outputDuration": output_duration,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
