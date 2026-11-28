import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const rows = readFileSync(new URL('./out/UnicodeData.txt', import.meta.url), 'utf8')
  .split('\n').filter(Boolean).map((l) => l.split(';'));

const byName = new Map();
for (const r of rows) { const cp = parseInt(r[0], 16); byName.set(r[1], cp); }

// Scan candidate ranges: for each char, NFKD must collapse to the single ASCII letter.
function scan(predicates) {
  const res = {};
  for (const r of rows) {
    const cp = parseInt(r[0], 16);
    const inRange = (cp >= 0x1d400 && cp <= 0x1d7ff) || (cp >= 0x2100 && cp <= 0x214f) || (cp >= 0xff00 && cp <= 0xffef) || (cp >= 0x249c && cp <= 0x24ff);
    if (!inRange) continue;
    const ch = String.fromCodePoint(cp);
    const nf = ch.normalize('NFKD');
    if (nf.length !== 1 || !/[A-Za-z]/.test(nf)) continue;
    const letter = nf.toUpperCase();
    for (const [key, re] of Object.entries(predicates)) {
      if (re.test(r[1])) { (res[key] ??= {})[letter] = { cp, name: r[1], lower: nf === nf.toLowerCase() }; }
    }
  }
  return res;
}

const P = {
  mathBold:        /^MATHEMATICAL BOLD (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathItalic:      /^MATHEMATICAL ITALIC (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathBoldItalic:  /^MATHEMATICAL BOLD ITALIC (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathScript:      /^MATHEMATICAL SCRIPT (CAPITAL|SMALL LETTER) [A-Z]$/,
  altScript:       /^(SCRIPT|CURLY) (CAPITAL|SMALL( LETTER)?) [A-Z]$/,
  mathBoldScript:  /^MATHEMATICAL BOLD SCRIPT (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathFraktur:     /^MATHEMATICAL FRAKTUR (CAPITAL|SMALL LETTER) [A-Z]$/,
  altBlackletter:  /^BLACK-LETTER (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathBoldFraktur: /^MATHEMATICAL BOLD FRAKTUR (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathDoubleStruck:/^MATHEMATICAL DOUBLE-STRUCK (CAPITAL|SMALL LETTER) [A-Z]$/,
  altDoubleStruck: /^DOUBLE-STRUCK (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathSans:        /^MATHEMATICAL SANS-SERIF (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathSansBold:    /^MATHEMATICAL SANS-SERIF BOLD (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathSansItalic:  /^MATHEMATICAL SANS-SERIF ITALIC (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathSansBoldIt:  /^MATHEMATICAL SANS-SERIF BOLD ITALIC (CAPITAL|SMALL LETTER) [A-Z]$/,
  mathMono:        /^MATHEMATICAL MONOSPACE (CAPITAL|SMALL LETTER) [A-Z]$/,
  fullwidth:       /^FULLWIDTH LATIN (CAPITAL|SMALL) LETTER [A-Z]$/,
  circledCap:      /^CIRCLED LATIN CAPITAL LETTER [A-Z]$/,
  circledLow:      /^CIRCLED LATIN SMALL LETTER [A-Z]$/,
  parenLow:        /^PARENTHESIZED LATIN SMALL LETTER [A-Z]$/,
  negCircledCap:   /^NEGATIVE CIRCLED LATIN CAPITAL LETTER [A-Z]$/,
  negSquaredCap:   /^NEGATIVE SQUARED LATIN CAPITAL LETTER [A-Z]$/,
};
const S = scan(P);
for (const [k, v] of Object.entries(S)) {
  const cap = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((L) => !v[L] || !v[L].lower);
  const low = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((L) => !v[L.toUpperCase()] || v[L.toUpperCase()].lower);
  const total = Object.keys(v).length;
  console.log(`${k.padEnd(18)} found=${String(total).padEnd(3)} capsMissing=${cap.join('') || '-'}  lowersMissing=${low.join('') || '-'}`);
}
// Show every distinct name family present for ambiguous ones
for (const k of ['altScript', 'altBlackletter', 'altDoubleStruck']) {
  console.log(`\n--- ${k} ---`);
  for (const [L, o] of Object.entries(S[k] || {})) console.log(`  ${L}: U+${o.cp.toString(16).toUpperCase().padStart(4,'0')} ${o.name}`);
}
// Small caps sweep across the whole planeglyph set
console.log('\n--- LATIN LETTER SMALL CAPITAL ---');
const sc = {};
for (const r of rows) {
  const m = r[1].match(/^LATIN (?:LETTER SMALL CAPITAL|SMALL LETTER CAPITAL) ([A-Z])$/);
  if (m) sc[m[1]] = parseInt(r[0], 16);
  const m2 = r[1].match(/^LATIN SMALL CAPITAL LETTER ([A-Z])$/);
  if (m2) sc[m2[1]] = parseInt(r[0], 16);
}
console.log(Object.entries(sc).map(([L, cp]) => `${L}=U+${cp.toString(16).toUpperCase()}`).join(' '));
console.log('missing small caps:', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((L) => !sc[L]).join(''));
