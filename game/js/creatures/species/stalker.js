// Dusk stalker: a six-limbed hunter that walks on four and holds the other two round its face. They are arms, and they close into a ring
// fringed with long rays: an eclipse it listens with. Its velvet coat is a sunset, gold below and night above, crossed by streaks of light.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const LIE = [-0.24, -0.11, 0.3, 0.31, 0.24, 0.26, 0.23], FLAT = [0.26, 0.58, 0.42, 0.3]; // how each tail bone turns to lie along the ground
const S = Math.sin, C = Math.cos, PI = Math.PI;

// ---- Working on sculpted skin. Shared with wader.js and crystalback.js.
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
// A round limb drawn as a tube, for parts too thin to sculpt at a given cell size. W holds bone weights for every point and is blended between them.
export function cord(k, pts, radii, W, o = {}) {
  if (k.dry) return; const n = k.seg(o.steps || pts.length * 4), sg = Math.max(4, k.seg(o.seg || 9)), m = pts.length - 1, sm = k.smooth(pts, radii, n), st = k.x.p.length / 3, s = o.s || [0, 1]; let ref = [1, 0, 0];
  for (let i = 0; i <= n; i++) { const f = i / n * m, j = Math.min(m - 1, Math.floor(f)), t = f - j, w = new Map(); for (const [a, q] of [[W[j], 1 - t], [W[j + 1], t]]) for (const [b, v] of a) w.set(b, (w.get(b) || 0) + v * q); const T = norm(sub(sm[Math.min(n, i + 1)].p, sm[Math.max(0, i - 1)].p)); ref = norm(mad(ref, T, -(ref[0] * T[0] + ref[1] * T[1] + ref[2] * T[2]))); const B = cross(T, ref); for (let a = 0; a <= sg; a++) { const d = add(mul(ref, C(a / sg * 2 * PI)), mul(B, S(a / sg * 2 * PI))); k.vtx(mad(sm[i].p, d, sm[i].r), d, [...w], { ...o, s: mix(s[0], s[1], i / n), u: i / n, v: a / sg }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < sg; a++) { const q = st + i * (sg + 1) + a; k.x.i.push(q, q + 1, q + sg + 2, q, q + sg + 2, q + sg + 1); }
}
// ---- Painted skin: a sculpture meshed at its own cell size, with markings read from the same fields that shape it, so light sits inside the grooves.
// Nearest place on a line of points: [0..1 along it by point number, distance].
export const online = (L, p) => { let bd = 1e18, bt = 0; const n = L.length - 1; for (let i = 0; i < n; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2], t = clamp((u * x + v * y + w * z) / (x * x + y * y + z * z), 0, 1), d = (u - x * t) ** 2 + (v - y * t) ** 2 + (w - z * t) ** 2; if (d < bd) { bd = d; bt = (i + t) / n; } } return [bt, Math.sqrt(bd)]; };
// Shares a place on a row of bones between them. joint 0: three bones at a time, for spines and tails that bend without steps. joint > 0: only that far either side of each joint, for knees.
export const share = (ids, t, joint = 0) => { const n = ids.length, f = clamp(t, 0, 1) * n; if (joint) { const j = clamp(Math.round(f), 1, n - 1), k = n > 1 ? ss(-joint, joint, f - j) : 0; return n > 1 ? [[ids[j - 1], 1 - k], [ids[j], k]] : [[ids[0], 1]]; } const g = f - 0.5, i = clamp(Math.round(g), 0, n - 1), d = clamp(g - i, -0.5, 0.5), q = j => ids[clamp(j, 0, n - 1)]; return [[q(i), 0.75 - d * d], [q(i + 1), 0.5 * (d + 0.5) ** 2], [q(i - 1), 0.5 * (0.5 - d) ** 2]]; };
const fold = W => { const m = new Map(); for (const [b, v] of W) if (v > 1e-4) m.set(b, (m.get(b) || 0) + v); return [...m]; };
// runs: {number: {ids, line, joint}}: a made-up bone number that stands for a row of real ones. paint(p, n, M): vtx settings, M holds how much each bone number owns the spot.
export function pelt(k, F, h, o) {
  if (k.dry) return; const m = polygonize(F, h * (o.steps || [1, 2, 3.9])[k.lod], k.lod < 2 ? o.relief : null), P = m.pos, N = m.nor, at = new Int32Array(m.n).fill(-1), ok = new Uint8Array(m.n);
  for (let i = 0; i < m.n; i++) ok[i] = !o.keep || o.keep([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]) ? 1 : 0;
  const put = i => {
    if (at[i] >= 0) return at[i]; const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], M = new Map(), W = []; for (let q = 0; q < 4; q++) if (m.bw[i * 4 + q] > 0) M.set(m.bi[i * 4 + q], m.bw[i * 4 + q]);
    for (const [b, w] of M) { const g = o.runs?.[b]; if (g) for (const [c, v] of share(g.ids, online(g.line, p)[0], g.joint)) W.push([c, v * w]); else W.push([b, w]); }
    const a = o.paint(p, n, M); return (at[i] = k.vtx(p, n, fold(W), { thin: m.at[i * 5 + 3], fur: m.at[i * 5 + 4], ...a, ao: m.ao[i] * (a.ao ?? 1) }));
  };
  for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (ok[a] || ok[b] || ok[c]) k.x.i.push(put(a), put(b), put(c)); }
}
// A thin sheet with an exact number of strips across (kit.sheet never uses fewer than three): rays, ribbons, strands. fn(u, x), x from 0 to 1, returns the same as in kit.sheet.
export function leaf(k, n, m, fn, o = {}) {
  if (k.dry) return; const U = k.seg(n), st = k.x.p.length / 3, e = 0.01;
  for (let i = 0; i <= U; i++) { const u = i / U, L = fn(Math.min(1, u + e), 0.5).p, B = fn(Math.max(0, u - e), 0.5).p, T = sub(L, B), l = fn(u, 0), r = fn(u, 1), N = norm(cross(T, sub(r.p, l.p))); for (let j = 0; j <= m; j++) { const x = j / m, q = j === 0 ? l : j === m ? r : fn(u, x); k.vtx(q.p, q.n || N, q.w, { region: R.FIN, thin: 0.95, ...o, ...q, u, v: x }); } }
  for (let i = 0; i < U; i++) for (let j = 0; j < m; j++) { const a = st + i * (m + 1) + j; k.x.i.push(a, a + m + 1, a + m + 2, a, a + m + 2, a + 1); }
}
// A clean round tube for the parts of a sculpture that are only long and thin. at(u): {p, r, w}. It is painted like the rest.
export function hose(k, n, sides, at, paint) {
  if (k.dry) return; const G = Math.max(5, k.seg(sides)), U = k.seg(n), st = k.x.p.length / 3; let ref = [1, 0, 0.01];
  for (let i = 0; i <= U; i++) { const u = i / U, q = at(u), T = norm(sub(at(Math.min(1, u + 0.01)).p, at(Math.max(0, u - 0.01)).p)); ref = norm(mad(ref, T, -(ref[0] * T[0] + ref[1] * T[1] + ref[2] * T[2]))); const B = cross(T, ref); for (let j = 0; j <= G; j++) { const a = j / G * 2 * PI, d = add(mul(ref, C(a)), mul(B, S(a))), p = mad(q.p, d, q.r); k.vtx(p, d, fold(q.w), paint(p, d, u)); } }
  for (let i = 0; i < U; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}
const lerpAt = (L, t) => { const g = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return typeof L[0] === 'number' ? mix(L[i], L[i + 1], g - i) : mix3(L[i], L[i + 1], g - i); };
const bell = x => Math.exp(-x * x), sin01 = t => S(PI * clamp(t, 0, 1));

const FORE = [[0.1, 1.22, -0.4], [0.165, 0.86, -0.64], [0.15, 0.4, -0.3], [0.15, 0, -0.46]];
const BACK = 100, LEG = 110, ARM = 120; // made-up bone numbers: the spine from head to tail, the four legs, the two arms of the ring

export default {
  id: 'stalker', name: 'Dusk stalker', kind: 'walker', height: 2.4, headSize: 0.42, head: 'head', size: [0.88, 1.14], young: 0.5, herd: [1, 3], walk: 1.15, run: 11, voice: 'choir', studioPal: 'verdant', biomes: ['verdant', 'dune', 'lumen'],
  gait: { stride: 2.0, duty: 0.68, lift: 0.2, runDuty: 0.34, runSpeed: 9.5, bounce: 0.016 }, lookLimit: [1.2, 0.7], fur: { len: 0.05, den: 260, shells: 14 },
  build(k, r, P) {
    const v = { ring: r.range(0.94, 1.1), ray: r.range(0.82, 1.2), swirl: r.range(0.5, 1.1), veil: r.range(0.88, 1.15), warm: r(), deep: r.range(0.85, 1.15), beat: r.range(0, 6) }, rr = Array.from({ length: 96 }, () => r());
    // colour: a sunset worn as a coat. Pale gold low on the flanks, rose above it, night along the back, the feet and the mask.
    const heat = c => c[0] - (c[1] + c[2]) / 2, rose0 = [...P.leaf, P.rock[0], P.rock[1]].reduce((a, b) => (heat(b) > heat(a) ? b : a)), rose = mix3(rose0, [0.72, 0.045, 0.1], 0.55), gold = mix3(mix3(P.sand, P.leaf[2], 0.2 + 0.3 * v.warm), [1, 0.4, 0.24], 0.5), night = mix3(mul(P.soil, 0.12), [0.05, 0.007, 0.028], 0.7), pale = mix3(P.sand, [1, 0.85, 0.7], 0.5), glow = rich(mix3(rose0, [1, 0.5, 0.16], 0.5), 1.3, 1.3), beat = { glow, pulse: PULSE.WAVE, pulseSpeed: 0.36 };
    k.skin(R.BODY, { a: night, b: rose, c: pale, pattern: PATTERN.FADE, scale: 5, sharp: 0, rough: 0.82, counter: 0.12, glowAmt: 1.5, ...beat, pulseFreq: 0.5 });
    k.skin(R.BELLY, { a: gold, b: rose, c: pale, pattern: PATTERN.FADE, scale: 5, sharp: 0, rough: 0.82, counter: 0.6, glowAmt: 1.5, ...beat, pulseFreq: 0.5 });
    k.skin(R.HORN, { a: mul(night, 0.6), b: night, c: night, rough: 0.3, counter: 0 });
    k.skin(R.FIN, { a: mix3(gold, pale, 0.3), b: mul(rose, 0.9), c: pale, pattern: PATTERN.FADE, scale: 8, sharp: 0.1, rough: 0.5, thin: 0.95, counter: 0, glowAmt: 1.7, ...beat, pulseFreq: 1.1 });
    k.skin(R.CREST, { a: mix3(gold, rose, 0.35), b: mix3(rose, night, 0.25), c: pale, pattern: PATTERN.FADE, scale: 8, sharp: 0.1, rough: 0.5, thin: 0.95, counter: 0, glowAmt: 1.9, ...beat, glow: rich(mix3(rose0, [1, 0.16, 0.05], 0.6), 1.2, 1.25), pulseFreq: 1.1 });
    k.skin(R.EYE, { a: [1, 0.6, 0.14], b: rich(mix3(rose0, [1, 0.3, 0.04], 0.6), 1.2, 0.8), c: mul(night, 0.4), glow: [1, 0.62, 0.2], glowAmt: 0.75, pattern: 0 }); // a black disc in a burning ring
    const ramp = q => (q < 1 ? { region: R.BELLY, s: clamp(q, 0, 1) } : { region: R.BODY, s: clamp(2 - q, 0, 1) }); // 0 gold, 1 rose, 2 night

    // ---- bones
    const body = k.bone('body', null, [0, 1.41, -0.06]), chest = k.bone('chest', body, [0, 1.35, -0.34]), loin = k.bone('loin', body, [0, 1.38, 0.22]), hip = k.bone('hip', loin, [0, 1.26, 0.48]);
    const np = [[0, 1.3, -0.58], [0, 1.36, -0.78], [0, 1.49, -0.93], [0, 1.6, -1.03]], neck = k.spine('neck', chest, np), J = np[3], head = k.bone('head', neck[2], J);
    const tp = [[0, 1.13, 0.72], [0, 0.98, 1.0], [0, 0.86, 1.32], [0, 0.84, 1.68], [0, 0.93, 2.02], [0, 1.1, 2.33], [0, 1.34, 2.58], [0, 1.62, 2.76]], tail = k.spine('tail', hip, tp);
    const ids = [neck[2], neck[1], neck[0], chest, body, body, loin, hip, ...tail], line0 = [J, np[2], np[1], np[0], [0, 1.35, -0.34], [0, 1.41, -0.06], [0, 1.38, 0.22], [0, 1.26, 0.48], ...tp], rad0 = [0.062, 0.066, 0.08, 0.125, 0.152, 0.126, 0.09, 0.108, 0.082, 0.057, 0.045, 0.038, 0.033, 0.027, 0.02, 0.01];
    const N = 45, sm = k.smooth(line0, rad0, N), back = sm.map(q => q.p), rad = sm.map(q => q.r), runs = { [BACK]: { ids, line: back } }, F = new Flesh(), bk = { bone: BACK }, CUT = 0.62; // from here on the tail is a tube
    for (let i = 0; i < 30; i += 3) F.cone(back[i], back[i + 3], rad[i], rad[i + 3], { ...bk, k: 0.03, sq: i < 26 ? [0.8, 1.08, 1] : [1, 1, 1], soft: 0.04, fur: i < 10 ? 0.55 : i < 26 ? 0.3 : 0.22 });
    F.ball([0, 1.2, -0.42], [0.1, 0.19, 0.24], { ...bk, k: 0.12, tilt: 0.3, soft: 0.05, fur: 0.45 }).ball([0, 1.29, -0.02], [0.095, 0.13, 0.26], { ...bk, k: 0.12, tilt: -0.12, soft: 0.05, fur: 0.3 });

    // ---- legs: four loaded springs, all bent the same way, each ending in three clean toes
    const legs = []; k.mirror((s, n) => {
      const L = [['F', chest, -1, n === 'L' ? 0 : 0.5, n === 'L' ? 0 : 0.12, FORE.map(p => [...p]), [0.094, 0.056, 0.043, 0.037]], ['B', hip, -1, n === 'L' ? 0.25 : 0.75, n === 'L' ? 0.58 : 0.68, [[0.085, 1.2, 0.5], [0.17, 0.85, 0.24], [0.15, 0.44, 0.74], [0.15, 0, 0.58]], [0.116, 0.062, 0.046, 0.039]]];
      for (const [q, par, pole, ph, rp, pt, ra] of L) {
        const [A, B, D, E] = pt.map(p => [p[0] * s, p[1], p[2]]), u = k.bone('up' + q + n, par, A), l = k.bone('lo' + q + n, u, B), f = k.bone('ft' + q + n, l, D), id = LEG + legs.length, b = { bone: id, soft: 0.03 }, mid = add(mix3(A, B, 0.5), [s * 0.014, 0, -0.03 * pole]), calf = add(mix3(B, D, 0.26), [s * 0.006, 0, 0.022 * pole]), heel = [E[0], 0.05, E[2] + 0.02], toe = [], J4 = [A, B, D, E];
        const li = Array.from({ length: 13 }, (_, i) => (i === 12 ? E : mix3(J4[i >> 2], J4[(i >> 2) + 1], (i & 3) / 4))); runs[id] = { ids: [u, l, f], line: li, joint: 0.2 };
        if (q === 'F') F.ball([s * 0.105, 1.18, -0.42], [0.062, 0.16, 0.125], { ...b, k: 0.08, tilt: -0.2, soft: 0.05, fur: 0.3 }); else F.ball([s * 0.094, 1.15, 0.44], [0.07, 0.165, 0.15], { ...b, k: 0.09, tilt: -0.5, soft: 0.05, fur: 0.3 });
        const Q = new Flesh(); F.cone(A, mid, ra[0], ra[0] * 0.76, { ...b, k: 0.06, sq: [0.76, 1, 1.1], fur: 0.3 }).cone(mid, B, ra[0] * 0.76, ra[1], { ...b, k: 0.05, fur: 0.28 });
        for (const T of [F, Q]) T.cone(B, calf, ra[1] * 0.9, ra[1] * 1.02, { ...b, k: 0.03, fur: 0.24 }).cone(calf, D, ra[1] * 1.0, ra[2] * 0.82, { ...b, k: 0.03, fur: 0.2 }); // the shank belongs to both sculptures, which meet in the middle of it
        Q.ball(add(D, [0, 0, 0.006 * pole]), [ra[2] * 0.9, ra[2] * 1.25, ra[2] * 1.12], { ...b, k: 0.03, fur: 0.14 }).cone(D, heel, ra[2] * 0.84, ra[3], { ...b, k: 0.025, fur: 0.12 }).ball([E[0], 0.042, E[2] - 0.012], [0.068, 0.042, 0.084], { ...b, k: 0.03, fur: 0.08 });
        for (const x of [-1, 0, 1]) { const a = x * 0.5, t = [E[0] + S(a) * 0.205, 0.028, E[2] - C(a) * (x ? 0.195 : 0.225)], kn = [mix(E[0], t[0], 0.55), 0.056, mix(E[2], t[2], 0.55)]; toe.push([[E[0] + S(a) * 0.02, 0.046, E[2] - 0.01], kn, t, mad(t, [S(a), 0, -C(a)], 0.016)]); if (k.lod < 2) cord(k, [mad(t, [S(a), 0, -C(a)], 0.004), [t[0] + S(a) * 0.038, 0.034, t[2] - C(a) * 0.038], [t[0] + S(a) * 0.068, 0.007, t[2] - C(a) * 0.066]], [0.0165, 0.0125, 0.0025], [[[f, 1]], [[f, 1]], [[f, 1]]], { region: R.HORN, steps: 5, seg: 7 }); }
        for (const q of toe) cord(k, q, [0.035, 0.035, 0.028, 0.015], [[[f, 1]], [[f, 1]], [[f, 1]], [[f, 1]]], { region: R.BODY, s: [0, 0], fur: 0.04, steps: 8, seg: 10 }); k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole: [s * 0.2, 0, pole], phase: ph, runPhase: rp, heel: 0.75 }); legs.push({ id, s, li, q, Q });
      }
    });

    // ---- the ring: the first pair of limbs never touches the ground. They leave the top of the chest and close round the face like an eclipse.
    const RR = 0.56 * v.ring, TL = 0.24, RT = [0, 1.24, -0.45], RC = add(RT, [0, RR * C(TL), RR * S(TL)]), onRing = (th, q, z = 0) => [S(th) * q, RC[1] + C(th) * q * C(TL) - z * S(TL), RC[2] + C(th) * q * S(TL) + z * C(TL)], TH = [2.92, 2.2, 1.5, 0.8, 0.2], th = t => lerpAt(TH, t), arms = [], ARMCUT = 0.24, KNEE = 0.46;
    k.mirror((s, n) => {
      const e = k.spine('arm' + n, chest, TH.map(a => onRing(s * a, RR))), id = ARM + arms.length, li = Array.from({ length: 33 }, (_, i) => onRing(s * th(i / 32), RR)), ra = li.map((_, i) => mix(0.03, 0.0105, i / 32) + 0.045 * Math.pow(Math.max(0, 1 - i / 11), 1.5));
      runs[id] = { ids: e, line: li }; F.ball(add(li[0], [s * 0.012, -0.01, 0.04]), [0.085, 0.1, 0.11], { bone: BACK, k: 0.08, soft: 0.05, fur: 0.4 }); for (let i = 0; i < 9; i += 2) F.cone(li[i], li[i + 2], ra[i], ra[i + 2], { bone: id, k: i ? 0.01 : 0.07, soft: 0.03, fur: mix(0.34, 0.14, i / 8) });
      arms.push({ id, s, e, li, ra });
    });

    // ---- fields: cloud streaks along the body, a stripe down each limb, the bright inner edge of the ring
    const streaks = [0, 1, 2, 3, 4, 5].map(j => ({ a: 0.42 + j * 0.27 + 0.1 * (rr[j] - 0.5), t0: 0.12 + 0.16 * rr[j + 6] + 0.012 * j, t1: 0.5 + 0.2 * rr[j + 12] - 0.02 * j, w: 0.0125 + 0.006 * rr[j + 18], f: 1.6 + 1.6 * rr[j + 24], p: 6.3 * rr[j + 30] }));
    const slot = Array.from({ length: 129 }, (_, i) => { const z = mix(back[0][2], back[N][2], i / 128); let j = 0; while (j < N - 1 && back[j + 1][2] < z) j++; return j; }), near = p => { const j = slot[Math.round(128 * clamp((p[2] - back[0][2]) / (back[N][2] - back[0][2]), 0, 1))], a = clamp(j - 4, 0, N - 8), q = online(back.slice(a, a + 9), p); return [(a + q[0] * 8) / N, q[1]]; };
    const spot = p => { const [t, d] = near(p), i = Math.min(N - 1, Math.floor(t * N)), c = lerpAt(back, t), T = norm(sub(back[Math.min(N, i + 2)], back[Math.max(0, i - 1)])), y = (p[1] - c[1]) * T[2] - (p[2] - c[2]) * T[1]; return { t, d, a: Math.atan2(Math.abs(p[0]) * 1.25, y), r: lerpAt(rad, t) }; };
    const cloud = q => { let m = 0; for (const l of streaks) { const u = (q.t - l.t0) / (l.t1 - l.t0); if (u <= 0 || u >= 1) continue; const a = l.a * (0.55 + 0.45 * sin01(q.t * 1.5)) + 0.085 * S(q.t * l.f * 6.28 + l.p) + 0.12 * S(q.t * 7 + v.beat), w = l.w * Math.pow(sin01(u), 0.7) * (0.8 + 0.3 * S(u * 9 + l.p)) + 0.002; m = Math.max(m, bell((q.a - a) * q.r / w) * Math.min(1, w / 0.009)); } return m; };
    const stripe = (l, p) => { const [t, d] = online(l.li, p), c = lerpAt(l.li, t), o = sub(p, c), a = Math.abs(Math.atan2(o[2] + 0.22 * d, l.s * o[0])), u = clamp((t - 0.06) / 0.44, 0, 1), w = mix(0.024, 0.01, u); return [t, bell(a * d / w) * Math.pow(sin01(u * 0.97 + 0.015), 0.8) * (0.24 + 0.14 * S(t * 60 + l.li[0][2] * 9))]; };
    const inner = (l, p) => { const [t] = online(l.li, p), c = lerpAt(l.li, t), i = norm(sub(RC, c)), o = sub(p, c), a = Math.atan2(-o[1] * S(TL) + o[2] * C(TL), o[0] * i[0] + o[1] * i[1] + o[2] * i[2]); return [t, bell(a / 0.8) * ss(0.1, 0.3, t) * ss(1.01, 0.95, t)]; };
    const relief = (x, y, z) => { if (y < 1.06 || z < -0.98 || z > 0.72 || x > 0.2 || x < -0.2) return 0; const q = spot([x, y, z]); if (q.d > q.r * 1.6) return 0; const rib = z > -0.3 && z < 0.2 ? 0.0035 * S(z * 74 + q.a * 1.2) * ss(0.7, 1.4, q.a) * ss(2.6, 2.1, q.a) * ss(-0.3, -0.18, z) * ss(0.2, 0.08, z) : 0; return rib - 0.008 * cloud(q); };
    const hide = q => clamp(2 * ss(2.6, 0.45, q.a + 0.16 * S(q.t * 34 + v.beat) * S(q.a * 3)) * v.deep + 1.0 * ss(0.56, 0.8, q.t), 0.08, 2);
    const paint = (p, n, M) => {
      const q = spot(p), g = cloud(q); let c = hide(q), gl = q.d < q.r * 2 ? g : 0;
      for (const l of legs) { const m = M.get(l.id); if (!m) continue; const [t, e] = stripe(l, p), own = ss(0.15, 0.85, m); c = mix(c, 0.8 + 0.3 * l.s * n[0] + 1.3 * ss(0.3, 0.72, t), own); gl = Math.max(gl * (1 - own * 0.8), e * own); }
      for (const l of arms) { const m = M.get(l.id); if (!m) continue; const [t, e] = inner(l, p), own = ss(0.1, 0.8, m); c = mix(c, 1.3 + 0.8 * ss(0.02, 0.2, t), own); gl = mix(gl, e, own); }
      return { ...ramp(clamp(c, 0, 2)), glow: gl * 0.5 + 0.03 * bell((c - 0.95) / 0.5), ao: 1 - 0.3 * g };
    };
    const jd = norm(sub(np[2], J)), past = p => (p[1] - J[1]) * jd[1] + (p[2] - J[2]) * jd[2], LAP = 0.07, nearHead = p => p[2] < -0.86 && p[1] > 1.3 && Math.abs(p[0]) < 0.16; // past: how far behind the head joint
    for (const l of legs) if (k.lod) hose(k, 26, k.lod > 1 ? 17 : 15, u => { const t = mix(KNEE - 0.06, 0.985, u); return { p: lerpAt(l.li, t), r: lerpAt([0.054, 0.056, 0.045, 0.041, 0.04, 0.056], (t - 0.4) / 0.6), w: share(runs[l.id].ids, t, 0.2) }; }, p => ({ ...paint(p, [l.s, 0, 0], new Map([[l.id, 1]])), fur: 0 })); else pelt(k, l.Q, 0.02, { runs, steps: [1, 2], paint, keep: p => online(l.li, p)[0] > KNEE });
    pelt(k, F, 0.0195, { runs, steps: [1, 2.1, 3.6], relief, paint, keep: p => { if (p[1] < 0.8) { const l = legs[(p[0] > 0 ? 2 : 0) + (p[2] > 0.1 ? 1 : 0)]; return online(l.li, p)[0] < KNEE + 0.012; } if (p[2] > 1.05) return online(back, p)[0] < CUT + 0.004; if (nearHead(p)) return past(p) > LAP; for (const l of arms) if (p[0] * l.s > 0.2 && p[1] > 1.15 && p[2] < -0.2) return online(l.li, p)[0] < ARMCUT + 0.005; return true; } });
    hose(k, 40, 12, u => { const t = mix(CUT, 1, u); return { p: lerpAt(back, t), r: lerpAt(rad, t), w: share(ids, t) }; }, p => ({ ...ramp(clamp(hide(spot(p)), 0, 2)), fur: 0.22 }));
    for (const l of arms) hose(k, 44, 14, u => { const t = mix(ARMCUT, 1, u); return { p: lerpAt(l.li, t), r: lerpAt(l.ra, t), w: share(l.e, t) }; }, (p, n, u) => { const [t, e] = inner(l, p); return { ...ramp(clamp(1.3 + 0.8 * ss(0.02, 0.2, t), 0, 2)), glow: e, fur: 0.14 * ss(0.5, 0, u) }; });

    // ---- the face is an eclipse too: a smooth dark shield with a burning edge, two bright eyes and a mouth that only shows when it opens
    const FA = 0.92, cd = [0, -S(FA), -C(FA)], md = [0, C(FA), -S(FA)], fc = [0, J[1] - 0.005, J[2] - 0.1], fa = (x, u, w = 0) => [x, fc[1] + cd[1] * u + md[1] * w, fc[2] + cd[2] * u + md[2] * w], loc = p => { const y = p[1] - fc[1], z = p[2] - fc[2]; return [Math.abs(p[0]), y * cd[1] + z * cd[2], y * md[1] + z * md[2]]; }; // across the face, down it, out of it
    const jaw = k.bone('jaw', head, fa(0, 0.05, -0.03)), H = new Flesh(), hb = { bone: head, soft: 0.02 }, ER = 0.057, eye = s => fa(s * 0.07, 0.0, 0.008), look = s => [s * 0.27, 0.14, -0.95], lids = { top: 0.4, low: 0.42, slant: 0.42, wide: 0.98, s: 0, region: R.BODY, swell: 1.1 };
    for (let i = 0; i < 8; i += 2) H.cone(back[i], back[i + 2], rad[i], rad[i + 2], { ...bk, k: 0.03, sq: [0.8, 1.08, 1], soft: 0.04, fur: 0.55 });
    H.ball(fa(0, -0.006), [0.13, 0.05, 0.142], { ...hb, k: 0.02, tilt: -FA, fur: 0.04 }).ball(fa(0, -0.12, -0.012), [0.074, 0.034, 0.12], { ...hb, k: 0.07, tilt: -FA - 0.16, fur: 0.04 }).ball(fa(0, 0.095, 0.002), [0.088, 0.038, 0.115], { ...hb, k: 0.05, tilt: -FA, fur: 0.04 }).cone(fa(0, -0.1, 0.036), fa(0, 0.12, 0.034), 0.022, 0.014, { ...hb, k: 0.06, fur: 0.04 }).ball(fa(0, -0.02, -0.062), [0.09, 0.07, 0.1], { ...hb, k: 0.03, tilt: -FA, fur: 0.95 });
    H.cone(fa(0, 0.05, -0.034), fa(0, 0.17, -0.02), 0.05, 0.028, { bone: jaw, k: 0.004, soft: 0.01, sq: [1.15, 1, 0.8], fur: 0.1 });
    k.mirror(s => { H.cone(fa(s * 0.024, -0.03, 0.04), fa(s * 0.078, -0.082, 0.018), 0.018, 0.012, { ...hb, k: 0.06, fur: 0.04 }); socket(H, eye(s), ER, look(s), head, lids); });
    pelt(k, H, 0.0098, { runs, steps: [1, 2, 3.6], keep: p => past(p) < LAP + 0.004, paint: p => {
      const [x, u, w] = loc(p), ow = 0.13 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u + 0.01) / (u < -0.01 ? 0.235 : 0.215), 1.9)), 0.62), e = x / Math.max(ow, 0.012), bk2 = -0.05 * ss(-0.08, -0.22, u), front = ss(-0.022, -0.006, w - bk2), edge = bell((w - 0.004 - bk2) / 0.011) * ss(0.74, 0.92, Math.max(e, Math.abs(u + 0.01) / 0.215)), nk = hide(spot(p));
      return { ...ramp(clamp(mix(mix(nk, 0.35, ss(0.03, 0.09, u)), 2, front), 0, 2)), glow: edge }; } });
    k.mirror(s => lidded(k, eye(s), ER, look(s), head, lids));

    // ---- the corona: a scalloped band that never thins out, and long rays that all lean one way like flames in a slipstream
    for (const l of arms) {
      const s = l.s, T0 = 0.15, tt = u => mix(T0, 1, u), w = u => share(l.e, tt(u)), CUP = 0.62, at = (u, d, lift = 0) => { const a = th(clamp(tt(u), 0, 1)) - Math.max(0, tt(u) - 1) * 2.72, q = lerpAt(l.ra, tt(u)) * 0.6 + d; return onRing(s * a, RR + q * C(CUP), q * S(CUP) + lift); }, tall = u => Math.pow(sin01(0.04 + 0.9 * u), 0.75), M0 = 28;
      leaf(k, k.lod > 1 ? 70 : 56, k.lod ? 1 : 2, (u, x) => ({ p: at(u, (0.012 + (0.055 + 0.028 * Math.abs(S(u * M0 * PI))) * tall(u)) * x), w: w(u), s: 0.1 + 0.55 * x, glow: 0.8 * Math.pow(1 - x, 1.3) + 0.12 }));
      for (let i = 0; i < M0; i++) {
        const [a, b, c] = [rr[(i * 3) % 96], rr[(i * 3 + 1) % 96], rr[(i * 3 + 2) % 96]], u = (i + 0.3 + 0.4 * a) / M0, L = (0.17 + 0.07 * b + [0.21, 0.02, 0.1, 0][i % 4]) * tall(u) * v.ray, W = 0.0135 + 0.004 * c; if (k.lod > 1 && i % 2) continue; const lean = v.swirl * (0.55 + 0.3 * c) * 0.62;
        leaf(k, k.lod > 1 ? 10 : 9, k.lod ? 1 : 2, (q, x) => { const wd = W * Math.pow(S(PI * Math.min(0.999, 0.12 + 0.88 * Math.pow(q, 0.8))), 0.75) * (k.lod > 1 ? 2 : 1), au = u + lean * q * q * L, z0 = at(au, 0.02 + L * q, 0.09 * q * q), z1 = at(au + 0.01, 0.02 + L * q, 0.09 * q * q); return { p: mad(z0, norm(sub(z1, z0)), (x - 0.5) * 2 * wd), w: w(u), s: 0.1 + 0.9 * q, glow: 0.75 * Math.pow(1 - q, 0.8) + 0.25 * q * q }; }, { region: R.CREST });
      }
      if (k.lod < 2) for (const [q, d] of [[0.155, 0], [0.12, 0.034], [0.115, -0.03]]) cord(k, [onRing(s * 0.215, RR), onRing(s * (0.2 - q * 0.45), RR + d * 0.75), onRing(s * (0.2 - q), RR + d)], [0.0115, 0.0075, 0.0015], [[[l.e[3], 1]], [[l.e[3], 1]], [[l.e[3], 1]]], { region: R.HORN, steps: 8, seg: 7 }); // three slender fingers that never quite meet the other hand
    }

    // ---- tail: a mane of soft quills grows along the last half and runs out into four ribbons
    k.mirror((s, n) => {
      const l = v.veil, q = [tp[7], [s * 0.06, 1.8 + 0.02 * l, 2.96 + 0.06 * l], [s * 0.12, 1.86, 2.96 + 0.42 * l], [s * 0.17, 1.76, 2.96 + 0.8 * l], [s * 0.2, 1.52 - 0.05 * l, 2.96 + 1.16 * l]], e = k.spine('stream' + n, tail[6], q), g = k.smooth(q, [1, 1, 1, 1, 1], 24).map(x => x.p);
      const ribbon = (len, off, wd, ph) => leaf(k, 28, k.lod ? 1 : 3, (u, x) => { const c = lerpAt(g, u * len), h = (x - 0.5) * 2 * (0.012 + wd * Math.pow(S(PI * Math.pow(Math.min(1, u * 0.97 + 0.03), 1.25)), 0.9)) * (1 - 0.6 * ss(0.94, 1, u)), tw = 0.35 * s + 0.9 * S(u * 3 + ph); return { p: [c[0] + s * off * u + S(tw) * h, c[1] + C(tw) * h - Math.abs(off) * 0.5 * u, c[2] + 0.02 * S(u * 8 + ph) * u], w: u < 0.03 ? tail[6] : share(e, u * len), s: 0.2 + 0.8 * Math.abs(x - 0.5) * 2, glow: 0.12 + 0.6 * u * u + 0.2 * bell((x - 0.5) * 7) }; }, { region: R.CREST }); ribbon(1, 0, 0.062, 0); if (k.lod < 2) ribbon(0.66, 0.1, 0.05, 2);
      leaf(k, 60, k.lod ? 1 : 2, (u, x) => { const t = mix(0.66, 1, u), c = lerpAt(back, t), i = Math.min(N - 1, Math.floor(t * N)), T = norm(sub(back[Math.min(N, i + 2)], back[Math.max(0, i - 1)])), h = x * 0.12 * Math.pow(sin01(0.06 + 0.86 * u), 0.8) * (0.86 + 0.14 * Math.abs(S(u * 15 * PI))), o = norm([s * 0.75, 0.62 * T[2], -0.62 * T[1]]); return { p: add(mad(c, o, lerpAt(rad, t) * 0.7 + h), mul(T, h * 1.1)), w: share(ids, t), s: 0.15 + 0.8 * x, glow: 0.1 + 0.5 * x * x }; });
      k.chain(e, q[4], { stiff: 0.045, grav: 1.2, wind: 0.9, drag: 0.06 });
    });
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, run = g.run, w = g.sway, ph = c.phase * 2 * PI, br = S(t * 1.1 + c.seed * 9), still = 1 - 0.85 * m.alert, walk = Math.min(1, c.speed * 0.9) * (1 - run), rest = m.rest, wake = 1 - rest, side = c.seed > 0.5 ? 1 : -1, flex = run * S(ph), sway = m.show * S(t * 1.3);
    // asleep the springs fold up under it: one foot after another is set further forward with its heel flat on the ground
    g.legs.forEach((l, i) => { l.pole0 ??= l.pole; const s = Math.sign(l.tip[0]), fore = l.tip[2] < 0; l.pitch = l.pitch * wake - (fore ? 1.43 : 1.49) * rest; l.pole = rest > 0.01 ? [mix(l.pole0[0], s * 0.55, rest), 0.35 * rest, l.pole0[2]] : l.pole0; if (rest > 0.01 && c.speed < 0.05) { const e = ss(0.08 + 0.1 * i, 0.5 + 0.1 * i, rest); l.w = c.ground(c.world([l.tip[0] * (1 - 0.12 * e), 0, l.tip[2] - (fore ? 0.2 : 0.38) * e])); l.sw = 0; l.now = mad(l.w, c.up, S(PI * e) * 0.1 * c.scale); } });
    // body: a drawn bow. It breathes, rolls its shoulders at a walk, opens and shuts at a run
    p.move('body', 0, 0.006 * br * still - rest * 1.0 - m.feed * 0.34 - walk * 0.13 - m.fear * 0.2 - m.show * 0.12 + m.alert * 0.02 + run * (0.05 * C(ph) - 0.05), 0.08 * m.show); p.turn('body', -m.feed * 0.24 - run * 0.03 + 0.1 * flex - m.show * 0.06 + m.alert * 0.05 - walk * 0.03, sway * 0.1, 0.02 * w + sway * 0.05);
    p.turn('chest', -0.14 * flex, 0.06 * w * (1 - run), 0.05 * w * walk); p.turn('loin', 0.17 * flex, -0.05 * w + side * rest * 0.06, -0.03 * w); p.turn('hip', 0.21 * flex + rest * 0.02, -0.05 * w + side * rest * 0.08, -0.04 * w);
    // neck and head: the head stays level and still while the body works beneath it
    const up = m.alert * 0.85 + m.call * 0.7 + m.show * 0.55 - m.feed * 1.05 - rest * 0.62 - run * 0.22 - m.fear * 0.42 - walk * 0.34, yaw = c.look[0] * 0.8 * wake + side * rest * 0.75 + 0.05 * S(t * 0.31) * still * wake - 0.06 * w * walk - sway * 0.3;
    p.turn('neck0', up * 0.42, yaw * 0.28, 0); p.turn('neck1', up * 0.36, yaw * 0.34, 0); p.turn('neck2', up * 0.22 + c.look[1] * 0.35, yaw * 0.38, 0);
    p.turn('head', -up * 0.8 + c.look[1] * 0.6 + m.call * 0.62 - m.feed * 0.35 - rest * 0.22 + 0.05 * S(t * 5) * m.feed + 0.04 * run - m.alert * 0.06, c.look[0] * 0.2 + sway * 0.2, sway * -0.2 + m.alert * 0.14 * S(t * 0.43 + c.seed * 7) + side * rest * 0.12); p.turn('jaw', -m.call * (0.22 + 0.08 * S(t * 9)) - m.feed * 0.08 * (0.5 + 0.5 * S(t * 6)));
    // the ring: listens, leans back at speed until it lies over the shoulders, flares to warn, shivers when it sings, and is laid on the ground like a setting sun to sleep on
    const tilt = 0.02 + run * 0.86 + m.fear * 0.3 + walk * 0.16 - m.show * 0.3 + m.call * 0.34 - m.alert * 0.14 - m.feed * 0.32 - rest * 1.78 + 0.02 * br, open = m.show * (0.3 + 0.05 * S(t * 2.6)) + m.call * (0.1 + 0.012 * S(t * 31)) - m.fear * 0.06 + 0.014 * br + rest * 0.12, turn = c.look[0] * 0.22 * wake + 0.05 * S(t * 0.53 + c.seed * 4) * still * wake;
    for (const s of [-1, 1]) { const n = s < 0 ? 'armL' : 'armR'; p.turn(n + 0, tilt, turn, -s * open); p.turn(n + 1, run * 0.1 + m.show * 0.05, 0, -s * (open * 0.35 + 0.02 * S(t * 0.7 + s))); p.turn(n + 2, run * 0.1 + m.show * 0.08, 0, -s * (open * 0.3 - rest * 0.05)); p.turn(n + 3, run * 0.08, 0, -s * open * 0.25); }
    // tail: a slow whip at rest, a rudder at speed, held high in display
    for (let i = 0; i < 7; i++) { const f = i / 6; p.turn('tail' + i, (i ? 0 : -0.58 * flex) + 0.05 * S(t * 0.7 - i * 0.6) * still - (m.show * 0.15 + m.alert * 0.07) + run * (0.035 - 0.02 * S(ph - 0.6 - i * 0.6)) + m.fear * 0.05 + walk * 0.02 + rest * LIE[i], (0.1 * S(t * 0.8 - i * 0.7) * still * (1 - run) - 0.03 * walk * S(ph - i * 0.55)) * wake + (i ? 0 : 0.095 * w * run) + side * rest * 0.32 + m.show * 0.14 * S(t * 1.5 - i * 0.5), 0); }
    for (const n of ['streamL', 'streamR']) for (let i = 0; i < 4; i++) p.turn(n + i, -rest * FLAT[i] - (i ? 0 : m.show * 0.3), 0, 0);
  }
};
