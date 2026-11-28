import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://127.0.0.1:4321';

const posts = [
  { slug: 'how-to-write-in-cursive', guide: '01', cat: 'Handwriting', title: 'How to Write in Cursive', sample: 'A running hand.', font: 'Cedarville Cursive', file: 'cedarvillecursive-normal-400-latin.woff2', size: 126, read: '14 min read' },
  { slug: 'cursive-vs-calligraphy', guide: '02', cat: 'Terminology', title: 'Cursive vs Calligraphy vs Script', sample: 'Three words.', font: 'Pinyon Script', file: 'pinyonscript-normal-400-latin.woff2', size: 184, read: '11 min read' },
  { slug: 'best-cursive-fonts-for-tattoos', guide: '03', cat: 'Lettering', title: 'Best Cursive Fonts for Tattoos', sample: 'Stay wild.', font: 'Great Vibes', file: 'greatvibes-normal-400-latin.woff2', size: 225, read: '13 min read' },
  { slug: 'cursive-fonts-for-instagram-bio', guide: '04', cat: 'Social', title: 'Cursive Fonts for an Instagram Bio', sample: 'A bio is text.', font: 'Kaushan Script', file: 'kaushanscript-normal-400-latin.woff2', size: 162, read: '12 min read' },
  { slug: 'cursive-writing-practice', guide: '05', cat: 'Practice', title: 'Cursive Writing Practice', sample: 'Week one.', font: 'Dancing Script', file: 'dancingscript-normal-400-latin.woff2', size: 220, read: '13 min read' },
];

const html = (p) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Fraunces';src:url('/fonts/woff2/fraunces-var-latin.woff2') format('woff2');font-weight:300 700;font-display:block}
@font-face{font-family:'Outfit';src:url('/fonts/woff2/outfit-var-latin.woff2') format('woff2');font-weight:300 700;font-display:block}
@font-face{font-family:'${p.font}';src:url('/fonts/woff2/${p.file}') format('woff2');font-weight:400;font-display:block}
*{box-sizing:border-box}
html,body{margin:0;width:1200px;height:630px}
body{background:#F7F2E9;color:#211B17;font-family:'Outfit',sans-serif;overflow:hidden;position:relative}
.frame{position:absolute;inset:26px;border:1px solid rgba(33,27,23,.16)}
.top{position:absolute;top:54px;left:64px;right:64px;display:flex;justify-content:space-between;align-items:baseline;font-size:14px;letter-spacing:.2em;text-transform:uppercase;color:#8A7E72}
.top b{font-weight:600;color:#211B17;letter-spacing:.16em}
.center{position:absolute;left:64px;right:64px;top:118px;height:300px;display:flex;align-items:center;justify-content:center}
.phrase{font-family:'${p.font}';font-size:${p.size}px;line-height:1;white-space:nowrap;color:#211B17}
.rule{position:absolute;left:64px;right:64px;bottom:150px;height:1px;background:rgba(33,27,23,.22)}
.bottom{position:absolute;left:64px;right:64px;bottom:60px;display:flex;justify-content:space-between;align-items:flex-end;gap:40px}
.cat{font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:#A63C2B;font-weight:600;margin:0 0 12px}
h1{font-family:'Fraunces',serif;font-weight:480;font-size:38px;line-height:1.12;letter-spacing:-.02em;margin:0;max-width:780px}
.meta{font-size:12.5px;letter-spacing:.14em;text-transform:uppercase;color:#8A7E72;text-align:right;line-height:1.9;white-space:nowrap;padding-bottom:4px}
</style></head><body>
<div class="frame"></div>
<div class="top"><span><b>Cursive Generator</b> &nbsp;·&nbsp; Field Notes</span><span>Guide ${p.guide}</span></div>
<div class="center"><span class="phrase">${p.sample}</span></div>
<div class="rule"></div>
<div class="bottom">
  <div><p class="cat">${p.cat}</p><h1>${p.title}</h1></div>
  <div class="meta">${p.read}<br>2026</div>
</div>
</body></html>`;

const dir = 'public/__covers__';
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync('public/images/blog', { recursive: true });

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

for (const p of posts) {
  fs.writeFileSync(path.join(dir, p.slug + '.html'), html(p));
  let ok = false;
  for (let attempt = 0; attempt < 4 && !ok; attempt++) {
    const resp = await page.goto(`${BASE}/__covers__/${p.slug}.html?t=${Date.now()}`, { waitUntil: 'load' });
    if (resp?.ok()) {
      try { await page.waitForSelector('.phrase', { timeout: 4000 }); ok = true; } catch {}
    }
    if (!ok) await new Promise((r) => setTimeout(r, 400));
  }
  if (!ok) throw new Error('cover page failed: ' + p.slug);
  await page.evaluate(() => document.fonts.ready);
  const width = await page.evaluate(() => {
    const el = document.querySelector('.phrase');
    return { text: el.getBoundingClientRect().width, box: el.parentElement.clientWidth };
  });
  await page.screenshot({ path: `public/images/blog/${p.slug}.png`, type: 'png' });
  const kb = (fs.statSync(`public/images/blog/${p.slug}.png`).size / 1024).toFixed(0);
  console.log(p.slug.padEnd(36), `${width.text.toFixed(0)}/${width.box}px phrase`, kb + 'KB');
}
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log('covers written to public/images/blog/');