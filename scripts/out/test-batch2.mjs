import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: EXE });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });

/* ---------------- signature pad ---------------- */
await page.goto(`${BASE}/signature-pad/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

console.log('sig initial', await page.evaluate(() => ({
  canvas: [document.querySelector('[data-sig-canvas]').width, document.querySelector('[data-sig-canvas]').height],
  emptyVisible: !document.querySelector('[data-sig-empty]').classList.contains('is-hidden'),
  status: document.querySelector('[data-sig-status]').textContent,
  undoDisabled: document.querySelector('[data-sig-undo]').disabled,
  clearDisabled: document.querySelector('[data-sig-clear]').disabled,
  guides: !document.querySelector('[data-sig-guides]').hidden,
  note: document.querySelector('[data-sig-out-note]').textContent,
})));

async function draw(offset = 0) {
  const box = await page.locator('[data-sig-canvas]').boundingBox();
  const y0 = box.y + box.height * 0.62;
  await page.mouse.move(box.x + box.width * 0.18, y0);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) {
    const x = box.x + box.width * (0.18 + 0.045 * i + offset);
    const y = y0 - Math.sin((i / 14) * Math.PI) * box.height * 0.2;
    await page.mouse.move(x, y, { steps: 2 });
  }
  await page.mouse.up();
}

await draw();
console.log('after stroke 1', await page.evaluate(() => ({
  status: document.querySelector('[data-sig-status]').textContent,
  emptyHidden: document.querySelector('[data-sig-empty]').classList.contains('is-hidden'),
  undoDisabled: document.querySelector('[data-sig-undo]').disabled,
  note: document.querySelector('[data-sig-out-note]').textContent,
})));

await draw(0.18);
console.log('after stroke 2', await page.evaluate(() => document.querySelector('[data-sig-status]').textContent));

await page.click('[data-sig-undo]');
console.log('after undo', await page.evaluate(() => document.querySelector('[data-sig-status]').textContent));

await page.click('[data-sig-guide-toggle]');
console.log('guides off', await page.evaluate(() => ({
  hidden: document.querySelector('[data-sig-guides]').hidden,
  pressed: document.querySelector('[data-sig-guide-toggle]').getAttribute('aria-pressed'),
})));
await page.click('[data-sig-guide-toggle]');

await page.locator('[data-sig-width]').fill('7');
await page.locator('[data-sig-color="#A63C2B"]').click();
console.log('pen settings', await page.evaluate(() => ({
  width: document.querySelector('[data-sig-width-out]').textContent,
  color: document.querySelector('[data-sig-color-out]').textContent,
})));

await page.click('[data-sig-scale="2"]');
console.log('scale 2 note', await page.evaluate(() => document.querySelector('[data-sig-out-note]').textContent));
await page.click('[data-sig-scale="3"]');

const notePx = await page.evaluate(() => document.querySelector('[data-sig-out-note]').textContent);
const [pngDownload] = await Promise.all([page.waitForEvent('download'), page.click('[data-sig-png]')]);
const pngPath = await pngDownload.path();
const pngBuf = readFileSync(pngPath);
console.log('png download', {
  name: pngDownload.suggestedFilename(),
  bytes: pngBuf.length,
  dims: pngSize(pngBuf),
  note: notePx,
});

const [svgDownload] = await Promise.all([page.waitForEvent('download'), page.click('[data-sig-svg]')]);
const svgText = readFileSync(await svgDownload.path(), 'utf8');
console.log('svg download', {
  name: svgDownload.suggestedFilename(),
  bytes: svgText.length,
  paths: (svgText.match(/<path /g) || []).length,
  circles: (svgText.match(/<circle /g) || []).length,
  hasText: /<text/.test(svgText),
  head: svgText.slice(0, 140),
});

await page.click('[data-sig-clear]');
console.log('clear armed', await page.evaluate(() => ({
  text: document.querySelector('[data-sig-clear]').textContent,
  armed: document.querySelector('[data-sig-clear]').classList.contains('is-armed'),
})));
await page.click('[data-sig-clear]');
console.log('cleared', await page.evaluate(() => ({
  status: document.querySelector('[data-sig-status]').textContent,
  toast: document.querySelector('.toast:last-child')?.textContent,
})));
await page.click('.toast:last-child button');
console.log('restored', await page.evaluate(() => document.querySelector('[data-sig-status]').textContent));

await page.click('[data-sig-clear]');
await page.click('[data-sig-clear]');
await page.click('[data-sig-png]');
console.log('empty export toast', await page.evaluate(() => document.querySelector('.toast:last-child')?.textContent));

console.log('sig overflow 1440', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(200);
console.log('sig overflow 390', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));

/* ---------------- worksheet ---------------- */
await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${BASE}/cursive-worksheet/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(250);

const readSheet = () => page.evaluate(() => {
  const root = document.querySelector('[data-worksheet]');
  const svg = root.querySelector('.ws-sheet svg');
  const groups = [...svg.querySelectorAll('g[font-family]')];
  return {
    dims: [svg.getAttribute('width'), svg.getAttribute('height')],
    viewBox: svg.getAttribute('viewBox'),
    family: groups.map((g) => g.getAttribute('font-family')),
    guideBase: svg.querySelectorAll('line[stroke="#BFAE93"]').length,
    groups: groups.length,
    model: svg.querySelectorAll('text[fill="#211B17"]').length,
    trace: svg.querySelectorAll('text[stroke="#B9A98F"]').length,
    sizes: [...new Set(groups.map((g) => g.getAttribute('font-size')))],
    meta: root.querySelector('[data-ws-meta]').textContent,
    dimsBadge: root.querySelector('[data-ws-dims]').textContent,
    pageRule: document.getElementById('ws-page-rule').textContent,
    options: root.querySelectorAll('[data-ws-font] option').length,
    groups4: root.querySelectorAll('[data-ws-font] optgroup').length,
    words: [...svg.querySelectorAll('g[font-family] text')].map((t) => t.textContent).slice(0, 5),
  };
});

console.log('ws initial', await readSheet());

await page.fill('[data-ws-word]', 'Maya');
await page.waitForTimeout(300);
console.log('ws word', await page.evaluate(() => {
  const svg = document.querySelector('.ws-sheet svg');
  return {
    maya: [...svg.querySelectorAll('g[font-family] text')].filter((t) => t.textContent === 'Maya').length,
    meta: document.querySelector('[data-ws-meta]').textContent,
  };
}));

await page.selectOption('[data-ws-font]', 'pacifico');
await page.waitForTimeout(400);
console.log('ws font', await page.evaluate(() => ({
  family: document.querySelector('.ws-sheet svg g[font-family]').getAttribute('font-family'),
  footer: document.querySelector('.ws-sheet svg').textContent.includes('Set in Pacifico'),
  meta: document.querySelector('[data-ws-meta]').textContent,
})));

await page.click('[data-ws-example="cursive"]');
await page.selectOption('[data-ws-trace]', '1');
await page.selectOption('[data-ws-blank]', '3');
await page.waitForTimeout(400);
console.log('ws rows', await readSheet());

await page.click('[data-ws-paper="letter"]');
await page.waitForTimeout(300);
console.log('ws letter', await page.evaluate(() => ({
  dims: [document.querySelector('.ws-sheet svg').getAttribute('width'), document.querySelector('.ws-sheet svg').getAttribute('height')],
  badge: document.querySelector('[data-ws-dims]').textContent,
  rule: document.getElementById('ws-page-rule').textContent,
  pressed: document.querySelector('[data-ws-paper="letter"]').getAttribute('aria-pressed'),
})));

await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; });
await page.click('[data-ws-print]');
console.log('print', await page.evaluate(() => ({
  calls: window.__printed,
  printing: document.body.classList.contains('ws-printing'),
  portal: document.querySelector('.ws-print-portal').innerHTML.length,
})));

await page.emulateMedia({ media: 'print' });
console.log('print media', await page.evaluate(() => ({
  main: getComputedStyle(document.querySelector('main')).display,
  portal: getComputedStyle(document.querySelector('.ws-print-portal')).display,
  header: getComputedStyle(document.querySelector('header')).display,
})));
await page.emulateMedia({ media: 'screen' });
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
console.log('print cleanup', await page.evaluate(() => ({
  printing: document.body.classList.contains('ws-printing'),
  portal: document.querySelector('.ws-print-portal').innerHTML.length,
})));

console.log('ws overflow 1440', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
console.log('ws overflow 390', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));

console.log('errors', errors);
await browser.close();