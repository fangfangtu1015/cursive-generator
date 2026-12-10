import { FONTS } from './fonts.mjs';
import { UNICODE_STYLES } from './unicode-styles.mjs';
import { FONT_NOTES } from './font-notes.mjs';

export const SITE = {
  name: 'Cursive Generator',
  shortName: 'CursiveGen',
  // Keep in sync with `site` in astro.config.mjs
  origin: 'https://cursgen.com',
  email: 'hello@cursgen.com',
  tagline: 'Real cursive fonts and copy-paste Unicode styles, generated in your browser.',
  published: '2026-11-25',
  updated: '2026-11-26',
};

export const url = (p) => `${SITE.origin}${p}`;

export const GROUPS = {
  signature: { label: 'Signature Styles', blurb: 'High-contrast formal scripts with long flourishes — the group most people mean by “cursive signature”.' },
  classic: { label: 'Classic Handwriting', blurb: 'Connected schoolbook-style hands that stay readable at small sizes.' },
  calligraphy: { label: 'Calligraphy Fonts', blurb: 'Pointed-pen and engraver reproductions: thin hairlines, heavy shades, tight joins.' },
  modern: { label: 'Modern & Bold', blurb: 'Casual marker and brush hands — heavier, looser, less formal.' },
};

/* The published taxonomy is 6 / 8 / 5 / 9, not whatever the generated metrics happened to
   default to. These five reassignments are the approved grouping shown on the homepage. */
const GROUP_FIX = {
  mrssaintdelafield: 'signature',
  pinyonscript: 'calligraphy',
  grandhotel: 'classic',
  herrvonmuellerhoff: 'modern',
  yellowtail: 'modern',
};
const GROUPED_FONTS = FONTS.map((f) => (GROUP_FIX[f.slug] ? { ...f, group: GROUP_FIX[f.slug] } : f));

export const FONTS_BY_GROUP = Object.keys(GROUPS).reduce((acc, g) => {
  acc[g] = GROUPED_FONTS.filter((f) => f.group === g).map((f) => ({ ...f, ...(FONT_NOTES[f.slug] || {}) }));
  return acc;
}, {});

export const ALL_FONTS = GROUPED_FONTS.map((f) => ({ ...f, ...(FONT_NOTES[f.slug] || {}) }));
export const FONT_BY_SLUG = Object.fromEntries(ALL_FONTS.map((f) => [f.slug, f]));
export const UNICODE = UNICODE_STYLES;

/** Measured from the TrueType tables, not from metadata: see scripts/font-metrics.mjs. */
export const measured = (f) => {
  const m = f.m;
  return {
    ...m,
    ratio: m.xHeight / m.capHeight,
    overhang: m.capHeight > 1 || m.hheaAsc > 1,
    os2Wrong: m.typoCap > 0 && Math.abs(m.typoCap - m.capHeight) > 0.05,
  };
};
export const MEASURED = Object.fromEntries(ALL_FONTS.map((f) => [f.slug, measured(f)]));
export const widthOf = (font, text) => [...text].reduce((a, c) => a + (font.m.adv[c] ?? font.m.adv['.'] ?? 0.5), 0);

const ALPHA = 'abcdefghijklmnopqrstuvwxyz'.split('');
const CAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Sidebearings measured out of each font's glyf box and hmtx advance. Ink that reaches or crosses
 * the right edge of an advance is an exit stroke; ink starting at or left of the origin is an entry
 * stroke. A hand only connects when a pair has both, which is why the two counts are kept apart.
 */
export const overhang = (f) => {
  const lows = ALPHA.map((c) => f.m.sb[c]).filter(Boolean);
  const caps = CAPS.map((c) => f.m.sb[c]).filter(Boolean);
  const worst = lows.reduce((a, s) => (s.rsb < a.rsb ? s : a), lows[0]);
  return {
    lower: lows.filter((s) => s.rsb < 0).length,
    reach: lows.filter((s) => s.rsb < 0.02).length,
    entry: lows.filter((s) => s.lsb < 0.02).length,
    upper: caps.filter((s) => s.rsb < 0).length,
    worstLetter: ALPHA[lows.indexOf(worst)],
    worst: worst.rsb,
    lineBox: f.m.hheaAsc - f.m.hheaDesc + f.m.lineGap,
    inkSpan: Math.max(f.m.capHeight, f.m.ascenderHeight) + Math.abs(f.m.descenderDepth),
  };
};
export const OVERHANG = Object.fromEntries(ALL_FONTS.map((f) => [f.slug, overhang(f)]));
export const LINE_BOX_MIN = Math.min(...ALL_FONTS.map((f) => OVERHANG[f.slug].lineBox));
export const LINE_BOX_MAX = Math.max(...ALL_FONTS.map((f) => OVERHANG[f.slug].lineBox));

/**
 * Code-point coverage of the files this site actually ships (latin + latin-ext subsets),
 * read from the unicode-range each subset declares. Anything outside falls back to a system font.
 */
function inRanges(ranges, ch) {
  const cp = ch.codePointAt(0);
  return ranges.some((r) => r.split(',').some((seg) => {
    const m = seg.trim().match(/^U\+([0-9A-F]+)(?:-([0-9A-F]+))?$/);
    if (!m) return false;
    const a = parseInt(m[1], 16);
    const b = m[2] ? parseInt(m[2], 16) : a;
    return cp >= a && cp <= b;
  }));
}
export const supportsChar = (font, ch) => inRanges(font.ranges, ch);
export const missingChars = (font, text) => [...new Set([...text].filter((c) => c.trim() && !/[a-zA-Z0-9\-'&.,!?:;()]/.test(c)))]
  .filter((c) => !inRanges(font.ranges, c));
export const LATIN_ONLY = FONTS.filter((f) => !f.ext.length).map((f) => f.family);

/**
 * Field-length limits used by the character counter.
 * `verified` records how the number was established, because the counter is a factual claim:
 *  - "official"  = the platform publishes the number
 *  - "observed"  = the platform enforces the number in its own UI but does not publish it
 *  - "weighted"  = the field counts some code points as more than one character
 */
export const PLATFORMS = [
  { id: 'instagram', name: 'Instagram', field: 'Bio', chip: 'Instagram bio', chipTitle: 'Instagram bio: enforced by the app, not published in its help centre.', limit: 150, verified: 'observed', note: 'Instagram does not state the bio limit in its Help Centre; the field stops accepting input at 150 characters.' },
  { id: 'discord', name: 'Discord', field: 'About Me', chip: 'Discord', chipTitle: 'Discord About Me: 190 characters, published in Discord\'s Custom Profiles help article.', limit: 190, verified: 'official', note: 'Discord’s “Custom Profiles” help article states “Up to 190 characters (this includes emojis, markdown text, and links).”' },
  { id: 'tiktok', name: 'TikTok', field: 'Bio', chip: 'TikTok bio', chipTitle: 'TikTok bio: enforced by the app, not published in its help centre.', limit: 80, verified: 'observed', note: 'Enforced by the app’s bio field; TikTok’s Help Centre does not publish the number.' },
  { id: 'x', name: 'X / Twitter', field: 'Profile bio', chip: 'X bio', chipTitle: 'X profile bio: enforced by the app. X weights some glyphs as more than one character.', limit: 160, verified: 'observed', note: 'Enforced by the profile editor.' },
  { id: 'youtube', name: 'YouTube', field: 'Channel description', chip: 'YouTube', chipTitle: 'YouTube channel description: 1,000 characters, from the Data API reference.', limit: 1000, verified: 'official', note: 'The YouTube Data API reference gives the channel snippet.description “maximum length of 1000 characters.”' },
];

/**
 * Compatibility tiers for Unicode substitution, derived from which Unicode plane the
 * letters live in and what the standard itself says about the block.
 */
export const COMPAT = {
  bmp: {
    tier: 'Widely supported',
    level: 3,
    short: 'Good on iOS, Android, Windows and macOS',
    detail: 'These letters live in the Basic Multilingual Plane and are covered by the fonts shipped with every mainstream OS since roughly 2010.',
  },
  smp: {
    tier: 'Needs a symbol font',
    level: 2,
    short: 'Renders in most modern apps, can show as “□” on older devices',
    detail: 'Mathematical Alphanumeric Symbols (U+1D400–U+1D7FF) sit in Plane 1, outside the BMP. A device only shows them if a math/symbol font is reachable to the app — keyboards, webviews and older Android builds are the usual failure points.',
  },
  caution: {
    tier: 'Mixed support',
    level: 1,
    short: 'Frequently falls back to plain letters or boxes',
    detail: 'Drawn from several blocks of phonetic and historic letters, so coverage varies font by font rather than device by device.',
  },
};

export const COMPAT_FOR_STYLE = (id) => {
  if (id === 'small-caps' || id === 'inverted') return 'caution';
  if (id === 'fullwidth' || id === 'circled') return 'bmp';
  return 'smp';
};

/** Unicode block names, used to report where each copy-paste alphabet actually draws its letters from. */
const BLOCKS = [
  [0x0000, 0x007f, 'Basic Latin'],
  [0x0100, 0x017f, 'Latin Extended-A'],
  [0x0180, 0x024f, 'Latin Extended-B'],
  [0x0250, 0x02af, 'IPA Extensions'],
  [0x02b0, 0x02ff, 'Spacing Modifier Letters'],
  [0x0300, 0x036f, 'Combining Diacritical Marks'],
  [0x0370, 0x03ff, 'Greek and Coptic'],
  [0x0400, 0x04ff, 'Cyrillic'],
  [0x0500, 0x052f, 'Cyrillic Supplement'],
  [0x1000, 0x109f, 'Myanmar'],
  [0x1400, 0x167f, 'Unified Canadian Aboriginal Syllabics'],
  [0x1d00, 0x1d7f, 'Phonetic Extensions'],
  [0x1d80, 0x1dbf, 'Supplemental Phonetic Extensions'],
  [0x1e00, 0x1eff, 'Latin Extended Additional'],
  [0x2100, 0x214f, 'Letterlike Symbols'],
  [0x2190, 0x21ff, 'Arrows'],
  [0x2200, 0x22ff, 'Mathematical Operators'],
  [0x2460, 0x24ff, 'Enclosed Alphanumerics'],
  [0x2500, 0x257f, 'Box Drawing'],
  [0x25a0, 0x25ff, 'Geometric Shapes'],
  [0x2e80, 0x2eff, 'CJK Radicals Supplement'],
  [0x3040, 0x30ff, 'Hiragana'],
  [0x3105, 0x312f, 'Bopomofo'],
  [0x31a0, 0x31bf, 'Bopomofo Extended'],
  [0xa720, 0xa7ff, 'Latin Extended-D'],
  [0xff00, 0xffef, 'Halfwidth and Fullwidth Forms'],
  [0x10400, 0x1044f, 'Deseret'],
  [0x1d400, 0x1d7ff, 'Mathematical Alphanumeric Symbols'],
];
export const blockName = (cp) => (BLOCKS.find(([a, b]) => cp >= a && cp <= b) || [0, 0, 'other'])[2];
export const planeOf = (cp) => (cp >> 16);

/**
 * Per-style breakdown of which Unicode blocks the alphabet draws from and how many of its
 * letters sit outside the Basic Multilingual Plane — the factual basis for the compatibility badge.
 */
export const STYLE_BLOCKS = UNICODE.map((s) => {
  const cps = new Set();
  for (const map of [s.upper, s.lower, s.digits]) {
    for (const v of Object.values(map || {})) {
      if ([...v].length === 1) cps.add(v.codePointAt(0));
    }
  }
  const byBlock = {};
  for (const cp of cps) {
    const n = blockName(cp);
    byBlock[n] = (byBlock[n] || 0) + 1;
  }
  const outsideBmp = [...cps].filter((cp) => planeOf(cp) > 0).length;
  return {
    id: s.id,
    letters: cps.size,
    outsideBmp,
    bmpShare: cps.size ? Math.round(((cps.size - outsideBmp) / cps.size) * 100) : 0,
    blocks: Object.entries(byBlock).sort((a, b) => b[1] - a[1]),
  };
});
export const STYLE_BLOCK_BY_ID = Object.fromEntries(STYLE_BLOCKS.map((b) => [b.id, b]));

/**
 * `primary` marks the items that fit on one line in the header at desktop widths. The rest stay
 * in the mobile disclosure panel and the footer, because a nav that wraps eats the viewport.
 */
export const NAV = [
  { label: 'Font Generator', href: '/cursive-font-generator/', primary: true },
  { label: 'Copy & Paste', href: '/cursive-copy-paste/', primary: true },
  { label: 'Names', href: '/cursive-name-generator/', primary: true },
  { label: 'Signature', href: '/cursive-signature-generator/', primary: true },
  { label: 'Letters', href: '/cursive-letters-generator/' },
  { label: 'Tattoo', href: '/cursive-tattoo-font-generator/' },
  { label: 'All Tools', href: '/cursive-tools/', primary: true },
];

export const TOOL_GROUPS = [
  {
    title: 'Generators',
    items: [
      { href: '/', label: 'Cursive Generator', kw: 'cursive generator', desc: 'Both modes on one page: 28 real fonts with PNG/SVG export, and 18 Unicode styles to copy.' },
      { href: '/cursive-font-generator/', label: 'Cursive Font Generator', kw: 'cursive font generator', desc: 'Pick a font, set size and colour, download a transparent PNG or a scalable SVG.' },
      { href: '/cursive-copy-paste/', label: 'Cursive Copy and Paste', kw: 'cursive copy and paste', desc: '18 Unicode styles for bios, captions and game names — no image required.' },
      { href: '/cursive-letters-generator/', label: 'Cursive Letters Generator', kw: 'cursive letters generator', desc: 'Render single letters and monograms, A–Z upper and lower case, as images.' },
    ],
  },
  {
    title: 'Personal',
    items: [
      { href: '/cursive-name-generator/', label: 'Cursive Name Generator', kw: 'cursive name generator', desc: 'Turn a name into 28 lettered versions plus the copy-paste equivalents.' },
      { href: '/cursive-signature-generator/', label: 'Cursive Signature Generator', kw: 'cursive signature generator', desc: 'Signature-grade scripts sized for email, PDF and documents, exported transparent.' },
      { href: '/cursive-tattoo-font-generator/', label: 'Cursive Tattoo Font Generator', kw: 'cursive tattoo font generator', desc: 'Stencil-safe previews with a hairline-width warning for fine scripts.' },
    ],
  },
  {
    title: 'Differences the other generators do not ship',
    items: [
      { href: '/font-compare/', label: 'Font Compare', kw: 'cursive font comparison', desc: 'One sentence rendered in 28 fonts side by side, with joins and legibility noted.' },
      { href: '/signature-pad/', label: 'Signature Pad', kw: 'signature pad online', desc: 'Draw with mouse, trackpad or stylus; export a smoothed PNG or SVG.' },
      { href: '/cursive-worksheet/', label: 'Cursive Worksheet', kw: 'cursive worksheet pdf', desc: 'Four-line practice sheets with slant guides, your words, dotted tracing, A4 or Letter.' },
      { href: '/social-preview/', label: 'Social Preview', kw: 'instagram bio font preview', desc: 'See the style inside an Instagram, TikTok, Discord or X profile card before you paste.' },
      { href: '/cursive-font-finder/', label: 'Cursive Font Finder', kw: 'best cursive font', desc: 'Answer four questions about the job, get a shortlist from the 28 with reasons.' },
    ],
  },
  {
    title: 'Phrases and reference',
    items: [
      { href: '/happy-birthday-in-cursive/', label: 'Happy Birthday in Cursive', kw: 'happy birthday in cursive', desc: 'Birthday lettering in real fonts, plus the copy-paste versions for cards and captions.' },
      { href: '/love-in-cursive/', label: 'Love in Cursive', kw: 'love in cursive', desc: '“Love” and longer romantic phrases, sized for tattoos, envelopes and wall art.' },
      { href: '/names-in-cursive/', label: 'Names in Cursive', kw: 'names in cursive', desc: 'A working list of common names rendered in connected scripts.' },
      { href: '/cursive-alphabet/', label: 'Cursive Alphabet', kw: 'cursive alphabet', desc: 'A–Z and a–z letterforms in every font, with join points marked.' },
      { href: '/cursive-tools/', label: 'All Cursive Tools', kw: 'cursive tools', desc: 'Every generator, comparison and practice sheet on this site in one list.' },
    ],
  },
];

export const BLOG = [
  { slug: 'why-cursive-text-looks-different-on-iphone-and-android', title: 'Why Does Cursive Text Look Different on iPhone and Android?', desc: 'The same styled text, two different pictures: how device fonts decide what copied cursive characters look like, why Plane 1 letters turn into boxes, and what to test before you paste.' },
  { slug: 'how-to-write-in-cursive', title: 'How to Write in Cursive: Formation, Joins and Rhythm', desc: 'The four stroke families every lowercase letter is built from, which capitals refuse to join, and a practice routine that does not waste a page.' },
  { slug: 'cursive-vs-calligraphy', title: 'Cursive vs Calligraphy vs Script: What the Words Actually Mean', desc: 'Three words the typography industry uses precisely and everyone else uses interchangeably — plus the paleographic taxonomy of joined hands.' },
  { slug: 'best-cursive-fonts-for-tattoos', title: 'Best Cursive Fonts for Tattoos, and Where Fine Scripts Fail', desc: 'What happens to a hairline in ink, which of the 28 survives it, and how to hand a letterer something usable.' },
  { slug: 'cursive-fonts-for-instagram-bio', title: 'Cursive Fonts for an Instagram Bio: What Actually Renders', desc: 'Why “𝓪” is a different letter rather than styled text, what that costs you in search, and which fonts to use instead.' },
  { slug: 'cursive-writing-practice', title: 'Cursive Writing Practice: Methods, Paper and a Schedule', desc: 'Palmer, Zaner-Bloser, D’Nealian and Handwriting Without Tears compared, and what the handwriting research really found.' },
];
