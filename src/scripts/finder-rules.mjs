import { FIND_RULES } from '../data/font-notes.mjs';

export const RULE_KEYS = ['use', 'formality', 'scale', 'length'];

export const DEFAULT_ANSWERS = {
  use: 'signature',
  formality: 'formal',
  scale: 'medium',
  length: 'one',
};

const TAG_BONUS = 12;

export const USE_BRIEFS = {
  signature: { head: 'For a signature', short: 'a signature' },
  social: { head: 'For a social bio', short: 'a social bio' },
  invitation: { head: 'For an invitation', short: 'an invitation' },
  logo: { head: 'For a logo', short: 'a logo' },
  tattoo: { head: 'For a tattoo stencil', short: 'a tattoo stencil' },
  practice: { head: 'For handwriting practice', short: 'handwriting practice' },
  print: { head: 'For large print', short: 'large print' },
};

const CONTRAST = {
  low: 'even stroke weight',
  medium: 'medium stroke contrast',
  high: 'high stroke contrast',
};
const JOIN = {
  full: 'fully joined',
  partial: 'partly joined',
  broken: 'broken joins',
  none: 'unjoined letters',
};
const SLANT = { steep: 'steep slant', slight: 'slight slant', none: 'upright stance' };

const hasUseTag = (font, use) => (use === 'practice'
  ? font.uses.includes('education') || font.uses.includes('kid')
  : font.uses.includes(use));

function fitFor(font, answers) {
  const ratio = font.x / font.cap;
  const contrast = { low: 0, medium: 1, high: 2 }[font.contrast] ?? 1;

  if (answers.use === 'tattoo') {
    const weight = font.contrast === 'low' ? 1.4 : font.contrast === 'medium' ? 0.3 : 0;
    return weight + ratio * 0.6 + (font.join === 'full' ? 0.2 : 0);
  }
  if (answers.scale === 'small') {
    return (2 - contrast) * 0.3 + ratio * 0.7 + (font.join === 'full' ? 0.15 : 0);
  }
  if (answers.length === 'para') {
    return (2 - contrast) * 0.3 + ratio * 0.7 + (font.join === 'full' ? 0.1 : 0);
  }
  if (answers.scale === 'large') {
    return contrast * 0.2 + font.cap * 0.5 + ratio * 0.2;
  }

  let fit = ratio * 0.6;
  if (answers.formality === 'formal' && font.slant === 'steep') fit += 0.15;
  if (answers.length === 'line' && font.join === 'full') fit += 0.1;
  if (answers.use === 'practice' && (font.uses.includes('education') || font.uses.includes('kid'))) fit += 0.25;
  if (answers.use === 'print' && font.contrast === 'low') fit += 0.2;
  return fit;
}

export function scoreFont(font, answers) {
  const matched = [];
  for (const key of RULE_KEYS) {
    const rule = FIND_RULES[key] && FIND_RULES[key][answers[key]];
    let hit = false;
    if (rule) {
      try { hit = !!rule(font); } catch { hit = false; }
    }
    if (hit) matched.push(key);
  }
  const tagged = !!(answers.use && hasUseTag(font, answers.use));
  const fit = fitFor(font, answers);
  return {
    rules: matched.length,
    matched,
    tagged,
    fit,
    total: matched.length * 10 + (tagged ? TAG_BONUS : 0) + fit,
  };
}

export function rankFonts(fonts, answers) {
  return fonts
    .map((font) => ({ font, ...scoreFont(font, answers) }))
    .sort((a, b) => b.total - a.total || (a.font.family < b.font.family ? -1 : a.font.family > b.font.family ? 1 : 0));
}

export const shortlist = (fonts, answers, count = 4) => rankFonts(fonts, answers).slice(0, count);

export function buildReasons(font, answers) {
  const reasons = [];
  const tagged = hasUseTag(font, answers.use);
  const lead = font.tone ? `${font.tone}. ` : '';

  if (answers.use === 'signature') {
    reasons.push(lead + (tagged
      ? `Tagged for signatures, with ${JOIN[font.join]} letters and ${CONTRAST[font.contrast]}.`
      : `No signature tag, so it qualifies on ${JOIN[font.join]} letters and ${CONTRAST[font.contrast]}.`));
  } else if (answers.use === 'social') {
    reasons.push(lead + (tagged
      ? `Tagged for social use, where ${CONTRAST[font.contrast]} holds a short bio steady at profile size.`
      : `The social rule takes it on ${CONTRAST[font.contrast]} and ${JOIN[font.join]} letters.`));
  } else if (answers.use === 'invitation') {
    reasons.push(lead + (font.uses.includes('wedding')
      ? 'Tagged for invitations and wedding stationery — the brief’s core signal.'
      : 'Tagged for invitations — the brief’s core signal.'));
  } else if (answers.use === 'logo') {
    reasons.push(lead + (font.uses.includes('logo')
      ? `Tagged for logo work, where ${CONTRAST[font.contrast]} keeps the silhouette alive at small sizes.`
      : `Tagged for branding, where ${CONTRAST[font.contrast]} keeps the mark from turning grey when it shrinks.`));
  } else if (answers.use === 'tattoo') {
    reasons.push(`${lead}Stencil check: ${JOIN[font.join]}, ${CONTRAST[font.contrast]}. Confirm the hairline at your real size before booking.`);
  } else if (answers.use === 'practice') {
    if (font.slug === 'cedarvillecursive') {
      reasons.push(`${lead}The schoolbook hand: plain joins, no swashes, and the letter shapes teachers actually use.`);
    } else if (tagged) {
      reasons.push(`${lead}Tagged for teaching or young writers, where a simple skeleton beats a flourish.`);
    } else {
      reasons.push(`${lead}No classroom tag; it reaches this shortlist on measured size and stroke behaviour, not on its use label.`);
    }
  } else if (answers.use === 'print') {
    reasons.push(lead + (font.contrast === 'high'
      ? 'High contrast is manageable at poster sizes, and the family ships a bold weight for the shades.'
      : `${CONTRAST[font.contrast]} keeps it stable when enlarged, without hairlines to lose.`));
  }

  if (answers.formality === 'formal') {
    reasons.push(`Formal read from a ${SLANT[font.slant]}, ${CONTRAST[font.contrast]} and ${JOIN[font.join]}.`);
  } else if (answers.formality === 'neutral') {
    reasons.push(`Relaxed but not sloppy: ${JOIN[font.join]}, ${SLANT[font.slant]}, ${CONTRAST[font.contrast]}.`);
  } else {
    reasons.push(`Casual signal from ${JOIN[font.join]} and ${CONTRAST[font.contrast]}.`);
  }

  if (answers.use === 'tattoo') {
    reasons.push(`Measured shape: x-height ${font.x.toFixed(2)} em under a ${font.cap.toFixed(2)} em cap — a ${(font.x / font.cap).toFixed(2)} ratio, with counters that stay open when the ink spreads.`);
  } else if (answers.scale === 'small') {
    reasons.push(`Small-size check: x-height ${font.x.toFixed(2)} em against a ${font.cap.toFixed(2)} em cap (ratio ${(font.x / font.cap).toFixed(2)}), with ${CONTRAST[font.contrast]} — the lowercase is what survives a ring or a caption.`);
  } else if (answers.length === 'para') {
    reasons.push(`Measured x-height ${font.x.toFixed(2)} em against a ${font.cap.toFixed(2)} em cap (ratio ${(font.x / font.cap).toFixed(2)}): the higher the ratio, the more of a long line sits at reading size.`);
  } else if (answers.length === 'line') {
    reasons.push(`Join reach: ${font.reach} of 26 lowercase letters carry ink into the next advance, with entry strokes on ${font.entry}.`);
  } else if (answers.scale === 'large') {
    reasons.push(`Large-setting metrics: cap height ${font.cap.toFixed(2)} em and ${CONTRAST[font.contrast]} — the parts of a face that read across a room.`);
  } else {
    reasons.push(`Short-string metrics: cap ${font.cap.toFixed(2)} em and x-height ${font.x.toFixed(2)} em — a one-word setting shows the capitals first.`);
  }

  return reasons;
}