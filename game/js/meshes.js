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
    const M = this.mat, up = norm(cross(side, dir)), row = [], fl = (this.cards = (this.cards || 0) + 1) & 1, sg = dot(up, n) < 0 ? -1 : 1, K = o.k || 1, sag = o.sag ?? 0.14, U = o.flat ? [0, 1] : [0, 0.5, 1], m = U.length, cv = typeof c === 'function' ? c : v => mul(c, 0.84 + 0.22 * v); this.mat = { ...M, glow: LEAF };
    for (let k = 0; k <= K; k++) for (const u of U) { const v = k / K; this.mat.ro = mix(uv[0], uv[2], fl ? u : 1 - u); this.mat.me = mix(uv[1], uv[3], v); const q = mad(mad(mad(p, dir, L * v), side, (u - 0.5) * 2 * W * (o.tap ? mix(o.tap, 1, Math.pow(v, 0.7)) : 1)), up, sg * (u === 0.5 ? L * (o.fold ?? 0.14) : 0) - sg * L * sag * v * v); row.push(this.v(q, norm(mad(n, side, (u - 0.5) * 0.7)), cv(v), M.flex * (0.75 + 0.45 * v))); }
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
    limbs.push({ P, W, k }); if (!k) { tips.push({ p: q, d: v, b: P[0] }); return; }
    const c = r.int(o.fork[0], o.fork[1]), ph = r() * TAU, e = anyPerp(v), f = cross(v, e);
    for (let i = 0; i < c; i++) { const a = ph + (i + r() * 0.5) / c * TAU, s = o.spread[k] * r.range(0.75, 1.25), j = i && r() < 0.6 ? n - 1 : n; go(P[j], norm(add(mul(v, Math.cos(s)), mul(add(mul(e, Math.cos(a)), mul(f, Math.sin(a))), Math.sin(s)))), L * r.range(o.len[0], o.len[1]), W[j] * (i ? 0.72 : 0.9), k - 1); }
  };
  go([0, -0.05, 0], norm(o.dir || [r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)]), o.L, o.R, o.k);
  const s = 1 / (Math.max(...tips.map(t => t.p[1])) + o.room); for (const l of limbs) { l.P = l.P.map(p => mul(p, s)); l.W = l.W.map(w => w * s); } for (const t of tips) { t.p = mul(t.p, s); t.b = mul(t.b, s); }
  return { limbs, tips, k: o.k, flare: o.flare ?? 1, ph: r() * TAU, rt: r.int(4, 6) };
}
// Bark tubes along a skeleton: buttressed foot, moss on one side, shade where limbs meet the crown.
function wood(b, q, T, P, bark, moss) {
  b.m({ flex: 0, tr: 0, glow: 0 });
  T.limbs.forEach(({ P: p, W, k }, i) => {
    const root = k === T.k; if (q.l === 1 && k < 1 || q.l === 2 && k < T.k - 1) return; const n = p.length - 1; if (q.l) { const ix = q.l === 2 && !root ? [0, n] : [0, n >> 1, n]; p = ix.map(j => p[j]); W = ix.map(j => W[j]); }
    const mo = (t, a) => moss ? moss[3] * clamp((root ? 1.05 - t * 1.1 : 0.35 - 0.2 * (T.k - k)) * (0.75 + 0.75 * Math.sin(a + T.ph)) - 0.2, 0, 0.85) : 0; b.mat.flex = root ? 0 : 0.03 * (T.k - k);
    if (root && !q.l) { const [c, w] = curve(p, W, 13); p = c; W = w; } else if (!q.l) { const w = W[0]; p = [p[0], mad(p[0], norm(sub(p[1], p[0])), w * 1.1), ...p.slice(1)]; W = [w * 0.4, w * 1.05, ...W.slice(1)]; } // a limb starts narrow inside its parent and swells to a collar
    if (k && !q.l) { const e = p[p.length - 1], w = W[W.length - 1], d = norm(sub(e, p[p.length - 2])); p = [...p, mad(e, d, w * 0.45), mad(e, d, w * 0.75)]; W = [...W, w * 0.8, w * 0.25]; } // where it forks it closes in a round shoulder, not an open rim
    b.tube(p, W, q.l === 2 ? 3 : Math.max(3, [root ? 22 : 9, root ? 6 : 4][q.l] - (T.k - k) * (q.l ? 1 : 2)), { bark: i * 0.131 % 0.4, fn: root ? (t, a) => 1 + T.flare * Math.pow(1 - t, 6) * (0.75 + 1.15 * Math.pow(0.5 + 0.5 * Math.sin(a * T.rt + T.ph), 2)) + (T.bulge || 0) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), 1.5) + 0.07 * Math.sin(a * 3 + t * 7 + T.ph) : null, col: (t, a) => { const c = mul(bark, root ? 0.55 + 0.45 * ss(0, 0.25, t) : 0.95 - 0.12 * (T.k - k)), m = mo(t, a); return m > 0 ? mix3(c, moss, m) : c; } });
    if (root && !q.l && T.flare) for (let j = 0; j < T.rt; j++) { const a = T.ph + (j + 0.3 * Math.sin(j * 5 + T.ph)) / T.rt * TAU, R = W[0], c = Math.cos(a), z = Math.sin(a), l = 1 + 0.5 * Math.sin(j * 3.7 + T.ph), P = (d, y, w) => [p[0][0] + (c - z * w) * R * d, y, p[0][2] + (z + c * w) * R * d]; b.mat.flex = 0; b.tube([p.find(e => e[1] > R * 0.7) || p[1], P(1.3, R * 0.7, 0.05), P(2.6 * l, R * 0.2, 0.2), P(4.2 * l, -R * 0.45, 0.1)], [R * 0.3, R * 0.5, R * 0.3, R * 0.1], 8, { bark: j * 0.17 % 0.5, col: t => { const k = mul(bark, 0.62 + 0.2 * t); return moss ? mix3(k, moss, 0.55 * moss[3] * (1 - t * 0.4)) : k; } }); } // roots that grip the ground
  });
}
// Foliage at the branch tips. Each tip carries its own clump, lit and shaded as a small volume, with gaps between clumps.
// o: c0, c1 colours, R clump radius, sq flatness, n twigs per tip, L twig length, far how many clumps the last level keeps, droop
function crown(b, r, q, tips, o) {
  const m = mul(tips.reduce((s, t) => add(s, t.p), [0, 0, 0]), 1 / tips.length), c = [m[0], m[1] - (o.low ?? 0.1), m[2]], ext = Math.max(...tips.map(t => Math.hypot(...sub(t.p, c)))), ht = tips.map(t => t.p[1]), lo = Math.min(...ht), hi = Math.max(...ht) + 1e-3, sq = o.sq ?? 0.8; b.m({ tr: 0.6 });
  tips.forEach((t, i) => {
    const h1 = r(), h2 = r(), R = o.R * mix(0.72, 1.25, h1), k = mad(t.p, t.d, R * 0.25), v = sub(k, c), dp = Math.hypot(...v) / ext, out = norm([v[0], v[1] * (o.up ?? 1.2), v[2]]), top = (t.p[1] - lo) / (hi - lo), col = mul(mix3(o.c0, o.c1, clamp(h2 * h2 * 0.75 + top * (o.sun ?? 0.25), 0, 1)), mix(0.78, 1.18, h1) * mix(0.62, 1.08, clamp(dp * 0.6 + top * 0.5, 0, 1)));
    if (!q.l) for (let j = 0, rim = o.n * 0.8 | 0, tw = t.b ? 4 : 0; j < o.n + rim + tw; j++) {
      if (j >= o.n + rim) { const u = (j - o.n - rim + 0.5) / tw, e = norm(add(mul(t.d, 0.55), r.dir())), L = o.L * r.range(0.6, 0.95); b.mat.flex = 0.2; b.card(mix3(t.b, t.p, 0.3 + 0.75 * u), e, norm(cross(e, r.dir())), L, L * 0.5, norm(add(add(e, mul(out, 0.6)), [0, 0.5, 0])), mul(col, r.range(0.6, 0.95)), undefined, { flat: 1 }); continue; } // leaves along the twig itself, so that no limb ends bare
      if (j >= o.n) { const d = r.dir(); if (d[1] < -0.2) d[1] *= -0.7; const L = o.L * r.range(0.42, 0.68), f = r.range(0.72, 1.02), e = norm(add(d, mul(r.dir(), 0.6))); b.mat.flex = 0.5; b.card(mad([k[0] + d[0] * R * f, k[1] + d[1] * R * f * sq, k[2] + d[2] * R * f], e, -L * 0.4), e, norm(cross(e, r.dir())), L, L * 0.5, norm(add(add(mul(d, 0.8), mul(out, 0.5)), [0, 0.25, 0])), mul(col, (0.62 + 0.46 * clamp(0.5 + 0.6 * d[1], 0, 1)) * r.range(0.88, 1.2)), undefined, { flat: 1 }); continue; } // a loose rim of small twigs that breaks the outline
      const d = r.dir(); if (d[1] < -0.35) d[1] *= -0.5; const f = Math.pow(r(), 0.5) * 0.92, n0 = norm(add(add(mul(d, 0.75), mul(out, 0.55)), [0, 0.3, 0])), sd = norm(cross(r.dir(), n0)), dir = norm(add(add(mul(d, 0.8), mul(cross(n0, sd), 0.7)), [0, -(o.droop ?? 0.15), 0])), L = o.L * r.range(0.7, 1.25), p = mad([k[0] + d[0] * R * f, k[1] + d[1] * R * f * sq, k[2] + d[2] * R * f], dir, -L * (0.45 + 0.4 * f));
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
    wood(b, q, T, P, P.bark, mossOf(P)); crown(b, r, q, T.tips, { c0: mul(mix3(P.leaf[i], P.g[1], 0.3), 0.9), c1: mix3(P.leaf[i], P.g[2], 0.5), R: 0.11, sq: 0.36, n: 19, L: 0.092, far: 12, up: 2.6, low: 0.25, sun: 0.4, droop: 0.05, fat: 0.95 });
  },
  // Tall conifer: whorls of drooping sprays, ragged gaps, a few bare lower limbs.
  spire(b, r, P, q) {
    const w = r.range(0.15, 0.21), N = [118, 40, 18][q.l], gap = Array.from({ length: 9 }, () => r()), cold = P.leaf[0], c0 = mul(cold, 0.72), c1 = mix3(cold, P.leaf[1], P.icy ? 0.35 : 0.06), lean = r.range(-0.02, 0.02);
    b.m({ flex: 0, tr: 0 }).tube([[0, -0.05, 0], [lean, 0.35, 0], [lean * 0.5, 0.7, 0], [0, 0.985, 0]], [0.018, 0.012, 0.0065, 0.0012], [9, 5, 3][q.l], { bark: 0, col: t => mul(P.icy ? mix3(P.bark, P.rock[1], 0.4) : P.bark, 0.6 + 0.4 * t), fn: (t, a) => 1 + 0.7 * Math.pow(1 - t, 12) * (1 + 0.5 * Math.sin(a * 5)) });
    if (!q.l) for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), y = 0.06 + i * 0.016, l = r.range(0.04, 0.09); b.tube([[lean * y * 3, y, 0], [Math.cos(a) * l, y - 0.012, Math.sin(a) * l]], [0.004, 0.0012], 3, { bark: 0, col: () => mul(P.bark, 0.7) }); }
    b.m({ tr: 0.42 });
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, h1 = r(), h2 = r(), h3 = r(), t = Math.pow(u, 0.86), y = 0.13 + 0.85 * t, R = (w * Math.pow(1 - t, 0.82) + 0.016) * (0.7 + 0.5 * h1) * (gap[Math.floor(t * 8.99)] < 0.22 ? 0.62 : 1), a = i * 2.39996 + h2 * 0.5, o = [Math.cos(a), 0, Math.sin(a)], sd = [-o[2], 0, o[0]], dr = -0.42 + 0.75 * t + (h3 - 0.5) * 0.24, d = norm([o[0], dr, o[2]]), S = [1, 1.5, 2.1][q.l], n = norm([o[0], 0.85, o[2]]), snow = P.icy ? ss(0.35, 0.9, h3 + t * 0.2) : 0, c = mix3(mul(mix3(c0, c1, h2 * 0.6 + t * 0.3), 0.55 + 0.5 * h1), P.icy ? [0.75, 0.84, 0.95] : c1, snow * 0.7), at = [lean * (1 - t), y, 0];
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
  // Coilwood: one broad blade that climbs in an open spiral round nothing, like a shaving off some great plane. The stem is its inner edge; the outer edge is torn into lobes and carries a line of light.
  coil(b, r, P, q) {
    const g = P.glow || P.leaf[1], i0 = r.int(0, 2), N = [150, 60, 26][q.l], M = [7, 3, 1][q.l], tn = r.range(2.3, 3.3), sg = r() < 0.5 ? -1 : 1, a0 = r() * TAU, bl = r.range(0.1, 0.17), wd = r.range(0.17, 0.25), lx = r.range(-0.16, 0.16), lz = r.range(-0.16, 0.16), f1 = r() * TAU, f2 = r() * TAU, lob = r.range(2.2, 3.4), rt = r.int(4, 6);
    const ang = u => a0 + sg * tn * TAU * Math.pow(u, 0.92), Y = u => 0.93 * Math.pow(u, 0.86) - 0.05, rad = u => 0.012 + bl * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.9) * (1 - 0.35 * u), at = u => { const a = ang(u), R = rad(u), y = Y(u); return [Math.cos(a) * R + lx * y * y, y, Math.sin(a) * R + lz * y * y]; };
    const P0 = [], W0 = []; for (let i = 0; i <= N; i++) { const u = i / N; P0.push(at(u)); W0.push(mix(0.034, 0.0028, Math.pow(u, 0.55)) * (q.l > 1 ? 1.3 : 1)); }
    b.m({ flex: 0, tr: 0, glow: 0 }).tube(P0, W0, [10, 5, 3][q.l], { bark: 0, fn: (t, a) => 1 + 0.9 * Math.pow(1 - t, 26) * (0.8 + 0.7 * Math.sin(a * rt + f1)) + 0.08 * Math.sin(a * 3 + t * 40), col: t => mul(mix3(P.bark, P.rock[1], 0.45), 0.62 + 0.6 * t) });
    const top = mix3(P.leaf[i0], P.bark, 0.25), rim = mix3(P.leaf[(i0 + 1) % 3], [0.85, 0.85, 0.9], 0.35), st = b.p.length / 3, j0 = b.i.length;
    for (let i = 0; i <= N; i++) { // the blade: narrow at the foot, widest at a third of the height, cupped upward, its lobes parted by tears
      const u = i / N, a = ang(u), o = P0[i], y = Y(u), lb = Math.pow(Math.abs(Math.sin(a * lob * 0.5 + f1 + 0.5 * Math.sin(a * 1.3 + f2))), 0.45), W = wd * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * 0.94 + 0.05, 0, 1), 0.55)), 0.8) * (1 - 0.3 * u) * (0.42 + 0.58 * lb), tl = mix(0.95, 0.28, ss(0, 0.45, u)) + 0.5 * ss(0.75, 1, u), rib = 0.5 + 0.5 * Math.cos(i * (q.l ? 0 : Math.PI)), out = [Math.cos(a), 0, Math.sin(a)];
      for (let j = 0; j <= M; j++) { const v = j / M, w = W * v, el = tl + 0.55 * v * v - 0.25, ruf = 0.13 * W * v * v * Math.sin(a * 6.5 + f2) + (q.l ? 0 : 0.035 * W * v * v * v * Math.sin(a * 23 + f1)) - 0.05 * W * rib * Math.sin(Math.PI * v), e = ss(0.8, 1, v), c = mix3(mul(mix3(top, P.leaf[(i0 + 1) % 3], 0.45 * ss(0.15, 0.7, v)), (0.42 + 0.5 * v) * (0.75 + 0.35 * rib)), rim, ss(0.75, 1, v) * 0.55);
        b.m({ tr: 0.62, ro: 0.5, flex: 0.06 * v, glow: j === M ? 0.3 * (0.5 + 0.5 * lb) : 0.02 + 0.04 * rib * (1 - v) }); b.v([o[0] + out[0] * w * Math.cos(el), o[1] + w * Math.sin(el) + ruf, o[2] + out[2] * w * Math.cos(el)], [-out[0] * 0.4, 1, -out[2] * 0.4], j === M ? mix3(g, [1, 1, 1], 0.12) : c); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const e = st + i * (M + 1) + j; b.q(e, e + 1, e + M + 2, e + M + 1); } b.smooth(st, j0); b.mat.glow = 0;
    for (let i = 0, m = [7, 3, 0][q.l]; i < m; i++) { const u = r.range(0.35, 0.95), p = at(u), a = ang(u), L = r.range(0.012, 0.02) * (1.3 - u * 0.5); b.m({ glow: 0.36, tr: 0.8, ro: 0.4, flex: 0 }).ball([p[0] - Math.cos(a) * L, p[1] + L * 0.6, p[2] - Math.sin(a) * L], [L * 0.7, L, L * 0.7], [9, 6][q.l], { col: d => mix3(mul(g, 0.3), mix3(g, [1, 1, 1], 0.25), 0.5 + 0.5 * d[1]) }); } b.mat.glow = 0; // seeds that sit inside the turn of the spiral
  },
  // Sailwood: one bowed trunk that leans out over a creeping foot, with a skin stretched tight between the two like a sail, lit along its veins, and a crest of stiff blades down its back.
  sail(b, r, P, q) {
    const g = P.glow || P.leaf[2], n = [26, 14, 7][q.l], a1 = r() * TAU, dx = Math.cos(a1), dz = Math.sin(a1), hi = r.range(0.2, 0.34), tw = r.range(-0.16, 0.16), rt = r.int(4, 6), ph = r() * TAU, at = ([x, y, z]) => [x * dx - z * dz, y, x * dz + z * dx];
    const [bw, wr] = curve([[0.02, -0.06, 0], [-0.13, 0.24, tw * 0.3], [-0.2, 0.55, tw * 0.8], [-0.09, 0.84, tw], [0.14, 0.985, tw * 0.5], [0.36, 0.97, -tw * 0.2], [0.5, 0.86, -tw * 0.8]].map(at), [0.05, 0.036, 0.029, 0.023, 0.017, 0.011, 0.003], n), [ft, fr] = curve([[-0.02, -0.03, 0], [0.12, 0.075, -tw * 0.4], [0.3, 0.07, -tw], [0.46, hi * 0.55, -tw * 1.3], [0.6, hi, -tw * 1.1]].map(at), [0.042, 0.031, 0.024, 0.016, 0.004], n >> 1);
    b.m({ flex: 0, tr: 0 }).tube(bw, wr, [11, 6, 3][q.l], { bark: 0, fn: (t, a) => 1 + 0.9 * Math.pow(1 - t, 9) * (0.75 + 0.6 * Math.sin(a * rt + ph)) + 0.08 * Math.sin(a * 3 + t * 9), col: t => mix3(mul(P.bark, 0.75 + 0.5 * t), P.leaf[0], 0.35 * ss(0.4, 1, t)) }); b.tube(ft, fr, [9, 5, 3][q.l], { bark: 0.3, fn: (t, a) => 1 + 0.12 * Math.sin(a * 3 + t * 7), col: t => mix3(mul(P.bark, 0.7 + 0.4 * t), P.leaf[0], 0.3 * t) });
    const pick = (c, t) => { const f = t * (c.length - 1), k = Math.min(c.length - 2, Math.floor(f)); return mix3(c[k], c[k + 1], f - k); }, sd = at([0, 0, 1]), ex = at([1, 0, 0]);
    // the sail: three panels pulled taut from trunk to foot, hollow along the free edges, holed where they tore
    const NU = [34, 14, 6][q.l], NV = [18, 8, 4][q.l], skin = mix3(P.leaf[1], P.leaf[0], 0.35), pale = mix3(P.leaf[2], P.leaf[1], 0.4), cuts = [0, r.range(0.27, 0.36), r.range(0.62, 0.72), 1], n1 = vnoise(r() * 1e6);
    for (let w = 0; w < 3; w++) { const u0 = cuts[w] + (w ? 0.014 : 0), u1 = cuts[w + 1] - 0.014, st = b.p.length / 3, j0 = b.i.length, nn = Math.max(3, Math.round(NU * (u1 - u0))), by = r.range(-0.055, 0.055);
      for (let i = 0; i <= nn; i++) for (let k = 0; k <= NV; k++) { const f = i / nn, v = k / NV, wa = Math.sin(Math.PI * v), sq = mix(f, 0.5, 0.42 * wa * wa), u = mix(u0, u1, sq), A = pick(bw, mix(0.4, 0.985, u)), B = pick(ft, mix(0.2, 0.98, Math.pow(u, 0.9))), rib = Math.pow(Math.abs(Math.cos(Math.PI * f * 3)), 14), vein = Math.pow(Math.abs(Math.cos(Math.PI * (v * 7 + f * 2.2 + 0.4 * n1([f * 3, v * 3, w])))), 10) * (1 - rib), ed = ss(0.1, 0, Math.min(f, 1 - f)), p = mad(mad(mix3(A, B, v), sd, by * wa * (4 * f * (1 - f))), ex, 0.02 * n1([u * 5, v * 4, 3]) * wa);
        b.m({ tr: 0.85, ro: 0.45, flex: 0.05 * wa, glow: clamp(0.02 + 0.13 * rib + 0.06 * vein + 0.08 * ed, 0, 0.2) }); b.v(p, sd, mix3(mul(mix3(skin, pale, clamp(0.5 + 0.7 * n1([u * 3, v * 2, 9]), 0, 1)), 0.55 + 0.35 * v), g, clamp(0.75 * rib + 0.4 * vein + 0.4 * ed, 0, 1)), 0.05 * wa); }
      for (let i = 0; i < nn; i++) for (let k = 0; k < NV; k++) { if (q.l < 2 && n1([(i / nn + w) * 4, k / NV * 5, 21]) > 0.62) continue; const e = st + i * (NV + 1) + k; b.q(e, e + 1, e + NV + 2, e + NV + 1); } b.smooth(st, j0); }
    b.mat.glow = 0;
    for (let i = 0, c = [30, 17, 9][q.l]; i < c; i++) { const t = mix(0.2, 0.97, i / (c - 1)), p = pick(bw, t), d = norm(sub(pick(bw, Math.min(1, t + 0.02)), pick(bw, t - 0.02))), o = norm(cross(d, sd)), s = i & 1 ? 1 : -1, L = (0.1 + 0.13 * Math.sin(Math.PI * Math.pow(t, 0.8))) * r.range(0.8, 1.2), dir = norm(add(add(mul(o, dot(o, ex) > 0 && t < 0.6 || o[1] < 0 && t >= 0.6 ? -1 : 1), mul(sd, s * 0.42)), mul(d, 0.35))); b.m({ tr: 0.6, ro: 0.5, glow: 0 }); frond(b, p, dir, L, L * 0.2 * [1, 1.4, 2][q.l], { k: [4, 2, 1][q.l], rise: 0.18, fall: 0.5, vee: 0.4, flex: 0.25, c: mul(mix3(P.leaf[0], P.leaf[1], 0.15 + 0.7 * t), r.range(0.8, 1.15)) }); }
    b.mat.glow = 0;
  },
  // Vessel tree: a ring of stems that lean together, swell into an open belly round a cluster of lit fruit, close to a neck and part again under the leaves.
  vessel(b, r, P, q) {
    const g = P.glow || P.leaf[2], n = q.l > 1 ? 5 : 7, tw = r.range(0.9, 1.7) * (r() < 0.5 ? -1 : 1), bl = r.range(0.15, 0.2), a0 = r() * TAU, i0 = r.int(0, 1), lx = r.range(-0.07, 0.07), lz = r.range(-0.07, 0.07), tips = [], N = [24, 13, 4][q.l], keys = [[0, 0.16], [0.09, 0.085], [0.2, 0.075], [0.45, bl], [0.6, bl * 0.8], [0.76, 0.034], [0.87, 0.12], [0.97, 0.27]];
    const rho = t => { let k = 0; while (k < keys.length - 2 && t > keys[k + 1][0]) k++; return mix(keys[k][1], keys[k + 1][1], ss(keys[k][0], keys[k + 1][0], t)); };
    for (let i = 0; i < n; i++) {
      const of = r.range(-0.16, 0.16), w = r.range(0.85, 1.2), end = r.range(0.9, 0.98), ps = [], rs = []; for (let k = 0; k <= N; k++) { const t = k / N * end, a = a0 + (i + of) / n * TAU + tw * t + 0.25 * Math.sin(t * 9 + i * 2), R = rho(t) * (1 + 0.12 * Math.sin(i * 3.1 + t * 6)); ps.push([Math.cos(a) * R + lx * t * t, t * 0.95 - 0.05, Math.sin(a) * R + lz * t * t]); rs.push(0.0185 * w * mix(1.35, 0.35, Math.pow(k / N, 0.8))); }
      b.m({ flex: 0, tr: 0 }).tube(ps, rs, [8, 6, 3][q.l], { bark: i * 0.13 % 0.5, fn: (t, a) => 1 + 0.1 * Math.sin(a * 3 + t * 11), col: t => mix3(mul(P.bark, 0.6 + 0.7 * t), P.leaf[i0], 0.3 * ss(0.55, 1, t)) });
      const e = ps[N], d = norm(sub(e, ps[N - 1])); tips.push({ p: e, d });
      for (let k = 0; k < (q.l > 1 ? 1 : 2); k++) { const p = ps[N - 1 - k * [2, 1, 1][q.l]], v = norm([d[0] * (0.7 - k * 0.9) + r.range(-0.5, 0.5), r.range(0.5, 0.9), d[2] * (0.7 - k * 0.9) + r.range(-0.5, 0.5)]), z = mad(p, v, r.range(0.07, 0.13)); if (q.l < 2) b.tube([p, z], [0.007, 0.003], q.l ? 3 : 5, { bark: 0.2, col: () => mul(P.bark, 1.1) }); tips.push({ p: z, d: v }); }
      if (q.l < 2) for (let k = 0; k < 2; k++) { const p = ps[1], a = Math.atan2(ps[0][2], ps[0][0]) + (k - 0.5) * 0.8, c = Math.cos(a), s = Math.sin(a); b.tube([ps[1], [p[0] + c * 0.05, 0.03, p[2] + s * 0.05], [p[0] + c * 0.13, -0.03, p[2] + s * 0.13]], [0.016, 0.012, 0.005], q.l ? 3 : 6, { bark: 0.1, col: () => mul(P.bark, 0.6) }); }
    }
    for (let i = 0, m = [16, 9, 4][q.l]; i < m; i++) { const u = i / m, a = i * 2.4, y = mix(0.33, 0.62, u), R = bl * 0.42 * Math.sin(Math.PI * mix(0.15, 0.9, u)), s = mix(0.03, 0.014, Math.abs(u * 2 - 0.8)) * [1, 1.15, 1.5][q.l] * r.range(0.75, 1.2), c = [Math.cos(a) * R + lx * y * y, y, Math.sin(a) * R + lz * y * y]; if (!q.l) b.m({ c: P.bark, glow: 0, tr: 0.2, flex: 0 }).tube([c, [lx * 0.45, 0.7, lz * 0.45]], [0.0016, 0.0012], 3); b.m({ glow: 0.29, tr: 0.8, ro: 0.35, flex: 0 }).ball(c, [s, s * 1.35, s], [11, 7, 4][q.l], { col: d => mix3(mul(g, 0.2), mix3(g, [1, 1, 1], 0.22), 0.5 - 0.5 * d[1]) }); } // fruit
    b.mat.glow = 0; crown(b, r, q, tips, { c0: P.leaf[i0], c1: mix3(P.leaf[1 - i0], P.leaf[2], 0.35), R: 0.085, sq: 0.55, n: 13, L: 0.1, far: 9, up: 2.2, low: 0.2, sun: 0.4, droop: 0.12, fat: 0.95 });
  },
  // Fire worlds: a leafless, twisted bush with embers at its tips.
  coral(b, r, P, q) {
    const T = grow(r, { L: 0.32, R: 0.03, k: 3, fork: [2, 3], spread: [0, 0.6, 0.7, 0.7], len: [0.55, 0.85], lift: [0, 0.08, 0.12, 0], wob: 0.32, thin: 0.68, room: 0.01, flare: 1.4 });
    wood(b, q, T, P, P.bark, null); if (q.l < 2) for (const t of T.tips) b.m({ c: P.leaf[0], glow: 0.3, tr: 0.2 }).ball(t.p, 0.006, 4); b.mat.glow = 0;
  },
  // Tidal worlds: fan tree. Crooked limbs, each ending in one ribbed, ruffled fan set like a sail to the light, which shines through it.
  fan(b, r, P, q) {
    const T = grow(r, { L: 0.36, R: 0.034, k: 2, fork: [2, 3], spread: [0, 0.7, 0.62], len: [0.55, 0.85], lift: [0.05, 0.12, 0.1], wob: 0.26, thin: 0.66, room: 0.2, flare: 1.1 }), K = [12, 6, 3][q.l], M = [24, 10, 5][q.l], i0 = r.int(0, 1); wood(b, q, T, P, P.bark, null);
    T.tips.forEach((t, i) => {
      const out = norm([t.p[0] + t.d[0] * 0.3, 0, t.p[2] + t.d[2] * 0.3 + 1e-3]), el = r.range(0.75, 1.3), L = r.range(0.21, 0.33), S = r.range(0.75, 1.15), tw = r.range(-0.5, 0.5), sd = norm([-out[2] + out[0] * tw, r.range(-0.15, 0.15), out[0] + out[2] * tw]), d = norm([out[0] * Math.cos(el), Math.sin(el), out[2] * Math.cos(el)]), nm = norm(cross(sd, d)), nn = nm[1] < 0 ? mul(nm, -1) : nm, rf = r.range(4, 7), ph = r() * TAU, cp = r.range(-0.06, 0.2), k0 = r.range(0.8, 1.1), c0 = mul(mix3(P.leaf[i0], P.bark, 0.25), k0), c1 = mul(P.leaf[1 - i0], k0), c2 = mix3(P.leaf[2], P.leaf[1 - i0], 0.35), o = mad(t.p, t.d, -0.01), st = b.p.length / 3, j0 = b.i.length;
      for (let k = 0; k <= K; k++) { const v = Math.pow(k / K, 0.85), ring = 0.5 + 0.5 * Math.sin(v * 31 + 3 * Math.sin(ph)); for (let m = 0; m <= M; m++) { const u = m / M * 2 - 1, g = u * S * (0.5 + 0.5 * ss(0, 0.35, v)), R = 0.008 + L * v * (1 - 0.2 * u * u + 0.06 * v * v * Math.cos(u * 9 + ph)), f = v < 0.3 ? 3 : v < 0.62 ? 6 : 12, rib = Math.pow(Math.abs(Math.cos(Math.PI * f * u / 2)), 4), up = L * (cp * v * v + 0.1 * Math.pow(v, 2.2) * Math.sin(u * rf + ph) + 0.05 * Math.pow(v, 5) * Math.sin(u * rf * 3.1 + ph * 2)) + (q.l ? 0 : 0.0035 * rib);
        b.m({ tr: 0.62, ro: 0.74, flex: 0.15 * v }); b.v([0, 1, 2].map(e => o[e] + (d[e] * Math.cos(g) + sd[e] * Math.sin(g)) * R + nn[e] * up), nn, mul(mix3(mix3(c0, c1, ss(0.05, 0.6, v)), c2, ss(0.55, 1, v) * 0.8), (q.l ? 0.72 : 0.42 + 0.62 * rib) * (0.82 + 0.28 * ring) * (0.62 + 0.5 * v))); } }
      for (let k = 0; k < K; k++) for (let m = 0; m < M; m++) { const e = st + k * (M + 1) + m; b.q(e, e + 1, e + M + 2, e + M + 1); } b.smooth(st, j0);
    });
  },
  // A stand of ribbed, waxy columns from one root.
  column(b, r, P, q) {
    const c = mix3(P.leaf[0], P.rock[1], 0.18), rib = r.int(7, 9), n = [r.int(6, 9), 6, 4][q.l];
    for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.6, d = i ? 0.05 + 0.028 * i : 0, h = i ? r.range(0.35, 0.92) : 1, x = Math.cos(a), z = Math.sin(a), R = r.range(0.034, 0.05), [p, w] = curve([[x * d * 0.4, -0.05, z * d * 0.4], [x * d, h * 0.25, z * d], [x * d * 1.25, h * 0.7, z * d * 1.25], [x * d * 1.3, h * 0.95, z * d * 1.3], [x * d * 1.3, h, z * d * 1.3]], [R * 0.8, R, R * 0.92, R * 0.7, R * 0.12], [10, 4, 2][q.l]);
      b.m({ tr: 0.1, ro: 0.55, flex: 0, glow: 0 }).tube(p, w, [rib * 2, rib, 4][q.l], { fn: (t, f) => (q.l ? 1 : 1 + 0.2 * Math.cos(f * rib)) * (1 + 0.05 * Math.sin(t * 40 * h)), col: (t, f) => mul(mix3(c, P.sand, (0.25 + 0.25 * Math.cos(f * rib)) * (0.4 + 0.6 * t)), (0.5 + 0.55 * t) * (0.7 + 0.35 * Math.cos(f * rib))) });
      if (!q.l && i % 2 === 0) for (let j = 0; j < 4; j++) { const f = j / 4 * TAU; b.m({ tr: 0.6 }); b.leaf([x * d * 1.3, h * 0.995, z * d * 1.3], norm([Math.cos(f), 1.1, Math.sin(f)]), [-Math.sin(f), 0, Math.cos(f)], 0.035, 0.01, [0, 1, 0], P.leaf[2]); } }
  },
  // A swollen water-storing trunk under a thin crown.
  bubble(b, r, P, q) { const T = grow(r, { L: 0.62, R: 0.055, k: 3, fork: [3, 4], spread: [0, 0.85, 0.7, 0.6], len: [0.3, 0.5], lift: [0, 0.05, 0.2, 0.1], wob: 0.1, thin: 0.62, room: 0.05, flare: 0.5 }); T.bulge = 0.9; wood(b, q, T, P, mix3(P.bark, P.rock[1], 0.35), null); crown(b, r, q, T.tips, { c0: P.leaf[0], c1: P.leaf[1], R: 0.062, sq: 0.5, n: 7, L: 0.075, far: 9, up: 2.4, low: 0.2, fat: 0.9 }); },
  // Cold worlds: seracs, towers of old blue ice that broke out of a glacier and lean with the wind. Hot worlds: a stand of six-sided basalt columns.
  shard(b, r, P, q) {
    if (!P.icy) { const a0 = r() * TAU, tl = [r.range(-0.16, 0.16), 0, r.range(-0.16, 0.16)], S = 0.044, n1 = vnoise(r() * 1e6), N = [8, 7, 4][q.l], lp = [1, 1.15, 1.8][q.l]; b.m({ tr: 0, ro: 0.75, flex: 0, glow: 0 });
      for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const x = (i + (j & 1) * 0.5) * S * 1.732 * lp, z = j * S * 1.5 * lp, d = Math.hypot(x, z * 0.8) / (0.5 + 0.26 * n1([x * 3, 9, z * 3])); if (d > 1) continue; const h = Math.max(0.02, (1 - Math.pow(d, 1.7) * 0.92) * (0.72 + 0.75 * n1([x * 4.5, 1, z * 4.5])) + 0.1 * n1([x * 31, 3, z * 31])), c = mul(mix3(P.rock[0], P.rock[1], 0.3 + 0.5 * n1([x * 19, 7, z * 19])), 1.15), top = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6, e = (k + 1) / 6 * TAU + Math.PI / 6, m = [Math.cos((a + e) / 2), 0, Math.sin((a + e) / 2)], pt = (f, y) => [x + Math.cos(f) * S * lp * 0.97 + tl[0] * y, y, z + Math.sin(f) * S * lp * 0.97 + tl[2] * y]; b.q(b.v(pt(a, -0.12), m, mul(c, 0.35)), b.v(pt(e, -0.12), m, mul(c, 0.35)), b.v(pt(e, h), m, c), b.v(pt(a, h), m, c)); top.push(b.v(pt(a, h), [0, 1, 0], mul(c, 1.3))); } for (let k = 1; k < 5; k++) b.t(top[0], top[k], top[k + 1]); } return; }
    // the block is split by crevasses into leaning columns, each with worn beds in its walls and its own cap of snow
    const n = [11, 8, 5][q.l], K = [15, 6, 2][q.l], M = [3, 1, 1][q.l], w0 = r() * TAU, ln = r.range(0.14, 0.34), wx = Math.cos(w0) * ln, wz = Math.sin(w0) * ln, n1 = vnoise(r() * 1e6), dp = mix3(P.sea[0], [0.02, 0.22, 0.36], 0.7), lt = [0.6, 0.87, 0.94], rim = Array.from({ length: 8 }, (_, k) => [k / 8 * TAU + r.range(-0.22, 0.22), r.range(0.36, 0.5)]), beds = Array.from({ length: 40 }, () => r()), cell = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + r.range(-0.4, 0.4), d = 0.37 * Math.sqrt((i + 0.25) / n); const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.85, up = 0.5 + 0.5 * (x * Math.cos(w0) + z * Math.sin(w0)) / 0.37; return { x, z, H: mix(0.3, 1, Math.pow(clamp(up, 0, 1), 0.8)) * r.range(0.78, 1) * (1 - 0.25 * Math.pow(d / 0.37, 3)), t: [Math.cos(w0) * 0.75 + r.range(-0.45, 0.45), Math.sin(w0) * 0.75 + r.range(-0.45, 0.45)] }; });
    const cut = (g, nx, nz, o) => { const out = []; for (let i = 0; i < g.length; i++) { const A = g[i], B = g[(i + 1) % g.length], a = A[0] * nx + A[1] * nz - o, b = B[0] * nx + B[1] * nz - o; if (a <= 0) out.push(A); if (a * b < 0) { const t = a / (a - b); out.push([mix(A[0], B[0], t), mix(A[1], B[1], t)]); } } return out; };
    for (const c of cell) {
      let g = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [a, R] of rim) g = cut(g, Math.cos(a), Math.sin(a), R); for (const e of cell) if (e !== c) { const dx = e.x - c.x, dz = e.z - c.z, l = Math.hypot(dx, dz); g = cut(g, dx / l, dz / l, (dx * (e.x + c.x) + dz * (e.z + c.z)) / 2 / l - 0.006); } if (g.length < 3) continue;
      const mx = g.reduce((s, e) => s + e[0], 0) / g.length, mz = g.reduce((s, e) => s + e[1], 0) / g.length, R = Math.max(...g.map(e => Math.hypot(e[0] - mx, e[1] - mz))), ring = [], ice = (x, y, z) => mix3(mix3(dp, lt, clamp(0.12 + 0.62 * Math.pow(y, 1.1) + 0.35 * n1([x * 7, y * 16, z * 7]) + 0.18 * (beds[Math.floor(y * 26 + 9)] - 0.5), 0, 1)), P.snow, 0.6 * ss(0.06, 0, y));
      const at = (e, v) => { const top = c.H + (c.t[0] * (e[0] - mx) + c.t[1] * (e[1] - mz)), y = mix(-0.3, top, v), k = 1 - 0.2 * v - (0.09 / R) * (0.35 * beds[Math.floor((y + 0.02 * n1([e[0] * 4, 1, e[1] * 4])) * 19 + 8)] + 0.55 * n1([e[0] * 5, y * 4, e[1] * 5]) + 0.3 * Math.abs(n1([e[0] * 13, y * 9, e[1] * 13]))); return [mx + (e[0] - mx) * k + wx * y, y, mz + (e[1] - mz) * k + wz * y]; };
      for (let i = 0; i < g.length; i++) { const A = g[i], B = g[(i + 1) % g.length], st = b.p.length / 3, j0 = b.i.length, nn = norm([(A[0] + B[0]) / 2 - mx, 0.1, (A[1] + B[1]) / 2 - mz]); b.m({ tr: 0.62, ro: 0.13, flex: 0, glow: 0 }); for (let h = 0; h <= M; h++) { const e = [mix(A[0], B[0], h / M), mix(A[1], B[1], h / M)]; for (let k = 0; k <= K; k++) { const u = at(e, k / K); b.v(u, nn, ice(u[0], u[1], u[2])); } if (h < M) ring.push(at(e, 1)); } for (let h = 0; h < M; h++) for (let k = 0; k < K; k++) { const a = st + h * (K + 1) + k; b.q(a, a + K + 1, a + K + 2, a + 1); } b.smooth(st, j0); }
      const st = b.p.length / 3, j0 = b.i.length, m = ring.length, cx = ring.reduce((s, e) => s + e[0], 0) / m, cy = ring.reduce((s, e) => s + e[1], 0) / m, cz = ring.reduce((s, e) => s + e[2], 0) / m, th = 0.025 + 0.16 * R; b.m({ ro: 0.85 }); for (const [k, y] of [[1, -0.012], [1.04, 0.15], [0.98, 0.6], [0.66, 0.92]]) for (const e of ring) b.v([cx + (e[0] - cx) * k, mix(e[1], cy, k < 0.9 ? 0.34 : 0) + th * y * (1 + 0.7 * n1([e[0] * 9, 3, e[2] * 9])), cz + (e[2] - cz) * k], [0, 1, 0], y < 0 ? mul(P.snow, 0.7) : P.snow); const ce = b.v([cx, cy + th, cz], [0, 1, 0], P.snow);
      for (let k = 0; k < 4; k++) for (let i = 0; i < m; i++) { const a = st + k * m + i, e = st + k * m + (i + 1) % m; if (k < 3) b.q(a, e, e + m, a + m); else b.t(a, e, ce); } b.smooth(st, j0);
    }
  }
};
const FERN = [0, 0, 0.5, 0.5], REED = [0.5, 0, 1, 0.5], HERB = [0, 0.5, 0.5, 1], HEADS = [0.575, 0.78, 0.925, 0.985], pet = (lo, hi, k = 0.62) => v => v < k ? mul(lo, 0.5 + 0.8 * v) : hi; // colour along a card
const PLANTS = {
  fern(b, r, P, q) { const n = [r.int(9, 13), 7, 5][q.l]; b.m({ tr: 0.55, ro: 0.6 }); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.4, u = i / n, L = r.range(0.75, 1.1); frond(b, [0, -0.03, 0], [Math.cos(a), 0, Math.sin(a)], L, L * 0.24, { k: [6, 3, 2][q.l], rise: mix(1.35, 0.85, u), fall: mix(1.0, 0.85, u), vee: 0.35, flex: 0.45, c: mul(mix3(P.leaf[0], P.g[1], 0.2 + 0.4 * r()), r.range(0.75, 1.1)) }); } },
  // Cup-shaped flowers over a rosette.
  flower(b, r, P, q, pick) { const c = P.leaf[pick ?? r.int(1, 2)], np = q.l ? 4 : 6, hr = P.flora || mix3(P.g[0], P.leaf[0], 0.5); b.m({ tr: 0.5, ro: 0.6, flex: 0.2 }); for (let i = 0, n = [5, 3, 2][q.l]; i < n; i++) { const a = i * 2.4 + r(), d = [Math.cos(a), 0, Math.sin(a)], L = r.range(0.45, 0.7); frond(b, [0, -0.02, 0], d, L, L * 0.2, { k: q.l ? 2 : 4, rise: 1.1, fall: 0.9, vee: 0.3, c: hr }); }
    for (let i = 0; i < [8, 6, 4][q.l]; i++) { const a = i * 2.4, d = 0.12 + 0.13 * Math.sqrt(i) + r() * 0.06, x = Math.cos(a) * d, z = Math.sin(a) * d, h = r.range(0.55, 1), t = [x * 1.35, h, z * 1.35], s = r.range(0.75, 1.2); b.m({ c: mul(hr, 0.8), tr: 0.4, glow: 0, flex: 0.3 }); if (q.l < 2) b.tube([[x * 0.4, -0.05, z * 0.4], [x * 1.1, h * 0.6, z * 1.1], t], [0.012, 0.009, 0.008], 3); b.m({ tr: 0.7, flex: 0.45 }); const op = r.range(0.25, 0.9); for (let k = 0; k < np; k++) { const f = k / np * TAU + i, dir = norm([Math.cos(f), op, Math.sin(f)]); b.leaf(t, dir, [-Math.sin(f), 0, Math.cos(f)], 0.13 * s, 0.042 * s * (q.l ? 1.6 : 1), [0, 1, 0], mul(c, r.range(0.8, 1.1))); } if (!q.l) b.m({ c: mix3(P.leaf[2], [0.9, 0.7, 0.2], 0.5), glow: P.glow ? 0.4 : 0 }).ball(add(t, [0, 0.012, 0]), 0.018 * s, 5); } b.mat.glow = 0; },
  tuft(b, r, P, q) { b.m({ tr: 0.55, ro: 0.7 }); for (let i = 0, n = [44, 16, 9][q.l]; i < n; i++) { const a = r() * TAU, d = r() * 0.16, h = r.range(0.45, 1), o = [Math.cos(a), 0, Math.sin(a)], W = 0.012 * [1, 1.6, 2.6][q.l], sd = [-o[2] * W, 0, o[0] * W], n0 = norm([o[0], 1, o[2]]), p = t => [o[0] * (d + t * t * h * 0.55), h * t * (1 - 0.18 * t), o[2] * (d + t * t * h * 0.55)], c = mix3(P.g[1], P.g[2], r()); let l = null; for (let k = 0; k <= 3; k++) { const t = k / 3, w = 1 - t * 0.9, m = p(t), A = b.v(mad(m, sd, w), n0, mul(c, 0.35 + 0.75 * t), t * 0.7), B = b.v(mad(m, sd, -w), n0, mul(c, 0.35 + 0.75 * t), t * 0.7); if (l) b.q(l[0], A, B, l[1]); l = [A, B]; } } },
  pad(b, r, P, q) { const n = r.int(6, 9); b.m({ tr: 0.65, ro: 0.4 }); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.5, L = r.range(0.7, 1.1), W = L * r.range(0.24, 0.34), d = [Math.cos(a), 0, Math.sin(a)], sd = [-d[2], 0, d[0]], K = [7, 4, 2][q.l], c = mix3(P.leaf[0], P.g[1], r() * 0.5); let l = null; for (let k = 0; k <= K; k++) { const t = k / K, p = [d[0] * L * t * 0.85, L * (1.1 * t - 0.85 * t * t), d[2] * L * t * 0.85], w = W * Math.sin(Math.pow(t, 0.7) * 3.1) + 0.012, n0 = norm([d[0] * -0.2 + d[0] * t, 1, d[2] * t]), row = [-1, 0, 1].map(s => b.v(add(mad(p, sd, s * w), [0, s ? 0.05 * w / W : 0, 0]), norm(mad(n0, sd, -s * 0.4)), mul(c, (s ? 1 : 1.35) * (0.45 + 0.5 * t)), t * 0.5)); if (l) for (let s = 0; s < 2; s++) b.q(l[s], l[s + 1], row[s + 1], row[s]); l = row; } } },
  // Rosette of thick pointed blades with one tall stalk of nodding bells.
  bulb(b, r, P, q) {
    const g = P.glow || P.leaf[2], n = [15, 9, 6][q.l], K = [4, 2, 1][q.l], c0 = mix3(P.leaf[0], P.dry ? P.rock[1] : P.g[0], 0.35);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, u = i / n, L = mix(0.46, 0.26, u) * r.range(0.85, 1.15), d = [Math.cos(a), 0, Math.sin(a)], sd = [-d[2], 0, d[0]], el = mix(0.35, 1.5, u), c = mul(c0, r.range(0.75, 1.1)); b.m({ tr: 0.32, ro: 0.42, glow: 0, flex: 0.05 }); let l = null; for (let k = 0; k <= K; k++) { const t = k / K, y = L * (el * t - 0.35 * el * t * t) - 0.02, x = L * t / Math.hypot(1, el * 0.7), w = L * 0.13 * Math.pow(1 - t, 0.6) * (0.75 + 1.1 * t) + 0.002, row = [-1, 0, 1].map(s => b.v([d[0] * x + sd[0] * s * w, y + (s ? w * 0.55 : 0), d[2] * x + sd[2] * s * w], norm([sd[0] * -s * 0.6 - d[0] * 0.3, 1, sd[2] * -s * 0.6 - d[2] * 0.3]), mix3(mul(c, (s ? 1.1 : 0.7) * (0.45 + 0.6 * t)), P.leaf[2], ss(0.8, 1, t) * 0.7))); if (l) for (let s = 0; s < 2; s++) b.q(l[s], l[s + 1], row[s + 1], row[s]); l = row; } }
    const bx = r.range(-0.14, 0.14), bz = r.range(-0.14, 0.14), st = t => [bx * t * t, t * 0.98, bz * t * t]; b.m({ c: mix3(c0, P.bark, 0.4), tr: 0.3, flex: 0.1 }).tube([0, 0.5, 1].map(st), [0.014, 0.01, 0.005], q.l ? 3 : 6);
    for (let i = 0, m = [11, 6, 3][q.l]; i < m; i++) { const t = 0.5 + 0.48 * i / m, a = i * 2.4, e = st(t), d = [Math.cos(a), 0, Math.sin(a)], R = 0.034 * (1.25 - t * 0.7) * [1, 1.2, 1.7][q.l], h = add(e, [d[0] * R * 2, -R * 0.2, d[2] * R * 2]); b.m({ tr: 0.8, ro: 0.35, flex: 0.2, glow: P.glow ? 0.32 : P.hot ? 0.45 : 0 }).tube([h, add(h, [d[0] * R * 0.3, -R * 0.9, d[2] * R * 0.3]), add(h, [d[0] * R * 0.6, -R * 2, d[2] * R * 0.6])], [R * 0.25, R * 0.75, R * 1.05], [7, 4, 3][q.l], { col: k => mix3(mul(g, 0.45), mix3(g, [1, 1, 1], 0.25), k) }); } b.mat.glow = 0;
  },
  // Undergrowth.
  shrub(b, r, P, q) {
    const n = r.int(8, 11), tips = Array.from({ length: n }, (_, i) => { const a = i * 2.4 + r() * 0.5, R = 0.36 * Math.sqrt((i + 0.4) / n), d = norm([Math.cos(a) * R, 0.35, Math.sin(a) * R]); return { p: [Math.cos(a) * R, mix(0.78, 0.26, Math.pow(R / 0.36, 2)) * r.range(0.8, 1.1), Math.sin(a) * R], d }; });
    b.m({ flex: 0.05, tr: 0 }); if (q.l < 2) for (const t of tips) b.tube([[t.p[0] * 0.12, -0.05, t.p[2] * 0.12], [t.p[0] * 0.55, t.p[1] * 0.55, t.p[2] * 0.55], t.p], [0.014, 0.01, 0.004], 3, { bark: 0, col: () => mul(P.bark, 0.7) }); if (P.bareShrub) return;
    crown(b, r, q, tips, { c0: mul(mix3(P.leaf[0], P.g[0], 0.4), 0.85), c1: mix3(P.leaf[0], P.g[1], 0.6), R: 0.19, sq: 0.8, n: 9, L: 0.21, far: 5, low: 0.3 });
  },
  // Fallen trunk with its torn root plate, moss and ferns taking it over.
  log(b, r, P, q) {
    const R = 0.05, n1 = vnoise(r() * 1e6), ms = mossOf(P), top = P.icy ? [...P.snow, 1.4] : ms, sg = [12, 7, 4][q.l], [p, w] = curve([[-0.5, 0.05, 0], [-0.2, 0.045, 0.012], [0.15, 0.04, -0.01], [0.5, 0.03, 0.02]], [R * 1.15, R, R * 0.85, R * 0.6], [12, 5, 2][q.l]);
    b.m({ flex: 0, tr: 0 }).tube(p, w, sg, { bark: 0, fn: (t, a) => 1 + 0.07 * n1([t * 9, a, 1]) + 0.5 * Math.pow(1 - t, 10), col: (t, a) => { const u = Math.sin(a) * -1, k = top ? clamp(top[3] * (0.2 + 0.9 * u + 0.6 * n1([t * 7, a * 0.7, 4])), 0, 0.92) : 0; return mix3(mul(P.bark, 0.62 + 0.25 * n1([t * 13, a, 2])), top || P.bark, k); } });
    { const e = p[p.length - 1], we = w[w.length - 1], raw = mix3(P.bark, P.sand, 0.3), m = [13, 6, 0][q.l]; b.m({ tr: 0, ro: 0.95, c: mul(raw, 0.55), me: 0 }).ball(e, [0.004, we * 0.93, we * 0.93], Math.max(5, sg), {}); // it broke in the fall: a ring of splinters, long on one side
      for (let i = 0; i < m; i++) { const a = i * 2.4, d = we * 0.88 * Math.sqrt((i + 0.6) / m), y = Math.sin(a) * d, z = Math.cos(a) * d, L = (0.006 + 0.026 * Math.pow(r(), 2)) * (1.25 + Math.sin(a)); b.tube([[e[0] - 0.012, e[1] + y, e[2] + z], [e[0] + L * 0.55, e[1] + y * 1.03, e[2] + z * 1.03], [e[0] + L, e[1] + y * 1.05 + 0.002, e[2] + z * 1.05]], [we * 0.26, we * 0.17, 0.0006], 4, { bark: 0.3, col: t => mul(raw, 0.6 + 0.5 * t) }); } }
    { // the root plate it tore out of the ground: a ragged wheel of earth on edge, roots woven through it, thin broken ends all round, and the pit it left
      const S = [44, 18, 9][q.l], N = [7, 4, 2][q.l], RR = r.range(0.125, 0.165), n2 = vnoise(r() * 1e6), so = mix3(P.soil || P.bark, P.bark, 0.3), rim = a => RR * (0.86 + 0.24 * n2([Math.cos(a) * 0.7, Math.sin(a) * 0.7, 5]) + 0.07 * n2([Math.cos(a) * 1.9, Math.sin(a) * 1.9, 1])), cy = 0.055, X = (a, u, back) => -0.5 + (back ? 0.03 * (1 - u * u) : -0.028 * (1 - u * u * 0.8) + 0.03 * n2([Math.cos(a) * u * 5, Math.sin(a) * u * 5, 3])) + 0.012;
      for (const back of [1, 0]) { const st = b.p.length / 3, j0 = b.i.length; b.m({ tr: 0, ro: 0.95, me: 0, flex: 0, glow: 0 }); for (let j = 0; j <= N; j++) for (let s = 0; s <= S; s++) { const u = j / N, a = s / S * TAU, R1 = rim(a) * u, root = Math.pow(0.5 + 0.5 * Math.sin(a * 9 + 6 * n2([u * 2, a, 7])), 4) * u, y = cy + Math.sin(a) * R1; b.v([X(a, u, back) - (back ? 0 : 0.014 * root), Math.max(y, -0.03), Math.cos(a) * R1], [back ? 1 : -1, 0, 0], mul(mix3(so, P.bark, root), (0.4 + 0.45 * n2([y * 40, R1 * 30, a * 3]) + 0.35 * root) * (0.7 + 0.4 * u))); } for (let j = 0; j < N; j++) for (let s = 0; s < S; s++) { const a = st + j * (S + 1) + s; back ? b.q(a, a + S + 1, a + S + 2, a + 1) : b.q(a, a + 1, a + S + 2, a + S + 1); } b.smooth(st, j0); }
      for (let i = 0, m = [34, 12, 5][q.l]; i < m; i++) { const a = i * 2.39996 + r() * 0.4, R1 = rim(a), L = 0.02 + 0.075 * Math.pow(r(), 2.2), y = Math.sin(a), z = Math.cos(a), w = r.range(0.0022, 0.0062) * [1, 1.4, 2][q.l], k = r.range(-0.7, 0.7), d2 = [r.range(-0.7, 0.4), y + z * k, z - y * k]; if (cy + y * R1 < 0) continue; const p0 = [-0.495, cy + y * R1 * 0.8, z * R1 * 0.8], p1 = [-0.495 + r.range(-0.012, 0.008), cy + y * (R1 + L * 0.4), z * (R1 + L * 0.4)]; b.tube([p0, p1, mad(p1, norm(d2), L * 0.6), mad(mad(p1, norm(d2), L * 0.9), [0, -1, 0], L * 0.25)], [w * 1.6, w, w * 0.6, w * 0.2], q.l ? 3 : 4, { bark: 0.2, col: t => mul(mix3(P.bark, so, 0.3), 0.75 - 0.2 * t) }); }
    }
    for (let i = 0; i < (q.l > 1 ? 0 : 3); i++) { const x = r.range(-0.15, 0.4), a = r.range(0.4, 2.6), L = r.range(0.055, 0.1), e = [x + r.range(0.015, 0.05), 0.05 + Math.sin(a) * L, Math.cos(a) * L]; b.tube([[x, 0.05, 0], e], [0.015, 0.0095], q.l ? 4 : 6, { bark: 0, col: () => mul(P.bark, 0.7) }); b.tube([e, mad(e, norm(sub(e, [x, 0.05, 0])), r.range(0.012, 0.03))], [0.0094, 0.0008], q.l ? 3 : 5, { bark: 0.4, col: () => mul(mix3(P.bark, P.sand, 0.3), 0.8) }); }
    if (ms && q.l < 2) for (let i = 0; i < 9; i++) { const x = r.range(-0.45, 0.4), a = r() * TAU, L = r.range(0.07, 0.13), s = r() < 0.5 ? 0 : (r() < 0.5 ? 1 : -1); b.m({ tr: 0.55 }); frond(b, [x, s ? 0.0 : 0.088, s * 0.06], [Math.cos(a), 0, Math.sin(a)], L, L * 0.26, { k: q.l ? 2 : 4, rise: 1.0, fall: 0.95, vee: 0.3, c: mix3(P.leaf[0], P.g[0], 0.5) }); }
  },
  reeds(b, r, P, q) { const lo = mul(mix3(P.g[0], P.soil, 0.25), 0.8), hi = mix3(P.g[1], P.g[2], 0.45); b.m({ tr: 0.55, ro: 0.55 }); for (let i = 0, n = [12, 6, 3][q.l]; i < n; i++) { const a = r() * TAU, d = r.range(0.02, 0.3), f = i / n * TAU + r() * 0.8, L = r.range(0.5, 1.12) * (1 - 0.5 * d), sd = [Math.cos(a), 0, Math.sin(a)], k = r.range(0.75, 1.15), o = [Math.cos(f), Math.sin(f)], ln = 0.1 + d * 1.1; b.mat.flex = 0.5; b.card([o[0] * d, -0.08, o[1] * d], norm([o[0] * ln + r.range(-0.1, 0.1), 1, o[1] * ln + r.range(-0.1, 0.1)]), sd, L, L * r.range(0.22, 0.34), norm([o[0] * 0.5, 1, o[1] * 0.5]), v => mul(mix3(lo, mix3(hi, P.g[2], 0.5 * v), Math.min(1, v * 1.3)), (0.3 + 0.9 * v) * k), REED, { k: q.l ? 1 : 4, sag: r.range(0.08, 0.32), fold: 0, flat: 1, tap: 0.28 }); }
    for (let i = 0, n = [9, 5, 2][q.l]; i < n; i++) { const f = r() * TAU, d = r.range(0.02, 0.34), h = r.range(0.95, 1.32), o = [Math.cos(f), Math.sin(f)], ln = 0.12 + d * 0.5, x = [o[0] * d, -0.08, o[1] * d], y = [o[0] * (d + ln * 0.4), h * 0.6, o[1] * (d + ln * 0.4)], z = [o[0] * (d + ln), h, o[1] * (d + ln)], w = [1, 1.7, 3][q.l]; b.m({ glow: 0, ro: 0.7, me: 0, flex: 0.35, tr: 0.35 }).tube([x, y, z], [0.007 * w, 0.005 * w, 0.0035 * w], 3, { col: t => mul(mix3(lo, hi, t), 0.5 + 0.6 * t) }); b.m({ flex: 0.5, tr: 0.35 }).tube(...curve([mad(z, [0, -1, 0], 0.02), [z[0] + o[0] * 0.012, z[1] + 0.05, z[2] + o[1] * 0.012], [z[0] + o[0] * 0.05, z[1] + 0.1, z[2] + o[1] * 0.05], [z[0] + o[0] * 0.105, z[1] + 0.09, z[2] + o[1] * 0.105], [z[0] + o[0] * 0.15, z[1] + 0.03, z[2] + o[1] * 0.15]], [0.0035 * w, 0.0085 * w, 0.0115 * w, 0.008 * w, 0.001], [14, 5, 3][q.l]), q.l ? 3 : 6, { col: t => mul(mix3(P.bark, P.g[2], 0.45 + 0.4 * t), 0.95) }); } // tall stems with nodding seed heads
    for (let i = 0, n = [5, 2, 0][q.l]; i < n; i++) { const a = r() * TAU, d = r.range(0.1, 0.4), sd = [-Math.sin(a), 0, Math.cos(a)]; b.m({ tr: 0.4, flex: 0 }); b.card([Math.cos(a) * d, 0.03, Math.sin(a) * d], norm([Math.cos(a), 0.08, Math.sin(a)]), sd, r.range(0.35, 0.6), 0.07, [0, 1, 0], v => mul(mix3(P.g[2], P.soil, 0.35), 0.8), REED, { k: 1, sag: 0.05, fold: 0, flat: 1 }); } }, // stems that broke and lie flat
  // A dead tree that still stands: bare grey limbs, most of them snapped.
  snag(b, r, P, q) { const T = grow(r, { L: 0.44, R: 0.03, k: 2, fork: [2, 4], spread: [0, 0.8, 0.75], len: [0.35, 0.8], lift: [0, 0.05, 0.1], wob: 0.24, thin: 0.55, room: 0.02, flare: 1.1 }), g = mix3(P.bark, [0.42, 0.41, 0.4], 0.6); for (const l of T.limbs) if (l.k < 2 && r() < 0.45) { l.P = l.P.slice(0, 3); l.W = l.W.slice(0, 2).concat(l.W[2] * 0.3); } wood(b, q, T, P, g, mossOf(P)); },
  // A wide tussock of meadow grass: carries the meadow on beyond the drawn blades.
  sward(b, r, P, q) { const lo = mul(P.g[0], 0.7), hi = mul(mix3(P.g[1], P.g[2], 0.3), 0.74), n = [9, 4, 3][q.l]; b.m({ tr: 0.55, ro: 0.7 }); for (let i = 0; i < n; i++) { const a = i / n * Math.PI + r() * 0.4, f = r() * TAU, d = r.range(0, 0.35), L = r.range(0.38, 0.6), sd = [Math.cos(a), 0, Math.sin(a)], k = r.range(0.75, 1.1); b.mat.flex = 0.2; b.card([Math.cos(f) * d, -0.07, Math.sin(f) * d], norm([r.range(-0.2, 0.2), 1, r.range(-0.2, 0.2)]), sd, L, L * r.range(0.85, 1.1), norm([-sd[2] * 0.3, 1, sd[0] * 0.3]), v => mul(mix3(lo, hi, v), (0.45 + 0.75 * v) * k), REED, { k: q.l ? 1 : 3, sag: 0.3, fold: 0, flat: 1 }); } },
  // Flat-topped flower heads that stand in drifts.
  umbel(b, r, P, q, pick) { const c = P.leaf[pick ?? 2], hi = mix3(c, [1, 0.97, 0.9], r.range(0.1, 0.4)), lo = mix3(P.g[0], P.leaf[0], 0.4), n = [8, 5, 3][q.l]; b.m({ tr: 0.6, ro: 0.6 });
    for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.6, d = 0.34 * Math.sqrt((i + 0.3) / n), h = r.range(0.66, 1) * (1 - 0.5 * d), t = [Math.cos(a) * d, h, Math.sin(a) * d], f = r() * TAU, x = [Math.cos(f), r.range(-0.3, 0.3), Math.sin(f)], z = [-Math.sin(f), r.range(-0.3, 0.3), Math.cos(f)], L = r.range(0.2, 0.32) * [1, 1.15, 1.5][q.l], k = r.range(0.78, 1.1); b.m({ c: mul(lo, 0.8), glow: 0, flex: 0.2 });
      if (q.l < 2) b.tube(q.l ? [[t[0] * 0.2, -0.05, t[2] * 0.2], t] : [[t[0] * 0.2, -0.05, t[2] * 0.2], [t[0] * 0.75, h * 0.55, t[2] * 0.75], t], q.l ? [0.009, 0.006] : [0.009, 0.007, 0.005], 3, { col: v => mul(lo, 0.55 + 0.5 * v) });
      b.mat.flex = 0.4; b.card(mad(mad(t, x, -L / 2), [0, 1, 0], 0.012), norm(x), norm(z), L, L * 0.5, [0, 1, 0], v => mul(hi, k * (0.86 + 0.22 * Math.sin(Math.PI * v))), HEADS, { k: 2 - Math.min(1, q.l), sag: 0.16, fold: -0.16, flat: q.l ? 1 : 0 }); }
    for (let i = 0; i < (q.l < 2 ? 4 : 2); i++) { const a = i * 1.6 + r(), sd = [Math.cos(a), 0, Math.sin(a)]; b.mat.flex = 0.15; b.card([0, 0.0, 0], norm([-sd[2], 0.6, sd[0]]), sd, 0.5, 0.2, [0, 1, 0], mul(lo, 0.7), HERB, { k: 2 - Math.min(1, q.l), sag: 0.3, fold: 0.1 }); } },
  // Barren worlds: slabs thrown up by an impact.
  slab(b, r, P, q) { for (let i = 0, n = [3, 3, 2][q.l]; i < n; i++) { const st = b.p.length / 3, a = r() * TAU, s = i ? r.range(0.3, 0.6) : 1; rock(b, r() * 1e6 | 0, mul(P.rock[0], 1.2), mix3(P.rock[1], P.g[1], 0.3), [44, 16, 8][q.l], { cut: 18, lo: 0.4, bed: 0.03, sq: [0.85, 0.72, 0.24], y: 0.3 }); const tl = (i === 1 ? -1 : 1) * r.range(0.6, 1.15), c = Math.cos(tl), z = Math.sin(tl), ca = Math.cos(a), sa = Math.sin(a), ox = i ? Math.cos(a) * 0.5 : 0, oz = i ? Math.sin(a) * 0.5 : 0; for (let k = st; k < b.p.length / 3; k++) for (const [A, w] of [[b.p, 1], [b.n, 0]]) { const x = A[k * 3] * (w ? s : 1), y = A[k * 3 + 1] * (w ? s : 1), v = A[k * 3 + 2] * (w ? s : 1), v1 = v * c - y * z, y1 = v * z + y * c; A[k * 3] = x * ca - v1 * sa + w * ox; A[k * 3 + 1] = y1; A[k * 3 + 2] = x * sa + v1 * ca + w * oz; } } }, // plates of bedrock an impact has tipped up
  // Cold worlds: surf that froze as it broke. Snow lies on its back, light comes through the lip, icicles hang where the spray was.
  surf(b, r, P, q) {
    const n1 = vnoise(r() * 1e6), [nu, nz] = [[36, 60], [18, 24], [9, 10]][q.l], HW = 1.45, A = [[-1.35, -0.06], [-0.9, 0.1], [-0.5, 0.36], [-0.16, 0.69], [0.14, 0.92], [0.42, 1], [0.68, 0.985], [0.86, 0.9], [0.9, 0.78], [0.8, 0.79], [0.6, 0.82], [0.38, 0.77], [0.2, 0.63], [0.1, 0.42], [0.1, 0.2], [0.2, 0.04], [0.42, -0.07]],
      B = [[-1.35, -0.06], [-0.9, 0.1], [-0.5, 0.36], [-0.2, 0.64], [-0.04, 0.8], [0.05, 0.9], [0.12, 0.92], [0.17, 0.86], [0.17, 0.78], [0.14, 0.72], [0.12, 0.64], [0.1, 0.55], [0.08, 0.44], [0.08, 0.32], [0.1, 0.17], [0.2, 0.03], [0.42, -0.07]], C = [curve(A.map(p => [...p, 0]), A.map(() => 1), nu)[0], curve(B.map(p => [...p, 0]), B.map(() => 1), nu)[0]];
    // it cracked as it froze: every length between two cracks stands a little higher, lower or further out than the next
    const ck = []; for (let t = -1; t < 1;) { t += r.range(0.16, 0.5); ck.push([t, r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]); } const blk = t => ck.find(e => t < e[0]) || ck[ck.length - 1], gap = t => ck.reduce((m, e) => Math.min(m, Math.abs(t - e[0])), 1);
    const deep = mix3(P.sea[0], [0.02, 0.24, 0.38], 0.7), lit = [0.5, 0.86, 0.93], at = (u, t) => { const K = blk(t), cu = clamp((0.8 + 0.7 * n1([t * 1.6, 5, 1]) + 0.12 * K[3]) * (1 - Math.pow(Math.abs(t), 3)), 0, 1), h = Math.pow(1 - Math.pow(Math.abs(t), 2.2), 0.8) * (0.9 + 0.2 * n1([t * 1.5, 1, 7]) + 0.055 * K[1]) + 0.02, a = C[0][u], c = C[1][u]; return [mix(c[0], a[0], cu) * (0.35 + 0.65 * h) + 0.3 * n1([t * 1.3, 8, 2]) - 0.34 * t * t + 0.045 * K[2], mix(c[1], a[1], cu) * h, t * HW]; };
    const st = b.p.length / 3, j0 = b.i.length;
    for (let k = 0; k <= nz; k++) { const t = k / nz * 2 - 1; for (let u = 0; u <= nu; u++) { const p = at(u, t), a = at(Math.max(0, u - 1), t), c = at(Math.min(nu, u + 1), t), f = u / nu; let nx = -(c[1] - a[1]), ny = c[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const inn = ss(0.5, 0.58, f), fl = (n1([t * 21, f * 2, 3]) * 0.75 + n1([t * 47, p[1] * 3, 1]) * 0.35) * 0.05 * (inn + 0.9 * ss(0.05, 0.2, f) * ss(0.46, 0.34, f)) + 0.04 * n1([p[0] * 3, p[1] * 4, t * 5]) * (1 - inn) + inn * 0.035 * (Math.floor((p[1] + 0.04 * n1([t * 5, 2, 2])) * 13) % 3 - 1) - 0.05 * ss(0.022, 0, gap(t)) + 0.05 * ss(0.42, 0.48, f) * ss(0.6, 0.52, f) * n1([t * 33, 4, 4]);
      p[0] += nx * fl; p[1] += ny * fl; const sn = ss(0.25, 0.6, ny + 0.2 * n1([p[0] * 5, 2, t * 7])) * (1 - inn), v = ss(0, 1, p[1] + 0.2 * n1([t * 9, p[1] * 5, 4])), thin = ss(0.36, 0.48, f) * ss(0.7, 0.56, f), sk = 0.5 + 0.5 * n1([t * 38, p[1] * 2.2, 9]) + 0.4 * n1([t * 4, p[1] * 19, 6]); b.m({ flex: 0, glow: 0, tr: 0.62, ro: mix(0.14, 0.8, sn) });
      b.v(p, [nx, ny, 0], mix3(mix3(mix3(deep, lit, clamp(0.06 + Math.pow(v, 1.3) * 0.55 + 0.3 * (sk - 0.5), 0, 1)), [0.66, 0.95, 0.98], thin * 0.75), P.snow, Math.max(sn, 0.75 * ss(0.14, 0.02, p[1] + 0.05 * n1([t * 8, 1, 1]))))); } }
    for (let k = 0; k < nz; k++) for (let u = 0; u < nu; u++) { const a = st + k * (nu + 1) + u; b.q(a, a + nu + 1, a + nu + 2, a + 1); } b.smooth(st, j0);
    if (q.l < 2) { b.m({ tr: 0.62, ro: 0.12, glow: 0, flex: 0 }); for (let i = 0, n = [70, 26][q.l]; i < n; i++) { // icicles grow from the underside of the lip, where there is one
      const k = r.int(2, nz - 2), row = st + k * (nu + 1), V = u => b.p.slice((row + u) * 3, (row + u) * 3 + 3); let u = Math.round(nu * 0.45); for (let j = u; j < nu * 0.62; j++) if (V(j)[0] > V(u)[0]) u = j; u += r.int(1, q.l ? 1 : 3); const p = V(u), wall = V(Math.round(nu * 0.8)); if (p[0] - wall[0] < 0.2) continue; const L = Math.min(p[1] * 0.75, 0.04 + 0.36 * Math.pow(r(), 3.2)), z = p[2], w = 0.006 + 0.035 * L; b.tube([[p[0], p[1] + 0.025, z], [p[0] + 0.004, p[1] - L * 0.35, z], [p[0] + 0.012, p[1] - L, z]], [w * 1.5, w * 0.8, 0.0008], q.l ? 3 : 6, { col: f => mix3([0.6, 0.9, 0.95], [0.85, 0.97, 1], f) }); } }
  },
  // Dry worlds: towers of banded rock worn thin below their caps, several on one plinth.
  hoodoo(b, r, P, q) {
    const n = [r.int(4, 5), 4, 3][q.l], na = [30, 16, 9][q.l], dark = mul(P.rock[0], 0.42), pale = mix3(P.sand, [1, 0.95, 0.85], 0.35), base = [], a0 = r() * TAU; let y = 0; while (y < 1.2) { const th = r.range(0.018, 0.075), k = r(); base.push([y, th, k, k < 0.3 ? mul(P.rock[0], 1.15) : k < 0.55 ? mix3(P.rock[0], P.rock[1], 0.55) : k < 0.82 ? P.rock[1] : pale]); y += th; }
    for (let i = 0; i < n; i++) { const H = i ? r.range(0.3, 0.82) : 1, a = a0 + i * 2.3 + r.range(-0.4, 0.4), ds = i ? r.range(0.2, 0.34) : 0, cx = Math.cos(a) * ds, cz = Math.sin(a) * ds, n1 = vnoise(r() * 1e6), w = (0.085 + 0.055 * H) * r.range(0.85, 1.15), lx = r.range(-0.05, 0.05), lz = r.range(-0.05, 0.05), nk = r.range(0.62, 0.74), rows = [], fc = Array.from({ length: r.int(5, 7) }, (_, j, m) => [j * TAU / 6 + r.range(-0.35, 0.35), r.range(0.72, 1)]), fac = t => { let k = 1.12; for (const [f, o] of fc) { const c = Math.cos(t - f); if (c > 0.1) k = Math.min(k, o / c); } return k; }, st = b.p.length / 3, j0 = b.i.length; b.m({ tr: 0, ro: 0.95, flex: 0, glow: 0 });
      const N = [Math.round(74 * H) + 10, Math.round(26 * H) + 6, 9][q.l]; for (let k = 0; k <= N; k++) rows.push(k / N);
      for (const v of rows) { const Y = v * H, bd = base.find(e => Y < e[0] + e[1]) || base[base.length - 1], cap = ss(0.835, 0.85, v), f = (Y - bd[0]) / bd[1], hard = 0.45 + 1.1 * ss(0.3, 0.7, bd[2]) - 0.3 * ss(0.75, 1, Math.abs(f * 2 - 1)), sh = mix(2.2, 1, ss(0, 0.26, v)) * mix(1, nk, ss(0.3, 0.8, v)); const R = w * mix(sh * (0.74 + 0.28 * hard), v > 0.999 ? 0 : v > 0.985 ? 0.75 : mix(1.38, 1.12, ss(0.88, 0.93, v) * 0.7 + ss(0.95, 0.985, v) * 0.5) * (1 - 0.12 * ss(0.86, 0.835, v)), cap);
        for (let j = 0; j <= na; j++) { const t = j / na * TAU, d = [Math.cos(t), 0, Math.sin(t)], m = mix(1, fac(t), 0.55 + 0.4 * cap) * (1 + (0.34 * n1([d[0] * 1.2, Y * 3.4, d[2] * 1.2]) + 0.12 * n1([d[0] * 3.4, Y * 9, d[2] * 3.4])) * (1 - 0.55 * cap)), c = cap > 0.5 ? mul(mix3(dark, P.rock[1], 0.22 + 0.3 * ss(0.93, 0.985, v)), 0.85 + 0.7 * n1([d[0] * 3, v * 9, d[2] * 3]) - 0.3 * ss(0.03, 0, Math.abs(v - 0.905))) : mul(bd[3], (0.78 + 0.34 * hard) * (0.8 + 0.5 * n1([d[0] * 2, Y * 6, d[2] * 2])) * mix(0.62, 1, ss(0.84, 0.72, v)) + 0.02); b.v([cx + lx * Y + d[0] * R * m, Y - 0.06, cz + lz * Y + d[2] * R * m], [d[0], v > 0.95 ? 0.8 : 0.05, d[2]], c); } }
      for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < na; j++) { const s = st + k * (na + 1) + j; b.q(s, s + na + 1, s + na + 2, s + 1); } b.smooth(st, j0); }
    const st = b.p.length / 3, j0 = b.i.length, n2 = vnoise(r() * 1e6); b.ball([0, -0.05, 0], [0.62, 0.15, 0.56], [30, 14, 8][q.l], { fn: d => 1 + 0.5 * n2(mul(d, 1.8)) + 0.12 * n2(mul(d, 6)), col: d => mul(mix3(P.rock[0], P.sand, 0.45 + 0.5 * n2(mul(d, 3))), 0.95) }); b.smooth(st, j0);
  },
  // A sea arch cut by the tide.
  arch(b, r, P, q) {
    const n1 = vnoise(r() * 1e6), sp = r.range(0.38, 0.46), N = [64, 52, 26][q.l], S = [36, 28, 16][q.l], pts = [], rad = [], big = r() < 0.5 ? 1 : -1, beds = []; for (let y = -0.3; y < 1.3;) { const h = r.range(0.045, 0.13), k = r(); beds.push([y, h, k]); y += h; }
    for (let i = 0; i <= N; i++) { const t = i / N, a = Math.PI * (1.1 - 1.2 * t), c = Math.cos(a), leg = ss(0.2, 1, Math.abs(c)); pts.push([Math.sign(c) * Math.pow(Math.abs(c), 0.8) * sp, Math.pow(Math.max(0, Math.sin(a)), 0.8) * 0.66 + Math.min(0, Math.sin(a)) * 0.6, 0.1 * Math.sin(t * 5 + 1)]); rad.push(mix(0.15, c * big > 0 ? 0.25 : 0.15, leg) * (1 + 0.5 * n1([t * 5, 3, 1]))); }
    const st = b.p.length / 3, j0 = b.i.length; b.m({ tr: 0, ro: 0.95, flex: 0, glow: 0 }).tube(pts, rad, S, { fn: (t, a) => Math.pow(Math.pow(Math.abs(Math.cos(a)), 3.4) + Math.pow(Math.abs(Math.sin(a)), 3.4), -1 / 3.4) });
    for (let k = st; k < b.p.length / 3; k++) {
      const p = [b.p[k * 3], b.p[k * 3 + 1], b.p[k * 3 + 2] * 1.35], nx = b.n[k * 3], ny = b.n[k * 3 + 1], nz = b.n[k * 3 + 2]; let y = p[1]; const flat = 0.8 + 0.07 * n1([p[0] * 3, 1, p[2] * 3]); if (y > flat) y = flat + (y - flat) * 0.16; // a level top, as the beds lie
      const yb = y + 0.05 * n1([p[0] * 1.5, 4, p[2] * 1.5]), bd = beds.find(e => yb < e[0] + e[1]) || beds[beds.length - 1], f = (yb - bd[0]) / bd[1], hard = ss(0.25, 0.75, bd[2]) - 0.4 * ss(0.7, 1, Math.abs(f * 2 - 1)), hl = Math.hypot(nx, nz) || 1, cl = 1 - ss(0, 0.13, Math.abs(n1([p[0] * 4.2, y * 1.1, p[2] * 4.2]))), push = 0.03 * (ss(0.3, 0.7, bd[2]) - 0.4) * ss(1.1, 0.7, Math.abs(f * 2 - 1)) + 0.11 * n1(mul(p, 2.1)) - 0.06 * cl + 0.03 * n1([p[0] * 9, y * 14, p[2] * 9]) - 0.05 * ss(0.09, 0.03, Math.abs(y - 0.05));
      b.p[k * 3] = p[0] + nx / hl * push * Math.min(1, hl * 1.5); b.p[k * 3 + 1] = y + (ny < 0 ? 0.05 * n1(mul(p, 6)) : 0); b.p[k * 3 + 2] = p[2] + nz / hl * push * Math.min(1, hl * 1.5);
      let c = mul(mix3(P.rock[0], mix3(P.rock[1], P.sand, 0.25), clamp(0.15 + 0.75 * bd[2] + 0.5 * n1([p[0] * 2, y * 7, p[2] * 2]), 0, 1)), 0.8 + 0.35 * hard - 0.4 * cl); c = mix3(c, mul(P.rock[0], 0.5), ss(0.11, 0.05, y)); c = mix3(c, mix3(P.sand, P.rock[1], 0.4), 0.55 * ss(0.03, 0, Math.abs(y - 0.125 - 0.03 * n1(mul(p, 5))))); const top = ss(0.35, 0.8, ny) * ss(0.7, 0.8, y); c = mix3(c, mul(mix3(P.g[0], P.g[1], 0.5 + n1(mul(p, 9))), 0.85), top * 0.92); // wet foot, a line of salt, turf on top
      for (let j = 0; j < 3; j++) b.c[k * 4 + j] = c[j]; }
    b.smooth(st, j0);
    if (q.l < 2) for (let i = 0; i < 5; i++) { const a = r() * TAU, s = r.range(0.05, 0.13), at = [Math.cos(a) * r.range(0.45, 0.7), 0, Math.sin(a) * 0.4], v0 = b.p.length / 3; rock(b, r() * 1e6 | 0, mul(P.rock[0], 0.8), P.rock[1], q.l ? 8 : 14, { cut: 13, lo: 0.42 }); for (let k = v0; k < b.p.length / 3; k++) for (let j = 0; j < 3; j++) b.p[k * 3 + j] = b.p[k * 3 + j] * s + at[j]; }
  }
};
function crystal(b, r, col, n, w, glow) {
  for (let i = 0; i < n; i++) {
    const d = norm([r.range(-0.6, 0.6) * (i ? 1 : 0.2), 1, r.range(-0.6, 0.6) * (i ? 1 : 0.2)]), L = i ? r.range(0.35, 0.8) : 1, R = w * r.range(0.5, 1) * (i ? 0.8 : 1.1), e = anyPerp(d), f = cross(d, e), o = [d[0] * 0.05, -0.06, d[2] * 0.05];
    b.m({ glow, tr: 0.7, ro: 0.12, flex: 0 });
    for (let k = 0; k < 6; k++) { const A = k / 6 * TAU, B = (k + 1) / 6 * TAU, a = add(mul(e, Math.cos(A)), mul(f, Math.sin(A))), c = add(mul(e, Math.cos(B)), mul(f, Math.sin(B))), m = norm(add(a, c)), P0 = mad(o, a, R * 0.8), P1 = mad(o, c, R * 0.8), Q0 = mad(mad(o, d, L * 0.78), a, R), Q1 = mad(mad(o, d, L * 0.78), c, R), T = mad(o, d, L), dk = mul(col, 0.12), n2 = norm(add(m, mul(d, 0.7))); b.q(b.v(P0, m, dk), b.v(P1, m, dk), b.v(Q1, m, col), b.v(Q0, m, col)); b.t(b.v(Q0, n2, col), b.v(Q1, n2, col), b.v(T, n2, mix3(col, [1, 1, 1], 0.5))); }
  }
  b.mat.glow = 0;
}
// Boulder: a ball cut by flat planes. o: cut planes, lo deepest cut, sq proportions, y centre height, bed ledges, top cover colour
function rock(b, seed, c1, c2, seg, o = {}) {
  const n1 = vnoise(seed), n2 = vnoise(seed + 9), r = rng(seed), pl = Array.from({ length: o.cut || 11 }, () => [r.dir(), r.range(o.lo || 0.5, 0.9)]), sq = o.sq || [r.range(0.42, 0.6), r.range(0.36, 0.56), r.range(0.42, 0.6)], bed = o.bed || 0, st = b.p.length / 3, j0 = b.i.length;
  const n3 = vnoise(seed + 21), fine = d => 0.5 * n3(mul(d, 3.1)) + 0.3 * n1(mul(d, 9)) + 0.2 * n2(mul(d, 17)), step = d => { const y = d[1] * 6.5 + 1.3 * n1(mul(d, 1.7)), f = y - Math.floor(y); return (h => h * h * (3 - 2 * h))(clamp(f * 1.7 - 0.35, 0, 1)) - f; }; // worn beds: a tread, then a short riser
  b.m({ ro: 0.95, tr: 0, flex: 0, glow: 0, me: 0 }).ball([0, o.y ?? 0.35, 0], sq, seg, { fn: d => { let k = 1; const hw = Math.hypot(d[0], d[2]), up = o.waist || d[1] >= 0 || hw < 1e-4, e = up ? d : [d[0] / hw, 0, d[2] / hw]; for (const [n, o] of pl) { const q = dot(e, n); if (q > 0.01) { const v = o / q + 0.02 * n2(mul(d, 5)), h = clamp(0.5 + (k - v) / 0.14, 0, 1); k = mix(k, v, h) - 0.035 * h * (1 - h); } } /* flat faces with worn edges */ if (o.waist) k *= mix(mix(1.15, 1 - o.waist, ss(-0.75, -0.3, d[1])), 1.12, ss(0.42, 0.56, d[1] + 0.12 * n1(mul(d, 3)))) * (d[1] > 0.6 ? mix(1, 0.9, ss(0.6, 1, d[1])) : 1); if (!up) k *= (1 - 0.1 * d[1]) / Math.max(0.42, hw); /* below the waist the walls go straight down */ return k * (1 + 0.1 * n1(mul(d, 2.5)) + 0.05 * n2(mul(d, 7)) + (seg > 20 ? 0.05 * fine(d) - 0.05 * ss(0.12, 0, Math.abs(n3(mul(d, 2.3)))) : 0) + (o.waist ? 0 : 0.045 * step(d)) + bed * Math.sin(d[1] * 17 + 1.5 * n1(mul(d, 2)))); }, col: d => { const c = mul(mix3(c1, c2, clamp(0.5 + 0.3 * d[1] + 0.4 * n1(mul(d, 4)) + bed * 5 * Math.sin(d[1] * 17 + 1.5 * n1(mul(d, 2))), 0, 1)), 0.55 + 0.45 * ss(-0.5, 0.1, d[1])); if (o.top) b.mat.me = ss(o.from ?? 0.3, (o.from ?? 0.3) + 0.5, d[1] + 0.3 * n2(mul(d, 3)) + 0.25 * n3(mul(d, 6))) * o.cover; return c; } }); b.mat.me = 0; b.smooth(st, j0);
}

const Q = l => ({ l, s: [1, 1.95, 3.7][l] });
// Returns, per slot, up to three levels of detail.
export function floraMeshes(w) {
  const out = [], P = { ...w.pal, icy: w.kind === 'glacial', hot: w.kind === 'ember', bareShrub: w.kind === 'ember' || w.kind === 'glacial', dry: w.dry || w.kind === 'ember' || w.kind === 'glacial' }; if (w.gas) return out;
  for (const f of [...w.flora, ...(w.extra || [])]) out[f.slot] = [0, 1, 2].map(l => { const b = new MB(), r = rng(f.seed); (f.type === 'tree' ? TREES : PLANTS)[f.kind](b, r, P, Q(l), f.pick); return b.build(); });
  const look = { verdant: { top: mul(P.g[0], 0.75), cover: 0.8, lo: 0.46, cut: 15, bed: 0.022, group: 1, sq: [0.62, 0.44, 0.52] }, archipelago: { bed: 0.03 }, lumen: { top: mul(P.g[1], 0.7), cover: 0.6, lo: 0.42, cut: 14, group: 1 }, glacial: { top: P.snow, cover: 0.95, from: 0.36, lo: 0.36, cut: 15, group: 1 }, dune: { bed: 0.05, waist: 0.4, sq: [0.36, 0.6, 0.34], y: 0.5, lo: 0.78, top: mul(P.rock[0], 0.75), cover: 0.75, from: 0.42 }, barren: { lo: 0.42, group: 1 }, ember: { lo: 0.4, cut: 15, group: 1 } }[w.kind] || {};
  const rk = (s, o) => [s === 1 ? 60 : 32, s === 1 ? 26 : 14, 9].map(g => { const b = new MB(); rock(b, hash(w.seed, s), P.rock[0], P.rock[1], g, o); const r = rng(hash(w.seed, s, 3)); if (o.group && g > 9) for (let i = 0; i < 10; i++) { const a = i * 1.7 + r() * 1.2, k = i < 3 ? r.range(0.24, 0.5) : r.range(0.05, 0.17), c = Math.cos(a), z = Math.sin(a), d = i < 3 ? r.range(0.42, 0.62) : r.range(0.5, 0.9), st = b.p.length / 3; rock(b, hash(w.seed, s, i + 9), P.rock[0], P.rock[1], i < 3 ? g >> 1 : g >> 2, o); for (let j = st * 3; j < b.p.length; j += 3) { const x = b.p[j], v = b.p[j + 2], nx = b.n[j], nz = b.n[j + 2]; b.p[j] = (x * c - v * z) * k + c * d; b.p[j + 1] = b.p[j + 1] * k * 0.9; b.p[j + 2] = (x * z + v * c) * k + z * d; b.n[j] = nx * c - nz * z; b.n[j + 2] = nx * z + nz * c; } } return b.build(); }); // a boulder and what has broken off it
  out[6] = w.kind === 'archipelago' ? [0, 1, 2].map(l => { const b = new MB(); PLANTS.arch(b, rng(hash(w.seed, 3)), P, Q(l)); return b.build(); }) : w.kind === 'dune' ? [0, 1, 2].map(l => { const b = new MB(); PLANTS.hoodoo(b, rng(hash(w.seed, 3)), P, Q(l)); return b.build(); }) : rk(1, look); out[7] = rk(2, w.kind === 'dune' ? { bed: 0.04 } : { ...look, cover: (look.cover || 0) * 0.6, group: 0 }); const g = P.glow || (w.kind === 'ember' ? hex('#ff9a40') : hex('#7fe0ff'));
  out[8] = [0, 1, 2].map(() => { const b = new MB(); crystal(b, rng(hash(w.seed, 4)), mul(g, 0.62), 11, 0.115, 0.2); return b.build(); });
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
