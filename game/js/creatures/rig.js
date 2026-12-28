// Skeletons in motion: poses, inverse kinematics, walking that plants its feet, and springy chains.
// Creature space: +x right, +y up, -z forward, metres, origin on the ground under the body.
import { clamp, sat, mix, ss, damp } from '../math.js';

const v = (x, y, z) => [x, y, z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// 3x3 matrices are 9-number arrays, column major.
const mm = (a, b) => { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
const mv = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
const tmv = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const rotVec = (x, y, z) => { const a = Math.sqrt(x * x + y * y + z * z); if (a < 1e-7) return ID; x /= a; y /= a; z /= a; const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c]; };
// Smallest rotation taking unit a to unit b.
export const swing = (a, b) => { const c = cross(a, b), d = dot(a, b); if (d < -0.9999) return rotVec(...mul(norm(cross(a, Math.abs(a[1]) < 0.9 ? v(0, 1, 0) : v(1, 0, 0))), Math.PI)); const k = 1 / (1 + d); return [1 - k * (c[1] * c[1] + c[2] * c[2]), k * c[0] * c[1] + c[2], k * c[0] * c[2] - c[1], k * c[0] * c[1] - c[2], 1 - k * (c[0] * c[0] + c[2] * c[2]), k * c[1] * c[2] + c[0], k * c[0] * c[2] + c[1], k * c[1] * c[2] - c[0], 1 - k * (c[0] * c[0] + c[1] * c[1])]; };
const basis = (x, y) => { const X = norm(x), Z = norm(cross(X, y)), Y = cross(Z, X); return [...X, ...Y, ...Z]; };
const T = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const vec = { v, sub, add, mul, mad, dot, len, cross, norm, lerp, mv, tmv, mm };

export class Pose {
  constructor(bones) { this.b = bones; this.n = bones.length; this.L = bones.map(() => ID); this.O = bones.map(() => [0, 0, 0]); this.R = bones.map(() => ID); this.P = bones.map(b => [...b.at]); this.S = new Float32Array(this.n).fill(1); this.name = {}; bones.forEach((b, i) => (this.name[b.name] = i)); }
  id(b) { return typeof b === 'string' ? this.name[b] : b; }
  reset() { for (let i = 0; i < this.n; i++) { this.L[i] = ID; this.O[i][0] = this.O[i][1] = this.O[i][2] = 0; this.S[i] = 1; } }
  // Rotate a bone by a rotation vector (radians about x, y, z), relative to its parent.
  turn(b, x, y = 0, z = 0) { b = this.id(b); this.L[b] = mm(rotVec(x, y, z), this.L[b]); }
  move(b, x, y, z) { b = this.id(b); this.O[b][0] += x; this.O[b][1] += y; this.O[b][2] += z; }
  scale(b, s) { this.S[this.id(b)] = s; }
  place(i) { const B = this.b[i], p = B.parent; if (p < 0) { this.R[i] = this.L[i]; this.P[i] = add(B.at, this.O[i]); } else { this.R[i] = mm(this.R[p], this.L[i]); this.P[i] = add(this.P[p], mv(this.R[p], mul(add(sub(B.at, this.b[p].at), this.O[i]), this.S[p]))); } }
  fk() { for (let i = 0; i < this.n; i++) this.place(i); }
  // Re-solve everything that hangs off bone b.
  below(b) { const hit = new Uint8Array(this.n); hit[b] = 1; for (let i = b + 1; i < this.n; i++) if (this.b[i].parent >= 0 && hit[this.b[i].parent]) { hit[i] = 1; this.place(i); } }
  // Where a point given in rest coordinates ends up when it rides on bone b.
  point(b, at) { b = this.id(b); return add(this.P[b], mv(this.R[b], mul(sub(at, this.b[b].at), this.S[b]))); }
  // Two-bone reach: puts the end point (rest position `end`) at `target`, bending towards `pole`.
  reach(u, l, end, target, pole) {
    u = this.id(u); l = this.id(l); const A = this.P[u], ru = this.b[u].at, rl = this.b[l].at, a = len(sub(rl, ru)), b = len(sub(end, rl)); let d = sub(target, A), D = len(d); const m = (a + b) * 0.9985, mn = Math.abs(a - b) * 1.02; D = clamp(D, mn, m); d = norm(d); const pl = norm(mad(pole, d, -dot(pole, d))), ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca), knee = mad(mad(A, d, a * ca), pl, a * sa), tip = mad(A, d, D);
    const r1 = norm(sub(rl, ru)), r2 = norm(sub(end, rl)), rd = norm(sub(end, ru)); let rp = mad(pole, rd, -dot(pole, rd)); rp = len(rp) < 0.05 ? cross(rd, [1, 0, 0]) : norm(rp); const n1 = norm(sub(knee, A)), n2 = norm(sub(tip, knee));
    const rn = cross(rd, rp), nn = cross(d, pl); this.R[u] = mm(basis(n1, cross(nn, n1)), T(basis(r1, cross(rn, r1)))); this.P[l] = knee; this.R[l] = mm(basis(n2, cross(nn, n2)), T(basis(r2, cross(rn, r2)))); this.below(l); for (let i = u + 1; i < this.n; i++) if (this.b[i].parent === u && i !== l) { this.place(i); this.below(i); } this.P[l] = knee; return tip;
  }
  // Give bone b an exact orientation (3x3), keeping it attached.
  orient(b, R) { b = this.id(b); this.R[b] = R; this.below(b); }
  aim(b, restDir, dir) { b = this.id(b); const p = this.b[b].parent, base = p >= 0 ? this.R[p] : ID; this.R[b] = mm(swing(norm(mv(base, restDir)), norm(dir)), base); this.below(b); }
  // Bend a run of bones so the last one faces a yaw/pitch, shared out evenly (heads, necks).
  gaze(list, yaw, pitch, roll = 0) { const k = 1 / list.length; for (const b of list) this.turn(b, pitch * k, yaw * k, roll * k); }
}

// A row of bones that lags, sways and settles. Lives in world space, so it reacts to real movement.
export class Chain {
  constructor(bones, tip, o = {}) { this.ids = bones; this.tip = tip; this.o = { stiff: 0.12, drag: 0.06, grav: 3, wind: 0.4, ...o }; this.x = null; this.v = null; }
  update(p, c) {
    const id = this.ids.map(b => p.id(b)), O = this.o, n = id.length, dt = Math.min(c.dt, 1 / 30), rest = id.map(b => p.b[b].at).concat([this.tip]);
    const goal = id.map(b => c.world(p.P[b])); goal.push(c.world(p.point(id[n - 1], this.tip)));
    if (!this.x || len(sub(this.x[0], goal[0])) > 40) { this.x = goal.map(g => [...g]); this.v = goal.map(() => [0, 0, 0]); }
    const X = this.x, V = this.v; X[0] = goal[0]; const sc = c.scale;
    for (let i = 1; i <= n; i++) {
      const k = (O.stiff * (1 - 0.55 * i / n)) * 900, acc = mad(mul(sub(goal[i], X[i]), k), c.up, -O.grav); const g = O.wind * (0.6 + 0.4 * Math.sin(c.t * 1.7 + i * 0.8 + c.seed * 9)); acc[0] += c.wind[0] * g; acc[1] += c.wind[1] * g; acc[2] += c.wind[2] * g;
      V[i] = mul(mad(V[i], acc, dt), Math.exp(-(2 + O.drag * 60) * dt)); let q = mad(X[i], V[i], dt); const L = len(sub(rest[i], rest[i - 1])) * sc, d = norm(sub(q, X[i - 1])); const nx = mad(X[i - 1], d, L); V[i] = mad(V[i], sub(nx, q), 0.6 / Math.max(dt, 0.004)); X[i] = nx; const sp = len(V[i]); if (sp > 60) V[i] = mul(V[i], 60 / sp);
    }
    for (let i = 0; i < n; i++) p.aim(id[i], norm(sub(rest[i + 1], rest[i])), c.dirIn(sub(X[i + 1], X[i])));
  }
}

// Legs that plant, push and swing. legs: [{upper, lower, foot?, tip:[rest contact point], pole, phase, lift}]
export class Gait {
  constructor(legs, o = {}) { this.legs = legs.map(l => ({ ...l, w: null, from: null, to: null, sw: 0, pitch: 0 })); this.o = { stride: 1.5, duty: 0.64, lift: 0.22, runDuty: 0.42, runSpeed: 6, bounce: 0.03, ...o }; this.y = 0; this.pit = 0; this.rol = 0; this.slip = 0; this.span = Math.max(...legs.map(l => Math.abs(l.tip[2]))) - Math.min(...legs.map(l => l.tip[2])); }
  // Call before posing the spine: advances the stride and works out how the body should ride.
  step(c) {
    const O = this.o, sp = c.speed / c.scale, run = ss(O.runSpeed * 0.45, O.runSpeed, sp), duty = mix(O.duty, O.runDuty, run), stride = O.stride * mix(0.75, 1.9, sat(sp / O.runSpeed)), mov = sp > 0.06; const wantG = run > 0.5 ? 1 : 0; if (this.gallop === undefined) this.gallop = wantG; this.gallop += Math.max(-c.dt * 1.6, Math.min(c.dt * 1.6, wantG - this.gallop)); if (mov) c.phase = (c.phase + c.dt * sp / stride) % 1e6; this.run = run; this.duty = duty; let any = this.legs.some(l => l.sw > 0 && l.sw < 1);
    for (const l of this.legs) {
      const ph = (c.phase + mix(l.phase, l.runPhase ?? l.phase, this.gallop)) % 1, home = l.tip, dur = (1 - duty) * stride / Math.max(sp, 0.35), lead = mov ? sp * duty * stride / Math.max(sp, 0.35) * 0.5 : 0; const goal = () => { const a = c.turn * dur * 0.6, q = [home[0], 0, home[2] - lead]; return c.ground(c.world([q[0] * Math.cos(a) + q[2] * Math.sin(a), 0, -q[0] * Math.sin(a) + q[2] * Math.cos(a)], mov ? dur * (1 - l.sw) : 0)); };
      if (!l.w || len(sub(l.w, c.world([home[0], 0, home[2]]))) > O.stride * 3 * c.scale) { l.w = c.ground(c.world([home[0], 0, home[2]])); l.sw = 0; }
      if (mov) { if (ph > duty) { const s = (ph - duty) / (1 - duty); if (l.sw === 0 || s < l.sw - 0.5) l.from = l.w; l.sw = Math.max(s, 0.001); l.to = goal(); } else if (l.sw > 0) { l.w = l.to || l.w; l.sw = 0; } }
      else { const err = len(sub(l.w, c.world([home[0], 0, home[2]]))) / c.scale; if (l.sw > 0) { l.sw += c.dt * 2.6; l.to = goal(); if (l.sw >= 1) { l.w = l.to; l.sw = 0; } } else if (!any && err > O.stride * 0.16) { l.from = l.w; l.to = goal(); l.sw = 0.001; any = true; } }
      if (l.sw > 0) { const s = l.sw, e = s * s * (3 - 2 * s), h = (l.lift || O.lift) * (1 + run * 0.8) * c.scale; l.now = mad(lerp(l.from, l.to, e), c.up, Math.sin(Math.PI * Math.pow(s, 0.8)) * h); l.pitch = Math.sin(Math.PI * s) * (s < 0.5 ? 1 : 0.35) * 0.9; } else { l.now = l.w; l.pitch = mov ? ss(duty * 0.72, duty, ph) * 0.5 : 0; }
    }
    const L = this.legs.map(l => ({ p: c.local(l.sw > 0 ? l.to : l.w), l })), avg = f => { const q = L.filter(f); return q.length ? q.reduce((s, x) => s + x.p[1], 0) / q.length : 0; }, k = damp(7, c.dt), zs = this.span || 1;
    this.y = mix(this.y, avg(() => 1), k); this.pit = mix(this.pit, Math.atan2(avg(x => x.l.tip[2] < 0) - avg(x => x.l.tip[2] >= 0), zs), k); const xs = 2 * Math.abs(this.legs[0].tip[0]) || 1; this.rol = mix(this.rol, Math.atan2(avg(x => x.l.tip[0] > 0) - avg(x => x.l.tip[0] < 0), xs), k);
    const w = c.phase * Math.PI * 2; this.bob = mov ? Math.sin(w * 2 + 0.6) * O.bounce * (1 + run * 2.4) : 0; this.sway = mov ? Math.sin(w) : 0; this.rock = mov ? Math.sin(w + 0.9) * run : 0;
  }
  ankle(l, p, c) { const t = c.local(l.now); if (l.foot === undefined) return [t, null, l.tip]; const at = p.b[p.id(l.foot)].at, R = rotVec(-l.pitch * (l.heel ?? 1), 0, 0); return [add(t, mv(R, sub(at, l.tip))), R, at]; }
  // How far the body must sink so that every planted foot stays within reach of its leg.
  settle(p, c) {
    let need = 0; for (const l of this.legs) { if (l.sw > 0) continue; const [t, , end] = this.ankle(l, p, c), A = p.P[p.id(l.upper)], ru = p.b[p.id(l.upper)].at, rl = p.b[p.id(l.lower)].at, m = (len(sub(rl, ru)) + len(sub(end, rl))) * 0.992, h2 = (A[0] - t[0]) ** 2 + (A[2] - t[2]) ** 2, dy = A[1] - t[1]; if (dy > 0 && h2 < m * m) need = Math.max(need, dy - Math.sqrt(m * m - h2)); }
    this.drop = mix(this.drop || 0, need, damp(need > (this.drop || 0) ? 30 : 5, c.dt)); return Math.max(this.drop, need);
  }
  // Call after p.fk(): solves every leg onto its planted foot.
  solve(p, c) {
    for (const l of this.legs) {
      const [t, R] = this.ankle(l, p, c), pole = l.pole || [0, 0, 1];
      if (l.foot !== undefined) { const f = p.id(l.foot), got = p.reach(l.upper, l.lower, p.b[f].at, t, pole); p.P[f] = got; p.orient(f, R); if (l.toe !== undefined) p.orient(p.id(l.toe), ID); } else p.reach(l.upper, l.lower, l.tip, t, pole);
    }
  }
}
