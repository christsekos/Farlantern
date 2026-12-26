// Cloud mantle: a soaring giant made of crescent moons. Its head is a moon lying flat, horns swept back, with an eye on either side of the prow;
// a crescent crown stands over it and a crescent jaw hangs under it. Behind come three tiers of crescent wings, each a little lower and
// further back than the last, so that from below the whole animal nests like ripples round a stone.
// Light is born in a lantern in the belly and travels outwards through every tier as widening rings. Veils trail from each tip.
// The back is dappled like a mackerel sky, storm-dark at the front and white at the hem; only those beneath it ever see the colours.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, sat, mul, norm, sub, add, mad, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, TAU = PI * 2;
const cat = (K, t) => { const m = K.length - 1, f = clamp(t, 0, 1) * m, i = Math.min(m - 1, Math.floor(f)), q = f - i, a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(m, i + 2)]; return 0.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q * q * q); };
// Right-hand wings, seen from above: x, leading edge, trailing edge and height at five stations from body to tip.
const TIER = [
  { x: [0.2, 3.3, 6.5, 9.1, 10.5], le: [-1.6, -3.0, -2.8, -0.9, 2.9], te: [2.2, 1.7, 1.1, 1.35, 2.92], y: [0.55, 2.0, 2.75, 2.2, 0.45], ribs: 9, wb: 5, fb: 4, up: 'chest', px: 0.62 },
  { x: [0.2, 2.6, 5.0, 6.9, 7.9], le: [0.5, -0.15, 0.6, 2.6, 5.9], te: [4.4, 4.05, 3.8, 4.4, 5.92], y: [-0.05, 0.5, 0.35, -0.6, -2.2], ribs: 7, wb: 4, fb: 3, up: 'body', px: 0.55 },
  { x: [0.12, 1.7, 3.3, 4.6, 5.3], le: [2.9, 2.65, 3.8, 6.1, 9.4], te: [6.1, 6.25, 6.5, 7.6, 9.42], y: [-0.33, -0.58, -1.2, -2.4, -4.0], ribs: 5, wb: 3, fb: 0, up: 'hip', px: 0.4 }
];
const lin = n => Array.from({ length: n + 1 }, (_, i) => i / n);

// Weights along a run of bones with no kink where one bone hands over to the next.
const ease = (ids, t) => { const f = clamp(t * ids.length - 0.5, 0, ids.length - 1), i = Math.min(ids.length - 2, Math.floor(f)), g = ss(0, 1, f - i); return [[ids[i], 1 - g], [ids[i + 1], g]]; };
// One face of a sheet on the grid us x vs. It always faces the way q.n points, so thick and thin parts can share one surface.
function grid(k, us, vs, fn, o) {
  if (k.dry) return; const x = k.x, st = x.p.length / 3, e = 0.003, W = vs.length; let vote = 0, own = false;
  for (const u of us) for (const v of vs) { const q = fn(u, v), a = fn(Math.min(1, u + e), v).p, b = fn(Math.max(0, u - e), v).p, c = fn(u, Math.min(1, v + e)).p, d = fn(u, Math.max(0, v - e)).p, m = cross(sub(a, b), sub(c, d)), n = len(m) < 1e-9 ? q.n : norm(m); vote += dot(n, q.n); const g = q.nb ? norm(mix3(mul(n, dot(n, q.n) < 0 ? -1 : 1), q.nb, q.nk)) : n; k.vtx(q.p, g, q.w, { ...o, ...q, n: 0 }); own ||= !!q.nb; }
  if (vote < 0 && !own) for (let i = st * 3; i < x.n.length; i++) x.n[i] = -x.n[i];
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = st + i * W + j, b = a + W; vote < 0 ? x.i.push(a, b + 1, b, a, a + 1, b + 1) : x.i.push(a, b, b + 1, a, b + 1, a + 1); }
}
// A rod through fn(t) -> {p, r, w, ...}, with free choice of weights.
function rod(k, steps, seg, fn, o, sides) {
  if (k.dry) return; const n = Math.max(2, Math.round(steps * [1, 0.5, 0.3][k.lod])), m = sides ? sides[k.lod] : k.lod ? 3 : seg, st = k.x.p.length / 3;
  for (let i = 0; i <= n; i++) { const t = i / n, q = fn(t), T = norm(sub(fn(Math.min(1, t + 0.01)).p, fn(Math.max(0, t - 0.01)).p)), b = norm(cross(T, Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), c = cross(b, T); for (let a = 0; a <= m; a++) { const g = a / m * TAU, d = [0, 1, 2].map(e => b[e] * C(g) + c[e] * S(g)); k.vtx([0, 1, 2].map(e => q.p[e] + d[e] * q.r), d, q.w, { ...o, ...q }); } }
  for (let i = 0; i < n; i++) for (let a = 0; a < m; a++) { const q = st + i * (m + 1) + a; k.x.i.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); }
}
// A round lamp set in the skin: a dome whose rim lies below the surface, so it never hangs in the air.
function lamp(k, c, n, a, w, o) {
  if (k.dry) return; const m = [6, 4, 4][k.lod], st = k.x.p.length / 3, x = norm(cross(Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], n)), y = cross(n, x), at = (g, q, h) => [0, 1, 2].map(e => c[e] + (x[e] * C(g) + y[e] * S(g)) * a * q + n[e] * h * a);
  k.vtx(at(0, 0, 0.62), n, w, { ...o, glow: 1 }); for (const [q, h, g, z] of [[0.68, 0.42, 0.85, 0.8], [1, -0.4, 0.1, 2]]) for (let i = 0; i < m; i++) { const t = i / m * TAU; k.vtx(at(t, q, h), norm([0, 1, 2].map(e => n[e] + (x[e] * C(t) + y[e] * S(t)) * z)), w, { ...o, glow: g }); }
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, p = st + 1; k.x.i.push(st, p + i, p + j, p + i, p + m + i, p + m + j, p + i, p + m + j, p + j); }
}
// Sculpt one part at its own cell size, so the face can be fine while the hull stays light. fix(bones, p, n) may return new weights and paint.
function carve(k, F, h, fix, steps = [1, 2.4, 4.4]) {
  if (k.dry) return; const g = polygonize(F, h * steps[k.lod], null), x = k.x, st = x.p.length / 3;
  for (let i = 0; i < g.n; i++) { const p = [0, 1, 2].map(a => g.pos[i * 3 + a]), n = [0, 1, 2].map(a => g.nor[i * 3 + a]), w = []; for (let a = 0; a < 4; a++) if (g.bw[i * 4 + a] > 0) w.push([g.bi[i * 4 + a], g.bw[i * 4 + a]]); const f = fix ? fix(w, p, n) : { w }; k.vtx(p, n, f.w || w, { ao: g.ao[i] * (f.shade ?? 1), region: g.at[i * 5], s: g.at[i * 5 + 1], glow: g.at[i * 5 + 2], thin: g.at[i * 5 + 3], ...f.o }); }
  for (const i of g.idx) x.i.push(i + st);
}

export default {
  id: 'manta', name: 'Cloud mantle', kind: 'flyer', height: 6, headSize: 1.7, head: 'head', size: [0.8, 1.2], young: 0.35, herd: [1, 3], walk: 7, run: 17, alt: [28, 90], voice: 'choir', studioPal: 'verdant', biomes: ['verdant', 'glacial', 'archipelago', 'dune'], lookLimit: [0.65, 0.6], ride: { bone: 'chest', at: [0, 0.85, -1.35] },
  build(k, r, P) {
    const span = r.range(0.95, 1.06), sweep = r.range(-0.5, 0.7), arch = r.range(0.85, 1.2), scal = r.range(0.55, 0.9), extra = r.int(-1, 1), long = r.range(0.85, 1.2), crown = r.range(0.92, 1.12), horn = r.range(0.92, 1.12), jit = Array.from({ length: 260 }, () => r());
    // colour: storm and cloud above; below, a violet moon, two sea-coloured ones, and amber lamps. On ice the back darkens and the belly warms, or it would vanish
    const ice = P.kind === 'glacial' ? 1 : 0, cloud = mix3(P.sand, [1, 1, 1], 0.55), sea = P.sea[1], deep = mix3(P.sea[0], [0.1, 0.03, 0.32], 0.58), storm = mix3(mix3(P.sea[0], P.rock[0], 0.35), [0.05, 0.05, 0.16], 0.35), aqua = mix3(mix3(sea, [1, 1, 1], 0.12), [1, 0.34, 0.3], 0.86 * ice);
    const cool = P.glow || mix3(sea, [0.2, 0.75, 1], 0.45), lampC = mix3(P.leaf[2], [1, 0.5, 0.12], 0.5 + 0.35 * ice), ring = { pulse: PULSE.WAVE, pulseSpeed: 0.16, pulseFreq: 2.2 };
    k.skin(R.BODY, { a: storm, b: mix3(cloud, storm, 0.12 + 0.3 * ice), c: mix3(deep, sea, 0.35), pattern: PATTERN.FADE, scale: 1.6, sharp: 0.1, rough: 0.5, bump: BUMP.WRINKLES, bumpScale: 7, bumpAmt: 0.85, counter: 0.85, irid: 0.12, glow: cool, glowAmt: 0.9, ...ring });
    k.skin(R.FIN, { a: mix3(storm, mix3(cloud, sea, 0.4), 0.2), b: mix3(storm, mix3(cloud, sea, 0.45), 0.55), c: cloud, pattern: PATTERN.VEINS, scale: 34, sharp: 0.3, rough: 0.55, thin: 0, counter: 0, irid: 0.1, bump: BUMP.WRINKLES, bumpScale: 7, bumpAmt: 0.3, glow: mix3(cloud, storm, 0.3 * ice), glowAmt: 0.012 });
    k.skin(R.BELLY, { a: mix3(deep, sea, 0.35), b: mix3(aqua, cloud, 0.35), c: aqua, pattern: PATTERN.VEINS, scale: 40, sharp: 0.5, rough: 0.42, thin: 0, counter: 0, irid: 0.16, glow: mix3(cool, [1, 0.3, 0.26], 0.88 * ice), glowAmt: 1 - 0.15 * ice, ...ring });
    k.skin(R.HORN, { a: mix3(deep, [0.2, 0.05, 0.5], 0.5), b: mix3(mix3(sea, [1, 1, 1], 0.3), [0.6, 0.5, 1], 0.45 + 0.25 * ice), c: mix3(aqua, [0.6, 0.5, 1], 0.6 * ice), pattern: PATTERN.VEINS, scale: 40, sharp: 0.5, rough: 0.42, thin: 0, counter: 0, irid: 0.2, glow: mix3(cool, [0.34, 0.14, 1], 0.68), glowAmt: 1.3, ...ring });
    k.skin(R.CREST, { a: mix3(aqua, lampC, 0.15), b: sea, c: cloud, rough: 0.4, thin: 0.5, counter: 0, glow: mix3(lampC, cool, 0.3), glowAmt: 2.4, ...ring });
    k.skin(R.GLOW, { a: lampC, b: lampC, c: lampC, rough: 0.25, thin: 0.6, counter: 0, glow: lampC, glowAmt: 6, ...ring });
    k.skin(R.SHELL, { a: mix3(lampC, cloud, 0.4), b: mix3(deep, lampC, 0.35), c: lampC, pattern: PATTERN.VEINS, scale: 13, sharp: 0.5, rough: 0.15, thin: 0.9, counter: 0, glow: lampC, glowAmt: 2.6, ...ring });
    k.skin(R.EYE, { a: mul(mix3(lampC, [1, 0.75, 0.3], 0.3), 0.9), b: mul(mix3(lampC, [0.6, 0.06, 0.2], 0.7), 0.2), c: [0.006, 0.008, 0.016], glow: mix3(lampC, [1, 0.3, 0.05], 0.4), glowAmt: 0.4, pattern: 0 });
    // ---- bones
    const root = k.bone('body', null, [0, 0, 0]), chest = k.bone('chest', root, [0, 0.05, -0.7]), neck0 = k.bone('neck0', chest, [0, 0.05, -1.9]), neck1 = k.bone('neck1', neck0, [0, 0.02, -2.45]), head = k.bone('head', neck1, [0, -0.02, -3.0]), jaw = k.bone('jaw', head, [0, -0.2, -2.75]);
    const hip = k.bone('hip', root, [0, 0, 1.3]), tail0 = k.bone('tail0', hip, [0, -0.04, 2.7]), tail1 = k.bone('tail1', tail0, [0, -0.1, 4.0]), tail2 = k.bone('tail2', tail1, [0, -0.16, 5.2]);
    const HL = [[0, 0.2, -3.1], [0, 0.06, -1.9], [0, 0.03, -0.9], [0, -0.02, 0.2], [0, -0.03, 1.3], [0, -0.05, 2.7], [0, -0.1, 4.0], [0, -0.16, 5.2], [0, -0.22, 6.4]], HR = [0.17, 0.52, 0.7, 0.66, 0.52, 0.38, 0.25, 0.14, 0.015], HB = [neck1, neck0, chest, root, hip, tail0, tail1, tail2, tail2];
    const hull = z => { let i = 0; while (i < 7 && z > HL[i + 1][2]) i++; const q = sat((z - HL[i][2]) / (HL[i + 1][2] - HL[i][2])); return { i, q, y: mix(HL[i][1], HL[i + 1][1], q), r: mix(HR[i], HR[i + 1], q), w: [[HB[i], 1 - q], [HB[i + 1], q]] }; };
    // ---- wing surfaces: t from body to tip, c from leading to trailing edge. Ribs fan out from the shoulder; the skin swells between them
    const heart = [0, -0.5, -0.5], far = p => sat(Math.hypot(p[0] - heart[0], (p[1] - heart[1]) * 0.6, p[2] - heart[2]) / 12.5), fine = [1, 0.8, 0][k.lod];
    const W = TIER.map((T, i) => { const ribs = Math.max(4, T.ribs + (i < 2 ? extra : 0)); return { ...T, ribs,
      cell(t, c) { const q = Math.pow(sat((c - 0.08) / 0.92), 1 / 1.55), g = ribs * t / Math.max(0.02, 1 - Math.pow(1 - q, 1.75)); return g >= ribs ? 0 : S(PI * (g - Math.floor(g))) * ss(0.2, 0.5, c); },
      at(t, c) {
        const le = cat(T.le, t) + sweep * t * t, te = cat(T.te, t) + sweep * t * t, g = ribs * t, j = Math.min(ribs - 1, Math.floor(g)), wear = 0.6 + 0.65 * jit[i * 20 + j], lobe = scal * (1 - i * 0.15) * wear * (Math.pow(Math.max(0, S(PI * Math.pow(g - j, 1.35))), 0.7) - 0.4) * ss(1, 0.88, t) * ss(0, 0.06, t), ch = te - le, x = cat(T.x, t) * span, y = T.y[0] + (cat(T.y, t) - T.y[0]) * mix(arch, 1, ss(0.45, 1, t));
        return [x, y - [0.13, 0.09, 0.09][i] * Math.max(0, ch) * c * c - 0.22 * Math.pow(1 - c, 4) * ss(0, 0.2, t) + fine * (0.13 * this.cell(t, c) * ss(0, 0.1, t) + 0.07 * S(t * 34 + i * 2) * c * c * c * ss(0.05, 0.3, t)), mix(le, te, c) + lobe * Math.pow(c, 6)];
      } }; });
    const wings = []; k.mirror((s, n) => W.forEach((T, i) => {
      const at = (t, c) => { const p = T.at(t, c); p[0] *= s; return p; }, b = []; for (let j = 0; j < T.wb; j++) { const p = j ? at(j / T.wb, 0.3) : [s * T.px, T.y[0], at(0, 0.3)[2]]; b.push(k.bone('w' + i + n + j, j ? b[j - 1] : T.up, p)); }
      const f = []; for (let j = 0; j < T.fb; j++) { const t = (j + 0.75) / T.fb * 0.92; f.push(k.bone('f' + i + n + j, b[Math.min(T.wb - 1, Math.floor(t * T.wb))], at(t, 0.42))); }
      // the outward side of the lower skin, for setting ribs and lamps into it
      const down = (t, c) => { const p = at(t, c), a = at(Math.min(1, t + 0.004), c), d = at(Math.max(0, t - 0.004), c), e = at(t, Math.min(1, c + 0.01)), g = at(t, Math.max(0, c - 0.01)), m = norm(cross(sub(e, g), sub(a, d))); return { p, n: m[1] * 1 > 0 && t < 0.9 || m[1] > 0.05 ? mul(m, -1) : m }; };
      wings.push({ T, i, s, n, at, b, f, down });
    }));
    const weigh = (w, t, c, z) => { const q = ss(0, 0.1, t), o = ease(w.b, t), fw = w.f.length ? 0.85 * ss(0.4, 1, c) * ss(0.08, 0.24, t) : 0, out = o.map(([b, v]) => [b, v * q * (1 - fw)]); if (q < 1) for (const [b, v] of hull(z).w) out.push([b, v * (1 - q)]); if (fw > 0) { const g = clamp(t / 0.92 * w.f.length - 0.75, 0, w.f.length - 1), j = Math.min(w.f.length - 2, Math.floor(g)); out.push([w.f[j], fw * (1 - g + j)], [w.f[j + 1], fw * (g - j)]); } const sum = new Map(); for (const [b, v] of out) sum.set(b, (sum.get(b) || 0) + v); return [...sum].filter(x => x[1] > 0.004); };
    // ---- body: a slim spindle for the moons to hang on. Cloud above, the colours of the wings below
    const F = new Flesh(), low = { k: 0.3, glow: 0.4 }, cut0 = 1.9, tOf = (T, x) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (cat(T.x, m) * span < x) a = m; else b = m; } return a; }, coat = p => 0.12 + 0.8 * ss(-2.6, 1.5, p[2]);
    for (let i = 0; i < 5; i++) { const A = HL[i], last = i === 4, h = hull(2.35), B = last ? [0, h.y, 2.35] : HL[i + 1], rb = last ? h.r * 0.86 : HR[i + 1], o = { bone: [HB[i], HB[i + 1]], s: [coat(A), coat(B)], sq: [0.92, 1, 1] }; F.cone([0, A[1] + (i ? 0.05 : 0), A[2]], [0, B[1] + 0.05, B[2]], HR[i], rb, { k: 0.3, ...o }).cone([0, A[1] - (i ? 0.17 : -0.02), A[2]], [0, B[1] - (last ? 0.05 : 0.17), B[2]], HR[i] * 0.88, rb * 0.88, { ...low, ...o }); }
    // shoulders: muscle flows out along the leading edge and thins into the spar
    for (const w of wings) if (w.i < 2) { const R0 = [0.4, 0.29][w.i], te = 0.42, n = 7, q = Array.from({ length: n + 1 }, (_, j) => { const p = w.at(te * j / n, 0.018); if (j < 3) { p[1] -= [0.22, 0.08, 0.02][j]; p[2] += [0.4, 0.16, 0.04][j]; } return p; }), rs = j => mix(R0, 0.095, Math.pow(j / n, 0.55)); w.arm = t => { const f = t / te * n, j = Math.min(n - 1, Math.floor(f)); return t < te ? { p: [0, 1, 2].map(a => mix(q[j][a], q[j + 1][a], f - j)), r: rs(f) } : null; }; for (let j = 0; j < 2; j++) F.cone(q[j], q[j + 1], rs(j) * [0.92, 0.72][j], rs(j + 1) * [0.72, 0.35][j], { bone: w.b[0], k: [0.34, 0.1][j], s: [0.34, 0.2] }); }
    carve(k, F, 0.135, (wt, p, n) => { const out = new Map(), add = (b, v) => out.set(b, (out.get(b) || 0) + v); for (const [b, v] of wt) { const w = wings.find(q => q.b[0] === b); if (!w) for (const [h, q] of hull(p[2]).w) add(h, v * q); else for (const [h, q] of weigh(w, tOf(w.T, Math.abs(p[0])), 0.05, p[2])) add(h, v * q); } return p[2] < -2.75 && n[2] < -0.45 && k.lod < 2 ? { w: [...out], shade: 0.2, o: { s: 0, glow: 0 } } : { w: [...out] }; });
    grid(k, lin(k.seg(26)), lin(k.seg(18)), (u, v) => { const z = mix(cut0, 6.4, u), h = hull(z), a = -TAU * v, q = h.r; return { p: [C(a) * q * 0.92, h.y + S(a) * q * (S(a) < 0 ? 1.12 : 1.05), z], n: [C(a), S(a), 0], w: h.w, s: 0.9, glow: 0.35 * ss(0.1, -0.5, S(a)) }; }, { region: R.BODY, thin: 0 });

    // ---- head: two crescent moons, one above the other, built like the wings: a dark blunt leading edge that thins and pales towards the back.
    // The horns sweep back past the neck. The lower moon is the jaw, and the mouth is the whole gap between them
    const crescent = (Rx, Rz, zc, W, H, y0, drop, low, orb) => {
      const mid = t => { const a = t * 1.75; return { a, p: [Rx * horn * S(a) * (1 + 0.1 * Math.pow(Math.abs(t), 4)), y0 - drop * t * t, zc - Rz * C(a) + 0.62 * Math.pow(Math.abs(t), 4)], w: W * Math.pow(Math.max(0, C(t * PI / 2)), 1.1) + 0.02, h: H * Math.pow(Math.max(0, C(t * PI / 2)), 0.85) * (1 + orb * Math.exp(-Math.pow((Math.abs(t) - 0.29) / 0.13, 2))) + 0.012 }; };
      return { mid, at(t, g) { const m = mid(t), c = 0.5 - 0.5 * C(g), y = S(g), line = k.lod ? 0 : 0.03 * S(c * 44) * ss(0.22, 0.4, c) * ss(1, 0.8, c), p = [m.p[0] - S(m.a) * m.w * c, m.p[1] + y * m.h * (1.18 - 0.75 * c) * (y < 0 ? low : 1) * (1 + line) + 0.05 * c, m.p[2] + C(m.a) * m.w * c]; return { p, c, y }; } };
    };
    const M0 = crescent(1.7, 1.6, -2.62, 1.35, 0.42, 0.08, 0.16, 0.8, 0.3), M1 = crescent(1.16, 1.0, -2.62, 0.9, 0.07, -0.145, 0.13, 1, 0), pit = p => sat(1.25 * (1 - Math.hypot(p[0] / 0.86, (p[2] + 3.34) / 0.36)));
    const shape = (M, bone, hole, flip, region) => grid(k, lin((flip > 0 ? [56, 28, 18] : [38, 20, 14])[k.lod]), lin((flip > 0 ? [36, 16, 9] : [22, 10, 8])[k.lod]), (u, v) => { const t = u * 2 - 1, q = M.at(t, v * TAU), o = pit(q.p) * (q.y * flip < 0 ? 1 : 0), e = 1e-3, m = M.mid(t); if (o > 0) { const lim = M.at(t, TAU - v * TAU).p[1] - 0.025 * flip, y = q.p[1] + hole * flip * Math.sqrt(o); q.p[1] = flip > 0 ? Math.max(q.p[1], Math.min(y, lim)) : Math.min(q.p[1], Math.max(y, lim)); } return { p: q.p, n: [S(m.a) * (0.5 - q.c), q.y, -C(m.a) * (0.5 - q.c)], w: bone, s: o > e ? 0 : 0.06 + 0.8 * ss(0.3, 1, q.c) * (q.y > 0 ? 1 : 0.5), ao: mix(1, 0.22, ss(0, 0.2, o)) * (flip < 0 && q.y > 0 ? 0.6 : 1), u: q.c * 0.2, v: Math.abs(t) * 0.5, glow: flip < 0 ? 0.3 * ss(0, -0.6, q.y) : (q.y < 0 && o < e ? 0.35 * ss(0, -0.7, q.y) * ss(0, 0.25, q.c) : 0) + (k.lod || o > e ? 0 : 0.34 * Math.pow(0.5 + 0.5 * C(v * TAU * 9), 3) * ss(0.12, 0.3, q.c) * ss(0.98, 0.8, q.c) * ss(1, 0.75, Math.abs(t))) }; }, { region, thin: 0 });
    shape(M0, head, 0.24, 1, R.BODY); shape(M1, jaw, 0.04, -1, R.BODY);
    const ER = 0.225, onMoon = (X, t0) => { let t = t0, g = 0, D = 0.25, G0 = 1, best = 1e9; for (let n = 0; n < 7; n++) { const ct = t, cg = g; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const tt = ct + D * i / 3, gg = cg + G0 * j / 3, d = len(sub(M0.at(tt, gg).p, X)); if (d < best) { best = d; t = tt; g = gg; } } D *= 0.42; G0 *= 0.42; } const p = M0.at(t, g).p, n = norm(cross(sub(M0.at(t + 0.004, g).p, M0.at(t - 0.004, g).p), sub(M0.at(t, g + 0.02).p, M0.at(t, g - 0.02).p))); return { p, n: dot(n, sub(p, add(M0.mid(t).p, [0, 0, 0.3]))) < 0 ? mul(n, -1) : n, c: 0.5 - 0.5 * C(g), up: S(g) }; };
    k.mirror(s => {
      const t0 = s * 0.29, m = M0.mid(t0), f = norm([S(m.a), -0.26, -C(m.a)]), E = add(mad(m.p, f, -0.085), [0, -0.035, 0]), up = norm(mad([0, 1, 0], f, -f[1])), bk = cross(f, up), back = bk[2] < 0 ? mul(bk, -1) : bk, at = (a, q, d) => [0, 1, 2].map(i => E[i] + back[i] * C(a) * q + up[i] * S(a) * q + f[i] * d);
      k.eye(E, ER, f, head); const slit = a => { const x = C(a + 0.24), y = S(a + 0.24); return Math.pow(Math.pow(Math.abs(x) / 0.198, 1.75) + Math.pow(Math.abs(y) / (y > 0 ? 0.098 : 0.138), 1.75), -1 / 1.75); };
      const nu = [40, 18, 10][k.lod], rim = k.dry ? [] : lin(nu).map(u => { const a = u * TAU, q = 0.33 + 0.12 * Math.pow(Math.abs(C(a)), 2); return onMoon(at(a, q, -0.02), t0); });
      grid(k, lin(nu), lin([14, 6, 4][k.lod]), (u, v) => { const a = u * TAU, q0 = slit(a), h = Math.sqrt(ER * ER - q0 * q0), hood = Math.max(0, S(a + 0.24)), g = clamp(u, 0, 1) * nu, j = Math.min(nu - 1, Math.floor(g)), rm = mix3(rim[j].p, rim[j + 1].p, g - j), rn = norm(mix3(rim[j].n, rim[j + 1].n, g - j)), rs = 0.06 + 0.8 * ss(0.3, 1, rim[j].c) * (rim[j].up > 0 ? 1 : 0.5), K = [[q0 * 0.96, h - 0.012], [q0, h + 0.016 + 0.012 * hood], [q0 + 0.018, h + 0.022 + 0.018 * hood]].map(c => at(a, c[0], c[1])), w = v * 4, L = K[2]; let p; if (w < 2) p = mix3(K[Math.floor(w)], K[Math.floor(w) + 1], w % 1); else { const q = (w - 2) / 2, bul = 0.045 * S(PI * q) * (1 - q); p = mad(mix3(L, rm, q), f, bul + (q > 0.97 ? -0.012 : 0)); } return { p, n: f, nb: rn, nk: ss(0.68, 0.97, v), w: head, s: mix(0.05, rs, ss(0.7, 1, v)), glow: 0.6 * ss(0.5, 0.58, v) * ss(0.78, 0.62, v), ao: mix(0.4, 1, ss(0.1, 0.5, v)) }; }, { region: R.BODY, thin: 0 });
      // small lamps run along the edge of the moon from the eye to the tip of the horn
      for (let i = 0; i < 7; i += k.lod + 1) { const t = s * (0.5 + 0.078 * i), q = M0.at(t, TAU - 0.5), n = norm([S(M0.mid(t).a), -0.45, -C(M0.mid(t).a)]); lamp(k, q.p, n, 0.034 - 0.003 * i, head, { region: R.GLOW, s: 0.05 + 0.02 * i }); }
    });
    // behind the edge, arch within arch of light, seen when it calls or feeds
    for (let i = 0; i < 5; i += k.lod + 1) rod(k, 16, 4, t => { const a = PI * t, q = 1 - 0.13 * i; return { p: [C(a) * 0.56 * q, -0.2 + S(a) * 0.15 * q, -3.62 + 0.11 * i - 0.12 * S(a)], w: head, r: 0.013, s: 0.02 * i, glow: 0.85 - 0.1 * i }; }, { region: i % 2 ? R.GLOW : R.CREST });

    // crown: the smallest of the winged moons. It lifts with curiosity and lies flat in fear
    const cr = [-1, 1].map((s, i) => k.bone('crown' + 'LR'[i], head, [s * 0.3, 0.44, -3.6])), nick = (a, n) => (Math.pow(Math.abs(S(PI * n * a + PI / 2)), 0.6) - 0.5) * ss(1, 0.85, Math.abs(a));
    const cq = (t, c) => { const a = Math.abs(t), g = t * 1.5, w = 1.3 * Math.pow(Math.max(0, C(t * PI / 2)), 0.55) + 0.02, e = c * (1 + 0.13 * nick(t, 5.5) * c * c * (1 - a) * ss(0.42, 0.6, a)); return [2.05 * crown * S(g) * (1 + 0.12 * a * a * a) - S(g) * w * e * 0.75, 0.46 + 0.76 * S(a * PI * 0.62) - 0.78 * a * a + 0.3 * c * Math.pow(1 - a, 3) - 0.05 * c * c - 0.08 * Math.pow(1 - c, 2.2), -4.0 + 2.0 * (1 - C(g)) + 0.5 * Math.pow(a, 4) + C(g) * w * e]; }, cw = t => { const a = ss(0.05, 0.4, Math.abs(t)); return a > 0 && a < 1 ? [[head, 1 - a], [cr[t < 0 ? 0 : 1], a]] : [[a ? cr[t < 0 ? 0 : 1] : head, 1]]; };
    const vc = lin([56, 28, 14][k.lod]), cc = lin([8, 4, 2][k.lod]);
    for (const [region, e] of [[R.FIN, 1], [R.BELLY, -1]]) grid(k, cc, vc, (c, v) => { const t = v * 2 - 1, a = Math.abs(t), p = cq(t, c); p[1] += 0.012 * e; return { p, n: [0, e, 0], w: cw(t), s: 0.12 + 0.75 * a * (0.6 + 0.4 * c), u: c * 0.3, v: a * 0.5, region, thin: 0.5 + 0.4 * c, glow: e < 0 ? 0.1 + 0.35 * c : 0.75 * ss(0.15, 0.9, c) }; });
    rod(k, 44, 6, v => { const t = v * 2 - 1; return { p: cq(t, 0.02), w: cw(t), r: 0.075 * (1 - 0.8 * Math.abs(t)), s: 0.15 }; }, { region: R.BODY });
    if (k.lod < 2) k.mirror(s => { for (let i = 0; i < 9; i += k.lod + 1) for (let e = 0; e < 2; e++) { const t = s * (0.2 + i * 0.09), c = 0.42 + e * 0.34, p = cq(t, c), n = norm(cross(sub(cq(t, c + 0.02), p), sub(cq(t + 0.01, c), p))); p[1] -= 0.012; lamp(k, p, n[1] > 0 ? mul(n, -1) : n, (0.04 - 0.0028 * i) * (e ? 0.75 : 1), cw(t), { region: R.GLOW, s: 0.03 + 0.025 * i }); } });
    // gorget: the skin of the throat, slung between the jaw and the chest. It grows from the jaw, so it opens with it
    const gq = (t, c) => { const a = Math.abs(t), A = M1.at(t, TAU - 1.3).p, B = [1.16 * horn * t, -0.4 + 0.04 * a, -2.0 + 0.4 * a + 0.12 * nick(t, 2.5) * ss(0.25, 0.5, a)], p = mix3(A, B, c); p[1] += 0.03 * (1 - c) - 0.09 * S(PI * c) * (1 - a * a); return p; }, gw = (t, c) => { const q = ss(0, 1, c), a = ss(0.3, 0.9, Math.abs(t)); return [[jaw, 1 - q], [neck1, q * (1 - a)], [head, q * a]].filter(e => e[1] > 1e-3); };
    for (const [region, e] of [[R.FIN, 1], [R.BODY, -1]]) grid(k, cc, lin([36, 18, 10][k.lod]), (c, v) => { const t = v * 2 - 1, p = gq(t, c); p[1] += 0.01 * e; return { p, n: [0, e, 0], w: gw(t, c), s: 0.05 + 0.5 * c, u: c * 0.3, v: Math.abs(t) * 0.5, region, thin: 0.4, glow: e < 0 ? 0.12 + 0.55 * ss(0.55, 1, c) + (k.lod ? 0.1 : 0.22 * (Math.round(c * 8) % 2)) * (1 - c) : 0.6 }; });
    if (k.lod < 2) k.mirror(s => { for (let e = 0; e < 3; e++) for (let i = 0; i < 6 - e; i += k.lod + 1) { const t = s * (0.09 + i * 0.155), c = 0.3 + 0.24 * e, p = gq(t, c), n = norm(cross(sub(gq(t, c + 0.02), p), sub(gq(t + 0.01, c), p))); p[1] -= 0.01; lamp(k, p, n[1] > 0 ? mul(n, -1) : n, (0.04 - 0.004 * i) * (1 - 0.18 * e), gw(t, c), { region: R.GLOW, s: 0.03 + 0.05 * e + 0.02 * i }); } });

    // ---- the lantern in the belly
    grid(k, lin(k.seg(30)), lin(k.seg(22)), (u, v) => { const a = -TAU * v, q = Math.pow(S(PI * mix(0.01, 0.99, Math.pow(u, 0.85))), 0.95), rib = 1 + 0.05 * Math.pow(Math.abs(S(a * 5.5)), 0.7), z = mix(-1.95, 1.75, u), h = hull(z); return { p: [C(a) * q * 0.34 * rib, h.y - h.r * 1.0 - 0.02 - S(a) * q * 0.3 * rib, z], n: [C(a), -S(a), 0], w: h.w, s: 0, u, v, glow: 0.02 + (0.12 + 0.3 * Math.pow(Math.abs(S(a * 5.5)), 2)) * Math.pow(Math.max(0, S(a)), 1.2) * q * q * (0.7 + 0.3 * C(u * 40)) }; }, { region: R.SHELL, thin: 0.9 });
    for (let i = 0; i < 12; i += k.lod > 1 ? 3 : 1) { const z = 1.95 + i * 0.36, h = hull(z); lamp(k, [0, h.y - h.r * 1.12, z], [0, -1, 0], mix(0.06, 0.025, i / 12), h.w, { region: R.GLOW, s: far([0, h.y, z]) * 0.8 }); }

    // ---- membranes, spars, ribs and lamps
    let ji = 0; const per = [8, 4, 2][k.lod], cs = lin([12, 6, 3][k.lod]).map(c => 1 - Math.pow(1 - c, 1.25));
    for (const w of wings) {
      const { T, at, i } = w, hang = 0.02, under = i ? R.BELLY : R.HORN, ts = lin(T.ribs * per), size = [1, 0.75, 0.5][i];
      for (const [region, e] of [[R.FIN, 1], [under, -1]]) grid(k, cs, ts, (c, t) => {
        const p = at(t, c), f = far(p), cell = T.cell(t, c); p[1] += hang * e; const pane = cell * (0.55 + 0.45 * S(t * 31 + c * 7 + i));
        const row = 0.5 + 0.5 * S(PI * (c * 9 + 0.5 * S(t * 19 + i))), puff = ss(0.12, 0.85, cell) * ss(0.1, 0.8, row), drift = 0.5 + 0.5 * S(t * 11 + 4 * c + i * 2.1 + 1.4 * S(t * 23 - c * 7));
        return { p, n: [0, e, 0], w: weigh(w, t, c, p[2]), s: f, region, u: c * 0.6 * size, v: t * size, thin: mix(0.4, 0.95, pane), ao: e > 0 ? mix(0.62, 1, Math.max(cell, 1 - ss(0.2, 0.5, c))) : 1, glow: e < 0 ? 0.08 + 0.3 * c * c + 0.16 * pane : ss(0.06, 0.6, c) * ss(1, 0.95, c) * clamp(0.16 + 0.55 * puff * (0.45 + 0.75 * drift) + 0.5 * ss(0.55, 0.95, c), 0, 1) };
      });
      const edge = q => { const A = w.arm && w.arm(q), p = at(q, 0.012), r = 0.095 * Math.pow(1 - q, 0.7) + 0.016, e = ss(0.22, 0.42, q); return A ? { p: [0, 1, 2].map(a => mix(A.p[a], p[a], e)), r: mix(A.r, r, e) } : { p, r }; };
      rod(k, T.ribs * 5, 8, t => { const q = mix(i < 2 ? 0.05 : 0.02, 1, t), g = edge(q); return { p: g.p, w: weigh(w, q, 0.03, g.p[2]), r: g.r * mix(0.85, 1, ss(0.05, 0.13, q)), s: mix(0.26, 0.08, ss(0.05, 0.3, q)) }; }, { region: R.BODY }, [8, 5, 4]);
      // a string of small lamps lies on the skin just behind the spar; at a distance it is the only row left
      if (k.lod > 1) for (let j = 1; j < T.ribs; j++) { const q = j / T.ribs, d = w.down(q, cs[1]); lamp(k, mad(d.p, d.n, hang), d.n, mix(0.13, 0.07, q), weigh(w, q, cs[1], d.p[2]), { region: R.GLOW, s: far(d.p) }); }
      else if (!k.dry) for (let e = 0, n = [20, 16, 11][i] / (k.lod ? 2 : 1); e < n; e++) { const q = mix(0.14, 0.96, e / (n - 1)), d = w.down(q, 0.13); lamp(k, mad(d.p, d.n, hang), d.n, mix(0.042, 0.022, q), weigh(w, q, 0.13, d.p[2]), { region: R.GLOW, s: far(d.p) }); }
      const rib = (j, q) => { const tj = j / T.ribs; return [tj * (1 - Math.pow(1 - q, 1.75)), 0.08 + 0.92 * Math.pow(q, 1.55)]; };
      for (let j = 1; j < T.ribs; j++) {
        const J = jit[ji++ % 260]; if (!k.lod || (k.lod < 2 && j & 1)) rod(k, 18, 4, u => { const q = Math.pow(u, 1.45), [t, c] = rib(j, q), d = w.down(t, c); return { p: mad(d.p, d.n, hang + 0.012), w: weigh(w, t, c, d.p[2]), r: mix(0.024, 0.008, q) * (1 - i * 0.18), s: far(d.p), glow: 0.22 }; }, { region: R.CREST });
        if (k.lod < 2 && !k.dry) for (let e = 0, m = 9 - i * 2; e < m; e += k.lod + 1) { const q = mix(0.4, 0.98, (e + 0.3 * J) / (m - 0.7)), [t, c] = rib(j, q), d = w.down(t, c); lamp(k, mad(d.p, d.n, hang + 0.01), d.n, mix(0.05, 0.022, e / m) * (1 - i * 0.12) * (0.55 + 0.9 * jit[(ji * 7 + e * 13) % 260]), weigh(w, t, c, d.p[2]), { region: R.GLOW, s: far(d.p) }); }
      }
    }
    // ---- veils: long double ribbons from the wing tips and the end of the tail
    const veil = (name, par, n, o, D, strands, wd, s0) => {
      const b = []; for (let i = 0; i < n; i++) b.push(k.bone(name + i, i ? b[i - 1] : par, o.map((x, e) => x + D[e] * i / n)));
      strands.forEach(([len, dx, tw], si) => k.lod > 1 && si && n < 4 ? 0 : k.sheet(30, 3, (u, v) => { const c = (v - 0.5) * 2, q = u * len, a = tw + u * 4.2 * (si % 2 ? -1 : 1), h = wd * (0.35 + 0.65 * S(PI * Math.min(1, u * 1.15 + 0.12))) * Math.pow(1 - u, 0.35) + 0.01, wv = 0.22 * S(u * 11 + si * 2) * u; return { p: [o[0] + D[0] * q + C(a) * c * h + dx * Math.pow(u, 0.7) + wv, o[1] + D[1] * q + S(a) * c * h + 0.12 * S(u * 8 + si) * u, o[2] + D[2] * q], w: k.along(b, Math.min(1, q)), s: sat(s0 + (1 - s0) * u * 0.8), glow: 0.2 + 0.45 * u, region: si % 2 ? R.HORN : R.BELLY, thin: 0.9 }; }));
      k.chain(b, o.map((x, e) => x + D[e]), { stiff: 0.05, grav: 0.8, wind: 0.9, drag: 0.05 });
    };
    for (const w of wings) if (w.i < 2) { const o = w.at(0.985, 0.6), n = 3 - w.i; veil('v' + w.i + w.n, w.b[w.T.wb - 1], n, o, [w.s * 0.5, -1.2 + w.i * 0.3, (6.2 - w.i * 1.8) * long], [[1, 0, 0.4], [0.66, w.s * 0.35, 1.7]], 0.24 - w.i * 0.05, far(o)); }
    veil('veil', tail2, 4, [0, -0.2, 6.0], [0, -0.8, 7.6 * long], [[1, 0, 0.2], [0.72, 0.85, 1.2], [0.72, -0.85, 1.9]], 0.42, 0.5);
  },
  pose(p, c) {
    const m = c.m, M = c.mem, t = c.t, sp = c.speed / c.scale; if (!M.w) { M.w = []; for (const [i, nb, nf] of [[0, 5, 4], [1, 4, 3], [2, 3, 0]]) for (const n of ['L', 'R']) M.w.push({ i, s: n === 'L' ? -1 : 1, b: Array.from({ length: nb }, (_, j) => p.id('w' + i + n + j)), f: Array.from({ length: nf }, (_, j) => p.id('f' + i + n + j)) }); M.ph = c.seed * 30; }
    const fast = ss(8, 17, sp), rest = m.rest, calm = 1 - rest; M.ph += c.dt * (0.92 + 0.03 * Math.min(sp, 20) + m.fear * 0.8 + m.show * 0.15) * (1 - 0.55 * rest);
    const ph = M.ph, soar = 0.8 + 0.2 * S(t * 0.17 + c.seed * 20), amp = soar * (1 + 0.3 * fast) * (1 - 0.72 * m.glide) * (1 - 0.7 * rest) * (1 - 0.45 * m.ridden) * (1 - 0.35 * m.alert) * (1 - 0.45 * m.show), beat = a => S(a + 0.3 * S(a)), bank = c.bank + clamp(c.turn, -1, 1) * 0.55, rise = clamp(c.climb, -1, 1) * 0.35;
    p.move('body', 0, -0.6 * amp * beat(ph - 0.35) + 0.12 * S(t * 0.5) - m.rest * 0.4, 0); p.turn('body', 0.075 * amp * C(ph - 0.6) + rise + 0.42 * m.show - 0.24 * m.feed + 0.1 * m.alert - 0.06 * fast + 0.24 * m.call, 0, bank);
    p.turn('chest', 0.05 * S(ph - 1.2) * amp + 0.02 * m.call, 0, 0); p.turn('hip', 0.06 * amp * S(ph - 1.9) + 0.14 * m.show, 0.05 * S(t * 0.4) - c.turn * 0.12, 0); for (let i = 0; i < 3; i++) p.turn('tail' + i, 0.07 * amp * S(ph - 2.4 - i * 0.6) + 0.05 * m.show + 0.1 * rest, 0.05 * S(t * 0.5 - i * 0.7) - c.turn * 0.1, 0);
    p.gaze(['neck0', 'neck1', 'head'], c.look[0] * 0.8 + c.turn * 0.25, c.look[1] * 0.75 - m.feed * 0.6 + m.call * 0.4 - m.show * 0.3 + m.alert * 0.22 - rest * 0.4 - 0.075 * amp * C(ph - 0.6) + 0.03 * S(t * 0.6)); p.turn('head', -m.feed * 0.12 + 0.05 * S(t * 0.8) * calm, 0, 0); p.turn('jaw', -(m.call * (0.6 + 0.05 * S(t * 3)) + m.feed * (0.5 + 0.14 * S(t * 1.6)) + 0.008 * (1 + S(t * 0.9))));
    const cw = 0.4 * m.alert + 0.32 * m.show + 0.22 * m.call - 0.3 * m.fear - 0.25 * rest + 0.04 * S(t * 1.1); const lag = (c.look[0] * 0.8 + c.turn * 0.25) * 0.55; p.turn('crownL', cw * 0.6, -lag, -cw); p.turn('crownR', cw * 0.6, -lag, cw); // the crown follows the head late, so it never swings into the wings
    // wings: one great wave. It runs out along each wing, and passes from pair to pair a quarter beat apart
    for (const w of M.w) {
      const k = w.i, s = w.s, n = w.b.length, a = ph - k * PI / 2, up = [0.05, -0.04, -0.09][k] * calm + m.alert * [0.16, 0.1, 0.02][k] + m.show * [0.24, 0.02, -0.16][k] + m.call * [0.16, 0.0, -0.1][k] - rest * [0.27, 0.27, 0.22][k] - m.fear * [0.13, 0.12, 0.1][k] - m.feed * 0.06, sw = 0.06 * fast + 0.09 * m.fear + 0.07 * rest;
      for (let j = 0; j < n; j++) { const q = a - j * 0.42, f = [0.19, 0.12, 0.12, 0.12, 0.13][j] * (1 - k * 0.08) * amp * beat(q), hold = up * (j ? 0.55 : 1) + (j === n - 1 ? 0.12 * m.glide + 0.14 * m.show : 0); p.turn(w.b[j], j ? 0.07 * amp * C(q) - 0.02 * rest : 0.05 * amp * C(q), j ? -s * sw * 0.8 : 0, s * (f + hold)); }
      for (let j = 0; j < w.f.length; j++) p.turn(w.f[j], 0.13 * S(a - j * 0.9 - 1.6) * (0.4 + amp) + 0.05 * S(t * 1.7 - j * 1.3 + k * 2 + s * 0.4) + 0.1 * rest, 0, 0);
    }
  }
};
