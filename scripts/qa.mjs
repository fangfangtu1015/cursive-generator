// Loads pages headlessly, reports console errors and checks the interactive bits.
//   node scripts/qa.mjs [path ...]
import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = process.env.BASE || 'http://localhost:4321';
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ['/'];

const browser = await chromium.launch({ executablePath: EXE });
let bad = 0;
for (const p of paths) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push(`PAGEERROR ${e.message.slice(0, 200)}`));
  const res = await page.goto(BASE + p, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const imgs = [...document.images];
    imgs.forEach((img) => { img.loading = 'eager'; });
    await Promise.all(imgs.map((img) => new Promise((ok) => {
      if (img.complete && img.naturalWidth) return ok();
      img.addEventListener('load', ok, { once: true });
      img.addEventListener('error', ok, { once: true });
      setTimeout(ok, 4000);
    })));
  });
  const info = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const rows = document.querySelectorAll('[data-font-card]').length;
    const urows = document.querySelectorAll('[data-uni-card]').length;
    const glyph = q('[data-preview-text]');
    const fams = [...document.querySelectorAll('[data-font-card] .fc-sample')].map((g) => getComputedStyle(g).fontFamily.split(',')[0]);
    const distinct = new Set(fams).size;
    return {
      title: document.title,
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
      h2: [...document.querySelectorAll('h2')].map((h) => h.textContent.trim()),
      words: (document.body.innerText.match(/[\w'-]+/g) || []).length,
      rows, urows, distinct,
      counter: q('[data-char-count]')?.textContent.trim(),
      firstGlyph: glyph?.textContent,
      unicodeSample: q('[data-uni-preview]')?.textContent,
      faqCount: document.querySelectorAll('.faq-item').length,
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent)['@type']),
      imgs: [...document.querySelectorAll('img')].map((i) => ({ src: i.getAttribute('src'), alt: !!i.alt, ok: i.complete && i.naturalWidth > 0 })),
      links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')),
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
    };
  });
  const brokenImgs = info.imgs.filter((i) => !i.ok);
  const badLinks = info.links.filter((h) => {
    const path = h.split('#')[0].split('?')[0];
    if (h.startsWith('/#') || path === '/' || path.startsWith('/fonts') || path.startsWith('/images')) return false;
    return !path.endsWith('/');
  });
  const dupH = info.h2.length !== new Set(info.h2.map((x) => x.toLowerCase())).size;
  const flag = [];
  if (res.status() >= 400) flag.push(`HTTP ${res.status()}`);
  if (errs.length) flag.push(`console: ${errs.join(' | ')}`);
  if (brokenImgs.length) flag.push(`broken img: ${brokenImgs.map((i) => i.src).join(', ')}`);
  if (badLinks.length) flag.push(`no trailing slash: ${[...new Set(badLinks)].join(', ')}`);
  if (info.h1.length !== 1) flag.push(`h1 count=${info.h1.length}`);
  if (dupH) flag.push('duplicate h2 text');
  if (info.overflowX) flag.push('horizontal overflow');
  if (flag.length) bad++;
  console.log(`${p}  ${flag.length ? 'FAIL' : 'ok  '}  words=${info.words} fonts=${info.rows} unicode=${info.urows} distinct=${info.distinct} faq=${info.faqCount} ld=[${info.ld}] counter="${info.counter}" u="${info.unicodeSample?.slice(0, 24)}"`);
  if (flag.length) console.log('   ' + flag.join('\n   '));
  await page.close();
}
await browser.close();
console.log(bad ? `\n${bad} page(s) with problems` : '\nall clean');
