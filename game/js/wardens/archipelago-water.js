// Standing water for the archipelago warden: a pool, the column that stands in it, streams that leave it or stand beside it, and loose drops.
// It is one mesh, bent by the vertex shader, so nothing has a joint:
//   the column is a round body about an upright axis. Its rings are placed anew every frame (radius and height of each), so swellings can climb it
//   and it can part into heavy drops that hang over one another;
//   a stream follows a smooth curve given by a few points; its end is a hanging drop, or dips into the pool;
//   the pool lies on the real ground, is highest at the foot of the column, and draws back from the traveller's light and from whoever looks at them.
// The water is black and mirrors the sky, with the cold spark seen through its moving skin. A second pass, just before the smoke is painted,
// lets the picture behind shine through wherever the water is thin, bent and upside down as in a glass rod. The low setting goes without it.
// Places are along the world's axes, in metres from the point on the ground where the warden stands.
import { HEAD } from '../shaders.js';

export const LIMBS = 7, POINTS = 16, RINGS = 112, AXIS = 8, SPOKES = 24, DROPS = 36; // streams, points along each, rings of the column, points of its axis, directions in which the pool is measured, loose drops
export const REACH = [4, 8, 12], TALL = 30; // how far out the ground under the pool is measured, and how high the axis of the column reaches

/* ---------- the mesh ---------- */
// Corners: way along (0..1), way round (0..1), stream or drop, sort (0 column, 1 stream, 2 pool, 3 drop).
export function buildWater() {
  const v = [], full = [], plain = [], grid = (ways, sides, limb, sort, coarse) => {
    const base = v.length / 4; for (const u of ways) for (let j = 0; j <= sides; j++) v.push(u, j / sides, limb, sort);
    // the pool runs outward and a drop downward, so their triangles are wound the other way round
    const weave = (out, si, sj) => { for (let i = 0; i < ways.length - 1; i += si) { const i1 = Math.min(i + si, ways.length - 1); for (let j = 0; j < sides; j += sj) { const a = base + i * (sides + 1) + j, b = base + i1 * (sides + 1) + j, c = b + sj, d = a + sj; if (sort > 1) out.push(a, d, b, d, c, b); else out.push(a, b, d, d, b, c); } } }; weave(full, 1, 1); weave(plain, coarse, 2);
  };
  const even = (n, f = x => x) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  grid(even(RINGS - 1), 48, 0, 0, 2); for (let l = 0; l < LIMBS; l++) grid([...even(46, x => x * 0.84), ...even(16, x => 0.84 + 0.16 * (1 - (1 - x) ** 1.8)).slice(1)], 16, l, 1, 2);
  grid([0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.53, 0.6, 0.66, 0.72, 0.77, 0.82, 0.86, 0.9, 0.93, 0.955, 0.975, 0.99, 1, 1.1], 72, 0, 2, 2); for (let d = 0; d < DROPS; d++) grid(even(d ? 8 : 22), d ? 10 : 28, d, 3, 2); // the first drop is the great one
  return { v: new Float32Array(v), full: new Uint16Array(full), plain: new Uint16Array(plain) };
}

/* ---------- how it is drawn ---------- */
const VS = shadow => HEAD + `
#define K ${POINTS}
#define L ${LIMBS}
#define N_ ${RINGS}
layout(location=0) in vec4 aV; uniform vec4 uS[N_],uAx[${AXIS}],uQ[K*L],uW[K*L],uRef[L],uTip[L],uRoot[L],uPool[${SPOKES}],uDrop[${DROPS}],uPull[${DROPS}],uHit,uYou; uniform vec3 uO,uBX,uBY,uBZ; uniform float uWear,uDew; uniform sampler3D uN3;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vT,vB; out vec4 vC,vM; out vec3 vH;'}
// uS: rings of the column: radius, height, cold light, how clear. uAx: its axis, evenly spaced in height. uQ: place and radius of a stream. uW: how broad and flat it is, cold light, metres along, how clear.
// uRef: a vector the stream never runs along, and how far it is worn away. uTip: size of the drop at its end, its length, a seed, how thin the neck above the drop is. uRoot: where a stream leaves the column, and the radius there.
vec4 bs(float f){ float g=1.-f; return vec4(g*g*g,3.*f*f*f-6.*f*f+4.,-3.*f*f*f+3.*f*f+3.*f+1.,f*f*f)/6.; }
vec4 bd(float f){ float g=1.-f; return vec4(-g*g,3.*f*f-4.*f,-3.*f*f+2.*f+1.,f*f)*.5; }
void at(int l,float u,out vec4 q,out vec3 d,out vec4 e){ float x=sat(u)*float(K-3); int i=min(int(x),K-4),k=l*K+i; float f=x-float(i); vec4 w=bs(f),g=bd(f); q=uQ[k]*w.x+uQ[k+1]*w.y+uQ[k+2]*w.z+uQ[k+3]*w.w; d=normalize(uQ[k].xyz*g.x+uQ[k+1].xyz*g.y+uQ[k+2].xyz*g.z+uQ[k+3].xyz*g.w+1e-7); e=uW[k]*w.x+uW[k+1]*w.y+uW[k+2]*w.z+uW[k+3]*w.w; }
vec4 ring(float u,out vec4 d){ float x=sat(u)*float(N_-3); int i=min(int(x),N_-4); float f=x-float(i); vec4 w=bs(f),g=bd(f); d=uS[i]*g.x+uS[i+1]*g.y+uS[i+2]*g.z+uS[i+3]*g.w; return uS[i]*w.x+uS[i+1]*w.y+uS[i+2]*w.z+uS[i+3]*w.w; }
vec3 axis(float y){ float x=clamp(y/${TALL.toFixed(1)},0.,.999)*float(${AXIS}-3); int i=int(x); vec4 w=bs(x-float(i)); return uAx[i].xyz*w.x+uAx[i+1].xyz*w.y+uAx[i+2].xyz*w.z+uAx[i+3].xyz*w.w; }
vec3 way(float a){ return uBZ*sin(a)-uBX*cos(a); }
// The column is not quite round: two and three broad folds that turn slowly as they climb. A part of the radius.
float folds(float a,float y,float R){ float t=uTime,g=.05+.15*R; vec3 c=vec3(cos(a)*g,0.,sin(a)*g),q=c*.5+vec3(0.,y*.06-t*.055,0.),p=c+vec3(.4,y*.15-t*.13,.4); return .035*cos(2.*a+y*.21-t*.34)+.16*(textureLod(uN3,q,1.5).b-.5)+.3/(.8+.35*R)*(textureLod(uN3,p,2.).b-.5); }
// Edge of the pool and height of the ground in direction a, r metres out.
vec4 spoke(float a){ float x=fract(a/6.2831853)*${SPOKES}.; int i=int(x); vec4 w=bs(x-float(i)); return uPool[(i+${SPOKES - 1})%${SPOKES}]*w.x+uPool[i%${SPOKES}]*w.y+uPool[(i+1)%${SPOKES}]*w.z+uPool[(i+2)%${SPOKES}]*w.w; }
float land(vec4 p,float r){ float x=min(r,11.5)/4.; return x*(p.y*(x-2.)*(x-3.)*.5-p.z*(x-1.)*(x-3.)*.5+p.w*(x-1.)*(x-2.)/6.); }
struct Pt{ vec3 p,c; float v,r; vec4 e; };
Pt skin(vec2 ua){ int l=int(aV.z+.5); float a=ua.y; Pt o; o.e=vec4(0);
 if(aV.w>2.5){ // a loose drop: round when it is slow, drawn out behind when it falls
  vec4 q=uDrop[l],s=uPull[l]; float k=length(s.xyz),b=ua.x*PI; vec3 y=k>.01?s.xyz/k:uBY,x=normalize(cross(y,uBZ)+1e-4),z=cross(x,y); float c=cos(b),w=sin(b)*(1.-.45*min(k,1.)*c)/sqrt(1.+k)*(1.+.05*sin(3.*a+uTime*3.+s.w*9.)); o.c=q.xyz; o.p=q.xyz+q.w*((x*cos(a)+z*sin(a))*w+y*c*(1.+k*(c>0.?1.:.25)+.05*sin(uTime*4.+s.w*7.))); o.v=c*q.w; o.r=q.w; o.e.y=uDew; return o; }
 if(aV.w>1.5){ // the pool: rings run outward over it, a lip stands at its edge, and it is shallow round the traveller
  vec4 d,m=ring(0.,d),P=spoke(a); vec3 dir=way(a),A=axis(m.y); float x=ua.x,E=max(P.x,m.x+.5),r=mix(m.x,E,min(x,1.)),lip=max(0.,x-.4)/.6,T=.5,h=T+(m.y-T)*pow(1.-min(x,1.),1.25)+.1*exp(-(x-.86)*(x-.86)*90.);
  h+=(.11*sin(r*2.2-uTime*1.9+.6*sin(a*3.+uTime*.3))+.035*sin(r*4.3-uTime*3.3+a*2.))*smoothstep(0.,.25,x); { float R=length(A+dir*r-uHit.xyz),w=R-uHit.w*4.5; h+=.3*exp(-w*w*2.)*exp(-uHit.w*1.6)*sin(w*4.+1.6); }
  { /* low round the traveller, and all the way from there to the eye */ vec3 g=A+dir*r-uYou.xyz,s=-uO-uYou.xyz; g-=uBY*dot(g,uBY); s-=uBY*dot(s,uBY); float n=length(g-s*sat(dot(g,s)/max(dot(s,s),1e-3))); h*=mix(1.,.16+.84*smoothstep(.6,3.,n),uYou.w*smoothstep(0.,.25,x)); } h*=pow(max(1.-lip*lip*lip*lip,0.),.62); if(x>1.) h=-.8; o.c=A+dir*r*.9-uBY; o.p=A+dir*r+uBY*(h+land(P,r)); o.v=m.y-(r-m.x); o.r=r; return o; }
 vec4 q,e; vec3 d; at(l,ua.x,q,d,e); vec3 X=normalize(cross(d,uRef[l].xyz)+1e-6),Z=cross(X,d); float R=q.w,v=e.z;
 { // swellings run along a stream into the drop that hangs from its end
  vec4 T=uTip[l]; float m=(1.-ua.x)*T.y,nk=(m-T.x*2.3)/(T.x*1.1+.01),neck=exp(-nk*nk),beads=smoothstep(.55,1.,ua.x); R*=1.+.05*cos(2.*a+v*.5-uTime*.6)+.28*pow(.5+.5*sin(v*1.05-uTime*2.4+T.z*9.),4.)*(1.-.5*beads)+beads*(.7*pow(.5+.5*sin(v*2.6-uTime*4.2+T.z*5.),2.)-.3); R*=1.-T.w*neck; /* it breaks up into beads towards its end */
  float b=sqrt(max(T.x*T.x-(m-T.x)*(m-T.x),0.)),n=R*smoothstep(0.,T.x+.01,m),h=max(.22-abs(b-n),0.)/.22; R=max(b,n)+h*h*.055*smoothstep(0.,.1,m); e.x*=smoothstep(0.,3.,m); }
 float f=1.+e.x; o.c=q.xyz; o.p=q.xyz+(X*cos(a)*f+Z*sin(a)/f)*R; o.v=v; o.r=R; o.e=e; return o; }
void main(){ float a=aV.y*6.2831853; int l=int(aV.z+.5); vec3 P,N=vec3(0),T=vec3(0),B=vec3(0); float v,r; vec4 e=vec4(0);
 if(aV.w<.5){ // the column, with the slope of its rings
  vec4 d,m=ring(aV.x,d); vec3 dir=way(a),tan_=uBX*sin(a)+uBZ*cos(a); float k=smoothstep(1.4,3.2,m.y),F=folds(a,m.y,m.x),R=m.x*(1.+k*F); P=axis(m.y)+uBY*m.y+dir*R; P+=uBY*land(spoke(a),R)*smoothstep(4.5,1.15,m.y); v=m.y; r=m.x; e=vec4(0,m.z,0,m.w);
  ${shadow ? '' : 'float Fa=(folds(a+.06,m.y,m.x)-folds(a-.06,m.y,m.x))/.12,Fy=(folds(a,m.y+.12,m.x)-folds(a,m.y-.12,m.x))/.24; vec2 g=normalize(vec2(d.y,-d.x-d.y*m.x*Fy*k)+vec2(1e-6,0.)); N=normalize(dir*g.x+uBY*g.y-tan_*Fa*k*g.x); T=tan_; B=normalize(cross(N,T));'}
 } else { Pt o=skin(vec2(aV.x,a)); P=o.p; v=o.v; r=o.r; e=o.e;
  ${shadow ? '' : `float eu=aV.w>2.5?.02:aV.w>1.5?.006:.0016,ea=.03; Pt u=skin(vec2(aV.x+(aV.x>.985?-eu:eu),a)),w=skin(vec2(aV.x,a+ea)); T=w.p-o.p; B=(u.p-o.p)*(aV.x>.985?-1.:1.); N=cross(T,B); vec3 out_=P-o.c; if(dot(N,out_)<0.) N=-N; N=normalize(N+out_*1e-6); T=normalize(T+1e-6); B=normalize(B+1e-6);
  // where a stream leaves the column it takes on the skin of the column
  if(aV.w<1.5&&uRoot[l].w>0.){ vec3 q=P-uRoot[l].xyz; q-=uBY*dot(q,uBY); float n=length(q); N=normalize(mix(N,q/max(n,1e-3),smoothstep(1.1,.05,n-uRoot[l].w)*smoothstep(.4,.1,aV.x))); }`} }
 vec3 rel=uO+P; float worn=aV.w<.5?uWear:aV.w<1.5?uRef[l].w:uWear;
 ${shadow ? 'gl_Position=uSMat*vec4(worn>.55?vec3(0):rel,1);' : 'vRel=rel; vN=N; vT=T; vB=B; vC=vec4(cos(a),sin(a),v,r); vM=vec4(aV.w,e.y,e.w,0.); vH=vec3(dot(P,uBY),worn,aV.w>2.5?uPull[l].w:aV.w>.5&&aV.w<1.5?uTip[l].z+float(l)*.37:0.); gl_Position=uVP*vec4(rel,1);'} }`;

// What both passes need: the wear, the small ripples, the way a look goes on inside the water.
const WATER = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vT,vB; in vec4 vC,vM; in vec3 vH; uniform float uCool; uniform vec4 uSeeE,uSpark; uniform sampler3D uN3;
#define KIND vM.x
// Worn away while it burns, right before the eye, and wherever it stands between the eye and the traveller. The pool stays: it hides nobody. x: how much of the edge, y: does it burn.
vec2 worn(){ float D=length(vRel),t=dot(vRel,uSeeE.xyz),L=uSeeE.w,low=smoothstep(1.,2.6,vH.x)*(KIND>1.5&&KIND<2.5?0.:1.),hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t))*low:0.,cl=max(smoothstep(4.,1.4,D)*low,hide),dw=vH.y,di=max(dw,cl); if(di<.002) return vec2(0);
 vec3 q=vec3(vC.xy*(.3+.5*vC.w),vC.z*.6)*.35+vH.z; float n=mix(textureLod(uN3,q,0.).b,textureLod(uN3,q*3.1,0.).b,.4)*1.5-.25-di*1.45+.16; if(n<0.) discard; float r=smoothstep(.2,0.,n); return vec2(r*(1.-.75*step(dw,cl)),uCool<.5&&cl<=dw?1.:0.); }
// Ripples: broad slow swells that climb, as on thick black water, and small ones over them for whoever stands close. Returns the height; N is bent.
float ripples(inout vec3 N,out vec3 fine){ float r=max(vC.w,.05),v=vC.z,D=length(vRel),t=uTime,tw=v*.1-t*.1,c=cos(tw),s=sin(tw); bool drop=vM.x>2.5; float g=.13+.13*r; vec2 a=vec2(vC.x*c-vC.y*s,vC.x*s+vC.y*c); float e=.05+D*.0017; vec3 T=normalize(vT),B=normalize(vB);
 vec3 q=vec3(a.x*g,v*.1-t*.085,a.y*g)+vH.z,qa=vec3(-a.y,0.,a.x)*g/r*e,qb=vec3(0.,.1*e,0.)+qa*.1*r; float lod=max(2.3,log2(e*128.*g/r));
 #define HT(p) textureLod(uN3,p,lod).b
 float h=HT(q),A=(drop?.1:mix(.34,.3,smoothstep(2.6,5.5,r)))*smoothstep(260.,40.,D); vec3 G=(T*(HT(q+qa)-h)+B*(HT(q+qb)-h))/e*A; fine=vec3(0);
 float f=smoothstep(40.,9.,D)*(drop?.2:1.); if(f>0.){ vec3 p=vec3(a.x*g,v*.16-t*.2,a.y*g)*3.1+.37,pa=qa*3.1*.5,pb=vec3(0.,.16*3.1*.5*e,0.)+pa*.1*r; float l2=max(1.2,log2(e*64.*3.1*g/r)),n=textureLod(uN3,p,l2).b; fine=(T*(textureLod(uN3,p+pa,l2).b-n)+B*(textureLod(uN3,p+pb,l2).b-n))/(e*.5)*mix(.04,.018,smoothstep(2.6,5.5,r))*f; G+=fine; }
 float m=length(G); G*=min(1.,.9/max(m,1e-3)); N=normalize(N-G); return h; }
// Water so clear and thin that it is drawn by the second pass alone. Its edges stay solid: they are what one sees of a sheet of water.
bool thin(vec3 V){ return vM.z>.55&&KIND<1.5&&dot(normalize(vN),V)>.36; }
// Light of the spark that comes back out of the water along the bent look: a hard point in a soft bloom.
float inner(vec3 N,vec3 V){ vec3 d=refract(-V,N,.8),s=uSpark.xyz-vRel; float a=max(dot(s,d),0.),m=dot(s,s)-a*a; return uSpark.w*(exp(-a*.2)*(.05/(m+.03)+.03*exp(-m*.9))+.006*exp(-dot(s,s)*.12)); }
// Is that direction in the picture, so that the second pass can mirror it from there?
float seen(vec3 R,out vec2 u){ vec4 q=uVP*vec4(R,0.); u=vec2(0); if(q.w<=.02) return 0.; u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(1.),vec2(.88),u); return e.x*e.y; }
`;
const FS = WATER + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uFarK,uBurn,uGlass;
void main(){ vec2 w=worn(); vec3 N=normalize(vN),N0=N,V=-normalize(vRel),fine; float D=length(vRel); if(thin(V)&&(uGlass>.5||ign(gl_FragCoord.xy)<.68*smoothstep(.5,.85,vM.z))) discard; bool pool=KIND>1.5&&KIND<2.5; float h=ripples(N,fine); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 float nv=sat(dot(N,V)),r=vC.w;
 // a thin lace of foam at the edge of the pool and where the column leaves it
 float fo=0.; if(KIND<.5&&vH.x<2.8||pool){ float g=.3+.42*r; vec3 q=vec3(vC.x*g,vC.z*.16-uTime*.105,vC.y*g)*1.6; float cover=pool?mix(.2,.36,smoothstep(5.5,8.,r)):.2*smoothstep(2.8,1.2,vH.x),n=textureLod(uN3,q+.21*h,0.).g,m=textureLod(uN3,q*3.7,0.).g; fo=smoothstep(1.-cover,1.18-cover,1.02-n*.66-m*.36+.12*(h-.4))*smoothstep(90.,20.,D); }
 // water as black as this mirrors little when it is looked at squarely, and much along its edges
 vec3 al=vec3(.05,.044,.04); float ro=mix(.05,.1,smoothstep(20.,120.,D)),glow=inner(normalize(mix(N0,N,.35)),V)*(1.-.6*fo);
 if(pool||vH.x<1.6){ vec3 R=reflect(-V,N),s=uSpark.xyz-vRel; float a=max(dot(s,R),0.),m=dot(s,s)-a*a; glow+=uSpark.w*(.1/(m+.3)+.03*exp(-m*.25))*smoothstep(1.6,1.,vH.x)*(1.-fo); } // the pool mirrors the spark
 // light that got in through one side gathers on the other, as in a glass rod; cold light runs along the edges
 float into=pow(sat(dot(refract(-V,N,.75),uSun)*1.02),14.)*exp(-r*.7)*uFarK*.5,rim=vM.y*pow(1.-nv,2.5);
 float lit=sat(sqrt(sat(glow+into*.35))+rim+w.x*(1.-w.y)),hot=sat(max(w.x*w.y,uBurn*(smoothstep(.02,.002,abs(h-.5))*.8+.05)*(pool?.55:1.)));
 vec2 u; float mir=uGlass*seen(reflect(-V,N),u); float me=1.-max(lit,hot); al=mix(al,vec3(.2,.23,.3),fo); al=mix(al,mix(COLD,vec3(.86,.92,1.),sat(glow*.5-.3)),lit); al=mix(al,fire(hot*.62),hot);
 o0=vec4(sqrt(al),ro+.5*fo); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*.62,hot*.66),me*(1.-fo),mix(1.,.12,mir*(1.-fo)),uId); }`;
// What shines through, and what the picture itself can mirror: sky and clouds behind the warden on every edge that turns away from the eye.
const GLASS = WATER + `out vec4 o; uniform sampler2D uZ,uSrc; uniform float uClear,uFarK,uShow;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); if(gl_FragCoord.z<texelFetch(uZ,px,0).r*.9993) discard; vec2 w=worn(); vec3 N=normalize(vN),N0=N,V=-normalize(vRel),fine; float D=length(vRel); bool pool=KIND>1.5&&KIND<2.5; float h=ripples(N,fine); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 float nv=sat(dot(N,V)),F=.03+.97*pow(1.-nv,5.),r=vC.w; vec3 c=vec3(0); vec2 u;
 vec3 R=reflect(-V,N); float k=seen(R,u); if(k>0.){ float z=textureLod(uZ,u,0.).r; k*=z<=0.||uNear/z>D*1.15?1.:.25; c+=min(textureLod(uSrc,u,0.).rgb,vec3(30.))*F*k; }
 bool film=thin(V); if(film) c+=min(textureLod(uSrc,k>0.?u:vec2(clamp(.5+.5*dot(R,normalize(uCX)),.03,.97),.93),0.).rgb,vec3(12.))*(1.-k)*F+uSunCol*uFarK*pow(sat(dot(R,uSun)),500.)*3.+COLD*vM.y*pow(1.-nv,2.)*uShow;
 if(!pool){ // a look through the rod comes out on the other side, turned upside down; what comes through black water is smoky, never blue
  vec3 S=mix(N0,N,.8); vec2 s=vec2(dot(S,normalize(uCX)),dot(S,normalize(uCY))); float th=2.*r*sat(dot(N0,V))+.05,foc=.5/length(uCY); vec3 T=exp(-th*mix(vec3(1.5,1.55,1.8),vec3(.3,.33,.42),vM.z)); vec2 uv=gl_FragCoord.xy/uRes,off=s*vec2(uRes.y/uRes.x,1.)*foc*(r*mix(3.4,4.6,vM.z)+.2)/D; 
  vec3 b=vec3(0); for(int i=0;i<3;i++){ vec2 q=uv-off*(1.+.016*float(i-1)); q=clamp(q,vec2(.002),vec2(.998)); float z=textureLod(uZ,q,0.).r; vec3 a=min(textureLod(uSrc,q,0.).rgb,vec3(12.)); float ok=film||z<=0.||uNear/z>D+r*.5?1.:.06; b+=a*ok*vec3(i==0,i==1,i==2); }
  c+=b*T*(1.-F)*uClear*.85; }
 o=vec4(c,film?1.:0.)*(1.-w.x); }`;

// The waters of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Waters {
  static of(fx) { return fx.R.standingWater || (fx.R.standingWater = new Waters(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, m0 = g.mark, me = this; this.P = g.program('water', VS(false), FS); this.S = g.program('waterS', VS(true), HEAD + 'void main(){}'); this.G = g.program('waterG', VS(false), GLASS);
    const gl = g.gl, M = buildWater(); this.n = [M.full.length, M.plain.length]; const vb = g.buf(M.v); this.v = [M.full, M.plain].map(ix => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); g.buf(ix, true); gl.bindVertexArray(null); return v; });
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); }; g.mark = function (n, ...more) { if (n === 'post') me.glass(); return m0.call(this, n, ...more); };
  }
  ready() { if (this.ok) return true; const q = [this.P, this.S, this.G]; for (const p of q) if (!p.ready && !this.g.done(p)) return false; for (const p of q) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  live() { return this.list.length > 0 && this.at === this.fx.R.frame - 1 && this.ready(); }
  get lite() { const q = this.fx.R.q; return !!(q && q.fauna < 1); }
  get low() { const q = this.fx.R.q; return !!(q && q.fauna < 0.5); }
  mesh(k) { const gl = this.g.gl; gl.bindVertexArray(this.v[k]); gl.drawElements(gl.TRIANGLES, this.n[k], gl.UNSIGNED_SHORT, 0); }
  draw(U, shadow) {
    if (!this.live()) return; const { g } = this, gl = g.gl; if (!shadow) gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(shadow ? this.S : this.P, { ...U, ...b, uGlass: this.low ? 0 : 1 }); this.mesh(shadow || this.lite ? 1 : 0); } gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE);
  }
  // Is any part of it in the picture? M: the camera's matrix. The whole warden fits in a ball of 24 m about a point 12 m above its foot.
  static inView(b, M, R = 24) { if (!M) return true; const p = [0, 1, 2].map(i => b.uO[i] + b.uBY[i] * 12), row = i => { const v = M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i], w = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15], far = s => Math.hypot(M[3] + s * M[i], M[7] + s * M[4 + i], M[11] + s * M[8 + i]) * R; return w + v > -far(1) && w - v > -far(-1); }; return M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15] > -R && row(0) && row(1); }
  // The finished picture, half as large, is what the water bends and mirrors: copied once a frame, and only while the water is in it.
  glass() {
    if (this.low || !this.live()) return; const { g } = this, gl = g.gl, R = this.fx.R, on = this.list.filter(b => Waters.inView(b, g.common.uVP)); this.copies = (this.copies || 0) + (on.length ? 1 : 0); if (!on.length) return; const w = R.w >> 1, h = R.h >> 1; if (this.sw !== w || this.sh !== h) { if (this.sT) { gl.deleteTexture(this.sT.t); gl.deleteFramebuffer(this.sF); } this.sT = g.tex('2d', 'rgba16f', w, h); this.sF = g.fbo([this.sT]); this.sw = w; this.sh = h; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.hdrOnly); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sF); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); g.bind(R.hdrOnly, R.w, R.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE); for (const b of on) { g.use(this.G, { ...b, uZ: R.zT, uSrc: this.sT, uFarK: 1 - 0.86 * this.fx.night, uShow: 0.02 + 0.3 * (1 - this.fx.night) }); this.mesh(this.lite ? 1 : 0); } gl.bindVertexArray(null); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  }
}
