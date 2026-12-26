// Every model in the game is built here, in code.
// Vertex: pos 3f, normal 3f, colour 4ub (a = glow), ext 4ub (flex | bone, translucency, roughness, metal).
import { rng, norm, cross, add, sub, mul, mad, dot, mix, mix3, TAU, hex, clamp, ss, rotAxis, anyPerp, hash } from './math.js';

const BARK = 1 / 255, LEAF = 2 / 255, PUFF = 3 / 255; // glow values that mark what a surface is; its texture coordinates then travel in roughness and metal
export class MB {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.i = []; this.mat = { c: [1, 1, 1], glow: 0, flex: 0, tr: 0, ro: 0.8, me: 0 }; }
  m(o) { this.mat = { ...this.mat, ...o }; return this; }
  v(p, n, c, flex) {
    const m = this.mat, k = c || m.c; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]);
    this.c.push(k[0], k[1], k[2], m.glow); this.e.push(flex ?? m.flex, m.tr, m.ro, m.me); return this.p.length / 3 - 1;
  }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // Sweep a circle along points. fn(t,a) may scale the radius.
  tube(pts, rad, seg, o = {}) {
    let ref = anyPerp(norm(sub(pts[1], pts[0]))), run = o.bark || 0; const start = this.p.length / 3, n = pts.length, M = this.mat; if (o.bark !== undefined) this.mat = { ...M, glow: BARK };
    for (let k = 0; k < n; k++) {
      const t = norm(sub(pts[Math.min(k + 1, n - 1)], pts[Math.max(k - 1, 0)])); ref = norm(mad(ref, t, -dot(ref, t))); const b = cross(t, ref), r = rad[k]; if (k && o.bark !== undefined) { run += Math.hypot(...sub(pts[k], pts[k - 1])); this.mat.me = Math.min(1, run / 1.28); }
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * TAU, rr = r * (o.fn ? o.fn(k / (n - 1), a) : 1), d = add(mul(ref, Math.cos(a)), mul(b, Math.sin(a)));
        if (o.bark !== undefined) this.mat.ro = s / seg;
        this.v(mad(pts[k], d, rr), d, o.col ? o.col(k / (n - 1), a) : null, o.flex ? o.flex(k / (n - 1)) : undefined);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < seg; s++) { const a = start + k * (seg + 1) + s; this.q(a, a + 1, a + seg + 2, a + seg + 1); }
    if (o.cap) { const t = norm(sub(pts[n - 1], pts[n - 2])), c = this.v(mad(pts[n - 1], t, rad[n - 1] * 0.5), t); for (let s = 0; s < seg; s++) this.t(start + (n - 1) * (seg + 1) + s, start + (n - 1) * (seg + 1) + s + 1, c); }
    this.mat = M;
  }
  // Lat-long ellipsoid, optionally displaced along its normal.
  ball(c, r, seg = 12, o = {}) {
    const R = Array.isArray(r) ? r : [r, r, r], H = Math.max(4, seg >> 1), st = this.p.length / 3, y0 = o.y0 ?? 0, y1 = o.y1 ?? 1;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= seg; i++) {
      const th = mix(y0, y1, j / H) * Math.PI, ph = i / seg * TAU, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], k = o.fn ? o.fn(d) : 1;
      this.v([c[0] + d[0] * R[0] * k, c[1] + d[1] * R[1] * k, c[2] + d[2] * R[2] * k], norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]), o.col ? o.col(d) : null);
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < seg; i++) { const a = st + j * (seg + 1) + i; this.q(a, a + 1, a + seg + 2, a + seg + 1); }
  }
  leaf(p, dir, side, L, W, n0, c) {
    const nn = norm(cross(side, dir)), nm = norm(mad(nn, n0, dot(nn, n0) < 0 ? -0.1 : 1.6)), n = dot(nm, n0) < 0 ? mul(nm, -1) : nm;
    const a = this.v(p, n, mul(c, 0.72)), m = mad(p, dir, L * 0.5), b = this.v(mad(m, side, W), n, c), d = this.v(mad(m, side, -W), n, c), e = this.v(mad(mad(p, dir, L), nn, -L * 0.16), n, mul(c, 1.1));
    this.t(a, b, d); this.t(b, e, d);
  }
  // A twig of the leaf atlas, bent along its length and folded across it. uv: [u0, v0, u1, v1].
  card(p, dir, side, L, W, n, c, uv = [0, 0, 1, 1], o = {}) {
    const M = this.mat, up = norm(cross(side, dir)), row = [], fl = (this.cards = (this.cards || 0) + 1) & 1, sg = dot(up, n) < 0 ? -1 : 1, K = o.k || 1, sag = o.sag ?? 0.14, U = o.flat ? [0, 1] : [0, 0.5, 1], m = U.length; this.mat = { ...M, glow: LEAF };
    for (let k = 0; k <= K; k++) for (const u of U) { const v = k / K; this.mat.ro = mix(uv[0], uv[2], fl ? u : 1 - u); this.mat.me = mix(uv[1], uv[3], v); const q = mad(mad(mad(p, dir, L * v), side, (u - 0.5) * 2 * W), up, sg * (u === 0.5 ? L * (o.fold ?? 0.14) : 0) - sg * L * sag * v * v); row.push(this.v(q, norm(mad(n, side, (u - 0.5) * 0.7)), mul(c, 0.84 + 0.22 * v), M.flex * (0.75 + 0.45 * v))); }
    for (let k = 0; k < K; k++) for (let h = 0; h < m - 1; h++) { const a = k * m + h; this.q(row[a], row[a + 1], row[a + m + 1], row[a + m]); } this.mat = M;
  }
  // A clump of leaves that always faces the viewer: for trees too far away to show twigs. r in model units, up to 0.5.
  puff(p, r, n, c) { const M = this.mat, row = []; this.mat = { ...M, glow: PUFF }; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.mat.ro = u; this.mat.me = v; row.push(this.v(p, n, c, r * 2)); } this.q(...row); this.mat = M; }
  // Recompute smooth normals over a vertex range.
  smooth(from = 0, i0 = 0) {
    const n = this.n, p = this.p, map = new Map(), key = i => (p[i * 3] * 500 | 0) + ',' + (p[i * 3 + 1] * 500 | 0) + ',' + (p[i * 3 + 2] * 500 | 0);
    for (let k = i0; k < this.i.length; k += 3) {
      const [a, b, c] = [this.i[k], this.i[k + 1], this.i[k + 2]], A = p.slice(a * 3, a * 3 + 3), f = cross(sub(p.slice(b * 3, b * 3 + 3), A), sub(p.slice(c * 3, c * 3 + 3), A));
      for (const q of [a, b, c]) { const s = key(q), m = map.get(s) || [0, 0, 0]; m[0] += f[0]; m[1] += f[1]; m[2] += f[2]; map.set(s, m); }
    }
    for (let k = from; k < p.length / 3; k++) { const m = map.get(key(k)); if (m) { let q = norm(m); if (dot(q, [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]]) < -0.2) q = mul(q, -1); n[k * 3] = q[0]; n[k * 3 + 1] = q[1]; n[k * 3 + 2] = q[2]; } }
  }
  build() {
    const n = this.p.length / 3, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), u = new Uint8Array(buf), q = v => clamp(v, 0, 1) * 255 + 0.5 | 0;
    for (let k = 0; k < n; k++) {
      f.set(this.p.slice(k * 3, k * 3 + 3), k * 8); f.set(this.n.slice(k * 3, k * 3 + 3), k * 8 + 3);
      for (let j = 0; j < 4; j++) { u[k * 32 + 24 + j] = q(j < 3 ? Math.sqrt(Math.max(0, this.c[k * 4 + j])) : this.c[k * 4 + j]); u[k * 32 + 28 + j] = q(this.e[k * 4 + j]); }
    }
    return { vtx: buf, idx: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), n: this.i.length };
  }
}
// Smooth curve through a few points; radii follow along.
const curve = (pts, rad, n) => { const P = [], R = [], m = pts.length - 1, g = j => pts[clamp(j, 0, m)]; for (let i = 0; i <= n; i++) { const f = i / n * m, k = Math.min(m - 1, Math.floor(f)), t = f - k; P.push([0, 1, 2].map(a => { const p0 = g(k - 1)[a], p1 = g(k)[a], p2 = g(k + 1)[a], p3 = g(k + 2)[a]; return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); })); R.push(mix(rad[k], rad[k + 1], t)); } return [P, R]; };
const vnoise = seed => { // cheap smooth noise for displacing models
  const r = rng(seed), W = Array.from({ length: 7 }, () => [mul(r.dir(), r.range(1.2, 5)), r() * 6.28, r.range(0.4, 1)]);
  return p => W.reduce((s, [k, o, a]) => s + a * Math.sin(dot(p, k) + o), 0) / 4;
};

/* ---------- flora: unit height, base at the origin ---------- */
// Branching skeleton. Every level of detail reuses it, so a tree keeps its shape as you walk up to it.
function grow(r, o) {
  const limbs = [], tips = [], go = (p, d, L, R, k) => {
    const n = k > 1 ? 5 : 3, P = [p], W = [R]; let q = p, v = d;
    for (let i = 1; i <= n; i++) { v = norm(add(add(v, mul(r.dir(), o.wob)), [0, o.lift[k] || 0, 0])); q = mad(q, v, L / n); P.push(q); W.push(R * mix(1, k ? o.thin : 0.22, i / n)); }
    limbs.push({ P, W, k }); if (!k) { tips.push({ p: q, d: v }); return; }
    const c = r.int(o.fork[0], o.fork[1]), ph = r() * TAU, e = anyPerp(v), f = cross(v, e);
    for (let i = 0; i < c; i++) { const a = ph + (i + r() * 0.5) / c * TAU, s = o.spread[k] * r.range(0.75, 1.25), j = i && r() < 0.6 ? n - 1 : n; go(P[j], norm(add(mul(v, Math.cos(s)), mul(add(mul(e, Math.cos(a)), mul(f, Math.sin(a))), Math.sin(s)))), L * r.range(o.len[0], o.len[1]), W[j] * (i ? 0.72 : 0.9), k - 1); }
  };
  go([0, -0.05, 0], norm(o.dir || [r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)]), o.L, o.R, o.k);
  const s = 1 / (Math.max(...tips.map(t => t.p[1])) + o.room); for (const l of limbs) { l.P = l.P.map(p => mul(p, s)); l.W = l.W.map(w => w * s); } for (const t of tips) t.p = mul(t.p, s);
  return { limbs, tips, k: o.k, flare: o.flare ?? 1, ph: r() * TAU, rt: r.int(4, 6) };
}
// Bark tubes along a skeleton: buttressed foot, moss on one side, shade where limbs meet the crown.
function wood(b, q, T, P, bark, moss) {
  b.m({ flex: 0, tr: 0, glow: 0 });
  T.limbs.forEach(({ P: p, W, k }, i) => {
    const root = k === T.k; if (q.l === 1 && k < 1 || q.l === 2 && k < T.k - 1) return; const n = p.length - 1; if (q.l) { const ix = q.l === 2 && !root ? [0, n] : [0, n >> 1, n]; p = ix.map(j => p[j]); W = ix.map(j => W[j]); }
    const mo = (t, a) => moss ? moss[3] * clamp((root ? 1.05 - t * 1.1 : 0.35 - 0.2 * (T.k - k)) * (0.75 + 0.75 * Math.sin(a + T.ph)) - 0.2, 0, 0.85) : 0; b.mat.flex = root ? 0 : 0.03 * (T.k - k);
    if (root && !q.l) { const [c, w] = curve(p, W, 13); p = c; W = w; }
    b.tube(p, W, q.l === 2 ? 3 : Math.max(3, [root ? 14 : 9, root ? 6 : 4][q.l] - (T.k - k) * (q.l ? 1 : 2)), { bark: i * 0.131 % 0.4, fn: root ? (t, a) => 1 + T.flare * Math.pow(1 - t, 7) * (0.8 + 0.7 * Math.sin(a * T.rt + T.ph)) + 0.07 * Math.sin(a * 3 + t * 7 + T.ph) : null, col: (t, a) => { const c = mul(bark, root ? 0.55 + 0.45 * ss(0, 0.25, t) : 0.95 - 0.12 * (T.k - k)), m = mo(t, a); return m > 0 ? mix3(c, moss, m) : c; } });
  });
}
// Foliage at the branch tips. Each tip carries its own clump, lit and shaded as a small volume, with gaps between clumps.
// o: c0, c1 colours, R clump radius, sq flatness, n twigs per tip, L twig length, far how many clumps the last level keeps, droop
function crown(b, r, q, tips, o) {
  const m = mul(tips.reduce((s, t) => add(s, t.p), [0, 0, 0]), 1 / tips.length), c = [m[0], m[1] - (o.low ?? 0.1), m[2]], ext = Math.max(...tips.map(t => Math.hypot(...sub(t.p, c)))), ht = tips.map(t => t.p[1]), lo = Math.min(...ht), hi = Math.max(...ht) + 1e-3, sq = o.sq ?? 0.8; b.m({ tr: 0.6 });
  tips.forEach((t, i) => {
    const h1 = r(), h2 = r(), R = o.R * mix(0.72, 1.25, h1), k = mad(t.p, t.d, R * 0.25), v = sub(k, c), dp = Math.hypot(...v) / ext, out = norm([v[0], v[1] * (o.up ?? 1.2), v[2]]), top = (t.p[1] - lo) / (hi - lo), col = mul(mix3(o.c0, o.c1, clamp(h2 * h2 * 0.75 + top * (o.sun ?? 0.25), 0, 1)), mix(0.78, 1.18, h1) * mix(0.62, 1.08, clamp(dp * 0.6 + top * 0.5, 0, 1)));
    if (!q.l) for (let j = 0; j < o.n; j++) {
      const d = r.dir(); if (d[1] < -0.35) d[1] *= -0.5; const f = Math.pow(r(), 0.42), n0 = norm(add(add(mul(d, 0.75), mul(out, 0.55)), [0, 0.3, 0])), sd = norm(cross(r.dir(), n0)), dir = norm(add(add(mul(d, 0.8), mul(cross(n0, sd), 0.7)), [0, -(o.droop ?? 0.15), 0])), L = o.L * r.range(0.7, 1.25), p = mad([k[0] + d[0] * R * f, k[1] + d[1] * R * f * sq, k[2] + d[2] * R * f], dir, -L * 0.5);
      b.mat.flex = 0.2 + 0.3 * f; b.card(p, dir, norm(cross(dir, cross(sd, dir))), L, L * 0.5, n0, mul(col, (0.42 + 0.58 * clamp(0.55 + 0.55 * d[1] + 0.25 * (f - 0.5), 0, 1)) * r.range(0.86, 1.14)));
    } else if (q.l === 1) for (let j = 0; j < 2; j++) { const d = j ? norm([out[0] * 0.6 + r.range(-0.8, 0.8), -0.25, out[2] * 0.6 + r.range(-0.8, 0.8)]) : [out[0] * 0.25, 0.45, out[2] * 0.25]; b.puff([k[0] + d[0] * R * 0.7, k[1] + d[1] * R * 0.7 * sq, k[2] + d[2] * R * 0.7], R * (j ? 0.95 : 1.12) * (o.fat ?? 1), norm(add(out, [0, j ? 0.05 : 0.7, 0])), mul(col, j ? 0.72 : 1.05)); }
    else if (i * o.far % tips.length < o.far) b.puff(add(k, [0, R * 0.15, 0]), Math.min(0.5, R * Math.sqrt(tips.length / o.far) * 1.02 * (o.fat ?? 1)), norm(add(out, [0, 0.45, 0])), col);
  });
}
// A long arching frond from the fern sprite: palms, ferns, hanging plumes.
function frond(b, p, dir, L, W, o) {
  const sd = norm(cross(dir, [0, 1, 0])), K = o.k, M = b.mat, pt = t => add(p, add(mul(dir, L * t * (1 - 0.18 * t)), [0, L * (o.rise * t - o.fall * t * t), 0])); b.mat = { ...M, glow: LEAF }; let l = null;
  for (let k = 0; k <= K; k++) { const t = k / K, a = pt(t), d = norm(sub(pt(t + 0.03), pt(t - 0.03))), n = norm(cross(sd, d)), nn = n[1] < 0 ? mul(n, -1) : n, row = []; for (const s of [-1, 0, 1]) { b.mat.ro = 0.25 + s * 0.24; b.mat.me = 0.005 + 0.485 * t; row.push(b.v(mad(mad(a, sd, s * W), nn, s ? -W * o.vee : 0), norm(mad(nn, sd, s * 0.55)), mul(o.c, (s ? 1 : 0.8) * mix(0.55, 1.12, t)), (o.flex ?? 0.5) * t)); } if (l) for (let s = 0; s < 2; s++) b.q(l[s], l[s + 1], row[s + 1], row[s]); l = row; }
  b.mat = M;
}
const mossOf = P => P.dry || !P.g ? null : [...mul(mix3(P.g[0], P.g[1], 0.35), 0.62), 1];
const TREES = {
  // Broad, knotted shade tree with a deep crown.
  bloom(b, r, P, q) {
    const T = grow(r, { L: 0.3, R: 0.026, k: 3, fork: [3, 4], spread: [0, 0.55, 0.62, 0.7], len: [0.62, 0.86], lift: [0.05, 0.12, 0.1, 0], wob: 0.17, thin: 0.74, room: 0.07 });
    wood(b, q, T, P, P.bark, mossOf(P)); crown(b, r, q, T.tips, { c0: P.leaf[0], c1: mix3(P.leaf[0], P.g[1], 0.6), R: 0.1, sq: 0.8, n: 20, L: 0.095, far: 11, low: 0.12 });
  },
  // Clean stem, long rising arms, foliage in flat floating shelves.
  umbrella(b, r, P, q) {
    const i = r.int(1, 2), T = grow(r, { L: 0.42, R: 0.022, k: 3, fork: [3, 4], spread: [0, 0.75, 0.62, 0.62], len: [0.5, 0.74], lift: [0.0, 0.05, 0.16, 0.02], wob: 0.15, thin: 0.7, room: 0.05, flare: 0.8 });
    wood(b, q, T, P, P.bark, mossOf(P)); crown(b, r, q, T.tips, { c0: mul(P.leaf[i], 0.92), c1: P.leaf[i].map((v, k) => mix(v, P.g[2][k], 0.45)), R: 0.11, sq: 0.36, n: 19, L: 0.092, far: 12, up: 2.6, low: 0.25, sun: 0.4, droop: 0.05, fat: 0.95 });
  },
  // Tall conifer: whorls of drooping sprays, ragged gaps, a few bare lower limbs.
  spire(b, r, P, q) {
    const w = r.range(0.15, 0.21), N = [92, 34, 16][q.l], gap = Array.from({ length: 9 }, () => r()), cold = P.leaf[0], c0 = mul(cold, 0.72), c1 = mix3(cold, P.leaf[1], P.icy ? 0.35 : 0.06), lean = r.range(-0.02, 0.02);
    b.m({ flex: 0, tr: 0 }).tube([[0, -0.05, 0], [lean, 0.35, 0], [lean * 0.5, 0.7, 0], [0, 0.985, 0]].slice(0, q.l > 1 ? 4 : 4), [0.021, 0.015, 0.008, 0.0015], [9, 5, 3][q.l], { bark: 0, col: t => mul(P.bark, 0.6 + 0.4 * t), fn: (t, a) => 1 + 0.7 * Math.pow(1 - t, 12) * (1 + 0.5 * Math.sin(a * 5)) });
    if (!q.l) for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), y = 0.06 + i * 0.016, l = r.range(0.04, 0.09); b.tube([[lean * y * 3, y, 0], [Math.cos(a) * l, y - 0.012, Math.sin(a) * l]], [0.004, 0.0012], 3, { bark: 0, col: () => mul(P.bark, 0.7) }); }
    b.m({ tr: 0.42 });
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, h1 = r(), h2 = r(), h3 = r(), t = Math.pow(u, 0.86), y = 0.13 + 0.85 * t, R = (w * Math.pow(1 - t, 0.82) + 0.012) * (0.72 + 0.42 * h1) * (gap[Math.floor(t * 8.99)] < 0.22 ? 0.62 : 1), a = i * 2.39996 + h2 * 0.5, o = [Math.cos(a), 0, Math.sin(a)], sd = [-o[2], 0, o[0]], dr = -0.42 + 0.75 * t + (h3 - 0.5) * 0.24, d = norm([o[0], dr, o[2]]), S = [1, 1.5, 2.1][q.l], n = norm([o[0], 0.85, o[2]]), snow = P.icy ? ss(0.35, 0.9, h3 + t * 0.2) : 0, c = mix3(mul(mix3(c0, c1, h2 * 0.6 + t * 0.3), 0.55 + 0.5 * h1), P.icy ? [0.75, 0.84, 0.95] : c1, snow * 0.7), at = [lean * (1 - t), y, 0];
      b.mat.flex = 0.1 + 0.2 * (1 - t); const L = R * 1.18, W = Math.min(L * 0.5, 0.075 * S); b.card(mad(at, d, -L * 0.04), d, sd, L, Math.max(W, L * 0.3 * S), n, c, undefined, { sag: 0.16, fold: 0.1, flat: q.l > 1 });
      if (!q.l && t < 0.9) for (const s of [-1, 1]) { const p = mad(at, d, L * r.range(0.3, 0.5)), e = norm(add(add(mul(d, 0.75), mul(sd, s * 0.75)), [0, -0.1, 0])); b.card(p, e, norm(cross(e, cross([0, 1, 0], e))), L * 0.62, L * 0.26, n, mul(c, 0.8 + 0.3 * r()), undefined, { sag: 0.2, fold: 0.1, flat: 1 }); }
    }
  },
  // Slender leaning palm.
  frond(b, r, P, q) {
    const bend = r.range(0.12, 0.34), n = [17, 13, 9][q.l], top = [bend, 0.84, 0], c = P.leaf[0]; b.m({ flex: 0, tr: 0 }).tube(...curve([[0, -0.05, 0], [bend * 0.12, 0.25, 0], [bend * 0.45, 0.56, 0.01], top], [0.021, 0.015, 0.0125, 0.012], [12, 5, 2][q.l]), [10, 5, 3][q.l], { bark: 0, col: t => mul(P.bark, 0.6 + 0.5 * t), fn: (t, a) => 1 + 0.9 * Math.pow(1 - t, 14) + 0.05 * Math.sin(t * 150) });
    b.m({ tr: 0.55, ro: 0.5 }); if (!q.l) for (let i = 0; i < 5; i++) { const a = i * 1.3; b.m({ c: mul(P.leaf[2], 0.55), glow: 0 }).ball([top[0] + Math.cos(a) * 0.022, 0.815, Math.sin(a) * 0.022], 0.014, 7); }
    for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, u = i / n, L = r.range(0.34, 0.44) * (0.85 + 0.3 * u), dir = [Math.cos(a), 0, Math.sin(a)]; frond(b, top, dir, L, L * 0.23, { k: [9, 5, 3][q.l], rise: mix(1.05, 0.05, u), fall: mix(1.15, 0.95, u), vee: 0.45, flex: 0.45, c: mul(mix3(c, P.leaf[1], u * 0.25 + 0.15 * r()), mix(1.1, 0.62, u) * r.range(0.85, 1.15)) }); }
  },
  cap(b, r, P, q) {
    const h = r.range(0.7, 0.9), lean = r.range(-0.1, 0.1), w = r.range(0.24, 0.38), col = P.leaf[r.int(0, 2)], g = P.glow || P.leaf[1], sg = q.seg(20), sp = vnoise(r() * 1e6);
    b.m({ c: mix3(P.bark, P.sand, 0.4), tr: 0.2, ro: 0.6 }).tube([[0, -0.05, 0], [lean * 0.4, h * 0.4, 0], [lean, h, 0]], [0.05, 0.03, 0.034], q.seg(9));
    b.m({ tr: 0.5, ro: 0.4, flex: 0.03 }).ball([lean, h - 0.02, 0], [w, 0.24, w], sg, { y1: 0.52, col: d => { const s = sp(mul(d, 9)); return s > 0.36 ? mix3(col, [1, 1, 1], 0.6) : mul(col, 0.6 + 0.5 * d[1]); } });
    const st = b.p.length / 3; b.m({ c: g, glow: 0.35, tr: 0.6 });
    for (let j = 0; j < 2; j++) for (let i = 0; i <= sg * 2; i++) { const a = i / sg / 2 * TAU, R = j ? w * 0.985 : 0.03, y = j ? h - 0.03 : h - 0.045; b.v([lean + Math.cos(a) * R, y, Math.sin(a) * R], [0, -1, 0], mul(g, i % 2 ? 1 : 0.35)); }
    for (let i = 0; i < sg * 2; i++) b.q(st + i, st + i + 1, st + sg * 2 + 2 + i, st + sg * 2 + 1 + i);
    b.mat.glow = 0; if (q.l < 1) for (let i = 0; i < 14; i++) { const a = r() * TAU, R = w * r.range(0.4, 0.95); b.m({ c: g, glow: 0.8 }).ball([lean + Math.cos(a) * R, h - r.range(0.08, 0.2), Math.sin(a) * R], 0.006, 5); } b.mat.glow = 0;
  },
  coil(b, r, P, q) {
    const g = P.glow || P.leaf[2], n = q.l > 1 ? 12 : 30, pts = [], rad = [], tw = r.range(1.6, 2.6), w = r.range(0.1, 0.17);
    for (let i = 0; i <= n; i++) { const t = i / n, R = w * (t < 0.65 ? 0.25 + t : 0.9 * (1 - (t - 0.65) / 0.42)), a = t * TAU * tw; pts.push([Math.cos(a) * R, t < 0.7 ? t * 1.2 - 0.05 : 0.79 + Math.sin((t - 0.7) * 5) * 0.16, Math.sin(a) * R]); rad.push(0.034 * (1 - t * 0.8)); }
    b.m({ c: P.leaf[0], tr: 0.3, ro: 0.45, flex: 0.04 }).tube(pts, rad, q.seg(8), { cap: 1, col: t => mix3(P.bark, P.leaf[0], ss(0, 0.6, t)) });
    for (let i = 4; i < n; i += q.l ? 4 : 2) { const s = 0.012 + 0.022 * (i / n); b.m({ c: P.bark, glow: 0 }).tube([pts[i], mad(pts[i], [0, -1, 0], 0.05)], [0.003, 0.002], 3); b.m({ c: g, glow: 0.75 }).ball(mad(pts[i], [0, -1, 0], 0.05 + s), s, q.seg(8)); } b.mat.glow = 0;
  },
  coral(b, r, P, q) {
    const c1 = P.leaf[0], c2 = P.leaf[2], gl = P.sea && P.sky[0] > 3 ? 0.4 : 0;
    const go = (p, d, L, R, k) => { const e = mad(p, d, L); b.m({ glow: k < 2 ? gl : 0, tr: 0.2, ro: 0.6, flex: k < 2 ? 0.1 : 0.02 }).tube([p, mad(mad(p, d, L * 0.5), r.dir(), L * 0.08), e], [R, R * 0.8, R * 0.62], q.seg(k > 2 ? 7 : 4), { cap: 1, col: t => mix3(c1, c2, 1 - (k - t) / 5) }); if (k > (q.l > 1 ? 2 : 0)) for (let i = 0, n = r.int(2, 3); i < n; i++) go(e, norm(add(add(d, mul(r.dir(), 0.75)), [0, 0.3, 0])), L * r.range(0.62, 0.85), R * 0.62, k - 1); };
    go([0, -0.05, 0], norm([r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)]), 0.27, 0.042, 4);
  },
  column(b, r, P, q) {
    const c = P.leaf[0], rib = r.int(7, 10), arm = (p, h, R) => b.m({ tr: 0.1, ro: 0.7, flex: 0.01 }).tube(p, p.map((_, i) => R * (i === p.length - 1 ? 0.45 : 1)), q.seg(rib * 3), { cap: 1, fn: (t, a) => 1 + 0.16 * Math.abs(Math.sin(a * rib / 2)), col: (t, a) => mul(c, 0.6 + 0.6 * Math.abs(Math.sin(a * rib / 2))) });
    arm([[0, -0.05, 0], [0, 0.3, 0], [0.01, 0.65, 0], [0.01, 0.9, 0], [0.01, 0.98, 0]], 1, 0.07);
    for (let i = 0, n = r.int(1, 4); i < n; i++) { const a = r() * TAU, y = r.range(0.3, 0.6), d = r.range(0.14, 0.2), h = r.range(0.12, 0.3), x = Math.cos(a), z = Math.sin(a); arm([[x * 0.04, y, z * 0.04], [x * d * 0.8, y + 0.02, z * d * 0.8], [x * d, y + 0.09, z * d], [x * d, y + h, z * d], [x * d, y + h + 0.05, z * d]], 1, 0.042); b.m({ c: P.leaf[2], tr: 0.5 }).ball([x * d, y + h + 0.075, z * d], 0.024, q.seg(8)); }
    b.m({ c: P.leaf[2], tr: 0.5 }).ball([0.01, 1.01, 0], 0.035, q.seg(8));
  },
  bubble(b, r, P, q) {
    const n = r.int(4, 7), g = P.glow || P.leaf[2];
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), h = r.range(0.45, 0.95), d = r.range(0.04, 0.26), e = [Math.cos(a) * d, h, Math.sin(a) * d], R = r.range(0.05, 0.12); b.m({ c: P.bark, tr: 0.2, glow: 0, flex: 0.12 }).tube([[0, -0.05, 0], [e[0] * 0.3, h * 0.5, e[2] * 0.3], e], [0.014, 0.008, 0.005], q.seg(5)); b.m({ tr: 0.9, ro: 0.15, glow: P.glow ? 0.25 : 0 }).ball(e, [R, R * 1.15, R], q.seg(16), { col: k => mix3(P.leaf[1], g, k[1] * 0.5 + 0.5) }); } b.mat.glow = 0;
  },
  shard(b, r, P, q) { crystal(b, r, P.leaf[1], 7, 0.12, 0.05); }
};
const PLANTS = {
  fern(b, r, P, q) { const n = r.int(7, 11); b.m({ tr: 0.55, ro: 0.6 }); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.5, L = r.range(0.6, 1), d = [Math.cos(a), 0, Math.sin(a)], sd = [-d[2], 0, d[0]], K = q.l ? 5 : 10, pt = t => [d[0] * L * t * 0.8, L * (1.25 * t - 0.95 * t * t), d[2] * L * t * 0.8]; for (let k = 1; k <= K; k++) for (const s of [-1, 1]) { const t = k / K, dd = norm(sub(pt(t + 0.05), pt(t - 0.05))); b.mat.flex = 0.6 * t; b.leaf(pt(t), norm(add(mul(sd, s), mul(dd, 0.5))), dd, 0.26 * Math.sin(Math.min(1, t * 1.1) * 2.7) + 0.03, L / K * 0.4, norm([d[0] * 0.4, 1, d[2] * 0.4]), mul(P.leaf[0], 0.6 + 0.6 * t)); } } },
  flower(b, r, P, q) { const c = P.leaf[r.int(1, 2)], np = r.int(5, 8); for (let i = 0; i < (q.l ? 3 : 7); i++) { const x = r.range(-0.4, 0.4), z = r.range(-0.4, 0.4), h = r.range(0.45, 1), t = [x * 1.25, h, z * 1.25]; b.m({ c: mul(P.g[0], 0.8), tr: 0.4, glow: 0, flex: 0.3 }).tube([[x, -0.05, z], [x * 1.1, h * 0.6, z * 1.1], t], [0.018, 0.013, 0.01], 4); b.leaf([x, h * 0.2, z], norm([x + 0.1, 0.7, z]), norm([z, 0, -x - 0.1]), 0.3, 0.05, [0, 1, 0], P.g[0]); b.m({ tr: 0.7, flex: 0.5 }); for (let k = 0; k < np; k++) { const a = k / np * TAU, d = norm([Math.cos(a), 0.45, Math.sin(a)]); b.leaf(t, d, [-Math.sin(a), 0, Math.cos(a)], 0.17, 0.055, [0, 1, 0], c); } b.m({ c: P.leaf[2], glow: P.glow ? 0.5 : 0 }).ball(add(t, [0, 0.02, 0]), 0.03, 6); } b.mat.glow = 0; },
  tuft(b, r, P, q) { b.m({ tr: 0.55, ro: 0.7 }); for (let i = 0, n = q.l ? 14 : 40; i < n; i++) { const a = r() * TAU, d = r() * 0.2, h = r.range(0.5, 1), o = [Math.cos(a), 0, Math.sin(a)], sd = [-o[2] * 0.012, 0, o[0] * 0.012], n0 = norm([o[0], 1, o[2]]), p = t => [o[0] * (d + t * t * h * 0.5), h * t, o[2] * (d + t * t * h * 0.5)], c = mix3(P.g[1], P.g[2], r()); let l = null; for (let k = 0; k <= 3; k++) { const t = k / 3, w = 1 - t * 0.9, m = p(t), A = b.v(mad(m, sd, w), n0, mul(c, 0.5 + 0.6 * t), t * 0.7), B = b.v(mad(m, sd, -w), n0, mul(c, 0.5 + 0.6 * t), t * 0.7); if (l) b.q(l[0], A, B, l[1]); l = [A, B]; } } },
  pad(b, r, P, q) { const n = r.int(5, 8); b.m({ tr: 0.65, ro: 0.4 }); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.5, L = r.range(0.7, 1.1), W = L * r.range(0.24, 0.34), d = [Math.cos(a), 0, Math.sin(a)], sd = [-d[2], 0, d[0]], K = 7, c = mix3(P.leaf[0], P.leaf[1], r() * 0.4); let l = null; for (let k = 0; k <= K; k++) { const t = k / K, p = [d[0] * L * t * 0.85, L * (1.1 * t - 0.85 * t * t), d[2] * L * t * 0.85], w = W * Math.sin(Math.pow(t, 0.7) * 3.1) + 0.012, n0 = norm([d[0] * -0.2 + d[0] * t, 1, d[2] * t]), row = [-1, 0, 1].map(s => b.v(add(mad(p, sd, s * w), [0, s ? 0.05 * w / W : 0, 0]), norm(mad(n0, sd, -s * 0.4)), mul(c, (s ? 1 : 1.35) * (0.55 + 0.5 * t)), t * 0.5)); if (l) for (let s = 0; s < 2; s++) b.q(l[s], l[s + 1], row[s + 1], row[s]); l = row; } } },
  bulb(b, r, P, q) { const g = P.glow || P.leaf[2]; for (let i = 0, n = r.int(4, 7); i < n; i++) { const a = r() * TAU, d = r.range(0, 0.32), h = r.range(0.3, 1), e = [Math.cos(a) * d * 1.4, h, Math.sin(a) * d * 1.4], R = r.range(0.05, 0.11); b.m({ c: mul(P.leaf[0], 0.6), tr: 0.4, glow: 0, flex: 0.2 }).tube([[Math.cos(a) * d, -0.05, Math.sin(a) * d], [e[0] * 0.8, h * 0.6, e[2] * 0.8], e], [0.02, 0.014, 0.012], q.seg(5)); b.m({ tr: 0.9, ro: 0.3, glow: 0.65 }).ball(add(e, [0, R * 0.8, 0]), [R, R * 1.3, R], q.seg(9), { col: k => mix3(g, [1, 1, 1], ss(0.2, 1, k[1]) * 0.4) }); } b.mat.glow = 0; }
};
function crystal(b, r, col, n, w, glow) {
  for (let i = 0; i < n; i++) {
    const d = norm([r.range(-0.6, 0.6) * (i ? 1 : 0.2), 1, r.range(-0.6, 0.6) * (i ? 1 : 0.2)]), L = i ? r.range(0.35, 0.8) : 1, R = w * r.range(0.5, 1) * (i ? 0.8 : 1.1), e = anyPerp(d), f = cross(d, e), o = [d[0] * 0.05, -0.06, d[2] * 0.05];
    b.m({ glow, tr: 0.7, ro: 0.12, flex: 0 });
    for (let k = 0; k < 6; k++) { const A = k / 6 * TAU, B = (k + 1) / 6 * TAU, a = add(mul(e, Math.cos(A)), mul(f, Math.sin(A))), c = add(mul(e, Math.cos(B)), mul(f, Math.sin(B))), m = norm(add(a, c)), P0 = mad(o, a, R * 0.8), P1 = mad(o, c, R * 0.8), Q0 = mad(mad(o, d, L * 0.78), a, R), Q1 = mad(mad(o, d, L * 0.78), c, R), T = mad(o, d, L), dk = mul(col, 0.35), n2 = norm(add(m, mul(d, 0.7))); b.q(b.v(P0, m, dk), b.v(P1, m, dk), b.v(Q1, m, col), b.v(Q0, m, col)); b.t(b.v(Q0, n2, col), b.v(Q1, n2, col), b.v(T, n2, mix3(col, [1, 1, 1], 0.5))); }
  }
  b.mat.glow = 0;
}
function rock(b, seed, c1, c2, seg, flatT) {
  const n1 = vnoise(seed), n2 = vnoise(seed + 9), r = rng(seed), pl = Array.from({ length: 9 }, () => [r.dir(), r.range(0.55, 0.92)]);
  b.m({ ro: 0.95, tr: 0, flex: 0, glow: 0 }).ball([0, 0.35, 0], [r.range(0.42, 0.6), r.range(0.36, 0.56), r.range(0.42, 0.6)], seg, { fn: d => { let k = 1; for (const [n, o] of pl) { const q = dot(d, n); if (q > 0.01) k = Math.min(k, o / q); } if (flatT && d[1] > 0) k *= 1 - 0.5 * d[1]; return k * (1 + 0.1 * n1(mul(d, 2.5)) + 0.05 * n2(mul(d, 7))); }, col: d => mix3(c1, c2, clamp(0.5 + 0.35 * d[1] + 0.4 * n1(mul(d, 4)), 0, 1)) }); b.smooth();
}

const Q = l => ({ l, s: [1, 1.95, 3.7][l], leaf: n => Math.round(n * [1, 0.27, 0.075][l]), seg: n => Math.max(3, Math.round(n * [1, 0.6, 0.42][l])) });
// Returns, per slot, up to three levels of detail.
export function floraMeshes(w) {
  const out = [], P = { ...w.pal, icy: w.kind === 'glacial', dry: w.dry || w.kind === 'ember' || w.kind === 'glacial' }; if (w.gas) return out;
  for (const f of w.flora) out[f.slot] = [0, 1, 2].map(l => { const b = new MB(), r = rng(f.seed); (f.type === 'tree' ? TREES : PLANTS)[f.kind](b, r, P, Q(l)); return b.build(); });
  const rk = (s, big) => [28, 14, 8].map(g => { const b = new MB(); rock(b, hash(w.seed, s), P.rock[0], P.rock[1], g, false); return b.build(); });
  out[6] = rk(1); out[7] = rk(2); const g = P.glow || (w.kind === 'ember' ? hex('#ff9a40') : hex('#7fe0ff'));
  out[8] = [0, 1, 2].map(() => { const b = new MB(); crystal(b, rng(hash(w.seed, 4)), g, 9, 0.14, 0.42); return b.build(); });
  return out;
}

/* ---------- ship: a needle hull hung inside a glowing halo drive. -z is forward, metres ---------- */
export function shipMesh() {
  const b = new MB(), W = hex('#e9e4d8'), D = hex('#2b2f38'), T = hex('#1f6f78'), G = hex('#c98a3a'), sg = 28;
  const loft = (S, col, m = {}) => { // S: [z, halfWidth, halfHeight, y, squareness]
    const st = b.p.length / 3, i0 = b.i.length; b.m({ glow: 0, tr: 0, ro: 0.38, me: 0.15, flex: 0, ...m });
    for (const [z, w, h, y, e = 2.4] of S) for (let s = 0; s <= sg; s++) { const a = s / sg * TAU, c = Math.cos(a), d = Math.sin(a), k = 1 / Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(d), e), 1 / e); b.v([c * k * w, y + d * k * h, z], norm([c, d, 0]), typeof col === 'function' ? col(z, c, d) : col); }
    for (let k = 0; k < S.length - 1; k++) for (let s = 0; s < sg; s++) { const a = st + k * (sg + 1) + s; b.q(a, a + 1, a + sg + 2, a + sg + 1); } b.smooth(st, i0);
  };
  loft([[-7.6, 0.03, 0.03, -0.15], [-7, 0.16, 0.1, -0.14], [-5.4, 0.42, 0.26, -0.08], [-3.6, 0.74, 0.5, 0.02], [-1.6, 1, 0.74, 0.1], [0.6, 1.08, 0.82, 0.12], [2.6, 0.92, 0.72, 0.1], [4.2, 0.62, 0.5, 0.08], [5, 0.4, 0.34, 0.06], [5.05, 0.02, 0.02, 0.06]], (z, c, d) => (d < -0.42 ? D : Math.abs(z + 5.9) < 0.35 ? G : z > 3.2 ? D : d > 0.9 && z > 0.8 ? T : W));
  loft([[-4.4, 0.05, 0.03, 0.32], [-3.9, 0.34, 0.2, 0.42], [-2.9, 0.52, 0.4, 0.56], [-1.7, 0.56, 0.5, 0.68], [-0.5, 0.46, 0.42, 0.72], [0.7, 0.2, 0.16, 0.74], [1.1, 0.02, 0.02, 0.72]], hex('#0c1a24'), { ro: 0.05, me: 0.9 });
  // forward-swept wings
  for (const s of [-1, 1]) {
    const st = b.p.length / 3, i0 = b.i.length, N = 9; b.m({ ro: 0.4, me: 0.15, glow: 0, flex: 0 });
    for (let k = 0; k <= N; k++) { const t = k / N, x = s * (0.8 + t * 4.9), z0 = 0.2 - t * 2.5 - t * t * 0.6, ch = mix(3.4, 0.55, Math.pow(t, 0.8)), y = 0.02 - t * 0.62 + t * t * 0.15, th = mix(0.2, 0.035, t); for (let j = 0; j <= 12; j++) { const a = j / 12 * TAU, u = 0.5 - 0.5 * Math.cos(a), v = Math.sin(a) * Math.sqrt(u) * 1.2; b.v([x, y + v * th, z0 + u * ch], [0, Math.sign(v) || 1, 0], t > 0.86 ? G : t > 0.3 && t < 0.4 ? T : u > 0.82 ? D : W); } }
    for (let k = 0; k < N; k++) for (let j = 0; j < 12; j++) { const a = st + k * 13 + j; s > 0 ? b.q(a, a + 1, a + 14, a + 13) : b.q(a, a + 13, a + 14, a + 1); } b.smooth(st, i0);
    b.m({ c: s < 0 ? [1, 0.12, 0.06] : [0.1, 1, 0.4], glow: 0.8 }).ball([s * 5.72, -0.44, -2.6], [0.05, 0.05, 0.22], 8);
    b.m({ c: D, glow: 0, ro: 0.5, me: 0.6 }).tube([[s * 1.25, -0.28, 0.4], [s * 1.25, -0.28, 3.4]], [0.3, 0.24], 14); b.ball([s * 1.25, -0.28, 0.4], [0.3, 0.3, 0.6], 14);
    b.m({ c: [0.5, 0.9, 1], glow: 0.9 }).ball([s * 1.25, -0.28, 3.42], [0.2, 0.2, 0.05], 12);
  }
  const ring = (R, r0, z, col, m) => { const n = 72, p = []; for (let i = 0; i <= n; i++) p.push([Math.cos(i / n * TAU) * R, Math.sin(i / n * TAU) * R + 0.06, z]); b.m({ glow: 0, tr: 0, ro: 0.3, me: 0.7, flex: 0, c: col, ...m }).tube(p, p.map(() => r0), 12); };
  ring(2.35, 0.17, 3.9, W, { me: 0.3 }); ring(2.35, 0.1, 3.68, D, {}); ring(2.2, 0.07, 3.98, [0.45, 0.95, 1], { glow: 0.95, flex: 1 });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); b.m({ c: D, glow: 0, ro: 0.4, me: 0.5, flex: 0 }).tube([[c * 0.4, s * 0.4 + 0.06, 3], [c * 1.4, s * 1.4 + 0.06, 3.5], [c * 2.25, s * 2.25 + 0.06, 3.85]], [0.13, 0.08, 0.1], 8); }
  // tail fin
  { const st = b.p.length / 3, i0 = b.i.length; b.m({ ro: 0.4, me: 0.15 }); for (let k = 0; k <= 5; k++) { const t = k / 5, z0 = 1.2 + t * 1.5, ch = mix(2.1, 0.7, t), y = 0.7 + t * 1.3; for (let j = 0; j <= 10; j++) { const a = j / 10 * TAU, u = 0.5 - 0.5 * Math.cos(a); b.v([Math.sin(a) * Math.sqrt(u) * mix(0.12, 0.03, t), y, z0 + u * ch], [Math.sign(Math.sin(a)) || 1, 0, 0], t > 0.7 ? T : W); } } for (let k = 0; k < 5; k++) for (let j = 0; j < 10; j++) { const a = st + k * 11 + j; b.q(a, a + 1, a + 12, a + 11); } b.smooth(st, i0); }
  return b.build();
}
export function gearMesh() {
  const b = new MB(), D = hex('#3a3f48'), G = hex('#c98a3a');
  for (const [x, z] of [[0, -3.4], [-1.25, 1.8], [1.25, 1.8]]) { b.m({ c: D, ro: 0.4, me: 0.7 }).tube([[x, -0.1, z], [x * 1.18, -1.15, z + 0.12], [x * 1.22, -1.72, z]], [0.1, 0.08, 0.06], 8); b.m({ c: G, me: 0.3 }).ball([x * 1.22, -1.78, z], [0.3, 0.07, 0.4], 12); }
  return b.build();
}

/* ---------- lantern: the dormant beacons you relight ---------- */
export function lanternMesh() {
  const b = new MB(), S = hex('#4a4a52'), L = hex('#7d7a78'), n = vnoise(77);
  for (let k = 0; k < 5; k++) { // stepped plinth
    const R = 5.4 - k * 0.8, y = -1.4 + k * 0.5, st = b.p.length / 3; b.m({ ro: 0.85, me: 0, glow: 0, flex: 0 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = (i + 1) / 8 * TAU, m = norm([Math.cos((a + c) / 2), 0, Math.sin((a + c) / 2)]), p = (t, q, yy) => [Math.cos(t) * q, yy, Math.sin(t) * q], cl = mix3(S, L, 0.5 + 0.5 * n([i, k * 2, 1])); b.q(b.v(p(a, R, y - (k ? 0 : 2)), m, cl), b.v(p(c, R, y - (k ? 0 : 2)), m, cl), b.v(p(c, R, y + 0.5), m, cl), b.v(p(a, R, y + 0.5), m, cl)); b.t(b.v(p(a, R, y + 0.5), [0, 1, 0], L), b.v(p(c, R, y + 0.5), [0, 1, 0], L), b.v([0, y + 0.5, 0], [0, 1, 0], L)); }
  }
  for (let i = 0; i < 4; i++) { // four leaning blades
    const a = i / 4 * TAU + 0.4, c = Math.cos(a), s = Math.sin(a), pt = (t, w, d) => { const y = 1 + t * 17, R = 2.5 - 1.1 * Math.sin(t * 2.6) + t * 1.2 + d; return [c * R - s * w, y, s * R + c * w]; };
    const wd = t => mix(1.1, 0.14, Math.pow(t, 1.4)), K = 10;
    for (let k = 0; k < K; k++) { const t0 = k / K, t1 = (k + 1) / K, col = mix3(S, L, t0); for (const [d, sgn] of [[0.32, 1], [-0.32, -1]]) { const nn = [c * sgn, 0.05, s * sgn]; b.m({ glow: 0, flex: 0 }); const q = [pt(t0, -wd(t0), d), pt(t0, wd(t0), d), pt(t1, wd(t1), d), pt(t1, -wd(t1), d)].map(p => b.v(p, nn, col)); b.q(...q); }
      for (const sd of [-1, 1]) { const nn = [-s * sd, 0, c * sd], q = [pt(t0, sd * wd(t0), -0.32), pt(t0, sd * wd(t0), 0.32), pt(t1, sd * wd(t1), 0.32), pt(t1, sd * wd(t1), -0.32)].map(p => b.v(p, nn, col)); b.q(...q); }
      b.m({ glow: 0.9, flex: 1 }); const w = 0.06, q = [pt(t0, -w, -0.34), pt(t0, w, -0.34), pt(t1, w * 0.6, -0.34), pt(t1, -w * 0.6, -0.34)].map(p => b.v(p, [-c, 0, -s], [1, 0.72, 0.35])); b.q(...q); }
  }
  b.m({ c: [1, 0.72, 0.35], glow: 1, flex: 1, tr: 0.5, ro: 0.2 }).ball([0, 7.5, 0], [0.85, 1.25, 0.85], 24); return b.build();
}
export function islandMesh(P, seed) {
  const b = new MB(), n1 = vnoise(seed), n2 = vnoise(seed + 5);
  b.m({ ro: 0.95 }).ball([0, 0, 0], [1, 1, 1], 48, { fn: d => { const k = 1 + 0.22 * n1(mul(d, 2.4)) + 0.09 * n2(mul(d, 6)); return d[1] > 0 ? k * (1 - 0.86 * Math.pow(d[1], 0.8)) : k * (1 + 0.35 * d[1] * n2(mul(d, 3))); }, col: d => (d[1] > 0.12 + 0.12 * n1(mul(d, 7)) ? mix3(P.g[0], P.g[1], 0.5 + 0.5 * n2(mul(d, 9))) : mix3(P.rock[0], P.rock[1], 0.5 + 0.5 * Math.sin(d[1] * 22 + n1(mul(d, 5)) * 3))) }); b.smooth();
  const r = rng(seed); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.7, c = P.leaf[r.int(0, 1)], p = [Math.cos(a) * d, 0.13 + 0.03 * n1([a, d, 1]), Math.sin(a) * d], s = r.range(0.04, 0.09); b.m({ c: P.bark, tr: 0 }).tube([p, add(p, [0, s * 1.6, 0])], [0.008, 0.005], 4); b.m({ tr: 0.5 }).ball(add(p, [0, s * 1.8, 0]), [s, s * 0.7, s], 8, { col: k => mul(c, 0.55 + 0.45 * k[1]) }); }
  return b.build();
}

/* ---------- animated bodies: ext.x holds the bone index / 16 ---------- */
const bone = i => (i + 0.25) / 16;
export function explorerMesh() {
  const b = new MB(), W = hex('#ebe5d8'), D = hex('#30343d'), T = hex('#1f6f78'), G = hex('#d8963c');
  const limb = (i, a, c, r0, r1, col) => b.m({ flex: bone(i), c: col, ro: 0.75, me: 0, glow: 0, tr: 0 }).tube([a, mix3(a, c, 0.15), mix3(a, c, 0.85), c], [r0 * 0.8, r0, r1, r1 * 0.8], 12);
  b.m({ flex: bone(0), ro: 0.75, c: W }).ball([0, 1.2, 0], [0.2, 0.31, 0.15], 18); b.m({ c: D }).ball([0, 0.94, 0], [0.175, 0.12, 0.14], 16); b.m({ c: G }).tube([[0, 0.99, 0], [0, 1.03, 0]], [0.186, 0.186], 18);
  b.m({ c: T, ro: 0.5 }).ball([0, 1.24, 0.19], [0.16, 0.25, 0.1], 14); for (const s of [-1, 1]) { b.m({ c: D, me: 0.5, ro: 0.4, glow: 0 }).tube([[s * 0.1, 1.02, 0.25], [s * 0.1, 1.4, 0.25]], [0.055, 0.05], 10, { cap: 1 }); b.m({ c: [0.5, 0.95, 1], glow: 0.8 }).ball([s * 0.1, 1.0, 0.25], [0.04, 0.02, 0.04], 8); }
  b.m({ c: [1, 0.72, 0.35], glow: 0.9 }).ball([0, 1.28, -0.145], [0.03, 0.03, 0.015], 8);
  b.m({ flex: bone(1), glow: 0, c: W, ro: 0.4 }).ball([0, 1.63, 0], [0.165, 0.175, 0.175], 20); b.m({ c: hex('#120d08'), ro: 0.04, me: 0.95 }).ball([0, 1.63, -0.05], [0.135, 0.115, 0.142], 18); b.m({ c: G, me: 0.2, ro: 0.5 }).ball([0.16, 1.63, 0.02], [0.03, 0.055, 0.055], 10); b.ball([-0.16, 1.63, 0.02], [0.03, 0.055, 0.055], 10);
  for (const s of [0, 1]) { const x = s ? 0.25 : -0.25, o = 2 + s * 2; limb(o, [x, 1.4, 0], [x * 1.12, 1.13, 0], 0.075, 0.06, W); limb(o + 1, [x * 1.12, 1.13, 0], [x * 1.12, 0.87, -0.02], 0.062, 0.05, D); b.m({ c: T }).ball([x * 1.12, 0.82, -0.03], [0.05, 0.065, 0.055], 10); b.m({ flex: bone(o), c: T }).ball([x * 1.02, 1.42, 0], [0.09, 0.085, 0.095], 12); }
  for (const s of [0, 1]) { const x = s ? 0.1 : -0.1, o = 6 + s * 2; limb(o, [x, 0.92, 0], [x, 0.5, -0.01], 0.1, 0.078, W); limb(o + 1, [x, 0.5, -0.01], [x, 0.12, 0.01], 0.078, 0.062, D); b.m({ c: T }).ball([x, 0.06, -0.04], [0.068, 0.062, 0.13], 12); b.m({ c: G }).ball([x, 0.5, -0.045], [0.062, 0.07, 0.05], 10); }
  // short scarf, bone 10
  b.m({ flex: bone(0), c: G, ro: 0.9, tr: 0.3 }).tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * TAU) * 0.125, 1.475 + 0.01 * Math.sin(i * 2), Math.sin(i / 12 * TAU) * 0.125]), Array(13).fill(0.038), 7);
  return b.build();
}
export function grazerMesh(P, seed) { // bones: 0 body 1 neck 2 head 3-10 legs (upper, lower) x4, 11 tail
  const b = new MB(), r = rng(seed), c1 = mix3(P.leaf[r.int(0, 2)], P.rock[1], 0.45), c2 = mix3(P.sand, [1, 1, 1], 0.2), g = P.glow || P.leaf[2], nk = r.range(0.35, 1.1), bl = r.range(0.75, 1.05), hw = r.range(0.28, 0.4), H = 1.15, sp = vnoise(seed);
  const skin = p => { const s = sp(mul(p, 6)); return mul(p[1] < H - 0.12 ? mix3(c1, c2, 0.8) : s > 0.25 ? mix3(c1, c2, 0.55) : c1, 0.9); };
  const body = [[0, H, bl], [0, H + 0.08, bl * 0.7], [0, H + 0.1, 0.1], [0, H + 0.06, -bl * 0.45], [0, H + 0.02, -bl * 0.85]], st = b.p.length / 3;
  b.m({ flex: bone(0), ro: 0.75, tr: 0.15 }).tube(body, [0.1, hw * 0.85, hw, hw * 0.95, hw * 0.55], 18, { cap: 1 }); for (let i = st; i < b.p.length / 3; i++) { const c = skin(b.p.slice(i * 3, i * 3 + 3)); b.c.splice(i * 4, 3, ...c); }
  for (let i = 0; i < 6; i++) b.m({ c: g, glow: P.glow ? 0.7 : 0, flex: bone(0) }).ball([0, H + 0.1 + hw * 0.95, 0.6 - i * 0.24], [0.03, 0.09 + 0.05 * Math.sin(i), 0.07], 7);
  b.m({ c: c1, glow: 0, flex: bone(1) }).tube([[0, H, -bl * 0.7], [0, H + nk * 0.5, -bl - nk * 0.18], [0, H + nk, -bl - nk * 0.3]], [hw * 0.55, hw * 0.34, 0.12], 12);
  const hd = [0, H + nk, -bl - nk * 0.3]; b.m({ flex: bone(2) }).ball(add(hd, [0, 0.04, -0.16]), [0.13, 0.13, 0.3], 14); b.m({ c: c2 }).ball(add(hd, [0, -0.02, -0.36]), [0.09, 0.075, 0.13], 10);
  for (const s of [-1, 1]) { b.m({ c: [0.01, 0.01, 0.015], ro: 0.05 }).ball(add(hd, [s * 0.115, 0.08, -0.2]), 0.032, 8); b.m({ c: mix3(c2, P.rock[0], 0.4), ro: 0.6 }).tube([add(hd, [s * 0.07, 0.13, -0.06]), add(hd, [s * 0.2, 0.34, 0.04]), add(hd, [s * 0.16, 0.6, 0.16])], [0.034, 0.025, 0.005], 7); }
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([s, z], i) => { const x = s * hw * 0.6, zz = z * bl * 0.55; b.m({ c: c1, ro: 0.8, flex: bone(3 + i * 2) }).tube([[x, H + 0.02, zz], [x, 0.85, zz], [x, 0.58, zz + 0.04]], [0.12, 0.1, 0.06], 9); b.m({ c: mix3(c1, c2, 0.5), flex: bone(4 + i * 2) }).tube([[x, 0.6, zz + 0.04], [x, 0.3, zz], [x, 0.05, zz - 0.02]], [0.06, 0.042, 0.05], 8); b.m({ c: P.rock[0] }).ball([x, 0.03, zz - 0.04], [0.065, 0.045, 0.09], 8); });
  b.m({ c: c1, flex: bone(11) }).tube([[0, H + 0.05, bl * 0.9], [0, H - 0.05, bl + 0.35], [0, H - 0.3, bl + 0.6]], [0.08, 0.04, 0.012], 8); return b.build();
}
export function flyerMesh(P, seed, big) { // bones: 0 body 1/2 left wing 3/4 right wing 5 tail
  const b = new MB(), r = rng(seed), c1 = big ? mix3(P.rock[0], hex('#2c3c58'), 0.6) : P.leaf[r.int(0, 2)], c2 = big ? hex('#d8e0e6') : mix3(P.leaf[r.int(0, 2)], [1, 1, 1], 0.4), g = P.glow || hex('#8fe8ff'), tl = r.range(0.7, 1.3);
  const cc = p => (p[1] < -0.02 ? c2 : c1), st = b.p.length / 3;
  b.m({ flex: bone(0), ro: 0.6, tr: 0.2 }).tube([[0, 0, -1], [0, 0.02, -0.7], [0, 0.03, -0.2], [0, 0.01, 0.4], [0, 0, 0.95]], big ? [0.12, 0.22, 0.27, 0.18, 0.05] : [0.03, 0.1, 0.13, 0.08, 0.03], 14, { cap: 1 }); for (let i = st; i < b.p.length / 3; i++) b.c.splice(i * 4, 3, ...cc(b.p.slice(i * 3, i * 3 + 3)));
  for (const s of [-1, 1]) {
    const o = s < 0 ? 1 : 3, col = t => mix3(c1, c2, big ? ss(0.75, 1, t) * 0.6 : t * 0.7); let l = null;
    for (let k = 0; k <= 10; k++) { const t = k / 10, x = s * (0.08 + t * 1.75), z0 = -0.45 - 0.35 * Math.sin(t * 2.2) + t * t * 0.95, ch = mix(0.85, 0.05, Math.pow(t, 0.75)), bn = t <= 0.45 ? o : o + 1, row = []; for (let j = 0; j <= 4; j++) { const u = j / 4, y = 0.05 * Math.sin(u * 3.1) * (1 - t) * (big ? 1.6 : 1); b.m({ flex: bone(bn), tr: big ? 0.1 : 0.55, ro: 0.55, glow: 0 }); row.push(b.v([x, y, z0 + u * ch], [0, 1, 0], mul(col(t), 0.75 + 0.35 * u))); } if (l) for (let j = 0; j < 4; j++) b.q(l[j], l[j + 1], row[j + 1], row[j]); l = row; }
    if (big) for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.09; b.m({ c: g, glow: 0.9, flex: bone(t < 0.45 ? o : o + 1) }).ball([s * (0.08 + t * 1.75), 0.0, -0.35 - 0.3 * Math.sin(t * 2.2) + t * t * 0.95 + 0.1], [0.018, 0.02, 0.03], 6); }
    b.m({ c: big ? g : [0.01, 0.01, 0.01], glow: big ? 0.8 : 0, flex: bone(0), ro: 0.1 }).ball([s * (big ? 0.15 : 0.07), 0.05, -0.85], big ? 0.022 : 0.02, 7);
  }
  b.m({ c: c1, glow: 0, flex: bone(5) }).tube([[0, 0, 0.9], [0, 0, 0.9 + tl * 0.5], [0, 0, 0.9 + tl]], [0.045, 0.025, 0.006], 7); for (const s of [-1, 1]) b.leaf([0, 0, 0.9 + tl * 0.7], norm([s * 0.6, 0, 1]), [1, 0, 0], 0.5, 0.08, [0, 1, 0], c2);
  return b.build();
}
