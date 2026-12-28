// Tripod wader: a grove that walks. One unbroken dark arch from its hind foot to its face, propped on two front legs like birch trunks,
// with a willow curtain under it that combs the mist and lights up at dusk. The face is a pale moon in a crimson bell.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh } from '../flesh.js';
import { socket, lidded, rich, online, share, pelt, leaf } from './stalker.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, bell = x => Math.exp(-x * x), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], turnTo = a => a - 2 * PI * Math.round(a / (2 * PI));
const at1 = (L, t) => { const g = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return typeof L[0] === 'number' ? mix(L[i], L[i + 1], g - i) : mix3(L[i], L[i + 1], g - i); };
const curve = q => t => { let i = 0; while (i < q.length - 2 && t > q[i + 1][0]) i++; return mix(q[i][1], q[i + 1][1], ss(q[i][0], q[i + 1][0], t)); };
// How a rise, a drink and a turn are shared out along the eight neck bones.
const UP = [0.17, 0.17, 0.16, 0.14, 0.12, 0.1, 0.07, 0.02], DN = [-0.24, -0.2, -0.14, -0.06, 0.03, 0.14, 0.2, 0.2], YW = [0.09, 0.1, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16], PET = ['petL', 'petR', 'petBL', 'petBR'];
// A limb with a cross-section of its own: rad(u, a) is the radius at u along the line, a round it (0 faces `front`). Knee caps, tendons and folds live in that one function.
function trunk(k, n, sides, line, rad, front, paint) {
  if (k.dry) return; const G = Math.max(6, k.seg(sides)), U = k.seg(n), st = k.x.p.length / 3, frame = u => { const T = norm(sub(line(Math.min(1, u + 0.012)), line(Math.max(0, u - 0.012)))), f = norm(mad(front, T, -dot(front, T))); return [line(u), f, cross(T, f), u]; }, surf = ([c, f, b, u], a) => { const r = rad(u, a), x = C(a) * r, y = S(a) * r; return [c[0] + f[0] * x + b[0] * y, c[1] + f[1] * x + b[1] * y, c[2] + f[2] * x + b[2] * y]; };
  for (let i = 0; i <= U; i++) { const u = i / U, F = frame(u), A = frame(Math.max(0, u - 0.004)), B = frame(Math.min(1, u + 0.004)); for (let j = 0; j <= G; j++) { const a = j / G * 2 * PI, p = surf(F, a), N = norm(cross(sub(surf(F, a + 0.05), surf(F, a - 0.05)), sub(surf(B, a), surf(A, a)))), q = paint(u, a, p), s = dot(N, sub(p, F[0])) < 0 ? -1 : 1; k.vtx(p, mul(N, s), q.w, q); } }
  for (let i = 0; i < U; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}

export default {
  id: 'wader', name: 'Tripod wader', kind: 'walker', height: 9.6, headSize: 1.9, head: 'head', size: [0.88, 1.24], young: 0.4, herd: [1, 4], walk: 1.7, run: 7, voice: 'horn', studioPal: 'tidal', biomes: ['archipelago', 'verdant', 'glacial'],
  gait: { stride: 5.4, duty: 0.76, lift: 1.1, runDuty: 0.5, runSpeed: 6, bounce: 0.05 }, lookLimit: [1.2, 0.8], ride: { bone: 'body', at: [0, 9.5, 0.2] },
  build(k, r, P) {
    const v = { petal: r.range(0.9, 1.14), long: r.range(0.9, 1.08), hue: r(), curl: r.range(0.7, 1.3), net: r.range(0.75, 1.25), beat: r.range(0, 6) }, NS = 12, sr = Array.from({ length: 8 * NS * 4 }, () => r()), dr = Array.from({ length: 90 * 4 }, () => r()), mr = Array.from({ length: 3 * 34 * 4 }, () => r());
    // colour: birch and lamplight. A dark arch, chalk legs with dark marks, a crimson bell; honey is the only light.
    const heat = c => c[0] - (c[1] + c[2]) / 2, warm = P.leaf.reduce((a, b) => (heat(b) > heat(a) ? b : a)), dark = mix3(mul(P.soil, 0.22), [0.03, 0.02, 0.021], 0.6), chalk = mix3(P.sand, [0.93, 0.87, 0.76], 0.62), wine = mix3(mix3([0.46, 0.006, 0.028], v.hue < 0.5 ? [0.6, 0.05, 0.01] : [0.27, 0.005, 0.085], Math.abs(v.hue - 0.5) * 1.5), warm, 0.07), glow = rich(mix3([1, 0.56, 0.17], warm, 0.15), 1.35, 1.35), lamp = { glow, pulse: PULSE.WAVE, pulseSpeed: 0.26, pulseFreq: 1.1 };
    k.skin(R.BODY, { a: dark, b: chalk, c: mix3(mix3(chalk, warm, 0.3), [0.85, 0.42, 0.25], 0.45), pattern: PATTERN.FADE, scale: 2.6 * v.net, sharp: 0.86, rough: 0.62, bump: BUMP.WRINKLES, bumpScale: 4.5, bumpAmt: 0.5, counter: 0.62, glowAmt: 1.3, ...lamp, pulse: PULSE.SPARKLE, pulseSpeed: 0.1, pulseFreq: 0.35 });
    k.skin(R.BELLY, { a: dark, b: mix3(chalk, [1, 0.9, 0.78], 0.5), c: chalk, pattern: PATTERN.FADE, scale: 4, sharp: 0.25, rough: 0.55, bump: BUMP.WRINKLES, bumpScale: 9, bumpAmt: 0.25, counter: 0, glowAmt: 1.2, ...lamp }); // the face
    k.skin(R.FIN, { a: mix3(chalk, [0.95, 0.72, 0.34], 0.5), b: mix3(mix3(chalk, [0.95, 0.52, 0.16], 0.75), warm, 0.2), c: chalk, pattern: PATTERN.FADE, scale: 2, sharp: 0.1, rough: 0.5, thin: 0.98, glowAmt: 1.0, ...lamp, pulseSpeed: 0.3, pulseFreq: 1.3 });
    k.skin(R.CREST, { a: wine, b: mix3(mul(wine, 0.4), dark, 0.3), c: chalk, pattern: PATTERN.VEINS, scale: 11, sharp: 0.1, rough: 0.46, thin: 0.95, counter: 0, glowAmt: 1.0, ...lamp, pulse: PULSE.BREATHE, pulseSpeed: 0.16, pulseFreq: 0.6 });
    k.skin(R.EYE, { a: [0.05, 0.012, 0.008], b: mix3([0.2, 0.06, 0.012], wine, 0.2), c: [0.02, 0.008, 0.008], glow, glowAmt: 0.1, pattern: 0 }); // deep and wet, the lamp only at the rim

    // ---- bones: the arch, the neck that hangs from it, the bell
    const BACK = 100, LEG = 110, body = k.bone('body', null, [0, 8.85, 0.2]), chest = k.bone('chest', body, [0, 8.75, -0.55]), back = k.bone('back', body, [0, 8.55, 1.1]), hip = k.bone('hip', back, [0, 7.95, 1.95]);
    const np = k.smooth([[0, 8.6, -1.4], [0, 8.42, -2.2], [0, 8.0, -2.95], [0, 7.4, -3.55], [0, 6.7, -3.92], [0, 6.0, -4.05]], [1, 1, 1, 1, 1, 1], 8).map(q => q.p), neck = k.spine('neck', chest, np), J = np[8], head = k.bone('head', neck[7], J), N = 72;
    const ids = [...neck].reverse().concat([chest, body, back, hip]), sm = k.smooth([...np].reverse().concat([[0, 8.8, -0.62], [0, 8.6, 1.08], [0, 7.93, 1.96], [0, 6.95, 2.56]]), [0.175, 0.182, 0.195, 0.215, 0.24, 0.272, 0.312, 0.36, 0.43, 0.52, 0.49, 0.385, 0.3], N), arch = sm.map((q, i) => add(q.p, [0, 0.14 * bell((i / N - 0.76) / 0.11), 0])), rad = sm.map(q => q.r), runs = { [BACK]: { ids, line: arch } }, F = new Flesh(), bk = { bone: BACK };
    for (let i = 0; i < N; i += 3) F.cone(arch[i], arch[i + 3], rad[i], rad[i + 3], { ...bk, k: i ? 0.012 : 0.1, sq: [0.86, 1.08, 1], soft: 0.1 });
    F.ball([0, 8.42, -0.45], [0.42, 0.44, 0.7], { ...bk, k: 0.45, soft: 0.12 });

    // ---- legs: two props in front, and the arch itself running down into the third. Each is a chalk trunk with a cap, tendons and folds at the joints.
    const CUT = 0.2, rA = curve([[0, 0.36], [0.1, 0.32], [0.2, 0.235], [0.285, 0.165], [0.333, 0.178], [0.375, 0.142], [0.45, 0.166], [0.55, 0.12], [0.63, 0.088], [0.667, 0.106], [0.705, 0.082], [0.86, 0.076], [0.95, 0.1], [1, 0.17]]), legs = [];
    for (const [n, par, A, B, D, E, pole, ph, rp] of [['A', chest, [-0.42, 8.3, -0.7], [-1.12, 4.55, -1.25], [-1.3, 1.0, -0.86], [-1.3, 0, -0.95], [-0.5, 0, -1], 0, 0], ['B', chest, [0.42, 8.3, -0.7], [1.12, 4.55, -1.25], [1.3, 1.0, -0.86], [1.3, 0, -0.95], [0.5, 0, -1], 0.36, 0.33], ['C', hip, [0, 7.4, 2.4], [0, 4.3, 3.6], [0, 1.0, 3.45], [0, 0, 3.35], [0, 0, 1], 0.68, 0.66]]) {
      const u = k.bone('up' + n, par, A), l = k.bone('lo' + n, u, B), f = k.bone('ft' + n, l, D), id = LEG + legs.length, J4 = [A, B, D, [E[0], 0.1, E[2]]], raw = t => mad(at1(J4, t), pole, 0.05 * S(PI * 2 * ((t * 3) % 1)) * (t < 0.667 ? 1 : 0)), line = t => mul(add(add(raw(Math.max(0, t - 0.014)), raw(Math.min(1, t + 0.014))), raw(t)), 1 / 3), li = Array.from({ length: 31 }, (_, i) => line(i / 30)), g = { bone: id, soft: 0.1 };
      runs[id] = { ids: [u, l, f], line: J4, joint: 0.1 }; if (n !== 'C') F.ball([A[0] * 0.95, A[1] + 0.05, A[2] + 0.05], [0.3, 0.5, 0.42], { bone: BACK, k: 0.4, soft: 0.14 });
      for (let i = 0; i < 9; i += 2) F.cone(li[i], li[i + 2], rA(i / 30), rA((i + 2) / 30), { ...g, k: i ? 0.05 : 0.34 });
      k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole, phase: ph, runPhase: rp, heel: 0.55 }); legs.push({ id, n, line, li, E, f, pole, w: t => share([u, l, f], t, 0.1), m: Array.from({ length: 34 }, (_, i) => { const q = mr.slice((legs.length * 34 + i) * 4, (legs.length * 34 + i) * 4 + 4); return [mix(0.13, 0.98, (i + q[0]) / 34), q[1] * 2 * PI, mix(0.08, 0.34, q[2] * q[2]), mix(0.03, 0.1, q[3] * q[3])]; }) });
    }

    // ---- markings. Pale dashes across the dark arch, dark dashes across the pale trunks, like bark and its negative; both are painted as soft ramps that the skin cuts to a clean edge.
    const spot = p => { const [t, d] = online(arch, p), i = Math.min(N - 1, Math.floor(t * N)), c = at1(arch, t), T = norm(sub(arch[Math.min(N, i + 2)], arch[Math.max(0, i - 1)])), y = -(p[1] - c[1]) * T[2] + (p[2] - c[2]) * T[1]; return { t, d, a: Math.atan2(p[0], y), r: at1(rad, t) }; }; // a: 0 along the crest, +-PI under the belly
    const LEN = 13, dap = Array.from({ length: 90 }, (_, i) => { const [a, b, c, d] = dr.slice(i * 4, i * 4 + 4); return [mix(0.03, 1.02, (i + a) / 90), ((i * 0.618034 + 0.12 * b) % 1 - 0.5) * 4.8, mix(0.1, 0.34, c * c), mix(0.034, 0.055, d)]; });
    const dapple = q => { let m = 0; for (const [t, a, w, h] of dap) { const y = (q.t - t + 0.0016 * S(q.a * 3 + t * 90)) * LEN / (h * 1.5); if (y > 1.4 || y < -1.4) continue; m = Math.max(m, 1.35 - Math.hypot(y, (q.a - a) * q.r / (w * (0.6 + 0.8 * q.r)) * 0.8)); } return clamp(m, 0, 1); };
    const LS = [3.86 * 3, 3.6 * 3, 1.0 * 3], bark = (l, t, a) => { const L = LS[Math.min(2, Math.floor(t * 3))], rr = rA(t); let m = 0; for (const [mt, ma, w, h] of l.m) { const y = (t - mt) * L / h; if (y > 1.4 || y < -1.4) continue; m = Math.max(m, 1.4 - Math.hypot(y, turnTo(a - ma) * rr / w)); } return clamp(m, 0, 1); };
    const legS = (l, t, a) => { const low = ss(0.985, 0.86, t + 0.02 * S(a * 3 + l.id)), b = bark(l, t, a); return clamp(mix(b * 0.8, low * (1 - b * 0.95), low), 0, 1) * ss(0.03, 0.2, t + 0.03 * S(a * 2 + l.id * 2) + 0.02 * S(a * 5)); };
    const LIP = 0.62, relief = (x, y, z) => { if (y < 5.6) return 0; const q = spot([x, y, z]); if (q.d > q.r * 1.5) return 0; const e = PI - Math.abs(q.a), on = ss(0.03, 0.1, q.t) * ss(1.0, 0.9, q.t), belly = ss(0.6, 0.66, q.t) * ss(0.97, 0.91, q.t); // a keel down the crest and long cords of sinew; along the belly two lips with a fold between them, where the curtain grows
      return on * q.r * (0.05 * bell(q.a / 0.2) + 0.032 * S(q.a * 7 + 2.2 * S(q.t * 13) + S(q.t * 31)) * ss(0.3, 0.7, Math.abs(q.a))) + belly * (0.06 * bell((e - LIP) / 0.16) - 0.06 * bell((e - LIP * 0.45) / 0.22)); };
    const paint = (p, n, M) => {
      const q = spot(p), m = dapple(q); let s = m * 0.9, gl = 0.6 * m * m; const e = PI - Math.abs(q.a), belly = ss(0.6, 0.66, q.t) * ss(0.97, 0.91, q.t); s *= 1 - 0.8 * belly * bell(e / 0.9);
      for (const l of legs) { const w = M.get(l.id); if (!w) continue; const [t] = online(l.li, p), c = at1(l.li, t), a = Math.atan2(p[0] - c[0], (p[2] - c[2]) * l.pole[2]) - (l.pole[0] ? Math.atan2(l.pole[0], 1) : 0), own = ss(0.2, 0.7, w); s = mix(s, legS(l, t, a), own); gl *= 1 - own; }
      return { s, glow: gl };
    };
    const LAP = k.lod > 1 ? 0.42 : 0.3, jd = norm(sub(np[7], J)), past = p => (p[1] - J[1]) * jd[1] + (p[2] - J[2]) * jd[2];
    pelt(k, F, 0.0695, { runs, steps: [1, 1.9, 3.6], relief, paint, keep: p => { for (const l of legs) { const [t, d] = online(l.li, p); if (d < 0.6 && t > 0.1) return t < CUT + 0.006; } return p[2] > -3 || past(p) > LAP; } });
    for (const l of legs) {
      const fold = (t, c, w) => bell((t - c) / w), rr = (t, a) => { const b = Math.abs(turnTo(a - PI)), f = Math.abs(turnTo(a)), on = ss(CUT + 0.005, CUT + 0.03, t); return rA(t) + on * (
        0.085 * fold(t, 0.334, 0.0165) * bell(f / 0.8) + 0.03 * fold(t, 0.331, 0.02) * bell((b - 1.5) / 0.4) - 0.026 * (fold(t, 0.3105, 0.005) + fold(t, 0.359, 0.005)) * bell(f / 0.9) // knee cap, held between two creases
        + (0.034 * bell((b - 0.44) / 0.17) - 0.02 * bell(b / 0.2)) * (fold(t, 0.27, 0.035) + fold(t, 0.6, 0.05) + fold(t, 0.72, 0.035)) // twin tendons behind each joint, a hollow between them
        + 0.028 * bell(f / 0.22) * ss(0.38, 0.43, t) * ss(0.62, 0.55, t) + 0.055 * bell(b / 0.8) * fold(t, 0.455, 0.05) // shin and calf
        + 0.055 * bell(b / 0.7) * fold(t, 0.668, 0.012) + 0.012 * S(t * 700) * (fold(t, 0.3, 0.03) * bell(b / 1.1) + fold(t, 0.7, 0.024)) // heel, and skin that gathers where it bends
        + 0.004 * S(a * 5 + 9 * S(t * 7 + l.id)) + 0.004 * S(a * 9 + t * 40)); };
      trunk(k, k.lod > 1 ? 54 : k.lod ? 74 : 112, k.lod > 1 ? 17 : k.lod ? 15 : 18, u => l.line(mix(CUT, 1, u)), (u, a) => rr(mix(CUT, 1, u), a), l.pole, (u, a) => { const t = mix(CUT, 1, u); return { region: R.BODY, w: l.w(t), s: legS(l, t, a), ao: 1 - 0.35 * fold(t, 0.359, 0.006) * bell(turnTo(a)) - 0.25 * bell(turnTo(a - PI) / 0.3) * (fold(t, 0.33, 0.02) + fold(t, 0.69, 0.02)) }; });
      // the foot is a root: the trunk flares into five soft buttresses that run out over the mud, no two alike, with a sole that glows as it leaves the water
      const [X, , Z] = l.E, dir = l.n === 'C' ? 0 : PI, rt = Array.from({ length: 5 }, (_, i) => { const q = mr.slice(i * 4 + l.id % 3 * 20, i * 4 + l.id % 3 * 20 + 4); return [(i + 0.36 * (q[0] - 0.5)) / 5 * 2 * PI, 0.5 + 0.26 * q[1] + 0.12 * C(i / 5 * 2 * PI), 0.24 + 0.08 * q[2]]; });
      k.sheet(k.lod > 1 ? 54 : 50, 14, (q, w) => { const a0 = q * 2 * PI, top = w < 0.78, e = top ? w / 0.78 : 1 - (w - 0.78) / 0.22; let L = 0, R1 = 0.2; for (const [c, len, wd] of rt) { const y = bell(turnTo(a0 - c) / (wd * mix(1.7, 0.8, e))); L = Math.max(L, y); R1 = Math.max(R1, 0.2 + (len - 0.2) * y); } const rr = top ? 0.1 + (R1 - 0.1) * Math.pow(e, 1.15) : R1 * e, y = top ? 0.02 + 0.52 * Math.pow(1 - e, 2.3) + 0.1 * L * (1 - e) * ss(0, 0.25, e) + 0.075 * Math.sqrt(Math.max(0, 1 - e ** 4)) : 0.008 + 0.02 * e ** 6, a = a0 + 0.16 * e; return { p: [X - S(a + dir) * rr, y, Z + C(a + dir) * rr], w: l.f, s: top ? clamp(0.16 + 0.62 * L * ss(0.02, 0.75, e) * (0.86 + 0.14 * S(e * 22 + a * 3)), 0, 1) : 0.6, glow: top ? 0 : 0.6 * e, ao: top ? 0.5 + 0.5 * Math.max(L, 1 - e) : 0.8 }; }, { region: R.BELLY, thin: 0 });
    }

    // ---- the face, meshed finer: a calm pale moon hung inside the bell, with a wide quiet mouth
    const H = new Flesh(), at = (x, y, z) => [x, J[1] + y, J[2] + z], ER = 0.18, eye = s => [s * 0.275, -0.42, -0.25], look = s => [s * 0.72, -0.1, -0.68], lids = { top: 0.5, low: 0.5, slant: -0.24, wide: 1.25, s: 0.15, lid: R.BELLY, region: R.BELLY }, hb = { bone: head }, jaw = k.bone('jaw', head, at(0, -0.62, -0.02));
    for (let i = 0; i < 12; i += 4) H.cone(arch[i], arch[i + 4], rad[i], rad[i + 4], { ...bk, k: 0.05, sq: [0.86, 1.08, 1], soft: 0.08 });
    H.cone(J, at(0, -0.12, -0.02), 0.19, 0.24, { ...hb, k: 0.06, soft: 0.1 }).ball(at(0, -0.36, -0.08), [0.41, 0.41, 0.36], { ...hb, k: 0.2, soft: 0.1 }).cone(at(0, -0.5, -0.17), at(0, -0.88, -0.33), 0.28, 0.155, { ...hb, k: 0.16 }).cone(at(0, -0.22, -0.42), at(0, -0.8, -0.43), 0.04, 0.05, { ...hb, k: 0.14 });
    H.cutCone(at(0, -0.7, -0.08), at(0, -1.08, -0.24), 0.11, 0.09, 0.025);
    k.mirror(s => { H.cone(at(s * 0.06, -0.2, -0.42), at(s * 0.4, -0.27, -0.2), 0.04, 0.045, { ...hb, k: 0.14 }); socket(H, at(...eye(s)), ER, look(s), head, lids); H.cutCone(at(s * 0.045, -0.9, -0.51), at(s * 0.085, -0.83, -0.48), 0.013, 0.008, 0.02); });
    // a face like a moon in eclipse: the dark of the neck comes down over the eyes and ends in one soft curve, with a lamp where it rises, and all below is pale
    const moon = p => { const x = Math.abs(p[0]), y = p[1] - J[1], z = p[2] - J[2], edge = -0.62 + 0.13 * bell(x / 0.1) + 0.1 * ss(0.36, 0.56, x) + 0.012 * S(x * 34 + z * 9), cowl = ss(edge - 0.05, edge + 0.05, y), sock = 0, jewel = ss(0.032, 0.014, Math.hypot(x, (y + 0.475) * 0.55)) * ss(-0.3, -0.4, z); return { cowl, sock, jewel, y, z, x }; };
    pelt(k, H, 0.0315, { runs, steps: [1, 1.9, 3.2], keep: p => past(p) < LAP + 0.012, paint: (p, n) => { const m = moon(p); if (m.y > -0.05) return { region: R.BODY, s: m.y > 0.08 ? dapple(spot(p)) : 0, glow: 0 }; const inn = ss(-0.68, -0.74, m.y) * ss(0.1, 0.55, n[2]) * ss(0.115, 0.09, m.x); return { region: R.BELLY, s: 1 - Math.max(m.cowl, 0.85 * m.sock, inn, 0.45 * ss(-0.84, -1.0, m.y)), glow: Math.max(m.jewel, inn * 0.5) }; } });
    k.mirror(s => lidded(k, at(...eye(s)), ER, look(s), head, lids));
    const Q = new Flesh(); Q.cone(at(0, -0.62, 0.0), at(0, -0.93, -0.17), 0.125, 0.092, { bone: jaw, k: 0.08 }).ball(at(0, -0.6, -0.02), [0.15, 0.1, 0.12], { bone: jaw, k: 0.1 }); pelt(k, Q, 0.033, { steps: [1, 1.7, 2.6], paint: (p, n) => { const inn = ss(-0.45, -0.75, n[2]) * ss(-0.66, -0.72, p[1] - J[1]); return { region: R.BELLY, s: 1 - Math.max(inn, 0.45 * ss(-0.84, -1.0, p[1] - J[1])), glow: inn * 0.6 }; } });

    // ---- the bell: five petals. az: which way each faces, 0 is forward. q: its profile, [distance from the neck, height] from root to tip
    const petal = (n, az, W, q, ph) => {
      const d0 = [S(az), -C(az)], prof = u => { const f = Math.min(q.length - 1.0001, u * (q.length - 1)), i = Math.floor(f), t = f - i, g = j => q[clamp(j, 0, q.length - 1)]; return [0, 1].map(a => 0.5 * (2 * g(i)[a] + (g(i + 1)[a] - g(i - 1)[a]) * t + (2 * g(i - 1)[a] - 5 * g(i)[a] + 4 * g(i + 1)[a] - g(i + 2)[a]) * t * t + (3 * g(i)[a] - g(i - 1)[a] - 3 * g(i + 1)[a] + g(i + 2)[a]) * t * t * t)); }, b0 = k.bone('pet' + n + 0, head, at(d0[0] * 0.22, 0.2, d0[1] * 0.22)), m = prof(0.42), b1 = k.bone('pet' + n + 1, b0, at(d0[0] * m[0], m[1], d0[1] * m[0]));
      k.sheet(22, 10, (u, w) => { const x = (w - 0.5) * 2, [R0, y] = prof(u), half = Math.min(1.36, W * (0.55 + 0.45 * ss(0, 0.5, u)) / R0) * Math.pow(1 - Math.pow(u, 2.4), 0.85), a = x * half, e = x * x, frill = S(u * 17 + x * 3 + ph) * e * e * u * 0.07, cup = e * (0.16 * S(PI * u) - 0.1 * u), rr = R0 - cup * 0.6 + frill; return { p: at(S(az + a) * rr, y - cup - 0.02 * bell(x * 9.5) * u + frill * 0.6, -C(az + a) * rr), w: k.along([b0, b1], u), s: u, glow: (0.03 + 0.5 * Math.pow(Math.abs(x), 9)) * ss(0.05, 0.5, u) + 0.4 * Math.pow(u, 9) + 0.12 * bell(x * 7) * S(PI * u) + 0.4 * Math.pow(1 - u, 6) }; }, { region: R.CREST });
    };
    const pl = v.petal, cu = v.curl; petal('T', 0, 0.58, [[0.24, 0.24], [0.42, 0.3], [0.8 * pl, 0.42], [1.16 * pl, 0.36], [1.45 * pl, 0.14], [1.7 * pl, 0.02 + 0.16 * cu]], 0);
    k.mirror((s, n) => { petal(n, s * 1.75, 0.46, [[0.25, 0.22], [0.42, 0.16], [0.74 * pl, 0.12], [1.02 * pl, -0.04], [1.24 * pl, -0.3], [1.4 * pl, -0.5 + 0.14 * cu]], s); petal('B' + n, s * 2.68, 0.6, [[0.25, 0.22], [0.36, 0.0], [0.56, -0.4 * pl], [0.74, -0.9 * pl], [0.92, -1.4 * pl], [1.1 + 0.16 * cu, -1.78 * pl]], s * 2); });

    // ---- the willow curtain: eight hanks that grow out of the fold under the belly, longest in the middle, none in the way of the hind leg
    k.mirror((s, n) => { for (let h = 0; h < 4; h++) {
      const T0 = 0.655, T1 = 0.905, tm = mix(T0, T1, (h + 0.5) / 4), root = (t, e, q = 0.8) => { const i = Math.min(N - 1, Math.floor(t * N)), c = at1(arch, t), T = norm(sub(arch[Math.min(N, i + 2)], arch[Math.max(0, i - 1)])), rr = at1(rad, t) * q; return [s * S(e) * rr * 0.86, c[1] - C(e) * Math.abs(T[2]) * rr * 1.08, c[2] + C(e) * T[1] * rr]; }; // e: how far round from the keel
      const top = root(tm, 0.4), L = [4.9, 5.7, 5.1, 3.7][h] * v.long, pts = [0, 1, 2, 3].map(j => [top[0], top[1] - L * j / 3, top[2]]), par = [chest, body, body, back][h], e = k.spine('str' + n + h, par, pts), o = (s > 0 ? 4 * NS : 0) + h * NS;
      for (let j = 0; j < NS; j++) {
        const [a, b, d, g] = [0, 1, 2, 3].map(q => sr[(o + j) * 4 + q]), t = mix(T0, T1, (h + (j + 0.2 + 0.6 * b) / NS) / 4), q0 = root(t, 0.08 + 0.5 * a, 0.72), len = L * (0.5 + 0.55 * d), big = j % 4 === 1, wd = (big ? 0.085 : 0.036) * (0.85 + 0.35 * g), tw = (g - 0.5) * 6, nl = 7 + Math.floor(g * 6), W0 = share(ids, t); if (k.lod > 1 ? j % 3 !== 1 : k.lod && j % 3 === 2) continue;
        leaf(k, k.lod > 1 ? 46 : k.lod ? 36 : 40, 1, (u0, x) => { const u = 1 - Math.pow(1 - u0, 1.4), q = tw * u + b * 6, m = Math.min(1, k.lod * 0.5), sw = mix(0.42 + 0.58 * Math.abs(S(u * PI * nl)), 0.8, m), ww = (wd * sw * (1 - 0.6 * u) * mix(0.4, 1, ss(0, 0.3, u)) + (0.03 + 0.02 * g) * bell((u - 0.972) / 0.015)) * ss(-0.03, 0.012, u) * [1, 1.5, 2.3][k.lod], sg = x * 2 - 1; return { p: [q0[0] + s * 0.05 * u + sg * ww * C(q) + 0.06 * S(u * 5 + a * 6) * u, q0[1] - len * u, q0[2] + (top[2] - q0[2]) * 0.12 * u + sg * ww * S(q) + 0.06 * S(u * 4 + d * 6) * u], w: u < 0.02 ? W0 : k.along(e, clamp((q0[1] - top[1] + len * u) / L, 0, 1)), s: u + a * 0.77, glow: 0.1 + 0.42 * u + 0.5 * ss(0.93, 0.96, u) }; }, { region: R.FIN, thin: 0.95 });
      }
      k.chain(e, pts[3], { stiff: 0.02, grav: 9, drag: 0, wind: 0.6 });
    } });
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, w2 = 2 * PI, ph = c.phase, br = S(t * 0.55 + c.seed * 9), run = g.run, go = Math.min(1, c.speed * 0.8), side = c.seed > 0.5 ? 1 : -1, rest = m.rest, doze = ss(0.35, 1, rest), still = 1 - 0.8 * m.alert;
    // three beats: the weight moves off each foot just before it lifts
    const lean = go * C(w2 * (ph - 0.9)), dip = go * C(w2 * (ph - 0.2)), sway = m.show * S(t * 0.9);
    p.move('body', 0.3 * lean + 0.25 * sway, 0.06 * br * (1 - rest * 0.6) - rest * 3.3 - m.feed * 2.5 - m.fear * 0.5 + m.call * 0.12, -0.22 * dip); p.turn('body', -0.035 * dip - m.feed * 0.16 - rest * 0.09 + m.call * 0.05 + m.alert * 0.03, 0.03 * S(w2 * (ph - 0.1)) * go, -0.035 * lean - 0.03 * sway);
    p.turn('chest', 0.02 * dip + m.alert * 0.05, -0.03 * lean, 0.02 * lean); p.turn('back', -0.02 * dip - rest * 0.04, 0.02 * lean, 0); p.turn('hip', 0.02 * dip - rest * 0.05, 0.03 * lean, 0);
    // to rest it lets itself down between its own knees, like a tent, until the curtain pools round it
    // to drink or lie down it first steps its feet apart, one after the other, and steps back again when it rises
    g.legs.forEach((l, i) => {
      l.pole0 ??= l.pole; const x = Math.sign(l.tip[0]), low = x ? Math.max(rest, m.feed) : rest, e = ss(0.3 * i, 0.5 + 0.25 * i, low);
      l.pole = low > 0.01 ? [mix(l.pole0[0], x * 1.2, rest), 0, l.pole0[2] * (x ? 1 - 0.35 * rest : 1)] : l.pole0;
      if (low < 0.01 || c.speed > 0.05) { l.off = null; return; }
      if (!l.off) { const q = c.local(l.sw > 0 ? l.now : l.w); l.off = [q[0] - l.tip[0], q[2] - l.tip[2]]; }
      l.w = c.ground(c.world([l.tip[0] * (1 + 0.32 * e) + l.off[0] * (1 - e), 0, l.tip[2] + (x ? -0.25 * m.feed * e : 2.7 * e) + l.off[1] * (1 - e)])); l.sw = 0; l.pitch = 0.3 * S(PI * e); l.now = mad(l.w, c.up, 0.4 * S(PI * e) * c.scale);
    });
    // neck: a slow stalk. up lifts the face out of the arch, down lets it sink to the water
    const up = m.alert * 1.35 + m.call * (2.35 + 0.04 * S(t * 7)) + m.show * 0.95 + m.fear * 0.9 + run * 0.5 - m.ridden * 0.15, dn = m.feed, y = c.look[0] * (1 - doze) + side * doze * 0.5 + 0.07 * S(t * 0.23) * still, x = c.look[1] * 0.5, lag = go * 0.05 * C(w2 * (ph - 0.35)) + 0.02 * S(t * 0.4) * still;
    for (let i = 0; i < 8; i++) p.turn('neck' + i, up * UP[i] + dn * DN[i] + rest * DN[i] * 0.55 + x * (i > 3 ? 0.25 : 0) + (i < 4 ? lag * 0.5 : 0), y * YW[i] - (i ? 0 : 0.03 * lean), 0);
    p.turn('head', -up * 0.82 + x + m.call * 0.55 - lag * 2.5 + dn * 0.1 - doze * 0.1 + 0.05 * S(t * 2.3) * dn, y * 0.1, 0.1 * S(t * 0.37 + c.seed * 5) * still - 0.1 * sway);
    p.turn('jaw', -(m.call * (0.62 + 0.1 * S(t * 7)) + m.feed * 0.22 * (0.5 + 0.5 * S(t * 2.3)) + m.fear * 0.3 + m.show * 0.1 - 0.03 + 0.012 * br), 0, 0);
    // petals: a bell that breathes; pressed shut in alarm and sleep, thrown wide open in call and display
    const shut = Math.max(m.alert * 0.8, m.fear * 0.95, doze) * (1 - m.call), open = (0.03 * br + m.show * (0.62 + 0.08 * S(t * 1.7)) + m.call * (0.95 + 0.06 * S(t * 7)) + run * 0.1) * (1 - shut); p.turn('petT0', open * 0.8 - shut * 0.34 - dn * 0.1 + 0.03 * S(t * 0.8), 0, 0); p.turn('petT1', open * 0.4 - shut * 0.72 + 0.04 * S(t * 0.8 - 0.8) * (1 - shut), 0, 0);
    for (let j = 0; j < 4; j++) { const s = j & 1 ? 1 : -1, low = j > 1, q = open * (low ? 1.75 : 0.62) - shut * (low ? 0.24 : 1.02) + 0.035 * S(t * 0.7 + j), e = open * (low ? 0.6 : 0.4) - shut * (low ? 0.24 : 0.5) + 0.035 * S(t * 0.7 + j - 0.8), cx = low ? -0.88 : -0.18, cz = low ? 0.47 : 0.98; p.turn(PET[j] + 0, q * cx, -s * shut * (low ? 0.2 : 0.35), s * q * cz); p.turn(PET[j] + 1, e * cx, 0, s * e * cz); }
    // the curtain parts round the hind leg at speed, fans out in display, and pools on the ground in sleep
    for (const [n, s] of [['L', -1], ['R', 1]]) for (let i = 0; i < 4; i++) { const b = 'str' + n + i, f = s * (go * 0.1 + run * 0.62 + m.show * (0.62 + 0.1 * S(t * 1.8 - i * 0.9)) + m.call * 0.06 * S(t * 9 + i)); p.turn(b + 0, m.show * 0.16 * (1.5 - i) + rest * (i - 1.5) * -0.1, 0, f + s * rest * 0.16); p.turn(b + 1, 0, 0, s * rest * 0.1); p.turn(b + 2, 0, 0, s * rest * 0.75); }
  }
};
