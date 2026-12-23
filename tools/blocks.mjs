// Block states -> simple shapes + names of our own hand-painted textures (no Mojang assets).
const D = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const layers = []; const layerOf = new Map();
export const textureList = layers;
export function tex(kind, color, extra) {
  const key = JSON.stringify([kind, color, extra ?? 0]);
  if (!layerOf.has(key)) { layerOf.set(key, layers.length); layers.push({ k: kind, c: color, x: extra }); }
  return layerOf.get(key);
}
const WOOD = {
  dark_oak: [74, 49, 29], oak: [168, 136, 84], spruce: [117, 87, 52], birch: [198, 181, 128], jungle: [163, 118, 84],
  cherry: [226, 178, 172], warped: [48, 108, 104], medium: [150, 110, 70],
};
const BARK = { dark_oak: [58, 44, 28], oak: [108, 86, 52], spruce: [62, 42, 24], birch: [212, 211, 204], cherry: [64, 38, 48] };
const LEAF = { spruce: [62, 98, 62], oak: [92, 138, 58], birch: [124, 152, 76], dark_oak: [66, 110, 44], cherry: [238, 172, 206], azalea: [104, 134, 56], flowering_azalea: [112, 140, 66] };
const STONE = {
  stone: [128, 128, 130], andesite: [136, 137, 137], diorite: [189, 188, 189], granite: [150, 106, 88], gravel: [131, 126, 125], dirt: [134, 96, 67],
  coarse_dirt: [118, 84, 58], sand: [221, 208, 163], sandstone: [217, 204, 158], clay: [160, 166, 179], calcite: [226, 226, 220], smooth_quartz: [238, 232, 224],
  cobblestone: [126, 126, 126], mossy_cobblestone: [110, 122, 96], obsidian: [18, 12, 28], blackstone: [44, 38, 46], moss_block: [92, 112, 48],
  coal_ore: [108, 108, 108], copper_ore: [126, 126, 118], iron_ore: [138, 130, 124], lapis_ore: [108, 118, 142], deepslate: [82, 82, 86], magma_block: [150, 70, 30],
  bubble_coral_block: [164, 38, 162], brain_coral_block: [206, 92, 160], gold_block: [248, 210, 70], pink_wool: [240, 150, 180], polished_diorite: [204, 204, 206],
};
const CROSS = {
  short_grass: ['blades', [116, 160, 74]], fern: ['fern', [104, 148, 72]], large_fern: ['fern', [104, 148, 72]], tall_grass: ['blades', [116, 160, 74]], sugar_cane: ['cane', [150, 196, 108]],
  dandelion: ['flower', [255, 214, 50]], poppy: ['flower', [214, 48, 40]], oxeye_daisy: ['flower', [240, 240, 236]], cornflower: ['flower', [80, 116, 224]], allium: ['flower', [186, 130, 232]], pink_tulip: ['flower', [240, 180, 210]],
  cactus_flower: ['flower', [236, 110, 160]], azure_bluet: ['flower', [230, 236, 226]], lilac: ['bloom', [206, 150, 200]], peony: ['bloom', [234, 176, 220]], rose_bush: ['bloom', [206, 40, 50]], sweet_berry_bush: ['bloom', [178, 40, 40]],
  bush: ['blades', [104, 146, 66]], firefly_bush: ['bloom', [220, 200, 90]], brown_mushroom: ['shroom', [150, 112, 84]], red_mushroom: ['shroom', [206, 50, 46]], cave_vines: ['bloom', [240, 170, 60]], cave_vines_plant: ['bloom', [240, 170, 60]],
  small_dripleaf: ['blades', [104, 146, 66]], spore_blossom: ['bloom', [214, 104, 160]], medium_amethyst_bud: ['crystal', [170, 126, 226]], large_amethyst_bud: ['crystal', [170, 126, 226]], small_amethyst_bud: ['crystal', [170, 126, 226]], amethyst_cluster: ['crystal', [186, 140, 236]],
  big_dripleaf_stem: ['cane', [104, 140, 60]],
};
const GLOW = { lantern: 15, torch: 14, wall_torch: 14, glowstone: 15, pearlescent_froglight: 15, brown_candle: 12, 'deskdecor:house_lamp': 15, lava: 15, sea_pickle: 9, cave_vines: 12, cave_vines_plant: 12, magma_block: 3, nether_portal: 11, firefly_bush: 4 };
const FENCED = ['north', 'south', 'west', 'east'];
const cache = new Map();

// rotate boxes authored for facing=north around Y
function turn(boxes, facing) {
  const k = { north: 0, east: 1, south: 2, west: 3 }[facing] ?? 0;
  return boxes.map((b) => {
    let [x0, y0, z0, x1, y1, z1, t] = b;
    for (let i = 0; i < k; i++) [x0, z0, x1, z1] = [16 - z1, x0, 16 - z0, x1];
    return [x0, y0, z0, x1, y1, z1, t];
  });
}
export function block(state) {
  if (cache.has(state)) return cache.get(state);
  const [id, rest] = state.split('['); const p = {};
  if (rest) for (const kv of rest.slice(0, -1).split(',')) { const [a, b] = kv.split('='); p[a] = b; }
  const r = make(id, p); r.id = id; r.p = p; r.light = GLOW[id] ?? 0;
  if (id === 'redstone_lamp') r.light = p.lit === 'true' ? 15 : 0;
  cache.set(state, r); return r;
}
const cube = (t) => ({ full: true, boxes: [[0, 0, 0, 16, 16, 16, t]] });
const solid = (boxes, o = {}) => ({ boxes, ...o });
const soft = (boxes) => ({ boxes, pass: true });

function material(n) { // texture for a full-block material
  if (/^stone_brick|^stone_bricks/.test(n)) return tex('bricks', [124, 124, 126]);
  if (n.startsWith('mossy_stone_brick')) return tex('bricks', [118, 126, 106], 'moss');
  if (n.startsWith('cracked_stone_brick')) return tex('bricks', [118, 118, 120], 'crack');
  if (n.startsWith('infested_stone')) return tex('stone', STONE.stone);
  if (n.startsWith('deepslate_brick')) return tex('bricks', [72, 72, 76]);
  if (n.startsWith('deepslate_tile')) return tex('tiles', [56, 56, 60]);
  if (n.startsWith('dark_prismarine')) return tex('tiles', [56, 92, 92]);
  if (n.startsWith('prismarine_brick')) return tex('bricks', [96, 156, 148]);
  if (n.startsWith('polished_andesite')) return tex('smooth', [134, 138, 138]);
  if (n.startsWith('chiseled_deepslate')) return tex('smooth', [58, 58, 62]);
  for (const w in WOOD) if (n === w || n.startsWith(w + '_')) return tex('planks', WOOD[w]);
  if (STONE[n]) return tex(/cobble|gravel/.test(n) ? 'cobble' : /wool/.test(n) ? 'wool' : /smooth|gold|polished/.test(n) ? 'smooth' : /_ore/.test(n) ? 'ore' : 'stone', STONE[n]);
  return tex('stone', [120, 116, 112]);
}

function make(n, p) {
  if (/^(air|cave_air|void_air|tripwire|barrier|light)$/.test(n)) return { air: true, boxes: [], pass: true };
  if (/^(water|bubble_column|kelp|kelp_plant|seagrass|tall_seagrass)$/.test(n)) return { water: true, boxes: [], pass: true };
  if (n === 'lava') return { full: true, boxes: [[0, 0, 0, 16, 16, 16, tex('lava', [240, 120, 30])]], glow: true };
  if (n === 'grass_block') return cube({ top: tex('grass', [112, 156, 72]), side: tex('grass_side', [112, 156, 72]), bottom: tex('stone', STONE.dirt) });
  if (n === 'dirt_path') return solid([[0, 0, 0, 16, 15, 16, { top: tex('path', [160, 132, 78]), side: tex('stone', STONE.dirt), bottom: tex('stone', STONE.dirt) }]]);
  if (n === 'farmland') return solid([[0, 0, 0, 16, 15, 16, tex('planks', [92, 62, 40])]]);
  let m;
  if ((m = n.match(/^(.*)_leaves$/))) return { full: true, leaf: true, fluff: tex('fluff', m[1] === 'flowering_azalea' ? [226, 140, 196] : LEAF[m[1]] ?? LEAF.oak), boxes: [[0, 0, 0, 16, 16, 16, tex('leaves', LEAF[m[1]] ?? LEAF.oak)]] };
  if ((m = n.match(/^(stripped_)?(.*)_(log|wood)$/))) {
    const side = m[1] ? tex('stripped', WOOD[m[2]] ?? WOOD.oak) : tex('bark', BARK[m[2]] ?? BARK.oak);
    const end = m[3] === 'wood' ? side : tex('rings', WOOD[m[2]] ?? WOOD.oak);
    return cube(p.axis === 'x' ? { x: end, side, top: side, bottom: side } : p.axis === 'z' ? { z: end, side, top: side, bottom: side } : { top: end, bottom: end, side });
  }
  if (n === 'glowstone') return { ...cube(tex('glow', [250, 206, 120])), glow: true };
  if (n === 'pearlescent_froglight') return { ...cube(tex('glow', [246, 224, 236])), glow: true };
  if (n === 'redstone_lamp') return { ...cube(tex(p.lit === 'true' ? 'glow' : 'smooth', p.lit === 'true' ? [250, 200, 120] : [96, 58, 34])), glow: p.lit === 'true' };
  if (n === 'glass' || n.endsWith('stained_glass')) {
    const c = { yellow: [255, 206, 104], pink: [250, 160, 196], light_gray: [206, 214, 216], white: [244, 246, 248] }[n.replace('_stained_glass', '')] ?? [214, 236, 240];
    const lit = /yellow|pink/.test(n);
    return { boxes: [[0, 0, 0, 16, 16, 16, tex(lit ? 'litglass' : 'glass', c)]], glass: !lit, glow: lit, clear: true, group: n };
  }
  if (n === 'glass_pane' || n === 'iron_bars') {
    const t = tex('glass', [214, 236, 240]), b = []; const on = FENCED.filter((f) => p[f] === 'true');
    const L = { north: [7, 0, 0, 9, 16, 7], south: [7, 0, 9, 9, 16, 16], west: [0, 0, 7, 7, 16, 9], east: [9, 0, 7, 16, 16, 9] };
    if (on.includes('west') && on.includes('east') && on.length === 2) b.push([0, 0, 7, 16, 16, 9, t]);
    else if (on.includes('north') && on.includes('south') && on.length === 2) b.push([7, 0, 0, 9, 16, 16, t]);
    else { b.push([7, 0, 7, 9, 16, 9, t]); for (const f of on) b.push([...L[f], t]); }
    return solid(b, { glass: true });
  }
  if ((m = n.match(/^(.*)_slab$/))) {
    const t = material(m[1]);
    if (p.type === 'double') return cube(t);
    return solid([p.type === 'top' ? [0, 8, 0, 16, 16, 16, t] : [0, 0, 0, 16, 8, 16, t]]);
  }
  if ((m = n.match(/^(.*)_stairs$/))) {
    const t = material(m[1]), up = p.half === 'top'; const a = up ? 0 : 8, b = up ? 8 : 16, sh = p.shape ?? 'straight';
    const bx = [[0, up ? 8 : 0, 0, 16, up ? 16 : 8, 16, t]];
    let s = [[0, a, 0, 16, b, 8, t]];
    if (sh === 'outer_left') s = [[0, a, 0, 8, b, 8, t]];
    if (sh === 'outer_right') s = [[8, a, 0, 16, b, 8, t]];
    if (sh === 'inner_left') s.push([0, a, 8, 8, b, 16, t]);
    if (sh === 'inner_right') s.push([8, a, 8, 16, b, 16, t]);
    return solid([...bx, ...turn(s, p.facing)]);
  }
  if ((m = n.match(/^(.*)_wall$/)) && !/coral/.test(n)) {
    const t = material(m[1]), b = []; if (p.up !== 'false') b.push([4, 0, 4, 12, 16, 12, t]);
    const L = { north: [5, 0, 0, 11, 14, 8], south: [5, 0, 8, 11, 14, 16], west: [0, 0, 5, 8, 14, 11], east: [8, 0, 5, 16, 14, 11] };
    for (const f of FENCED) if (p[f] && p[f] !== 'none') { const q = L[f].slice(); if (p[f] === 'tall') q[4] = 16; b.push([...q, t]); }
    return solid(b, { tall: true });
  }
  if ((m = n.match(/^(.*)_fence$/))) {
    const t = material(m[1]), b = [[6, 0, 6, 10, 16, 10, t]];
    const L = { north: [7, 0, 0, 9, 0, 6], south: [7, 0, 10, 9, 0, 16], west: [0, 0, 7, 6, 0, 9], east: [10, 0, 7, 16, 0, 9] };
    for (const f of FENCED) if (p[f] === 'true') for (const [a, c] of [[6, 9], [12, 15]]) { const q = L[f].slice(); q[1] = a; q[4] = c; b.push([...q, t]); }
    return solid(b, { tall: true });
  }
  if ((m = n.match(/^(.*)_door$/))) { // always drawn open, so every door is an invitation
    const t = tex(p.half === 'upper' ? 'door_top' : 'door', WOOD[m[1]] ?? WOOD.oak);
    const open = { north: 'east', east: 'south', south: 'west', west: 'north' }, back = { north: 'west', west: 'south', south: 'east', east: 'north' };
    const f = p.hinge === 'right' ? back[p.facing] : open[p.facing];
    return soft(turn([[0, 0, 13, 16, 16, 16, t]], f));
  }
  if ((m = n.match(/^(.*)_trapdoor$/))) {
    const t = tex('door', WOOD[m[1]] ?? [110, 150, 124]);
    if (p.open === 'true') return soft(turn([[0, 0, 13, 16, 16, 16, t]], p.facing));
    return solid([p.half === 'top' ? [0, 13, 0, 16, 16, 16, t] : [0, 0, 0, 16, 3, 16, t]]);
  }
  if (n === 'ladder') return { ...soft(turn([[0, 0, 15, 16, 16, 15.5, tex('ladder', WOOD.oak)]], p.facing)), ladder: true };
  if (n === 'vine' || n === 'glow_lichen') {
    const t = tex('vine', n === 'vine' ? [92, 132, 52] : [120, 150, 130]), b = [];
    if (p.north === 'true') b.push([0, 0, 0.5, 16, 16, 1, t]); if (p.south === 'true') b.push([0, 0, 15, 16, 16, 15.5, t]);
    if (p.west === 'true') b.push([0.5, 0, 0, 1, 16, 16, t]); if (p.east === 'true') b.push([15, 0, 0, 15.5, 16, 16, t]);
    return soft(b);
  }
  if (n === 'lily_pad') return { flat: [1, tex('lily', [66, 132, 60])], boxes: [], collide: [[1, 0, 1, 15, 1, 15]] };
  if (n === 'leaf_litter') return { flat: [1, tex('litter', [150, 100, 62])], boxes: [], pass: true };
  if (n === 'wildflowers' || n === 'pink_petals') return { flat: [2, tex('petals', [245, 200, 90])], boxes: [], pass: true };
  if (n.startsWith('medievalfurnishings:path_pebbles')) return { flat: [1, tex('pebbles', [150, 148, 144])], boxes: [], pass: true };
  if (n === 'medievalfurnishings:furniture_part') return { air: true, boxes: [], pass: true };
  if (n === 'big_dripleaf') return { flat: [15, tex('lily', [104, 146, 62])], boxes: [], cross: tex('cane', [104, 140, 60]), collide: [[0, 11, 0, 16, 15, 16]] };
  if (n.startsWith('potted_')) return { boxes: [[5, 0, 5, 11, 6, 11, tex('smooth', [124, 68, 52])]], cross: tex('flower', /tulip|cherry/.test(n) ? [240, 176, 206] : [240, 240, 236]), lift: 5, pass: true };
  if (CROSS[n]) { const [k, c] = CROSS[n]; return { boxes: [], cross: tex(k, c), pass: true, glow: /amethyst|vines|firefly/.test(n) }; }
  if (n === 'lantern') {
    const y = p.hanging === 'true' ? 1 : 0, g = tex('lamp', [255, 200, 110]), i = tex('smooth', [58, 62, 74]);
    const b = [[5, y, 5, 11, y + 7, 11, g], [6, y + 7, 6, 10, y + 9, 10, i]]; if (y) b.push([7.5, 10, 7.5, 8.5, 16, 8.5, i]);
    return { boxes: b, pass: true, glow: true };
  }
  if (n === 'deskdecor:house_lamp') return { boxes: [[3, 0, 3, 13, 9, 13, tex('lamp', [255, 206, 130])], [2, 9, 2, 14, 11, 14, material('dark_oak')], [5, 11, 5, 11, 13, 11, material('dark_oak')]], glow: true };
  if (n === 'torch') return { boxes: [[7, 0, 7, 9, 8, 9, material('oak')], [7, 8, 7, 9, 10, 9, tex('lamp', [255, 214, 120])]], pass: true, glow: true };
  if (n === 'wall_torch') return { boxes: turn([[7, 3, 12, 9, 11, 14, material('oak')], [7, 11, 12, 9, 13, 14, tex('lamp', [255, 214, 120])]], p.facing), pass: true, glow: true };
  if (n === 'brown_candle') {
    const at = [[7, 7, 6], [4, 9, 4], [10, 5, 5], [9, 10, 3]].slice(0, +(p.candles ?? 1)), b = [];
    for (const [x, z, h] of at) { b.push([x, 0, z, x + 2, h, z + 2, tex('smooth', [150, 104, 66])]); if (p.lit === 'true') b.push([x + 0.5, h, z + 0.5, x + 1.5, h + 2, z + 1.5, tex('lamp', [255, 214, 120])]); }
    return { boxes: b, pass: true, glow: p.lit === 'true' };
  }
  if (n === 'chest') return solid(turn([[p.type === 'right' ? 0 : 1, 0, 1, p.type === 'left' ? 16 : 15, 14, 15, tex('chest', [150, 104, 48])], [7, 7, 0, 9, 11, 1, tex('smooth', [190, 190, 184])]], p.facing));
  if (/_shelf$/.test(n)) {
    const t = material(n.replace('_shelf', ''));
    return solid(turn([[0, 0, 13, 16, 16, 16, t], [0, 0, 11, 16, 4, 13, t], [0, 12, 11, 16, 16, 13, t]], p.facing));
  }
  if (/furnace$|smoker/.test(n)) return cube({ top: tex('smooth', [116, 116, 116]), bottom: tex('smooth', [116, 116, 116]), side: tex('furnace', [118, 118, 118]) });
  if (/_bed$/.test(n)) return solid([[0, 3, 0, 16, 9, 16, { top: p.part === 'head' ? tex('pillow', [128, 196, 52]) : tex('wool', [128, 196, 52]), side: tex('wool', [112, 176, 44]), bottom: material('oak') }]]);
  if (n === 'crafting_table') return cube({ top: tex('tiles', [150, 110, 66]), side: material('oak'), bottom: material('oak') });
  if (n === 'hopper') return solid([[0, 10, 0, 16, 16, 16, tex('smooth', [72, 72, 76])], [4, 4, 4, 12, 10, 12, tex('smooth', [66, 66, 70])]]);
  if (n === 'daylight_detector') return solid([[0, 0, 0, 16, 6, 16, tex('tiles', [150, 140, 116])]]);
  if (n === 'stonecutter') return solid([[0, 0, 0, 16, 9, 16, tex('smooth', [126, 122, 118])]]);
  if (n === 'brewing_stand') return solid([[1, 0, 1, 15, 2, 15, tex('cobble', STONE.cobblestone)], [7, 2, 7, 9, 14, 9, tex('lamp', [220, 170, 90])]]);
  if (/anvil/.test(n)) return solid([[2, 0, 2, 14, 4, 14, tex('smooth', [70, 70, 72])], [5, 4, 5, 11, 10, 11, tex('smooth', [70, 70, 72])], [3, 10, 0, 13, 16, 16, tex('smooth', [76, 76, 78])]]);
  if (/pressure_plate$/.test(n)) return soft([[1, 0, 1, 15, 1, 15, material(n.replace('_pressure_plate', '').replace('heavy_weighted', 'smooth_quartz'))]]);
  if (/_button$/.test(n)) return p.face === 'floor' ? soft([[5, 0, 6, 11, 2, 10, material(n.replace('_button', ''))]]) : soft(turn([[5, 6, 14, 11, 10, 16, material(n.replace('_button', ''))]], p.facing));
  if (/_carpet$/.test(n)) return solid([[0, 0, 0, 16, 1, 16, n === 'moss_carpet' ? tex('stone', STONE.moss_block) : tex('wool', [150, 150, 146])]]);
  if (n === 'iron_chain' || n === 'lightning_rod') return soft([[7, 0, 7, 9, 16, 9, tex('smooth', n === 'iron_chain' ? [62, 66, 80] : [214, 160, 96])]]);
  if (/hanging_sign$/.test(n)) return { boxes: [[1, 0, 7, 15, 10, 9, material('dark_oak')], [3, 10, 7.5, 4, 16, 8.5, tex('smooth', [62, 66, 80])], [12, 10, 7.5, 13, 16, 8.5, tex('smooth', [62, 66, 80])]], pass: true };
  if (n === 'nether_portal') return { boxes: [[0, 0, 6, 16, 16, 10, tex('portal', [140, 70, 220])]], pass: true, glow: true };
  if (/coral|sea_pickle/.test(n)) return { boxes: [], cross: tex('bloom', /brain/.test(n) ? [214, 96, 164] : [170, 50, 170]), pass: true, wet: true };
  return cube(material(n));
}
