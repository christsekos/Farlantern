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
  // soft: the share of the length over which the limb slows down before it is straight. A knee moves ever faster just there, so without it a leg that straightens snaps.
  // hinge: the way the joint faces at rest, for a pole that turns with the limb. Without it the skin keeps facing as it was.
  reach(u, l, end, target, pole, hinge = pole, soft = 0) {
    u = this.id(u); l = this.id(l); const A = this.P[u], ru = this.b[u].at, rl = this.b[l].at, a = len(sub(rl, ru)) * this.S[u], b = len(sub(end, rl)) * this.S[l]; let d = sub(target, A), D = len(d); const m = (a + b) * 0.9985, mn = Math.abs(a - b) * 1.02; { const z = m * soft, k = m - z; if (z > 0 && D > k) D = m - z * Math.exp((k - D) / z); } D = clamp(D, mn, m); d = norm(d); const pl = norm(mad(pole, d, -dot(pole, d))), ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca), knee = mad(mad(A, d, a * ca), pl, a * sa), tip = mad(A, d, D);
    const r1 = norm(sub(rl, ru)), r2 = norm(sub(end, rl)), rd = norm(sub(end, ru)); let rp = mad(hinge, rd, -dot(hinge, rd)); rp = len(rp) < 0.05 ? cross(rd, [1, 0, 0]) : norm(rp); const n1 = norm(sub(knee, A)), n2 = norm(sub(tip, knee));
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
      V[i] = mul(mad(V[i], acc, dt), Math.exp(-(2 + O.drag * 60) * dt)); let q = mad(X[i], V[i], dt); const L = len(sub(rest[i], rest[i - 1])) * sc * p.S[id[i - 1]], d = norm(sub(q, X[i - 1])); const nx = mad(X[i - 1], d, L); V[i] = mad(V[i], sub(nx, q), 0.6 / Math.max(dt, 0.004)); X[i] = nx; const sp = len(V[i]); if (sp > 60) V[i] = mul(V[i], 60 / sp);
    }
    // A link that hangs against its rest direction could twist either way round, so its twist follows the last frame and eases back.
    this.R ||= []; for (let i = 0; i < n; i++) {
      const b = id[i], r = norm(sub(rest[i + 1], rest[i])), q = p.b[b].parent, base = q >= 0 ? p.R[q] : ID, a = norm(mv(base, r)), d = norm(c.dirIn(sub(X[i + 1], X[i]))); let R = mm(swing(a, d), base); const was = this.R[i];
      if (was) { const T0 = mm(swing(norm(mv(was, r)), d), was), k = Math.abs(r[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0], u = mv(R, k), w = mv(T0, k), th = Math.atan2(dot(cross(u, w), d), dot(u, w) - dot(u, d) * dot(w, d)), left = th * Math.exp(-dt * 40 * sat(dot(a, d) + 0.7)), step = clamp(th - left, -9 * dt, 9 * dt); if (Math.abs(th) > 1e-4) R = mm(rotVec(...mul(d, th - step)), R); }
      this.R[i] = R; p.orient(b, R);
    }
  }
}

// Legs that plant, push and swing. legs: [{upper, lower, foot?, tip:[rest contact point], pole, phase, lift}]
// l.w: the spot a planted foot stands on (world). l.sw: 0 planted, 0..1 through a swing. l.now: where the foot is this frame. l.from, l.to: ends of the swing. A species may change any of them in pose().
// Each swing starts from where the foot stands and runs on its own clock, steered to land when the stride says so, so setting off, stopping or changing pace never moves a foot at once.
// o.contact: how far (m) the body may travel over a planted foot; by default what the shortest leg can reach without pulling the body down.
// o.shift: how fast a walk turns into a gallop (shares per second). Long legs want it lower. o.far: a foot left further than this (m) behind or beside its place steps early.
const least = (h, cap = 9, q = 0.6) => { const k = cap * q; return h < k ? h : k + (cap - k) * (1 - Math.exp((k - h) / (cap - k))); }; // h, but it levels off below cap
const SOFT = 0.04, MARGIN = 0.975; // how gently a leg straightens, and how much of its length the body lets it use
export class Gait {
  constructor(legs, o = {}, bones) { this.legs = legs.map(l => ({ ...l, w: null, from: null, to: null, sw: 0, pitch: 0 })); this.o = { stride: 1.5, duty: 0.64, lift: 0.22, runDuty: 0.42, runSpeed: 6, bounce: 0.03, shift: 1.6, ...o }; this.o.contact ??= bones ? Math.min(...legs.map(l => { const at = b => bones[typeof b === 'string' ? bones.findIndex(x => x.name === b) : b].at, A = at(l.upper), K = at(l.lower), E = l.foot === undefined ? l.tip : at(l.foot), m = (len(sub(K, A)) + len(sub(E, K))) * 0.985, H = (A[1] - E[1]) * 0.92; return 2 * Math.sqrt(Math.max(0, m * m - H * H)) - 0.8 * Math.abs(A[2] - E[2]) + 0.3 * len(sub(E, l.tip)); })) : 99; this.y = 0; this.pit = 0; this.rol = 0; this.slip = 0; this.go = 0; this.drop = this.dropV = this.d0 = this.v0 = 0; this.size = this.o.stride; this.span = Math.max(...legs.map(l => Math.abs(l.tip[2]))) - Math.min(...legs.map(l => l.tip[2])); }
  // Call before posing the spine: advances the stride and works out how the body should ride.
  step(c) {
    const O = this.o, dt = c.dt, sp = c.speed / c.scale, run = ss(O.runSpeed * 0.45, O.runSpeed, sp), stride = O.stride * mix(0.75, 1.9, sat(sp / O.runSpeed)), duty = least(mix(O.duty, O.runDuty, run) * stride, O.contact, 0.8) / stride, mov = sp > 0.06; const wantG = run > 0.5 ? 1 : 0; if (this.gallop === undefined) this.gallop = wantG; this.gallop += clamp(wantG - this.gallop, -dt * O.shift, dt * O.shift); if (mov) c.phase = (c.phase + dt * sp / stride) % 1e6; this.run = run; this.duty = duty; this.d0 = this.drop; this.v0 = this.dropV; this.acc = mix(this.acc || 0, clamp((sp - (this.sp0 ?? sp)) / Math.max(dt, 1e-3), -40, 40), damp(12, dt)); this.sp0 = sp; this.go += (sat(sp / 0.5) - this.go) * damp(7, dt);
    const lags = l => { const q = c.local(l.w); return Math.hypot(q[0] - l.tip[0], Math.max(0, q[2] - l.tip[2])); }, N = this.legs.length, home = l => c.world([l.tip[0], 0, l.tip[2]]), half = duty * stride * 0.5 * Math.min(1, sp / 0.35), beat = sp / stride / (1 - duty), calm = clamp(2.6 / Math.sqrt(Math.max(0.6, this.size)), 0.9, 3); let up = 0, worst = 0, pick = null;
    for (const l of this.legs) { if (!l.w || len(sub(l.w, home(l))) > Math.max(O.stride, this.size) * 3 * c.scale) { l.w = c.ground(home(l)); l.sw = 0; } if (l.sw > 0) up++; else if (!mov) { const e = len(sub(l.w, home(l))) / c.scale; if (e > O.stride * 0.16 && e > worst) { worst = e; pick = l; } } }
    if (up >= Math.max(1, Math.floor(N / 3))) pick = null;
    for (const l of this.legs) {
      const ph = (c.phase + mix(l.phase, l.runPhase ?? l.phase, this.gallop)) % 1, s = (ph - duty) / (1 - duty);
      l.left = mov ? Math.max(0, duty - ph) * stride : 0;
      if (!(l.sw > 0)) { // planted: lift when the stride says so, when standing badly, or when left behind out of reach
        l.fly = false; if (ph < duty) l.done = false; const due = s >= 0 && s < 0.6 && !l.done, gap = O.far > 0 && mov ? lags(l) / O.far : 0, late = l.out > 1 || gap > 1.25 || (up < N / 2 && (l.out > 0 || gap > 1));
        if (mov ? due || late : l === pick) { l.sw = due ? clamp(Math.min(s, dt * beat), 0.001, 0.4) : 0.001; l.from = l.w; l.odd = mov && !due && ph < duty * 0.4; l.done = true; up++; }
      }
      if (l.sw > 0) {
        const fresh = !l.fly; if (fresh) { l.fly = true; l.tgt = null; l.vs = mov ? Math.max(beat, calm * 0.5) : calm; l.pv0 = Math.min(l.pv || 0, 0.5); }
        const on = mov && !l.odd && ph > duty * 0.4, want = !mov ? calm : Math.max(calm * 0.5, on ? clamp((1 - l.sw) / Math.max((1 - ph) * stride / sp, 1e-3), beat * 0.4, beat * 3) : beat * 1.35); l.vs += (want - l.vs) * (on && Math.abs(want / l.vs - 1) < 0.06 ? 1 : damp(28, dt)); const sw = l.sw + (fresh ? 0 : dt * l.vs), end = sw >= 1, left = end ? 0 : (1 - sw) / l.vs;
        if (!end || !mov || !l.to) {
          const land = ph + left * sp / stride, lead = l.odd ? half * clamp(1 - 2 * (land % 1) / duty, -1, 1) : half, a = clamp(c.turn * (left + 0.25 * duty * stride / Math.max(sp, 0.35)), -0.7, 0.7), z = l.tip[2] - (mov ? lead + Math.max(this.acc, -sp / (left + 0.3)) * left * (0.5 * left + 0.25 * duty * stride / Math.max(sp, 0.35)) : 0), q = c.world([l.tip[0] * Math.cos(a) + z * Math.sin(a), 0, -l.tip[0] * Math.sin(a) + z * Math.cos(a)], mov ? left : 0);
          l.tgt = l.tgt ? lerp(l.tgt, q, damp(20, dt)) : q; l.to = c.ground(l.tgt);
        }
        if (end) { l.w = l.to; l.sw = 0; l.fly = false; if (l.odd) l.done = false; } else l.sw = sw;
      }
      let want;
      if (l.sw > 0) { const s = l.sw, e = s * s * (3 - 2 * s), h = least((l.lift || O.lift) * (1 + run * 0.8), l.room) * c.scale; l.now = mad(lerp(l.from, l.to, e), c.up, Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 1.4) * h); want = (l.pv0 || 0) * (1 - ss(0, 0.5, s)) + Math.sin(Math.PI * s) * mix(0.9, 0.32, ss(0.25, 0.75, s)); } else { l.now = l.w; want = l.done ? 0 : ss(duty * 0.72, duty, ph) * 0.5 * this.go; }
      const lim = dt * (9 + 5 * beat); l.pv = (l.pv || 0) + clamp(want - (l.pv || 0), -lim, lim); l.pitch = l.pv;
    }
    const L = this.legs.map(l => { const s = l.sw; return { p: c.local(s > 0 ? lerp(l.from, l.to, s * s * (3 - 2 * s)) : l.w), l }; }), avg = f => { const q = L.filter(f); return q.length ? q.reduce((s, x) => s + x.p[1], 0) / q.length : 0; }, k = damp(7, dt), zs = this.span || 1;
    this.y = mix(this.y, avg(() => 1), k); this.pit = mix(this.pit, Math.atan2(avg(x => x.l.tip[2] < 0) - avg(x => x.l.tip[2] >= 0), zs), k); const xs = 2 * Math.abs(this.legs[0].tip[0]) || 1; this.rol = mix(this.rol, Math.atan2(avg(x => x.l.tip[0] > 0) - avg(x => x.l.tip[0] < 0), xs), k);
    const w = c.phase * Math.PI * 2; this.bob = this.go * Math.sin(w * 2 + 0.6) * O.bounce * (1 + run * 2.4); this.sway = this.go * Math.sin(w); this.rock = this.go * Math.sin(w + 0.9) * run;
  }
  ankle(l, p, c, now = l.now) { const t = c.local(now); if (l.foot === undefined) return [t, null, l.tip]; const at = p.b[p.id(l.foot)].at, R = rotVec(-l.pitch * (l.heel ?? 1), 0, 0); return [add(t, mv(R, sub(at, l.tip))), R, at]; }
  // How far the body must sink so that its planted feet stay within reach. It gives way like a spring and never at once: a foot about to land already counts a little, and one that is left out of reach (l.out) is lifted by step().
  settle(p, c) {
    if (this.paid) { this.paid = false; return 0; } // a species that called this in pose() has lowered the body itself
    let need = 0; const ahead = c.speed / c.scale * 0.12; for (const l of this.legs) {
      const A = p.P[p.id(l.upper)], ru = p.b[p.id(l.upper)].at, rl = p.b[p.id(l.lower)].at, end = l.foot === undefined ? l.tip : p.b[p.id(l.foot)].at, m = (len(sub(rl, ru)) + len(sub(end, rl))) * MARGIN; l.room = Math.max(0.05 * m, A[1] - this.y - len(sub(end, l.tip)) - 0.36 * m); // how high the foot can swing before the leg is folded shut
      const w = l.sw > 0 ? ss(0.55, 1, l.sw) : 1; l.out = 0; if (!w || !l.now) continue; const [t] = this.ankle(l, p, c, l.sw > 0 ? l.to : l.now), dy = A[1] - t[1]; if (dy <= 0) continue;
      const lack = z => Math.min(dy - Math.sqrt(Math.max(0, m * m - (A[0] - t[0]) ** 2 - (A[2] - z) ** 2)), 0.35 * m), n = lack(t[2]); need = Math.max(need, n * w, l.sw > 0 ? 0 : lack(t[2] + Math.min(ahead, l.left || 0))); // looks a moment ahead, but not past the end of the step
      if (l.sw === 0 && n > 0) l.out = (A[0] - t[0]) ** 2 + (A[2] - t[2]) ** 2 > m * m * 0.9 ? 2 : n > 0.16 * m ? 1 : 0;
    }
    const w = need > this.d0 ? 18 : 6, d = this.d0 - need, q = (this.v0 + w * d) * c.dt, e = Math.exp(-w * c.dt); this.drop = Math.max(0, need + (d + q) * e); this.dropV = (this.v0 - w * q) * e; return this.drop;
  }
  // Call after p.fk(): solves every leg onto its planted foot.
  solve(p, c) {
    for (const l of this.legs) {
      const [t, R] = this.ankle(l, p, c), pole = l.pole || [0, 0, 1];
      if (l.foot !== undefined) { const f = p.id(l.foot), got = p.reach(l.upper, l.lower, p.b[f].at, t, pole, l.hinge, SOFT); p.P[f] = got; p.orient(f, R); if (l.toe !== undefined) p.orient(p.id(l.toe), ID); } else p.reach(l.upper, l.lower, l.tip, t, pole, l.hinge, SOFT);
    }
  }
}
