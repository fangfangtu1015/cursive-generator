import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://cursgen.com';
const issues = [];
const files = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  const full = path.join(dir, e.name);
  if (e.isDirectory()) walk(full);
  else if (e.name === 'index.html') files.push(full);
});
walk('dist');

const collectUrls = (node, out) => {
  if (typeof node === 'string') { if (/^https?:\/\//.test(node)) out.push(node); return; }
  if (Array.isArray(node)) return node.forEach((n) => collectUrls(n, out));
  if (node && typeof node === 'object') Object.values(node).forEach((n) => collectUrls(n, out));
};

let urlCount = 0;
for (const file of files) {
  const route = '/' + file.split(path.sep).join('/').replace(/^dist\//, '').replace(/index\.html$/, '');
  const html = fs.readFileSync(file, 'utf8');
  const get = (re) => html.match(re)?.[1] ?? '';
  const canonical = get(/<link rel="canonical" href="([^"]+)"/);
  const expected = ORIGIN + (route === '/' ? '/' : route);
  if (canonical !== expected) issues.push(`${route} canonical ${canonical} != ${expected}`);
  if (get(/<meta property="og:url" content="([^"]+)"/) !== expected) issues.push(`${route} og:url mismatch`);
  for (const key of ['og:image', 'twitter:image']) {
    const u = get(new RegExp(`<meta (?:property|name)="${key}" content="([^"]+)"`));
    if (!u.startsWith(ORIGIN + '/')) issues.push(`${route} ${key} not on origin: ${u}`);
  }
  if (!/<html lang="en"/.test(html)) issues.push(`${route} missing lang=en`);
  if (html.includes('example.com')) issues.push(`${route} contains example.com`);
  if (html.includes(ORIGIN + 'https')) issues.push(`${route} malformed doubled origin`);

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let data;
    try { data = JSON.parse(m[1]); } catch { issues.push(`${route} invalid JSON-LD`); continue; }
    const urls = [];
    collectUrls(data, urls);
    for (const u of urls) {
      urlCount++;
      if (u.startsWith(ORIGIN + 'https')) issues.push(`${route} JSON-LD doubled: ${u}`);
      if (u.includes('example.com')) issues.push(`${route} JSON-LD placeholder: ${u}`);
    }
  }
}

const sm = fs.readFileSync('dist/sitemap-0.xml', 'utf8');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (locs.length !== 27) issues.push(`sitemap count ${locs.length}`);
for (const loc of locs) {
  if (!loc.startsWith(ORIGIN + '/')) issues.push(`sitemap off-origin ${loc}`);
  if (!loc.endsWith('/')) issues.push(`sitemap no trailing slash ${loc}`);
}
const robots = fs.readFileSync('dist/robots.txt', 'utf8');
if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap-index.xml`)) issues.push('robots sitemap wrong');
if (robots.includes('example.com')) issues.push('robots placeholder');
if (!fs.existsSync('dist/og/cursive-generator.png')) issues.push('og image missing');
if (!fs.existsSync('dist/favicon.svg')) issues.push('favicon missing');

console.log(`pages=${files.length} jsonldUrls=${urlCount} sitemap=${locs.length} issues=${issues.length}`);
for (const i of issues.slice(0, 40)) console.log(' - ' + i);