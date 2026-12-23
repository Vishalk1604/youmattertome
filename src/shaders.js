import * as THREE from 'three';

// Uniforms shared by everything, so one change moves the whole world to another time of day.
export const U = {
  time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, skyCol: { value: new THREE.Color() },
  bounce: { value: new THREE.Color() }, lampCol: { value: new THREE.Color(1.0, 0.56, 0.22) }, lampPow: { value: 1 }, fogCol: { value: new THREE.Color() }, fogSun: { value: new THREE.Color() },
  fogDen: { value: 0.0016 }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, night: { value: 0 }, cloudCol: { value: new THREE.Color() },
  shadowMap: { value: null }, shadowMat: { value: new THREE.Matrix4() }, shadowSize: { value: 2048 }, atlas: { value: null }, eye: { value: new THREE.Vector3() },
};
const common = /* glsl */ `
uniform float time; uniform vec3 sunDir, sunCol, skyCol, bounce, lampCol, fogCol, fogSun, zenith, horizon, cloudCol, eye; uniform float lampPow, fogDen, night;`;
const shadow = /* glsl */ `
uniform highp sampler2D shadowMap; uniform float shadowSize; varying vec3 vShadow;
float tap(vec2 c, float z){ return step(z, texelFetch(shadowMap, ivec2(clamp(c, vec2(0.), vec2(shadowSize-1.))), 0).r); }
float bil(vec2 uv, float z){ vec2 p = uv*shadowSize-.5, i = floor(p), f = p-i;
  return mix(mix(tap(i,z),tap(i+vec2(1,0),z),f.x), mix(tap(i+vec2(0,1),z),tap(i+vec2(1,1),z),f.x), f.y); }
float sunlight(){
  if (vShadow.x<=0.||vShadow.y<=0.||vShadow.x>=1.||vShadow.y>=1.) return 1.;
  float z = vShadow.z - .0006;
#ifdef SOFT
  float s=0., r = 1.15/shadowSize; s+=bil(vShadow.xy+vec2(-r,-r),z); s+=bil(vShadow.xy+vec2(r,-r),z); s+=bil(vShadow.xy+vec2(-r,r),z); s+=bil(vShadow.xy+vec2(r,r),z); return s*.25;
#else
  return bil(vShadow.xy,z);
#endif
}`;
const fog = /* glsl */ `
vec3 applyFog(vec3 c, vec3 wp){
  vec3 d = wp-eye; float l = length(d); vec3 r = d/max(l,.001);
  float low = exp(-max(0., mix(eye.y, wp.y, .6)-12.)*.018);
  float f = 1.-exp(-pow(max(l,0.)*fogDen*(.55+.9*low),1.35));
  float s = pow(max(dot(r,sunDir),0.),5.);
  return mix(c, mix(fogCol,fogSun,s), clamp(f,0.,.97));
}`;
const sway = /* glsl */ `
vec3 wind(vec3 p, float amt){ float a = time*1.3 + p.x*.35 + p.z*.27; return vec3(sin(a)+.4*sin(a*2.3+p.y), .25*sin(a*1.7), cos(a*.8+p.x*.2))*amt; }`;

export function worldMaterial({ glass = false, soft = true, depth = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: glass, depthWrite: !glass || depth, side: THREE.DoubleSide,
    defines: { ...(soft ? { SOFT: 1 } : {}), ...(glass ? { GLASS: 1 } : {}), ...(depth ? { DEPTH: 1 } : {}) },
    vertexShader: /* glsl */ `
attribute vec2 auv; attribute vec4 adata; uniform float time; uniform mat4 shadowMat;
varying vec2 vUv; varying vec3 vShadow, vPos; varying vec4 vInfo; flat varying float vLayer; flat varying vec3 vN;
${sway}
void main(){
  vec3 p = position/16.; int fl = int(adata.w+.5), dir = fl & 7;
  vN = dir==0?vec3(1,0,0):dir==1?vec3(-1,0,0):dir==2?vec3(0,1,0):dir==3?vec3(0,-1,0):dir==4?vec3(0,0,1):dir==5?vec3(0,0,-1):vec3(0,.82,0);
#ifndef DEPTH
  if ((fl & 8)!=0) p += wind(p,.045); else if ((fl & 32)!=0 && auv.y>0.) p += wind(p,.07);
#endif
  vUv = auv/16.; vLayer = adata.x; vPos = p; vInfo = vec4(adata.yz/255., (fl&16)!=0?1.:0., dir==6?1.:0.);
  vShadow = (shadowMat*vec4(p + vN*.05,1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}`,
    fragmentShader: /* glsl */ `
precision highp sampler2DArray; uniform sampler2DArray atlas;
varying vec2 vUv; varying vec3 vPos; varying vec4 vInfo; flat varying float vLayer; flat varying vec3 vN;
${common}${shadow}${fog}
void main(){
  vec4 t = texture(atlas, vec3(vUv, vLayer));
#ifndef GLASS
  if (t.a < .45) discard;
#endif
#ifdef DEPTH
  gl_FragColor = vec4(1.); return;
#endif
  float sky = clamp(vInfo.x,0.,1.), lamp = clamp(vInfo.y,0.,1.), leaf = vInfo.w;
  float nl = max(dot(vN, sunDir), 0.); vec3 v = normalize(vPos-eye);
  float glowThrough = leaf*pow(max(dot(v,sunDir),0.),3.)*.9;
  nl = mix(nl, .62, leaf) + glowThrough;
  float sh = sky>.02 && nl>0. ? sunlight() : 0.;
  float side = .84 + .16*vN.y - .06*abs(vN.x);
  vec3 light = sunCol*nl*sh*smoothstep(.02,.35,sky) + skyCol*pow(sky,1.35)*side + bounce*sky*(.5-.5*vN.y) + vec3(.012,.013,.02);
  float flick = 1. + .035*sin(time*7.+vPos.x*3.)*sin(time*4.3+vPos.z*2.);
  light += lampCol*lampPow*flick*(pow(lamp,2.6)*1.5 + lamp*.1);
  vec3 c = t.rgb*light;
  if (vInfo.z>.5) c = t.rgb*(1.05 + 1.35*lampPow);
#ifdef GLASS
  float fr = pow(clamp(1.-abs(dot(v,vN)),0.,1.),4.); vec3 rd = reflect(v,vN); vec3 rc = mix(horizon,zenith,clamp(rd.y,0.,1.)) + sunCol*.5*pow(max(dot(rd,sunDir),0.),180.);
  c = mix(c, rc, fr*.75*sky); t.a = clamp(t.a + fr*.45*sky, 0., 1.);
#endif
  gl_FragColor = vec4(max(applyFog(c,vPos),0.), t.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

export function animalMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U, vertexColors: true,
    vertexShader: /* glsl */ `attribute vec3 light; uniform mat4 shadowMat; varying vec3 vC, vPos, vShadow, vNo, vL;
void main(){ vec4 w = modelMatrix*vec4(position,1.); vC=color; vPos=w.xyz; vL=light; vNo=normalize(mat3(modelMatrix)*normal); vShadow=(shadowMat*vec4(w.xyz+vNo*.08,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `varying vec3 vC, vPos, vNo, vL; ${common}${shadow}${fog}
void main(){ vec3 n=normalize(vNo); float sh = sunlight();
  vec3 l = sunCol*max(dot(n,sunDir),0.)*sh*smoothstep(.02,.35,vL.x) + skyCol*vL.x*(.8+.2*n.y) + bounce*vL.x*(.5-.5*n.y) + lampCol*lampPow*(pow(max(vL.y,0.),2.)*1.2+.05);
  float fur = .95+.05*sin(vPos.x*90.)*sin(vPos.y*84.)*sin(vPos.z*87.);
  gl_FragColor=vec4(applyFog(vC*l*fur,vPos),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}

const skyFn = /* glsl */ `
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*vn(p); p=p*2.03+17.; a*=.5; } return s; }
vec3 skyColor(vec3 r){
  float y = max(r.y,0.); float s = max(dot(r,sunDir),0.);
  vec3 c = mix(horizon, zenith, pow(smoothstep(0.,.75,y),.62));
  float anti = pow(max(-dot(normalize(r.xz+1e-4),normalize(sunDir.xz+1e-4)),0.),2.)*exp(-pow((y-.16)*7.,2.));
  c += vec3(.30,.10,.17)*anti*(1.-night)*dot(sunCol,vec3(.12));
  c += fogSun*(pow(s,6.)*.35*exp(-y*3.) + pow(s,48.)*.4);
  return c;
}`;
export function skyMaterial(oct) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, defines: { OCT: oct },
    vertexShader: `varying vec3 vR; void main(){ vR=position; vec4 p=projectionMatrix*viewMatrix*vec4(position*900.+cameraPosition,1.); gl_Position=p.xyww; }`,
    fragmentShader: /* glsl */ `varying vec3 vR; ${common}${skyFn}
void main(){ vec3 r=normalize(vR); vec3 c=skyColor(r); float s=max(dot(r,sunDir),0.);
  float disc = smoothstep(.99935,.99965,s); c += sunCol*disc*mix(5.,1.6,night);
  if(night>.01 && r.y>0.){ vec3 q=r*130.; vec3 i=floor(q); float h=fract(sin(dot(i,vec3(12.99,78.23,37.7)))*43758.5); float d=length(fract(q)-.5);
    c += vec3(.8,.88,1.)*night*step(.985,h)*smoothstep(.32,.0,d)*(.6+.4*sin(time*2.+h*900.))*smoothstep(0.,.25,r.y)*1.4; }
  if(r.y>.015){ vec2 p=r.xz/(r.y+.12)*1.5+time*.006; float f=fbm(p+fbm(p*.6)*.6); float m=smoothstep(.50,.82,f)*smoothstep(.015,.2,r.y);
    float lit=clamp((f-fbm(p+sunDir.xz*.16+fbm(p*.6)*.6))*3.+.55,0.,1.); vec3 cc=mix(cloudCol*.62+zenith*.25,cloudCol*1.12+fogSun*pow(s,3.)*.5,lit); c=mix(c,cc,m*.78); }
  c = mix(c, mix(fogCol,fogSun,pow(s,5.)), exp(-max(r.y,0.)*13.)*.75);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}

export const waterShader = (mirror) => ({
  name: 'Lake',
  uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */ `uniform mat4 textureMatrix, shadowMat; varying vec4 vM; varying vec3 vPos, vShadow;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vPos=w.xyz; vM=textureMatrix*vec4(position,1.); vShadow=(shadowMat*vec4(w.xyz,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; varying vec4 vM; varying vec3 vPos;
#define OCT 3
${common}${shadow}${fog}${skyFn}
float wv(vec2 p){ return vn(p*.55+time*vec2(.32,.2))*.55 + vn(p*1.4-time*vec2(.4,-.3))*.3 + vn(p*3.4+time*vec2(-.5,.6))*.15; }
void main(){
  vec3 d=vPos-eye; float l=length(d); vec3 v=d/l; float e=.12; vec2 p=vPos.xz; float h=wv(p);
  float amp=.52/(1.+l*.018); vec3 n=normalize(vec3((h-wv(p+vec2(e,0.)))/e*amp*.35,1.,(h-wv(p+vec2(0.,e)))/e*amp*.35));
  float fr=.03+.97*pow(clamp(1.-dot(-v,n),0.,1.),5.); vec3 r=reflect(v,n); r.y=abs(r.y);
#ifdef MIRROR
  vec3 refl=texture2D(tDiffuse, vM.xy/vM.w + n.xz*vec2(.55,.8)*min(1.,l*.05)).rgb;
#else
  vec3 refl=skyColor(r);
#endif
  float sh=sunlight(); vec3 deep=vec3(.012,.075,.088)*(skyCol*1.6+sunCol*.22*sh); vec3 c=mix(deep,refl,clamp(fr*1.15+.04,0.,1.));
  c += sunCol*pow(max(dot(r,sunDir),0.),420.)*4.*sh;
  float a=mix(.74,1.,smoothstep(4.,60.,l)); a=max(a,fr);
  gl_FragColor=vec4(applyFog(c,vPos),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  defines: mirror ? { MIRROR: 1 } : {},
});

// Soft glows around lanterns, fireflies and drifting petals.
export function glowMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...U, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float pw; uniform float scale, lampPow, time; varying float vA; void main(){ vec4 m=viewMatrix*vec4(position,1.); float l=-m.z; vA=pw*lampPow*smoothstep(150.,30.,l)*smoothstep(.4,2.5,l)*(1.+.08*sin(time*6.+position.x*5.)); gl_PointSize=min(scale*1.5/l,190.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform vec3 lampCol; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=pow(max(1.-d,0.),2.6); gl_FragColor=vec4(lampCol*g*vA*.32,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
export function driftMaterial(kind) {
  const fly = kind === 'firefly';
  return new THREE.ShaderMaterial({ uniforms: { ...U, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: fly ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: fly
      ? `attribute float pw; uniform float scale,time,lampPow; varying float vA; void main(){ float s=pw*50.; vec3 p=position+vec3(sin(time*.5+s)*1.6+sin(time*1.3+s*2.)*.4,sin(time*.8+s*3.)*.6,cos(time*.43+s)*1.6); vec4 m=viewMatrix*vec4(p,1.); vA=pow(max(sin(time*1.1+s*7.),0.),2.)*smoothstep(.6,1.4,lampPow)*smoothstep(80.,30.,-m.z); gl_PointSize=scale*.13/-m.z; gl_Position=projectionMatrix*m; }`
      : `attribute float pw; uniform float scale,time; uniform vec3 eye; varying float vA,vS; void main(){ vec3 box=vec3(44.,20.,44.); vec3 p=position*box+vec3(time*.7+sin(time*.6+pw*40.)*1.2,-time*(.45+pw*.3),time*.35+cos(time*.5+pw*30.)); p=mod(p-eye+box*.5,box)-box*.5+eye; vec4 m=viewMatrix*vec4(p,1.); vS=time*(1.+pw)+pw*20.; vA=smoothstep(22.,12.,length(p-eye))*smoothstep(.6,1.8,-m.z); gl_PointSize=scale*.075/-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: fly
      ? `varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.95,1.,.42)*(pow(max(1.-d,0.),3.)*1.6+step(d,.2)*2.)*vA,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
      : `uniform vec3 sunCol,skyCol; varying float vA,vS; void main(){ vec2 q=gl_PointCoord-.5; float c=cos(vS),s=sin(vS); q=mat2(c,s,-s,c)*q; q.x*=1.2+.9*abs(sin(vS*1.7)); if(length(q)>.42) discard; gl_FragColor=vec4(vec3(1.,.68,.8)*(skyCol*.9+sunCol*.3),vA*.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}
