// The warden of the lumen worlds: a wide low cup of dark petals that stands on the ground and opens and shuts like a slow breath, the cold spark deep
// inside. On a world that glows it drinks the light: motes rise from the ground all round it, climb over the rim and go out in its heart.
// The ring never turns. Its rim dips towards the traveller, and the dip travels round the ring as he walks, the way a flower follows the sun. Whoever
// comes near finds a gate: the petals before him part, and he looks straight in at the spark. A petal that has to change sides folds up over the cup.
// First its look, then its rules; index.js says how both are asked for. lumen-petals.js holds the mesh of a petal.
// Places here are x, y up, z in metres along axes of its own that stay put while it looks about; angles go from z towards x.
import { COMMON } from './common.js';
import { Petals } from './lumen-petals.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, atan2, sqrt } = Math, DEG = PI / 180;

const OUTER = 8, INNER = 6, FEET = 8, ARMS = 5, AP = 22, WIDE = 5.6, MOTES = 60; // petals of each sort; arms of the whirl in the cup, points of one, how far out they begin; motes
const A = 0, R0 = 1, Y0 = 2, T0 = 3, T1 = 4, T2 = 5, LEN = 6, IRIS = 7, SWIRL = 8, N = 9; // a pose: where the petal stands, how far it leans out from upright at three places, its length, how far it is turned like a shutter, how much it winds round
// Leaning angles in degrees: shut, then open at the back, at the side and in front of the traveller.
const LEAN = { outer: [[46, 0, -46], [66, 0, 42], [82, 28, 68], [91, 64, 72]], inner: [[30, -4, -42], [42, -4, 30], [60, 14, 50], [84, 70, 60]] };
const lean = (K, o, f, j) => mix(K[0][j], f < 0.5 ? mix(K[1][j], K[2][j], f * 2) : mix(K[2][j], K[3][j], f * 2 - 1), o);
const GATE = 0.98, near = x => atan2(sin(x), cos(x)); // the same angle within half a turn
const Q3 = [0, 0, 0], V3 = [0, 0, 0]; // scratch

class Lumen {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 11, 59))), petal = (kind, n, L, W) => (_, i) => ({ kind, i, a: (i + r.range(-0.09, 0.09)) / n * TAU + (kind === 'inner' ? 0.45 : 0), L: L * r.range(0.95, 1.06), W: W * r.range(0.95, 1.06), r0: r(), r1: r(), r2: r(), seed: r() * 9 + 0.1, s: new Float64Array(N), v: new Float64Array(N), P: new Float64Array(12), q: new Float64Array(12), fresh: true });
    this.outer = Array.from({ length: OUTER }, petal('outer', OUTER, 12.8, 6.3)); this.inner = Array.from({ length: INNER }, petal('inner', INNER, 9.2, 4.8)); this.feet = Array.from({ length: FEET }, petal('foot', FEET, 7, 3.2)); this.cup = [...this.outer, ...this.inner];
    this.C = null; this.psi = 0; this.face = undefined; this.gate = 0; this.hold = this.drive = this.kick = this.spin = this.limp = 0; this.mv = ''; this.to = new Float64Array(N); this.om = new Float64Array(N); this.S0 = [0, 0, 0]; this.S1 = [0, 0, 0]; this.bob = 0; this.heart = [0, 7, 0]; this.turn = r() * TAU;
  }
  // World direction of one along its own axes, and the same place as the shared drawing helpers want it: right, up, ahead.
  out(x, y, z, o = [0, 0, 0]) { const C = this.C; o[0] = C[0] * x + C[3] * y + C[6] * z; o[1] = C[1] * x + C[4] * y + C[7] * z; o[2] = C[2] * x + C[5] * y + C[8] * z; return o; }
  body(x, y, z) { const c = cos(this.psi), s = sin(this.psi); return [x * c - z * s, y, x * s + z * c]; }
  // Its axes are carried along over the ground without turning; psi tells where the traveller is.
  axes(Q) {
    const B = Q.B, u = [B[3], B[4], B[5]], z = this.C ? [this.C[6], this.C[7], this.C[8]] : [B[6], B[7], B[8]], d = z[0] * u[0] + z[1] * u[1] + z[2] * u[2]; for (let c = 0; c < 3; c++) z[c] -= u[c] * d; let l = hypot(...z); if (l < 1e-3) { z[0] = B[6]; z[1] = B[7]; z[2] = B[8]; l = 1; } for (let c = 0; c < 3; c++) z[c] /= l; const x = [z[1] * u[2] - z[2] * u[1], z[2] * u[0] - z[0] * u[2], z[0] * u[1] - z[1] * u[0]];
    this.C = [...x, ...u, ...z]; this.psi = this.angle([B[6], B[7], B[8]]);
  }
  angle(d) { const C = this.C; return atan2(d[0] * C[0] + d[1] * C[1] + d[2] * C[2], d[0] * C[6] + d[1] * C[7] + d[2] * C[8]); }

  // Where the traveller stands, as an angle, and how far the gate is open. The rules tell who he is (it.you); without them it is whoever holds the eye.
  greet(Q, it, dt) {
    const m = it.you, O = Q.O, C = this.C, v = m ? [0, 1, 2].map(c => m.foot[c] - it.pos[c]) : [-O[0], -O[1], -O[2]], h = v[0] * C[3] + v[1] * C[4] + v[2] * C[5], l = hypot(v[0] - C[3] * h, v[1] - C[4] * h, v[2] - C[5] * h) - (m ? 0 : 7), a = l > 1.5 ? this.angle(v) : this.psi; if (this.face === undefined) this.face = a; this.face = near(this.face + near(a - this.face) * (1 - exp(-4.5 * dt))); this.gate += (ss(23, 14, l) - this.gate) * (1 - exp(-2.2 * dt));
  }
  // Where a petal stands on the ring: evenly, or crowded together on both sides of the gate.
  place(l) { const x = near(l.a - this.face); if (!l.sd || abs(x) > 0.3) l.sd = x < 0 ? -1 : 1; const e = max(0, x * l.sd), g = GATE * (l.kind === 'outer' ? 1 : 1.08); return this.face + l.sd * mix(x * l.sd, g + (PI - g) * e / PI, this.gate); }

  // What an attack does to the body: hold brings it into the pose and lets go slowly, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (!this.armed || it.move !== this.mv) { this.armed = true; this.mv = it.move || 'slam'; this.hit = 0; this.side = random() < 0.5 ? 1 : -1; } this.hold = max(this.hold, ss(0, 0.7, w)); this.drive = 0; this.spin = 0.4 * ss(0.8, 1, w); } else if (k > 0) { this.hold = 1; this.drive = ss(0, 0.2, k); this.spin = 0.4 + 0.6 * ss(0, 0.5, k); } else { this.armed = false; this.hold = max(0, this.hold - dt * 1.05); } this.kick = k > 0 ? 1 : this.kick * exp(-2.6 * dt);
    this.dir = it.dir && (w > 0 || k > 0) ? this.angle(it.dir) : this.hold > 0 && this.dir !== undefined ? this.dir : this.psi; this.limp += ((it.state === 'stun' ? 1 : 0) - this.limp) * (1 - exp(-(it.state === 'stun' ? 6 : 1.6) * dt));
  }
  // Springs: every pose flows into the next one.
  glide(l, to, om, dt) { const { s, v } = l; if (l.fresh) { l.fresh = false; s.set(to); return; } for (let n = 0; n < 2; n++) { const h = dt / 2; for (let i = 0; i < N; i++) { const w = om[i]; v[i] = (v[i] + w * w * h * (to[i] - s[i])) / (1 + 2 * w * h + w * w * h * h); s[i] += v[i] * h; } } }

  // Where a petal of the cup wants to stand.
  pose(l, t, D, burst) {
    const { to, om } = this, out = l.kind === 'outer', K = LEAN[l.kind], h = this.hold, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), born = this.born, d = this.drive;
    const at = this.place(l), c = cos(at - this.face), sw = sin(this.air0 - 0.6 * c + (out ? 0 : -0.7)), breath = 0.8 + 0.2 * (sw * (1.35 - 0.35 * sw * sw)); let o = breath * born; o = mix(o, 0.95, slam * 0.6); o = mix(o, 0.5, low * 0.8); o = mix(o, mix(0.04, 1.3, d), rain); o = mix(o, 1.25, 0.8 * burst) + D * 0.5;
    const f = pow(0.5 + 0.5 * c, 1.3) * (1 - 0.35 * this.gate); o = mix(o, max(o, 1), 0.7 * f * born * (1 - rain)); /* in front of the traveller it never shuts */ to[A] = l.s[A] + near(at + 0.35 * (1 - o) * (1 - this.gate) - l.s[A]); if (l.fresh) to[A] = at; to[R0] = out ? 3.7 : 2.6; to[Y0] = (out ? 1.5 : 1.9) + this.bob; for (let j = 0; j < 3; j++) to[T0 + j] = lean(K, o, f, j) + (j ? 3.5 : 1.5) * sin(t * (0.5 + 0.3 * l.r0) + l.r1 * 9) + this.limp * [18, 34, 46][j] + D * [10, 26, 30][j]; to[LEN] = l.L * mix(1.16, 1, f) * mix(0.12, 1, born); to[IRIS] = 10 + 9 * (1 - o); to[SWIRL] = 0.09 + 0.1 * (1 - o); om.fill(3.2); om[A] = 3.2 / (1 + 0.35 * abs(to[A] - l.s[A])); /* a long way round takes longer */ om[T0] = om[T1] = 3.6; om[T2] = 3;
    if (rain > 0) { om.fill(d > 0 && this.kick > 0.5 ? 15 : 4.5); if (d <= 0) to[T2] += 1.6 * sin(t * 43 + l.i * 2) * rain; }
    // on its way across the gate it stands up, so that nothing sweeps over the traveller
    { const g = this.gate * ss(GATE * 0.95, GATE * 0.55, abs(near(l.s[A] - this.face))); if (g > 0 && !l.fresh) { const P = [24, -8, -24]; for (let j = 0; j < 3; j++) to[T0 + j] = mix(to[T0 + j], P[j], g); om[T0] = om[T1] = om[T2] = 6; } }
    // the petals nearest to the marked ground rear up and come down on it
    const g = near(l.a - this.dir), m = slam * ss(out ? 0.95 : 0.8, out ? 0.55 : 0.4, abs(g)); if (m > 0) { to[A] = l.s[A] + near(mix(near(to[A] - this.dir), g * 0.55, m) + this.dir - l.s[A]); const P0 = out ? [16, -14, -40] : [20, 4, -20], P1 = out ? [107, 93, 87] : [90, 88, 70]; for (let j = 0; j < 3; j++) to[T0 + j] = mix(to[T0 + j], mix(P0[j], P1[j], d), m); to[LEN] = mix(to[LEN], l.L * mix(1.05, 0.83, d), m); to[IRIS] = mix(to[IRIS], 0, m); om.fill(d > 0 && this.kick > 0.5 ? 16 : 4.2); }
    // one long petal lies down and mows round over the ground
    if (low > 0 && l === this.mower) { const a = this.dir + mix(1.8, -1.8, this.spin) * (this.side || 1); to[A] = l.s[A] + near(a - l.s[A]) * low; const P = [103, 93, 86]; for (let j = 0; j < 3; j++) to[T0 + j] = mix(to[T0 + j], P[j], low); to[IRIS] = mix(to[IRIS], -7 * (this.side || 1), low); to[SWIRL] = mix(to[SWIRL], 0.12 * (this.side || 1) * (this.spin > 0.41 ? 1 : 0), low); to[LEN] = mix(to[LEN], l.L * 0.92, low); om.fill(5); om[A] = this.spin > 0.4 && this.kick > 0.5 ? 24 : 6; }
  }
  // The four points of a petal, along its own axes, from its pose.
  shape(l) {
    const { s, P } = l, L = s[LEN] / 3; let a = s[A], x = sin(a) * s[R0], y = s[Y0], z = cos(a) * s[R0]; P[0] = x; P[1] = y; P[2] = z; for (let j = 0; j < 3; j++) { const e = s[T0 + j] * DEG, se = sin(e) * L; x += sin(a) * se; y += cos(e) * L; z += cos(a) * se; a += s[SWIRL]; P[j * 3 + 3] = x; P[j * 3 + 4] = y; P[j * 3 + 5] = z; }
    // across: along the ring, turned a little like the leaves of a shutter, so that each lies with one side over its neighbour
    const side = (a, e, o) => { const i = s[IRIS] * DEG, ci = cos(i), si = sin(i), ce = cos(e * DEG), se = sin(e * DEG); return this.out(cos(a) * ci - sin(a) * ce * si, se * si, -sin(a) * ci - cos(a) * ce * si, o); }; side(s[A], s[T0], this.S0); side(a, s[T2], this.S1);
    const rb = max(2.4, hypot(P[0] + P[3], P[2] + P[5]) / 2), rt = max(3, hypot(P[9], P[11])); l.k0 = clamp(cos(s[T0] * DEG) / rb * 1.15 + 0.05, -0.03, 0.24); l.k1 = clamp(cos(s[T2] * DEG) / rt * 1.2 + 0.055 * (1 - ss(80, 100, s[T1])), 0.015, 0.2);
  }
  // The skirt: broad low petals that reach out over the ground. Each stays planted in the world until the body has moved on, then lifts and swings to a new place.
  walk(Q, st, it, dt) {
    const F = this.feet, C = this.C; let busy = 0, up = 0; const place = f => { const h = Q.fx.ground(f.t[0], f.t[1], f.t[2]); return f.t.map((x, c) => x + C[3 + c] * h); };
    for (const f of F) { if (f.k < 1) busy++; const w = this.out(sin(f.a) * 7.9, 0, cos(f.a) * 7.9); f.t = w.map((x, c) => it.pos[c] + x + clamp(st.v[c] * 0.6, -1.7, 1.7)); if (!f.b) { f.b = f.from = place(f); f.k = 1; } f.far = hypot(f.b[0] - f.t[0], f.b[1] - f.t[1], f.b[2] - f.t[2]); }
    // the one that lags most goes first, and neighbours take turns while there is time for it
    for (const f of [...F].sort((a, b) => b.far - a.far)) { if (f.k < 1 || f.far < 1.5 || busy > (f.far > 5 ? 7 : 3)) continue; const l = F[(f.i + 1) % FEET], r = F[(f.i + FEET - 1) % FEET]; if (f.far < 3 && (l.k < 0.7 || r.k < 0.7)) continue; f.from = f.b; f.b = place(f); f.k = 0; busy++; }
    for (const f of F) {
      if (f.k < 1) { f.k = min(1, f.k + dt / 0.75); if (f.k >= 1 && st.lod < 0.8) this.thud(Q, f.b, 3, 1.6, 0.8); }
      const e = ss(0, 1, f.k), p = [0, 1, 2].map(c => mix(f.from[c], f.b[c], e) - it.pos[c]), h = sin(PI * pow(e, 0.85)); f.up = h; up += h; f.o = [p[0] * C[0] + p[1] * C[1] + p[2] * C[2], p[0] * C[3] + p[1] * C[4] + p[2] * C[5] + 1.5 * h, p[0] * C[6] + p[1] * C[7] + p[2] * C[8]];
    } this.bob += (0.16 * up + 0.12 * sin(this.air0) - this.bob) * (1 - exp(-4 * dt));
  }
  foot(l, t) {
    const P = l.P, o = l.o, a = atan2(o[0], o[2]), sa = sin(a), ca = cos(a), r = hypot(o[0], o[2]), g = mix(0.2, 1, this.born), y = o[1] * g, b = this.bob, ry = 0.12 * sin(t * 0.7 + l.r0 * 9), set = (j, r, y) => { P[j * 3] = sa * r; P[j * 3 + 1] = y; P[j * 3 + 2] = ca * r; }; set(0, 2.6, (2.7 + b) * g); set(1, mix(2.6, r, 0.46) * g, (2.9 + b + 0.8 * l.up) * g); set(2, mix(2.6, r, 0.64) * g, y + (0.1 + 0.8 * l.up + ry) * g); set(3, r * g, y + (0.42 - 0.9 * l.up) * g);
    const i = 7 * DEG, c = cos(i), s = sin(i); this.out(ca * c, s, -sa * c, this.S0); this.S1.splice(0, 3, ...this.S0); l.k0 = -0.2; l.k1 = -0.07;
  }
  // Dust and glints thrown out from a place in the world.
  thud(Q, p, n, v, s = 1) { for (let i = 0; i < n; i++) { const a = random() * TAU, w = this.out(sin(a), 0, cos(a)), u = this.out(0, 1, 0), k = v * (0.6 + random()); Q.fx.puff(p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s, w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.6 * s, 2.4 * s, 1.6, 0.5); Q.fx.ember(p[0], p[1], p[2], w[0] * k * 1.4 + u[0] * 3, w[1] * k * 1.4 + u[1] * 3, w[2] * k * 1.4 + u[2] * 3, 0.04 + 0.05 * random(), 1 + random(), i % 3 ? 3 : 1); } }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, { t, rn } = st, O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = (this.born = ss(0.1, 2.6, st.age)), live = (1 - ss(0.4, 1, D)) * ss(0, 1.2, st.age); this.axes(Q); this.greet(Q, it, dt); this.lite = !!(fx.R.q && fx.R.q.fauna < 1); this.air0 = st.age * 0.85 - 1.3; // the breath: it is born shut and opens with the first one
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const fr = st.sg % 1, burst = 4 * fr * (1 - fr); this.act(it, dt); this.walk(Q, st, it, dt); const h = this.hold, rain = this.mv === 'rain' ? h : 0, slam = this.mv === 'slam' ? h : 0;
    if (this.mv === 'low' && h > 0) { if (!this.mower || this.mower.fresh) this.mower = this.outer.reduce((a, b) => (abs(near(b.s[A] - this.dir - 1.8 * this.side)) < abs(near(a.s[A] - this.dir - 1.8 * this.side)) ? b : a)); } else this.mower = null;

    // ---- the petals
    const G = Petals.of(fx), U = G.U; G.begin(); G.plain = st.lod > 0.45; U.uCool = st.cool || D <= 0 ? 1 : 0; U.uDark = fx.night; this.see(Q, it, fx); const inhale = 0.5 + 0.5 * sin(this.air0 + 0.6), glow = (this.glow = sat(0.3 + 0.12 * fx.night + 0.18 * inhale + 0.5 * w + 0.5 * burst)); let rim = 0;
    const put = (l, thick, foot, glass, flutter, tears, cold) => { const { P, q } = l; for (let j = 0; j < 12; j += 3) { this.out(P[j], P[j + 1], P[j + 2], Q3); q[j] = Q3[0]; q[j + 1] = Q3[1]; q[j + 2] = Q3[2]; } const wear = sat(D * 1.75 - l.r0 * 0.6); if (wear < 0.98) G.add(O, q, this.S0, this.S1, l.W * mix(0.15, 1, born), l.k0, l.k1, thick, st.cool || D <= 0 ? -wear : wear, st.burn * (0.45 + 0.55 * l.r1), l.seed, cold, foot, glass, l.L, flutter, tears, 1 + 1.6 * w); if (wear > 0.04 && wear < 0.9) this.shed(Q, st, it, l, dt); };
    for (const l of this.cup) { this.pose(l, t, D, burst); this.glide(l, this.to, this.om, dt); this.shape(l); const out = l.kind === 'outer'; put(l, out ? 0.62 : 0.42, out ? 0.36 : 0.42, 0, out ? 0.5 : 0.36, out ? 0.75 : 0.5, glow * (0.8 + 0.4 * l.r2)); if (out) rim += l.P[10] / OUTER; }
    for (const l of this.feet) { this.foot(l, t); put(l, 0.5, 0.5, 1, 0.16, 0.45, glow * 0.6); } this.rim = rim;

    // ---- the heart
    const H = this.heart, go = [sin(this.face) * 0.9, mix(3, 7.2, born) + 0.3 * sin(t * 0.9) + this.bob + 2 * rain * this.kick - 1.2 * slam * (1 - this.drive), cos(this.face) * 0.9], e = 1 - exp(-4 * dt); if (this.hot) for (let c = 0; c < 3; c++) H[c] += (go[c] - H[c]) * e; else { this.hot = true; for (let c = 0; c < 3; c++) H[c] = go[c]; }
    this.turn += dt * (0.5 + 1.5 * w + 2 * burst); this.whirl(Q, st, D, w, live * born); const at = this.body(H[0], H[1], H[2]); Q.spark(st, it, s, at[0], at[1], at[2], mix(3.6, 5, st.sg / 2) * (1 + 0.3 * burst), sat(w * 0.8 + 0.4 * burst), D, 26);
    if (this.mv === 'slam' && this.drive > 0.85 && !this.hit) { this.hit = 1; const p = this.out(sin(this.dir) * 7, 0.3, cos(this.dir) * 7); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 18, 8, 1.6); }
    this.air(Q, st, it, dt, live, D, w, rain);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = Petals.of(fx).U.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }
  // A point on the middle line of a petal, along its own axes.
  along(l, u, o) { const a = 1 - u, P = l.P, b0 = a * a * a, b1 = 3 * a * a * u, b2 = 3 * a * u * u, b3 = u * u * u; for (let c = 0; c < 3; c++) o[c] = P[c] * b0 + P[3 + c] * b1 + P[6 + c] * b2 + P[9 + c] * b3; return o; }
  // Embers from a petal that burns away.
  shed(Q, st, it, l, dt) { if (random() > dt * 34) return; const p = this.along(l, random(), [0, 0, 0]), g = this.out(p[0], p[1], p[2]), S = this.S1, k = (random() - 0.5) * 1.6 * l.W, u = this.C, e = () => (random() - 0.5) * 3; Q.fx.ember(it.pos[0] + g[0] + S[0] * k, it.pos[1] + g[1] + S[1] * k, it.pos[2] + g[2] + S[2] * k, e() + u[3], e() + u[4], e() + u[5], 0.03 + 0.07 * random(), 1 + 1.8 * random(), st.cool ? 3 : 0); }

  // Height of the whirl r metres from the spark: a shallow funnel with the spark in its eye.
  funnel(r) { return this.heart[1] - 0.5 + 0.9 * pow(min(1.2, r / WIDE), 1.5); }
  // What fills the cup is a slow whirlpool of dark. Its arms are torn cloth with cold edges.
  whirl(Q, st, D, w, live) {
    const fx = Q.fx, O = Q.O, H = this.heart, a0 = live * (1 - ss(0.1, 0.5, D)); if (a0 < 0.01) return; for (let i = 0; i < ARMS; i++) { const sd = i * 1.7 + st.rn[i] * 3; for (let j = 0; j < AP; j++) {
      const u = j / (AP - 1), r = mix(WIDE * (0.72 + 0.24 * st.rn[i + 9]), 0.5, pow(u, 0.75)), a = i / ARMS * TAU + this.turn + 3.6 * pow(u, 1.3) + 0.12 * sin(u * 9 + sd + st.t), sa = sin(a), ca = cos(a), k = 1 - 0.5 * u, y = this.funnel(r) + 0.25 * sin(a * 2 + sd + st.t * 0.7) * (1 - u), n = 1 / hypot(1, 0.45); this.out(H[0] * k + sa * r, y, H[2] * k + ca * r, Q3); this.out(sa * n, 0.45 * n, ca * n, V3); fx.pt(O[0] + Q3[0], O[1] + Q3[1], O[2] + Q3[2], (1.15 * (1 - u) + 0.16) * sin(PI * min(1, u * 2.4 + 0.12) * 0.5), V3[0], V3[1], V3[2], 0.12 + 0.6 * u, 0.5 + 1.1 * u * u + 0.7 * w, st.burn * 0.4 + (st.cool ? 0 : D), 0, 0.96 * a0, sd, 2, 14, j < AP - 1 ? 1 : 0); } }
  }
  // A mote that leaves a streak when it is fast. v: metres a second.
  mote(fx, x, y, z, vx, vy, vz, size, r, g, b, a) { const B = fx.spark; if (B.n >= B.cap - 40 || a < 0.01) return; const D = B.d, o = B.n++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = vx; D[o + 5] = vy; D[o + 6] = vz; D[o + 7] = 0; D[o + 8] = r; D[o + 9] = g; D[o + 10] = b; D[o + 11] = a; }
  // The way of a mote, u 0..1: up from the ground in a wide turn, over the rim, round with the whirl, into the spark.
  fall(o, u, R, a0, b, blow) { const H = this.heart, k = ss(0, 0.68, u), e = sat((u - 0.62) / 0.38), r = u < 0.62 ? mix(R, WIDE, k * k * (1.55 - 0.55 * k)) : mix(WIDE, 0.25, pow(e, 0.8)), a = a0 + 1.6 * u + 5.5 * e * e, y = mix(mix(0.3, this.rim + 1 + 1.6 * b, ss(0.06, 0.5, u)), this.funnel(r) + 0.25, ss(0.5, 0.74, u)) + 26 * blow * b; o[0] = H[0] * e + sin(a) * r; o[1] = y; o[2] = H[2] * e + cos(a) * r; return o; }
  // The air is drawn in: fog creeps up to it over the ground, climbs the backs of the petals and sinks into the cup. With it goes the light of the place.
  air(Q, st, it, dt, live, D, w, rain) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, H = this.heart, C = this.lite ? 12 : 26, p = [0, 0, 0], blow = rain * this.kick, lit = (X, Y, Z, k) => { const lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = k / (d2 * 0.16 + 1) / sqrt(d2 + 0.01); return [lx * g, ly * g, lz * g]; }, cloud = (x, y, z, size, age, seed, dens, k, rot, vx = 0, vy = 0, vz = 0) => { this.out(x, y, z, Q3); const X = O[0] + Q3[0], Y = O[1] + Q3[1], Z = O[2] + Q3[2], g = lit(X, Y, Z, k), V = this.out(vx, vy, vz, Q3); fx.cloud(X, Y, Z, size, age, seed, dens, st.warm, g[0], g[1], g[2], rot, V[0], V[1], V[2]); };
    for (let i = 0; i < C; i++) {
      const a0 = rn[i * 4], b = rn[i * 4 + 1], l = this.outer[i % OUTER], u = (i * 0.618 + t * (0.035 + 0.02 * a0)) % 1, S = l.s[A] + (b - 0.5) * 0.7; if (u < 0.5) { const k = u / 0.5, r = mix(17, 7.4, k) - 1.5 * k * k; cloud(sin(S + 0.5 * (1 - k)) * r, 0.7 + 0.5 * k, cos(S + 0.5 * (1 - k)) * r, mix(2.8, 1.9, k), 0.62 - 0.35 * k + 0.3 * D, a0 * 9 + i, 0.75 * live * sat(k * 3), 0, i + t * 0.05, -sin(S) * 1.4, 0, -cos(S) * 1.4); }
      else if (u < 0.82) { const k = (u - 0.5) / 0.32; this.along(l, 0.25 + 0.75 * k, p); const g = 1.2 * (1 - k * 0.6), y = p[1] - 0.9 * (1 - k); cloud(p[0] + sin(S) * g, y, p[2] + cos(S) * g, 1.7 + 0.5 * b, 0.3 + 0.12 * k + 0.3 * D, a0 * 9 + i, 0.6 * live * sat((1 - k) * 4 + 0.35), 0.1, i + t * 0.07, sin(S) * 0.6, 2, cos(S) * 0.6); }
      else { const k = (u - 0.82) / 0.18; this.along(l, 1, p); cloud(mix(p[0], H[0], k), mix(p[1], H[1], k * k), mix(p[2], H[2], k), mix(1.7, 0.7, k), 0.4 + 0.2 * k + 0.3 * D, a0 * 9 + i, 0.55 * live * sat(k * 4) * (1 - k * 0.7), 0.5, i + t * 0.1, (H[0] - p[0]) * 0.4, -1.5, (H[2] - p[2]) * 0.4); }
    }
    for (let i = 0; i < (this.lite ? 4 : 9); i++) { const a0 = rn[i * 4 + 2], q = i * 2.4 + this.turn * (1.25 - 0.09 * i), r = 0.8 + 0.5 * i, y = this.funnel(r) - 0.9 - 0.2 * (i % 3); cloud(H[0] + sin(q) * r, y, H[2] + cos(q) * r, 1.25 + 0.5 * a0, 0.3 + 0.3 * D, a0 * 7 + i, 0.8 * live, 0.6 + st.flash * 3, 0, cos(q) * 3, 0, -sin(q) * 3); }
    for (let i = 0; i < (this.lite ? 1 : 3); i++) cloud(1.6 * sin(i * 2.1), 3 + 0.9 * i, 1.6 * cos(i * 2.1), 2.3, 0.15 + 0.3 * D, i * 1.7, 0.9 * live, 0.2, i + t * 0.05);
    // what it drinks: warm motes leave the ground, turn round it, cross the rim, go round with the whirl and go out cold
    const M = this.lite ? 24 : MOTES, m0 = [0, 0, 0], m1 = [0, 0, 0]; for (let i = 0; i < M; i++) { const j = (i * 3) % 120, b = rn[j * 4 + 1], c = rn[j * 4 + 2], u = (rn[j * 4] + t * (0.05 + 0.03 * b) * (1 + 0.8 * w)) % 0.985, R = 13 + 11 * c, a = c * TAU * 3 + i + 0.35 * this.turn, x = ss(0.5, 0.75, u), f = sat(u * 9) * (1 - ss(0.95, 0.985, u)) * live * (0.75 + 0.25 * sin(t * 5 + i * 3)); this.fall(m0, u, R, a, b, blow); this.fall(m1, u + 0.004, R, a, b, blow); const q = this.out(m0[0], m0[1], m0[2]), v = this.out(m1[0] - m0[0], m1[1] - m0[1], m1[2] - m0[2]), n = 16 * (0.3 + 2 * x); this.mote(fx, O[0] + q[0], O[1] + q[1], O[2] + q[2], v[0] * n, v[1] * n, v[2] * n, (0.1 + 0.06 * b) * (1 - 0.5 * x), mix(1, 0.5, x), mix(0.62, 0.58, x), mix(0.24, 1, x), 0.95 * f); }
    // splinters of the same glass drift inward with them
    for (let i = 0; i < (this.lite ? 10 : 24); i++) { const n = i * 4, u = (rn[n] + t * 0.03 * (0.6 + rn[n + 1])) % 1, a = rn[n + 2] * TAU + t * 0.12 + u * 1.5, r = mix(14, 2.5, u), y = mix(2.5, this.rim + 1.5, ss(0, 0.6, u)) + 2 * (rn[n + 3] - 0.5) + 30 * blow * (0.4 + rn[n + 3]), q = t * (rn[n] - 0.5) + i, P = this.body(sin(a) * r, y, cos(a) * r); Q.shard(st, i, 1, dt, P[0], P[1], P[2], sin(q), 0.6, cos(q), cos(q), 0.2, -sin(q), (0.3 + 0.8 * rn[n + 3] * rn[n + 3]) * this.born * sat(u * 8) * sat((1 - u) * 6), 0.24, 0.1, 0.25 + 0.5 * w, sat(D * 1.75 - rn[n] * 0.75), 5, 0, u < 0.02 ? 1 : 0); }
    // the ground round it goes dark, further out when the cup is open
    fx.patch(O[0], O[1], O[2], 21, rn[1] * 9, 0, rn[2] * 9, 0.85 * live, st.up, 0); if (st.burn > 0.3 && random() < dt * 40 * st.burn) { const l = this.outer[random() * OUTER | 0], g = this.out(...this.along(l, random(), p)), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.7 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
export const lumen = {
  ...COMMON, Look: Lumen,
  size: () => ({ r: 6.4, h: 13 }),
  // nobody walks in over the skirt
  skirt: () => 7,
  eye: () => ({ r: 7.5, h: 12, aim: 5.5, top: 12, mark: 15 }),
  tick(A, e) { e.you = A.me; }
};
