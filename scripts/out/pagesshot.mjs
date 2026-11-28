import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://localhost:4322';
const browser = await chromium.launch({ executablePath: EXE });
for (const [name, route] of [['article', '/blog/how-to-write-in-cursive/'], ['privacy', '/privacy-policy/']]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `scripts/out/check-${name}.png` });
  const h = await page.evaluate(() => {
    const header = document.querySelector('#siteHeader');
    const brand = getComputedStyle(document.querySelector('.brand-name')).color;
    return { headerBg: getComputedStyle(header).backgroundColor, brandColor: brand, toolsColor: getComputedStyle(document.querySelector('.nav-tools > summary')).color, isStuck: header.classList.contains('is-stuck') };
  });
  console.log(name, JSON.stringify(h));
  await page.close();
}
await browser.close();