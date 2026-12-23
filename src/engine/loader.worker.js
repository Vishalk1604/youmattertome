// Downloads the baked world and unpacks it off the main thread, so the page never freezes.
const gunzip = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
let F, OFF, SEC, H, inner = true;
function page(raw, pi) {
  const dv = new DataView(raw.buffer, raw.byteOffset), n = dv.getUint32(0, true), len = Array.from({ length: 10 }, (_, i) => dv.getUint32(4 + i * 4, true)); let o = 44; const st = len.map((l) => { const s = raw.subarray(o, o + l); o += l; return s; }), [cell, tl, th, off, tint, mrg, lf, sky, ao, rgb] = st, out = new Uint32Array(n * 16);
  let ic = 0, io = 0, it = 0, im = 0, is = 0, ia = 0, ir = 0, q = 0, pc = 0, pt = 0, ps = 255, pr = 0, pg = 0, pb = 0; const S4 = [0, 0, 0, 0], A4 = [0, 0, 0, 0], C4 = [0, 0, 0, 0], [SX, , SZ] = H.sec, W = 3 + H.ranges;
  for (let s = 0; s < SEC.length; s += W) { if (SEC[s + 1] !== pi) continue; const id = SEC[s], bx = (id % SX) * 2048 + 256, bz = (((id / SX) | 0) % SZ) * 2048 + 256, by = ((id / (SX * SZ)) | 0) * 2048 + 256; let cnt = 0; for (let k = 0; k < H.ranges; k++) cnt += SEC[s + 3 + k];
    for (let e = q + cnt; q < e; q++) {
      let dc = cell[ic++]; if (dc === 255) { dc = (cell[ic] << 8) | cell[ic + 1]; ic += 2; } pc = (pc + dc) & 4095; const t = tl[q] | (th[q] << 8), fo = t * 44, fl = F.u8[fo + 42], canon = fl & 64; let ox = bx + (pc & 15) * 128, oy = by + (pc >> 8) * 128, oz = bz + ((pc >> 4) & 15) * 128, tn = 0, mw = 1, mh = 1;
      if (fl & 128) { const k = (off[io] | (off[io + 1] << 8)) * 3; io += 2; ox += OFF[k]; oy += OFF[k + 1]; oz += OFF[k + 2]; } if (F.u8[fo + 43] & 1) { pt = (pt + tint[it++]) & 255; tn = pt; } if (canon) { const m = mrg[im++]; mw = (m >> 4) + 1; mh = (m & 15) + 1; }
      const f = lf[q]; ps = (ps + sky[is++]) & 255; S4[0] = ps; if (f & 1) { for (let v = 1; v < 4; v++) S4[v] = ps = (ps + sky[is++]) & 255; } else S4[1] = S4[2] = S4[3] = ps; if (f & 2) { A4[0] = ao[ia] & 15; A4[1] = ao[ia++] >> 4; A4[2] = ao[ia] & 15; A4[3] = ao[ia++] >> 4; } else A4[0] = A4[1] = A4[2] = A4[3] = 4;
      if (f & 4) { for (let v = 0; v < (f & 8 ? 4 : 1); v++) { pr = (pr + rgb[ir++]) & 255; pg = (pg + rgb[ir++]) & 255; pb = (pb + rgb[ir++]) & 255; C4[v] = pr | (pg << 7) | (pb << 14); } if (!(f & 8)) C4[1] = C4[2] = C4[3] = C4[0]; } else C4[0] = C4[1] = C4[2] = C4[3] = 0;
      const w = (v) => A4[v] * 40 + S4[v] + ((C4[v] & 127) + ((C4[v] >> 7) & 127)), rot = w(0) + w(2) < w(1) + w(3) ? 1 : 0, ax = ((F.u8[fo + 43] >> 1) & 7) >> 1, hi = (((fl & 7) << 15) | (((fl >> 3) & 7) << 18) | (tn << 21) | (canon ? 1 << 29 : 0) | ((f >> 4) << 30)) >>> 0, lay = F.u16[(fo >> 1) + 20]; let p = q * 16;
      for (let k = 0; k < 4; k++) { const v = (k + rot) & 3, b = (fo >> 1) + v * 3; let x = F.i16[b], y = F.i16[b + 1], z = F.i16[b + 2]; if (mw > 1) { if (ax === 2) z *= mw; else x *= mw; } if (mh > 1) { if (ax === 0) z *= mh; else y *= mh; }
        out[p++] = ((ox + x) | ((oz + z) << 16)) >>> 0; out[p++] = ((oy + y) | hi) >>> 0; const u = (fo >> 1) + 12 + v * 2; out[p++] = (F.u16[u] | (F.u16[u + 1] << 11) | (lay << 22)) >>> 0; out[p++] = (C4[v] | (A4[v] << 21) | (S4[v] << 24)) >>> 0; }
    } }
  return out;
}
async function run(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('The world file is missing (' + r.status + ')'); const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(); let buf = new Uint8Array(Math.max(total, 1 << 20)), n = 0, next = 0, base = 0, busy = Promise.resolve(), told = 0;
  const step = async (end) => { // unpack every part that has fully arrived
    if (!H && end >= 8) { const l = new DataView(buf.buffer).getUint32(4, true); if (end >= 8 + l) { H = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + l))); base = 8 + l; postMessage({ t: 'head', head: { ...H, chunks: undefined } }); } }
    while (H && next < H.chunks.length) { const [name, o, z] = H.chunks[next]; if (base + o + z > end) break; next++; const raw = await gunzip(buf.slice(base + o, base + o + z)); const ab = raw.buffer;
      if (name === 'faces') F = { u8: raw, u16: new Uint16Array(ab), i16: new Int16Array(ab) }; else if (name === 'offsets') OFF = new Int16Array(ab); else if (name === 'sections') { SEC = new Int32Array(ab); postMessage({ t: 'part', name, data: SEC.slice() }); }
      else if (/^p\d+$/.test(name)) { const i = +name.slice(1), v = page(raw, i); postMessage({ t: 'page', i, data: v }, [v.buffer]); } else postMessage({ t: 'part', name, data: raw }, [ab]); } };
  for (;;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > buf.length) { const b = new Uint8Array(Math.max(buf.length * 2, n + value.length)); b.set(buf.subarray(0, n)); buf = b; } buf.set(value, n); n += value.length; const e = n; const want = total || (H ? base + H.chunks.at(-1)[1] + H.chunks.at(-1)[2] : 0); if (want && e - told > want / 100) { told = e; postMessage({ t: 'load', v: Math.min(1, e / want) }); } busy = busy.then(() => step(e)); await busy; }
  await busy; await step(n); if (!H || next < H.chunks.length) throw new Error('The download stopped early'); postMessage({ t: 'done' });
}
onmessage = (e) => run(e.data.url).catch((x) => postMessage({ t: 'error', message: String(x?.message ?? x) }));
