// The barren warden's own attack: its stones leave the spark, stand round the traveller and close. What they close round is the hollow they have
// always kept, and that hollow is the one place to stand in: a ring of warm light on the ground marks it from the first moment.
// At the last stage they open and close once more, round a second hollow a few steps away.
// The clock of a closing runs in tick(), so it goes on to its own end whatever the warden does next, also after it has struck, because the stones still have to open.
import { tang, level } from './common.js';
import { clamp, sat, mix, ss, TAU, sub, mad, dot, len, dist, rotAxis } from '../math.js';
const { sin, max, min, abs } = Math;

// gap: half the width of the hollow at each stage. far: where the stones wait, so how much ground is struck. near, step: how far from the traveller the hollow lies.
// shut: seconds in which they close. hold: seconds they stay closed. again: warning of the second one. dmg: damage.
export const CLOSE = { gap: [2.9, 2.6, 2.4], far: 11, near: 3, step: 1.1, shut: 0.32, hold: 0.32, open: 1.9, again: 1.2, dmg: 12 };
// How far the faces of the stones still are from the middle of the hollow.
export const front = z => mix(z.far, z.r, sat((z.t - z.T) / CLOSE.shut) ** 2);
// All of it over: the stones are back with the spark.
export const spent = z => (z.cut ? z.cutT > 1.6 : z.t > z.T + CLOSE.shut + CLOSE.hold + CLOSE.open);

const ZONE = {
  close: true,
  step(A, z) {
    if (z.t < z.T) return false; const m = A.me, v = sub(m.foot, z.p), y = dot(v, m.up), l = len(tang(v, m.up)), f = front(z);
    if (!z.did && l > z.r + 0.3 && l > f - 0.2 && l < z.far + 0.8 && y < 7 && y > -5) { z.did = true; A.land(z.by, z.n); }
    if (z.t < z.T + CLOSE.shut) return false; z.done = true; A.say('slam', { pos: [...z.p], r: z.r + 2.2 }); return true;
  },
  trace(A, z, up) { const x = level(z.dir, up); return Array.from({ length: 40 }, (_, i) => mad(A.ground(mad(z.p, rotAxis(x, up, i / 40 * TAU), z.r)), up, 0.05)); },
  // the hollow in warm light, threads of it round the edge, and all round it dark tongues with cold edges that creep inward with the stones
  paint(look, z, k, on, fence) {
    const fx = look.fx, c = fx.c, up = z.up, P = z.ring, n = P.length, X = z.p[0] - c[0], Y = z.p[1] - c[1], Z = z.p[2] - c[2], beat = 0.85 + 0.15 * sin(fx.t * 9), reach = mix(z.far, z.r + 0.8, k ** 1.4), a = (0.55 + 0.45 * k) * on;
    fx.patch(X, Y, Z, z.far + 2, z.a, 0.3, z.a * 2, 0.62 * on, up, 0); fx.patch(X + up[0] * 1.3, Y + up[1] * 1.3, Z + up[2] * 1.3, z.r * 1.15 + 1.1, 1, 0.72, 0.38, (2.1 + 1.6 * k) * beat * on, up, 1); fx.patch(X, Y, Z, z.far + 3, 0.36, 0.45, 1, (0.8 + 2.4 * k * k) * on, up, 2 + reach);
    for (const [q, w, h, g] of [[0, 0.1 + 0.05 * k, 0.1, 2.6 * beat], [-0.09, 0.05, 0.06, 1.3], [0.01, 0.07, 0.35 + 0.5 * k, 0.9 * k]]) for (let i = 0; i <= n; i++) { const p = P[i % n], ox = p[0] - z.p[0], oy = p[1] - z.p[1], oz = p[2] - z.p[2], l = 1 / (Math.hypot(ox, oy, oz) || 1); fx.pt(X + ox * (1 + q) + up[0] * h, Y + oy * (1 + q) + up[1] * h, Z + oz * (1 + q) + up[2] * h, w, (up[1] * oz - up[2] * oy) * l, (up[2] * ox - up[0] * oz) * l, (up[0] * oy - up[1] * ox) * l, i / n, 1, 0.95, 0.85, g * on, z.r + q, 1, z.r * TAU, i < n ? 1 : 0); }
    if (Math.random() < 0.35 * on) { const p = P[Math.random() * n | 0], f = 0.15 + 0.85 * Math.random(), e = i => z.p[i] + (p[i] - z.p[i]) * f; fx.ember(e(0), e(1), e(2), up[0] * 1.2, up[1] * 1.2, up[2] * 1.2, 0.018 + 0.02 * Math.random(), 1.2, 0); }
    const T = z.tongues; if (T) for (let i = 0; i < T.length; i++) { const q = T[i], s = sat(k * 1.5 - q.s * 0.35), R0 = z.far + 0.6, R1 = mix(R0 - 1.5, reach, s); for (let j = 0; j < 7; j++) { const u = j / 6, r = mix(R0, R1, u), f = clamp((R0 - r) / (R0 - z.r) * 5, 0, 5), e = min(4, f | 0), b = f - e, p = o => mix(q.p[e][o], q.p[e + 1][o], b), d = o => q.p[e + 1][o] - q.p[e][o]; fx.pt(p(0) - c[0], p(1) - c[1], p(2) - c[2], (0.5 + 0.35 * k) * (1 - 0.8 * u) * min(1, u * 3 + 0.2), d(0), d(1), d(2), u * 0.35, 0.7 + 1.5 * k, 0, 0, on, q.s * 9, 3, 6, j < 6 ? 1 : 0); } }
  },
  escape(pos, up, slack) { const v = tang(sub(this.p, pos), up), l = len(v), R = this.r - 0.7 * slack; return l < R || l > this.far + 1 + slack ? null : { go: v.map(x => x / l) }; }
};

// Where the hollow opens: a few steps from the traveller, on level ground and out in the open. Before him or beside him, never at his back, because the eye looks over his shoulder at the warden.
export function hollow(A, e, to, last) {
  const m = A.me, L = A.hold && A.hold.L, d = CLOSE.near + CLOSE.step * A.r(), a0 = A.r() * TAU, side = A.r(); let best = null, bs = 1e9; for (let i = 0; i < 12; i++) {
    const w = rotAxis(to, m.up, a0 + i / 12 * TAU), p = A.ground(mad(m.foot, w, d)); let s = abs(dot(sub(p, m.foot), m.up)) * 2 + 5 * max(0, 0.45 + dot(w, to)) + /* to: from the warden to the traveller */ 0.8 * abs(((i / 12 + side) % 1) - 0.5) + (L ? 1.2 * max(0, 9 - dist(p, L.p)) : 0) + (A.between(m.foot, p) ? 1.5 : 0) + (last ? 3 * max(0, 3 - dist(p, last.p)) : 0); if (s < bs) { bs = s; best = p; } }
  return best;
}
// Lets the stones close after T seconds.
export function closing(A, e, to, T, last = null) {
  const p = hollow(A, e, to, last), r = CLOSE.gap[e.stage] * (A.setting === 'light' ? 1.2 : 1), up = e.up, a = A.r(), z = { ...ZONE, p, r, far: CLOSE.far, up, dir: last ? last.dir : level(rotAxis(to, up, a * TAU), up), turn: last ? 0 : 0.9, a, /* the second time every stone keeps its side */ t: 0, T, by: e, n: CLOSE.dmg, cutT: 0 };
  z.tongues = Array.from({ length: 13 }, (_, i) => { const w = rotAxis(z.dir, up, (i + 0.35 * sin(i * 5 + a * 9)) / 13 * TAU); return { s: (i * 0.618 + a) % 1, p: Array.from({ length: 6 }, (_, j) => { const f = j / 5; return mad(A.ground(mad(p, rotAxis(w, up, 0.13 * sin(f * 4 + i * 2)), mix(z.far + 0.6, r, f))), up, 0.12); }) }; });
  A.zones.push(z); (e.closing ||= []).push(z); A.fell(p, r + 0.6); A.fell(mad(p, sub(A.me.foot, p), 0.5), 1.6); return z; // no rock stands in the hollow or on the way there
}

export const close = {
  wind: 2, over: 1, hint: 'Stand in the ring of warm light: the stones close on everything else',
  start(A, e, to) { e.shutT = 0; closing(A, e, to, e.windT); },
  // at the last stage a second one follows as soon as the first has shut; the warden does not come to rest before that one is over
  run(A, e, h, to) { const L = e.closing || [], z = L[L.length - 1]; if (e.stage < 2 || !z || z.cut) return; if (!z.last && z.done) { closing(A, e, to, CLOSE.again * A.tune.wind, z).last = true; e.shutT = 0; } e.shutT = (e.shutT || 0) + h; if (e.shutT < 3.5 && !(z.last && z.done)) e.t = min(e.t, 0.42); }
};
// Every slice, in every state: the clocks of all closings, and which of them were called off.
export function tick(A, e, h) { const L = e.closing; if (!L || !L.length) return; for (const z of L) { if (!z.done && !z.cut && !A.zones.includes(z)) z.cut = true; if (z.cut) z.cutT += h; else z.t += h; } if (spent(L[0])) L.shift(); }
