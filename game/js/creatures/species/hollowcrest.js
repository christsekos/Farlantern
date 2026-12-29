// Pæonixum: a peaceful plant-eater built like a pierced bone lantern. A pale outer shell of struts is draped over a dark
// inner body, and every line of the animal sweeps back from the beak: casque, brow and jaw each end in a free blade, then
// the back and the tail repeat them. Designed after the owner's own concept picture.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len, hex } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, NECK = 200, M = 259;
// The side view is drawn on a sheet: u to the right (towards the beak), v down, 259 units to the metre, ground at 960.
const g = (u, v, x = 0) => [x, (960 - v) / M, (690 - u) / M], U = p => 690 - p[2] * M, V = p => 960 - p[1] * M;

const onLine = (L, p) => { let bd = 1e9, bt = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1), d = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t); if (d < bd) { bd = d; bt = (i + t) / (L.length - 1); } } return [bt, bd]; };
// Signed distance to a line drawn on the sheet, in units: which side of it, and how far.
const across = (L, u, v) => { let bd = 1e9, q = 0; for (let i = 0; i < L.length - 1; i++) { const [ax, ay] = L[i], x = L[i + 1][0] - ax, y = L[i + 1][1] - ay, t = clamp(((u - ax) * x + (v - ay) * y) / (x * x + y * y), 0, 1), dx = u - ax - x * t, dy = v - ay - y * t, d = dx * dx + dy * dy; if (d < bd) { bd = d; q = x * dy - y * dx < 0 ? -1 : 1; } } return q * Math.sqrt(bd); };

// ---- A chart holds the coat as a height field over the drawing: how far a place lies inside a dark patch (+) or out on
// pale bone (-), in metres. Sampled per vertex it gives clean curved edges, and the same field raises the struts.
const LIM = 26, round = (P, n = 2) => { for (; n--;) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }); return P; };
const round3 = P => { const o = [], m = P.length - 1, n = m * 5; for (let i = 0; i <= n; i++) { const q = i / n * m, k = Math.min(m - 1, q | 0), t = q - k, G = j => P[clamp(j, 0, m)], c = a => { const p = G(k - 1)[a], b = G(k)[a], d = G(k + 1)[a], e = G(k + 2)[a]; return 0.5 * (2 * b + (d - p) * t + (2 * p - 5 * b + 4 * d - e) * t * t + (3 * b - p - 3 * d + e) * t * t * t); }; o.push([c(0), c(1), 0]); } return o; };
class Chart {
  static blank = false; // a build that only wants the skeleton leaves the charts empty: drawing them takes over 100 ms
  constructor(u0, v0, u1, v1, st, fill = -LIM) { this.u0 = u0; this.v0 = v0; this.st = st; this.W = Math.ceil((u1 - u0) / st) + 2; this.H = Math.ceil((v1 - v0) / st) + 2; this.f = new Float32Array(this.W * this.H).fill(fill); }
  each(P, m, fn) { if (Chart.blank) return this; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [u, v] of P) { a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } const { st, W, H, f } = this, i0 = Math.max(0, Math.floor((a - m - this.u0) / st)), i1 = Math.min(W - 1, Math.ceil((c + m - this.u0) / st)), j0 = Math.max(0, Math.floor((b - m - this.v0) / st)), j1 = Math.min(H - 1, Math.ceil((d + m - this.v0) / st)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f[j * W + i] = clamp(fn(this.u0 + i * st, this.v0 + j * st, f[j * W + i]), -LIM, LIM); return this; }
  patch(P, grow = 0) { P = round(P); return this.each(P, LIM, (u, v, f) => { let d = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j], x = bx - ax, y = by - ay, t = clamp(((u - ax) * x + (v - ay) * y) / (x * x + y * y), 0, 1); d = Math.min(d, (u - ax - x * t) ** 2 + (v - ay - y * t) ** 2); if (ay > v !== by > v && u < (bx - ax) * (v - ay) / (by - ay) + ax) c = !c; } d = Math.sqrt(d); return Math.max(f, (c ? d : -d) + grow); }); }
  static oval(cu, cv, a, b, w) { const c = C(w), s = S(w); return (u, v) => { const x = ((u - cu) * c + (v - cv) * s) / a, y = ((v - cv) * c - (u - cu) * s) / b, k = Math.hypot(x, y), q = Math.hypot(x / a, y / b) || 1e-6; return k < 0.02 ? Math.min(a, b) : k * (1 - k) / q; }; }
  // An oval patch; rim > 0 first clears a ring of bone round it.
  oval(cu, cv, a, b, w = 0, rim = 0) { const o = Chart.oval(cu, cv, a, b, w), r = Math.max(a, b); return this.each([[cu - r, cv - r], [cu + r, cv + r]], LIM, (u, v, f) => { const d = o(u, v); return Math.max(rim ? Math.min(f, -d - rim) : f, d); }); }
  // A pale strut along a line, w0 to w1 half width: slender in the middle, spreading into webs where it lands.
  rail(P, w0, w1) { const L = P.map(q => [q[0], q[1], 0]); return this.each(P, LIM + 8, (u, v, f) => { const [t, d] = onLine(L, [u, v, 0]); return Math.min(f, d - mix(w0, w1, t) * (0.68 + 1.3 * (t - 0.5) ** 2 * 2)); }); }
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
// kind(p, n): what sort of skin a corner has. Triangles of one sort get corners of their own, so any two sorts can meet cleanly.
// Returns the range of triangles on the right side.
function grow(k, F, h, o) {
  if (k.dry) return null; let span = null; const m = polygonize(F, h, k.lod < 2 ? o.relief : null), P = m.pos, N = m.nor, x = k.x, ok = new Uint8Array(m.n), tough = new Uint8Array(m.n), keep = []; const at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
  for (let i = 0; i < m.n; i++) ok[i] = (!o.half || P[i * 3] > 0.0005 ? 1 : 0) | (!o.keep || o.keep(at3(P, i), at3(N, i)) ? 2 : 0);
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t], b = m.idx[t + 1], c = m.idx[t + 2]; if ((ok[a] | ok[b] | ok[c]) === 3) { keep.push(a, b, c); if ((ok[a] & ok[b] & ok[c]) !== 3) tough[a] = tough[b] = tough[c] = 1; } }
  if (o.snap && k.lod === 2) for (const i of keep) { const y = i * 3 + 1; P[y] = clamp(P[y], o.snap[0] - 0.02, o.snap[1] + 0.02); } // coarse cells end in a clean ring where two parts meet
  let idx = keep; if (o.half) {
    for (const i of keep) if (P[i * 3] < h * 0.3) { P[i * 3] = 0; const l = Math.hypot(N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] = 0; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
    idx = []; for (let t = 0; t < keep.length; t += 3) { const [a, b, c] = [keep[t], keep[t + 1], keep[t + 2]], A = at3(P, a), f = cross(sub(at3(P, b), A), sub(at3(P, c), A)); if (dot(f, at3(N, a)) + dot(f, at3(N, b)) + dot(f, at3(N, c)) > 0) idx.push(a, b, c); } // folded slivers go: their neighbours already cover them
  } if (o.thin) { for (let i = 0; i < m.n; i++) if (!tough[i] && o.edge && o.edge(at3(P, i), at3(N, i))) tough[i] = 1; idx = thin(P, N, Int32Array.from(idx), m.n, tough, h * 3.4, o.thin); }
  const sort = o.kind ? new Uint8Array(m.n) : null; if (sort) for (const i of idx) if (!sort[i]) sort[i] = 1 + o.kind(at3(P, i), at3(N, i));
  for (const side of o.half || o.twin ? [1, -1] : [1]) {
    const at = new Int32Array(m.n * 4).fill(-1), i0 = x.i.length, put = (i, z) => {
      if (at[i * 4 + z] >= 0) return at[i * 4 + z]; const p = at3(P, i), n = at3(N, i), W = new Map(), a = (b, w) => W.set(b, (W.get(b) || 0) + w);
      for (let q = 0; q < 4; q++) { const w = m.bw[i * 4 + q], b = m.bi[i * 4 + q]; if (w <= 0) continue; if (b === NECK) for (const [c, v] of k.along(o.neck.ids, onLine(o.neck.line, p)[0])) a(c, v * w); else { const twin = o.pairs?.get(b), q2 = twin === undefined || !o.half ? w : w * ss(0.004, 0.08, p[0]); if (q2 > 0) a(side < 0 ? twin ?? b : b, q2); } }
      const c = o.paint(p, n, z, m.ao[i]); return (at[i * 4 + z] = k.vtx([p[0] * side, p[1], p[2]], [n[0] * side, n[1], n[2]], [...W], { ao: m.ao[i], ...c }));
    };
    for (let t = 0; t < idx.length; t += 3) { const z = sort && sort[idx[t]] === sort[idx[t + 1]] && sort[idx[t]] === sort[idx[t + 2]] ? sort[idx[t]] - 1 : 0, a = put(idx[t], z), b = put(idx[t + 1], z), c = put(idx[t + 2], z); side > 0 ? x.i.push(a, b, c) : x.i.push(a, c, b); }
    if (side > 0) span = [i0, x.i.length];
  }
  return span;
}

// Lays a finer shape over the finished hide. Looks at the right flank from the side and answers, for a place on the sheet,
// the point of the hide there, its normal and the bones it follows.
function drape(k, [i0, i1]) {
  const X = k.x, st = 3, u0 = 440, v0 = 300, W = 190, H = 180, top = new Float32Array(W * H).fill(-1), tri = new Int32Array(W * H).fill(-1), A = new Float64Array(6);
  const load = t => { for (let c = 0; c < 3; c++) { const i = X.i[t + c] * 3; A[c * 2] = 690 - X.p[i + 2] * M; A[c * 2 + 1] = 960 - X.p[i + 1] * M; } return (A[2] - A[0]) * (A[5] - A[1]) - (A[4] - A[0]) * (A[3] - A[1]); }, bary = (u, v, d) => { const b = ((u - A[0]) * (A[5] - A[1]) - (A[4] - A[0]) * (v - A[1])) / d, c = ((A[2] - A[0]) * (v - A[1]) - (u - A[0]) * (A[3] - A[1])) / d; return [1 - b - c, b, c]; };
  for (let t = i0; t < i1; t += 3) {
    const d = load(t); if (Math.abs(d) < 0.02) continue; const a0 = Math.max(0, Math.ceil((Math.min(A[0], A[2], A[4]) - u0) / st)), a1 = Math.min(W - 1, Math.floor((Math.max(A[0], A[2], A[4]) - u0) / st)), b0 = Math.max(0, Math.ceil((Math.min(A[1], A[3], A[5]) - v0) / st)), b1 = Math.min(H - 1, Math.floor((Math.max(A[1], A[3], A[5]) - v0) / st));
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const q = bary(u0 + i * st, v0 + j * st, d); if (Math.min(...q) < -0.02) continue; const x = q[0] * X.p[X.i[t] * 3] + q[1] * X.p[X.i[t + 1] * 3] + q[2] * X.p[X.i[t + 2] * 3], w = j * W + i; if (x > top[w]) { top[w] = x; tri[w] = t; } }
  }
  return (u, v) => {
    const ci = clamp(Math.round((u - u0) / st), 0, W - 1), cj = clamp(Math.round((v - v0) / st), 0, H - 1); let t = tri[cj * W + ci]; for (let r = 1; t < 0 && r < 14; r++) for (let j = Math.max(0, cj - r); j <= Math.min(H - 1, cj + r) && t < 0; j++) for (let i = Math.max(0, ci - r); i <= Math.min(W - 1, ci + r); i++) if (tri[j * W + i] >= 0) { t = tri[j * W + i]; break; }
    if (t < 0) return { p: g(u, v, 0.2), n: [1, 0, 0], w: [[0, 1]] }; const q = bary(u, v, load(t)).map(a => clamp(a, -0.15, 1.15)), s = q[0] + q[1] + q[2], p = [0, 0, 0], n = [0, 0, 0], w = new Map();
    for (let c = 0; c < 3; c++) { const i = X.i[t + c], f = q[c] / s; for (let a = 0; a < 3; a++) { p[a] += X.p[i * 3 + a] * f; n[a] += X.n[i * 3 + a] * f; } if (f > 0) for (let a = 0; a < 4; a++) if (X.bw[i * 4 + a] > 0) w.set(X.bi[i * 4 + a], (w.get(X.bi[i * 4 + a]) || 0) + X.bw[i * 4 + a] * f); }
    return { p, n: norm(n), w: [...w] };
  };
}
// A grid of points over the hide, on both flanks. at(i, j) gives {p, n, w, ...skin}; n0 is roughly outward.
function cloth(k, nu, nv, at, twin, round = false) {
  const G = []; for (let i = 0; i <= nu; i++) { const row = []; for (let j = 0; j <= nv; j++) row.push(at(i, j)); G.push(row); }
  const N = (i, j) => { const a = G[round ? (i + 1) % nu : Math.min(nu, i + 1)][j].p, b = G[round ? (i + nu - 1) % nu : Math.max(0, i - 1)][j].p, c = G[i][Math.min(nv, j + 1)].p, d = G[i][Math.max(0, j - 1)].p, n = cross(sub(a, b), sub(c, d)), l = len(n), q = G[i][j].n; return l < 1e-8 ? q : mul(n, (G[i][j].flip ? 1 : dot(n, q) < 0 ? -1 : 1) / l); };
  const f = cross(sub(G[Math.min(nu, 1 + (nu >> 1))][nv >> 1].p, G[nu >> 1][nv >> 1].p), sub(G[nu >> 1][Math.min(nv, 1 + (nv >> 1))].p, G[nu >> 1][nv >> 1].p)), out = dot(f, G[nu >> 1][nv >> 1].n) > 0;
  for (const side of [1, -1]) {
    const st = k.x.p.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = G[i][j], n = N(i, j); k.vtx([q.p[0] * side, q.p[1], q.p[2]], [n[0] * side, n[1], n[2]], side < 0 ? q.w.map(([b, w]) => [twin.get(b) ?? b, w]) : q.w, q); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = st + i * (nv + 1) + j, b = a + nv + 1; (side > 0) === out ? k.x.i.push(a, b, b + 1, a, b + 1, a + 1) : k.x.i.push(a, b + 1, b, a, a + 1, b + 1); }
  }
}
const line = (q, n) => { const o = [], m = q.length - 1; for (let i = 0; i <= n; i++) { const f = i / n * m, a = Math.min(m - 1, f | 0), t = f - a, G = j => q[clamp(j, 0, m)]; o.push([0, 1].map(c => { const p = G(a - 1)[c], b = G(a)[c], d = G(a + 1)[c], e = G(a + 2)[c]; return 0.5 * (2 * b + (d - p) * t + (2 * p - 5 * b + 4 * d - e) * t * t + (3 * b - p - 3 * d + e) * t * t * t); })); } return o; };
// A sinew that lies over the hide like a shingle: its upper edge slips under the one above, its lower edge stands free with a
// pale lip and a dark crease under it. o: {h height, n, pale, rim, a0, a1 where it rises and sinks}
function sinew(k, hide, twin, top, bot, o) {
  const n = k.seg(o.n || 20), V = k.lod ? [0, 0.5, 0.92, 0.99] : [0, 0.34, 0.68, 0.9, 1, 0.98, 1.14], Z = k.lod ? [-0.3, 0.5, 1, -0.3] : [-0.3, 0.34, 0.8, 1, 0.55, 0.1, 0.04], A = k.lod ? [0.6, 1, 1, 0.4] : [0.5, 0.8, 1, 1, 0.6, 0.15, 0.7], T = line(top, n), B = line(bot, n);
  cloth(k, n, V.length - 1, (i, j) => { const t = i / n, v = V[j], e = ss(0, o.a0 || 0.14, t) * ss(1, 1 - (o.a1 || 0.3), t), s = hide(mix(T[i][0], B[i][0], v), mix(T[i][1], B[i][1], v)), w = Math.hypot(T[i][0] - B[i][0], T[i][1] - B[i][1]) / M, D = (1 - v) * w - (o.rim || 0.012) * (0.75 + 0.5 * S(t * 13 + top[0][0])) - 0.02 * ss(0.8, 1, t), last = j > 4 || k.lod && j === 3; return { ...s, p: mad(s.p, s.n, o.h * e * Z[j] - 0.004 * (1 - e)), ao: mix(0.8, A[j], e), ...(o.pale ? { region: R.BODY, s: j === 5 ? 0.47 : j === 6 ? 0.38 : o.pale } : { region: D > 0.012 ? R.SHELL : R.CREST, s: last ? 1 : clamp(0.5 + D / 0.05, 0, 1) }), glow: 0, thin: 0 }; }, twin);
}
// A raised vein: a low ridge along the hide, r wide at its root and thinning to nothing.
function vein(k, hide, twin, q, r, s = 0.2, strut = null) { const n = Math.max(3, k.seg(Math.ceil((q.length - 1) * 3.2))), L = line(q, n); cloth(k, n, 2, (i, j) => { const t = i / n, a = L[Math.max(0, i - 1)], b = L[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = r * M * (strut ? (0.72 + 0.16 * S(i * 1.7 + q[0][0]) + 1.1 * (ss(0.32, 0, t) + ss(0.68, 1, t))) * (strut[0] ? ss(-0.04, 0.3, t) : 1) * (strut[1] ? ss(1.04, 0.7, t) : 1) : (1 - 0.75 * t) * (0.8 + 0.3 * S(i * 2.3))), h = hide(L[i][0] - (b[1] - a[1]) / l * (j - 1) * w, L[i][1] + (b[0] - a[0]) / l * (j - 1) * w); return { ...h, p: mad(h.p, h.n, j === 1 ? strut ? 0.011 * ss(0, 0.2, t) * ss(1, 0.8, t) : r * 0.75 * (1 - 0.6 * t) : -0.0035), region: R.BODY, s, ao: 1, glow: 0, thin: 0 }; }, twin); }
// The bevelled bone lip round an opening, turning in and running down into the dark. c: [u, v, a, b, turn]; shy: 1 slips under the arm.
function lip(k, hide, twin, c, o) {
  const n = k.seg(o.n || 34), far = k.lod === 2, Z = far ? [[1.36, -0.02, 0], [1.12, 0.036, 0], [0.96, 0.03, 1], [0.5, 0.034, 1], [0, 0.036, 1]] : k.lod ? [[1.3, -0.006, 0], [1.1, 0.014, 0], [0.96, 0, 0], [0.92, -0.075, 1]] : [[1.36, -0.005, 0], [1.2, 0.004, 0], [1.08, 0.007, 0], [0.99, 0, 0], [0.93, -0.018, 0.5], [0.89, -0.045, 1], [0.91, -0.1, 1]], co = C(c[4] || 0), si = S(c[4] || 0), at = (a, f) => { const x = C(a) * c[2] * f, y = S(a) * c[3] * f; return [c[0] + x * co - y * si, c[1] + x * si + y * co]; };
  // the plane the opening lies in, fitted to the hide round it
  let m = [0, 0, 0, 0], q = [0, 0, 0, 0, 0, 0]; const ring = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI, [u, v] = at(a, 1.25), s = hide(u, v); ring.push([u - c[0], v - c[1], s.p[0]]); } const use = ring.filter(r => !o.shy || r[0] < c[2] * 0.35); for (const [x, y, z] of use) { m[0] += z; q[0] += x * x; q[1] += x * y; q[2] += y * y; q[3] += x; q[4] += y; m[1] += x * z; m[2] += y * z; }
  const cnt = use.length, mx = q[3] / cnt, my = q[4] / cnt, mz = m[0] / cnt, xx = q[0] / cnt - mx * mx, xy = q[1] / cnt - mx * my, yy = q[2] / cnt - my * my, xz = m[1] / cnt - mx * mz, yz = m[2] / cnt - my * mz, det = xx * yy - xy * xy || 1, gx = (xz * yy - yz * xy) / det, gy = (yz * xx - xz * xy) / det, nn = norm([1, gy * M, gx * M]);
  cloth(k, n, Z.length - 1, (i, j) => { const a = i / n * 2 * PI, wob = 1 + (o.wob || 0.03) * S(a * 3 + c[0]) + 0.02 * S(a * 5 + c[1]), [f, h, d] = Z[j], [u, v] = at(a, f * wob), s = hide(...at(a, (far ? f : Math.max(1.24, f)) * wob)), flat = mz + gx * (u - c[0] - mx) + gy * (v - c[1] - my), hug = o.shy ? ss(0.55, 0.1, C(a + (c[4] || 0))) : 1, x = far ? s.p[0] : mix(flat, s.p[0], hug * ss(0.9, 1.3, f)); return { p: mad(g(u, v, x), nn, h * (o.h || 1)), n: j > Z.length - 3 && !far ? norm([0.1, (v - c[1]), (u - c[0])]) : nn, w: s.w, region: far && d === 1 ? R.FIN : R.BODY, s: far && d === 1 ? 0 : d > 0 ? 0.42 + 0.58 * d : (o.s || 0.24), ao: mix(1, far ? 0.05 : 0.24, d), glow: (far ? 0.003 : 0.012) * d, thin: 0 }; }, twin, true);
}

// A solid curved blade between two edges that meet at the tip: a crisp pale upper rim, a thin lower one, a sunken dark panel
// between them and a rounded back. top/bot: edge points. o: {out, th(t), rim(t), low(t), w(t) weights, s0, groove, cup, bare,
// strands: pale fibres that run out from the root over both faces, each [from t, to t, from v, to v, half width]}
function sabre(k, top, bot, o) {
  if (k.dry) return; const n = k.seg(o.n || 22), H = [6, 4, 2][k.lod], G = H * 2, one = q => q.map(() => 1), T = k.smooth(top, one(top), n).map(q => q.p), B = k.smooth(bot, one(bot), n).map(q => q.p), P = [], I = [], st = k.x.p.length / 3, low = o.low || o.rim;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = T[i], b = B[i], w = len(sub(a, b)), th = o.th(t) * (o.nose ? ss(-0.01, o.nose, t) : 1), i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), dir = sub(mix3(T[i1], B[i1], 0.5), mix3(T[i0], B[i0], 0.5)); let ac = sub(b, a); if (len(ac) < 1e-5) ac = sub(B[Math.max(0, n - 2)], T[Math.max(0, n - 2)]); let q = norm(cross(dir, ac)); if (dot(q, o.out) < 0) q = mul(q, -1);
    const r0 = o.rim(t), r1 = low(t), lw = Math.max(w, 1e-4), e = clamp(r0 / lw, 0.06, 0.3), q1 = 1 - clamp(r1 / lw, 0.06, 0.3), vs = H === 6 ? [0, e * 0.55, e * 1.45, 0.5, 1.45 * q1 - 0.45, 0.55 * q1 + 0.45, 1] : H === 4 ? [0, e, 0.5, q1, 1] : [0, 0.5, 1], row = [], inf = [];
    for (let j = 0; j < G; j++) { const v = vs[j <= H ? j : G - j], sg = j === 0 || j === H ? 0 : j < H ? 1 : -1, rim = v > 0.5 ? r1 : r0, d = Math.min(v, 1 - v) * w, rr = Math.max(rim, 0.06 * w, 1e-4), pr = Math.pow(4 * v * (1 - v), 0.36) * (1 - (o.groove ?? 0.5) * (o.bare ? ss(o.bare - 0.12, o.bare + 0.1, t) : 1) * ss(rr * 0.6, rr * 1.4, d)); row.push(mad(mix3(a, b, v), q, th * pr * sg + (o.cup || 0) * w * 4 * v * (1 - v))); inf.push([d, v, rim]); }
    P.push(row); I.push(inf);
  }
  const face = (i, j) => { const a = Math.min(i + 1, n - 1), b = Math.max(0, Math.min(i, n - 1) - 1), c = Math.min(i, n - 1); return cross(sub(P[c][(j + 1) % G], P[c][(j + G - 1) % G]), sub(P[a][j], P[b][j])); }, mid = n >> 1, J = H >> 1, sg = dot(face(mid, J), sub(P[mid][J], P[mid][G - J])) < 0 ? -1 : 1;
  for (let i = 0; i <= n; i++) for (let jj = 0; jj <= G; jj++) {
    const j = jj % G, t = i / n, [d, v, rim] = I[i][j], N = face(i, j), D = d - rim - (o.bare ? 0.6 * Math.max(0, o.bare - t) : 0) - ss(0, 0.2, t) * (0.004 * S(t * 31 + o.s0 * 9 + v * 4) + 0.003 * S(t * 67 + o.s0 * 5)), deep = D > 0.02 && k.lod < 2;
    k.vtx(P[i][j], len(N) < 1e-10 ? o.out : norm(mul(N, sg)), o.w(t), { region: deep ? R.SHELL : R.CREST, thin: 0.16 * ss(0.05, 0.45, t), ao: mix(o.root ?? 0.45, 1, ss(0, 0.3, t)) * (1 - 0.22 * ss(0, 0.02, D)), s: clamp(0.5 + D / 0.06, 0, 1), glow: deep ? 0.006 * (1 - 0.6 * t) : 0, u: t, v });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; sg > 0 ? k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1) : k.x.i.push(a, a + G + 2, a + 1, a, a + G + 1, a + G + 2); }
  if (k.lod || !o.strands) return;
  for (const back of [0, 1]) for (const [t0, t1, v0, v1, r] of o.strands) {
    const at = (t, v) => { const f = clamp(t, 0, 0.999) * n, i = f | 0, row = a => { let j = 0; while (j < H - 1 && I[a][j + 1][1] < v) j++; const e0 = I[a][j][1], e1 = I[a][j + 1][1], J = x => back ? (G - x) % G : x; return mix3(P[a][J(j)], P[a][J(j + 1)], clamp((v - e0) / (e1 - e0), 0, 1)); }; return mix3(row(i), row(i + 1), f - i); }, m = 7, s1 = k.x.p.length / 3;
    for (let i = 0; i <= m; i++) { const x = i / m, t = mix(t0, t1, x), v = mix(v0, v1, x) + 0.03 * S(x * 5 + o.s0 * 3 + r * 900), c = Math.min(n - 1, t * n | 0), w = len(sub(T[c], B[c])) || 1, h = r * Math.sqrt(1 - x) * ss(-0.12, 0.12, x) * (1 + 0.25 * S(x * 13 + o.s0)) / w, A = [-1, 0, 1].map(e => at(t, v + e * h)), a = sub(at(t + 0.02, v), at(t - 0.02, v)); let nn = norm(cross(a, sub(A[2], A[0]))); const O = mul(norm(cross(sub(T[c + 1], T[c]), sub(B[c], T[c]))), 1); if ((dot(nn, o.out) < 0) !== !!back) nn = mul(nn, -1); if (len(sub(A[2], A[0])) < 1e-6) nn = mul(O, dot(O, o.out) < 0 !== !!back ? -1 : 1);
      for (let e = 0; e < 3; e++) k.vtx(mad(A[e], nn, e === 1 ? r * 0.55 * (1 - 0.7 * x) : -0.002), nn, o.w(t), { region: R.CREST, s: 0.484 + 0.02 * x, ao: 1, glow: 0, thin: 0.1, u: t, v }); }
    const V = i => k.x.p.slice((s1 + i) * 3, (s1 + i) * 3 + 3), up = dot(cross(sub(V(3), V(0)), sub(V(1), V(0))), k.x.n.slice(s1 * 3 + 3, s1 * 3 + 6)) > 0; for (let i = 0; i < m; i++) for (let e = 0; e < 2; e++) { const a = s1 + i * 3 + e; up ? k.x.i.push(a, a + 3, a + 4, a, a + 4, a + 1) : k.x.i.push(a, a + 4, a + 3, a, a + 1, a + 4); }
  }
}

// Roots of the feet: [angle at the shank, angle at the toe, reach, thickness, height where it leaves the shank]. 0 points ahead.
const TOES = [[0.25, -0.08, 0.27, 0.06, 0.66], [1.05, 0.74, 0.235, 0.046, 0.52], [-0.6, -0.86, 0.25, 0.052, 0.68], [2.1, 1.78, 0.18, 0.04, 0.48], [-2.0, -1.9, 0.17, 0.037, 0.56], [3.3, 2.95, 0.125, 0.034, 0.4]], ROOTLETS = [[0.62, 0.33, 0.25, 0.02, 0.4], [-0.1, -0.47, 0.262, 0.022, 0.485], [1.55, 1.27, 0.2, 0.021, 0.36], [-1.25, -1.4, 0.2, 0.021, 0.42]];

// What seed 7 draws for its proportions; taken off every seed's own draw, so that animal comes out exactly like the drawing.
const EVEN = [0.31, 0.84, -0.77, 0.06, 0.3, 0.78, 0.92, 0.68, 0.19, 0.93, 0.94, 0.1];

export default {
  id: 'hollowcrest', name: 'Pæonixum', kind: 'walker', height: 3.4, headSize: 0.72, head: 'head', size: [0.9, 1.1], young: 0.45, herd: [2, 5], walk: 1.35, run: 8.2, voice: 'flute', studioPal: 'verdant', biomes: ['verdant', 'lumen', 'dune'], lookLimit: [1.2, 0.6],
  ride: { bone: 'chest', at: [0, 2.24, -0.38] },
  gait: { stride: 2.05, duty: 0.66, lift: 0.24, runDuty: 0.4, runSpeed: 7.6, bounce: 0.022 },
  build(k, r, P) {
    // Proportions and markings that differ between animals of different seeds. Seed 7 keeps the drawing.
    Chart.blank = !!k.dry;
    const sweep = r.range(0.92, 1.1), splay = r.range(0.85, 1.2), pier = r.range(0.9, 1.12), wander = Array.from({ length: 60 }, () => r.range(-1, 1)), warm = r(), own = EVEN.map(q => (r.range(-1, 1) - q + 3) % 2 - 1), lod = k.lod, Q = [1, 2, 4][lod];
    let wi = 0; const jig = (q, a = 3.5) => q.map(([u, v]) => [u + a * wander[wi++ % 60], v + a * wander[wi++ % 60]]);
    // Blades grow longer or shorter and rise or droop about their roots: [length, lift] for each kind.
    const kin = (ru, rv, reach, i, l, a) => { const L = 1 + l * own[i], B = a * own[i + 1]; return ([u, v, x]) => { const x0 = u - ru, y0 = v - rv, w = ss(0.12, 0.7, Math.hypot(x0, y0) / reach), m = 1 + (L - 1) * w, c = C(B * w), s = S(B * w); return [ru + (x0 * c - y0 * s) * m, rv + (y0 * c + x0 * s) * m, x]; }; };
    const crest = kin(1000, 205, 365, 0, 0.15, 0.1), second = kin(900, 205, 160, 2, 0.2, 0.12), browK = kin(930, 220, 120, 3, 0.22, 0.1), cheekK = kin(900, 262, 206, 4, 0.16, 0.07), spikeK = kin(810, 395, 150, 5, 0.2, 0.1), backK = kin(690, 392, 270, 6, 0.12, 0.07), tailK = kin(500, 530, 390, 7, 0.1, 0.05);

    // ---- colour: old ivory over deep aubergine, both leaning a little towards the world they live in
    const ivory = mul(mix3(hex('#b2997a'), P.sand, 0.12), 0.88), umber = mul(ivory, 0.32), plum = mix3(hex('#35222b'), mix3(P.sea[0], P.rock[0], 0.5), 0.07 + 0.08 * warm), dusk = mix3(plum, hex('#4a3039'), 0.42), violet = mix3(plum, mix3(hex('#412b35'), P.sea[1], 0.02), 0.6), rose = mix3(violet, hex('#5a2f44'), 0.5), bark = mix3(hex('#584f40'), P.rock[0], 0.15), pith = mix3(hex('#2a2220'), plum, 0.6), lit = P.glow ? mix3(P.glow, [0.62, 0.45, 1], 0.4) : mix3([0.58, 0.4, 1], P.leaf[2], 0.1);
    const hide = { a: ivory, b: plum, c: [umber[0] * 1.06, umber[1] * 0.86, umber[2] * 0.72], rough: 0.5, counter: 0.7, bump: BUMP.PORES, bumpScale: 34, bumpAmt: 0.16, glow: lit, glowAmt: 2.4, pulse: PULSE.BREATHE, pulseSpeed: 0.16, pulseFreq: 0.4 };
    k.skin(R.BODY, { ...hide, pattern: PATTERN.FADE, scale: 24, sharp: 0.9 });
    k.skin(R.BELLY, { ...hide, a: plum, b: dusk, c: rose, counter: 0, pattern: PATTERN.BANDS, scale: 13, sharp: 0, rough: 0.6, bumpScale: 22, bumpAmt: 0.08, irid: 0.03 });
    k.skin(R.FIN, { ...hide, a: mul(mix3(plum, pith, 0.5), 0.22), b: mul(mix3(plum, pith, 0.5), 0.45), c: rose, counter: 0, pattern: PATTERN.MARBLE, scale: 9, sharp: 0.2, rough: 0.6, glowAmt: 3, pulse: PULSE.WAVE, pulseSpeed: 0.22, pulseFreq: 2.2 });
    k.skin(R.HORN, { ...hide, a: bark, b: pith, counter: 0.5, pattern: PATTERN.FADE, scale: 34, sharp: 0.45, rough: 0.68, bump: BUMP.WRINKLES, bumpScale: 21, bumpAmt: 0.9, glowAmt: 0 });
    k.skin(R.CREST, { ...hide, b: violet, pattern: PATTERN.FADE, scale: 22, sharp: 0.88, rough: 0.42, bumpAmt: 0.07, irid: 0.02, glowAmt: 0.9, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.SHELL, { ...hide, a: violet, b: mix3(violet, dusk, 0.7), c: rose, counter: 0, pattern: PATTERN.MARBLE, scale: 6.5, sharp: 0.1, rough: 0.44, bumpAmt: 0.06, irid: 0.03, glowAmt: 0.9, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1 });
    k.skin(R.GLOW, { a: [0.9, 0.88, 0.84], b: [0.9, 0.88, 0.84], c: [0.9, 0.88, 0.84], glow: [1, 0.95, 0.9], glowAmt: 0.55, rough: 0.2, pattern: PATTERN.NONE });
    k.skin(R.EYE, { pupil: 1.16, a: hex('#2a1b1b'), b: hex('#0c0709'), c: [0.004, 0.003, 0.004], glow: lit, glowAmt: 0.018, pattern: 0 });

    // ---- bones
    const body = k.bone('body', null, g(705, 470)), chest = k.bone('chest', body, g(800, 465)), hip = k.bone('hip', body, g(610, 465));
    const np = [g(872, 446), g(909, 408), g(929, 366), g(936, 326), g(930, 288)], neck = k.spine('neck', chest, np), nl = k.smooth(np, np.map(() => 1), 10).map(q => q.p), neckR = t => mix(mix(0.235, 0.16, ss(0, 0.5, t)), 0.138, ss(0.4, 1, t));
    const head = k.bone('head', neck[3], g(922, 282)), jaw = k.bone('jaw', head, g(992, 279)), glint = k.bone('glint', head, g(1017, 248));
    const pair = (name, par, pts) => ['L', 'R'].map((n, i) => k.spine(name + n, par, pts.map(([u, v, x]) => g(u, v, x * (i ? 1 : -1)))));
    const cas = k.spine('casque', head, [[930, 185], [800, 118], [657, 81]].map(crest).map(q => g(q[0], q[1]))), sec = pair('second', head, [[880, 195, 0.05], [755, 143, 0.15]].map(second)), bro = pair('brow', head, [[920, 218, 0.13], [818, 186, 0.2]].map(browK)), chk = pair('cheek', head, [[905, 263, 0.12], [694, 257, 0.24]].map(cheekK));
    const spk = pair('spike', chest, [[815, 390, 0.17], [688, 308, 0.27]].map(spikeK)), bkA = pair('back', body, [[725, 388, 0.12], [570, 368, 0.2], [420, 370, 0.24]].map(backK)), bkB = k.spine('mid', hip, [g(640, 412), g(425, 447)]), crn = k.spine('ridge', body, [[730, 385], [432, 364]].map(backK).map(q => g(q[0], q[1])));
    const dock = k.bone('dock', hip, g(525, 492)), tlN = pair('leaf', dock, [[498, 520, 0.08], [400, 575, 0.15], [285, 645, 0.2], [155, 722, 0.22]].map(tailK)), tlU = k.spine('plume', dock, [g(495, 480), g(400, 512), g(262, 612)]), tlL = k.spine('under', dock, [g(495, 565), g(345, 640)]);

    // ---- legs. The top bone of each follows its foot in pose(); the three joints below it are solved.
    const LEG = { F: { par: chest, p: [g(812, 470, 0.2), g(768, 640, 0.27), g(850, 670, 0.27), g(861, 893, 0.25)], pole: [0, 0, -1] }, B: { par: hip, p: [g(575, 475, 0.17), g(556, 602, 0.25), g(496, 697, 0.26), g(517, 895, 0.24)], pole: [0, 0, 1] } }, B4 = {};
    k.mirror((s, n) => { for (const q of ['F', 'B']) { const L = LEG[q], p = L.p.map(a => [a[0] * s, a[1], a[2]]), b = [], z = [p[3][0], 0, p[3][2]]; for (let i = 0; i < 4; i++) b.push(k.bone(['top', 'fore', 'shank', 'foot'][i] + q + n, i ? b[i - 1] : L.par, p[i])); B4[q + n] = b; const ph = q === 'F' ? (n === 'L' ? 0 : 0.5) : (n === 'L' ? 0.75 : 0.25); k.leg({ upper: b[1], lower: b[2], foot: b[3], tip: z, pole: L.pole, phase: ph, runPhase: q === 'F' ? (n === 'L' ? 0 : 0.14) : (n === 'L' ? 0.5 : 0.64), heel: 0.8 }); } });
    const other = new Map(); for (const q of ['F', 'B']) B4[q + 'R'].forEach((b, i) => other.set(b, B4[q + 'L'][i]));

    // ---- the drawing: where dark tissue shows between the struts
    const big = [738, 501, 29 * pier, 40 * pier, -0.5], ho1 = [685, 437, 21 * pier, 21 * pier, 0], ho2 = [731, 441, 14.5 * pier, 14.5 * pier, 0], map = new Chart(430, 285, 1000, 920, [2.5, 4, 6][lod]);
    map.patch([[905, 286], [945, 296], [949, 350], [944, 392], [922, 424], [892, 438], [850, 424], [800, 414], [760, 415], [700, 419], [645, 424], [606, 436], [575, 450], [548, 462], [520, 460], [560, 360], [700, 320], [850, 320], [880, 290]]);
    map.patch(jig([[760, 440], [781, 432], [808, 445], [834, 470], [847, 491], [846, 512], [837, 540], [822, 570], [800, 596], [780, 610], [765, 626], [762, 603], [766, 574], [772, 547], [775, 523], [767, 491], [758, 462]], 2.5), 2);
    map.patch([[795, 398], [850, 414], [907, 440], [905, 456], [870, 460], [835, 448], [800, 418]], 1.5).patch([[782, 416], [832, 446], [862, 462], [884, 474], [878, 490], [858, 484], [833, 460]], 1.5);
    // the rump: a web of slender struts over dark cells, then one long dark blade of tissue down the thigh
    map.patch(jig([[534, 504], [538, 484], [548, 464], [567, 446], [592, 440], [616, 434], [643, 423], [651, 440], [647, 466], [633, 479], [619, 496], [604, 503], [588, 503], [577, 510], [563, 522], [553, 534], [542, 524]], 2), 1).patch(jig([[567, 531], [576, 515], [587, 511], [590, 530], [585, 554], [576, 568], [568, 554]], 1.5), 1);
    map.patch(jig([[526, 498], [538, 520], [553, 536], [561, 556], [566, 582], [563, 608], [552, 634], [538, 656], [520, 668], [494, 666], [490, 650], [497, 622], [505, 590], [510, 560], [514, 528], [517, 506]], 2.5), 2);
    for (const [u, v, a, b, w] of [[592, 509, 3.2, 7.5, 0.3], [586, 522, 2.4, 6, 0], [582, 584, 7, 5, 0.2], [577, 606, 3.4, 6, 0.3], [600, 530, 3, 6, 0.3], [667, 466, 4, 7, 0.3], [673, 477, 4.5, 4.5, 0], [674, 499, 5, 13, -0.7], [688, 516, 4.5, 9, -0.6], [710, 543, 4, 10, -1.1], [655, 488, 3.5, 7, 0.2], [716, 420, 9, 4, 0.1], [646, 503, 4, 9, 0.5], [702, 470, 3, 5, 0], [660, 517, 3, 9, -0.9], [748, 651, 4, 6, 0.3], [758, 667, 3, 6, 1], [752, 470, 3, 9, 0.2]]) map.oval(u + 2.5 * wander[wi++ % 60], v + 2.5 * wander[wi++ % 60], a, b, w);
    map.oval(ho1[0], ho1[1], ho1[2] - 2.5, ho1[2] - 2.5, 0, 9).oval(ho2[0], ho2[1], ho2[2] - 2.5, ho2[2] - 2.5, 0, 8).oval(big[0], big[1], big[2] - 3, big[3] - 3, big[4], 12);
    // forelimb: a plated wrist with a dark leading edge; hind limb: the hock is dark all round
    map.patch([[800, 645], [815, 639], [835, 640], [850, 648], [845, 655], [825, 654]]).oval(811, 632, 8, 4.5, 0.1).patch([[830, 661], [838, 658], [849, 665], [847, 673], [835, 671]]).patch([[852, 656], [862, 657], [869, 672], [870, 687], [861, 678], [853, 664]]).patch([[855, 682], [865, 690], [871, 706], [867, 714], [858, 701]]).patch(jig([[872, 668], [884, 690], [885, 720], [879, 752], [871, 756], [874, 718], [873, 692]], 1)).oval(847, 711, 3.4, 9, 0.1).oval(853, 741, 2.6, 4).oval(840, 735, 2.4, 7, -0.1);
    map.patch(jig([[470, 664], [500, 652], [534, 660], [552, 690], [548, 722], [548, 800], [482, 800], [476, 750], [464, 712]], 2), 2).oval(526, 700, 5, 9, 0.4, 4);
    // strands of bone that run over the rump into the tail, and dark hollows between them
    for (const q of [[[488, 492], [530, 452], [585, 424], [650, 404], [700, 396]], [[500, 470], [540, 430], [590, 409], [640, 394]]]) map.rail(q, 3.6, 1.2); map.patch([[498, 497], [522, 470], [536, 462], [530, 480], [514, 498], [505, 512]]);
    const ravel = (p, n, f) => { const e = ss(0.35, 0.8, n[2]) * ss(0.52, 0.62, p[2]) * ss(1.28, 1.42, p[1]); return e > 0 ? mix(f, 0.034 * C(Math.atan2(Math.abs(p[0]) + 0.02, p[1] - 1.72) * 5.2 + 2.4) - 0.006, e) : f; }; // strands gather round the root of the tail
    // Folds: long sinews of the throat and breast, the crease behind the arm, the arch of the belly.
    const form = new Chart(430, 285, 1000, 920, [2.5, 4, 6][lod], 0);
    for (const [w, a, q] of [[9, 3, [[962, 330], [964, 392], [955, 448], [934, 498], [902, 542], [868, 574]]], [6, -3, [[846, 428], [866, 472], [872, 520], [860, 566], [842, 604]]], [8, 3, [[600, 520], [635, 512], [675, 516], [716, 545], [748, 590]]], [7, 2.2, [[640, 470], [690, 466], [745, 455], [790, 440]]], [7, 2.4, [[700, 500], [690, 480], [708, 455]]], [7, -2.6, [[600, 452], [606, 500], [600, 545], [590, 590]]], [7, 2, [[533, 600], [548, 560], [552, 520], [540, 488]]]]) form.fold(q, w, a);
    // The openings themselves, for deciding what can be seen inside the shell.
    const O1 = Chart.oval(...big), O2 = Chart.oval(...ho1), O3 = Chart.oval(...ho2), open = (u, v) => Math.max(O1(u, v), O2(u, v), O3(u, v)) / M;
    // How deep a place lies in dark tissue. The inner sides of the limbs stay pale; every shank darkens in long streaks.
    const inner = (p, n) => ss(0.35, -0.5, Math.sign(p[0]) * n[0]), dark = (p, n) => map.at(U(p), V(p)) - 0.075 * ss(1.6, 1.4, p[1]) * inner(p, n) * ss(0.7, 0.95, p[1]);
    // Faint streaks in the dark skin follow the line of the neck and back, or of the limb they lie on.
    const SPINE = [[936, 285], [938, 326], [931, 366], [909, 408], [866, 436], [790, 428], [700, 424], [600, 446], [500, 520]], ARM = [[812, 420], [806, 560], [778, 650]], THIGH = [[580, 440], [554, 580], [500, 690], [508, 800]], grain = p => { const u = U(p), v = V(p), a = v > 432 && u > 744 && u < 862 ? ARM : u < 665 && v > 428 || v > 600 ? THIGH : SPINE; return clamp(0.5 + across(a, u, v) / 180, 0, 1); };

    // ---- lower legs and root feet: made once for each pair and mirrored
    const streaks = q => { const [x0, , z0] = LEG[q].p[3], back = q === 'B'; return p => { const y = p[1], w = Math.atan2(p[0] - x0, z0 - p[2]); return 0.02 * S(w * 5 + 1.3 * S(y * 8 + 1) + (back ? 2 : 0)) + 0.014 * S(w * 11 - y * 9) + 0.17 * ((back ? 0.98 : 0.72) - y); }; };
    const shank = (L, q) => {
      const b = B4[q + 'R'], A = LEG[q].p[3], x0 = A[0], z0 = A[2], f = q === 'F', top = f ? [g(852, 690, 0.27), g(859, 790, 0.26)] : [g(500, 700, 0.26), g(508, 795, 0.25)], axis = y => { const [a, c] = y > top[1][1] ? top : [top[1], A], t = (a[1] - y) / (a[1] - c[1]); return mix3(a, c, t); }, sh = { bone: b[2], k: 0.03, soft: 0.05, sq: [0.86, 1, 1] }, ft = { bone: b[3], soft: 0.045 };
      L.cone(top[0], top[1], f ? 0.106 : 0.092, f ? 0.08 : 0.076, sh).cone(top[1], A, f ? 0.08 : 0.076, 0.072, sh).cone(A, [x0, 0.12, z0 - 0.02], 0.072, 0.085, { ...ft, k: 0.04 });
      TOES.forEach(([a0, a1, R0, w, y0], i) => { const j = wander[i + (f ? 0 : 7)] * 0.16, y1 = y0 * (1 + 0.1 * wander[i + 14]), at = (a, d, y) => [x0 + S(a + j) * d, y, z0 - C(a + j) * d], ax = axis(y1), q0 = [ax[0] + S(a0 + j) * 0.05, y1, ax[2] - C(a0 + j) * 0.05], q1 = at(mix(a0, a1, 0.4), 0.076, 0.36), q2 = at(mix(a0, a1, 0.85), 0.105, 0.19), q3 = at(a1, R0 * 0.66, 0.088), q4 = at(a1 + 0.1 * S(i * 2.4), R0, 0.012); L.cone(q0, q1, 0.012, w * 0.6, { ...ft, bone: [b[2], b[3]], k: 0.02 }).cone(q1, q2, w * 0.6, w * 0.8, { ...ft, k: 0.02 }).cone(q2, q3, w * 0.78, w * 1.05, { ...ft, k: 0.022 }).cone(q3, q4, w * 0.95, 0.012, { ...ft, k: 0.02 }); });
    }, rootlets = q => { const [x0, , z0] = LEG[q].p[3]; k.mirror((s, n) => { for (const [a0, a1, R0, w, y0] of ROOTLETS) { const at = (a, d, y) => [s * (x0 + S(a) * d), y, z0 - C(a) * d]; k.tube([at(a0, 0.07, y0), at(mix(a0, a1, 0.5), 0.093, y0 * 0.62), at(a1, 0.13, 0.14), at(a1 + 0.12, R0 * 0.75, 0.055), at(a1 + 0.05, R0, 0.004)], [w * 0.4, w * 0.8, w, w * 0.9, 0.004], { bones: [B4[q + n][2], B4[q + n][3], B4[q + n][3]], region: R.HORN, seg: 6, steps: 8, s: [0.75, 0.3], thin: 0 }); } }); };
    const sock = (p, x0, z0) => { const w = Math.atan2(p[0] - x0, z0 - p[2]); return p[1] + 0.06 * S(w * 7 + 1) + 0.045 * S(w * 13); }; // bark climbs the shank in streaks
    const shankSkin = q => { const st = streaks(q), [x0, , z0] = LEG[q].p[3]; return (p, n, z, ao) => { const y = p[1]; if (z === 1) return { region: R.HORN, s: clamp(Math.max(1.5 - 1.4 * ao, ss(lod ? 0.06 : 0.2, lod ? 0.38 : 0.46, sock(p, x0, z0))), 0, 1), glow: 0 }; const d = Math.max(dark(p, n), st(p)); return z === 2 ? { region: R.BELLY, s: 0.5 + 0.1 * S(Math.atan2(p[0] - x0, z0 - p[2]) + 0.8 + 0.5 * S(y * 4)) + 0.06 * S(y * 7), glow: 0 } : { region: R.BODY, s: clamp(Math.max(0.5 + d / 0.09, stain(p)), 0, 1), glow: 0 }; }; }, shankKind = q => { const st = streaks(q); const [x0, , z0] = LEG[q].p[3]; return (p, n) => sock(p, x0, z0) < 0.48 ? 1 : Math.max(dark(p, n), st(p)) > 0.026 ? 2 : 0; }, LY = 0.83;

    // ---- torso, neck and upper limbs: one outer shell
    const F = new Flesh(), D = new Flesh(), T4 = { soft: 0.1 };
    const upperLeg = (G, q, s, b) => {
      const x = LEG[q].p, at = (u, v, w) => g(u, v, w * s), k1 = { soft: 0.05 };
      if (q === 'F') G.ball(at(806, 455, 0.17), [0.12, 0.24, 0.2], { bone: chest, k: 0.16, soft: 0.1, tilt: -0.2 }).cone(at(812, 474, 0.2), at(806, 575, 0.245), 0.18, 0.155, { bone: b[0], k: 0.08, soft: 0.09, sq: [0.72, 1, 1] }).cone(at(806, 575, 0.245), at(784, 638, 0.265), 0.15, 0.115, { ...k1, bone: b[0], k: 0.03, sq: [0.8, 1, 1] })
        .ball(at(755, 645, 0.27), [0.07, 0.08, 0.075], { ...k1, bone: b[1], k: 0.06 }).cone(at(775, 646, 0.27), at(846, 662, 0.27), 0.098, 0.105, { ...k1, bone: b[1], k: 0.05, sq: [0.86, 1, 1] }).ball(at(856, 672, 0.27), [0.085, 0.115, 0.098], { ...k1, bone: b[2], k: 0.04 }).cone(at(852, 690, 0.27), at(859, 790, 0.26), 0.106, 0.082, { ...k1, bone: b[2], k: 0.03, sq: [0.86, 1, 1] });
      else G.ball(at(576, 484, 0.16), [0.13, 0.2, 0.235], { bone: hip, k: 0.16, soft: 0.1, tilt: 0.25 }).cone(at(570, 498, 0.18), at(556, 585, 0.24), 0.2, 0.165, { bone: b[0], k: 0.08, soft: 0.09, sq: [0.68, 1, 1] }).cone(at(552, 590, 0.245), at(508, 680, 0.26), 0.16, 0.098, { ...k1, bone: b[1], k: 0.03, sq: [0.76, 1, 1] })
        .ball(at(485, 690, 0.26), [0.066, 0.072, 0.066], { ...k1, bone: b[1], k: 0.05 }).ball(at(489, 732, 0.26), [0.055, 0.07, 0.052], { ...k1, bone: b[2], k: 0.045 }).cone(at(500, 700, 0.26), at(508, 795, 0.25), 0.092, 0.078, { ...k1, bone: b[2], k: 0.04, sq: [0.86, 1, 1] });
    };
    const nape = (G, from = 0, by = 2) => { for (let i = from; i < 10; i += by) G.cone(nl[i], nl[i + by], neckR(i / 10), neckR((i + by) / 10), { bone: NECK, k: 0.05, sq: [0.76, 1, 1], soft: 0.06 }); if (lod < 2) G.ball(g(884, 299), [0.062, 0.055, 0.055], { bone: NECK, k: 0.06, soft: 0.03 }); G.cone(g(910, 268), g(965, 262), 0.125, 0.12, { bone: head, k: 0.09, soft: 0.045, sq: [0.86, 1, 1] }).cone(g(950, 335), g(992, 288), 0.085, 0.07, { bone: [neck[3], head], k: 0.09, soft: 0.05, sq: [0.8, 1, 1] }); };
    nape(F); F.cone(g(835, 478), g(712, 477), 0.35, 0.36, { ...T4, bone: [chest, body], k: 0.2, sq: [0.76, 1, 1] }).cone(g(712, 477), g(592, 490), 0.36, 0.255, { ...T4, bone: [body, hip], k: 0.04, sq: [0.78, 1, 1] }).cone(g(896, 482), g(868, 552), 0.15, 0.12, { ...T4, bone: chest, k: 0.14 }).cone(g(562, 492), g(498, 516), 0.185, 0.125, { ...T4, bone: [hip, dock], k: 0.14, sq: [0.8, 1, 1] });
    for (const q of ['F', 'B']) { upperLeg(F, q, 1, B4[q + 'R']); if (lod === 2) shank(F, q); }
    F.cutBall(g(670, 590), [0.7, 0.235, 0.275], 0.02);
    if (lod < 2) F.cutBall(g(big[0], big[1], 0.27), [0.17, big[3] / M, big[2] / M], 0.012, 0.5).cutBall(g(ho1[0], ho1[1], 0.245), [0.15, ho1[2] / M, ho1[2] / M], 0.012).cutBall(g(ho2[0], ho2[1], 0.25), [0.12, ho2[2] / M, ho2[2] / M], 0.012);
    if (lod === 0) F.cutBall(g(716, 480), [0.225, 0.29, 0.25], 0.02); // the chamber behind the openings
    const inside = (p, n) => { const yc = (960 - 482) / M, x = p[0] / 0.27, y = (p[1] - yc) / 0.35; return lod === 0 && p[2] > -0.36 && p[2] < 0.16 && x * x + y * y < 0.92 && n[0] * x + n[1] * y < 0; }, rel = (x, y, z) => { const u = 690 - z * M, v = 960 - y * M; return lift(map.at(u, v)) + form.at(u, v) + (z < -0.6 && y > 1.45 ? 0.011 * C(x * 54 + 0.5 * S(y * 6)) * ss(-0.6, -0.78, z + 0.16 * (y - 1.95)) * ss(0.2, 0.12, Math.abs(x)) * ss(1.42, 1.56, y) * ss(2.42, 2.25, y) : 0); };
    const stain = p => 0.385 + 0.045 * S(p[2] * 5.1 + 2 * S(p[1] * 3.7)) + 0.03 * S(p[1] * 9 + p[2] * 4), field = (p, n) => { const f = ravel(p, n, dark(p, n)); return inside(p, n) ? Math.max(f, 0.05) : f; };
    const coat = (p, n, z) => { const f = field(p, n), hole = open(U(p), V(p)), inn = inside(p, n); return z === 3 ? { region: R.FIN, s: clamp(0.5 + p[2] * 0.9, 0, 1), glow: 0.014 * ss(-0.08, 0.03, hole) } : z === 2 ? { region: R.BELLY, s: grain(p), glow: 0 } : { region: R.BODY, s: clamp(Math.max(0.5 + f / (lod < 2 ? 0.09 : 0.14), stain(p)), 0, 1), glow: inn ? 0.02 : 0 }; };
    const rig = { ids: neck, line: nl }, NY = 2.452, far = { F: shankSkin('F'), B: shankSkin('B') }, farKind = { F: shankKind('F'), B: shankKind('B') }, near = (p, n) => Math.abs(field(p, n)) < 0.017;
    const span = grow(k, F, [0.0302, 0.067, 0.107][lod], { half: 1, pairs: other, thin: [9, 4, 0][lod], edge: near, neck: rig, relief: rel, snap: [-1, NY], keep: (p, n) => p[1] < NY && (lod === 2 || p[1] > LY) && !(lod === 0 && inside(p, n) && open(U(p), V(p)) < -0.05 && p[1] > 1.7), kind: lod === 2 ? undefined : (p, n) => inside(p, n) ? 3 : field(p, n) > 0.022 ? 2 : 0, paint: (p, n, z, ao) => p[1] < LY ? far[p[2] < 0 ? 'F' : 'B'](p, n, z, ao) : coat(p, n, z) });

    // ---- the dark inner body that shows through every opening, with a pale belly hanging under the arch
    const I = new Flesh(); I.cone(g(790, 528), g(690, 534), 0.19, 0.222, { ...T4, bone: [chest, body], k: 0.1, sq: [0.88, 1, 1] }).cone(g(690, 534), g(590, 526), 0.222, 0.18, { ...T4, bone: [body, hip], k: 0.1, sq: [0.88, 1, 1] }).cone(g(820, 480), g(700, 474), 0.17, 0.17, { ...T4, bone: [chest, body], k: 0.08, sq: [0.5, 1, 1] }).cone(g(700, 474), g(600, 476), 0.17, 0.15, { ...T4, bone: [body, hip], k: 0.08, sq: [0.55, 1, 1] });
    if (lod < 2) I.cutBall(g(736, 492, 0.25), [0.17, 0.15, 0.16], 0.05);
    grow(k, I, 0.052 * Q, { thin: [2, 0, 0][lod], relief: (x, y, z) => (0.012 * S(z * 34 + 2 * S(y * 9)) + 0.006 * S(y * 41 + z * 12)) * ss(1.5, 1.62, y), keep: (p, n) => n[1] < 0.8, kind: lod === 2 ? undefined : p => p[1] + 0.03 * S(p[2] * 13) > 1.6 ? 3 : 0, paint: (p, n, z) => { const f = ss(1.42, 1.58, p[1] + 0.03 * S(p[2] * 13)); return { region: z === 3 ? R.FIN : R.BODY, s: z === 3 ? clamp(0.5 + p[2] * 0.9 + 0.25 * S(p[1] * 7), 0, 1) : 0.1 + 0.9 * f, glow: 0.022 * ss(1.56, 1.75, p[1]) * (0.3 + 0.7 * (0.5 + 0.5 * S(p[2] * 34 + 2 * S(p[1] * 9))) ** 2), ao: mix(0.85, 0.22, f) }; } });
    // ribs that stand in the hollow behind the big opening
    if (lod < 2) k.mirror(s => { for (const [u, a] of [[722, 0.02], [752, -0.02]]) k.tube([g(u - 14, 430, s * 0.13), g(u + 2, 470, s * 0.175), g(u + 6, 510, s * 0.185), g(u - 6, 556, s * 0.16)], [0.012, 0.016, 0.017, 0.012], { bones: [body], region: R.BODY, seg: 7, steps: 9, s: [0.6, 0.6], ao: 0.3 }); });

    // ---- what lies on the hide: sinews flowing from the blades round the root of the neck, bevelled lips, thin veins
    if (span && lod === 2) { const skin = drape(k, span); lip(k, skin, other, big, { shy: 1, n: 33 }); lip(k, skin, other, ho1, { n: 26 }); lip(k, skin, other, ho2, { n: 22 }); }
    if (span && lod < 2) {
      const skin = drape(k, span);
      for (const [h, top, bot, o] of [
        [0.02, [[784, 380], [835, 393], [870, 406], [900, 412], [924, 424]], [[782, 390], [830, 411], [862, 427], [894, 433], [924, 424]], {}],
        [0.021, [[752, 384], [812, 398], [850, 415], [886, 429], [920, 443]], [[752, 396], [806, 416], [845, 436], [882, 449], [920, 443]], {}],
        [0.022, [[722, 382], [785, 394], [822, 412], [858, 434], [912, 457]], [[722, 394], [775, 408], [815, 429], [852, 452], [912, 457]], {}],
        [0.022, [[700, 384], [762, 398], [806, 418], [842, 444], [888, 490]], [[698, 396], [755, 412], [800, 432], [834, 460], [888, 490]], {}],
        [0.018, [[692, 394], [752, 408], [800, 426], [834, 452], [860, 505]], [[690, 402], [748, 417], [792, 434], [824, 462], [860, 505]], { pale: 0.3 }]
      ]) sinew(k, skin, other, top, bot, { h, n: 20, ...o });
      // long folds from throat to breastbone
      for (const [h, top, bot] of [[0.034, [[946, 312], [938, 392], [920, 450], [892, 506], [862, 566]], [[963, 316], [956, 396], [938, 460], [912, 520], [862, 566]]], [0.028, [[936, 398], [918, 450], [894, 494], [866, 530], [842, 552]], [[950, 408], [935, 464], [909, 510], [880, 544], [842, 552]]]]) sinew(k, skin, other, top, bot, { h, n: 20, pale: 0.3, a0: 0.3, a1: 0.35 });
      lip(k, skin, other, big, { shy: 1 }); lip(k, skin, other, ho1, { n: 26, h: 0.8 }); lip(k, skin, other, ho2, { n: 20, h: 0.7 });
      for (const [w, a, b, q] of [[0.021, 1, 0, [[592, 430], [588, 448], [584, 466], [578, 481], [566, 495]]], [0.021, 0, 0, [[522, 474], [540, 482], [555, 483], [567, 495], [576, 508], [592, 517]]], [0.019, 1, 0, [[625, 424], [622, 441], [627, 455], [638, 466], [656, 474]]], [0.019, 0, 0, [[582, 470], [596, 467], [610, 463], [623, 446]]], [0.018, 0, 0, [[605, 464], [604, 480], [609, 495], [620, 512]]], [0.015, 1, 0, [[543, 519], [553, 506], [567, 495]]]]) vein(k, skin, other, q, w, 0.26, [a, b]);
      if (lod === 0) for (const [r0, q, s] of [[0.0075, [[845, 518], [838, 541], [822, 553], [808, 558], [803, 564]]], [0.007, [[823, 553], [821, 569], [803, 583], [787, 593], [781, 605], [768, 622]]], [0.005, [[803, 564], [798, 575], [801, 585]]], [0.005, [[801, 585], [804, 600]]], [0.0055, [[776, 560], [782, 578], [780, 594], [786, 594]]], [0.005, [[800, 446], [813, 465], [832, 486], [837, 505], [844, 516]], 0.485], [0.0055, [[813, 468], [806, 480]], 0.485], [0.006, [[527, 520], [533, 545], [527, 575], [533, 600]], 0.48], [0.0055, [[532, 560], [545, 582], [543, 606], [530, 626]], 0.48], [0.005, [[545, 582], [554, 584]], 0.48], [0.0055, [[506, 612], [517, 628], [515, 646], [524, 652]], 0.48], [0.005, [[770, 470], [778, 500], [784, 512]], 0.48]]) vein(k, skin, other, q, r0, s);
    }

    if (lod < 2) for (const q of ['F', 'B']) {
      const L = new Flesh(), [x0, , z0] = LEG[q].p[3]; shank(L, q);
      const st = streaks(q), rough = (x, y, z) => { const dx = x - x0, dz = z0 - z, w = Math.atan2(dx, dz), d = Math.hypot(dx, dz), low = ss(0.75, 0.3, y); return lift(map.at(690 - z * M, 960 - y * M)) + low * (0.007 * S(w * 7 + y * 6) + 0.006 * S(w * 13 - y * 17 + 1)) + ss(0.3, 0.12, y) * 0.007 * S(d * 74 + 2 * S(w * 3)); };
      grow(k, L, [0.0318, 0.06][lod], { twin: 1, kind: shankKind(q), edge: p => p[1] > 0.42 && Math.abs(Math.max(map.at(U(p), V(p)), st(p))) < 0.012, pairs: other, thin: [4, 2][lod], relief: rough, keep: p => p[1] < LY, paint: shankSkin(q) }); if (lod === 0) rootlets(q);
    }

    // ---- head: three swoops that start together at the beak. Sculpted finer, joined inside the neck.
    nape(D, 6); const hd = { bone: head, soft: 0.03 }, er = 0.058;
    // a flattened ridge: like a cone, but s times as thick sideways as it is high
    const ridge = (a, b, ra, rb, s, kk = 0.04) => { const c = (a[0] + b[0]) / 2; D.cone([c + (a[0] - c) / s, a[1], a[2]], [c + (b[0] - c) / s, b[1], b[2]], ra, rb, { ...hd, k: kk, sq: [s, 1, 1] }); };
    D.cone(g(955, 258), g(1015, 262), 0.118, 0.1, { ...hd, k: 0.06, sq: [0.88, 1, 1] }).cone(g(1015, 262), g(1085, 281), 0.1, lod < 2 ? 0.05 : 0.015, { ...hd, k: 0.05, sq: [0.9, 1, 1] }); if (lod < 2) D.cone(g(1085, 281), g(1120, 301), 0.05, 0.024, { ...hd, k: 0.04 }).cone(g(1120, 301), g(1140, 312), 0.024, 0.01, { ...hd, k: 0.02 });
    D.cone(g(1108, 280), g(1050, 226), 0.014, 0.034, { ...hd, k: 0.05 }).cone(g(1050, 226), g(1006, 209), 0.034, 0.012, { ...hd, k: 0.05 }).cone(g(965, 224), g(875, 240), 0.085, 0.03, { ...hd, k: 0.06, sq: [0.75, 1, 1] });
    ridge(g(1108, 287, 0.02), g(1052, 248, 0.08), 0.013, 0.024, 0.9); ridge(g(1052, 248, 0.08), g(1008, 226, 0.112), 0.024, 0.03, 0.9); ridge(g(1008, 226, 0.112), g(915, 211, 0.126), 0.03, 0.014, 0.55);
    ridge(g(1108, 296, 0.022), g(1040, 276, 0.078), 0.014, 0.04, 0.8); ridge(g(1040, 276, 0.078), g(965, 266, 0.112), 0.04, 0.068, 0.55, 0.05); ridge(g(965, 266, 0.112), g(880, 262, 0.098), 0.068, 0.03, 0.42, 0.05);
    const EC = g(1017, 248, 0.077), EF = norm([0.86, 0.04, -0.485]); D.ball(EC, 0.066, { ...hd, k: 0.045 }).cutBall(mad(EC, EF, 0.06), [0.06, 0.031, 0.062], 0.008, -0.28).cutCone(g(1034, 252, 0.142), g(1092, 281, 0.062), 0.034, 0.012, 0.018).cutBall(g(1098, 285, 0.046), [0.02, 0.006, 0.026], 0.008, -0.6);
    const mask = new Chart(850, 120, 1160, 330, [1.8, 3, 5][lod]);
    mask.patch([[905, 286], [945, 296], [949, 345], [860, 345], [860, 280]]).patch([[1120, 286], [1087, 247], [1042, 212], [987, 176], [928, 150], [862, 140], [858, 205], [930, 203], [985, 211], [1030, 229], [1070, 254]]).patch([[1078, 273], [1046, 251], [1015, 234], [985, 229], [940, 231], [880, 226], [870, 244], [930, 247], [975, 254], [1012, 266], [1048, 269]]).patch([[934, 247], [962, 249], [988, 254], [964, 255], [938, 252]]).oval(1090, 281, 8, 2.5, 0.7).oval(880, 299, 22, 14);
    const shade = p => mix(map.at(U(p), V(p)), mask.at(U(p), V(p)), ss(NY + 0.02, NY + 0.08, p[1]));
    grow(k, D, [0.0168, 0.042, 0.074][lod], { half: 1, pairs: other, thin: [8, 4, 0][lod], edge: p => Math.abs(mask.at(U(p), V(p))) < 0.007, neck: rig, snap: [NY, 9], relief: (x, y, z) => mix(rel(x, y, z), 0.6 * lift(mask.at(690 - z * M, 960 - y * M)), ss(NY + 0.02, NY + 0.1, y)), keep: p => p[1] > NY, kind: lod === 2 ? undefined : p => shade(p) > 0.02 ? 2 : 0, paint: (p, n, z) => z === 2 ? { region: R.BELLY, s: grain(p), glow: 0 } : { region: R.BODY, s: clamp(Math.max(0.5 + shade(p) / 0.06, stain(p) - 0.02), 0, 1), glow: 0 } });
    const J = new Flesh(); J.cone(g(1004, 271), g(1076, 291), 0.05, 0.028, { bone: jaw, k: 0.03, sq: [1.25, 1, 1] }).cone(g(1075, 293), g(1102, 302), 0.027, 0.014, { bone: jaw, k: 0.02, sq: [1.1, 1, 1] }); grow(k, J, 0.019 * [1, 1.8, 3.6][lod], { tag: 'jaw', thin: [2, 1, 0][lod], paint: (p, n) => ({ region: R.BODY, s: n[1] > 0.7 ? 0.9 : 0.2, glow: 0 }) });
    // Eyes sit deep between brow and cheek, behind a long almond slit in the skin.
    k.mirror(s => { k.eye([EC[0] * s, EC[1], EC[2]], er, [EF[0] * s, EF[1], EF[2]], head); const d = norm([EF[0] * s, 0.2, -0.6]); k.bead(mad([EC[0] * s, EC[1], EC[2]], d, er * 0.985), 0.0075, glint, { region: R.GLOW, glow: 1, thin: 0, seg: 7 }); });

    // ---- blades. Each is drawn by its upper and lower edge.
    const E = (q, x) => q.map(([u, v], i) => g(u, v, Array.isArray(x) ? x[i] : x)), hang = (par, ids, a, b) => t => { const w = ss(a, b, t); return [[par, 1 - w], ...k.along(ids, sat((t - a) / (1 - a))).map(([c, q]) => [c, q * w])].filter(q => q[1] > 0.004); }, taper = (a, b, e = 0.6) => t => mix(a, b, t) * Math.pow(Math.max(0, 1 - t), e) + 0.0015;
    const X = (s, q, x) => q.map(([u, v], i) => g(u, v, s * x[i])), up = (a, wob = 0.15) => t => a * (1 - 0.72 * t) * (1 + wob * S(t * 13 + a * 900)), dn = a => t => a * Math.max(0, 0.55 + 0.6 * S(t * 7 + a * 700)) * (1 - 0.6 * t);
    sabre(k, E([lod < 2 ? [1066, 252] : [1056, 238], [1094, 266], [1122, 288], [1140, 305], [1152, 320]], 0), E([lod < 2 ? [1066, 297] : [1056, 297], [1094, 302], [1122, 311], [1140, 317], [1152, 320]], 0), { n: 14, out: [1, 0, 0], th: t => 0.047 * (lod < 2 ? mix(0.3, 1, ss(0.2, 0.55, t)) : 1.3) * Math.pow(1 - t, 0.62) + 0.0008, rim: () => 1, w: () => head, s0: 0, groove: 0, root: 1 }); // the sharp end of the beak
    sabre(k, E([[1074, 284], [1104, 297], [1136, 314]], 0), E([[1074, 300], [1104, 309], [1136, 314]], 0), { n: 8, out: [1, 0, 0], th: t => 0.031 * Math.pow(1 - t, 0.6) + 0.0008, rim: () => 1, w: () => jaw, s0: 0, groove: 0, root: 1 });
    sabre(k, E([[1136, 299], [1098, 252], [1048, 206], [988, 170], [928, 143], [858, 115], [778, 90], [712, 79], [657, 81]].map(crest), 0), E([[1136, 305], [1098, 270], [1048, 236], [988, 212], [928, 205], [868, 182], [800, 133], [728, 101], [657, 81]].map(crest), 0), { n: 28, out: [1, 0, 0], th: t => mix(0.007, 0.055, ss(0, 0.3, t)) * (1 - 0.75 * ss(0.4, 1, t)) * Math.pow(1 - t, 0.25) + 0.001, rim: t => 0.02 * (1 - 0.5 * t) + 0.003 * S(t * 9), low: t => 0.012 * ss(0.45, 0.62, t) * ss(1, 0.7, t) + 0.002, w: hang(head, cas, 0.45, 0.62), strands: [[0.3, 0.66, 0.62, 0.34, 0.016], [0.4, 0.62, 0.8, 0.6, 0.011]], s0: 1, groove: 0.6, root: 0.8 });
    k.mirror((s, n) => {
      const i = s < 0 ? 0 : 1, out = [s, 0, 0], sp = splay;
      sabre(k, X(s, [[975, 204], [925, 186], [860, 162], [800, 147], [755, 143]].map(second), [0.006, 0.022, 0.075 * sp, 0.12 * sp, 0.16 * sp]), X(s, [[975, 216], [925, 213], [860, 201], [800, 173], [755, 143]].map(second), [0.02, 0.05, 0.1 * sp, 0.135 * sp, 0.16 * sp]), { n: 15, nose: 0.25, out, th: taper(0.03, 0.015), rim: up(0.009), low: dn(0.006), w: hang(head, sec[i], 0.25, 0.5), strands: [[0.2, 0.62, 0.5, 0.4, 0.009]], s0: 2 + s });
      sabre(k, X(s, [[1040, 240], [990, 214], [935, 203], [880, 196], [818, 186]].map(browK), [0.09, 0.125, 0.13, 0.155 * sp, 0.2 * sp]), X(s, [[1040, 250], [990, 230], [935, 234], [872, 224], [818, 186]].map(browK), [0.095, 0.135, 0.15, 0.18 * sp, 0.2 * sp]), { n: 20, nose: 0.2, out, th: taper(0.034, 0.018), rim: t => 0.024 * (1 - 0.6 * t) + 0.003 * S(t * 12), low: dn(0.007), w: hang(head, bro[i], 0.35, 0.6), strands: [[0.33, 0.7, 0.4, 0.5, 0.009]], s0: 3 + s, bare: 0.36, root: 0.9 });
      sabre(k, X(s, [[985, 264], [935, 252], [885, 243], [780, 245], [694, 257]].map(cheekK), [0.095, 0.112, 0.13 * sp, 0.185 * sp, 0.24 * sp]), X(s, [[985, 282], [935, 284], [885, 279], [780, 265], [694, 257]].map(cheekK), [0.1, 0.125, 0.155 * sp, 0.195 * sp, 0.24 * sp]), { n: 21, nose: 0.2, out, th: taper(0.042, 0.016), rim: up(0.012), low: t => 0.016 * (1 - 0.8 * t), w: hang(head, chk[i], 0.22, 0.45), strands: [[0.42, 0.8, 0.42, 0.5, 0.01]], s0: 4 + s, bare: 0.5, root: 1 });
      sabre(k, X(s, [[880, 432], [840, 392], [790, 362], [740, 334], [688, 308]].map(spikeK), [0.2, 0.17, 0.17, 0.21 * sp, 0.27 * sp]), X(s, [[880, 444], [845, 420], [795, 393], [748, 357], [688, 308]].map(spikeK), [0.21, 0.2, 0.2, 0.22 * sp, 0.27 * sp]), { n: 18, out, th: taper(0.036, 0.02), rim: t => 0.036 * (1 - 0.3 * t), low: dn(0.006), w: hang(chest, spk[i], 0.3, 0.55), s0: 5 + s });
      sabre(k, X(s, [[790, 404], [715, 380], [645, 361], [570, 353], [490, 357], [420, 371]].map(backK), [0.17, 0.13, 0.11, 0.13 * sp, 0.18 * sp, 0.24 * sp]), X(s, [[790, 424], [715, 407], [655, 404], [592, 407], [500, 385], [420, 371]].map(backK), [0.25, 0.27, 0.285, 0.29 * sp, 0.27 * sp, 0.24 * sp]), { n: 24, out, th: taper(0.045, 0.024), rim: up(0.018), low: dn(0.009), w: hang(body, bkA[i], 0.2, 0.42), strands: [[0.12, 0.56, 0.3, 0.45, 0.015], [0.15, 0.42, 0.62, 0.72, 0.011]], s0: 6 + s });
      sabre(k, X(s, [[535, 486], [480, 506], [420, 521], [360, 560], [300, 614], [230, 671], [155, 722]].map(tailK), [0.04, 0.04, 0.05, 0.07 * sp, 0.1 * sp, 0.15 * sp, 0.21 * sp]), X(s, [[535, 545], [480, 583], [420, 611], [360, 635], [300, 654], [230, 685], [155, 722]].map(tailK), [0.13, 0.19, 0.25, 0.29 * sp, 0.29 * sp, 0.26 * sp, 0.21 * sp]), { n: 26, nose: 0.14, out, th: taper(0.05, 0.026), rim: t => 0.034 * (1 - 0.35 * t) + 0.004 * S(t * 17 + s), low: t => 0.052 * (1 - 0.35 * t) + 0.007 * S(t * 23 + s), w: hang(dock, tlN[i], 0.06, 0.22), strands: [[0.12, 0.64, 0.4, 0.5, 0.017], [0.34, 0.72, 0.66, 0.58, 0.01]], s0: 7 + s, cup: 0.12, bare: 0.3 });
    });
    sabre(k, E([[772, 396], [722, 360], [650, 343], [565, 341], [490, 350], [432, 364]].map(backK), 0), E([[772, 420], [722, 398], [650, 391], [565, 379], [490, 367], [432, 364]].map(backK), 0), { n: 22, out: [1, 0, 0], th: taper(0.045, 0.02), rim: up(0.017), low: dn(0.006), w: hang(body, crn, 0.25, 0.45), strands: [[0.15, 0.52, 0.45, 0.5, 0.011]], s0: 8 });
    sabre(k, E([[690, 390], [610, 394], [510, 415], [425, 447]], 0), E([[690, 450], [600, 452], [510, 452], [425, 447]], 0), { n: 18, out: [1, 0, 0], th: taper(0.05, 0.02), rim: up(0.01), low: dn(0.006), w: hang(hip, bkB, 0.2, 0.4), s0: 9 });
    sabre(k, E([[555, 450], [490, 478], [420, 499], [350, 540], [262, 612]], 0), E([[555, 500], [490, 532], [420, 545], [350, 580], [262, 612]], 0), { n: 22, out: [1, 0, 0], th: taper(0.05, 0.022), rim: t => 0.022 * (1 - 0.5 * t), low: t => 0.024 * (1 - 0.5 * t) + 0.004 * S(t * 19), w: hang(dock, tlU, 0.12, 0.3), strands: [[0.2, 0.58, 0.45, 0.5, 0.011]], s0: 10 });
    sabre(k, E([[530, 530], [470, 560], [410, 595], [345, 638]], 0), E([[530, 570], [470, 592], [410, 612], [345, 638]], 0), { n: 13, out: [1, 0, 0], th: taper(0.045, 0.02), rim: up(0.01), low: dn(0.01), w: hang(dock, tlL, 0.1, 0.3), s0: 11 });
    // small thorns down the nape and between the shoulders
    for (const [a, b, c, bn, rr] of [[[908, 356], [888, 349], [873, 332], neck[2], 0.042], [[893, 376], [876, 369], [863, 356], neck[1], 0.03], [[868, 396], [850, 378], [836, 354], neck[0], 0.046], [[838, 396], [824, 378], [811, 353], chest, 0.04]]) k.tube([g(...a), g(...b), g(...c)], [rr, rr * 0.62, 0.002], { bones: [bn], region: R.CREST, seg: 8, steps: 6, s: [0.95, 0.35], thin: 0.05 });

    // ---- no two alike: neck longer or shorter and more or less upright, chest deeper or slimmer. Moves flesh and bones together.
    const nk = 0.1 * own[8], ln = 0.09 * own[9], gi = 0.09 * own[10], warp = (p, o) => { const x = p[o], y = p[o + 1], z = p[o + 2], n = Math.max(ss(2.5, 2.62, y), ss(1.95, 2.6, y) * ss(-0.35, -0.75, z)); p[o] = x * (1 + gi * ss(1.35, 1.65, y) * ss(2.35, 2.05, y)); p[o + 1] = y + nk * n; p[o + 2] = z - ln * n; };
    for (const q of k.bones) warp(q.at, 0); for (let i = 0; i < k.x.p.length; i += 3) warp(k.x.p, i);
  },
  pose(p, c) {
    const K = p.hc || (p.hc = prep(p)), m = c.m, t = c.t, G = c.gait, run = G.run, w = G.sway, walk = sat(c.speed) * (1 - run), br = S(t * 1.1 + c.seed * 9), rest = m.rest, feed = m.feed * (1 - rest), show = m.show, flap = sat(c.speed / 8), side = c.seed < 0.5 ? -1 : 1, step = S(c.phase * 12.566);
    p.turn('body', 0.006 * br - 0.2 * feed + 0.07 * show, 0.015 * w, 0.02 * w); p.move('body', 0.02 * w, 0.008 * br - rest * 1.36 - feed * 0.5 - run * 0.1 - walk * 0.03, 0); p.turn('chest', -0.16 * feed + 0.05 * rest, 0.04 * w, -0.015 * w); p.turn('hip', 0.12 * feed, -0.04 * w, 0.015 * w);
    // Four joints share each stride: the shoulder or hip turns until the two joints below it are left with a comfortable reach.
    // Lying down, the elbows fold back, the forefeet rest ahead of the breast and the hind feet are tucked beside the belly.
    p.place(K.body); p.place(K.chest); p.place(K.hip); const down = rest > 0.004 ? ss(0, 1, rest) : 0, still = c.speed < 0.06; G.o.stride = down && still ? 14 : 2.05; if (!down) c.mem.lie = null; else if (!c.mem.lie) c.mem.lie = G.legs.map(l => [...l.w]);
    for (let i = 0; i < 4; i++) {
      const l = G.legs[i], f = i % 2 === 0, s = i < 2 ? -1 : 1, J = f ? FORE : HIND, top = K.top[i], P = K.pole[i];
      if (down && l.sw === 0) { const T = J.lie; if (still) { const w = c.ground(c.world([s * T[0], 0, T[2]])), h = c.mem.lie[i]; for (let a = 0; a < 3; a++) l.w[a] = mix(h[a], w[a], down); l.w = [...l.w]; } l.now = mad(l.w, c.up, (T[1] * down + 0.12 * S(PI * down)) * c.scale); l.pitch = T[3] * down; }
      P[0] = s * (f ? 1 : 0.3) * down; P[1] = (f ? 0.35 : -1) * down; P[2] = (f ? -1 : 1) * (1 - down); l.pole = P;
      p.place(top); const A = c.local(l.now), th = -l.pitch * 0.8, H = p.P[top], dy = H[1] - A[1] - 0.26 * C(th), dz = A[2] + 0.26 * S(th) - H[2], reach = Math.hypot(dy, dz), D = Math.min(J.max, J.d * Math.pow(reach / J.r, reach < J.r ? J.k : 1.2)), bend = Math.acos(clamp((J.l * J.l + reach * reach - D * D) / (2 * J.l * reach), -1, 1)), R0 = p.R[f ? K.chest : K.hip], y = R0[4] * J.v[0] + R0[7] * J.v[1], z = R0[5] * J.v[0] + R0[8] * J.v[1];
      p.turn(top, Math.atan2(z, -y) - mix(Math.atan2(dz, dy) + (f ? bend : -bend), J.lieA, down), 0, s * down * J.splay);
    }
    const yaw = c.look[0] * (1 - rest), pit = c.look[1] * (1 - m.feed) * (1 - rest), nod = step * (walk * 0.03 + run * 0.06), up = 0.22 * m.alert + 0.24 * m.call + 0.42 * show - 0.5 * run - 0.25 * m.fear - 1.84 * feed;
    for (let i = 0; i < 4; i++) p.turn(K.neck[i], up * NB[i] + rest * NR[i] + pit * 0.1 + nod + 0.012 * S(t * 0.6 - i * 0.6), yaw * 0.14 + rest * 0.24 * side + 0.05 * feed * S(t * 0.7) + 0.012 * S(t * 0.43 - i * 0.5) + show * 0.05 * S(t * 1.6), 0);
    p.turn('head', pit * 0.6 + 0.42 * m.call + 0.02 * m.alert - 0.62 * show + 0.42 * run + 0.2 * m.fear + 0.42 * feed + rest * 0.5 - nod * 2.5 + 0.02 * S(t * 0.5), yaw * 0.44, (0.12 * m.alert + 0.1 * show) * S(t * 0.8) + 0.12 * rest * side); p.turn('jaw', -m.call * (0.26 + 0.05 * S(t * 6)) - feed * 0.14 * (0.5 + 0.5 * S(t * 5)));
    p.scale(K.glint, 1 - 0.98 * ss(0.4, 0.8, rest));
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
// For each kind of limb: length of the top bone, usual reach of the two joints below it and of the whole limb, how much the lower
// joints give when it shortens, the longest reach, the top bone's direction [y, z], and the folded pose: [x, y, z, pitch] of the foot.
const FORE = { l: 0.678, d: 1.041, r: 1.644, k: 0.45, max: 1.17, v: [-0.656, 0.17], lie: [0.3, 0, -1.2, -0.55], lieA: 0.92, splay: 0.12 }, HIND = { l: 0.496, d: 1.141, r: 1.637, k: 0.8, max: 1.19, v: [-0.49, 0.073], lie: [0.5, 0, -0.5, -0.3], lieA: -0.98, splay: 0.42 };
const NR = [-0.78, -0.3, 0.12, 0.26]; // the low S of a resting neck
const NB = [0.36, 0.28, 0.2, 0.16]; // how a bend is shared along the neck
function prep(p) { const id = n => p.id(n), two = n => [id(n + 'L0'), id(n + 'R0')]; return { body: id('body'), chest: id('chest'), hip: id('hip'), glint: id('glint'), top: ['topFL', 'topBL', 'topFR', 'topBR'].map(id), neck: [0, 1, 2, 3].map(i => id('neck' + i)), cas: [id('casque0'), id('casque1')], sec: two('second'), bro: two('brow'), chk: two('cheek'), spk: two('spike'), bkA: ['L', 'R'].map(n => [id('back' + n + '0'), id('back' + n + '1')]), leaf: ['L', 'R'].map(n => [0, 1, 2].map(i => id('leaf' + n + i))), plume: [id('plume0'), id('plume1')], mid: id('mid0'), ridge: id('ridge0'), pole: [0, 1, 2, 3].map(() => [0, 0, 1]) }; }
