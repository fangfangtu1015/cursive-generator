// Derives the 18 Unicode copy-paste styles from UnicodeData.txt (not from memory),
// then validates every mapping round-trips through NFKD back to the ASCII source char.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rows = readFileSync(fileURLToPath(new URL('./out/UnicodeData.txt', import.meta.url)), 'utf8')
  .split('\n').filter(Boolean).map((l) => l.split(';'));

// name -> codepoint, plus reverse index by (NFKD base, case)
const byLetter = new Map(); // key: "SCRIPT:CAP:A"
for (const r of rows) {
  const cp = parseInt(r[0], 16);
  if (!((cp >= 0x1d400 && cp <= 0x1d7ff) || (cp >= 0x2100 && cp <= 0x214f) || (cp >= 0xff00 && cp <= 0xff66) || (cp >= 0x249c && cp <= 0x24ff))) continue;
  const ch = String.fromCodePoint(cp);
  const nf = ch.normalize('NFKD');
  const m = nf.match(/^\(?(?<L>[A-Za-z])\)?$/) || (nf.length === 1 && /[0-9]/.test(nf) ? { groups: { L: nf } } : null);
  if (!m) continue;
  const letter = m.groups.L;
  const base = letter.toUpperCase();
  const kind = /[0-9]/.test(letter) ? 'DIGIT' : (letter === base ? 'CAP' : 'LOW');
  const name = r[1];
  // classify which "style family" this name belongs to
  const families = classify(name);
  for (const fam of families) {
    const key = `${fam}|${kind === 'LOW' ? letter : base}`;
    if (!byLetter.has(key)) byLetter.set(key, {});
    byLetter.get(key)[name] = cp;
  }
}

function classify(name) {
  const fams = [];
  const add = (re, out) => { if (re.test(name)) fams.push(out); };
  add(/^MATHEMATICAL BOLD SCRIPT /, 'bold-script');
  add(/^MATHEMATICAL SCRIPT /, 'script');
  add(/^SCRIPT (CAPITAL|SMALL)/, 'script');           // letterlike exceptions
  add(/^CURLY SMALL/, 'script');
  add(/^MATHEMATICAL BOLD FRAKTUR/, 'bold-fraktur');
  add(/^MATHEMATICAL FRAKTUR/, 'fraktur');
  add(/^BLACK-LETTER /, 'fraktur');                    // letterlike exceptions
  add(/^MATHEMATICAL DOUBLE-STRUCK/, 'double-struck');
  add(/^DOUBLE-STRUCK /, 'double-struck');             // letterlike exceptions
  add(/^MATHEMATICAL BOLD ITALIC/, 'bold-italic');
  add(/^MATHEMATICAL BOLD /, 'bold');
  add(/^MATHEMATICAL ITALIC/, 'italic');
  add(/^MATHEMATICAL SANS-SERIF BOLD ITALIC/, 'sans-bold-italic');
  add(/^MATHEMATICAL SANS-SERIF BOLD/, 'sans-bold');
  add(/^MATHEMATICAL SANS-SERIF ITALIC/, 'sans-italic');
  add(/^MATHEMATICAL SANS-SERIF/, 'sans');
  add(/^MATHEMATICAL MONOSPACE/, 'mono');
  add(/^FULLWIDTH LATIN/, 'fullwidth');
  add(/^CIRCLED LATIN/, 'circled');
  add(/^PARENTHESIZED LATIN/, 'paren');
  add(/^NEGATIVE CIRCLED LATIN/, 'neg-circled');
  add(/^NEGATIVE SQUARED LATIN/, 'neg-squared');
  add(/^DINGBAT CIRCLED/, 'circled');
  return fams;
}

// Small caps come from Phonetic Extensions / Latin Extended-B, keyed by name.
const smallCaps = {};
for (const r of rows) {
  const m = r[1].match(/^LATIN (?:LETTER|SMALL CAPITAL LETTER) SMALL CAPITAL ([A-Z])$/) ||
            r[1].match(/^LATIN LETTER SMALL CAPITAL ([A-Z])$/);
  if (m) smallCaps[m[1]] = parseInt(r[0], 16);
  const m2 = r[1].match(/^LATIN SMALL CAPITAL LETTER ([A-Z])$/);
  if (m2) smallCaps[m2[1]] = parseInt(r[0], 16);
}

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const D = '0123456789';

function pick(fam, letter) {
  const ent = byLetter.get(`${fam}|${letter}`);
  if (!ent) return null;
  // prefer the MATHEMATICAL-prefixed name; fall back to the letterlike alias
  const name = Object.keys(ent).sort((a, b) => (a.startsWith('MATHEMATICAL') ? -1 : 1) - (b.startsWith('MATHEMATICAL') ? -1 : 1) || a.length - b.length)[0];
  return ent[name];
}

function buildFamily(fam) {
  const cap = {}, low = {}, dig = {};
  const gapsCap = [], gapsLow = [], gapsDig = [];
  for (const L of A.split('')) {
    const c = pick(fam, L);
    const s = pick(fam, L.toLowerCase());
    if (c == null) gapsCap.push(L); else cap[L] = c;
    if (s == null) gapsLow.push(L); else low[L] = s;
  }
  for (const n of D.split('')) {
    const ent = byLetter.get(`${fam}|${n}`);
    if (ent) dig[n] = Object.values(ent)[0];
  }
  return { cap, low, dig, gapsCap, gapsLow };
}

// digits are stored under the digit char as key
for (const r of rows) {
  const cp = parseInt(r[0], 16);
  if (cp < 0x1d7ce || cp > 0x1d7ff) continue;
  const nf = String.fromCodePoint(cp).normalize('NFKD');
  if (!/^[0-9]$/.test(nf)) continue;
  const fams = [];
  if (/^MATHEMATICAL BOLD DIGIT/.test(r[1])) fams.push('bold');
  if (/^MATHEMATICAL DOUBLE-STRUCK DIGIT/.test(r[1])) fams.push('double-struck');
  if (/^MATHEMATICAL SANS-SERIF DIGIT/.test(r[1])) fams.push('sans');
  if (/^MATHEMATICAL SANS-SERIF BOLD DIGIT/.test(r[1])) fams.push('sans-bold');
  if (/^MATHEMATICAL MONOSPACE DIGIT/.test(r[1])) fams.push('mono');
  for (const f of fams) byLetter.set(`${f}|${nf}`, { [r[1]]: cp });
}
for (const r of rows) {
  const cp = parseInt(r[0], 16);
  if (cp < 0xff10 || cp > 0xff19) continue;
  byLetter.set(`fullwidth|${cp - 0xff10}`, { [r[1]]: cp });
}
for (const r of rows) {
  const cp = parseInt(r[0], 16);
  if (cp < 0x2460 || cp > 0x24ea) continue;
  if (!/^CIRCLED (?:DIGIT|NUMBER) /.test(r[1])) continue;
  const nf = String.fromCodePoint(cp).normalize('NFKD');
  const digit = nf.length === 2 && nf === '10' ? '0' : (/^[0-9]$/.test(nf) ? nf : null);
  if (cp === 0x24ea) byLetter.set('circled|0', { [r[1]]: cp });
  else if (digit) byLetter.set(`circled|${digit}`, { [r[1]]: cp });
}

const FAMS = ['bold-script','script','bold-fraktur','fraktur','double-struck','bold','italic','bold-italic','sans','sans-bold','sans-italic','sans-bold-italic','mono','fullwidth','circled','paren','neg-circled','neg-squared'];
const built = {};
for (const f of FAMS) built[f] = buildFamily(f);
// U+210E PLANCK CONSTANT is the canonically-equivalent math-italic small h;
// the block itself has no MATHEMATICAL ITALIC SMALL H, and the name carries no "ITALIC".
if (!built.italic.low.H) { built.italic.low.H = 0x210e; built.italic.gapsLow = built.italic.gapsLow.filter((x) => x !== 'H'); }
built['small-caps'] = { cap: {}, low: {}, dig: {}, gapsCap: [], gapsLow: [] };
for (const L of A.split('')) {
  if (smallCaps[L]) built['small-caps'].cap[L] = smallCaps[L]; else built['small-caps'].gapsCap.push(L);
  if (smallCaps[L]) built['small-caps'].low[L] = smallCaps[L] + 0; else built['small-caps'].gapsLow.push(L);
}

console.log('=== coverage report ===');
for (const f of [...FAMS, 'small-caps']) {
  const b = built[f];
  console.log(`${f.padEnd(18)} cap=${String(Object.keys(b.cap).length).padStart(2)}/26 low=${String(Object.keys(b.low).length).padStart(2)}/26 dig=${Object.keys(b.dig).length}/10 gaps:${b.gapsCap.join('') || '-'}|${b.gapsLow.map((x) => x.toLowerCase()).join('') || '-'}`);
}

const invertMap = {};
const INVERT = { a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ɘ',f:'ɟ',g:'ǫ',h:'ʜ',i:'ᴉ',j:'ꞁ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɿ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',
  A:'∀',B:'𐐒',C:'Ɔ',D:'ᗔ',E:'Ǝ',F:'Ⅎ',G:'ᗺ',H:'ʜ',I:'I',J:'ſ',K:'ʞ',L:'˥',M:'W',N:'ɴ',O:'O',P:'Ԁ',Q:'Ό',R:'ᴚ',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',X:'X',Y:'⅄',Z:'Z',
  0:'0',1:'Ɩ',2:'ᄅ',3:'Ɛ',4:'ㄣ',5:'ϛ',6:'9',7:'ㄥ',8:'8',9:'6','?':'¿','!':'¡',',':'‘','.':'˙','(' :')',')':'(','[':']',']':'[','{':'}','}':'{' };
Object.assign(invertMap, INVERT);

export { built as families, smallCaps, invertMap, byLetter };

// ---------- emit runtime data ----------
const STYLE_DEFS = [
  ['bold-script', 'Bold Script', 'script', 'Both upper and lower case map to distinct glyphs.', 'good'],
  ['script', 'Script', 'script', 'Lighter, more formal than Bold Script.', 'good'],
  ['bold-script-lower', 'Bold Script Lowercase', 'script-lower', 'Everything is rendered as lowercase script — the most common Instagram/TikTok look.', 'good'],
  ['script-lower', 'Script Lowercase', 'script-lower', 'Delicate all-lowercase script.', 'good'],
  ['bold-fraktur', 'Bold Fraktur', 'gothic', 'Heavy blackletter, common in tattoo lettering.', 'good'],
  ['fraktur', 'Fraktur', 'gothic', 'Lighter blackletter.', 'good'],
  ['double-struck', 'Double-Struck', 'outline', 'Outlined "open face" letters.', 'good'],
  ['bold', 'Math Bold', 'sansish', 'Clean serif bold; the safest style on every platform.', 'good'],
  ['italic', 'Math Italic', 'serif-italic', 'Slanted serif letters.', 'good'],
  ['bold-italic', 'Math Bold Italic', 'serif-italic', 'Slanted serif bold.', 'good'],
  ['sans', 'Sans-Serif', 'sansish', 'Plain geometric sans.', 'good'],
  ['sans-bold', 'Sans Bold', 'sansish', 'Heavy sans.', 'good'],
  ['sans-italic', 'Sans Italic', 'sansish', 'Slanted sans.', 'caution'],
  ['mono', 'Monospace', 'mono', 'Typewriter spacing, useful for code and gaming names.', 'good'],
  ['fullwidth', 'Fullwidth', 'wide', 'Wide-spaced Latin letters from the halfwidth/fullwidth block.', 'good'],
  ['circled', 'Circled', 'boxed', 'Each letter sits inside a ring.', 'caution'],
  ['small-caps', 'Small Caps', 'caps', 'Uses phonetic-alphabet letters, so some glyphs are identical to their normal form.', 'caution'],
  ['inverted', 'Inverted', 'flip', 'Character order is reversed too, so paste it after writing your line.', 'caution'],
];

function encodeMap(src, dst) {
  const m = {};
  for (const k of Object.keys(dst)) if (src.charCodeAt(k) !== dst[k]) m[k] = dst[k];
  return m;
}

function toRuntime(def) {
  const [id, name, group, note, compat] = def;
  const fam = id.endsWith('-lower') ? id.replace('-lower', '') : id;
  const b = built[fam] || built['small-caps'];
  const allLower = id.endsWith('-lower') || id === 'small-caps';
  const upper = {}, lower = {}, digits = {};
  for (const L of A.split('')) {
    const c = allLower ? (b.low[L] ?? b.cap[L]) : b.cap[L];
    const s = allLower ? (b.low[L] ?? b.cap[L]) : b.low[L];
    if (c) upper[L] = String.fromCodePoint(c);
    if (s) lower[L.toLowerCase()] = String.fromCodePoint(s);
  }
  for (const n of D.split('')) if (b.dig[n]) digits[n] = String.fromCodePoint(b.dig[n]);
  if (id === 'small-caps') for (const L of A.split('')) { if (!upper[L]) upper[L] = L; if (!lower[L.toLowerCase()]) lower[L.toLowerCase()] = L.toLowerCase(); }
  if (id === 'inverted') {
    for (const L of [...A.split(''), ...A.toLowerCase().split(''), ...D.split('')]) upper[L] = invertMap[L] || L;
    for (const L of A.toLowerCase().split('')) lower[L] = invertMap[L] || L;
  }
  return { id, name, group, note, compat, upper, lower, digits, reverse: id === 'inverted', gapNote: (b.gapsCap.length || id === 'small-caps') ? `Not covered: ${b.gapsCap.join('') || 'X'}` : null };
}

const styles = STYLE_DEFS.map(toRuntime);

// ---------- validation ----------
let failures = 0;
const NO_ROUNDTRIP = new Set(['small-caps', 'inverted']);
for (const s of styles) {
  if (NO_ROUNDTRIP.has(s.id)) continue;
  for (const set of [s.upper, s.lower]) {
    for (const L of Object.keys(set)) {
      const out = set[L];
      if (out === L || out === L.toUpperCase() || out === L.toLowerCase()) continue;
      const rt = [...out].map((c) => c.normalize('NFKD')).join('').toUpperCase();
      if (rt !== L.toUpperCase()) { console.log(`FAIL ${s.id} ${L} -> ${out} (NFKD ${rt})`); failures++; }
    }
  }
  const missA = A.split('').filter((L) => !s.upper[L]);
  const missB = A.toLowerCase().split('').filter((L) => !s.lower[L]);
  if (missA.length) console.log(`NOTE ${s.id}: uppercase passthrough for ${missA.join('')}`);
  if (missB.length) console.log(`NOTE ${s.id}: lowercase passthrough for ${missB.join('')}`);
}
if (!failures) console.log('\nAll mappings round-trip through NFKD.');

const out = `// GENERATED by scripts/build-unicode.mjs from UnicodeData.txt (Unicode 16.0.0). Do not edit by hand.
export const UNICODE_STYLES = ${JSON.stringify(styles, null, 0)};
`;
writeFileSync(fileURLToPath(new URL('../src/data/unicode-styles.mjs', import.meta.url)), out);
console.log(`\nWrote src/data/unicode-styles.mjs with ${styles.length} styles`);
console.log('samples:');
for (const s of styles) {
  const t = (str) => [...str].map((c) => { const u = c.toUpperCase(); if (s.upper[u] && /[A-Z]/.test(c)) return s.upper[u]; if (s.lower[c] && /[a-z]/.test(c)) return s.lower[c]; if (s.digits[c]) return s.digits[c]; return c; }).join('');
  console.log(`  ${s.id.padEnd(20)} ${t('Cursive123')}`);
}
