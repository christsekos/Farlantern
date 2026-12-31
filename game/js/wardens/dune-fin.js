// The fin of the dune warden: one great pane of black glass that leans out of the sand, broken across the middle. Below the break broad stumps stand
// in two layers. Above it hang the plates that broke off: each has let go in its own direction and ends at its own height, like a sail that is split.
// A shape is a list of numbers, so every shape flows into every other. From it a line is marched up from the foot; the stumps follow it, the plates leave it.
// Places are in metres, right-handed: x right, y up, z BEHIND, from the point on the ground where it stands.
import { HEAD } from '../shaders.js';
import { rng, clamp, sat, mix, ss } from '../math.js';
const { sin, cos, abs, min, max, hypot, floor, pow } = Math;

export const NODES = 14, STEPS = 48, SEG = 40, DEG = Math.PI / 180;
export const PIECES = 12, STUMPS = 6, MAST = 6, GREAT = 7; // the first six are stumps, four in front and two behind them. The spark hangs between the mast and the great plate
const LAP = [0.05, 0.02, 0.03, 0.05, 0, 0, 0.04, 0, 0, 0.05, 0, 0]; // each lies a little askew, so that one edge stands proud

/* ---------- shapes ---------- */
// pos: x, y, z where the line begins, the share of it that is left out (it stays in the ground), its length, how thick the glass is. dir: tilt, towards where, and how the pane stands. eye: where on the edges of mast and great plate the spark hangs.
// Five numbers each, from foot to top: kn bends the line in the plane of the pane, ks to its face, tw twists it; lead and trail: its width to either side; arc: how hollow it is.
// Then one number for each piece: c its middle and w half its width, as shares of the width; off how far behind the face; base and end where on the line it begins and ends; fan, bend and turn how it has tipped at the break. Angles in degrees.
const SIZE = { pos: 6, dir: 3, eye: 5, kn: 5, ks: 5, tw: 5, lead: 5, trail: 5, arc: 5, c: PIECES, w: PIECES, off: PIECES, base: PIECES, end: PIECES, fan: PIECES, bend: PIECES, turn: PIECES }, TURNS = ['dir', 'kn', 'ks', 'tw', 'fan', 'bend', 'turn'], ALL = Object.values(SIZE).reduce((a, b) => a + b, 0);
export const shape = o => { const a = new Float64Array(ALL), S = { a }; let i = 0; for (const k in SIZE) { S[k] = a.subarray(i, i += SIZE[k]); if (o) for (let n = 0; n < SIZE[k]; n++) S[k][n] = o[k][n] * (TURNS.includes(k) ? DEG : 1); } return S; };
export const blend = (o, A, B, k) => { for (let i = 0; i < ALL; i++) o.a[i] = mix(A.a[i], B.a[i], k); return o; };
const PANE = { // what the shapes share. Stumps in front, stumps behind; then mast, great, wide, lee, back and small plate
  kn: [0, 5, 5, 5, 0], ks: [0, 10, 20, 10, 0], tw: [0, -30, -50, -30, 0], lead: [4.6, 5, 6, 7.2, 8.4], trail: [6, 6.5, 8, 10.5, 13], arc: [0.5, 0.55, 0.6, 0.6, 0.5],
  c: [0.1, 0.36, 0.7, 0.93, 0.25, 0.7, 0.1, 0.38, 0.7, 0.93, 0.5, 0.82], w: [0.1, 0.17, 0.17, 0.08, 0.2, 0.2, 0.1, 0.18, 0.17, 0.09, 0.16, 0.12], off: [0.1, 0, 0.15, 0, 1.2, 1.3, 0.5, 0, 0.1, 0, 2.2, 1.6]
};
export const SHAPES = [{ // a split sail: the plates still stand close to where they broke off
  ...PANE, pos: [-4.6, -5, 0.5, 0, 35, 1], dir: [27, 106, 120], eye: [0.5, 1, 0.42, -1, 0.5],
  base: [0, 0, 0, 0, 0, 0, 0.45, 0.46, 0.38, 0.26, 0.48, 0.36], end: [0.5, 0.55, 0.46, 0.32, 0.6, 0.52, 1, 0.98, 0.8, 0.56, 0.9, 0.68],
  fan: [0, 0, 0, 0, 0, 0, -11, 5, 11, 17, -4, 13], bend: [0, 0, 0, 0, 0, 0, -9, 9, 14, 17, -14, -10], turn: [0, 0, 0, 0, 0, 0, 25, -5, 10, 25, -20, 20]
}, { // it has let go: the plates stand apart like a hand of cards, all to one side
  ...PANE, pos: [0, -5, 0.5, 0, 32, 1], dir: [4, 106, 120], eye: [0.3, 1, 0.34, -1, 0.5],
  c: [0.1, 0.36, 0.7, 0.93, 0.25, 0.7, 0.1, 0.4, 0.72, 0.94, 0.26, 0.6], w: [0.1, 0.17, 0.17, 0.08, 0.2, 0.2, 0.12, 0.17, 0.16, 0.1, 0.17, 0.16],
  base: [0, 0, 0, 0, 0, 0, 0.38, 0.35, 0.3, 0.22, 0.38, 0.32], end: [0.43, 0.43, 0.38, 0.28, 0.48, 0.42, 0.98, 1, 0.9, 0.7, 1.05, 0.96],
  fan: [0, 0, 0, 0, 0, 0, -13, 24, 54, 78, 6, 40], bend: [0, 0, 0, 0, 0, 0, -4, 12, 8, 14, -12, -8], turn: [0, 0, 0, 0, 0, 0, 20, -5, 10, 25, -10, 10]
}, { // torn down to the sand
  ...PANE, pos: [1, -5, 0.5, 0, 38, 1], dir: [2, 106, 120], eye: [0.2, 1, 0.16, -1, 0.5], tw: [0, -20, -30, -20, 0],
  c: [0.1, 0.34, 0.68, 0.93, 0.2, 0.74, 0.06, 0.62, 0.8, 0.96, 0.22, 0.9], w: [0.1, 0.15, 0.17, 0.08, 0.17, 0.18, 0.11, 0.18, 0.15, 0.09, 0.15, 0.12],
  base: [0, 0, 0, 0, 0, 0, 0.38, 0.26, 0.24, 0.2, 0.34, 0.26], end: [0.44, 0.34, 0.31, 0.26, 0.42, 0.33, 1, 0.8, 0.66, 0.46, 0.84, 0.6],
  fan: [0, 0, 0, 0, 0, 0, -14, 48, 62, 80, -8, 70], bend: [0, 0, 0, 0, 0, 0, -4, 8, 14, 10, -10, -10], turn: [0, 0, 0, 0, 0, 0, 20, -5, 10, 25, -20, 20]
}].map(shape);
// Fallen flat to the front, the plates spread over the ring it strikes.
export const SLAM = shape({
  ...PANE, pos: [0, -1.2, 1.6, 0.42, 35, 1], dir: [76, 0, 90], eye: [0.35, 1, 0.3, -1, 0.5], kn: [0, 0, 0, 0, 0], ks: [0, 0, 26, 0, 0], tw: [0, 0, 0, 0, 0], lead: [3, 3, 3.4, 4, 4.4], trail: [4, 4, 5, 6, 6.6], arc: [0.1, 0.1, 0.1, 0.1, 0.1], off: [0.1, 0, 0.1, 0, 0.7, 0.8, 0.3, 0, 0.1, 0, 0.9, 0.7],
  base: [0, 0, 0, 0, 0, 0, 0.47, 0.48, 0.47, 0.46, 0.5, 0.48], end: [0.5, 0.55, 0.52, 0.48, 0.58, 0.54, 0.76, 0.8, 0.78, 0.7, 0.8, 0.75],
  fan: [0, 0, 0, 0, 0, 0, -14, -4, 6, 17, 2, 11], bend: [0, 0, 0, 0, 0, 0, 1, 2, 0, 1, -4, -5], turn: [0, 0, 0, 0, 0, 0, 8, -4, 5, -8, 10, -10]
});

// Laid flat on the sand, a long blade to be swept round.
export const LOW = shape({
  ...PANE, pos: [0, 0.35, 1, 0.5, 35, 0.8], dir: [89, 0, 90], eye: [0.3, 1, 0.26, -1, 0.5], kn: [0, 0, 0, 0, 0], ks: [0, 0, 0, 0, 0], tw: [0, 0, 0, 0, 0], lead: [2, 2, 2.3, 2.8, 3.2], trail: [2.6, 2.6, 3.2, 4, 4.6], arc: [0.1, 0.1, 0.1, 0.1, 0.1], off: [0.1, 0, 0.1, 0, 0.2, 0.2, 0.1, 0, 0.1, 0, 0.25, 0.2],
  base: [0, 0, 0, 0, 0, 0, 0.53, 0.55, 0.53, 0.5, 0.56, 0.54], end: [0.56, 0.6, 0.57, 0.55, 0.64, 0.6, 0.86, 0.885, 0.84, 0.72, 0.87, 0.8],
  fan: [0, 0, 0, 0, 0, 0, -9, -1, 7, 14, 3, 9], bend: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], turn: [0, 0, 0, 0, 0, 0, 4, -3, 3, -5, 3, -4]
});

// A smooth line through five numbers.
const along = (T, u) => { const n = T.length - 1, x = sat(u) * n, i = min(n - 1, floor(x)), f = x - i, a = T[max(0, i - 1)], b = T[i], c = T[i + 1], d = T[min(n, i + 2)]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
// Turns the two vectors at a and b in F towards each other's place: F[a] goes towards F[b].
const swing = (F, a, b, w) => { const c = cos(w), s = sin(w); for (let k = 0; k < 3; k++) { const x = F[a + k], y = F[b + k]; F[a + k] = x * c + y * s; F[b + k] = y * c - x * s; } };

export class Pose {
  constructor() { this.F = new Float64Array((STEPS + 1) * 12); this.f = new Float64Array(12); this.g = new Float64Array(12); this.nodes = new Float32Array(NODES * PIECES * 12); this.long = new Float32Array(PIECES); this.eye = [0, 16, 0]; this.foot = Array.from({ length: 9 }, () => [0, 0]); this.c = new Float64Array(3); this.from = 0; }
  // The line at share u of its length: place, direction, across, face.
  at(u, o = this.g) { const x = sat((u - this.from) / (1 - this.from)) * STEPS, i = min(STEPS - 1, floor(x)), f = x - i, F = this.F, a = i * 12; for (let k = 0; k < 12; k++) o[k] = mix(F[a + k], F[a + 12 + k], f); return o; }
  // A place across the pane, c 0..1 of its width: how far along `across`, how far along `face`, and the angle there, because the pane is hollow.
  over(S, u, c) { const l = along(S.lead, u), W = l + along(S.trail, u), arc = max(0.02, along(S.arc, u)), R = W / arc, th = (c - 0.35) * arc, o = this.c; o[0] = R * (sin(th) + sin(0.35 * arc)) - l; o[1] = R * (1 - cos(th)); o[2] = th; this.W = W; return o; }
  // S: a shape. m: {spin: turns it about the upright, leanX, leanZ: leans it over, sink: metres into the ground, open: the plates stand further apart, swell: how much it stirs, t: time, rise and bank: how steeply it climbs ahead and to the right, for poses that lie on a slope}
  set(S, m) {
    const F = this.F, f = this.f, t = m.t, [x0, y0, z0, from, L, thick] = S.pos, [tilt, az, yaw] = S.dir, cs = cos(m.spin), sn = sin(m.spin), turn = (x, z) => [x * cs - z * sn, x * sn + z * cs], T = turn(sin(tilt) * sin(az), -sin(tilt) * cos(az)), A = turn(sin(yaw), -cos(yaw)), P = turn(x0, z0); this.from = from;
    let x = T[0] + m.leanX, y = cos(tilt) + (m.rise || 0), z = T[1] + m.leanZ, l = 1 / hypot(x, y, z); f[0] = P[0]; f[1] = y0 - m.sink; f[2] = P[1]; f[3] = x *= l; f[4] = y *= l; f[5] = z *= l;
    const Y = m.bank || 0; let d = A[0] * x + Y * y + A[1] * z, a = A[0] - x * d, b = Y - y * d, c = A[1] - z * d; l = 1 / hypot(a, b, c); f[6] = a *= l; f[7] = b *= l; f[8] = c *= l; f[9] = y * c - z * b; f[10] = z * a - x * c; f[11] = x * b - y * a;
    const h = (1 - from) / STEPS; for (let i = 0; i <= STEPS; i++) {
      F.set(f, i * 12); const u = from + (i + 0.5) * h, w = m.swell * u; swing(f, 3, 6, (along(S.kn, u) + 0.3 * w * sin(t * 0.61 - u * 3.1 + 1)) * h); swing(f, 3, 9, (along(S.ks, u) + 0.5 * w * sin(t * 0.83 - u * 5)) * h); swing(f, 6, 9, (along(S.tw, u) + 0.8 * w * sin(t * 0.47 - u * 2.4)) * h); for (let k = 0; k < 3; k++) f[k] += f[3 + k] * L * h;
    }
    // Three rows for each piece: place and half width, across and half thickness, through and metres along the line.
    const N = this.nodes, put = (n, j, q, ca, sa, ox, oy, w, th, way) => { const o = (n * 3 * NODES + j) * 4, e = NODES * 4; for (let k = 0; k < 3; k++) { N[o + k] = q[k] + q[6 + k] * ox + q[9 + k] * oy; N[o + e + k] = q[6 + k] * ca + q[9 + k] * sa; N[o + 2 * e + k] = q[9 + k] * ca - q[6 + k] * sa; } N[o + 3] = w; N[o + e + 3] = th; N[o + 2 * e + 3] = way; }, g = this.g;
    for (let n = 0; n < PIECES; n++) {
      const loose = n >= STUMPS, base = max(S.base[n], from), end = max(S.end[n], base + 0.05), c = S.c[n], sway = m.swell * sin(t * (0.5 + 0.07 * (n % 5)) + n * 2.1), open = 1 + m.open, fan = S.fan[n] * open + (loose ? 0.05 : 0.02) * sway, bend = S.bend[n] * open + (loose ? 0.07 : 0.02) * sway, th = (loose ? 0.3 : 0.42) * thick; this.long[n] = (end - base) * L;
      if (loose) { const q = this.at(base, g), o = this.over(S, base, c); for (let k = 0; k < 3; k++) q[k] += q[6 + k] * o[0] + q[9 + k] * (o[1] - S.off[n]); swing(g, 6, 9, o[2] + LAP[n]); swing(g, 3, 6, fan); swing(g, 3, 9, bend); swing(g, 6, 9, S.turn[n]); }
      for (let j = 0; j < NODES; j++) {
        const s = j / (NODES - 1), u = mix(base, end, s), o = this.over(S, u, c), w = this.W * S.w[n], thk = th * mix(1.2, 0.75, u);
        if (!loose) { const k = ss(0, 1, s) * L * (u - base) * 0.6, r = o[2] + LAP[n] + S.turn[n] * ss(0, 1, s), ox = o[0] + fan * k, oy = o[1] - S.off[n] + bend * k; put(n, j, this.at(u, g), cos(r), sin(r), ox, oy, w, thk, u * L); continue; }
        if (j) for (let e = 0; e < 2; e++) { const h1 = (end - base) / (NODES - 1) / 2; swing(g, 3, 9, (along(S.ks, u) + 0.5 * m.swell * sin(t * 0.9 + n * 1.7 - u * 4)) * h1); for (let k = 0; k < 3; k++) g[k] += g[3 + k] * L * h1; }
        put(n, j, g, 1, 0, 0, 0, w, thk, u * L);
      }
    }
    // where the spark hangs, and the line along which the pane leaves the ground
    { const [ka, xa, kb, xb, k] = S.eye, a = this.point(MAST, ka, xa, 0), b = this.point(GREAT, kb, xb, 0); for (let i = 0; i < 3; i++) this.eye[i] = mix(a[i], b[i], k); }
    this.foot.forEach((o, i) => { const c = i / (this.foot.length - 1); let px = 0, py = 0, pz = 0; for (let n = 0; n <= STEPS; n++) { const u = mix(from, 1, n / STEPS), q = this.at(u), v = this.over(S, u, c), X = q[0] + q[6] * v[0] + q[9] * v[1], Y = q[1] + q[7] * v[0] + q[10] * v[1], Z = q[2] + q[8] * v[0] + q[11] * v[1]; if (Y >= 0 || n === STEPS) { const k = n && Y > py ? sat(-py / (Y - py)) : 1; o[0] = n ? mix(px, X, k) : X; o[1] = n ? mix(pz, Z, k) : Z; break; } px = X; py = Y; pz = Z; } });
    return this;
  }
  // A point of the surface as the graphics chip will place it: piece n, share k of its way, across x and through y, both -1..1.
  point(n, k, x, y, o = [0, 0, 0]) { const N = this.nodes, p = sat(k) * (NODES - 1), i = min(NODES - 2, floor(p)), f = p - i, W = [0.5 * (-f + 2 * f * f - f * f * f), 0.5 * (2 - 5 * f * f + 3 * f * f * f), 0.5 * (f + 4 * f * f - 3 * f * f * f), 0.5 * (f * f * f - f * f)], q = new Float64Array(12); for (let j = 0; j < 4; j++) { const m = clamp(i - 1 + j, 0, NODES - 1); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) q[r * 4 + c] += W[j] * N[((n * 3 + r) * NODES + m) * 4 + c]; } for (let c = 0; c < 3; c++) o[c] = q[c] + q[4 + c] * x * q[3] + q[8 + c] * y * q[7]; return o; }
}

/* ---------- the mesh: every piece is a slab with a broken outline; the vertex shader puts it in place ---------- */
// Outline across a slab, once round, in strips that each have an edge of their own: a broad face, a bevel to either side, and the same behind. Points are [across, through].
const FACE = [-0.86, -0.52, -0.14, 0.26, 0.6, 0.86], STRIPS = [FACE.map((x, i) => [x, [0.8, 1, 0.94, 1, 0.92, 0.74][i]]), [[0.86, 0.74], [1, 0]], [[1, 0], [0.86, -0.7]], [...FACE].reverse().map((x, i) => [x, [-0.7, -0.86, -0.8, -0.9, -0.84, -0.72][i]]), [[-0.86, -0.72], [-1, 0]], [[-1, 0], [-0.86, 0.8]]];
// How the break runs: metres that the upper end of a piece drops from one side to the other. A plate begins along the line at which its stump ends.
const OVER = [2.2, -3, 2.4, -1.6, 2.6, -3.4, 3.4, -4.2, 3, 2, -3, 2.4], UNDER = [0, 0, 0, 0, 0, 0, 2.2, -3, 2.4, -1.6, 2.6, -2.4];
export const CORNER = 11; // numbers for each corner: share of the way, across, through, piece; normal across and through, bite, bevel; metres cut off at the start and at the end, and -1 or 1 on the broken face there
export function buildFin() {
  const r = rng(5113), V = [], fine = [], rough = [], w = STRIPS.reduce((s, q) => s + q.length, 0), EDGE = [-1, ...FACE, 1]; for (let n = 0; n < PIECES; n++) {
    const cut = d => { const jag = EDGE.map(() => r.range(0, 0.55)); return x => (abs(d) + d * x) / 2 + jag[max(0, EDGE.findIndex(q => q >= x - 1e-6))]; }, c0 = n < STUMPS ? () => 0 : cut(-UNDER[n]), c1 = cut(OVER[n]), base = V.length / CORNER;
    // Flakes struck off along both edges: each bites in quickly, and runs out slowly towards the next. The bevel is widest where the bite is deepest.
    const chip = [0, 1].map(() => { const o = []; while (o.length <= SEG) { const l = r.int(5, 19), d = 1.05 * pow(r(), 3.6) + 0.012; for (let i = 0; i < l; i++) o.push(d * (1 - i / l) * (1 + 0.4 * r())); } return o; });
    const row = (i, cap, y) => { for (const q of STRIPS) for (let j = 0; j < q.length; j++) { const p = q[j], a = q[max(0, j - 1)], b = q[min(q.length - 1, j + 1)], c = chip[p[0] > 0 ? 1 : 0][i], in_ = abs(p[0]) > 0.99 ? 1 : abs(p[0]) > 0.8 ? 1.7 : 0; V.push(i / SEG, p[0], p[1] * y, n, b[0] - a[0], b[1] - a[1], Math.sign(p[0]) * in_ * c, c, c0(p[0]), c1(p[0]), cap); } };
    row(0, -1, 0); row(0, -1, 1); for (let i = 0; i <= SEG; i++) row(i, 0, 1); row(SEG, 1, 1); row(SEG, 1, 0);
    const join = (ix, a0, a1) => { let o = 0; for (const q of STRIPS) { for (let j = 0; j < q.length - 1; j++) { const a = base + a0 * w + o + j, b = a + 1, d = base + a1 * w + o + j, c = d + 1; ix.push(a, c, b, a, d, c); } o += q.length; } };
    for (const [ix, step] of [[fine, 1], [rough, 4]]) { if (n >= STUMPS) join(ix, 0, 1); for (let i = 0; i < SEG; i += step) join(ix, i + 2, i + 2 + step); join(ix, SEG + 3, SEG + 4); }
  }
  return { v: new Float32Array(V), ix: new Uint16Array(fine), rough: new Uint16Array(rough) };
}
export const FIN = buildFin();

/* ---------- how it is drawn ---------- */
const VS = shadow => HEAD + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec3 aC; uniform sampler2D uFin; uniform vec3 uBR,uBU,uBB,uO; uniform vec4 uWear[${PIECES}];
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vS,vT; out vec4 vQ; out vec2 vE; flat out vec4 vI; flat out float vB;'}
void main(){ int b=int(aA.w+.5); float len=uWear[b].w,left=max(len-aC.x-aC.y,.1*len),x=min((aC.x+aA.x*left)/len,1.)*${(NODES - 1).toFixed(1)}; int i=min(int(x),${NODES - 2}); float f=x-float(i),f2=f*f,f3=f2*f;
 float w[4]=float[4](.5*(-f+2.*f2-f3),.5*(2.-5.*f2+3.*f3),.5*(f+4.*f2-3.*f3),.5*(f3-f2)),d[4]=float[4](.5*(-1.+4.*f-3.*f2),.5*(-10.*f+9.*f2),.5*(1.+8.*f-9.*f2),.5*(3.*f2-2.*f));
 vec4 P=vec4(0),S=P,N=P,dP=P,dS=P,dN=P; for(int j=0;j<4;j++){ int m=clamp(i-1+j,0,${NODES - 1}); vec4 p=texelFetch(uFin,ivec2(m,b*3),0),s=texelFetch(uFin,ivec2(m,b*3+1),0),n=texelFetch(uFin,ivec2(m,b*3+2),0); P+=p*w[j]; S+=s*w[j]; N+=n*w[j]; dP+=p*d[j]; dS+=s*d[j]; dN+=n*d[j]; }
 float hw=max(P.w,0.),th=max(S.w,0.),c=aA.y*hw-aB.z*min(1.,hw),y=aA.z*th; vec3 q=P.xyz+S.xyz*c+N.xyz*y,rel=uO+uBR*q.x+uBU*q.y+uBB*q.z;
 ${shadow ? 'if(abs(uWear[b].x)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : `vec3 g=dP.xyz+dS.xyz*c+S.xyz*aA.y*dP.w+dN.xyz*y+N.xyz*aA.z*dS.w,n=N.xyz*(aB.x*max(hw,.02))-S.xyz*(aB.y*max(th,.02)),k=cross(S.xyz,N.xyz); float e=dot(k,g); n-=k*(dot(n,g)/(abs(e)<1e-3?1e-3:e)); n=normalize(n); g=normalize(g+1e-6); if(abs(aC.z)>.5) n=g*sign(aC.z);
 vRel=rel; vN=uBR*n.x+uBU*n.y+uBB*n.z; vS=uBR*S.x+uBU*S.y+uBB*S.z; vT=uBR*g.x+uBU*g.y+uBB*g.z; vI=uWear[b]; vB=aA.w; vQ=vec4(N.w,c,hw-min(1.,hw)*aB.w-abs(c),q.y); vE=vec2(b<${STUMPS}?99.:aA.x*left,(1.-aA.x)*left); gl_Position=uVP*vec4(rel,1);`} }`;
const FS = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vS,vT; in vec4 vQ; in vec2 vE; flat in vec4 vI; flat in float vB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uRing,uDark,uFine; uniform vec4 uSeeE; uniform vec3 uUpW,uSandC,uEye; uniform sampler3D uN3;
// Cracks: straight lines that cut a pane into broad facets. x: metres to the nearest one, y and z: how the facet is tipped, w: a number for the facet. on: how far the crack there has gone through.
vec4 pane(vec2 p,float s,out float on){ p=mat2(.93,.36,-.36,.93)*p*vec2(.24,.33)+s*7.3; vec2 i=floor(p),f=p-i,m1=vec2(9),m2=vec2(9),id=vec2(0),i2=id; float d1=99.,d2=99.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=g+h22(i+g+s*13.)-f; float d=dot(q,q); if(d<d1){ d2=d1; m2=m1; i2=id; d1=d; m1=q; id=i+g; } else if(d<d2){ d2=d; m2=q; i2=i+g; } } on=smoothstep(.45,.8,h12((id+i2)*1.3+s*11.)); vec2 h=h22(id*1.7+s*5.+3.); return vec4(dot(.5*(m1+m2),normalize(m2-m1+1e-5))*3.4,h-.5,fract(h.x*7.+h.y*3.)); }
// Scars where small flakes were struck off along an edge: shallow bowls, each with ripples that spread from the point of the blow. Many places have none.
// a: metres along the edge, d: metres from it, w: width of a scar. Returns the slope along and away from the edge, and 1 inside.
vec3 scar(float a,float d,float w,float s){ float q=a/w+s*7.3+.35*sin(a*1.7/w+s),i=floor(q),f=q-i-.5,h=h11(i*1.7+s*31.),deep=w*(h<.35?0.:.15+.75*h*h),e=deep*(1.-3.6*f*f)-d,k=smoothstep(0.,.12*w,e); vec2 r=vec2(f*w,d+.1*w); float l=length(r),p=cos(l*27./w)*exp(-l*1.8/w); r/=l; return vec3(f*1.1+r.x*p*.35,d/max(deep,.01)*.9-.5+r.y*p*.35,1.)*k; }
void main(){ vec3 N=normalize(vN),V=-normalize(vRel),T=normalize(vT),S=normalize(vS),N0=N; float b=vB,sd=b*3.71+1.3,a=vQ.x,c=vQ.y,side=sign(c),end=min(vE.x,vE.y),cap=smoothstep(.004,.001,end),ed=mix(max(min(vQ.z,end),0.),.12+.5*max(vQ.z,0.),cap),d=length(vRel),rr=length(vRel-uEye),core=exp(-rr*.115),hi=vQ.w,back=step(dot(cross(S,T),N),0.);
 vec4 n=textureLod(uN3,vec3(a*.043,c*.043+sd*.13,back*.5+sd*.013),0.),m=textureLod(uN3,vec3(a*.17+n.r*.1,c*.17+sd,sd*.7+back),0.).brga;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller
 float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,hide=L>0.&&t>0.&&t<L-.3?smoothstep(1.55+.9*t/L,.55+.9*t/L,length(vRel-uSeeE.xyz*t)):0.,cl=max(smoothstep(4.2,1.5,d),hide),dw=abs(vI.x),di=max(dw,cl),w=mix(n.b,m.b,.45)*1.5-.25-di*1.45+.16; if(di>.002&&w<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,w)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.;
 float near=smoothstep(60.,18.,d),fine=uFine*smoothstep(18.,5.,d),calm=smoothstep(.0,.5,ed); float on; vec4 q=pane(vec2(a,c),sd+back*3.,on);
 // broad facets, each tipped a little, on a pane that is not quite flat; lines run in from a broken end
 N=normalize(N+((T*q.y+S*q.z)*.2+(textureLod(uN3,vec3(a*.03,c*.03+sd,back*.5+sd*.013),3.).rga-.5)*.3)*calm+S*(sin(c*9.+n.r*14.)*.09*exp(-end*.7)*near)*(1.-cap)+cap*(S*sin(c*3.7+n.r*9.)*.35+cross(S,T)*sin(c*2.3+n.g*11.)*.3));
 bool e0=end<vQ.z; float ea=e0?c:a; vec3 AL=e0?S:T,E=e0?T*(vE.x<vE.y?1.:-1.):-S*side,s1=scar(ea+side*3.1,ed,1.1,b+side*.5),s2=scar(ea*1.03+side,ed,.33,b*1.3+side)*near; vec2 sl=mix(s1.xy*.6,s2.xy*.6,s2.z); if(fine>0.){ vec4 g=textureLod(uN3,vec3(a*1.3,c*1.3,sd),0.),g2=textureLod(uN3,vec3(a*5.1,c*5.1,sd),0.); vec3 s3=scar(ea*.97,ed,.09,b*2.1+side*.3); sl=mix(sl,s3.xy*.6,s3.z*fine); N=normalize(N+((g.rga-.5)*.07+(g2.rga-.5)*.035)*fine); }
 N=normalize(N+AL*sl.x+E*sl.y); if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 // black glass, banded by the flow of the melt
 float band=smoothstep(.36,.66,textureLod(uN3,vec3(a*.034+back,c*.13+n.r*.4,sd*.31),0.).b),cut=smoothstep(.3,.0,ed),open=on*smoothstep(.38,.6,n.g*.6+.4*m.r+.12*core),ck=smoothstep(.03+.0012*d,.0,q.x)*max(open,.25); vec3 al=mix(vec3(.052,.056,.074),vec3(.085,.09,.112),band*.35+.5*q.w)+cut*vec3(.045,.052,.07)*m.g; al*=1.-.75*ck; float ro=.09+.04*band+.1*n.b*n.b+.05*cut+.3*ck,met=1.;
 // by day it mirrors the bright sand below
 float low=smoothstep(.12,-.3,dot(reflect(-V,N),uUpW))*sat(1.-1.4*uDark)*sat(dot(uUpW,uSun)*2.+.15); al+=mix(vec3(lum(uSandC)),uSandC,.55)*.03*low;
 // The renderer dims mirrored sky by 4 tenths in the shade, but only where the mirrored direction is within 72 degrees of the sun. On the shaded side that made patches with hard edges: here the glass dims towards that line, so nothing jumps.
 float sr=dot(reflect(-V,N),uSun); if(sr<=.3) al*=1.-.4*smoothstep(-.35,.3,sr)*smoothstep(.06,-.06,dot(N0,uSun));
 // sand has ground its lowest metres dull, clings there in streaks and lies where the glass looks up
 vec3 dust=mix(vec3(lum(uSandC)),uSandC,.6)*.8; float st=textureLod(uN3,vec3(a*.09,c*.21,sd),1.).b,rub=smoothstep(7.,.2,hi+(m.r-.5)*2.5+(st-.5)*7.),up=dot(N0,uUpW),ds=max(rub*(.1+.55*rub*rub*rub),smoothstep(.55,1.,up)*smoothstep(.35,.75,textureLod(uN3,vec3(a*.05,c*.05,sd),2.).b+.1)*.35); al=mix(al,dust*(.55+.6*m.g),ds); ro=mix(ro+rub*.16,.88,ds); met=1.-ds;
 // cold light: it leaks from the breaks and the cracks round the spark, and a ring of it runs out after a blow
 float g=vI.y,live=smoothstep(.34,.62,n.g+.3*(m.b-.5)),far=core*(.35+.65*g),seam=exp(-ed*ed*mix(900.,60.,far))*mix(.12,1.2,live)*far*(1.-.6*cap),line=exp(-q.x*q.x*mix(2600.,260.,far))*open*far*(far*2.+.8*uDark)*(.6+.4*sin(uTime*1.3+a*.4)); float sheen=uDark*(.26*pow(1.-sat(dot(N,V)),3.)+.17*q.w*q.w*calm*exp(-rr*.07)+.16*cut*m.b);
 float lit=sat((seam*1.7+line*1.5+uRing*(cut*.3+.35*exp(-pow((rr-30.*(1.-uRing))*.5,2.)))+sheen)*(1.-ds*.8)+rm-rim),h=sat(max(rim,vI.z*(cut*(.25+.7*m.b)+(ck*1.2+exp(-q.x*q.x*90.)*.7)*(.06+.94*on*smoothstep(.36,.62,n.b*.5+m.r*.5))+.5*smoothstep(.62,.8,m.b)*smoothstep(.5,.62,n.g))));
 float thin=smoothstep(.2,.0,ed)*(1.-ds)*pow(sat(-dot(V,uSun)),6.)*sat(1.-uDark*4.); al=mix(al,vec3(.3,.23,.19),thin*.5); al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),clamp(ro,.06,1.)); o1=vec4(N*.5+.5,0.); o2=vec4(max(max(max(lit*.62,h*.66),thin*.22),low*.13*(1.-ds)),met*(1.-max(max(lit,h),thin*.6)),1.,uId); }`;

// The fins of a frame. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Fins {
  static of(fx) { return fx.R.duneFins || (fx.R.duneFins = new Fins(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('fin', VS(false), FS); this.S = g.program('finS', VS(true), HEAD + 'void main(){}');
    const gl = g.gl; this.v = gl.createVertexArray(); gl.bindVertexArray(this.v); g.buf(FIN.v); [[0, 4, 0], [1, 4, 16], [2, 3, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, CORNER * 4, o); }); const all = new Uint16Array(FIN.ix.length + FIN.rough.length); all.set(FIN.ix); all.set(FIN.rough, FIN.ix.length); g.buf(all, true); gl.bindVertexArray(null); this.tex = [];
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); };
  }
  ready() { if (this.ok) return true; for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  // b: {u: the values for the shaders, nodes: where every piece is}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; this.sent = false; } this.list.push(b); }
  draw(U, shadow) {
    if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g } = this, gl = g.gl; if (!this.sent) { this.sent = true; this.list.forEach((b, i) => { const t = (this.tex[i] ||= g.tex('2d', 'rgba32f', NODES, PIECES * 3, { near: 1 })); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, PIECES * 3, gl.RGBA, gl.FLOAT, b.nodes); }); }
    const plain = shadow || this.fx.R.q && this.fx.R.q.fauna < 1; if (!shadow) gl.enable(gl.CULL_FACE); this.list.forEach((b, i) => { g.use(shadow ? this.S : this.P, { ...U, ...b.u, uFin: this.tex[i] }); gl.bindVertexArray(this.v); gl.drawElements(gl.TRIANGLES, plain ? FIN.rough.length : FIN.ix.length, gl.UNSIGNED_SHORT, plain ? FIN.ix.length * 2 : 0); }); gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE);
  }
}
