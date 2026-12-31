// Standing water for the archipelago warden: a pool that climbs up into a column, arms that leave it, and loose drops.
// It is one mesh. The vertex shader bends it along smooth curves given by a few points each, so nothing has a joint:
//   the pool lies on the real ground and has a raised lip; the column starts where the pool ends;
//   where an arm leaves the column both skins swell towards each other and share one normal, as liquids do;
//   the end of an arm is a hanging drop.
// The water is black and mirrors the sky, with the cold spark seen through its moving skin. A second pass, just before the smoke is painted,
// lets the picture behind shine through wherever the water is thin, bent and upside down as in a glass rod.
// Places are along the world's axes, in metres from the point on the ground where the warden stands.
import { HEAD } from '../shaders.js';

export const LIMBS = 5, POINTS = 16, SPOKES = 24, DROPS = 30; // the column and four arms, points along each, directions in which the pool is measured, loose drops
export const REACH = [4, 8, 12]; // how far out the ground under the pool is measured

/* ---------- the mesh ---------- */
// Corners: way along (0..1), way round (0..1), limb or drop, sort (0 column, 1 arm, 2 pool, 3 drop).
export function buildWater() {
  const v = [], full = [], plain = [], grid = (ways, sides, limb, sort, coarse) => {
    const base = v.length / 4; for (const u of ways) for (let j = 0; j <= sides; j++) v.push(u, j / sides, limb, sort);
    // the pool runs outward and a drop downward, so their triangles are wound the other way round
    const weave = (out, si, sj) => { for (let i = 0; i < ways.length - 1; i += si) { const i1 = Math.min(i + si, ways.length - 1); for (let j = 0; j < sides; j += sj) { const a = base + i * (sides + 1) + j, b = base + i1 * (sides + 1) + j, c = b + sj, d = a + sj; if (sort > 1) out.push(a, d, b, d, c, b); else out.push(a, b, d, d, b, c); } } }; weave(full, 1, 1); weave(plain, coarse, 2);
  };
  const even = (n, f = x => x) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  // rings lie closer together where the shape turns quickly: at the foot, and round the drop at the end of an arm
  grid([...even(76, x => 0.9 * (0.32 * x + 0.68 * x ** 1.35)), ...even(20, x => 0.9 + 0.1 * (1 - (1 - x) ** 1.8)).slice(1)], 56, 0, 0, 2); for (let l = 1; l < LIMBS; l++) grid([...even(60, x => x * 0.84), ...even(20, x => 0.84 + 0.16 * (1 - (1 - x) ** 1.8)).slice(1)], 18, l, 1, 2);
  grid([0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.53, 0.6, 0.66, 0.72, 0.77, 0.82, 0.86, 0.9, 0.93, 0.955, 0.975, 0.99, 1, 1.1], 72, 0, 2, 2); for (let d = 0; d < DROPS; d++) grid(even(10), 12, d, 3, 2);
  return { v: new Float32Array(v), full: new Uint16Array(full), plain: new Uint16Array(plain) };
}

/* ---------- how it is drawn ---------- */
const VS = shadow => HEAD + `
#define K ${POINTS}
#define L ${LIMBS}
layout(location=0) in vec4 aV; uniform vec4 uQ[K*L],uW[K*L],uRef[L],uTip[L],uPool[${SPOKES}],uDrop[${DROPS}],uPull[${DROPS}],uHit; uniform vec3 uO,uBX,uBY,uBZ; uniform sampler3D uN3;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vT,vB; out vec4 vC,vM; out vec3 vH;'}
// uQ: place and radius. uW: how flat it is, cold light, metres along, how clear. uRef: a vector the limb never runs along, and how far it is worn away. uTip: size of the drop at its end, its length, a seed, how thin the neck above the drop is.
vec4 bs(float f){ float g=1.-f; return vec4(g*g*g,3.*f*f*f-6.*f*f+4.,-3.*f*f*f+3.*f*f+3.*f+1.,f*f*f)/6.; }
vec4 bd(float f){ float g=1.-f; return vec4(-g*g,3.*f*f-4.*f,-3.*f*f+2.*f+1.,f*f)*.5; }
void at(int l,float u,out vec4 q,out vec3 d,out vec4 e){ float x=sat(u)*float(K-3); int i=min(int(x),K-4),k=l*K+i; float f=x-float(i); vec4 w=bs(f),g=bd(f); q=uQ[k]*w.x+uQ[k+1]*w.y+uQ[k+2]*w.z+uQ[k+3]*w.w; d=normalize(uQ[k].xyz*g.x+uQ[k+1].xyz*g.y+uQ[k+2].xyz*g.z+uQ[k+3].xyz*g.w+1e-7); e=uW[k]*w.x+uW[k+1]*w.y+uW[k+2]*w.z+uW[k+3]*w.w; }
// The skin: twisted strands with sharp valleys between them that climb along the limb, and slow uneven swellings. A part of the radius.
float strands(float a,float v,float s){ float t=uTime; a+=.4*sin(v*.47-t*.5+s*6.)+v*.21; vec3 q=vec3(cos(a)*.31,v*.06-t*.07,sin(a)*.31)+s*vec3(.37,.11,.73); float n=textureLod(uN3,q,1.).b-.5; return .3*(abs(cos(a+v*.12-t*.4))-.64)+.15*(abs(cos(a*1.5-v*.3-t*.75+s*3.))-.64)+.07*(abs(cos(a*2.5+v*.55-t*1.3+s*5.))-.64)+.75*n; }
// Edge of the pool and height of the ground in direction a, r metres out.
vec4 spoke(float a){ float x=fract(a/6.2831853)*${SPOKES}.; int i=int(x); vec4 w=bs(x-float(i)); return uPool[(i+${SPOKES - 1})%${SPOKES}]*w.x+uPool[i%${SPOKES}]*w.y+uPool[(i+1)%${SPOKES}]*w.z+uPool[(i+2)%${SPOKES}]*w.w; }
float land(vec4 p,float r){ float x=min(r,11.5)/4.; return x*(p.y*(x-2.)*(x-3.)*.5-p.z*(x-1.)*(x-3.)*.5+p.w*(x-1.)*(x-2.)/6.); }
struct Pt{ vec3 p,c; float v,r; vec4 e; };
Pt skin(vec2 ua){ int l=int(aV.z+.5); float a=ua.y; Pt o; o.e=vec4(0);
 if(aV.w>2.5){ // a loose drop: round when it is slow, drawn out behind when it falls
  vec4 q=uDrop[l],s=uPull[l]; float k=length(s.xyz),b=ua.x*PI; vec3 y=k>.01?s.xyz/k:uBY,x=normalize(cross(y,uBZ)+1e-4),z=cross(x,y); float c=cos(b),w=sin(b)*(1.-.45*min(k,1.)*c)/sqrt(1.+k)*(1.+.08*sin(3.*a+uTime*3.+s.w*9.)); o.c=q.xyz; o.p=q.xyz+q.w*((x*cos(a)+z*sin(a))*w+y*c*(1.+k*(c>0.?1.:.25)+.07*sin(uTime*4.+s.w*7.))); o.v=c*q.w; o.r=q.w; return o; }
 vec4 q,e; vec3 d; if(aV.w>1.5){ // the pool
  at(0,0.,q,d,e); vec3 X=normalize(cross(d,uRef[0].xyz)),Z=cross(X,d),dir=X*cos(a)+Z*sin(a); vec4 P=spoke(a); float x=ua.x,E=max(P.x,q.w+.5),r=mix(q.w,E,min(x,1.)),y0=dot(q.xyz,uBY),lip=max(0.,x-.3)/.7,T=.62,h=T+(y0-T)*(1.-x)*(1.-x)+.1*exp(-(x-.6)*(x-.6)*30.);
  h+=(.05*sin(r*2.1+uTime*2.+2.*sin(a*2.+uTime*.3))+.035*sin(r*3.7+uTime*3.1+a*3.))*smoothstep(0.,.25,x); { float R=length(q.xyz-uBY*y0+dir*r-uHit.xyz),w=R-uHit.w*4.5; h+=.3*exp(-w*w*2.)*exp(-uHit.w*1.6)*sin(w*4.+1.6); }
  h*=pow(max(1.-lip*lip*lip,0.),.7); if(x>1.) h=-.8; o.c=q.xyz+dir*r*.9-uBY; o.p=q.xyz-uBY*y0+dir*r+uBY*(h+land(P,r)); o.v=q.w-r; o.r=r; o.e=vec4(0,e.y,0,0); return o; }
 at(l,ua.x,q,d,e); vec3 X=normalize(cross(d,uRef[l].xyz)+1e-6),Z=cross(X,d); float R=q.w,v=e.z,s=float(l)*1.7;
 { // swellings travel along an arm into the drop that hangs from its end; the column ends in such a drop as well
  vec4 T=uTip[l]; bool arm=aV.w>.5; float m=(1.-ua.x)*T.y,nk=(m-T.x*2.3)/(T.x*1.1+.01),neck=exp(-nk*nk); R*=arm?1.+.5*strands(a,v*1.7,s+T.z)+.3*pow(.5+.5*sin(v*1.15-uTime*1.5+T.z*9.),7.):1.+strands(a,v,0.)*smoothstep(.8,4.5,v)*mix(1.,.5,smoothstep(.7,.95,ua.x)); R*=1.-T.w*neck; R*=1.+smoothstep(.72,1.,ua.x)*(.75*pow(.5+.5*sin(v*2.9-uTime*2.2+T.z*5.),2.)-.4); /* a jet breaks up into beads towards its end */ float b=sqrt(max(T.x*T.x-(m-T.x)*(m-T.x),0.)),n=R*smoothstep(0.,T.x+.01,m),h=max(.22-abs(b-n),0.)/.22; R=max(b,n)+h*h*.055*smoothstep(0.,.1,m); e.x*=smoothstep(0.,3.,m); }
 float f=1.+e.x; o.c=q.xyz; o.p=q.xyz+(X*cos(a)*f+Z*sin(a)/f)*R; o.v=v; o.r=R; o.e=e;
 if(aV.w<.5){ float h=dot(o.p,uBY); if(h<4.5){ float r=length(o.p-uBY*h); o.p+=uBY*land(spoke(a),r)*smoothstep(4.5,1.15,h); } } return o; }
// Nearest place on the way from a to b, whose radii are in w: signed distance and the direction away from it.
void near(vec3 p,vec4 a,vec4 b,inout float m,inout vec3 n){ vec3 e=b.xyz-a.xyz; float t=sat(dot(p-a.xyz,e)/max(dot(e,e),1e-4)); vec3 q=p-a.xyz-e*t; float l=length(q),d=l-mix(a.w,b.w,t); if(d<m){ m=d; n=q/max(l,1e-4); } }
void main(){ float a=aV.y*6.2831853; Pt o=skin(vec2(aV.x,a)); vec3 P=o.p,N=vec3(0),T=vec3(0),B=vec3(0); int l=int(aV.z+.5); float seam=0.,melt=.55;
 ${shadow ? '' : `{ float eu=aV.w>2.5?.02:aV.w>1.5?.006:.0016,ea=.03; Pt u=skin(vec2(aV.x+(aV.x>.985?-eu:eu),a)),w=skin(vec2(aV.x,a+ea)); T=w.p-o.p; B=(u.p-o.p)*(aV.x>.985?-1.:1.); N=cross(T,B); vec3 out_=P-o.c+uBY*(aV.w<.5?o.r*.35*smoothstep(3.,0.,dot(P,uBY)):0.); if(dot(N,out_)<0.) N=-N; N=normalize(N+out_*1e-6); T=normalize(T+1e-6); B=normalize(B+1e-6); }`}
 // where an arm leaves the column, both swell into one another
 if(aV.w<1.5){ vec3 G=${shadow ? 'normalize(P-o.c+1e-5)' : 'N'},S=vec3(0); float wS=0.; for(int j=(aV.w<.5?1:0);j<(aV.w<.5?L:1);j++){ if(aV.w<.5&&uTip[j].y<.1) continue; float m=1e3; vec3 n=G; for(int i=0;i<(aV.w<.5?8:K-1);i++) near(P,uQ[j*K+i],uQ[j*K+i+1],m,n); float h=max(melt-abs(m),0.)/melt; P+=G*h*h*melt*.25; float w=(.5-.5*clamp(m/melt,-1.,1.))*step(abs(m),melt); if(m<-melt) w=1.; S+=n*w; wS=max(wS,w); } if(wS>0.){ N=normalize(N*(1.-wS)+S); seam=wS; } }
 vec3 rel=uO+P;
 ${shadow ? 'gl_Position=uSMat*vec4(uRef[aV.w<1.5?l:0].w>.55?vec3(0):rel,1);' : 'vRel=rel; vN=N; vT=T; vB=B; vC=vec4(cos(a),sin(a),o.v,o.r); vM=vec4(aV.w,o.e.y,o.e.w,1.-abs(seam*2.-1.)); vH=vec3(dot(P,uBY),uRef[aV.w<1.5?l:0].w,aV.w>2.5?uPull[l].w:aV.w>.5&&aV.w<1.5?uTip[l].z+float(l)*.37:0.); gl_Position=uVP*vec4(rel,1);'} }`;

// What both passes need: the wear, the small ripples, the way a look goes on inside the water.
const WATER = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vT,vB; in vec4 vC,vM; in vec3 vH; uniform float uCool; uniform vec4 uSeeE,uSpark; uniform sampler3D uN3;
#define KIND vM.x
// Worn away while it burns, right before the eye, and wherever it stands between the eye and the traveller. The pool stays: it hides nobody. x: how much of the edge, y: does it burn.
vec2 worn(){ float D=length(vRel),t=dot(vRel,uSeeE.xyz),L=uSeeE.w,low=smoothstep(1.,2.6,vH.x)*(KIND>1.5&&KIND<2.5?0.:1.),hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t))*low:0.,cl=max(smoothstep(4.,1.4,D)*low,hide),dw=vH.y,di=max(dw,cl); if(di<.002) return vec2(0);
 vec3 q=vec3(vC.xy*(.3+.5*vC.w),vC.z*.6)*.35+vH.z; float n=mix(textureLod(uN3,q,0.).b,textureLod(uN3,q*3.1,0.).b,.4)*1.5-.25-di*1.45+.16; if(n<0.) discard; float r=smoothstep(.2,0.,n); return vec2(r*(1.-.75*step(dw,cl)),uCool<.5&&cl<=dw?1.:0.); }
// Ripples: long smooth folds drawn out along the flow, as on thick black water, and small ones over them for whoever stands close. Returns the height; N is bent.
float ripples(inout vec3 N,out vec3 fine){ float r=max(vC.w,.05),v=vC.z,D=length(vRel),t=uTime,tw=v*.33-t*.12,c=cos(tw),s=sin(tw); bool drop=vM.x>2.5; float g=.14+.15*r; vec2 a=vec2(vC.x*c-vC.y*s,vC.x*s+vC.y*c); float e=.05+D*.0017; vec3 T=normalize(vT),B=normalize(vB);
 vec3 q=vec3(a.x*g,v*.05-t*.062,a.y*g)+vH.z,qa=vec3(-a.y,0.,a.x)*g/r*e,qb=vec3(0.,.05*e,0.)+qa*.33*r; float lod=max(2.3,log2(e*128.*g/r));
 #define HT(p) textureLod(uN3,p,lod).b
 float h=HT(q),A=(drop?.12:mix(.62,.3,smoothstep(2.6,5.5,r)))*smoothstep(260.,40.,D); vec3 G=(T*(HT(q+qa)-h)+B*(HT(q+qb)-h))/e*A; fine=vec3(0);
 float f=smoothstep(40.,9.,D)*(drop?.2:1.); if(f>0.){ vec3 p=vec3(a.x*g,v*.11-t*.17,a.y*g)*3.1+.37,pa=qa*3.1*.5,pb=vec3(0.,.11*3.1*.5*e,0.)+pa*.33*r; float l2=max(1.2,log2(e*64.*3.1*g/r)),n=textureLod(uN3,p,l2).b; fine=(T*(textureLod(uN3,p+pa,l2).b-n)+B*(textureLod(uN3,p+pb,l2).b-n))/(e*.5)*mix(.05,.018,smoothstep(2.6,5.5,r))*f; G+=fine; }
 float m=length(G); G*=min(1.,.9/max(m,1e-3)); N=normalize(N-G); return h; }
// Light of the spark that comes back out of the water along the bent look: a hard point, broken by the ripples, in a soft bloom.
float inner(vec3 N,vec3 V){ vec3 d=refract(-V,N,.75),s=uSpark.xyz-vRel; float a=max(dot(s,d),0.),m=dot(s,s)-a*a; return uSpark.w*(exp(-a*.3)*(.05/(m+.04)+.09*exp(-m*.8))+.02*exp(-dot(s,s)*.2)); }
// Is that direction in the picture, so that the second pass can mirror it from there?
float seen(vec3 R,out vec2 u){ vec4 q=uVP*vec4(R,0.); u=vec2(0); if(q.w<=.02) return 0.; u=q.xy/q.w*.5+.5; vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(1.),vec2(.88),u); return e.x*e.y; }
`;
const FS = WATER + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uFarK,uBurn,uGlass;
void main(){ vec2 w=worn(); vec3 N=normalize(vN),V=-normalize(vRel),fine; float D=length(vRel); bool pool=KIND>1.5&&KIND<2.5; float h=ripples(N,fine); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 float nv=sat(dot(N,V)),r=vC.w;
 // a thin lace of foam where the water is drawn together, torn into threads as it climbs
 float fo=0.; if(KIND<.5||pool){ float tw=vC.z*.33-uTime*.12,c=cos(tw),s=sin(tw),g=.3+.42*r; vec2 a=vec2(vC.x*c-vC.y*s,vC.x*s+vC.y*c); float cover=pool?mix(.26,.4,smoothstep(5.5,8.5,r)):.26*smoothstep(3.,1.,vH.x); vec3 q=vec3(a.x*g,vC.z*.16-uTime*.105,a.y*g)*1.6; float n=textureLod(uN3,q+.21*h,0.).g,m=textureLod(uN3,q*3.7,0.).g; fo=smoothstep(1.-cover,1.18-cover,1.02-n*.66-m*.36+.12*(h-.4))*smoothstep(90.,20.,D); }
 vec3 al=vec3(.1,.092,.088); float ro=mix(.05,.11,smoothstep(20.,120.,D)),glow=inner(N,V)*(1.-.6*fo),veins=smoothstep(.035,0.,abs(h-.5))*vM.y;
 if(pool||vH.x<1.6){ vec3 R=reflect(-V,N),s=uSpark.xyz-vRel; float a=max(dot(s,R),0.),m=dot(s,s)-a*a; glow+=uSpark.w*(.1/(m+.3)+.03*exp(-m*.25))*smoothstep(1.6,1.,vH.x)*(1.-fo); } // the pool mirrors the spark
 // light that got in through one side gathers on the other, as in a glass rod
 vec3 L=uSun; float into=pow(sat(dot(refract(-V,N,.75),L)*1.02),18.)*exp(-r*.9)*uFarK*.5;
 float lit=sat(sqrt(sat(glow+veins*.35+into*.35))+w.x*(1.-w.y)),hot=sat(max(w.x*w.y,uBurn*(smoothstep(.06,0.,abs(h-.5))*1.2+.15)));
 vec2 u; float mir=uGlass*seen(reflect(-V,N),u); float me=1.-max(lit,hot); al=mix(al,vec3(.2,.23,.3),fo); al=mix(al,COLD,lit); al=mix(al,fire(hot*.62),hot);
 o0=vec4(sqrt(al),ro+.5*fo); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*.62,hot*.66),me*(1.-fo),mix(1.,.12,mir*(1.-fo)),uId); }`;
// What shines through, and what the picture itself can mirror: sky and clouds behind the warden on every edge that turns away from the eye.
const GLASS = WATER + `out vec4 o; uniform sampler2D uZ,uSrc; uniform float uClear;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); if(gl_FragCoord.z<texelFetch(uZ,px,0).r*.9993) discard; vec2 w=worn(); vec3 N=normalize(vN),N0=N,V=-normalize(vRel),fine; float D=length(vRel); bool pool=KIND>1.5&&KIND<2.5; float h=ripples(N,fine); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 float nv=sat(dot(N,V)),F=.045+.955*pow(1.-nv,5.),r=vC.w; vec3 c=vec3(0); vec2 u;
 vec3 R=reflect(-V,N); float k=seen(R,u); if(k>0.){ float z=textureLod(uZ,u,0.).r; k*=z<=0.||uNear/z>D*1.15?1.:.25; c+=min(textureLod(uSrc,u,0.).rgb,vec3(30.))*F*k; }
 if(!pool){ // a look through the rod comes out on the other side, turned upside down
  vec3 S=mix(N0,N,.8); vec2 s=vec2(dot(S,normalize(uCX)),dot(S,normalize(uCY))); float th=2.*r*sat(dot(N0,V))+.05,foc=.5/length(uCY); vec3 T=exp(-th*mix(vec3(3.4,2.7,2.2),vec3(2.2,1.6,1.15),vM.z)); vec2 uv=gl_FragCoord.xy/uRes,off=s*vec2(uRes.y/uRes.x,1.)*foc*(r*mix(3.4,4.6,vM.z)+.2)/D; 
  vec3 b=vec3(0); float W=0.; for(int i=0;i<3;i++){ vec2 q=uv-off*(1.+.07*float(i-1)); q=clamp(q,vec2(.002),vec2(.998)); float z=textureLod(uZ,q,0.).r; vec3 a=min(textureLod(uSrc,q,0.).rgb,vec3(12.)); float ok=z<=0.||uNear/z>D+r*.5?1.:.06; b+=a*ok*vec3(i==0,i==1,i==2); }
  c+=b*T*(1.-F)*uClear; }
 o=vec4(c*(1.-w.x),0.); }`;

// The waters of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Waters {
  static of(fx) { return fx.R.standingWater || (fx.R.standingWater = new Waters(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, m0 = g.mark, me = this; this.P = g.program('water', VS(false), FS); this.S = g.program('waterS', VS(true), HEAD + 'void main(){}'); this.G = g.program('waterG', VS(false), GLASS);
    const gl = g.gl, M = buildWater(); this.n = [M.full.length, M.plain.length]; const vb = g.buf(M.v); this.v = [M.full, M.plain].map(ix => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); g.buf(ix, true); gl.bindVertexArray(null); return v; });
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); }; g.mark = n => { if (n === 'post') me.glass(); m0(n); };
  }
  ready() { if (this.ok) return true; const q = [this.P, this.S, this.G]; for (const p of q) if (!p.ready && !this.g.done(p)) return false; for (const p of q) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  live() { return this.list.length > 0 && this.at === this.fx.R.frame - 1 && this.ready(); }
  get lite() { const q = this.fx.R.q; return !!(q && q.fauna < 1); }
  mesh(k) { const gl = this.g.gl; gl.bindVertexArray(this.v[k]); gl.drawElements(gl.TRIANGLES, this.n[k], gl.UNSIGNED_SHORT, 0); }
  draw(U, shadow) {
    if (!this.live()) return; const { g } = this, gl = g.gl; if (!shadow) gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(shadow ? this.S : this.P, { ...U, ...b, uGlass: 1 }); this.mesh(shadow || this.lite ? 1 : 0); } gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE);
  }
  // The finished picture, half as large, is what the water bends and mirrors.
  glass() {
    if (!this.live()) return; const { g } = this, gl = g.gl, R = this.fx.R, w = R.w >> 1, h = R.h >> 1; if (this.sw !== w || this.sh !== h) { if (this.sT) { gl.deleteTexture(this.sT.t); gl.deleteFramebuffer(this.sF); } this.sT = g.tex('2d', 'rgba16f', w, h); this.sF = g.fbo([this.sT]); this.sw = w; this.sh = h; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.hdrOnly); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sF); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); g.bind(R.hdrOnly, R.w, R.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(this.G, { ...b, uZ: R.zT, uSrc: this.sT }); this.mesh(this.lite ? 1 : 0); } gl.bindVertexArray(null); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  }
}
