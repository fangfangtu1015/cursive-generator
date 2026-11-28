import { chromium } from 'playwright-core';
const EXE = 'C:/Users/admin/AppData/Local/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe';
const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:4321/', { waitUntil: 'networkidle' });

await page.evaluate(() => {
  document.body.innerHTML = `
  <div class="og">
    <div class="og-glow"></div>
    <div class="og-watermark">cursive</div>
    <div class="og-inner">
      <div class="og-brand">
        <svg class="og-seal" viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="#A63C2B"/>
          <path d="M44 20.5c-3.2-3.1-8-4.6-13-3.6-7.6 1.5-12.7 8.2-12.4 16.1.3 8.2 6.4 14.2 14.4 13.9 4.4-.2 7.9-2.1 10.3-5.1" fill="none" stroke="#FCFAF6" stroke-width="5.2" stroke-linecap="round"/>
          <path d="M43 41.8c2.6 1.9 5.6 2.6 8.6 1.9" fill="none" stroke="#FCFAF6" stroke-width="3.4" stroke-linecap="round"/>
        </svg>
        <span class="og-name">Cursive<span>Generator</span></span>
      </div>
      <p class="og-kicker">28 real fonts &nbsp;·&nbsp; 18 copy-paste styles</p>
      <h1 class="og-title"><em>Cursive</em><span>Generator</span></h1>
      <p class="og-sub">Render a name in a real typeface and export a transparent PNG or SVG — or copy Unicode styles for a bio. Everything runs in the browser.</p>
      <div class="og-foot">
        <span>No account</span><i></i><span>Nothing uploaded</span><i></i><span>PNG · SVG · PDF</span>
      </div>
    </div>
  </div>`;
  const style = document.createElement('style');
  style.textContent = `
    html, body { margin: 0; padding: 0; background: #1D1814; }
    body > *:not(.og) { display: none !important; }
    .og, .og * { box-sizing: border-box; }
    .og {
      position: relative; width: 1200px; height: 630px; overflow: hidden;
      background:
        radial-gradient(760px 420px at 88% -6%, rgba(166,60,43,.34), transparent 62%),
        radial-gradient(700px 500px at -12% 108%, rgba(179,144,95,.12), transparent 60%),
        #1D1814;
      color: #F7F2E9; font-family: 'Outfit', sans-serif;
    }
    .og-glow { position: absolute; right: -130px; top: -170px; width: 560px; height: 560px; border-radius: 50%; border: 1px solid rgba(247,242,233,.10); }
    .og-glow::after { content: ''; position: absolute; inset: 62px; border-radius: 50%; border: 1px solid rgba(247,242,233,.07); }
    .og-watermark {
      position: absolute; right: 14px; bottom: -118px; font-family: 'Great Vibes', cursive;
      font-size: 300px; line-height: 1; color: rgba(247,242,233,.04); white-space: nowrap;
    }
    .og-inner { position: relative; z-index: 2; padding: 54px 80px 44px; height: 100%; display: flex; flex-direction: column; }
    .og-brand { display: flex; align-items: center; gap: 15px; }
    .og-seal { width: 52px; height: 52px; flex: none; }
    .og-name { display: flex; flex-direction: column; font-size: 21px; font-weight: 600; letter-spacing: .01em; line-height: 1.02; color: #F7F2E9; }
    .og-name span { font-size: 11.5px; font-weight: 500; letter-spacing: .34em; text-transform: uppercase; color: rgba(247,242,233,.52); margin-top: 4px; }
    .og-kicker { margin: 42px 0 0; font-size: 14px; font-weight: 600; letter-spacing: .24em; text-transform: uppercase; color: #E8A48F; }
    .og-title { margin: 38px 0 0; font-family: 'Fraunces', Georgia, serif; font-weight: 400; letter-spacing: -.035em; line-height: .92; }
    .og-title em { display: block; font-family: 'Great Vibes', cursive; font-style: normal; font-size: 152px; line-height: .82; letter-spacing: 0; color: #FCFAF6; margin-left: -4px; }
    .og-title span { display: block; font-size: 100px; margin-top: 6px; color: #F7F2E9; font-variation-settings: 'opsz' 120; }
    .og-sub { margin: 22px 0 0; max-width: 790px; font-size: 22px; line-height: 1.48; color: rgba(247,242,233,.70); }
    .og-foot { margin-top: auto; padding-top: 20px; border-top: 1px solid rgba(247,242,233,.16); display: flex; align-items: center; gap: 20px; font-size: 14px; font-weight: 500; letter-spacing: .12em; text-transform: uppercase; color: rgba(247,242,233,.55); }
    .og-foot i { width: 4px; height: 4px; border-radius: 50%; background: #B3905F; }
  `;
  document.head.appendChild(style);
});

await page.evaluate(() => Promise.all([
  document.fonts.load('400 152px "Great Vibes"'),
  document.fonts.load('400 100px "Fraunces"'),
  document.fonts.load('600 14px "Outfit"'),
]));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
await page.screenshot({ path: 'public/og/cursive-generator.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();