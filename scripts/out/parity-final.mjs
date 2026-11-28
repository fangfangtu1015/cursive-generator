import fs from 'node:fs';
import path from 'node:path';

const routes = [
  'cursive-tattoo-font-generator', 'names-in-cursive', 'cursive-name-generator',
  'cursive-font-generator', 'social-preview', 'signature-pad', 'love-in-cursive',
  'happy-birthday-in-cursive', 'font-compare', 'cursive-copy-paste',
  'cursive-font-finder', 'cursive-letters-generator', 'cursive-signature-generator',
  'cursive-worksheet', 'cursive-tools', 'cursive-alphabet',
  'blog/best-cursive-fonts-for-tattoos', 'blog/cursive-fonts-for-instagram-bio',
  'blog/cursive-vs-calligraphy', 'blog/cursive-writing-practice',
];

// Browser-like: decode &amp; last so doubly-encoded text stays distinguishable.
const text = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
  .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
  .replace(/&times;/g, '×').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&hellip;/g, '…')
  .replace(/&deg;/g, '°').replace(/&frac12;/g, '½').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

function extract(file) {
  const html = fs.readFileSync(file, 'utf8');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const heroS = main.indexOf('<section class="page-hero"');
  const toolS = main.indexOf('<div class="page-tool"');
  const bodyS = main.indexOf('<div class="page-body"');
  const faqS = main.search(/<section\b[^>]*aria-labelledby="faqHeading"[^>]*>/i);
  const relS = main.search(/<section\b[^>]*class="section rel"/i);
  const proseS = bodyS >= 0 ? main.indexOf('<div class="prose"', bodyS) : -1;
  const hero = heroS >= 0 ? main.slice(heroS, toolS >= 0 ? toolS : bodyS) : '';
  let prose = proseS >= 0 && faqS > proseS ? main.slice(proseS, faqS) : (proseS >= 0 && relS > proseS ? main.slice(proseS, relS) : '');
  prose = prose.replace(/^\s*<div class="prose"[^>]*>/, '').replace(/<\/div>\s*$/, '');
  if (/^<div class="prose"[^>]*>/.test(prose) && prose.trimEnd().endsWith('</div>')) {
    prose = prose.replace(/^\s*<div class="prose"[^>]*>/, '').replace(/<\/div>\s*$/, '');
  }
  const faqHtml = faqS >= 0 ? main.slice(faqS, relS > faqS ? relS : undefined) : '';
  const relHtml = relS >= 0 ? main.slice(relS) : '';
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
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [, ''])[1].trim();
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
  return {
    title: text(title), desc: text(desc),
    hero: text(hero), prose: text(prose),
    faq, related: text(relHtml),
  };
}

const firstDiff = (a, b) => {
  let k = 0;
  while (k < Math.min(a.length, b.length) && a[k] === b[k]) k++;
  return `@${k}\n  U: …${a.slice(Math.max(0, k - 60), k + 90)}\n  D: …${b.slice(Math.max(0, k - 60), k + 90)}`;
};

let fails = 0;
for (const r of routes) {
  const u = extract(path.join('_user_dist_backup', r, 'index.html'));
  const d = extract(path.join('dist', r, 'index.html'));
  const issues = [];
  if (u.title !== d.title) issues.push('title ' + firstDiff(u.title, d.title));
  if (u.desc !== d.desc) issues.push('desc ' + firstDiff(u.desc, d.desc));
  if (u.hero !== d.hero) issues.push('hero ' + firstDiff(u.hero, d.hero));
  if (u.prose !== d.prose) issues.push('prose ' + firstDiff(u.prose, d.prose));
  if (u.related !== d.related) issues.push('related ' + firstDiff(u.related, d.related));
  if (u.faq.length !== d.faq.length) issues.push(`faq count ${u.faq.length}/${d.faq.length}`);
  const n = Math.min(u.faq.length, d.faq.length);
  for (let i = 0; i < n; i++) {
    if (u.faq[i].q !== d.faq[i].q) issues.push(`faq[${i}] q ` + firstDiff(u.faq[i].q, d.faq[i].q));
    if (u.faq[i].a !== d.faq[i].a) issues.push(`faq[${i}] a ` + firstDiff(u.faq[i].a, d.faq[i].a));
  }
  if (issues.length) { fails++; console.log('\n### ' + r); issues.forEach((x) => console.log(' - ' + x)); }
  else console.log(r.padEnd(42), 'OK');
}
console.log(`\n${routes.length - fails}/${routes.length} pages fully equal to user dist`);