const roots = document.querySelectorAll('[data-alpha]');

roots.forEach((root) => {
  const fonts = JSON.parse(root.dataset.fonts || '[]');
  if (!fonts.length) return;
  const select = root.querySelector('#alphaSelect');
  const caps = root.querySelector('[data-alpha-caps]');
  const lower = root.querySelector('[data-alpha-lower]');
  const digits = root.querySelector('[data-alpha-digits]');
  const use = root.querySelector('[data-alpha-use]');
  const joinCells = lower ? [...lower.querySelectorAll('.alpha-cell')] : [];

  let current = select?.value || fonts[0].slug;

  function paintJoins(font) {
    if (!joinCells.length) return;
    const entry = font.entry || '';
    const exit = font.exit || '';
    joinCells.forEach((cell) => {
      const l = cell.textContent;
      const e = entry.includes(l);
      const x = exit.includes(l);
      cell.dataset.join = e && x ? 'both' : e ? 'entry' : x ? 'exit' : 'none';
    });
  }

  function render(slug) {
    const font = fonts.find((f) => f.slug === slug) || fonts[0];
    current = font.slug;
    select.value = font.slug;
    [caps, lower, digits].forEach((grid) => { if (grid) grid.style.fontFamily = font.css; });
    paintJoins(font);
    caps?.querySelectorAll('.alpha-cell').forEach((cell) => {
      cell.setAttribute('aria-label', `Capital ${cell.textContent} in ${font.family}`);
    });
    lower?.querySelectorAll('.alpha-cell').forEach((cell) => {
      cell.setAttribute('aria-label', `Lowercase ${cell.textContent} in ${font.family}`);
    });
    digits?.querySelectorAll('.alpha-cell').forEach((cell) => {
      cell.setAttribute('aria-label', `Digit ${cell.textContent} in ${font.family}`);
    });
  }

  select?.addEventListener('change', () => render(select.value));

  root.querySelector('#alphaPrev')?.addEventListener('click', () => {
    const i = fonts.findIndex((f) => f.slug === current);
    render(fonts[(i - 1 + fonts.length) % fonts.length].slug);
  });

  root.querySelector('#alphaNext')?.addEventListener('click', () => {
    const i = fonts.findIndex((f) => f.slug === current);
    render(fonts[(i + 1) % fonts.length].slug);
  });

  use?.addEventListener('click', (event) => {
    const href = use.getAttribute('href') || '#studio';
    if (!href.startsWith('#')) {
      event.preventDefault();
      const [base, hash] = href.split('#');
      window.location.href = `${base}?font=${encodeURIComponent(current)}#${hash || 'studio'}`;
      return;
    }
    event.preventDefault();
    document.dispatchEvent(new CustomEvent('studio:select-font', { detail: current }));
    const target = document.getElementById('studio');
    target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
});