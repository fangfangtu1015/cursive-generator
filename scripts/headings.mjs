import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const b = await chromium.launch({ executablePath: EXE });
const p = await b.newPage();
await p.goto(process.argv[2], { waitUntil: 'networkidle' });
console.log((await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ': ' + h.textContent.trim()))).join('\n'));
await b.close();
