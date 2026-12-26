// The two of them, wherever they stand or sit in the world. rig.js moves the bones, the graphics card moves the corners.
import { texture, bind } from './gl.js';
import { COMMON } from './shaders.js';
import { FS, DF } from './things.js';
import { BONES } from './rig.js';
import { group } from './scenes.js';

const BONE = `layout(location=0) in ivec4 aP; uniform sampler2D uBones; uniform vec4 uPut[3]; uniform int uWho; uniform mat4 uShM; vec4 B[3]; vec3 A[3];
void bone(){for(int k=0;k<3;k++)B[k]=texelFetch(uBones,ivec2(aP.w*3+k,uWho),0);} vec3 place(vec3 q){vec4 p=vec4(q,1.);p=vec4(dot(B[0],p),dot(B[1],p),dot(B[2],p),1.);return vec3(dot(uPut[0],p),dot(uPut[1],p),dot(uPut[2],p));}`;
const VS = COMMON + BONE + `layout(location=1) in vec2 aUV; layout(location=2) in vec3 aN; uniform sampler3D uVol; uniform vec3 uVolS; out vec3 vP; out vec2 vUV; out vec4 vL; out vec3 vS; out vec3 vN;
void main(){bone();vec3 w=place(vec3(aP.xyz)/512.),m=vec3(dot(B[0].xyz,aN),dot(B[1].xyz,aN),dot(B[2].xyz,aN)),n=normalize(vec3(dot(uPut[0].xyz,m),dot(uPut[1].xyz,m),dot(uPut[2].xyz,m))+1e-6),q=w+uCam;vP=w;vN=n;vUV=aUV;vL=textureLod(uVol,(q+n*.5+vec3(0.,.3,0.))/uVolS,0.);vS=(uShM*vec4(q+n*.06,1.)).xyz;gl_Position=uVP*vec4(w,1.);}`;
// in the shadow map a head that moves a lot is drawn smaller, otherwise its old shadow would fall on its own face
const DV = BONE + `uniform float uHead; void main(){bone();vec3 q=vec3(aP.xyz)/512.;if(aP.w==65)q=(q-vec3(0.,4.,0.))*uHead+vec3(0.,4.,0.);gl_Position=vec4((uShM*vec4(place(q),1.)).xyz*2.-1.,1.);}`;
const FAR = 170;

const DAN = `uniform vec4 uDan; void main(){bone();vec3 s=(uShM*vec4(place(vec3(aP.xyz)/512.),1.)).xyz;gl_Position=vec4((s.xy-uDan.xy)*uDan.zw*2.,s.z*2.-1.,1.);}`, ROOM = 2.7; // how far from the middle the dance and its shadow reach, in blocks

export class Couple {
  constructor(r, life, list, corners) {
    this.life = life; this.alive = true; this.t = 0; const gl = r.gl; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.SHORT, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.world.ib); gl.bindVertexArray(null);
    this.bones = new Float32Array(BONES * 12 * list.length); this.tex = texture(gl, { w: BONES * 3, h: list.length, fmt: r.f.f32, filter: 'nearest', data: this.bones }); this.gl = gl;
    this.who = list.map((a, i) => { const y = (-a.yaw * Math.PI) / 180, k = a.scale / 16, s = Math.sin(y) * k, c = Math.cos(y) * k; return { ...a, i, bones: this.bones.subarray(i * BONES * 12, (i + 1) * BONES * 12), put: new Float32Array([c, 0, s, a.at[0], 0, k, 0, a.at[1], -s, 0, c, a.at[2]]), mid: [a.at[0], a.at[1] + 1, a.at[2]], wide: a.scene === 'song' ? 3 : 1.6 }; });
    this.music = { song: -1, before: -1, over: 1 }; // for the dance: the second in the song (-1 is silence), that of the round before it, and how far to change over
    this.groups = []; for (const a of this.who) { if (this.groups.some((g) => g.who.includes(a))) continue; const who = a.scene ? this.who.filter((b2) => b2.scene === a.scene && b2.at.join() === a.at.join()) : [a]; this.groups.push({ who, play: group(who), wait: 0 }); } for (const g of this.groups) this.#move(g);
  }
  #move(g) { const gl = this.gl; g.play(this.t, this.music); gl.bindTexture(gl.TEXTURE_2D, this.tex.id); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const a of g.who) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a.i, BONES * 3, 1, gl.RGBA, gl.FLOAT, a.bones); }
  /** close by they move with every picture, from afar less often, out of sight not at all */
  update(dt, eye) { this.t += dt; for (const g of this.groups) { const m = g.who[0].mid, d = (g.dist = Math.hypot(m[0] - eye[0], m[1] - eye[1], m[2] - eye[2])); g.wait -= dt; if (d > FAR || !g.seen || g.wait > 0) continue; g.wait = d < (this.music.song >= 0 && g.who[0].scene === 'song' ? 60 : 24) ? 0 : d < 60 ? 0.05 : 0.15; this.#move(g); } for (const g of this.groups) g.seen = false; }
  warm(r) { const no = r.T.light === 'none'; this.prog = r.prog('couple', VS, FS, { SOFT: r.q.soft, NOSUN: no }); this.pd = r.prog('coupleDepth', DV, DF); this.pc = r.prog('coupleCast', BONE + DAN, DF); }
  #each(p, cam, want) { const gl = this.gl, m = new Float32Array(12); gl.bindVertexArray(this.vao); for (const g of this.groups) for (const a of g.who) { if (!want(a, g)) continue; m.set(a.put); m[3] -= cam[0]; m[7] -= cam[1]; m[11] -= cam[2]; p.set({ uPut: m, uWho: a.i, uHead: a.solo === 'draw' ? 0.7 : 1 }); gl.drawElements(gl.TRIANGLES, (a.n / 4) * 6, gl.UNSIGNED_SHORT, (a.from / 4) * 12); } gl.bindVertexArray(null); }
  draw(r, base) {
    const life = this.life, cam = r.cam.p, W = r.world, sees = (a) => r.planes.every((q) => q[0] * a.mid[0] + q[1] * a.mid[1] + q[2] * a.mid[2] + q[3] > -a.wide); if (!life.vol) return;
    this.prog.use(base, { uSheet: life.sheet, uVol: life.vol, uVolS: life.volS, uBones: this.tex, uShine: 0 }); this.gl.disable(this.gl.CULL_FACE); this.#each(this.prog, cam, (a, g) => { if (Math.hypot(a.mid[0] - cam[0], a.mid[1] - cam[1], a.mid[2] - cam[2]) > FAR || !sees(a)) return false; g.seen = true; W.calls++; W.tris += a.n / 2; return true; });
  }
  shadow(r, base) { if (!this.pd) return; this.pd.use(base, { uBones: this.tex }); this.#each(this.pd, [0, 0, 0], (a) => a.scene !== 'song'); }
  /** the shadow of the two who dance moves with them */
  cast(r, base) {
    const g = this.groups.find((o) => o.who[0].scene === 'song'), gl = this.gl; if (!g || !this.pc || g.dist > 75) return; const m = base.uShM, [x, y, z] = g.who[0].mid, at = (i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i], fine = (i) => 1 / (2 * ROOM * Math.hypot(m[i], m[4 + i], m[8 + i]));
    base.uDan = [at(0), at(1), fine(0), fine(1)]; bind(gl, r.shadow2); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 3); this.pc.use({ uShM: m, uDan: base.uDan, uBones: this.tex }); this.#each(this.pc, [0, 0, 0], (a) => a.scene === 'song'); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
}
