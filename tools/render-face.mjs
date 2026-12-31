// Renders the raymarched face frames to WebP. Usage: node tools/render-face.mjs <outDir> [frame,...]
import { chromium } from 'playwright-core';
import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const FRAMES = [
  { open: 0.0, tilt: 0.0 },
  { open: 0.3, tilt: -0.15 },
  { open: 0.7, tilt: 0.1 },
  { open: 1.0, tilt: -0.35 },
  { open: 0.93, tilt: 0.4 },
];
const [outDir, only] = process.argv.slice(2);
const picks = only ? only.split(',').map(Number) : FRAMES.map((_, i) => i);
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto('file://' + encodeURI(fileURLToPath(new URL('./face.html', import.meta.url))));
  for (const i of picks) {
    const url = await page.evaluate((f) => window.render(f.open, f.tilt, 3.7), FRAMES[i]);
    const data = Buffer.from(url.split(',')[1], 'base64');
    await writeFile(`${outDir}/f${i}.webp`, data);
    console.log(`f${i}.webp`, Math.round(data.length / 1024), 'KB');
  }
} finally {
  await browser.close();
}
