import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const get = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const txt = await page.evaluate(() => {
    const m = document.querySelector('main');
    return m.innerText.replace(/\s+/g, ' ').trim();
  });
  await page.close();
  return txt;
};
const ref = await get('file:///D:/downloads/index.html');
const ours = await get('http://localhost:4321/');
console.log('ref chars', ref.length, 'ours chars', ours.length);
// word-level diff around first mismatch
const rw = ref.split(' '), ow = ours.split(' ');
let i = 0;
while (i < rw.length && i < ow.length && rw[i] === ow[i]) i++;
console.log('first diff at word', i);
console.log('REF :', rw.slice(Math.max(0, i - 8), i + 25).join(' '));
console.log('OURS:', ow.slice(Math.max(0, i - 8), i + 25).join(' '));
console.log('remaining same?', rw.slice(i).join(' ') === ow.slice(i).join(' '));
console.log('ref tail', rw.slice(-20).join(' '));
console.log('our tail', ow.slice(-20).join(' '));
await browser.close();