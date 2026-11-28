import { DEFAULT_ANSWERS, RULE_KEYS, USE_BRIEFS, shortlist, rankFonts, buildReasons } from './finder-rules.mjs';

const root = document.querySelector('[data-finder]');

if (root) {
  const fonts = JSON.parse(root.dataset.fonts || '[]');
  const form = root.querySelector('[data-ff-form]');
  const sampleInput = root.querySelector('[data-ff-sample]');
  const results = root.querySelector('[data-ff-results]');
  const heading = root.querySelector('[data-ff-head]');
  const summary = root.querySelector('[data-ff-summary]');
  const ranking = root.querySelector('[data-ff-ranking]');
  const reset = root.querySelector('[data-ff-reset]');

  const GROUP = {
    signature: 'Signature',
    classic: 'Classic',
    calligraphy: 'Calligraphy',
    modern: 'Modern & Bold',
  };

  let sample = sampleInput ? sampleInput.value : 'Maya Ellis';

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  const answers = () => {
    const data = new FormData(form);
    return Object.fromEntries(RULE_KEYS.map((key) => [key, String(data.get(key) || DEFAULT_ANSWERS[key])]));
  };

  function card(row, index, active, line) {
    const { font } = row;
    const li = el('li', 'ff-result');
    li.dataset.slug = font.slug;

    const rank = el('div', 'ff-rank', String(index + 1).padStart(2, '0'));
    if (index === 0) rank.append(el('em', null, 'Top'));

    const main = el('div', 'ff-result-main');
    const top = el('div', 'ff-result-top');
    const face = el('h4', 'ff-face', font.family);
    face.style.fontFamily = font.css;
    const rules = el('span', 'ff-rules', `${row.rules} / 4 rules`);
    rules.title = 'Rules passed for these answers';
    top.append(face, rules);

    const sampleLine = el('p', 'ff-sample-line', line);
    sampleLine.style.fontFamily = font.css;

    const reasons = el('ul', 'ff-reasons');
    buildReasons(font, active).forEach((reason) => reasons.append(el('li', null, reason)));

    const caution = el('p', 'ff-caution');
    caution.append(el('span', null, 'Heads up'), document.createTextNode(` ${font.caution}`));

    const foot = el('div', 'ff-foot-row');
    const meta = el('span', 'ff-group', `${GROUP[font.group] || font.group} · ${font.license === 'OFL' ? 'SIL OFL' : 'Apache 2.0'} · by ${font.designer}`);
    const open = el('a', 'ff-open', 'Open in studio');
    open.href = `/cursive-font-generator/?font=${font.slug}`;
    open.insertAdjacentHTML('beforeend', '<svg class="icon" aria-hidden="true"><use href="#i-arrow"></use></svg>');
    foot.append(meta, open);

    main.append(top, sampleLine, reasons, caution, foot);
    li.append(rank, main);
    return li;
  }

  function allRow(row, index) {
    const li = el('li', 'ff-all-row');
    li.append(el('span', 'ff-all-rank', String(index + 1).padStart(2, '0')));

    const wrap = el('span', 'ff-all-face-wrap');
    const link = el('a', 'ff-all-face', row.font.family);
    link.href = `/cursive-font-generator/?font=${row.font.slug}`;
    link.style.fontFamily = row.font.css;
    wrap.append(link);
    if (row.tagged) {
      const tag = el('span', 'ff-all-tag', 'tag');
      tag.title = 'Carries a use tag for this brief';
      wrap.append(tag);
    }

    li.append(wrap, el('span', 'ff-all-rules', `${row.rules}/4`), el('span', 'ff-all-fit', row.fit.toFixed(2)));
    return li;
  }

  function render() {
    if (!fonts.length || !results) return;
    const active = answers();
    const list = shortlist(fonts, active, 4);
    const perfect = list.filter((row) => row.rules === 4).length;
    if (heading) heading.textContent = (USE_BRIEFS[active.use] || {}).head || 'Shortlist';
    if (summary) summary.textContent = `Top 4 of ${fonts.length} · ${perfect} with all four rules`;
    results.replaceChildren(...list.map((row, index) => card(row, index, active, sample || 'Your text')));
    if (ranking) ranking.replaceChildren(...rankFonts(fonts, active).map(allRow));
  }

  form?.addEventListener('change', (event) => {
    if (event.target instanceof HTMLInputElement && event.target.type === 'radio') render();
  });

  sampleInput?.addEventListener('input', () => {
    sample = sampleInput.value.trim() ? sampleInput.value : 'Your text';
    results?.querySelectorAll('.ff-sample-line').forEach((node) => { node.textContent = sample; });
  });

  reset?.addEventListener('click', () => {
    if (!form) return;
    form.querySelectorAll('input[type="radio"]').forEach((input) => {
      input.checked = DEFAULT_ANSWERS[input.name] === input.value;
    });
    if (sampleInput) sampleInput.value = 'Maya Ellis';
    sample = 'Maya Ellis';
    render();
  });

  render();
}