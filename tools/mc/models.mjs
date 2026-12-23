// Reads blockstates, models and textures from the player's own installed game and turns block states into quads.
import fs from 'node:fs';
import path from 'node:path';
import { Zip, png } from './zip.mjs';

export const DIRS = ['down', 'up', 'north', 'south', 'west', 'east'], OPP = [1, 0, 3, 2, 5, 4];
export const STEP = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const strip = (s) => (s.includes(':') ? s : 'minecraft:' + s);

export class Assets {
  /** files: highest priority first */
  constructor(files, defaults = {}) { this.def = defaults; this.z = files.map((f) => new Zip(f)); this.models = new Map(); this.tex = new Map(); this.states = new Map(); this.list = []; this.baked = new Map(); }
  read(p) { for (const z of this.z) if (z.has(p)) return z.read(p); return null; }
  json(p) { const b = this.read(p); return b ? JSON.parse(b.toString('utf8').replace(/^\uFEFF/, '')) : null; }
  file(kind, id, ext) { const [ns, p] = strip(id).split(':'); return `assets/${ns}/${kind}/${p}.${ext}`; }
  model(id) {
    id = strip(id); if (this.models.has(id)) return this.models.get(id);
    const j = this.json(this.file('models', id, 'json')); if (!j) { this.models.set(id, null); return null; }
    const up = j.parent && !/builtin/.test(j.parent) ? this.model(j.parent) : null;
    const m = { textures: { ...(up?.textures ?? {}), ...(j.textures ?? {}) }, elements: j.elements ?? up?.elements ?? null, ao: j.ambientocclusion ?? up?.ao ?? true };
    this.models.set(id, m); return m;
  }
  /** texture name -> index in this.list; keeps size, pixels and animation data */
  texture(id) {
    id = strip(id); if (this.tex.has(id)) return this.tex.get(id);
    const b = this.read(this.file('textures', id, 'png')); let t;
    if (!b) t = { id, w: 16, h: 16, d: new Uint8Array(1024).fill(255).map((v, i) => (i % 4 === 1 ? 0 : v)), missing: true };
    else { const p = png(b), meta = this.json(this.file('textures', id, 'png') + '.mcmeta'); t = { id, ...p, anim: meta?.animation ?? null }; }
    if (t.anim || (t.h > t.w && t.h % t.w === 0)) { t.fh = t.anim?.height ?? t.w; t.fw = t.anim?.width ?? t.w; t.frames = Math.max(1, Math.floor(t.h / t.fh)); } else { t.fw = t.w; t.fh = t.h; t.frames = 1; }
    let lo = 255, mid = false; for (let i = 3; i < t.fw * t.fh * 4; i += 4) { const a = t.d[i]; if (a < lo) lo = a; if (a > 10 && a < 245) mid = true; } t.opaque = lo >= 250; t.blend = mid;
    t.i = this.list.length; this.list.push(t); this.tex.set(id, t.i); return t.i;
  }
  resolve(tx, r) { for (let k = 0; k < 12 && r !== undefined; k++) { if (typeof r === 'object') r = r.sprite; if (!r.startsWith('#')) return r; r = tx[r.slice(1)]; } return 'minecraft:missingno'; }
  /** quads of one model with a variant rotation */
  quads(id, rx = 0, ry = 0, lock = false) {
    const m = this.model(id); if (!m?.elements) return []; const out = [];
    for (const e of m.elements) {
      const [x0, y0, z0] = e.from, [x1, y1, z1] = e.to;
      const V = { down: [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], up: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], north: [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]], south: [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]], west: [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], east: [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]] };
      const D = { down: [x0, 16 - z1, x1, 16 - z0], up: [x0, z0, x1, z1], north: [16 - x1, 16 - y1, 16 - x0, 16 - y0], south: [x0, 16 - y1, x1, 16 - y0], west: [z0, 16 - y1, z1, 16 - y0], east: [16 - z1, 16 - y1, 16 - z0, 16 - y0] };
      let cs = [x0, x1].flatMap((X) => [y0, y1].flatMap((Y) => [z0, z1].map((Z) => [X, Y, Z]))); if (e.rotation) cs = cs.map((v) => rotate(v, e.rotation)); cs = cs.map((v) => turn(v, rx, ry)); const box = [0, 1, 2].map((k) => Math.min(...cs.map((v) => v[k]))).concat([0, 1, 2].map((k) => Math.max(...cs.map((v) => v[k]))));
      for (const [f, q] of Object.entries(e.faces ?? {})) {
        const uv = q.uv ?? D[f], k0 = (q.rotation ?? 0) / 90, tex = this.texture(this.resolve(m.textures, q.texture));
        let p = V[f].map((v) => v.slice()), t = [0, 1, 2, 3].map((i) => { const j = (i + k0) % 4; return [j === 0 || j === 1 ? uv[0] : uv[2], j === 0 || j === 3 ? uv[1] : uv[3]]; });
        if (e.rotation) p = p.map((v) => rotate(v, e.rotation));
        let dir = DIRS.indexOf(f), cull = q.cullface ? DIRS.indexOf(q.cullface === 'bottom' ? 'down' : q.cullface === 'top' ? 'up' : q.cullface) : -1;
        if (rx || ry) { p = p.map((v) => turn(v, rx, ry)); dir = turnDir(dir, rx, ry); if (cull >= 0) cull = turnDir(cull, rx, ry); }
        const n = normal(p), flat = Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) > 0.9999;
        if (!flat) { let b = 0, bd = -9; STEP.forEach((s, i) => { const d = s[0] * n[0] + s[1] * n[1] + s[2] * n[2]; if (d > bd + 1e-6) { bd = d; b = i; } }); dir = b; }
        if (lock && flat && (rx || ry)) t = p.map((v) => plane(v, dir));
        const sh = e.shade_direction_override ? DIRS.indexOf(e.shade_direction_override) : dir;
        out.push({ p, t, tex, cull, tint: q.tintindex ?? -1, dir, flat, shade: e.shade !== false, sdir: sh, emit: e.light_emission ?? 0, ao: m.ao, n, box });
      }
    }
    return out;
  }
  state(s) { // "name[a=b,...]" -> { parts: [[{ w, quads }]] , full: 6 bit mask of fully covered opaque faces, ... }
    if (this.states.has(s)) return this.states.get(s); const [n0, ps] = s.replace(/\]$/, '').split('['), id = strip(n0), props = Object.assign({}, this.def[id] ?? null); Object.assign(props, Object.fromEntries((ps ?? '').split(',').filter(Boolean).map((v) => v.split('='))));
    const j = this.json(this.file('blockstates', id, 'json')), parts = [], use = (v) => (Array.isArray(v) ? v : [v]).map((o) => ({ w: o.weight ?? 1, q: this.quads(o.model, o.x ?? 0, o.y ?? 0, o.uvlock ?? false), model: strip(o.model) }));
    if (j?.variants) { // blocks from mods have no list of defaults, so there the best partial match wins
      let best = null, bs = -1; for (const [k, v] of Object.entries(j.variants)) { let sc = 0, ok = true; if (k) for (const c of k.split(',')) { const [a, b] = c.split('='); if (props[a] === b) sc += 4; else if (props[a] !== undefined) { ok = false; break; } else if (/^(false|north|bottom|lower|straight|none|0|y|single|foot|low|1)$/.test(b)) sc += 1; } if (ok && sc > bs) { bs = sc; best = v; } }
      if (best) parts.push(use(best)); }
    else if (j?.multipart) for (const c of j.multipart) if (!c.when || when(c.when, props)) parts.push(use(c.apply));
    const r = { id, name: id.replace('minecraft:', ''), props, parts, missing: !j }; this.states.set(s, r); return r;
  }
}
const when = (w, p) => (w.OR ? w.OR.some((c) => when(c, p)) : w.AND ? w.AND.every((c) => when(c, p)) : Object.entries(w).every(([k, v]) => String(v).split('|').some((q) => (q[0] === '!' ? p[k] !== q.slice(1) : p[k] === q))));
function rotate([x, y, z], r) {
  const o = r.origin ?? [8, 8, 8]; let v = [x - o[0], y - o[1], z - o[2]]; const list = r.axis ? [[r.axis, r.angle ?? 0]] : [['x', r.x ?? 0], ['y', r.y ?? 0], ['z', r.z ?? 0]].filter((q) => q[1]);
  if (r.rescale && list.length === 1) { const [a, d] = list[0], k = 1 / Math.cos((d * Math.PI) / 180); v = v.map((c, i) => ('xyz'[i] === a ? c : c)); v._k = [a, k]; }
  for (const [a, d] of list) { const c = Math.cos((d * Math.PI) / 180), s = Math.sin((d * Math.PI) / 180), [X, Y, Z] = v, k = v._k; v = a === 'x' ? [X, Y * c - Z * s, Y * s + Z * c] : a === 'y' ? [X * c + Z * s, Y, -X * s + Z * c] : [X * c - Y * s, X * s + Y * c, Z]; if (k) v._k = k; }
  if (v._k) { const [a, k] = v._k; v = v.map((c, i) => ('xyz'[i] === a ? c : c * k)); }
  return [v[0] + o[0], v[1] + o[1], v[2] + o[2]];
}
const turn = ([x, y, z], rx, ry) => { for (let i = 0; i < rx; i += 90) [y, z] = [z, 16 - y]; for (let i = 0; i < ry; i += 90) [x, z] = [16 - z, x]; return [x, y, z]; };
const turnDir = (d, rx, ry) => { let [x, y, z] = STEP[d]; for (let i = 0; i < rx; i += 90) [y, z] = [z, -y]; for (let i = 0; i < ry; i += 90) [x, z] = [-z, x]; return STEP.findIndex((s) => s[0] === x && s[1] === y && s[2] === z); };
const plane = ([x, y, z], d) => [[x, 16 - z], [x, z], [16 - x, 16 - y], [x, 16 - y], [z, 16 - y], [16 - z, 16 - y]][d];
function normal(p) { const a = p[1].map((v, i) => v - p[0][i]), b = p[2].map((v, i) => v - p[0][i]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }

// ---- the same position-based randomness the game uses, so every turned stone and grass tuft matches
const M64 = (1n << 64n) - 1n, S64 = (v) => BigInt.asIntN(64, v), I32 = (v) => BigInt.asIntN(32, v);
export function seedAt(x, y, z) { let l = S64(I32(BigInt(x) * 3129871n)) ^ S64(BigInt(z) * 116129781n) ^ BigInt(y); l = S64(l * l * 42317861n + l * 11n); return l >> 16n; }
export function pickWeighted(list, x, y, z) {
  if (list.length === 1) return list[0]; const tot = list.reduce((a, b) => a + b.w, 0); let s = (seedAt(x, y, z) ^ 0x5deece66dn) & ((1n << 48n) - 1n);
  const next = (b) => { s = (s * 0x5deece66dn + 0xbn) & ((1n << 48n) - 1n); return Number(BigInt.asIntN(32, s >> BigInt(48 - b))); }; let r;
  if ((tot & -tot) === tot) r = Number((BigInt(tot) * BigInt(next(31))) >> 31n); else { let u, v; do { u = next(31); v = u % tot; } while (u - v + (tot - 1) > 0x7fffffff); r = v; }
  for (const q of list) { r -= q.w; if (r < 0) return q; } return list[0];
}
const OFF_XYZ = new Set('short_grass fern short_dry_grass tall_dry_grass bush nether_sprouts crimson_roots warped_roots small_dripleaf'.split(' ')), OFF_XZ = new Set('dandelion golden_dandelion torchflower poppy blue_orchid allium azure_bluet red_tulip orange_tulip white_tulip pink_tulip oxeye_daisy cornflower wither_rose lily_of_the_valley open_eyeblossom closed_eyeblossom sunflower lilac rose_bush peony tall_grass large_fern pitcher_plant hanging_roots bamboo bamboo_sapling pointed_dripstone sulfur_spike mangrove_propagule'.split(' '));
export function offsetAt(name, x, z) {
  const a = OFF_XYZ.has(name), b = OFF_XZ.has(name); if (!a && !b) return null; const l = seedAt(x, 0, z), f = name === 'pointed_dripstone' || name === 'sulfur_spike' ? 0.125 : 0.25, c = (v) => Math.max(-f, Math.min(f, v)), k = (n) => Number((l >> BigInt(n)) & 15n) / 15;
  return [c((k(0) - 0.5) * 0.5), a ? (k(4) - 1) * 0.2 : 0, c((k(8) - 0.5) * 0.5)];
}
export function openGame(home = process.env.APPDATA + '/.minecraft') {
  const p = (...a) => path.join(home, ...a), f = new URL('../../data/defaults.json', import.meta.url); return new Assets([p('resourcepacks', '§2§lBetter Lily Pads.zip'), p('resourcepacks', 'BetterGlass_2.0_By_Mridul_Bhalla_26.3.zip'), p('mods', 'deskdecor-1.0.0.jar'), p('mods', 'medievalfurnishings-26.3-0.1.40-multiloader.jar'), p('versions', 'Fabric 26.3', 'Fabric 26.3.jar')], fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {});
}
