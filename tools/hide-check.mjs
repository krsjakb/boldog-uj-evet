// Simulates app switching: the page must keep one render loop and never skip the surprise.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const server = spawn('python3', ['-m', 'http.server', '8463', '--bind', '127.0.0.1', '-d', 'docs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.addInitScript(() => {
    let hidden = false; Object.defineProperty(document, 'hidden', { get: () => hidden });
    window.hide = (v) => { hidden = v; document.dispatchEvent(new Event('visibilitychange')); };
    const real = window.requestAnimationFrame.bind(window); window.asked = 0; window.requestAnimationFrame = (f) => { window.asked += 1; return real(f); };
  });
  await page.goto('http://127.0.0.1:8463/'); await page.waitForSelector('body.ready');
  const rate = () => page.evaluate(async () => { window.asked = 0; await new Promise((r) => setTimeout(r, 1000)); return window.asked; });
  console.log('frames/s before', await rate());
  await page.evaluate(() => { for (let i = 0; i < 5; i++) { window.hide(true); window.hide(false); } });
  console.log('frames/s after 5 app switches', await rate());
  await page.click('#globe', { force: true }); await page.waitForTimeout(1000); await page.evaluate(() => window.hide(true)); await page.waitForTimeout(5500);
  console.log('hidden through the scare moment: phase', await page.evaluate(() => document.body.dataset.phase), 'face shown', await page.evaluate(() => !document.querySelector('#veil').hidden));
  await page.evaluate(() => window.hide(false)); await page.waitForTimeout(400);
  console.log('after return: face shown', await page.evaluate(() => !document.querySelector('#veil').hidden));
  await page.waitForSelector('#card.on', { timeout: 15000 }); console.log('focus on', await page.evaluate(() => document.activeElement.id));
} finally { await browser.close(); server.kill(); }
