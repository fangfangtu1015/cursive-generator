import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message.slice(0, 160)));

await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const log = (k, v) => console.log(k.padEnd(22), v);

// mode switch
await page.click('#mode-unicode-home');
log('unicode panel visible', await page.isVisible('#panel-unicode-home'));
log('font panel hidden', !(await page.isVisible('#panel-font-home')));
const uniPrev = await page.textContent('[data-uni-preview]');
log('unicode preview', uniPrev.slice(0, 20));

// type text
await page.fill('[data-studio-text]', 'Charlotte & William');
await page.waitForTimeout(120);
log('counter', await page.textContent('[data-char-count]'));
log('unicode updates', (await page.textContent('[data-uni-preview]')).slice(0, 24));
log('bio updates', (await page.textContent('[data-uni-bio]')).slice(0, 24));

// limit chips over-limit
await page.fill('[data-studio-text]', 'x'.repeat(120));
await page.waitForTimeout(100);
const chip = await page.textContent('.limit-chip[data-limit="tiktok"]');
const over = await page.evaluate(() => document.querySelector('.limit-chip[data-limit="tiktok"]')?.classList.contains('is-over'));
log('tiktok chip @120', chip.trim() + ' over=' + over);

// copy a unicode card
await page.click('[data-uni-card][data-style="bold"]');
await page.waitForTimeout(200);
log('toast after copy', (await page.textContent('#toasts .toast:last-child'))?.trim().slice(0, 60));

// back to font mode, search + filter
await page.click('#mode-font-home');
await page.click('[data-filter="signature"]');
await page.waitForTimeout(100);
log('signature cards', await page.locator('[data-font-card]:visible').count());
await page.click('[data-filter="all"]');
await page.fill('[data-search]', 'pinyon');
await page.waitForTimeout(150);
log('search pinyon', await page.locator('[data-font-card]:visible').count());
await page.fill('[data-search]', 'zzz');
await page.waitForTimeout(150);
log('empty state', await page.isVisible('[data-font-empty]'));
await page.click('[data-reset-search]');
await page.waitForTimeout(100);

// select another font
await page.click('[data-font-card][data-slug="pinyonscript"]');
await page.waitForTimeout(120);
log('preview family', await page.textContent('[data-pv-family]'));
log('in-use card', await page.locator('[data-font-card][aria-pressed="true"]').getAttribute('data-slug'));

// export PNG
const [dlPng] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('[data-png]')]);
log('png download', dlPng.suggestedFilename());
// export SVG
const [dlSvg] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('[data-svg]')]);
log('svg download', dlSvg.suggestedFilename());
// save svg to inspect
await dlSvg.saveAs('scripts/out/dl-test.svg');
await dlPng.saveAs('scripts/out/dl-test.png');

// alphabet panel
await page.selectOption('#alphaSelect', 'allura');
await page.waitForTimeout(120);
const fam = await page.evaluate(() => getComputedStyle(document.querySelector('.alpha-cell')).fontFamily);
log('alpha family', fam.split(',')[0]);
await page.click('[data-alpha-use]');
await page.waitForTimeout(700);
log('studio font after use', await page.textContent('[data-pv-family]'));

// hero rotator
const word1 = await page.textContent('#heroWord');
await page.waitForTimeout(5200);
const word2 = await page.textContent('#heroWord');
log('hero rotates', `${word1} -> ${word2} ${word1 !== word2 ? 'OK' : 'NO'}`);

// mobile menu
const m = await ctx.newPage();
await m.setViewportSize({ width: 390, height: 844 });
await m.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
await m.evaluate(() => document.fonts.ready);
await m.click('#navToggle');
await m.waitForTimeout(300);
log('mobile nav open', await m.evaluate(() => document.body.classList.contains('nav-open')));
await m.screenshot({ path: 'scripts/out/phone-menu.png' });
await m.click('.mobile-nav a');
await m.waitForTimeout(600);
log('menu closes on link', !(await m.evaluate(() => document.body.classList.contains('nav-open'))));

console.log('console errors:', errs.length ? errs.join(' | ') : 'none');
await browser.close();