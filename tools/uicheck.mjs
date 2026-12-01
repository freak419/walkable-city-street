// Page checks: the list without WebGL and without JavaScript, the header at phone widths, an early "Walk in", long names,
// the directory drawer, a building's own address (#slug), console noise. Logic only except the two fallback screenshots.
// usage: node tools/uicheck.mjs <outDir> [base url]
import { chromium, GL, PHONE, DESK, check, done, ready, fence, walk } from './_lib.mjs';
import fs from 'fs';
const [out, base = 'http://127.0.0.1:8741/'] = process.argv.slice(2); if (!out) { console.log('usage: node tools/uicheck.mjs <outDir> [base url]'); process.exit(2); } fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: GL });
const want = await (async () => { const c = await b.newContext(DESK); await fence(c, base); const p = await c.newPage(); await p.addInitScript(() => { window.__norender = true; window.__hold = true; }); await p.goto(base, { waitUntil: 'load' }); await ready(p); const r = await p.evaluate(() => window.__projects.map(x => ({ slug: x.slug, name: x.name, link: x.link }))); await c.close(); return r; })();
const sameLinks = got => got.length === want.length && want.every((w, i) => got[i] && got[i].href === w.link && got[i].text === w.name);

// 1. no WebGL: the same street as a list
{ const c = await b.newContext(PHONE); await fence(c, base); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
  await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => ({ town: document.documentElement.classList.contains('town'), note: document.querySelector('#note').textContent, noteShown: getComputedStyle(document.querySelector('#note')).display !== 'none', links: [...document.querySelectorAll('#list a.plink')].map(a => ({ href: a.getAttribute('href'), text: a.textContent })), h1: document.querySelector('h1').textContent, listTop: document.querySelector('#list').getBoundingClientRect().top, canvas: getComputedStyle(document.querySelector('#scene')).display, overflow: document.documentElement.scrollWidth > innerWidth }));
  await p.screenshot({ path: `${out}/nogl-phone.jpg`, type: 'jpeg', quality: 85, fullPage: true });
  check(!r.town && r.noteShown && sameLinks(r.links) && r.canvas === 'none' && !r.overflow && !errs.length, 'no WebGL: the page is the list, every project a real link, a line says why', { links: r.links.length, note: r.note.slice(0, 50), errs });
  const [pop] = await Promise.all([c.waitForEvent('page', { timeout: 8000 }).catch(() => null), p.tap('#list a.plink')]); check(pop && pop.url().replace(/\/$/, '') === want[0].link.replace(/\/$/, ''), 'no WebGL: the first link opens its project', pop ? pop.url() : 'nothing opened'); await c.close(); }

// 2. no JavaScript: the links are in the HTML itself
{ const c = await b.newContext({ ...DESK, javaScriptEnabled: false }); const p = await c.newPage(); await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(300);
  const links = await p.$$eval('#list a.plink', a => a.map(x => ({ href: x.getAttribute('href'), text: x.textContent }))), h1 = await p.$eval('h1', e => e.textContent), vis = await p.$eval('#list', e => e.getBoundingClientRect().height > 40);
  await p.screenshot({ path: `${out}/nojs-desk.jpg`, type: 'jpeg', quality: 85, fullPage: true });
  check(sameLinks(links) && vis && h1.length > 0, 'no JavaScript: the saved HTML carries every project as a link', { links: links.length, h1 }); await c.close(); }
{ const html = await (await fetch(base)).text(), hrefs = [...html.matchAll(/<a class="plink" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => ({ href: m[1].replace(/&amp;/g, '&'), text: m[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'") }));
  check(sameLinks(hrefs), 'raw HTML (what a crawler downloads): one <a href> per project, in list order', hrefs.map(h => h.href).join(' '));
  const ld = (html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s) || [])[1]; let n = -1; try { n = JSON.parse(ld).itemListElement.length; } catch (e) {} check(n === want.length, 'raw HTML: schema.org ItemList lists every project', n); }

// 3. header and opening screen at phone widths
for (const w of [320, 360, 390, 430]) { const c = await b.newContext({ viewport: { width: w, height: 740 }, hasTouch: true, isMobile: true }); await fence(c, base); const p = await c.newPage(); await p.addInitScript(() => { window.__norender = true; window.__hold = true; });
  await p.goto(base, { waitUntil: 'load' }); await ready(p);
  const a = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), t = q('#title'), e = q('#enter'), br = q('#browse'); return { title: [t.left, t.right], enter: [e.left, e.right, e.height], browse: [br.left, br.right], overflow: document.documentElement.scrollWidth > innerWidth }; });
  await p.click('#enter'); await p.waitForTimeout(700);
  const h = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), pl = q('#home'), ch = q('#dir-open'), st = q('#stick'); return { plate: [pl.left, pl.right, pl.height], chip: [ch.left, ch.right, ch.height], gap: ch.left - pl.right, stick: [st.left, st.bottom], vh: innerHeight }; });
  const ok = a.title[0] >= 0 && a.title[1] <= w && a.enter[1] <= w && a.browse[1] <= w && a.enter[2] >= 44 && !a.overflow && h.plate[0] >= 0 && h.chip[1] <= w && h.gap >= 4 && h.chip[2] >= 44 && h.stick[1] <= h.vh;
  check(ok, `phone ${w}px: title, buttons, header and joystick fit the screen`, ok ? '' : { a, h }); await c.close(); }

// 4. "Walk in" pressed before the street is ready, 5. a long name, 6. the drawer, 7. a building's own address
{ const c = await b.newContext(PHONE); await fence(c, base); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
  await p.addInitScript(() => { window.__norender = true; window.__hold = true; addEventListener('DOMContentLoaded', () => setTimeout(() => { const e = document.querySelector('#enter'); e.click(); window.__early = { text: e.textContent, hud: document.querySelector('#hud').hidden }; }, 30)); });
  await p.goto(base, { waitUntil: 'load' }); await p.waitForFunction(() => window.__early, null, { timeout: 10000 }).catch(() => {}); const early = await p.evaluate(() => window.__early);
  const walked = await p.waitForFunction(() => window.__town && window.__town.started && !document.querySelector('#hud').hidden, null, { timeout: 300000 }).then(() => true).catch(() => false);
  check(early && early.hud && walked, 'early "Walk in": waits for the street, then walks in by itself', early);
  // drawer
  await p.waitForTimeout(700); await p.tap('#dir-open'); await p.waitForTimeout(450);
  const d = await p.evaluate(() => { const dir = document.querySelector('#directory'), cl = document.querySelector('#dir-close'), r = cl.getBoundingClientRect(); dir.scrollTop = 600; const r2 = cl.getBoundingClientRect(), hitEl = document.elementFromPoint(r2.left + r2.width / 2, r2.top + r2.height / 2); return { open: dir.classList.contains('open'), focus: document.activeElement === cl, inert: document.querySelector('#hud').inert && document.querySelector('#scene').inert, closeStays: Math.abs(r2.top - r.top) < 2 && (hitEl === cl || cl.contains(hitEl)), walkBtns: document.querySelectorAll('#list .walk').length, role: dir.getAttribute('role') }; });
  check(d.open && d.focus && d.inert && d.closeStays && d.walkBtns === want.length && d.role === 'dialog', 'drawer: opens as a dialog, focus on Close, Close stays put while the list scrolls, the street behind is inert', d);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); const closed = await p.evaluate(() => !document.querySelector('#directory').classList.contains('open') && !document.querySelector('#hud').inert); check(closed, 'drawer: Escape closes it');
  await p.tap('#dir-open'); await p.waitForTimeout(400); const last = want[want.length - 1]; await p.evaluate(slug => document.querySelector(`#p-${slug} .walk`).click(), last.slug);
  const r = await p.evaluate(async slug => { const t = window.__town; let n = 0; while (t.walking && n < 900) { t.frameStep(.05); n++; } for (let i = 0; i < 4; i++) t.frameStep(.05); return { near: t.near && t.near.slug, href: document.querySelector('#open')?.getAttribute('href'), hash: location.hash, closed: !document.querySelector('#directory').classList.contains('open') }; }, last.slug);
  check(r.near === last.slug && r.href === last.link && r.closed && r.hash === '#' + last.slug, `drawer: "Walk there" on ${last.name} walks to its door and puts #${last.slug} in the address`, r);
  const cardFit = await p.evaluate(() => { const r = document.querySelector('#card').getBoundingClientRect(), s = document.querySelector('#stick').getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom, vw: innerWidth, vh: innerHeight, clearOfStick: r.left >= s.right - 2 }; });
  check(cardFit.left >= 0 && cardFit.right <= cardFit.vw && cardFit.bottom <= cardFit.vh && cardFit.clearOfStick, 'phone: the card at a door fits the screen beside the joystick', cardFit);
  check(errs.length === 0, 'phone: no console errors', errs.slice(0, 3).join(' | ')); await c.close(); }
{ const mid = want[Math.min(3, want.length - 1)], c = await b.newContext(DESK); await fence(c, base); const p = await c.newPage(); await p.addInitScript(() => { window.__norender = true; window.__hold = true; });
  await p.goto(base + '#' + mid.slug, { waitUntil: 'load' }); await ready(p); const label = await p.$eval('#enter', e => e.textContent); await p.click('#enter'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => { const t = window.__town; t.frameStep(.05); return { near: t.near && t.near.slug, href: document.querySelector('#open')?.getAttribute('href') }; });
  check(label.includes(mid.name) && r.near === mid.slug && r.href === mid.link, `a building's own address (#${mid.slug}) starts the visitor at that door`, { label, ...r });
  await p.evaluate(() => { location.hash = '#' + window.__projects[0].slug; }); await p.waitForTimeout(200); const w = await walk(p, want[0].slug); check(w.near === want[0].slug, 'changing the address walks to that building', w.near);
  await p.click('#home'); const home = await p.evaluate(() => { const t = window.__town; t.frameStep(.05); return { z: t.player.pos.z, card: document.querySelector('#card').hidden, hash: location.hash }; }); check(home.z > 5 && home.card && home.hash === '', 'the street sign in the header takes you back to the gate', home); await c.close(); }
// 8. reduced motion: no camera ride
{ const c = await b.newContext({ ...DESK, reducedMotion: 'reduce' }); await fence(c, base); const p = await c.newPage(); await p.addInitScript(() => { window.__norender = true; window.__hold = true; }); await p.goto(base, { waitUntil: 'load' }); await ready(p); await p.click('#enter'); await p.waitForTimeout(100);
  const r = await p.evaluate(slug => { const t = window.__town; t.walkTo(slug); t.frameStep(.05); return { walking: t.walking, near: t.near && t.near.slug }; }, want[0].slug); check(!r.walking && r.near === want[0].slug, 'reduced motion: choosing a building puts you at its door with no camera ride', r); await c.close(); }
await done(b);
