import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:4322';
const htmlFiles = fs.readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('index.html'));
const html = htmlFiles.map((f) => fs.readFileSync(path.join('dist', f), 'utf8')).join('\n');

const issues = [];
const notes = [];

for (const [label, re] of [
  ['Google Fonts', /fonts\.(googleapis|gstatic)\.com/],
  ['analytics', /googletagmanager|google-analytics|gtag\(|plausible\.io|umami|clarity\.ms/],
  ['storage', /localStorage|sessionStorage|indexedDB/],
  ['dev toolbar', /astro-dev-toolbar|astro-dev-overlay/],
  ['secret', /sk_live_|api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{16,}/i],
]) {
  if (re.test(html)) issues.push(`${label} found in output`);
}
const noindex = htmlFiles.filter((f) => /name="robots" content="noindex/.test(fs.readFileSync(path.join('dist', f), 'utf8')));
if (noindex.length) notes.push(`noindex pages: ${noindex.length}`);
if (/<a [^>]*href="http:\/\//.test(html) || /<img [^>]*src="http:\/\//.test(html)) issues.push('insecure http resource');

const assets = ['/robots.txt', '/sitemap-index.xml', '/sitemap-0.xml', '/favicon.svg', '/og/cursive-generator.png',
  '/images/blog/how-to-write-in-cursive.png', '/images/blog/cursive-vs-calligraphy.png',
  '/images/blog/best-cursive-fonts-for-tattoos.png', '/images/blog/cursive-fonts-for-instagram-bio.png',
  '/images/blog/cursive-writing-practice.png'];
for (const a of assets) {
  const r = await fetch(BASE + a).catch(() => null);
  if (!r || !r.ok) issues.push(`asset ${a} -> ${r?.status ?? 'ERR'}`);
}
const nf = await fetch(BASE + '/nonexistent-page-for-launch-check/');
if (nf.status !== 404) issues.push(`unknown route returns ${nf.status}, expected 404`);
const nfText = await nf.text();
notes.push(`404 response: status ${nf.status}, default ${/<title>404|not found/i.test(nfText) ? 'error page' : 'unknown'}`);

const robotMeta = (html.match(/name="robots" content="([^"]+)"/g) || []).length;
const canonicalCount = (html.match(/rel="canonical"/g) || []).length;
console.log(`pages=${htmlFiles.length} robotsMeta=${robotMeta} canonical=${canonicalCount} assets=${assets.length}`);
console.log(`notes: ${notes.join(' | ') || 'none'}`);
console.log(`issues=${issues.length}`);
for (const i of issues) console.log(' - ' + i);

const links = [...new Set([...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]))].filter((u) => !u.startsWith('https://cursgen.com'));
console.log(`\nexternal links: ${links.length}`);
let i = 0;
for (const u of links) {
  let status = 'ERR', final = '';
  try {
    const r = await fetch(u, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' }, signal: AbortSignal.timeout(20000) });
    status = r.status;
    final = r.url !== u ? ` -> ${r.url}` : '';
  } catch (e) {
    status = e.name === 'TimeoutError' ? 'TIMEOUT' : 'ERR';
  }
  console.log(`${String(++i).padStart(2)}. ${status} ${u}${final}`);
}