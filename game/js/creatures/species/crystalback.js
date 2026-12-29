// Shard bearer: a geode that walks. Its body is one tall stone, split from front to back, and the two halves are hinged low behind the ribs, so
// they stand ajar like the doors of a shrine. The calm head looks out of the opening, and behind and above it burns a garden of two-coloured
// crystals that bursts from the cleft and pours down the back. Asleep or afraid it draws its head in and shuts: a boulder with a seam of light.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh } from '../flesh.js';
import { socket, lidded, rich, online, share, pelt } from './stalker.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, bell = x => Math.exp(-x * x), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const at1 = (L, t) => { const g = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return typeof L[0] === 'number' ? mix(L[i], L[i + 1], g - i) : mix3(L[i], L[i + 1], g - i); };
const wave = (x, y, z) => S(x * 1.7 + 1.3 * S(y * 1.1 + z * 0.7)) * 0.5 + S(y * 2.3 + 1.7 * S(z * 1.3 - x * 0.6)) * 0.3 + S(z * 2.9 + x * 1.9 + 1.2 * S(y * 2.1)) * 0.2; // cheap smooth noise, -1..1
// Wind-scooped stone: shallow hollows with sharp rims between them.
const turnTo = a => a - 2 * PI * Math.round(a / (2 * PI)), crest = a => 1 - Math.abs(S(a)), scoop = (u, v) => { const a = crest(u + 0.6 * S(v * 0.7)), b = crest(v + 0.7 * S(u * 0.8 + 1)), m = Math.max(a, b * 0.92); return m * m; };

// One crystal: a leaning prism with a slanted point. Every face is cut into flat pieces that tilt a little differently, so they flash one after
// another as the eye moves, the way light breaks up inside a real crystal. q: 32 random numbers. o: {w, region, glow: light at the root, cut}
function shard(k, p, dir, L, rad, q, o = {}) {
  if (k.dry) return; const n = o.sides || 6, D = norm(dir), X = norm(cross(D, Math.abs(D[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), Y = cross(D, X), at = (a, r, h) => add(add(mad(p, D, h), mul(X, C(a) * r)), mul(Y, S(a) * r)), cut = o.cut ?? 0.17, gb = o.glow ?? 1; let z = 0; const rnd = () => q[z++ % q.length];
  const A = [], B = []; for (let i = 0; i < n; i++) { const a = (i + 0.34 * (rnd() - 0.5)) / n * 2 * PI + q[0] * 6, r = rad * (0.76 + 0.46 * rnd()); A.push(at(a, r * 0.8, 0)); B.push(at(a, r, L * (0.7 + 0.17 * rnd()))); } const tip = add(mad(p, D, L), add(mul(X, rad * 0.7 * (rnd() - 0.5)), mul(Y, rad * 0.7 * (rnd() - 0.5))));
  const tri = (a, b, c, N, t) => { const u = norm(sub(b, a)), v = cross(N, u), m = norm(add(add(N, mul(u, (rnd() - 0.5) * 2 * t)), mul(v, (rnd() - 0.5) * 2 * t))), f = rnd(), j = 0.1 + 1.2 * f * f, js = (rnd() - 0.5) * 0.55, dk = mix(0.3, 1, rnd()), fl = rnd() > 0.72 ? 0.16 : 0; const st = k.x.p.length / 3; for (const w of [a, b, c]) { const h = clamp(dot(sub(w, p), D) / L, 0, 1); k.vtx(w, m, o.w, { region: o.region ?? R.SHELL, s: clamp(0.04 + 0.92 * h + js * S(h * PI), 0, 1), glow: clamp(gb * (j * 0.34 * Math.pow(1 - h, 2.6) + fl * (0.3 + 0.7 * S(h * PI))), 0, 1), thin: 0.8, ao: dk * mix(0.5, 1, ss(0, 0.35, h)) }); } k.x.i.push(st, st + 1, st + 2); };
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n, a = A[i], b = A[i2], c = B[i2], d = B[i]; let N = norm(cross(sub(b, a), sub(d, a))), T = norm(cross(sub(c, d), sub(tip, d))); if (dot(N, sub(mix3(a, b, 0.5), p)) < 0) { N = mul(N, -1); T = mul(T, -1); }
    if (k.lod || o.plain) { tri(a, b, c, N, cut * 0.5); tri(a, c, d, N, cut * 0.5); tri(d, c, tip, T, 0.1); continue; }
    const P = mix3(mix3(a, d, 0.2 + 0.25 * rnd()), mix3(b, c, 0.2 + 0.25 * rnd()), 0.25 + 0.5 * rnd()), Q = mix3(mix3(a, d, 0.6 + 0.25 * rnd()), mix3(b, c, 0.6 + 0.25 * rnd()), 0.25 + 0.5 * rnd()), M = mix3(mix3(d, c, 0.3 + 0.4 * rnd()), tip, 0.3 + 0.2 * rnd());
    tri(a, b, P, N, cut); tri(b, Q, P, N, cut); tri(b, c, Q, N, cut); tri(c, d, Q, N, cut); tri(d, P, Q, N, cut); tri(d, a, P, N, cut); tri(d, c, M, T, cut * 0.4); tri(c, tip, M, T, cut * 0.4); tri(tip, d, M, T, cut * 0.4);
  }
}

export default {
  id: 'crystalback', name: 'Shard bearer', kind: 'walker', height: 5.0, headSize: 1.0, head: 'head', size: [0.85, 1.2], young: 0.42, herd: [2, 5], walk: 1.0, run: 6.5, voice: 'bell', studioPal: 'glacial', biomes: ['glacial', 'ember', 'dune'],
  gait: { stride: 1.75, duty: 0.72, lift: 0.24, runDuty: 0.46, runSpeed: 5.6, bounce: 0.03 }, lookLimit: [0.8, 0.5], ride: { bone: 'chest', at: [0, 3.5, -0.62] },
  build(k, r, P) {
    const v = { tall: r.range(0.88, 1.16), fan: r.range(0.85, 1.2), hue: r(), band: r.range(6.2, 8.4), dip: r.range(0.1, 0.3), p1: r.range(0, 6.3), p2: r.range(0, 6.3), p3: r.range(0, 6.3) }, rs = Array.from({ length: 124 }, () => Array.from({ length: 32 }, () => r()));
    // ---- colour: layered stone that stands out from its world, dark hide, and crystals with one colour at the root and another at the tip
    const kind = P.kind, warm = kind === 'dune' || (kind !== 'ember' && P.sand[0] > P.sand[2] * 2.2), lava = kind === 'ember';
    const cream = mix3(P.sand, [0.86, 0.68, 0.46], 0.72), layer = mix3(lava ? [0.72, 0.5, 0.36] : warm ? [0.4, 0.25, 0.27] : [0.56, 0.31, 0.15], P.rock[1], 0.15), under = lava ? [0.23, 0.075, 0.07] : warm ? [0.085, 0.022, 0.06] : [0.17, 0.045, 0.03], hide = mix3(lava ? [0.3, 0.2, 0.19] : warm ? [0.11, 0.058, 0.085] : [0.115, 0.058, 0.07], P.rock[0], 0.12), deep = mul(hide, 0.25);
    const pairs = [[[0.3, 0.03, 0.8], [1, 0.44, 0.06]], [[0.85, 0.015, 0.16], [0.09, 0.5, 0.24]], [[0.8, 0.02, 0.26], [0.3, 0.06, 0.85]]], pick = Math.floor(v.hue * 2.999), [root, tip] = pairs[(pick + (lava ? 1 : 0)) % 3], glow = rich(mix3(root, [1, 0.4, 0.45], 0.2), 1.2, 1.4), beat = { glow, pulse: PULSE.BREATHE, pulseSpeed: 0.14, pulseFreq: 0.4 };
    k.skin(R.BODY, { a: hide, b: deep, c: mix3(hide, cream, 0.35), pattern: PATTERN.FADE, scale: 2.4, sharp: 0.2, rough: 0.62, bump: BUMP.WRINKLES, bumpScale: 17, bumpAmt: 0.28, counter: 0.12, glowAmt: 1.6, ...beat });
    k.skin(R.BELLY, { a: hide, b: deep, c: mix3(hide, cream, 0.35), pattern: PATTERN.FADE, scale: 2.4, sharp: 0.2, rough: 0.66, counter: 0.12, glowAmt: 1.6, ...beat }); // the same hide without creases, where the throat folds
    k.skin(R.HORN, { a: layer, b: under, c: under, pattern: PATTERN.FADE, scale: 2.6, sharp: 0.4, rough: 0.86, bump: BUMP.RIDGES, bumpScale: 5, bumpAmt: 0.5, counter: 0.5, glowAmt: 1.2, ...beat }); // layered stone
    k.skin(R.CREST, { a: mul(cream, 0.9), b: mix3(under, mul(root, 0.4), 0.35), c: cream, pattern: PATTERN.BANDS, scale: 2.2, sharp: 0.2, rough: 0.12, counter: 0, glowAmt: 1.5, ...beat }); // polished agate
    k.skin(R.SHELL, { a: mul(root, 0.55), b: mul(tip, 0.6), c: root, pattern: PATTERN.FADE, scale: 2, sharp: 0, rough: 0.11, metal: 0.36, thin: 0.6, irid: 0.05, counter: 0, glow, glowAmt: 1.5, pulse: PULSE.WAVE, pulseSpeed: 0.18, pulseFreq: 0.7 });
    k.skin(R.GLOW, { a: mul(root, 0.2), b: mul(root, 0.05), c: mul(root, 0.6), pattern: PATTERN.MARBLE, scale: 5, sharp: 0.4, rough: 0.32, counter: 0, glow, glowAmt: 1.4, pulse: PULSE.BREATHE, pulseSpeed: 0.2, pulseFreq: 0.5 });
    k.skin(R.EYE, { a: [0.34, 0.14, 0.035], b: [0.08, 0.02, 0.01], c: mul(deep, 0.3), glow: [1, 0.5, 0.16], glowAmt: 0.1, pattern: 0 });

    // ---- bones
    const body = k.bone('body', null, [0, 1.8, 0.15]), chest = k.bone('chest', body, [0, 2.0, -0.55]), hip = k.bone('hip', body, [0, 1.5, 1.0]), n0 = k.bone('neck0', chest, [0, 2.06, -0.72]), n1 = k.bone('neck1', n0, [0, 2.3, -1.12]), J = [0, 2.46, -1.44], head = k.bone('head', n1, J), jaw = k.bone('jaw', head, [0, J[1] - 0.12, J[2] - 0.1]);
    const BACK = 100, LEG = 110, N = 48, sm = k.smooth([J, [0, 2.3, -1.12], [0, 2.06, -0.72], [0, 1.84, -0.3], [0, 1.52, 0.9], [0, 1.5, 1.36]], [0.25, 0.3, 0.4, 0.58, 0.46, 0.2], N), line = sm.map(q => q.p), rad = sm.map(q => q.r), ids = [n1, n0, chest, body, hip], runs = { [BACK]: { ids, line } }, F = new Flesh(), bk = { bone: BACK };
    for (let i = 0; i < N; i += 2) F.cone(line[i], line[i + 2], rad[i], rad[i + 2], { ...bk, k: i ? 0.02 : 0.1, soft: 0.1, sq: [0.92, 1.04, 1] });
    F.ball([0, 1.66, -0.6], [0.58, 0.6, 0.56], { ...bk, k: 0.26, soft: 0.2 }).ball([0, 1.52, 0.25], [0.8, 0.48, 1.05], { ...bk, k: 0.3, soft: 0.2 }).ball([0, 1.46, 0.92], [0.58, 0.42, 0.42], { ...bk, k: 0.3, soft: 0.18 });
    // the neck: two cords of muscle that run up to the skull, and a deep throat
    k.mirror(s => F.cone([s * 0.26, 2.06, -0.6], [s * 0.14, 2.5, -1.24], 0.16, 0.1, { ...bk, k: 0.1, soft: 0.1 })); F.cone([0, 1.72, -1.0], [0, 2.18, -1.3], 0.18, 0.11, { ...bk, k: 0.14, soft: 0.1 });

    // ---- the stone: each half is half of a pebble cut lengthwise. a runs round the cut edge (0 top, PI/2 back, PI below, -PI/2 front), b from the edge out to the side.
    const half = (o, s, a, b, m = 1, lift = 0) => { const c = Math.max(0, C(b)) * (1 + 0.16 * S(b) ** 2), q = Math.pow(Math.max(0, S(b)), 0.86), ca = C(a), sa = S(a), rim = 1 + 0.05 * S(2 * a + v.p1) * o.wob + 0.05 * S(3 * a + v.p2) * o.wob + 0.024 * S(7 * a + v.p3) * o.wob + 0.014 * S(13 * a + v.p1 * 2) * o.wob - (o.notch || 0) * bell(turnTo(a + 1.02) / 0.36), pw = o.pw || 2, L = Math.pow(Math.pow(Math.abs(ca) / (ca > 0 ? o.up : o.down), pw) + Math.pow(Math.abs(sa) / (sa > 0 ? o.back : o.front), pw), -1 / pw), e = L * rim * m * c + lift * c, y = ca * e, z = sa * e, x = o.wide * m * q + lift * q; let f = 1; if (o.cuts) { for (const [n, d] of o.cuts) { const u = (n[0] * x + n[1] * y + n[2] * z) / (d * m); if (u > 0.5) f += Math.pow(u, 22); } f = Math.pow(f, -1 / 22); } return [s * (o.gap + x * f), o.c[1] + y * f - o.dip * z * f, o.c[2] + z * f + o.lean * y * f]; };
    const BIG = { c: [0, 2.2, 0.0], up: 1.75, down: 1.12, front: 1.22, back: 1.86, wide: 1.2, gap: 0.02, dip: 0.24, lean: -0.24, wob: 0.8, big: 1, pw: 1.82 };
    BIG.cuts = Array.from({ length: 13 }, (_, i) => { const q = rs[108 + i % 12], a = i * 2.39996 + q[20] * 0.7, h = 0.12 + 0.86 * ((i + 0.5) / 13), w = Math.sqrt(1 - h * h), n = [h, C(a) * w, S(a) * w]; return [n, Math.hypot(BIG.wide * n[0], (n[1] > 0 ? 1.7 : 1.12) * n[1], (n[2] > 0 ? 1.86 : 1.22) * n[2]) * mix(0.83, 0.93, q[21])]; });
    const lay = p => { const h = p[1] + v.dip * p[2] + 0.1 * S(p[2] * 1.7 + v.p1) + 0.03 * S(p[2] * 4.3 + p[0] * 2 + v.p2); return clamp(0.4 + 0.24 * S(h * 6.1 + v.p1) + (k.lod > 1 ? 0.1 : 0.24) * S(h * 12.5 + 1.4 * S(h * 3.1) + v.p2) + (k.lod > 1 ? 0 : 0.1) * S(h * 21 + v.p3), 0, 1); }; // beds of stone, thick and thin
    const stone = (o, s, w, n, th, seam) => {
      const rough = (a, b) => { const p = half(o, 1, a, b), e = ss(0, 0.2, b) * o.big; return e * (0.075 * (scoop(p[2] * 2.9 + s + 0.4 * p[0], p[1] * 3.4 + s * 2 - 0.5 * p[0]) - 0.45) + 0.05 * wave(p[2] * 2.4 + s, p[1] * 2.6, 2)); };
      k.sheet(n[0], n[1], (u, x) => { const a = u * 2 * PI, b = Math.pow(x, 1.12) * PI * 0.4995, p = half(o, s, a, b, 1, rough(a, b)); return { p, w, s: seam(p), glow: 0, ao: mix(0.8, 1, ss(0, 0.1, b)) }; }, { region: R.HORN, thin: 0 });
      k.sheet(n[0], n[2], (u, x) => { const a = u * 2 * PI, p = half(o, s, a, 0, mix(1.0, 1 - th * (1 + 0.16 * S(a * 5 + v.p2)), x)); return { p: add(p, [s * o.big * (0.045 * x + 0.012 * S(a * 4 + x * 3) - 0.02 * S(PI * x)), 0, 0]), w, s: 0.05 + 0.93 * x + 0.014 * S(a * 6 + v.p3), glow: 0.3 * ss(0.55, 1, x) }; }, { region: R.CREST, thin: 0 });
      k.sheet(Math.round(n[0] * 0.6), n[1] >> 1, (u, x) => { const a = u * 2 * PI, b = x * PI * 0.4995, p = half(o, s, a, b, 1 - th * 0.98, 0.02 * o.big * S(a * 9 + b * 7) * S(b * 2)); return { p: add(p, [s * 0.045 * o.big, 0, 0]), w, s: 0.5, glow: 0.03 + 0.1 * x, ao: mix(0.95, 0.6, x) }; }, { region: R.GLOW, thin: 0 });
    };
    const spray = (q, p, inward, L, w, gl = 0.9) => shard(k, mad(p, inward, -0.04), add(inward, [(q[28] - 0.5) * 0.3, (q[27] - 0.5) * 0.8, (q[24] - 0.5) * 0.8]), L, 0.03 + 0.2 * L, q, { w, glow: gl, plain: L < 0.24 });
    const HX = 0.76, HY = 1.36; // the hinge of the flanks
    k.mirror((s, n) => {
      const b = k.bone('flank' + n, body, [s * HX, HY, 1.15]); stone(BIG, s, b, k.lod > 1 ? [84, 32, 4] : [102, 32, 6], 0.16, lay);
      const NC = k.lod > 1 ? 9 : k.lod ? 26 : 52; for (let i = 0; i < NC; i++) { const q = rs[((s > 0 ? 0 : 44) + i) % 100], a = -2.0 + 2.75 * ((i * 0.618034) % 1), b1 = 0.04 + 0.95 * Math.pow((i + 0.5) / NC, 0.9), p = half(BIG, s, a, b1, 0.83), T = norm(sub([-s * 0.15, 2.4, 0.1], p)); spray(q, p, norm(add(T, [-s * 0.5, 0.25, 0])), (0.15 + 0.3 * q[26] * q[26]) * (k.lod > 1 ? 1.6 : 1), b); }
    });
    // the lip of hide that holds the lower edge of the stone
    k.mirror(s => { const lip = t => { const a = PI + (t - 0.5) * 2.5; let lo = 0, hi = PI / 2; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (half(BIG, 1, a, m)[1] < 1.4) lo = m; else hi = m; } const p = half(BIG, s, a, lo, 0.97); return p; }; for (let i = 0; i < 12; i++) F.cone(lip(i / 12), lip((i + 1) / 12), 0.1, 0.1, { ...bk, k: 0.1, soft: 0.1 }); });

    // ---- legs: pillars with a real elbow and knee, that spread into broad soft feet
    const legs = []; k.mirror((s, n) => {
      const R0 = n === 'R', L = [['F', chest, 0.4, R0 ? 0.5 : 0, R0 ? 0.12 : 0, [[0.46, 1.94, -0.66], [0.8, 1.26, -0.4], [0.74, 0.44, -0.86], [0.74, 0, -0.98]], [0.33, 0.245, 0.165, 0.215]], ['B', hip, -1, R0 ? 0.25 : 0.75, R0 ? 0.67 : 0.55, [[0.44, 1.46, 1.04], [0.72, 0.98, 0.62], [0.64, 0.4, 1.1], [0.64, 0, 1.0]], [0.37, 0.225, 0.145, 0.19]]];
      for (const [q, par, pole, ph, rp, pt, ra] of L) {
        const [A, B, D, E] = pt.map(p => [p[0] * s, p[1], p[2]]), u = k.bone('up' + q + n, par, A), l = k.bone('lo' + q + n, u, B), f = k.bone('ft' + q + n, l, D), id = LEG + legs.length, g = { bone: id, soft: 0.08 }, fr = q === 'F' ? 1 : -1, J4 = [A, B, D, E], li = Array.from({ length: 13 }, (_, i) => (i === 12 ? E : mix3(J4[i >> 2], J4[(i >> 2) + 1], (i & 3) / 4)));
        runs[id] = { ids: [u, l, f], line: J4, joint: 0.18 }; if (q === 'F') F.ball([s * 0.42, 1.74, -0.7], [0.27, 0.5, 0.36], { ...bk, k: 0.24, soft: 0.16, tilt: 0.25 }); else F.ball([s * 0.46, 1.36, 0.92], [0.28, 0.42, 0.36], { ...bk, k: 0.24, soft: 0.14, tilt: -0.4 });
        F.cone(A, B, ra[0], ra[1] * 0.9, { ...g, k: 0.16 }).ball(add(B, [s * 0.02, 0.03, 0.07 * fr]), [ra[1] * 0.74, ra[1] * 0.9, ra[1] * 0.8], { ...g, k: 0.07 }).ball(add(mix3(B, D, 0.32), [s * 0.035, 0, 0.03 * -fr]), [ra[1] * 0.86, 0.3, ra[1] * 0.92], { ...g, k: 0.08, tilt: fr > 0 ? 0.45 : -0.6 }).cone(mix3(B, D, 0.1), D, ra[1] * 0.84, ra[2] * 0.96, { ...g, k: 0.06 }).ball(add(D, [0, 0.0, 0.02]), [ra[2] * 1.06, ra[2] * 1.1, ra[2] * 1.12], { ...g, k: 0.06 }).cone(D, [E[0], 0.12, E[2] + 0.02], ra[2] * 0.98, ra[3], { ...g, k: 0.08 });
        for (const x of [-1, 0, 1]) { const a = x * 0.72, rr = ra[3] * 1.02, t = [E[0] + S(a) * rr, 0.075, E[2] - C(a) * rr * 1.2]; F.cone([E[0] + S(a) * rr * 0.4, 0.2, E[2] - C(a) * rr * 0.45], t, 0.13, 0.105, { ...g, k: 0.05 }); } // three broad toes, one with the foot
        k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole: [s * 0.45, 0, pole], phase: ph, runPhase: rp, heel: 0.35 }); legs.push({ id, s, q, li, E, w: rs[100 + legs.length] });
      }
    });
    F.cutBall([0, -39.985, 0], 40, 0.02); // flat soles

    // ---- hide: dark along the back and at the feet, softer below; the light of the garden falls on the nape
    const up = p => { const [t] = online(line, p), c = at1(line, t); return Math.atan2(Math.abs(p[0]), p[1] - c[1] + (t < 0.4 ? 0.7 * (p[2] - c[2]) : 0)); }; // 0 along the back, PI under the belly
    const relief = (x, y, z) => { if (y < 1.1) { let m = 0; for (const l of legs) { if (x * l.s < 0.25 || Math.abs(z - l.E[2]) > 0.55) continue; const [t, d] = online(l.li, [x, y, z]); if (d > 0.4) continue; m = 0.013 * S(t * 88) * bell((t - 0.37) / 0.05) + 0.012 * S(t * 110) * bell((t - 0.7) / 0.05); } return m; } return 0.012 * wave(x * 3, y * 3, z * 3); };
    const paint = (p, n, M) => { let s = ss(1.7, 0.4, up(p) + 0.35 * wave(p[0] * 2.4 + v.p1, p[1] * 2.6, p[2] * 2.4 + v.p2)) * 0.9, gl = 0.035 * ss(-1.5, -0.8, p[2]) * ss(0.35, -0.2, p[2]) * ss(1.9, 2.3, p[1]) * ss(-0.1, 0.6, n[2] + n[1] * 0.5); for (const l of legs) { const w = M.get(l.id); if (!w) continue; const [t] = online(l.li, p); s = mix(s, Math.max(s * (1 - ss(0.1, 0.4, t)), ss(0.35, 0.95, t + 0.08 * wave(p[0] * 7, p[1] * 5, p[2] * 7))), ss(0.2, 0.8, w)); } return { region: p[2] < -0.35 && p[1] > 1.15 ? R.BELLY : R.BODY, s, glow: gl }; };
    const jd = norm(sub(line[4], J)), past = p => (p[1] - J[1]) * jd[1] + (p[2] - J[2]) * jd[2], LAP = 0.14, front = p => p[2] < -0.95 && p[1] > 1.9;
    pelt(k, F, 0.063, { runs, steps: [1, 2, 4], relief, paint, keep: p => !front(p) || past(p) > LAP });
    // the floor of the cleft, crusted with dark crystal
    k.sheet(30, 14, (u, w) => { const z = mix(-0.6, 1.3, u), x = (w - 0.5) * 2, q = (z - 0.35) / 1.1, y = 2.36 - 0.27 * z - 0.4 * Math.pow(Math.abs(x), 2.4) - 0.5 * Math.pow(Math.abs(q), 6); return { p: [x * 0.74 * Math.sqrt(Math.max(0.1, 1 - q * q * 0.75)), y + 0.05 * wave(x * 7, z * 6, 1), z], w: [[z < 0 ? chest : hip, ss(0.2, 0.9, Math.abs(z - 0.15))], [body, 1 - ss(0.2, 0.9, Math.abs(z - 0.15)) + 0.001]], s: 0.5, glow: 0.1 * bell(x / 0.8), ao: 0.7 }; }, { region: R.GLOW, thin: 0 });

    // ---- head: a long calm face under two brows of the same split stone, with the same garden between them, very small
    const H = new Flesh(), at = (x, y, z) => [x, J[1] + y, J[2] + z], ER = 0.128, eye = s => [s * 0.238, -0.055, -0.38], look = s => [s * 0.74, -0.08, -0.66], lids = { top: 0.28, low: 0.4, slant: -0.1, wide: 1.15, s: 0.7, lid: R.BODY, region: R.BODY, swell: 1.08 }, g = { bone: head, soft: 0.05 };
    for (let i = 0; i < 10; i += 2) H.cone(line[i], line[i + 2], rad[i], rad[i + 2], { ...bk, k: 0.05, soft: 0.1, sq: [0.92, 1.04, 1] });
    H.ball(at(0, 0.0, -0.15), [0.3, 0.27, 0.33], { ...g, k: 0.1 }).cone(at(0, -0.05, -0.3), at(0, -0.18, -0.78), 0.225, 0.1, { ...g, k: 0.12, sq: [1.15, 0.9, 1] });
    k.mirror(s => { H.ball(at(s * 0.18, -0.11, -0.16), [0.12, 0.17, 0.22], { ...g, k: 0.08 }); socket(H, at(...eye(s)), ER, look(s), head, lids); if (k.lod < 2) H.cutCone(at(s * 0.05, -0.17, -0.89), at(s * 0.09, -0.14, -0.83), 0.018, 0.011, 0.025); });
    if (k.lod < 2) H.cutBall(at(0, -0.29, -0.54), [0.13, 0.065, 0.25], 0.02);
    const Q = new Flesh(); Q.cone(at(0, -0.2, -0.12), at(0, -0.275, -0.7), 0.155, 0.06, { bone: jaw, k: 0.05, sq: [1.15, 1, 1] }); if (k.lod < 2) Q.cutBall(at(0, -0.2, -0.52), [0.08, 0.045, 0.18], 0.015);
    const face = (p, n, M) => { const y = p[1] - J[1], z = p[2] - J[2], e = Math.hypot((z + 0.36) / 1.2, y); return { region: R.BODY, s: clamp(Math.max(0.95 * bell(Math.max(0, e - 0.1) / 0.05) * ss(0.1, 0.18, Math.abs(p[0])), 0.8 * ss(-0.6, -0.8, z), 0.55 * ss(0.05, 0.2, y)), 0, 1), glow: 0 }; };
    pelt(k, H, 0.027, { runs, steps: [1, 2, 3.6], keep: p => past(p) < LAP + 0.012, paint: (p, n, M) => { const a = face(p, n, M), f = ss(0.02, 0.16, past(p)); if (f <= 0) return a; const b = paint(p, n, M); return { region: b.region, s: mix(a.s, b.s, f), glow: b.glow * f }; } });
    pelt(k, Q, 0.03, { steps: [1, 1.9, 3.2], paint: face }); k.mirror(s => lidded(k, at(...eye(s)), ER, look(s), head, lids));
    const BROW = { c: at(0, 0.14, -0.16), up: 0.26, down: 0.2, front: 0.76, back: 0.54, wide: 0.32, gap: 0.035, pw: 1.8, dip: -0.35, lean: 0, wob: 0.5, big: 0.2 };
    k.mirror((s, n) => stone(BROW, s, k.bone('brow' + n, head, at(s * 0.2, 0.08, -0.2)), k.lod > 1 ? [36, 14, 3] : [40, 13, 4], k.lod > 1 ? 0.42 : 0.24, p => lay([p[0] * 3, p[1] * 2.2, p[2] * 2])));
    const NH = k.lod > 1 ? 5 : 11; for (let i = 0; i < NH; i++) { const q = rs[88 + i], f = i / (NH - 1), z = mix(-0.6, 0.28, f), L = 0.1 + 0.42 * Math.pow(f, 1.3) * (0.7 + 0.5 * q[25]) * v.tall; shard(k, at((q[26] - 0.5) * 0.05, 0.2 + 0.3 * (z + 0.16), z), [(q[27] - 0.5) * 0.35, 1, 0.3 + 0.4 * f], L, 0.022 + 0.1 * L, q, { w: head, plain: true, glow: 0.8 }); }

    // ---- the garden: rows of crystals along the cleft, tallest in the middle. The outer ones lean with the flanks.
    const beds = [-0.05, 0.3, 0.7, 1.1].map((z, i) => k.bone('bed' + i, i < 1 ? chest : i > 2 ? hip : body, [0, 2.36 - 0.27 * z, z]));
    const NM = k.lod > 1 ? 11 : k.lod ? 24 : 40; for (let i = 0; i < NM; i++) {
      const q = rs[(i * 7 + 11) % 100], big = i < 11, f = big ? (i + 0.5 * q[24]) / 11 : ((i - 11) * 0.618034) % 1, sd = i % 2 ? 1 : -1, z = big ? mix(0.0, 1.05, f) : mix(-0.12, 1.4, f), x = sd * (big ? 0.04 + 0.16 * q[25] : 0.1 + 0.42 * q[25]) * (1 - 0.8 * ss(0.5, 1.35, z)), env = bell((f - 0.18) / 0.5), L = (big ? 0.7 + 1.9 * env * (0.72 + 0.4 * q[26]) : (0.25 + 0.8 * q[26] * bell((f - 0.45) / 0.35)) * (1.15 - Math.abs(x))) * v.tall, y = 2.36 - 0.27 * z - 0.4 * Math.pow(Math.abs(x) / 0.78, 2.4);
      shard(k, [x, y - 0.12, z], [(big ? sd * (0.1 + 0.5 * q[29] * q[29]) : x * 1.5) * v.fan, 1, big ? mix(-0.2, 1.0, f) + (q[28] - 0.5) * 0.14 : 0.1 + 0.5 * (z - 0.1) + (q[28] - 0.5) * 0.3], L, 0.045 + 0.085 * L, q, { w: beds[z < 0.12 ? 0 : z < 0.5 ? 1 : z < 0.9 ? 2 : 3] });
    }
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, w2 = 2 * PI, ph = c.phase, run = g.run, go = Math.min(1, c.speed), walk = go * (1 - run), rest = m.rest, awake = 1 - rest, calm = 1 - 0.7 * m.alert, side = c.seed > 0.5 ? 1 : -1, br = S(c.clock('a', 0.9 - 0.3 * rest) + c.seed * 9), ride = 1 - 0.5 * m.ridden;
    // weight: it falls onto each foot in turn and rolls over it; at speed the whole mass gallops
    const roll = walk * 0.038 * S(w2 * ph) * ride, beat = walk * 0.035 * S(w2 * ph * 2 + 0.7), gal = run * S(w2 * ph + 0.4) * ride, idle = 0.02 * S(t * 0.33 + c.seed * 20) * (1 - go) * awake;
    p.move('body', roll * 1.6 + idle * 2, 0.014 * br * calm + beat - rest * 1.0 - m.feed * 0.26 - m.fear * 0.2 - run * 0.1 + m.show * 0.05 + m.alert * 0.06 + gal * 0.07, -m.alert * 0.05 - run * 0.1);
    p.turn('body', 0.006 * br - m.feed * 0.13 + m.show * (0.07 + 0.015 * S(t * 1.6)) + m.call * 0.05 + m.alert * 0.035 - run * 0.035 - gal * 0.075, 0.03 * walk * S(w2 * ph + 1.2), roll + idle);
    p.turn('chest', gal * 0.05 + 0.008 * br, -0.03 * walk * S(w2 * ph + 1.2), -roll * 0.4); p.turn('hip', gal * 0.11 - m.show * 0.03, -0.04 * walk * S(w2 * ph + 1.2), -roll * 1.1);
    for (const l of g.legs) { l.pole0 ??= l.pole; if (rest < 0.001) { l.pole = l.pole0; continue; } const s = Math.sign(l.tip[0]), e = ss(0, 0.8, rest), fr = l.tip[2] < 0; l.pole = [mix(l.pole0[0], s * (fr ? 0.12 : 0.3), e), 0, mix(l.pole0[2], fr ? 1 : -1, e)]; if (rest < 0.01 || c.speed > 0.05) continue; l.w = c.ground(c.world([l.tip[0] * (1 - (fr ? 0.08 : 0) * e), 0, l.tip[2] - (fr ? 0.2 : 0.08) * e])); l.sw = 0; l.now = l.w; l.pitch = 0; }
    // neck and head: raised and level, nodding after each step; in fear the head is tucked down against the chest
    const y = c.look[0] * awake, x = c.look[1] * awake, nod = walk * 0.05 * S(w2 * ph * 2 - 0.6) - gal * 0.09, graze = m.feed * S(t * 1.25), gz = m.feed * (0.5 + 0.5 * S(t * 2.5)), low = m.feed * 1.25 + m.fear * 0.2 + rest * 0.3 + run * 0.12;
    const hid = Math.max(m.fear, rest); p.move('neck0', 0, -0.06 * rest, 0.2 * hid); p.move('neck1', 0, -0.12 * rest, 0.42 * hid);
    p.turn('neck0', -low * 0.95 + x * 0.25 + nod + m.call * 0.16 + m.alert * 0.2 - m.ridden * 0.1 + 0.012 * br, y * 0.28 + graze * 0.12 + side * rest * 0.06, 0); p.turn('neck1', -low * 0.62 + x * 0.25 + m.call * 0.16 + m.alert * 0.06 + m.show * 0.08, y * 0.34 + graze * 0.12 + side * rest * 0.08, 0);
    p.turn('head', low * 1.2 - m.feed * 0.25 - m.fear * 0.3 + x * 0.5 - nod * 0.9 + m.call * 0.34 - m.alert * 0.12 - m.show * 0.12, y * 0.38 + side * rest * 0.06, 0.06 * S(t * 0.41 + c.seed * 7) * calm * awake + graze * 0.05); p.turn('jaw', -m.call * (0.36 + 0.05 * S(t * 27)) - gz * 0.16 - run * 0.05 * (1 + S(w2 * ph)) - m.show * 0.1, 0, graze * 0.03);
    // the stone: ajar at ease and breathing, shut in sleep and fear, thrown open in display
    const shut = Math.max(rest * 0.9, m.fear * 0.96), open = (0.23 + 0.014 * br + walk * 0.02 * S(w2 * ph * 2 - 0.8) + m.alert * 0.09 + m.call * (0.13 + 0.02 * S(t * 9)) + m.show * (0.36 + 0.04 * S(t * 1.6)) - m.feed * 0.05 - run * (0.1 + 0.05 * S(w2 * ph + 0.5))) * (1 - shut);
    const yaw = open * 0.62 + 0.05 * m.ridden * (1 - shut); p.turn('flankL', 0, yaw, open * 0.85 + 0.004 * m.call * S(t * 41)); p.turn('flankR', 0, -yaw, -open * 0.85 + 0.004 * m.call * S(t * 43)); const bo = 0.16 + 0.5 * open - 0.14 * shut + 0.08 * m.alert; p.turn('browL', 0, 0, bo); p.turn('browR', 0, 0, -bo);
    // the garden: it draws in as the stone closes, rises bed after bed when the animal listens, and rings when it calls
    for (let i = 0; i < 4; i++) { const sweep = m.alert * (0.5 + 0.5 * S(t * 3.2 - i * 0.9)), ring = m.call * 0.014 * S(t * 41 + i * 2); p.scale('bed' + i, 1 - 0.68 * shut + 0.06 * m.alert + 0.08 * sweep + 0.12 * m.show); p.move('bed' + i, 0, -0.16 * shut, 0); p.turn('bed' + i, 0.13 * m.ridden + ring - run * 0.09 * (1 - shut) - m.show * 0.1 * (i - 1.5) + 0.01 * S(t * 0.9 - i * 0.7), 0, ring + walk * 0.018 * S(w2 * ph - 0.8 - i * 0.4)); }
  }
};
