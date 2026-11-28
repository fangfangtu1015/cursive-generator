import fs from 'node:fs';
import path from 'node:path';

const routes = [
  'cursive-tattoo-font-generator', 'names-in-cursive', 'cursive-name-generator',
  'cursive-font-generator', 'social-preview', 'signature-pad', 'love-in-cursive',
  'happy-birthday-in-cursive', 'font-compare', 'cursive-copy-paste',
  'cursive-font-finder', 'cursive-letters-generator', 'cursive-signature-generator',
  'cursive-worksheet', 'cursive-tools', 'cursive-alphabet',
  'blog/best-cursive-fonts-for-tattoos', 'blog/cursive-fonts-for-instagram-bio',
  'blog/cursive-vs-calligraphy', 'blog/cursive-writing-practice',
];

function blocks(html) {
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ');
  const m = s.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  s = m ? m[1] : s;
  const out = [];
  const re = /<(h1|h2|h3|h4|p|li|td|th|figcaption|button|label|option|summary|blockquote|span|strong|em|a|div)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  // flatten: collect leaf-ish text runs per tag with class hints
  const tagRe = /<(h1|h2|h3|h4|p|li|td|th|figcaption|blockquote|summary)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let mm;
  while ((mm = tagRe.exec(s))) {
    const text = mm[3].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&times;/g, '×').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const cls = (mm[2].match(/class="([^"]*)"/) || [, ''])[1];
    out.push(`<${mm[1].toLowerCase()}${cls ? ' .' + cls.split(/\s+/).join('.') : ''}> ${text}`);
  }
  return out;
}

fs.mkdirSync('scripts/out/diff', { recursive: true });
for (const r of routes) {
  const f = path.join('dist', r, 'index.html');
  const a = fs.existsSync(path.join('_user_dist_backup', r, 'index.html')) ? blocks(fs.readFileSync(path.join('_user_dist_backup', r, 'index.html'), 'utf8')) : [];
  const b = fs.existsSync(f) ? blocks(fs.readFileSync(f, 'utf8')) : [];
  const fa = a.map((t) => t.replace(/ .*?>/, '>'));
  const fb = b.map((t) => t.replace(/ .*?>/, '>'));
  const freshSet = new Map();
  for (const t of fb) freshSet.set(t, (freshSet.get(t) || 0) + 1);
  const onlyUser = [];
  for (const t of fa) {
    const c = freshSet.get(t) || 0;
    if (c > 0) freshSet.set(t, c - 1); else onlyUser.push(t);
  }
  const userSet = new Map();
  for (const t of fa) userSet.set(t, (userSet.get(t) || 0) + 1);
  const onlySrc = [];
  for (const t of fb) {
    const c = userSet.get(t) || 0;
    if (c > 0) userSet.set(t, c - 1); else onlySrc.push(t);
  }
  fs.writeFileSync(path.join('scripts/out/diff', r.replace(/\//g, '_') + '.txt'),
    '=== ONLY IN USER EDIT ===\n' + onlyUser.join('\n') + '\n\n=== ONLY IN CURRENT SRC RENDER ===\n' + onlySrc.join('\n'));
  console.log(String(r).padEnd(42), 'user-only=' + String(onlyUser.length).padEnd(4), 'src-only=' + String(onlySrc.length).padEnd(4), 'userLines=' + fa.length);
}