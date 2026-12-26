// Small moving things: flames, petals, leaves, fireflies, sparkles, smoke, mist and bubbles, with the game's own little pictures.
import { COMMON, SHADOW } from './shaders.js';

const VS = COMMON + `layout(location=0) in vec4 iP; layout(location=1) in vec4 iR; layout(location=2) in vec4 iC; layout(location=3) in vec4 iX; uniform sampler3D uVol; uniform vec3 uVolS,uRight,uUp; uniform mat4 uShM; out vec2 vUV; out vec4 vC; out vec3 vP; out vec3 vS; out vec4 vL; flat out vec3 vX;
void main(){float cx=(gl_VertexID==1||gl_VertexID==3)?1.:-1.,cy=gl_VertexID>1?1.:-1.,s=sin(iX.x),c=cos(iX.x);vec2 k=vec2(cx*c-cy*s,cx*s+cy*c)*iP.w;vec3 w=iP.xyz-uCam+uRight*k.x+uUp*k.y;vUV=iR.xy+iR.zw*vec2(cx*.5+.5,.5-cy*.5);vC=iC;vX=iX.yzw;vP=w;vL=textureLod(uVol,iP.xyz/uVolS,0.);vS=(uShM*vec4(iP.xyz,1.)).xyz;gl_Position=uVP*vec4(w,1.);}`;
const FS = COMMON + SHADOW + `uniform sampler2D uSheet,uDepth; uniform vec2 uRes; uniform vec4 uProj; in vec2 vUV; in vec4 vC; in vec3 vP; in vec3 vS; in vec4 vL; flat in vec3 vX; layout(location=0) out vec4 o;
float zl(float d){return uProj.w/(d*2.-1.+uProj.z);}
void main(){vec4 t=textureLod(uSheet,vUV,0.);
#ifdef CUT
 if(t.a<.4)discard;float a=1.;
#else
 float a=t.a*vC.a;if(a<.004)discard;if(vX.z>.0){float g=zl(textureLod(uDepth,gl_FragCoord.xy/uRes,0.).r)-zl(gl_FragCoord.z);a*=clamp(g*vX.z,0.,1.);}a*=clamp((length(vP)-.25)*2.5,0.,1.);
#endif
 vec3 alb=t.rgb*vC.rgb;float sh=0.;
#ifndef NOSUN
 if(vX.x<2.)sh=shadow(vS,.5);
#endif
 float s2=vL.a*vL.a;vec3 c;if(vX.y>1.5){float th=pow(max(dot(normalize(vP),uLDir),0.),3.);c=alb*uLCol*sh*(.12+1.1*th);}else c=alb*(uLCol*.75*sh+mix(uAmbLow,uAmb,.7)*s2+vL.rgb*vL.rgb*vL.rgb*24.*uLamp+.004)*step(vX.x,1.99)+alb*vX.x;
#ifdef CUT
 o=vec4(haze(c,vP),1.);
#else
 if(vX.y>.5)o=vec4(c*a*exp(-length(vP)*.006),0.);else o=vec4(haze(c,vP)*a,a);
#endif
}`;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), lin = (c) => c.map((v) => (v / 255) ** 2.2), { sin, cos, max, min, floor, PI, exp } = Math;
//            reach, starts per source each second, most at once
const SRC = { 0: [38, 0.13, 170], 1: [26, 0.8, 40], 2: [300, 2.4, 60], 3: [46, 0.9, 70], 4: [40, 0.16, 70], 5: [22, 2.5, 40], 6: [22, 1.6, 90], 7: [11, 9, 40], 8: [24, 5, 50], 9: [40, 0.10, 30], 10: [44, 0.9, 130], 11: [32, 0.012, 100], 12: [24, 0.10, 26] };
export class Particles {
  constructor(r, life, T, flames, emit, tints) {
    this.r = r; this.life = life; this.t = 0; const gl = r.gl, [sw, sh] = T.sheet; this.pic = {}; for (const [k, l] of Object.entries(T.sprites)) this.pic[k] = l.map((i) => { const [x, y, w, h] = T.pics[i]; return [x / sw, y / sh, w / sw, h / sh]; });
    this.flames = flames; this.emit = emit; this.n = emit.length >> 2; this.tint = (i) => lin([tints[i * 3], tints[i * 3 + 1], tints[i * 3 + 2]]); this.near = {}; this.debt = {}; for (const k in SRC) { this.near[k] = []; this.debt[k] = 0; } this.all = []; this.count = {}; this.scan = 0;
    this.max = 1100; this.cut = this.#batch(gl); this.soft = this.#batch(gl); this.see = { draw: (q, base) => this.#draw(q, base, this.soft, this.pSoft) };
  }
  #batch(gl) { const vao = gl.createVertexArray(), b = gl.createBuffer(), d = new Float32Array(this.max * 16); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, b, d, n: 0 }; }
  warm(r) { const no = r.T.light === 'none'; this.pCut = r.prog('bits', VS, FS, { CUT: true, NOSUN: no }); this.pSoft = r.prog('bitsSoft', VS, FS, { NOSUN: no }); }
  put(b, x, y, z, size, uv, c, a, roll, glow, add, fade) { if (b.n >= this.max) return; const o = b.n++ * 16, d = b.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = uv[0]; d[o + 5] = uv[1]; d[o + 6] = uv[2]; d[o + 7] = uv[3]; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = a; d[o + 12] = roll; d[o + 13] = glow; d[o + 14] = add; d[o + 15] = fade; }
  /** what fills a place: 0 air, 1 something solid, 2 water */
  cell(x, y, z) { const m = this.life.map, [W, H, D] = m.size, X = floor(x), Y = floor(y), Z = floor(z); if (X < 0 || Y < 0 || Z < 0 || X >= W || Y >= H || Z >= D) return 0; const v = m.grid[(Y * D + Z) * W + X]; if (v === 255) return 2; if (v === 0 || v === 254) return 0; if (m.full[v]) return 1; const fx = (x - X) * 16, fy = (y - Y) * 16, fz = (z - Z) * 16; for (const b of m.shapes[v] ?? []) if (fx >= b[0] && fx <= b[3] && fz >= b[2] && fz <= b[5] && fy >= b[1] && fy <= b[4]) return 1; return 0; }
  add(k, x, y, z, o) { const p = { k, x, y, z, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: 0.1, roll: 0, spin: 0, q: rnd(100), c: [1, 1, 1], ...o }; this.all.push(p); this.count[k] = (this.count[k] ?? 0) + 1; return p; }
  /** things that happen because of her: hearts for a stroked animal, a splash, bubbles from her breath */
  burst(what, x, y, z) {
    if (what === 'hearts') for (let i = 0; i < 6; i++) this.add('heart', x + rnd(-0.35, 0.35), y + rnd(0, 0.5), z + rnd(-0.35, 0.35), { vy: rnd(0.35, 0.8), life: rnd(0.8, 1.3), s: rnd(0.09, 0.15), t: -i * 0.07 });
    if (what === 'note') this.add('note', x, y, z, { vx: rnd(-0.12, 0.12), vz: rnd(-0.12, 0.12), vy: rnd(0.42, 0.6), life: rnd(1.6, 2.4), s: rnd(0.12, 0.17), c: lin([[246, 158, 184], [255, 226, 176], [205, 172, 246], [168, 226, 196], [246, 196, 112]][floor(rnd(5))]) });
    if (what === 'splash') for (let i = 0; i < 34; i++) { const a = rnd(6.28), v = rnd(0.6, 2.4); this.add('drop', x + cos(a) * 0.3, y, z + sin(a) * 0.3, { vx: cos(a) * v, vz: sin(a) * v, vy: rnd(1.4, 4.2), life: rnd(0.5, 0.9), s: rnd(0.02, 0.05) }); }
    if (what === 'ripple') for (let i = 0; i < 5; i++) { const a = rnd(6.28); this.add('drop', x + cos(a) * 0.25, y, z + sin(a) * 0.25, { vx: cos(a) * 0.7, vz: sin(a) * 0.7, vy: rnd(0.7, 1.4), life: 0.4, s: rnd(0.015, 0.03) }); }
    if (what === 'breath') for (let i = 0; i < 7; i++) this.add('bubble', x + rnd(-0.15, 0.15), y + rnd(-0.1, 0.1), z + rnd(-0.15, 0.15), { vy: rnd(0.6, 1.1), life: rnd(1.4, 3), s: rnd(0.02, 0.05), t: -i * 0.09 });
    if (what === 'dust') for (let i = 0; i < 6; i++) { const a = rnd(6.28); this.add('puff', x + cos(a) * 0.2, y + 0.05, z + sin(a) * 0.2, { vx: cos(a) * 0.4, vz: sin(a) * 0.4, vy: 0.15, life: rnd(0.4, 0.7), s: rnd(0.04, 0.08), c: [0.42, 0.36, 0.28] }); }
  }
  start(type, x, y, z, d) {
    const r = this.r, dark = r.T.night > 0.5; switch (type) {
      case 0: this.add(0, x + rnd(-0.5, 0.5), y, z + rnd(-0.5, 0.5), { vy: -0.2, life: rnd(11, 17), s: d ? rnd(0.075, 0.115) : rnd(0.052, 0.082), pic: this.pic[d ? 'pale' : 'petal'][floor(rnd(12))], roll: rnd(6.28), spin: rnd(-2.2, 2.2), fall: rnd(0.45, 0.8), c: d ? [0.82, 0.84, 0.8] : [1, 1, 1] }); break;
      case 11: this.add(11, x + rnd(-0.5, 0.5), y, z + rnd(-0.5, 0.5), { vy: -0.2, life: rnd(11, 16), s: rnd(0.075, 0.12), pic: this.pic.leaf[floor(rnd(12))], roll: rnd(6.28), spin: rnd(-2.6, 2.6), fall: rnd(0.55, 0.95), c: this.tint(d) }); break;
      case 1: this.add(1, x, y, z, { vy: rnd(0.35, 0.6), vx: rnd(-0.05, 0.05), vz: rnd(-0.05, 0.05), life: rnd(0.7, 1.4), s: rnd(0.045, 0.085), c: Array(3).fill(rnd(0.02, 0.07)) }); break;
      case 2: this.add(2, x + rnd(-0.3, 0.3), y, z + rnd(-0.3, 0.3), { vy: rnd(1.1, 1.5), life: rnd(5, 8), s: rnd(0.3, 0.6), pic: this.pic.big[floor(rnd(12))], c: [0.6, 0.58, 0.56] }); break;
      case 3: { const a = rnd(6.28), v = rnd(0.02, 0.16); this.add(3, x + rnd(-0.12, 0.12), y + rnd(-0.5, 0.2), z + rnd(-0.12, 0.12), { vx: cos(a) * v, vz: sin(a) * v, vy: rnd(-0.32, -0.04), life: rnd(2.4, 3.8), s: rnd(0.05, 0.095) }); break; }
      case 4: if (dark) this.add(4, x + rnd(-2.2, 2.2), y + rnd(0, 1.6), z + rnd(-2.2, 2.2), { life: rnd(7, 13), s: rnd(0.028, 0.042), vx: rnd(-0.3, 0.3), vz: rnd(-0.3, 0.3), vy: rnd(-0.05, 0.12) }); break;
      case 5: this.add(5, x + rnd(-4, 4), y - rnd(0, 6), z + rnd(-4, 4), { vy: rnd(-0.3, -0.1), life: rnd(4, 8), s: rnd(0.018, 0.035), c: [0.09, 0.22, 0.045] }); break;
      case 6: if (r.dive) this.add('bubble', x + rnd(-0.4, 0.4), y, z + rnd(-0.4, 0.4), { vy: rnd(1.2, 2.2), life: rnd(2, 5), s: rnd(0.03, 0.075) }); break;
      case 7: { const a = rnd(6.28), l = rnd(1.6, 2.6); this.add(7, x, y, z, { ox: cos(a) * l, oy: rnd(-0.6, 0.9), oz: sin(a) * l, life: rnd(1.5, 2.2), s: rnd(0.045, 0.07), pic: this.pic.glyph[floor(rnd(26))] }); break; }
      case 8: this.add(8, x, y, z, { ox: rnd(-1.4, 1.4), oy: rnd(-0.9, 0.9), oz: rnd(-1.4, 1.4), life: rnd(2, 3), s: rnd(0.04, 0.09), pic: this.pic.smoke[floor(rnd(8))], c: [0.35 * rnd(0.6, 1), 0.05, 0.8 * rnd(0.6, 1)] }); break;
      case 9: this.add(9, x + rnd(-0.4, 0.4), y, z + rnd(-0.4, 0.4), { vx: rnd(-0.6, 0.6), vz: rnd(-0.6, 0.6), vy: rnd(2, 4), life: rnd(0.8, 1.6), s: rnd(0.06, 0.13) }); break;
      case 10: this.add(10, x + rnd(-0.6, 0.6), y + rnd(0, 0.3), z + rnd(-0.6, 0.6), rnd() < 0.55 ? { vx: rnd(-0.25, 0.25), vz: rnd(-0.25, 0.25), vy: rnd(0.08, 0.3), life: rnd(1.6, 3), s: rnd(0.22, 0.5), mist: 1 } : { vx: rnd(-0.9, 0.9), vz: rnd(-0.9, 0.9), vy: rnd(1, 2.4), life: rnd(0.35, 0.7), s: rnd(0.015, 0.04) }); break;
      case 12: this.add(12, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.3), z + rnd(-0.3, 0.3), { life: rnd(0.9, 1.6), s: rnd(0.035, 0.065), vy: 0.05, c: lin([232, 190, 255]) }); break;
    }
  }
  update(dt, eye) {
    const t = (this.t += dt), r = this.r, more = r.q.bits ?? 1; if ((this.scan -= dt) < 0) { this.scan = 0.45; const e = this.emit, a = eye[0] * 16, b = eye[1] * 16, c = eye[2] * 16; for (const k in SRC) this.near[k].length = 0; for (let i = 0; i < this.n; i++) { const o = i * 4, k = e[o] & 255, R = SRC[k][0] * 16, x = e[o + 1] - a, y = e[o + 2] - b, z = e[o + 3] - c; if (x * x + y * y + z * z < R * R) this.near[k].push(i); } }
    for (const k in SRC) { const [R, rate, cap] = SRC[k], l = this.near[k], id = k === '6' ? 'bubble' : k; if (!l.length) continue; this.debt[k] = min(4, this.debt[k] + min(l.length * rate, cap * 0.22) * dt * more); while (this.debt[k] >= 1) { this.debt[k]--; if ((this.count[id] ?? 0) >= cap * more) continue; const i = l[floor(rnd(l.length))] * 4, e = this.emit, x = e[i + 1] / 16, y = e[i + 2] / 16, z = e[i + 3] / 16, d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (k !== '2' && rnd() < d / R - 0.25) continue; this.start(+k, x, y, z, e[i] >> 8); } }
    // specks in the water round her, dust in the sunlight
    const want = r.dive ? 90 : r.T.light === 'sun' ? 70 : 0, kind = r.dive ? 'speck' : 'mote'; for (let i = 0; i < 3 && (this.count[kind] ?? 0) < want * more; i++) { const R = r.dive ? 7 : 9, x = eye[0] + rnd(-R, R), y = eye[1] + rnd(-3, 4), z = eye[2] + rnd(-R, R); if (this.cell(x, y, z) === (r.dive ? 2 : 0)) this.add(kind, x, y, z, { life: rnd(3, 7), s: r.dive ? rnd(0.008, 0.02) : rnd(0.007, 0.014), vx: rnd(-0.08, 0.08), vy: rnd(-0.05, 0.05), vz: rnd(-0.08, 0.08) }); }
    const wx = 0.38 * sin(t * 0.13) + 0.24 * sin(t * 0.31 + 1), wz = 0.30 * cos(t * 0.11 + 2) + 0.24 * sin(t * 0.27), A = this.all; this.cut.n = this.soft.n = 0; let n = 0;
    for (let i = 0; i < A.length; i++) { const p = A[i]; p.t += dt; if (p.t < 0) { A[n++] = p; continue; } if (p.t >= p.life || this.step(p, dt, t, wx, wz, eye)) { this.count[p.k]--; continue; } A[n++] = p; } A.length = n; this.lights(eye, t); for (const q of this.letters ?? []) { const y = q.p[1] + 0.09 * sin(t * 1.4 + q.p[0]); this.put(this.soft, q.p[0], y, q.p[2], 0.17 + 0.012 * sin(t * 3), this.pic.heart[0], [1, 1, 1], 1, 0.08 * sin(t), 0.7, 0, 0); this.put(this.soft, q.p[0], y, q.p[2], 0.62, this.pic.soft[0], [1, 0.42, 0.5], 0.32, 0, 1, 1, 0); }
  }
  step(p, dt, t, wx, wz, eye) { // move one and hand it to the graphics card; true when it is over
    const a = p.t / p.life, P = this.pic, C = this.cut, S = this.soft; switch (p.k) {
      case 0: case 11: { if (p.rest === undefined) { const g = min(p.t / 3, 1), nx = p.x + (wx * g + sin(p.t * 1.3 + p.q) * 0.42) * dt, nz = p.z + (wz * g + cos(p.t * 1.1 + p.q * 2) * 0.42) * dt, vy = -p.fall * (0.55 + 0.45 * g) * (1 + 0.35 * sin(p.t * 2.3 + p.q)), ny = p.y + vy * dt, c = this.cell(nx, ny, nz); if (c) { if (c === 2) { p.rest = p.t; p.sea = 1; p.y = floor(ny) + 0.90; p.life = p.t + rnd(5, 9); } else if (p.t < 0.3) { p.y -= 0.6 * dt; } else { p.rest = p.t; p.y = p.y + 0.012; p.life = p.t + rnd(1.5, 3); } } else { p.x = nx; p.y = ny; p.z = nz; p.roll += p.spin * dt; } } else if (p.sea) { p.x += wx * 0.2 * dt; p.z += wz * 0.2 * dt; if (this.cell(p.x, p.y - 0.4, p.z) !== 2) return true; } const s = p.s * min(1, p.t * 4, (p.life - p.t) * 1.6); this.put(C, p.x, p.y, p.z, s, p.pic, p.c, 1, p.roll, 0, 0, 0); break; }
      case 1: p.x += (p.vx + wx * 0.12) * dt; p.y += p.vy * dt; p.z += (p.vz + wz * 0.12) * dt; this.put(S, p.x, p.y, p.z, p.s * min(1, a * 6), P.smoke[7 - min(7, floor(a * 8))], p.c, 0.5 * (1 - a), 0, 0, 0, 0); break;
      case 2: p.x += (wx * 0.8 + 0.05 * sin(p.t + p.q)) * dt; p.z += wz * 0.8 * dt; p.y += p.vy * dt; this.put(S, p.x, p.y, p.z, p.s * (1 + a * 2.2), p.pic, p.c, 0.55 * min(1, p.t * 2) * (1 - a) ** 1.3, 0, 0, 0, 0.8); break;
      case 3: { p.vy -= 0.05 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = a > 0.5 ? 1 - (a - 0.5) * 2 : 1, tw = 0.75 + 0.25 * sin(t * 11 + p.q); this.put(S, p.x, p.y, p.z, p.s, P.glitter[7 - min(7, floor(a * 8))], [1, 1 - 0.14 * a, 1 - 0.34 * a], k * tw, 0, 2.6, 1, 0); break; }
      case 4: { const k = min(1, p.t, p.life - p.t); p.vx += (rnd(-1, 1) - p.vx * 0.6) * dt * 1.6; p.vz += (rnd(-1, 1) - p.vz * 0.6) * dt * 1.6; p.vy += (rnd(-1, 1) * 0.6 - p.vy) * dt * 1.4; const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt; if (this.cell(nx, ny, nz)) { p.vx *= -1; p.vz *= -1; p.vy = Math.abs(p.vy) + 0.05; } else { p.x = nx; p.y = ny; p.z = nz; } const b = k * max(0, 0.35 + 0.75 * sin(p.t * 1.9 + p.q)) ** 1.2, c = [0.86, 1, 0.22]; this.put(S, p.x, p.y, p.z, p.s, P.firefly[0], [1, 1, 1], min(1, b * 1.6), 0, 5, 1, 0); this.put(S, p.x, p.y, p.z, p.s * 7, P.soft[0], c, b * 0.22, 0, 2.2, 1, 0); break; }
      case 5: p.x += (sin(p.t + p.q) * 0.15 + wx * 0.2) * dt; p.z += (cos(p.t * 0.8 + p.q) * 0.15 + wz * 0.2) * dt; p.y += p.vy * dt; this.put(S, p.x, p.y, p.z, p.s, P.smoke[1], p.c, min(1, p.t, p.life - p.t), 0, 0.25, 0, 0); break;
      case 'bubble': { p.x += sin(p.t * 5 + p.q) * 0.12 * dt; p.z += cos(p.t * 4.4 + p.q) * 0.12 * dt; p.y += p.vy * dt; if (p.pop) { const f = floor((p.t - p.pop) * 22); if (f > 4) return true; this.put(S, p.x, p.y, p.z, p.s * 1.5, P.pop[f], [0.9, 1, 1], 0.9, 0, 0.1, 0, 0); break; } if (this.cell(p.x, p.y + 0.12, p.z) !== 2) { p.pop = p.t; p.life = p.t + 1; } this.put(S, p.x, p.y, p.z, p.s, P.bubble[0], [0.9, 1, 1], min(1, p.t * 6) * 0.9, 0, 0.12, 0, 0); break; }
      case 7: { const k = (1 - a) ** 1.0, e = k * k; this.put(S, p.x + p.ox * k, p.y + p.oy * k - (1 - e) * 0.35 + 0.2 * sin(a * PI), p.z + p.oz * k, p.s, p.pic, [0.62, 0.55, 0.9], min(1, p.t * 4), 0, 0.9, 0, 0); break; }
      case 8: { const k = 1 - a, e = k * k * (3 - 2 * k); this.put(S, p.x + p.ox * e, p.y + p.oy * e + (1 - k) * 0.2, p.z + p.oz * e, p.s * (0.4 + 0.6 * a), p.pic, p.c, 1, 0, 1.3, 0, 0); break; }
      case 9: p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.vy < 0 && this.cell(p.x, p.y, p.z) === 1) return true; this.put(S, p.x, p.y, p.z, p.s * (1 - a * a), P.lava[0], [1, 0.75, 0.5], 1, 0, 5, 0, 0); break;
      case 10: if (p.mist) { p.x += (p.vx + wx * 0.3) * dt; p.y += p.vy * dt; p.z += (p.vz + wz * 0.3) * dt; this.put(S, p.x, p.y, p.z, p.s * (1 + a * 1.3), P.soft[0], [0.86, 0.94, 1], 0.17 * min(1, p.t * 3) * (1 - a), 0, 0, 0, 1.6); break; } // falls through for drops
      case 'drop': p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.put(S, p.x, p.y, p.z, p.s, P.smoke[1], [0.55, 0.78, 1], 0.75 * (1 - a), 0, 0.02, 0, 0); break;
      case 12: this.put(S, p.x, p.y + p.vy * p.t, p.z, p.s * sin(a * PI), P.glitter[min(7, floor(a * 8))], p.c, 0.8, 0, 1 + this.r.T.lamp * 3, 1, 0); break;
      case 'heart': p.y += p.vy * dt; p.vy *= exp(-dt * 1.6); this.put(S, p.x, p.y, p.z, p.s * min(1, p.t * 7), P.heart[0], [1, 1, 1], min(1, (p.life - p.t) * 3), 0.12 * sin(p.t * 5 + p.q), 0.55, 0, 0); break;
      case 'note': p.x += (p.vx + 0.16 * sin(p.t * 2.6 + p.q)) * dt; p.z += (p.vz + 0.16 * cos(p.t * 2.2 + p.q)) * dt; p.y += p.vy * dt; p.vy *= exp(-dt * 0.35); this.put(S, p.x, p.y, p.z, p.s * min(1, p.t * 5), P.note[0], p.c, min(1, (p.life - p.t) * 1.6), 0.14 * sin(p.t * 3 + p.q), 0.8, 0, 0); break;
      case 'puff': p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.put(S, p.x, p.y, p.z, p.s, P.smoke[7 - min(7, floor(a * 8))], p.c, 0.5 * (1 - a), 0, 0, 0, 0); break;
      case 'speck': p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!this.r.dive) return true; this.put(S, p.x, p.y, p.z, p.s, P.smoke[0], [0.5, 0.72, 0.85], 0.6 * min(1, p.t, p.life - p.t), 0, 0.06 + 0.3 * (1 - this.r.T.night), 0, 0); break;
      case 'mote': if (this.r.dive || Math.abs(p.x - eye[0]) > 12 || Math.abs(p.z - eye[2]) > 12) return true; p.x += (p.vx + wx * 0.25 + sin(p.t * 0.7 + p.q) * 0.06) * dt; p.y += (p.vy + sin(p.t * 0.9 + p.q) * 0.04) * dt; p.z += (p.vz + wz * 0.25) * dt; this.put(S, p.x, p.y, p.z, p.s, P.soft[0], [1, 0.93, 0.8], 0.75 * min(1, p.t, p.life - p.t) * (0.6 + 0.4 * sin(p.t * 3 + p.q)), 0, 0, 2, 0); break;
    } return false;
  }
  lights(eye, t) { // each wick carries a pair of overlapping flames that keep starting anew, like in the game
    const f = this.flames, P = this.pic; for (let i = 0; i < f.length; i += 4) { const x = f[i] / 16, y = f[i + 1] / 16, z = f[i + 2] / 16, d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (d > 90) continue; const k = f[i + 3], pic = (k === 2 ? P.soul_fire_flame : k === 3 ? P.copper_fire_flame : P.flame)[0], big = k ? 0.165 : 0.088; for (let q = 0; q < 2; q++) { const T = 0.85 + 0.12 * q, u = t / T + i * 0.37 + q * 0.5, n = floor(u), a = u - n, h = Math.abs(sin(n * 12.9898 + i * 7.233 + q * 3.1)) * 43758.5 % 1, s = big * (0.72 + 0.34 * h) * (1 - a * a * 0.5); this.put(this.cut, x + (h - 0.5) * 0.02, y + s * 0.35 + a * 0.02, z + (((h * 7) % 1) - 0.5) * 0.02, s, pic, [1, 1, 1], 1, 0, 2.6 + this.r.T.lamp * 5, 0, 0); } }
  }
  #draw(r, base, b, p) { if (!b.n || !this.life.vol) return; const gl = r.gl, [x, y] = [r.cam.yaw, r.cam.pitch], V = r.viewR; p.use(base, { uSheet: this.life.sheet, uVol: this.life.vol, uVolS: this.life.volS, uRight: [V[0], V[4], V[8]], uUp: [V[1], V[5], V[9]], uDepth: r.copy.depth }); gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.d, 0, b.n * 16); gl.disable(gl.CULL_FACE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n); gl.bindVertexArray(null); r.world.calls++; r.world.tris += b.n * 2; }
  draw(r, base) { this.#draw(r, base, this.cut, this.pCut); }
}
