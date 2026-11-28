const roots = document.querySelectorAll('[data-compare]');

roots.forEach((root) => {
  const input = root.querySelector('[data-cmp-text]');
  const count = root.querySelector('[data-cmp-count]');
  const size = root.querySelector('[data-cmp-size]');
  const sizeOut = root.querySelector('[data-cmp-size-out]');
  const list = root.querySelector('[data-cmp-list]');
  const sortSel = root.querySelector('[data-cmp-sort]');
  const joinSel = root.querySelector('[data-cmp-join]');
  const result = root.querySelector('[data-cmp-result]');
  const empty = root.querySelector('[data-cmp-empty]');
  const chips = [...root.querySelectorAll('[data-cmp-group]')];
  const rows = [...root.querySelectorAll('[data-cmp-row]')];
  const nums = new Map(rows.map((row) => [row, row.querySelector('[data-cmp-num]')]));
  const catalogue = new Map(rows.map((row, i) => [row, i]));
  const total = rows.length;
  const max = Number(input?.maxLength) || 60;

  function setText(value) {
    const text = value.slice(0, max);
    root.querySelectorAll('[data-cmp-sample]').forEach((sample) => { sample.textContent = text || 'Your text'; });
    if (count) count.textContent = `${text.length} / ${max}`;
  }

  function paint() {
    let shown = 0;
    const group = chips.find((chip) => chip.getAttribute('aria-pressed') === 'true')?.dataset.cmpGroup || 'all';
    const join = joinSel?.value || 'all';
    rows.forEach((row) => {
      const match = (group === 'all' || row.dataset.group === group)
        && (join === 'all' || row.dataset.join === join);
      row.hidden = !match;
      if (match) shown += 1;
    });
    if (result) result.textContent = `Showing ${shown} of ${total}`;
    empty?.classList.toggle('is-visible', shown === 0);
  }

  function order() {
    const key = sortSel?.value || 'catalogue';
    const sorted = [...rows].sort((a, b) => {
      if (key === 'name') return a.dataset.name.localeCompare(b.dataset.name);
      if (key === 'x') return Number(b.dataset.x) - Number(a.dataset.x);
      if (key === 'exit') return Number(b.dataset.exit) - Number(a.dataset.exit);
      if (key === 'entry') return Number(b.dataset.entry) - Number(a.dataset.entry);
      if (key === 'line') return Number(a.dataset.linebox) - Number(b.dataset.linebox);
      return catalogue.get(a) - catalogue.get(b);
    });
    sorted.forEach((row, i) => {
      list.appendChild(row);
      const num = nums.get(row);
      if (num) num.textContent = String(i + 1).padStart(2, '0');
    });
  }

  input?.addEventListener('input', () => setText(input.value));

  root.querySelectorAll('[data-cmp-example]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!input) return;
      input.value = btn.dataset.cmpExample || '';
      setText(input.value);
      input.focus();
    });
  });

  size?.addEventListener('input', () => {
    list.style.setProperty('--cmp-size', `${size.value}px`);
    if (sizeOut) sizeOut.textContent = `${size.value} px`;
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      paint();
    });
  });

  joinSel?.addEventListener('change', paint);
  sortSel?.addEventListener('change', order);

  root.querySelectorAll('[data-cmp-more]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = btn.closest('[data-cmp-row]');
      const detail = row?.querySelector('[data-cmp-detail]');
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      if (detail) detail.hidden = open;
      row?.classList.toggle('is-open', !open);
    });
  });

  root.querySelector('[data-cmp-reset]')?.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.cmpGroup === 'all')));
    if (joinSel) joinSel.value = 'all';
    paint();
  });

  const focusSlug = new URLSearchParams(location.search).get('font');
  const focusRow = focusSlug ? rows.find((row) => row.dataset.slug === focusSlug) : null;
  if (focusRow) {
    focusRow.classList.add('is-focus');
    focusRow.querySelector('[data-cmp-more]')?.click();
    setTimeout(() => focusRow.scrollIntoView({ behavior: 'auto', block: 'center' }), 80);
  }
});