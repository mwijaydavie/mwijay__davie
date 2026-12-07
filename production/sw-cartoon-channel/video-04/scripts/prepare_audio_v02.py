#!/usr/bin/env python3
"""Slightly slow the existing v01 scratch TTS for the generated-image v02 review cut."""
from __future__ import annotations

import json
import subprocess
import wave
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe

VIDEO_ROOT = Path(__file__).resolve().parents[1]
TIMELINE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-en-v02.json"
SOURCE_PATH = VIDEO_ROOT / "audio-v01" / "voiceover-v01-sw-en-preview.wav"
AUDIO_DIR = VIDEO_ROOT / "audio-v02"
OUTPUT_PATH = AUDIO_DIR / "voiceover-v02-sw-en-preview.wav"
SRT_PATH = AUDIO_DIR / "captions-v02-sw-en.srt"
REPORT_PATH = AUDIO_DIR / "tempo-fit-report-v02.json"


def audio_info(path: Path) -> dict[str, int | float]:
    with wave.open(str(path), "rb") as wav:
        frames = wav.getnframes()
        rate = wav.getframerate()
        return {
            "sampleRate": rate,
            "channels": wav.getnchannels(),
            "sampleWidthBytes": wav.getsampwidth(),
            "frames": frames,
            "durationSeconds": frames / rate,
        }


def srt_time(frame: int, fps: int) -> str:
    total_ms = round(frame / fps * 1000)
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    seconds, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def main() -> None:
    if not SOURCE_PATH.is_file():
        raise FileNotFoundError(SOURCE_PATH)
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    fps = int(timeline["fps"])
    frame_count = int(timeline["frameCount"])
    duration = float(timeline["durationSeconds"])
    factor = float(timeline["audioTrack"]["tempoFactor"])
    source_info = audio_info(SOURCE_PATH)
    if source_info["sampleRate"] != 48000 or source_info["channels"] != 2:
        raise ValueError(f"Expected a 48 kHz stereo source WAV, got {source_info}")
    if abs(source_info["durationSeconds"] - 58.0) > 0.02:
        raise ValueError(f"Expected the existing 58-second scratch mix, got {source_info}")
    if not 0.94 <= factor < 1.0:
        raise ValueError(f"Requested slowdown should be subtle, got tempoFactor={factor}")

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg = get_ffmpeg_exe()
    expected_frames = round(duration * 48000)
    filter_chain = (
        f"atempo={factor:.8f},"
        "aresample=48000,"
        "aformat=sample_fmts=s16:sample_rates=48000:channel_layouts=stereo,"
        "apad=pad_len=4096,"
        f"atrim=end_sample={expected_frames},"
        "asetpts=PTS-STARTPTS"
    )
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(SOURCE_PATH),
            "-af",
            filter_chain,
            "-c:a",
            "pcm_s16le",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(OUTPUT_PATH),
        ],
        check=True,
    )
    actual_info = audio_info(OUTPUT_PATH)
    expected_frames = round(duration * 48000)
    if (
        actual_info["sampleRate"] != 48000
        or actual_info["channels"] != 2
        or actual_info["sampleWidthBytes"] != 2
        or actual_info["frames"] != expected_frames
    ):
        raise RuntimeError(f"v02 scratch WAV failed format/duration checks: {actual_info}")

    cues: list[str] = []
    for index, scene in enumerate(timeline["scenes"], start=1):
        cues.extend(
            [
                str(index),
                f"{srt_time(scene['startFrame'], fps)} --> {srt_time(scene['endFrameExclusive'], fps)}",
                *scene["caption"]["text"].splitlines(),
                "",
            ]
        )
    SRT_PATH.write_text("\n".join(cues), encoding="utf-8")

    report = {
        "status": "scratch-audio-slowed-unapproved",
        "note": "Existing Swanglish TTS scratch mix slowed slightly with pitch-preserving atempo; this is not approved final narration.",
        "source": str(SOURCE_PATH.relative_to(VIDEO_ROOT)),
        "output": str(OUTPUT_PATH.relative_to(VIDEO_ROOT)),
        "captions": str(SRT_PATH.relative_to(VIDEO_ROOT)),
        "inputDurationSeconds": source_info["durationSeconds"],
        "outputDurationSeconds": actual_info["durationSeconds"],
        "slowdownFactor": factor,
        "rateReductionPercent": round((1 - factor) * 100, 3),
        "target": {"fps": fps, "frameCount": frame_count, "durationSeconds": duration},
        "actualWav": actual_info,
        "narrationApproved": False,
    }
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
