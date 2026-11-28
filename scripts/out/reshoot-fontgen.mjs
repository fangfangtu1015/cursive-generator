import { chromium } from 'playwright-core';
import sharp from 'sharp';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:4321/cursive-font-generator/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  document.getElementById('siteHeader')?.remove();
  document.documentElement.style.scrollBehavior = 'auto';
  const ws = document.querySelector('.workspace');
  window.scrollTo(0, ws.getBoundingClientRect().top + window.scrollY - 12);
});
await page.waitForTimeout(600);
const box = await page.evaluate(() => {
  const r = document.querySelector('.workspace').getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
if (Math.abs(box.y - 12) > 2) throw new Error('workspace not at 12px: ' + box.y);
const shot = await page.screenshot();
await browser.close();
const W = Math.round(box.w), H = 900;
await sharp(shot)
  .extract({ left: Math.round(box.x * 2), top: 0, width: W * 2, height: H * 2 })
  .png({ quality: 92 })
  .toFile('public/images/font-generator-rows.png');
console.log('wrote', W * 2, 'x', H * 2, 'box', box);