// The creator's test: change ONE row of projects.js (name, image, link) in a private copy of the project and prove that
//   1. the town changes with no other edit: that building's sign, its picture and its door link;
//   2. the on-page list changes with no other edit;
//   3. after `node tools/sync-list.mjs` the saved HTML (what a crawler or a no-JavaScript visitor gets) changes too.
// Then: a row with no image paints a clean poster, a row whose image file is missing does the same, a row can be added and removed.
// usage: node tools/rowedit.mjs <outDir>          (copies the project to <outDir>/copy and serves it on a spare port)
import { chromium, GL, DESK, check, done, ready, fence, walk } from './_lib.mjs';
import fs from 'fs'; import path from 'path'; import http from 'http'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2]; if (!out) { console.log('usage: node tools/rowedit.mjs <outDir>'); process.exit(2); }
const copy = path.resolve(out, 'copy'); fs.rmSync(copy, { recursive: true, force: true }); fs.mkdirSync(copy, { recursive: true });
for (const f of ['index.html', 'projects.js', 'js', 'vendor', 'fonts', 'images', 'tex', 'sky', 'tools']) fs.cpSync(path.join(root, f), path.join(copy, f), { recursive: true });
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', json: 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(copy, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html'))); if (!f.startsWith(copy) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ args: GL });
const pf = path.join(copy, 'projects.js'), read = () => fs.readFileSync(pf, 'utf8'), write = s => fs.writeFileSync(pf, s);
const raw = async () => { const html = await (await fetch(base)).text(); return [...html.matchAll(/<a class="plink" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => ({ href: m[1], text: m[2] })); };
async function look(shot) {
  const ctx = await b.newContext(DESK); await fence(ctx, base); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 140)); });
  await p.addInitScript(() => { window.__hold = true; window.__norender = true; }); await p.goto(base, { waitUntil: 'load' }); await ready(p); await p.click('#enter'); await p.waitForTimeout(300);
  const town = await p.evaluate(() => window.__town.sites.map(s => ({ slug: s.slug, sign: s.signName, picture: s.picture.userData.src, pictureOk: s.picture.userData.ok, pictureError: s.picture.userData.error, style: s.style })));
  const list = await p.$$eval('#list a.plink', a => a.map(x => ({ href: x.getAttribute('href'), text: x.textContent })));
  const doors = []; for (const s of town) { const w = await walk(p, s.slug); doors.push({ slug: s.slug, href: w.href, name: w.cardName, near: w.near }); }
  if (shot) { await p.evaluate(() => { window.__norender = false; const t = window.__town, s = t.sites[0], k = s.side ? 1 : -1; window.__cam = [-k * 3.4, 1.7, s.group.position.z, s.yaw, .22]; }); const d = await p.evaluate(() => window.__town.shot(2, .9)); fs.writeFileSync(path.join(out, shot), Buffer.from(d.split(',')[1], 'base64')); }
  await ctx.close(); return { town, list, doors, errs };
}

const before = await look('row1-before.jpg'), rawBefore = await raw(), src0 = read();
const row0 = src0.match(/\{ name: '([^']+)',\s+link: '([^']+)',\s+image: '([^']+)'/); check(!!row0, 'the first row of projects.js has a name, a link and an image', row0 && row0.slice(1).join(' | '));
const OLD = { name: row0[1], link: row0[2], image: row0[3] }, NEW = { name: 'Golden Hour Bread', link: 'https://example.com/golden-hour', image: 'images/new-picture.webp' };
fs.copyFileSync(path.join(copy, 'images/workshop.webp'), path.join(copy, NEW.image));
write(src0.replace(`name: '${OLD.name}'`, `name: '${NEW.name}'`).replace(`link: '${OLD.link}'`, `link: '${NEW.link}'`).replace(`image: '${OLD.image}'`, `image: '${NEW.image}'`));
check(read() !== src0, 'edited one row of projects.js: name, image and link', `${OLD.name} -> ${NEW.name}`);

const after = await look('row1-after.jpg');
check(before.town[0].sign === OLD.name && after.town[0].sign === NEW.name, 'town: the building\'s sign now carries the new name', `${before.town[0].sign} -> ${after.town[0].sign}`);
check(before.town[0].picture === OLD.image && after.town[0].picture === NEW.image && after.town[0].pictureOk, 'town: the building shows the new image', `${before.town[0].picture} -> ${after.town[0].picture} (loaded: ${after.town[0].pictureOk})`);
check(before.doors[0].href === OLD.link && after.doors[0].href === NEW.link && after.doors[0].name === NEW.name, 'town: "Open project" at that door goes to the new link', `${before.doors[0].href} -> ${after.doors[0].href}`);
check(after.town.slice(1).every((s, i) => s.sign === before.town[i + 1].sign && s.picture === before.town[i + 1].picture) && after.doors.slice(1).every((d, i) => d.href === before.doors[i + 1].href), 'town: the other buildings did not change');
check(after.doors.every(d => d.near === d.slug), 'town: every door is still reachable');
check(after.list[0].href === NEW.link && after.list[0].text === NEW.name && after.list.length === before.list.length, 'on-page list: the row shows the new name and link with no other edit', after.list[0]);
const b1 = fs.readFileSync(path.join(out, 'row1-before.jpg')), b2 = fs.readFileSync(path.join(out, 'row1-after.jpg')); check(!b1.equals(b2), 'the building looks different in the before / after stills', `${b1.length} vs ${b2.length} bytes`);
const rawStale = await raw(); check(rawStale[0].href === OLD.link, 'saved HTML before the sync still has the old row (expected)', rawStale[0].href);
let stale = false; try { execFileSync('node', [path.join(copy, 'tools/sync-list.mjs'), '--check', copy], { stdio: 'pipe' }); } catch (e) { stale = true; } check(stale, 'sync-list --check notices that index.html is behind');
console.log('     ' + execFileSync('node', [path.join(copy, 'tools/sync-list.mjs'), copy]).toString().trim());
const rawAfter = await raw(), html = await (await fetch(base)).text();
check(rawAfter[0].href === NEW.link && rawAfter[0].text === NEW.name && !html.includes(OLD.link) && html.includes(`"url":"${NEW.link}"`), 'crawlable list: after sync-list the saved HTML and its ItemList carry the new name and link, the old link is gone', rawAfter[0]);
check(rawAfter.length === rawBefore.length && rawAfter.slice(1).every((r, i) => r.href === rawBefore[i + 1].href), 'crawlable list: the other rows did not change');
check(after.errs.length === 0, 'no console errors after the edit', after.errs.join(' | '));

// a row with no image, a row whose image is missing, one row more, one row fewer
write(read().replace(`image: '${NEW.image}'`, `image: ''`).replace(/image: 'images\/bookshop\.webp'/, `image: 'images/not-there.webp'`).replace('];', `  { name: 'Lighthouse Letters', link: 'example.com/lighthouse' },\n];`));
const c = await look('row1-poster.jpg');
check(c.town[0].picture === '' && !c.town[0].pictureOk && c.errs.length === 0, 'a row with no image paints a clean poster (no broken texture, no error)');
check(c.town[1].pictureError === 'missing' && !c.town[1].pictureOk && c.errs.length === 0, 'a row whose image file is missing falls back to the poster too', c.town[1]);
check(c.town.length === before.town.length + 1 && c.doors[c.doors.length - 1].href === 'https://example.com/lighthouse' && c.doors.every(d => d.near === d.slug), 'adding a row adds a building; a link without https:// gets it; every door reachable', c.doors[c.doors.length - 1]);
write(src0.replace(/\n  \{ name: 'Field Studio'[^\n]*\n/, '\n').replace(/\n  \{ name: 'Oak and Iron'[^\n]*\n/, '\n'));
const d = await look(); check(d.town.length === before.town.length - 2 && d.doors.every(x => x.near === x.slug) && d.errs.length === 0, 'removing two rows removes two buildings; the street still works', d.town.map(s => s.sign).join(', '));
// a typo in the list must not hide the projects: the page falls back to the links saved in index.html
write(src0.replace("name: 'Corner Cup'", "name: 'Corner Cup"));
{ const ctx = await b.newContext(DESK); await fence(ctx, base); const p = await ctx.newPage(); await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(600);
  const r = await p.evaluate(() => ({ cls: document.documentElement.className, links: [...document.querySelectorAll('#list a.plink')].filter(a => { const q = a.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(a).visibility === 'visible'; }).length, enter: getComputedStyle(document.querySelector('#enter')).display }));
  check(r.cls === '' && r.links === rawAfter.length && r.enter === 'none', 'a typo in projects.js: the page shows the saved list of links, not a dead opening screen', r); await ctx.close(); }
srv.close(); fs.rmSync(copy, { recursive: true, force: true }); await done(b);
