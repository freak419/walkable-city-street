/* Walkable City, street edition: the kit.
   Small pieces every builder uses: a seeded random, a batcher that merges hundreds of boxes into one mesh per
   material, cached materials, canvas-painted textures (signs, posters, paving, lit rooms) and a few shared props. */
import * as THREE from 'three';

/* ---------- seeded random ---------- */
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- colour ---------- */
const _c = new THREE.Color(), _hsl = {};
export function shade(hex, dl = 0, ds = 0) { _c.set(hex).getHSL(_hsl); _c.setHSL(_hsl.h, Math.max(0, Math.min(1, _hsl.s + ds)), Math.max(0, Math.min(1, _hsl.l + dl))); return '#' + _c.getHexString(); }
export function mix(a, b, t) { return '#' + _c.set(a).lerp(new THREE.Color(b), t).getHexString(); }
export function luma(hex) { _c.set(hex); return .2126 * _c.r + .7152 * _c.g + .0722 * _c.b; }       // linear luminance 0..1
export function rgba(hex, a) { const c = new THREE.Color(hex).convertLinearToSRGB(); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; }

/* ---------- geometry batcher ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function tileBox(g, w, h, d, tile, x, y, z) {              // box UVs in metres, anchored to where the box stands, so brick courses line up from piece to piece
  const uv = g.attributes.uv, dims = [[d, h, -(z + d / 2), y], [d, h, z - d / 2, y], [w, d, x - w / 2, z], [w, d, x - w / 2, z], [w, h, x - w / 2, y], [w, h, -(x + w / 2), y]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i, q = dims[f]; uv.setXY(k, (uv.getX(k) * q[0] + q[2]) / tile, (uv.getY(k) * q[1] + q[3]) / tile); }
}
export function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); const hasCol = list.some(g => g.attributes.color); const col = hasCol ? new Float32Array(n * 3).fill(1) : null;
  let o = 0; for (const g of list) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3); o += c; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
/* Small rounded edges catch the light on close-up trim without beveling entire buildings. */
function bevelBox(w, h, d, radius) {
  const r = Math.min(radius, w / 4, h / 4, d / 4), g = new THREE.BoxGeometry(w, h, d, 2, 2, 2), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), cx = THREE.MathUtils.clamp(x, -w / 2 + r, w / 2 - r), cy = THREE.MathUtils.clamp(y, -h / 2 + r, h / 2 - r), cz = THREE.MathUtils.clamp(z, -d / 2 + r, d / 2 - r);
    const v = new THREE.Vector3(x - cx, y - cy, z - cz).normalize();
    p.setXYZ(i, cx + v.x * r, cy + v.y * r, cz + v.z * r); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export class Batch {
  constructor() { this.parts = new Map(); }
  push(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (geo.index) geo.dispose();
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
    let l = this.parts.get(mat); if (!l) this.parts.set(mat, l = []); l.push(g); return this;
  }
  /* a box that stands on y (x and z are its centre) */
  box(mat, w, h, d, x, y, z, o = {}) { const g = o.bevel && !o.tile ? bevelBox(w, h, d, o.bevel === true ? .025 : o.bevel) : new THREE.BoxGeometry(w, h, d); if (o.tile) tileBox(g, w, h, d, o.tile, x, y, z); return this.push(mat, g, x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  cyl(mat, rt, rb, h, x, y, z, seg = 12, o = {}) { return this.push(mat, new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  sph(mat, r, x, y, z, o = {}) { return this.push(mat, new THREE.SphereGeometry(r, o.seg || 10, o.rings || 8), x, y, z, 0, 0, 0, o.sx || 1, o.sy || 1, o.sz || 1); }
  /* an upright panel facing +z (turn it with ry), centred on x, standing on y */
  panel(mat, w, h, x, y, z, o = {}) { return this.push(mat, new THREE.PlaneGeometry(w, h), x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  /* a flat sheet lying on the ground plane at height y */
  sheet(mat, w, d, x, y, z, o = {}) { const g = new THREE.PlaneGeometry(w, d); if (o.tile) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - .5) * w / o.tile + (o.u0 || 0), (uv.getY(i) - .5) * d / o.tile + (o.v0 || 0)); } return this.push(mat, g, x, y, z, -Math.PI / 2, 0, o.ry || 0); }
  build(parent, { cast = true, receive = true } = {}) {
    const out = [];
    for (const [mat, list] of this.parts) { const mesh = new THREE.Mesh(merge(list), mat); const soft = mat.userData.noShadow; mesh.castShadow = cast && !soft; mesh.receiveShadow = receive && !soft; if (mat.userData.order) mesh.renderOrder = mat.userData.order; parent.add(mesh); out.push(mesh); }
    this.parts.clear(); return out;
  }
}

/* ---------- canvas helpers ---------- */
export function canvas(w, h, draw, scale = 1) { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const x = c.getContext('2d'); if (scale !== 1) x.scale(scale, scale); draw(x, w, h); return c; }
export function canvasTex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const FONT = { serif: '"DM Serif Display", Georgia, serif', caps: '"Bebas Neue", "Arial Narrow", Impact, sans-serif', script: 'Pacifico, "Brush Script MT", cursive', sans: 'Manrope, system-ui, sans-serif' };
export function fontCSS(kind, px) { return kind === 'sans' ? `800 ${px}px ${FONT.sans}` : `400 ${px}px ${FONT[kind] || FONT.serif}`; }
/* shrink a line until it fits; returns the size used */
export function fit(x, text, maxW, size, kind, min = 10) { let s = size; for (;;) { x.font = fontCSS(kind, s); if (x.measureText(text).width <= maxW || s <= min) return s; s -= Math.max(1, Math.round(s * .04)); } }
/* break a name into at most two balanced lines */
export function twoLines(text) { const w = text.split(/\s+/); if (w.length < 2) return [text]; let best = [text], bd = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), d = Math.abs(a.length - b.length); if (d < bd) { bd = d; best = [a, b]; } } return best; }
export function spaced(x, text, cx, y, gap) {              // letter-spaced caps, centred
  const ws = [...text].map(ch => x.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0) + gap * (text.length - 1); let px = cx - total / 2; const al = x.textAlign; x.textAlign = 'left';
  [...text].forEach((ch, i) => { x.fillText(ch, px, y); px += ws[i] + gap; }); x.textAlign = al; return total;
}
export function spacedWidth(x, text, gap) { return [...text].reduce((a, ch) => a + x.measureText(ch).width, 0) + gap * (text.length - 1); }

/* ---------- painted textures ---------- */
/* flagstones: slabs in running bond, each a slightly different grey, dark joints */
export function flagTex(seed = 7) {
  const r = rng(seed);
  return canvasTex(canvas(512, 512, (x, W, H) => {
    x.fillStyle = '#5b554f'; x.fillRect(0, 0, W, H);
    const rows = 4, rh = H / rows;
    for (let j = 0; j < rows; j++) { let px = -(j % 2) * 96 - r() * 30; while (px < W) { const w = 150 + Math.floor(r() * 3) * 42; const l = 58 + r() * 12, warm = r() * 8;
        const draw = ox => { x.fillStyle = `rgb(${(l + 96 + warm) | 0},${(l + 90 + warm * .5) | 0},${(l + 82) | 0})`; x.fillRect(ox + 3, j * rh + 3, w - 6, rh - 6); const g = x.createLinearGradient(0, j * rh, 0, (j + 1) * rh); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.10)'); x.fillStyle = g; x.fillRect(ox + 3, j * rh + 3, w - 6, rh - 6); };
        draw(px); if (px + w > W) draw(px - W); px += w; } }
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; x.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  }), { repeat: true });
}
/* fine grain for painted and rendered walls, tiled */
export function grainTex(seed = 3) {
  const r = rng(seed);
  return canvasTex(canvas(256, 256, (x, W, H) => { x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const v = 205 + r() * 50 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); } }), { repeat: true });
}
/* a lit room seen through a shop window: warm wall, shelves, a few things on them, hanging lamps */
export function roomTex(seed, tone = '#ffcf8a') {
  const r = rng(seed);
  return canvasTex(canvas(256, 192, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade(tone, -.30)); g.addColorStop(.55, tone); g.addColorStop(1, shade(tone, -.38)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let s = 0; s < 3; s++) { const y = 62 + s * 40; x.fillStyle = 'rgba(70,38,16,.55)'; x.fillRect(10, y, W - 20, 4); let px = 16; while (px < W - 30) { const w = 6 + r() * 16, h = 10 + r() * 22; x.fillStyle = `hsla(${20 + r() * 40},${30 + r() * 30}%,${22 + r() * 28}%,.75)`; if (r() < .25) { x.beginPath(); x.ellipse(px + w / 2, y - h / 2, w / 2, h / 2, 0, 0, 7); x.fill(); } else x.fillRect(px, y - h, w, h); px += w + 2 + r() * 10; } }
    for (let i = 0; i < 3; i++) { const cx = 40 + i * 88 + r() * 16, cy = 22 + r() * 8; const rg = x.createRadialGradient(cx, cy, 1, cx, cy, 46); rg.addColorStop(0, 'rgba(255,246,214,.95)'); rg.addColorStop(.25, 'rgba(255,220,150,.45)'); rg.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = rg; x.fillRect(cx - 50, cy - 50, 100, 100); x.fillStyle = 'rgba(40,24,12,.8)'; x.fillRect(cx - .7, 0, 1.4, cy - 4); }
  }));
}
/* an upstairs window from outside: curtains and a lamp when lit, a dim reflection when not */
export function paneTex(seed, lit, tone = '#ffc878') {
  const r = rng(seed);
  return canvasTex(canvas(96, 160, (x, W, H) => {
    if (lit) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade(tone, -.12)); g.addColorStop(1, shade(tone, -.3)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const cx = 24 + r() * 48, cy = 70 + r() * 40, rg = x.createRadialGradient(cx, cy, 2, cx, cy, 52); rg.addColorStop(0, 'rgba(255,250,225,.95)'); rg.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(96,52,26,.55)'; const k = r(); if (k < .6) { x.beginPath(); x.moveTo(0, 0); x.lineTo(26, 0); x.quadraticCurveTo(22, H * .6, 6, H); x.lineTo(0, H); x.fill(); x.beginPath(); x.moveTo(W, 0); x.lineTo(W - 26, 0); x.quadraticCurveTo(W - 22, H * .6, W - 6, H); x.lineTo(W, H); x.fill(); } else x.fillRect(0, 0, W, 34 + r() * 30);
    } else { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#59667a'); g.addColorStop(.5, '#2c3442'); g.addColorStop(1, '#3d4656'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,214,170,.16)'; x.beginPath(); x.moveTo(0, H * .15); x.lineTo(W, 0); x.lineTo(W, H * .2); x.lineTo(0, H * .5); x.fill(); }
  }, 4));
}
/* striped awning cloth */
export function stripeTex(a, b) { return canvasTex(canvas(512, 512, (x, W, H) => { x.fillStyle = a; x.fillRect(0, 0, W, H); x.fillStyle = b; x.fillRect(0, 0, W / 2, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.0)'); g.addColorStop(1, 'rgba(0,0,0,.14)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 1; for (let i = 0; i < W; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); } }), { repeat: true }); }
/* a soft round glow, used for light pools on the paving and halos round lamps */
let _glow = null;
export function glowTex() { return _glow || (_glow = canvasTex(canvas(128, 128, (x, W) => { const g = x.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, W); }))); }

/* ---------- project pictures ---------- */
/* The poster a building paints for itself when its row has no image (or the image cannot be loaded): never a broken texture. */
export function posterCanvas(p, W = 800, H = 600) {
  const r = rng(hashStr(p.name) ^ 91), base = p.color, dark = luma(base) < .2;
  return canvas(W, H, x => {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(base, .10)); g.addColorStop(1, shade(base, -.16)); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = .10; x.strokeStyle = '#fff'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(W * .82, H * .16, 60 + i * 58, 0, 7); x.stroke(); } x.globalAlpha = 1;   // quiet rings from the top corner
    const ink = '#fff8ea', sub = 'rgba(255,248,234,.84)';
    x.strokeStyle = 'rgba(255,248,234,.7)'; x.lineWidth = 3; x.strokeRect(34, 34, W - 68, H - 68);
    const ini = (p.name.match(/\p{L}|\p{N}/u) || ['P'])[0].toUpperCase();
    x.fillStyle = 'rgba(255,248,234,.16)'; x.beginPath(); x.arc(W / 2, H * .30, 92, 0, 7); x.fill(); x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.arc(W / 2, H * .30, 92, 0, 7); x.stroke();
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = fontCSS('serif', 120); x.fillText(ini, W / 2, H * .31);
    const lines = p.name.length > 16 ? twoLines(p.name) : [p.name]; let size = 84; for (const l of lines) size = Math.min(size, fit(x, l, W - 150, 84, 'serif', 30));
    x.font = fontCSS('serif', size); lines.forEach((l, i) => x.fillText(l, W / 2, H * .60 + i * size * 1.06 - (lines.length - 1) * size * .3));
    if (p.tagline) { const s = fit(x, p.tagline, W - 170, 30, 'sans', 16); x.font = `600 ${s}px ${FONT.sans}`; x.fillStyle = sub; x.fillText(p.tagline, W / 2, H * .60 + lines.length * size * .86 + 22); }
    void r; void dark;
  }, 2);
}
/* Load a row's image and crop it to the panel's shape ("cover"); on any failure hand back the painted poster. */
export function projectPicture(p, aspect, W = 1024, v = '') {
  const H = Math.round(W / aspect), pc = posterCanvas(p);
  const tex = canvasTex(canvas(W, H, x => cover(x, pc, W, H))); tex.userData = { ok: false, src: p.image || '', error: '' };
  tex.userData.ready = new Promise(done => {
    if (!p.image) return done(tex);
    const img = new Image(); let abs = ''; try { abs = new URL(p.image, location.href).origin; } catch (e) {} if (abs && abs !== location.origin) img.crossOrigin = 'anonymous';
    img.onload = () => { try {
      // Keep the original image as the GPU source; crop with UVs rather than downsampling it.
      const c = canvas(1, 1, x => x.drawImage(img, 0, 0, 1, 1)); c.getContext('2d').getImageData(0, 0, 1, 1);
      const ratio = img.naturalWidth / img.naturalHeight;
      tex.repeat.set(ratio > aspect ? aspect / ratio : 1, ratio < aspect ? ratio / aspect : 1);
      tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
      tex.image = img; tex.needsUpdate = true; tex.userData.ok = true;
    } catch (e) { tex.userData.error = 'blocked'; } done(tex); };
    img.onerror = () => { tex.userData.error = 'missing'; done(tex); };
    img.src = v && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(p.image) ? p.image + (p.image.includes('?') ? '&' : '?') + v.slice(1) : p.image;
  });
  return tex;
}
function cover(x, img, W, H) { const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(W / iw, H / ih), w = iw * k, h = ih * k; x.imageSmoothingQuality = 'high'; x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }

/* ---------- materials ---------- */
export function makeMats(T, lite) {
  const cache = new Map();
  const get = (k, f) => { let m = cache.get(k); if (!m) cache.set(k, m = f()); return m; };
  const std = o => new THREE.MeshStandardMaterial(o), P = T.surface || {}, maps = (key, fallback) => P[key] || { map: fallback };
  const M = {
    brick: (tint = '#ffffff') => get('brick' + tint, () => std({ ...maps('brick', T.brick), normalScale: new THREE.Vector2(.65, .65), color: tint, roughness: .92 })),
    stone: (tint = '#d9d2c6') => get('stone' + tint, () => std({ ...maps('stone', T.stonewall), color: tint, roughness: .95 })),
    render: (color) => get('render' + color, () => std({ ...maps('plaster', T.grain), color, roughness: .9 })),
    paint: (color, rough = .55) => get('paint' + color + rough, () => std({ color, roughness: rough, metalness: .0 })),
    tile: (tint = '#ffffff') => get('tile' + tint, () => std({ ...maps('roof', T.rooftile), color: tint, roughness: .85 })),
    wood: (tint = '#ffffff') => get('wood' + tint, () => std({ ...maps('wood', T.planks), color: tint, roughness: .8 })),
    metal: (color = '#23262b', rough = .45) => get('metal' + color + rough, () => std({ color, roughness: rough, metalness: .85 })),
    brass: () => get('brass', () => std({ color: '#c9a35a', roughness: .32, metalness: 1 })),
    glow: (color = '#ffcf8a', i = 2.4) => get('glow' + color + i, () => { const m = std({ color: '#000000', emissive: color, emissiveIntensity: i, roughness: .6 }); m.userData.noShadow = true; return m; }),
    glass: (tint = '#a9c4d6', o = .26) => get('glass' + tint + o, () => { const m = std({ ...(P.glass || {}), color: tint, roughness: .16, metalness: .08, transparent: true, opacity: o, envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide }); m.userData.noShadow = true; m.userData.order = 3; return m; }),
    lit: (tex, i = 1.25) => { const m = std({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: i, roughness: .9 }); m.userData.noShadow = true; return m; },      // a room or a window that gives light
    picture: (tex) => { const m = std({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: .5, color: '#e6e6e6', roughness: .7 }); m.userData.noShadow = true; return m; },          // the project's own image, lit like a lightbox
    sign: (tex, glow = .0) => { const m = std({ map: tex, roughness: .6, emissiveMap: glow ? tex : null, emissive: glow ? '#ffffff' : '#000000', emissiveIntensity: glow }); return m; },
    cut: (tex, glow = .0) => { const m = std({ map: tex, transparent: true, alphaTest: .35, roughness: .6, emissiveMap: glow ? tex : null, emissive: glow ? '#ffffff' : '#000000', emissiveIntensity: glow, side: THREE.DoubleSide }); m.userData.noShadow = true; return m; },
    cloth: (tex) => { const m = std({ ...(P.cloth || {}), map: tex, roughness: .95, side: THREE.DoubleSide }); return m; },
    leaf: () => get('leaf', () => std({ vertexColors: true, roughness: 1 })),
    flower: () => get('flower', () => std({ vertexColors: true, roughness: .8 })),
    pool: (color = '#ffb866', o = .5) => get('pool' + color + o, () => { const m = new THREE.MeshBasicMaterial({ map: glowTex(), color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.noShadow = true; m.userData.order = 2; return m; }),
    contact: () => get('contact', () => { const m = new THREE.MeshBasicMaterial({ map: glowTex(), color: '#17121a', transparent: true, opacity: .28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }); m.userData.noShadow = true; m.userData.order = 1; return m; }),
  };
  const off = m => { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; return m; };
  M.cobble = std({ ...maps('cobble', T.cobble), normalScale: new THREE.Vector2(.9, .9), color: '#d9c8b6', roughness: 1, metalness: 0, envMapIntensity: 1.25 });
  // World-space, low-frequency variation breaks up repeated setts without animation or extra textures.
  M.cobble.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPavingPosition;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPavingPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPavingPosition;\nfloat pavingVariation() { vec2 p = vPavingPosition.xz; return sin(p.x * .31 + p.y * .19) * .5 + sin(p.x * .13 - p.y * .071 + 1.7) * .5; }')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1.0 + pavingVariation() * .10;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + pavingVariation() * .045, .6, 1.0);');
  };
  M.cobblePlaza = off(std({ ...maps('plaster', T.grain), color: '#d8c6b4', vertexColors: true, roughness: .86, metalness: 0 }));
  M.gutter = std({ ...maps('cobble', T.cobble), color: '#b8aa9b', roughness: 1, normalScale: new THREE.Vector2(.65, .65) });
  M.flag = std({ ...maps('stone', T.flag), color: '#d8cfc2', roughness: .95 }); M.flagPlaza = off(M.flag.clone()); M.flagPlaza.polygonOffsetFactor = -2;
  M.grass = std({ map: T.grass, color: '#b4cc7c', roughness: 1 });
  M.water = std({ color: '#2c4f5c', roughness: .05, metalness: .35, envMapIntensity: 2.2 }); M.water.userData.noShadow = true;
  M.jet = std({ color: '#dff1f6', roughness: .1, transparent: true, opacity: .32, depthWrite: false, emissive: '#bfe6f0', emissiveIntensity: .25 }); M.jet.userData.noShadow = true;
  M.dark = M.metal('#1d2126', .5); M.iron = M.metal('#2a2d31', .6); M.cream = M.paint('#efe6d2', .7); M.sill = M.stone('#e4dccd'); M.roof = M.paint('#2b2a2e', .95); M.soil = M.paint('#3a2a1e', 1);
  return M;
}

/* ---------- shared props ---------- */
/* one clump of leaves: a ball pushed about by a little noise, lighter on top, darker underneath, smooth-shaded */
export function leafBall(rr, r, { hue = .27, detail = 2, squash = .86, sat = .42, light = .2 } = {}) {
  const g = new THREE.IcosahedronGeometry(rr, detail), pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(), ph = r() * 20, hj = hue + (r() - .5) * .035, f = 2.6 / rr;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), n1 = Math.sin(x * f + ph) * Math.cos(z * f * 1.3 + ph * .7) + Math.sin(y * f * 1.7 + ph * 1.3) * .6, n2 = Math.sin(x * f * 3.1 + ph * 2) * Math.sin(y * f * 2.7 + ph) * Math.sin(z * f * 3.3 + ph * 3), s = 1 + n1 * .1 + n2 * .06;
    nor.setXYZ(k, x / rr, y / rr * 1.1, z / rr); pos.setXYZ(k, x * s, y * s * squash, z * s);
    c.setHSL(hj + n2 * .012, sat + n1 * .05, Math.max(.05, light + (y / rr) * .075 + n2 * .035 + n1 * .02)); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/* a tree: a tapering trunk, two boughs, a crown of leafy clumps */
export function tree(B, M, x, z, r, { h = 5.4, crown = 2.1, hue = .27, y = 0, detail = 3 } = {}) {
  const th = h * .62, bark = M.wood('#635044'), warm = hue < .2, o = { hue: warm ? hue * .72 : hue, detail, sat: warm ? .82 : .5, light: warm ? .29 : .16 };
  contact(B, M, x, z, .8, .65, Math.max(.025, y + .025));
  B.cyl(bark, .1, .2, th, x, y, z, 12); for (const k of [-1, 1]) B.cyl(bark, .05, .09, h * .3, x + k * .32, y + th - .25, z + k * .12, 10, { rz: -k * .7 });
  const n = 6 + (r() * 3 | 0), top = y + th + crown * .42;
  B.push(M.leaf(), leafBall(crown * .78, r, o), x, top, z);
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .6, d = crown * (.5 + r() * .28), rr = crown * (.42 + r() * .2); B.push(M.leaf(), leafBall(rr, r, o), x + Math.cos(a) * d, top + (r() - .45) * crown * .55, z + Math.sin(a) * d); }
}
/* a tub of flowers */
export function flowers(B, M, x, y, z, w, d, r, tones = ['#e8485f', '#f2b705', '#fff4e0', '#c95fd0']) {
  const c = new THREE.Color(), n = Math.max(5, Math.round(w * d * 26));
  for (let i = 0; i < n; i++) {
    const leaf = r() < .45, g = new THREE.IcosahedronGeometry(leaf ? .1 + r() * .07 : .055 + r() * .05, 0), col = new Float32Array(g.attributes.position.count * 3);
    if (leaf) c.setHSL(.28 + r() * .06, .45, .2 + r() * .1); else c.set(tones[(r() * tones.length) | 0]).multiplyScalar(.9);
    for (let k = 0; k < col.length; k += 3) { col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    B.push(M.flower(), g, x + (r() - .5) * w, y + (leaf ? .04 : .12) + r() * .1, z + (r() - .5) * d);
  }
}
/* A soft ground contact decal shared by trees, planters and other props. */
export function contact(B, M, x, z, rx, rz = rx, y = .025) { B.push(M.contact(), new THREE.PlaneGeometry(rx * 2, rz * 2), x, y, z, -Math.PI / 2, 0, 0); }
/* a warm pool of light on the ground */
export function pool(B, M, x, z, rx, rz = rx, color = '#ffb866', o = .5, y = .03) { B.push(M.pool(color, o), new THREE.PlaneGeometry(rx * 2, rz * 2), x, y, z, -Math.PI / 2, 0, 0); }
