import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFile, mkdir } from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const videoRoot = path.resolve(projectRoot, '..');
const timelinePath = path.join(videoRoot, 'remotion-scene-timeline-sw-en-v02.json');
const timeline = JSON.parse(await readFile(timelinePath, 'utf8'));
const outputDir = path.join(videoRoot, 'review-v02', 'stills');
const tempRoot = path.join(os.tmpdir(), 'akili-hack-compliment-trap-v02-render');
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
const serveUrl = await bundle({
  entryPoint: path.join(projectRoot, 'src', 'index.ts'),
  publicDir: path.join(projectRoot, 'public'),
  symlinkPublicDir: true,
});
const composition = await selectComposition({
  serveUrl,
  id: 'AkiliHackComplimentTrapV02',
  browserExecutable,
  chromiumOptions,
  chromeMode: 'chrome-for-testing',
  logLevel: 'info',
});
await mkdir(outputDir, { recursive: true });
const samples = [
  ['01-hook', 1, 0.38],
  ['04-compliment', 4, 0.74],
  ['05-error', 5, 0.48],
  ['09-choice', 9, 0.76],
  ['13-child-study', 13, 0.32],
  ['14-persistence', 14, 0.48],
  ['16-specific-feedback', 16, 0.36],
  ['17-chart-labels', 17, 0.76],
  ['18-coaching', 18, 0.77],
  ['20-end-card', 20, 0.84],
];
for (const [name, shot, progress] of samples) {
  const scene = timeline.scenes.find((candidate) => candidate.shotNumber === shot);
  if (!scene) throw new Error(`Scene ${shot} is missing from the timeline`);
  const frame = scene.startFrame + Math.floor(scene.durationFrames * progress);
  const output = path.join(outputDir, `${name}.jpg`);
  await renderStill({
    serveUrl,
    composition,
    frame,
    output,
    imageFormat: 'jpeg',
    jpegQuality: 92,
    scale: 1,
    browserExecutable,
    chromiumOptions,
    chromeMode: 'chrome-for-testing',
    logLevel: 'info',
    overwrite: true,
  });
  console.log(`Rendered ${name} at frame ${frame}`);
}
