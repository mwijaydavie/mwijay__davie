import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { mkdir, stat } from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const videoRoot = path.resolve(projectRoot, '..');
const output = path.join(videoRoot, 'exports-v02', 'akili-hack-video-03-sw-v02-review-draft.mp4');

// @sparticuz/chromium bundles Chromium and its Linux runtime libraries in npm.
// Force its AL2023 runtime pack to unpack in this Debian sandbox as well.
const tempRoot = path.join(os.tmpdir(), 'akili-hack-video03-v02-render');
process.env.TMPDIR = tempRoot;
process.env.AWS_EXECUTION_ENV = 'nodejs22.x';
await mkdir(tempRoot, { recursive: true });

const { default: chromium } = await import('@sparticuz/chromium');
const browserExecutable = await chromium.executablePath();
const chromiumOptions = {
  gl: 'swangle',
  headless: true,
  enableMultiProcessOnLinux: true,
  flags: {
    'no-sandbox': true,
    'no-zygote': true,
    'disable-dev-shm-usage': true,
    'font-render-hinting': 'none',
    'allow-running-insecure-content': true,
  },
};

console.log('Bundling Remotion composition…');
const serveUrl = await bundle({
  entryPoint: path.join(projectRoot, 'src', 'index.ts'),
  publicDir: path.join(projectRoot, 'public'),
  symlinkPublicDir: true,
});

const selectionOptions = {
  serveUrl,
  id: 'AkiliHackVideo03',
  inputProps: {},
  browserExecutable,
  chromiumOptions,
  chromeMode: 'chrome-for-testing',
  logLevel: 'info',
};
const composition = await selectComposition(selectionOptions);

await mkdir(path.dirname(output), { recursive: true });
let lastReported = -1;
console.log(`Rendering ${composition.durationInFrames} frames to ${output}`);
await renderMedia({
  ...selectionOptions,
  composition,
  outputLocation: output,
  codec: 'h264',
  pixelFormat: 'yuv420p',
  colorSpace: 'bt709',
  audioCodec: 'aac',
  audioBitrate: '192k',
  sampleRate: 48000,
  crf: 19,
  x264Preset: 'medium',
  concurrency: 2,
  overwrite: true,
  enforceAudioTrack: true,
  onProgress: ({ progress, renderedFrames, renderEstimatedTime }) => {
    const percent = Math.floor(progress * 100 / 5) * 5;
    if (percent !== lastReported) {
      lastReported = percent;
      const eta = Number.isFinite(renderEstimatedTime) ? `${Math.ceil(renderEstimatedTime)}s left` : 'estimating';
      console.log(`Render ${percent}% · ${renderedFrames}/${composition.durationInFrames} frames · ${eta}`);
    }
  },
});

const file = await stat(output);
console.log(`Rendered review draft: ${output} (${file.size} bytes)`);
