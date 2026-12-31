// Undersand, the flame of the dune worlds. It deepens the slip: a long, low run of light along the ground, through small foes and round a warden, with a small blast at its end.
// Used again too soon it is an ordinary slip. It stops before water, lava and walls, and leaves tracks that shimmer for a while.
import { TAU, sat, mix, ss, sub, mul, mad, cross, dot, norm, len, dist } from '../math.js';
import { halo, pure } from './common.js';

export const UNDER = { far: 8.5, v: 21, wait: 1.6, R: 4, power: 0.25, k: 0.55, tracks: 4 };
const COL = [1, 0.74, 0.36], LINE = pure(COL), flat = (v, u) => mad(v, u, -dot(v, u));
export const dune = {
  kind: 'dune', name: 'Undersand', built: true, col: COL,
  won: 'The slip runs far along the ground', tip: 'C now runs a long way along the ground, through small foes. It needs a moment before the next one',
  state: () => ({ wait: 0, runs: [], mine: null }),
  acted(A, q, e) {
    const m = A.me; if (e.kind !== 'dodge' || q.wait > 0 || m.off > 0.7 || A.slide) return; const dir = norm(flat(e.dir, m.up)); if (!Number.isFinite(dir[0]) || blocked(A, dir)) return;
    q.wait = UNDER.wait; e.impulse = [0, 0, 0]; q.mine = A.slide = { dir, v: UNDER.v, t: UNDER.far / UNDER.v }; q.runs.push({ P: [spot(A)], t: 0, ph: A.r() * TAU, on: true }); if (q.runs.length > 3) q.runs.shift(); A.used('dune');
  },
  tick(A, q, h) {
    q.wait = Math.max(0, q.wait - h); const m = A.me, s = q.mine, run = q.runs[q.runs.length - 1]; for (const r of q.runs) { if (!r.on) r.t += h; for (const p of r.P) p.t += h; } if (q.runs.length) q.runs = q.runs.filter(r => r.t < UNDER.tracks); if (!s) return; if (A.slide !== s) { q.mine = null; if (run) run.on = false; return; }
    s.dir = norm(flat(s.dir, m.up));
    A.foes((c, r, hh, hit, e) => { // round a warden, never through it
      if (e.kind !== 'warden') return; const v = flat(sub(c, m.foot), m.up), l = len(v), on = dot(v, s.dir), side = mad(v, s.dir, -on), R = r + 0.9; if (on < -0.2 || l > R + 3 || len(side) > R) return; let t = mad(s.dir, v, -on / Math.max(l * l, 0.01)); if (len(t) < 0.08) t = cross(m.up, v); s.dir = norm(mad(mul(norm(t), sat((R + 3 - l) / 2.2)), s.dir, 1 - sat((R + 3 - l) / 2.2) + 0.001)); if (l < R) s.dir = norm(mad(s.dir, v, -0.7 / Math.max(l, 0.3)));
    });
    if (blocked(A, s.dir)) s.t = 0; const P = run.P; if (dist(P[P.length - 1].p, m.foot) > 0.42) P.push(spot(A));
  },
  slid(A, q, s) { if (s !== q.mine) return; q.mine = null; const r = q.runs[q.runs.length - 1]; if (r) { r.on = false; r.P.push(spot(A)); } if (!A.down && A.me.mode === 'foot') A.ring({ R: UNDER.R, power: UNDER.power, k: UNDER.k }); },
  draw(A, q, L, cam, dt) { for (const r of q.runs) track(L.fx, A, r); if (q.mine) braid(L.fx, A, q.mine, dt); }
};
const spot = A => { const m = A.me, u = A.W.dir(A.body, m.foot); return { p: A.W.at(A.body, u, A.W.surface(A.body, u) + 0.07), u, t: 0 }; };
// A wall, open water or lava a step ahead?
function blocked(A, dir) { const m = A.me, b = A.body, W = A.W, h = d => W.surface(b, W.dir(b, mad(m.foot, dir, d))); if (h(0.9) - m.alt > 1.15 || h(1.6) - m.alt > 2.2) return true; return !!b.sea && W.height(b, W.dir(b, mad(m.foot, dir, 1.3))) < -0.2; }

// What stays on the ground: strands that cross each other like ripples in sand, bright at first, then only a shimmer.
function track(fx, A, r) {
  const P = r.P, n = P.length; if (n < 2) return; const D = mix(2.1, 0.55, A.night), T = A.time; // bright sand swallows light, so by day it has to be stronger
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
    const q = P[i], d = norm(sub(P[Math.min(n - 1, i + 1)].p, P[Math.max(0, i - 1)].p)), x = cross(d, q.u), e = i / (n - 1), old = q.t / UNDER.tracks, k = Math.exp(-q.t * 1.1) * 1.5 + 0.55 * sat(1 - old) * (0.55 + 0.45 * Math.sin(T * 6 - i * 0.9 + j * 2)), s = Math.sin(i * 0.62 + j * TAU / 4 + r.ph) * (0.26 + 0.05 * j), p = sub(mad(q.p, x, s), fx.c), a = k * D * sat(1.15 - old) * ss(0, 0.12, e) * (r.on ? 1 : ss(1, 0.9, e));
    fx.pt(p[0], p[1], p[2], mix(0.055, 0.035, A.night) + 0.03 * Math.exp(-q.t * 3), d[0], d[1], d[2], e, LINE[0], LINE[1], LINE[2], a, j * 2.3 + r.ph, 1, n * 0.42, i < n - 1 ? 1 : 0);
  }
  for (let i = 1; i < n; i += 3) { const q = P[i], p = sub(q.p, fx.c), a = 0.5 * Math.exp(-q.t * 1.5) * D; fx.patch(p[0], p[1], p[2], 1.1, COL[0], COL[1], COL[2], a, q.u, 1); }
}
// Round the traveller while the slip runs: light thrown up on both sides like the wave before a bow, and a braid of it past the knees and far behind.
function braid(fx, A, s, dt) {
  const m = A.me, u = m.up, d = s.dir, x = cross(d, u), o = sub(m.foot, fx.c), D = mix(1.7, 0.6, A.night), T = A.time, N = 14, on = ss(0, 0.09, UNDER.far / UNDER.v - s.t);
  for (const side of [-1, 1]) for (let j = 0; j < 6; j++) { const g = j / 5; for (let i = 0; i < N; i++) { const e = i / (N - 1), out = 0.1 + (0.35 + 1.15 * g) * e ** 0.75 * on, high = (0.1 + 0.95 * g) * Math.sin(Math.PI * e ** 0.62) * on * (1 + 0.18 * Math.sin(T * 31 - e * 9 + j * 2.1)), p = mad(mad(mad(o, d, 1.05 - (3.1 + 1.2 * (1 - g)) * e), x, side * out), u, 0.05 + high); fx.pt(p[0], p[1], p[2], (0.1 - 0.045 * g) * (1 - e) ** 0.8 + 0.006, d[0], d[1], d[2], e, LINE[0], LINE[1], LINE[2], 1.35 * D * ss(0, 0.08, e) * (1 - e), j * 1.9 + side, 1, 4, i < N - 1 ? 1 : 0); } }
  for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) { const e = i / (N - 1), a = j / 5 * TAU + T * 15 - e * 4.2, R = 0.2 + 0.32 * Math.sin(Math.PI * Math.min(1, e * 1.25 + 0.12)), p = mad(mad(mad(o, d, 0.9 - 4.2 * e), x, Math.cos(a) * R * 1.2), u, Math.max(0.06, 0.5 + Math.sin(a) * R - 0.3 * e)); fx.pt(p[0], p[1], p[2], 0.07 * (1 - e) + 0.008, d[0], d[1], d[2], e, LINE[0], LINE[1], LINE[2], 1.3 * D * ss(0, 0.1, e) * (1 - e), j * 1.9, 1, 4, i < N - 1 ? 1 : 0); }
  const h = mad(mad(o, d, 0.6), u, 0.35); halo(fx, h, 1, COL, 0.2 * D); fx.lamp(h[0], h[1], h[2], 13, 9 * COL[0], 9 * COL[1], 9 * COL[2]);
  for (let i = 0, n = dt * 260; i < n; i++) { const b = (Math.random() - 0.5) * 1.5, p = mad(mad(mad(m.foot, x, b), u, 0.08), d, 0.6 - Math.random()), v = mad(mad(mul(d, 3 - 5 * Math.random()), u, 1.4 + 2.8 * Math.random()), x, b * 3); fx.ember(p[0], p[1], p[2], v[0], v[1], v[2], 0.014 + 0.016 * Math.random(), 0.4 + 0.6 * Math.random(), 0); }
}
