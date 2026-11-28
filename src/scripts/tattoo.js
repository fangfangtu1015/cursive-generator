import { toast } from './cursive.mjs';

const root = document.querySelector('[data-ink-gauge]');
if (root) {
  const fonts = JSON.parse(root.dataset.families || '[]');
  const heights = [15, 20, 30, 40];
  let height = 20;
  const measured = new Map();

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1000;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function runsFor(family) {
    const SIZE = 400;
    const BASE = 820;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    ctx.font = `400 ${SIZE}px "${family}"`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('o', 120, BASE);
    ctx.fillText('l', 700, BASE);

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const W = canvas.width;
    const H = canvas.height;
    let minX = W;
    let maxX = 0;
    let minY = H;
    let maxY = 0;
    for (let y = 0; y < H; y++) {
      const row = y * W * 4;
      for (let x = 0; x < W; x++) {
        if (data[row + x * 4 + 3] > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;

    const trim = Math.round((maxY - minY) * 0.08);
    const rowMins = [];
    for (let y = minY + trim; y <= maxY - trim; y++) {
      const row = y * W * 4;
      let run = 0;
      let min = Infinity;
      for (let x = minX; x <= maxX; x++) {
        if (data[row + x * 4 + 3] > 128) {
          run++;
        } else {
          if (run >= 3 && run < min) min = run;
          run = 0;
        }
      }
      if (run >= 3 && run < min) min = run;
      if (Number.isFinite(min)) rowMins.push(min);
    }
    if (!rowMins.length) return null;
    rowMins.sort((a, b) => a - b);
    // A sustained hairline recurs on many rows; a one-row notch in a scratchy face does not.
    const pick = rowMins[Math.floor(rowMins.length * 0.1)];
    return pick / SIZE;
  }

  function mmAt(entry) {
    return (entry.hairline / entry.cap) * height;
  }

  function paint() {
    const done = fonts.filter((f) => measured.has(f.slug));
    const heaviest = done.length ? Math.max(...done.map((f) => mmAt(measured.get(f.slug)))) : 0;

    fonts.forEach((font) => {
      const row = root.querySelector(`[data-tt-row="${font.slug}"]`);
      if (!row) return;
      const hair = row.querySelector('[data-tt-em]');
      const mm = row.querySelector('[data-tt-mm]');
      const bar = row.querySelector('[data-tt-bar]');
      const entry = measured.get(font.slug);
      if (!entry) {
        if (hair) hair.textContent = '—';
        if (mm) mm.textContent = '—';
        return;
      }
      if (hair) hair.textContent = entry.hairline.toFixed(3);
      if (mm) mm.textContent = mmAt(entry).toFixed(2);
      if (bar) {
        const pct = heaviest > 0 ? Math.max(8, Math.round((mmAt(entry) / heaviest) * 100)) : 0;
        bar.style.setProperty('--w', `${pct}%`);
      }
      row.classList.add('is-measured');
    });

    root.querySelectorAll('[data-tt-height-label]').forEach((el) => { el.textContent = String(height); });
    const status = root.querySelector('[data-tt-status]');
    if (status) {
      status.textContent = done.length === fonts.length
        ? `Measured ${fonts.length} faces · 10th-percentile row minimum from a 400 px raster of o and l`
        : `Measuring in the browser — ${done.length} of ${fonts.length} faces done`;
    }
    root.classList.toggle('is-ready', done.length === fonts.length);
  }

  async function measureAll() {
    for (const font of fonts) {
      try {
        await document.fonts.load(`400 100px "${font.family}"`);
        if (!document.fonts.check(`400 100px "${font.family}"`)) throw new Error('not loaded');
        const hairline = runsFor(font.family);
        if (hairline) measured.set(font.slug, { hairline, cap: font.cap });
      } catch {
        /* the row keeps its dash; a font that will not load cannot be measured */
      }
      paint();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  root.querySelectorAll('[data-tt-height]').forEach((btn) => {
    btn.addEventListener('click', () => {
      height = Number(btn.dataset.ttHeight) || 20;
      root.querySelectorAll('[data-tt-height]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      paint();
    });
  });

  root.addEventListener('click', (event) => {
    const pick = event.target.closest('[data-tt-pick]');
    if (!pick) return;
    const slug = pick.dataset.ttPick;
    document.dispatchEvent(new CustomEvent('studio:select-font', { detail: slug }));
    const studio = document.querySelector('[data-studio]');
    const font = fonts.find((f) => f.slug === slug);
    if (studio) {
      studio.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
    if (font) toast(`${font.family} loaded in the studio.`);
  });

  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  idle(measureAll);
}