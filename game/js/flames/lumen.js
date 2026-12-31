// Driftlight, the flame of the luminous worlds. It deepens the sweep: the third of a chain leaves light behind.
// In a fight that is one light to walk through, for 5 of your own. Otherwise a few lights come free and drift along.
import { TAU, sat, mix, ss, add, sub, mul, mad, cross, len, anyPerp, rotAxis } from '../math.js';
import { bead } from './common.js';

export const DRIFT = { gain: 5, wait: 4, stay: 6, ahead: 2.7, free: 3, most: 6, life: 25 };
const COL = [0.42, 1, 0.9];

export const lumen = {
  kind: 'lumen', name: 'Driftlight', built: true, col: COL,
  won: 'The third sweep leaves light in the air', tip: 'Sweep three times in a row: the third leaves a light in the air. In a fight, walk through it',
  state: () => ({ wait: 0, lights: [], n: 0 }),
  acted(A, q, e) {
    if (e.kind !== 'sweep' || e.step !== 2) return; const m = A.me, at = mad(mad(m.foot, e.dir, DRIFT.ahead), m.up, 1.15);
    if (A.hot) { if (q.wait > 0) return; q.wait = DRIFT.wait; A.drop({ p: at, light: DRIFT.gain, T: DRIFT.stay, r: 1.5, col: COL }); A.used('lumen'); return; }
    const L = q.lights; for (let i = 0; i < DRIFT.free; i++) { if (L.length >= DRIFT.most) { const o = L.shift(); o.t = Math.max(o.t, DRIFT.life - 1.2); q.last = o; } const s = rotAxis(e.dir, m.up, (i - 1) * 0.7); L.push({ p: mad(mad(m.foot, s, 1.9), m.up, 1 + 0.3 * i), v: mad(mul(s, 3.5), m.up, 1.6), t: 0, i: q.n++, ph: A.r() * TAU }); } A.used('lumen');
  },
  tick(A, q, h) {
    q.wait = Math.max(0, q.wait - h); const m = A.me, L = q.lights; if (!L.length) return; const x = anyPerp(m.up), y = cross(m.up, x);
    L.forEach((o, k) => { // each has a place of its own round the traveller and is in no hurry to get there
      o.t += h; const a = o.ph + o.i * 2.4 + A.time * (0.16 + 0.05 * (o.i % 3)), R = 2.4 + 0.5 * (o.i % 4) + 0.5 * Math.sin(A.time * 0.6 + o.ph), y0 = 1.7 + 0.42 * (k % 3) + 0.35 * Math.sin(A.time * 0.9 + o.ph * 2), g = mad(mad(mad(m.foot, x, Math.cos(a) * R), y, Math.sin(a) * R), m.up, y0), d = sub(g, o.p), l = len(d);
      if (l > 60) { o.p = g; o.v = [...m.vel]; return; } const k1 = 5 + 0.25 * l; o.v = add(mul(o.v, Math.exp(-2.6 * h)), mul(d, k1 * h)); o.p = mad(o.p, o.v, h); const low = A.W.dir(A.body, o.p), up = len(sub(o.p, A.body.pos)) - A.body.R - A.W.surface(A.body, low); if (up < 0.5) o.p = mad(o.p, low, 0.5 - up);
    });
    q.lights = L.filter(o => o.t < DRIFT.life && m.mode !== 'ship');
  },
  draw(A, q, L, cam, dt) {
    const fx = L.fx, c = fx.c, n = A.night, B = q.lights; if (!B.length) return; let w = 0, mid = [0, 0, 0];
    for (const o of B) { const k = ss(0, 0.7, o.t) * ss(DRIFT.life, DRIFT.life - 2.5, o.t); bead(fx, sub(o.p, c), o.v, k * mix(0.75, 1, n), 0.8 + 0.2 * Math.sin(A.time * 2.1 + o.ph), o.ph, COL, dt); w += k; mid = mad(mid, o.p, k); }
    if (n > 0.03 && w > 0.05) { const p = sub(mul(mid, 1 / w), c), k = n * sat(w / 3) * (0.75 + 0.25 * sat(w / 6)); fx.lamp(p[0], p[1], p[2], 30, 9 * k * COL[0], 9 * k * COL[1], 9 * k * COL[2]); } // one lamp for all of them: the picture carries only eight
  }
};
