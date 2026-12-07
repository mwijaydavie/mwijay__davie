#!/usr/bin/env python3
"""Create the 60-second generated-image review timeline from the v01 story beats."""
from __future__ import annotations

import json
import math
from pathlib import Path

VIDEO_ROOT = Path(__file__).resolve().parents[1]
SOURCE_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-en-v01.json"
OUTPUT_PATH = VIDEO_ROOT / "remotion-scene-timeline-sw-en-v02.json"
TARGET_SECONDS = 60

IMAGE_MAP: dict[int, tuple[str, str | None]] = {
    1: ("images-v02/phase-01/01-hook-main.jpg", "images-v02/phase-01/02-hook-closeup-alt.jpg"),
    2: ("images-v02/phase-01/03-example-office.jpg", None),
    3: ("images-v02/phase-01/04-report-ready.jpg", None),
    4: ("images-v02/phase-01/05-boss-compliment.jpg", "images-v02/phase-01/06-compliment-badge-alt.jpg"),
    5: ("images-v02/phase-01/07-data-error.jpg", None),
    6: ("images-v02/phase-01/08-hesitate-edit.jpg", None),
    7: ("images-v02/phase-01/09-thought-question.jpg", "images-v02/phase-01/10-thought-closeup-alt.jpg"),
    8: ("images-v02/phase-02/11-identity-proof.jpg", None),
    9: ("images-v02/phase-02/12-safe-choice.jpg", "images-v02/phase-02/13-safe-choice-alt.jpg"),
    10: ("images-v02/phase-02/14-label-trap.jpg", None),
    11: ("images-v02/phase-02/15-praise-nuance.jpg", None),
    12: ("images-v02/phase-02/16-type-timing-context.jpg", None),
    13: ("images-v02/phase-02/17-child-study.jpg", "images-v02/phase-02/18-child-study-alt.jpg"),
    14: ("images-v02/phase-02/19-process-persistence.jpg", None),
    15: ("images-v02/phase-02/20-not-universal.jpg", None),
    16: ("images-v02/phase-03/21-specific-praise.jpg", "images-v02/phase-03/22-specific-praise-alt.jpg"),
    17: ("images-v02/phase-03/23-chart-label.jpg", "images-v02/phase-03/24-chart-label-alt.jpg"),
    18: ("images-v02/phase-03/25-tools-time-support.jpg", "images-v02/phase-03/26-coaching-alt.jpg"),
    19: ("images-v02/phase-03/27-no-manipulation.jpg", "images-v02/phase-03/28-genuine-feedback-alt.jpg"),
    20: ("images-v02/phase-03/29-strong-point-next-step.jpg", "images-v02/phase-03/30-end-card-background.jpg"),
}


def scaled_frame(frame: int, *, source_frames: int, target_frames: int) -> int:
    return math.floor(frame * target_frames / source_frames + 0.5)


def seconds(frame: int, fps: int) -> float:
    return round(frame / fps, 6)


def main() -> None:
    timeline = json.loads(SOURCE_PATH.read_text(encoding="utf-8"))
    fps = int(timeline["fps"])
    source_frames = int(timeline["frameCount"])
    target_frames = TARGET_SECONDS * fps
    if fps != 24 or source_frames != 1392 or len(timeline["scenes"]) != 20:
        raise ValueError("Unexpected v01 source timeline; expected 20 scenes / 1,392 frames / 24 fps")
    if set(IMAGE_MAP) != {int(scene["shotNumber"]) for scene in timeline["scenes"]}:
        raise ValueError("Every scene must have exactly one image mapping")

    timeline["version"] = "v02-generated-image-review-draft"
    timeline["durationSeconds"] = TARGET_SECONDS
    timeline["frameCount"] = target_frames
    timeline["narrativeRules"] = [
        "Use everyday Swanglish, common English words, and short clear captions.",
        "Do not claim exaggerated praise makes everyone lazy or guarantees worse work; use can/may and note people differ.",
        "The cited research concerns children and learning; do not generalize it as proof about all adult employees or workplaces.",
        "Praise specific effort/strategy truthfully, give actionable feedback, and provide support; do not endorse manipulative reverse psychology.",
        "All meter values are illustrative storytelling cues, not measured psychological data.",
        "Use the 30 generated cartoonish 9:16 illustration plates for scene art; do not use SVG character scene art.",
        "Scene palettes may be light, warm, or dark as appropriate; do not force a dark palette on every scene.",
        "Remotion adds captions, progress and subtle camera movement over full-bleed generated plates.",
        "Use a text-only AKILI HACK end card; no logo artwork or Altraware credit.",
    ]
    timeline["artDirection"] = {
        "style": "Cartoonish, hand-drawn 2D illustration with expressive faces, confident ink contours, soft painted shading and subtle paper/brush texture; palette and lighting vary naturally by scene.",
        "characters": "Juma is a young East African man in a teal-blue shirt; the supportive East African woman boss has neat braids and a coral blouse. Keep faces and wardrobe consistent.",
        "visuals": "30 full-bleed generated 9:16 scene plates; Remotion overlays captions and uses gentle camera motion and brief alternate-plate crossfades. No SVG scene art.",
        "research": "Learning-research visuals are classroom/child-learning scenes only; they are not workplace-study evidence.",
        "logo": "No logo artwork; text-only AKILI HACK end card.",
    }
    timeline["imageSet"] = {
        "status": "30-generated-plates-ready-for-review-render",
        "primaryCount": 20,
        "alternateCount": 10,
        "styleReference": "references/approved-dark-textured-style-v03.jpg",
        "assetManifest": "image-assets-v02-manifest.md",
        "contactSheets": [
            "review-v02/phase-01-generated-contact.jpg",
            "review-v02/phase-02-generated-contact.jpg",
            "review-v02/phase-03-generated-contact.jpg",
        ],
        "allAssets": [path for pair in IMAGE_MAP.values() for path in pair if path],
    }

    for section in timeline["sections"]:
        section["startFrame"] = scaled_frame(section["startFrame"], source_frames=source_frames, target_frames=target_frames)
        section["endFrameExclusive"] = scaled_frame(section["endFrameExclusive"], source_frames=source_frames, target_frames=target_frames)
        section["startSeconds"] = seconds(section["startFrame"], fps)
        section["endSeconds"] = seconds(section["endFrameExclusive"], fps)
        section["durationSeconds"] = seconds(section["endFrameExclusive"] - section["startFrame"], fps)

    for scene in timeline["scenes"]:
        scene["startFrame"] = scaled_frame(scene["startFrame"], source_frames=source_frames, target_frames=target_frames)
        scene["endFrameExclusive"] = scaled_frame(scene["endFrameExclusive"], source_frames=source_frames, target_frames=target_frames)
        scene["durationFrames"] = scene["endFrameExclusive"] - scene["startFrame"]
        scene["startSeconds"] = seconds(scene["startFrame"], fps)
        scene["endSeconds"] = seconds(scene["endFrameExclusive"], fps)
        scene["durationSeconds"] = seconds(scene["durationFrames"], fps)
        scene["caption"]["startFrame"] = scene["startFrame"]
        scene["caption"]["endFrameExclusive"] = scene["endFrameExclusive"]
        image_path, alternate_path = IMAGE_MAP[int(scene["shotNumber"])]
        scene["imagePath"] = image_path
        scene["imageStatus"] = "generated-candidate"
        scene["alternateImagePath"] = alternate_path
        scene["alternateStartProgress"] = 0.54 if alternate_path else None
        scene["alternateEndProgress"] = 0.64 if alternate_path else None
        section = next(
            item for item in timeline["sections"]
            if item["startFrame"] <= scene["startFrame"] < item["endFrameExclusive"]
        )
        scene["sectionLabel"] = section["label"]

    timeline["audioTrack"] = {
        "path": "audio-v02/voiceover-v02-sw-en-preview.wav",
        "type": "slightly slowed Swanglish TTS scratch track for human review; not approved final narration",
        "sampleRate": 48000,
        "channels": 2,
        "durationFrames": target_frames,
        "durationSeconds": TARGET_SECONDS,
        "music": "none",
        "sfx": "none",
        "status": "scratch-mix-ready-unapproved",
        "captionsPath": "audio-v02/captions-v02-sw-en.srt",
        "normalizationTargetLufs": -16,
        "sourceTrack": "audio-v01/voiceover-v01-sw-en-preview.wav",
        "tempoFactor": 0.966667,
        "tempoFitReport": "audio-v02/tempo-fit-report-v02.json",
        "mixNotes": "Existing scratch mix time-stretched about 3.3% slower with pitch preserved; review duration extended from 58 to 60 seconds; no music or SFX.",
    }
    timeline["reviewRender"] = {
        "status": "not-rendered",
        "narrationApproved": False,
        "frameCount": target_frames,
        "durationSeconds": TARGET_SECONDS,
        "fps": fps,
        "width": timeline["width"],
        "height": timeline["height"],
    }
    OUTPUT_PATH.write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT_PATH.relative_to(VIDEO_ROOT)}: {target_frames} frames, {len(IMAGE_MAP)} scenes, 30 image plates")


if __name__ == "__main__":
    main()
