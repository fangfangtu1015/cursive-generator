import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.xml': 'application/xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  let p = normalize(decodeURIComponent(req.url.split('?')[0]));
  let file = join('dist', p);
  try {
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(buf);
  } catch {
    try {
      const buf = await readFile(join(file, 'index.html'));
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(buf);
    } catch {
      res.writeHead(404).end('nope');
    }
  }
});
await new Promise((r) => server.listen(4555, r));

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const shots = [
  ['/cursive-font-generator/', 'fontgen-1440', 1440, ['.hall', '.console', '.table-wrap']],
  ['/cursive-copy-paste/', 'copypaste-1440', 1440, ['.hall', '.table-wrap']],
  ['/', 'home-1440', 1440, ['.site-foot', '.spec-group', '.step-grid', '.why']],
  ['/', 'home-390', 390, ['.site-foot', '.console', '.site-head']],
];
for (const [path, name, width, targets] of shots) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto('http://localhost:4555' + path, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  for (const sel of targets) {
    const el = await page.$(sel);
    if (!el) { console.log(`${name}: MISSING ${sel}`); continue; }
    await el.screenshot({ path: `scripts/out/shots/${name}-${sel.replace(/[^a-z0-9-]/gi, '')}.png` });
  }
  const toolbar = await page.evaluate(() => !!document.querySelector('astro-dev-toolbar'));
  console.log(`${name} ${width}px  devToolbar=${toolbar}  ${targets.join(' ')}`);
  await page.close();
}
await browser.close();
server.close();
