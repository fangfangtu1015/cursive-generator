import { chromium } from 'playwright-core';
import fs from 'node:fs';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const jobs = [
  ['/cursive-name-generator/', 'public/images/name-studio.png'],
  ['/cursive-signature-generator/', 'public/images/signature-studio.png'],
  ['/cursive-tattoo-font-generator/', 'public/images/tattoo-studio.png'],
];
for (const [path, out] of jobs) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:4321' + path, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const box = await page.evaluate(() => {
    const el = document.querySelector('[data-studio] .workspace');
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), width: Math.round(r.width), height: 820 };
  });
  await page.screenshot({ path: out, clip: box, fullPage: true });
  console.log(out, JSON.stringify(box), errors);
  await page.close();
}
await browser.close();