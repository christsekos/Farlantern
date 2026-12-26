// Ribbon eel: a two-coloured ribbon of living silk stretched on a luminous cord.
// Its big idea is the twist. The ribbon lies flat like wings behind the head, then winds round the cord towards the tail, and the
// animal winds and unwinds itself with its mood: a loose spiral when it cruises, a wide flat banner to show off, a tight drill to flee.
// Light starts in a lantern on the brow, spirals down the cord and leaves through two trailing pennants. Some are born left-handed.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, sat, mul, norm, sub, cross } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, TAU = PI * 2;
// Segments of equal length, front to back. Bone j moves segment j; HUB is the root.
const SEG = 0.43, Z0 = -3.35, NS = 14, HUB = 2, ZE = Z0 + SEG * NS, ZT = ZE + 1.35, mid = j => Z0 + SEG * (j + 0.5);
const NF = 11, FZ0 = Z0 + 0.22, FZ1 = Z0 + 5.55, fz = i => mix(FZ0, FZ1, i / (NF - 1));
// Twist built into the shape (radians at z). The pose adds to it or takes it away.
const ZW = Z0 + 0.9, BAKED = 1.0 * TAU, wound = z => BAKED * Math.pow(sat((z - ZW) / (ZE - ZW)), 1.15) + 0.5 * Math.max(0, z - ZE);
// Sepals of the collar: angle round the throat, relative length.
const SEP = [[60, 1], [120, 1], [4, 0.72], [176, 0.72], [-54, 0.84], [234, 0.84]].map(([a, l]) => [a * PI / 180, l]);
const curve = (K, z) => { let i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++; const t = sat((z - K[i][0]) / (K[i + 1][0] - K[i][0])); return mix(K[i][1], K[i + 1][1], t * t * (3 - 2 * t)); };

// A rod through fn(t) -> {p, r, w, ...}, for fin rays and running lights, with free choice of weights.
function rod(k, steps, seg, fn, o) {
  if (k.dry) return; const n = Math.max(2, Math.round(steps * [1, 0.5, 0.28][k.lod])), m = k.lod ? 3 : seg, st = k.x.p.length / 3;
  for (let i = 0; i <= n; i++) { const t = i / n, q = fn(t), T = norm(sub(fn(Math.min(1, t + 0.01)).p, fn(Math.max(0, t - 0.01)).p)), b = norm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), c = cross(b, T); for (let a = 0; a <= m; a++) { const g = a / m * TAU, d = [0, 1, 2].map(e => b[e] * C(g) + c[e] * S(g)); k.vtx([0, 1, 2].map(e => q.p[e] + d[e] * q.r), d, q.w, { s: t, ...o, ...q }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < m; a++) { const q = st + i * (m + 1) + a; k.x.i.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); }
}
// A flush lens of light: bright in the middle, fading into the skin at its rim.
function lens(k, c, n, up, a, b, h, w, o) {
  if (k.dry) return; const m = [8, 5, 4][k.lod], st = k.x.p.length / 3, x = norm(cross(up, n)), y = cross(n, x), at = (u, v, d) => [0, 1, 2].map(e => c[e] + x[e] * u * a + y[e] * v * b + n[e] * d);
  k.vtx(at(0, 0, h), n, w, { ...o, glow: 1 }); for (let i = 0; i < m; i++) { const g = i / m * TAU, u = C(g), v = S(g); k.vtx(at(u * 0.62, v * 0.62, h * 0.7), norm([0, 1, 2].map(e => n[e] + (x[e] * u + y[e] * v) * 0.6)), w, { ...o, glow: 0.85 }); } for (let i = 0; i < m; i++) { const g = i / m * TAU, u = C(g), v = S(g); k.vtx(at(u, v, -h * 0.6), norm([0, 1, 2].map(e => n[e] * 0.5 + x[e] * u + y[e] * v)), w, { ...o, glow: 0.12 }); }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, p = st + 1; k.x.i.push(st, p + i, p + j, p + i, p + m + i, p + m + j, p + i, p + m + j, p + j); }
}

// A second body of flesh with its own surface, so the jaw closes on a clean line instead of melting into the head.
function carve(k, F, h) {
  if (k.dry) return; const g = polygonize(F, h * [1, 2.3, 4.6][k.lod], null), st = k.x.p.length / 3, at = (A, n, i) => Array.from({ length: n }, (_, a) => A[i * n + a]);
  for (let i = 0; i < g.n; i++) { const b = at(g.bi, 4, i), w = at(g.bw, 4, i), q = at(g.at, 5, i); k.vtx(at(g.pos, 3, i), at(g.nor, 3, i), b.map((x, a) => [x, w[a]]).filter(x => x[1] > 0), { ao: g.ao[i], region: q[0], s: q[1], glow: q[2], thin: q[3] }); }
  for (const i of g.idx) k.x.i.push(i + st);
}

export default {
  id: 'skyeel', name: 'Ribbon eel', kind: 'flyer', height: 2, headSize: 0.46, head: 'head', size: [0.8, 1.2], young: 0.4, herd: [3, 6], walk: 2.6, run: 11, alt: [4, 24], voice: 'bell', studioPal: 'verdant', biomes: ['verdant', 'archipelago', 'lumen'], lookLimit: [1.0, 0.7],
  build(k, r, P) {
    k.res = 0.009;
    const hand = r.sign(), wide = r.range(0.46, 0.58), stout = r.range(0.92, 1.1), lobes = r.range(2.4, 3.6), lp = r(), deepL = r.range(0.12, 0.26), leaf = r.range(0.4, 0.56), nl = 30, big = r.int(3, 5), jit = Array.from({ length: nl }, () => r()), stars = Array.from({ length: 84 }, () => [r(), r.range(0.06, 0.95), r()]);
    // colour: the water of its world on the cord and one face of the ribbon, its brightest leaves on the other
    const deep = mix3(P.sea[0], P.rock[0], 0.1), glow = P.glow || mix3(P.sea[1], [0.15, 1, 0.75], 0.6), hot = P.leaf[1], soft = P.leaf[2], pale = mix3(P.sand, [1, 1, 1], 0.4);
    k.skin(R.BODY, { a: mix3(mul(deep, 0.7), P.sea[1], 0.1), b: mix3(deep, glow, 0.35), c: mix3(pale, P.sea[1], 0.3), pattern: PATTERN.SPOTS, scale: 34, sharp: 0.3, dorsal: 0.6, rough: 0.27, bump: BUMP.PORES, bumpScale: 30, bumpAmt: 0.1, counter: 0.6, irid: 0.22, thin: 0.1 });
    k.skin(R.FIN, { a: mix3(mul(hot, 0.75), deep, 0.2), b: mix3(soft, hot, 0.12), c: soft, pattern: PATTERN.FADE, scale: 3, sharp: 0, rough: 0.38, thin: 0.95, counter: 0, irid: 0.16, glow: mix3(hot, [0.4, 0.16, 1], 0.6), glowAmt: 0.9 });
    k.skin(R.BELLY, { a: mix3(mul(P.sea[0], 0.8), hot, 0.08), b: mix3(P.sea[1], pale, 0.3), c: pale, pattern: PATTERN.FADE, scale: 3, sharp: 0, rough: 0.3, thin: 0.95, counter: 0, irid: 0.4, glow, glowAmt: 0.6 });
    k.skin(R.CREST, { a: mix3(soft, hot, 0.35), b: hot, c: pale, rough: 0.4, thin: 0.7, counter: 0, glow: mix3(glow, soft, 0.25), glowAmt: 5, pulse: PULSE.WAVE, pulseSpeed: 0.6, pulseFreq: 2.6 });
    k.skin(R.GLOW, { a: mix3(soft, glow, 0.3), b: glow, c: glow, rough: 0.25, thin: 0.7, counter: 0, glow, glowAmt: 5, pulse: PULSE.WAVE, pulseSpeed: 0.6, pulseFreq: 2.6 });
    k.skin(R.SHELL, { a: mix3(glow, pale, 0.55), b: mix3(mul(deep, 0.8), glow, 0.25), c: pale, pattern: PATTERN.VEINS, scale: 11, sharp: 0.5, rough: 0.12, thin: 0.9, counter: 0, glow, glowAmt: 2.2, pulse: PULSE.BREATHE, pulseSpeed: 0.3, pulseFreq: 0.4 });
    k.skin(R.HORN, { a: mix3(mul(deep, 0.7), P.sea[1], 0.14), b: mul(deep, 0.45), c: mix3(pale, soft, 0.25), pattern: PATTERN.MARBLE, scale: 5, sharp: 0, dorsal: 0.5, rough: 0.2, counter: 0.9, irid: 0.3, thin: 0.1 });
    k.skin(R.EYE, { a: mul(mix3(hot, [1, 0.62, 0.35], 0.5), 0.72), b: mul(mix3(hot, deep, 0.45), 0.3), c: [0.01, 0.014, 0.018], glow: mix3(soft, [1, 0.6, 0.2], 0.4), glowAmt: 0.22, pattern: 0 });
    // bones: one hub, two neck bones ahead of it, a long tail behind
    const sp = new Array(NS); sp[HUB] = k.bone('body', null, [0, 0, mid(HUB)]); k.bones[0].hand = hand; for (let j = HUB - 1; j >= 0; j--) sp[j] = k.bone('neck' + j, sp[j + 1], [0, 0, Z0 + SEG * (j + 1)]); for (let j = HUB + 1; j < NS; j++) sp[j] = k.bone('sp' + j, sp[j - 1], [0, 0, Z0 + SEG * j]);
    const hz = Z0, head = k.bone('head', sp[0], [0, 0, hz]), jaw = k.bone('jaw', head, [0, -0.045, hz - 0.14]);
    const RK = [[0, 0.09], [0.4, 0.082], [1.25, 0.12], [2, 0.114], [3.3, 0.086], [4.5, 0.054], [5.5, 0.03], [SEG * NS, 0.012]].map(([z, q]) => [z + Z0, q * stout]), rad = z => curve(RK, z), wt = z => k.along(sp, (z - Z0) / (SEG * NS)), dir = (z, side) => { const a = hand * wound(z) + (side > 0 ? 0 : PI); return [C(a), S(a)]; };
    const fin = [1, -1].map((e, f) => Array.from({ length: NF }, (_, i) => { const z = fz(i), q = rad(z) * 0.8, d = dir(z, e); return k.bone('fin' + f + i, sp[clamp(Math.floor((z - Z0) / SEG), 0, NS - 1)], [d[0] * q, d[1] * q, z]); }));
    const PL = (ZT - ZE + 0.12) / 3, pen = [1, -1].map((e, f) => { const a = [], d = dir(ZE, e); for (let i = 0; i < 3; i++) a.push(k.bone('pen' + f + i, i ? a[i - 1] : sp[NS - 1], [d[0] * 0.02, d[1] * 0.02, ZE - 0.12 + i * PL])); return a; });
    // cord: a tube with a ridge under each half of the ribbon and chevrons of muscle between
    const F = k.flesh, sz = z => (z - Z0) / (ZT - Z0), shape = (a, z) => { const c2 = C(2 * (a - hand * wound(z))), q = ss(Z0, Z0 + 0.5, z); return rad(z) * (1 + q * (0.24 * Math.max(0, c2) * c2 + 0.045 * S(z * 26 + 3 * c2) * (1 - c2 * c2))); };
    k.sheet(120, 18, (u, v) => { const z = mix(Z0 + 0.03, ZE, u), a = -TAU * v, q = shape(a, z) * (1 - 0.12 * ss(0.03, 0, u)); return { p: [C(a) * q, S(a) * q, z], w: wt(z), s: sz(z) }; }, { region: R.BODY, thin: 0 });
    // head: a blunt, smooth bud that is mostly lantern. Heavy-lidded eyes, a small clean mouth and a calyx of sepals
    const o0 = { s: [0, 0], region: R.HORN }, oh = { bone: head, ...o0 }, J = new Flesh(), oj = { bone: jaw, k: 0.03, ...o0 };
    F.cone([0, 0, Z0 + 0.12], [0, 0, hz - 0.02], rad(Z0 + 0.12) * 0.9, rad(Z0) * 1.08, { bone: head, k: 0.05, region: R.HORN, s: [0.01, 0] });
    F.ball([0, 0.004, hz - 0.14], [0.108, 0.104, 0.18], { ...oh, k: 0.08 }).cone([0, 0.0, hz - 0.2], [0, -0.004, hz - 0.312], 0.09, 0.06, { ...oh, k: 0.1, sq: [1.06, 0.84, 1] });
    J.cone([0, -0.062, hz - 0.1], [0, -0.064, hz - 0.288], 0.074, 0.058, { ...oj, sq: [1.2, 0.66, 1] }); F.cutBall([0, -0.106, hz - 0.33], [0.086, 0.052, 0.118], 0.012, 0.04); carve(k, J, 0.0095);
    k.bead([0, -0.038, hz - 0.262], [0.036, 0.014, 0.055], jaw, { region: R.GLOW, seg: 12, s: 0, glow: 0.5 });
    k.mirror(s => {
      const E = [s * 0.066, 0.012, hz - 0.205], f = norm([s, 0.06, -0.62]), on = (d, up = 0) => [E[0] + f[0] * d, E[1] + f[1] * d + up, E[2] + f[2] * d];
      F.ball([s * 0.056, -0.036, hz - 0.13], [0.056, 0.046, 0.1], { ...oh, k: 0.06 }).ball(on(-0.002, 0.007), 0.074, { ...oh, k: 0.05 }).cone([s * 0.052, 0.05, hz - 0.31], [s * 0.112, 0.058, hz - 0.13], 0.012, 0.02, { ...oh, k: 0.04 });
      F.cutBall(on(0.056, -0.012), [0.0565, 0.051, 0.0565], 0.014); k.eye(E, 0.064, f, head);
    });
    // lantern: a clear, ribbed dome that swells from the brow to the nape, bright in its heart
    k.sheet(20, 20, (u, v) => { const a = -TAU * v, q = Math.pow(S(PI * mix(0.01, 0.99, u)), 0.72), z = mix(0.075, -0.335, u), rib = 1 + 0.035 * Math.abs(S(a * 5.5)); return { p: [C(a) * q * 0.082 * rib, 0.066 - 0.05 * u * u + S(a) * q * 0.118 * rib, hz + z], w: head, s: 0, glow: 0.05 + 0.42 * Math.pow(Math.max(0, S(a)), 1.5) * q }; }, { region: R.SHELL, thin: 0.9 });
    const sepal = (A, D, sd, L, W, e, cup) => {
      D = norm(D); const up = norm(cross(D, norm(sd))), x = cross(up, D), q = (u, v, d = 0) => { const c = (v - 0.5) * 2, wd = W * Math.pow(S(PI * Math.pow(0.05 + 0.945 * u, 0.6)), 0.85), b = L * 0.2 * u * u + cup * c * c * S(PI * u) + (k.lod ? 0 : 0.008 * u * c * c * S(u * 24)) + d; return [0, 1, 2].map(i => A[i] + D[i] * L * u + x[i] * c * wd + up[i] * b); }, w = u => k.along(e, u);
      for (const [reg, d] of [[R.FIN, 0.0025], [R.BELLY, -0.0025]]) k.sheet(16, 8, (u, v) => ({ p: q(u, v, d), w: w(u), s: 0.18 + 0.8 * Math.max(u * 0.85, Math.abs(v - 0.5) * 1.7), region: reg, glow: 0.3 * (1 - u) * (1 - Math.abs(v - 0.5) * 1.6) }));
      rod(k, 12, 4, t => ({ p: q(t * 0.98, 0.5), r: mix(0.006, 0.002, t), w: w(t), s: 0.12 * t, glow: 0.5 }), { region: R.GLOW }); if (k.lod < 2) for (const v of [0, 1]) rod(k, 16, 3, t => ({ p: q(t, v), r: 0.0025, w: w(t), s: 0.12 * t, glow: 0.3 }), { region: R.GLOW });
    };
    // the collar: six sepals set round the throat, like the calyx under a flower
    SEP.forEach(([g, l], i) => {
      const d = [C(g), S(g)], A = [d[0] * 0.082, d[1] * 0.08, hz + 0.0], D = norm([d[0] * 0.55, d[1] * 0.55, 0.9]), L = leaf * l, two = i < 2, e = [k.bone('sep' + i, head, A)]; if (two) e.push(k.bone('tip' + i, e[0], A.map((x, j) => x + D[j] * L * 0.45))); sepal(A, D, [-d[1], d[0], 0], L, 0.078, e, -0.03);
    });
    // ribbon: half-width along z, wing-like at first, then a slow swell and fall, then the pennants
    const fh = z => { const w = (z - Z0) / (ZE - Z0), e = Math.pow(ss(0.02, 0.17, w), 0.9); return w < 1 ? wide * e * mix(1, 0.62, ss(0.2, 1, w)) * (1 - deepL * (0.5 - 0.5 * C(TAU * (lobes * w + lp))) * ss(0.12, 0.3, w)) : wide * 0.62 * (1 - deepL * (0.5 - 0.5 * C(TAU * (lobes * w + lp)))) * Math.pow(1 - sat((z - ZE) / (ZT - ZE)), 0.75) + 0.004; };
    const ruf = [1, 0.7, 0][k.lod], nv = 200, rays = 44;
    const pt = (f, u, v, off = 0) => {
      const z = mix(Z0 + 0.1, ZT - (f ? 0.22 : 0), v), d = dir(z, f ? -1 : 1), n = [-d[1], d[0]], b = z < ZE ? rad(z) : 0.004, h = fh(z), o = b + h * u, pl = ruf * u * u * Math.min(1, h * 3) * (0.034 * S(z * 15 + f * 2.1) + 0.014 * S(z * 37 + f)) - 0.1 * h * u * u * (f ? -1 : 1) * hand * ss(Z0 + 0.5, Z0 + 1.6, z) + off;
      const zz = z + u * u * 0.42 * h, sw = sat((z - (ZE - 0.3)) / 0.35), base = sw > 0 ? k.along(pen[f], sat((z - ZE + 0.12) / (ZT - ZE + 0.12))).map(([a, w]) => [a, w * sw]) : [], sb = sw < 1 ? wt(z).map(([a, w]) => [a, w * (1 - sw)]) : [], fw = sat(u * 1.4) * (1 - ss(FZ1 - 0.4, FZ1 + 0.15, z)); const g = clamp((z - FZ0) / (FZ1 - FZ0) * (NF - 1), 0, NF - 1), i = Math.min(NF - 2, Math.floor(g)), t = g - i;
      return { p: [d[0] * o + n[0] * pl, d[1] * o + n[1] * pl, zz], w: [...base, ...sb].map(([a, w]) => [a, w * (1 - fw)]).concat(fw > 0 ? [[fin[f][i], fw * (1 - t)], [fin[f][i + 1], fw * t]] : []), h };
    };
    for (let f = 0; f < 2; f++) {
      const top = f ? -1 : 1; for (const [reg, d] of [[R.FIN, 0.004 * top], [R.BELLY, -0.004 * top]]) k.sheet(8, nv, (u, v) => ({ ...pt(f, u, v, d), s: 0.06 + u * 0.92, region: reg, glow: 0.3 * (1 - u) * (1 - u) }));
      rod(k, nv, 4, t => { const q = pt(f, 1, t); return { p: q.p, w: q.w, r: mix(0.0055, 0.0035, t), glow: 0.26, s: sz(mix(Z0 + 0.1, ZT, t)) }; }, { region: R.GLOW });
      if (k.lod < 2) for (let i = 1; i < rays; i += k.lod + 1) rod(k, 6, 3, t => { const q = pt(f, t * 0.98, i / rays); return { p: q.p, w: q.w, r: mix(0.0065, 0.0028, t), s: sz(mix(Z0 + 0.1, ZT, i / rays)) - 0.05 * t, glow: 0.12 + 0.3 * Math.pow(t, 3) }; }, { region: R.CREST });
      if (!k.lod) for (let i = 0; i < stars.length; i++) { const [a, b, c] = stars[i], q = pt(f, 0.45 + 0.45 * a, b), e = 0.012, o = pt(f, 0.45 + 0.45 * a + e, b).p, g = pt(f, 0.45 + 0.45 * a, b + e * 0.1).p, n = norm(cross(sub(g, q.p), sub(o, q.p))), z = mix(0.006, 0.015, c * c); const d = i & 1 ? 1 : -1; lens(k, q.p.map((x, j) => x + n[j] * d * 0.005), n.map(x => x * d), [0, 0, 1], z, z, 0.003, q.w, { region: R.GLOW, s: sz(mix(Z0 + 0.1, ZT, b)) - 0.05 }); }
    }
    // running lights: two channels wind down the cord between the halves of the ribbon, with lenses set in them
    for (const e of [1, -1]) {
      const on = (z, l) => { const a = hand * wound(z) + e * PI / 2, q = rad(z) * l; return [C(a) * q, S(a) * q, z]; };
      rod(k, 80, 5, t => { const z = mix(Z0 + 0.1, ZE - 0.06, t); return { p: on(z, 0.96), r: mix(0.01, 0.005, t), w: wt(z), s: sz(z), glow: 0.7 }; }, { region: R.GLOW });
      for (let i = 0; i < nl; i += k.lod > 1 ? 2 : 1) { const t = (i + 0.5 + (jit[i] - 0.5) * 0.35) / nl, z = mix(Z0 + 0.16, ZE - 0.4, t), b = i % big === 0 ? 1.7 : 1, q = mix(0.018, 0.01, t) * b, c = on(z, 0.97); lens(k, c, norm([c[0], c[1], 0]), [0, 0, 1], q, q * 1.5, q * 0.6, wt(z), { region: R.GLOW, s: sz(z) }); }
    }
    pen.forEach((b, f) => { const d = dir(ZE, f ? -1 : 1); k.chain(b, [d[0] * 0.02, d[1] * 0.02, ZT], { stiff: 0.2, grav: 0.4, wind: 0.6, drag: 0.05 }); });
  },
  pose(p, c) {
    const m = c.m, M = c.mem, t = c.t, sp = c.speed / c.scale;
    if (!M.sp) { M.sp = Array.from({ length: NS }, (_, j) => p.id(j === HUB ? 'body' : j < HUB ? 'neck' + j : 'sp' + j)); M.fin = [0, 1].map(f => Array.from({ length: NF }, (_, i) => p.id('fin' + f + i))); M.ph = c.seed * 40; M.fp = c.seed * 70; M.go = 0; M.H = new Float64Array(NS * 3); M.hand = p.b[M.sp[HUB]].hand; }
    const H = M.H, go = M.go = mix(M.go, sat(sp / 3), 1 - Math.exp(-2 * c.dt)), fast = ss(4, 11, sp), rest = m.rest, calm = 1 - rest;
    M.ph += c.dt * (1.5 + 0.6 * Math.min(sp, 12) + m.fear * 3 + m.show * 0.8) * (1 - 0.75 * rest); M.fp += c.dt * (3 + sp * 0.5 + m.show * 2) * (1 - 0.6 * rest);
    const ph = M.ph, K = mix(2.3, 1.8, fast), amp = (mix(0.8, 1, go) - 0.3 * fast - 0.5 * m.glide - 0.3 * m.show) * calm * (1 - 0.35 * m.alert), kap = clamp(c.turn / Math.max(sp, 2.2), -0.45, 0.45), rise = clamp(c.climb, -1, 1) * 0.5;
    // how far the ribbon is wound, in turns added to the built-in twist
    const wind = M.hand * TAU * (0.35 * fast + 0.55 * m.fear + 0.2 * m.alert + 0.25 * rest - 0.68 * m.show - 0.42 * m.glide - 0.25 * m.feed + 0.06 * S(t * 0.4 + c.seed * 9));
    // heading of the cord at z: a corkscrew wave that grows towards the tail, plus what the mood asks for
    for (let j = 0; j < NS; j++) {
      const z = mid(j), w = (z - Z0) / 5.8, A = (0.04 + 0.3 * w * (0.6 + 0.4 * w)) * amp, a = K * z - ph, back = Math.max(0, z - Z0 - 1.6), front = Math.max(0, Z0 + 1.7 - z);
      H[j * 3] = -A * K * 0.7 * C(a + M.hand * 1.5) + rise + m.alert * (front * 0.75 - back * 0.1) + m.call * (front * 0.9 - 0.25 + back * 0.1) - m.feed * (0.75 - back * 0.32 + front * 0.35) + rest * 0.2 - m.show * 0.12;
      H[j * 3 + 1] = A * K * C(a) - kap * (z - mid(HUB)) + rest * (z - Z0 - 2.9) + m.show * 0.5 * S(back * 1.1);
      H[j * 3 + 2] = 0.3 * S(a + 0.6) * (0.4 + w) * amp + kap * 1.1 + c.bank * 0.6 + wind * Math.pow(sat((z - ZW) / (ZE - ZW)), 1.1) + m.show * 0.3 * S(t * 1.5 - z * 1.3);
    }
    const h = HUB * 3; let cx = 0, cy = 0, cz = 0; for (const e of [-1, 1]) { let x = 0, y = 0, z = 0; for (let j = HUB; j >= 0 && j < NS; j += e) { const l = e * SEG * (j === HUB ? 0.5 : 1), q = C(H[j * 3]) * l; x += S(H[j * 3 + 1]) * q; y -= S(H[j * 3]) * l; z += C(H[j * 3 + 1]) * q; cx += x; cy += y; cz += z; } } const N1 = NS + 1;
    p.turn(M.sp[HUB], H[h], H[h + 1], H[h + 2]); p.move(M.sp[HUB], -cx / N1, 0.05 * S(t * 0.9 + c.seed * 6) - cy / N1, 0.3 - mid(HUB) - cz / N1);
    // each bone turns by the change in heading, seen from its already twisted parent, and then takes its share of the twist
    for (const e of [-1, 1]) for (let j = HUB + e; j >= 0 && j < NS; j += e) { const a = j * 3, b = a - e * 3, dx = H[a] - H[b], yaw = H[a + 1] - H[b + 1], dy = yaw * C(H[b]), q = H[b + 2], cq = C(q), sq = S(q); p.turn(M.sp[j], 0, 0, H[a + 2] - q - yaw * S(H[b])); p.turn(M.sp[j], dx * cq + dy * sq, dy * cq - dx * sq, 0); }
    // the head steadies itself against the wave and looks where it wants
    const nod = m.feed * 0.18 * S(t * 2.3); p.gaze([M.sp[1], M.sp[0], p.id('head')], c.look[0] * 0.85 * calm + m.feed * 0.35 * S(t * 1.1), c.look[1] * 0.8 * calm + nod - m.call * 0.1 + rest * 0.1);
    p.turn('head', -H[0] * 0.55 * calm * (1 - m.feed) * (1 - m.call * 0.7), -H[1] * 0.7 * calm, -H[2] * 0.7); p.turn('jaw', 0.05 - (m.call * (0.42 + 0.1 * S(t * 9)) + m.feed * 0.34 * (0.5 + 0.5 * S(t * 5)) + m.fear * 0.16 + 0.015 * (1 + S(t * 1.1))));
    // sepals: up when curious, flat when afraid or asleep
    const ear = 0.5 * m.alert + 0.75 * m.show + 0.4 * m.call - 0.5 * (m.fear + rest + fast * 0.75); for (let e = 0; e < 6; e++) { const g = SEP[e][0], f = 0.06 * S(t * 1.7 + e * 1.9) + 0.03 * S(M.fp * 0.8 + e), o = ear + f; p.turn('sep' + e, -o * S(g), o * C(g), 0); if (e < 2) { const q = ear * 0.3 + f * 1.6 + 0.08 * S(t * 2.3 + e); p.turn('tip' + e, -q * S(g), q * C(g), 0); } }
    // ribbon halves: slow wing beats in front, ripples racing down behind
    const fold = clamp(0.8 * m.fear + 0.35 * fast + 0.5 * rest, 0, 1), ra = mix(0.36, 0.2, fast) * (1 + 0.35 * m.show) * (1 - 0.5 * rest) * (1 - 0.5 * m.fear);
    for (let f = 0; f < 2; f++) { const up = f ? -1 : 1; for (let i = 0; i < NF; i++) { const z = fz(i), at = p.b[M.fin[f][i]].at, l = Math.hypot(at[0], at[1]) || 1, dx = at[0] / l, dy = at[1] / l, fr = 1 - ss(0.15, 0.45, i / NF), beat = up * S(z * 1.6 - M.fp * 0.62) * (0.42 * (1 - 0.6 * m.glide)) * fr, rp = ra * S(z * 3.2 - M.fp + f * PI * 0.8) * (1 - fr * 0.65), lift = up * fr * (0.3 * m.show - 0.35 * m.feed - rest * 0.8 + 0.1), sw = fold * 0.8; p.turn(M.fin[f][i], sw * dy, -sw * dx, beat + rp + lift); } }
  }
};
