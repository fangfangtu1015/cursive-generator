import { chromium } from 'playwright-core';

const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const BASE = 'http://127.0.0.1:4321';
const browser = await chromium.launch({ executablePath: EXE });

async function load(page, url) {
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  return errors;
}

// Desktop: home + tools menu open
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = await load(page, '/');
  await page.click('.nav-tools > summary');
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => {
    const panel = document.querySelector('.nav-panel');
    const r = panel.getBoundingClientRect();
    const cs = getComputedStyle(panel);
    return {
      open: document.querySelector('.nav-tools').open,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      display: cs.display, cols: getComputedStyle(document.querySelector('.nav-columns')).gridTemplateColumns,
      links: document.querySelectorAll('.nav-panel a').length,
      scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    };
  });
  console.log('desktop tools menu:', JSON.stringify(info), 'errors:', errors.length ? errors : 'none');
  await page.screenshot({ path: 'scripts/out/nav-tools-open.png' });
  // outside click closes
  await page.mouse.click(700, 700);
  await page.waitForTimeout(150);
  console.log('outside click closed:', !(await page.evaluate(() => document.querySelector('.nav-tools').open)));
  await page.close();
}

// Narrow desktop: 1021
{
  const page = await browser.newPage({ viewport: { width: 1021, height: 800 } });
  await load(page, '/blog/');
  await page.click('.nav-tools > summary');
  await page.waitForTimeout(200);
  const info = await page.evaluate(() => {
    const r = document.querySelector('.nav-panel').getBoundingClientRect();
    return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth };
  });
  console.log('1021px tools menu:', JSON.stringify(info));
  await page.screenshot({ path: 'scripts/out/nav-1021.png' });
  await page.close();
}

// Mobile: open menu + tools accordion
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = await load(page, '/blog/');
  await page.click('#navToggle');
  await page.waitForTimeout(450);
  const closedH = await page.evaluate(() => document.querySelector('#mobileNav').getBoundingClientRect().height);
  await page.click('.m-tools > summary');
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => {
    const nav = document.querySelector('#mobileNav');
    const r = nav.getBoundingClientRect();
    return {
      navHeight: Math.round(r.height), maxH: getComputedStyle(nav).maxHeight, scrollable: nav.scrollHeight > nav.clientHeight,
      linkCount: nav.querySelectorAll('a').length, scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth,
    };
  });
  console.log('mobile menu closed-height:', Math.round(closedH), 'open:', JSON.stringify(info), 'errors:', errors.length ? errors : 'none');
  await page.screenshot({ path: 'scripts/out/nav-mobile.png' });
  await page.close();
}

await browser.close();