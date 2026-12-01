/* Walkable City, street edition: the camera's finish.
   The street is drawn into a floating-point picture, the brightest parts (lamps, bulbs, lit windows) are blurred into
   a soft glow and added back, the result is tone-mapped with a slight vignette, and one FXAA pass smooths the edges.
   Four small shaders, no add-on files. Phones skip all of this and draw straight to the screen. */
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BRIGHT = `uniform sampler2D tMap; uniform float threshold; varying vec2 vUv;
void main(){ vec3 c = texture2D(tMap, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(threshold, threshold + 0.9, l), 1.0); }`;
const BLUR = `uniform sampler2D tMap; uniform vec2 dir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tMap, vUv).rgb * 0.227027; vec2 o1 = dir * 1.384615, o2 = dir * 3.230769;
  c += (texture2D(tMap, vUv + o1).rgb + texture2D(tMap, vUv - o1).rgb) * 0.316216; c += (texture2D(tMap, vUv + o2).rgb + texture2D(tMap, vUv - o2).rgb) * 0.070270; gl_FragColor = vec4(c, 1.0); }`;
const MIX = `#include <tonemapping_pars_fragment>
uniform sampler2D tMap; uniform sampler2D tGlowA; uniform sampler2D tGlowB; uniform float glow; varying vec2 vUv;
void main(){ vec3 c = texture2D(tMap, vUv).rgb + (texture2D(tGlowA, vUv).rgb * 0.55 + texture2D(tGlowB, vUv).rgb * 0.9) * glow;
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.42;                                   // vignette
  c = AgXToneMapping(c); c = mix(c, c * vec3(1.03, 1.0, 0.95), 0.6);                 // a touch of warmth
  gl_FragColor = sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0)); }`;
const FXAA = `uniform sampler2D tMap; uniform vec2 px; varying vec2 vUv;
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){ vec3 m = texture2D(tMap, vUv).rgb;
  float lNW = lum(texture2D(tMap, vUv + vec2(-1.0, -1.0) * px).rgb), lNE = lum(texture2D(tMap, vUv + vec2(1.0, -1.0) * px).rgb), lSW = lum(texture2D(tMap, vUv + vec2(-1.0, 1.0) * px).rgb), lSE = lum(texture2D(tMap, vUv + vec2(1.0, 1.0) * px).rgb), lM = lum(m);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 d = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125), inv = 1.0 / (min(abs(d.x), abs(d.y)) + red);
  d = clamp(d * inv, -8.0, 8.0) * px;
  vec3 a = 0.5 * (texture2D(tMap, vUv + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(tMap, vUv + d * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(tMap, vUv + d * -0.5).rgb + texture2D(tMap, vUv + d * 0.5).rgb); float lB = lum(b);
  gl_FragColor = vec4((lB < lMin || lB > lMax) ? a : b, 1.0); }`;

export function makePost(renderer) {
  const ext = renderer.extensions; if (!(ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'))) return null;
  const hdr = (depth) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = hdr(true), half = hdr(false), a1 = hdr(false), a2 = hdr(false), b1 = hdr(false), b2 = hdr(false), out = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = mat(BRIGHT, { tMap: { value: scene.texture }, threshold: { value: .92 } });
  const blur = mat(BLUR, { tMap: { value: null }, dir: { value: new THREE.Vector2() } });
  const mixM = mat(MIX, { tMap: { value: scene.texture }, tGlowA: { value: a2.texture }, tGlowB: { value: b2.texture }, glow: { value: .5 }, toneMappingExposure: { value: 1 } });
  const fxaa = mat(FXAA, { tMap: { value: out.texture }, px: { value: new THREE.Vector2() } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, cam); };
  const size = new THREE.Vector2();
  return {
    setSize() { renderer.getDrawingBufferSize(size); const w = size.x, h = size.y; scene.setSize(w, h); out.setSize(w, h); half.setSize(w >> 1, h >> 1); a1.setSize(w >> 2, h >> 2); a2.setSize(w >> 2, h >> 2); b1.setSize(w >> 3, h >> 3); b2.setSize(w >> 3, h >> 3); fxaa.uniforms.px.value.set(1 / w, 1 / h); },
    render(sc, camera) {
      mixM.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
      renderer.setRenderTarget(scene); renderer.render(sc, camera);
      pass(bright, half);
      blur.uniforms.tMap.value = half.texture; blur.uniforms.dir.value.set(1 / a1.width, 0); pass(blur, a1); blur.uniforms.tMap.value = a1.texture; blur.uniforms.dir.value.set(0, 1 / a1.height); pass(blur, a2);
      blur.uniforms.tMap.value = a2.texture; blur.uniforms.dir.value.set(1.5 / b1.width, 0); pass(blur, b1); blur.uniforms.tMap.value = b1.texture; blur.uniforms.dir.value.set(0, 1.5 / b1.height); pass(blur, b2);
      pass(mixM, out); pass(fxaa, null);
    },
    dispose() { [scene, half, a1, a2, b1, b2, out].forEach(t => t.dispose()); [bright, blur, mixM, fxaa].forEach(m => m.dispose()); quad.geometry.dispose(); },
  };
}
