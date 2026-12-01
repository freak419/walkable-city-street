/* Walkable City, street edition: the engine.
   createTown() takes a canvas and the rows of the list and returns a small street you can walk: renderer, sky and
   light, the buildings, first-person controls for keyboard, mouse and touch, walking to a tapped building, and a
   callback when the visitor stands at a door. It knows nothing about the page around it, so the same file runs
   inside plain HTML, React or anything else that can hand it a <canvas>. */
import * as THREE from 'three';
import { makeMats, flagTex, grainTex, glowTex } from './kit.js';
import { makeShared } from './buildings.js';
import { buildStreet, constrain, HW, DEPTH, APRON } from './street.js';
import { makePost } from './post.js';
import { makeSurfaces } from './surfaces.js';

const SUN_IN_SKY = new THREE.Vector3(-30, 23.3, -380).normalize();   // where the sun sits in the six sky pictures
const SKY_TURN = .62;                                                // the sky is turned so the low sun stands ahead and to the left of the lane
const FOG = '#a08a8c';
const FONTS = [['DM Serif Display', 'dmserif', {}], ['Bebas Neue', 'bebas', {}], ['Pacifico', 'pacifico', {}], ['Manrope', 'manrope', { weight: '200 800' }]];

export async function createTown(o) {
  const canvas = o.canvas, lite = !!o.lite, reduced = !!o.reduced, base = o.base || './', V = o.version ? '?v=' + o.version : '';
  const progress = o.onProgress || (() => {}), onNear = o.onNear || (() => {}), onHover = o.onHover || (() => {}), onArrive = o.onArrive || (() => {});
  let disposed = false;
  const listeners = []; const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); listeners.push(() => t.removeEventListener(ev, fn, opt)); };

  /* ---------- renderer ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  const phone = matchMedia('(pointer: coarse)').matches, weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  let quality = weak ? (phone ? 0 : 1) : (lite || phone ? 1 : 2);
  const tiers = [{ name: 'low', pixelRatio: 1, shadows: 1024 }, { name: 'medium', pixelRatio: 1.5, shadows: 2048 }, { name: 'high', pixelRatio: 2, shadows: 4096 }];
  let dpr = Math.min(window.devicePixelRatio || 1, tiers[quality].pixelRatio);
  renderer.setPixelRatio(dpr); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(FOG); scene.fog = new THREE.FogExp2(FOG, .0046);
  const camera = new THREE.PerspectiveCamera(66, 1, .08, 900); camera.rotation.order = 'YXZ';
  let post = (quality > 0 && o.post !== false) ? makePost(renderer, quality) : null;

  on(canvas, 'webglcontextlost', e => { e.preventDefault(); if (!disposed && o.onLost) o.onLost(); });

  /* ---------- fonts for the signs, pictures for the ground and walls, the sky ---------- */
  progress(.02);
  const fontsReady = Promise.race([Promise.all(FONTS.map(([fam, file, d]) => { try { const f = new FontFace(fam, `url(${base}fonts/${file}.woff2${V})`, d); document.fonts.add(f); return f.load().catch(() => null); } catch (e) { return null; } })), new Promise(r => setTimeout(r, 4000))]);
  const manager = new THREE.LoadingManager(), loaded = new Promise(r => { manager.onLoad = r; }); manager.onProgress = (u, n, t) => progress(.05 + .75 * n / t);
  const tl = new THREE.TextureLoader(manager), aniso = Math.min(lite ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const tex = (name, srgb = true) => { const t = tl.load(`${base}tex/${name}.webp${V}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const T = { brick: tex('brick'), stonewall: tex('stonewall'), rooftile: tex('rooftile'), planks: tex('planks'), grass: tex('grass'), cobble: tex('cobble'), brickN: lite ? null : tex('brick_nor', false), cobbleN: lite ? null : tex('cobble_nor', false) };
  await Promise.all([fontsReady, loaded]);
  // A seamless equirectangular dusk gradient supplies both the sky and filtered reflections.
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 2048; skyCanvas.height = 1024;
  const sx = skyCanvas.getContext('2d'), gradient = sx.createLinearGradient(0, 0, 0, 1024);
  for (const [at, color] of [[0, '#35344e'], [.28, '#6d5a74'], [.46, '#d29b8e'], [.5, '#e8b38f'], [.56, '#a88883'], [1, '#514852']]) gradient.addColorStop(at, color);
  sx.fillStyle = gradient; sx.fillRect(0, 0, 2048, 1024);
  const sky = new THREE.CanvasTexture(skyCanvas); sky.colorSpace = THREE.SRGBColorSpace; sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky; scene.backgroundRotation.y = SKY_TURN; scene.environmentRotation.y = SKY_TURN;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 1.0; pm.dispose();
  T.flag = flagTex(); T.grain = grainTex(); T.flag.anisotropy = T.grain.anisotropy = aniso;
  T.surface = makeSurfaces(quality === 2 ? 1024 : 512, aniso);

  /* ---------- the street ---------- */
  const M = makeMats(T, lite), S = makeShared(M, lite); S.v = V;
  const st = buildStreet({ scene, M, S, T, projects: o.projects, street: o.street, lite }), sites = st.sites, hits = sites.map(s => s.hit);
  progress(.92);

  /* ---------- light ---------- */
  const sunFlat = SUN_IN_SKY.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), SKY_TURN).setY(0).normalize(), elev = .40;
  const sunDir = new THREE.Vector3(sunFlat.x * Math.cos(elev), Math.sin(elev), sunFlat.z * Math.cos(elev));
  scene.add(new THREE.HemisphereLight('#cfc8ee', '#806a58', .95));
  const mid = new THREE.Vector3(0, 0, (APRON - st.len - st.plaza.r * 2) / 2);
  const sun = new THREE.DirectionalLight('#ffb478', 2.5); sun.position.copy(mid).addScaledVector(sunDir, 140); sun.target.position.copy(mid); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#ffdcc6', .6); fill.position.set(-sunFlat.x * 60 + 20, 55, -sunFlat.z * 60); scene.add(fill);
  // One shared, non-shadow-casting light follows the occupied or approached room.
  const roomLight = new THREE.PointLight('#ffd39a', 32, 15, 2); roomLight.visible = false; scene.add(roomLight);
  sun.castShadow = true; sun.shadow.bias = -.00008; sun.shadow.normalBias = .018; sun.shadow.radius = 1.5;
  const shadowCam = sun.shadow.camera;
  shadowCam.left = shadowCam.bottom = -28; shadowCam.right = shadowCam.top = 28; shadowCam.near = .5; shadowCam.far = 160; shadowCam.updateProjectionMatrix();
  function shadowQuality() {
    const size = Math.min(tiers[quality].shadows, renderer.capabilities.maxTextureSize);
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    sun.shadow.needsUpdate = true;
  }
  shadowQuality();
  function followShadow(pos) {
    const x = Math.round(pos.x * 2) / 2, z = Math.round(pos.z * 2) / 2;
    if (sun.target.position.x === x && sun.target.position.z === z) return;
    sun.target.position.set(x, 1, z); sun.position.copy(sun.target.position).addScaledVector(sunDir, 80);
    sun.shadow.needsUpdate = true;
  }

  /* ---------- halos round every lamp and bulb: one draw call ---------- */
  const hp = new Float32Array(st.halos.length * 3), hs = new Float32Array(st.halos.length); st.halos.forEach((h, i) => { hp.set([h[0], h[1], h[2]], i * 3); hs[i] = h[3]; });
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('size', new THREE.BufferAttribute(hs, 1));
  const haloM = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex() }, scale: { value: 500 }, tint: { value: new THREE.Color('#ffb060').multiplyScalar(post ? .55 : .5) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; uniform float scale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(size * scale / -mv.z, 420.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; void main(){ gl_FragColor = vec4(tint, 1.0) * texture2D(map, gl_PointCoord).a; }' });
  const halos = new THREE.Points(hg, haloM); halos.frustumCulled = false; halos.renderOrder = 4; scene.add(halos);

  /* ---------- the visitor ---------- */
  const player = { pos: new THREE.Vector3(st.spawn.x, 0, st.spawn.z), yaw: st.spawn.yaw, pitch: 0 }, keys = {}, vel = new THREE.Vector2(), stick = { x: 0, y: 0 };
  let started = false, auto = null, face = null, near = null, hover = null, bob = 0, stuck = 0, idle = 0, look = null, updateModelDoor = null;
  const isTyping = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  on(window, 'keydown', e => { if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); keys[k] = true; if (started && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { auto = null; face = null; if (k.startsWith('arrow') && !(e.target.closest && e.target.closest('a,button,[role=dialog]'))) e.preventDefault(); } });
  on(window, 'keyup', e => { keys[e.key.toLowerCase()] = false; });
  on(window, 'blur', () => { for (const k in keys) keys[k] = false; });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(hits, false)[0]; return h ? h.object.userData.site : null; };
  on(canvas, 'pointerdown', e => { if (!started) return; look = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (err) {} canvas.classList.add('grabbing'); });
  on(canvas, 'pointermove', e => {
    if (!look || e.pointerId !== look.id) { if (started && e.pointerType === 'mouse') { const s = pick(e.clientX, e.clientY); if (s !== hover) { hover = s; canvas.style.cursor = s ? 'pointer' : ''; onHover(s); } } return; }
    const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
    if (look.moved > 6) face = null;
    const k = e.pointerType === 'touch' ? .0058 : .0042; player.yaw -= dx * k; player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - dy * k));     // drag right looks right, drag down looks down
  });
  const endLook = e => { if (!look || e.pointerId !== look.id) return; canvas.classList.remove('grabbing'); if (look.moved < 8) { const s = pick(e.clientX, e.clientY); if (s) walkTo(s); } look = null; };
  on(canvas, 'pointerup', endLook); on(canvas, 'pointercancel', endLook);

  const siteOf = q => (typeof q === 'number' ? sites[q] : typeof q === 'string' ? sites.find(s => s.slug === q) : q) || null;
  for (const s of sites) s.roomInverse = s.group.matrixWorld.clone().invert();
  const local = (s, p) => p.clone().applyMatrix4(s.roomInverse);
  const inside = (s, p) => { const v = local(s, p); return v.z < .62 && v.z > -s.d && Math.abs(v.x) < s.w / 2; };
  // Resolve a step against the room rectangle and the narrow doorway corridor.
  function constrainWalk(pos, before) {
    const room = sites.find(s => inside(s, before));
    if (room) {
      const a = local(room, before), b = local(room, pos), half = room.doorWidth / 2 - .28, dx = room.door[0];
      b.x = THREE.MathUtils.clamp(b.x, -room.w / 2 + .48, room.w / 2 - .48);
      b.z = Math.max(-room.d + .5, b.z);
      if (a.z <= -.68 && b.z > -.68 && Math.abs(b.x - dx) > half) b.z = -.68;
      if (a.z > -.68 || b.z > -.68) {
        if (a.z > -.68) b.x = THREE.MathUtils.clamp(b.x, dx - half, dx + half);
        if (Math.abs(b.x - dx) > half) b.z = Math.min(b.z, -.68);
      }
      room.group.localToWorld(b); pos.x = b.x; pos.z = b.z;
      if (local(room, pos).z >= .62) constrain(pos, st);
      return;
    }
    for (const s of sites) {
      const a = local(s, before), b = local(s, pos), half = s.doorWidth / 2 - .28;
      if (a.z >= .62 && b.z < .62 && Math.abs(b.x - s.door[0]) <= half && s.doorAngle > 1.05) {
        b.x = THREE.MathUtils.clamp(b.x, s.door[0] - half, s.door[0] + half);
        b.z = Math.max(-s.d + .5, b.z); s.group.localToWorld(b); pos.x = b.x; pos.z = b.z; return;
      }
    }
    constrain(pos, st);
  }
  function placeAt(s) { player.pos.set(s.doorW.x, 0, s.doorW.z); player.yaw = s.yaw; player.pitch = .17; vel.set(0, 0); auto = null; face = null; }
  function walkTo(q) {
    const s = siteOf(q); if (!s) return false;
    if (reduced) { placeAt(s); onArrive(s); return true; }                           // reduced motion: no camera ride, you are simply there
    const laneX = Math.max(-1.6, Math.min(1.6, player.pos.x)), path = [], room = sites.find(k => inside(k, player.pos));
    if (room) {
      const exit = room.group.localToWorld(new THREE.Vector3(room.door[0], 0, -1));
      path.push({ x: exit.x, z: exit.z }, { x: room.doorW.x, z: room.doorW.z });
    }
    const from = room ? room.doorW : player.pos;
    if (Math.abs(from.z - s.doorW.z) > 2.2 || Math.abs(from.x) > 2.4 && Math.sign(from.x) !== Math.sign(s.doorW.x)) { if (Math.abs(from.x - laneX) > .3) path.push({ x: laneX, z: from.z }); path.push({ x: laneX, z: s.doorW.z }); }
    path.push({ x: s.doorW.x, z: s.doorW.z });
    auto = { site: s, path, k: 0 }; face = null; stuck = 0; return true;
  }

  /* ---------- one step of the world ---------- */
  const lerpAngle = (a, b, t) => a + (((b - a) % 6.2832 + 9.4248) % 6.2832 - 3.1416) * t;
  function step(dt) {
    let f = 0, sd = 0, speed = 4.3;
    if (started) {
      f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + stick.y; sd = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + stick.x * .8;
      const turn = (keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0); if (turn) player.yaw += turn * 2.0 * dt;
      if (keys.shift) speed = 7;
      if ((f || sd) && auto) auto = null;
    }
    let wx = 0, wz = 0;
    if (auto) {
      const t = auto.path[auto.k], dx = t.x - player.pos.x, dz = t.z - player.pos.z, dist = Math.hypot(dx, dz), last = auto.k === auto.path.length - 1;
      if (dist < (last ? .16 : .5)) { if (last) { const s = auto.site; auto = null; face = { yaw: s.yaw, pitch: .17, t: 0 }; onArrive(s); } else auto.k++; }
      else { const sp = Math.min(4.8, Math.max(1.4, dist * 3)); wx = dx / dist * sp; wz = dz / dist * sp; if (dist > .9) player.yaw = lerpAngle(player.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 5)); player.pitch += (0 - player.pitch) * (1 - Math.exp(-dt * 3)); }
    } else {
      const m = Math.hypot(f, sd); if (m > 1) { f /= m; sd /= m; }
      const sn = Math.sin(player.yaw), cs = Math.cos(player.yaw); wx = (-sn * f + cs * sd) * speed; wz = (-cs * f - sn * sd) * speed;
    }
    const k = 1 - Math.exp(-dt * (auto ? 14 : 9)); vel.x += (wx - vel.x) * k; vel.y += (wz - vel.y) * k;
    const before = player.pos.clone(); player.pos.x += vel.x * dt; player.pos.z += vel.y * dt; constrainWalk(player.pos, before);
    const moved = before.distanceTo(player.pos), walking = moved > .004;
    if (auto) { stuck = moved < .01 ? stuck + dt : 0; if (stuck > 1.4) { const s = auto.site; placeAt(s); onArrive(s); } }
    if (face) { face.t += dt; const e = 1 - Math.exp(-dt * 5); player.yaw = lerpAngle(player.yaw, face.yaw, e); player.pitch += (face.pitch - player.pitch) * e; if (face.t > 1.4) face = null; }
    if (walking && !reduced) bob += moved * 1.75;
    // Animate doors even when the camera is still, and select the card for an occupied room or open doorway.
    let best = null, bd = Infinity, lightSite = null, animated = false;
    if (started) for (const s of sites) {
      const p = local(s, player.pos), occupied = p.z < .62 && p.z > -s.d && Math.abs(p.x) < s.w / 2;
      const distance = Math.hypot(p.x - s.door[0], p.z), opening = distance < 3.35;
      const target = opening ? 1.48 : 0, previous = s.doorAngle;
      s.doorAngle += (target - s.doorAngle) * (1 - Math.exp(-dt * 4));
      if (Math.abs(target - s.doorAngle) < .002) s.doorAngle = target;
      if (s.doorAngle !== previous) animated = true;
      for (const leaf of s.doors) { if (leaf.closed) updateModelDoor(leaf, s.doorAngle); else leaf.pivot.rotation.y = leaf.direction * s.doorAngle; }
      if (occupied || (opening && s.doorAngle > .7)) {
        const score = occupied ? -1 : distance;
        if (score < bd) { bd = score; best = s; }
      }
      if (occupied || (!lightSite && opening)) lightSite = s;
    }
    if (animated) force = Math.max(force, 2);
    roomLight.visible = !!lightSite;
    if (lightSite) roomLight.position.copy(lightSite.group.localToWorld(new THREE.Vector3(0, 2.7, -lightSite.d * .5)));
    if (best !== near) { near = best; onNear(best); }
    // camera
    if (!started && !reduced) { idle += dt; camera.position.set(st.spawn.x + Math.sin(idle * .22) * .5, 1.72, camera.aspect < 1 || canvas.clientHeight < 480 ? 2.2 : st.spawn.z + .6); /* upright and sideways phones start just past the gate, so the street's name is not on screen twice */ camera.rotation.set(.045 + Math.sin(idle * .31) * .012, Math.sin(idle * .17) * .09, 0); }
    else { camera.position.set(player.pos.x, 1.66 + (reduced ? 0 : Math.sin(bob * 3.6) * .028), player.pos.z); camera.rotation.set(player.pitch, player.yaw, 0); }
    const tc = window.__cam; if (tc) { camera.position.set(tc[0], tc[1], tc[2]); camera.rotation.set(tc[4] || 0, tc[3] || 0, 0); }      // stills: a camera placed by a test
    camera.updateMatrixWorld();
  }

  /* ---------- size, loop, quality ---------- */
  let force = 6;                                           // frames still owed a drawing (after a resize, on start)
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight; if (!w || !h) return;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 80 : 66; camera.updateProjectionMatrix(); if (post) post.setSize(); force = 4;
    haloM.uniforms.scale.value = h * dpr * .5 / Math.tan(camera.fov * Math.PI / 360);
  }
  on(window, 'resize', resize); resize();
  renderer.info.autoReset = false;
  const draw = () => { if (window.__norender) return; renderer.info.reset(); if (post) post.render(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); } };
  let last = performance.now(), slow = 0, raf = 0, seen = '';
  function frame(now) {
    if (disposed) return; raf = 0;
    const real = Math.min(.1, Math.max(.001, ((now || performance.now()) - last) / 1000)); last = now || performance.now();
    step(window.__dt || real);
    followShadow(camera.position);
    const view = camera.position.x.toFixed(4) + camera.position.y.toFixed(4) + camera.position.z.toFixed(4) + camera.rotation.x.toFixed(4) + camera.rotation.y.toFixed(4);
    const drew = view !== seen || force > 0 || window.__hold; if (drew) { draw(); seen = view; if (force > 0) force--; }                                          // nothing in the street moves by itself: a still view costs no drawing
    if (!window.__hold && !window.__dt && drew) {
      slow = real > 1 / 45 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 90 && quality > 0) {
        slow = 0; quality--; dpr = Math.min(window.devicePixelRatio || 1, tiers[quality].pixelRatio);
        shadowQuality();
        if (quality === 0 && post) { post.dispose(); post = null; }
        else if (post) post.setQuality(quality);
        resize();
      }
    }
    if (!window.__hold && !document.hidden) raf = requestAnimationFrame(frame);
  }
  on(document, 'visibilitychange', () => { force = 3; if (!document.hidden && !raf && !window.__hold) { last = performance.now(); raf = requestAnimationFrame(frame); } });
  await Promise.race([Promise.all(sites.map(s => s.picture.userData.ready)), new Promise(r => setTimeout(r, 6000))]);
  renderer.compile(scene, camera); progress(1); raf = requestAnimationFrame(frame);
  // Wait for the first generated street frame; optional models never delay the town.
  const customSites = sites.filter(s => s.project.model);
  if (customSites.length) requestAnimationFrame(() => {
    if (disposed) return;
    import('./models.js').then(({ loadModel, attachModel, disposeModel, setModelDoorAngle }) => {
      updateModelDoor = setModelDoorAngle;
      for (const s of customSites) {
        let model;
        Promise.resolve().then(() => {
          const url = new URL(s.project.model, new URL(base, document.baseURI));
          if (V && url.origin === location.origin) url.searchParams.set('v', o.version);
          return loadModel(s, url.href);
        }).then(loaded => {
          model = loaded; if (disposed) { disposeModel(model); return; }
          attachModel(s, model);
          for (let i = s.haloStart; i < s.haloStart + s.haloCount; i++) hs[i] = 0;
          hg.attributes.size.needsUpdate = true; sun.shadow.needsUpdate = true; force = Math.max(force, 3);
        }).catch(error => {
          if (model) { if (model.parent && model.parent.parent === s.group) s.group.remove(model.parent); disposeModel(model); }
          if (!disposed) console.warn(`Walkable City: could not load model for ${s.project.name}; using the generated building.`, error);
        });
      }
    }).catch(error => { if (!disposed) for (const s of customSites) console.warn(`Walkable City: could not load model for ${s.project.name}; using the generated building.`, error); });
  });

  return {
    sites, street: st, player, camera, renderer, scene, lite,
    get near() { return near; }, get started() { return started; }, get walking() { return !!auto; },
    enter(q) { started = true; auto = null; face = null; vel.set(0, 0); const s = siteOf(q); if (s) placeAt(s); else { player.pos.set(st.spawn.x, 0, st.spawn.z); player.yaw = st.spawn.yaw; player.pitch = 0; } },
    walkTo, placeAt: q => { const s = siteOf(q); if (s) placeAt(s); return !!s; },
    setStick(x, y) { stick.x = x; stick.y = y; if (x || y) { auto = null; face = null; } },
    resize, frameStep(dt = .1) { window.__hold = true; window.__dt = dt; frame(performance.now()); window.__dt = 0; },
    shot(n = 2, q = .9) { window.__hold = true; for (let i = 0; i < n; i++) frame(performance.now()); return canvas.toDataURL('image/jpeg', q); },
    stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, dpr, quality: tiers[quality].name, post: !!post }; },
    dispose() { disposed = true; cancelAnimationFrame(raf); listeners.forEach(f => f()); if (post) post.dispose(); scene.traverse(x => { if (x.geometry) x.geometry.dispose(); const m = x.material; if (m) (Array.isArray(m) ? m : [m]).forEach(k => { for (const v of Object.values(k)) if (v && v.isTexture) v.dispose(); k.dispose(); }); }); sky.dispose(); if (scene.environment) scene.environment.dispose(); renderer.dispose(); },
  };
}
