import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = process.env.QA_BASE ?? 'http://localhost:4322';
const browser = await chromium.launch({ executablePath: EXE });

const errors = [];
for (const width of [1440, 1366, 1200, 1100, 1021, 860, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.on('pageerror', (e) => errors.push(`${width} ${e.message}`));
  await page.goto(BASE + '/blog/', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    covers: [...document.querySelectorAll('.blog-lead img, .post-card img')].filter((i) => i.complete && i.naturalWidth > 0).length,
    lead: Math.round(document.querySelector('.blog-lead').getBoundingClientRect().width),
    card: Math.round(document.querySelector('.post-card').getBoundingClientRect().width),
    navVisible: getComputedStyle(document.querySelector('.main-nav')).display,
  }));
  console.log(`blog ${width}px`, JSON.stringify(out));
  if (width === 1200) await page.screenshot({ path: 'scripts/out/blog-1200.png', fullPage: true });
  await page.close();
}

// Desktop mega menu + sticky state
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(300);
  const stuck = await page.evaluate(() => document.querySelector('#siteHeader').classList.contains('is-stuck'));
  await page.click('.nav-tools > summary');
  await page.keyboard.press('Escape');
  const closed = await page.evaluate(() => ({ open: document.querySelector('.nav-tools').open, focused: document.activeElement?.textContent?.trim().slice(0, 10) }));
  // keyboard open
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const reopened = await page.evaluate(() => document.querySelector('.nav-tools').open);
  await page.screenshot({ path: 'scripts/out/nav-sticky-open.png' });
  console.log('sticky:', stuck, 'escape:', JSON.stringify(closed), 'enter reopen:', reopened);
  await page.close();
}

// Mobile menu
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.click('#navToggle');
  await page.waitForTimeout(450);
  await page.screenshot({ path: 'scripts/out/nav-mobile-prod.png' });
  await page.click('.m-tools > summary');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'scripts/out/nav-mobile-tools-prod.png' });
  const h = await page.evaluate(() => {
    const nav = document.querySelector('#mobileNav');
    return { nav: Math.round(nav.getBoundingClientRect().height), scrollable: nav.scrollHeight > nav.clientHeight, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  console.log('mobile', JSON.stringify(h));
  await page.close();
}

console.log('page errors:', errors.length ? errors : 'none');
await browser.close();