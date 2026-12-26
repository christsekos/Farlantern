// Cloud mantle: a soaring giant made of crescent moons. A crescent crown over the eyes, then three tiers of crescent wings,
// each hung a little lower and further back than the last, so from below they nest like ripples round a stone.
// Light is born in a lantern in the belly and travels outwards through every tier as widening rings. Veils trail from each tip.
// The upper side wears the colour of cloud; only those beneath it ever see the colours.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, sat, mul, norm, sub, cross } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, TAU = PI * 2;
const cat = (K, t) => { const m = K.length - 1, f = clamp(t, 0, 1) * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(m, i + 2)]; return 0.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q * q * q); };
// Right-hand wings, seen from above: x, leading edge, trailing edge and height at five stations from body to tip.
const TIER = [
  { x: [0.2, 3.3, 6.5, 9.0, 10.3], le: [-1.5, -2.75, -2.2, 0.1, 4.0], te: [2.5, 2.1, 1.5, 2.1, 4.02], y: [0.55, 1.95, 2.35, 1.5, -0.5], ribs: 9, wb: 5, fb: 4, up: 'chest', px: 0.62, nu: 9, nv: 56 },
  { x: [0.2, 2.5, 4.8, 6.6, 7.5], le: [0.4, -0.35, 0.35, 2.2, 5.3], te: [4.5, 4.05, 3.6, 4.0, 5.32], y: [-0.02, 0.74, 0.86, 0.0, -1.7], ribs: 7, wb: 4, fb: 3, up: 'body', px: 0.55, nu: 8, nv: 42 },
  { x: [0.12, 1.6, 3.1, 4.3, 4.9], le: [2.9, 2.45, 3.3, 5.2, 8.0], te: [6.1, 6.15, 6.1, 6.7, 8.02], y: [-0.3, -0.22, -0.42, -1.15, -2.5], ribs: 5, wb: 3, fb: 0, up: 'hip', px: 0.4, nu: 7, nv: 30 }
];

// Weights along a run of bones with no kink where one bone hands over to the next.
const ease = (ids, t) => { const f = clamp(t * ids.length - 0.5, 0, ids.length - 1), i = Math.min(ids.length - 2, Math.floor(f)), q = f - i, e = q * q * (3 - 2 * q); return [[ids[i], 1 - e], [ids[i + 1], e]]; };
// A rod through fn(t) -> {p, r, w, ...}, for ribs and spars, with free choice of weights.
function rod(k, steps, seg, fn, o, lo = [seg, 3, 3]) {
  if (k.dry) return; const n = Math.max(2, Math.round(steps * [1, 0.45, 0.26][k.lod])), m = lo[k.lod], st = k.x.p.length / 3;
  for (let i = 0; i <= n; i++) { const t = i / n, q = fn(t), T = norm(sub(fn(Math.min(1, t + 0.01)).p, fn(Math.max(0, t - 0.01)).p)), b = norm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), c = cross(b, T); for (let a = 0; a <= m; a++) { const g = a / m * TAU, d = [0, 1, 2].map(e => b[e] * C(g) + c[e] * S(g)); k.vtx([0, 1, 2].map(e => q.p[e] + d[e] * q.r), d, q.w, { s: t, ...o, ...q }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < m; a++) { const q = st + i * (m + 1) + a; k.x.i.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); }
}
// A disc of light lying on a surface: bright in the middle, gone at its rim.
function lamp(k, c, n, a, w, o) {
  if (k.dry) return; const m = [8, 5, 4][k.lod], st = k.x.p.length / 3, x = norm(cross([0, 0, 1], n)), y = cross(n, x), at = (g, q, h) => [0, 1, 2].map(e => c[e] + (x[e] * C(g) + y[e] * S(g)) * a * q + n[e] * h);
  k.vtx(at(0, 0, a * 0.22), n, w, { ...o, glow: 1 }); for (const [q, h, gl] of [[0.55, 0.16, 0.8], [1, 0, 0.0]]) for (let i = 0; i < m; i++) k.vtx(at(i / m * TAU, q, a * h), n, w, { ...o, glow: gl });
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, p = st + 1; k.x.i.push(st, p + i, p + j, p + i, p + m + i, p + m + j, p + i, p + m + j, p + j); }
}

// Sculpt one part at its own cell size, so the face can be fine while the hull stays light. fix(bones, p) may rewrite the weights of a vertex.
function carve(k, F, h, fix) {
  if (k.dry) return; const g = polygonize(F, h * [1, 2.15, 4.4][k.lod], null), x = k.x, st = x.p.length / 3;
  for (let i = 0; i < g.n; i++) { const p = [0, 1, 2].map(a => g.pos[i * 3 + a]), w = []; for (let a = 0; a < 4; a++) if (g.bw[i * 4 + a] > 0) w.push([g.bi[i * 4 + a], g.bw[i * 4 + a]]); k.vtx(p, [0, 1, 2].map(a => g.nor[i * 3 + a]), fix ? fix(w, p) : w, { ao: g.ao[i], region: g.at[i * 5], s: g.at[i * 5 + 1], glow: g.at[i * 5 + 2], thin: g.at[i * 5 + 3] }); }
  for (const i of g.idx) x.i.push(i + st);
}

export default {
  id: 'manta', name: 'Cloud mantle', kind: 'flyer', height: 6, headSize: 1.7, head: 'head', size: [0.8, 1.2], young: 0.35, herd: [1, 3], walk: 7, run: 17, alt: [28, 90], voice: 'choir', studioPal: 'verdant', biomes: ['verdant', 'glacial', 'archipelago', 'dune'], lookLimit: [0.8, 0.6], ride: { bone: 'chest', at: [0, 0.85, -1.35] },
  build(k, r, P) {
    const span = r.range(0.94, 1.06), sweep = r.range(-0.5, 0.7), arch = r.range(0.85, 1.2), scal = r.range(0.5, 0.85), extra = r.int(-1, 1), long = r.range(0.85, 1.2), crown = r.range(0.9, 1.15), jit = Array.from({ length: 220 }, () => r());
    // colour
    const cloud = mix3(P.sand, [1, 1, 1], 0.45), sea = P.sea[1], deep = mix3(P.sea[0], [0.1, 0.03, 0.32], 0.58), aqua = mix3(sea, [1, 1, 1], 0.12), tint = mix3(sea, P.rock[1], 0.5), cool = P.glow || mix3(sea, [0.2, 0.75, 1], 0.45), lampC = mix3(P.leaf[2], [1, 0.55, 0.14], 0.5), ring = { pulse: PULSE.WAVE, pulseSpeed: 0.16, pulseFreq: 2.2 };
    k.skin(R.BODY, { a: mix3(cloud, tint, 0.3), b: mix3(cloud, [1, 1, 1], 0.3), c: mix3(deep, sea, 0.3), pattern: PATTERN.SPOTS, scale: 1.5, sharp: 0, dorsal: 0.5, rough: 0.45, bump: BUMP.WRINKLES, bumpScale: 5, bumpAmt: 0.25, counter: 1, irid: 0.2, glow: cool, glowAmt: 0.9, ...ring });
    k.skin(R.FIN, { a: mix3(cloud, [1, 1, 1], 0.45), b: mix3(cloud, tint, 0.62), c: cloud, pattern: PATTERN.FADE, scale: 0.35, sharp: 0, rough: 0.42, thin: 0.85, counter: 0, irid: 0.3, glow: cool, glowAmt: 0.9, ...ring });
    k.skin(R.BELLY, { a: mix3(deep, sea, 0.12), b: aqua, c: aqua, pattern: PATTERN.FADE, scale: 0.4, sharp: 0, rough: 0.42, thin: 0.95, counter: 0, irid: 0.2, glow: cool, glowAmt: 0.95, ...ring });
    k.skin(R.HORN, { a: mix3(deep, [0.16, 0.05, 0.4], 0.45), b: mix3(aqua, [0.55, 0.5, 1], 0.35), c: aqua, pattern: PATTERN.FADE, scale: 0.4, sharp: 0, rough: 0.42, thin: 0.95, counter: 0, irid: 0.24, glow: mix3(cool, [0.3, 0.16, 1], 0.62), glowAmt: 1.3, ...ring });
    k.skin(R.CREST, { a: mix3(aqua, lampC, 0.35), b: sea, c: cloud, rough: 0.4, thin: 0.5, counter: 0, glow: mix3(lampC, cool, 0.3), glowAmt: 2.6, ...ring });
    k.skin(R.GLOW, { a: lampC, b: lampC, c: lampC, rough: 0.25, thin: 0.6, counter: 0, glow: lampC, glowAmt: 6, ...ring });
    k.skin(R.SHELL, { a: mix3(lampC, cloud, 0.4), b: mix3(deep, lampC, 0.35), c: lampC, pattern: PATTERN.VEINS, scale: 13, sharp: 0.5, rough: 0.15, thin: 0.9, counter: 0, glow: lampC, glowAmt: 2.6, ...ring });
    k.skin(R.EYE, { a: mul(lampC, 0.85), b: mix3(deep, lampC, 0.12), c: [0.006, 0.008, 0.016], glow: lampC, glowAmt: 0.45, pattern: 0 });
    // bones
    const root = k.bone('body', null, [0, 0, 0]), chest = k.bone('chest', root, [0, 0.05, -0.7]), neck0 = k.bone('neck0', chest, [0, 0.05, -1.9]), neck1 = k.bone('neck1', neck0, [0, 0.02, -2.45]), head = k.bone('head', neck1, [0, -0.02, -3.0]), jaw = k.bone('jaw', head, [0, -0.22, -3.1]);
    const hip = k.bone('hip', root, [0, 0, 1.3]), tail0 = k.bone('tail0', hip, [0, -0.04, 2.7]), tail1 = k.bone('tail1', tail0, [0, -0.1, 4.0]), tail2 = k.bone('tail2', tail1, [0, -0.16, 5.2]);
    const HL = [[0, 0.03, -2.6], [0, 0.06, -1.9], [0, 0.03, -0.9], [0, -0.02, 0.2], [0, -0.03, 1.3], [0, -0.05, 2.7], [0, -0.1, 4.0], [0, -0.16, 5.2], [0, -0.22, 6.4]], HR = [0.46, 0.54, 0.68, 0.64, 0.52, 0.38, 0.25, 0.14, 0.05], HB = [neck1, neck0, chest, root, hip, tail0, tail1, tail2, tail2];
    const hull = z => { let i = 0; while (i < 7 && z > HL[i + 1][2]) i++; const q = sat((z - HL[i][2]) / (HL[i + 1][2] - HL[i][2])); return { i, q, y: mix(HL[i][1], HL[i + 1][1], q), r: mix(HR[i], HR[i + 1], q), w: [[HB[i], 1 - q], [HB[i + 1], q]] }; };
    // wing surfaces: t from body to tip, c from leading to trailing edge
    const heart = [0, -0.5, -0.5], far = p => sat(Math.hypot(p[0] - heart[0], (p[1] - heart[1]) * 0.6, p[2] - heart[2]) / 12.5);
    const W = TIER.map((T, i) => { const ribs = Math.max(4, T.ribs + (i < 2 ? extra : 0)); return { ...T, ribs, at(t, c) { const le = cat(T.le, t) + sweep * t * t, te = cat(T.te, t) + sweep * t * t, lobe = [1, 0.6, 0][k.lod] * scal * (1 - i * 0.15) * (Math.pow(S(PI * Math.pow(ribs * t - Math.floor(ribs * t), 1.5)), 0.7) - 0.4) * ss(1, 0.88, t) * ss(0, 0.06, t), ch = te - le, x = cat(T.x, t) * span, y = T.y[0] + (cat(T.y, t) - T.y[0]) * mix(arch, 1, ss(0.45, 1, t)); return [x, y - [0.12, 0.085, 0.09][i] * Math.max(0, ch) * c * c - 0.22 * Math.pow(1 - c, 4) * ss(0, 0.2, t) + (k.lod > 1 ? 0 : 0.09 * S(t * 34 + i * 2) * c * c * c * ss(0.05, 0.3, t)), mix(le, te, c) + lobe * Math.pow(c, 6)]; } }; });
    const wings = []; k.mirror((s, n) => W.forEach((T, i) => {
      const at = (t, c) => { const p = T.at(t, c); p[0] *= s; return p; }, b = []; for (let j = 0; j < T.wb; j++) { const p = j ? at(j / T.wb, 0.3) : [s * T.px, T.y[0], at(0, 0.3)[2]]; b.push(k.bone('w' + i + n + j, j ? b[j - 1] : T.up, p)); }
      const f = []; for (let j = 0; j < T.fb; j++) { const t = (j + 0.75) / T.fb * 0.92; f.push(k.bone('f' + i + n + j, b[Math.min(T.wb - 1, Math.floor(t * T.wb))], at(t, 0.42))); } wings.push({ T, i, s, n, at, b, f });
    }));
    const weigh = (w, t, c, z) => { const q = ss(0, 0.1, t), o = ease(w.b, t), fw = w.f.length ? 0.85 * ss(0.4, 1, c) * ss(0.08, 0.24, t) : 0, out = o.map(([b, v]) => [b, v * q * (1 - fw)]); if (q < 1) for (const [b, v] of hull(z).w) out.push([b, v * (1 - q)]); if (fw > 0) { const g = clamp(t / 0.92 * w.f.length - 0.75, 0, w.f.length - 1), j = Math.min(w.f.length - 2, Math.floor(g)); out.push([w.f[j], fw * (1 - g + j)], [w.f[j + 1], fw * (g - j)]); } const sum = new Map(); for (const [b, v] of out) sum.set(b, (sum.get(b) || 0) + v); return [...sum].filter(x => x[1] > 0.004); };
    // body: a slim spindle for the moons to hang on. Cloud above, the colours of the wings below
    const F = new Flesh(), low = { k: 0.3, glow: 0.5 }, cut0 = 1.9, tOf = (T, x) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (cat(T.x, m) * span < x) a = m; else b = m; } return a; };
    for (let i = 0; i < 5; i++) { const A = HL[i], last = i === 4, h = hull(2.35), B = last ? [0, h.y, 2.35] : HL[i + 1], rb = last ? h.r * 0.86 : HR[i + 1], o = { bone: [HB[i], HB[i + 1]], s: [far(A) * 0.6, far(B) * 0.6], sq: [0.92, 1, 1] }; F.cone([0, A[1] + 0.05, A[2]], [0, B[1] + 0.05, B[2]], HR[i], rb, { k: 0.3, ...o }).cone([0, A[1] - 0.17, A[2]], [0, B[1] - (last ? 0.05 : 0.17), B[2]], HR[i] * 0.88, rb * 0.88, { ...low, ...o }); }
    // shoulders: muscle flows out along the leading edge and thins into the spar
    for (const w of wings) if (w.i < 2) { const T = w.T, R0 = [0.4, 0.29][w.i], te = 0.42, n = 7, q = Array.from({ length: n + 1 }, (_, j) => { const p = w.at(te * j / n, 0.05); if (j < 3) { p[1] -= [0.22, 0.08, 0.02][j]; p[2] += [0.4, 0.16, 0.04][j]; } return p; }), rs = j => mix(R0, 0.075, Math.pow(j / n, 0.55)); w.arm = t => { const f = t / te * n, j = Math.min(n - 1, Math.floor(f)); return t < te ? { p: [0, 1, 2].map(a => mix(q[j][a], q[j + 1][a], f - j)), r: rs(f) } : null; }; for (let j = 0; j < 2; j++) F.cone(q[j], q[j + 1], rs(j) * [0.92, 0.72][j], rs(j + 1) * [0.72, 0.35][j], { bone: w.b[0], k: [0.34, 0.1][j], s: [far(q[j]), far(q[j + 1])] }); }
    carve(k, F, 0.112, (wt, p) => { const out = new Map(), add = (b, v) => out.set(b, (out.get(b) || 0) + v); for (const [b, v] of wt) { const w = wings.find(q => q.b[0] === b); if (!w) for (const [h, q] of hull(p[2]).w) add(h, v * q); else for (const [h, q] of weigh(w, tOf(w.T, Math.abs(p[0])), 0.05, p[2])) add(h, v * q); } return [...out]; });
    k.sheet(26, 18, (u, v) => { const z = mix(cut0, 6.4, u), h = hull(z), a = -TAU * v, q = h.r; return { p: [C(a) * q * 0.92, h.y + S(a) * q * (S(a) < 0 ? 1.12 : 1.05), z], w: h.w, s: far([0, h.y, z]) * 0.8, glow: 0.4 * ss(0.1, -0.5, S(a)), region: R.BODY }; }, { thin: 0 });
    // head: a smooth prow. A wide quiet mouth, deep-set eyes, and the crown for a brow
    const G = new Flesh(), J = new Flesh(), o0 = { bone: head, s: [0.02, 0.02] }, jo = { glow: 0.3, bone: jaw, k: 0.12, s: [0.02, 0.02] };
    G.cone([0, 0.05, -2.25], [0, 0.03, -3.2], 0.44, 0.475, { bone: [neck1, head], k: 0.3, s: [0.1, 0.02], sq: [0.95, 1, 1] }).cone([0, -0.12, -2.25], [0, -0.13, -3.2], 0.42, 0.42, { ...low, bone: [neck1, head], s: [0.1, 0.02], sq: [0.95, 1, 1] });
    G.ball([0, 0.03, -3.25], [0.58, 0.41, 0.72], { k: 0.25, ...o0 }).ball([0, 0.05, -3.78], [0.52, 0.25, 0.56], { k: 0.22, ...o0 });
    J.cone([0, -0.4, -3.9], [0, -0.36, -2.95], 0.17, 0.2, { ...jo, sq: [1.7, 0.8, 1] });
    k.mirror(s => {
      const E = [s * 0.44, 0.05, -3.58], f = norm([s, -0.12, -0.62]), on = (d, up = 0) => [E[0] + f[0] * d, E[1] + f[1] * d + up, E[2] + f[2] * d], lip = [[s * 0.56, -0.05, -3.4], [s * 0.48, -0.06, -3.9], [s * 0.27, -0.075, -4.2], [0, -0.08, -4.29]], jw = [[s * 0.4, -0.25, -3.1], [s * 0.44, -0.27, -3.72], [s * 0.25, -0.283, -4.09], [0, -0.29, -4.17]];
      for (let i = 0; i < 3; i++) { G.cone(lip[i], lip[i + 1], [0.125, 0.12, 0.115][i], [0.12, 0.115, 0.113][i], { ...o0, k: 0.2 }); J.cone(jw[i], jw[i + 1], [0.1, 0.1, 0.095][i], [0.1, 0.095, 0.092][i], jo); }
      (k.lod < 2 ? G.ball(on(-0.02, 0.02), 0.23, { ...o0, k: 0.2 }) : G).cone([s * 0.28, 0.21, -4.02], [s * 0.62, 0.245, -3.5], 0.05, 0.08, { ...o0, k: 0.16 }).cone([s * 0.62, 0.245, -3.5], [s * 0.6, 0.1, -3.1], 0.08, 0.05, { ...o0, k: 0.16 });
      if (k.lod < 2) G.cutBall(on(0.17, -0.03), [0.155, 0.125, 0.155], 0.035); k.eye(on(k.lod > 1 ? 0.13 : 0), 0.185, f, head);
      for (let i = 0; i < 5; i++) { const q = (i + 0.35) / 4.6 * 2.6, j = Math.min(2, Math.floor(q)), e = q - j, c = [0, 1, 2].map(a => mix(jw[j][a], jw[j + 1][a], e)); c[1] -= 0.098; if (k.lod < 2) lamp(k, c, [0, -1, 0], 0.034 - Math.abs(i - 2) * 0.004, jaw, { region: R.GLOW, s: 0.02 }); }
    });
    k.bead([0, -0.27, -3.7], [0.27, 0.05, 0.27], jaw, { region: R.SHELL, seg: 16, s: 0, glow: 0.4 });
    carve(k, G, 0.05); carve(k, J, 0.05);
    // crown: the first and smallest moon. It lifts with curiosity and lies flat in fear
    const cr = [-1, 1].map((s, i) => k.bone('crown' + 'LR'[i], head, [s * 0.3, 0.34, -3.6])), cq = (t, c) => { const a = Math.abs(t), le = -4.46 + 2.95 * Math.pow(a, 1.6), te = -2.75 + 1.5 * Math.pow(a, 1.1) + 0.2 * (1 - k.lod * 0.5) * (Math.pow(Math.abs(S(PI * 3.5 * t + PI / 2)), 0.6) - 0.5) * ss(1, 0.85, a); return [2.45 * crown * t, 0.36 + 0.5 * S(a * PI * 0.72) - 0.42 * a * a - 0.05 * c * c - (0.05 + 0.27 * Math.pow(1 - a, 3)) * Math.pow(1 - c, 2.2), mix(le, te, c)]; }, cw = t => { const a = ss(0.05, 0.4, Math.abs(t)); return a > 0 && a < 1 ? [[head, 1 - a], [cr[t < 0 ? 0 : 1], a]] : [[a ? cr[t < 0 ? 0 : 1] : head, 1]]; };
    for (const [reg, d] of [[R.FIN, 0.012], [R.BELLY, -0.012]]) k.sheet(8, 44, (c, v) => { const t = v * 2 - 1, p = cq(t, c); p[1] += d; return { p, w: cw(t), s: 0.12 + 0.75 * Math.abs(t) * (0.6 + 0.4 * c), region: reg, glow: reg === R.BELLY ? 0.4 : 0.2 * c * c * c }; });
    rod(k, 44, 6, v => { const t = v * 2 - 1; return { p: cq(t, 0.03), w: cw(t), r: 0.07 * (1 - 0.8 * Math.abs(t)), s: 0.1 }; }, { region: R.BODY });
    if (k.lod < 2) k.mirror(s => { for (let i = 0; i < 6; i++) for (let e = 0; e < 2; e++) { const t = s * (0.24 + i * 0.125), p = cq(t, 0.36 + e * 0.38); p[1] -= 0.03; lamp(k, p, [0, -1, 0], (0.06 - 0.006 * i) * (e ? 0.7 : 1), cw(t), { region: R.GLOW, s: 0.03 + 0.03 * i }); } });
    // gorget: a new moon under the chin that answers the crown, so the face looks out between two crescents
    const gq = (t, c) => { const a = Math.abs(t), le = -3.6 + 1.55 * Math.pow(a, 1.5), te = -2.5 + 0.62 * Math.pow(a, 1.2) + 0.1 * (1 - k.lod * 0.5) * (Math.pow(Math.abs(S(PI * 2.5 * t + PI / 2)), 0.6) - 0.5) * ss(1, 0.85, a); return [1.32 * crown * t, -0.5 + 0.66 * Math.pow(a, 1.7) - 0.34 * Math.pow(c, 1.3) * (1 - 0.6 * a) - 0.1 * S(PI * a), mix(le, te, c)]; }, gw = (t, c) => { const q = 0.75 * (1 - c) * (1 - Math.abs(t)); return [[jaw, q], [head, 1 - q]]; };
    for (const [reg, d] of [[R.FIN, 0.01], [R.BELLY, -0.01]]) k.sheet(6, 30, (c, v) => { const t = v * 2 - 1, p = gq(t, c); p[1] += d; return { p, w: gw(t, c), s: 0.1 + 0.7 * Math.abs(t) * (0.6 + 0.4 * c), region: reg, glow: reg === R.BELLY ? 0.4 : 0.2 * c * c * c }; });
    rod(k, 26, 5, v => { const t = v * 2 - 1; return { p: gq(t, 0.03), w: gw(t, 0), r: 0.05 * (1 - 0.8 * Math.abs(t)), s: 0.1 }; }, { region: R.BODY });
    if (k.lod < 2) k.mirror(s => { for (let i = 0; i < 4; i++) { const t = s * (0.2 + i * 0.2), p = gq(t, 0.55); p[1] -= 0.03; lamp(k, p, [0, -1, 0], 0.055 - 0.008 * i, gw(t, 0.55), { region: R.GLOW, s: 0.03 + 0.04 * i }); } });
    // the lantern in the belly
    k.sheet(30, 22, (u, v) => { const a = -TAU * v, q = Math.pow(S(PI * mix(0.01, 0.99, Math.pow(u, 0.85))), 0.95), rib = 1 + 0.05 * Math.pow(Math.abs(S(a * 5.5)), 0.7), z = mix(-1.95, 1.75, u), h = hull(z); return { p: [C(a) * q * 0.34 * rib, h.y - h.r * 1.0 - 0.02 - S(a) * q * 0.3 * rib, z], w: h.w, s: 0, glow: 0.02 + (0.12 + 0.3 * Math.pow(Math.abs(S(a * 5.5)), 2)) * Math.pow(Math.max(0, S(a)), 1.2) * q * q * (0.7 + 0.3 * C(u * 40)) }; }, { region: R.SHELL, thin: 0.9 });
    for (let i = 0; i < 16; i += k.lod > 1 ? 3 : 1) { const f = i < 5, z = f ? -2.1 - i * 0.24 : 1.95 + (i - 5) * 0.37, h = hull(z), e = f ? i / 5 : (i - 5) / 11; lamp(k, [0, h.y - h.r * (f ? 1.0 : 1.14) - (f ? 0.09 : 0.012), z], [0, -1, 0], mix(0.085, 0.03, e), f && z < -2.6 ? head : h.w, { region: R.GLOW, s: far([0, h.y, z]) * 0.8 }); }
    // membranes, spars, ribs, lamps and fringes
    let ji = 0; for (const w of wings) {
      const { T, at, i } = w, hang = 0.02, under = i ? R.BELLY : R.HORN;
      for (const [reg, d] of [[R.FIN, hang], [under, -hang]]) k.sheet(T.nu, T.nv, (c, t) => { const p = at(t, c); const f = far(p); p[1] += d; return { p, w: weigh(w, t, c, p[2]), s: f, region: reg, glow: reg === under ? 0.12 + 0.42 * c * c : 0.03 + 0.2 * Math.pow(0.5 + 0.5 * C(f * TAU * 6), 2.5) * ss(0.03, 0.3, c) + 0.12 * Math.pow(c, 5) }; });
      const edge = q => { const A = w.arm && w.arm(q), p = at(q, 0.03), r = 0.09 * Math.pow(1 - q, 0.7) + 0.016, e = ss(0.22, 0.42, q); return A ? { p: [0, 1, 2].map(a => mix(A.p[a], p[a], e)), r: mix(A.r, r, e) } : { p, r }; };
      rod(k, T.nv * 0.8, 8, t => { const q = mix(i < 2 ? 0.05 : 0.02, 1, t), g = edge(q); return { p: g.p, w: weigh(w, q, 0.03, g.p[2]), r: g.r * mix(0.85, 1, ss(0.05, 0.13, q)), s: far(g.p) }; }, { region: R.BODY }, [8, 5, 4]);
      if (k.lod < 2) for (let e = 0, n = [15, 12, 8][i]; e < n; e += k.lod + 1) { const q = mix(0.07, 0.97, e / (n - 1)), { p, r: rr } = edge(q); p[1] -= rr * 0.97; lamp(k, p, [0, -1, 0], Math.min(rr * 0.6, mix(0.085, 0.03, q)), weigh(w, q, 0.03, p[2]), { region: R.GLOW, s: far(p) }); }
      const rib = (j, q) => { const tj = j / T.ribs; return [tj * (1 - Math.pow(1 - q, 1.75)), 0.08 + 0.92 * Math.pow(q, 1.55)]; };
      for (let j = 1; j < T.ribs; j++) {
        const J = jit[ji++ % 220]; if (!k.lod || (k.lod < 2 && j & 1)) rod(k, 18, 4, u => { const q = Math.pow(u, 1.45), [t, c] = rib(j, q), p = at(t, c); p[1] -= 0.03; return { p, w: weigh(w, t, c, p[2]), r: mix(0.042, 0.015, q) * (1 - i * 0.18), s: far(p), glow: 0.22 }; }, { region: R.CREST });
        const m = 6 - i; for (let e = 0; e < m; e += k.lod + 1) { const q = mix(0.42, 0.97, (e + 0.3 * J) / (m - 0.7)), [t, c] = rib(j, q), p = at(t, c), a = at(Math.min(1, t + 0.01), c), b = at(t, Math.min(1, c + 0.01)), nn = norm(cross(sub(b, p), sub(a, p))), sg = nn[1] > 0 ? -1 : 1; lamp(k, p.map((x, h) => x + nn[h] * sg * 0.045), nn.map(x => x * sg), mix(0.125, 0.06, e / m) * (1 - i * 0.12) * (0.65 + 0.7 * jit[(ji * 7 + e * 13) % 220]), weigh(w, t, c, p[2]), { region: R.GLOW, s: far(p) }); }
        if (i < 2 && k.lod < 2 && !(k.lod && j & 1)) { const t = j / T.ribs, o = at(t, 0.985), L = (0.9 + 0.9 * J) * long, wt = weigh(w, t, 1, o[2]); k.sheet(8, 2, (u, v) => { const c = (v - 0.5) * 2, wd = 0.075 * Math.pow(1 - u, 0.6) + 0.004; return { p: [o[0] + c * wd * C(u * 3) + w.s * 0.12 * L * u * u, o[1] + c * wd * S(u * 3) - 0.3 * L * u * u, o[2] + L * u], w: wt, s: far(o) + 0.08 * u, glow: 0.5 * u }; }, { region: R.BELLY }); }
      }
    }
    // veils: long double ribbons from the wing tips and the end of the tail
    const veil = (name, par, n, o, D, strands, wd, s0) => {
      const L = Math.hypot(...D), b = []; for (let i = 0; i < n; i++) b.push(k.bone(name + i, i ? b[i - 1] : par, o.map((x, e) => x + D[e] * i / n)));
      strands.forEach(([len, dx, tw], si) => k.lod > 1 && si && n < 4 ? 0 : k.sheet(30, 3, (u, v) => { const c = (v - 0.5) * 2, q = u * len, a = tw + u * 4.2 * (si % 2 ? -1 : 1), h = wd * (0.35 + 0.65 * S(PI * Math.min(1, u * 1.15 + 0.12))) * Math.pow(1 - u, 0.35) + 0.01, wv = 0.22 * S(u * 11 + si * 2) * u; return { p: [o[0] + D[0] * q + C(a) * c * h + dx * Math.pow(u, 0.7) + wv, o[1] + D[1] * q + S(a) * c * h + 0.12 * S(u * 8 + si) * u, o[2] + D[2] * q], w: k.along(b, Math.min(1, q)), s: sat(s0 + (1 - s0) * u * 0.8), glow: 0.25 + 0.5 * u, region: si % 2 ? R.FIN : R.BELLY }; }));
      k.chain(b, o.map((x, e) => x + D[e]), { stiff: 0.05, grav: 0.8, wind: 0.9, drag: 0.05 }); return L;
    };
    for (const w of wings) if (w.i < 2) { const o = w.at(0.985, 0.6), n = 3 - w.i; veil('v' + w.i + w.n, w.b[w.T.wb - 1], n, o, [w.s * 0.5, -1.4 + w.i * 0.3, (6.2 - w.i * 1.8) * long], [[1, 0, 0.4], [0.66, w.s * 0.35, 1.7]], 0.24 - w.i * 0.05, far(o)); }
    veil('veil', tail2, 4, [0, -0.2, 6.0], [0, -0.8, 7.6 * long], [[1, 0, 0.2], [0.72, 0.85, 1.2], [0.72, -0.85, 1.9]], 0.42, 0.5);
  },
  pose(p, c) {
    const m = c.m, M = c.mem, t = c.t, sp = c.speed / c.scale; if (!M.w) { M.w = []; for (const [i, nb, nf] of [[0, 5, 4], [1, 4, 3], [2, 3, 0]]) for (const n of ['L', 'R']) M.w.push({ i, s: n === 'L' ? -1 : 1, b: Array.from({ length: nb }, (_, j) => p.id('w' + i + n + j)), f: Array.from({ length: nf }, (_, j) => p.id('f' + i + n + j)) }); M.ph = c.seed * 30; }
    const fast = ss(8, 17, sp), rest = m.rest, calm = 1 - rest; M.ph += c.dt * (0.95 + 0.035 * Math.min(sp, 20) + m.fear * 0.9 + m.show * 0.15) * (1 - 0.55 * rest);
    const ph = M.ph, soar = 0.72 + 0.28 * S(t * 0.17 + c.seed * 20), amp = soar * (1 + 0.25 * fast) * (1 - 0.78 * m.glide) * (1 - 0.6 * rest) * (1 - 0.45 * m.ridden) * (1 - 0.35 * m.alert) * (1 - 0.4 * m.show), beat = a => S(a + 0.28 * S(a)), bank = c.bank + clamp(c.turn, -1, 1) * 0.55, rise = clamp(c.climb, -1, 1) * 0.35;
    p.move('body', 0, -0.32 * amp * beat(ph - 0.5) + 0.12 * S(t * 0.5) - m.rest * 0.4, 0); p.turn('body', 0.05 * amp * C(ph - 0.6) + rise + 0.42 * m.show - 0.24 * m.feed + 0.1 * m.alert - 0.06 * fast + 0.24 * m.call, 0, bank);
    p.turn('chest', 0.04 * S(ph - 1.2) * amp + 0.02 * m.call, 0, 0); p.turn('hip', 0.05 * amp * S(ph - 1.6) + 0.14 * m.show, 0.05 * S(t * 0.4) - c.turn * 0.12, 0); for (let i = 0; i < 3; i++) p.turn('tail' + i, 0.06 * amp * S(ph - 2 - i * 0.6) + 0.05 * m.show + 0.1 * rest, 0.05 * S(t * 0.5 - i * 0.7) - c.turn * 0.1, 0);
    p.gaze(['neck0', 'neck1', 'head'], c.look[0] * 0.8 + c.turn * 0.25, c.look[1] * 0.75 - m.feed * 0.75 + m.call * 0.4 - m.show * 0.3 + m.alert * 0.22 - rest * 0.5 - 0.05 * amp * C(ph - 0.6) + 0.03 * S(t * 0.6)); p.turn('head', -m.feed * 0.12 + 0.05 * S(t * 0.8) * calm, 0, 0); p.turn('jaw', -(m.call * (0.36 + 0.05 * S(t * 3)) + m.feed * (0.3 + 0.1 * S(t * 1.6)) - 0.035 + 0.012 * S(t * 0.9)));
    const cw = 0.35 * m.alert + 0.28 * m.show + 0.2 * m.call - 0.3 * m.fear - 0.25 * rest + 0.03 * S(t * 1.1); p.turn('crownL', cw * 0.6, 0, -cw); p.turn('crownR', cw * 0.6, 0, cw);
    // wings: a wave runs out along each one, and each tier answers the one before it
    for (const w of M.w) {
      const k = w.i, s = w.s, n = w.b.length, a = ph - k * 0.5, up = m.alert * [0.16, 0.1, 0.02][k] + m.show * [0.26, 0.04, -0.12][k] + m.call * [0.18, 0.0, -0.08][k] - rest * [0.25, 0.27, 0.29][k] - m.fear * [0.13, 0.15, 0.17][k] - m.feed * 0.06, sw = 0.06 * fast + 0.09 * m.fear + 0.07 * rest;
      for (let j = 0; j < n; j++) { const q = a - j * 0.5, f = [0.15, 0.1, 0.1, 0.11, 0.12][j] * (1 - k * 0.12) * amp * beat(q), hold = up * (j ? 0.55 : 1) + (j === n - 1 ? 0.12 * m.glide + 0.14 * m.show : 0); p.turn(w.b[j], j ? 0.05 * amp * C(q) - 0.02 * rest : 0, j ? -s * sw * 0.8 : 0, s * (f + hold)); }
      for (let j = 0; j < w.f.length; j++) p.turn(w.f[j], 0.1 * S(a * 1.0 - j * 0.9 - 1.6) * (0.5 + amp) + 0.05 * S(t * 1.7 - j * 1.3 + k * 2 + s * 0.4) + 0.1 * rest, 0, 0);
    }
  }
};
