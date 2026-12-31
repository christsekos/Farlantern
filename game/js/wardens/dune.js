// The warden of the dune worlds: one great leaning pane of black glass that the sand opens for, broken across the middle and held together by the dark,
// with the cold spark between the plates that broke off. It has no feet. It ploughs through the ground, turns in it like a screw, and heaps the sand up round itself.
// First its look, then its rules; index.js says how both are asked for. dune-fin.js holds the glass, dune-sand.js the heap of sand.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground where it stands.
import { COMMON, tang, level } from './common.js';
import { Pose, SHAPES, SLAM, LOW, shape, blend, PIECES, STUMPS, MAST, Fins } from './dune-fin.js';
import { Sand } from './dune-sand.js';
import { rng, hash, clamp, sat, mix, ss, TAU, sub, mul, mad, dot, cross, len, dist, mix3, damp, rotAxis } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const SPIN = 0, LX = 1, LZ = 2, SINK = 3, OPEN = 4, FALL = 5, FLAT = 6, N = 7; // what the springs carry: its turn, how it leans, how deep it stands, how far the plates part, how far it has fallen on the ring, and how flat it lies
const DEEP = 36; // how far below the sand it goes, in metres, when it is all the way under
const LEE = PI / 6; // the side to which its plates reach out, as an angle from its right towards its back
const GRAIN = 320, HALO = 26, FOOT = 46; // grains of sand in the air; splinters that hang round the spark, and those round its foot
const lift = (B, x, y, z) => [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z];

// The other way round: a direction of the world as seen from the warden.
const lift2 = (B, x, y, z) => [x * B[0] + y * B[1] + z * B[2], x * B[3] + y * B[4] + z * B[5], -(x * B[6] + y * B[7] + z * B[8])];

class Dune {
  constructor(st) {
    this.r = rng(hash(st.seed * 13 + 5, 91)); this.p = new Float64Array(N); this.v = new Float64Array(N); this.fresh = true; this.pose = new Pose(); this.shape = shape(); this.m = { spin: 0, leanX: 0, leanZ: 0, sink: 0, open: 0, swell: 0.3, t: 0, rise: 0, bank: 0 }; this.hold = this.drive = this.kick = this.way = 0; this.mv = ''; this.ring = 0; this.wake = 0; this.spill = 0; this.trail = []; this.scars = []; this.was = 0; this.head = 0;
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
    const h = this.hold, d = this.drive, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), v = st.v, vx = v[0] * B[0] + v[1] * B[1] + v[2] * B[2], vz = -(v[0] * B[6] + v[1] * B[7] + v[2] * B[8]), deep = it.deep || 0, out = 1 - sat(deep * 3); // deep: how far it has gone under, 0..1. What moves under the sand does not lean

    // ---- the pose: it carves from side to side as it goes, and the plates stir against each other
    const carve = sin(st.dist * 0.42) * sat(st.sp) * out, to = [0.16 * sin(t * 0.21) + 0.2 * carve, 0.05 * sin(t * 0.37) - vx * 0.05 * out + 0.07 * carve, 0.04 * sin(t * 0.31 + 2) - vz * 0.05 * out, 0.35 + 0.3 * sin(t * 0.5) + 0.3 * abs(carve), 0.12 * sin(t * 0.4), 0, 0], om = [1.7, 2.6, 2.6, 2.2, 2.5, 4, 4], set = (i, x, k) => { to[i] = mix(to[i], x, k); };
    if (it.lamp) { // its long side keeps away from the lantern: it turns in the sand until there is room
      const L = lift2(B, it.lamp[0] - it.pos[0], it.lamp[1] - it.pos[1], it.lamp[2] - it.pos[2]), far = hypot(L[0], L[2]), a = LEE + to[SPIN] - Math.atan2(L[2], L[0]), g = Math.atan2(sin(a), cos(a)); if (!this.shy || abs(g) > 0.35) this.shy = g < 0 ? -1 : 1; to[SPIN] += this.shy * max(0, 1.35 - g * this.shy) * ss(30, 22, far); }
    to[SINK] += 32 * (1 - born); to[SPIN] += 2.6 * (1 - born);
    if (slam > 0) { set(SPIN, 0, slam); set(LX, 0, slam); set(LZ, 0.42 * (1 - d), slam); set(OPEN, mix(0.5, 0, d), slam); set(FALL, d, slam); set(SINK, 0, slam); om[SPIN] = 4; if (d > 0) om[LZ] = om[FALL] = om[SINK] = om[OPEN] = 14; }
    if (low > 0) { const y = this.way; set(SPIN, -1.5 * (1 - min(1, y)) + 1.7 * max(0, y - 1), low); set(LX, 0, low); set(LZ, 0, low); om[LX] = om[LZ] = 6; set(FLAT, 1, low); set(SINK, 0, low); om[SPIN] = y > 0.02 && y < 1.98 ? 18 : 4; om[FLAT] = y > 0.02 ? 16 : 7; }
    if (rain > 0) { to[SINK] += (d > 0 ? -1.5 : 2.6) * rain; to[LX] += 0.02 * sin(t * 41) * rain * (1 - d); to[OPEN] += (d > 0 ? 1.3 : -0.7) * rain; om[OPEN] = d > 0 ? 12 : 4; om[SINK] = d > 0 ? 9 : 3; }
    if (deep > 0.01) { to[OPEN] = it.dive && !it.dive.up ? -0.5 : 0.9; om[OPEN] = 7; } if (deep > 0.9) { this.p[LX] = this.p[LZ] = this.v[LX] = this.v[LZ] = 0; }
    this.flow(to, om, dt); const p = this.p, m = this.m, S = this.shape; m.spin = p[SPIN] + 2.6 * deep * deep; m.leanX = p[LX]; m.leanZ = p[LZ]; m.sink = p[SINK] + DEEP * pow(deep, 1.5); m.open = p[OPEN] + 1.5 * D; m.t = t; const fall = sat(p[FALL]), flat = sat(p[FLAT]); m.swell = (0.4 + 0.5 * w) * (1 - 0.85 * max(fall, flat));
    // lying down it follows the slope of the land; before a sweep the blade is held up
    const G = Sand.of(fx); G.begin(it.pos, st.up); { const k = max(fall, flat), x = sin(m.spin), z = -cos(m.spin), g = r => G.under(x * r, z * r, B) / r; m.rise = k > 0.01 ? k * max(g(4.5), g(8), g(12.5)) + 0.55 * flat * low * (1 - ss(0, 0.6, this.way)) : 0; m.bank = k > 0.01 ? k * (G.under(x * 8 - z * 3, z * 8 + x * 3, B) - G.under(x * 8 + z * 3, z * 8 - x * 3, B)) / 6 : 0; }
    { const n = SHAPES.length - 1, g = clamp(st.sg, 0, n), i = min(n, g | 0); blend(S, SHAPES[i], SHAPES[min(n, i + 1)], ss(0, 1, g - i)); if (deep > 1e-3) blend(S, S, SHAPES[0], ss(0, 0.7, deep)); /* it closes before it goes under, and opens when it is out again */ if (fall > 1e-3) blend(S, S, SLAM, fall); if (flat > 1e-3) blend(S, S, LOW, flat); } const P = this.pose.set(S, m), E = P.eye;

    // ---- the glass
    const u = this.u, glow = 0.16 + 0.2 * fx.night + 0.04 * sin(t * 1.1) + 0.55 * w + 0.3 * this.kick; this.ring *= exp(-1.3 * dt); { const e = this.out(E[0], E[1], E[2]); for (let c = 0; c < 3; c++) { u.uBR[c] = B[c]; u.uBU[c] = B[3 + c]; u.uBB[c] = -B[6 + c]; u.uO[c] = O[c]; u.uUpW[c] = B[3 + c]; u.uEye[c] = O[c] + e[c]; } }
    for (let n = 0; n < PIECES; n++) { const [a, b, c] = this.rnd[n], j = n * 4; u.uWear[j] = sat(D * 1.75 - a * 0.6); u.uWear[j + 1] = glow * (0.75 + 0.5 * b); u.uWear[j + 2] = st.burn * (0.5 + 0.5 * c); u.uWear[j + 3] = P.long[n]; }
    u.uCool = st.cool || D <= 0 ? 1 : 0; u.uRing = this.ring; u.uDark = fx.night; u.uFine = this.lite ? 0 : 1; const sand = fx.body?.pal?.sand; if (Array.isArray(sand)) u.uSandC = sand; this.see(Q, it, fx); Fins.of(fx).add({ u, nodes: P.nodes });

    this.heap(Q, st, it, fx, vx * out, vz * out, born * (1 - ss(0.3, 1, D)) * (1 - ss(0.5, 0.9, deep)), dt); this.below(Q, st, it, deep, dt);
    const big = 1 + 0.3 * this.ring; Q.spark(st, it, 1, E[0], E[1], -E[2], mix(3.6, 5, st.sg / 2) * big, sat(w * 0.8 + 0.6 * this.ring), D, mix(19, 28, fx.night) * (1 - ss(0.4, 0.8, deep)));
    if (this.mv === 'slam' && d > 0.85 && !this.hit) { this.hit = 1; this.ring = 1; this.burst(Q, it, 0, -6.5, 110, 9); }
    this.slivers(Q, st, dt, D, born * (1 - ss(0.7, 0.95, deep)), w, rain, E); this.air(Q, st, it, dt, live * (1 - ss(0.3, 0.8, deep)), D, w, E); this.dust(fx, st, it, dt, live * (1 - ss(0.3, 0.8, deep)), E);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.u.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }

  // The sand round its foot: heaped against the glass on both sides, higher where it pushes.
  heap(Q, st, it, fx, vx, vz, k, dt) {
    const G = Sand.of(fx), F = this.pose.foot, n = F.length, B = this.B, ax = (x, z, e) => { const w = lift(B, x, 0, z); return w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; }, X = G.X, Z = G.Z, rx = ax(1, 0, G.ex), rz = ax(1, 0, G.ez), bx = ax(0, 1, G.ex), bz = ax(0, 1, G.ez); this.wake += (sat(hypot(vx, vz) / 2) - this.wake) * (1 - exp(-2 * dt)); const SIDE = 17, CAP = 6, M = this.lite ? 5 : 7, n1 = 2 * (SIDE + CAP), go = hypot(vx, vz) || 1;
    if (k > 0.02) G.lay(n1, M, true, (i, j, o) => {
      let c, a = 0, sd = 1; if (i < SIDE) c = i / (SIDE - 1); else if (i < SIDE + CAP) { c = 1; a = (i - SIDE + 1) / (CAP + 1) * PI; } else if (i < 2 * SIDE + CAP) { c = 1 - (i - SIDE - CAP) / (SIDE - 1); sd = -1; } else { c = 0; a = PI + (i - 2 * SIDE - CAP + 1) / (CAP + 1) * PI; }
      const q = c * (n - 1), e = min(n - 2, q | 0), f = q - e, A = F[e], C = F[e + 1], x = mix(A[0], C[0], f), z = mix(A[1], C[1], f); let tx = C[0] - A[0], tz = C[1] - A[1]; const l = hypot(tx, tz) || 1; tx /= l; tz /= l; let nx = tz * sd, nz = -tx * sd; if (a > 0) { const b = a > PI ? a - PI : a, g = a > PI ? -1 : 1, ca = cos(b), sa = sin(b); nx = g * (tz * ca + tx * sa); nz = g * (-tx * ca + tz * sa); }
      const push = max(0, (nx * vx + nz * vz) / go) * this.wake, lee = max(0, -(nx * vx + nz * vz) / go) * this.wake, r = j / (M - 1), wide = 3.6 + 0.9 * push + 2 * lee, R = wide * pow(r, 1.1), end = 0.72 + 0.28 * pow(sin(PI * clamp(c, 0.06, 0.94)), 0.5), px = x + nx * R, pz = z + nz * R, gx = X + rx * px + bx * pz, gz = Z + rz * px + bz * pz, ro = Sand.rough(gx, gz), H = (0.95 + 0.7 * push - 0.3 * lee + 0.22 * ro) * k * end; o[0] = gx; o[1] = gz; o[2] = H * pow(1 - r * r, 2) + (0.08 + 0.1 * push) * ro * sin(PI * r) + 0.05 - (0.34 + 0.12 * ro) * r * r * r; o[3] = r;
    });
    // it throws sand up where it cuts through the ground
    this.spill += dt * (1.5 + 26 * this.wake) * k * (1 - 0.6 * st.lod); while (this.spill > 1) { this.spill--; const c = random() * (n - 1), e = min(n - 2, c | 0), x = mix(F[e][0], F[e + 1][0], c - e), z = mix(F[e][1], F[e + 1][1], c - e), a = random() * TAU, g = 0.4 + 2.2 * this.wake; this.throw(it, x, 0.5, z, cos(a) * g + vx * 0.9, 0.6 + 2.4 * this.wake * random(), sin(a) * g + vz * 0.9, 0.05 + 0.06 * random(), 0.7 + 0.5 * random()); }
  }
  // While it is under the sand: a ridge that is pushed up over it and settles again behind, and the ground that swells where it is about to break out. it.deep and it.dive come from the rules.
  below(Q, st, it, deep, dt) {
    const fx = Q.fx, G = Sand.of(fx), T = this.trail, z = it.dive && it.dive.z, B = this.B, on = deep > 0.55 && it.dive && !it.dive.up; for (const p of T) p[2] += dt; while (T.length && (T.length > 46 || T[T.length - 1][2] > 3)) T.pop(); if (this.o !== G.o) { this.o = G.o; T.length = this.scars.length = 0; }
    this.head += ((on ? 1 : 0) - this.head) * (1 - exp(-(on ? 5 : 9) * dt)); if (deep > 0.6 && this.was <= 0.6) this.scars.push([G.X, G.Z, 0, 1]); if (deep < 0.8 && this.was >= 0.8) { this.scars.push([G.X, G.Z, 0, 2]); this.ring = 0.5; this.erupt(Q, it); } this.was = deep; if (on) { const a = T[0]; if (!a || hypot(a[0] - G.X, a[1] - G.Z) > 0.8) T.unshift([G.X, G.Z, 0]); }
    // the ridge: three places ahead of its head, then the way it came
    if (T.length > 2) { const H = T[0], N = T[2]; let dx = (on ? G.X : H[0]) - N[0], dz = (on ? G.Z : H[1]) - N[1]; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; const hx = on ? G.X : H[0], hz = on ? G.Z : H[1], c = z && !z.cut ? G.spot(z.p) : null, low = (x, y) => (c ? 0.15 + 0.85 * ss(z.r * 0.7, z.r * 1.25, hypot(x - c[0], y - c[1])) : 1) /* below the marked ring it goes deep */, n = T.length + 3, M = this.lite ? 7 : 9; G.lay(n, M, false, (i, j, o) => {
      const lead = 3 - i, p = lead > 0 ? null : T[i - 3], x = p ? p[0] : hx + dx * [0.2, 1.3, 2.3][lead - 1], y = p ? p[1] : hz + dz * [0.2, 1.3, 2.3][lead - 1], a = p ? T[max(0, i - 4)] : H, b = p ? T[min(T.length - 1, i - 2)] : null; let tx = p ? a[0] - b[0] : dx, tz = p ? a[1] - b[1] : dz; const m = hypot(tx, tz) || 1; tx /= m; tz /= m;
      const r = j / (M - 1) * 2 - 1, age = p ? p[2] : 0, front = p ? 1 : [0.92, 0.55, 0][lead - 1], k = front * low(x, y) * (p ? exp(-age * 0.75) * ss(3, 2.2, age) : this.head), W = (1.5 + 1.3 * (p ? 1 : front) + 0.5 * min(1, age)) * r, q = 1 - r * r, gx = x - tz * W, gz = y + tx * W, ro = Sand.rough(gx, gz); o[0] = gx; o[1] = gz; o[2] = k * (1.55 * q * q - 0.55 * exp(-r * r * 26) * min(1, age * 2) + 0.35 * ro * q) - (0.3 + 0.1 * ro) * r * r + 0.03; o[3] = abs(r);
    }); }
    // rings of sand thrown up where it went down and where it came out
    this.scars = this.scars.filter(s => (s[2] += dt) < 5); for (const s of this.scars) { const g = ss(0, 0.25, s[2]) * ss(5, 2.5, s[2]), R = 3.4 + 1.2 * s[3] * ss(0, 0.4, s[2]), W = 2.6; G.lay(30, 6, true, (i, j, o) => { const a = i / 30 * TAU, r = j / 5 * 2 - 1, R1 = R + W * r, x = s[0] + cos(a) * R1, z = s[1] + sin(a) * R1, q = 1 - r * r; o[0] = x; o[1] = z; o[2] = g * q * q * (0.35 + 0.3 * s[3]) * (1 + 0.8 * Sand.rough(x, z)) - 0.3 * r * r + 0.03; o[3] = abs(r); }); }
    if (z && !z.cut && z.t < z.T) { const k = pow(sat(z.t / z.T), 2.2), c = G.spot(z.p); G.lay(26, 7, true, (i, j, o) => { const a = i / 26 * TAU, r = j / 6, x = c[0] + cos(a) * r * z.r * 0.95, y = c[1] + sin(a) * r * z.r * 0.95, q = 1 - r * r; o[0] = x; o[1] = y; o[2] = k * (0.42 * q * (0.6 + r) + 0.4 * q * Sand.rough(x * 1.5, y * 1.5) + 0.07 * q * sin(st.t * 40 + r * 9)) + 0.05 * q - 0.26 * r * r; o[3] = r; });
      if (random() < dt * (10 + 60 * k)) { const a = random() * TAU, r = z.r * 0.8 * sqrt(random()), v = this.in(z.p, it.pos); this.throw(it, v[0] + cos(a) * r, v[1] + 1.6 * k, v[2] + sin(a) * r, cos(a) * 1.5, 2 + 4 * k * random(), sin(a) * 1.5, 0.04 + 0.05 * random(), 0.7 + 0.5 * random()); } }
    // sand sprays from its head, and a cold light goes with it
    if (this.head > 0.05) { const O = Q.O, up = [B[3], B[4], B[5]], sp = st.v, k = this.head; fx.patch(O[0] + up[0] * 0.8, O[1] + up[1] * 0.8, O[2] + up[2] * 0.8, 5.5, 0.4, 0.5, 1, (0.5 + 1.1 * fx.night) * k, up, 1); this.spray = (this.spray || 0) + dt * 70 * k; while (this.spray > 1) { this.spray--; const a = random() * TAU, s = this.in([it.pos[0] + sp[0], it.pos[1] + sp[1], it.pos[2] + sp[2]], it.pos); this.throw(it, cos(a) * 1.1, 1.1, sin(a) * 1.1, s[0] * 0.35 + cos(a) * 2.4, 2 + 3 * random(), s[2] * 0.35 + sin(a) * 2.4, 0.04 + 0.06 * random(), 0.6 + 0.5 * random()); }
      if (random() < dt * 16 * k) { const g = this.out(0, 1.2, 0), e = () => (random() - 0.5) * 3; fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e() + up[0] * 4, e() + up[1] * 4, e() + up[2] * 4, 0.05 + 0.05 * random(), 0.6 + 0.5 * random(), random() < 0.6 ? 1 : 3); } }
  }
  // A place of the world as seen from the warden.
  in(p, from) { return lift2(this.B, p[0] - from[0], p[1] - from[1], p[2] - from[2]); }
  // It breaks out: sand goes up all round it.
  erupt(Q, it) { for (let i = 0; i < 170; i++) { const a = random() * TAU, r = 2 + 4 * random(), v = 2 + 7 * random(); this.throw(it, cos(a) * r, 0.5, sin(a) * r, cos(a) * v, 6 + 12 * random() * random() + 3 * random(), sin(a) * v, 0.05 + 0.1 * random() * random(), 1.2 + 0.8 * random()); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, p = this.out(cos(a) * 3, 0.5, sin(a) * 3), g = this.out(cos(a) * 5, 3 + 3 * random(), sin(a) * 5); Q.fx.puff(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1], g[2], 1, 4, 1.6, 0.5); } for (let i = 0; i < 26; i++) { const a = random() * TAU, p = this.out(cos(a) * 3, 0.5, sin(a) * 3), g = this.out(cos(a) * 6, 8 + 8 * random(), sin(a) * 6); Q.fx.ember(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1], g[2], 0.06 + 0.06 * random(), 1 + random(), i % 3 ? 3 : 1); } }
  // A grain of sand, or a handful: place and speed as seen from the warden.
  throw(it, x, y, z, vx, vy, vz, size, life) { const G = this.grain, i = (G.i = (G.i + 1) % GRAIN) * 3, p = this.out(x, y, z), v = this.out(vx, vy, vz); for (let c = 0; c < 3; c++) { G.p[i + c] = it.pos[c] + p[c]; G.v[i + c] = v[c]; } G.a[i] = 0; G.a[i + 1] = life; G.a[i + 2] = size; }
  burst(Q, it, x, z, n, v) { for (let i = 0; i < n; i++) { const a = random() * TAU, c = cos(a), e = sin(a), k = v * (0.4 + random()), p = this.out(x + c * 1.5, 0.4, z + e * 1.5), g = this.out(c * k, 1 + 2 * random(), e * k); this.throw(it, x + c * 2, 0.4, z + e * 2, c * k, 3 + 6 * random(), e * k, 0.05 + 0.1 * random() * random(), 1 + 0.6 * random()); if (i % 9 === 1) Q.fx.puff(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1], g[2], 0.9, 3.4, 1.7, 0.6); else if (i % 4 === 0) Q.fx.ember(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], g[0], g[1] + this.B[4] * 4, g[2], 0.05 + 0.05 * random(), 1 + random(), i % 4 ? 1 : 3); } }
  // Sand that runs off the glass and falls. Each grain is drawn as a short streak in the colour of the land.
  dust(fx, st, it, dt, live, E) {
    const G = this.grain, B = this.B, c = fx.c, b = fx.spark, S = this.u.uSandC, g = (S[0] + S[1] + S[2]) / 3, k = mix(0.17, 0.04, fx.night), C = S.map(x => mix(x, g, 0.12) * k); if (random() < dt * 48 * live * (1 - st.lod)) { const n = random() * 5 | 0, q = this.pose.point(MAST + n, 0.06 + 0.5 * random() * random(), n & 1 ? 0.7 : -0.8, 0); this.throw(it, q[0], q[1], q[2], (random() - 0.5) * 0.35, -0.6, (random() - 0.5) * 0.35, 0.016 + 0.03 * random() * random(), 1.5 + 0.7 * random()); }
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
// Its own attack: it screws itself into the sand, circles the traveller under it while a furrow shows where it is, and breaks out where the ground was marked.
// legs: how often at each stage. down: seconds to go under, the first time and later, up: to come out; stay: how long it stands before it goes under again. mark: how long before it breaks out the ground is marked, the first time and later; again: from one time to the next.
// r: the ring. round: how far from the traveller it circles, v: how fast. clear: how far it keeps from the lantern. hail: at the last stage, how many splinters come down after it.
const DIVE = { legs: [1, 2, 2], down: [0.7, 0.55], up: 0.28, stay: 0.32, mark: [1.15, 1], again: 1.6, r: 5.2, dmg: 13, round: 10.5, v: 13, clear: 13, long: 2.3, hail: 3 };
// The marked ground. It keeps the time: when it is up, the warden is there.
const MARK = { step(A, z, h) {
  z.t += h; if (z.t < z.T) return false; const e = z.by, m = A.me, v = sub(m.foot, z.p), y = dot(v, m.up); e.pos = [...z.p]; e.up = A.W.dir(A.body, z.p); e.alt = A.W.surface(A.body, e.up); e.deep = Math.min(e.deep, 0.79); if (e.dive) { e.dive.up = true; e.dive.t = 0; } A.say('slam', { pos: [...z.p], r: z.r }); A.fell(z.p, 8.5);
  if (e.stage > 1 && e.dive && e.dive.leg + 1 >= e.dive.legs) { const x = level(m.vel, m.up, m.f), n = A.setting === 'light' ? 1 : DIVE.hail; for (let i = 0; i < n; i++) A.zones.push({ p: A.ground(i ? mad(m.foot, rotAxis(x, m.up, A.r.range(-1.8, 1.8)), 3 + i * 2) : m.foot), r: 2.6, t: 0, T: (1 + i * 0.25) * A.tune.wind, by: e, n: 8, fall: true }); }
  if (len(tang(v, m.up)) < z.r && y < 12 && y > -3) A.land(e, z.n); return true;
} };
// Where it will break out: where the traveller is about to be, but never on the lantern or too far from it.
const aim = (A, e) => { const m = A.me, L = A.hold?.L; let p = mad(m.foot, tang(m.vel, m.up), 0.3); if (L) { const v = tang(sub(p, L.p), m.up), l = len(v), k = clamp(l, DIVE.clear, 34); if (k !== l) p = mad(L.p, l > 0.1 ? v : tang(sub(e.pos, L.p), m.up), k / (l > 0.1 ? l : len(tang(sub(e.pos, L.p), m.up)) || 1)); } return A.ground(p); };
// One slice of the dive: when to mark the ground, when to go under again, when it is over.
const dive = (A, e, h) => {
  const d = e.dive; if (!d || d.over) return; d.t += h; if (d.up) { if (d.t < DIVE.stay) return; if (d.leg + 1 >= d.legs) { d.over = true; return; } d.leg++; d.up = false; d.z = null; d.t = 0; d.side = -d.side; d.T = DIVE.again; return; }
  if (!d.z && d.T - d.t <= DIVE.mark[d.leg ? 1 : 0] * A.tune.wind) A.zones.push((d.z = { ...MARK, p: aim(A, e), r: DIVE.r, t: 0, T: d.T - d.t + h, by: e, n: DIVE.dmg }));
};
const breach = {
  wind: 3.1, strike: DIVE.long, over: 0.8, hint: 'Watch the furrow, and get out of the ring before it breaks out',
  start(A, e) { e.dive = { t: 0, T: e.windT, leg: 0, legs: DIVE.legs[e.stage], side: A.r() < 0.5 ? 1 : -1, up: false, over: false, z: null, v: [0, 0, 0] }; },
  during(A, e, h) { dive(A, e, h); }, run(A, e, h) { dive(A, e, h); if (!e.dive || e.dive.over) e.t = DIVE.long + 1; }
};
export const dune = {
  ...COMMON, Look: Dune, moves: { ...COMMON.moves, breach },
  pick(A, e, l) { const q = A.r(), L = A.hold?.L, far = !L || dist(A.me.foot, L.p) > DIVE.clear - 4; if (far && q < (l < 14 ? 0.36 : 0.6) && (e.last !== 'breach' || q < 0.12)) return (e.last = 'breach'); return (e.last = COMMON.pick(A, e, l)); },
  // e.deep: how far it is under the sand, 0..1. Whatever ends the attack, a lost shell, a blow turned back or the fire, brings it up again.
  tick(A, e, h) { e.you = A.me; e.lamp = A.hold?.L?.p; if (e.dive && (e.move !== 'breach' || e.state !== 'wind' && e.state !== 'lunge')) e.dive = null; e.deep = clamp((e.deep || 0) + (e.dive && !e.dive.up ? h / DIVE.down[e.dive.leg ? 1 : 0] : -h / DIVE.up), 0, 1); },
  away: e => e.deep > 0.8,
  // While it goes down and comes up it stays where it is. Under the sand it goes its own way, round the traveller and then to the marked place.
  move(A, e, h, want) {
    const d = e.dive; if (!d) return e.deep > 0 ? mul(want, 0) : want; if (e.deep < 0.9 || d.up) return (e.vel = [0, 0, 0]); const m = A.me, W = A.W, b = A.body, up = e.up, L = A.hold?.L, p = tang(sub(e.pos, m.foot), up), l = len(p) || 1, o = mul(p, 1 / l); let v;
    if (d.z) { const g = tang(sub(d.z.p, e.pos), up), s = len(g); v = mul(g, Math.min(30, s / Math.max(d.z.T - d.z.t - 0.15, h)) / (s || 1)); } else v = mad(mul(cross(up, o), d.side * DIVE.v), o, clamp((DIVE.round - l) * 2.5, -22, 12));
    d.v = mix3(d.v, v, damp(d.z ? 12 : 5, h)); let q = mad(e.pos, d.v, h); if (L && !d.z) { const c = tang(sub(q, L.p), up), r = len(c); if (r < DIVE.clear - 1 && r > 1e-3) q = mad(q, c, Math.min(DIVE.clear - 1 - r, 20 * h) / r); } e.up = W.dir(b, q); e.alt = W.surface(b, e.up); e.pos = W.at(b, e.up, e.alt); return (e.vel = [0, 0, 0]);
  },
  // nobody walks through the glass or up the heap of sand; while it is under there is nothing in the way
  skirt: e => 6.2 * (1 - ss(0.3, 0.8, e.deep || 0)),
  eye: e => { const k = 1 - ss(0.3, 0.9, e.deep || 0); return { r: 6 * k, h: 22 * k, aim: 1 + 6 * k, top: 17 * k, mark: 3 + 22 * k }; }
};
