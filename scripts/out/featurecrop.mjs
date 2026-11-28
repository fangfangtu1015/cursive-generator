import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
for (const [w, tag] of [[390, 'phone'], [860, 'tablet']]) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:4321/blog/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.blog-feature').screenshot({ path: `scripts/out/feature-${tag}.png` });
  const m = await page.evaluate(() => {
    const card = document.querySelector('.blog-feature');
    const copy = document.querySelector('.blog-feature-copy');
    const plate = document.querySelector('.blog-feature-plate');
    const read = document.querySelector('.blog-read');
    const cs = getComputedStyle(copy);
    return { card: card.getBoundingClientRect().height, copy: copy.getBoundingClientRect().height, plate: plate.getBoundingClientRect().height, readBottom: read.getBoundingClientRect().bottom - card.getBoundingClientRect().top, pad: cs.padding, display: getComputedStyle(card).display, cols: getComputedStyle(card).gridTemplateColumns };
  });
  console.log(tag, JSON.stringify(m));
  await page.close();
}
await browser.close();
