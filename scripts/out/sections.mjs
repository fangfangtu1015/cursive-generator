import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
const secs = await page.evaluate(() => [...document.querySelectorAll('main > section')].map((s) => Math.round(s.getBoundingClientRect().top + scrollY)));
let i = 0;
for (const top of secs) {
  await page.evaluate((y) => window.scrollTo(0, y), top);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `scripts/out/sec-${String(i).padStart(2, '0')}.png` });
  i++;
}
console.log(secs.join(','));
await browser.close();