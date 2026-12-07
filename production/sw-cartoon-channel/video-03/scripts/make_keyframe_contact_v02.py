#!/usr/bin/env python3
"""Extract representative frames from the encoded MP4 and build a QA sheet."""
from __future__ import annotations

import subprocess
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe
from PIL import Image, ImageDraw

VIDEO_ROOT = Path(__file__).resolve().parents[1]
RENDER = VIDEO_ROOT / "exports-v02" / "akili-hack-video-03-sw-v02-review-draft.mp4"
FRAMES_DIR = VIDEO_ROOT / "review-v02" / "rendered-stills"
CONTACT = VIDEO_ROOT / "review-v02" / "rendered-keyframes-contact.jpg"
FRAMES = [
    ("01 · hook", 12),
    ("04 · fact", 190),
    ("06 · turn", 330),
    ("11 · blink + gesture", 575),
    ("19 · walk + gesture", 1074),
    ("20 · text end card", 1185),
]

def main() -> None:
    if not RENDER.is_file():
        raise FileNotFoundError(f"Rendered MP4 is missing: {RENDER}")
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg = get_ffmpeg_exe()
    select = "+".join(f"eq(n\\,{frame})" for _, frame in FRAMES)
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
            str(len(FRAMES)),
            "-q:v",
            "2",
            str(pattern),
        ],
        check=True,
    )
    source_frames = sorted(FRAMES_DIR.glob("frame-*.jpg"))
    if len(source_frames) != len(FRAMES):
        raise RuntimeError(f"Expected {len(FRAMES)} extracted stills, found {len(source_frames)}")

    cell_width, cell_height, inset, label_height = 452, 808, 10, 30
    sheet = Image.new("RGB", (3 * cell_width, 2 * cell_height), (16, 23, 28))
    draw = ImageDraw.Draw(sheet)
    for index, ((label, _), frame_path) in enumerate(zip(FRAMES, source_frames, strict=True)):
        image = Image.open(frame_path).convert("RGB").resize((432, 768), Image.Resampling.LANCZOS)
        x = (index % 3) * cell_width
        y = (index // 3) * cell_height
        sheet.paste(image, (x + inset, y + inset))
        draw.text((x + inset + 2, y + cell_height - label_height + 6), label, fill=(241, 244, 241))
    CONTACT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(CONTACT, quality=92, optimize=True)
    print(f"Rendered-MP4 QA sheet: {CONTACT.relative_to(VIDEO_ROOT)} ({sheet.width}x{sheet.height})")


if __name__ == "__main__":
    main()
