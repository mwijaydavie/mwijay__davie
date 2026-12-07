# Akili Hack — Video 3 production notes

## Latest revision: v03 review draft (not approved)

The v01 and v02 cuts are superseded; use this corrected draft for review. v03 removes the on-screen fiction label entirely.

- **Drive review draft:** [Akili Hack — Video 3 v03 review draft — BT.709 (scratch narration).mp4](https://drive.google.com/file/d/1wrx_Dnz1EAedCdlcKJLlYvHTHcJtK8h2/view?usp=drivesdk)
- **Drive file ID:** `1wrx_Dnz1EAedCdlcKJLlYvHTHcJtK8h2`
- **Local render:** `exports-v03/akili-hack-video-03-sw-v03-review-draft.mp4` (ignored by Git)
- **Format:** H.264, 720 × 1280, vertical 9:16, 24 fps, 1,200 frames / 50 seconds, limited-range BT.709; AAC 48 kHz stereo.
- **Narration:** Kiswahili scratch TTS, not approved final VO; pronunciation and editorial review by a human speaker are still needed.
- **Captions:** `audio-v02/captions-v02-sw.srt` (20 cues, unchanged from v02 and checked against the timeline).
- **Storyboard:** `video-03-script-sw-v03.md`.
- **Timeline:** `remotion-scene-timeline-sw-v03.json`.
- **Visual QA:** `review-v03/rendered-keyframes-contact.jpg`.
- **Upload/privacy:** Drive upload status is recorded in the v03 timeline; no sharing permissions were changed.

### v03 changes

- No fiction/dramatization disclaimer text or narration appears in the cut.
- The cut remains 50 seconds with quicker beats, varied push/pan movement, and kinetic captions.
- Scene 11 includes a natural blink and hand/rope gesture keyframe; scene 19 includes a walking arm/leg pose change. These crossfaded keyframes add brief character motion, not a full puppet rig.
- The invented five-minute timer and zero-heart-rate graphic are removed. The 860 V note stays qualified: it is a peak recorded in one *Electrophorus voltai* specimen, not a reading from the encounter shown.
- No logo artwork or Altraware credit. The end card uses only clean `AKILI HACK` text.
- The human guidance distinguishes growth discomfort from ongoing harm and encourages trusted support and safe planning.

### Rebuild v03

From this directory:

```bash
cd remotion-v03
# On a fresh checkout, install the locked dependencies with `npm ci`.
# In this workspace, node_modules is shared with remotion-v02 to avoid a duplicate install.
npm run typecheck
npm run render:stills
npm run render
cd ..

.venv/bin/python scripts/validate_render_v03.py
.venv/bin/python scripts/make_keyframe_contact_v03.py
```

`npm run render` writes the local MP4 above. The audio is reused unchanged from v02 because this revision removes only the on-screen label; no new narration was needed. The TTS remains scratch and requires human Kiswahili review.

## Previous drafts

- v02 was superseded after the user rejected its opening label. Its cut should not be used for review.
- v01 is an earlier rejected review draft: [Drive file](https://drive.google.com/file/d/1CErbe7M_vx8qlmmTtty6ctR4pzYB4PDc/view?usp=drivesdk). It also used the wrong branding and repeated story disclaimers.

## Accuracy

The animal encounter is a dramatized story, but the cut does not label it as such on-screen or in narration. The 860 V figure is the recorded peak from one *Electrophorus voltai* specimen, not a measurement of the depicted encounter. Source: de Santana et al., *Nature Communications* (2019), https://www.nature.com/articles/s41467-019-11690-z.

In the human section, distinguish constructive growth discomfort from sustained harm to health, dignity, or peace. Do not suggest abandoning every difficult relationship or job; for ongoing harm, encourage safe planning and trusted support.
