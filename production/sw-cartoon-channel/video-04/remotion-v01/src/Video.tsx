import React, { Fragment } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timelineData from '../../remotion-scene-timeline-sw-en-v01.json';

type Caption = { text: string; highlight: string };
type Meters = { comfort: number; effort: number; growth: number };
type Scene = {
  id: string;
  shotNumber: number;
  startFrame: number;
  endFrameExclusive: number;
  durationFrames: number;
  voiceover: string;
  caption: Caption;
  beat: string;
  workerPose: string;
  coachPose: string;
  visualCue: string;
  dialogue: string | null;
  meters: Meters;
  cameraMotion: string;
};
type Section = { id: string; label: string; startFrame: number; endFrameExclusive: number };
type Timeline = {
  fps: number;
  frameCount: number;
  width: number;
  height: number;
  audioTrack: { path: string };
  scenes: Scene[];
  sections: Section[];
  researchEvidence: {
    displayOnSceneIds: string[];
    shortLabel: string;
    citations: string;
    notWorkplaceEvidence: boolean;
  };
};

const timeline = timelineData as unknown as Timeline;
const clamp = { extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const };
const colors = {
  ink: '#10232d',
  cream: '#f7f4ed',
  paper: '#fffdf8',
  teal: '#51d0bd',
  tealDark: '#197d79',
  gold: '#f2bd66',
  coral: '#ed8267',
  blue: '#5da8cf',
  white: '#ffffff',
};

const cueCopy: Record<string, { eyebrow: string; title: string; detail: string; icon: string }> = {
  badge: {
    eyebrow: 'THE QUESTION',
    title: '“GENIUS”',
    detail: 'Could a label make a mistake feel bigger?',
    icon: 'badge',
  },
  'example-card': {
    eyebrow: 'A SHORT STORY',
    title: 'One report. One error.',
    detail: 'Juma has to decide whether to make a correction.',
    icon: 'example',
  },
  report: {
    eyebrow: 'JUMA’S REPORT',
    title: 'Ready to review',
    detail: 'One chart still needs a second look.',
    icon: 'report',
  },
  'error-stamp': {
    eyebrow: 'THE PROBLEM',
    title: 'One data error',
    detail: 'The report is not quite “perfect.”',
    icon: 'error',
  },
  'cursor-pause': {
    eyebrow: 'THE MOMENT',
    title: 'He spots the error',
    detail: 'But pauses before editing.',
    icon: 'pause',
  },
  'thought-bubble': {
    eyebrow: 'JUMA’S QUESTION',
    title: '“What if I get it wrong?”',
    detail: 'In this story, the label starts to feel like a test.',
    icon: 'thought',
  },
  'identity-label': {
    eyebrow: 'THE RISK',
    title: '“Am I still smart?”',
    detail: 'One mistake begins to feel personal.',
    icon: 'label',
  },
  'choice-cards': {
    eyebrow: 'THE CHOICE',
    title: 'Safe task or stretch task?',
    detail: 'Juma chooses the safer option in this story.',
    icon: 'choice',
  },
  'label-knot': {
    eyebrow: 'THE TRAP',
    title: 'Protecting an image',
    detail: 'Can get in the way of trying again.',
    icon: 'knot',
  },
  'balance-card': {
    eyebrow: 'A NUANCE',
    title: 'Praise isn’t bad',
    detail: 'Type, timing, and context matter.',
    icon: 'balance',
  },
  'three-points': {
    eyebrow: 'HELPFUL FEEDBACK',
    title: 'Specific · honest · useful',
    detail: 'Name a real strength, then give a next step.',
    icon: 'points',
  },
  'learning-icon': {
    eyebrow: 'EVIDENCE NOTE',
    title: 'Child-learning studies',
    detail: 'Controlled problem-solving and role-play tasks.',
    icon: 'study',
  },
  'growth-bars': {
    eyebrow: 'A RELATIVE RESULT',
    title: 'After a setback',
    detail: 'Some child studies found more persistence after process than person praise.',
    icon: 'growth',
  },
  'not-magic': {
    eyebrow: 'CONTEXT MATTERS',
    title: 'Not a magic formula',
    detail: 'People and situations differ.',
    icon: 'not-magic',
  },
  'chart-label': {
    eyebrow: 'A CLEAR NEXT STEP',
    title: 'Label the chart',
    detail: 'Point to what needs changing, not who Juma is.',
    icon: 'chart',
  },
  'tools-time-support': {
    eyebrow: 'MAKE IT DOABLE',
    title: 'Tools · time · support',
    detail: 'Feedback works best when the person can act on it.',
    icon: 'support',
  },
  'no-manipulation': {
    eyebrow: 'KEEP IT HONEST',
    title: 'Not reverse psychology',
    detail: 'Give clear feedback—don’t play a mind game.',
    icon: 'honest',
  },
};

const cameraMotion: Record<string, { zoom: [number, number]; x: [number, number]; y: [number, number]; rotate: [number, number] }> = {
  punch_in: { zoom: [1.015, 1.055], x: [0, 0], y: [0, -4], rotate: [0, 0] },
  punch_out: { zoom: [1.055, 1.02], x: [0, 0], y: [-4, 0], rotate: [0, 0] },
  slide_right: { zoom: [1.035, 1.035], x: [-12, 12], y: [0, 0], rotate: [0, 0] },
  slide_left: { zoom: [1.035, 1.035], x: [12, -12], y: [0, 0], rotate: [0, 0] },
  tilt: { zoom: [1.035, 1.045], x: [0, 0], y: [0, 0], rotate: [-0.35, 0.35] },
  rise: { zoom: [1.025, 1.04], x: [0, 0], y: [10, -8], rotate: [0, 0] },
  hold: { zoom: [1.025, 1.03], x: [0, 0], y: [0, 0], rotate: [0, 0] },
};

const cueTextForScene = (scene: Scene) => {
  if (scene.shotNumber === 4) {
    return { eyebrow: 'THE COMPLIMENT', title: '“GENIUS!”', detail: 'Warm praise—but no useful detail yet.', icon: 'bubble' };
  }
  if (scene.shotNumber === 16) {
    return { eyebrow: 'SPECIFIC PRAISE', title: '“You checked the sources well.”', detail: 'Point to a real strategy or action.', icon: 'check' };
  }
  return cueCopy[scene.visualCue] ?? {
    eyebrow: 'FEEDBACK',
    title: 'A clear next step',
    detail: 'Specific, honest, and useful.',
    icon: 'check',
  };
};

const CueIcon: React.FC<{ kind: string; accent: string }> = ({ kind, accent }) => {
  const stroke = accent;
  const common = { fill: 'none', stroke, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const icon = (() => {
    switch (kind) {
      case 'badge':
        return <><circle cx="50" cy="43" r="27" {...common} /><path d="m50 27 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill={stroke} /><path d="m37 67-7 20 20-9 20 9-7-20" {...common} /></>;
      case 'example':
        return <><rect x="14" y="20" width="48" height="40" rx="11" {...common} /><path d="m28 60-2 13 15-13" {...common} /><rect x="43" y="43" width="43" height="35" rx="10" fill="#fff" stroke={stroke} strokeWidth="4" /><path d="m62 78 9 9 2-10" fill="#fff" stroke={stroke} strokeWidth="4" /></>;
      case 'bubble':
        return <><path d="M14 22q0-9 10-9h52q10 0 10 9v35q0 9-10 9H46L29 79V66h-5q-10 0-10-9z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M34 31h25M34 44h34" {...common} /><circle cx="70" cy="75" r="9" fill="#f1bd66" /></>;
      case 'report':
        return <><path d="M27 12h34l14 14v62H27z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M61 12v17h15M36 41h28M36 51h14" {...common} /><path d="m37 76 10-12 9 7 12-16" {...common} /></>;
      case 'error':
        return <><path d="M50 11 90 83H10z" fill="#fff1e9" stroke="#e76b55" strokeWidth="5" strokeLinejoin="round" /><path d="M50 35v24" stroke="#d95f4b" strokeWidth="7" strokeLinecap="round" /><circle cx="50" cy="70" r="4" fill="#d95f4b" /></>;
      case 'pause':
        return <><path d="m29 17 47 32-23 5-8 24z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M65 69v16M79 69v16" stroke="#dd8c4e" strokeWidth="6" strokeLinecap="round" /></>;
      case 'thought':
        return <><path d="M24 31c0-11 10-19 22-17 6-12 26-9 28 5 17-1 22 24 6 30H33c-12 0-18-8-9-18z" fill="#fff" stroke={stroke} strokeWidth="4" /><circle cx="32" cy="68" r="6" fill={stroke} /><circle cx="21" cy="84" r="4" fill={stroke} /><path d="m50 31 5 8 9 1-7 6 2 9-9-5-8 5 2-9-7-6 9-1z" fill={stroke} /></>;
      case 'label':
        return <><path d="M15 27h54l16 16-39 39-31-31z" fill="#fff7df" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><circle cx="29" cy="41" r="4" fill={stroke} /><path d="M48 42h22M45 54h15" {...common} /><path d="M25 77 76 19" stroke="#e47a63" strokeWidth="6" strokeLinecap="round" /></>;
      case 'choice':
        return <><rect x="11" y="24" width="34" height="51" rx="7" fill="#f6eee0" stroke={stroke} strokeWidth="4" /><rect x="55" y="24" width="34" height="51" rx="7" fill="#e4f7f1" stroke={stroke} strokeWidth="4" /><path d="M18 42h20M18 51h14M62 42h20M62 51h14" {...common} /><path d="M45 85h20m-7-8 8 8-8 8" {...common} /></>;
      case 'knot':
        return <><path d="M18 26h48l16 16-37 37-28-28z" fill="#fff7df" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M32 38c7-7 19 2 11 10s3 16 11 8 20 1 12 9" {...common} /><path d="M22 78 78 20" stroke="#df735d" strokeWidth="5" strokeLinecap="round" /></>;
      case 'balance':
        return <><path d="M50 20v54M30 80h40M26 28h48M50 20l-6 8h12z" {...common} /><path d="m27 29-14 25h28zM73 29 59 54h28z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /></>;
      case 'points':
        return <><circle cx="25" cy="27" r="13" fill={stroke} /><circle cx="25" cy="50" r="13" fill="#ebaa59" /><circle cx="25" cy="73" r="13" fill="#54b8a9" /><path d="M23 27h4M23 50h4M23 73h4M48 27h31M48 50h31M48 73h31" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>;
      case 'study':
        return <><path d="M50 25c-13-10-28-10-39-6v51c12-4 26-4 39 6 13-10 27-10 39-6V19c-12-4-27-4-39 6z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M50 26v50M22 35h18M62 35h17M62 45h17" {...common} /><circle cx="33" cy="64" r="7" fill="#f0b75e" /><circle cx="70" cy="64" r="7" fill="#ea866e" /></>;
      case 'growth':
        return <><path d="M17 78h68M22 66h15V50H22zM44 66h15V37H44zM66 66h15V24H66z" fill="#dff4ef" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="m22 39 18-12 13 5 26-21m-10 0h10v10" {...common} /></>;
      case 'not-magic':
        return <><path d="m31 15 10 19 20 2-15 13 4 21-19-11-19 11 5-21L11 36l20-2z" fill="#fff2d6" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M23 80 78 19" stroke="#e47a63" strokeWidth="6" strokeLinecap="round" /><circle cx="76" cy="77" r="10" fill="#e1f5ef" stroke={stroke} strokeWidth="4" /></>;
      case 'chart':
        return <><path d="M17 16v68h68M27 68l17-18 15 9 24-30" {...common} /><path d="M70 29h13v13" {...common} /><circle cx="44" cy="50" r="4" fill={stroke} /><circle cx="59" cy="59" r="4" fill={stroke} /></>;
      case 'support':
        return <><circle cx="27" cy="29" r="15" fill="#fff1d7" stroke={stroke} strokeWidth="4" /><path d="M27 20v10l7 4M61 25h24v20H70l-9 9z" fill="#fff" stroke={stroke} strokeWidth="4" strokeLinejoin="round" /><path d="M17 70h28M24 62v16M38 62v16M62 70h23" {...common} /></>;
      case 'honest':
        return <><path d="M16 40c15-17 53-17 68 0-15 17-53 17-68 0z" fill="#fff" stroke={stroke} strokeWidth="4" /><circle cx="50" cy="40" r="9" fill={stroke} /><path d="M22 80 78 18" stroke="#e47a63" strokeWidth="6" strokeLinecap="round" /><path d="M23 72h24" stroke={stroke} strokeWidth="4" strokeLinecap="round" /></>;
      default:
        return <><circle cx="50" cy="50" r="34" fill="#e6f6f1" stroke={stroke} strokeWidth="4" /><path d="m31 51 13 13 26-29" {...common} /></>;
    }
  })();
  return <svg className="cue-icon" viewBox="0 0 100 100" aria-hidden="true">{icon}</svg>;
};

const PoseMap: Record<string, { left: number; right: number; lean: number; head: number; face: string }> = {
  neutral: { left: -3, right: 3, lean: 0, head: 0, face: 'neutral' },
  wonder: { left: -30, right: 33, lean: -2, head: -5, face: 'curious' },
  talk: { left: -28, right: 45, lean: 0, head: 0, face: 'smile' },
  praise: { left: -18, right: 32, lean: -1, head: -2, face: 'smile' },
  support: { left: -42, right: 40, lean: 0, head: -1, face: 'smile' },
  work: { left: -10, right: 18, lean: 1, head: -2, face: 'focused' },
  notice: { left: -20, right: 29, lean: -1, head: -4, face: 'curious' },
  hesitate: { left: 9, right: -10, lean: 4, head: 5, face: 'uncertain' },
  think: { left: 18, right: -32, lean: 1, head: -5, face: 'thoughtful' },
  worry: { left: 25, right: -22, lean: 5, head: 7, face: 'worried' },
  avoid: { left: 20, right: -20, lean: 4, head: 3, face: 'unsure' },
  pause: { left: 4, right: -4, lean: 0, head: 0, face: 'neutral' },
  open: { left: -45, right: 48, lean: 0, head: 0, face: 'smile' },
  explain: { left: -35, right: 28, lean: 0, head: -2, face: 'focused' },
  listen: { left: 7, right: -24, lean: -1, head: 4, face: 'thoughtful' },
  retry: { left: -47, right: 42, lean: -1, head: -3, face: 'smile' },
  encourage: { left: -50, right: 44, lean: 0, head: -2, face: 'smile' },
  coach: { left: -35, right: 34, lean: 0, head: -1, face: 'smile' },
  point: { left: -45, right: 10, lean: 1, head: -3, face: 'focused' },
  offer: { left: -38, right: 45, lean: -1, head: 0, face: 'smile' },
  direct: { left: -34, right: 23, lean: 0, head: 0, face: 'focused' },
  confident: { left: -38, right: 42, lean: -1, head: -2, face: 'smile' },
  warm: { left: -25, right: 35, lean: -1, head: -4, face: 'smile' },
  curious: { left: -15, right: 29, lean: -2, head: -5, face: 'curious' },
  proud: { left: -26, right: 35, lean: -1, head: -2, face: 'smile' },
  surprised: { left: 17, right: -17, lean: 0, head: 2, face: 'surprised' },
  unsure: { left: 15, right: -14, lean: 4, head: 5, face: 'uncertain' },
  concerned: { left: 22, right: -22, lean: 3, head: 4, face: 'worried' },
  serious: { left: 8, right: -12, lean: 0, head: 1, face: 'focused' },
  specific: { left: -30, right: 30, lean: 0, head: -2, face: 'smile' },
  calm: { left: -16, right: 25, lean: 0, head: 0, face: 'smile' },
};

const faceMouth: Record<string, string> = {
  smile: 'M86 137 Q104 157 123 137',
  curious: 'M91 143 Q104 140 117 143',
  focused: 'M91 144 Q104 149 117 144',
  uncertain: 'M88 148 Q104 137 121 148',
  thoughtful: 'M91 146 Q104 139 118 145',
  worried: 'M88 151 Q104 137 121 151',
  surprised: 'M96 138 Q104 130 112 138 Q111 151 104 152 Q97 151 96 138',
  neutral: 'M91 144 Q104 147 117 144',
};

const Character: React.FC<{
  x: number;
  y: number;
  pose: string;
  shirt: string;
  skin: string;
  hair: string;
  globalFrame: number;
  blinkOffset: number;
}> = ({ x, y, pose, shirt, skin, hair, globalFrame, blinkOffset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const target = PoseMap[pose] ?? PoseMap.neutral;
  const settle = spring({ frame, fps, config: { damping: 17, stiffness: 125, mass: 0.55 } });
  const leftWave = Math.sin((globalFrame + blinkOffset) / 9) * 1.1;
  const rightWave = Math.sin((globalFrame + blinkOffset + 22) / 10) * 1.2;
  const leftAngle = interpolate(settle, [0, 1], [0, target.left]) + leftWave;
  const rightAngle = interpolate(settle, [0, 1], [0, target.right]) + rightWave;
  const blink = (globalFrame + blinkOffset) % 101 < 4;
  const eyeRy = blink ? 1.7 : 7;
  const face = target.face;
  const headBob = Math.sin((globalFrame + blinkOffset) / 18) * 1.1;

  return (
    <g transform={`translate(${x} ${y + headBob})`}>
      <ellipse cx="103" cy="362" rx="59" ry="10" fill="rgba(14,30,38,.17)" />
      <g transform={`rotate(${interpolate(settle, [0, 1], [0, target.lean])} 103 285)`}>
        <path d="M70 321 62 382h28l15-48 16 48h28l-9-61z" fill="#244b58" />
        <path d="M57 368h36v14H55q-8-5 2-14zM116 368h36q9 7 1 14h-38z" fill="#183843" />
        <path d="M50 180Q103 152 156 180l13 166q-66 28-132 0z" fill={shirt} />
        <path d="M81 170h45l-8 28h-28z" fill="#f5f2e9" opacity=".88" />
        <path d="M103 198v131" stroke="rgba(255,255,255,.22)" strokeWidth="3" />
        <circle cx="103" cy="236" r="4" fill="rgba(255,255,255,.55)" />
        <circle cx="103" cy="260" r="4" fill="rgba(255,255,255,.55)" />

        <g transform={`rotate(${leftAngle} 51 186)`}>
          <path d="M51 186C28 205 23 234 31 265" fill="none" stroke={shirt} strokeWidth="25" strokeLinecap="round" />
          <path d="M31 253q-8 8-5 18 4 11 17 8l2-16z" fill={skin} />
          <path d="M28 266q8 7 15 3" fill="none" stroke="rgba(77,42,35,.38)" strokeWidth="2" strokeLinecap="round" />
        </g>
        <g transform={`rotate(${rightAngle} 155 186)`}>
          <path d="M155 186C178 205 183 234 175 265" fill="none" stroke={shirt} strokeWidth="25" strokeLinecap="round" />
          <path d="M175 253q8 8 5 18-4 11-17 8l-2-16z" fill={skin} />
          <path d="M178 266q-8 7-15 3" fill="none" stroke="rgba(77,42,35,.38)" strokeWidth="2" strokeLinecap="round" />
        </g>

        <g transform={`rotate(${target.head} 103 96)`}>
          <path d="M53 83q-9-37 18-54 34-21 66 1 27 18 15 60l-12-18q-29-2-52-18-11 19-35 29z" fill={hair} />
          <ellipse cx="103" cy="98" rx="47" ry="59" fill={skin} />
          <path d="M56 79q9-41 47-44 39-3 51 34-18-1-30-11-20 2-34-11-13 20-34 32z" fill={hair} />
          <ellipse cx="57" cy="103" rx="8" ry="12" fill={skin} />
          <ellipse cx="149" cy="103" rx="8" ry="12" fill={skin} />
          <path d={face === 'worried' || face === 'uncertain' ? 'M75 82q10-8 20-2M112 80q11-6 21 2' : 'M76 83q10-4 19 0M112 83q10-4 19 0'} fill="none" stroke={hair} strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="86" cy="101" rx="7" ry={eyeRy} fill="#fffdf7" />
          <ellipse cx="121" cy="101" rx="7" ry={eyeRy} fill="#fffdf7" />
          {!blink && <><circle cx="88" cy="102" r="3.3" fill="#17272d" /><circle cx="123" cy="102" r="3.3" fill="#17272d" /></>}
          <path d="M103 105q-5 16 2 18" fill="none" stroke="rgba(85,48,39,.55)" strokeWidth="2.7" strokeLinecap="round" />
          <path d={faceMouth[face] ?? faceMouth.neutral} fill="none" stroke="#7a443b" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M65 121q9 5 16 1M126 122q8 4 15-1" fill="none" stroke="rgba(231,139,120,.5)" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>

    </g>
  );
};

const OfficeIllustration: React.FC<{ scene: Scene; globalFrame: number }> = ({ scene, globalFrame }) => {
  const gradientId = `wall-${scene.shotNumber}`;
  const glassId = `glass-${scene.shotNumber}`;
  return (
    <svg className="office-art" viewBox="0 0 720 860" preserveAspectRatio="xMidYMin slice" role="img" aria-label="Juma and his coach in a flat-vector office scene">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f5eddd" />
          <stop offset=".55" stopColor="#dcefe9" />
          <stop offset="1" stopColor="#c6e4e1" />
        </linearGradient>
        <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b6deeb" />
          <stop offset="1" stopColor="#e8f5ed" />
        </linearGradient>
        <linearGradient id={`desk-${scene.shotNumber}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b77c57" />
          <stop offset="1" stopColor="#7e5747" />
        </linearGradient>
      </defs>
      <rect width="720" height="860" fill={`url(#${gradientId})`} />
      <circle cx="620" cy="112" r="108" fill="#f8cc79" opacity=".17" />
      <circle cx="30" cy="330" r="95" fill="#6bb9a8" opacity=".09" />
      <path d="M0 580q184-35 360 0t360 0v280H0z" fill="#dce5d8" opacity=".5" />

      {/* Window and soft office details */}
      <rect x="49" y="75" width="179" height="234" rx="20" fill="#f7f8f0" stroke="#ffffff" strokeWidth="9" />
      <rect x="58" y="84" width="161" height="216" rx="13" fill={`url(#${glassId})`} />
      <path d="M58 220q45-35 82-6t79-10v96H58z" fill="#90c7a4" opacity=".73" />
      <path d="M139 84v216M58 192h161" stroke="#faf8f0" strokeWidth="8" />
      <path d="M51 315h174" stroke="#b28162" strokeWidth="11" strokeLinecap="round" />
      <rect x="503" y="93" width="150" height="122" rx="14" fill="#c6a17c" opacity=".42" />
      <rect x="515" y="105" width="127" height="98" rx="9" fill="#f8f3e7" />
      <path d="M529 130h57M529 144h92M529 158h77" stroke="#d8cbb7" strokeWidth="5" strokeLinecap="round" />
      <circle cx="607" cy="172" r="10" fill="#55b49e" />
      <path d="M470 253h190M489 253v35M641 253v35" stroke="#8c6b55" strokeWidth="9" strokeLinecap="round" />
      <rect x="489" y="284" width="152" height="12" rx="6" fill="#a98263" />
      <path d="M484 119v64M628 119v64" stroke="#e87961" strokeWidth="4" strokeLinecap="round" opacity=".8" />

      {/* A plant and low shelf */}
      <path d="M46 613h74v39H46z" fill="#b77c57" />
      <path d="M56 613q-10-46 12-77 5 30 17 42 4-49 30-68-5 41 3 64 20-32 36-37-6 49-32 76z" fill="#3e8e70" />
      <path d="M74 613q5-35 26-54M82 612q-7-33-4-58M108 612q14-28 34-38" stroke="#79b184" strokeWidth="5" strokeLinecap="round" />
      <rect x="565" y="524" width="101" height="107" rx="9" fill="#bc8e6b" />
      <path d="M576 553h78M576 588h78" stroke="#e1c29b" strokeWidth="6" />
      <rect x="579" y="532" width="18" height="18" rx="3" fill="#d8e7d8" />
      <rect x="601" y="532" width="18" height="18" rx="3" fill="#efc56e" />
      <rect x="623" y="532" width="18" height="18" rx="3" fill="#e9886c" />

      {/* Characters */}
      <Character x={110} y={340} pose={scene.workerPose} shirt="#318da7" skin="#8a5745" hair="#2c2326" globalFrame={globalFrame} blinkOffset={8} />
      <Character x={412} y={340} pose={scene.coachPose} shirt="#d47d63" skin="#9b6249" hair="#342820" globalFrame={globalFrame} blinkOffset={41} />

      {/* Desk foreground and the report that anchors the story */}
      <rect x="42" y="699" width="636" height="18" rx="9" fill="#d59a67" />
      <rect x="52" y="713" width="616" height="88" rx="8" fill={`url(#desk-${scene.shotNumber})`} />
      <path d="M112 796v35M610 796v35" stroke="#69493d" strokeWidth="15" strokeLinecap="round" />
      <path d="M282 697q-3-39 11-60h64q15 21 11 60z" fill="#fbfaf4" stroke="#d6d1c6" strokeWidth="3" />
      <path d="M301 651h48M301 663h38M301 675h31" stroke="#b8c2ba" strokeWidth="4" strokeLinecap="round" />
      <path d="M308 690h13l8-11 8 11h13" fill="none" stroke="#429d8c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {scene.shotNumber >= 5 && scene.shotNumber <= 10 && (
        <g>
          <circle cx="359" cy="681" r="15" fill="#ffe4d7" stroke="#db694f" strokeWidth="3" />
          <path d="M359 673v10M359 688v1" stroke="#c65743" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
      <rect x="469" y="673" width="65" height="25" rx="9" fill="#e8e5dc" />
      <path d="M484 680h35" stroke="#b8b2a7" strokeWidth="4" strokeLinecap="round" />
      <circle cx="543" cy="686" r="9" fill="#4d817a" />
    </svg>
  );
};

const MeterPanel: React.FC<{ scene: Scene; previous: Meters; frame: number }> = ({ scene, previous, frame }) => {
  const values = [
    { label: 'COMFORT', value: scene.meters.comfort, from: previous.comfort, color: '#e7a660' },
    { label: 'EFFORT', value: scene.meters.effort, from: previous.effort, color: '#4aa99e' },
    { label: 'GROWTH', value: scene.meters.growth, from: previous.growth, color: '#5c9fc4' },
  ];
  const progress = interpolate(frame, [0, 14], [0, 1], clamp);
  return (
    <div className="meter-panel" aria-label="Illustrative comfort, effort and growth meter">
      {values.map(({ label, value, from, color }) => {
        const shown = interpolate(progress, [0, 1], [from, value], clamp);
        return (
          <div className="meter-item" key={label}>
            <div className="meter-label-row"><span>{label}</span><span>{Math.round(shown * 100)}%</span></div>
            <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.round(shown * 100)}%`, backgroundColor: color }} /></div>
          </div>
        );
      })}
      <div className="meter-footnote">VISUAL METAPHOR · NOT MEASURED DATA</div>
    </div>
  );
};

const highlightLine = (line: string, phrase: string) => {
  const index = line.toLocaleLowerCase().indexOf(phrase.toLocaleLowerCase());
  if (index < 0 || phrase.length === 0) return line;
  return (
    <>
      {line.slice(0, index)}
      <strong>{line.slice(index, index + phrase.length)}</strong>
      {line.slice(index + phrase.length)}
    </>
  );
};

const SceneFrame: React.FC<{ scene: Scene; previous: Meters }> = ({ scene, previous }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = interpolate(frame, [0, Math.max(1, scene.durationFrames - 1)], [0, 1], clamp);
  const appear = spring({ frame, fps, config: { damping: 18, stiffness: 150, mass: 0.5 } });
  const camera = cameraMotion[scene.cameraMotion] ?? cameraMotion.hold;
  const zoom = interpolate(progress, [0, 1], camera.zoom, clamp);
  const x = interpolate(progress, [0, 1], camera.x, clamp);
  const y = interpolate(progress, [0, 1], camera.y, clamp);
  const rotate = interpolate(progress, [0, 1], camera.rotate, clamp);
  const accent = scene.shotNumber >= 16 ? colors.teal : scene.shotNumber >= 11 ? colors.gold : colors.blue;
  const cue = cueTextForScene(scene);
  const globalFrame = scene.startFrame + frame;
  const section = timeline.sections.find((item) => globalFrame >= item.startFrame && globalFrame < item.endFrameExclusive) ?? timeline.sections[0];
  const phase = timeline.sections.findIndex((item) => item.id === section.id);
  const captionLines = scene.caption.text.split('\n');
  const evidenceVisible = timeline.researchEvidence.displayOnSceneIds.includes(scene.id);

  if (scene.visualCue === 'end-card') {
    const titleIn = spring({ frame, fps, config: { damping: 16, stiffness: 110, mass: 0.6 } });
    const glow = 0.28 + 0.08 * Math.sin(frame / 12);
    return (
      <AbsoluteFill className="end-card">
        <div className="end-orbit end-orbit-one" style={{ opacity: glow }} />
        <div className="end-orbit end-orbit-two" style={{ opacity: glow * 0.65 }} />
        <div className="end-brand" style={{ opacity: titleIn, transform: `translateY(${interpolate(titleIn, [0, 1], [18, 0])}px) scale(${interpolate(titleIn, [0, 1], [0.94, 1])})` }}>
          <span>AKILI HACK</span>
          <i />
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill className={`scene-root beat-${scene.beat}`}>
      <div className="scene-backdrop" />
      <div className="stage-camera" style={{ transform: `translate3d(${x}px, ${y}px, 0) scale(${zoom}) rotate(${rotate}deg)` }}>
        <OfficeIllustration scene={scene} globalFrame={globalFrame} />
      </div>

      <div className="top-chrome">
        <div className="top-brand"><span className="brand-word">AKILI HACK</span><span className="brand-slash">/</span><span className="brand-topic">FEEDBACK LAB</span></div>
        <div className="scene-count">{String(scene.shotNumber).padStart(2, '0')}<span> / 20</span></div>
        <div className="phase-track">
          {timeline.sections.map((item, index) => <span key={item.id} className={index === phase ? 'phase-active' : index < phase ? 'phase-done' : ''} style={{ '--phase-accent': accent } as React.CSSProperties} />)}
        </div>
      </div>

      <div className="cue-card" style={{ opacity: appear, transform: `translateY(${interpolate(appear, [0, 1], [14, 0])}px)` }}>
        <div className="cue-icon-wrap" style={{ backgroundColor: `${accent}24` }}>
          <CueIcon kind={cue.icon} accent={accent} />
        </div>
        <div className="cue-copy">
          <div className="cue-eyebrow" style={{ color: accent }}>{cue.eyebrow}</div>
          <div className="cue-title">{cue.title}</div>
          <div className="cue-detail">{cue.detail}</div>
          {scene.dialogue && <div className="dialogue-pill"><span className="dialogue-mark">“</span>{scene.dialogue}<span className="dialogue-mark">”</span></div>}
          {evidenceVisible && (
            <div className="source-chip">
              <span className="source-dot" />
              <span>{timeline.researchEvidence.shortLabel}</span>
              <b>{timeline.researchEvidence.citations}</b>
            </div>
          )}
        </div>
      </div>

      <MeterPanel scene={scene} previous={previous} frame={frame} />

      <div className={`caption-card caption-lines-${Math.min(captionLines.length, 3)}`} style={{ opacity: appear, transform: `translateY(${interpolate(appear, [0, 1], [18, 0])}px)` }}>
        <div className="caption-topline">
          <span className="caption-beat" style={{ color: accent }}>{section.label}</span>
          <span className="caption-number">{String(scene.shotNumber).padStart(2, '0')}</span>
        </div>
        <div className="caption-copy">
          {captionLines.map((line, index) => <div className="caption-line" key={`${scene.id}-${index}`}>{highlightLine(line, scene.caption.highlight)}</div>)}
        </div>
      </div>
      <div className="bottom-progress"><div style={{ width: `${((scene.shotNumber - 1 + progress) / timeline.scenes.length) * 100}%`, backgroundColor: accent }} /></div>
    </AbsoluteFill>
  );
};

export const Video: React.FC = () => (
  <AbsoluteFill className="video-root">
    <Audio src={staticFile(timeline.audioTrack.path)} />
    {timeline.scenes.map((scene, index) => (
      <Sequence key={scene.id} from={scene.startFrame} durationInFrames={scene.durationFrames} premountFor={4}>
        <SceneFrame scene={scene} previous={index > 0 ? timeline.scenes[index - 1].meters : { comfort: 0.56, effort: 0.3, growth: 0.25 }} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
