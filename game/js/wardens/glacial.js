// The warden of the glacial worlds: a hanging crown. A level ring of black glass turns slowly overhead, long blades point down from it, and the cold
// spark hangs under its hollow on thin threads. Nothing of it touches the ground: one can walk about under it.
// The first shell gone, the ring breaks open at one place and winds itself into a tall hanging screw, narrow at the foot, with the spark under its tip.
// The second gone, it unrolls: a wall of blades as wide as two crowns, longest in the middle, that bends round whoever stands before it.
// Its own attack: the blades tear loose, hang over the traveller's head and come down one after another along a spiral.
// First its look, then its rules; index.js says how both are asked for. glacial-crown.js holds the mesh.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground above which it hangs.
import { limb } from './tubes.js';
import { COMMON, tang, level } from './common.js';
import { CROWN, PARTS, N, RING, LONG, JOINT, Crowns, qmul, qaxis, qrot, qaxes, qmix } from './glacial-crown.js';
import { rng, hash, clamp, sat, mix, ss, TAU, mad, mul, dot, cross, sub, len, rotAxis } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, sqrt, floor, atan, atan2 } = Math;

// For the ring, the screw and the wall: height from afar and over somebody close by, and how far under it the spark hangs.
const HIGH = [17.6, 16.6, 14.6], NEAR = [14.4, 14.4, 12.8], HEART = [-7.7, -9.3, -7], REACH = 2.7; // REACH: how high the spark hangs while it lies open
const MID = (N - 1) / 2, FOOT = 2.7, HEAD = 7.4, TALL = 12.2, TURN = 1.04, WIDE = 17; // the screw: radius at its foot and head, height. The wall: radius of its bend
const CLAW = 7, FRINGE = 33, ROPES = [1, 4, 6, 8, 11], KNOTS = 12; // splinters behind the spark, icicles under the band; the plates the threads hang from, and the points of a thread
const X = 0, Y = 1, Z = 2, TILT = 3, ROLL = 4, OPEN = 5, GRIP = 6, SINK = 7; // what the springs carry: place of the ring, its lean, how far the blades stand out, how wide it is, how low the spark hangs
const DROP = 0.24, STAND = 0.7, HOME = 1.05, OVER = 6, SUNK = 0.38; // a flying blade: seconds of its fall, how long it stands in the ground and flies back, metres its point hangs over the mark, how much of it is driven in
const v3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

class Glacial {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 5, 19))); this.p = new Float64Array(8); this.v = new Float64Array(8); this.fresh = true; this.rot = st.sg > 1.5 ? PI / 2 : r() * TAU; this.rate = 0.1; this.hold = this.drive = this.swoop = this.kick = 0; this.mv = ''; this.rest = 0; this.lift = 0; this.probe = 0; this.close = 0; this.under = new Float64Array(9);
    this.blades = LONG.map((L, i) => ({ L, k: i - MID, r: 0, vr: 0, t: 0, vt: 0, drop: 0, gap: 0.08, long: 1, dy: r.range(-0.12, 0.12), ph: r() * TAU, om: mix(3.3, 2.1, (L - 4.4) / 5), fly: null }));
    this.threads = ROPES.map((on, i) => ({ i, on, b: r(), c: r(), q: new Float64Array(KNOTS * 3), rad: new Float32Array(KNOTS), w: new Float32Array(KNOTS), seed: r() * 9 + 0.1 }));
    this.gpu = { uBQ: new Float32Array(PARTS * 4), uBP: new Float32Array(PARTS * 4), uBX: new Float32Array(PARTS * 4), uSeeE: [0, 0, 1, 0], uHeart: [0, 0, 0, 0], uUpW: [0, 1, 0], uSeeH: 1, uCool: 0, uDark: 0, uFine: 1 };
  }
  // World direction of a local one, and back.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z]; }
  inn(p) { const B = this.B; return [p[0] * B[0] + p[1] * B[1] + p[2] * B[2], p[0] * B[3] + p[1] * B[4] + p[2] * B[5], -(p[0] * B[6] + p[1] * B[7] + p[2] * B[8])]; }
  // Place of a point of the ring's own space.
  on(p) { const q = qrot(this.q, p), S = this.p; return [S[X] + q[0], S[Y] + q[1], S[Z] + q[2]]; }
  // Springs: every pose flows into the next one. om: how eagerly, one number for each.
  go(to, om, dt) { const { p, v } = this; if (this.fresh) { this.fresh = false; for (let i = 0; i < 8; i++) p[i] = to[i]; return; } for (let n = 0; n < 2; n++) { const h = dt / 2; for (let i = 0; i < 8; i++) { const w = om[i]; v[i] = (v[i] + w * w * h * (to[i] - p[i])) / (1 + 2 * w * h + w * w * h * h); p[i] += v[i] * h; } } }
  // What an attack does to the body: hold brings it into the pose and lets go slowly, swoop carries it over the mark, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0, low = this.mv === 'low'; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; } this.hold = max(this.hold, ss(0, 0.7, w)); this.swoop = ss(0.68, 0.95, w); this.drive = this.mv === 'low' ? ss(0.6, 0.98, w) : 0; } else if (k > 0) { this.hold = this.swoop = 1; this.drive = low ? 1 : ss(0, 0.2, k); } else this.hold = max(0, this.hold - dt * 0.95); this.kick = k > 0 ? 1 : this.kick * exp(-2.2 * dt); this.rest += clamp((it.state === 'rest' || it.state === 'stun' ? 1 : 0) - this.rest, -dt * 1.2, dt * 1.6);
  }
  // It keeps clear of rising ground: the land under it is felt out one place at a time.
  clear(Q, it, dt, wide) { const n = (this.probe = (this.probe + 1) % 9), a = n * TAU / 8, r = n < 8 ? wide : 0, w = this.out(cos(a) * r, 0, sin(a) * r); this.under[n] = clamp(Q.fx.ground(it.pos[0] + w[0], it.pos[1] + w[1], it.pos[2] + w[2]), 0, 14); let m = 0; for (const h of this.under) m = max(m, h); this.lift += (m - this.lift) * (1 - exp(-1.5 * dt)); }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, O = Q.O, B = (this.B = Q.B), w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 2.6, st.age), live = (1 - ss(0.4, 1, D)) * ss(0, 1.4, st.age); this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const part = ss(0, 1, min(1, st.sg)), over = ss(0, 1, st.sg - 1), fr = st.sg % 1, burst = (this.burst = 4 * fr * (1 - fr)); this.act(it, dt);
    const h = this.hold, d = this.drive, sw = this.swoop, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), gyre = on('gyre'), rest = this.rest * (1 - h), V = this.inn(st.v);
    // how much of each shape there is: screw, wall, and the ring for what is left. The low sweep needs a ring, and so does the wall when it slams
    const hel = part * (1 - over) * (1 - low), cur = over * (1 - low) * (1 - slam), ring = 1 - hel - cur, by = T => T[0] * ring + T[1] * hel + T[2] * cur; this.hel = hel; this.cur = cur; this.clear(Q, it, dt, mix(RING, 12, cur));

    // ---- the pose. It sinks towards whoever comes close, so that the eye behind them still sees all of it; and once it has struck, the spark sinks to where light can reach it
    { const m = it.you, l = m ? hypot(m.foot[0] - it.pos[0], m.foot[1] - it.pos[1], m.foot[2] - it.pos[2]) : 99; this.close += (ss(36, 14, l) - this.close) * (1 - exp(-1.4 * dt)); }
    const high = mix(by(HIGH), by(NEAR), this.close), heart = by(HEART), to = [0.35 * sin(t * 0.43), high + this.lift + 0.35 * sin(t * 0.62) + 9 * (1 - born), 0.35 * cos(t * 0.37), clamp(V[2] * 0.05, -0.2, 0.2) * (1 - 0.6 * hel) + 0.03 * sin(t * 0.5), clamp(-V[0] * 0.05, -0.2, 0.2) * (1 - 0.6 * hel) + 0.03 * sin(t * 0.41 + 2), 0.06 + 0.02 * sin(t * 0.7) + 0.05 * hel + 0.3 * burst, 1 + 0.1 * burst, 0], om = [2, 2, 2, 1.7, 1.7, 3, 4, 3], set = (i, x, k) => { to[i] = mix(to[i], x, k); };
    if (rest > 0) { to[Y] -= 0.8 * rest; to[OPEN] += 0.3 * rest * (1 - 0.6 * hel); to[TILT] += 0.05 * rest; to[SINK] += max(0, high - 0.8 + heart - REACH) * rest; }
    if (gyre > 0) { to[Y] += 0.7 * gyre; to[OPEN] += 0.12 * gyre; }
    if (slam > 0) { set(Y, mix(high + 1.4, mix(12.6, 12, d), sw) + this.lift, slam); set(Z, mix(2.6, -6.5, sw), slam); set(X, 0, slam); set(TILT, mix(0.26, 0, sw) * (1 - 0.5 * hel), slam); set(ROLL, 0, slam); set(OPEN, mix(0.2, -0.03, sw), slam); set(GRIP, mix(1.04, mix(0.6, 0.82, hel), sw), slam); om[X] = om[Z] = om[GRIP] = om[TILT] = om[ROLL] = om[OPEN] = sw > 0 ? 15 : 4; om[Y] = sw > 0 ? 15 : 3.6; } // it rears back, swoops over the mark and lets its blades go
    if (low > 0) { set(Y, mix(11.5, 2.9, d) + this.lift, low); set(OPEN, mix(0.4, 1.46, d), low); set(TILT, 0, low); set(ROLL, 0, low); set(SINK, heart - 0.4, low * d); om[Y] = om[SINK] = om[OPEN] = d > 0 && (this.kick > 0.05 || it.wind > 0) ? 13 : 4; } // it falls and flattens into a wheel of blades at knee height
    this.go(to, om, dt); const S = this.p, q = (this.q = qmul(qaxis(1, 0, 0, S[TILT]), qaxis(0, 0, 1, S[ROLL])));
    { const free = 0.1 + 0.22 * hel + 0.25 * w + 1.5 * burst * (1 - over) + 0.8 * gyre + low * (0.8 + 1.5 * d + 5 * this.kick) + slam * hel * 5 * sw, back = PI / 2 + 0.05 * sin(t * 0.4) - this.rot, turn = atan2(sin(back), cos(back)), hold = over * (1 - low); this.rate += (mix(free, clamp(turn * 2.6, -3.4, 3.4), hold) - this.rate) * (1 - exp(-(d > 0 || hold > 0 ? 9 : 2.5) * dt)); this.rot += this.rate * dt; } // the middle of the wall stays behind the spark

    // ---- plates and blades
    const G = this.gpu, qB = qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)), glow = 0.3 + 0.22 * fx.night + 0.04 * sin(t * 1.3) + 0.45 * w + 0.4 * burst + 0.25 * rest; G.uCool = st.cool || D <= 0 ? 1 : 0; G.uDark = fx.night; G.uFine = this.lite ? 0 : 1; G.uUpW = [B[3], B[4], B[5]]; this.see(Q, it, fx);
    const put = (i, p, turn, x, y, z, b, size) => { const W = this.out(p[0], p[1], p[2]), u = qmul(qB, turn), j = i * 4; G.uBQ[j] = u[0]; G.uBQ[j + 1] = u[1]; G.uBQ[j + 2] = u[2]; G.uBQ[j + 3] = u[3]; G.uBP[j] = O[0] + W[0]; G.uBP[j + 1] = O[1] + W[1]; G.uBP[j + 2] = O[2] + W[2]; G.uBP[j + 3] = size; G.uBX[j] = x; G.uBX[j + 1] = y; G.uBX[j + 2] = z; G.uBX[j + 3] = b; };
    // how fast every joint is carried along, seen from the ring: the blades are dragged behind it
    const qi = [-q[0], -q[1], -q[2], q[3]], slip = qrot(qi, [V[0] + this.v[X], 0, V[2] + this.v[Z]]), poses = (this.poses = []), step = by([TAU / N, TURN, 0.172]), flat = low * d, E = qrot(qi, this.inn([-O[0], -O[1], -O[2]])), eye = atan2(E[2], E[0]); this.launch(it, O);
    for (let i = 0; i < N; i++) {
      const b = this.blades[i], { k } = b, u = i / (N - 1), e = abs(k) / MID, A = this.rot + k * step, c = cos(A), n = sin(A), Rh = mix(FOOT, HEAD, u), R = (RING * ring + Rh * hel) * S[GRIP] + WIDE * cur, off = D > 0 && !st.cool ? max(0, D * 1.5 - 0.1 - 0.65 * ((i * 5) % N) / N) : 0, wave = pow(0.5 + 0.5 * sin((cur > 0.5 ? abs(k) * 0.9 : A) - t * (0.9 + cur)), 6);
      const size = by([1, 0.24 + Rh / RING * 1.12, 1.16 - 0.3 * e]), rise = hel * (u - 0.5) * TALL + cur * (0.7 * e * e - 0.3 + 0.3 * e * sin(t * 0.9)), lean = hel * atan(TALL / (N - 1) / (Rh * TURN)) + cur * atan(1.4 * e / MID / (WIDE * 0.172)), half = k < 0 ? cur * PI : 0, m = cos(half); // on the wall the left half is turned about, so that both wings sweep outward
      const P = [c * R, rise + b.dy * (1 - hel) + 0.1 * sin(t * 0.8 - A * 2) + 1.3 * burst * sin(b.ph), n * R - (WIDE - 3.5) * cur], turn = qmul(qaxis(0, 1, 0, PI / 2 - A + half), qmul(qaxis(0, 0, 1, -lean), qaxis(1, 0, 0, -mix(0.3, 1, flat) * S[OPEN] * m)));
      const vr = slip[0] * c + slip[2] * n, vt = slip[0] * n - slip[2] * c + this.rate * R * 0.35 * (1 - cur), k2 = b.om * b.om, damp = 0.5 * b.om, tr = (clamp(vr * 0.05, -0.3, 0.3) + 0.022 * sin(t * 1.1 + b.ph) + cur * 0.1 * sin(t * 1.7 - abs(k) * 0.8)) * (1 - flat) - mix(0.7, 0, flat) * S[OPEN], tt = clamp(-vt * 0.05, -0.35, 0.35) * (1 - 0.6 * hel) + 0.022 * sin(t * 0.9 + b.ph * 2); for (let j = 0; j < 2; j++) { const g = dt / 2; b.vr += (k2 * (tr - b.r) - damp * b.vr) * g; b.r += b.vr * g; b.vt += (k2 * (tt - b.t) - damp * b.vt) * g; b.t += b.vt * g; }
      // length of the blade: as it is on the ring, where the one before the spark draws up; short on the screw, so that the sky shows between its turns; on the wall longest in the middle
      const part0 = 1 - 0.42 * ring * (1 - max(slam, low)) * ss(0.88, 0.985, cos(A - eye)), want0 = by([b.L * part0, 2.6 + 2.3 * u + 0.12 * (b.L - 7), 8.7 - 3.4 * pow(e, 1.2) + 0.2 * (b.L - 7)]), full = mix(want0, min(want0, 13.4 - RING), flat); b.long += (full / (b.L * size) - b.long) * (1 - exp(-9 * dt));
      const order = u, grow = ss(0.25 + 0.5 * order, 0.5 + 0.5 * order, born) * b.long, want = slam * d * max(0, S[Y] + P[1] - this.lift + JOINT[1] * size - b.L * size * b.long + 0.35), shake = w > 0.55 && slam > 0 ? 0.012 * sin(t * 71 + b.ph * 9) : 0; b.drop += (want - b.drop) * (1 - exp(-(want > b.drop || d > 0 && h === 1 && slam ? 26 : 2.6) * dt)); b.gap += (0.07 + 0.2 * wave + 0.16 * w + 0.4 * burst + 0.12 * rest - b.gap) * (1 - exp(-4 * dt));
      const swing = qmul(turn, qmul(qaxis(0, 0, 1, lean), qmul(qaxis(1, 0, 0, (b.r + shake) * m + off * (b.L > 7 ? 0.9 : -0.7)), qaxis(0, 0, 1, b.t * m + off * 0.5)))), H = plus(plus(P, qrot(turn, JOINT.map(v => v * size))), qrot(swing, [0, -b.gap - b.drop, 0])); H[1] -= off * off * 16;
      const o = { P: this.on(P), turn: qmul(q, turn), H: this.on(H), swing: qmul(q, swing), grow, wave, size, own: size, out: 0 }; if (b.fly) this.flight(b, o, it, dt, fx); poses.push(o);
    }
    CROWN.parts.forEach((b, i) => {
      const [r0, r1, r2, r3] = b.rnd, o = poses[b.i], l = this.blades[b.i], wear = sat(D * 1.75 - r0 * 0.6), fire = st.burn * (0.45 + 0.55 * r1), g = glow * (0.75 + 0.5 * r1) + 0.4 * o.wave + 0.35 * o.out; if (b.kind === 'plate') { put(i, [o.P[0], o.P[1] + D * D * 2 * (r2 - 0.3), o.P[2]], o.turn, max(wear, 1 - ss(0, 0.35, born)), g, 1, fire, o.own); return; }
      if (b.kind === 'blade') { put(i, o.H, o.swing, wear, g, max(0.02, o.grow), fire, o.size); return; } // the broken end floats under its gap, a little late and a little loose
      const y = b.top * o.grow, loose = 1 - o.out, wob = qmul(o.swing, qmul(qaxis(1, 0, 0, (0.6 * (l.r + mix(0.7, 0, flat) * S[OPEN]) + 0.03 * sin(t * 0.8 + l.ph)) * loose), qaxis(0, 0, 1, (0.5 * l.t + 0.035 * sin(t * 0.67 + r3 * 9)) * loose))), a = plus(o.H, qrot(o.swing, [0, (y - (0.18 + 0.1 * sin(t * 0.9 + l.ph) + 0.6 * w * (1 - slam)) * loose - 1.2 * burst - D * 2) * o.size, 0])), z = qrot(wob, [0, y * o.size, 0]); put(i, [a[0] - z[0], a[1] - z[1], a[2] - z[2]], wob, wear, g, max(0.02, o.grow), fire, o.size);
    });

    // ---- the spark on its threads, splinters, air
    const K = (this.K = this.on([0.25 * sin(t * 0.7), heart - S[SINK] + 0.22 * sin(t * 0.9), 0.25 * cos(t * 0.6) - 2.4 * cur])), kw = this.out(K[0], K[1], K[2]); G.uHeart[0] = O[0] + kw[0]; G.uHeart[1] = O[1] + kw[1]; G.uHeart[2] = O[2] + kw[2]; G.uSeeH = 1 - ss(0.05, 0.3, D); G.uHeart[3] = (0.75 + 0.5 * w + 0.4 * burst) * (1 - ss(0.1, 0.34, D)); Crowns.of(fx).add(G);
    this.strings(Q, st, dt, D, born, w); this.shards(Q, st, dt, D, born, w, burst); Q.spark(st, it, 1, K[0], K[1], -K[2], mix(4.8, 5.8, st.sg / 2) * (1 + 0.3 * burst + 0.2 * rest), sat(w * 0.55 + 0.4 * burst), D, 28);
    if (slam > 0 && d > 0.85 && !this.hit) { this.hit = 1; this.thud(Q, it, [0, 0.3, -6.5], 18, 8, 3.4); }
    this.air(Q, st, it, dt, live, D, w);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }

  // ---- its own attack. it.falls comes from the rules: marks {p, up, T, age, j, done, cut}. Every mark takes a blade out of the crown:
  // from the foot of the screw upward, from both ends of the wall towards the middle, or round the ring. One that is still out is left alone.
  launch(it, O) {
    if (!it.falls) return; for (const z of it.falls) { if (z.look) continue; z.look = 1; if (z.cut) continue; const s = it.stage, j = z.j, first = s > 1 ? (j > 11 ? MID : j & 1 ? N - 1 - (j >> 1) : j >> 1) : s > 0 ? j : (j + (this.first ??= 0)) % N; if (!s && j === 0) this.first = random() * N | 0; let b = null; for (let i = 0; i < N && !b; i++) { const q = this.blades[(first + i) % N]; if (!q.fly) b = q; } if (!b) continue; const f = tang([-O[0], -O[1], -O[2]], z.up), l = len(f) || 1; b.fly = { z, face: rotAxis(mul(f, 1 / l), z.up, (random() - 0.5) * 0.9), lean: (random() - 0.5) * 0.22, back: -1, at: null }; }
  }
  // From one turn to another. It keeps to the way round on which it began: half a turn apart, the shorter one may change on the way, and the blade would snap over.
  swivel(f, a, b, k) { const W = this.toW(), near = q => { const w = qmul(W, q), l = f.was; return abs(w[0] * l[0] + w[1] * l[1] + w[2] * l[2] + w[3] * l[3]); }; let q = qmix(a, b, k); if (f.was && k > 0.02 && k < 0.98 && abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) < 0.6) { const o = qmix(a, b, k, true); if (near(o) > near(q) + 1e-5) q = o; } f.was = qmul(W, q); return q; }
  // Carries a blade: out of its joint to a place high above the mark, straight down when the mark strikes, and home again.
  flight(b, o, it, dt, fx) {
    const f = b.fly, z = f.z, a = z.age, L = b.L, world = p => { const g = this.out(p[0], p[1], p[2]); return [it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2]]; }, face = this.inn(f.face), yaw = qaxis(0, 1, 0, atan2(face[0], face[2])), up = (k, q) => qmul(yaw, qmul(qaxis(1, 0, 0, q), qaxis(0, 0, 1, f.lean * k)));
    if (!z.cut && a > z.T - DROP) f.fell = true; // once it falls it comes down, even when the blow has been called off: then it hurts nobody
    if (f.back < 0 && (z.cut && !f.fell || a > z.T + STAND + 0.03 * z.j)) { f.back = 0; f.from = f.at || { p: world(o.H), q: qmul(this.toW(), o.swing), g: o.grow, s: o.size }; }
    if (f.back >= 0) { f.back += dt; const u = ss(0, 1, f.back / HOME); if (f.back >= HOME) { b.fly = null; b.gap = 0.8; return; } const c = f.from, p = this.inn(sub(c.p, it.pos)); o.H = v3(p, o.H, u); o.H[1] += 5 * sin(PI * u); o.swing = this.swivel(f, qmul(this.toB(), c.q), o.swing, u); o.grow = mix(c.g, o.grow, u); o.size = mix(c.s, o.size, u); o.out = 1 - u; return; }
    const spot = this.inn(sub(z.p, it.pos)), u = ss(0, 1, a / min(0.95, max(0.3, z.T - DROP - 0.1))), g = clamp((a - z.T + DROP) / DROP, 0, 1), s = max(0, a - z.T), tip = qrot(up(1, 0), [0, -L * (1 - 0.5 * SUNK), 0]), H = v3(o.H, [spot[0] - tip[0], spot[1] + OVER + L, spot[2] - tip[2]], u); H[1] += 2.5 * sin(PI * u); H[1] = mix(H[1], spot[1] + L * (1 - SUNK), g * g); const shiver = g >= 1 ? 0.07 * exp(-7 * s) * sin(s * 55) : 0.02 * sin(a * 40) * u;
    o.H = H; o.swing = this.swivel(f, o.swing, up(g, shiver), u); o.grow = mix(o.grow, 1, u); o.size = mix(o.size, 1, u); o.out = u; f.at = { p: world(H), q: qmul(this.toW(), o.swing), g: o.grow, s: o.size };
    if (g > 0 && g < 1 || a < 0.12) { const p = f.at.p, e = () => (random() - 0.5) * 2; fx.ember(p[0], p[1], p[2], e(), e(), e(), 0.04 + 0.05 * random(), 0.6 + 0.5 * random(), random() < 0.6 ? 1 : 3); }
    if (g >= 1 && !f.hit) { f.hit = true; if (z.cut) for (let i = 0; i < 5; i++) { const c = i / 5 * TAU, w = this.out(cos(c) * 2.5, 1, sin(c) * 2.5); fx.puff(z.p[0], z.p[1], z.p[2], w[0], w[1], w[2], 0.5, 1.6, 1.1, 0.6); } }
  }
  toW() { return qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)); } // turns of its own space in the world, and back
  toB() { const q = this.toW(); return [-q[0], -q[1], -q[2], q[3]]; }

  // Dust and glints thrown out from a ring of radius r round a place on the ground.
  thud(Q, it, p, n, v, r) { for (let i = 0; i < n; i++) { const a = (i + random()) / n * TAU, w = this.out(cos(a), 0, sin(a)), u = this.out(0, 1, 0), g = this.out(p[0] + cos(a) * r, p[1], p[2] + sin(a) * r), k = v * (0.6 + random()), at = [0, 1, 2].map(c => it.pos[c] + g[c]); Q.fx.puff(at[0], at[1], at[2], w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.8, 3, 1.5, 0.5); for (let e = 0; e < 3; e++) { const l = 3 + 7 * random(); Q.fx.ember(at[0], at[1], at[2], w[0] * k * 0.8 + u[0] * l, w[1] * k * 0.8 + u[1] * l, w[2] * k * 0.8 + u[2] * l, 0.04 + 0.06 * random(), 0.9 + random(), e ? 1 : 3); } } }
  // Threads of glass run from the band inward and meet over the spark, which hangs free below them.
  strings(Q, st, dt, D, born, w) {
    const fx = Q.fx, t = st.t, K = this.K; for (const l of this.threads) {
      if (this.lite && l.i % 2) continue; const o = this.poses[l.on], a = o.P, h = qrot(o.turn, [0.3, -0.35 * o.own, -0.15]), p0 = plus(a, h), c = [mix(K[0], p0[0], 0.34), mix(p0[1], K[1] + 1.4, 0.72) - 0.5 * l.c, mix(K[2], p0[2], 0.34)], end = [K[0], K[1] + 1.25, K[2]], side = atan2(p0[2] - K[2], p0[0] - K[0]);
      for (let j = 0; j < KNOTS; j++) { const u = j / (KNOTS - 1), v = 1 - u, coil = 0.3 * sin(PI * sat(u * 1.6 - 0.6)), an = side + u * 5, y = 0.12 * sin(t * 1.2 + j * 0.8 + l.b * 9) * sin(PI * u), p = [0, 1, 2].map(i => v * v * p0[i] + 2 * u * v * c[i] + u * u * end[i]); l.q.set(this.out(p[0] + cos(an) * coil, p[1] + y, p[2] + sin(an) * coil), j * 3); l.rad[j] = mix(0.22, 0.06, pow(u, 0.5)) * (0.8 + 0.4 * l.c) * mix(1, o.own, 0.5) * (l.on > MID ? 1 - this.hel : 1) * ss(0.3, 0.8, born); }
      limb(fx.vines, l.q, l.rad, KNOTS, Q.O, this.out(-sin(side), 0.12, cos(side)), l.seed, st.burn, u => sat(0.12 + 0.75 * u * u + 0.6 * w), (i, x, y, z, dx, dy, dz, n, r) => this.wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, sat(D * 1.75 - l.b * 0.5), dt)); }
  }
  // 0..1: how worn a piece of a thread is, below -2 where it is only thinned for the eye.
  wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, dis, dt) {
    let thin = 0; if (Q.see || l.w[i] > 0) { const h = Q.see ? Q.hides(x, y, z, dx, dy, dz, n / 2, r, 0.3) : 0; l.w[i] += clamp(h - l.w[i], -dt * 1.6, dt * 4); if (l.w[i] > 0.01 && l.w[i] > dis) { thin = 1; dis = l.w[i]; } } return thin ? -2 - dis : st.cool || st.D <= 0 ? -dis : dis;
  }
  // A niche of black splinters stands behind the spark, on the side away from the eye: so it shines out before snow as well. Thin ones hang under the band like icicles. The rest climb from the ground to the spark.
  shards(Q, st, dt, D, born, w, burst) {
    const { rn, t } = st, K = this.K, put = (i, p, d, n, L, W, T, cold, om, snap = 0) => Q.shard(st, i, 1, dt, p[0], p[1], -p[2], d[0], d[1], -d[2], n[0], n[1], -n[2], L, W, T, cold, sat(D * 1.75 - rn[i * 4] * 0.75), om, 0, snap), q = this.q;
    const E = this.inn([-Q.O[0], -Q.O[1], -Q.O[2]]), far = atan2(K[2] - E[2], K[0] - E[0]); for (let i = 0; i < CLAW; i++) { const v = i - (CLAW - 1) / 2, a = far + v * (0.38 + 0.08 * w + 0.12 * burst) + 0.05 * sin(t * 0.8 + i), c = cos(a), e = sin(a), side = abs(v) / 3, L = (4.6 - 1.7 * side + 0.7 * rn[i * 4 + 1]) * born, g = 0.12 + 0.3 * w * side, R = 1.35 + 0.5 * w + 0.5 * burst; put(i, plus(K, [c * R, 0.75 - 0.35 * side + 0.1 * sin(t * 1.3 + i * 2), e * R]), [c * -g, -1, e * -g], [c, -g, e], L, 0.95 - 0.12 * side, 0.3, 0.26 + 0.4 * w, 30); }
    for (let i = CLAW; i < FRINGE; i++) { const n = i - CLAW, j = i * 4, o = this.poses[n % N], x = (n < N ? -0.7 : 1.7) + 0.5 * (rn[j] - 0.5), L = (0.7 + 2.3 * rn[j + 1] * rn[j + 1]) * ss(0.4, 0.9, born) * o.own, dn = qrot(q, [0, -1, 0]), a = plus(o.P, qrot(o.turn, [x * o.own, -0.4 * o.own, -0.05])); put(i, plus(a, dn.map(v => v * L * 0.42)), dn, qrot(o.turn, [0, 0, 1]), L, 0.24 + 0.09 * L, 0.16 + 0.05 * L, 0.14 + 0.4 * w, 40); }
    for (let i = FRINGE; i < (this.lite ? 48 : 66); i++) { const j = i * 4, u = (rn[j] + t * (0.035 + 0.03 * rn[j + 1])) % 1, snap = u < st.u[i] ? 1 : 0, f = pow(u, 1.5), a = rn[j + 2] * TAU + u * 4.5 + t * 0.12, r = mix(1.2 + 3.8 * sqrt(rn[j + 3]), 0.7, f), z = t * (rn[j] - 0.5) * 1.6 + i; st.u[i] = u; put(i, [cos(a) * r + K[0] * u, mix(0.2, max(0.6, K[1] - 1), f), sin(a) * r + K[2] * u], [sin(z), 1.4, cos(z)], [cos(z), 0.2, -sin(z)], (0.14 + 0.36 * rn[j + 3] ** 3) * ss(0, 0.1, u) * ss(1, 0.88, u) * born, 0.06, 0.04, 0.35 + 0.5 * w, 5, snap); }
  }
  // Cold smoke spills over the band and runs down the blades until it is gone, high above the ground.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, C = this.lite ? 13 : 26, cloud = (p, size, age, seed, dens, k, rot, v) => { const g = this.out(p[0], p[1], p[2]), x = O[0] + g[0], y = O[1] + g[1], z = O[2] + g[2], lx = st.sx - x, ly = st.sy - y, lz = st.sz - z, d2 = lx * lx + ly * ly + lz * lz, l = k / (d2 * 0.16 + 1) / sqrt(d2 + 0.01), V = this.out(v[0], v[1], v[2]); fx.cloud(x, y, z, size, age, seed, dens, st.warm, lx * l, ly * l, lz * l, rot, V[0], V[1], V[2]); };
    for (let i = 0; i < C; i++) { const A = rn[i * 4], b = rn[i * 4 + 1], u = (i * 0.618 + t * (0.075 + 0.04 * A)) % 1, o = this.poses[i % N], a = plus(o.P, qrot(o.turn, [3 * (b - 0.5) * o.own, 0.6 * o.own, (-0.9 - 0.8 * b) * o.own])), L = this.blades[i % N].L * this.blades[i % N].long * o.own; a[1] -= (1.6 + 0.7 * L) * pow(u, 1.35); cloud(a, mix(1.7, 3, u) * (0.8 + 0.5 * b) * mix(1, o.own, 0.7), 0.16 + 0.55 * u + 0.3 * D, A * 9 + i, 0.5 * (1 - 0.35 * this.hel) * live * sat(u * 6) * sat((1 - u) * 2), 0.4 + st.flash * 3, i + t * 0.1 * (A - 0.5), [0, -4 * u, 0]); }
    for (let i = 0; i < 3; i++) { const A = rn[i * 4 + 3], a = i * 2.1 + t * 0.2; cloud([this.K[0] + cos(a) * 1.5, this.K[1] + 2.2 + 0.9 * A, this.K[2] + 0.8 + sin(a)], 1.4 + 0.6 * A, 0.45, A * 7 + i, 0.3 * live, 0.9 + st.flash * 3, i + t * 0.06, [0, 0, 0]); }
    const from = o => { const L = 6 * o.grow * o.size, p = plus(o.H, qrot(o.swing, [0, -L * random(), 0])), g = this.out(p[0], p[1], p[2]); return [it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2]]; };
    st.emit += dt * 8 * (1 - 0.6 * st.lod) * live; while (st.emit > 1) { st.emit--; const p = from(this.poses[random() * N | 0]), e = () => (random() - 0.5) * 0.8, u = this.out(0, -1, 0); fx.ember(p[0], p[1], p[2], e() + u[0], e() + u[1], e() + u[2], 0.035 + 0.04 * random(), 2 + 2 * random(), random() < 0.5 ? 1 : 3); if (random() < 0.4) { const a = random() * TAU, r = 1 + 6 * random(), f = this.out(cos(a) * r, 0.15, sin(a) * r), v = this.out(-sin(a) * 1.5, 2.5 + 2 * random(), cos(a) * 1.5); fx.ember(it.pos[0] + f[0], it.pos[1] + f[1], it.pos[2] + f[2], v[0], v[1], v[2], 0.03 + 0.03 * random(), 2.5 + 2 * random(), 1); } }
    fx.patch(O[0], O[1], O[2], 11, rn[1] * 9, 0, rn[2] * 9, 0.42 * live, st.up, 0); const hot = (st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60; if (hot || this.burst > 0.1 && random() < dt * 90) { const p = from(this.poses[random() * N | 0]), e = () => (random() - 0.5) * 8; fx.ember(p[0], p[1], p[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), hot ? 0 : 1); }
  }
}

/* ---------- its rules ---------- */
// The falling spiral: blades at each stage and seconds between them, radius of a mark, damage, how far from its middle a spiral begins, metres between its marks and between its turns, and how long it takes to be drawn.
export const GYRE = { n: [9, 12, 13], few: [6, 7, 7], gap: [0.17, 0.125, 0.2], r: 2, dmg: 9, near: 4.1, step: 4.2, turn: 7.2, draw: 0.5 };
// Its places as [angle, radius, the one before it on its arm], in the order in which they are struck. 0: it unrolls from the middle. 1: it winds inward. 2: two arms wind inward at once.
export function coil(n, stage) {
  const arm = (m, a, grow) => { let r = GYRE.near; return Array.from({ length: m }, () => { const p = [a, r], d = GYRE.step / hypot(r, grow); a += d; r += grow * d; return p; }); }; if (stage < 2) { const L = [[0, 0], ...arm(n - 1, 0, GYRE.turn / TAU)]; L[0][0] = L[1][0]; return (stage ? L.reverse() : L).map(([a, r], j) => [a, r, j - 1]); }
  const m = (n - 1) / 2, A = arm(m, 0, GYRE.turn / PI).reverse(), L = A.flatMap(([a, r], i) => [[a, r, 2 * i - 2], [a + PI, r, 2 * i - 1]]); return [...L, [A[m - 1][0], 0, 2 * m - 2]];
}
// The marks appear one after another along the spiral; every one is a mark of its own, with its own clock, and lives until it strikes or is called off.
function lay(A, e) {
  const g = e.gyre; while (g && g.made < g.at.length && e.t >= g.made / g.at.length * GYRE.draw) {
    const j = g.made++, [a, r, k] = g.at[j], place = (a, r) => A.ground(mad(mad(g.c, g.x, cos(a) * r), g.y, sin(a) * r)), from = g.at[k], z = { p: place(a, r), up: g.up, r: GYRE.r, t: 0, T: e.windT + (e.stage > 1 && g.at.length > 1 ? j >> 1 : j) * g.gap - e.t, by: e, n: GYRE.dmg, fall: true, gyre: true, j, age: 0, done: false, paint: mark };
    if (from) z.way = Array.from({ length: 7 }, (_, i) => { const u = i / 6; return mad(place(mix(from[0], a, u), mix(from[1], r, u)), g.up, 0.12); }); A.zones.push(z); (e.falls ||= []).push(z);
  }
}
// A mark: the shadow of the blade that hangs above it, darker and darker, in a torn ring with a cold edge; a line on the snow joins it to the one before it.
function mark(look, z, k, on, fence) {
  const fx = look.fx, c = fx.c, up = z.up, n = fx.night || 0, X = z.p[0] - c[0], Y = z.p[1] - c[1], Z = z.p[2] - c[2], q = ss(1.3, 0.05, z.T - z.t), cold = (0.7 + 1.6 * q) * (1 + 1.3 * n);
  fence(1, 0.13 + 0.3 * q, cold, on, 0.25); for (let i = 0; i < 2; i++) fx.patch(X, Y, Z, z.r * (i ? 1.1 : 1.5), z.j * 0.37 + i, 0, z.j * 0.71, (0.4 + 0.55 * q) * on, up, 0); fx.patch(X, Y, Z, z.r + 1.6, 0.38, 0.5, 1, mix(0.12 + 0.5 * q, 0.6 + 1.7 * q, n) * on, up, 2 + z.r * mix(1.5, 1, q)); fx.glow(X + up[0] * 0.4, Y + up[1] * 0.4, Z + up[2] * 0.4, 0.5 + 1.1 * q, 1, z.j, 1, 0.6, 0, on * (0.12 + 0.8 * q));
  const W = z.way; if (W) for (let i = 0; i < W.length; i++) { const a = W[max(0, i - 1)], b = W[min(W.length - 1, i + 1)], s = cross(sub(b, a), up), l = 1 / (len(s) || 1), u = i / (W.length - 1); fx.pt(W[i][0] - c[0], W[i][1] - c[1], W[i][2] - c[2], 0.26, s[0] * l, s[1] * l, s[2] * l, 0.25 * abs(2 * u - 1), cold * 0.8, 0, 0, 0.9 * on, z.j * 1.3, 2, 5, i < W.length - 1 ? 1 : 0); }
}
const gyre = {
  wind: 1.5, strike: 1.45, over: 0.75, hint: 'Blades fall along a spiral: cross it where they have fallen already',
  // One of the inner places lies where the traveller is about to be, the middle of the spiral between them and the warden: there the eye behind them sees it
  start(A, e, to) {
    const m = A.me, few = A.setting === 'light', at = coil((few ? GYRE.few : GYRE.n)[e.stage], e.stage), v = tang(m.vel, m.up), l = len(v), here = mad(m.foot, v, l > 0 ? min(0.55, 4 / l) : 0), [a, r] = [...at].sort((p, q) => p[1] - q[1])[2 + floor(A.r() * 3)], turn = A.r.sign(), out = level(rotAxis(to, m.up, A.r.range(-0.5, 0.5)), m.up), x = rotAxis(out, m.up, -turn * a);
    e.gyre = { at, made: 0, gap: GYRE.gap[e.stage] * (few ? 1.4 : 1), c: mad(here, out, -r), up: [...m.up], x, y: mul(cross(m.up, x), turn) }; lay(A, e);
  },
  during(A, e) { lay(A, e); }
};
export const glacial = {
  ...COMMON, Look: Glacial, moves: { slam: COMMON.moves.slam, low: COMMON.moves.low, gyre },
  pick(A, e, l) { if (l > 34) return null; if (l > 14) return 'gyre'; const q = A.r(); return q < 0.42 ? 'gyre' : q < 0.74 || e.stage < 1 ? 'slam' : 'low'; },
  // nothing of it reaches the ground, so nothing stands in the way: one can walk through under it. Light strikes the blades that hang nearest
  skirt: () => 0, size: e => ({ r: [8, 7, 8][e.stage], h: 22 }),
  eye: e => ({ r: 3, h: 8, aim: 8, top: [13, 16, 12][e.stage], mark: [18.5, 25, 18.5][e.stage] }),
  // it never stands still, and it stays where the eye behind the traveller sees all of it: some way off, and not with the lantern at the traveller's back
  move(A, e, h, want, to, l) {
    if (e.state !== 'circle' || l > 24) return want; const on = dot(want, to), side = cross(e.up, to), L = A.hold && A.hold.L; if (l < 13.5 && on > 0) want = mad(want, to, -on); if (l < 12 && !(L && len(tang(sub(e.pos, L.p), e.up)) > 26)) want = mad(want, to, -2.8 * ss(12, 8.5, l));
    let s = 1.3 * sin(A.time * 0.37 + (e.seed || 0) % 7); if (L) { const v = tang(sub(L.p, A.me.foot), e.up), n = len(v) || 1, k = ss(17, 11, n) * ss(0.35, 0.8, dot(v, to) / n); s = mix(s, dot(v, side) >= 0 ? 2.6 : -2.6, k); } return mad(want, side, s);
  },
  // Marks count their own time, whatever it does next, because its blades still stand and fly home when they have struck. One that has left the rules before its time was called off.
  tick(A, e, h) { e.you = A.me; if (!e.falls) return; for (const z of e.falls) { z.age += h; if (!z.done && !z.cut && !A.zones.includes(z)) { if (z.t >= z.T) z.done = true; else z.cut = true; } } if (e.falls.length && e.falls[0].age > e.falls[0].T + 4) e.falls = e.falls.filter(z => z.age < z.T + 4); }
};
