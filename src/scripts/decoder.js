import { copy, toast, countChars } from './cursive.mjs';

const hex = (ch) => 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');

document.querySelectorAll('[data-decoder]').forEach((root) => {
  const styles = JSON.parse(root.dataset.styles || '[]');
  const rev = new Map();
  const flipOnly = new Set();
  const normal = new Set();
  for (const s of styles) {
    for (const map of [s.upper, s.lower, s.digits]) {
      for (const [plain, fancy] of Object.entries(map || {})) {
        if (fancy === plain) continue;
        (s.reverse ? flipOnly : normal).add(fancy);
        if (!rev.has(fancy)) rev.set(fancy, plain);
      }
    }
  }
  for (const c of normal) flipOnly.delete(c);

  const inEl = root.querySelector('[data-dec-in]');
  const outEl = root.querySelector('[data-dec-out]');
  const table = root.querySelector('[data-dec-table]');
  const info = root.querySelector('[data-dec-info]');
  const unflip = root.querySelector('[data-dec-act="unflip"]');

  function decodeChar(ch) {
    if (rev.has(ch)) return rev.get(ch);
    const nf = ch.normalize('NFKD');
    if (/^[A-Za-z0-9]$/.test(nf)) return nf;
    if (/^\(?\w\)?$/.test(nf) && /^[A-Za-z0-9]$/.test(nf[1])) return nf[1];
    return ch;
  }

  function run() {
    let chars = [...inEl.value];
    const flips = chars.filter((c) => flipOnly.has(c)).length;
    const isFlipped = flips > chars.length * 0.25;
    if (unflip.checked && isFlipped) chars = chars.reverse();

    const out = chars.map(decodeChar).join('');
    outEl.textContent = out || ' ';
    outEl.dataset.plain = out;

    const seen = new Map();
    for (const c of chars) if (!seen.has(c)) seen.set(c, decodeChar(c));
    table.textContent = '';
    for (const [c, plain] of seen) {
      const s = document.createElement('span');
      s.className = 'badge ' + (c === plain ? '' : 'brand');
      s.textContent = `${c} ${hex(c)}${c === plain ? '' : ' → ' + plain}`;
      table.appendChild(s);
      table.appendChild(document.createTextNode(' '));
    }
    if (!chars.length) table.textContent = 'Type or paste something to see the code points.';
    info.textContent = `${countChars(out)} plain characters recovered from ${countChars(inEl.value)} pasted ones${isFlipped ? ', order reversed' : ''}.`;
  }

  inEl.addEventListener('input', run);
  unflip.addEventListener('change', run);
  root.addEventListener('click', (e) => {
    const s = e.target.closest('[data-dec-sample]');
    if (s) { inEl.value = s.dataset.decSample; run(); return; }
    if (e.target.matches('[data-dec-act="copy"]')) {
      copy(outEl.dataset.plain ?? '').then((ok) => toast(ok ? 'Plain text copied' : 'Copy failed'));
    }
  });
  run();
});
