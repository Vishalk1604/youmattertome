import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import './style.css';
import { Renderer, LOOKS } from './engine/render.js';
import { ORDER } from './engine/times.js';
import { Things } from './engine/things.js';
import { Couple } from './engine/couple.js';
import { Particles } from './engine/particles.js';
import { Glow } from './engine/glow.js';
import { Player } from './player.js';
import { Jukebox } from './jukebox.js';
import { Sound } from './audio.js';
import { notes } from './notes.js';
import { PLACES, START } from './places.js';
import { opening, failed } from './opening.js';
import { upright, onTurn } from './turn.js';

const $ = (i) => document.getElementById(i), body = document.body, canvas = $('view'), stage = $('stage'), root = document.documentElement, Q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get: (k) => { try { return localStorage.getItem('ours.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ours.' + k, v); } catch { /* private window */ } } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (deg) => Math.PI - (deg * Math.PI) / 180;
if (touch) body.classList.add('touch');

// ---- picture --------------------------------------------------------------------------------------------------
const r = new Renderer(canvas), W = r.world, gpu = r.gl?.gpu ?? ''; if (!r.gl) { failed('This browser cannot show 3D. Chrome, Edge or Firefox on a computer will.'); throw new Error('no WebGL 2'); }
const weak = /SwiftShader|Basic Render|HD Graphics|UHD Graphics 6[0-2]\d|Mali-[TG]\d\d\b|Adreno \(TM\) [3-5]/i.test(gpu), strong = /NVIDIA|GeForce|RTX|GTX|Radeon (RX|PRO)|Apple M\d/i.test(gpu);
let look = clamp(+(Q.get('look') ?? store.get('look') ?? (store.get('fit') ?? (weak ? 0 : strong && !touch ? 2 : touch ? 0 : 1))) || 0, 0, 2), chosen = Q.has('look') || store.get('look') !== null, time = [Q.get('time'), store.get('time'), 'Dusk'].find((t) => ORDER.includes(t));
r.look(look); r.time$(time); $('bLook').textContent = LOOKS[look].name; $('bTime').textContent = time;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const n = +(sessionStorage.getItem('again') ?? 0); if (n > 2) return; sessionStorage.setItem('again', n + 1); store.set('look', Math.max(0, look - 1)); setTimeout(() => location.reload(), 1200); }); // a hiccup on an old laptop: come back by itself, one step lighter

// ---- world ----------------------------------------------------------------------------------------------------
const sound = new Sound(), queue = [], parts = {}, i16 = (d) => new Int16Array(d.buffer, d.byteOffset, d.byteLength >> 1); let life = null, us = null, bits = null, player = null, juke = null, all = false, mode = 'opening', letters = [], got = 0; const born = performance.now();
const local = ([x, y, z]) => [x - W.origin[0], y - W.origin[1], z - W.origin[2]];
const wk = new Worker(new URL('./engine/loader.worker.js', import.meta.url), { type: 'module' }); wk.postMessage({ url: new URL('world/world.bin', document.baseURI).href }); wk.onerror = () => failed('Something went wrong. Please load the page again.');
wk.onmessage = ({ data: m }) => {
  if (m.t === 'load') got = m.v; else if (m.t === 'head') W.head(m.head); else if (m.t === 'page') queue.push(m); else if (m.t === 'done') all = true; else if (m.t === 'error') { failed('The world could not be loaded. Please try again.'); console.error(m.message); }
  else if (m.t === 'part') { const d = m.data; switch (m.name) { case 'sections': W.sections(d); break; case 'seen': W.visible(d); break; case 'water': r.water(i16(d), W.size[0], W.size[2]); break; case 'wmap': parts.wmap = d; r.waterMap(d); break; case 'farv': parts.farv = i16(d); break; case 'farc': r.far(parts.farv, d, W.h.sea); parts.farv = null; break; case 'glow': r.see.push((r.glow = new Glow(r, new Uint16Array(d.buffer, d.byteOffset, d.byteLength >> 1)))); r.warm(); break; case 'sheet': case 'shapes3d': case 'couple': case 'vol': case 'grid': case 'flames': case 'emit': parts[m.name] = d; people(); break; default: W.tables(m.name, d); } }
};
function people() { // animals, furniture, doors, flames, petals, and her
  const p = parts; if (life || !['sheet', 'shapes3d', 'couple', 'vol', 'grid', 'flames', 'emit', 'wmap'].every((k) => p[k])) return; const h = W.h, map = { grid: p.grid, shapes: h.shapes, sounds: h.sounds, size: W.size, water: p.wmap, full: Uint8Array.from({ length: 256 }, (_, i) => (h.shapes[i]?.length === 1 && h.shapes[i][0].join() === '0,0,0,16,16,16' ? 1 : 0)) };
  life = new Things(r, h.things, p.shapes3d, p.sheet); life.volume(p.vol, h.vol); life.map = map; r.extra.push(life); life.alive.filter((e) => e.k === 'boat').slice(0, 4).forEach((b, i) => { const y = (b.r * Math.PI) / 180; r.boats.set([b.p[0], b.p[2], -Math.sin(y), Math.cos(y)], i * 4); }); // no water inside the boats
  if (h.things.couple?.length) r.extra.push((us = new Couple(r, life, h.things.couple, p.couple)));
  bits = new Particles(r, life, h.things, i16(p.flames), i16(p.emit), W.tintRGB); r.extra.push(bits); r.see.push(bits.see); bits.letters = letters = notes.map((n) => ({ p: local([n.x + 0.5, n.y + 1.1, n.z + 0.5]), text: n.text }));
  player = new Player(map); player.on = (w, a, b2) => { if (w === 'step') sound.step(a, b2); else if (w === 'splash') { sound.splash(1); const s = player.surface(player.p[0], player.p[2]); bits.burst('splash', player.p[0], s + 0.05, player.p[2]); } else if (w === 'stroke' || w === 'paddle') { sound.stroke(w === 'stroke'); if (w === 'stroke') bits.burst('breath', ...ahead(0.6)); else bits.burst('ripple', player.p[0], player.surface(player.p[0], player.p[2]), player.p[2]); } else if (w === 'land') { sound.step(player.floorKind()); bits.burst('dust', ...player.p); } else if (w === 'walk') flying(false); };
  if (us && h.things.disk) { juke = S.juke = new Jukebox({ r, life, sheet: p.sheet, info: h.things.disk, couple: us, sound, bits, label: $('float'), calm, touch }); }
  home();
  life.on = (w, e, open) => { if (w === 'door' && mode === 'walk') { const t = performance.now(); if (t - (life.creak ?? 0) > 250) { life.creak = t; sound.door(open); } } }; r.warm(); r.dirty = true; S.life = life; S.bits = bits; S.player = player; S.map = map;
}
const home = () => player.put(...local(START), turn(START[3]), (-START[4] * Math.PI) / 180);
const ahead = (d) => { const c = r.cam, k = Math.cos(c.pitch); return [c.p[0] - Math.sin(c.yaw) * k * d, c.p[1] + Math.sin(c.pitch) * d, c.p[2] - Math.cos(c.yaw) * k * d]; }, facing = () => { const a = ahead(1); return a.map((v, i) => v - r.cam.p[i]); };

// ---- hands ----------------------------------------------------------------------------------------------------
const keys = new Set(), input = { x: 0, y: 0, jump: false, run: false, down: false }, stick = { id: null, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0, far: 0, t: 0 }; let locked = false, held = false, target = null, hinted = '', hintT = 0, wantFade = 1, after = null, tapped = 0;
const say = (t, ms = 4200) => { $('hint').textContent = t; $('hint').classList.toggle('on', !!t); clearTimeout(hintT); if (t) hintT = setTimeout(() => $('hint').classList.remove('on'), ms); };
const swing = (dx, dy, k) => { if (!player) return; player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.53, 1.53); }, grab = () => { if (!touch && mode === 'walk') { const q = canvas.requestPointerLock?.(); q?.catch?.(() => {}); } };
const flying = (on) => { player.fly = on; $('bFly').textContent = on ? 'Walk' : 'Fly'; $('jump').textContent = on ? 'Up' : 'Jump'; }, toggleFly = () => { if (mode !== 'walk') return; flying(!player.fly); if (player.fly) { player.v[1] = 4; say(touch ? 'Look up or down while moving to rise or sink' : 'Space goes up, C goes down, Shift is faster', 3600); } };
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; held ||= locked; body.classList.toggle('locked', locked); if (!locked) keys.clear(); });
document.addEventListener('mousemove', (e) => { if (locked || (!held && !touch && mode === 'walk' && !e.buttons && e.target === canvas)) swing(clamp(e.movementX, -260, 260), clamp(e.movementY, -260, 260), 0.0021); }); // until the first click or key the mouse already looks around, only the edge of the window stops it
addEventListener('keydown', (e) => {
  if (mode !== 'walk' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; const c = e.code; if (/^(Arrow|Space)/.test(c)) e.preventDefault(); if (e.repeat) return; keys.add(c); if (!held && /^(Key[WASD]|Arrow)/.test(c)) grab();
  if (c === 'Space') { const t = performance.now(); if (t - tapped < 290) { toggleFly(); tapped = 0; } else tapped = t; } else if (c === 'KeyT') nextTime(); else if (c === 'KeyQ') nextLook(); else if (c === 'KeyM') mute(); else if (c === 'KeyP') photo(); else if (c === 'KeyF') toggleFly(); else if (c === 'KeyG') places(); else if (c === 'KeyE') touchIt();
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
stage.addEventListener('pointerdown', (e) => { // the whole screen, black edges included
  if (mode !== 'walk') return; menu(false); if (e.pointerType === 'mouse') { if (locked) return touchIt(); if (e.button) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.far = 0; canvas.setPointerCapture(e.pointerId); return; }
  if (e.clientX < innerWidth * 0.42 && stick.id === null) { stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; const s = $('stick'); s.style.left = e.clientX - s.offsetWidth / 2 + 'px'; s.style.top = e.clientY - s.offsetHeight / 2 + 'px'; s.style.bottom = 'auto'; } else if (drag.id === null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.far = 0; drag.t = performance.now(); }
});
stage.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) { let x = (e.clientX - stick.x0) / 46, y = (stick.y0 - e.clientY) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; stick.run = l > 1.9; $('stick').firstElementChild.style.transform = `translate(${x * 30}px,${-y * 30}px)`; } else if (e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; swing(dx, dy, touch ? 0.0055 : 0.0035); } });
const letGo = () => { stick.id = null; stick.x = stick.y = 0; stick.run = false; const s = $('stick'); s.firstElementChild.style.transform = ''; s.style.left = s.style.top = s.style.bottom = ''; }, up = (e) => { if (e.pointerId === stick.id) letGo(); if (e.pointerId === drag.id) { drag.id = null; if (drag.far < 9 && e.type === 'pointerup' && !touchIt(e) && e.pointerType === 'mouse') grab(); } }; stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
$('jump').addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add('Space'); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(k, () => keys.delete('Space'));
/** stroke the animal, or open the letter, in front of her (or under her finger) */
function touchIt(e) {
  if (!life) return false; let d = facing(); if (e) { const b = canvas.getBoundingClientRect(), t = Math.tan((r.fov * Math.PI) / 360), x = (((e.clientX - b.x) / b.width) * 2 - 1) * t * (b.width / b.height), y = (1 - ((e.clientY - b.y) / b.height) * 2) * t; if (Math.abs(y) > t || Math.abs(x) > (t * b.width) / b.height) return false; const c = r.cam, R = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)], U = [Math.sin(c.yaw) * Math.sin(c.pitch), Math.cos(c.pitch), Math.cos(c.yaw) * Math.sin(c.pitch)]; d = d.map((v, i) => v + R[i] * x + U[i] * y); const l = Math.hypot(...d); d = d.map((v) => v / l); }
  if (juke?.aim(r.cam.p, d)) { juke.use(); say(''); return true; }
  const n = letter(d); if (n) { document.exitPointerLock?.(); $('note').firstElementChild.textContent = n.text; $('note').showModal(); return true; } const a = life.reach(r.cam.p, d); if (!a) return false; a.loved = 4; a.goal = null; a.wait = 4; if (a.k === 'parrot' || a.k === 'chicken') a.flap = 1; bits.burst('hearts', a.p[0], a.p[1] + (a.d.h ?? 0.7) + 0.15, a.p[2]); sound.pet(a.k); store.set('petted', 1); return true;
}
const letter = (d) => letters.find((n) => { const v = n.p.map((q, i) => q - r.cam.p[i]), l = Math.hypot(...v); return l < 3.6 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > 0.93; });

// ---- buttons --------------------------------------------------------------------------------------------------
const fadeTo = (f) => { wantFade = 0; after = f; };
function nextTime() { time = ORDER[(ORDER.indexOf(time) + 1) % ORDER.length]; store.set('time', time); $('bTime').textContent = time; sound.click(); fadeTo(() => r.time$(time)); say(time, 1500); }
function setLook(i, by) { look = i; r.auto = 1; slow = 0; r.small = 1; r.plain = false; r.look(look); $('bLook').textContent = LOOKS[look].name; if (by) { chosen = true; capped = false; steps.length = 0; store.set('look', look); say(`${LOOKS[look].name} picture`, 1800); } }
const nextLook = () => { sound.click(); setLook((look + 1) % 3, true); }, mute = () => { const on = sound.toggle(); $('bSound').textContent = on ? 'Sound on' : 'Sound off'; store.set('sound', on ? 1 : 0); }; let shoot = false; const photo = () => { shoot = true; };
const places = () => { document.exitPointerLock?.(); $('places').showModal(); };
for (const p of PLACES) { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => { $('places').close(); go(p.at); grab(); }; $('list').append(b); }
for (const k of ['pointerdown', 'keydown', 'touchend']) addEventListener(k, function first() { if (upright()) return; removeEventListener(k, first); sound.start(); }); // browsers allow sound only after a first touch
const go = ([x, y, z, yaw, pitch]) => fadeTo(() => { flying(false); player.put(...local([x, y, z]), turn(yaw), (-pitch * Math.PI) / 180); r.reset = true; });
for (const [id, f] of [['bTime', nextTime], ['bLook', nextLook], ['bSound', mute], ['bPhoto', photo], ['bFly', () => { toggleFly(); grab(); }], ['bPlaces', places]]) $(id).onclick = (e) => { e.currentTarget.blur(); f(); };
// phones and tablets: the menu folds away into its corner, and the page can fill the whole screen
const menu = (on) => { body.classList.toggle('menu', on); $('bMenu').setAttribute('aria-expanded', body.classList.contains('menu')); }, isFull = () => document.fullscreenElement ?? document.webkitFullscreenElement; $('bMenu').onclick = () => menu();
$('bFull').onclick = async () => {
  if (isFull()) return (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
  try { await (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); } catch { return say(/iPhone|iPod/.test(navigator.userAgent) ? 'For full screen on an iPhone, tap Share, then Add to Home Screen, and open it from there' : 'This browser cannot go full screen. Chrome can.', 8000); }
  screen.orientation?.lock?.('landscape').catch(() => {}); // where the phone allows it, it now stays sideways
};
for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, () => { body.classList.toggle('full', !!isFull()); $('bFull').setAttribute('aria-label', isFull() ? 'Leave full screen' : 'Full screen'); });
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) $('bFull').remove(); // opened from the home screen it is full screen already
if (store.get('sound') === '0') { sound.on = false; $('bSound').textContent = 'Sound off'; }
// the lines at the start run while the world loads; then she stands in the house and can walk, while the last lines are still there
const left = () => { const t = performance.now() - born; return got < 1 ? (t / Math.max(got, 0.02)) * (1 - got) * 1.1 + 1800 : 1300; };
opening({ ready: () => S.ready && r.frame > 24, left, calm, begin: () => { mode = 'walk'; new1 = true; grab(); setTimeout(() => { if (new1) say(touch ? 'Left thumb walks, right thumb looks around' : 'Look around with the mouse, walk with W A S D', 16000); }, 1500); } }).then((ok) => { if (!ok) return; body.classList.remove('telling'); if (touch || Q.has('skip')) return; setTimeout(() => say('Hold Shift to run, press Space twice to fly', 5000), 2500); setTimeout(() => say('Esc shows the menu: places, time of day, photo', 5200), 9000); });
const hush = () => { if (document.hidden || upright()) sound.ctx?.suspend(); else sound.ctx?.resume(); }; document.addEventListener('visibilitychange', hush); onTurn(() => { hush(); keys.clear(); letGo(); drag.id = null; });

// ---- time passes ----------------------------------------------------------------------------------------------
const S = (window.__ours = { r, W, sound, hold: null, setTime: (t) => r.time$(t), setLook: (i) => setLook(i), go, input, keys, get mode() { return mode; }, get ready() { return r.allIn && r.ready && r.frame > 3; }, fps: 0 }); let last = 0, fr = 0, ft = 0, slow = 0, shown = false, near = 0, fov = 72, capped = false, new1 = false; const steps = [], tall = () => (canvas.clientHeight > canvas.clientWidth ? 8 : 0);
function step(dt) {
  const K = (...c) => c.some((k) => keys.has(k)); input.x = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x; input.y = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0) + stick.y; input.jump = K('Space'); input.run = K('ShiftLeft', 'ShiftRight') || !!stick.run; input.down = K('KeyC'); if (document.querySelector('dialog[open]')) input.x = input.y = 0;
  for (let k = Math.min(dt, 0.1); k > 0; k -= 1 / 60) player.update(Math.min(k, 1 / 60), input); player.camera(r.cam, calm); if (new1 && Math.hypot(player.p[0] + W.origin[0] - START[0], player.p[2] + W.origin[2] - START[2]) > 1.6) { new1 = false; say(''); } const fast = player.speed > 5.4 ? (player.fly ? 9 : 5) : 0; fov += (72 + fast - fov) * (1 - Math.exp(-dt * 5)); r.fov = fov + tall(); r.dive = player.under ? 1 : 0;
  if ((near -= dt) < 0) { near = 0.12; const d = facing(), t = juke?.aim(r.cam.p, d) ?? letter(d) ?? life.reach(r.cam.p, d), h = t && t === juke ? juke.hint : ''; if (juke && t !== juke && juke.quiet <= 0) juke.left = true; if (hinted && !h) say(''); if (t !== target || h !== hinted) { target = t; hinted = h; $('cross').classList.toggle('on', !!t); if (h) say(h, 3600); else if (t && !store.get('petted')) say(t.text ? 'Click to read' : touch ? 'Tap to pet' : 'Click to pet', 2600); }
    const [x, y, z] = player.p, top = player.surface(x, z), f = life.still.find((s) => s.k === 'fountain'); let w = f ? Math.max(0, 1 - f.dist / 18) * 0.7 : 0; for (const i of bits.near[10]) { const o = i * 4, q = bits.emit, l = Math.hypot(q[o + 1] / 16 - x, q[o + 2] / 16 - y, q[o + 3] / 16 - z); w = Math.max(w, 1 - l / 30); } let sh = 0; for (let a = 0; a < 6; a++) if (player.surface(x + Math.cos(a) * 5, z + Math.sin(a) * 5) > y - 4) sh += 1 / 6; sound.around({ fall: w * w, shore: top > 0 ? 1 : sh, night: r.T.night, dive: r.dive, high: clamp((y - 45) / 90, 0, 1) }); }
}
function pace(dt) { // if the computer struggles: fewer points first, then a lighter look, then a smaller picture, then a lake without its mirror
  fr++; ft += dt; if (ft < 1) return; const fps = (S.fps = fr / ft); fr = ft = 0; if (!shown || document.hidden || S.hold || capped) return; if (fps < 44) slow += fps < 25 ? 2 : fps < 34 ? 1.5 : 1; else if (fps > 57) slow = Math.min(0, slow) - 0.25; else slow *= 0.5;
  if (slow < -4 && (r.auto ?? 1) < 1) { slow = 0; steps.length = 0; r.auto = Math.min(1, r.auto * 1.08); } if (slow < 3) return; slow = 0;
  if (steps.length > 1 && fps < steps.at(-2).fps * 1.08) { const b = steps.at(-2); capped = true; if (b.look !== look) setLook(b.look); r.auto = b.auto; r.small = b.small; r.plain = b.plain; return; } // two steps down changed nothing: the browser itself holds the speed back (saving battery), so keep the better picture
  const a = r.auto ?? 1, now = { fps, auto: a, look, small: r.small ?? 1, plain: !!r.plain }; if (a > 0.72) r.auto = Math.max(0.7, a * 0.86); else if (look > 0 && !chosen) { setLook(look - 1); store.set('fit', look); } else if (now.small === 1) { r.small = 0.6; r.auto = 0.86; } else if (!r.plain) r.plain = true; else return; steps.push(now);
}
function loop(t) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000 || 0.016); last = t; for (let k = 0; k < 3 && queue.length; k++) { const p = queue.shift(); W.page(p.i, p.data); r.dirty = true; } if (all && !queue.length && !r.allIn && player) { r.allIn = true; r.dirty = true; if (juke) sound.loadSong(new URL('world/dance.mp3', document.baseURI)); }
  if (!shown && S.ready) shown = true; if (upright() && r.frame > 30) return; // a phone held upright: everything waits (the first pictures are still drawn, they belong to the loading)
  r.fade += clamp(wantFade - r.fade, -dt * 3.2, dt * 1.7); if (!wantFade && r.fade <= 0.001) { const f = after; after = null; wantFade = 1; r.fade = 0; f?.(); }
  if (S.hold) { const [x, y, z, yaw, pitch] = S.hold; r.cam.p = local([x, y, z]); r.cam.yaw = turn(yaw); r.cam.pitch = (-pitch * Math.PI) / 180; const i = (Math.floor(r.cam.p[2]) * W.size[0] + Math.floor(r.cam.p[0])) * 2; r.dive = r.wm && r.cam.p[1] < r.wm[i] - 0.13 ? 1 : 0; r.fade = 1; } else if (mode === 'walk') step(dt); else if (player) { player.camera(r.cam, true); r.fov = fov + tall(); }
  if (life) life.update(dt, r.cam.p); if (juke) juke.update(dt, player, mode === 'walk'); if (us) us.update(dt, r.cam.p); if (bits) bits.update(dt, r.cam.p); if (r.allIn && r.ready) r.render(dt); pace(dt);
  if (shoot) { shoot = false; canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `Ours ${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }, 'image/jpeg', 0.94); body.classList.add('flash'); setTimeout(() => body.classList.remove('flash'), 60); say('Photo saved', 1600); }
}
requestAnimationFrame(loop);
