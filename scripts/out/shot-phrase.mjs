import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const route = process.argv[2];
const out = process.argv[3];
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' -> ' + r.status()); });
await page.goto('http://localhost:4321' + route, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
console.log('title:', await page.title());
console.log('h1:', await page.locator('h1').innerText());
console.log('fonts:', await page.locator('[data-studio] .font-card').count());
console.log('first font:', await page.locator('[data-studio] [data-pv-name]').innerText());
console.log('preview:', (await page.locator('[data-studio] [data-preview-text]').innerText()).slice(0, 40));
console.log('h2s:', await page.locator('.prose h2').allInnerTexts());
await page.addStyleTag({ content: '.preview-col{position:static !important}.site-header{position:absolute !important}' });
const pageY = await page.evaluate(() => {
  const ws = document.querySelector('[data-studio] .workspace:not([hidden])');
  return ws.getBoundingClientRect().top + scrollY;
});
await page.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, y - 130); }, pageY);
await page.waitForTimeout(600);
const ws = page.locator('[data-studio] .workspace:not([hidden])');
const box = await ws.boundingBox();
console.log('workspace box:', JSON.stringify(box));
if (out) {
  await page.screenshot({ path: out, clip: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: 820 } });
}
for (const [w, h] of [[1440, 1000], [860, 1000], [390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(250);
  console.log('overflow', w, await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
}
console.log('errors:', JSON.stringify(errors));
await browser.close();