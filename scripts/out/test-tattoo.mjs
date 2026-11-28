import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' -> ' + r.status()); });
await page.goto('http://localhost:4321/cursive-tattoo-font-generator/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

console.log('title:', await page.title());
console.log('h1:', await page.locator('h1').innerText());
console.log('studio bg:', await page.locator('[data-studio] [data-preview-canvas]').getAttribute('data-bg'));
console.log('preview color:', await page.locator('[data-studio] [data-preview-text]').evaluate((el) => getComputedStyle(el).color));
console.log('card count:', await page.locator('[data-studio] .font-card').count());
console.log('gallery head:', await page.locator('[data-studio] .gallery-head h3').innerText());
console.log('filter chips:', await page.locator('[data-studio] .filter-chip').allInnerTexts());

await page.waitForFunction(() => document.querySelector('[data-ink-gauge]')?.classList.contains('is-ready'), null, { timeout: 60000 });
const rows = await page.locator('[data-tt-row]').evaluateAll((trs) => trs.map((tr) => ({
  slug: tr.dataset.ttRow,
  em: tr.querySelector('[data-tt-em]').textContent,
  mm: tr.querySelector('[data-tt-mm]').textContent,
  bar: tr.querySelector('[data-tt-bar]').style.getPropertyValue('--w'),
})));
console.log('rows:', JSON.stringify(rows));
console.log('status:', await page.locator('[data-tt-status]').innerText());

await page.locator('[data-tt-height="40"]').click();
const mm40 = await page.locator('[data-tt-row="pacifico"] [data-tt-mm]').innerText();
console.log('pacifico at 40mm:', mm40, 'label:', await page.locator('[data-tt-height-label]').innerText());

await page.locator('[data-tt-pick="greatvibes"]').click();
await page.waitForTimeout(400);
console.log('selected font:', await page.locator('[data-studio] [data-pv-name]').innerText());
console.log('toast:', await page.locator('.toast, [data-toast]').first().innerText().catch(() => 'none'));

const sizes = async (w, h) => {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(250);
  return page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: innerWidth }));
};
console.log('1440:', await sizes(1440, 1000));
console.log('390:', await sizes(390, 900));
await page.setViewportSize({ width: 1440, height: 1000 });
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: 'scripts/out/v-tattoo-top.png' });
await page.locator('.tt-gauge').scrollIntoViewIfNeeded();
await page.screenshot({ path: 'scripts/out/v-tattoo-gauge.png' });
console.log('errors:', errors);
await browser.close();