// Turns the extracted area + castle into compact, pre-lit meshes for the website.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { block, textureList, tex } from './blocks.mjs';
import { buildCastle } from './castle.mjs';

const t0 = Date.now();
const src = JSON.parse(fs.readFileSync('data/area.json'));
const raw = fs.readFileSync('data/area.u16');
const [W, H0, D] = src.size, [OX, OY, OZ] = src.origin, H = 132;
const G = new Uint16Array(W * H * D);
G.set(new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2));
const pal = src.palette, idOf = new Map(pal.map((s, i) => [s, i]));
const at = (x, y, z) => (y * D + z) * W + x;
const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;

// ---- castle ----------------------------------------------------------------
const touched = new Map();
const get = (x, y, z) => (inside(x - OX, y - OY, z - OZ) ? pal[G[at(x - OX, y - OY, z - OZ)]] : 'air');
const set = (x, y, z, s) => {
  x -= OX; y -= OY; z -= OZ; if (!inside(x, y, z)) return;
  if (!idOf.has(s)) { idOf.set(s, pal.length); pal.push(s); }
  const i = at(x, y, z); G[i] = idOf.get(s); touched.set(i, s);
};
buildCastle({ get, set });

function writeSchematic(file) {
  const c = [...touched].filter(([, s]) => s !== 'air').map(([i, s]) => [i % W, Math.floor(i / W / D), Math.floor(i / W) % D, s]);
  const lo = [0, 1, 2].map((k) => c.reduce((m, v) => Math.min(m, v[k]), 1e9)), hi = [0, 1, 2].map((k) => c.reduce((m, v) => Math.max(m, v[k]), -1));
  const [w, h, l] = hi.map((v, k) => v - lo[k] + 1), names = new Map([['minecraft:air', 0]]), data = new Uint8Array(w * h * l);
  for (const [x, y, z, s] of c) { const n = 'minecraft:' + s; if (!names.has(n)) names.set(n, names.size); data[((y - lo[1]) * l + z - lo[2]) * w + x - lo[0]] = names.get(n); }
  if (names.size > 127) throw new Error('palette too large for single-byte varints');
  const out = []; const u8 = (v) => out.push(Buffer.from([v & 255])), i16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v & 65535); out.push(b); }, i32 = (v) => { const b = Buffer.alloc(4); b.writeInt32BE(v); out.push(b); };
  const str = (s) => { const b = Buffer.from(s); i16(b.length); out.push(b); }, tag = (t, n) => { u8(t); str(n); };
  tag(10, 'Schematic'); tag(3, 'Version'); i32(2); tag(3, 'DataVersion'); i32(5023);
  tag(2, 'Width'); i16(w); tag(2, 'Height'); i16(h); tag(2, 'Length'); i16(l); tag(11, 'Offset'); i32(3); i32(0); i32(0); i32(0);
  tag(3, 'PaletteMax'); i32(names.size); tag(10, 'Palette'); for (const [n, i] of names) { tag(3, n); i32(i); } u8(0);
  tag(7, 'BlockData'); i32(data.length); out.push(Buffer.from(data)); tag(9, 'BlockEntities'); u8(10); i32(0); u8(0);
  fs.mkdirSync('minecraft', { recursive: true }); fs.writeFileSync(file, zlib.gzipSync(Buffer.concat(out)));
  console.log('schematic', w, h, l, 'blocks', c.length, 'lowest corner at', lo[0] + OX, lo[1] + OY, lo[2] + OZ);
}
writeSchematic('minecraft/fairytale-castle.schem');

// ---- light -----------------------------------------------------------------
const info = pal.map(block);
const N = G.length, sky = new Uint8Array(N), lamp = new Uint8Array(N);
const opaque = info.map((b) => !!b.full && !b.leaf), dim = info.map((b) => (b.leaf ? 2 : b.water ? 2 : 1));
const step = [1, -1, W * D, -W * D, W, -W];
function spread(L, queue) {
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h], v = L[i]; if (v < 2) continue;
    const x = i % W, z = Math.floor(i / W) % D, y = Math.floor(i / W / D);
    for (let k = 0; k < 6; k++) {
      if ((k === 0 && x === W - 1) || (k === 1 && x === 0) || (k === 2 && y === H - 1) || (k === 3 && y === 0) || (k === 4 && z === D - 1) || (k === 5 && z === 0)) continue;
      const j = i + step[k], g = G[j]; if (opaque[g]) continue;
      const n = v - dim[g]; if (n > L[j]) { L[j] = n; queue.push(j); }
    }
  }
}
{
  const q = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    let v = 15;
    for (let y = H - 1; y >= 0 && v > 0; y--) { const i = at(x, y, z), g = G[i]; if (opaque[g]) break; if (dim[g] > 1) v = Math.max(0, v - dim[g] + (info[g].leaf ? 0 : 1)); sky[i] = v; }
  }
  for (let i = 0; i < N; i++) if (sky[i] > 1) q.push(i);
  spread(sky, q);
  const e = [];
  for (let i = 0; i < N; i++) if (info[G[i]].light) { lamp[i] = info[G[i]].light; e.push(i); }
  e.sort((a, b) => lamp[b] - lamp[a]); spread(lamp, e);
}
console.log('light', Date.now() - t0, 'ms');

// ---- meshing ----------------------------------------------------------------
const CS = 32, chunks = new Map();
const bucket = (kind, x, z) => {
  const k = kind + ':' + Math.floor(x / CS) + ':' + Math.floor(z / CS);
  if (!chunks.has(k)) chunks.set(k, { kind, p: [], u: [], d: [] });
  return chunks.get(k);
};
const AX = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
const AO = [1, 0.8, 0.62, 0.46, 0.4];
function shade(px, py, pz, dir) { // smooth light at a vertex
  const P = [px, py, pz], [a, s] = AX[dir], b = (a + 1) % 3, c = (a + 2) % 3; const C = [0, 0, 0]; C[a] = Math.floor(P[a] + s * 0.02);
  let ss = 0, ls = 0, n = 0, occ = 0;
  for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) {
    C[b] = Math.floor(P[b] + i); C[c] = Math.floor(P[c] + j);
    if (!inside(...C)) { ss += 15; n++; continue; }
    const q = at(...C), g = G[q]; if (opaque[g]) { occ++; continue; }
    if (info[g].leaf) occ += 0.5; ss += sky[q]; ls += lamp[q]; n++;
  }
  const ao = AO[Math.min(4, Math.round(occ))]; n ||= 1;
  return [Math.round((ss / n) * 17 * ao), Math.round((ls / n) * 17 * (0.5 + 0.5 * ao))];
}
function quad(b, v, uv, layer, flag, lights) {
  for (let i = 0; i < 4; i++) { b.p.push(Math.round(v[i][0] * 16), Math.round(v[i][1] * 16), Math.round(v[i][2] * 16)); b.u.push(uv[i][0], uv[i][1]); b.d.push(layer, lights[i][0], lights[i][1], flag); }
}
const near = (x, y, z) => x > 56 && x < 100 && y > 14 && y < 44 && z > 94 && z < 152; // inside the house nothing is culled
const seen = (x, y, z) => !inside(x, y, z) || sky[at(x, y, z)] > 0 || (near(x, y, z) && lamp[at(x, y, z)] > 0);
const faceTex = (t, dir) => (typeof t === 'number' ? t : dir === 2 ? t.top : dir === 3 ? t.bottom : dir < 2 ? t.x ?? t.side : t.z ?? t.side);
// corners in a consistent CCW order, plus uv per direction (v up)
function corners(dir, [x0, y0, z0, x1, y1, z1]) {
  switch (dir) {
    case 0: return [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]];
    case 1: return [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]];
    case 2: return [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]];
    case 3: return [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    case 4: return [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    default: return [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]];
  }
}
const uvs = (dir, [x0, y0, z0, x1, y1, z1]) => {
  const [a0, a1, b0, b1] = dir === 0 ? [16 - z1, 16 - z0, y0, y1] : dir === 1 ? [z0, z1, y0, y1] : dir === 2 ? [x0, x1, 16 - z1, 16 - z0] : dir === 3 ? [x0, x1, z0, z1] : dir === 4 ? [x0, x1, y0, y1] : [16 - x1, 16 - x0, y0, y1];
  return [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map((q) => q.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
};
const water = [], glows = [];
const runs = new Map(); // open strips for simple greedy merging
let quads = 0;
for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
  const g = G[at(x, y, z)], b = info[g]; if (b.air) continue;
  if (b.water || b.p?.waterlogged === 'true' || b.wet) {
    const up = y + 1 < H ? info[G[at(x, y + 1, z)]] : null;
    if (up && !(up.water || up.p?.waterlogged === 'true' || up.wet) && !(up.full && !up.leaf)) {
      if (y + OY === 62) water.push(x, z);
      else if (seen(x, y + 1, z)) quad(bucket('glass', x, z), corners(2, [x, y, z, x + 1, y + 0.88, z + 1]), uvs(2, [0, 0, 0, 16, 16, 16]), tex('water', [60, 110, 150]), 2, [0, 1, 2, 3].map(() => [sky[at(x, y + 1, z)] * 17, lamp[at(x, y + 1, z)] * 17]));
    }
    if (b.water) continue;
  }
  if (b.light >= 9 && b.id !== 'lava' && (seen(x, y, z) || (b.full && step.some((s, k) => { const q = [x + (k === 0) - (k === 1), y + (k === 2) - (k === 3), z + (k === 4) - (k === 5)]; return seen(...q); })))) glows.push([x + 0.5, y + (b.id === 'lantern' ? 0.3 : 0.55), z + 0.5, b.light]);
  const kind = b.glass ? 'glass' : 'solid', L = [sky[at(x, y, z)] * 17, lamp[at(x, y, z)] * 17];
  let exposed = false;
  for (const box of b.boxes) for (let dir = 0; dir < 6; dir++) {
    const [ax, s] = AX[dir], edge = s > 0 ? box[ax + 3] >= 16 : box[ax] <= 0; const n = [x, y, z]; n[ax] += s;
    if (edge) {
      if (n[1] < 0 || n[0] < 0 || n[2] < 0 || n[0] >= W || n[2] >= D) continue;
      const o = inside(...n) ? info[G[at(...n)]] : null;
      if (o && o.full && (!o.leaf || b.leaf)) continue;
      if (o && b.clear && o.group === b.group) continue;
      if (!seen(...n)) continue;
    } else if (!b.full && !seen(x, y, z)) continue;
    exposed = true;
    const layer = faceTex(box[6], dir), abs = [x + box[0] / 16, y + box[1] / 16, z + box[2] / 16, x + box[3] / 16, y + box[4] / 16, z + box[5] / 16];
    const c = corners(dir, abs), li = b.glow ? c.map(() => [L[0], 255]) : c.map((v) => shade(...v, dir));
    const flag = dir | (b.glow && !b.leaf ? 16 : 0), bk = bucket(kind, x, z);
    if (b.full && !b.glass) { // merge along x (or z for x-faces) while the light is flat
      const flat = li[0][0] === li[1][0] && li[3][0] === li[2][0] && li[0][1] === li[1][1] && li[3][1] === li[2][1];
      const along = dir < 2 ? 2 : 0, pos = along ? z : x, key = dir + '|' + (along ? x : z) + '|' + y, r = runs.get(key);
      if (flat && r && r.end === pos && r.len < 15 && r.layer === layer && r.b === bk && r.sig === li.join()) {
        const inc = dir === 0 || dir === 5 ? [0, 3] : [1, 2];
        for (const i of inc) bk.p[r.at * 3 + i * 3 + along] += 16;
        for (const i of [1, 2]) bk.u[(r.at + i) * 2] += 16;
        r.end++; r.len++; continue;
      }
      runs.set(key, flat ? { end: pos + 1, len: 1, layer, b: bk, sig: li.join(), at: bk.p.length / 3 } : null);
    }
    quad(bk, c, uvs(dir, box), layer, flag, li); quads++;
  }
  if (b.leaf && exposed) { // fluffy crossed cards around the outside of trees
    const h = Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791, 2654435761) >>> 0, j = ((h & 7) - 3.5) / 22, e = 0.32, li = [0, 1, 2, 3].map(() => shade(x + 0.5, y + 1, z + 0.5, 2));
    let best = li[0]; for (let k = 0; k < 6; k++) { const q = [x + (k === 0) - (k === 1), y + (k === 2) - (k === 3), z + (k === 4) - (k === 5)]; if (inside(...q)) { const i = at(...q); if (sky[i] * 15 > best[0]) best = [sky[i] * 15, Math.max(best[1], lamp[i] * 15)]; } }
    const uv = [[0, 0], [16, 0], [16, 16], [0, 16]], f = bucket('fluff', x, z), l4 = [best.map((v) => Math.round(v * 0.72)), best.map((v) => Math.round(v * 0.72)), best, best];
    quad(f, [[x - e, y - e, z - e + j], [x + 1 + e, y - e, z + 1 + e + j], [x + 1 + e, y + 1 + e, z + 1 + e - j], [x - e, y + 1 + e, z - e - j]], uv, b.fluff, 6 | 8, l4);
    quad(f, [[x - e, y - e, z + 1 + e - j], [x + 1 + e, y - e, z - e - j], [x + 1 + e, y + 1 + e, z - e + j], [x - e, y + 1 + e, z + 1 + e + j]], uv, b.fluff, 6 | 8, l4);
  }
  if (!seen(x, y, z)) continue;
  if (b.cross !== undefined) {
    const o = (b.lift ?? 0) / 16, uv = [[0, 0], [16, 0], [16, 16], [0, 16]], li = [L, L, L, L], fl = 6 | (b.glow ? 16 : 0) | 32, k = bucket('plant', x, z), a = 0.1, y0 = y + o, y1 = y + o + 0.95;
    quad(k, [[x + a, y0, z + a], [x + 1 - a, y0, z + 1 - a], [x + 1 - a, y1, z + 1 - a], [x + a, y1, z + a]], uv, b.cross, fl, li);
    quad(k, [[x + a, y0, z + 1 - a], [x + 1 - a, y0, z + a], [x + 1 - a, y1, z + a], [x + a, y1, z + 1 - a]], uv, b.cross, fl, li);
  }
  if (b.flat) quad(bucket('plant', x, z), corners(2, [x, y, z, x + 1, y + b.flat[0] / 16, z + 1]), uvs(2, [0, 0, 0, 16, 16, 16]), b.flat[1], 2, [L, L, L, L]);
}

// ---- far terrain --------------------------------------------------------------
{
  const { box: [fx0, fz0, fx1, fz1], step: S, w, cells } = src.far, FH = (fz1 - fz0) / S;
  const color = { grass_block: ['grass', [112, 156, 72]], leaves: ['leaves', [70, 108, 58]], sand: ['stone', [221, 208, 163]], snow_block: ['smooth', [240, 246, 250]], snow: ['smooth', [240, 246, 250]], powder_snow: ['smooth', [240, 246, 250]] };
  const cell = (i, j) => (i < 0 || j < 0 || i >= w || j >= FH ? null : cells[j * w + i]);
  const inArea = (i, j) => { const x = fx0 + i * S - OX, z = fz0 + j * S - OZ; return x >= 0 && z >= 0 && x < W && z < D; };
  const ok = (c) => c && c[1] !== 'void' && c[1] !== 'water' && c[1] !== 'ice';
  for (let j = 0; j < FH; j++) for (let i = 0; i < w; i++) {
    const c = cell(i, j); if (!ok(c) || inArea(i, j)) continue;
    const x = fx0 + i * S - OX, z = fz0 + j * S - OZ, y = c[0] + 1 - OY, [k, col] = color[c[1]] ?? ['stone', [130, 130, 130]];
    const f = bucketFar(x, z), layer = tex(k, col), full = [0, 1, 2, 3].map(() => [235, 0]);
    quad(f, corners(2, [x, y, z, x + S, y, z + S]), [[0, 0], [S * 16, 0], [S * 16, S * 16], [0, S * 16]].map((q) => q.map((v) => Math.min(v, 255))), layer, 2, full);
    for (const [dir, di, dj] of [[0, 1, 0], [1, -1, 0], [4, 0, 1], [5, 0, -1]]) {
      const o = cell(i + di, j + dj), ny = inArea(i + di, j + dj) ? y - 12 : ok(o) ? o[0] + 1 - OY : 12; if (ny >= y) continue;
      const side = c[1] === 'grass_block' ? tex('stone', [122, 104, 76]) : layer, hh = Math.min(255, (y - ny) * 16);
      quad(f, corners(dir, [x, ny, z, x + S, y, z + S]), [[0, 0], [S * 16, 0], [S * 16, hh], [0, hh]].map((q) => q.map((v) => Math.min(v, 255))), side, dir, [[150, 0], [150, 0], [220, 0], [220, 0]]);
    }
  }
}
function bucketFar(x, z) {
  const k = 'far:' + Math.floor(x / 300) + ':' + Math.floor(z / 300); if (!chunks.has(k)) chunks.set(k, { kind: 'far', p: [], u: [], d: [] }); return chunks.get(k);
}

// ---- collision ------------------------------------------------------------------
const shapes = [[]], shapeOf = new Map([['[]', 0]]);
const shapeId = info.map((b) => {
  if (b.ladder) return 254; if (b.water || b.wet) return 255;
  let s = b.collide ?? (b.pass ? [] : b.boxes.map((q) => q.slice(0, 6)));
  if (b.tall) s = s.map((q) => { q = q.slice(); q[4] = 22; return q; });
  const k = JSON.stringify(s); if (!shapeOf.has(k)) { shapeOf.set(k, shapes.length); shapes.push(s); } return shapeOf.get(k);
});
if (shapes.length > 250) throw new Error('too many shapes');
const solidGrid = Buffer.alloc(N); for (let i = 0; i < N; i++) solidGrid[i] = shapeId[G[i]];

// ---- animals ----------------------------------------------------------------------
const animals = JSON.parse(fs.readFileSync('data/animals.json')).map((a) => {
  const x = a.x - OX, y = a.y - OY, z = a.z - OZ, i = at(Math.floor(x), Math.floor(y + 0.3), Math.floor(z));
  return { ...a, x, y, z, sky: sky[i] / 15, lamp: lamp[i] / 15 };
});

// ---- pack ---------------------------------------------------------------------------
if (textureList.length > 255) throw new Error('too many textures');
const parts = []; let off = 0; const add = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const o = off; parts.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } return o; };
const meshes = [...chunks.values()].filter((c) => c.p.length).map((c) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < c.p.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], c.p[i]); hi[k] = Math.max(hi[k], c.p[i]); }
  if (Math.max(...hi) > 32767 || Math.min(...lo) < -32768) throw new Error('position overflow');
  return { kind: c.kind, n: c.p.length / 3, p: add(Int16Array.from(c.p)), u: add(Uint8Array.from(c.u)), d: add(Uint8Array.from(c.d)), lo: lo.map((v) => v / 16), hi: hi.map((v) => v / 16) };
});
const waterOff = add(Int16Array.from(water)), gridOff = add(solidGrid);
const head = Buffer.from(JSON.stringify({ size: [W, H, D], origin: [OX, OY, OZ], textures: textureList, meshes, water: { o: waterOff, n: water.length }, grid: gridOff, shapes, glows, animals }));
const len = Buffer.alloc(4); len.writeUInt32LE(head.length); const headPad = Buffer.alloc((4 - (head.length % 4)) % 4, 32); len.writeUInt32LE(head.length + headPad.length);
fs.mkdirSync('public', { recursive: true });
const packed = zlib.gzipSync(Buffer.concat([len, head, headPad, ...parts]), { level: 9 });
fs.writeFileSync('public/world.bin', packed);
const by = {}; for (const m of meshes) by[m.kind] = (by[m.kind] ?? 0) + m.n / 4;
console.log('quads', by, 'chunks', meshes.length, 'textures', textureList.length, 'shapes', shapes.length, 'glows', glows.length, 'water', water.length / 2);
console.log('world.bin', (packed.length / 1e6).toFixed(2), 'MB,', Date.now() - t0, 'ms');
