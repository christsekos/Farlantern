// Hollow step, the flame of the barren worlds. It deepens the jump: a second step in the air, on a pane of light that holds for one boot and breaks.
// With the jetpack empty, holding Space sinks slowly on feathers of light. player.js does the moving (limbs.step, limbs.glide); here is when, and how it looks.
import { TAU, sat, mix, ss, add, sub, mul, mad, cross, dot, norm, anyPerp } from '../math.js';
import { halo, pure, soft } from './common.js';

const COL = [0.86, 0.8, 1], DOWN = [0.72, 0.6, 1], LINE = pure(COL), HOLD = 0.13, LIFE = 0.95;
export const barren = {
  kind: 'barren', name: 'Hollow step', built: true, col: COL,
  won: 'The air holds you for one more step', tip: 'Press Space again in the air for a second step. With an empty jetpack, hold it to glide down',
  state: () => ({ steps: [], wing: 0, on: false, ref: 0, look: 0 }),
  heard(A, q, n) { if (n !== 'hop') return; const m = A.me, up = [...m.up], x = norm(cross(m.f, up)); q.steps.push({ p: mad(m.foot, up, -0.06), up, x: Number.isFinite(x[0]) ? x : anyPerp(up), t: 0, ph: A.r() * TAU, fresh: true }); if (q.steps.length > 3) q.steps.shift(); A.used('barren'); },
  tick(A, q, h) {
    const m = A.me; A.limbs.step = A.limbs.glide = true; for (const s of q.steps) s.t += h; if (q.steps.length) q.steps = q.steps.filter(s => s.t < LIFE);
    // Gliding is told by the fall itself: slow, and no longer getting faster.
    if ((q.look -= h) <= 0) { q.look = 0.12; const v = dot(m.vel, m.up); q.on = m.mode === 'foot' && !A.down && m.off > 1 && v < -1.5 && v > -3 && Math.abs(v - q.ref) < 0.3; q.ref = v; }
    q.wing += (q.on ? 1 - q.wing : -q.wing) * Math.min(1, h * (q.on ? 5 : 8)); if (q.wing < 0.004) q.wing = 0;
  },
  draw(A, q, L, cam, dt) { for (const s of q.steps) { pane(L.fx, s, A.night); s.fresh = false; } if (q.wing > 0.01) feathers(L.fx, A, q.wing, dt); }
};

const line = (fx, P, w, a, seed, col = LINE) => { const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], t = norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), e = i / (n - 1), k = typeof w === 'function' ? w(e) : w, b = typeof a === 'function' ? a(e) : a, c = col || soft(DOWN, b); fx.pt(p[0], p[1], p[2], k, t[0], t[1], t[2], e, c[0], c[1], c[2], b, seed, 1, 1, i < n - 1 ? 1 : 0); } };

// Six sides and a smaller six inside. It opens under the boot, holds for a moment, then its sides fall away one by one.
function pane(fx, s, night) {
  const y = cross(s.up, s.x), o = sub(s.p, fx.c), open = 0.35 + 0.75 * (1 - Math.exp(-s.t * 16)), D = mix(1, 0.6, night), at = (a, r) => add(mul(s.x, Math.cos(a) * r), mul(y, Math.sin(a) * r));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + (r ? TAU / 12 : 0) + s.ph * 0.1, b = a + TAU / 6, R = open * (r ? 0.5 : 1), mid = at((a + b) / 2, R * 0.87), t = Math.max(0, s.t - HOLD - 0.045 * ((i * 5 + r * 3) % 7)), k = ss(LIFE, HOLD + 0.1, s.t), turn = t * 2.6 * (i % 2 ? 1 : -1), half = mul(sub(at(b, R), at(a, R)), 0.5 * (1 - 0.35 * sat(t * 1.6)));
    const c = mad(mad(add(o, mid), norm(mid), t * 0.9), s.up, -2.4 * t * t), d = add(mul(half, Math.cos(turn)), mul(s.up, Math.sin(turn) * 0.45 * open)); line(fx, [sub(c, d), mad(c, d, -0.33), mad(c, d, 0.33), add(c, d)], r ? 0.022 : 0.036, 1.5 * k * D, i + r * 7 + s.ph);
  }
  const f = Math.exp(-s.t * 9); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + s.ph * 0.1; line(fx, [add(o, at(a, open * 0.12)), add(o, at(a, open * 0.55)), add(o, at(a, open))], 0.02, 1.1 * f * D, i * 1.3); }
  halo(fx, o, 0.5 + 1.1 * (1 - f), COL, 0.42 * f * D); if (night > 0.05 && f > 0.05) fx.lamp(o[0], o[1], o[2], 11, 7 * f * night * COL[0], 7 * f * night * COL[1], 7 * f * night * COL[2]);
  if (s.fresh) for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = at(a, 1), p = mad(s.p, v, 0.6 * open); fx.ember(p[0], p[1], p[2], v[0] * 1.7 - s.up[0] * 0.8, v[1] * 1.7 - s.up[1] * 0.8, v[2] * 1.7 - s.up[2] * 0.8, 0.013, 0.5 + 0.7 * Math.random(), 1); }
}

// Plumes of light at both shoulders, bent upward by the air one sinks through. Each is a bright quill and soft down along it, so it reads as a feather and not as a wire.
function feathers(fx, A, k, dt) {
  const m = A.me, up = m.up, f = norm(mad(m.f, up, -dot(m.f, up))), r = norm(cross(f, up)), o = sub(mad(mad(m.foot, up, 1.36), f, -0.24), fx.c), T = A.time, D = mix(1, 0.5, A.night), J = 6, N = 12, w = ss(0, 1, k); if (!Number.isFinite(f[0] + r[0])) return;
  for (const s of [-1, 1]) for (let j = 0; j < J; j++) {
    const e = j / (J - 1), a = mix(-0.42, 0.78, e) * (0.4 + 0.6 * w) + 0.04 * Math.sin(T * 1.9 + j * 0.7), size = (1.25 + 0.85 * Math.sin(Math.PI * (0.25 + 0.6 * e))) * (0.3 + 0.7 * w);
    const at = u => { const l = size * u, bend = 0.62 * u * u * size + 0.05 * u * Math.sin(T * 4.6 - u * 3.5 + j * 0.8 + s); return mad(mad(mad(o, r, s * (0.13 + Math.cos(a) * l * (1 - 0.16 * u))), up, Math.sin(a) * l + bend), f, -0.34 * l - 0.2 * u * u); };
    const P = []; for (let i = 0; i < N; i++) P.push(at(i / (N - 1))); const full = u => Math.sin(Math.PI * Math.min(1, u * 0.84 + 0.16)) ** 0.8; // widest in the middle, closing to a point
    line(fx, P, u => 0.03 + 0.25 * full(u), u => 0.3 * w * D * (1 - 0.5 * u) * ss(1, 0.8, u), j * 1.7 + s, null); line(fx, P, u => 0.02 + 0.1 * full(u), u => 0.42 * w * D * (1 - 0.6 * u) * ss(1, 0.85, u), j * 2.9 + s, null); line(fx, P, u => 0.026 * (1 - u) ** 0.7 + 0.003, u => 1.1 * w * D * (1 - 0.7 * u), j * 1.3 + s, null);
    const tip = at(1); if (dt > 0 && Math.random() < dt * 1.6 * w) { const c = fx.c; fx.ember(tip[0] + c[0], tip[1] + c[1], tip[2] + c[2], m.vel[0] * 0.3, m.vel[1] * 0.3, m.vel[2] * 0.3, 0.013, 1.2, 1); }
  }
  if (A.night > 0.05) { const p = mad(o, up, 0.4); fx.lamp(p[0], p[1], p[2], 16, 4 * w * A.night * COL[0], 4 * w * A.night * COL[1], 4 * w * A.night * COL[2]); }
}
