// Drives the built page in Chrome and saves screenshots. Usage: node tools/shot.mjs <outDir> <W>x<H> <step,...> [query]
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname } from 'node:path';

const [outDir, size, steps, query = ''] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try { const body = await readFile(`docs${path}`); res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end(); }
}).listen(0);
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
try {
  const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 600)); });
  page.on('requestfailed', (r) => console.log('failed', r.url()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?debug&${query}`);
  await page.waitForSelector('body.ready');
  for (const s of steps.split(',')) {
    const cut = s.indexOf(':'), verb = s.slice(0, cut), arg = s.slice(cut + 1);
    if (verb === 'wait') await page.waitForTimeout(Number(arg));
    else if (verb === 'phase') await page.waitForFunction((p) => document.body.dataset.phase === p, arg, { timeout: 30000 });
    else if (verb === 'shown') await page.waitForSelector(`${arg}.on`, { timeout: 30000 });
    else if (verb === 'click') await page.click(arg, { force: true });
    else if (verb === 'fill') { const [sel, text] = arg.split('='); await page.fill(sel, text); }
    else if (verb === 'eval') console.log(await page.evaluate(arg));
    else if (verb === 'shot') await page.screenshot({ path: `${outDir}/${arg}.png` });
  }
} finally { await browser.close(); server.close(); }
