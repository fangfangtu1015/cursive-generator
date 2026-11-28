import fs from 'node:fs';
import path from 'node:path';

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  mdash: '—', ndash: '–', hellip: '…', times: '×', deg: '°',
  aacute: 'á', ccedil: 'ç', scaron: 'š', ccaron: 'č',
};
const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? m)
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/\s+/g, ' ')
  .trim();

const pages = [
  'cursive-tattoo-font-generator', 'names-in-cursive', 'cursive-name-generator',
  'cursive-font-generator', 'social-preview', 'signature-pad', 'love-in-cursive',
  'happy-birthday-in-cursive', 'font-compare', 'cursive-copy-paste',
  'cursive-font-finder', 'cursive-letters-generator', 'cursive-signature-generator',
  'cursive-worksheet', 'cursive-tools', 'cursive-alphabet',
  'blog/best-cursive-fonts-for-tattoos', 'blog/cursive-fonts-for-instagram-bio',
  'blog/cursive-vs-calligraphy', 'blog/cursive-writing-practice',
];

const isBlog = (p) => p.startsWith('blog/');

function elEnd(html, start, tag) {
  const re = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = start;
  let m, depth = 0;
  while ((m = re.exec(html))) {
    if (m[0][1] === '/') depth--; else depth++;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

function scriptEnd(html, from) {
  const s = html.indexOf('<script', from);
  if (s === -1) return from;
  const e = html.indexOf('</script>', s);
  return e === -1 ? from : e + 9;
}

function portWidgets(prose, slug) {
  let out = prose;
  const subs = [];
  if (slug === 'cursive-copy-paste') {
    const s = out.indexOf('<div class="tool" data-decoder');
    if (s > -1) {
      const e = scriptEnd(out, elEnd(out, s, 'div'));
      subs.push({ s, e, jsx: '<Decoder />' });
    }
  }
  if (slug === 'cursive-letters-generator') {
    const m = out.indexOf('<div class="tool" data-mono');
    if (m > -1) {
      const e = scriptEnd(out, elEnd(out, m, 'div'));
      subs.push({ s: m, e, jsx: '<Monogram heading="Monogram maker" initials="ER" size={180} overlap={12} />' });
    }
    const a = out.indexOf('<div class="abc-tool"');
    if (a > -1) {
      const e = scriptEnd(out, elEnd(out, a, 'div'));
      subs.push({ s: a, e, jsx: '<AlphabetPreview def="greatvibes" />' });
    }
  }
  subs.sort((x, y) => y.s - x.s);
  for (const x of subs) out = out.slice(0, x.s) + x.jsx + out.slice(x.e);
  return out;
}

function setProp(open, name, valueExpr) {
  const re = new RegExp(`(\\n\\s{2}${name}=)([\\s\\S]*?)(?=\\n\\s{2}[a-zA-Z]+=)`);
  if (re.test(open)) return open.replace(re, `$1${valueExpr}`);
  return open.replace(/\n>/, `\n  ${name}=${valueExpr}\n>`);
}

fs.mkdirSync('scripts/out/ported', { recursive: true });
for (const p of pages) {
  const srcFile = `src/pages/${p}.astro`;
  const src = fs.readFileSync(srcFile, 'utf8');
  const u = JSON.parse(fs.readFileSync(`scripts/out/user/${p.replace(/\//g, '_')}.json`, 'utf8'));
  const slug = p.split('/').pop();

  // 1. FAQ array
  const faqStart = src.indexOf('const faq = [');
  const fmRel = faqStart > -1 ? src.slice(faqStart).search(/\r?\n---\r?\n/) : -1;
  const fmClose = fmRel > -1 ? faqStart + fmRel : -1;
  const faqClose = faqStart > -1 ? src.indexOf('];', faqStart) : -1;
  if (faqStart === -1 || fmClose === -1) { console.log('SKIP faq', p); continue; }
  const faqEnd = faqClose > -1 && faqClose < fmClose ? faqClose + 2 : src.lastIndexOf(';', fmClose) + 1;
  const faqSrc = `const faq = ${JSON.stringify(u.faq, null, 2)};`;
  let out = src.slice(0, faqStart) + faqSrc + src.slice(faqEnd);

  // 2. Page opening tag props
  const po = out.indexOf('<Page');
  const poEnd = out.indexOf('>', po);
  let open = out.slice(po, poEnd + 1);
  if (!isBlog(p)) {
    let metaExpr = JSON.stringify(u.spec);
    open = setProp(open, 'eyebrow', '{' + JSON.stringify(decode(u.kicker)) + '}');
    open = setProp(open, 'h1', '{' + JSON.stringify(decode(u.h1)) + '}');
    open = setProp(open, 'lede', '{' + JSON.stringify(decode(u.lede)) + '}');
    open = setProp(open, 'meta', `{${metaExpr}}`);
  }
  out = out.slice(0, po) + open + out.slice(poEnd + 1);

  // 3. Tool slot + prose
  const fragS = out.indexOf('<Fragment slot="tool">');
  const fragE = out.indexOf('</Fragment>', fragS) + '</Fragment>'.length;
  const toolHtml = fragS > -1 ? out.slice(fragS, fragE) : '';
  const pageEnd = out.lastIndexOf('</Page>');
  const tail = out.slice(fragE, pageEnd);
  const trailStart = tail.search(/<script\b/);
  const trail = trailStart > -1 ? tail.slice(trailStart).trim() : '';

  let prose = u.proseRaw.trim();
  if (slug === 'cursive-tools') {
    // replace the tool-slot markup with the user's rewritten router cards
    const raw = fs.readFileSync('_user_dist_backup/cursive-tools/index.html', 'utf8');
    const m = raw.slice(raw.indexOf('<main'), raw.indexOf('</main>'));
    const a = m.indexOf('<div class="page-tool"');
    const b = m.indexOf('<div class="page-body"');
    const toolU = m.slice(a, b).replace(/^\s*<div class="page-tool"[^>]*>\s*<div class="wrap">/, '').replace(/<\/div>\s*<\/div>\s*$/, '');
    out = out.slice(0, fragS) + '<Fragment slot="tool">\n' + toolU.trim() + '\n  </Fragment>' + out.slice(fragE);
  } else {
    prose = portWidgets(prose, slug);
  }

  // tools page: tool slot replaced, prose unchanged from user
  const newBody = `\n${prose}\n${trail ? trail + '\n' : ''}`;
  const rebuilt = out.slice(0, fragS > -1 ? (slug === 'cursive-tools' ? out.indexOf('</Fragment>', fragS) + 11 : fragE) : out.indexOf('/>') + 2) + newBody + '</Page>\n';

  fs.writeFileSync(`scripts/out/ported/${p.replace(/\//g, '_')}.astro`, rebuilt);
  const leftOvers = [];
  if (/<script/.test(prose)) leftOvers.push('script');
  if (/[{}]/.test(prose)) leftOvers.push('brace');
  console.log(p.padEnd(42), 'proseKB=' + (prose.length / 1024).toFixed(1).padStart(5), 'faq=' + u.faq.length, 'toolslot=' + (slug === 'cursive-tools' ? 'static' : 'component'), leftOvers.length ? 'CHECK ' + leftOvers.join(',') : 'ok');
}