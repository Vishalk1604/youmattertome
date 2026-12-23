import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import './style.css';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildAtlas } from './textures.js';
import { U, worldMaterial, skyMaterial, waterShader, glowMaterial, driftMaterial } from './shaders.js';
import { Player } from './player.js';
import { makeAnimals, updateAnimals } from './animals.js';
import { Sound } from './audio.js';
import { notes } from './notes.js';

const $ = (id) => document.getElementById(id), body = document.body;
body.classList.add('loading');
const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
if (touch) body.classList.add('touch');
$('how').innerHTML = touch ? 'Left thumb walks, right thumb looks around.<br>Tap the animals to pet them.' : 'Walk with W A S D or the arrow keys, look with the mouse.<br>Click the animals to pet them. Esc shows the settings.';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// ---- renderer and quality ------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
const LOOKS = [
  { name: 'Light', dpr: 0.85, shadow: 2048, mirror: 0, bloom: false, fluff: false, soft: false, oct: 2 },
  { name: 'Pretty', dpr: 1, shadow: 3072, mirror: 0.4, bloom: false, fluff: true, soft: false, oct: 3 },
  { name: 'Beautiful', dpr: 1.75, shadow: 4096, mirror: 0.6, bloom: true, fluff: true, soft: true, oct: 5 },
];
const ask = new URLSearchParams(location.search);
let look = +(ask.get('look') ?? store.get('look') ?? (touch || /Intel|SwiftShader|Mali|Adreno|Basic/i.test(gpu) ? (/SwiftShader|Basic|HD Graphics/i.test(gpu) ? 0 : 1) : 2));
if (!(look in LOOKS)) look = 1;
let chosen = store.get('look') !== null || ask.has('look');

const TIMES = {
  Sunset: { dir: [-0.80, 0.25, 0.42], sun: [2.45, 1.55, 0.92], sky: [0.40, 0.42, 0.60], bounce: [0.20, 0.17, 0.14], fog: [0.62, 0.40, 0.48], fogSun: [1.4, 0.72, 0.36], den: 0.00135, zen: [0.15, 0.23, 0.50], hor: [0.94, 0.55, 0.50], cloud: [1.15, 0.72, 0.66], lamp: 1.15, night: 0, exp: 0.92 },
  Day: { dir: [-0.48, 0.74, 0.46], sun: [3.0, 2.75, 2.3], sky: [0.58, 0.72, 0.95], bounce: [0.24, 0.24, 0.16], fog: [0.62, 0.78, 0.95], fogSun: [1.0, 0.95, 0.85], den: 0.0014, zen: [0.10, 0.30, 0.72], hor: [0.58, 0.78, 0.98], cloud: [1.25, 1.25, 1.28], lamp: 0.75, night: 0, exp: 0.8 },
  Night: { dir: [-0.52, 0.56, 0.52], sun: [0.34, 0.46, 0.78], sky: [0.085, 0.11, 0.23], bounce: [0.02, 0.03, 0.05], fog: [0.045, 0.062, 0.14], fogSun: [0.12, 0.16, 0.30], den: 0.0022, zen: [0.010, 0.016, 0.055], hor: [0.055, 0.075, 0.17], cloud: [0.10, 0.12, 0.22], lamp: 1.9, night: 1, exp: 1.15 },
};
const order = ['Sunset', 'Night', 'Day'];
let time = TIMES[ask.get('time')] ? ask.get('time') : 'Sunset';

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.08, 1000);
const parts = {}; let world, player, animals = [], composer, bloom, water, glowPts, sky, shadowScene, shadowRT, envelopes = [];
const sound = new Sound(); let sizeKey = '';

async function load() {
  const res = await fetch('./world.bin'); if (!res.ok) throw new Error('world ' + res.status);
  const total = +res.headers.get('content-length') || 4.1e6, rd = res.body.getReader(), got = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; got.push(value); n += value.length; $('bar').style.transform = `scaleX(${Math.min(0.9, (n / total) * 0.9)})`; }
  let buf = await new Blob(got).arrayBuffer(); const m = new Uint8Array(buf, 0, 2);
  if (m[0] === 0x1f && m[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl;
  return { ...head, buf, at, grid: new Uint8Array(buf, at + head.grid, head.size[0] * head.size[1] * head.size[2]) };
}
function quadIndex(n) { const a = n > 65535 ? new Uint32Array((n / 4) * 6) : new Uint16Array((n / 4) * 6); for (let i = 0, j = 0; i < n; i += 4) { a[j++] = i; a[j++] = i + 1; a[j++] = i + 2; a[j++] = i; a[j++] = i + 2; a[j++] = i + 3; } return new THREE.BufferAttribute(a, 1); }

function build() {
  const w = world; U.atlas.value = buildAtlas(w.textures, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  shadowScene = new THREE.Scene(); const L = LOOKS[look];
  parts.solid = worldMaterial({ soft: L.soft }); parts.glass = worldMaterial({ soft: L.soft, glass: true }); parts.depth = worldMaterial({ depth: true });
  parts.fluff = [];
  for (const m of w.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(w.buf, w.at + m.p, m.n * 3), 3)); g.setAttribute('auv', new THREE.BufferAttribute(new Uint8Array(w.buf, w.at + m.u, m.n * 2), 2)); g.setAttribute('adata', new THREE.BufferAttribute(new Uint8Array(w.buf, w.at + m.d, m.n * 4), 4));
    g.setIndex(quadIndex(m.n)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...m.lo), new THREE.Vector3(...m.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, m.kind === 'glass' ? parts.glass : parts.solid); mesh.matrixAutoUpdate = false; mesh.renderOrder = m.kind === 'glass' ? 3 : 0; scene.add(mesh);
    if (m.kind === 'fluff') parts.fluff.push(mesh); if (m.kind === 'plant') { mesh.userData.plant = g.boundingSphere; (parts.plants ??= []).push(mesh); }
    if (m.kind === 'solid' || m.kind === 'fluff') { const s = new THREE.Mesh(g, parts.depth); s.matrixAutoUpdate = false; s.frustumCulled = false; s.userData.fluff = m.kind === 'fluff'; shadowScene.add(s); }
  }
  // lake: merged strips of real water cells, plus the wide sea around the area
  const cells = new Int16Array(w.buf, w.at + w.water.o, w.water.n), pos = [], [W, , D] = w.size;
  const rect = (x0, z0, x1, z1) => pos.push(x0, -z1, 0, x1, -z1, 0, x1, -z0, 0, x0, -z0, 0);
  for (let i = 0; i < cells.length;) { let x = cells[i], z = cells[i + 1], e = x + 1; i += 2; while (i < cells.length && cells[i + 1] === z && cells[i] === e) { e++; i += 2; } rect(x, z, e, z + 1); }
  rect(-900, -900, W + 900, 0); rect(-900, D, W + 900, D + 900); rect(-900, 0, 0, D); rect(W, 0, W + 900, D);
  const lake = new THREE.BufferGeometry(); lake.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lake.setIndex(quadIndex(pos.length / 3)); lake.computeBoundingSphere(); parts.lake = lake;
  sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMaterial(L.oct)); sky.frustumCulled = false; sky.renderOrder = 1; scene.add(sky);
  const pts = (list, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((q) => q.slice(0, 3)), 3)); g.setAttribute('pw', new THREE.Float32BufferAttribute(list.map((q) => q[3]), 1)); const o = new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = 4; scene.add(o); return o; };
  glowPts = pts(w.glows.map((q) => [q[0], q[1], q[2], q[3] / 15]), glowMaterial());
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const flies = []; for (let i = 0; i < 420; i++) { const x = 45 + rnd() * 110, z = 70 + rnd() * 100; let y = 40; while (y > 5 && !w.grid[(y * D + (z | 0)) * W + (x | 0)]) y--; flies.push([x, y + 1.3 + rnd() * 2.4, z, rnd()]); }
  parts.flies = pts(flies, driftMaterial('firefly')); parts.petals = pts(Array.from({ length: 170 }, () => [rnd(), rnd(), rnd(), rnd()]), driftMaterial('petal'));
  animals = makeAnimals(w.animals, scene); signs(); letters();
  player = new Player(w);
}
const text = (lines, size, color, paper) => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); if (paper) { x.fillStyle = paper; x.fillRect(0, 0, 256, 160); } x.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.shadowColor = '#ffb870'; x.shadowBlur = 10; lines.forEach((l, i) => x.fillText(l, 128, 80 + (i - (lines.length - 1) / 2) * size * 0.95)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
function signs() { // the real sign from the dock
  const [ox, oy, oz] = world.origin, p = [1129 - ox + 0.5, 65 - oy + 0.31, -2071 - oz + 0.5];
  for (const [l, s] of [[['Dewdrop', 'Way  →'], 1], [['Home Sweet', 'Home ♥'], -1]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), new THREE.MeshBasicMaterial({ map: text(l, 56, '#ffe9c4'), transparent: true, toneMapped: false })); m.position.set(p[0], p[1], p[2] + s * 0.07); if (s < 0) m.rotation.y = Math.PI; m.renderOrder = 2; scene.add(m); }
}
function letters() {
  const [ox, oy, oz] = world.origin; const map = text(['♥'], 90, '#c2456b', '#fbeed8');
  envelopes = notes.map((n) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); m.position.set(n.x - ox + 0.5, n.y - oy + 1.1, n.z - oz + 0.5); scene.add(m); return { m, y: m.position.y, text: n.text }; });
}

// ---- light and quality ------------------------------------------------------------------------
function renderShadow() {
  const S = LOOKS[look].shadow; if (!shadowRT || shadowRT.width !== S) { shadowRT?.depthTexture.dispose(); shadowRT?.dispose(); const d = new THREE.DepthTexture(S, S, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; shadowRT = new THREE.WebGLRenderTarget(S, S, { depthTexture: d }); }
  const [W, H, D] = world.size, dir = U.sunDir.value, c = new THREE.Vector3(W / 2, 30, D / 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  cam.position.copy(c).addScaledVector(dir, 420); cam.lookAt(c); cam.updateMatrixWorld(); const inv = cam.matrixWorldInverse, b = new THREE.Box3(), v = new THREE.Vector3();
  for (const x of [0, W]) for (const y of [8, H]) for (const z of [0, D]) b.expandByPoint(v.set(x, y, z).applyMatrix4(inv));
  cam.left = b.min.x; cam.right = b.max.x; cam.bottom = b.min.y; cam.top = b.max.y; cam.near = Math.max(1, -b.max.z - 5); cam.far = -b.min.z + 5; cam.updateProjectionMatrix();
  U.shadowMap.value = null; for (const m of shadowScene.children) if (m.userData.fluff) m.visible = LOOKS[look].fluff;
  renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(shadowScene, cam); renderer.setRenderTarget(null);
  U.shadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.shadowMap.value = shadowRT.depthTexture; U.shadowSize.value = S;
}
function setTime(name) {
  time = name; const t = TIMES[name], c = (k, v) => U[k].value.setRGB(...v); U.sunDir.value.set(...t.dir).normalize(); c('sunCol', t.sun); c('skyCol', t.sky); c('bounce', t.bounce); c('fogCol', t.fog); c('fogSun', t.fogSun); c('zenith', t.zen); c('horizon', t.hor); c('cloudCol', t.cloud);
  U.fogDen.value = t.den; U.lampPow.value = t.lamp; U.night.value = t.night; renderer.toneMappingExposure = t.exp; sound.night = t.night; if (bloom) bloom.strength = t.night ? 0.38 : 0.16; $('bTime').textContent = name; renderShadow();
}
function setLook(i) {
  look = i; const L = LOOKS[i]; $('bLook').textContent = L.name;
  for (const m of [parts.solid, parts.glass]) { if (L.soft) m.defines.SOFT = 1; else delete m.defines.SOFT; m.needsUpdate = true; }
  sky.material.defines.OCT = L.oct; sky.material.needsUpdate = true; for (const m of parts.fluff) m.visible = L.fluff; parts.flies.visible = true;
  if (water) { scene.remove(water); water.dispose?.(); water.material.dispose(); }
  const sh = waterShader(!!L.mirror);
  if (L.mirror) { water = new Reflector(parts.lake, { shader: sh, multisample: 0, clipBias: 0.02, textureWidth: 512, textureHeight: 512 }); water.material.uniforms = { ...U, tDiffuse: water.material.uniforms.tDiffuse, color: water.material.uniforms.color, textureMatrix: water.material.uniforms.textureMatrix }; water.material.defines = { ...sh.defines }; const keep = water.onBeforeRender; water.onBeforeRender = (...a) => { const hide = [glowPts, parts.flies, parts.petals, ...parts.plants]; const was = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); const e = U.eye.value.y; keep.apply(water, a); U.eye.value.y = e; hide.forEach((o, k) => (o.visible = was[k])); }; }
  else water = new THREE.Mesh(parts.lake, new THREE.ShaderMaterial({ uniforms: { ...U, textureMatrix: { value: new THREE.Matrix4() } }, vertexShader: sh.vertexShader, fragmentShader: sh.fragmentShader }));
  water.material.transparent = true; water.material.depthWrite = false; water.rotation.x = -Math.PI / 2; water.position.y = 62.88 - world.origin[1]; water.renderOrder = 2; water.frustumCulled = false; water.updateMatrixWorld(); scene.add(water);
  composer?.dispose(); composer = bloom = null; sizeKey = '';
  if (L.bloom) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.5, 1.35); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  setTime(time); resize();
}
let scaleDpr = 1;
function resize() {
  const w = innerWidth, h = innerHeight, L = LOOKS[look], r = Math.max(0.5, Math.min(devicePixelRatio, L.dpr) * scaleDpr), k = [w, h, r, look].join(); if (k === sizeKey || !w || !h) return; sizeKey = k;
  renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 82 : 70; camera.updateProjectionMatrix();
  composer?.setPixelRatio(r); composer?.setSize(w, h); if (L.mirror) water.getRenderTarget().setSize(Math.round(w * r * L.mirror), Math.round(h * r * L.mirror));
  const s = (h * r) / (2 * Math.tan((camera.fov * Math.PI) / 360)); for (const p of [glowPts, parts.flies, parts.petals]) p.material.uniforms.scale.value = s;
}
addEventListener('resize', resize);

// ---- input ---------------------------------------------------------------------------------------
const keys = new Set(), input = { x: 0, y: 0, jump: false, run: false, down: false }, stick = { id: null, x: 0, y: 0 }; let playing = false, dragging = null, hintT = 0;
const canvas = $('view');
const hint = (t, s = 3.5) => { $('hint').textContent = t; $('hint').classList.add('on'); hintT = s; };
const lock = () => { if (touch) return; const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); };
function enter() { playing = true; body.classList.remove('title'); canvas.focus(); sound.start(); lock(); hint(touch ? 'Follow the path home' : 'Shift to run, Space to jump', 4.5); }
$('enter').onclick = enter;
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; body.classList.toggle('locked', on); if (!on) keys.clear(); else $('hint').classList.remove('on'); });
addEventListener('mousemove', (e) => { if (!playing) return; if (document.pointerLockElement === canvas || dragging === 'mouse') turn(e.movementX, e.movementY, 0.0021); });
function turn(dx, dy, k) { player.yaw -= dx * k; player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - dy * k)); }
canvas.addEventListener('mousedown', () => { if (!playing || touch) return; if (document.pointerLockElement !== canvas) { dragging = 'mouse'; lock(); } interact(); }); addEventListener('mouseup', () => { if (dragging === 'mouse') dragging = null; });
addEventListener('keydown', (e) => {
  if ($('note').open || e.ctrlKey || e.metaKey) return; if (!playing) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys.add(e.code); if (e.code === 'KeyT') nextTime(); if (e.code === 'KeyQ') nextLook(); if (e.code === 'KeyM') mute(); if (e.code === 'KeyP') photo = true; if (e.code === 'KeyE') interact();
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const drags = new Map();
canvas.addEventListener('touchstart', (e) => { if (!playing) return; e.preventDefault(); for (const t of e.changedTouches) drags.set(t.identifier, { x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now() }); }, { passive: false });
canvas.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { const d = drags.get(t.identifier); if (d) { turn(t.clientX - d.x, t.clientY - d.y, 0.0052); d.x = t.clientX; d.y = t.clientY; } } }, { passive: false });
for (const n of ['touchend', 'touchcancel']) canvas.addEventListener(n, (e) => { for (const t of e.changedTouches) { const d = drags.get(t.identifier); drags.delete(t.identifier); if (d && performance.now() - d.t < 260 && Math.hypot(d.x - d.sx, d.y - d.sy) < 12) interact((d.x / innerWidth) * 2 - 1, 1 - (d.y / innerHeight) * 2); } });
const st = $('stick'), knob = st.firstElementChild;
st.addEventListener('pointerdown', (e) => { stick.id = e.pointerId; st.setPointerCapture(e.pointerId); mv(e); }); st.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) mv(e); });
for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; });
function mv(e) { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 59) / 48, y = (e.clientY - r.top - 59) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; }
let jumpBtn = false; $('jump').addEventListener('pointerdown', () => (jumpBtn = true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(n, () => (jumpBtn = false));
const nextTime = () => { setTime(order[(order.indexOf(time) + 1) % 3]); hint(time, 1.6); }, nextLook = () => { chosen = true; scaleDpr = 1; setLook((look + 1) % 3); store.set('look', look); hint(LOOKS[look].name + ' picture', 1.6); }, mute = () => { $('bSound').textContent = sound.toggle() ? 'Sound on' : 'Sound off'; };
let photo = false; $('bTime').onclick = nextTime; $('bLook').onclick = nextLook; $('bSound').onclick = mute; $('bPhoto').onclick = () => (photo = true);

// ---- petting and letters ----------------------------------------------------------------------------
const dirV = new THREE.Vector3(), tmp = new THREE.Vector3(), ray = new THREE.Raycaster();
function aim(nx = 0, ny = 0) {
  ray.setFromCamera({ x: nx, y: ny }, camera); dirV.copy(ray.ray.direction); let best = null, bs = Infinity;
  const test = (o, x, y, z, r, reach) => { tmp.set(x, y, z).sub(camera.position); const l = tmp.dot(dirV); if (l < 0 || tmp.length() > reach) return; const off = Math.sqrt(Math.max(0, tmp.lengthSq() - l * l)); if (off < r && l < bs) { bs = l; best = o; } };
  for (const a of animals) test(a, a.x, a.y + a.h * 0.7, a.z, a.t === 'horse' ? 1.1 : 0.6, 4.2); for (const e of envelopes) test(e, e.m.position.x, e.y, e.m.position.z, 0.5, 4.2); return best;
}
const hearts = []; let heartMat;
function interact(nx, ny) {
  const a = aim(nx, ny); if (!a) return; if (a.text) { document.exitPointerLock?.(); $('note').querySelector('p').textContent = a.text; $('note').showModal(); return; }
  a.happy = 2.5; sound.pet(a.t); if (a.name) hint(a.name, 2.2);
  if (!heartMat) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#f0567c'; ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((r, j) => [...r].forEach((v, i) => +v && x.fillRect(i * 2 + 1, j * 2 + 2, 2, 2))); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; heartMat = t; }
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartMat, transparent: true, depthWrite: false })); s.position.set(a.x + (Math.random() - 0.5) * 0.8, a.y + a.h + Math.random() * 0.4, a.z + (Math.random() - 0.5) * 0.8); s.scale.setScalar(0.17); s.renderOrder = 6; scene.add(s); hearts.push({ s, t: -i * 0.12 }); }
}

// ---- loop -----------------------------------------------------------------------------------------------
const START = { x: 1121.5, y: 67, z: -2052.5, yaw: -1.5 };
let last = 0, slow = 0, seen = 0, frames = 0; const stats = (window.__ours = { fps: 0 });
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) return; step(now);
}
function step(now) {
  const raw = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.05, raw); last = now; U.time.value += dt; const t = U.time.value; resize();
  if (playing && !$('note').open) {
    const k = (...c) => (c.some((q) => keys.has(q)) ? 1 : 0); input.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick.x; input.y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + stick.y;
    input.run = !!k('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.95; input.jump = !!k('Space') || jumpBtn; input.down = !!k('ControlLeft'); player.update(dt, input); player.camera(camera, matchMedia('(prefers-reduced-motion: reduce)').matches);
    $('cross').classList.toggle('on', !!aim());
  } else if (!playing) { const a = t * 0.018; camera.position.set(66 + Math.sin(a) * 5, 47 + Math.sin(a * 1.7) * 1.2, 146 + Math.cos(a) * 3); camera.lookAt(168, 44, 96); }
  camera.updateMatrixWorld(); U.eye.value.copy(camera.position);
  for (const p of parts.plants) p.visible = p.userData.plant.center.distanceTo(camera.position) < p.userData.plant.radius + [45, 75, 130][look];
  updateAnimals(animals, t, dt, camera.position);
  for (const e of envelopes) { e.m.rotation.y = t * 0.8; e.m.position.y = e.y + Math.sin(t * 1.5) * 0.06; }
  for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i]; h.t += dt; h.s.visible = h.t > 0; h.s.position.y += dt * 0.55; h.s.material.opacity = Math.min(1, 2.2 - h.t * 1.6); if (h.t > 1.4) { scene.remove(h.s); h.s.material.dispose(); hearts.splice(i, 1); } }
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
  renderer.info.reset(); if (composer) composer.render(); else renderer.render(scene, camera);
  if (photo) { photo = false; canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'ours.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); hint('Photo saved', 1.6); }); }
  // quietly step down on slower laptops, unless a quality was picked by hand
  frames++; seen += raw; if (seen > 2.5) { stats.fps = Math.round(frames / seen); stats.draws = renderer.info.render.calls; stats.tris = renderer.info.render.triangles; slow = stats.fps < 38 ? slow + 1 : 0; if (slow >= 2) { slow = 0; if (scaleDpr > 0.75) scaleDpr -= 0.2; else if (!chosen && look > 0) { scaleDpr = 1; setLook(look - 1); } } frames = seen = 0; }
}
load().then(async (w) => {
  world = w; await document.fonts?.load('600 40px "Cormorant Garamond"').catch(() => {}); build(); setLook(look);
  const [ox, oy, oz] = w.origin; Object.assign(player.p, { x: START.x - ox, y: START.y - oy, z: START.z - oz }); player.yaw = START.yaw; while (player.hits(player.p.x, player.p.y, player.p.z)) player.p.y += 0.25;
  Object.assign(stats, { player, camera, step, setTime, setLook, world, input, keys, gpu, enter });
  last = performance.now(); step(last); $('bar').style.transform = 'scaleX(1)'; body.classList.remove('loading'); $('enter').disabled = false; $('enterText').textContent = 'Step inside'; requestAnimationFrame(frame);
}).catch((e) => { console.error(e); $('enterText').textContent = 'Something went wrong. Please refresh.'; });
