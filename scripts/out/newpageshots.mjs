import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const routes = [
  ['about', '/about/'],
  ['contact', '/contact/'],
  ['privacy', '/privacy-policy/'],
  ['terms', '/terms-of-service/'],
  ['blog-index', '/blog/'],
  ['blog-practice', '/blog/cursive-writing-practice/'],
];
for (const [name, route] of routes) {
  for (const [w, h, tag] of [[1440, 950, 'desktop'], [860, 1000, 'tablet'], [390, 900, 'phone']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto('http://localhost:4321' + route, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const tables = [...document.querySelectorAll('.table-wrap')].map((el) => {
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), scroll: el.scrollWidth, right: Math.round(r.right) };
      });
      const kit = document.querySelector('.post-kit')?.getBoundingClientRect();
      return {
        overflow: de.scrollWidth - innerWidth,
        h1: document.querySelector('h1')?.textContent.trim(),
        tables,
        kit: kit ? { w: Math.round(kit.width), l: Math.round(kit.left), r: Math.round(kit.right) } : null,
      };
    });
    await page.screenshot({ path: `scripts/out/np-${name}-${tag}-top.png` });
    await page.screenshot({ path: `scripts/out/np-${name}-${tag}-full.png`, fullPage: true });
    console.log(name, tag, JSON.stringify(m));
    await page.close();
  }
}
await browser.close();