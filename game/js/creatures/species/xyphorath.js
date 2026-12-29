// Xyphorath: a pack hunter made of dark sinew bound in weathered bone. A long shield of a skull with two swept horns, a jaw that
// drops like a trapdoor, blades torn off the back, and hands far too large for it. Designed after the owner's own concept picture.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len, hex } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, RS = S(0.0873), RC = C(0.0873);
// The animal is traced on the picture: u right (forward), v down, x metres to its right. The picture looks from 65 degrees off the
// nose and stands on a slope; this undoes both.
const g = (u, v, x = 0) => { const a = u - 700, b = v - 500; return [x, (427 - b * RC + a * RS) / 140, 0.35 - (a * RC + b * RS + 59 * x) / 127]; };
const G = (L, s = 1) => L.map(([u, v, x = 0]) => { const p = g(u, v, x); p[0] *= s; return p; });

// ---- A sculpture in two materials: ropes of sinew, and flat bands of bone laid over them. All of it melts together, and it is
// skinned by rings cast outwards from a line inside, so long limbs cost few triangles and joints have no seams.
const seg = (q, x, y, z) => { // distance to one solid, measured in its own flattened space
  if (q.N) { const N = q.N, m = ((x - q.ax) * N[0] + (y - q.ay) * N[1] + (z - q.az) * N[2]) * q.g; x += N[0] * m; y += N[1] * m; z += N[2] * m; } else if (q.sx) x = q.mx + (x - q.mx) * q.sx;
  const px = x - q.ax, py = y - q.ay, pz = z - q.az, t = clamp((px * q.dx + py * q.dy + pz * q.dz) * q.il, 0, 1), ex = px - q.dx * t, ey = py - q.dy * t, ez = pz - q.dz * t; q.t = t; const l2 = ex * ex + ey * ey + ez * ez, r = q.ra + (q.rb - q.ra) * t; let d = Math.sqrt(l2) - r;
  if (q.cr) { const N = q.N, n = ex * N[0] + ey * N[1] + ez * N[2]; if (n > 0) { const w = 1 - Math.sqrt(Math.max(0, l2 - n * n)) / (r * 0.75); if (w > 0) d -= q.cr * r * w; } } return d; // a strut comes to a crest along its middle
};
// How far a place lies outside the print of a bone band on the skin. Painting by this keeps edges clean where the surface curves away.
const print = (q, x, y, z) => { const N = q.N, px = x - q.ax, py = y - q.ay, pz = z - q.az, m = px * N[0] + py * N[1] + pz * N[2]; if (Math.abs(m) > q.ra * 1.1 + 0.07) return 1; const X = px - N[0] * m, Y = py - N[1] * m, Z = pz - N[2] * m, t = clamp((X * q.ex + Y * q.ey + Z * q.ez) * q.el, 0, 1); return Math.hypot(X - q.ex * t, Y - q.ey * t, Z - q.ez * t) - q.ra - (q.rb - q.ra) * t; };
const hole = ([c, r, a, b, , tp], p) => { const Y = p[1] - c[1], Z = p[2] - c[2], y = (Y * a + Z * b) / r[1], z = (Z * a - Y * b) / (r[2] * Math.max(0.3, 1 - tp * y)), x = (p[0] - c[0]) / r[0]; return (1 - Math.sqrt(x * x + y * y + z * z)) * Math.min(r[1], r[2]); };
class Body {
  constructor() { this.q = []; this.cuts = []; }
  add(a, b, ra, rb, o, strut) {
    const q = { ax: a[0], ay: a[1], az: a[2], ra, rb, f: 1, k: o.k ?? 0.05, soft: o.soft ?? 0.06, strut: strut ? 1 : 0, b0: Array.isArray(o.bone) ? o.bone[0] : o.bone, b1: Array.isArray(o.bone) ? o.bone[1] : o.bone, t: 0 }; let B = b;
    if (o.N) { q.N = o.N; q.cr = o.crest ?? 0.3; q.f = o.flat ?? 0.7; q.g = 1 / q.f - 1; const h = dot(sub(b, a), o.N), e = mad(sub(b, a), o.N, -h); B = mad(b, o.N, h * q.g); q.ex = e[0]; q.ey = e[1]; q.ez = e[2]; q.el = 1 / Math.max(1e-9, dot(e, e)); } else if (o.thin) { q.mx = (a[0] + b[0]) / 2; q.sx = 1 / o.thin; q.f = Math.min(1, o.thin); q.ax = q.mx + (a[0] - q.mx) * q.sx; B = [q.mx + (b[0] - q.mx) * q.sx, b[1], b[2]]; }
    q.dx = B[0] - q.ax; q.dy = B[1] - q.ay; q.dz = B[2] - q.az; q.il = 1 / Math.max(1e-9, q.dx ** 2 + q.dy ** 2 + q.dz ** 2); q.c = mul(add(a, b), 0.5); q.R = len(sub(a, b)) / 2 + Math.max(ra, rb) * 1.05; q.cx = q.c[0]; q.cy = q.c[1]; q.cz = q.c[2]; this.q.push(q); return this;
  }
  // A rope of sinew from a to b. o: {bone | [from, to], k: melt, soft: how far bones share it, thin: sideways squash}
  rope(a, b, ra, rb, o) { return this.add(a, b, ra, rb, o, 0); }
  // Bone carved along points with their outward directions.
  band(k, P, N, rad, o) { const n = Math.max(2, (P.length - 1) * (o.fine || 2)), q = k.smooth(P, rad, n), m = k.smooth(N, rad, n), core = this.q.filter(e => !e.strut); q.forEach((e, i) => { const d = m[i].p = norm(m[i].p); if (!o.free) for (let j = 0; j < 5; j++) e.p = mad(e.p, d, -clamp(this.sd(e.p, core), -0.12, 0.12)); }); for (let i = 0; i < n; i++) this.add(q[i].p, q[i + 1].p, q[i].r, q[i + 1].r, { k: 0.03, soft: 0.06, ...o, N: norm(add(m[i].p, m[i + 1].p)), bone: o.bones ? o.bones(i / n) : o.bone }, 1); return this; }
  // Bone given on the drawing: [u, v, radius, x?]. Without x it lies on the sinew.
  lay(k, L, o) { const P = L.map(([u, v, r, x]) => g(u, v, x ?? this.drape(u, v) - 0.02)); return this.band(k, P, P.map(p => { const e = 0.04, d = a => this.sd([p[0] + a[0] * e, p[1] + a[1] * e, p[2] + a[2] * e]) - this.sd([p[0] - a[0] * e, p[1] - a[1] * e, p[2] - a[2] * e]); return norm([d([1, 0, 0]), d([0, 1, 0]), d([0, 0, 1])]); }), L.map(q => q[2]), o); }
  // A teardrop hollow: tp narrows its upper end.
  cut(c, r, w = 0, tp = 0, k = 0.03) { this.cuts.push([c, r, C(w), S(w), k, tp]); return this; }
  sd(p, L = this.q) {
    let d = 1e9; const X = p[0], Y = p[1], Z = p[2]; for (let i = 0; i < L.length; i++) {
      const q = L[i], x = X - q.cx, y = Y - q.cy, z = Z - q.cz, far = q.R + (d + q.k) / q.f; if (far < 0 || x * x + y * y + z * z > far * far) continue; // too far off to matter
      const e = seg(q, X, Y, Z) * q.f; if (d > 1e8) d = e; else { const h = q.k - Math.abs(d - e); d = Math.min(d, e) - (h > 0 ? h * h / q.k * 0.25 : 0); } }
    for (const q of this.cuts) { const k = q[4], e = hole(q, p), h = Math.max(k - Math.abs(d - e), 0); d = Math.max(d, e) + h * h / k * 0.25; } return d;
  }
  // Where the outer face lies under a point of the drawing.
  drape(u, v) { for (let x = 1.3; x > 0; x -= 0.02) if (this.sd(g(u, v, x)) < 0) return x; return 0.02; }
}
// The line through a limb, with a radius at each joint. at(t, angle): a place on its skin; 0 degrees faces outwards, 90 forwards.
class Limb {
  constructor(k, P, rad, wide = 0.8, bend = 3) { this.n = P.length - 1; this.h = bend; this.P = k.smooth(P, rad, this.n * 6); this.w = wide; this.wide = wide; }
  frame(t) { const f = clamp(t, 0, this.n) * 6, i = Math.min(this.n * 6 - 1, Math.floor(f)), k = f - i, A = this.P[i], B = this.P[i + 1], h = this.h, T = norm(sub(this.P[Math.min(this.n * 6, i + 1 + h)].p, this.P[Math.max(0, i - h)].p)), X = norm(mad([1, 0, 0], T, -T[0])); return { p: mix3(A.p, B.p, k), r: mix(A.r, B.r, k), T, X, F: cross(X, T) }; }
  dir(q, a) { return add(mul(q.X, C(a)), mul(q.F, S(a))); }
  at(t, a, lift = 0) { const q = this.frame(t), w = a * PI / 180; return add(q.p, add(mul(q.X, C(w) * q.r * this.w * (1 + lift)), mul(q.F, S(w) * q.r * (1 + lift)))); }
  bone(k, B, L, o) { return B.band(k, L.map(q => this.at(q[0], q[1], q[3] || 0)), L.map(q => this.dir(this.frame(q[0]), q[1] * PI / 180)), L.map(q => q[2]), o); }
}
const LODS = [1, 0.455, 0.235], EDGE = 0.045, TET = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
// Casts rings from a limb line onto a body. A first pass feels out the shape; the second crowds its points where bone meets sinew.
// o: {nt, na, cap (reach, in limb radii), ends: [round start, round end], half, twin, t: [from, to], dense(t), rel(t, a), paint, keep (below this t nothing is dropped, so the crook of a joint stays sealed)}
function wrap(k, B, L, o) {
  if (k.dry) return; const z = LODS[k.lod], nt = Math.max(3, Math.round(o.nt * z)), na = Math.max(4, Math.round(o.na * z)), rows = [], [e0, e1] = o.ends || [0, 0], [t0, t1] = o.t || [0, L.n], ne = k.lod > 1 ? 1 : 3, x = k.x, rel = k.lod < 2 ? o.rel : null, V = [], bare = !B.q.some(s => s.strut);
  for (let i = ne; i > 0 && e0; i--) rows.push([t0, -i / ne]); if (o.dense) { const c = [0], N = 200; for (let i = 0; i < N; i++) c.push(c[i] + o.dense(mix(t0, t1, (i + 0.5) / N))); for (let i = 0; i <= nt; i++) { const w = i / nt * c[N]; let j = 0; while (j < N - 1 && c[j + 1] < w) j++; rows.push([mix(t0, t1, (j + (w - c[j]) / (c[j + 1] - c[j])) / N), 0]); } } else for (let i = 0; i <= nt; i++) rows.push([mix(t0, t1, i / nt), 0]); for (let i = 1; i <= ne && e1; i++) rows.push([t1, i / ne]);
  const base = j => { if (!o.half) return j / na * 2 * PI - PI / 2; const a = j / na * 2 - 1; return (a * 0.72 + 0.28 * a * a * a) * PI / 2; }, edge = (p, list) => { let ds = 1e9; for (const s of list) if (s.strut && (p[0] - s.cx) ** 2 + (p[1] - s.cy) ** 2 + (p[2] - s.cz) ** 2 < (s.R + 0.25) ** 2) { const f = print(s, p[0], p[1], p[2]); if (f < ds) ds = f; } return ds; };
  const ring = rows.map(([t, e]) => {
    const q = L.frame(t), cap = q.r * (typeof o.cap === 'function' ? o.cap(t) : o.cap || 1.5), list = B.q.filter(s => len(sub(s.c, q.p)) < s.R + cap + 0.3), ce = C(e * PI / 2), se = S(e * PI / 2);
    const dir = (a, j) => { const d = add(mul(L.dir(q, a), ce), mul(q.T, se)); if (o.half && (j === 0 || j === na)) d[0] = 0; return d; }, cast = (d, r) => { if (r > 0 && B.sd(mad(q.p, d, r), list) > 0) r = 0; for (let n = 0; n < 40; n++) { const h = -B.sd(mad(q.p, d, r), list); if (h < 0.002 || r > cap) break; r += Math.max(h * 0.95, 0.004); } return r > cap ? cap : r; };
    const Q = { t, e, q, cap, list, dir, cast }; if (k.lod > 1 || bare) return Q; Q.r = []; const P = []; Q.w = []; let sum = 0; for (let j = 0; j <= na; j++) { const d = dir(base(j), j); Q.r[j] = cast(d, 0); P[j] = mad(q.p, d, Q.r[j]); P[j].e = edge(P[j], list); P[j].h = B.cuts.length ? Math.max(...B.cuts.map(c => hole(c, P[j]))) : -1; }
    for (let j = 0; j < na; j++) sum += Q.w[j] = len(sub(P[j + 1], P[j])); for (let j = 0; j < na; j++) { const n = Q.w[j] / (sum / na || 1), near = (g, h) => Math.exp(-((Math.min(Math.abs(g), Math.abs(h), g * h < 0 ? 0 : 9) / 0.05) ** 2)); Q.w[j] = (0.4 + 0.6 * Math.min(n, 3)) * (1 + 1.5 * near(P[j].e, P[j + 1].e) + 2.5 * near(P[j].h, P[j + 1].h)); }
    Q.rim = []; const LIP = -0.012; if (B.cuts.length) for (let j = 0; j < na; j++) { const A = P[j].h > LIP, Z = P[j + 1].h > LIP; if (A === Z) continue; let a = base(j), b = base(j + 1); for (let n = 0; n < 6; n++) { const m = (a + b) / 2, d = dir(m), h = mad(q.p, d, cast(d, 0)); if ((Math.max(...B.cuts.map(c => hole(c, h))) > LIP) === A) a = m; else b = m; } Q.rim.push([j, A ? b : a]); } return Q;
  });
  for (let i = 0; i < ring.length; i++) {
    const { t, e, q, cap, list, dir, cast, w: W0 } = ring[i], wide = k.lod ? list : B.q.filter(s => len(sub(s.c, q.p)) < s.R + cap + 1), cum = [0]; if (W0) for (let j = 0; j < na; j++) { let v = 0; for (let g = -3; g <= 3; g++) { const Q = ring[clamp(i + g, 0, ring.length - 1)]; v += (4 - Math.abs(g)) * Q.w[j]; } cum.push(cum[j] + v); }
    const snap = {}; if (W0) for (const [m, a] of ring[i].rim) { const f = (a - base(m)) / (base(m + 1) - base(m)), j = Math.round(mix(cum[m], cum[m + 1], f) / cum[na] * na); if (j > 0 && j < na) snap[j] = [m, f]; }
    for (let j = 0, m = 0; j <= na; j++) {
      let a = base(j), r = 0; if (W0) { const w = j / na * cum[na]; while (m < na - 1 && cum[m + 1] < w) m++; const [M, f] = snap[j] || [m, clamp((w - cum[m]) / (cum[m + 1] - cum[m]), 0, 1)]; a = mix(base(M), base(M + 1), f); r = Math.max(0, mix(ring[i].r[M], ring[i].r[M + 1], f) - 0.05); }
      const d = dir(a, j); r = cast(d, r); const p = mad(q.p, d, r); let n = [0, 0, 0]; for (const s of TET) n = mad(n, s, B.sd(mad(p, s, 0.016), list)); n = norm(n);
      let ao = 1; if (k.lod < 2) { let oc = 0, w = 1; for (const s of [0.06, 0.16, 0.36, 0.7]) { oc += w * Math.max(0, s - B.sd(mad(p, n, s), wide)) / s; w *= 0.72; } ao = clamp(1 - oc * 0.36, 0.34, 1); }
      let ds = edge(p, list), dm = 1e9; const D = list.map(s => { const g = seg(s, p[0], p[1], p[2]) * s.f; if (g < dm) dm = g; return [g, s.t]; }), W = new Map(), put = (b, w) => W.set(b, (W.get(b) || 0) + w);
      list.forEach((s, i) => { const w = Math.exp(-(D[i][0] - dm) / s.soft); if (w < 0.01) return; put(s.b0, w * (1 - D[i][1])); put(s.b1, w * D[i][1]); });
      let pos = p; if (rel && r > 0.01) { const g = ss(0, 0.05, ds), f = rel(t, a) * mix(0.35, 1, g), u = (rel(t, a + 0.03) * mix(0.35, 1, g) - f) / 0.03 / Math.max(r, 0.05), tan = norm(add(mul(q.X, -S(a)), mul(q.F, C(a)))); pos = mad(p, n, f); n = norm(mad(n, tan, -u)); } if (o.half && (j === 0 || j === na)) { pos = [0, pos[1], pos[2]]; n = norm([0, n[1], n[2]]); }
      const wa = o.half ? a + PI / 2 : Math.abs(((a - PI / 2 + 3 * PI) % (2 * PI)) - PI), c = { ds: ds + (o.thin ? o.thin(p) : 0), u: t / L.n * 0.3, v: sat(wa / PI + 0.03 * S(t * 6 + wa * 3) + 0.016 * S(t * 15 - wa * 8)), ao, glow: ds > 0 ? 0.014 : 0, thin: 0 }; if (o.paint) o.paint(p, n, c, t, a);
      c.s = sat(0.5 + c.ds / (2 * EDGE)); c.region = c.s <= 0 ? R.BODY : c.s >= 1 ? R.FIN : R.BELLY; V.push([pos, n, [...W], c, r >= cap]);
    }
  }
  for (const s of [1, -1]) { const st = x.p.length / 3; for (const [p, n, W, c] of V) k.vtx([p[0] * s, p[1], p[2]], [n[0] * s, n[1], n[2]], s < 0 ? W.map(([b, w]) => [o.twin(b), w]) : W, c); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < na; j++) { const a = st + i * (na + 1) + j; if (!(rows[i][0] < o.keep) && V[a - st][4] && V[a - st + 1][4] && V[a - st + na + 1][4] && V[a - st + na + 2][4]) continue; const b = a + 1, c = a + na + 2, d = a + na + 1, P = i => V[i - st][0]; if (len(sub(P(a), P(c))) <= len(sub(P(b), P(d)))) s > 0 ? x.i.push(a, b, c, a, c, d) : x.i.push(a, c, b, a, d, c); else s > 0 ? x.i.push(a, b, d, b, c, d) : x.i.push(a, d, b, b, d, c); } if (o.once) break; }
}
// A smooth patch of skin over a grid. f(u, v) gives {p, w, ...}; out(p) points away from the solid.
function patch(k, nu, nv, f, out, o = {}) {
  if (k.dry) return; const U = o.raw ? nu : k.seg(nu), V = o.raw ? nv : k.seg(nv), st = k.x.p.length / 3, e = 0.004; let turn = 0;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U, v = j / V, q = f(u, v), a = f(Math.min(1, u + e), v).p, b = f(Math.max(0, u - e), v).p, c = f(u, Math.min(1, v + e)).p, d = f(u, Math.max(0, v - e)).p; let n = cross(sub(a, b), sub(c, d)); const O = out(q.p, u, v); n = len(n) < 1e-10 ? norm(O) : norm(n); if (dot(n, O) < 0) { n = mul(n, -1); turn--; } else turn++; k.vtx(q.p, n, q.w, { region: R.BODY, u, v, s: 0, ...o, ...q }); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = st + i * (V + 1) + j; turn > 0 ? k.x.i.push(a, a + V + 1, a + V + 2, a, a + V + 2, a + 1) : k.x.i.push(a, a + V + 2, a + V + 1, a, a + 1, a + V + 2); }
}
// A scythe: a stout pale spar along the upper edge with a thin dark web hanging from it, drawn by its two edges.
// o: {out, th(t), rim(t), w(t), n, dark}
function scythe(k, top, bot, o) {
  if (k.dry) return; const n = k.seg(o.n || 22), one = top.map(() => 1), T = k.smooth(top, one, n).map(q => q.p), B = k.smooth(bot, one, n).map(q => q.p), P = [], V = [], st = k.x.p.length / 3, pre = o.pre || 0;
  const loop = k.lod > 1 ? [[0, 0], [0.5, 0.7], [1, 0], [0.5, -0.7]] : k.lod ? [[0, 0], [1.0, 1], [1.7, 0.42], [3, 0], [1.7, -0.42], [1.0, -1]] : [[0, 0.3], [0.45, 0.95], [1.0, 0.95], [1.45, 0.46], [2.2, 0.34], [3, 0.02], [2.2, -0.34], [1.45, -0.46], [1.0, -0.95], [0.45, -0.95]], Q = loop.length;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = T[i], w = len(sub(B[i], a)), b = o.twist ? mad(B[i], o.out, w * o.twist(t)) : B[i], i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), dir = sub(mix3(T[i1], B[i1], 0.5), mix3(T[i0], B[i0], 0.5)); let ac = sub(b, a); if (len(ac) < 1e-5) ac = sub(B[Math.max(0, n - 2)], T[Math.max(0, n - 2)]); let q = norm(cross(dir, ac)); if (dot(q, o.out) < 0) q = mul(q, -1);
    const rim = Math.min(0.4, 0.75 * o.rim(t) / Math.max(w, 1e-3)), row = []; for (const [c, e] of loop) { const v = k.lod > 1 ? c : c <= 1 ? c * rim : c <= 2.2 ? mix(rim, 0.72, (c - 1) / 1.2) : mix(0.72, 1, (c - 2.2) / 0.8), nick = v > 0.7 && o.torn ? o.torn(t) : 0; row.push(mad(mix3(a, b, v * (1 - nick)), q, e * o.th(t))); V[i * Q + row.length - 1] = v; } P.push(row);
  }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= Q; j++) {
    const J = j % Q, ii = Math.min(i, n - 1), A = sub(P[Math.min(n, ii + 1)][J], P[Math.max(0, ii - 1)][J]), b = sub(P[ii][(J + 1) % Q], P[ii][(J + Q - 1) % Q]), mid = mix3(T[ii], B[ii], 0.35); let N = cross(b, A); N = len(N) < 1e-9 ? o.out : norm(N); if (dot(N, sub(P[ii][J], mid)) < 0) N = mul(N, -1);
    const t = i / n, c = k.lod > 1 ? (J === 0 ? 0 : 1.6) : loop[J][0], pale = o.dark ? (o.dark > 1 ? 1 : 0.38) : 0.25; k.vtx(P[i][J], N, o.w(t), { region: c < 1.5 ? R.BELLY : R.FIN, s: c < 1.01 ? pale : 1, u: t, v: V[i * Q + J] * 0.6 + pre, thin: 0, ao: mix(0.55, 1, ss(0, 0.25, t)) * (c > 1.3 && c < 2.9 ? 0.8 : 1), glow: 0 });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < Q; j++) { const a = st + i * (Q + 1) + j; k.x.i.push(a, a + 1, a + Q + 2, a, a + Q + 2, a + Q + 1); }
}

export default {
  id: 'xyphorath', name: 'Xyphorath', kind: 'walker', height: 5.8, headSize: 1.55, head: 'head', size: [0.9, 1.08], young: 0.5, herd: [2, 4], walk: 1.7, run: 10.5, voice: 'horn', hunter: true, studioPal: 'verdant', biomes: ['verdant', 'dune', 'lumen', 'ember'], lookLimit: [1.05, 0.5],
  gait: { stride: 3.6, duty: 0.68, lift: 0.42, runDuty: 0.4, runSpeed: 9.5, bounce: 0.035 },
  build(k, r, P) {
    const sweep = r.range(0.9, 1.14), splay = r.range(0.76, 1.36), rise = r.range(-0.6, 1), wild = Array.from({ length: 60 }, () => r.range(-1, 1)), tone = r(), lod = k.lod;
    // ---- colour: the shield is old ivory, the struts a duller bone with worn pale rims, the sinew a dark warm aubergine
    const warm = c => { const l = Math.max(c[0], c[1], c[2], 1e-3); return [0.058 + 0.014 * c[0] / l, 0.034 + 0.01 * c[1] / l, 0.034 + 0.012 * c[2] / l]; }, age = 0.88 + 0.24 * tone, bone = mul(mix3(hex('#726257'), P.sand, 0.04 + 0.06 * tone), age), ivory = mul(mix3(hex('#b8a081'), P.sand, 0.05 + 0.08 * tone), age), grime = mix3(mul(bone, 0.3), hex('#3a2a2e'), 0.5), sinew = mix3([0.06, 0.037, 0.04], warm(P.rock[0]), 0.12 + 0.25 * tone), strand = mix3([0.18, 0.12, 0.122], mul(warm(P.rock[1]), 2.1), 0.1 + 0.15 * tone), cold = mix3([0.34, 0.7, 1], P.glow && P.glow[2] > P.glow[0] ? P.glow : P.sea[1][2] > P.sea[1][0] ? P.sea[1] : [0.34, 0.7, 1], 0.2);
    const base = { rough: 0.62, counter: 0.25, c: mul(grime, 0.8), bump: BUMP.WRINKLES, bumpScale: 21, bumpAmt: 0.7, glow: cold, glowAmt: 2.2, pulse: PULSE.BREATHE, pulseSpeed: 0.3, pulseFreq: 0.5 };
    const inner = { glow: [0.85, 0.42, 0.75], glowAmt: 0.2, pulse: PULSE.STEADY, pulseSpeed: 0 }; // light from within the flesh: far too faint to see as light, enough to keep shade from turning navy
    k.skin(R.BODY, { ...base, a: bone, b: mix3(bone, grime, 0.5), pattern: PATTERN.VEINS, scale: 11, sharp: 0 });
    // The border between bone and sinew: the relief here follows the distance to the edge, which draws a pale rim and a dark line under it.
    k.skin(R.BELLY, { ...base, a: mul(bone, 1.12), b: mul(sinew, 1.15), pattern: PATTERN.FADE, scale: 5, sharp: 0.93, bump: BUMP.RIDGES, bumpScale: 1, bumpAmt: 1.7, rough: 0.74, ...inner });
    k.skin(R.FIN, { ...base, a: sinew, b: strand, c: mul(sinew, 0.55), pattern: PATTERN.VEINS, scale: 17, sharp: 0.15, rough: 0.86, bumpAmt: 0.75, ...inner });
    k.skin(R.SHELL, { ...base, a: ivory, b: mix3(grime, mul(ivory, 0.25), 0.3), c: mul(bone, 0.6), counter: 0.8, pattern: PATTERN.FADE, scale: 14, sharp: 0.6, bumpScale: 26, bumpAmt: 0.6, rough: 0.58 }); // s: 0 worn crest, 1 dirt in a groove
    k.skin(R.HORN, { ...base, a: mix3(grime, sinew, 0.5), b: mul(sinew, 0.3), pattern: PATTERN.FADE, scale: 9, sharp: 0.2, rough: 0.5, counter: 0, bumpAmt: 0.3 });
    k.skin(R.CREST, { ...base, a: mix3(hex('#3c1626'), sinew, 0.35), b: mix3(hex('#8a5058'), bone, 0.2), c: mul(sinew, 0.4), pattern: PATTERN.VEINS, scale: 16, sharp: 0.4, rough: 0.4 });
    k.skin(R.GLOW, { ...base, a: mul(sinew, 0.35), b: mul(sinew, 0.35), c: mul(sinew, 0.3), pattern: 0, glow: [cold[0] * 0.55, cold[1] * 0.85, Math.min(1, cold[2] * 1.1)], glowAmt: 1.9, pulse: PULSE.SPARKLE, pulseSpeed: 0.35, pulseFreq: 2.6, bump: 0 });
    k.skin(R.EYE, { a: mix3(cold, [1, 1, 1], 0.35), b: mul(cold, 0.4), c: [0.012, 0.01, 0.014], glow: cold, glowAmt: 1.5, pattern: 2 });

    // ---- bones
    const body = k.bone('body', null, g(690, 425)), chest = k.bone('chest', body, g(775, 415)), hip = k.bone('hip', body, g(620, 425));
    const neck = k.spine('neck', chest, G([[838, 385], [872, 368], [905, 356], [935, 350]])), head = k.bone('head', neck[2], g(935, 350)), jaw = k.bone('jaw', head, g(945, 378)), maw = k.bone('maw', head, g(950, 366)), gill = k.bone('gill', chest, g(800, 415));
    const L2 = {}, sideOf = new Map(), pairB = (name, par, pt) => { const q = ['L', 'R'].map((n, i) => { const p = g(...pt); p[0] *= i ? 1 : -1; return k.bone(name + n, typeof par === 'function' ? par(n) : par, p); }); sideOf.set(q[1], q[0]); L2[name + 'L'] = q[0]; L2[name + 'R'] = q[1]; return q; };
    const twin = b => sideOf.get(b) ?? b, B_ = n => L2[n + 'R'];
    // forelimb: a shoulder strut, two long bones folded back on each other, a wrist, and a hand of four fingers
    const AX = 0.86, FP = { top: [775, 408, 0.4], up: [908, 508, 0.6], lo: [748, 638, 0.8], wr: [1032, 716, 0.84], hd: [1088, 868, AX] };
    pairB('top', chest, FP.top); pairB('up', n => L2['top' + n], FP.up); pairB('lo', n => L2['up' + n], FP.lo); pairB('wr', n => L2['lo' + n], FP.wr); pairB('hd', n => L2['wr' + n], FP.hd);
    const J = g(...FP.hd), FIN = [[-26, 1.46, 0.2], [12, 1.56, 0.1], [54, 1.24, 0.04], [140, 0.96, 0]].map(([a, l], i) => { const w = a * PI / 180, d = [S(w), 0, -C(w)], q = (f, y) => [J[0] + d[0] * l * f, y, J[2] + d[2] * l * f], z = [1, 1, 0.94, 0.86][i]; return { d, l, z, p: [q(0.24, 0.7 * z), q(0.52, 0.68 * z), q(0.78, 0.34 * z), q(0.88, 0.2), q(1.1, 0)] }; }); // knuckle line, raised joint, last joint, root and tip of the claw
    const fing = FIN.map((f, i) => { const mk = (nm, par, p) => { const q = ['L', 'R'].map((n, j) => k.bone(nm + n, par(n), [p[0] * (j ? 1 : -1), p[1], p[2]])); sideOf.set(q[1], q[0]); L2[nm + 'L'] = q[0]; L2[nm + 'R'] = q[1]; return q[1]; }; const a = mk('fa' + i, n => L2['hd' + n], f.p[0]); return [a, mk('fb' + i, n => L2['fa' + i + n], f.p[1])]; });
    // hind limb: thigh, shank, a long cannon and a foot
    const HP = { th: [606, 402, 0.42], sh: [530, 662, 0.66], ca: [322, 592, 0.62], ft: [232, 838, 0.64] }; pairB('th', hip, HP.th); pairB('sh', n => L2['th' + n], HP.sh); pairB('ca', n => L2['sh' + n], HP.ca); pairB('ft', n => L2['ca' + n], HP.ft);
    const K = g(...HP.ft), tipF = J, tipB = K; // each limb turns about the joint of its hand or foot, so what is planted stays planted whatever the wrist does
    k.mirror((s, n) => { const t = q => [q[0] * s, q[1], q[2]]; k.leg({ upper: L2['up' + n], lower: L2['lo' + n], foot: L2['wr' + n], tip: t(tipF), pole: [s * 0.25, -0.1, 1], phase: n === 'L' ? 0 : 0.5, runPhase: n === 'L' ? 0 : 0.16, heel: 0.5, lift: 0.5 }); k.leg({ upper: L2['th' + n], lower: L2['sh' + n], foot: L2['ca' + n], tip: t(tipB), pole: [s * 0.2, -0.35, -1], phase: n === 'L' ? 0.75 : 0.25, runPhase: n === 'L' ? 0.52 : 0.64, heel: 0.5, lift: 0.36 }); });
    // blades and tail
    const flare = x => (Math.abs(x) < 0.45 ? x : 0.45 + (x - 0.45) * splay); const horn = ['L', 'R'].map((n, i) => { const s = i ? 1 : -1, a = g(836, 226, flare(0.8)), b = g(700, 146, flare(1.05)); a[0] *= s; b[0] *= s; const q = k.bone('horn' + n, head, a); return [q, k.bone('tine' + n, q, b)]; });
    const sail = [k.bone('sail', body, g(765, 300))]; sail.push(k.bone('sailtip', sail[0], g(580, 270))); pairB('flank', body, [610, 365, 0.28]); pairB('rag', hip, [520, 420, 0.24]);
    const long = L => L.map(([u, v, x]) => (u < 330 ? [330 - (330 - u) * 1.17, v + (v - 530) * 0.08, x] : [u, v, x])), tp = G([[530, 455], [455, 505], [385, 525], [322, 530]]), tail = k.spine('tail', hip, tp), lash = k.spine('lash', tail[2], G(long([[322, 530], [225, 590], [145, 675], [82, 782]]))); pairB('whip', tail[2], [310, 545, 0.06]); const ember = k.bone('ember', body, g(735, 430));

    // ---- trunk and neck
    const T = new Body(), top = B_('top'), t4 = { soft: 0.13, k: 0.25 };
    T.rope(g(850, 385), g(745, 425), 0.6, 0.78, { ...t4, bone: [chest, body], thin: 0.74 }).rope(g(745, 428), g(640, 428), 0.78, 0.54, { ...t4, bone: body, thin: 0.72 }).rope(g(640, 428), g(570, 432), 0.54, 0.47, { ...t4, bone: [body, hip], thin: 0.8 }).rope(g(570, 432), tp[0], 0.47, 0.34, { ...t4, bone: hip, thin: 0.82 });
    T.rope(tp[0], tp[1], 0.34, 0.23, { soft: 0.09, k: 0.14, bone: tail[0] }).rope(tp[1], tp[2], 0.23, 0.18, { soft: 0.07, k: 0.1, bone: tail[1] }).rope(tp[2], tp[3], 0.18, 0.1, { soft: 0.05, k: 0.08, bone: tail[2] });
    T.rope(g(850, 385), g(896, 356), 0.6, 0.42, { ...t4, bone: [neck[0], neck[1]], thin: 0.74 }).rope(g(896, 356), g(970, 366), 0.42, 0.34, { ...t4, k: 0.15, bone: [neck[2], head], thin: 0.84 }).rope(g(725, 505), g(775, 540), 0.17, 0.2, { ...t4, k: 0.2, bone: body });
    // muscle in ropes: neck to shoulder, back, flank and belly
    for (const [q, ra, rb, bn, x0, x1] of [[[[940, 392], [835, 480]], 0.13, 0.17, [head, chest], 0.2, 0.34], [[[925, 345], [800, 352]], 0.1, 0.16, [neck[2], chest], 0.34, 0.38], [[[935, 368], [818, 412]], 0.1, 0.16, [neck[2], chest], 0.34, 0.44], [[[800, 335], [640, 362]], 0.15, 0.13, [chest, body], 0.24, 0.28], [[[690, 525], [600, 492]], 0.14, 0.12, [body, hip], 0.16, 0.26], [[[740, 478], [600, 452]], 0.15, 0.15, [body, hip], 0.38, 0.34], [[[720, 395], [610, 400]], 0.12, 0.14, [body, hip], 0.42, 0.34], [[[610, 395], [500, 455]], 0.12, 0.1, [hip, tail[0]], 0.3, 0.2]]) T.rope(g(...q[0], x0), g(...q[1], x1), ra, rb, { bone: bn, k: 0.05, soft: 0.1 });
    T.rope(g(790, 432, 0.36), g(903, 505, 0.6), 0.34, 0.2, { bone: [chest, top], k: 0.12, soft: 0.1 }); // the arm that carries the forelimb
    const tb = t => (t < 0.5 ? chest : t < 0.72 ? [chest, top] : top);
    T.lay(k, [[646, 356, 0.05], [690, 360, 0.15], [735, 368, 0.21], [775, 398, 0.2], [815, 440, 0.17], [862, 470, 0.15, 0.86], [902, 492, 0.17, 0.79], [925, 516, 0.14, 0.72], [922, 542, 0.07, 0.68]], { bones: tb, flat: 0.55, fine: 3 });
    T.lay(k, [[660, 358, 0.08], [696, 394, 0.09], [728, 436, 0.085], [756, 462, 0.11], [796, 466, 0.12], [850, 482, 0.13, 0.82], [900, 512, 0.17, 0.74]], { bones: t => (t < 0.6 ? body : t < 0.75 ? chest : [chest, top]), fine: 3 });
    T.lay(k, [[744, 456, 0.08], [752, 486, 0.075], [742, 512, 0.06], [752, 542, 0.07], [772, 568, 0.05]], { bone: body }).lay(k, [[748, 488, 0.07], [796, 496, 0.08], [850, 508, 0.09, 0.8], [896, 520, 0.12, 0.74]], { bones: t => (t < 0.5 ? body : [chest, top]) }).lay(k, [[700, 494, 0.025], [722, 520, 0.06], [752, 550, 0.07]], { bone: body }).lay(k, [[684, 470, 0.015], [700, 506, 0.045], [735, 545, 0.045]], { bone: body });
    // hip: a rim of bone round the socket, and splints down the tail
    T.lay(k, [[652, 398, 0.03], [630, 372, 0.07], [600, 364, 0.085], [570, 380, 0.07], [552, 418, 0.04]], { bone: hip }).lay(k, [[545, 402, 0.03], [505, 446, 0.075], [450, 486, 0.075], [390, 512, 0.06], [330, 522, 0.04]], { bones: t => (t < 0.3 ? hip : t < 0.6 ? tail[0] : t < 0.8 ? tail[1] : tail[2]) }).lay(k, [[550, 474, 0.03], [490, 512, 0.06], [430, 538, 0.05], [370, 542, 0.03]], { bones: t => (t < 0.5 ? tail[0] : tail[1]) }).lay(k, [[800, 318, 0.03], [740, 326, 0.06], [680, 338, 0.05], [620, 352, 0.03]], { bone: body });
    // thin splints climb the hump of the neck to the back of the skull
    const nb = t => (t < 0.35 ? chest : t < 0.75 ? [neck[0], neck[1]] : neck[2]); T.lay(k, [[776, 366, 0.015], [820, 352, 0.05], [866, 344, 0.055], [912, 348, 0.035]], { bones: nb }).lay(k, [[806, 418, 0.015], [846, 396, 0.045], [890, 382, 0.05], [930, 388, 0.03]], { bones: nb });
    // openings between the ribs
    const O1 = g(754, 418, 0.74), O2 = g(703, 452, 0.72); T.cut(O1, [0.52, 0.29, 0.155], 0.74, 0.34).cut(O2, [0.52, 0.4, 0.17], 0.5, 0.25);
    const hollow = p => Math.max(...T.cuts.map(q => hole(q, p)))
    const trunk = new Limb(k, [tp[3], tp[2], tp[1], tp[0], ...G([[570, 432], [640, 428], [745, 425], [830, 392], [896, 358], [965, 368]])], [0.12, 0.2, 0.26, 0.4, 0.52, 0.6, 0.82, 0.72, 0.5, 0.42]), fibre = (n, a, b) => (t, w) => a * S(w * n + 2 * S(t * b)) + a * 0.5 * S(w * n * 2.3 - t * b * 1.7);
    const pit = (p, n, c) => { const q = hollow(p); if (q > -0.05) { const w = sat((q + 0.05) / 0.05); c.ds = Math.max(c.ds, mix(-0.03, 0.1, w)); c.ao *= mix(1, 0.3, w); } }, nape = (p, n, c, t) => { pit(p, n, c); if (t > 7) c.ao = Math.max(c.ao, 0.62 * ss(7, 7.6, t)); };
    wrap(k, T, trunk, { nt: 72, na: 35, half: true, twin, cap: 1.45, ends: [1, 0], dense: t => 0.8 + 1.8 * Math.exp(-(((t - 5.85) / 0.55) ** 2)), rel: fibre(17, 0.011, 4), paint: nape });
    wrap(k, T, new Limb(k, [g(780, 430, 0.3), g(850, 468, 0.5), g(908, 508, 0.6)], [0.4, 0.34, 0.27], 1), { nt: 13, na: 24, twin, cap: t => mix(1.5, 2.7, ss(0.9, 1.4, t)), ends: [0, 1], t: [0.25, 2], paint: pit });
    // Cold light deep in the ribs and the throat. It lies behind the inner wall until the animal threatens; then the coal at the
    // bottom of each hollow swells through, brightest at its heart and nothing at the rim.
    const inHole = ([c, r, a, b, , tp], x, y, z) => { const Y = y * r[1], Z = z * r[2] * (1 - tp * y); return [x, c[1] + Y * a - Z * b, c[2] + Y * b + Z * a]; }, coal = (at, w, o, lit = 0.95) => patch(k, 6, 12, (t, v) => { const a = v * 2 * PI, e = 1 - t * t; return { p: at(t, C(a), S(a)), w: [[w, 1]], region: R.GLOW, glow: e * e * lit, s: t, u: t, v, ao: 0.5 }; }, () => o);
    k.mirror(s => T.cuts.forEach((q, i) => { const [c, r] = q; coal((t, y, z) => { const p = inHole(q, 0, y * t * 0.9, z * t * 0.9), x = c[0] - r[0] * Math.sqrt(Math.max(0, 1 - t * t * 0.81)) + mix(0.075, -0.03, t * t); return [x * s, p[1], p[2]]; }, ember, [s, 0, 0]);
      if (lod < 2) for (const [y0, y1, d] of i ? [[0.62, 0.3, 0], [0.12, -0.3, 0.03], [-0.42, -0.66, -0.02]] : [[0.45, 0.05, 0], [-0.25, -0.6, 0.03]]) k.tube([-1.02, -0.4, 0.4, 1.02].map((e, j) => { const p = inHole(q, 0.43 + d - 0.07 * (1 - e * e), mix(y0, y1, (e + 1) / 2) + 0.05 * S(j * 2.1 + i), e); p[0] *= s; return p; }), [0.036, 0.014, 0.012, 0.03], { bones: [body], region: R.FIN, seg: 5, steps: 7, ao: 0.5 }); }));
    { const c = g(1000, 480); coal((t, x, y) => [x * t * 0.33, c[1] + y * t * 0.44, c[2] - (1 - t * t) * 0.1 - y * t * 0.2], maw, [0, -0.2, -1], 0.7); }
    // slits between neck and shoulder, so the threat reads from the front as well
    k.mirror(s => [[838, 436, 34, 9], [862, 414, 30, 8], [886, 394, 23, 6]].forEach(([u0, v0, a, b]) => coal((t, c, q) => { const L = c * a * t, W = q * b * t, u = u0 + L * 0.42 - W * 0.9, v = v0 + L * 0.9 + W * 0.42, p = g(u, v, T.drape(u, v) + mix(0.035, -0.03, t * t)); p[0] *= s; return p; }, gill, [s, 0.2, -0.3], 0.6)));

    // ---- forelimb
    const fp = [FP.up, [842, 566, 0.7], FP.lo, [872, 664, 0.85], FP.wr, [1058, 790, 0.86], FP.hd].map(q => g(...q)), A = new Body(), up = B_('up'), lo = B_('lo'), wr = B_('wr'), hd = B_('hd'), lj = { soft: 0.08, k: 0.1, thin: 0.8 }, fl = new Limb(k, fp, [0.16, 0.28, 0.2, 0.28, 0.16, 0.17, 0.2], 0.8, 5);
    A.rope(fp[0], fp[1], 0.14, 0.235, { ...lj, bone: up }).rope(fp[1], fp[2], 0.235, 0.18, { ...lj, bone: up }).rope(fp[2], fp[3], 0.17, 0.23, { ...lj, bone: lo }).rope(fp[3], fp[4], 0.23, 0.13, { ...lj, bone: lo }).rope(fp[4], fp[5], 0.15, 0.16, { ...lj, bone: wr }).rope(fp[5], fp[6], 0.16, 0.18, { ...lj, bone: [wr, hd] });
    const cord = (B, L, t0, a0, t1, a1, ra, rb, o) => B.rope(L.at(t0, a0, -0.16), L.at(t1, a1, -0.16), ra, rb, { k: 0.028, soft: 0.07, ...o });
    cord(A, fl, 0.3, -70, 1.7, -100, 0.1, 0.09, { bone: up }); cord(A, fl, 0.4, -20, 1.6, -50, 0.1, 0.07, { bone: up }); cord(A, fl, 2.3, -60, 3.8, -40, 0.12, 0.07, { bone: lo }); cord(A, fl, 2.3, -110, 3.7, -90, 0.12, 0.07, { bone: lo }); cord(A, fl, 2.3, 20, 3.6, 30, 0.1, 0.06, { bone: lo }); cord(A, fl, 4.1, -20, 5.8, -10, 0.07, 0.06, { bone: wr }); cord(A, fl, 4.1, 130, 5.8, 110, 0.07, 0.05, { bone: wr });
    const lean = L => L.map(([t, a, r, l]) => [t, a, r * mix(0.56, 0.88, Math.pow(Math.abs(C(t * PI / 2)), 6)), l]), ub = { bone: up }, lb = { bones: t => (t < 0.9 ? lo : [lo, wr]) }, wb = { bones: t => (t < 0.6 ? wr : [wr, hd]), flat: 0.6 };
    fl.bone(k, A, lean([[0.06, 60, 0.11], [0.35, 72, 0.12], [0.9, 80, 0.1], [1.35, 55, 0.1], [1.7, 20, 0.09], [2.05, 0, 0.17]]), ub); fl.bone(k, A, lean([[0.08, -20, 0.1], [0.45, -15, 0.1], [0.95, 5, 0.075], [1.4, 35, 0.09]]), ub); fl.bone(k, A, lean([[0.15, -110, 0.06], [0.8, -130, 0.05], [1.6, -110, 0.05], [2, -90, 0.12]]), ub);
    fl.bone(k, A, lean([[1.85, 60, 0.03], [2.12, 70, 0.1], [2.5, 75, 0.12], [3.0, 70, 0.09], [3.5, 60, 0.085], [4.05, 60, 0.12]]), lb); fl.bone(k, A, lean([[2.0, -10, 0.17], [2.35, 0, 0.12], [2.8, 2, 0.08], [3.25, 20, 0.08], [3.7, 45, 0.09]]), lb); fl.bone(k, A, lean([[2.05, -80, 0.11], [2.6, -85, 0.05], [3.3, -70, 0.04], [3.95, -40, 0.09]]), lb);
    fl.bone(k, A, lean([[4.0, 50, 0.12], [4.5, 40, 0.075], [5.1, 35, 0.06], [5.9, 30, 0.07]]), wb); fl.bone(k, A, lean([[4.0, -50, 0.1], [4.6, -45, 0.05], [5.3, -40, 0.045], [5.9, -40, 0.06]]), wb);
    const palm = mix3(fp[4], J, 0.42); FIN.forEach((f, i) => { // a long ridged palm fans out into knuckles; the fingers arch from there to the ground
      const [a, b] = fing[i], q = f.p, z = f.z, U = [0, 1, 0], up1 = (p, h) => mad(p, U, h), side = norm(mad(f.d, U, 0.8));
      A.rope(palm, q[0], 0.1, 0.105 * z, { bone: [wr, hd], k: 0.05, soft: 0.06 }).rope(J, q[0], 0.13, 0.11 * z, { bone: hd, k: 0.07, soft: 0.05 }).rope(q[0], q[1], 0.095 * z, 0.09 * z, { bone: a, k: 0.05, soft: 0.05 }).rope(up1(q[1], 0.02), up1(q[1], 0.02), 0.115 * z, 0.115 * z, { bone: b, k: 0.04, soft: 0.05 }).rope(q[1], q[2], 0.085 * z, 0.068 * z, { bone: b, k: 0.03, soft: 0.04 }).rope(q[2], q[3], 0.074 * z, 0.05 * z, { bone: b, k: 0.03, soft: 0.03 });
      A.band(k, [mad(palm, f.d, 0.08), up1(mix3(palm, q[0], 0.55), 0.05), up1(q[0], 0.1), up1(q[1], 0.12), up1(mix3(q[1], q[2], 0.6), 0.07)], [f.d, side, side, U, side], [0.018, 0.022, 0.03, 0.055, 0.016], { bones: t => (t < 0.35 ? [wr, hd] : t < 0.5 ? hd : t < 0.72 ? a : b), k: 0.025, soft: 0.04 });
    });
    const grub = (p, n, c) => { const y = p[1]; if (y < 1.1) c.ao *= mix(0.8, 1, ss(0.1, 1.1, y)); c.ds += 0.02 * (1 - ss(0.4, 2.2, y)); };
    wrap(k, A, fl, { nt: 62, na: 26, twin, cap: t => mix(1.55, 2.3, ss(5, 5.8, t)), keep: 5.4, ends: [1, 1], rel: fibre(9, 0.006, 5), paint: grub });
    FIN.forEach((f, i) => wrap(k, A, new Limb(k, [J, f.p[0], f.p[1], f.p[2], f.p[3]], [0.17, 0.16, 0.13, 0.1, 0.075], 1), { nt: 20, na: 10, twin, cap: 1.5, ends: [0, 1], t: [0.45, 4], paint: grub }));
    // claws
    k.mirror((s, n) => FIN.forEach((f, i) => { const m = q => [q[0] * s, q[1], q[2]], c = f.p; k.tube([m(mix3(c[2], c[3], 0.35)), m(mad(mix3(c[3], c[4], 0.4), [0, 1, 0], 0.075)), m(c[4])], [0.07 * f.z, 0.052, 0.003], { bones: [L2['fb' + i + n]], region: R.HORN, seg: 8, steps: 7, s: [0.1, 0.95] }); }));

    // ---- hind limb
    const hp = [HP.th, [580, 520, 0.56], HP.sh, [430, 616, 0.66], HP.ca, [285, 700, 0.62], HP.ft].map(q => g(...q)), H = new Body(), th = B_('th'), sh = B_('sh'), ca = B_('ca'), ft = B_('ft'), hl = new Limb(k, hp, [0.32, 0.46, 0.2, 0.23, 0.14, 0.135, 0.14], 0.72, 4), hj = { ...lj, thin: 0.72 };
    H.rope(hp[0], hp[1], 0.29, 0.37, { ...hj, k: 0.14, bone: th }).rope(hp[1], hp[2], 0.37, 0.17, { ...hj, bone: th }).rope(hp[2], hp[3], 0.18, 0.21, { ...lj, bone: sh }).rope(hp[3], hp[4], 0.21, 0.125, { ...lj, bone: sh }).rope(hp[4], hp[5], 0.125, 0.12, { ...lj, k: 0.06, bone: ca }).rope(hp[5], hp[6], 0.12, 0.13, { ...lj, k: 0.06, bone: [ca, ft] });
    cord(H, hl, 0.3, -30, 1.8, -30, 0.13, 0.08, { bone: th }); cord(H, hl, 0.5, -85, 1.9, -80, 0.13, 0.08, { bone: th }); cord(H, hl, 0.4, 100, 1.7, 90, 0.12, 0.08, { bone: th }); cord(H, hl, 2.2, 60, 3.7, 40, 0.1, 0.05, { bone: sh }); cord(H, hl, 2.2, 0, 3.7, -10, 0.09, 0.05, { bone: sh }); cord(H, hl, 4.2, -90, 5.8, -90, 0.06, 0.04, { bone: ca });
    const tt = { bone: th }, sb = { bone: sh }, cb = { bones: t => (t < 0.85 ? ca : [ca, ft]) };
    hl.bone(k, H, lean([[-0.02, 10, 0.26], [0.3, 40, 0.16], [0.7, 48, 0.15], [1.15, 42, 0.15], [1.6, 25, 0.13], [2.0, 0, 0.19]]), tt); hl.bone(k, H, lean([[0.02, -60, 0.18], [0.5, -80, 0.06], [1.0, -84, 0.05], [1.6, -65, 0.06], [2.0, -30, 0.15]]), tt); hl.bone(k, H, lean([[0.95, 20, 0.05], [1.3, 2, 0.07], [1.75, -10, 0.08]]), tt); hl.bone(k, H, lean([[1.2, 90, 0.03], [1.6, 85, 0.05], [2, 70, 0.13]]), tt);
    hl.bone(k, H, lean([[2.0, 40, 0.17], [2.4, 40, 0.09], [2.9, 20, 0.07], [3.4, 5, 0.06], [4.0, 0, 0.12]]), sb); hl.bone(k, H, lean([[2.0, -50, 0.13], [2.5, -60, 0.07], [3.2, -65, 0.07], [4.0, -60, 0.11]]), sb); hl.bone(k, H, lean([[4.0, 0, 0.11], [4.5, 0, 0.06], [5.2, 10, 0.055], [5.9, 0, 0.08]]), cb); hl.bone(k, H, lean([[4.0, 100, 0.09], [4.5, 95, 0.05], [5.3, 90, 0.04], [6, 80, 0.07]]), cb);
    const TOE = [[-22, 0.72], [16, 0.78], [60, 0.62], [172, 0.5]].map(([a, l]) => { const w = a * PI / 180, d = [S(w), 0, -C(w)], q = (f, y) => [K[0] + d[0] * l * f, y, K[2] + d[2] * l * f]; return { d, p: [q(0.14, K[1] * 0.85), q(0.5, 0.31), q(0.78, 0.13), q(1.14, 0)] }; });
    for (const f of TOE) H.rope(K, f.p[0], 0.13, 0.095, { bone: ft, k: 0.06, soft: 0.04 }).rope(f.p[0], f.p[1], 0.09, 0.08, { bone: ft, k: 0.04 }).rope(f.p[1], f.p[2], 0.078, 0.056, { bone: ft, k: 0.03 }).band(k, [mad(f.p[0], [0, 1, 0], 0.09), mad(f.p[1], [0, 1, 0], 0.065)], [[0, 1, 0], [0, 1, 0]], [0.05, 0.065], { bone: ft, k: 0.03 });
    wrap(k, H, hl, { nt: 58, na: 26, twin, cap: 1.5, keep: 5.5, ends: [1, 1], rel: fibre(9, 0.007, 5), paint: grub }); for (const f of TOE) wrap(k, H, new Limb(k, [K, ...f.p.slice(0, 3)], [0.13, 0.12, 0.1, 0.07], 1), { nt: 11, na: 9, twin, cap: 1.5, ends: [0, 1], t: [0.4, 3], paint: grub });
    k.mirror((s, n) => TOE.forEach(f => { const m = q => [q[0] * s, q[1], q[2]], c = f.p; k.tube([m(mix3(c[1], c[2], 0.6)), m(mad(mix3(c[2], c[3], 0.4), [0, 1, 0], 0.06)), m(c[3])], [0.062, 0.044, 0.003], { bones: [L2['ft' + n]], region: R.HORN, seg: 7, steps: 6, s: [0.1, 0.95] }); }));

    // points of bone at the elbows, the hocks and the throat
    if (lod < 2) k.mirror((s, n) => { const m = q => [q[0] * s, q[1], q[2]], pt = (L, t, a, l, up2, bn, w) => { const q = L.at(t, a, -0.3), d = norm(add(L.dir(L.frame(t), a * PI / 180), up2)); k.tube([m(q), m(mad(mad(q, d, l * 0.55), [0, 1, 0], -0.02)), m(mad(q, d, l))], [w, w * 0.6, 0.004], { bones: [bn], region: R.BELLY, seg: 7, steps: 6, s: [0.35, 0.1], ao: 0.9 }); }; pt(fl, 2.0, -75, 0.42, [0.1, 0.35, 0.3], L2['lo' + n], 0.1); pt(hl, 4.0, 60, 0.4, [0, 0.5, 0.35], L2['ca' + n], 0.075); pt(hl, 2.0, 50, 0.32, [0.1, 0, -0.3], L2['sh' + n], 0.1); });
    k.tube(G([[905, 408], [930, 420], [950, 424]]), [0.13, 0.07, 0.006], { bones: [neck[1]], region: R.BELLY, seg: 8, steps: 7, s: [1, 0.3], ao: 0.8 });

    // ---- skull: a dark cranium under a long shield of bone
    const Q = new Body(), hb = { bone: head, soft: 0.05, k: 0.1 };
    Q.rope(g(890, 338), g(985, 378), 0.38, 0.35, hb).rope(g(985, 378), g(1070, 412), 0.35, 0.24, hb).rope(g(1070, 412), g(1124, 436), 0.24, 0.17, hb).rope(g(925, 362, 0.3), g(1000, 402, 0.34), 0.2, 0.13, { ...hb, k: 0.08 }).rope(g(1000, 402, 0.34), g(1080, 438, 0.27), 0.12, 0.08, { ...hb, k: 0.05 }).rope(g(975, 382, 0.36), g(1040, 412, 0.4), 0.15, 0.11, { ...hb, k: 0.06 });
    const hs = { bone: head };
    Q.lay(k, [[1120, 456, 0.05], [1084, 446, 0.04], [1050, 436, 0.045], [1000, 414, 0.055], [950, 386, 0.065], [905, 356, 0.05], [872, 322, 0.03]], hs).lay(k, [[1012, 392, 0.03], [1000, 410, 0.045], [1010, 432, 0.03]], hs).lay(k, [[905, 322, 0.03], [932, 344, 0.05], [962, 384, 0.055]], hs);
    const er = 0.088, ec = g(1056, 416, 0.44); ec[0] = Q.drape(1048, 414) + 0.03; Q.cut([ec[0] + 0.1, ec[1], ec[2] - 0.05], [0.15, 0.1, 0.2], -0.3);
    wrap(k, Q, new Limb(k, G([[885, 336], [985, 378], [1070, 412], [1128, 440]]), [0.4, 0.4, 0.32, 0.2]), { nt: 34, na: 22, half: true, twin, cap: 1.6, ends: [0, 1], rel: fibre(13, 0.006, 6), paint: (p, n, c) => { const e = Math.hypot(p[0] - ec[0], p[1] - ec[1], p[2] - ec[2]); c.ao *= mix(0.35, 1, ss(0.1, 0.24, e)); c.ds += 0.08 * (1 - ss(0.1, 0.2, e)); } });
    k.mirror(s => { // eyes sunk under slanting lids of bone
      const c = [ec[0] * s, ec[1], ec[2]], f = norm([s * 0.56, -0.08, -0.83]), h = norm([s * 0.83, 0, 0.56]), lid = (L, q) => L.map(([th, ph]) => { const a = th * PI / 180, b = ph * PI / 180; return mad(c, add(add(mul(f, C(a) * C(b)), mul(h, S(a) * C(b))), [0, S(b), 0]), er * q); });
      k.eye(c, er, f, head); k.tube(lid([[-105, -14], [-62, 6], [-18, 24], [28, 40], [72, 40], [118, 20]], 1.12), [0.02, 0.036, 0.042, 0.044, 0.038, 0.016], { bones: [head], region: R.BELLY, s: 0.3, seg: 6, steps: 9, ao: 0.75 });
      if (lod < 2) k.tube(lid([[-105, -18], [-60, -34], [-10, -42], [40, -34], [80, -10], [118, 12]], 1.08), [0.016, 0.028, 0.03, 0.03, 0.024, 0.012], { bones: [head], region: R.FIN, seg: 5, steps: 8, ao: 0.6 });
    });
    // The shield: a thin hard-edged wedge. Curves run from the back corner to the snout: ridge, edge, foot of the wall under the edge, palate.
    const cv = q => { const L = k.smooth(G(q), q.map(() => 1), 40).map(e => e.p); return t => { const f = clamp(t, 0, 1) * 40, i = Math.min(39, Math.floor(f)); return mix3(L[i], L[i + 1], f - i); }; };
    const ridge = cv([[895, 256], [945, 283], [1000, 313], [1055, 342], [1105, 367], [1150, 390], [1194, 412]]), edge = cv([[806, 238, 0.8], [872, 277, 0.73], [935, 319, 0.67], [1000, 361, 0.61], [1060, 388, 0.52], [1118, 405, 0.4], [1174, 415, 0.29]]), foot = cv([[806, 239, 0.79], [874, 290, 0.67], [938, 334, 0.6], [1002, 375, 0.55], [1060, 403, 0.4], [1108, 440, 0.32], [1146, 472, 0.25]]), pal = cv([[895, 258], [945, 304], [1000, 338], [1055, 372], [1105, 410], [1136, 446], [1156, 476]]);
    const nicks = [0.1, 0.24, 0.31, 0.47, 0.86].map((t, i) => [t + 0.03 * wild[20 + i], 0.018 + 0.008 * wild[26 + i], 0.07 + 0.045 * wild[32 + i]]), chip = t => { let d = 0; for (const [c, w, h] of nicks) { const x = (t - c) / w; d = Math.max(d, h * Math.max(0, 1 - (x > 0 ? x : -x * 0.45))); } return d; }, hw = [[head, 1]], brow = t => { const x = t - 0.665; return x < 0 ? Math.max(0, 1 + x / 0.045) : Math.max(0, 1 - x / 0.11); };
    // the back of the shield is broken into points; roof and underside share them, so it stays closed
    const back = norm(sub(ridge(0), ridge(0.12))), spur = (t, x) => { const q = Math.max(0, 1 - t / 0.2); return q * q * (0.34 * Math.pow(Math.abs(C(x * PI * 2)), 5) * (x < 0.25 ? 0.7 : x < 0.75 ? 1 + 0.25 * wild[38] : 0.55) + 0.1 * Math.pow(Math.abs(S(x * PI * 4 + 0.6)), 3) - 0.05); };
    // Four broad keels a side fan out from the snout with deep grooves between. lane(v): which keel, and how far across it.
    const WA = [0.5, 0.7, 0.86, 0.94, 1], WB = [0, 0.09, 0.45, 0.91, 1], lane = v => { const q = clamp(v, 0, 0.99999) * 4, i = Math.floor(q), f = (q - i) * 4, j = Math.floor(f), W = i ? WB : WA; return [i, mix(W[j], W[j + 1], f - j)]; };
    const cross4 = t => [0, 0.15 + 0.04 * S(t * 6 + 1 + wild[40]), 0.47 - 0.07 * t + 0.045 * S(t * 5.3 + 2 + wild[41]), 0.71 - 0.02 * t + 0.035 * S(t * 7.1 + wild[42]), 1], deep = (n, t) => (n === 0 || n > 3 ? 0.25 : 0.25 + 0.75 * Math.abs(S(t * [0, 2.6, 3.4, 3.1][n] + [0, 0.5, 2.2, 1.2][n] + 0.4 * wild[43 + n]))), high = (i, w, t) => 1 - deep(w < 0.5 ? i : i + 1, t) * Math.pow(Math.abs(2 * w - 1), 4.5), step = [0.035, -0.015, 0.03, -0.02];
    const roof = (t, v) => { const [i, w] = lane(v), X = cross4(t), f = i ? mix(X[i], X[i + 1], w) : X[1] * (w - 0.5) * 2, p = mix3(ridge(t), edge(t), f), q = ss(0, 0.14, t) * (1 - 0.7 * ss(0.3, 1, t)), e = ss(0.5, 1, w) * (i < 3 ? 0.5 : 0), z = ss(0.5, 0, w) * (i > 0 ? 0.5 : 0), lay = step[i] * (1 - e - z) + (step[i + 1] || 0) * e + (step[i - 1] || 0) * z; p[0] -= chip(t) * f * f * f + 0.06 * brow(t) * f ** 6; p[1] += q * (0.085 * (high(i, w, t) - 1) + 0.075 + lay + 0.012 * S(t * 23 + i * 2) + 0.045 * S(PI * f)) + 0.06 * brow(t) * f ** 5 - 0.035 * f ** 5 * Math.exp(-(((t - 0.8) / 0.04) ** 2)); return mad(p, back, spur(t, f)); };
    const under = t => mad(foot(t), back, spur(t, 1)), lipH = t => Math.min(0.075, 0.42 * len(sub(roof(t, 1), under(t)))), lip = t => { const p = roof(t, 1); p[1] -= lipH(t); p[0] -= 0.01; return p; }, wall0 = t => { const p = lip(t); p[0] -= 0.075 * ss(0.05, 0.4, t); p[2] += 0.085 * ss(0.86, 1, t); p[1] += 0.012; return p; }, rag = x => Math.pow(Math.abs(S(x)), 3);
    const nr = [16, 8, 4][lod], shell = (i, w, t, v = 0) => { const J = Math.round(v * 16), a = S(t * (7 + J * 3 % 5) + J * 2.4 + wild[47]), b = S(t * (17 + J % 4) + J * 1.7); return { region: R.SHELL, s: sat(0.12 + 0.7 * (1 - high(i, w, t)) + 0.42 * Math.max(0, a) ** 2.5 + 0.13 * b + 0.22 * ss(0.2, 0, t)) }; }; // stains drawn out along the keels
    k.mirror(s => {
      const m = p => [p[0] * s, p[1], p[2]], N = k.seg(26), M = k.seg(4), drip = (x, v) => 0.016 * S(x) * S(PI * v);
      patch(k, N, nr, (t, v) => { const [i, w] = lane(v); return { p: m(roof(t, v)), w: hw, ...shell(i, w, t, v), ao: mix(0.35, 1, high(i, w, t)) }; }, () => [s * 0.25, 1, -0.2], { raw: 1 });
      patch(k, N, 1, (t, v) => ({ p: m(mix3(roof(t, 1), lip(t), v)), w: hw, region: R.SHELL, s: 0.2, ao: 1 - 0.3 * v }), () => [s, 0, -0.1], { raw: 1 });
      patch(k, N, 1, (t, v) => ({ p: m(mix3(lip(t), wall0(t), v)), w: hw, region: R.BODY, u: t * 0.3, v: 0.1, ao: mix(0.5, 0.2, v) }), () => [0, -1, 0], { raw: 1 });
      patch(k, N, M, (t, v) => { const p = mix3(wall0(t), under(t), v); p[0] += (0.035 * S(PI * v) + drip(t * 48, v)) * ss(0.55, 0.85, t) * ss(1, 0.94, t); p[1] -= v * v * 0.06 * rag(t * 24 + 1) * ss(0.1, 0.3, t) * ss(1, 0.95, t); return { p: m(p), w: hw, u: v * 0.1, v: t * 2.2 % 1, ao: mix(0.3, 0.9, ss(0, 0.6, v)) }; }, () => [s, -0.1, -0.1], { raw: 1 });
      // the front: the same lip, then a chisel face cut back beneath it, with two slanting breathing slits
      patch(k, nr, 1, (x, v) => { const p = roof(1, x), [i, w] = lane(x); p[1] -= lipH(1) * v; p[0] -= 0.01 * v * x; return { p: m(p), w: hw, ...shell(i, w, 1, x), ao: mix(0.6, 1, high(i, w, 1)) }; }, () => [0, 0, -1], { raw: 1 });
      const F0 = x => { const [i, w] = lane(x), p = roof(1, x); p[1] -= lipH(1); p[2] += 0.085; p[0] -= 0.085 * x; return p; };
      patch(k, nr, 1, (x, v) => { const p = roof(1, x); p[1] -= lipH(1); p[0] -= 0.01 * x; return { p: m(mix3(p, F0(x), v)), w: hw, region: R.BODY, u: 0, v: 0.1, ao: mix(0.5, 0.2, v) }; }, () => [0, -1, 0], { raw: 1 });
      patch(k, [12, 7, 4][lod], [6, 4, 2][lod], (x, v) => { const p = mix3(mix3(mad(ridge(1), [0, 1, 0.0], -lipH(1)), wall0(1), x), mix3(pal(1), under(1), x), v), n = lod < 2 ? Math.exp(-(((x - 0.46 - 0.35 * (v - 0.4)) / 0.09) ** 2) - ((v - 0.42) / 0.2) ** 2) : 0; p[2] += 0.085 * (1 - x) * (1 - v) + 0.1 * n - (0.05 * Math.exp(-((x / 0.16) ** 2)) + drip(x * 17, 0.5) * 1.3) * S(PI * Math.min(1, 0.12 + v * 0.95)) * (1 - x ** 6); p[1] += 0.07 * Math.max(0, 1 - v * 6) * (1 - x) - v ** 3 * 0.07 * rag(x * 9) * (1 - x ** 6); return { p: m(p), w: hw, region: n > 0.4 ? R.FIN : n > 0.12 ? R.BELLY : R.BODY, s: sat(n * 2.2), u: v * 0.1, v: x * 0.75, ao: (1 - 0.7 * n) * mix(0.3, 1, ss(0, 0.5, v)) }; }, () => [0, 0, -1], { raw: 1 });
      patch(k, 16, 9, (t, v) => { const open = 1 - ss(0.12, 0.5, t), ribs = Math.pow(Math.abs(C((1 - v) * PI * 2)), 3), p = mad(mix3(foot(t), pal(t), v), back, spur(t, 1 - v)); p[1] += (0.075 * (1 - ribs) - 0.02) * S(PI * v) * ss(0, 0.1, t) * open; return { p: m(p), w: hw, region: R.BELLY, s: mix(1, sat(1.05 - 0.95 * ribs), open), u: t * 0.3, v, ao: mix(0.3, 0.75, open) * mix(0.6, 1, Math.max(ribs, 1 - open)) }; }, () => [0, -1, 0]);
    });
    // horns: rooted well apart near the edge of the shield, each rising on its own high arc
    const E = (q, s = 1, wide = 1) => q.map(([u, v, x = 0]) => { const p = g(u, v, x); p[0] *= s * wide; return p; }), hang = (par, ids, a, b) => t => { const w = ss(a, b, t); return [[par, 1 - w], ...k.along(ids, sat((t - a) / (1 - a))).map(([c, q]) => [c, q * w])].filter(q => q[1] > 0.004); }, tp2 = (a, b, e = 0.55) => t => mix(a, b, t) * Math.pow(Math.max(0, 1 - t), e) + 0.002, rigid = b => () => [[b, 1]];
    k.mirror((s, n) => {
      const i = s < 0 ? 0 : 1, out = [s, 0.2, 0], hy = v => v + (v - 300) * 0.12 * rise;
      scythe(k, E([[975, 312, 0.46], [936, 283, 0.55], [888, 246, 0.66], [838, 210, flare(0.78)], [772, 172, flare(0.92)], [700, 138, flare(1.05)], [636, 116, flare(1.13)], [566, 100, flare(1.18)]].map(([u, v, x]) => [u, hy(v), x]), s), E([[978, 344, 0.52], [926, 310, 0.62], [880, 278, 0.7], [834, 244, flare(0.81)], [772, 201, flare(0.94)], [700, 156, flare(1.06)], [636, 126, flare(1.13)], [566, 101, flare(1.18)]].map(([u, v, x]) => [u, hy(v), x]), s), { n: 30, out, th: tp2(0.09, 0.035), rim: t => 0.075 * (1 - t * 0.5), torn: t => -0.32 * Math.max(0, 1 - Math.abs(t - 0.44) / 0.035), w: hang(head, horn[i], 0.3, 0.52) });
      scythe(k, E([[950, 372, 0.46], [905, 358, 0.58], [862, 354, 0.68], [812, 357, flare(0.8)]], s), E([[958, 398, 0.46], [908, 377, 0.57], [862, 366, 0.68], [812, 358, flare(0.8)]], s), { n: 10, out, th: tp2(0.05, 0.02), rim: t => 0.045, w: rigid(head) });
      scythe(k, E([[905, 372, 0.3], [850, 310, 0.3], [812, 285, 0.38], [774, 262, 0.46]], s), E([[880, 392, 0.36], [842, 342, 0.38], [808, 304, 0.42], [774, 263, 0.46]], s), { n: 12, out, dark: 1, th: tp2(0.06, 0.02), rim: t => 0.045, w: t => k.along([neck[1], neck[0]], 0.3) });
    });
    scythe(k, E([[960, 295], [900, 256], [855, 230], [806, 204]]), E([[960, 330], [900, 290], [852, 252], [806, 205]]), { n: 14, out: [1, 0, 0], dark: 1, th: tp2(0.07, 0.03), rim: t => 0.05, w: rigid(head) });
    scythe(k, E([[1098, 362], [1066, 336], [1046, 310], [1030, 280]]), E([[1046, 350], [1040, 328], [1035, 305], [1030, 281]]), { n: 9, out: [1, 0, 0], th: tp2(0.055, 0.02), rim: t => 0.06, w: rigid(head) });

    // ---- jaw: a slender dark V of two long rami that meet in a hooked chin, ragged spines swept off the rear edge and fangs before
    const JW = new Body(), jb = { bone: jaw, soft: 0.04, k: 0.05 }, ram = G([[930, 374, 0.38], [968, 412, 0.36], [1010, 460, 0.31], [1046, 512, 0.215], [1074, 560, 0.12], [1092, 598, 0.035]]);
    [[0.15, 0.165], [0.165, 0.14], [0.14, 0.095], [0.095, 0.075], [0.075, 0.095]].forEach(([a, b], i) => JW.rope(ram[i], ram[i + 1], a, b, { ...jb, thin: 0.8 }));
    JW.lay(k, [[985, 380, 0.03], [1004, 408, 0.035], [1030, 446, 0.04], [1056, 498, 0.038], [1082, 552, 0.04], [1104, 588, 0.075]], { bone: jaw }).lay(k, [[925, 385, 0.05], [956, 424, 0.045], [990, 466, 0.045], [1034, 524, 0.036], [1064, 566, 0.036], [1086, 606, 0.06]], { bone: jaw }).lay(k, [[958, 420, 0.028], [985, 428, 0.024], [1014, 424, 0.03]], { bone: jaw });
    wrap(k, JW, new Limb(k, ram, [0.18, 0.19, 0.165, 0.125, 0.1, 0.12], 1), { nt: 30, na: 14, twin, cap: 1.7, ends: [1, 1], rel: fibre(6, 0.005, 5) });
    patch(k, 12, 6, (t, v) => { const q = clamp(t, 0, 1) * 5, i = Math.min(4, Math.floor(q)), p = mix3(ram[i], ram[i + 1], q - i), h = v * 2 - 1, n = norm(sub(ram[i + 1], ram[i])); return { p: [p[0] * h, p[1] + n[2] * -0.1 * (1 - h * h) - 0.03, p[2] + n[1] * 0.1 * (1 - h * h) + 0.02], w: [[jaw, 1]], region: R.CREST, u: t, v: Math.abs(h) * 0.9, ao: 0.4, thin: 0.03 }; }, () => [0, 0.6, -0.8]);
    k.mirror(s => { // [root u, v, x, reach back, rise, girth]
      [[978, 442, 0.4, 34, 12, 0.045], [998, 468, 0.36, 62, 26, 0.075], [1018, 498, 0.31, 38, 30, 0.05], [1034, 520, 0.27, 66, 34, 0.072], [1053, 546, 0.2, 40, 14, 0.05], [1066, 566, 0.15, 44, 34, 0.05], [1080, 592, 0.08, 24, 8, 0.036]].forEach(([u, v, x, l, h, w], i) => { const j = 1 + 0.22 * wild[43 + i], A = E([[u, v, x], [u - l * 0.5 * j, v - h * 0.3, x + 0.05], [u - l * j, v - h * j, x + 0.07]], s); if (lod > 1 && l < 50) return; k.tube([mix3(A[0], A[1], -0.3), A[0], A[1], A[2]], [w * 1.2, w * 1.1, w * 0.62, 0.003], { bones: [jaw], region: R.BELLY, s: [1, 0.2], seg: 6, steps: 7, flat: 0.42, up: [0, 1, 0.75], ao: 0.85 }); });
    });
    const fang = (a, b, w, bn, l0, bend = 0.04) => { const m = mix3(a, b, 0.5); m[2] -= bend; if (k.lod && l0 < 0.15 * k.lod) return; k.tube([a, m, b], [w, w * 0.66, 0.002], { bones: [bn], region: R.BELLY, seg: l0 > 0.25 ? 6 : 5, steps: l0 > 0.25 ? 6 : 4, s: [0.8, 0.12], ao: 0.95 }); };
    k.mirror(s => {
      [[1158, 478, 0.05, 0.12], [1153, 480, 0.13, 0.25], [1148, 476, 0.2, 0.13], [1138, 472, 0.25, 0.34], [1124, 462, 0.28, 0.12], [1110, 454, 0.31, 0.24], [1094, 446, 0.34, 0.09], [1076, 440, 0.37, 0.17], [1058, 434, 0.38, 0.09]].forEach(([u, v, x, l], i) => { const a = E([[u, v - 8, x]], s)[0]; l *= 1 + 0.35 * wild[i]; fang(a, [a[0] * 0.95, a[1] - l - 0.06, a[2] + 0.12 * l], 0.022 + 0.066 * l, head, l); });
      [[1106, 582, 0.045, 0.46, -0.24], [1102, 576, 0.1, 0.3, -0.12], [1092, 562, 0.14, 0.2, -0.05], [1078, 540, 0.18, 0.22, -0.02], [1066, 516, 0.22, 0.11, 0], [1050, 492, 0.27, 0.14, 0]].forEach(([u, v, x, l, z], i) => { const a = E([[u, v, x]], s)[0]; l *= 1 + 0.25 * wild[i + 10]; fang(a, [a[0] * 1.3, a[1] + l, a[2] + z - 0.05], 0.022 + 0.066 * l, jaw, l, 0.02); });
    });
    // the mouth: a wall of dark flesh drawn in strands from the upper jaw to the lower
    const mouthU = cv([[960, 392, 0.34], [1000, 408, 0.32], [1040, 424, 0.3], [1080, 438, 0.26], [1105, 444, 0.22]]), mouthL = cv([[960, 404, 0.34], [990, 440, 0.3], [1020, 484, 0.24], [1046, 522, 0.17], [1062, 548, 0.1]]);
    k.mirror(s => patch(k, 12, 9, (t, v) => { const p = mix3(mouthU(t), mouthL(t), v), bow = S(PI * v); p[0] -= 0.05 * bow; p[2] += 0.32 * bow * t * t; p[0] += 0.012 * S(t * 40) * bow; return { p: [p[0] * s, p[1], p[2]], w: [[head, 1 - v], [jaw, v]], region: R.CREST, u: v, v: t * 0.9, s: v, ao: 0.45, thin: 0.03 }; }, () => [s, 0, -0.6]));

    // ---- blades of the back. The first is pierced: its spar leaves the web and arches high over an opening.
    const s0 = [sail[0], sail[1]], sw = p => p.map(([u, v, x]) => [700 + (u - 700) * (u < 700 ? sweep : 1), v, x]);
    scythe(k, E(sw([[826, 322], [788, 270], [738, 234], [680, 219], [638, 220], [606, 227], [572, 237], [520, 252], [464, 271], [404, 294], [334, 326]])), E(sw([[752, 334], [746, 284], [712, 251], [664, 238], [632, 246], [608, 268], [592, 312], [570, 334], [526, 311], [468, 305], [404, 311], [334, 327]])), { n: 48, out: [1, 0, 0], th: t => mix(0.095, 0.035, t) * Math.pow(1 - t, 0.4) + 0.002, rim: t => mix(0.1, 0.045, t), torn: t => 0.3 * Math.max(0, 1 - Math.abs(t - 0.74) / 0.025), w: hang(body, s0, 0.02, 0.2) });
    scythe(k, E(sw([[580, 292], [616, 303], [660, 319], [710, 330], [760, 336]])), E(sw([[568, 326], [616, 352], [660, 366], [710, 370], [760, 374]])), { n: 12, out: [1, 0, 0], dark: 2, th: t => 0.03 + 0.05 * t, rim: () => 0.05, w: t => [[body, ss(0.1, 0.8, t)], [sail[0], 1 - ss(0.1, 0.8, t)]] });
    scythe(k, E([[752, 314, -0.04], [722, 299, -0.06], [690, 288, -0.08], [646, 277, -0.1]]), E([[726, 347, -0.04], [702, 324, -0.06], [676, 302, -0.08], [646, 278, -0.1]]), { n: 10, out: [1, 0, 0], dark: 1, th: tp2(0.05, 0.02), rim: () => 0.03, w: rigid(body) });
    const torn = (a, f, q) => t => a * Math.pow(Math.abs(S(t * f + q)), 5) * ss(0.12, 0.4, t);
    k.mirror((s, n) => {
      const out = [s, 0.3, 0], fb = L2['flank' + n], rb = L2['rag' + n];
      // two broad flank blades step down below it
      scythe(k, E(sw([[676, 334, 0.18], [604, 331, 0.32], [532, 337, 0.43], [460, 352, 0.53], [392, 373, 0.62], [326, 404, 0.7]]), s, 1), E(sw([[626, 424, 0.32], [566, 438, 0.42], [514, 430, 0.5], [492, 404, 0.54], [440, 394, 0.59], [388, 395, 0.65], [326, 405, 0.7]]), s, 1), { n: 24, out, th: tp2(0.075, 0.03), rim: t => 0.055 * (1 - 0.4 * t), twist: t => 0.12, torn: torn(0.3, 9, 1), w: t => { const w = ss(0.12, 0.4, t); return [[body, 1 - w], [fb, w]].filter(q => q[1] > 0.004); } });
      scythe(k, E(sw([[592, 392, 0.32], [532, 402, 0.4], [474, 421, 0.48], [416, 445, 0.55], [346, 478, 0.62]]), s, 1), E(sw([[562, 480, 0.34], [508, 498, 0.4], [462, 490, 0.47], [438, 468, 0.51], [396, 469, 0.57], [346, 479, 0.62]]), s, 1), { n: 18, out, dark: 1, th: tp2(0.065, 0.03), rim: t => 0.05, twist: t => 0.16, torn: torn(0.35, 8, 0.4), w: t => { const w = ss(0.12, 0.45, t); return [[hip, 1 - w], [rb, w]].filter(q => q[1] > 0.004); } });
      // the outer tail blades
      const wh = L2['whip' + n]; scythe(k, E(long([[372, 516, 0.05], [310, 540, 0.14], [255, 580, 0.22], [215, 635, 0.28], [183, 702, flare(0.32)]]), s), E(long([[372, 545, 0.08], [322, 572, 0.17], [275, 608, 0.25], [235, 655, 0.3], [183, 703, flare(0.32)]]), s), { n: 18, out, dark: 1, th: tp2(0.07, 0.03), rim: t => 0.05, twist: t => 1.05, torn: torn(0.35, 11, 0.8), w: t => { const w = ss(0.1, 0.4, t); return [[tail[2], 1 - w], [wh, w]].filter(q => q[1] > 0.004); } });
      scythe(k, E(long([[400, 520, 0.08], [350, 520, 0.18], [290, 545, 0.3], [235, 590, 0.42], [170, 655, flare(0.52)]]), s), E(long([[395, 535, 0.1], [345, 548, 0.2], [290, 572, 0.31], [235, 610, 0.42], [170, 656, flare(0.52)]]), s), { n: 16, out, dark: 1, th: tp2(0.06, 0.03), rim: t => 0.045, twist: t => -1.0, torn: torn(0.4, 10, 2.2), w: t => { const w = ss(0.1, 0.4, t); return [[tail[2], 1 - w], [wh, w]].filter(q => q[1] > 0.004); } });
    });
    scythe(k, E(long([[400, 508], [345, 510], [290, 522], [225, 562], [155, 640], [108, 715], [80, 784]])), E(long([[400, 545], [345, 556], [290, 566], [240, 598], [185, 660], [130, 722], [80, 785]])), { n: 30, out: [1, 0, 0], th: tp2(0.085, 0.035), rim: t => 0.06 * (1 - 0.3 * t), twist: t => 1.0 * S(t * 5 + 0.5), torn: torn(0.45, 15, 0.3), w: hang(tail[2], lash, 0.1, 0.25) });
    scythe(k, E([[440, 498], [395, 497], [345, 496], [298, 502]]), E([[440, 525], [395, 517], [345, 508], [298, 503]]), { n: 10, out: [1, 0, 0], th: tp2(0.04, 0.02), rim: t => 0.035, w: t => k.along([tail[1], tail[2]], t) });
  },
  pose(p, c) {
    const K = p.xy || (p.xy = prep(p)), m = c.m, M = c.mem, t = c.t, Gt = c.gait, L = Gt.legs, run = Gt.run, w = Gt.sway, sp = c.speed / c.scale, moving = sp > 0.06, walk = sat(sp * 0.9) * (1 - run), still = 1 - sat(sp * 2), ph = c.phase * 2 * PI;
    const rest = m.rest, hold = Math.max(m.alert, 0), calm = (1 - 0.9 * hold) * (1 - 0.5 * rest), br = S(t * 1.25 + c.seed * 9), roar = m.call, shake = roar * S(t * 41) * (0.6 + 0.4 * S(t * 7));
    // for combat: M.lunge 0..1 coils, then springs with both hands out; M.swipe 0..1 is one sweep of one arm (M.arm -1 or 1 picks it)
    const lg = sat(M.lunge || 0), coil = ss(0, 0.3, lg) * (1 - ss(0.34, 0.6, lg)), leap = ss(0.34, 0.7, lg), sw = sat(M.swipe || 0), arm = (M.arm || (c.seed < 0.5 ? 1 : -1)) > 0 ? 1 : -1, load = ss(0, 0.26, sw) * (1 - ss(0.3, 0.5, sw)), hit = ss(0.3, 0.55, sw) * (1 - ss(0.72, 1, sw));

    // ---- where the hands and feet want to stand. At ease it stands as if caught in mid-stride: one hand far ahead, one drawn under.
    const turning = sat(Math.abs(c.turn) * 9), at0 = c.world(ZERO), hd0 = c.seed < 0.5 ? -1 : 1; Gt.o.stride = moving || turning > 0.2 ? 3.6 : 16; let worst = 0.34, pick = null; const busy = L.some(l => l.sw > 0);
    for (let i = 0; i < 4; i++) {
      const l = L[i], s = Math.sign(l.tip[0]), f = i % 2 === 0, ahead = s === hd0; let ox = 0, oz = f ? 0.5 : -0.5;
      if (!moving) { const e = 1 - turning, a = m.alert, h = m.show, b = 1 - Math.max(a, h, rest, m.feed, m.fear); ox = s * e * (f ? 0.8 * a + 0.55 * h + 0.35 * m.feed + (ahead ? -0.1 : 0.45) * rest : 0.25 * h + 0.25 * a); oz = e * (f ? b * (ahead ? -0.3 : 1.5) + a * (ahead ? -0.1 : 0.55) + h * 0.65 + rest * (ahead ? 1.45 : 0.45) + m.feed * (ahead ? 0.0 : 0.4) + m.fear * 0.5 : b * (ahead ? 0.3 : -0.55) + a * (ahead ? 0.2 : -0.35) - h * 0.3 - rest * 0.95 - m.feed * 0.2 - m.fear * 0.7); }
      const ez = 1 - Math.exp(-c.dt * 4); ox = l.ox = l.ox === undefined ? ox : l.ox + (ox - l.ox) * ez; oz = l.oz = l.oz === undefined ? oz : l.oz + (oz - l.oz) * ez; // a foot in the air is steered, not switched, to a new place
      const q = c.world([ox, 0, oz]), dx = q[0] - at0[0], dy = q[1] - at0[1], dz = q[2] - at0[2], shift = v => c.ground([v[0] + dx, v[1] + dy, v[2] + dz]);
      if (!l.set || (l.step && l.sw === 0 && !moving)) { l.w = shift(l.set ? l.w : c.world([l.tip[0], 0, l.tip[2]])); l.now = l.w; l.set = 1; l.from = l.from || l.w; l.to = l.to || l.w; }
      if (l.sw > 0) { const e = l.sw * l.sw * (3 - 2 * l.sw), o = l.to, n = shift(o); l.to = n; l.now = [l.now[0] + (n[0] - o[0]) * e, l.now[1] + (n[1] - o[1]) * e, l.now[2] + (n[2] - o[2]) * e]; }
      else if (!moving && !busy) { const h = shift(c.world([l.tip[0], 0, l.tip[2]])), e = Math.hypot(h[0] - l.w[0], h[1] - l.w[1], h[2] - l.w[2]) / c.scale; if (e > worst) { worst = e; pick = l; l.goal = h; } }
      l.step = l.sw > 0; l.air = 0;
    }
    if (pick) { pick.from = pick.w; pick.to = pick.goal; pick.sw = 0.001; pick.now = pick.w; pick.step = true; }

    // ---- hands in the air: a reach, a sweep, or an arm thrown up against the light
    const reach = (l, k, x, y, z, pitch) => { if (k < 0.001) return; const q = c.world([x, y, z]); l.now = [mix(l.now[0], q[0], k), mix(l.now[1], q[1], k), mix(l.now[2], q[2], k)]; l.pitch = mix(l.pitch, pitch, k); l.air = Math.max(l.air, k); if (l.sw === 0) { l.from = l.to = l.w; l.sw = 0.001; l.step = true; } if (!moving && k > 0.4) l.sw = Math.min(l.sw, 0.5); };
    for (let i = 0; i < 4; i += 2) {
      const l = L[i], s = Math.sign(l.tip[0]); reach(l, leap, s * 0.95, 2.15, -4.6, -1.5);
      if (s === arm && sw > 0) { const a = ss(0.02, 0.26, sw) * (1 - ss(0.8, 1, sw)), u = ss(0.28, 0.72, sw), v = 1 - u; reach(l, a, s * (v * v * 2.3 + 2 * u * v * 1.7 - u * u * 1.2), v * v * 3.45 + 2 * u * v * 1.35 + u * u * 1.75, -(v * v * 1.05 + 2 * u * v * 6.0 + u * u * 3.2), mix(-1.3, -0.5, u)); }
      if (s === -hd0) reach(l, ss(0.25, 0.8, m.fear) * still, s * 0.45, 2.8 + 0.05 * S(t * 9), -3.02 + 0.03 * S(t * 13), -2.7);
      const o = L[i + 1]; if (rest > 0.01) { l.pitch = mix(l.pitch, s === hd0 ? 3.0 : -2.45, rest); o.pitch = mix(o.pitch, 2.5, rest); } l.now = mad(l.now, c.up, l.tip[1] * c.scale * (1 - l.air)); o.now = mad(o.now, c.up, o.tip[1] * c.scale); l.pole = [s * mix(0.3, 1, rest), mix(-0.3, s === hd0 ? 0.05 : -0.6, rest), mix(1, 0.8, rest)]; o.pole = [s * mix(0.2, 0.55, rest), mix(-0.35, 0.55, rest), -1];
    }

    // ---- trunk: slung low and rolling at a prowl, bending like a bow at a run, dead still when it stares
    const beat = S(ph + 0.6), flex = run * beat;
    p.move('body', 0.07 * w * walk, 0.02 * br * calm - 0.26 * walk - 0.78 * m.alert + 0.3 * m.show - 0.6 * m.fear * (1 - 0.7 * run) - 1.16 * m.feed - 2.32 * rest - 0.25 * run + 0.14 * run * C(ph + 0.4) - 0.95 * coil + 0.15 * leap - 0.12 * load + 0.012 * shake, 0.42 * walk + 0.22 * run + 0.95 * m.fear * still + 0.45 * coil - 1.15 * leap + 0.25 * m.show - 0.15 * m.alert - 0.25 * hit);
    p.turn('body', 0.004 * br * calm - 0.02 - 0.06 * m.alert + 0.24 * m.show + 0.05 * roar - 0.2 * m.feed + 0.02 * walk + 0.07 * flex + 0.05 * m.fear - 0.05 * coil + 0.1 * leap + 0.04 * rest, 0.03 * w * walk + arm * (0.12 * load - 0.16 * hit) - 0.2 * c.turn * still, 0.05 * w * walk + arm * 0.05 * hit);
    p.turn('chest', 0.05 * m.show - 0.16 * flex - 0.12 * m.feed - 0.04 * coil + 0.006 * shake, 0.09 * w * walk + arm * (0.16 * load - 0.26 * hit) + hd0 * 0.5 * rest, 0.09 * S(ph + 0.5) * walk + 0.008 * shake); p.turn('hip', 0.2 * flex + 0.05 * m.fear + 0.06 * coil + 0.006 * shake, -0.08 * w * walk - hd0 * 0.5 * rest, -0.05 * w * walk);
    // Shoulder struts ride back and up over a hand that passes beneath them, and the wrist rolls forward over it, so the elbow always
    // hangs below the shoulder and the ball always leads into the upper arm.
    for (let i = 0; i < 4; i += 2) {
      const l = L[i], n = i >> 1, s = Math.sign(l.tip[0]), T = K.top[n], q = c.local(l.now), w0 = K.wr[n], ground = (1 - l.air) * (1 - rest), y = w0[1] - l.tip[1], z = w0[2] - l.tip[2];
      for (const b of K.arm[n]) p.place(b); const ahead = p.P[K.arm[n][3]][2] - q[2], back = ss(1.7, 0.3, ahead) * ground; p.turn(T, 0.2 * back + 0.12 * ss(1.8, 2.8, ahead) * -1 * ground + 0.25 * l.air, s * 0.12 * (m.alert + m.show), -s * (0.1 * m.alert + 0.05 * m.show)); p.move(T, 0, 0.1 * back, 0.3 * back); if (ground > 0) l.pitch = mix(l.pitch, Math.max(l.pitch, 2.0 * ss(1.55, 0.2, ahead)), ground);
      p.place(T); p.place(K.arm[n][3]); const A = p.P[K.arm[n][3]], a = -l.pitch * 0.5, d = [A[0] - q[0] - w0[0] + l.tip[0], A[1] - q[1] - y * C(a) + z * S(a), A[2] - q[2] - y * S(a) - z * C(a)], e = Math.hypot(d[0], d[1], d[2]) || 1, push = Math.max(0, mix(1.35, 1.1, rest) - e); if (push > 0) p.move(T, d[0] / e * push, d[1] / e * push, d[2] / e * push);
    }

    // ---- neck, skull and jaw. The skull holds its line while the body works under it.
    const yaw = c.look[0] * (1 - rest), pit = c.look[1] * (1 - rest), up = -0.24 * m.alert + 0.34 * roar + 0.02 * m.show - 0.14 * m.feed - 0.2 * m.fear * (1 - 0.6 * run) - 0.12 * walk - 0.1 * run - 0.1 * coil + 0.12 * leap + 0.1 * rest, side = -hd0 * m.fear * still * 0.95 + hd0 * rest * 1.0 - 0.05 * w * walk;
    for (let i = 0; i < 3; i++) p.turn(K.neck[i], (up + pit * 0.35) / 3 + 0.008 * S(t * 0.7 - i * 0.7) * calm + 0.008 * shake - 0.05 * flex, (yaw * 0.5 + side * 0.6) / 3 + 0.01 * S(t * 0.37 - i) * calm, 0);
    p.turn('head', -0.08 + pit * 0.55 + 0.17 * m.alert + 0.4 * roar - 0.16 * m.show + 0.2 * m.feed - 0.12 * m.fear + 0.1 * walk + 0.06 * run - 0.04 * flex + 0.1 * coil + 0.16 * leap + 0.02 * rest + 0.012 * shake, yaw * 0.45 + side * 0.4 + 0.1 * m.show * S(t * 1.1), 0.12 * m.show * S(t * 1.1 + 0.8) + 0.05 * S(t * 0.31) * calm * still + hd0 * 0.14 * m.fear * still + 0.014 * shake);
    const chew = m.feed * (0.5 + 0.5 * S(t * 4.2)); p.turn('jaw', clamp(-0.16 + 0.03 * br * calm + 0.42 * m.alert + 0.05 * walk - 0.56 * roar - 0.32 * m.show * (0.8 + 0.2 * S(t * 2.3)) + 0.52 * m.fear + 0.48 * rest + 0.05 * m.feed + 0.24 * chew - 0.08 * run + 0.16 * coil - 0.6 * leap - 0.3 * hit + 0.02 * shake, -0.7, 0.46));

    // ---- blades: laid flat to run and hide, raised to warn, fanned wide to threaten
    const fan = 0.95 * m.alert + 0.75 * roar + 1.05 * m.show + 0.4 * coil + 0.7 * leap - 0.35 * run - 0.55 * m.fear - 0.35 * rest + 0.04 * br * calm, hum = roar * 0.04 * S(t * 37) + m.show * 0.02 * S(t * 23), lag = -0.03 * S(ph * 2) * walk - 0.05 * run * S(ph - 0.9);
    p.turn(K.sail[0], -0.22 * fan - 0.12 * m.show + lag + hum); p.turn(K.sail[1], -0.14 * fan + lag + hum);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; p.turn(K.horn[i], -0.05 * fan, s * (0.05 * fan + 0.14 * m.show)); p.turn(K.tine[i], -0.05 * fan + hum * 0.5, s * 0.08 * fan); p.turn(K.flank[i], -0.2 * fan + lag + hum, s * (0.26 * fan + 1.02 * m.show + hum), 0); p.turn(K.flank[i], 0, 0, s * (0.7 * m.show + 0.12 * m.alert)); p.turn(K.rag[i], -0.1 * fan + lag, s * (0.3 * fan + 1.1 * m.show + hum), 0); p.turn(K.rag[i], 0, 0, s * 0.38 * m.show); p.turn(K.whip[i], -0.12 * fan - 0.2 * m.show + 0.04 * S(t * 0.9 + i), s * (0.25 * fan + 0.7 * m.show + 0.05 * S(t * 0.7 + i * 2)), 0); }
    const wag = c.clock('tail', 0.8 + 1.4 * m.show), whip = (0.05 + 0.13 * m.show + 0.06 * roar) * (1 - 0.95 * hold); for (let i = 0; i < 3; i++) { p.turn(K.tail[i], -0.05 * fan - 0.24 * m.show - 0.04 * run - 0.05 * walk + 0.1 * m.fear + rest * [0.02, -0.08, -0.05][i] + 0.05 * run * S(ph - 1.2 - i * 0.6), whip * S(wag - i * 0.6) - 0.06 * S(ph - i * 0.5) * walk - hd0 * rest * 0.62 - c.turn * 0.1, 0); p.turn(K.lash[i], -0.04 * fan - 0.05 * run + rest * [-0.05, -0.1, -0.05][i] + 0.07 * run * S(ph - 2.6 - i * 0.7), 1.3 * whip * S(wag - 1.8 - i * 0.7) - 0.08 * S(ph - 1.6 - i * 0.6) * walk - hd0 * rest * 0.55, 0); }
    for (let n = 0; n < 3; n++) { // the tail never sinks into the ground: it bends up along it
      for (const b of K.trail) p.place(b); let up = 0, low = p.P[K.lash[2]]; const o = p.P[K.tail[0]], see = (q, h) => { const gap = h + 0.1 * rest; if (q[1] < gap) { const e = (gap - q[1]) / Math.max(1, Math.hypot(q[0] - o[0], q[2] - o[2])); if (e > up) { up = e; low = q; } } }; see(p.P[K.lash[0]], 0.35); see(p.P[K.lash[1]], 0.3); see(p.P[K.lash[2]], 0.25); see(p.point(K.lash[2], K.end), 0.2); for (const q of K.ends) see(p.point(q[0], q[1]), 0.2);
      const T = (M.lift ||= [0, 1, 2].map(() => Array.from({ length: 4 }, () => [0, 0])))[n], kt = 1 - Math.exp(-c.dt * 16); up = Math.min(up, 0.9); for (const [i, [b, w]] of [[K.tail[0], 0.45], [K.tail[2], 0.25], [K.lash[0], 0.2], [K.lash[1], 0.1]].entries()) { const Q = p.R[p.b[b].parent], f = p.P[b], X = low[0] - f[0], Z = low[2] - f[2], h = up * w / (Math.hypot(X, Z) || 1), A = (T[i][0] += (-Z * h - T[i][0]) * kt), B = (T[i][1] += (X * h - T[i][1]) * kt); p.turn(b, Q[0] * A + Q[2] * B, Q[3] * A + Q[5] * B, Q[6] * A + Q[8] * B); } }
    for (const b of K.skull) p.scale(b, c.young ? 1.2 : 1.08); const coal = sat(m.show * 1.1 + 0.8 * roar + 0.7 * leap) * (0.95 + 0.05 * S(t * 6.3)); p.scale('ember', 0.6 + 0.4 * coal); p.scale('maw', 0.4 + 0.6 * coal); p.scale('gill', 0.6 + 0.4 * sat(m.show * 1.1 + 0.7 * leap) * (0.99 + 0.01 * S(t * 5.1)));

    // ---- hands stay flat under load, hang from the wrist as they swing, and open wide to seize
    for (let i = 0; i < 4; i += 2) {
      const l = L[i], j = i >> 1, s = Math.sign(l.tip[0]), a = l.sw > 0 ? S(PI * l.sw) : 0, k = l.air, flat = l.pitch * 0.5 * (1 - k); p.turn(K.hd[j], flat - 0.32 * a * (1 - k) + 0.15 * k, 0, 0); const drum = still * (1 - k) * (0.25 * m.alert + 0.05) * (1 - rest);
      for (let n = 0; n < 4; n++) { const [cx, cz, sg] = AXIS[n], lift = drum * Math.pow(Math.max(0, S(t * 2.2 - n * 0.7 + j * 2.1)), 6), x = -0.19 * a * (1 - k) + 0.32 * k + lift - 0.1 * rest, y = -0.42 * a * (1 - k) - 0.42 * k - 0.3 * lift; p.turn(K.fa[j][n], x * cx, -s * sg * 0.16 * Math.max(m.alert, m.show, k), s * x * cz); p.turn(K.fb[j][n], y * cx, 0, s * y * cz); }
      const o = L[i + 1], b = o.sw > 0 ? S(PI * o.sw) : 0; p.turn(K.ft[j], o.pitch * 0.5 * (1 - 0.7 * b) - 0.45 * b, 0, 0);
    }
  }
};
const ZERO = [0, 0, 0], AXIS = [-24, 14, 58, 138].map(a => [C(a * PI / 180), S(a * PI / 180), Math.sign(a)]);
function prep(p) { const id = n => p.id(n), two = n => [id(n + 'L'), id(n + 'R')], run = (n, k) => Array.from({ length: k }, (_, i) => id(n + i)), fin = q => ['L', 'R'].map(n => [0, 1, 2, 3].map(i => id(q + i + n))); return { top: two('top'), arm: ['L', 'R'].map(n => ['body', 'chest', 'top' + n, 'up' + n].map(id)), wr: ['L', 'R'].map(n => p.b[id('wr' + n)].at), neck: run('neck', 3), sail: [id('sail'), id('sailtip')], horn: two('horn'), tine: two('tine'), flank: two('flank'), rag: two('rag'), whip: two('whip'), tail: run('tail', 3), lash: run('lash', 3), trail: ['body', 'hip', ...[0, 1, 2].map(i => 'tail' + i), ...[0, 1, 2].map(i => 'lash' + i), 'whipL', 'whipR'].map(id), end: g(37, 805), ends: [[id('whipL'), g(143, 670, -0.55)], [id('whipR'), g(143, 670, 0.55)], [id('whipL'), g(158, 716, -0.34)], [id('whipR'), g(158, 716, 0.34)]], skull: [id('head'), id('jaw'), ...two('horn'), ...two('tine')], hd: two('hd'), ft: two('ft'), fa: fin('fa'), fb: fin('fb') }; }
