import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const jobs = [['/', 'home'], ['/cursive-font-generator/', 'fg']];
for (const [w, h, tag] of [[1440, 1000, 'desk'], [1280, 900, 'lap'], [860, 1000, 'tab'], [390, 900, 'phone']]) {
  for (const [path, name] of jobs) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    await page.goto('http://localhost:4321' + path, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `scripts/out/${name}-${tag}-1top.png` });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#studio')?.scrollIntoView(); });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `scripts/out/${name}-${tag}-2studio.png` });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `scripts/out/${name}-${tag}-3foot.png` });
    const m = await page.evaluate(() => {
      const r = (el) => { const b = el?.getBoundingClientRect(); return b ? { t: Math.round(b.top + scrollY), h: Math.round(b.height), w: Math.round(b.width) } : null; };
      return {
        head: r(document.querySelector('.site-header')),
        foot: r(document.querySelector('.site-footer')),
        footCols: (() => { const g = document.querySelector('.footer-grid'); return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0; })(),
        docW: document.documentElement.scrollWidth, winW: innerWidth,
      };
    });
    console.log(name, tag, JSON.stringify(m), errs.length ? 'ERR ' + errs.join('|') : '');
    await page.close();
  }
}
await browser.close();