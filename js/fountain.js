/* Two reflective water surfaces and one GPU-driven spray, shared by the plaza fountain. */
import * as THREE from 'three';
import { Batch } from './kit.js';

const WAVES = `
float waveHeight(vec2 p, float y) {
  float t = fountainTime;
  float w = 0.009 * sin(p.x * 3.8 + p.y * 2.3 - t * .55) + 0.005 * cos(p.y * 5.0 - t * .4);
  if (y > 1.0) {
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 1.5707963;
      float r = length(p - vec2(cos(a), sin(a)) * .58);
      w += 0.012 * sin(r * 29.0 - t * 4.5) * exp(-r * 2.6);
    }
  } else {
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.78539816;
      float r = length(p - vec2(cos(a), sin(a)) * 1.8);
      w += 0.012 * sin(r * 29.0 - t * 4.5) * exp(-r * 2.8);
    }
  }
  return w;
}`;

export function createFountain(x, z, lite) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const clock = { value: 0 }, scale = { value: 1 }, water = new THREE.MeshStandardMaterial({ color: '#0b262c', roughness: .06, metalness: 0, envMapIntensity: 1.3, emissive: '#000000' });
  water.onBeforeCompile = shader => {
    shader.uniforms.fountainTime = clock;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 fountainPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfountainPos = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fountainTime;\nvarying vec3 fountainPos;\n' + WAVES)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float h = waveHeight(fountainPos.xz, fountainPos.y);
        float dx = (waveHeight(fountainPos.xz + vec2(.025, 0.0), fountainPos.y) - h) / .025;
        float dz = (waveHeight(fountainPos.xz + vec2(0.0, .025), fountainPos.y) - h) / .025;
        normal = normalize(normal + mat3(viewMatrix) * vec3(-dx, 0.0, -dz) * .8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float foam = 0.0;
        if (fountainPos.y < 1.0) {
          float glow = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * .78539816;
            float r = length(fountainPos.xz - vec2(cos(a), sin(a)) * 1.8);
            foam += exp(-pow(abs(r - .09) * 24.0, 2.0)) * .035;
          }
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 1.5707963 + .78539816;
            vec2 delta = fountainPos.xz - vec2(cos(a), sin(a)) * .9;
            glow += exp(-dot(delta, delta) * 8.0);
          }
          totalEmissiveRadiance += vec3(.20, .085, .025) * glow;
        } else {
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 1.5707963;
            float r = length(fountainPos.xz - vec2(cos(a), sin(a)) * .58);
            foam += exp(-pow(abs(r - .07) * 28.0, 2.0)) * .025;
          }
        }
        totalEmissiveRadiance += vec3(.48, .64, .60) * min(foam, .09);`);
  };
  const batch = new Batch();
  batch.push(water, new THREE.CircleGeometry(2.25, 64), 0, .605, 0, -Math.PI / 2);
  batch.push(water, new THREE.CircleGeometry(.96, 48), 0, 2.245, 0, -Math.PI / 2);
  batch.build(root, { cast: false, receive: true });

  // Each point is a phase and a stream number; the vertex shader integrates its arc.
  const perStream = lite ? 32 : 64, jet = lite ? 96 : 192, splash = lite ? 48 : 96, count = 8 * perStream + jet + splash;
  const data = new Float32Array(count * 3); let n = 0;
  for (let stream = 0; stream < 8; stream++) for (let i = 0; i < perStream; i++) { data[n++] = stream; data[n++] = (i + .5) / perStream; data[n++] = 0; }
  for (let i = 0; i < jet; i++) { data[n++] = (i * 2.399963) % 6.283185; data[n++] = (i + .5) / jet; data[n++] = 1; }
  for (let i = 0; i < splash; i++) { data[n++] = (i % 8); data[n++] = (i + .5) / splash; data[n++] = 2; }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(data, 3));
  const spray = new THREE.ShaderMaterial({ uniforms: { fountainTime: clock, scale }, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    vertexShader: `uniform float fountainTime; uniform float scale; varying float opacity; varying float sparkle;
      void main() {
        float type = position.z, a, t; vec3 p;
        if (type < .5) {
          a = position.x * .78539816; t = fract(position.y + fountainTime * .85);
          float r = 1.06 + .74 * t; p = vec3(cos(a)*r, 2.24 - 1.635*t*t, sin(a)*r);
          opacity = .68; sparkle = .4 + .6 * sin(position.y * 87.0 + fountainTime * 4.0) * sin(position.y * 87.0 + fountainTime * 4.0);
        } else if (type < 1.5) {
          a = position.x; t = fract(position.y + fountainTime * .68);
          float r = .035 + .68 * t * t; p = vec3(cos(a)*r, 3.08 + 2.78*t - 3.615*t*t, sin(a)*r);
          opacity = .74; sparkle = .65;
        } else {
          a = position.x * .78539816; t = fract(position.y * 8.0 + fountainTime * 1.35);
          float r = 1.8 + .18*t; p = vec3(cos(a)*r, .61 + .26*t - .26*t*t, sin(a)*r);
          opacity = (1.0-t)*.85; sparkle = 1.0;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float diameter = type < .5 ? .03 : (type < 1.5 ? .025 : .04);
        float sizeInPixels = diameter * scale / max(-mv.z, .01);
        gl_PointSize = max(1.0, sizeInPixels);
        opacity *= clamp(sizeInPixels / 3.0, .15, 1.0);
      }`,
    fragmentShader: `varying float opacity; varying float sparkle;
      void main() { float r = length(gl_PointCoord - .5); float a = (1.0 - smoothstep(.12, .5, r)) * opacity; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.64,.83,.85), vec3(1.0,.96,.82), sparkle * .4), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, spray); points.frustumCulled = false; root.add(points);
  const center = new THREE.Vector3(x, 1.9, z), sphere = new THREE.Sphere(center, 3.2), frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  return {
    root, clock, points,
    setScale(value) { scale.value = value; },
    step(camera, dt, enabled) {
      if (!enabled || camera.position.distanceToSquared(center) > 45 * 45) return false;
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(matrix);
      if (!frustum.intersectsSphere(sphere)) return false;
      clock.value = (clock.value + dt) % 10000; return true;
    },
  };
}
