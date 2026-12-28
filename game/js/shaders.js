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
#define DYN (uL>>8) // Always 0, but the compiler cannot know. Unrolled loops took 18 s to compile; with this and one call per noise it is about a second.
vec2 hq(vec2 p,float n){ return h22(mod(p,n)+float(uL)*31.7+3.1); }
float vn(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float a=dot(hq(i,n)*2.-1.,f),b=dot(hq(i+vec2(1,0),n)*2.-1.,f-vec2(1,0)),c=dot(hq(i+vec2(0,1),n)*2.-1.,f-vec2(0,1)),d=dot(hq(i+1.,n)*2.-1.,f-1.); return mix(mix(a,b,u.x),mix(c,d,u.x),u.y); }
// Noise used by a layer: xy scale, z warp, w offset; frequency, octaves. The first four make the warp.
vec4 na(int i){ if(i<4) return vec4(1,1,0,i==0?0.:i==1?.43:i==2?0.:.6); i-=4;
 if(uL==0) return i==0?vec4(1,1,0,.3):i==1?vec4(1,1,.12,.7):i==2?vec4(1,1,.08,0):vec4(1,1,.1,0); if(uL==1) return i==0?vec4(1,1,0,0):i==1?vec4(3,1,.2,0):i==2?vec4(1,3,.2,.3):vec4(1,1,0,.2);
 if(uL==2) return i==1?vec4(1,1,0,.6):i==2?vec4(1,1,0,.37):vec4(1,1,0,0); if(uL==3) return i==0?vec4(1,3,.12,0):i==1?vec4(1,1,.06,0):vec4(1,1,0,0); return i==0?vec4(1,1,.06,0):i==1?vec4(1,1,.05,0):vec4(1,1,0,0); }
vec2 nb(int i){ if(i<4) return vec2(i<2?4:16,3); i-=4; if(uL==0) return i==0?vec2(3,4):i==1?vec2(5,6):i==2?vec2(6,7):vec2(5,7); if(uL==1) return i==0?vec2(6,7):i<3?vec2(9,4):vec2(5,6);
 if(uL==2) return i==0||i==2?vec2(3,4):i==1?vec2(9,3):i==3?vec2(64,3):i==4?vec2(4,6):vec2(96,2); if(uL==3) return i<2?vec2(3,4):i==2?vec2(64,3):i==3?vec2(5,5):vec2(90,2); return i<2?vec2(5,7):vec2(22,3); }
// Nearest cell: height of its tilted facet, distance to the border, id, distance to the centre.
vec4 cel(vec2 p,float n,float tl){ p*=n; vec2 i=floor(p),f=fract(p),q=vec2(0),c=vec2(0); float d1=9.,d2=9.; for(int j=0;j<9+DYN;j++){ vec2 g=vec2(j%3,j/3)-1.,h=hq(i+g,n),r=g+h-f; float d=length(r); if(d<d1){ d2=d1; d1=d; q=r; c=h; } else d2=min(d2,d); } return vec4(dot(q,c-.5)*tl+(fract(c.x*7.3)-.5)*.5,d2-d1,c.y,d1); }
vec2 H(vec2 p){ float v[10]; for(int i=0;i<10+DYN;i++){ vec4 a=na(i); vec2 b=nb(i),q=p*a.xy+a.w; if(a.z>0.) q+=vec2(v[0],v[1])*a.z; float s=0.,m=.5,n=b.x; for(int k=0;k<int(b.y)+DYN;k++){ s+=m*vn(q,n); n*=2.; m*=.5; } v[i]=s; } vec2 w=vec2(v[0],v[1]);
 vec4 c[3]; int nc=uL==0||uL==4?3:uL==1?2:0; for(int i=0;i<nc+DYN;i++){ vec2 q=p; float n,t=0.; if(uL==0){ if(i<2) q+=w*.16+vec2(v[2],v[3])*.03; if(i==1) q+=.21+w*.05; if(i==2) q+=.4+w*.05; n=i==0?4.:i==1?11.:27.; t=2.2; } else if(uL==1){ q+=w*.045+.3*float(i); n=i==0?17.:41.; } else { q+=w*.02+.37*float(i); n=i==0?8.:i==1?18.:41.; t=1.6; } c[i]=cel(q,n,t); }
 float h=0.,k=.5;
 if(uL==0){ float m=smoothstep(-.12,.22,v[4]),e=1.-smoothstep(0.,.05,c[0].y),r=abs(v[5]); h=.52+.3*c[0].x+.2*c[1].x*mix(.4,1.,m)+.085*c[2].x*mix(.3,1.,m)+.55*v[6]-.55*max(0.,.13-r)-.06*e; k=.5+.6*v[7]+.1*(c[0].z-.5)+.12*(c[1].z-.5)-.9*max(0.,.1-r); }
 else if(uL==1){ h=.5+.12*(.5-c[0].w)+.14*(.5-c[1].w)+1.1*v[4]+.5*(.2-abs(v[5]))+.5*(.2-abs(v[6])); k=.5+1.1*v[7]+.2*(c[1].z-.5); }
 else if(uL==2){ float s=p.y*13.+p.x*3.+v[4]*3.4+.35*v[5],f=fract(s); s=f<.68?smoothstep(0.,.68,f):smoothstep(1.,.68,f); float r=smoothstep(-.3,.2,v[6]); h=.4+.3*s*mix(.35,1.,r)+.6*v[4]+.2*v[7]; k=.46+.8*v[8]+.13*(s-.5)*r+.3*v[9]; }
 else if(uL==3){ h=.5+.45*v[5]+.42*(.5-abs(v[4])*1.7)+.1*v[6]; k=.5+.42*v[7]+.35*v[8]; }
 else { h=.5+.8*v[4]; k=.47+.75*v[5]; float z=1.+1.1*v[6],am=.3; for(int i=0;i<3+DYN;i++){ vec4 a=c[i]; float f=fract(a.z*17.3),R=.16+.24*f*f; if(a.z>.72){ float q=a.w*z,s=min(1.-q*q/(R*R),a.y*5.); if(s>0.){ h+=am*(.3+.35*f)*s*(2.-s)*.8+am*.4*a.x*s; k+=(f-.45)*.4; } } am*=.56; } }
 return vec2(h,k); }
void main(){ float e=1./512.; vec2 h=vec2(0); vec3 q=vec3(0); for(int i=0;i<3+DYN;i++){ vec2 t=H(vUV+(i==1?vec2(e,0):i==2?vec2(0,e):vec2(0))); if(i==0){ h=t; q.x=t.x; } else if(i==1) q.y=t.x; else q.z=t.x; }
 float k=uL==0?20.:uL<3?14.:uL==3?18.:16.; vec2 n=-(q.yz-q.x)*k; n/=sqrt(1.+dot(n,n)); o=vec4(n*.5+.5,sat(h.x*.62+.1),sat(h.y)); }`;
/* ---------- leaf atlas: twigs of small leaves, a far clump, four undergrowth sprites ---------- */
// rg tilt of each leaf, b shade with occlusion, a coverage. Layers: 0 oval, 1 round, 2 clump, 3 lobed, 4 needles, 5 blossom, 6 sprites (fern, reeds, broad herb, umbels), 7 fine pinnate
export const LEAVES = HEAD + `in vec2 vUV; out vec4 o; uniform int uL; vec4 C; float px;
float leaf(vec2 q,int k,out float w){ float t=q.y,s=abs(q.x),e=min(t,1.-t),u=sat(t),v=sat(1.-t),r=0.,a=0.; w=.3; if(k==1){ w=.45; return .47-length((q-vec2(0,.5))*vec2(1.08,1.)); }
 if(k==3||k==5){ vec2 c=q-vec2(0,k==3?.42:.5); a=atan(c.x,c.y); r=pow(abs(cos(a*2.5)),k==3?1.6:.7); w=k==3?.27+.25*r*(.75+.3*cos(a)):.29+.2*r; return w-length(c); }
 w=k==4?.034*sat(1.2-t):(k==0?.62:k==2?.25:.4)*pow(u,k==0?.6:k==2?.45:.4)*pow(v,k==0?.75:k==2?.7:.5); return min(w-s,e); }
// Paint one leaf over what is there: base bp, direction ld, length l, two random numbers h.
void put(vec2 P,vec2 bp,vec2 ld,float l,int k,vec2 h,float bend,float W){ vec2 q=P-bp; q=vec2(dot(q,vec2(ld.y,-ld.x))*W,dot(q,ld))/l; if(any(greaterThan(abs(q-vec2(0,.5)),vec2(1.2)))) return; q.x+=bend*q.y*q.y; float w,i=leaf(q,k,w)*l,cv=smoothstep(-px,px,i);
 C.b*=mix(1.,1.-.5*smoothstep(-.022,.004,i),1.-cv); if(cv<=0.) return; float x=clamp(q.x/max(w,.02),-1.,1.),fold=k==5?-1.4*smoothstep(.17,.06,length(q-vec2(0,.5))):k==4?0.:smoothstep(.07,.0,abs(q.x))*.7; float vein=k>2?0.:.05*sin((q.y*1.2-abs(q.x)*1.1)*46.)*smoothstep(.02,.1,abs(q.x));
 vec2 t=(h-.5)*1.15+vec2(ld.y,-ld.x)*x*.36+ld*(q.y-.45)*.5; float sh=.42+.4*h.x+.12*fold+vein-.14*(1.-sat(q.y*2.5)); C=vec4(mix(C.rgb,vec3(clamp(t,-1.,1.)*.5+.5,sat(sh)),cv),max(C.a,cv)); }
void stem(vec2 P,vec2 a,vec2 b,float r0,float r1){ vec2 d=b-a,e=P-a; float t=sat(dot(e,d)/dot(d,d)),r=mix(r0,r1,t),i=r-length(e-d*t),cv=smoothstep(-px,px,i); if(cv>0.) C=vec4(mix(C.rgb,vec3(.5+.4*dot(e-d*t,vec2(1,0))/r,.5,.2),cv),max(C.a,cv)); }
void main(){ int dyn=uL>>8; // always 0: keeps the compiler from unrolling
 vec2 P=vec2(vUV.x-.5,vUV.y),u=vUV; float se=float(uL)*13.7+2.; px=.8/512.; C=vec4(.5,.5,.5,0.); int S=-1,J=uL==4||uL==7?15:12,M=uL==4?26:uL==7?21:uL==5?9:uL==3?8:11; float LL=uL==0?.098:uL==1?.076:uL==3?.12:uL==4?.1:uL==5?.074:.05;
 if(uL==2){ P=vUV-.5; J=32; M=20; } else if(uL==6){ vec2 cl=floor(vUV*2.); u=fract(vUV*2.); P=vec2(u.x-.5,u.y); px=1.5/512.; S=int(cl.x+cl.y*2.); J=S==0?26:S==1?17:S==2?13:9; M=S<2?2:S==2?1:13; }
 float sx=.03*sin(vUV.y*4.+se); if(S<0&&uL!=2) for(int i=0;i<2+dyn;i++){ float a=float(i)*.45,b=i==0?.45:.92; stem(P,vec2(.03*sin(se+a*4.),a),vec2(.03*sin(se+b*4.),b),i==0?.0085:.006,i==0?.006:.003); }
 if(S==0) stem(P,vec2(0),vec2(0,.95),.012,.003); if(S==2) stem(P,vec2(0),vec2(.01,.8),.014,.006);
 for(int j=0;j<J+dyn;j++){ float fj=float(j),f=(fj+.3)/float(J),sd=(j&1)==0?-1.:1.,L=0.,dr=.12*sd; vec2 b=vec2(0),d=vec2(0),nr=vec2(0),hj=h22(vec2(fj,S==3?2.9:S==2?7.7:5.3)),gj=h22(vec2(fj*2.1,1.3));
  if(S<0&&uL!=2){ float h1=h11(fj*7.13+se),h2=h11(fj*3.7+se*2.),v=.03+.8*f; b=vec2(.03*sin(v*4.+se),v); float an=mix(1.25,.35,f)+(h1-.5)*.5; L=mix(.44,.17,f)*(.68+.42*h2); d=vec2(sd*sin(an),cos(an)); if(j==J-1){ d=vec2(.05,1.); L=.14; } vec2 e=P-b; float t=clamp(dot(e,d),0.,L); if(length(e-d*t)>LL*1.6+.02) continue; nr=vec2(d.y,-d.x); stem(P,b,b+d*L+nr*dr*L*.6,.0045,.0018); }
  if(S==3){ b=vec2((hj.x-.5)*.74,.62+.3*hj.y-abs(hj.x-.5)*.3); stem(P,vec2((hj.x-.5)*.08,0),b,.007,.004); }
  for(int m=0;m<M+dyn;m++){ float fm=float(m),l,bend=.1,W=1.; vec2 bp,ld,h=h22(vec2(fm+se,fj*1.7+.3)),g=h22(vec2(fj+se*3.,fm*2.3)); int k;
   if(uL==2){ float n=640.-fj*20.-fm,a=n*2.39996,r=sqrt(n/640.); h=h22(vec2(n,3.7)); g=h22(vec2(n*1.7,9.1)); bp=vec2(cos(a),sin(a))*r*.41*(1.+.16*sin(a*3.+1.)+.1*sin(a*7.+2.)); if(h12(floor(bp*13.+40.))<.1+.24*r*r) continue; a+=(g.x-.5)*2.6; ld=vec2(cos(a),sin(a)); l=.04+.028*g.y; k=m%3==0?1:0; }
   else if(S==0){ float q=(fj+.4)/26.,s=m==0?-1.:1.,a=mix(1.35,.75,q); bp=vec2(0,.03+.93*q); ld=vec2(sin(a)*s,cos(a)); l=.46*sin(PI*pow(q*.96+.04,.62))*(1.-.35*q)+.012; k=2; h=.35+.3*h22(vec2(fj*31.,s)); bend=.08*s; W=2.1; }
   else if(S==1){ float x=(hj.x-.5)*.34,a=x*1.7+(gj.x-.5)*.34; if(m==1) a*=1.2; bp=vec2(x*.7+.03*fm,-.03); ld=vec2(sin(a),cos(a)); l=m==0?.62+.36*hj.y:.45+.4*gj.y; k=m==0?4:2; h=vec2(gj.y,.45); W=m==0?1.:3.4; }
   else if(S==2){ float a=mix(1.5,.25,fj/13.)*sd+(hj.x-.5)*.5; bp=vec2(0,.06+.76*fj/13.); ld=vec2(sin(a),cos(a)); l=mix(.44,.2,fj/13.)*(.8+.3*hj.y); k=0; h=hj; bend=.18*sd; }
   else if(S==3){ float a=fm*2.4,r=sqrt(fm/13.)*.085; bp=b+vec2(cos(a),sin(a)*.72)*r-vec2(0,.03); ld=vec2(0,1); l=.062; k=5; h=h22(vec2(fm,fj)); bend=0.; }
   else { float q=(fm+.55)/float(M),s=(m&1)==0?-1.:1.,sp=(uL==4?.55:uL==7?1.2:uL==5?1.5:.95)*s+(h.x-.5)*(uL==7?.2:.8); bp=b+d*L*q+nr*dr*L*q*q*.6; if(m==M-1) sp=(h.x-.5)*.3; float ca=cos(sp),sa=sin(sp); ld=vec2(d.x*ca+d.y*sa,-d.x*sa+d.y*ca); l=LL*(.6+.6*g.y)*(.7+.4*sin(PI*q)); if(uL<4&&g.x<.1) continue; k=uL==7?6:uL; bend=.1*s; }
   put(P,bp,ld,l,k,h,bend,W); } }
 if(uL==2) C.b*=.72+.5*vUV.y; if(S>=0){ vec2 m=min(u,1.-u); C.a*=smoothstep(0.,.012,min(m.x,u.y>.5?m.y:1.)); }
 float ed=smoothstep(0.,.012,min(min(vUV.x,1.-vUV.x),min(vUV.y+.004,1.-vUV.y))); C.a*=ed; o=C; }`;
/* ---------- atmosphere ---------- */
export const ATMO = `
#define MAXP 9
uniform vec4 uP[MAXP*7]; uniform sampler2DArray uLutT,uLutM,uLutE;
struct Pl{ vec3 c; float R; vec3 bR; float HR; float bM,HM,g,H; vec3 bA; float fog; float fogH,cb,ct,cov; float h0,r0,on; int id; };
Pl getP(int i){ Pl p; int k=i*7; vec4 a=uP[k],b=uP[k+1],c=uP[k+2],d=uP[k+3],e=uP[k+4],f=uP[k+5]; p.c=a.xyz;p.R=a.w;p.bR=b.xyz;p.HR=b.w;p.bM=c.x;p.HM=c.y;p.g=c.z;p.H=c.w;p.bA=d.xyz;p.fog=d.w;p.fogH=e.x;p.cb=e.y;p.ct=e.z;p.cov=e.w;p.h0=f.x;p.r0=f.y;p.on=f.z;p.id=i; return p; }
vec2 tUV(Pl p,float h,float mu){ float Rt=p.R+p.H,Hh=sqrt(p.H*(2.*p.R+p.H)),rho=sqrt(max(0.,h*(2.*p.R+h))),r=p.R+h; float d=max(0.,-r*mu+sqrt(max(0.,r*r*mu*mu+(Rt-r)*(Rt+r)))); float a=Rt-r,b=rho+Hh; return vec2(sat((d-a)/(b-a)),sat(rho/Hh)); }
float horizon(Pl p,float h,float mu){ float r=p.R+max(h,0.),c=-sqrt(max(0.,h*(2.*p.R+h)))/r; return smoothstep(-.014,.014,mu-c); }
vec3 sunT(Pl p,float h,float mu){ h=clamp(h,0.,p.H); return textureLod(uLutT,vec3(tUV(p,h,mu),float(p.id)),0.).rgb*horizon(p,h,mu); }
vec3 skyE(Pl p,float h,float mu){ return textureLod(uLutE,vec3(sqrt(sat(mu*.5+.5)),sqrt(sat(h/p.H)),float(p.id)),0.).rgb; }
vec3 msL(Pl p,float h,float mu){ return textureLod(uLutM,vec3(mu*.5+.5,sqrt(sat(h/p.H)),float(p.id)),0.).rgb; }
void media(Pl p,float h,out vec3 sR,out float sM,out vec3 ext){ h=max(h,0.); sR=p.bR*exp(-h/p.HR); sM=p.bM*exp(-h/p.HM)+p.fog*exp(-h/p.fogH); ext=sR+sM*1.08+p.bA*max(0.,1.-abs(h-p.H*.42)/(p.H*.24)); }
float phR(float c){ return .0596831*(1.+c*c); }
float phM(float c,float g){ float a=g*g,b=1.+a-2.*g*c; float w=.119366*(1.-a)*(1.+c*c)/((2.+a)*b*sqrt(b)); float g2=.35,a2=g2*g2,b2=1.+a2-2.*g2*c; return mix(w,.0795775*(1.-a2)/(b2*sqrt(b2)),.3); }
float hAt(Pl p,float mu,float t){ float q=t*(2.*p.r0*mu+t); return p.h0+q/(p.r0+sqrt(max(0.,p.r0*p.r0+q))); }
// Entry and exit distance of the shell at height H above the reference radius.
bool shell(Pl p,float mu,float H,out float a,out float b){ float c=(p.h0-H)*(p.r0+p.R+H),B=p.r0*mu,D=B*B-c; if(D<0.) return false; D=sqrt(D); if(c<0.){ a=0.; b=B>0.?-c/(B+D):-B+D; return true; } if(B>0.) return false; a=c/(-B+D); b=-B+D; return true; }
float hitSea(Pl p,float mu,float H){ float c=(p.h0-H)*(p.r0+p.R+H),B=p.r0*mu,D=B*B-c; if(D<0.) return -1.; D=sqrt(D); if(c<0.) return B>0.?-c/(B+D):-B+D; return B>0.?-1.:c/(-B+D); }
`;
export const LUT_T = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float Rt=p.R+p.H,Hh=sqrt(p.H*(2.*p.R+p.H)); vec2 u=(vUV*vec2(256,64)-.5)/vec2(255,63); float rho=Hh*u.y,r=sqrt(rho*rho+p.R*p.R),h=rho*rho/(r+p.R); float a=Rt-r,b=rho+Hh,d=a+u.x*(b-a); float mu=d<1.?1.:clamp((Hh*Hh-rho*rho-d*d)/(2.*r*d),-1.,1.);
 vec3 s=vec3(0); for(int i=0;i<48;i++){ float t=d*(float(i)+.5)/48.; float q=t*(2.*r*mu+t),hh=h+q/(r+sqrt(r*r+q)); vec3 sR,e; float sM; media(p,hh,sR,sM,e); s+=e*d/48.; } o=vec4(exp(-s),1); }`;
export const LUT_M = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float ms=vUV.x*2.-1.,h=vUV.y*vUV.y*p.H; p.h0=max(h,1.); p.r0=p.R+p.h0; vec3 S=vec3(sqrt(1.-ms*ms),ms,0.),L=vec3(0),F=vec3(0);
 for(int i=0;i<64;i++){ float z=1.-(float(i)+.5)/32.,a=float(i)*2.399963,q=sqrt(1.-z*z); vec3 d=vec3(q*cos(a),z,q*sin(a)); float t0,t1; if(!shell(p,z,p.H,t0,t1)) continue; float g=hitSea(p,z,0.); bool hit=g>0.; if(hit) t1=g; vec3 T=vec3(1); float dt=t1/20.;
  for(int k=0;k<20;k++){ float t=(float(k)+.5)*dt,hh=hAt(p,z,t); float mm=(p.r0*ms+t*dot(d,S))/(p.R+hh); vec3 sR,e; float sM; media(p,hh,sR,sM,e); vec3 st=exp(-e*dt),sc=sR+sM; L+=T*sunT(p,hh,mm)*sc*.0795775*(1.-st)/max(e,1e-9); F+=T*sc*(1.-st)/max(e,1e-9); T*=st; }
  if(hit){ float mm=(p.r0*ms+t1*dot(d,S))/p.R; L+=T*sunT(p,0.,mm)*sat(mm)*.25/PI; } }
 L/=64.; F/=64.; o=vec4(L/(1.-min(F,vec3(.92))),1); }`;
export const LUT_E = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform int uI; void main(){ Pl p=getP(uI); float ms=vUV.x*vUV.x*2.-1.; p.h0=max(vUV.y*vUV.y*p.H,2.); p.r0=p.R+p.h0; vec3 S=vec3(sqrt(1.-ms*ms),ms,0.),E=vec3(0);
 for(int i=0;i<64;i++){ float z=sqrt((float(i)+.5)/64.),a=float(i)*2.399963,q=sqrt(1.-z*z); vec3 d=vec3(q*cos(a),z,q*sin(a)); float t0,t1; if(!shell(p,z,p.H,t0,t1)) continue; vec3 T=vec3(1),L=vec3(0); float cs=dot(d,S);
  for(int k=0;k<16;k++){ float s=(float(k)+.5)/16.,t=t1*s*s,dt=t1*2.*s/16.,hh=hAt(p,z,t); float mm=(p.r0*ms+t*cs)/(p.R+hh); vec3 sR,e; float sM; media(p,hh,sR,sM,e); vec3 st=exp(-e*dt),Ts=sunT(p,hh,mm); L+=T*(sR*phR(cs)*Ts+sM*phM(cs,.6)*Ts+(sR+sM)*msL(p,hh,mm))*(1.-st)/max(e,1e-9); T*=st; } E+=L*PI/64.; }
 o=vec4(E,1); }`;

/* ---------- clouds ---------- */
export const CLOUDMAP = HEAD + `in vec2 vUV; out vec4 o; uniform sampler3D uN3; uniform mat3 uFace; uniform float uSeed,uCov;
float f3(vec3 p,float s){ return (textureLod(uN3,p*s,0.).b-.5)*2.; }
void main(){ vec3 d=normalize(uFace*vec3(vUV*2.-1.,1.)); vec3 p=d;
 for(int i=0;i<5;i++){ vec3 c=normalize(h33(vec3(uSeed+float(i)*7.3,3.1,9.2))*2.-1.); c.y*=.6; c=normalize(c); float a=acos(clamp(dot(p,c),-1.,1.)),w=(c.y>0.?1.:-1.)*3.4*exp(-a*a*52.); float s=sin(w),q=cos(w); p=p*q+cross(c,p)*s+c*dot(c,p)*(1.-q); }
 p+=uSeed*.13; vec3 w=vec3(f3(p,.31),f3(p+3.1,.31),f3(p+7.7,.31)); vec3 q=p+w*.16; q.y*=1.5;
 float n=.5*f3(q,.27)+.32*f3(q+1.7,.71)+.19*f3(q+w*.05,1.9)+.12*f3(q,4.7)+.07*f3(q,11.3);
 float c=smoothstep(.17-uCov,.5-uCov,n); o=vec4(c,sat(.5+1.3*f3(q+5.,.43)),sat(.5+f3(p*vec3(1,2.2,1)+w*.3,.9)*.9),1); }`;
export const CLOUDFN = `
uniform samplerCube uCloudCube; uniform sampler3D uN3; uniform vec3 uWind; uniform mat3 uCloudRot;
vec3 cloudCov(vec3 pc){ return textureLod(uCloudCube,uCloudRot*pc,0.).rgb; }
// Fraction of sunlight reaching a point below (or inside) the deck.
float cloudShadow(Pl p,vec3 rel,float h){ if(p.cov<=0.) return 1.; vec3 q=rel-p.c; float r=length(q); vec3 up=q/r; float mu=dot(up,uSun); if(mu<.01) return 1.; float hc=mix(p.cb,p.ct,.3); if(h>p.ct) return 1.; float B=r*mu,c=(h-hc)*(r+p.R+hc); float t=h<hc?-c/(B+sqrt(B*B-c)):0.; vec3 s=q+uSun*t; float cv=cloudCov(s).r; if(cv<=0.) return 1.; float n=textureLod(uN3,(s+uWind)/7600.,0.).r; float d=smoothstep(1.-cv,1.-cv+.42,n); return mix(1.,.13,d*smoothstep(p.ct,p.cb,h)); }
`;
export const CLOUDS = HEAD + ATMO + CLOUDFN + `
in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 oD; uniform sampler2D uDepth,uHist,uHistD; uniform int uI,uSteps,uLSteps; uniform vec3 uCamD; uniform float uReset,uSeaOn; uniform vec2 uCR;
float dens(Pl p,vec3 q,float h,float lod,bool fine){ float f=(h-p.cb)/(p.ct-p.cb); if(f<0.||f>1.) return 0.; vec3 w=cloudCov(q); if(w.r<.01) return 0.;
 float prof=smoothstep(0.,.1,f)*smoothstep(1.,mix(.22,.6,w.g),f); vec3 s=q+uWind+uSun*0.; float n=textureLod(uN3,s/7600.,lod).r; float d=sat((n*prof-(1.-w.r)*.92)/.5); if(d<=0.) return 0.;
 if(fine){ vec3 k=textureLod(uN3,s/1350.+vec3(0,uTime*.0006,0),lod).gga; float e=mix(k.x,1.-k.x,sat(f*4.))*.42+.12*k.z; d=sat((d-e*(1.-d*.75))/(1.-e)); d*=.6+.8*f; } return d*mix(.6,1.,w.r); }
void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rd=uCZ+nd.x*uCX+nd.y*uCY; float il=1./length(rd); rd*=il; float z=textureLod(uDepth,vUV,0.).r; float tS=z>0.?uNear/z/il:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd);
 if(uSeaOn>.5){ float w=hitSea(p,mu,0.); if(w>0.) tS=min(tS,w); }
 float a0,a1,b0,b1; vec4 c=vec4(0,0,0,1); float dm=1e7; bool hb=shell(p,mu,p.cb,b0,b1),ht=shell(p,mu,p.ct,a0,a1);
 if(ht){ float t0=a0,t1=a1; if(p.h0<p.cb){ t0=b1; } else if(hb&&b0>0.){ t1=min(t1,b0); } t1=min(t1,tS); float span=p.h0>p.ct?1e6:90000.; t1=min(t1,t0+span);
  if(t1>t0&&t0<tS){ float j=ign(gl_FragCoord.xy); int N=uSteps; float L=t1-t0; bool inside=p.h0>p.cb&&p.h0<p.ct; float cs=dot(rd,uSun); float T=1.; vec3 S=vec3(0); float wd=0.,wt=0.;
   float ph=mix(phM(cs,.8)*1.05,.0795775*(1.-.09)/pow(1.09+.6*cs,1.5),.42)+.018; float s0=dot(U,uSun);
   float dtb=max(L/float(N),70.); float t=t0+dtb*j*(inside?.15:1.); 
   for(int i=0;i<N;i++){ float dt=inside?max(26.,min(L*2.*(float(i)+.6)/float(N*N),1200.)):L/float(N); if(t>t1||T<.012) break; float h=hAt(p,mu,t); vec3 q=rd*t-p.c; float lod=clamp(log2(t/22000.),0.,4.); float d=dens(p,q,h,lod,true);
    if(d>.003){ float r=p.R+h,ms=(p.r0*s0+t*cs)/r; float od=0.,ls=(p.ct-p.cb)*.055; vec3 qs=q; for(int k=0;k<uLSteps;k++){ qs+=uSun*ls; float hh=length(qs)-p.R; od+=dens(p,qs,hh,lod+.5,k<2)*ls; ls*=1.85; }
     float sg=.021; od*=sg; float f=(h-p.cb)/(p.ct-p.cb); vec3 Ts=sunT(p,h,ms); float be=max(exp(-od),.68*exp(-od*.23)*.55); float pw=mix(1.,1.-exp(-d*3.2-.25),.55);
     vec3 Li=Ts*(be*ph*2.1*pw+.034*exp(-od*.1))+skyE(p,h,ms)*(.1+.17*f)+msL(p,h,ms)*.5; float e=d*sg*dt,st=exp(-e); S+=T*Li*(1.-st); wd+=t*T*(1.-st); wt+=T*(1.-st); T*=st; }
    t+=dt; }
   if(wt>0.){ dm=wd/wt; S*=uSunCol; float mt; vec3 A=vec3(0),Ta=vec3(1); float x0,x1; if(shell(p,mu,p.H,x0,x1)){ float e=min(x1,dm); for(int k=0;k<6;k++){ float s=(float(k)+.5)/6.; float tt=x0+(e-x0)*(p.h0<p.H?s*s:s),dt=(e-x0)*(p.h0<p.H?2.*s:1.)/6.; float h=hAt(p,mu,tt); vec3 sR,ex; float sM; media(p,h,sR,sM,ex); float ms=(p.r0*s0+tt*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms),st=exp(-ex*dt); A+=Ta*((sR*phR(cs)+sM*phM(cs,p.g))*Ts+(sR+sM)*msL(p,h,ms))*(1.-st)/max(ex,1e-9); Ta*=st; } }
    S=S*Ta+A*uSunCol*(1.-T); }
   c=vec4(S,T); } }
 // temporal accumulation
 vec3 rel=rd*min(dm,5e6)+uCamD; vec4 pc=uPVP*vec4(rel,1); vec2 pu=pc.xy/pc.w*.5+.5; vec4 h=c; float a=1.;
 if(uReset<.5&&pc.w>0.&&all(greaterThan(pu,vec2(.002)))&&all(lessThan(pu,vec2(.998)))){ h=textureLod(uHist,pu,0.); float hz=textureLod(uHistD,pu,0.).g; a=.075; if(abs(log2(max(hz,1.)/max(tS,1.)))>.9&&min(hz,tS)<60000.) a=.5; float mv=length((pu-vUV)*uCR); a=mix(a,.22,sat(mv/24.)); a=max(a,sat(abs(h.a-c.a)-.55)*.3); }
 if(any(isnan(h))||any(isinf(h))) a=1.; if(any(isnan(c))||any(isinf(c))) c=vec4(0,0,0,1); o=mix(h,c,a); oD=vec4(dm,min(tS,1e9),0,1); }`;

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
vec3 h32(vec2 p){ vec2 a=h22(p),b=h22(p.yx+17.3); return vec3(a,b.x); }
vec3 vegCol(float mo,float n,float n2){ return mix(mix(cG2,cG1,smoothstep(.22,.5,mo+n*.25)),cG0,smoothstep(.42,.8,mo+n2*.35)); }
// x rock, y veg, z sand, w snow
vec4 groundW(float slope,float h,float mo,float te,float n){ float sn=smoothstep(uMatA.x+.06,uMatA.x-.06,te+n*.12)*smoothstep(.62,.38,slope+n*.1); float rk=smoothstep(.2,.36,slope+n*.12+.16*smoothstep(700.,1900.,h+n*500.)); float sa=max(smoothstep(uMatA.z+2.5,uMatA.z-.5,h+n*2.5),uMatB.y); float ve=uMatB.x*smoothstep(.0,.34,mo+n*.22)*(1.-sa); return vec4(rk*(1.-sn),ve*(1.-rk)*(1.-sn),sa*(1.-rk)*(1.-sn),sn); }
`;
export const TERRAIN_FS = HEAD + GROUND + `
in vec3 vRel; in vec2 vG,vUVm,vUVa; flat in int vL; flat in vec3 vT; in float vH,vM; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform sampler2DArray uNrm,uMsk,uDet; uniform vec3 uPC; uniform float uId,uGas,uCan; uniform sampler3D uN3; uniform vec4 uGasP;
// Hand-picked mip level, nearer to the short side of the footprint: several times cheaper than explicit gradients, and the temporal filter cleans up the rest.
vec4 S0(float l,vec2 u,vec2 dx,vec2 dy){ float a=dot(dx,dx),b=dot(dy,dy); return textureLod(uDet,vec3(u,l),max(0.,.36*log2(max(min(a,b),1e-12))+.14*log2(max(max(a,b),1e-12))+8.6)); }
// The same, shifted by an offset that changes from place to place, so no tile ever stands next to its own copy.
vec2 jo; vec4 S(float l,vec2 u,vec2 dx,vec2 dy){ return S0(l,u+jo,dx,dy); }
vec4 tri(float l,vec3 p,vec3 w,vec3 dx,vec3 dy,float s,inout vec3 nn,float k){ vec4 r=vec4(0); vec3 n=vec3(0); vec4 a;
 if(w.z>.02){ a=S(l,p.xy*s,dx.xy*s,dy.xy*s); r+=a*w.z; n.xy+=(a.xy*2.-1.)*w.z; } if(w.x>.02){ a=S(l,p.yz*s,dx.yz*s,dy.yz*s); r+=a*w.x; n.yz+=(a.xy*2.-1.)*w.x; } if(w.y>.02){ a=S(l,p.xz*s,dx.xz*s,dy.xz*s); r+=a*w.y; n.xz+=(a.xy*2.-1.)*w.y; } nn+=n*k; return r; }
void gas(vec3 d,vec3 up){ vec3 ax=uGasP.xyz; float y=dot(up,ax); vec3 t=normalize(cross(ax,up)+1e-5),q=up; float a=uTime*.0006; vec3 w=vec3(0); q+=.02*(textureLod(uN3,up*1.7+a,0.).rgb-.5); float sh=sin(y*37.)*.5+sin(y*13.+2.)*.7; vec3 s=vec3(q-ax*y)*.55+ax*y*7.; s+=t*sh*.05;
 float n=textureLod(uN3,s*vec3(1.)+vec3(a),0.).b,n2=textureLod(uN3,s*2.7+n*.35,0.).b,n3=textureLod(uN3,s*8.+n2*.5,0.).b,n4=textureLod(uN3,s*23.+n3*.4,0.).g; float yy=y+(n-.5)*.09+(n2-.5)*.045+(n3-.5)*.016; float b=.5+.5*sin(yy*24.+sin(yy*9.)*2.),b2=.5+.5*sin(yy*61.+1.); vec3 sp=normalize(vec3(.55,-.32,.77)); float sd=length((up-sp)*vec3(1.,1.9,1.)); float st=smoothstep(.17,.05,sd+(n3-.5)*.06);
 vec3 c=mix(cG0,cG1,smoothstep(.25,.75,b)); c=mix(c,cG2,.75*smoothstep(.55,.95,b2+(n2-.5)*.8)); c=mix(c,cR0,.65*smoothstep(.62,.9,1.-b+(n3-.5))); c=mix(c,cR0*1.1,st*.8); c*=.8+.45*n3+.18*(n4-.5); c=mix(c,cG0*.6,smoothstep(.72,.98,abs(y))*.6); o0=vec4(sqrt(c),.95); o1=vec4(up*.5+.5,1.); o2=vec4(0,0,1.,uId); }
void main(){ vec3 up=normalize(vRel-uPC); if(uGas>.5){ gas(vRel,up); return; }
 vec2 g=(vG+.5)/65.; vec3 N=texture(uNrm,vec3(g,vL)).xyz*2.-1.; if(vM>.01){ float e=1.2/65.*vM; N=N+.8*vM*((texture(uNrm,vec3(g+vec2(e,e),vL)).xyz+texture(uNrm,vec3(g-vec2(e,e),vL)).xyz+texture(uNrm,vec3(g+vec2(e,-e),vL)).xyz+texture(uNrm,vec3(g-vec2(e,-e),vL)).xyz)*2.-4.); } N=normalize(N);
 vec4 M=texture(uMsk,vec3(g,vL)); float slope=1.-dot(N,up),dist=length(vRel); vec3 T=normalize(vT-up*dot(vT,up)),B=cross(up,T);
 // which world this is, read from its material settings
 bool dune=uMatB.y>.5,ice=uMatA.x>.5,ember=uMatB.z>.5,bare=uMatA.x<-.5&&!dune; float lumi=cGlow.x+cGlow.y+cGlow.z;
 vec3 p=vec3(vUVm,vH),dx=dFdx(p),dy=dFdy(p); vec3 ln=vec3(dot(N,T),dot(N,B),dot(N,up)),w=pow(abs(ln),vec3(5.)); w.z*=2.2; w/=w.x+w.y+w.z;
 float lf=clamp(log2(max(dist,14.)/14.)/3.,0.,4.),l0=floor(lf),fb=smoothstep(.15,.85,lf-l0); float s0=.25*exp2(-3.*l0),s1=s0*.125; if(l0>3.5) fb=0.; else if(l0<.5) fb=max(fb,.34);
 // broad variation first, so material edges break up at every scale; it also picks the offset of every finer pattern, with a dithered edge
 vec4 m1=S0(1.,vUVm/256.,dx.xy/256.,dy.xy/256.),m2=S0(4.,vUVm/2048.+.3,dx.xy/2048.,dy.xy/2048.),m3=S0(0.,vUVm/8192.+.1,dx.xy/8192.,dy.xy/8192.); float qi=floor((dune||ice?m2.w*13.+m3.w*9.:textureLod(uDet,vec3(vUVm.yx/431.,4.),3.).w*17.+m2.w*7.)+(ign(gl_FragCoord.xy+7.)-.5)*.5); jo=h22(vec2(qi*1.3+2.,qi*2.7+5.)); vec4 m0=fract(qi*.5)>.25?S(1.,vUVm.yx/38.,dx.yx/38.,dy.yx/38.):S(1.,mat2(.8,.6,-.6,.8)*vUVm/61.,dx.xy/61.,dy.xy/61.); float n1=m1.w-.5,n2=m2.w-.5,n3=m3.w-.5,n0=m0.w-.5; float n=n1*.7+n2*.9;
 float far1=smoothstep(30.,900.,dist),nearK=smoothstep(420.,60.,dist); vec4 W=groundW(slope+n0*.05*nearK,vH+n0*1.6*nearK,M.y,M.z,n+n0*.45*nearK); float soil=sat(1.-dot(W,vec4(1)));
 vec3 dn=vec3(0); vec4 D=vec4(0),a; float hR=0.;
 #define LAY(id,wt,nk) if(wt>.01){ vec3 q=vec3(0); a=tri(id,p,id<.5?w:vec3(0,0,1),dx,dy,s0,q,1.); if(fb>.01){ vec3 q2=vec3(0); vec4 a2=tri(id,p,id<.5?w:vec3(0,0,1),dx,dy,s1,q2,1.); a=mix(a,a2,fb); q=mix(q,q2,fb); } D+=a*wt; dn+=q*wt*nk; if(id<.5) hR=a.z; }
 float beach=dune?1.:.5; LAY(0.,W.x,mix(1.35,.7,far1)) LAY(1.,W.y,mix(.5,.42,far1)) LAY(2.,W.z,mix(.62,.14,far1)*beach) LAY(3.,W.w,mix(.5,.2,far1)) LAY(4.,soil,mix(bare?.95:.62,bare?.4:.16,far1))
 if(bare&&dist<700.){ float cw=15.,pw=(length(dx.xy)+length(dy.xy)); for(int i=0;i<4+(uGas>9.?1:0);i++,cw*=.31){ if(cw<pw*6.) break; vec2 q=vUVm/cw+float(i)*7.3,ic=floor(q),f=q-ic; vec3 h=h32(ic+31.7*float(i)); if(h.z>.42) continue; float R=.07+.75*h.z*h.z+.1*h.x*h.z,d=length(f-.5-(h.xy-.5)*.4)/R*(1.+.5*n0); if(d>1.7) continue; vec2 u=(f-.5-(h.xy-.5)*.4)/(R*max(d,.05)); float s=d<1.05?1.15*d*d*smoothstep(1.05,.8,d):-.6*(1.7-d)/.65*smoothstep(1.05,1.2,d),k=(.45+.55*fract(h.z*71.))*smoothstep(cw,cw*.3,pw*9.)*smoothstep(1.7,1.4,d); dn-=vec3(u*s*k*.95,0.); D.w+=k*(d<1.?-.12:.16*(1.7-d)); } }
 // rock: beds of different hardness, warped and faulted; hard beds stand out and catch the light
 vec3 rock=cR0; float ledge=0.; if(W.x>.01||ember){ float hS=vH+n1*16.+n2*64.+n3*160.,dh=length(vec2(dFdx(hS),dFdy(hS)))+1e-4; vec2 d1=vec2(dh/110.,0),d2=vec2(dh/17.,0); vec4 b1=S0(1.,vec2(hS/110.,.13+n3*.1),d1,d1),b2=S0(0.,vec2(hS/17.,.61+n2*.2),d2,d2); vec2 hv=w.x>w.y?p.yz:p.xz,hx=w.x>w.y?dx.yz:dx.xz,hy=w.x>w.y?dy.yz:dy.xz; const vec2 sv=vec2(1./9.,1./80.); vec4 sk=S(1.,hv*sv,hx*sv,hy*sv);
  float k=uMatA.w,b=.5+(b1.w-.5)*1.7+(b2.w-.5)*1.1,st=mix(D.w,b,sat(k*1.25)); rock=mix(cR0,cR1,sat(st+(D.w-.5)*.8+n3*.5)); if(dune){ rock=mix(rock,cSand*1.05,smoothstep(.56,.66,b1.w)*.75); rock=mix(rock,cR0*vec3(.62,.5,.55),smoothstep(.44,.36,b1.w+n0*.05)*.8); }
  ledge=k*smoothstep(.12,.45,slope)*(1.-.75*smoothstep(1.5e3,1.4e4,dist)); dn.z+=((b1.x-.5)*2.2+(b2.x-.5)*2.6)*ledge*W.x; rock*=.62+.7*hR; rock*=mix(1.,.72+.56*sk.w,smoothstep(.2,.5,slope)); rock*=1.-.35*ledge*smoothstep(.52,.36,b2.z); }
 float iceK=0.; if(ice){ // cliffs near the coast are the broken edge of the ice sheet
  iceK=smoothstep(520.,260.,vH+n2*260.+n1*90.)*W.x; vec2 q=vec2(vH+n1*9.,vUVm.x+vUVm.y)/vec2(14.,90.); vec4 i1=S0(3.,q,vec2(dx.z,dx.x)/vec2(14.,90.),vec2(dy.z,dy.x)/vec2(14.,90.)); vec2 hc=w.x>w.y?p.yz:p.xz,hx=w.x>w.y?dx.yz:dx.xz,hy=w.x>w.y?dy.yz:dy.xz; vec4 cr=S(0.,hc/vec2(13.,46.),hx/vec2(13.,46.),hy/vec2(13.,46.)); float dp=sat(.3+(i1.w-.5)*2.6+(hR-.4)*.6+(cr.z-.45)*1.1); rock=mix(rock,mix(vec3(.04,.24,.4),vec3(.62,.84,.93),dp),iceK); dn*=mix(1.,.55,iceK); dn+=(w.x>w.y?vec3(0,cr.x-.5,(cr.y-.5)*.5):vec3(cr.x-.5,0,(cr.y-.5)*.5))*2.2*iceK; }
 // living ground; close by, one more sample gives blades, leaves and grit at their true size
 float gk=smoothstep(17.,4.,dist)*(W.y+soil)*step(.02,uMatB.x); vec4 gd=vec4(.5); if(gk>.01){ const mat2 g1=mat2(.74,.53,-.53,.74),g2=mat2(.47,-1.13,1.13,.47); vec2 wq=vUVm+(D.xy-.5)*.35; gd=mix(S(1.,g1*wq,g1*dx.xy,g1*dy.xy),S(1.,g2*wq,g2*dx.xy,g2*dy.xy),smoothstep(.4,.6,D.w+n0*.9)); D.w=sat(D.w+(gd.w-.5)*.75*gk); D.z=mix(D.z,gd.z,.5*gk); dn+=vec3((gd.xy*2.-1.)*.6*gk,0.); }
 vec3 veg=vegCol(M.y,n1+(D.w-.5)*.5+n0*.3,n2); float fr=M.x*uMatB.x*(1.-W.x),f0=smoothstep(10.,85.,dist); { float thatch=smoothstep(.2,.7,W.y); vec3 floor_=mix(cSoil*vec3(.4,.46,.48),veg*.52,.55+.45*D.w); floor_=mix(floor_,mix(cG0,cG1,gd.w)*vec3(.5,.56,.44),thatch*smoothstep(.36,.6,D.w-n0*.6)*.75); floor_=mix(floor_,mix(cSoil*vec3(.52,.56,.6),cG2*.26+cL1*.05,.15+.6*smoothstep(.46,.62,gd.w)*gk+.2*m0.w)*(.45+.7*D.w),fr*smoothstep(.55,.74,D.w+n0*.8)*.6); floor_*=mix(1.,(.5+.9*gd.z)*(1.-.22*thatch),gk); veg=mix(floor_,veg*(.6+.62*D.w),max(f0,.25*(1.-thatch))); float pk=S(4.,vUVm/97.+.2,dx.xy/97.,dy.xy/97.).w-.5; veg*=1.+f0*(.75*n0+.55*pk); veg=mix(veg,mix(cG2,cSoil,.25)*(.75+.5*m0.w),f0*smoothstep(.0,.34,pk+n1*.6+n0*.35)*.38); { float sw=(dist*(.75+.5*ign(gl_FragCoord.xy+3.))<130.?S0(1.,vUVm.yx/71.,dx.yx/71.,dy.yx/71.):S(1.,vUVm.yx/71.,dx.yx/71.,dy.yx/71.)).w,tall=smoothstep(.36,.72,sw+n1*.5+n0*.12)*(1.-uMatB.y),hol=smoothstep(.62,.38,M.w)+n2*.8; veg=mix(veg,cG2*vec3(1.12,.98,.78)*(.62+.5*sw+.3*n0),f0*tall*.4); veg*=mix(vec3(1.14,1.05,.8),vec3(.74,.9,.86),sat(.5+hol*.5-n1*.9))*(1.+.2*n1); } float gu=S0(1.,vUVm/64.-uTime*vec2(.035,.021)*uGasP.x,dx.xy/64.,dy.xy/64.).w; veg*=1.+(gu-.5)*.42*smoothstep(12.,60.,dist)*smoothstep(520.,160.,dist); veg*=mix(vec3(1),vec3(1.08,1.,.86),f0*.6)*mix(1.,.34+1.5*D.z,f0*.85); }
 if(uMatB.x>.5){ // sweeps of flowers, in the same places and colours as the ones drawn close by, then low scrub too small and too many to draw one by one
  float fl=smoothstep(.53,.68,m1.w+n2*.5)*smoothstep(.1,.4,W.y)*(1.-.8*fr)*smoothstep(8.,45.,dist),dt=smoothstep(.5,.72,S(1.,vUVm/7.,dx.xy/7.,dy.xy/7.).w),fz=(S0(4.,vUVm.yx/210.+.4,dx.yx/210.,dy.yx/210.).w-.5)*2.4; vec3 fc=mix(cL1,uCol[13],smoothstep(.42,.58,.5+fz)); fc=mix(fc,vec3(.9,.87,.78),smoothstep(.55,.7,m0.w)*.5); veg=mix(veg,fc*(.75+.5*dt),fl*mix(.75*dt,.16+.5*smoothstep(.4,.62,m0.w),smoothstep(70.,500.,dist)));
  vec4 sc=S(4.,vUVm/46.+.13,dx.xy/46.,dy.xy/46.); float zn=smoothstep(-.06,.1,n2*.8+n0*.5-n1*.25)*f0*W.y*(1.-fr)*(1.-.7*fl),k=smoothstep(.46,.54,sc.z)*zn; vec3 sb=mix(cL0*.62,mix(cG2,cL1,.35)*.6,smoothstep(.45,.62,sc.w)); veg=mix(veg,sb*(.3+1.5*smoothstep(.46,.72,sc.z)),k*.9); veg*=1.-.35*zn*smoothstep(.44,.5,sc.z)*(1.-k); dn+=vec3((sc.xy*2.-1.)*1.8*k,0.); }
 { vec4 hp=S(4.,vUVm.yx/530.+.7,dx.yx/530.,dy.yx/530.); float hk=smoothstep(.5,.72,hp.w+n0*.4+n2*.3)*smoothstep(.36,.6,S(4.,vUVm/13.,dx.xy/13.,dy.xy/13.).z*.6+m0.w*.45+.12*smoothstep(200.,900.,dist))*(1.-.8*fr)*f0*smoothstep(.1,.5,W.y); vec3 he=mix(mix(cL1,cSoil,.7),vec3(.095,.06,.105),.72)*(.5+.9*m0.w); veg=mix(veg,he,hk*.72); } // heath in clumps
 float cano=fr*smoothstep(uCan*.72,uCan,dist);
 if(cano>.01){ vec4 cr=S(4.,vUVm/118.,dx.xy/118.,dy.xy/118.),c2=S(1.,vUVm.yx/71.+.37,dx.yx/71.,dy.yx/71.); float hh=max(cr.z,c2.z*.92),de=smoothstep(9000.,1500.,dist); vec3 lf=mix(cL0,cG1,smoothstep(.45,.75,cr.w+n2*.7)*.6)*.8; if(lumi>0.) lf=mix(lf,cL1*.7,smoothstep(-.25,.2,n2+n1*.5+c2.w-.5)*.85); lf=mix(lf,uCol[13],smoothstep(.5,.7,c2.w*.4+n0*.5+m1.w*.4+n2*.6)*.5); lf*=mix(.62,.22+1.15*smoothstep(.15,.6,hh),de); veg=mix(veg,lf*.8,cano); dn+=vec3(((cr.xy+c2.yx)-1.)*1.5*cano*de,0.); }
 vec3 snd=cSand*(.72+.56*D.w)*(1.+n2*.35+n0*.12); if(dune) snd=mix(snd,mix(cR1,cSand,.4)*(.75+.5*D.w),smoothstep(.0,.3,n1*.8+n2)*.55);
 if(W.z>.01&&dist<(dune?900.:90.)){ // wind and wave ripples: long back, short steep face, forking where the wind wavers; the small ones ride on waves of coarse sand
  float px=length(dx.xy)+length(dy.xy); vec2 rp=vec2(0); float gr=0.;
  for(int i=0;i<(dune?2:1);i++){ vec2 k=i==0?vec2(5.,1.):vec2(.375,-.125); float f=length(k),wt=smoothstep(.45,.12,px*f)*(dune?(i==0?.8:.5):.55); if(wt<.02) continue; float ph=dot(vUVm,k)+(i==0?D.w*.45+m0.w*11.+m1.w*37.:m0.w*2.6+m1.w*7.),t=fract(ph),cr=smoothstep(0.,.62,t)*smoothstep(1.,.78,t),am=wt*(.15+.85*smoothstep(-.2,.25,n1+n0*.6+(D.w-.5)*.3)); rp+=k/f*(t<.66?-.2*sin(t/.66*PI):.46*sin((t-.66)/.34*PI))*am; gr+=(cr-.5)*am*.13; }
  dn+=vec3(rp*W.z,0.); snd*=1.+gr; }
 vec3 sno=cSnow*vec3(.88,.96,1.04)*(.8+.24*D.w+.12*n0); if(ice&&W.w>.01){ vec4 z1=S(3.,vUVm.yx/23.,dx.yx/23.,dy.yx/23.),z2=S(2.,vUVm/71.+z1.xy*.1,dx.xy/71.,dy.xy/71.); float zk=W.w*smoothstep(900.,60.,dist); dn+=vec3(((z1.yx-.5)*1.1+(z2.xy-.5)*.9)*zk,0.); sno*=mix(1.,.72+.56*z2.z,zk*.55); sno=mix(sno,vec3(.5,.76,.93),.4*smoothstep(.0,-.22,n0+n1*.6)*smoothstep(.62,.3,z2.z)); } vec3 soi=mix(cSoil,cG2,.22+n2*.6+n0*.3)*(.5+D.w); if(uMatB.x>.3) soi*=vec3(.6,.7,.82)*mix(1.,.55+.8*gd.z,gk);
  if(uMatB.x>.5) soi=mix(soi,mix(cG0,cG1,.3+gd.w*.4)*(.3+.6*D.w),.8*smoothstep(.4,.62,D.w*.7+m0.w*.35+n1*.5+(M.y-.4)*.4)); // moss creeps over bare soil
  if(ember){ vec2 cu=vUVm+vec2(m2.w,m1.w)*9.; vec4 cl=S(0.,cu/19.,dx.xy/19.,dy.xy/19.),rp=S(0.,cu.yx/4.3+.3,dx.yx/4.3,dy.yx/4.3); const mat2 r7=mat2(.8,.6,-.6,.8); vec4 cf=S(0.,r7*cu/147.,r7*dx.xy/147.,r7*dy.xy/147.); float fk=smoothstep(40.,320.,dist); cl.zw=mix(cl.zw,cf.zw,fk*.88); rp.zw=mix(rp.zw,vec2(.62,.5),fk*.8); float nk=smoothstep(260.,40.,dist),pt=smoothstep(.35,.65,cl.w+n0*.5+n1*.35*fk),ash=smoothstep(.02,.16,n1*.8+n0*.5+(M.w-.5)*.5); float cn=smoothstep(3.,26.,dist); dn=mix(dn,dn*.35+vec3((cl.xy*2.-1.)*mix(.55,1.5,cn)+(rp.xy*2.-1.)*mix(1.3,.8,cn),0.),nk*(1.-.7*ash)); soi=mix(vec3(.011,.012,.015),mix(vec3(.05,.052,.058),cR1,.35),pt*.7+.3*rp.w)*(.35+1.1*smoothstep(.2,.6,cl.z))*(.5+.8*rp.z)*(.7+.6*D.w); soi=mix(soi,vec3(.105,.1,.096)*(.75+.5*D.w),ash*.6); } // broken plates of cooled crust, and drifts of pale ash between them
  vec3 c=rock*W.x+veg*W.y+snd*W.z+sno*W.w+soi*soil;
 float cav=M.w; c*=mix(.7,1.2,smoothstep(.25,.75,1.-cav)); if(bare) c=mix(c,c*vec3(1.62,1.6,1.56)+.02,sat(M.x*(.7+.6*D.w+n0))); float ro=mix(.92,.5,W.w); if(ember) ro=mix(ro,.64,soil*smoothstep(.09,.03,c.r));
 // wet shore, and standing water in the hollows of low flat ground
 float wet=smoothstep(2.2,.1,vH+n0*1.5)*uGasP.w,pud=uGasP.w*smoothstep(7.,1.5,vH)*smoothstep(.035,.008,slope)*(W.z+soil)*smoothstep(.02,-.1,n0+(D.z-.42)*.35); c*=mix(1.,.45,max(wet,pud*.8)); ro=mix(ro,.36,wet); ro=mix(ro,.07,pud); dn*=1.-.92*pud; ro=mix(ro,.2,iceK*(1.-.5*D.w));
 float em=0.;
 if(ember){ // cooled crust over fire: long rifts, finer cracks beside them, only where the ground is hot
  float px=(length(dx.xy)+length(dy.xy))*.5,l=log2(max(px,.02)/.45); vec4 wv=S(4.,vUVm/9.,dx.xy/9.,dy.xy/9.),wu=S(1.,vUVm/2.3,dx.xy/2.3,dy.xy/2.3); vec3 q=vec3(vUVm/62.+(wv.xy-.5)*.034+(wv.w-.5)*.05+(wu.xy-.5)*.007,.31); float a1=textureLod(uN3,q,max(0.,l)).b,a2=textureLod(uN3,vec3(vUVm/15.6+a1*.6,.7),max(0.,l+2.)).b,v1=abs(a1-.5),v2=abs(a2-.5); float heat=smoothstep(.02,.24,n2*.9+n1*.35+smoothstep(26.,2.,vH)*.35-smoothstep(120.,620.,vH)*.5),wd=.006+px*.0016; float r1=smoothstep(wd*3.2,wd*.4,v1)*min(1.,.02/wd),r2=smoothstep(.02+px*.006,.002,v2)*smoothstep(.12,.0,v1)*smoothstep(2.5,.4,px); em=max(r1*(1.-.62*mix(smoothstep(.46,.58,wv.z+(wu.w-.5)*.35),.45,smoothstep(.25,1.2,px))),r2*.75)*heat*(.5+.7*wu.w)*(1.-.6*W.x); em=mix(em,heat*.5*mix(smoothstep(.47,.66,m1.w*.6+m2.w*.4+n0*.2),.16,smoothstep(4.,14.,px)),smoothstep(1.2,5.,px)); c*=1.-.55*heat*smoothstep(.1,.0,v1); c=mix(c,mix(cSea0,cSea1,em*em*.6),smoothstep(.05,.5,em)); em=max(em,.2*heat*smoothstep(.05,.0,v1)); c+=cSea0*.05*heat*smoothstep(.09,.0,v1); ro=mix(ro,.62,1.-heat);
   float sk=smoothstep(.0,.2,M.x)*(.6+.8*D.w)+.55*smoothstep(13.,1.,vH)*(.4+heat)+.42*smoothstep(70.,2.,vH)*D.z; c+=cSea0*.035*sk; em=max(em,.13*sk); // ground near the fire takes on its light
   float lv=smoothstep(.27,.7,M.x+(wv.w-.5)*.4*smoothstep(2.,.4,px)*step(.21,M.x)); if(lv>0.){ float pl=smoothstep(.015,.15,v1+(wu.z-.5)*.05)*smoothstep(.0,.07,v2),ho=lv*mix(.42+.62*smoothstep(.32,.62,m1.w*.6+m0.w*.4)*smoothstep(.2,.9,lv),mix(1.,.2+.25*wv.z,pl*smoothstep(.55,1.,lv)),smoothstep(12.,2.,px)); c=mix(c,mix(cR0*.5,mix(cSea0,cSea1,ho*ho*.75),smoothstep(.12,.5,ho)),lv); em=max(em,ho); dn+=vec3((wv.xy-.5)*1.6*lv*pl,0.); } // streams from the fire mountains: rafts of crust on running lava
  }
 else if(lumi>0.){ // threads of light under the moss, faint by day
  float px=(length(dx.xy)+length(dy.xy))*.5; vec3 q=vec3(vUVm/21.,.4); float a1=textureLod(uN3,q,max(0.,log2(max(px,.01)*6.))).b,a2=textureLod(uN3,vec3(vUVm/5.3+a1,.8),max(0.,log2(max(px,.01)*24.))).b; float v=smoothstep(.02+px*.01,.0,abs(a1-.5))+.6*smoothstep(.035+px*.03,.0,abs(a2-.5))*smoothstep(.14,.02,abs(a1-.5)); em=v*(W.y+soil)*smoothstep(-.12,.2,n1+n2)*.42*smoothstep(420.,40.,dist); c=mix(c,cGlow*.8,em*1.6); em=max(em,.1*(W.y+soil)*smoothstep(-.35,.3,n1+n0*.6+n2*.5)); } // the moss itself has a shine that only shows at night
 vec3 dN=T*dn.x+B*dn.y+up*dn.z; vec3 F=normalize(N+(dN-N*dot(dN,N))*1.05);
 if(W.w>.5&&dist<40.){ vec2 q=floor(vUVm*70.); float h=h12(q); if(h>.986){ F=normalize(F+(vec3(h22(q),fract(h*997.))-.5)*.5); ro=.26; c=min(c*1.25,vec3(.98)); } } // snow crystals
 o0=vec4(sqrt(sat(c)),ro); o1=vec4(F*.5+.5,W.y>.4?.3334:0.); o2=vec4(em,0,mix(.5,1.,smoothstep(.0,.6,1.-cav+.25)*(.55+.45*D.z)),uId); }`;

/* ---------- props, grass, bodies ---------- */
// Glow byte of a vertex: 1 bark, 2 twig card, 3 clump that faces the viewer, more = real glow. uLeafK: atlas layer, autumn, shape variety, detail scale.
export const PROP_VS = (shadow, inst) => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aE;
${inst ? 'layout(location=4) in vec4 iP; layout(location=5) in vec4 iR; uniform vec3 uPC; uniform float uFade,uWindS; uniform vec4 uPush,uLeafK;' : 'uniform mat4 uModel; uniform mat4 uBones[16]; uniform float uSkin;'}
${shadow ? 'uniform mat4 uSMat; out vec3 vCard;' : 'out vec3 vRel,vN,vO; out vec4 vC,vE; flat out float vS;'}
void main(){ vec3 p=aP,n=aN,rel;
 ${inst ? `bool puff=abs(aC.a*255.-3.)<.4; vec3 up=normalize(iP.xyz-uPC); vec3 t=normalize(abs(up.y)<.9?vec3(up.z,0.,-up.x):vec3(0.,-up.z,up.y)),b=cross(up,t); float c=cos(iR.x),s=sin(iR.x); vec3 X=t*c+b*s,Z=cross(X,up); float sc=iP.w*smoothstep(uFade,uFade*.86,length(iP.xyz)),h1=fract(iR.y*7.);
 p.xz*=.88+.24*h1+uLeafK.z*(h1-.45)*.5; p.xz+=uLeafK.z*(vec2(fract(iR.y*31.),fract(iR.y*57.))-.5)*.36*p.y*p.y; vec3 q=X*p.x+up*p.y+Z*p.z; rel=iP.xyz+q*sc; n=X*n.x+up*n.y+Z*n.z; float fl=(puff?.3:aE.x)*sc*uWindS; float ph=dot(iP.xyz-uPC,vec3(.043,.031,.037)); vec3 wd=t*.8+b*.6; float gu=.6+.4*sin(uTime*.45+ph*.6); fl=min(fl,.8+.35*fl); rel+=wd*fl*.075*gu*(sin(uTime*.95+ph+p.y*2.)+.22*sin(uTime*2.3+ph*3.+p.x*7.)); rel+=up*fl*.007*sin(uTime*3.7+ph*7.+p.x*14.+p.z*11.);
 if(puff){ vec3 D=normalize(${shadow ? 'vec3(uSMat[0].z,uSMat[1].z,uSMat[2].z)' : 'rel'}),R=normalize(cross(D,up+b*.03)),U=cross(R,D); vec2 k=aE.zw*2.-1.; float w=fract(dot(aP,vec3(91.7,37.3,53.1))+iR.y); if(w>.5) k.x=-k.x; if(fract(w*2.)>.5) k=vec2(k.y,-k.x); vec3 o=R*k.x+U*k.y; rel+=o*aE.x*.5*sc; n=normalize(n+o*.75${shadow ? '' : '-D*.2'}); }` : `if(uSkin>.5){ mat4 B=uBones[int(aE.x*16.)]; p=(B*vec4(p,1)).xyz; n=mat3(B)*n; } rel=(uModel*vec4(p,1)).xyz; n=mat3(uModel)*n;`}
 ${shadow ? 'gl_Position=uSMat*vec4(rel,1); vCard=vec3(aE.zw,aC.a);' : `vRel=rel; vN=n; vC=vec4(aC.rgb*aC.rgb,aC.a); vE=aE; vO=aP; vS=${inst ? 'iR.y' : '0.'}; gl_Position=uVP*vec4(rel,1);`} }`;
export const PROP_FS = HEAD + `
in vec3 vRel,vN,vO; in vec4 vC,vE; flat in float vS; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uGlow,uPanel,uNight,uDetS; uniform vec4 uTint,uLeafK; uniform sampler2DArray uDet,uLeaf;
void main(){ vec3 N=normalize(vN); vec3 V=-normalize(vRel); if(vE.y<.05&&dot(N,V)<-.2) N=-N; float kd=vC.a*255.,h1=fract(vS*13.7),h2=fract(vS*5.3); vec3 c=vC.rgb*(.8+.4*h1); c=mix(c,c.gbr,.09*(h2-.5)); if(kd>1.5&&kd<3.5) c*=mix(vec3(1.13,1.,.8),vec3(.84,.96,1.06),fract(vS*3.1)); float ro=vE.z,me=vE.w,ao=1.,em=vC.a*uGlow;
 if(kd>.5&&kd<3.5){ em=0.; me=0.; vec2 u=vE.zw; if(kd<1.5) u*=vec2(3.,1.28*4.); vec2 ux=dFdx(u),uy=dFdy(u); float dt=ux.x*uy.y-ux.y*uy.x,sg=dt<0.?-1.:1.; vec3 Px=dFdx(vRel),Py=dFdy(vRel),T=normalize((Px*uy.y-Py*ux.y)*sg+1e-9),B=normalize((Py*ux.x-Px*uy.x)*sg+1e-9);
  if(kd<1.5){ // bark: long furrows round the limb
   vec4 d=texture(uDet,vec3(u,0.)),e=texture(uDet,vec3(u*vec2(3.,2.3)+.37,4.)); ro=.9; float g=d.z*.7+e.z*.5,fg=smoothstep(.2,.85,g); c*=(.2+1.1*fg+.25*g)*(.62+.76*d.w); N=normalize(N+T*((d.x-.5)*3.4+(e.x-.5)*1.3)+B*((d.y-.5)*1.3+(e.y-.5)*.8)); ao=.25+.95*fg; }
  else { vec4 t=texture(uLeaf,vec3(u,kd>2.5?2.:uLeafK.x),-1.); float lod=max(0.,.5*log2(max(dot(ux,ux),dot(uy,uy))*262144.+1e-6)-1.); if(t.a*(1.+lod*.24)<.4+.16*ign(gl_FragCoord.xy)) discard;
   float fd=smoothstep(6.,1.5,lod),yg=smoothstep(.5,.85,t.x*.55+t.y*.45); ro=.52; float au=max(uLeafK.y,0.)*smoothstep(.6,1.,h2),mx=max(c.r,c.g); c=mix(c,vec3(mx*1.3,mx*.62,c.b*.5),au*.75); float sh=.3+1.35*t.z; if(kd>2.5) sh*=.42+1.05*smoothstep(.12,.75,t.z); c*=mix(.95,sh,mix(.75,1.,fd)); c=mix(c,c*vec3(1.45,1.16,.62),yg*mix(.25,.6,fd)); N=normalize(N+(T*(t.x*2.-1.)+B*(t.y*2.-1.))*mix(.5,1.25,fd)); ao=mix(.9,.4+.85*t.z,fd);
   float gk=smoothstep(1.,2.4,lod)*(kd>2.5?1.:.85); if(gk>.01){ vec2 q=u*512./(2.6*exp2(floor(lod))); q+=.35*sin(q.yx*1.7); vec3 r=h33(vec3(floor(q),vS*91.)); c*=mix(1.,.5+1.02*r.x*r.x+.34*r.y,gk*.85); N=normalize(N+(r-.5)*1.1*gk); } } } // leaves too small for the texture: grain that stays the size of a leaf on screen
 else if(uPanel>.5){ vec3 q=vO*vec3(1.15,1.15,.72); vec3 an=abs(normalize(cross(dFdx(vO),dFdy(vO)))); vec2 u=an.x>an.y&&an.x>an.z?q.zy:an.y>an.z?q.zx:q.xy; vec2 id=floor(u*1.6+vec2(0,.37*floor(u.x*1.6))),f=fract(u*1.6+vec2(0,.37*floor(u.x*1.6))); float w=fwidth(u.x*1.6)+fwidth(u.y*1.6); float ln=smoothstep(.018+w,.012,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); if(em<.05&&me<.85){ c*=1.-.6*ln; float r=h12(id); c*=.93+.12*r; ro=clamp(ro+.22*(r-.5)+.25*(texture(uDet,vec3(u*.35,0.)).w-.5),.08,1.); c*=.88+.2*texture(uDet,vec3(u*.22,4.)).w; } }
 else { float ds=uDetS>0.?uDetS:uLeafK.w; if(vE.y>.55&&vE.z<.2){ vec2 u=vO.xy*vec2(1.7,2.6)+vO.zy*.9+vS; vec4 d=texture(uDet,vec3(u,3.)),e=texture(uDet,vec3(u*2.7,0.)); c*=.45+.7*d.w+.5*e.z; N=normalize(N+(vec3(d.x,0,d.y)*2.-vec3(1,0,1))*.35+(vec3(e.x,0,e.y)*2.-vec3(1,0,1))*.22); ro+=.12*e.w; } // flaws inside ice and crystal
  else if(vE.y>.55&&vE.y<.7){ float sk=smoothstep(.4,.7,min(c.r,min(c.g,c.b)))*smoothstep(.3,.7,vE.z); if(sk>.01){ vec2 u=vO.xz*vec2(1.1,2.2)+vO.y*.8+vS; vec4 d=texture(uDet,vec3(u,3.)),e=texture(uDet,vec3(u*3.7,3.)); c*=mix(1.,.62+.4*d.w+.24*e.w,sk); N=normalize(N+((vec3(d.x,0,d.y)*2.-vec3(1,0,1))*.9+(vec3(e.x,0,e.y)*2.-vec3(1,0,1))*.55)*sk); } } // wind-packed snow
 if(ds>0.&&em<.05&&vE.y<.3){ vec3 an=abs(cross(dFdx(vO),dFdy(vO))); vec2 u=an.y>max(an.x,an.z)?vO.xz:an.x>an.z?vO.zy:vO.xy+.37; vec4 d=texture(uDet,vec3(u*ds+vS,0.)),e=texture(uDet,vec3(u*ds*4.3,4.)); c*=(.4+1.15*d.w)*(.6+.8*e.w); N=normalize(N+(vec3(d.x,0,d.y)*2.-vec3(1,0,1))*.8+(vec3(e.x,0,e.y)*2.-vec3(1,0,1))*.4); ao=.4+.6*d.z;
   if(uLeafK.x>7.5){ float by=vO.y+.05*(d.w-.5)+.02*sin(vO.x*5.+vO.z*4.+vS); vec4 b1=texture(uDet,vec3(.21,by*2.7,1.)),b2=texture(uDet,vec3(by*9.,.63,0.)); float sb=smoothstep(.8,.5,abs(N.y)),bd=smoothstep(.3,.7,b1.w); c*=mix(1.,(.5+.85*bd)*(.55+.85*b2.w),sb); c=mix(c,c*vec3(1.12,1.,.86),sb*smoothstep(.5,.66,b2.w)); N=normalize(N+vec3(0,(b1.y-.5)*2.6+(b2.x-.5)*2.2,0)*sb); ao*=mix(1.,.5+.5*smoothstep(.2,.45,b2.z),sb); } } }
 if(uLeafK.x>5.5&&vE.y>.7&&em>.02) em*=.5+.62*sat(dot(N,V)); // lit fruit: brightest where one looks into it
 if(uLeafK.y<0.&&vE.y>.1) em=max(em,.085*uNight*smoothstep(0.,.3,vE.y));
 c=mix(c,c*uTint.rgb,uTint.a); o0=vec4(sqrt(sat(c)),ro); o1=vec4(N*.5+.5,vE.y>.3?.6667:0.); o2=vec4(sat(em),me,ao,uId); }`;
export const GRASS_VS = HEAD + GROUND + `
layout(location=0) in vec3 aG; out vec3 vRel,vN; out vec3 vCol; out float vT,vX,vP; uniform sampler2DArray uPos,uNrm,uMsk,uDet; uniform vec3 uPC,uOrg; uniform vec4 uTile; uniform float uCount,uFar,uWindS,uTall,uSizeM; uniform ivec2 uLay; uniform vec2 uUVo; uniform vec4 uPush;
void main(){ float id=float((uint(gl_InstanceID)*1597u)&4095u); vec2 ce=vec2(mod(id,64.),floor(id/64.)); vec2 r=h22(ce+uTile.xy*7.+uTile.zw*vec2(131.,57.)),r2=h22(ce*1.7+uTile.xy*3.+uTile.zw*vec2(17.,91.)+4.); vec2 g=(uTile.xy+(ce+r)/64.)*16.; vec2 tq=g*1.9,ti=floor(tq); vec3 th=h32(ti+uTile.zw*vec2(3.1,7.7)); vec2 tc=(ti+.2+.6*th.xy)/1.9; g=mix(g,tc,.5*th.z+.12); ivec2 b=ivec2(min(floor(g),63.)); vec2 f=g-vec2(b); int L=uLay.x;
 vec4 A=texelFetch(uPos,ivec3(b,L),0),C=texelFetch(uPos,ivec3(b+1,L),0),D=texelFetch(uPos,ivec3(f.x>f.y?b+ivec2(1,0):b+ivec2(0,1),L),0); vec4 P=f.x>f.y?A*(1.-f.x)+D*(f.x-f.y)+C*f.y:A*(1.-f.y)+D*(f.y-f.x)+C*f.x; vec3 o=P.xyz+uOrg; float d=length(o);
 gl_Position=vec4(0,0,-9,1); vRel=o; vN=vec3(0,1,0); vCol=vec3(0); vT=0.; vP=0.; vX=aG.x; if(d>uFar||float(gl_InstanceID)>uCount*mix(1.,.2,smoothstep(uFar*.12,uFar*.8,d))) return;
 vec3 uv=vec3((g+.5)/65.,L); vec3 N=normalize(textureLod(uNrm,uv,0.).xyz*2.-1.); vec4 M=textureLod(uMsk,uv,0.); vec3 up=normalize(o-uPC); vec2 um=uUVo+g*uSizeM/64.; float n1=textureLod(uDet,vec3(um/256.,1.),0.).w-.5,n2=textureLod(uDet,vec3(um/2048.+.3,4.),0.).w-.5,fine=textureLod(uDet,vec3(um/32.,1.),0.).w,sw=textureLod(uDet,vec3(um.yx/71.,1.),0.).w; float tall=smoothstep(.44,.62,sw+n1*.5)*(1.-uMatB.y); vec4 W=groundW(1.-dot(N,up),P.w,M.y,M.z,n1*.7+n2*.9); float dn=W.y*smoothstep(.2,.62,fine+M.y*.35); dn*=mix(.22+1.08*smoothstep(.36,.54,sw+n1*.3),1.,smoothstep(.5,.9,dn)); if(mix(r2.x,fract(th.z*13.7),smoothstep(.7,.3,dn))>dn*1.2-.05||P.w<.35) return;
 float fd=smoothstep(uFar,uFar*.55,d); float ht=uTall*(.45+.75*r2.y)*(.4+.75*fine)*mix(.35,1.,fd)*(.5+.5*dn)*mix(.72,1.5,tall)*(.62+.66*th.x); float sh=step(.72,fract(r2.y*7.7))*tall*step(aG.z,.4)*smoothstep(60.,25.,d); ht*=1.+.35*sh; float an=r.x*41.; vec3 t=normalize(abs(up.y)<.9?vec3(up.z,0.,-up.x):vec3(0.,-up.z,up.y)),bt=cross(up,t); float bl=aG.z; an+=bl*2.1+r2.y*3.; float cl=smoothstep(.53,.68,n1+.5+n2*.5),flw=step(1.-.26*cl-.014,r2.x*.5+.5*fract(r.x*17.))*step(bl,.5)*step(5.+r.y*3.,d),und=step(1.5,bl)*(1.-.5*tall); ht*=1.-.55*und; ht*=1.+.55*flw; vec2 ow=g-tc; vec3 dir=t*cos(an)+bt*sin(an); { vec3 e1=normalize(C.xyz-A.xyz),e2=cross(up,e1); o-=(e1*(ow.x+ow.y)+e2*(ow.y-ow.x))*.5*length(C.xyz-A.xyz)*.8*smoothstep(.7,.25,dn); dir=normalize(dir+(e1*(ow.x+ow.y)+e2*(ow.y-ow.x))*1.6); } vec3 sd=cross(up,dir); o+=(dir*sin(bl*7.)+sd*cos(bl*5.))*.09*step(.5,bl);
 ht*=smoothstep(.3,1.1,d); float y=mix(aG.y,aG.y<.2?0.:aG.y<.5?.84:aG.y<.9?.93:1.,max(flw,sh)); vec3 pw=o-uPC; float ph=dot(pw,vec3(.09,.07,.08)); vP=(.85+1.1*smoothstep(-.1,.1,n1*.7+n2*.5+(fine-.5)*.5))*(.72+.4*sin(uTime*.5+ph*.7+n1*9.)); float gust=textureLod(uDet,vec3(um/64.-uTime*vec2(.035,.021)*uWindS,1.),0.).w; float lean=.25+.5*r2.x+ uWindS*(gust*1.3-.35)+.08*sin(uTime*3.2+ph*9.+r.y*6.); vec3 wd=normalize(t*.8+bt*.6+dir*.7); vec3 q=o+up*ht*y*(1.-.18*lean*y)+wd*ht*lean*y*y*.75; 
 vec3 pu=q-uPush.xyz; float pd=length(pu); q+=normalize(pu-up*dot(pu,up)+1e-4)*smoothstep(uPush.w,0.,pd)*.4*y; float wdt=mix(.026,.0075+.004*r2.y,fd)*(1.+d*.036)*(1.-y*y*.94)*mix(.5,1.,smoothstep(0.,.25,y))*(1.+.5*und); q+=sd*aG.x*wdt; vT=y; vN=normalize(N*1.1+up*.45+sd*aG.x*.6+dir*(.2+.35*y)); vec3 c=vegCol(M.y,n1+(textureLod(uDet,vec3(um/4.,1.),0.).w-.5)*.7,n2); c*=.86; c=mix(c,cG2*1.1,r2.y*.3*y); c=mix(c,cG2*vec3(1.15,1.,.8),max(step(.86,r.y)*.7,tall*.4*y)); c=mix(c,mix(cG0,cG1,.25*r2.y)*.82,und*.85); c*=.8+.4*th.y; vCol=c*mix(.36,1.34,y*mix(1.,y,.3))*(.78+.44*r.y); vCol=mix(vCol,cG2*(.7+.5*r2.x),sh*step(.8,y)*.8); vec3 fc=mix(cL1,uCol[13],step(.5,fract(r.y*9.7)*.3+.35+(textureLod(uDet,vec3(um.yx/210.+.4,4.),0.).w-.5)*2.4)); fc=mix(fc,vec3(.9,.87,.78),step(.8,fract(r.y*23.7))*.85); vCol=mix(vCol,fc*1.25,flw*step(.9,y)); if(flw>.5){ q-=sd*aG.x*wdt*.55; if(y>.9&&y<.99) q+=sd*aG.x*(.021+.012*r2.y)*(1.+d*.045); } if(sh>.5&&flw<.5&&y>.7) q+=sd*aG.x*wdt*(y<.99?1.5:0.); vRel=q; gl_Position=uVP*vec4(q,1); }`;
export const GRASS_FS = HEAD + `in vec3 vRel,vN; in vec3 vCol; in float vT,vX,vP; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uGlowG; uniform vec3 uGlowC; void main(){ float e=min(1.,uGlowG*vP)*smoothstep(.6,1.,vT),nr=smoothstep(9.,2.,length(vRel)),x=vX/max(1.-vT*vT*.94,.06); vec3 c=vCol*(1.+nr*(.16*smoothstep(.25,.0,abs(x))-.2*smoothstep(.45,1.,abs(x))+.07*sin(x*17.)-.02)); o0=vec4(sqrt(sat(mix(c,uGlowC,e))),mix(.62,.46,nr*vT)); o1=vec4(normalize(vN)*.5+.5,.6667); o2=vec4(e*.35,0,mix(.58,1.,vT),uId); }`;
export const DEPTH_FS = HEAD + 'void main(){}';
export const PROP_DEPTH_FS = HEAD + 'in vec3 vCard; uniform vec4 uLeafK; uniform sampler2DArray uLeaf; void main(){ float k=vCard.z*255.; if(k>1.5&&k<3.5&&texture(uLeaf,vec3(vCard.xy,k>2.5?2.:uLeafK.x)).a<.4) discard; }';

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
 if(uRingR.w>.5&&id==int(uRingP.x+.5)){ float dn=dot(uSun,uRingN.xyz); float t=-dot(q,uRingN.xyz)/dn; if(t>0.){ float rr=length(q+uSun*t); float u=(rr-uRingR.x)/(uRingR.y-uRingR.x); if(u>0.&&u<1.) sh*=1.-.75*smoothstep(0.,.05,u)*smoothstep(1.,.93,u)*(.55+.45*sin(u*70.)*sin(u*23.)); } }
 vec3 S=uSunCol*Ts*sh*cl; vec3 H=normalize(uSun+V); float nh=sat(dot(N,H)),nv=max(dot(N,V),.04),vh=sat(dot(V,H)); vec3 F0=mix(vec3(.04),al,me); vec3 F=F0+(1.-F0)*pow(1.-vh,5.); float k=(ro+1.)*(ro+1.)/8.; float nl=sat(NL); float G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); vec3 sp=min(ggx(nh,ro*ro)*G*F,vec3(30.));
 vec3 df=al*(1.-me)/PI; vec3 L=S*(nl*(df+sp)); if(fl>.2&&fl<.5){ float w=sat((NL+.22)/1.22),tr=pow(sat(dot(-V,uSun)),5.); L=S*(df*mix(nl,w,.7)*1.06+nl*sp*.4+al*vec3(1.05,1.08,.8)*tr*.2); } if(fl>.5&&fl<.9){ float w=sat((NL+.35)/1.35); w=mix(w,sat(NL*1.1),.3); L=S*(df*w*.95+nl*sp*.4); float tr=pow(sat(dot(-V,uSun)),5.); L+=S*al*vec3(1.06,1.05,.74)*(tr*.55+.09*sat(-NL+.3)); } if(fl>.9) L=skinLit(al,N,V,uSun,S,th,ro)+S*nl*sp;
 float ao=textureLod(uAO,vUV,0.).r*g2.b; if(near&&uSOn<.5) ao=g2.b;
 vec3 E=p.on>.5?skyE(p,h,ms)*uSunCol:vec3(0); float nu=dot(N,up); vec3 am=E*(.5+.5*nu)+E*.12; vec3 gb=(uSunCol*Ts*max(ms,0.)*cl+E)*vec3(.21,.2,.17); am+=gb*(.5-.5*nu)*.8; am+=vec3(.0011,.0014,.0022)*uNight; float gs=dot(N,uShine.xyz),gl=(sat(gs)*(uShSel>.5?mix(.12,1.,shd):1.)*.85+.15*sat(gs*.5+.5))*uShine.w*(near?1.:0.); am+=uShineC*gl; if(fl>.2&&fl<.9) am*=1.4; if(fl>.9) am*=1.+th*.6; L+=al*(1.-me)/PI*am*ao;
 vec3 R=reflect(-V,N); vec3 ev=env(p,R,up,h,ms,ro)*(near&&dot(R,uSun)>.3?mix(1.,sh,.4):1.); float fr=pow(1.-nv,5.); vec3 Fe=F0+(max(vec3(1.-ro),F0)-F0)*fr; L+=ev*Fe*ao*mix(1.,.25,smoothstep(.5,.95,ro))*(fl>.2&&fl<.9?.22:1.);
 for(int i=0;i<uNL;i++){ vec4 a=uL[i*2],c=uL[i*2+1]; vec3 d=a.xyz-rel; float l2=dot(d,d),l=sqrt(l2); if(l>a.w) continue; d/=l; float at=sat(1.-pow(l/a.w,4.)); at=at*at/(l2+1.); vec3 hh=normalize(d+V); float nn=sat(dot(N,d)); if(fl>.5&&fl<.9) nn=nn*.7+.3; if(fl>.9) nn=mix(sat(dot(N,d)*.8+.2),.6,th); L+=c.rgb*at*nn*(df+min(ggx(sat(dot(N,hh)),ro*ro)*.25*F0,vec3(4.))); }
 float em=g2.r; L+=al*em*em*mix(16.,5.5,uNight);
 if(uCaus.w>.5&&near&&h<1.&&r<p.R){ float dp=p.R-r; vec3 c=(q+uCaus.xyz)/9.; float a=textureLod(uN3,c+uTime*.021,0.).g,b=textureLod(uN3,c*1.3-uTime*.017,0.).g; L+=al*S*pow(sat(1.-abs(a-b)*5.),4.)*.45*exp(-dp*.12)*nl; }
 if(uPulse.w>0.&&near){ float d=length(rel-uPulse.xyz),w=max(uPulse.w*.03,1.5); float b=smoothstep(w,0.,abs(d-uPulse.w))+.25*smoothstep(uPulse.w*.3,0.,uPulse.w-d)*step(d,uPulse.w); L+=uPulseC*b*(.25+al*2.); }
 if(!near) L*=uFarK; if(any(isnan(L))||any(isinf(L))) L=vec3(0); o=vec4(min(L,vec3(900.)),1); }`;

const ATMFN = `vec3 atm(Pl p,vec3 rd,float mu,float tE,int N,float j,bool vol,out vec3 T){ T=vec3(1); float a,b; if(!shell(p,mu,p.H,a,b)) return vec3(0); b=min(b,tE); if(b<=a) return vec3(0); vec3 U=normalize(-p.c); float cs=dot(rd,uSun),s0=dot(U,uSun),pr=phR(cs),pm=phM(cs,p.g); vec3 L=vec3(0); bool in_=p.h0<p.H; float D=b-a; float pw=in_?mix(1.,2.6,smoothstep(500.,60000.,D)):1.; float pt=a;
 for(int i=0;i<N;i++){ float s1=float(i+1)/float(N); float nt=a+D*pow(s1,pw); float t=mix(pt,nt,j),dt=nt-pt; pt=nt; float h=hAt(p,mu,t); vec3 sR,e; float sM; media(p,h,sR,sM,e); float ms=(p.r0*s0+t*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms); if(vol){ vec3 rel=rd*t; if(p.cov>0.&&h<p.ct) Ts*=mix(1.,cloudShadow(p,rel,h),.85); if(uSOn>.5){ vec3 q; int c=casc(rel,q); if(c>=0) Ts*=shTap(c,q); } }
  vec3 st=exp(-e*dt); L+=T*((sR*pr+sM*pm)*Ts+(sR+sM)*msL(p,h,ms))*(1.-st)/max(e,vec3(1e-9)); T*=st; } if(tE<1e11) L*=mix(1.,.62,smoothstep(.7,2.6,p.h0/p.H)); return L*uSunCol; }
`;
// Air between the camera and everything else: scattering, shafts of light, aurora. Half resolution, depth-aware upsample later.
export const AIR = (SMS) => HEAD + `#define SMS ${SMS}.\n` + ATMO + CLOUDFN + SHADOWFN + `
in vec2 vUV; layout(location=0) out vec4 oL; layout(location=1) out vec4 oT; uniform sampler2D uDepth; uniform int uI,uAS; uniform float uVol,uAurora; uniform vec4 uSea;
` + ATMFN + `
void main(){ Pl p=getP(uI); ivec2 fp=ivec2(gl_FragCoord.xy)*2+ivec2(int(uFrame)&1,(int(uFrame)>>1)&1); fp=min(fp,textureSize(uDepth,0)-1); vec2 uv=(vec2(fp)+.5)/vec2(textureSize(uDepth,0)); vec2 nd=uv*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; float z=texelFetch(uDepth,fp,0).r,tE=z>0.?uNear/z*rl:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd),j=ign(gl_FragCoord.xy+31.);
 if(uSea.x>.5&&p.h0>0.){ float t=hitSea(p,mu,0.); if(t>0.) tE=min(tE,t); }
 vec3 T=vec3(1),L=vec3(0); if(p.on>.5) L=atm(p,rd,mu,tE,uAS,j,uVol>.5,T);
 if(tE>1e11&&uAurora>0.){ vec3 au=vec3(0); float n=sat(1.-max(dot(U,uSun)+.12,0.)*6.); if(n>0.&&mu>.03) for(int i=0;i<18;i++){ float hh=mix(.42,1.25,(float(i)+j)/18.)*p.H; float a,b; shell(p,mu,hh,a,b); vec3 q=(rd*b-p.c)/p.R; vec3 w=textureLod(uN3,q*2.2+uTime*.0011,0.).bbb; float v=textureLod(uN3,vec3(q.xz*5.+w.x*.8,uTime*.0021),0.).b; float s=pow(sat(1.-abs(v-.52)*13.),2.)*(.35+.65*textureLod(uN3,vec3(q*46.),0.).b); float f=(hh/p.H-.42)/.83; au+=mix(vec3(.08,1.,.45),vec3(.65,.15,1.),smoothstep(.1,.8,f))*s*exp(-f*2.6); } L+=au*uAurora*n*.011*smoothstep(.03,.22,mu); }
 if(any(isnan(L))||any(isinf(L))){ L=vec3(0); T=vec3(1); } oL=vec4(L,1); oT=vec4(T,log2(clamp(tE,.01,1e9))); }`;

/* ---------- water, aerial perspective, cloud composite ---------- */
export const COMPOSITE = (SMS) => HEAD + `#define SMS ${SMS}.\n` + ATMO + CLOUDFN + SHADOWFN + `
in vec2 vUV; layout(location=0) out vec4 o; layout(location=1) out vec4 oZ; uniform sampler2D uLit,uDepth,uCloudT,uCloudD; uniform sampler2DArray uDet; uniform samplerCube uSky; uniform mat3 uSkyRot; uniform int uI; uniform vec4 uSea; uniform vec3 uSeaC0,uSeaC1,uSeaOff; uniform float uSSR,uStar,uCO; uniform vec2 uCR,uAR; uniform sampler2D uAirL,uAirT; uniform vec3 uShineC; uniform vec4 uPulse; uniform vec3 uPulseC; uniform vec4 uL[16]; uniform int uNL;
${ATMFN}vec3 skyRefl(Pl p,vec3 up,vec3 d,float hW,float ms){ p.c=-up*(p.R+hW); p.h0=hW; p.r0=p.R+hW; vec3 T; float mu=max(dot(up,d),.012); vec3 c=vec3(0); if(p.on>.5){ c=atm(p,d,mu,1e9,6,.5,false,T); } else T=vec3(1); vec3 st=textureLod(uSky,uSkyRot*d,1.).rgb*uStar; vec4 q=uVP*vec4(d,0); if(q.w>0.){ vec2 u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.12,.05),u)*smoothstep(vec2(1),vec2(.88,.9),u); float w=e.x*e.y; if(w>0.){ float z=textureLod(uDepth,u,0.).r; if(z<=0.||uNear/z>4e5) st=mix(st,min(textureLod(uLit,u,0.).rgb,vec3(40.)),w); } } return c+st*T; }
vec3 waveN(vec3 pw,vec3 up,float dist,out float rough){ vec3 g=vec3(0); float f1=1./(1.+dist*.0035),f0=1./(1.+dist*.022); const float K=6.2831853/1024.;
 for(int i=0;i<7;i++){ float fi=float(i); vec3 k=floor((h33(vec3(fi*3.1,7.7,fi+1.3))*2.-1.)*(16.+fi*fi*7.)+.5)*K; float w=sqrt(9.8*length(k)); g+=k*cos(dot(pw,k)+uTime*w)*uSea.y*(.34/(1.+fi*.55)); } g*=f1;
 vec3 a=textureLod(uN3,pw/32.+uTime*vec3(.011,.007,-.009),0.).bga-.5,b=textureLod(uN3,pw/10.24-uTime*vec3(.017,-.013,.015),0.).bga-.5,c=textureLod(uN3,pw/170.66667+uTime*vec3(.004,.003,.002),0.).bga-.5; g+=(a*.2+b*.16)*f0*uSea.y+c*.13*f1*uSea.y; rough=mix(.05,.22,1.-f0)*mix(1.,1.,f1)+.02; g-=up*dot(g,up); return normalize(up-g); }
void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; float z=textureLod(uDepth,vUV,0.).r,tS=z>0.?uNear/z*rl:1e12; vec3 U=normalize(-p.c); float mu=dot(U,rd); vec3 col=textureLod(uLit,vUV,0.).rgb; float zz=z,j=ign(gl_FragCoord.xy+31.); float tEnd=tS;
 bool under=uSea.x>.5&&p.h0<0.&&uSea.x<1.5;
 if(uSea.x>.5&&!under){ float t=hitSea(p,mu,0.); if(t>0.&&t<tS){ vec3 hp=rd*t,up=normalize(hp-p.c); float ms=dot(up,uSun),ro; vec3 pw=hp+uSeaOff; float dep=tS-t; float sh=shadow(hp,up,j)*cloudShadow(p,hp,0.); vec3 Ts=p.on>.5?sunT(p,0.,ms):vec3(horizon(p,0.,ms)); vec3 S=uSunCol*Ts*sh,E=p.on>.5?skyE(p,0.,ms)*uSunCol:vec3(0);
   zz=uNear*rl/t; tEnd=t;
   if(uSea.x<1.5||uSea.x>2.5){ bool ice=uSea.x>2.5; vec3 N=waveN(ice?pw*.6:pw,up,t,ro); float crack=0.; if(ice){ N=normalize(mix(up,N,.35)); float a=textureLod(uN3,pw/60.235294,0.).b,b=textureLod(uN3,pw/17.066667+3.,0.).b; crack=smoothstep(.03,.0,abs(a-.5))*.8+smoothstep(.02,.0,abs(b-.5))*.4; ro=.09+.1*a; }
    float vd=dep*max(-dot(rd,up),.05); vec2 off=(vec2(dot(N-up,normalize(uCX)),dot(N-up,normalize(uCY)))*.09)*sat(vd*.35)/(1.+t*.012); vec2 uu=vUV+off; float z2=textureLod(uDepth,uu,0.).r,t2=z2>0.?uNear/z2*rl:1e12; if(t2<t){ uu=vUV; t2=tS; } vec3 bed=textureLod(uLit,uu,0.).rgb; dep=max(t2-t,0.); 
    vec3 ab=(1.-uSeaC1*.92)*vec3(.42,.3,.27)*uSea.z; float wd=mix(min(dep*1.1,400.),400.,.92*smoothstep(1.2e5,1.4e6,t)); vec3 A=exp(-ab*wd*1.5); vec3 sc=mix(uSeaC1,uSeaC0,1.-exp(-wd*.05)); vec3 body=sc*(S*max(ms,0.)*.24+E*.32+uShineC*.12)/PI*2.2*mix(1.,.42,smoothstep(25.,220.,wd)); if(ice){ A*=.55; body=mix(body*1.6,vec3(.75,.88,.95)*(S*max(ms,0.)+E)/PI*.75,.28+crack*.5); }
    float back=pow(sat(dot(rd,uSun)*.5+.5),4.)*sat(1.-dot(N,up)*.98)*9.; body+=uSeaC1*S*back*.05; vec3 c=mix(body,bed,A);
    if(!ice){ float dv=min(vd,dep*.4); float fn=textureLod(uN3,pw/7.0136986+uTime*.03,0.).g*.6+textureLod(uN3,pw/2.3011236-uTime*.05,0.).g*.5; float ed=sat(1.-dv/(.55+.35*sin(uTime*.55+dot(pw,vec3(.05,.04,.06))))); float fo=smoothstep(.62,.95,fn+ed*.7)*ed; fo+=.75*smoothstep(.5,1.4,uSea.y)*smoothstep(.74,.9,fn*.7+.35*sat(length(N-up)*1.8))*exp(-t*.0015); c=mix(c,vec3(.85,.9,.92)*(S*max(ms,0.)+E+uShineC*.5)/PI,sat(fo)*.85); }
    float nv=max(dot(-rd,N),.02); float F=.02+.98*pow(1.-nv,5.)*(1.-ro*.9); vec3 R=reflect(rd,N); float ru=dot(R,up); if(ru<.02) R=normalize(R+up*(.02-ru)); vec3 rf=skyRefl(p,up,R,2.,ms);
    if(uSSR>.5&&t<9000.){ vec3 q=hp+up*.05*0.; float st=max(t*.02,.4),pz=0.; vec3 sR=R; q+=R*st*j; bool hit=false; vec2 hu; for(int i=0;i<22;i++){ q+=sR*st; st*=1.24; vec4 c4=uVP*vec4(q,1); if(c4.w<=0.) break; vec2 u=c4.xy/c4.w*.5+.5; if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))) break; float zd=textureLod(uDepth,u,0.).r; if(zd<=0.) continue; float lz=uNear/zd,qz=c4.w; if(qz>lz&&qz-lz<st*2.6+lz*.02){ hit=true; hu=u; break; } } if(hit){ vec2 e=smoothstep(vec2(0),vec2(.09),hu)*smoothstep(vec2(1),vec2(.91),hu); vec3 rc=textureLod(uLit,hu,0.).rgb; vec3 rq=q; float rh=length(rq-hp); vec3 fz=exp(-p.bR*rh)*exp(-p.fog*rh*.6); rf=mix(rf,rc*fz+rf*(1.-fz),e.x*e.y); } }
    c=mix(c,rf,F); vec3 H=normalize(uSun-rd); float nh=sat(dot(N,H)),a=max(ro,.045); a*=a; float d=nh*nh*(a*a-1.)+1.; float nl=sat(dot(N,uSun)); vec3 sp=S*nl*min(a*a/(PI*d*d),900.)*(.02+.98*pow(1.-sat(dot(-rd,H)),5.))*.25/max(max(nl,nv),.08); c+=min(sp,vec3(220.)); 
    for(int i=0;i<uNL;i++){ vec4 q=uL[i*2]; vec3 dl=q.xyz-hp; float l=length(dl); if(l<q.w){ vec3 h2=normalize(dl/l-rd); c+=uL[i*2+1].rgb*pow(sat(dot(N,h2)),260.)*6./(l*.6+8.)*sat(1.-l/q.w); } } col=c; }
   else { float a=textureLod(uN3,pw/146.285714+uTime*vec3(.0016,.001,.0012),0.).b,b=textureLod(uN3,pw/39.384615+a*.9-uTime*.003,0.).b,c=textureLod(uN3,pw/8.9824561+b*.7,0.).g; float cr=abs(a-.5)*2.6+abs(b-.5)*1.6; float hot=smoothstep(.62,.02,cr+.18*(c-.5)); float shore=exp(-dep*.05); hot=max(hot,shore*.8*smoothstep(.2,.7,b)); vec3 k=mix(vec3(.018,.014,.014)*(S*max(ms,0.)+E+.05),mix(uSeaC0,uSeaC1,smoothstep(.45,1.,hot))*mix(.25,17.,hot*hot),smoothstep(.04,.45,hot)); col=k; } } }
 if(under){ float d=min(tS,220.); vec3 up=U; float ms=dot(up,uSun); float t=mu>0.?-p.h0/max(mu,.001):1e9; vec3 Li=uSunCol*(p.on>.5?sunT(p,0.,ms)*sat(ms):vec3(sat(ms)))+skyE(p,0.,ms)*uSunCol; if(t<tS){ d=t; vec3 n=waveN(rd*t+uSeaOff,up,t,d); col=mix(uSeaC1*Li*.16,uSeaC1*Li*.5,pow(sat(mu+dot(n-up,rd)),2.)); d=t; } vec3 ab=(1.-uSeaC1*.92)*.12+.02; vec3 A=exp(-ab*d); col=col*A+mix(uSeaC0,uSeaC1,.35)*Li*.11*(1.-A)*exp(p.h0*.03); zz=max(zz,uNear/220.); o=vec4(col,1); oZ=vec4(zz,0,0,1); return; }
 if(p.on>.5){ vec2 q=vUV*uAR-.5,f=fract(q); ivec2 b=ivec2(floor(q)); vec3 L=vec3(0),T=vec3(0); float W=0.,le=log2(clamp(tEnd,.01,1e9)); for(int i=0;i<4;i++){ ivec2 k=clamp(b+ivec2(i&1,i>>1),ivec2(0),ivec2(uAR)-1); vec2 w2=mix(1.-f,f,vec2(i&1,i>>1)); vec4 t=texelFetch(uAirT,k,0); float w=(w2.x*w2.y+.01)/(.03+abs(t.a-le)); L+=texelFetch(uAirL,k,0).rgb*w; T+=t.rgb*w; W+=w; } col=col*(T/W)+L/W; }
 if(uCO>.5&&p.cov>0.){ vec2 q=vUV*uCR-.5,f=fract(q); ivec2 b=ivec2(floor(q)); vec4 c=vec4(0); float W=0.; for(int i=0;i<4;i++){ ivec2 k=clamp(b+ivec2(i&1,i>>1),ivec2(0),ivec2(uCR)-1); vec2 w2=mix(1.-f,f,vec2(i&1,i>>1)); float dz=texelFetch(uCloudD,k,0).g; float w=w2.x*w2.y*(1./(.02+abs(log2(max(dz,1.)/max(min(tEnd,1e9),1.))))); c+=texelFetch(uCloudT,k,0)*w; W+=w; } c/=max(W,1e-6); col=col*c.a+c.rgb; }
 if(any(isnan(col))||any(isinf(col))) col=vec3(0); o=vec4(col,1); oZ=vec4(zz,0,0,1); }`;

// Far planets: a thin copy of the atmosphere plus a flat cloud sheet, drawn over the lit scene.
export const FARATM = HEAD + ATMO + `in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform int uI; uniform samplerCube uCC; uniform mat3 uCloudRot; uniform vec4 uSeaF; uniform vec3 uSeaC0,uSeaC1; uniform float uFarK;
void main(){ Pl p=getP(uI); vec2 nd=vUV*2.-1.-uJit; vec3 rv=uCZ+nd.x*uCX+nd.y*uCY; float rl=length(rv); vec3 rd=rv/rl; vec3 U=normalize(-p.c); float mu=dot(U,rd),a,b; if(!shell(p,mu,p.H,a,b)) discard; float z=textureLod(uDepth,vUV,0.).r; float tS=z>0.?uNear/z*rl:1e12; if(tS<a) discard; vec3 col=vec3(0); float al=0.; float cs=dot(rd,uSun),s0=dot(U,uSun);
 if(uSeaF.x>.5){ float t=hitSea(p,mu,0.); if(t>0.&&t<tS){ vec3 n=normalize(rd*t-p.c); float ms=dot(n,uSun); vec3 E=skyE(p,0.,ms),Ts=sunT(p,0.,ms); if(uSeaF.x>1.5&&uSeaF.x<2.5) col=uSeaC0*1.2; else { col=mix(uSeaC0,uSeaC1,uSeaF.x>2.5?.8:.12)*(Ts*max(ms,0.)*.8+E*.6)/PI; vec3 H=normalize(uSun-rd); col+=Ts*pow(sat(dot(n,H)),340.)*1.6; } al=1.; tS=t; } }
 if(p.cov>0.){ float t=hitSea(p,mu,mix(p.cb,p.ct,.4)); if(t>0.&&t<tS){ vec3 n=normalize(rd*t-p.c); float ms=dot(n,uSun); float c=smoothstep(.18,.75,textureLod(uCC,uCloudRot*n,0.).r)*.93; float c2=textureLod(uCC,uCloudRot*(n+uSun*.004),0.).r; vec3 k=sunT(p,p.ct,ms)*sat(ms*.9+.1)*mix(.3,.2,c2)+skyE(p,p.ct,ms)*.24; col=mix(col,k,c); al=1.-(1.-al)*(1.-c); if(c>.6) tS=min(tS,t); } }
 b=min(b,tS); vec3 L=vec3(0),T=vec3(1); float dt=(b-a)/12.; for(int i=0;i<12;i++){ float t=a+(float(i)+.5)*dt; float h=hAt(p,mu,t); vec3 sR,e; float sM; media(p,h,sR,sM,e); float ms=(p.r0*s0+t*cs)/(p.R+h); vec3 Ts=sunT(p,h,ms),st=exp(-e*dt); L+=T*((sR*phR(cs)+sM*phM(cs,p.g))*Ts+(sR+sM)*msL(p,h,ms))*(1.-st)/max(e,vec3(1e-9)); T*=st; }
 float tm=dot(T,vec3(.3333)); vec3 r=(col*T*(al>0.?1.:0.)+L)*uSunCol*uFarK; o=vec4(r,(1.-al)*tm); }`;
export const RING_VS = HEAD + `out vec2 vR; out vec3 vRel; uniform vec3 uPC,uRX,uRY; uniform vec2 uIO; void main(){ int s=gl_VertexID/6,k=gl_VertexID%6; int c=k==0?0:k==1?1:k==2?2:k==3?2:k==4?1:3; float a=float(s+(c&1))/256.*2.*PI,r=(c>>1)==0?uIO.x*.99:uIO.y*1.004; vec3 p=uPC+(uRX*cos(a)+uRY*sin(a))*r; vR=vec2(r,a); vRel=p; vec4 q=uVP*vec4(p,1); gl_Position=vec4(q.xy,0.,q.w); }`;
export const RING_FS = HEAD + `in vec2 vR; in vec3 vRel; out vec4 o; uniform sampler2D uDepth; uniform sampler3D uN3; uniform vec3 uPC,uC0,uC1,uC2,uRN; uniform vec2 uIO; uniform float uPR,uSeed,uSide,uTop,uFarK;
void main(){ vec3 q=vRel-uPC; q-=uRN*dot(q,uRN); float r=length(q),u=(r-uIO.x)/(uIO.y-uIO.x); if(u<0.||u>1.) discard; float d=length(vRel); vec2 uv=gl_FragCoord.xy/uRes; float z=textureLod(uDepth,uv,0.).r; if(z>0.){ vec2 n=uv*2.-1.; if(uNear/z*length(uCZ+n.x*uCX+n.y*uCY)<d) discard; }
 if(uSide>.5){ vec3 rd=vRel/d; float B=dot(uPC,rd),D=B*B-dot(uPC,uPC)+uTop*uTop; bool fr=D<0.||d<B-sqrt(max(D,0.)); if((uSide<1.5)==fr) discard; }
 float w=fwidth(u)*260.; float n=textureLod(uN3,vec3(u*1.3,uSeed,.3),0.).b,n2=textureLod(uN3,vec3(u*4.1,uSeed,.6),0.).b,n3=mix(textureLod(uN3,vec3(u*17.,uSeed,.1),0.).b,.5,sat(w*.12)),n4=mix(textureLod(uN3,vec3(u*83.,uSeed,.8),0.).b,.5,sat(w*.6)); float a=smoothstep(0.,.1,u)*smoothstep(1.,.9,u)*sat(.46+1.15*(n-.5)+.8*(n2-.5)+.42*(n3-.5)+.3*(n4-.5)); a*=1.-.93*smoothstep(.026,.014,abs(u-.62)); a*=1.-.75*smoothstep(.009,.005,abs(u-.84)); a*=1.-.5*smoothstep(.012,.004,abs(u-.31)); a=sat(a*1.08);
 vec3 rd=normalize(vRel); float g=smoothstep(4e4,2e6,d); vec3 c=mix(mix(uC1,uC0,smoothstep(.25,.75,n2)),uC2,.5*smoothstep(.5,.9,n3)); float nl=abs(dot(uSun,uRN)); float same=step(0.,dot(uSun,uRN)*dot(-rd,uRN)); float cs=dot(rd,uSun); float ph=.35+1.7*pow(sat(cs),7.)*(1.-a*.6); float lit=mix(.45*(1.-a*.55),1.,same)*(.35+.65*sqrt(nl))*ph+.25*same;
 float t=dot(-q,uSun); float sd=length(-q-uSun*t); float sh=t<0.?1.:smoothstep(uPR*.95,uPR*1.03,sd); if(dot(q,uSun)>0.) sh=1.; o=vec4(c*uSunCol*lit*sh*.34*a*uFarK,1.-a*.94); }`;

/* ---------- light effects drawn over the scene ---------- */
export const STAR_VS = HEAD + `layout(location=0) in vec4 aS; layout(location=1) in vec4 aC; out vec3 vC; uniform mat3 uSkyInv; uniform float uStar,uPx; void main(){ vec3 d=uSkyInv*aS.xyz; vec4 p=uVP*vec4(d,0); gl_Position=vec4(p.xy,0.,p.w); float tw=.82+.18*sin(uTime*(2.+aC.w*5.)+aC.w*90.); vC=aC.rgb*aS.w*tw*uStar*2.2; gl_PointSize=uPx*(aS.w>3.?2.6:1.7); }`;
export const STAR_FS = HEAD + `in vec3 vC; out vec4 o; uniform sampler2D uDepth; void main(){ if(textureLod(uDepth,gl_FragCoord.xy/uRes,0.).r>0.) discard; vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); o=vec4(vC*exp(-d*3.2),1); }`;
export const PART_VS = HEAD + `out vec2 vQ; out vec4 vC; uniform vec3 uBox,uUp,uVel,uPCol; uniform vec4 uKind; uniform vec4 uAmp; void main(){ float id=float(gl_InstanceID); vec3 r=h33(vec3(id*1.37,id*.731+2.,id*2.17+5.)); float S=uKind.x; vec3 p=mod(r*S+uVel*uTime*(.6+.8*r.x)-uBox,S)-.5*S; p+=uAmp.x*vec3(sin(uTime*.7+r.x*40.),sin(uTime*.9+r.y*40.),cos(uTime*.6+r.z*40.)); float d=length(p); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vQ=c; vec3 rd=p/max(d,.01),x,y; float sz=uKind.y*(.5+r.y); if(uKind.z>0.){ y=normalize(uVel-rd*dot(uVel,rd)*.0); x=normalize(cross(y,rd)); y*=uKind.z; } else { x=normalize(uCX); y=normalize(uCY); } float px=d/uRes.y*1.5; float w=max(sz,px); float bl=.55+.45*sin(uTime*(1.+3.*r.z)+r.x*50.); vC=vec4(uPCol,uKind.w*(sz*sz)/(w*w)*smoothstep(.5*S,.3*S,d)*smoothstep(.25,1.2,d)*mix(1.,bl*bl,uAmp.y)); gl_Position=uVP*vec4(p+(x*c.x+y*c.y)*w,1); }`;
export const PART_FS = HEAD + `in vec2 vQ; in vec4 vC; out vec4 o; uniform sampler2D uZ; void main(){ float z=textureLod(uZ,gl_FragCoord.xy/uRes,0.).r; if(z>gl_FragCoord.z) discard; float a=vC.a*exp(-dot(vQ,vQ)*3.)*smoothstep(1.,.7,dot(vQ,vQ)); o=vec4(vC.rgb*a,1.-a*.0); }`;
// Camera-facing beams and glows: from A to B with a width.
export const BEAM_VS = HEAD + `out vec2 vQ; out vec3 vRel; uniform vec3 uA,uB; uniform vec2 uW; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 p=mix(uA,uB,c.y),ax=normalize(uB-uA); vec3 s=normalize(cross(ax,normalize(p))); vQ=vec2(c.x*2.-1.,c.y); p+=s*vQ.x*mix(uW.x,uW.y,c.y); vRel=p; vec4 q=uVP*vec4(p,1); gl_Position=vec4(q.xy,q.w>0.?.0:-2.,q.w); }`;
export const BEAM_FS = HEAD + `in vec2 vQ; in vec3 vRel; out vec4 o; uniform sampler2D uZ; uniform sampler3D uN3; uniform vec4 uBC; uniform float uMode; void main(){ vec2 uv=gl_FragCoord.xy/uRes; float z=textureLod(uZ,uv,0.).r; float d=dot(vRel,normalize(uCZ)); if(z>0.&&uNear/z<d) discard; float x=abs(vQ.x),a; if(uMode<.5) a=(exp(-x*x*26.)*1.4+.3*exp(-x*x*5.))*pow(1.-vQ.y,1.6)*(.8+.4*textureLod(uN3,vec3(vQ.x*.1,vQ.y*2.-uTime*.05,.2),0.).b); else { float n=textureLod(uN3,vec3(vQ.x*.25,vQ.y*.9-uTime*2.1,uTime*.3),0.).b; a=exp(-x*x*(4.+vQ.y*9.))*pow(1.-vQ.y,1.5)*(.55+.9*n)*(1.+.9*exp(-vQ.y*9.)); } a*=smoothstep(1.,.8,x); o=vec4(uBC.rgb*uBC.a*a,1); }`;

/* ---------- sky cube ---------- */
export const SKYBOX = HEAD + `in vec2 vUV; out vec4 o; uniform mat3 uFace; uniform float uSeed; uniform vec3 uN0,uN1,uC0,uC1; uniform sampler3D uN3;
float n3(vec3 p){ return textureLod(uN3,p,0.).b; } float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*(n3(p)-.5)*2.; p=p*2.13+.17; a*=.53; } return s; }
void main(){ vec3 d=normalize(uFace*vec3(vUV*2.-1.,1.)),p=d*.23+uSeed*.17; vec3 w=vec3(fb(p),fb(p+.31),fb(p+.67)); float b=dot(d,uN0)+w.x*.16; float band=exp(-b*b*11.),core=exp(-b*b*46.)*(.55+.45*dot(d,normalize(cross(uN0,uN1)))); float du=fb(p*2.1+w*.22); float dust=smoothstep(-.1,.34,du)*exp(-b*b*34.);
 vec3 c=vec3(.0035,.0045,.0085); c+=band*vec3(.05,.055,.082)*(.6+.8*fb(p*3.+w*.1)); c+=core*vec3(.2,.155,.115)*(.7+.7*fb(p*4.1)); c*=1.-.87*dust;
 float m=sat(dot(d,uN1)*.5+.5); float ne=smoothstep(-.06,.62,fb(p*1.6+w*.42)+m*.52-.46); float fl=pow(sat(1.-abs(fb(p*2.6+w*.5))*2.6),5.); float ne2=smoothstep(.02,.72,fb(p*1.9-w*.4+.5)+(1.-m)*.42-.5); c+=uC0*ne*(.1+.5*fl)*.62+uC1*ne2*(.08+.42*fl)*.42+mix(uC0,uC1,.5)*ne*ne2*.7; c+=uC1*ne*ne*.14;
 vec3 q=d*170.; vec3 i=floor(q); vec3 h=h33(i); float s=step(.965,h.x)*exp(-dot(fract(q)-.5-(h-.5)*.5,fract(q)-.5-(h-.5)*.5)*46.); c+=s*mix(vec3(1.,.75,.5),vec3(.6,.75,1.),h.y)*h.z*.28*(1.+band*2.)*(1.-.7*dust); o=vec4(max(c,0.)*2.6,1); }`;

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
export const EXPO = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT,uPrev; uniform float uDt,uReset; uniform vec2 uLim; void main(){ float s=0.,w=0.,hi=0.,h2=0.; for(int y=0;y<12;y++)for(int x=0;x<20;x++){ vec2 u=(vec2(x,y)+.5)/vec2(20,12); float k=1.2-length((u-vec2(.5,.45))*vec2(1.2,1.)); float l=min(max(lum(textureLod(uT,u,0.).rgb),1e-4),12.); s+=log2(l)*k; l=min(l,4.); hi+=l*l*l*k; h2+=l*l*k; w+=k; } float L=exp2(s/w),H=hi/max(h2,1e-6); float e=clamp(min(.42/pow(L,.8),.62/H),uLim.x,uLim.y); float p=texelFetch(uPrev,ivec2(0),0).r; if(uReset>.5||isnan(p)||p<=0.) p=e; o=vec4(exp2(mix(log2(p),log2(e),1.-exp(-uDt*(e<p?2.6:1.2)))),0,0,1); }`;
export const FINAL = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uT,uB,uE,uZ; uniform vec4 uSunP; uniform float uBloom,uSat,uWarp,uFade,uVig,uHurt,uSharp; uniform vec3 uTintP; uniform vec2 uOut;
vec3 agx(vec3 c){ c=mat3(.842479062,.0423282423,.0423756950,.0784335999,.878468636,.0784336,.0792237451,.0791661059,.879142955)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; c=max((c-.44)*1.22+.44,0.); float l=lum(c); c=max(l+(c-l)*uSat,0.); c+=vec3(-.012,-.002,.016)*(1.-smoothstep(0.,.45,l))*smoothstep(0.,.06,l)+vec3(.014,.004,-.012)*smoothstep(.45,.95,l); c=mat3(1.19687901,-.0528968517,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297440,-.0989611768,1.15107367)*c; return pow(max(c,0.),vec3(2.2)); }
vec3 S(vec2 u){ return textureLod(uT,u,0.).rgb; }
void main(){ vec2 u=vUV,c=u-.5; vec3 col; 
 if(uWarp>.001){ float r=length(c*vec2(uOut.x/uOut.y,1.)),a=atan(c.y,c.x); col=vec3(0); for(int i=0;i<14;i++){ float k=1.-uWarp*.05*float(i)*(.3+r*1.6); col+=S(.5+c*k); } col/=14.; float s=0.; for(int k=0;k<3;k++){ float f=float(k),n=h12(vec2(floor(a*(60.+f*50.)),f)),q=fract(n*7.+uTime*(1.2+n)*1.4-.25/(r+.06)); s+=step(.6,n)*smoothstep(.0,.1,q)*smoothstep(.75,.1,q)*smoothstep(.02,.45,r); } col+=s*uWarp*uTintP*1.6+uWarp*uWarp*uTintP*.5*exp(-r*7.); }
 else { vec2 px=1./uRes; col=S(u); vec3 n=S(u+vec2(0,px.y)),s=S(u-vec2(0,px.y)),e=S(u+vec2(px.x,0)),w=S(u-vec2(px.x,0)); vec3 mn=min(col,min(min(n,s),min(e,w))),mx=max(col,max(max(n,s),max(e,w))); vec3 sh=col+(col*4.-n-s-e-w)*uSharp; col=clamp(sh,mn*.92,mx*1.08); float ca=dot(c,c)*.0042; col.r=mix(col.r,S(u-c*ca).r,.8); col.b=mix(col.b,S(u+c*ca).b,.8); }
 float ex=texelFetch(uE,ivec2(0),0).r; vec3 b=textureLod(uB,u,0.).rgb*.2; col=mix(col,b,uBloom); 
 if(uSunP.z>0.){ float vis=0.; for(int i=0;i<9;i++){ vec2 q=uSunP.xy+vec2(i%3-1,i/3-1)*.004; vis+=step(textureLod(uZ,q,0.).r,0.)*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); } vis/=9.; float br=min(lum(textureLod(uB,clamp(uSunP.xy,0.,1.),0.).rgb)*.1,1.); vis*=br*uSunP.z; vec2 as=vec2(uOut.x/uOut.y,1.),sp=uSunP.xy-.5; vec3 f=vec3(0); for(int i=0;i<6;i++){ float k=float(i),sc=-.35-.33*k+step(4.5,k)*2.3; float d=length((c-sp*sc)*as),R=.02+.035*h11(k+3.); f+=(smoothstep(R,R*.85,d)*.25+smoothstep(R*.15,0.,abs(d-R))*.12)*mix(vec3(.4,.8,1.),vec3(1.,.55,.3),h11(k+9.))*.05; } float hs=abs((u.y-uSunP.y))*as.y; f+=vec3(.5,.75,1.)*exp(-hs*210.)*exp(-abs(u.x-uSunP.x)*3.4)*.11; float rd=length((u-uSunP.xy)*as); f+=vec3(1.,.72,.45)*smoothstep(.05,0.,abs(rd-.36))*.006; col+=f*vis*uSunCol*.5/max(ex,.02)*.18; }
 col*=ex; col*=1.-uVig*smoothstep(.15,1.1,dot(c,c)*2.6); col=agx(col); col=mix(col,vec3(.9,.94,1.),uFade); col=mix(col,col*vec3(1.3,.35,.25),uHurt*smoothstep(.1,.6,dot(c,c)*2.)); float g=h12(gl_FragCoord.xy+fract(uTime)*311.)-.5; col=pow(sat(col),vec3(1./2.2)); col+=g*.009; o=vec4(col,1); }`;
export const COPY = HEAD + 'in vec2 vUV; out vec4 o; uniform sampler2D uT; void main(){ o=textureLod(uT,vUV,0.); }';
