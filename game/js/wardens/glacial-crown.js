// The solid parts of the glacial warden: a hanging crown. Its band is made of long plates of black glass that run along the ring, each over the tail
// of the next, and sweep up into a point. Under every plate hangs a long blade of its own, held by nothing but cold light in the joint.
// Everything is one mesh. Each plate, blade and broken end is a rigid piece with its own turn and place, so blades can swing, open, fall and come back.
// A piece has its own space: x along the ring (against the way it turns), y up, z outward. Plates have their place on the ring, blades in the joint they hang from.
import { HEAD } from '../shaders.js';
import { rng, clamp, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, hypot, floor, pow, sqrt } = Math;

export const N = 13, RING = 8.6; // blades, and radius of the ring they hang from
export const LONG = [8.6, 5.6, 7.5, 4.8, 9.4, 6.2, 8.1, 4.4, 9, 5.9, 7.1, 5.1, 8.2]; // length of every blade
export const JOINT = [0.5, -1.4, 0.16]; // where a blade hangs, seen from its plate
const BROKEN = { 2: 0.6, 5: 0.52, 8: 0.68, 11: 0.5 }; // these are broken through at this part of their length, and the end hangs on under a gap

/* ---------- turns: quaternions as x y z w ---------- */
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (x, y, z, a) => { const l = 1 / (hypot(x, y, z) || 1), s = sin(a / 2) * l; return [x * s, y * s, z * s, cos(a / 2)]; };
export const qrot = (q, v) => { const [a, b, c, w] = q, x = 2 * (b * v[2] - c * v[1]), y = 2 * (c * v[0] - a * v[2]), z = 2 * (a * v[1] - b * v[0]); return [v[0] + w * x + b * z - c * y, v[1] + w * y + c * x - a * z, v[2] + w * z + a * y - b * x]; };
// The turn of three upright axes given as columns.
export const qaxes = (X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } const l = 1 / hypot(...q); return q.map(v => v * l); };
// From one turn to another by the shorter way, or by the longer one.
export const qmix = (a, b, k, long = false) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 !== long ? -k : k, q = a.map((v, i) => v * (1 - k) + b[i] * s), l = 1 / (hypot(...q) || 1); return q.map(v => v * l); };

/* ---------- the shape ---------- */
const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A smooth curve through rows of numbers.
const curve = (P, t) => { const n = P.length, x = clamp(t, 0, 1) * (n - 1), i = min(n - 2, floor(x)), f = x - i, at = k => P[clamp(k, 0, n - 1)]; return P[0].map((_, c) => { const a = at(i - 1)[c], b = at(i)[c], d = at(i + 1)[c], e = at(i + 2)[c]; return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f); }); };

export function buildCrown() {
  const r = rng(61207), V = [], ix = [], parts = []; let part = 0;
  // kind: 0..3 the four faces of a blade (outer left, outer right, inner right, inner left), 4 a break. e: metres to the cutting edge or border. s: metres down from the joint, negative along the plate
  const vert = (p, n, t, w, kind, e, s) => (V.push(...p, ...n, ...t, w, part, kind, e, s), V.length / 14 - 1);
  const begin = o => { part = parts.length; parts.push({ rnd: [r(), r(), r(), r()], ...o }); };
  // Bites that were struck out of a cutting edge: shallow shells side by side with sharp cusps between them, here and there a deep one.
  const bites = (len, big) => { const L = []; let x = r.range(-0.4, 0); while (x < len) { const w = r.range(0.35, 1.3), deep = r() < 0.09; L.push([x, w, (deep ? r.range(0.1, 0.22) : r.range(0.008, 0.045)) * big]); x += w; } return s => { for (const [a, w, d] of L) if (s >= a && s < a + w) { const u = (s - a) / w * 2 - 1; return d * sqrt(max(0, 1 - u * u)); } return 0; }; };
  // Skins a row of stations {p, T, W, N, wl, wr, to, ti, m, s} with four hollow faces. capA, capB: the first or last one is a break. Cuts slope by `slant`.
  const solid = (S, { capA = 0, capB = 0, slantA = 0, slantB = 0 } = {}) => {
    const n = S.length, sA = S[0].s, sB = S[n - 1].s, P = S.map(q => {
      const c = [[-q.wl, 0], [mix(-q.wl, q.m, 0.52), 0.4 * q.to], [q.m, q.to], [mix(q.wr, q.m, 0.52), 0.4 * q.to], [q.wr, 0], [mix(q.wr, q.m, 0.52), -0.4 * q.ti], [q.m, -q.ti], [mix(-q.wl, q.m, 0.52), -0.4 * q.ti]], kA = capA ? pow(max(0, 1 - abs(q.s - sA) / 0.9), 1.5) : 0, kB = capB ? pow(max(0, 1 - abs(sB - q.s) / 0.9), 1.5) : 0;
      return c.map(([x, z], i) => add(add(add(q.p, q.W, x), q.N, z), q.T, (kA * slantA + kB * slantB) * x + (kA + kB) * 0.05 * sin(i * 1.3 + (kA > kB ? slantA : slantB) * 9)));
    });
    [[0, 1, 2], [4, 3, 2], [4, 5, 6], [0, 7, 6]].forEach((col, kind) => { // from the cutting edge to the ridge
      const G = P.map(c => col.map(i => c[i])), Nn = G.map(() => col.map(() => [0, 0, 0])), out = kind < 2 ? 1 : -1, faces = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 2; j++) { const a = G[i][j], b = G[i][j + 1], c = G[i + 1][j + 1], d = G[i + 1][j], f = crs([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]), flip = dt3(f, S[i].N) * out < 0, k = flip ? -1 : 1; faces.push([i, j, flip]); for (const [x, y] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) for (let q = 0; q < 3; q++) Nn[x][y][q] += f[q] * k; }
      const id = G.map((g, i) => g.map((p, j) => { const q = S[i], nn = unit(Nn[i][j]), wide = col[0] ? q.wr - q.m : q.wl + q.m, inw = col[0] ? -1 : 1, w = dt3(crs(nn, q.T), q.W) * inw > 0 ? 1 : -1; return vert(p, nn, q.T, w, kind, j * wide / 2, q.s); }));
      for (const [i, j, flip] of faces) { const a = id[i][j], b = id[i][j + 1], c = id[i + 1][j + 1], d = id[i + 1][j]; if (flip) ix.push(a, c, b, a, d, c); else ix.push(a, b, c, a, c, d); }
    });
    for (const [on, i, k] of [[capA, 0, -1], [capB, n - 1, 1]]) if (on) { // a break: glassy, with a hollow or a hump in the middle
      const q = S[i], O = P[i], c = add(add(q.p, q.W, q.m * 0.6), q.T, k * r.range(-0.14, 0.12)); for (let j = 0; j < 8; j++) { const a = O[j], b = O[(j + 1) % 8], f = unit(crs([a[0] - c[0], a[1] - c[1], a[2] - c[2]], [b[0] - c[0], b[1] - c[1], b[2] - c[2]])), s = dt3(f, q.T) * k > 0 ? 1 : -1, nn = f.map(x => x * s), A = vert(c, nn, q.W, 1, 4, 0.4, q.s), B = vert(a, nn, q.W, 1, 4, 0, q.s), C = vert(b, nn, q.W, 1, 4, 0, q.s); if (s > 0) ix.push(A, B, C); else ix.push(A, C, B); }
    }
  };
  // Stations along a flat curve of [x, y, z, wl, wr, to, ti] rows. The plane is wrapped round the ring when `wrap` is set.
  const run = (rows, len, wrap, s0, bite = 1) => {
    const n = max(6, Math.round(len / 0.24)), bl = bites(len, bite), br = bites(len, bite), ph = r() * 9, place = c => { if (!wrap) return [c[0], c[1], c[2]]; const a = c[0] / RING, R = RING + c[2]; return [sin(a) * R, c[1], cos(a) * R - RING]; }; let s = 0, last = null; const C = Array.from({ length: n + 1 }, (_, i) => curve(rows, i / n)), Q = C.map(place), S = C.map((c, i) => { if (last) s += hypot(Q[i][0] - last[0], Q[i][1] - last[1], Q[i][2] - last[2]); last = Q[i]; return s; });
    return C.map((c, i) => { const a = Q[max(0, i - 1)], b = Q[min(n, i + 1)], T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), g = wrap ? c[0] / RING : 0, N0 = [sin(g), 0, cos(g)], W = unit(crs(T, N0)), k = ss(0, 0.5, S[i]) * ss(0, 0.5, s - S[i]); return { p: Q[i], T, W, N: unit(crs(W, T)), wl: max(0.012, c[3] - bl(S[i]) * k), wr: max(0.012, c[4] - br(S[i]) * k), to: max(0.01, c[5] * (1 + 0.1 * sin(S[i] * 2.3 + ph) * k)), ti: max(0.01, c[6]), m: (c[4] - c[3]) * 0.2 + 0.12 * min(c[3], c[4]) * sin(S[i] * 1.4 + ph) * k, s: s0(S[i], s) }; });
  };

  for (let i = 0; i < N; i++) {
    const L = LONG[i], big = (L - 4.4) / 5, j = mix(0.58, 0.96, big), jt = mix(0.28, 0.4, big), k = r.range(0.94, 1.08), up = r.range(-0.08, 0.1), H = i % 3 === 1 ? r.range(0.5, 1) : r.range(1.7, 3.1), [jx, jy, jz] = JOINT;
    // ---- the plate: a tail that lies inside the others, a tall body, and the point it sweeps up into
    begin({ kind: 'plate', i }); solid(run([[6.3 * k, -0.4, -0.7, 0.015, 0.015, 0.012, 0.012], [5 * k, -0.2, -0.62, 0.42, 0.36, 0.17, 0.16], [3.5, up, -0.36, 0.82, 0.62, 0.28, 0.24], [1.9, 0.04 + up, 0, 1.06, 0.8, 0.4, 0.32], [0.4, 0.16 + up, 0.24, 1.04, 0.86, 0.46, 0.36], [-1, 0.56 + up, 0.3, 0.76, 0.7, 0.38, 0.3], [-2.05, 1.25 + up, 0.22, 0.42, 0.42, 0.24, 0.2], [-2.75, 1.4 + 0.5 * H, 0.06, 0.2, 0.22, 0.13, 0.12], [-3.05 - 0.1 * H, 1.45 + H, -0.1, 0.012, 0.012, 0.012, 0.012]], 10.5 + H, true, (s, n) => s - n - 3));
    // the stump the blade has broken from
    solid(run([[jx, 0.1, jz, j * 0.7, j * 0.7, jt * 0.8, jt * 0.8], [jx, -0.5, jz, j * 1.05, j * 1.05, jt * 1.1, jt], [jx, -1, jz, j, j, jt, jt * 0.92], [jx, jy, jz, j, j, jt, jt * 0.9]], 1.6, false, (s, n) => s - n, 0.5), { capB: 1, slantB: 0.28 });
    // a thin blade that grows out of the band between two great ones
    const l = r.range(2, 4.8), x = r.range(2.35, 2.95), t = r.range(0.24, 0.36); solid(run([[x, -0.1, -0.12, t * 0.9, t * 0.9, 0.17, 0.16], [x + 0.03, -0.1 - l * 0.3, -0.14, t * 1.15, t * 1.1, 0.19, 0.17], [x + 0.1, -0.1 - l * 0.68, -0.18, t * 0.62, t * 0.6, 0.12, 0.11], [x + 0.2, -0.1 - l, -0.26, 0.012, 0.012, 0.012, 0.012]], l, true, s => -2 - s, 0.5));
    // ---- the blade
    const bend = r.range(0.2, 0.6), tw = r.range(-0.4, 0.4), cut = BROKEN[i]; const rowsAt = (a, b, n) => Array.from({ length: n }, (_, q) => { const v = mix(a, b, q / (n - 1)), f = pow(max(0, 1 - v), 0.84), w = j * f * (1 + 0.05 * sin(v * 9 + i) * ss(0, 0.1, v)); return [bend * v * v * (L / 8), -v * L, -0.04 * L * v * v, w * 0.97, w * 1.03, jt * pow(f, 0.8), jt * 0.9 * pow(f, 0.8)]; });
    const twist = S => S.map(q => { const a = tw * ss(0, 1, -q.p[1] / L), c = cos(a), s = sin(a), W = [0, 1, 2].map(x => q.W[x] * c + q.N[x] * s); return { ...q, W, N: unit(crs(W, q.T)) }; }), piece = (a, b, o) => solid(twist(run(rowsAt(a, b, 16), (b - a) * L, false, s => a * L + s)), o);
    begin({ kind: 'blade', i, L, top: 0 }); if (!cut) piece(0, 1, { capA: 1, slantA: 0.28 }); else { const sl = r.sign() * r.range(0.45, 0.8), gap = 0.03; piece(0, cut - gap, { capA: 1, slantA: 0.28, capB: 1, slantB: sl }); begin({ kind: 'end', i, L, top: -cut * L }); piece(cut + gap, 1, { capA: 1, slantA: sl }); }
  }
  return { v: new Float32Array(V), ix: new Uint16Array(ix), parts };
}
export const CROWN = buildCrown(), PARTS = CROWN.parts.length;

/* ---------- how it is drawn ---------- */
const TURN = 'vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n';
const VS = shadow => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aT; layout(location=3) in vec4 aQ; uniform vec4 uBQ[${PARTS}],uBP[${PARTS}],uBX[${PARTS}];
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vO; out vec4 vT; out vec2 vE; flat out vec4 vX,vQ; flat out vec2 vK;'}
${TURN}void main(){ int i=int(aQ.x+.5); vec4 q=uBQ[i],x=uBX[i]; vec3 rel=uBP[i].xyz+rot(q,aP*vec3(1.,x.z,1.)*uBP[i].w);
 ${shadow ? 'if(abs(x.x)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vN=rot(q,aN); vT=vec4(rot(q,aT.xyz),aT.w); vO=aP; vE=aQ.zw; vX=x; vQ=q; vK=vec2(aQ.y,aQ.x); gl_Position=uVP*vec4(rel,1);'} }`;
const FS = HEAD + TURN + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vO; in vec4 vT; in vec2 vE; flat in vec4 vX,vQ; flat in vec2 vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uDark,uFine,uSeeH; uniform vec4 uSeeE,uHeart; uniform vec3 uUpW; uniform sampler3D uN3;
// shells struck out of the glass: way to the middle of the nearest one, how close its border is, and a number of its own
vec4 shell(vec2 p){ vec2 i=floor(p),f=p-i,r=vec2(0),g=i; float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=vec2(x,y),o=c+h22(i+c)-f; float d=dot(o,o); if(d<a){ b=a; a=d; r=o; g=i+c; } else b=min(b,d); } return vec4(r,sqrt(b)-sqrt(a),h12(g+7.)); }
void main(){ vec3 N0=normalize(vN),N=N0,V=-normalize(vRel),T=normalize(vT.xyz),E=cross(N0,T)*vT.w; float k=vK.x,sd=vK.y,s=vE.y,e=vE.x,d=length(vRel);
 vec4 n=textureLod(uN3,vO*.1+sd*.37,0.),m=textureLod(uN3,vO*.43+sd*.61,0.).brga;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller or the eye and the spark
 float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t)):0.,L1=length(uHeart.xyz),t1=dot(vRel,uHeart.xyz)/L1,h1=t1/L1; if(t1>0.&&h1<.95-1.2/L1) hide=max(hide,uSeeH*smoothstep(.45+.75*h1,.2+.45*h1,length(vRel-uHeart.xyz*h1))); float cl=max(smoothstep(4.5,1.6,d),hide),dw=abs(vX.x),di=max(dw,cl),w=mix(n.b,m.b,.4)*1.5-.25-di*1.45+.16; if(di>.002&&w<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,w)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.;
 float near=uFine*smoothstep(34.,12.,d),live=smoothstep(.38,.66,n.g+.3*(m.b-.5)),joint=exp(-abs(s)*1.5); vec3 al; float ro,me=1.,seam=0.,vein=0.,form=0.;
 if(k<3.5){
  // the faces are smooth as they froze, with long slow waves. Along the cutting edges shells are struck out of them, large and small, each a shallow bowl with rings in it
  float z0=smoothstep(.42,.56,exp(-e*2.1)+(n.r-.5)*1.3),z1=smoothstep(.62,.72,exp(-e*3.6)+(m.g-.5)*.7)*uFine; vec4 q=shell(vec2((s+e*.5)/1.15,e/1.7+n.b*.6)+vec2(sd*3.1,k*11.+sd*1.7)),q1=uFine>0.?shell(vec2((s-e*.6)/.4,e/.5)+vec2(sd*5.3,k*7.+sd)):vec4(0,0,1,.5); vec2 tl=vec2(q.w,fract(q.w*7.31))-.5,g=(q.xy*vec2(.5,.34)+tl*vec2(.5,.42))*z0+(q1.xy*vec2(.45,.35)+(vec2(q1.w,fract(q1.w*5.7))-.5)*.4)*z1; float arris=smoothstep(.05,.0,q.z)*z0*.6+smoothstep(.07,0.,q1.z)*z1*.5,rp=(sin(length(q.xy+vec2(0,.8))*31.)*z0+sin(length(q1.xy+vec2(0,.8))*17.)*z1)*.05*near;
  N=normalize(N+T*(g.x+rp+(sin(s*2.7+n.b*9.+sd)*.05+(n.r-.5)*.3)*(1.-.7*z0))+E*(g.y+(n.g-.5)*.26)+(m.rga-.5)*.05);
  al=mix(vec3(.03,.029,.03),vec3(.086,.084,.088),max(z0*(.15+.85*q.w*q.w),z1*.6*q1.w))+arris*vec3(.07,.072,.08); ro=mix(.07,.12,max(z0,z1))+.1*arris+.06*sat(m.b-.45);
  float hair=exp(-e*e*mix(1800.,mix(520.,150.,smoothstep(12.,38.,d)),live)); seam=hair*mix(.12,1.25,live); form=arris*.5+hair*.6;
  if(near>0.){ // what is frozen in: straight cracks, and clouds deeper down, seen through the skin
   vec3 r=refract(-V,N,.68); r=rot(vec4(-vQ.xyz,vQ.w),r); vec4 b=textureLod(uN3,(vO+r*1.25)*.19+sd*.7,0.),a=shell((vO+r*.6).xy/vec2(1.5,2.1)+sd*2.3+b.rg*.35); vein=smoothstep(.035,.004,a.z)*smoothstep(.44,.64,b.g+.25*(a.w-.5))*near; al+=vec3(.035,.04,.06)*smoothstep(.45,.8,b.b)*near*.7; }
 } else { vec3 G=N0; float o=length(vO.xz-vec2(sin(sd*9.),cos(sd*5.))*.9); N=normalize(G+(n.rga-.5)*.7+(m.rga-.5)*.5+E*sin(o*19.+n.b*9.)*.13); al=mix(vec3(.05,.055,.075),vec3(.17,.18,.23),smoothstep(.4,.7,m.g)); ro=.13+.2*n.b; seam=.25+.75*smoothstep(.45,.7,n.b); form=.3; }
 // rime on whatever looks up
 float ice=0.; if(k<3.5&&s<-2.&&dot(N0,uUpW)>.2){ vec4 f=textureLod(uN3,vO*vec3(1.1,1.6,1.1)+sd,0.); ice=smoothstep(.6,1.05,dot(N0,uUpW)*.72+.45*(f.g-.5)+.6*(m.g-.5)+.4*(n.r-.5))*.75; } if(ice>0.){ al=mix(al,vec3(.44,.49,.56)*(.7+.6*m.b),ice); ro=mix(ro,.62,ice); me=1.-ice; N=normalize(mix(N,N0+(m.rga-.5)*.9,ice)); }
 if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 // light of the spark that comes through: thin edges shine when it stands behind them. By night the rims carry more light, or it would be lost before a black sky
 vec3 H=uHeart.xyz-vRel; float hl=length(H),thr=pow(sat(dot(-V,H/hl)),9.)*exp(-e*5.)*uHeart.w*12./(hl*hl*.12+4.),nv=1.-sat(dot(N,V));
 float c=vX.y,pulse=.84+.16*sin(uTime*1.9+n.b*13.+sd*5.),sheen=mix(.08,.17,uDark)*form+mix(.12,.42,uDark)*nv*nv*nv*(.4+n.b),lit=sat((seam*smoothstep(.02,.8,c)*mix(1.05,1.6,uDark)+vein*smoothstep(.1,1.,c)*.9+joint*(seam*1.2+.18)*c)*pulse+thr*.5+sheen+rm-rim)*(1.-.8*ice),h=sat(max(rim,vX.w*(seam+vein*1.3+.12*smoothstep(.55,.8,m.b))));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),clamp(ro,.06,1.)); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),me*(1.-max(lit,h)),1.,uId); }`;

// The crowns of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Crowns {
  static of(fx) { return fx.R.glacialCrowns || (fx.R.glacialCrowns = new Crowns(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('crown', VS(false), FS); this.S = g.program('crownS', VS(true), HEAD + 'void main(){}');
    const gl = g.gl; this.v = gl.createVertexArray(); gl.bindVertexArray(this.v); g.buf(CROWN.v); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); }); g.buf(CROWN.ix, true); gl.bindVertexArray(null);
    z.draw = function (...a) { const r = d0.apply(this, a); me.draw(a[1], a[2]); return r; }; // other wardens may hang on the same hook: everything is passed on as it came
  }
  ready() { if (this.ok) return true; for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  // b: {uBQ turns, uBP places from the eye and sizes, uBX wear, cold light, length, burn, uSeeE, uHeart, uSeeH how far glass before the spark gives way, uUpW, uCool, uDark, uFine}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  draw(U, shadow) { if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g } = this, gl = g.gl; if (!shadow) gl.enable(gl.CULL_FACE); for (const b of this.list) { g.use(shadow ? this.S : this.P, { ...U, ...b }); gl.bindVertexArray(this.v); gl.drawElements(gl.TRIANGLES, CROWN.ix.length, gl.UNSIGNED_SHORT, 0); } gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE); }
}
