// Probes Google Fonts API for candidate cursive/script/handwriting families.
// Writes scripts/out/font-probe.json with: exists, latin woff2 url, ttf url, styles.
const CANDIDATES = [
  'Great Vibes','Alex Brush','Allura','Mr Dafoe','Sacramento','Yellowtail','Dancing Script',
  'Satisfy','Parisienne','Courgette','Pinyon Script','Tangerine','Pacifico','Kaushan Script',
  'Cookie','Lovers Quarrel','Montez','Calligraffitti','Marck Script','Nothing You Could Do',
  'Caveat','Kalam','Permanent Marker','Shadows Into Light','La Belle Aurore','Amatic SC',
  'Just Another Hand','Homemade Apple','Gloria Hallelujah','Indie Flower',"Architect's Daughter",
  'Cedarville Cursive','Nanum Pen Script','Reenie Beanie','Rock Salt','Waiting for the Sunrise',
  'Italianno','Mrs Saint Delafield','Rouge Script','Grand Hotel','Smokum','Fascinate','Fresca',
  'Yaqueline','Yuji Syuku','Klee One','Petit Formal Script','Herr Von Muellerhoff','Corinthia',
  'Sofia','Comme','Yellowtail','Water Brush','Waterfall','Petit Formal Script','Berkshire Swash',
  'Loved by the King','Stalemate','Rancho','Feather Script','Mynerve','Incised 900','Jim Nightshade',
  'David Libre','Gilda Display','Josefin Sans','Neucha','QuickSand','Marko One',
];
const seen = new Set();
const list = CANDIDATES.filter((c) => (seen.has(c) ? false : (seen.add(c), true)));
const MODERN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function css(url, ua) {
  try {
    const r = await fetch(url, { headers: ua ? { 'User-Agent': ua } : {}, signal: AbortSignal.timeout(25000) });
    return { ok: r.ok, status: r.status, body: r.ok ? await r.text() : '' };
  } catch (e) { return { ok: false, status: 0, body: String(e.message || e) }; }
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

const out = [];
for (const family of list) {
  const q = encodeURIComponent(family);
  const rec = { family, slug: slug(family) };
  // default 400 normal, latin subset only
  const a = await css(`https://fonts.googleapis.com/css2?family=${q}&subset=latin&display=swap`, MODERN);
  if (!a.ok) { rec.exists = false; out.push(rec); console.log(`MISS  ${family}`); continue; }
  rec.exists = true;
  const blocks = a.body.split('@font-face').slice(1);
  const faces = [];
  for (const b of blocks) {
    const url = (b.match(/url\((https:[^)]+)\)/) || [])[1];
    const wr = (b.match(/unicode-range:\s*([^;]+);/) || [])[1] || '';
    const style = (b.match(/font-style:\s*([^;]+);/) || [])[1];
    const weight = (b.match(/font-weight:\s*([^;]+);/) || [])[1];
    if (!url) continue;
    const isLatin = wr.includes('U+0000-00FF') || wr.includes('U+0000') || (wr.startsWith('U+') && !wr.includes('U+0102') && !wr.includes('U+0460') && !wr.includes('U+1EA0') && !wr.includes('U+0370') && !wr.includes('U+0590'));
    faces.push({ url, style, weight, latin: isLatin, range: wr.slice(0, 60) });
  }
  rec.faces = faces;
  rec.latinWoff2 = faces.filter((f) => f.latin);
  // probe extra weights + italic
  const probes = [];
  for (const spec of ['wght@400', 'wght@700', 'wght@600', 'wght@500', 'ital,wght@0,400', 'ital,wght@1,400', 'ital,wght@0,700']) {
    const p = await css(`https://fonts.googleapis.com/css2?family=${q}:${spec}&subset=latin`, MODERN);
    if (p.ok) probes.push(spec);
  }
  rec.axisProbes = probes;
  // ttf via v1 (no UA)
  const t = await css(`https://fonts.googleapis.com/css?family=${q}`, null);
  rec.ttfUrl = t.ok ? ((t.body.match(/url\((https:[^)]+\.ttf)\)/) || [])[1] || null) : null;
  out.push(rec);
  console.log(`OK    ${family}  latinFaces=${rec.latinWoff2.length} ttf=${rec.ttfUrl ? 'y' : 'n'} probes=${probes.join(',')}`);
}
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/font-probe.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(`\n${out.filter((o) => o.exists).length}/${list.length} available`);
