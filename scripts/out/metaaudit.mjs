import fs from 'node:fs';
import path from 'node:path';

const files = fs.readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('index.html'));
const rows = [];
for (const f of files) {
  const h = fs.readFileSync(path.join('dist', f), 'utf8');
  const get = (re) => (h.match(re)?.[1] ?? '').trim();
  rows.push({
    route: '/' + f.split(path.sep).join('/').replace(/index\.html$/, ''),
    title: get(/<title>([\s\S]*?)<\/title>/),
    desc: get(/<meta name="description" content="([^"]*)"/),
    canonical: get(/<link rel="canonical" href="([^"]*)"/),
    og: get(/<meta property="og:image" content="([^"]*)"/),
  });
}
console.log('titles > 60:', rows.filter((r) => r.title.length > 60).map((r) => `${r.title.length} ${r.route} :: ${r.title}`).join('\n') || 'none');
console.log('\ndescriptions > 160:', rows.filter((r) => r.desc.length > 160).map((r) => `${r.desc.length} ${r.route}`).join('\n') || 'none');
console.log('\ndescriptions < 120:', rows.filter((r) => r.desc.length < 120).map((r) => `${r.desc.length} ${r.route}`).join('\n') || 'none');
const dupT = Object.entries(rows.reduce((a, r) => ((a[r.title] ??= []).push(r.route), a), {})).filter(([, v]) => v.length > 1);
const dupD = Object.entries(rows.reduce((a, r) => ((a[r.desc] ??= []).push(r.route), a), {})).filter(([, v]) => v.length > 1);
console.log('\nduplicate titles:', JSON.stringify(dupT));
console.log('duplicate descriptions:', JSON.stringify(dupD));
console.log('\nnon-absolute canonical:', rows.filter((r) => !r.canonical.startsWith('https://')).length);
console.log('missing og:', rows.filter((r) => !r.og).length);