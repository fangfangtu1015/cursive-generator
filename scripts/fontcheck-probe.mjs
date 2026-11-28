// Proof by pixels: render a character with the target family, then with only the fallback.
// Identical bitmaps mean the target family never drew it — the browser substituted silently.
import { chromium } from 'playwright-core';
import { ALL_FONTS, supportsChar } from '../src/data/site.mjs';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const CHARS = ['a', 'é', 'ř', 'ł', 'Ğ', 'ễ', 'Д', 'Δ', 'ﬁ', 'ʰ', 'ø'];

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage();
await page.goto('http://localhost:4321/cursive-letters-generator/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);

const css = ALL_FONTS.map((f) => f.css);
const out = await page.evaluate(async ([stacks, chars]) => {
  // Subsets are fetched on demand: asking for 'Ag' only pulls the latin face, so every
  // latin-ext letter would measure as a fallback. Load with the probe string itself.
  for (const s of stacks) { try { await document.fonts.load(`48px ${s}`, chars.join('')); } catch { /* skip */ } }
  await document.fonts.ready;
  const cv = document.createElement('canvas');
  cv.width = 90; cv.height = 70;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const reset = () => { g.font = '99px monospace'; return g.font; };
  const draw = (font, ch) => {
    const before = reset();
    g.font = font;
    if (g.font === before) return `INVALID:${font}`;
    g.clearRect(0, 0, 90, 70);
    g.fillStyle = '#000';
    g.textBaseline = 'alphabetic';
    g.fillText(ch, 6, 50);
    return g.canvas.toDataURL();
  };
  return stacks.map((s) => ({
    s,
    loaded: document.fonts.check(`48px ${s}`, 'ř'),
    sanity: draw(`48px ${s}`, 'a') !== draw('48px monospace', 'a'),
    hits: chars.map((ch) => draw(`48px ${s}, monospace`, ch) === draw('48px monospace', ch)),
  }));
}, [css, CHARS]);

let mismatch = 0;
for (let i = 0; i < out.length; i++) {
  const f = ALL_FONTS[i];
  out[i].hits.forEach((fallback, j) => { if (fallback === supportsChar(f, CHARS[j])) mismatch++; });
}
console.log(`sanity ok: ${out.filter((o) => o.sanity).length}/${out.length}   invalid font strings: ${out.filter((o) => o.hits.includes(undefined)).length}`);
console.log(`cells=${out.length * CHARS.length}  pixel-vs-declared mismatches=${mismatch}`);
console.log(`\nchar   declared/28   pixel/28   check/28   verdict`);
for (const c of CHARS) {
  const px = out.filter((o) => !o.hits[CHARS.indexOf(c)]).length;
  const dc = ALL_FONTS.filter((f) => supportsChar(f, c)).length;
  const ck = c === 'ř' ? out.filter((o) => o.loaded).length : '';
  console.log(` ${c}     ${String(dc).padStart(2)}          ${String(px).padStart(2)}      ${String(ck).padStart(2)}       ${px === dc ? 'match' : 'DIFFER'}`);
}
const bad = out.filter((o) => !o.sanity).map((o) => o.s);
if (bad.length) console.log('\nfailed sanity:', bad.join(', '));

console.log('\n--- declared but not drawn ---');
for (const c of CHARS) {
  const j = CHARS.indexOf(c);
  const liars = ALL_FONTS.filter((f, i) => supportsChar(f, c) && out[i].hits[j]).map((f) => f.family);
  if (liars.length) console.log(`${c} U+${c.codePointAt(0).toString(16).toUpperCase()}: ${liars.length} font(s) — ${liars.join(', ')}`);
}
console.log('\n--- draws it ---');
for (const c of ['ř', 'Ğ', 'ʰ', 'ł', 'ễ']) {
  const j = CHARS.indexOf(c);
  console.log(`${c}: ${out.filter((o) => !o.hits[j]).map((o) => o.s.replace(/'/g, '')).join(', ') || 'nobody'}`);
}
await browser.close();
