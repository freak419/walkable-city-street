/* Walkable City, street edition: the street itself.
   Lays the rows of the list out along one lane (first row front left, second front right, …), then draws the
   ground, the gate, the little square with its fountain, lamps, trees, benches, the strings of lights and the hills.
   The lane runs north along -z; the visitor starts at the south end, z > 0. */
import * as THREE from 'three';
import { Batch, rng, canvas, canvasTex, tree, leafBall, flowers, pool, contact, fontCSS, spaced } from './kit.js';
import { buildProject, styleOf, seedOf, nominalWidth } from './buildings.js';

export const HW = 5.2;                                     // half the distance between the two rows of facades
export const DEPTH = 8, APRON = 12, PLAZA_R = 9.5;

/* Where every building stands. Works for 0 to 12 rows; a side that comes up short gets a garden. */
export function planStreet(projects) {
  const sides = [[], []];
  projects.forEach((p, i) => { const style = styleOf(p, i); sides[i % 2].push({ p, i, style, w: nominalWidth(style, seedOf(p)) }); });
  const sum = a => a.reduce((s, k) => s + k.w, 0), len = Math.max(sum(sides[0]), sum(sides[1]), 9), gardens = [];
  sides.forEach((arr, s) => {
    let gap = len - sum(arr);
    if (arr.length && gap > .01 && gap <= arr.length * .9) { arr.forEach(k => k.w += gap / arr.length); gap = 0; }
    let acc = 0; for (const k of arr) { k.side = s; k.z0 = -acc; k.z = -(acc + k.w / 2); acc += k.w; }
    if (gap > .01) gardens.push({ side: s, z0: -acc, z1: -len });
  });
  return { lots: [...sides[0], ...sides[1]].sort((a, b) => a.i - b.i), gardens, len, plaza: { x: 0, z: -len - PLAZA_R + 1.5, r: PLAZA_R } };
}

/* a clipped hedge: a dark core with a row of leafy clumps over it, so it never reads as a green box */
function hedge(B, M, w, h, d, x, y, z, r, ry = 0) {
  const long = Math.max(w, d), along = w >= d, core = new THREE.BoxGeometry(along ? w - .3 : w * .6, h * .78, along ? d * .6 : d - .3).toNonIndexed(), cc = new Float32Array(core.attributes.position.count * 3), c = new THREE.Color().setHSL(.3, .4, .07);
  for (let k = 0; k < cc.length; k += 3) { cc[k] = c.r; cc[k + 1] = c.g; cc[k + 2] = c.b; } core.setAttribute('color', new THREE.BufferAttribute(cc, 3)); B.push(M.leaf(), core, x, y + h * .39, z, 0, ry, 0);
  const n = Math.max(2, Math.round(long / (h * .5))), cs = Math.cos(ry), sn = Math.sin(ry), rad = Math.min(w, d) * .62;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, lx = along ? t * (w - rad) : (r() - .5) * .1, lz = along ? (r() - .5) * .1 : t * (d - rad); B.push(M.leaf(), leafBall(rad * (.92 + r() * .2), r, { hue: .3, detail: 1, squash: h / (rad * 2) * .98, sat: .44, light: .13 }), x + lx * cs + lz * sn, y + h * .52, z - lx * sn + lz * cs, 0, r() * 6.28, 0); }
}
function lamp(B, M, halos, blocks, x, z, { h = 3.7, glowC = '#ffd59a' } = {}) {
  B.cyl(M.dark, .1, .15, .5, x, 0, z, 10); B.cyl(M.dark, .05, .06, h - .5, x, .5, z, 8); B.cyl(M.dark, .09, .05, .1, x, h, z, 8);
  B.box(M.glow(glowC, 3.4), .26, .36, .26, x, h + .1, z); B.cyl(M.dark, .02, .24, .16, x, h + .46, z, 4, { ry: Math.PI / 4 }); B.sph(M.dark, .04, x, h + .65, z, { seg: 6, rings: 4 });
  for (const k of [-1, 1]) B.box(M.dark, .02, .38, .02, x + k * .13, h + .09, z + k * .13); for (const k of [-1, 1]) B.box(M.dark, .02, .38, .02, x - k * .13, h + .09, z + k * .13);
  halos.push([x, h + .28, z, 2.6]); pool(B, M, x, z, 3.4, 3.4, '#ffb060', .42); blocks.push({ x, z, r: .28 });
}
function bench(B, M, blocks, x, z, ry) {
  const g = new Batch(), wood = M.wood('#a9825a');
  for (let i = 0; i < 4; i++) g.box(wood, 1.7, .04, .1, 0, .43, -.17 + i * .115); for (let i = 0; i < 3; i++) g.box(wood, 1.7, .1, .035, 0, .58 + i * .13, -.26 - i * .03);
  for (const k of [-.72, .72]) { g.box(M.dark, .05, .44, .44, k, 0, -.02); g.box(M.dark, .05, .5, .05, k, .44, -.27, { rx: -.2 }); g.box(M.dark, .05, .04, .46, k, .62, -.02); }
  const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  for (const [mat, list] of g.parts) for (const geo of list) { geo.applyMatrix4(m); B.push(mat, geo); }
  blocks.push({ x: x - Math.cos(ry) * .5, z: z + Math.sin(ry) * .5, r: .5 }, { x: x + Math.cos(ry) * .5, z: z - Math.sin(ry) * .5, r: .5 });
}
function planter(B, M, blocks, x, z, w, d, r, tones) { contact(B, M, x, z, w * .7, d * .7); B.box(M.stone('#bfb6a8'), w, .46, d, x, 0, z, { tile: 1.4 }); B.box(M.sill, w + .04, .07, d + .04, x, .4, z, { bevel: true }); B.box(M.soil, w - .14, .03, d - .14, x, .47, z); flowers(B, M, x, .5, z, w - .2, d - .2, r, tones); blocks.push({ x, z, r: Math.max(w, d) * .55 }); }
function streetTree(B, G, M, blocks, x, z, r, y = 0) {
  G.sheet(M.metal('#2a2c2f', .7), 1.25, 1.25, x, .012, z);
  tree(B, M, x, z, r, { h: 5 + r() * 1.2, crown: 1.7 + r() * .4, hue: [.11, .085, .27, .14, .3][(r() * 5) | 0], y }); blocks.push({ x, z, r: .32 });
}
function bike(B, M, blocks, x, z, ry, color) {
  const g = new Batch(), fr = M.paint(color, .4), tyre = M.paint('#1b1b1d', .9);
  for (const k of [-.52, .52]) { g.push(tyre, new THREE.TorusGeometry(.33, .022, 6, 24), k, .35, 0); g.cyl(M.metal('#9a9da3', .3), .02, .02, .06, k, .32, 0, 6, { rx: Math.PI / 2 }); }
  const tube = (x1, y1, x2, y2, rad = .018) => { const L = Math.hypot(x2 - x1, y2 - y1); g.push(fr, new THREE.CylinderGeometry(rad, rad, L, 6), (x1 + x2) / 2, (y1 + y2) / 2, 0, 0, 0, Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2); };
  tube(-.52, .35, -.12, .78); tube(-.12, .78, .36, .82); tube(.36, .82, .52, .35); tube(-.12, .78, .05, .36); tube(.05, .36, .36, .82); tube(-.52, .35, .05, .36); tube(.36, .82, .34, 1.0);
  g.box(tyre, .24, .04, .1, -.14, .82, 0); g.box(M.metal('#9a9da3', .3), .04, .03, .46, .34, 1.0, 0);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.12, ry, 0, 'YXZ')).setPosition(x, 0, z);
  for (const [mat, list] of g.parts) for (const geo of list) { geo.applyMatrix4(m); B.push(mat, geo); }
  blocks.push({ x, z, r: .55 });
}

/* Individually tinted tapered stones in concentric, staggered courses around the fountain. */
function plazaPaving(radius) {
  const pos = [], uv = [], colors = [], normals = [], random = rng(4187), color = new THREE.Color();
  const add = (r, a, tint) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; pos.push(x, y, 0); uv.push(x * .8, y * .8); normals.push(0, 0, 1); colors.push(tint.r, tint.g, tint.b); };
  for (let inner = 0, row = 0; inner < radius; inner += .38, row++) {
    const outer = Math.min(radius, inner + .38), middle = (inner + outer) / 2;
    const count = Math.max(8, Math.round(2 * Math.PI * middle / .48)), step = Math.PI * 2 / count, gap = Math.min(.028 / Math.max(middle, .3), step * .16), offset = row % 2 * step / 2;
    for (let i = 0; i < count; i++) {
      const a = i * step + offset + gap / 2, b = (i + 1) * step + offset - gap / 2, ri = inner + (inner ? .01 : 0), ro = outer - .01;
      const t = .72 + random() * .27, warmth = (random() - .5) * .07; color.setRGB(t * (1 + warmth), t, t * (1 - warmth));
      for (const [rad, angle] of [[ri,a],[ro,a],[ro,b],[ri,a],[ro,b],[ri,b]]) add(rad, angle, color);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); return g;
}

export function buildStreet({ scene, M, S, T, projects, street, lite }) {
  const plan = planStreet(projects), { len, plaza } = plan, r = rng(20261201), B = new Batch(), G = new Batch(), halos = [], blocks = [], sites = [];
  const root = new THREE.Group(); scene.add(root);

  /* ----- the buildings ----- */
  const doorZ = [[], []];
  for (const lot of plan.lots) {
    const s = buildProject(S, lot.p, lot.i, lot.w, DEPTH); s.side = lot.side;
    s.group.position.set(lot.side ? HW : -HW, 0, lot.z); s.group.rotation.y = lot.side ? -Math.PI / 2 : Math.PI / 2; s.group.updateMatrixWorld(true); root.add(s.group);
    const w2l = v => s.group.localToWorld(v); s.doorW = w2l(new THREE.Vector3(s.door[0], 0, s.door[1])); s.hit.userData.site = s;
    s.yaw = lot.side ? -Math.PI / 2 : Math.PI / 2; // face the doorway, so walking forward enters it
    s.haloStart = halos.length; s.haloCount = s.halos.length;
    for (const h of s.halos) { const v = w2l(new THREE.Vector3(h[0], h[1], h[2])); halos.push([v.x, v.y, v.z, h[3]]); }
    for (const b of s.blocks) { const v = w2l(new THREE.Vector3(b[0], 0, b[1])); blocks.push({ x: v.x, z: v.z, r: b[2] }); }
    doorZ[lot.side].push(s.doorW.z + .31 * ((s.doorW.z + lot.z) / 2 - s.doorW.z)); sites.push(s);      // where the visitor's line of sight from the door stop crosses the kerb: no post or trunk may stand there
  }
  const clearOfDoors = (side, z, pad = 1.5) => doorZ[side].every(d => Math.abs(d - z) > pad);
  const inGarden = (side, z) => plan.gardens.some(g => g.side === side && z <= g.z0 && z >= g.z1);

  /* ----- ground ----- */
  const zS = APRON, zN = -len - 1, L = zS - zN, zc = (zS + zN) / 2, lane = 2.5;
  G.sheet(M.cobble, lane * 2, L, 0, 0, zc, { tile: 2.6 });
  for (const k of [-1, 1]) {
    G.sheet(M.flag, HW - lane, L, k * (HW + lane) / 2, 0, zc, { tile: 2.4, u0: k * .31 });
    G.box(M.stone('#8f877c'), .22, .03, L, k * lane, -.012, zc, { tile: 1.2 });
    // Long gutter stones and separate kerb blocks, with visible narrow joints.
    const n = Math.ceil(L / .82), length = L / n;
    G.sheet(M.paint('#665b53', 1), .39, L, k * (lane - .29), .004, zc);
    for (let i = 0; i < n; i++) {
      const z = zN + (i + .5) * length;
      G.box(M.gutter, .36, .018, length - .025, k * (lane - .29), .004, z, { bevel: .012 });
      G.box(M.sill, .20, .036, length - .025, k * lane, .003, z, { bevel: .012 });
    }
  }
  G.push(M.paint('#716158', 1), new THREE.CircleGeometry(plaza.r, 96), plaza.x, .011, plaza.z, -Math.PI / 2, 0, 0);
  G.push(M.cobblePlaza, plazaPaving(plaza.r - 1.6), plaza.x, .016, plaza.z, -Math.PI / 2, 0, 0);
  const ring = new THREE.RingGeometry(plaza.r - 1.6, plaza.r, 56, 1); { const uv = ring.attributes.uv, pos = ring.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.4, pos.getY(i) / 2.4); }
  G.push(M.flagPlaza, ring, plaza.x, .02, plaza.z, -Math.PI / 2, 0, 0);
  const lawn = new THREE.CircleGeometry(420, 48); { const uv = lawn.attributes.uv, pos = lawn.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 7, pos.getY(i) / 7); }
  G.push(M.grass, lawn, 0, -.06, zc, -Math.PI / 2, 0, 0);

  /* ----- the gate at the south end, carrying the street's name ----- */
  const gz = 3.2, gx = 3.55, gh = 4.7;
  for (const k of [-1, 1]) { B.box(M.stone('#b9b0a2'), .7, .9, .7, k * gx, 0, gz, { tile: 1.4 }); B.cyl(M.dark, .08, .1, gh - .9, k * gx, .9, gz, 10); B.sph(M.dark, .14, k * gx, gh + .12, gz); blocks.push({ x: k * gx, z: gz, r: .55 });
    B.push(M.dark, new THREE.TorusGeometry(.5, .025, 6, 16, Math.PI / 2), k * (gx - .5), gh - 1.35, gz, 0, 0, k > 0 ? Math.PI / 2 : 0); }
  const title = street.title.toUpperCase(), bw = gx * 2 - .5, bh = .92;
  const gt = canvasTex(canvas(1024, Math.round(1024 * bh / bw), (x, W, H) => { x.fillStyle = '#173a33'; x.fillRect(0, 0, W, H); x.strokeStyle = '#f1dcae'; x.lineWidth = 5; x.strokeRect(12, 12, W - 24, H - 24); x.lineWidth = 2; x.strokeRect(22, 22, W - 44, H - 44); x.fillStyle = '#f6e7c4'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = H * .62; for (;;) { x.font = fontCSS('caps', size); const tw = [...title].reduce((a, ch) => a + x.measureText(ch).width, 0) + size * .14 * (title.length - 1); if (tw < W - 110 || size < 14) break; size -= 2; } spaced(x, title, W / 2, H / 2 + size * .06, size * .14); }, 2));
  const gm = M.sign(gt, .5); B.box(M.dark, bw + .1, bh + .1, .08, 0, gh - 1.0, gz); B.panel(gm, bw, bh, 0, gh - .95, gz + .045); B.panel(gm, bw, bh, 0, gh - .95, gz - .045, { ry: Math.PI });
  B.box(M.dark, .02, .5, .02, 0, gh - 1.5, gz); B.box(M.glow('#ffd9a0', 3.4), .2, .28, .2, 0, gh - 1.78, gz); B.box(M.dark, .24, .04, .24, 0, gh - 1.5, gz); halos.push([0, gh - 1.64, gz, 2.2]); pool(B, M, 0, gz, 3, 3, '#ffb060', .36);
  for (const k of [-1, 1]) gooseSpot(k * 2.2);
  function gooseSpot(x) { for (const dz of [.4, -.4]) { B.box(M.dark, .03, .03, .4, x, gh + .08, gz + dz / 2); B.sph(M.glow('#ffe3b0', 3), .05, x, gh + .04, gz + dz, { seg: 6, rings: 4 }); } }

  /* ----- walls and hedges that close the south end, with trees behind ----- */
  const wallM = M.stone('#b3aa9c');
  for (const k of [-1, 1]) { B.box(wallM, .4, .8, zS, k * (HW + .2), 0, zS / 2, { tile: 1.6 }); B.box(M.sill, .5, .08, zS, k * (HW + .2), .8, zS / 2); hedge(B, M, 1.0, 1.5, zS - .4, k * (HW + .95), 0, zS / 2, r); }
  B.box(wallM, HW * 2 + .8, .8, .4, 0, 0, zS + .2, { tile: 1.6 }); B.box(M.sill, HW * 2 + .9, .08, .5, 0, .8, zS + .2); hedge(B, M, HW * 2 + 2.6, 1.7, 1.0, 0, 0, zS + .95, r);
  for (const k of [-1, 1]) { planter(B, M, blocks, k * (HW - .75), zS - 1.2, 1.1, 1.1, r); bench(B, M, blocks, k * (HW - .62), zS - 4.2, k > 0 ? -Math.PI / 2 : Math.PI / 2); lamp(B, M, halos, blocks, k * (HW - .7), zS - 6.6); }

  for (const side of [0, 1]) {
    const lots = plan.lots.filter(l => l.side === side); if (!lots.length) continue; const k = side ? 1 : -1, last = lots[lots.length - 1], ends = [[.0, 1]]; if (Math.abs(last.z0 - last.w + len) < .05) ends.push([-len, -1]);
    for (const [z, f] of ends) {
      for (const dx of [2.3, 5.4]) { const x = k * (HW + dx), y = 4.75; B.panel(S.pane(r, dx < 3), .95, 1.6, x, y, z + f * .03, { ry: f > 0 ? 0 : Math.PI }); B.box(M.cream, 1.09, .07, .08, x, y - .07, z + f * .04); B.box(M.cream, 1.09, .07, .08, x, y + 1.6, z + f * .04); for (const e of [-1, 1]) B.box(M.cream, .07, 1.74, .08, x + e * .51, y - .07, z + f * .04); B.box(M.cream, .95, .05, .09, x, y + .78, z + f * .04); B.box(M.sill, 1.3, .09, .26, x, y - .16, z + f * .1); }
      tree(B, M, k * (HW + 3.6), z + f * 3.4, r, { h: 6.8, crown: 2.5, hue: f > 0 ? .1 : .28 });
    }
  }

  /* ----- gardens where a side has no building ----- */
  for (const g of plan.gardens) {
    const k = g.side ? 1 : -1, gl = g.z0 - g.z1, gzc = (g.z0 + g.z1) / 2, x0 = k * (HW + .2);
    B.box(wallM, .4, .7, gl, x0, 0, gzc, { tile: 1.6 }); B.box(M.sill, .5, .08, gl, x0, .7, gzc); hedge(B, M, .9, 1.25, gl - .3, k * (HW + .9), 0, gzc, r);
    G.sheet(M.grass, DEPTH + 4, gl, k * (HW + 1.3 + (DEPTH + 4) / 2), .03, gzc, { tile: 5 });
    if (plan.lots.some(l => l.side === g.side)) B.box(M.brick('#dcc7a2'), DEPTH, 3.4, .3, k * (HW + DEPTH / 2), 0, g.z0 - .15, { tile: 2.2 });       // the neighbour's garden wall
    const n = Math.max(1, Math.round(gl / 4.2)); for (let i = 0; i < n; i++) { const z = g.z0 - (i + .5) * gl / n; tree(B, M, k * (HW + 3 + r() * 2.5), z + (r() - .5), r, { h: 5.5 + r() * 2, crown: 2.2 + r() * .6, hue: [.11, .27, .3, .09][(r() * 4) | 0] }); if (gl > 5) tree(B, M, k * (HW + 7.5 + r() * 3), z + (r() - .5) * 3, r, { h: 6.5 + r() * 2, crown: 2.6, hue: .28 }); }
    if (gl > 3.4) bench(B, M, blocks, k * (HW - .55), gzc, k > 0 ? -Math.PI / 2 : Math.PI / 2);
    if (gl > 6) for (const dz of [-1, 1]) planter(B, M, blocks, k * (HW - .7), gzc + dz * Math.min(2.6, gl / 2 - 1), 1.5, .7, r);
  }

  /* ----- lamps, trees, benches and planters along the kerbs ----- */
  const kerb = lane + .62;                                 // lamps and trees stand where two buildings meet, so no front is hidden behind a post
  const nudge = (side, z, pad) => { for (let n = 0; n < 9; n++) for (const sg of [1, -1]) { const zz = z + sg * n * .5; if (zz < 1 && zz > -len - 1.2 && clearOfDoors(side, zz, pad)) return zz; } return z; };      // an end post may step out past the last front rather than stand before a sign
  for (const side of [0, 1]) {
    const k = side ? 1 : -1, mine = plan.lots.filter(l => l.side === side), bounds = [0, ...mine.map(l => l.z0 - l.w)]; if (bounds[bounds.length - 1] > -len + .5) bounds.push(-len);
    bounds.forEach((bz, j) => { const z = Math.max(-len + .9, Math.min(-.9, bz)); if ((j + side) % 2 === 0) lamp(B, M, halos, blocks, k * kerb, nudge(side, z, 1.45)); else streetTree(B, G, M, blocks, k * (kerb - .05), nudge(side, z, 1.6), r); });
    mine.forEach((l, j) => { if ((j + side) % 2 === 0 && clearOfDoors(side, l.z, 2) && blocks.every(q => Math.hypot(q.x - k * (kerb + .05), q.z - l.z) > 1.6)) planter(B, M, blocks, k * (kerb + .05), l.z, .7, 1.5, r); });
  }
  if (sites.length > 2) { const s = sites[Math.min(2, sites.length - 1)], k = s.side ? 1 : -1, z = s.doorW.z + (s.door[0] > 0 === !!s.side ? -1 : 1) * 2.6 * (s.side ? 1 : -1); if (clearOfDoors(s.side, z, 1.4) && blocks.every(b => Math.hypot(b.x - k * (HW - .42), b.z - z) > 1)) bike(B, M, blocks, k * (HW - .42), z, s.side ? .15 : Math.PI - .15, '#2f6f8f'); }

  /* ----- strings of lights across the lane ----- */
  const bulbM = M.glow('#ffdc9c', 3.6), wire = [], top = 5.6; let prev = null, i = 0;
  for (let z = -1.6; z > -len + .8; z -= 3.3, i++) {
    const side = i % 2, k = side ? 1 : -1, here = new THREE.Vector3(k * (HW - .08), top + (i % 3) * .12, z);
    if (inGarden(side, z) || !plan.lots.some(l => l.side === side)) { here.x = k * (HW + .4); B.cyl(M.dark, .05, .07, top + .3, here.x, 0, z, 8); }
    if (prev) { const n = Math.round(prev.distanceTo(here) / .62), sag = .75; for (let j = 0; j <= n; j++) { const t = j / n, p = prev.clone().lerp(here, t); p.y -= sag * 4 * t * (1 - t); wire.push(p); if (j > 0 && j < n) { B.sph(bulbM, .055, p.x, p.y - .07, p.z, { seg: 6, rings: 4 }); if (j % 2) halos.push([p.x, p.y - .07, p.z, .62]); } } }
    prev = here;
  }
  if (wire.length) { const lg = new THREE.BufferGeometry().setFromPoints(wire); root.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#15171a' }))); }

  /* ----- the little square at the north end: fountain, benches, a ring wall ----- */
  const px = plaza.x, pz = plaza.z, PR = plaza.r, st = M.paint('#8f877c', .92), st2 = M.paint('#7d766c', .92);
  B.cyl(st2, 2.5, 2.6, .16, px, 0, pz, 32); B.cyl(st, 2.4, 2.46, .4, px, .16, pz, 32); B.cyl(st2, 2.56, 2.5, .1, px, .5, pz, 32); B.cyl(M.water, 2.25, 2.25, .02, px, .585, pz, 32);
  B.cyl(st, .3, .42, .5, px, .5, pz, 12); B.cyl(st2, .22, .3, .95, px, 1.0, pz, 12); B.cyl(st, 1.05, .28, .28, px, 1.9, pz, 24); B.cyl(st2, 1.1, 1.05, .06, px, 2.18, pz, 24); B.cyl(M.water, .96, .96, .02, px, 2.225, pz, 24);
  B.cyl(st, .1, .16, .55, px, 2.2, pz, 8); B.sph(st2, .19, px, 2.9, pz, { seg: 14, rings: 10 }); B.cyl(M.jet, .012, .05, .5, px, 3.05, pz, 6);
  blocks.push({ x: px, z: pz, r: 2.85 }); pool(B, M, px, pz, 5.5, 5.5, '#ffb873', .16);
  for (let a = 0; a < 40; a++) { const ang = (a + .5) / 40 * 6.283, x = px + Math.sin(ang) * (PR + .2), z = pz + Math.cos(ang) * (PR + .2); if (z > pz && Math.abs(x) < HW + .5) continue; const seg = 6.283 * (PR + .2) / 40 + .06; B.box(wallM, seg, .75, .4, x, 0, z, { ry: ang, tile: 1.6 }); B.box(M.sill, seg, .08, .5, x, .75, z, { ry: ang }); if (a % 2) hedge(B, M, seg * 2, 1.3, .8, px + Math.sin(ang) * (PR + .95), 0, pz + Math.cos(ang) * (PR + .95), r, ang); }
  for (const ang of [.95, -.95, 2.2, -2.2, Math.PI]) { const x = px + Math.sin(ang) * (PR - 1.0), z = pz + Math.cos(ang) * (PR - 1.0); bench(B, M, blocks, x, z, ang + Math.PI); }
  for (const ang of [1.55, -1.55, 2.72, -2.72]) lamp(B, M, halos, blocks, px + Math.sin(ang) * (PR - .9), pz + Math.cos(ang) * (PR - .9));
  for (const ang of [.78, -.78, 2.45, -2.45]) streetTree(B, G, M, blocks, px + Math.sin(ang) * (PR - 2.2), pz + Math.cos(ang) * (PR - 2.2), r);

  /* ----- trees all round, so nothing behind the street is bare ----- */
  const far = lite ? 34 : 60;
  for (let n = 0; n < far; n++) {
    const a = r() * 6.283, zone = r(); let x, z;
    if (zone < .5) { const k = r() < .5 ? -1 : 1; x = k * (HW + DEPTH + 2 + r() * 20); z = zS + 12 - r() * (len + 46); }
    else if (zone < .75) { x = (r() - .5) * 50; z = zS + 3 + r() * 16; if (Math.abs(x) < HW + 1.5) x += Math.sign(x || 1) * (HW + 2); }
    else { const rr = PR + 3 + r() * 18; x = px + Math.sin(a) * rr; z = pz + Math.cos(a) * rr; if (z > pz && Math.abs(x) < HW + DEPTH + 1) continue; }
    tree(B, M, x, z, r, { h: 6 + r() * 4.5, crown: 2.4 + r() * 1.4, hue: [.27, .3, .25, .11, .09, .31][(r() * 6) | 0], y: -.1 });
  }

  /* ----- hills on the horizon ----- */
  { const seg = 72, rings = [70, 110, 165, 240, 330], pos = [], col = [], idx = [], c = new THREE.Color();
    const hgt = (a, k) => [0, 5, 13, 9, 0][k] * (1 + .55 * Math.sin(a * 3 + 1.3) + .35 * Math.sin(a * 7 + .4) + .2 * Math.sin(a * 13));
    for (let k = 0; k < rings.length; k++) for (let s = 0; s <= seg; s++) { const a = s / seg * 6.283; pos.push(Math.sin(a) * rings[k], hgt(a, k) - .5, zc + Math.cos(a) * rings[k]); c.setHSL(.27 + .03 * Math.sin(a * 5), .28, .12 + k * .012 + .02 * Math.sin(a * 9)); col.push(c.r, c.g, c.b); }
    for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < seg; s++) { const a = k * (seg + 1) + s, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const hills = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); root.add(hills); }

  G.build(root, { cast: false }); B.build(root);
  return { root, plan, sites, blocks, halos, len, plaza, spawn: { x: 0, z: zS - 3.4, yaw: 0 }, south: zS - 1.3 };
}

/* Is a point somewhere the visitor may stand? If not, the nearest point that is. */
export function constrain(pos, st) {
  const cx = HW - .62, z0 = -st.len - 1.5, z1 = st.south, p = st.plaza, pr = p.r - .85;
  const inLane = Math.abs(pos.x) <= cx && pos.z <= z1 && pos.z >= z0, dx = pos.x - p.x, dz = pos.z - p.z, dd = Math.hypot(dx, dz), inPlaza = dd <= pr;
  if (!inLane && !inPlaza) {
    const lx = Math.max(-cx, Math.min(cx, pos.x)), lz = Math.max(z0, Math.min(z1, pos.z)), qx = p.x + dx / dd * pr, qz = p.z + dz / dd * pr;
    if (Math.hypot(lx - pos.x, lz - pos.z) <= Math.hypot(qx - pos.x, qz - pos.z)) { pos.x = lx; pos.z = lz; } else { pos.x = qx; pos.z = qz; }
  }
  for (const b of st.blocks) { const ex = pos.x - b.x, ez = pos.z - b.z, e = Math.hypot(ex, ez), min = b.r + .32; if (e < min && e > 1e-4) { pos.x = b.x + ex / e * min; pos.z = b.z + ez / e * min; } }
  return pos;
}
