#!/usr/bin/env python3
"""Extract keyframes from the encoded v01 MP4 and assemble a visual QA sheet."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe
from PIL import Image, ImageDraw

VIDEO_ROOT = Path(__file__).resolve().parents[1]
TIMELINE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-en-v01.json"
RENDER = VIDEO_ROOT / "exports-v01" / "akili-hack-the-compliment-trap-sw-en-v01-review-draft.mp4"
FRAMES_DIR = VIDEO_ROOT / "review-v01" / "rendered-stills"
CONTACT = VIDEO_ROOT / "review-v01" / "rendered-keyframes-contact.jpg"
SELECTED = [
    (1, "01 · hook"),
    (4, "04 · compliment"),
    (5, "05 · error"),
    (9, "09 · choice"),
    (13, "13 · child studies"),
    (14, "14 · setback result"),
    (17, "17 · specific feedback"),
    (20, "20 · text end card"),
]


def main() -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    if not RENDER.is_file():
        raise FileNotFoundError(f"Rendered MP4 is missing: {RENDER}")
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    frames: list[tuple[str, int]] = []
    for shot, label in SELECTED:
        scene = next((item for item in timeline["scenes"] if item["shotNumber"] == shot), None)
        if scene is None:
            raise ValueError(f"Scene {shot} is missing from the timeline")
        midpoint = scene["startFrame"] + scene["durationFrames"] // 2
        frames.append((label, midpoint))

    ffmpeg = get_ffmpeg_exe()
    select = "+".join(f"eq(n\\,{frame})" for _, frame in frames)
    pattern = FRAMES_DIR / "frame-%02d.jpg"
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-hide_banner",
            "-v",
            "error",
            "-i",
            str(RENDER),
            "-vf",
            f"select='{select}'",
            "-fps_mode",
            "passthrough",
            "-frames:v",
            str(len(frames)),
            "-q:v",
            "2",
            str(pattern),
        ],
        check=True,
    )
    source_frames = sorted(FRAMES_DIR.glob("frame-*.jpg"))
    if len(source_frames) != len(frames):
        raise RuntimeError(f"Expected {len(frames)} extracted stills, found {len(source_frames)}")

    cell_width, cell_height, inset, label_height = 360, 660, 8, 32
    sheet = Image.new("RGB", (4 * cell_width, 2 * cell_height), (15, 28, 35))
    draw = ImageDraw.Draw(sheet)
    for index, ((label, _), frame_path) in enumerate(zip(frames, source_frames, strict=True)):
        image = Image.open(frame_path).convert("RGB").resize((344, 612), Image.Resampling.LANCZOS)
        x = (index % 4) * cell_width
        y = (index // 4) * cell_height
        sheet.paste(image, (x + inset, y + inset))
        draw.text((x + inset + 2, y + cell_height - label_height + 6), label, fill=(242, 245, 242))
    CONTACT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(CONTACT, quality=92, optimize=True)
    print(f"Rendered-MP4 QA sheet: {CONTACT.relative_to(VIDEO_ROOT)} ({sheet.width}x{sheet.height})")


if __name__ == "__main__":
    main()
