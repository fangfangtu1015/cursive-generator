import fs from 'node:fs';

const routes = [
  ['/cursive-font-generator/', 2],
  ['/cursive-font-generator/', 3],
  ['/cursive-letters-generator/', 6],
  ['/cursive-signature-generator/', 3],
  ['/cursive-tattoo-font-generator/', 2],
];

const clean = (s) => s
  .replace(/<[^>]+>/g, ' ')
  .replace(/&([a-z]+);/gi, (m, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201c', rdquo: '\u201d', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026' }[n] ?? m))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/\s+/g, '');

for (const [route, idx] of routes) {
  const html = fs.readFileSync(`dist${route}index.html`, 'utf8');
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1]))
    .find((s) => s['@type'] === 'FAQPage');
  const faqJson = ld.mainEntity[idx];
  const details = [...html.matchAll(/<details class="faq-item"[\s\S]*?<div class="faq-answer"[^>]*>([\s\S]*?)<\/div>\s*<\/details>/g)];
  const visible = details[idx][1];
  const a = clean(faqJson.acceptedAnswer.text);
  const b = clean(visible);
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  console.log(`\n=== ${route} #${idx}: ${faqJson.name}`);
  console.log(`schema  len=${a.length} visible len=${b.length} firstDiff=${i}`);
  console.log('schema :', JSON.stringify(a.slice(Math.max(0, i - 60), i + 80)));
  console.log('visible:', JSON.stringify(b.slice(Math.max(0, i - 60), i + 80)));
}