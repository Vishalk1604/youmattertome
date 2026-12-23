import * as THREE from 'three';
import { animalMaterial } from './shaders.js';
const COL = {
  cat: { white: ['#f2efe8', '#e4ddd2'], black: ['#2a2830', '#3a3742'], ragdoll: ['#efe6d8', '#8a705c'], red: ['#d98a48', '#f0c795'], tabby: ['#8a6e52', '#5d4836'], jellie: ['#8c8c90', '#efeeea'], siamese: ['#e8dcc6', '#4c3a30'] },
  dog: { woods: ['#8a5f3c', '#5b3d28'], pale: ['#dcd6cd', '#f0ece5'] }, horse: { brown: ['#7b4a2a', '#33211a'], white: ['#e8e2d8', '#b9b0a4'] },
  parrot: { red: ['#d23a2e', '#f2c230'], blue: ['#3a68d8', '#f2c230'] }, rabbit: { cream: ['#d8c29c', '#f0e6d2'], brown: ['#7d5a3e', '#a98564'], white: ['#f3f0ea', '#e3dcd2'] },
};
// [x, y, z, w, h, d, colour (0 main, 1 accent, or css)], in 1/16 blocks, facing +z
const MODEL = {
  cat: { body: [[-2, 0, -4, 4, 6, 5, 0], [-2, 4, -2, 4, 5, 4, 0], [-2, 0, 1, 1.5, 5, 1.6, 0], [0.5, 0, 1, 1.5, 5, 1.6, 0], [-1.9, 0, 2.4, 1.4, 1, 0.7, 1], [0.6, 0, 2.4, 1.4, 1, 0.7, 1]], at: [0, 9, 1], head: [[-2.5, 0, -2, 5, 4, 5, 0], [-1.5, 0.2, 3, 3, 1.8, 1, 1], [-2.2, 4, -1, 1.4, 1.6, 1, 1], [0.8, 4, -1, 1.4, 1.6, 1, 1], [-1.9, 2, 2.9, 1.1, 1.1, 0.2, '#7fc46a'], [0.8, 2, 2.9, 1.1, 1.1, 0.2, '#7fc46a'], [-1.5, 1.95, 3, 0.4, 1.2, 0.15, '#15131a'], [1.1, 1.95, 3, 0.4, 1.2, 0.15, '#15131a'], [-0.4, 1.4, 3.9, 0.8, 0.5, 0.2, '#e79a9a']], tailAt: [0, 0.6, -4], tail: [[-0.5, 0, -6, 1, 1, 6, 1]] },
  dog: { body: [[-3, 0, -5, 6, 6, 6, 0], [-3, 4, -2, 6, 7, 5, 0], [-2.6, 0, 1, 2, 7, 2, 1], [0.6, 0, 1, 2, 7, 2, 1], [-3.1, 9.4, -2.1, 6.2, 1.2, 5.2, '#c8424a']], at: [0, 10.5, 1.5], head: [[-3, 0, -2, 6, 6, 4, 0], [-1.5, 0, 2, 3, 3, 3.4, 1], [-0.7, 2.2, 5.2, 1.4, 1, 0.4, '#221c1c'], [-3, 6, -1, 2, 2, 1, 1], [1, 6, -1, 2, 2, 1, 1], [-2.2, 3, 1.9, 1, 1, 0.2, '#1b1718'], [1.2, 3, 1.9, 1, 1, 0.2, '#1b1718']], tailAt: [0, 2, -5], tail: [[-1, -1, -7, 2, 2, 7, 1]] },
  horse: { body: [[-5, 11, -11, 10, 10, 22, 0], [-4.5, 0, 6.5, 4, 11, 4, 0], [0.5, 0, 6.5, 4, 11, 4, 0], [-4.5, 0, -10.5, 4, 11, 4, 0], [0.5, 0, -10.5, 4, 11, 4, 0], [-4.6, 0, 6.4, 4.2, 2, 4.2, 1], [0.4, 0, 6.4, 4.2, 2, 4.2, 1], [-4.6, 0, -10.6, 4.2, 2, 4.2, 1], [0.4, 0, -10.6, 4.2, 2, 4.2, 1], [-5.4, 15, -5, 10.8, 6.8, 9, '#8c4a2c'], [-4, 21, -5.4, 8, 1.6, 2, '#6b3620']], at: [0, 18, 9], head: [[-2, 0, -2, 4, 13, 6, 0], [-3, 11, -2, 6, 5, 11, 0], [-1, 1, -4, 2, 16, 2.2, 1], [-2.6, 16, -1.4, 1.6, 2.6, 1, 0], [1, 16, -1.4, 1.6, 2.6, 1, 0], [-3.1, 13.2, 3, 0.2, 1.4, 1.4, '#17120f'], [2.9, 13.2, 3, 0.2, 1.4, 1.4, '#17120f']], tailAt: [0, 20, -11], tail: [[-1.5, -13, -3, 3, 14, 3, 1]] },
  parrot: { body: [[-1.5, 1.5, -1.5, 3, 6, 3, 0], [-2.4, 2, -1.5, 1, 5, 3, 1], [1.4, 2, -1.5, 1, 5, 3, 1], [-1, 0, 0, 0.6, 1.5, 0.6, '#5a4a3a'], [0.4, 0, 0, 0.6, 1.5, 0.6, '#5a4a3a']], at: [0, 7.5, 0], head: [[-1.2, 0, -1, 2.4, 3, 2.6, 0], [-0.5, 0.6, 1.6, 1, 1.4, 1, '#2a2624'], [-1.3, 1.6, 0.4, 0.2, 0.7, 0.7, '#111'], [1.1, 1.6, 0.4, 0.2, 0.7, 0.7, '#111']], tailAt: [0, 2, -1.5], tail: [[-1, -2, -1.5, 2, 4, 1, 1]] },
  rabbit: { body: [[-2, 0, -4, 4, 4.5, 6, 0], [-1.8, 0, 2, 1.2, 3, 1.2, 0], [0.6, 0, 2, 1.2, 3, 1.2, 0]], at: [0, 4, 2], head: [[-1.8, 0, -1.5, 3.6, 3.2, 3.6, 0], [-1.5, 3.2, -1, 1.1, 4, 0.8, 1], [0.4, 3.2, -1, 1.1, 4, 0.8, 1], [-1.9, 1.5, 0.8, 0.2, 0.8, 0.8, '#1a1512'], [1.7, 1.5, 0.8, 0.2, 0.8, 0.8, '#1a1512'], [-0.4, 1, 2.1, 0.8, 0.5, 0.2, '#e39aa0']], tailAt: [0, 2, -4], tail: [[-1, 0, -1.4, 2, 2, 1.6, '#fbf8f2']] },
};
function geo(boxes, cols, light) {
  const pos = [], nor = [], col = [], li = [], idx = [], c = new THREE.Color();
  for (const [x, y, z, w, h, d, k] of boxes) {
    const g = new THREE.BoxGeometry(w / 16, h / 16, d / 16).translate((x + w / 2) / 16, (y + h / 2) / 16, (z + d / 2) / 16), o = pos.length / 3; c.set(typeof k === 'number' ? cols[k] : k);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < 24; i++) { col.push(c.r, c.g, c.b); li.push(...light); } for (const i of g.index.array) idx.push(i + o); g.dispose();
  }
  const r = new THREE.BufferGeometry(), f = (a) => new THREE.Float32BufferAttribute(a, 3); r.setAttribute('position', f(pos)); r.setAttribute('normal', f(nor)); r.setAttribute('color', f(col)); r.setAttribute('light', f(li)); r.setIndex(idx); return r;
}
export function makeAnimals(list, scene) {
  const mat = animalMaterial();
  return list.map((a, i) => {
    const m = MODEL[a.t], cols = COL[a.t][a.c], l = [a.sky, a.lamp, 0], g = new THREE.Group();
    g.add(new THREE.Mesh(geo(m.body, cols, l), mat)); const head = new THREE.Mesh(geo(m.head, cols, l), mat), tail = new THREE.Mesh(geo(m.tail, cols, l), mat);
    head.position.set(...m.at.map((v) => v / 16)); tail.position.set(...m.tailAt.map((v) => v / 16)); g.add(head, tail); g.position.set(a.x, a.y, a.z); g.rotation.y = a.r; scene.add(g);
    return { ...a, g, head, tail, seed: i * 1.7, happy: 0, h: m.at[1] / 16 + 0.3 };
  });
}
export function updateAnimals(list, t, dt, eye) {
  for (const a of list) {
    const dx = eye.x - a.x, dz = eye.z - a.z, d = Math.hypot(dx, dz); a.g.visible = d < 90; if (d > 40) continue;
    let look = Math.sin(t * 0.3 + a.seed) * 0.5, nod = Math.sin(t * 0.7 + a.seed) * 0.05;
    if (d < 7) { look = Math.atan2(dx, dz) - a.r; look = Math.atan2(Math.sin(look), Math.cos(look)); if (Math.abs(look) > 1.9) look = 0; look = Math.max(-1.1, Math.min(1.1, look)); nod = -Math.max(-0.5, Math.min(0.7, Math.atan2(eye.y - a.y - a.h, d))); }
    const k = 1 - Math.exp(-dt * 4); a.head.rotation.y += (look - a.head.rotation.y) * k; a.head.rotation.x += (nod - a.head.rotation.x) * k; a.happy = Math.max(0, a.happy - dt);
    const wag = a.t === 'dog' ? (a.happy || d < 5 ? 11 : 2) : a.happy ? 5 : 1.1; a.tail.rotation.y = Math.sin(t * wag + a.seed) * (a.t === 'horse' ? 0.15 : 0.5);
    a.g.position.y = a.y + (a.happy && a.t !== 'horse' ? Math.abs(Math.sin(t * 9)) * 0.06 : 0); a.g.scale.y = 1 + Math.sin(t * 2 + a.seed) * 0.008;
  }
}
