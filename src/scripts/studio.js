import { applyUnicode, renderCanvas, exportSvg, download, downloadText, copy, toast } from './cursive.mjs';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SURFACE = { transparent: null, paper: '#FCF8F1', ink: '#1D1814' };
const registry = [];

function luminance(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
  const lin = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function initStudio(root) {
  const $ = (sel, ctx = root) => ctx.querySelector(sel);
  const $$ = (sel, ctx = root) => Array.from(ctx.querySelectorAll(sel));

  const fonts = JSON.parse(root.dataset.fonts || '[]');
  const styles = JSON.parse(root.dataset.unicode || '[]');
  if (!fonts.length) return;
  const fontMap = new Map(fonts.map((f) => [f.slug, f]));
  const styleMap = new Map(styles.map((s) => [s.id, s]));
  const max = Number(root.dataset.max) || 120;

  const modeButtons = $$('[data-mode]');
  const modeSwitch = $('.mode-switch');
  const panels = { font: $('[data-panel="font"]'), unicode: $('[data-panel="unicode"]') };

  const textInput = $('.studio-textarea');
  const charCount = $('[data-char-count]');
  const clearBtn = $('[data-clear]');
  const previewText = $('[data-preview-text]');
  const previewCanvas = $('[data-preview-canvas]');
  const pvName = $('[data-pv-name]');
  const pvFamily = $('[data-pv-family]');
  const pvBy = $('[data-pv-by]');
  const pvLicense = $('[data-pv-license]');
  const sizeRange = $('[data-size]');
  const sizeOut = $('[data-size-out]');
  const colorInput = $('[data-color-input]');
  const colorValue = $('[data-color-value]');
  const scaleSelect = $('[data-scale]');
  const fontGrid = $('[data-font-grid]');
  const fontCount = $('[data-font-count]');
  const fontEmpty = $('[data-font-empty]');
  const searchInput = $('[data-search]');
  const searchWrap = $('.search');
  const filterRow = $('.filter-row');
  const uniPreview = $('[data-uni-preview]');
  const uniHead = $('[data-uni-head]');
  const uniName = $('[data-uni-name]');
  const uniNote = $('[data-uni-note]');
  const uniPlane = $('[data-uni-plane]');
  const uniBio = $('[data-uni-bio]');
  const pngBtn = $('[data-png]');
  const svgBtn = $('[data-svg]');

  const state = {
    mode: panels.unicode && !panels.font ? 'unicode' : 'font',
    font: fontMap.has(new URLSearchParams(location.search).get('font')) ? new URLSearchParams(location.search).get('font') : fonts[0].slug,
    text: root.dataset.default || '',
    size: Number(sizeRange?.value) || 72,
    color: root.dataset.color0 || colorInput?.value || '#211B17',
    bg: root.dataset.bg0 || 'transparent',
    scale: Number(scaleSelect?.value) || 3,
    filter: 'all',
    query: '',
    styleId: styles[0]?.id || '',
  };

  const currentFont = () => fontMap.get(state.font) || fonts[0];
  const currentStyle = () => styleMap.get(state.styleId) || styles[0];
  const countOf = (value) => [...value].length;
  const displayText = () => (state.text.trim() ? state.text : 'Emma Rose');

  function flatSample(limit = 34) {
    let value = state.text.replace(/\s+/g, ' ').trim() || 'Emma Rose';
    if (countOf(value) > limit) value = [...value].slice(0, limit - 1).join('').trimEnd() + '…';
    return value;
  }

  async function copyText(text, message) {
    if (!text || !text.trim()) {
      toast('Type some text first.');
      return false;
    }
    const ok = await copy(text);
    toast(ok ? message : 'Copy blocked — select the text and use your clipboard shortcut.');
    return ok;
  }

  function updateCounters() {
    const len = countOf(state.text);
    if (charCount) charCount.textContent = `${len} / ${max}`;
    if (clearBtn) clearBtn.hidden = len === 0;
    $$('.limit-chip').forEach((chip) => {
      const limit = Number(chip.dataset.max) || 0;
      const left = limit - len;
      chip.classList.toggle('is-over', left < 0);
      chip.classList.toggle('is-warn', left >= 0 && left <= Math.max(4, Math.round(limit * 0.1)));
      const out = chip.querySelector('[data-left]');
      if (out) out.textContent = left < 0 ? `${Math.abs(left).toLocaleString('en-US')} over` : `${left.toLocaleString('en-US')} left`;
    });
  }

  function updatePreview() {
    if (!previewText) return;
    const font = currentFont();
    const display = displayText();
    previewText.textContent = display;
    previewText.classList.toggle('is-empty', !state.text.trim());
    previewText.style.fontFamily = `'${font.family}', 'Snell Roundhand', 'Segoe Script', cursive`;
    previewText.style.fontSize = `${state.size}px`;
    previewText.style.color = state.color;
    if (previewCanvas) previewCanvas.dataset.bg = state.bg;
    if (pvName) pvName.textContent = font.family;
    if (pvFamily) pvFamily.textContent = font.family;
    if (pvBy) pvBy.textContent = `by ${font.designer}`;
    if (pvLicense) pvLicense.textContent = font.license;
    if (sizeOut) sizeOut.textContent = `${state.size} px`;
    if (sizeRange) sizeRange.value = String(state.size);
    if (colorInput) colorInput.value = state.color;
    if (colorValue) colorValue.textContent = state.color.toUpperCase();
    $$('.swatch').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.color.toLowerCase() === state.color.toLowerCase())));
  }

  function cardSize(sample) {
    let size = 38;
    const n = Math.max(countOf(sample), 9);
    if (n > 10) size *= 0.92;
    if (n > 16) size *= 0.86;
    if (n > 22) size *= 0.78;
    if (n > 28) size *= 0.72;
    return Math.max(14, Math.round(size));
  }

  function updateCardSamples() {
    const sample = flatSample();
    $$('.font-card .fc-sample').forEach((span) => {
      span.textContent = sample;
      span.style.fontSize = `${cardSize(sample)}px`;
    });
  }

  function updateActiveCards() {
    $$('.font-card').forEach((card) => card.setAttribute('aria-pressed', String(card.dataset.slug === state.font)));
  }

  function updateUnicode() {
    if (!uniPreview) return;
    const style = currentStyle();
    if (!style) return;
    const display = displayText();
    const transformed = applyUnicode(style, display);
    const empty = !state.text.trim();
    uniPreview.textContent = transformed;
    uniPreview.classList.toggle('is-empty', empty);
    if (uniHead) uniHead.textContent = style.name;
    if (uniName) uniName.textContent = style.name;
    if (uniNote) uniNote.textContent = style.note;
    if (uniPlane) {
      uniPlane.textContent = style.plane;
      uniPlane.classList.toggle('is-bmp', style.plane === 'BMP safe');
    }
    if (uniBio) uniBio.textContent = transformed;
    $$('.unicode-card').forEach((card) => {
      const item = styleMap.get(card.dataset.style);
      const sample = card.querySelector('.uc-sample');
      if (item && sample) sample.textContent = applyUnicode(item, display);
      card.setAttribute('aria-pressed', String(card.dataset.style === state.styleId));
    });
  }

  function updateAll() {
    updateCounters();
    updatePreview();
    updateCardSamples();
    updateActiveCards();
    updateUnicode();
  }

  let queued = false;
  function scheduleUpdate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      updateAll();
    });
  }

  function setColor(color, sync = true) {
    state.color = color;
    if (sync && colorInput && /^#[0-9a-f]{6}$/i.test(color)) colorInput.value = color;
    if (colorValue) colorValue.textContent = color.toUpperCase();
    $$('.swatch').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.color.toLowerCase() === color.toLowerCase())));
  }

  function setBackground(bg) {
    state.bg = bg;
    if (bg === 'ink' && luminance(state.color) < 0.2) {
      setColor('#F7F2E9');
      toast('Ink background: text switched to cream for contrast.');
    } else if (bg !== 'ink' && luminance(state.color) > 0.82) {
      setColor('#211B17');
    }
    $$('.bg-opt').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.bg === bg)));
    updatePreview();
  }

  function selectFont(slug, notify = false) {
    const font = fontMap.get(slug);
    if (!font) return;
    state.font = slug;
    updatePreview();
    updateActiveCards();
    if (notify && window.innerWidth < 1021) {
      toast(`${font.family} applied.`, {
        action: 'View preview',
        onAction: () => previewCanvas?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }),
      });
    }
  }

  function setMode(mode, focusTab = false) {
    if (!panels[mode]) return;
    state.mode = mode;
    const isFont = mode === 'font';
    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.setAttribute('aria-selected', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    if (panels.font) panels.font.hidden = !isFont;
    if (panels.unicode) panels.unicode.hidden = isFont;
    if (isFont) updatePreview();
    else updateUnicode();
    if (focusTab) modeButtons.find((btn) => btn.dataset.mode === mode)?.focus();
  }

  function applyFilters() {
    if (!fontGrid) return;
    const query = state.query.trim().toLowerCase();
    let visible = 0;
    $$('.font-card', fontGrid).forEach((card) => {
      const catOk = state.filter === 'all' || card.dataset.cat === state.filter;
      const family = (card.dataset.family || '').toLowerCase();
      const designer = (card.dataset.designer || '').toLowerCase();
      const queryOk = !query || family.includes(query) || designer.includes(query);
      const show = catOk && queryOk;
      card.hidden = !show;
      if (show) visible++;
    });
    if (fontCount) fontCount.textContent = String(visible);
    fontEmpty?.classList.toggle('is-visible', visible === 0);
    searchWrap?.classList.toggle('has-value', Boolean(state.query));
  }

  function setFilter(filter) {
    state.filter = filter;
    $$('.filter-chip', filterRow || root).forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter)));
    applyFilters();
  }

  function setBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = busy;
    btn.classList.toggle('is-loading', busy);
    btn.setAttribute('aria-busy', String(busy));
  }

  async function exportPNG() {
    if (!state.text.trim()) {
      toast('Type some text first.');
      return;
    }
    const font = currentFont();
    setBusy(pngBtn, true);
    try {
      const { canvas } = await renderCanvas({
        text: state.text,
        family: font.family,
        size: state.size,
        color: state.color,
        background: SURFACE[state.bg],
        padding: 24,
        scale: state.scale,
      });
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), 'image/png');
      });
      download(blob, `cursive-${font.slug}-${state.scale}x.png`);
      toast(`PNG saved — ${state.scale}× · ${canvas.width} × ${canvas.height} px`);
    } catch {
      toast('PNG export failed — try again or choose another font.');
    } finally {
      setBusy(pngBtn, false);
    }
  }

  async function exportSVG() {
    if (!state.text.trim()) {
      toast('Type some text first.');
      return;
    }
    const font = currentFont();
    setBusy(svgBtn, true);
    try {
      const svg = await exportSvg({
        text: state.text,
        font: { family: font.family, ttf: font.ttf ? { path: font.ttf } : null },
        size: state.size,
        color: state.color,
        background: SURFACE[state.bg],
        padding: 24,
      });
      downloadText(svg, `cursive-${font.slug}.svg`);
      toast(font.ttf ? 'SVG saved — live text with the font embedded.' : 'SVG saved with a live font reference.');
    } catch {
      toast('SVG export failed — try again or choose another font.');
    } finally {
      setBusy(svgBtn, false);
    }
  }

  if (textInput) {
    textInput.value = state.text;
    textInput.addEventListener('input', () => {
      let value = textInput.value;
      if (countOf(value) > max) {
        value = [...value].slice(0, max).join('');
        textInput.value = value;
      }
      state.text = value;
      scheduleUpdate();
    });
  }

  $$('.example-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.text = btn.dataset.example || '';
      if (textInput) {
        textInput.value = state.text;
        textInput.focus();
      }
      updateAll();
    });
  });

  clearBtn?.addEventListener('click', () => {
    state.text = '';
    if (textInput) {
      textInput.value = '';
      textInput.focus();
    }
    updateAll();
  });

  modeButtons.forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));

  modeSwitch?.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let index = state.mode === 'font' ? 1 : 0;
    if (event.key === 'Home') index = 0;
    if (event.key === 'End') index = 1;
    setMode(index === 0 ? 'font' : 'unicode', true);
  });

  sizeRange?.addEventListener('input', () => {
    state.size = Number(sizeRange.value);
    updatePreview();
  });

  $$('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      setColor(btn.dataset.color);
      updatePreview();
    });
  });

  colorInput?.addEventListener('input', () => {
    setColor(colorInput.value, false);
    updatePreview();
  });

  $$('.bg-opt').forEach((btn) => btn.addEventListener('click', () => setBackground(btn.dataset.bg)));

  scaleSelect?.addEventListener('change', () => { state.scale = Number(scaleSelect.value); });

  fontGrid?.addEventListener('click', (event) => {
    const card = event.target.closest('.font-card');
    if (card) selectFont(card.dataset.slug, true);
  });

  filterRow?.addEventListener('click', (event) => {
    const btn = event.target.closest('.filter-chip');
    if (btn) setFilter(btn.dataset.filter);
  });

  searchInput?.addEventListener('input', () => {
    state.query = searchInput.value;
    applyFilters();
  });

  searchInput?.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    searchInput.value = '';
    state.query = '';
    applyFilters();
    searchInput.blur();
  });

  $('[data-search-clear]')?.addEventListener('click', () => {
    if (!searchInput) return;
    searchInput.value = '';
    state.query = '';
    applyFilters();
    searchInput.focus();
  });

  $('[data-reset-search]')?.addEventListener('click', () => {
    state.query = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    setFilter('all');
  });

  $('[data-random]')?.addEventListener('click', () => {
    const visible = $$('.font-card', fontGrid).filter((card) => !card.hidden);
    if (!visible.length) {
      toast('No fonts match that filter.');
      return;
    }
    const pick = fontMap.get(visible[Math.floor(Math.random() * visible.length)].dataset.slug);
    selectFont(pick.slug, true);
    toast(`Random pick: ${pick.family}.`);
  });

  $('[data-copy-name]')?.addEventListener('click', () => {
    const font = currentFont();
    copyText(font.family, `${font.family} — ${font.designer}, ${font.license}`);
  });

  pngBtn?.addEventListener('click', exportPNG);
  svgBtn?.addEventListener('click', exportSVG);

  $('[data-uni-grid]')?.addEventListener('click', (event) => {
    const card = event.target.closest('.unicode-card');
    if (!card) return;
    state.styleId = card.dataset.style;
    updateUnicode();
    const style = currentStyle();
    if (state.text.trim()) copyText(applyUnicode(style, state.text), `${style.name} copied to the clipboard.`);
    else toast('Type your text first, then click a style to copy it.');
  });

  $('[data-copy-style]')?.addEventListener('click', () => {
    const style = currentStyle();
    copyText(applyUnicode(style, state.text), `${style.name} copied to the clipboard.`);
  });

  $('[data-copy-plain]')?.addEventListener('click', () => copyText(state.text, 'Plain text copied.'));

  setMode(state.mode);
  updateAll();

  registry.push({
    root,
    api: {
      setMode,
      setFilter,
      selectFont,
      clearQuery: () => {
        state.query = '';
        if (searchInput) searchInput.value = '';
        applyFilters();
      },
      state,
    },
  });
}

document.querySelectorAll('[data-studio]').forEach(initStudio);

document.addEventListener('studio:select-font', (event) => {
  primaryStudio()?.api.selectFont(event.detail, true);
});

function primaryStudio() {
  return registry[0];
}

function scrollToStudio() {
  const target = document.getElementById('studio') || primaryStudio()?.root;
  target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

document.querySelectorAll('[data-mode-go]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    primaryStudio()?.api.setMode(link.dataset.modeGo);
    scrollToStudio();
  });
});

document.querySelectorAll('[data-cat-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const studio = primaryStudio();
    if (!studio) return;
    studio.api.setMode('font');
    studio.api.clearQuery();
    studio.api.setFilter(btn.dataset.catGo);
    scrollToStudio();
  });
});