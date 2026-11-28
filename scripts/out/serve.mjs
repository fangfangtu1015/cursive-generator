// Serves the built `dist/` on :4321 with no Astro dev toolbar, so what you see in the
// browser is byte-for-byte what would be published.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const PORT = Number(process.env.PORT || 4321);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.xml': 'application/xml', '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const rel = normalize(url === '/' ? `${sep}index.html` : url);
  const root = join('dist');
  const candidates = [join(root, rel), join(root, rel, 'index.html')];
  for (const file of candidates) {
    if (file !== root && !file.startsWith(root + sep)) continue;
    try {
      const buf = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
      return;
    } catch { /* try the next candidate */ }
  }
  res.writeHead(404, { 'content-type': 'text/plain' }).end('404 ' + url);
});

server.listen(PORT, () => console.log(`serving dist/ at http://localhost:${PORT}/`));
