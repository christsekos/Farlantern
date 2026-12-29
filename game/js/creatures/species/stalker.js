// Dusk stalker: a hunter whose whole body is an eye. Two long bows of muscle run from shoulder to hip, one over the other, like an upper and
// a lower lid. Between them hangs a burning iris, seen from either side, with daylight showing through at the corners. A mane of lashes grows
// from the edge of the lid, one dark line is drawn through the whole animal from face to tail, and its pale fawn coat is smoked round the eye
// and marked with ripples that spread from it. The iris is an evening sky with a small sun in it. It hides by shutting its body: asleep it is a thin line of light, and at full speed it blinks with every bound.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, mul, mad, add, sub, cross, norm } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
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
const bell = x => Math.exp(-x * x), sin01 = t => S(PI * clamp(t, 0, 1)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A field drawn on the side view (height y, length z), worked out once on a fine grid so that thousands of skin points can read it.
const chart = (y0, y1, z0, z1, h, fn) => { const ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, G = new Float32Array(ny * nz); for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) G[i * nz + j] = fn(y0 + i * h, z0 + j * h); return (y, z) => { const a = clamp((y - y0) / h, 0, ny - 1.001), b = clamp((z - z0) / h, 0, nz - 1.001), i = Math.floor(a), j = Math.floor(b), e = a - i, f = b - j, q = i * nz + j; return (G[q] * (1 - f) + G[q + 1] * f) * (1 - e) + (G[q + nz] * (1 - f) + G[q + nz + 1] * f) * e; }; };

const UPPER = 100, LOWER = 101, NECK = 102, TAIL = 103, LEG = 110; // made-up bone numbers that stand for rows of real ones
// The eye: LC is its middle, LR its radius, LT how far it bulges to each side.
const LC = [0, 1.47, 0.0], LR = 0.385, LT = 0.155;
// How far each bow bone travels to shut the eye.
const DROP = [0.17, 0.36, 0.35, 0.2], RISE = [0.17, 0.25, 0.18];

export default {
  id: 'stalker', name: 'Dusk stalker', kind: 'walker', height: 2.4, headSize: 0.42, head: 'head', size: [0.88, 1.14], young: 0.5, herd: [1, 3], walk: 1.15, run: 11, voice: 'choir', studioPal: 'verdant', biomes: ['verdant', 'dune', 'lumen'],
  gait: { stride: 1.8, duty: 0.68, lift: 0.2, runDuty: 0.26, runSpeed: 9.5, bounce: 0.016 }, lookLimit: [1.2, 0.7],
  build(k, r, P) {
    const v = { lash: r.range(0.88, 1.14), sweep: r.range(0.85, 1.2), warm: r(), tail: r.range(0.92, 1.1), pupil: r.range(0.85, 1.2), beat: r.range(0, 6), shade: r.range(0.85, 1.25) }, rr = Array.from({ length: 96 }, () => r());
    // ---- colour: a pale fawn coat, smoked round the eye down to a line of kohl; inside, an evening sky: gold, rose, night
    const heat = c => c[0] - (c[1] + c[2]) / 2, hot = [...P.leaf, ...P.rock].reduce((a, b) => (heat(b) > heat(a) ? b : a)), pale0 = mix3(P.sand, mix3([0.66, 0.48, 0.32], [0.6, 0.5, 0.45], v.warm), 0.66), pale = mul(pale0, 0.82), smoke = mix3(mul(P.rock[0], 0.55), mix3([0.13, 0.06, 0.075], [0.15, 0.075, 0.05], v.warm), 0.72), kohl = mix3(mul(P.soil, 0.08), [0.016, 0.008, 0.018], 0.75);
    const sun = rich(mix3([1, 0.66, 0.2], P.leaf[2], 0.18), 1.35, 1.1), dawn = rich(mix3([1, 0.45, 0.16], P.leaf[2], 0.18), 1.2, 0.95), coral = mix3(mix3([0.72, 0.07, 0.1], [0.55, 0.05, 0.2], v.warm), P.leaf[1], 0.12), dusk = mix3([0.016, 0.012, 0.1], P.sea[0], 0.2), lilac = mix3(rich([0.6, 0.16, 0.75], 1.2, 0.9), P.glow || P.leaf[2], 0.12), blush = rich(mix3([1, 0.42, 0.14], P.leaf[2], 0.15), 1.3, 1.1), wave = { pulse: PULSE.WAVE, pulseSpeed: 0.2, pulseFreq: 0.9 };
    k.skin(R.BODY, { a: pale, b: kohl, c: smoke, pattern: PATTERN.FADE, scale: 5, sharp: 0, rough: 0.72, counter: 0.12, bump: BUMP.WRINKLES, bumpScale: 34, bumpAmt: 0.22, glow: rich(mix3(blush, lilac, 0.3), 1.1, 0.8), glowAmt: 0.55 });
    k.skin(R.GLOW, { a: sun, b: rich([1, 0.42, 0.1], 1.2, 1), c: sun, pattern: PATTERN.FADE, scale: 9, sharp: 0.1, rough: 0.5, thin: 0.2, counter: 0, glow: rich(sun, 1.3, 1.1), glowAmt: 2.9 });
    k.skin(R.FIN, { a: mix3(sun, dawn, 0.45), b: coral, c: dawn, pattern: PATTERN.FADE, scale: 9, sharp: 0.1, rough: 0.34, thin: 0.75, counter: 0, glow: blush, glowAmt: 1.1, ...wave });
    k.skin(R.CREST, { a: coral, b: dusk, c: coral, pattern: PATTERN.FADE, scale: 9, sharp: 0.1, rough: 0.34, thin: 0.75, counter: 0, glow: lilac, glowAmt: 1.2, ...wave });
    k.skin(R.HORN, { a: kohl, b: mix3(smoke, kohl, 0.35), c: kohl, pattern: PATTERN.FADE, scale: 4, sharp: 0.1, rough: 0.42, counter: 0, glow: lilac, glowAmt: 1.2, ...wave }); // lashes and claws
    k.skin(R.SHELL, { a: mul(kohl, 0.5), b: mul(dusk, 0.4), c: kohl, rough: 0.92, counter: 0, glow: sun, glowAmt: 1.3, ...wave }); // the pupil
    k.skin(R.EYE, { a: sun, b: mix3(coral, dusk, 0.2), c: mul(kohl, 0.5), glow: sun, glowAmt: 0.3, pattern: 0 });
    const ramp = q => ({ region: R.BODY, s: 1 - Math.pow(1 - clamp(q, 0, 2) / 2, 1.9) }); // 0 pale, 1 smoke, 2 kohl

    // ---- the two bows, the neck and the tail
    const N = 36, line = (pts, rad) => { const s = k.smooth(pts, rad, N); return { p: s.map(q => q.p), r: s.map(q => q.r) }; };
    const U = line([[0, 1.3, -0.68], [0, 1.53, -0.56], [0, 1.79, -0.33], [0, 1.925, -0.03], [0, 1.88, 0.28], [0, 1.72, 0.56], [0, 1.51, 0.78]], [0.14, 0.118, 0.098, 0.092, 0.096, 0.115, 0.14]), W = line([[0, 1.24, -0.66], [0, 1.125, -0.45], [0, 1.055, -0.2], [0, 1.045, 0.08], [0, 1.115, 0.35], [0, 1.27, 0.6], [0, 1.47, 0.78]], [0.13, 0.092, 0.072, 0.065, 0.068, 0.09, 0.13]);
    const np = [[0, 1.3, -0.8], [0, 1.33, -1.03], [0, 1.4, -1.24], [0, 1.49, -1.43], [0, 1.56, -1.63]], J = np[4], NL = line(np, [0.135, 0.1, 0.08, 0.068, 0.062]), tq = [[0, 0], [0.05, 0.25], [0.13, 0.55], [0.25, 0.86], [0.42, 1.14], [0.64, 1.38], [0.92, 1.56]], tp = tq.map(q => [0, 1.5 + q[0] * v.tail, 0.9 + q[1] * v.tail]), TL = line(tp, [0.105, 0.076, 0.058, 0.046, 0.036, 0.025, 0.007]);
    const body = k.bone('body', null, [0, 1.45, 0]), chest = k.bone('chest', body, [0, 1.3, -0.62]), hip = k.bone('hip', body, [0, 1.46, 0.72]), mid = (L, n) => Array.from({ length: n }, (_, i) => lerpAt(L.p, (i + 1.5) / (n + 2)));
    const ub = mid(U, 4).map((p, i) => k.bone('up' + i, body, p)), lb = mid(W, 3).map((p, i) => k.bone('low' + i, body, p)), [pf, pb, sb] = [[0, -0.05], [0, 0.05], [0.052, 0]].map(([y, z], i) => ['L', 'R'].map(n => k.bone(['irisF', 'irisB', 'sun'][i] + n, body, [0, LC[1] + y, LC[2] + z])));
    const neck = k.spine('neck', chest, np), head = k.bone('head', neck[3], J), tail = k.spine('tail', hip, tp), lashB = [-1, 1].map(s => [0, 1, 2].map(i => k.bone((s < 0 ? 'lashL' : 'lashR') + i, ub[[0, 1, 3][i]], add(lerpAt(U.p, [0.28, 0.5, 0.74][i]), [s * 0.09, -0.04, 0]))));
    const uIds = [chest, ...ub, hip], lIds = [chest, ...lb, hip], nIds = [chest, ...neck], tIds = [hip, ...tail], runs = { [UPPER]: { ids: uIds, line: U.p }, [LOWER]: { ids: lIds, line: W.p }, [NECK]: { ids: nIds, line: NL.p }, [TAIL]: { ids: tIds, line: TL.p } }, F = new Flesh();
    for (let i = 0; i < N; i += 2) { const lid = sin01(i / N); const tight = i ? 0.006 : 0.1; F.cone(U.p[i], U.p[i + 2], U.r[i], U.r[i + 2], { bone: UPPER, k: tight, sq: [1.12 + 0.2 * lid, 1, 1], soft: 0.03 }).cone(W.p[i], W.p[i + 2], W.r[i], W.r[i + 2], { bone: LOWER, k: tight, sq: [1.05 + 0.3 * lid, 1, 1], soft: 0.03 }).cone(NL.p[i], NL.p[i + 2], NL.r[i], NL.r[i + 2], { bone: NECK, k: tight, sq: [0.86, 1.05, 1], soft: 0.03 }); if (i < 22) F.cone(TL.p[i], TL.p[i + 2], TL.r[i], TL.r[i + 2], { bone: TAIL, k: tight, soft: 0.03 }); }
    // the ridge of the back, and the two masses that the bows are tied to
    for (let i = 5; i < 33; i += 2) F.cone(add(U.p[i], [0, U.r[i] * 0.62, 0]), add(U.p[i + 2], [0, U.r[i + 2] * 0.62, 0]), 0.05, 0.05, { bone: UPPER, k: 0.004, soft: 0.03 });
    F.ball([0, 1.23, -0.7], [0.145, 0.235, 0.19], { bone: chest, k: 0.12, soft: 0.05, tilt: 0.35 }).ball([0, 1.05, -0.64], [0.095, 0.13, 0.19], { bone: chest, k: 0.12, soft: 0.05, tilt: 0.3 }).ball([0, 1.47, 0.8], [0.13, 0.145, 0.18], { bone: hip, k: 0.1, soft: 0.05 });

    // ---- legs
    const legs = []; k.mirror((s, n) => {
      const L = [['F', chest, 1, n === 'L' ? 0 : 0.5, n === 'L' ? 0 : 0.12, [[0.115, 1.22, -0.68], [0.165, 0.8, -0.52], [0.15, 0.33, -0.73], [0.15, 0, -0.84]], [0.104, 0.058, 0.038, 0.036]], ['B', hip, -1, n === 'L' ? 0.25 : 0.75, n === 'L' ? 0.58 : 0.68, [[0.11, 1.4, 0.76], [0.19, 0.92, 0.5], [0.155, 0.47, 0.96], [0.155, 0, 0.82]], [0.14, 0.07, 0.041, 0.037]]];
      for (const [q, par, pole, ph, rp, pt, r0] of L) {
        const ra = k.lod > 1 ? r0.map(x => Math.max(x, 0.05)) : r0;
        const [A, B, D, E] = pt.map(p => [p[0] * s, p[1], p[2]]), u = k.bone('leg' + q + n, par, A), l = k.bone('shin' + q + n, u, B), f = k.bone('foot' + q + n, l, D), id = LEG + legs.length, b = { bone: id, soft: 0.03 }, J4 = [A, B, D, E], li = Array.from({ length: 13 }, (_, i) => (i === 12 ? E : mix3(J4[i >> 2], J4[(i >> 2) + 1], (i & 3) / 4))), Q = new Flesh(), on = (t, x, y, z) => add(lerpAt(J4, t), [s * x, y, z]);
        runs[id] = { ids: [u, l, f], line: li, joint: 0.2 };
        if (q === 'F') { F.ball([s * 0.098, 1.3, -0.65], [0.05, 0.2, 0.095], { bone: chest, k: 0.07, soft: 0.05, tilt: 0.35 }).ball(on(0.1, 0.012, -0.02, -0.05), [0.052, 0.14, 0.06], { ...b, k: 0.06, tilt: -0.3 }).ball(on(0.13, 0.008, 0, 0.055), [0.046, 0.15, 0.06], { ...b, k: 0.05, tilt: -0.35 }); }
        else { F.ball([s * 0.085, 1.42, 0.8], [0.072, 0.19, 0.17], { bone: hip, k: 0.09, soft: 0.05, tilt: -0.4 }).ball(on(0.13, 0.012, 0, -0.05), [0.06, 0.2, 0.085], { ...b, k: 0.06, tilt: 0.5 }).ball(on(0.15, 0.0, -0.01, 0.085), [0.05, 0.19, 0.07], { ...b, k: 0.05, tilt: 0.42 }); }
        F.cone(A, mix3(A, B, 0.5), ra[0] * 0.86, mix(ra[0], ra[1], 0.55), { ...b, k: 0.06, sq: [0.82, 1, 1.05] }).cone(mix3(A, B, 0.5), B, mix(ra[0], ra[1], 0.55), ra[1], { ...b, k: 0.04 });
        for (const T of [F, Q]) T.cone(B, on(0.45, 0.004, 0, -0.012 * pole), ra[1] * 0.92, ra[1] * 0.92, { ...b, k: 0.03 }).cone(on(0.45, 0.004, 0, -0.012 * pole), D, ra[1] * 0.9, ra[2] * 0.86, { ...b, k: 0.03 }).ball(on(0.42, 0.006, 0, 0.03 * (q === 'F' ? -0.6 : 1)), [ra[1] * 0.75, 0.125, ra[1] * 0.85], { ...b, k: 0.035, tilt: q === 'F' ? 0.42 : -0.79 });
        if (q === 'B') Q.cone(on(0.46, 0, 0, 0.06), [D[0], D[1] + 0.03, D[2] + 0.035], 0.016, 0.02, { ...b, k: 0.03 }); // the long tendon that stands clear of the shin
        Q.ball(add(D, [0, 0.005, q === 'B' ? 0.016 : -0.004]), [ra[2] * 0.98, ra[2] * 1.35, ra[2] * 1.15], { ...b, k: 0.03 }).cone(D, [E[0], 0.075, E[2] + 0.03], ra[2] * 0.86, ra[3], { ...b, k: 0.025 }).ball([E[0], 0.052, E[2]], [0.052, 0.045, 0.07], { ...b, k: 0.03 });
        // the foot: three long soft toes that spread as the weight comes on
        for (const x of [-1, 0, 1]) { const a = x * 0.46, dx = S(a), dz = -C(a), L0 = x ? 0.15 : 0.175, at = (d, y) => [E[0] + dx * d, y, E[2] + dz * d]; Q.cone(at(0.02, 0.055), at(L0 * 0.62, 0.052), 0.034, 0.027, { ...b, k: 0.02 }).cone(at(L0 * 0.62, 0.05), at(L0, 0.028), 0.027, 0.028, { ...b, k: 0.012 }); if (k.lod < 2) cord(k, [at(L0 + 0.012, 0.038), at(L0 + 0.045, 0.034), at(L0 + 0.072, 0.008)], [0.0145, 0.011, 0.002], [[[f, 1]], [[f, 1]], [[f, 1]]], { region: R.HORN, s: [0, 0.3], steps: 5, seg: 7 }); }
        k.leg({ upper: u, lower: l, foot: f, tip: [E[0], 0, E[2]], pole: [s * 0.2, 0, pole], phase: ph, runPhase: rp, heel: 0.75 }); legs.push({ id, s, li, q, Q });
      }
    });

    // ---- the drawing: how far each place on the side view lies from the rim of the eye and from the one line that runs through the animal
    const rimU = U.p.map((p, i) => { const d = sub(LC, p), l = Math.hypot(d[1], d[2]); return [p[1] + d[1] / l * U.r[i] * 0.86, p[2] + d[2] / l * U.r[i] * 0.86]; }), rimL = W.p.map((p, i) => { const d = sub(LC, p), l = Math.hypot(d[1], d[2]); return [p[1] + d[1] / l * W.r[i] * 0.86, p[2] + d[2] / l * W.r[i] * 0.86]; }), corner = (A, B) => { const a = [], b = []; for (let i = 0; i <= N; i++) if (A[i][0] - B[Math.min(N, i)][0] > 0.02) { a.push(A[i]); b.push(B[i]); } return [a, b]; }, [RU, RL] = corner(rimU, rimL);
    const near2 = (L, y, z) => { let bd = 1e9; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], u = b[0] - a[0], w = b[1] - a[1], t = clamp(((y - a[0]) * u + (z - a[1]) * w) / (u * u + w * w || 1), 0, 1), d = (y - a[0] - u * t) ** 2 + (z - a[1] - w * t) ** 2; if (d < bd) bd = d; } return Math.sqrt(bd); };
    const at2 = (L, z) => { for (let i = 0; i < L.length - 1; i++) if (L[i][1] <= z && L[i + 1][1] >= z) return mix(L[i][0], L[i + 1][0], (z - L[i][1]) / (L[i + 1][1] - L[i][1] || 1)); return null; }, ends = [mix3([0, ...RU[0]], [0, ...RL[0]], 0.5), mix3([0, ...RU[RU.length - 1]], [0, ...RL[RL.length - 1]], 0.5)];
    const rimAt = k.dry ? null : chart(0.4, 2.15, -1.3, 1.35, 0.0125, (y, z) => { const u = at2(RU, z), w = at2(RL, z); if (u !== null && w !== null && y < u && y > w) return 0; return Math.min(near2(RU, y, z), near2(RL, y, z)); });
    // the line leaves the front corner along the side of the neck, and the back corner along the tail, which it swallows
    const flick = [[ends[1][1], ends[1][2]], [1.5, 0.88], ...TL.p.slice(4, 20).map(p => [p[1], p[2]])], lead = [[ends[0][1], ends[0][2]], [1.31, -0.7], ...NL.p.slice(4).map(p => [p[1] + 0.012, p[2]])];
    const tone = (d, w0, w1) => 2 * Math.pow(1 - ss(0, 1, (d - w0) / w1), 1.15);
    const hide = p => {
      const y = p[1], z = p[2]; let c = 0;
      if (z > -1.3 && z < 1.35 && y > 0.4) { const d = rimAt(y, z) + 0.012 * S(z * 21 + v.beat) * S(y * 17); c = tone(d, 0.012, 0.21 * v.shade); for (let i = 0; i < 7; i++) c += (0.95 - 0.1 * i) * bell((d - 0.16 - i * 0.072) / (0.0165 - 0.001 * i)) * ss(-0.5, 0.35, S(z * 8 + y * 6 + i * 2.4 + v.beat) + 0.5 * S(z * 19 - y * 13 + i)) * ss(0.02, 0.07, Math.abs(p[0])); }
      if (z > 0.5) { const t = clamp((z - 0.9) / 1.0, 0, 1); c = Math.max(c, tone(near2(flick, y, z), mix(0.02, 0.05, t), 0.09), 2 * ss(0.12, 0.62, t)); }
      if (z < -0.45 && y > 1.05) c = Math.max(c, tone(near2(lead, y, z), [0.007, 0.012, 0.03][k.lod], [0.05, 0.055, 0.07][k.lod]) * ss(0.02, 0.045, Math.abs(p[0])));
      return c;
    };
    const relief = (x, y, z) => { // the crease of the lid, fine folds beside it, ribs under the skin of the chest
      if (z < -0.9 || z > 1 || y < 0.95) return 0; const d = rimAt(y, z); if (d > 0.2) return 0; const on = sin01((z + 0.62) / 1.34) * ss(0.03, 0.06, Math.abs(x)); return on * ((y > 1.45 ? -0.0085 * bell((d - 0.062) / 0.0085) - 0.005 * bell((d - 0.094) / 0.007) : -0.006 * bell((d - 0.05) / 0.008)) + 0.004 * bell((d - 0.02) / 0.014));
    };
    const paint = (p, n, M) => {
      let c = hide(p), gl = 0; const d = p[2] > -1 && p[2] < 1.15 && p[1] > 0.85 ? rimAt(p[1], p[2]) : 1;
      for (const l of legs) { const m = M.get(l.id); if (!m) continue; const [t] = online(l.li, p), o = sub(p, lerpAt(l.li, t)), a = Math.atan2(o[0] * l.s, -o[2]), own = ss(0.15, 0.85, m), tear = bell(a / mix(0.35, 0.8, t)) * ss(0.02, 0.2, t) * 1.25; c = mix(c, Math.max(tear, 2 * ss(0.42, 0.78, t + 0.04 * S(a * 2 + t * 9)), c * (1 - ss(0.3, 0.5, t))), own); }
      gl = 0.004 * bell(d / 0.03) * ss(0.1, -0.5, n[1] * Math.sign(p[1] - LC[1])); return { ...ramp(clamp(c, 0, 2)), glow: gl };
    };
    const jd = norm(sub(np[3], J)), past = p => (p[1] - J[1]) * jd[1] + (p[2] - J[2]) * jd[2], LAP = 0.06, front = p => p[2] < -1.3, KNEE = 0.43;
    pelt(k, F, 0.022, { runs, steps: [1, 2.08, 3.9], relief, paint, keep: p => { if (front(p)) return past(p) > LAP; if (p[1] < 0.95) { const l = legs[(p[0] > 0 ? 2 : 0) + (p[2] > 0 ? 1 : 0)]; return online(l.li, p)[0] < KNEE + 0.012; } if (p[2] > (k.lod > 1 ? 0.95 : 1.3)) return online(TL.p, p)[0] < (k.lod > 1 ? 0.24 : 0.5); return true; } });
    for (const l of legs) pelt(k, l.Q, 0.0188, { runs, steps: [1, 2, 3.2], paint, keep: p => online(l.li, p)[0] > KNEE });
    hose(k, 40, 11, u => { const t = mix(k.lod > 1 ? 0.2 : 0.485, 1, u); return { p: lerpAt(TL.p, t), r: lerpAt(TL.r, t) * (k.lod > 1 ? 1.04 : 1), w: share(tIds, t) }; }, () => ({ ...ramp(2), glow: 0 }));

    // ---- the iris: a lens hung between the lids. It is tied to both of them, so when they shut it narrows to a slit and never tears.
    const tOf = (L, z) => { let i = 0; while (i < N - 1 && L.p[i + 1][2] < z) i++; return clamp((i + clamp((z - L.p[i][2]) / (L.p[i + 1][2] - L.p[i][2]), 0, 1)) / N, 0, 1); }, dome = q => LT * Math.pow(Math.max(0, 1 - q * q), 0.6);
    const tie = (y, z, s) => { const side = s > 0 ? 1 : 0; const h = clamp((y - LC[1]) / LR, -1, 1), H = Math.abs(h), g = ss(-0.3, 0.3, (z - LC[2]) / LR); return [...share(h > 0 ? uIds : lIds, tOf(h > 0 ? U : W, z)).map(([b, w]) => [b, w * H]), [pf[side], (1 - H) * (1 - g)], [pb[side], (1 - H) * g]].filter(e => e[1] > 1e-4); };
    const RP = 0.158 * v.pupil, slit = a => RP * (1 + 0.02 * S(a * 13 + v.beat)), NF = 30, seg = k.lod > 1 ? 64 : 92;
    k.mirror(s => {
      // the iris is an evening sky: gold low down, then rose, then night at the top and round the rim. chi runs 0 (gold) to 1 (night); two sheets meet where it is a half.
      const chi = (q, a) => 0.1 + 0.62 * q + 0.27 * C(a) * (0.35 + 0.65 * q), turn = a => { let lo = 0, hi = 1; if (chi(1, a) < 0.5) return 0.985; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (chi(m, a) < 0.5) lo = m; else hi = m; } return Math.max(0.03, lo); };
      const ring = (inner, nq, region) => k.sheet(seg, nq, (u, w) => { const a = u * 2 * PI, h = turn(a), q = inner ? h * w : mix(h, 1.02, w), rho = mix(slit(a), LR, q), fib = Math.pow(Math.abs(C(a * NF / 2 + 0.7 * S(q * 6 + v.beat) + 0.35 * S(a * 5))), 0.8), y = LC[1] + C(a) * rho, z = LC[2] + S(a) * rho, x = dome(rho / LR) + 0.012 * (fib - 0.5) * sin01(q * 0.96 + 0.04) + 0.012 * bell((q - 0.26) / 0.09) - 0.014 * bell(q / 0.07), e = chi(q, a) + 0.16 * (0.5 - fib) * sin01(q);
        return { p: [s * x, y, z], w: tie(y, z, s), s: inner ? clamp(e * 2, 0, 1) : clamp(e * 2 - 1, 0, 1), glow: Math.max(0, (0.04 + 0.42 * fib * fib + 0.4 * bell((q - 0.04) / 0.07)) * mix(1, inner ? 0.62 : 0.34, inner ? clamp(e * 2, 0, 1) : 1) * (1 - 0.8 * ss(0.6, 1, e))), ao: (0.5 + 0.5 * fib) * mix(1, 0.3, ss(0.72, 1, q)) }; }, { region, thin: 0.7 });
      ring(true, 6, R.FIN); ring(false, 7, R.CREST);
      k.sheet(k.lod > 1 ? 40 : 46, 4, (u, w) => { const a = u * 2 * PI, rho = slit(a) * 1.04 * w, y = LC[1] + C(a) * rho, z = LC[2] + S(a) * rho; return { p: [s * (dome(rho / LR) - 0.004 - 0.008 * w * w * w), y, z], w: tie(y, z, s), s: w, ao: 0.25, glow: 0 }; }, { region: R.SHELL, thin: 0 });
      // a small sun crosses the pupil. It sinks to the middle when the animal is alert, a ring of night round a disc of gold, and climbs away as the eye opens wide.
      const sy = LC[1] + 0.052; k.sheet(k.lod > 1 ? 40 : 48, 4, (u, w) => { const a = u * 2 * PI, rr = RP * 0.66 * (w + 0.035 * w * w * Math.abs(C(a * 12))), y = sy + C(a) * rr, z = LC[2] + S(a) * rr, d = Math.hypot(y - LC[1], z - LC[2]); return { p: [s * (dome(d / LR) + 0.009 + 0.006 * Math.sqrt(1 - w * w * 0.96) - 0.016 * w ** 8), y, z], w: sb[s > 0 ? 1 : 0], s: Math.pow(w, 1.6), glow: 0.42 - 0.3 * w * w }; }, { region: R.GLOW, thin: 0.4 });
      // ripples: thin ribs that stand round the iris in the open corners and are tied to both lids like it
      for (const [d, side, th] of [[0.055, -1, 0.009], [0.055, 1, 0.009], [0.115, 1, 0.0075]]) if (k.lod < 2) hose(k, 18, 6, u => { const a = side * (PI / 2 + (u - 0.5) * 1.75), y = LC[1] + C(a) * (LR + d), z = LC[2] + S(a) * (LR + d); return { p: [s * (0.03 + 0.035 * S(u * PI)), y, z], r: th, w: tie(y, z, s) }; }, (p, n, u) => ({ region: R.CREST, s: 0.75, glow: 0.35 * sin01(u), thin: 0 }));
    });

    // ---- lashes: rooted along the edge of the lids, they run out to the side and curl up over the back, longest at the outer corner
    const lash = (n, at, W0, w, o = {}) => leaf(k, n, k.lod ? 1 : 2, (u, x) => { const q = at(u), T = norm(sub(at(Math.min(1, u + 0.02)), at(Math.max(0, u - 0.02)))), B = norm(cross(T, o.face || [0, 0.25, 1])), h = (x - 0.5) * 2, wd = W0 * (0.05 + 0.95 * Math.pow(1 - u, 0.75)) * (0.5 + 0.5 * ss(0, 0.12, u)) * [1, 1.5, 2.6][k.lod]; return { p: add(mad(q, B, h * wd), mul(cross(B, T), wd * 0.45 * h * h)), w, s: mix(o.s0 ?? 0, o.s1 ?? 0.9, u), glow: 0 }; }, { region: R.HORN, thin: 0.35 });
    k.mirror((s, n) => {
      const B = lashB[s < 0 ? 0 : 1], NL2 = k.lod > 1 ? 11 : 23, hold = t => { const g = clamp((t - 0.28) / 0.23, 0, 1.9999), i = Math.floor(g), e = ss(0, 1, g - i); return [[B[i], 1 - e], [B[i + 1], e]].filter(q => q[1] > 1e-3); };
      for (let i = 0; i < NL2; i++) {
        const f = i / (NL2 - 1), [a, b, c] = [rr[(i * 3) % 96], rr[(i * 3 + 1) % 96], rr[(i * 3 + 2) % 96]], t = mix(0.17, 0.88, f), p = lerpAt(U.p, t), rad = lerpAt(U.r, t), L = v.lash * (0.2 + 0.72 * Math.pow(f, 1.1) - 0.24 * ss(0.86, 1, f)) * (0.9 + 0.2 * a), sw = (0.25 + 0.95 * f + 0.14 * (b - 0.5)) * v.sweep, root = [s * rad * 1.1, p[1] - rad * 0.4, p[2]];
        lash(11, q => add(root, [s * L * (0.6 * q - 0.3 * q * q) - s * 0.02 * (1 - q), L * (0.02 * q + 0.7 * q * q - 0.12 * q * q * q), L * sw * (0.5 * q + 0.4 * q * q)]), 0.017 + 0.006 * c, hold(t));
      }
      const NB = k.lod > 1 ? 0 : 14; for (let i = 0; i < NB; i++) { const f = i / (NB - 1), a = rr[48 + i * 2], t = mix(0.22, 0.84, f), p = lerpAt(W.p, t), rad = lerpAt(W.r, t), L = 0.1 + 0.17 * f + 0.05 * a, root = [s * rad * 1.12, p[1] + rad * 0.3, p[2]]; lash(7, q => add(root, [s * L * (0.6 * q - 0.2 * q * q) - s * 0.015 * (1 - q), -L * (0.1 * q + 0.6 * q * q), L * (0.35 + 0.6 * f) * q]), 0.011, k.along(lIds, t)); }
    });
    // the tail ends in a plume of the same lashes, laid like the last flick of a brush
    { const NP = k.lod > 1 ? 9 : 19; for (const sd of [1, -1]) for (let i = 0; i < NP; i++) { const f = i / (NP - 1), a = rr[(i * 5 + (sd > 0 ? 0 : 40)) % 96], t = mix(0.5, 0.985, f), c = lerpAt(TL.p, t), T = norm(sub(lerpAt(TL.p, Math.min(1, t + 0.03)), lerpAt(TL.p, t - 0.03))), o = [0, T[2] * sd, -T[1] * sd], L = v.tail * (sd > 0 ? 0.2 : 0.42) * Math.pow(sin01(0.1 + 0.8 * f), 0.7) * (0.88 + 0.24 * a) + 0.16 * f; lash(9, q => add(c, add(mul(T, L * (0.62 * q + 0.42 * q * q)), add(mul(o, L * (0.62 * q - 0.3 * q * q)), [(i % 2 ? 1 : -1) * 0.035 * q, 0, 0]))), 0.018, share(tIds, t), { face: [1, 0, 0], s1: 1 }); } }

    // ---- the head: a long smooth wedge, drawn with the same line as the body
    const FA = 0.3, fd = [0, -S(FA), -C(FA)], fu = [0, C(FA), -S(FA)], fa = (x, u, w = 0) => [x, J[1] + fd[1] * u + fu[1] * w, J[2] + fd[2] * u + fu[2] * w], loc = p => { const y = p[1] - J[1], z = p[2] - J[2]; return [p[0], y * fd[1] + z * fd[2], y * fu[1] + z * fu[2]]; }; // across, forward, up
    const jaw = k.bone('jaw', head, fa(0, 0.05, -0.04)), H = new Flesh(), hb = { bone: head, soft: 0.02 }, ER = 0.046, eye = s => fa(s * 0.064, 0.115, 0.02), look = s => [s * 0.66, -0.1, -0.74], lids = { top: 0.27, low: 0.42, slant: 0.5, wide: 1.0, s: 0, lid: R.BODY, region: R.BODY, swell: 1.1 };
    for (let i = 22; i < N; i += 2) H.cone(NL.p[i], NL.p[i + 2], NL.r[i], NL.r[i + 2], { bone: NECK, k: i < 34 ? 0.006 : 0.03, sq: [0.86, 1.05, 1], soft: 0.03 });
    H.ball(fa(0, 0.045, 0.006), [0.078, 0.072, 0.11], { ...hb, k: 0.04, tilt: -FA }).cone(fa(0, 0.11, 0.0), fa(0, 0.31, -0.03), 0.06, 0.027, { ...hb, k: 0.05 }).cone(fa(0, 0.06, 0.045), fa(0, 0.27, 0.0), 0.032, 0.02, { ...hb, k: 0.05 }).ball(fa(0, 0.315, -0.028), [0.026, 0.024, 0.03], { ...hb, k: 0.02, tilt: -FA });
    H.cone(fa(0, 0.03, -0.058), fa(0, 0.29, -0.062), 0.04, 0.018, { bone: jaw, k: 0.012, soft: 0.012 });
    k.mirror(s => { H.cone(fa(s * 0.03, 0.17, 0.042), fa(s * 0.075, 0.085, 0.062), 0.014, 0.02, { ...hb, k: 0.05 }).cone(fa(s * 0.075, 0.085, 0.062), fa(s * 0.066, -0.05, 0.05), 0.02, 0.01, { ...hb, k: 0.05 }).ball(fa(s * 0.05, 0.06, -0.035), [0.034, 0.036, 0.075], { ...hb, k: 0.04, tilt: -FA }); socket(H, eye(s), ER, look(s), head, lids); if (k.lod < 2) H.cutCone(fa(s * 0.012, 0.345, -0.02), fa(s * 0.022, 0.315, -0.012), 0.005, 0.004, 0.008); });
    const streak = [[0.33, -0.036], [0.26, -0.022], [0.19, 0.002], [0.13, 0.012], [0.07, 0.035], [0.0, 0.042], [-0.08, 0.03], [-0.16, 0.014]].map(([u, w]) => [u, w]);
    pelt(k, H, 0.0112, { runs, steps: [1, 2, 3.5], keep: p => past(p) < LAP + 0.006, paint: p => {
      const [x, u, w] = loc(p), ax = Math.abs(x), e = Math.hypot((u - 0.115) / 1.25, w - 0.02), kn = hide(p) * ss(0.02, -0.08, u), fl = tone(near2(streak, u, w), mix(0.004, 0.012, ss(0.2, 0.05, u)), 0.03) * ss(0.02, 0.04, ax), ring = tone(Math.max(0, e - 0.034), 0.006, 0.05) * ss(0.022, 0.05, ax), nose = 1.75 * ss(0.15, 0.33, u + 0.35 * Math.max(0, -w - 0.01)), lip = 2 * bell((w + 0.046 + 0.03 * (u - 0.2)) / 0.006) * ss(0.04, 0.12, u);
      return { ...ramp(clamp(Math.max(kn, fl, ring, nose, lip), 0, 2)), glow: 0 }; } });
    k.mirror((s, n) => {
      lidded(k, eye(s), ER, look(s), head, lids); const b = k.bone('brow' + n, head, fa(s * 0.07, 0.03, 0.055));
      for (const [i, L, up, out] of [[0, 0.36, 0.2, 0.26], [1, 0.3, 0.42, 0.42], [2, 0.23, 0.6, 0.62], [3, 0.16, 0.74, 0.8]]) { const q = L * v.lash, root = fa(s * (0.066 + 0.004 * i), 0.055 - 0.03 * (3 - i) * 0.6, 0.05), dir = (f, g) => add(root, [s * q * out * f, q * (up * f + 0.45 * g), q * (0.8 * f - 0.1 * g)]); cord(k, [root, dir(0.35, 0.02), dir(0.7, 0.2), dir(1, 0.5)], [0.0085, 0.008, 0.005, 0.0013].map(x => x * [1, 1.3, 2][k.lod]), [0, 1, 2, 3].map(() => [[b, 1]]), { region: R.HORN, s: [0, 0.8], steps: 10, seg: 6 }); }
    });
  },
  pose(p, c) {
    const m = c.m, t = c.t, g = c.gait, run = g.run, w = g.sway, ph = c.phase * 2 * PI, br = S(t * 1.1 + c.seed * 9), still = 1 - 0.85 * m.alert, walk = Math.min(1, c.speed * 0.9) * (1 - run), rest = m.rest, tight = 1 + 0.3 * Math.max(rest, m.fear), wake = 1 - rest, side = c.seed > 0.5 ? 1 : -1, flex = run * S(ph), sway = m.show * S(t * 1.3);
    // the great eye. 1 is at ease, 0 is shut, more than 1 is wide. It blinks slowly when calm, narrows to stalk, and shuts with every bound.
    const cy = (t * 0.085 + c.seed * 3) % 1, blink = cy < 0.09 ? Math.pow(S(cy / 0.09 * PI), 2) * (1 - run) * (1 - m.alert) * (1 - m.show) * wake : 0, calm = 1 - 0.3 * walk + 0.1 * m.alert + 0.2 * m.show + 0.08 * m.call * S(t * 5) - 0.12 * m.feed + 0.02 * br, open = Math.max(0, mix(calm, 0.42 - 0.42 * S(ph + 0.5), run) * (1 - 0.94 * rest) * (1 - 0.95 * m.fear) * (1 - 0.92 * blink)), shut = 1 - open;
    for (let i = 0; i < 4; i++) p.move('up' + i, 0, -DROP[i] * shut * tight + 0.012 * br * (i % 3 ? 1 : 0.5) * wake + 0.03 * m.show, 0); for (let i = 0; i < 3; i++) p.move('low' + i, 0, RISE[i] * shut * tight - 0.03 * m.show, 0);
    const gaze = (0.045 * Math.sign(S(t * 0.41 + c.seed * 9)) * Math.min(1, Math.abs(S(t * 0.41 + c.seed * 9)) * 5) * still - 0.05 * m.alert - 0.04 * walk) * wake, wide = 0.022 * m.show + 0.012 * m.call - 0.024 * m.alert; const sink = 0.088 * ss(0.3, 1, shut), sunk = (1 - 0.85 * clamp(shut, 0, 1)) * (1 - 0.35 * m.show), sunY = 0.05 * m.show * Math.min(1, open) + 0.03 * m.call * S(t * 5) - 0.052 * m.alert - 0.02 * walk - 0.052 * clamp(shut, 0, 1);
    for (const [n, s] of [['L', -1], ['R', 1]]) { p.move('irisF' + n, -s * sink, 0, gaze - wide); p.move('irisB' + n, -s * sink, 0, gaze + wide); p.move('sun' + n, -s * sink, sunY, gaze); p.scale('sun' + n, sunk); } // as it shuts, the lens sinks between the lids
    // asleep the legs fold under it, one after another
    g.legs.forEach((l, i) => { l.pole0 ??= l.pole; const s = Math.sign(l.tip[0]), fore = l.tip[2] < 0; l.pitch = l.pitch * wake - (fore ? 1.3 : 1.45) * rest; l.pole = rest > 0.01 ? [mix(l.pole0[0], s * (fore ? 1.1 : 0.55), rest), (fore ? 0.12 : 0.3) * rest, l.pole0[2]] : l.pole0; if (rest > 0.01 && c.speed < 0.05) { const e = ss(0.08 + 0.1 * i, 0.5 + 0.1 * i, rest); l.w = c.ground(c.world([l.tip[0] * (1 + (fore ? 0.35 : 0.25) * e), 0, l.tip[2] - (fore ? 0.52 : 0.3) * e])); l.sw = 0; l.now = mad(l.w, c.up, S(PI * e) * 0.1 * c.scale); } });
    p.move('body', 0, 0.006 * br * still - rest * 1.1 - m.feed * 0.3 - walk * 0.12 - m.fear * 0.16 * (1 - run) - m.show * 0.08 + m.alert * 0.02 + run * (0.05 * C(ph) - 0.04), 0.06 * m.show); p.turn('body', -m.feed * 0.2 - run * 0.02 + 0.09 * flex - m.show * 0.05 + m.alert * 0.045 - walk * 0.03 + rest * 0.12, sway * 0.12, 0.02 * w + sway * 0.05);
    p.turn('chest', -0.12 * flex, 0.06 * w * (1 - run), 0.05 * w * walk); p.turn('hip', 0.2 * flex, -0.05 * w * (1 - run) + side * rest * 0.1, -0.045 * w);
    // the head is carried low and level, whatever the body does behind it
    const up = m.alert * 0.8 + m.call * 0.75 + m.show * 0.35 - m.feed * 1.0 - rest * 0.72 - run * 0.24 - m.fear * 0.4 - walk * 0.34, yaw = c.look[0] * 0.8 * wake + side * rest * 0.75 + 0.05 * S(t * 0.31) * still * wake - 0.06 * w * walk - sway * 0.3;
    p.turn('neck0', up * 0.34, yaw * 0.2, 0); p.turn('neck1', up * 0.3, yaw * 0.26, 0); p.turn('neck2', up * 0.22 + c.look[1] * 0.2, yaw * 0.27, 0); p.turn('neck3', up * 0.14 + c.look[1] * 0.25, yaw * 0.27, 0);
    p.turn('head', -up * 0.82 + c.look[1] * 0.55 + m.call * 0.55 - m.feed * 0.25 - rest * 0.1 + 0.05 * S(t * 5) * m.feed, c.look[0] * 0.2 + sway * 0.2, sway * -0.2 + m.alert * 0.14 * S(t * 0.43 + c.seed * 7) + side * rest * 0.12); p.turn('jaw', -m.call * (0.3 + 0.08 * S(t * 9)) - m.feed * 0.1 * (0.5 + 0.5 * S(t * 6)));
    // lashes follow the lid: they sink as it shuts, fan out to warn and stream back at speed
    for (const [n, s] of [['L', -1], ['R', 1]]) { for (let i = 0; i < 3; i++) p.turn('lash' + n + i, -run * 0.45 - m.fear * 0.25 + m.show * 0.1 * S(t * 2.1 - i * 0.8), 0, s * (0.28 * m.show + 0.12 * m.alert - 0.42 * clamp(shut, 0, 1) + 0.03 * S(t * 0.8 - i * 0.6))); p.turn('brow' + n, 0.25 * m.alert + 0.35 * m.show - 0.3 * run - 0.45 * m.fear - 0.3 * rest + 0.04 * S(t * 0.9 + s), 0, s * (0.15 * m.show - 0.12 * m.fear)); }
    for (let i = 0; i < 6; i++) { const f = i / 5; p.turn('tail' + i, (i ? 0 : -0.5 * flex) + 0.045 * S(t * 0.7 - i * 0.6) * still + m.show * 0.12 + m.alert * 0.05 - run * (0.11 + 0.03 * S(ph - 0.6 - i * 0.6)) - m.fear * 0.08 - walk * 0.03 + rest * [0.16, 0.06, 0.1, 0.13, 0.15, 0.16][i], (0.1 * S(t * 0.8 - i * 0.7) * still * (1 - run) - 0.03 * walk * S(ph - i * 0.55)) * wake + side * rest * [0.3, 0.36, 0.42, 0.46, 0.46, 0.4][i] + m.show * 0.14 * S(t * 1.5 - i * 0.5) * f, 0); }
  }
};
