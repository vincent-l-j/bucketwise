// Local server so dist/index.html can auto-load ../data/*.csv (browsers block that from file://).
// Serves only dist/ and data/, on localhost only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const port = Number(process.env.PORT) || 8080;
const allowed = ['dist', 'data'].map(d => path.join(root, d) + path.sep);
const types = { '.html': 'text/html; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.js': 'text/javascript' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/') { res.writeHead(302, { Location: '/dist/index.html' }); return res.end(); }
  const file = path.join(root, decodeURIComponent(url.pathname));
  if (!allowed.some(dir => file.startsWith(dir))) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  });
}).listen(port, '127.0.0.1', () => console.log(`Bucketwise: http://localhost:${port}/`));
