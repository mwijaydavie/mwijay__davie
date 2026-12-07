#!/usr/bin/env python3
"""Validate the generated-image v02 review render, slowed scratch narration and captions."""
from __future__ import annotations

import json
import subprocess
import wave
from pathlib import Path

from PIL import Image
from imageio_ffmpeg import get_ffmpeg_exe

VIDEO_ROOT = Path(__file__).resolve().parents[1]
TIMELINE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-en-v02.json"
RENDER_PATH = VIDEO_ROOT / "exports-v02" / "akili-hack-the-compliment-trap-sw-en-v02-review-draft.mp4"
AUDIO_PATH = VIDEO_ROOT / "audio-v02" / "voiceover-v02-sw-en-preview.wav"
SRT_PATH = VIDEO_ROOT / "audio-v02" / "captions-v02-sw-en.srt"
REPORT_PATH = VIDEO_ROOT / "review-v02" / "validation-report-v02.json"
REMOTION_CLI = VIDEO_ROOT / "remotion-v02" / "node_modules" / ".bin" / "remotion"


def run(args: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(args, check=True, text=True, capture_output=True)


def srt_time(frame: int, fps: int) -> str:
    total_ms = round(frame / fps * 1000)
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    seconds, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def validate_timeline(timeline: dict[str, object]) -> list[str]:
    fps = int(timeline["fps"])
    frame_count = int(timeline["frameCount"])
    duration = float(timeline["durationSeconds"])
    scenes = timeline["scenes"]
    if fps != 24 or frame_count != 1440 or duration != 60 or len(scenes) != 20:
        raise ValueError("v02 timeline must be 60 seconds / 1,440 frames / 24 fps / 20 scenes")

    cursor = 0
    for scene in scenes:
        if scene["startFrame"] != cursor:
            raise ValueError(f"Timeline gap or overlap at {scene['id']}: expected start {cursor}")
        if scene["endFrameExclusive"] - scene["startFrame"] != scene["durationFrames"]:
            raise ValueError(f"Duration mismatch at {scene['id']}")
        if scene["caption"]["startFrame"] != scene["startFrame"] or scene["caption"]["endFrameExclusive"] != scene["endFrameExclusive"]:
            raise ValueError(f"Caption timing mismatch at {scene['id']}")
        if not scene["imagePath"]:
            raise ValueError(f"Primary image missing at {scene['id']}")
        cursor = scene["endFrameExclusive"]
    if cursor != frame_count:
        raise ValueError(f"Scene timeline ends at frame {cursor}, expected {frame_count}")

    assets = timeline["imageSet"]["allAssets"]
    if len(assets) != 30 or len(set(assets)) != 30:
        raise ValueError(f"Expected 30 unique image plates, got {len(assets)} unique out of {len(assets)}")
    used = [scene["imagePath"] for scene in scenes]
    used.extend(scene["alternateImagePath"] for scene in scenes if scene.get("alternateImagePath"))
    if len(used) != 30 or set(used) != set(assets):
        raise ValueError("The timeline must use all 30 generated plates exactly once")
    if not any("children and learning" in rule for rule in timeline["narrativeRules"]):
        raise ValueError("Timeline must explicitly scope research to children and learning")
    if not any("not measured psychological data" in rule for rule in timeline["narrativeRules"]):
        raise ValueError("The meter must remain explicitly illustrative")
    return assets


def main() -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    fps = int(timeline["fps"])
    assets = validate_timeline(timeline)
    for relative in assets:
        path = VIDEO_ROOT / relative
        if not path.is_file():
            raise FileNotFoundError(f"Generated plate is missing: {path}")
        with Image.open(path) as image:
            if image.size != (768, 1376):
                raise ValueError(f"Unexpected image dimensions for {relative}: {image.size}")
    for path in (RENDER_PATH, AUDIO_PATH, SRT_PATH, REMOTION_CLI):
        if not path.is_file():
            raise FileNotFoundError(f"Required render asset is missing: {path}")
    if RENDER_PATH.stat().st_size >= 100 * 1024 * 1024:
        raise ValueError("Review MP4 exceeds the 100 MB upload safety threshold")

    entries = (
        "stream=codec_name,codec_type,width,height,pix_fmt,color_range,color_space,color_primaries,color_transfer,"
        "r_frame_rate,avg_frame_rate,nb_read_frames,channels,sample_rate,duration:format=duration,size"
    )
    probe = run(
        [
            str(REMOTION_CLI), "ffprobe", "-v", "error", "-count_frames", "-show_entries", entries,
            "-of", "json", str(RENDER_PATH),
        ]
    )
    metadata = json.loads(probe.stdout)
    streams = metadata.get("streams", [])
    video = next((stream for stream in streams if stream.get("codec_type") == "video"), None)
    audio = next((stream for stream in streams if stream.get("codec_type") == "audio"), None)
    if video is None or audio is None:
        raise ValueError("Expected H.264 video and AAC scratch narration")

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
        "1440_frames": int(video.get("nb_read_frames", -1)) == 1440,
        "60s_video": abs(float(video.get("duration", -1)) - 60.0) < 0.01,
        "aac_audio": audio.get("codec_name") == "aac",
        "48k_stereo": audio.get("sample_rate") == "48000" and int(audio.get("channels", 0)) == 2,
        "60s_audio": abs(float(audio.get("duration", -1)) - 60.0) < 0.02,
    }
    failed = [name for name, passed in checks.items() if not passed]
    if failed:
        raise ValueError(f"Render metadata checks failed: {failed}; streams={streams}")

    with wave.open(str(AUDIO_PATH), "rb") as audio_wav:
        wav_checks = {
            "wav_48k_stereo": audio_wav.getframerate() == 48000 and audio_wav.getnchannels() == 2,
            "wav_exact_60s": audio_wav.getnframes() == 60 * 48000,
        }
    if not all(wav_checks.values()):
        raise ValueError(f"Narration WAV checks failed: {wav_checks}")

    ffmpeg = get_ffmpeg_exe()
    run([ffmpeg, "-hide_banner", "-v", "error", "-xerror", "-i", str(RENDER_PATH), "-f", "null", "-"])

    cues = SRT_PATH.read_text(encoding="utf-8").strip().split("\n\n")
    if len(cues) != len(timeline["scenes"]):
        raise ValueError(f"Expected 20 SRT cues, got {len(cues)}")
    for number, (cue, scene) in enumerate(zip(cues, timeline["scenes"], strict=True), start=1):
        lines = cue.splitlines()
        expected_timing = (
            f"{srt_time(scene['startFrame'], fps)} --> "
            f"{srt_time(scene['endFrameExclusive'], fps)}"
        )
        expected_text = scene["caption"]["text"].splitlines()
        if len(lines) < 3 or lines[0] != str(number) or lines[1] != expected_timing or lines[2:] != expected_text:
            raise ValueError(f"Caption cue {number} does not match {scene['id']}: {lines}")

    report = {
        "checks": checks,
        "wavChecks": wav_checks,
        "generatedImageCount": len(assets),
        "streams": streams,
        "render": {
            "path": str(RENDER_PATH.relative_to(VIDEO_ROOT)),
            "status": "validated-review-draft-unapproved-scratch-narration",
            "narrationApproved": False,
            "frameCount": 1440,
            "durationSeconds": 60,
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
        },
    }
    previous_render = timeline.get("reviewRender", {})
    drive_fields = {
        key: previous_render[key]
        for key in (
            "driveUploadConfirmed",
            "driveFileId",
            "driveFileName",
            "driveWebViewLink",
            "driveFolderContext",
        )
        if key in previous_render
    }
    timeline["reviewRender"] = {**report["render"], **drive_fields}
    TIMELINE_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
