// The music disk as the game shows an item: its small picture, one pixel thick. In her hand it is drawn over everything near, on its way through the air it is part of the world.
import { COMMON } from './shaders.js';
import { FS } from './things.js';
const VS = COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec3 aN; uniform vec4 uPut[3]; uniform sampler3D uVol; uniform vec3 uVolS; uniform mat4 uShM; out vec3 vP; out vec2 vUV; out vec4 vL; out vec3 vS; out vec3 vN;
void main(){vec4 p=vec4(aP,1.);vec3 w=vec3(dot(uPut[0],p),dot(uPut[1],p),dot(uPut[2],p)),n=normalize(vec3(dot(uPut[0].xyz,aN),dot(uPut[1].xyz,aN),dot(uPut[2].xyz,aN))),q=w+uCam;vP=w;vN=n;vUV=aUV;vL=textureLod(uVol,(q+vec3(0.,.3,0.))/uVolS,0.);vS=(uShM*vec4(q+n*.06,1.)).xyz;gl_Position=uVP*vec4(w,1.);}`;

export class DiskItem {
  constructor(r, life, sheet, pic) {
    this.life = life; const gl = r.gl, [sw, sh] = life.T.sheet, [X, Y, w, h] = life.T.pics[pic], solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && sheet[((Y + y) * sw + X + x) * 4 + 3] > 127, v = [], D = 0.5 / 16, quad = (n, ...c) => { for (const i of [0, 1, 2, 2, 3, 0]) v.push(...c[i], ...n); }, U = (x) => (X + x) / sw, V = (y) => (Y + y) / sh;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // every pixel is a little block; only the sides that show are made
      if (!solid(x, y)) continue; const a = x / w - 0.5, b = (x + 1) / w - 0.5, c = 0.5 - y / h, d = 0.5 - (y + 1) / h, q = [U(x + 0.5), V(y + 0.5)], side = (n, ...p) => quad(n, ...p.map((o) => [...o, ...q]));
      side([0, 0, 1], [a, d, D], [b, d, D], [b, c, D], [a, c, D]); side([0, 0, -1], [b, d, -D], [a, d, -D], [a, c, -D], [b, c, -D]); if (!solid(x - 1, y)) side([-1, 0, 0], [a, d, -D], [a, d, D], [a, c, D], [a, c, -D]); if (!solid(x + 1, y)) side([1, 0, 0], [b, d, D], [b, d, -D], [b, c, -D], [b, c, D]); if (!solid(x, y - 1)) side([0, 1, 0], [a, c, D], [b, c, D], [b, c, -D], [a, c, -D]); if (!solid(x, y + 1)) side([0, -1, 0], [a, d, -D], [b, d, -D], [b, d, D], [a, d, D]);
    }
    this.n = v.length / 8; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [[3, 0], [2, 12], [3, 20]].forEach(([s, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, 32, o); }); gl.bindVertexArray(null); this.put = new Float32Array(12); this.pose = null;
  }
  /** pose: { p: where, q: turn, size: blocks } or null when there is nothing to see */
  set(pose, hand) { this.pose = pose; this.hand = hand; }
  warm(r) { this.prog = r.prog('disk', VS, FS, { SOFT: r.q.soft, NOSUN: r.T.light === 'none' }); }
  draw(r, base) {
    if (!this.pose || !this.life.vol) return; const gl = r.gl, { p, q: [x, y, z, w], size: s } = this.pose, c = r.cam.p; this.put.set([s * (1 - 2 * (y * y + z * z)), s * 2 * (x * y - z * w), s * 2 * (x * z + y * w), p[0] - c[0], s * 2 * (x * y + z * w), s * (1 - 2 * (x * x + z * z)), s * 2 * (y * z - x * w), p[1] - c[1], s * 2 * (x * z - y * w), s * 2 * (y * z + x * w), s * (1 - 2 * (x * x + y * y)), p[2] - c[2]]);
    this.prog.use(base, { uSheet: this.life.sheet, uVol: this.life.vol, uVolS: this.life.volS, uPut: this.put, uShine: 0.1 }); gl.disable(gl.CULL_FACE); if (this.hand) gl.depthRange(0, 0.1); gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, this.n); gl.bindVertexArray(null); gl.depthRange(0, 1); r.world.calls++; r.world.tris += this.n / 3; // the first tenth of the depth belongs to her hand: walls never cut through it, and the smoothing knows that it moves with her
  }
}
