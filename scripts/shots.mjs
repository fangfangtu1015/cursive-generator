import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
for (const [w, h, tag] of [[1440, 1000, 'desktop'], [1280, 900, 'laptop'], [860, 1000, 'tablet'], [390, 900, 'phone']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `scripts/out/home-${tag}-top.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `scripts/out/home-${tag}-foot.png` });
  const m = await page.evaluate(() => {
    const r = (el) => { const b = el?.getBoundingClientRect(); return b ? { t: Math.round(b.top + scrollY), h: Math.round(b.height), w: Math.round(b.width) } : null; };
    const head = document.querySelector('.site-head');
    const foot = document.querySelector('.site-foot');
    const nav = document.querySelector('.nav');
    return {
      header: r(head), nav: r(nav), footer: r(foot),
      navLinks: nav ? [...nav.querySelectorAll('a')].map((a) => Math.round(a.getBoundingClientRect().top)).filter((v, i, arr) => arr.indexOf(v) === i) : [],
      footCols: foot ? getComputedStyle(foot.querySelector('.foot-grid')).gridTemplateColumns.split(' ').length : 0,
      docW: document.documentElement.scrollWidth, winW: innerWidth,
    };
  });
  console.log(tag, JSON.stringify(m));
  await page.close();
}
await browser.close();
