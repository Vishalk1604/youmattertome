// Voxels -> quads, with the same face hiding, smooth corners and random turns as the game, plus coloured light.
import { STEP, OPP, pickWeighted, offsetAt } from './models.mjs';

// light level and colour of everything that glows
const C = { warm: [1, 0.285, 0.085], flame: [1, 0.215, 0.055], berry: [1, 0.30, 0.07], soul: [0.10, 0.62, 1], white: [0.60, 0.86, 1], teal: [0.24, 0.88, 0.80], green: [0.30, 1, 0.38], pink: [1, 0.34, 0.60], violet: [0.60, 0.22, 1], amber: [1, 0.355, 0.135], gold: [1, 0.50, 0.16], red: [1, 0.12, 0.05], pale: [0.95, 0.84, 1] };
const DYE = { white: [1, 0.36, 0.15], orange: [1, 0.30, 0.07], magenta: [1, 0.14, 0.80], light_blue: [0.32, 0.56, 1], yellow: [1, 0.62, 0.10], lime: [0.34, 1, 0.14], pink: [1, 0.29, 0.56], gray: [1, 0.48, 0.24], light_gray: [1, 0.48, 0.24], cyan: [0.17, 0.70, 0.92], purple: [0.56, 0.19, 1], blue: [0.13, 0.21, 1], brown: [1, 0.25, 0.065], green: [0.26, 0.90, 0.22], red: [1, 0.13, 0.07], black: [0.72, 0.36, 0.38] };
export function emission({ name: n, props: p }) {
  if (/candle_cake$/.test(n)) return p.lit === 'true' ? [3, C.flame] : null;
  if (/(^|_)candle$/.test(n)) return p.lit === 'true' ? [3 * +(p.candles ?? 1), n === 'candle' ? C.flame : DYE[n.replace(/_candle$/, '')]] : null;
  if (n === 'soul_lantern' || n === 'soul_torch' || n === 'soul_wall_torch' || n === 'soul_fire') return [10, C.soul]; if (n === 'soul_campfire') return p.lit === 'false' ? null : [10, C.soul];
  if (/copper_(lantern|torch|wall_torch)$/.test(n)) return [n.endsWith('lantern') ? 15 : 14, C.green]; if (n === 'lantern') return [15, C.warm]; if (n === 'torch' || n === 'wall_torch') return [14, C.flame];
  if (n === 'sea_lantern' || n === 'beacon') return [15, C.white]; if (n === 'sea_pickle') return p.waterlogged === 'true' ? [3 + 3 * +p.pickles, C.teal] : null; if (n === 'pearlescent_froglight') return [15, C.pink]; if (n === 'verdant_froglight') return [15, C.green]; if (n === 'ochre_froglight') return [15, C.gold];
  if (n === 'amethyst_cluster') return [5, C.violet]; if (n === 'large_amethyst_bud') return [4, C.violet]; if (n === 'medium_amethyst_bud') return [2, C.violet]; if (n === 'small_amethyst_bud') return [1, C.violet]; if (n === 'glow_lichen') return [7, [0.55, 0.9, 0.8]];
  if (/^cave_vines/.test(n)) return p.berries === 'true' ? [14, C.berry] : null; if (n === 'redstone_lamp') return p.lit === 'true' ? [15, C.amber] : null; if (n === 'campfire') return p.lit === 'false' ? null : [15, C.flame]; if (/copper_bulb$/.test(n)) return p.lit === 'true' ? [n.includes('oxidized') ? 4 : n.includes('weathered') ? 8 : n.includes('exposed') ? 12 : 15, C.warm] : null;
  if (n === 'lava' || n === 'fire' || n === 'lava_cauldron') return [15, C.flame]; if (n === 'magma_block') return [3, C.red]; if (n === 'glowstone' || n === 'shroomlight' || n === 'jack_o_lantern') return [15, C.amber]; if (n === 'end_rod') return [14, C.pale]; if (n === 'crying_obsidian') return [10, C.violet]; if (n === 'nether_portal') return [11, C.violet]; if (n === 'conduit') return [15, C.white];
  if (n === 'enchanting_table' || n === 'ender_chest') return [7, C.violet]; if (/redstone_(wall_)?torch$/.test(n)) return p.lit === 'false' ? null : [7, C.red]; if (/^(furnace|smoker|blast_furnace)$/.test(n)) return p.lit === 'true' ? [13, C.flame] : null; if (n === 'firefly_bush') return [2, C.gold]; if (n === 'light') return [+p.level, C.pale]; if (n === 'open_eyeblossom') return [3, C.amber];
  if (/lamp|chandelier|sconce|lantern/.test(n) && /^(deskdecor|medieval)/.test(n)) return p.lit === 'false' ? null : [14, C.warm]; return null;
}
const WET = new Set(['water', 'seagrass', 'tall_seagrass', 'kelp', 'kelp_plant', 'bubble_column']);

/** facts about one block state, worked out from its model */
export function facts(A, s) {
  const st = A.state(s), n = st.name, all = st.parts.flatMap((p) => p[0].q), mask = Array.from({ length: 6 }, () => new Uint16Array(16)); let any = false;
  for (const q of all) { if (!q.flat || !A.list[q.tex].opaque) continue; const d = q.dir, ax = d >> 1 === 0 ? 1 : d >> 1 === 1 ? 2 : 0, lim = d & 1 ? 16 : 0; if (Math.abs(q.p[0][ax] - lim) > 0.01) continue; const a = ax === 0 ? 2 : 0, b = ax === 1 ? 2 : 1; const u = q.p.map((v) => v[a]), w = q.p.map((v) => v[b]), u0 = Math.max(0, Math.round(Math.min(...u))), u1 = Math.min(16, Math.round(Math.max(...u))), w0 = Math.max(0, Math.round(Math.min(...w))), w1 = Math.min(16, Math.round(Math.max(...w))); for (let j = w0; j < w1; j++) mask[d][j] |= ((1 << u1) - 1) & ~((1 << u0) - 1); any = true; }
  const full = mask.map((m) => m.every((r) => r === 0xffff)), solid = full.every(Boolean), leaf = /leaves$/.test(n), glass = /glass$/.test(n), cube = solid || leaf || glass || n === 'ice' || /copper_grate$/.test(n);
  const wet = WET.has(n) || st.props.waterlogged === 'true', level = n === 'water' ? +(st.props.level ?? 0) : 0;
  return { st, n, mask, full, solid, any, leaf, glass, pane: /glass_pane$/.test(n), wet, level, air: /^(air|cave_air|void_air|light|barrier|structure_void)$/.test(n), dark: solid ? 15 : leaf || wet || n === 'ice' ? 1 : 0, emit: emission(st), shade: cube && !glass ? 0.2 : 1, group: n };
}

/** coloured light: every lamp spreads its own colour, one level lost per block */
export function flood(G, F, W, H, D, sky = true) {
  const N = W * H * D, L = new Float32Array(N * 3), S = new Float32Array(N), st = [1, -1, W, -W, W * D, -W * D];
  const ok = (i, k) => { const x = i % W, z = ((i / W) | 0) % D, y = (i / (W * D)) | 0; return k === 0 ? x < W - 1 : k === 1 ? x > 0 : k === 2 ? z < D - 1 : k === 3 ? z > 0 : k === 4 ? y < H - 1 : y > 0; };
  const lv = new Uint8Array(N), src = []; for (let i = 0; i < N; i++) { const e = F[G[i]].emit; if (e) src.push([i, e[0], e[1]]); }
  const byColor = new Map(); for (const [i, l, c] of src) { const k = c.join(); if (!byColor.has(k)) byColor.set(k, { c, l: [] }); byColor.get(k).l.push([i, l]); }
  for (const { c, l } of byColor.values()) { lv.fill(0); const B = Array.from({ length: 16 }, () => []); for (const [i, v] of l) { lv[i] = v; B[v].push(i); }
    for (let v = 15; v > 0; v--) for (const i of B[v]) { if (lv[i] !== v) continue; const b = (v / 15) ** 1.9; for (let q = 0; q < 3; q++) L[i * 3 + q] = Math.max(L[i * 3 + q], b * c[q]); for (let k = 0; k < 6; k++) { if (!ok(i, k)) continue; const j = i + st[k], f = F[G[j]]; if (f.solid) continue; const w = v - Math.max(1, f.dark); if (w > lv[j]) { lv[j] = w; B[w].push(j); } } } }
  if (sky) { const s = new Uint8Array(N), B = Array.from({ length: 16 }, () => []); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let v = 15; for (let y = H - 1; y >= 0 && v > 0; y--) { const i = (y * D + z) * W + x, f = F[G[i]]; if (f.solid) break; v = Math.max(0, v - f.dark); s[i] = v; if (v) B[v].push(i); } }
    for (let v = 15; v > 1; v--) for (const i of B[v]) { if (s[i] !== v) continue; for (let k = 0; k < 6; k++) { if (!ok(i, k)) continue; const j = i + st[k], f = F[G[j]]; if (f.solid) continue; const w = v - Math.max(1, f.dark); if (w > s[j]) { s[j] = w; B[w].push(j); } } } for (let i = 0; i < N; i++) S[i] = s[i] / 15; }
  return { L, S };
}
const covers = (q, m) => { const d = q.dir, ax = d >> 1 === 0 ? 1 : d >> 1 === 1 ? 2 : 0, a = ax === 0 ? 2 : 0, b = ax === 1 ? 2 : 1, u = q.p.map((v) => v[a]), w = q.p.map((v) => v[b]), u0 = Math.max(0, Math.floor(Math.min(...u) + 0.01)), u1 = Math.min(16, Math.ceil(Math.max(...u) - 0.01)), w0 = Math.max(0, Math.floor(Math.min(...w) + 0.01)), w1 = Math.min(16, Math.ceil(Math.max(...w) - 0.01)), r = ((1 << u1) - 1) & ~((1 << u0) - 1); for (let j = w0; j < w1; j++) if ((m[j] & r) !== r) return false; return true; };
/** calls out(quad, x, y, z, fact, offset) for every face that can be seen */
export function eachFace(G, F, W, H, D, O, out, want = () => true) {
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = (y * D + z) * W + x, f = F[G[i]]; if (f.air || !f.st.parts.length || !want(x, y, z, i)) continue; const nb = [];
    for (let k = 0; k < 6; k++) { const [a, b, c] = STEP[k], X = x + a, Y = y + b, Z = z + c; nb[k] = X < 0 || Y < 0 || Z < 0 || X >= W || Z >= D ? null : Y >= H ? undefined : F[G[(Y * D + Z) * W + X]]; }
    if (f.solid && nb.every((n, k) => n === null || n?.full[OPP[k]])) continue; const off = offsetAt(f.n, x + O[0], z + O[2]);
    for (const part of f.st.parts) { const v = pickWeighted(part, x + O[0], y + O[1], z + O[2]);
      for (const q of v.q) { if (q.cull >= 0) { const n = nb[q.cull]; if (n === null) continue; if (n) { if (n.full[OPP[q.cull]]) continue; if ((f.glass || f.pane) && n.n === f.n) continue; if (n.any && q.flat && covers(q, n.mask[OPP[q.cull]])) continue; } } out(q, x, y, z, f, off); } }
  }
}
