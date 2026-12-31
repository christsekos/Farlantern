// The warden of the barren worlds: a guardian made of what is missing. Nine huge broken stones circle an empty middle, each on its own way and at its
// own speed, and the cold spark hangs alone in the gap. They drop low in front of the traveller and climb slowly behind the spark, so he always looks
// into the hollow. The inner face of every stone is a bite out of that hollow, as if they had once closed round something. Nothing joins them.
// First its look, then its rules; index.js says how both are asked for. barren-stones.js holds the mesh and the ways the stones go.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground where it stands.
import { COMMON } from './common.js';
import { MESH, STONES, HOLLOW, PARTS, Stones, orbit, qmul, qaxis, qrot, qmix, qaxes } from './barren-stones.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from '../math.js';
const { sin, cos, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const PACE = 0.2; // the common clock: a slow stone goes round once in half a minute
const HEAVY = 7, LOW = [0, 3, 5]; // the stone that falls in the slam, and the ones that sweep over the ground
const CRUMBS = 104; // shards that follow the stones; the rest hang about on their own

class Barren {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 11, 59))); this.clock = r() * TAU * 2; this.hold = this.drive = this.kick = this.spin = 0; this.mv = ''; this.hit = 0; this.dust = 0; this.lay = STONES.map(() => 0); this.over = STONES.map(() => 0);
    this.stones = STONES.map((o, i) => ({ o, i, a: r(), b: r(), c: r(), P: [...o.mid], q: [0, 0, 0, 1], out: [0, 0, 1], along: [1, 0, 0], size: hypot(...o.s), fell: null }));
    this.crumbs = Array.from({ length: CRUMBS }, (_, i) => ({ s: i % STONES.length, u: pow(r(), 1.3), x: r.range(-1, 1), y: r.range(-1, 1), l: pow(r(), 3), a: r() * 9 }));
    this.gpu = { uBQ: new Float32Array(PARTS * 4), uBP: new Float32Array(PARTS * 4), uBX: new Float32Array(PARTS * 4), uSeeE: [0, 0, 1, 0], uCool: 1, uDark: 0 };
  }
  // World direction of a local one.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z]; }
  // Dark dust and glints thrown out from a place in the world.
  thud(Q, p, n, v, s = 1) { for (let i = 0; i < n; i++) { const a = random() * TAU, w = this.out(cos(a), 0, sin(a)), u = this.out(0, 1, 0), k = v * (0.6 + random()); Q.fx.puff(p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s, w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.6 * s, 2.4 * s, 1.6, 0.55); Q.fx.ember(p[0], p[1], p[2], w[0] * k * 1.4 + u[0] * 3, w[1] * k * 1.4 + u[1] * 3, w[2] * k * 1.4 + u[2] * 3, 0.04 + 0.05 * random(), 1 + random(), i % 3 ? 3 : 1); } }
  // What an attack does to the stones: hold brings them into the pose and lets go slowly, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; } this.hold = max(this.hold, ss(0, 0.75, w)); this.drive = 0.16 * ss(0.94, 1, w) ** 2; this.spin = -0.25 * ss(0, 0.8, w); } else if (k > 0) { this.hold = 1; const e = sat(k / 0.14); this.drive = mix(0.16, 1, e * e); this.spin = ss(0, 0.5, k); } else this.hold = max(0, this.hold - dt * (this.mv === 'slam' ? 0.55 : 0.8)); this.kick = k > 0 ? 1 : this.kick * exp(-2.2 * dt);
  }
  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, rn = st.rn, O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), live = (1 - ss(0.4, 1, D)) * ss(0, 1.6, st.age); this.B = Q.B; this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const fr = st.sg % 1, burst = 4 * fr * (1 - fr), part = min(2, st.sg); this.act(it, dt); const h = ss(0, 1, this.hold), on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), d = this.drive;
    // one clock for all; it hurries when a blow is coming. The emptiness breathes
    this.clock += PACE * (1 + 1.4 * w + 2.2 * burst + 1.2 * rain) * (1 + 0.2 * sin(t * 0.31)) * dt; const breath = 0.3 * sin(t * 0.62) + 2.2 * burst + 0.8 * rain + 0.3 * part;
    for (const q of this.stones) {
      const o = q.o, g = q.size, i = q.i, slow = 1 / g, born = ss(0, 1, (st.age - 0.13 * i) / 1.5), [X, Y, Z] = orbit(o, this.clock), sway = qmul(qaxis(0, 0, 1, 0.07 * sin(t * (0.3 + slow) + q.a * 9)), qaxis(1, 0, 0, 0.05 * sin(t * (0.24 + slow) + q.b * 9))), far = o.far + breath; let full = qmul(qaxes(X, Y, Z), sway); const P = [Z[0] * far, Z[1] * far + HOLLOW.y, Z[2] * far];
      if (rain > 0) P[1] += rain * (0.12 * P[1] + 1.3 * this.kick + 0.08 * sin(t * 43 + i * 2) * (1 - d));
      const n = LOW.indexOf(i); if (low > 0 && n >= 0) { const a = n * 2.1 + q.a + this.spin * 7.5, rr = mix(5.6, 11.2, sat(this.spin)), e = ss(0, 1, low); P[0] = mix(P[0], sin(a) * rr, e); P[1] = mix(P[1], 1.5 + 0.35 * n, e); P[2] = mix(P[2], cos(a) * rr, e); full = qmix(full, qaxis(0, 1, 0, a), e); } else if (low > 0) P[1] += low * 1.6;
      if (slam > 0) { if (i === HEAVY) { const e = ss(0, 1, slam); P[0] = mix(P[0], 0, e); P[1] = mix(P[1], mix(17.5, 1.9, d), e) + (d > 0.9 ? 0 : 2.5 * sin(PI * e)); P[2] = mix(P[2], -6.5, e); full = qmix(full, qmul(qaxis(1, 0, 0, mix(-0.75, 0.18, d)), qaxis(0, 1, 0, PI + 0.4)), e); } else P[2] += slam * (1 - 0.8 * d) * (0.35 + 0.09 * P[1]); }
      // it rises out of the ground at the beginning; burnt out, there is nothing left that holds it
      if (born < 1) P[1] = mix(-g * 1.4 - 1, P[1], born) + 1.5 * sin(PI * born); if (D > 0 && !st.cool) { const T = max(0, D * 2.4 - 0.25 - 0.5 * q.a), y = P[1] - 4.6 * T * T, floor = o.s[1] * 0.55; P[1] = max(floor, y); if (y < floor && !q.fell) { q.fell = true; const p = this.out(P[0], 0.4, P[2]); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 6, 5, 1.3); } full = qmul(qaxis(q.a - 0.5, 0.2, q.b - 0.5, 0.5 * T), full); } else q.fell = null;
      // the low ones follow the ground
      { const k = ss(9, 5, P[1]); let y = 0; if (k > 0) { const p = this.out(P[0], 0, P[2]); y = clamp(fx.ground(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]), -4, 4) * k; } this.lay[i] += (y - this.lay[i]) * (1 - exp(-5 * dt)); P[1] += this.lay[i] + this.pass(Q, it, q, P, slam, low, dt); }
      // weight: what is heavy is slow to follow when the whole warden moves
      const lag = 0.035 * g, B = Q.B, v = st.v; P[0] -= (v[0] * B[0] + v[1] * B[1] + v[2] * B[2]) * lag; P[2] += (v[0] * B[6] + v[1] * B[7] + v[2] * B[8]) * lag; q.P = P; q.q = full; q.out = qrot(full, [0, 0, 1]); q.along = o.w > 0 ? X : X.map(x => -x);
    }
    this.pieces(Q, st, it, fx, dt, D, w, burst, part); this.shards(Q, st, dt, D, w, burst, rain, live); Q.spark(st, it, 1, 0.12 * sin(t * 0.7), HOLLOW.y - 0.4 + 0.3 * sin(t * 0.9), 0.12 * cos(t * 0.6), mix(4.6, 5.4, st.sg / 2) * (1 + 0.3 * burst), sat(w * 0.8 + 0.4 * burst), D, 27);
    if (this.mv === 'slam' && d > 0.95 && !this.hit) { this.hit = 1; const p = this.out(0, 0.3, -6.5); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 18, 8, 1.6); } this.air(Q, st, it, dt, live, D, w);
  }
  pieces(Q, st, it, fx, dt, D, w, burst, part) {
    const G = this.gpu, O = Q.O, qB = qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)), t = st.t, glow = 0.2 + 0.16 * fx.night + 0.05 * sin(t * 1.3) + 0.08 * part + 0.5 * w + 0.5 * burst; G.uCool = st.cool || D <= 0 ? 1 : 0; G.uDark = fx.night; this.see(Q, it, fx);
    MESH.parts.forEach((b, i) => {
      const q = this.stones[b.stone], C = q.o.mid, [r0, r1, r2] = b.rnd, j = i * 4, v = [b.pivot[0] - C[0], b.pivot[1] - C[1], b.pivot[2] - C[2]], gap = 0.03 + 0.05 * part + 0.35 * burst + 0.5 * D, full = q.q, a = qrot(full, v), c = qrot(full, C), P = this.out(q.P[0] - c[0] + a[0] * gap, q.P[1] - c[1] + a[1] * gap, q.P[2] - c[2] + a[2] * gap), u = qmul(qB, full);
      G.uBQ[j] = u[0]; G.uBQ[j + 1] = u[1]; G.uBQ[j + 2] = u[2]; G.uBQ[j + 3] = u[3]; G.uBP[j] = O[0] + P[0]; G.uBP[j + 1] = O[1] + P[1]; G.uBP[j + 2] = O[2] + P[2]; G.uBX[j] = sat((D - 0.3) * 2.2 - r0 * 0.55); G.uBX[j + 1] = glow * (0.7 + 0.6 * r1); G.uBX[j + 2] = r2; G.uBX[j + 3] = st.burn * (0.45 + 0.55 * r1);
    }); Stones.of(fx).add(G);
  }
  // Stone that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }
  // Splinters of black glass trail behind every stone like crumbs. The rest hang about far out, never in the middle.
  shards(Q, st, dt, D, w, burst, rain, live) {
    const { rn, t } = st; for (let i = 0; i < st.N; i++) {
      const n = i * 4, dis = sat(D * 1.75 - rn[n] * 0.75), z = t * (rn[n] - 0.5) * 0.9 + i, fly = rain * (6 * w + 34 * this.kick) * (0.4 + rn[n + 3]); let x, y, k, L; if (i < CRUMBS) { const c = this.crumbs[i], q = this.stones[c.s], g = q.o.s, back = g[0] * (0.75 + 1.5 * c.u) + 0.3, A = q.along; x = q.P[0] - A[0] * back + q.out[0] * c.x * g[2] * 0.55; y = q.P[1] - A[1] * back + c.y * g[1] * (0.85 - 0.45 * c.u) + 0.12 * sin(t * 0.9 + c.a); k = q.P[2] - A[2] * back + q.out[2] * c.x * g[2] * 0.55; L = (0.16 + 1.1 * c.l * (1 - 0.7 * c.u)) * live; }
      else { const a = rn[n] * TAU + t * (0.05 + 0.1 * rn[n + 1]), r = 9.5 + 5 * rn[n + 2]; x = cos(a) * r; y = 1.5 + 20 * ((rn[n + 1] + t * 0.006) % 1); k = sin(a) * r; L = (0.14 + 0.4 * rn[n + 3] * rn[n + 3]) * live; }
      Q.shard(st, i, 1, dt, x, max(0.3, y + fly), -k, sin(z), 0.7 * cos(z * 0.7), cos(z), cos(z), 0.2, -sin(z), L, 0.12 + 0.36 * L, 0.1 + 0.3 * L, 0.12 + 0.5 * w + 0.3 * burst, dis, 9);
    }
  }
  // A stone that comes round to the traveller lifts itself over his head, as a hand lifts over an ant.
  pass(Q, it, q, P, slam, low, dt) { const m = it.you, i = q.i; let up = 0; if (m && low < 0.5 && !(slam > 0 && i === HEAVY)) { const B = Q.B, x = m.foot[0] - it.pos[0], y = m.foot[1] - it.pos[1], z = m.foot[2] - it.pos[2], X = x * B[0] + y * B[1] + z * B[2], Z = -(x * B[6] + y * B[7] + z * B[8]), l = hypot(X - P[0], Z - P[2]), s = max(q.o.s[0], q.o.s[1]); up = ss(s + 3.2, s * 0.8, l) * max(0, 3.2 + s * 0.8 - P[1]); } this.over[i] += (up - this.over[i]) * (1 - exp(-3 * dt)); return this.over[i]; }
  // Smoke seeps from the broken faces and stays behind in the wake of each stone.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, near = 1 - st.lod, each = this.lite || near < 0.35 ? 1 : 3, cloud = (x, y, z, size, age, seed, dens, k, rot) => { const p = this.out(x, y, z), X = O[0] + p[0], Y = O[1] + p[1], Z = O[2] + p[2], lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = k / (d2 * 0.14 + 1) / sqrt(d2 + 0.01); fx.cloud(X, Y, Z, size, age, seed, dens, st.warm, lx * g, ly * g, lz * g, rot); };
    this.stones.forEach((q, i) => { const g = q.o.s, A = q.along; for (let j = 0; j < each; j++) { const e = rn[i * 8 + j * 4], u = (j / each + t * (0.05 + 0.03 * e) + e) % 1, back = g[0] * (0.35 + 1.25 * u), y = q.P[1] - g[1] * (0.25 + 0.5 * u) + 0.4 * sin(t * 0.7 + i); cloud(q.P[0] - A[0] * back, max(0.6, y), q.P[2] - A[2] * back, (0.6 + 0.95 * u) * (0.5 + 0.22 * q.size), 0.18 + 0.45 * u + 0.3 * D, e * 9 + i, 0.62 * live * sat(u * 5) * sat((1 - u) * 2.5), 0.4 + 0.5 * w + st.flash * 3, i + t * 0.1 * (e - 0.5)); } });
    // a stone that comes low drags dark dust along the ground
    this.dust += dt * 45 * live * (0.3 + 0.7 * near) * (1 + 4 * w * (this.mv === 'low' ? 1 : 0)); while (this.dust > 1) { this.dust--; const q = this.stones[random() * this.stones.length | 0]; if (q.P[1] - q.o.s[1] > 1.6) continue; const g = q.o.s, A = q.along, x = (random() - 0.7) * g[0], e = () => (random() - 0.5) * 1.6, p = this.out(q.P[0] + A[0] * x + q.out[0] * e(), 0, q.P[2] + A[2] * x + q.out[2] * e()), X = it.pos[0] + p[0], Y = it.pos[1] + p[1], Z = it.pos[2] + p[2], y = fx.ground(X, Y, Z) + 0.3, U = st.up; fx.puff(X + U[0] * y, Y + U[1] * y, Z + U[2] * y, e(), e(), e(), 0.4, 1.9, 1.7, 0.42 * live); if (random() < 0.5) fx.ember(X + U[0] * y, Y + U[1] * y, Z + U[2] * y, e() + U[0] * 2, e() + U[1] * 2, e() + U[2] * 2, 0.03 + 0.05 * random(), 1 + random(), random() < 0.25 ? 1 : 3); }
    fx.patch(O[0], O[1], O[2], 13, rn[1] * 9, 0, rn[2] * 9, 0.55 * live, st.up, 0);
    if ((st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60) { const q = this.stones[random() * this.stones.length | 0], p = this.out(q.P[0] + (random() - 0.5) * q.o.s[0], q.P[1] + (random() - 0.5) * q.o.s[1], q.P[2]), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
export const barren = {
  ...COMMON, Look: Barren,
  // nothing stands in the middle: the traveller can walk in under the spark, and the stones lift themselves over him
  skirt: () => 0,
  tick(A, e) { e.you = A.me; }
};
