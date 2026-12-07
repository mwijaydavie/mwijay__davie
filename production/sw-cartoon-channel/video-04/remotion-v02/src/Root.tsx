import React from 'react';
import { Composition } from 'remotion';
import timelineData from '../../remotion-scene-timeline-sw-en-v02.json';
import { Video } from './Video';

const timeline = timelineData as {
  frameCount: number;
  fps: number;
  width: number;
  height: number;
};

export const VideoRoot: React.FC = () => (
  <Composition
    id="AkiliHackComplimentTrapV02"
    component={Video}
    durationInFrames={timeline.frameCount}
    fps={timeline.fps}
    width={timeline.width}
    height={timeline.height}
  />
);
