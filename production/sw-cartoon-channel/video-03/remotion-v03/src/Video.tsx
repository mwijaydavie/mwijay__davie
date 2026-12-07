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
import timelineData from '../../remotion-scene-timeline-sw-v03.json';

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
  microAnimation: string;
  alternateImagePath?: string | null;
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
  const opacity = interpolate(frame, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const translateY = interpolate(frame, [0, 4], [12, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(frame, [0, 4], [0.96, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return { opacity, transform: `translate3d(0, ${translateY}px, 0) scale(${scale})` };
};

const motionValues = (motion: string, progress: number) => {
  const map: Record<string, [number, number, number, number, number, number]> = {
    snap_push: [1.055, 1.145, 4, -8, 2, -5],
    whip_right: [1.1, 1.1, -22, 22, 0, 0],
    whip_left: [1.1, 1.1, 22, -22, 0, 0],
    fact_punch: [1.04, 1.12, 0, -4, 0, -3],
    pulse_zoom: [1.08, 1.13, -3, 4, 2, -2],
    snap_pull: [1.13, 1.045, 0, 0, -5, 3],
    tilt_down: [1.075, 1.075, 0, 0, -10, 12],
    slow_hold: [1.06, 1.085, 0, 0, 0, 0],
    pan_left: [1.085, 1.085, 16, -16, 0, 0],
    pan_right: [1.085, 1.085, -16, 16, 0, 0],
    tilt_up: [1.07, 1.07, 0, 0, 10, -10],
    walk_bob: [1.04, 1.065, 2, -4, 1, -2],
  };
  const [scaleStart, scaleEnd, xStart, xEnd, yStart, yEnd] =
    map[motion] ?? map.slow_hold;
  const walkingBob = motion === 'walk_bob' ? Math.sin(progress * Math.PI * 4) * 2 : 0;
  return {
    scale: interpolate(progress, [0, 1], [scaleStart, scaleEnd]),
    x: interpolate(progress, [0, 1], [xStart, xEnd]),
    y: interpolate(progress, [0, 1], [yStart, yEnd]) + walkingBob,
  };
};

const HighlightedCaption: React.FC<{ scene: Scene; frame: number; ending?: boolean }> = ({ scene, frame, ending = false }) => {
  const accent = sceneAccent(scene.shotNumber);
  const lines = scene.caption.text.split('\n');
  const opacity = interpolate(frame, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const translateY = interpolate(frame, [0, 4], [12, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(frame, [0, 4], [0.97, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      className={`caption-card ${ending ? 'ending-caption' : ''}`}
      style={{
        borderLeftColor: accent,
        opacity,
        transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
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
  const chapter = shot <= 9 ? 'PAMBANO' : shot <= 15 ? 'SWALI KWAKO' : 'CHAGUA KWA HEKIMA';
  const accent = sceneAccent(shot);
  return (
    <span className="chapter-label" style={{ color: accent }}>
      {chapter}
    </span>
  );
};

const ChapterStrip: React.FC<{ shot: number }> = ({ shot }) => (
  <div className="chapter-strip">
    <span className="chapter-pip" style={{ backgroundColor: sceneAccent(shot) }} />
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
      <div className="ending-wordmark">AKILI HACK</div>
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
  const poseOpacity = !scene.alternateImagePath
    ? 0
    : scene.shotNumber === 11
      ? interpolate(frame, [18, 21, 26, 29], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : scene.shotNumber === 19
        ? interpolate(frame, [12, 19, 42, 50], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
        : 0;
  const zapOpacity = scene.microAnimation === 'electric_pulse'
    ? 0.06 + Math.max(0, Math.sin(frame * 0.34)) * 0.12
    : 0;
  const artTransform = `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`;

  return (
    <AbsoluteFill className={`scene-root micro-${scene.microAnimation}`}>
      <Img className="scene-art" src={staticFile(scene.imagePath)} style={{ transform: artTransform }} />
      {scene.alternateImagePath && poseOpacity > 0 && (
        <Img
          className="scene-art scene-art-pose"
          src={staticFile(scene.alternateImagePath)}
          style={{ opacity: poseOpacity, transform: artTransform }}
        />
      )}
      {zapOpacity > 0 && (
        <AbsoluteFill
          className="zap-pulse"
          style={{ opacity: zapOpacity }}
        />
      )}
      <AbsoluteFill className="scene-grade" />
      <AbsoluteFill className="top-vignette" />
      <AbsoluteFill className="bottom-vignette" />
      {!isEnding && <ChapterStrip shot={scene.shotNumber} />}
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
