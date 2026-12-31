// Where the stones of the barren warden go. Every shape is a closed way round the spark that the stones follow one behind the other, each at its own
// distance, so the emptiness keeps an edge on every side at every moment, and no stone runs into the next.
//   first    ROUND    five great stones circle the spark upright, like the rim of a well seen from below; four small ones pass outside, the other way
//   second   HALL     they come down and stand: a wide ring of upright stones that walk, and at the open front they climb over one another as a roof
//   third    SPIRE    they have come apart into their pieces, which climb in two strands to a point and fall down behind it, one after another
// Places are in metres from the point where the warden stands, right-handed: x to its right, y up, z BEHIND it.
import { STONES as CUT, middle } from './barren-carve.js';
import { clamp, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, max, hypot, floor, sqrt, PI, sign } = Math;

/* ---------- turns: quaternions as x y z w ---------- */
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qaxis = (x, y, z, a) => { const l = 1 / (hypot(x, y, z) || 1), s = sin(a / 2) * l; return [x * s, y * s, z * s, cos(a / 2)]; };
export const qrot = (q, v) => { const [a, b, c, w] = q, x = 2 * (b * v[2] - c * v[1]), y = 2 * (c * v[0] - a * v[2]), z = 2 * (a * v[1] - b * v[0]); return [v[0] + w * x + b * z - c * y, v[1] + w * y + c * x - a * z, v[2] + w * z + a * y - b * x]; };
export const qmix = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, q = a.map((x, i) => x * (1 - k) + b[i] * s), l = 1 / (hypot(...q) || 1); return q.map(x => x * l); };
export const qback = q => [-q[0], -q[1], -q[2], q[3]];
// The turn of three upright axes given as columns.
export const qaxes = (X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } const l = 1 / hypot(...q); return q.map(v => v * l); };
const unit = v => { const l = 1 / (hypot(v[0], v[1], v[2]) || 1); return [v[0] * l, v[1] * l, v[2] * l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], off = (v, n) => { const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return unit([v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d]); };
// The turn that lays the long axis l of a body along L, and its outer side z towards Z as far as that goes.
export const qfit = (l, z, L, Z) => { const a = off(z, l), b = off(Z, L); return qmul(qaxes(L, b, cross(L, b)), qback(qaxes(l, a, cross(l, a)))); };

/* ---------- the bodies ---------- */
// Measured on the mesh: along which way a stone is long (an angle in its own plane), half its length, half its thickness.
const LONG = [[0.25, 4.3, 2.2], [1.1, 3.1, 2.1], [0.63, 1.9, 1.2], [0.69, 3.4, 2], [0.1, 1.5, 1.2], [1.09, 3.5, 2], [0.14, 1.85, 1.35], [-0.22, 4.7, 3], [0.49, 2.75, 1.6]];
export const STONES = CUT.map((o, i) => ({ ...o, i, mid: middle(o), axis: [cos(LONG[i][0]), sin(LONG[i][0]), 0], half: LONG[i][1], r: LONG[i][2] }));
// The pieces of the mesh, in the order of the uniforms: whose they are, their middle in the mesh, their long axis, half their length and thickness, and four numbers of chance.
export const PIECES = [
  [0, [-2.39, 10.99, 7.99], [0.56, -0.8, 0.21], 2.6, 1.65, [0.81, 0.82, 0.32, 0.37]], [0, [0.17, 12.12, 8.41], [0.75, 0.64, -0.14], 3.1, 2.1, [0.37, 0.21, 0.54, 0.57]], [0, [2.31, 11.53, 7.86], [0.69, 0.73, 0.01], 2.7, 1.35, [0.56, 0.03, 0.57, 0.97]], [1, [-0.75, 11.6, 8.06], [0.3, 0.95, 0.09], 3, 1.5, [0.27, 0.71, 0.98, 0.63]],
  [1, [0.97, 11.17, 8.24], [0.47, 0.88, -0.05], 3, 1.75, [0.72, 0.79, 0.21, 0.99]], [2, [0.06, 11.88, 7.87], [0.8, 0.58, -0.1], 1.9, 1.2, [0.81, 0.77, 0.89, 0.29]], [3, [-1.41, 11.24, 7.82], [-0.21, 0.95, -0.23], 2.3, 1.7, [0.13, 0.87, 0.42, 0.76]], [3, [0.92, 12.63, 8.11], [0.06, 0.98, -0.17], 2.55, 1.85, [0.32, 0.98, 0.13, 0.13]],
  [4, [0.06, 11.84, 7.76], [0.99, 0.1, -0.07], 1.5, 1.2, [0.36, 0.1, 0.04, 0.38]], [5, [-0.31, 12.81, 8.07], [0.56, 0.81, 0.17], 3.4, 1.65, [0.13, 0.71, 0.46, 0.83]], [5, [0.49, 11.07, 8.31], [0.61, 0.77, 0.18], 3.4, 1.6, [0.58, 0.27, 0.1, 0.36]], [6, [-0.13, 11.75, 8.02], [0.99, 0.14, -0.08], 1.85, 1.3, [0.15, 0.42, 0.32, 0.36]],
  [7, [-2.87, 12.03, 8.42], [0.44, -0.72, 0.53], 3.7, 1.95, [0.75, 0.3, 0.03, 0.9]], [7, [0.46, 12.5, 8.86], [0.7, -0.39, 0.6], 4.2, 3, [0.31, 0.29, 0.5, 0.19]], [7, [2.22, 10.47, 8.05], [0.19, 0.18, -0.96], 2.6, 1.9, [0.47, 0.26, 0.21, 0.92]], [8, [-0.21, 11.83, 8.14], [0.88, 0.47, -0.05], 2.75, 1.55, [0.6, 0.83, 0.27, 0.92]]
].map(([stone, pivot, axis, half, r, rnd], i) => ({ i, stone, pivot, axis: unit(axis), half, r, rnd, from: pivot.map((x, k) => x - STONES[stone].mid[k]) })), PARTS = PIECES.length;

/* ---------- the ways ---------- */
const N = 256, M = 640, dot3 = (A, i, B, j) => A[i] * B[j] + A[i + 1] * B[j + 1] + A[i + 2] * B[j + 2];
// f(u) for u 0..1 gives {p: place, l: way the long axis lies, or nothing for along the way, z: outward, pace: metres a second, on: 1 where it stands on the ground}.
// The table that comes out runs evenly in time. After a round the long axis may have turned over; then the next round is run the other way up.
// It is made when it is first needed, so that other worlds do not pay for it; prepare() makes them one at a time.
class Way {
  constructor(f, smooth = 0) { this.f = f; this.smooth = smooth; this.D = null; }
  get T() { if (!this.D) this.make(); return this.time; }
  make() {
    const { f } = this, W = new Float64Array(M * 11), time = new Float64Array(M + 1), R = new Float64Array(N * 13); let T = 0; for (let i = 0; i < M; i++) { const { p, l, z, pace, on = 0 } = f(i / M), o = i * 11; W[o] = p[0]; W[o + 1] = p[1]; W[o + 2] = p[2]; if (l) { W[o + 3] = l[0]; W[o + 4] = l[1]; W[o + 5] = l[2]; } W[o + 6] = z[0]; W[o + 7] = z[1]; W[o + 8] = z[2]; W[o + 9] = on; W[o + 10] = pace; }
    for (let i = 0; i < M; i++) { const a = i * 11, b = (i + 1) % M * 11; T += hypot(W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2]) * 2 / (W[a + 10] + W[b + 10]); time[i + 1] = T; } this.time = T;
    const norm = (A, o) => { const l = 1 / (hypot(A[o], A[o + 1], A[o + 2]) || 1); A[o] *= l; A[o + 1] *= l; A[o + 2] *= l; }; for (let i = 0, j = 0; i < N; i++) { const t = i / N * T, r = i * 13; while (time[j + 1] < t) j++; const k = (t - time[j]) / (time[j + 1] - time[j] || 1), a = j * 11, b = (j + 1) % M * 11, c = (j + 2) % M * 11, d = (j + M - 1) % M * 11; for (let e = 0; e < 10; e++) R[r + e] = mix(W[a + e], W[b + e], k); for (let e = 0; e < 3; e++) R[r + 10 + e] = W[c + e] - W[d + e]; norm(R, r + 10); if (!(R[r + 3] || R[r + 4] || R[r + 5])) for (let e = 0; e < 3; e++) R[r + 3 + e] = R[r + 10 + e]; norm(R, r + 3); norm(R, r + 6); }
    // one long axis, never head over heels from one place to the next
    for (let i = 1; i < N; i++) if (dot3(R, i * 13 - 10, R, i * 13 + 3) < 0) for (let e = 3; e < 6; e++) R[i * 13 + e] *= -1; this.flip = dot3(R, N * 13 - 10, R, 3) < 0;
    const w = Math.round(this.smooth * N), D = Float32Array.from(R); if (w) for (let i = 0; i < N; i++) { for (let e = 3; e < 9; e++) { let v = 0; for (let d = -w; d <= w; d++) { const q = i + d, out = q < 0 || q >= N; v += R[(q + N) % N * 13 + e] * (w + 1 - abs(d)) * (out && this.flip && e < 6 ? -1 : 1); } D[i * 13 + e] = v; } norm(D, i * 13 + 3); norm(D, i * 13 + 6); } this.D = D;
  }
  // k: how many rounds since the beginning, any number.
  at(k) { if (!this.D) this.make(); const w = floor(k), x = (k - w) * N, i = floor(x) % N, f = x - floor(x), j = (i + 1) % N, D = this.D, s = this.flip && w % 2 ? -1 : 1, s1 = j ? s : this.flip && (w + 1) % 2 ? -1 : 1, g = (o, u = 1, v = 1) => [0, 1, 2].map(e => D[i * 13 + o + e] * u * (1 - f) + D[j * 13 + o + e] * v * f); return { p: g(0), l: unit(g(3, s, s1)), z: unit(g(6)), on: mix(D[i * 13 + 9], D[j * 13 + 9], f), way: unit(g(10)) }; }
}

// The first shape. The great ring leans back: low in front of the traveller, high behind the spark. What comes down is faster than what climbs.
// The small stones keep outside of it: past its sides, over its top and in front of its foot.
export const MIDDLE = [13.2, 8.2, 8]; // height of the spark in each shape
const ROUND = new Way(u => { const a = u * TAU, c = cos(a), s = sin(a), r = 10.2 + 0.7 * cos(a - 1.1) + 0.5 * cos(2 * a + 0.6), d = 0.8 * sin(2 * a + 1), w = [s * r, c * r * 0.955 - d * 0.295, c * r * 0.295 + d * 0.955]; return { p: [w[0], MIDDLE[0] + w[1], w[2]], z: unit(w), pace: 2.1 * (1 + 0.16 * s) }; });
const OUTER = new Way(u => { const a = -u * TAU, c = cos(a), s = sin(a), w = [16.4 * s, c * (c > 0 ? 14.5 : 9.6), -(abs(c) ** 1.3) * (c > 0 ? 7 : 12)]; return { p: [w[0], MIDDLE[0] - 0.4 + w[1], w[2]], z: unit(w), pace: 2.1 * (1 - 0.16 * s) }; });

// The second shape. Seen from above the stones go round by the back; in front they lift off, turn over the opening and come down on the other side.
const HALL = new Way(u => {
  const A = 1.08, R = 13, k = 0.6; if (u < k) { const a = mix(A, TAU - A, u / k), s = sin(a), c = cos(a); return { p: [s * R, 4, -c * R * 0.92], l: [0, 1, 0], z: [s, 0, -c], pace: 1.5, on: 1 }; }
  const f = (u - k) / (1 - k) * PI, c = cos(f), s = sin(f), x = -sin(A) * R; return { p: [x * sign(c) * abs(c) ** 0.8, 4 + 10.2 * s ** 0.72, -cos(A) * R * 0.92 + 3.2 * s], z: unit([-c * 1.1, s, 0]), pace: mix(1.6, 2.4, s), on: 0 };
}, 0.035);

// The third shape: two strands that climb once round to a point. From the point each piece is thrown over the back and falls; then it drags along the ground to the foot of the other strand.
const foot = (a, R) => [sin(a) * R, 1.3, -cos(a) * R], BACK = [1.6, 3.8]; // where they come down behind it: to the foot of the near strand, and to the long way round to the front
const SPIRE = new Way(u => {
  const A0 = -0.1, B0 = PI - 0.05, turn = TAU * 1.02, climb = (k, a0) => { const a = a0 + turn * k, R = mix(12.6, 2.4, k ** 1.12); return { p: [sin(a) * R, 0.5 + 28 * max(0, (k - 0.03) / 0.97) ** 0.76, -cos(a) * R], z: [sin(a), 0, -cos(a)], pace: mix(2.5, 4.6, k) }; };
  const drop = (k, a0, to) => { const from = climb(1, a0).p, y = k < 0.24 ? 1.5 * (1 - (1 - k / 0.24) ** 2) : 1.5 - (from[1] + 1.5 - to[1]) * ((k - 0.24) / 0.76) ** 2; return { p: [mix(from[0], to[0], k ** 0.62), from[1] + y, mix(from[2], to[2], k ** 0.62)], z: [0, 0, 1], pace: mix(3, 21, ss(0, 0.8, k)) * mix(1, 0.5, ss(0.93, 1, k)) }; };
  const drag = (k, a, b, R, pace) => { const x = mix(a, b, k), r = mix(R, 12.6, ss(0, 1, k)); return { p: [sin(x) * r, 1.3 - 0.8 * ss(0, 1, k), -cos(x) * r], z: [sin(x), 0, -cos(x)], pace, on: 1 }; };
  const parts = [[0.36, k => climb(k, B0)], [0.06, k => drop(k, B0, foot(BACK[1], 17))], [0.12, k => drag(k, BACK[1], TAU + A0, 17, 3)], [0.36, k => climb(k, A0)], [0.06, k => drop(k, A0, foot(BACK[0], 17))], [0.04, k => drag(k, BACK[0], B0, 17, 3)]];
  for (const [l, f] of parts) { if (u < l) return f(u / l); u -= l; } return parts[0][1](0);
}, 0.012);
// Makes one more of the tables ready, if any is missing.
export const prepare = () => { for (const w of [ROUND, OUTER, HALL, SPIRE]) if (!w.D) { w.make(); return; } };
export const WAYS = { ROUND, OUTER, HALL, SPIRE };

/* ---------- who follows whom ---------- */
// Places in the line, in rounds. Longer stones get more room; the gaps are uneven on purpose.
const line = (who, room, whole = room.reduce((a, b) => a + b, 0)) => { const o = {}; let s = 0; who.forEach((w, i) => { s += room[i] / 2; o[w] = s / whole; s += room[i] / 2; }); return o; };
const L0 = line([7, 1, 0, 5, 3], [14.6, 11, 14.4, 11.2, 12.6]), L0b = line([2, 6, 4, 8], [10, 12, 9, 12]), L1 = line([7, 2, 0, 6, 5, 4, 3, 1, 8], [12.4, 8.6, 10.4, 8.2, 10.2, 8, 10.2, 9.8, 10]), L2 = line([3, 12, 5, 0, 14, 6, 1, 13, 9, 4, 10, 2, 8, 15, 11, 7], Array(16).fill(1));
const wob = (t, a, s) => sin(t * s + a * 40);
// Where stone o is in the first or the second shape. c: seconds of the common clock, t: real seconds for the small sway.
export function stonePose(o, shape, c, t) {
  if (shape === 0) { const W = o.i in L0 ? ROUND : OUTER, w = W.at(c / W.T + (L0[o.i] ?? L0b[o.i])), a = o.i * 0.37, big = o.half > 3, tilt = [0.16, -0.24, 0.5, 0.2, -0.4, -0.18, 0.6, 0.1, -0.3][o.i] + 0.05 * wob(t, a, 0.23), out = [0.2, -0.3, 0.6, 0.3, 0.3, 0.5, 0.4, 0.5, 0.6][o.i] + 0.25 * wob(t, a, 0.31), deep = (big ? 0.7 : 0.4) * wob(c, a, 0.11), B = cross(w.z, w.l); return { P: [0, 1, 2].map(e => w.p[e] + w.z[e] * out + B[e] * deep), q: qmul(qaxis(...w.z, tilt), qmul(qaxis(...w.l, 0.1 * wob(t, a + 0.3, 0.27)), qfit(o.axis, [0, 0, 1], w.l, w.z))), on: 0, along: w.way, out: w.z }; }
  const w = HALL.at(c / HALL.T + L1[o.i]), a = o.i * 0.37, step = w.on * sin(c * 1.25 + a * 9), rock = 0.055 * step, P = [...w.p]; // it walks as one walks a heavy chest: tipped from one corner to the other
  P[1] += w.on * (o.half * 0.94 - 4 + 0.16 * abs(step)) + (1 - w.on) * 0.25 * wob(t, a, 0.4); return { P, q: qmul(qaxis(...w.z, rock + 0.09 * (o.i % 3 - 1) * w.on), qfit(o.axis, [0, 0, 1], w.l, w.z)), on: w.on, along: w.way, out: w.z };
}
// Where piece b is in the last shape.
export function piecePose(b, c, t) {
  const w = SPIRE.at(c / SPIRE.T + L2[b.i]), a = b.rnd[0], B = cross(w.z, w.l), d = 0.5 * (b.rnd[2] - 0.5); return { P: [0, 1, 2].map(e => w.p[e] + B[e] * d), q: qmul(qaxis(...w.z, 0.35 * (a - 0.5) + 0.06 * wob(t, a, 0.4)), qmul(qaxis(...w.l, 0.5 * (b.rnd[1] - 0.5) + 0.1 * wob(t, a, 0.3)), qfit(b.axis, [0, 0, 1], w.l, w.z))), on: w.on, along: w.way, out: w.z };
}

/* ---------- keeping apart ---------- */
// How far a body reaches up and down from its middle when its long axis lies along l.
export const tall = (b, l) => abs(l[1]) * (b.half - b.r * 0.6) + b.r * (1 - 0.4 * abs(l[1]));
// Bodies that would touch give way to each other. L: {P, l: long axis, h: half the length of its core, r, g}. g: {push, ease}: what moves as one, and how easily; below 0.06 it stands firm, and two of those do not mind each other.
export function spread(L, gap, rounds = 3) {
  for (let n = 0; n < rounds; n++) for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) {
    const a = L[i], b = L[j], g = a.g, k = b.g; if (g === k || g.ease + k.ease < 0.12) continue; const A = a.P, B = b.P, x = A[0] + g.push[0] - B[0] - k.push[0], y = A[1] + g.push[1] - B[1] - k.push[1], z = A[2] + g.push[2] - B[2] - k.push[2], R = a.r + b.r + gap, far = R + a.h + b.h; if (x * x + y * y + z * z > far * far) continue;
    const u = a.l, v = b.l, uv = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], du = x * u[0] + y * u[1] + z * u[2], dv = x * v[0] + y * v[1] + z * v[2], q = 1 - uv * uv; let s = q > 1e-3 ? clamp((uv * dv - du) / q, -a.h, a.h) : 0; const t = clamp(dv + s * uv, -b.h, b.h); s = clamp(t * uv - du, -a.h, a.h);
    let X = x + u[0] * s - v[0] * t, Y = y + u[1] * s - v[1] * t, Z = z + u[2] * s - v[2] * t; const d = hypot(X, Y, Z); if (d >= R) continue; if (d < 0.05) { X = 0; Y = 1; Z = 0; } else { X /= d; Y /= d; Z /= d; } const m = (R - d) / (g.ease + k.ease), p = m * g.ease, o = -m * k.ease; g.push[0] += X * p; g.push[1] += Y * p; g.push[2] += Z * p; k.push[0] += X * o; k.push[1] += Y * o; k.push[2] += Z * o;
  }
}
