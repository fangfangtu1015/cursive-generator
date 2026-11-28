import { ALL_FONTS, UNICODE, PLATFORMS } from '../data/site.mjs';
import { applyUnicode, renderCanvas, exportSvg, download, downloadText, copy, toast, countChars, slug } from './cursive.mjs';

const FONT_BY_SLUG = Object.fromEntries(ALL_FONTS.map((f) => [f.slug, f]));

function initTool(root) {
  const max = +root.dataset.max || 120;
  const tabs = [...root.querySelectorAll('.tab')];
  const panels = [...root.querySelectorAll('[data-panel]')];

  const setSize = (v) => {
    root.querySelectorAll('[data-glyph]').forEach((g) => { g.style.fontSize = `${v}px`; });
  };
  const setColor = (v) => { root.querySelectorAll('[data-glyph]').forEach((g) => { g.style.color = v; }); };

  const ctrlVal = (k, fallback) => {
    const el = root.querySelector(`[data-ctrl="${k}"]`);
    return el && el.value !== '' ? el.value : fallback;
  };
  // Pages without a size slider still set the plate size in markup, so the export has to
  // agree with what is on screen rather than assume the component default.
  const plateSize = parseFloat(root.querySelector('[data-glyph]')?.style.fontSize);

  const state = {
    text: root.querySelector('[data-input="font"], [data-input="unicode"]')?.value || root.dataset.default || '',
    size: +ctrlVal('size', Number.isFinite(plateSize) ? plateSize : 72),
    color: ctrlVal('color', '#191a1e'),
    bg: ctrlVal('bg', 'transparent'),
    scale: +ctrlVal('scale', 3),
  };

  function syncPanels() {
    const active = tabs.length ? tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.dataset.tab : null;
    panels.forEach((pn) => { pn.hidden = active ? pn.dataset.panel !== active : false; });
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
      syncPanels();
    });
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.click();
      next.focus();
    });
  });
  syncPanels();

  // ---- inputs ----
  const inputs = [...root.querySelectorAll('[data-input]')];
  function onText(value, from) {
    state.text = value;
    inputs.forEach((el) => { if (el !== from) el.value = value; });
    renderUnicode();
    updateCounts();
  }
  inputs.forEach((el) => el.addEventListener('input', (e) => onText(e.target.value, el)));
  root.querySelectorAll('[data-chip]').forEach((c) => c.addEventListener('click', () => onText(c.dataset.chip)));

  // ---- counters + platform limits ----
  function updateCounts() {
    const n = countChars(state.text);
    root.querySelectorAll('[data-charcount]').forEach((el) => { el.textContent = `${n}/${max} characters`; });
    root.querySelectorAll('[data-limit]').forEach((el) => {
      const pl = PLATFORMS.find((x) => x.id === el.dataset.limit);
      if (!pl) return;
      const over = n - pl.limit;
      el.classList.toggle('over', over > 0);
      el.classList.toggle('ok', over <= 0);
      el.querySelector('.limit-state').textContent = over > 0 ? `over by ${over}` : `${pl.limit - n} left`;
    });
  }

  // ---- font panel controls ----
  root.querySelectorAll('[data-ctrl]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.dataset.ctrl;
      if (k === 'size') { state.size = +el.value; root.querySelector('[data-size-val]').textContent = el.value; setSize(state.size); }
      if (k === 'color') { state.color = el.value; setColor(el.value); }
      if (k === 'bg') state.bg = el.value;
      if (k === 'scale') state.scale = +el.value;
    });
  });

  function renderUnicode() {
    root.querySelectorAll('[data-style-row]').forEach((row) => {
      const s = UNICODE.find((x) => x.id === row.dataset.styleRow);
      const cell = row.querySelector('[data-ucell]');
      cell.textContent = applyUnicode(s, state.text) || s.name;
      cell.title = s.note;
    });
  }

  // ---- actions ----
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = btn.closest('[data-font-row], [data-style-row]');
    const act = btn.dataset.act;

    if (act === 'ucopy') {
      const s = UNICODE.find((x) => x.id === row.dataset.styleRow);
      const out = applyUnicode(s, state.text);
      toast((await copy(out)) ? `Copied ${s.name} — paste anywhere` : 'Copy blocked by the browser, select it manually');
      return;
    }
    const f = FONT_BY_SLUG[row.dataset.fontRow];
    if (!f) return;
    if (act === 'copy') { toast((await copy(f.family)) ? `Copied font name “${f.family}”` : 'Copy failed'); return; }

    btn.disabled = true;
    btn.dataset.label ??= btn.textContent;
    btn.textContent = '…';
    try {
      const bg = state.bg === 'transparent' ? null : state.bg;
      const opts = { text: state.text || 'Cursive', family: f.family, weight: +(Object.keys(f.weights)[0]), size: state.size, color: state.color, background: bg, padding: Math.round(state.size * 0.22), scale: state.scale };
      if (act === 'png') {
        const { canvas } = await renderCanvas(opts);
        const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
        download(blob, `${slug(state.text)}-${f.slug}-png.png`);
        toast('PNG downloaded');
      } else if (act === 'svg') {
        const svg = await exportSvg({ ...opts, font: f });
        downloadText(svg, `${slug(state.text)}-${f.slug}.svg`);
        toast('SVG with the font embedded');
      }
    } catch (err) {
      toast('Export failed in this browser');
      console.error(err);
    }
    btn.disabled = false;
    btn.textContent = btn.dataset.label;
  });

  setSize(state.size);
  renderUnicode();
  updateCounts();
}

document.querySelectorAll('[data-gen]').forEach(initTool);
