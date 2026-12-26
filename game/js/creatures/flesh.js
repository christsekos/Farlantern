// Sculpts one smooth body out of simple solids, then turns it into a skinned mesh.
// Solids melt into each other, so there are no seams at joints. Pure maths: safe in a worker.
import { clamp } from '../math.js';

const D = 26; // numbers stored per solid
export class Flesh {
  constructor() { this.s = []; this.meta = []; this.cuts = []; }
  // Tapered capsule from a to b. o: {bone | bone:[from,to], region, k: melt radius, s:[from,to] coat coordinate, sq:[x,y,z] squash, glow, fur, thin}
  cone(a, b, ra, rb, o = {}) { this.add(0, a, b, ra, rb, o); return this; }
  // Ellipsoid. r is a number or [x,y,z]. tilt rotates it about the x axis (radians).
  ball(c, r, o = {}) { const R = Array.isArray(r) ? r : [r, r, r]; this.add(1, c, R, o.tilt || 0, 0, o); return this; }
  // Same solids, but carved away (mouths, nostrils, gill slits, eye sockets).
  cutCone(a, b, ra, rb, k = 0.03) { this.add(0, a, b, ra, rb, { k, cut: 1 }); return this; }
  cutBall(c, r, k = 0.03, tilt = 0) { this.ball(c, r, { k, cut: 1, tilt }); return this; }
  add(t, a, b, ra, rb, o) {
    const q = new Float64Array(D), sq = o.sq || [1, 1, 1]; q[0] = t; q[1] = a[0]; q[2] = a[1]; q[3] = a[2]; q[4] = b[0]; q[5] = b[1]; q[6] = b[2]; q[7] = ra; q[8] = rb; q[10] = sq[0]; q[11] = sq[1]; q[12] = sq[2]; q[13] = sq[0] !== 1 || sq[1] !== 1 || sq[2] !== 1 ? 1 : 0; q[14] = Math.min(...sq);
    if (t === 0) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l2 = Math.max(1e-9, x * x + y * y + z * z), rr = clamp(ra - rb, -Math.sqrt(l2) * 0.98, Math.sqrt(l2) * 0.98); q[8] = ra - rr; q[15] = x; q[16] = y; q[17] = z; q[18] = l2; q[19] = rr; q[20] = l2 - rr * rr; q[21] = 1 / l2; q[22] = (a[0] + b[0]) / 2; q[23] = (a[1] + b[1]) / 2; q[24] = (a[2] + b[2]) / 2; }
    else { q[15] = Math.cos(ra); q[16] = Math.sin(ra); q[22] = a[0]; q[23] = a[1]; q[24] = a[2]; }
    const rad = t === 0 ? Math.max(ra, rb) : Math.max(b[0], b[1], b[2]), thin = t === 0 ? Math.min(ra, q[8]) : Math.min(b[0], b[1], b[2]); q[9] = o.k ?? thin * 0.8;
    if (o.cut) { this.cuts.push(q); return; }
    const bn = o.bone ?? 0; this.s.push(q); this.meta.push({ b0: Array.isArray(bn) ? bn[0] : bn, b1: Array.isArray(bn) ? bn[1] : bn, region: o.region || 0, s0: o.s ? o.s[0] : 0.5, s1: o.s ? o.s[1] : 0.5, glow: o.glow || 0, fur: o.fur ?? null, thin: o.thin || 0, soft: o.soft ?? Math.max(0.3 * thin, 0.004), rad });
  }
}
function dist(q, x, y, z, grow) {
  if (q[13]) { x = q[22] + (x - q[22]) / q[10]; y = q[23] + (y - q[23]) / q[11]; z = q[24] + (z - q[24]) / q[12]; }
  let d;
  if (q[0] === 0) {
    const l2 = q[18], rr = q[19], px = x - q[1], py = y - q[2], pz = z - q[3], bx = q[15], by = q[16], bz = q[17], yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const ux = px * l2 - bx * yy, uy = py * l2 - by * yy, uz = pz * l2 - bz * yy, x2 = ux * ux + uy * uy + uz * uz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * q[20] * z2 > k) d = Math.sqrt(x2 + z2) * q[21] - q[8]; else if (Math.sign(yy) * q[20] * y2 < k) d = Math.sqrt(x2 + y2) * q[21] - q[7]; else d = (Math.sqrt(x2 * q[20] * q[21]) + yy * rr) * q[21] - q[7];
  } else {
    let px = x - q[1], py = y - q[2], pz = z - q[3]; if (q[16]) { const t = py * q[15] + pz * q[16]; pz = pz * q[15] - py * q[16]; py = t; }
    const a = px / q[4], b = py / q[5], c = pz / q[6], k0 = Math.sqrt(a * a + b * b + c * c), e = a / q[4], f = b / q[5], g = c / q[6], k1 = Math.sqrt(e * e + f * f + g * g); d = k1 < 1e-9 ? -Math.min(q[4], q[5], q[6]) : k0 * (k0 - 1) / k1;
  }
  return d * q[14] - grow;
}
const smin = (a, b, k) => { const h = k > 0 ? Math.max(k - Math.abs(a - b), 0) / k : 0; return Math.min(a, b) - h * h * k * 0.25; };

// Extract the surface at cell size h (metres). relief: optional function(x,y,z) that raises the skin by that many metres.
export function polygonize(flesh, h, relief) {
  const S = flesh.s, C = flesh.cuts, n = S.length; if (!n) return null; let kMax = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const grow = S.map(q => { const t = q[0] === 0 ? Math.min(q[7], q[8]) : Math.min(q[4], q[5], q[6]); return Math.max(0, h * 0.62 - t * q[14]); }); // keep thin parts alive at coarse detail
  S.forEach((q, i) => { kMax = Math.max(kMax, q[9]); const r = q[0] === 0 ? Math.max(q[7], q[8]) : Math.max(q[4], q[5], q[6]); for (let a = 0; a < 3; a++) { const m = (q[13] ? Math.max(q[10 + a], 1) : 1) * r + q[9] * 0.5 + grow[i], x = q[1 + a], y = q[0] === 0 ? q[4 + a] : x; lo[a] = Math.min(lo[a], Math.min(x, y) - m); hi[a] = Math.max(hi[a], Math.max(x, y) + m); } });
  let N; for (;;) { N = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h) + 4); if (N[0] * N[1] * N[2] < 9e6) break; h *= 1.12; } const o = lo.map(v => v - 2 * h), [X, Y, Z] = N, XY = X * Y;
  const evalAt = (x, y, z, L) => { let d = 1e9; for (let i = 0; i < L.length; i++) { const j = L[i], e = dist(S[j], x, y, z, grow[j]); d = d > 1e8 ? e : smin(d, e, S[j][9]); } for (let i = 0; i < C.length; i++) { const e = -dist(C[i], x, y, z, 0); d = -smin(-d, -e, C[i][9]); } return relief ? d - relief(x, y, z) : d; };
  const all = S.map((_, i) => i), B = 8, bx = Math.ceil(X / B), by = Math.ceil(Y / B), bz = Math.ceil(Z / B), F = new Float32Array(X * Y * Z), live = new Uint8Array(bx * by * bz), lists = new Array(bx * by * bz), hd = h * B * 0.5 * 1.7321;
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const cx = o[0] + (i + 0.5) * B * h, cy = o[1] + (j + 0.5) * B * h, cz = o[2] + (k + 0.5) * B * h, dl = all.map(q => dist(S[q], cx, cy, cz, grow[q])), m = Math.min(...dl), id = k * bx * by + j * bx + i, on = Math.abs(m) < hd * 1.3 + kMax + h * 2 || (C.length && m < hd * 1.3); live[id] = on ? 1 : 0;
    const L = on ? all.filter(q => dl[q] < m + hd * 2.4 + kMax) : null; lists[id] = L; const x1 = Math.min(X, (i + 1) * B), y1 = Math.min(Y, (j + 1) * B), z1 = Math.min(Z, (k + 1) * B);
    for (let c = k * B; c < z1; c++) for (let b = j * B; b < y1; b++) for (let a = i * B, w = c * XY + b * X + a; a < x1; a++, w++) F[w] = on ? evalAt(o[0] + a * h, o[1] + b * h, o[2] + c * h, L) : m;
  }
  const P = [], owner = [], map = new Int32Array(X * Y * Z).fill(-1), idx = [], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], off = [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1], g = new Float64Array(8);
  for (let c = 0; c < Z - 1; c++) for (let b = 0; b < Y - 1; b++) for (let a = 0; a < X - 1; a++) {
    const id = ((c / B) | 0) * bx * by + ((b / B) | 0) * bx + ((a / B) | 0); if (!live[id] && (a % B !== B - 1) && (b % B !== B - 1) && (c % B !== B - 1)) { a += B - 2 - (a % B); continue; } // nothing inside this block
    const w = c * XY + b * X + a; let m = 0; for (let q = 0; q < 8; q++) { g[q] = F[w + off[q]]; if (g[q] < 0) m |= 1 << q; } if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, ct = 0; for (const [p, q] of E) { const u = g[p], v = g[q]; if ((u < 0) === (v < 0)) continue; const t = u / (u - v), A = [p & 1, (p >> 1) & 1, p >> 2], G = [q & 1, (q >> 1) & 1, q >> 2]; sx += A[0] + (G[0] - A[0]) * t; sy += A[1] + (G[1] - A[1]) * t; sz += A[2] + (G[2] - A[2]) * t; ct++; }
    map[w] = P.length / 3; P.push(o[0] + (a + sx / ct) * h, o[1] + (b + sy / ct) * h, o[2] + (c + sz / ct) * h); owner.push(id);
    if (a > 0 && b > 0 && c > 0) for (const [ax, u, v] of [[1, X, XY], [X, XY, 1], [XY, 1, X]]) { const f0 = g[0], f1 = F[w + ax]; if ((f0 < 0) === (f1 < 0)) continue; const q0 = map[w], q1 = map[w - u], q2 = map[w - u - v], q3 = map[w - v]; if (q1 < 0 || q2 < 0 || q3 < 0) continue; f0 < 0 ? idx.push(q0, q1, q2, q0, q2, q3) : idx.push(q0, q2, q1, q0, q3, q2); }
  }
  // Snap onto the true surface, then bake normals, occlusion, bone weights and coat attributes.
  const nv = P.length / 3, nor = new Float32Array(nv * 3), ao = new Float32Array(nv), bi = new Uint8Array(nv * 4), bw = new Float32Array(nv * 4), at = new Float32Array(nv * 5), e = h * 0.5, size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  for (let i = 0; i < nv; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const L = lists[owner[i]] || all; let nx = 0, ny = 1, nz = 0;
    for (let it = 0; it < 2; it++) { const d1 = evalAt(x + e, y - e, z - e, L), d2 = evalAt(x - e, y - e, z + e, L), d3 = evalAt(x - e, y + e, z - e, L), d4 = evalAt(x + e, y + e, z + e, L); nx = d1 - d2 - d3 + d4; ny = -d1 - d2 + d3 + d4; nz = -d1 + d2 - d3 + d4; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (it === 0) { const d = clamp(evalAt(x, y, z, L), -h, h) / Math.max(0.35, l / (4 * e)); x -= nx * d; y -= ny * d; z -= nz * d; } }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz;
    let oc = 0, wt = 1; for (let q = 1; q <= 4; q++) { const t = size * 0.011 * q * q * 0.6; oc += wt * Math.max(0, t - evalAt(x + nx * t, y + ny * t, z + nz * t, all)) / t; wt *= 0.72; } ao[i] = clamp(1 - oc * 0.42, 0.12, 1);
    let dm = 1e9; const dl = L.map(q => { const d = dist(S[q], x, y, z, grow[q]); if (d < dm) dm = d; return d; }), W = new Map(); let tw = 0, s = 0, gl = 0, fur = 0, th = 0, bestR = 0, bestW = -1;
    L.forEach((q, u) => { const M = flesh.meta[q], w = Math.exp(-(dl[u] - dm) / (M.soft + 1e-4)); if (w < 0.004) return; let t = 0.5; if (S[q][0] === 0) t = clamp(((x - S[q][1]) * S[q][15] + (y - S[q][2]) * S[q][16] + (z - S[q][3]) * S[q][17]) * S[q][21], 0, 1); W.set(M.b0, (W.get(M.b0) || 0) + w * (1 - t)); W.set(M.b1, (W.get(M.b1) || 0) + w * t); tw += w; s += w * (M.s0 + (M.s1 - M.s0) * t); gl += w * M.glow; fur += w * (M.fur || 0); th += w * M.thin; if (w > bestW) { bestW = w; bestR = M.region; } });
    const top = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0) || 1; top.forEach(([b, w], u) => { bi[i * 4 + u] = b; bw[i * 4 + u] = w / sum; }); at.set([bestR, s / tw, gl / tw, th / tw, fur / tw], i * 5);
  }
  return { n: nv, pos: new Float32Array(P), nor, ao, bi, bw, at, idx, h };
}
