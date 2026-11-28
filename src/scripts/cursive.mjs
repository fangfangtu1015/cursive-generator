// Shared runtime for every tool on the site. Pure browser APIs, no dependencies:
// Unicode substitution, tightly-cropped PNG export, and SVG export with the real font embedded.

export function applyUnicode(style, text) {
  if (!style) return text;
  let out = '';
  for (const ch of text) {
    if (style.digits[ch]) out += style.digits[ch];
    else if (/[a-z]/.test(ch) && style.lower[ch]) out += style.lower[ch];
    else if (/[A-Z]/.test(ch) && style.upper[ch]) out += style.upper[ch];
    else out += ch;
  }
  return style.reverse ? [...out].reverse().join('') : out;
}

export const loadedFonts = new Set();

export async function ensureFont(family, weight = 400, size = 64) {
  const key = `${weight} ${size}px "${family}"`;
  if (loadedFonts.has(key)) return true;
  if (!document.fonts) return false;
  try {
    await document.fonts.load(key, 'Ag');
    loadedFonts.add(key);
    return true;
  } catch {
    return false;
  }
}

const escapeXml = (s) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

function layoutLines(ctx, text, size, lineHeight) {
  const lines = String(text).split('\n');
  const measured = lines.map((l) => {
    const m = ctx.measureText(l || ' ');
    return {
      text: l,
      width: m.width,
      asc: Math.max(m.actualBoundingBoxAscent || size * 0.72, 1),
      desc: Math.max(m.actualBoundingBoxDescent || size * 0.22, 1),
    };
  });
  const asc = Math.max(...measured.map((m) => m.asc));
  const desc = Math.max(...measured.map((m) => m.desc));
  const width = Math.max(...measured.map((m) => m.width));
  const step = Math.max(size * lineHeight, asc + desc);
  return { measured, asc, desc, width, step, height: asc + desc + step * (lines.length - 1) };
}

/**
 * Renders to a canvas cropped to the actual ink of the glyphs, so the exported image has
 * no dead space around the lettering — the usual complaint about font screenshots.
 */
export async function renderCanvas(opts) {
  const { text, family, weight = 400, size = 72, color = '#17162a', background = null, padding = 24, scale = 2, lineHeight = 1.25, letterSpacing = 0 } = opts;
  await ensureFont(family, weight, size);
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `${weight} ${size}px "${family}", cursive`;
  const L = layoutLines(probe, text, size, lineHeight);
  const w = Math.ceil(L.width + padding * 2);
  const h = Math.ceil(L.height + padding * 2);
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, w, h); }
  ctx.font = `${weight} ${size}px "${family}", cursive`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx && letterSpacing) ctx.letterSpacing = `${letterSpacing}px`;
  let y = padding + L.asc;
  for (const m of L.measured) {
    ctx.fillText(m.text, padding, y);
    y += L.step;
  }
  return { canvas, width: w, height: h };
}

export async function exportPng(opts) {
  const { canvas } = await renderCanvas(opts);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** Draws the render into an on-page element-sized canvas the caller already placed. */
export async function paintInto(host, opts) {
  const { canvas, width, height } = await renderCanvas(opts);
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${opts.text} rendered in ${opts.family}`);
  host.replaceChildren(canvas);
  return { width, height };
}

const ttfCache = new Map();
export async function ttfBase64(path) {
  if (ttfCache.has(path)) return ttfCache.get(path);
  const r = await fetch(path);
  const buf = await r.arrayBuffer();
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  const b64 = btoa(bin);
  ttfCache.set(path, b64);
  return b64;
}

/**
 * SVG keeps live text and embeds the real TrueType outline, so the file opens identically
 * in a browser or a vector viewer without the recipient installing the font.
 */
export async function exportSvg(opts) {
  const { text, font, weight = 400, size = 72, color = '#17162a', background = null, padding = 24, lineHeight = 1.25 } = opts;
  await ensureFont(font.family, weight, size);
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `${weight} ${size}px "${font.family}", cursive`;
  const L = layoutLines(probe, text, size, lineHeight);
  const w = Math.ceil(L.width + padding * 2);
  const h = Math.ceil(L.height + padding * 2);
  const lines = L.measured.map((m, i) => `<text x="${padding}" y="${padding + L.asc + i * L.step}" xml:space="preserve">${escapeXml(m.text)}</text>`).join('');
  let embed = '';
  if (font.ttf) {
    try {
      const b64 = await ttfBase64(font.ttf.path);
      embed = `<style>@font-face{font-family:'${font.family.replace(/'/g, '')}';font-style:normal;font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype');}</style>`;
    } catch { /* fall back to a font-family reference */ }
  }
  const bg = background ? `<rect width="100%" height="100%" fill="${escapeXml(background)}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(text)}">
<title>${escapeXml(text)} in ${escapeXml(font.family)}</title>
<defs>${embed}</defs>
${bg}<g font-family="${escapeXml(font.family)}, cursive" font-size="${size}" font-weight="${weight}" fill="${escapeXml(color)}">${lines}</g>
</svg>`;
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const downloadText = (text, filename, type = 'image/svg+xml;charset=utf-8') => download(new Blob([text], { type }), filename);

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'cursive';

export async function copy(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

export function toast(message, options = {}) {
  const stack = document.getElementById('toasts');
  if (!stack) return;
  while (stack.children.length >= 3) stack.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  const icon = document.createElement('span');
  icon.className = 'toast-icon';
  icon.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg>';
  const label = document.createElement('span');
  label.textContent = message;
  el.append(icon, label);
  if (options.action && typeof options.onAction === 'function') {
    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = options.action;
    action.addEventListener('click', () => {
      options.onAction();
      dismissToast(el);
    });
    el.append(action);
  }
  stack.append(el);
  let timer = setTimeout(() => dismissToast(el), options.duration || 3600);
  el.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });
  el.addEventListener('mouseleave', () => { timer = setTimeout(() => dismissToast(el), 1600); }, { once: true });
}

function dismissToast(el) {
  if (!el || !el.isConnected) return;
  el.classList.add('is-out');
  el.addEventListener('animationend', () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 400);
}

export const countChars = (text) => [...text.replace(/\n/g, '')].length;

export const debounce = (fn, ms = 120) => {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
