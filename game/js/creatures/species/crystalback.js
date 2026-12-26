// Shard bearer: a comet that learned to walk. The front is dark, wind-scooped hide; behind the shoulders it is broken off on a slant like a geode, ringed with agate, and crystals stream backwards out of the break.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh } from '../flesh.js';
import { skinOf, band, fine, socket, lidded, rich } from './stalker.js';
const S = Math.sin, C = Math.cos, PI = Math.PI;

// One crystal: a leaning six-sided prism with a slanted point. Every face is cut into flat pieces that tilt a little
// differently, so they flash one after another as the eye moves, the way light breaks up inside a real crystal.
// q: random numbers for this crystal (32 are used). o: {w, region, glow, cut: tilt of the pieces, base: glow at the root}
function shard(k, p, dir, L, rad, q, o = {}) {
  if (k.dry) return; const n = o.sides || 6, D = norm(dir), X = norm(cross(D, Math.abs(D[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])), Y = cross(D, X), at = (a, r, h) => add(add(mad(p, D, h), mul(X, C(a) * r)), mul(Y, S(a) * r)), cut = o.cut ?? 0.42, gb = o.glow ?? 1; let z = 0; const rnd = () => q[z++ % q.length];
  const A = [], B = []; for (let i = 0; i < n; i++) { const a = (i + 0.3 * (rnd() - 0.5)) / n * 2 * PI + q[0] * 6, r = rad * (0.78 + 0.42 * rnd()); A.push(at(a, r, 0)); B.push(at(a, r * (o.taper ?? 0.8), L * (o.flat ? 0.88 + 0.08 * rnd() : 0.62 + 0.2 * rnd()))); } const tip = add(mad(p, D, L), add(mul(X, rad * 0.5 * (rnd() - 0.5)), mul(Y, rad * 0.5 * (rnd() - 0.5))));
  const hgt = v => { const d = sub(v, p); return clamp((d[0] * D[0] + d[1] * D[1] + d[2] * D[2]) / L, 0, 1); }, tri = (a, b, c, N, t) => { const u = norm(sub(b, a)), v = cross(N, u), m = norm(add(add(N, mul(u, (rnd() - 0.5) * 2 * t)), mul(v, (rnd() - 0.5) * 2 * t))), f = rnd(), j = 0.06 + 1.3 * f * f, js = (rnd() - 0.5) * 0.55; const st = k.x.p.length / 3; for (const w of [a, b, c]) { const h = hgt(w); k.vtx(w, m, o.w, { region: o.region ?? R.SHELL, s: clamp(h + js, 0, 1), glow: clamp(gb * j * (0.05 + 0.95 * Math.pow(1 - h, 1.7)), 0, 1), thin: 0.8, ao: mix(0.35, 1, ss(0, 0.3, h)) }); } k.x.i.push(st, st + 1, st + 2); };
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n, a = A[i], b = A[i2], c = B[i2], d = B[i]; let N = norm(cross(sub(b, a), sub(d, a))), T = norm(cross(sub(c, d), sub(tip, d))); const mid = sub(mix3(a, b, 0.5), p); if (N[0] * mid[0] + N[1] * mid[1] + N[2] * mid[2] < 0) { N = mul(N, -1); T = mul(T, -1); }
    if (k.lod) { tri(a, b, c, N, cut * 0.5); tri(a, c, d, N, cut * 0.5); tri(d, c, tip, T, 0.1); continue; }
    const P = mix3(mix3(a, d, 0.2 + 0.25 * rnd()), mix3(b, c, 0.2 + 0.25 * rnd()), 0.25 + 0.5 * rnd()), Q = mix3(mix3(a, d, 0.6 + 0.25 * rnd()), mix3(b, c, 0.6 + 0.25 * rnd()), 0.25 + 0.5 * rnd()), M = mix3(mix3(d, c, 0.3 + 0.4 * rnd()), tip, 0.3 + 0.2 * rnd());
    tri(a, b, P, N, cut); tri(b, Q, P, N, cut); tri(b, c, Q, N, cut); tri(c, d, Q, N, cut); tri(d, P, Q, N, cut); tri(d, a, P, N, cut); tri(d, c, M, T, cut * 0.4); tri(c, tip, M, T, cut * 0.4); tri(tip, d, M, T, cut * 0.4);
  }
}

// Shallow scoops in the hide, longer along the wind, like the surface of a meteorite.
const crest = a => 1 - Math.abs(S(a)), scoop = (x, y, z) => { const f = Math.atan2(x, y - 1.75), a = crest(f * 7 + 0.5 * S(z * 1.9)), b = crest(PI * (z / 0.62 + 0.42 * S(f * 7) + 0.2 * S(f * 3))), m = Math.max(a, b * 0.9); return m * m * 0.062; };

const MID = ['mid0', 'mid1', 'mid2'], BANK = ['bankL0', 'bankL1', 'bankL2', 'bankR0', 'bankR1', 'bankR2'];

export default {
  id: 'crystalback', name: 'Shard bearer', kind: 'walker', height: 3.6, headSize: 1.05, head: 'head', size: [0.85, 1.2], young: 0.42, herd: [2, 5], walk: 1.0, run: 6.5, voice: 'bell', studioPal: 'glacial', biomes: ['glacial', 'ember', 'dune'],
  gait: { stride: 1.75, duty: 0.72, lift: 0.24, runDuty: 0.46, runSpeed: 5.6, bounce: 0.03 }, lookLimit: [0.8, 0.45], ride: { bone: 'chest', at: [0, 2.9, -1.02] },
  build(k, r, P) {
    k.res = 0.063; const v = { tall: r.range(0.88, 1.18), fan: r.range(0.8, 1.25), hue: r(), sweep: r.range(0.85, 1.15), ring: r.range(5, 7.5) }, rs = Array.from({ length: 140 }, () => Array.from({ length: 32 }, () => r()));
    const ember = P.kind === 'ember', dune = P.kind === 'dune', gem = ember ? rich(P.leaf[2], 1.5, 0.95) : mix3(P.sea[1], [0.3, 0.42, 1], 0.1 + 0.25 * v.hue), glow = P.glow ? rich(P.glow, 1.3, 1.3) : rich(mix3(gem, P.sea[0], 0.2), 1.6, 1.25), warm = ember ? rich(P.leaf[1], 1.2, 0.5) : mix3(P.rock[1], [0.75, 0.24, 0.07], dune ? 0.3 : 0.62), dark = mix3(mul(P.rock[0], 0.42), mul(gem, 0.12), 0.35), mid = mix3(P.rock[0], P.rock[1], ember ? 0.35 : 0.3), pale = mix3(P.sand, [1, 0.96, 0.9], ember ? 0.1 : 0.35);
    k.skin(R.BODY, { a: dark, b: mid, c: mix3(mid, pale, 0.14), pattern: PATTERN.MARBLE, scale: 1.9, sharp: 0.7, rough: 0.72, bump: BUMP.PORES, bumpScale: 16, bumpAmt: 0.3, counter: 0.4 });
    k.skin(R.SHELL, { a: mul(gem, 0.28), b: ember ? mix3(gem, [1, 0.62, 0.2], 0.55) : mix3(gem, [1, 1, 1], 0.55), c: gem, pattern: PATTERN.FADE, scale: 2, sharp: 0, rough: 0.17, thin: 0.85, irid: 0.5, counter: 0, glow, glowAmt: 1.05, pulse: PULSE.SPARKLE, pulseSpeed: 0.2, pulseFreq: 0.2 });
    k.skin(R.CREST, { a: pale, b: warm, c: pale, pattern: PATTERN.BANDS, scale: v.ring, sharp: 0.45, rough: 0.24, counter: 0, glow, glowAmt: 0.9, pulse: PULSE.BREATHE, pulseSpeed: 0.2, pulseFreq: 0.5 }); // agate: the rings of the split and round the eyes
    k.skin(R.HORN, { a: mul(dark, 0.75), b: mul(dark, 0.5), c: mid, rough: 0.34, irid: 0.06 });
    k.skin(R.GLOW, { a: gem, b: gem, c: gem, rough: 0.3, glow, glowAmt: 1.2, pulse: PULSE.BREATHE, pulseSpeed: 0.2, pulseFreq: 0.5 });
    k.skin(R.EYE, { a: mul(dark, 0.15), b: ember ? mix3(gem, [1, 0.8, 0.3], 0.4) : mix3(gem, [1, 0.62, 0.2], 0.78), c: mul(dark, 0.25), glow: ember ? glow : rich(mix3(gem, [1, 0.62, 0.2], 0.8), 1.4, 1), glowAmt: 0.22, pattern: 1 });
    const body = k.bone('body', null, [0, 1.8, 0.0]), chest = k.bone('chest', body, [0, 1.95, -0.6]), hip = k.bone('hip', body, [0, 1.4, 0.9]), neck = k.bone('neck', chest, [0, 1.72, -1.35]), J = [0, 1.5, -1.8], head = k.bone('head', neck, J), jaw = k.bone('jaw', head, [0, 1.3, -1.98]);
    const F = k.flesh; // a great fore-end that slopes down to low hips
    F.ball([0, 1.98, -0.6], [1.06, 1.0, 1.06], { bone: chest, k: 0.45, soft: 0.25 }).ball([0, 1.75, 0.35], [0.98, 0.85, 1.0], { bone: body, k: 0.5, soft: 0.25 }).ball([0, 1.36, 1.15], [0.72, 0.58, 0.78], { bone: hip, k: 0.45, soft: 0.22 }).cone([0, 1.95, -1.0], J, 0.8, 0.5, { bone: [chest, neck], k: 0.4, soft: 0.15 });
    k.mirror(s => F.ball([s * 0.76, 2.0, -0.78], [0.44, 0.7, 0.52], { bone: chest, k: 0.35, soft: 0.2, tilt: 0.25 }));
    const O = [0, 2.2, 0.1], U = norm([0, 0.8, 0.6]), E = [0, -U[2], U[1]]; F.cutBall(mad(O, U, 14), 14, 0.07).cutBall(mad(mad(O, U, 0.3), E, 0.1), [0.72, 0.5, 1.0], 0.2, 0).cutBall([0, -39.97, 0], 40, 0.02); // the break, the hollow in it, and flat soles
    k.mirror((s, n) => {
      const R0 = n === 'R', L = [['F', chest, 0.4, R0 ? 0.5 : 0, R0 ? 0.12 : 0, [[0.78, 1.95, -0.85], [1.06, 1.16, -0.56], [1.0, 0.42, -0.96], [1.0, 0, -1.04]], [0.52, 0.36, 0.28, 0.33]], ['B', hip, -1, R0 ? 0.25 : 0.75, R0 ? 0.67 : 0.55, [[0.48, 1.38, 1.12], [0.76, 0.92, 0.74], [0.72, 0.34, 1.12], [0.72, 0, 1.04]], [0.4, 0.27, 0.21, 0.26]]];
      for (const [q, par, pole, ph, rp, pt, ra] of L) {
        const [A, B, D, E] = pt.map(p => [p[0] * s, p[1], p[2]]), u = k.bone('up' + q + n, par, A), l = k.bone('lo' + q + n, u, B), f = k.bone('ft' + q + n, l, D);
        F.cone(A, B, ra[0], ra[1], { bone: u, k: 0.25, soft: 0.12 }).cone(B, D, ra[1] * 0.98, ra[2], { bone: l, k: 0.06, soft: 0.06 }).cone(D, [E[0], 0.1, E[2]], ra[2] * 0.98, ra[3] * 0.8, { bone: f, k: 0.06, soft: 0.05 });
        for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, w = rs[(q === 'F' ? 84 : 93) + i], fr = 0.5 + 0.5 * C(a), h = (0.2 + 0.2 * w[30] + 0.08 * fr) * (q === 'F' ? 1 : 0.85), rr = ra[3] * 0.9; shard(k, [E[0] + S(a) * rr, -0.01, E[2] - C(a) * rr * 1.05], [-S(a) * 0.1 * s * s, 1, C(a) * 0.1], h, ra[3] * 0.36, w, { w: f, region: R.HORN, cut: 0.06, glow: 0, taper: 0.97, flat: 1 }); }
        k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole: [s * 0.45, 0, pole], phase: ph, runPhase: rp, heel: 0.3 });
      }
    });
    const bump = (x, y, z) => { const u = (y - O[1]) * U[1] + (z - O[2]) * U[2]; if (y < 0.75 || u > -0.04) return 0; return scoop(x, y, z) * ss(0.75, 1.3, y) * ss(-0.04, -0.42, u) * ss(0.35, 1.0, Math.hypot(x, y - 1.75)); }; k.relief(bump);
    // head: a smooth, wind-polished boulder with a wide quiet mouth
    const H = new Flesh(), at = (x, y, z) => [x, J[1] + y, J[2] + z], ER = 0.118, eye = s => [s * 0.45, 0.03, -0.46], look = s => [s * 0.8, -0.03, -0.6], lids = { top: 0.62, low: 0.56, slant: -0.1, wide: 1.25, swell: 1.02, melt: 0.8 }, g = { bone: head };
    H.cone([0, 1.7, -1.38], at(0, 0.02, -0.1), 0.52, 0.5, { bone: [neck, head], k: 0.2, soft: 0.14 }).ball(at(0, 0.02, -0.34), [0.54, 0.42, 0.5], { ...g, k: 0.2 }).ball(at(0, -0.14, -0.74), [0.36, 0.25, 0.28], { ...g, k: 0.24 }).ball(at(0, -0.34, -0.48), [0.45, 0.17, 0.48], { bone: jaw, k: 0.025 }).ball(at(0, -0.3, -0.05), [0.42, 0.25, 0.35], { bone: [head, head], k: 0.18 });
    k.mirror(s => { H.cone(at(s * 0.14, 0.22, -0.7), at(s * 0.52, 0.24, -0.26), 0.07, 0.1, { ...g, k: 0.16 }); socket(H, at(...eye(s)), ER, look(s), head, lids); });
    fine(k, H, 0.034); k.mirror(s => lidded(k, at(...eye(s)), ER, look(s), head, lids));
    // crystals: banks that can open, close and rise, and a row down the middle. They stream along U, leaning further back towards the hips.
    const on = (x, d) => mad(mad([x, O[1], O[2]], E, d), U, -0.15), slot = d => d < -0.3 ? 0 : d < 0.55 ? 1 : 2, own = [chest, body, hip], bank = {}; k.mirror((s, n) => { bank[s] = [0, 1, 2].map(i => k.bone('bank' + n + i, own[i], on(s * 0.42, [-0.65, 0.15, 0.95][i]))); }); const mid3 = [0, 1, 2].map(i => k.bone('mid' + i, own[i], on(0, [-0.65, 0.15, 0.95][i])));
    if (k.dry) return;
    const sk = skinOf(k, k.flesh, k.res, bump), sh = skinOf(k, H, 0.034), bare = skinOf(k, { s: H.s, meta: H.meta, cuts: [] }, 0.034), lift = [0.034, 0.045, 0.08][k.lod], far = new Map(), out = a => { const had = far.get(a); if (had) return had; const d = add([S(a), 0, 0], mul(E, -C(a))), o = mad(O, U, -0.1), q = sk.cast(mad(o, d, 2.6), mul(d, -1), 2.6).p, r = sub(q, o); const o1 = { d, t: r[0] * d[0] + r[1] * d[1] + r[2] * d[2], p: q }; far.set(a, o1); return o1; }; // how far the hide reaches in direction a
    const bandW = a => 0.27 + 0.07 * S(a * 3 + v.hue * 9) + 0.04 * S(a * 7 + 2);
    k.sheet(72, 11, (u, w) => { const a = u * 2 * PI, e = out(a), c = w < 0.5 ? sk.drop(mad(e.p, U, -bandW(a) * (1 - w * 2))) : sk.cast(add(mad(O, e.d, e.t * mix(0.95, 0.4, w * 2 - 1)), mul(U, 0.9)), mul(U, -1), 2.5); return { p: mad(c.p, c.n, lift * ss(0, 0.1, w) - 0.012), w: c.w, s: w + 0.03 * S(a * 5), glow: 0.9 * ss(0.6, 0.85, w), ao: mix(1, 0.5, ss(0.5, 1, w)) }; }, { region: R.CREST, thin: 0 });
    // the crack that runs from the break over the shoulders and down the brow, with finer ones beside it
    const zig = (n, A, B, q, amp) => Array.from({ length: n + 1 }, (_, i) => add(mix3(A, B, i / n), [(i % 2 ? 1 : -1) * amp * (0.4 + q[i]) * (i ? 1 : 0), 0, 0])), thinTo = (w0, w1) => t => mix(w0, w1, t) * (0.75 + 0.25 * S(t * 40));
    band(k, sk, zig(8, [0, 3.0, -0.72], [0, 2.32, -1.58], rs[100], 0.055), thinTo(0.05, 0.022), { steps: 32, lift: 0.028, glow: t => 1 - 0.25 * t, s: [0, 0.4] }); band(k, sh, zig(7, at(0, 0.5, 0.12), at(0, 0.18, -0.92), rs[101], 0.035), thinTo(0.02, 0.006), { steps: 26, glow: t => 0.85 - 0.35 * t, s: [0.4, 0.8] });
    k.mirror(s => { for (let j = 0; j < 2; j++) { const q = rs[102 + j], a = s * (0.5 + j * 0.68), e = out(a), st = mad(e.p, U, -bandW(a) + 0.02), n = 6, L = 0.55 + 0.5 * q[0]; band(k, sk, Array.from({ length: n + 1 }, (_, i) => add(st, [s * 0.1 * i / n, -L * i / n * (0.35 + 0.3 * j) + (i % 2 ? 0.05 : -0.05) * q[i + 1], -L * i / n])), t => 0.03 * (1 - t) + 0.006, { steps: 22, lift: 0.028, glow: t => 0.9 * (1 - 0.6 * t), s: [0, 0.6] }); } });
    // a comb of basalt columns along the jaw, for scraping rock, and small crystals over the brow
    for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.7, q = rs[108 + (i % 6)], h = (0.1 + 0.13 * C(a * 0.8) * (0.6 + 0.6 * q[29])) * (k.lod > 1 && i % 2 ? 0 : 1); if (h) shard(k, at(S(a) * 0.35, -0.42, -0.44 - C(a) * 0.36), [S(a) * 0.3, -1, -C(a) * 0.22], h + 0.05, 0.05, q, { w: jaw, region: R.HORN, cut: 0.06, glow: 0, taper: 0.95, flat: 1 }); }
    k.mirror(s => { for (let i = 0; i < 4; i++) { const q = rs[114 + i], b = bare.drop(at(s * (0.26 + 0.07 * i), 0.42, -0.42 + i * 0.13)); if (k.lod > 1 && i % 2) continue; shard(k, mad(b.p, b.n, -0.03), [s * (0.25 + 0.12 * i), 0.8, 0.95], 0.2 + 0.09 * i + 0.1 * q[29], 0.034 + 0.006 * i, q, { w: head, glow: 0.9 }); } });
    k.mirror(s => { // rings round the eyes, and three breathing slits behind the cheek
      const c = at(...eye(s)), f = norm(look(s)), u0 = norm(mad([0, 1, 0], f, -f[1])), r0 = cross(f, u0), hl = sh.h * [0.3, 0.3, 0.4][k.lod];
      k.sheet(34, 6, (u, w) => { const a = -u * 2 * PI, q = ER * mix(2.25 + 0.12 * S(a * 2 + 1), 1.25, w), d = bare.drop(add(mad(c, f, ER * 0.7), add(mul(r0, C(a) * q * 1.1), mul(u0, S(a) * q)))); return { p: mad(d.p, d.n, hl * ss(0, 0.2, w) - 0.003), w: d.w, s: 0.12 + w * 0.62 }; }, { region: R.CREST, thin: 0 });
      if (k.lod < 2) for (let i = 0; i < 3; i++) band(k, sh, [0, 0.5, 1].map(t => at(s * (0.6 - i * 0.015), mix(0.12, -0.2, t) - i * 0.02, -0.04 + i * 0.1 - 0.07 * S(t * PI))), t => 0.017 * S(PI * (0.08 + 0.84 * t)), { steps: 8, glow: 0.8, s: [0, 0.4] });
    });
    // d along the slant from the shoulders to the hips, x across it (-1..1)
    const grow = (d, x, L, q, b, o = {}) => { const a = Math.atan2(x, -d / 1.25), e = out(a).t, rad = Math.min(0.97, Math.hypot(x, d / 1.25)), P0 = mad(O, add([S(a), 0, 0], mul(E, -C(a))), e * rad), c = sk.cast(mad(P0, U, 0.9), mul(U, -1), 2.5), lean = 0.5 * d * v.sweep + 0.12 + (q[27] - 0.5) * 0.2, y = x * 0.72 * v.fan + (q[28] - 0.5) * 0.2, dir = add(mad(mul(U, C(lean) * C(y)), E, S(lean) * C(y)), [S(y), 0, 0]); shard(k, mad(c.p, c.n, -0.1), dir, L * v.tall * (0.88 + 0.26 * q[29]), (L * 0.092 + 0.04) * (0.85 + 0.4 * q[30]), q, { w: b, ...o }); }, swell = d => Math.exp(-Math.pow((d - 0.1) / 0.75, 2)); let c = 0;
    for (let i = 0; i < 8; i++) { const d = mix(-0.8, 1.15, i / 7), q = rs[c++]; grow(d, (q[31] - 0.5) * 0.3, 0.9 + 2.5 * swell(d) * (i % 2 ? 0.66 : 1), q, mid3[slot(d)]); }
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const d = mix(-0.75, 1.1, (i + 0.25 * s + 0.25) / 7.5), q = rs[c++]; grow(d, s * (0.42 + 0.16 * q[31]), 0.65 + 1.95 * swell(d) * (i % 2 ? 0.6 : 1), q, bank[s][slot(d)]); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = s * (0.12 + i / 11 * 2.85), q = rs[c++]; if (k.lod > 1 && i % 2) continue; const d = -C(a) * 1.25 * 0.88; grow(d, S(a) * 0.88, 0.4 + 0.75 * swell(d) * q[26], q, Math.abs(S(a)) < 0.3 ? mid3[slot(d)] : bank[s][slot(d)], { glow: 0.8 }); }
    if (k.lod < 2) for (let i = 0; i < 18; i++) { const q = rs[118 + i], a = i * 2.4, e = Math.sqrt((i + 0.7) / 18) * 0.8, d = -C(a) * 1.25 * e + 0.12; grow(Math.min(1.12, d), S(a) * e, 0.3 + 0.35 * q[26], q, Math.abs(S(a) * e) < 0.25 ? mid3[slot(d)] : bank[S(a) > 0 ? 1 : -1][slot(d)], { glow: 1 }); }
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, w2 = 2 * PI, ph = c.phase, run = g.run, go = Math.min(1, c.speed), walk = go * (1 - run), doze = m.rest, awake = 1 - doze, calm = 1 - 0.7 * m.alert, side = c.seed > 0.5 ? 1 : -1, br = S(t * (0.9 - 0.3 * doze) + c.seed * 9), ride = 1 - 0.5 * m.ridden;
    // weight: it falls onto each foot in turn and rolls over it; at speed the whole mass gallops
    const roll = walk * 0.038 * S(w2 * ph) * ride, beat = walk * 0.035 * S(w2 * ph * 2 + 0.7), gal = run * S(w2 * ph + 0.4) * ride, shake = m.show * S(t * 13) * 0.02 + m.call * S(t * 27) * 0.006, idle = 0.02 * S(t * 0.33 + c.seed * 20) * (1 - go) * awake;
    p.move('body', roll * 1.6 + idle * 2 + shake, 0.014 * br * calm + beat - doze * 0.8 - m.feed * 0.3 - m.fear * 0.18 - run * 0.1 + m.show * 0.1 + m.alert * 0.06 + gal * 0.07, -m.alert * 0.05 - run * 0.1 + m.show * 0.12);
    p.turn('body', 0.006 * br - m.feed * 0.13 + m.show * (0.2 + 0.015 * S(t * 1.6)) + m.call * 0.07 + m.alert * 0.035 - run * 0.035 - gal * 0.075 - doze * 0.015, 0.03 * walk * S(w2 * ph + 1.2) + shake * 0.8, roll + idle);
    p.turn('chest', gal * 0.05 + 0.008 * br, -0.03 * walk * S(w2 * ph + 1.2), -roll * 0.4); p.turn('hip', gal * 0.11 - m.show * 0.05, -0.04 * walk * S(w2 * ph + 1.2), -roll * 1.1);
    // head: low and level, nodding after each step
    const y = c.look[0] * awake, x = c.look[1] * awake, nod = walk * 0.05 * S(w2 * ph * 2 - 0.6) - gal * 0.09, graze = m.feed * S(t * 1.25), gz = m.feed * (0.5 + 0.5 * S(t * 2.5));
    p.turn('neck', x * 0.45 + nod + m.call * 0.3 + m.alert * 0.2 + m.show * 0.02 - m.feed * 0.27 - run * 0.1 - m.fear * 0.22 - doze * 0.16, y * 0.45 + graze * 0.16 + side * doze * 0.22, 0); p.move('neck', 0, -doze * 0.1, m.fear * 0.2 - m.feed * 0.12 - m.alert * 0.08);
    p.turn('head', x * 0.55 - nod * 0.7 + m.call * 0.32 + m.alert * 0.02 + m.feed * 0.16 + run * 0.06 - m.show * 0.2 - m.fear * 0.12 + doze * 0.12, y * 0.5 + graze * 0.12 + side * doze * 0.2, 0.05 * S(t * 0.41 + c.seed * 7) * calm * awake + graze * 0.05 + side * doze * 0.1);
    p.turn('jaw', -m.call * (0.3 + 0.05 * S(t * 27)) - gz * 0.14 - run * 0.05 * (1 + S(w2 * ph)) - m.show * 0.08, 0, graze * 0.03);
    // crystals: folded low in sleep and flight, raised when alert, thrown open like a flower in display. They ring when it calls.
    const open = m.show * (0.56 + 0.05 * S(t * 1.6)) + m.call * 0.14 + m.alert * 0.06 - doze * 0.2 - m.fear * 0.16 - run * 0.1, lie = doze * 0.34 + m.fear * 0.34 + run * 0.13 - m.alert * 0.17 - m.show * 0.3 - m.call * 0.1, sink = -doze * 0.3 - m.fear * 0.16 + m.show * 0.1 + m.alert * 0.05;
    for (let i = 0; i < 3; i++) {
      const lag = walk * 0.018 * S(w2 * ph * 2 - 0.9 - i * 0.5) + run * 0.04 * S(w2 * ph - 0.7 - i * 0.6) + 0.01 * S(t * 0.9 - i * 0.7) * calm, ring = m.call * 0.012 * S(t * 41 + i * 2) + m.show * 0.02 * S(t * 26 + i * 1.7), far = 1 - (i - 1) * 0.55, dy = sink * 0.8, dz = sink * 0.6;
      p.move(MID[i], 0, dy, dz); p.turn(MID[i], lie * far + lag + ring, 0, 0); for (let j = 0; j < 2; j++) { const s = j ? 1 : -1, b = BANK[j * 3 + i]; p.move(b, s * open * 0.12, dy, dz); p.turn(b, lie * far + lag + ring * (j ? 1 : -1), 0, -s * open - roll * 0.4 + ring * s); }
    }
    // elbows spread when it lies down
    for (const l of g.legs) { l.rest0 ??= l.pole; const q = l.rest0; l.pole = doze > 0.01 ? [q[0] * (1 + 2.2 * doze), q[1], q[2] * (1 - 0.35 * doze)] : q; }
  }
};
