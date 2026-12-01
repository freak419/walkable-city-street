#!/usr/bin/env node
/* For hosts that want a build command and an output folder. The project needs no build: this refreshes the plain
   links in index.html from projects.js (the same as tools/sync-list.mjs) and copies the static files into dist/.

     npm run build        ->  dist/        (build command: npm run build, output directory: dist)               */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist');
execFileSync(process.execPath, [path.join(root, 'tools/sync-list.mjs')], { stdio: 'inherit' });
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of ['index.html', 'projects.js', 'js', 'vendor', 'fonts', 'tex', 'sky', 'images', 'models', 'MODELS.md', 'LICENSE']) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
const size = d => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
console.log(`dist/ is ready: ${(size(out) / 1e6).toFixed(2)} MB of static files, entry dist/index.html`);
