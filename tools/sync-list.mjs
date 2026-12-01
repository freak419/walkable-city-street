#!/usr/bin/env node
/* Copies the rows of projects.js into index.html as plain links, so the list can be read without JavaScript
   (search engines, link previews, old browsers). Also writes the street's title and a schema.org ItemList.
   No packages needed.

     node tools/sync-list.mjs            write index.html
     node tools/sync-list.mjs --check    change nothing; exit 1 if index.html is behind projects.js
     node tools/sync-list.mjs <folder>   work on a copy of the project in another folder                      */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const args = process.argv.slice(2), check = args.includes('--check'), folder = args.find(a => !a.startsWith('--'));
const dir = folder ? path.resolve(folder) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { PROJECTS, STREET } = await import(pathToFileURL(path.join(dir, 'projects.js')).href + '?t=' + Date.now());
const { normalise, listHTML, esc } = await import(pathToFileURL(path.join(dir, 'js/list.js')).href);
const { street, projects, dropped } = normalise(PROJECTS, STREET);
if (dropped) console.warn(`The street holds 12 buildings; ${dropped} more row(s) were left out.`);

const file = path.join(dir, 'index.html'), before = readFileSync(file, 'utf8'); let html = before;
const between = (a, b, body) => { const i = html.indexOf(a), j = html.indexOf(b); if (i < 0 || j < i) throw new Error(`index.html has lost its "${a}" / "${b}" comments`); html = html.slice(0, i + a.length) + body + html.slice(j); };
const text = (re, value) => { if (!re.test(html)) throw new Error('index.html has lost ' + re); html = html.replace(re, (m, a, b) => a + esc(value) + b); };

between('<!-- projects:start -->', '<!-- projects:end -->', '\n      ' + listHTML(projects) + '\n      ');
const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: street.title, description: street.intro, numberOfItems: projects.length,
  itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: p.link, ...(p.tagline ? { description: p.tagline } : {}) })) };
between('<!-- ld:start -->', '<!-- ld:end -->', '\n<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n');
text(/(<title>)[^<]*(<\/title>)/, `${street.title}: a walkable street of projects`);
text(/(<h1 class="plate" id="title">)[^<]*(<\/h1>)/, street.title);
text(/(<span id="hud-title">)[^<]*(<\/span>)/, street.title);
text(/(<p class="lede" id="lede">)[^<]*(<\/p>)/, street.intro);
text(/(<b id="count">)[^<]*(<\/b>)/, String(projects.length));

if (html === before) { console.log(`index.html already matches projects.js (${projects.length} ${projects.length === 1 ? 'project' : 'projects'}).`); process.exit(0); }
if (check) { console.error('index.html is behind projects.js. Run: node tools/sync-list.mjs'); process.exit(1); }
writeFileSync(file, html); console.log(`index.html now lists ${projects.length} ${projects.length === 1 ? 'project' : 'projects'} from projects.js.`);
