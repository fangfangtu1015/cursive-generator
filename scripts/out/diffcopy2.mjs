import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const get = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const txt = await page.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' ').trim());
  await page.close();
  return txt;
};
const ref = (await get('file:///D:/downloads/index.html')).split(' ');
const ours = (await get('http://localhost:4321/')).split(' ');
let i = 0, j = 0, n = 0;
while (i < ref.length && j < ours.length && n < 40) {
  if (ref[i] === ours[j]) { i++; j++; continue; }
  // resync: find the next 8-word matching window
  let found = null;
  outer:
  for (let a = 0; a < 60; a++) {
    for (let b = 0; b < 60; b++) {
      if (i + a + 8 > ref.length || j + b + 8 > ours.length) continue;
      const ok = ref.slice(i + a, i + a + 8).every((w, k) => w === ours[j + b + k]);
      if (ok) { found = { a, b }; break outer; }
    }
  }
  if (!found) { console.log('no resync at', i, j); break; }
  fn: {
    const rseg = ref.slice(i, i + found.a).join(' ');
    const oseg = ours.slice(j, j + found.b).join(' ');
    // ignore the select-option duplication artifact
    if (rseg.replace('Great Vibes', '').trim() === oseg.trim() && rseg.includes('Great Vibes')) { i += found.a; j += found.b; break fn; }
    console.log(`DIFF @${i}\n  REF : ${rseg.slice(0, 300)}\n  OURS: ${oseg.slice(0, 300)}`);
    n++;
  }
  i += found.a; j += found.b;
}
console.log('done, ref words left', ref.length - i, 'ours', ours.length - j);
await browser.close();