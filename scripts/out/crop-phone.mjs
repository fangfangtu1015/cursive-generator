import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:4321/blog/cursive-writing-practice/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.locator('.table-wrap').first().screenshot({ path: 'scripts/out/practice-table-phone.png' });
await page.locator('.hall').screenshot({ path: 'scripts/out/practice-hall-phone.png' });
await page.locator('.post-kit').screenshot({ path: 'scripts/out/practice-kit-phone.png' });
const m = await page.evaluate(() => {
  const tw = document.querySelector('.table-wrap');
  const t = tw.querySelector('table');
  return { wrap: tw.clientWidth, table: t.scrollWidth, tableW: t.getBoundingClientRect().width };
});
console.log(JSON.stringify(m));
await browser.close();
