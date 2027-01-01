// Leads the traveller to a place they chose: a mark to follow, and on foot a trail of light over ground that can be walked.
import { norm, sub, add, mul, mad, dot, cross, len, dist, flat, clamp, sat, ss, anyPerp, TAU } from './math.js';

export const WALK = 4000;  // metres: what lies farther is a journey for the ship, and the trail leads to the ship
const CELL = 9, RING = 420, STEP = 3, WORK = 110, CAP = 7000, SHIP = [0.95, 0.9, 0.78];

export const arc = (b, p, q) => { const x = norm(sub(p, b.pos)), y = norm(sub(q, b.pos)); return b.R * Math.atan2(len(cross(x, y)), dot(x, y)); };

// The places of a world to choose from: dark lanterns first, the nearest first, and the ship when you are out of it.
export function places(b, pos, ship) {
  const L = (b.lanterns || []).map(l => ({ id: l.id, kind: 'lantern', name: l.name || 'Lantern', col: l.col || SHIP, lit: !!l.lit, dist: arc(b, pos, l.p) })).sort((x, y) => x.lit - y.lit || x.dist - y.dist);
  if (ship) L.push({ id: 'ship', kind: 'ship', name: 'Your ship', col: SHIP, lit: false, dist: arc(b, pos, ship) }); return L;
}
// Where the mark belongs for an eye at `from`. What lies behind the curve of its world is marked on the horizon, in the direction to travel: a mark under your feet leads nowhere.
export function sight(b, from, to) {
  const v = sub(from, b.pos), r = len(v), u = mul(v, 1 / r), w = sub(to, b.pos), q = len(w), A = Math.atan2(len(cross(u, mul(w, 1 / q))), dot(u, w) / q), dip = Math.acos(Math.min(1, b.R / Math.max(r, b.R))), D = dist(from, to);
  if (A <= dip + Math.acos(Math.min(1, b.R / Math.max(q, b.R)))) return { p: to, dist: D, over: false };
  const f = flat(w, u), g = len(f) > 1e-9 ? f : anyPerp(u); return { p: mad(mad(from, g, D * Math.cos(dip)), u, -D * Math.sin(dip)), dist: Math.max(D, A * b.R), over: true };
}

// What a stretch of ground costs, in metres of easy walking.
export function toll(b, run, h0, h1) {
  const s0 = b.sea ? Math.max(h0, 0) : h0, s1 = b.sea ? Math.max(h1, 0) : h1, g = (s1 - s0) / run; let k = 1 + 2.2 * g * g + (g > 0.95 ? 40 : g < -0.95 ? 7 : 0);
  if (b.sea === 1 && Math.min(h0, h1) < -1.1) k *= 3.6; else if (b.sea === 2 && Math.min(h0, h1) < 0.3) k *= 60; return run * k;
}
class Heap { constructor() { this.a = []; } push(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= k) break; a[i] = a[p]; i = p; } a[i] = [k, v]; } pop() { const a = this.a, o = a[0], x = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[c][0] >= x[0]) break; a[i] = a[c]; i = c; } a[i] = x; } return o; } }

// The easiest way on foot from `from` towards `to`, as a generator that rests after every piece of work. Looks about 400 m ahead; the end of a longer way is found again on the walk.
export function* seek(height, b, from, to) {
  const u = norm(sub(from, b.pos)), f0 = flat(sub(to, b.pos), u), e = len(f0) > 1e-9 ? f0 : anyPerp(u), r = cross(e, u), D = arc(b, from, to), dir = (x, y) => norm(add(u, add(mul(e, x / b.R), mul(r, y / b.R)))), N = 128, H = new Map(), key = (i, j) => (i + N) * 256 + j + N; let work = 0;
  const at = (i, j) => { const k = key(i, j); let h = H.get(k); if (h === undefined) { H.set(k, h = height(b, dir(i * CELL, j * CELL))); work++; } return h; }, deep = b.sea === 1 ? -1.1 : 0.3, rim = (i, j) => (b.sea !== 1 && b.sea !== 2 || at(i, j) < deep ? 1 : at(i + 1, j) < deep || at(i - 1, j) < deep || at(i, j + 1) < deep || at(i, j - 1) < deep ? (b.sea === 1 ? 1.5 : 12) : 1), /* keep a little away from deep water and lava */ gx = D / CELL, G = new Map([[key(0, 0), 0]]), from1 = new Map(), done = new Set(), Q = new Heap(), left = (i, j) => Math.hypot(gx - i, j) * CELL;
  Q.push(left(0, 0), [0, 0]); let end = null, near = [0, 0], best = Infinity, whole = false, n = 0;
  while (Q.a.length && n < CAP) {
    const [, c] = Q.pop(), [i, j] = c, k = key(i, j); if (done.has(k)) continue; done.add(k); n++; const l = left(i, j); if (l < best) { best = l; near = c; } if (l < CELL * 0.9) { end = c; whole = true; break; } if (Math.hypot(i, j) * CELL >= RING) { end = c; break; }
    const g = G.get(k), h = at(i, j); for (let a = -1; a < 2; a++) for (let q = -1; q < 2; q++) { if (!a && !q) continue; const x = i + a, y = j + q, m = key(x, y); if (done.has(m)) continue; const v = g + toll(b, CELL * (a && q ? Math.SQRT2 : 1), h, at(x, y)) * rim(x, y); if (v < (G.get(m) ?? Infinity)) { G.set(m, v); from1.set(m, c); Q.push(v + left(x, y), [x, y]); } }
    if (work >= WORK) { work = 0; yield; }
  }
  let c = end || near; const P = []; while (c) { P.unshift(c); c = from1.get(key(c[0], c[1])); }
  // straighten what the grid made crooked, wherever the straight line is no harder
  const line = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(d * 1.5)); let s = 0, h = at(Math.round(p[0]), Math.round(p[1])); for (let t = 1; t <= m; t++) { const z = at(...[0, 1].map(k => Math.round(p[k] + (q[k] - p[k]) * t / m))); s += toll(b, d / m * CELL, h, z) * rim(...[0, 1].map(k => Math.round(p[k] + (q[k] - p[k]) * t / m))); h = z; } return s; };
  const S = [P[0]]; for (let i = 0; i < P.length - 1;) { let k = i + 1; for (let t = i + 2; t < P.length; t++) { if (line(P[i], P[t]) > (G.get(key(...P[t])) - G.get(key(...P[i]))) * 1.015 + 0.5) break; k = t; } S.push(P[k]); i = k; yield; }
  let pts = S.map(q => [q[0] * CELL, q[1] * CELL]); if (whole) pts.length > 1 ? (pts[pts.length - 1] = [D, 0]) : pts.push([D, 0]);
  let R = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i], m = Math.max(1, Math.round(Math.hypot(z[0] - a[0], z[1] - a[1]) / STEP)); for (let t = 1; t <= m; t++) R.push([a[0] + (z[0] - a[0]) * t / m, a[1] + (z[1] - a[1]) * t / m]); }
  for (let t = 0; t < 5; t++) R = R.map((p, i) => (i && i < R.length - 1 ? [0, 1].map(k => (R[i - 1][k] + 2 * p[k] + R[i + 1][k]) / 4) : p)); yield; // round the corners
  const out = []; for (const [x, y] of R) { const d = dir(x, y), h = height(b, d); out.push({ p: mad(b.pos, d, b.R + (b.sea ? Math.max(h, 0) : h)), d, h }); if (++work >= WORK) { work = 0; yield; } }
  return { pts: out, whole, looked: n };
}

export class Guide {
  constructor() { this.ways = []; this.clear(); }
  clear() { this.job = null; this.to = null; this.wait = 0; for (const w of this.ways) w.out = true; }
  // o: {W, b, pos, goal: {id, p, col} or null, ship: position of the ship or null, on: may the trail be seen}
  step(dt, o) {
    const g = o.goal, out = []; this.wait = Math.max(0, this.wait - dt); let to = null;
    if (g && o.on) { const d = g.b === o.b ? arc(o.b, o.pos, g.p) : Infinity; to = d <= WALK ? { id: g.id, p: g.p, col: g.col, d } : o.ship ? { id: 'ship', p: o.ship, col: g.col, d: arc(o.b, o.pos, o.ship) } : null; if (to && to.d < 9) to = null; }
    if (!to) { if (this.to) this.clear(); } else {
      if (!this.to || this.to.id !== to.id || this.to.b !== o.b || dist(this.to.p, to.p) > 12) { this.clear(); this.to = { ...to, b: o.b }; }
      const w = this.ways.find(q => !q.out); if (w) this.along(w, o.pos);
      if (!this.job && this.wait <= 0 && (!w || w.off > 16 || !w.whole && w.len - w.s < 190)) { this.wait = 0.8; this.job = seek((b, d) => o.W.height(b, d), o.b, o.pos, to.p); }
      if (this.job) { const r = this.job.next(); if (r.done) { this.job = null; for (const q of this.ways) q.out = true; const n = { ...r.value, s: 0, off: 0, a: 0, col: to.col, out: false, len: (r.value.pts.length - 1) * STEP, b: o.b }; if (n.pts.length > 1) { this.along(n, o.pos); this.ways.push(n); } } }
    }
    for (const w of this.ways) { w.a = clamp(w.a + (w.out ? -dt : dt) / 0.6, 0, 1); if (w.b !== o.b) w.a = 0; } this.ways = this.ways.filter(w => !w.out || w.a > 0); return this.to;
  }
  // How far along the trail the traveller is, and how far beside it.
  along(w, pos) { let k = 0, m = Infinity; for (let i = 0; i < w.pts.length; i++) { const d = dist(w.pts[i].p, pos); if (d < m) { m = d; k = i; } } w.s = k * STEP; w.off = m; }
  // An avenue of small flames on both sides of the way, and a pulse that runs along it towards the goal. In single file they would hide behind the traveller and each other.
  draw(R, cam, t, night) {
    const GAP = 5, WIDE = 2.1;
    for (const w of this.ways) {
      const a0 = ss(0, 1, w.a), P = w.pts, n = P.length - 1, far = Math.min(w.len, w.s + 88), snow = w.b && (w.b.kind === 'glacial' || w.b.kind === 'barren') ? 1 - sat(night) : 0, c = w.col.map(v => v ** (1.6 + 1.6 * snow)), pale = c.map(x => 0.4 + 0.6 * x), v = (26 - 16 * sat(night)) * (1 + 1.2 * snow); // on white ground by day: deeper colour, more light
      for (let s = Math.ceil((w.s - 2) / GAP) * GAP; s < far; s += GAP) {
        const i = Math.min(n - 1, Math.floor(s / STEP)), q = P[i], u = q.d, f = flat(sub(P[Math.min(n, i + 2)].p, P[Math.max(0, i - 1)].p), u), r = cross(f, u), run = 0.5 + 0.5 * Math.cos((s - t * 13) * TAU / 42), k = a0 * ss(w.s - 2, w.s + 2, s) * (1 - ss(far - 24, far, s) * (far < w.len ? 1 : 0.3)) * (0.42 + 0.9 * run ** 4); if (k < 0.02) continue;
        for (const side of [-1, 1]) { const h = mad(mad(q.p, r, side * WIDE), u, 0.62 + 0.07 * Math.sin(t * 1.7 + s + side)), d = dist(h, cam.pos), z = Math.max(1, d / 24), fl = 0.88 + 0.12 * Math.sin(t * 9 + s * 2 + side * 3);
          R.beams.push({ a: h, b: mad(h, u, (0.5 + 0.25 * run) * z * fl), w: [0.2 * z, 0.08 * z], c: [...c, k * v * fl], m: 0 }, { a: h, b: mad(h, u, -0.24 * z), w: [0.2 * z, 0.13 * z], c: [...c, k * v * fl], m: 0 }); if (d < 30) R.beams.push({ a: mad(h, u, -0.02), b: mad(h, u, 0.2), w: [0.08, 0.05], c: [...pale, k * v * 1.1], m: 0 }); }
      }
    }
  }
}
