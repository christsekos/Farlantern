// The warden of the dune worlds: one great leaning pane of black glass that the sand opens for, broken across the middle and held together by the dark,
// with the cold spark between the plates that broke off. It has no feet. It ploughs through the ground, turns in it like a screw, and heaps the sand up round itself.
// First its look, then its rules; index.js says how both are asked for. dune-fin.js holds the glass, dune-sand.js the heap of sand.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground where it stands.
import { COMMON } from './common.js';
import { Pose, SHAPES, SLAM, LOW, shape, blend, PIECES, STUMPS, MAST, Fins } from './dune-fin.js';
import { Sand } from './dune-sand.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const SPIN = 0, LX = 1, LZ = 2, SINK = 3, OPEN = 4, FALL = 5, FLAT = 6, N = 7; // what the springs carry: its turn, how it leans, how deep it stands, how far the plates part, how far it has fallen on the ring, and how flat it lies
const GRAIN = 240, HALO = 26, FOOT = 46; // grains of sand in the air; splinters that hang round the spark, and those round its foot
const lift = (B, x, y, z) => [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z];

class Dune {
  constructor(st) {
    this.r = rng(hash(st.seed * 13 + 5, 91)); this.p = new Float64Array(N); this.v = new Float64Array(N); this.fresh = true; this.pose = new Pose(); this.shape = shape(); this.m = { spin: 0, leanX: 0, leanZ: 0, sink: 0, open: 0, swell: 0.3, t: 0, rise: 0, bank: 0 }; this.hold = this.drive = this.kick = this.way = 0; this.mv = ''; this.ring = 0; this.wake = 0; this.spill = 0;
    this.u = { uBR: [0, 0, 0], uBU: [0, 0, 0], uBB: [0, 0, 0], uO: [0, 0, 0], uWear: new Float32Array(PIECES * 4), uEye: [0, 0, 0], uSeeE: [0, 0, 1, 0], uCool: 0, uRing: 0, uDark: 0, uFine: 1, uUpW: [0, 1, 0], uSandC: [0.7, 0.4, 0.13] };
    this.rnd = Array.from({ length: PIECES }, () => [this.r(), this.r(), this.r()]); this.grain = { p: new Float64Array(GRAIN * 3), v: new Float32Array(GRAIN * 3), a: new Float32Array(GRAIN * 3), i: 0 };
  }
  out(x, y, z) { return lift(this.B, x, y, z); }
  // Springs: every pose flows into the next one. om: how eagerly, one number for each.
  flow(to, om, dt) { const { p, v } = this; if (this.fresh) { this.fresh = false; p.set(to); return; } for (let n = 0; n < 2; n++) { const h = dt / 2; for (let i = 0; i < N; i++) { const w = om[i]; v[i] = (v[i] + w * w * h * (to[i] - p[i])) / (1 + 2 * 0.8 * w * h + w * w * h * h); p[i] += v[i] * h; } } }
  // What an attack does to the body: hold brings it into the pose and lets go slowly, drive says how far the blow has come down, way how far a sweep has gone round (1 when it passes the front).
  act(it, dt) { const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; } this.hold = max(this.hold, ss(0, 0.6, w)); this.drive = 0; this.way = ss(0.74, 1, w); } else if (k > 0) { this.hold = 1; this.drive = ss(0, 0.3, k); this.way = 1 + ss(0, 0.7, k); } else this.hold = max(0, this.hold - dt * 0.8); this.kick = k > 0 ? 1 : this.kick * exp(-2.4 * dt); }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, O = Q.O, B = Q.B, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 1, (this.born = this.born === undefined && it.state !== 'rise' ? 1 : min(1, (this.born || 0) + dt / 1.9))), live = (1 - ss(0.4, 1, D)) * ss(0, 1.2, st.age); /* it screws itself up out of the sand when it comes */ this.B = B; this.lite = !!(fx.R.q && fx.R.q.fauna < 1); st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); this.act(it, dt);
    const h = this.hold, d = this.drive, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), v = st.v, vx = v[0] * B[0] + v[1] * B[1] + v[2] * B[2], vz = -(v[0] * B[6] + v[1] * B[7] + v[2] * B[8]);

    // ---- the pose: it carves from side to side as it goes, and the plates stir against each other
    const carve = sin(st.dist * 0.42) * sat(st.sp), to = [0.16 * sin(t * 0.21) + 0.2 * carve, 0.05 * sin(t * 0.37) - vx * 0.05 + 0.07 * carve, 0.04 * sin(t * 0.31 + 2) - vz * 0.05, 0.35 + 0.3 * sin(t * 0.5) + 0.3 * abs(carve), 0.12 * sin(t * 0.4), 0, 0], om = [1.7, 2.6, 2.6, 2.2, 2.5, 4, 4], set = (i, x, k) => { to[i] = mix(to[i], x, k); };
    to[SINK] += 32 * (1 - born); to[SPIN] += 2.6 * (1 - born);
    if (slam > 0) { set(SPIN, 0, slam); set(LX, 0, slam); set(LZ, 0.42 * (1 - d), slam); set(OPEN, mix(0.5, 0, d), slam); set(FALL, d, slam); set(SINK, 0, slam); om[SPIN] = 4; if (d > 0) om[LZ] = om[FALL] = om[SINK] = om[OPEN] = 14; }
    if (low > 0) { const y = this.way; set(SPIN, -1.5 * (1 - min(1, y)) + 1.7 * max(0, y - 1), low); set(LX, 0, low); set(LZ, 0, low); om[LX] = om[LZ] = 6; set(FLAT, 1, low); set(SINK, 0, low); om[SPIN] = y > 0.02 && y < 1.98 ? 18 : 4; om[FLAT] = y > 0.02 ? 16 : 7; }
    if (rain > 0) { to[SINK] += (d > 0 ? -1.5 : 2.6) * rain; to[LX] += 0.02 * sin(t * 41) * rain * (1 - d); to[OPEN] += (d > 0 ? 1.3 : -0.7) * rain; om[OPEN] = d > 0 ? 12 : 4; om[SINK] = d > 0 ? 9 : 3; }
    this.flow(to, om, dt); const p = this.p, m = this.m, S = this.shape; m.spin = p[SPIN]; m.leanX = p[LX]; m.leanZ = p[LZ]; m.sink = p[SINK]; m.open = p[OPEN] + 1.5 * D; m.t = t; const fall = sat(p[FALL]), flat = sat(p[FLAT]); m.swell = (0.4 + 0.5 * w) * (1 - 0.85 * max(fall, flat));
    // lying down it follows the slope of the land; before a sweep the blade is held up
    const G = Sand.of(fx); G.begin(it.pos, st.up); { const k = max(fall, flat), x = sin(m.spin), z = -cos(m.spin), g = r => G.under(x * r, z * r, B) / r; m.rise = k > 0.01 ? k * max(g(4.5), g(8), g(12.5)) + 0.55 * flat * low * (1 - ss(0, 0.6, this.way)) : 0; m.bank = k > 0.01 ? k * (G.under(x * 8 - z * 3, z * 8 + x * 3, B) - G.under(x * 8 + z * 3, z * 8 - x * 3, B)) / 6 : 0; }
    { const n = SHAPES.length - 1, g = clamp(st.sg, 0, n), i = min(n, g | 0); blend(S, SHAPES[i], SHAPES[min(n, i + 1)], ss(0, 1, g - i)); if (fall > 1e-3) blend(S, S, SLAM, fall); if (flat > 1e-3) blend(S, S, LOW, flat); } const P = this.pose.set(S, m), E = P.eye;

    // ---- the glass
    const u = this.u, glow = 0.16 + 0.2 * fx.night + 0.04 * sin(t * 1.1) + 0.55 * w + 0.3 * this.kick; this.ring *= exp(-1.3 * dt); { const e = this.out(E[0], E[1], E[2]); for (let c = 0; c < 3; c++) { u.uBR[c] = B[c]; u.uBU[c] = B[3 + c]; u.uBB[c] = -B[6 + c]; u.uO[c] = O[c]; u.uUpW[c] = B[3 + c]; u.uEye[c] = O[c] + e[c]; } }
    for (let n = 0; n < PIECES; n++) { const [a, b, c] = this.rnd[n], j = n * 4; u.uWear[j] = sat(D * 1.75 - a * 0.6); u.uWear[j + 1] = glow * (0.75 + 0.5 * b); u.uWear[j + 2] = st.burn * (0.5 + 0.5 * c); u.uWear[j + 3] = P.long[n]; }
    u.uCool = st.cool || D <= 0 ? 1 : 0; u.uRing = this.ring; u.uDark = fx.night; u.uFine = this.lite ? 0 : 1; const sand = fx.body?.pal?.sand; if (Array.isArray(sand)) u.uSandC = sand; this.see(Q, it, fx); Fins.of(fx).add({ u, nodes: P.nodes });

    this.heap(Q, st, it, fx, vx, vz, born * (1 - ss(0.3, 1, D)), dt);
    const big = 1 + 0.3 * this.ring; Q.spark(st, it, 1, E[0], E[1], -E[2], mix(3.6, 5, st.sg / 2) * big, sat(w * 0.8 + 0.6 * this.ring), D, mix(19, 28, fx.night));
    if (this.mv === 'slam' && d > 0.85 && !this.hit) { this.hit = 1; this.ring = 1; this.burst(Q, it, 0, -6.5, 110, 9); }
    this.slivers(Q, st, dt, D, born, w, rain, E); this.air(Q, st, it, dt, live, D, w, E); this.dust(fx, st, it, dt, live, E);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.u.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }

  // The sand round its foot: heaped against the glass on both sides, higher where it pushes.
  heap(Q, st, it, fx, vx, vz, k, dt) {
    const G = Sand.of(fx), F = this.pose.foot, n = F.length, B = this.B, ax = (x, z, e) => { const w = lift(B, x, 0, z); return w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; }, X = G.X, Z = G.Z, rx = ax(1, 0, G.ex), rz = ax(1, 0, G.ez), bx = ax(0, 1, G.ex), bz = ax(0, 1, G.ez); this.wake += (sat(hypot(vx, vz) / 2) - this.wake) * (1 - exp(-2 * dt)); const SIDE = 17, CAP = 6, M = this.lite ? 5 : 7, n1 = 2 * (SIDE + CAP), go = hypot(vx, vz) || 1;
    if (k > 0.02) G.lay(n1, M, true, (i, j, o) => {
      let c, a = 0, sd = 1; if (i < SIDE) c = i / (SIDE - 1); else if (i < SIDE + CAP) { c = 1; a = (i - SIDE + 1) / (CAP + 1) * PI; } else if (i < 2 * SIDE + CAP) { c = 1 - (i - SIDE - CAP) / (SIDE - 1); sd = -1; } else { c = 0; a = PI + (i - 2 * SIDE - CAP + 1) / (CAP + 1) * PI; }
      const q = c * (n - 1), e = min(n - 2, q | 0), f = q - e, A = F[e], C = F[e + 1], x = mix(A[0], C[0], f), z = mix(A[1], C[1], f); let tx = C[0] - A[0], tz = C[1] - A[1]; const l = hypot(tx, tz) || 1; tx /= l; tz /= l; let nx = tz * sd, nz = -tx * sd; if (a > 0) { const b = a > PI ? a - PI : a, g = a > PI ? -1 : 1, ca = cos(b), sa = sin(b); nx = g * (tz * ca + tx * sa); nz = g * (-tx * ca + tz * sa); }
      const push = max(0, (nx * vx + nz * vz) / go) * this.wake, lee = max(0, -(nx * vx + nz * vz) / go) * this.wake, r = j / (M - 1), wide = 3.6 + 0.9 * push + 2 * lee, R = wide * pow(r, 1.1), end = 0.72 + 0.28 * pow(sin(PI * clamp(c, 0.06, 0.94)), 0.5), px = x + nx * R, pz = z + nz * R, gx = X + rx * px + bx * pz, gz = Z + rz * px + bz * pz, ro = Sand.rough(gx, gz), H = (0.95 + 0.7 * push - 0.3 * lee + 0.22 * ro) * k * end; o[0] = gx; o[1] = gz; o[2] = H * pow(1 - r * r, 2) + (0.08 + 0.1 * push) * ro * sin(PI * r) + 0.04 - 0.05 * r; o[3] = r;
    });
    // it throws sand up where it cuts through the ground
    this.spill += dt * (1.5 + 26 * this.wake) * k * (1 - 0.6 * st.lod); while (this.spill > 1) { this.spill--; const c = random() * (n - 1), e = min(n - 2, c | 0), x = mix(F[e][0], F[e + 1][0], c - e), z = mix(F[e][1], F[e + 1][1], c - e), a = random() * TAU, g = 0.4 + 2.2 * this.wake; this.throw(it, x, 0.5, z, cos(a) * g + vx * 0.9, 0.6 + 2.4 * this.wake * random(), sin(a) * g + vz * 0.9, 0.05 + 0.06 * random(), 0.7 + 0.5 * random()); }
  }
  // A grain of sand, or a handful: place and speed as seen from the warden.
  throw(it, x, y, z, vx, vy, vz, size, life) { const G = this.grain, i = (G.i = (G.i + 1) % GRAIN) * 3, p = this.out(x, y, z), v = this.out(vx, vy, vz); for (let c = 0; c < 3; c++) { G.p[i + c] = it.pos[c] + p[c]; G.v[i + c] = v[c]; } G.a[i] = 0; G.a[i + 1] = life; G.a[i + 2] = size; }
  burst(Q, it, x, z, n, v) { for (let i = 0; i < n; i++) { const a = random() * TAU, c = cos(a), e = sin(a), k = v * (0.4 + random()), p = this.out(x + c * 1.5, 0.4, z + e * 1.5), g = this.out(c * k, 1 + 2 * random(), e * k); this.throw(it, x + c * 2, 0.4, z + e * 2, c * k, 3 + 6 * random(), e * k, 0.12 + 0.14 * random(), 1 + 0.6 * random()); if (i % 9 === 1) Q.fx.puff(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1], g[2], 0.9, 3.4, 1.7, 0.6); else if (i % 4 === 0) Q.fx.ember(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1] + this.B[4] * 4, g[2], 0.05 + 0.05 * random(), 1 + random(), i % 4 ? 1 : 3); } }
  // Sand that runs off the glass and falls. Each grain is drawn as a short streak in the colour of the land.
  dust(fx, st, it, dt, live, E) {
    const G = this.grain, B = this.B, c = fx.c, b = fx.spark, S = this.u.uSandC, g = (S[0] + S[1] + S[2]) / 3, k = mix(0.2, 0.05, fx.night), C = S.map(x => mix(x, g, 0.55) * k); if (random() < dt * 48 * live * (1 - st.lod)) { const n = random() * 5 | 0, q = this.pose.point(MAST + n, 0.06 + 0.5 * random() * random(), n & 1 ? 0.7 : -0.8, 0); this.throw(it, q[0], q[1], q[2], (random() - 0.5) * 0.35, -0.6, (random() - 0.5) * 0.35, 0.016 + 0.03 * random() * random(), 1.5 + 0.7 * random()); }
    for (let i = 0; i < GRAIN * 3; i += 3) { if (!(G.a[i + 1] > 0)) continue; const a = (G.a[i] += dt); if (a > G.a[i + 1]) { G.a[i + 1] = 0; continue; } const e = exp(-0.5 * dt); for (let n = 0; n < 3; n++) { G.v[i + n] = G.v[i + n] * e - B[3 + n] * 8 * dt; G.p[i + n] += G.v[i + n] * dt; } if (b.n >= b.cap - 40) continue; const D = b.d, o = b.n++ * 12, f = min(1, a * 9) * min(1, (G.a[i + 1] - a) * 2.5); for (let n = 0; n < 3; n++) { D[o + n] = G.p[i + n] - c[n]; D[o + 4 + n] = G.v[i + n]; D[o + 8 + n] = C[n]; } D[o + 3] = G.a[i + 2] * (1 + a * 0.7); D[o + 7] = 0; D[o + 11] = 0.6 * f; }
  }
  // Splinters hang round the spark, all pointing at it, as if the glass had burst there and stopped. Others stick in the sand round its foot, the rest are blown off the edges of the plates.
  slivers(Q, st, dt, D, born, w, rain, E) {
    const { rn, t } = st, P = this.pose, G = Sand.of(Q.fx), F = P.foot, put = (i, p, d, n, L, W, T, cold, om) => Q.shard(st, i, 1, dt, p[0], p[1], -p[2], d[0], d[1], -d[2], n[0], n[1], -n[2], L, W, T, cold, sat(D * 1.75 - rn[i * 4] * 0.75), om);
    for (let i = 0; i < HALO; i++) { const n = i * 4, y = 1 - 2 * (i + 0.5) / HALO, a = i * 2.4 + 0.12 * sin(t * 0.3 + i), c = sqrt(1 - y * y), e = [cos(a) * c, y, sin(a) * c], r = (1.5 + 2.1 * rn[n]) * (1 - 0.3 * w + 0.5 * this.kick) + 0.12 * sin(t * 0.9 + i * 2), L = (0.35 + 1.5 * rn[n + 1] * rn[n + 1]) * born; put(i, [E[0] + e[0] * r, E[1] + e[1] * r, E[2] + e[2] * r], e, [-sin(a), 0.2, cos(a)], L, 0.12 + 0.17 * L, 0.06 + 0.04 * L, 0.35 + 0.5 * w, 20); }
    for (let i = HALO; i < FOOT; i++) { const n = i * 4, c = rn[n] * (F.length - 1), e = min(F.length - 2, c | 0), f = c - e, sd = i & 1 ? 1 : -1, tx = F[e + 1][0] - F[e][0], tz = F[e + 1][1] - F[e][1], l = hypot(tx, tz) || 1, o = 0.5 + 3 * rn[n + 1] * rn[n + 1], L = (0.45 + 1.5 * pow(rn[n + 2], 3)) * born, x = mix(F[e][0], F[e + 1][0], f) + tz / l * sd * o, z = mix(F[e][1], F[e + 1][1], f) - tx / l * sd * o, q = [tz / l * sd * 0.5 - tx / l * 0.5, 1, -tx / l * sd * 0.5 - tz / l * 0.5], y = G.under(x, z, this.B); put(i, [x + q[0] * L * 0.2, y + L * 0.2 - 0.1 + 0.4 * exp(-o), z + q[2] * L * 0.2], q, [tz, 0, -tx], L, 0.3 + 0.2 * L, 0.16 + 0.05 * L, 0.08 + 0.4 * w, 5); }
    for (let i = FOOT; i < st.N; i++) { const n = i * 4, u = (rn[n] + t * (0.05 + 0.04 * rn[n + 1])) % 1, q = P.point(MAST + i % (PIECES - MAST), i & 1 ? 0.02 : 0.96, 1.8 * rn[n + 2] - 0.9, -1), dr = pow(u, 1.4), fly = rain * (6 * w + 34 * this.kick), z = t * (rn[n] - 0.5) * 1.4 + i, p = [q[0] + 9 * dr + (rn[n + 1] - 0.5) * 3 * u, q[1] + 3.5 * dr + 1.5 * sin(u * 5 + i) * u + fly * (0.5 + rn[n + 3]), q[2] + (rn[n + 3] - 0.5) * 5 * u]; put(i, p, [sin(z), 0.5, cos(z)], [cos(z), 0.2, -sin(z)], (0.3 + 0.9 * rn[n + 3] * rn[n + 3]) * ss(0, 0.1, u) * (1 - ss(0.75, 1, u)) * born, 0.26, 0.12, 0.25 + 0.5 * w, 6); }
  }
  // Smoke lies in the hollow of the pane, pours down it and out over the sand. More of it is blown off the broken edges like spray.
  air(Q, st, it, dt, live, D, w, E) {
    const fx = Q.fx, O = Q.O, P = this.pose, { t, rn } = st, C = this.lite ? 7 : 13, near = 1 - st.lod, cloud = (p, size, age, seed, dens, k, rot, v = [0, 0, 0]) => { const X = O[0] + p[0], Y = O[1] + p[1], Z = O[2] + p[2], lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = k / (d2 * 0.16 + 1) / sqrt(d2 + 0.01); fx.cloud(X, Y, Z, size, age, seed, dens, st.warm, lx * g, ly * g, lz * g, rot, v[0], v[1], v[2]); };
    for (let i = 0; i < C; i++) { const A = rn[i * 4], b = rn[i * 4 + 1], u = (i * 0.618 + t * (0.045 + 0.03 * A)) % 1, f = sat(u / 0.4), q = P.point(i % 4, mix(0.8, 0.3, f), b * 1.6 - 0.8, 1), r = u > 0.4 ? 13 * pow(u - 0.4, 1.1) : 0, a = P.at(0.12), n = hypot(a[9], a[11]) || 1, y = max(0.6 + 1.2 * r * 0.12, q[1]); cloud(this.out(q[0] + a[9] / n * (1.1 + r), y, q[2] + a[11] / n * (1.1 + r)), mix(1.1, 3, u) * (0.8 + 0.5 * b), 0.2 + 0.45 * u + 0.3 * D, A * 9 + i, 0.6 * live * sat(u * 6) * sat((1 - u) * 3), 0.3 + st.flash * 3, i + t * 0.1 * (A - 0.5), this.out(0, u < 0.4 ? -2 * f : 0, 0)); }
    for (let i = 0; i < (this.lite ? 3 : 8); i++) { const l = MAST + i % (PIECES - MAST), u = (rn[i * 4 + 5] + t * 0.13) % 1, q = P.point(l, i & 1 ? 0.95 : 0.03, 0, 0), V = this.out(4.5, 0.6, 1.4); cloud(this.out(q[0] + 7.5 * u, q[1] + 1.6 * u * sin(i * 2 + t * 0.4), q[2] + 2.4 * u), 0.5 + 2.1 * u, 0.3 + 0.5 * u + 0.3 * D, rn[i * 4 + 6] * 9 + i, 0.55 * live * sat(u * 7) * sat((1 - u) * 2), 0.3, i + t * 0.1, V); }
    st.emit += dt * 5 * (0.3 + 0.7 * near) * live; while (st.emit > 1) { st.emit--; const q = P.point(STUMPS + (random() * 6 | 0), 0.9 * random(), random() * 2 - 1, -1), g = this.out(q[0], q[1], q[2]), k = this.out(2 + 2 * random(), 0.5 * random(), (random() - 0.5) * 2); fx.puff(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], k[0], k[1], k[2], 0.5, 2.4 + random(), 2.6, 0.24 * live); if (random() < 0.5) fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], k[0], k[1], k[2], 0.03 + 0.04 * random(), 2 + 2 * random(), random() < 0.3 ? 1 : 3); }
    fx.patch(O[0], O[1], O[2], 12, rn[1] * 9, 0, rn[2] * 9, 0.42 * live, st.up, 0); if ((st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60) { const q = P.point(random() * PIECES | 0, 0.3 + 0.65 * random(), random() * 2 - 1, 0), g = this.out(q[0], q[1], q[2]), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
export const dune = {
  ...COMMON, Look: Dune,
  // nobody walks through the glass or up the heap of sand
  skirt: () => 6.2,
  eye: () => ({ r: 6, h: 22, aim: 7, top: 17, mark: 25 }),
  tick(A, e) { e.you = A.me; }
};
