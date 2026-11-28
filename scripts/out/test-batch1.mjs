import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: EXE });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(`${BASE}/font-compare/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const initial = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-cmp-row]')];
  return {
    rows: rows.length,
    sample: document.querySelector('[data-cmp-sample]')?.textContent,
    fonts: new Set(rows.map((r) => getComputedStyle(r.querySelector('.cmp-sample')).fontFamily.split(',')[0])).size,
    groups: [...document.querySelectorAll('[data-cmp-group]')].map((c) => c.textContent.trim()),
    visible: rows.filter((r) => !r.hidden).length,
  };
});
console.log('initial', initial);

await page.fill('[data-cmp-text]', 'minimum');
const live = await page.evaluate(() => ({
  count: document.querySelector('[data-cmp-count]').textContent,
  samples: [...document.querySelectorAll('[data-cmp-sample]')].every((s) => s.textContent === 'minimum'),
}));
console.log('live text', live);

await page.click('[data-cmp-example="yoga joy"]');
console.log('example', await page.evaluate(() => document.querySelector('[data-cmp-text]').value));

await page.click('[data-cmp-group="signature"]');
console.log('signature filter', await page.evaluate(() => ({
  result: document.querySelector('[data-cmp-result]').textContent,
  visible: [...document.querySelectorAll('[data-cmp-row]')].filter((r) => !r.hidden).length,
})));
await page.selectOption('[data-cmp-join]', 'partial');
console.log('signature+partial', await page.evaluate(() => ({
  result: document.querySelector('[data-cmp-result]').textContent,
  empty: document.querySelector('[data-cmp-empty]').classList.contains('is-visible'),
})));
await page.selectOption('[data-cmp-join]', 'broken');
console.log('classic+broken', await page.evaluate(() => ({
  result: document.querySelector('[data-cmp-result]').textContent,
  empty: document.querySelector('[data-cmp-empty]').classList.contains('is-visible'),
})));
await page.click('[data-cmp-reset]');
console.log('reset', await page.evaluate(() => ({
  result: document.querySelector('[data-cmp-result]').textContent,
  pressed: [...document.querySelectorAll('[data-cmp-group]')].find((c) => c.getAttribute('aria-pressed') === 'true')?.dataset.cmpGroup,
  join: document.querySelector('[data-cmp-join]').value,
})));

await page.selectOption('[data-cmp-sort]', 'x');
console.log('sort x', await page.evaluate(() => [...document.querySelectorAll('[data-cmp-row]')].slice(0, 3).map((r) => r.dataset.name)));
await page.selectOption('[data-cmp-sort]', 'exit');
console.log('sort exit', await page.evaluate(() => [...document.querySelectorAll('[data-cmp-row]')].slice(0, 3).map((r) => [r.dataset.name, r.dataset.exit])));
await page.selectOption('[data-cmp-sort]', 'name');
console.log('sort name', await page.evaluate(() => [...document.querySelectorAll('[data-cmp-row]')].slice(0, 3).map((r) => r.dataset.name)));
await page.selectOption('[data-cmp-sort]', 'catalogue');

await page.click('[data-cmp-row][data-slug="greatvibes"] [data-cmp-more]');
console.log('detail', await page.evaluate(() => {
  const row = document.querySelector('[data-cmp-row][data-slug="greatvibes"]');
  const detail = row.querySelector('[data-cmp-detail]');
  return {
    hidden: detail.hidden,
    stats: [...detail.querySelectorAll('dt')].map((d) => d.textContent),
    href: detail.querySelector('a').getAttribute('href'),
  };
}));

await page.goto(`${BASE}/font-compare/?font=mynerve`, { waitUntil: 'networkidle' });
console.log('deep link', await page.evaluate(() => {
  const row = document.querySelector('[data-cmp-row][data-slug="mynerve"]');
  return {
    focus: row.classList.contains('is-focus'),
    open: !row.querySelector('[data-cmp-detail]').hidden,
    scrolled: window.scrollY > 0,
    href: row.querySelector('[data-cmp-detail] a').getAttribute('href'),
  };
}));
await page.screenshot({ path: 'scripts/out/cmp-focus.png', fullPage: false });

await page.goto(`${BASE}/font-compare/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'scripts/out/cmp-1440.png', fullPage: false });
const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
await page.setViewportSize({ width: 390, height: 900 });
await page.evaluate(() => window.scrollTo(0, document.querySelector('[data-compare]').getBoundingClientRect().top + window.scrollY - 80));
await page.screenshot({ path: 'scripts/out/cmp-390.png', fullPage: false });
const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
console.log('overflow', { overflow1440, overflow390 });

await page.goto(`${BASE}/cursive-alphabet/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const alphaInit = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('[data-alpha-lower] .alpha-cell')];
  return {
    options: document.querySelectorAll('#alphaSelect option').length,
    cells: document.querySelectorAll('.alpha-cell').length,
    joins: document.querySelectorAll('[data-join]').length,
    both: cells.filter((c) => c.dataset.join === 'both').length,
    exitOnly: cells.filter((c) => c.dataset.join === 'exit').length,
    entryOnly: cells.filter((c) => c.dataset.join === 'entry').length,
    none: cells.filter((c) => c.dataset.join === 'none').length,
    panelJoins: document.querySelector('[data-alpha]').hasAttribute('data-alpha-joins'),
    useHref: document.querySelector('[data-alpha-use]').getAttribute('href'),
  };
});
console.log('alphabet initial', alphaInit);

await page.selectOption('#alphaSelect', 'mynerve');
const alphaMynerve = await page.evaluate(() => {
  const cells = [...document.querySelectorAll('[data-alpha-lower] .alpha-cell')];
  return {
    both: cells.filter((c) => c.dataset.join === 'both').length,
    exitOnly: cells.filter((c) => c.dataset.join === 'exit').length,
    entryOnly: cells.filter((c) => c.dataset.join === 'entry').length,
    none: cells.filter((c) => c.dataset.join === 'none').length,
    family: getComputedStyle(document.querySelector('[data-alpha-lower]')).fontFamily,
    firstLabel: cells[0].getAttribute('aria-label'),
  };
});
console.log('alphabet mynerve', alphaMynerve);

await page.click('#alphaNext');
console.log('alphabet next', await page.evaluate(() => document.querySelector('#alphaSelect').value));

await page.screenshot({ path: 'scripts/out/alpha-1440.png', fullPage: false });
const alphaOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
await page.setViewportSize({ width: 390, height: 900 });
await page.screenshot({ path: 'scripts/out/alpha-390.png', fullPage: false });
const alphaOverflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
console.log('alpha overflow', { alphaOverflow, alphaOverflow390 });

await page.goto(`${BASE}/cursive-alphabet/`, { waitUntil: 'networkidle' });
await page.selectOption('#alphaSelect', 'mynerve');
await page.click('[data-alpha-use]');
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
console.log('use link', await page.evaluate(() => ({
  url: location.pathname + location.search + location.hash,
  selected: document.querySelector('[data-font-card][aria-pressed="true"]')?.dataset.slug,
  previewFamily: getComputedStyle(document.querySelector('[data-preview-text]')).fontFamily.split(',')[0],
})));

console.log('errors', errors);
await browser.close();