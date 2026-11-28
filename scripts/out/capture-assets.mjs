import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });

async function shot(path, out, name) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:4321' + path, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.preview-col{position:static !important}.site-header{position:absolute !important}' });
  const pageY = await page.evaluate(() => {
    const ws = document.querySelector('.studio-card .workspace:not([hidden])');
    return ws.getBoundingClientRect().top + scrollY;
  });
  await page.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, y - 130); }, pageY);
  await page.waitForTimeout(600);
  const box = await page.evaluate(() => {
    const c = document.querySelector('.studio-card').getBoundingClientRect();
    const ws = document.querySelector('.studio-card .workspace:not([hidden])').getBoundingClientRect();
    return { x: Math.round(c.left + 22), y: Math.round(ws.top - 18), w: Math.round(c.width - 44) };
  });
  await page.screenshot({ path: out, clip: { x: box.x, y: box.y, width: box.w, height: 820 } });
  console.log(name, JSON.stringify(box));
  await page.close();
}

await shot('/cursive-font-generator/', 'public/images/font-generator-rows.png', 'fg');
await shot('/cursive-copy-paste/', 'public/images/copy-paste-styles.png', 'cp');
await shot('/cursive-letters-generator/', 'public/images/letters-studio.png', 'letters');
await browser.close();