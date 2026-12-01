/* Seamless procedural PBR surfaces, generated once per town and shared by its materials. */
import * as THREE from 'three';

function pattern(kind, u, v) {
  const fract = n => n - Math.floor(n), smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const grain = Math.sin(6.28318 * (u * 31 + v * 17)) * Math.sin(6.28318 * (u * 13 - v * 37));
  let height = .55, tone = .75, rough = .84;
  if (kind === 'brick' || kind === 'stone' || kind === 'cobble') {
    const rows = kind === 'brick' ? 8 : 6, cols = kind === 'brick' ? 4 : 5;
    const yy = v * rows, row = Math.floor(yy), xx = u * cols + (row % 2) * .5;
    const edge = Math.min(fract(xx), 1 - fract(xx), fract(yy), 1 - fract(yy));
    const joint = smooth(.018, .065, edge), variation = Math.sin(Math.floor(xx) * 32.1 + row * 17.7) * .06;
    height = .22 + joint * (.55 + grain * .035); tone = .38 + joint * (.36 + variation + grain * .035); rough = .94 - joint * .12;
  } else if (kind === 'wood') {
    const plank = Math.min(fract(v * 6), 1 - fract(v * 6));
    const line = smooth(.008, .035, plank), rings = Math.sin(6.28318 * (v * 44 + .9 * Math.sin(u * 6.28318 * 3)));
    height = .35 + line * .36 + rings * .035 + grain * .012; tone = .51 + line * .2 + rings * .045; rough = .74 + grain * .04;
  } else if (kind === 'roof') {
    const yy = v * 8, row = Math.floor(yy), xx = u * 5 + (row % 2) * .5;
    const edge = Math.min(fract(xx), 1 - fract(xx), fract(yy), 1 - fract(yy));
    const tile = smooth(.014, .06, edge); height = .25 + tile * .48 + grain * .025; tone = .4 + tile * .31 + grain * .03; rough = .82 + grain * .04;
  } else if (kind === 'plaster') {
    height = .5 + grain * .07; tone = .88 + grain * .035; rough = .86 + grain * .04;
  } else if (kind === 'cloth') {
    const weave = Math.sin(u * 6.28318 * 64) * Math.sin(v * 6.28318 * 64);
    height = .5 + weave * .055; tone = .92 + weave * .025; rough = .96;
  } else if (kind === 'glass') {
    height = .5 + grain * .006; tone = .96 + grain * .01; rough = .12 + grain * .015;
  }
  return [height, tone, rough];
}

export function makeSurfaces(size = 1024, anisotropy = 8) {
  const result = {};
  for (const kind of ['brick', 'stone', 'cobble', 'wood', 'roof', 'plaster', 'cloth', 'glass']) {
    const n = size * size, heights = new Float32Array(n), colors = new Uint8Array(n * 4), normals = new Uint8Array(n * 4), roughness = new Uint8Array(n * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, [h, t, r] = pattern(kind, x / size, y / size), k = i * 4;
      heights[i] = h; const c = Math.max(0, Math.min(255, Math.round(t * 255))), q = Math.max(0, Math.min(255, Math.round(r * 255)));
      colors[k] = colors[k + 1] = colors[k + 2] = c; colors[k + 3] = 255;
      roughness[k] = roughness[k + 1] = roughness[k + 2] = q; roughness[k + 3] = 255;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, dx = (heights[y * size + (x + 1) % size] - heights[y * size + (x + size - 1) % size]) * 2.2, dy = (heights[((y + 1) % size) * size + x] - heights[((y + size - 1) % size) * size + x]) * 2.2, l = Math.hypot(dx, dy, 1), k = i * 4;
      normals[k] = Math.round(127.5 * (1 - dx / l)); normals[k + 1] = Math.round(127.5 * (1 - dy / l)); normals[k + 2] = Math.round(127.5 * (1 + 1 / l)); normals[k + 3] = 255;
    }
    const texture = (data, color = false) => { const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    result[kind] = { map: texture(colors, true), normalMap: texture(normals), roughnessMap: texture(roughness) };
  }
  return result;
}
