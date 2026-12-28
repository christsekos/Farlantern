// Rondelback: a living hoop of layered stone on four short legs, with its face in the middle. The last plate of the hoop is a visor over its
// small deep eyes: it tips the visor up to look and pulls it down in a fright. To run it draws in its legs, lays its head in the hollow so that
// the visor becomes the hub, closes the hoop and rolls. Every plate is one piece of the rim of that wheel, so they only fit when it is shut.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, mul, mad, norm, cross } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, W = [1, 1, 1], OY = 1.0, RHO = 0.5, NA = 8, KC = 0.143, CUT = [257, 231, 205, 179, 153, 127, 101, 75];
const ring = (deg, r, x = 0) => [x, OY + r * S(deg * DEG), -r * C(deg * DEG)]; // 0 forward, 90 up, 180 back, 270 down
// ---- the shut wheel. Each joint of the hoop closes by KC; FOLD says where every bone then lies: turn, place when shut, place at rest
const TURN = 26 * DEG + KC, RIN = RHO * S(13 * DEG) / S(TURN / 2), CY = ring(257, RHO)[1] + RIN * C(TURN / 2), RC = CY - ring(270, RHO)[1], T = 0.13, RO = RC + T + 0.07, SLOT = TURN / DEG;
const rot2 = (a, y, z) => [y * C(a) - z * S(a), y * S(a) + z * C(a)], FOLD = {};
{ const run = (names, degs, k) => { let q = { th: 0, s: ring(270, RHO), r: ring(270, RHO) }; FOLD.root = q; names.forEach((n, i) => { const r = ring(degs[i], RHO), d = rot2(q.th, r[1] - q.r[1], r[2] - q.r[2]); q = FOLD[n] = { th: q.th + k, s: [0, q.s[1] + d[0], q.s[2] + d[1]], r }; }); }; run(CUT.map((_, i) => 'arc' + i), CUT, -KC); run(['prow0', 'prow1'], [283, 309], KC); }
// A point of the shut wheel (angle in degrees, distance from the axle), carried back to where it sits on bone n when the animal stands.
const wheel = (n, deg, rad, x) => { const f = FOLD[n], q = rot2(-f.th, CY + rad * S(deg * DEG) - f.s[1], -rad * C(deg * DEG) - f.s[2]); return [x, f.r[1] + q[0], f.r[2] + q[1]]; };
const axes = (f, tilt = 0) => { const d = norm(f), u = norm([-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]]), r = cross(d, u), c = C(tilt), s = S(tilt); return { f: d, x: r.map((v, i) => v * c + u[i] * s), y: u.map((v, i) => v * c - r[i] * s) }; };
const HX = 1.07, HZ = -0.27, LOOK = s => [s * 0.85, 0.03, -1], EYE = s => [s * 0.116, HX + 0.012, HZ - 0.078], HINGE = { L: axes(LOOK(-1), 0.24), R: axes(LOOK(1), -0.24) };
// Sculpted hide. paint(p, n, tags) says how one point of it looks.
function carve(k, F, h, paint, relief) {
  if (k.dry) return; const m = polygonize(F, h, k.lod < 2 ? relief : null), st = k.x.p.length / 3;
  for (let i = 0; i < m.n; i++) { const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], w = []; for (let q = 0; q < 4; q++) if (m.bw[i * 4 + q] > 0) w.push([m.bi[i * 4 + q], m.bw[i * 4 + q]]); k.vtx(p, n, w, { ao: m.ao[i], ...paint(p, n, { s: m.at[i * 5 + 1], limb: m.at[i * 5 + 2] }) }); }
  for (const q of m.idx) k.x.i.push(q + st); return m;
}
// A small, deep-set eye with a long level slit for a pupil, rounded at its ends.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const { f, x: rt, y: up } = axes(fwd), a = k.seg(36), b = k.seg(20), st = k.x.p.length / 3, A = 0.52, B = 0.13;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) {
    const th = j / b * PI * 0.55, ph = i / a * PI * 2, q = S(th), z = C(th), d = [0, 1, 2].map(n => rt[n] * q * C(ph) + up[n] * q * S(ph) + f[n] * z), g = 0.58 * Math.min(1, th / 1.5); let x = C(ph) * g * 1.3, y = S(ph) * g * 0.8; const e = Math.hypot(x / A, y / (B * 1.5)), m = Math.max(Math.abs(x) / A, Math.abs(y) / B) || 1, w = ss(2.6, 1.3, e);
    k.vtx(mad(c, d, r), d, bone, { region: R.EYE, u: mix(x, x * e / m, w) * 0.5 + 0.5, v: mix(y, y * e / m, w) * 0.5 + 0.5, s: th / PI });
  }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// Part of a dome round the eye, from angle b0 (behind) to b1 (in front): the lid, and the stone brow above it.
function dome(k, c, r, H, bone, b0, b1, flare, o) { k.sheet(18, 10, (u, v) => { const a = PI * (0.98 - 0.96 * u), b = mix(b0, b1, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1 + flare * v * v * S(a)); return { p: [0, 1, 2].map(i => c[i] + q * (H.x[i] * x + H.y[i] * y + H.f[i] * z)), w: bone, s: o.rim ? mix(0.15, 0.7, ss(0.55, 0.75, v)) : mix(0.62, 0.2, ss(0.8, 0.95, v)), glow: o.rim ? 0.4 * ss(0.82, 0.92, v) : 0 }; }, { region: o.region, thin: 0 }); }
// Keeps starts and stops smooth. A leg caught mid-swing when a walk begins steps from where it stands, and a leg left
// too far behind takes a quick extra step that lands on its normal schedule, so the body never has to drop to reach it.
function ease(G, M, c, lift, lim) {
  const O = G.o, sp = c.speed / c.scale, mov = sp > 0.06, st = G.duty * O.stride * mix(0.75, 1.9, sat(sp / O.runSpeed)) * Math.min(1, sp / 0.35), up = G.legs.filter(l => l.sw > 0 && l.sw < 1).length;
  const path = (l, a, b, q) => { const e = q * q * (3 - 2 * q), h = S(PI * q) * lift * c.scale; l.now = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * e + c.up[i] * h); };
  G.legs.forEach((l, i) => {
    const ph = (c.phase + l.phase) % 1; if (mov && !M.mov && l.sw > 0) l.s0 = l.sw;
    if (l.x > 0) { if (!mov || ph > G.duty) { l.x = 0; if (l.sw > 0) { l.from = l.seen; l.s0 = Math.min(l.sw, 0.95); } } else { l.x = Math.min(1, l.x + c.dt * 7); const to = c.ground(c.world([l.tip[0], 0, l.tip[2] - st * (0.5 - ph / G.duty)])); path(l, l.x0, to, l.x); l.pitch = 0.5 * S(PI * l.x); l.to = to; l.sw = 0.5; if (l.x === 1) { l.w = to; l.now = to; l.sw = 0; l.x = 0; } } }
    else if (l.sw === 0 && l.w) { const q = c.local(l.w), e = Math.hypot(q[0] - l.tip[0], q[2] - l.tip[2]); if (mov ? e > lim : e > lim || (e > 0.05 && up < G.legs.length / 3 && i % 3 === Math.floor(c.t * 5) % 3)) { l.x0 = l.from = l.to = l.now = l.w; l.sw = 0.001; if (mov) l.x = 0.001; } }
    if (l.s0) { if (l.sw < l.s0 || l.sw >= 1) l.s0 = 0; else { const q = (l.sw - l.s0) / (1 - l.s0); path(l, l.from, l.to, q); l.pitch *= q; } }
    l.seen = l.now;
  });
  M.mv = (M.mv || 0) + ((mov ? 1 : 0) - (M.mv || 0)) * Math.min(1, c.dt * 7); M.mov = mov;
}
export default {
  id: 'roller', name: 'Rondelback', kind: 'walker', height: 1.72, headSize: 0.55, head: 'head', size: [0.8, 1.2], young: 0.45, herd: [3, 6], walk: 0.9, run: 8, voice: 'horn', studioPal: 'dune', biomes: ['dune', 'ember', 'glacial'],
  gait: { stride: 0.6, duty: 0.66, lift: 0.09, runDuty: 0.45, runSpeed: 5, bounce: 0.016 }, lookLimit: [0.8, 0.5],
  build(k, r, P) {
    const L = k.lod, wide = r.range(0.93, 1.1), crest = r.range(0.06, 0.16), warm = r(), lobes = r.range(0.2, 0.42), hot = P.kind === 'ember', ice = P.kind === 'glacial', bare = P.kind === 'barren';
    // rock layers: every plate has its own run of thick and thin beds, and some beds pinch out part of the way across
    const beds = Array.from({ length: 15 }, () => { let c = 0; const q = Array.from({ length: 8 }, () => { const w = 0.35 + 2.2 * r() ** 2; c += w; return { c, t: Math.floor(r() * 5) / 4, x: r.range(-0.9, 0.9), d: r.sign(), cut: r() < 0.4 }; }); return q.map(b => ({ ...b, c: b.c / c })); });
    const bed = (i, v, x) => { const q = beds[i], y = v + 0.03 * S(x * 3.1 + i) + 0.014 * S(x * 8.3 + i * 2.7); let t = q[0].t, last = t; for (let j = 1; j < q.length; j++) { let to = q[j].t; if (q[j].cut) to = mix(to, last, ss(-0.12, 0.12, (x - q[j].x) * q[j].d)); t += (to - last) * ss(-0.014, 0.014, y - q[j - 1].c); last = to; } return t; };
    const glow = P.glow || (hot ? P.leaf[0] : ice ? mix3(P.sea[1], [0.3, 1, 0.75], 0.5) : bare ? [0.45, 0.75, 1] : mix3(P.sea[1], [0.2, 1, 0.75], 0.55)), gA = P.glow || hot ? 1.6 : 1.5;
    const dark = hot ? mul(mix3(P.rock[0], P.soil, 0.35 * warm), 0.8) : ice ? mul(mix3(P.rock[0], P.sea[0], 0.4), 0.6) : mul(mix3(P.rock[0], P.soil, 0.3 * warm), 0.42), light = hot ? mix3(P.rock[1], P.leaf[2], 0.1) : ice ? mix3(P.sand, P.sea[1], 0.25) : mix3(mix3(P.sand, P.rock[1], 0.15 + 0.3 * warm), [0.7, 0.61, 0.49], 0.5);
    const hide = hot ? mix3(P.rock[1], P.leaf[1], 0.12) : ice ? mix3(P.rock[0], P.sea[0], 0.35) : mix3(mix3(P.rock[0], P.sea[0], 0.62), P.sand, 0.16), pale = hot ? mix3(hide, P.sand, 0.4) : mix3(hide, P.sand, 0.5);
    const skin = { a: hide, b: mul(hide, 0.45), c: pale, pattern: PATTERN.FADE, scale: 7, sharp: 0.1, rough: 0.62, counter: 0.6, glow, glowAmt: gA * 2.2, pulse: PULSE.BREATHE, pulseSpeed: 0.2, pulseFreq: 0.5 };
    k.skin(R.BODY, { ...skin, bump: BUMP.PLATES, bumpScale: 25, bumpAmt: 1 }); k.skin(R.BELLY, { ...skin, bump: BUMP.SCALES, bumpScale: 54, bumpAmt: 0.6 });
    k.skin(R.SHELL, { a: dark, b: light, c: light, pattern: PATTERN.FADE, scale: 6, sharp: 0, rough: 0.5, irid: 0.07, bump: BUMP.PORES, bumpScale: 34, bumpAmt: 0.4, counter: 0, glow, glowAmt: gA * 2.6, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.HORN, { a: mul(dark, 0.8), b: mul(dark, 0.5), c: light, rough: 0.32, counter: 0 });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.3), b: glow, c: glow, rough: 0.3, thin: 0.8, counter: 0, glow, glowAmt: gA * 1.6, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.EYE, { a: hot ? mul(P.leaf[2], 0.45) : ice ? [0.36, 0.2, 0.07] : mix3(mul(glow, 0.2), mul(P.sand, 0.35), 0.6), b: hot ? mul(P.leaf[0], 0.22) : ice ? [0.16, 0.06, 0.02] : mul(P.soil, 0.5), c: mul(hide, 0.12), pattern: 1, glow: ice ? [1, 0.6, 0.25] : glow, glowAmt: 0.07 });
    // ---- the hoop: root at the bottom, a long run of bones up the back, over the top and down to the brow, and a short prow in front
    const at = a => ring(a, RHO), root = k.bone('body', null, at(270)), A = []; let q = root; CUT.forEach((a, i) => A.push(q = k.bone('arc' + i, q, at(a))));
    const B = [k.bone('prow0', root, at(283))]; B.push(k.bone('prow1', B[0], at(309)));
    const N = [at(57), [0, 1.3, -0.3], [0, 1.17, -0.25]], n0 = k.bone('neck0', A[7], N[0]), n1 = k.bone('neck1', n0, N[1]), head = k.bone('head', n1, N[2]), jaw = k.bone('jaw', head, [0, HX - 0.07, HZ + 0.02]);
    const F = new Flesh(), HW = 0.235 * wide, sq = [1.72 * wide, 1, 1], O = (bone, o = {}) => ({ bone, k: 0.07, sq, ...o });
    const pts = [[319, B[1], 0.1], [309, B[1], 0.112], [283, B[0], T], [257, A[0], T], [231, A[1], T], [205, A[2], T], [179, A[3], T], [153, A[4], T], [127, A[5], T * 0.98], [101, A[6], T * 0.93], [75, A[7], T * 0.84]], own = [B[1], B[0], root, A[0], A[1], A[2], A[3], A[4], A[5], A[6]];
    for (let i = 0; i < pts.length - 1; i++) F.cone(at(pts[i][0]), at(pts[i + 1][0]), pts[i][2], pts[i + 1][2], O(own[i]));
    F.cone(at(75), N[0], T * 0.84, 0.1, O(A[7], { sq: [1.35, 1, 1] })).cone(N[0], N[1], 0.1, 0.085, O(n0, { sq: [1.2, 1, 1] })).cone(N[1], N[2], 0.085, 0.08, O(n1, { sq: [1.2, 1, 1] }));
    // ---- the rim plates. Laid out on the shut wheel, where their outer faces make one true circle, then carried back to the standing pose
    const front = v => -0.045 * Math.max(0, 1 - v / 0.07) ** 2, frontGlow = (v, e) => 0.5 * ss(0.012, 0.028, v) * ss(0.055, 0.036, v) * (1 - e ** 6), edge = v => v < 0.93 ? 0 : -0.036 * ((v - 0.93) / 0.07) ** 2, rise = (v, e) => (0.07 * (1 - crest + crest * C(e * PI * 3)) * Math.sqrt(Math.max(0, 1 - e ** 7))), rimGlow = (v, e) => 0.8 * ss(0.95, 0.968, v) * (1 - 0.9 * ss(0.975, 0.995, v)) * (1 - e ** 6);
    const RIM = [['prow1', B[1], 0.8, 321.3], ['prow0', B[0], 0.94, 287.1], ['root', root, 1, 252.9], ...A.map((b, i) => ['arc' + i, b, [1, 1, 1, 1, 1, 0.99, 0.95, 0.88][i], 252.9 - SLOT * (i + 1)])];
    const lamps = []; RIM.forEach(([n, b, z, lo], i) => {
      const span = n === 'arc7' ? 27 : SLOT, lo1 = n === 'arc7' ? 13.5 - span : lo;
      k.sheet(26, L ? 15 : 21, (u, w) => {
        const x = (0.5 - u) * 2, e = Math.abs(x), v = w < 0.62 ? w / 0.62 * 0.89 : 0.89 + (w - 0.62) / 0.38 * 0.11, f = x * 1.72, h = rise(v, e) - (n === 'arc7' ? 0.01 : 0.018) * ss(0.44, 0.2, v) + edge(v) + (n === 'arc7' ? front(v) : 0) - 0.02 * e ** 8, zz = n === 'prow1' ? z * mix(1, 0.8, v * v) : z;
        return { p: wheel(n, lo1 - 3 + (span + 12) * v * (1 - lobes * e * e) + 7 * e * e, RC + (T + h) * C(f), (HW * zz + Math.max(0, h) * 0.8) * S(f)), w: b, s: mix(bed(i, v, x), 0.95, 0.7 * ss(0.9, 0.935, v)), glow: Math.max(rimGlow(v, e), n === 'arc7' ? frontGlow(v, e) : 0) * (n[0] === 'p' ? 0.36 : 0.62) };
      }, { region: R.SHELL, thin: 0 });
      if (n[0] !== 'p') k.mirror(s => { const a = lo1 + span * 0.5, m = wheel(n, a, RC - 0.05, s * HW * z * 0.95); lamps.push(m); k.bead(m, [0.012, 0.025 * z, 0.025 * z], b, { s: i / 11, seg: 10 }); k.bead(wheel(n, a + span * 0.42, RC - 0.035, s * HW * z * 0.97), [0.008, 0.012, 0.012], b, { s: i / 11, seg: 7 }); });
    });
    // two more plates run on down the neck, each lapping well over the one behind
    const NK = [[N[0][1], N[0][2], S(57 * DEG), -C(57 * DEG)], [N[1][1], N[1][2], 0.12, -0.99], [N[2][1], N[2][2], -0.3, -0.95], [1.05, -0.2, -0.5, -0.86]], path = (a, x, h) => { if (a >= 57) return ring(a, RHO + h, x); const g = Math.min(2.99, (57 - a) / 26), i = Math.floor(g), f = g - i, v = [0, 1, 2, 3].map(j => mix(NK[i][j], NK[i + 1][j], f)); return [x, v[0] + v[2] * h, v[1] + v[3] * h]; };
    [[46, n0, 0.7, 0.112], [25, n1, 0.55, 0.092]].forEach(([a, b, z, T1], i) => k.sheet(24, L ? 14 : 18, (u, w) => { const x = (0.5 - u) * 2, e = Math.abs(x), v = w < 0.62 ? w / 0.62 * 0.89 : 0.89 + (w - 0.62) / 0.38 * 0.11, f = x * 1.72, h = rise(v, e) * (0.42 + 0.42 * v) + edge(v) * 0.8 + front(v) - 0.05 * e ** 6; return { p: path(a - 17 + 45 * v * (1 - (lobes + 0.12) * e * e) - 11 * (1 - v) * (1 - e) ** 1.5 + 13 * e * e, (HW * z + h * 0.8) * S(f), (T1 + h) * C(f)), w: b, s: mix(bed(10 + i, v, x), 0.95, 0.7 * ss(0.9, 0.935, v)), glow: Math.max(rimGlow(v, e), frontGlow(v, e)) * 0.62 }; }, { region: R.SHELL, thin: 0 }));
    // ---- the face in the middle: a blunt plough of a jaw that closes outside the upper lip, and small eyes set deep under the visor
    const H = new Flesh(), J = new Flesh(), h = (o = {}) => ({ bone: head, k: 0.06, s: [0, 0], ...o }), j = (o = {}) => ({ bone: jaw, k: 0.025, s: [0, 0], ...o }), up = [[0.094, -0.066, -0.1], [0.083, -0.076, -0.165], [0.045, -0.068, -0.205], [0, -0.073, -0.217]], lo = [[0.1, -0.09, -0.07], [0.09, -0.097, -0.15], [0.05, -0.091, -0.194], [0, -0.089, -0.204]], hp = (q, s) => [q[0] * s, HX + q[1], HZ + q[2]];
    H.ball([0, HX, HZ], [0.142, 0.116, 0.142], h({ k: 0.08 })).ball([0, HX - 0.048, HZ - 0.118], [0.116, 0.052, 0.102], h()).cone([0, HX + 0.066, HZ - 0.075], [0, HX - 0.03, HZ - 0.196], 0.046, 0.03, h({ k: 0.05, sq: [1.5, 1, 1] })).cutBall([0, HX - 0.13, HZ - 0.12], [0.086, 0.048, 0.115], 0.02);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) J.cone(hp(lo[i], s), hp(lo[i + 1], s), 0.0105, 0.0115, j({ k: 0.03 }));
    J.ball([0, HX - 0.112, HZ - 0.05], [0.108, 0.042, 0.11], j({ k: 0.04 })).ball([0, HX - 0.122, HZ - 0.13], [0.086, 0.028, 0.076], j()).cutBall([0, HX - 0.072, HZ - 0.13], [0.074, 0.034, 0.1], 0.014);
    for (const s of [-1, 1]) H.cutBall([s * 0.036, HX - 0.012, HZ - 0.212], [0.012, 0.0065, 0.02], 0.008);
    k.mirror((s, n) => {
      const e = EYE(s), f = LOOK(s), q = 0.051, X = axes(f); H.ball(mad(e, X.f, -0.024), 0.066, h({ k: 0.045, s: [0.7, 0.7] })).cutBall(e, q * 0.96, 0.002).cutBall(mad(e, X.f, 0.126), 0.11, 0.012); eye(k, e, q, f, head);
      dome(k, e, q * 1.05, HINGE[n], k.bone('lid' + n, head, e), 4.2, 1.6, 0, { region: R.SHELL });
    });
    // the visor: one broad plate from the crown to the nose, bedded like the rest, hinged at the back
    const visor = k.bone('visor', head, [0, HX + 0.11, HZ + 0.1]), VIS = (x, v, dy = 0) => { const e = Math.abs(x), f = x * 1.38, w = mix(0.14, 0.082, ss(0.45, 1, v)) * wide ** 0.5 + 0.045 * S(PI * v), d = mix(0.1, 0.066, v * v), rim = Math.max(sat((e - 0.88) / 0.12), sat((v - 0.92) / 0.08)); return [w * S(f) * (1 - 0.05 * sat((e - 0.88) / 0.12) ** 2), HX + mix(0.128, 0.07, v ** 2.2) + 0.032 * S(PI * v * 0.8) - d * (1 - C(f)) - 0.016 * rim * rim + 0.012 * Math.exp(-((x / 0.16) ** 2)) * S(PI * v) + dy, HZ + 0.12 - 0.34 * v + 0.125 * v * v * e ** 2.4]; };
    k.sheet(L > 1 ? 14 : 30, L > 1 ? 9 : 20, (u, w) => { const x = (0.5 - u) * 2, e = Math.abs(x), v = w < 0.7 ? w / 0.7 * 0.87 : 0.87 + (w - 0.7) / 0.3 * 0.13, m = Math.max(ss(0.86, 0.93, e), ss(0.9, 0.945, v)); return { p: VIS(x, v), w: visor, s: mix(bed(13, v, x), 0.95, 0.7 * m), glow: 0.42 * Math.max(ss(0.955, 0.972, v) * ss(1, 0.988, v), ss(0.945, 0.965, e) * ss(1, 0.985, e) * ss(0.12, 0.3, v)) }; }, { region: R.SHELL, thin: 0.05 });
    // ---- four short, strong legs: elbows back, knees forward, ankles clear of the ground, broad splayed feet
    const joints = []; k.mirror((s, n) => [[-0.17, 'F', n === 'L' ? 0 : 0.5, 1], [0.19, 'B', n === 'L' ? 0.75 : 0.25, -1]].forEach(([z, q, ph, d]) => {
      const h = [s * 0.17 * wide, 0.5, z], kn = [s * 0.288 * wide, d > 0 ? 0.335 : 0.355, z + d * 0.075], an = [s * 0.286 * wide, 0.112, z + (d > 0 ? -0.005 : 0.05)], t = [s * 0.292 * wide, 0, z + (d > 0 ? -0.03 : 0.02)], u = k.bone('up' + q + n, root, h), l = k.bone('lo' + q + n, u, kn), f = k.bone('ft' + q + n, l, an), D = (b, o = {}) => ({ bone: b, glow: 1, k: 0.05, ...o });
      F.cone(h, kn, 0.118, 0.07, D(u, { k: 0.07 })); if (L < 2) F.ball(kn, [0.071, 0.074, 0.074], D(l, { k: 0.03 })).cone(kn, an, 0.066, 0.046, D(l)); joints.push(kn, an);
      if (L > 1) k.tube([[mix(h[0], kn[0], 0.75), mix(h[1], kn[1], 0.75), mix(h[2], kn[2], 0.75)], kn, an, [t[0], 0.03, t[2]]], [0.06, 0.074, 0.052, 0.05], { bones: [l], region: R.BODY, seg: 7, steps: 4, s: [0.4, 0.6], glow: 0, thin: 0 }).bead([t[0], 0.045, t[2] - 0.035], [0.082, 0.045, 0.1], f, { region: R.BODY, s: 0.5, glow: 0, thin: 0, seg: 8 }); else F.ball(an, [0.05, 0.05, 0.052], D(f, { k: 0.02 })).cone(an, [t[0], 0.05, t[2] - 0.01], 0.047, 0.05, D(f, { k: 0.03 })).ball([t[0], 0.034, t[2] - 0.03], [0.08, 0.034, 0.078], D(f, { k: 0.03 }));
      for (const x of [-1, 0, 1]) { const c = [t[0] + x * 0.052, 0.03, t[2] - 0.088 + Math.abs(x) * 0.022]; if (L > 1) continue; F.ball(c, [0.031, 0.029, 0.04], D(f, { k: 0.014 })); k.bead([c[0] + x * 0.006, 0.028, c[2] - 0.026], [0.02, 0.021, 0.026], f, { region: R.HORN, glow: 0, thin: 0, seg: 9 }); }
      // the shoulder: a low spiral of shell that winds up out of the hide
      const rc = [0, 0.515, z * 1.1], dir = d;
      k.sheet(36, 14, (a, v) => { const g = (s > 0 ? a : 1 - a) * PI * 2, x = Math.pow(v, 0.85), c = x * 2.1 - (s > 0 ? a : -a) * dir + 4, m = Math.abs((c % 1) - 0.5) * 2, rg = 1 - m ** 2.2, up = 0.088 * Math.pow(1 - x ** 2.4, 0.8) + (0.014 * rg - 0.004) * (1 - x ** 3) - 0.018 * x, w = 0.128 * x; const py = rc[1] + w * S(g), pz = rc[2] + w * C(g), dl = Math.min(0.99, Math.abs(Math.hypot(py - OY, pz) - RHO) / 0.152); return { p: [s * (HW * Math.sqrt(1 - dl * dl) + up), py, pz], w: root, s: mix(0.15 + 0.7 * rg * (0.55 + 0.45 * S(c * 5.1) ** 2), 0.05, ss(0.75, 1, x)), glow: 0.6 * ss(0.8, 0.97, m) * ss(1, 0.8, x) }; }, { region: R.SHELL, thin: 0 });
      k.leg({ upper: u, lower: l, foot: f, tip: [t[0], 0, t[2] - 0.07], pole: [s * 0.35, 0.05, d], phase: ph, tuck: [s * 0.14 * wide, d > 0 ? 0.43 : 0.38, z], fold: [0, 0.3, d * 0.95] });
    }));
    // ---- hide: great flat plates of stone on the flanks and thighs, breaking up into small scales wherever it has to bend
    const pool = p => { let g = 0; for (const c of lamps) g = Math.max(g, Math.exp(-((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2) / 0.0042)); return g; };
    const paint = (p, n, D) => { const q = Math.hypot(p[1] - OY, p[2]); let nr = 9; if (D.limb > 0.4) for (const c of joints) nr = Math.min(nr, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])); const fine = D.limb > 0.4 ? nr < 0.082 || p[1] < 0.07 : q < 0.43 || p[1] > 1.12 && p[2] < -0.2; return { region: fine ? R.BELLY : R.BODY, s: D.limb > 0.4 ? sat(0.75 - p[1] * 1.6) * 0.9 : ss(0.36, 0.52, q) * 0.7, glow: 0.16 * pool(p) }; };
    carve(k, F, [0.0243, 0.046, 0.088][L], paint, null); const ringD = p => Math.hypot(Math.abs(p[0]) - EYE(1)[0], p[1] - EYE(1)[1], p[2] - EYE(1)[2]);
    // the skull is polished stone, cut across the same beds as the plates, darker round the eyes
    carve(k, H, [0.0125, 0.026, 0.055][L], p => ({ region: R.SHELL, s: 0.3 + 0.7 * bed(12, (p[1] - HX + 0.12) / 0.27 + (p[2] - HZ) * 0.5, p[0] * 6), glow: 0, ao: mix(0.6, 1, ss(0.045, 0.075, ringD(p))) }), null);
    carve(k, J, [0.0125, 0.024, 0.031][L], (p, n) => ({ region: R.SHELL, s: mix(0.1, 0.5, ss(HX - 0.135, HX - 0.1, p[1])), glow: 0.22 * ss(0.4, 0.9, n[1]) * ss(0.07, 0.045, Math.abs(p[0])) * ss(-0.21, -0.17, p[2] - HZ) }), null);
  },
  pose(p, c) {
    const m = c.m, t = c.t, G = c.gait, M = c.mem, dt = c.dt, br = S(t * 0.95 + c.seed * 9), sp = c.speed / c.scale; if (M.q === undefined) { M.q = 0; M.a = 0; M.y = 0; M.g = 0; M.gv = 0; M.up = [0, 0, 0, 0]; M.ln = 0; }
    ease(G, M, c, 0.09, 0.2);
    // ---- clench and roll, or come upright and open
    const go = G.run > 0.3, shut = Math.max(m.rest, m.show, m.fear); if (go) { M.q = Math.min(1, M.q + dt * 2.6); M.a -= dt * sp / RO * ss(0.45, 0.95, M.q); } else { const T = -Math.ceil(-M.a / (2 * PI) - 0.04) * 2 * PI, d = T - M.a; if (m.show > 0.5) M.y += dt * 4.2 * ss(0.7, 1, M.q); else if (M.y > 0) { const e = Math.ceil(M.y / (2 * PI) - 0.02) * 2 * PI - M.y; M.y += Math.min(e, dt * Math.max(0.6, Math.min(4.2, e * 4))); if (e < 0.02) M.y = 0; } if (d < -0.5) M.a -= dt * Math.max(3.5, sp / RO); else { M.a += d * Math.min(1, dt * 6); M.q += Math.max(-dt * 1.6, Math.min(dt * 1.6, (M.y > 0 ? 1 : shut) - M.q)); if (M.q <= 0) M.a = 0; } }
    // weight: each foot that lands pushes the body down a little, and it springs back
    G.legs.forEach((l, i) => { const u = l.sw > 0 && l.sw < 1; if (M.up[i] && !u && M.q < 0.05) M.gv += 0.2; M.up[i] = u; }); M.gv += (-M.g * 190 - M.gv * 17) * dt; M.g += M.gv * dt; M.ln += (-c.turn * 0.22 * G.run - M.ln) * Math.min(1, dt * 4); M.tn = (M.tn || 0) + (c.turn - (M.tn || 0)) * Math.min(1, dt * 5);
    const q = ss(0, 1, M.q), o = 1 - q, a = M.a + m.show * q * 0.5 * S(t * 1.3), lie = q * (ss(0.35, 1, m.rest) * 1.42 + m.show * 0.2 + m.fear * 0.17 * S(t * 7.5) * (1 - G.run) + M.ln), al = Math.abs(lie), cy = RO * C(al) + 0.29 * S(al) * ss(0.1, 0.6, al), ca = C(a), sa = S(a), cl = C(lie), sl = S(lie), yc = C(M.y), ys = S(M.y);
    const rot = v => { const y = v[1] * ca - v[2] * sa, z = v[1] * sa + v[2] * ca; const x = v[0] * cl - y * sl; return [x * yc + z * ys, v[0] * sl + y * cl, z * yc - x * ys]; }, w = rot([0, -RC, 0]), at = p.b[0].at;
    p.turn('body', a - G.pit * q, 0, 0); p.turn('body', 0, 0, lie + 0.035 * G.sway * o); if (M.y) p.turn('body', 0, M.y, 0); p.move('body', w[0] * q, mix(0.008 * br + m.alert * 0.03 - m.feed * 0.05 - 0.035 * M.mv - M.g * 1.1, cy + w[1] - at[1] - G.bob, q), w[2] * q);
    // ---- the hoop: tighten to a ring, throw forward to feed, rise like a periscope to look
    const feed = m.feed * o, call = m.call * o, tall = (m.alert + m.call * 0.7) * o, nod = 0.03 * S(c.phase * 12.566) * o; for (let i = 0; i < NA; i++) { const f = i / (NA - 1); p.turn('arc' + i, (i < 7 ? -KC : -0.2) * q + feed * (i < 3 ? -0.5 : 0.25) + tall * (i > 3 ? 0.11 : -0.03) + o * (0.012 * br * f + nod * 0.2 - M.g * 0.35 * f + call * 0.012 * S(t * 26 - i * 0.9)), o * (c.look[0] * 0.05 - M.tn * 0.04), o * 0.014 * G.sway * f); }
    p.turn('prow0', KC * q - feed * 0.35 + o * 0.02 * br, 0, 0); p.turn('prow1', KC * q - feed * 0.3 - tall * 0.15, 0, 0);
    // ---- neck and face. Tucked, the head lies in the hollow with its chin against the inner wall
    const lk = o * (1 - m.feed * 0.7), sing = call * (0.7 + 0.3 * S(t * 7)), chew = feed * (0.5 + 0.5 * S(t * 5.5)); p.turn('neck0', -0.776 * q + feed * 0.2 + tall * 0.1 + call * 0.08, c.look[0] * 0.2 * lk, 0); p.turn('neck1', -0.121 * q + feed * 0.1 + call * 0.08 + 0.5 * M.g, c.look[0] * 0.25 * lk, 0); p.turn('head', 0.847 * q + c.look[1] * 0.7 * lk + call * 0.08 + feed * (0.1 + 0.05 * S(t * 4)) - 0.6 * M.g, c.look[0] * 0.45 * lk, 0.09 * S(t * 0.6 + c.seed * 5) * o); p.turn('jaw', -0.62 * sing - 0.34 * chew - 0.012 * o * (1 + br), 0.1 * feed * S(t * 5.5 + 1), 0);
    // eyes: shut tight in the wheel; when it is only frightened it sometimes takes a look
    const peek = m.fear * (1 - G.run) * 0.5 * ss(0.55, 0.9, S(t * 1.1 + c.seed * 4)), sq = sat(Math.max(0.2 + m.rest * 0.9 - m.alert * 0.2 + 0.2 * call, ss(0.35, 0.85, q) - peek));
    p.turn('visor', 0.05 + 0.03 * S(t * 0.8 + c.seed * 3) * o + 0.2 * m.alert * o + 0.16 * sing - 0.06 * feed - 0.09 * sq - 0.05 * q + 0.35 * peek - 0.5 * M.g, 0, 0.05 * S(t * 0.47 + c.seed) * o);
    for (const n of ['L', 'R']) { const h = HINGE[n], b = -1.9 * sq - 0.75 * ss(0.6, 1, sq), x = h.x; p.turn('lid' + n, x[0] * b, x[1] * b, x[2] * b); }
    // ---- legs fold flat against the sides, from wherever each foot was when the clench began
    if (M.q > 0.01) { for (const l of G.legs) { const v = l.tuck, d = rot([v[0], v[1] - at[1], v[2]]), fa = p.b[p.id(l.foot)].at, y = [d[0] + w[0] * q, d[1] + mix(at[1], cy + w[1], q), d[2] + w[2] * q].map((x, i) => x - fa[i] + l.tip[i]), e = ss(0, 0.6, M.q); if (!l.rest) l.rest = l.pole; if (!M.fold) { l.f0 = c.local(l.now || l.w); l.p0 = l.pitch; } if (e > 0.99) { l.f0 = [l.tip[0], 0, l.tip[2]]; l.p0 = 0; } const n = l.f0; l.now = c.world([mix(n[0], y[0], e), mix(n[1], y[1], e), mix(n[2], y[2], e)]); l.pole = rot(l.rest.map((x, i) => mix(x, l.fold[i], e))); l.pitch = l.p0 * (1 - e) + 0.5 * S(PI * e); l.w = l.from = l.to = c.ground(c.world([l.tip[0], 0, l.tip[2]])); l.sw = 0.5; p.scale(l.upper, mix(1, 0.42, e)); p.scale(l.lower, mix(1, 0.07, e)); p.scale(l.foot, mix(1, 0.05, e)); } M.fold = 1; }
    else if (M.fold) { M.fold = 0; for (const l of G.legs) { l.pole = l.rest; l.w = l.now = l.from = l.to = l.seen = c.ground(c.world([l.tip[0], 0, l.tip[2]])); l.sw = l.s0 = l.x = l.pitch = 0; } }
  }
};
