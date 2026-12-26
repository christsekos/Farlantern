// Silk pennon: one long ribbon of living silk, one colour on either face, that swims by winding itself up and letting itself go again.
// There is no body with fins on it: the ribbon is the animal, and its muscle is only a swelling down the middle of the silk.
// At the front the two edges of the ribbon roll up into scrolls, and in the heart of each scroll sits an eye. The scrolls meet in a seam of light.
// That seam is the mouth: it opens sideways, like a book, on a dark throat hung with glowing threads that comb pollen from the wind.
// Behind, the ribbon is cut in a swallowtail. Asleep, the pennon rolls itself up on nothing, like ribbon on a spool, and glows from within.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, sat, mul, norm, sub, add, mad, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, TAU = PI * 2;
// Segments of equal length, front to back. Bone j moves segment j; HUB is the root.
const SEG = 0.36, Z0 = -3.1, NS = 18, HUB = 3, ZE = Z0 + SEG * NS, ZT = ZE + 1.9, ZS = ZE - 0.5, mid = j => Z0 + SEG * (j + 0.5);
const NF = 11, FZ0 = Z0 + 0.36, FZ1 = ZE - 0.5, fz = i => mix(FZ0, FZ1, i / (NF - 1));
// Twist built into the shape (radians at z). The pose adds to it or takes it away.
const ZW = Z0 + 0.35, BAKED = 1.0 * TAU, wound = z => BAKED * Math.pow(sat((z - ZW) / (ZE - ZW)), 1.08) + 0.45 * Math.max(0, z - ZE);
const curve = (K, z) => { let i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++; const t = sat((z - K[i][0]) / (K[i + 1][0] - K[i][0])); return mix(K[i][1], K[i + 1][1], t * t * (3 - 2 * t)); };
// Eyes: where they sit and which way they look (right-hand side), and the plane in which the scroll round each one is rolled.
const EYE = [0.166, 0.02, Z0 - 0.2], ER = 0.064, eyeF = s => norm([s * 0.68, 0.1, -0.74]), TURNS = 1.6;

// A rod through fn(t) -> {p, r, w, ...}, for running lights and threads, with free choice of weights.
function rod(k, steps, seg, fn, o) {
  if (k.dry) return; const n = Math.max(2, Math.round(steps * [1, 0.5, 0.28][k.lod])), m = k.lod ? 3 : seg, st = k.x.p.length / 3;
  for (let i = 0; i <= n; i++) { const t = i / n, q = fn(t), T = norm(sub(fn(Math.min(1, t + 0.01)).p, fn(Math.max(0, t - 0.01)).p)), b = norm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), c = cross(b, T); for (let a = 0; a <= m; a++) { const g = a / m * TAU, d = [0, 1, 2].map(e => b[e] * C(g) + c[e] * S(g)); k.vtx([0, 1, 2].map(e => q.p[e] + d[e] * q.r), d, q.w, { s: t, ...o, ...q }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < m; a++) { const q = st + i * (m + 1) + a; k.x.i.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); }
}
// A small pearl of light sunk into the skin: half a ball, its rim below the surface.
function pearl(k, c, n, up, a, b, h, w, o) {
  if (k.dry) return; const m = [8, 5, 4][k.lod], st = k.x.p.length / 3, x = norm(cross(up, n)), y = cross(n, x), at = (u, v, d) => [0, 1, 2].map(e => c[e] + x[e] * u * a + y[e] * v * b + n[e] * d);
  k.vtx(at(0, 0, h), n, w, { ...o, glow: 1 }); for (const [q, d, g, e] of [[0.66, 0.72, 0.9, 0.75], [1, -0.5, 0.25, 2]]) for (let i = 0; i < m; i++) { const t = i / m * TAU, u = C(t), v = S(t); k.vtx(at(u * q, v * q, h * d), norm([0, 1, 2].map(j => n[j] + (x[j] * u + y[j] * v) * e)), w, { ...o, glow: g }); }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, p = st + 1; k.x.i.push(st, p + i, p + j, p + i, p + m + i, p + m + j, p + i, p + m + j, p + j); }
}
// A second body of flesh with its own surface. fix(p, n) returns weights and paint for a vertex.
function carve(k, F, h, fix) {
  if (k.dry) return; const g = polygonize(F, h * [1, 2.1, 4][k.lod], null), st = k.x.p.length / 3;
  for (let i = 0; i < g.n; i++) { const p = [0, 1, 2].map(a => g.pos[i * 3 + a]), n = [0, 1, 2].map(a => g.nor[i * 3 + a]), q = fix(p, n); k.vtx(p, n, q.w, { ao: g.ao[i] * (q.shade ?? 1), region: R.BODY, ...q.o }); }
  for (const i of g.idx) k.x.i.push(i + st);
}
// One face of a sheet. Like kit.sheet, but it always faces the way q.n points, so thick and thin parts can share one surface.
function face(k, nu, nv, fn, o) {
  if (k.dry) return; const U = k.seg(nu), W = k.seg(nv), x = k.x, st = x.p.length / 3, e = 0.004; let vote = 0;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const u = i / U, v = j / W, q = fn(u, v), a = fn(Math.min(1, u + e), v).p, b = fn(Math.max(0, u - e), v).p, c = fn(u, Math.min(1, v + e / 2)).p, d = fn(u, Math.max(0, v - e / 2)).p, m = cross(sub(a, b), sub(c, d)), n = len(m) < 1e-10 ? q.n : norm(m); vote += dot(n, q.n); k.vtx(q.p, n, q.w, { ...o, ...q, n: 0 }); }
  if (vote < 0) for (let i = st * 3; i < x.n.length; i++) x.n[i] = -x.n[i];
  for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = st + i * (W + 1) + j, b = a + W + 1; vote < 0 ? x.i.push(a, b + 1, b, a, a + 1, b + 1) : x.i.push(a, b, b + 1, a, b + 1, a + 1); }
}
const both = (k, nu, nv, fn) => { for (const [region, e] of [[R.FIN, 1], [R.BELLY, -1]]) face(k, nu, nv, (u, v) => { const q = fn(u, v, e); return { ...q, n: mul(q.n, e) }; }, { region }); };

export default {
  id: 'skyeel', name: 'Silk pennon', kind: 'flyer', height: 2, headSize: 0.46, head: 'head', size: [0.8, 1.2], young: 0.4, herd: [3, 6], walk: 2.6, run: 11, alt: [4, 24], voice: 'bell', studioPal: 'verdant', biomes: ['verdant', 'archipelago', 'lumen'], lookLimit: [1.0, 0.7],
  build(k, r, P) {
    const hand = r.sign(), wide = r.range(0.66, 0.8), stout = r.range(0.92, 1.1), lobes = r.range(2.2, 3.2), lp = r(), deepL = r.range(0.06, 0.16), roll = r.range(0.94, 1.08), np = 34, big = r.int(3, 5), jit = Array.from({ length: np }, () => r()), row = r.range(5, 8), uneven = r.range(0, 0.35), long = r.range(1.2, 1.7);
    // colour: a warm face and a cool one, each deep along the middle and bright at the edge
    const deep = mix3(P.sea[0], P.rock[0], 0.1), glow = P.glow || mix3(P.sea[1], [0.15, 1, 0.75], 0.6), hot = P.leaf[1], soft = P.leaf[2], pale = mix3(P.sand, [1, 1, 1], 0.4), dusk = mix3(mul(deep, 0.5), [0.09, 0.02, 0.2], 0.5);
    const flame = mix3(hot, [0.62, 0.02, 0.5], 0.62), night = mix3(P.sea[0], [0.03, 0.08, 0.75], 0.6), run = { pulse: PULSE.WAVE, pulseSpeed: 0.45, pulseFreq: 2.2 };
    k.skin(R.BODY, { a: dusk, b: mix3(hot, pale, 0.25), c: mix3(dusk, flame, 0.5), pattern: PATTERN.FADE, scale: 12, sharp: 0.2, rough: 0.36, bump: BUMP.PORES, bumpScale: 40, bumpAmt: 0.12, counter: 0.3, irid: 0.3, glow, glowAmt: 1.5, ...run });
    k.skin(R.FIN, { a: mix3(soft, hot, 0.22), b: mix3(soft, pale, 0.55), c: soft, pattern: PATTERN.VEINS, scale: 8, sharp: 0.4, rough: 0.34, thin: 0, counter: 0, irid: 0.14, glow: flame, glowAmt: 0.55, ...run });
    k.skin(R.BELLY, { a: mix3(P.sea[1], [0.1, 0.75, 0.9], 0.35), b: mix3(P.sea[1], pale, 0.65), c: pale, pattern: PATTERN.VEINS, scale: 8, sharp: 0.4, rough: 0.3, thin: 0, counter: 0, irid: 0.2, glow: night, glowAmt: 0.7, ...run });
    k.skin(R.CREST, { a: mix3(soft, pale, 0.3), b: soft, c: pale, rough: 0.35, thin: 0.6, counter: 0, glow: mix3(soft, [1, 0.6, 0.25], 0.4), glowAmt: 4, pulse: PULSE.BREATHE, pulseSpeed: 0.5, pulseFreq: 1 });
    k.skin(R.GLOW, { a: mix3(soft, glow, 0.4), b: glow, c: glow, rough: 0.25, thin: 0.7, counter: 0, glow, glowAmt: 4.6, ...run });
    k.skin(R.SHELL, { a: mix3(soft, pale, 0.5), b: soft, c: pale, rough: 0.2, thin: 0.9, counter: 0, glow: mix3(soft, [1, 0.55, 0.2], 0.45), glowAmt: 4.5, pulse: PULSE.BREATHE, pulseSpeed: 0.5, pulseFreq: 0.4 });
    k.skin(R.HORN, { a: mix3(mul(flame, 0.12), [0.01, 0.004, 0.02], 0.5), b: mul(flame, 0.4), c: flame, pattern: PATTERN.FADE, scale: 5, sharp: 0, rough: 0.3, counter: 0, glow: flame, glowAmt: 1 });
    k.skin(R.EYE, { a: mul(mix3(soft, [1, 0.62, 0.2], 0.55), 0.62), b: mul(mix3(flame, dusk, 0.55), 0.22), c: [0.012, 0.01, 0.02], glow: mix3(soft, [1, 0.5, 0.15], 0.55), glowAmt: 0.24, pattern: 0 });
    // ---- bones: one hub, a short neck ahead of it, a long tail behind
    const sp = new Array(NS); sp[HUB] = k.bone('body', null, [0, 0, mid(HUB)]); k.bones[0].hand = hand; for (let j = HUB - 1; j >= 0; j--) sp[j] = k.bone('neck' + j, sp[j + 1], [0, 0, Z0 + SEG * (j + 1)]); for (let j = HUB + 1; j < NS; j++) sp[j] = k.bone('sp' + j, sp[j - 1], [0, 0, Z0 + SEG * j]);
    const head = k.bone('head', sp[0], [0, 0, Z0 + 0.02]), wt = z => k.along(sp, (z - Z0) / (SEG * NS)), dir = (z, e) => { const a = hand * wound(z) + (e > 0 ? 0 : PI); return [C(a), S(a)]; };
    const rib = z => stout * curve([[Z0 - 0.1, 0.1], [Z0 + 0.35, 0.09], [Z0 + 1.3, 0.125], [Z0 + 2.4, 0.108], [Z0 + 4, 0.07], [Z0 + 5.4, 0.032], [ZS + 0.25, 0.004]], z);
    const fin = [1, -1].map((e, f) => Array.from({ length: NF }, (_, i) => { const z = fz(i), q = rib(z), d = dir(z, e); return k.bone('fin' + f + i, sp[clamp(Math.floor((z - Z0) / SEG), 0, NS - 1)], [d[0] * q, d[1] * q, z]); }));
    const pen = [1, -1].map((e, f) => { const a = [], L = (ZT - ZE + 0.1) / 4; for (let i = 0; i < 4; i++) { const z = ZE - 0.1 + i * L, d = dir(z, e); a.push(k.bone('pen' + f + i, i ? a[i - 1] : sp[NS - 1], [d[0] * 0.22, d[1] * 0.22, z])); } return a; });
    // ---- the ribbon. Each half runs from the middle to its edge (u) and from the scrolls to the tip of its tail (v)
    const hw = z => { const w = (z - Z0) / (ZE - Z0), q = sat((z - Z0 + 0.03) / 0.75); return wide * mix(0.42, 1, Math.pow(S(q * PI / 2), 0.9)) * mix(1, 0.56, ss(0.12, 1, w)) * (1 - deepL * (0.5 - 0.5 * C(TAU * (lobes * w + lp))) * ss(0.1, 0.3, w)); };
    const cut = f => ZT - (f ? uneven : 0), notch = (z, f) => Math.pow(sat((z - ZS) / (cut(f) - ZS)), 0.8), shear = z => mix(-0.06, 0.2, ss(Z0, Z0 + 0.8, z)) + 0.35 * ss(ZS, ZT, z), ruf = [1, 0.8, 0][k.lod], sz = z => (z - Z0 + 0.4) / (ZT - Z0 + 0.4);
    const pt = (f, u, v, top, x1) => {
      const z = mix(Z0 - 0.03, cut(f), v), d = dir(z, f ? -1 : 1), n = f ? [d[1], -d[0]] : [-d[1], d[0]], h = hw(z), nt = notch(z, f), o = x1 !== undefined ? x1 * h : h * mix(nt, 1, Math.pow(u, 1.5)), x = o / h, b = rib(z), q = sat(o / (b * 2.2 + 1e-5)), m = b * (1 - q * q) * (1 - q * q);
      const wave = ruf * x * x * h * (0.062 * S(z * 10.5 + f * 2.1 + lp * 6) + 0.02 * S(z * 27 + f)) + 0.09 * h * x * x, N = top * (m + 0.003) + wave;
      const fw = ss(0.08, 0.3, o) * (1 - ss(FZ1 - 0.1, FZ1 + 0.35, z)), hb = 1 - ss(0.02, 0.34, z - Z0), sw = ss(ZE - 0.3, ZE + 0.1, z), g = clamp((z - FZ0) / (FZ1 - FZ0) * (NF - 1), 0, NF - 1), i = Math.min(NF - 2, Math.floor(g)), t = g - i, w = []; const put = (b, a) => a > 1e-4 && w.push([b, a]);
      put(head, hb); for (const [a, c] of wt(z)) put(a, c * (1 - hb) * (1 - fw) * (1 - sw)); put(fin[f][i], (1 - hb) * fw * (1 - t)); put(fin[f][i + 1], (1 - hb) * fw * t); if (sw > 0) for (const [a, c] of k.along(pen[f], (z - ZE + 0.1) / (ZT - ZE + 0.1))) put(a, c * sw);
      return { p: [d[0] * o + n[0] * N, d[1] * o + n[1] * N, z + shear(z) * Math.pow(x, 1.4)], w, x, z, n: [n[0] * top, n[1] * top, 0], m };
    };
    const nv = 168; for (let f = 0; f < 2; f++) {
      both(k, 10, nv, (u, v, e) => { const q = pt(f, u, v, e); return { p: q.p, w: q.w, n: mul(q.n, e), s: sz(q.z), u: v, v: q.x, thin: 0.94 * ss(0.12, 0.34, q.x * hw(q.z)), glow: 0.75 * Math.pow(1 - q.x, 1.3) + 0.1 * Math.pow(q.x, 6) }; });
      rod(k, nv, 4, t => { const q = pt(f, 1, t, 0); return { p: q.p, w: q.w, r: mix(0.0052, 0.0034, t), glow: 0.28, s: sz(q.z) }; }, { region: R.GLOW });
      if (k.lod < 2) rod(k, nv * 0.55, 3, t => { const v = mix(0.8, 1, t), q = pt(f, 0, v, 0); return { p: q.p, w: q.w, r: 0.004, glow: 0.28, s: sz(q.z) }; }, { region: R.GLOW });
      // rows of small lights follow the threads of the silk, swelling and fading as they go
      if (k.lod < 2) for (let l = 0; l < 2; l++) for (let i = 0; i < 46; i += k.lod + 1) { const v = mix(0.05, 0.8, (i + 0.5 * l) / 46), x = 0.8 - 0.17 * l, q0 = 0.5 + 0.5 * S(i / 46 * row * TAU + l * 1.2 + f), a = mix(0.003, 0.0135, q0 * q0) * (1 - 0.35 * v); for (const e of [1, -1]) { const q = pt(f, 0, v, e, x), a1 = pt(f, 0, v + 0.004, e, x).p, a2 = pt(f, 0, v, e, x + 0.03).p; let n = norm(cross(sub(a1, q.p), sub(a2, q.p))); if (n[0] * q.n[0] + n[1] * q.n[1] < 0) n = mul(n, -1); pearl(k, q.p, n, [0, 0, 1], a, a * 1.3, a * 0.55, q.w, { region: R.GLOW, s: sz(q.z) - 0.04 }); } }
    }
    // the great light: one channel along the crest of the muscle on either face, with pearls set in it
    for (const e of [1, -1]) {
      const on = v => pt(0, 0, v, e, 0); rod(k, 120, 5, t => { const q = on(mix(0.005, 0.74, t)); return { p: mad(q.p, q.n, -0.002), w: q.w, r: mix(0.011, 0.005, t), s: sz(q.z), glow: 0.65 }; }, { region: R.GLOW });
      for (let i = 0; i < np; i += k.lod > 1 ? 2 : 1) { const t = (i + 0.5 + (jit[i] - 0.5) * 0.3) / np, q = on(mix(0.02, 0.7, t)), a = mix(0.019, 0.009, t) * (i % big === 0 ? 1.6 : 1); pearl(k, mad(q.p, q.n, -0.001), q.n, [0, 0, 1], a, a * 1.6, a * 0.75, q.w, { region: R.GLOW, s: sz(q.z) }); }
    }
    // ---- the head: two cheeks that meet in a seam, each wrapped in the rolled edge of the ribbon
    const HZ = Z0 - 0.02; k.mirror((s, L) => {
      const E = [s * EYE[0], EYE[1], EYE[2]], f = eyeF(s), e1 = norm(sub([s * 0.7, 0, 0.7], mul(f, dot([s * 0.7, 0, 0.7], f)))), e2 = mul(cross(e1, f), s), cheek = k.bone('cheek' + L, head, [s * 0.05, 0, HZ]), curl = k.bone('curl' + L, cheek, E), at = (a, q, d) => [0, 1, 2].map(i => E[i] + e1[i] * C(a) * q + e2[i] * S(a) * q + f[i] * d);
      // flesh: a padded ring behind the eye, a slim throat behind that. The two cheeks are cut flat where they touch, and hollow inside
      const F = new Flesh(), o = { bone: cheek }, solid = [], put = (a, b, ra, rb, m) => { F.cone(a, b, ra, rb, { ...o, k: m }); solid.push([a, b, ra, rb]); };
      put([s * 0.02, 0, Z0 + 0.06], [s * 0.05, 0, Z0 - 0.05], 0.05, 0.085, 0.06); put([s * 0.05, 0, Z0 - 0.05], mad(E, f, -0.1), 0.085, 0.09, 0.06); put([s * 0.05, 0.03, Z0 - 0.2], [s * 0.05, -0.03, Z0 - 0.2], 0.08, 0.08, 0.05); for (let i = 0; i < 8; i++) put(at(i / 8 * TAU, 0.07, -0.098), at((i + 1) / 8 * TAU, 0.07, -0.098), 0.055, 0.055, 0.05);
      F.cutBall([-s * 3, 0, Z0 - 0.17], 2.997, 0.01).cutBall([0, 0, Z0 - 0.15], [0.06, 0.085, 0.1], 0.02);
      const far = p => Math.min(...solid.map(([a, b, ra, rb]) => { const d = sub(b, a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1); return len(sub(p, mad(a, d, t))) - mix(ra, rb, t); }));
      const cw = z => { const a = ss(0.0, -0.1, z - HZ), b = ss(0.02, 0.1, z - Z0); return [[cheek, a], [head, (1 - a) * (1 - b)], [sp[0], (1 - a) * b]].filter(q => q[1] > 1e-3); };
      carve(k, F, 0.014, (p, n) => { const inn = (n[0] * s < -0.25 ? 1 : 0) * ss(0.075, 0.05, Math.abs(p[0])); return { w: cw(p[2]), shade: 1 - 0.85 * inn, o: { s: 0, glow: 0 } }; });
      // the eye looks out from an almond of smooth lids that swell into the pad
      k.eye(E, ER, f, cheek); const dome = q => 0.02 - 12 * (q - 0.07) ** 2, slit = a => { const x = C(a - 0.1), y = S(a - 0.1); return Math.pow(Math.pow(Math.abs(x) / 0.056, 1.7) + Math.pow(Math.abs(y) / (y > 0 ? 0.031 : 0.041), 1.7), -1 / 1.7); };
      face(k, 32, 9, (u, v) => { const a = u * TAU, q0 = slit(a), h = Math.sqrt(ER * ER - q0 * q0), K = [[q0 * 0.94, h - 0.003], [q0, h + 0.004], [q0 + 0.009, h + 0.0035], [mix(q0, 0.09, 0.62), mix(h, 0.02, 0.45)], [0.09, dome(0.09)], [0.114, dome(0.114)], [0.13, -0.05], [0.128, -0.1]], g = v * 7, i = Math.min(6, Math.floor(g)), c = mix3([...K[i], 0], [...K[i + 1], 0], g - i); return { p: at(a, c[0], c[1]), n: f, w: cheek, s: 0.85 * ss(0.2, 0.4, v) * ss(0.8, 0.5, v), ao: mix(0.5, 1, ss(0.1, 0.4, v)) }; }, { region: R.BODY, thin: 0, glow: 0 });
      // the scroll: a strip of silk that rises out of the skin beside the eye and winds outwards, then leaves over the brow as a streamer
      const Q = (t, v, off = 0) => { const a = PI / 2 + TAU * TURNS * (1 - t), q0 = mix(0.086, 0.205 * roll, Math.pow(t, 1.05)) * (1 - 0.13 * t * Math.max(0, -C(a))), q = q0 + v * 0.036 * t + off, D = dome(Math.min(q0, 0.118)), mid = Math.pow(Math.max(0, -C(a)), 1.4), back = mix(mix(D - 0.03, -0.19, ss(0, 1, t)), D - 0.035, mid), front = mix(D - 0.004, mix(0.046, -0.02, t), ss(0, 0.16, t)); return at(a, q, mix(back, front, v)); }, qn = t => { const a = PI / 2 + TAU * TURNS * (1 - t); return [0, 1, 2].map(i => e1[i] * C(a) + e2[i] * S(a)); }, qw = t => { const a = ss(0.1, 1, t); return a > 0 && a < 1 ? [[cheek, 1 - a], [curl, a]] : [[a ? curl : cheek, 1]]; };
      both(k, 62, 5, (t, v, e) => ({ p: Q(t, v, 0.0022 * e), n: qn(t), w: qw(t), s: 0.05 * t, u: t * 0.4, v: 0.25 + 0.7 * v, thin: 0.85, glow: (e > 0 ? 0.5 : 0.75) * Math.pow(1 - v, 1.4) }));
      rod(k, 62, 4, t => ({ p: Q(t, 1), w: qw(t), r: mix(0.0025, 0.0045, ss(0, 0.3, t)), s: 0.05 * t, glow: 0.26 }), { region: R.GLOW });
      const A = Q(1, 0), B = Q(1, 1), M = mix3(A, B, 0.5), W0 = mul(sub(B, A), 0.5), pts = [M, add(M, [s * 0.05, 0.05, 0.3 * long]), add(M, [s * 0.12, 0.07, 0.66 * long]), add(M, [s * 0.16, -0.02, long])], b = k.spine('stream' + L, curl, pts), l = k.smooth(pts, [1, 1, 1, 1], 24).map(q => q.p), hang = (t, v, e) => { const g = Math.min(23, Math.floor(t * 24)), c = mix3(l[g], l[g + 1], t * 24 - g), tw = 0.6 * t + 0.35 * S(t * 7), side = mix3(W0, [s * 0.07 * C(tw), 0.07 * S(tw), 0], ss(0, 0.35, t)), h = (v - 0.5) * 2 * Math.pow(1 - t, 0.55); return { p: [c[0] + side[0] * h, c[1] + side[1] * h + 0.0015 * e + 0.02 * S(t * 11 + s) * t, c[2] + side[2] * h], n: [0, 1, 0], w: t < 0.02 ? curl : k.along(b, t) }; };
      both(k, 26, 3, (t, v, e) => ({ ...hang(t, v, e), s: 0.05 + 0.35 * t, u: t * 0.5, v: Math.abs(v - 0.5) * 2, thin: 0.9, glow: 0.4 * (1 - t) })); for (const v of [0, 1]) rod(k, 26, 3, t => ({ ...hang(t, v, 0), r: mix(0.0055, 0.0025, t), s: 0.05 + 0.35 * t, glow: 0.3 }), { region: R.GLOW });
      k.chain(b, pts[3], { stiff: 0.045, grav: 0.7, wind: 1.1, drag: 0.05 });
      // the seam, and the threads behind it
      const lip = a => { const d = [0, S(a), -C(a)], c = [s * 0.008, 0, Z0 - 0.15]; let x = 0.02, y = 0.3; for (let i = 0; i < 14; i++) { const m = (x + y) / 2; if (far(mad(c, d, m)) < 0) x = m; else y = m; } return mad(c, d, x + 0.002); };
      rod(k, 26, 4, t => { const p = lip(mix(1.7, -1.7, t)); return { p, w: cw(p[2]), r: 0.0085 * S(PI * mix(0.12, 0.88, t)) + 0.001, s: 0.02, glow: 0.9 }; }, { region: R.GLOW });
      if (k.lod < 2) for (let i = 0; i < 11; i += k.lod + 1) { const a = mix(1.2, -1.2, i / 10), p = lip(a); rod(k, 6, 3, t => ({ p: [s * (0.01 + 0.05 * S(t * 2.2)), p[1] * (1 - 0.3 * t), p[2] + 0.012 + 0.11 * t], w: cheek, r: 0.0058 * (1 - 0.7 * t), glow: 0.35 + 0.5 * t }), { region: R.CREST }); }
    });
    k.sheet(8, 14, (u, v) => { const a = -TAU * v, q = Math.pow(u, 0.6); return { p: [C(a) * q * 0.072, S(a) * q * 0.082, Z0 - 0.075 - 0.07 * u * u], w: head, s: 1 - u, glow: 0.5 * (1 - u) * (1 - u), ao: 0.35 }; }, { region: R.HORN, thin: 0.03 }); k.bead([0, 0, Z0 - 0.09], [0.022, 0.026, 0.03], head, { region: R.SHELL, glow: 1, s: 0 });
    pen.forEach((b, f) => { const z = cut(f), d = dir(z, f ? -1 : 1); k.chain(b, [d[0] * 0.3, d[1] * 0.3, z], { stiff: 0.16, grav: 0.35, wind: 0.6, drag: 0.05 }); });
  },
  pose(p, c) {
    const m = c.m, M = c.mem, t = c.t, sp = c.speed / c.scale;
    if (!M.sp) { M.sp = Array.from({ length: NS }, (_, j) => p.id(j === HUB ? 'body' : j < HUB ? 'neck' + j : 'sp' + j)); M.fin = [0, 1].map(f => Array.from({ length: NF }, (_, i) => p.id('fin' + f + i))); M.ph = c.seed * 40; M.fp = c.seed * 70; M.go = 0; M.H = new Float64Array(NS * 3); M.hand = p.b[M.sp[HUB]].hand; M.f = [eyeF(-1), eyeF(1)]; }
    const H = M.H, go = M.go = mix(M.go, sat(sp / 3), 1 - Math.exp(-2 * c.dt)), fast = ss(4, 11, sp), rest = m.rest, calm = 1 - rest, show = m.show * calm;
    M.ph += c.dt * (1.5 + 0.55 * Math.min(sp, 12) + m.fear * 3) * (1 - 0.8 * rest); M.fp += c.dt * (2.6 + sp * 0.45 + show * 1.2) * (1 - 0.6 * rest);
    const ph = M.ph, K = mix(2.0, 1.7, fast), amp = (mix(0.85, 1, go) - 0.45 * fast - 0.35 * m.glide - 0.55 * show) * calm * (1 - 0.35 * m.alert) * (1 - 0.5 * m.fear), kap = clamp(c.turn / Math.max(sp, 2.2), -0.45, 0.45), rise = clamp(c.climb, -1, 1) * 0.5;
    // how far the ribbon is wound, in turns added to the built-in twist
    const wind = M.hand * TAU * (0.35 * fast + 0.55 * m.fear + 0.2 * m.alert - 0.3 * m.glide - 0.3 * m.feed + 0.06 * S(t * 0.4 + c.seed * 9)), breathe = 1 + 0.035 * S(t * 0.9);
    // heading of the ribbon at z, as pitch, yaw and roll: what the mood asks for
    for (let j = 0; j < NS; j++) {
      const z = mid(j), w = (z - Z0) / (SEG * NS), q = z - Z0, a = K * z - ph, back = Math.max(0, q - 1.6), front = Math.max(0, 1.7 - q), W = M.hand * wound(z);
      const coil = SEG * NS / 0.46 / breathe * Math.log(1 + w); // asleep: rolled up like ribbon on a spool, the head in the middle
      H[j * 3] = rise * calm + m.alert * (front * 0.75 - back * 0.1) + m.call * (front * 0.85 - 0.2 + back * 0.1) - m.feed * (0.75 - back * 0.32 + front * 0.35) - rest * (coil + 0.25) + show * 0.12 * S(q * 1.1 - t * 1.4);
      H[j * 3 + 1] = -kap * (z - mid(HUB)) * calm + show * 0.32 * S(q * 1.25 - t * 1.7) * sat(q);
      H[j * 3 + 2] = (0.3 * S(a + 0.6) * (0.4 + w) * amp + kap * 1.1 + c.bank * 0.6) * calm + wind * Math.pow(sat((z - ZW) / (ZE - ZW)), 1.1) * calm * (1 - show) - W * Math.max(rest, show) + show * (1.35 * ss(-0.6, 3.0, q) + 0.12 * S(t * 1.1 - q)) + M.hand * 0.55 * ss(-0.1, 1.1, q) * calm * (1 - show) * (1 - 0.6 * m.feed); // it cruises canted, so its face shows from the side
    }
    // the swimming wave. Silk bends across its face and never along its width, so each bend follows the twist: that is what makes the path a corkscrew
    for (const e of [-1, 1]) { let x = 0, y = 0; for (let j = HUB + e; j >= 0 && j < NS; j += e) { const z = Z0 + SEG * (e > 0 ? j : j + 1), w = (z - Z0) / (SEG * NS), f = M.hand * wound(z) + (H[j * 3 + 2] + H[(j - e) * 3 + 2]) / 2, q = (0.12 + 1.15 * w * (0.6 + 0.4 * w)) * amp * S(K * z - ph) * SEG * e; x -= q * C(f); y -= q * S(f); H[j * 3] += x; H[j * 3 + 1] += y; } }
    const h = HUB * 3; let cx = 0, cy = 0, cz = 0; for (const e of [-1, 1]) { let x = 0, y = 0, z = 0; for (let j = HUB; j >= 0 && j < NS; j += e) { const l = e * SEG * (j === HUB ? 0.5 : 1), q = C(H[j * 3]) * l; x += S(H[j * 3 + 1]) * q; y -= S(H[j * 3]) * l; z += C(H[j * 3 + 1]) * q; cx += x; cy += y; cz += z; } } const N1 = NS + 1;
    p.turn(M.sp[HUB], H[h], H[h + 1], H[h + 2]); p.move(M.sp[HUB], -cx / N1, 0.05 * S(t * 0.9 + c.seed * 6) - cy / N1, 0.3 - mid(HUB) - cz / N1);
    // each bone turns by the change in heading, seen from its already twisted parent, and then takes its share of the twist
    for (const e of [-1, 1]) for (let j = HUB + e; j >= 0 && j < NS; j += e) { const a = j * 3, b = a - e * 3, dx = H[a] - H[b], yaw = H[a + 1] - H[b + 1], dy = yaw * C(H[b]), q = H[b + 2], cq = C(q), sq = S(q); p.turn(M.sp[j], 0, 0, H[a + 2] - q - yaw * S(H[b])); p.turn(M.sp[j], dx * cq + dy * sq, dy * cq - dx * sq, 0); }
    // the head steadies itself against the wave and looks where it wants
    const nod = m.feed * 0.18 * S(t * 2.3); p.gaze([M.sp[1], M.sp[0], p.id('head')], c.look[0] * 0.85 * calm + m.feed * 0.35 * S(t * 1.1), c.look[1] * 0.8 * calm + nod - m.call * 0.1);
    p.turn('head', -H[0] * 0.55 * calm * (1 - m.feed) * (1 - m.call * 0.7), -H[1] * 0.7 * calm, -H[2] * 0.7 * calm);
    if (rest > 0.01) for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) p.turn('pen' + f + i, -rest * (0.42 - 0.12 * f), 0, 0); // the tails wrap round too
    // the cheeks part to call and to feed; the scrolls loosen with curiosity and roll up tight in fear or sleep
    const open = 0.012 + 0.012 * S(t * 1.1) + m.call * (0.58 + 0.06 * S(t * 7)) + m.feed * 0.36 * (0.55 + 0.45 * S(t * 3.4)) + m.fear * 0.05 + 0.12 * show, ear = 0.5 * m.alert + 0.7 * show + 0.55 * m.call - 0.6 * (m.fear + rest) - 0.3 * fast;
    for (let e = 0; e < 2; e++) { const s = e ? 1 : -1, n = e ? 'R' : 'L', f = M.f[e], a = s * (ear * 0.55 + 0.07 * S(t * 1.3 + e * 2.1)); p.turn('cheek' + n, 0, -s * open, 0); p.turn('curl' + n, f[0] * a, f[1] * a, f[2] * a); p.scale('curl' + n, 1 + 0.2 * ear + 0.02 * S(t * 1.7 + e)); }
    // ribbon halves: slow wing beats in front, ripples racing down behind
    const fold = clamp(0.85 * m.fear + 0.3 * fast, 0, 1), full = 1 + 0.28 * show + 0.08 * m.call + 0.06 * m.glide - 0.3 * m.fear - 0.14 * fast - 0.12 * rest, ra = mix(0.32, 0.18, fast) * (1 - 0.45 * show) * (1 - 0.7 * rest) * (1 - 0.5 * m.fear);
    for (let f = 0; f < 2; f++) { const up = f ? -1 : 1; for (let i = 0; i < NF; i++) { const z = fz(i), at = p.b[M.fin[f][i]].at, l = Math.hypot(at[0], at[1]) || 1, dx = at[0] / l, dy = at[1] / l, fr = 1 - ss(0.2, 0.55, i / NF), beat = up * S(z * 1.6 - M.fp * 0.62) * (0.4 * (1 - 0.55 * m.glide)) * fr * calm * (1 - 0.7 * show), rp = ra * S(z * 3.0 - M.fp + f * PI * 0.8) * (1 - fr * 0.65), lift = up * fr * (0.55 - 0.35 * show - 0.4 * m.feed - rest * 0.5), sw = fold * 0.8; p.turn(M.fin[f][i], sw * dy, -sw * dx, beat + rp + lift); p.scale(M.fin[f][i], 1 + (full - 1) * ss(-0.5, 2.5, i) + 0.04 * S(z * 2 - M.fp)); } }
  }
};
