// Rondelback: a living hoop on four short legs, with its face in the middle. To run it clenches into a wheel and rolls; its eyes sit on the axle and stay level.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, mul, norm } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, W = [1, 1, 1];
const OY = 1.0, RHO = 0.5, STEP = 26 * DEG, RC = 0.385, RO = 0.612, HA = -1.944; // hoop centre and radius when walking; spine and outer radius when clenched, and how far the head has turned by then
const ring = (deg, r, x = 0) => [x, OY + r * S(deg * DEG), -r * C(deg * DEG)]; // 0 forward, 90 up, 180 back, 270 down
// Eyeball with a wide, level pupil.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], a = k.seg(26), b = k.seg(18), st = k.x.p.length / 3;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * PI * 0.8, ph = i / a * PI * 2, q = S(th), x = q * C(ph), y = q * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = th > PI / 2 ? 1 / Math.max(q, 0.2) : Math.pow(q, 0.6); k.vtx([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], d, bone, { region: R.EYE, u: x * g * 0.37 + 0.5, v: y * g * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
const hinge = (fwd, tilt) => { const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], c = C(tilt), s = S(tilt); return { f, x: rt.map((v, i) => v * c + up[i] * s), y: up.map((v, i) => v * c - rt[i] * s) }; };
const LOOK = s => [s, 0.06, -0.8], HINGE = { L: hinge(LOOK(-1), -0.2), R: hinge(LOOK(1), 0.2) };
function lid(k, c, r, H, bone) {
  k.sheet(18, 9, (u, v) => { const a = PI * (0.98 - 0.96 * u), b = mix(4.4, 1.35, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1.05 - 0.02 * Math.pow(v, 8)); return { p: [0, 1, 2].map(i => c[i] + q * (H.x[i] * x + H.y[i] * y + H.f[i] * z)), w: bone, s: 0 }; }, { region: R.BODY, thin: 0 });
}
// A soft rim round the eye where it meets the face.
function socket(k, c, r, dir, tube, bone) { const f = norm(dir), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; k.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI * 2; return [0, 1, 2].map(j => c[j] - f[j] * r * 0.1 + r * 1.0 * (rt[j] * C(a) + up[j] * S(a))); }), Array(13).fill(tube), { bones: [bone], region: R.BODY, seg: 8, steps: 30, s: [0, 0], thin: 0 }); }
const NA = 8;
// Catchlights: two small bright beads that sit up and forward of the pupil, on a bone that shrinks away when the lids close.
function glint(k, c, r, fwd, bone) {
  const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), ah = norm([f[0] * f[2], f[1] * f[2], -1 + f[2] * f[2]]); for (const [a, b, q] of [[0.3, 0.36, 0.15], [-0.2, -0.26, 0.065]]) { const d = norm([0, 1, 2].map(i => f[i] + ah[i] * a + up[i] * b)), t = norm([-d[2], 0, d[0]]), w = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]; k.sheet(12, 4, (u, v) => { const g = u * PI * 2, h = Math.cos(v * PI / 2) * 0.03 * r; return { p: [0, 1, 2].map(i => c[i] + d[i] * (r * Math.sqrt(1 - (q * v) ** 2) + h + 0.004 * r) + r * q * v * (t[i] * C(g) + w[i] * S(g) * 1.15)), w: bone, s: 0, glow: 1 }; }, { region: R.CREST, thin: 0 }); }
}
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
  gait: { stride: 0.6, duty: 0.66, lift: 0.09, runDuty: 0.45, runSpeed: 5, bounce: 0.012 }, lookLimit: [0.8, 0.5],
  build(k, r, P) {
    k.res = 0.022; const L = k.lod, wide = r.range(0.93, 1.1), crest = r.range(0.85, 1.25), bands = r.range(2.2, 3.6), warm = r(), lobes = r.range(0.25, 0.5);
    const hot = P.kind === 'ember', ice = P.kind === 'glacial', glow = P.glow || (hot ? P.leaf[0] : ice ? mix3(P.sea[1], [0.4, 1, 0.8], 0.4) : mix3(P.leaf[2], [1, 0.75, 0.3], 0.5)), gA = P.glow || hot ? 1.6 : 0.8;
    const dark = mul(mix3(P.rock[0], P.soil, 0.35 * warm), hot ? 0.8 : 0.55), light = hot ? mix3(P.rock[1], P.leaf[2], 0.1) : mix3(mix3(P.sand, P.rock[1], 0.25), W, 0.25), hide = hot ? mix3(P.rock[1], P.leaf[1], 0.12) : mix3(mix3(P.rock[0], P.sea[0], 0.6), W, 0.26), pale = mix3(mix3(hide, P.sand, 0.6), W, 0.3);
    k.skin(R.BODY, { a: mul(hide, 0.5), b: hide, c: pale, pattern: PATTERN.NET, scale: 19, sharp: 0.3, dorsal: 0, rough: 0.6, bump: BUMP.WRINKLES, bumpScale: 40, bumpAmt: 0.45, counter: 0.8, glow, glowAmt: gA });
    k.skin(R.SHELL, { a: dark, b: light, c: light, pattern: PATTERN.BANDS, scale: bands, sharp: 0.35, rough: 0.42, irid: 0.12, bump: BUMP.RIDGES, bumpScale: 21, bumpAmt: 0.3, counter: 0, glow, glowAmt: gA * 0.62, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.HORN, { a: mul(dark, 0.6), b: mul(dark, 0.3), c: light, rough: 0.32, counter: 0 });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.35), b: glow, c: glow, rough: 0.3, thin: 0.8, counter: 0, glow, glowAmt: gA * 0.6, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.CREST, { a: W, b: W, c: W, rough: 0.2, counter: 0, glow: W, glowAmt: 0.16 });
    k.skin(R.EYE, { a: mix3(P.leaf[2], [1, 0.72, 0.2], 0.5), b: mul(mix3(P.leaf[2], P.rock[0], 0.6), 0.5), c: mul(mix3(P.leaf[2], P.rock[0], 0.6), 0.3), glow, glowAmt: 0.06 });
    // ---- the hoop: root at the bottom, a long run of bones up the back, over the top and down to the brow, and a short prow in front
    const at = a => ring(a, RHO), root = k.bone('body', null, at(270)), A = [], cut = [257, 231, 205, 179, 153, 127, 101, 75]; let q = root; cut.forEach((a, i) => A.push(q = k.bone('arc' + i, q, at(a))));
    const B = [k.bone('prow0', root, at(283))]; B.push(k.bone('prow1', B[0], at(309)));
    const N = [at(57), [0, 1.3, -0.3], [0, 1.17, -0.25]], n0 = k.bone('neck0', A[7], N[0]), n1 = k.bone('neck1', n0, N[1]), head = k.bone('head', n1, N[2]), jaw = k.bone('jaw', head, [0, 1.0, -0.3]);
    const T = 0.13, HW = 0.235 * wide, sq = [1.72 * wide, 1, 1], F = (bone, o = {}) => ({ bone, k: 0.07, sq, ...o });
    const pts = [[336, B[1], 0.032], [309, B[1], 0.084], [283, B[0], T], [257, A[0], T], [231, A[1], T], [205, A[2], T], [179, A[3], T], [153, A[4], T], [127, A[5], T * 0.98], [101, A[6], T * 0.93], [75, A[7], T * 0.84]], own = [B[1], B[0], root, A[0], A[1], A[2], A[3], A[4], A[5], A[6]];
    for (let i = 0; i < pts.length - 1; i++) k.flesh.cone(at(pts[i][0]), at(pts[i + 1][0]), pts[i][2], pts[i + 1][2], F(own[i], { s: [i / 10, (i + 1) / 10] }));
    k.flesh.cone(at(75), N[0], T * 0.84, 0.1, F(A[7], { sq: [1.35, 1, 1] })).cone(N[0], N[1], 0.1, 0.085, F(n0, { sq: [1.2, 1, 1] })).cone(N[1], N[2], 0.085, 0.085, F(n1, { sq: [1.2, 1, 1] }));
    // ---- plates: broad bands of layered stone, each lifting over the next
    const NK = [[N[0][1], N[0][2], S(57 * DEG), -C(57 * DEG)], [N[1][1], N[1][2], 0.12, -0.99], [N[2][1], N[2][2], -0.3, -0.95], [1.05, -0.2, -0.5, -0.86]], path = (a, x, h) => { if (a >= 57) { const q = ring(a, RHO + h, x); return q; } const t = Math.min(2.99, (57 - a) / 26), i = Math.floor(t), f = t - i, v = [0, 1, 2, 3].map(j => mix(NK[i][j], NK[i + 1][j], f)); return [x, v[0] + v[2] * h, v[1] + v[3] * h]; };
    [[322, B[1], 0.56], [297, B[0], 0.84], [270, root, 1], [244, A[0], 1], [218, A[1], 1], [192, A[2], 1], [166, A[3], 1], [140, A[4], 1], [114, A[5], 0.98], [88, A[6], 0.92], [63, A[7], 0.84], [39, n0, 0.68, 0.13], [17, n1, 0.54, 0.093]].forEach(([a, b, z, T1], i) => {
      const prof = v => v < 0.86 ? 0.12 + 0.88 * Math.pow(v / 0.86, 0.9) : 1 - 1.5 * ((v - 0.86) / 0.14) ** 2;
      k.sheet(34, 14, (u, w) => { const x = (0.5 - u) * 2, v = w < 0.62 ? w / 0.62 * 0.84 : 0.84 + (w - 0.62) / 0.38 * 0.16, f = x * 1.72, e = Math.abs(x), taper = 1 - lobes * e * e, h = prof(v) * (0.075 * z * (0.55 + 0.45 * crest * Math.exp(-x * x * 7) + 0.18 * C(x * PI * 3)) * Math.sqrt(Math.max(0, 1 - e ** 7))) + 0.006 - 0.02 * e ** 8, an = a + (-15 + 34 * v * taper + 6 * e * e) * (0.85 + 0.15 * z); return { p: path(an, (HW * z + h * 0.8) * S(f), ((T1 || T * z) + h) * C(f)), w: b, s: v * 0.98, glow: ss(0.8, 0.86, v) * ss(0.985, 0.93, v) * (1 - e ** 6) * 0.9 }; }, { region: R.SHELL, thin: 0 });
      if (a > 60) k.mirror(s => k.bead(ring(a + 1, RHO - 0.045, s * (HW * z * 0.94)), [0.012, 0.024 * z, 0.024 * z], b, { s: i / 11, seg: 10 }));
    });
    // ---- the face in the middle
    const hx = 1.07, hz = -0.27; k.flesh.ball([0, hx, hz], [0.15, 0.125, 0.15], { bone: head, k: 0.09, s: [0, 0] }).ball([0, hx - 0.055, hz - 0.13], [0.115, 0.08, 0.1], { bone: head, k: 0.07, s: [0, 0] }).ball([0, hx - 0.105, hz - 0.1], [0.095, 0.045, 0.1], { bone: jaw, k: 0.03, s: [0, 0] });
    k.tube([[-0.115, hx - 0.05, hz - 0.13], [-0.07, hx - 0.088, hz - 0.205], [0, hx - 0.098, hz - 0.232], [0.07, hx - 0.088, hz - 0.205], [0.115, hx - 0.05, hz - 0.13]], [0.002, 0.005, 0.0055, 0.005, 0.002], { bones: [head], region: R.HORN, seg: 5, steps: 16 });
    k.mirror((s, n) => {
      const e = [s * 0.135, hx + 0.03, hz - 0.01], q = 0.092; const sd = norm([s, 0.02, -0.38]); k.flesh.ball([0, 1, 2].map(i => e[i] - sd[i] * 0.05), 0.1, { bone: head, k: 0.04, s: [0, 0] }); socket(k, e, q, sd, 0.0125, head); const eb = k.bone('eye' + n, head, e); eye(k, e, q, LOOK(s), eb); lid(k, e, q, HINGE[n], k.bone('lid' + n, eb, e)); glint(k, e, q, LOOK(s), k.bone('glint' + n, eb, e));
      k.flesh.cutBall([s * 0.035, hx - 0.03, hz - 0.232], [0.01, 0.007, 0.014], 0.01);
    });
    // ---- four short, strong legs at the foot of the hoop
    k.mirror((s, n) => [[-0.17, 'F', n === 'L' ? 0 : 0.5, -1], [0.19, 'B', n === 'L' ? 0.75 : 0.25, 1]].forEach(([z, q, ph, d]) => {
      const h = [s * 0.17 * wide, 0.5, z], kn = [s * 0.285 * wide, 0.335, z + d * 0.05], t = [s * 0.285 * wide, 0, z + d * 0.06], u = k.bone('up' + q + n, root, h), l = k.bone('lo' + q + n, u, kn);
      k.flesh.cone(h, kn, 0.115, 0.085, { bone: u, k: 0.07, s: [0.5, 0.5] }).cone(kn, [t[0], 0.08, t[2]], 0.082, 0.062, { bone: l, k: 0.05, s: [0.5, 0.5] }).ball([t[0], 0.045, t[2] - 0.015], [0.078, 0.047, 0.088], { bone: l, k: 0.03, s: [0.5, 0.5] });
      const o = norm([s, 0.26, d * 0.1]), rc = [s * 0.244 * wide, 0.535, z * 1.06], ta = norm([0, -o[2], o[1]]), tb = [o[1] * ta[2] - o[2] * ta[1], o[2] * ta[0] - o[0] * ta[2], o[0] * ta[1] - o[1] * ta[0]];
      k.sheet(40, 10, (a, v) => { const g = a * PI * 2, x = Math.pow(v, 0.8), up = 0.062 * Math.sqrt(1 - Math.min(1, x) ** 5) - 0.012 + 0.006 * C(x * PI * 6) * (1 - x), w = 0.124 * x; return { p: [0, 1, 2].map(i => rc[i] + o[i] * up + w * (ta[i] * C(g) + tb[i] * S(g))), w: root, s: x, glow: ss(0.7, 0.78, x) * ss(0.97, 0.9, x) * 0.7 }; }, { region: R.SHELL, thin: 0 });
      for (const x of [-0.045, 0, 0.045]) k.bead([t[0] + x, 0.032, t[2] - 0.088 + Math.abs(x) * 0.5], [0.021, 0.026, 0.03], l, { region: R.HORN, glow: 0, thin: 0, seg: 9 });
      k.leg({ upper: u, lower: l, tip: t, pole: [s * 0.8, 0.2, d * 0.5], phase: ph, tuck: [s * 0.15 * wide, 0.53, z + d * 0.15], fold: [s * 0.3, 0.95, 0] });
    }));
  },
  pose(p, c) {
    const m = c.m, t = c.t, G = c.gait, M = c.mem, dt = c.dt, br = S(t * 0.95 + c.seed * 9), sp = c.speed / c.scale; if (M.q === undefined) { M.q = 0; M.a = 0; M.y = 0; }
    ease(G, M, c, 0.09, 0.2);
    // ---- clench and roll, or come upright and open
    const go = G.run > 0.3, shut = Math.max(m.rest, m.show, m.fear); if (go) { M.q = Math.min(1, M.q + dt * 2.6); M.a -= dt * sp / RO * ss(0.45, 0.95, M.q); } else { const T = -Math.ceil(-M.a / (2 * PI) - 0.04) * 2 * PI, d = T - M.a; if (m.show > 0.5) M.y += dt * 4.2 * ss(0.7, 1, M.q); else if (M.y > 0) { const e = Math.ceil(M.y / (2 * PI) - 0.02) * 2 * PI - M.y; M.y += Math.min(e, dt * Math.max(0.6, Math.min(4.2, e * 4))); if (e < 0.02) M.y = 0; } if (d < -0.5) M.a -= dt * Math.max(3.5, sp / RO); else { M.a += d * Math.min(1, dt * 6); M.q += Math.max(-dt * 1.6, Math.min(dt * 1.6, (M.y > 0 ? 1 : shut) - M.q)); if (M.q <= 0) M.a = 0; } }
    const q = ss(0, 1, M.q), o = 1 - q, a = M.a + m.show * q * 0.5 * S(t * 1.3), lie = q * (ss(0.35, 1, m.rest) * 1.42 + m.show * 0.2 + m.fear * 0.17 * S(t * 7.5)), cy = mix(RO, 0.3, ss(0, 1.42, lie)), ca = C(a), sa = S(a), cl = C(lie), sl = S(lie), yc = C(M.y), ys = S(M.y);
    const rot = v => { const y = v[1] * ca - v[2] * sa, z = v[1] * sa + v[2] * ca; const x = v[0] * cl - y * sl; return [x * yc + z * ys, v[0] * sl + y * cl, z * yc - x * ys]; }, w = rot([0, -RC, 0]), at = p.b[0].at;
    p.turn('body', a - G.pit * q, 0, 0); p.turn('body', 0, 0, lie + 0.03 * G.sway * o); if (M.y) p.turn('body', 0, M.y, 0); p.move('body', w[0] * q, mix(0.008 * br + m.alert * 0.03 - m.feed * 0.05 - 0.05 * M.mv, cy + w[1] - at[1] - G.bob, q), w[2] * q);
    // ---- the hoop: tighten to a ring, throw forward to feed, rise like a periscope to look
    const feed = m.feed * o, tall = (m.alert + m.call * 0.7) * o, nod = 0.03 * S(c.phase * 12.566) * o; for (let i = 0; i < NA; i++) { const f = i / (NA - 1); p.turn('arc' + i, -0.143 * q + feed * (i < 3 ? -0.5 : 0.25) + tall * (i > 3 ? 0.13 : -0.03) + o * (0.012 * br * f + nod * 0.2 + m.call * 0.012 * S(t * 26 - i * 0.9)), o * (c.look[0] * 0.05 - c.turn * 0.04), o * 0.012 * G.sway * f); }
    p.turn('prow0', 0.143 * q - feed * 0.35 + o * 0.02 * br, 0, 0); p.turn('prow1', 0.143 * q - feed * 0.3 - tall * 0.15, 0, 0);
    // ---- neck and face
    const lk = o * (1 - m.feed * 0.7); p.turn('neck0', -0.6 * q + feed * 0.2 + tall * 0.12 + m.call * 0.45 * o, c.look[0] * 0.2 * lk, 0); p.turn('neck1', 0 * q + feed * 0.1 + m.call * 0.4 * o, c.look[0] * 0.25 * lk, 0); p.turn('head', c.look[1] * 0.7 * lk - 0.2 * q + m.call * 0.35 * o + feed * (0.1 + 0.05 * S(t * 4)), c.look[0] * 0.45 * lk, 0.09 * S(t * 0.6 + c.seed * 5) * o); p.move('head', 0, -0.05 * q, 0.02 * q); p.turn('jaw', -m.call * (0.22 + 0.08 * S(t * 8)) - feed * 0.14 * (0.5 + 0.5 * S(t * 7)), 0, 0);
    // eyes swing out onto the axle and hold the horizon while the rest of it turns
    const sq = sat(0.3 + m.rest * 0.8 - m.alert * 0.3 + m.fear * 0.22 - G.run * 0.1); for (const [n, s] of [['L', -1], ['R', 1]]) { p.turn('eye' + n, 0, -s * 0.675 * q, 0); p.turn('eye' + n, -(a + HA * q), 0, 0); p.scale('glint' + n, 1 - 0.3 * ss(0.4, 0.7, sq)); const h = HINGE[n].x, b = -1.9 * sq - 0.75 * ss(0.6, 1, sq); p.turn('lid' + n, h[0] * b, h[1] * b, h[2] * b); }
    // ---- legs fold flat against the sides
    if (q > 0.01) for (const l of G.legs) { const v = l.tuck, d = rot([v[0], v[1] - at[1], v[2]]), y = [d[0] + w[0], d[1] + w[1] + cy, d[2] + w[2]], n = c.local(l.now || l.w), e = ss(0.05, 0.75, M.q); if (!l.rest) l.rest = l.pole; l.now = c.world([mix(n[0], y[0], e), mix(n[1], y[1], e), mix(n[2], y[2], e)]); l.pole = rot([0, 1, 2].map(i => mix(l.rest[i], l.fold[i], e))); l.w = l.from = l.to = c.ground(c.world([l.tip[0], 0, l.tip[2]])); l.sw = 0.5; p.scale(l.upper, mix(1, 0.5, e)); p.scale(l.lower, mix(1, 0.22, e)); }
    else for (const l of G.legs) if (l.rest) l.pole = l.rest;
  }
};
