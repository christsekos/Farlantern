// The warden of the verdant worlds: a walking arch of braided, thorned roots with the cold spark hung inside it.
// It strides like a pair of compasses, one foot at a time, and the ground knots itself into brambles wherever it stands.
// QuellLook makes one of these per warden and calls draw() in place of its own; the rules are in action.js.
// Local places are in metres: x to its right, y up, z ahead. Points are kept along the world's axes, relative to the warden.
import { limb } from './tubes.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, sign } = Math;

const BRAID = 7, VINE = 6, HORN = 7, CAGE = 6, BRAM = 15, M = 17, THORN = 100; // limbs of each sort, points of a long one, shards used as thorns
const T3 = [0, 0, 0], N3 = [0, 0, 0], C3 = [0, 0, 0], one = () => 0;

export class Verdant {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 31 + 7, 77))), make = (n, m, thin, o) => Array.from({ length: n }, (_, i) => ({ i, m, thin, a: r(), b: r(), c: r(), seed: r() * 9 + 0.1, q: new Float64Array(m * 3), rad: new Float32Array(m), w: new Float32Array(m), on: false, ...o(i) }));
    this.braid = make(BRAID, M, false, i => ({ ph: i / BRAID * TAU + r.range(-0.25, 0.25), R: i < 2 ? 1.02 : i < 5 ? 0.62 : 0.42 })); this.vine = make(VINE, M, true, i => ({ ph: r() * TAU, R: 0.13 + 0.1 * r(), turn: (i % 2 ? -1 : 1) * r.range(1.6, 2.8) }));
    this.horn = make(HORN, 6, false, i => ({ u: [0.5, 0.41, 0.6, 0.3, 0.7, 0.2, 0.79][i] + r.range(-0.02, 0.02), L: [7.6, 6.4, 5.6, 5.4, 4.6, 3.4, 4][i], R: [0.5, 0.44, 0.4, 0.38, 0.34, 0.26, 0.28][i], side: r.sign() })); this.cage = make(CAGE, 8, true, i => ({ ph: i / CAGE * TAU + r.range(-0.2, 0.2), R: 0.14 + 0.08 * r() }));
    this.bram = make(BRAM, 6, true, () => ({ k: 0, p: null, out: false })); this.thorns = Array.from({ length: THORN }, (_, i) => ({ s: i % 10 < 7 ? i % 10 : 7 + i % 3, u: 0.07 + 0.86 * ((i * 0.618 + r() * 0.1) % 1), a: r() * TAU, l: pow(r(), 1.7) }));
    this.feet = [null, null]; this.lean = 0; this.step = 0; this.g = [0, 0];
  }
  // World place, relative to the warden, of a local one.
  at(Q, x, y, z, o) { const B = Q.B; o[0] = B[0] * x + B[3] * y + B[6] * z; o[1] = B[1] * x + B[4] * y + B[7] * z; o[2] = B[2] * x + B[5] * y + B[8] * z; return o; }
  // Lets point j of limb l glide to a local place; om: how eagerly.
  put(Q, l, j, x, y, z, om, dt) { const B = Q.B, q = l.q, k = j * 3, e = l.on ? 1 - exp(-om * dt) : 1; q[k] += (B[0] * x + B[3] * y + B[6] * z - q[k]) * e; q[k + 1] += (B[1] * x + B[4] * y + B[7] * z - q[k + 1]) * e; q[k + 2] += (B[2] * x + B[5] * y + B[8] * z - q[k + 2]) * e; }
  // Two feet, planted in the world. One at a time lifts and swings ahead when the body has moved on.
  walk(Q, st, it, dt) {
    const B = Q.B, F = this.feet, busy = F[0] && F[0].k < 1 || F[1] && F[1].k < 1; for (let i = 0; i < 2; i++) {
      const X = i ? 5 : -5, aim = c => it.pos[c] + B[c] * X + clamp(st.v[c] * 1.1, -3, 3), place = () => { const q = [aim(0), aim(1), aim(2)], h = Q.fx.ground(q[0], q[1], q[2]); return q.map((x, c) => x + B[3 + c] * h); }; let f = F[i]; if (!f) { const p = place(); f = F[i] = { a: p, b: p, k: 1, o: [X, 0, 0], up: 0 }; }
      const far = hypot(f.b[0] - aim(0), f.b[1] - aim(1), f.b[2] - aim(2)); if (f.k >= 1 && !busy && far > 2.4 && (this.step !== i || far > 4.6)) { f.a = f.b; f.b = place(); f.k = 0; this.step = i; }
      if (f.k < 1) { f.k = min(1, f.k + dt / 0.95); if (f.k >= 1 && st.lod < 0.8) this.thud(Q, f.b, 8, 3); } const e = ss(0, 1, f.k), rx = mix(f.a[0], f.b[0], e) - it.pos[0], ry = mix(f.a[1], f.b[1], e) - it.pos[1], rz = mix(f.a[2], f.b[2], e) - it.pos[2]; f.up = sin(PI * pow(e, 0.8));
      f.o[0] = rx * B[0] + ry * B[1] + rz * B[2]; f.o[1] = rx * B[3] + ry * B[4] + rz * B[5] + f.up * 3.2; f.o[2] = rx * B[6] + ry * B[7] + rz * B[8]; }
    this.lean += ((F[1].up - F[0].up) * -1.5 - this.lean) * (1 - exp(-3 * dt));
  }
  thud(Q, p, n, v) { const B = Q.B; for (let i = 0; i < n; i++) { const a = random() * TAU, x = cos(a), z = sin(a), g = c => (B[c] * x + B[6 + c] * z) * v * (0.6 + random()) + B[3 + c] * random() * 1.5; Q.fx.puff(p[0] + (B[0] * x + B[6] * z) * 1.4, p[1] + (B[1] * x + B[7] * z) * 1.4, p[2] + (B[2] * x + B[8] * z) * 1.4, g(0), g(1), g(2), 0.7, 2.6, 1.7, 0.6); Q.fx.ember(p[0], p[1], p[2], g(0) * 1.4, g(1) + B[4] * 3, g(2) * 1.4, 0.05 + 0.05 * random(), 1.2 + random(), 3); } }
  // The middle line of the arch at u (0 its left foot, 1 its right one).
  spine(u, o) { const [L, R] = this.feet, h = this.H, c = cos(PI * u), y = sin(PI * u), k = 0.5 - 0.5 * c, w = -sign(c) * pow(abs(c), 0.62) * (1 + 0.42 * y), m = (R.o[0] - L.o[0]) / 2; o[0] = (L.o[0] + R.o[0]) / 2 + w * m + this.lean * y; o[1] = mix(L.o[1], R.o[1], k) * (1 - y * 0.7) + h * pow(y, 0.92); o[2] = mix(L.o[2], R.o[2], k) * (1 - 0.6 * y) + this.fwd * y * y; return o; }
  draw(Q, st, it, s, dt) {
    const fx = Q.fx, { t, rn, v } = st, B = Q.B, O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 2.6, st.age), live = (1 - ss(0.4, 1, D)) * born, near = 1 - st.lod, up = [B[3], B[4], B[5]], ahead = [B[6], B[7], B[8]];
    this.walk(Q, st, it, dt); this.H = (19.4 + 0.35 * sin(t * 0.8)) * mix(0.12, 1, born); this.fwd = 0.5 * sin(t * 0.5);
    const glow = 0.3 + 0.16 * fx.night + 0.12 * sin(t * 1.3) + 0.7 * w, cold = u => sat(glow * (0.55 + 0.75 * sin(PI * u))), wear = (l, k = 1) => (i, x, y, z, dx, dy, dz, len, r) => this.wear(Q, st, l, i, x, y, z, dx, dy, dz, len, r, sat(D * 1.75 - l.a * 0.5 - (l.b * 7 + i * 0.37) % 1 * 0.3) * k, dt);
    // the braid: every strand winds round the middle line, and by the ground it leaves the others and becomes a toe
    for (const l of this.braid) { for (let j = 0; j < M; j++) {
      const u0 = j / (M - 1), u = mix(u0, ss(0, 1, u0), 0.62), c = this.spine(u, C3), e = min(u, 1 - u), foot = ss(0.11, 0, e), a = l.ph + (u - 0.5) * 8.4 + 0.2 * sin(t * 0.6 + l.i), n = hypot(c[0] * 1.1, c[1] - this.H * 0.42) || 1, nx = c[0] * 1.1 / n, ny = (c[1] - this.H * 0.42) / n, rb = (l.i < 2 ? 0.62 : 1.12) * (0.85 + 0.35 * sin(u * 9 + l.a * 6)), f = this.feet[u < 0.5 ? 0 : 1], ta = l.ph * (u < 0.5 ? 1 : -1) + l.b, tr = (2.3 + 2.3 * l.c) * (1 - 0.55 * f.up);
      const x = mix(nx * cos(a) * rb, cos(ta) * tr, foot) + 0.25 * sin(j * 2.1 + l.a * 9), y = mix(ny * cos(a) * rb, 0, foot) - (e < 0.01 ? 0.9 : 0), z = mix(sin(a) * rb, sin(ta) * tr, foot) + 0.25 * cos(j * 1.7 + l.b * 9); this.put(Q, l, j, c[0] + x, c[1] + y, c[2] + z, mix(6, 24, foot), dt); l.rad[j] = l.R * (0.78 + 0.3 * pow(1 - sin(PI * u), 1.4) + 0.17 * sin(j * 2.7 + l.c * 9)) * (1 - 0.72 * foot) * mix(0.3, 1, born); }
      l.on = true; limb(fx.tubes, l.q, l.rad, M, O, ahead, l.seed, st.burn, cold, wear(l)); }
    for (const l of this.vine) { for (let j = 0; j < M; j++) { const u = mix(0.02, 0.98, j / (M - 1)), c = this.spine(u, C3), a = l.ph + u * TAU * l.turn, r = 1.75 + 0.5 * sin(j * 1.9 + l.a * 9) + 0.3 * sin(t * 0.9 + j), n = hypot(c[0], c[1] - this.H * 0.42) || 1; this.put(Q, l, j, c[0] + c[0] / n * cos(a) * r, max(c[1] + (c[1] - this.H * 0.42) / n * cos(a) * r, -0.3), c[2] + sin(a) * r, 5, dt); l.rad[j] = l.R * (0.7 + 0.5 * sin(PI * u)) * born; } l.on = true; limb(fx.vines, l.q, l.rad, M, O, ahead, l.seed, st.burn, cold, wear(l)); }
    // broken boughs that rise from it like antlers
    for (const l of this.horn) { const c = this.spine(l.u, C3), x0 = c[0], y0 = c[1], z0 = c[2], n = hypot(x0 * 1.3, y0 - 8) || 1, dx = x0 * 1.3 / n, dy = (y0 - 8) / n; for (let j = 0; j < 6; j++) { const k = j / 5, L = l.L * k * born, b = l.side * L * k * 0.55; this.put(Q, l, j, x0 + dx * L + dy * b * 0.4 + 0.35 * sin(j * 2 + l.a * 9) + 0.12 * k * sin(t * 1.1 + l.i), y0 + dy * L + k * k * l.L * 0.35 * born + 0.3 * sin(j * 2.6 + l.b * 9), z0 + l.side * L * 0.32 + 0.3 * k * sin(t * 0.7 + l.i) - 1.4 * k * k, 6, dt); l.rad[j] = l.R * pow(1 - k, 0.75) * 1.15 * born + 0.012; } l.on = true; limb(fx.tubes, l.q, l.rad, 6, O, ahead, l.seed, st.burn, one, wear(l)); }
    // the spark hangs in a cage of thin roots let down from the crown
    const top = this.spine(0.5, C3), sx = top[0] * 0.8 + 0.25 * sin(t * 0.7), sy = this.H * 0.5 + 0.25 * sin(t * 0.9), sz = top[2] * 0.8 + 0.3 * cos(t * 0.6), tx = top[0], ty = top[1], tz = top[2];
    for (const l of this.cage) { for (let j = 0; j < 8; j++) { const k = j / 7, y = k < 0.86 ? mix(ty - 0.6, sy - 1.9, k / 0.86) : sy - 1.9 - (k - 0.86) * (14 + 10 * l.b), d = (y - sy) / 2.1, r = max(1.55 * exp(-d * d * 0.8), 0.22 + 0.5 * k * (k > 0.86 ? 1 : 0.2)), a = l.ph + y * 0.22 + t * 0.12, q = ss(0, 0.6, k); this.put(Q, l, j, mix(tx, sx, q) + cos(a) * r, y, mix(tz, sz, q) + sin(a) * r, 7, dt); l.rad[j] = l.R * (k > 0.86 ? 0.25 : 1) * born; } l.on = true; limb(fx.vines, l.q, l.rad, 8, O, ahead, l.seed, st.burn, () => sat(0.35 + w), wear(l)); }
    this.brambles(Q, st, it, dt, born * (1 - ss(0.2, 0.8, D)), up, wear);
    this.barbs(Q, st, it, dt, born, D, w); Q.spark(st, it, s, sx, sy, sz, 3.6 * s, w * 0.8, D, 26 * s); this.air(Q, st, it, s, dt, live, near, D);
  }
  // 0..1: how worn a piece is, below -2 where it is only thinned for the eye. Sheds embers while it burns away.
  wear(Q, st, l, i, x, y, z, dx, dy, dz, len, r, dis, dt) {
    let thin = 0; if (Q.see || l.w[i] > 0) { const h = Q.see ? Q.hides(x, y, z, dx, dy, dz, len / 2, r, 0.3) : 0; l.w[i] += clamp(h - l.w[i], -dt * 1.6, dt * 4); if (l.w[i] > 0.01 && l.w[i] > dis) { thin = 1; dis = l.w[i]; } }
    if (!thin && dis > 0.04 && random() < dt * 12) { const c = Q.fx.c, k = (random() - 0.5) * len, e = () => (random() - 0.5) * 3; Q.fx.ember(x + dx * k + c[0], y + dy * k + c[1], z + dz * k + c[2], e() + Q.B[3], e() + Q.B[4], e() + Q.B[5], 0.02 + 0.05 * random() * random(), 1 + 1.7 * random(), st.cool ? 3 : 0); } return thin ? -2 - dis : st.cool || st.D <= 0 ? -dis : dis;
  }
  // Roots that break the soil round its feet, stand still in the world, and sink again once it has walked on.
  brambles(Q, st, it, dt, k0, up, wear) {
    const fx = Q.fx, B = Q.B, r = this.r; for (const l of this.bram) {
      if (!l.p) { const a = l.i * 2.4 + r.range(-0.4, 0.4), R = 1.4 + 4 * Math.sqrt((l.i + 0.5) / BRAM), sp = hypot(st.v[0], st.v[1], st.v[2]) > 0.4 ? 2.2 : 0, x = cos(a) * R, z = sin(a) * R + sp, b = a + PI / 2 + r.range(-0.8, 0.8), L = r.range(3.2, 5.6); l.H = r.range(0.7, 2.3); l.bow = r.range(-1, 1); l.k = 0; l.out = false; l.p = []; l.n = [B[0] * -sin(b) + B[6] * cos(b), B[1] * -sin(b) + B[7] * cos(b), B[2] * -sin(b) + B[8] * cos(b)]; for (let j = 0; j < 6; j++) { const e = (j / 5 - 0.5) * L, X = x + cos(b) * e, Z = z + sin(b) * e, p = [0, 1, 2].map(c => it.pos[c] + B[c] * X + B[6 + c] * Z), h = fx.ground(p[0], p[1], p[2]); l.p.push(p.map((q, c) => q + up[c] * h)); } }
      const c = l.p[2], d = hypot(c[0] - it.pos[0], c[1] - it.pos[1], c[2] - it.pos[2]); if (d > 7.4) l.out = true; l.k = clamp(l.k + (l.out ? -dt / 0.8 : dt / (1 + l.a)), 0, 1); if (l.out && l.k <= 0) { l.p = null; continue; } const g = ss(0, 1, l.k) * k0;
      for (let j = 0; j < 6; j++) { const u = j / 5, a = sin(PI * u), h = g * l.H * a * (1 + 0.35 * sin(j * 2.2 + l.a * 9)) - 0.35 - (1 - g) * 0.8 + 0.06 * sin(st.t * 1.4 + j + l.i), b = l.bow * a * 0.9, k = j * 3; for (let c = 0; c < 3; c++) l.q[k + c] = l.p[j][c] - it.pos[c] + up[c] * h + l.n[c] * b; l.rad[j] = (0.16 + 0.2 * l.b) * (0.55 + 0.6 * a) * (0.3 + 0.7 * g); } limb(fx.vines, l.q, l.rad, 6, Q.O, l.n, l.seed, st.burn, one, wear(l)); }
  }
  // Thorns stand on the strands. The rest of the shards drift about it as splinters.
  barbs(Q, st, it, dt, born, D, w) {
    const B = Q.B, rn = st.rn, loc = (q, k) => q[0] * B[k * 3] + q[1] * B[k * 3 + 1] + q[2] * B[k * 3 + 2]; for (let i = 0; i < st.N; i++) {
      const dis = sat(D * 1.75 - rn[i * 4] * 0.75), n = i * 4; if (i >= THORN) { const a = rn[n] * TAU + st.t * (0.1 + 0.16 * rn[n + 1]), r = 1.2 + 5.5 * rn[n + 2], y = 3 + 15 * ((rn[n + 1] + st.t * 0.012) % 1), q = st.t * (rn[n] - 0.5) + i; Q.shard(st, i, 1, dt, cos(a) * r, y, sin(a) * r, sin(q), 0.7, cos(q), cos(q), 0.2, -sin(q), (0.4 + 0.9 * rn[n + 3]) * born, 0.24, 0.12, 0.3 + 0.5 * w, dis, 4); continue; }
      const h = this.thorns[i], l = h.s < 7 ? this.braid[h.s] : this.horn[(i * 3) % HORN], f = (h.s < 7 ? h.u : h.u * 0.8) * (l.m - 1), j = min(l.m - 2, f | 0), e = f - j, k = j * 3, q = l.q; for (let c = 0; c < 3; c++) { C3[c] = mix(q[k + c], q[k + 3 + c], e); T3[c] = q[k + 3 + c] - q[k + c]; } let m = 1 / (hypot(T3[0], T3[1], T3[2]) || 1); const tx = loc(T3, 0) * m, ty = loc(T3, 1) * m, tz = loc(T3, 2) * m, x = loc(C3, 0), y = loc(C3, 1), z = loc(C3, 2);
      // stand off at right angles, a little towards the tip, mostly away from the middle of the arch
      const ox = x * 0.12, oy = (y - 8) * 0.07; let ax = cos(h.a) + ox, ay = sin(h.a * 1.7) * 0.6 + oy, az = sin(h.a); const d = ax * tx + ay * ty + az * tz; ax -= tx * d; ay -= ty * d; az -= tz * d; m = 1 / (hypot(ax, ay, az) || 1); N3[0] = ax * m; N3[1] = ay * m; N3[2] = az * m; const sd = y > 9 ? 1 : -1, b = 0.55 * sd * (tx < 0 ? -1 : 1) * (x < 0 ? 1 : -1), R = mix(l.rad[j], l.rad[j + 1], e), L = (0.9 + 2.5 * h.l) * (h.s < 7 ? 1 : 0.7) * born * (1 + 0.25 * w); ax = N3[0] + tx * b; ay = N3[1] + ty * b; az = N3[2] + tz * b; m = 1 / hypot(ax, ay, az); ax *= m; ay *= m; az *= m; const o = R * 0.75 + L * 0.42;
      Q.shard(st, i, 1, dt, x + N3[0] * R * 0.6 + ax * (o - R * 0.6), y + N3[1] * R * 0.6 + ay * (o - R * 0.6), z + N3[2] * R * 0.6 + az * (o - R * 0.6), ax, ay, az, tx, ty, tz, L, 0.2 + 0.17 * L, 0.15 + 0.1 * L, 0.12 + 0.6 * w, dis, 22); }
  }
  // Smoke that clings to the arch and pours down inside it, fog at its feet, rags of moss that hang from the crown.
  air(Q, st, it, s, dt, live, near, D) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, W = T3, C = near > 0.35 ? 16 : 8, lamp = (X, Y, Z, k) => { const lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz; return k / (d2 * 0.2 + 1) / Math.sqrt(d2 + 0.01); };
    for (let i = 0; i < C; i++) { const A = rn[i * 4], b = rn[i * 4 + 1], inn = i % 4 === 0, u = inn ? 0 : (i * 0.618 + t * 0.006) % 1, f = (i / C + t * 0.03) % 1; if (inn) { W[0] = (A - 0.5) * 3; W[1] = mix(this.H * 0.72, 1, f); W[2] = (b - 0.5) * 2 - 1; } else { this.spine(mix(0.06, 0.94, u), W); W[2] += (b - 0.5) * 3 - 0.8; } this.at(Q, W[0], W[1], W[2], N3); const X = O[0] + N3[0], Y = O[1] + N3[1], Z = O[2] + N3[2], g = lamp(X, Y, Z, 0.35 + st.flash * 3); fx.cloud(X, Y, Z, 1.7 + 1.1 * A, 0.32 + 0.35 * D, A * 9 + i, (inn ? 0.3 : 0.5) * live * (inn ? sat(f * 6) * sat((1 - f) * 4) : 1), st.warm, (st.sx - X) * g, (st.sy - Y) * g, (st.sz - Z) * g, t * 0.12 * (A - 0.5) + i); }
    for (let i = 0; i < 11; i++) { const A = rn[i * 4 + 2], u = (i / 11 + t * 0.045 * (0.7 + A * 0.6)) % 1, an = i * 2.4 + A, r = 3 + 9 * u; this.at(Q, sin(an) * r, 0.7, cos(an) * r, N3); fx.cloud(O[0] + N3[0], O[1] + N3[1], O[2] + N3[2], 1.8 + 2.4 * u, 0.3 + 0.5 * u + 0.2 * D, A * 7 + i, 0.5 * live * sat(u * 6) * sat((1 - u) * 3), st.warm, 0, 0, 0, i + t * 0.05); }
    for (let i = 0; i < st.ropes.length; i++) { const l = this.braid[i % 5], j = 3 + (i * 5) % (M - 6), rp = st.ropes[i], k = j * 3; Q.tow(rp, 13, it.pos[0] + l.q[k], it.pos[1] + l.q[k + 1], it.pos[2] + l.q[k + 2], 0.28 + 0.34 * rn[i], dt, -2.6, t); Q.cloth(st, rp, 13, 0.75, rn[i + 8] + i, 0.95 * live * (1 - ss(0.1, 0.5, D)), 0.1, st.burn * 0.4 + (st.cool ? 0 : D), u => (0.25 + sin(PI * pow(u, 0.6))) * (1 - 0.6 * u), 0.35); }
    st.emit += dt * 6 * (0.3 + 0.7 * near) * live; while (st.emit > 1) { st.emit--; const i = (random() * THORN | 0) * 3, e = () => (random() - 0.5) * 2, x = it.pos[0] + st.tips[i], y = it.pos[1] + st.tips[i + 1], z = it.pos[2] + st.tips[i + 2]; fx.puff(x, y, z, e(), e(), e(), 0.6, 2.6 + random(), 2.6, 0.2 * live); fx.ember(x, y, z, e(), e(), e(), 0.04 + 0.05 * random(), 2 + 2 * random(), random() < 0.3 ? 1 : 3); }
    fx.patch(O[0], O[1], O[2], 14, rn[1] * 9, 0, rn[2] * 9, 0.6 * live, st.up, 0); if (st.burn > 0.3 && random() < 0.5) { const q = (random() * THORN | 0) * 3, e = () => (random() - 0.5) * 9; fx.ember(it.pos[0] + st.tips[q], it.pos[1] + st.tips[q + 1], it.pos[2] + st.tips[q + 2], e(), e(), e(), 0.05 + 0.06 * random(), 0.7 + random(), 0); }
  }
}
