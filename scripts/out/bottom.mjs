import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const m = await page.evaluate(() => {
  const f = document.querySelector('.site-footer');
  const b = f?.getBoundingClientRect();
  const kids = [...document.querySelectorAll('body > *, main > *')].map((el) => {
    const r = el.getBoundingClientRect();
    return `${el.tagName}.${el.className || el.id}`.slice(0, 48) + ` t=${Math.round(r.top + scrollY)} h=${Math.round(r.height)}`;
  });
  return {
    docH: document.documentElement.scrollHeight,
    bodyH: document.body.scrollHeight,
    foot: b ? { t: Math.round(b.top + scrollY), h: Math.round(b.height) } : null,
    scrollY,
    kids,
  };
});
console.log(JSON.stringify(m, null, 1));
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight - innerHeight));
await page.waitForTimeout(200);
await page.screenshot({ path: 'scripts/out/bottom-check.png' });
await browser.close();