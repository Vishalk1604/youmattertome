// All shader code. Written for this world; nothing is taken from any shader pack.
export const COMMON = `
#define PI 3.14159265
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime, uFrame, uLamp, uDive;
uniform vec3 uLDir, uLCol, uAmb, uAmbLow, uZen, uMid, uHor, uGlow, uBelt, uSunD, uMoonD, uDiveCol; uniform vec4 uFog, uSkyP;
uniform sampler2D uNoise;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715))));}
// colour of the clear sky in a direction: deep above, pale at the horizon, warm on the side of the sun
vec3 skyGrad(vec3 d){float e=max(d.y,0.),s=max(dot(d,uSunD),0.);vec3 c=mix(uZen,uMid,exp(-e*e*uSkyP.x));c=mix(c,uHor,exp(-e*uSkyP.y));float az=dot(normalize(d.xz+1e-5),normalize(uSunD.xz+1e-5))*.5+.5;c+=uGlow*(az*az*exp(-e*4.5)*.42+pow(s,7.)*.42+pow(s,48.)*.46)+uBelt*(1.-az)*(1.-az)*exp(-e*3.);return c;}
vec3 fogCol(vec3 d){return skyGrad(normalize(vec3(d.x,max(d.y,0.)*.6+.03,d.z)));}
// air between the eye and a point; v is relative to the eye
vec3 haze(vec3 c,vec3 v){float l=length(v);vec3 d=v/max(l,1e-4);if(uDive>.5){float k=1.-exp(-l*.052);return mix(c*exp(-l*vec3(.05,.018,.014)),uDiveCol*(.55+.45*max(d.y+.35,0.)),k);}
 float t=max(l-uFog.w,0.)*uFog.x,f=1.-exp(-t*t*t*mix(1.,exp(-max(uCam.y+v.y*.5-30.,0.)*uFog.y),.5));return mix(c,fogCol(d),min(f,uFog.z));}
`;
export const SHADOW = `
uniform sampler2DShadow uShadow,uShadow2; uniform mat4 uShM; uniform float uShPx; uniform vec4 uDan;
// the two who dance have a small shadow map of their own, made anew for every picture: where it lies in the big one, and how much finer it is
float dan(vec3 s,vec2 q,vec2 p){vec2 u=(s.xy-uDan.xy)*uDan.zw;if(max(abs(u.x),abs(u.y))>.47)return 1.;u+=.5;q*=uDan.zw;p*=uDan.zw;return .25*(textureLod(uShadow2,vec3(u+q*.5,s.z),0.)+textureLod(uShadow2,vec3(u-q*.9,s.z),0.)+textureLod(uShadow2,vec3(u+p*.7,s.z),0.)+textureLod(uShadow2,vec3(u-p*.3,s.z),0.));}
float shadow(vec3 s,float r){if(any(lessThan(s,vec3(.001)))||any(greaterThan(s,vec3(.999))))return 1.;float a=r*6.2832,v=0.;vec2 q=vec2(cos(a),sin(a))*uShPx,p=vec2(-q.y,q.x);
#ifdef SOFT
v+=textureLod(uShadow,vec3(s.xy+q*.7,s.z),0.)+textureLod(uShadow,vec3(s.xy-q*1.3,s.z),0.)+textureLod(uShadow,vec3(s.xy+p*1.8,s.z),0.)+textureLod(uShadow,vec3(s.xy-p*2.3,s.z),0.);return v>0.?v*.25*dan(s,q,p):0.;
#else
v=textureLod(uShadow,vec3(s.xy+q*(.4+r),s.z),0.);return v>0.?v*dan(s,q,p):0.;
#endif
}`;
/** decoding of one packed corner */
const UNPACK = `
layout(location=0) in uvec4 a; uniform sampler2D uInfo,uTints;
vec3 cornerPos(){return vec3(float(a.x&65535u),float(a.y&32767u),float(a.x>>16u))/128.-2.;}
const vec3 NRM[8]=vec3[8](vec3(0.,-1.,0.),vec3(0.,1.,0.),vec3(0.,0.,-1.),vec3(0.,0.,1.),vec3(-1.,0.,0.),vec3(1.,0.,0.),vec3(0.,1.,0.),vec3(0.,1.,0.));
vec3 sway(vec3 p,vec2 uv,int w,float t){vec3 o=vec3(0.);if(w==0)return o;float g=.55+.45*sin(t*.37+dot(p.xz,vec2(.045,.06)))*sin(t*.23+p.x*.03);
 if(w==1)o=vec3(sin(t*1.25+p.x*.8+p.y*1.1),.6*sin(t*1.05+p.z*.9+p.x*.5),sin(t*1.4+p.z*.75+p.y*.9))*.034*g;
 else if(w<=4){float k=1.-uv.y,m=w==2?k:w==3?k*.5:.5+.5*k;o=vec3(sin(t*1.7+p.x*.9+p.z*.6)+.4*sin(t*3.1+p.z*2.),0.,cos(t*1.45+p.z*.9+p.x*.5))*.085*m*g;}
 else if(w==5)o=vec3(sin(t*1.1+p.y*1.3+p.x),0.,cos(t*.95+p.y*1.1+p.z))*.03*g;
 else if(w==6)o=vec3(sin(t*.8+p.y*.7+p.x*.5),0.,cos(t*.7+p.y*.6+p.z*.6))*.10;
 else o=vec3(0.,.014*sin(t*1.1+floor(p.x)*1.7+floor(p.z)*2.3),0.);return o;}
`;
export const worldV = COMMON + UNPACK + `
out vec3 vP; out vec3 vQ; out vec4 vL; flat out uvec2 vD; // as little as possible per corner: there are more corners than pixels on a small screen
void main(){vec3 p=cornerPos();int face=int((a.y>>15u)&7u),wave=int((a.y>>18u)&7u);vec2 uv=vec2(float(a.z&2047u),float((a.z>>11u)&2047u))/1024.;
 if(((a.y>>29u)&1u)==1u)uv=face==0?vec2(p.x,-p.z):face==1?p.xz:face==2?-p.xy:face==3?vec2(p.x,-p.y):face==4?vec2(p.z,-p.y):-p.zy;
 vP=p+sway(p,uv,wave,uTime)-uCam;vD=a.yz;
 vec3 b=vec3(float(a.w&127u),float((a.w>>7u)&127u),float((a.w>>14u)&127u))/127.;vL=vec4(b,float(a.w>>24u)/255.);vQ=vec3(uv,float((a.w>>21u)&7u)*.25);gl_Position=uVP*vec4(vP,1.);}`;
export const LIGHT = `
uniform sampler2D uWMap;
const vec3 NF[8]=vec3[8](vec3(0.,-1.,0.),vec3(0.,1.,0.),vec3(0.,0.,-1.),vec3(0.,0.,1.),vec3(-1.,0.,0.),vec3(1.,0.,0.),vec3(0.,1.,0.),vec3(0.,1.,0.));
float web(vec2 p){float t=uTime*.03;float n=texture(uNoise,p*.045+vec2(t,t*.6)).r,m=texture(uNoise,p*.06-vec2(t*.8,-t*.5)).g;float c=1.-abs(n+m-1.)*3.2;return pow(max(c,0.),3.);}
// kind: 0 solid, 1 leaves, 2 plants
vec3 lit(vec3 alb,vec3 N,int kind,vec3 L,float sky,float ao,float sh,vec3 V,vec3 P){
 float nl=dot(N,uLDir),d=kind==0?max(nl,0.):kind==1?max(nl*.7+.3,0.):.58;vec3 sun=uLCol*d*sh;if(kind>0){float th=pow(max(dot(V,uLDir),0.),5.);sun+=uLCol*sh*th*(kind==1?.38:.55);sun*=kind==1?vec3(1.74,1.50,1.36):vec3(1.10,1.02,.86);}
 float s2=sky*sky*(3.-2.*sky);s2=mix(s2,sky*sky,.5);vec3 amb=mix(uAmbLow,uAmb,N.y*.5+.5)*(1.-.12*abs(N.x))*s2*(kind==1?vec3(.67,.64,.68)*(.72+.28*N.y):vec3(1.));float av=mix(.32,1.,ao*ao*.6+ao*.4);vec3 blk=L*L*L*24.*uLamp*(1.-uSkyP.z*s2)*(kind==2?.6:N.y>0.?.42+.58*N.y:.42+.10*N.y)*(kind==1?.62:1.);if(kind==1)blk=mix(blk,dot(blk,vec3(.2126,.7152,.0722))*vec3(1.25,.97,.80),.42);{vec2 D=abs(P.xz-uCam.xz);blk=mix(blk,dot(blk,vec3(.2126,.7152,.0722))*vec3(1.47,.90,.65),smoothstep(66.,98.,max(D.x,D.y)));} // like the game: lamps only colour their light nearby, from afar it is pale
 if(P.y<27.2){vec2 w=texelFetch(uWMap,ivec2(clamp(P.xz,vec2(0.),vec2(textureSize(uWMap,0)-1))),0).rg*255.;if(w.x>.5&&P.y<w.x-.12){float dp=w.x-.11-P.y;float c=web(P.xz+uLDir.xz*dp);vec3 ab=exp(-dp*vec3(.10,.028,.022));sun*=ab*(.55+1.9*c)*exp(-dp*.05);amb=uAmb*ab*(.5+.5*exp(-dp*.07))*(.75+.7*c)*max(s2,.25);}}
 return alb*(sun*mix(1.,av,.35)+(amb+blk+vec3(.0035,.0038,.0048))*av);}
`;
export const worldF = COMMON + SHADOW + LIGHT + `
uniform highp sampler2DArray uTex; uniform usampler3D uLeaf; uniform sampler2D uInfo,uTints; uniform float uShBias; in vec3 vP; in vec3 vQ; in vec4 vL; flat in uvec2 vD; layout(location=0) out vec4 o;
void main(){int vFace=int((vD.x>>15u)&7u),vWave=int((vD.x>>18u)&7u),lay=int(vD.y>>22u);vec4 i0=texelFetch(uInfo,ivec2(lay,0),0);if(i0.x>1.5)lay+=int(mod(floor(uTime/i0.y),i0.x));
 vec4 t=texture(uTex,vec3(vQ.xy,float(lay)));
#ifdef GLASS
 if(t.a<.02)discard;
#else
 vec2 gx=dFdx(vQ.xy)*32.,gy=dFdy(vQ.xy)*32.;int deep=0;vec3 Nd=vec3(0.);
 if(t.a<.42){if(vWave!=1||(vD.x>>29u&1u)==0u)discard; // a gap in the leaves: follow the look from block to block, until leaves or open air
  vec3 v0=normalize(vP),iv=1./max(abs(v0),vec3(1e-3)),st=sign(v0),p=vP+uCam,m=vec3(0.);p=mix(p,floor(p+.5),abs(NF[vFace]));vec3 q=p+v0*.002,f=fract(q),tm=mix(f,1.-f,step(vec3(0.),v0))*iv;ivec3 cell=ivec3(floor(q));float lod=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))+1e-6));bool hit=false;
  for(int i=0;i<LAYERS;i++){m=tm.x<tm.y&&tm.x<tm.z?vec3(1.,0.,0.):tm.y<tm.z?vec3(0.,1.,0.):vec3(0.,0.,1.);vec3 h=p+v0*dot(m,tm);tm+=m*iv;cell+=ivec3(st*m);if((texelFetch(uLeaf,ivec3(cell.x>>5,cell.z,cell.y),0).r>>uint(cell.x&31)&1u)==0u)discard;
   vec2 u=m.x*h.zy+m.y*h.xz+m.z*h.xy;vec4 s=textureLod(uTex,vec3(u.x,-u.y,float(lay)),lod);deep=i+1;if(s.a>=.42){t=vec4(s.rgb,1.);hit=true;break;}}
  if(!hit){deep=5;t=vec4(textureLod(uTex,vec3(vQ.xy,float(lay)),5.).rgb,1.);}Nd=-st*m;}
#endif
 float over=texelFetch(uInfo,ivec2(int(vD.y>>22u),1),0).x,m=over>.5?smoothstep(.84,.97,t.a):1.;vec3 alb=t.rgb*mix(vec3(1.),pow(texelFetch(uTints,ivec2(int((vD.x>>21u)&255u),0),0).rgb,vec3(2.2)),m);vec3 V=normalize(vP),N=NF[vFace];if(vFace==7){N=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(N,V)>0.)N=-N;}
 int kind=vWave==1?1:vFace==6?2:0;float sh=0.,dark=1.;
#ifndef GLASS
 if(deep>0){N=Nd;dark=deep==1?.55:deep==2?.42:deep==3?.32:.22;}
#endif
#ifndef NOSUN
 float r=ign(gl_FragCoord.xy);if(kind>0||dot(N,uLDir)>0.)sh=shadow((uShM*vec4(vP+uCam+N*(vFace>5?0.:uShBias),1.)).xyz,r);
#endif
 vec3 c=lit(alb,N,kind,vL.rgb,vL.a,vQ.z,dark<1.?sh*.12:sh,V,vP+uCam)*dark;
 if(i0.z>0.){float l=max(max(t.r,t.g),t.b),e=1.;vec3 g=t.rgb*(.35+t.rgb); // what glows: everything, bright pixels, 2 candle wax, 3 crystal, 4 only the berries between the leaves
  if(i0.w>3.5){e=smoothstep(.85,1.15,t.r/max(t.g,.004));g=t.rgb*(1.+9.*smoothstep(.36,.62,t.g));}else if(i0.w>2.5)g=t.rgb*l*l;else if(i0.w>1.5)g=t.rgb*l*vec3(1.25,.85,.55*l+.05);else if(i0.w>.01)e=smoothstep(i0.w*i0.w,i0.w*i0.w+.32,l);
  g=mix(g,max(g.r,g.g)*vec3(1.,.86,.60),.6*(1.-min(uLamp*2.1,1.)));c+=g*i0.z*e*mix(.75,2.6,min(uLamp,1.));}
 c=haze(c,vP);
#ifdef GLASS
 float clear=1.-smoothstep(.34,.6,t.a),ga=mix(t.a*.86,t.a*.26,clear),f=.05+.95*pow(1.-abs(dot(N,V)),4.);vec3 rf=fogCol(reflect(V,N))*f*vL.a*vL.a*.55;o=vec4(c*ga*mix(.62,mix(.62,.16,min(uLamp*2.,1.)),clear)+rf,min(ga+f*.35,1.));
#else
 o=vec4(c,1.);
#endif
}`;
export const depthV = COMMON + UNPACK + `uniform mat4 uShM; out vec2 vUV; flat out ivec2 vLay; void main(){vec3 p=cornerPos();int face=int((a.y>>15u)&7u);vec2 uv=vec2(float(a.z&2047u),float((a.z>>11u)&2047u))/1024.;if(((a.y>>29u)&1u)==1u)uv=vec2(.5);vUV=uv;vLay=ivec2(a.z>>22u,a.y>>30u);vec3 s=(uShM*vec4(p,1.)).xyz;gl_Position=vec4(s*2.-1.,1.);}`;
export const depthF = `uniform highp sampler2DArray uTex; in vec2 vUV; flat in ivec2 vLay; void main(){if(vLay.y<2&&textureLod(uTex,vec3(vUV,float(vLay.x)),0.).a<.42&&(vLay.y==0||textureLod(uTex,vec3(vUV+vec2(.37,.61),float(vLay.x)),0.).a<.42))discard;}`;

// ---------------------------------------------------------------- sky
export const noiseF = `in vec2 vUv; out vec4 o; float h(vec2 p,float s){p=mod(p,s);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,s),h(i+vec2(1.,0.),s),f.x),mix(h(i+vec2(0.,1.),s),h(i+1.,s),f.x),f.y);} float fb(vec2 u,float s){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*vn(u*s,s);s*=2.;a*=.5;}return v;}
void main(){vec2 u=vUv;o=vec4(fb(u,8.),fb(u+.37,8.),fb(u+.71,4.),h(floor(u*256.),256.));}`;
export const domeF = COMMON + `
in vec2 vUv; out vec4 o; uniform vec3 uCloudL,uCloudD; uniform vec4 uCloud; // cover, softness, thickness, drift
float bump(vec2 q,float l){return clamp(abs(textureLod(uNoise,q,l).g-.5)*5.,0.,1.);} // round lobes with creases between them
float den(vec3 p,float lb){float y=clamp((p.y-190.)/40.,0.,1.);vec2 q=(p.xz+vec2(p.y*.20,-p.y*.12))*.00098+vec2(uTime*.00035*uCloud.w,uTime*.00012*uCloud.w);q=vec2(q.x*.86+q.y*.5,q.y*.86-q.x*.5);
 vec2 s=q+(vec2(textureLod(uNoise,q*.9,0.).b,textureLod(uNoise,q*.9+.41,0.).b)-.5)*.20;
 float n=textureLod(uNoise,s*1.55,max(lb+.4,0.)).r*.62+textureLod(uNoise,q*.62+.2,0.).b*.38;
 float c=bump(s*3.4+y*.03,max(lb+1.5,0.)),e=bump(s*8.3-y*.06,max(lb+3.3,0.)),h=textureLod(uNoise,s*19.+y*.1,max(lb+4.5,0.)).r;
 n+=(c-.45)*.055+(e-.45)*.035+(h-.5)*.055;float dome=y<.22?mix(.72,1.,y/.22):1.-.16*pow((y-.22)/.78,2.);
 return smoothstep(uCloud.x,uCloud.x+uCloud.y,n*dome)*smoothstep(1.,.86,y)*smoothstep(0.,.06,y);}
void main(){float ph=(vUv.x-.5)*2.*PI,sy=vUv.y*vUv.y,c=sqrt(max(1.-sy*sy,0.));vec3 d=vec3(cos(ph)*c,sy,sin(ph)*c),g=skyGrad(d);float T=1.;vec3 L=vec3(0.);
 if(d.y>.012){float a0=190./d.y,a1=230./d.y,st=(a1-a0)/16.,lb=log2(a0*.0026*.5),s=dot(d,uLDir);float hg=.86+.42*pow(max(s,0.),5.)+1.5*pow(max(s,0.),48.);float j=.25+.5*fract(sin(dot(vUv,vec2(12.9898,78.233)))*43758.5453);vec3 ld=normalize(vec3(uLDir.x,max(uLDir.y,.30),uLDir.z));
  for(int i=0;i<16;i++){vec3 p=d*(a0+st*(float(i)+j));float r=den(p,lb);if(r>.004){float sh=den(p+ld*9.,lb)+den(p+ld*24.,lb+.7)+den(p+ld*52.,lb+1.5)*1.3;float li=exp(-sh*.75)*.85+exp(-sh*.22)*.15;float k=1.-exp(-r*uCloud.z*min(st,14.)*.10);vec3 e=mix(uCloudD*(.82+.30*clamp((p.y-190.)/40.,0.,1.)),uCloudL*hg,li);L+=T*k*e;T*=1.-k;if(T<.02)break;}}
  float f=exp(-a0*.00026)*smoothstep(.012,.06,d.y);T=1.-(1.-T)*f;L*=f;}
 o=vec4(g*T+L,T);}`;
export const SKY = `uniform sampler2D uDome; uniform vec3 uSunDisc,uMoonDisc; uniform float uStars;
vec4 dome(vec3 d,float lod){float y=max(d.y,0.);return textureLod(uDome,vec2(atan(d.z,d.x)/(2.*PI)+.5,sqrt(y)),lod);}
vec3 stars(vec3 d){if(uStars<=0.||d.y<0.)return vec3(0.);vec3 q=d/(abs(d.x)+abs(d.y)+abs(d.z));vec2 p=(d.y>=0.?q.xz:q.xz)*vec2(1.,1.)*250.;vec2 c=floor(p),f=fract(p)-.5;vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453);float s=step(.985,h.x)*step(max(abs(f.x),abs(f.y)),.10+.15*h.y*h.y);float tw=.75+.25*sin(uTime*(1.+h.z*2.)+h.y*40.);return mix(vec3(.75,.85,1.),vec3(1.,.88,.74),h.z)*s*tw*(.25+h.y)*uStars*smoothstep(.0,.25,d.y);}
vec3 skyFull(vec3 d){vec4 c=dome(d,0.);float s=dot(d,uSunD),m=dot(d,uMoonD);vec3 v=c.rgb;float h=.25+.75*c.a;v+=h*(mix(uSunDisc,uSunDisc.rrr,.88)*smoothstep(.9975,.9994,s)*9.+uSunDisc*vec3(1.,.90,.78)*(pow(max(s,0.),380.)*2.2+pow(max(s,0.),80.)*.28));
 if(m>.9985){vec3 r=normalize(cross(vec3(0.,1.,.1),uMoonD)),u=cross(uMoonD,r);vec2 q=vec2(dot(d,r),dot(d,u))/.026;float k=length(q),n=texture(uNoise,q*.16+.3).r*.55+texture(uNoise,q*.42).g*.45;v+=c.a*uMoonDisc*smoothstep(1.,.93,k)*(.55+.9*smoothstep(.35,.62,n))*3.2;}
 v+=c.a*uMoonDisc*pow(max(m,0.),420.)*.5+c.a*c.a*stars(d);if(d.y<0.)v=mix(v,fogCol(d),smoothstep(0.,-.03,d.y));return v;}`;
export const skyV = 'uniform mat4 uIVP; out vec3 vD; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;vec4 q=uIVP*vec4(p,1.,1.);vD=q.xyz/q.w;gl_Position=vec4(p,1.,1.);}';
export const skyF = COMMON + SKY + `in vec3 vD; layout(location=0) out vec4 o; void main(){vec3 d=normalize(vD);vec3 c=skyFull(d);if(uDive>.5)c=uDiveCol*(.55+.45*max(d.y+.35,0.));o=vec4(c,1.);}`;

// ---------------------------------------------------------------- water
export const waterV = COMMON + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aL; uniform sampler2D uTints; uniform mat4 uShM; out vec3 vP; out vec3 vW; out vec4 vL; out vec3 vS; flat out vec3 vT; flat out int vK;
void main(){vec3 p=aP.xyz;int k=int(aP.w)&7,t=int(aP.w)>>3;vW=p;vK=k;if(k==1)p.y+=.012*sin(uTime*.9)-.010;vP=p-uCam;vL=aL;vT=mix(pow(texelFetch(uTints,ivec2(t,0),0).rgb,vec3(2.2)),vec3(.050,.187,.310),.45);vS=(uShM*vec4(p,1.)).xyz;gl_Position=uVP*vec4(vP,1.);}`;
export const waterF = COMMON + SHADOW + SKY + `
uniform sampler2D uScene,uDepth; uniform vec2 uRes; uniform vec4 uProj,uBoat[4]; uniform sampler2D uMir,uMirD; uniform mat4 uMirVP; uniform vec4 uMirZ; uniform vec2 uMirP; uniform vec3 uMirO; uniform float uMirOn; in vec3 vP; in vec3 vW; in vec4 vL; in vec3 vS; flat in vec3 vT; flat in int vK; layout(location=0) out vec4 o;
float zl(float d){return uProj.w/(d*2.-1.+uProj.z);} // distance along the view axis
vec2 rip(vec2 p,float t){vec2 a=texture(uNoise,p*.030+vec2(t*.010,t*.006)).rg-.5,b=texture(uNoise,p*.083+vec2(-t*.016,t*.012)).gr-.5,c=texture(uNoise,p*.23+vec2(t*.03,-t*.022)).rg-.5;return a*.55+b*.86+c*.78;}
void main(){if(vK==1)for(int i=0;i<4;i++){vec4 q=uBoat[i];vec2 b=vW.xz-q.xy;if(abs(dot(b,q.zw))<.84&&abs(dot(b,vec2(-q.w,q.z)))<.47)discard;}vec3 V=normalize(vP);float dist=length(vP);vec3 N=vec3(0.,1.,0.);float fall=vK==1?0.:1.;vec2 rp=vK==1?rip(vW.xz,uTime):rip(vec2(vW.x+vW.z,vW.y*.5+uTime*2.4),uTime*.3);
 float amp=.112/(1.+dist*.0075);if(vK==1)N=normalize(vec3(rp.x*amp,1.,rp.y*amp));else{N=vK==2?vec3(0.,0.,-1.):vK==3?vec3(0.,0.,1.):vK==4?vec3(-1.,0.,0.):vec3(1.,0.,0.);N=normalize(N+vec3(rp.x,0.,rp.y)*.25);}
 vec2 uv=gl_FragCoord.xy/uRes;float zw=zl(gl_FragCoord.z),z0=zl(texture(uDepth,uv).r);bool under=uDive>.5;if(dot(N,V)>0.)N=-N;
 vec2 of=rp*(vK==1?.055:.03)*min(max(z0-zw,0.)*.5,1.)/(1.+zw*.05);float z1=zl(texture(uDepth,uv+of).r);vec2 ru=z1>zw?uv+of:uv;z1=z1>zw?z1:z0;vec3 bg=textureLod(uScene,ru,0.).rgb;
 float cosv=max(dot(-V,N),0.),F=under?.02+.98*pow(1.-cosv,5.):.06+.76*pow(1.-cosv,2.5);float thick=max(z1-zw,0.)*dist/max(zw,.001);
 float sh=1.;
#ifndef NOSUN
 sh=shadow(vS,ign(gl_FragCoord.xy));
#endif
 float sky=vL.a;vec3 blk=vL.rgb*vL.rgb*vL.rgb*24.*uLamp;
 if(under){float eta=1.33;vec3 T=refract(V,N,eta);vec3 up=dot(T,T)<.01?uDiveCol*1.1:skyFull(normalize(T))*.8+bg*.0;float k=dot(T,T)<.01?0.:1.-F;vec3 c=mix(uDiveCol*1.15,mix(up,bg,.35),k);c+=blk*.1;o=vec4(haze(c,vP),1.);return;}
 vec3 tint=mix(vT,vec3(lum(vT)),.38);vec3 body=tint*(uAmb*sky*sky*.13+uLCol*sh*max(uLDir.y,0.)*.035+blk*.07+.0005);float al=.98*(.22+.78*(1.-exp(-thick*.082)));vec3 absb=exp(-thick*(1.-pow(vT,vec3(.45)))*.21);vec3 c=mix(bg*absb,body,al);
 vec3 rd=reflect(V,N);if(vK==1)rd.y=abs(rd.y)+.004;rd=normalize(rd);vec3 rc=dome(rd,1.).rgb*mix(.12,1.,sky*sky);float hit=0.;vec3 hc=vec3(0.);
#ifdef MIRROR
 if(uMirOn>.5){vec3 q=vec3(vP.x,-vP.y,vP.z)+uMirO;vec4 h=uMirVP*vec4(q,1.);vec2 n0=h.xy/h.w;float d0=textureLod(uMirD,n0*.5+.5,0.).r,s=uMirZ.w/min(d0*2.-1.-dot(uMirZ.xy,n0/uMirP)+uMirZ.z,-1e-6);float t=d0>.99999||s<0.?300.:clamp((s-h.w)*dist/h.w,.15,300.);
  h=uMirVP*vec4(q+rd*t,1.);vec2 u=h.xy/max(h.w,.01)*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(0.),vec2(.02),1.-u);hit=e.x*e.y;hc=textureLod(uMir,clamp(u,vec2(.002),vec2(.998)),0.).rgb;}
#endif
#ifdef SSR
 {float tmax=mix(26.,230.,smoothstep(2.,60.,dist)),t=.25+ign(gl_FragCoord.xy)*.5,pt=0.;for(int i=0;i<SSR;i++){vec3 q=vP+rd*t;vec4 h=uVP*vec4(q,1.);if(h.w<=.05)break;vec2 u=h.xy/h.w*.5+.5;if(u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.)break;float zs=zl(textureLod(uDepth,u,0.).r);float df=h.w-zs;if(df>0.&&df<.35+(t-pt)*1.6+zs*.012){float lo=pt,hi=t;for(int k=0;k<4;k++){float m=(lo+hi)*.5;vec4 h2=uVP*vec4(vP+rd*m,1.);vec2 u2=h2.xy/h2.w*.5+.5;if(h2.w>zl(textureLod(uDepth,u2,0.).r)){hi=m;u=u2;}else lo=m;}
   vec2 e=smoothstep(vec2(0.),vec2(.06,.09),u)*smoothstep(vec2(0.),vec2(.06,.09),1.-u);if(zs<480.){hit=e.x*e.y;hc=textureLod(uScene,u,0.).rgb;}break;}pt=t;t*=1.+7.2/float(SSR);t+=.05;if(t>tmax)break;}}
#endif
 rc=mix(rc,hc,hit);rc+=blk*.05;c=mix(c,rc,clamp(F*(fall>.5?.5:1.),0.,1.));
 vec3 H=normalize(uLDir-V);
#ifndef MIRROR
 float sp=pow(max(dot(N,H),0.),420.)*7.+pow(max(dot(N,H),0.),60.)*.10;c+=uLCol*sp*sh*sky*(vK==1?1.:.05);
#endif

 if(vK!=1){float s=texture(uNoise,vec2((vW.x+vW.z)*.12,vW.y*.035+uTime*.10)).r*.6+texture(uNoise,vec2((vW.x+vW.z)*.31,vW.y*.06+uTime*.17)).g*.4;c=mix(c,(uAmb*sky*1.25+uLCol*sh*.10+blk*.6)*vec3(.72,.84,.9),smoothstep(.50,.72,s)*.6);}
 else{float ed=1.-smoothstep(.0,.42,thick);float s=texture(uNoise,vW.xz*.16+uTime*.012).r;c=mix(c,(uAmb*sky+uLCol*sh*.45+blk*.5)*.75,ed*smoothstep(.46,.66,s)*.30);}
 o=vec4(haze(c,vP),1.);}`;

// ---------------------------------------------------------------- after the scene
export const raysF = COMMON + SHADOW + `in vec2 vUv; uniform sampler2D uDepth; uniform mat4 uIVP; uniform vec4 uProj; uniform vec4 uRays; out vec4 o; // strength, reach, forward, base
void main(){float dz=texture(uDepth,vUv).r;vec4 q=uIVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w);vec4 f=uIVP*vec4(vUv*2.-1.,dz*2.-1.,1.);float l=dz>=1.?1e4:length(f.xyz/f.w),mx=min(l,uRays.y);float j=ign(gl_FragCoord.xy),s=0.,w=0.;
 for(int i=0;i<STEPS;i++){float k=(float(i)+j)/float(STEPS);float t=mx*k*k;vec3 p=uCam+d*t;float g=2.*k;vec3 sc=(uShM*vec4(p,1.)).xyz;float v=(any(lessThan(sc,vec3(.001)))||any(greaterThan(sc,vec3(.999))))?1.:textureLod(uShadow,sc,0.);float h=uDive>.5?1.:exp(-max(p.y-26.,0.)*.016);s+=v*g*h;w+=g;}
 float m=dot(d,uLDir),ph=uRays.w+uRays.z*pow(max(m,0.),6.)+uRays.z*.5*pow(max(m,0.),40.);float am=1.-exp(-mx*(uDive>.5?.035:.011));float b=s/max(w,.001);if(uDive<.5){float k=mx/uRays.y;b*=mix(.26*k*k,1.,clamp(5.2*b*(1.-b),0.,1.));}o=vec4(uLCol*ph*uRays.x*am*b,1.);} // strongest where light and shade take turns along the way, so beams show; the even veil only builds up far away`;
export const addF = 'in vec2 vUv; uniform sampler2D uTexA; uniform float uK; out vec4 o; void main(){vec2 p=1./vec2(textureSize(uTexA,0));vec3 c=texture(uTexA,vUv+p*vec2(.5,.5)).rgb+texture(uTexA,vUv+p*vec2(-.5,.5)).rgb+texture(uTexA,vUv+p*vec2(.5,-.5)).rgb+texture(uTexA,vUv+p*vec2(-.5,-.5)).rgb;o=vec4(c*.25*uK,1.);}';
export const taaF = `in vec2 vUv; uniform sampler2D uCur,uDepth,uHist; uniform mat4 uRe; uniform vec2 uRes,uOut,uJit; uniform float uReset; out vec4 o;
vec3 en(vec3 c){c=c/(1.+max(max(c.r,c.g),c.b));return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);} vec3 de(vec3 c){vec3 r=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);r=max(r,0.);return r/max(1.-max(max(r.r,r.g),r.b),1e-3);}
vec4 hist(vec2 uv){vec2 p=uv*uOut,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(c-1.)/uOut,t3=(c+2.)/uOut,t12=(c+w2/w12)/uOut;vec4 r=textureLod(uHist,vec2(t12.x,t0.y),0.)*w12.x*w0.y+textureLod(uHist,vec2(t0.x,t12.y),0.)*w0.x*w12.y+textureLod(uHist,t12,0.)*w12.x*w12.y+textureLod(uHist,vec2(t3.x,t12.y),0.)*w3.x*w12.y+textureLod(uHist,vec2(t12.x,t3.y),0.)*w12.x*w3.y;float s=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(r/s,0.);}
void main(){vec2 p=vUv*uRes+uJit;ivec2 c=ivec2(floor(p)),mx=ivec2(uRes)-1;vec3 s=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float w=0.,wm=0.,dm=1.;
 
#ifdef FAST
 for(int i=0;i<5;i++){ivec2 d=ivec2(i==1?1:i==2?-1:0,i==3?1:i==4?-1:0);
#else
 for(int i=0;i<9;i++){ivec2 d=ivec2(i%3-1,i/3-1);
#endif
 ivec2 q=clamp(c+d,ivec2(0),mx);vec3 v=en(texelFetch(uCur,q,0).rgb);vec2 e=vec2(c+d)+.5-p;float k=exp(-dot(e,e)*2.3);s+=v*k;w+=k;wm=max(wm,k);m1+=v;m2+=v*v;lo=min(lo,v);hi=max(hi,v);dm=min(dm,texelFetch(uDepth,q,0).r);}
 
#ifdef FAST
 const float NS=5.;
#else
 const float NS=9.;
#endif
 vec3 cur=s/w;m1/=NS;vec3 sd=sqrt(max(m2/NS-m1*m1,0.));vec4 r=uRe*vec4(vUv*2.-1.,dm*2.-1.,1.);vec2 pu=dm<.1?vUv:r.xy/r.w*.5+.5;float ok=(uReset>.5||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.)?0.:1.;
 vec4 h=ok>.5?hist(pu):vec4(0.);vec3 hv=en(h.rgb);vec3 a=max(lo,m1-sd*1.35),b=min(hi,m1+sd*1.35);vec3 cl=clamp(hv,min(a,b),max(a,b));float mv=length((pu-vUv)*uOut),n=ok>.5?min(h.a,1.)*32.:0.;float df=length(hv-cl);n=mix(n,min(n,6.),clamp(df*9.,0.,1.));n=min(n,mix(26.,9.,clamp(mv*.12,0.,1.)));
 float k=max(1./(n+1.),.035)*mix(1.,clamp(wm*1.25,.25,1.),step(.5,n));vec3 v=mix(cl,cur,ok>.5?k:1.);o=vec4(de(v),min((n+1.)/32.,1.));}`;
export const downF = `in vec2 vUv; uniform sampler2D uTexA; uniform vec2 uPx; uniform float uFirst; out vec4 o; vec3 g(vec2 d){vec3 c=min(textureLod(uTexA,vUv+d*uPx,0.).rgb,vec3(24.));return uFirst>.5?c/(1.+max(max(c.r,c.g),c.b)*.12):c;}
void main(){vec3 c=g(vec2(0.))*.125+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625+(g(vec2(-2.,-2.))+g(vec2(2.,-2.))+g(vec2(-2.,2.))+g(vec2(2.,2.)))*.03125;o=vec4(c,1.);}`;
export const upF = `in vec2 vUv; uniform sampler2D uTexA; uniform vec2 uPx; uniform float uK; out vec4 o; void main(){vec3 c=texture(uTexA,vUv).rgb*4.;c+=(texture(uTexA,vUv+uPx*vec2(1.,0.)).rgb+texture(uTexA,vUv-uPx*vec2(1.,0.)).rgb+texture(uTexA,vUv+uPx*vec2(0.,1.)).rgb+texture(uTexA,vUv-uPx*vec2(0.,1.)).rgb)*2.;c+=texture(uTexA,vUv+uPx).rgb+texture(uTexA,vUv-uPx).rgb+texture(uTexA,vUv+uPx*vec2(1.,-1.)).rgb+texture(uTexA,vUv+uPx*vec2(-1.,1.)).rgb;o=vec4(c/16.*uK,1.);}`;
export const finalF = `in vec2 vUv; uniform sampler2D uTexA,uBloom; uniform vec4 uGrade; uniform vec3 uLift,uGain; uniform vec2 uPx; uniform float uTime,uFade,uDive,uSharp; out vec4 o; // exposure, bloom, saturation, contrast
vec3 film(vec3 x){return 1.-exp(-x);} 
vec3 tone(vec3 c){float m=max(max(c.r,c.g),c.b);vec3 a=film(c),b=c/max(m,1e-4)*film(vec3(m)).x;return mix(a,b,.35);}
void main(){vec2 uv=vUv;if(uDive>.5)uv+=vec2(sin(uv.y*18.+uTime*1.3),cos(uv.x*16.+uTime*1.1))*.0016;vec3 c=textureLod(uTexA,uv,0.).rgb;
 if(uSharp>0.){vec3 n=textureLod(uTexA,uv+vec2(0.,uPx.y),0.).rgb,s=textureLod(uTexA,uv-vec2(0.,uPx.y),0.).rgb,e=textureLod(uTexA,uv+vec2(uPx.x,0.),0.).rgb,w=textureLod(uTexA,uv-vec2(uPx.x,0.),0.).rgb;vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));c=clamp(c+(c-(n+s+e+w)*.25)*uSharp,lo,hi);}
 vec2 q=vUv-.5;c+=texture(uBloom,uv).rgb*uGrade.y;c*=uGrade.x*pow(1.-dot(q,q)*.42,2.2);c=tone(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uGrade.z);c=max(c,0.);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),uGrade.w);c=c*uGain+uLift*(1.-c);
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));c+=(n-.5)/255.;o=vec4(c*uFade,1.);}`;

// ---------------------------------------------------------------- the land and sea beyond the part you can walk in
export const farV = COMMON + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; out vec3 vP; out vec3 vC; flat out ivec2 vF; void main(){int k=int(aP.w);vF=ivec2(k&7,k>>3);vP=aP.xyz-uCam;vC=pow(aC.rgb,vec3(2.2));gl_Position=uVP*vec4(vP,1.);}`;
export const farF = COMMON + `uniform highp sampler2DArray uTex; uniform float uSkins[16]; uniform float uLeafy; in vec3 vP; in vec3 vC; flat in ivec2 vF; layout(location=0) out vec4 o; const vec3 NF[6]=vec3[6](vec3(0.,-1.,0.),vec3(0.,1.,0.),vec3(0.,0.,-1.),vec3(0.,0.,1.),vec3(-1.,0.,0.),vec3(1.,0.,0.));
void main(){int f=vF.x;vec3 p=vP+uCam,N=NF[f];vec3 q=floor(p-N*.01)+.5;float d=length(vP);float h=fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5453),g=fract(sin(dot(floor((p-N*.01)*4.),vec3(12.99,78.23,37.72)))*43758.5453);vec3 alb=vC;float lay=uSkins[max(vF.y-1,0)];vec2 uv=f<2?p.xz:f==2?-p.xy:f==3?vec2(p.x,-p.y):f==4?vec2(p.z,-p.y):-p.zy;vec4 t=texture(uTex,vec3(uv,lay));vec3 nl=vec3(max(dot(N,uLDir),0.)*.9+.05),sk=vec3(f==1?1.:.72);
 if(vF.y>0){vec3 m=max(textureLod(uTex,vec3(.5,.5,lay),5.).rgb,vec3(.004));bool leaf=vF.y<=int(uLeafy);if(leaf){nl=max(dot(N,uLDir)*.7+.3,0.)*vec3(1.35,1.10,1.02);sk=vec3(.70,.62,.68)*(.72+.28*N.y);}if(leaf&&t.a<.42){if(h<.4)discard;alb*=.24;}else alb*=mix(vec3(1.),t.rgb/m,.9)*(1.+(h-.5)*.22);}else alb*=1.+(h-.5)*.30*smoothstep(500.,80.,d)+(g-.5)*.34*smoothstep(170.,40.,d);
 vec3 c=alb*(uLCol*nl*.82+mix(uAmbLow,uAmb,N.y*.5+.5)*sk);o=vec4(haze(c,vP),1.);}`;
