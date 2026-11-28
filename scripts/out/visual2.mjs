import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://localhost:4321';
const OUT = 'scripts/out';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(`${BASE}/signature-pad/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

await page.screenshot({ path: `${OUT}/v-sig-1440-hero.png` });
await page.locator('.sig-card').screenshot({ path: `${OUT}/v-sig-1440-tool.png` });

async function drawArc(yShare, heightShare, x0, x1) {
  const box = await page.locator('[data-sig-canvas]').boundingBox();
  const y0 = box.y + box.height * yShare;
  await page.mouse.move(box.x + box.width * x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= 26; i++) {
    const t = i / 26;
    const x = box.x + box.width * (x0 + (x1 - x0) * t);
    const y = y0 - Math.sin(t * Math.PI * 2.2) * box.height * heightShare;
    await page.mouse.move(x, y, { steps: 2 });
  }
  await page.mouse.up();
}

await drawArc(0.64, 0.12, 0.18, 0.78);
await drawArc(0.7, 0.05, 0.22, 0.52);
await page.waitForTimeout(150);
await page.locator('.sig-card').screenshot({ path: `${OUT}/v-sig-1440-drawn.png` });

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
await page.screenshot({ path: `${OUT}/v-sig-390-top.png` });
await page.locator('.sig-card').screenshot({ path: `${OUT}/v-sig-390-tool.png` });

await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${BASE}/cursive-worksheet/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/v-ws-1440-hero.png` });
await page.locator('.ws-card').screenshot({ path: `${OUT}/v-ws-1440-tool.png` });

await page.evaluate(() => { window.print = () => {}; });
await page.click('[data-ws-print]');
await page.pdf({ path: `${OUT}/worksheet-a4.pdf`, preferCSSPageSize: true, printBackground: true });
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

await page.click('[data-ws-paper="letter"]');
await page.waitForTimeout(250);
await page.click('[data-ws-print]');
await page.pdf({ path: `${OUT}/worksheet-letter.pdf`, preferCSSPageSize: true, printBackground: true });
await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
await page.click('[data-ws-paper="a4"]');

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
await page.screenshot({ path: `${OUT}/v-ws-390-top.png` });
await page.locator('.ws-card').screenshot({ path: `${OUT}/v-ws-390-tool.png` });

await browser.close();
console.log('done');