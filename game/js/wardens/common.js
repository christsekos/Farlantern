// The present warden's way of fighting, and what every warden can fall back on. index.js explains how a warden is described.
import { rotAxis, clamp, mad, dot, len, mul, anyPerp } from '../math.js';

const fin = v => Array.isArray(v) && v.length > 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
export const tang = (v, up) => mad(v, up, -dot(v, up));
// Level unit direction of v, or of `alt`, or any.
export const level = (v, up, alt) => { for (const q of [v, alt]) if (fin(q)) { const t = tang(q, up), l = len(t); if (l > 1e-6) return mul(t, 1 / l); } return anyPerp(up); };

// A heavy blow on a marked ring in front of it.
export const slam = { wind: 1.35, hint: 'Step out of the ring before it lands', start(A, e, to) { A.zones.push({ p: A.ground(mad(e.pos, to, 6.5)) /* where its slabs come down */, r: 6.2, t: 0, T: e.windT, by: e, n: 13 }); } };
// A sweep over the ground, to be jumped. The zone only shows it: the blow itself is dealt in land().
export const low = { wind: 1.1, over: 1, hint: 'Jump over the low sweep', start(A, e, to) { A.zones.push({ p: A.ground(e.pos), r: 14, dir: to, low: true, t: 0, T: e.windT, by: e }); }, land(A, e, to, l) { const a = Math.acos(clamp(dot(to, e.dir), -1, 1)); if (l < 14 && a < 1.25 && A.me.off < 1.1) A.land(e, 11); } };
// Splinters that come down where the traveller is and will be.
export const rain = { wind: 1.3, hint: 'Keep moving, out of the rings', start(A, e) { const m = A.me, k = A.setting === 'light' ? 2 : 3 + (e.stage > 1 ? 1 : 0), x = level(m.vel, m.up, m.f); for (let i = 0; i < k; i++) A.zones.push({ p: A.ground(i ? mad(m.foot, rotAxis(x, m.up, A.r.range(-1.6, 1.6)), 2 + i * 2.6) : m.foot), r: 2.7, t: 0, T: e.windT + i * 0.3, by: e, n: 9, fall: true }); } };

export const COMMON = {
  Look: null,
  moves: { slam, low, rain },
  pick(A, e, l) { return l < 14 ? (A.r() < 0.55 ? 'slam' : e.stage > 0 ? 'low' : 'slam') : e.stage > 1 || l > 20 ? 'rain' : null; },
  size: () => ({ r: 5.4, h: 22 }),
  skirt: e => [5.6, 6, 4.2][e.stage], // how far out its slabs stand in each shape: nobody walks in between them
  eye: () => ({ r: 5.6, h: 21, aim: 6, top: 15, mark: 19 })
};
