import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
for (const [p, name] of [['/cursive-copy-paste/', 'cp'], ['/cursive-letters-generator/', 'letters']]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:4321' + p, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#studio, .studio-card')?.scrollIntoView(); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `scripts/out/${name}-studio1.png` });
  await page.evaluate(() => window.scrollBy(0, 900));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `scripts/out/${name}-studio2.png` });
  await page.close();
}
await browser.close();