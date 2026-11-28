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

const stripOuter = (s) => s.replace(/^\s*<[^>]+>/, '').replace(/<\/[a-z]+>\s*$/, '').trim();
const text = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&mdash;/g, '—')
  .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
  .replace(/&times;/g, '×').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&hellip;/g, '…')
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
  const tool = toolS >= 0 ? main.slice(toolS, bodyS) : '';
  const prose = proseS >= 0 && faqS > proseS ? stripOuter(main.slice(proseS, faqS)) : (proseS >= 0 && relS > proseS ? stripOuter(main.slice(proseS, relS)) : '');
  const faqHtml = faqS >= 0 ? main.slice(faqS, relS > faqS ? relS : undefined) : '';
  const relHtml = relS >= 0 ? main.slice(relS) : '';

  let proseClean = prose;
  // Worksheet source double-wrapped the prose div; drop the duplicate wrapper.
  if (/^<div class="prose"[^>]*>/.test(proseClean) && proseClean.endsWith('</div>')) {
    proseClean = stripOuter(proseClean);
  }

  const faq = [];
  const dRe = /<details class="faq-item[^"]*"[^>]*>/gi;
  let d;
  while ((d = dRe.exec(faqHtml))) {
    const chunk = faqHtml.slice(d.index);
    const q = chunk.match(/<span class="faq-q">([\s\S]*?)<\/span>/i);
    const a = chunk.match(/<div class="faq-answer"[^>]*>([\s\S]*?)<\/div>\s*<\/details>/i)
      || chunk.match(/<div class="faq-answer"[^>]*>([\s\S]*?)<\/details>/i);
    faq.push({ q: q ? q[1].trim() : '', a: a ? a[1].trim() : '' });
  }
  const faqHeading = (faqHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || [, ''])[1].trim();

  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [, ''])[1].trim();
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
  const kicker = (hero.match(/<p class="kicker">([\s\S]*?)<\/p>/) || [, ''])[1].trim();
  const h1 = (hero.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, ''])[1].trim();
  const lede = (hero.match(/<p class="page-lede">([\s\S]*?)<\/p>/) || [, ''])[1].trim();
  const specM = hero.match(/<ul class="spec">([\s\S]*?)<\/ul>/);
  const spec = specM ? [...specM[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1].trim()) : [];

  return {
    title, desc, kicker, h1, lede, spec,
    heroText: text(hero), toolText: text(tool),
    proseRaw: proseClean, proseText: text(proseClean),
    faqHeading, faq, faqText: faq.map((f) => text(f.q) + ' ' + text(f.a)).join('\n') + ' ' + text(faqHeading),
    relatedText: text(relHtml),
  };
}

fs.mkdirSync('scripts/out/user', { recursive: true });
for (const r of routes) {
  const u = extract(path.join('_user_dist_backup', r, 'index.html'));
  const s = extract(path.join('dist', r, 'index.html'));
  const name = r.replace(/\//g, '_');
  fs.writeFileSync(path.join('scripts/out/user', name + '.json'), JSON.stringify(u, null, 1));
  const changed = ['heroText', 'toolText', 'proseText', 'faqText', 'relatedText', 'title', 'desc']
    .filter((k) => u[k] !== s[k]);
  console.log(r.padEnd(42), 'faq=' + String(u.faq.length).padEnd(2), 'proseKB=' + String((u.proseRaw.length / 1024).toFixed(1)).padEnd(6), 'changed=' + changed.join(','));
}