// Walk test. For every building, on a desktop and on a phone: click (or tap) the building from across the street, let the street
// walk the visitor to the door, check the card shows that project, and press "Open project" to see that ITS link opens.
// Also: W / arrow keys move, dragging turns the view, the joystick moves, Enter opens the door. Nothing is drawn (logic only), so it is fast.
// usage: node tools/walktest.mjs [base url]
import { chromium, GL, PHONE, DESK, check, done, ready, fence, walk } from './_lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8741/';
const b = await chromium.launch({ args: GL });
for (const [mode, opt] of [['desktop', DESK], ['phone', PHONE]]) {
  const ctx = await b.newContext(opt); await fence(ctx, base); const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.addInitScript(() => { window.__norender = true; window.__hold = true; });
  await p.goto(base, { waitUntil: 'load', timeout: 120000 }); await ready(p);
  await p.click('#enter'); await p.waitForTimeout(700);
  const rows = await p.evaluate(() => window.__projects.map(x => ({ slug: x.slug, name: x.name, link: x.link })));
  check(rows.length > 0, `${mode}: the street has ${rows.length} buildings`);
  if (mode === 'desktop') {                                  // keys and mouse
    const a = await p.evaluate(() => { const t = window.__town; t.enter(); t.frameStep(.05); return { z: t.player.pos.z, yaw: t.player.yaw }; });
    await p.keyboard.down('w'); const k1 = await p.evaluate(() => { const t = window.__town; for (let i = 0; i < 20; i++) t.frameStep(.05); return t.player.pos.z; }); await p.keyboard.up('w');
    check(k1 < a.z - 2, 'desktop: W walks forward', `${a.z.toFixed(1)} -> ${k1.toFixed(1)}`);
    await p.keyboard.down('ArrowDown'); const k2 = await p.evaluate(() => { const t = window.__town; for (let i = 0; i < 20; i++) t.frameStep(.05); return t.player.pos.z; }); await p.keyboard.up('ArrowDown');
    check(k2 > k1 + 2, 'desktop: the down arrow walks back', `${k1.toFixed(1)} -> ${k2.toFixed(1)}`);
    await p.mouse.move(640, 400); await p.mouse.down(); await p.mouse.move(760, 400, { steps: 4 }); await p.mouse.up();
    const yaw = await p.evaluate(() => window.__town.player.yaw); check(Math.abs(yaw - a.yaw) > .3, 'desktop: dragging turns the view', `yaw ${a.yaw.toFixed(2)} -> ${yaw.toFixed(2)}`);
  } else {                                                   // joystick and touch drag
    const z0 = await p.evaluate(() => { const t = window.__town; t.enter(); t.frameStep(.05); return t.player.pos.z; });
    const r = await p.evaluate(() => { const e = document.querySelector('#stick'), q = e.getBoundingClientRect(); return { hidden: e.hidden, x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
    check(!r.hidden, 'phone: the joystick is on screen');
    const z1 = await p.evaluate(async r => { const e = document.querySelector('#stick'), ev = (t, x, y) => e.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
      ev('pointerdown', r.x, r.y); ev('pointermove', r.x, r.y - 50); const t = window.__town; for (let i = 0; i < 20; i++) t.frameStep(.05); const z = t.player.pos.z; ev('pointerup', r.x, r.y - 50); return z; }, r);
    check(z1 < z0 - 2, 'phone: the joystick walks forward', `${z0.toFixed(1)} -> ${z1.toFixed(1)}`);
    const y0 = await p.evaluate(() => window.__town.player.yaw);
    const y1 = await p.evaluate(() => { const e = document.querySelector('#scene'), ev = (t, x, y) => e.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); ev('pointerdown', 200, 300); ev('pointermove', 260, 300); ev('pointermove', 320, 300); ev('pointerup', 320, 300); return window.__town.player.yaw; });
    check(Math.abs(y1 - y0) > .3, 'phone: dragging turns the view', `yaw ${y0.toFixed(2)} -> ${y1.toFixed(2)}`);
  }
  for (const row of rows) {
    // stand across the lane from the building, facing it, then click / tap the middle of the screen
    await p.evaluate(slug => { const t = window.__town, s = t.sites.find(x => x.slug === slug); t.enter(); t.player.pos.set(-Math.sign(s.doorW.x) * 3.2, 0, s.group.position.z); t.player.yaw = s.yaw; t.player.pitch = .1; t.frameStep(.05); }, row.slug);
    const vp = p.viewportSize(); if (mode === 'phone') await p.touchscreen.tap(vp.width / 2, vp.height * .4); else await p.mouse.click(vp.width / 2, vp.height * .4);
    const started = await p.evaluate(() => window.__town.walking);
    const r = await walk(p, row.slug);
    const ok = started && r.dist < .6 && r.near === row.slug && r.cardName === row.name && r.href === row.link && r.facing > .9;
    check(ok, `${mode}: ${mode === 'phone' ? 'tap' : 'click'} ${row.name} -> walks to its door, card shows it`, ok ? `${r.frames} steps, link ${r.href}` : { started, ...r, want: row.link });
    const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), mode === 'phone' ? p.tap('#open') : p.click('#open')]);
    const url = pop ? pop.url() : ''; if (pop) await pop.close();
    check(url === row.link || url === row.link + '/', `${mode}: "Open project" at ${row.name} opens its link`, url || 'no new tab');
  }
  if (mode === 'desktop' && rows.length) {                   // the Enter key at a door
    const row = rows[rows.length - 1]; await p.evaluate(slug => { window.__town.placeAt(slug); window.__town.frameStep(.05); document.querySelector('#scene').focus(); }, row.slug);
    const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), p.keyboard.press('Enter')]); const url = pop ? pop.url() : ''; if (pop) await pop.close();
    check(url === row.link || url === row.link + '/', `desktop: Enter at ${row.name} opens its link`, url || 'no new tab');
    const away = await p.evaluate(() => { const t = window.__town; t.enter(); t.frameStep(.05); return { near: t.near, card: document.querySelector('#card').hidden }; });
    check(!away.near && away.card, 'desktop: the card goes away when you leave the door');
  }
  check(errs.length === 0, `${mode}: no console errors`, errs.slice(0, 4).join(' | ')); await ctx.close();
}
await done(b);
