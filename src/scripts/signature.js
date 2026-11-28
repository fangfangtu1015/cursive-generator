import { download, downloadText, toast } from './cursive.mjs';

const W = 1000;
const H = 480;
const DPR = 2;
const PAD = 22;

const fmt = (n) => Math.round(n * 10) / 10;

function widthAt(stroke, pressure) {
  const p = Math.min(1, Math.max(0, pressure ?? 0.5));
  return stroke.width * (0.55 + p * 0.9);
}

function segmentsFor(stroke) {
  const pts = stroke.points;
  const out = [];
  if (!pts.length) return out;
  if (pts.length === 1) {
    out.push({ dot: true, x: pts[0].x, y: pts[0].y, w: widthAt(stroke, pts[0].p) });
    return out;
  }
  let ax = pts[0].x;
  let ay = pts[0].y;
  for (let i = 1; i < pts.length - 1; i++) {
    const b = pts[i];
    const c = pts[i + 1];
    const mx = (b.x + c.x) / 2;
    const my = (b.y + c.y) / 2;
    out.push({ x0: ax, y0: ay, cx: b.x, cy: b.y, x1: mx, y1: my, w: widthAt(stroke, (b.p + c.p) / 2) });
    ax = mx;
    ay = my;
  }
  const last = pts[pts.length - 1];
  out.push({ x0: ax, y0: ay, cx: last.x, cy: last.y, x1: last.x, y1: last.y, w: widthAt(stroke, last.p) });
  return out;
}

function paint(ctx, strokes) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    for (const seg of segmentsFor(stroke)) {
      if (seg.dot) {
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, seg.w / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(seg.x0, seg.y0);
      ctx.quadraticCurveTo(seg.cx, seg.cy, seg.x1, seg.y1);
      ctx.lineWidth = seg.w;
      ctx.stroke();
    }
  }
}

function inkBounds(strokes, pad = PAD) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stroke of strokes) {
    for (const seg of segmentsFor(stroke)) {
      const r = seg.w / 2;
      const xs = seg.dot ? [seg.x] : [seg.x0, seg.cx, seg.x1];
      const ys = seg.dot ? [seg.y] : [seg.y0, seg.cy, seg.y1];
      minX = Math.min(minX, ...xs.map((v) => v - r));
      maxX = Math.max(maxX, ...xs.map((v) => v + r));
      minY = Math.min(minY, ...ys.map((v) => v - r));
      maxY = Math.max(maxY, ...ys.map((v) => v + r));
    }
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
}

function buildSvg(strokes, background) {
  const b = inkBounds(strokes);
  if (!b) return '';
  const groups = strokes.map((stroke) => {
    const parts = [];
    for (const seg of segmentsFor(stroke)) {
      if (seg.dot) parts.push(`<circle cx="${fmt(seg.x)}" cy="${fmt(seg.y)}" r="${fmt(seg.w / 2)}"/>`);
      else parts.push(`<path d="M${fmt(seg.x0)} ${fmt(seg.y0)}Q${fmt(seg.cx)} ${fmt(seg.cy)} ${fmt(seg.x1)} ${fmt(seg.y1)}" stroke-width="${fmt(seg.w)}"/>`);
    }
    return `<g fill="${stroke.color}" stroke="${stroke.color}" stroke-linecap="round" stroke-linejoin="round">${parts.join('')}</g>`;
  }).join('');
  const bg = background ? `<rect x="${fmt(b.x)}" y="${fmt(b.y)}" width="${fmt(b.w)}" height="${fmt(b.h)}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(b.w)}" height="${Math.round(b.h)}" viewBox="${fmt(b.x)} ${fmt(b.y)} ${fmt(b.w)} ${fmt(b.h)}" role="img" aria-label="Drawn signature">
<title>Drawn signature</title>
${bg}${groups}
</svg>`;
}

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

function init(root) {
  const canvas = root.querySelector('[data-sig-canvas]');
  const ctx = canvas.getContext('2d');
  const stage = root.querySelector('.sig-stage');
  const empty = root.querySelector('[data-sig-empty]');
  const guides = root.querySelector('[data-sig-guides]');
  const status = root.querySelector('[data-sig-status]');
  const undoBtn = root.querySelector('[data-sig-undo]');
  const clearBtn = root.querySelector('[data-sig-clear]');
  const guideBtn = root.querySelector('[data-sig-guide-toggle]');
  const widthInput = root.querySelector('[data-sig-width]');
  const widthOut = root.querySelector('[data-sig-width-out]');
  const colorOut = root.querySelector('[data-sig-color-out]');
  const colorInput = root.querySelector('[data-sig-color-input]');
  const scaleOut = root.querySelector('[data-sig-scale-out]');
  const outNote = root.querySelector('[data-sig-out-note]');

  const state = {
    strokes: [],
    drawing: null,
    color: '#211B17',
    width: 4,
    scale: 3,
    bg: null,
    guide: true,
    armed: false,
    armTimer: 0,
  };

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    paint(ctx, state.strokes);
  }

  let frame = 0;
  function requestDraw() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }

  function pointsOf(strokes) {
    return strokes.reduce((n, s) => n + s.points.length, 0);
  }

  function exportHint() {
    if (!state.strokes.length) {
      outNote.textContent = 'Ink-cropped and transparent. The pixel size appears after the first stroke.';
      return;
    }
    const b = inkBounds(state.strokes);
    const px = `${Math.round(b.w * state.scale)} × ${Math.round(b.h * state.scale)} px`;
    outNote.textContent = `PNG crop ${px} · ${state.bg ? 'cream background' : 'transparent'} · SVG stays vector.`;
  }

  function sync() {
    const n = state.strokes.length;
    undoBtn.disabled = n === 0;
    clearBtn.disabled = n === 0;
    empty.classList.toggle('is-hidden', n > 0);
    if (stage) stage.classList.toggle('is-empty', n === 0);
    status.textContent = n ? `${n} stroke${n === 1 ? '' : 's'} · ${pointsOf(state.strokes)} points` : 'Empty canvas';
    exportHint();
  }

  function disarm() {
    state.armed = false;
    clearTimeout(state.armTimer);
    clearBtn.classList.remove('is-armed');
    clearBtn.textContent = 'Clear';
  }

  function pointOf(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    return {
      x: Math.min(W, Math.max(0, x)),
      y: Math.min(H, Math.max(0, y)),
      p: e.pressure > 0 ? e.pressure : 0.5,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    disarm();
    canvas.setPointerCapture(e.pointerId);
    state.drawing = { color: state.color, width: state.width, points: [pointOf(e)] };
    state.strokes.push(state.drawing);
    draw();
    sync();
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!state.drawing) return;
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    let added = false;
    for (const ev of events) {
      const p = pointOf(ev);
      const last = state.drawing.points[state.drawing.points.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) < 0.7) continue;
      state.drawing.points.push(p);
      added = true;
    }
    if (added) {
      requestDraw();
      sync();
    }
    e.preventDefault();
  });

  function finish(e) {
    if (!state.drawing) return;
    state.drawing = null;
    draw();
    sync();
    if (e && e.pointerId != null && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }

  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  undoBtn.addEventListener('click', () => {
    if (!state.strokes.length) return;
    state.strokes.pop();
    draw();
    sync();
  });

  clearBtn.addEventListener('click', () => {
    if (!state.strokes.length) return;
    if (!state.armed) {
      state.armed = true;
      clearBtn.classList.add('is-armed');
      clearBtn.textContent = 'Confirm clear';
      state.armTimer = setTimeout(disarm, 3500);
      return;
    }
    disarm();
    const backup = state.strokes;
    state.strokes = [];
    draw();
    sync();
    toast('Canvas cleared', {
      action: 'Undo',
      onAction: () => {
        state.strokes = backup;
        draw();
        sync();
      },
    });
  });

  guideBtn.addEventListener('click', () => {
    state.guide = !state.guide;
    guideBtn.setAttribute('aria-pressed', String(state.guide));
    guides.hidden = !state.guide;
  });

  widthInput.addEventListener('input', () => {
    state.width = Number(widthInput.value);
    widthOut.textContent = `${state.width} px`;
  });

  function setColor(hex) {
    state.color = hex;
    colorOut.textContent = hex.toUpperCase();
    colorInput.value = hex;
    root.querySelectorAll('[data-sig-color]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.sigColor.toLowerCase() === hex.toLowerCase()));
    });
  }

  root.querySelectorAll('[data-sig-color]').forEach((b) => {
    b.addEventListener('click', () => setColor(b.dataset.sigColor));
  });
  colorInput.addEventListener('input', () => setColor(colorInput.value));

  root.querySelectorAll('[data-sig-scale]').forEach((b) => {
    b.addEventListener('click', () => {
      state.scale = Number(b.dataset.sigScale);
      root.querySelectorAll('[data-sig-scale]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      scaleOut.textContent = `${state.scale}×`;
      exportHint();
    });
  });

  root.querySelectorAll('[data-sig-bg]').forEach((b) => {
    b.addEventListener('click', () => {
      state.bg = b.dataset.sigBg === 'transparent' ? null : b.dataset.sigBg;
      root.querySelectorAll('[data-sig-bg]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      exportHint();
    });
  });

  root.querySelector('[data-sig-png]').addEventListener('click', () => {
    if (!state.strokes.length) {
      toast('Draw a signature first.');
      return;
    }
    const b = inkBounds(state.strokes);
    const out = document.createElement('canvas');
    out.width = Math.round(b.w * state.scale);
    out.height = Math.round(b.h * state.scale);
    const octx = out.getContext('2d');
    octx.setTransform(state.scale, 0, 0, state.scale, 0, 0);
    if (state.bg) {
      octx.fillStyle = state.bg;
      octx.fillRect(0, 0, b.w, b.h);
    }
    octx.translate(-b.x, -b.y);
    paint(octx, state.strokes);
    out.toBlob((blob) => {
      if (!blob) {
        toast('The PNG could not be built in this browser.');
        return;
      }
      download(blob, `signature-${stamp()}.png`);
      toast(`PNG saved · ${out.width} × ${out.height} px`);
    }, 'image/png');
  });

  root.querySelector('[data-sig-svg]').addEventListener('click', () => {
    if (!state.strokes.length) {
      toast('Draw a signature first.');
      return;
    }
    const svg = buildSvg(state.strokes, state.bg);
    downloadText(svg, `signature-${stamp()}.svg`);
    toast('SVG saved · paths, not text');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.armed) disarm();
  });

  draw();
  sync();
  if (stage) stage.dataset.ready = 'true';
}

const root = document.querySelector('[data-signature]');
if (root) init(root);