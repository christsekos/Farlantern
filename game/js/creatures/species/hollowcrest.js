// Hollowcrest: a peaceful plant-eater built like a pierced bone lantern. A pale outer shell of struts is draped over a dark
// inner body, and every line of the animal sweeps back from the beak: casque, brow and jaw each end in a free blade, then
// the back and the tail repeat them. Designed after the owner's own concept picture.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len, hex } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, NECK = 200, M = 259;
// The side view is drawn on a sheet: u to the right (towards the beak), v down, 259 units to the metre, ground at 960.
const g = (u, v, x = 0) => [x, (960 - v) / M, (690 - u) / M], U = p => 690 - p[2] * M, V = p => 960 - p[1] * M;

const onLine = (L, p) => { let bd = 1e9, bt = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1), d = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t); if (d < bd) { bd = d; bt = (i + t) / (L.length - 1); } } return [bt, bd]; };

// ---- A chart holds the coat as a height field over the drawing: how far a place lies inside a dark patch (+) or out on
// pale bone (-), in metres. Sampled per vertex it gives clean curved edges, and the same field raises the struts.
const LIM = 26, round = (P, n = 2) => { for (; n--;) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }); return P; };
const round3 = P => { const o = [], m = P.length - 1, n = m * 5; for (let i = 0; i <= n; i++) { const q = i / n * m, k = Math.min(m - 1, q | 0), t = q - k, G = j => P[clamp(j, 0, m)], c = a => { const p = G(k - 1)[a], b = G(k)[a], d = G(k + 1)[a], e = G(k + 2)[a]; return 0.5 * (2 * b + (d - p) * t + (2 * p - 5 * b + 4 * d - e) * t * t + (3 * b - p - 3 * d + e) * t * t * t); }; o.push([c(0), c(1), 0]); } return o; };
class Chart {
  constructor(u0, v0, u1, v1, st, fill = -LIM) { this.u0 = u0; this.v0 = v0; this.st = st; this.W = Math.ceil((u1 - u0) / st) + 2; this.H = Math.ceil((v1 - v0) / st) + 2; this.f = new Float32Array(this.W * this.H).fill(fill); }
  each(P, m, fn) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [u, v] of P) { a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } const { st, W, H, f } = this, i0 = Math.max(0, Math.floor((a - m - this.u0) / st)), i1 = Math.min(W - 1, Math.ceil((c + m - this.u0) / st)), j0 = Math.max(0, Math.floor((b - m - this.v0) / st)), j1 = Math.min(H - 1, Math.ceil((d + m - this.v0) / st)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f[j * W + i] = clamp(fn(this.u0 + i * st, this.v0 + j * st, f[j * W + i]), -LIM, LIM); return this; }
  patch(P, grow = 0) { P = round(P); return this.each(P, LIM, (u, v, f) => { let d = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j], x = bx - ax, y = by - ay, t = clamp(((u - ax) * x + (v - ay) * y) / (x * x + y * y), 0, 1); d = Math.min(d, (u - ax - x * t) ** 2 + (v - ay - y * t) ** 2); if (ay > v !== by > v && u < (bx - ax) * (v - ay) / (by - ay) + ax) c = !c; } d = Math.sqrt(d); return Math.max(f, (c ? d : -d) + grow); }); }
  static oval(cu, cv, a, b, w) { const c = C(w), s = S(w); return (u, v) => { const x = ((u - cu) * c + (v - cv) * s) / a, y = ((v - cv) * c - (u - cu) * s) / b, k = Math.hypot(x, y), q = Math.hypot(x / a, y / b) || 1e-6; return k < 0.02 ? Math.min(a, b) : k * (1 - k) / q; }; }
  // An oval patch; rim > 0 first clears a ring of bone round it.
  oval(cu, cv, a, b, w = 0, rim = 0) { const o = Chart.oval(cu, cv, a, b, w), r = Math.max(a, b); return this.each([[cu - r, cv - r], [cu + r, cv + r]], LIM, (u, v, f) => { const d = o(u, v); return Math.max(rim ? Math.min(f, -d - rim) : f, d); }); }
  // A pale strut along a line, w0 to w1 half width.
  rail(P, w0, w1) { const L = P.map(q => [q[0], q[1], 0]); return this.each(P, LIM + 8, (u, v, f) => { const [t, d] = onLine(L, [u, v, 0]); return Math.min(f, d - mix(w0, w1, t)); }); }
  // Raises (+) or creases (-) the skin along a line, w wide, by a units.
  fold(P, w, a) { const L = round3(P); return this.each(P, w * 2.6, (u, v, f) => { const [t, d] = onLine(L, [u, v, 0]); return f + a * Math.exp(-((d / w) ** 2)) * Math.min(1, 5 * t, 5 * (1 - t)); }); }
  at(u, v) { const x = clamp((u - this.u0) / this.st, 0, this.W - 1.001), y = clamp((v - this.v0) / this.st, 0, this.H - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * this.W + i, f = this.f; return (mix(mix(f[k], f[k + 1], a), mix(f[k + this.W], f[k + this.W + 1], a), b)) / M; }
}
// Pale struts stand proud, dark tissue lies between them and swells a little in the middle.
const lift = P => 0.011 * (1 - ss(-0.016, 0.008, P)) + 0.007 * ss(0.02, 0.085, P);

// Removes corners the eye would never miss: where skin is flat and no marking edge runs, a corner slides into a neighbour.
// Every kept corner stays exactly where it was. tough[i]: leave corner i alone; far: longest edge allowed.
function thin(P, N, idx, n, tough, far, passes) {
  const hit = new Int32Array(n), ring = [], far2 = far * far; let stamp = 0;
  for (let q = 0; q < passes; q++) {
    const m = idx.length, st = new Int32Array(n + 1), li = new Int32Array(m), lock = new Uint8Array(n); for (let i = 0; i < m; i++) st[idx[i] + 1]++; for (let i = 0; i < n; i++) st[i + 1] += st[i]; const fill = st.slice(0, n); for (let i = 0; i < m; i++) li[fill[idx[i]]++] = (i / 3) | 0; let gone = 0;
    for (let v = 0; v < n; v++) {
      const a = st[v], b = st[v + 1]; if (a === b || lock[v] || tough[v]) continue; ring.length = 0; stamp++; let flat = true; const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
      for (let i = a; i < b && flat; i++) for (let c = 0, t = li[i] * 3; c < 3; c++) { const w = idx[t + c]; if (w === v || hit[w] === stamp) continue; hit[w] = stamp; ring.push(w); if (lock[w] || N[w * 3] * nx + N[w * 3 + 1] * ny + N[w * 3 + 2] * nz < 0.965) { flat = false; break; } }
      if (!flat || ring.length !== b - a) continue; let best = -1, bq = 0.12;
      for (const u of ring) {
        let ok = 1e9; for (const w of ring) { const x = P[w * 3] - P[u * 3], y = P[w * 3 + 1] - P[u * 3 + 1], z = P[w * 3 + 2] - P[u * 3 + 2]; if (x * x + y * y + z * z > far2) { ok = -1; break; } } if (ok < 0) continue;
        for (let i = a; i < b; i++) { const t = li[i] * 3; let A = idx[t], B = idx[t + 1], G = idx[t + 2]; if (A === u || B === u || G === u) continue; if (A === v) A = u; else if (B === v) B = u; else G = u; const x1 = P[B * 3] - P[A * 3], y1 = P[B * 3 + 1] - P[A * 3 + 1], z1 = P[B * 3 + 2] - P[A * 3 + 2], x2 = P[G * 3] - P[A * 3], y2 = P[G * 3 + 1] - P[A * 3 + 1], z2 = P[G * 3 + 2] - P[A * 3 + 2], cx = y1 * z2 - z1 * y2, cy = z1 * x2 - x1 * z2, cz = x1 * y2 - y1 * x2, f = cx * nx + cy * ny + cz * nz, l = Math.sqrt(cx * cx + cy * cy + cz * cz), e = Math.max(x1 * x1 + y1 * y1 + z1 * z1, x2 * x2 + y2 * y2 + z2 * z2, (x1 - x2) ** 2 + (y1 - y2) ** 2 + (z1 - z2) ** 2); if (f < 0.9 * l) { ok = -1; break; } ok = Math.min(ok, f / e); }
        if (ok > bq && ok < 1e8) { bq = ok; best = u; }
      }
      if (best < 0) continue; let shared = 0; stamp++; for (const w of ring) hit[w] = stamp; const seen = new Set(); for (let i = st[best]; i < st[best + 1]; i++) for (let c = 0, t = li[i] * 3; c < 3; c++) { const w = idx[t + c]; if (w !== best && hit[w] === stamp && !seen.has(w)) { seen.add(w); shared++; } } if (shared !== 2) continue;
      for (let i = a; i < b; i++) { const t = li[i] * 3; if (idx[t] === best || idx[t + 1] === best || idx[t + 2] === best) { idx[t] = idx[t + 1] = idx[t + 2] = 0; gone++; } else for (let c = 0; c < 3; c++) if (idx[t + c] === v) idx[t + c] = best; } for (const w of ring) lock[w] = 1; lock[v] = 1;
    }
    if (!gone) break; let o = 0; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1]) { idx[o++] = idx[i]; idx[o++] = idx[i + 1]; idx[o++] = idx[i + 2]; } idx = idx.slice(0, o);
  }
  return idx;
}
// Turns one sculpture into skin. keep decides which corners stay. half: only the right side was sculpted; the middle seam is
// pulled onto the mirror plane and the left side is its reflection, so both halves share the same edge. pairs swaps bones.
// split: below this height triangles get their own corners, so two kinds of skin can meet without a third in between.
function grow(k, F, h, o) {
  if (k.dry) return; const m = polygonize(F, h, k.lod < 2 ? o.relief : null), P = m.pos, N = m.nor, x = k.x, ok = new Uint8Array(m.n), tough = new Uint8Array(m.n), keep = []; const at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
  for (let i = 0; i < m.n; i++) ok[i] = (!o.half || P[i * 3] > 0.0005 ? 1 : 0) | (!o.keep || o.keep(at3(P, i), at3(N, i)) ? 2 : 0);
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t], b = m.idx[t + 1], c = m.idx[t + 2]; if ((ok[a] | ok[b] | ok[c]) === 3) { keep.push(a, b, c); if ((ok[a] & ok[b] & ok[c]) !== 3) tough[a] = tough[b] = tough[c] = 1; } }
  if (o.snap && k.lod === 2) for (const i of keep) { const y = i * 3 + 1; P[y] = clamp(P[y], o.snap[0] - 0.02, o.snap[1] + 0.02); } // coarse cells end in a clean ring where two parts meet
  let idx = keep; if (o.half) {
    for (const i of keep) if (P[i * 3] < h * 0.3) { P[i * 3] = 0; const l = Math.hypot(N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] = 0; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
    idx = []; for (let t = 0; t < keep.length; t += 3) { const [a, b, c] = [keep[t], keep[t + 1], keep[t + 2]], A = at3(P, a), f = cross(sub(at3(P, b), A), sub(at3(P, c), A)); if (dot(f, at3(N, a)) + dot(f, at3(N, b)) + dot(f, at3(N, c)) > 0) idx.push(a, b, c); } // folded slivers go: their neighbours already cover them
  } if (o.thin) { for (let i = 0; i < m.n; i++) if (!tough[i] && o.edge && o.edge(at3(P, i))) tough[i] = 1; idx = thin(P, N, Int32Array.from(idx), m.n, tough, h * 3.4, o.thin); }
  for (const side of o.half || o.twin ? [1, -1] : [1]) {
    const at = new Int32Array(m.n * 2).fill(-1), put = (i, z) => {
      if (at[i * 2 + z] >= 0) return at[i * 2 + z]; const p = at3(P, i), n = at3(N, i), W = new Map(), a = (b, w) => W.set(b, (W.get(b) || 0) + w);
      for (let q = 0; q < 4; q++) { const w = m.bw[i * 4 + q], b = m.bi[i * 4 + q]; if (w <= 0) continue; if (b === NECK) for (const [c, v] of k.along(o.neck.ids, onLine(o.neck.line, p)[0])) a(c, v * w); else { const twin = o.pairs?.get(b), q2 = twin === undefined || !o.half ? w : w * ss(0.004, 0.08, p[0]); if (q2 > 0) a(side < 0 ? twin ?? b : b, q2); } }
      const c = o.paint(p, n, z); return (at[i * 2 + z] = k.vtx([p[0] * side, p[1], p[2]], [n[0] * side, n[1], n[2]], [...W], { ao: m.ao[i], ...c }));
    };
    for (let t = 0; t < idx.length; t += 3) { const z = o.split !== undefined && P[idx[t] * 3 + 1] + P[idx[t + 1] * 3 + 1] + P[idx[t + 2] * 3 + 1] < o.split * 3 ? 1 : 0, a = put(idx[t], z), b = put(idx[t + 1], z), c = put(idx[t + 2], z); side > 0 ? x.i.push(a, b, c) : x.i.push(a, c, b); }
  }
}

// A solid curved blade between two edges that meet at the tip: thick pale rims, a sunken dark panel, a rounded back.
// top/bot: edge points. o: {out, th(t), rim(t), w(t) weights, s0, groove, cup, glow}
function sabre(k, top, bot, o) {
  if (k.dry) return; const n = k.seg(o.n || 22), H = [6, 4, 2][k.lod], G = H * 2, one = q => q.map(() => 1), T = k.smooth(top, one(top), n).map(q => q.p), B = k.smooth(bot, one(bot), n).map(q => q.p), P = [], I = [], st = k.x.p.length / 3;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = T[i], b = B[i], w = len(sub(a, b)), i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), dir = sub(mix3(T[i1], B[i1], 0.5), mix3(T[i0], B[i0], 0.5)); let ac = sub(b, a); if (len(ac) < 1e-5) ac = sub(B[Math.max(0, n - 2)], T[Math.max(0, n - 2)]); let q = norm(cross(dir, ac)); if (dot(q, o.out) < 0) q = mul(q, -1);
    const r0 = o.rim(t), r1 = r0 * (o.low || 1), lw = Math.max(w, 1e-4), e = Math.min(0.3, r0 / lw), q1 = 1 - Math.min(0.3, r1 / lw), vs = H === 6 ? [0, e * 0.55, e * 1.45, 0.5, 1.45 * q1 - 0.45, 0.55 * q1 + 0.45, 1] : H === 4 ? [0, e, 0.5, q1, 1] : [0, 0.5, 1], row = [], inf = [];
    for (let j = 0; j < G; j++) { const v = vs[j <= H ? j : G - j], sg = j === 0 || j === H ? 0 : j < H ? 1 : -1, rim = v > 0.5 ? r1 : r0, d = Math.min(v, 1 - v) * w, pr = Math.pow(4 * v * (1 - v), 0.36) * (1 - (o.groove ?? 0.5) * ss(rim * 0.6, rim * 1.4, d)); row.push(mad(mix3(a, b, v), q, o.th(t) * pr * sg + (o.cup || 0) * w * 4 * v * (1 - v))); inf.push([d, v, rim]); }
    P.push(row); I.push(inf);
  }
  const face = (i, j) => { const a = Math.min(i + 1, n - 1), b = Math.max(0, Math.min(i, n - 1) - 1), c = Math.min(i, n - 1); return cross(sub(P[c][(j + 1) % G], P[c][(j + G - 1) % G]), sub(P[a][j], P[b][j])); }, mid = n >> 1, J = H >> 1, sg = dot(face(mid, J), sub(P[mid][J], P[mid][G - J])) < 0 ? -1 : 1;
  for (let i = 0; i <= n; i++) for (let jj = 0; jj <= G; jj++) {
    const j = jj % G, t = i / n, [d, v, rim] = I[i][j], N = face(i, j), D = d - rim - ss(0, 0.2, t) * (0.005 * S(t * 31 + o.s0 * 9 + v * 4) + 0.003 * S(t * 67 + o.s0 * 5));
    k.vtx(P[i][j], len(N) < 1e-10 ? o.out : norm(mul(N, sg)), o.w(t), { region: D > 0.026 && k.lod < 2 ? R.GLOW : R.CREST, thin: 0.22 * ss(0.03, 0.4, t), ao: mix(0.5, 1, ss(0, 0.3, t)) * (1 - 0.25 * ss(0, 0.02, D)), s: D > 0.026 && k.lod < 2 ? 0.8 + 0.2 * t : clamp(0.5 + D / 0.08, 0, 1), glow: (o.glow || 0.02) * ss(0.002, 0.03, D) * (1 - 0.6 * t), u: t, v });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; sg > 0 ? k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1) : k.x.i.push(a, a + G + 2, a + 1, a, a + G + 1, a + G + 2); }
}

export default {
  id: 'hollowcrest', name: 'Hollowcrest', kind: 'walker', height: 3.4, headSize: 0.72, head: 'head', size: [0.9, 1.1], young: 0.45, herd: [2, 5], walk: 1.35, run: 8.2, voice: 'flute', studioPal: 'verdant', biomes: ['verdant', 'lumen', 'dune'], lookLimit: [1.2, 0.6],
  ride: { bone: 'chest', at: [0, 2.24, -0.38] },
  gait: { stride: 2.05, duty: 0.66, lift: 0.24, runDuty: 0.4, runSpeed: 7.6, bounce: 0.022 },
  build(k, r, P) {
    // Proportions and markings that differ between animals of different seeds. Seed 7 keeps the drawing.
    const sweep = r.range(0.92, 1.1), splay = r.range(0.85, 1.2), pier = r.range(0.9, 1.12), wander = Array.from({ length: 60 }, () => r.range(-1, 1)), warm = r(), lod = k.lod, Q = [1, 2, 4][lod];
    let wi = 0; const jig = (q, a = 3.5) => q.map(([u, v]) => [u + a * wander[wi++ % 60], v + a * wander[wi++ % 60]]);

    // ---- colour: old ivory over deep plum, both leaning a little towards the world they live in
    const ivory = mul(mix3(hex('#b59d7e'), P.sand, 0.16), 0.9), umber = mul(ivory, 0.3), plum = mix3(hex('#2b2033'), mix3(P.sea[0], P.rock[0], 0.5), 0.16 + 0.1 * warm), wine = mix3(hex('#38263f'), P.leaf[1], 0.05), violet = mix3(plum, mix3(hex('#482a4e'), P.sea[1], 0.04), 0.5), bark = mix3(mix3(hex('#3b2d2e'), P.rock[0], 0.12), plum, 0.25), lit = P.glow ? mix3(P.glow, [0.75, 0.4, 1], 0.35) : mix3([0.72, 0.32, 1], P.leaf[2], 0.12);
    const hide = { a: ivory, b: plum, c: [umber[0], umber[1] * 0.86, umber[2] * 0.8], rough: 0.5, counter: 0.74, bump: BUMP.PORES, bumpScale: 34, bumpAmt: 0.13, glow: lit, glowAmt: 1.2, pulse: PULSE.BREATHE, pulseSpeed: 0.16, pulseFreq: 0.4 };
    k.skin(R.BODY, { ...hide, pattern: PATTERN.FADE, scale: 14, sharp: 0.72 });
    k.skin(R.BELLY, { ...hide, a: mix3(plum, ivory, 0.17), c: wine, counter: 0, pattern: PATTERN.NET, scale: 16, sharp: 0.8, rough: 0.6, bumpScale: 26, bumpAmt: 0.18, irid: 0.03 });
    k.skin(R.FIN, { ...hide, a: mix3(plum, ivory, 0.46), c: wine, counter: 0, pattern: PATTERN.NET, scale: 16, sharp: 0.8, rough: 0.6, bumpScale: 26, bumpAmt: 0.18, irid: 0.03 });
    k.skin(R.GLOW, { ...hide, a: violet, b: mix3(violet, ivory, 0.2), counter: 0, pattern: PATTERN.VEINS, scale: 7, sharp: 0.5, rough: 0.62, bumpAmt: 0.12, irid: 0.04, glowAmt: 1.2, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 5 });
    k.skin(R.HORN, { ...hide, b: bark, pattern: PATTERN.FADE, scale: 14, sharp: 0.2, rough: 0.72, bumpScale: 34, bumpAmt: 0.16, glowAmt: 0 });
    k.skin(R.CREST, { ...hide, b: violet, pattern: PATTERN.FADE, scale: 14, sharp: 0.7, rough: 0.46, thin: 0, bumpAmt: 0.12, irid: 0.03, glowAmt: 0.9, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.EYE, { a: hex('#54402a'), b: hex('#150d10'), c: [0.006, 0.005, 0.007], glow: lit, glowAmt: 0.012, pattern: 0 });

    // ---- bones
    const body = k.bone('body', null, g(705, 470)), chest = k.bone('chest', body, g(800, 465)), hip = k.bone('hip', body, g(610, 465));
    const np = [g(872, 446), g(909, 408), g(929, 366), g(936, 326), g(930, 288)], neck = k.spine('neck', chest, np), nl = k.smooth(np, np.map(() => 1), 10).map(q => q.p), neckR = t => mix(mix(0.235, 0.16, ss(0, 0.5, t)), 0.138, ss(0.4, 1, t));
    const head = k.bone('head', neck[3], g(922, 282)), jaw = k.bone('jaw', head, g(992, 279));
    const pair = (name, par, pts) => ['L', 'R'].map((n, i) => k.spine(name + n, par, pts.map(([u, v, x]) => g(u, v, x * (i ? 1 : -1)))));
    const cas = k.spine('casque', head, [g(930, 185), g(800, 118), g(657, 81)]), sec = pair('second', head, [[880, 195, 0.05], [755, 143, 0.15]]), bro = pair('brow', head, [[920, 218, 0.13], [818, 186, 0.2]]), chk = pair('cheek', head, [[905, 263, 0.12], [694, 257, 0.24]]);
    const spk = pair('spike', chest, [[815, 390, 0.17], [688, 308, 0.27]]), bkA = pair('back', body, [[725, 388, 0.12], [570, 368, 0.2], [420, 370, 0.24]]), bkB = k.spine('mid', hip, [g(640, 412), g(425, 447)]), crn = k.spine('ridge', body, [g(730, 385), g(432, 364)]);
    const dock = k.bone('dock', hip, g(525, 492)), tlN = pair('leaf', dock, [[498, 520, 0.08], [400, 575, 0.15], [285, 645, 0.2], [155, 722, 0.22]]), tlU = k.spine('plume', dock, [g(495, 480), g(400, 512), g(262, 612)]), tlL = k.spine('under', dock, [g(495, 565), g(345, 640)]);

    // ---- legs. The top bone of each follows its foot in pose(); the three joints below it are solved.
    const LEG = { F: { par: chest, p: [g(812, 470, 0.2), g(768, 640, 0.27), g(850, 670, 0.27), g(861, 893, 0.25)], pole: [0, 0, -1] }, B: { par: hip, p: [g(575, 475, 0.17), g(556, 602, 0.25), g(496, 697, 0.26), g(517, 895, 0.24)], pole: [0, 0, 1] } }, B4 = {};
    k.mirror((s, n) => { for (const q of ['F', 'B']) { const L = LEG[q], p = L.p.map(a => [a[0] * s, a[1], a[2]]), b = [], z = [p[3][0], 0, p[3][2]]; for (let i = 0; i < 4; i++) b.push(k.bone(['top', 'fore', 'shank', 'foot'][i] + q + n, i ? b[i - 1] : L.par, p[i])); B4[q + n] = b; const ph = q === 'F' ? (n === 'L' ? 0 : 0.5) : (n === 'L' ? 0.75 : 0.25); k.leg({ upper: b[1], lower: b[2], foot: b[3], tip: z, pole: L.pole, phase: ph, runPhase: q === 'F' ? (n === 'L' ? 0 : 0.14) : (n === 'L' ? 0.5 : 0.64), heel: 0.8 }); } });
    const other = new Map(); for (const q of ['F', 'B']) B4[q + 'R'].forEach((b, i) => other.set(b, B4[q + 'L'][i]));

    // ---- the drawing: where dark tissue shows between the struts
    const lean = q => q.map(([u, v]) => { const a = 0.34 * ss(470, 640, v), x = u - 575, y = v - 475; return [575 + x * C(a) + y * S(a), 475 + y * C(a) - x * S(a)]; }); // thigh patches were drawn on a leg reaching back
    const big = [738, 501, 27 * pier, 38 * pier, -0.5], ho1 = [685, 437, 21 * pier], ho2 = [731, 441, 14.5 * pier], map = new Chart(430, 285, 1000, 920, [2.5, 4, 6][lod]);
    map.patch([[905, 286], [945, 296], [949, 350], [944, 392], [922, 424], [892, 438], [850, 424], [800, 414], [760, 415], [700, 419], [645, 424], [606, 436], [575, 450], [548, 462], [520, 460], [560, 360], [700, 320], [850, 320], [880, 290]]);
    map.patch(jig([[757, 430], [800, 430], [837, 460], [849, 505], [839, 540], [823, 566], [789, 602], [764, 634], [766, 598], [771, 557], [776, 523], [764, 477]]), 3.5);
    map.patch([[795, 398], [850, 414], [907, 440], [899, 454], [870, 457], [835, 442], [800, 418]], 1.5).patch([[792, 425], [832, 448], [862, 466], [887, 468], [880, 487], [858, 482], [833, 464]], 1.5);
    map.patch(jig([[552, 462], [590, 444], [622, 432], [652, 430], [654, 452], [640, 468], [630, 488], [606, 500], [588, 506], [560, 512], [538, 500]]), 2);
    for (const [q, a] of [[[[592, 428], [592, 456], [584, 482], [566, 500], [548, 520]], 4.6], [[[620, 426], [629, 450], [612, 470], [588, 484]], 4.4], [[[536, 474], [560, 484], [586, 482]], 4], [[[629, 450], [656, 462]], 4]]) map.rail(jig(q, 2), a, a * 0.85);
    map.patch(lean(jig([[533, 484], [567, 492], [571, 513], [549, 536], [545, 573], [523, 609], [484, 632], [474, 596], [494, 540], [518, 500]])), 4).rail(lean([[533, 500], [549, 520], [541, 548], [548, 580], [534, 604]]), 4.2, 3.6);
    const lit1 = lean([[562, 540], [583, 513], [552, 577], [571, 562]]); map.oval(...lit1[0], 9, 26, 0.5).oval(...lit1[1], 6, 11, 0.4).oval(...lit1[2], 9, 5).oval(...lit1[3], 4, 6, 0.4);
    for (const [u, v, a, b, w] of [[667, 466, 4, 7, 0.3], [672, 478, 4.5, 4.5, 0], [674, 499, 6, 13, -0.7], [687, 517, 5, 9, -0.6], [710, 543, 5, 10, -1.1], [655, 486, 3.5, 6, 0.2], [722, 421, 9, 4, 0.1], [645, 503, 5, 9, 0.5], [702, 470, 4, 6, 0]]) map.oval(u + 3 * wander[wi++ % 60], v + 3 * wander[wi++ % 60], a, b, w);
    map.oval(ho1[0], ho1[1], ho1[2] - 2.5, ho1[2] - 2.5, 0, 9).oval(ho2[0], ho2[1], ho2[2] - 2.5, ho2[2] - 2.5, 0, 8).oval(big[0], big[1], big[2] - 3, big[3] - 3, big[4], 13);
    // forelimb: a dark plate over the wrist and long drips down the shank; hind limb: a dark hock
    map.patch(jig([[799, 648], [828, 639], [852, 648], [872, 674], [877, 717], [869, 746], [860, 712], [856, 684], [832, 658]], 2)).patch(jig([[850, 752], [863, 748], [865, 776], [858, 796], [851, 780]], 2)).oval(848, 712, 4.5, 10).oval(836, 690, 3, 7, 0.4).oval(790, 660, 4, 8, 1.2);
    map.patch(jig([[470, 660], [498, 655], [522, 676], [512, 720], [500, 750], [506, 792], [495, 794], [484, 740], [468, 700]], 2)).oval(526, 735, 5, 17, -0.1).oval(533, 655, 6, 12, 0.7);
    // strands of bone that run over the rump into the tail, and dark hollows between them
    for (const q of [[[488, 492], [530, 456], [585, 426], [650, 404], [700, 396]], [[500, 470], [540, 432], [590, 410], [640, 394]]]) map.rail(q, 4.5, 1.6); map.patch([[498, 497], [528, 470], [556, 456], [544, 474], [520, 496], [505, 512]]);
    // where the bone thins to a web: the hip and the lower half of the upper arm
    const ravel = (p, n, f) => { const e = ss(0.35, 0.8, n[2]) * ss(0.52, 0.62, p[2]) * ss(1.28, 1.42, p[1]); return e > 0 ? mix(f, 0.034 * C(Math.atan2(Math.abs(p[0]) + 0.02, p[1] - 1.72) * 5.2 + 2.4) - 0.006, e) : f; }; // strands gather round the root of the tail
    const web = p => { const u = U(p), v = V(p); return v > 520 && u > 720 && v < 660 || u < 655 && u > 530 && v < 512 && v > 440 || u < 580 && v > 500 && v < 620 && v + (u - 540) * 0.6 > 590; };
    const form = new Chart(430, 285, 1000, 920, [2.5, 4, 6][lod], 0);
    for (const [w, a, q] of [[5, -3.4, [[946, 318], [950, 380], [942, 436], [920, 486], [888, 528], [856, 558]]], [7, 2.6, [[957, 330], [960, 390], [952, 446], [931, 494], [900, 538], [868, 572]]], [4.5, -2.6, [[966, 430], [954, 480], [932, 524], [900, 566]]], [6, -3.6, [[846, 428], [866, 472], [872, 520], [860, 566], [842, 604]]], [7, 3, [[600, 520], [635, 512], [675, 516], [716, 545], [748, 590]]], [6, 2.2, [[640, 470], [690, 466], [745, 455], [790, 440]]], [6, 2.4, [[700, 500], [690, 480], [708, 455]]], [6, -2.6, [[600, 452], [606, 500], [600, 545], [590, 590]]], [5, 2.4, [[930, 412], [880, 424], [830, 408], [790, 386]]], [5, 2.2, [[905, 462], [860, 452], [815, 422], [770, 400]]], [4, -1.8, [[884, 330], [905, 380], [900, 420], [860, 430]]]]) form.fold(q, w, a);
    // The openings themselves, for deciding what can be seen inside the shell.
    const O1 = Chart.oval(...big), O2 = Chart.oval(...ho1, ho1[2], 0), O3 = Chart.oval(...ho2, ho2[2], 0), open = (u, v) => Math.max(O1(u, v), O2(u, v), O3(u, v)) / M;
    const legX = p => (p[2] < 0 ? mix(0.2, 0.27, ss(1.8, 1.25, p[1])) : mix(0.17, 0.25, ss(1.8, 1.4, p[1]))), dark = (p, n) => { let f = map.at(U(p), V(p)); const y = p[1]; f -= 0.075 * ss(1.6, 1.4, y) * ss(0.35, -0.5, Math.sign(p[0]) * n[0]) * ss(0.3, 0.5, y); return f; };

    // ---- lower legs and root feet: made once for each pair and mirrored. Far away they are part of the torso's sculpture.
    const shank = (L, q) => {
      const b = B4[q + 'R'], A = LEG[q].p[3], x0 = A[0], z0 = A[2], f = q === 'F', top = f ? [g(852, 690, 0.27), g(859, 790, 0.26)] : [g(500, 700, 0.26), g(508, 795, 0.25)], sh = { bone: b[2], k: 0.03, soft: 0.05, sq: [0.86, 1, 1] }, ft = { bone: b[3], soft: 0.045 };
      L.cone(top[0], top[1], f ? 0.106 : 0.092, f ? 0.082 : 0.078, sh).cone(top[1], A, f ? 0.082 : 0.078, 0.085, sh).cone(A, [x0, 0.1, z0 - 0.02], 0.085, 0.115, { ...ft, k: 0.05 });
      for (let i = 0; i < 7; i++) { const w = (i - 3) * 0.82 + 0.2 * wander[i], R0 = (i === 3 ? 0.185 : i === 2 || i === 4 ? 0.17 : 0.135) + 0.012 * wander[i + 7], dx = S(w), dz = -C(w), e = 0.06 * wander[i + 14]; L.cone([x0 + dx * 0.054, 0.46 + e, z0 + dz * 0.054], [x0 + dx * 0.086, 0.2, z0 + dz * 0.088], 0.026, 0.044, { ...ft, k: 0.026 }).cone([x0 + dx * 0.086, 0.2, z0 + dz * 0.088], [x0 + dx * R0 * 0.8, 0.07, z0 + dz * R0 * 0.88], 0.046, 0.04, { ...ft, k: 0.03 }).cone([x0 + dx * R0 * 0.8, 0.07, z0 + dz * R0 * 0.88], [x0 + dx * R0 * 1.25, 0.014, z0 + dz * R0 * 1.4], 0.038, 0.012, { ...ft, k: 0.026 }); }
    }, shankSkin = q => { const [x0, , z0] = LEG[q].p[3], f = q === 'F'; return (p, n, foot) => { const y = p[1], w = Math.atan2(p[0] - x0, z0 - p[2]), d = dark(p, n), run = 0.5 + 0.5 * S(w * 7 + y * 6), T = 0.42 + 0.09 * S(w * 2 + (f ? 1 : 3)) - 0.13 * run + 0.03 * S(w * 13 + 2); return foot ? { region: R.HORN, s: clamp(ss(T + 0.2, T - 0.12, y) * (1 - 0.42 * run * run * ss(0.34, 0.1, y)) + ss(0.56, 0.6, y) * clamp(0.5 + d / 0.09, 0, 1), 0, 1), glow: 0 } : { region: d > 0.03 && lod < 2 && y > 0.7 ? R.BELLY : R.BODY, s: clamp(Math.max(0.5 + d / 0.09, stain(p)), 0, 1), glow: 0 }; }; }, LY = 0.83;

    // ---- torso, neck and upper limbs: one outer shell
    const F = new Flesh(), D = new Flesh(), T4 = { soft: 0.1 };
    const upperLeg = (G, q, s, b) => {
      const x = LEG[q].p, at = (u, v, w) => g(u, v, w * s), k1 = { soft: 0.05 };
      if (q === 'F') G.ball(at(806, 455, 0.17), [0.12, 0.24, 0.2], { bone: chest, k: 0.16, soft: 0.1, tilt: -0.2 }).cone(at(812, 474, 0.2), at(806, 575, 0.245), 0.18, 0.155, { bone: b[0], k: 0.08, soft: 0.09, sq: [0.72, 1, 1] }).cone(at(806, 575, 0.245), at(784, 638, 0.265), 0.15, 0.115, { ...k1, bone: b[0], k: 0.03, sq: [0.8, 1, 1] })
        .ball(at(755, 645, 0.27), [0.07, 0.08, 0.075], { ...k1, bone: b[1], k: 0.06 }).cone(at(775, 646, 0.27), at(846, 662, 0.27), 0.098, 0.105, { ...k1, bone: b[1], k: 0.05, sq: [0.86, 1, 1] }).ball(at(856, 672, 0.27), [0.085, 0.115, 0.098], { ...k1, bone: b[2], k: 0.04 }).cone(at(852, 690, 0.27), at(859, 790, 0.26), 0.106, 0.082, { ...k1, bone: b[2], k: 0.03, sq: [0.86, 1, 1] });
      else G.ball(at(576, 484, 0.16), [0.13, 0.2, 0.235], { bone: hip, k: 0.16, soft: 0.1, tilt: 0.25 }).cone(at(570, 498, 0.18), at(556, 585, 0.24), 0.2, 0.165, { bone: b[0], k: 0.08, soft: 0.09, sq: [0.68, 1, 1] }).cone(at(552, 590, 0.245), at(508, 680, 0.26), 0.16, 0.098, { ...k1, bone: b[1], k: 0.03, sq: [0.76, 1, 1] })
        .ball(at(485, 690, 0.26), [0.066, 0.072, 0.066], { ...k1, bone: b[1], k: 0.05 }).ball(at(489, 732, 0.26), [0.055, 0.07, 0.052], { ...k1, bone: b[2], k: 0.045 }).cone(at(500, 700, 0.26), at(508, 795, 0.25), 0.092, 0.078, { ...k1, bone: b[2], k: 0.04, sq: [0.86, 1, 1] });
    };
    const nape = (G, from = 0, by = 2) => { for (let i = from; i < 10; i += by) G.cone(nl[i], nl[i + by], neckR(i / 10), neckR((i + by) / 10), { bone: NECK, k: 0.012, sq: [0.76, 1, 1], soft: 0.06 }); if (lod < 2) G.ball(g(884, 299), [0.07, 0.062, 0.06], { bone: NECK, k: 0.05, soft: 0.03 }); G.cone(g(910, 268), g(965, 262), 0.125, 0.12, { bone: head, k: 0.09, soft: 0.045, sq: [0.86, 1, 1] }); };
    nape(F); F.cone(g(835, 478), g(712, 477), 0.35, 0.36, { ...T4, bone: [chest, body], k: 0.2, sq: [0.76, 1, 1] }).cone(g(712, 477), g(592, 490), 0.36, 0.255, { ...T4, bone: [body, hip], k: 0.04, sq: [0.78, 1, 1] }).cone(g(896, 482), g(868, 552), 0.15, 0.12, { ...T4, bone: chest, k: 0.14 }).cone(g(562, 492), g(498, 516), 0.185, 0.125, { ...T4, bone: [hip, dock], k: 0.14, sq: [0.8, 1, 1] });
    for (const q of ['F', 'B']) { upperLeg(F, q, 1, B4[q + 'R']); if (lod === 2) shank(F, q); }
    F.cutBall(g(670, 590), [0.7, 0.235, 0.275], 0.02);
    if (lod < 2) F.cutBall(g(big[0], big[1], 0.27), [0.17, big[3] / M, big[2] / M], 0.012, 0.5).cutBall(g(ho1[0], ho1[1], 0.245), [0.15, ho1[2] / M, ho1[2] / M], 0.012).cutBall(g(ho2[0], ho2[1], 0.25), [0.12, ho2[2] / M, ho2[2] / M], 0.012);
    if (lod === 0) F.cutBall(g(716, 480), [0.225, 0.29, 0.25], 0.02); // the chamber behind the openings
    if (lod === 2) k.mirror(s => { for (const [u, v, a, b, x] of [[...big.slice(0, 4), 0.274], [ho1[0], ho1[1], ho1[2], ho1[2], 0.238], [ho2[0], ho2[1], ho2[2], ho2[2], 0.244]]) k.bead(g(u, v, x * s), [0.034, b / M, a / M], body, { region: R.BODY, s: 1, glow: 0.02, thin: 0, seg: 28 }); }); // far away the openings are only dark lenses
    const inside = (p, n) => { const yc = (960 - 482) / M, x = p[0] / 0.27, y = (p[1] - yc) / 0.35; return lod === 0 && p[2] > -0.36 && p[2] < 0.16 && x * x + y * y < 0.92 && n[0] * x + n[1] * y < 0; }, rel = (x, y, z) => { const u = 690 - z * M, v = 960 - y * M; return lift(map.at(u, v)) + form.at(u, v) + (z < -0.6 && y > 1.45 ? 0.0065 * C(x * 62) * ss(-0.62, -0.78, z + 0.16 * (y - 1.95)) * ss(0.17, 0.1, Math.abs(x)) * ss(1.45, 1.65, y) : 0); };
    const stain = p => 0.335 + 0.045 * S(p[2] * 5.1 + 2 * S(p[1] * 3.7)) + 0.03 * S(p[1] * 9 + p[2] * 4), coat = (p, n) => { let f = ravel(p, n, dark(p, n)); const hole = open(U(p), V(p)), inn = inside(p, n); if (inn) f = Math.max(f, 0.05); const w = 0.5 + f / (lod < 2 ? 0.09 : 0.14); return { region: f > 0.024 && lod < 2 ? (!inn && hole < 0 && web(p) ? R.FIN : R.BELLY) : R.BODY, s: clamp(Math.max(w, stain(p)), 0, 1), glow: inn || hole > 0.012 ? 0.05 * ss(-0.03, 0.03, hole) : 0 }; };
    const rig = { ids: neck, line: nl }, NY = 2.452, far = { F: shankSkin('F'), B: shankSkin('B') };
    const near = p => Math.abs(map.at(U(p), V(p))) < 0.017;
    grow(k, F, [0.0267, 0.0585, 0.112][lod], { half: 1, pairs: other, thin: [6, 3, 0][lod], edge: near, neck: rig, relief: rel, snap: [-1, NY], split: lod < 2 ? undefined : 0.62, keep: (p, n) => p[1] < NY && (lod === 2 || p[1] > LY) && !(lod === 0 && inside(p, n) && open(U(p), V(p)) < -0.05 && p[1] > 1.7), paint: (p, n, foot) => p[1] < LY ? far[p[2] < 0 ? 'F' : 'B'](p, n, foot) : coat(p, n) });

    // ---- the dark inner body that shows through every opening, with a pale belly hanging under the arch
    const I = new Flesh(); I.cone(g(790, 528), g(690, 534), 0.19, 0.222, { ...T4, bone: [chest, body], k: 0.1, sq: [0.88, 1, 1] }).cone(g(690, 534), g(590, 526), 0.222, 0.18, { ...T4, bone: [body, hip], k: 0.1, sq: [0.88, 1, 1] }).cone(g(820, 480), g(700, 474), 0.17, 0.19, { ...T4, bone: [chest, body], k: 0.08, sq: [0.72, 1, 1] }).cone(g(700, 474), g(600, 476), 0.19, 0.15, { ...T4, bone: [body, hip], k: 0.08, sq: [0.72, 1, 1] });
    grow(k, I, 0.042 * Q, { thin: [2, 0, 0][lod], relief: (x, y, z) => (0.014 * S(z * 34 + 2 * S(y * 9)) + 0.006 * S(y * 41 + z * 12)) * ss(1.5, 1.62, y), keep: (p, n) => n[1] < 0.8, paint: (p, n) => { const f = ss(1.44, 1.62, p[1] + 0.03 * S(p[2] * 13)); return { region: f > 0.92 && lod < 2 ? R.BELLY : R.BODY, s: 0.1 + 0.9 * f, glow: 0.075 * ss(1.56, 1.75, p[1]) * (0.25 + 0.75 * (0.5 + 0.5 * S(p[2] * 34 + 2 * S(p[1] * 9))) ** 2), ao: mix(0.85, 0.3, f) }; } });

    if (lod < 2) for (const q of ['F', 'B']) {
      const L = new Flesh(), [x0, , z0] = LEG[q].p[3]; shank(L, q);
      const rough = (x, y, z) => { const w = Math.atan2(x - x0, z0 - z); return lift(map.at(690 - z * M, 960 - y * M)) + ss(0.7, 0.25, y) * (0.009 * S(w * 7 + y * 6) + 0.005 * S(w * 13 - y * 17 + 1)); };
      grow(k, L, [0.031, 0.058][lod], { twin: 1, split: 0.62, pairs: other, thin: [4, 2][lod], relief: rough, keep: p => p[1] < LY, paint: shankSkin(q) });
    }

    // ---- head: three swoops that start together at the beak. Sculpted finer, joined inside the neck.
    nape(D, 6); const hd = { bone: head, soft: 0.03 }, eye = [1018, 243, 0.089], er = 0.059;
    D.cone(g(955, 258), g(1015, 262), 0.118, 0.1, { ...hd, k: 0.06, sq: [0.92, 1, 1] }).cone(g(1015, 262), g(1085, 281), 0.1, 0.05, { ...hd, k: 0.05, sq: [0.92, 1, 1] }).cone(g(1085, 281), g(1110, 296), 0.05, 0.018, { ...hd, k: 0.04 });
    D.cone(g(1100, 276), g(1050, 226), 0.016, 0.04, { ...hd, k: 0.05 }).cone(g(1050, 226), g(960, 190), 0.04, 0.055, { ...hd, k: 0.05 }).cone(g(960, 190), g(885, 188), 0.052, 0.016, { ...hd, k: 0.05 }).cone(g(960, 215), g(890, 225), 0.09, 0.07, { ...hd, k: 0.07, sq: [0.8, 1, 1] });
    { const s = 1;
      D.cone(g(1108, 288, s * 0.022), g(1050, 246, s * 0.082), 0.014, 0.022, { ...hd, k: 0.025 }).cone(g(1050, 246, s * 0.082), g(1012, 226, s * 0.115), 0.022, 0.027, { ...hd, k: 0.025 }).cone(g(1012, 226, s * 0.115), g(925, 212, s * 0.122), 0.027, 0.01, { ...hd, k: 0.03 });
      D.cone(g(1108, 295, s * 0.024), g(1040, 274, s * 0.082), 0.014, 0.03, { ...hd, k: 0.03 }).cone(g(1040, 274, s * 0.082), g(960, 264, s * 0.115), 0.03, 0.04, { ...hd, k: 0.04 }).cone(g(960, 264, s * 0.115), g(872, 260, s * 0.125), 0.04, 0.012, { ...hd, k: 0.04 });
      D.cutBall(g(1019, 246, s * 0.15), [0.062, 0.042, 0.085], 0.02, -0.3).cutCone(g(1034, 252, s * 0.142), g(1092, 281, s * 0.062), 0.036, 0.012, 0.018); D.cutBall(g(1096, 283, s * 0.048), [0.02, 0.006, 0.026], 0.008, -0.6);
    }
    k.mirror(s => k.eye(g(eye[0], eye[1], s * eye[2]), er, [s * 0.86, 0.1, -0.52], head));
    const mask = new Chart(850, 120, 1160, 330, [1.8, 3, 5][lod]);
    mask.patch([[905, 286], [945, 296], [949, 345], [860, 345], [860, 280]]).patch([[1120, 286], [1087, 247], [1042, 212], [987, 176], [928, 150], [862, 140], [858, 205], [930, 203], [985, 211], [1030, 229], [1070, 254]]).patch([[1078, 273], [1046, 251], [1015, 234], [985, 229], [940, 231], [880, 226], [870, 244], [930, 247], [975, 254], [1012, 266], [1048, 269]]).oval(908, 262, 17, 5, 0.1).oval(945, 262, 9, 3.5, 0.2).oval(1090, 281, 8, 2.5, 0.7).oval(880, 299, 22, 14);
    grow(k, D, [0.0152, 0.0372, 0.074][lod], { half: 1, pairs: other, thin: [5, 3, 0][lod], edge: p => Math.abs(mask.at(U(p), V(p))) < 0.009, neck: rig, snap: [NY, 9], relief: (x, y, z) => mix(rel(x, y, z), 0.6 * lift(mask.at(690 - z * M, 960 - y * M)), ss(NY + 0.02, NY + 0.1, y)), keep: p => p[1] > NY, paint: (p, n) => { const f = mix(map.at(U(p), V(p)), mask.at(U(p), V(p)), ss(NY + 0.02, NY + 0.08, p[1])); return { region: f > 0.03 && lod < 2 ? R.BELLY : R.BODY, s: clamp(Math.max(0.5 + f / 0.06, stain(p) - 0.02), 0, 1), glow: 0 }; } });
    const J = new Flesh(); J.cone(g(1004, 271), g(1076, 291), 0.05, 0.028, { bone: jaw, k: 0.03, sq: [1.25, 1, 1] }).cone(g(1075, 293), g(1102, 302), 0.027, 0.014, { bone: jaw, k: 0.02, sq: [1.1, 1, 1] }); grow(k, J, 0.019 * [1, 1.8, 3.6][lod], { thin: [2, 1, 0][lod],  paint: (p, n) => ({ region: R.BODY, s: n[1] > 0.7 ? 0.9 : 0.2, glow: 0 }) });

    // ---- blades. Each is drawn by its upper and lower edge.
    const E = (q, x) => q.map(([u, v], i) => g(u, v, Array.isArray(x) ? x[i] : x)), hang = (par, ids, a, b) => t => { const w = ss(a, b, t); return [[par, 1 - w], ...k.along(ids, sat((t - a) / (1 - a))).map(([c, q]) => [c, q * w])].filter(q => q[1] > 0.004); }, taper = (a, b, e = 0.6) => t => mix(a, b, t) * Math.pow(Math.max(0, 1 - t), e) + 0.0015;
    const X = (s, q, x) => q.map(([u, v], i) => g(u, v, s * x[i]));
    sabre(k, E([[1066, 252], [1094, 266], [1122, 288], [1140, 305], [1152, 320]], 0), E([[1066, 297], [1094, 302], [1122, 311], [1140, 317], [1152, 320]], 0), { n: 14, out: [1, 0, 0], th: t => 0.056 * mix(0.35, 1, ss(0.2, 0.44, t)) * Math.pow(1 - t, 0.62) + 0.0008, rim: () => 1, w: () => head, s0: 0, groove: 0 }); // the sharp end of the beak
    sabre(k, E([[1074, 284], [1104, 297], [1136, 314]], 0), E([[1074, 300], [1104, 309], [1136, 314]], 0), { n: 8, out: [1, 0, 0], th: t => 0.031 * Math.pow(1 - t, 0.6) + 0.0008, rim: () => 1, w: () => jaw, s0: 0, groove: 0 });
    sabre(k, E([[1136, 299], [1098, 252], [1048, 206], [988, 170], [928, 143], [858, 115], [778, 90], [712, 79], [657, 81]], 0), E([[1136, 305], [1098, 270], [1048, 236], [988, 212], [928, 205], [868, 182], [800, 133], [728, 101], [657, 81]], 0), { n: 28, out: [1, 0, 0], th: t => mix(0.007, 0.055, ss(0, 0.3, t)) * (1 - 0.75 * ss(0.4, 1, t)) * Math.pow(1 - t, 0.25) + 0.001, rim: t => 0.024 + 0.006 * S(t * 9), w: hang(head, cas, 0.45, 0.62), s0: 1, groove: 0.6 });
    k.mirror((s, n) => {
      const i = s < 0 ? 0 : 1, out = [s, 0, 0], sp = splay;
      sabre(k, X(s, [[940, 196], [860, 162], [800, 147], [755, 143]], [0.012, 0.075 * sp, 0.12 * sp, 0.16 * sp]), X(s, [[940, 216], [860, 201], [800, 173], [755, 143]], [0.03, 0.1 * sp, 0.135 * sp, 0.16 * sp]), { n: 12, out, th: taper(0.03, 0.015), rim: t => 0.011 + 0.01 * t, w: hang(head, sec[i], 0.25, 0.5), s0: 2 + s });
      sabre(k, X(s, [[1040, 240], [990, 214], [935, 203], [880, 196], [818, 186]], [0.09, 0.125, 0.13, 0.155 * sp, 0.2 * sp]), X(s, [[1040, 250], [990, 230], [935, 234], [872, 224], [818, 186]], [0.095, 0.135, 0.15, 0.18 * sp, 0.2 * sp]), { n: 17, out, th: taper(0.034, 0.018), rim: t => 0.02 + 0.004 * S(t * 12), w: hang(head, bro[i], 0.35, 0.6), s0: 3 + s });
      sabre(k, X(s, [[985, 254], [920, 243], [860, 242], [780, 245], [694, 257]], [0.1, 0.115, 0.14 * sp, 0.185 * sp, 0.24 * sp]), X(s, [[985, 284], [920, 286], [860, 274], [780, 265], [694, 257]], [0.1, 0.125, 0.155 * sp, 0.195 * sp, 0.24 * sp]), { n: 18, out, th: taper(0.04, 0.016), rim: t => 0.028 - 0.014 * t, w: hang(head, chk[i], 0.22, 0.45), s0: 4 + s });
      sabre(k, X(s, [[880, 432], [840, 392], [790, 362], [740, 334], [688, 308]], [0.2, 0.17, 0.17, 0.21 * sp, 0.27 * sp]), X(s, [[880, 444], [845, 420], [795, 393], [748, 357], [688, 308]], [0.21, 0.2, 0.2, 0.22 * sp, 0.27 * sp]), { n: 16, out, th: taper(0.036, 0.02), rim: t => 0.03 + 0.01 * t, w: hang(chest, spk[i], 0.3, 0.55), s0: 5 + s });
      sabre(k, X(s, [[790, 404], [715, 380], [645, 361], [570, 353], [490, 357], [420, 371]], [0.17, 0.13, 0.11, 0.13 * sp, 0.18 * sp, 0.24 * sp]), X(s, [[790, 424], [715, 407], [655, 404], [592, 407], [500, 385], [420, 371]], [0.25, 0.27, 0.285, 0.29 * sp, 0.27 * sp, 0.24 * sp]), { n: 24, out, th: taper(0.045, 0.024), rim: t => 0.021 + 0.004 * S(t * 14 + s), w: hang(body, bkA[i], 0.2, 0.42), s0: 6 + s });
      sabre(k, X(s, [[535, 486], [480, 506], [420, 521], [360, 560], [300, 614], [230, 671], [155, 722]], [0.04, 0.04, 0.05, 0.07 * sp, 0.1 * sp, 0.15 * sp, 0.21 * sp]), X(s, [[535, 545], [480, 583], [420, 611], [360, 635], [300, 654], [230, 685], [155, 722]], [0.13, 0.19, 0.25, 0.29 * sp, 0.29 * sp, 0.26 * sp, 0.21 * sp]), { n: 27, out, th: taper(0.05, 0.026), low: 1.5, rim: t => 0.034 * (1 - 0.3 * t) + 0.005 * S(t * 17 + s), w: hang(dock, tlN[i], 0.06, 0.22), s0: 7 + s, cup: 0.12  });
    });
    sabre(k, E([[772, 396], [722, 360], [650, 343], [565, 341], [490, 350], [432, 364]], 0), E([[772, 420], [722, 398], [650, 391], [565, 379], [490, 367], [432, 364]], 0), { n: 20, out: [1, 0, 0], th: taper(0.045, 0.02), rim: t => 0.019 + 0.004 * S(t * 11), w: hang(body, crn, 0.25, 0.45), s0: 8 });
    sabre(k, E([[690, 390], [610, 394], [510, 415], [425, 447]], 0), E([[690, 450], [600, 452], [510, 452], [425, 447]], 0), { n: 16, out: [1, 0, 0], th: taper(0.05, 0.02), rim: t => 0.014 + 0.004 * t, w: hang(hip, bkB, 0.2, 0.4), s0: 9 });
    sabre(k, E([[555, 450], [490, 478], [420, 499], [350, 540], [262, 612]], 0), E([[555, 500], [490, 532], [420, 545], [350, 580], [262, 612]], 0), { n: 20, out: [1, 0, 0], th: taper(0.05, 0.022), low: 1.4, rim: t => 0.03 - 0.008 * t, w: hang(dock, tlU, 0.12, 0.3), s0: 10  });
    sabre(k, E([[530, 530], [470, 560], [410, 595], [345, 638]], 0), E([[530, 570], [470, 592], [410, 612], [345, 638]], 0), { n: 13, out: [1, 0, 0], th: taper(0.045, 0.02), rim: t => 0.014, w: hang(dock, tlL, 0.1, 0.3), s0: 11 });
    // small thorns down the nape and between the shoulders
    for (const [a, b, c, bn, rr] of [[[908, 356], [888, 349], [873, 332], neck[2], 0.042], [[893, 376], [876, 369], [863, 356], neck[1], 0.03], [[868, 396], [850, 378], [836, 354], neck[0], 0.046], [[838, 396], [824, 378], [811, 353], chest, 0.04]]) k.tube([g(...a), g(...b), g(...c)], [rr, rr * 0.62, 0.002], { bones: [bn], region: R.CREST, seg: 8, steps: 6, s: [0.85, 0.2], thin: 0.05 });
  },
  pose(p, c) {
    const K = p.hc || (p.hc = prep(p)), m = c.m, t = c.t, G = c.gait, run = G.run, w = G.sway, walk = sat(c.speed) * (1 - run), br = S(t * 1.1 + c.seed * 9), rest = m.rest, feed = m.feed * (1 - rest), show = m.show, flap = sat(c.speed / 8), side = c.seed < 0.5 ? -1 : 1, step = S(c.phase * 12.566);
    p.turn('body', 0.006 * br - 0.2 * feed + 0.07 * show, 0.015 * w, 0.02 * w); p.move('body', 0.02 * w, 0.008 * br - rest * 1.31 - feed * 0.42 - run * 0.1 - walk * 0.03, 0); p.turn('chest', -0.16 * feed + 0.05 * rest, 0.04 * w, -0.015 * w); p.turn('hip', 0.12 * feed, -0.04 * w, 0.015 * w);
    // The top bone of each leg follows its foot, so four joints share the stride. Lying down, the limbs fold up beside the flanks.
    for (let i = 0; i < 4; i++) {
      const l = G.legs[i], q = c.local(l.sw > 0 ? l.now : l.w), f = i % 2 === 0, s = i < 2 ? -1 : 1, P = K.pole[i]; P[0] = s * 1.3 * rest; P[1] = 0.35 * rest; P[2] = (f ? -1 : 1) * (1 - 0.6 * rest); l.pole = P;
      p.turn(K.top[i], clamp(-(q[2] - l.tip[2]) * 0.62, -0.55, 0.55) * (1 - rest) + (l.sw > 0 ? S(PI * l.sw) * (f ? 0.12 : 0.18) : 0) + rest * (f ? -1.05 : 0.95) + feed * (f ? -0.25 : 0), 0, s * rest * (f ? 0.42 : 0.36));
    }
    const yaw = c.look[0] * (1 - rest), pit = c.look[1] * (1 - m.feed) * (1 - rest), nod = step * (walk * 0.03 + run * 0.06), up = 0.22 * m.alert + 0.24 * m.call + 0.42 * show - 0.5 * run - 0.25 * m.fear - 1.74 * feed - 1.9 * rest;
    for (let i = 0; i < 4; i++) p.turn(K.neck[i], up * NB[i] + pit * 0.1 + nod + 0.012 * S(t * 0.6 - i * 0.6), yaw * 0.14 + rest * 0.24 * side + 0.05 * feed * S(t * 0.7) + 0.012 * S(t * 0.43 - i * 0.5) + show * 0.05 * S(t * 1.6), 0);
    p.turn('head', pit * 0.6 + 0.42 * m.call + 0.02 * m.alert - 0.62 * show + 0.42 * run + 0.2 * m.fear + 0.42 * feed + rest * 1.62 - nod * 2.5 + 0.02 * S(t * 0.5), yaw * 0.44, (0.12 * m.alert + 0.1 * show) * S(t * 0.8) + 0.12 * rest * side); p.turn('jaw', -m.call * (0.26 + 0.05 * S(t * 6)) - feed * 0.14 * (0.5 + 0.5 * S(t * 5)));
    // Blades: breathe with the ribs, open when alert or calling, spread like a fan in display, lie flat in flight.
    const fan = 0.75 * m.alert + 0.75 * m.call + 1.35 * show + 0.1 * br - 0.5 * run - 0.4 * m.fear - 0.25 * rest, low = Math.max(fan, -0.28), hum = m.call * 0.05 * S(t * 9) + show * 0.035 * S(t * 7), lag = -0.03 * step * (walk + 2 * run), wave = show * 0.06;
    p.turn(K.cas[0], -0.2 * fan - hum + lag); p.turn(K.cas[1], -0.12 * fan + lag);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1; p.turn(K.sec[i], -0.2 * fan + lag, s * (0.3 * fan + hum), 0); p.turn(K.bro[i], -0.04 * fan, s * (0.4 * fan + hum), 0); p.turn(K.chk[i], 0.14 * fan * (1 - m.call) - 0.3 * m.call + lag, s * (0.42 * fan + hum), 0); p.turn(K.spk[i], -0.3 * low, s * 0.32 * low, 0); p.turn(K.bkA[i][0], -0.4 * low + lag + wave * S(t * 2.2), s * (0.36 * low + 0.16 * m.ridden), 0); p.turn(K.bkA[i][1], -0.1 * low + lag, s * 0.1 * low, 0);
      for (let j = 0; j < 3; j++) p.turn(K.leaf[i][j], (j ? -0.05 : -0.16) * low + 0.02 * S(t * 0.9 - j * 0.7 + i) + 0.03 * flap * S(c.phase * 12.566 - j) + wave * S(t * 2.2 - 0.8 - j * 0.5), s * (j ? 0.08 : 0.34) * low + 0.025 * S(t * 0.7 - j * 0.6), 0);
    }
    p.turn(K.mid, -0.42 * low + lag); p.turn(K.ridge, -0.46 * low + lag + wave * S(t * 2.2)); p.turn('dock', -0.08 * m.alert - 0.24 * show - 0.14 * run - 0.32 * rest + 0.02 * S(t * 0.8), 0.07 * S(t * 0.55 + c.seed * 5) - 0.05 * w - c.turn * 0.15 + rest * 0.25 * side, 0); p.turn(K.plume[0], -0.34 * low + wave * S(t * 2.2 - 0.4)); p.turn(K.plume[1], -0.06 * low + 0.02 * S(t * 0.8 - 1)); p.turn('under0', 0.12 * low);
  }
};
const NB = [0.36, 0.28, 0.2, 0.16]; // how a bend is shared along the neck
function prep(p) { const id = n => p.id(n), two = n => [id(n + 'L0'), id(n + 'R0')]; return { top: ['topFL', 'topBL', 'topFR', 'topBR'].map(id), neck: [0, 1, 2, 3].map(i => id('neck' + i)), cas: [id('casque0'), id('casque1')], sec: two('second'), bro: two('brow'), chk: two('cheek'), spk: two('spike'), bkA: ['L', 'R'].map(n => [id('back' + n + '0'), id('back' + n + '1')]), leaf: ['L', 'R'].map(n => [0, 1, 2].map(i => id('leaf' + n + i))), plume: [id('plume0'), id('plume1')], mid: id('mid0'), ridge: id('ridge0'), pole: [0, 1, 2, 3].map(() => [0, 0, 1]) }; }
