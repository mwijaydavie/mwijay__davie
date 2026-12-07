#!/usr/bin/env python3
"""Tempo-fit the four generated Kiswahili scratch takes to the v02 50s timeline."""
from __future__ import annotations

import json
import re
import subprocess
import wave
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe

VIDEO_ROOT = Path(__file__).resolve().parents[1]
TIMELINE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-v02.json"
AUDIO_DIR = VIDEO_ROOT / "audio-v02"
MIX_PATH = AUDIO_DIR / "voiceover-v02-sw-preview.wav"
SRT_PATH = AUDIO_DIR / "captions-v02-sw.srt"
REPORT_PATH = AUDIO_DIR / "tempo-fit-report-v02.json"
INPUTS = [
    AUDIO_DIR / "voiceover-01-section.wav",
    AUDIO_DIR / "voiceover-02-section.wav",
    AUDIO_DIR / "voiceover-03-section.wav",
    AUDIO_DIR / "voiceover-04-section.wav",
]


def run(args: list[str], *, capture: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        args,
        check=True,
        text=True,
        stdout=subprocess.PIPE if capture else None,
        stderr=subprocess.PIPE if capture else None,
    )


def duration_of(path: Path) -> float:
    with wave.open(str(path), "rb") as audio:
        if audio.getnchannels() not in (1, 2) or audio.getsampwidth() != 2:
            raise ValueError(f"Expected 16-bit mono/stereo PCM: {path}")
        return audio.getnframes() / audio.getframerate()


def silence_edges(ffmpeg: str, path: Path, duration: float) -> tuple[float, float]:
    result = run(
        [
            ffmpeg,
            "-hide_banner",
            "-nostats",
            "-i",
            str(path),
            "-af",
            "silencedetect=noise=-42dB:d=0.18",
            "-f",
            "null",
            "-",
        ],
        capture=True,
    )
    log = result.stderr or ""
    starts = [float(value) for value in re.findall(r"silence_start:\s*([0-9.]+)", log)]
    ends = [float(value) for value in re.findall(r"silence_end:\s*([0-9.]+)", log)]
    leading = ends[0] if starts and ends and starts[0] <= 0.05 else 0.0
    trailing = duration - starts[-1] if starts and ends and ends[-1] >= duration - 0.05 else 0.0
    return max(0.0, leading), max(0.0, trailing)


def srt_time(seconds: float) -> str:
    total_ms = round(seconds * 1000)
    hours, remainder = divmod(total_ms, 3_600_000)
    minutes, remainder = divmod(remainder, 60_000)
    whole_seconds, milliseconds = divmod(remainder, 1000)
    return f"{hours:02d}:{minutes:02d}:{whole_seconds:02d},{milliseconds:03d}"


def main() -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    ffmpeg = get_ffmpeg_exe()
    sections = timeline["sections"]
    if len(sections) != len(INPUTS):
        raise ValueError(f"Expected {len(INPUTS)} section takes, got {len(sections)}")
    if not all(path.is_file() for path in INPUTS):
        missing = [str(path) for path in INPUTS if not path.is_file()]
        raise FileNotFoundError("Missing generated scratch takes: " + ", ".join(missing))

    fps = timeline["fps"]
    total_frames = timeline["frameCount"]
    total_seconds = total_frames / fps
    filters: list[str] = []
    labels: list[str] = []
    report: list[dict[str, object]] = []

    for index, (source, section) in enumerate(zip(INPUTS, sections, strict=True)):
        source_duration = duration_of(source)
        leading_silence, trailing_silence = silence_edges(ffmpeg, source, source_duration)
        # Keep a small natural breath at either edge while removing the TTS' long pad.
        trim_start = max(0.0, leading_silence - 0.06)
        trim_end = min(source_duration, source_duration - trailing_silence + 0.08)
        retained_duration = trim_end - trim_start
        target_frames = section["endFrameExclusive"] - section["startFrame"]
        target_seconds = target_frames / fps
        tempo = retained_duration / target_seconds
        if not 0.5 <= tempo <= 2.0:
            raise ValueError(f"Unsafe atempo {tempo:.3f} for {source.name}")

        label = f"a{index}"
        labels.append(f"[{label}]")
        filters.append(
            f"[{index}:a]"
            f"atrim=start={trim_start:.6f}:end={trim_end:.6f},"
            "asetpts=PTS-STARTPTS,"
            f"atempo={tempo:.8f},"
            "aformat=sample_rates=48000:channel_layouts=stereo,"
            f"apad=whole_dur={target_seconds:.9f},"
            f"atrim=duration={target_seconds:.9f},"
            "afade=t=in:st=0:d=0.035,"
            f"afade=t=out:st={max(0.0, target_seconds - 0.045):.9f}:d=0.045"
            f"[{label}]"
        )
        report.append(
            {
                "section": section["id"],
                "source": str(source.relative_to(VIDEO_ROOT)),
                "sourceDurationSeconds": round(source_duration, 6),
                "leadingSilenceSeconds": round(leading_silence, 6),
                "trailingSilenceSeconds": round(trailing_silence, 6),
                "trimStartSeconds": round(trim_start, 6),
                "trimEndSeconds": round(trim_end, 6),
                "atempo": round(tempo, 6),
                "startFrame": section["startFrame"],
                "endFrameExclusive": section["endFrameExclusive"],
                "targetDurationSeconds": round(target_seconds, 6),
            }
        )

    filter_complex = (
        ";".join(filters)
        + ";"
        + "".join(labels)
        + f"concat=n={len(labels)}:v=0:a=1,"
        + "loudnorm=I=-16:TP=-1.5:LRA=11,"
        + "aresample=48000,"
        + "aformat=sample_fmts=s16:sample_rates=48000:channel_layouts=stereo,"
        + f"apad=whole_dur={total_seconds:.9f},"
        + f"atrim=duration={total_seconds:.9f},"
        + "asetpts=PTS-STARTPTS[aout]"
    )
    command = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error"]
    for source in INPUTS:
        command.extend(["-i", str(source)])
    command.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[aout]",
            "-c:a",
            "pcm_s16le",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(MIX_PATH),
        ]
    )
    run(command)

    expected_samples = round(total_seconds * 48000)
    with wave.open(str(MIX_PATH), "rb") as audio:
        actual = {
            "sampleRate": audio.getframerate(),
            "channels": audio.getnchannels(),
            "sampleWidthBytes": audio.getsampwidth(),
            "frames": audio.getnframes(),
            "durationSeconds": audio.getnframes() / audio.getframerate(),
        }
    if actual["sampleRate"] != 48000 or actual["channels"] != 2 or actual["frames"] != expected_samples:
        raise RuntimeError(f"Mixed WAV failed exact format check: {actual}")

    cues = []
    for index, scene in enumerate(timeline["scenes"], start=1):
        start = scene["startFrame"] / fps
        end = scene["endFrameExclusive"] / fps
        text = scene["caption"]["text"]
        cues.extend([str(index), f"{srt_time(start)} --> {srt_time(end)}", *text.splitlines(), ""])
    SRT_PATH.write_text("\n".join(cues), encoding="utf-8")

    full_report = {
        "status": "scratch-audio-built-unapproved",
        "note": "Generated female Kiswahili TTS, tempo-fitted from four section takes for the v02 50-second review cut. Pronunciation and editorial approval still require a human listen.",
        "output": str(MIX_PATH.relative_to(VIDEO_ROOT)),
        "captions": str(SRT_PATH.relative_to(VIDEO_ROOT)),
        "target": {
            "fps": fps,
            "frameCount": total_frames,
            "durationSeconds": total_seconds,
        },
        "actualWav": actual,
        "segments": report,
    }
    REPORT_PATH.write_text(json.dumps(full_report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    audio_track = timeline["audioTrack"]
    audio_track.update(
        {
            "path": str(MIX_PATH.relative_to(VIDEO_ROOT)),
            "captionsPath": str(SRT_PATH.relative_to(VIDEO_ROOT)),
            "type": "tempo-fitted female Kiswahili TTS scratch track for human review; not approved final narration",
            "status": "scratch-mix-ready-unapproved",
            "sampleRate": 48000,
            "channels": 2,
            "durationFrames": total_frames,
            "durationSeconds": total_seconds,
            "normalizationTargetLufs": -16,
            "sourceTakes": [str(path.relative_to(VIDEO_ROOT)) for path in INPUTS],
            "tempoFitReport": str(REPORT_PATH.relative_to(VIDEO_ROOT)),
            "mixNotes": "Per-section leading/trailing TTS silence trimmed, tempo-fitted to section frame ranges, loudness-normalized to -16 LUFS; no music or SFX.",
        }
    )
    audio_track.pop("normalizationTargetDbfs", None)
    TIMELINE_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(full_report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
