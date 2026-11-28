// Reads the tables we need straight out of each vendored TrueType file: unitsPerEm, measured
// cap and x-heights, ink box of individual letters, advance widths and the real cmap coverage.
// Nothing here is inferred from a font's marketing description.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function tables(buf) {
  const numTables = buf.readUInt16BE(4);
  const out = {};
  for (let i = 0; i < numTables; i++) {
    const off = 12 + i * 16;
    out[buf.toString('latin1', off, off + 4)] = { off: buf.readUInt32BE(off + 8), len: buf.readUInt32BE(off + 12) };
  }
  return out;
}

function parseCmap(buf, t) {
  const base = t.cmap.off;
  const n = buf.readUInt16BE(base + 2);
  let best = null;
  for (let i = 0; i < n; i++) {
    const pid = buf.readUInt16BE(base + 4 + i * 8);
    const eid = buf.readUInt16BE(base + 6 + i * 8);
    const sub = base + buf.readUInt32BE(base + 8 + i * 8);
    const fmt = buf.readUInt16BE(sub);
    const score = (pid === 3 && (eid === 10 || eid === 1)) || pid === 0 ? 2 : 0;
    if ((fmt === 4 || fmt === 6 || fmt === 12) && (!best || score > best.score)) best = { fmt, sub, score };
  }
  if (!best) return null;
  const { fmt, sub } = best;
  const map = new Map();
  if (fmt === 4) {
    const segX2 = buf.readUInt16BE(sub + 6);
    const endOff = sub + 14, startOff = endOff + segX2 + 2;
    const deltaOff = startOff + segX2, rangeOff = deltaOff + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const end = buf.readUInt16BE(endOff + s * 2);
      const start = buf.readUInt16BE(startOff + s * 2);
      const delta = buf.readInt16BE(deltaOff + s * 2);
      const ro = buf.readUInt16BE(rangeOff + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g;
        if (ro === 0) g = (c + delta) & 0xffff;
        else {
          const gi = rangeOff + s * 2 + ro + (c - start) * 2;
          if (gi + 1 >= buf.length) continue;
          const raw = buf.readUInt16BE(gi);
          g = raw === 0 ? 0 : (raw + delta) & 0xffff;
        }
        if (g) map.set(c, g);
      }
    }
  } else if (fmt === 12) {
    const nGroups = buf.readUInt32BE(sub + 12);
    for (let i = 0; i < nGroups; i++) {
      const o = sub + 16 + i * 12;
      const sc = buf.readUInt32BE(o), ec = buf.readUInt32BE(o + 4), sg = buf.readUInt32BE(o + 8);
      for (let c = sc; c <= ec; c++) map.set(c, sg + (c - sc));
    }
  } else {
    const first = buf.readUInt16BE(sub + 6), cnt = buf.readUInt16BE(sub + 8);
    for (let i = 0; i < cnt; i++) {
      const g = buf.readUInt16BE(sub + 10 + i * 2);
      if (g) map.set(first + i, g);
    }
  }
  return map;
}

// hmtx has no header of its own: the entry count lives in hhea.numberOfHMetrics, and only that
// many longHorMetric pairs follow. Every later glyph repeats the last advanceWidth and carries a
// bare int16 lsb, so reading a fixed 4-byte stride across numGlyphs walks off the end of the table.
function parseHmtx(buf, t, numberOfHMetrics, numGlyphs) {
  const count = Math.min(numberOfHMetrics, numGlyphs);
  const adv = new Map();
  for (let i = 0; i < count; i++) adv.set(i, buf.readUInt16BE(t.off + i * 4));
  const last = count > 0 ? adv.get(count - 1) : 0;
  for (let i = count; i < numGlyphs; i++) adv.set(i, last);
  return adv;
}

function locaReader(buf, locaOff, short) {
  return (g) => (short ? buf.readUInt16BE(locaOff + g * 2) * 2 : buf.readUInt32BE(locaOff + g * 4));
}

export function fontMetrics(file) {
  const path = file.startsWith('C:') || file.startsWith('/') ? file : join(ROOT, file);
  const buf = readFileSync(path);
  const t = tables(buf);
  const upem = buf.readUInt16BE(t.head.off + 18);
  const numGlyphs = t.maxp ? buf.readUInt16BE(t.maxp.off + 4) : 0;

  const loc = locaReader(buf, t.loca.off, buf.readInt16BE(t.head.off + 50) === 0);
  const glyfBase = t.glyf.off;
  const box = (g) => {
    const rel = loc(g);
    // loca holds numGlyphs + 1 offsets, so the final glyph still has a valid end marker.
    if (g >= numGlyphs || rel === loc(g + 1)) return null;
    const o = glyfBase + rel;
    return {
      contours: buf.readInt16BE(o),
      xMin: buf.readInt16BE(o + 2),
      yMin: buf.readInt16BE(o + 4),
      xMax: buf.readInt16BE(o + 6),
      yMax: buf.readInt16BE(o + 8),
    };
  };

  const os2Len = t['OS/2'] ? t['OS/2'].len : 0;
  const os2 = (o) => (os2Len >= o ? buf.readUInt16BE(t['OS/2'].off + o) : 0);
  const angle = t.post ? buf.readInt32BE(t.post.off + 4) / 65536 : 0;
  const cmap = parseCmap(buf, t);
  const glyphs = t.hmtx ? parseHmtx(buf, t.hmtx, buf.readUInt16BE(t.hhea.off + 34), numGlyphs) : new Map();
  const R = (v) => Math.round((v / upem) * 1000) / 1000;

  const gid = (ch) => cmap.get(ch.codePointAt(0));
  const has = (ch) => cmap.has(ch.codePointAt(0));
  const advOf = (ch) => { const g = gid(ch); return g == null ? null : R(glyphs.get(g) ?? 0); };
  const yMaxOf = (ch) => { const g = gid(ch); if (g == null) return null; const b = box(g); return b ? R(b.yMax) : null; };
  const yMinOf = (ch) => { const g = gid(ch); if (g == null) return null; const b = box(g); return b ? R(b.yMin) : null; };

  const ADV_CHARS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'abcdefghijklmnopqrstuvwxyz', ...'0123456789', ...' .,&-!?()\'":;/'];
  const adv = {};
  for (const c of ADV_CHARS) if (has(c)) adv[c] = advOf(c);

  // Left sidebearing is the ink's distance right of the origin; right sidebearing is what is
  // left over before the next origin. A negative right sidebearing is an exit stroke that runs
  // past the advance — which is exactly how a joining script font connects one letter to the next.
  const sb = {};
  for (const c of ADV_CHARS) {
    const g = gid(c);
    if (g == null) continue;
    const b = box(g);
    if (!b) continue;
    const raw = glyphs.get(g) ?? 0;
    sb[c] = { adv: R(raw), lsb: R(b.xMin), rsb: R(raw - b.xMax), top: R(b.yMax), bottom: R(b.yMin) };
  }

  return {
    unitsPerEm: upem,
    numGlyphs,
    glyphsMapped: cmap.size,
    capHeight: yMaxOf('H'),
    xHeight: yMaxOf('x'),
    ascenderHeight: yMaxOf('l'),
    descenderDepth: yMinOf('p'),
    hheaAsc: R(buf.readInt16BE(t.hhea.off + 4)),
    hheaDesc: R(buf.readInt16BE(t.hhea.off + 6)),
    lineGap: R(buf.readInt16BE(t.hhea.off + 8)),
    typoCap: R(os2(88)),
    typoX: R(os2(86)),
    italicAngle: Math.round(angle * 10) / 10,
    slantDegrees: Math.round(Math.abs(angle) * 10) / 10,
    usWeightClass: os2(4) || 400,
    adv,
    sb,
    coverage: {
      latin: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'].filter(has).length,
      marks: [...'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝÑØßæœÞĐŁŠŽĞŞıŘ'].filter(has).length,
      punctuation: [...'&.,:;!?"\'-–—()[]/*+€£$¥°ºª'].filter(has).length,
      ligatures: [...'ﬀﬁﬂ'].filter(has).length,
    },
  };
}
