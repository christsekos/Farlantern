// The fin of the dune warden: one great sheet of black glass that rises from the sand, leans, and rolls over like a wave that never breaks.
// It is cracked into long splints that lie against each other, and further layers have split off its back and fly on where the crest rolls over.
// A pose is a line that is marched up from the foot: how it bends at every height decides everything, so all shapes flow into each other.
// Places are in metres, right-handed: x right, y up, z BEHIND, from the point on the ground where it stands.
import { HEAD } from '../shaders.js';
import { rng, clamp, sat, mix, ss } from '../math.js';
const { sin, cos, abs, min, max, hypot, floor, pow } = Math;

export const NODES = 28, STEPS = 64, SEG = 64, DEG = Math.PI / 180;
// How wide a splint still is at share k of its way, when its broken end is t long: it tapers to a stump and is then cut off short.
const stump = (k, t, w) => mix(w, 1, pow(sat((1 - k) / t), 0.8));
// Splints of the sheet, from the rib in front to the thin end: from and to are shares of its width.
const SHARE = [0.12, 0.16, 0.13, 0.19, 0.13, 0.14, 0.13], SHEET = SHARE.map((s, i) => { const a = SHARE.slice(0, i).reduce((x, y) => x + y, 0); return { a, b: a + s, lap: i ? 0.07 : 0 }; });
// Layers that split off the back. c: where on the width, w: half their width, off: how far behind the sheet, leave: the height where they part from it, keep: how much of its roll they still follow, turn: how they bend sideways.
const SPALLS = [{ c: 0.1, w: 1.5, off: 0.6, leave: 0.42, keep: 0.38, turn: 0.1 }, { c: 0.34, w: 2, off: 0.7, leave: 0.5, keep: 0.45, turn: -0.1 }, { c: 0.24, w: 1.25, off: 1.2, leave: 0.34, keep: 0.12, turn: 0.2 }, { c: 0.55, w: 1.7, off: 0.8, leave: 0.4, keep: 0.3, turn: -0.35 }, { c: 0.74, w: 1.3, off: 0.6, leave: 0.24, keep: 0.1, turn: -0.5 }];
export const SPLINTS = SHEET.length + SPALLS.length, MAIN = SHEET.length;

// tilt, az: which way it leaves the ground. yaw: how the sheet stands. L: length. Five numbers each, from foot to crest: kn bends in the plane of the sheet, ks rolls it, tw twists it;
// lead and trail: its width on either side of the line; arc: how hollow it is. ends: where each splint is broken off, tips: how long its broken end is.
export const SHAPES = [{
  x: -0.6, y: -6, z: 0.2, tilt: 17 * DEG, az: 286 * DEG, yaw: 134 * DEG, L: 48, thick: 1, open: 0,
  kn: [-50, -45, 60, 170, 230].map(x => x * DEG), ks: [30, 0, -170, -620, -1230].map(x => x * DEG), tw: [-20, -60, -80, -60, 0].map(x => x * DEG),
  lead: [3.2, 4.1, 5.4, 4.8, 2.6], trail: [10, 7, 5.6, 4.6, 2.8], arc: [0.7, 0.9, 0.9, 0.4, 0.05],
  ends: [0.985, 1, 0.968, 0.988, 0.93, 0.66, 0.43, 0.72, 0.78, 0.66, 0.64, 0.5], tips: [0.05, 0.03, 0.04, 0.03, 0.08, 0.3, 0.45, 0.24, 0.16, 0.34, 0.2, 0.3]
}];

// A smooth line through five numbers.
const along = (T, u) => { const n = T.length - 1, x = sat(u) * n, i = min(n - 1, floor(x)), f = x - i, a = T[max(0, i - 1)], b = T[i], c = T[i + 1], d = T[min(n, i + 2)]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
// Turns the two vectors at a and b in F towards each other's place: F[a] goes towards F[b].
const swing = (F, a, b, w) => { const c = cos(w), s = sin(w); for (let k = 0; k < 3; k++) { const x = F[a + k], y = F[b + k]; F[a + k] = x * c + y * s; F[b + k] = y * c - x * s; } };

export class Pose {
  constructor() { this.F = new Float64Array((STEPS + 1) * 12); this.f = new Float64Array(12); this.g = new Float64Array(12); this.nodes = new Float32Array(NODES * SPLINTS * 12); this.eye = [0, 16, 0]; this.foot = Array.from({ length: 9 }, () => [0, 0]); this.c = new Float64Array(3); }
  // The line at height u (0 foot, 1 crest): place, direction, across, face.
  at(u, o = this.g) { const x = sat(u) * STEPS, i = min(STEPS - 1, floor(x)), f = x - i, F = this.F, a = i * 12; for (let k = 0; k < 12; k++) o[k] = mix(F[a + k], F[a + 12 + k], f); return o; }
  // A place across the sheet, c 0..1 of its width: how far along `across`, how far along `face`, and the angle there, because the sheet is hollow.
  over(S, u, c) { const l = along(S.lead, u), W = l + along(S.trail, u), arc = max(0.02, along(S.arc, u)), R = W / arc, th = (c - 0.35) * arc, o = this.c; o[0] = R * (sin(th) + sin(0.35 * arc)) - l; o[1] = R * (1 - cos(th)); o[2] = th; this.W = W; return o; }
  // S: a shape. m: {spin: turns it about the upright, leanX, leanZ: leans it over, sink: metres into the ground, roll: how far the crest is rolled, bow: bends it over from the middle, open: splints stand apart, t: time}
  set(S, m) {
    const F = this.F, f = this.f, t = m.t, cs = cos(m.spin), sn = sin(m.spin), turn = (x, z) => [x * cs - z * sn, x * sn + z * cs], T = turn(sin(S.tilt) * sin(S.az), -sin(S.tilt) * cos(S.az)), A = turn(sin(S.yaw), -cos(S.yaw)), P = turn(S.x, S.z);
    let x = T[0] + m.leanX, y = cos(S.tilt), z = T[1] + m.leanZ, l = 1 / hypot(x, y, z); f[0] = P[0]; f[1] = S.y - m.sink; f[2] = P[1]; f[3] = x *= l; f[4] = y *= l; f[5] = z *= l;
    let d = A[0] * x + A[1] * z, a = A[0] - x * d, b = -y * d, c = A[1] - z * d; l = 1 / hypot(a, b, c); f[6] = a *= l; f[7] = b *= l; f[8] = c *= l; f[9] = y * c - z * b; f[10] = z * a - x * c; f[11] = x * b - y * a;
    const h = 1 / STEPS; for (let i = 0; i <= STEPS; i++) {
      F.set(f, i * 12); const u = (i + 0.5) * h, w = m.swell * u; swing(f, 3, 6, along(S.kn, u) * h + 0.5 * w * sin(t * 0.61 - u * 3.1 + 1) * h); swing(f, 3, 9, -(along(S.ks, u) * mix(1, m.roll, ss(0.3, 0.6, u)) - m.bow * (1 - abs(2 * u - 0.7)) + 1.2 * w * sin(t * 0.83 - u * 5)) * h); swing(f, 6, 9, (along(S.tw, u) + w * sin(t * 0.47 - u * 2.4)) * h); for (let k = 0; k < 3; k++) f[k] += f[3 + k] * S.L * h;
    }
    const N = this.nodes, put = (n, j, q, ca, sa, ox, oy, w, thick, wide) => { const o = (n * 3 * NODES + j) * 4, e = NODES * 4; for (let k = 0; k < 3; k++) { N[o + k] = q[k] + q[6 + k] * ox + q[9 + k] * oy; N[o + e + k] = q[6 + k] * ca + q[9 + k] * sa; N[o + 2 * e + k] = q[9 + k] * ca - q[6 + k] * sa; } N[o + 3] = w; N[o + e + 3] = thick; N[o + 2 * e + 3] = wide; };
    for (let n = 0; n < MAIN; n++) { const s = SHEET[n], end = S.ends[n], mid = (s.a + s.b) / 2 + 0.012, half = (s.b - s.a) / 2 + 0.014; for (let j = 0; j < NODES; j++) {
      const u = j / (NODES - 1) * end, q = this.at(u), o = this.over(S, u, mid), op = (m.open + S.open) * ss(0.08, 0.5, u) * (n - 2.4), th = o[2] + s.lap + op * 0.12, tip = stump(j / (NODES - 1), S.tips[n], n < 5 ? 0.82 : 0.2), up = ss(1, 0.35, u);
      put(n, j, q, cos(th), sin(th), o[0] + op * 0.5, o[1] + 0.03 * (n & 1), this.W * half * tip, (n ? 0.1 + 0.11 * up : 0.2 + 0.28 * up) * S.thick * mix(0.4, 1, tip) * (j < NODES - 1 ? 1 : 0), o[0]); } }
    for (let n = 0; n < SPALLS.length; n++) {
      const s = SPALLS[n], N0 = MAIN + n, end = S.ends[N0], g = this.g; let free = false, v = 0, wide = 0; for (let j = 0; j < NODES; j++) {
        const k = j / (NODES - 1), u = k * end, tip = stump(k, S.tips[N0], 0.16), w = s.w * mix(0.55, 1, ss(0, 0.3, u)) * tip, thick = (0.12 + 0.2 * ss(0.8, 0.2, u)) * S.thick * mix(0.35, 1, tip) * (j < NODES - 1 ? 1 : 0), away = s.off * ss(0.02, 0.2, u);
        if (u <= s.leave || !j) { const q = this.at(u, g), o = this.over(S, u, s.c); put(N0, j, q, cos(o[2]), sin(o[2]), o[0], o[1] - away, w, thick, (wide = o[0])); v = u; }
        else { // from here on it goes its own way
          if (!free) { free = true; const q = this.at(v, g), o = this.over(S, v, s.c), aw = s.off * ss(0.02, 0.2, v); for (let c = 0; c < 3; c++) q[c] += q[6 + c] * o[0] + q[9 + c] * (o[1] - aw); swing(q, 6, 9, o[2]); }
          for (let e = 0; e < 3; e++) { const h1 = (u - v) / 3, um = v + (e + 0.5) * h1; swing(g, 3, 6, (along(S.kn, um) + s.turn * 1.6 + 0.8 * m.swell * sin(t * 0.9 + n * 2 - um * 4)) * h1); swing(g, 3, 9, -(along(S.ks, um) * s.keep * m.roll - m.bow * 0.8 + 1.4 * m.swell * sin(t * 1.1 + n * 1.7 - um * 5) - m.open * 0.8) * h1); swing(g, 6, 9, along(S.tw, um) * 0.5 * h1); for (let c = 0; c < 3; c++) g[c] += g[3 + c] * S.L * h1; } v = u; put(N0, j, g, 1, 0, 0, 0, w, thick, wide);
        } } }
    // the eye of the roll, where the spark hangs, and the line along which the sheet leaves the ground
    let ex = 0, ey = 0, ez = 0, sum = 0; for (let i = STEPS * 0.74 | 0; i <= STEPS; i++) { const q = i * 12, o = this.over(S, i / STEPS, 0.45); ex += F[q] + F[q + 6] * o[0] + F[q + 9] * o[1]; ey += F[q + 1] + F[q + 7] * o[0] + F[q + 10] * o[1]; ez += F[q + 2] + F[q + 8] * o[0] + F[q + 11] * o[1]; sum++; } this.eye[0] = ex / sum; this.eye[1] = ey / sum; this.eye[2] = ez / sum;
    this.foot.forEach((o, i) => { const c = i / (this.foot.length - 1); let px = 0, py = 0, pz = 0, k = 0; for (let n = 0; n < STEPS; n++) { const q = this.at(n / STEPS), v = this.over(S, n / STEPS, c), X = q[0] + q[6] * v[0] + q[9] * v[1], Y = q[1] + q[7] * v[0] + q[10] * v[1], Z = q[2] + q[8] * v[0] + q[11] * v[1]; if (Y >= 0 || n === STEPS - 1) { k = n && Y > py ? sat(-py / (Y - py)) : 1; o[0] = mix(px, X, n ? k : 1); o[1] = mix(pz, Z, n ? k : 1); break; } px = X; py = Y; pz = Z; } });
    return this;
  }
  // A point of the surface as the graphics chip will place it: splint n, way along it k, across x and through y, both -1..1.
  point(n, k, x, y, o = [0, 0, 0]) { const N = this.nodes, p = k * (NODES - 1), i = min(NODES - 2, floor(p)), f = p - i, W = [0.5 * (-f + 2 * f * f - f * f * f), 0.5 * (2 - 5 * f * f + 3 * f * f * f), 0.5 * (f + 4 * f * f - 3 * f * f * f), 0.5 * (f * f * f - f * f)], q = new Float64Array(12); for (let j = 0; j < 4; j++) { const m = clamp(i - 1 + j, 0, NODES - 1); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) q[r * 4 + c] += W[j] * N[((n * 3 + r) * NODES + m) * 4 + c]; } for (let c = 0; c < 3; c++) o[c] = q[c] + q[4 + c] * x * q[3] + q[8 + c] * y * q[7]; return o; }
}

/* ---------- the mesh: every splint is a sleeve with a broken outline; the vertex shader bends it ---------- */
// Outline across a splint, once round, in strips that each have an edge of their own: a broad face, a bevel to either side, and the same behind. Points are [across, through].
const STRIPS = [[[-0.84, 0.86], [-0.3, 1], [0.35, 0.95], [0.84, 0.74]], [[0.84, 0.74], [1, 0]], [[1, 0], [0.86, -0.6]], [[0.86, -0.6], [0, -0.78], [-0.86, -0.66]], [[-0.86, -0.66], [-1, 0]], [[-1, 0], [-0.84, 0.86]]];
const KNIFE = [[[-0.1, 1], [0.35, 0.82], [0.6, 0.72], [0.84, 0.6]], [[0.84, 0.6], [1, 0]], [[1, 0], [0.86, -0.5]], [[0.86, -0.5], [0.4, -0.65], [-0.1, -0.8]], [[-0.1, -0.8], [-1, 0]], [[-1, 0], [-0.1, 1]]];
export function buildFin() {
  const r = rng(5113), V = [], fine = [], rough = [], w = STRIPS.reduce((s, q) => s + q.length, 0); for (let n = 0; n < SPLINTS; n++) {
    // Flakes struck off along both edges: each bites in quickly, and runs out slowly towards the next. The bevel is widest where the bite is deepest.
    const slant = r.range(-0.045, 0.045), outer = n === 0 || n >= MAIN - 2, chip = [0, 1].map(e => { const o = []; while (o.length <= SEG) { const l = r.int(2, 9), d = (outer || n >= MAIN ? 0.45 : 0.2) * pow(r(), 2.2) + 0.015; for (let i = 0; i < l; i++) o.push(d * (1 - i / l) * (1 + 0.5 * r())); } return o; }), base = V.length / 8;
    for (let i = 0; i <= SEG; i++) { const k = mix(i / SEG, pow(i / SEG, 0.72), 0.55); for (const q of n ? STRIPS : KNIFE) for (let j = 0; j < q.length; j++) { const p = q[j], a = q[max(0, j - 1)], b = q[min(q.length - 1, j + 1)], c = chip[p[0] > 0 ? 1 : 0][i], in_ = abs(p[0]) > 0.99 ? 1 : abs(p[0]) > 0.8 ? 1.9 : 0; V.push(k - max(0, slant * p[0] + abs(slant)) * pow(k, 9), p[0], p[1], n, b[0] - a[0], b[1] - a[1], Math.sign(p[0]) * in_ * c, c); } }
    for (const [ix, step] of [[fine, 1], [rough, 2]]) for (let i = 0; i < SEG; i += step) { let o = 0; for (const q of STRIPS) { for (let j = 0; j < q.length - 1; j++) { const a = base + i * w + o + j, b = a + 1, d = a + step * w, c = d + 1; ix.push(a, c, b, a, d, c); } o += q.length; } }
  }
  return { v: new Float32Array(V), ix: new Uint16Array(fine), rough: new Uint16Array(rough) };
}
export const FIN = buildFin();

/* ---------- how it is drawn ---------- */
const VS = shadow => HEAD + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform sampler2D uFin; uniform vec3 uBR,uBU,uBB,uO; uniform vec4 uWear[${SPLINTS}]; uniform vec2 uEyeS;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vS,vT; out vec4 vQ; out vec2 vW; flat out vec4 vI; flat out float vB;'}
void main(){ int b=int(aA.w+.5); float x=aA.x*${(NODES - 1).toFixed(1)}; int i=min(int(x),${NODES - 2}); float f=x-float(i),f2=f*f,f3=f2*f;
 float w[4]=float[4](.5*(-f+2.*f2-f3),.5*(2.-5.*f2+3.*f3),.5*(f+4.*f2-3.*f3),.5*(f3-f2)),d[4]=float[4](.5*(-1.+4.*f-3.*f2),.5*(-10.*f+9.*f2),.5*(1.+8.*f-9.*f2),.5*(3.*f2-2.*f));
 vec4 P=vec4(0),S=P,N=P,dP=P,dS=P,dN=P; for(int j=0;j<4;j++){ int m=clamp(i-1+j,0,${NODES - 1}); vec4 p=texelFetch(uFin,ivec2(m,b*3),0),s=texelFetch(uFin,ivec2(m,b*3+1),0),n=texelFetch(uFin,ivec2(m,b*3+2),0); P+=p*w[j]; S+=s*w[j]; N+=n*w[j]; dP+=p*d[j]; dS+=s*d[j]; dN+=n*d[j]; }
 float hw=max(P.w,0.),th=max(S.w,0.),c=aA.y*hw-aB.z*min(1.,hw),y=aA.z*th; vec3 q=P.xyz+S.xyz*c+N.xyz*y,rel=uO+uBR*q.x+uBU*q.y+uBB*q.z;
 ${shadow ? 'if(abs(uWear[b].x)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : `vec3 g=dP.xyz+dS.xyz*c+S.xyz*aA.y*dP.w+dN.xyz*y+N.xyz*aA.z*dS.w,n=N.xyz*(aB.x*max(hw,.02))-S.xyz*(aB.y*max(th,.02)),k=cross(S.xyz,N.xyz); float e=dot(k,g); n-=k*(dot(n,g)/(abs(e)<1e-3?1e-3:e)); n=normalize(n); g=normalize(g+1e-6);
 vRel=rel; vN=uBR*n.x+uBU*n.y+uBB*n.z; vS=uBR*S.x+uBU*S.y+uBB*S.z; vT=uBR*g.x+uBU*g.y+uBB*g.z; vI=uWear[b]; vB=aA.w; float a=aA.x*vI.w; vQ=vec4(a,c,hw-min(1.,hw)*aB.w-abs(c),q.y); vW=vec2(a,N.w+c)-uEyeS; gl_Position=uVP*vec4(rel,1);`} }`;
const FS = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vS,vT; in vec4 vQ; in vec2 vW; flat in vec4 vI; flat in float vB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uRing,uDark,uFine; uniform vec4 uSeeE; uniform vec3 uUpW,uSandC; uniform sampler3D uN3;
// Scars where small flakes were struck off along an edge: shallow bowls, each with ripples that spread from the point of the blow. Many places have none.
// a: metres along the edge, d: metres from it, w: width of a scar. Returns the slope along and away from the edge, and 1 inside.
vec3 scar(float a,float d,float w,float s){ float q=a/w+s*7.3+.35*sin(a*1.7/w+s),i=floor(q),f=q-i-.5,h=h11(i*1.7+s*31.),deep=w*(h<.35?0.:.15+.75*h*h),e=deep*(1.-3.6*f*f)-d,k=smoothstep(0.,.12*w,e); vec2 r=vec2(f*w,d+.1*w); float l=length(r),p=cos(l*27./w)*exp(-l*1.8/w); r/=l; return vec3(f*1.1+r.x*p*.35,d/max(deep,.01)*.9-.5+r.y*p*.35,1.)*k; }
float ripple(float x,float e){ float f=fract(x); return (f-.5)*2.*smoothstep(0.,e,1.-f); }
void main(){ vec3 N=normalize(vN),V=-normalize(vRel),T=normalize(vT),S=normalize(vS),N0=N; float b=vB,sd=b*3.71+1.3,a=vQ.x,side=sign(vQ.y),ed=max(vQ.z,0.),d=length(vRel),rr=length(vW),hi=vQ.w,back=step(dot(cross(S,T),N),0.);
 vec4 n=textureLod(uN3,vec3(vW*.043,back*.5+sd*.013),0.),m=textureLod(uN3,vec3(a*.17+n.r*.1,vQ.y*.4+sd,sd*.7+back),0.).brga;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller
 float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t)):0.,cl=max(smoothstep(4.2,1.5,d),hide),dw=abs(vI.x),di=max(dw,cl),w=mix(n.b,m.b,.45)*1.5-.25-di*1.45+.16; if(di>.002&&w<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,w)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.;
 float near=smoothstep(60.,18.,d),fine=uFine*smoothstep(18.,5.,d),calm=smoothstep(.0,.5,ed);
 // The broad face is one clean break: ripples run through all splints, round the eye of the roll, close together there and wider the further they have come.
 vec2 rd=vW/max(rr,.1); vec4 slow=textureLod(uN3,vec3(vW*.021,back*.5),3.); /* only its slow part: anything finer would fray the crests */ float ph=sqrt(rr)*1.5+.9*slow.r+.5*slow.b,sharp=.08+d*.0016,w1=ripple(ph,sharp),w2=ripple(ph*3.+slow.g*2.,sharp*1.6); vec3 RD=T*rd.x+S*rd.y; N=normalize(N+(RD*(w1*.13+w2*.05*(.35+.65*near))+(textureLod(uN3,vec3(vW*.043,back*.5+sd*.013),3.).rga-.5)*.24)*calm);
 vec3 s1=scar(a+side*3.1,ed,.95,b+side*.5),s2=scar(a*1.03+side,ed,.3,b*1.3+side)*near,E=-S*side; vec2 sl=mix(s1.xy*.6,s2.xy*.6,s2.z); if(fine>0.){ vec4 g=textureLod(uN3,vec3(a*1.3,vQ.y*1.6,sd),0.),g2=textureLod(uN3,vec3(a*5.1,vQ.y*6.3,sd),0.); vec3 s3=scar(a*.97,ed,.09,b*2.1+side*.3); sl=mix(sl,s3.xy*.6,s3.z*fine); N=normalize(N+((g.rga-.5)*.07+(g2.rga-.5)*.035)*fine); }
 N=normalize(N+T*sl.x+E*sl.y); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 // black glass, banded by the flow of the melt
 float band=smoothstep(.36,.66,textureLod(uN3,vec3(a*.021+back,vQ.y*.62+n.r*.5,sd*.31),0.).b),cut=smoothstep(.3,.0,ed); vec3 al=mix(vec3(.058,.063,.084),vec3(.102,.107,.13),band*.75)+cut*vec3(.045,.052,.07)*m.g; float ro=.12+.09*band+.1*n.b*n.b+.05*cut,met=1.;
 // sand rubs its lowest metres dull, clings there in streaks and lies where the crest looks up
 vec3 dust=mix(vec3(lum(uSandC)),uSandC,.6)*.8; float rub=smoothstep(2.6,.0,hi+(m.r-.5)*4.+(n.b-.5)*2.),up=dot(N0,uUpW),ds=max(rub*rub*.6,smoothstep(.6,1.,up)*smoothstep(.35,.75,textureLod(uN3,vec3(a*.05,vQ.y*.22,sd),2.).b+.25*slow.r)*.3); al=mix(al,dust*(.6+.5*m.g),ds); ro=mix(ro+rub*.22,.88,ds); met=1.-ds;
 // cold light: in the cracks between the splints, and rings that run out from the spark
 float c=vI.y,live=smoothstep(.36,.64,n.g+.3*(m.b-.5)),seam=exp(-ed*ed*mix(1600.,220.,live*c))*mix(.1,1.2,live),x=fract(ph+.5)-.5,arc=exp(-x*x*mix(5200.,1100.,c))*(.3+.9*pow(.5+.5*sin(floor(ph+.5)*1.1-uTime*1.7),3.))*smoothstep(.34,.6,m.g*.6+n.r*.5)*exp(-rr*.04); float sheen=uDark*(.17*pow(1.-sat(dot(N,V)),3.)+.07*smoothstep(.6,1.,w1)*calm*exp(-rr*.05)+.05*cut*m.b);
 float lit=sat((seam*smoothstep(.03,.8,c)*1.15+arc*smoothstep(.1,1.,c)*1.1+uRing*(seam*.5+.35*exp(-pow((rr-30.*(1.-uRing))*.5,2.)))+sheen)*(1.-ds*.8)+rm-rim),h=sat(max(rim,vI.z*(seam+arc*1.4+.12*smoothstep(.55,.8,m.b))));
 float thin=smoothstep(.2,.0,ed)*(1.-ds)*pow(sat(-dot(V,uSun)),6.)*sat(1.-uDark*4.); al=mix(al,vec3(.3,.23,.19),thin*.5); al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),clamp(ro,.06,1.)); o1=vec4(N*.5+.5,0.); o2=vec4(max(max(lit*.62,h*.66),thin*.22),met*(1.-max(max(lit,h),thin*.6)),1.,uId); }`;

// The fins of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Fins {
  static of(fx) { return fx.R.duneFins || (fx.R.duneFins = new Fins(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('fin', VS(false), FS); this.S = g.program('finS', VS(true), HEAD + 'void main(){}');
    const gl = g.gl; this.v = gl.createVertexArray(); gl.bindVertexArray(this.v); g.buf(FIN.v); [[0, 0], [1, 16]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); }); const all = new Uint16Array(FIN.ix.length + FIN.rough.length); all.set(FIN.ix); all.set(FIN.rough, FIN.ix.length); g.buf(all, true); gl.bindVertexArray(null); this.tex = [];
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); };
  }
  ready() { if (this.ok) return true; for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  // b: {u: the values for the shaders, nodes: where every splint runs}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; this.sent = false; } this.list.push(b); }
  draw(U, shadow) {
    if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g } = this, gl = g.gl; if (!this.sent) { this.sent = true; this.list.forEach((b, i) => { const t = (this.tex[i] ||= g.tex('2d', 'rgba32f', NODES, SPLINTS * 3, { near: 1 })); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, SPLINTS * 3, gl.RGBA, gl.FLOAT, b.nodes); }); }
    const plain = shadow || this.fx.R.q && this.fx.R.q.fauna < 1; if (!shadow) gl.enable(gl.CULL_FACE); this.list.forEach((b, i) => { g.use(shadow ? this.S : this.P, { ...U, ...b.u, uFin: this.tex[i] }); gl.bindVertexArray(this.v); gl.drawElements(gl.TRIANGLES, plain ? FIN.rough.length : FIN.ix.length, gl.UNSIGNED_SHORT, plain ? FIN.ix.length * 2 : 0); }); gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE);
  }
}
