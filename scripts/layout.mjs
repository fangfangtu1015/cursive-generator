// Measures the things the redesign is supposed to fix: nav on one line, every footer
// group reachable, content inside <main>, control grouping, table rhythm.
//   node scripts/layout.mjs [path ...]
import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = process.env.BASE || 'http://localhost:4321';
const paths = process.argv.slice(2).length ? process.argv.slice(2) : ['/'];
const widths = [1440, 1280, 860, 390];

const browser = await chromium.launch({ executablePath: EXE });
let bad = 0;

for (const p of paths) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const box = (el) => (el ? el.getBoundingClientRect() : null);
      const nav = document.querySelector('.nav');
      const navLinks = nav ? [...nav.querySelectorAll('a')].filter((a) => a.getBoundingClientRect().width > 0) : [];
      const tops = navLinks.map((a) => Math.round(box(a).top));
      const head = box(document.querySelector('.site-head'));
      const main = box(document.querySelector('main'));
      const foot = box(document.querySelector('.site-foot'));
      const wrap = box(document.querySelector('main .wrap'));
      const cols = [...document.querySelectorAll('.foot-cols > div')].map((c) => {
        const b = box(c);
        return { title: c.querySelector('.foot-title')?.textContent.trim(), w: Math.round(b.width), n: c.querySelectorAll('a').length };
      });
      const hlists = [...document.querySelectorAll('.hlist, .learn-list')].map((l) => ({ label: l.previousElementSibling?.textContent.trim() ?? l.parentElement.className, n: l.querySelectorAll('a').length, cols: getComputedStyle(l).gridTemplateColumns.split(' ').length }));
      const groups = [...document.querySelectorAll('.console > .group, .console .console-row > .group')].map((g) => g.querySelector('.group-title span')?.textContent.trim());
      const plate = box(document.querySelector('.plate'));
      const plateCount = document.querySelectorAll('.plate').length;
      const td = document.querySelector('tbody td');
      const tdr = box(td);
      const even = document.querySelector('tbody tr:nth-child(2)');
      return {
        navH: nav ? Math.round(box(nav).height) : null,
        navLines: new Set(tops).size,
        navOverflow: nav ? Math.round(box(nav).right) > Math.round(head.right) + 1 : null,
        headH: head ? Math.round(head.height) : null,
        mainTop: main ? Math.round(main.top) : null,
        mainH: main ? Math.round(main.height) : null,
        wrapH: wrap ? Math.round(wrap.height) : null,
        footTop: foot ? Math.round(foot.top) : null,
        footAfterMain: foot && main ? foot.top >= main.bottom - 2 : null,
        cols, hlists, groups, plateCount,
        platePad: plate ? [Math.round(plate.width)] : null,
        tdH: tdr ? Math.round(tdr.height) : null,
        zebra: even ? getComputedStyle(even).backgroundColor : null,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
        toggleVisible: (() => { const t = document.querySelector('.nav-toggle'); return t ? getComputedStyle(t).display !== 'none' : null; })(),
      };
    });
    const issues = [];
    if (r.overflowX) issues.push('horizontal overflow');
    if (r.navH !== null && r.navLines > 1) issues.push(`nav wraps to ${r.navLines} lines`);
    if (r.navOverflow) issues.push('nav overflows header');
    if (!r.footAfterMain) issues.push('footer not below main');
    if (r.wrapH === 0 || r.wrapH === null) issues.push('page content missing from main');
    // Only the font pipeline has all three groups; a unicode-only tool legitimately ships Input alone.
    const hasFontPanel = !!(await page.$('[data-panel="font"]'));
    if (hasFontPanel && width >= 860 && r.groups.filter((x) => x === 'Style').length === 0) issues.push(`console groups: ${r.groups.join('/')}`);
    if (issues.length) bad++;
    console.log(
      `${p} @${width}  ${issues.length ? 'FAIL' : 'ok  '} main=${r.mainH} wrap=${r.wrapH} footTop=${r.footTop} nav=${r.navH}px/${r.navLines}line toggle=${r.toggleVisible} ` +
      `cols=[${r.cols.map((c) => `${c.title}:${c.w}px/${c.n}a`).join(' ')}] hlist=[${r.hlists.map((h) => `${h.label}:${h.n}`).join(' ')}] ` +
      `groups=[${r.groups.join(',')}] plates=${r.plateCount} td=${r.tdH} zebra=${r.zebra}`
    );
    if (issues.length) console.log('   ' + issues.join('\n   '));
    await page.close();
  }
}
await browser.close();
console.log(bad ? `\n${bad} checks with problems` : '\nall clean');
