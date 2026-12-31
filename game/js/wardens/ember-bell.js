// The solid parts of the ember warden: a cast bell of black glass, broken into thick sherds, and bundles of basalt columns for its legs.
// Everything is one mesh. Each part moves as a rigid piece with its own turn and place, so the shell can shiver, burst open and fall apart.
// Places are in metres, right-handed: x right, y up, z BEHIND. The bell stands on the middle of its mouth, crown up.
import { HEAD } from '../shaders.js';
import { rng, clamp, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, hypot, ceil, floor, round } = Math;

export const LIP = 7, TOP = 13.4, LEG = 5; // radius of the mouth, height of the lid, length of a leg segment before it is stretched

/* ---------- turns: quaternions as x y z w ---------- */
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (x, y, z, a) => { const l = 1 / (hypot(x, y, z) || 1), s = sin(a / 2) * l; return [x * s, y * s, z * s, cos(a / 2)]; };
export const qrot = (q, v) => { const [a, b, c, w] = q, x = 2 * (b * v[2] - c * v[1]), y = 2 * (c * v[0] - a * v[2]), z = 2 * (a * v[1] - b * v[0]); return [v[0] + w * x + b * z - c * y, v[1] + w * y + c * x - a * z, v[2] + w * z + a * y - b * x]; };
// The turn that brings "up" to the direction d (of any length).
export const qup = d => { const l = hypot(d[0], d[1], d[2]) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l; if (y < -0.9999) return [1, 0, 0, 0]; const w = 1 + y, n = 1 / hypot(z, x, w); return [z * n, 0, -x * n, w * n]; };
// The turn of three upright axes given as columns.
export const qaxes = (X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } const l = 1 / hypot(...q); return q.map(v => v * l); };

/* ---------- the shape ---------- */
// Outline from the lip to the middle of the lid, as [radius, height], then as a table over the way along it.
const LINE = [[7, 0], [6.96, 0.5], [6.5, 1.35], [5.85, 2.6], [5.35, 4.4], [5.02, 6.4], [4.8, 8.4], [4.6, 10], [4.2, 11.4], [3.35, 12.5], [2.3, 13.05], [1.1, 13.3], [0.02, 13.4]];
const WAY = (() => { const o = [], n = LINE.length, at = i => LINE[clamp(i, 0, n - 1)]; let s = 0; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 24 || (i === n - 2 && j === 24); j++) { const t = j / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t), p = [f(0), f(1)], q = o[o.length - 1]; if (q) s += hypot(p[0] - q[0], p[1] - q[1]); o.push([p[0], p[1], s]); } return o; })();
export const LONG = WAY[WAY.length - 1][2], LID = 14.1; // the whole way, and where the lid begins
const line = s => { let i = 1; while (i < WAY.length - 1 && WAY[i][2] < s) i++; const a = WAY[i - 1], b = WAY[i], l = b[2] - a[2] || 1, t = (s - a[2]) / l; return [mix(a[0], b[0], t), mix(a[1], b[1], t), (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }; // radius, height, outward direction
const thick = s => mix(1.05, 0.5, ss(0, 5, s));
// A point of the wall. a: angle, s: way up from the lip, d: how deep under the skin.
const wall = (a, s, d = 0) => { const [r, y, nr, ny] = line(s), c = cos(a), e = sin(a), R = r - nr * d; return { p: [R * c, y - ny * d, R * e], n: [nr * c, ny, nr * e] }; };

const R0 = 5, W = TAU * R0; // the wall unrolled: u = angle * R0, s
const jag = (u, s, k) => { const x = round((((u % W) + W) % W) * 20) % round(W * 20), y = round(s * 20), h = sin(x * 12.9898 + y * 78.233 + k * 37.7) * 43758.5453; return h - floor(h) - 0.5; };
const clip = (P, nx, ny, d) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = a[0] * nx + a[1] * ny - d, y = b[0] * nx + b[1] * ny - d; if (x <= 0) o.push(a); if (x < 0 !== y < 0 && x !== y) { const t = x / (x - y); o.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } } return o; };

// Builds the mesh once. parts: one entry per piece, in the order of the uniforms.
export function buildBell() {
  const r = rng(90417), V = [], ix = [], parts = []; let part = 0;
  // kind: 0 skin, 1 inside, 2 broken face, 3 side of a column, 4 end of a column. e: metres to the broken border. s: way along the bell, or height of the column
  const vert = (p, n, kind, e, s) => (V.push(p[0], p[1], p[2], n[0], n[1], n[2], part, kind, e, s), V.length / 10 - 1), tri = (a, b, c) => ix.push(a, b, c);
  const begin = o => { part = parts.length; parts.push({ rnd: [r(), r(), r(), r()], ...o }); };

  // ---- the sherds of the wall: cells round scattered seeds, three rows high. The one missing in front is the great crack.
  const seeds = []; for (const [row, n, y] of [[0, 8, 2.1], [1, 7, 6.9], [2, 6, 11.7]]) for (let i = 0; i < n; i++) seeds.push({ row, u: ((i + 0.5 * (row & 1) + r.range(-0.27, 0.27)) / n) * W, s: y + r.range(-1, 1) });
  const gone = seeds.filter(q => q.row === 0).reduce((a, b) => (abs(b.u / W - 0.74) < abs(a.u / W - 0.74) ? b : a)); // in front, where the spark shows through
  for (const q of seeds) {
    if (q === gone) continue; let P = [[q.u - W / 2, 0], [q.u + W / 2, 0], [q.u + W / 2, LID], [q.u - W / 2, LID]];
    for (const o of seeds) for (const k of [-W, 0, W]) { if (o === q && !k) continue; const x = o.u + k, dx = x - q.u, dy = o.s - q.s, l = hypot(dx, dy); if (l > W * 0.7) continue; P = clip(P, dx / l, dy / l, ((x * x - q.u * q.u) + (o.s * o.s - q.s * q.s)) / 2 / l); }
    // jagged borders: every point moves by an amount that belongs to its place, so neighbours still fit each other
    const E = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.48)), lip = a[1] < 0.01 && b[1] < 0.01, top = a[1] > LID - 0.01 && b[1] > LID - 0.01; for (let j = 0; j < n; j++) { const u = mix(a[0], b[0], j / n), s = mix(a[1], b[1], j / n), c = s < 0.01; E.push({ u: u + 0.42 * jag(u, s, 1), s: c ? max(0, jag(u, s, 2) - 0.2) * 1.1 : s > LID - 0.01 ? s : max(0.05, s + 0.42 * jag(u, s, 2)), lip, top }); } }
    let cu = 0, cs = 0; for (const e of E) { cu += e.u / E.length; cs += e.s / E.length; } const mid = wall(cu / R0, cs, thick(cs) / 2); begin({ kind: 'sherd', row: q.row, a: cu / R0, s: cs, pivot: mid.p, n: mid.n });
    const n = E.length, T = [0.42, 0.78, 1], cut = e => { const l = hypot(e.u - cu, e.s - cs) || 1, k = 1 - 0.045 / l; return [cu + (e.u - cu) * k, cs + (e.s - cs) * k, l]; }, C = E.map(cut), put = (u, s, e, inner) => { const a = u / R0, b = 0.07 * (sin(a * 3 + s * 0.9) + sin(a * 7 - s * 0.6)), w = wall(a, s, inner ? thick(s) : -b); return vert(w.p, inner ? w.n.map(x => -x) : w.n, inner ? 1 : 0, e, s); };
    const rings = [0, 1].map(inner => { const c = put(cu, cs, 3, inner), L = T.map(t => C.map(([u, s, l]) => put(mix(cu, u, t), mix(cs, s, t), (1 - t) * l, inner))); for (let i = 0; i < n; i++) { const j = (i + 1) % n, f = inner ? (a, b, c) => tri(a, b, c) : (a, b, c) => tri(a, c, b); f(c, L[0][i], L[0][j]); for (let k = 0; k < 2; k++) { f(L[k][i], L[k + 1][i], L[k + 1][j]); f(L[k][i], L[k + 1][j], L[k][j]); } } return L[2]; });
    // the thickness, with an uneven ridge along its middle; along the mouth it is cast, not broken
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, cast = E[i].lip, pt = (k, d) => { const [u, s] = C[k], w = wall(u / R0, s, d * thick(s)); if (d > 0 && d < 1 && !cast) { const q = 0.17 * jag(u, s, 5); return w.p.map((x, c) => x + (x - mid.p[c]) * q * 0.5); } return w.p; }, sd = []; for (const [d0, d1] of cast ? [[0, 1]] : [[0, 0.45 + 0.3 * jag(C[i][0], C[i][1], 7)], [0.5, 1]]) { const a = pt(i, d0), b = pt(j, d0), c = pt(j, d1 === 1 ? 1 : 0.5), d = pt(i, d1 === 1 ? 1 : 0.5), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let N = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = hypot(...N) || 1; N = N.map(v => v / l); const o = N[0] * (a[0] - mid.p[0]) + N[1] * (a[1] - mid.p[1]) + N[2] * (a[2] - mid.p[2]) < 0 ? -1 : 1; if (cast) N = [0, -1, 0]; else if (o < 0) N = N.map(v => -v); const k = cast ? 0 : 2, A = [a, b, c, d].map(p => vert(p, N, k, cast ? 2 : 0, E[i].s)); if (o > 0) { tri(A[0], A[1], A[2]); tri(A[0], A[2], A[3]); } else { tri(A[0], A[2], A[1]); tri(A[0], A[3], A[2]); } sd.push(A); } }
  }

  // ---- the lid: a heavy disc that overlaps the wall
  begin({ kind: 'lid', row: 3, a: 0, s: LONG, pivot: [0, 12.6, 0], n: [0, 1, 0] });
  { const N = 40, S = [LID - 0.55, LID - 0.15, LID + 0.5, LID + 1.3, LONG - 0.9, LONG - 0.02], up = [0, 0.3, 0.34, 0.2, 0.12, 0.1], ring = (s, h, inner) => Array.from({ length: N }, (_, i) => { const w = wall(i / N * TAU, s, inner ? 0.65 : -h - 0.02 * jag(i, s, 3)); return vert(w.p, inner ? w.n.map(x => -x) : w.n, inner ? 1 : 0, 2, s); }), O = S.map((s, k) => ring(s, up[k], false)), I = [S[0], S[2], S[4], S[5]].map(s => ring(s, 0, true)), join = (A, B, f) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; if (f) { tri(A[i], B[i], B[j]); tri(A[i], B[j], A[j]); } else { tri(A[i], B[j], B[i]); tri(A[i], A[j], B[j]); } } }; for (let k = 0; k < 5; k++) join(O[k], O[k + 1], true); for (let k = 0; k < 3; k++) join(I[k], I[k + 1], false); join(I[0], O[0], true); }

  // ---- the legs: thigh, shin and foot of each are bundles of six-sided columns, broken off at different lengths
  const column = (x, z, rad, y0, y1, turn, lean, tip) => {
    const at = (i, y) => { const a = turn + i / 6 * TAU, k = 1 + 0.05 * jag(i + x * 3, z * 5, 9); return [x + cos(a) * rad * k + lean[0] * y, y, z + sin(a) * rad * k + lean[1] * y]; }, top = i => y1 + tip * cos(turn * 7 + i / 6 * TAU) * rad;
    for (let i = 0; i < 6; i++) { const j = i + 1, a = at(i, y0), b = at(j, y0), c = at(j, top(j)), d = at(i, top(i)), m = turn + (i + 0.5) / 6 * TAU, n = [cos(m), 0, sin(m)], q = vert(a, n, 3, 0, y0), w = vert(b, n, 3, 1, y0), e = vert(c, n, 3, 1, y1), f = vert(d, n, 3, 0, y1); tri(q, e, w); tri(q, f, e); }
    for (const up of [1, 0]) { const c = vert([x + lean[0] * (up ? y1 : y0), up ? y1 : y0, z + lean[1] * (up ? y1 : y0)], [0, up ? 1 : -1, 0], 4, 1, up ? y1 : y0), L = Array.from({ length: 6 }, (_, i) => vert(at(i, up ? top(i) : y0), [0, up ? 1 : -1, 0], 4, 0, up ? y1 : y0)); for (let i = 0; i < 6; i++) up ? tri(c, L[(i + 1) % 6], L[i]) : tri(c, L[i], L[(i + 1) % 6]); }
  };
  for (let leg = 0; leg < 4; leg++) for (let seg = 0; seg < 3; seg++) {
    begin({ kind: 'leg', leg, seg, pivot: [0, 0, 0], n: [0, 1, 0] }); const g = [0.6, 0.56, 0.5][seg], turn = r() * 0.4;
    if (seg < 2) for (let i = 0; i < 7; i++) { const a = turn + (i + 0.5) / 6 * TAU, d = i === 6 ? 0 : g * 1.78; column(cos(a) * d, sin(a) * d, g * 1.02, -r.range(0.05, 0.9), LEG + r.range(-0.7, 0.7), turn, [0, 0], r.range(-0.35, 0.35)); }
    else for (let i = 0; i < 10; i++) { const a = turn + i * 2.4, d = i ? 0.75 + 0.85 * Math.sqrt(i / 10) : 0, H = i ? r.range(0.7, 2.5) * (1.25 - d * 0.35) : 2.6; column(cos(a) * d, sin(a) * d, g * r.range(0.8, 1.1), -0.9, H, turn, [-cos(a) * 0.12, -sin(a) * 0.12], r.range(-0.4, 0.4)); }
  }
  return { v: new Float32Array(V), ix: new Uint16Array(ix), parts };
}
export const BELL = buildBell(), PARTS = BELL.parts.length;

/* ---------- how it is drawn ---------- */
const VS = shadow => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aQ; uniform vec4 uBQ[${PARTS}],uBP[${PARTS}],uBX[${PARTS}];
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vO,vA; out vec2 vE; flat out vec4 vX; flat out vec2 vK;'}
vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ int i=int(aQ.x+.5); vec4 q=uBQ[i],x=uBX[i]; vec3 p=aP; if(aQ.y>2.5){ float k=sat(p.y/5.); p.xz*=mix(1.,x.z<0.?mix(.55,1.,k):mix(1.,.5,k),sat(abs(x.z)-1.4)); /* a leg drawn out long grows thin towards hip and foot */ } p.y*=abs(x.z); vec3 rel=uBP[i].xyz+rot(q,p);
 ${shadow ? 'if(abs(x.x)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vN=rot(q,aN); vA=rot(q,vec3(0,1,0)); vO=aP; vE=aQ.zw; vX=x; vK=vec2(aQ.y,aQ.x); gl_Position=uVP*vec4(rel,1);'} }`;
const FS = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vO,vA; in vec2 vE; flat in vec4 vX; flat in vec2 vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uRing,uDark; uniform vec4 uSeeE; uniform sampler3D uN3;
// raised lines of the casting: height and slope at s along the bell
vec2 band(float s,float at,float w,float h){ float x=(s-at)/w,g=h*exp(-x*x); return vec2(g,-2.*x*g/w); }
void main(){ vec3 N=normalize(vN),V=-normalize(vRel),A=normalize(vA); float k=vK.x,s=vE.y,e=vE.x,d=length(vRel),sd=vK.y*.37; bool col=k>2.5;
 vec3 q=col?vec3(vO.x,vO.y*.3,vO.z)+sd*vec3(3.1,1.7,5.3):vO; vec4 n=textureLod(uN3,q*.105,0.),m=textureLod(uN3,q*.43+.3,0.).brga;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller
 float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t)):0.,cl=max(smoothstep(4.5,1.6,d),hide),dw=abs(vX.x),di=max(dw,cl),w=mix(n.b,m.b,.4)*1.5-.25-di*1.45+.16; if(di>.002&&w<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,w)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.;
 float fine=smoothstep(26.,7.,d); vec4 f=vec4(.5); if(fine>0.) f=textureLod(uN3,q*1.9+.1,0.);
 vec3 al; float ro,seam=0.,vein=0.,form=0.;
 if(k<.5){ // cast skin: raised lines, a frieze of flames, runs of glass that ran down before it set
  vec2 b=band(s,1.75,.16,.13)+band(s,2.3,.09,.07)+band(s,6.1,.1,.06)+band(s,11.05,.11,.09)+band(s,11.55,.2,.16)+band(s,12.05,.11,.09); vec3 T=normalize(A-N*dot(A,N)+1e-5),U=cross(N,T); float a=atan(vO.z,vO.x),z=(s-6.6)/3.6,c=0.,lipE=0.;
  if(z>0.&&z<1.){ float x=a*22./6.2831853,i=floor(x),h=.5+.5*h11(i*3.7+2.),g=abs(fract(x)-.5+.13*sin(z*5.+i*2.)*z)*2.; float o=g-.78*(1.-z/h); c=smoothstep(.07,-.05,o)*step(z,h); float lip=exp(-o*o*90.)*step(z,h); lipE=exp(-o*o*700.)*step(z,h)*smoothstep(.95,.1,z)*smoothstep(.35,.6,n.r); N=normalize(N+U*sign(fract(x)-.5)*lip*.55); }
  float run=textureLod(uN3,vec3(a*1.9,s*.022,a*.7+.2),0.).b; N=normalize(N-T*b.y*.9+(m.rga-.5)*.2+(n.rga-.5)*.13+U*(run-.5)*1.1+(f.rga-.5)*.34*fine); float wornE=smoothstep(.5,0.,e)*smoothstep(.35,.7,m.g);
  al=mix(vec3(.052,.047,.05),vec3(.105,.095,.096),smoothstep(.3,.8,run*.6+m.g*.4)+b.x*2.5); al=mix(al,vec3(.024,.022,.025),c*.6); al=mix(al,vec3(.2,.185,.19),wornE); ro=.27+.1*(run-.5)+.09*(n.b-.5)+.3*c+.16*(f.g-.5)*fine-.1*wornE;
  float live=smoothstep(.36,.66,n.r+.25*(m.b-.5)); seam=exp(-e*e*mix(1400.,150.,live))*mix(.1,1.3,live); form=b.x*1.5+lipE*.5+.22*smoothstep(.45,.75,run)*(1.-c); float hair=smoothstep(.028,0.,abs(m.b-.5+.35*(n.g-.5)))*smoothstep(1.1,.05,e)*smoothstep(.46,.64,n.r); vein=hair*live+lipE*(.2+.8*smoothstep(.4,.9,vX.y)); }
 else if(k<1.5){ N=normalize(N+(m.rga-.5)*.5+(n.rga-.5)*.3); al=mix(vec3(.06,.058,.066),vec3(.15,.145,.165),smoothstep(.35,.75,m.g)); ro=.38+.25*n.b; form=.1; seam=exp(-e*e*60.); vein=smoothstep(.04,0.,abs(m.b-.5))*smoothstep(1.6,.1,e); }
 else if(k<2.5){ // a fresh break: glassy shells of ripples
  vec3 G=normalize(cross(dFdx(vRel),dFdy(vRel))); if(dot(G,N)<0.) G=-G; float o=length(vO-vec3(sin(sd*9.)*4.,s,cos(sd*9.)*4.)); N=normalize(mix(N,G,.5)+(n.rga-.5)*.9+(m.rga-.5)*.35+A*sin(o*17.+n.b*12.)*.12); al=mix(vec3(.05,.05,.066),vec3(.17,.17,.21),smoothstep(.4,.7,m.g)); ro=.13+.2*n.b; seam=.1+.8*smoothstep(.46,.72,n.b)*smoothstep(.35,.6,m.g); form=.25; }
 else { float edge=k<3.5?smoothstep(.13,.02,min(e,1.-e)):smoothstep(.25,.02,e),ring=k<3.5?smoothstep(.05,0.,abs(fract(vO.y*.9+n.b*.8+sd)-.5)):0.; N=normalize(N+(m.rga-.5)*.4+(f.rga-.5)*.45*fine+A*ring*.25); form=.5*edge+.12*smoothstep(.4,.7,m.g); al=mix(vec3(.05,.045,.046),vec3(.125,.112,.108),smoothstep(.35,.75,m.g)*.7+edge*.6)*(1.-.45*ring); ro=mix(.38,.62,n.b)-.1*edge; vein=smoothstep(.03,0.,abs(m.b-.5))*smoothstep(.6,.78,n.r)*.3+edge*.25*smoothstep(.5,.7,n.b); }
 if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 float sheen=uDark*(.13*form+.2*pow(1.-sat(dot(N,V)),3.)*(.5+n.b)),c=vX.y,pulse=.82+.18*sin(uTime*2.3+n.b*14.+sd*5.),lit=sat((seam*smoothstep(.05,.8,c)*1.1+vein*smoothstep(.2,1.,c)*1.2)*pulse+uRing*seam*.8+sheen+rm-rim),h=sat(max(rim,vX.w*(seam+vein*1.4+.12*smoothstep(.55,.8,m.b))));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),clamp(ro,.06,1.)); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),1.-max(lit,h),1.,uId); }`;

// The bells of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Bells {
  static of(fx) { return fx.R.emberBells || (fx.R.emberBells = new Bells(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('bell', VS(false), FS); this.S = g.program('bellS', VS(true), HEAD + 'void main(){}');
    const gl = g.gl; this.v = gl.createVertexArray(); gl.bindVertexArray(this.v); g.buf(BELL.v); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); }); g.buf(BELL.ix, true); gl.bindVertexArray(null);
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); };
  }
  ready() { if (this.ok) return true; for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  // b: {uBQ, uBP, uBX, uSeeE, uCool, uRing, uDark}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  draw(U, shadow) { if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g } = this, gl = g.gl; if (!shadow) gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(shadow ? this.S : this.P, { ...U, ...b }); gl.bindVertexArray(this.v); gl.drawElements(gl.TRIANGLES, BELL.ix.length, gl.UNSIGNED_SHORT, 0); } gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE); }
}
