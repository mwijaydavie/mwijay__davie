import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFile, mkdir } from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const videoRoot = path.resolve(projectRoot, '..');
const timelinePath = path.join(videoRoot, 'remotion-scene-timeline-sw-en-v01.json');
const timeline = JSON.parse(await readFile(timelinePath, 'utf8'));
const outputDir = path.join(videoRoot, 'review-v01', 'stills');
const tempRoot = path.join(os.tmpdir(), 'akili-hack-compliment-trap-v01-render');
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
  id: 'AkiliHackComplimentTrapV01',
  browserExecutable,
  chromiumOptions,
  chromeMode: 'chrome-for-testing',
  logLevel: 'info',
});
await mkdir(outputDir, { recursive: true });
const selected = [
  ['01-hook', 1],
  ['04-compliment', 4],
  ['05-error', 5],
  ['09-choice', 9],
  ['13-research', 13],
  ['14-research-result', 14],
  ['17-specific-feedback', 17],
  ['20-text-end-card', 20],
];
for (const [name, shot] of selected) {
  const scene = timeline.scenes.find((candidate) => candidate.shotNumber === shot);
  if (!scene) throw new Error(`Scene ${shot} is missing from the timeline`);
  const frame = scene.startFrame + Math.floor(scene.durationFrames * 0.62);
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
