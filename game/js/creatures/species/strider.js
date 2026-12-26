// Veil strider: a very tall, slow grazer that sails. Its tail is a living mast that rises from the rump and bows forward like
// a fern crozier; a translucent veil is strung between mast and back like a harp, so the neck is free and the sail can never tear.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
import { rotVec, vec } from '../rig.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, NECK = 200, MAST = 201;
const dir = a => [0, S(a * DEG), -C(a * DEG)], ang = (a, b) => Math.atan2(b[1] - a[1], a[2] - b[2]) / DEG;

// Nearest place on a polyline: [index-based position 0..1, distance].
const onLine = (L, p) => { let bd = 1e9, bt = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1), d = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t); if (d < bd) { bd = d; bt = (i + t) / (L.length - 1); } } return [bt, bd]; };
// Turns one sculpture into skin at its own resolution. rig[id] spreads a made-up bone smoothly along a run of real ones.
function grow(k, F, h, o) {
  if (k.dry) return; const m = polygonize(F, h * (o.steps || [1, 2.05, 3.9])[k.lod], k.lod < 2 ? o.relief : null), P = m.pos, N = m.nor, x = k.x, at = new Int32Array(m.n).fill(-1), ok = new Uint8Array(m.n);
  for (let i = 0; i < m.n; i++) ok[i] = !o.keep || o.keep(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
  const put = i => {
    if (at[i] >= 0) return at[i]; const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], W = new Map(), a = (b, w) => W.set(b, (W.get(b) || 0) + w);
    for (let q = 0; q < 4; q++) { const w = m.bw[i * 4 + q], b = m.bi[i * 4 + q]; if (w <= 0) continue; const g = o.rig[b]; if (g) for (const [c, v] of k.along(g.ids, onLine(g.line, p)[0])) a(c, v * w); else a(b, w); }
    if (o.sort) o.sort(W, p);
    if (o.bind) { const [b, z] = o.bind(p); if (z > 0) { for (const [c, w] of W) W.set(c, w * (1 - z)); a(b, z); } }
    return (at[i] = k.vtx(p, n, [...W], { region: m.at[i * 5], s: m.at[i * 5 + 1], thin: m.at[i * 5 + 3], ...o.paint(p, n), ao: m.ao[i] * (o.shade ? o.shade(p) : 1) }));
  };
  for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (ok[a] || ok[b] || ok[c]) x.i.push(put(a), put(b), put(c)); }
}
// Membrane: like kit.sheet, but veins run from edge to edge (v) and the weights are ours.
function veil(k, nu, nv, f, o = {}) {
  if (k.dry) return; const U = k.seg(nu), V = k.seg(nv), st = k.x.p.length / 3, e = 0.004;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U, v = j / V, q = f(u, v), a = f(Math.min(1, u + e), v).p, b = f(Math.max(0, u - e), v).p, c = f(u, Math.min(1, v + e)).p, d = f(u, Math.max(0, v - e)).p, n = cross(sub(a, b), sub(c, d)); k.vtx(q.p, len(n) < 1e-9 ? [1, 0, 0] : norm(n), q.w, { region: R.FIN, thin: 0.95, u: v, v: u, s: u, ...o, ...q }); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = st + i * (V + 1) + j; k.x.i.push(a, a + V + 1, a + V + 2, a, a + V + 2, a + 1); }
}
// A ray that rides in a membrane: same shape function, same weights, so the two can never part.
function ray(k, n, f, rad, o) {
  if (k.dry) return; const N = k.seg(n), G = o.sides ? k.seg(o.sides) : k.lod ? 4 : 6, st = k.x.p.length / 3; let ref = [1, 0, 0];
  for (let i = 0; i <= N; i++) { const t = i / N, q = f(t), T = norm(sub(f(Math.min(1, t + 0.02)).p, f(Math.max(0, t - 0.02)).p)); ref = norm(mad(ref, T, -dot(ref, T))); const b = cross(T, ref); for (let j = 0; j <= G; j++) { const a = j / G * PI * 2, d = add(mul(ref, C(a)), mul(b, S(a))); k.vtx(mad(q.p, d, rad(t)), d, q.w, { ...o, s: q.s ?? t, glow: o.glow(t), u: t }); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}

export default {
  id: 'strider', name: 'Veil strider', kind: 'walker', height: 5.6, headSize: 0.8, head: 'head', size: [0.88, 1.14], young: 0.42, herd: [3, 7], walk: 1.25, run: 6.6, voice: 'flute', studioPal: 'verdant', biomes: ['verdant', 'archipelago', 'lumen'], lookLimit: [1.3, 0.6],
  gait: { stride: 2.7, duty: 0.7, lift: 0.4, runDuty: 0.44, runSpeed: 6.4, bounce: 0.03 },
  build(k, r, P) {
    const tall = r.range(0.95, 1.06), bow = r.range(0.9, 1.12), crook = r.range(0.94, 1.06), cells = r.int(8, 10), warm = r(), rip = r.range(2.6, 3.4), ruff = r.int(7, 10);
    // colour: a cool shadowed cloak that breaks into ripples over pale sand, and a sail lit like stained glass
    const cream = mix3(P.sand, [1, 0.95, 0.84], 0.3), cloak = mix3(mix3(P.sea[0], P.rock[0], 0.12), P.leaf[0], 0.1), lit = P.glow || mix3(P.sea[1], [0.5, 1, 0.85], 0.35), sail = mix3(P.leaf[2], P.leaf[1], 0.15 + 0.35 * warm);
    k.skin(R.BODY, { a: cream, b: mix3(cloak, cream, 0.05), c: mix3(cream, sail, 0.16), pattern: PATTERN.BANDS, scale: 3.5, sharp: 0.3, rough: 0.56, bump: BUMP.WRINKLES, bumpScale: 38, bumpAmt: 0.26, counter: 0.5, glow: lit, glowAmt: 1.6, pulse: PULSE.WAVE, pulseSpeed: 0.22, pulseFreq: 1.6, irid: 0.05 });
    k.skin(R.FIN, { a: sail, b: mul(mix3(P.leaf[1], P.sea[0], 0.25), 0.8), c: mix3(sail, [1, 1, 1], 0.4), pattern: PATTERN.VEINS, scale: 11, sharp: 0.7, rough: 0.42, thin: 0.95, counter: 0, glow: P.glow ? mix3(lit, P.leaf[2], 0.35) : mul(mix3(P.leaf[2], P.leaf[1], 0.35), 1.1), glowAmt: 1.1, pulse: PULSE.WAVE, pulseSpeed: 0.3, pulseFreq: 1.2, irid: 0.12 });
    const glass = { ...k.skins[R.FIN] }, tint = (a, b, m) => ({ ...glass, a, b, glow: mix3(glass.glow, a, m) }); k.skin(R.SHELL, tint(mix3(P.leaf[1], sail, 0.35), mul(mix3(P.leaf[1], P.sea[0], 0.45), 0.7), 0.3)).skin(R.CREST, tint(mix3(P.leaf[2], cream, 0.35), mix3(P.leaf[1], sail, 0.4), 0.3)).skin(R.BELLY, tint(mix3(P.leaf[2], cream, 0.72), mix3(P.leaf[1], cream, 0.3), 0.3));
    k.skin(R.HORN, { a: mul(cloak, 0.75), b: mul(cloak, 0.45), c: cream, rough: 0.38, counter: 0, glow: lit, glowAmt: 2.2, pulse: PULSE.WAVE, pulseSpeed: 0.3, pulseFreq: 1.4 });
    const lo = Math.min(...P.leaf[2]) * 0.8, vivid = P.leaf[2].map(v => (v - lo) / (Math.max(...P.leaf[2]) - lo)); k.skin(R.EYE, { a: mul(mix3(P.leaf[1], cloak, 0.4), 0.18), b: mul(mix3(vivid, [1, 0.6, 0.15], 0.25), 0.7), c: [0.02, 0.02, 0.022], glow: lit, glowAmt: 0.35, pattern: 0 });

    // ---- bones. The body is the foot of a lyre; neck and tail are its two arms, both bowed forward like fern croziers.
    const body = k.bone('body', null, [0, 2.55, 0.08]), hip = k.bone('hip', body, [0, 2.6, 0.5]), chest = k.bone('chest', body, [0, 2.58, -0.42]);
    const np = [[0, 2.74, -0.6], [0, 3.2, -0.82], [0, 3.68, -0.95], [0, 4.1, -1.17], [0, 4.27, -1.58], [0, 4.08, -1.98], [0, 3.72, -2.17]].map(p => [0, 2.74 + (p[1] - 2.74) * tall, -0.6 + (p[2] + 0.6) * crook]);
    const neck = k.spine('neck', chest, np), H = np[6], ha = -78, f = dir(ha), up = [0, C(ha * DEG), S(ha * DEG)], Z = 1.2, hd = (x, y, z) => [x * Z, H[1] + (up[1] * y + f[1] * z) * Z, H[2] + (up[2] * y + f[2] * z) * Z];
    const head = k.bone('head', neck[5], H), jaw = k.bone('jaw', head, hd(0, 0, 0.4));
    const mp = [[0, 2.76, 0.72], [0, 3.12, 1.16], [0, 3.62, 1.46], [0, 4.2, 1.57], [0, 4.77, 1.47], [0, 5.26, 1.17], [0, 5.57, 0.7], [0, 5.64, 0.17]].map(p => [0, 2.76 + (p[1] - 2.76) * tall, 0.72 + (p[2] - 0.72) * bow]), mast = k.spine('mast', hip, mp);
    const NS = 16, MN = 20, neckR = t => 0.092 + 0.235 * Math.pow(1 - t, 1.8), nl = k.smooth(np, np.map(() => 1), NS).map(q => q.p), mlS = k.smooth(mp, [0.24, 0.155, 0.112, 0.084, 0.063, 0.047, 0.036, 0.026], MN), ml = mlS.map(q => q.p);
    const at = (L, t) => { const g = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return mix3(L[i], L[i + 1], g - i); }, along = (L, t) => norm(sub(at(L, t + 0.03), at(L, t - 0.03))), onMast = t => at(ml, t);
    const vb = mast.map((b, i) => k.bone('veil' + i, b, mix3(onMast((i + 0.5) / 7), [0, 2.9, 0.6 - 0.15 * i], 0.35)));

    // ---- trunk, neck, mast and thighs in one piece
    const B = new Flesh(), rig = { [NECK]: { ids: neck, line: nl }, [MAST]: { ids: mast, line: ml } }, T4 = { soft: 0.12 }, legs = [];
    B.cone([0, 2.58, -0.48], [0, 2.51, 0.06], 0.35, 0.36, { ...T4, bone: [chest, body], k: 0.3, sq: [0.8, 1, 1] }).cone([0, 2.51, 0.06], [0, 2.6, 0.62], 0.36, 0.29, { ...T4, bone: [body, hip], k: 0.3, sq: [0.82, 1, 1] }).ball([0, 2.35, 0.0], [0.2, 0.23, 0.62], { ...T4, bone: body, k: 0.25 });
    for (let i = 0; i < NS; i++) B.cone(nl[i], nl[i + 1], neckR(i / NS), neckR((i + 1) / NS), { bone: NECK, k: Math.max(0.012, 0.27 - 0.045 * i), sq: [0.76, 1, 1], soft: Math.max(0.06, 0.18 - 0.03 * i) });
    mlS.slice(0, 7).forEach((q, i) => B.cone(q.p, mlS[i + 1].p, q.r * (i > 5 ? 0.9 : 1), mlS[i + 1].r * (i > 5 ? 0.4 : i > 4 ? 0.9 : 1), { bone: MAST, k: Math.max(0.01, 0.25 - 0.05 * i), soft: 0.05 }));
    k.mirror(s => { B.ball([s * 0.18, 2.6, -0.47], [0.11, 0.32, 0.19], { ...T4, bone: chest, k: 0.18, tilt: -0.25 }).ball([s * 0.17, 2.56, 0.6], [0.14, 0.3, 0.25], { ...T4, bone: hip, k: 0.18, tilt: 0.3 }); });
    // legs: a muscled paddle, a lean knee, a long cane, then a high ankle over a broad foot like an open flower
    k.mirror((s, n) => {
      const F = [[s * 0.19, 2.5, -0.46], [s * 0.3, 1.5, -0.08], [s * 0.31, 0.46, -0.5], -0.6], Q = [[s * 0.18, 2.58, 0.6], [s * 0.3, 1.56, 0.2], [s * 0.3, 0.48, 0.8], 0.68];
      [[F, 'F', chest, n === 'L' ? 0 : 0.5, [0, 0, 1], 1], [Q, 'B', hip, n === 'L' ? 0.75 : 0.25, [0, 0, -1], 1.12]].forEach(([p, q, par, ph, pole, g]) => {
        const u = k.bone('up' + q + n, par, p[0]), l = k.bone('lo' + q + n, u, p[1]), a = k.bone('ft' + q + n, l, p[2]), [A, K, E, tz] = p, m = mix3(A, K, 0.5), c = mix3(K, E, 0.45), T = [E[0], 0, tz], L = new Flesh();
        B.cone([A[0] * 0.95, A[1], A[2]], mix3(A, K, 0.42), 0.2 * g, 0.134 * g, { bone: u, k: 0.17, soft: 0.11, sq: [0.8, 1, 1] }); L.cone([A[0] * 0.9, A[1] - 0.05, A[2]], m, 0.15 * g, 0.124 * g, { bone: u, k: 0.16, soft: 0.05, sq: [0.8, 1, 1] }).cone(m, K, 0.12 * g, 0.074, { bone: u, k: 0.08, soft: 0.05 });
        L.ball(K, [0.077, 0.1, 0.09], { bone: l, k: 0.06, soft: 0.04 }).cone(K, c, 0.074, 0.06, { bone: l, k: 0.05 }).cone(c, E, 0.06, 0.052, { bone: l, k: 0.01 }).ball(E, [0.062, 0.078, 0.07], { bone: a, k: 0.05 }).cone(E, [T[0], 0.12, tz], 0.056, 0.075, { bone: a, k: 0.05 });
        L.ball([T[0], 0.06, tz], [0.15, 0.055, 0.15], { bone: a, k: 0.08 }); for (let i = 0; i < 5; i++) { const w = i * 1.2566, d = 0.15; L.ball([T[0] + S(w) * d, 0.034, tz - C(w) * d * 1.08], [0.088, 0.034, 0.092], { bone: a, k: 0.03 }); }
        legs.push({ L, u, s, z: q === 'B' }); k.leg({ upper: u, lower: l, foot: a, tip: T, pole, phase: ph, runPhase: q === 'B' ? (n === 'L' ? 0.58 : 0.08) : (n === 'L' ? 0 : 0.5), heel: 0.9 });
      });
    });

    // ---- head: the bud of the crozier, a hanging bell with calm inset eyes. Sculpted finer than the body and joined inside the last neck bone.
    const D = new Flesh(), J = at(nl, 0.88), jd = along(nl, 0.88), past = (x, y, z) => (y - J[1]) * jd[1] + (z - J[2]) * jd[2], hb = { bone: head, soft: 0.03 }, tl = ha * DEG, ea = 0.84, er = 0.08, ec = [S(ea) * 0.108, C(ea) * 0.104, 0.285], RIM = 0.42;
    for (let i = k.lod > 1 ? 6 : 10; i < NS; i++) D.cone(nl[i], nl[i + 1], neckR(i / NS), neckR((i + 1) / NS), { bone: NECK, k: 0.012, sq: [0.76, 1, 1], soft: 0.06 });
    D.cone(hd(0, 0, 0), hd(0, 0.004, 0.27), 0.085 * Z, 0.168 * Z, { ...hb, k: 0.06, sq: [1, 0.96, 1] }).ball(hd(0, 0.004, 0.31), [0.178 * Z, 0.168 * Z, 0.14 * Z], { ...hb, k: 0.06, tilt: tl }).cone(hd(0, 0.0, 0.4), hd(0, 0.01, 0.55), 0.1 * Z, 0.055 * Z, { bone: jaw, k: 0.04 }).cutBall(hd(0, 0.01, 0.62), [0.03, 0.028, 0.07], 0.02, tl);
    k.mirror(s => {
      const g = [s * S(ea), C(ea), 0.05], q = [s * C(ea), -S(ea), 0], c = hd(s * ec[0], ec[1], ec[2]), o = (a, b, z) => hd(s * ec[0] + g[0] * er * b + q[0] * a, ec[1] + g[1] * er * b + q[1] * a, ec[2] + z);
      D.ball(c, er * 1.17 * Z, { ...hb, k: 0.07 }).cutCone(o(-0.024, 1.04, 0.014), o(0.03, 1.02, 0.024), 0.047, 0.05, 0.014);
      // a soft upper lid and a fine lower rim
      const on = (x, y, m) => { const cz = C(x) * C(y); return hd(s * ec[0] + (g[0] * cz + q[0] * S(x)) * m, ec[1] + (g[1] * cz + q[1] * S(x)) * m, ec[2] + (g[2] * cz - S(y) * C(x)) * m); }, edge = x => 0.27 - 0.3 * x * x;
      k.sheet(14, 5, (u, v) => ({ p: on((0.5 - u) * s * 2.7, mix(edge((0.5 - u) * 2.7), 1.3, v), er * (1.09 + 0.05 * S(PI * Math.min(1, v * 3)) * (v < 0.34 ? 1 : 0))), w: head, s: 0 }), { region: R.BODY, thin: 0 });
      ray(k, 14, t => { const x = (t - 0.5) * 2.7; return { p: on(x * s, edge(x) - 0.004, er * 1.095), w: head, s: 0 }; }, () => Z * 0.0055, { region: R.BODY, glow: () => 0, sides: 6 });
      ray(k, 14, t => { const x = (t - 0.5) * 1.9; return { p: on(x * s, -0.88 + 0.36 * x * x, er * 1.06), w: head, s: 0.5 / 3.5 }; }, t => Z * (0.004 + 0.009 * S(PI * t)), { region: R.BODY, glow: () => 0, sides: 6 });
      const n = norm(g); k.eye(c, er * Z, [n[0], up[1] * n[1] + f[1] * n[2], up[2] * n[1] + f[2] * n[2]], head);
    });

    // ---- coat: s counts ripples from the solid cloak (0) out to the pale flanks (2.5 bands), then on to dark feet (3).
    // The ripples run round shoulder and hip like water round stones, each thinner than the one above.
    const PALE = 2.5 / 3.5, DARK = 3 / 3.5, veined = q => { q = sat(q) * 2.5; const i = Math.floor(q), t = q - i, w = [0.3, 0.17, 0.12, 0.1][i]; return (i + (t < w ? t / w * 0.25 : t > 1 - w * 0.55 ? 1 - (1 - t) / (w * 0.55) * 0.25 : 0.25 + (t - w) / (1 - w * 1.55) * 0.5)) / 3.5; };
    const stone = (p, z, y, w) => Math.exp(-((p[2] - z) ** 2 + (p[1] - y) ** 2) / (w * w)) * ss(0.08, 0.2, Math.abs(p[0]));
    const coatAt = (p, n) => {
      const [t] = onLine(nl, p), [, e] = onLine(ml, p), y = p[1], ax = Math.abs(p[0]), my = 1 - ss(0.5, 0.95, p[2]) * ss(2.55, 2.95, y) * ss(0.55, 0.2, e);
      const T = along(nl, t), bk = n[1] * -T[2] + n[2] * T[1], nk = ss(-0.45, -0.95, p[2]) * ss(2.5, 2.85, y), low = ss(3.02, 2.2, y + 0.05 * S(p[2] * 5 + 1) - ax * 0.12 - 0.34 * stone(p, -0.5, 2.5, 0.27) - 0.36 * stone(p, 0.6, 2.46, 0.3)), thr = ss(0.85, -0.75, bk + 0.18 * S(t * 11)); return mix(low, thr, nk) * my * ss(0.92, 0.7, t * nk);
    };
    const lamp = q => { q *= 2.5; const d = (q - Math.round(q)) / 0.17; return q > 0.6 && q < 2.4 ? Math.exp(-d * d) : 0; };
    // Each haunch grows out of the trunk like a sleeve and follows the leg part of the way. The leg itself is a separate solid inside it,
    // so in a long stride it slides past the belly and no skin is ever stretched into a web.
    const hold = (W, p) => {
      let lw = 0, lost = 0; const away = 1 - ss(0.25, 0.07, Math.abs(p[0])), z = p[2], give = (b, w) => { if (w > 0) W.set(b, (W.get(b) || 0) + w); };
      const wl = legs.map(g => { const [t, d] = onLine([k.bones[g.u].at, k.bones[g.u + 1].at], p), r = mix(0.2, 0.134, Math.min(1, t / 0.42)) * (g.z ? 1.12 : 1); for (const b of [g.u, g.u + 1, g.u + 2]) { lost += W.get(b) || 0; W.delete(b); } const w = 0.5 * away * ss(-0.78, -0.6, z) * ss(2.1, 1.0, d / r) * ss(0, 0.5, t); lw += w; return w; });
      const c = ss(0.02, -0.5, z), h = ss(0.1, 0.62, z); give(chest, lost * c); give(hip, lost * h); give(body, lost * (1 - c - h)); // what the legs let go of passes smoothly to the spine
      for (const [b, w] of W) W.set(b, w * (1 - lw)); wl.forEach((w, i) => give(legs[i].u, w));
    };
    const dusk = p => 1 - 0.3 * ss(0.2, 0.06, Math.abs(p[0])) * ss(2.4, 2.14, p[1]) * ss(-0.95, -0.7, p[2]);
    grow(k, B, 0.0368, { rig, keep: (x, y, z) => (k.lod > 1 ? z > -1.3 || past(x, y, z) < -0.62 : z > -1.75 || past(x, y, z) < 0), sort: hold, shade: dusk, paint: (p, n) => { const q = coatAt(p, n); return { s: veined(q), glow: 0.5 * lamp(q) }; } });
    for (const g of legs) if (k.lod > 1) { const [A, K, E] = [0, 1, 2].map(i => k.bones[g.u + i].at), T = [E[0], 0.07, k.legs[legs.indexOf(g)].tip[2]], q = k.smooth([[A[0] * 0.8, 2.42, A[2]], mix3(A, K, 0.45), K, E, T], [0.1, 0.13, 0.085, 0.055, 0.075], 9); ray(k, 24, t => { const i = Math.min(8, Math.floor(t * 9)), p = mix3(q[i].p, q[i + 1].p, t * 9 - i); return { p, w: t < 0.46 ? g.u : t < 0.77 ? g.u + 1 : g.u + 2, s: mix(DARK, PALE, ss(0.35, 1.9, p[1])) }; }, t => { const i = Math.min(8, Math.floor(t * 9)); return mix(q[i].r, q[i + 1].r, t * 9 - i); }, { region: R.BODY, glow: () => 0, sides: 17 }); k.bead([T[0], 0.05, T[2]], [0.23, 0.055, 0.24], g.u + 2, { region: R.BODY, s: DARK, glow: 0, thin: 0, seg: 16 }); } else grow(k, g.L, 0.0325, { rig, steps: [1, 1.95, 2.9], keep: (x, y) => y < 2.3, shade: dusk, bind: p => [g.u, ss(1.8, 1.9, p[1])], paint: (p, n) => { if (p[1] < 2.1) return { s: mix(DARK, PALE, ss(0.35, 1.9, p[1])), glow: 0 }; const q = coatAt(p, n); return { s: veined(q), glow: 0.5 * lamp(q) }; } });
    // a dark calyx runs down from the neck in five points, and a dark line rings each eye
    grow(k, D, 0.0165, { rig, steps: [1, 2.05, 3.8], keep: (x, y, z) => past(x, y, z) > (k.lod > 1 ? -0.8 : 0), paint: (p, n) => { if (past(...p) < -0.04) { const q = coatAt(p, n); return { s: veined(q), glow: 0.5 * lamp(q) }; } const d = mul(sub(p, H), 1 / Z), z = d[1] * f[1] + d[2] * f[2], y = d[1] * up[1] + d[2] * up[2], w = Math.atan2(p[0], y), edge = 0.1 + 0.15 * Math.pow(Math.abs(C(w * 2.5)), 1.4), ring = Math.hypot(Math.abs(d[0]) - ec[0], y - ec[1], z - ec[2]) / er; const s = 0.5 / 3.5 * ss(edge - 0.045, edge + 0.045, z) * (1 - Math.max(ss(1.26, 1.1, ring), ss(RIM - 0.02, RIM + 0.05, z))); return { s, glow: 0.8 * ss(RIM + 0.02, RIM + 0.12, z) }; } });

    // ---- the veil: strings from the mast to the ridge of the back, with a taut leading edge
    const ridge = u => [0, 2.83 + 0.035 * Math.cos(u * PI * 2), mix(0.64, -0.5, u)];
    const harp = (u, v) => {
      const m = onMast(0.05 + 0.95 * u), b = ridge(u), q = u * cells, pil = Math.abs(S(q * PI)), h = 4 * v * (1 - v), p = mix3(m, b, v); p[2] += h * (0.1 + 0.42 * u * u); p[1] -= h * 0.1 * u; p[0] += (0.055 * pil * (Math.floor(q) % 2 ? 1 : 0.7) + 0.05 * S(u * 3)) * h * ss(0.08, 0.4, u);
      // mast, then veil bones, then the back: the back only takes hold once the mast has let go, so four influences are always enough
      const A = k.along(mast, 0.05 + 0.95 * u), b1 = sat((v - 0.09) / 0.91), o = ss(0, 0.09, v), w = [[body, b1]]; A.forEach(e => w.push([e[0], e[1] * (1 - o)], [vb[mast.indexOf(e[0])], e[1] * o * (1 - b1)])); return { p, w: w.filter(e => e[1] > 1e-4) };
    };
    const pane = [R.SHELL, R.FIN, R.CREST, R.BELLY]; for (let i = 0; i < cells; i++) veil(k, 6, 20, (a, v) => { const u = Math.min(1, (i + a) / cells), q = harp(u, v), e = ss(0.9, 1, u); return { ...q, s: u, u: v, v: u, region: pane[Math.min(3, Math.floor(i / (cells - 1) * 3.4))], glow: 0.05 + 0.5 * e * e + 0.22 * Math.pow(Math.abs(C(u * cells * PI)), 8) * (1 - v) + 0.12 * ss(0.3, 0, v) }; });
    for (let i = 1; i <= cells; i++) { const u = i / cells, last = i === cells; if (k.lod < 2 || last) ray(k, 16, t => ({ ...harp(u, t), s: u }), t => mix(last ? 0.02 : 0.014, 0.007, t), { region: R.HORN, glow: t => (last ? 0.5 : 0.35) * (1 - 0.5 * t) }); }

    // ---- the curtain: a scalloped skirt round the rim of the bell and, under it, five long silks that comb seed and pollen from the meadow
    const silk = [[0.75, 0.62], [2.1, 0.95], [PI, 1.2], [-2.1, 0.95], [-0.75, 0.62]].map(([w, L], i) => {
      const q = [0, 1, 2, 3].map(j => { const v = j / 3; return hd(S(w) * (0.105 + 0.08 * v), C(w) * (0.1 + 0.05 * v) - 0.08 * v, RIM - 0.03 + L * v); }), b = k.spine('comb' + i, head, q), l = k.smooth(q, [1, 1, 1, 1], 14).map(e => e.p), W = 0.085 + 0.02 * L; k.chain(b, q[3], { stiff: 0.05, grav: 1.4, wind: 2, drag: 0.05 });
      const strip = (u, v) => { const p = at(l, u), h = (v - 0.5) * 2, wd = W * Z * Math.pow(S(PI * Math.min(0.999, 0.22 + 0.78 * Math.pow(u, 0.9))), 0.7) * (1 - 0.25 * u), a = w + h * 0.5, e = 0.03 * h * h * S(u * 15 + i * 1.7 + h * 1.2) * ss(0.05, 0.4, u) + 0.02 * S(u * 7 + i); return { p: add(p, [C(w) * h * wd + S(a) * e, (up[1] * -S(w)) * h * wd + up[1] * C(a) * e, (up[2] * -S(w)) * h * wd + up[2] * C(a) * e]), w: u < 0.04 ? head : k.along(b, u), s: u }; };
      veil(k, 24, 4, (u, v) => ({ ...strip(u, v), glow: 0.35 * ss(0.4, 0, u) + 0.3 * ss(0.7, 1, u) + 0.25 * Math.pow(Math.abs(v - 0.5) * 2, 3), u: u * 0.9, v: 0.2 * i + v * 0.18 })); if (k.lod < 2) ray(k, 14, t => strip(t, 0.5), t => mix(0.011, 0.003, t), { region: R.HORN, glow: t => 0.55 - 0.3 * t }); return b;
    });
    const skirt = (u, v) => { const w = u * PI * 2, a = 0.014 * Math.pow(v, 1.3) * C(w * ruff + 1.6), rr = mix(0.158, 0.232, ss(0, 1, v)) + a, l = 0.2 + 0.05 * Math.abs(C(w * ruff / 2)) - 0.03 * C(w); return { p: hd(S(w) * rr, C(w) * rr * 0.95, RIM - 0.045 + l * v), w: [[head, 1 - v * 0.6], [jaw, v * 0.6]], s: v }; };
    veil(k, ruff * 7, 4, (u, v) => ({ ...skirt(u, v), glow: 0.06 + 0.55 * Math.pow(v, 6), u: v * 0.4, v: u })); if (k.lod < 2) for (let i = 0; i < ruff; i++) ray(k, 4, t => skirt((i + 0.5) / ruff, t), t => mix(0.007, 0.003, t), { region: R.HORN, glow: t => 0.3 + 0.3 * t });

    // ---- narrow veils trail from the long bones of the legs
    for (const g of legs) { const lo = k.bones[g.u + 1].at, an = k.bones[g.u + 2].at; veil(k, 14, 3, (u, v) => { const p = mix3(mix3(k.bones[g.u].at, lo, 0.72), mix3(lo, an, 0.94), u), e = mix3(lo, p, 1), h = 0.15 * Math.pow(S(PI * (0.03 + 0.94 * u)), 0.8), kn = Math.exp(-(((u - 0.22) / 0.1) ** 2)) * 0.02; return { p: [e[0] + g.s * 0.02 * v + 0.012 * S(u * 26) * v, e[1] - h * 0.35 * v, e[2] + (0.03 + kn) + h * v], w: [[g.u, ss(0.32, 0.12, u)], [g.u + 1, 1 - ss(0.32, 0.12, u)]], s: u, glow: 0.02 + 0.3 * v * v * v, u: v * 0.25 }; }); }

    // ---- the mast ends in a curl with a small lamp in it, and two streamers
    const tip = mp[7], cr = 0.13, spiral = w => [0, tip[1] - cr + C(w) * cr * (1 - 0.13 * w), tip[2] - S(w) * cr * (1 - 0.13 * w)], radM = t => { const g = clamp(t, 0, 1) * MN, i = Math.min(MN - 1, Math.floor(g)); return mix(mlS[i].r, mlS[i + 1].r, g - i); };
    ray(k, 44, u => { const t = 0.2 + u * 1.1; return t <= 1 ? { p: onMast(t), w: k.along(mast, t), s: 0 } : { p: spiral((t - 1) / 0.3 * 5.4), w: mast[6], s: 0 }; }, u => { const t = 0.2 + u * 1.1; return t <= 1 ? radM(t) : mix(radM(1), 0.012, (t - 1) / 0.3); }, { region: R.BODY, glow: () => 0, sides: 11 }); k.bead([0, tip[1] - cr, tip[2]], 0.036, mast[6], { region: R.HORN, glow: 1 });
    k.mirror((s, n) => {
      const q = [tip, [s * 0.07, tip[1] - 0.05, tip[2] + 0.45], [s * 0.12, tip[1] - 0.2, tip[2] + 0.95], [s * 0.14, tip[1] - 0.42, tip[2] + 1.5]], b = k.spine('stream' + n, mast[6], q), l = k.smooth(q, [1, 1, 1, 1], 12).map(e => e.p);
      veil(k, 18, 2, (u, v) => { const p = at(l, u), w = 0.06 * Math.pow(S(PI * (0.06 + 0.9 * u)), 0.6) * (1 - 0.35 * u); return { p: [p[0] + S(u * 9) * 0.02, p[1] + (v - 0.5) * 2 * w, p[2]], w: k.along(b, u), s: u, glow: 0.05 + 0.45 * u * u, u: u * 0.6, v: v * 0.2 }; }); k.chain(b, q[3], { stiff: 0.02, grav: 2.2, wind: 3, drag: 0.05 });
    });
  },
  pose(p, c) {
    // Shapes of neck and mast for each mood, as the direction of every segment in degrees (0 ahead, 90 up, 180 back).
    const K = p.veil || (p.veil = prep(p)), m = c.m, t = c.t, g = c.gait, run = g.run, w = g.sway, br = S(t * 1.05 + c.seed * 9), M = c.mem, dt = c.dt;
    const wind = c.dirIn(c.wind), push = clamp(wind[0], -3, 3) * 0.16 * (1 - 0.6 * run), aft = Math.max(0, wind[2] + c.speed * 0.8), e = Math.min(1, dt * 2.2); M.side = mix(M.side ?? push, push, e); M.aft = mix(M.aft ?? aft, aft, e);
    const rest = m.rest, walk = sat(c.speed) * (1 - run);
    p.turn('body', 0.008 * br - 0.09 * m.feed + 0.03 * m.show, 0.02 * w, 0.025 * w); p.move('body', 0.03 * w, 0.012 * br - rest * 1.78 - m.feed * 0.36 + m.show * 0.05 - run * 0.08, 0); p.turn('chest', 0, 0.05 * w - 0.02 * run, -0.02 * w); p.turn('hip', 0, -0.05 * w, 0.02 * w);
    const nod = S(c.phase * 12.566 + 0.5) * (walk * 1.6 + run * 4), shape = (T, rest0, out) => { let sum = 0; for (const k in T) sum += k === 'run' ? run : m[k]; sum = Math.max(1, sum); for (let i = 0; i < rest0.length; i++) { let a = 0; for (const k in T) a += (k === 'run' ? run : m[k]) / sum * (T[k][i] - rest0[i]); out[i] = a; } return out; };
    // neck and head
    const n = shape(NK, K.n, K.on), curl = rest * (c.seed < 0.5 ? -1 : 1), yaw = c.look[0] * 0.75, pit = c.look[1] * 14 * (1 - m.feed) * (1 - rest); let Q = null, yw = 0, last = 0;
    for (let i = 0; i < 7; i++) { // every segment gets its own pitch and heading, so a curled or turned neck stays level
      const a = (n[i] + pit * i / 3 + (i < 6 ? nod * (1 - i / 7) : 0) + 1.5 * S(t * 0.55 - i * 0.6) * (1 - run)) * DEG; yw += yaw * LOOK[i] + curl * CURL[i] + 0.02 * S(t * 0.4 - i * 0.5);
      const A = vec.mm(rotVec(0, yw, 0), rotVec(a, 0, 0)); p.L[i < 6 ? K.neck[i] : K.head] = Q ? vec.mm(flip(Q), A) : A; Q = A;
    }
    p.scale('jaw', 1 + 0.02 * br + 0.35 * m.call * (1 + 0.15 * S(t * 5)) + 0.4 * m.show + 0.12 * m.feed * S(t * 3) - 0.2 * m.fear);
    // mast: furls like a crozier at rest, stands up to show, lies back in a run
    const a = shape(MS, K.m, K.om); last = 0; for (let i = 0; i < 7; i++) { const b = (a[i] + (M.aft * 1.1 + (1.6 + 5 * m.show) * S(t * (0.8 + 0.5 * m.show) - i * 0.5)) * (i / 7) * (1 - rest)) * DEG; p.turn(K.mast[i], b - last, 0, -M.side * 0.05 - 0.012 * S(t * 0.9 - i * 0.5) - 0.02 * w); last = b; }
    for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7; p.move(K.veil[i], (M.side * (0.7 + 0.6 * u) * (1 + 0.5 * m.show) + (0.05 + 0.13 * m.show) * u * S(t * (1.5 + 0.7 * m.show) - u * 4.5) + run * 0.07 * S(t * 7 - u * 5) + rest * 0.35 * u) * 1.6, 0, Math.min(0.3, M.aft * 0.06) * u); }
    for (const q of K.stream) p.turn(q, rest * 0.5); // streamers keep trailing when the mast bows over the sleeper
    // the silks swing back over the grass when the head comes down, and spread to call or show; the skirt opens and shuts like a flower
    const low = Math.max(m.feed, rest * 0.75), sp = 0.35 * m.call + 0.6 * m.show + 0.12 * m.alert - 0.12 * m.fear; for (let i = 0; i < 5; i++) { const w = K.at[i], q = K.comb[i]; p.turn(q[0], -low * 1.2 + m.feed * 0.18 * S(t * 1.5 + i) + sp * C(w), 0, sp * S(w)); p.turn(q[1], -low * 0.25 + 0.07 * S(t * 1.2 - i) - sp * 0.3 * C(w), 0, -sp * 0.3 * S(w)); }
  }
};
const LOOK = [0.04, 0.08, 0.14, 0.2, 0.24, 0.3, 0.3], CURL = [0.28, 0.45, 0.6, 0.62, 0.55, 0.45, 0.2], flip = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const NK = { feed: [36, 4, -36, -66, -82, -88, -88], call: [80, 90, 94, 84, 56, 20, -14], show: [70, 92, 100, 40, -50, -94, -92], alert: [78, 88, 88, 76, 34, -14, -40], fear: [44, 30, 14, 2, -14, -34, -48], run: [60, 48, 28, 4, -24, -48, -60], rest: [14, -10, -24, -28, -12, 0, -8] };
const MS = { rest: [128, 103, 78, 54, 31, 9, -12], show: [116, 102, 92, 82, 72, 62, 52], run: [152, 144, 134, 120, 100, 76, 48], fear: [160, 156, 148, 134, 112, 84, 52], call: [136, 114, 97, 82, 66, 48, 26], alert: [124, 116, 100, 82, 62, 40, 16] };
function prep(p) { const at = n => p.b[p.id(n)].at, id = (n, k) => Array.from({ length: k }, (_, i) => p.id(n + i)), neck = id('neck', 6), mast = id('mast', 7), run = (ids, n) => ids.map((b, i) => (i < ids.length - 1 ? ang(p.b[b].at, p.b[ids[i + 1]].at) : n)); return { neck, mast, head: p.id('head'), stream: [p.id('streamL0'), p.id('streamR0')], veil: id('veil', 7), comb: [0, 1, 2, 3, 4].map(i => id('comb' + i, 3)), at: [0.75, 2.1, PI, -2.1, -0.75], n: [...run([...neck, p.id('head')], 0).slice(0, 6), -78], m: run(mast, 8), on: new Float64Array(7), om: new Float64Array(7) }; }
