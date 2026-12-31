// Measures frame rate under CPU throttling and the real loudness of the sound. Usage: node tools/check.mjs perf|audio
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const mode = process.argv[2], port = mode === 'perf' ? 8461 : 8462;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  if (mode === 'audio') await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.levels = [];
    window.AudioContext = class extends Real {
      constructor() { super(); const an = super.createAnalyser(), out = super.destination; an.fftSize = 2048; an.connect(out); Object.defineProperty(this, 'destination', { value: an });
        const b = new Float32Array(2048); setInterval(() => { an.getFloatTimeDomainData(b); let p = 0, s = 0; for (const v of b) { p = Math.max(p, Math.abs(v)); s += v * v; } window.levels.push([document.body.dataset.phase, p, Math.sqrt(s / 2048)]); }, 40); }
    };
  });
  const t0 = Date.now();
  if (mode === 'perf') await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 5 });
  await page.goto(`http://127.0.0.1:${port}/?debug`); await page.waitForSelector('body.ready');
  if (mode === 'perf') {
    console.log('ready after ms (5x slower CPU):', Date.now() - t0);
    const fps = () => page.evaluate(() => new Promise((r) => { let n = 0, worst = 0, last = performance.now(); const s = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; t - s > 3000 ? r(`${(n / 3).toFixed(0)} fps, worst frame ${worst.toFixed(0)} ms`) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    await page.waitForTimeout(500); console.log('intro', await fps());
    await page.click('#star', { force: true }); await page.waitForTimeout(5600); console.log('fireworks', await fps(), JSON.stringify(await page.evaluate(() => window.card.scene.info())));
  } else {
    await page.click('#globe', { force: true }); await page.waitForFunction(() => document.body.dataset.phase === 'finale', null, { timeout: 20000 }); await page.waitForTimeout(1500);
    const all = await page.evaluate(() => window.levels);
    for (const p of ['peer', 'scare', 'finale']) { const l = all.filter((x) => x[0] === p); console.log(p, 'peak', Math.max(...l.map((x) => x[1])).toFixed(2), 'rms', (l.reduce((a, x) => a + x[2], 0) / l.length).toFixed(3), 'max rms', Math.max(...l.map((x) => x[2])).toFixed(2)); }
  }
} finally { await browser.close(); server.kill(); }
