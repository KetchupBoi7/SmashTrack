/* A tiny web server for the offline tests, serving a folder at /SmashTrack/
   the way GitHub Pages does, so files can be changed between visits. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

export function serve(root) {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!path.startsWith('/SmashTrack/')) return res.writeHead(404).end();
    path = path.slice('/SmashTrack/'.length) || 'index.html';
    try {
      const body = await readFile(join(root, normalize(path)));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((ok) => server.listen(0, () => ok({ url: 'http://localhost:' + server.address().port + '/SmashTrack/', close: () => server.close() })));
}
