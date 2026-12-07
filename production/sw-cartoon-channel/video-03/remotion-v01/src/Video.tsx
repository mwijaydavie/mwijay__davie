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
import timelineData from '../../remotion-scene-timeline-sw-v01.json';

type HudCallout = {
  kind: string;
  value: string | string[];
  label?: string;
  footnote?: string;
};

type Scene = {
  id: string;
  shotNumber: number;
  startFrame: number;
  endFrameExclusive: number;
  imagePath: string;
  voiceover: string;
  caption: { text: string; highlight: string };
  hudCallout?: HudCallout | null;
  cameraMotion: string;
};

type Timeline = {
  fps: number;
  frameCount: number;
  scenes: Scene[];
  audioTrack: { path: string };
};

const timeline = timelineData as unknown as Timeline;
const ACCENT_CYAN = '#53e5d1';
const ACCENT_GOLD = '#f4c66f';

const sceneAccent = (shot: number) => (shot <= 10 ? ACCENT_CYAN : ACCENT_GOLD);

const useHudEntrance = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const translateY = interpolate(frame, [0, 7], [8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return { opacity, transform: `translate3d(0, ${translateY}px, 0)` };
};

const motionValues = (motion: string, progress: number) => {
  const map: Record<string, [number, number, number, number, number, number]> = {
    slow_push_in: [1.035, 1.075, 2, -2, 3, -2],
    pan_right: [1.055, 1.055, 10, -10, 0, 0],
    pan_left: [1.055, 1.055, -10, 10, 0, 0],
    tilt_up: [1.05, 1.05, 0, 0, 9, -9],
    pull_back: [1.075, 1.035, 0, 0, -3, 3],
    micro_zoom: [1.025, 1.06, -3, 3, 2, -2],
    subtle_parallax: [1.04, 1.065, 5, -5, 4, -4],
  };
  const [scaleStart, scaleEnd, xStart, xEnd, yStart, yEnd] =
    map[motion] ?? map.subtle_parallax;
  return {
    scale: interpolate(progress, [0, 1], [scaleStart, scaleEnd]),
    x: interpolate(progress, [0, 1], [xStart, xEnd]),
    y: interpolate(progress, [0, 1], [yStart, yEnd]),
  };
};

const HighlightedCaption: React.FC<{ scene: Scene; frame: number; ending?: boolean }> = ({ scene, frame, ending = false }) => {
  const accent = sceneAccent(scene.shotNumber);
  const lines = scene.caption.text.split('\n');
  const opacity = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const translateY = interpolate(frame, [0, 7], [8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      className={`caption-card ${ending ? 'ending-caption' : ''}`}
      style={{
        borderLeftColor: accent,
        opacity,
        transform: `translate3d(0, ${translateY}px, 0)`,
      }}
    >
      <div className="caption-copy">
        {lines.map((line, lineIndex) => {
          const highlightIndex = line.indexOf(scene.caption.highlight);
          if (highlightIndex === -1) {
            return <div key={`${scene.id}-line-${lineIndex}`}>{line}</div>;
          }
          return (
            <div key={`${scene.id}-line-${lineIndex}`}>
              {line.slice(0, highlightIndex)}
              <span className="caption-highlight" style={{ color: accent }}>
                {scene.caption.highlight}
              </span>
              {line.slice(highlightIndex + scene.caption.highlight.length)}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ProgressHud: React.FC<{ scene: Scene; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const localProgress = interpolate(
    frame,
    [0, Math.max(1, scene.endFrameExclusive - scene.startFrame - 1)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );
  const overallProgress = (scene.shotNumber - 1 + localProgress) / timeline.scenes.length;

  return (
    <div className="progress-hud">
      <span className="progress-count">
        {String(scene.shotNumber).padStart(2, '0')} / 20
      </span>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${overallProgress * 100}%`, backgroundColor: accent }}
        />
      </div>
    </div>
  );
};

const ChapterLabel: React.FC<{ shot: number }> = ({ shot }) => {
  const chapter = shot <= 10 ? 'TASWIRA YA KUIGIZA' : shot <= 15 ? 'KAMBA ZA MAISHA' : 'UAMUZI WA HEKIMA';
  const accent = sceneAccent(shot);
  return (
    <span className="chapter-label" style={{ color: accent }}>
      {chapter}
    </span>
  );
};

const BrandLockup: React.FC<{ shot: number }> = ({ shot }) => (
  <div className="brand-lockup">
    <Img className="brand-mark" src={staticFile('brand/altraware-mark.png')} />
    <div className="brand-copy">
      <span className="brand-name">AKILI HACK</span>
      <span className="brand-maker">BY ALTRAWARE</span>
    </div>
    <ChapterLabel shot={shot} />
  </div>
);

const StringHud: React.FC<{ callout: HudCallout; scene: Scene }> = ({ callout, scene }) => {
  const accent = callout.kind === 'fact' ? ACCENT_GOLD : sceneAccent(scene.shotNumber);
  const isHook = callout.kind === 'hook';
  const isFootnote = Boolean(callout.footnote);
  const entrance = useHudEntrance();

  if (callout.kind === 'timer') {
    return (
      <div className="timer-hud hud-enter" style={entrance}>
        <span className="timer-label">{callout.label ?? 'SIMULASI'}</span>
        <span className="timer-value" style={{ color: accent }}>{callout.value}</span>
      </div>
    );
  }

  return (
    <div className={`string-hud hud-enter ${isHook ? 'hook-hud' : ''}`} style={entrance}>
      <span className="hud-value" style={{ color: accent, borderColor: `${accent}80` }}>
        {callout.value}
      </span>
      {isFootnote && (
        <span className="hud-footnote">{callout.footnote}</span>
      )}
    </div>
  );
};

const ChipHud: React.FC<{ callout: HudCallout; scene: Scene }> = ({ callout, scene }) => {
  const values = Array.isArray(callout.value) ? callout.value : [callout.value];
  const compare = callout.kind === 'compare';
  const accent = sceneAccent(scene.shotNumber);
  const entrance = useHudEntrance();
  return (
    <div className={`chip-hud hud-enter ${compare ? 'compare-hud' : ''}`} style={entrance}>
      {values.map((value, index) => (
        <span
          key={`${scene.id}-chip-${index}`}
          className={`hud-chip ${compare && index === 1 ? 'hud-chip-warn' : ''}`}
          style={{ borderColor: compare && index === 1 ? '#ffbd82' : `${accent}99` }}
        >
          {value}
        </span>
      ))}
    </div>
  );
};

const HeartHud: React.FC<{ callout: HudCallout }> = ({ callout }) => {
  const entrance = useHudEntrance();
  return (
    <div className="heart-hud hud-enter" style={entrance}>
      <span className="heart-value">{callout.value}</span>
      {callout.footnote && <span className="heart-footnote">{callout.footnote}</span>}
    </div>
  );
};

const MeterHud: React.FC<{ callout: HudCallout; scene: Scene }> = ({ callout, scene }) => {
  const accent = sceneAccent(scene.shotNumber);
  const value = Array.isArray(callout.value) ? callout.value.join(' · ') : callout.value;
  const entrance = useHudEntrance();
  return (
    <div className="meter-hud hud-enter" style={entrance}>
      <span className="meter-label">SIMULASI</span>
      <span className="meter-value" style={{ color: accent }}>{value}</span>
      <div className="meter-bar"><span style={{ backgroundColor: accent }} /></div>
    </div>
  );
};

const Hud: React.FC<{ scene: Scene }> = ({ scene }) => {
  const callout = scene.hudCallout;
  if (!callout) return null;
  if (callout.kind === 'labels' || callout.kind === 'compare') {
    return <ChipHud callout={callout} scene={scene} />;
  }
  if (callout.kind === 'heart') return <HeartHud callout={callout} />;
  if (callout.kind === 'meters' || callout.kind === 'meter') {
    return <MeterHud callout={callout} scene={scene} />;
  }
  return <StringHud callout={callout} scene={scene} />;
};

const EndingLockup: React.FC = () => {
  const entrance = useHudEntrance();
  return (
    <div className="ending-lockup hud-enter" style={entrance}>
      <div className="ending-brand-row">
        <Img className="ending-mark" src={staticFile('brand/altraware-mark.png')} />
        <div>
          <div className="ending-wordmark">AKILI HACK</div>
          <div className="ending-maker">BY ALTRAWARE</div>
        </div>
      </div>
      <div className="ending-cta">FUATILIA AKILI HACK</div>
    </div>
  );
};

const SceneFrame: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const duration = scene.endFrameExclusive - scene.startFrame;
  const progress = duration <= 1 ? 0 : frame / (duration - 1);
  const camera = motionValues(scene.cameraMotion, progress);
  const accent = sceneAccent(scene.shotNumber);
  const isEnding = scene.shotNumber === 20;

  return (
    <AbsoluteFill className="scene-root">
      <Img
        className="scene-art"
        src={staticFile(scene.imagePath)}
        style={{
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
        }}
      />
      <AbsoluteFill className="scene-grade" />
      <AbsoluteFill className="top-vignette" />
      <AbsoluteFill className="bottom-vignette" />
      {!isEnding && <BrandLockup shot={scene.shotNumber} />}
      <ProgressHud scene={scene} accent={accent} />
      {!isEnding ? <Hud scene={scene} /> : <EndingLockup />}
      <HighlightedCaption scene={scene} frame={frame} ending={isEnding} />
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
        durationInFrames={scene.endFrameExclusive - scene.startFrame}
        name={scene.id}
      >
        <SceneFrame scene={scene} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
