// Runs inside the page, started by visible.mjs: finds out which 16-block sections of the world can be seen from where.
import { Program, target, texture, fmt, bind, mul, perspective, rotationView } from '/src/engine/gl.js';
import * as G from '/src/engine/shaders.js';
import { R } from '/src/engine/world.js';

const { r, W, map } = window.__ours, gl = r.gl, N = 512, ROWS = 64, f = fmt(gl), [SX, SY, SZ] = W.h.sec, ALL = SX * SY * SZ, [w, h, d] = W.size, TOP = 72; r.render = () => {};
const head = G.depthV.split('uniform mat4 uShM;')[0];
const pId = new Program(gl, 'id', head + `out vec3 vP;out vec2 vUV;flat out int vLay;flat out vec3 vN;
void main(){vec3 p=cornerPos();int face=int((a.y>>15u)&7u);vec2 uv=vec2(float(a.z&2047u),float((a.z>>11u)&2047u))/1024.;if(((a.y>>29u)&1u)==1u)uv=face==0?vec2(p.x,-p.z):face==1?p.xz:face==2?-p.xy:face==3?vec2(p.x,-p.y):face==4?vec2(p.z,-p.y):-p.zy;vP=p;vUV=uv;vLay=int(a.z>>22u);vN=face>5?vec3(0.):NRM[face];gl_Position=uVP*vec4(p-uCam,1.);}`,
`uniform highp sampler2DArray uTex;uniform vec3 uSec;uniform float uCut;in vec3 vP;in vec2 vUV;flat in int vLay;flat in vec3 vN;out vec4 o;
void main(){if(textureLod(uTex,vec3(vUV,float(vLay)),0.).a<uCut)discard;vec3 s=clamp(floor((vP-vN*.03)/16.),vec3(0.),uSec-1.);float i=(s.y*uSec.z+s.z)*uSec.x+s.x;o=vec4(mod(i,256.)/255.,floor(i/256.)/255.,1.,1.);}`);
const pSpread = new Program(gl, 'spread', `uniform sampler2D uId;uniform float uN,uRow,uAll,uRows;void main(){int n=int(uN);vec4 c=texelFetch(uId,ivec2(gl_VertexID%n,gl_VertexID/n),0);float i=floor(c.r*255.+.5)+floor(c.g*255.+.5)*256.;gl_PointSize=1.;gl_Position=c.b<.5?vec4(9.,9.,9.,1.):vec4((i+.5)/uAll*2.-1.,(uRow+.5)/uRows*2.-1.,0.,1.);}`, 'out vec4 o;void main(){o=vec4(1.);}');
const idT = target(gl, [texture(gl, { w: N, h: N, fmt: f.rgba, filter: 'nearest' })], texture(gl, { w: N, h: N, fmt: f.depth, filter: 'nearest' })), out = target(gl, [texture(gl, { w: ALL, h: ROWS, fmt: f.rgba, filter: 'nearest' })]), vao = gl.createVertexArray(), px = new Uint8Array(ALL * ROWS * 4), pr = perspective(Math.PI / 2, 1, 0.05, 900), T = Math.PI / 2, views = [[0, 0], [T, 0], [2 * T, 0], [3 * T, 0], [0, T - 1e-4], [0, -T + 1e-4]].map(([y, p]) => mul(pr, rotationView(y, p, 0)));
const spread = (row) => { bind(gl, out); gl.disable(gl.DEPTH_TEST); pSpread.use({ uId: idT.tex, uN: N, uRow: row, uAll: ALL, uRows: ROWS }); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, N * N); };
const ids = W.secs.map((s) => s.id), bytes = Math.ceil(ids.length / 8);

/** one row of bits (one per section, in the order of the file) for every point */
export function from(points) {
  bind(gl, out); for (const k of ['BLEND', 'SCISSOR_TEST', 'CULL_FACE']) gl.disable(gl[k]); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT); W.see = null;
  points.forEach((c, row) => { for (const VP of views) {
    const pl = [0, 1, 2, 3, 4, 5].map((i) => { const k = i >> 1, s = i & 1 ? -1 : 1, a = [0, 1, 2, 3].map((q) => VP[q * 4 + 3] + s * VP[q * 4 + k]), l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l, a[3] / l - (a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / l]; }); W.cull(pl, c, { max: 900, inner: 0, plants: 900, small: 900 });
    bind(gl, idT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pId.use({ uVP: VP, uCam: c, uSec: [SX, SY, SZ], uCut: 0.42, uTex: W.tex }); W.draw(R.solid); pId.set({ uTex: W.texClamp }); W.draw(R.leaves); spread(row); // what blocks the view
    bind(gl, idT); gl.enable(gl.DEPTH_TEST); pId.use({ uCut: 0.02 }); for (const g of [R.plants, R.small, R.smallTwo, R.glass]) W.draw(g); spread(row); } }); // and what doesn't: flowers, glass, small things
  gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.readPixels(0, 0, ALL, points.length, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return points.map((_, row) => { const b = new Uint8Array(bytes), at = row * ALL * 4; ids.forEach((id, i) => { if (px[at + id * 4]) b[i >> 3] |= 1 << (i & 7); }); return b; });
}

// ---- where can an eye be? everything connected to the open sky through anything that is not a whole block
const full = map.full, grid = map.grid, WD = w * d, open = new Uint8Array(w * h * d);
export function flood() {
  for (let i = WD * (h - 1); i < WD * h; i++) if (!full[grid[i]]) open[i] = 1; let n = 1, rounds = 0;
  const go = (i, j) => { if (open[j] && !open[i] && !full[grid[i]]) { open[i] = 1; n++; } };
  while (n && rounds++ < 24) { n = 0; for (let y = h - 2; y >= 0; y--) for (let z = 0; z < d; z++) { const o = (y * d + z) * w; for (let x = 0; x < w; x++) { go(o + x, o + x + WD); if (x) go(o + x, o + x - 1); if (z) go(o + x, o + x - w); } for (let x = w - 2; x >= 0; x--) go(o + x, o + x + 1); } for (let y = 1; y < h; y++) for (let z = d - 1; z >= 0; z--) { const o = (y * d + z) * w; for (let x = 0; x < w; x++) { go(o + x, o + x - WD); if (z < d - 1) go(o + x, o + x + w); } } }
  return rounds;
}
export const isOpen = (x, y, z) => open[(Math.floor(y) * d + Math.floor(z)) * w + Math.floor(x)] === 1;
const clear = (a, b) => { // can one point see the other through open voxels?
  const l = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 3)); for (let i = 1; i < l; i++) { const k = i / l, x = Math.floor(a[0] + (b[0] - a[0]) * k), y = Math.floor(a[1] + (b[1] - a[1]) * k), z = Math.floor(a[2] + (b[2] - a[2]) * k); if (full[grid[(y * d + z) * w + x]]) return false; } return true; };

/** cells of 8 blocks, each with points that between them can see all of its open space. Higher up nearly everything is in view, so there the table would not help */
export function plan() {
  const box = [40, 39, 458, 292], points = [], at = new Map(), cells = [], add = (v) => { let k = at.get(v); if (k === undefined) { at.set(v, (k = points.length)); points.push([(v % w) + 0.5, Math.floor(v / WD) + 0.5, (Math.floor(v / w) % d) + 0.5]); } return k; };
  const s = 8; for (let y = 0; y < TOP; y += s) for (let z = 0; z < d; z += s) for (let x = 0; x < w; x += s) {
    if (x + s <= box[0] || z + s <= box[1] || x >= box[2] || z >= box[3]) continue; const st = s / 4, fr = []; for (let b = 0; b < s; b += st) for (let c = 0; c < s; c += st) for (let a = 0; a < s; a += st) { let v = -1; for (let q = 0; q < st * st * st && v < 0; q++) { const X = x + a + (q % st), Y = y + b + (Math.floor(q / st) % st), Z = z + c + Math.floor(q / st / st); if (Y < h && X < w && Z < d && open[(Y * d + Z) * w + X]) v = (Y * d + Z) * w + X; } if (v >= 0) fr.push(v); }
    if (!fr.length) continue; const pos = (v) => [(v % w) + 0.5, Math.floor(v / WD) + 0.5, (Math.floor(v / w) % d) + 0.5], L = new Set();
    for (let k = 0; k < 8; k++) { const X = Math.min(w - 1, x + (k & 1 ? s : 0)), Y = Math.min(h - 1, y + (k & 2 ? s : 0)), Z = Math.min(d - 1, z + (k & 4 ? s : 0)), v = (Y * d + Z) * w + X; if (open[v]) { L.add(add(v)); continue; } let best = -1, bd = 1e9; for (const u of fr) { const p = pos(u), q = (p[0] - X) ** 2 + (p[1] - Y) ** 2 + (p[2] - Z) ** 2; if (q < bd) { bd = q; best = u; } } L.add(add(best)); }
    { let best = -1, bd = 1e9; for (const u of fr) { const p = pos(u), q = (p[0] - x - s / 2) ** 2 + (p[1] - y - s / 2) ** 2 + (p[2] - z - s / 2) ** 2; if (q < bd) { bd = q; best = u; } } L.add(add(best)); }
    for (const u of fr) { const p = pos(u); let ok = false; for (const q of L) if (clear(points[q], p)) { ok = true; break; } if (!ok) L.add(add(u)); }
    for (let k = 0; k < 6; k++) { let best = -1, bd = 1; for (const u of fr) { const p = pos(u); let q = 1e9; for (const m of L) q = Math.min(q, (points[m][0] - p[0]) ** 2 + (points[m][1] - p[1]) ** 2 + (points[m][2] - p[2]) ** 2); if (q > bd) { bd = q; best = u; } } if (best < 0) break; L.add(add(best)); } cells.push({ x, y, z, l: [...L] }); }
  return { cells, points };
}
let P, rows = []; export const begin = () => { const t = performance.now(), n = flood(); P = plan(); return { rounds: n, cells: P.cells.length, points: P.points.length, extra: P.cells.reduce((a, c) => a + Math.max(0, c.l.length - 9), 0), sections: ids.length, ms: Math.round(performance.now() - t) }; };
export function work(ms) { const t = performance.now(); while (rows.length < P.points.length && performance.now() - t < ms) rows.push(...from(P.points.slice(rows.length, rows.length + ROWS))); return rows.length; }
/** the finished table: for every cell its row, neighbouring rows stored as differences so they pack well */
export function finish() {
  const n = P.cells.length, own = new Uint8Array(n * bytes), at = new Map(); let seen = 0; P.cells.forEach((c, i) => { at.set([c.x, c.y, c.z].join(), i); for (const q of c.l) { const b = rows[q]; for (let k = 0; k < bytes; k++) own[i * bytes + k] |= b[k]; } });
  // and, to be safe in narrow gaps, whatever the cells next door see close by
  const o = own.slice(); P.cells.forEach((c, i) => { const next = [[8, 0, 0], [-8, 0, 0], [0, 8, 0], [0, -8, 0], [0, 0, 8], [0, 0, -8]].map(([a, b, e]) => at.get([c.x + a, c.y + b, c.z + e].join())).filter((v) => v !== undefined); W.secs.forEach((s, k) => { if (Math.hypot(s.x + 4 - c.x, s.y + 4 - c.y, s.z + 4 - c.z) > 72) return; const q = k >> 3, m = 1 << (k & 7); for (const j of next) if (own[j * bytes + q] & m) { o[i * bytes + q] |= m; break; } }); });
  P.cells.forEach((c, i) => { for (let k = 0; k < bytes; k++) { let v = o[i * bytes + k]; while (v) { seen++; v &= v - 1; } } });
  const pos = new Uint8Array(n * 3); P.cells.forEach((c, i) => pos.set([c.x >> 3, c.y >> 3, c.z >> 3], i * 3)); return { n, bytes, top: TOP, average: Math.round(seen / n), pos, rows: o };
}
export const b64 = (a) => { let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
