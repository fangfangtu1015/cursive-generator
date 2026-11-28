import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });

for (const [name, width] of [['desktop', 1440], ['tablet', 860], ['phone', 390]]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto('http://127.0.0.1:4321/blog/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const imgs = await page.evaluate(() => [...document.querySelectorAll('.blog-lead img, .post-card img')].map((i) => ({
    src: i.getAttribute('src'), w: i.naturalWidth, h: i.naturalHeight, box: Math.round(i.getBoundingClientRect().width), ok: i.complete && i.naturalWidth > 0,
  })));
  console.log(name, `${width}px`, 'overflow:', overflow, 'images:', JSON.stringify(imgs));
  await page.screenshot({ path: `scripts/out/blog-${name}.png`, fullPage: true });
  if (name === 'desktop') await page.screenshot({ path: 'scripts/out/blog-fold.png' });
  await page.close();
}
await browser.close();