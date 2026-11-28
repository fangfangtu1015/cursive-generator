import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const routes = [
  '/', '/about/', '/contact/', '/privacy-policy/', '/terms-of-service/',
  '/cursive-alphabet/', '/cursive-copy-paste/', '/cursive-font-finder/', '/cursive-font-generator/',
  '/cursive-letters-generator/', '/cursive-name-generator/', '/cursive-signature-generator/',
  '/cursive-tattoo-font-generator/', '/cursive-tools/', '/cursive-worksheet/', '/font-compare/',
  '/happy-birthday-in-cursive/', '/love-in-cursive/', '/names-in-cursive/', '/signature-pad/', '/social-preview/',
  '/blog/', '/blog/best-cursive-fonts-for-tattoos/', '/blog/cursive-fonts-for-instagram-bio/',
  '/blog/cursive-vs-calligraphy/', '/blog/cursive-writing-practice/', '/blog/how-to-write-in-cursive/',
];
for (const route of routes) {
  await page.goto('http://localhost:4321' + route, { waitUntil: 'networkidle' });
  const out = await page.evaluate(() => {
    const text = document.body.innerText;
    const flags = {};
    for (const [k, re] of Object.entries({
      entities: /&[a-z][a-z0-9]+;/gi,
      braces: /\{[A-Z][A-Z0-9_]*\}/g,
      undef: /\bundefined\b/g,
      nan: /\bNaN\b/g,
      todo: /\bTODO\b|Lorem ipsum/g,
    })) {
      const m = text.match(re);
      if (m) flags[k] = [...new Set(m)].slice(0, 8);
    }
    const attrHits = [];
    for (const el of document.querySelectorAll('*')) {
      for (const a of el.attributes) {
        if (/&[a-z][a-z0-9]+;/i.test(a.value)) attrHits.push(`${el.tagName.toLowerCase()}[${a.name}]=${a.value.slice(0, 60)}`);
      }
    }
    const h1 = [...document.querySelectorAll('h1')].map((h) => h.textContent.trim());
    const h2 = [...document.querySelectorAll('h2')].map((h) => h.textContent.trim());
    const dupeH2 = h2.filter((t, i) => h2.indexOf(t) !== i);
    const emptyLinks = [...document.querySelectorAll('a')].filter((a) => !a.textContent.trim() && !a.getAttribute('aria-label')).length;
    const noAlt = [...document.querySelectorAll('img')].filter((i) => i.alt === null || i.alt === undefined).length;
    return { flags, attrHits: attrHits.slice(0, 8), h1, dupeH2, emptyLinks, noAlt };
  });
  console.log(route, JSON.stringify(out));
}
await browser.close();