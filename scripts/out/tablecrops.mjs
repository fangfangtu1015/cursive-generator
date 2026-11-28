import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const targets = [
  ['privacy-table', '/privacy-policy/'],
  ['contact-table', '/contact/'],
  ['practice-table', '/blog/cursive-writing-practice/'],
];
for (const [name, route] of targets) {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:4321' + route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const wraps = await page.$$('.table-wrap');
  for (let i = 0; i < wraps.length; i++) {
    await wraps[i].scrollIntoViewIfNeeded();
    await wraps[i].screenshot({ path: `scripts/out/${name}-${i}.png` });
    const info = await wraps[i].evaluate((el) => ({ cw: el.clientWidth, sw: el.scrollWidth, cols: el.querySelectorAll('thead th').length }));
    console.log(name, i, JSON.stringify(info));
  }
  await page.close();
}
await browser.close();