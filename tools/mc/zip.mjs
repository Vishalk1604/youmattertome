// Small read-only zip and png readers, so the tools need no extra packages.
import fs from 'node:fs';
import zlib from 'node:zlib';

export class Zip {
  constructor(file) {
    this.b = fs.readFileSync(file); const b = this.b; this.map = new Map();
    let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
    let n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16);
    for (let i = 0; i < n; i++) {
      const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), name = b.toString('utf8', p + 46, p + 46 + nl);
      this.map.set(name, { m: b.readUInt16LE(p + 10), c: b.readUInt32LE(p + 20), o: b.readUInt32LE(p + 42) }); p += 46 + nl + xl + cl;
    }
  }
  has(n) { return this.map.has(n); }
  read(n) { const e = this.map.get(n); if (!e) return null; const b = this.b, s = e.o + 30 + b.readUInt16LE(e.o + 26) + b.readUInt16LE(e.o + 28), d = b.subarray(s, s + e.c); return e.m ? zlib.inflateRawSync(d) : d; }
}

/** decode any 1-8 bit png into { w, h, d: RGBA bytes } */
export function png(b) {
  let p = 8, w = 0, h = 0, bits = 8, type = 6, inter = 0, pal = null, trns = null; const idat = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); p += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bits = d[8]; type = d[9]; inter = d[12]; } else if (t === 'PLTE') pal = d; else if (t === 'tRNS') trns = d; else if (t === 'IDAT') idat.push(d); else if (t === 'IEND') break;
  }
  if (inter) throw new Error('interlaced png'); const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], raw = zlib.inflateSync(Buffer.concat(idat)), bpp = Math.max(1, (ch * bits) >> 3), line = Math.ceil((w * ch * bits) / 8), out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(line);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], s = new Uint8Array(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)));
    for (let i = 0; i < line; i++) { const a = i >= bpp ? s[i - bpp] : 0, u = prev[i], c = i >= bpp ? prev[i - bpp] : 0; let v = 0; if (f === 1) v = a; else if (f === 2) v = u; else if (f === 3) v = (a + u) >> 1; else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } s[i] = (s[i] + v) & 255; }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, g = (k) => (bits === 8 ? s[x * ch + k] : bits === 16 ? s[(x * ch + k) * 2] : (s[(x * bits) >> 3] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1)), mx = (1 << Math.min(bits, 8)) - 1;
      if (type === 3) { const i = g(0); out[o] = pal[i * 3]; out[o + 1] = pal[i * 3 + 1]; out[o + 2] = pal[i * 3 + 2]; out[o + 3] = trns && i < trns.length ? trns[i] : 255; } else if (type === 0) { const v = bits >= 8 ? g(0) : Math.round((g(0) * 255) / mx); out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = trns && trns.readUInt16BE(0) === g(0) ? 0 : 255; } else if (type === 4) { out[o] = out[o + 1] = out[o + 2] = g(0); out[o + 3] = g(1); } else { out[o] = g(0); out[o + 1] = g(1); out[o + 2] = g(2); out[o + 3] = type === 6 ? g(3) : 255; }
    }
    prev = s;
  }
  return { w, h, d: out };
}
/** write RGBA bytes as a png */
export function writePng(file, w, h, d) {
  const crcT = writePng.t ??= Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; const raw = Buffer.alloc(h * (w * 4 + 1)); for (let y = 0; y < h; y++) Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
