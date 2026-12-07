#!/usr/bin/env python3
"""Validate the 50-second v03 Remotion review render and its caption sidecar."""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe

VIDEO_ROOT = Path(__file__).resolve().parents[1]
TIMELINE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-v03.json"
RENDER_PATH = VIDEO_ROOT / "exports-v03" / "akili-hack-video-03-sw-v03-review-draft.mp4"
SRT_PATH = VIDEO_ROOT / "audio-v02" / "captions-v02-sw.srt"
REMOTION_CLI = VIDEO_ROOT / "remotion-v03" / "node_modules" / ".bin" / "remotion"
DRIVE_UPLOAD_NAME = "Akili Hack — Video 3 v03 review draft — BT.709 (scratch narration).mp4"


def run(args: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(args, check=True, text=True, capture_output=True)


def srt_time(frame: int, fps: int) -> str:
    total_ms = round(frame / fps * 1000)
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    seconds, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--drive-upload-confirmed",
        action="store_true",
        help="Record the already-confirmed Drive upload in the timeline manifest.",
    )
    args = parser.parse_args()

    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    if not RENDER_PATH.is_file():
        raise FileNotFoundError(f"Review MP4 is missing: {RENDER_PATH}")
    if RENDER_PATH.stat().st_size >= 100 * 1024 * 1024:
        raise ValueError("Review MP4 exceeds the Drive connector's 100 MB upload limit")
    if not REMOTION_CLI.is_file():
        raise FileNotFoundError(f"Remotion CLI is missing: {REMOTION_CLI}")

    entries = (
        "stream=codec_name,codec_type,width,height,pix_fmt,color_range,color_space,color_primaries,color_transfer,"
        "r_frame_rate,avg_frame_rate,nb_read_frames,channels,sample_rate,duration:format=duration,size"
    )
    probe = run(
        [
            str(REMOTION_CLI),
            "ffprobe",
            "-v",
            "error",
            "-count_frames",
            "-show_entries",
            entries,
            "-of",
            "json",
            str(RENDER_PATH),
        ]
    )
    metadata = json.loads(probe.stdout)
    streams = metadata.get("streams", [])
    video = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
    audio = next((stream for stream in streams if stream.get("codec_type") == "audio"), None)
    if video is None or audio is None:
        raise ValueError("Expected exactly a video stream and an AAC narration stream")

    checks = {
        "h264": video.get("codec_name") == "h264",
        "720x1280": (video.get("width"), video.get("height")) == (720, 1280),
        "yuv420p": video.get("pix_fmt") == "yuv420p",
        "bt709_limited_range": (
            video.get("color_space") == "bt709"
            and video.get("color_primaries") == "bt709"
            and video.get("color_transfer") == "bt709"
            and video.get("color_range") == "tv"
        ),
        "24fps_constant": video.get("r_frame_rate") == "24/1" and video.get("avg_frame_rate") == "24/1",
        "1200_frames": int(video.get("nb_read_frames", -1)) == 1200,
        "50s_video": abs(float(video.get("duration", -1)) - 50.0) < 0.01,
        "aac_audio": audio.get("codec_name") == "aac",
        "48k_stereo": audio.get("sample_rate") == "48000" and int(audio.get("channels", 0)) == 2,
        "audio_duration": abs(float(audio.get("duration", -1)) - 50.0) < 0.02,
    }
    failed = [name for name, passed in checks.items() if not passed]
    if failed:
        raise ValueError(f"Render metadata checks failed: {failed}; streams={streams}")

    ffmpeg = get_ffmpeg_exe()
    run([ffmpeg, "-hide_banner", "-v", "error", "-xerror", "-i", str(RENDER_PATH), "-f", "null", "-"])

    if not SRT_PATH.is_file():
        raise FileNotFoundError(f"Caption sidecar is missing: {SRT_PATH}")
    cues = SRT_PATH.read_text(encoding="utf-8").strip().split("\n\n")
    scenes = timeline["scenes"]
    if len(cues) != len(scenes):
        raise ValueError(f"Expected {len(scenes)} SRT cues, got {len(cues)}")
    for number, (cue, scene) in enumerate(zip(cues, scenes, strict=True), start=1):
        lines = cue.splitlines()
        expected_timing = (
            f"{srt_time(scene['startFrame'], timeline['fps'])} --> "
            f"{srt_time(scene['endFrameExclusive'], timeline['fps'])}"
        )
        expected_text = scene["caption"]["text"].splitlines()
        if len(lines) < 3 or lines[0] != str(number) or lines[1] != expected_timing or lines[2:] != expected_text:
            raise ValueError(f"Caption cue {number} does not match {scene['id']}: {lines}")

    review = {
        "path": str(RENDER_PATH.relative_to(VIDEO_ROOT)),
        "status": "uploaded-review-draft-unapproved-scratch-narration" if args.drive_upload_confirmed else "rendered-and-validated",
        "narrationApproved": False,
        "frameCount": 1200,
        "durationSeconds": 50,
        "fps": 24,
        "width": 720,
        "height": 1280,
        "videoCodec": "h264",
        "pixelFormat": "yuv420p",
        "colorRange": "limited",
        "colorSpace": "bt709",
        "audioCodec": "aac",
        "audioSampleRate": 48000,
        "audioChannels": 2,
        "fileBytes": RENDER_PATH.stat().st_size,
        "captionsPath": str(SRT_PATH.relative_to(VIDEO_ROOT)),
        "fullDecode": "passed",
        "captionCues": len(cues),
        "sharingPermissionsChanged": False,
    }
    if args.drive_upload_confirmed:
        review["driveUploadConfirmed"] = True
        review["driveUploadName"] = DRIVE_UPLOAD_NAME
        review["driveFolderContext"] = "Same My Drive folder as the Video 2 v01/v02 review previews"
    timeline["reviewRender"] = review
    TIMELINE_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({"checks": checks, "streams": streams, "reviewRender": review}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
