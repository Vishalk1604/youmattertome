// Lamps far away: each one is smaller than a pixel there, so it gets a soft point of light that never shrinks below one.
import { COMMON } from './shaders.js';
const VS = COMMON + `layout(location=0) in vec4 iP; uniform vec3 uSize; out vec3 vC; flat out vec2 vD;
const vec4 K[7]=vec4[7](vec4(1.,.76,.42,.20),vec4(.32,.78,1.,.20),vec4(1.,.80,.50,.46),vec4(1.,.94,.86,.16),vec4(1.,.70,.30,.14),vec4(1.,.72,.30,.15),vec4(.78,.94,1.,.46)); // colour and half width: lantern, soul lantern, glowing cube, end rod, torch, berries, cool cube
void main(){int k=int(iP.w);vD=vec2(1.-clamp(uLamp*2.6-.4,0.,1.),k==1||k==6?1.:0.);vec4 c=K[k];vec3 w=iP.xyz/16.-uCam;float d=length(w),near=smoothstep(26.,70.,d);vec4 q=uVP*vec4(w*(1.-(k==2||k==6?.95:.42)/max(d,1.)),1.);
 float r=c.w*uSize.x/max(d,1.),s=max(r,.44)*uSize.y;gl_Position=near<=0.?vec4(2.,2.,2.,1.):q;gl_PointSize=s*5.;vC=c.rgb*near*uSize.z*min(1.,.20+r*1.3)*exp(-d*.0011)*mix(.8,1.,clamp(uLamp*2.6-.4,0.,1.));}`;
const FS = `in vec3 vC; flat in vec2 vD; layout(location=0) out vec4 o; void main(){vec2 p=(gl_PointCoord-.5)*5.;float a=dot(p,p),g=exp(-a*1.5)*7.+exp(-a*.55)*.55-.02;if(g<=0.)discard;float ca=min(1.,exp(-a*1.5)*1.5*min(1.,max(vC.r,vC.b)*3.6));vec4 day=vec4(mix(vec3(2.6,2.2,1.45),vec3(1.2,2.1,2.5),vD.y)*ca,ca);vec4 n=vec4(vC*g+vec3(1.,.9,.7)*vC.r*exp(-a*2.2)*2.,min(1.,exp(-a*1.6)*1.3*min(1.,vC.r*4.)));o=mix(n,day,vD.x);}`; // by day a lantern is a cream spot in front of the sky, at night a light
export class Glow {
  constructor(r, data) { const gl = r.gl; this.n = data.length >> 2; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, false, 0, 0); gl.bindVertexArray(null); }
  warm(r) { this.p = r.prog('glow', VS, FS); }
  draw(r, base, size = 1, k = 1) { if (r.dive || !this.p) return; const gl = r.gl; this.p.use(base, { uSize: [base.uRes[1] / 2 / Math.tan((r.fov * Math.PI) / 360), size, k] }); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS, 0, this.n); }
}
