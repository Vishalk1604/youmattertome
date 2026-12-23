// Every texture is painted here in code: 16x16 pixel art made for this world.
import * as THREE from 'three';
const S = 16;
function rng(seed) { let s = (seed * 2654435761) >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

export function buildAtlas(list, anisotropy) {
  const data = new Uint8Array(S * S * 4 * list.length);
  list.forEach((t, i) => paint(t, data.subarray(i * S * S * 4, (i + 1) * S * S * 4), rng(i + 7)));
  const tx = new THREE.DataArrayTexture(data, S, S, list.length);
  tx.format = THREE.RGBAFormat; tx.type = THREE.UnsignedByteType; tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.LinearMipmapLinearFilter;
  tx.generateMipmaps = true; tx.anisotropy = anisotropy; tx.needsUpdate = true;
  return tx;
}
function paint({ k, c, x: extra }, px, R) {
  const put = (x, y, m = 1, a = 255, col = c) => { // y = 0 is the bottom row
    if (x < 0 || y < 0 || x >= S || y >= S) return; const i = (y * S + x) * 4;
    for (let q = 0; q < 3; q++) px[i + q] = Math.max(0, Math.min(255, col[q] * m)); px[i + 3] = a;
  };
  const fill = (f) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f(x, y); };
  const n = (a) => 1 + (R() - 0.5) * a;
  const blob = (count, lo, hi, amt) => { for (let i = 0; i < count; i++) { const x = (R() * S) | 0, y = (R() * S) | 0, m = lo + R() * (hi - lo), w = 1 + ((R() * amt) | 0); for (let q = 0; q < w; q++) put((x + q) % S, y, m); } };
  const clear = () => fill((x, y) => put(x, y, 1, 0)); // keep colour so mipmaps do not darken
  switch (k) {
    case 'stone': fill((x, y) => put(x, y, n(0.09))); blob(22, 0.86, 0.95, 4); blob(16, 1.04, 1.1, 3); break;
    case 'smooth': fill((x, y) => put(x, y, (x === 0 || y === 15 ? 1.08 : x === 15 || y === 0 ? 0.88 : 1) * n(0.04))); break;
    case 'wool': fill((x, y) => put(x, y, ((x + y) % 2 ? 0.96 : 1.03) * n(0.07))); break;
    case 'grass': fill((x, y) => put(x, y, n(0.16))); blob(34, 0.84, 0.94, 2); blob(26, 1.07, 1.17, 2); break;
    case 'grass_side': {
      const dirt = [134, 96, 67]; fill((x, y) => put(x, y, n(0.16), 255, dirt));
      for (let x = 0; x < S; x++) { const h = 3 + ((R() * 3) | 0); for (let y = S - h; y < S; y++) put(x, y, n(0.18)); } break;
    }
    case 'path': fill((x, y) => put(x, y, n(0.12))); blob(14, 0.8, 0.9, 3); for (let i = 0; i < 9; i++) { const x = (R() * 14) | 0, y = (R() * 14) | 0, g = [172, 164, 146]; put(x, y, 1, 255, g); put(x + 1, y, 1.05, 255, g); put(x, y + 1, 0.95, 255, g); } break;
    case 'cobble': case 'pebbles': {
      if (k === 'pebbles') clear(); else fill((x, y) => put(x, y, 0.66 * n(0.08)));
      const pts = k === 'pebbles' ? [[3, 4, 2.2], [10, 3, 1.7], [7, 10, 2.5], [13, 11, 1.8], [2, 13, 1.5]] : [[3, 3, 2.9], [9, 2, 2.6], [14, 5, 2.6], [5, 9, 3], [11, 10, 3.1], [2, 14, 2.6], [8, 15, 2.2], [15, 14, 2.4]];
      for (const [a, b, r] of pts) { const m = 0.9 + R() * 0.2; for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) if (Math.hypot(x, y) <= r) put((a + x + S) % S, (b + y + S) % S, m * (1 + (y - x) * 0.028) * n(0.05)); } break;
    }
    case 'ore': fill((x, y) => put(x, y, n(0.09))); for (let i = 0; i < 7; i++) { const x = (R() * 13) | 0, y = (R() * 13) | 0; put(x, y, 0.55); put(x + 1, y, 0.62); put(x + 1, y + 1, 0.5); } break;
    case 'bricks': fill((x, y) => {
      const row = y >> 3, bx = (x + (row % 2 ? 8 : 0)) % 16, yy = y & 7; const mortar = yy === 0 || bx === 0;
      const tint = 1 + Math.sin(row * 9.1 + (bx > 0 ? 1 : 0) * 3) * 0.03; put(x, y, mortar ? 0.7 * n(0.06) : (yy === 7 || bx === 1 ? 1.12 : yy === 1 || bx === 15 ? 0.88 : tint) * n(0.08));
      if (extra === 'moss' && R() < 0.24 + (yy < 3 ? 0.2 : 0)) put(x, y, n(0.25), 255, [96, 118, 62]);
    }); if (extra === 'crack') { let x = 5, y = 15; for (let i = 0; i < 15; i++) { put(x, y, 0.55); y--; x += ((R() * 3) | 0) - 1; } } break;
    case 'tiles': fill((x, y) => { const a = x & 7, b = y & 7; put(x, y, (a === 0 || b === 0 ? 0.66 : a === 1 || b === 7 ? 1.2 : 1) * n(0.1)); }); break;
    case 'planks': { const m = [0.98, 1.04, 0.94, 1.01]; fill((x, y) => put(x, y, y % 4 === 0 ? 0.72 * n(0.05) : m[y >> 2] * (1 + Math.sin(x * 0.9 + (y >> 2) * 5) * 0.035) * n(0.08))); for (let r = 0; r < 4; r++) { const x = (r * 7 + 3) % 16; for (let q = 1; q < 4; q++) put(x, r * 4 + q, 0.76); } break; }
    case 'bark': { const col = Array.from({ length: S }, () => 0.8 + R() * 0.38); fill((x, y) => put(x, y, col[x] * n(0.16))); if (c[0] > 180) for (let i = 0; i < 7; i++) { const x = (R() * 12) | 0, y = (R() * 16) | 0; for (let q = 0; q < 4; q++) put(x + q, y, 0.25); } break; }
    case 'stripped': { const col = Array.from({ length: S }, () => 0.93 + R() * 0.14); fill((x, y) => put(x, y, col[x] * n(0.05))); break; }
    case 'rings': fill((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); put(x, y, (d > 7 ? 0.62 : (d | 0) % 2 ? 0.88 : 1.04) * n(0.06)); }); break;
    case 'leaves': fill((x, y) => put(x, y, 0.62 * n(0.2))); for (let i = 0; i < 46; i++) { const x = (R() * S) | 0, y = (R() * S) | 0, m = 0.8 + R() * 0.45; put(x, y, m); put((x + 1) % S, y, m * 0.94); if (R() < 0.5) put(x, (y + 1) % S, m * 1.07); } break;
    case 'fluff': clear(); for (let i = 0; i < 62; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 7, x = Math.round(7.5 + Math.cos(a) * r), y = Math.round(7.5 + Math.sin(a) * r), m = 0.74 + R() * 0.42 + (y - 7) * 0.014; put(x, y, m); put(x + 1, y, m * 0.93); if (R() < 0.55) put(x, y + 1, m * 1.08); } break;
    case 'glow': fill((x, y) => put(x, y, 0.86 + R() * 0.2)); blob(12, 1.1, 1.25, 3); blob(8, 0.72, 0.8, 2); break;
    case 'lamp': fill((x, y) => { const d = Math.hypot(x - 7.5, y - 5); put(x, y, 1.22 - d * 0.035); }); break;
    case 'lava': fill((x, y) => put(x, y, 0.85 + Math.sin(x * 0.8 + Math.sin(y * 0.7) * 2) * 0.22)); break;
    case 'glass': fill((x, y) => { const f = x === 0 || y === 0 || x === 15 || y === 15; put(x, y, f ? 1 : 1.1, f ? 150 : 22); }); for (const [x, y] of [[3, 11], [4, 12], [5, 13], [3, 10], [10, 4], [11, 5]]) put(x, y, 1.2, 110); break;
    case 'litglass': fill((x, y) => put(x, y, x === 0 || x === 15 ? 0.5 : (x + y) % 8 === 0 || (x - y + 16) % 8 === 0 ? 0.6 : 1.05 + Math.sin(y * 0.4) * 0.08)); break;
    case 'water': fill((x, y) => put(x, y, n(0.08), 170)); break;
    case 'portal': fill((x, y) => put(x, y, 0.8 + Math.sin(x * 0.7 + Math.cos(y * 0.6) * 3) * 0.35)); break;
    case 'door': case 'door_top': fill((x, y) => { const f = x < 2 || x > 13 || y < 2 || y > 13 || x === 7 || x === 8 || (k === 'door' && (y === 7 || y === 8)); const hole = k === 'door_top' && !f && y > 4; put(x, y, (f ? 1.05 : 0.8) * n(0.07), hole ? 0 : 255); }); if (k === 'door') { put(12, 13, 1, 255, [200, 180, 110]); put(12, 12, 1, 255, [200, 180, 110]); } break;
    case 'ladder': clear(); fill((x, y) => { if (x === 2 || x === 3 || x === 12 || x === 13) put(x, y, n(0.12)); else if (y % 4 === 1 && x > 0) put(x, y, 1.08 * n(0.08)); }); break;
    case 'chest': fill((x, y) => put(x, y, (x < 1 || x > 14 || y < 1 || y > 14 || y === 9 ? 0.42 : y % 4 === 0 ? 0.82 : 1) * n(0.07))); break;
    case 'furnace': fill((x, y) => { const mouth = x > 3 && x < 12 && y > 1 && y < 7, slot = x > 3 && x < 12 && y > 9 && y < 13; put(x, y, (mouth ? 0.25 : slot ? 0.45 : x === 0 || y === 0 ? 0.75 : 1) * n(0.1)); }); break;
    case 'pillow': fill((x, y) => { const p = x > 1 && x < 14 && y > 5 && y < 14; put(x, y, n(0.06), 255, p ? [244, 242, 234] : c); }); break;
    case 'blades': clear(); for (let i = 0; i < 13; i++) { let x = 1 + R() * 14; const h = 6 + R() * 9, l = (R() - 0.5) * 0.5; for (let y = 0; y < h; y++) { put(Math.round(x), y, 0.7 + (y / h) * 0.5); x += l; } } break;
    case 'fern': clear(); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36; for (let r = 0; r < 14; r++) { const x = Math.round(7.5 + Math.sin(a) * r), y = Math.round(Math.cos(a) * r * (1 - Math.abs(a) * 0.1) - (r * r * Math.abs(a)) / 60); put(x, y, 0.72 + r * 0.03); if (r % 2 && r > 2) { put(x + 1, y, 0.95); put(x - 1, y, 0.85); } } } break;
    case 'cane': clear(); for (const x of [3, 4, 8, 12]) for (let y = 0; y < 16; y++) put(x, y, y % 5 === 0 ? 0.7 : 0.9 + (x % 3) * 0.08); break;
    case 'flower': clear(); { const g = [92, 140, 62]; for (let y = 0; y < 9; y++) put(7, y, 0.9, 255, g); put(5, 3, 1, 255, g); put(6, 2, 1, 255, g); put(9, 4, 1, 255, g); put(8, 3, 1, 255, g); for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) if (Math.abs(x) + Math.abs(y) < 4) put(7 + x, 11 + y, 0.88 + R() * 0.2 + y * 0.03); put(7, 11, 1, 255, [250, 210, 90]); put(8, 11, 1, 255, [236, 180, 70]); } break;
    case 'bloom': clear(); { const g = [84, 126, 60]; for (let i = 0; i < 48; i++) put((R() * 14 + 1) | 0, (R() * 14) | 0, 0.75 + R() * 0.4, 255, g); for (let i = 0; i < 15; i++) { const x = (R() * 13 + 1) | 0, y = (R() * 11 + 4) | 0; put(x, y, 1.06); put(x + 1, y, 0.92); put(x, y + 1, 1.12); } } break;
    case 'shroom': clear(); for (let y = 0; y < 5; y++) { put(7, y, 1, 255, [214, 200, 180]); put(8, y, 0.9, 255, [214, 200, 180]); } for (let x = 4; x < 12; x++) for (let y = 5; y < 9; y++) if (y < 8 || (x > 4 && x < 11)) put(x, y, 0.9 + R() * 0.2); break;
    case 'crystal': clear(); for (const [x, h] of [[4, 6], [6, 10], [8, 13], [10, 9], [12, 5]]) for (let y = 0; y < h; y++) { put(x, y, 0.8 + y * 0.03); put(x + 1, y, 1 + y * 0.02); } break;
    case 'lily': clear(); fill((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5); if (d < 7.3 && !(a > 0.5 && a < 1.0 && d > 1.5)) put(x, y, (d > 6 ? 0.8 : 1) * n(0.14)); }); break;
    case 'litter': clear(); for (let i = 0; i < 17; i++) { const x = (R() * 15) | 0, y = (R() * 15) | 0, m = 0.75 + R() * 0.5; put(x, y, m); put(x + 1, y, m * 0.9); put(x, y + 1, m * 1.05); } break;
    case 'petals': clear(); for (let i = 0; i < 9; i++) { const x = 1 + ((R() * 13) | 0), y = 1 + ((R() * 13) | 0); put(x, y, 1); put(x + 1, y, 0.92); put(x, y + 1, 1.06); put(x - 1, y - 1, 1, 255, [96, 140, 62]); } break;
    case 'vine': clear(); for (let i = 0; i < 6; i++) { let x = (R() * 16) | 0; for (let y = 15; y > R() * 5; y--) { put(x, y, 0.8 + R() * 0.4); if (R() < 0.45) put(x + 1, y, 0.8 + R() * 0.4); if (R() < 0.25) x += R() < 0.5 ? 1 : -1; } } break;
    default: fill((x, y) => put(x, y, n(0.1)));
  }
}
