import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' -> ' + r.status()); });
await page.goto('http://localhost:4321/social-preview/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

console.log('title:', await page.title());
console.log('h1:', await page.locator('h1').innerText());
console.log('tabs:', await page.locator('[data-sp-tab]').allInnerTexts());
console.log('style cards:', await page.locator('[data-sp-style]').count());
console.log('initial readout:', await page.locator('[data-sp-platform-label]').innerText(), '|', await page.locator('[data-sp-name]').innerText(), '|', await page.locator('[data-sp-count]').innerText(), '/', await page.locator('[data-sp-limit]').innerText(), '|', await page.locator('[data-sp-status]').innerText());
console.log('ig bio:', (await page.locator('[data-sp-bio]').first().innerText()).slice(0, 60));
console.log('visible panels:', await page.locator('[data-sp-panel]:visible').count());

await page.locator('[data-sp-tab="tiktok"]').click();
console.log('tiktok:', await page.locator('[data-sp-platform-label]').innerText(), '|', await page.locator('[data-sp-limit]').innerText(), '|', await page.locator('[data-sp-status]').innerText());
await page.locator('[data-sp-tab="tiktok"]').press('ArrowRight');
console.log('after ArrowRight:', await page.locator('[data-sp-tab][aria-selected="true"]').innerText());
await page.locator('[data-sp-tab][aria-selected="true"]').press('End');
console.log('after End:', await page.locator('[data-sp-tab][aria-selected="true"]').innerText(), '|', await page.locator('[data-sp-limit]').innerText());

await page.locator('[data-sp-tab="instagram"]').click();
await page.locator('[data-sp-input]').fill('Lettering, logos and signs for small studios, commissions open all year');
console.log('long ig:', await page.locator('[data-sp-status]').innerText(), 'class', await page.locator('[data-sp-status]').getAttribute('class'));
console.log('long tiktok count:', await page.locator('[data-sp-count-for="tiktok"]').innerText());
await page.locator('[data-sp-input]').fill('Lettering, logos & signs — commissions open.');
await page.locator('[data-sp-style="script"]').click();
console.log('script selected:', await page.locator('[data-sp-name]').innerText(), '|', await page.locator('[data-sp-tone]').innerText(), '|', await page.locator('[data-sp-style="script"]').getAttribute('aria-pressed'));
console.log('script bio:', (await page.locator('[data-sp-bio]').first().innerText()).slice(0, 50));

await page.locator('[data-sp-copy]').click();
await page.waitForTimeout(300);
const clip = await page.evaluate(() => navigator.clipboard.readText());
console.log('clipboard matches:', clip === (await page.locator('[data-sp-bio]').first().innerText()));
console.log('toast:', await page.locator('.toast').first().innerText().catch(() => 'none'));

console.log('style overflow:', await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
for (const [w, h] of [[1440, 1000], [1280, 900], [860, 1000], [390, 844]]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(250);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('overflow', w, over);
}
console.log('storage:', await page.evaluate(() => localStorage.length + '/' + sessionStorage.length));
console.log('errors:', JSON.stringify(errors));
await page.setViewportSize({ width: 1440, height: 1000 });
await page.locator('[data-sp]').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
const box = await page.locator('[data-sp]').boundingBox();
console.log('card box:', JSON.stringify(box));
await page.locator('[data-sp]').screenshot({ path: 'public/images/social-preview.png' });
await page.screenshot({ path: 'scripts/out/sp-top-1440.png' });
await page.screenshot({ path: 'scripts/out/sp-full-1440.png', fullPage: true });
await browser.close();