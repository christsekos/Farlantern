// The species builder. A species file describes bones, flesh, fins, eyes and skin with this; it never touches the GPU.
import { rng, norm, sub, add, mul, mad, cross, dot, mix, mix3, clamp, ss, sat, TAU, anyPerp, hex, len } from '../math.js';
import { Flesh, polygonize } from './flesh.js';

// Skin regions. The number is stored per vertex; each one gets its own look.
export const R = { BODY: 0, BELLY: 1, FIN: 2, HORN: 3, EYE: 4, GLOW: 5, CREST: 6, SHELL: 7 };
export const PATTERN = { NONE: 0, SPOTS: 1, STRIPES: 2, ROSETTES: 3, NET: 4, MARBLE: 5, FADE: 6, BANDS: 7, EYESPOT: 8, VEINS: 9 };
export const BUMP = { NONE: 0, SCALES: 1, WRINKLES: 2, PLATES: 3, PORES: 4, RIDGES: 5 };
export const PULSE = { STEADY: 0, WAVE: 1, BREATHE: 2, SPARKLE: 3 };
const SKIN = { a: [0.5, 0.45, 0.4], b: [0.2, 0.18, 0.16], c: [0.8, 0.76, 0.7], rough: 0.7, metal: 0, thin: 0, pattern: 0, scale: 6, sharp: 0.5, dorsal: 0, glow: [0, 0, 0], glowAmt: 0, pulse: 0, pulseSpeed: 0.4, pulseFreq: 2, irid: 0, bump: 0, bumpScale: 30, bumpAmt: 0.5, counter: 0.6 };
// EYE only: pupil is the size of the pupil in a call, a display or a fright, against 1 at ease. Below 1 looks startled, above 1 looks warm.
const PUPIL = 0.62;

export class Kit {
  constructor(seed, pal, o = {}) { this.r = rng(seed); this.pal = pal; this.lod = Math.min(2, o.lod || 0); this.far = o.lod === 3; /* the far shape: level 2, thinned out (see thin) */ this.dry = !!o.dry; this.bones = []; this.flesh = new Flesh(); this.res = 0.03; this.skins = Array.from({ length: 8 }, () => ({ ...SKIN })); this.legs = []; this.chains = []; this.x = { p: [], n: [], a: [], bi: [], bw: [], t: [], u: [], i: [] }; this.reliefFn = null; this.info = {}; }
  bone(name, parent, at) { const p = parent == null ? -1 : typeof parent === 'string' ? this.id(parent) : parent; this.bones.push({ name, parent: p, at: [...at] }); if (this.bones.length > 64) throw new Error('more than 64 bones'); return this.bones.length - 1; }
  id(n) { if (typeof n === 'number') return n; const i = this.bones.findIndex(b => b.name === n); if (i < 0) throw new Error('no bone called ' + n); return i; }
  at(n) { return this.bones[this.id(n)].at; }
  // A run of bones through the given points: name0, name1, ... Returns their indices (the last point is the tip, not a bone).
  spine(name, parent, pts) { const ids = []; for (let i = 0; i < pts.length - 1; i++) ids.push(this.bone(name + i, i ? ids[i - 1] : parent, pts[i])); return ids; }
  // Flesh along a run of bones. radii has one entry per point.
  flow(ids, pts, radii, o = {}) { const n = pts.length - 1; for (let i = 0; i < n; i++) { const s = o.s || [0, 1]; this.flesh.cone(pts[i], pts[i + 1], radii[i], radii[i + 1], { ...o, bone: ids[Math.min(i, ids.length - 1)], s: [mix(s[0], s[1], i / n), mix(s[0], s[1], (i + 1) / n)] }); } return this; }
  skin(region, o) { Object.assign(this.skins[region], o); return this; }
  mirror(fn) { fn(-1, 'L'); fn(1, 'R'); return this; }
  // ---- extra geometry. w: a bone, or [[bone, weight], ...]
  vtx(p, n, w, o) {
    const x = this.x, W = Array.isArray(w) ? w.map(([b, q]) => [this.id(b), q]) : [[this.id(w), 1]], s = W.sort((a, b) => b[1] - a[1]).slice(0, 4), t = s.reduce((a, b) => a + b[1], 0) || 1; x.p.push(...p); x.n.push(...n); x.a.push(o.ao ?? 1);
    for (let i = 0; i < 4; i++) { x.bi.push(s[i] ? s[i][0] : 0); x.bw.push(s[i] ? s[i][1] / t : 0); } x.t.push(o.region || 0, o.s ?? 0.5, o.glow || 0, o.thin || 0, o.fur || 0); x.u.push(o.u || 0, o.v || 0, o.vary ?? 0.5); return x.p.length / 3 - 1;
  }
  seg(n) { return Math.max(3, Math.round(n * [1, 0.55, 0.3][this.lod])); }
  // Smooth weights for a position t (0..1) along a run of bones.
  along(ids, t) { const f = clamp(t * ids.length - 0.5, 0, ids.length - 1), i = Math.floor(f), k = f - i; return i + 1 < ids.length ? [[ids[i], 1 - k], [ids[i + 1], k]] : [[ids[i], 1]]; }
  // Tube through points, for tentacles, horns, whiskers. o: {bones, region, seg, s, ridges, ridgeDepth, glow, thin, flat}
  tube(pts, radii, o = {}) {
    if (this.dry) return this; const sg = this.seg(o.seg || 10), sm = this.smooth(pts, radii, this.seg(o.steps || Math.max(6, pts.length * 3))), n = sm.length, ids = (o.bones || [0]).map(b => this.id(b)), st = this.x.p.length / 3; let ref = o.up ? norm(o.up) : anyPerp(norm(sub(sm[1].p, sm[0].p)));
    for (let k = 0; k < n; k++) { const t = k / (n - 1), T = norm(sub(sm[Math.min(k + 1, n - 1)].p, sm[Math.max(k - 1, 0)].p)); ref = norm(mad(ref, T, -dot(ref, T))); const b = cross(T, ref); let r = sm[k].r; if (o.ridges) r *= 1 + (o.ridgeDepth || 0.12) * Math.pow(Math.abs(Math.sin(t * o.ridges * Math.PI)), 3); for (let s = 0; s <= sg; s++) { const a = s / sg * TAU, d = add(mul(ref, Math.cos(a)), mul(b, Math.sin(a) * (o.flat || 1))); this.vtx(mad(sm[k].p, d, r), norm(d), this.along(ids, t), { ...o, s: o.s ? mix(o.s[0], o.s[1], t) : t, u: t, v: s / sg, glow: typeof o.glow === 'function' ? o.glow(t) : o.glow }); } }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < sg; s++) { const a = st + k * (sg + 1) + s; this.x.i.push(a, a + 1, a + sg + 2, a, a + sg + 2, a + sg + 1); } return this;
  }
  smooth(pts, radii, n) { const out = [], m = pts.length - 1; for (let i = 0; i <= n; i++) { const f = i / n * m, k = Math.min(m - 1, Math.floor(f)), t = f - k, g = j => pts[clamp(j, 0, m)], c = a => { const p0 = g(k - 1)[a], p1 = g(k)[a], p2 = g(k + 1)[a], p3 = g(k + 2)[a]; return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); }; out.push({ p: [c(0), c(1), c(2)], r: mix(radii[k], radii[k + 1], t) }); } return out; }
  // Thin sheet. fn(u, v) returns {p:[x,y,z], w: weights, ...}; u,v in 0..1. Drawn from both sides.
  sheet(nu, nv, fn, o = {}) {
    if (this.dry) return this; const U = this.seg(nu), W = this.seg(nv), st = this.x.p.length / 3, e = 0.004;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const u = i / U, w = j / W, q = fn(u, w), a = fn(Math.min(1, u + e), w).p, b = fn(Math.max(0, u - e), w).p, c = fn(u, Math.min(1, w + e)).p, d = fn(u, Math.max(0, w - e)).p; let n = cross(sub(a, b), sub(c, d)); n = len(n) < 1e-9 ? [0, 1, 0] : norm(n); this.vtx(q.p, n, q.w, { region: R.FIN, thin: 0.9, ...o, ...q, u, v: w }); }
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = st + i * (W + 1) + j; this.x.i.push(a, a + W + 1, a + W + 2, a, a + W + 2, a + 1); } return this;
  }
  // Eyeball with the gaze along fwd. The iris, pupil and lids are drawn by the shader.
  eye(c, r, fwd, bone, o = {}) {
    if (this.dry) return this; const f = norm(fwd), up = norm(mad([0, 1, 0], f, -f[1])), rt = cross(f, up), a = this.seg(22), b = this.seg(14), st = this.x.p.length / 3;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * Math.PI * 0.72, ph = i / a * TAU, x = Math.sin(th) * Math.cos(ph), y = Math.sin(th) * Math.sin(ph), z = Math.cos(th), d = add(add(mul(rt, x), mul(up, y)), mul(f, z)); this.vtx(mad(c, d, r * (z > 0.9 ? 1.02 : 1)), d, bone, { region: R.EYE, u: x * 0.5 + 0.5, v: y * 0.5 + 0.5, s: th / Math.PI, glow: o.glow || 0 }); }
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; this.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); } return this;
  }
  // One curved blade: feathers, quills, leaf-like fronds.
  blade(p, dir, side, L, W, bone, o = {}) { const d = norm(dir), s = norm(mad(side, d, -dot(side, d))), n = cross(s, d), c = o.curl || 0; return this.sheet(o.nu || 6, 2, (u, w) => { const t = u, wd = W * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.08 + 0.92 * Math.pow(t, o.shape || 0.7))), 0.8); return { p: add(add(mad(p, d, L * t), mul(n, c * L * t * t)), mul(s, (w - 0.5) * 2 * wd)), w: o.weights ? o.weights(t) : bone, s: t }; }, { region: R.CREST, thin: 0.5, ...o }); }
  // Small solid ball outside the flesh: glow beads, warts, toe pads.
  bead(c, r, bone, o = {}) { if (this.dry) return this; const Q = Array.isArray(r) ? r : [r, r, r], a = this.seg(o.seg || 12), b = this.seg(8), st = this.x.p.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * Math.PI, ph = i / a * TAU, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; this.vtx([c[0] + d[0] * Q[0], c[1] + d[1] * Q[1], c[2] + d[2] * Q[2]], norm([d[0] / Q[0], d[1] / Q[1], d[2] / Q[2]]), bone, { region: R.GLOW, glow: 1, thin: 0.6, ...o }); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; this.x.i.push(q, q + 1, q + a + 2, q, q + a + 2, q + a + 1); } return this; }
  relief(fn) { this.reliefFn = fn; return this; }
  leg(o) { this.legs.push(o); return this; }
  chain(bones, tip, o) { this.chains.push({ bones, tip, o }); return this; }
  // Pack sculpted flesh and extra geometry into one 36-byte-per-vertex buffer.
  mesh() {
    const F = this.flesh.s.length ? polygonize(this.flesh, this.res * [1, 1.9, 4][this.lod], this.lod < 2 ? this.reliefFn : null) : null, x = this.x, n0 = F ? F.n : 0, n1 = x.p.length / 3, n = n0 + n1, buf = new ArrayBuffer(n * 36), f = new Float32Array(buf), s = new Int16Array(buf), u = new Uint8Array(buf); let bad = 0;
    const put = (i, p, q, nr, nq, ao, bi, bw, bq, t, tq, uv, uq) => { const o = i * 36; for (let a = 0; a < 3; a++) { if (!Number.isFinite(p[q + a]) || !Number.isFinite(nr[nq + a])) bad++; f[o / 4 + a] = p[q + a]; s[o / 2 + 6 + a] = clamp(nr[nq + a], -1, 1) * 32767; } s[o / 2 + 9] = clamp(ao, 0, 1) * 32767; let sum = 0; for (let a = 0; a < 4; a++) { u[o + 20 + a] = bi[bq + a]; const w = a < 3 ? Math.round(bw[bq + a] * 255) : 0; u[o + 24 + a] = w; sum += w; } const top = u[o + 24]; u[o + 24] = clamp(top + 255 - sum, 0, 255); if (sum - top + u[o + 24] !== 255) u[o + 25] = 255 - u[o + 24] - u[o + 26]; u[o + 28] = t[tq]; for (let a = 1; a < 4; a++) u[o + 28 + a] = clamp(t[tq + a], 0, 1) * 255; u[o + 32] = clamp(t[tq + 4], 0, 1) * 255; if (uv) for (let a = 0; a < 3; a++) u[o + 33 + a] = clamp(uv[uq + a], 0, 1) * 255; else u[o + 35] = 128; };
    for (let i = 0; i < n0; i++) put(i, F.pos, i * 3, F.nor, i * 3, F.ao[i], F.bi, F.bw, i * 4, F.at, i * 5, null, 0); for (let i = 0; i < n1; i++) put(n0 + i, x.p, i * 3, x.n, i * 3, x.a[i], x.bi, x.bw, i * 4, x.t, i * 5, x.u, i * 3);
    const m = (F ? F.idx.length : 0) + x.i.length, idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); if (F) idx.set(F.idx, 0); for (let i = 0, o = F ? F.idx.length : 0; i < x.i.length; i++) idx[o + i] = x.i[i] + n0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const q = f[i * 9 + a]; if (q < lo[a]) lo[a] = q; if (q > hi[a]) hi[a] = q; }
    const M = { vtx: buf, idx, n: m, verts: n, bad, lo, hi }; return this.far ? thin(M) : M;
  }
  // Skin settings as one uniform block: 8 regions x 7 vec4.
  uniforms() { const o = new Float32Array(8 * 28); this.skins.forEach((k, i) => o.set([...k.a, k.rough, ...k.b, k.metal, ...k.c, k.thin, k.pattern, k.scale, k.sharp, k.dorsal, ...k.glow, k.glowAmt, k.pulse, k.pulseSpeed, i === R.EYE ? k.pupil ?? PUPIL : k.pulseFreq, k.irid, k.bump, k.bumpScale, k.bumpAmt, k.counter], i * 28)); return o; }
}
export { mix, mix3, clamp, ss, sat, norm, sub, add, mul, mad, cross, dot, len, hex, TAU, anyPerp };
// A shape for animals a few dozen pixels tall: points close together become one. Points that face different ways stay apart, so legs and sails keep both their sides.
function thin(M, parts = 22) {
  const f = new Float32Array(M.vtx), s = new Int16Array(M.vtx), u = new Uint8Array(M.vtx), c = Math.max(...M.hi.map((v, a) => v - M.lo[a])) / parts, at = new Map(), to = new Uint32Array(M.verts), keep = [], out = [], seen = new Set(), at3 = i => [f[i * 9], f[i * 9 + 1], f[i * 9 + 2]], face = (a, b, d) => cross(sub(at3(b), at3(a)), sub(at3(d), at3(a)));
  for (let i = 0; i < M.verts; i++) { let k = 0; for (let a = 0; a < 3; a++) k = k * 64 + Math.floor((f[i * 9 + a] - M.lo[a]) / c); for (let a = 0; a < 3; a++) k = k * 2 + (s[i * 18 + 6 + a] < 0 ? 1 : 0); let q = at.get(k); if (q === undefined) { at.set(k, (q = keep.length)); keep.push(i); } to[i] = q; }
  for (let i = 0; i < M.n; i += 3) { const a = to[M.idx[i]], b = to[M.idx[i + 1]], d = to[M.idx[i + 2]]; if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), k = (lo * 65536 + (a + b + d - lo - hi)) * 65536 + hi; if (seen.has(k)) continue; seen.add(k);
    if (dot(face(keep[a], keep[b], keep[d]), face(M.idx[i], M.idx[i + 1], M.idx[i + 2])) <= 0) continue; // turned inside out by the joining
    out.push(a, b, d); }
  const vtx = new ArrayBuffer(keep.length * 36), w = new Uint8Array(vtx); keep.forEach((i, j) => w.set(u.subarray(i * 36, i * 36 + 36), j * 36)); return { ...M, vtx, idx: new Uint16Array(out), n: out.length, verts: keep.length };
}
// Build one species at one level of detail.
export function buildSpecies(def, seed, pal, lod = 0, dry = false) { const k = new Kit(seed, pal, { lod, dry }); def.build(k, k.r, pal); return k; }
