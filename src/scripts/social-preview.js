import { applyUnicode, copy, toast } from './cursive.mjs';

const root = document.querySelector('[data-sp]');
if (root) {
  const styles = JSON.parse(root.dataset.styles || '[]');
  const platforms = JSON.parse(root.dataset.platforms || '[]');
  const styleMap = Object.fromEntries(styles.map((s) => [s.id, s]));
  const input = root.querySelector('[data-sp-input]');
  const tabs = [...root.querySelectorAll('[data-sp-tab]')];
  const panels = [...root.querySelectorAll('[data-sp-panel]')];
  const styleButtons = [...root.querySelectorAll('[data-sp-style]')];
  const bios = [...root.querySelectorAll('[data-sp-bio]')];
  const readout = {
    platform: root.querySelector('[data-sp-platform-label]'),
    limitLabel: root.querySelector('[data-sp-limit-label]'),
    name: root.querySelector('[data-sp-name]'),
    note: root.querySelector('[data-sp-note]'),
    tone: root.querySelector('[data-sp-tone]'),
    toneNote: root.querySelector('[data-sp-tone-note]'),
    meter: root.querySelector('[data-sp-meter]'),
    count: root.querySelector('[data-sp-count]'),
    limit: root.querySelector('[data-sp-limit]'),
    status: root.querySelector('[data-sp-status]'),
    countNote: root.querySelector('[data-sp-count-note]'),
    inputCount: root.querySelector('[data-sp-input-count]'),
  };

  let selectedStyle = root.dataset.selected || styles[0]?.id;
  let activePlatform = tabs[0]?.dataset.spTab || platforms[0]?.id;

  const platformOf = (id) => platforms.find((p) => p.id === id);
  const styled = () => applyUnicode(styleMap[selectedStyle], input.value);

  function setText(el, value) {
    if (el) el.textContent = value;
  }

  function updateTabs(count) {
    for (const tab of tabs) {
      const p = platformOf(tab.dataset.spTab);
      if (!p) continue;
      const counter = tab.querySelector('[data-sp-count-for]');
      setText(counter, String(count));
      tab.classList.toggle('is-over', count > p.limit);
    }
  }

  function updateReadout(count) {
    const p = platformOf(activePlatform);
    const style = styleMap[selectedStyle];
    if (!p || !style) return;
    const remaining = p.limit - count;
    const tone = remaining < 0 ? 'bad' : remaining <= 15 ? 'warn' : 'good';
    setText(readout.platform, `${p.name} · ${p.field}`);
    setText(readout.limitLabel, `${p.limit.toLocaleString('en-US')} max`);
    setText(readout.name, style.name);
    setText(readout.note, style.note);
    setText(readout.tone, style.toneLabel);
    if (readout.tone) readout.tone.className = `sp-tone ${style.tone}`;
    setText(readout.toneNote, style.toneNote);
    if (readout.toneNote) readout.toneNote.className = `sp-tone-note is-${{ bmp: 'good', smp: 'warn', mixed: 'bad' }[style.tone] || 'good'}`;
    if (readout.meter) {
      readout.meter.style.width = `${Math.min(100, (count / p.limit) * 100)}%`;
      readout.meter.className = `is-${tone}`;
    }
    setText(readout.count, String(count));
    setText(readout.limit, p.limit.toLocaleString('en-US'));
    setText(readout.status, remaining < 0 ? `${-remaining} over` : `${remaining} left`);
    if (readout.status) readout.status.className = `sp-status is-${tone}`;
    setText(readout.countNote, p.id === 'x'
      ? 'Counted as Unicode code points. X weights some glyphs above one character, so this bar is a lower bound.'
      : 'Counted as Unicode code points, not UTF-16 units. Platform counters can still weight links, emoji or markdown differently.');
  }

  function render() {
    const text = input.value;
    const out = applyUnicode(styleMap[selectedStyle], text);
    const count = [...out].length;
    const empty = text.trim() === '';

    setText(readout.inputCount, String([...text].length));
    for (const el of bios) {
      el.textContent = empty ? 'Your bio appears here' : out;
      el.classList.toggle('is-empty', empty);
    }
    for (const button of styleButtons) {
      const s = styleMap[button.dataset.spStyle];
      const sample = button.querySelector('[data-sp-style-sample]');
      if (s && sample) sample.textContent = empty ? '' : applyUnicode(s, text);
    }
    updateTabs(count);
    updateReadout(count);
  }

  function selectStyle(id) {
    if (!styleMap[id] || id === selectedStyle) return;
    selectedStyle = id;
    for (const button of styleButtons) {
      button.setAttribute('aria-pressed', button.dataset.spStyle === id ? 'true' : 'false');
    }
    render();
  }

  function selectPlatform(id, focus = false) {
    if (!platformOf(id) || !tabs.some((t) => t.dataset.spTab === id)) return;
    activePlatform = id;
    for (const tab of tabs) {
      const on = tab.dataset.spTab === id;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    }
    for (const panel of panels) panel.hidden = panel.dataset.spPanel !== id;
    updateReadout([...styled()].length);
  }

  input.addEventListener('input', render);

  for (const button of styleButtons) {
    button.addEventListener('click', () => selectStyle(button.dataset.spStyle));
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectPlatform(tab.dataset.spTab));
    tab.addEventListener('keydown', (event) => {
      const i = tabs.indexOf(tab);
      let next = null;
      if (event.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (event.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (event.key === 'Home') next = tabs[0];
      else if (event.key === 'End') next = tabs[tabs.length - 1];
      if (next) {
        event.preventDefault();
        selectPlatform(next.dataset.spTab, true);
      }
    });
  }

  const copyButton = root.querySelector('[data-sp-copy]');
  const plainButton = root.querySelector('[data-sp-copy-plain]');
  copyButton?.addEventListener('click', async () => {
    if (!input.value.trim()) { toast('Type a bio first'); return; }
    toast(await copy(styled()) ? 'Styled bio copied' : 'Copy blocked — select the text manually');
  });
  plainButton?.addEventListener('click', async () => {
    if (!input.value.trim()) { toast('Type a bio first'); return; }
    toast(await copy(input.value) ? 'Plain bio copied' : 'Copy blocked — select the text manually');
  });

  render();
}