// The stones of the barren warden: how they move and how they are drawn. barren-carve.js cuts them.
// Everything is one mesh; each piece moves as a rigid body with its own turn and place.
// Places are in metres, right-handed: x along the way it circles, y up, z outward from the middle of the hollow.
import { HEAD } from '../shaders.js';
import { STONES as CUT, HOLLOW, middle, order } from './barren-carve.js';
const { sin, cos, hypot, sqrt } = Math;
export { HOLLOW };

// Its way round: lean is how far the axis of the circle leans towards the traveller and side how far aside, so that every stone dips in front of him and climbs behind
// the spark; off the distance from the great circle, from where it begins, w its speed (they share one clock), out metres it keeps from the hollow.
// These numbers were searched for: at no time do two stones touch, or does one hide the spark from the traveller. test-warden-barren.mjs checks that.
export const STONES = [
  { lean: 1.35, side: -0.449, off: 0.254, from: 4.795, w: 1, out: 1.89 }, { lean: 1.269, side: -0.376, off: -0.5, from: 3.617, w: -1, out: 0 }, { lean: 0.294, side: 0.145, off: -0.5, from: 4.042, w: 2, out: 0 },
  { lean: 1.22, side: 0.196, off: -0.481, from: 4.666, w: -1, out: 0 }, { lean: 0.481, side: -0.408, off: 0.358, from: 0.349, w: 2, out: 4.02 }, { lean: 1.05, side: -0.037, off: 0.253, from: 4.975, w: 1, out: 3.41 },
  { lean: 0.364, side: -0.506, off: -0.289, from: 1.486, w: 2, out: 4.04 }, { lean: 0.25, side: 0.75, off: 0.479, from: 0.731, w: -1, out: 0 }, { lean: 1.35, side: -0.117, off: 0.5, from: 2.475, w: 2, out: 3.51 }
].map((o, i) => ({ ...CUT[i], ...o, mid: middle(CUT[i]) }));
// The pieces of the mesh, in the order of the uniforms: whose they are, their middle in the mesh, and four numbers of chance.
export const PIECES = [
  [0, [-2.39, 10.99, 7.99], [0.81, 0.82, 0.32, 0.37]], [0, [0.17, 12.12, 8.41], [0.37, 0.21, 0.54, 0.57]], [0, [2.31, 11.53, 7.86], [0.56, 0.03, 0.57, 0.97]], [1, [-0.75, 11.6, 8.06], [0.27, 0.71, 0.98, 0.63]],
  [1, [0.97, 11.17, 8.24], [0.72, 0.79, 0.21, 0.99]], [2, [0.06, 11.88, 7.87], [0.81, 0.77, 0.89, 0.29]], [3, [-1.41, 11.24, 7.82], [0.13, 0.87, 0.42, 0.76]], [3, [0.92, 12.63, 8.11], [0.32, 0.98, 0.13, 0.13]],
  [4, [0.06, 11.84, 7.76], [0.36, 0.1, 0.04, 0.38]], [5, [-0.31, 12.81, 8.07], [0.13, 0.71, 0.46, 0.83]], [5, [0.49, 11.07, 8.31], [0.58, 0.27, 0.1, 0.36]], [6, [-0.13, 11.75, 8.02], [0.15, 0.42, 0.32, 0.36]],
  [7, [-2.87, 12.03, 8.42], [0.75, 0.3, 0.03, 0.9]], [7, [0.46, 12.5, 8.86], [0.31, 0.29, 0.5, 0.19]], [7, [2.22, 10.47, 8.05], [0.47, 0.26, 0.21, 0.92]], [8, [-0.21, 11.83, 8.14], [0.6, 0.83, 0.27, 0.92]]
].map(([stone, pivot, rnd]) => ({ stone, pivot, rnd })), PARTS = PIECES.length;
export const HEFT = 0.3; // how much faster a stone falls than it climbs
/* ---------- turns: quaternions as x y z w ---------- */
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (x, y, z, a) => { const l = 1 / (hypot(x, y, z) || 1), s = sin(a / 2) * l; return [x * s, y * s, z * s, cos(a / 2)]; };
export const qrot = (q, v) => { const [a, b, c, w] = q, x = 2 * (b * v[2] - c * v[1]), y = 2 * (c * v[0] - a * v[2]), z = 2 * (a * v[1] - b * v[0]); return [v[0] + w * x + b * z - c * y, v[1] + w * y + c * x - a * z, v[2] + w * z + a * y - b * x]; };
export const qmix = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, q = a.map((x, i) => x * (1 - k) + b[i] * s), l = 1 / (hypot(...q) || 1); return q.map(x => x * l); };
// The turn of three upright axes given as columns.
export const qaxes = (X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } const l = 1 / hypot(...q); return q.map(v => v * l); };

// Where a stone is at a time of the common clock: the three axes of its turn as seen from the middle of the hollow; the last one points outward.
for (const o of STONES) { const n = [sin(o.side), cos(o.lean) * cos(o.side), -sin(o.lean) * cos(o.side)], l = hypot(n[1], n[0]), e = [-n[1] / l, n[0] / l, 0], f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]]; o.n0 = n; o.e = e; o.f = f; o.low = Math.atan2(-f[1], -e[1]); o.far = HOLLOW.r + o.s[2] * 0.3 + o.out; }
export const orbit = (o, clock) => { const h = o.from + o.w * clock, t = h + HEFT * sin(h - o.low), c = cos(t), s = sin(t), a = cos(o.off), b = sin(o.off), n = o.n0, u = [0, 1, 2].map(k => o.e[k] * c + o.f[k] * s), z = u.map((v, k) => v * a + n[k] * b), y = u.map((v, k) => n[k] * a - v * b); return [[y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]], y, z]; };

/* ---------- how it is drawn ---------- */
const ROT = 'vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n';
const VS = shadow => HEAD + ROT + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aQ; layout(location=3) in vec3 aS; uniform vec4 uBQ[${PARTS}],uBP[${PARTS}],uBX[${PARTS}];
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vO; out vec2 vE; flat out vec4 vX,vR; flat out vec3 vS; flat out vec2 vK;'}
void main(){ int i=int(aQ.x+.5); vec4 q=uBQ[i],x=uBX[i]; vec3 rel=uBP[i].xyz+rot(q,aP);
 ${shadow ? 'if(abs(x.x)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vN=aN; vO=aP; vE=aQ.zw; vX=x; vR=q; vS=aS; vK=vec2(aQ.y,aQ.x); gl_Position=uVP*vec4(rel,1);'} }`;
const FS = HEAD + ROT + `#define HOLY ${HOLLOW.y.toFixed(2)}
const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vO; in vec2 vE; flat in vec4 vX,vR; flat in vec3 vS; flat in vec2 vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uDark; uniform vec4 uSeeE; uniform sampler3D uN3; uniform sampler2DArray uDet;
vec3 Dx,Dy;
// Detail seen from three sides, so that no face is stretched: rg tilt, b height, a tone.
vec4 tr3(vec3 p,float s,vec3 w,float l,out vec3 n){ vec3 x=Dx*s,y=Dy*s; vec4 a=textureGrad(uDet,vec3(p.zy,l),x.zy,y.zy),b=textureGrad(uDet,vec3(p.xz,l),x.xz,y.xz),c=textureGrad(uDet,vec3(p.xy+.37,l),x.xy,y.xy); vec2 A=a.xy*2.-1.,B=b.xy*2.-1.,C=c.xy*2.-1.; n=vec3(0,A.y,A.x)*w.x+vec3(B.x,0,B.y)*w.y+vec3(C.x,C.y,0)*w.z; return a*w.x+b*w.y+c*w.z; }
void main(){ Dx=dFdx(vO); Dy=dFdy(vO); vec3 N=normalize(vN),V=-normalize(vRel); float k=vK.x,e=vE.x,c=vE.y,d=length(vRel),sd=vK.y*.37; vec3 q=vO+floor(vK.y)*vec3(3.1,1.7,5.3); vec4 n=textureLod(uN3,q*.075,0.),m=textureLod(uN3,q*.33+.3,0.).brga;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller
 float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t)):0.,cl=max(smoothstep(4.5,1.6,d),hide),dw=abs(vX.x),di=max(dw,cl),w=mix(n.b,m.b,.4)*1.5-.25-di*1.45+.16; if(di>.002&&w<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,w)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.,fine=smoothstep(30.,8.,d); vec4 f=vec4(.5); if(fine>0.) f=textureLod(uN3,q*1.6+.1,0.);
 vec3 al; float ro,ao=1.,seam=0.,vein=0.,form=0.,crestK=0.,print=0.;
 // the rind: weathered stone, as pale as the ground it was torn from
 float rd=.1+.34*smoothstep(.3,.7,n.b)+.22*(m.g-.5)+.07*(f.b-.5); bool skin=k<.5; float rind=skin?1.:smoothstep(rd+.03,rd-.03,c);
 // old fractures: long lines that run through rind and glass alike
 float crackD=abs(textureLod(uN3,vec3(dot(vO,vec3(.62,.7,.36)),dot(vO,vec3(-.5,.72,-.48))*.2,dot(vO,vec3(.6,-.12,-.79))*.2)*.13+sd,0.).b-.5+.05*(m.g-.5));
 vec3 G=N; if(!skin){ // black glass: shells of ripples round the place where the stroke fell
  vec3 g=vO-vS; float r=length(g); g/=max(r,.01); g-=N*dot(g,N); float rp=sin(r*3.6+n.b*7.)*exp(-r*.16)+.35*sin(r*11.+m.b*5.)*exp(-r*.3); G=normalize(N+g*rp*.3+(n.rga-.5)*.34+(m.rga-.5)*.13+(f.rga-.5)*.1*fine); float crest=smoothstep(.45,.95,sin(r*3.6+n.b*7.+1.3))*exp(-r*.13);
  if(k>1.5&&k<2.5){ // the print that the missing thing left: long folds
   float a=atan(vO.x,vO.z)*6.,ph=vO.y*2.1+1.5*sin(a*.42+vO.y*.31)+n.b*2.2,s=sin(ph),fold=pow(.5+.5*cos(ph),7.); G=normalize(G+vec3(.12*cos(a*.42+vO.y*.31),1.,0.)*s*(.22+.3*fold)); vec3 in1=normalize(vec3(0.,HOLY,0.)-vO); float to=sat(dot(G,in1)); print=pow(to,5.)*(.3+.7*fold)*(.45+.9*n.b); seam+=fold*.2*smoothstep(.45,.7,n.r); form+=.35*fold; }
  float chip=smoothstep(.2,.0,e+.45*(m.g-.42)); al=mix(vec3(.036,.037,.054),vec3(.11,.112,.15),smoothstep(.4,.75,m.g)); al+=vec3(.1,.102,.13)*crest*(.3+m.g)+vec3(.12,.122,.145)*chip; ro=.15+.17*n.b+.12*smoothstep(.55,.8,m.g)+.2*chip; form+=crest*.5; crestK=crest; float live=smoothstep(.42,.66,n.r+.3*(m.b-.5));
  seam+=exp(-e*e*mix(1600.,260.,live))*mix(.05,1.2,live); float under=c-rd; seam+=exp(-under*under*mix(700.,160.,live))*step(0.,under)*live*.8; vein=smoothstep(.011,0.,crackD)*smoothstep(.36,.6,n.r+.2*(m.g-.5)); form+=exp(-e*e*30.)+.12*smoothstep(.45,.75,n.b); }
 if(rind>.01){ vec3 an=pow(abs(N),vec3(3.)),n1,n2; an/=an.x+an.y+an.z; vec4 a=tr3(q*.23,.23,an,0.,n1),b=tr3(q*.95+.4,.95,an,4.,n2); float beds=smoothstep(.3,.7,textureLod(uN3,vec3(.2,vO.y*.16+.05*n.r+sd,.6),0.).b),fresh=skin?smoothstep(.55,.0,e+.3*(m.g-.5)):0.;
  vec3 st=mix(vec3(.19,.181,.17),vec3(.3,.286,.265),beds)*(.36+1.2*a.w)*(.58+.84*b.w)*(.38+.9*smoothstep(.15,.6,a.z)); st=mix(st,vec3(.44,.428,.41)*(.55+.75*b.w),fresh*.6); if(!skin) st*=mix(1.25,.7,smoothstep(0.,rd,c)); vec3 R=normalize(N+n1*1.25+n2*.7+(m.rga-.5)*.45);
  // glass has bled into the skin along old cracks
  float cr=skin?smoothstep(.02,.007,crackD)*smoothstep(.42,.56,n.r+.25*exp(-e*1.1)):0.; st=mix(st,vec3(.03,.031,.045),cr); vein=mix(vein,cr*smoothstep(.008,0.,crackD)*1.3,rind); float rs=mix(mix(.86,.72,b.w),.18,cr);
  al=skin?st:mix(al,st,rind); ro=skin?rs:mix(ro,.84,rind); G=normalize(mix(G,R,rind)); ao=mix(1.,.25+.75*smoothstep(.1,.6,a.z),rind); seam=skin?exp(-e*e*700.)*.35:seam*(1.-rind); form*=1.-.85*rind; }
 G=normalize(rot(vR,G)); if(dot(G,V)<0.) G=normalize(G-V*dot(G,V)*1.02);
 float fr=pow(1.-sat(dot(G,V)),3.),sheen=(1.-rind)*(uDark*(.12*form+.2*fr*(.4+n.b))+(1.-uDark)*(.085*crestK*(.4+n.b)+.03*form+.11*fr)+print*(.1+.35*vX.y)),g=vX.y,pulse=.82+.18*sin(uTime*1.9+n.b*14.+sd*5.),lit=sat((seam*smoothstep(.04,.8,g)*1.1+vein*smoothstep(.15,1.,g)*1.1)*pulse+sheen+rm-rim),h=sat(max(rim,vX.w*(seam+vein*1.4+.1*smoothstep(.55,.8,m.b))));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(sat(al)),clamp(ro,.06,1.)); o1=vec4(G*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),(1.-rind)*(1.-max(lit,h)),ao,uId); }`;

// The stones of a frame. The first barren warden has them carved. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Stones {
  static of(fx) { return fx.R.barrenStones || (fx.R.barrenStones = new Stones(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('stone', VS(false), FS); this.S = g.program('stoneS', VS(true), HEAD + 'void main(){}'); this.cut = order();
    z.draw = function (P, U, shadow, lod, ...more) { d0.call(this, P, U, shadow, lod, ...more); me.draw(U, shadow, lod); };
  }
  // Sends the mesh to the graphics chip once it has been carved.
  build(levels) {
    const g = this.g, gl = g.gl; this.m = levels.map(({ v, ix }) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); g.buf(v); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 3, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 52, o); }); g.buf(ix, true); gl.bindVertexArray(null); return { v: a, n: ix.length, t: ix.BYTES_PER_ELEMENT > 2 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; });
  }
  ready() { if (this.ok) return true; if (!this.m) { const q = this.cut(); if (!q) return false; this.build(q); } for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  // b: {uBQ, uBP, uBX, uSeeE, uCool, uDark}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  // The far shadows and low quality make do with the plain mesh.
  draw(U, shadow, lod) { if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g, fx } = this, gl = g.gl, m = this.m[(shadow && lod > 1) || (fx.R.q && fx.R.q.fauna < 1) ? 1 : 0]; if (!shadow) gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(shadow ? this.S : this.P, { ...U, ...b }); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, m.t, 0); } gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE); }
}
