import { ensureFont, debounce } from './cursive.mjs';

const PAPER = {
  a4: { w: 794, h: 1123, pad: 52, header: 158, footer: 44, svgW: '210mm', svgH: '297mm', rule: 'A4 portrait', label: 'A4 · 210 × 297 mm' },
  letter: { w: 816, h: 1056, pad: 50, header: 154, footer: 44, svgW: '8.5in', svgH: '11in', rule: 'letter portrait', label: 'US Letter · 8.5 × 11 in' },
};

const esc = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

function guides(pad, right, baseline, top, xLine, bottom) {
  return [
    `<line x1="${pad}" y1="${top.toFixed(1)}" x2="${right}" y2="${top.toFixed(1)}" stroke="#DCCFBB" stroke-width="0.8"/>`,
    `<line x1="${pad}" y1="${xLine.toFixed(1)}" x2="${right}" y2="${xLine.toFixed(1)}" stroke="#D8CAB4" stroke-width="0.8" stroke-dasharray="5 5"/>`,
    `<line x1="${pad}" y1="${baseline.toFixed(1)}" x2="${right}" y2="${baseline.toFixed(1)}" stroke="#BFAE93" stroke-width="1.3"/>`,
    `<line x1="${pad}" y1="${bottom.toFixed(1)}" x2="${right}" y2="${bottom.toFixed(1)}" stroke="#E5DAC8" stroke-width="0.8" stroke-dasharray="4 4"/>`,
  ].join('');
}

function buildSheet({ word, font, paperId, trace, blank, wordW }) {
  const paper = PAPER[paperId];
  const { w, h, pad } = paper;
  const contentW = w - pad * 2;
  const rowsTop = pad + paper.header;
  const rowsBottom = h - pad - paper.footer;
  const rows = 1 + trace + blank;
  const rowH = (rowsBottom - rowsTop) / rows;

  const inkSpan = font.asc + font.desc;
  let size = Math.min(46, (rowH * 0.62) / inkSpan);
  const unit = Math.max(0.01, wordW / 100);
  size = Math.min(size, contentW / unit);
  size = Math.max(12, size);

  const gap = size * 0.9;
  const per = unit * size;
  let count = Math.max(1, Math.min(4, Math.floor((contentW + gap) / (per + gap))));
  while (count > 1 && count * per + (count - 1) * gap > contentW) count--;

  const parts = [];
  parts.push(`<rect width="${w}" height="${h}" fill="#FFFFFF"/>`);

  const kickerY = pad + 16;
  parts.push(`<text x="${pad}" y="${kickerY}" font-family="Outfit, Arial, sans-serif" font-size="8.5" font-weight="600" letter-spacing="2.4" fill="#A08F7C">CURSIVE PRACTICE</text>`);
  parts.push(`<text x="${pad}" y="${pad + 50}" font-family="Fraunces, Georgia, serif" font-size="26" font-weight="500" letter-spacing="-0.4" fill="#211B17">Cursive practice</text>`);

  const dateX = pad + contentW * 0.58;
  parts.push(`<text x="${pad}" y="${pad + 84}" font-family="Outfit, Arial, sans-serif" font-size="8.5" letter-spacing="1.8" fill="#A08F7C">NAME</text>`);
  parts.push(`<text x="${dateX}" y="${pad + 84}" font-family="Outfit, Arial, sans-serif" font-size="8.5" letter-spacing="1.8" fill="#A08F7C">DATE</text>`);
  parts.push(`<line x1="${pad}" y1="${pad + 94}" x2="${pad + contentW * 0.5}" y2="${pad + 94}" stroke="#CDBEA8" stroke-width="0.9"/>`);
  parts.push(`<line x1="${dateX}" y1="${pad + 94}" x2="${w - pad}" y2="${pad + 94}" stroke="#CDBEA8" stroke-width="0.9"/>`);

  const family = esc(font.family);
  for (let r = 0; r < rows; r++) {
    const rowTop = rowsTop + r * rowH;
    const inkTop = font.asc * size;
    const inkBot = font.desc * size;
    const baseline = rowTop + (rowH - (inkTop + inkBot)) / 2 + inkTop;
    const topLine = baseline - inkTop;
    const xLine = baseline - font.x * size;
    const bottomLine = baseline + inkBot;
    parts.push(guides(pad, w - pad, baseline, topLine, xLine, bottomLine));

    const isTrace = r > 0 && r <= trace;
    const isModel = r === 0;
    if (!isModel && !isTrace) continue;

    const style = isModel
      ? 'fill="#211B17" stroke="none"'
      : 'fill="none" stroke="#B9A98F" stroke-width="1.1" stroke-dasharray="3 2.4" stroke-linejoin="round"';
    const texts = [];
    for (let i = 0; i < count; i++) {
      const x = pad + i * (per + gap);
      texts.push(`<text x="${x.toFixed(1)}" y="${baseline.toFixed(1)}" xml:space="preserve" ${style}>${esc(word)}</text>`);
    }
    parts.push(`<g font-family="${family}, cursive" font-size="${size.toFixed(1)}">${texts.join('')}</g>`);
  }

  const footerY = h - pad + 8;
  parts.push(`<line x1="${pad}" y1="${h - pad - 6}" x2="${w - pad}" y2="${h - pad - 6}" stroke="#EDE4D6" stroke-width="0.7"/>`);
  parts.push(`<text x="${pad}" y="${footerY}" font-family="Outfit, Arial, sans-serif" font-size="8" fill="#A08F7C">Set in ${esc(font.family)} · ${esc(font.license)}</text>`);
  parts.push(`<text x="${w - pad}" y="${footerY}" text-anchor="end" font-family="Outfit, Arial, sans-serif" font-size="8" fill="#A08F7C">Solid row to model · dashed rows to trace · ruled rows to write</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${paper.svgW}" height="${paper.svgH}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Cursive practice sheet: ${esc(word)} repeated on ${rows} rows in ${family}.">
<title>${esc(word)} — cursive practice sheet</title>
${parts.join('')}
</svg>`;

  return { svg, rows, count, size, paper };
}

function init(root) {
  const fonts = JSON.parse(root.dataset.fonts);
  const bySlug = new Map(fonts.map((f) => [f.slug, f]));
  const wordInput = root.querySelector('[data-ws-word]');
  const fontSelect = root.querySelector('[data-ws-font]');
  const traceSelect = root.querySelector('[data-ws-trace]');
  const blankSelect = root.querySelector('[data-ws-blank]');
  const paperNote = root.querySelector('[data-ws-paper-note]');
  const dims = root.querySelector('[data-ws-dims]');
  const sheet = root.querySelector('[data-ws-sheet]');
  const meta = root.querySelector('[data-ws-meta]');
  const printBtn = root.querySelector('[data-ws-print]');
  const probe = document.createElement('canvas').getContext('2d');

  const state = {
    word: wordInput.value.trim() || 'cursive',
    font: fontSelect.value,
    trace: Number(traceSelect.value),
    blank: Number(blankSelect.value),
    paper: 'a4',
  };

  const pageStyle = document.createElement('style');
  pageStyle.id = 'ws-page-rule';
  document.head.appendChild(pageStyle);

  const portal = document.createElement('div');
  portal.className = 'ws-print-portal';
  document.body.appendChild(portal);

  let token = 0;

  async function render() {
    const run = ++token;
    const font = bySlug.get(state.font) || fonts[0];
    const paper = PAPER[state.paper];
    await ensureFont(font.family, 400, 100);
    if (run !== token) return;

    probe.font = `100px "${font.family}", cursive`;
    const wordW = probe.measureText(state.word).width || 500;
    const result = buildSheet({ word: state.word, font, paperId: state.paper, trace: state.trace, blank: state.blank, wordW });

    sheet.innerHTML = result.svg;
    meta.textContent = `${result.rows} rows · ${result.count} per line · ${font.family}`;
    dims.textContent = paper.label;
    paperNote.textContent = `${paper.label} · ${result.rows} rows`;
    pageStyle.textContent = `@page { size: ${paper.rule}; margin: 0; }`;
  }

  const updateWord = debounce(() => {
    state.word = wordInput.value.trim() || 'cursive';
    render();
  }, 140);

  wordInput.addEventListener('input', updateWord);

  root.querySelectorAll('[data-ws-example]').forEach((b) => {
    b.addEventListener('click', () => {
      wordInput.value = b.dataset.wsExample;
      state.word = b.dataset.wsExample;
      render();
    });
  });

  fontSelect.addEventListener('change', () => {
    state.font = fontSelect.value;
    render();
  });

  traceSelect.addEventListener('change', () => {
    state.trace = Number(traceSelect.value);
    render();
  });

  blankSelect.addEventListener('change', () => {
    state.blank = Number(blankSelect.value);
    render();
  });

  root.querySelectorAll('[data-ws-paper]').forEach((b) => {
    b.addEventListener('click', () => {
      state.paper = b.dataset.wsPaper;
      root.querySelectorAll('[data-ws-paper]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      render();
    });
  });

  function preparePrint() {
    document.body.classList.add('ws-printing');
    portal.innerHTML = sheet.innerHTML;
  }

  window.addEventListener('beforeprint', preparePrint);
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('ws-printing');
    portal.innerHTML = '';
  });

  printBtn.addEventListener('click', () => {
    preparePrint();
    window.print();
  });

  render();
}

const root = document.querySelector('[data-worksheet]');
if (root) init(root);