// Toll, the flame of the ember worlds. It deepens the wave: it rolls out three times, each fainter, and rings like a bell.
// In quiet hours every dark lantern answers from far away, with a chime and a glow over the horizon.
import { TAU, sat, mix, ss, sub, mul, mad, cross, norm, len, dist, anyPerp } from '../math.js';
import { halo, strand, yonder } from './common.js';

export const TOLL = { k: [1, 0.45, 0.2], at: [0, 0.4, 0.82], call: 0.5, life: 3.6, T: 1.7 };
const COL = [1, 0.44, 0.2], GLOW = [1, 0.2, 0.035], GOLD = [1, 0.4, 0.1];
export const ember = {
  kind: 'ember', name: 'Toll', built: true, col: COL,
  won: 'The wave rings three times like a bell', tip: 'Hold click and let go: the wave now rolls out three times. In quiet hours, dark lanterns answer it',
  state: () => ({ bells: [], calls: [] }),
  acted(A, q, e) {
    if (e.kind !== 'wave') return; const m = A.me; for (let i = 1; i < 3; i++) A.ring({ R: e.r, power: e.power, k: TOLL.k[i], wait: TOLL.at[i], look: e.power * [1, 0.6, 0.35][i] });
    q.bells.push({ c: [...m.foot], u: [...m.up], p: e.power, t: 0, ph: A.r() * TAU }); if (q.bells.length > 2) q.bells.shift(); A.say('sound', { name: 'toll', gain: 0.55 + 0.45 * e.power }); A.used('ember');
    if (!A.hot && e.power >= TOLL.call && !q.calls.length) q.calls = (A.body.lanterns || []).filter(L => !L.lit && dist(L.p, m.pos) > 60).sort((a, b) => dist(a.p, m.pos) - dist(b.p, m.pos)).map((L, i) => ({ L, i, t: -1.1 - 0.75 * i }));
  },
  tick(A, q, h) {
    for (const o of q.bells) o.t += h; if (q.bells.length) q.bells = q.bells.filter(o => o.t < TOLL.T);
    for (const o of q.calls) { const was = o.t; o.t += h; if (was < 0 && o.t >= 0) A.say('sound', { name: 'answer', gain: 0.9 - 0.12 * o.i, dir: norm(sub(o.L.p, A.me.pos)), n: o.i }); } if (q.calls.length) q.calls = q.calls.filter(o => o.t < TOLL.life && !o.L.lit);
  },
  draw(A, q, L, cam, dt) { const fx = L.fx, n = A.night; for (const o of q.bells) bell(fx, o, n); for (const o of q.calls) if (o.t > 0) answer(A, fx, cam, o, n); }
};
const struck = (t, rate) => TOLL.at.reduce((s, a, i) => s + (t >= a ? [1, 0.58, 0.34][i] * Math.exp(-(t - a) * rate) * sat((t - a) * 30) : 0), 0);

// The traveller stands inside a bell of light. Every stroke makes it flare and shiver, and a ring leaves its mouth.
const SHAPE = [[2.1, 0.1], [1.66, 0.34], [1.27, 0.82], [1.05, 1.45], [0.95, 2.05], [0.78, 2.5], [0.42, 2.8], [0.05, 2.9]];
function bell(fx, o, night) {
  const B = struck(o.t, 4.2), x = anyPerp(o.u), y = cross(o.u, x), c = sub(o.c, fx.c), D = mix(1.25, 0.55, night) * (0.6 + 0.4 * o.p), sz = 0.85 + 0.2 * o.p, at = (a, r, h) => mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), o.u, h); if (B < 0.02) return;
  const shake = (a, h) => 1 + 0.045 * B * Math.sin(o.t * 46) * Math.cos(2 * a + o.ph) * (1 - h / 3); // a bell swings between two ovals
  for (let i = 0; i < 16; i++) { const a = o.ph + i / 16 * TAU, P = SHAPE.map(([r, h]) => at(a, r * sz * shake(a, h), h * sz)); strand(fx, P, e => 0.36 * (1 - 0.75 * e), e => 0.17 * B * D * (1 - 0.5 * e), i * 1.3, GLOW); if (i % 2) strand(fx, P, e => 0.012 + 0.014 * (1 - e), e => 0.4 * B * D * (1 - 0.6 * e), i * 1.7, GOLD); } // broad soft staves make a body, thin ones its shine
  for (const [j, w, k] of [[0, 0.11, 1.3], [1, 0.02, 0.5], [4, 0.05, 0.7], [5, 0.018, 0.5]]) { const [r, h] = SHAPE[j], P = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU; P.push(at(a, r * sz * shake(a, h), h * sz)); } strand(fx, P, w, k * B * D, j * 3, j ? GLOW : GOLD); }
  TOLL.at.forEach((t0, i) => { // the sound itself: fine rings that leave the mouth and thin out
    const t = o.t - t0; if (t <= 0 || t > 0.8) return; for (let j = 0; j < 2; j++) { const r = (1.95 + 9 * Math.max(0, t - j * 0.07)) * sz, a = [1, 0.58, 0.34][i] * (1 - t / 0.8) ** 2 * D * (j ? 0.5 : 1), P = []; for (let s = 0; s <= 48; s++) { const g = s / 48 * TAU; P.push(at(g, r * (1 + 0.012 * Math.sin(g * 6 + o.t * 30)), (0.9 + 0.5 * j + 0.8 * t) * sz)); } strand(fx, P, 0.035 + 0.05 * t, 0.9 * a, i * 5 + j, j ? GLOW : GOLD); }
  });
  if (night > 0.05) { const p = mad(c, o.u, 1.9); fx.lamp(p[0], p[1], p[2], 18, 9 * B * night * COL[0], 9 * B * night * COL[1], 9 * B * night * COL[2]); }
}
// A dark lantern answers: a dome of its own colour over the horizon, a shaft, and arcs that rise from it with every stroke. It has to be seen against a bright sky, so by day it is deeper in colour and much stronger.
function answer(A, fx, cam, o, night) {
  const raw = o.L.col || COL, day = 1 - night, col = raw.map(v => v ** (1 + 0.9 * day)), core = raw.map(v => mix(v, 1, 0.45)), p = yonder(A, cam, o.L.p), s = len(p) / 100, U = fx.up || [0, 1, 0], x = norm(cross(p, U)), t = o.t, k = ss(0, 0.25, t) * ss(TOLL.life, 1.6, t), B = 0.4 + 0.6 * Math.min(1, struck(t, 1.7)), D = mix(3.4, 1.7, night) * k * B;
  halo(fx, mad(p, U, 2 * s), 20 * s, col, 0.16 * D); halo(fx, mad(p, U, 1.6 * s), 8 * s, col, 0.45 * D); halo(fx, mad(p, U, 1.2 * s), 2.6 * s, core, 1.1 * D); const H = (17 + 7 * k) * s, P = []; for (let i = 0; i < 9; i++) P.push(mad(p, U, (i / 8 - 0.06) * H)); strand(fx, P, e => 1.1 * s * (1 - 0.7 * e), e => 0.6 * D * (1 - e) ** 1.3, 1, col); strand(fx, P, e => 0.24 * s * (1 - 0.6 * e), e => 1.1 * D * (1 - e), 2, core);
  TOLL.at.forEach((t0, i) => { const d = t - t0 * 1.4; if (d <= 0 || d > 1.7) return; const e = d / 1.7, r = (2 + 13 * e) * s, Q = []; for (let j = 0; j <= 28; j++) { const a = j / 28 * Math.PI; Q.push(mad(mad(p, x, Math.cos(a) * r), U, (0.8 + Math.sin(a) * 0.8 * r / s) * s)); } strand(fx, Q, v => (0.34 * (1 - 0.5 * e)) * s * Math.sin(Math.PI * v) ** 0.5 + 0.02 * s, v => [1, 0.6, 0.4][i] * (1 - e) ** 1.4 * k * mix(2.6, 0.9, night) * Math.sin(Math.PI * v) ** 0.7, i, col); });
}
