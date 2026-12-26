// Dusk stalker: a six-limbed hunter with a bow-shaped back and a broken ring of horn round its face, like an eclipse.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const LIE = [-0.05, -0.22, 0.08, 0.2, 0.3, 0.3, 0.3]; // how each tail bone turns to lie along the ground
const S = Math.sin, C = Math.cos, PI = Math.PI;

// ---- Working on sculpted skin. Shared with wader.js and crystalback.js.
const far = (q, x, y, z, g) => { // distance to one solid, the same sum as flesh.js
  if (q[13]) { x = q[22] + (x - q[22]) / q[10]; y = q[23] + (y - q[23]) / q[11]; z = q[24] + (z - q[24]) / q[12]; } let d, px = x - q[1], py = y - q[2], pz = z - q[3];
  if (q[0] === 0) { const l2 = q[18], rr = q[19], yy = px * q[15] + py * q[16] + pz * q[17], zz = yy - l2, ux = px * l2 - q[15] * yy, uy = py * l2 - q[16] * yy, uz = pz * l2 - q[17] * yy, x2 = ux * ux + uy * uy + uz * uz, y2 = yy * yy * l2, z2 = zz * zz * l2, K = Math.sign(rr) * rr * rr * x2; d = Math.sign(zz) * q[20] * z2 > K ? Math.sqrt(x2 + z2) * q[21] - q[8] : Math.sign(yy) * q[20] * y2 < K ? Math.sqrt(x2 + y2) * q[21] - q[7] : (Math.sqrt(x2 * q[20] * q[21]) + yy * rr) * q[21] - q[7]; }
  else { if (q[16]) { const t = py * q[15] + pz * q[16]; pz = pz * q[15] - py * q[16]; py = t; } const a = px / q[4], b = py / q[5], c = pz / q[6], k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.hypot(a / q[4], b / q[5], c / q[6]); d = k1 < 1e-9 ? -Math.min(q[4], q[5], q[6]) : k0 * (k0 - 1) / k1; }
  return d * q[14] - g;
};
const melt = (a, b, k) => { const h = k > 0 ? Math.max(k - Math.abs(a - b), 0) / k : 0; return Math.min(a, b) - h * h * k * 0.25; };
// Reads the sculpted body before it is meshed, so markings, plates and growths can sit exactly on the skin and move with it.
export function skinOf(k, flesh = k.flesh, res = k.res, relief = null) { // pass the relief function too if the body has one, or markings end up under its bumps
  const F = flesh.s, M = flesh.meta, X = flesh.cuts, h = res * [1, 1.9, 4][k.lod], G = F.map(q => Math.max(0, h * 0.62 - (q[0] ? Math.min(q[4], q[5], q[6]) : Math.min(q[7], q[8])) * q[14]));
  const D = (x, y, z) => { let d = 1e9; for (let i = 0; i < F.length; i++) { const e = far(F[i], x, y, z, G[i]); d = d > 1e8 ? e : melt(d, e, F[i][9]); } for (const c of X) d = -melt(-d, far(c, x, y, z, 0), c[9]); return relief && k.lod < 2 ? d - relief(x, y, z) : d; };
  const N = (p, e = h * 0.5) => { const [x, y, z] = p, a = D(x + e, y - e, z - e), b = D(x - e, y - e, z + e), c = D(x - e, y + e, z - e), d = D(x + e, y + e, z + e); return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]); };
  const w = p => { let dm = 1e9; const dl = F.map((q, i) => { const d = far(q, ...p, G[i]); dm = Math.min(dm, d); return d; }), W = new Map(); F.forEach((q, i) => { const m = M[i], v = Math.exp(-(dl[i] - dm) / (m.soft + 1e-4)); if (v < 0.004) return; const t = q[0] ? 0.5 : clamp(((p[0] - q[1]) * q[15] + (p[1] - q[2]) * q[16] + (p[2] - q[3]) * q[17]) * q[21], 0, 1); W.set(m.b0, (W.get(m.b0) || 0) + v * (1 - t)); W.set(m.b1, (W.get(m.b1) || 0) + v * t); }); return [...W]; };
  const drop = p => { let q = p, n = [0, 1, 0]; for (let i = 0; i < 4; i++) { n = N(q); q = mad(q, n, -D(...q)); } return { p: q, n, w: w(q) }; };
  // First skin met along a ray that starts outside the body.
  const cast = (o, d, max = 4) => { let t = 0; for (let i = 0; i < 60 && t < max; i++) { const e = D(...mad(o, d, t)); if (e < 0.0008) break; t += e * 0.9; } return drop(mad(o, d, t)); };
  return { D, N, w, drop, cast, h };
}
// A raised band that follows the skin through the given points. width: number or f(t). o: vtx settings, s: [from, to], glow: number or f(t).
export function band(k, sk, pts, width, o = {}) {
  if (k.dry) return; const n = k.seg(o.steps || pts.length * 4), sm = k.smooth(pts, pts.map(() => 0), n).map(q => sk.drop(q.p)), st = k.x.p.length / 3, sg = o.s || [0, 1], up = (o.lift ?? 0.004) + sk.h * [0.05, 0.12, 0.2][k.lod], V = [-1, -0.45, 0.45, 1];
  for (let i = 0; i <= n; i++) { const t = i / n, q = sm[i], T = norm(sub(sm[Math.min(n, i + 1)].p, sm[Math.max(0, i - 1)].p)), B = norm(cross(q.n, T)), W = typeof width === 'function' ? width(t) : width, gl = typeof o.glow === 'function' ? o.glow(t) : o.glow ?? 1; for (const v of V) { const e = Math.abs(v) > 0.9; k.vtx(add(mad(q.p, B, v * W), mul(q.n, e ? -up * 0.35 : up)), norm(mad(q.n, B, v * 0.7)), q.w, { region: R.GLOW, ...o, s: mix(sg[0], sg[1], t), glow: e ? gl * (o.edge ?? 0.35) : gl, u: t, v: v * 0.5 + 0.5 }); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = st + i * 4 + j; k.x.i.push(a, a + 1, a + 5, a, a + 5, a + 4); }
}
// Eyes come in two steps. socket(): swells the flesh round the eyeball and opens a slit in it (before meshing). lidded(): the eyeball and the rims of its lids.
// top/low: how far the lids stand open (radians above and below the gaze). slant tips the outer corner up. wide: half the width of the slit.
const eyeAxes = (c, fwd, o) => { const f = norm(fwd), u0 = norm(mad([0, 1, 0], f, -f[1])), r0 = cross(f, u0), q = (o.slant || 0) * (Math.sign(c[0]) || 1); return { f, rt: add(mul(r0, C(q)), mul(u0, S(q))), up: add(mul(u0, C(q)), mul(r0, -S(q))) }; };
export function socket(F, c, r, fwd, bone, o = {}) { const { f, rt, up } = eyeAxes(c, fwd, o), t = o.top ?? 0.5, l = o.low ?? 0.45, m = add(mad(c, f, r * 1.02), mul(up, r * (t - l) * 0.5)), w = r * 0.62 * (o.wide ?? 1.2) / 1.2, h = r * (t + l) * 0.46; F.ball(c, r * (o.swell ?? 1.05), { bone, k: r * (o.melt ?? 1), s: [o.s ?? 0.5, o.s ?? 0.5], region: o.region || 0 }).cutCone(mad(m, rt, -w), mad(m, rt, w), h, h, r * 0.16); }
export function lidded(k, c, r, fwd, bone, o = {}) {
  k.eye(c, r, fwd, bone, o); if (k.dry) return; const { f, rt, up } = eyeAxes(c, fwd, o), A = o.wide ?? 1.2, th = o.thick ?? 1.13;
  for (const sg of [1, -1]) k.sheet(o.nu || 16, 6, (u, v) => {
    const a = mix(sg * A, -sg * A, u), e0 = sg * (sg > 0 ? o.top ?? 0.5 : o.low ?? 0.45) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a / A), 2.2)), 0.75), q = Math.max(0, (v - 0.17) / 0.83), e = e0 + sg * q * 0.75, ra = r * (v < 0.17 ? mix(0.985, th, v / 0.17) : mix(th, 0.93, q * q));
    return { p: add(c, mul(add(mul(add(mul(f, C(a)), mul(rt, S(a))), C(e)), mul(up, S(e))), ra)), w: bone, s: o.s ?? 0.5 };
  }, { region: o.lid ?? 0, thin: 0 });
}
// A light of the same hue as c but purer: glows wash out to white when their colour is pale.
export const rich = (c, p = 1.6, m = 1.3) => { const h = Math.max(...c) || 1; return c.map(v => m * Math.pow(v / h, p)); };
// A point beside the body axis: t along the points, a round it (0 top, +-PI/2 sides). Returns the skin there.
export const around = (sk, pts, t, a, reach = 1) => { const f = clamp(t, 0, 0.9999) * (pts.length - 1), i = Math.floor(f), p = mix3(pts[i], pts[i + 1], f - i), T = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[i])), U = norm(mad([0, 1, 0], T, -T[1])), d = add(mul(U, C(a)), mul(norm(cross(U, T)), -S(a))); return sk.cast(mad(p, d, reach), mul(d, -1), reach); };

// Flesh along a run of bones that bends without kinks: each solid spans from the middle of one bone to the middle of the next.
export function rope(F, ids, pts, radii, o = {}) {
  const n = ids.length, s = o.s || [0, 1], m = [], at = (a, i, t) => mix(a[i], a[i + 1], t); for (let i = 0; i < n; i++) m.push(mix3(pts[i], pts[i + 1], 0.5)); const P = [pts[0], ...m, pts[n]], Q = [radii[0], ...m.map((_, i) => at(radii, i, 0.5)), radii[n]], T = [0, ...m.map((_, i) => (i + 0.5) / n), 1];
  for (let i = 0; i <= n; i++) F.cone(P[i], P[i + 1], Q[i], Q[i + 1], { ...o, k: i ? Q[i] * (o.join ?? 0.2) : o.k, bone: i === 0 ? ids[0] : i === n ? ids[n - 1] : [ids[i - 1], ids[i]], s: [mix(s[0], s[1], T[i]), mix(s[0], s[1], T[i + 1])] });
}
// A round limb drawn as a tube, for parts too thin to sculpt at a given cell size. W holds bone weights for every point and is blended between them.
export function cord(k, pts, radii, W, o = {}) {
  if (k.dry) return; const n = k.seg(o.steps || pts.length * 4), sg = Math.max(4, k.seg(o.seg || 9)), m = pts.length - 1, sm = k.smooth(pts, radii, n), st = k.x.p.length / 3, s = o.s || [0, 1]; let ref = [1, 0, 0];
  for (let i = 0; i <= n; i++) { const f = i / n * m, j = Math.min(m - 1, Math.floor(f)), t = f - j, w = new Map(); for (const [a, q] of [[W[j], 1 - t], [W[j + 1], t]]) for (const [b, v] of a) w.set(b, (w.get(b) || 0) + v * q); const T = norm(sub(sm[Math.min(n, i + 1)].p, sm[Math.max(0, i - 1)].p)); ref = norm(mad(ref, T, -(ref[0] * T[0] + ref[1] * T[1] + ref[2] * T[2]))); const B = cross(T, ref); for (let a = 0; a <= sg; a++) { const d = add(mul(ref, C(a / sg * 2 * PI)), mul(B, S(a / sg * 2 * PI))); k.vtx(mad(sm[i].p, d, sm[i].r), d, [...w], { ...o, s: mix(s[0], s[1], i / n), u: i / n, v: a / sg }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < sg; a++) { const q = st + i * (sg + 1) + a; k.x.i.push(q, q + 1, q + sg + 2, q, q + sg + 2, q + sg + 1); }
}
// Meshes a second body at its own, finer cell size: faces and hands need more detail than flanks.
export function fine(k, F, res, relief) {
  if (k.dry) return; const m = polygonize(F, res * [1, 1.9, 4][k.lod], k.lod < 2 ? relief : null), x = k.x, st = x.p.length / 3; for (let i = 0; i < m.n; i++) { for (let a = 0; a < 3; a++) { x.p.push(m.pos[i * 3 + a]); x.n.push(m.nor[i * 3 + a]); } x.a.push(m.ao[i]); for (let a = 0; a < 4; a++) { x.bi.push(m.bi[i * 4 + a]); x.bw.push(m.bw[i * 4 + a]); } for (let a = 0; a < 5; a++) x.t.push(m.at[i * 5 + a]); x.u.push(0, 0, 0.5); } for (const i of m.idx) x.i.push(st + i);
}

export default {
  id: 'stalker', name: 'Dusk stalker', kind: 'walker', height: 1.9, headSize: 0.42, head: 'head', size: [0.88, 1.14], young: 0.5, herd: [1, 3], walk: 1.15, run: 11, voice: 'choir', studioPal: 'verdant', biomes: ['verdant', 'dune', 'lumen'],
  gait: { stride: 2.0, duty: 0.68, lift: 0.2, runDuty: 0.34, runSpeed: 9.5, bounce: 0.016 }, lookLimit: [1.3, 0.8],
  build(k, r, P) {
    k.res = 0.02; const v = { ring: r.range(0.92, 1.12), gap: r.range(0.14, 0.3), lines: r.int(4, 6), wave: r.range(0.7, 1.3), warm: r(), ray: r.range(0.8, 1.25), veil: r.range(0.85, 1.2) }, rays = Array.from({ length: 80 }, () => r());
    const last = mix3(P.leaf[2], P.leaf[1], 0.25 + 0.3 * v.warm), night = mix3(mul(P.rock[0], 0.3), [0.022, 0.016, 0.075], 0.7), dusk = mix3(mix3(P.rock[1], P.leaf[1], 0.5), [0.3, 0.09, 0.28], 0.55), cream = mix3(P.sand, last, 0.3), glow = P.glow ? rich(mix3(P.leaf[2], last, 0.25), 2.1, 1.35) : rich(mix3(last, [1, 0.35, 0.12], 0.2), 1.6), pulse = { glow, pulse: PULSE.WAVE, pulseSpeed: 0.45, pulseFreq: 1.7 };
    k.skin(R.BODY, { a: dusk, b: night, c: mix3(last, cream, 0.35), pattern: PATTERN.FADE, scale: 4, sharp: 0.2, dorsal: 1, rough: 0.42, bump: BUMP.PORES, bumpScale: 40, bumpAmt: 0.04, counter: 0.9 });
    k.skin(R.BELLY, { a: dusk, b: night, c: mix3(last, cream, 0.35), pattern: PATTERN.FADE, scale: 4, sharp: 0.1, rough: 0.42, bump: BUMP.PORES, bumpScale: 40, bumpAmt: 0.06, counter: 0.6 }); // limbs: dusk above, night at the feet
    k.skin(R.GLOW, { a: P.glow ? mix3(last, cream, 0.25) : cream, b: last, c: P.glow ? last : cream, rough: 0.35, glowAmt: 0.85, ...pulse });
    k.skin(R.HORN, { a: mul(night, 0.7), b: mul(night, 0.4), c: night, rough: 0.25, irid: 0.15 });
    k.skin(R.FIN, { a: mix3(last, cream, 0.2), b: mix3(night, last, 0.25), c: cream, pattern: PATTERN.VEINS, scale: 12, sharp: 0.7, rough: 0.4, thin: 0.95, glowAmt: 0.8, ...pulse });
    k.skin(R.CREST, { a: last, b: dusk, c: cream, pattern: PATTERN.FADE, scale: 6, sharp: 0.1, rough: 0.4, thin: 0.95, glowAmt: 0.8, ...pulse });
    k.skin(R.EYE, { a: mix3(P.sea[1], [0.7, 1, 0.9], 0.45), b: mul(P.sea[0], 0.8), c: mul(night, 0.4), glow: mix3(P.sea[1], [0.6, 1, 0.9], 0.4), glowAmt: 0.7, pattern: 0 });
    // bones
    const body = k.bone('body', null, [0, 1.43, -0.05]), chest = k.bone('chest', body, [0, 1.41, -0.34]), loin = k.bone('loin', body, [0, 1.41, 0.22]), hip = k.bone('hip', loin, [0, 1.31, 0.52]);
    const np = [[0, 1.37, -0.68], [0, 1.3, -0.9], [0, 1.27, -1.1], [0, 1.29, -1.3], [0, 1.35, -1.49]], neck = k.spine('neck', chest, np), J = np[4], head = k.bone('head', neck[3], J), jaw = k.bone('jaw', head, [0, 1.31, -1.53]);
    const tp = [[0, 1.25, 0.78], [0, 1.09, 1.04], [0, 0.94, 1.34], [0, 0.86, 1.68], [0, 0.87, 2.04], [0, 0.98, 2.38], [0, 1.18, 2.67], [0, 1.45, 2.88]], tail = k.spine('tail', hip, tp);
    // body: a drawn bow, deep at the chest and fine at the waist
    const F = k.flesh, bp = [[0, 1.33, -0.62], [0, 1.4, -0.36], [0, 1.43, -0.04], [0, 1.39, 0.28], [0, 1.29, 0.58], tp[0]], back = [np[2], np[1], ...bp, tp[1], tp[2]];
    rope(F, [chest, chest, body, loin, hip], bp, [0.13, 0.155, 0.128, 0.094, 0.104, 0.09], { s: [0.92, 0.95], k: 0.06, join: 0.3, sq: [0.8, 1.1, 1], soft: 0.05 }); F.ball([0, 1.24, -0.48], [0.105, 0.17, 0.26], { bone: chest, k: 0.13, s: [0.9, 0.9], tilt: 0.3, soft: 0.06 });
    rope(F, neck, np, [0.115, 0.082, 0.064, 0.054, 0.05], { s: [0.9, 0.85], k: 0.11, sq: [0.86, 1.05, 1] }); const tr = [0.092, 0.06, 0.043, 0.033, 0.026, 0.02, 0.014, 0.007]; const tn = k.lod > 1 ? 2 : 3; rope(F, tail.slice(0, tn), tp.slice(0, tn + 1), tr.slice(0, tn + 1), { s: [0.9, 0.95], k: 0.07 }); cord(k, tp.slice(tn - 1), tr.slice(tn - 1).map((q, i) => i ? q : q * 0.9), tail.slice(tn - 2).map((b, i) => [[tail[tn - 2 + i], 0.5], [tail[tn - 1 + i] ?? tail[6], 0.5]]), { s: [0.95, 0.95], steps: 26 });
    // limbs: three pairs, each with its own job. [hip, knee, ankle, toe], radii
    const limbs = []; k.mirror((s, n) => {
      const L = [['F', chest, 1, n === 'L' ? 0 : 0.5, n === 'L' ? 0 : 0.1, [[0.09, 1.32, -0.56], [0.165, 0.92, -0.38], [0.155, 0.28, -0.7], [0.155, 0, -0.79]], [0.092, 0.036, 0.027, 0.0165]],
        ['M', body, 1, n === 'L' ? 0.67 : 0.17, n === 'L' ? 0.36 : 0.46, [[0.08, 1.37, -0.02], [0.21, 0.92, 0.14], [0.235, 0.25, -0.05], [0.235, 0, -0.12]], [0.078, 0.033, 0.025, 0.016]],
        ['B', hip, -1, n === 'L' ? 0.34 : 0.84, n === 'L' ? 0.62 : 0.72, [[0.075, 1.25, 0.6], [0.17, 0.88, 0.4], [0.155, 0.48, 0.86], [0.155, 0, 0.73]], [0.108, 0.042, 0.027, 0.017]]];
      for (const [q, par, pole, ph, rp, pt, ra] of L) {
        const [A, B, D, E] = pt.map(p => [p[0] * s, p[1], p[2]]), u = k.bone('up' + q + n, par, A), l = k.bone('lo' + q + n, u, B), f = k.bone('ft' + q + n, l, D), m = add(mix3(A, B, 0.48), [s * 0.006, 0, -0.016 * pole]), g = { region: R.BELLY };
        F.cone([A[0] * 0.72, A[1] + 0.03, A[2]], m, ra[0], ra[0] * 0.62, { bone: u, k: 0.1, s: [0.7, 0.5], sq: [0.66, 1, 1.08], soft: 0.035 }); if (k.lod < 2) F.cone(m, B, ra[0] * 0.6, ra[1] * 0.86, { bone: u, k: 0.035, s: [0.5, 0.5] });
        const calf = add(mix3(B, D, 0.24), [0, 0, 0.02 * pole]), heel = [E[0], 0.06, E[2] + 0.015], toes = [[-0.034, -0.115], [0.034, -0.115], [0, 0.075]].map(([x, z]) => [E[0] + x, 0.012, E[2] + z]);
        if (!k.lod) {
          F.cone(B, calf, ra[1] * 0.86, ra[1] * 1.02, { bone: l, k: 0.022, s: [0.5, 0.5] }).cone(calf, D, ra[1], ra[2] * 0.72, { ...g, bone: l, k: 0.016, s: [0.35, 0.8] }).cone(D, heel, ra[2] * 0.82, ra[3], { ...g, bone: f, k: 0.01, s: [0.8, 1] });
          toes.forEach((q, i) => F.cone(heel, q, ra[3] * (i < 2 ? 0.95 : 0.7), 0.008, { ...g, bone: f, k: 0.018, s: [1, 1] }));
        } else { // far away the shanks are thinner than a cell, so they become tubes
          const run = [k.lod > 1 ? m : mix3(m, B, 0.6), B, calf, mix3(calf, D, 0.6), D, mix3(D, heel, 0.4), heel], rr = [k.lod > 1 ? ra[0] * 0.55 : ra[1] * 0.9, ra[1] * 0.92, ra[1], ra[2] * 0.95, ra[2] * 0.85, ra[2] * 0.7, ra[3]], W = [[[u, 1]], [[u, 0.5], [l, 0.5]], [[l, 1]], [[l, 1]], [[l, 0.5], [f, 0.5]], [[f, 1]], [[f, 1]]]; cord(k, run, rr, W, { ...g, s: [0.35, 1], steps: 22, seg: 11 });
          cord(k, run.map((p, i) => add(p, [s * rr[i] * 0.97, 0, 0])), run.map((_, i) => mix(0.006, 0.003, i / 6)), W, { region: R.GLOW, s: [0.5, 1.1], glow: 0.7, steps: 14, seg: 4 });
          for (const q of toes) cord(k, [heel, mad(mix3(heel, q, 0.5), [0, 1, 0], 0.008), q], [ra[3] * 1.05, ra[3] * 0.85, 0.007], [[[f, 1]], [[f, 1]], [[f, 1]]], { ...g, s: [1, 1], steps: 4, seg: 8 });
        }
        k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole: [s * 0.25, 0, pole], phase: ph, runPhase: rp, heel: q === 'B' ? 0.7 : 1 }); limbs.push([s, [A, m, B, calf, D, [E[0], 0.07, E[2] + 0.01]]]);
      }
    });
    const sk = skinOf(k);
    // the head is meshed finer: a wide smooth lens whose corners run on into the ring
    const H = new Flesh(), at = (x, y, z) => [x, J[1] + y, J[2] + z], hr = 0.0072, ER = 0.04, eye = s => [s * 0.074, 0.008, -0.136], look = s => [s * 0.56, 0.06, -0.83], lids = { top: 0.42, low: 0.4, slant: 0.32, wide: 1.25, s: 0.95 };
    H.cone(at(0, -0.05, 0.12), at(0, -0.004, -0.03), 0.04, 0.05, { bone: [neck[3], head], k: 0.05, s: [0.85, 0.9] }).ball(at(0, 0.004, -0.085), [0.1, 0.05, 0.11], { bone: head, k: 0.05, s: [0.95, 0.95], tilt: 0.15 }).cone(at(0, 0.0, -0.12), at(0, -0.046, -0.236), 0.05, 0.027, { bone: head, k: 0.06, s: [0.95, 0.9], sq: [1.2, 0.86, 1] }).cone(at(0, -0.044, -0.03), at(0, -0.07, -0.185), 0.036, 0.017, { bone: jaw, k: 0.005, s: [0.95, 0.95], sq: [1.4, 0.6, 1] });
    k.mirror(s => { H.cone(at(s * 0.055, 0.008, -0.1), at(s * 0.165, 0.042, 0), 0.034, 0.015, { bone: head, k: 0.06, s: [0.95, 0.95] }); socket(H, at(...eye(s)), ER, look(s), head, lids); H.cutCone(at(s * 0.013, -0.036, -0.262), at(s * 0.024, -0.022, -0.248), 0.0026, 0.0018, 0.004); });
    fine(k, H, hr); k.mirror(s => lidded(k, at(...eye(s)), ER, look(s), head, lids));
    // the ring: two horns that leave the corners of the head, stand round an open disc and almost touch, each with a corona of fine rays
    const RR = 0.3 * v.ring, RC = at(0, 0.04 + RR * 0.86, 0.05), tl = 0.16, ringAt = (a, q) => { const x = S(a) * q, y = C(a) * q; return [RC[0] + x, RC[1] + y * C(tl), RC[2] + y * S(tl)]; }, A0 = 2.45;
    k.mirror((s, n) => {
      const e = [k.bone('ring' + n + 0, head, at(s * 0.15, 0.035, -0.01)), 0]; e[1] = k.bone('ring' + n + 1, e[0], ringAt(s * 1.45, RR)); const path = u => ringAt(s * mix(A0, v.gap, u), RR), pts = [at(s * 0.11, 0.02, -0.055), at(s * 0.166, 0.042, -0.002)]; for (let i = 1; i <= 10; i++) pts.push(path(i / 10));
      k.tube(pts, pts.map((_, i) => 0.0185 * Math.pow(1 - i / 12.2, 0.55)), { bones: e, region: R.HORN, seg: 8, steps: 40, ridges: 36, ridgeDepth: 0.1 });
      const out = u => norm(sub(path(u), RC)), tall = u => Math.pow(S(PI * (0.04 + 0.88 * u)), 0.7);
      k.sheet(48, 3, (u, w) => ({ p: add(mad(path(u), out(u), 0.004 + 0.05 * tall(u) * w), [0, 0, 0.02 * w * w]), w: k.along(e, u), s: 0.05 + 0.1 * w, glow: Math.pow(1 - w, 1.6) }));
      for (let i = 0; i < 36; i++) { if (k.lod > 1 || (k.lod && i % 2)) continue; const u = mix(0.05, 0.985, (i + 0.5 * rays[i]) / 36), L = (0.1 + 0.12 * rays[i + 36] + [0.16, 0, 0.05, 0][i % 4]) * tall(u) * v.ray, d = norm(add(out(u), [0, 0.08, 0.2 + 0.25 * rays[i]])), T = norm(sub(path(Math.min(1, u + 0.02)), path(u - 0.02))); k.blade(path(u), d, T, L, 0.0058, e[0], { nu: 5, curl: 0.4, shape: 0.45, weights: () => k.along(e, u), glow: 0.45 }); }
    });
    // twin streamers from the tip of the tail
    k.mirror((s, n) => { const l = v.veil, q = [tp[7], [s * 0.05, 1.45 + 0.13 * l, 2.88 + 0.24 * l], [s * 0.1, 1.45 + 0.13 * l, 2.88 + 0.56 * l], [s * 0.13, 1.45 + 0.02 * l, 2.88 + 0.9 * l], [s * 0.14, 1.45 - 0.13 * l, 2.88 + 1.24 * l]], e = k.spine('stream' + n, tail[6], q); k.sheet(26, 3, (u, w) => { const f = Math.min(3.999, u * 4), i = Math.floor(f), g = j => q[Math.max(0, Math.min(4, j))], t = f - i, c = [0, 1, 2].map(a => 0.5 * (2 * g(i)[a] + (g(i + 1)[a] - g(i - 1)[a]) * t + (2 * g(i - 1)[a] - 5 * g(i)[a] + 4 * g(i + 1)[a] - g(i + 2)[a]) * t * t + (3 * g(i)[a] - g(i - 1)[a] - 3 * g(i + 1)[a] + g(i + 2)[a]) * t * t * t)), wd = 0.012 + 0.036 * Math.pow(S(PI * Math.pow(u, 1.8)), 1.2); return { p: [c[0] + s * 0.02 * (w - 0.5), c[1] + (w - 0.5) * 2 * wd * (1 - 0.8 * ss(0.93, 1, u)), c[2]], w: k.along(e, u), s: 0.9 + u * 0.4, glow: 0.15 + 0.8 * u * u }; }); k.chain(e, q[4], { stiff: 0.05, grav: 1.6, wind: 0.8, drag: 0.07 }); });
    // lines of light: over the neck, ribs and tail, one down every limb, and the horizon across the face
    if (!k.dry) {
      k.mirror(s => { for (let j = 0; j < v.lines; j++) { const f = j / (v.lines - 1), pts = [], n = 14; if (k.lod > 1 && j % 2) continue; for (let i = 0; i <= n; i++) { const t = mix(0.02 + 0.1 * f, 0.99 - 0.2 * f, i / n), a = s * (mix(0.4, 1.95, f) + 0.1 * S(t * 5.5 * v.wave + f * 3)); pts.push(around(sk, back, t, a, 0.6).p); } band(k, sk, pts, t => 0.0062 * Math.pow(S(PI * (0.03 + 0.94 * t)), 0.6), { s: [0.15, 0.85], steps: 48 }); } });
      if (!k.lod) for (const [s, l] of limbs) { const pts = k.smooth(l, l.map(() => 0), 15).slice(3).map(q => sk.drop(add(q.p, [s * 0.03, 0, 0])).p); band(k, sk, pts, t => mix(0.0056, 0.002, t) * ss(0, 0.12, t + 0.02), { s: [0.4, 1.1], steps: 24, glow: t => mix(1, 0.3, t) }); }
      const hs = skinOf(k, H, hr), brow = []; for (let i = 0; i <= 12; i++) { const x = mix(-0.165, 0.165, i / 12), q = 1 - Math.abs(x) / 0.165; brow.push(hs.cast(at(x * 1.1, mix(0.045, -0.012, Math.pow(q, 0.6)), -0.42), [0, 0, 1], 0.5).p); } band(k, hs, brow, t => 0.0012 + 0.0014 * S(PI * t), { s: [0.1, 0.1], steps: 28, lift: 0.0012 });
    }
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, br = S(t * 1.1 + c.seed * 9), w = g.sway, run = g.run, ph = c.phase * 2 * PI, still = m.alert, walk = Math.min(1, c.speed * 0.9) * (1 - run), tense = Math.max(m.alert, m.show), side = c.seed > 0.5 ? 1 : -1;
    const flex = run * S(ph), sway = m.show * S(t * 1.5), low = m.fear * 0.22 + walk * 0.1 + m.show * 0.16;
    // lying down: the shanks fold flat behind the toes and the knees fall outwards
    if (m.rest > 0.01) for (const l of g.legs) { const s = Math.sign(l.tip[0]); l.pitch = l.pitch * (1 - m.rest) - 1.25 * m.rest; l.bend = l.bend || l.pole; l.pole = [mix(l.bend[0], s * 1.1, m.rest), 0.12 * m.rest, l.bend[2]]; }
    // body: breathes, rolls its shoulders at a walk, bends like a bow at a run
    p.move('body', 0, 0.006 * br * (1 - still) - m.rest * 0.97 - m.feed * 0.42 - low + run * 0.05 * C(ph), m.show * 0.1 + m.rest * 0.08); p.turn('body', -m.feed * 0.2 - run * 0.03 + 0.09 * flex - m.show * 0.1 + m.alert * 0.05, sway * 0.12, 0.02 * w + sway * 0.06);
    p.turn('chest', -0.13 * flex + m.rest * 0.06, 0.06 * w * (1 - run), 0.05 * w * walk); p.turn('loin', 0.16 * flex, -0.05 * w, -0.03 * w); p.turn('hip', 0.2 * flex - m.rest * 0.1, -0.05 * w, -0.04 * w);
    // neck and head: the head stays level and still while the body works beneath it
    const up = m.alert * 0.95 + m.call * 0.75 + m.show * 0.8 - m.feed * 1.15 - m.rest * 0.5 - run * 0.02 - m.fear * 0.05 - walk * 0.1, yaw = c.look[0] * 0.8 * (1 - m.rest) + side * m.rest * 1.9 + 0.05 * S(t * 0.31) * (1 - still) - 0.06 * w * walk - sway * 0.35;
    p.turn('neck0', up * 0.42, yaw * 0.2, 0); p.turn('neck1', up * 0.34, yaw * 0.25, 0); p.turn('neck2', up * 0.2 + m.rest * 0.12, yaw * 0.27, 0); p.turn('neck3', up * 0.04 + c.look[1] * 0.4 + m.rest * 0.12, yaw * 0.28, 0);
    p.turn('head', -up * 0.86 + c.look[1] * 0.6 + m.call * 0.55 - m.feed * 0.5 + m.rest * -0.35 + 0.05 * S(t * 5) * m.feed, c.look[0] * 0.2 + sway * 0.2, sway * -0.22 + m.alert * 0.16 * S(t * 0.43 + c.seed * 7));
    p.turn('jaw', -m.call * (0.2 + 0.1 * S(t * 9)) - m.feed * 0.1 * (0.5 + 0.5 * S(t * 7)));
    // ring: lies back at speed, stands up and opens to threaten, trembles when it sings
    const back = 0.12 + run * 0.85 + m.fear * 0.35 + m.rest * 0.7 + walk * 0.12 - tense * 0.32 - m.call * 0.1 + 0.02 * br, open = m.show * (0.1 + 0.08 * S(t * 3)) + m.call * 0.03 * S(t * 24) + 0.012 * br; for (const [n, s] of [['L', -1], ['R', 1]]) { p.turn('ring' + n + 0, back, 0, -s * open); p.turn('ring' + n + 1, back * 0.18, 0, -s * open * 0.5); }
    // tail: a slow whip at rest, a rudder at speed, held high in display
    for (let i = 0; i < 7; i++) { const f = i / 6; p.turn('tail' + i, 0.045 * S(t * 0.7 - i * 0.6) - tense * 0.14 + run * (0.05 - 0.06 * S(ph - i * 0.5)) + m.fear * 0.07 + m.rest * LIE[i], (0.1 * S(t * 0.8 - i * 0.7) * (1 - still * 0.8) - 0.06 * w) * (1 - m.rest) + side * m.rest * 0.36 + m.show * 0.12 * S(t * 1.5 - i * 0.5), 0); }
  }
};
