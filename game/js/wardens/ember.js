// The warden of the ember worlds: a cracked bell of black glass on four short legs of basalt, with dark smoke pouring from its rim and the cold
// spark for a clapper. The first shell gone, the bell bursts and its sherds stand round the clapper like a blown husk. The second gone, it tips
// over: the mouth turns to the traveller, and the legs climb over its back. It tolls, and rings roll out over the ground that must be jumped.
// First its look, then its rules; index.js says how both are asked for. ember-bell.js holds the mesh.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground where it stands.
import { limb } from './tubes.js';
import { COMMON, tang } from './common.js';
import { BELL, PARTS, LIP, LEG, Bells, qmul, qaxis, qrot, qup, qaxes } from './ember-bell.js';
import { rng, hash, clamp, sat, mix, ss, TAU, sub, mad, len, rotAxis, anyPerp } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const HEART = 6, HANG = 11.6; // heights in the bell: the point it turns about, and where the clapper hangs
const CAGE = 8, CROWN = 26, ROPE = 9, one = () => 0;
const X = 0, Y = 1, Z = 2, TILT = 3, ROLL = 4, YAW = 5, OPEN = 6, KX = 7, KY = 8, KZ = 9; // what the springs carry: heart of the bell, its turns, how far it stands open, the clapper
const v3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

class Ember {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 17 + 3, 41))), strand = (m, o) => ({ m, q: new Float64Array(m * 3), rad: new Float32Array(m), w: new Float32Array(m), seed: r() * 9 + 0.1, a: r(), b: r(), ...o });
    this.p = new Float64Array(10); this.v = new Float64Array(10); this.fresh = true; this.feet = [null, null, null, null]; this.step = -1; this.hold = this.drive = this.kick = this.spin = 0; this.mv = ''; this.ring = 0; this.hum = 0; this.rung = null; this.sway = 0;
    this.rope = Array.from({ length: 3 }, (_, i) => strand(ROPE, { ph: i / 3 * TAU })); this.ears = Array.from({ length: 6 }, (_, i) => strand(7, { ph: i / 6 * TAU + r.range(-0.2, 0.2), H: [4.2, 2.8, 4.9, 3.2, 3.8, 2.6][i], cut: [1, 0.62, 1, 1, 0.5, 1][i], R: r.range(0.44, 0.58) }));
    this.gpu = { uBQ: new Float32Array(PARTS * 4), uBP: new Float32Array(PARTS * 4), uBX: new Float32Array(PARTS * 4), uSeeE: [0, 0, 1, 0], uCool: 0, uRing: 0, uDark: 0 };
  }
  // World direction of a local one, and back.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z]; }
  inn(p) { const B = this.B; return [p[0] * B[0] + p[1] * B[1] + p[2] * B[2], p[0] * B[3] + p[1] * B[4] + p[2] * B[5], -(p[0] * B[6] + p[1] * B[7] + p[2] * B[8])]; }
  // Place of a point of the bell.
  on(p) { const q = qrot(this.q, p), T = this.T; return [T[0] + q[0], T[1] + q[1], T[2] + q[2]]; }
  // Springs: every pose flows into the next one. om: how eagerly, one number for each.
  go(to, om, dt) { const { p, v } = this; if (this.fresh) { this.fresh = false; for (let i = 0; i < 10; i++) p[i] = to[i]; return; } for (let n = 0; n < 2; n++) { const h = dt / 2; for (let i = 0; i < 10; i++) { const w = om[i]; v[i] = (v[i] + w * w * h * (to[i] - p[i])) / (1 + 2 * w * h + w * w * h * h); p[i] += v[i] * h; } } }

  // Four feet, planted in the world. Those that stand cross-wise lift together when the body has moved on.
  walk(Q, st, it, dt) {
    const B = Q.B, F = this.feet, { part, over } = this, far0 = mix(1.5, 2.2, over); let up = [0, 0]; for (let i = 0; i < 4; i++) {
      const sx = i & 1 ? 1 : -1, back = i > 1, X1 = sx * mix(mix(3.7, 5.3, part), back ? 10.2 : 11.6, over), Z1 = mix((back ? 1 : -1) * mix(3.5, 5, part), back ? 11.5 : -1.6, over), w = this.out(X1, 0, Z1), aim = c => it.pos[c] + w[c] + clamp(st.v[c] * 0.55, -1.8, 1.8), place = () => { const q = [aim(0), aim(1), aim(2)], h = Q.fx.ground(q[0], q[1], q[2]); return q.map((x, c) => x + B[3 + c] * h); };
      let f = F[i]; if (!f) { const p = place(); f = F[i] = { a: p, b: p, k: 1, o: [0, 0, 0], up: 0 }; } const far = hypot(f.b[0] - aim(0), f.b[1] - aim(1), f.b[2] - aim(2)), pair = F[3 - i];
      const others = F.some((g, j) => g && j !== i && j !== 3 - i && g.k < 0.92); if (f.k >= 1 && !others && far > far0 * (pair && pair.k < 0.3 ? 0.45 : 1) && this.hold < 0.02) { f.a = f.b; f.b = place(); f.k = 0; }
      if (f.k < 1) { f.k = min(1, f.k + dt / mix(0.5, 0.62, over)); if (f.k >= 1) { this.sway += (sx * 0.02); if (st.lod < 0.8) this.thud(Q, f.b, 5, 2.4, 0.8); } } const e = ss(0, 1, f.k), a = f.a, b = f.b; f.o = this.inn([mix(a[0], b[0], e) - it.pos[0], mix(a[1], b[1], e) - it.pos[1], mix(a[2], b[2], e) - it.pos[2]]); f.up = sin(PI * pow(e, 0.8)); f.o[1] += f.up * mix(1.3, 2.4, over); up[i & 1] += f.up;
    } this.lift = up;
  }
  // Dust and glints thrown out from a place in the world.
  thud(Q, p, n, v, s = 1) { for (let i = 0; i < n; i++) { const a = random() * TAU, w = this.out(cos(a), 0, sin(a)), u = this.out(0, 1, 0), k = v * (0.6 + random()); Q.fx.puff(p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s, w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.6 * s, 2.4 * s, 1.6, 0.55); Q.fx.ember(p[0], p[1], p[2], w[0] * k * 1.4 + u[0] * 3, w[1] * k * 1.4 + u[1] * 3, w[2] * k * 1.4 + u[2] * 3, 0.04 + 0.05 * random(), 1 + random(), i % 3 ? 3 : 1); } }

  // What an attack does to the body: hold brings it into the pose and lets go slowly, drive says how far the blow has come down.
  act(st, it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; this.side = random() < 0.5 ? 1 : -1; } this.hold = max(this.hold, ss(0, 0.7, w)); this.drive = 0; this.spin = 0.45 * ss(0.82, 1, w); } else if (k > 0) { this.hold = 1; this.drive = ss(0, this.mv === 'slam' ? 0.2 : 0.3, k); this.spin = 0.45 + 0.55 * ss(0, 0.5, k); } else this.hold = max(0, this.hold - dt * (this.mv === 'toll' ? 0.8 : 1.15)); this.kick = k > 0 ? 1 : this.kick * exp(-2.4 * dt);
  }
  // Where the clapper stands in its swing: -1 at the back of the lip, 1 at the front. it.tolls: the rings of its rules, {t, T, cut}.
  toll(Q, it, dt) {
    const L = it.tolls; this.ring *= exp(-5 * dt); this.hum *= exp(-0.9 * dt); let a = 0, busy = 0; if (L && L.length && !L[0].cut) {
      const n = L.findIndex(z => z.t < z.T), last = n < 0 ? L.length - 1 : n - 1; if (n === 0) { const z = L[0], g = z.T - z.t; busy = ss(0, 0.5, z.t); a = g > 0.26 ? -1.15 * ss(0, 1, (z.t) / max(0.3, z.T - 0.34)) : mix(-1.15, 1, ((0.26 - g) / 0.26) ** 1.6); } else { const z = L[last], s = last % 2 ? -1 : 1, q = z.t - z.T; if (n > 0) { a = s * cos(PI * sat(q / (L[n].T - z.T)) ** 1.35); busy = 1; } else { a = s * cos(q * 2.7) * exp(-q * 0.75); busy = exp(-q * 0.8); } if (this.rung !== z) { this.rung = z; if (q < 0.3) { this.ring = 1; this.hum = 1; this.jolt = s; const p = this.on([0, 0.4, -s * 6.2]), w = this.out(...p); for (let i = 0; i < 26; i++) { const e = () => (random() - 0.5) * 13; Q.fx.ember(it.pos[0] + w[0], it.pos[1] + w[1], it.pos[2] + w[2], e(), e() + 2, e(), 0.05 + 0.06 * random(), 0.6 + 0.8 * random(), 1); } } } }
    } this.busy = busy; return a;
  }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, rn = st.rn, O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 2, st.age), live = (1 - ss(0.4, 1, D)) * ss(0, 1.2, st.age); this.B = Q.B; this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const part = (this.part = ss(0, 1, min(1, st.sg))), over = (this.over = ss(0, 1, st.sg - 1)), fr = st.sg % 1, burst = (this.burst = 4 * fr * (1 - fr)); this.act(st, it, dt); this.walk(Q, st, it, dt); const swing = this.toll(Q, it, dt);
    const h = this.hold, d = this.drive, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), toll = this.busy, [lu, ru] = this.lift;

    // ---- the pose
    const to = [0, mix(10.4, 11.7, part) + 0.18 * sin(t * 0.9), 0, 0.05 * sin(t * 0.55), 0.045 * sin(t * 0.7 + 1) + (lu - ru) * 0.05 + this.sway, 0, mix(mix(0.09, 1, part), 0.24, over) + 0.9 * burst, 0, 0, 0], om = [5, 5, 5, 4.5, 4.5, 4, 3, 9, 9, 9], set = (i, x, k) => { to[i] = mix(to[i], x, k); }; this.sway *= exp(-2 * dt);
    if (over > 0) { set(Y, 9.3 + 0.25 * sin(t * 0.9), over); set(Z, 3.9, over); set(TILT, 1.25 + 0.05 * sin(t * 0.7), over); }
    to[Y] -= 0.22 * (lu + ru); to[Y] -= 9 * (1 - born); to[Y] += 1.6 * burst * (1 - over);
    if (slam > 0) { set(Y, mix(mix(13.4, 14.6, over), 6.2, d), slam); set(Z, mix(2, -6.5, d), slam); set(TILT, mix(mix(0.55, 0.95, over), 0, d), slam); set(OPEN, part * mix(1.2, 0.15, d), slam); if (d > 0) om[X] = om[Y] = om[Z] = om[TILT] = 15; }
    if (low > 0) { to[Y] -= mix(1.6, 0.4, over) * low; to[TILT] += mix(0.22, -0.1, over) * low; to[YAW] -= (this.spin - 0.5) * 0.7 * low; }
    if (rain > 0) { to[Y] += (d > 0 ? 1.9 * this.kick : -2.4 * (1 - over)) * rain; to[TILT] += mix(0, -0.45, over) * rain; to[ROLL] += 0.03 * sin(t * 37) * rain * (1 - d); to[OPEN] += 0.35 * rain; om[Y] = d > 0 ? 13 : 5; }
    if (toll > 0) { to[TILT] += toll * (mix(0.16, 0.06, over) - swing * mix(0.2, 0.13, over)); to[Z] += toll * swing * mix(0.5, -1.2, over); to[Y] += toll * 0.5 * (1 - over); om[TILT] = om[Z] = 9; }
    const S = this.p, body = i => S[i]; this.go(to, om, dt); const q = (this.q = qmul(qaxis(0, 1, 0, body(YAW)), qmul(qaxis(1, 0, 0, body(TILT)), qaxis(0, 0, 1, body(ROLL))))), c = qrot(q, [0, HEART, 0]); this.T = [body(X) - c[0], body(Y) - c[1], body(Z) - c[2]];

    // ---- the clapper: it hangs from the crown, strikes the lip when it tolls, and lashes out over the ground
    { const a = swing * 0.5, L = mix(mix(12.7, 11.2, part), 8.2, over); let k = [0.35 * sin(t * 0.8) * (1 - over), HANG - L * cos(a), -L * sin(a) + 0.3 * cos(t * 0.65)]; if (over > 0) k = v3(k, [0.3 * sin(t * 0.8), 3.4 + 0.5 * sin(t * 0.6) - 1.8 * abs(swing), swing * 5.2], over); let g = this.on(k); const quick = toll > 0.1 ? 26 : 8; if (low > 0) { const th = mix(1.7, -1.7, this.spin) * (this.side || 1), R = 3 + 9.6 * low; g = v3(g, [sin(th) * R, 1.15 + 1.4 * (1 - low), -cos(th) * R], low); } if (slam > 0) g = v3(g, this.on([0, 2.5, 0]), slam); const e = 1 - exp(-(low > 0 ? 18 : quick) * dt); if (!this.knob) this.knob = g; else this.knob = v3(this.knob, g, e); }

    // ---- the sherds
    const G = this.gpu, qB = qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)), open = body(OPEN), glow = 0.16 + 0.14 * fx.night + 0.05 * sin(t * 1.3) + 0.1 * part + 0.5 * w + 0.5 * burst + 0.6 * this.hum, burnt = st.burn; G.uCool = st.cool || D <= 0 ? 1 : 0; G.uRing = this.ring; G.uDark = fx.night; this.see(Q, it, fx, dt);
    const put = (i, P, turn, x, y, z, b) => { const p = this.out(P[0], P[1], P[2]), u = qmul(qB, turn), j = i * 4; G.uBQ[j] = u[0]; G.uBQ[j + 1] = u[1]; G.uBQ[j + 2] = u[2]; G.uBQ[j + 3] = u[3]; G.uBP[j] = O[0] + p[0]; G.uBP[j + 1] = O[1] + p[1]; G.uBP[j + 2] = O[2] + p[2]; G.uBX[j] = x; G.uBX[j + 1] = y; G.uBX[j + 2] = z; G.uBX[j + 3] = b; };
    this.legs = []; BELL.parts.forEach((b, i) => {
      const [r0, r1, r2, r3] = b.rnd, wear = sat(D * 1.75 - r0 * 0.6), fire = burnt * (0.45 + 0.55 * r1); if (b.kind === 'leg') { this.legs.push([i, b, wear, fire]); return; }
      const lid = b.kind === 'lid', low0 = b.row === 0 ? 1 : b.row === 1 ? 0.62 : 0.2, o = open * low0 * (0.55 + 0.9 * r2), fl = sin(t * (0.5 + 0.5 * r1) + r0 * 9), tan = [-sin(b.a), 0, cos(b.a)], shake = this.ring * 0.1 * sin(t * 95 + r3 * 20) + rain * (1 - d) * 0.05 * sin(t * 60 + r3 * 20), far = o * (3.3 + 0.4 * fl) + shake + D * (1 + 2.5 * r1) + 1.4 * burst * low0, rise = lid ? 0.5 * open + D * 2 + rain * d * 1.4 * this.kick : open * (r3 - 0.3) * 2.6 * low0 + 0.12 * fl * open;
      const turn = lid ? qaxis(1, 0, 0.4, 0.12 * open) : qmul(qaxis(...tan, o * (0.42 + 0.34 * r3) + 0.04 * fl * open + shake * 0.12 + D * (r2 - 0.3)), qaxis(b.n[0], b.n[1], b.n[2], (r1 - 0.5) * 0.5 * o)), P = [b.pivot[0] + b.n[0] * far, b.pivot[1] + (lid ? rise : b.n[1] * far + rise), b.pivot[2] + b.n[2] * far], full = qmul(q, turn), v = qrot(full, b.pivot), W = this.on(P); put(i, [W[0] - v[0], W[1] - v[1], W[2] - v[2]], full, wear, glow * (0.7 + 0.6 * r1), 1, fire);
    });
    this.stand(put, glow); Bells.of(fx).add(G);

    // ---- rope, spark and cage; the ears of the crown; splinters
    const lens = l => (i, x, y, z, dx, dy, dz, n, r) => this.wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, sat(D * 1.75 - l.a * 0.5), dt), K = this.knob, top = this.on([0, HANG, 0]), mid = this.on([0, mix(low > 0 ? mix(3, -0.6, low) : 3, 7, over), 0]), ref = this.out(1, 0.1, 0.2);
    for (const l of this.rope) { for (let j = 0; j < ROPE; j++) { const u = j / (ROPE - 1), a = (1 - u) ** 2, b = 2 * u * (1 - u), e = u * u, an = l.ph + u * 9 + t * 0.2, rr = 0.24 + 0.5 * pow(u, 6); const p = this.out(top[0] * a + mid[0] * b + K[0] * e + cos(an) * rr, top[1] * a + mid[1] * b + K[1] * e + 0.7 * u, top[2] * a + mid[2] * b + K[2] * e + sin(an) * rr); l.q.set(p, j * 3); l.rad[j] = (0.2 + 0.08 * l.b) * born; } limb(fx.vines, l.q, l.rad, ROPE, O, ref, l.seed, burnt, () => sat(0.25 + 0.6 * w + this.hum * 0.5), lens(l)); }
    const crown = open * 0.5 + D * 2; for (const l of this.ears) { for (let j = 0; j < 7; j++) { const u = j / 6 * l.cut, a = l.ph + (u - 0.5) * 1.15, r = 1.5 + 1.15 * sin(PI * u) + 0.15 * sin(j * 2.3 + l.a * 9), p = this.on([cos(a) * r, 12.7 + crown + l.H * pow(sin(PI * u), 0.8) + 0.12 * sin(j * 3 + l.b * 9), sin(a) * r]); l.q.set(this.out(p[0], p[1], p[2]), j * 3); l.rad[j] = l.R * (1 - 0.25 * sin(PI * u)) * (l.cut < 1 ? 1.1 - 0.85 * j / 6 : 1) * born; } limb(fx.tubes, l.q, l.rad, 7, O, this.out(0.3, 0.2, 1), l.seed, burnt, one, lens(l)); }
    this.shards(Q, st, dt, D, born, w, burst, rain, crown); Q.spark(st, it, 1, K[0], K[1], -K[2], mix(3.4, 5, st.sg / 2) * (1 + 0.3 * burst + 0.5 * this.ring), sat(w * 0.8 + 0.4 * burst + 0.6 * this.ring), D, mix(24, 30, over));
    if (this.mv === 'slam' && d > 0.85 && !this.hit) { this.hit = 1; this.ring = 0.7; const p = this.out(0, 0.3, -6.5); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 18, 8, 1.6); }
    this.air(Q, st, it, dt, live, D, w);
  }
  // Glass that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx, dt) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }

  // The legs: from the hip in the bell over a knee to the foot. Inside the mouth at first; once the bell has tipped over they climb over its back.
  stand(put, glow) {
    const { part, over, feet } = this; for (const [i, b, wear, fire] of this.legs) {
      const L = b.leg, sx = L & 1 ? 1 : -1, back = L > 1 ? 1 : -1, f = feet[L], hip = this.on(v3([sx * 2.1, 3.6, back * 2.1], [sx * 4.3, back > 0 ? 10.2 : 6.4, back > 0 ? -1.2 : -2.4], over)), ank = [f.o[0], f.o[1] + 1.1, f.o[2]], m = v3(hip, ank, 0.5), wide = hypot(ank[0], ank[2]) || 1, bend = mix(mix(0.15, 1.1, part), 0.6, over), knee = [m[0] + ank[0] / wide * bend, m[1] + mix(mix(0, 1.1, part), back > 0 ? 7 : 10.4, over), m[2] + ank[2] / wide * bend * (1 - over) + over * (back > 0 ? 0 : 1.2)];
      const bone = (a, c, k = 1) => { const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; put(i, a, qup(d), wear, glow * 0.7, k * hypot(d[0], d[1], d[2]) / LEG, fire); }; if (b.seg === 0) bone(hip, knee, -1); else if (b.seg === 1) bone(knee, ank); else put(i, f.o, qmul(qaxis(ank[2], 0, -ank[0], -0.25 * f.up), qaxis(0, 1, 0, L * 1.7)), wear, glow * 0.6, 1, fire);
    }
  }
  // 0..1: how worn a piece of a limb is, below -2 where it is only thinned for the eye.
  wear(Q, st, l, i, x, y, z, dx, dy, dz, n, r, dis, dt) {
    let thin = 0; if (Q.see || l.w[i] > 0) { const h = Q.see ? Q.hides(x, y, z, dx, dy, dz, n / 2, r, 0.3) : 0; l.w[i] += clamp(h - l.w[i], -dt * 1.6, dt * 4); if (l.w[i] > 0.01 && l.w[i] > dis) { thin = 1; dis = l.w[i]; } } return thin ? -2 - dis : st.cool || st.D <= 0 ? -dis : dis;
  }
  // Blades close round the spark like a bud. Teeth stand on the crown. The rest are splinters that hang in the air about it, and fly up with the rain.
  shards(Q, st, dt, D, born, w, burst, rain, crown) {
    const { rn, t } = st, K = this.knob, over = this.over, put = (i, p, d, n, L, W, T, cold, om) => Q.shard(st, i, 1, dt, p[0], p[1], -p[2], d[0], d[1], -d[2], n[0], n[1], -n[2], L, W, T, cold, sat(D * 1.75 - rn[i * 4] * 0.75), om), down = v3([0, -1, 0], qrot(this.q, [0, -1, 0]), over), qd = qup(down);
    for (let i = 0; i < CAGE; i++) { const a = i / CAGE * TAU + t * 0.25, big = i % 2, ca = cos(a), sa = sin(a), g = 0.32 + 0.25 * w + 0.5 * burst, R = 1.05 + 0.3 * big + 0.5 * w, off = qrot(qd, [ca * R, big ? 0.5 : -0.35, sa * R]), dir = qrot(qd, [ca * -g, 1, sa * -g]), nn = qrot(qd, [ca, g, sa]); put(i, [K[0] + off[0], K[1] + off[1], K[2] + off[2]], dir, nn, (big ? 3.6 : 2.4) * born, 0.5, 0.3, 0.4 + 0.5 * w + 0.4 * this.ring, 34); }
    for (let i = CAGE; i < CROWN; i++) { const n = i - CAGE, a = n / (CROWN - CAGE) * TAU + rn[i * 4] * 0.3, L = (1.1 + 2.3 * rn[i * 4 + 1] * rn[i * 4 + 1]) * born, r = 3.15 + 0.3 * rn[i * 4 + 2], lean = 0.35 + 0.5 * rn[i * 4 + 3], y = 12.55 + crown, d = qrot(this.q, [cos(a) * lean, 1, sin(a) * lean]), p = this.on([cos(a) * (r + lean * L * 0.35), y + L * 0.36, sin(a) * (r + lean * L * 0.35)]); put(i, p, d, qrot(this.q, [cos(a), -lean, sin(a)]), L, 0.5 + 0.22 * L, 0.36 + 0.1 * L, 0.1 + 0.4 * w, 30); }
    for (let i = CROWN; i < st.N; i++) { const n = i * 4, a = rn[n] * TAU + t * (0.08 + 0.14 * rn[n + 1]), r = mix(3.5, 9.5, rn[n + 2]) * (1 + 0.25 * this.part) + 3 * burst, u = (rn[n + 1] + t * 0.014) % 1, fly = rain * (7 * w + 34 * this.kick), c = this.on([cos(a) * r, mix(-2.5, 17, u), sin(a) * r]), p = [c[0], max(0.4, c[1]) + fly * (0.5 + rn[n + 3]), c[2]], z = t * (rn[n] - 0.5) + i; put(i, p, [sin(z), 0.7, cos(z)], [cos(z), 0.2, -sin(z)], (0.3 + 1.05 * rn[n + 3] * rn[n + 3]) * born, 0.3, 0.14, 0.25 + 0.5 * w, 4); }
  }
  // Smoke pours over the rim, falls, and rolls out over the ground. A thin plume climbs from the crown.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, C = this.lite ? 14 : 38, face = qrot(this.q, [0, -1, 0]), lit = (P, k) => { const lx = st.sx - P[0], ly = st.sy - P[1], lz = st.sz - P[2], d2 = lx * lx + ly * ly + lz * lz, g = k / (d2 * 0.16 + 1) / sqrt(d2 + 0.01); return [lx * g, ly * g, lz * g]; }, cloud = (x, y, z, size, age, seed, dens, k, rot, v) => { const p = this.out(x, y, z), P = [O[0] + p[0], O[1] + p[1], O[2] + p[2]], g = lit(P, k), V = this.out(...v); fx.cloud(P[0], P[1], P[2], size, age, seed, dens, st.warm, g[0], g[1], g[2], rot, V[0], V[1], V[2]); }, rim = (a, y = 0.25) => this.on([cos(a) * (LIP + 0.1), y, sin(a) * (LIP + 0.1)]);
    for (let i = 0; i < C; i++) { const A = rn[i * 4], b = rn[i * 4 + 1], u = (i * 0.618 + t * (0.1 + 0.05 * A)) % 1, a = i * 2.4 + 0.5 * b, p = rim(a, 0.4), m = this.T; let dx = p[0] - m[0] + face[0] * 5, dz = p[2] - m[2] + face[2] * 5; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; const f = sat(u / 0.42), y = mix(p[1], 0.9 + 0.7 * u, f * f), r = 0.5 * f + 9 * pow(max(0, u - 0.36), 1.25), fall = f < 1 ? -5 * f : 0; cloud(p[0] + dx * r, y, p[2] + dz * r, mix(1.15, 3.5, u) * (0.8 + 0.5 * b), 0.02 + 0.66 * u + 0.3 * D, A * 9 + i, 1.15 * live * (1 - 0.6 * this.hold * ss(0.3, 0.6, u)) /* the marks on the ground must be seen */ * sat(u * 5) * sat((1 - u) * 2.2), 0.16 + st.flash * 3, i + t * 0.1 * (A - 0.5), [dx * 1.2 * f, fall, dz * 1.2 * f]); }
    for (let i = 0; i < (this.lite ? 2 : 5); i++) { const A = rn[i * 4 + 3], p = this.on([(A - 0.5) * 5, 3 + 1.7 * i, (rn[i * 4 + 2] - 0.5) * 5]); cloud(p[0], p[1], p[2], 2 + A, 0.3, A * 7 + i, 0.4 * live, 0.6 + st.flash * 3, i + t * 0.06, [0, 0, 0]); }
    st.emit += dt * 7 * (1 - 0.6 * st.lod) * live; while (st.emit > 1) { st.emit--; const p = this.on([(random() - 0.5) * 3, 14, (random() - 0.5) * 3]), g = this.out(...p), e = () => (random() - 0.5) * 1.4, u = this.out(0, 1, 0), k = 1.6 + 9 * (this.mv === 'rain' ? this.kick : 0); fx.puff(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e() + u[0] * k, e() + u[1] * k, e() + u[2] * k, 0.9, 3.4 + random(), 3.4, 0.42 * live); if (random() < 0.6) fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e() + u[0] * k, e() + u[1] * k, e() + u[2] * k, 0.04 + 0.05 * random(), 2 + 2 * random(), random() < 0.3 ? 1 : 3); }
    fx.patch(O[0], O[1], O[2], 14, rn[1] * 9, 0, rn[2] * 9, 0.62 * live, st.up, 0); if ((st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60) { const a = random() * TAU, p = this.on([cos(a) * 5.6, random() * 11, sin(a) * 5.6]), g = this.out(...p), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
// The toll: how many rings at each stage and the seconds between them, where a ring begins and ends, its speed, half its width, its height, the damage.
export const TOLL = { n: [1, 2, 3], gap: [0, 1.3, 1.2], from: 3.5, to: 31, v: 12.5, w: 0.55, high: 1, dmg: 10 };
const SPOKES = 24, HOOPS = 9; // where the height of the ground is known, so that a ring can lie on it
// One ring, as a zone. Its clock runs on in tick(), also after it has died away, because the clapper still swings.
const RING = {
  toll: true, r: TOLL.to / 3, n: TOLL.dmg,
  step(A, z) {
    if (z.t < z.T) return false; const m = A.me, v = sub(m.foot, z.p), l = len(tang(v, m.up)), s0 = z.s; z.s = TOLL.from + (z.t - z.T) * TOLL.v; if (!z.told) { z.told = true; A.say('slam', { pos: [...z.p], r: 8, low: true }); }
    if (!z.did && l > s0 - TOLL.w && l < z.s + TOLL.w && m.off < TOLL.high && m.off > -3) { z.did = true; A.land(z.by, z.n); } return z.s >= TOLL.to;
  },
  trace(A, z, up) {
    const x = anyPerp(up), at = (r, i) => { const d = rotAxis(x, up, i / SPOKES * TAU), p = mad(z.p, d, r), g = A.ground(p); return [d, sub(g, z.p).reduce((s, q, c) => s + q * up[c], 0)]; }; z.way = Array.from({ length: SPOKES }, (_, i) => at(1, i)[0]); z.lay = Array.from({ length: HOOPS }, (_, k) => z.way.map((_, i) => at(k / (HOOPS - 1) * TOLL.to, i)[1])); return z.way.map((d, i) => mad(mad(z.p, d, TOLL.to), up, z.lay[HOOPS - 1][i]));
  },
  // Height of the ground at spoke a (0..SPOKES) and radius r, against the middle.
  lie(z, a, r) { const k = clamp(r / TOLL.to * (HOOPS - 1), 0, HOOPS - 1.001), j = k | 0, f = k - j, i = Math.floor(a) % SPOKES, n = (i + 1) % SPOKES, g = a - Math.floor(a), L = z.lay; return mix(mix(L[j][i], L[j][n], g), mix(L[j + 1][i], L[j + 1][n], g), f); },
  // Before the blow rings of cold light run in to the bell. Then a surf of torn dark with a cold crest rolls out.
  paint(look, z) {
    if (!z.lay) return; const fx = look.fx, c = fx.c, up = z.up, X = z.p[0] - c[0], Y = z.p[1] - c[1], Z = z.p[2] - c[2], left = z.T - z.t, dark = 1 + 2.2 * fx.night /* what must be jumped has to be seen at night as well */; const hoop = (r, w, cold, a, lean, kind, seed) => { const N = 73; for (let i = 0; i < N; i++) { const q = i / (N - 1) * SPOKES, j = Math.floor(q) % SPOKES, e = q - Math.floor(q), d0 = z.way[j], d1 = z.way[(j + 1) % SPOKES], th = i / (N - 1) * TAU, wob = 0.75 + 0.3 * sin(th * 7 + seed * 3 + z.t * 4) + 0.15 * sin(th * 17 - z.t * 6), W = w * wob, h = z.trace && RING.lie(z, q % SPOKES, r) + W * 0.75; let x = d0[0] * (1 - e) + d1[0] * e, y = d0[1] * (1 - e) + d1[1] * e, v = d0[2] * (1 - e) + d1[2] * e; const l = 1 / (hypot(x, y, v) || 1); x *= l; y *= l; v *= l; const R = r + 0.12 * w * sin(th * 9 - seed), sx = up[0] + x * lean, sy = up[1] + y * lean, sz = up[2] + v * lean, m = 1 / (hypot(sx, sy, sz) || 1); fx.pt(X + x * R + up[0] * h, Y + y * R + up[1] * h, Z + v * R + up[2] * h, W, sx * m, sy * m, sz * m, 0.3 * abs(2 * i / (N - 1) - 1), cold * dark, 0, 0, a, seed, kind, r * TAU, i < N - 1 ? 1 : 0); } };
    if (left > 0) { if (left > 1.5) return; const k = 1 - left / 1.5, on = ss(0, 0.2, k), r = mix(15, TOLL.from + 2.5, k * k); hoop(TOLL.from + 3, 0.22 + 0.2 * k, 1 + 1.4 * k, on * 0.9, 0.3, 2, 1); hoop(r, 0.2, 2, on * 0.8, 0.2, 2, 2); fx.patch(X, Y, Z, r + 4, 0.42, 0.54, 1, (0.8 + 2.4 * k) * on, up, 2 + r); return; }
    const r = z.s, a = ss(TOLL.to, TOLL.to - 4, r) * ss(TOLL.from - 0.5, TOLL.from + 1.5, r), b = 0.55 + 0.45 * a; hoop(r, 0.62 * b, 2.3, a, 0.75, 2, 3); hoop(r - 0.45, 0.42 * b, 1.3, a * 0.95, 0.3, 2, 4); hoop(r - 1.1, 0.26 * b, 0.7, a * 0.8, -0.2, 2, 5); fx.patch(X, Y, Z, r + 6, 0.42, 0.54, 1, 5 * a * mix(1, dark, 0.5), up, 2 + r);
    if (z.dust === undefined) z.dust = r; while (z.dust < r) { z.dust += 0.5; for (let i = 0; i < 2; i++) { const q = random() * SPOKES, j = q | 0, d = z.way[j], h = RING.lie(z, j, r) + 0.3, p = [0, 1, 2].map(c => z.p[c] + d[c] * r + up[c] * h), e = () => (random() - 0.5) * 2; if (i) fx.puff(p[0], p[1], p[2], d[0] * 5 + e(), d[1] * 5 + e(), d[2] * 5 + e(), 0.5, 1.9, 0.9, 0.5 * a, 0.3); else fx.ember(p[0], p[1], p[2], d[0] * 7 + up[0] * 3 + e(), d[1] * 7 + up[1] * 3 + e(), d[2] * 7 + up[2] * 3 + e(), 0.04 + 0.04 * random(), 0.7, random() < 0.6 ? 1 : 3); } }
  },
  // For the stand-in players: leave the ground just before it is here.
  escape(pos, up) { const l = len(tang(sub(pos, this.p), up)), at = this.T - this.t + (l - TOLL.from) / TOLL.v; return l < TOLL.to + 1 && at < 0.34 && at > -0.08 ? { jump: true } : null; }
};
// Rings that roll out from the bell, the first after T seconds.
export function ring(A, e, T) {
  const n = A.setting === 'light' ? min(2, TOLL.n[e.stage]) : TOLL.n[e.stage], p = A.ground(e.pos); e.tolls = Array.from({ length: n }, (_, i) => ({ ...RING, p, up: e.up, t: 0, T: T + i * TOLL.gap[e.stage], by: e, s: TOLL.from })); A.zones.push(...e.tolls);
}
const toll = { wind: 1.5, strike: 0.6, over: 0.5, hint: 'It tolls: jump over each ring as it reaches you', start(A, e) { ring(A, e, e.windT); } };

export const ember = {
  ...COMMON, Look: Ember, moves: { ...COMMON.moves, toll },
  // the mouth is wide and the sherds stand out: nobody walks in under them
  skirt: e => [6.4, 7.2, 6.6][e.stage],
  eye: e => ({ r: 6, h: [20, 21, 17][e.stage], aim: 6, top: [15, 15, 12][e.stage], mark: [21, 22, 19][e.stage] }),
  pick(A, e, l) { return l < 26 && A.r() < 0.45 ? 'toll' : COMMON.pick(A, e, l); },
  tick(A, e, h) { e.you = A.me; if (!e.tolls) return; for (const z of e.tolls) z.t += h; for (const z of A.zones) if (z.toll && z.by === e && !e.tolls.includes(z)) z.t += h; /* rings of the last toll that still roll */ }
};
