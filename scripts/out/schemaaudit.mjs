import fs from 'node:fs';
import path from 'node:path';

const files = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : (e.name === 'index.html' ? [path.join(d, e.name)] : []));
walk('dist').forEach((f) => files.push(f));

let bad = 0;
for (const f of files) {
  const h = fs.readFileSync(f, 'utf8');
  const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const types = blocks.map((b) => b['@type']);
  const dated = blocks.filter((b) => b.datePublished && b.dateModified);
  const dateIssues = blocks.filter((b) => ['WebPage', 'WebApplication', 'BlogPosting'].includes(b['@type']) && !(b.datePublished && b.dateModified));
  const faqBlock = blocks.find((b) => b['@type'] === 'FAQPage');
  const visibleFaq = (h.match(/<details class="faq-item/g) || []).length;
  const schemaFaq = faqBlock ? faqBlock.mainEntity.length : 0;
  const qs = faqBlock ? faqBlock.mainEntity.map((q) => q.name) : [];
  const visibleQs = [...h.matchAll(/<span class="faq-q">([\s\S]*?)<\/span>/g)].map((m) => m[1]
    .replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').trim());
  const qMismatch = schemaFaq !== visibleFaq || qs.some((q, i) => q !== visibleQs[i]);
  const missing = [
    !/<link rel="canonical"/.test(h) && 'canonical',
    !/<meta name="robots" content="index, follow/.test(h) && 'robots',
    !/og:image:alt/.test(h) && 'og:image:alt',
    !/twitter:image:alt/.test(h) && 'twitter:image:alt',
    !/<link rel="sitemap"/.test(h) && 'sitemap-link',
    types.some((t) => ['WebPage', 'WebApplication', 'BlogPosting'].includes(t)) && dated.length === 0 && 'no-dates',
    dateIssues.length && 'partial-dates',
    qMismatch && `faq ${schemaFaq}/${visibleFaq}`,
  ].filter(Boolean);
  if (missing.length) { bad++; console.log(f.padEnd(52), missing.join(', ')); }
}
console.log(`\n${files.length - bad}/${files.length} pages pass schema/head audit`);