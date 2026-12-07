import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const videoRoot = path.resolve(projectRoot, '..');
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
const serveUrl = await bundle({
  entryPoint: path.join(projectRoot, 'src', 'index.ts'),
  publicDir: path.join(projectRoot, 'public'),
  symlinkPublicDir: true,
});
const composition = await selectComposition({
  serveUrl,
  id: 'AkiliHackVideo03',
  browserExecutable,
  chromiumOptions,
  chromeMode: 'chrome-for-testing',
  logLevel: 'info',
});
const outputDir = path.join(videoRoot, 'review-v02', 'stills');
await mkdir(outputDir, { recursive: true });
const frames = [
  ['01-hook', 12],
  ['04-fact', 190],
  ['06-turn', 330],
  ['11-blink-gesture', 575],
  ['19-walk-gesture', 1074],
  ['20-text-end-card', 1185],
];
for (const [name, frame] of frames) {
  const output = path.join(outputDir, `${name}.jpg`);
  await renderStill({
    serveUrl,
    composition,
    frame,
    output,
    imageFormat: 'jpeg',
    jpegQuality: 90,
    scale: 0.8,
    browserExecutable,
    chromiumOptions,
    chromeMode: 'chrome-for-testing',
    logLevel: 'info',
    overwrite: true,
  });
  console.log(`Rendered ${name} at frame ${frame}`);
}
