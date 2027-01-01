// The world at the hole in the stars: where its ring of seven empty lanterns stands.
// What happens there is in course.js, the last warden in wardens/last.js, and what follows in ending.js.
import { KINDS, FLAMES } from './flames/index.js';
import { TAU, norm, sub, mad, mul, cross, dot, anyPerp, flat } from './math.js';

export const RING = { r: 22, reach: 3.4, solid: 0.95 };
// The middle of the widest plain of glass that has peaks in sight. The same place every time.
export function placeRing(W, b) {
  const H = d => b.terrain.height(d), at = (d, a, r) => { const x = anyPerp(d), y = cross(d, x); return norm(mad(mad(d, x, Math.cos(a) * r / b.R), y, Math.sin(a) * r / b.R)); }; let best = [0, 1, 0], bs = -1e9;
  for (let i = 0; i < 900; i++) {
    const y = 1 - 2 * (i + 0.5) / 900, q = Math.sqrt(1 - y * y), d = [Math.cos(i * 2.39996) * q, y, Math.sin(i * 2.39996) * q]; if (H(d) > -6) continue; let free = 0, peak = 0, on = true;
    for (const r of [60, 140, 260, 420, 620, 900]) { for (let k = 0; on && k < 10; k++) if (H(at(d, k / 10 * TAU, r)) > -2) on = false; if (!on) break; free = r; } if (free < 420) continue;
    for (const r of [1500, 2200, 3200, 4400]) for (let k = 0; k < 14; k++) peak = Math.max(peak, (H(at(d, k / 14 * TAU, r)) - r * r / 2 / b.R) / r); const s = Math.min(free, 620) / 620 + Math.min(peak, 0.16) * 12; if (s > bs) { bs = s; best = d; }
  }
  const x = anyPerp(best), y = cross(best, x), out = -1; // the way in is from the side where the peaks stand behind the ring
  let a0 = 0, top = -1e9; for (let k = 0; k < 24; k++) { let m = -1e9; for (const r of [1500, 2200, 3200, 4400]) m = Math.max(m, H(at(best, k / 24 * TAU, r)) / r); if (m > top) { top = m; a0 = k / 24 * TAU; } }
  const ahead = mad(mul(x, Math.cos(a0)), y, Math.sin(a0)), start = norm(mad(best, ahead, out * 74 / b.R)); b.heart = { d: best, p: W.at(b, best, 0), start, f: flat(ahead, start), ahead };
  b.seven = KINDS.map((kind, i) => { const a = a0 + (i + 0.5) / 7 * TAU, d = at(best, a, RING.r), p = W.at(b, d, 0), f = flat(sub(b.heart.p, p), d); return { kind, i, d, p, h: 0, f: { f, u: d, r: norm(cross(f, d)) }, col: FLAMES[kind].col, lit: false }; });
}
// How much of the hole's rim is lit, and by whom: one colour for each flame, in the order of the seven.
export const rim = flames => KINDS.map(k => (flames.includes(k) ? FLAMES[k].col : null));
