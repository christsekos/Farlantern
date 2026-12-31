// The warden of the glacial worlds: a hanging crown. A level ring of black glass turns slowly overhead, long blades point down from it, and the cold
// spark hangs in its hollow on thin threads. Nothing of it touches the ground: one can walk about under it, and splinters of ice rise past one's face.
// It drifts: the ring leans into its way and the blades trail behind, each on its own joint.
// First its look, then its rules; index.js says how both are asked for. glacial-crown.js holds the mesh.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground above which it hangs.
import { limb } from './tubes.js';
import { COMMON } from './common.js';
import { CROWN, PARTS, N, RING, LONG, JOINT, Crowns, qmul, qaxis, qrot, qaxes } from './glacial-crown.js';
import { rng, hash, clamp, sat, mix, ss, TAU, mad, dot, cross } from '../math.js';
const { sin, cos, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const HIGH = 17.6, NEAR = 14.8, HEART = -6.2; // height of the ring from afar and over somebody close by, and of the spark against it
const BUD = 7, FRINGE = 34, THREAD = 7, KNOTS = 12; // splinters that close round the spark, splinters that hang under the ring; threads and their points
const X = 0, Y = 1, Z = 2, TILT = 3, ROLL = 4, OPEN = 5, GRIP = 6, SINK = 7; // what the springs carry: place of the ring, its lean, how far the blades stand out, how wide the ring is, how low the spark hangs
const v3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

class Glacial {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 5, 19))); this.p = new Float64Array(8); this.v = new Float64Array(8); this.fresh = true; this.rot = r() * TAU; this.rate = 0.1; this.hold = this.drive = this.kick = 0; this.mv = ''; this.rest = 0; this.lift = 0; this.probe = 0; this.high = HIGH; this.under = new Float64Array(9);
    this.blades = LONG.map((L, i) => ({ L, a: i / N * TAU, r: 0, vr: 0, t: 0, vt: 0, drop: 0, gap: 0.08, long: 1, dy: r.range(-0.12, 0.12), ph: r() * TAU, om: mix(3.3, 2.1, (L - 4.4) / 5) }));
    this.threads = Array.from({ length: THREAD }, (_, i) => ({ i, a: (i + r.range(-0.22, 0.22)) / THREAD * TAU, b: r(), c: r(), m: KNOTS, q: new Float64Array(KNOTS * 3), rad: new Float32Array(KNOTS), w: new Float32Array(KNOTS), seed: r() * 9 + 0.1 }));
    this.gpu = { uBQ: new Float32Array(PARTS * 4), uBP: new Float32Array(PARTS * 4), uBX: new Float32Array(PARTS * 4), uSeeE: [0, 0, 1, 0], uHeart: [0, 0, 0, 0], uUpW: [0, 1, 0], uCool: 0, uDark: 0, uFine: 1 };
  }
  // World direction of a local one, and back.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z]; }
  inn(p) { const B = this.B; return [p[0] * B[0] + p[1] * B[1] + p[2] * B[2], p[0] * B[3] + p[1] * B[4] + p[2] * B[5], -(p[0] * B[6] + p[1] * B[7] + p[2] * B[8])]; }
  // Place of a point of the ring's own space.
  on(p) { const q = qrot(this.q, p), S = this.p; return [S[X] + q[0], S[Y] + q[1], S[Z] + q[2]]; }
  // Springs: every pose flows into the next one. om: how eagerly, one number for each.
  go(to, om, dt) { const { p, v } = this; if (this.fresh) { this.fresh = false; for (let i = 0; i < 8; i++) p[i] = to[i]; return; } for (let n = 0; n < 2; n++) { const h = dt / 2; for (let i = 0; i < 8; i++) { const w = om[i]; v[i] = (v[i] + w * w * h * (to[i] - p[i])) / (1 + 2 * w * h + w * w * h * h); p[i] += v[i] * h; } } }
  // What an attack does to the body: hold brings it into the pose and lets go slowly, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; } this.hold = max(this.hold, ss(0, 0.7, w)); this.drive = this.mv === 'low' ? ss(0.6, 0.98, w) : 0; } else if (k > 0) { this.hold = 1; this.drive = this.mv === 'low' ? 1 : ss(0, 0.2, k); } else this.hold = max(0, this.hold - dt * 0.95); this.kick = k > 0 ? 1 : this.kick * exp(-2.2 * dt); this.rest += clamp((it.state === 'rest' || it.state === 'stun' ? 1 : 0) - this.rest, -dt * 1.2, dt * 1.6);
  }
  // It keeps clear of rising ground: the land under the ring is felt out one place at a time.
  clear(Q, it, dt) { const n = (this.probe = (this.probe + 1) % 9), a = n * TAU / 8, r = n < 8 ? RING : 0, w = this.out(cos(a) * r, 0, sin(a) * r); this.under[n] = clamp(Q.fx.ground(it.pos[0] + w[0], it.pos[1] + w[1], it.pos[2] + w[2]), 0, 14); let m = 0; for (const h of this.under) m = max(m, h); this.lift += (m - this.lift) * (1 - exp(-1.5 * dt)); }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, O = Q.O, B = (this.B = Q.B), w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 2.6, st.age), live = (1 - ss(0.4, 1, D)) * ss(0, 1.4, st.age); this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const part = ss(0, 1, min(1, st.sg)), over = ss(0, 1, st.sg - 1), fr = st.sg % 1, burst = (this.burst = 4 * fr * (1 - fr)); this.act(it, dt); this.clear(Q, it, dt);
    const h = this.hold, d = this.drive, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), rest = this.rest * (1 - h), V = this.inn(st.v);

    // ---- the pose of the ring. It sinks towards whoever comes close, so that the eye behind them still sees the whole crown
    { const m = it.you, l = m ? hypot(m.foot[0] - it.pos[0], m.foot[1] - it.pos[1], m.foot[2] - it.pos[2]) : 99; this.high += (mix(NEAR, HIGH, ss(16, 38, l)) - this.high) * (1 - exp(-1.2 * dt)); }
    const to = [0.35 * sin(t * 0.43), this.high + this.lift + 0.4 * sin(t * 0.62) + 9 * (1 - born), 0.35 * cos(t * 0.37), clamp(V[2] * 0.055, -0.22, 0.22) + 0.035 * sin(t * 0.5), clamp(-V[0] * 0.055, -0.22, 0.22) + 0.035 * sin(t * 0.41 + 2), 0.05 + 0.02 * sin(t * 0.7) + 0.16 * part + 0.1 * over + 0.3 * burst, 1 + 0.12 * burst, 0], om = [2, 2, 2, 1.7, 1.7, 3, 4, 3], set = (i, x, k) => { to[i] = mix(to[i], x, k); };
    if (rest > 0) { to[Y] -= 1.5 * rest; to[OPEN] += 0.34 * rest; to[SINK] += 1.4 * rest; to[TILT] += 0.05 * rest; }
    if (slam > 0) { set(Y, mix(15.8, 12.2, d) + this.lift, slam); set(Z, mix(-5.4, -6.5, d), slam); set(X, 0, slam); set(TILT, 0, slam); set(ROLL, 0, slam); set(OPEN, mix(0.16, -0.03, d), slam); set(GRIP, 0.6, slam); om[X] = om[Z] = 4; om[Y] = d > 0 ? 17 : 3.6; om[OPEN] = om[TILT] = om[ROLL] = d > 0 ? 14 : 4; }
    if (low > 0) { set(Y, mix(12, 2.9, d) + this.lift, low); set(OPEN, mix(0.4, 1.46, d), low); set(TILT, 0, low); set(ROLL, 0, low); to[SINK] -= 5.2 * d * low; om[Y] = om[SINK] = om[OPEN] = d > 0 && this.kick > 0.05 || d > 0 && it.wind > 0 ? 13 : 4; } // it falls and flattens into a wheel of blades at knee height
    if (rain > 0) { to[Y] += (d > 0 ? 1.6 * this.kick : -1.4) * rain; to[OPEN] += 0.14 * rain; om[Y] = d > 0 ? 11 : 4; }
    this.go(to, om, dt); const S = this.p, q = (this.q = qmul(qaxis(1, 0, 0, S[TILT]), qaxis(0, 0, 1, S[ROLL])));
    this.rate += (0.1 + 0.25 * w + 1.4 * burst + (low > 0 ? low * (0.8 + 1.5 * d + 5 * this.kick) : 0) - this.rate) * (1 - exp(-(d > 0 ? 9 : 2.5) * dt)); this.rot += this.rate * dt;

    // ---- plates and blades
    const G = this.gpu, qB = qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)), glow = 0.3 + 0.22 * fx.night + 0.04 * sin(t * 1.3) + 0.45 * w + 0.4 * burst + 0.25 * rest; G.uCool = st.cool || D <= 0 ? 1 : 0; G.uDark = fx.night; G.uFine = this.lite ? 0 : 1; G.uUpW = [B[3], B[4], B[5]]; this.see(Q, it, fx);
    const put = (i, P, turn, x, y, z, b) => { const p = this.on(P), W = this.out(p[0], p[1], p[2]), u = qmul(qB, qmul(q, turn)), j = i * 4; G.uBQ[j] = u[0]; G.uBQ[j + 1] = u[1]; G.uBQ[j + 2] = u[2]; G.uBQ[j + 3] = u[3]; G.uBP[j] = O[0] + W[0]; G.uBP[j + 1] = O[1] + W[1]; G.uBP[j + 2] = O[2] + W[2]; G.uBX[j] = x; G.uBX[j + 1] = y; G.uBX[j + 2] = z; G.uBX[j + 3] = b; };
    // how fast every joint is carried along, seen from the ring: the blades are dragged behind it
    const qi = [-q[0], -q[1], -q[2], q[3]], slip = qrot(qi, [V[0] + this.v[X], 0, V[2] + this.v[Z]]), poses = (this.poses = []);
    for (let i = 0; i < N; i++) {
      const b = this.blades[i], A = b.a + this.rot, c = cos(A), e = sin(A), R = RING * S[GRIP], order = i / N, off = D > 0 && !st.cool ? max(0, D * 1.5 - 0.1 - 0.65 * ((i * 5) % N) / N) : 0, wave = pow(0.5 + 0.5 * sin(A * 1 - t * 0.9), 6), P = [c * R, b.dy + 0.1 * sin(t * 0.8 - A * 2) + 1.3 * burst * sin(b.ph), e * R], flat = low * d, turn = qmul(qaxis(0, 1, 0, PI / 2 - A), qaxis(1, 0, 0, -mix(0.3, 1, flat) * S[OPEN]));
      const vr = slip[0] * c + slip[2] * e, vt = slip[0] * e - slip[2] * c + this.rate * R * 0.35, k2 = b.om * b.om, damp = 0.5 * b.om, tr = (clamp(vr * 0.05, -0.3, 0.3) + 0.022 * sin(t * 1.1 + b.ph)) * (1 - flat) - mix(0.7, 0, flat) * S[OPEN], tt = clamp(-vt * 0.05, -0.35, 0.35) + 0.022 * sin(t * 0.9 + b.ph * 2); for (let n = 0; n < 2; n++) { const g = dt / 2; b.vr += (k2 * (tr - b.r) - damp * b.vr) * g; b.r += b.vr * g; b.vt += (k2 * (tt - b.t) - damp * b.vt) * g; b.t += b.vt * g; }
      b.long += (mix(1, min(1, (13.4 - RING) / b.L), flat) - b.long) * (1 - exp(-9 * dt)); const grow = ss(0.25 + 0.5 * order, 0.5 + 0.5 * order, born) * b.long, want = slam * d * max(0, S[Y] - this.lift + JOINT[1] - b.L + 0.35), shake = (w > 0.55 && slam > 0 ? 0.012 * sin(t * 71 + b.ph * 9) : 0) + rain * (1 - d) * 0.012 * sin(t * 63 + b.ph * 9); b.drop += (want - b.drop) * (1 - exp(-(want > b.drop || d > 0 && h === 1 ? 26 : 2.6) * dt)); b.gap += (0.07 + 0.2 * wave + 0.16 * w + 0.4 * burst + 0.12 * rest - b.gap) * (1 - exp(-4 * dt));
      const swing = qmul(turn, qmul(qaxis(1, 0, 0, b.r + shake + off * (b.L > 7 ? 0.9 : -0.7)), qaxis(0, 0, 1, b.t + off * 0.5))), J = plus(P, qrot(turn, JOINT)), H = plus(J, qrot(swing, [0, -b.gap - b.drop, 0])); H[1] -= off * off * 16; poses.push({ P, turn, H, swing, grow, wave });
    }
    CROWN.parts.forEach((b, i) => {
      const [r0, r1, r2, r3] = b.rnd, o = poses[b.i], l = this.blades[b.i], wear = sat(D * 1.75 - r0 * 0.6), fire = st.burn * (0.45 + 0.55 * r1), g = glow * (0.75 + 0.5 * r1) + 0.4 * o.wave; if (b.kind === 'plate') { put(i, [o.P[0], o.P[1] + D * D * 2 * (r2 - 0.3), o.P[2]], o.turn, max(wear, 1 - ss(0, 0.35, born)), g, 1, fire); return; }
      if (b.kind === 'blade') { put(i, o.H, o.swing, wear, g, max(0.02, o.grow), fire); return; } // the broken end floats under its gap, a little late and a little loose
      const y = b.top * o.grow, wob = qmul(o.swing, qmul(qaxis(1, 0, 0, 0.6 * (l.r + mix(0.7, 0, low * d) * S[OPEN]) + 0.03 * sin(t * 0.8 + l.ph)), qaxis(0, 0, 1, 0.5 * l.t + 0.035 * sin(t * 0.67 + r3 * 9)))), a = plus(o.H, qrot(o.swing, [0, y - 0.18 - 0.1 * sin(t * 0.9 + l.ph) - 0.6 * w * (1 - slam) - 1.2 * burst - D * 2, 0])), z = qrot(wob, [0, y, 0]); put(i, [a[0] - z[0], a[1] - z[1], a[2] - z[2]], wob, wear, g, max(0.02, o.grow), fire);
    });

    // ---- the spark on its threads, splinters, air
    const K = (this.K = this.on([0.3 * sin(t * 0.7), HEART - S[SINK] + 0.25 * sin(t * 0.9), 0.3 * cos(t * 0.6)])), kw = this.out(K[0], K[1], K[2]); G.uHeart[0] = O[0] + kw[0]; G.uHeart[1] = O[1] + kw[1]; G.uHeart[2] = O[2] + kw[2]; G.uHeart[3] = (0.75 + 0.5 * w + 0.4 * burst) * (1 - ss(0.1, 0.34, D)); Crowns.of(fx).add(G);
    this.strings(Q, st, dt, D, born, w); this.shards(Q, st, dt, D, born, w, burst, rain); Q.spark(st, it, 1, K[0], K[1], -K[2], mix(3.6, 5, st.sg / 2) * (1 + 0.3 * burst + 0.2 * rest), sat(w * 0.8 + 0.4 * burst), D, 28);
    if (slam > 0 && d > 0.85 && !this.hit) { this.hit = 1; this.thud(Q, it, [0, 0.3, -6.5], 18, 8, 3.4); }
    this.air(Q, st, it, dt, live, D, w);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }
  // Dust and glints thrown out from a ring of radius r round a place on the ground.
  thud(Q, it, p, n, v, r) { for (let i = 0; i < n; i++) { const a = (i + random()) / n * TAU, w = this.out(cos(a), 0, sin(a)), u = this.out(0, 1, 0), g = this.out(p[0] + cos(a) * r, p[1], p[2] + sin(a) * r), k = v * (0.6 + random()), at = [0, 1, 2].map(c => it.pos[c] + g[c]); Q.fx.puff(at[0], at[1], at[2], w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.8, 3, 1.5, 0.5); for (let e = 0; e < 3; e++) { const l = 3 + 7 * random(); Q.fx.ember(at[0], at[1], at[2], w[0] * k * 0.8 + u[0] * l, w[1] * k * 0.8 + u[1] * l, w[2] * k * 0.8 + u[2] * l, 0.04 + 0.06 * random(), 0.9 + random(), e ? 1 : 3); } } }
  // Threads of glass run from the ring to the hollow, close round the spark like a hand and end in a point below it.
  strings(Q, st, dt, D, born, w) {
    const fx = Q.fx, t = st.t, S = this.p, ky = HEART - S[SINK]; for (const l of this.threads) {
      if (this.lite && l.i % 2) continue; const a = l.a + this.rot, R = RING * S[GRIP] - 0.45; for (let j = 0; j < KNOTS; j++) { const u = j / (KNOTS - 1), f = sat(u / 0.68), g = sat((u - 0.62) / 0.38), an = a + 1.1 * f * f + 1.2 * g, r = mix(mix(R, 1.25, pow(f, 0.8)), 0.12, g * g) * (1 + 0.07 * w * sin(g * PI)), y = mix(-0.35, ky + 1.5, pow(f, 1.15)) - 0.9 * sin(PI * f) * (0.4 + 0.9 * l.c) - g * (3.1 + 1.6 * l.b) + 0.1 * sin(t * 1.2 + j * 0.8 + l.b * 9) * sin(PI * u), p = this.on([cos(an) * r, y, sin(an) * r]), W = this.out(p[0], p[1], p[2]); l.q.set(W, j * 3); l.rad[j] = (mix(0.24, 0.06, pow(f, 0.5)) + 0.07 * sin(PI * g)) * (1 - 0.8 * g * g) * (0.8 + 0.4 * l.c) * ss(0.3, 0.8, born); }
      limb(fx.vines, l.q, l.rad, KNOTS, Q.O, this.out(-sin(a), 0.12, cos(a)), l.seed, st.burn, u => sat(0.12 + 0.75 * u * u + 0.6 * w), (i, x, y, z, dx, dy, dz, n, r) => this.wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, sat(D * 1.75 - l.b * 0.5), dt)); }
  }
  // 0..1: how worn a piece of a thread is, below -2 where it is only thinned for the eye.
  wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, dis, dt) {
    let thin = 0; if (Q.see || l.w[i] > 0) { const h = Q.see ? Q.hides(x, y, z, dx, dy, dz, n / 2, r, 0.3) : 0; l.w[i] += clamp(h - l.w[i], -dt * 1.6, dt * 4); if (l.w[i] > 0.01 && l.w[i] > dis) { thin = 1; dis = l.w[i]; } } return thin ? -2 - dis : st.cool || st.D <= 0 ? -dis : dis;
  }
  // A few blades hang close about the spark and turn against the ring. Thin ones hang under the band like icicles. The rest are splinters that climb from the ground to the spark.
  shards(Q, st, dt, D, born, w, burst, rain) {
    const { rn, t } = st, S = this.p, K = this.K, put = (i, p, d, n, L, W, T, cold, om, snap = 0) => Q.shard(st, i, 1, dt, p[0], p[1], -p[2], d[0], d[1], -d[2], n[0], n[1], -n[2], L, W, T, cold, sat(D * 1.75 - rn[i * 4] * 0.75), om, 0, snap), q = this.q;
    for (let i = 0; i < BUD; i++) { const a = i / BUD * TAU - t * 0.3, c = cos(a), e = sin(a), g = 0.26 + 0.35 * w + 0.5 * burst, L = (2.1 + 1.7 * rn[i * 4 + 1]) * born, R = 1.75 + 0.7 * w; put(i, [K[0] + c * R, K[1] - 0.6 - 0.5 * rn[i * 4 + 2] + 0.12 * sin(t * 1.4 + i * 2), K[2] + e * R], qrot(q, [-c * g, -1, -e * g]), qrot(q, [c, -g, e]), L, 0.42, 0.24, 0.35 + 0.5 * w, 26); }
    for (let i = BUD; i < FRINGE; i++) { const n = i - BUD, j = i * 4, a = (n + 0.5) / (FRINGE - BUD) * TAU + rn[j] * 0.16 + this.rot, L = (0.7 + 2.5 * rn[j + 1] * rn[j + 1]) * ss(0.4, 0.9, born) * (1 - 0.9 * rain * this.kick), r = (RING - 0.1 + 0.5 * (rn[j + 2] - 0.5)) * S[GRIP], c = cos(a), e = sin(a), o = S[OPEN] * 0.6, p = this.on([c * r, -0.35 - L * 0.42, e * r]); put(i, p, qrot(q, [c * o, -1, e * o]), qrot(q, [c, o, e]), L, 0.24 + 0.09 * L, 0.16 + 0.05 * L, 0.14 + 0.4 * w, 40); }
    for (let i = FRINGE; i < (this.lite ? 50 : 68); i++) { const j = i * 4, u = (rn[j] + t * (0.035 + 0.03 * rn[j + 1])) % 1, snap = u < st.u[i] ? 1 : 0, f = pow(u, 1.5), a = rn[j + 2] * TAU + u * 4.5 + t * 0.12, r = mix(1.2 + 3.8 * sqrt(rn[j + 3]), 0.7, f) * (1 + 0.8 * rain), z = t * (rn[j] - 0.5) * 1.6 + i; st.u[i] = u; put(i, [cos(a) * r + K[0] * u, mix(0.2, K[1] - 1, f) + rain * (8 * w + 34 * this.kick) * (0.4 + rn[j + 3]), sin(a) * r + K[2] * u], [sin(z), 1.4, cos(z)], [cos(z), 0.2, -sin(z)], (0.14 + 0.36 * rn[j + 3] ** 3) * ss(0, 0.1, u) * ss(1, 0.88, u) * born, 0.06, 0.04, 0.35 + 0.5 * w, 5, snap); }
  }
  // Cold smoke spills over the ring and runs down the blades until it is gone, high above the ground.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, S = this.p, C = this.lite ? 13 : 26, cloud = (p, size, age, seed, dens, k, rot, v) => { const g = this.out(p[0], p[1], p[2]), x = O[0] + g[0], y = O[1] + g[1], z = O[2] + g[2], lx = st.sx - x, ly = st.sy - y, lz = st.sz - z, d2 = lx * lx + ly * ly + lz * lz, l = k / (d2 * 0.16 + 1) / sqrt(d2 + 0.01), V = this.out(v[0], v[1], v[2]); fx.cloud(x, y, z, size, age, seed, dens, st.warm, lx * l, ly * l, lz * l, rot, V[0], V[1], V[2]); };
    for (let i = 0; i < C; i++) { const A = rn[i * 4], b = rn[i * 4 + 1], u = (i * 0.618 + t * (0.075 + 0.04 * A)) % 1, a = (i % N + 0.35 * (b - 0.5)) / N * TAU + this.rot, L = LONG[i % N], r = (RING - 0.9 - 1.6 * b + 0.9 * u) * S[GRIP] + S[OPEN] * u * L * 0.7, p = this.on([cos(a) * r, 0.7 - (1.6 + 0.7 * L) * pow(u, 1.35), sin(a) * r]); cloud(p, mix(1.7, 3, u) * (0.8 + 0.5 * b), 0.16 + 0.55 * u + 0.3 * D, A * 9 + i, 0.5 * live * sat(u * 6) * sat((1 - u) * 2), 0.4 + st.flash * 3, i + t * 0.1 * (A - 0.5), [0, -4 * u, 0]); }
    for (let i = 0; i < 4; i++) { const A = rn[i * 4 + 3], a = i * 1.7 + t * 0.2; cloud([this.K[0] + cos(a) * 1.6, this.K[1] + 1.2 + 0.9 * A, this.K[2] + sin(a) * 1.6], 1.5 + 0.7 * A, 0.4, A * 7 + i, 0.35 * live, 0.9 + st.flash * 3, i + t * 0.06, [0, 0, 0]); }
    st.emit += dt * 8 * (1 - 0.6 * st.lod) * live; while (st.emit > 1) { st.emit--; const o = this.poses[random() * N | 0], L = LONG[this.poses.indexOf(o)], p = this.on(plus(o.H, qrot(o.swing, [0, -L * random(), 0]))), g = this.out(p[0], p[1], p[2]), e = () => (random() - 0.5) * 0.8, u = this.out(0, -1, 0); fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e() + u[0], e() + u[1], e() + u[2], 0.035 + 0.04 * random(), 2 + 2 * random(), random() < 0.5 ? 1 : 3); if (random() < 0.4) { const a = random() * TAU, r = 1 + 6 * random(), f = this.out(cos(a) * r, 0.15, sin(a) * r), v = this.out(-sin(a) * 1.5, 2.5 + 2 * random(), cos(a) * 1.5); fx.ember(it.pos[0] + f[0], it.pos[1] + f[1], it.pos[2] + f[2], v[0], v[1], v[2], 0.03 + 0.03 * random(), 2.5 + 2 * random(), 1); } }
    fx.patch(O[0], O[1], O[2], 11, rn[1] * 9, 0, rn[2] * 9, 0.42 * live, st.up, 0); if ((st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60) { const o = this.poses[random() * N | 0], p = this.on(plus(o.H, qrot(o.swing, [0, -6 * random(), 0]))), g = this.out(p[0], p[1], p[2]), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
export const glacial = {
  ...COMMON, Look: Glacial,
  // nothing of it reaches the ground, so nothing stands in the way: one can walk through under it
  skirt: () => 0,
  eye: () => ({ r: 6, h: 18, aim: 8, top: 17, mark: 20 }),
  // it never stands still: near the traveller it drifts slowly round them, now one way, now the other. It stops a little farther off than the others, where all of it can be seen
  move(A, e, h, want, to, l) { if (e.state !== 'circle' || l > 22) return want; const on = dot(want, to); if (l < 11 && on > 0) want = mad(want, to, -on); return mad(want, cross(e.up, to), 1.3 * Math.sin(A.time * 0.37 + (e.seed || 0) % 7)); },
  tick(A, e) { e.you = A.me; }
};
