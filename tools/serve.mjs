#!/usr/bin/env node
/* A tiny static server for this folder, for hosts and editors that start a project with `npm run dev` or `npm start`.
   No packages. Any static server does the same job (npx serve, python3 -m http.server, nginx, …).

     node tools/serve.mjs            serve the project folder
     node tools/serve.mjs dist       serve the built copy
     node tools/serve.mjs 8741       pick the port (or set PORT); default 5173                                  */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2);
const port = +(args.find(a => /^\d+$/.test(a)) || process.env.PORT || 5173), root = path.resolve(here, args.find(a => !/^\d+$/.test(a)) || '.');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', css: 'text/css', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' };
http.createServer((q, r) => {
  let rel; try { rel = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch (e) { r.writeHead(400); return r.end(); }
  let f = path.join(root, rel); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404, { 'content-type': 'text/plain' }); return r.end('not found'); }
  r.writeHead(200, { 'content-type': TYPES[f.split('.').pop().toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(r);
}).listen(port, '0.0.0.0', () => console.log(`\n  Walkable City street\n\n  Local:   http://localhost:${port}/\n`));
