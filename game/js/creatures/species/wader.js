// Tripod wader: one unbroken arch from its hind foot to its face, propped on two front legs, with a curtain of strands that combs the mist.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh } from '../flesh.js';
import { skinOf, band, rope, fine, cord, socket, lidded, rich } from './stalker.js';
const S = Math.sin, C = Math.cos, PI = Math.PI;
// How a rise, a drink, a doze and a turn are shared out along the eight neck bones.
const UP = [0.17, 0.17, 0.16, 0.14, 0.12, 0.1, 0.07, 0.02], DN = [-0.36, -0.34, -0.26, -0.1, 0.06, 0.24, 0.32, 0.3], DZ = [-0.06, -0.04, 0.02, 0.12, 0.2, 0.22, 0.2, 0], YW = [0.09, 0.1, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16], PET = ['petL', 'petR', 'petBL', 'petBR'];
// A ribbon two points wide: the lightest way to draw hundreds of strands. fn(u, x) with x = -1 or 1 returns the same as in kit.sheet.
const strip = (k, n, fn, o) => { if (k.dry) return; n = k.seg(n); const st = k.x.p.length / 3; for (let i = 0; i <= n; i++) { const u = i / n, a = fn(u, -1), b = fn(u, 1), c = fn(Math.min(1, u + 0.01), 0), d = fn(Math.max(0, u - 0.01), 0), N = norm(cross(sub(c.p, d.p), sub(b.p, a.p))); k.vtx(a.p, N, a.w, { ...o, ...a, u, v: 0 }); k.vtx(b.p, N, b.w, { ...o, ...b, u, v: 1 }); if (i < n) { const q = st + i * 2; k.x.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } };

export default {
  id: 'wader', name: 'Tripod wader', kind: 'walker', height: 9.6, headSize: 1.9, head: 'head', size: [0.88, 1.24], young: 0.4, herd: [1, 4], walk: 1.7, run: 7, voice: 'horn', studioPal: 'tidal', biomes: ['archipelago', 'verdant', 'glacial'],
  gait: { stride: 5.4, duty: 0.76, lift: 1.1, runDuty: 0.5, runSpeed: 6, bounce: 0.05 }, lookLimit: [1.2, 0.8], ride: { bone: 'body', at: [0, 9.5, 0.2] },
  build(k, r, P) {
    k.res = 0.069; const v = { petal: r.range(0.88, 1.14), long: r.range(0.88, 1.08), hue: r(), curl: r.range(0.7, 1.3), net: r.range(0.75, 1.25) }, NS = 12, sr = Array.from({ length: 8 * NS * 4 }, () => r()), br = Array.from({ length: 48 }, () => r());
    const pearl = mix3(P.sand, [0.9, 0.93, 0.95], 0.5), deep = mix3(mul(P.sea[0], 0.75), mul(P.rock[0], 0.55), 0.4), mid = mix3(mix3(P.rock[1], P.sea[1], 0.5), pearl, 0.12), bloom = mix3(P.leaf[1], P.leaf[2], 0.2 + 0.45 * v.hue), glow = rich(mix3(P.sea[1], [0.45, 1, 0.95], 0.35), 1.4), rain = { glow, pulse: PULSE.WAVE, pulseSpeed: 0.28, pulseFreq: 1.3 };
    k.skin(R.BODY, { a: mid, b: deep, c: pearl, pattern: PATTERN.FADE, scale: 0.8 * v.net, sharp: 0, dorsal: 1, rough: 0.46, bump: BUMP.WRINKLES, bumpScale: 5, bumpAmt: 0.42, counter: 0.95 });
    k.skin(R.BELLY, { a: mid, b: deep, c: mid, pattern: PATTERN.FADE, scale: 0.8, sharp: 0, rough: 0.36, bump: BUMP.WRINKLES, bumpScale: 5, bumpAmt: 0.42, counter: 0.3 }); // legs, stained dark by the water
    k.skin(R.SHELL, { a: mix3(pearl, [1, 1, 1], 0.25), b: mix3(mid, deep, 0.2), c: mix3(pearl, [1, 1, 1], 0.4), pattern: PATTERN.FADE, scale: 3, sharp: 0, rough: 0.36, counter: 0.5 }); // the face, pale below and one with the neck above
    k.skin(R.FIN, { a: mix3(pearl, bloom, 0.12), b: mix3(pearl, bloom, 0.7), c: pearl, pattern: PATTERN.FADE, scale: 2, sharp: 0.1, rough: 0.45, thin: 0.98, glowAmt: 0.9, ...rain });
    k.skin(R.CREST, { a: mix3(rich(bloom, 1.25, Math.max(...bloom)), pearl, 0.12), b: mul(mix3(bloom, deep, 0.35), 0.8), c: pearl, pattern: PATTERN.VEINS, scale: 11, sharp: 0.1, rough: 0.42, thin: 0.95, glowAmt: 0.7, ...rain, pulse: PULSE.BREATHE, pulseSpeed: 0.16, pulseFreq: 0.6 });
    k.skin(R.EYE, { a: mul(deep, 0.12), b: mix3(mul(P.sea[0], 0.7), P.sea[1], 0.55), c: mul(deep, 0.2), glow, glowAmt: 0.16, pattern: 0 });
    // bones
    const body = k.bone('body', null, [0, 8.85, 0.2]), chest = k.bone('chest', body, [0, 8.75, -0.55]), back = k.bone('back', body, [0, 8.55, 1.1]), hip = k.bone('hip', back, [0, 7.95, 1.95]);
    const line = [[0, 8.6, -1.4], [0, 8.42, -2.2], [0, 8.0, -2.95], [0, 7.4, -3.55], [0, 6.7, -3.92], [0, 6.0, -4.05]], np = k.smooth(line, [0.42, 0.31, 0.25, 0.215, 0.195, 0.1], 8).map(q => q.p), nr = [0.47, 0.43, 0.375, 0.32, 0.275, 0.24, 0.21, 0.19, 0.1], neck = k.spine('neck', chest, np), J = np[8], head = k.bone('head', neck[7], J);
    const F = k.flesh, arch = [np[0], [0, 8.8, -0.6], [0, 8.88, 0.3], [0, 8.55, 1.2], [0, 7.92, 1.98], [0, 7.1, 2.55]];
    const fa = k.smooth(arch, [0.46, 0.55, 0.57, 0.5, 0.4, 0.3], 10); rope(F, [chest, chest, body, body, back, back, hip, hip, hip, hip], fa.map(q => q.p), fa.map(q => q.r), { s: [0.82, 0.7], k: 0.3, join: 0.05, soft: 0.2 }); rope(F, neck, np, nr, { s: [0.8, 0.45], k: 0.12, join: 0.05, soft: 0.05 });
    // legs: two props in front, and the arch itself running down into the third
    const legs = [['A', chest, [-0.42, 8.3, -0.7], [-1.12, 4.55, -1.25], [-1.3, 1.0, -0.86], [-1.3, 0, -0.95], [-0.5, 0, -1], 0, 0, [0.36, 0.17, 0.105, 0.085]], ['B', chest, [0.42, 8.3, -0.7], [1.12, 4.55, -1.25], [1.3, 1.0, -0.86], [1.3, 0, -0.95], [0.5, 0, -1], 0.36, 0.33, [0.36, 0.17, 0.105, 0.085]], ['C', hip, [0, 7.4, 2.4], [0, 4.3, 3.6], [0, 1.0, 3.45], [0, 0, 3.35], [0, 0, 1], 0.68, 0.66, [0.33, 0.175, 0.11, 0.09]]];
    for (const [n, par, A, B, D, E, pole, ph, rp, ra] of legs) {
      const u = k.bone('up' + n, par, A), l = k.bone('lo' + n, u, B), f = k.bone('ft' + n, l, D), m = add(mix3(A, B, 0.45), mul(pole, 0.05)), heel = [E[0], 0.15, E[2]], calf = add(mix3(B, D, 0.3), mul(pole, -0.05)), g = { region: R.BELLY };
      if (k.lod < 2) F.cone([A[0] * 0.75, A[1] + 0.1, A[2]], m, ra[0], ra[0] * 0.64, { bone: u, k: n === 'C' ? 0.12 : 0.4, s: [n === 'C' ? 0.7 : 0.55, 0.4], soft: 0.14 }); if (k.lod < 2) F.cone(m, B, ra[0] * 0.62, ra[1] * 0.92, { bone: u, k: 0.02, s: [0.4, 0.2] }).ball(add(B, mul(pole, -0.02)), [ra[1] * 0.96, ra[1] * 1.3, ra[1]], { bone: l, k: 0.05, s: [0.2, 0.2] });
      if (!k.lod) F.cone(B, calf, ra[1] * 0.88, ra[1] * 0.8, { bone: l, k: 0.02, s: [0.2, 0.1] }).cone(calf, D, ra[1] * 0.8, ra[2] * 0.88, { ...g, bone: l, k: 0.01, s: [0.05, 0.75] }).ball(D, [ra[2], ra[2] * 1.2, ra[2] * 1.04], { ...g, bone: f, k: 0.03, s: [0.8, 0.8] }).cone(D, heel, ra[2] * 0.84, ra[3], { ...g, bone: f, k: 0.02, s: [0.8, 1] });
      else { const hi = k.lod > 1 ? n === 'C' ? [[[0, 7.85, 2.02], [0, 7.05, 2.6], m], [0.34, 0.33, 0.24]] : [[[A[0] * 0.3, A[1] + 0.3, A[2] + 0.1], [A[0] * 0.85, A[1] - 0.25, A[2]], m], [0.2, ra[0] * 0.92, ra[0] * 0.68]] : [[mix3(m, B, 0.7)], [ra[1] * 0.9]], up = hi[0].map(() => [[u, 1]]); cord(k, [...hi[0], B, calf, mix3(calf, D, 0.6), D, mix3(D, heel, 0.5), heel], [...hi[1], ra[1] * 1.05, ra[1] * 0.8, ra[2] * 0.95, ra[2] * 1.02, ra[2] * 0.8, ra[3]], [...up, [[u, 0.5], [l, 0.5]], [[l, 1]], [[l, 1]], [[l, 0.5], [f, 0.5]], [[f, 1]], [[f, 1]]], { ...g, s: [0.05, 1], steps: 24, seg: 14 }); }
      // feet: long soft toes with a web between them, for standing on mud
      const toe = [-1.05, -0.36, 0.36, 1.05, PI].map((a, i) => { const L = i === 4 ? 0.5 : 0.92 - Math.abs(a) * 0.14; return [E[0] + S(a) * L, 0.035, E[2] - C(a) * L]; });
      toe.forEach(q => cord(k, [heel, add(mix3(heel, q, 0.4), [0, 0.05, 0]), add(mix3(heel, q, 0.8), [0, 0.0, 0]), q], [ra[3] * 1.05, 0.058, 0.042, 0.02], [[[f, 1]], [[f, 1]], [[f, 1]], [[f, 1]]], { ...g, s: [1, 1], steps: 8, seg: 8 }));
      for (let i = 0; i < 3; i++) k.sheet(5, 4, (a, w) => { const p = mix3(toe[i], toe[i + 1], a), q = 1 - 0.36 * S(PI * a); return { p: [mix(heel[0], p[0], w * q), 0.025 + 0.09 * Math.pow(1 - w, 1.5), mix(heel[2], p[2], w * q)], w: f, s: 0.8 }; }, { region: R.BELLY, thin: 0.4 });
      k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole, phase: ph, runPhase: rp, heel: 0.55 });
    }
    // head, meshed finer: a calm moon of a face hung inside a bell of five petals
    const H = new Flesh(), at = (x, y, z) => [x, J[1] + y, J[2] + z], ER = 0.17, eye = s => [s * 0.285, -0.44, -0.33], look = s => [s * 0.5, -0.04, -0.86], lids = { top: 0.6, low: 0.52, slant: -0.18, wide: 1.2, s: 0.45, lid: R.SHELL, region: R.SHELL }, g = { bone: head, region: R.SHELL, s: [0.45, 0.45] };
    H.cone(mix3(np[6], np[7], 0.5), np[7], 0.17, 0.19, { bone: [neck[6], neck[7]], region: R.SHELL, k: 0.05, s: [1, 1], soft: 0.05 }).cone(np[7], at(0, 0, -0.02), 0.19, 0.24, { bone: [neck[7], head], region: R.SHELL, k: 0.02, s: [1, 0.95], soft: 0.08 }).ball(at(0, -0.4, -0.12), [0.43, 0.5, 0.38], { ...g, s: [0.5, 0.5], k: 0.22, soft: 0.16 }).cone(at(0, -0.55, -0.16), at(0, -0.84, -0.22), 0.32, 0.17, { ...g, s: [0.25, 0], k: 0.22, soft: 0.12 });
    k.mirror(s => { H.cone(at(s * 0.08, -0.2, -0.5), at(s * 0.4, -0.26, -0.26), 0.05, 0.05, { ...g, k: 0.16 }); socket(H, at(...eye(s)), ER, look(s), head, lids); H.cutCone(at(0, -0.868, -0.405), at(s * 0.1, -0.845, -0.36), 0.009, 0.004, 0.014); });
    fine(k, H, 0.027); k.mirror(s => lidded(k, at(...eye(s)), ER, look(s), head, lids));
    if (!k.dry) { const sh = skinOf(k, H, 0.027); k.mirror(s => { for (const [x0, y0, w] of [[0.2, -0.64, 0.011], [0.33, -0.62, 0.008]]) band(k, sh, [[x0, y0], [x0 * 0.92, -0.76], [x0 * 0.6, -0.9], [x0 * 0.36, -1.0]].map(([x, y]) => at(s * x, y, -0.6 + x * 0.5 + (y < -0.95 ? 0.2 : 0))), t => w * S(PI * (0.12 + 0.8 * t)), { region: R.FIN, thin: 0, steps: 18, s: [0, 0.5], glow: t => 0.45 + 0.4 * t }); }); } // light runs from the eyes down into the feelers
    const petal = (n, az, W, q, ph) => { // az: which way it faces, 0 is forward. q: the bell in profile, [distance from the neck, height] from root to tip
      const d0 = [S(az), -C(az)], prof = u => { const f = Math.min(q.length - 1.0001, u * (q.length - 1)), i = Math.floor(f), t = f - i, g = j => q[clamp(j, 0, q.length - 1)]; return [0, 1].map(a => 0.5 * (2 * g(i)[a] + (g(i + 1)[a] - g(i - 1)[a]) * t + (2 * g(i - 1)[a] - 5 * g(i)[a] + 4 * g(i + 1)[a] - g(i + 2)[a]) * t * t + (3 * g(i)[a] - g(i - 1)[a] - 3 * g(i + 1)[a] + g(i + 2)[a]) * t * t * t)); }, b0 = k.bone('pet' + n + 0, head, at(d0[0] * 0.2, 0.12, d0[1] * 0.2)), m = prof(0.42), b1 = k.bone('pet' + n + 1, b0, at(d0[0] * m[0], m[1], d0[1] * m[0]));
      k.sheet(20, 10, (u, w) => { const x = (w - 0.5) * 2, [R0, y] = prof(u), half = Math.min(1.36, W * (0.55 + 0.45 * ss(0, 0.5, u)) / R0) * Math.pow(1 - Math.pow(u, 2.4), 0.85), a = x * half, e = x * x, frill = S(u * 17 + x * 3 + ph) * e * e * u * 0.07, cup = e * (0.16 * S(PI * u) - 0.1 * u), rr = R0 - cup * 0.6 + frill; return { p: at(S(az + a) * rr, y - cup - 0.02 * Math.exp(-x * x * 90) * u + frill * 0.6, -C(az + a) * rr), w: k.along([b0, b1], u), s: u, glow: (0.04 + 0.55 * Math.pow(Math.abs(x), 9)) * ss(0.05, 0.5, u) + 0.45 * Math.pow(u, 9) + 0.22 * Math.pow(1 - u, 5) }; }, { region: R.CREST });
    };
    const pl = v.petal, cu = v.curl; petal('T', 0, 0.6, [[0.23, 0.24], [0.42, 0.27], [0.82 * pl, 0.36], [1.22 * pl, 0.27], [1.55 * pl, 0.0], [1.84 * pl, -0.1 + 0.14 * cu]], 0);
    k.mirror((s, n) => { petal(n, s * 1.38, 0.5, [[0.235, 0.22], [0.42, 0.13], [0.82 * pl, 0.06], [1.2 * pl, -0.16], [1.5 * pl, -0.5], [1.72 * pl, -0.72 + 0.12 * cu]], s); petal('B' + n, s * 2.55, 0.66, [[0.235, 0.22], [0.36, 0.0], [0.6, -0.42 * pl], [0.8, -0.95 * pl], [1.0, -1.5 * pl], [1.2 + 0.16 * cu, -1.92 * pl]], s * 2); });
    // a beard of feelers under the chin
    const bp = [at(0, -0.98, -0.3), at(0, -1.5, -0.32), at(0, -2.0, -0.3)], be = k.spine('beard', head, bp); for (let i = 0; i < 13; i++) { const [a, b, c] = [br[i * 3], br[i * 3 + 1], br[i * 3 + 2]], q = (i / 12 - 0.5) * 2, x0 = q * 0.15, z0 = -0.27 + 0.1 * q * q + 0.05 * a, L = (0.75 + 0.55 * b) * (1 - 0.35 * q * q); if (k.lod && i % (k.lod + 1)) continue; strip(k, 14, (u, x) => ({ p: at(x0 * (1 + u * 0.5) + x * 0.011 * (1 - 0.6 * u) + 0.03 * S(u * 4 + a * 6), -0.95 - L * u, z0 + 0.03 * C(u * 5 + c * 6)), w: u * L < 0.1 ? head : k.along(be, clamp(u * L, 0, 1)), s: u + a, glow: 0.1 + 0.7 * u * u }), { region: R.FIN, thin: 0.9 }); } k.chain(be, bp[2], { stiff: 0.04, grav: 4, wind: 0.5 });
    // the curtain: eight hanks of strands along the belly
    k.mirror((s, n) => { for (let h = 0; h < 4; h++) {
      const f = [0.2, 0.4, 0.6, 0.8][h] * 5, i = Math.floor(f), c = mix3(arch[i], arch[i + 1], f - i), top = [s * 0.3, c[1] - 0.36, c[2]], L = [5.3, 6.0, 5.8, 4.6][h] * v.long, par = [chest, body, body, back][h], pts = [0, 1, 2, 3].map(j => [top[0], top[1] - L * j / 3, top[2]]), e = k.spine('str' + n + h, par, pts), o = (s > 0 ? 4 * NS : 0) + h * NS;
      for (let j = 0; j < NS; j++) {
        const [a, b, d, g] = [0, 1, 2, 3].map(q => sr[(o + j) * 4 + q]), x0 = s * (0.04 + 0.4 * a), z0 = c[2] + (j / (NS - 1) - 0.5) * 0.92 + (b - 0.5) * 0.1, len = L * (0.55 + 0.5 * d), wd = (j % 4 === 1 ? 0.075 : 0.026) * (0.8 + 0.5 * g), y0 = top[1] + 0.16 - 0.25 * a, tw = (g - 0.5) * 6, leaf = 6 + Math.floor(g * 6); if (k.lod > 1 ? j % 3 : k.lod && j % 3 === 2) continue;
        strip(k, k.lod ? 36 : 40, (u, x) => { const q = tw * u + b * 6, ww = (wd * (0.28 + 0.72 * Math.abs(S(u * PI * leaf))) * (1 - 0.72 * u) * mix(0.35, 1, ss(0, 0.35, u)) + 0.03 * Math.exp(-Math.pow((u - 0.975) / 0.014, 2))) * ss(-0.03, 0.06, u) * (k.lod > 1 ? 2.2 : k.lod ? 1.3 : 1); return { p: [x0 + x * ww * C(q) + 0.06 * S(u * 5 + a * 6), y0 - len * u, z0 + x * ww * S(q) + 0.06 * C(u * 4 + d * 6)], w: k.along(e, clamp(len * u / L, 0, 1)), s: u + a * 0.77, glow: 0.1 + 0.5 * u + 0.5 * ss(0.95, 0.97, u) }; }, { region: R.FIN, thin: 0.95 });
      }
      k.chain(e, pts[3], { stiff: 0.012, grav: 5, drag: 0.05, wind: 0.7 });
    } });
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, w2 = 2 * PI, ph = c.phase, br = S(t * 0.55 + c.seed * 9), run = g.run, go = Math.min(1, c.speed * 0.8), side = c.seed > 0.5 ? 1 : -1, doze = m.rest, still = 1 - 0.8 * m.alert;
    // three beats: the weight moves off each foot just before it lifts
    const lean = go * C(w2 * (ph - 0.9)), dip = go * C(w2 * (ph - 0.2)), sway = m.show * S(t * 0.9);
    p.move('body', 0.3 * lean + 0.25 * sway, 0.06 * br - doze * 2.3 - m.feed * 2.1 - m.fear * 0.5 + m.call * 0.12, -0.22 * dip); p.turn('body', -0.035 * dip - m.feed * 0.13 + m.call * 0.05 + m.alert * 0.03, 0.03 * S(w2 * (ph - 0.1)) * go, -0.035 * lean - 0.03 * sway);
    p.turn('chest', 0.02 * dip + m.alert * 0.05, -0.03 * lean, 0.02 * lean); p.turn('back', -0.02 * dip, 0.02 * lean, 0); p.turn('hip', 0.02 * dip, 0.03 * lean, 0);
    // neck: a slow stalk. up lifts the face out of the arch, down lets it sink to the water
    const up = m.alert * 1.35 + m.call * (2.35 + 0.04 * S(t * 7)) + m.show * 0.95 + m.fear * 0.9 + run * 0.5 - m.ridden * 0.15, dn = m.feed, y = c.look[0] * (1 - doze) + side * doze * 1.5 + 0.07 * S(t * 0.23) * still, x = c.look[1] * 0.5, lag = go * 0.05 * C(w2 * (ph - 0.35)) + 0.02 * S(t * 0.4) * still;
    for (let i = 0; i < 8; i++) p.turn('neck' + i, up * UP[i] + dn * DN[i] + doze * DZ[i] + x * (i > 3 ? 0.25 : 0) + (i < 4 ? lag * 0.5 : 0), y * YW[i] - (i ? 0 : 0.03 * lean), 0);
    p.turn('head', -up * 0.82 + x + m.call * 0.55 - lag * 2.5 + dn * 0.1 - doze * 0.75 + 0.05 * S(t * 2.3) * dn, y * 0.1, 0.1 * S(t * 0.37 + c.seed * 5) * still - 0.1 * sway);
    // petals: a bell that breathes, shuts in sleep and stands wide open in display
    const open = 0.03 * br + m.show * (0.62 + 0.08 * S(t * 1.7)) + m.call * (0.5 + 0.05 * S(t * 7)) - m.alert * 0.12 + run * 0.1 - m.fear * 0.35; p.turn('petT0', open * 0.7 - doze * 1.0 - dn * 0.1 + 0.03 * S(t * 0.8), 0, 0); p.turn('petT1', open * 0.4 - doze * 0.75 + 0.04 * S(t * 0.8 - 0.8), 0, 0);
    for (let j = 0; j < 4; j++) { const s = j & 1 ? 1 : -1, low = j > 1, q = open * (low ? 1.7 : 0.7) - doze * (low ? 0.22 : 1.0) + 0.035 * S(t * 0.7 + j), e = open * (low ? 0.6 : 0.4) - doze * (low ? 0.2 : 0.62) + 0.035 * S(t * 0.7 + j - 0.8), cx = low ? -0.83 : 0.19, cz = low ? 0.56 : 0.98; p.turn(PET[j] + 0, q * cx, -s * doze * (low ? 0.35 : 0.12), s * q * cz); p.turn(PET[j] + 1, e * cx, 0, s * e * cz); }
    // the curtain fans out in display
    for (const [n, s] of [['L', -1], ['R', 1]]) for (let i = 0; i < 4; i++) p.turn('str' + n + i + 0, m.show * (0.16 * (1.5 - i)), 0, s * m.show * (0.62 + 0.1 * S(t * 1.8 - i * 0.9)) + s * m.call * 0.06 * S(t * 9 + i));
  }
};
