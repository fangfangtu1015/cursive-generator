import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const routes = [
  ['blog-index', '/blog/'],
  ['blog-practice', '/blog/cursive-writing-practice/'],
];
for (const [name, route] of routes) {
  for (const [w, h, tag] of [[1440, 1000, 'desktop'], [1280, 900, 'laptop'], [860, 1000, 'tablet'], [390, 900, 'phone']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto('http://localhost:4321' + route, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const overflow = de.scrollWidth - innerWidth;
      const kicks = [...document.querySelectorAll('.post-kit, .toc, .hall, .table-wrap, .blog-feature, .blog-grid, .sources')].map((el) => {
        const r = el.getBoundingClientRect();
        return { c: el.className, w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right) };
      });
      return { overflow, kicks };
    });
    await page.screenshot({ path: `scripts/out/${name}-${tag}.png`, fullPage: true });
    console.log(name, tag, JSON.stringify(m));
    await page.close();
  }
}
await browser.close();
