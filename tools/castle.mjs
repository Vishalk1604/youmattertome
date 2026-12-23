// An original fairytale castle, generated block by block.
// ctx: { get(x,y,z)->state, set(x,y,z,state) } in absolute Minecraft coordinates.
export const CENTER = { x: 1258, z: -2075 };
const BASE = 76; // courtyard floor

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const hash = (x, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = smooth(x - xi), fz = smooth(z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function buildCastle({ get, set }) {
  const R = rng(20261223);
  const { x: CX, z: CZ } = CENTER;
  const pick = (list) => {
    let r = R(), i = 0;
    while (i < list.length - 1 && (r -= list[i][1]) > 0) i++;
    return list[i][0];
  };
  const ROUGH = [['stone_bricks', 0.55], ['mossy_stone_bricks', 0.13], ['cracked_stone_bricks', 0.14], ['andesite', 0.18]];
  const PALE = [['calcite', 0.7], ['smooth_quartz', 0.16], ['polished_diorite', 0.14]];
  const ROOF = [['dark_prismarine', 0.72], ['prismarine_bricks', 0.14], ['deepslate_tiles', 0.14]];
  const wall = (t) => (R() < smooth(Math.min(1, Math.max(0, (t - 0.12) * 2.6))) ? pick(PALE) : pick(ROUGH));
  const put = (x, y, z, s) => set(CX + x, y, CZ + z, s);

  // ---- hill -------------------------------------------------------------
  const ground = (x, z) => {
    for (let y = 100; y > 50; y--) {
      const b = get(x, y, z).split('[')[0];
      if (/^(grass_block|dirt|stone|sand|sandstone|gravel|andesite|diorite|granite|clay|coarse_dirt|podzol)$/.test(b)) return y;
    }
    return 55;
  };
  const top = new Map();
  for (let dx = -54; dx <= 53; dx++) for (let dz = -54; dz <= 54; dz++) {
    const X = CX + dx, Z = CZ + dz;
    const d = Math.hypot(dx, dz) + (noise(X / 9, Z / 9) - 0.5) * 9;
    if (d > 52) continue;
    const g = ground(X, Z);
    const t = d < 33 ? 1 : 1 - (d - 33) / 19;
    let h = Math.round(g + (BASE - 1 - g) * smooth(t) + (t < 1 ? (noise(X / 4, Z / 4) - 0.5) * 3 * t : 0));
    if (d >= 33 && h < g) h = g;
    if (h < 62 && t < 0.25) continue; // leave the lake alone
    for (let y = g + 1; y < 112; y++) if (get(X, y, Z) !== 'air') set(X, y, Z, 'air');
    const steep = t < 0.97 && t > 0.05 && noise(X / 6 + 40, Z / 6) > 0.42;
    for (let y = Math.min(g, h) - 2; y <= h; y++) {
      const surf = y === h;
      set(X, y, Z, steep ? pick([['stone', 0.45], ['andesite', 0.35], ['mossy_cobblestone', 0.2]]) : surf ? 'grass_block' : y > h - 3 ? 'dirt' : 'stone');
    }
    if (!steep) {
      const r = R();
      if (r < 0.1) set(X, h + 1, Z, 'short_grass');
      else if (r < 0.13) set(X, h + 1, Z, pick([['oxeye_daisy', 0.4], ['allium', 0.3], ['pink_tulip', 0.3]]));
    }
    top.set(dx + ',' + dz, h);
  }

  // ---- parts --------------------------------------------------------------
  function cone(x, y, z, r, h) {
    for (let i = 0; i <= h; i++) {
      const rr = r * Math.pow(1 - i / h, 1.22) + 0.15;
      const n = Math.ceil(rr);
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
        const d = Math.hypot(a, b);
        if (d <= rr && (d > rr - 1.7 || i === 0)) put(x + a, y + i, z + b, pick(ROOF));
      }
    }
    put(x, y + h, z, 'gold_block');
    put(x, y + h + 1, z, 'lightning_rod');
  }
  function flag(x, y, z) {
    for (let i = 0; i < 6; i++) put(x, y + i, z, 'dark_oak_fence');
    for (let i = 1; i <= 4; i++) for (let j = 0; j < (i > 2 ? 1 : 2); j++) put(x + i, y + 5 - j, z, 'pink_wool');
  }
  function windowAt(x, y, z, ox, oz) {
    // glowing arched slit, light sits one block behind the glass
    put(x, y, z, 'yellow_stained_glass'); put(x, y + 1, z, 'yellow_stained_glass');
    put(x - ox, y, z - oz, 'glowstone'); put(x - ox, y + 1, z - oz, 'glowstone');
  }
  function tower(x, z, r, y0, y1, roofH, opt = {}) {
    const n = Math.ceil(r);
    for (let y = y0; y <= y1; y++) {
      const t = (y - BASE) / Math.max(20, y1 - BASE);
      const band = y > BASE + 4 && (y1 - y) % 11 === 6;
      const flare = y > y1 - 3 ? 1 : 0;
      const rr = r + flare;
      for (let a = -n - 1; a <= n + 1; a++) for (let b = -n - 1; b <= n + 1; b++) {
        const d = Math.hypot(a, b);
        if (d > rr + 0.35) continue;
        if (d > rr - 1.05 || y === y1 || y === y0) put(x + a, y, z + b, band ? 'polished_andesite' : flare ? pick(PALE) : wall(t));
        else put(x + a, y, z + b, 'air');
      }
    }
    // battlement ring
    for (let a = -n - 2; a <= n + 2; a++) for (let b = -n - 2; b <= n + 2; b++) {
      const d = Math.hypot(a, b);
      if (d <= r + 1.35 && d > r + 0.3 && (a + b) % 2 === 0) put(x + a, y1 + 1, z + b, 'stone_brick_wall[up=true]');
    }
    const ri = Math.round(r);
    for (let y = Math.max(y0, BASE) + 5, k = 0; y < y1 - 5; y += 8, k++) {
      for (const [ox, oz] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) if ((k + (ox ? 0 : 1)) % 2 === 0 || r > 4.5) windowAt(x + ox * ri, y, z + oz * ri, ox, oz);
    }
    for (const [ox, oz] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) if (r >= 3) windowAt(x + ox * (ri + 1), y1 - 2, z + oz * (ri + 1), ox, oz);
    if (roofH) cone(x, y1 + 1, z, r + (opt.eave ?? 0.6), roofH);
  }
  function curtain(x0, z0, x1, z1, y0, y1) {
    const len = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 1.6);
    for (let i = 0; i <= len; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / len), z = Math.round(z0 + ((z1 - z0) * i) / len);
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        for (let y = y0; y <= y1; y++) put(x + a, y, z + b, wall(((y - BASE) / 12) * 0.5));
        put(x + a, y1 + 1, z + b, (x + z + a + b) % 3 ? 'stone_brick_slab[type=bottom]' : 'stone_bricks');
      }
    }
  }

  // ---- outer ring ---------------------------------------------------------
  const ring = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + ((i + 0.5) / 9) * Math.PI * 2;
    ring.push([Math.round(Math.cos(a) * 28), Math.round(Math.sin(a) * 28)]);
  }
  for (let i = 0; i < 9; i++) {
    if (i === 8) continue; // gatehouse gap (due west)
    curtain(...ring[i], ...ring[i + 1], BASE - 6, BASE + 8);
  }
  const heights = [17, 12, 19, 14, 21, 15, 18, 13, 17];
  ring.forEach(([x, z], i) => tower(x, z, 3.4, BASE - 9, BASE + heights[i], 11 + (i % 3) * 2));

  // ---- gatehouse, facing the lake and the house -----------------------------
  const gx = ring[0][0];
  for (let z = ring[0][1]; z !== ring[8][1]; z += Math.sign(ring[8][1] - ring[0][1])) for (let x = gx - 1; x <= gx + 2; x++) {
    for (let y = BASE - 6; y <= BASE + 11; y++) {
      const arch = Math.abs(z) <= 3 && y >= BASE && y < BASE + 7 - Math.max(0, Math.abs(z) - 1);
      put(x, y, z, arch ? 'air' : y === BASE - 1 ? 'stone_bricks' : wall(((y - BASE) / 12) * 0.7));
    }
    put(x, BASE + 12, z, z % 2 ? 'stone_brick_wall[up=true]' : 'stone_bricks');
  }
  for (const z of [-5, 5]) for (let y = BASE + 8; y > BASE + 2; y--) put(gx - 2, y, z, 'pink_wool');
  for (const z of [-4, 4]) put(gx - 2, BASE + 2, z, 'lantern[hanging=false]');

  // ---- great hall -----------------------------------------------------------
  const hx = 4;
  for (let y = BASE - 2; y <= BASE + 20; y++) for (let x = -8; x <= 10; x++) for (let z = -13; z <= 13; z++) {
    const edge = x === -8 || x === 10 || Math.abs(z) === 13;
    put(hx + x, y, z, edge || y === BASE - 2 ? (y % 9 === 4 ? 'polished_andesite' : wall((y - BASE) / 18)) : 'air');
  }
  for (let i = 0; i <= 11; i++) for (let z = -15; z <= 15; z++) for (const s of [-1, 1]) { // steep roof
    const x = 1 + s * (11 - i);
    for (let k = 0; k < 2; k++) put(hx + x, BASE + 20 + i * 2 + k, z, pick(ROOF));
    if (Math.abs(z) === 13 && i > 0) for (let q = 1 - (11 - i) + 1; q < 1 + (11 - i); q++) for (let k = 0; k < 2; k++) put(hx + q, BASE + 20 + i * 2 + k, z, pick(PALE));
  }
  for (let z = -10; z <= 10; z += 4) for (const y of [BASE + 4, BASE + 12]) for (const [x, o] of [[-8, -1], [10, 1]]) {
    windowAt(hx + x, y, z, o, 0); windowAt(hx + x, y + 2, z, o, 0);
  }
  for (const s of [-1, 1]) for (let a = -2; a <= 2; a++) for (let y = 0; y < 7 - Math.abs(a); y++) { // rose windows
    put(hx + 1 + a, BASE + 9 + y, s * 13, (a + y) % 2 ? 'pink_stained_glass' : 'yellow_stained_glass');
    put(hx + 1 + a, BASE + 9 + y, s * 12, 'glowstone');
  }
  for (let y = 0; y < 5; y++) for (let z = -2; z <= 2; z++) if (y < 5 - Math.max(0, Math.abs(z) - 1)) put(hx - 8, BASE + y, z, 'dark_oak_planks');

  // ---- spires -----------------------------------------------------------------
  tower(hx + 1, 0, 5.4, BASE + 18, BASE + 54, 27, { eave: 1.2 });
  tower(hx - 8, -13, 3.6, BASE - 3, BASE + 35, 17);
  tower(hx - 8, 13, 3.6, BASE - 3, BASE + 29, 15);
  tower(hx + 10, -13, 3.6, BASE - 3, BASE + 31, 15);
  tower(hx + 10, 13, 4.2, BASE - 3, BASE + 44, 20);
  tower(hx - 5, -5, 2.2, BASE + 30, BASE + 46, 11);
  tower(hx + 6, 5, 2.2, BASE + 28, BASE + 41, 10);
  tower(-14, 17, 2.6, BASE - 3, BASE + 18, 10);
  curtain(-14, 17, hx - 8, 13, BASE + 9, BASE + 12);
  flag(hx - 8, BASE + 54, -13);
  flag(hx + 1, BASE + 83, 0);
  flag(hx + 10, BASE + 66, 13);

  // ---- courtyard cherries -------------------------------------------------------
  for (const [x, z] of [[-17, -11], [-18, 9], [-10, -20], [18, -17], [20, 12], [-36, -14], [-37, 15], [-33, 24], [-30, -28]]) {
    const y = (top.get(x + ',' + z) ?? BASE - 1) + 1, h = 5 + Math.floor(R() * 3);
    for (let i = 0; i < h; i++) put(x, y + i, z, 'cherry_log[axis=y]');
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let c = -2; c <= 3; c++) {
      const d = (a * a + b * b) / 15 + (c * c) / 6;
      if (d + R() * 0.35 < 1 && get(CX + x + a, y + h + c, CZ + z + b) === 'air') put(x + a, y + h + c, z + b, 'cherry_leaves');
    }
  }

  // ---- lantern road down to the lake --------------------------------------------
  let last = BASE - 1;
  for (let x = gx - 1; x >= -52; x--) {
    const bend = Math.round(Math.sin((x + 28) / 6) * 2.5);
    let y = last;
    const g = top.get(x + ',' + bend) ?? ground(CX + x, CZ + bend);
    if (g < last && (gx - x) % 2 === 1) y = Math.max(g, last - 1, 63);
    for (let w = -2; w <= 2; w++) {
      for (let k = 1; k <= 5; k++) put(x, y + k, bend + w, 'air');
      for (let k = 1; k <= 3; k++) put(x, y - k, bend + w, 'stone');
      put(x, y, bend + w, y < last ? 'stone_brick_stairs[facing=east,half=bottom,shape=straight]' : pick([['dirt_path', 0.45], ['stone_bricks', 0.35], ['gravel', 0.2]]));
    }
    if ((gx - x) % 6 === 3) for (const w of [-3, 3]) {
      put(x, y, bend + w, 'stone_bricks'); put(x, y + 1, bend + w, 'dark_oak_fence'); put(x, y + 2, bend + w, 'dark_oak_fence'); put(x, y + 3, bend + w, 'lantern[hanging=false]');
    }
    last = y;
  }
}
