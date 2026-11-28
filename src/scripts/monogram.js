import { ensureFont, download, ttfBase64, toast, slug } from './cursive.mjs';

const n = (v) => Math.round(v * 100) / 100;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ctxProbe = document.createElement('canvas').getContext('2d');

function layout(chars, family, weight, size, shift) {
  ctxProbe.font = `${weight} ${size}px "${family}", cursive`;
  let x = 0;
  const parts = chars.map((c) => {
    const at = x;
    const m = ctxProbe.measureText(c);
    x += m.width - shift;
    return {
      c,
      x: at,
      left: at - (m.actualBoundingBoxLeft ?? 0),
      right: at + (m.actualBoundingBoxRight ?? m.width),
      top: -(m.actualBoundingBoxAscent ?? size * 0.7),
      bottom: m.actualBoundingBoxDescent ?? size * 0.2,
    };
  });
  return {
    parts,
    ink: {
      left: Math.min(...parts.map((p) => p.left)),
      right: Math.max(...parts.map((p) => p.right)),
      top: Math.min(...parts.map((p) => p.top)),
      bottom: Math.max(...parts.map((p) => p.bottom)),
    },
  };
}

function frameShapes(shape, cx, cy, r) {
  if (shape === 'square') return [{ type: 'rect', x: cx - r, y: cy - r, w: r * 2, h: r * 2 }];
  if (shape === 'double') return [{ type: 'circle', cx, cy, r }, { type: 'circle', cx, cy, r: r * 0.86 }];
  if (shape === 'ring') return [{ type: 'circle', cx, cy, r }];
  return [];
}

async function compose(state) {
  const chars = [...state.text.toUpperCase()].filter((c) => /[A-Z0-9]/.test(c));
  if (!chars.length) return null;
  const { family, ttf } = state.font;
  const weight = state.font.weight || '400';
  await ensureFont(family, weight, state.size);
  const shift = (state.overlap / 100) * state.size;
  const L = layout(chars, family, weight, state.size, shift);
  // Where the ink of neighbouring initials would meet, measured with no overlap at all.
  // A negative budget means the glyphs already collide before any tracking is applied.
  const flat = shift === 0 ? L : layout(chars, family, weight, state.size, 0);
  let budget = Infinity;
  for (let i = 0; i + 1 < flat.parts.length; i++) {
    budget = Math.min(budget, (flat.parts[i + 1].left) - flat.parts[i].right);
  }
  const inkW = L.ink.right - L.ink.left;
  const inkH = L.ink.bottom - L.ink.top;
  const stroke = Math.max(1.5, state.size * 0.016);
  const pad = state.shape === 'none' ? state.size * 0.14 : state.size * 0.24;
  const frameR = Math.max(inkW, inkH) / 2 + pad;
  const side = Math.ceil(frameR * 2 + stroke * 2);
  const cx = side / 2;
  // Centre the drawn ink, not the em box — several of these families have ink well outside
  // one em, and a baseline placed from the font metrics alone sits off-centre.
  const dx = cx - (L.ink.left + inkW / 2);
  const baseline = cx - (L.ink.top + L.ink.bottom) / 2;
  const shapes = frameShapes(state.shape, cx, cx, frameR);

  const canvas = document.createElement('canvas');
  const scale = 3;
  canvas.width = side * scale;
  canvas.height = side * scale;
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  g.fillStyle = state.color;
  g.strokeStyle = state.color;
  g.lineWidth = stroke;
  g.font = `${weight} ${state.size}px "${family}", cursive`;
  g.textBaseline = 'alphabetic';
  for (const f of shapes) {
    if (f.type === 'circle') { g.beginPath(); g.arc(f.cx, f.cy, f.r - stroke / 2, 0, Math.PI * 2); g.stroke(); }
    else { g.strokeRect(f.x + stroke / 2, f.y + stroke / 2, f.w - stroke, f.h - stroke); }
  }
  for (const p of L.parts) g.fillText(p.c, dx + p.x, baseline);

  const out = [];
  for (const f of shapes) {
    out.push(f.type === 'circle'
      ? `<circle cx="${n(f.cx)}" cy="${n(f.cy)}" r="${n(f.r - stroke / 2)}" fill="none" stroke="${esc(state.color)}" stroke-width="${n(stroke)}"/>`
      : `<rect x="${n(f.x + stroke / 2)}" y="${n(f.y + stroke / 2)}" width="${n(f.w - stroke)}" height="${n(f.h - stroke)}" fill="none" stroke="${esc(state.color)}" stroke-width="${n(stroke)}"/>`);
  }
  for (const p of L.parts) out.push(`<text x="${n(dx + p.x)}" y="${n(baseline)}">${esc(p.c)}</text>`);
  let embed = '';
  if (ttf) {
    try { embed = `<style>@font-face{font-family:'${family.replace(/'/g, '')}';font-weight:${weight};src:url(data:font/ttf;base64,${await ttfBase64(ttf)}) format('truetype');}</style>`; } catch { /* family reference only */ }
  }
  const label = chars.join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 ${side} ${side}" role="img" aria-label="${esc(label)} monogram">
<title>${esc(label)} monogram in ${esc(family)}</title><defs>${embed}</defs>
<g font-family="${esc(family)}, cursive" font-size="${state.size}" font-weight="${weight}" fill="${esc(state.color)}">${out.join('')}</g></svg>`;

  return {
    canvas, svg, side, label,
    overlapPx: Math.round(shift),
    inkW: Math.round(inkW),
    inkH: Math.round(inkH),
    budgetPct: Number.isFinite(budget) ? Math.round((budget / state.size) * 100) : null,
  };
}

// The tightest gap between neighbouring ink boxes measured at zero tracking. Positive is how much
// overlap it takes before the letters touch; negative means their boxes already crossed before the
// slider moved, which is what a joining script does at the exit stroke.
const touchNote = (r) => {
  if (r.budgetPct == null) return '';
  return r.budgetPct <= 0
    ? `The ink boxes of these letters cross by ${Math.abs(r.budgetPct)}% of the body size before any tracking is applied.`
    : `The ink boxes meet at ${r.budgetPct}% overlap.`;
};

document.querySelectorAll('[data-mono]').forEach((root) => {
  const fonts = JSON.parse(root.dataset.fonts || '[]');
  if (!fonts.length) return;
  const bySlug = Object.fromEntries(fonts.map((f) => [f.slug, f]));
  const inEl = root.querySelector('[data-mono-in]');
  const fontEl = root.querySelector('[data-mono-font]');
  const out = root.querySelector('[data-mono-out]');
  const sizeEl = root.querySelector('[data-mono-ctrl="size"]');
  const state = {
    text: inEl.value,
    font: bySlug[fontEl.value] || fonts[0],
    size: Number(sizeEl.value),
    overlap: Number(root.querySelector('[data-mono-ctrl="overlap"]').value),
    shape: root.querySelector('[data-mono-ctrl="shape"]').value,
    color: root.querySelector('[data-mono-ctrl="color"]').value,
  };
  let last = null;
  let token = 0;

  async function render() {
    const my = ++token;
    state.text = inEl.value.slice(0, 3);
    const next = await compose(state);
    if (my !== token) return;
    last = next;
    const info = root.querySelector('[data-mono-info]');
    if (!last) {
      out.replaceChildren();
      if (info) info.textContent = '';
      return;
    }
    last.canvas.style.width = '100%';
    last.canvas.style.height = 'auto';
    last.canvas.setAttribute('role', 'img');
    last.canvas.setAttribute('aria-label', `${last.label} monogram in ${state.font.family}`);
    out.replaceChildren(last.canvas);
    root.querySelector('[data-mono-over-val]').textContent = state.overlap;
    root.querySelector('[data-mono-size-val]').textContent = state.size;
    if (info) {
      const box = `${last.side} × ${last.side} px at 3×, ${last.inkW} × ${last.inkH} px of ink, ${last.overlapPx} px pulled out of the tracking`;
      info.textContent = `${box}. ${touchNote(last)}`.trim();
    }
  }

  root.querySelectorAll('[data-mono-ctrl]').forEach((el) => {
    const key = el.dataset.monoCtrl;
    el.addEventListener('input', () => {
      state[key] = key === 'size' || key === 'overlap' ? Number(el.value) : el.value;
      render();
    });
  });
  inEl.addEventListener('input', () => {
    const caret = inEl.selectionStart;
    inEl.value = inEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
    inEl.setSelectionRange(caret, caret);
    render();
  });
  fontEl.addEventListener('change', () => { state.font = bySlug[fontEl.value] || fonts[0]; render(); });
  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-mono-act]');
    if (!act) return;
    if (!last) { toast('Type one to three letters first'); return; }
    const name = `${slug(state.font.family)}-${last.label.toLowerCase()}-monogram`;
    if (act.dataset.monoAct === 'png') {
      last.canvas.toBlob((b) => { download(b, `${name}.png`); toast('PNG downloaded'); }, 'image/png');
    } else {
      download(new Blob([last.svg], { type: 'image/svg+xml;charset=utf-8' }), `${name}.svg`);
      toast('SVG downloaded');
    }
  });
  render();
});
