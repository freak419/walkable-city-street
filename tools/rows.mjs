// Layout check: the street with 0 to 12 rows. For each count: the right number of buildings, none overlapping on its side,
// every door on the lane and reachable on foot, no console errors. With an <outDir>, stills of a few counts as well.
// usage: node tools/rows.mjs [outDir] [base url]
import { chromium, GL, DESK, check, done, ready, fence } from './_lib.mjs';
import fs from 'fs';
const [out, base = 'http://127.0.0.1:8741/'] = process.argv.slice(2); if (out) fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: GL }), ctx = await b.newContext(DESK); await fence(ctx, base);
for (let n = 0; n <= 12; n++) {
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
  await p.addInitScript(() => { window.__hold = true; window.__norender = true; }); await p.goto(`${base}?rows=${n}`, { waitUntil: 'load' }); await ready(p); await p.click('#enter'); await p.waitForTimeout(200);
  const r = await p.evaluate(async () => { const t = window.__town, st = t.street, lots = t.sites.map(s => ({ slug: s.slug, side: s.side, a: s.group.position.z - s.w / 2, b: s.group.position.z + s.w / 2, w: s.w, door: [s.doorW.x, s.doorW.z] }));
    let overlap = 0; for (const x of lots) for (const y of lots) if (x !== y && x.side === y.side && x.a < y.b - .01 && y.a < x.b - .01) overlap++;
    const inside = lots.every(l => l.a >= -st.len - .01 && l.b <= .01 && Math.abs(l.door[0]) < 3.6), widths = lots.map(l => +l.w.toFixed(1));
    const unreached = []; for (const s of t.sites) { t.enter(); t.walkTo(s.slug); let k = 0; while (t.walking && k < 1500) { t.frameStep(.05); k++; } for (let i = 0; i < 3; i++) t.frameStep(.05); if (!t.near || t.near.slug !== s.slug || Math.hypot(s.doorW.x - t.player.pos.x, s.doorW.z - t.player.pos.z) > .6) unreached.push(s.slug); }
    return { n: lots.length, overlap, inside, len: +st.len.toFixed(1), gardens: st.plan.gardens.map(g => [g.side, +(g.z0 - g.z1).toFixed(1)]), wmin: Math.min(...widths, 99), wmax: Math.max(...widths, 0), unreached, links: document.querySelectorAll('#list a.plink').length, count: document.querySelector('#count').textContent }; });
  const ok = r.n === n && !r.overlap && r.inside && !r.unreached.length && r.links === n && +r.count === n && !errs.length;
  check(ok, `${String(n).padStart(2)} rows: ${r.n} buildings, street ${r.len} m, widths ${n ? r.wmin + '-' + r.wmax : '-'} m, gardens ${JSON.stringify(r.gardens)}, all doors reached`, ok ? '' : { ...r, errs });
  if (out && [1, 3, 12].includes(n)) { for (const [name, cam] of [['gate', [0, 1.7, 8.6, 0, .05]], ['air', [17, 24, 17, .6, -.6]], ['far', [0, 1.7, -r.len + 2, Math.PI, .05]]]) { const d = await p.evaluate(c => { window.__norender = false; window.__cam = c; return window.__town.shot(2, .88); }, cam); fs.writeFileSync(`${out}/rows${n}-${name}.jpg`, Buffer.from(d.split(',')[1], 'base64')); } }
  await p.close();
}
await done(b);
