// Carves the stones of the barren warden: huge fragments with a pale rind and black glass inside, like broken flint. Together they are the mould of
// something that is no longer there: the inner face of every stone is a bite out of one and the same round emptiness, HOLLOW.
// Each stone is cut from a distance function: rough skin, flat fresh breaks, the hollow, and the cracks along which it comes apart.
// Nothing happens when this file is loaded. order() has the stones carved in a worker when a barren warden is first needed; where a host refuses
// workers they are carved here, a few milliseconds in every frame.
// Places are in metres, right-handed: x along the way it circles, y up, z outward from the middle of the hollow. In the mesh every stone waits right behind the hollow.
import { rng, clamp, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, hypot, floor, ceil, sqrt } = Math;

export const HOLLOW = { y: 11.8, r: 7.2 }; // its middle and half its width, in the mesh
// s: half sizes along x, y, z. roll: how it leans on its way. n: pieces. open: a fresh break on the outside as well.
export const STONES = [
  { s: [4.9, 2.2, 2.7], roll: 0.08, n: 3, open: 0.62 }, { s: [2.4, 3.4, 2.3], roll: -0.5, n: 2 }, { s: [2, 1.3, 1.7], roll: 0.3, n: 1, open: 0.5 },
  { s: [4.4, 1.8, 2.3], roll: 0.62, n: 2, open: 0.6 }, { s: [1.7, 1.4, 1.5], roll: -0.2, n: 1 }, { s: [2.6, 4, 2.5], roll: -0.55, n: 2, open: 0.55 },
  { s: [2.4, 1.3, 1.8], roll: 0.45, n: 1 }, { s: [5.6, 2.9, 3.6], roll: -0.16, n: 3, open: 0.66 }, { s: [2.8, 1.7, 2.2], roll: 0.5, n: 1, open: 0.5 }
];
export const middle = o => [0, HOLLOW.y, HOLLOW.r + o.s[2] * 0.3]; // of a stone, in the mesh
const PERM = (() => { const r = rng(7123), p = Array.from({ length: 256 }, (_, i) => i), o = new Uint8Array(512); for (let i = 255; i > 0; i--) { const j = r.int(0, i), t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < 512; i++) o[i] = p[i & 255]; return o; })();
// Soft noise, -1..1.
function vn(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z); x -= X; y -= Y; z -= Z; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), a = X & 255, b = Y & 255, c = Z & 255, A = PERM[a] + b, B = PERM[a + 1] + b, AA = PERM[A & 255] + c, AB = PERM[(A + 1) & 255] + c, BA = PERM[B & 255] + c, BB = PERM[(B + 1) & 255] + c, l = (p, q) => PERM[p & 255] + (PERM[q & 255] - PERM[p & 255]) * u;
  const e = l(AA, BA), f = l(AB, BB), g = l(AA + 1, BA + 1), h = l(AB + 1, BB + 1), i = e + (f - e) * v, j = g + (h - g) * v; return (i + (j - i) * w) / 127.5 - 1;
}
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };
const SKIN = 0, BREAK = 1, BITE = 2, CRACK = 3;

// The faces of one stone: {kind, f(x, y, z)} each negative inside; the stone is where all of them are.
export function faces(o, i) {
  const r = rng(5209 + i * 131), C = middle(o), skin = [], out = [], sd = i * 7.3, cr = cos(o.roll), sr = sin(o.roll), N = 13, turn = r() * TAU;
  const lean = n => [n[0] * cr - n[1] * sr, n[0] * sr + n[1] * cr, n[2]], reach = n => hypot(n[0] * o.s[0], n[1] * o.s[1], n[2] * o.s[2]), plane = (n, d) => { const m = lean(n); return [...m, m[0] * C[0] + m[1] * C[1] + m[2] * C[2] + d]; };
  const flat = (q, w) => { const [a, b, c, d] = q, s = r() * 50; return (x, y, z) => { const v = a * x + b * y + c * z - d; return v > 0.7 || v < -0.7 ? v : v + w * vn(x * 0.5 + s, y * 0.5, z * 0.5 - s); }; };
  for (let j = 0; j < N; j++) { const y = 1 - (2 * j + 1) / N + r.range(-0.09, 0.09), a = turn + j * 2.39996 + r.range(-0.3, 0.3), h = sqrt(max(0, 1 - y * y)), n = [cos(a) * h, y, sin(a) * h], l = hypot(...n), u = n.map(v => v / l), q = plane(u, reach(u) * r.range(0.6, 0.98)); if (u[2] > r.range(-0.3, 0.42)) skin.push(q); else if (u[2] > -0.8) out.push({ kind: BREAK, f: flat(q, 0.16) }); }
  // heavy ledges and hollows of the weathered side
  const bed = lean([0.18, 0.95, 0.25]), rough = (x, y, z) => { const a = vn(x * 0.42 + sd, y * 0.42, z * 0.42), b = vn(x * 0.95, y * 0.95 + sd, z * 0.95), h = (x * bed[0] + y * bed[1] + z * bed[2]) * 0.52 + a * 1.5, g = h - floor(h); return 0.38 * a + 0.2 * b + 0.42 * ss(0.6, 0.95, g) - 0.42 * g; };
  const first = { kind: SKIN, f: (x, y, z) => { let m = -99; for (const q of skin) m = smax(m, q[0] * x + q[1] * y + q[2] * z - q[3], 0.45); return m > 1.1 || m < -1.1 ? m : m + rough(x, y, z); } };
  if (o.open) { const a = r.range(-0.9, 0.9), n = [sin(a), r.range(-0.5, 0.6), cos(a)], l = hypot(...n), u = n.map(v => v / l); out.push({ kind: BREAK, f: flat(plane(u, reach(u) * o.open), 0.2) }); }
  out.push({ kind: BITE, f: (x, y, z) => { const Y = y - HOLLOW.y; return HOLLOW.r - sqrt(x * x + Y * Y + z * z); } });
  // the cracks: the same uneven face from both sides, so that the pieces fit
  const cut = (n, d) => { const l = hypot(...n), f = flat(plane(n.map(v => v / l), d), 0.42); return s => ({ kind: CRACK, f: (x, y, z) => s * f(x, y, z) + 0.03 }); }, w = o.s[0]; let split = [[]]; if (o.n > 1) { const c = cut([1, r.range(-0.5, 0.5), r.range(-0.4, 0.4)], o.n > 2 ? -w * 0.3 : r.range(-0.15, 0.15) * w); split = [[c(1)], [c(-1)]]; if (o.n > 2) { const e = cut([1, r.range(-0.9, -0.5), r.range(-0.5, 0.5)], w * 0.32); split = [[c(1)], [c(-1), e(1)], [c(-1), e(-1)]]; } }
  return { C, split: split.map(k => [first, ...out, ...k]), box: o.s.map((v, k) => max(v, k < 2 ? v * abs(cr) + o.s[1 - k] * abs(sr) : v) * 1.05 + 0.4) };
}

// Turns a set of faces into triangles with crisp edges, and pauses after every layer. h: size of a cell. put(p, n, face, rim, deep) adds a corner: rim is the distance to the next face, deep the depth under the skin.
function* carve(F, C, box, h, put, tri) {
  const n = box.map(b => ceil(2 * b / h) + 1), o = box.map((b, k) => C[k] - b), [nx, ny, nz] = n, sx = nx + 1, sy = ny + 1, sz = nz + 1, D = new Float32Array(sx * sy * sz), all = (x, y, z) => { let m = -99; for (let i = 1; i < F.length; i++) { const v = F[i].f(x, y, z); if (v > m) { m = v; if (m > 1.5 * h) return m; } } return max(m, F[0].f(x, y, z)); }, who = (x, y, z) => { let m = -99, w = 0; for (let i = 0; i < F.length; i++) { const v = F[i].f(x, y, z); if (v > m) { m = v; w = i; } } return w; };
  for (let k = 0, q = 0; k < sz; k++, yield) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) D[q++] = all(o[0] + i * h, o[1] + j * h, o[2] + k * h);
  const slope = (f, x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = 1 / (hypot(a, b, c) || 1); return [a * l, b * l, c * l]; }, id = (i, j, k) => i + sx * (j + sy * k), step = [1, sx, sx * sy], cross = [new Map(), new Map(), new Map()], cell = new Map();
  // where the edges of the grid pass through the surface
  const hit = (ax, i, j, k) => { const a = id(i, j, k), M = cross[ax]; let c = M.get(a); if (c === undefined) { const u = D[a], v = D[a + step[ax]]; if (u < 0 === v < 0) c = null; else { const p = [o[0] + i * h, o[1] + j * h, o[2] + k * h], p0 = p[ax]; let lo = 0, hi = 1, fl = u, fh = v, t = u / (u - v); for (let g = 0; g < 2; g++) { p[ax] = p0 + t * h; const m = all(p[0], p[1], p[2]); if (m < 0 === fl < 0) { lo = t; fl = m; } else { hi = t; fh = m; } t = lo + (hi - lo) * clamp(fl / (fl - fh || 1e-9), 0.02, 0.98); } p[ax] = p0 + t * h; c = { p, n: slope(F[who(p[0], p[1], p[2])].f, p[0], p[1], p[2], 0.06) }; } M.set(a, c); } return c; };
  // one corner in every cell the surface runs through, pulled into the edge where faces meet
  const corner = (i, j, k) => { const a = id(i, j, k); let c = cell.get(a); if (c) return c; const L = []; for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) for (const q of [hit(0, i, j + u, k + v), hit(1, i + u, j, k + v), hit(2, i + u, j + v, k)]) if (q) L.push(q); const p = [0, 0, 0]; for (const q of L) for (let e = 0; e < 3; e++) p[e] += q.p[e] / L.length; for (let g = 0; g < 12; g++) for (const q of L) { const d = ((p[0] - q.p[0]) * q.n[0] + (p[1] - q.p[1]) * q.n[1] + (p[2] - q.p[2]) * q.n[2]) * 0.6; for (let e = 0; e < 3; e++) p[e] -= q.n[e] * d; } const at = [i, j, k]; for (let e = 0; e < 3; e++) p[e] = clamp(p[e], o[e] + (at[e] - 0.15) * h, o[e] + (at[e] + 1.15) * h); cell.set(a, (c = { p, by: [] })); return c; };
  // each face has its own copy of a corner, with its own direction
  const own = (c, w) => { if (c.by[w] !== undefined) return c.by[w]; const [x, y, z] = c.p; let rim = 9; for (let i = 0; i < F.length; i++) if (i !== w) rim = min(rim, -F[i].f(x, y, z)); return (c.by[w] = put(c.p, slope(F[w].f, x, y, z, w ? 0.1 : 0.2), w, max(0, rim), max(0, -F[0].f(x, y, z)))); };
  const face = (a, b, c, flip) => { const p = a.p, q = flip ? c.p : b.p, r = flip ? b.p : c.p, u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; if (hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) < 1e-5) return; const w = who((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3); tri(own(a, w), own(flip ? c : b, w), own(flip ? b : c, w)); };
  for (let k = 1; k < nz; k++, yield) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) for (let ax = 0; ax < 3; ax++) {
    const a = id(i, j, k), u = D[a], v = D[a + step[ax]]; if (u < 0 === v < 0) continue; const [A, B, E, G] = ax === 0 ? [corner(i, j - 1, k - 1), corner(i, j, k - 1), corner(i, j, k), corner(i, j - 1, k)] : ax === 1 ? [corner(i - 1, j, k - 1), corner(i - 1, j, k), corner(i, j, k), corner(i, j, k - 1)] : [corner(i - 1, j - 1, k), corner(i, j - 1, k), corner(i, j, k), corner(i - 1, j, k)], flip = u > 0, far = (P, Q) => hypot(P.p[0] - Q.p[0], P.p[1] - Q.p[1], P.p[2] - Q.p[2]);
    if (far(A, E) < far(B, G)) { face(A, B, E, flip); face(A, E, G, flip); } else { face(A, B, G, flip); face(B, E, G, flip); }
  }
}

// The mesh, fine and plain: {v, ix} each, 13 numbers a corner: place, direction, piece, kind of face, distance to the next face, depth under the skin, where the stroke fell.
// Pieces are numbered through, stone after stone. A generator, so that the work can be spread over many frames.
export function* carving(sizes = [0.38, 0.62]) {
  const levels = sizes.map(() => ({ v: [], ix: [] })); let part = 0; for (let i = 0; i < STONES.length; i++) {
    const o = STONES[i], { C, split, box } = faces(o, i), r = rng(911 + i * 17); for (const F of split) {
      const blow = F.map(() => [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]); for (let l = 0; l < sizes.length; l++) { const { v, ix } = levels[l]; yield* carve(F, C, box, sizes[l], (p, n, w, rim, deep) => { const b = blow[w]; v.push(p[0], p[1], p[2], n[0], n[1], n[2], part, F[w].kind, min(rim, 4), min(deep, 6), C[0] + b[0] * o.s[0], C[1] + b[1] * o.s[1], C[2] + b[2] * o.s[2]); return v.length / 13 - 1; }, (a, b, c) => ix.push(a, b, c)); }
      for (let k = 0; k < 4; k++) r(); part++;
    }
  }
  return levels.map(({ v, ix }) => ({ v: new Float32Array(v), ix: new Uint16Array(ix) }));
}
export const carveNow = () => { const g = carving(); for (;;) { const q = g.next(); if (q.done) return q.value; } };

const works = typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope; if (works) globalThis.onmessage = () => { const levels = carveNow(); postMessage(levels, levels.flatMap(l => [l.v.buffer, l.ix.buffer])); };
// Has the stones carved. The answer is asked once a frame for the mesh: null while the work goes on. ms: time it may take from a frame when there is no worker.
export function order(ms = 3) {
  let done = null, slow = null, w = null; const alone = () => { if (w) w.terminate(); w = null; slow ||= carving(); };
  try { w = new Worker(new URL('./barren-carve.js', import.meta.url), { type: 'module' }); w.onmessage = e => { done = e.data; w.terminate(); w = null; }; w.onerror = alone; w.postMessage(0); } catch { alone(); }
  return () => { if (!done && slow) { const t = performance.now(); do { const q = slow.next(); if (q.done) { done = q.value; slow = null; } } while (slow && performance.now() - t < ms); } return done; };
}