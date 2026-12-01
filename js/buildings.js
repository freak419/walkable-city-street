/* Walkable City, street edition: the buildings.
   Every building is drawn in code from one row of the list: four storefront styles, each varied by a seed taken
   from the project's name and painted in the project's colour. The name goes on the sign, the image on the front.
   Local space: x runs along the facade, y is up, the facade is the plane z = 0 and faces +z (the street). Metres. */
import * as THREE from 'three';
import { Batch, rng, hashStr, shade, luma, rgba, canvas, canvasTex, fontCSS, spaced, spacedWidth, roomTex, paneTex, stripeTex, projectPicture, posterCanvas, pool, contact, flowers, leafBall } from './kit.js';
import { initials } from './list.js';

export const STYLES = ['terrace', 'gable', 'gallery', 'marquee'];
const ORDER = ['terrace', 'gable', 'gallery', 'marquee', 'gable', 'terrace', 'marquee', 'gallery'];   // so neighbours on either side never match
export const styleOf = (p, i) => (STYLES.includes(p.style) ? p.style : ORDER[i % ORDER.length]);
export const seedOf = p => hashStr('lot ' + p.index) ^ 0x2f6e2b1;                      // a building's shape belongs to its place in the list, so renaming a project never moves its door
export const nominalWidth = (style, seed) => ({ terrace: 7.5, gable: 7.3, gallery: 8.9, marquee: 8.5 }[style] + rng(seed ^ 0x51)() * .8);
const T = .34;                                             // facade thickness: how deep windows and doors sit in the wall
const CREAM = '#f3ead6', INK = '#1f1b17';

/* ---------- shared, cached per town ---------- */
export function makeShared(M, lite) {
  const S = { M, lite, halos: [], blocks: [], picW: lite ? 1536 : 2048 };
  const litPanes = [0, 1, 2, 3].map(i => M.lit(paneTex(31 + i * 7, true, ['#ffc878', '#ffd9a0', '#ffb86a', '#ffe2b8'][i]), 1.15)), darkPane = M.sign(paneTex(5, false));
  darkPane.roughness = .15; darkPane.envMapIntensity = 1.4;
  S.pane = (r, lit) => (lit ? litPanes[(r() * 4) | 0] : darkPane);
  const rooms = [0, 1, 2].map(i => M.lit(roomTex(11 + i * 5, ['#ffcf8a', '#ffd8a6', '#ffc27a'][i]), 1.0));
  S.room = r => rooms[(r() * 3) | 0];
  const shells = new Map();
  S.shell = (tone = '#ffbf80', i = .55) => { const k = tone + i; if (!shells.has(k)) { const m = new THREE.MeshStandardMaterial({ color: shade(tone, -.25), emissive: tone, emissiveIntensity: i, roughness: 1, side: THREE.BackSide }); m.userData.noShadow = true; shells.set(k, m); } return shells.get(k); };
  const stripes = new Map();
  S.stripe = (a, b) => { const k = a + b; if (!stripes.has(k)) stripes.set(k, M.cloth(stripeTex(a, b))); return stripes.get(k); };
  S.glass = M.glass('#b8cddb', .22);
  return S;
}

/* ---------- wall with openings ---------- */
function storey(B, mat, w, y0, h, holes, { t = T, tile = 0, z = 0 } = {}) {
  const o = tile ? { tile } : {}, zc = z - t / 2; let x0 = -w / 2;
  for (const k of [...holes].sort((a, b) => a.x - b.x)) {
    const l = k.x - k.w / 2, top = k.y + k.h;
    if (l - x0 > .002) B.box(mat, l - x0, h, t, (l + x0) / 2, y0, zc, o);
    if (k.y > .002) B.box(mat, k.w, k.y, t, k.x, y0, zc, o);
    if (h - top > .002) B.box(mat, k.w, h - top, t, k.x, y0 + top, zc, o);
    x0 = k.x + k.w / 2;
  }
  if (w / 2 - x0 > .002) B.box(mat, w / 2 - x0, h, t, (w / 2 + x0) / 2, y0, zc, o);
}
/* the rest of the building behind the facade: a solid block (sides, back, and a lid) */
function mass(B, mat, w, y0, h, d, { tile = 0, z0 = -T } = {}) { B.box(mat, w, h, d + z0, 0, y0, (z0 - d) / 2, tile ? { tile } : {}); }
/* Full-depth room shell. The existing facade forms the front wall and doorway. */
function shopRoom(S, B, r, w, h, d, wallMat, { tile = 0 } = {}) {
  const o = tile ? { tile } : {}, depth = d - T;
  B.box(wallMat, .18, h, depth, -w / 2 + .09, 0, (-T - d) / 2, o);
  B.box(wallMat, .18, h, depth, w / 2 - .09, 0, (-T - d) / 2, o);
  B.box(wallMat, w, h, .18, 0, 0, -d + .09, o);
}

/* ---------- openings ---------- */
function sash(S, B, r, cx, y, w, h, { trim, lintel = null, sill = true, lit = .62, bars = 2, depth = .2, shutters = null, planter = null, rail = true } = {}) {
  const M = S.M, f = .07, z = -depth;
  B.panel(S.pane(r, r() < lit), w, h, cx, y, z);
  B.box(trim, w, f, .08, cx, y, z + .04, { bevel: true }); B.box(trim, w, f, .08, cx, y + h - f, z + .04, { bevel: true });
  B.box(trim, f, h, .08, cx - w / 2 + f / 2, y, z + .04, { bevel: true }); B.box(trim, f, h, .08, cx + w / 2 - f / 2, y, z + .04, { bevel: true });
  if (rail) B.box(trim, w, .05, .1, cx, y + h * .5 - .025, z + .05);
  for (let i = 1; i < bars; i++) B.box(trim, .035, h, .06, cx - w / 2 + w * i / bars, y, z + .04);
  if (sill) { B.box(M.sill, w + .26, .09, .32, cx, y - .09, -.05, { bevel: true }); B.box(trim, w + .12, .025, .09, cx, y - .12, .06, { bevel: true }); }
  if (lintel) B.box(lintel, w + .3, .24, .05, cx, y + h, .005);
  if (shutters) for (const sx of [-1, 1]) { const x = cx + sx * (w / 2 + .25); B.box(shutters, .44, h + .06, .05, x, y - .03, .025); for (let i = 0; i < 6; i++) B.box(M.paint('#000000', 1), .32, .02, .01, x, y + .12 + i * (h - .2) / 6, .055); }
  if (planter) { B.box(planter, w + .1, .2, .26, cx, y - .3, .15); flowers(B, M, cx, y - .1, .15, w, .2, r); }
}
function door(S, B, r, x, { w = 1.3, h = 2.9, leaf, trim, side = 1, double = false }) {
  const M = S.M, z = -T + .08, lh = Math.min(2.25, h - .5);
  B.box(M.sill, w + .34, .07, .62, x, 0, .06, { bevel: true });
  for (const k of [-1, 1]) B.box(trim, .08, lh + .12, .13, x + k * (w / 2 + .02), .03, z + .04, { bevel: true });
  const leaves = double ? [[x - w / 4, w / 2 - .03, 1], [x + w / 4, w / 2 - .03, -1]] : [[x, w - .1, side]];
  for (const [lx, lw, hs] of leaves) {
    const pivot = new THREE.Group(), b = new Batch();
    pivot.position.set(lx - hs * lw / 2, 0, z);
    const cx = hs * lw / 2;
    b.box(leaf, lw, lh, .06, cx, .07, 0);
    b.box(M.paint(shade('#' + leaf.color.getHexString(), -.05), .5), lw - .3, .5, .02, cx, .24, .035);
    b.panel(S.pane(r, true), lw - .3, lh - 1.12, cx, .95, .034);
    b.box(leaf, .04, lh - 1.12, .03, cx, .95, .04);
    b.box(M.brass(), .04, .3, .06, cx + hs * (lw / 2 - .13), 1.02, .06, { bevel: true });
    b.sph(M.brass(), .045, cx + hs * (lw / 2 - .13), 1.18, .1, { seg: 12, rings: 8 });
    b.build(pivot); S.doorGroup.add(pivot); S.doors.push({ pivot, direction: hs });
  }
  B.box(trim, w, .09, .12, x, lh + .07, z);                                       // transom bar and the fanlight over it
  if (h - lh - .22 > .1) B.panel(S.pane(r, true), w - .1, h - lh - .2, x, lh + .16, z);
  pool(B, M, x, .9, 1.5, 1.2, '#ffb866', .5);
}
function lantern(S, B, x, y, z = .0) {
  const M = S.M; B.box(M.dark, .05, .05, .26, x, y + .3, z + .13); B.box(M.dark, .2, .04, .2, x, y + .26, z + .26); B.box(M.glow('#ffd9a0', 3.2), .14, .22, .14, x, y + .04, z + .26); B.box(M.dark, .18, .03, .18, x, y + .01, z + .26);
  S.halos.push([x, y + .15, z + .3, 1.5]);
}
/* a small lamp on an arm that washes a sign from above */
function gooseneck(S, B, x, y, z = 0) { const M = S.M; B.box(M.dark, .03, .03, .5, x, y + .32, z + .25); B.box(M.dark, .03, .2, .03, x, y + .15, z + .5); B.cyl(M.dark, .05, .13, .1, x, y + .06, z + .5, 8); B.sph(M.glow('#ffe3b0', 3), .05, x, y + .06, z + .5, { seg: 6, rings: 4 }); S.halos.push([x, y + .04, z + .5, .7]); }
function awning(S, B, x, y, w, color, { out = 1.25, drop = .62 } = {}) {
  const cloth = S.stripe(color, CREAM), n = Math.max(3, Math.round(w / .6)), g = new THREE.BufferGeometry(), v = .26;
  const P = [[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, -drop, out], [-w / 2, -drop, out], [-w / 2, -drop - v, out], [w / 2, -drop - v, out]];
  const pos = [], uv = [], q = (a, b, c, d2, ua, ub, va, vb) => { for (const [p, u, vv] of [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d2, ua, vb]]) { pos.push(...P[p]); uv.push(u, vv); } };
  q(3, 2, 1, 0, 0, n, 0, 1); q(4, 5, 2, 3, 0, n, 0, .3);
  pos.push(...P[0], ...P[3], -w / 2, -drop, 0, ...P[1], w / 2, -drop, 0, ...P[2]); uv.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  B.push(cloth, g, x, y, .02);
  for (const sx of [-1, 1]) B.box(S.M.dark, .03, .03, out, x + sx * (w / 2 - .02), y - drop - .02, out / 2, { rx: 0 });
}

/* ---------- signs ---------- */
function nameSign(p, wM, hM, { bg = null, fg = CREAM, kind = 'serif', caps = false, border = true, gap = 0, pad = .08 } = {}) {
  const W = 2048, H = Math.max(144, Math.round(W * hM / wM)), text = caps ? p.name.toUpperCase() : p.name;
  return canvasTex(canvas(W, H, x => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
    if (border) { x.strokeStyle = rgba(fg, .7); x.lineWidth = Math.max(2, H * .028); x.strokeRect(H * .13, H * .13, W - H * .26, H - H * .26); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = H * (kind === 'script' ? .6 : kind === 'caps' ? .74 : .7), maxW = W * (1 - 2 * pad) - (border ? H * .5 : 0);
    for (;;) { x.font = fontCSS(kind, size); const tw = gap ? spacedWidth(x, text, gap * size) : x.measureText(text).width; if (tw <= maxW || size <= 12) break; size -= Math.max(1, size * .04); }
    const y = H / 2 + size * (kind === 'caps' ? .06 : kind === 'script' ? -.02 : .03);
    if (gap) spaced(x, text, W / 2, y, gap * size); else x.fillText(text, W / 2, y);
  }));
}
/* round hanging sign with the project's initials, on an iron bracket, seen from both ways along the street */
function hangingSign(S, B, p, x, y, color, side = 1) {
  const M = S.M, fg = luma(color) > .35 ? INK : CREAM;
  const tex = canvasTex(canvas(256, 256, c => { c.fillStyle = color; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = rgba(fg, .8); c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 108, 0, 7); c.stroke(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const t = initials(p.name); c.font = fontCSS('serif', t.length > 1 ? 112 : 140); c.fillText(t, 128, 136); }, 2));
  const m = M.cut(tex, .18), R = .42, out = .95;
  B.box(M.dark, .04, .04, out + .1, x, y + R + .12, out / 2 + .02); B.box(M.dark, .03, .5, .03, x, y + R - .3, .03, { rx: -.9 });
  B.push(m, new THREE.CircleGeometry(R, 28), x + .022, y, out * .62, 0, Math.PI / 2, 0); B.push(m, new THREE.CircleGeometry(R, 28), x - .022, y, out * .62, 0, -Math.PI / 2, 0);
  B.cyl(M.dark, R + .025, R + .025, .03, x, y - .015, out * .62, 28, { rz: Math.PI / 2 });
  for (const dz of [-.18, .18]) B.box(M.dark, .015, .14, .015, x, y + R - .02, out * .62 + dz);
}
/* an A-board on the pavement */
function aBoard(S, B, p, x, z, color, r) {
  const M = S.M, fg = luma(color) > .35 ? INK : CREAM;
  const tex = canvasTex(canvas(256, 384, c => { c.fillStyle = color; c.fillRect(0, 0, 256, 384); c.strokeStyle = rgba(fg, .7); c.lineWidth = 5; c.strokeRect(14, 14, 228, 356); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = fontCSS('serif', 150); c.fillText(initials(p.name)[0], 128, 150); c.font = fontCSS('caps', 54); spaced(c, 'OPEN', 128, 292, 8); }, 2));
  const m = M.sign(tex, .12), ry = (r() - .5) * .5;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const b = new Batch(); S.blocks.push([x, z, .42]);
  b.box(M.dark, .58, .95, .03, 0, .02, .13, { rx: -.2 }); b.box(M.dark, .58, .95, .03, 0, .02, -.13, { rx: .2 });
  b.push(m, new THREE.PlaneGeometry(.52, .78), 0, .53, .155, -.2, 0, 0); b.push(m, new THREE.PlaneGeometry(.52, .78), 0, .53, -.155, .2, Math.PI, 0);
  b.build(g); return g;
}
/* a tub with a clipped shrub or flowers, beside a door */
function tub(S, B, x, z, r, color) {
  const M = S.M; S.blocks.push([x, z, .34]); contact(B, M, x, z, .52, .45); B.cyl(M.paint(color, .7), .27, .21, .42, x, 0, z, 20); B.cyl(M.paint(color, .7), .29, .27, .06, x, .37, z, 20); B.cyl(M.soil, .24, .24, .03, x, .43, z, 20);
  if (r() < .5) B.push(M.leaf(), leafBall(.34, r, { hue: .29, detail: 2, squash: 1, light: .15, sat: .46 }), x, .76, z);
  else flowers(B, M, x, .44, z, .42, .42, r);
}

/* ============================================================================================================
   The four styles. Each returns { h, doorX } and draws into B (merged later) and g (things that stay separate).
   ============================================================================================================ */

/* 1. TERRACE: brick over a painted timber shopfront, striped awning, the picture standing in the shop window */
function terrace(S, B, g, p, w, d, r, pic) {
  const M = S.M, col = p.color, paint = M.paint(col, .5), paintD = M.paint(shade(col, -.08), .5), trim = M.cream, side = r() < .5 ? -1 : 1;
  const tint = ['#ffffff', '#dcc7a2', '#c9b7ad', '#f0d9c8'][(r() * 4) | 0], brick = M.brick(tint), gh = 3.2, fa = .9, floors = r() < .45 ? 2 : 1, fh = 3.05;
  const dx = side * (w / 2 - 1.2), wl = -side * (w / 2 - .55), wr = dx - side * 1.0, wx = (wl + wr) / 2, ww = Math.abs(wr - wl);
  // shopfront
  storey(B, paint, w, 0, gh, [{ x: wx, w: ww, y: .55, h: 2.35 }, { x: dx, w: 1.3, y: 0, h: 2.9 }]);
  shopRoom(S, B, r, w, gh + fa + .15, d, brick, { tile: 2.2 }); storey(B, brick, w, gh, fa + .15, [], { tile: 2.2 });
  for (const sx of [-1, 1]) { B.box(paintD, .36, gh, .12, sx * (w / 2 - .18), 0, .06); B.box(paintD, .44, .2, .18, sx * (w / 2 - .18), 0, .09); B.box(paintD, .42, .3, .3, sx * (w / 2 - .18), gh + fa - .28, .15); }
  const np = Math.max(2, Math.round(ww / 1.5)); for (let i = 0; i < np; i++) B.box(paintD, ww / np - .2, .32, .03, wl + side * (ww / np) * (i + .5), .12, .015);   // panels under the window
  B.panel(S.glass, ww, 2.35, wx, .55, -.1);
  B.box(paint, ww, .06, .08, wx, 2.5, -.1); for (let i = 1; i < np * 2; i++) B.box(paint, .03, .4, .06, wl + side * ww * i / (np * 2), 2.5, -.1);                 // small lights along the top
  B.box(M.wood('#b98a5c'), ww, .05, .7, wx, .55, -T - .3);                                                                                             // the window shelf
  // the picture: a framed board on a stand in the window
  const pw = Math.min(2.6, ww - .7), ph = pw * .75, py = .78;
  B.box(M.dark, pw + .12, ph + .12, .05, wx, py - .06, -T - .22); B.panel(M.picture(pic), pw, ph, wx, py, -T - .19);
  B.box(M.dark, .05, py - .55, .05, wx - pw * .3, .58, -T - .24); B.box(M.dark, .05, py - .55, .05, wx + pw * .3, .58, -T - .24);
  door(S, B, r, dx, { leaf: M.paint(shade(col, -.2), .4), trim: paint, side: -side });
  lantern(S, B, dx + side * .82, 2.1, .12);
  // fascia with the name, cornice, lamps
  const fg = luma(col) > .32 ? INK : '#f6e2b0';
  B.box(paintD, w, fa, .16, 0, gh, .02); B.panel(M.sign(nameSign(p, w - .9, fa - .14, { bg: shade(col, -.08), fg, kind: 'serif' }), .22), w - .9, fa - .14, 0, gh + .07, .105);
  B.box(trim, w + .1, .1, .4, 0, gh + fa, .1); B.box(trim, w, .05, .3, 0, gh + fa + .1, .06);
  for (let i = 0; i < 3; i++) gooseneck(S, B, (i - 1) * (w * .3), gh + fa + .02, .0);
  if (r() < .8) awning(S, B, wx, gh - .04, ww + .3, col);
  pool(B, M, wx, 1.3, ww * .62, 1.5, '#ffbe78', .34);
  // upper floors
  const n = w > 8 ? 3 : 2, y1 = gh + fa + .15; let y = y1;
  for (let f = 0; f < floors; f++, y += fh) {
    const holes = []; for (let i = 0; i < n; i++) holes.push({ x: (i - (n - 1) / 2) * (w / n), w: 1.05, y: .78, h: 1.72 });
    storey(B, brick, w, y, fh, holes, { tile: 2.2 }); mass(B, brick, w, y, fh, d, { tile: 2.2 });
    holes.forEach((k, i) => sash(S, B, r, k.x, y + k.y, k.w, k.h, { trim, lintel: M.sill, planter: f === 0 && (i + side) % 2 === 0 ? paintD : null }));
    if (f) B.box(M.sill, w, .1, .06, 0, y - .05, .02);
  }
  // parapet, cornice with dentils, flat roof, chimney
  B.box(brick, w, .55, T, 0, y, -T / 2, { tile: 2.2 }); mass(B, brick, w, y, .3, d, { tile: 2.2 });
  B.box(M.sill, w + .16, .14, .46, 0, y + .55, -.06); B.box(M.sill, w + .06, .1, .34, 0, y + .45, -.1);
  for (let i = 0, k = Math.floor(w / .34); i < k; i++) B.box(M.sill, .14, .12, .1, -w / 2 + .17 + i * (w - .34) / (k - 1), y + .33, .03);
  B.box(M.roof, w - .3, .06, d - T - .3, 0, y + .3, (-T - d) / 2);
  const cx = -side * (w / 2 - .7); B.box(brick, .8, 1.5, .55, cx, y + .3, -d * .45, { tile: 2.2 }); B.box(M.sill, .9, .08, .65, cx, y + 1.8, -d * .45); for (const k of [-.2, .2]) B.cyl(M.paint('#a8563a', .9), .09, .11, .32, cx + k, y + 1.88, -d * .45, 8);
  hangingSign(S, B, p, -dx * .0 + side * (w / 2 - .2), y1 + 1.0, shade(col, -.06), side);
  // on the pavement
  tub(S, B, dx - side * .95, .5, r, shade(col, -.25)); if (r() < .7) g.add(aBoard(S, B, p, wx - side * (ww / 2 - .5), 1.15, shade(col, -.05), r));
  return { h: y + .7, doorX: dx, doorWidth: 1.3 };
}

/* 2. GABLE: a plastered house with its gable to the street, shutters, flower boxes, the picture framed upstairs */
function gable(S, B, g, p, w, d, r, pic) {
  const M = S.M, col = p.color, wallC = ['#efe2c8', '#e9d7c0', '#dfe3d2', '#f2e6d8', '#e6dccb'][(r() * 5) | 0], wall = M.render(wallC), paint = M.paint(col, .5), paintD = M.paint(shade(col, -.1), .5), side = r() < .5 ? -1 : 1;
  const gh = 3.3, fh = 3.0, timber = M.paint(shade(col, -.28, -.1), .7);
  const dx = side * .15 * 0 + side * (w / 2 - 2.9), bx = -side * (w / 2 - 2.0), bw = 2.5, sx2 = side * (w / 2 - 1.05);
  // ground floor: a bay window, the door, a small side window
  storey(B, wall, w, 0, gh, [{ x: bx, w: bw, y: .6, h: 2.1 }, { x: dx, w: 1.3, y: 0, h: 2.75 }, { x: sx2, w: .9, y: 1.0, h: 1.5 }], { tile: 3 });
  shopRoom(S, B, r, w, gh, d, wall, { tile: 3 });
  for (const [a, b] of [[-w / 2, dx - .65], [dx + .65, w / 2]]) B.box(M.stone('#b9b0a2'), b - a, .5, .06, (a + b) / 2, 0, .03, { tile: 1.6 }); // plinth leaves the doorway clear
  // the bay: a glazed box standing proud of the wall with its own little roof
  S.blocks.push([bx - bw * .3, .2, .5], [bx + bw * .3, .2, .5], [bx, .2, .5]);
  B.box(paint, bw + .2, .6, .5, bx, 0, .25); B.box(paint, bw + .3, .12, .6, bx, 2.7, .28); B.box(M.tile('#c9b9a8'), bw + .4, .08, .72, bx, 2.86, .3, { rx: .22 });
  B.panel(S.glass, bw, 2.1, bx, .6, .46); for (const k of [-1, 1]) { B.panel(S.glass, .46, 2.1, bx + k * bw / 2, .6, .23, { ry: k * Math.PI / 2 }); B.box(paint, .07, 2.1, .07, bx + k * bw / 2, .6, .46); }
  for (let i = 1; i < 3; i++) B.box(paint, .04, 2.1, .05, bx - bw / 2 + bw * i / 3, .6, .46); B.box(paint, bw, .05, .05, bx, 2.15, .46);
  B.box(M.wood('#b98a5c'), bw, .05, .8, bx, .6, .05);
  for (let i = 0; i < 4; i++) { const k = bx - bw * .36 + i * bw * .24; B.cyl(M.paint(['#d9c7a8', shade(col, .1), '#8a6f52', '#efe6d2'][i], .6), .09 + r() * .05, .07, .16 + r() * .2, k, .65, .16 + r() * .12, 10); }   // things in the window
  door(S, B, r, dx, { h: 2.75, leaf: paintD, trim: paint, side });
  B.box(timber, 1.7, .14, .12, dx, 2.78, .06); lantern(S, B, dx - side * .85, 2.0, .04);
  sash(S, B, r, sx2, 1.0, .9, 1.5, { trim: paint, lit: 1, depth: .22 });
  // name painted on a band across the house, hanging sign
  const fg = luma(col) > .32 ? INK : CREAM;
  B.box(paintD, w - .5, .84, .06, 0, gh - .02, .03); B.panel(M.sign(nameSign(p, w - .7, .74, { bg: shade(col, -.1), fg, kind: 'script', border: false }), .25), w - .7, .74, 0, gh + .03, .065);
  for (const k of [-1, 1]) gooseneck(S, B, k * w * .22, gh + .8, 0);
  hangingSign(S, B, p, side * (w / 2 - .25), gh + 1.7, shade(col, -.06), side);
  // first floor: two shuttered windows and the picture in a frame between them
  const y1 = gh + .8; storey(B, wall, w, gh, .8, [], { tile: 3 });
  const wxo = w / 2 - 1.2, holes = [-1, 1].map(k => ({ x: k * wxo, w: .95, y: .7, h: 1.6 }));
  storey(B, wall, w, y1, fh, holes, { tile: 3 }); mass(B, wall, w, gh, fh + .8, d, { tile: 3 });
  holes.forEach(k => sash(S, B, r, k.x, y1 + k.y, k.w, k.h, { trim: M.cream, shutters: paint, planter: timber, lit: .8 }));
  const pw = Math.min(2.5, w - 2 * (1.2 + .475 + .5) - .5), ph = pw * .75, py = y1 + .62;
  B.box(timber, pw + .22, ph + .22, .09, 0, py - .11, .045); B.panel(M.picture(pic), pw, ph, 0, py, .095);
  for (const k of [-1, 1]) gooseneck(S, B, k * pw * .28, py + ph + .1, .0);
  // the gable and the roof
  const y2 = y1 + fh, rh = w * .43, a = Math.atan2(rh, w / 2), sl = Math.hypot(rh, w / 2);
  const tri = new THREE.BufferGeometry(), hw = w / 2, uvk = 1 / 3;
  const P = [[-hw, 0, 0], [hw, 0, 0], [0, rh, 0], [hw, 0, -d], [-hw, 0, -d], [0, rh, -d]], pos = [], uv = [];
  for (const i of [0, 1, 2, 3, 4, 5]) { pos.push(...P[i]); uv.push(P[i][0] * uvk * (i > 2 ? -1 : 1), (y2 + P[i][1]) * uvk); }
  tri.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tri.computeVertexNormals(); B.push(wall, tri, 0, y2, 0);
  const tile = M.tile(['#ffffff', '#c8b8ae', '#b89a8a'][(r() * 3) | 0]), over = .5, len = sl + .5, th = .14;
  for (const k of [-1, 1]) {
    const cx = k * (hw / 2 + Math.cos(a) * .25), cy = y2 + rh / 2 - Math.sin(a) * .25 + .06;
    B.box(tile, len, th, d + over + .2, cx, cy - th / 2, -d / 2 + (over - .2) / 2, { rz: -k * a, tile: 2.4 });
    B.box(paint, len, .22, .07, cx, cy - .11 - .1, over + .0, { rz: -k * a });                                                                           // bargeboard
  }
  B.box(M.dark, .16, .1, d + over + .2, 0, y2 + rh + .1, -d / 2 + (over - .2) / 2);
  B.push(S.pane(r, r() < .7), new THREE.CircleGeometry(.42, 24), 0, y2 + rh * .36, .012); B.push(M.cream, new THREE.TorusGeometry(.45, .05, 6, 28), 0, y2 + rh * .36, .02);
  B.box(M.cream, .04, .84, .03, 0, y2 + rh * .36 - .42, .02); B.box(M.cream, .84, .04, .03, 0, y2 + rh * .36 - .02, .02);
  const cxh = -side * w * .26; B.box(M.brick('#dcc7a2'), .7, 2.2, .6, cxh, y2 + rh * .2, -d * .5, { tile: 2.2 }); B.box(M.sill, .8, .08, .7, cxh, y2 + rh * .2 + 2.2, -d * .5); B.cyl(M.paint('#a8563a', .9), .1, .12, .34, cxh, y2 + rh * .2 + 2.28, -d * .5, 8);
  pool(B, M, bx, 1.5, 2.2, 1.4, '#ffbe78', .36);
  tub(S, B, dx + side * .98, .45, r, shade(col, -.25)); tub(S, B, dx - side * .98, .45, r, shade(col, -.25));
  return { h: y2 + rh, doorX: dx, doorWidth: 1.3 };
}

/* 3. GALLERY: a glass front under a plain rendered wall, the picture hung inside like a canvas, tall letters above */
function gallery(S, B, g, p, w, d, r, pic) {
  const M = S.M, col = p.color, darkWall = r() < .5, wallC = darkWall ? '#3a3d45' : '#ece6da', wall = M.render(wallC), frame = M.metal('#17191d', .5), accent = M.paint(col, .45), side = r() < .5 ? -1 : 1;
  const gh = 3.5, uh = 3.6, gw = w - 1.0, dx = side * (gw / 2 - .7);
  storey(B, wall, w, 0, gh, [{ x: 0, w: gw, y: .12, h: gh - .42 }], { tile: 3 });
  shopRoom(S, B, r, w, gh, d, wall, { tile: 3 });
  // Steel and glass, with the end bay kept clear for a hinged door.
  const bays = Math.max(3, Math.round(gw / 1.9)), bayW = gw / bays, di = side > 0 ? bays - 1 : 0, ddx = -gw / 2 + (di + .5) * bayW;
  for (let i = 0; i < bays; i++) if (i !== di) B.panel(S.glass, bayW, gh - .42, -gw / 2 + (i + .5) * bayW, .12, -.12);
  for (let i = 0; i <= bays; i++) B.box(frame, .06, gh - .42, .1, -gw / 2 + i * bayW, .12, -.12);
  for (let i = 0; i < bays; i++) if (i !== di) B.box(frame, bayW, .06, .1, -gw / 2 + (i + .5) * bayW, .12, -.12);
  B.box(frame, gw, .06, .1, 0, gh - .36, -.12);
  door(S, B, r, ddx, { w: bayW, h: 2.8, leaf: frame, trim: frame, side: -side });
  pool(B, M, ddx, .9, 1.5, 1.2, '#ffe0b0', .46);
  // a slim canopy and a fin in the project's colour
  B.box(accent, bayW + .7, .1, 1.3, ddx, 2.62, .6); B.box(accent, .22, gh + uh + .2, .5, side * (w / 2 - .11), 0, .25);
  // upper wall: tall letters, a ribbon window
  storey(B, wall, w, gh, uh, [{ x: -side * .4, w: w - 2.6, y: 2.0, h: .95 }], { tile: 3 }); mass(B, wall, w, gh, uh, d, { tile: 3 });
  const rx = -side * .4, rw = w - 2.6; B.panel(S.pane(r, true), rw, .95, rx, gh + 2.0, -.2); for (let i = 0; i <= 4; i++) B.box(frame, .05, .95, .08, rx - rw / 2 + i * rw / 4, gh + 2.0, -.16);
  const fg = darkWall ? '#fff6e4' : '#1c1d21', lw = w - 2.2;
  B.panel(M.cut(nameSign(p, lw, .8, { fg, kind: 'caps', caps: true, border: false, gap: .12, pad: .01 }), darkWall ? .85 : .0), lw, .8, -side * .35, gh + .6, .03);
  B.box(M.paint(darkWall ? '#26282d' : '#d9d2c4', .8), w + .08, .14, d + .08, 0, gh + uh, -d / 2);
  B.box(M.roof, w - .3, .05, d - .3, 0, gh + uh + .1, -d / 2);
  for (const k of [-1, 1]) { B.box(frame, 1.6, .35, 1.6, k * w * .22, gh + uh + .1, -d * .5); B.box(M.glow('#ffe9c4', 1.2), 1.4, .04, 1.4, k * w * .22, gh + uh + .44, -d * .5); }      // roof lights
  // a banner on the fin
  const bt = canvasTex(canvas(128, 384, c => { c.fillStyle = shade(col, -.04); c.fillRect(0, 0, 128, 384); c.fillStyle = luma(col) > .32 ? INK : CREAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = fontCSS('serif', 96); c.fillText(initials(p.name)[0], 64, 96); c.fillRect(30, 180, 68, 3); c.font = fontCSS('caps', 34); c.save(); c.translate(64, 280); c.fillText('OPEN', 0, 0); c.restore(); }));
  const bm = M.cut(bt, .12), bxn = side * (w / 2 - .11); for (const k of [-1, 1]) B.push(bm, new THREE.PlaneGeometry(.55, 1.65), bxn + k * .012, gh + 1.6, .95, 0, k * Math.PI / 2, 0); B.box(frame, .04, .04, .8, bxn, gh + 2.45, .85); B.box(frame, .04, .04, .8, bxn, gh + .74, .85);
  tub(S, B, ddx + side * .0 - side * (bayW / 2 + .5), .5, r, '#2b2d32');
  return { h: gh + uh + .25, doorX: ddx, doorWidth: bayW };
}

/* 4. MARQUEE: a deco front with a lit canopy carrying the name, the picture as a framed screen above it */
function marquee(S, B, g, p, w, d, r, pic) {
  const M = S.M, col = p.color, wallC = ['#efe4cc', '#e8dcc8', '#f1e7d6'][(r() * 3) | 0], wall = M.render(wallC), accent = M.paint(col, .45), accentD = M.paint(shade(col, -.12), .45), black = M.paint('#17181b', .25), gold = M.brass();
  const gh = 3.3, ch = .8, uh = 4.4, y1 = gh + ch;
  // ground floor: glossy dark base, double doors in the middle, a poster case either side
  storey(B, black, w, 0, gh, [{ x: 0, w: 2.5, y: 0, h: 2.75 }], {});
  shopRoom(S, B, r, w, gh, d, wall, { tile: 3, tone: '#ffc98a', glow: .7, depth: 2.2 });
  door(S, B, r, 0, { w: 2.5, h: 2.75, leaf: accentD, trim: gold, double: true });
  for (const k of [-.9, .9]) B.box(gold, .05, .05, .05, k, 2.5, .0);
  B.box(accent, w, .1, .03, 0, 2.86, .015); B.box(gold, w, .03, .035, 0, 2.99, .0175); B.box(gold, w, .03, .035, 0, .5, .0175);
  const cw = Math.min(1.5, (w - 2.5) / 2 - .9), poster = canvasTex(posterCanvas(p, 600, 780));
  for (const k of [-1, 1]) { const x = k * (1.25 + ((w - 2.5) / 2) * .5); B.box(gold, cw + .14, cw * 1.3 + .14, .06, x, .78, .03); B.panel(M.sign(poster, .7), cw, cw * 1.3, x, .85, .065); S.halos.push([x, 1.6, .5, 1.3]); }
  // the canopy
  const mw = w - .9, out = 1.75;
  B.box(black, mw, ch, out, 0, gh, out / 2); B.box(accent, mw + .06, .09, out + .06, 0, gh + ch, out / 2); B.box(accent, mw + .06, .09, out + .06, 0, gh - .06, out / 2);
  const face = nameSign(p, mw - .3, ch - .2, { bg: '#f4e4c2', fg: luma(col) > .3 ? '#2a1c12' : shade(col, -.12), kind: 'caps', caps: true, border: true, gap: .06 });
  B.panel(M.sign(face, .5), mw - .3, ch - .2, 0, gh + .1, out + .012);
  const sideT = canvasTex(canvas(256, 96, c => { c.fillStyle = '#f4e4c2'; c.fillRect(0, 0, 256, 96); c.fillStyle = luma(col) > .3 ? '#2a1c12' : shade(col, -.12); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = fontCSS('caps', 62); spaced(c, 'OPEN', 128, 52, 10); })), sm = M.sign(sideT, .5);
  for (const k of [-1, 1]) B.panel(sm, out - .3, ch - .2, k * (mw / 2 + .012), gh + .1, out / 2, { ry: k * Math.PI / 2 });
  const bulb = M.glow('#ffe1a6', 3.4); for (let i = 0, n = Math.round(mw / .42); i <= n; i++) { const x = -mw / 2 + .12 + i * (mw - .24) / n; B.sph(bulb, .05, x, gh - .07, out - .12, { seg: 6, rings: 4 }); if (i % 2 === 0) for (const z of [.5, 1.05]) B.sph(bulb, .045, x, gh - .07, z, { seg: 6, rings: 4 }); }
  S.halos.push([0, gh - .1, out - .1, 3.2], [-mw * .3, gh - .1, out * .6, 2.4], [mw * .3, gh - .1, out * .6, 2.4]); pool(B, M, 0, 1.2, mw * .55, 1.9, '#ffc27a', .55);
  // upper front: the screen with a border of bulbs, fluted fins either side
  storey(B, wall, w, gh, ch + uh, [], { tile: 3 }); mass(B, wall, w, gh, ch + uh, d, { tile: 3 });
  const pw = Math.min(3.8, w - 4.2), ph = pw * .75, py = y1 + .7;
  B.box(black, pw + .5, ph + .5, .1, 0, py - .25, .05); B.panel(M.picture(pic), pw, ph, 0, py, .105);
  for (let i = 0, n = 14; i < n; i++) { const t = i / (n - 1), bx2 = -pw / 2 - .13 + t * (pw + .26); B.sph(bulb, .04, bx2, py - .13, .11, { seg: 6, rings: 4 }); B.sph(bulb, .04, bx2, py + ph + .13, .11, { seg: 6, rings: 4 }); }
  for (let i = 1, n = 9; i < n; i++) { const yy = py - .13 + i * (ph + .26) / n; for (const k of [-1, 1]) B.sph(bulb, .04, k * (pw / 2 + .13), yy, .11, { seg: 6, rings: 4 }); }
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) B.box(i === 1 ? accent : accentD, .2, uh - .5 - i * .0, .14 + (i === 1 ? .08 : 0), k * (pw / 2 + .75 + i * .3), y1 + .2, .07 + (i === 1 ? .04 : 0));
  B.box(accent, w, .12, .05, 0, y1 + .02, .025);
  // stepped crown and the upright blade with the initial
  const top = y1 + uh; B.box(wall, w, .5, .5, 0, top, -.25, { tile: 3 }); B.box(wall, w * .62, .6, .5, 0, top + .5, -.25, { tile: 3 }); B.box(wall, w * .3, .55, .5, 0, top + 1.1, -.25, { tile: 3 });
  B.box(accent, w + .06, .08, .56, 0, top + .5, -.25); B.box(accent, w * .62 + .06, .08, .56, 0, top + 1.1, -.25); B.box(accent, w * .3 + .06, .08, .56, 0, top + 1.65, -.25);
  B.box(M.roof, w - .3, .05, d - .8, 0, top, -d / 2 - .25);
  const bl = canvasTex(canvas(128, 256, c => { c.fillStyle = shade(col, -.06); c.fillRect(0, 0, 128, 256); c.strokeStyle = '#fff3da'; c.lineWidth = 5; c.strokeRect(10, 10, 108, 236); c.fillStyle = '#fff3da'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = fontCSS('serif', 124); c.fillText(initials(p.name)[0], 64, 134); }));
  B.box(accentD, .3, 1.9, .95, 0, top + 1.2, .3); const blm = M.sign(bl, .7); for (const k of [-1, 1]) B.panel(blm, .85, 1.7, k * .156, top + 1.3, .3, { ry: k * Math.PI / 2 });
  for (const k of [-1, 1]) tub(S, B, k * (mw / 2 - .1), 1.2, r, '#17181b');
  return { h: top + 3.1, doorX: 0, doorWidth: 2.5 };
}

const DRAW = { terrace, gable, gallery, marquee };

/* The same unit geometry and small palette are shared by every room. */
function interior(S, B, g, p, w, d, pic, style) {
  if (!S.roomBox) S.roomBox = new THREE.BoxGeometry(1, 1, 1);
  const M = S.M, wallColor = ({ terrace: '#e8d1ae', gable: '#e9dfca', gallery: '#ede6da', marquee: '#d9c2a5' })[style], wall = M.paint(wallColor, .9);
  const floor = M.wood('#b99470'), ceiling = M.paint('#f2dfbf', .9), trim = M.paint(shade(p.color, -.1), .6);
  const box = (mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(S.roomBox, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.receiveShadow = true; g.add(m); };
  const innerW = w - .4, innerD = d - T - .2, centerZ = (-T - d + .2) / 2, height = 3.1;
  box(floor, 0, .025, centerZ, innerW, .05, innerD);
  box(ceiling, 0, height, centerZ, innerW, .08, innerD);
  for (const side of [-1, 1]) box(wall, side * (w / 2 - .2), height / 2, centerZ, .05, height, innerD);
  box(wall, 0, height / 2, -d + .2, innerW, height, .05);
  const pw = Math.min(2.7, innerW - 1), ph = pw * .75, z = -d + .24;
  B.box(trim, pw + .2, ph + .2, .06, 0, .88, z);
  B.panel(M.picture(pic), pw, ph, 0, .98, z + .04);
  B.panel(M.sign(nameSign(p, pw, .38, { bg: wallColor, fg: '#35281e', kind: 'serif', border: false }), .4), pw, .38, 0, .48, z + .04);
  B.box(M.glow('#ffe1aa', 1.8), 1.1, .06, .18, 0, height - .1, -d * .5);
}

/* Build one project's building. Returns the site record the town keeps: the group, its size, where the door is. */
export function buildProject(S, p, i, w, d = 8) {
  const style = styleOf(p, i), seed = seedOf(p), r = rng(seed), g = new THREE.Group(), B = new Batch(); g.name = p.slug;
  const pic = projectPicture(p, 4 / 3, S.picW, S.v || '');
  const exterior = new THREE.Group(), doorGroup = new THREE.Group(); g.add(exterior, doorGroup);
  S.doorGroup = doorGroup; S.doors = [];
  const h0 = S.halos.length, b0 = S.blocks.length, out = DRAW[style](S, B, exterior, p, w, d, r, pic), doors = S.doors;
  B.build(exterior);
  const roomBatch = new Batch(); interior(S, roomBatch, g, p, w, d, pic, style); roomBatch.build(g);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(w, out.h, d + 2), new THREE.MeshBasicMaterial()); hit.position.set(0, out.h / 2, -d / 2 + 1); hit.visible = false; g.add(hit);
  return { project: p, slug: p.slug, style, group: g, exterior, doorGroup, w, d, h: out.h, door: [out.doorX, 3.0], doorWidth: out.doorWidth, doors, doorAngle: 0, hit, picture: pic, signName: p.name, halos: S.halos.splice(h0), blocks: S.blocks.splice(b0) };
}
