// Rootlight, the flame of the verdant worlds. It deepens the scan: roots of light run out over the ground, hold every foe near and drag at a warden's feet.
// Outside a fight the scan reaches twice as far, and dark lanterns beyond it give a short glint over the horizon.
import { TAU, sat, mix, ss, add, sub, mul, mad, cross, norm, len, dist, anyPerp, rotAxis } from '../math.js';
import { halo, strand, yonder } from './common.js';

export const ROOT = { R: 22, hold: 2.5, slow: 2 / 3, drag: 4, rest: 14, far: 185, quiet: 9, glint: 2 };
const COL = [0.55, 1, 0.42], BARK = [0.2, 1, 0.12], LEAF = [0.34, 1, 0.1], GROW = 0.5;
export const verdant = {
  kind: 'verdant', name: 'Rootlight', built: true, col: COL, range: ROOT.far,
  won: 'The scan grows roots and sees twice as far', tip: 'Q now sees twice as far and finds dark lanterns. In a fight it holds every foe near you for a moment',
  state: () => ({ rest: 0, webs: [], holds: [], glints: [] }),
  scan(A, q, p) {
    const m = A.me; if (m.mode === 'ship') return; const got = [];
    if (q.rest <= 0) A.foes((c, r, hh, hit, f) => { if (!f.kind || dist(c, m.pos) - r > ROOT.R) return; if (f.kind === 'warden') A.drag(f, ROOT.slow, ROOT.drag); else if (!A.stun(f, ROOT.hold)) return; got.push({ f, r, hh, T: f.kind === 'warden' ? ROOT.drag : ROOT.hold, t: -0.02 * Math.max(0, dist(c, m.pos) - r), ph: A.r() * TAU }); });
    if (got.length) { q.rest = ROOT.rest; q.holds = got; q.webs.push(web(A, ROOT.R, got)); A.say('sound', { name: 'root' }); A.used('verdant'); }
    else if (!A.hot) {
      q.webs.push(web(A, ROOT.quiet, got)); A.used('verdant'); if (!q.glints.length) q.glints = (A.body.lanterns || []).filter(L => !L.lit && dist(L.p, m.pos) > ROOT.far).sort((a, b) => dist(a.p, m.pos) - dist(b.p, m.pos)).map((L, i) => ({ L, t: -0.5 - 0.22 * i }));
    }
    if (q.webs.length > 2) q.webs.shift();
  },
  tick(A, q, h) {
    q.rest = Math.max(0, q.rest - h); for (const L of [q.webs, q.holds, q.glints]) for (const o of L) o.t += h;
    if (q.webs.length) q.webs = q.webs.filter(o => o.t < o.T); if (q.holds.length) q.holds = q.holds.filter(o => o.t < o.T && (o.f.kind === 'warden' ? o.f.hp > 0 && o.f.state !== 'burn' : o.f.state === 'stun')); if (q.glints.length) q.glints = q.glints.filter(o => o.t < ROOT.glint && !o.L.lit);
  },
  draw(A, q, L, cam, dt) { const fx = L.fx, n = A.night; for (const o of q.webs) roots(fx, o, n); for (const o of q.holds) if (o.t > 0) grip(fx, o, n); for (const o of q.glints) if (o.t > 0) glint(A, fx, cam, o, n); }
};

// The roots are laid out once, over the ground as it is: some wander off on their own, one runs to every foe.
function web(A, R, got) {
  const m = A.me, b = A.body, W = A.W, u = [...m.up], x = anyPerp(u), y = cross(u, x), c = [...m.foot], P = [], fight = got.length > 0, ph = A.r() * TAU, N = 13, low = p => { const d = W.dir(b, p); return W.at(b, d, W.surface(b, d) + 0.07); };
  const lay = (v, l, way) => { const s = cross(u, v), a = (0.5 + 0.6 * A.r()) * (way ? 0.6 : 1), f = A.r() * TAU, Q = []; for (let k = 0; k < N; k++) { const e = k / (N - 1), w = a * Math.sin(Math.PI * e) * Math.sin(e * 7 + f) * Math.min(1, l / 9); Q.push(low(mad(mad(c, v, 0.3 + (l - 0.3) * e), s, w))); } P.push({ Q, g: l / R, s: A.r() * 20, way }); };
  for (const o of got.slice(0, 8)) { const v = sub(o.f.pos, c), f = sub(v, mul(u, v[0] * u[0] + v[1] * u[1] + v[2] * u[2])), l = len(f); if (l > 0.8) lay(mul(f, 1 / l), Math.max(0.9, l - o.r * 0.5), true); }
  for (let i = 0, n = fight ? 7 : 8; i < n; i++) { const a = ph + (i + 0.6 * (A.r() - 0.5)) / n * TAU; lay(add(mul(x, Math.cos(a)), mul(y, Math.sin(a))), R * (0.45 + 0.5 * A.r()), false); } return { c, u, P, t: 0, T: fight ? ROOT.hold + 0.5 : 1.7, fight };
}
function roots(fx, o, night) {
  const F = (1 - (1 - sat(o.t / GROW)) ** 2) * 1.02, back = ss(o.T - 0.75, o.T, o.t), D = mix(1.3, 0.5, night) * (o.fight ? 1 : 0.75), rel = p => sub(p, fx.c), lit = e => sat((F - e) * 8) * (1 - ss(1 - back * 1.3, 1.25 - back * 1.3, e)) * (1 + 1.5 * Math.exp(-Math.max(0, F - e) * 8) * (1 - sat(o.t / GROW - 0.4)));
  o.P.forEach((r, i) => {
    const Q = r.Q.map(rel), n = Q.length - 1, run = e => 0.62 + 0.6 * (0.5 + 0.5 * Math.cos((e * r.g * 3 - o.t * 1.5) * TAU)) ** 4;
    strand(fx, Q, e => 0.075 * (1 - 0.8 * e) + 0.012, e => 0.6 * D * lit(e * r.g) * run(e), r.s, BARK); strand(fx, Q.map((p, k) => mad(mad(p, o.u, 0.05), cross(o.u, norm(sub(Q[Math.min(n, k + 1)], Q[Math.max(0, k - 1)]))), 0.13 * Math.sin(k * 1.35 + r.s) * (1 - k / n))), e => 0.03 * (1 - 0.7 * e) + 0.006, e => 0.6 * D * lit(e * r.g), r.s + 3, LEAF);
    for (let k = 2; k < n; k += 2) { // a side root and two young leaves
      const a = lit((k / n + 0.05) * r.g); if (a < 0.03) continue; const d = norm(sub(Q[k + 1], Q[k])), s = mul(cross(o.u, d), k % 4 ? 1 : -1), g = sat(o.t / GROW - k / n * r.g + 0.1), l = (1 - 0.5 * k / n) * g; strand(fx, [Q[k], mad(mad(Q[k], d, 0.45 * l), s, 0.35 * l), mad(mad(Q[k], d, 0.75 * l), s, 0.95 * l)], e => 0.035 * (1 - e) + 0.005, 0.6 * D * a, k + r.s, BARK); leaf(fx, Q[k], norm(add(add(mul(o.u, 1.1), s), mul(d, 0.5))), 0.46 * l, D * a, k); leaf(fx, Q[k], norm(add(add(mul(o.u, 1.3), mul(s, -0.8)), mul(d, 0.3))), 0.36 * l, D * a, k + 5);
    }
  });
  const f = Math.exp(-o.t * 6); if (f > 0.03) halo(fx, mad(rel(o.c), o.u, 0.3), 1.6, COL, 0.3 * f * D); if (night > 0.05) { const p = mad(rel(o.c), o.u, 1.4), a = night * (1 - back) * sat(o.t * 6) * (o.fight ? 1 : 0.5); fx.lamp(p[0], p[1], p[2], 20, 5.5 * a * COL[0], 5.5 * a * COL[1], 5.5 * a * COL[2]); }
}
const leaf = (fx, p, d, l, a, s) => { if (l > 0.03) strand(fx, [p, mad(p, d, l * 0.35), mad(p, d, l * 0.7), mad(p, d, l)], e => 0.3 * l * Math.sin(Math.PI * Math.min(1, e * 0.92 + 0.06)), 0.55 * a, s, LEAF); };
// Vines that climb a foe and close. On a warden they only reach its feet: it tears itself along.
function grip(fx, o, night) {
  const e = o.f, big = e.kind === 'warden', u = e.up, x = anyPerp(u), y = cross(u, x), G = 1 - (1 - sat(o.t / 0.4)) ** 2, k = ss(o.T, o.T - 0.4, o.t), D = mix(1.3, 0.62, night) * k, c = sub(e.kind === 'wisp' ? mad(e.pos, u, -o.hh) : e.pos, fx.c), R = big ? o.r * 1.05 : o.r * 1.1 + 0.12, H = big ? Math.min(4.6, o.hh * 1.2) : o.hh * 1.75, n = big ? 7 : 4, M = 13, sq = 1 - 0.05 * Math.sin(o.t * 9) * G;
  for (let i = 0; i < n; i++) {
    const a0 = o.ph + i / n * TAU, w = i % 2 ? 1 : 0.74, s = i % 2 ? 1 : -1, turn = (big ? 1.5 : 3.6) * s, P = []; for (let j = 0; j < M; j++) { const v = j / (M - 1) * G, a = a0 + turn * v, r = R * sq * (1.35 - 0.75 * ss(0, 0.35, v) + (big ? 0 : 0.1 * Math.sin(v * 9 + i))); P.push(mad(mad(mad(c, x, Math.cos(a) * r), y, Math.sin(a) * r), u, 0.05 + H * w * v)); }
    strand(fx, P, v => (big ? 0.2 : 0.075) * (1 - 0.8 * v) + 0.01, v => 0.7 * D * (0.7 + 0.5 * (0.5 + 0.5 * Math.cos((v * 1.5 - o.t * 1.3) * TAU)) ** 3), i * 2.1 + o.ph, BARK); for (let j = 3; j < M; j += 3) { const d = norm(sub(P[j], mad(c, u, 0.05 + H * w * j / (M - 1) * G))); leaf(fx, P[j], norm(mad(d, u, 0.9)), (big ? 0.85 : 0.42) * G, D, i + j); } halo(fx, P[M - 1], big ? 0.34 : 0.15, COL, 0.9 * D * G);
  }
}
// A green star over the horizon, where a lantern is still dark.
function glint(A, fx, cam, o, night) {
  const p = yonder(A, cam, o.L.p), U = fx.up || [0, 1, 0], k = ss(0, 0.22, o.t) * ss(ROOT.glint, 0.6, o.t), s = len(p) / 100, c = mad(p, U, 32 * s), x = norm(cross(p, U)), D = mix(3.2, 1.4, night) * k, t = rotAxis(x, norm(p), 0.785), arm = (v, l) => strand(fx, [-1, -0.55, -0.2, 0, 0.2, 0.55, 1].map(q => mad(c, v, q * l * s)), e => 0.42 * s * Math.sin(Math.PI * e) ** 4 + 0.03 * s, 1.1 * D, 2, BARK);
  strand(fx, [0, 0.25, 0.5, 0.75, 1].map(e => mad(p, U, 32 * s * e)), 0.2 * s, e => 0.5 * D * e, 4, BARK); // it stands above the woods, on a thread
  halo(fx, c, 11 * s, BARK, 0.24 * D); halo(fx, c, 2.4 * s, COL, 0.8 * D); halo(fx, c, 0.9 * s, [0.9, 1, 0.85], 2 * D); arm(U, 5 + 5 * k); arm(x, 3.5 + 3 * k); arm(t, 2); arm(rotAxis(t, norm(p), 1.571), 2);
}
