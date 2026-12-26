import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.glb': 'model/gltf-binary', '.md': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.md']);

// Entrega os arquivos do jogo (dist/). Endereço desconhecido abre o jogo.
export function staticFiles(root) {
  const base = normalize(root);
  const find = (pathname) => {
    try {
      const path = normalize(join(base, decodeURIComponent(pathname)));
      const stat = statSync(path);
      if (path.startsWith(base + sep) && stat.isFile()) return { path, stat };
    } catch { /* endereço malformado ou arquivo inexistente */ }
    return null;
  };

  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const pathname = req.url.split('?')[0];
    const file = find(pathname) ?? (extname(pathname) ? null : find('/index.html'));
    if (!file) { res.writeHead(404).end(); return; }
    const ext = extname(file.path);
    const tag = `W/"${file.stat.size.toString(36)}-${Math.round(file.stat.mtimeMs).toString(36)}"`;
    const headers = {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream', ETag: tag,
      'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, headers).end(); return; }
    const gzip = COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    if (gzip) Object.assign(headers, { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    else headers['Content-Length'] = file.stat.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = createReadStream(file.path);
    stream.on('error', () => res.destroy());
    (gzip ? stream.pipe(createGzip()) : stream).pipe(res);
  };
}
