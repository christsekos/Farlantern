// Clearwater, the flame of the archipelago worlds. It deepens the burst: a veil of bright water stays round the traveller, takes half of the next blow and throws small foes back.
// Near water the burst also lets one run over the waves for a while.
import { TAU, sat, mix, ss, sub, mul, mad, cross, dot, norm, len, dist, add, anyPerp } from '../math.js';
import { halo, strand } from './common.js';

export const CLEAR = { veil: 1.8, part: 0.5, R: 5.5, push: 10, skim: 5, wait: 5 };
const COL = [0.3, 0.86, 1], SEA = [0.12, 0.66, 0.95], FOAM = [0.6, 0.92, 1], flat = (v, u) => mad(v, u, -dot(v, u));
export const archipelago = {
  kind: 'archipelago', name: 'Clearwater', built: true, col: COL,
  won: 'The burst leaves a veil of bright water', tip: 'R leaves a veil that halves the next blow. Near water, press R and run over the waves',
  state: () => ({ veil: 0, skim: 0, wait: 0, over: false, wake: [], splits: [], drops: [] }),
  acted(A, q, e) { if (e.kind !== 'burst' || A.me.mode === 'ship') return; q.veil = CLEAR.veil; if (A.hot) A.used('archipelago'); if (A.body.sea === 1 && A.me.mode === 'foot') { q.skim = CLEAR.skim; q.wait = CLEAR.wait; } },
  soften(A, q, n, from) {
    if (!(q.veil > 0)) return n; q.veil = 0; const m = A.me, x = norm(flat(sub(from, m.foot), m.up)); q.splits.push({ p: [...m.foot], u: [...m.up], x: Number.isFinite(x[0]) ? x : anyPerp(m.up), t: 0, fresh: true }); if (q.splits.length > 2) q.splits.shift();
    A.foes((c, r, hh, hit, f) => { if (f.kind !== 'shade' && f.kind !== 'wisp' || dist(c, m.pos) - r > CLEAR.R) return; const v = norm(flat(sub(c, m.foot), m.up)); if (Number.isFinite(v[0])) { f.vel = add(f.vel, mul(v, CLEAR.push)); f.bump = 0.25; } }); A.used('archipelago'); return n * CLEAR.part;
  },
  heard(A, q, n) { if (q.over && (n === 'step' || n === 'land') && q.drops.length < 14) q.drops.push({ u: [...A.me.up], deep: -A.W.height(A.body, A.me.up), t: 0 }); },
  tick(A, q, h) {
    const m = A.me, b = A.body; q.veil = Math.max(0, q.veil - h); for (const L of [q.wake, q.splits, q.drops]) for (const o of L) o.t += h; if (q.wake.length) q.wake = q.wake.filter(o => o.t < 1.7); if (q.splits.length) q.splits = q.splits.filter(o => o.t < 0.8); if (q.drops.length) q.drops = q.drops.filter(o => o.t < 1.2);
    q.over = false; if (!(q.skim > 0)) return; if (m.mode !== 'foot' || b.sea !== 1 || A.down) { q.skim = 0; return; } A.limbs.skim = q.skim;
    // The five seconds are for the water. On land they wait, but not for long.
    if (A.W.height(b, m.up) < -0.05) { const off = dist(m.foot, b.pos) - b.R - A.W.swell(b, m.up); if (off < 0.5 && off > -0.3) { q.skim -= h; q.over = true; if (q.skim < CLEAR.skim - 0.4) A.used('archipelago'); } } else if ((q.wait -= h) <= 0) q.skim = 0;
    if (q.over && len(flat(m.vel, m.up)) > 2) { const o = q.wake[q.wake.length - 1]; if (!o || dist(o.p, m.foot) > 0.45) q.wake.push({ p: [...m.foot], u: [...m.up], x: norm(cross(flat(m.vel, m.up), m.up)), t: 0, n: [0, 1, 2, 3].map(() => A.r()), deep: -A.W.height(b, m.up), cut: !o || dist(o.p, m.foot) > 1.6 }); }
  },
  draw(A, q, L, cam, dt) {
    const fx = L.fx, n = A.night; if (q.veil > 0) bell(fx, A, q.veil, n); for (const s of q.splits) { split(fx, s, n); s.fresh = false; } if (q.wake.length > 1) wake(fx, A, q.wake, n); for (const o of q.drops) ripple(fx, A, o, n);
    if (q.over) { const m = A.me, p = mad(sub(m.foot, fx.c), m.up, 0.25), last = q.skim < 1.2 ? 0.6 + 0.4 * Math.cos(q.skim * 15) : 1; halo(fx, p, 0.6, COL, 0.16 * last * mix(1.2, 0.7, n)); if (n > 0.05) fx.lamp(p[0], p[1], p[2], 13, 4.5 * n * last * COL[0], 4.5 * n * last * COL[1], 4.5 * n * last * COL[2]); const v = m.vel; for (let i = 0, k = dt * 5 * Math.min(12, len(v)); i < k; i++) { const s = Math.random() < 0.5 ? -1 : 1, x = cross(norm(flat(v, m.up)), m.up), o = mad(m.foot, x, s * 0.2), w = mad(mad(mul(v, 0.35), x, s * (0.8 + 1.8 * Math.random())), m.up, 1 + 1.8 * Math.random()); if (Number.isFinite(x[0])) fx.ember(o[0], o[1], o[2], w[0], w[1], w[2], 0.014 + 0.012 * Math.random(), 0.35 + 0.35 * Math.random(), 1); } }
  }
};

const ring = (c, x, y, r, N, f) => { const P = []; for (let i = 0; i <= N; i++) { const a = i / N * TAU; P.push(mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), cross(x, y), f ? f(a) : 0)); } return P; };
// Water that runs down round the traveller like the skin of a bell, and rings that sink through it.
function bell(fx, A, left, night) {
  const m = A.me, u = m.up, x = anyPerp(u), y = cross(u, x), c = sub(m.foot, fx.c), t = A.time, big = m.mode === 'ride' ? 2 : 1, k = ss(0, 0.35, left) * ss(0, 0.16, CLEAR.veil - left), D = mix(0.72, 0.58, night) * k, H = 2.55 * big, wide = e => (0.28 + 1.2 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.62 * e))) * big * mix(0.6, 1, k), N = 16;
  // Broad soft sheets make the skin, a few fine runnels give it movement. Thin lines alone would look like a cage.
  const sheet = (a0, turn, sway) => { const P = []; for (let i = 0; i < N; i++) { const e = i / (N - 1), a = a0 + turn * t + sway * Math.sin(e * 5 - t * 7 + a0 * 3), r = wide(e) * (1 + 0.03 * Math.sin(e * 9 - t * 11 + a0 * 2)); P.push(mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), u, H * (1 - e) ** 1.15 + 0.06)); } return P; };
  for (let j = 0; j < 14; j++) strand(fx, sheet(j / 14 * TAU, 0.35, 0.1), e => (0.1 + 0.3 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.7 * e))) * big, e => 0.2 * D * ss(0, 0.2, e) * (0.75 + 0.25 * Math.sin(e * 7 - t * 9 + j * 2.4)), j * 1.3, SEA);
  for (let j = 0; j < 7; j++) strand(fx, sheet(j / 7 * TAU + 0.2, 0.6, 0.2), e => 0.012 + 0.022 * e, e => 0.7 * D * ss(0, 0.25, e) * sat(0.2 + 1.1 * Math.sin(e * 8 - t * 12 + j * 1.9)), j * 2.1, SEA);
  strand(fx, ring(mad(c, u, 0.08), x, y, wide(1) * 1.05, 48, a => 0.03 * Math.sin(a * 7 - t * 6)), 0.13, 0.4 * D, 5, SEA); halo(fx, mad(c, u, 1.1 * big), 1.7 * big, COL, 0.1 * D);
  if (night > 0.05) { const p = mad(c, u, 1.4); fx.lamp(p[0], p[1], p[2], 15, 4.5 * k * night * COL[0], 4.5 * k * night * COL[1], 4.5 * k * night * COL[2]); }
}
// The veil breaks: a crown of water thrown outward, highest where the blow came from.
function split(fx, o, night) {
  const u = o.u, x = o.x, y = cross(u, x), c = sub(o.p, fx.c), e = sat(o.t / 0.8), R = 1.3 + 4.2 * (1 - (1 - e) ** 2.2), k = (1 - e) ** 1.3, D = mix(1.4, 0.65, night) * k, up = a => (0.55 + 0.5 * Math.cos(a)) * Math.sin(Math.PI * Math.min(1, 0.12 + e)) * (1 + 0.3 * Math.sin(a * 9 + 1.3));
  strand(fx, ring(mad(c, u, 0.1), x, y, R * 0.97, 72, a => 0.12 * up(a)), 0.3 * (1 - 0.4 * e), 0.3 * D, 2.7, SEA);
  // A wall of water: many soft tongues, no two alike, that lean outward and part into spray at the top.
  for (let i = 0; i < 64; i++) {
    const z = k => { const v = Math.sin((i + 1) * k) * 43758.5; return v - Math.floor(v); }, a = (i + 1.6 * (z(12.9) - 0.5)) / 64 * TAU, b = a + 0.16 * (z(7.7) - 0.5), v = w => mad(mul(x, Math.cos(w)), y, Math.sin(w)), h = up(a) * (0.5 + 1.3 * z(4.1) ** 1.6), r = R * (0.94 + 0.1 * z(9.3)), out = (0.25 + 0.5 * z(5.9)) * (0.4 + e), at = q => mad(mad(c, v(mix(a, b, q)), r + out * q * q), u, 0.05 + h * 1.5 * (q - 0.3 * q * q));
    strand(fx, [0, 0.25, 0.5, 0.75, 1].map(at), q => (0.07 + 0.16 * z(3.3)) * (1 - 0.75 * q), q => 0.34 * D * (1 - q) ** 0.7, i, SEA); if (i % 2) strand(fx, [0.35, 0.65, 1].map(at), q => 0.018 * (1 - 0.6 * q), q => 0.7 * D * Math.sin(Math.PI * Math.min(1, q + 0.15)), i, FOAM);
  }
  halo(fx, mad(c, u, 1), 1.6, COL, 0.3 * Math.exp(-o.t * 16)); if (!o.fresh) return; for (let i = 0; i < 42; i++) { const a = Math.random() * TAU, v = mad(mad(mul(x, Math.cos(a)), y, Math.sin(a)), u, 0.3 + 0.7 * Math.random()), p = mad(mad(o.p, v, 1.1), u, 0.5), s = 3 + 5 * Math.random(); fx.ember(p[0], p[1], p[2], v[0] * s, v[1] * s, v[2] * s, 0.016 + 0.018 * Math.random(), 0.5 + 0.5 * Math.random(), 1); }
}
// The place of a wave right now: what lies on the water goes up and down with it.
const float = (A, fx, p, h, deep) => { const d = A.W.dir(A.body, p); return sub(A.W.at(A.body, d, A.W.swell(A.body, d, deep) + h), fx.c); };
// The water parts behind the runner: two soft furrows that open, and broken foam that thins out between them.
function wake(fx, A, W, night) {
  const D = mix(1.1, 0.55, night), runs = []; W.forEach((o, i) => { if (o.cut || !i) runs.push([]); runs[runs.length - 1].push(o); });
  for (const Q of runs) if (Q.length > 1) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
    const P = [], K = []; for (const o of Q) { const e = o.t / 1.7, n = o.n[j], r = j === 0 ? 0.14 + 2.5 * e ** 0.8 : (0.1 + (0.6 * j - 0.1) * e ** 0.75) * (0.7 + 0.6 * n); P.push(float(A, fx, mad(o.p, o.x, s * r), 0.05 + (j ? 0.02 : 0.14 * Math.sin(Math.PI * Math.min(1, e * 2.5))), o.deep)); K.push((1 - e) ** 1.5 * (j ? sat(n * 3.6 - 1.7) : 0.7 + 0.3 * n)); }
    const at = e => K[Math.round(e * (K.length - 1))]; strand(fx, P, j ? e => 0.02 + 0.06 * at(e) : e => 0.1 + 0.3 * (1 - e), e => (j ? 0.9 : mix(0.26, 0.4, night)) * D * at(e), j * 1.9 + s, j ? FOAM : SEA);
  }
}
function ripple(fx, A, o, night) { const u = o.u, x = anyPerp(u), y = cross(u, x), c = A.W.at(A.body, u, 0), e = o.t / 1.2, D = mix(0.7, 0.4, night) * (1 - e) ** 1.6, r = 0.2 + 1.4 * Math.sqrt(e), P = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU; P.push(float(A, fx, mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), 0.05, o.deep)); } strand(fx, P, 0.05, 0.6 * D, 4, FOAM); }
