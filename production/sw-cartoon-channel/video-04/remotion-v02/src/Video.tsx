import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import timelineData from '../../remotion-scene-timeline-sw-en-v02.json';

type Caption = { text: string; highlight: string };
type Scene = {
  id: string;
  shotNumber: number;
  startFrame: number;
  endFrameExclusive: number;
  durationFrames: number;
  imagePath: string;
  alternateImagePath?: string | null;
  alternateStartProgress?: number | null;
  alternateEndProgress?: number | null;
  caption: Caption;
  sectionLabel: string;
  cameraMotion: string;
  visualCue?: string;
};
type Timeline = {
  fps: number;
  frameCount: number;
  scenes: Scene[];
  audioTrack: { path: string };
};

const timeline = timelineData as unknown as Timeline;
const CLAMP = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const ACCENTS = { aqua: '#63ddcf', gold: '#f4bf68', coral: '#f19272' };

const sceneAccent = (shotNumber: number) =>
  shotNumber <= 10 ? ACCENTS.aqua : shotNumber <= 15 ? ACCENTS.gold : ACCENTS.coral;

const cameraMotion: Record<
  string,
  { scale: [number, number]; x: [number, number]; y: [number, number]; rotate: [number, number] }
> = {
  punch_in: { scale: [1.025, 1.08], x: [0, 0], y: [4, -5], rotate: [0, 0] },
  punch_out: { scale: [1.08, 1.025], x: [0, 0], y: [-5, 2], rotate: [0, 0] },
  slide_right: { scale: [1.05, 1.05], x: [-10, 10], y: [0, 0], rotate: [0, 0] },
  slide_left: { scale: [1.05, 1.05], x: [10, -10], y: [0, 0], rotate: [0, 0] },
  tilt: { scale: [1.035, 1.05], x: [0, 0], y: [0, 0], rotate: [-0.25, 0.25] },
  rise: { scale: [1.035, 1.06], x: [0, 0], y: [9, -7], rotate: [0, 0] },
  hold: { scale: [1.025, 1.04], x: [0, 0], y: [0, 0], rotate: [0, 0] },
};

const HighlightedLine: React.FC<{ line: string; phrase: string; accent: string }> = ({ line, phrase, accent }) => {
  const index = line.toLocaleLowerCase().indexOf(phrase.toLocaleLowerCase());
  if (index < 0 || phrase.length === 0) return <>{line}</>;
  return (
    <>
      {line.slice(0, index)}
      <span className="caption-highlight" style={{ color: accent }}>
        {line.slice(index, index + phrase.length)}
      </span>
      {line.slice(index + phrase.length)}
    </>
  );
};

const SceneFrame: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const duration = Math.max(1, scene.durationFrames);
  const progress = duration <= 1 ? 0 : frame / (duration - 1);
  const motion = cameraMotion[scene.cameraMotion] ?? cameraMotion.hold;
  const scale = interpolate(progress, [0, 1], motion.scale, CLAMP);
  const x = interpolate(progress, [0, 1], motion.x, CLAMP);
  const y = interpolate(progress, [0, 1], motion.y, CLAMP);
  const rotate = interpolate(progress, [0, 1], motion.rotate, CLAMP);
  const imageTransform = `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${rotate}deg)`;
  const alternateOpacity = scene.alternateImagePath
    ? interpolate(
        progress,
        [scene.alternateStartProgress ?? 0.54, scene.alternateEndProgress ?? 0.64],
        [0, 1],
        CLAMP,
      )
    : 0;
  const accent = sceneAccent(scene.shotNumber);
  const isEnding = scene.shotNumber === 20;
  const captionOpacity = interpolate(frame, [0, 7], [0, 1], CLAMP);
  const endingOpacity = isEnding ? interpolate(progress, [0.65, 0.75], [0, 1], CLAMP) : 0;
  const overallProgress = (scene.shotNumber - 1 + progress) / timeline.scenes.length;
  const lines = scene.caption.text.split('\n');
  const researchScene = scene.shotNumber >= 13 && scene.shotNumber <= 15;

  return (
    <AbsoluteFill className="scene-root">
      <Img className="scene-art" src={staticFile(scene.imagePath)} style={{ transform: imageTransform }} />
      {scene.alternateImagePath && (
        <Img
          className="scene-art scene-art-alternate"
          src={staticFile(scene.alternateImagePath)}
          style={{ opacity: alternateOpacity, transform: imageTransform }}
        />
      )}
      <AbsoluteFill className="art-shade" />

      {!isEnding && (
        <div className="top-brand">
          <span className="brand-name">AKILI HACK</span>
          <span className="brand-divider">/</span>
          <span className="brand-topic">FEEDBACK LAB</span>
        </div>
      )}
      <div className="scene-count">
        {String(scene.shotNumber).padStart(2, '0')} <span>/ 20</span>
      </div>
      <div className="top-progress" aria-hidden="true">
        <div style={{ width: `${overallProgress * 100}%`, backgroundColor: accent }} />
      </div>
      {!isEnding && <div className="chapter-label" style={{ color: accent }}>{scene.sectionLabel}</div>}
      {researchScene && (
        <div className="research-note">CHILD-LEARNING STUDIES · NOT WORKPLACE EVIDENCE</div>
      )}

      <div
        className={`caption-card caption-lines-${Math.min(lines.length, 3)} ${isEnding ? 'caption-card-ending' : ''}`}
        style={{ borderLeftColor: accent, opacity: captionOpacity }}
      >
        <div className="caption-section" style={{ color: accent }}>{scene.sectionLabel}</div>
        <div className="caption-copy">
          {lines.map((line, index) => (
            <div key={`${scene.id}-line-${index}`}>
              <HighlightedLine line={line} phrase={scene.caption.highlight} accent={accent} />
            </div>
          ))}
        </div>
      </div>

      {isEnding && (
        <div className="ending-lockup" style={{ opacity: endingOpacity }}>
          <div>AKILI HACK</div>
          <span />
        </div>
      )}

      <div className="bottom-progress" aria-hidden="true">
        <div style={{ width: `${overallProgress * 100}%`, backgroundColor: accent }} />
      </div>
    </AbsoluteFill>
  );
};

export const Video: React.FC = () => (
  <AbsoluteFill className="video-root">
    <Audio src={staticFile(timeline.audioTrack.path)} />
    {timeline.scenes.map((scene) => (
      <Sequence
        key={scene.id}
        from={scene.startFrame}
        durationInFrames={scene.durationFrames}
        premountFor={4}
        name={scene.id}
      >
        <SceneFrame scene={scene} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
