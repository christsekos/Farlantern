// Stillness, the flame of the glacial worlds. It deepens the turn: a blow turned back in time stops everything near, and holds a warden longer.
// With no foe near, the turn lays a pane of still light before the feet: a step over lava or water, or a foothold on a cliff.
import { TAU, sat, mix, ss, add, sub, mul, mad, cross, dot, norm, len, dist, anyPerp } from '../math.js';
import { halo, strand } from './common.js';

export const STILL = { R: 12, hold: 1.8, warden: 4.2, pane: 6, r: 1.3, most: 3 };
const COL = [0.62, 0.86, 1], ICE = [0.4, 0.72, 1], flat = (v, u) => mad(v, u, -dot(v, u));
export const glacial = {
  kind: 'glacial', name: 'Stillness', built: true, col: COL,
  won: 'A blow turned back stills all that is near', tip: 'Turn a blow back to still every foe near you. With none near, right click lays a step of light',
  state: () => ({ panes: [], rings: [], held: [] }),
  turned(A, q, e) {
    const m = A.me; if (e && e.kind === 'warden') e.stunT = Math.max(e.stunT, STILL.warden); q.held.length = 0;
    A.foes((c, r, hh, hit, f) => { if (dist(c, m.pos) - r > STILL.R) return; if (f === e && f.kind !== 'warden') f.stunT = Math.max(f.stunT, STILL.hold); else if (f.kind !== 'warden' && !A.stun(f, STILL.hold)) return; if (f.kind !== 'warden') q.held.push({ f, r, hh, up: hh, t: 0, ph: A.r() * TAU }); });
    q.rings.push(frost(A)); if (q.rings.length > 2) q.rings.shift(); A.used('glacial');
  },
  acted(A, q, e) {
    if (e.kind !== 'turn' || A.hot || A.me.mode !== 'foot') return; const m = A.me, b = A.body, W = A.W, air = m.off > 0.5, vz = dot(m.vel, m.up), f = norm(flat(e.dir, m.up)); if (!Number.isFinite(f[0])) return;
    // On foot: one stride ahead and a little higher. In the air: where the feet will be in a moment, so that it catches a fall.
    const at = air ? mad(mad(m.foot, flat(m.vel, m.up), 0.22), f, 0.7) : mad(m.foot, f, 1.75), u = W.dir(b, at), sea = b.sea ? 0.14 : -1e9, y = Math.max(air ? m.alt + Math.min(0, vz * 0.22) - 0.15 : m.alt + 0.3, sea); q.panes.push({ p: W.at(b, u, y), u, x: f, r: STILL.r, t: 0, ph: A.r() * TAU }); if (q.panes.length > STILL.most) q.panes.shift(); A.used('glacial');
  },
  tick(A, q, h) {
    for (const L of [q.panes, q.rings, q.held]) for (const o of L) o.t += h;
    if (q.panes.length) { q.panes = q.panes.filter(o => o.t < STILL.pane); A.limbs.panes = q.panes; } if (q.rings.length) q.rings = q.rings.filter(o => o.t < STILL.hold + 0.4); if (q.held.length) q.held = q.held.filter(o => o.t < STILL.hold && o.f.state === 'stun');
  },
  draw(A, q, L, cam, dt) { const fx = L.fx, n = A.night; for (const r of q.rings) still(fx, r, n); for (const o of q.held) cage(fx, o, n); q.panes.forEach((o, i) => crystal(fx, o, n, i === q.panes.length - 1)); }
};

// Ten branches of frost over the ground, laid out once so that they follow it, and dust that hangs where it was.
function frost(A) {
  const m = A.me, b = A.body, W = A.W, u = [...m.up], x = anyPerp(u), y = cross(u, x), c = [...m.foot], B = [], ph = A.r() * TAU, low = p => { const d = W.dir(b, p); return W.at(b, d, W.surface(b, d) + 0.09); };
  for (let i = 0; i < 10; i++) { const a = ph + (i + 0.35 * (A.r() - 0.5)) / 10 * TAU, R = STILL.R * (0.72 + 0.28 * A.r()), P = []; for (let k = 0; k < 7; k++) { const e = k / 6, w = a + 0.12 * Math.sin(k * 2.1 + i); P.push(low(mad(mad(c, x, Math.cos(w) * (0.7 + (R - 0.7) * e)), y, Math.sin(w) * (0.7 + (R - 0.7) * e)))); } B.push({ P, R }); }
  const D = []; for (let i = 0; i < 46; i++) { const a = A.r() * TAU, r = 1.6 + 9.5 * Math.sqrt(A.r()); D.push({ p: mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), u, 0.25 + 3.4 * A.r() ** 1.4), e: r / STILL.R, s: 0.05 + 0.07 * A.r() }); } return { c, u, B, D, t: 0 };
}
function still(fx, o, night) {
  const F = 1 - (1 - sat(o.t / 0.42)) ** 2.4, k = ss(STILL.hold + 0.4, STILL.hold - 0.5, o.t), D = mix(1.25, 0.6, night) * k, flash = Math.exp(-o.t * 7), rel = p => sub(p, fx.c), lit = e => sat((F - e) * 9) * (1 + 1.6 * Math.exp(-Math.max(0, F - e) * 9) * flash);
  o.B.forEach((b, i) => {
    const P = b.P.map(rel), n = P.length - 1, g = b.R / STILL.R; strand(fx, P, e => (0.075 * (1 - 0.8 * e) + 0.008) * (0.12 + 0.88 * ss(0, 0.16, e)), e => 0.95 * D * lit(e * g), i * 1.7, ICE);
    for (let j = 1; j < n; j++) { const d = sub(P[j + 1], P[j]), s = cross(o.u, d), l = 0.75 * (1 - 0.55 * j / n); for (const q of [-1, 1]) { const m = mad(mad(P[j], d, 0.42 * l), s, q * 0.4 * l), z = mad(mad(P[j], d, 0.95 * l), s, q * 0.62 * l); strand(fx, [P[j], m, z], e => 0.042 * (1 - e) + 0.006, 0.7 * D * lit((j + 0.6) / n * g), i + j * 0.7 + q, ICE); } }
  });
  if (F < 1) { const x = anyPerp(o.u), y = cross(o.u, x), c = mad(rel(o.c), o.u, 0.35), P = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU; P.push(mad(mad(c, x, Math.cos(a) * F * STILL.R), y, Math.sin(a) * F * STILL.R)); } strand(fx, P, 0.16, 0.8 * (1 - F) * D, 3, ICE); }
  for (const d of o.D) { const p = rel(d.p), a = lit(d.e) * ss(2.2, 5, len(p)); if (a > 0.02) halo(fx, p, d.s * mix(1.5, 1.1, night), COL, 0.8 * a * D); } // it does not drift, and that is the point
  if (night > 0.05) { const p = mad(rel(o.c), o.u, 1.6), a = night * k * (0.5 + 1.3 * flash); fx.lamp(p[0], p[1], p[2], 24, 7 * a * COL[0], 7 * a * COL[1], 7 * a * COL[2]); }
}
// Blades of clear ice closed round a foe that stands still.
function cage(fx, o, night) {
  const e = o.f, u = e.up, x = anyPerp(u), y = cross(u, x), k = ss(0, 0.12, o.t) * ss(STILL.hold, STILL.hold - 0.35, o.t), D = mix(1.2, 0.62, night) * k, c = sub(e.kind === 'wisp' ? mad(e.pos, u, -o.hh) : e.pos, fx.c), R = o.r * 1.15 + 0.15, H = o.hh * 2 + 0.3;
  for (let i = 0; i < 6; i++) { const a = o.ph + i / 6 * TAU, w = i % 2 ? 1 : 0.72, at = (r, h) => mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), u, h); const P = [0, 0.2, 0.45, 0.72, 1].map(v => at(R * (1.12 - 0.5 * v), 0.04 + H * 0.78 * w * v)); strand(fx, P, v => 0.012 + 0.1 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * v)) ** 1.5, 0.12 * D, i * 2.3 + o.ph, ICE); strand(fx, P, v => 0.03 * (1 - v) + 0.006, D, i * 1.9 + o.ph, ICE); }
  halo(fx, mad(c, u, H * 0.45), R * 1.5, COL, 0.07 * D * night); // by day a wide glow would only turn the snow grey
}
// The step: a snow crystal, round, that grows from its middle and thins out before it goes.
function crystal(fx, o, night, last) {
  const u = o.u, x = norm(flat(o.x, u)), y = cross(u, x), c = sub(o.p, fx.c), g = 1 - (1 - sat(o.t / 0.3)) ** 3, left = STILL.pane - o.t, k = ss(0, 0.9, left) * (left < 1.6 ? 0.72 + 0.28 * Math.cos(left * 13) : 1), D = mix(1.3, 0.62, night) * k, at = (a, r) => mad(mad(c, x, Math.cos(a) * r * o.r), y, Math.sin(a) * r * o.r);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; strand(fx, [at(a, 0.03), at(a, 0.5 * g), at(a, 0.96 * g)], e => 0.034 * (1 - 0.6 * e), 1.15 * D, i, ICE);
    for (let j = 0; j < 4; j++) { const r = 0.26 + 0.18 * j, l = (0.3 - 0.045 * j) * g; if (r > g) continue; for (const s of [-1, 1]) { const b = at(a, r), t = a + s * 1.05; strand(fx, [b, add(b, mul(sub(at(t, 1), c), l))], e => 0.022 * (1 - 0.6 * e), 0.9 * D, i + j + s, ICE); } } }
  for (const [r, w, a] of [[1, 0.03, 1], [0.86, 0.012, 0.6]]) { const P = []; for (let i = 0; i <= 36; i++) P.push(at(i / 36 * TAU, r * g)); strand(fx, P, w, a * D, r * 5, ICE); }
  fx.patch(c[0], c[1], c[2], o.r * 1.15 * g, COL[0], COL[1], COL[2], 0.3 * D, u, 1); const f = Math.exp(-o.t * 5); if (f > 0.03) halo(fx, c, 1.3, COL, 0.3 * f * D); if (last && night > 0.05) { const p = mad(c, u, 0.6); fx.lamp(p[0], p[1], p[2], 12, 3.2 * k * night * COL[0], 3.2 * k * night * COL[1], 3.2 * k * night * COL[2]); }
}
