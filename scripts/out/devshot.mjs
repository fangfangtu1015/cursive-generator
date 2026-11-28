import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://127.0.0.1:4321';

const routes = ['/', '/cursive-font-generator/', '/cursive-tools/'];
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));

for (const r of routes) {
  errs.length = 0;
  const res = await page.goto(BASE + r, { waitUntil: 'networkidle', timeout: 45000 });
  const info = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.textContent.trim().replace(/\s+/g, ' '),
    fonts: document.fonts.size,
    ready: document.fonts.status,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  console.log(r, res.status(), JSON.stringify(info), 'errs=' + errs.length, errs.slice(0, 2).join(' | '));
}

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.screenshot({ path: 'scripts/out/dev-home.png' });
await page.goto(BASE + '/cursive-font-generator/', { waitUntil: 'networkidle' });
await page.evaluate(() => window.scrollTo(0, 520));
await page.waitForTimeout(500);
await page.screenshot({ path: 'scripts/out/dev-fg.png' });
await browser.close();
console.log('done');