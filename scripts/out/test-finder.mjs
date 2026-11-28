import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' -> ' + r.status()); });
await page.goto('http://localhost:4321/cursive-font-finder/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

const names = async () => page.locator('.ff-face').allInnerTexts();
console.log('title:', await page.title());
console.log('h1:', await page.locator('h1').innerText());
console.log('initial:', await names());
console.log('summary:', await page.locator('[data-ff-summary]').innerText());
console.log('head:', await page.locator('[data-ff-head]').innerText());
console.log('ranking rows:', await page.locator('[data-ff-ranking] li').count());

await page.locator('label.ff-opt', { hasText: 'An invitation or card' }).click();
await page.locator('label.ff-opt', { hasText: 'A short line' }).click();
await page.waitForTimeout(80);
console.log('invitation:', await names());
console.log('head2:', await page.locator('[data-ff-head]').innerText());
console.log('summary2:', await page.locator('[data-ff-summary]').innerText());
console.log('top reasons:', await page.locator('.ff-result').first().locator('.ff-reasons li').allInnerTexts());

await page.locator('[data-ff-sample]').fill('Serenity Bloom');
await page.waitForTimeout(50);
console.log('sample lines:', await page.locator('.ff-sample-line').allInnerTexts());

await page.locator('[data-ff-reset]').click();
await page.waitForTimeout(80);
console.log('reset:', await names());
console.log('reset sample:', await page.locator('[data-ff-sample]').inputValue());

await page.locator('.ff-all summary').click();
console.log('ranking open rows:', await page.locator('[data-ff-ranking] li').count());
console.log('first ranking row:', await page.locator('[data-ff-ranking] li').first().innerText());

const sizes = async (w, h) => {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(160);
  return page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    win: window.innerWidth,
    offenders: [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 5)
      .map((el) => `${el.tagName}.${el.className}`),
  }));
};
console.log('1440:', await sizes(1440, 1000));
console.log('1280:', await sizes(1280, 900));
console.log('860:', await sizes(860, 900));
console.log('390:', await sizes(390, 844));

await page.setViewportSize({ width: 1440, height: 1000 });
await page.waitForTimeout(200);
const box = await page.locator('.ff-workspace').boundingBox();
console.log('workspace box:', box);
await page.screenshot({ path: 'scripts/out/ff-top-1440.png', clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 820) }, fullPage: true });
await page.screenshot({ path: 'scripts/out/ff-full-1440.png', fullPage: true });
console.log('errors:', errors);
await browser.close();