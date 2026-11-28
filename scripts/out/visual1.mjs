import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://localhost:4321';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const shot = async (name) => page.screenshot({ path: `scripts/out/${name}.png` });
const scrollTo = async (sel, offset = 90) => page.evaluate(([s, o]) => {
  document.documentElement.style.scrollBehavior = 'auto';
  const el = document.querySelector(s);
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o);
}, [sel, offset]);

await page.goto(`${BASE}/font-compare/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await scrollTo('[data-compare]', 90);
await shot('v-cmp-1440-top');
await scrollTo('[data-cmp-row][data-slug="greatvibes"]', 260);
await page.click('[data-cmp-row][data-slug="greatvibes"] [data-cmp-more]');
await shot('v-cmp-1440-rows');
await page.setViewportSize({ width: 390, height: 900 });
await page.evaluate(() => window.scrollTo(0, 0));
await scrollTo('[data-compare]', 70);
await shot('v-cmp-390-top');
await scrollTo('[data-cmp-row][data-slug="greatvibes"]', 200);
await shot('v-cmp-390-rows');

await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${BASE}/cursive-alphabet/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await scrollTo('[data-alpha]', 90);
await shot('v-alpha-1440-top');
await scrollTo('[data-alpha-lower]', 300);
await shot('v-alpha-1440-lower');
await page.setViewportSize({ width: 390, height: 900 });
await page.evaluate(() => window.scrollTo(0, 0));
await scrollTo('[data-alpha]', 70);
await shot('v-alpha-390-top');
await scrollTo('[data-alpha-lower]', 200);
await shot('v-alpha-390-lower');

await page.setViewportSize({ width: 1440, height: 1000 });
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  document.documentElement.style.scrollBehavior = 'auto';
  const el = document.querySelector('[data-alpha]');
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120);
});
await shot('v-home-alpha');
const hasJoins = await page.evaluate(() => document.querySelector('[data-alpha]')?.hasAttribute('data-alpha-joins'));
console.log('homepage alphabet opt-in markers:', hasJoins);
await browser.close();