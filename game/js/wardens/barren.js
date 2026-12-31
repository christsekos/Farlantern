// The warden of the barren worlds: a guardian made of what is missing. Nine huge broken stones go round an empty middle, and the cold spark hangs
// alone in the gap. The inner face of every stone is a bite out of one round hollow, as if they had once closed round something. Nothing joins them.
// First they circle upright round the spark. The first shell gone, they come down and stand about it like the walls and the roof of a hall that walks.
// The second gone, they come apart, and their pieces climb in two strands to a point and fall from it. To strike they close round the traveller.
// barren-carve.js cuts the stones, barren-stones.js draws them, barren-ways.js says where they go, barren-close.js holds their own attack.
// Places here are x to its right, y up, z BEHIND it, in metres from the point on the ground where it stands.
import { COMMON } from './common.js';
import { Stones } from './barren-stones.js';
import { STONES, PIECES, PARTS, MIDDLE, stonePose, piecePose, prepare, spread, tall, qmul, qaxis, qrot, qmix, qfit, qaxes } from './barren-ways.js';
import { CLOSE, front, close, tick } from './barren-close.js';
import { rng, hash, clamp, sat, mix, ss, TAU, rotAxis } from '../math.js';
const { sin, cos, min, max, exp, pow, PI, hypot, random, sqrt } = Math;

const HEAVY = 7, LOW = [0, 3, 5]; // the stone that falls in the slam, and the ones that sweep over the ground
const CRUMBS = 104; // shards that follow the pieces; the rest hang about on their own
// Who stands where when they close: six in the inner ring, shoulder to shoulder, and three tall ones behind the short ones. a: angle, deep: from its inner face to its middle, sink: how much of it stays above the ground.
const SLOT = (() => { const o = {}, inner = [0, 2, 3, 4, 8, 6], wide = inner.map(i => STONES[i].r), all = wide.reduce((a, b) => a + b, 0); let s = 0; inner.forEach((i, n) => { o[i] = { a: (s + wide[n] / 2) / all * TAU, deep: [1.85, 0, 0.75, 1.5, 0.6, 0, 0.8, 0, 1.1][i], sink: 0.62 }; s += wide[n]; }); [[1, 2, 4.5], [5, 4, 4.6], [7, 6, 6]].forEach(([i, n, deep]) => (o[i] = { a: o[n].a, deep, sink: 0.72 })); return o; })();

class Barren {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 11, 59))); this.clock = r() * 500; this.hold = this.drive = this.kick = this.spin = 0; this.mv = ''; this.hit = 0; this.dust = 0; this.late = 0;
    this.stones = STONES.map(o => ({ o, i: o.i, a: r(), b: r(), P: [0, 5, 0], q: [0, 0, 0, 1], l: [0, 1, 0], w: 0, v: 0, firm: 0, lay: 0, over: 0, on: 0, along: [1, 0, 0], out: [0, 0, 1], g: { push: [0, 0, 0], ease: 1 }, soft: [0, 0, 0] }));
    this.bits = PIECES.map(b => ({ b, i: b.i, s: this.stones[b.stone], a: r(), P: [0, 5, 0], q: [0, 0, 0, 1], l: [0, 1, 0], size: b.half + b.r, one: 1, lay: 0, over: 0, on: 0, along: [1, 0, 0], out: [0, 0, 1], g: { push: [0, 0, 0], ease: 1 }, soft: [0, 0, 0], down: 1, fell: null, veil: 0 }));
    this.crumbs = Array.from({ length: CRUMBS }, (_, i) => ({ s: i % PARTS, u: pow(r(), 1.2), x: r.range(-1, 1), y: r.range(-1, 1), l: pow(r(), 3), a: r() * 9 }));
    this.gpu = { uBQ: new Float32Array(PARTS * 4), uBP: new Float32Array(PARTS * 4), uBX: new Float32Array(PARTS * 4), uSeeE: [0, 0, 1, 0], uCool: 1, uDark: 0, open: false };
  }
  // World direction of a local one, and back.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y - B[6] * z, B[1] * x + B[4] * y - B[7] * z, B[2] * x + B[5] * y - B[8] * z]; }
  inn(v) { const B = this.B; return [v[0] * B[0] + v[1] * B[1] + v[2] * B[2], v[0] * B[3] + v[1] * B[4] + v[2] * B[5], -(v[0] * B[6] + v[1] * B[7] + v[2] * B[8])]; }
  // Dark dust and glints thrown out from a place in the world.
  thud(Q, p, n, v, s = 1) { for (let i = 0; i < n; i++) { const a = random() * TAU, w = this.out(cos(a), 0, sin(a)), u = this.out(0, 1, 0), k = v * (0.6 + random()); Q.fx.puff(p[0] + w[0] * s, p[1] + w[1] * s, p[2] + w[2] * s, w[0] * k + u[0], w[1] * k + u[1], w[2] * k + u[2], 0.6 * s, 2.4 * s, 1.6, 0.55); Q.fx.ember(p[0], p[1], p[2], w[0] * k * 1.4 + u[0] * 3, w[1] * k * 1.4 + u[1] * 3, w[2] * k * 1.4 + u[2] * 3, 0.04 + 0.05 * random(), 1 + random(), i % 3 ? 3 : 1); } }
  // What an attack does to the stones: hold brings them into the pose and lets go slowly, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; } this.hold = max(this.hold, ss(0, 0.75, w)); this.drive = 0.16 * ss(0.94, 1, w) ** 2; this.spin = -0.25 * ss(0, 0.8, w); } else if (k > 0) { this.hold = 1; const e = sat(k / 0.14); this.drive = mix(0.16, 1, e * e); this.spin = ss(0, 0.5, k); } else this.hold = max(0, this.hold - dt * (this.mv === 'slam' ? 0.55 : 0.8)); this.kick = k > 0 ? 1 : this.kick * exp(-2.2 * dt);
  }
  draw(Q, st, it, s, dt) {
    const fx = Q.fx, t = st.t, D = (st.D = it.dissolve || 0), w = ss(0, 1, it.wind || 0); this.B = Q.B; this.lite = !!(fx.R.q && fx.R.q.fauna < 1); const S = Stones.of(fx); prepare(); if (S.busy) this.late = min(st.age, 1.4); // it comes out of the ground when it has been carved
    const age = st.age - this.late, live = (1 - ss(0.4, 1, D)) * ss(0, 1.6, age); st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const fr = st.sg % 1, burst = 4 * fr * (1 - fr); this.act(it, dt); const h = ss(0, 1, this.hold), on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), d = this.drive;
    // one clock for all; it hurries when a blow is coming
    this.clock += (1 + 0.9 * w + 2 * burst + rain) * (1 + 0.2 * sin(t * 0.31)) * dt; this.where(Q, st, it, dt, age, D, { slam, low, rain, d, burst }); const bare = (this.bare = max(...this.stones.map(q => q.v))), g0 = min(1, Math.floor(st.sg)), k = ss(0, 1, st.sg - g0);
    this.pieces(Q, st, it, fx, dt, D, w, burst, S); this.shards(Q, st, dt, D, w, burst, rain, live);
    Q.spark(st, it, 1, 0.12 * sin(t * 0.7), mix(mix(MIDDLE[g0], MIDDLE[g0 + 1], k), 6, 0.8 * bare) - 0.3 + 0.3 * sin(t * 0.9), 0.12 * cos(t * 0.6), mix(4.6, 5.6, st.sg / 2) * (1 + 0.3 * burst + 0.2 * bare), sat(w * 0.8 + 0.4 * burst), D, 27);
    if (this.mv === 'slam' && d > 0.95 && !this.hit) { this.hit = 1; const p = this.out(0, 0.3, -6.5); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 18, 8, 1.6); }
    for (const z of it.closing || []) if (z.done && !z.boom) { z.boom = true; for (let i = 0; i < 9; i++) { const a = rotAxis(z.dir, z.up, i / 9 * TAU), R = z.r + 1.2; this.thud(Q, z.p.map((x, e) => x + a[e] * R + z.up[e] * 0.4), 2, 6, 1.3); } } this.air(Q, st, it, dt, live, D, w);
  }
  /* ---------- where everything is ---------- */
  where(Q, st, it, dt, age, D, { slam, low, rain, d, burst }) {
    const { sg, t } = st, c = this.clock, up = [0, 1, 0], last = ss(0, 1, sg - 1), M = sg < 1 ? mix(MIDDLE[0], MIDDLE[1], ss(0, 1, sg)) : mix(MIDDLE[1], MIDDLE[2], last), G = it.closing || [], hush = 1 - max(0, ...G.map(z => (z.cut ? 0 : ss(0, 0.5, z.t / z.T) * (1 - ss(0.4, 1.6, z.t - z.T - CLOSE.shut)))));
    // on the way from one shape to the next everything first flies outward, so that nothing crosses the middle
    const between = (A, B, k) => { const P = A.P.map((x, e) => mix(x, B.P[e], k)), y = P[1] - M, l = hypot(P[0], y, P[2]) || 1, R = max(l, 9 * min(1, 5 * k * (1 - k))) + 6 * k * (1 - k); return { P: [P[0] * R / l, max(1, M + y * R / l), P[2] * R / l], q: qmix(A.q, B.q, k), on: mix(A.on, B.on, k), along: A.along.map((x, e) => mix(x, B.along[e], k)), out: A.out.map((x, e) => mix(x, B.out[e], k)) }; };
    // whoever has no part in a blow makes room for it
    const room = (p, h, size) => { if (rain > 0) p[1] += rain * (0.12 * p[1] + 1.3 * this.kick + 0.08 * sin(t * 43 + h * 9) * (1 - d)); if (low > 0) p[1] = max(p[1], mix(p[1], h + 4.6, ss(0, 0.55, low))); if (slam > 0) { const k = ss(0, 0.55, slam), z = p[2] + 6.5, r = hypot(p[0], z) || 1, R = max(0, 4.4 + size - r) * k; p[0] += p[0] / r * R; p[2] += z / r * R + slam * (1 - 0.8 * d) * (0.35 + 0.09 * p[1]); } };
    for (const q of this.stones) {
      const o = q.o, i = q.i; let w = 0, T = null, v = 0, firm = 0; if (sg < 2) { const k = sg > 0 ? ss(0, 1, sat(min(1, sg) * 1.5 - 0.5 * q.a)) : 0, p = k <= 0 ? stonePose(o, 0, c, t) : k >= 1 ? stonePose(o, 1, c, t) : between(stonePose(o, 0, c, t), stonePose(o, 1, c, t), k); room(p.P, tall(o, qrot(p.q, o.axis)), o.half); T = p; q.along = p.along; q.out = p.out; q.on = p.on; } else q.on = 0; const put = (P, r, k) => { if (!T || k >= 1) T = { P, q: r }; else { const m = w <= 0 && sg >= 2 ? 1 : k; T = { P: T.P.map((x, e) => mix(x, P[e], m)), q: qmix(T.q, r, m) }; } w = max(w, k); firm = k; };
      const n = LOW.indexOf(i); if (low > 0 && n >= 0) { const a = n * 2.1 + q.a + this.spin * 7.5, r = mix(5.6, 11.2, sat(this.spin)); put([sin(a) * r, 1.5 + 0.35 * n, cos(a) * r], qmul(qaxis(0, 1, 0, a), qfit(o.axis, [0, 0, 1], [1, 0, 0], [0, 0.25, 1])), ss(0.2, 1, low)); }
      if (slam > 0 && i === HEAVY) { const e = ss(0.12, 1, slam); put([0, mix(18.5, 1.9, d) + (d > 0.9 ? 0 : 2 * sin(PI * e)), -6.5], qmul(qaxis(1, 0, 0, mix(-0.75, 0.18, d)), qfit(o.axis, [0, 0, 1], [1, 0.1, 0], [0, 0.2, -1])), e); }
      for (const z of G) { const [P, r, k] = this.shut(z, q, it, t); if (k > 0) { put(P, r, k); v = max(v, k); } }
      q.w = w; q.v = v; q.firm = firm; if (!T) continue; q.P = T.P; q.q = T.q; q.l = qrot(T.q, o.axis); this.settle(Q, it, q, o, v, (1 - w) * hush, dt);
    }
    // the pieces: at first each stays in its stone; in the last shape each goes its own way, until its stone needs it
    for (const m of this.bits) {
      const { b, s: q } = m; m.one = max(sg < 1 ? 1 : 1 - ss(0, 1, sat((sg - 1) * 1.5 - 0.5 * m.a)), q.w); const gap = 1 + 0.03 + 0.09 * min(1, sg) * (1 - q.w * 0.7) + 0.35 * burst + 0.5 * D, f = qrot(q.q, b.from), P = [q.P[0] + f[0] * gap, q.P[1] + f[1] * gap, q.P[2] + f[2] * gap]; if (m.one >= 1) { m.P = P; m.q = q.q; m.along = q.along; m.out = q.out; m.on = q.on; m.lay = q.lay; m.over = q.over; }
      else { const p = piecePose(b, c, t); room(p.P, tall(b, qrot(p.q, b.axis)), b.half); const land = p.on > 0.5 && !m.down && m.one < 0.1; m.down = p.on > 0.5; const own = { P: p.P, l: qrot(p.q, b.axis), lay: m.lay, over: m.over }; this.settle(Q, it, own, b, 0, hush, dt); m.lay = own.lay; m.over = own.over; if (m.one > 0) { const k = m.one, x = between({ P, q: q.q, on: q.on, along: q.along, out: q.out }, { P: own.P, q: p.q, on: p.on, along: p.along, out: p.out }, 1 - k); if (q.w > 0) x.P = P.map((a, e) => mix(own.P[e], a, k)); m.P = x.P; m.q = x.q; m.along = x.along; m.out = x.out; m.on = x.on; } else { m.P = own.P; m.q = p.q; m.along = p.along; m.out = p.out; m.on = p.on; } if (land && st.lod < 0.9) { const g = this.out(m.P[0], m.P[1] - b.r, m.P[2]); this.thud(Q, [it.pos[0] + g[0], it.pos[1] + g[1], it.pos[2] + g[2]], 7, 5, 1.2); } }
      m.l = qrot(m.q, b.axis);
    }
    // nobody walks into anybody. A whole stone gives way as one
    for (const q of this.stones) { q.g.push = [0, 0, 0]; q.g.ease = 1 - 0.97 * ss(0.4, 0.97, q.firm); } for (const m of this.bits) { m.g.push = [0, 0, 0]; m.g.ease = 1; } spread(this.bits.map(m => ({ P: m.P, l: m.l, h: max(0.1, m.b.half - m.b.r * 0.9), r: m.b.r * 1.2, g: m.one > 0.5 ? m.s.g : m.g })), 0.6, 5); const e = 1 - exp(-(16 + 20 * min(1, max(...this.stones.map(q => q.v)) * 3)) * dt);
    for (const m of this.bits) { const g = m.one > 0.5 ? m.s.g : m.g, B = Q.B, v = st.v; for (let k = 0; k < 3; k++) m.soft[k] += ((k === 1 && m.P[1] < 5 ? max(g.push[k], -0.3) : g.push[k]) - m.soft[k]) * e; const lag = 0.035 * (m.one > 0.5 ? m.s.o.half + 2 : m.size) * (1 - m.s.v); m.P = [m.P[0] + m.soft[0] - (v[0] * B[0] + v[1] * B[1] + v[2] * B[2]) * lag, m.P[1] + m.soft[1], m.P[2] + m.soft[2] + (v[0] * B[6] + v[1] * B[7] + v[2] * B[8]) * lag]; // what is heavy is slow to follow when the whole warden moves
      // it rises out of the ground at the beginning; burnt out, there is nothing left that holds it
      const born = ss(0, 1, (age - 0.13 * m.s.i) / 1.5); if (born < 1) m.P[1] = mix(-7, m.P[1], born) + 1.5 * sin(PI * born); if (D > 0 && !st.cool) { const T = max(0, D * 2.4 - 0.2 - 0.5 * m.a), y = m.P[1] - 4.6 * T * T, floor = m.b.r * 0.6; m.P[1] = max(floor, y); if (y < floor && !m.fell) { m.fell = true; const p = this.out(m.P[0], 0.4, m.P[2]); this.thud(Q, [it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]], 4, 5, 1.3); } m.q = qmul(qaxis(m.a - 0.5, 0.2, m.s.b - 0.5, 0.5 * T), m.q); } else m.fell = null; }
  }
  // The low ones follow the ground, and what comes round to the traveller lifts itself over his head, as a hand lifts over an ant. q: {P, l, lay, over}.
  settle(Q, it, q, o, stand, free, dt) {
    const P = q.P, k = max(stand, ss(10, 6, P[1])), h = tall(o, q.l), m = it.you, e = 1 - exp(-(stand > 0.5 ? 12 : 5) * dt); let y = 0, up = 0; if (k > 0) { const p = this.out(P[0], 0, P[2]); y = clamp(Q.fx.ground(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]), -6, 6) * k; } q.lay += (y - q.lay) * e;
    if (m && free > 0.02) { const F = this.inn([m.foot[0] - it.pos[0], m.foot[1] - it.pos[1], m.foot[2] - it.pos[2]]), a = o.half - o.r * 0.6, u = q.l, x = F[0] - P[0], z = F[2] - P[2], n = u[0] * u[0] + u[2] * u[2], s = n > 1e-3 ? clamp((x * u[0] + z * u[2]) / n, -a, a) : 0, l = hypot(x - u[0] * s, z - u[2] * s); up = free * ss(o.r + 3.4, o.r + 0.6, l) * max(0, F[1] - q.lay + 2.6 + h - P[1]); } q.over += (up - q.over) * (1 - exp(-3.5 * dt)); P[1] += q.lay + q.over;
  }
  // Where a stone stands while they close round the traveller: upright round the hollow, leaning back; then they fall upon it. Returns place, turn and how much it belongs there.
  shut(z, q, it, t) {
    const o = q.o, S = SLOT[o.i], k = z.t / z.T, a = z.t - z.T - CLOSE.shut - CLOSE.hold, x = z.cut ? z.cutT : a, open = ss(0, 0.7, x), w = ss(0.04 + 0.14 * q.a, 0.62 + 0.16 * q.a, k) * (1 - ss(z.cut ? 0.1 : 0.45, z.cut ? 1.5 : CLOSE.open, x)); if (w <= 0) return [q.P, q.q, 0]; const e = sat((z.t - z.T) / CLOSE.shut) ** 2, draw = ss(0.82, 0.99, k) * (1 - e), r = this.inn(rotAxis(z.dir, z.up, S.a - z.turn * (1 - ss(0, 0.85, k)))), R = front(z) + 0.35 + S.deep + 0.9 * draw + 6 * open, lean = mix(0.2 + 0.12 * draw, -0.05, e) + 0.25 * open, G = this.inn(z.p.map((c, i) => c - it.pos[i])), l = [r[0] * sin(lean), cos(lean), r[2] * sin(lean)];
    return [[G[0] + r[0] * R, o.half * mix(0.98, S.sink, e) + (1 - e) * (2.2 + 0.25 * sin(t * 2.1 + o.i)) + 0.8 * draw + 4.5 * open, G[2] + r[2] * R], qfit(o.axis, [0, 0, 1], l, r), w];
  }
  /* ---------- how it is drawn ---------- */
  pieces(Q, st, it, fx, dt, D, w, burst, S) {
    const G = this.gpu, O = Q.O, qB = qaxes(this.out(1, 0, 0), this.out(0, 1, 0), this.out(0, 0, 1)), t = st.t, glow = 0.2 + 0.1 * fx.night + 0.05 * sin(t * 1.3) + 0.06 * st.sg + 0.5 * w + 0.5 * burst + 0.25 * this.bare; G.uCool = st.cool || D <= 0 ? 1 : 0; G.uDark = fx.night; this.see(Q, it, fx); const E = G.uSeeE; let near = false;
    for (const m of this.bits) { const { b } = m, [r0, r1, r2] = b.rnd, j = b.i * 4, u = qmul(qB, m.q), P = this.out(m.P[0], m.P[1], m.P[2]), X = O[0] + P[0], Y = O[1] + P[1], Z = O[2] + P[2], c = qrot(u, b.pivot); G.uBQ[j] = u[0]; G.uBQ[j + 1] = u[1]; G.uBQ[j + 2] = u[2]; G.uBQ[j + 3] = u[3]; G.uBP[j] = X - c[0]; G.uBP[j + 1] = Y - c[1]; G.uBP[j + 2] = Z - c[2]; G.uBX[j] = sat((D - 0.3) * 2.2 - r0 * 0.55); G.uBX[j + 1] = glow * (0.7 + 0.6 * r1); G.uBX[j + 2] = r2; G.uBX[j + 3] = st.burn * (0.45 + 0.55 * r1);
      // a piece right before the eye goes away as a whole and comes back when there is room for it
      const l = qrot(u, b.axis), h = max(0.1, b.half - b.r * 0.8), k = clamp(-(X * l[0] + Y * l[1] + Z * l[2]), -h, h), gone = m.one > 0.5 ? 3.4 : 2.8, v = ss(gone, gone - 1.7, hypot(X + l[0] * k, Y + l[1] * k, Z + l[2] * k) - b.r); m.veil += clamp(v - m.veil, -dt * 2.6, dt * 4.5); if (m.veil > G.uBX[j]) G.uBX[j] = -m.veil;
      const along = X * E[0] + Y * E[1] + Z * E[2], R = m.size + 1.6; if (m.veil > 0 || E[3] > 0 && along > -R && along < E[3] + R && hypot(X - E[0] * along, Y - E[1] * along, Z - E[2] * along) < R) near = true; }
    G.open = near || D > 0; S.add(G);
  }
  // Stone that stands between the eye and the traveller is worn away. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }
  // Splinters of black glass trail behind every piece like crumbs. The rest hang about far out, never in the middle.
  shards(Q, st, dt, D, w, burst, rain, live) {
    const { rn, t } = st, long = 1 + 1.2 * ss(1, 2, st.sg); for (let i = 0; i < st.N; i++) {
      const n = i * 4, dis = sat(D * 1.75 - rn[n] * 0.75), z = t * (rn[n] - 0.5) * 0.9 + i, fly = rain * (6 * w + 34 * this.kick) * (0.4 + rn[n + 3]); let x, y, k, L; if (i < CRUMBS) { const c = this.crumbs[i], q = this.bits[c.s], b = q.b, back = b.half * (0.7 + 1.5 * c.u * long) + 0.3, A = q.along, r = b.r * (0.9 - 0.4 * c.u); x = q.P[0] - A[0] * back + q.out[0] * c.x * r; y = q.P[1] - A[1] * back + c.y * r + 0.12 * sin(t * 0.9 + c.a); k = q.P[2] - A[2] * back + q.out[2] * c.x * r; L = (0.16 + 1.1 * c.l * (1 - 0.7 * c.u)) * live; }
      else { const a = rn[n] * TAU + t * (0.05 + 0.1 * rn[n + 1]), r = 11 + 5 * rn[n + 2]; x = cos(a) * r; y = 1.5 + 20 * ((rn[n + 1] + t * 0.006) % 1); k = sin(a) * r; L = (0.14 + 0.4 * rn[n + 3] * rn[n + 3]) * live; }
      Q.shard(st, i, 1, dt, x, max(0.3, y + fly), -k, sin(z), 0.7 * cos(z * 0.7), cos(z), cos(z), 0.2, -sin(z), L, 0.12 + 0.36 * L, 0.1 + 0.3 * L, 0.12 + 0.5 * w + 0.3 * burst, dis, 9);
    }
  }
  // Smoke seeps from the broken faces and stays behind in the wake of each piece.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, near = 1 - st.lod, each = this.lite || near < 0.35 ? 1 : 2, cloud = (x, y, z, size, age, seed, dens, k, rot) => { const p = this.out(x, y, z), X = O[0] + p[0], Y = O[1] + p[1], Z = O[2] + p[2], lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = k / (d2 * 0.14 + 1) / sqrt(d2 + 0.01); fx.cloud(X, Y, Z, size, age, seed, dens, st.warm, lx * g, ly * g, lz * g, rot); };
    this.bits.forEach((q, i) => { if (each < 2 && i % 2 && st.sg < 1.5) return; const b = q.b, A = q.along; for (let j = 0; j < each; j++) { const e = rn[i * 8 + j * 4], u = (j / each + t * (0.05 + 0.03 * e) + e) % 1, back = b.half * (0.35 + 1.4 * u), y = q.P[1] - A[1] * back - b.r * (0.15 + 0.4 * u) + 0.3 * sin(t * 0.7 + i); cloud(q.P[0] - A[0] * back, max(0.6, y), q.P[2] - A[2] * back, (0.6 + 0.95 * u) * (0.45 + 0.2 * q.size), 0.2 + 0.45 * u + 0.3 * D, e * 9 + i, 0.55 * live * sat(u * 5) * sat((1 - u) * 2.5), 0.4 + 0.5 * w + st.flash * 3, i + t * 0.1 * (e - 0.5)); } });
    // whatever comes low drags dark dust along the ground
    this.dust += dt * 60 * live * (0.3 + 0.7 * near) * (1 + 4 * w * (this.mv === 'low' ? 1 : 0)); while (this.dust > 1) { this.dust--; const q = this.bits[random() * PARTS | 0], b = q.b; if (q.P[1] - q.lay - tall(b, q.l) > 1.4) continue; const A = q.along, x = (random() - 0.7) * b.half, e = () => (random() - 0.5) * 1.6, p = this.out(q.P[0] + A[0] * x + q.out[0] * e(), 0, q.P[2] + A[2] * x + q.out[2] * e()), X = it.pos[0] + p[0], Y = it.pos[1] + p[1], Z = it.pos[2] + p[2], y = fx.ground(X, Y, Z) + 0.3, U = st.up; fx.puff(X + U[0] * y, Y + U[1] * y, Z + U[2] * y, e(), e(), e(), 0.4, 1.9, 1.7, 0.42 * live); if (random() < 0.5) fx.ember(X + U[0] * y, Y + U[1] * y, Z + U[2] * y, e() + U[0] * 2, e() + U[1] * 2, e() + U[2] * 2, 0.03 + 0.05 * random(), 1 + random(), random() < 0.25 ? 1 : 3); }
    fx.patch(O[0], O[1], O[2], 14, rn[1] * 9, 0, rn[2] * 9, 0.55 * live, st.up, 0);
    if ((st.burn > 0.3 || D > 0.02 && D < 0.9 && !st.cool) && random() < dt * 60) { const q = this.bits[random() * PARTS | 0], r = q.b.r * 2, p = this.out(q.P[0] + (random() - 0.5) * r, q.P[1] + (random() - 0.5) * r, q.P[2]), e = () => (random() - 0.5) * 8; fx.ember(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
const shutting = e => e.move === 'close' && (e.state === 'wind' || e.state === 'lunge');
export const barren = {
  ...COMMON, Look: Barren, moves: { ...COMMON.moves, close },
  pick(A, e, l) { return l < 16 && A.r() < 0.42 ? 'close' : COMMON.pick(A, e, l); },
  tick(A, e, h) { e.you = A.me; tick(A, e, h); },
  // nothing stands in the middle: the traveller can walk in under the spark, and the stones lift themselves over him
  skirt: () => 0,
  // while they close the eye looks down on the traveller and on the ground round him, not up at the warden
  eye: e => (shutting(e) ? { r: 2, h: 3, aim: 1.4, top: 0, mark: 12 } : { r: 4.5, h: 18, aim: 6, top: [16, 13, 17][e.stage] || 15, mark: [20, 15, 19][e.stage] || 19 })
};
