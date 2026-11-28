import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
for (const [w, h, name] of [[860, 1000, '860'], [390, 844, '390']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' -> ' + r.status()); });
  await page.goto('http://localhost:4321/social-preview/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.site-header{display:none!important}' });
  const card = page.locator('[data-sp]');
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  console.log(name, 'card', JSON.stringify(await card.boundingBox()));
  console.log(name, 'tabs scroll', await page.evaluate(() => { const t = document.querySelector('.sp-tabs'); return [t.scrollWidth, t.clientWidth]; }));
  console.log(name, 'styles cols', await page.evaluate(() => getComputedStyle(document.querySelector('.sp-styles')).gridTemplateColumns));
  console.log(name, 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
  await card.screenshot({ path: `scripts/out/sp-${name}.png` });
  await page.locator('[data-sp-tab="discord"]').click();
  await page.waitForTimeout(200);
  console.log(name, 'discord visible', await page.locator('[data-sp-panel="discord"]').isVisible(), 'bio', (await page.locator('[data-sp-panel="discord"] [data-sp-bio]').innerText()).slice(0, 20));
  console.log(name, 'errors', JSON.stringify(errors));
  await page.close();
}
await browser.close();