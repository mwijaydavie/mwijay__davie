# Akili Hack — Video 4: The Compliment Trap

## Current review draft: generated-image v02 (rendered and validated; awaiting owner review)

The image-based review render and Drive upload are complete. It uses 30 generated plates across three 10-image phases in the agreed cartoonish, hand-drawn illustrated style, with five continuity/content corrections. The first flat-vector batch is superseded. The story and captions are carried forward. Slowing the unapproved scratch narration by about 3.3% makes this draft 60 seconds; **this does not supersede the earlier 58-second target**. The owner still needs to approve the duration, script, and final voiceover.

- **Asset plan/style guardrails:** `image-assets-v02-manifest.md`.
- **Clean style reference:** `references/approved-dark-textured-style-v03.jpg` (same unobstructed art as the user's attachment). `references/style-reference-user-provided.png` is kept as provided; use the clean reference for generation.
- **Phase 1:** 10 restyled plates under `images-v02/phase-01/`; contact sheet: `review-v02/phase-01-generated-contact.jpg`.
- **Phase 2:** 10 plates under `images-v02/phase-02/`; contact sheet: `review-v02/phase-02-generated-contact.jpg`.
- **Phase 3:** 10 plates under `images-v02/phase-03/`; contact sheet: `review-v02/phase-03-generated-contact.jpg`.
- **TTS:** the existing unapproved scratch mix is slowed by about 3.3%; the v02 review timeline is 60 seconds. This is still scratch narration, not approved final VO.
- **v02 Remotion project:** `remotion-v02/` (30 generated plates, gentle camera moves, captions and text-only end card). Typecheck and still-frame review passed.
- **v02 render:** `exports-v02/akili-hack-the-compliment-trap-sw-en-v02-review-draft.mp4` (60 seconds, 720 × 1280, 24 fps, H.264 BT.709; full decode and metadata QA passed).
- **Drive review copy:** [Akili Hack — Video 4 v02 image-based review draft — BT.709 (slowed scratch narration).mp4](https://drive.google.com/file/d/1a3Hvd078qGAfbzQVzFOYSmqzv-1S47gu/view?usp=drivesdk). Uploaded to the existing review folder; sharing permissions were not changed.
- **QA:** `scripts/validate_render_v02.py` and `review-v02/validation-report-v02.json`; rendered keyframes contact sheet: `review-v02/rendered-keyframes-contact.jpg`.
- The Drive link below in the previous v01 section is an older interim SVG cut only; it is not the current image-based review draft.

## Previous interim draft: v01 (not approved)

A 58-second vertical short using the Juma/new-staff report scenario. The research claim is limited to child-learning studies in controlled tasks and role-play; it is not workplace evidence and does not establish a universal rule about compliments.

- **Script:** `video-04-script-sw-en-v01.md` (20 scenes; 134 spoken words).
- **Scene timeline:** `remotion-scene-timeline-sw-en-v01.json` (720 × 1280, 24 fps, 1,392 frames / 58 seconds).
- **Remotion project:** `remotion-v01/` (two flat-vector animated characters, arm gestures, posture, blinks, captions, visual callouts, and an illustrative comfort/effort/growth meter).
- **Drive review copy:** [Akili Hack — Video 4 v01 review draft — BT.709 (scratch Swanglish narration).mp4](https://drive.google.com/file/d/14nhic_vq44dSsq89sgF6dAhNL4M5X6qT/view?usp=drivesdk).
- **Local review draft:** `exports-v01/akili-hack-the-compliment-trap-sw-en-v01-review-draft.mp4` (H.264, yuv420p, limited BT.709, AAC 48 kHz stereo; full decode and metadata QA passed).
- **Keyframe QA sheet:** `review-v01/rendered-keyframes-contact.jpg`.
- **Scratch narration:** `audio-v01/voiceover-v01-sw-en-preview.wav`; not approved final VO. Human review of Swahili pronunciation, phrasing, and pacing is still required.
- **Captions:** `audio-v01/captions-v01-sw-en.srt` (20 cues, frame-aligned).
- **Research:** Mueller & Dweck (1998), [PubMed](https://pubmed.ncbi.nlm.nih.gov/9686450/); Kamins & Dweck (1999), [PubMed](https://pubmed.ncbi.nlm.nih.gov/10380873/). Both are child studies—not evidence from adult workplaces.
- **Meter:** all values are illustrative storytelling cues, not measured psychological data.
- **Branding/privacy:** text-only `AKILI HACK` end card; no logo. Uploaded to the existing review folder; sharing permissions were not changed.

## Rebuild current v02 review draft

From this directory:

```bash
.venv/bin/python scripts/build_timeline_v02.py
.venv/bin/python scripts/prepare_audio_v02.py

cd remotion-v02
npm ci
npm run typecheck
npm run render:stills
npm run render
cd ..

.venv/bin/python scripts/validate_render_v02.py
```

The audio-prep script applies a subtle 3.3% slowdown to the existing v01 scratch mix and fits the review composition to 60 seconds. The narration remains unapproved. The v02 MP4 is uploaded to Drive after validation; sharing permissions were not changed.

## Rebuild previous v01

From this directory:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-render.txt
.venv/bin/python scripts/prepare_audio_v01.py

cd remotion-v01
npm ci
npm run typecheck
npm run render:stills
npm run render
cd ..

.venv/bin/python scripts/validate_render_v01.py
.venv/bin/python scripts/make_keyframe_contact_v01.py
```

The preview is a review draft only; do not treat its scratch TTS as approved publication audio.
