import fs from 'node:fs';
import path from 'node:path';

const routes = [
  'love-in-cursive', 'happy-birthday-in-cursive', 'cursive-copy-paste',
  'blog/cursive-writing-practice', 'cursive-letters-generator',
  'cursive-worksheet', 'cursive-tools',
];

const text = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&mdash;/g, '—')
  .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
  .replace(/&times;/g, '×').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&hellip;/g, '…')
  .replace(/&ndash;/g, '–').replace(/&deg;/g, '°').replace(/&frac12;/g, '½').replace(/&times;/g, '×')
  .replace(/\s+/g, ' ').trim();

function parts(html) {
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const bodyS = main.indexOf('<div class="page-body"');
  const faqS = main.search(/<section\b[^>]*aria-labelledby="faqHeading"[^>]*>/i);
  const relS = main.search(/<section\b[^>]*class="section rel"/i);
  const proseS = bodyS >= 0 ? main.indexOf('<div class="prose"', bodyS) : -1;
  let prose = proseS >= 0 && faqS > proseS ? main.slice(proseS, faqS) : (proseS >= 0 && relS > proseS ? main.slice(proseS, relS) : '');
  prose = prose.replace(/^\s*<div class="prose"[^>]*>/, '').replace(/<\/div>\s*$/, '');
  if (/^<div class="prose"[^>]*>/.test(prose) && prose.trimEnd().endsWith('</div>')) {
    prose = prose.replace(/^\s*<div class="prose"[^>]*>/, '').replace(/<\/div>\s*$/, '');
  }
  const faqHtml = faqS >= 0 ? main.slice(faqS, relS > faqS ? relS : undefined) : '';
  const faq = [];
  const dRe = /<details class="faq-item[^"]*"[^>]*>/gi;
  let d;
  while ((d = dRe.exec(faqHtml))) {
    const chunk = faqHtml.slice(d.index);
    const q = chunk.match(/<span class="faq-q">([\s\S]*?)<\/span>/i);
    const a = chunk.match(/<div class="faq-answer"[^>]*>([\s\S]*?)<\/div>\s*<\/details>/i)
      || chunk.match(/<div class="faq-answer"[^>]*>([\s\S]*?)<\/details>/i);
    faq.push({ q: q ? text(q[1]) : '', a: a ? text(a[1]) : '' });
  }
  return { prose: text(prose), faq };
}

const ctx = (s, i) => `…${s.slice(Math.max(0, i - 150), i)} [[${s.slice(i, i + 150)}]]`;

for (const r of routes) {
  const a = parts(fs.readFileSync(path.join('_user_dist_backup', r, 'index.html'), 'utf8'));
  const b = parts(fs.readFileSync(path.join('dist', r, 'index.html'), 'utf8'));
  console.log('\n=== ' + r);
  let bad = 0;
  const n = Math.max(a.faq.length, b.faq.length);
  for (let i = 0; i < n; i++) {
    const qa = a.faq[i] || { q: '', a: '' };
    const qb = b.faq[i] || { q: '', a: '' };
    if (qa.q !== qb.q) { bad++; console.log(`FAQ[${i}] Q differs\n  user: ${qa.q}\n  dist: ${qb.q}`); }
    if (qa.a !== qb.a) {
      bad++;
      let k = 0; while (k < Math.min(qa.a.length, qb.a.length) && qa.a[k] === qb.a[k]) k++;
      console.log(`FAQ[${i}] A differs at ${k}:\n  USER ${ctx(qa.a, k)}\n  DIST ${ctx(qb.a, k)}`);
    }
  }
  if (!bad) console.log('FAQ identical (' + a.faq.length + ' items)');
  if (a.prose !== b.prose) {
    let k = 0; while (k < Math.min(a.prose.length, b.prose.length) && a.prose[k] === b.prose[k]) k++;
    console.log(`PROSE differs at ${k} (user ${a.prose.length} / dist ${b.prose.length})\n  USER ${ctx(a.prose, k)}\n  DIST ${ctx(b.prose, k)}`);
  } else console.log('PROSE identical (' + a.prose.length + ' chars)');
}