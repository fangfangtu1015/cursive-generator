// Vendors the 28 cursive families locally: latin woff2 for display, TTF for SVG export,
// plus authoritative METADATA.pb (designer / licence / date added) from google/fonts.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'scripts/out/meta');
mkdirSync(CACHE, { recursive: true });
mkdirSync(join(ROOT, 'public/fonts/woff2'), { recursive: true });
mkdirSync(join(ROOT, 'public/fonts/ttf'), { recursive: true });

const MODERN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// family -> [slug, group]
const FAMILIES = [
  ['Great Vibes', 'signature'], ['Alex Brush', 'signature'], ['Allura', 'signature'],
  ['Mr Dafoe', 'signature'], ['Sacramento', 'signature'], ['Pinyon Script', 'signature'],
  ['Yellowtail', 'signature'],
  ['Dancing Script', 'classic'], ['Satisfy', 'classic'], ['Parisienne', 'classic'],
  ['Courgette', 'classic'], ['Marck Script', 'classic'], ['Cedarville Cursive', 'classic'],
  ['Mynerve', 'classic'],
  ['Tangerine', 'calligraphy'], ['Italianno', 'calligraphy'], ['Mrs Saint Delafield', 'calligraphy'],
  ['Lovers Quarrel', 'calligraphy'], ['Petit Formal Script', 'calligraphy'],
  ['Herr Von Muellerhoff', 'calligraphy'], ['Grand Hotel', 'calligraphy'],
  ['Pacifico', 'modern'], ['Caveat', 'modern'], ['Permanent Marker', 'modern'],
  ['Rock Salt', 'modern'], ['Kaushan Script', 'modern'], ['Indie Flower', 'modern'],
  ['Cookie', 'modern'],
];

async function get(url, opts = {}, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(40000) });
      if (r.ok || r.status === 400 || r.status === 404) return r;
    } catch (e) { /* retry */ }
    await new Promise((res) => setTimeout(res, 400 * (i + 1)));
  }
  throw new Error(`failed ${url}`);
}

async function githubMeta(slug) {
  const f = join(CACHE, `${slug}.pb`);
  if (existsSync(f)) return readFileSync(f, 'utf8');
  for (const dir of ['ofl', 'apache']) {
    const r = await get(`https://api.github.com/repos/google/fonts/contents/${dir}/${slug}/METADATA.pb`,
      { headers: { 'User-Agent': 'cursive-site-build', Accept: 'application/vnd.github+json' } });
    if (!r.ok) continue;
    const j = await r.json();
    if (!j.content) continue;
    const txt = Buffer.from(j.content, 'base64').toString('utf8');
    writeFileSync(f, txt);
    return txt;
  }
  return null;
}

function parseMeta(pb) {
  const top = (k) => (pb.match(new RegExp(`^${k}: "(.*?)"`, 'm')) || [])[1];
  const fonts = [];
  for (const blk of pb.split('fonts {').slice(1)) {
    const body = blk.split('}')[0];
    const g = (k) => (body.match(new RegExp(`${k}: "?([\\w. -]+?)"?\\s*(?:\n|$)`)) || [])[1];
    fonts.push({ name: g('name'), style: g('style'), weight: +(g('weight') || 400), filename: g('filename'), postScript: g('post_script_name'), fullName: g('full_name') });
  }
  const subsets = [...pb.split('subsets:').slice(1)].map((s) => s.match(/^\s*"([^"]+)"/)?.[1]).filter(Boolean);
  const catByBlk = {};
  for (const blk of pb.split('fonts {').slice(1)) catByBlk[`${blk.match(/style:\s*"(\w+)"/)?.[1]}-${blk.match(/weight:\s*(\d+)/)?.[1]}`] = true;
  return {
    family: top('name'), designer: top('designer'), license: top('license'),
    category: top('category'), dateAdded: top('date_added'), fonts, subsets, keys: Object.keys(catByBlk),
    sourceRepo: (pb.match(/repository_url: "(.*?)"/) || [])[1] || null,
  };
}

function facesFromCss(css) {
  const out = [];
  for (const b of css.split('@font-face').slice(1)) {
    const url = (b.match(/url\((https:[^)]+)\)/) || [])[1];
    if (!url) continue;
    out.push({
      url,
      style: (b.match(/font-style:\s*([^;]+);/) || [])[1],
      weight: (b.match(/font-weight:\s*([^;]+);/) || [])[1],
      range: (b.match(/unicode-range:\s*([^;]+);/) || [])[1] || '',
    });
  }
  return out;
}

const results = [];
for (const [family, group] of FAMILIES) {
  const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const pb = await githubMeta(slug);
  const meta = pb ? parseMeta(pb) : null;
  const q = encodeURIComponent(family);
  // 400 normal + italics; add bold where the family carries it
  const specs = ['', ':wght@700'];
  const faces = [];
  for (const s of specs) {
    const r = await get(`https://fonts.googleapis.com/css2?family=${q}${s}`, { headers: { 'User-Agent': MODERN } });
    if (r.ok) faces.push(...facesFromCss(await r.text()));
  }
  const seenFace = new Set();
  const isLatin = (f) => f.range.startsWith('U+0000-00FF');
  const isLatinExt = (f) => f.range.startsWith('U+0100-');
  const keep = (f) => (isLatin(f) || isLatinExt(f)) && !seenFace.has(`${f.style}-${f.weight}-${isLatin(f) ? 'l' : 'x'}`) && seenFace.add(`${f.style}-${f.weight}-${isLatin(f) ? 'l' : 'x'}`);
  const latin = faces.filter(keep);
  const ttfRes = await get(`https://fonts.googleapis.com/css?family=${q}`, { headers: {} });
  const ttfCss = ttfRes.ok ? await ttfRes.text() : '';
  let ttfs = facesFromCss(ttfCss);
  if (ttfs.some((f) => f.range)) ttfs = ttfs.filter((f) => !f.range || f.range.startsWith('U+0000-00FF'));

  const files = [];
  for (const f of latin) {
    const wtag = /\s/.test(String(f.weight || '')) ? 'var' : String(f.weight || '400');
    const subset = isLatin(f) ? 'latin' : 'latin-ext';
    const name = `${slug}-${f.style || 'normal'}-${wtag}-${subset}.woff2`;
    const buf = Buffer.from(await (await get(f.url)).arrayBuffer());
    writeFileSync(join(ROOT, 'public/fonts/woff2', name), buf);
    files.push({ kind: 'woff2', style: f.style, weight: f.weight, name, bytes: buf.length, range: f.range, subset });
  }
  const ttfFiles = [];
  for (const f of ttfs) {
    const name = `${slug}-${f.style || 'normal'}-${f.weight || '400'}.ttf`;
    const buf = Buffer.from(await (await get(f.url)).arrayBuffer());
    writeFileSync(join(ROOT, 'public/fonts/ttf', name), buf);
    ttfFiles.push({ kind: 'ttf', style: f.style, weight: f.weight, name, bytes: buf.length });
  }
  results.push({ family, slug, group, meta, files, ttfFiles });
  console.log(`${family.padEnd(22)} woff2=${files.map((f) => `${f.weight}${f.style === 'italic' ? 'i' : ''}:${(f.bytes / 1024).toFixed(0)}k`).join(' ')} | ttf=${ttfFiles.length} | ${meta ? `${meta.designer} / ${meta.license} / ${meta.category} / ${meta.dateAdded}` : 'NO METADATA'}`);
}

writeFileSync(join(CACHE, '_raw.json'), JSON.stringify(results, null, 1));
const woffKb = results.reduce((a, r) => a + r.files.reduce((x, f) => x + f.bytes, 0), 0) / 1024;
const ttfKb = results.reduce((a, r) => a + r.ttfFiles.reduce((x, f) => x + f.bytes, 0), 0) / 1024;
console.log(`\n${results.length} families. woff2 total ${(woffKb / 1024).toFixed(2)} MB, ttf total ${(ttfKb / 1024).toFixed(2)} MB`);
console.log('missing metadata:', results.filter((r) => !r.meta).map((r) => r.family).join(', ') || 'none');
