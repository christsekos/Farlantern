// How the action looks. QuellLook draws the living dark (black glass, smoke, one cold spark),
// LightLook draws the traveller's flowing light. Rules live elsewhere; this file only shows them.
//
// Both share one set of GPU batches (Fx). They need no change in the renderer: solid glass is drawn wherever
// the animals are drawn (so it gets real light, reflections and shadows), everything else just before the
// temporal filter. Call the draw functions after the camera is placed and before R.render.
//
//   QuellLook.draw(list, cam, dt, night)   list of {kind, pos, f, up, speed, scale, seed, hurt, wind, strike, dissolve, stage}
//     shade: pos on the ground, 3 m long at scale 1.   wisp: pos at the head, 8 m long.   warden: pos on the ground, 23 m tall.
//     wind and strike are progress values: wind rises 0 to 1 and drops when strike starts running 0 to 1.
//   LightLook.sweep / wave / gather / turn / burst: call every frame while the move lasts, k running 0 to 1, then draw(cam, dt).
//   LightLook.event(e, up): something from action.js happened (a cut, a slam, a tree pulled under, a lantern freed); the look runs on by itself.
//   LightLook.storm({o, dir, side, up, s, at, k}): the front of a storm that crosses the land.
//   LightLook.zone({p, up, r, k, ring, low, fall}): ground that is about to be struck. ring: world points along its edge, closed or (low) an arc.
import { HEAD, ATMO } from './shaders.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from './math.js';

const { sin, cos, abs, sqrt, floor, min, max, exp, pow, PI, hypot, random } = Math;

/* ---------- shaders ---------- */
const COLS = `const vec3 COLD=vec3(.40,.47,1.),HOT=vec3(1.,.47,.11);
vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
`;
// Brightness that looks the same at noon and at midnight: follows the eye's exposure within limits.
const GAIN = 'uniform sampler2D uE; uniform float uFarK; float gain(){ float n=sat((1.-uFarK)/.86); return clamp(1./max(texelFetch(uE,ivec2(0),0).r,1e-3),mix(1.5,.42,n),mix(4.5,1.6,n)); }\n';
const SHARD_VS = shadow => HEAD + `
layout(location=0) in vec4 aV; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vO; out float vE; flat out vec4 vI; flat out vec3 vX,vY,vD;'}
void main(){ vec3 Y=normalize(i1.xyz),Z=normalize(i2.xyz-Y*dot(i2.xyz,Y)+vec3(1e-5)),X=cross(Y,Z); float s=i3.x,t=aV.x,id=t*7.+aV.z*1.7+aV.w*3.1,a=h11(s*91.7+id*13.),b=h11(s*37.1+t*29.),bow=(h11(s*5.3)-.5);
 float x=aV.z*aV.y*(.58+.84*a)+abs(aV.w)*(b-.5)*.7*aV.y+bow*1.5*(t-.4)*(t-.4)*step(.01,t),z=aV.w*aV.y*(.5+a),y=t-.5; if(t<.01) y+=(aV.z*bow*1.6+aV.w*(b-.5))*.5*i1.w/i0.w;
 vec3 o=vec3(x*i1.w*.5,y*i0.w,z*i2.w*.5),rel=i0.xyz+X*o.x+Y*o.y+Z*o.z;
 ${shadow ? 'if(mod(abs(i3.w),2.)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vO=o; vE=aV.z; vI=i3; vX=X; vY=Y; vD=vec3(i0.w,i1.w,i2.w); gl_Position=uVP*vec4(rel,1);'} }`;
const SHARD_FS = HEAD + COLS + `
in vec3 vRel,vO; in float vE; flat in vec4 vI; flat in vec3 vX,vY,vD; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uFarK; uniform sampler3D uN3;
void main(){ vec3 N=normalize(cross(dFdx(vRel),dFdy(vRel))),V=-normalize(vRel); if(dot(N,V)<0.) N=-N; float s=vI.x,big=smoothstep(2.,10.,vD.x); vec3 q=vO/mix(1.1,7.,big)+s*vec3(7.3,3.1,5.7); vec4 n=textureLod(uN3,q*.5,0.),m=textureLod(uN3,q*1.7,0.);
 float cl=smoothstep(mix(1.1,6.,big),mix(.3,2.,big),length(vRel)),dw=abs(vI.w),th=step(1.9,dw),di=max(dw-=2.*th,cl),e=mix(n.b,m.b,.4)*1.5-.25+.25*(vO.y/vD.x)-di*1.45+.16; if(di>.002&&e<0.) discard; /* right before the eye glass crumbles as if it burned, never a wall */ float rm=di>.002?smoothstep(.2,0.,e)*(1.-.75*max(th,step(dw,cl))):0.,rim=vI.w>0.&&cl<=vI.w?rm:0.;
 vec3 o=vec3((h11(s*3.1)-.5)*vD.y,(h11(s*5.7)-.5)*vD.x*.8,vD.z*.5),d=vO-o; float r=length(d),fq=mix(46.,4.6,big),rp=sin(r*fq+n.b*5.)*exp(-r*mix(2.6,.22,big)); d/=max(r,.01); N=normalize(N+(vX*d.x+vY*d.y)*rp*.2+(m.rga-.5)*.09);
 float ed=smoothstep(.74,1.,abs(vE)); vec3 al=mix(vec3(.075,.08,.112),vec3(.2,.21,.3),ed*ed); float ro=mix(.1,.27,big)+.2*smoothstep(.35,.8,m.g)*n.b+.1*ed;
 float w=mix(.045,.022,big),cr=smoothstep(w,0.,abs(n.b-.5))*smoothstep(.25,.6,m.b),lit=smoothstep(.16,.75,vI.z),g=sat(ed*ed*(vI.z*mix(2.7,.3,sat((uFarK-.14)/.8))+lit*.5)+cr*lit*1.1+rm-rim),h=sat(max(rim,vI.y*(cr*1.3+ed*.35)));
 al=mix(al,COLD,g); al=mix(al,fire(h*.62),h); float em=max(g*.62,h*.66); o0=vec4(sqrt(al),ro); o1=vec4(N*.5+.5,0.); o2=vec4(em,1.-max(g,h),1.,uId); }`;
// Pools: patches of dark or light laid over whatever is there, with the scene's own colour and shape.
const POOL_VS = HEAD + GAIN + `layout(location=0) in vec4 i0; layout(location=1) in vec4 i1; layout(location=2) in vec4 i2; flat out vec4 v0,v1,v2; flat out float vG;
void main(){ v0=i0; v1=i1; v2=i2; vG=gain(); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float d=length(i0.xyz),r=i0.w; if(d<r*1.15){ gl_Position=vec4(c,.5,1); return; } vec3 z=i0.xyz/d,x=normalize(cross(z,abs(z.y)<.9?vec3(0,1,0):vec3(1,0,0))),y=cross(x,z); float k=r*d/sqrt(d*d-r*r); vec4 p=uVP*vec4(i0.xyz+(x*c.x+y*c.y)*k*1.02,1); gl_Position=vec4(p.xy,.5*p.w,p.w); /* depth in the middle: a corner behind the eye must not cut the patch along a straight line */ }`;
const POOL_FS = HEAD + `flat in vec4 v0,v1,v2; flat in float vG; out vec4 o; uniform sampler2D uZ,uG0,uG1; uniform sampler3D uN3;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float z=texelFetch(uZ,p,0).r; if(z<=0.) discard; vec2 nd=gl_FragCoord.xy/uRes*2.-1.-uJit; vec3 rel=(uCZ+nd.x*uCX+nd.y*uCY)*(uNear/z),v=rel-v0.xyz; vec3 up=v2.xyz; float h=dot(v,up),l=length(v),R=v0.w; if(l>R) discard;
 if(v2.w<.5){ vec3 q=v-up*h; float a=length(q)/R,n=textureLod(uN3,(q/R*.35+up*uTime*.03+v1.xyz),0.).b; a=smoothstep(1.,.12,a+(n-.5)*.9)*smoothstep(1.,.1,abs(h)/R); o=vec4(0,0,0,a*v1.w); return; }
 vec3 N=normalize(texelFetch(uG1,p,0).xyz*2.-1.),al=texelFetch(uG0,p,0).rgb; al=al*al*.92+.02; vec3 L; float at;
 if(v2.w<1.5){ L=-v/max(l,.01); float x=l/R; at=sat(1.-x*x*x*x); at*=at/(l*l+.6); }
 else { vec3 q=v-up*h; float r=length(q),D=v2.w-2.; vec3 c=q/max(r,.01)*D+up*.7-v; float m=length(c); L=c/max(m,.01); at=1./(m*m*.55+.35)*(r<D?.75:1.)*smoothstep(R,R*.8,l); }
 float nl=sat(dot(N,L)*.75+.25); o=vec4(v1.rgb*v1.a*vG*at*nl*al,0); }`;
// Smoke: soft lumps of soot at half size, lit by sun, sky and the spark or fire inside.
const SMOKE_VS = HEAD + ATMO + GAIN + `layout(location=0) in vec4 i0; layout(location=1) in vec4 i1; layout(location=2) in vec4 i2; layout(location=3) in vec4 i3; uniform int uI; uniform vec3 uShineC;
out vec2 vQ; out float vZ; flat out vec4 vA; flat out vec3 vL,vH,vS,vE; flat out vec2 vR; flat out float vG;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c; vec3 p=i0.xyz; float d=length(p); vec3 z=-p/max(d,.01),x=normalize(cross(vec3(uCY),z)),y=cross(z,x); vec3 v=i3.xyz-z*dot(i3.xyz,z); float sp=length(v);
 float co=cos(i2.w),si=sin(i2.w); vec3 a=x*co+y*si; if(sp>.4){ vec3 vv=v/sp; a=normalize(mix(a*sign(dot(a,vv)+1e-4),vv,sat(sp*.35))); } vec3 b=cross(z,a); float st=1.+min(sp*.11,1.6);
 vec3 w=p+a*c.x*i0.w*st+b*c.y*i0.w; vZ=dot(w,normalize(uCZ)); vA=i1; vA.z*=smoothstep(.25,1.,d/i0.w); vR=vec2(i0.w,st); vL=vec3(dot(i2.xyz,a),dot(i2.xyz,b),dot(i2.xyz,z)); vH=vec3(dot(uSun,a),dot(uSun,b),dot(uSun,z)); vG=gain();
 Pl P=getP(uI); vec3 q=p-P.c; float r=length(q),h=max(r-P.R,0.),ms=dot(q/r,uSun); vS=P.on>.5?uSunCol*sunT(P,h,ms):uSunCol*horizon(P,h,ms); vS=mix(vS,vec3(lum(vS)),.65); vE=(P.on>.5?skyE(P,h,ms)*uSunCol:vec3(0))+uShineC*.35+vec3(.002,.0025,.004); gl_Position=uVP*vec4(w,1); if(d<i0.w*.25) gl_Position=vec4(2,2,2,1); }`;
const SMOKE_FS = HEAD + COLS + `in vec2 vQ; in float vZ; flat in vec4 vA; flat in vec3 vL,vH,vS,vE; flat in vec2 vR; flat in float vG; out vec4 o; uniform sampler2D uZ; uniform sampler3D uN3;
void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; ivec2 fp=min(ivec2(gl_FragCoord.xy)*2+ivec2(int(uFrame)&1,(int(uFrame)>>1)&1),textureSize(uZ,0)-1); float z=texelFetch(uZ,fp,0).r,dz=z>0.?uNear/z-vZ:1e6; if(dz<=0.) discard;
 float h=sqrt(1.-r2),R=vR.x,s=vA.y; vec3 b=vec3(vQ*vec2(vR.y,1.),h*.7),k=b*(.2+.03*R)+vec3(s*3.17,s*7.31+uTime*.021,s*1.7-uTime*.013); float w=textureLod(uN3,k*.8,0.).b-.5; k+=w*.16; float n=textureLod(uN3,k,0.).r,m=textureLod(uN3,k*2.9+uTime*.02,0.).b;
 float D=h*1.2+(n-.55)*2.1+(m-.5)*1.15-.5-vA.x*1.05; if(D<=0.) discard; D=min(D*1.7,1.); float a=1.-exp(-D*vA.z*3.4*h-D*D*vA.z*.8); a*=sat(dz/(R*.45)); a=min(a,.985);
 vec3 lk=normalize(vH)*.05; float occ=sat(.62+(n-textureLod(uN3,k+lk,0.).r)*3.2),N=dot(b,vH); vec3 c=vec3(.017,.0168,.021)*(vS*(.1+.6*sat(N*.6+.4)*occ)+vE*(.5+.35*b.y))/PI;
 float ls=length(vL); if(ls>.001){ float f=sat(dot(b,vL/ls)*.6+.45); vec3 g=mix(COLD*vec3(.75,.7,1.),HOT*vec3(1.,.8,.6),vA.w); c+=g*vG*ls*(f*f*f*1.2+.02)*(1.3-D)*(.3+1.4*n*n); }
 o=vec4(c*a,a); }`;
const LIFT_FS = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uSm,uZ; uniform vec2 uHR;
void main(){ vec2 q=vUV*uHR-.5,f=fract(q); ivec2 b=ivec2(floor(q)),fx=ivec2(int(uFrame)&1,(int(uFrame)>>1)&1),mz=textureSize(uZ,0)-1; float z0=log2(max(texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r,1e-7)); vec4 c=vec4(0); float W=1e-5;
 for(int i=0;i<4;i++){ ivec2 e=ivec2(i&1,i>>1),k=clamp(b+e,ivec2(0),ivec2(uHR)-1); vec4 s=texelFetch(uSm,k,0); vec2 g=mix(1.-f,f,vec2(e)); float z=log2(max(texelFetch(uZ,min(k*2+fx,mz),0).r,1e-7)),w=(g.x*g.y+.004)/(.03+abs(z-z0)); c+=s*w; W+=w; } c/=W; if(c.a<.002) discard; o=c; }`;
// Ribbons: kind 0 light silk, 1 light thread, 2 torn dark cloth, 3 torn dark cloth that faces the camera.
const RIB_VS = HEAD + GAIN + `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3; layout(location=4) in vec4 b0; layout(location=5) in vec4 b1; layout(location=6) in vec4 b2; layout(location=7) in vec4 b3;
out vec2 vQ; out vec4 vC; out vec3 vRel,vN; flat out vec4 vK; flat out float vG;
void main(){ if(a3.w<.5){ gl_Position=vec4(2,2,2,1); return; } bool e=(gl_VertexID&1)==1; float v=(gl_VertexID>>1)==1?1.:-1.; vec4 P=e?b0:a0,S=e?b1:a1; vC=e?b2:a2; vK=a3; vec3 p=P.xyz,t=b0.xyz-a0.xyz; float d=length(p),px=d/uRes.y*.8; bool face=mod(a3.y,2.)>.5; vec3 s=face?normalize(cross(S.xyz,p/max(d,.01))+1e-6):S.xyz; float w=max(P.w,px); vC.a*=min(1.,P.w/px*.8+.2)*step(1e-4,P.w); p+=s*v*w; vN=normalize(cross(t,s)+1e-6); vQ=vec2(S.w,v); vRel=p; vG=gain(); gl_Position=uVP*vec4(p,1); }`;
const RIB_FS = HEAD + COLS + `in vec2 vQ; in vec4 vC; in vec3 vRel,vN; flat in vec4 vK; flat in float vG; out vec4 o; uniform sampler2D uZ; uniform sampler3D uN3; uniform vec3 uShineC,uUp; uniform float uFarK;
void main(){ float z=texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r,d=dot(vRel,normalize(uCZ)),dz=z>0.?uNear/z-d:1e6; if(dz<=0.) discard; float u=vQ.x,v=vQ.y,s=vK.x,L=vK.z,soft=sat(dz*5.)*smoothstep(.5,1.9,d),I=vC.a*soft;
 if(vK.y<.5){ vec3 c=vec3(u*L*.11-uTime*.5,v*.09+s*.37,s*3.7+uTime*.04); float n=textureLod(uN3,c,0.).b-.5,m=textureLod(uN3,c*vec3(1.7,3.5,1.)+.3,0.).b-.5,w=v+n*.62,f=.5+.5*cos(w*9.+s*20.+u*2.5),g=.5+.5*cos(w*23.+s*7.+m*4.); f*=f; g*=g*g;
  float y=v*.5+.5,body=smoothstep(1.,.93,v)*smoothstep(0.,.55,y+m*.7-.04)*(.25+.95*y*y),lead=exp(-(v-.9)*(v-.9)*230.),x=I*(body*(.3+.5*f+.32*g)+lead*1.25); if(x<.003) discard; o=vec4(fire(x*.92)*vC.rgb*x*vG*2.,sat(x*1.2)*.85); return; }
 if(vK.y<1.5){ float a=exp(-v*v*5.)*smoothstep(1.,.7,abs(v))*I; o=vec4(fire(a*1.25)*vC.rgb*a*vG*2.3,sat(a)*.6); return; }
 vec3 c=vec3(u*L*.21-uTime*.05,v*.17*sqrt(L*.2)+s*.71,s*2.3+uTime*.045); float n=textureLod(uN3,c,0.).b-.5,m=textureLod(uN3,c*3.1,0.).b-.5,e=(1.-abs(v))*1.5+n*2.+m*.95-.34-u*.5; float a=smoothstep(0.,.2,e)*sat(vC.a)*soft; if(a<.004) discard; float ed=smoothstep(.34,.02,e),nl=abs(dot(normalize(vN),uSun));
  o=vec4(((vec3(.012,.012,.017)*uSunCol*(.05+.12*nl)*(.012+smoothstep(-.02,.32,dot(uUp,uSun)))*sat((uFarK-.14)/.8)+vec3(.012,.012,.017)*uShineC*.3)+COLD*vG*ed*vC.r*mix(.34,vC.r,sat((uFarK-.14)/.8))*.5+HOT*vG*ed*vC.g*1.5)*a,a*.97); }`;
// Sparks and flares: kind 0 flying ember, 1 the cold spark, 2 warm glow, 3 dark fleck.
const SPARK_VS = HEAD + GAIN + `layout(location=0) in vec4 i0; layout(location=1) in vec4 i1; layout(location=2) in vec4 i2; uniform sampler2D uZ; out vec2 vQ; out vec4 vC; flat out vec2 vK; flat out float vG,vS;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c; vec3 p=i0.xyz; float d=length(p),w=i0.w; vec3 z=p/max(d,.01),x=normalize(cross(z,uCY)),y=cross(x,z); vC=i2; vK=vec2(i1.w,i1.x); vG=gain(); vS=1.;
 if(i1.w<.5||i1.w>2.5){ vec3 v=i1.xyz-z*dot(i1.xyz,z); float s=length(v),px=d/uRes.y*1.1,ww=max(w,px); vC.a*=min(1.,w*w/(ww*ww)*1.3+.12)*smoothstep(.15,.9,d); if(s>.05){ y=v/s; x=cross(z,y); } p+=x*c.x*ww+y*c.y*(ww+s*.022); }
 else { vec4 q=uVP*vec4(p,1); float o=0.; if(q.w>0.) for(int i=0;i<9;i++){ vec2 u=q.xy/q.w*.5+.5+vec2(i%3-1,i/3-1)*.05*w*uRes.yy/uRes*.9/q.w; float zz=textureLod(uZ,u,0.).r; o+=step(zz,(uNear/(q.w-.12*w))); } vS=o/9.; p+=(x*c.x+y*c.y)*w; }
 gl_Position=uVP*vec4(p,1); }`;
const SPARK_FS = HEAD + COLS + `in vec2 vQ; in vec4 vC; flat in vec2 vK; flat in float vG,vS; out vec4 o; uniform sampler2D uZ;
void main(){ float r2=dot(vQ,vQ); if(r2>1.) discard; float edge=1.-r2;
 if(vK.x<.5||vK.x>2.5){ if(texelFetch(uZ,ivec2(gl_FragCoord.xy),0).r>gl_FragCoord.z) discard; float a=exp(-r2*3.4)*edge*vC.a; if(vK.x>2.5) o=vec4(vC.rgb*a,sat(a*1.6)); else o=vec4(vC.rgb*a*vG*2.7,sat(a*1.3)*.7); return; }
 float r=sqrt(r2),s=vK.y; if(vK.x<1.5){ float ray=0.; for(int i=0;i<6;i++){ float f=float(i),a=f*1.0472+(h11(s+f*3.7)-.5)*.9+uTime*(.13+.1*h11(f+s*2.))*(i%2==0?1.:-1.),l=(.16+.75*h11(s*3.+f*7.)*h11(f*5.+floor(uTime*7.+f*.37)*.13))*(.55+.8*vC.g); vec2 e=vec2(cos(a),sin(a)); float u=dot(vQ,e),v=abs(vQ.x*e.y-vQ.y*e.x); ray+=step(0.,u)*sat(1.-u/l)*exp(-v*mix(150.,60.,vC.g)/(1.05-u)); }
  float core=exp(-r2*520.)*3.+exp(-r2*120.),halo=(.012/(r2+.018)-.0118)*edge; vec3 c=vec3(.86,.9,1.)*(core*2.6+ray*.85)+COLD*(halo*1.5+ray*.5); c=mix(c,(HOT*halo*2.6+vec3(1.,.85,.6)*(core*2.4+ray)),vC.b); o=vec4(c*vC.a*vG*mix(.0,1.,vS)*1.5,sat(core)*vS*.5*vC.a); return; }
 float core=exp(-r2*40.),halo=(.02/(r2+.02)-.0196)*edge,x=(core*1.5+halo*.8)*vC.a*mix(.12,1.,vS); o=vec4(fire(x)*vC.rgb*x*vG*1.9,sat(core*vC.a*.8)*vS*.6); }`;

/* ---------- shared batches ---------- */
class Batch { constructor(k, cap) { this.k = k; this.cap = cap; this.n = 0; this.d = new Float32Array(k * cap); } }
const P = { n: 0, G: [0, 0, 0] }; // scratch for ground()
const EMB = 1500, PUF = 620;

class Fx {
  static of(R) { return R.fxShared || (R.fxShared = new Fx(R)); }
  constructor(R) {
    this.R = R; this.t = 0; this.seen = -1; this.tick = 0; this.night = 0; this.c = [0, 0, 0]; this.up = [0, 1, 0]; this.ok = false;
    this.shards = new Batch(16, 1800); this.smoke = new Batch(16, 900); this.rib = new Batch(16, 5600); this.spark = new Batch(12, 1800); this.pool = new Batch(12, 72);
    // loose particles: embers and flecks, and puffs of smoke left behind
    this.eP = new Float64Array(EMB * 3); this.eV = new Float32Array(EMB * 3); this.eA = new Float32Array(EMB * 4); this.ei = 0; // age, life, size, kind
    this.pP = new Float64Array(PUF * 3); this.pV = new Float32Array(PUF * 3); this.pA = new Float32Array(PUF * 8); this.pi = 0; // age, life, size0, size1, density, seed, glow, warm
    if (R.g && R.g.gl) this.hook();
  }
  // ---- per frame
  begin(cam, dt, night) {
    if (night !== undefined) this.night = night; const f = this.R.frame === undefined ? ++this.tick : this.R.frame; if (f === this.seen) return; this.seen = f; this.t += dt; this.dt = dt; this.lampK = mix(3.4, 1, this.night); this.c = cam.pos; this.flushed = false;
    for (const b of [this.shards, this.smoke, this.rib, this.spark, this.pool]) b.n = 0; this.body = null; const S = this.R.sys; if (S) { let m = 1e30; for (const b of S.bodies) { const d = hypot(b.pos[0] - this.c[0], b.pos[1] - this.c[1], b.pos[2] - this.c[2]) - b.R; if (d < m) { m = d; this.body = b; } } const b = this.body, d = hypot(b.pos[0] - this.c[0], b.pos[1] - this.c[1], b.pos[2] - this.c[2]) || 1; this.up = [0, 1, 2].map(i => (this.c[i] - b.pos[i]) / d); }
    this.move(dt);
  }
  // Height of the ground above (negative: below) a world point, measured along up.
  ground(x, y, z) { const b = this.body; if (!b || !b.terrain || b.gas) return 0; const X = x - b.pos[0], Y = y - b.pos[1], Z = z - b.pos[2], l = hypot(X, Y, Z) || 1, G = P.G; G[0] = X / l; G[1] = Y / l; G[2] = Z / l; const h = b.terrain.height(G); return b.R + (b.sea ? max(h, 0) : h) - l; }
  move(dt) {
    const { eP, eV, eA, pP, pV, pA, up: U, t } = this, c = this.c, sp = this.spark, sm = this.smoke;
    for (let i = 0; i < EMB; i++) {
      const j = i * 4, L = eA[j + 1]; if (L <= 0) continue; const a = (eA[j] += dt); if (a >= L) { eA[j + 1] = 0; continue; } const k = i * 3, u = a / L, kind = eA[j + 3], dr = exp(-dt * (kind > 2 ? 1.6 : 1.9)), lift = (kind > 2 ? 0.25 : kind > 0 ? 1.5 : 1.1) * dt, w = dt * 5.5;
      const s = i * 1.7, wx = sin(t * 2.3 + s) * w, wy = cos(t * 1.9 + s * 1.3) * w, wz = sin(t * 2.7 + s * 0.7) * w; eV[k] = eV[k] * dr + U[0] * lift + wx; eV[k + 1] = eV[k + 1] * dr + U[1] * lift + wy; eV[k + 2] = eV[k + 2] * dr + U[2] * lift + wz; eP[k] += eV[k] * dt; eP[k + 1] += eV[k + 1] * dt; eP[k + 2] += eV[k + 2] * dt; if (sp.n >= sp.cap - 60) continue;
      const D = sp.d, o = sp.n++ * 12, fl = 0.75 + 0.25 * sin(t * 23 + i * 5); D[o] = eP[k] - c[0]; D[o + 1] = eP[k + 1] - c[1]; D[o + 2] = eP[k + 2] - c[2]; D[o + 3] = eA[j + 2] * (1 - 0.6 * u); D[o + 4] = eV[k]; D[o + 5] = eV[k + 1]; D[o + 6] = eV[k + 2]; const fade = min(1, (1 - u) * 2.2) * min(1, a * 14);
      if (kind > 2) { D[o + 7] = 3; D[o + 8] = D[o + 9] = 0.004; D[o + 10] = 0.007; D[o + 11] = fade * 0.9; } else if (kind > 0.5) { D[o + 7] = 0; D[o + 8] = 0.5; D[o + 9] = 0.58; D[o + 10] = 1; D[o + 11] = fade * fl * 0.8; } else { const h = 1 - u; D[o + 7] = 0; D[o + 8] = 1; D[o + 9] = 0.17 + 0.42 * h * h * h; D[o + 10] = 0.012 + 0.2 * h * h * h * h; D[o + 11] = fade * fl; }
    }
    for (let i = 0; i < PUF; i++) {
      const j = i * 8, L = pA[j + 1]; if (L <= 0) continue; const a = (pA[j] += dt); if (a >= L) { pA[j + 1] = 0; continue; } const k = i * 3, u = a / L, dr = exp(-dt * 1.7), l = 0.35 * dt; for (let q = 0; q < 3; q++) { pV[k + q] = pV[k + q] * dr + U[q] * l; pP[k + q] += pV[k + q] * dt; } if (sm.n >= sm.cap) continue;
      const D = sm.d, o = sm.n++ * 16; D[o] = pP[k] - c[0]; D[o + 1] = pP[k + 1] - c[1]; D[o + 2] = pP[k + 2] - c[2]; D[o + 3] = mix(pA[j + 2], pA[j + 3], 1 - (1 - u) * (1 - u)); D[o + 4] = u * 0.85; D[o + 5] = pA[j + 5]; D[o + 6] = pA[j + 4] * min(1, a * 9) * (1 - u * u); D[o + 7] = pA[j + 7]; const g = pA[j + 6] * (1 - u) * (1 - u); D[o + 8] = -U[0] * g; D[o + 9] = -U[1] * g; D[o + 10] = -U[2] * g; D[o + 11] = pA[j + 5] * 6 + a * 0.3; D[o + 12] = pV[k]; D[o + 13] = pV[k + 1]; D[o + 14] = pV[k + 2];
    }
  }
  // kind 0 warm ember, 1 cold glint, 3 dark fleck
  ember(x, y, z, vx, vy, vz, size, life, kind = 0) { const i = (this.ei = (this.ei + 1) % EMB), k = i * 3, j = i * 4; this.eP[k] = x; this.eP[k + 1] = y; this.eP[k + 2] = z; this.eV[k] = vx; this.eV[k + 1] = vy; this.eV[k + 2] = vz; this.eA[j] = 0; this.eA[j + 1] = life; this.eA[j + 2] = size; this.eA[j + 3] = kind; }
  puff(x, y, z, vx, vy, vz, s0, s1, life, dens = 1, glow = 0, warm = 0) { const i = (this.pi = (this.pi + 1) % PUF), k = i * 3, j = i * 8, A = this.pA; this.pP[k] = x; this.pP[k + 1] = y; this.pP[k + 2] = z; this.pV[k] = vx; this.pV[k + 1] = vy; this.pV[k + 2] = vz; A[j] = 0; A[j + 1] = life; A[j + 2] = s0; A[j + 3] = s1; A[j + 4] = dens; A[j + 5] = random(); A[j + 6] = glow; A[j + 7] = warm; }
  cloud(x, y, z, size, age, seed, dens, warm, lx, ly, lz, rot, vx = 0, vy = 0, vz = 0) { const b = this.smoke; if (b.n >= b.cap) return; const D = b.d, o = b.n++ * 16; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = age; D[o + 5] = seed; D[o + 6] = dens; D[o + 7] = warm; D[o + 8] = lx; D[o + 9] = ly; D[o + 10] = lz; D[o + 11] = rot; D[o + 12] = vx; D[o + 13] = vy; D[o + 14] = vz; }
  glow(x, y, z, size, kind, seed, r, g, b, a) { const B = this.spark; if (B.n >= B.cap || a < 0.004) return; const D = B.d, o = B.n++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = seed; D[o + 5] = D[o + 6] = 0; D[o + 7] = kind; D[o + 8] = r; D[o + 9] = g; D[o + 10] = b; D[o + 11] = a; }
  // kind 0 dark, 1 light, 2 + r ring of light with radius r
  patch(x, y, z, R, r, g, b, a, U, kind) { const B = this.pool; if (B.n >= B.cap || a < 0.004) return; const D = B.d, o = B.n++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = R; D[o + 4] = r; D[o + 5] = g; D[o + 6] = b; D[o + 7] = a; D[o + 8] = U[0]; D[o + 9] = U[1]; D[o + 10] = U[2]; D[o + 11] = kind; }
  // One point of a ribbon. The last point has more = 0.
  pt(x, y, z, w, sx, sy, sz, u, r, g, b, a, seed, kind, len, more) { const B = this.rib; if (B.n >= B.cap) { if (B.n) B.d[(B.n - 1) * 16 + 15] = 0; return; } const D = B.d, o = B.n++ * 16; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = w; D[o + 4] = sx; D[o + 5] = sy; D[o + 6] = sz; D[o + 7] = u; D[o + 8] = r; D[o + 9] = g; D[o + 10] = b; D[o + 11] = a; D[o + 12] = seed; D[o + 13] = kind; D[o + 14] = len; D[o + 15] = more; }
  // A real light in the scene, ahead of the ones already asked for (the renderer uses the first eight).
  lamp(x, y, z, r, cr, cg, cb) { const c = this.c, L = this.R.lights; if (L) L.unshift({ p: [x + c[0], y + c[1], z + c[2]], r, c: [cr, cg, cb] }); }

  // ---- GPU
  hook() {
    const { R } = this, g = R.g, fx = this, z = R.zoo, d0 = z.draw, m0 = g.mark; this.g = g;
    this.Q = { shard: g.program('shard', SHARD_VS(false), SHARD_FS), shardS: g.program('shardS', SHARD_VS(true), HEAD + 'void main(){}'), pool: g.program('pool', POOL_VS, POOL_FS), smoke: g.program('smoke', SMOKE_VS, SMOKE_FS), lift: g.program('lift', VS3, LIFT_FS), rib: g.program('ribbon', RIB_VS, RIB_FS), spark: g.program('spark', SPARK_VS, SPARK_FS) };
    z.draw = function (P, U, shadow, lod) { d0.call(this, P, U, shadow, lod); fx.solid(U, shadow); }; g.mark = n => { if (n === 'post') fx.paint(m0); m0(n); };
  }
  ready() { if (this.ok) return true; const q = Object.values(this.Q); if (!q.every(p => p.ready || this.g.done(p))) return false; for (const p of q) if (!p.ready) this.g.finish(p); this.build(); return (this.ok = true); }
  build() {
    const { g } = this, gl = g.gl, inst = (b, locs, geo, step = 1) => { b.v = gl.createVertexArray(); gl.bindVertexArray(b.v); if (geo) geo(); b.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferData(gl.ARRAY_BUFFER, b.d.byteLength, gl.DYNAMIC_DRAW); locs.forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, b.k * 4, i * 16); gl.vertexAttribDivisor(l, step); }); gl.bindVertexArray(null); };
    // One splinter: a cut base, three uneven rings and a point. The vertex shader breaks each copy differently.
    const v = [], ix = [], rings = [[0, 0.62], [0.2, 1], [0.52, 0.9], [0.8, 0.52]]; for (const [t, w] of rings) for (const [s, f] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) v.push(t, w, s, f); v.push(1, 0, 0, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { const a = r * 4 + i, b = r * 4 + (i + 1) % 4; ix.push(a, b, b + 4, a, b + 4, a + 4); } for (let i = 0; i < 4; i++) ix.push(12 + i, 12 + (i + 1) % 4, 16); ix.push(0, 2, 1, 0, 3, 2); this.shN = ix.length;
    inst(this.shards, [1, 2, 3, 4], () => { g.buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); g.buf(new Uint8Array(ix), true); });
    inst(this.smoke, [0, 1, 2, 3]); inst(this.rib, [0, 1, 2, 3, 4, 5, 6, 7]); inst(this.spark, [0, 1, 2]); inst(this.pool, [0, 1, 2]);
  }
  fresh() { return this.seen === this.R.frame - 1 && this.ready(); }
  send(b) { const gl = this.g.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.d, 0, b.n * b.k); }
  solid(U, shadow) { if (!this.shards.n || !this.fresh()) return; const { g, shards: b, Q } = this, gl = g.gl; if (this.sentAt !== this.seen) { this.sentAt = this.seen; this.send(b); } g.use(shadow ? Q.shardS : Q.shard, U); gl.bindVertexArray(b.v); gl.drawElementsInstanced(gl.TRIANGLES, this.shN, gl.UNSIGNED_BYTE, 0, b.n); gl.bindVertexArray(null); }
  paint(mark) {
    const { smoke, rib, spark, pool } = this; if (!(smoke.n || rib.n || spark.n || pool.n) || !this.fresh()) return; const { g, R, Q } = this, gl = g.gl, U = { uZ: R.zT, uE: R.expT[R.exp], uG0: R.g0, uG1: R.g1 }; const strip = (b, n = b.n) => { gl.bindVertexArray(b.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
    mark('quell'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (pool.n) { this.send(pool); g.bind(R.hdrOnly, R.w, R.h); g.use(Q.pool, U); strip(pool); }
    if (smoke.n) {
      const w = R.w >> 1, h = R.h >> 1; if (this.sw !== w || this.sh !== h) { if (this.sT) { gl.deleteTexture(this.sT.t); gl.deleteFramebuffer(this.sF); } this.sT = g.tex('2d', 'rgba16f', w, h, { near: 1 }); this.sF = g.fbo([this.sT]); this.sw = w; this.sh = h; }
      this.send(smoke); g.bind(this.sF, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); g.use(Q.smoke, U); strip(smoke); g.bind(R.hdrOnly, R.w, R.h); g.use(Q.lift, { ...U, uSm: this.sT, uHR: [w, h] }); g.fs();
    } else g.bind(R.hdrOnly, R.w, R.h);
    if (rib.n > 1) { this.send(rib); g.use(Q.rib, { ...U, uUp: this.up || [0, 1, 0] }); strip(rib, rib.n - 1); }
    if (spark.n) { this.send(spark); g.use(Q.spark, U); strip(spark); } gl.bindVertexArray(null); gl.disable(gl.BLEND);
  }
}
const VS3 = `#version 300 es
out vec2 vUV; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUV=p*.5+.5; gl_Position=vec4(p,.5,1.); }`;

/* ---------- the Quell ---------- */
const B = new Float32Array(9), SEE = [0, 0, 1], O = [0, 0, 0], K = new Float32Array(12), K2 = new Float32Array(12); // body axes (r, u, f), camera-relative origin, poses
const env = k => ss(0, 0.16, k) * (1 - ss(0.62, 1, k)); // a strike: fast in, slower out
const SIZE = { shade: 3, wisp: 8, warden: 24 }, SHARDS = { shade: 40, wisp: 46, warden: 128 }, BIG = 24, MID = 44;

export class QuellLook {
  constructor(R) { this.R = R; this.fx = Fx.of(R); this.map = new Map(); this.n = 0; }
  // Remember each creature by its object, or by kind and seed when the caller builds new objects every frame.
  state(it) {
    let s = this.map.get(it); if (!s) { for (const [k, q] of this.map) if (q.n < this.n && q.kind === it.kind && q.seed === it.seed) { s = q; this.map.delete(k); break; } this.map.set(it, (s = s || this.make(it))); } s.n = this.n; return s;
  }
  make(it) {
    const N = SHARDS[it.kind] || SHARDS.shade, r = rng(hash((it.seed || 0) * 7919 + 13, N)), s = { kind: it.kind, seed: it.seed, r, N, rn: Float32Array.from({ length: N * 4 }, () => r()), q: new Float32Array(N * 9), on: new Uint8Array(N), u: new Float32Array(N), t: r() * 40, last: [...it.pos], v: [0, 0, 0], f: [...it.f], up: [...it.up], dist: r() * 9, sp: 0, age: 0, emit: 0, tick: 0, turn: 0, sg: it.stage || 0, tips: new Float32Array(N * 3), veil: new Float32Array(N), feet: [], ropes: [], flash: 0, hold: 0, drive: 0, hit: 0 };
    if (it.kind === 'warden') s.ropes = this.rope(it, 9, 13); else if (it.kind === 'wisp') { s.ropes = this.rope(it, 1, 28); } else s.ropes = this.rope(it, 2, 9); return s;
  }
  rope(it, n, m) { return Array.from({ length: n }, () => { const a = new Float64Array(m * 3); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = it.pos[k] - it.f[k] * i * 0.2; return a; }); }

  // who: the traveller's chest. Whatever stands between the eye and it crumbles away.
  draw(list, cam, dt, night = 0, who = null) {
    const fx = this.fx; fx.begin(cam, dt, night); dt = min(dt, 0.05); this.n++; this.lamps = 0; const c = cam.pos; this.near = []; this.see = 0; if (who) { const l = hypot(who[0] - c[0], who[1] - c[1], who[2] - c[2]); if (l > 1.5 && l < 30) { this.see = l; for (let i = 0; i < 3; i++) SEE[i] = (who[i] - c[i]) / l; } }
    for (const it of list || []) {
      if (!it || !it.pos || !it.f || !it.up) continue; const S = SIZE[it.kind]; if (!S) continue; const st = this.state(it), s = (it.scale || 1), dx = it.pos[0] - c[0], dy = it.pos[1] - c[1], dz = it.pos[2] - c[2], d = hypot(dx, dy, dz); if (d > S * s * 320) continue; O[0] = dx; O[1] = dy; O[2] = dz; st.d = d; st.lod = clamp(d / (S * s * 14), 0, 1);
      this.follow(st, it, dt); if (it.kind === 'shade') this.shade(st, it, s * 1.2, dt); else if (it.kind === 'wisp') this.wisp(st, it, s, dt); else this.warden(st, it, s, dt);
    }
    for (const [k, q] of this.map) if (q.n < this.n - 3) this.map.delete(k);
    // the nearest sparks throw real light, the rest use a patch
    this.near.sort((a, b) => a[0] - b[0]); for (let i = 0; i < this.near.length; i++) { const [, x, y, z, r, k, w] = this.near[i], g = fx.lampK; if (i < 2) fx.lamp(x, y, z, r, (4 + 22 * w) * k * g, (4.6 + 12 * w) * k * g, (10 - 6 * w) * k * g); else fx.patch(x, y, z, r * 0.7, 0.4 + w * 1.8, 0.47 + w * 0.5, 1 - w * 0.8, k * 0.9, fx.up, 1); }
  }
  // Smoothed motion, facing and lean.
  follow(st, it, dt) {
    const p = it.pos, l = st.last, v = st.v; st.t += dt; st.age += dt; const j = hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]); if (dt > 0) { const k = j > 40 ? 0 : 1 / dt, e = 1 - exp(-dt * 12); for (let i = 0; i < 3; i++) v[i] += ((p[i] - l[i]) * k - v[i]) * e; } l[0] = p[0]; l[1] = p[1]; l[2] = p[2];
    const sp = hypot(v[0], v[1], v[2]); st.sp = sp; st.dist += sp * dt; const f = st.f, u = st.up, e = dt > 0 ? 1 - exp(-dt * (it.kind === 'warden' ? 2.5 : 11)) : 1; let t = 0;
    const cx = (f[1] * it.f[2] - f[2] * it.f[1]) * it.up[0] + (f[2] * it.f[0] - f[0] * it.f[2]) * it.up[1] + (f[0] * it.f[1] - f[1] * it.f[0]) * it.up[2]; st.turn += (clamp(cx * 5, -1, 1) - st.turn) * min(1, dt * 6);
    for (let i = 0; i < 3; i++) { f[i] += (it.f[i] - f[i]) * e; u[i] += (it.up[i] - u[i]) * e; } t = 1 / (hypot(f[0], f[1], f[2]) || 1); f[0] *= t; f[1] *= t; f[2] *= t; let rx = f[1] * u[2] - f[2] * u[1], ry = f[2] * u[0] - f[0] * u[2], rz = f[0] * u[1] - f[1] * u[0]; t = 1 / (hypot(rx, ry, rz) || 1); rx *= t; ry *= t; rz *= t; 
    B[0] = rx; B[1] = ry; B[2] = rz; B[3] = ry * f[2] - rz * f[1]; B[4] = rz * f[0] - rx * f[2]; B[5] = rx * f[1] - ry * f[0]; B[6] = f[0]; B[7] = f[1]; B[8] = f[2];
    st.burn = sat((it.hurt || 0) * 1.1); const D = it.dissolve || 0; st.cool = it.state === 'flee' || D < (st.wasD ?? 1) - 1e-6 || (st.cool && D > 0 && D <= st.wasD); st.wasD = D; st.flash = D > 0 && !st.cool ? max(st.flash * exp(-dt * 5), exp(-(((D - 0.12) / 0.09) ** 2))) : 0;
  }
  // One splinter. Local place, long axis and flat side go in; a spring carries it there, so shapes flow into each other and nothing snaps.
  shard(st, i, s, dt, x, y, z, dx, dy, dz, nx, ny, nz, L, W, T, cold, dis, om = 13, lag = 0, snap = 0) {
    const q = st.q, o = i * 9, v = st.v, tx = (B[0] * x + B[3] * y + B[6] * z) * s - v[0] * lag, ty = (B[1] * x + B[4] * y + B[7] * z) * s - v[1] * lag, tz = (B[2] * x + B[5] * y + B[8] * z) * s - v[2] * lag, ax = B[0] * dx + B[3] * dy + B[6] * dz, ay = B[1] * dx + B[4] * dy + B[7] * dz, az = B[2] * dx + B[5] * dy + B[8] * dz;
    if (!st.on[i] || snap) { st.on[i] = 1; q[o] = tx; q[o + 1] = ty; q[o + 2] = tz; q[o + 3] = q[o + 4] = q[o + 5] = 0; q[o + 6] = ax; q[o + 7] = ay; q[o + 8] = az; }
    else { const k = om * om * dt, c = max(0, 1 - 1.25 * om * dt), e = 1 - exp(-om * 0.9 * dt); q[o + 3] = q[o + 3] * c + (tx - q[o]) * k; q[o + 4] = q[o + 4] * c + (ty - q[o + 1]) * k; q[o + 5] = q[o + 5] * c + (tz - q[o + 2]) * k; q[o] += q[o + 3] * dt; q[o + 1] += q[o + 4] * dt; q[o + 2] += q[o + 5] * dt; q[o + 6] += (ax - q[o + 6]) * e; q[o + 7] += (ay - q[o + 7]) * e; q[o + 8] += (az - q[o + 8]) * e; }
    const gx = q[o + 6], gy = q[o + 7], gz = q[o + 8], hl = L * s * 0.5; if (this.see || st.veil[i] > 0) { const h = this.see ? this.hides(O[0] + q[o], O[1] + q[o + 1], O[2] + q[o + 2], gx, gy, gz, hl, W * s * 0.5) : 0, e = (st.veil[i] += clamp(h - st.veil[i], -dt * 1.6, dt * 3.2)); if (e > 0.01 && e > dis) { dis = e; st.thin = 1; } else st.thin = 0; } else st.thin = 0; st.tips[i * 3] = q[o] + gx * hl; st.tips[i * 3 + 1] = q[o + 1] + gy * hl; st.tips[i * 3 + 2] = q[o + 2] + gz * hl; if (L * s < 0.012 || dis >= 0.98) return;
    const b = this.fx.shards; if (b.n >= b.cap) return; const D = b.d, n = b.n++ * 16, rn = st.rn; D[n] = O[0] + q[o]; D[n + 1] = O[1] + q[o + 1]; D[n + 2] = O[2] + q[o + 2]; D[n + 3] = L * s; D[n + 4] = gx; D[n + 5] = gy; D[n + 6] = gz; D[n + 7] = W * s; D[n + 8] = B[0] * nx + B[3] * ny + B[6] * nz; D[n + 9] = B[1] * nx + B[4] * ny + B[7] * nz; D[n + 10] = B[2] * nx + B[5] * ny + B[8] * nz; D[n + 11] = T * s; D[n + 12] = rn[i * 4 + 3] * 37 + 1; D[n + 13] = st.burn * (0.5 + 0.5 * rn[i * 4]); D[n + 14] = cold; D[n + 15] = st.thin ? -2 - dis : st.cool || st.D <= 0 ? -dis : dis; /* below -2: worn thin only for the eye */
    // crumbling edges shed embers
    if (dis > 0.04 && st.D > 0 && random() < dt * (34 + 20 * min(1, L * s * 0.2)) * (st.kind === 'shade' ? 1 : st.kind === 'wisp' ? 0.8 : 0.5)) { const a = (random() - 0.5) * 2 * hl, w = (random() - 0.5) * W * s, c = this.fx.c, z = 0.25 + 0.35 * min(3, s * L * 0.3); this.fx.ember(D[n] + gx * a + D[n + 8] * w + c[0], D[n + 1] + gy * a + D[n + 9] * w + c[1], D[n + 2] + gz * a + D[n + 10] * w + c[2], v[0] * 0.3 + (random() - 0.5) * 2.4 * z + B[3] * z * 1.6, v[1] * 0.3 + (random() - 0.5) * 2.4 * z + B[4] * z * 1.6, v[2] * 0.3 + (random() - 0.5) * 2.4 * z + B[5] * z * 1.6, (0.008 + 0.017 * random() * random()) * (1 + 0.7 * min(5, L * s * 0.25)), 0.9 + 1.7 * random(), st.cool ? (random() < 0.3 ? 1 : 3) : 0); }
  }
  // 0..1: how much a splinter at (x y z) from the eye stands in front of the traveller. g: its long axis, hl and hw: half its length and width.
  hides(x, y, z, gx, gy, gz, hl, hw) {
    const S = SEE, b = gx * S[0] + gy * S[1] + gz * S[2], d = x * S[0] + y * S[1] + z * S[2], e = x * gx + y * gy + z * gz, k = 1 - b * b; let u = k > 1e-3 ? clamp((d * b - e) / k, -hl, hl) : 0, t = clamp(d + u * b, 0, this.see); u = clamp(t * b - e, -hl, hl);
    const f = hypot(x + gx * u - S[0] * t, y + gy * u - S[1] * t, z + gz * u - S[2] * t) - hw * 0.7, R = 0.35 + 0.9 * (t / this.see); return t > this.see - 0.8 ? 0 : ss(R + 0.9, R, f);
  }
  lx(x, y, z, k) { return B[k] * x + B[3 + k] * y + B[6 + k] * z; }
  // The cold spark with its flare, light and the pool of dark under it.
  spark(st, it, s, x, y, z, size, w, D, R) {
    const fx = this.fx, X = O[0] + this.lx(x, y, z, 0) * s, Y = O[1] + this.lx(x, y, z, 1) * s, Z = O[2] + this.lx(x, y, z, 2) * s, flick = 0.86 + 0.14 * sin(st.t * 31) * sin(st.t * 17 + 2), live = 1 - ss(0.1, 0.34, D), veil = this.see ? this.hides(X, Y, Z, 1, 0, 0, 0, size * 0.5) : 0, a = flick * live * (1 - 0.45 * st.burn * (0.5 + 0.5 * sin(st.t * 60))) * (1 - 0.72 * veil), warm = st.cool ? 0 : sat(st.burn * 0.4 + ss(0, 0.12, D));
    fx.glow(X, Y, Z, size * (1 + 1.1 * w), 1, st.rn[0] * 50, 1, 0.35 + 0.65 * w, warm, a * (0.8 + 0.9 * w)); if (st.flash > 0.02) fx.glow(X, Y, Z, size * 3.4 * (0.6 + st.flash * 0.6), 2, 0, 1, 1, 1, st.flash * 1.1); this.near.push([st.d, X, Y, Z, R * (1 + 0.4 * w), (a * (0.6 + 1.1 * w) + st.flash * 3) * R * 0.14, warm]); st.sx = X; st.sy = Y; st.sz = Z; st.warm = warm;
  }
  // A ribbon of torn dark along a rope of world points.
  cloth(st, rp, m, W, seed, a, cold, warm, prof, sway) {
    const fx = this.fx, c = fx.c, t = st.t; let L = 0; for (let i = 1; i < m; i++) L += hypot(rp[i * 3] - rp[i * 3 - 3], rp[i * 3 + 1] - rp[i * 3 - 2], rp[i * 3 + 2] - rp[i * 3 - 1]);
    for (let i = 0; i < m; i++) { const j = i * 3, u = i / (m - 1), a0 = max(0, i - 1) * 3, b0 = min(m - 1, i + 1) * 3; let tx = rp[a0] - rp[b0], ty = rp[a0 + 1] - rp[b0 + 1], tz = rp[a0 + 2] - rp[b0 + 2]; const l = 1 / (hypot(tx, ty, tz) || 1), w = sin(t * 3.1 - i * 0.55 + seed * 9) * sway * u; tx *= l; ty *= l; tz *= l; fx.pt(rp[j] - c[0] + B[0] * w + B[3] * w * 0.6, rp[j + 1] - c[1] + B[1] * w + B[4] * w * 0.6, rp[j + 2] - c[2] + B[2] * w + B[5] * w * 0.6, W * prof(u), tx, ty, tz, u, cold, warm, 0, a, seed, 3, L, i < m - 1 ? 1 : 0); }
  }
  // Pull a rope along behind a moving point; it keeps drifting a little like smoke.
  tow(rp, m, x, y, z, gap, dt, lift, t) { rp[0] = x; rp[1] = y; rp[2] = z; for (let i = 1; i < m; i++) { const j = i * 3, w = lift * dt; rp[j] += B[3] * w + sin(t * 1.3 + i * 0.7) * w * 0.8; rp[j + 1] += B[4] * w + sin(t * 1.7 + i * 0.6) * w * 0.8; rp[j + 2] += B[5] * w + cos(t * 1.1 + i * 0.8) * w * 0.8; const dx = rp[j] - rp[j - 3], dy = rp[j + 1] - rp[j - 2], dz = rp[j + 2] - rp[j - 1], l = hypot(dx, dy, dz) || 1e-3; if (l > gap * 30) { rp[j] = rp[j - 3]; rp[j + 1] = rp[j - 2]; rp[j + 2] = rp[j - 1]; continue; } if (l > gap) { const k = gap / l; rp[j] = rp[j - 3] + dx * k; rp[j + 1] = rp[j - 2] + dy * k; rp[j + 2] = rp[j - 1] + dz * k; } } }

  // Shade: a breaking wave of glass that keeps falling forward out of itself. Blades are born at the front, ride
  // over the crest and crumble at the tail, while long oars stab the ground, stay planted and shatter behind.
  shade(st, it, s, dt) {
    const fx = this.fx, { t, rn, sp, v } = st, w = ss(0, 1, it.wind || 0), k = env(it.strike || 0), D = (st.D = it.dissolve || 0), born = ss(0, 0.7, st.age), conv = st.dist * 0.13 / s + t * 0.08, N1 = 22, w1 = w * (1 - k), lean = st.turn * 0.35, shake = w1 * 0.02;
    for (let i = 0; i < N1; i++) {
      const j = i * 4, u = (i / N1 + conv) % 1, snap = u < st.u[i] - 0.5; st.u[i] = u; const sd = i & 1 ? 1 : -1, a = rn[j], b = rn[j + 1], g = ss(0, 0.12, u) * (1 - ss(0.72, 1, u)) * born, p = sin(PI * pow(u, 0.62));
      let th = u < 0.32 ? mix(-0.6, 0.5, u / 0.32) : mix(0.5, 2.05, (u - 0.32) / 0.68), y = 0.62 + 0.72 * p * (1 - 0.2 * u), z = 1.0 - 2.15 * u, x = sd * (0.05 + 0.15 * p);
      // wind-up: every blade swings up and out into an open fan behind the spark. strike: they shut into one long point.
      const fan = ((i * 7) % N1) / N1, sp1 = mix(mix(sd * (0.12 + 0.3 * a), sd * 2.2 * fan, w1), sd * 0.05, k) + lean; th = mix(mix(th, 1.45 + 0.35 * a, w1), mix(-0.1, 0.12, u), k); y = mix(mix(y, 0.85 + 0.25 * a, w1), 0.86 + 0.13 * sin(u * 9 + i), k); z = mix(mix(z, 0.12 - 0.4 * u, w1), 2.0 - 2.7 * u, k); x = mix(mix(x, sd * 0.3 * fan, w1), sd * 0.09, k) + lean * (y - 0.4);
      const L = (0.72 + 0.62 * p) * (0.7 + 0.6 * b) * (1 + 0.3 * w1 + 0.5 * k) * mix(g, max(g, 0.75 * born), w1), W = (0.13 + 0.12 * p) * (0.7 + 0.6 * a), dis = sat(D * 1.7 - a * 0.7), up = D * D * 0.9 * (0.4 + b), ex = 0.36 * L * w1;
      this.shard(st, i, s, dt, x + ex * sp1 * 0.7 + (random() - 0.5) * shake, y + ex + up + 0.03 * sin(t * 2.2 + i) + (random() - 0.5) * shake, z, sp1, sin(th), cos(th), sd * sin(th) + 0.01, -sp1 * 0.9, 0.35 + 0.5 * w1, L, W, 0.06, 0.1 + 0.42 * w1 + 0.25 * k, dis, 15, 0.02 * u, snap);
    }
    // oars
    const stride = 2.5 * s, idle = 1 - sat(sp / 1.2); st.step = (st.step || 0) + (sp * dt) / stride + idle * dt * 0.09;
    for (let i = 0; i < 6; i++) {
      const sd = i & 1 ? 1 : -1, f = st.feet[i] || (st.feet[i] = { p: [0, 0, 0], set: 0, h: 0 }), ph = (st.step + i / 6 + rn[i] * 0.05) % 1, on = ph < 0.62, hz = 0.5 - 0.62 * ((i >> 1) / 2) , n = N1 + i, j = n * 4; 
      if (on && !f.set) { const X = sd * (0.52 + 0.16 * rn[j]), Z = hz + 0.62 - idle * 0.4, q = f.p; for (let c = 0; c < 3; c++) q[c] = it.pos[c] + this.lx(X, 0, Z, c) * s; const h = fx.ground(q[0], q[1], q[2]); q[0] += B[3] * h; q[1] += B[4] * h; q[2] += B[5] * h; f.set = 1; if (sp > 3 && st.lod < 0.6 && D < 0.05) { fx.puff(q[0], q[1], q[2], v[0] * 0.1, v[1] * 0.1, v[2] * 0.1, 0.12 * s, 0.4 * s, 0.7, 0.45); } } if (!on) f.set = 0;
      const rx = f.p[0] - it.pos[0], ry = f.p[1] - it.pos[1], rz = f.p[2] - it.pos[2]; let fx1 = (rx * B[0] + ry * B[1] + rz * B[2]) / s, fy = (rx * B[3] + ry * B[4] + rz * B[5]) / s, fz = (rx * B[6] + ry * B[7] + rz * B[8]) / s; let grow = 1, dis = sat(D * 1.7 - rn[j] * 0.7); const qh = (ph - 0.62) / 0.38;
      if (!on) { if (qh < 0.45) { dis = max(dis, qh * 2.1); fy += qh * 0.3; } else { grow = ss(0.45, 1, qh); fx1 = sd * 0.5; fz = hz + 0.62; fy = 0.55 * (1 - grow); } } const hx = sd * 0.14, hy = 1.08 - 0.3 * w1 + D * 0.5, hz2 = hz * 0.8 + k * 0.7 - w1 * 0.3; let dx = fx1 - hx, dy = fy - 0.06 - hy, dz = fz - hz2; const l = hypot(dx, dy, dz) || 1, sn = !on && qh > 0.42 && qh < 0.55; dx /= l; dy /= l; dz /= l; const L = min(l * 1.22, 2.1) * grow * born;
      this.shard(st, n, s, dt, fx1 - dx * L * 0.5, fy - 0.06 - dy * L * 0.5, fz - dz * L * 0.5, dx, dy, dz, sd * 0.5, 0.1, 1, L, 0.12 + 0.05 * rn[j + 1], 0.06, 0.08 + 0.2 * w1, dis, 30, 0, sn || (on && ph < 0.05));
    }
    // splinters that have not found a place yet
    for (let i = N1 + 6; i < (st.lod < 0.7 ? st.N : N1 + 6); i++) { const j = i * 4, a = t * (0.9 + rn[j]) * (1 + 2.5 * w1) + rn[j] * TAU, r = (0.34 + 0.62 * rn[j + 1]) * (1 - 0.5 * w1) + D * 1.2, back = -0.25 - 0.9 * rn[j + 2] * (1 - w1) + 0.6 * w1, tw = t * 3 * (rn[j] - 0.5) + i; this.shard(st, i, s, dt, cos(a) * r * 0.75, 0.95 + sin(a) * r * 0.55 + D * rn[j + 1], back + k * 1.1, sin(tw), cos(tw) * 0.6, cos(tw), cos(tw), 0.3, -sin(tw), (0.13 + 0.2 * rn[j + 2]) * born, 0.07 + 0.05 * rn[j], 0.035, 0.3 + 0.4 * w1, sat(D * 1.9 - rn[j]), 7, 0.045 * (0.5 + rn[j])); }
    const sy = mix(mix(0.98, 1.12, w1), 0.88, k), sz = mix(mix(0.42, 0.5, w1), 1.35, k); this.spark(st, it, s, lean * 0.4, sy, sz, 0.55 * s, w1 * 0.85 + k * 0.5, D, 6.5 * s);
    // smoke that belongs to the body, and smoke it leaves behind
    const near = 1 - st.lod, live = (1 - ss(0.35, 1, D)) * born, C = near > 0.4 ? 7 : 4, wv = 0.06 * sp; for (let i = 0; i < C; i++) { const a = rn[i * 4 + 2], u = i / C, bx = (a - 0.5) * 0.45, by = 0.66 + 0.28 * sin(u * 3 + 0.4) - 0.25 * u + 0.06 * sin(t * 1.7 + i * 2) + D * 0.6 * a, bz = mix(0.35, -1.35, u) - w1 * 0.3 + k * (0.9 - u), X = O[0] + this.lx(bx, by, bz, 0) * s - v[0] * 0.02 * i, Y = O[1] + this.lx(bx, by, bz, 1) * s - v[1] * 0.02 * i, Z = O[2] + this.lx(bx, by, bz, 2) * s - v[2] * 0.02 * i, lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = (0.022 + 0.05 * w1 + st.flash * 0.3) / (d2 / (s * s) + 0.1) / sqrt(d2 + 0.01); fx.cloud(X, Y, Z, (0.4 + 0.3 * sin(u * PI)) * s * (1 + D * 0.7) * (1 - 0.15 * w1), 0.12 + D * 0.5 + 0.1 * u, a * 9 + i, 0.85 * live, st.warm, lx * g, ly * g, lz * g, t * 0.3 * (a - 0.5) + i, v[0] * wv, v[1] * wv, v[2] * wv); }
    st.emit += dt * (4 + sp * 0.95) * (0.35 + 0.65 * near) * live; while (st.emit > 1) { st.emit--; const a = random(), X = (random() - 0.5) * 0.5, Y = 0.45 + 0.75 * random(), Z = -0.5 - 0.7 * random(), q = random() * dt; fx.puff(it.pos[0] + this.lx(X, Y, Z, 0) * s - v[0] * q, it.pos[1] + this.lx(X, Y, Z, 1) * s - v[1] * q, it.pos[2] + this.lx(X, Y, Z, 2) * s - v[2] * q, v[0] * 0.3 + (a - 0.5) * 0.6, v[1] * 0.3 + (random() - 0.5) * 0.5, v[2] * 0.3 + (random() - 0.5) * 0.6, (0.28 + 0.2 * a) * s, (0.75 + 0.5 * a) * s, 0.7 + 0.7 * a, 0.6 * live, 0, 0); if (random() < 0.3 && near > 0.3) fx.ember(it.pos[0] + this.lx(X, Y, Z, 0) * s, it.pos[1] + this.lx(X, Y, Z, 1) * s, it.pos[2] + this.lx(X, Y, Z, 2) * s, v[0] * 0.4, v[1] * 0.4, v[2] * 0.4, 0.014 + 0.016 * random(), 0.8 + random(), random() < 0.25 ? 1 : 3); }
    if (st.lod < 0.75) for (let i = 0; i < 2; i++) { const rp = st.ropes[i], a = i ? 1 : -1; this.tow(rp, 9, it.pos[0] + this.lx(a * 0.14, 1.0 - 0.25 * i, -0.15 - 0.3 * i, 0) * s, it.pos[1] + this.lx(a * 0.14, 1.0 - 0.25 * i, -0.15 - 0.3 * i, 1) * s, it.pos[2] + this.lx(a * 0.14, 1.0 - 0.25 * i, -0.15 - 0.3 * i, 2) * s, 0.32 * s, dt, 0.35 * s, t); this.cloth(st, rp, 9, 0.24 * s, rn[i] + i, 0.97 * live * (1 - ss(0.05, 0.4, D)), 0.12 + 0.4 * w1, st.burn * 0.5 + (st.cool ? 0 : D), u => (0.08 + 1.3 * sin(PI * pow(u, 0.55))) * (1 - u * 0.6), 0.16 * s); }
    fx.patch(O[0], O[1], O[2], 2.7 * s * (1 + 0.25 * w1), rn[1] * 9, 0, rn[2] * 9, 0.52 * live, st.up, 0);
    if (st.burn > 0.3 && random() < dt * 60 * st.burn) this.scorch(st, it, 0.9 * s, s);
  }
  scorch(st, it, h, s) { const X = (random() - 0.5) * 1.1, Z = (random() - 0.5) * 1.6; this.fx.ember(it.pos[0] + this.lx(X * s, h, Z * s, 0), it.pos[1] + this.lx(X * s, h, Z * s, 1), it.pos[2] + this.lx(X * s, h, Z * s, 2), (random() - 0.5) * 5, (random() - 0.5) * 5, (random() - 0.5) * 5, 0.02 + 0.02 * random(), 0.4 + 0.5 * random(), 0); }

  // Wisp: a torn pennant that swims. A ring of blades opens and shuts round the spark, a long cloth follows the path
  // it really flew, and one side only carries a row of oars like a broken sail.
  wisp(st, it, s, dt) {
    const fx = this.fx, { t, rn, sp, v } = st, w = ss(0, 1, it.wind || 0), k = env(it.strike || 0), D = (st.D = it.dissolve || 0), w1 = w * (1 - k), born = ss(0, 0.8, st.age), M = 28, rp = st.ropes[0], c = fx.c, gap = 0.29 * s * (1 - 0.45 * w1 + 0.25 * k);
    this.tow(rp, M, it.pos[0], it.pos[1], it.pos[2], gap, dt, 0.12 * s, t); const sx = (st.X ||= new Float32Array(M * 3)), roll = t * 0.55 + st.turn * 1.2, amp = (0.34 + 0.25 * w1) * (1 - 0.8 * k) * s;
    // swimming motion laid over the flown path
    for (let i = 0; i < M; i++) { const j = i * 3, u = i / (M - 1), a = sin(i * 0.42 - t * 5.2) * amp * ss(0, 0.35, u), b = cos(i * 0.31 - t * 3.7) * amp * 0.6 * ss(0, 0.4, u) + w1 * sin(i * 0.9 + t * 6) * 0.35 * s * u; for (let q = 0; q < 3; q++) sx[j + q] = rp[j + q] - it.pos[q] + B[q] * a + B[3 + q] * b; }
    const side = (i, a) => { const j = i * 3, p0 = max(0, i - 1) * 3, p1 = min(M - 1, i + 1) * 3; let tx = sx[p0] - sx[p1], ty = sx[p0 + 1] - sx[p1 + 1], tz = sx[p0 + 2] - sx[p1 + 2]; let l = 1 / (hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l; let rx = ty * B[5] - tz * B[4], ry = tz * B[3] - tx * B[5], rz = tx * B[4] - ty * B[3]; l = 1 / (hypot(rx, ry, rz) || 1); rx *= l; ry *= l; rz *= l; const ux = ry * tz - rz * ty, uy = rz * tx - rx * tz, uz = rx * ty - ry * tx, ca = cos(a), sa = sin(a); K[0] = tx; K[1] = ty; K[2] = tz; K[3] = rx * ca + ux * sa; K[4] = ry * ca + uy * sa; K[5] = rz * ca + uz * sa; return j; };
    const loc = (x, y, z, q) => (x * B[q * 3] + y * B[q * 3 + 1] + z * B[q * 3 + 2]) / s, put = (n, x, y, z, dx, dy, dz, nx, ny, nz, L, W, T, g, dis, om) => { this.shard(st, n, s, dt, loc(x, y, z, 0), loc(x, y, z, 1), loc(x, y, z, 2), loc(dx, dy, dz, 0) * s, loc(dx, dy, dz, 1) * s, loc(dx, dy, dz, 2) * s, loc(nx, ny, nz, 0) * s, loc(nx, ny, nz, 1) * s, loc(nx, ny, nz, 2) * s, L, W, T, g, dis, om); };
    const lit = 1 - ss(0.3, 0.95, D), L = gap * M; for (const [m, wd, a0, sd, al] of [[M - 4, 0.8, 0.9, 0.3, 0.97], [M, 0.34, 2.9, 0.75, 0.95]]) for (let i = 0; i < m; i++) { const u = i / (m - 1), j = side(i, roll + a0 + (sd < 0.5 ? sin(t * 4.4 - i * 0.42) * 0.3 * (1 - k) - w1 * 0.35 : u * 1.9)); const W = wd * s * (0.25 + 1.1 * sin(PI * pow(u, 0.55))) * born, off = W * 0.55; fx.pt(O[0] + sx[j] + K[3] * off, O[1] + sx[j + 1] + K[4] * off, O[2] + sx[j + 2] + K[5] * off, W, K[3], K[4], K[5], u, 0.12 + 0.6 * w1, st.burn * 0.5 + (st.cool ? 0 : D * 1.2), 0, al * lit * (1 - ss(0.1, 0.55, D)), sd + rn[0], 2, L, i < m - 1 ? 1 : 0); }
    // ring of blades
    const ph = mix(mix(0.42 + 0.12 * sin(t * 1.6), 1.75, w1), 0.06, k); for (let i = 0; i < 7; i++) { const j = i * 4, a = i / 7 * TAU + roll * 0.7, ca = cos(a), sa = sin(a), l = (0.75 + 0.75 * rn[j]) * (1 + 0.45 * w1 + 0.5 * k) * born, r0 = 0.13 + 0.12 * w1, sp1 = sin(ph + rn[j + 1] * 0.2), cp = cos(ph + rn[j + 1] * 0.2), h = l * 0.42; this.shard(st, i, s, dt, ca * (r0 + sp1 * h), sa * (r0 + sp1 * h), 0.05 + cp * h, ca * sp1, sa * sp1, cp, -sa, ca, 0, l, 0.2 + 0.08 * rn[j + 2], 0.06, 0.18 + 0.7 * w1, sat(D * 1.7 - rn[j] * 0.7), 18); }
    // spine slivers and the one-sided row of oars
    for (let n = 7; n < 25; n++) { const i = 1 + (n - 7) * 1.4 | 0, r = n * 4, j = side(i, roll + n * 2.4), u = i / M; const q = 0.09 * s; put(n, sx[j] + K[3] * q, sx[j + 1] + K[4] * q, sx[j + 2] + K[5] * q, -K[0] + K[3] * 0.22, -K[1] + K[4] * 0.22, -K[2] + K[5] * 0.22, K[3], K[4], K[5], (0.62 * (1 - u * 0.55) * (0.7 + 0.6 * rn[r])) * born, 0.17 * (1 - 0.5 * u), 0.06, 0.12 + 0.4 * w1, sat(D * 1.7 - rn[r] * 0.7), 22); }
    for (let n = 25; n < (st.lod < 0.7 ? st.N : 40); n++) { const m = n - 25, sm = m >= 15, i = sm ? 3 + (m - 15) * 3 : 1 + m, r = n * 4, x = sm ? 0.35 : m / 14, beat = sin(t * 4.4 - m * 0.42) * 0.42 * (1 - k) - w1 * 0.5, j = side(i, roll + (sm ? PI : 0) + 0.9 + beat * 0.7), l = (sm ? 0.6 : 0.5 + 2.1 * sin(PI * pow(x * 0.92 + 0.06, 0.62))) * (0.82 + 0.36 * rn[r]) * born * (1 - 0.35 * k), bk = mix(0.75 + beat * 0.4, 2.4, k), h = l * s * 0.47; let dx = K[3] - K[0] * bk, dy = K[4] - K[1] * bk, dz = K[5] - K[2] * bk; const e = 1 / hypot(dx, dy, dz); dx *= e; dy *= e; dz *= e; put(n, sx[j] + dx * h, sx[j + 1] + dy * h, sx[j + 2] + dz * h, dx, dy, dz, K[1] * K[5] - K[2] * K[4], K[2] * K[3] - K[0] * K[5], K[0] * K[4] - K[1] * K[3], l, 0.085 + 0.04 * rn[r + 1], 0.035, 0.1 + 0.45 * w1, sat(D * 1.7 - rn[r] * 0.7), 20); }
    this.spark(st, it, s, 0, 0, 0.16 + k * 0.3, 0.66 * s, w1 * 0.9 + k * 0.5, D, 7 * s); const near = 1 - st.lod, live = lit * born;
    const C = near > 0.4 ? 8 : 4; for (let i = 0; i < C; i++) { const a = rn[i * 4 + 2], j = min(M - 1, (i * M / C * 0.8) | 0) * 3, X = O[0] + sx[j] + (a - 0.5) * 0.2 * s, Y = O[1] + sx[j + 1], Z = O[2] + sx[j + 2], lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = (0.022 + 0.05 * w1) / (d2 / (s * s) + 0.1) / sqrt(d2 + 0.01); fx.cloud(X, Y, Z, (0.42 - 0.018 * i) * s, 0.2 + 0.3 * D + 0.03 * i, a * 9 + i, 0.75 * live, st.warm, lx * g, ly * g, lz * g, t * (a - 0.5) + i, v[0] * 0.3, v[1] * 0.3, v[2] * 0.3); }
    st.emit += dt * (3 + sp * 0.55) * (0.35 + 0.65 * near) * live; while (st.emit > 1) { st.emit--; const a = random(), j = (random() * random() * M | 0) * 3; fx.puff(sx[j] + it.pos[0], sx[j + 1] + it.pos[1], sx[j + 2] + it.pos[2], v[0] * 0.15 + (a - 0.5) * 0.5, v[1] * 0.15 + (random() - 0.5) * 0.5, v[2] * 0.15 + (random() - 0.5) * 0.5, 0.22 * s, (0.8 + 0.7 * a) * s, 1 + a, 0.3 * live); if (near > 0.3 && random() < 0.3) fx.ember(sx[j] + it.pos[0], sx[j + 1] + it.pos[1], sx[j + 2] + it.pos[2], v[0] * 0.2, v[1] * 0.2, v[2] * 0.2, 0.014 + 0.014 * random(), 1 + random(), random() < 0.3 ? 1 : 3); }
    if (st.burn > 0.3 && random() < dt * 60 * st.burn) this.scorch(st, it, 0, s);
  }

  // Warden: one knot of darkness, undone a turn at every stage. 0: a wrung sheaf of standing slabs, tied shut.
  // 1: the knot unwinds into a great open stair that turns round the spark. 2: the stair bursts and the burst is held in the air.
  pose(st, i, g, it, o, w0, k0, D) {
    const rn = st.rn, j = i * 4, a = rn[j], b = rn[j + 1], c = rn[j + 2], t = st.t, big = i < BIG, mid = !big && i < BIG + MID, n = big ? i : mid ? i - BIG : i - BIG - MID, mv = it.move || (g ? 'low' : 'slam'), slam = mv === 'slam', rain = mv === 'rain', w1 = slam || rain ? w0 * 0.25 : w0, k = slam || rain ? 0 : k0; let x, y, z, dx, dy, dz, nx, ny, nz, L, W, T;
    if (g === 0) {
      const tw = 2.15 + 0.1 * sin(t * 0.45) - 0.75 * w1, sway = 0.05 * sin(t * 0.6);
      if (big) {
        const inn = i >= 14, an = inn ? (i - 14) * 0.6283 + 0.3 : i * 0.4488 + (a - 0.5) * 0.2, Rb = inn ? 3.3 : 5.1 + b * 0.7, Rt = (inn ? 2.9 : 4.0 + c * 1.4) * (1 + 0.5 * w1), H = inn ? 19 + 5.5 * b : 13 + 8.5 * a; const f = st.foot[i]; let bx = f ? f[0] : sin(an) * Rb, by = f ? f[1] : 0, bz = f ? f[2] : cos(an) * Rb; let tx = sin(an + tw) * Rt, ty = H, tz = cos(an + tw) * Rt - w1 * 5 + 1.2 + k * 3; tx += sway * H;
        dx = tx - bx; dy = ty - by; dz = tz - bz; const l = hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; L = l * 1.03; x = (bx + tx) / 2; y = (by + ty) / 2 - 0.3; z = (bz + tz) / 2; nx = x; ny = 0.15; nz = z; W = 2.0 + 1.35 * c; T = 0.75 + 0.35 * a;
      } else if (mid) { const an = n * 2.4 + a * 0.5, u = (n / MID * 3 + t * 0.022 + b) % 1, r = mix(5.3, 4.4, u) * (0.94 + 0.2 * c), cw = cos(tw * 0.5), h = u * 21, q = an + tw * u, rr = r * (1 - 0.42 * sin(PI * u) * (1 - 0.6 * w1)); x = sin(q) * rr; z = cos(q) * rr - 5 * w1 * u; y = h + 0.6; dx = cos(q) * 0.42 * cw; dy = 0.9; dz = -sin(q) * 0.42 * cw; nx = sin(q); ny = 0; nz = cos(q); L = (3.2 + 4.2 * a) * ss(0, 0.12, u) * (1 - ss(0.86, 1, u)); W = 0.65 + 0.5 * b; T = 0.3; }
      else { const u = (a + t * 0.02 * (0.5 + b)) % 1, q = n * 2.4 + t * 0.12, r = 3.6 + 3.4 * c + 4 * u * u; x = sin(q) * r; z = cos(q) * r; y = 11 + 16 * u; dx = sin(n + t * 0.4); dy = 0.7; dz = cos(n * 1.7 + t * 0.3); nx = 1; ny = 0; nz = 0.4; L = (0.7 + 1.5 * b) * (1 - ss(0.7, 1, u)) * ss(0, 0.15, u); W = 0.4; T = 0.2; }
    } else if (g === 1) {
      // Two halves with bare air between them: a skirt of slabs that stands on the ground and, hung above it, an open crown whose rim climbs like a stair.
      // Splinters run upward through the gap like sand the wrong way round. The low sweep lets the crown sink and open flat, then flings it wide.
      const fl = st.hold, rot = st.rot, y0 = mix(10.4 + 0.35 * sin(t * 0.7), 2.5, fl), out = 1.5 + 0.8 * fl + 4.6 * k, el = h => mix(0.86 + 0.3 * h, 0.05 + 0.06 * h, fl), sqb = 1 - 0.55 * fl;
      if (big && i < 10) { const an = i * 0.6283 - rot * 0.3, R1 = 6.0 + 1.3 * b, x0 = sin(an) * 1.5, z0 = cos(an) * 1.5, yt = (6.6 + 1.5 * a) * sqb; dx = sin(an + 0.42) * R1 - x0; dy = -0.4 - yt; dz = cos(an + 0.42) * R1 - z0; const l = hypot(dx, dy, dz); x = x0 + dx / 2; y = yt + dy / 2; z = z0 + dz / 2; dx /= l; dy /= l; dz /= l; L = l; nx = sin(an + 0.2); ny = 0.5; nz = cos(an + 0.2); W = 2.0 + 0.8 * c; T = 0.7; }
      else if (big || n < 28) { const m = big ? i - 10 : n % 14, lay = big ? 0 : 1 + (n / 14 | 0), h = m / 13, an = m * 0.4488 + (lay ? 0.2 + 0.1 * lay : 0) + rot, E = el(h) + (lay ? 0.09 : 0), ce = cos(E), se = sin(E), LL = (5.6 + 11.5 * pow(h, 1.25)) * (1 - 0.1 * fl), tw = 0.22, at = lay ? LL * (lay === 1 ? 0.42 : 0.86) : LL * 0.5; dx = sin(an) * ce + cos(an) * tw; dy = se; dz = cos(an) * ce - sin(an) * tw; const l = 1 / hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; x = sin(an) * out + dx * at; y = y0 + dy * at + 0.15 * sin(t * 0.9 + m * 0.5) - (lay ? 0.5 * ce : 0); z = cos(an) * out + dz * at; nx = -sin(an) * se; ny = ce; nz = -cos(an) * se; L = lay ? 3.6 + 2.6 * a + 1.6 * h : LL + 0.8 * a; W = lay ? 0.9 + 0.5 * b : 2.3 + 1.5 * h; T = lay ? 0.28 : 0.7; }
      else if (mid) { const m = n - 28, an = m * 0.3927 - rot * 0.3 + a * 0.3, r = 5.2 + 2.6 * b; dx = -sin(an + 0.3) * 0.55; dy = 0.9; dz = -cos(an + 0.3) * 0.55; L = (2.4 + 2.8 * a) * sqb; x = sin(an) * r + dx * L * 0.4; y = L * 0.38; z = cos(an) * r + dz * L * 0.4; nx = sin(an); ny = 0.4; nz = cos(an); W = 0.7 + 0.5 * c; T = 0.28; }
      else { const u = (a + t * 0.075) % 1, q = n * 2.4 + u * 9 + rot, r = 0.7 + 0.7 * c + 3.4 * pow(abs(u * 2 - 0.9), 1.7); x = sin(q) * r; z = cos(q) * r; y = mix(0.6, 19, u) * (1 - 0.72 * fl); dx = cos(q) * 0.5; dy = 1; dz = -sin(q) * 0.5; nx = sin(q); ny = 0; nz = cos(q); L = (0.7 + 1.3 * b) * ss(0, 0.1, u) * (1 - ss(0.8, 1, u)); W = 0.32; T = 0.17; }
    } else {
      const cy = 10 + 0.5 * sin(t * 0.7), br = (1 + 0.05 * sin(t * 1.1)) * (1 - 0.7 * w1) * (1 + 0.55 * k), f = (n + 0.5) / (big ? BIG : mid ? MID : st.N - BIG - MID), leg = big && i % 5 === 2; let vy = 1 - 2 * f, q = n * 2.39996 + (big ? 0 : 1.3) + t * (big ? 0.03 : mid ? -0.05 : 0.14), rr = sqrt(max(0, 1 - vy * vy)); dx = sin(q) * rr; dy = vy * 0.85 + 0.3; dz = cos(q) * rr; if (leg) { dx = sin(q) * 0.55; dy = -0.83; dz = cos(q) * 0.55; } const l = 1 / hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; const s1 = 1 + 0.45 * max(0, dy) + 0.25 * max(0, dx); 
      L = big ? (leg ? 9.5 : (6.5 + 7 * a) * s1) : mid ? (2.6 + 4 * a) * s1 : 0.6 + 1.3 * b; const r = big ? (2.0 + 1.6 * b + L * 0.5) * (leg ? 1 : br) : mid ? (2.6 + 8.5 * c * s1 + L * 0.5) * br : (4 + 13 * c) * br; x = dx * r; y = max(cy + dy * r, 0.8); z = dz * r; if (w1 > 0) { const e = w1 * 0.8; dx *= 1 - e; dz *= 1 - e; dy = mix(dy, dy < 0 ? -1 : 1, e); const m = 1 / hypot(dx, dy, dz); dx *= m; dy *= m; dz *= m; } nx = cos(q); ny = 0.2; nz = -sin(q); W = big ? 1.15 + 0.5 * c : mid ? 0.5 + 0.35 * b : 0.3; T = big ? 0.6 : mid ? 0.26 : 0.16; if (!big && !mid) { dx = sin(n + t); dy = cos(n * 2 + t * 0.7); dz = 0.4; }
    }
    // slam: a handful of slabs rises over the marked ground, points down and is driven in. rain: the loose pieces fly up and are gone.
    if (slam && st.hold > 0.001) { const pick = big && (g ? i % 4 === 1 : i < 14 && cos(i * 0.4488) > 0.3); if (pick) { const q = st.hold, dv = st.drive, m = ss(0, 0.8, q), an = i * 2.4, r = 1.2 + 2.6 * b, l1 = min(L, 10 + 3 * a), Y = mix(17 + 3 * a, l1 * 0.5 - 2.2, dv); x = mix(x, sin(an) * r, m); y = mix(y, Y, m) + 3 * sin(PI * m) * (1 - dv); z = mix(z, 6.5 + cos(an) * r, m); dx = mix(dx, 0.12 * sin(an), m); dy = mix(dy, -1, m); dz = mix(dz, 0.12 * cos(an), m); L = mix(L, l1, m); } else if (big) { z -= 1.4 * w0; } }
    if (rain && !big) { y += (12 * w0 + 34 * k0) * (0.5 + c); L *= 1 - 0.95 * k0; dx *= 1 - 0.8 * w0; dz *= 1 - 0.8 * w0; dy = mix(dy, 1, w0); }
    o[0] = x; o[1] = y; o[2] = z; o[3] = dx; o[4] = dy; o[5] = dz; o[6] = nx; o[7] = ny; o[8] = nz; o[9] = L; o[10] = W; o[11] = T;
  }
  warden(st, it, s, dt) {
    const fx = this.fx, { t, rn, sp, v } = st, w = ss(0, 1, it.wind || 0), k = env(it.strike || 0), D = (st.D = it.dissolve || 0), w1 = w * (1 - k), born = ss(0, 2.4, st.age), goal = clamp(it.stage || 0, 0, 2); st.sg += clamp(goal - st.sg, -dt * 0.5, dt * 0.5); const g0 = min(2, floor(st.sg + 1e-4)), fr = st.sg - g0 > 1e-3 ? ss(0, 1, st.sg - g0) : 0, burst = 4 * fr * (1 - fr); st.rot = (st.rot || 0) + dt * (0.16 + 1.1 * w1 + 2.6 * k + burst); st.foot ||= [];
    // what the last attack left standing: hold keeps an attack shape while it is let go, drive says that the slabs have come down
    st.hold = max(w1, k, st.hold - dt * 3.5); if (w > 0.02) st.drive = 0; const kd = sat(it.strike || 0), down = kd > 0 && kd < 0.62, slam = (it.move || (g0 ? 'low' : 'slam')) === 'slam'; if (down) st.drive = max(st.drive, k);
    if (down && slam && k > 0.75 && !st.hit) { st.hit = 1; const c = fx.c, q = K; for (let j = 0; j < 3; j++) q[j] = it.pos[j] + this.lx(0, 0.4, 6.5, j) * s; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + random() * 0.3, V = 5 + 6 * random(), X = sin(a), Z = cos(a), g = c => B[c * 3] * X * V + B[c * 3 + 1] * (0.8 + 1.5 * random()) + B[c * 3 + 2] * Z * V; fx.puff(q[0] + this.lx(X * 2, 0, Z * 2, 0) * s, q[1] + this.lx(X * 2, 0, Z * 2, 1) * s, q[2] + this.lx(X * 2, 0, Z * 2, 2) * s, g(0) * s, g(1) * s, g(2) * s, 0.8 * s, (2 + 1.4 * random()) * s, 1.1 + 0.7 * random(), 0.6); for (let e = 0; e < 4; e++) fx.ember(q[0], q[1], q[2], g(0) * (0.6 + random()) + B[3] * 5 * random(), g(1) * (0.6 + random()) + B[4] * 5 * random(), g(2) * (0.6 + random()) + B[5] * 5 * random(), 0.04 + 0.07 * random(), 0.9 + random(), e ? 3 : 1); } } if (kd <= 0) st.hit = 0;
    // slabs of the first shape walk: each stays planted until it is left behind, then lifts and swings to a new place
    if (g0 === 0) { let busy = 0; for (let i = 0; i < 14; i++) if (st.feet[i] && st.feet[i].k < 1) busy++; for (let i = 0; i < 14; i++) { const f = st.feet[i] || (st.feet[i] = { a: [...it.pos], b: null, k: 1 }), an = i * 0.4488 + (rn[i * 4] - 0.5) * 0.2, Rb = 5.1 + rn[i * 4 + 1] * 0.7, X = sin(an) * Rb, Z = cos(an) * Rb, aim = c => it.pos[c] + this.lx(X, 0, Z, c) * s + clamp(v[c] * 0.9, -4, 4); const place = () => { const q = [aim(0), aim(1), aim(2)], h = fx.ground(q[0], q[1], q[2]); return [q[0] + B[3] * h, q[1] + B[4] * h, q[2] + B[5] * h]; }; if (!f.b) f.b = f.a = place(); const far = hypot(f.b[0] - aim(0), f.b[1] - aim(1), f.b[2] - aim(2)); if (f.k >= 1 && far > 2.6 * s && (busy < 4 || far > 5 * s)) { f.a = f.b; f.b = place(); f.k = 0; busy++; }
      if (f.k < 1) { f.k = min(1, f.k + dt * (busy > 4 ? 2.6 : 1.5)); if (f.k >= 1 && st.lod < 0.8) for (let q = 0; q < 4; q++) fx.puff(f.b[0], f.b[1], f.b[2], (random() - 0.5) * 5, (random() - 0.5) * 5, (random() - 0.5) * 5, 0.8 * s, 2.6 * s, 1.6, 0.6); } const e = ss(0, 1, f.k), up = sin(PI * e) * 2.2 * s, q = st.foot[i] || (st.foot[i] = [0, 0, 0]), rx = mix(f.a[0], f.b[0], e) - it.pos[0], ry = mix(f.a[1], f.b[1], e) - it.pos[1], rz = mix(f.a[2], f.b[2], e) - it.pos[2]; for (let c = 0; c < 3; c++) q[c] = (rx * B[c * 3] + ry * B[c * 3 + 1] + rz * B[c * 3 + 2] + (c === 1 ? up : 0)) / s; } }
    for (let i = 0; i < st.N; i++) {
      this.pose(st, i, g0, it, K, w1, k, D); if (fr > 0) { this.pose(st, i, g0 + 1, it, K2, w1, k, D); const e = sat(fr * 1.6 - rn[i * 4] * 0.6), q = e * e * (3 - 2 * e); for (let c = 0; c < 12; c++) K[c] = mix(K[c], K2[c], q); K[0] *= 1 + burst * 0.55; K[2] *= 1 + burst * 0.55; K[1] += burst * (rn[i * 4 + 1] - 0.3) * 5; } const big = i < BIG, r = rn[i * 4 + 3], dis = sat(D * 1.75 - rn[i * 4] * 0.75); K[1] += dis * dis * 5 * (0.3 + r) * (big ? 0.6 : 1); const j = w1 * 0.05;
      this.shard(st, i, s, dt, K[0] + (random() - 0.5) * j, K[1] - (1 - born) * 14 * r, K[2] + (random() - 0.5) * j, K[3], K[4], K[5], K[6], K[7], K[8], K[9] * mix(0.1, 1, born), K[10], K[11], (big ? 0.3 : 0.16) + 0.45 * w1 + burst * 0.5, dis, down ? (slam ? (big ? 24 : 6) : 13) : big ? (w1 > 0.02 ? 6 : 4.5) : 5);
    }
    const S = [[0, 9.4, 0.4], [0, mix(8.7, 3.6, st.hold) + 0.3 * sin(t * 0.7), 0], [0, 10 + 0.5 * sin(t * 0.7), 0]], a = S[g0], b = S[min(2, g0 + 1)], sy = mix(a[1], b[1], fr), sz = mix(a[2], b[2], fr); this.spark(st, it, s, 0, sy, sz, mix(3.4, 5.4, st.sg / 2) * s * (0.9 + 0.3 * burst), w1 * 0.8 + k * 0.5 + burst * 0.5, D, 26 * s);
    // body smoke, a skirt of fog that rolls over the ground, and streamers from the crown
    const live = (1 - ss(0.4, 1, D)) * born, near = 1 - st.lod, open = min(1, st.sg), C = near > 0.35 ? 20 : 10; for (let i = 0; i < C; i++) { const q = i * 4, A = rn[q], r1 = rn[q + 1], u = (i / C + t * 0.012) % 1, an = i * 2.4 + t * 0.1, R1 = mix(1.5, 2.6, r1) * (1 + open * 0.5), X0 = sin(an) * R1, Y0 = mix(1 + u * 19, 5 + u * 11, st.sg * 0.5) * (1 - 0.72 * st.hold * open * (1 - max(0, st.sg - 1)) - 0.3 * w1 * max(0, st.sg - 1)), Z0 = cos(an) * R1, X = O[0] + this.lx(X0, Y0, Z0, 0) * s, Y = O[1] + this.lx(X0, Y0, Z0, 1) * s, Z = O[2] + this.lx(X0, Y0, Z0, 2) * s, lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = (0.3 + 0.7 * w1 + st.flash * 3) / (d2 / (s * s) * 0.2 + 1) / sqrt(d2 + 0.01); const gap = 1 - 0.92 * (1 - min(1, abs(st.sg - 1))) * exp(-(((Y0 - 8.7) / 3.4) ** 2)); fx.cloud(X, Y, Z, (2.1 + 1.2 * A) * s, 0.2 + 0.35 * D + 0.25 * abs(u - 0.5), A * 9 + i, 0.8 * gap * live * sat(u * 8) * sat((1 - u) * 8), st.warm, lx * g, ly * g, lz * g, t * 0.12 * (A - 0.5) + i); }
    for (let i = 0; i < 12; i++) { const A = rn[i * 4 + 2], u = (i / 12 + t * 0.045 * (0.7 + A * 0.6)) % 1, an = i * 2.4 + A, r1 = 4.5 + 9 * u, X0 = sin(an) * r1, Z0 = cos(an) * r1, X = O[0] + this.lx(X0, 1.1, Z0, 0) * s, Y = O[1] + this.lx(X0, 1.1, Z0, 1) * s, Z = O[2] + this.lx(X0, 1.1, Z0, 2) * s; fx.cloud(X, Y, Z, (2.0 + 2.6 * u) * s, 0.25 + 0.5 * u + 0.2 * D, A * 7 + i, 0.6 * live * sat(u * 6) * sat((1 - u) * 3), st.warm, 0, 0, 0, i + t * 0.05); }
    st.emit += dt * 7 * (0.3 + 0.7 * near) * live * (1 - 0.8 * st.hold); while (st.emit > 1) { st.emit--; const i = random() * (BIG + MID) | 0, q = i * 3, a1 = random(); fx.puff(it.pos[0] + st.tips[q], it.pos[1] + st.tips[q + 1], it.pos[2] + st.tips[q + 2], v[0] * 0.2 + (a1 - 0.5), v[1] * 0.2 + (random() - 0.5), v[2] * 0.2 + (random() - 0.5), 0.8 * s, (3 + 2 * a1) * s, 2.6 + 1.6 * a1, 0.24 * live); for (let c = 0; c < 2; c++) fx.ember(it.pos[0] + st.tips[q], it.pos[1] + st.tips[q + 1], it.pos[2] + st.tips[q + 2], (random() - 0.5) * 3, (random() - 0.5) * 3, (random() - 0.5) * 3, 0.05 + 0.06 * random(), 2 + 2 * random(), random() < 0.3 ? 1 : 3); }
    for (let i = 0; i < st.ropes.length; i++) { const n = (i * 5 + 1) % (BIG + 12), rp = st.ropes[i], q = n * 3; this.tow(rp, 13, it.pos[0] + st.tips[q], it.pos[1] + st.tips[q + 1], it.pos[2] + st.tips[q + 2], (0.75 + 0.35 * rn[i]) * s, dt, 0.9 * s, t); for (let m = 1; m < 13; m++) { const e = dt * (0.5 + 0.1 * m) * s; rp[m * 3] += (B[0] * 0.7 - B[6]) * e; rp[m * 3 + 1] += (B[1] * 0.7 - B[7]) * e; rp[m * 3 + 2] += (B[2] * 0.7 - B[8]) * e; } this.cloth(st, rp, 13, 1.35 * s, rn[i + 8] + i, 0.95 * live * (1 - ss(0.1, 0.5, D)), 0.1 + 0.4 * w1, st.burn * 0.4 + (st.cool ? 0 : D), u => (0.04 + 1.4 * sin(PI * pow(u, 0.5))) * (1 - 0.5 * u), 0.7 * s); }
    fx.patch(O[0], O[1], O[2], 17 * s, rn[1] * 9, 0, rn[2] * 9, 0.6 * live, st.up, 0);
    if (burst > 0.1 || (st.burn > 0.3 && random() < 0.5)) for (let i = 0; i < 2; i++) { const q = (random() * st.N | 0) * 3; fx.ember(it.pos[0] + st.tips[q], it.pos[1] + st.tips[q + 1], it.pos[2] + st.tips[q + 2], (random() - 0.5) * 9, (random() - 0.5) * 9, (random() - 0.5) * 9, 0.05 + 0.06 * random(), 0.7 + random(), burst > 0.1 ? 1 : 0); }
  }
}

/* ---------- the traveller's light ---------- */
const X = new Float32Array(10); // one ribbon point: x y z, width, side x y z, strength
export class LightLook {
  constructor(R) { this.R = R; this.fx = Fx.of(R); this.live = []; this.seq = 0; this.marks = []; this.runs = []; }
  zone(z) { if (z && z.p && z.up && z.ring && z.ring.length > 1) this.marks.push(z); }
  // The caller repeats a move every frame. Each is remembered, so its trail can finish on its own after the last call.
  note(kind, o, same) {
    let q = null; for (const a of this.live) if (a.kind === kind && !a.hit && !a.out && same(a)) { q = a; break; } if (!q) { q = { kind, age: 0, out: 0, rate: 3, seed: (this.seq = (this.seq + 1) % 97) * 1.37 + 0.5, pk: o.k, k: o.k }; this.live.push(q); if (this.live.length > 40) this.live.shift(); }
    q.hit = 1; q.pk = q.k; Object.assign(q, o); if (o.up) q.up = [...o.up]; if (o.pos) q.pos = [...o.pos]; return q;
  }
  sweep(o) { if (o && o.pos && o.f && o.up) this.note('sweep', { k: 0, power: 0.7, side: 1, ...o, f: [...o.f] }, a => a.side === (o.side ?? 1) && o.k >= a.k - 1e-6); }
  wave(o) { if (o && o.pos && o.up) this.note('wave', { k: 0, r: 1, power: 1, ...o }, a => o.r >= a.r - 1e-6 && near(a.pos, o.pos) < 1); }
  gather(o) { if (o && o.from && o.to) this.note('gather', { k: 0, ...o, from: [...o.from], to: [...o.to] }, a => near(a.from, o.from) < 1.5); }
  turn(o) { if (o && o.pos && o.dir) this.note('turn', { k: 0, ...o, dir: [...o.dir] }, a => o.k >= a.k - 1e-6); }
  burst(o) { if (o && o.pos && o.up) this.note('burst', { k: 0, ...o }, a => o.k >= a.k - 1e-6); }
  draw(cam, dt) {
    const fx = this.fx; fx.begin(cam, dt); dt = min(dt, 0.05); const L = this.live; let w = 0; this.cores = [];
    for (let i = 0; i < L.length; i++) {
      const q = L[i]; q.age += dt; if (q.hit) { if (dt > 0 && q.k > q.pk) q.rate += ((q.k - q.pk) / dt - q.rate) * 0.3; } else { q.out += dt / (q.kind === 'gather' ? 0.3 : 0.45); q.k += clamp(q.rate, 0.5, 6) * dt * (q.kind === 'gather' ? 0 : 0.75); if (q.kind === 'wave') q.r += dt * 9; }
      if (q.out < 1) { this[q.kind + 'On'](q, dt, 1 - q.out); L[w++] = q; } q.hit = 0;
    }
    L.length = w; w = 0; for (const q of this.runs) { q.t += dt; const u = q.t / q.T; if (u < 1) { this[q.kind + 'On'](q, dt, u); this.runs[w++] = q; } } this.runs.length = w; for (const z of this.marks) this.zoneOn(z); this.marks.length = 0; if (this.gale) { this.gust(this.gale); this.gale = null; }
  }
  // Something has happened (an event from action.js): sparks, dust and light that then run on by themselves.
  event(e, up) {
    const fx = this.fx, p = e.pos || (e.lantern && e.lantern.p); if (!p || !up) return; this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); const run = (kind, T, o) => { this.runs.push({ kind, T, t: 0, pos: [...p], up: [...up], seed: (this.seq = (this.seq + 1) % 97) * 1.37 + 0.5, ...o }); if (this.runs.length > 24) this.runs.shift(); };
    const flat = (a, j) => A[j] * cos(a) + A[6 + j] * sin(a), spit = (n, v, lift, size, life, kind, h = 0, r0 = 0) => { for (let i = 0; i < n; i++) { const a = random() * TAU, V = v * (0.3 + random()), l = lift * (0.2 + random()); fx.ember(p[0] + flat(a, 0) * r0 + up[0] * h, p[1] + flat(a, 1) * r0 + up[1] * h, p[2] + flat(a, 2) * r0 + up[2] * h, flat(a, 0) * V + up[0] * l, flat(a, 1) * V + up[1] * l, flat(a, 2) * V + up[2] * l, size * (0.5 + random()), life * (0.4 + random()), kind); } };
    const dust = (n, r, v, s0, s1, life, dens, h = 0.3, glow = 0) => { for (let i = 0; i < n; i++) { const a = (i + random() * 0.7) / n * TAU, V = v * (0.7 + 0.6 * random()), x = p[0] + flat(a, 0) * r, y = p[1] + flat(a, 1) * r, z = p[2] + flat(a, 2) * r, g = (r > 3 ? fx.ground(x, y, z) : 0) + h, l = abs(V) * 0.12 * random(); fx.puff(x + up[0] * g, y + up[1] * g, z + up[2] * g, flat(a, 0) * V + up[0] * l, flat(a, 1) * V + up[1] * l, flat(a, 2) * V + up[2] * l, s0, s1 * (0.7 + 0.6 * random()), life * (0.7 + 0.6 * random()), dens, glow); } };
    if (e.type === 'cut') { const k = clamp(0.55 + e.n * 0.16, 0.6, 1.5) * (e.kind === 'warden' ? 1.7 : 1), d = e.dir; run('star', 0.36, { dir: d, size: k }); for (let i = 0; i < 9 * k; i++) { const V = 3 + 8 * random(), w = () => (random() - 0.5) * 6; fx.ember(p[0], p[1], p[2], d[0] * V + w(), d[1] * V + w() + up[1], d[2] * V + w(), (0.014 + 0.02 * random()) * k, 0.4 + 0.7 * random(), i % 3 ? 0 : 3); } }
    else if (e.type === 'turn') { const f = e.from, l = f ? near(f, p) || 1 : 1, m = f ? min(1.3, l * 0.5) / l : 0; run('star', 0.5, { size: 2, dir: f ? [0, 1, 2].map(i => (f[i] - p[i]) / l) : up, pos: [0, 1, 2].map(i => p[i] + (f ? (f[i] - p[i]) * m : 0) + up[i]) }); spit(26, 7, 5, 0.026, 0.9, 0, 1.1); }
    else if (e.type === 'hit') { spit(8 + 26 * e.k, 3.5, 4, 0.024, 1.3, 0, 1.1); spit(8, 5, 2, 0.02, 0.6, 1, 1.1); dust(5, 0.3, 2.4, 0.25, 0.9, 0.7, 0.6, 1); }
    else if (e.type === 'crash') { dust(9, 0.4, 3, 0.35, 1.5, 1.4, 0.7, 0.4, 0.4); spit(16, 5, 4, 0.024, 0.8, 1, 0.8); spit(16, 4, 5, 0.04, 1.6, 3, 1.2); }
    else if (e.type === 'fell') { const k = e.dome ? 0.5 + e.size * 0.25 : 1; dust(8, 0.8 * k, 1.6, 0.8 * k, 2.6 * k, 2.4, 0.8, 0.3, 0.5); spit(14, 2.2, 6, 0.05, 2.2, 3, 1, k); spit(8, 2, 5, 0.03, 1.4, 1, 0.5, k); }
    else if (e.type === 'burn') { const w = e.kind === 'warden'; run('pyre', w ? 3.4 : 1.2, { size: w ? 6 : 1 }); spit(w ? 170 : 30, w ? 11 : 3, w ? 15 : 5, w ? 0.07 : 0.026, w ? 3.6 : 1.7, 0, w ? 5 : 0.8, w ? 3 : 0.3); }
    else if (e.type === 'slam') { const r = e.r || 4; if (e.low) { dust(18, r * 0.55, 7, 0.6, 2.2, 1.4, 0.5); return; } run('shock', e.fall ? 0.55 : 1, { r0: r * 0.5, R: r * (e.fall ? 1.6 : 2.7), high: e.fall ? 0.6 : 1.5 }); dust(e.fall ? 5 : 20, r * 0.7, e.fall ? 3 : 9, r * 0.12, r * 0.42, 1.7, 0.75, 0.3, 0.3); spit(e.fall ? 6 : 34, r * 1.4, e.fall ? 4 : 9, 0.05, 1.3, 1, 0.3, r * 0.4); spit(e.fall ? 4 : 30, r * 1.2, e.fall ? 4 : 11, 0.09, 1.8, 3, 0.3, r * 0.4); }
    else if (e.type === 'warden') { run('shock', 1.8, { r0: 4, R: e.stage ? 26 : 34, high: e.stage ? 2.4 : 1.7 }); dust(24, 5, e.stage ? 13 : 7, 1.4, 5.5, 3.4, 0.8, 0.6, 0.5); spit(60, 8, 12, 0.08, 2.4, 1, 0.5, 5); spit(50, 9, 14, 0.12, 2.6, 3, 0.5, 5); }
    else if (e.type === 'siege' || e.type === 'wave') dust(e.type === 'siege' ? 46 : 26, 32, -4.2, 1.6, 4.4, 5.5, 0.9, 0.7);
    else if (e.type === 'fall') { spit(70, 1.6, 5, 0.03, 3, 0, 1, 0.3); dust(12, 0.6, 2.5, 0.5, 2, 2, 0.8); }
    else if (e.type === 'clear') run('dawn', 6.5, {});
  }
  // A blow of light that lands: threads flung out in the direction of the stroke round a short flash.
  starOn(q, dt, u) {
    const fx = this.fx, f = (1 - u) * (1 - u), k = q.size, d = q.dir, go = 1 - (1 - u) ** 3; this.at(q.pos); for (let j = 0; j < 9; j++) {
      const e = h11(q.seed + j * 1.7), g = h11(q.seed * 3 + j * 2.9), h = h11(q.seed * 7 + j * 5.1), x = d[0] * 0.55 + (e - 0.5) * 2, y = d[1] * 0.55 + (g - 0.5) * 2, z = d[2] * 0.55 + (h - 0.5) * 2, l = 1 / (hypot(x, y, z) || 1), r2 = k * (0.5 + 1.5 * e) * go + 0.1, r1 = r2 * go * 0.8; this.band(7, 1, j, 1, 1, 0.92, 0.82, v => { const r = mix(r2, r1, v); X[4] = x * l; X[5] = y * l; X[6] = z * l; X[0] = X[4] * r; X[1] = X[5] * r; X[2] = X[6] * r; X[3] = 0.045 * k * (1 - v * 0.8) * (v < 0.02 ? 0.1 : 1); X[7] = 1.4 * f * (1 - v); }); }
    fx.glow(OX, OY, OZ, 1.15 * k * (0.7 + 0.5 * go), 2, 0, 1, 1, 1, 1.05 * f); const g = fx.lampK * f * k; fx.lamp(OX, OY, OZ, 9, 22 * g, 11 * g, 3.5 * g);
  }
  // A ring of torn dark with a cold edge that runs over the ground.
  shockOn(q, dt, u) {
    const fx = this.fx, up = q.up, go = 1 - (1 - u) ** 2.2, r = mix(q.r0, q.R, go), f = (1 - u) ** 1.3 * ss(0, 0.06, u); this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); this.at(q.pos); q.g ||= new Float32Array(20); q.n = ((q.n || 0) + 1) % 2; for (let i = q.t > 0.05 ? q.n : 0; i < 20; i += q.t > 0.05 ? 2 : 1) { const a = i / 20 * TAU, c = cos(a) * r, s = sin(a) * r; q.g[i] = fx.ground(q.pos[0] + A[0] * c + A[6] * s, q.pos[1] + A[1] * c + A[7] * s, q.pos[2] + A[2] * c + A[8] * s); }
    for (let j = 0; j < 3; j++) { const N = 57; for (let i = 0; i < N; i++) { const a = i / (N - 1) * TAU, h = i / (N - 1) * 20 % 20, i0 = floor(h), g = mix(q.g[i0], q.g[(i0 + 1) % 20], h - i0), n = sin(a * 5 + q.seed + j * 2) * 0.5 + sin(a * 9 - q.seed * 2 + q.t * 3) * 0.3, R = r * (1 - j * 0.13) + n * 0.25 * q.high, W = q.high * (0.62 - 0.16 * j) * (0.8 + 0.5 * n) * (0.45 + 0.9 * sin(PI * min(1, u + 0.12))), x = A[0] * cos(a) + A[6] * sin(a), y = A[1] * cos(a) + A[7] * sin(a), z = A[2] * cos(a) + A[8] * sin(a), l = 0.6 + 0.2 * j, sx = up[0] + x * l, sy = up[1] + y * l, sz = up[2] + z * l, m = 1 / hypot(sx, sy, sz), e = g + W * 0.8; fx.pt(OX + x * R + up[0] * e, OY + y * R + up[1] * e, OZ + z * R + up[2] * e, W, sx * m, sy * m, sz * m, 0.3 * abs(2 * i / (N - 1) - 1), 2 - 0.4 * j, 0, 0, f * (1 - 0.2 * j), q.seed + j, 2, r * TAU, i < N - 1 ? 1 : 0); } }
    fx.patch(OX, OY, OZ, r + 5, 0.42, 0.54, 1, 4 * f, up, 2 + r); fx.glow(OX + up[0], OY + up[1], OZ + up[2], q.high * 2.6, 1, q.seed, 1, 1, 0, max(0, 1 - u * 5));
  }
  // The dark is burned away: a breath of warm light and threads that climb from the place.
  pyreOn(q, dt, u) {
    const fx = this.fx, up = q.up, k = q.size, f = ss(0, 0.08, u) * (1 - u) * (1 - u); this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); this.at(q.pos); for (let j = 0; j < (k > 2 ? 12 : 5); j++) { const e = h11(q.seed + j * 2.1), a0 = j * 2.4 + q.seed, H = k * (1.6 + 2.2 * e) * (1 - (1 - u) ** 2.5), r0 = k * (0.35 + 0.5 * e); this.band(20, j % 3 ? 1 : 0, j, H, 1, 0.92, 0.8, v => { const y = (1 - v) * H + 0.1, a = a0 + y / k * 1.5 + u * 3, r = r0 * (1 - 0.6 * (1 - v)) + 0.1 * k * sin(y * 2 / k + j), c = cos(a), s = sin(a); X[8] = A[0] * c + A[6] * s; X[9] = A[1] * c + A[7] * s; const z = A[2] * c + A[8] * s; X[0] = X[8] * r + up[0] * y; X[1] = X[9] * r + up[1] * y; X[2] = z * r + up[2] * y; const side = j % 3 ? 0 : 1; X[4] = side ? X[8] : up[0]; X[5] = side ? X[9] : up[1]; X[6] = side ? z : up[2]; X[3] = (side ? 0.13 : 0.022) * k * sin(PI * sat(v * 0.96 + 0.02)); X[7] = 1.2 * f * (0.3 + 0.7 * v); }); }
    fx.patch(OX, OY, OZ, k * 4.5 + 2, 1, 0.5, 0.14, 2.6 * f, up, 1); fx.glow(OX + up[0] * k, OY + up[1] * k, OZ + up[2] * k, 1.7 * k, 2, 0, 1, 1, 1, 0.9 * (1 - u) ** 5); const g = fx.lampK * f * k; fx.lamp(OX + up[0] * k, OY + up[1] * k, OZ + up[2] * k, 9 + 5 * k, 26 * g, 13 * g, 4 * g);
  }
  // The lantern is free: a surf of light runs out over the land and sparks climb round the stone for a while.
  dawnOn(q, dt, u) {
    const fx = this.fx, up = q.up, t = q.t; if (t < 2.6) { const k = t / 2.6; this.note('wave', { pos: q.pos, up, r: 4 + 44 * (1 - (1 - k) ** 1.7), k: k * 0.95, power: 1.9 }, a => a.dawn).dawn = 1; } this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); const n = dt * 95 * (1 - u); for (let i = 0; i < floor(n) + (random() < n % 1 ? 1 : 0); i++) { const a = random() * TAU, r = 4.5 + 11 * random(), c = cos(a) * r, s = sin(a) * r, v = 1.4 + 2.6 * random(), w = 1.6; fx.ember(q.pos[0] + A[0] * c + A[6] * s, q.pos[1] + A[1] * c + A[7] * s, q.pos[2] + A[2] * c + A[8] * s, (A[6] * cos(a) - A[0] * sin(a)) * w + up[0] * v, (A[7] * cos(a) - A[1] * sin(a)) * w + up[1] * v, (A[8] * cos(a) - A[2] * sin(a)) * w + up[2] * v, 0.02 + 0.035 * random(), 2 + 2.6 * random(), 0); }
    this.at(q.pos); fx.patch(OX, OY, OZ, 26, 1, 0.55, 0.18, 1.6 * ss(0, 0.05, u) * (1 - u), up, 1);
  }
  // A front of dark that crosses the land. o, dir, side: where it began and how it lies; s: how far it has come; at: the traveller; k: fades it in and out.
  // The clouds sit on a grid that travels with the front, so they roll past somebody who stands still.
  storm(z) { if (!(z && z.k > 0.01)) return; this.gale = z; }
  gust(z) {
    const fx = this.fx, c = fx.c, up = z.up, D = z.dir, S = z.side, W = 27, vx = z.at[0] - z.o[0], vy = z.at[1] - z.o[1], vz = z.at[2] - z.o[2], lat = vx * S[0] + vy * S[1] + vz * S[2], mid = Math.round(lat / W), H = (i, j) => { const q = sin(i * 127.1 + j * 311.7) * 43758.5; return q - Math.floor(q); };
    for (let j = 0; j < 6; j++) for (let i = mid - (j ? 4 : 9); i <= mid + (j ? 4 : 9); i++) {
      const a = H(i, j), b = H(i + 57, j + 9), s = z.s - j * 40 - a * 14, l = (i + (b - 0.5) * 0.7) * W, x = z.o[0] + D[0] * s + S[0] * l, y = z.o[1] + D[1] * s + S[1] * l, w = z.o[2] + D[2] * s + S[2] * l, far = hypot(x - z.at[0], y - z.at[1], w - z.at[2]); if (j && far > 120) continue; const g = fx.ground(x, y, w), T = fx.t * (0.12 + 0.1 * a), fl = max(0, sin(fx.t * (0.7 + a) + b * 40) - 0.93) * 14;
      for (let n = 0; n < (j ? 1 : 4); n++) { const e = g + (j ? 9 + 8 * b : 6 + n * 17 + 6 * a), q = (j ? 21 : 24 - n * 2.5) * (0.85 + 0.35 * H(i, n + 20)), lean = n * n * 2.4, o = fl * (n === 1 ? 0.7 : 0.15); fx.cloud(x + up[0] * e + D[0] * lean - c[0], y + up[1] * e + D[1] * lean - c[1], w + up[2] * e + D[2] * lean - c[2], q, 0.12 + 0.11 * n + (1 - z.k) * 0.8, H(i, j * 5 + n), z.k * (j ? 0.55 : 1), 0, up[0] * o, up[1] * o, up[2] * o, T + n + a * 6); }
    }
  }
  // Danger on the ground: a low torn fence of dark with cold edges stands round it, and a ring of cold light runs out to meet it as the blow lands.
  zoneOn(z) {
    const fx = this.fx, c = fx.c, up = z.up, P = z.ring, n = P.length, k = sat(z.k), on = ss(0, 0.12, k), N = z.low ? n : n + 1, len = z.r * (z.low ? 2.5 : TAU), X = z.p[0] - c[0], Y = z.p[1] - c[1], Z = z.p[2] - c[2];
    const fence = (q, w, cold, a, lean) => { for (let i = 0; i < N; i++) { const p = P[i % n], ox = p[0] - z.p[0], oy = p[1] - z.p[1], oz = p[2] - z.p[2], l = 1 / (hypot(ox, oy, oz) || 1), g = i / (N - 1), W = w * (0.85 + 0.2 * sin(g * TAU * (z.low ? 3 : 5) + fx.t * 3)) * (z.low ? sin(PI * (i + 0.5) / N) * 0.6 + 0.4 : 1), sx = up[0] + ox * l * lean, sy = up[1] + oy * l * lean, sz = up[2] + oz * l * lean; fx.pt(X + ox * q + up[0] * W * 0.7, Y + oy * q + up[1] * W * 0.7, Z + oz * q + up[2] * W * 0.7, W, sx, sy, sz, 0.3 * (1 - abs(2 * g - 1)), cold, 0, 0, a, z.r + q, 2, len * 2.5, i < N - 1 ? 1 : 0); } };
    fence(1, 0.32 + 0.3 * k, 0.8 + 1.2 * k, on, 0.35); if (z.low) { fence(max(0.15, k), 0.3 + 0.3 * k, 1 + 1.4 * k, on, 0.8); fx.patch(X, Y, Z, z.r + 3, 0.42, 0.54, 1, (1 + 3 * k * k) * on, up, 2 + z.r * max(0.2, k)); return; }
    fx.patch(X, Y, Z, z.r + 3, 0.36, 0.48, 1, (0.9 + 2.6 * k) * on, up, 2 + z.r); fx.patch(X, Y, Z, z.r + 3, 0.42, 0.54, 1, (1 + 3 * k * k) * on, up, 2 + z.r * k);
    // what flew up comes down in the last third of a second
    if (z.fall) { const left = (z.T - z.t) / 0.34; if (left < 1) { const h = max(0, left) * 34; for (let j = 0; j < 3; j++) { const a = j * 2.1 + z.r, x = X + sin(a) * 0.7, y = Y + cos(a) * 0.2, w = Z + cos(a) * 0.7; for (let i = 0; i < 6; i++) { const u = i / 5, e = h + u * (7 + 2 * j); fx.pt(x + up[0] * e, y + up[1] * e, w + up[2] * e, 0.55 * (1 - u) * min(1, u * 8 + 0.15), up[0], up[1], up[2], u * 0.4, 1.6, 0, 0, 1, j, 3, 8, i < 5 ? 1 : 0); } } fx.glow(X + up[0] * h, Y + up[1] * h, Z + up[2] * h, 1.6, 1, z.r, 1, 0.8, 0, 1.2); }
      if (z.T - z.t < 0.05 && !z.burst) { z.burst = true; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, V = 3 + 3 * random(), s = [sin(a), 0.4, cos(a)]; fx.puff(z.p[0], z.p[1], z.p[2], s[0] * V + up[0], s[1] * V + up[1], s[2] * V + up[2], 0.5, 1.7, 1.1, 0.7, 0.4); for (let e = 0; e < 3; e++) fx.ember(z.p[0], z.p[1], z.p[2], s[0] * V * 1.4 + up[0] * 4 * random(), s[1] * V + up[1] * 4 * random(), s[2] * V * 1.4 + up[2] * 4 * random(), 0.03 + 0.04 * random(), 0.6 + 0.6 * random(), e ? 3 : 1); } } }
  }
  // n points from fn(u), written as one ribbon. kind 0 silk, 1 thread.
  band(n, kind, seed, len, r, g, b, fn) { const fx = this.fx, c = fx.c; for (let i = 0; i < n; i++) { const u = i / (n - 1); fn(u); fx.pt(X[0] + OX, X[1] + OY, X[2] + OZ, X[3], X[4], X[5], X[6], u, r, g, b, X[7], seed, kind, len, i < n - 1 ? 1 : 0); } }
  at(p) { const c = this.fx.c; OX = p[0] - c[0]; OY = p[1] - c[1]; OZ = p[2] - c[2]; }
  axes(f, u) { let t = f[0] * u[0] + f[1] * u[1] + f[2] * u[2], x = f[0] - u[0] * t, y = f[1] - u[1] * t, z = f[2] - u[2] * t; t = 1 / (hypot(x, y, z) || 1); x *= t; y *= t; z *= t; A[6] = x; A[7] = y; A[8] = z; A[3] = u[0]; A[4] = u[1]; A[5] = u[2]; A[0] = y * u[2] - z * u[1]; A[1] = z * u[0] - x * u[2]; A[2] = x * u[1] - y * u[0]; }

  // Sweep: one brush stroke. A broad silk with a hard outer edge leads, two thinner ones and loose threads swing after it.
  sweepOn(q, dt, left) {
    const fx = this.fx, k = q.k, pw = q.power, big = pw > 0.95, sg = q.side >= 0 ? 1 : -1, up = q.up; this.axes(q.f, up); this.at(q.pos); const span = big ? 2.75 : 1.55, tilt = sg * (big ? -0.16 : 0.46), ct = cos(tilt), sn = sin(tilt), ax = A[0] * ct + up[0] * sn, ay = A[1] * ct + up[1] * sn, az = A[2] * ct + up[2] * sn, F = [A[6], A[7], A[8]], nx = ay * F[2] - az * F[1], ny = az * F[0] - ax * F[2], nz = ax * F[1] - ay * F[0];
    const h = 1 - pow(1 - sat(k / 0.5), 2.4), tl = pow(ss(0.1, 1.2, k), 1.25), fade = ss(0, 0.06, k) * (1 - ss(0.5, 1.5, k)) * left, R = (big ? 4.5 : 3.3) * (0.66 + 0.34 * ss(0, 0.55, k)), thr = ss(0.18, 1.4, k) * (big ? 0.5 : 1.7), wide = 0.3 + 0.24 * pw; if (fade < 0.004) return;
    const arc = (u, lag, dr, dn, w, be, wob, a) => { const th = sg * mix(-span, span, sat(mix(h - lag * (1 - h * 0.6), tl, u))), c = cos(th), s = sin(th), r = R * (big ? 0.8 + 0.2 * c : 1) + dr + wob * sin(u * 7 + q.seed * 3 + dr * 9 + q.age * 9) * u, lift = dn + wob * 0.8 * sin(u * 5.3 + dn * 11 - q.age * 7) * u, rx = F[0] * c + ax * s, ry = F[1] * c + ay * s, rz = F[2] * c + az * s, cb = cos(be + 0.55 * sin(th * 1.1 + q.seed)), sb = sin(be + 0.55 * sin(th * 1.1 + q.seed)); X[0] = rx * r + nx * lift + F[0] * thr; X[1] = ry * r + ny * lift + F[1] * thr; X[2] = rz * r + nz * lift + F[2] * thr; X[3] = w * pow(sat(u / 0.16), 0.62) * pow(1 - u, 0.6) * 1.15; X[4] = rx * cb + nx * sb; X[5] = ry * cb + ny * sb; X[6] = rz * cb + nz * sb; X[7] = a * (1 - 0.55 * u) * fade; };
    const len = R * span * 2 * max(0.2, h - tl), n = big ? 56 : 40; this.band(n, 0, q.seed, len, 1, 1, 1, u => arc(u, 0, 0, 0, wide, 0.95, 0.05, 1.25)); this.band(n - 8, 0, q.seed + 3.1, len, 1, 0.9, 0.8, u => arc(u, 0.07, -0.42, -0.2, wide * 0.62, 0.5, 0.16, 0.85)); this.band(n - 8, 0, q.seed + 5.7, len, 1, 0.95, 0.9, u => arc(u, 0.12, 0.22, 0.36, wide * 0.42, 1.3, 0.2, 0.8));
    const tan = (th, o) => { const c = -sin(th) * sg, s = cos(th) * sg; o[0] = F[0] * c + ax * s; o[1] = F[1] * c + ay * s; o[2] = F[2] * c + az * s; return o; }, T = [0, 0, 0]; for (let j = 0; j < 7; j++) { const e = h11(q.seed + j * 1.9), g = h11(q.seed * 2 + j * 3.3); this.band(34, 1, j, len, 1, 0.9, 0.8, u => { arc(u, 0.03 + 0.16 * e, (e - 0.55) * 1.2, (g - 0.4) * 0.95, 0.02 + 0.025 * g, 0, 0.32, 1.1); const th = sg * mix(-span, span, sat(mix(h, tl, u))); tan(th, T); X[4] = T[0]; X[5] = T[1]; X[6] = T[2]; X[3] *= 1 + u; }); }
    const th = sg * mix(-span, span, h), c = cos(th), s = sin(th), px = F[0] * (c * R + thr) + ax * s * R, py = F[1] * (c * R + thr) + ay * s * R, pz = F[2] * (c * R + thr) + az * s * R; tan(th, T); const kick = 1 - ss(0.3, 0.6, k); if (kick > 0) { fx.glow(OX + px, OY + py, OZ + pz, 0.75 + 0.5 * pw, 2, 0, 1, 1, 1, 0.85 * kick * fade); this.shed(dt * 330 * pw * kick, px, py, pz, T, 7, up, 0.35); }
    const g = fx.lampK * fade * (0.6 + 0.6 * pw); fx.lamp(OX + px * 0.8, OY + py * 0.8, OZ + pz * 0.8, 13, 30 * g, 15 * g, 4.6 * g); fx.patch(OX + F[0] * (R * 0.7 + thr), OY + F[1] * (R * 0.7 + thr), OZ + F[2] * (R * 0.7 + thr), 7, 1, 0.5, 0.15, 3.2 * fade * (0.5 + pw * 0.5), up, 1);
  }
  // sparks leaving a point (relative to the current anchor) along a direction
  shed(n, x, y, z, T, v, up, spread, size = 1) { const fx = this.fx, c = fx.c; n = floor(n) + (random() < n % 1 ? 1 : 0); for (let i = 0; i < n; i++) { const e = v * (0.25 + random()), r = v * spread; fx.ember(x + OX + c[0] + (random() - 0.5) * 0.3, y + OY + c[1] + (random() - 0.5) * 0.3, z + OZ + c[2] + (random() - 0.5) * 0.3, T[0] * e + (random() - 0.5) * r + up[0] * random() * 1.4, T[1] * e + (random() - 0.5) * r + up[1] * random() * 1.4, T[2] * e + (random() - 0.5) * r + up[2] * random() * 1.4, (0.012 + 0.022 * random()) * size, 0.35 + 0.9 * random() * random() + 0.15, 0); } }

  // Wave: a low surf of light. The ring stands up like a breaker, leans outward, and drags threads over the ground behind it.
  waveOn(q, dt, left) {
    const fx = this.fx, up = q.up, pw = clamp(q.power ?? 1, 0.2, 2), r = max(q.r, 0.2); this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); this.at(q.pos); const k = sat(q.k), fade = ss(0, 0.05, q.k) * (1 - ss(0.55, 1.35, q.k)) * left; if (fade < 0.004) return; const H = (1.0 + 0.9 * sat(pw)) * (0.55 + 0.45 * ss(0, 0.25, k)) * (1 - 0.45 * k), sd = q.seed, N = 97, t = q.age;
    q.g ||= new Float32Array(18); for (let i = 0; i < 18; i++) { if (((i + (fx.tk = (fx.tk || 0) + 1)) & 1) && q.age > 0.05) continue; const a = i / 18 * TAU, c = cos(a) * r, s = sin(a) * r; q.g[i] = fx.ground(q.pos[0] + A[0] * c + A[6] * s, q.pos[1] + A[1] * c + A[7] * s, q.pos[2] + A[2] * c + A[8] * s); }
    const gr = a => { const f = ((a / TAU) % 1 + 1) % 1 * 18, i = floor(f) % 18, e = f - floor(f); return mix(q.g[i], q.g[(i + 1) % 18], e); };
    const ring = (u, dr, h0, w, lean, wob, al) => { const a = u * TAU, n1 = sin(a * 4 + sd + t * 2.1) * 0.5 + sin(a * 7 - sd * 2 - t * 3.3) * 0.32 + sin(a * 11 + sd * 5 + t * 5) * 0.18, R = r + dr + n1 * wob, c = cos(a), s = sin(a), hh = h0 + gr(a) + n1 * wob * 0.5, ex = A[0] * c + A[6] * s, ey = A[1] * c + A[7] * s, ez = A[2] * c + A[8] * s, W = w * (0.78 + 0.6 * n1), cl = cos(lean + n1 * 0.25), sl = sin(lean + n1 * 0.25); X[4] = ex * sl + up[0] * cl; X[5] = ey * sl + up[1] * cl; X[6] = ez * sl + up[2] * cl; X[0] = ex * R + up[0] * hh + X[4] * W; X[1] = ey * R + up[1] * hh + X[5] * W; X[2] = ez * R + up[2] * hh + X[6] * W; X[3] = W; X[7] = al * fade * (0.8 + 0.35 * n1); };
    const len = min(TAU * r, 60); this.band(N, 0, sd, len, 1, 1, 1, u => ring(u, -0.1, 0.02, H * 0.42, 0.12, 0.1, 1.35)); this.band(N, 0, sd + 2.2, len, 1, 1, 1, u => ring(u, 0.0, H * 0.76, H * 0.26, 1.0, 0.1, 1.5)); this.band(N, 0, sd + 4.4, len, 1, 0.88, 0.75, u => ring(u, -0.75 - r * 0.07, 0.03, H * 0.26, 0.7, 0.24, 0.7)); this.band(N, 0, sd + 6.6, len, 1, 0.85, 0.7, u => ring(u, -1.5 - r * 0.12, 0.05, H * 0.16, 1.15, 0.3, 0.5));
    for (let j = 0; j < 3; j++) this.band(N, 1, j, len, 1, 0.9, 0.75, u => { ring(u, 0.12 - j * 0.6, 0.12 + H * (0.95 - j * 0.35), 0.035, 0, 0.26 + j * 0.1, 1); const a = u * TAU, c = -sin(a), s = cos(a); X[4] = A[0] * c + A[6] * s; X[5] = A[1] * c + A[7] * s; X[6] = A[2] * c + A[8] * s; });
    for (let j = 0; j < 22; j++) { const a0 = (j + h11(sd + j)) / 22 * TAU, l = (0.9 + 1.7 * h11(sd * 3 + j)) * (0.5 + 0.1 * r), sw = (h11(sd * 5 + j) - 0.3) * 0.5; this.band(9, 1, j, l, 1, 0.8, 0.6, u => { const a = a0 + sw * u, R = r - u * l, c = cos(a), s = sin(a), h = gr(a) + 0.06 + H * 0.55 * (1 - u) * (1 - u) * h11(sd + j * 7); X[4] = A[0] * c + A[6] * s; X[5] = A[1] * c + A[7] * s; X[6] = A[2] * c + A[8] * s; X[0] = X[4] * R + up[0] * h; X[1] = X[5] * R + up[1] * h; X[2] = X[6] * R + up[2] * h; X[3] = 0.045 * (1 - u); X[7] = 0.9 * (1 - u) * fade; }); }
    const T = [0, 0, 0], n = dt * (90 + 26 * r) * pw * fade; for (let i = 0; i < min(n, 14); i++) { const a = random() * TAU, c = cos(a), s = sin(a); T[0] = A[0] * c + A[6] * s; T[1] = A[1] * c + A[7] * s; T[2] = A[2] * c + A[8] * s; this.shed(1, T[0] * r + up[0] * (gr(a) + H * random()), T[1] * r + up[1] * (gr(a) + H * random()), T[2] * r + up[2] * (gr(a) + H * random()), T, 5, up, 0.5); }
    const g = fx.lampK * fade * pw; fx.patch(OX, OY, OZ, r + 6, 1, 0.5, 0.14, 1.9 * fade * (0.6 + 0.4 * pw), up, 2 + r); if (r < 5) fx.lamp(OX + up[0] * 0.8, OY + up[1] * 0.8, OZ + up[2] * 0.8, 14, 26 * g * (1 - r / 5), 13 * g * (1 - r / 5), 4 * g * (1 - r / 5)); else for (let i = 0; i < 2; i++) { const a = sd + i * PI, c = cos(a) * r, s = sin(a) * r; fx.lamp(OX + A[0] * c + A[6] * s + up[0], OY + A[1] * c + A[7] * s + up[1], OZ + A[2] * c + A[8] * s + up[2], 11, 16 * g, 8 * g, 2.4 * g); }
  }

  // Gather: light drawn out of a lantern, crystal or plant in braided strands that hurry toward the hand and wind up there.
  gatherOn(q, dt, left) {
    const fx = this.fx, up = q.up || fx.up, k = sat(q.k), a = q.from, b = q.to, d = near(a, b); this.at(b); const v = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const l = d || 1; let sx = v[1] * up[2] - v[2] * up[1], sy = v[2] * up[0] - v[0] * up[2], sz = v[0] * up[1] - v[1] * up[0]; const m = 1 / (hypot(sx, sy, sz) || 1); sx *= m; sy *= m; sz *= m; const reach = ss(0, 0.22, q.age), lift = min(1.7, d * 0.13), t = q.age, sd = q.seed, al = left * (0.6 + 0.4 * k), n = 20 + min(28, floor(d * 1.8)), n0 = d > 0.6 ? 5 : 0;
    let hs = 0, hl = 0; const seat = j => { hs = h11(sd + j) - 0.5; hl = 0.55 + 0.45 * h11(sd * 2 + j); }, path = (u, j, rad) => { const p = j * TAU / 5 + u * (3 + d * 0.25) - t * 5.5, e = sin(PI * u), w = rad * e * (1.1 - 0.35 * u), side = hs * d * 0.14 * e * e, y = lift * 0.6 * e * hl + sin(p) * w, x = side + cos(p) * w; X[0] = v[0] * u + sx * x + up[0] * y; X[1] = v[1] * u + sy * x + up[1] * y; X[2] = v[2] * u + sz * x + up[2] * y; };
    for (let j = 0; j < n0; j++) { const silk = j < 2; let lx = NaN, ly = 0, lz = 0; seat(j); this.band(n, silk ? 0 : 1, sd + j, d, 1, silk ? 0.95 : 0.88, silk ? 0.85 : 0.7, i => { const u = 1 - i * reach, pu = 0.5 + 0.5 * sin((u * d * 0.5 + t * 9 + j * 1.3)); if (lx !== lx) { path(min(1, u + 0.03), j, 0.42); lx = X[0]; ly = X[1]; lz = X[2]; } path(u, j, 0.42); const tx = lx - X[0], ty = ly - X[1], tz = lz - X[2], h = 1 / (hypot(tx, ty, tz) || 1), e = ss(0, 0.3, 1 - u) * ss(0, 0.1, u); if (silk) { X[4] = (ty * up[2] - tz * up[1]) * h * 0.5 + up[0] * 0.85; X[5] = (tz * up[0] - tx * up[2]) * h * 0.5 + up[1] * 0.85; X[6] = (tx * up[1] - ty * up[0]) * h * 0.5 + up[2] * 0.85; X[3] = (0.09 + 0.1 * pu) * (0.5 + 0.5 * k) * (0.4 + e * 0.6); } else { X[4] = tx * h; X[5] = ty * h; X[6] = tz * h; X[3] = 0.018 + 0.035 * pu * pu; } X[7] = al * e * (0.45 + 0.8 * pu); lx = X[0]; ly = X[1]; lz = X[2]; }); }
    if (random() < dt * 40) { const u = 0.1 + 0.8 * random(); seat(2); path(u, 2, 0.5); const T = [-v[0] / l, -v[1] / l, -v[2] / l]; this.shed(1, X[0], X[1], X[2], T, 5, up, 0.2); }
    fx.patch(OX + v[0], OY + v[1], OZ + v[2], 5, 1, 0.55, 0.18, 0.9 * al, up, 1);
    if (this.cores.some(p => near(p, b) < 1)) return; this.cores.push(b); // one winding core however many sources feed it
    this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); for (let j = 0; j < 4; j++) { const sp = t * (4.2 + j) + j * 1.6, ti = 0.5 + j * 0.75, ro = 0.42 + 0.42 * k + 0.09 * j; this.band(26, j < 2 ? 0 : 1, sd + j * 2, 3, 1, 0.95, 0.85, u => { const a = sp - u * 4.6, r = ro * (1 - 0.45 * u), c = cos(a) * r, s = sin(a) * r, y = s * sin(ti), z = s * cos(ti); X[0] = A[0] * c + A[6] * z + up[0] * y; X[1] = A[1] * c + A[7] * z + up[1] * y; X[2] = A[2] * c + A[8] * z + up[2] * y; const cc = -sin(a), ss1 = cos(a); if (j < 2) { X[4] = X[0] / r * 0.6 + up[0] * 0.8; X[5] = X[1] / r * 0.6 + up[1] * 0.8; X[6] = X[2] / r * 0.6 + up[2] * 0.8; } else { X[4] = A[0] * cc + A[6] * ss1 * cos(ti) + up[0] * ss1 * sin(ti); X[5] = A[1] * cc + A[7] * ss1 * cos(ti) + up[1] * ss1 * sin(ti); X[6] = A[2] * cc + A[8] * ss1 * cos(ti) + up[2] * ss1 * sin(ti); } X[3] = (j < 2 ? 0.06 + 0.09 * k : 0.02) * sin(PI * pow(sat(u + 0.02), 0.5)); X[7] = al * (1.1 - u); }); }
    fx.glow(OX, OY, OZ, 0.3 + 0.35 * k, 2, 0, 1, 1, 1, al * (0.2 + 0.3 * k)); const g = fx.lampK * al * (0.4 + 0.8 * k); fx.lamp(OX, OY, OZ, 12, 20 * g, 10 * g, 3.2 * g);
  }

  // Turn: a whorl of petals snaps open like a hand, catches the blow, and the same twist runs out along the new direction.
  turnOn(q, dt, left) {
    const fx = this.fx, k = q.k, up = q.up || fx.up, d = q.dir; const l = 1 / (hypot(d[0], d[1], d[2]) || 1), F = [d[0] * l, d[1] * l, d[2] * l]; let ax = F[1] * up[2] - F[2] * up[1], ay = F[2] * up[0] - F[0] * up[2], az = F[0] * up[1] - F[1] * up[0]; const m = 1 / (hypot(ax, ay, az) || 1); ax *= m; ay *= m; az *= m; const bx = ay * F[2] - az * F[1], by = az * F[0] - ax * F[2], bz = ax * F[1] - ay * F[0]; this.at(q.pos);
    const o = sat(k / 0.28), open = 1 + 0.35 * sin(PI * o) - (1 - o) * (1 - o), run = ss(0.2, 1.1, k), fade = ss(0, 0.05, k) * (1 - ss(0.45, 1.45, k)) * left, spin = 3.2 * (1 - pow(1 - sat(k), 3)) * 2; if (fade < 0.004) return;
    const pt = (u, j, n, R, dz) => { const a = j / n * TAU + spin + u * 1.9, r = R * open * (0.16 + 0.95 * pow(u, 0.8)) * (1 + 0.5 * run), z = 0.75 + dz + run * (1 - u) * 6.5 + 0.35 * u * u, c = cos(a), s = sin(a); X[8] = c; X[9] = s; X[0] = (ax * c + bx * s) * r + F[0] * z; X[1] = (ay * c + by * s) * r + F[1] * z; X[2] = (az * c + bz * s) * r + F[2] * z; };
    for (let j = 0; j < 6; j++) this.band(24, 0, q.seed + j, 2.6, 1, 1, 1, u => { pt(u, j, 6, 1.35, 0); const c = X[8], s = X[9]; X[4] = (-ax * s + bx * c) * 0.9 + F[0] * 0.4; X[5] = (-ay * s + by * c) * 0.9 + F[1] * 0.4; X[6] = (-az * s + bz * c) * 0.9 + F[2] * 0.4; X[3] = 0.34 * sin(PI * pow(sat(u * 0.97 + 0.02), 0.7)) * open; X[7] = 1.15 * fade * (1 - 0.3 * u); });
    for (let j = 0; j < 8; j++) this.band(16, 1, j, 3, 1, 0.9, 0.75, u => { pt(max(0, u - 0.05), j + 0.4, 8, 1.7, -0.1); const x = X[0], y = X[1], z = X[2]; pt(u, j + 0.4, 8, 1.7, -0.1); const tx = X[0] - x, ty = X[1] - y, tz = X[2] - z, h = 1 / (hypot(tx, ty, tz) || 1); X[4] = tx * h; X[5] = ty * h; X[6] = tz * h; X[3] = 0.03; X[7] = fade * sin(PI * sat(u + 0.05)); });
    const hit = exp(-(((k - 0.13) / 0.1) ** 2)); fx.glow(OX + F[0] * 0.8, OY + F[1] * 0.8, OZ + F[2] * 0.8, 2.2, 2, 0, 1, 1, 1, hit * 1.1 * left); if (k < 0.5) this.shed(dt * 420 * (1 - k * 2), F[0] * 0.8, F[1] * 0.8, F[2] * 0.8, F, 12, up, 0.7); const g = fx.lampK * fade * (0.7 + hit); fx.lamp(OX + F[0] * (0.8 + run * 4), OY + F[1] * (0.8 + run * 4), OZ + F[2] * (0.8 + run * 4), 14, 34 * g, 17 * g, 5 * g); fx.patch(OX + F[0] * 2, OY + F[1] * 2, OZ + F[2] * 2, 8, 1, 0.5, 0.15, 3 * fade, up, 1);
  }

  // Burst: the ground opens like a flower under rider and mount; petals curl out and two long bands climb with the leap.
  burstOn(q, dt, left) {
    const fx = this.fx, k = q.k, up = q.up; this.axes(abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], up); q.base ||= [...q.pos]; this.at(q.base); const go = 1 - pow(1 - sat(k / 0.8), 2.6), fade = ss(0, 0.05, k) * (1 - ss(0.45, 1.4, k)) * left, sd = q.seed; if (fade < 0.004) return; const cl = (q.pos[0] - q.base[0]) * up[0] + (q.pos[1] - q.base[1]) * up[1] + (q.pos[2] - q.base[2]) * up[2];
    const put = (a, r, y) => { const c = cos(a), s = sin(a); X[8] = c; X[9] = s; X[0] = (A[0] * c + A[6] * s) * r + up[0] * y; X[1] = (A[1] * c + A[7] * s) * r + up[1] * y; X[2] = (A[2] * c + A[8] * s) * r + up[2] * y; };
    for (let j = 0; j < 11; j++) { const e = h11(sd + j * 2.3), a0 = (j + 0.5 * e) / 11 * TAU, R = (2.3 + 1.5 * e) * go; this.band(18, 0, sd + j, 3, 1, 1, 1, u => { const v = 1 - u, y = 0.1 + (1.5 + e) * go * sin(PI * v * 0.82) * v * (1 - 0.7 * ss(0.4, 1.2, k)); put(a0 + v * 0.5, 0.35 + R * v, y); const c = X[8], s = X[9]; X[4] = -A[0] * s + A[6] * c; X[5] = -A[1] * s + A[7] * c; X[6] = -A[2] * s + A[8] * c; X[3] = 0.36 * sin(PI * pow(sat(v * 0.96 + 0.03), 0.8)) * (0.6 + 0.6 * e); X[7] = 1.05 * fade * (0.4 + 0.6 * v); }); }
    const H = max(3.2 * go, cl + 0.6); for (let j = 0; j < 4; j++) { const silk = j < 2; this.band(34, silk ? 0 : 1, sd + 20 + j, 7, 1, 0.95, 0.85, u => { const v = 1 - u, a = j * PI + (j > 1 ? 1 : 0) + v * 5.5 + k * 3, r = (0.95 + 0.35 * v) * (1 - 0.35 * ss(0.8, 1, v)) + (silk ? 0 : 0.3); put(a, r, 0.1 + H * v); const c = X[8], s = X[9]; if (silk) { X[4] = up[0] * 0.8 + (A[0] * c + A[6] * s) * 0.5; X[5] = up[1] * 0.8 + (A[1] * c + A[7] * s) * 0.5; X[6] = up[2] * 0.8 + (A[2] * c + A[8] * s) * 0.5; X[3] = 0.2 * sin(PI * pow(sat(v * 0.97 + 0.02), 1.3)); } else { X[4] = -A[0] * s + A[6] * c + up[0] * 0.5; X[5] = -A[1] * s + A[7] * c + up[1] * 0.5; X[6] = -A[2] * s + A[8] * c + up[2] * 0.5; X[3] = 0.03; } X[7] = fade * (0.35 + 0.75 * v); }); }
    if (k < 0.45) { const T = [0, 0, 0]; for (let i = 0; i < 5; i++) { const a = random() * TAU, c = cos(a), s = sin(a); for (let j = 0; j < 3; j++) T[j] = A[j] * c * 0.7 + A[6 + j] * s * 0.7 + up[j] * 0.75; this.shed(dt * 60, T[0] * 0.8, T[1] * 0.5, T[2] * 0.8, T, 8, up, 0.3, 1.2); } }
    const g = fx.lampK * fade; fx.lamp(OX + up[0] * 0.9, OY + up[1] * 0.9, OZ + up[2] * 0.9, 15, 36 * g, 18 * g, 5.4 * g); fx.patch(OX, OY, OZ, 9 + 3 * go, 1, 0.5, 0.14, 2.2 * fade, up, 2 + 0.6 + 3 * go); fx.glow(OX + up[0] * 0.5, OY + up[1] * 0.5, OZ + up[2] * 0.5, 2.4, 2, 0, 1, 1, 1, exp(-(((k - 0.1) / 0.1) ** 2)) * left);
  }
}
const A = new Float32Array(9); let OX = 0, OY = 0, OZ = 0;
const near = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const h11 = p => { p = (p * 0.1031) % 1; if (p < 0) p += 1; p *= p + 33.33; p *= p + p; return p % 1; };
