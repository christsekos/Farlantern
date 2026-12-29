import { SKINLIGHT } from './creatures/skin.js';
// All GLSL. World space here is always camera-relative, in metres.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp samplerCube;
precision highp sampler2DArray; precision highp sampler2DArrayShadow;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
uniform mat4 uVP,uPVP; uniform vec3 uCX,uCY,uCZ; uniform vec3 uSun,uSunCol; uniform float uTime,uNear; uniform vec2 uRes,uJit; uniform float uFrame;
float ign(vec2 p){ p+=5.588238*mod(uFrame,64.); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h33(vec3 q){ q=fract(q*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yxx)*q.zyx); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;
export const FSV = `#version 300 es
out vec2 vUV; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUV=p*.5+.5; gl_Position=vec4(p,.5,1.); }`;

/* ---------- procedural textures ---------- */
export const NOISE3 = HEAD + `in vec2 vUV; out vec4 o; uniform float uZ,uN;
vec3 hp(vec3 p,float n){ return h33(mod(p,n)+17.3); }
float worley(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p); float d=1.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),q=g+hp(i+g,n)-f; d=min(d,dot(q,q)); } return 1.-sqrt(d); }
float gn(vec3 p,float n){ p*=n; vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int k=0;k<8;k++){ vec3 g=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-u,u,g); r+=w.x*w.y*w.z*dot(normalize(hp(i+g,n)*2.-1.),f-g); } return r; }
void main(){ vec3 p=vec3(vUV,uZ);
 float pf=0.,a=1.; for(int i=0;i<4;i++){ pf+=a*gn(p,4.*exp2(float(i))); a*=.5; } pf=sat(pf*.75+.5);
 float w1=worley(p,4.)*.625+worley(p,8.)*.25+worley(p,16.)*.125, w2=worley(p,8.)*.625+worley(p,16.)*.25+worley(p,32.)*.125;
 float pw=sat((pf-(w1-1.))/(2.-w1)); pw=mix(pf,sat(w1+pf*.6-.15),.62);
 o=vec4(pw,w2,pf,sat(.5+.9*gn(p+.37,16.)+.45*gn(p+.11,32.))); }`;

export const DETAIL = HEAD + `in vec2 vUV; out vec4 o; uniform int uL;
vec2 hq(vec2 p,float n){ return h22(mod(p,n)+float(uL)*31.7+3.1); }
float vn(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float a=dot(hq(i,n)*2.-1.,f),b=dot(hq(i+vec2(1,0),n)*2.-1.,f-vec2(1,0)),c=dot(hq(i+vec2(0,1),n)*2.-1.,f-vec2(0,1)),d=dot(hq(i+1.,n)*2.-1.,f-1.); return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
float fb(vec2 p,float n,int k){ float s=0.,a=.5; for(int i=0;i<k;i++){ s+=a*vn(p,n); n*=2.; a*=.5; } return s; }
vec3 vor(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),h=hq(i+g,n); float d=length(g+h-f); if(d<d1){ d2=d1; d1=d; id=h.x; } else d2=min(d2,d); } return vec3(d1,d2-d1,id); }
vec2 H(vec2 p){ vec2 w=vec2(fb(p,4.,3),fb(p+.43,4.,3)); float h=0.,c=.5;
 if(uL==0){ vec2 q=p+w*.07; vec3 a=vor(q,5.),b=vor(q+.2,13.); float r=1.-abs(fb(p+w*.1,4.,6))*2.6; h=.42*smoothstep(0.,.16,a.y)+.17*smoothstep(0.,.2,b.y)+.55*r+.16*a.z; c=.4+.35*a.z+.8*fb(p,8.,5); }
 else if(uL==1){ vec3 a=vor(p+w*.05,18.),b=vor(p+w*.04+.3,41.); h=.55*(1.-a.x)+.35*(1.-b.x)+.9*fb(p,6.,6); c=.5+1.1*fb(p+.2,5.,6)+.2*(b.z-.5); }
 else if(uL==2){ float n=fb(p,3.,4); float s=sin((p.y*13.+p.x*3.+n*3.4)*6.2831853); h=.5+.2*s*(.65+n)+.55*n+.16*fb(p,64.,3); c=.5+.8*fb(p,4.,6); }
 else if(uL==3){ h=.5+.8*fb(p+w*.06,3.,5)+.05*fb(p,64.,2); c=.5+.5*fb(p,5.,5); }
 else { vec3 a=vor(p+w*.03,14.),b=vor(p+.5,33.); float k=step(.45,a.z); h=.6*k*sqrt(max(0.,1.-a.x*a.x*3.2))+.33*sqrt(max(0.,1.-b.x*b.x*2.6))+.6*fb(p,5.,6); c=.45+.4*(a.z-.5)*k+.8*fb(p,6.,5); }
 return vec2(h,c); }
void main(){ float e=1./512.; vec2 h=H(vUV); float dx=H(vUV+vec2(e,0)).x-H(vUV-vec2(e,0)).x,dy=H(vUV+vec2(0,e)).x-H(vUV-vec2(0,e)).x;
 float k=uL==0?9.:uL==1?6.5:uL==2?6.:uL==3?6.:8.; vec2 n=-vec2(dx,dy)*k; n/=sqrt(1.+dot(n,n)); o=vec4(n*.5+.5,sat(h.x*.62+.1),sat(h.y)); }`;

/* ---------- leaf atlas: one branch per layer ---------- */
// r shade, g across the leaf (for bending the normal), b occlusion, a coverage
export const LEAVES = HEAD + `in vec2 vUV; out vec4 o; uniform int uL;
float leaf(vec2 q,out float w){ float t=q.y,s=abs(q.x); w=.3;
 if(uL==0){ w=.3*pow(sat(t),.6)*pow(sat(1.-t),.75)*2.05; return min(w-s,min(t,1.-t)); }
 if(uL==1){ float d=length((q-vec2(0,.5))*vec2(1.08,1.)); w=.45; return .47-d; }
 if(uL==2){ w=.125*pow(sat(t),.45)*pow(sat(1.-t),.7)*2.; return min(w-s,min(t,1.-t)); }
 if(uL==3){ vec2 c=q-vec2(0,.42); float a=atan(c.x,c.y),r=length(c); float R=.27+.25*pow(abs(cos(a*2.5)),1.6)*(.75+.3*cos(a)); w=R; return R-r; }
 if(uL==4){ w=.03*sat(1.15-t); return min(w-s,min(t,1.-t)); }
 if(uL==5){ vec2 c=q-vec2(0,.5); float a=atan(c.x,c.y),r=length(c); float R=.3+.2*pow(abs(cos(a*2.5)),.7); w=R; return R-r; }
 if(uL==6){ float a=atan(q.x,max(t,.0001)),r=length(q); w=.55; float R=.86+.05*sin(a*17.)-.16*smoothstep(.12,.0,abs(a)); return min(R-r,(.86-abs(a))*max(r,.02)); }
 w=.2*pow(sat(t),.4)*pow(sat(1.-t),.5)*2.; return min(w-s,min(t,1.-t)); }
void main(){ vec2 P=vec2(vUV.x-.5,vUV.y); float px=.9/512.,se=float(uL)*13.7+2.; vec4 c=vec4(.5,.5,.62,0.);
 int J=uL==4?11:uL==7?12:uL==3?7:9,M=uL==4?20:uL==7?17:uL==2?9:uL==3||uL==6?6:8; float LL=uL==0?.135:uL==1?.105:uL==2?.2:uL==3?.17:uL==4?.115:uL==5?.092:uL==6?.13:.062;
 float sx=.03*sin(vUV.y*4.+se); float st=smoothstep(px,-px,abs(P.x-sx)-.0075*(1.1-vUV.y))*step(vUV.y,.9); c=mix(c,vec4(.3,.5+.5*sat((P.x-sx)*60.),.3,1.),st);
 for(int j=0;j<J;j++){ float fj=float(j),f=(fj+.3)/float(J),sd=(j&1)==0?-1.:1.,h1=h11(fj*7.13+se),h2=h11(fj*3.7+se*2.); float v=.02+.8*f; vec2 b=vec2(.03*sin(v*4.+se),v); float an=mix(1.22,.3,f)+(h1-.5)*.4; float L=mix(.43,.15,f)*(.82+.24*h2); vec2 d=vec2(sd*sin(an),cos(an));
  if(j==J-1){ d=vec2(.05,1.); L=.13; } vec2 e=P-b; float u=clamp(dot(e,d),0.,L); if(length(e-d*u)>LL*1.7+.02) continue;
  vec2 nrm=vec2(d.y,-d.x); float dr=.09*u*u/L*sd; float ax=abs(dot(e,nrm)-dr); float tw=smoothstep(px,-px,ax-.0042*(1.2-u/L))*step(.001,dot(e,d))*step(dot(e,d),L); c=mix(c,vec4(.32,.5,.34,1.),tw);
  for(int m=0;m<M;m++){ float fm=float(m),k=(fm+.55)/float(M),h3=h12(vec2(fm+se,fj*1.7+.3)),h4=h12(vec2(fj+se*3.,fm*2.3)); vec2 bp=b+d*L*k+nrm*.09*L*k*k*sd; float s2=(m&1)==0?-1.:1.; float sp=(uL==4?.62:uL==7?1.25:uL==5?1.5:.95)*s2+(h3-.5)*(uL==7?.15:.6); if(m==M-1) sp=(h3-.5)*.3; float ca=cos(sp),sa=sin(sp); vec2 ld=vec2(d.x*ca+d.y*sa,-d.x*sa+d.y*ca); float l=LL*(.72+.5*h4)*(.72+.38*sin(PI*k)); vec2 q=P-bp-ld*.004; q=vec2(dot(q,vec2(ld.y,-ld.x)),dot(q,ld))/l; if(any(greaterThan(abs(q-vec2(0,.5)),vec2(1.3)))) continue; q.x+=.1*q.y*q.y*s2; float w,i=leaf(q,w)*l; float cv=smoothstep(-px,px,i);
   c.b*=mix(1.,1.-.42*smoothstep(-.026,.004,i),1.-cv); if(cv<=0.) continue; float vein=smoothstep(.05,.0,abs(q.x))*step(.02,q.y); if(uL==5) vein=-1.6*smoothstep(.16,.08,length(q-vec2(0,.5))); if(uL==4) vein=0.; float sv=uL==4||uL==5?0.:.05*sin((q.y*1.2-abs(q.x)*1.1)*46.)*smoothstep(.02,.1,abs(q.x)); float sh=.24+.56*h12(vec2(fm*3.1+se,fj*5.3))+.12*vein+sv; vec4 lf=vec4(sat(sh),.5+.5*clamp(q.x/max(w,.02),-1.,1.),.72+.28*sat(q.y*1.3),1.); c=vec4(mix(c.rgb,lf.rgb,cv),max(c.a,cv)); } }
 float ed=smoothstep(0.,.012,min(min(vUV.x,1.-vUV.x),min(vUV.y+.004,1.-vUV.y))); c.a*=ed; o=c; }`;

/* ---------- atmosphere ---------- */
export const ATMO = `
#define MAXP 9
uniform vec4 uP[MAXP*9]; uniform sampler2DArray uLutT,uLutM,uLutE;
struct Pl{ vec3 c; float R; vec3 bR; float HR; float bM,HM,g,H; vec3 bA; float fog; float fogH,cb,ct,cov; float h0,r0,on; int id; vec3 tint; float aur; vec3 glow; float gH; vec3 cc; float cir; };
Pl getP(int i){ Pl p; int k=i*9; vec4 a=uP[k],b=uP[k+1],c=uP[k+2],d=uP[k+3],e=uP[k+4],f=uP[k+5]; p.c=a.xyz;p.R=a.w;p.bR=b.xyz;p.HR=b.w;p.bM=c.x;p.HM=c.y;p.g=c.z;p.H=c.w;p.bA=d.xyz;p.fog=d.w;p.fogH=e.x;p.cb=e.y;p.ct=e.z;p.cov=e.w;p.h0=f.x;p.r0=f.y;p.on=f.z;p.id=i; vec4 g=uP[k+6],m=uP[k+7],n=uP[k+8]; p.tint=g.xyz;p.aur=g.w;p.glow=m.xyz;p.gH=m.w;p.cc=n.xyz;p.cir=n.w; return p; }
vec2 tUV(Pl p,float h,float mu){ float Rt=p.R+p.H,Hh=sqrt(p.H*(2.*p.R+p.H)),rho=sqrt(max(0.,h*(2.*p.R+h))),r=p.R+h; float d=max(0.,-r*mu+sqrt(max(0.,r*r*mu*mu+(Rt-r)*(Rt+r)))); float a=Rt-r,b=rho+Hh; return vec2(sat((d-a)/(b-a)),sat(rho/Hh)); }
float horizon(Pl p,float h,float mu){ float r=p.R+max(h,0.),c=-sqrt(max(0.,h*(2.*p.R+h)))/r; return smoothstep(-.014,.014,mu-c); }
vec3 sunT(Pl p,float h,float mu){ h=clamp(h,0.,p.H); return textureLod(uLutT,vec3(tUV(p,h,mu),float(p.id)),0.).rgb*horizon(p,h,mu); }
vec3 skyE(Pl p,float h,float mu){ return textureLod(uLutE,vec3(sqrt(sat(mu*.5+.5)),sqrt(sat(h/p.H)),float(p.id)),0.).rgb; }
vec3 msL(Pl p,float h,float mu){ return textureLod(uLutM,vec3(mu*.5+.5,sqrt(sat(h/p.H)),float(p.id)),0.).rgb; }
float HZ=.6; vec3 HZC=vec3(.094,.024,.06); // strength and colour of the thin high haze: faint by day, gold to rose when the sun is low
// Aerosols carry a colour (dust, ash, spores): what the tint takes away is absorbed.
void mediaF(Pl p,float h,float fk,out vec3 sR,out vec3 sM,out vec3 ext){ h=max(h,0.); sR=p.bR*exp(-h/p.HR); float m=p.bM*exp(-h/p.HM)+p.fog*fk*exp(-h/p.fogH); float hz=(h/p.H-.36)*8.; float v=exp(-hz*hz)/p.H; sM=p.tint*m+v*mix(vec3(.028,.03,.034),HZC,HZ); ext=sR+m*(1.08+.55*(1.-p.tint))+v*vec3(.064,.031,.048)+p.bA*max(0.,1.-abs(h-p.H*.42)/(p.H*.24)); }
void media(Pl p,float h,out vec3 sR,out vec3 sM,out vec3 ext){ mediaF(p,h,1.,sR,sM,ext); }
float phR(float c){ return .0596831*(1.+c*c); }
float phM(float c,float g){ float a=g*g,b=1.+a-2.*g*c; float w=.119366*(1.-a)*(1.+c*c)/((2.+a)*b*sqrt(b)); float g2=.35,a2=g2*g2,b2=1.+a2-2.*g2*c; return mix(w,.0795775*(1.-a2)/(b2*sqrt(b2)),.3); }
// Aerosol phase with a coloured aureole: fine dust throws cool light forward, so a dusty sun wears a pale blue halo.
vec3 phA(Pl p,float c){ float g=p.g,a=g*g,b=1.+a-2.*g*c; float w=.119366*(1.-a)*(1.+c*c)/((2.+a)*b*sqrt(b)); float a2=.1225,b2=1.+a2-.7*c; return w*.7*mix(vec3(1),vec3(.5,.95,1.5)/max(p.tint,.2),p.aur)+.3*.0795775*(1.-a2)/(b2*sqrt(b2)); }
// Sunlight on a cloud. On so small a world a high cloud sees far past the horizon, so its colours are brought forward: gold, coral, crimson, then dark.
vec3 sunC(Pl p,float h,float mu){ return sunT(p,h,mu-.6*sqrt(2.*max(h,0.)/p.R)*smoothstep(.42,.05,mu)); }
float hAt(Pl p,float mu,float t){ float q=t*(2.*p.r0*mu+t); return p.h0+q/(p.r0+sqrt(max(0.,p.r0*p.r0+q))); }
// Entry and exit distance of the shell at height H above the reference radius.
bool shell(Pl p,float mu,float H,out float a,out float b){ float c=(p.h0-H)*(p.r0+p.R+H),B=p.r0*mu,D=B*B-c; if(D<0.) return false; D=sqrt(D); if(c<0.){ a=0.; b=B>0.?-c/(B+D):-B+D; return true; } if(B>0.) return false; a=c/(-B+D); b=-B+D; return true; }
float hitSea(Pl p,float mu,float H){ float c=(p.h0-H)*(p.r0+p.R+H),B=p.r0*mu,D=B*B-c; if(D<0.) return -1.; D=sqrt(D); if(c<0.) return B>0.?-c/(B+D):-B+D; return B>0.?-1.:c/(-B+D); }
`;
export const LUT_T = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float Rt=p.R+p.H,Hh=sqrt(p.H*(2.*p.R+p.H)); vec2 u=(vUV*vec2(256,64)-.5)/vec2(255,63); float rho=Hh*u.y,r=sqrt(rho*rho+p.R*p.R),h=rho*rho/(r+p.R); float a=Rt-r,b=rho+Hh,d=a+u.x*(b-a); float mu=d<1.?1.:clamp((Hh*Hh-rho*rho-d*d)/(2.*r*d),-1.,1.);
 vec3 s=vec3(0); for(int i=0;i<48;i++){ float t=d*(float(i)+.5)/48.; float q=t*(2.*r*mu+t),hh=h+q/(r+sqrt(r*r+q)); vec3 sR,e,sM; media(p,hh,sR,sM,e); s+=e*d/48.; }
 // Small worlds have short light paths, so grazing light is made to travel further: that is what turns sunsets red.
 float m=dot(s,vec3(.3333)); s*=1.+1.15*smoothstep(.25,2.2,m); o=vec4(exp(-s),1); }`;
export const LUT_M = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float ms=vUV.x*2.-1.,h=vUV.y*vUV.y*p.H; p.h0=max(h,1.); p.r0=p.R+p.h0; vec3 S=vec3(sqrt(1.-ms*ms),ms,0.),L=vec3(0),F=vec3(0);
 for(int i=0;i<64;i++){ float z=1.-(float(i)+.5)/32.,a=float(i)*2.399963,q=sqrt(1.-z*z); vec3 d=vec3(q*cos(a),z,q*sin(a)); float t0,t1; if(!shell(p,z,p.H,t0,t1)) continue; float g=hitSea(p,z,0.); bool hit=g>0.; if(hit) t1=g; vec3 T=vec3(1); float dt=t1/20.;
  for(int k=0;k<20;k++){ float t=(float(k)+.5)*dt,hh=hAt(p,z,t); float mm=(p.r0*ms+t*dot(d,S))/(p.R+hh); vec3 sR,e,sM; media(p,hh,sR,sM,e); vec3 st=exp(-e*dt),sc=sR+sM; L+=T*sunT(p,hh,mm)*sc*.0795775*(1.-st)/max(e,1e-9); F+=T*sc*(1.-st)/max(e,1e-9); T*=st; }
  if(hit){ float mm=(p.r0*ms+t1*dot(d,S))/p.R; L+=T*sunT(p,0.,mm)*sat(mm)*.25/PI; } }
 L/=64.; F/=64.; o=vec4(L/(1.-min(F,vec3(.92))),1); }`;
export const LUT_E = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float ms=vUV.x*vUV.x*2.-1.; p.h0=max(vUV.y*vUV.y*p.H,2.); p.r0=p.R+p.h0; vec3 S=vec3(sqrt(1.-ms*ms),ms,0.),E=vec3(0);
 for(int i=0;i<64;i++){ float z=sqrt((float(i)+.5)/64.),a=float(i)*2.399963,q=sqrt(1.-z*z); vec3 d=vec3(q*cos(a),z,q*sin(a)); float t0,t1; if(!shell(p,z,p.H,t0,t1)) continue; vec3 T=vec3(1),L=vec3(0); float cs=dot(d,S);
  for(int k=0;k<16;k++){ float s=(float(k)+.5)/16.,t=t1*s*s,dt=t1*2.*s/16.,hh=hAt(p,z,t); float mm=(p.r0*ms+t*cs)/(p.R+hh); vec3 sR,e,sM; media(p,hh,sR,sM,e); vec3 st=exp(-e*dt),Ts=sunT(p,hh,mm); L+=T*(sR*phR(cs)*Ts+sM*phM(cs,.6)*Ts+(sR+sM)*msL(p,hh,mm))*(1.-st)/max(e,1e-9); T*=st; } E+=L*PI/64.; }
 o=vec4(E,1); }`;

/* ---------- clouds ---------- */
// Weather: r cover, g how tall the clouds grow, b high ice cloud, a fine texture seen from far away.
export const CLOUDMAP = HEAD + `in vec2 vUV; out vec4 o; uniform sampler3D uN3; uniform mat3 uFace; uniform float uSeed,uCov;
float f3(vec3 p,float s){ return (textureLod(uN3,p*s,0.).b-.5)*2.; } vec3 v3(vec3 p,float s){ return vec3(f3(p,s),f3(p+3.1,s),f3(p+7.7,s)); }
void main(){ vec3 d=normalize(uFace*vec3(vUV*2.-1.,1.)); vec3 p=d; float eye=0.;
 // Storm systems wind the whole pattern up around their centres.
 for(int i=0;i<9;i++){ vec3 h=h33(vec3(uSeed+float(i)*7.3,3.1,9.2)),k=h33(vec3(uSeed*1.7+float(i)*3.9,8.4,1.6)); vec3 c=normalize(h*2.-1.); c.y=sign(c.y)*mix(.25,.75,k.x); c=normalize(c); float rd=mix(.07,.24,k.y*k.y),a=acos(clamp(dot(p,c),-1.,1.)),x=a/rd,w=sign(c.y)*mix(3.,5.6,k.z)*exp(-x*x)/(1.+.5*x); float s=sin(w),q=cos(w); p=p*q+cross(c,p)*s+c*dot(c,p)*(1.-q); eye+=(exp(-x*x*1.4)*.2-exp(-x*x*190.)*.7)*step(.35,k.z); }
 p+=uSeed*.13; vec3 w=v3(p,.31),w2=v3(p+w*.1,1.37); vec3 q=p+w*.17+w2*.035; q.y*=1.5; float la=abs(d.y);
 float cl=.1*exp(-la*la*42.)-.13*exp(-(la-.36)*(la-.36)*60.)+.07*exp(-(la-.72)*(la-.72)*30.);
 float n=.46*f3(q,.27)+.32*f3(q+1.7,.71)+.21*f3(q+w*.05,1.9)+.15*f3(q+w2*.02,4.7)+.1*f3(q,11.3)+cl+eye; n+=.12*(1.-abs(f3(q+w2*.06+4.,1.15))*4.)*smoothstep(-.25,.1,n);
 float c=smoothstep(.1-uCov,.62-uCov,n); c=mix(c,c*c*(3.-2.*c),.5); float ty=sat(.36+1.15*f3(q+5.,.43)+.55*f3(q+2.,2.3)+.5*(n+uCov-.35)+1.5*eye);
 vec3 u=p+w*.3+w2*.11; float ci=smoothstep(.02,.5,.5*f3(u*vec3(1,2.4,1),.55)+.3*f3(u*vec3(1,3.2,1),1.9)+.22*f3(u*vec3(1,4.,1)+w2*.1,6.1)+.35*(c-.3)+.05);
 o=vec4(c,ty,ci,sat(.5+.8*f3(q,7.3)+.5*f3(q,23.))); }`;
export const CLOUDFN = `
uniform samplerCube uCloudCube; uniform sampler3D uN3; uniform vec3 uWind; uniform mat3 uCloudRot;
vec3 cloudCov(vec3 pc){ return textureLod(uCloudCube,uCloudRot*pc,0.).rgb; }
// Fraction of sunlight reaching a point below (or inside) the deck.
float cloudShadow(Pl p,vec3 rel,float h){ if(p.cov<=0.) return 1.; vec3 q=rel-p.c; float r=length(q); vec3 up=q/r; float mu=dot(up,uSun); if(mu<.01) return 1.; float hc=p.cb+650.; if(h>p.ct) return 1.; float B=r*mu,c=(h-hc)*(r+p.R+hc); float t=h<hc?-c/(B+sqrt(B*B-c)):0.; vec3 s=q+uSun*t; vec3 cv=cloudCov(s); if(cv.r<=0.) return 1.; float lod=clamp(log2(dot(rel,rel))*.5-14.4,0.,4.); float n=textureLod(uN3,(s+uWind)/7600.,lod).r; float d=smoothstep(1.-cv.r,1.-cv.r+.42,n); return mix(1.,.13,d*smoothstep(p.cb+3200.,p.cb,h))*(1.-.18*cv.b*p.cir); }
`;
// Moonlight as the eye sees it: mostly blue, with a little of the lamp's own colour.
const NIGHTC = `uniform vec4 uShine; uniform vec3 uShineC;
#define NIGHTC mix(uShineC,dot(uShineC,vec3(.3333))*vec3(.42,.72,1.35),.72)
`;
export const CLOUDS = HEAD + ATMO + CLOUDFN + NIGHTC + `
in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 oD; uniform sampler2D uDepth,uHist,uHistD; uniform int uI,uSteps,uLSteps; uniform vec3 uCamD; uniform float uReset,uSeaOn; uniform vec2 uCR;
// Height of the cloud tops here, as a fraction of the shell: low sheets, heaped fields, storm towers.
float topAt(vec3 w,vec3 s,float lod){ float m=textureLod(uN3,s/43000.,max(lod-2.,0.)).r; float g=w.g+(m-.55)*.75; return mix(.13,1.,smoothstep(.3,1.05,g))*mix(.3,1.,smoothstep(.05,.7,w.r)); }
float gCv=.6; // how deep in a crease between billows the last fine sample was: 0 crease, 1 crown
float dens(Pl p,vec3 q,float h,float lod,bool fine){ float f=(h-p.cb)/(p.ct-p.cb); if(f<0.||f>1.) return 0.; vec3 w=cloudCov(q); if(w.r<.01) return 0.; vec3 s=q+uWind; float tp=topAt(w,s,lod); if(f>tp*1.08) return 0.;
 // Heavy cells sag below the rest, so the underside has bellies and folds for low light to catch.
 // The same big billows decide how high each head climbs, so a deck breaks up into domes with valleys between them.
 float n=textureLod(uN3,s/7600.,lod).r,y=f/(tp*mix(mix(.42,1.08,smoothstep(.4,.76,n)),.84,smoothstep(1.6,3.8,lod))); if(y>1.) return 0.; float lo=sat(.74-n)*.2,prof=smoothstep(lo,lo+.035,f)*sqrt(1.-y)*mix(1.12,1.,y); float d=sat((n*prof-(1.-w.r)*.9)/.42); if(d<=0.) return 0.;
 if(fine){ vec3 k=textureLod(uN3,s/2950.+vec3(0,uTime*.0003,0),max(lod-.6,0.)).gga; gCv=k.x; float e=mix(k.x,1.-k.x,sat(f*7.-lo*7.))*.5+.16*k.z+.24*smoothstep(lo+.09,lo,f); if(lod<.7) e=sat(e+.34*(textureLod(uN3,s/520.-vec3(uTime*.0008,0,0),lod).g-.5)); d=sat((d-e*(1.-d*.7))/(1.-e)*1.7); d*=.5+.85*y; } return d*mix(.55,1.,w.r); }
// Sharp (Catmull-Rom) read of last frame's clouds.
vec4 hist(vec2 u){ vec2 p=u*uCR-.5,f=fract(p),b=floor(p)+.5; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2; vec2 a=(b-1.)/uCR,m=(b+w2/w)/uCR,z=(b+2.)/uCR; vec4 r=textureLod(uHist,m,0.)*w.x*w.y+textureLod(uHist,vec2(m.x,a.y),0.)*w.x*w0.y+textureLod(uHist,vec2(a.x,m.y),0.)*w0.x*w.y+textureLod(uHist,vec2(z.x,m.y),0.)*w3.x*w.y+textureLod(uHist,vec2(m.x,z.y),0.)*w.x*w3.y; r/=w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y; return vec4(max(r.rgb,0.),sat(r.a)); }
void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rd=uCZ+nd.x*uCX+nd.y*uCY; float il=1./length(rd); rd*=il; float z=textureLod(uDepth,vUV,0.).r; float tS=z>0.?uNear/z/il:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd);
 if(uSeaOn>.5){ float w=hitSea(p,mu,0.); if(w>0.) tS=min(tS,w); }
 float a0,a1,b0,b1; vec4 c=vec4(0,0,0,1); float dm=1e7,cs=dot(rd,uSun),s0=dot(U,uSun); vec3 S=vec3(0); float T=1.,wd=0.,wt=0.; bool hb=shell(p,mu,p.cb,b0,b1),ht=shell(p,mu,p.ct,a0,a1);
 // High ice cloud: one thin streaked sheet well above the rest.
 float ciT=1.,ciD=1e7; vec3 ciS=vec3(0); if(p.cir>0.){ float hi=p.ct*1.22; float x=hitSea(p,mu,hi); if(x>0.&&x<tS&&x<1.6e6){ vec3 q=rd*x-p.c,s=q+uWind*2.; float w=cloudCov(q).b; if(w>.01){ const vec3 A=vec3(.62,.28,-.733); float lod=clamp(log2(x/60000.),0.,4.); vec3 wp=(textureLod(uN3,s/88000.,0.).bga-.5)*9000.; vec3 u=s+wp; u-=A*dot(u,A)*.86; float n=textureLod(uN3,u/21000.,lod).b*.62+textureLod(uN3,u/5600.+.3,lod).b*.38; float n2=textureLod(uN3,u/2100.+.6,lod).a; float d=smoothstep(.72-.42*w,.98-.3*w,n+.16*(n2-.5))*w; float mc=abs(dot(normalize(q),rd)); d=1.-exp(-d*p.cir*.75/max(mc,.16)); float ms=(p.r0*s0+x*cs)/(p.R+hi); float ph=mix(phM(cs,.86)*.75,.09,.5); vec3 cT=max(sunC(p,hi,ms),1e-5),cR=pow(cT,vec3(mix(2.3,.9,smoothstep(.25,.97,cs)))); cT=cR*mix(1.,lum(cT)/lum(cR),.7); ciS=(cT*ph*2.3+skyE(p,hi,ms)*.2)*p.cc*uSunCol*d+(vec3(.0045,.0075,.0135)+dot(uShineC,vec3(.3333))*uShine.w*vec3(.012,.02,.036))*smoothstep(0.,-.2,s0)*d; ciT=1.-d; ciD=x; } } }
 if(ht){ float t0=a0,t1=a1; if(p.h0<p.cb){ t0=b1; } else if(hb&&b0>0.){ t1=min(t1,b0); } t1=min(t1,tS); float span=p.h0>p.ct?1e6:90000.; t1=min(t1,t0+span);
  if(t1>t0&&t0<tS){ float j=ign(gl_FragCoord.xy); int N=uSteps; float L=t1-t0; bool inside=p.h0>p.cb&&p.h0<p.ct;
   // Three orders of scattering, each softer and reaching deeper than the last.
   vec3 ph=vec3(mix(phM(cs,.82)*1.3,.0795775*.91/pow(1.09+.6*cs,1.5),.4),.62*mix(phM(cs,.45),.0795775,.35),.0322);
   // At night the brightest neighbour lights the deck instead of the sun.
   bool moon=uShine.w>0.&&s0<-.16&&p.h0<p.ct*3.; vec3 K=moon?uShine.xyz:uSun,Kc=moon?NIGHTC*1.1*smoothstep(-.16,-.24,s0)/uSunCol:vec3(p.h0<p.ct*3.?smoothstep(-.16,-.1,s0):1.),fi3=(dot(uShineC,vec3(.3333))*uShine.w*vec3(.018,.03,.055)+vec3(.009,.0142,.026))*smoothstep(0.,-.2,s0)/uSunCol; if(moon){ float c2=dot(rd,K); ph.x=mix(phM(c2,.82)*.5,.08,.55); ph.y=.045+.4*phM(c2,.5); }
   // Inside, light seeps in from the sun's side as a warm glow and the depths below go dim.
   float ig=inside?.62*phM(cs,.72):0.,vd=inside?mix(.5,1.25,smoothstep(-.7,.6,mu)):1.;
   float un=L/float(N),fi=inside?40.:clamp(un*.3,45.,420.),co=max(un*1.35,fi),fs=clamp(fi*.3,34.,130.),fg=fs,xp=t0,t=t0,tf=-1.,od=0.; int nl=0; bool wasOut=true;
   for(int i=0;i<N;i++){ bool far=wasOut&&t>tf; float gr=clamp(t*.085,90.,2600.),dt=far?(inside?gr:co):(inside?clamp(gr*.3,40.,260.)*(2.2-1.2*T):fg); if(t>t1||T<.012) break; float x=min(t+dt*j,t1),h=hAt(p,mu,x); vec3 q=rd*x-p.c; float lod=clamp(log2(t/22000.),0.,5.); float d=dens(p,q,h,lod,true),cr=mix(.6,1.14,smoothstep(.28,.8,gCv)); if(inside&&t<3200.){ vec3 qw=q+uWind; float pk=textureLod(uN3,qw/3100.+.37,0.).r,wi=textureLod(uN3,qw/760.-vec3(0,uTime*.002,0),0.).g*.62+.38*textureLod(uN3,qw/190.,0.).g; float cv=wi*.55+pk*.75-.69,nf=smoothstep(3200.,900.,t); d*=mix(1.,.008+1.1*smoothstep(0.,.2,cv),nf); cr*=mix(1.,mix(.42,1.45,smoothstep(.02,.3,cv)),nf); }
    // A long stride that lands in cloud closes in on the surface first; short steps that slowly lengthen then keep the billows crisp.
    if(d>.003){ if(far&&!inside&&dt>fs*1.3){ float a=xp,b=x; for(int k=0;k<4;k++){ float m=.5*(a+b); vec3 qm=rd*m-p.c; if(dens(p,qm,hAt(p,mu,m),lod,false)>.003) b=m; else a=m; } wasOut=false; tf=b; t=a; xp=a; fg=fs; continue; } if(far&&inside&&dt>fi*1.3){ wasOut=false; tf=x; t=max(t-dt*(1.-j),t0); continue; } wasOut=false; fg=min(fg*1.33,fi*1.8); float r=p.R+h,ms=(p.r0*s0+x*cs)/r; if(!inside||(nl++&1)==0){ od=0.; float ls=130.+t*.0012; vec3 qs=q-K*ls*(.75*ign(gl_FragCoord.yx+vec2(float(i)*7.3,17.))); for(int k=0;k<uLSteps;k++){ qs+=K*ls; float hh=length(qs)-p.R; od+=dens(p,qs,hh,lod+.5,k<2)*ls; if(od>330.) break; ls*=1.95; } od*=inside?.021*mix(.3,1.,sat(t/3200.)):.021; }
     float sg=.021*mix(1.,.34,smoothstep(6e4,5e5,t)),f=sat((h-p.cb)/3600.); vec3 Ts=(moon?sunT(p,h,dot(q,K)/r):sunC(p,h,ms))*Kc; vec3 be=exp(-od*vec3(1.,.3,.075)); float pw=mix(1.,1.-exp(-d*3.4-.22),.6*smoothstep(.9,-.3,cs));
     vec3 E=skyE(p,h,ms); E=mix(E,vec3(lum(E)),.2+.45*sat(od*.07)); vec3 Li=Ts*2.35*(dot(be.xy,ph.xy)*pw*cr+be.z*ph.z)+(E*(.07+.18*f)*cr+msL(p,h,ms)*.45*mix(.4,1.,f))*vd+Ts*ig*exp(-od*.026)*cr*cr*mix(vec3(.8,.94,1.2),vec3(1.1,.96,.76),smoothstep(.3,1.,cs))+fi3*(.42+f)*mix(cr*1.6-.6,.86,smoothstep(9000.,45000.,x))*(.72+1.1*sat(textureLod(uN3,q/23000.+.6,0.).b-.24)); Li=Li*p.cc; if(p.glow.r>0.) Li+=p.glow*p.gH*6.5*exp(-f*7.)*cr*cr*(.06+1.1*smoothstep(.47,.66,textureLod(uN3,q/31000.+.21,0.).b))/uSunCol; float e=d*sg*dt,st=exp(-e); S+=T*Li*(1.-st); wd+=x*T*(1.-st); wt+=T*(1.-st); T*=st; }
    else if(t>tf) wasOut=true;
    xp=x; t+=dt; }
   S*=uSunCol; if(wt>0.) dm=wd/wt; } }
 if(ciT<1.){ if(p.h0<p.ct*1.22){ S+=T*ciS; } else { S=ciS+ciT*S; } T*=ciT; if(wt<=0.) dm=ciD; }
 if(T<1.){ float mt; vec3 A=vec3(0),Ta=vec3(1); float x0,x1; if(shell(p,mu,p.H,x0,x1)){ float e=min(x1,dm); for(int k=0;k<6;k++){ float s=(float(k)+.5)/6.; float tt=x0+(e-x0)*(p.h0<p.H?s*s:s),dt=(e-x0)*(p.h0<p.H?2.*s:1.)/6.; float h=hAt(p,mu,tt); vec3 sR,ex,sM; media(p,h,sR,sM,ex); float ms=(p.r0*s0+tt*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms),st=exp(-ex*dt); A+=Ta*((sR*phR(cs)+sM*phA(p,cs))*Ts+(sR+sM)*msL(p,h,ms)+p.glow*exp(-max(h,0.)/p.gH)/uSunCol)*(1.-st)/max(ex,1e-9); Ta*=st; } }
   S=S*Ta+(A*uSunCol+(1.-Ta)*vec3(.0026,.0048,.0096)*smoothstep(.05,-.18,s0))*(1.-T); c=vec4(S,T); }
 // temporal accumulation
 // The look-up follows the unshaken pixel centre, so a still camera reads back exactly the texel it wrote and nothing softens.
 vec2 n0=vUV*2.-1.; vec3 rel=normalize(uCZ+n0.x*uCX+n0.y*uCY)*min(dm,5e6)+uCamD; vec4 pc=uPVP*vec4(rel,1); vec2 pu=pc.xy/pc.w*.5+.5; vec4 h=c; float a=1.;
 if(uReset<.5&&pc.w>0.&&all(greaterThan(pu,vec2(.002)))&&all(lessThan(pu,vec2(.998)))){ h=hist(pu); float hz=textureLod(uHistD,pu,0.).g; a=.075; if(abs(log2(max(hz,1.)/max(tS,1.)))>.9&&min(hz,tS)<60000.) a=.5; float mv=length((pu-vUV)*uCR); a=mix(a,.22,sat(mv/24.)); a=max(a,sat(abs(h.a-c.a)-.55)*.3); }
 if(!(dot(abs(c),vec4(1))<1e5)) c=vec4(0,0,0,1); if(!(dot(abs(h),vec4(1))<1e5)) h=c; o=mix(h,c,a); oD=vec4(dm,min(tS,1e9),0,1); }`;

/* ---------- terrain ---------- */
export const TERRAIN_VS = (shadow) => HEAD + `
layout(location=0) in vec3 aG; layout(location=2) in vec4 i0; layout(location=3) in vec4 i1; layout(location=4) in vec4 i2;
uniform sampler2DArray uPos; uniform vec3 uPC; uniform float uMorph; uniform int uStep; ${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel; out vec2 vG; out vec2 vUVm; out vec2 vUVa; flat out int vL; flat out vec3 vT; out float vH,vM;'}
void main(){ ivec2 g=ivec2(aG.xy); int L=int(i0.w); vec4 P=texelFetch(uPos,ivec3(g,L),0); float d=length(P.xyz+i0.xyz); float m=sat((d/i1.w-uMorph)/(1.-uMorph)); ivec2 k=((g/uStep)&1)*uStep;
 if(m>0.&&(k.x|k.y)!=0) P=mix(P,.5*(texelFetch(uPos,ivec3(g-k,L),0)+texelFetch(uPos,ivec3(g+k,L),0)),m);
 vec3 rel=P.xyz+i0.xyz; if(aG.z>0.) rel-=normalize(rel-uPC)*i1.z*.03;
 ${shadow ? 'gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vG=aG.xy; vUVm=i1.xy+aG.xy*i1.z/64.; vUVa=vec2(i2.w,0)+aG.xy*i1.z/64.; vL=L; vT=i2.xyz; vH=P.w; vM=m; gl_Position=uVP*vec4(rel,1);'} }`;

export const GROUND = `
uniform vec3 uCol[14]; uniform vec4 uMatA,uMatB; // A: snow temp, snow alt, sand top, strata; B: grass amount, dry, emissive cracks, kind
#define cG0 uCol[0]
#define cG1 uCol[1]
#define cG2 uCol[2]
#define cR0 uCol[3]
#define cR1 uCol[4]
#define cSand uCol[5]
#define cSoil uCol[6]
#define cSnow uCol[7]
#define cL0 uCol[8]
#define cL1 uCol[9]
#define cSea0 uCol[10]
#define cSea1 uCol[11]
#define cGlow uCol[12]
vec3 vegCol(float mo,float n,float n2){ return mix(mix(cG2,cG1,smoothstep(.22,.5,mo+n*.25)),cG0,smoothstep(.42,.8,mo+n2*.35)); }
// x rock, y veg, z sand, w snow
vec4 groundW(float slope,float h,float mo,float te,float n){ float sn=smoothstep(uMatA.x+.06,uMatA.x-.06,te+n*.12)*smoothstep(.62,.38,slope+n*.1); float rk=smoothstep(.2,.36,slope+n*.12+.16*smoothstep(700.,1900.,h+n*500.)); float sa=max(smoothstep(uMatA.z+2.5,uMatA.z-.5,h+n*2.5),uMatB.y); float ve=uMatB.x*smoothstep(.0,.34,mo+n*.22)*(1.-sa); return vec4(rk*(1.-sn),ve*(1.-rk)*(1.-sn),sa*(1.-rk)*(1.-sn),sn); }
`;
export const TERRAIN_FS = HEAD + GROUND + `
in vec3 vRel; in vec2 vG,vUVm,vUVa; flat in int vL; flat in vec3 vT; in float vH,vM; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform sampler2DArray uNrm,uMsk,uDet; uniform vec3 uPC; uniform float uId,uGas,uCan; uniform sampler3D uN3; uniform vec4 uGasP;
// Hand-picked mip level (geometric mean of the footprint): several times cheaper than explicit gradients.
vec4 S(float l,vec2 u,vec2 dx,vec2 dy){ float a=dot(dx,dx),b=dot(dy,dy); return textureLod(uDet,vec3(u,l),max(0.,.25*log2(max(a*b,1e-24))+8.6)); }
vec4 tri(float l,vec3 p,vec3 w,vec3 dx,vec3 dy,float s,inout vec3 nn,float k){ vec4 r=vec4(0); vec3 n=vec3(0); vec4 a;
 if(w.z>.02){ a=S(l,p.xy*s,dx.xy*s,dy.xy*s); r+=a*w.z; n.xy+=(a.xy*2.-1.)*w.z; } if(w.x>.02){ a=S(l,p.yz*s,dx.yz*s,dy.yz*s); r+=a*w.x; n.yz+=(a.xy*2.-1.)*w.x; } if(w.y>.02){ a=S(l,p.xz*s,dx.xz*s,dy.xz*s); r+=a*w.y; n.xz+=(a.xy*2.-1.)*w.y; } nn+=n*k; return r; }
// Height of the giant's cloud tops, 0 to 1: billows where the air rises (rg), long combed streaks where it sinks.
float deckH(vec3 q,vec3 ax,float rg,vec3 w,float fw){ float l=log2(fw*128.),s=dot(q,ax); vec3 p=q*4.4+ax*s*1.8+w; float a=textureLod(uN3,p,clamp(l+2.5,0.,7.)).g,b=textureLod(uN3,p*4.3+.3,clamp(l+4.6,0.,7.)).g,c=textureLod(uN3,q*3.1+ax*s*46.+w*2.2,clamp(l+5.6,0.,7.)).b; return mix(.1+.42*smoothstep(.3,.72,c),smoothstep(.34,.8,a*.7+b*.3)*(.72+.28*smoothstep(.35,.65,c)),rg); }
// Gas giant: jet streams shear a banded sky, vortex chains and one great storm wind the bands into spirals, and turbulence fills in at every scale the eye can resolve.
void gas(vec3 d,vec3 up){ vec3 ax=uGasP.xyz,e1=normalize(cross(ax,abs(ax.y)<.9?vec3(0,1,0):vec3(1,0,0))),e2=cross(ax,e1); float fw=length(fwidth(up)); vec2 P=vec2(atan(dot(up,e2),dot(up,e1)),asin(clamp(dot(up,ax),-1.,1.))); float cl=max(cos(P.y),.08),spot=0.,pale=0.;
 { vec2 c=vec2(1.1,-.37),e=vec2(mod(P.x-c.x+PI,2.*PI)-PI,P.y-c.y),u=e*vec2(cl/.3,1./.135); float q=dot(u,u); if(q<12.){ float a=4.6*exp(-q*1.15),s=sin(a),k=cos(a); u=vec2(u.x*k-u.y*s,u.x*s+u.y*k); P=c+u/vec2(cl/.3,1./.135); spot=smoothstep(1.5,.5,q); pale=smoothstep(.9,1.7,q)*smoothstep(3.4,1.9,q); } }
 for(int i=0;i<4;i++){ float f=float(i),n=i==0?13.:i==1?21.:i==2?9.:17.,l0=i==0?.6:i==1?-.68:i==2?.23:-.98,sz=i==0?.052:i==1?.034:i==2?.075:.04; float x=P.x*n/6.2831853,id=floor(x),h=h11(mod(id,n)+f*31.+3.); if(h<.5) continue; vec2 c=vec2((id+.5+.4*(h-.65))*6.2831853/n,l0+(fract(h*17.)-.5)*.05); vec2 g=vec2(cl,1.35)/(sz*(.32+1.35*pow(fract(h*7.),1.7))); vec2 u=(P-c)*g; float q=dot(u,u); if(q>8.) continue; float a=(i==1||i==3?-3.4:3.4)*exp(-q*.9),s=sin(a),k=cos(a); P=c+vec2(u.x*k-u.y*s,u.x*s+u.y*k)/g; if(fract(h*41.)>.45) pale=max(pale,smoothstep(1.1,.25,q)); }
 float sy=sin(P.y); vec3 B=(e1*cos(P.x)+e2*sin(P.x))*cos(P.y),A=ax*sy; float t=uTime*.0006;
 #define NG(k,m,o) textureLod(uN3,B*(k)+A*(m)+(o),clamp(log2(fw*128.*(k)*1.4),0.,7.))
 float n1=NG(.6,1.7,t).b-.5,n2=NG(1.9,5.,n1*.35+.2).b-.5,n3=NG(6.,14.,n2*.4-t).b-.5; float n4=NG(17.,40.,n3*.8+n2*.6+t*3.).b-.5,n5=0.; if(fw<.0016) n5=(NG(48.,130.,n4*1.1+n3*1.3).b-.5)*smoothstep(.0016,.0006,fw); if(fw<.0003) n5+=(NG(170.,420.,n5*1.1+n4*1.6+t*20.).b-.5)*smoothstep(.0003,.0001,fw)*.6;
 float sh=.3+.7*pow(abs(cos(P.y*11.+.6)),3.),po=smoothstep(.85,1.25,abs(P.y)); float yy=P.y+n1*.13+n2*.085*sh+(n3*.04+n4*.016)*(.45+sh)+n5*.004;
 float b1=.5+.5*sin(yy*13.5+1.7*sin(yy*4.3+1.)),b2=textureLod(uN3,vec3(yy*1.35,.31,.77),0.).b-.5+.55*(textureLod(uN3,vec3(yy*4.9,.63,.12),0.).b-.5),b3=.5+.5*sin(yy*47.+n1*5.); float nk=smoothstep(.0015,.0006,fw),fi=n3*.6+(n4*.6+n5*.7)*(1.-.72*nk);
 float v=sat(.5+b2*1.9+(b1-.5)*.62+(b3-.5)*.2+n2*.3+fi*.24); vec3 c=mix(cR0*vec3(.86,.8,.82),cG1,smoothstep(-.04,.4,v+fi*.12)); c=mix(c,cG0,smoothstep(.27,.68,v)); c=mix(c,cG2*1.06,smoothstep(.6,.95,v)); c=mix(c,cG1*.85,smoothstep(.7,.95,b3+n3*.6)*.35*(1.-po));
 c=mix(c,mix(cR0*1.25,cG1,.3+.9*(n3+n4*.6)),spot*.86); c=mix(c,cG2*1.05,pale*(.55+.5*n3)*.85); c=mix(c,mix(cR0,cG1,.35)*.75,po*.7); float hg=n3*.7+n4*.22+n5*.03+.5*pale-.3*spot; c*=.95+.62*fi;
 // Each belt has its own chemistry: slate, rose and straw drift through the bands, and the deep gaps glow warmer.
 float hu=textureLod(uN3,vec3(yy*.9+.2,.87,.45),0.).b+n1*.35+n2*.2; c*=mix(vec3(.74,.9,1.12),vec3(1.12,.95,.84),smoothstep(.34,.62,hu+n3*.3)); c*=mix(vec3(1),vec3(1.06,.86,.92),smoothstep(.1,.3,n2+n3*.4)*.7);
 // Cloud relief: only the slope towards the sun matters for the light, so one step that way is enough.
 vec3 sT=uSun-up*dot(uSun,up); sT/=max(length(sT),.05); float sx=dot(sT,ax),st=max(fw*1.6,.0002); vec3 sB=sT-ax*sx,q4=B*17.+A*40.+(n3*.8+n2*.6+t*3.),q5=B*48.+A*130.+(n4*1.1+n3*1.3); float l4=clamp(log2(fw*128.*23.8),0.,7.),l5=clamp(log2(fw*128.*67.),0.,7.);
 float s4=(textureLod(uN3,q4+(sB*17.+ax*sx*40.)*st,l4).b-.5-n4)/st*.0042*smoothstep(.007,.0012,fw); if(fw<.0016) s4+=(textureLod(uN3,q5+(sB*48.+ax*sx*130.)*st,l5).b-textureLod(uN3,q5,l5).b)/st*.0021*smoothstep(.0016,.0006,fw);
 // From low orbit the decks have real height: heaped towers and calm combed lanes, dark gaps between them, and long shadows thrown across the tops.
 vec3 Nd=vec3(0); if(nk>0.){ const float HK=.0085; vec3 rd=normalize(d),Q=B+A,hv=(rd-up*dot(rd,up))/max(-dot(rd,up),.17)*HK,w=vec3(n2*.3,n3*.05,n1*.5),q=Q,sP=cross(up,sT); float rg=smoothstep(-.09,.1,n1*.7+n2*.8+b2*.35),j=ign(gl_FragCoord.xy),z=0.,zp=1.,hp=0.,sl=length(uSun-up*dot(uSun,up)),tE=max(dot(uSun,up),.03)/max(sl,.05);
  for(int i=0;i<12;i++){ float z1=1.-(float(i)+j)/12.,h=deckH(Q+hv*(1.-z1),ax,rg,w,fw); if(h>=z1){ float a=zp-hp; z=mix(zp,z1,a/max(a+h-z1,1e-4)); break; } zp=z1; hp=h; } q=Q+hv*(1.-z);
  float sh=1.,mx=min(HK*(1.-z)/tE,.06); for(int i=0;i<5;i++){ float x=mx*(float(i)+.3+.7*j)/5.; sh=min(sh,1.-sat((deckH(q+sT*x,ax,rg,w,fw)-z-x*tE/HK)*5.)); }
  float e=max(.0016,fw*1.5),hx=deckH(q+sT*e,ax,rg,w,fw)-z,hy=deckH(q+sP*e,ax,rg,w,fw)-z; Nd=normalize(up-(sT*clamp(hx,-.3,.3)+sP*clamp(hy,-.3,.3))*HK/e*.9);
  vec3 g=mix(cR0*vec3(.62,.36,.3),vec3(.13,.17,.25),.75*smoothstep(-.06,.14,n2-n1*.6)+.25*smoothstep(.2,.0,z)),k=mix(c*1.08,cG2*vec3(1.2,1.17,1.12),.7*smoothstep(.45,.95,z)*(.35+.65*rg)); g*=.75+.9*(n3+.5*n4)+.5*n1; k=mix(g,k,smoothstep(.0,.5,z+.12*(1.-rg))); k*=mix(vec3(.3,.31,.4),vec3(1.06),sh)*(.7+.42*smoothstep(0.,.8,z)); c=mix(c,k,nk); }
 vec3 N=normalize(up-sT*.55*s4/(1.+abs(s4))); if(nk>0.) N=normalize(mix(N,Nd,nk));
 float mu=sat(dot(-normalize(d),up)); c*=mix(vec3(.62,.5,.42),vec3(1),pow(mu,.55)); o0=vec4(sqrt(sat(c)),.95); o1=vec4(N*.5+.5,.3334); // the rings throw a little light back onto the night side
 o2=vec4(.085*smoothstep(.12,-.25,dot(up,uSun))*(.35+.65*smoothstep(.05,.5,abs(sy))),0,1.,uId); }
void main(){ vec3 up=normalize(vRel-uPC); if(uGas>.5){ gas(vRel,up); return; }
 vec2 g=(vG+.5)/65.; vec3 N=texture(uNrm,vec3(g,vL)).xyz*2.-1.; if(vM>.01){ float e=1.2/65.*vM; N=N+.8*vM*((texture(uNrm,vec3(g+vec2(e,e),vL)).xyz+texture(uNrm,vec3(g-vec2(e,e),vL)).xyz+texture(uNrm,vec3(g+vec2(e,-e),vL)).xyz+texture(uNrm,vec3(g-vec2(e,-e),vL)).xyz)*2.-4.); } N=normalize(N);
 vec4 M=texture(uMsk,vec3(g,vL)); float slope=1.-dot(N,up),dist=length(vRel); vec3 T=normalize(vT-up*dot(vT,up)),B=cross(up,T);
 vec3 p=vec3(vUVm,vH),dx=dFdx(p),dy=dFdy(p); vec3 ln=vec3(dot(N,T),dot(N,B),dot(N,up)),w=pow(abs(ln),vec3(5.)); w.z*=2.2; w/=w.x+w.y+w.z;
 float lf=clamp(log2(max(dist,14.)/14.)/3.,0.,4.),l0=floor(lf),fb=smoothstep(.15,.85,lf-l0); float s0=.25*exp2(-3.*l0),s1=s0*.125; if(l0>3.5) fb=0.;
 // broad variation first, so material edges break up at every scale
 vec4 m1=S(1.,vUVm/256.,dx.xy/256.,dy.xy/256.),m2=S(4.,vUVm/2048.+.3,dx.xy/2048.,dy.xy/2048.),m3=S(0.,vUVm/8192.+.1,dx.xy/8192.,dy.xy/8192.); float n1=m1.w-.5,n2=m2.w-.5,n3=m3.w-.5; float n=n1*.7+n2*.9;
 vec4 W=groundW(slope,vH,M.y,M.z,n); float soil=sat(1.-dot(W,vec4(1)));
 vec3 dn=vec3(0); vec4 D=vec4(0),a; float hR=0.;
 #define LAY(id,wt,nk) if(wt>.01){ vec3 q=vec3(0); a=tri(id,p,id<.5?w:vec3(0,0,1),dx,dy,s0,q,1.); if(fb>.01){ vec3 q2=vec3(0); vec4 a2=tri(id,p,id<.5?w:vec3(0,0,1),dx,dy,s1,q2,1.); a=mix(a,a2,fb); q=mix(q,q2,fb); } D+=a*wt; dn+=q*wt*nk; if(id<.5) hR=a.z; }
 float far1=smoothstep(30.,900.,dist); LAY(0.,W.x,mix(1.25,.62,far1)) LAY(1.,W.y,mix(.34,.16,far1)) LAY(2.,W.z,mix(.5,.12,far1)) LAY(3.,W.w,mix(.35,.14,far1)) LAY(4.,soil,mix(.42,.14,far1)*(.55+.9*m1.w))
 float st=.5+.5*sin((vH+n1*26.+n2*70.)*.12)*sin((vH+n2*50.)*.031+1.); st=mix(D.w,st,uMatA.w); vec3 rock=mix(cR0,cR1,sat(st+(D.w-.5)*.9+n3*.6)); rock*=.72+.55*hR;
 vec3 veg=vegCol(M.y,n1+(D.w-.5)*.7,n2); float fr=M.x*uMatB.x*(1.-W.x); veg*=(.62+.62*D.w)*mix(1.,mix(.42,1.,smoothstep(5.,60.,dist)),smoothstep(.2,.7,W.y)); { float f0=smoothstep(8.,80.,dist); veg=mix(veg,veg*vec3(1.2,1.,.78),f0*.8); veg*=mix(1.,.78+.5*S(1.,vUVm.yx/38.,dx.yx/38.,dy.yx/38.).w,.75*f0); float gu=S(1.,vUVm/64.-uTime*vec2(.035,.021)*uGasP.x,dx.xy/64.,dy.xy/64.).w; veg*=1.+(gu-.5)*.5*smoothstep(12.,60.,dist)*smoothstep(1200.,300.,dist); float g=lum(veg); veg=mix(vec3(g),veg,mix(1.,.82,f0)); } float fl=smoothstep(.56,.72,m1.w+n2*.5)*smoothstep(.1,.4,W.y)*(1.-fr); { float dt=smoothstep(.56,.74,S(1.,vUVm/7.,dx.xy/7.,dy.xy/7.).w); veg=mix(veg,mix(cL1,uCol[13],step(.5,m2.w))*.9,fl*smoothstep(8.,40.,dist)*mix(.8*dt,.12,smoothstep(80.,600.,dist))); } float cano=fr*smoothstep(uCan*.72,uCan,dist);
 if(cano>.01){ vec4 cr=S(4.,vUVm/118.,dx.xy/118.,dy.xy/118.),c2=S(4.,vUVm.yx/71.+.37,dx.yx/71.,dy.yx/71.); float hh=max(cr.z,c2.z*.92),de=smoothstep(9000.,1500.,dist); vec3 lf=mix(cL0,cL1,smoothstep(.5,.78,cr.w+n2*.7)); lf=mix(lf,uCol[13],smoothstep(.55,.8,c2.w-n3*.6)*.5); lf*=mix(.62,.28+1.05*smoothstep(.12,.62,hh),de); veg=mix(veg,lf*.8,cano); dn+=(cr.z>c2.z*.92?cr.xyy:c2.yxx)*vec3(2,2,0)*cano*de*.0+vec3(((cr.xy+c2.yx)-1.)*1.5*cano*de,0.); }
 
 vec3 snd=cSand*(.82+.36*D.w)*(1.+n2*.35); vec3 sno=cSnow*(.9+.16*D.w); vec3 soi=mix(cSoil,cG2,.25+n2*.6)*(.6+.8*D.w); vec3 c=rock*W.x+veg*W.y+snd*W.z+sno*W.w+soi*soil;
 float cav=M.w; c*=mix(.72,1.18,smoothstep(.25,.75,1.-cav)); float wet=smoothstep(2.2,.1,vH)*step(.5,1.-uMatB.y*0.)*uGasP.w; c*=mix(1.,.5,wet); float ro=mix(.92,.42,wet); ro=mix(ro,.55,W.w);
 float em=0.; if(uMatB.z>0.){ float k=smoothstep(.42,.1,hR*W.x+D.z*(1.-W.x))*smoothstep(520.,20.,vH+n2*300.); em=k*uMatB.z; c=mix(c,cSea0,em); }
 vec3 dN=T*dn.x+B*dn.y+up*dn.z; vec3 F=normalize(N+(dN-N*dot(dN,N))*1.05); o0=vec4(sqrt(sat(c)),ro); o1=vec4(F*.5+.5,W.y>.4?.3334:0.); o2=vec4(em,0,mix(.55,1.,smoothstep(.0,.6,1.-cav+.25)*(.6+.4*D.z)),uId); }`;

/* ---------- props, grass, bodies ---------- */
export const PROP_VS = (shadow, inst) => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aE;
${inst ? 'layout(location=4) in vec4 iP; layout(location=5) in vec4 iR; uniform vec3 uPC; uniform float uFade,uWindS; uniform vec4 uPush;' : 'uniform mat4 uModel; uniform mat4 uBones[16]; uniform float uSkin;'}
${shadow ? 'uniform mat4 uSMat; out vec3 vCard;' : 'out vec3 vRel,vN,vO; out vec4 vC,vE; flat out float vS;'}
void main(){ vec3 p=aP,n=aN,rel;
 ${inst ? `vec3 up=normalize(iP.xyz-uPC); vec3 t=normalize(abs(up.y)<.9?vec3(up.z,0.,-up.x):vec3(0.,-up.z,up.y)),b=cross(up,t); float c=cos(iR.x),s=sin(iR.x); vec3 X=t*c+b*s,Z=cross(X,up); float sc=iP.w*smoothstep(uFade,uFade*.86,length(iP.xyz));
 p.xz*=.88+.24*fract(iR.y*7.); vec3 q=X*p.x+up*p.y+Z*p.z; rel=iP.xyz+q*sc; n=X*n.x+up*n.y+Z*n.z; float fl=aE.x*sc*uWindS; float ph=dot(iP.xyz-uPC,vec3(.043,.031,.037)); vec3 wd=t*.8+b*.6; float gu=.6+.4*sin(uTime*.7+ph*.6); rel+=wd*fl*.1*gu*(sin(uTime*1.7+ph+p.y*3.)+.4*sin(uTime*4.3+ph*3.+p.x*9.)); rel+=up*fl*.03*sin(uTime*6.1+ph*7.+p.x*14.+p.z*11.);` : `if(uSkin>.5){ mat4 B=uBones[int(aE.x*16.)]; p=(B*vec4(p,1)).xyz; n=mat3(B)*n; } rel=(uModel*vec4(p,1)).xyz; n=mat3(uModel)*n;`}
 ${shadow ? 'gl_Position=uSMat*vec4(rel,1); vCard=vec3(aE.zw,aC.a);' : `vRel=rel; vN=n; vC=vec4(aC.rgb*aC.rgb,aC.a); vE=aE; vO=aP; vS=${inst ? 'iR.y' : '0.'}; gl_Position=uVP*vec4(rel,1);`} }`;
export const PROP_FS = HEAD + `
in vec3 vRel,vN,vO; in vec4 vC,vE; flat in float vS; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uGlow,uPanel,uNight,uDetS; uniform vec4 uTint,uLeafK; uniform sampler2DArray uDet,uLeaf;
void main(){ vec3 N=normalize(vN); vec3 V=-normalize(vRel); if(vE.y<.05&&dot(N,V)<-.2) N=-N; vec3 c=vC.rgb*(.82+.36*fract(vS*13.7)); c=mix(c,c.gbr,.09*(fract(vS*5.3)-.5)); float ro=vE.z,me=vE.w,ao=1.,em=vC.a*uGlow;
 if(vC.a>.003&&vC.a<.013){ vec2 u=vE.zw,ux=dFdx(u),uy=dFdy(u); vec4 t=texture(uLeaf,vec3(u,uLeafK.x)); float lod=max(0.,.5*log2(max(dot(ux,ux),dot(uy,uy))*262144.+1e-6)); if(t.a*(1.+lod*.2)<.34+.32*ign(gl_FragCoord.xy)) discard;
  em=0.; ro=.55; me=0.; c*=.5+1.05*t.r; c=mix(c,c*vec3(1.35,1.12,.62),uLeafK.y*smoothstep(.45,.85,t.r)); c=mix(c,c*vec3(1.12,1.,.72),.55); vec3 tn=dFdx(vRel)*uy.y-dFdy(vRel)*ux.y; N=normalize(N+normalize(tn+1e-7)*(t.g-.5)*1.1*smoothstep(5.,1.5,lod)); ao=mix(.86,t.b,smoothstep(6.,2.,lod)); }
 if(uPanel>.5){ vec3 q=vO*vec3(1.15,1.15,.72); vec3 an=abs(normalize(cross(dFdx(vO),dFdy(vO)))); vec2 u=an.x>an.y&&an.x>an.z?q.zy:an.y>an.z?q.zx:q.xy; vec2 id=floor(u*1.6+vec2(0,.37*floor(u.x*1.6))),f=fract(u*1.6+vec2(0,.37*floor(u.x*1.6))); float w=fwidth(u.x*1.6)+fwidth(u.y*1.6); float ln=smoothstep(.018+w,.012,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); if(em<.05&&me<.85){ c*=1.-.6*ln; float r=h12(id); c*=.93+.12*r; ro=clamp(ro+.22*(r-.5)+.25*(texture(uDet,vec3(u*.35,0.)).w-.5),.08,1.); c*=.88+.2*texture(uDet,vec3(u*.22,4.)).w; } }
 else if(uDetS>0.){ vec2 u=abs(N.y)>.6?vO.xz:vec2(dot(vO.xz,normalize(vec2(N.z,-N.x)+1e-4)),vO.y); vec4 d=texture(uDet,vec3(u*uDetS,0.)); if(em<.05&&vE.y<.3){ c*=.42+1.1*d.w; N=normalize(N+(vec3(d.x,0,d.y)*2.-vec3(1,0,1))*.7); ao=.45+.55*d.z; } }
 c=mix(c,c*uTint.rgb,uTint.a); o0=vec4(sqrt(sat(c)),ro); o1=vec4(N*.5+.5,vE.y>.3?.6667:0.); o2=vec4(sat(em),me,ao,uId); }`;
export const GRASS_VS = HEAD + GROUND + `
layout(location=0) in vec3 aG; out vec3 vRel,vN; out vec3 vCol; out float vT; uniform sampler2DArray uPos,uNrm,uMsk,uDet; uniform vec3 uPC,uOrg; uniform vec4 uTile; uniform float uCount,uFar,uWindS,uTall,uSizeM; uniform ivec2 uLay; uniform vec2 uUVo; uniform vec4 uPush;
void main(){ float id=float((uint(gl_InstanceID)*1597u)&4095u); vec2 ce=vec2(mod(id,64.),floor(id/64.)); vec2 r=h22(ce+uTile.xy*7.+uTile.zw*vec2(131.,57.)),r2=h22(ce*1.7+uTile.xy*3.+uTile.zw*vec2(17.,91.)+4.); vec2 g=(uTile.xy+(ce+r)/64.)*16.; ivec2 b=ivec2(min(floor(g),63.)); vec2 f=g-vec2(b); int L=uLay.x;
 vec4 A=texelFetch(uPos,ivec3(b,L),0),C=texelFetch(uPos,ivec3(b+1,L),0),D=texelFetch(uPos,ivec3(f.x>f.y?b+ivec2(1,0):b+ivec2(0,1),L),0); vec4 P=f.x>f.y?A*(1.-f.x)+D*(f.x-f.y)+C*f.y:A*(1.-f.y)+D*(f.y-f.x)+C*f.x; vec3 o=P.xyz+uOrg; float d=length(o);
 gl_Position=vec4(0,0,-9,1); vRel=o; vN=vec3(0,1,0); vCol=vec3(0); vT=0.; if(d>uFar||float(gl_InstanceID)>uCount*mix(1.,.2,smoothstep(uFar*.12,uFar*.8,d))) return;
 vec3 uv=vec3((g+.5)/65.,L); vec3 N=normalize(textureLod(uNrm,uv,0.).xyz*2.-1.); vec4 M=textureLod(uMsk,uv,0.); vec3 up=normalize(o-uPC); vec2 um=uUVo+g*uSizeM/64.; float n1=textureLod(uDet,vec3(um/256.,1.),0.).w-.5,n2=textureLod(uDet,vec3(um/2048.+.3,4.),0.).w-.5,fine=textureLod(uDet,vec3(um/32.,1.),0.).w; vec4 W=groundW(1.-dot(N,up),P.w,M.y,M.z,n1*.7+n2*.9); float dn=W.y*smoothstep(.2,.62,fine+M.y*.35); if(r2.x>dn*1.15||P.w<.35) return;
 float fd=smoothstep(uFar,uFar*.55,d); float ht=uTall*(.45+.75*r2.y)*(.55+.9*fine)*mix(.35,1.,fd)*(.5+.5*dn); float an=r.x*41.; vec3 t=normalize(abs(up.y)<.9?vec3(up.z,0.,-up.x):vec3(0.,-up.z,up.y)),bt=cross(up,t); float bl=aG.z; an+=bl*2.1+r2.y*3.; float cl=smoothstep(.56,.72,textureLod(uDet,vec3(um/256.,1.),0.).w+n2*.5),flw=step(1.-.2*cl-.014,r2.x*.5+.5*fract(r.x*17.))*step(bl,.5)*step(5.+r.y*3.,d); ht*=1.+.55*flw; vec3 dir=t*cos(an)+bt*sin(an),sd=cross(up,dir); o+=(dir*sin(bl*7.)+sd*cos(bl*5.))*.09*step(.5,bl);
 ht*=smoothstep(.3,1.1,d); float y=mix(aG.y,aG.y<.2?0.:aG.y<.5?.84:aG.y<.9?.93:1.,flw); vec3 pw=o-uPC; float ph=dot(pw,vec3(.09,.07,.08)); float gust=textureLod(uDet,vec3(um/64.-uTime*vec2(.035,.021)*uWindS,1.),0.).w; float lean=.25+.5*r2.x+ uWindS*(gust*1.3-.35)+.08*sin(uTime*3.2+ph*9.+r.y*6.); vec3 wd=normalize(t*.8+bt*.6+dir*.7); vec3 q=o+up*ht*y*(1.-.18*lean*y)+wd*ht*lean*y*y*.75; 
 vec3 pu=q-uPush.xyz; float pd=length(pu); q+=normalize(pu-up*dot(pu,up)+1e-4)*smoothstep(uPush.w,0.,pd)*.4*y; float wdt=mix(.026,.0075+.004*r2.y,fd)*(1.+d*.036)*(1.-y*y*.94); q+=sd*aG.x*wdt; vT=y; vN=normalize(N*1.2+up*.6+sd*aG.x*.5+dir*.25); vec3 c=vegCol(M.y,n1+(textureLod(uDet,vec3(um/4.,1.),0.).w-.5)*.7,n2); c*=.86; c=mix(c,cG2*1.1,r2.y*.3*y); vCol=c*mix(.36,1.3,y)*(.78+.44*r.y); vec3 fc=mix(cL1,uCol[13],step(.5,fract(r.y*9.7))); vCol=mix(vCol,fc*1.25,flw*step(.9,y)); if(flw>.5){ q-=sd*aG.x*wdt*.55; if(y>.9&&y<.99) q+=sd*aG.x*(.021+.012*r2.y)*(1.+d*.045); } vRel=q; gl_Position=uVP*vec4(q,1); }`;
export const GRASS_FS = HEAD + `in vec3 vRel,vN; in vec3 vCol; in float vT; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uGlowG; uniform vec3 uGlowC; void main(){ float e=uGlowG*smoothstep(.72,1.,vT); o0=vec4(sqrt(sat(mix(vCol,uGlowC,e))),.62); o1=vec4(normalize(vN)*.5+.5,.6667); o2=vec4(e*.35,0,mix(.45,1.,vT),uId); }`;
export const DEPTH_FS = HEAD + 'void main(){}';
export const PROP_DEPTH_FS = HEAD + 'in vec3 vCard; uniform vec4 uLeafK; uniform sampler2DArray uLeaf; void main(){ if(vCard.z>.003&&vCard.z<.013&&texture(uLeaf,vec3(vCard.xy,uLeafK.x)).a<.4) discard; }';

/* ---------- lighting ---------- */
export const SSAO = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uDepth,uG1; uniform mat3 uView; uniform float uFoc;
float Z(vec2 u){ float d=textureLod(uDepth,u,0.).r; return d>0.?uNear/d:1e9; } vec3 pos(vec2 u,float z){ vec2 n=u*2.-1.-uJit; return (uCZ+n.x*uCX+n.y*uCY)*z; }
void main(){ float z=Z(vUV); if(z>6000.){ o=vec4(1); return; } vec3 P=pos(vUV,z),N=normalize(textureLod(uG1,vUV,0.).xyz*2.-1.); float R=clamp(z*.05,.35,60.),j=ign(gl_FragCoord.xy)*6.283,s=0.; float pr=min(R/z*uFoc,.16); for(int i=0;i<10;i++){ float a=j+float(i)*2.4,r=(float(i)+.6)/10.; r=mix(r,r*r,.5); vec2 u=vUV+vec2(cos(a),sin(a)*uRes.x/uRes.y)*r*pr; float zz=Z(u); vec3 q=pos(u,zz)-P; float l=length(q); s+=max(0.,dot(q,N)/max(l,1e-3)-.12)*smoothstep(R*1.6,R*.3,l); } o=vec4(sat(1.-s*.2),0,0,1); }`;

export const SHADOWFN = `
uniform sampler2DArrayShadow uShadow; uniform mat4 uSM[4]; uniform vec4 uSR; uniform float uSOn;
float shTap(int i,vec3 q){ return texture(uShadow,vec4(q.xy,float(i),q.z)); }
int casc(vec3 rel,out vec3 q){ for(int i=0;i<4;i++){ q=(uSM[i]*vec4(rel,1)).xyz; if(all(greaterThan(q,vec3(.012)))&&all(lessThan(q,vec3(.988,.988,.999)))) return i; } return -1; }
float shadow(vec3 rel,vec3 N,float j){ if(uSOn<.5) return 1.; vec3 q; int i=casc(rel,q); if(i<0) return 1.; float tx=uSR[i]; q=(uSM[i]*vec4(rel+N*tx*(1.6+1.5*(1.-sat(dot(N,uSun)))),1)).xyz; float s=0.; float r=(i==0?2.6:i==1?1.7:1.3)/SMS; for(int k=0;k<8;k++){ float a=j*6.283+float(k)*2.4,l=sqrt((float(k)+.5)/8.)*r; s+=shTap(i,vec3(q.xy+vec2(cos(a),sin(a))*l,q.z-.00012)); } return s/8.; }
`;
export const LIGHT = (SMS) => HEAD + `#define SMS ${SMS}.\n` + ATMO + CLOUDFN + SHADOWFN + `
in vec2 vUV; out vec4 o; uniform sampler2D uG0,uG1,uG2,uDepth,uAO; uniform samplerCube uSky; uniform int uI; uniform vec4 uL[16]; uniform int uNL; uniform vec4 uShine; uniform vec3 uShineC; uniform float uStar,uNight; uniform vec4 uPulse,uRingN,uRingR; uniform vec3 uRingP,uPulseC; uniform mat3 uSkyRot; uniform vec4 uCaus; uniform sampler2DArray uDet; uniform float uFarK,uShSel;
` + SKINLIGHT + `
float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
vec3 env(Pl p,vec3 d,vec3 up,float h,float ms,float ro){ vec3 st=textureLod(uSky,uSkyRot*d,ro*6.).rgb*uStar; if(p.on<.5||h>p.H) return st; float y=dot(d,up); vec3 E=skyE(p,h,ms)*uSunCol/PI; vec3 sk=E*mix(1.35,.75,sat(y)); float cs=dot(d,uSun); sk+=uSunCol*sunT(p,h,ms)*pow(sat(cs),mix(90.,6.,ro))*.05; vec3 gr=E*.3+uSunCol*sunT(p,h,ms)*sat(ms)*.05; return mix(gr,sk,smoothstep(-.15,.12,y))+st*.2; }
void main(){ float z=textureLod(uDepth,vUV,0.).r; vec2 nd=vUV*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; 
 if(z<=0.){ vec3 d=normalize(rv); vec3 s=textureLod(uSky,uSkyRot*d,0.).rgb*uStar; float cs=dot(d,uSun),a=acos(min(cs,1.)); float disc=smoothstep(.0112,.0098,a); s+=uSunCol*(disc*(1.-.55*pow(sat(a/.0112),3.))*62.+.55*exp(-a*85.)+.02*exp(-a*17.)); o=vec4(s,1); return; }
 vec3 rel=rv*(uNear/z); vec4 g0=textureLod(uG0,vUV,0.),g1=textureLod(uG1,vUV,0.),g2=textureLod(uG2,vUV,0.); vec3 al=g0.rgb*g0.rgb,N=normalize(g1.xyz*2.-1.),V=-normalize(rel); float ro=max(g0.a,.06),me=g2.g,fl=g1.a,th=0.; if(fl>.9){ th=me; me=0.; } int id=int(g2.a*255.+.5); if(id>=200) id-=200; else if(id>=100) id-=100; Pl p=getP(id<MAXP?id:0); bool near=id==uI;
 vec3 q=rel-p.c; float r=length(q); vec3 up=q/r; float h=max(r-p.R,0.),ms=dot(up,uSun); float NL=dot(N,uSun),dist=length(rel); 
 vec3 Ts=p.on>.5?sunT(p,h,ms):vec3(horizon(p,h,ms)); float shd=near?shadow(rel,N,ign(gl_FragCoord.xy)):1.,sh=uShSel<.5?shd:1.; float cl=near&&p.on>.5?cloudShadow(p,rel,h):1.; 
 if(uRingR.w>.5&&id==int(uRingP.x+.5)){ float dn=dot(uSun,uRingN.xyz); float t=-dot(q,uRingN.xyz)/dn; if(t>0.){ float rr=length(q+uSun*t); float u=(rr-uRingR.x)/(uRingR.y-uRingR.x); if(u>0.&&u<1.) sh*=1.-.86*smoothstep(0.,.1,u)*smoothstep(1.,.9,u)*sat(.5+1.15*(textureLod(uN3,vec3(u*1.3,uRingP.y,.3),0.).b-.5)+.8*(textureLod(uN3,vec3(u*4.1,uRingP.y,.6),0.).b-.5)+.5*(textureLod(uN3,vec3(u*17.,uRingP.y,.1),1.).b-.5)); } }
 vec3 S=uSunCol*Ts*sh*cl; vec3 H=normalize(uSun+V); float nh=sat(dot(N,H)),nv=max(dot(N,V),.04),vh=sat(dot(V,H)); vec3 F0=mix(vec3(.04),al,me); vec3 F=F0+(1.-F0)*pow(1.-vh,5.); float k=(ro+1.)*(ro+1.)/8.; float nl=sat(NL); float G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); vec3 sp=min(ggx(nh,ro*ro)*G*F,vec3(30.));
 vec3 df=al*(1.-me)/PI; vec3 L=S*(nl*(df+sp)); if(fl>.2&&fl<.5){ float w=sat((NL+.22)/1.22),tr=pow(sat(dot(-V,uSun)),5.); L=S*(df*mix(nl,w,.7)*1.06+nl*sp*.4+al*vec3(1.05,1.08,.8)*tr*.2); } if(fl>.5&&fl<.9){ float w=sat((NL+.35)/1.35); L=S*(df*w*.85+nl*sp*.35); float tr=pow(sat(dot(-V,uSun)),5.); L+=S*al*mix(vec3(1),vec3(1.1,1.15,.55),.5)*(tr*.55+.09*sat(-NL+.3)); } if(fl>.9) L=skinLit(al,N,V,uSun,S,th,ro)+S*nl*sp;
 float ao=textureLod(uAO,vUV,0.).r*g2.b; if(near&&uSOn<.5) ao=g2.b;
 vec3 E=p.on>.5?skyE(p,h,ms)*uSunCol:vec3(0); float nu=dot(N,up); vec3 am=E*(.5+.5*nu)+E*.12; vec3 gb=(uSunCol*Ts*max(ms,0.)*cl+E)*vec3(.21,.2,.17); am+=gb*(.5-.5*nu)*.8; am+=vec3(.0011,.0014,.0022)*uNight; float gs=dot(N,uShine.xyz),gl=(sat(gs)*(uShSel>.5?mix(.12,1.,shd):1.)*.85+.15*sat(gs*.5+.5))*uShine.w*(near?1.:0.); am+=mix(uShineC,dot(uShineC,vec3(.3333))*vec3(.8,.95,1.1),.35*uNight)*gl*(1.+.25*uNight);
 // Night fill: the galaxy overhead, and moonlight spread by this world's own air, so shadows stay readable and coloured.
 if(uNight>0.&&near){ vec3 ga=textureLod(uSky,uSkyRot*normalize(N+up*.6),8.).rgb*min(uStar,1.),ac=p.on>.5?p.bR/max(max(p.bR.r,p.bR.g),p.bR.b):vec3(.3); am+=uNight*(ga*5.+(dot(uShineC,vec3(.3333))*uShine.w+.3)*mix(ac,vec3(.62),.4)*.2*(.62+.38*nu)+p.glow*p.gH*60.); } if(fl>.2&&fl<.9) am*=1.1; if(fl>.9) am*=1.+th*.6; L+=al*(1.-me)/PI*am*ao;
 vec3 R=reflect(-V,N); vec3 ev=env(p,R,up,h,ms,ro)*(near&&dot(R,uSun)>.3?mix(1.,sh,.4):1.); float fr=pow(1.-nv,5.); vec3 Fe=F0+(max(vec3(1.-ro),F0)-F0)*fr; L+=ev*Fe*ao*mix(1.,.25,smoothstep(.5,.95,ro))*(fl>.2&&fl<.9?.22:1.);
 for(int i=0;i<uNL;i++){ vec4 a=uL[i*2],c=uL[i*2+1]; vec3 d=a.xyz-rel; float l2=dot(d,d),l=sqrt(l2); if(l>a.w) continue; d/=l; float at=sat(1.-pow(l/a.w,4.)); at=at*at/(l2+1.); vec3 hh=normalize(d+V); float nn=sat(dot(N,d)); if(fl>.5&&fl<.9) nn=nn*.7+.3; if(fl>.9) nn=mix(sat(dot(N,d)*.8+.2),.6,th); L+=c.rgb*at*nn*(df+min(ggx(sat(dot(N,hh)),ro*ro)*.25*F0,vec3(4.))); }
 float em=g2.r; L+=al*em*em*mix(16.,5.5,uNight);
 if(uCaus.w>.5&&near&&h<1.&&r<p.R){ float dp=p.R-r; vec3 c=(q+uCaus.xyz)/9.; float a=textureLod(uN3,c+uTime*.021,0.).g,b=textureLod(uN3,c*1.3-uTime*.017,0.).g; L+=al*S*pow(sat(1.-abs(a-b)*5.),4.)*.45*exp(-dp*.12)*nl*smoothstep(.12,.55,dp); }
 if(uPulse.w>0.&&near){ float d=length(rel-uPulse.xyz),w=max(uPulse.w*.03,1.5); float b=smoothstep(w,0.,abs(d-uPulse.w))+.25*smoothstep(uPulse.w*.3,0.,uPulse.w-d)*step(d,uPulse.w); L+=uPulseC*b*(.25+al*2.); }
 if(!near) L*=uFarK; if(any(isnan(L))||any(isinf(L))) L=vec3(0); o=vec4(min(L,vec3(900.)),1); }`;

const ATMFN = NIGHTC + `vec3 atm(Pl p,vec3 rd,float mu,float tE,int N,float j,bool vol,out vec3 T){ T=vec3(1); float a,b; if(!shell(p,mu,p.H,a,b)) return vec3(0); b=min(b,tE); if(b<=a) return vec3(0); vec3 U=normalize(-p.c); float cs=dot(rd,uSun),s0=dot(U,uSun),pr=phR(cs),fk=1.+1.6*exp(-s0*s0*30.); bool in0=p.h0<p.H; HZ=smoothstep(.26,.03,s0)*mix(1.,.4,smoothstep(2500.,14000.,p.h0))*(in0?mix(1.,.22,smoothstep(.08,.6,mu)):1.); HZC=mix(vec3(.094,.024,.06),vec3(.1,.056,.016),pow(sat(cs*.5+.5),6.)); vec3 pm=phA(p,cs)*mix(vec3(1.),vec3(1.25,.9,.5),in0?smoothstep(.2,.02,s0)*smoothstep(.2,.95,cs)*smoothstep(1500.,9000.,p.h0):0.),L=vec3(0),G=vec3(0),M=vec3(0); bool lit2=uShine.w>0.&&s0<.05&&tE>1.; float c2=dot(rd,uShine.xyz),s2=dot(U,uShine.xyz),p2=phR(c2); vec3 m2=vec3(0); if(lit2) m2=phA(p,c2)*.65+.03; bool in_=p.h0<p.H; float gw=0.,D=b-a; float pw=in_?mix(1.,2.6,smoothstep(500.,60000.,D)):1.; float pt=a;
 for(int i=0;i<N;i++){ float s1=float(i+1)/float(N); float nt=a+D*pow(s1,pw); float t=mix(pt,nt,j),dt=nt-pt; pt=nt; float h=hAt(p,mu,t); vec3 sR,e,sM; float f2=fk,mn=1.; if(vol&&h<p.fogH*5.){ vec3 q=rd*t-p.c+uWind*.3; mn=.2+3.6*textureLod(uN3,q/3100.,0.).b*textureLod(uN3,q/730.,0.).g; f2*=mn; } mediaF(p,h,f2,sR,sM,e); float ms=(p.r0*s0+t*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms); if(vol){ vec3 rel=rd*t; if(p.cov>0.&&h<p.ct) Ts*=mix(1.,cloudShadow(p,rel,h),.85); if(uSOn>.5){ vec3 q; int c=casc(rel,q); if(c>=0) Ts*=shTap(c,q); } }
  vec3 st=exp(-e*dt); L+=T*((sR*pr+sM*pm)*Ts+(sR+sM)*msL(p,h,ms))*(1.-st)/max(e,vec3(1e-9)); G+=T*mn*exp(-max(h,0.)/p.gH)*(1.-st)/max(e,vec3(1e-9)); if(lit2) M+=T*(sR*(p2+.05)+sM*m2)*sunT(p,h,(p.r0*s2+t*c2)/(p.R+h))*(1.-st)/max(e,vec3(1e-9)); if(!in_){ float y=(h/p.H-.42)*8.; gw+=exp(-y*y)*dt*smoothstep(.04,-.22,ms)*smoothstep(1.6,.5,p.h0/p.R)*step(p.glow.r*p.gH,900.); } T*=st; } if(tE<1e11) L*=mix(1.,.62,smoothstep(.7,2.6,p.h0/p.H)); return L*uSunCol+G*p.glow+gw*vec3(.5,1.35,.8)*1.1e-7+M*NIGHTC*(.5*smoothstep(.05,-.18,s0))+(1.-T)*vec3(.0022,.004,.0082)*smoothstep(.05,-.18,s0); }
`;
// Air between the camera and everything else: scattering, shafts of light, aurora. Half resolution, depth-aware upsample later.
export const AIR = (SMS) => HEAD + `#define SMS ${SMS}.\n` + ATMO + CLOUDFN + SHADOWFN + `
in vec2 vUV; layout(location=0) out vec4 oL; layout(location=1) out vec4 oT; uniform sampler2D uDepth; uniform int uI,uAS; uniform float uVol,uAurora; uniform vec4 uSea;
` + ATMFN + `
void main(){ Pl p=getP(uI); ivec2 fp=ivec2(gl_FragCoord.xy)*2+ivec2(int(uFrame)&1,(int(uFrame)>>1)&1); fp=min(fp,textureSize(uDepth,0)-1); vec2 uv=(vec2(fp)+.5)/vec2(textureSize(uDepth,0)); vec2 nd=uv*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; float z=texelFetch(uDepth,fp,0).r,tE=z>0.?uNear/z*rl:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd),j=ign(gl_FragCoord.xy+31.);
 if(uSea.x>.5&&p.h0>0.){ float t=hitSea(p,mu,0.); if(t>0.) tE=min(tE,t); }
 // Open sky is smooth along each ray, so it needs little jitter there; less of it means no woven grain at dusk.
 vec3 T=vec3(1),L=vec3(0); if(p.on>.5) L=atm(p,rd,mu,tE,uAS,tE>1e11?mix(.5,j,.4):j,uVol>.5,T);
 // Aurora: curtains hanging along the folds of a slow field. Each step finds where the ray cuts a curtain and adds its light exactly, so thin sheets stay smooth.
 if(tE>1e11&&uAurora>0.){ vec3 au=vec3(0); float n=sat(1.-max(dot(U,uSun)+.12,0.)*6.); if(n>0.&&mu>.03){ float v0=0.,f0=0.; vec3 q0=vec3(0);
  for(int i=0;i<23;i++){ float f1=max(float(i)+j-.5,0.)/22.; f1*=f1*.6+.4; float a,b; shell(p,mu,mix(.4,1.35,f1)*p.H,a,b); vec3 q1=normalize(rd*b-p.c); vec3 u=q1*vec3(1.5,1.1,3.1); float w=textureLod(uN3,u*.9+uTime*.0004,0.).b; float v1=textureLod(uN3,u+w*.35+vec3(0,uTime*.0007,0),1.).b-.5;
   if(i>0){ float dv=v1-v0,g=abs(dv)>1e-4?sat(-v0/dv):.5; const float sg=.016; vec2 e=vec2(v0,v1)/sg; e/=sqrt(.785+e*e); float I=abs(dv)>1e-4?(e.y-e.x)/dv*sg*.886:exp(-v0*v0/(sg*sg)); I*=(f1-f0); vec3 qc=mix(q0,q1,g); float ry=textureLod(uN3,qc*31.+w*.6+uTime*.0011,0.).b,r2=textureLod(uN3,qc*103.-uTime*.002,0.).b,fo=smoothstep(.36,.66,textureLod(uN3,qc*5.3+uTime*.0013,0.).b); float f=mix(f0,f1,g)-.16*(1.-ry)+.03; float ed=smoothstep(0.,.03,f)*exp(-max(f,0.)*mix(5.5,2.4,ry)); vec3 k=mix(vec3(.06,1.,.42),vec3(.2,.55,1.),smoothstep(.1,.4,f)); k=mix(k,vec3(.72,.16,1.),smoothstep(.3,.75,f)); k+=vec3(1.,.12,.42)*exp(-max(f,0.)*34.)*.8; au+=k*ed*(I*(.25+1.5*smoothstep(.34,.7,ry)*(.55+.9*r2))*(.2+fo)+.02*exp(-v1*v1*90.)*(f1-f0)*10.*.1); }
   v0=v1; f0=f1; q0=q1; }
  L+=au*uAurora*n*3.4*smoothstep(.02,.16,mu); } }
 // Ice worlds by day: crystals in the air bend the light into a ring round the sun, with a bright false sun on either side.
 if(tE>1e11&&uAurora>.9){ float s0=dot(U,uSun),dl=smoothstep(-.02,.1,s0); if(dl>0.&&p.h0<p.ct){ float a=acos(clamp(dot(rd,uSun),-1.,1.))*57.29578; vec3 e=(vec3(a)-vec3(21.9,22.35,22.9))/vec3(.9,.8,.75); vec3 h=smoothstep(vec3(-1.),vec3(.35),e)*exp(-max(e,0.)*vec3(.62,.5,.4)); vec3 sh=normalize(uSun-U*s0+1e-4),rh=normalize(rd-U*mu+1e-4); float el=asin(clamp(mu,-1.,1.))*57.29578,es=asin(clamp(s0,-1.,1.))*57.29578,az=acos(clamp(dot(rh,sh),-1.,1.))*57.29578; vec3 x=(vec3(az)-vec3(22.2,22.9,23.8)/max(sqrt(1.-s0*s0),.35))/vec3(1.); vec3 dg=smoothstep(vec3(-1.5),vec3(.2),x)*exp(-max(x,0.)*vec3(.55,.42,.24))*exp(-(el-es)*(el-es)/2.6); float pc=.05*exp(-(el-es)*(el-es)/.5)*smoothstep(4.,14.,az),pl=.16*exp(-az*az*1.3*(1.-s0*s0))*exp(-abs(el-es)*.13); float ic=.45+.9*textureLod(uN3,rd*.23+uTime*.0006,0.).b; L+=uSunCol*sunT(p,max(p.h0,0.),s0)*(h*.022+dg*.075+pc*.1+pl*.02)*ic*dl; } }
 if(any(isnan(L))||any(isinf(L))){ L=vec3(0); T=vec3(1); } oL=vec4(L,1); oT=vec4(T,log2(clamp(tE,.01,1e9))); }`;

/* ---------- water, aerial perspective, cloud composite ---------- */
// Fixed set of sea waves, worked out here so the shader only sees numbers: swell to chop, all sharing one wind.
const WAVES = Array.from({ length: 16 }, (_, i) => { const f = x => x - Math.floor(x), h = [1.7, 5.3, 9.1].map(k => f(Math.sin((i + 1) * 12.9898 * k + k * 78.233) * 43758.5453) * 2 - 1), W = [0.62, 0.28, -0.733].map((v, j) => v * (i % 4 === 3 ? -0.35 : 1.25) + h[j]), n = 13 * 1.43 ** i / Math.hypot(...W), k = W.map(v => (Math.floor(v * n + 0.5) || 1) * 2 * Math.PI / 1024), l = Math.hypot(...k); return { k, l, s: i < 7 ? 0.034 + 0.0045 * i : i < 11 ? 0.082 : 0.115, w: Math.sqrt(9.8 * l) * (0.8 + 0.2 * h[0]), p: i * 1.7 }; });
const F5 = v => { const t = v.toPrecision(6); return /[.e]/.test(t) ? t : t + '.'; };
const waveCode = (n, full) => WAVES.slice(0, n).map((w, i) => `x=dot(${i > 7 ? 'pq' : 'pw'},vec3(${w.k.map(F5)}))+uTime*${F5(w.w)}+${F5(w.p)}; e=exp(sin(x)-1.); ft=t*${F5(0.0042 * w.l)}; at=1./(1.+ft*ft); ${full ? `g.xyz+=vec3(${w.k.map(v => F5(v / w.l * w.s * 2.4))})*(e*cos(x)*at); vr+=${F5(w.s * w.s)}*(1.-at); ` : ''}g.w+=(e-.466)*${F5(2.4 * w.s / w.l)}*at;`).join('\n ');
// Two versions: dry pixels (air and clouds only), then a second draw that redoes just the pixels covered by a sea.
export const COMPOSITE = (SMS, WATER) => HEAD + `#define SMS ${SMS}.\n` + ATMO + CLOUDFN + SHADOWFN + `
in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 oZ; uniform sampler2D uLit,uDepth,uCloudT,uCloudD; uniform sampler2DArray uDet; uniform samplerCube uSky; uniform mat3 uSkyRot; uniform int uI; uniform vec4 uSea; uniform vec3 uSeaC0,uSeaC1,uSeaOff; uniform float uSSR,uStar,uCO; uniform vec2 uCR,uAR; uniform sampler2D uAirL,uAirT; uniform vec4 uPulse; uniform vec3 uPulseC; uniform vec4 uL[16]; uniform int uNL; uniform float uNight;
${WATER?`${ATMFN}// The same moonlight and starlight that falls on the ground, so foam and snow match the beach at night.
vec3 nightE(Pl p,vec3 up){ float m=dot(uShineC,vec3(.3333)),g=dot(up,uShine.xyz); vec3 ac=p.on>.5?p.bR/max(max(p.bR.r,p.bR.g),p.bR.b):vec3(.3); return mix(uShineC,m*vec3(.8,.95,1.1),.35*uNight)*uShine.w*(sat(g)*.85+.15*sat(g*.5+.5))*(1.+.25*uNight)+uNight*(textureLod(uSky,uSkyRot*up,8.).rgb*min(uStar,1.)*5.+(m*uShine.w+.3)*mix(ac,vec3(.62),.4)*.2+p.glow*p.gH*60.); }
// What a mirror ray sees: the air, the sky picture behind it and the clouds, from the screen where it can, else from the weather map.
vec3 skyRefl(Pl p,vec3 up,vec3 d,float hW,float ms){ p.c=-up*(p.R+hW); p.h0=hW; p.r0=p.R+hW; vec3 T; float mu=max(dot(up,d),.012); vec3 c=vec3(0); if(p.on>.5){ c=atm(p,d,mu,1e9,6,.5,false,T); } else T=vec3(1); vec3 st=textureLod(uSky,uSkyRot*d,1.).rgb*uStar; vec4 q=uVP*vec4(d,0),cl=vec4(0,0,0,1); float w=0.; vec2 u=vec2(.5);
 if(q.w>0.){ u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.12,.05),u)*smoothstep(vec2(1),vec2(.88,.9),u); w=e.x*e.y; if(w>0.){ float z=textureLod(uDepth,u,0.).r; if(z<=0.||uNear/z>4e5) st=mix(st,min(textureLod(uLit,u,0.).rgb,vec3(40.)),w); } }
 c+=st*T; if(p.cov>0.&&uCO>.5){ if(w<1.){ float t=hitSea(p,mu,p.cb+900.); vec3 v=d*t-p.c; vec3 cv=cloudCov(v); float a=smoothstep(.12,.7,cv.r)*.9*exp(-t*1.1e-5),k=dot(normalize(v),uSun); cl=vec4((uSunCol*(sunT(p,2600.,k)*(.05+.16*pow(sat(dot(d,uSun)),6.))+skyE(p,2600.,k)*.17)+(NIGHTC*.02+vec3(.006,.0095,.0175))*smoothstep(0.,-.2,ms))*p.cc*a,1.-a); } if(w>0.) cl=mix(cl,textureLod(uCloudT,u,0.),w); c=c*cl.a+cl.rgb; } return c; }
// Slope in xyz and height in w; waves too small to resolve go into vr as roughness.
vec4 waves(vec3 pw,float t,out float vr){ vec4 g=vec4(0); if(t>90.) pw+=(textureLod(uN3,pw/341.33333,0.).bga-.5)*70.*smoothstep(90.,700.,t); vec3 pq=pw+(textureLod(uN3,pw/51.2,0.).bga-.5)*4.; float x,e,ft,at; vr=0.; ${waveCode(16,true)} g.xyzw*=uSea.y; vr*=uSea.y*uSea.y; return g; }
float waveH(vec3 pw,float t){ vec4 g=vec4(0); float x,e,ft,at; ${waveCode(6,false)} return g.w*uSea.y; }
vec3 waveN(vec3 pw,vec3 up,float t,float am,out float rough,out float hh){ float vr=0.; vec4 g=waves(pw,t,vr); g*=am*mix(1.,.35+1.3*smoothstep(.36,.64,textureLod(uN3,pw/2048.,0.).b),smoothstep(60.,500.,t)); hh=g.w; float gu=smoothstep(.36,.66,textureLod(uN3,pw/512.+uTime*vec3(.002,.0012,-.0016),0.).b),f0=1./(1.+t*.012),f2=1./(1.+t*.05);
 vec3 a=textureLod(uN3,pw/32.+uTime*vec3(.021,.009,-.024),0.).bga-.5,b=textureLod(uN3,pw/10.24-uTime*vec3(-.037,-.013,.045),0.).bga-.5; vec3 r=a*.15/(1.+t*.004)+b*.17*f0; if(t<60.) r+=(textureLod(uN3,pw/3.2+uTime*vec3(.09,.05,-.11),0.).bga-.5)*.24*f2; if(t<22.) r+=(textureLod(uN3,pw/1.28-uTime*vec3(.13,-.08,.15),0.).bga-.5)*.2*smoothstep(22.,5.,t); r*=uSea.y*mix(.6,1.5,gu)*(.4+.6*am); vec3 s=g.xyz+r; rough=sqrt(.0016+vr*.55*am+.017*uSea.y*mix(.25,1.3,gu)*(1.-f0)); s-=up*dot(s,up); return normalize(up-s); }
// Voronoi plates: x distance to the nearest seam, y a random number per plate, dr leans away from the plate's middle.
vec2 plates(vec3 p,float n,out vec3 dr){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; vec3 d1=vec3(0); for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),h=h33(mod(i+g,n)+7.1),q=g+.12+.76*h-f; float d=dot(q,q); if(d<a){ b=a; a=d; id=h.z; d1=q; } else b=min(b,d); } dr=-d1; return vec2(sqrt(b)-sqrt(a),id); }
// Foam: a net of bubble walls that opens into holes as the cover k falls.
vec2 lace(vec3 q,float t,float k){ vec3 w=(textureLod(uN3,q/25.6,0.).bga-.5)*1.4; float a=textureLod(uN3,(q+w)/7.0136986+uTime*vec3(.012,.02,-.01),0.).g,b=textureLod(uN3,(q+w)/2.3011236-uTime*vec3(.03,-.012,.02),0.).g,v=1.02-a*.62-b*.4; float n=exp(-t*.05); if(n>.03) v+=(.5-textureLod(uN3,q/.6400625,0.).g)*.5*n; float th=1.-k; return vec2(smoothstep(th-.05,th+.24,v)*smoothstep(0.,.08,k),smoothstep(.2,.75,v)); }
`:''}void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; float z=textureLod(uDepth,vUV,0.).r,tS=z>0.?uNear/z*rl:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd); vec3 col=textureLod(uLit,vUV,0.).rgb; float zz=z,j=ign(gl_FragCoord.xy+31.); float tEnd=tS;
${WATER?` bool under=uSea.x>.5&&p.h0<0.&&uSea.x<1.5;
 if(uSea.x>.5&&!under){ float t=hitSea(p,mu,0.); float am=1.; bool wet=uSea.x<1.5;
  // Close by, the surface really rises and falls, so waves hide what is behind them and wash up the beach.
  if(wet&&t>0.&&t<160.&&p.h0>.9&&t<tS+2./max(-mu,.05)){ am=mix(.16,1.,smoothstep(0.,2.6,(min(tS,t+60.)-t)*max(-mu,.05))); float k=am*smoothstep(160.,70.,t); for(int i=0;i<3;i++){ float e=min(waveH(rd*t+uSeaOff,t)*k+(1.-am)*.09*sin(uTime*.55+dot(rd*t+uSeaOff,vec3(.055,.043,.061))),p.h0-.5); float x=hitSea(p,mu,e); if(x>0.) t=x; } }
  if(!(t>0.&&t<tS)) discard; { vec3 hp=rd*t,up=normalize(hp-p.c); float ms=dot(up,uSun),ro,hh; vec3 pw=hp+uSeaOff; float dep=tS-t; float sh=shadow(hp,up,j)*cloudShadow(p,hp,0.); vec3 Ts=p.on>.5?sunT(p,0.,ms):vec3(horizon(p,0.,ms)); vec3 S=uSunCol*Ts*sh,E=p.on>.5?skyE(p,0.,ms)*uSunCol:vec3(0); vec3 NE=nightE(p,up),Dl=S*max(ms,0.)+E+NE;
   zz=uNear*rl/t; tEnd=t;
   if(uSea.x<1.5||uSea.x>2.5){ bool ice=uSea.x>2.5; float cosV=max(-dot(rd,up),.02),snow=0.,crack=0.,lee=1.,thin=0.,bub=0.; vec3 N;
    if(ice){ // Clear ice: cracks at three depths slide against each other as you walk, with drifted snow on top.
     vec3 n1=textureLod(uN3,pw/85.333333,0.).bga-.5,n2=textureLod(uN3,pw/12.190476,0.).bga-.5; float f0=1./(1.+t*.03); N=n1*.05+n2*.07*f0; N-=up*dot(N,up); N=normalize(up-N); vec3 rr=refract(rd,up,.763); rr/=max(-dot(rr,up),.3); float lw=.0028+t*.0007;
     // Straight fractures: a few great ones and many fine ones, each with a frosted halo where the ice has shattered.
     { vec3 e,wq=pw+n1*3.4+n2*.35; vec2 A=plates(wq/10.6666667,96.,e); float w=lw*(1.+1.6*A.y)*.26; crack+=smoothstep(w,0.,A.x)*1.1+.2*exp(-A.x*26.)*A.y; if(t<70.){ vec2 B=plates((wq+rr*.25)/2.9090909,352.,e); crack+=(smoothstep(lw*.7,0.,B.x)*.7+.12*exp(-B.x*16.))*step(.45,B.y)*smoothstep(70.,25.,t); } }
     for(int i=1;i<3;i++){ float f=float(i); vec3 q=pw+rr*f*f*.32+f*37.; float a=textureLod(uN3,q/60.235294,0.).b,b=textureLod(uN3,q/17.066667+a*.4,0.).b,w1=lw*(1.+f*.8); crack+=(smoothstep(w1,0.,abs(a-.5))*.9+smoothstep(w1*1.6,0.,abs(b-.5))*.5*f0)*(1.-.28*f); if(i<2&&t<60.) crack+=smoothstep(.8,.93,textureLod(uN3,q/3.4133333,0.).g)*.35*f0; }
     float a=textureLod(uN3,pw/341.33333,0.).b,b=textureLod(uN3,pw/1024.+.4,0.).b; crack+=smoothstep(.006+t*2e-5,0.,abs(a-.5))*1.3+smoothstep(.004+t*6e-6,0.,abs(b-.5))*1.5; vec3 n3=textureLod(uN3,pw/2.0078,0.).bga-.5; float dr=b*.5+a*.45+n1.x*.4+n2.y*.2+n3.x*.13*f0+.02+.5*exp(-dep*max(cosV,.08)*1.8);
     // Drifts have a body: a lit shoulder, a blue lee side, and they throw a small shadow onto the clear ice.
     if(t<160.){ vec3 sd=normalize(uSun-up*ms+1e-4)*(.35+t*.006),ps=pw+sd; float d2=dr+(textureLod(uN3,ps/12.190476,0.).g-.5-n2.y)*.2+(textureLod(uN3,ps/2.0078,0.).b-.5-n3.x)*.13*f0+(textureLod(uN3,ps/85.333333,0.).b-.5-n1.x)*.4,k=smoothstep(160.,50.,t),in1=smoothstep(.58,.61,dr); lee=mix(1.-.55*smoothstep(.57,.62,d2)*(1.-in1),clamp(1.+(dr-d2)*9.,.5,1.25),in1); lee=mix(1.,lee,k); }
     // Trapped breath: flat white bubbles stacked in columns under the surface, and thin places that glow turquoise.
     thin=smoothstep(.02,.24,n1.z+n2.x*.5); if(t<45.){ for(int i=0;i<3;i++){ vec3 bq=(pw+rr*(.1+.16*float(i)))*3.5,bk=floor(bq),bh=h33(mod(bk,3584.)+float(i)*0.); float br=length(bq-bk-.3-.4*bh)/(.08+.24*bh.y); bub+=smoothstep(1.,.72,br)*(.45+.55*smoothstep(.3,.95,br))*step(.62-.35*thin,bh.z)*(1.-.24*float(i)); } bub*=smoothstep(45.,14.,t)*smoothstep(-.12,.1,n1.y+n2.z*.5); }
     snow=smoothstep(.585,.61+t*.0006,dr)*.93+.07*smoothstep(.5,.6,dr); crack=sat(crack); ro=mix(.1+.12*sat(n1.y+.5),.6,snow); hh=0.; vec3 w3=n2*.5+n3*.28*f0+n1*.35; N=normalize(N+(w3-up*dot(w3,up))*snow*.9); }
    else N=waveN(pw,up,t,am,ro,hh);
    float vd=dep*max(cosV,.05); vec2 off=(vec2(dot(N-up,normalize(uCX)),dot(N-up,normalize(uCY)))*.11)*sat(vd*.35)/(1.+t*.012); vec2 uu=vUV+off; float z2=textureLod(uDepth,uu,0.).r,t2=z2>0.?uNear/z2*rl:1e12; if(t2<t){ uu=vUV; t2=tS; } vec3 bed=textureLod(uLit,uu,0.).rgb; dep=max(t2-t,0.);
    vec3 ab=(1.-uSeaC1*.92)*vec3(.42,.3,.27)*uSea.z; float wd=mix(min(dep*1.1,400.),400.,.92*smoothstep(1.2e5,1.4e6,t)); vec3 A=exp(-ab*wd*1.5); vec3 sc=mix(uSeaC1,uSeaC0,1.-exp(-wd*.05)); vec3 body=sc*(S*max(ms,0.)*.24+E*.32+NE*(.6+2.2*uNight*smoothstep(3.,40.,wd)))/PI*2.2*mix(1.,.42,smoothstep(25.,220.,wd)); if(ice){ A*=.5*(1.-crack*.7); body=mix(body*1.15+uSeaC1*Dl/PI*.3*thin,vec3(.72,.88,.97)*Dl/PI*.8,sat(.08+crack*.6+bub*.5))*mix(.6,1.,lee); A*=1.-.8*sat(bub); }
    // Light glowing through the thin crests when you look towards the sun.
    float back=pow(sat(dot(rd,uSun)*.5+.5),4.)*sat(1.-dot(N,up)*.98)*9.; if(!ice) back+=pow(sat(dot(rd,uSun)*.5+.55),3.)*smoothstep(-.02,.5,hh)*1.6; back*=mix(1.,.12,smoothstep(60.,700.,t)); body+=uSeaC1*S*back*.055; vec3 c=mix(body,bed,A); if(ice) c=mix(c,vec3(.88,.94,1.)*(S*sat(dot(N,uSun)*1.15)*lee*vec3(.93,.98,1.06)+E*1.45*(.6+.4*lee)+NE)/PI,snow*.96);
    float fo=0.,dv=min(vd,dep*.4); if(!ice&&t<4000.&&(dv<2.6||hh>.1)){ float n0=textureLod(uN3,pw/51.2,0.).b; float x=fract(dv*.62+uTime*.075+n0*1.9),fr=smoothstep(0.,.045,x)*smoothstep(.2,.045,x),tr=smoothstep(.03,.1,x)*smoothstep(1.,.1,x),am2=smoothstep(2.1,.3,dv); float k=max(am2*max(fr*.68,tr*.54),smoothstep(.16,.03,dv+.1*(n0-.5))*.58); k=max(k,smoothstep(.4,1.,uSea.y)*smoothstep(.22,.55,hh+.9*(n0-.5))*.58*exp(-t*.006)); vec2 la=lace(pw,t,k); fo=la.x*smoothstep(0.,.05,dv)*(1.-.75*smoothstep(400.,4000.,t)); c=mix(c,mix(uSeaC1*.35+.3,vec3(.95,.98,1.),la.y)*Dl/PI*1.06,fo*.93); c+=p.glow*2200.*(fo*2.2+.25*smoothstep(1.6,.1,dv))*smoothstep(.1,-.15,ms); ro=mix(ro,.5,fo); }
    // Beyond arm's reach a pixel holds many small slopes, so the mirror fades in and out softly instead of in patches.
    float nv=dot(-rd,N); nv=.5*(nv+sqrt(nv*nv+.0012+1.6*ro*ro)); float F=(.02+.98*pow(1.-nv,5.)*(1.-ro*.9))*(1.-.85*fo)*(1.-.8*snow); if(!ice) F*=smoothstep(0.,.07,dv); vec3 R=normalize(reflect(rd,N)+(h33(vec3(gl_FragCoord.xy,mod(uFrame,64.)))-.5)*ro*mix(.7,.4,nv)); float ru=dot(R,up); if(ru<.02) R=normalize(R+up*(.02-ru)); vec3 rf=skyRefl(p,up,R,2.,ms);
    if(uSSR>.5&&t<9000.){ vec3 q=hp+up*.05*0.; float st=max(t*.02,.4),pz=0.; vec3 sR=R; q+=R*st*j; bool hit=false; vec2 hu; for(int i=0;i<22;i++){ q+=sR*st; st*=1.24; vec4 c4=uVP*vec4(q,1); if(c4.w<=0.) break; vec2 u=c4.xy/c4.w*.5+.5; if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))) break; float zd=textureLod(uDepth,u,0.).r; if(zd<=0.) continue; float lz=uNear/zd,qz=c4.w; if(qz>lz&&qz-lz<st*2.6+lz*.02){ hit=true; hu=u; break; } } if(hit){ vec2 e=smoothstep(vec2(0),vec2(.09),hu)*smoothstep(vec2(1),vec2(.91),hu); vec3 rc=textureLod(uLit,hu,0.).rgb; vec3 rq=q; float rh=length(rq-hp); vec3 fz=exp(-p.bR*rh)*exp(-p.fog*rh*.6); rf=mix(rf,rc*fz+rf*(1.-fz),e.x*e.y); } }
    c=mix(c,rf,F); vec3 H=normalize(uSun-rd); float nh=sat(dot(N,H)),a=max(ro,.045); a*=a; float d=nh*nh*(a*a-1.)+1.; float nl=sat(dot(N,uSun)); vec3 sp=S*nl*min(a*a/(PI*d*d),900.)*(.02+.98*pow(1.-sat(dot(-rd,H)),5.))*.25/max(max(nl,nv),.08); c+=min(sp,vec3(220.))*(1.-.9*fo);
    if(uNight>0.&&uShine.w>0.){ vec3 H2=normalize(uShine.xyz-rd); float h2=sat(dot(N,H2)),a2=.0105+ro*ro*.3,d2=h2*h2*(a2-1.)+1.; c+=mix(NIGHTC,uShineC,.35)*smoothstep(.55,1.,uNight)*smoothstep(0.,.12,dot(up,uShine.xyz))*a2/(PI*d2*d2)*(.02+.98*pow(1.-sat(dot(-rd,H2)),5.))*(1.-.9*fo)*(1.-snow)*1.1; }
    // Starlight breaks into glints that wake and fade on the ripples.
    if(!ice&&uNight>.3&&t<1400.){ float gz=exp2(floor(log2(max(t,2.)/2.))); vec3 g0=pw*8./gz+uTime*vec3(.11,.07,-.09)/sqrt(gz),gq=floor(g0),gs=h33(mod(gq,512.)+3.); c+=mix(vec3(.55,.8,1.3),vec3(1.3,.95,.6),gs.y*gs.y)*step(.9,gs.x)*smoothstep(.3,.04,length(g0-gq-.5))*pow(.5+.5*sin(uTime*(.8+2.2*gs.y)+gs.z*50.),5.)*.5*uNight*min(uStar,1.)*smoothstep(1400.,500.,t)*smoothstep(.2,1.5,dv); }
    if(ice&&t<40.){ float gz=exp2(floor(log2(max(t,1.)/3.))); vec3 g0=pw*48./gz,gq=floor(g0); vec3 gs=h33(mod(gq,1024.)); c+=S*step(.985,gs.x)*smoothstep(.3,.05,length(g0-gq-.5))*pow(sat(dot(normalize(gs.yzx*2.-1.+up*1.4),H)),40.)*.6*(.25+snow)*smoothstep(40.,12.,t); }
    for(int i=0;i<uNL;i++){ vec4 q=uL[i*2]; vec3 dl=q.xyz-hp; float l=length(dl); if(l<q.w){ vec3 h2=normalize(dl/l-rd); c+=uL[i*2+1].rgb*pow(sat(dot(N,h2)),260.)*6./(l*.6+8.)*sat(1.-l/q.w); } } col=c; }
   else { // Lava: plates of dark crust drifting on the melt. Cracks and rivers between them show how hot it is below.
    float tm=uTime; vec3 w0=textureLod(uN3,pw/204.8+tm*vec3(.0009,.0006,.0007),0.).bga-.5,w1=textureLod(uN3,pw/25.6,0.).bga-.5; vec3 q=pw+w0*22.; float riv=textureLod(uN3,q/512.-tm*.0008,0.).b+.35*(textureLod(uN3,q/146.285714,0.).b-.5); float l=clamp(log2(max(t,1.)/45.)*.5,0.,2.99),L=floor(l),fr=smoothstep(.25,1.,l-L),sz=4.*exp2(2.*L); vec3 e1,e2; vec2 A=plates((pw+w1*1.6*sz*.25+w0*8.)/sz,1024./sz,e1),B=plates((pw+w1*1.4*sz+w0*20.)/(sz*4.),256./sz,e2);
    float dv=dep*max(-dot(rd,up),.05),far=smoothstep(6000.,40000.,t); float w=mix(.018,.62,smoothstep(.47,.68,riv+.22*exp(-dv*.45))); float big=smoothstep(w*1.25+.02,w*.3,B.x),sm=smoothstep(w*.9+.015,w*.15,A.x)*(1.-fr); float mot=smoothstep(.5,.66,riv+.25*(textureLod(uN3,q/60.235294,0.).g-.5)); float heat=max(big,sm*mix(.42,.95,smoothstep(.1,.5,w))); heat=mix(heat,mot*.7,far); heat*=.72+.55*textureLod(uN3,q/18.285714-tm*.004,0.).b; { float n5=textureLod(uN3,(q+w1*2.)/11.0107527-tm*.003,0.).g; heat*=smoothstep(.02,.34,dv+.5*(n5-.55)); heat=max(heat,.62*smoothstep(.055,.0,abs(dv+.5*(n5-.55)-.13))*smoothstep(.0,.05,dv)); } heat=sat(heat*(.9+.1*sin(tm*.6+riv*50.)));
    vec3 dr=e2*.55*smoothstep(.5,.0,B.x)+e1*.8*(1.-fr)*smoothstep(.45,.0,A.x)+w1*.45/(1.+t*.02)+(textureLod(uN3,pw/3.0117647,0.).bga-.5)*.55/(1.+t*.06); vec3 N=normalize(up+(dr-up*dot(dr,up))*(1.-heat)); float gl=exp(-B.x*9.)+.5*exp(-A.x*9.)*(1.-fr); vec3 al=vec3(.035,.03,.03)*(.55+.9*A.y); vec3 k=al*(S*sat(dot(N,uSun))+E+uShineC*.3+p.glow*p.gH*26.*(.6+.4*dot(N,up)))/PI+S*pow(sat(dot(N,normalize(uSun-rd))),22.)*.012*(1.-heat);
    k+=mix(vec3(.4,.02,.002),mix(uSeaC0,uSeaC1*vec3(1.,.95,.7),smoothstep(.55,1.,heat)),smoothstep(.05,.55,heat))*(heat*heat*6.+heat*.12)+uSeaC0*(.012+(.1+.55*w)*gl*(.35+.65*sat(dot(N,-normalize(e2-up*dot(e2,up)+1e-4))))*al*22.); col=k; } } }
 if(under){ // Below the surface: a bright window straight up, a mirror beyond it, shafts of light, and colour lost with distance.
  float d=min(tS,260.); vec3 up=U; float ms=dot(up,uSun); vec3 Sd=uSunCol*(p.on>.5?sunT(p,0.,ms):vec3(horizon(p,0.,ms)))*smoothstep(-.02,.2,ms),Li=Sd*max(ms,0.)+skyE(p,0.,ms)*uSunCol+NIGHTC*.5; vec3 ab=(1.-uSeaC1*.92)*.085+.012,glow=mix(uSeaC0*vec3(.7,.85,1.25),uSeaC1,smoothstep(-.75,.75,mu)*.8)*Li*.13; float t=mu>0.?hitSea(p,mu,0.):-1.; vec3 L2=normalize(refract(-uSun,up,.75)+1e-5),Ld=-L2;
  if(t>0.&&t<tS){ d=t; float ro,hh; vec3 n=waveN(rd*t+uSeaOff,up,t,1.,ro,hh); vec3 fr=(textureLod(uN3,(rd*t+uSeaOff)/3.2+uTime*vec3(.07,.05,-.08),0.).bga-.5)/(1.+t*.05); n=normalize(up+(n-up)*mix(.8,.2,smoothstep(.42,.84,mu))+(fr-up*dot(fr,up))*.09); vec3 rr=refract(rd,-n,1.333),rm=reflect(rd,-n); float ri=max(0.,.55+dot(n-up,normalize(uSun-up*ms*.98))*8.); vec3 tir=glow*mix(.32,1.,smoothstep(-.95,-.02,dot(rm,up)))+uSeaC1*Li*(.045*ri+.03*ri*ri*ri); if(dot(rr,rr)>.1){ rr=normalize(rr); float ed=dot(rr,n),kk=ed*ed,F=max(pow(1.-sat(ed),2.2),exp(-kk*5.)); Pl s=p; vec3 sk=skyRefl(s,up,normalize(rr+up*.02),2.,ms); vec3 r2=normalize(rr+(fr-up*dot(fr,up))*.75); sk*=1.2; sk+=Sd*(pow(sat(dot(rr,uSun)),2600.)*40.+pow(sat(dot(r2,uSun)),420.)*7.+pow(sat(dot(rr,uSun)),60.)*.35+pow(sat(dot(rr,uSun)),9.)*.06); sk*=1.+vec3(2.3,1.9,1.6)*exp(-pow(vec3((kk-.2)*7.,(kk-.23)*7.,(kk-.26)*7.),vec3(2.))); col=mix(sk,tir,sat(F*1.03-.03)); } else col=tir; }
  float cs=sat(dot(rd,Ld)); float mm=0.; for(int i=0;i<9;i++){ float s=(float(i)+j)/9.; s=s*s*min(d,60.); vec3 q=rd*s+uSeaOff; float dp=max(-p.h0-mu*s,0.); q+=Ld*(dp/max(dot(Ld,up),.2)); q-=up*dot(q,up); float a=textureLod(uN3,q/14.027397+uTime*.012,0.).b,b=textureLod(uN3,q/6.4-uTime*.017,0.).b; mm+=smoothstep(.1,.0,abs(a-.5))*smoothstep(.16,.02,abs(b-.5))*exp(-dp*.05)*exp(-s*.03)*(s+.8); }
  vec3 A=exp(-ab*d); vec3 fog=glow*exp(p.h0*.035)*mix(.55,1.5,smoothstep(-.7,.9,mu))*(1.+1.8*pow(cs,5.)); col=col*A+fog*(1.-A)+uSeaC1*Sd*mm*.0055*(.3+2.2*pow(cs,3.)); col+=p.glow*900.*(1.-A)*smoothstep(.1,-.15,ms);
  // Specks adrift in the water, lit as they turn.
  for(int i=0;i<3;i++){ float s=.7*exp2(float(i)*.95); if(s>d) break; vec3 q=(rd*s+uSeaOff)*(5.4/s)+uTime*vec3(.05,.03,-.04),k=floor(q),e=fract(q)-.5,h=h33(mod(k,1024.)+float(i)*7.); e-=(h-.5)*.55; e-=rd*dot(e,rd); col+=(glow*2.4+Sd*uSeaC1*.05)*step(.8,h.z)*smoothstep(.022+.03*h.x,.0,length(e))*(.4+.6*sin(uTime*(.6+h.y)+h.x*40.)); }
  zz=max(zz,uNear/260.); o=vec4(col,1); oZ=vec4(zz,0,0,1); return; }
`:''} // Now and then a grain of dust burns up high above the night: a pale green head with a tail that cools to amber.
 if(uNight>.4&&z<=0.&&tEnd>1e11&&p.on>.5&&p.h0<p.ct*3.) for(int i=0;i<2;i++){ float P=i==0?11.:29.,m=uTime/P+.37*float(i),k=floor(m),f=(m-k)*P*(i==0?1.1:.7); if(f<1.){ vec3 h=h33(vec3(k*3.1+1.,float(i)*5.3+2.,float(uI)*1.7+3.)),a=normalize(normalize(h*2.-1.+1e-3)+U*.9),w=normalize(cross(a,normalize(h.zxy*2.-1.+.1))),n=cross(a,w); float y=abs(dot(rd,n)),s=atan(dot(rd,w),dot(rd,a)),b=.03+(.2+.3*h.x)*f-s; if(b>-.004&&y<.02&&dot(rd,a)>0.){ float g=exp(-b*b*(b<0.?2e5:0.)),en=sin(f*3.1416); col+=(mix(vec3(1.,.42,.14),vec3(.72,1.,.8),exp(-max(b,0.)*30.))*exp(-max(b,0.)*13.)*exp(-y*y*mix(3.5e5,1.4e6,sat(b*7.)))*5.+vec3(.7,1.,.85)*exp(-(b*b+y*y)*9e4)*11.)*g*en*min(uStar,1.)*(.4+.8*h.y); } } }
 if(p.on>.5){ vec2 q=vUV*uAR-.5,f=fract(q); ivec2 b=ivec2(floor(q)); vec3 L=vec3(0),T=vec3(0); float W=0.,le=log2(clamp(tEnd,.01,1e9)),hv=smoothstep(.15,.7,p.h0/p.H); for(int i=0;i<4;i++){ ivec2 k=clamp(b+ivec2(i&1,i>>1),ivec2(0),ivec2(uAR)-1); vec2 w2=mix(1.-f,f,vec2(i&1,i>>1)); vec4 t=texelFetch(uAirT,k,0); float w=(w2.x*w2.y+.01)/(.03+abs(t.a-le)); L+=texelFetch(uAirL,k,0).rgb*w; T+=t.rgb*w; W+=w; } if(hv>0.&&z<=0.) col*=mix(1.,1./(1.+90.*lum(L/W)),hv*smoothstep(60.,20.,lum(col))); col=col*(T/W)+L/W; }
 if(uCO>.5&&p.cov>0.&&tEnd>max(p.cb-p.h0,p.h0-p.ct*1.23)*.95){ vec2 q=vUV*uCR-.5,f=fract(q); ivec2 b=ivec2(floor(q)); vec4 c=vec4(0); float W=0.; for(int i=0;i<4;i++){ ivec2 k=clamp(b+ivec2(i&1,i>>1),ivec2(0),ivec2(uCR)-1); vec2 w2=mix(1.-f,f,vec2(i&1,i>>1)); float dz=texelFetch(uCloudD,k,0).g; float w=w2.x*w2.y*(1./(.02+abs(log2(max(dz,1.)/max(min(tEnd,1e9),1.))))); c+=texelFetch(uCloudT,k,0)*w; W+=w; } c/=max(W,1e-6); col=col*c.a+c.rgb; }
 // Wet worlds: where a storm hangs opposite a low sun, its rain bends the light into a bow, with a fainter one outside it.
 if(uSea.x>.5&&uSea.x<1.5&&p.cov>0.&&p.h0>0.&&p.h0<p.cb){ float ca=-dot(rd,uSun),s0=dot(U,uSun); if(ca>.57&&ca<.785&&s0>.01&&tEnd>900.){ float te=min(tEnd,14000.); vec3 w=max(cloudCov(rd*te*.55-p.c),cloudCov(rd*te*1.3-p.c)); float rn=smoothstep(.3,.62,w.r)*smoothstep(.3,.62,w.g+.12)*(1.-exp(-(te-900.)/5200.)); if(rn>0.){ float a=acos(ca)*57.29578,h=max(p.h0+mu*te*.7,0.); vec3 x=(vec3(a)-vec3(42.1,41.3,40.4))/vec3(.62,.6,.66),y=(vec3(a)-vec3(50.6,51.5,52.7))/vec3(.95,.95,1.05); vec3 bw=exp(-x*x)+.3*exp(-y*y)+.085*smoothstep(41.,39.,a)*smoothstep(33.,39.,a)-.05*smoothstep(42.6,43.6,a)*smoothstep(50.,48.6,a); rn*=.55+.9*textureLod(uN3,vec3(rd*.8+uTime*.0007),0.).b; col+=(uSunCol*sunT(p,max(p.h0,0.),s0)*.03+col*.16)*bw*rn*smoothstep(.01,.06,s0)*smoothstep(p.cb*1.15,p.cb*.55,h); } } }
 if(any(isnan(col))||any(isinf(col))) col=vec3(0); o=vec4(col,1); oZ=vec4(zz,0,0,1); }`;

// Far planets: a thin copy of the atmosphere plus a flat cloud sheet, drawn over the lit scene.
export const FARATM = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform int uI; uniform samplerCube uCC; uniform mat3 uCloudRot; uniform vec4 uSeaF; uniform vec3 uSeaC0,uSeaC1; uniform float uFarK;
void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; vec3 U=normalize(-p.c); float mu=dot(U,rd),a,b; if(!shell(p,mu,p.H,a,b)) discard; float z=textureLod(uDepth,vUV,0.).r; float tS=z>0.?uNear/z*rl:1e12; if(tS<a) discard; vec3 col=vec3(0); float al=0.; float cs=dot(rd,uSun),s0=dot(U,uSun);
 if(uSeaF.x>.5){ float t=hitSea(p,mu,0.); if(t>0.&&t<tS){ vec3 n=normalize(rd*t-p.c); float ms=dot(n,uSun); vec3 E=skyE(p,0.,ms),Ts=sunT(p,0.,ms); if(uSeaF.x>1.5&&uSeaF.x<2.5) col=uSeaC0*1.2; else { col=mix(uSeaC0,uSeaC1,uSeaF.x>2.5?.8:.12)*(Ts*max(ms,0.)*.8+E*.6)/PI; vec3 H=normalize(uSun-rd); col+=Ts*pow(sat(dot(n,H)),340.)*1.6; } al=1.; tS=t; } }
 if(p.cov>0.){ float t=hitSea(p,mu,mix(p.cb,p.ct,.4)); if(t>0.&&t<tS){ vec3 n=normalize(rd*t-p.c); float ms=dot(n,uSun); vec3 cm=textureLod(uCC,uCloudRot*n,0.).rga; float c=smoothstep(.2,.7,cm.x+(cm.z-.5)*.22); c*=.95; vec3 su=(uSun-n*ms)*.011; float c2=textureLod(uCC,uCloudRot*(n+su),0.).r,c3=textureLod(uCC,uCloudRot*(n+su*2.6),0.).r; float sh=smoothstep(.16,.7,c2)*.45; col*=1.-sh; al=1.-(1.-al)*(1.-sh); float rl2=sat(.55+(cm.x+cm.y*.3-c2-.3*textureLod(uCC,uCloudRot*(n+su),0.).g)*1.5-c3*.18); vec3 k=(sunT(p,p.ct,ms)*sat(ms*.9+.1)*mix(.1,.36,rl2)+skyE(p,p.ct,ms)*(.16+.12*rl2))*p.cc; col=mix(col,k,c); al=1.-(1.-al)*(1.-c); if(c>.6) tS=min(tS,t); } }
 b=min(b,tS); vec3 L=vec3(0),T=vec3(1); float dt=(b-a)/12.; for(int i=0;i<12;i++){ float t=a+(float(i)+.5)*dt; float h=hAt(p,mu,t); vec3 sR,e,sM; media(p,h,sR,sM,e); float ms=(p.r0*s0+t*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms),st=exp(-e*dt); L+=T*((sR*phR(cs)+sM*phA(p,cs))*Ts+(sR+sM)*msL(p,h,ms))*(1.-st)/max(e,vec3(1e-9)); T*=st; }
 float tm=dot(T,vec3(.3333)); vec3 r=(col*T*(al>0.?1.:0.)+L)*uSunCol*uFarK; o=vec4(r,(1.-al)*tm); }`;
export const RING_VS = HEAD + `out vec2 vR; out vec3 vRel; uniform vec3 uPC,uRX,uRY; uniform vec2 uIO; void main(){ int s=gl_VertexID/6,k=gl_VertexID%6; int c=k==0?0:k==1?1:k==2?2:k==3?2:k==4?1:3; float a=float(s+(c&1))/256.*2.*PI,r=(c>>1)==0?uIO.x*.99:uIO.y*1.004; vec3 p=uPC+(uRX*cos(a)+uRY*sin(a))*r; vR=vec2(r,a); vRel=p; vec4 q=uVP*vec4(p,1); gl_Position=vec4(q.xy,0.,q.w); }`;
export const RING_FS = HEAD + `in vec2 vR; in vec3 vRel; out vec4 o; uniform sampler2D uDepth; uniform sampler3D uN3; uniform vec3 uPC,uC0,uC1,uC2,uRN; uniform vec2 uIO; uniform float uPR,uSeed,uSide,uTop,uFarK;
float nr(float k,float s,float w,float c){ float l=log2(max(w*k*128.,1e-6)); return mix(textureLod(uN3,vec3(k*c,uSeed,s),clamp(l,0.,7.)).b-.5,0.,smoothstep(2.,5.,l)); }
void main(){ vec3 q=vRel-uPC; q-=uRN*dot(q,uRN); float r=length(q),u=(r-uIO.x)/(uIO.y-uIO.x); float w=fwidth(u); if(u<0.||u>1.) discard; float d=length(vRel); vec2 uv=gl_FragCoord.xy/uRes; float z=textureLod(uDepth,uv,0.).r; if(z>0.){ vec2 n=uv*2.-1.; if(uNear/z*length(uCZ+n.x*uCX+n.y*uCY)<d) discard; }
 if(uSide>.5){ vec3 rd=vRel/d; float B=dot(uPC,rd),D=B*B-dot(uPC,uPC)+uTop*uTop; bool fr=D<0.||d<B-sqrt(max(D,0.)); if((uSide<1.5)==fr) discard; }
 // Ringlets at every scale down to a few hundred metres, then the grain of the ice itself.
 float n=nr(1.3,.3,w,u),n2=nr(4.1,.6,w,u),n3=nr(17.,.1,w,u),n4=nr(83.,.8,w,u),n5=0.,n6=0.; if(w<6e-4) n5=nr(410.,.45,w,u); if(w<1.1e-4) n6=nr(2300.,.2,w,u); float wv=0.; if(w<.004) for(int i=0;i<3;i++){ float u0=i==0?.24:i==1?.53:.77,x=u-u0; if(x>0.&&x<.05){ float ph=2.6/(x+.012),fr=2.6/((x+.012)*(x+.012))*w; wv+=sin(ph)*exp(-x*60.)*smoothstep(2.2,.6,fr); } }
 // Close up the ice drifts in long strands along the orbit, with clumps pulled out of them.
 float gr=0.; vec2 fp=vec2(w*(uIO.y-uIO.x),fwidth(vR.y)*r); if(fp.x<2600.){ float al=vR.y/6.2831853,N=floor(6.2831853*uIO.y/3e5); vec2 l=log2(max(fp/vec2(86.,2340.),1e-6)); gr=(textureLod(uN3,vec3(r/11000.,al*N,uSeed),clamp(max(l.x,l.y),0.,7.)).r-.5)*smoothstep(2600.,300.,fp.x); if(fp.x<330.){ l=log2(max(fp/vec2(10.2,156.),1e-6)); gr+=(textureLod(uN3,vec3(r/1300.,al*N*15.+r/9000.,uSeed+.4),clamp(max(l.x,l.y),0.,7.)).r-.5)*smoothstep(330.,50.,fp.x); } }
 // Ice gathers in clumps with clear lanes between them, and here and there a clean face catches the sun.
 float cm=0.,gt=0.; if(fp.x<2600.){ float al=vR.y/6.2831853,N=floor(6.2831853*uIO.y/3e5),l=log2(max(max(fp.x/70.,fp.y/138.),1e-6)),l2=l+1.3; cm=.75*(textureLod(uN3,vec3(r/9000.,al*N*17.+r/21000.,uSeed+.7+r/31700.+al*N*2.3),clamp(l,0.,7.)).b-.5)*smoothstep(5.,2.,l)+.65*(textureLod(uN3,vec3(r/3700.,al*N*41.-r/13000.,uSeed+.2-r/17300.+al*N*7.1),clamp(l2,0.,7.)).b-.5)*smoothstep(5.,2.,l2); cm*=.4*smoothstep(3.4,.6,l); vec2 g=vec2(r/260.,al*N*1150.),k=floor(g); vec3 h=h33(vec3(mod(k,4096.),3.)); float fm=max(fp.x,fp.y); gt=step(.982,h.x)*smoothstep(.12+.3*h.y*h.y,.03,length(g-k-.35-.3*h.yz))*smoothstep(620.,120.,fm)*(.12+3.4*pow(h.y,6.)); }
 float b0=.27+.42*smoothstep(.15,.23,u)-.2*smoothstep(.6,.645,u)+.12*smoothstep(.845,.87,u);
 float a=smoothstep(0.,.1,u)*smoothstep(1.,.95,u)*sat(b0+1.*n+.8*n2+.5*n3+.5*n4+.46*n5+.35*n6+.17*wv+.16*gr+1.1*cm); float cl=smoothstep(4200.,500.,fp.x); a=mix(a,sat((a-.46)*1.75+.4),cl); if(cl>0.){ float ln=.5+n5+.8*n4+.35*n6; a*=1.-.72*cl*smoothstep(.33,.2,ln); } a*=1.-.93*smoothstep(.026,.014,abs(u-.62)); a*=1.-.75*smoothstep(.009,.005,abs(u-.84)); a*=1.-.5*smoothstep(.012,.004,abs(u-.31)); a=sat(a*1.08);
 vec3 rd=normalize(vRel); vec3 c=mix(mix(uC1,uC0,smoothstep(-.25,.25,n2+n5*.4)),uC2,.5*smoothstep(0.,.4,n3+n4*.5)); c=mix(c,vec3(lum(c))*vec3(1.04,1.05,1.06),.5)*mix(vec3(.8,.92,1.12),vec3(1.),smoothstep(.12,.42,u))*mix(vec3(1.),vec3(1.06,.88,.9),smoothstep(.6,.72,u)); c=mix(c,(lum(c)*.8+.09)*mix(vec3(.8,.97,1.24),vec3(1.05,1.02,1.),smoothstep(.25,.85,a))*(.5+.68*smoothstep(.25,.95,a)),.72*cl); c*=1.+.7*n4+.7*n5+.6*n6+.4*gr+1.1*cm; float nl=abs(dot(uSun,uRN)); float same=step(0.,dot(uSun,uRN)*dot(-rd,uRN)); float cs=dot(rd,uSun); float ph=.35+1.7*pow(sat(cs),7.)*(1.-a*.6)+.5*pow(sat(-cs),24.)+5.*pow(sat(cs),500.)*(1.-a*.7); float lit=mix(.45*(1.-a*.55),1.,same)*(.35+.65*sqrt(nl))*ph+.25*same;
 // The giant's shadow falls across the rings with a soft, warm edge.
 float t=dot(-q,uSun); float sd=length(-q-uSun*t); vec3 sh=t<0.?vec3(1.):smoothstep(uPR*vec3(.9,.925,.94),uPR*vec3(1.035,1.05,1.065),vec3(sd)); if(dot(q,uSun)>0.) sh=vec3(1.); o=vec4(uSunCol*(c*(lit*sh+.022)*.34*a+gt*sh*1.5*sat(a*2.))*uFarK,pow(sat(1.-a*1.3),4.)); }`;

/* ---------- light effects drawn over the scene ---------- */
export const STAR_VS = HEAD + `layout(location=0) in vec4 aS; layout(location=1) in vec4 aC; out vec3 vC; flat out float vB; uniform mat3 uSkyInv; uniform vec3 uN0; uniform float uStar,uPx; void main(){ vec3 s=aS.xyz; float b=dot(s,uN0); if(aC.w>.4) s=normalize(s-uN0*b*(1.-.3*fract(aC.w*7.3)-.08)); vec3 d=uSkyInv*s; vec4 p=uVP*vec4(d,0); gl_Position=vec4(p.xy,0.,p.w); float tw=.8+.2*sin(uTime*(2.+aC.w*5.)+aC.w*90.); vB=smoothstep(1.2,4.6,aS.w); vC=aC.rgb*aC.rgb*aS.w*tw*(uStar>1.?1.+.2*uStar:uStar)*1.5; gl_PointSize=uPx*mix(1.8,15.,vB); }`;
export const STAR_FS = HEAD + `in vec3 vC; flat in float vB; out vec4 o; uniform sampler2D uDepth; void main(){ if(textureLod(uDepth,gl_FragCoord.xy/uRes,0.).r>0.) discard; vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); float a=exp(-d*3.2); if(vB>0.){ float r=mix(1.8,15.,vB)*.5; vec2 q=abs(p)*r; float g=exp(-d*r*r*.55)*1.3+.05*exp(-d*7.)*vB+.3*smoothstep(.62,1.,vB)*(exp(-q.y*q.y*2.2-q.x*.62)+exp(-q.x*q.x*2.2-q.y*.62)); a=g*smoothstep(1.,.6,d); } o=vec4(vC*a,1); }`;
export const PART_VS = HEAD + `out vec2 vQ; out vec4 vC; uniform vec3 uBox,uUp,uVel,uPCol; uniform vec4 uKind; uniform vec4 uAmp; void main(){ float id=float(gl_InstanceID); vec3 r=h33(vec3(id*1.37,id*.731+2.,id*2.17+5.)); float S=uKind.x; vec3 p=mod(r*S+uVel*uTime*(.6+.8*r.x)-uBox,S)-.5*S; p+=uAmp.x*vec3(sin(uTime*.7+r.x*40.),sin(uTime*.9+r.y*40.),cos(uTime*.6+r.z*40.)); float d=length(p); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c; vec3 rd=p/max(d,.01),x,y; float sz=uKind.y*(.5+r.y); if(uKind.z>0.){ y=normalize(uVel-rd*dot(uVel,rd)*.0); x=normalize(cross(y,rd)); y*=uKind.z; } else { x=normalize(uCX); y=normalize(uCY); } float px=d/uRes.y*1.5; float w=max(sz,px); float bl=.55+.45*sin(uTime*(1.+3.*r.z)+r.x*50.); vC=vec4(uPCol,uKind.w*(sz*sz)/(w*w)*smoothstep(.5*S,.3*S,d)*smoothstep(.25,1.2,d)*mix(1.,bl*bl,uAmp.y)); gl_Position=uVP*vec4(p+(x*c.x+y*c.y)*w,1); }`;
export const PART_FS = HEAD + `in vec2 vQ; in vec4 vC; out vec4 o; uniform sampler2D uZ; void main(){ float z=textureLod(uZ,gl_FragCoord.xy/uRes,0.).r; if(z>gl_FragCoord.z) discard; float a=vC.a*exp(-dot(vQ,vQ)*3.)*smoothstep(1.,.7,dot(vQ,vQ)); o=vec4(vC.rgb*a,1.-a*.0); }`;
// Camera-facing beams and glows: from A to B with a width.
export const BEAM_VS = HEAD + `out vec2 vQ; out vec3 vRel; uniform vec3 uA,uB; uniform vec2 uW; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 p=mix(uA,uB,c.y),ax=normalize(uB-uA); vec3 s=normalize(cross(ax,normalize(p))); vQ=vec2(c.x*2.-1.,c.y); p+=s*vQ.x*mix(uW.x,uW.y,c.y); vRel=p; vec4 q=uVP*vec4(p,1); gl_Position=vec4(q.xy,q.w>0.?.0:-2.,q.w); }`;
export const BEAM_FS = HEAD + `in vec2 vQ; in vec3 vRel; out vec4 o; uniform sampler2D uZ; uniform sampler3D uN3; uniform vec4 uBC; uniform float uMode; void main(){ vec2 uv=gl_FragCoord.xy/uRes; float z=textureLod(uZ,uv,0.).r; float d=dot(vRel,normalize(uCZ)); if(z>0.&&uNear/z<d) discard; float x=abs(vQ.x),a; if(uMode<.5) a=(exp(-x*x*26.)*1.4+.3*exp(-x*x*5.))*pow(1.-vQ.y,1.6)*(.8+.4*textureLod(uN3,vec3(vQ.x*.1,vQ.y*2.-uTime*.05,.2),0.).b); else { float n=textureLod(uN3,vec3(vQ.x*.25,vQ.y*.9-uTime*2.1,uTime*.3),0.).b; a=exp(-x*x*(4.+vQ.y*9.))*pow(1.-vQ.y,1.5)*(.55+.9*n)*(1.+.9*exp(-vQ.y*9.)); } a*=smoothstep(1.,.8,x); o=vec4(uBC.rgb*uBC.a*a,1); }`;

/* ---------- sky cube ---------- */
// A galaxy seen from inside: a disc of star clouds with a warm heart, four depths of glowing gas and dark dust laid over each other, one great nebula, and far galaxies.
export const SKYBOX = HEAD + `in vec2 vUV; out vec4 o; uniform mat3 uFace; uniform float uSeed; uniform vec3 uN0,uN1,uC0,uC1; uniform sampler3D uN3;
float n3(vec3 p){ p=p*128.+.5; vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uN3,(i+f-.5)/128.,0.).b; }
float fb(vec3 p,int n){ float s=0.,a=.5; for(int i=0;i<n;i++){ s+=a*(n3(p)-.5)*2.; p=p*2.13+.17; a*=.53; } return s; }
float cells(vec3 d,float n,float th,float w,out vec3 h){ vec3 q=d*n,i=floor(q),f=fract(q)-.5; h=h33(i+n); vec3 e=f-(h.yzx-.5)*.6; return step(th,h.x)*exp(-dot(e,e)*w); }
void main(){ vec3 d=normalize(uFace*vec3(vUV*2.-1.,1.)),N=uN0,X=uN1,Y=cross(N,X),p=d*.21+uSeed*.17; vec3 w=vec3(fb(p,5),fb(p+.31,5),fb(p+.67,5));
 float cx=dot(d,X),b=dot(d,N)+w.x*.13+.05*sin(dot(d,Y)*3.+uSeed); float th=mix(.13,.3,smoothstep(-.3,1.,cx)),disc=exp(-b*b/(th*th)),halo=exp(-b*b*4.5),bulge=exp(-(1.-cx)*7.-b*b*16.);
 vec3 warm=vec3(1.,.73,.54),cool=vec3(.5,.66,1.),mid=mix(uC0,uC1,.5); float cl=.55+1.1*fb(p*3.1+w*.2,5)+.6*fb(p*8.3+w*.1,4);
 vec3 c=vec3(.0008,.001,.0022)+mix(uC0,vec3(.3,.4,1.),.6)*.0018*(1.+w.y*2.); c+=halo*mix(cool,mid,.35)*.011; c+=disc*max(cl,.08)*mix(cool*.05,warm*.15,smoothstep(-.1,.95,cx+w.z*.5)); c+=bulge*warm*.24*(.7+.6*cl);
 for(int i=0;i<4;i++){ float k=float(i); vec3 q=p*(1.05+k*.5)+vec3(.37,.21,.13)*k+w*(.2+.07*k); float n=fb(q,6),rg=1.-abs(fb(q*1.7+.2+w*.12,5))*3.; float reg=smoothstep(-.2,.32,fb(p*.75+k*.61,3)+.16*halo)*(.16+.84*exp(-b*b*(2.2+1.4*k))); float gas=reg*smoothstep(-.32,.5,n),rim=pow(sat(rg),4.)*gas*smoothstep(-.1,.35,n);
  vec3 col=mix(uC0,uC1,smoothstep(-.16,.2,fb(p*.8+k*.53+w*.1,3))); c+=col*(gas*gas*.05+rim*.075)+mix(col,vec3(1.),.45)*pow(gas,5.)*.16;
  float du=smoothstep(-.02,.42,fb(q*1.5+w*.35+1.7,6)+.17*exp(-b*b*70.)-.06)*exp(-b*b*(9.+5.*k)); c*=exp(-du*vec3(1.3,1.55,1.75)*(k<.5?1.5:.85)); }
 // The great nebula: a bright hollow blown by young stars, with a glowing shell and dark fingers reaching in.
 vec3 H=normalize(-X*.35+N*.42+Y*.84),e=d-H; float a=length(e)+w.y*.22+fb(p*4.+w*.3,4)*.12; vec3 q=p*2.3+w*.4; float f1=fb(q,6),f2=1.-abs(fb(q*1.9+.4,5))*2.8; float body=exp(-a*a*7.)*smoothstep(-.35,.4,f1+.12),sh=exp(-pow((a-.34)*8.,2.))*sat(f2)*1.2,dk=smoothstep(.02,.34,fb(q*1.25+2.3,6))*smoothstep(.03,.3,a)*exp(-a*a*4.);
 c+=mix(uC1,uC0,smoothstep(.1,.5,a+f1*.3))*(body*.17+sh*.15)+mix(uC1,vec3(1.,.93,.86),.6)*exp(-a*a*46.)*.3*(.6+f1); c*=exp(-dk*vec3(1.4,1.7,2.)*1.1);
 // Far galaxies: tilted smudges with a hint of arms.
 for(int i=0;i<12;i++){ vec3 h=h33(vec3(uSeed+float(i)*3.7,1.9,5.3)),g=normalize(h*2.-1.),t=normalize(cross(g,h.zxy-.4)),u=cross(g,t); float sz=mix(.004,.016,h.x*h.x),fl=mix(.25,.9,h.y); vec2 r=vec2(dot(d-g,t),dot(d-g,u)/fl)/sz; float l=length(r); if(l<6.&&dot(d,g)>0.){ float an=atan(r.y,r.x); c+=mix(cool,warm,exp(-l))*(exp(-l*1.6)*.3+.1*exp(-l*.9)*(.5+.5*cos(an*2.-l*2.6)))*(1.-.8*disc); } }
 { float l=lum(c); c=max(mix(vec3(l),c,1.32),0.)*(.82+.5*smoothstep(.03,.16,l)); }
 vec3 h; float s=cells(d,190.,.955-.05*disc,34.,h); c+=s*mix(vec3(1.,.72,.45),vec3(.6,.78,1.),h.y)*(.05+.4*h.z*h.z*h.z)*(1.+disc); s=cells(d,330.,.93-.22*disc-.1*bulge,20.,h); c+=s*mix(warm,cool,h.y)*(.03+.09*h.z)*(1.+1.5*disc);
 o=vec4(max(c,0.)*1.25,1); }`;

/* ---------- post ---------- */
export const TAA = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uCur,uHist,uZ,uG2; uniform vec3 uCamD; uniform float uReset; 
vec3 tm(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 itm(vec3 c){ return c/max(1e-4,1.-max(c.r,max(c.g,c.b))); }
vec3 cat(vec2 u){ vec2 p=u*uRes-.5,f=fract(p),b=floor(p)+.5; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o2=w2/w; vec2 a=(b-1.)/uRes,m=(b+o2)/uRes,z=(b+2.)/uRes; vec4 r=vec4(0); 
 r+=vec4(textureLod(uHist,vec2(m.x,a.y),0.).rgb,1)*w.x*w0.y; r+=vec4(textureLod(uHist,vec2(a.x,m.y),0.).rgb,1)*w0.x*w.y; r+=vec4(textureLod(uHist,m,0.).rgb,1)*w.x*w.y; r+=vec4(textureLod(uHist,vec2(z.x,m.y),0.).rgb,1)*w3.x*w.y; r+=vec4(textureLod(uHist,vec2(m.x,z.y),0.).rgb,1)*w.x*w3.y; return max(r.rgb/r.a,0.); }
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 m1=vec3(0),m2=vec3(0),cu=vec3(0); float zb=0.; ivec2 zo=ivec2(0); float W=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 k=clamp(c+ivec2(x,y),ivec2(0),ivec2(uRes)-1); vec3 s=tm(texelFetch(uCur,k,0).rgb); m1+=s; m2+=s*s; vec2 dd=vec2(x,y)-uJit*uRes*.5; float w=exp(-dot(dd,dd)*2.1); cu+=s*w; W+=w; float zz=texelFetch(uZ,k,0).r; if(zz>zb){ zb=zz; zo=ivec2(x,y); } } cu/=W; m1/=9.; m2/=9.; vec3 sd=sqrt(max(m2-m1*m1,0.));
 int id=int(texelFetch(uG2,clamp(c+zo,ivec2(0),ivec2(uRes)-1),0).a*255.+.5); vec2 nd=vUV*2.-1.; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; vec4 pc=zb>0.?uPVP*vec4(rv*(uNear/zb)+(id>=200?vec3(0):uCamD),1):uPVP*vec4(rv,0); vec2 pu=pc.xy/pc.w*.5+.5; float a=.07; vec3 h; if(uReset>.5||pc.w<=0.||any(lessThan(pu,vec2(0)))||any(greaterThan(pu,vec2(1)))){ h=cu; a=1.; } else { h=tm(cat(pu)); vec3 lo=m1-sd*1.3,hi=m1+sd*1.3; vec3 ce=.5*(lo+hi),ex=.5*(hi-lo)+1e-4,dv=h-ce; float mx=max(max(abs(dv.x/ex.x),abs(dv.y/ex.y)),abs(dv.z/ex.z)); if(mx>1.) h=ce+dv/mx; float mv=length((pu-vUV)*uRes); a=mix(.065,.16,sat(mv/18.)); }
 vec3 r=mix(h,cu,a); if(any(isnan(r))) r=cu; o=vec4(itm(r),1); }`;
export const DOWN = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; vec3 s(float x,float y){ vec3 c=textureLod(uT,vUV+vec2(x,y)*uPx,0.).rgb; return uFirst>.5?c/(1.+lum(c)*.02):c; } void main(){ vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625; if(any(isnan(c))) c=vec3(0); o=vec4(min(c,vec3(500.)),1); }`;
export const UP = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uK; void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=textureLod(uT,vUV+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*uK,1); }`;
export const EXPO = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT,uPrev; uniform float uDt,uReset; uniform vec2 uLim; void main(){ float s=0.,w=0.,hi=0.,h2=0.; for(int y=0;y<12;y++)for(int x=0;x<20;x++){ vec2 u=(vec2(x,y)+.5)/vec2(20,12); float k=1.2-length((u-vec2(.5,.45))*vec2(1.2,1.)); float l=min(max(lum(textureLod(uT,u,0.).rgb),1e-4),12.); s+=log2(l)*k; l=min(l,4.); hi+=l*l*l*k; h2+=l*l*k; w+=k; } float L=exp2(s/w),H=hi/max(h2,1e-6); float e=clamp(min(.42/pow(L,mix(.5,.8,smoothstep(.08,.9,L))),.7/H),uLim.x,uLim.y); float p=texelFetch(uPrev,ivec2(0),0).r; if(uReset>.5||isnan(p)||p<=0.) p=e; o=vec4(exp2(mix(log2(p),log2(e),1.-exp(-uDt*(e<p?2.6:1.2)))),0,0,1); }`;
// Brightness of each neighbourhood in log2, small and soft. Glints and lamps are capped so they leave no dark halo.
// The eye also gets used to the colour of the sun, more when it stands high.
export const LOCAL = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform sampler2D uT,uE; uniform int uI; uniform float uNight; void main(){ Pl p=getP(uI); float s0=dot(normalize(-p.c),uSun); float ex=texelFetch(uE,ivec2(0),0).r,s=0.,w=0.; for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ vec2 e=vec2(x,y)/4.,u=vUV+e*vec2(.085,.13); float k=exp(-dot(e,e)*2.); s+=k*log2(clamp(lum(textureLod(uT,clamp(u,.004,.996),0.).rgb),.004/ex,.9/ex)); w+=k; } vec3 S=uSunCol*(p.on>.5?sunT(p,clamp(p.h0,0.,p.H),max(s0,0.)):vec3(1)); S/=max(lum(S),1e-6); vec3 wb=pow(max(S,.05),vec3(-.4*(p.on>.5&&p.h0<p.H?smoothstep(.06,.42,s0):1.))); wb/=lum(wb); float g=exp2(-s/w)*.15/ex,k=mix(mix(.3,.14,smoothstep(.06,.3,s0)),.17,uNight); // the length of the white balance carries the contrast: full in daylight, gentle when the sun is low
 float ct=mix(mix(1.3,1.44,p.on>.5?smoothstep(.05,.3,s0):1.),1.24,uNight); o=vec4(log2(clamp(pow(g,k),.9,mix(mix(2.3,1.7,smoothstep(.06,.3,s0)),1.3,uNight))),wb*ct); }`;
export const FINAL = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT,uB,uE,uZ,uLo; uniform vec4 uSunP; uniform float uBloom,uSat,uWarp,uFade,uVig,uHurt,uSharp,uNight; uniform vec3 uTintP; uniform vec2 uOut;
float CT=1.24;
vec3 agx(vec3 c){ c=mat3(.842479062,.0423282423,.0423756950,.0784335999,.878468636,.0784336,.0792237451,.0791661059,.879142955)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; c=max((c-.45)*CT+.45,0.); c=min(c,.76)+.24*(1.-exp(-max(c-.76,0.)/.24)); float l=lum(c); c=max(l+(c-l)*uSat*mix(.88,1.,uNight),0.); c+=vec3(-.012,-.002,.016)*(1.-smoothstep(0.,.45,l))*smoothstep(0.,.06,l)+vec3(.01,.003,-.008)*smoothstep(.4,.62,l)*smoothstep(.95,.7,l); c=mat3(1.19687901,-.0528968517,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297440,-.0989611768,1.15107367)*c; return pow(max(c,0.),vec3(2.2)); }
vec3 S(vec2 u){ return textureLod(uT,u,0.).rgb; }
void main(){ vec2 u=vUV,c=u-.5; vec3 col; 
 if(uWarp>.001){ float r=length(c*vec2(uOut.x/uOut.y,1.)),a=atan(c.y,c.x); col=vec3(0); for(int i=0;i<14;i++){ float k=1.-uWarp*.05*float(i)*(.3+r*1.6); col+=S(.5+c*k); } col/=14.; float s=0.; for(int k=0;k<3;k++){ float f=float(k),n=h12(vec2(floor(a*(60.+f*50.)),f)),q=fract(n*7.+uTime*(1.2+n)*1.4-.25/(r+.06)); s+=step(.6,n)*smoothstep(.0,.1,q)*smoothstep(.75,.1,q)*smoothstep(.02,.45,r); } col+=s*uWarp*uTintP*1.6+uWarp*uWarp*uTintP*.5*exp(-r*7.); }
 else { vec2 px=1./uRes; col=S(u); vec3 n=S(u+vec2(0,px.y)),s=S(u-vec2(0,px.y)),e=S(u+vec2(px.x,0)),w=S(u-vec2(px.x,0)); vec3 mn=min(col,min(min(n,s),min(e,w))),mx=max(col,max(max(n,s),max(e,w))); vec3 sh=col+(col*4.-n-s-e-w)*uSharp; col=clamp(sh,mn*.92,mx*1.08); float ca=dot(c,c)*.0042; col.r=mix(col.r,S(u-c*ca).r,.8); col.b=mix(col.b,S(u+c*ca).b,.8); }
 float ex=texelFetch(uE,ivec2(0),0).r; vec3 b=textureLod(uB,u,0.).rgb*.2; col=mix(col,b,uBloom); 
 if(uSunP.z>0.){ float vis=0.; for(int i=0;i<9;i++){ vec2 q=uSunP.xy+vec2(i%3-1,i/3-1)*.004; vis+=step(textureLod(uZ,q,0.).r,0.)*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); } vis/=9.; float br=min(lum(textureLod(uB,clamp(uSunP.xy,0.,1.),0.).rgb)*.1,1.); vis*=br*uSunP.z; vec2 as=vec2(uOut.x/uOut.y,1.),sp=uSunP.xy-.5; vec3 f=vec3(0); for(int i=0;i<6;i++){ float k=float(i),sc=-.35-.33*k+step(4.5,k)*2.3; float d=length((c-sp*sc)*as),R=.02+.035*h11(k+3.); f+=(smoothstep(R,R*.85,d)*.25+smoothstep(R*.15,0.,abs(d-R))*.12)*mix(vec3(.4,.8,1.),vec3(1.,.55,.3),h11(k+9.))*.05; } float hs=abs((u.y-uSunP.y))*as.y; f+=vec3(.6,.75,1.)*exp(-hs*170.)*exp(-abs(u.x-uSunP.x)*9.)*.05; col+=f*vis*uSunCol*.5/max(ex,.02)*.075; }
 // The eye adapts a little to each part of the view: dark ground is lifted, glaring sky is held back.
 { vec4 g=textureLod(uLo,u,0.); CT=lum(g.yzw); col*=exp2(g.x)*g.yzw/CT; }
 col*=ex; { float l=lum(col); col=mix(col,l*vec3(.46,.86,1.7),.5*uNight*(1.-smoothstep(.02,.5,l))*smoothstep(3.4,1.9,col.r/max(l,1e-5))); } col*=1.-uVig*smoothstep(.15,1.1,dot(c,c)*2.6); col=agx(col); col=mix(col,vec3(.9,.94,1.),uFade); col=mix(col,col*vec3(1.3,.35,.25),uHurt*smoothstep(.1,.6,dot(c,c)*2.)); float g=h12(gl_FragCoord.xy+fract(uTime)*311.)-.5; col=pow(sat(col),vec3(1./2.2)); col+=g*.009; o=vec4(col,1); }`;
export const COPY = HEAD + 'in vec2 vUV; out vec4 o; uniform sampler2D uT; void main(){ o=textureLod(uT,vUV,0.); }';
