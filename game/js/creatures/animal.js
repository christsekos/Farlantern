// One living creature: where it stands, what it feels, and how its body follows.
import { Pose, Chain, Gait } from './rig.js';
import { rng, damp, clamp, sat, mix, norm, sub, mul, mad, dot, cross, len } from '../math.js';

// Moods are 0..1 and ease towards what the behaviour asks for. Species read them in pose().
export const MOODS = ['rest', 'feed', 'alert', 'call', 'show', 'fear', 'glide', 'swim', 'ridden'];
export const STILL = { ground: p => [p[0], 0, p[2]], wind: [0, 0, 0] };

// Critically damped: eases x towards goal without a sudden start and without passing it. S holds the speeds.
const glide = (S, i, x, goal, w, dt) => { const d = x - goal, q = ((S[i] || 0) + w * d) * dt, e = Math.exp(-w * dt); S[i] = ((S[i] || 0) - w * q) * e; return goal + (d + q) * e; };

export class Animal {
  constructor(sp, seed, o = {}) {
    const r = rng(seed), K = sp.kit, S = sp.def.size || [0.9, 1.1]; this.sp = sp; this.key = seed; this.seed = r(); this.young = !!o.young; this.scale = o.scale ?? r.range(S[0], S[1]) * (this.young ? sp.def.young || 0.5 : 1);
    this.pose = new Pose(K.bones); this.gait = K.legs.length ? new Gait(K.legs, sp.def.gait, K.bones) : null; this.chains = K.chains.map(q => new Chain(q.bones, q.tip, q.o)); this.pos = [0, 0, 0]; this.f = [0, 0, -1]; this.up = [0, 1, 0]; this.speed = 0; this.turn = 0; this.climb = 0; this.bank = 0;
    this.m = {}; this.want = {}; for (const q of MOODS) this.m[q] = this.want[q] = 0; this.lookAt = null; this.look = [0, 0]; this.blink = 0; this.nextBlink = r.range(0.5, 4); this.hue = r.range(-0.05, 0.05); this.fade = 1; this.glow = 1; this.fur = 1; this.r = r; this.mem = {}; this.mv = {}; this.lv = [0, 0];
    const A = this; this.env = STILL;
    this.c = {
      dt: 0.016, t: r() * 50, seed: this.seed, scale: this.scale, speed: 0, turn: 0, climb: 0, bank: 0, phase: r(), up: this.up, wind: [0, 0, 0], m: this.m, look: this.look, mem: this.mem, young: this.young,
      world(p, ahead = 0) { const s = A.scale, r = A.rt, u = A.up, f = A.f, z = -p[2] * s + A.speed * ahead; return [A.pos[0] + r[0] * p[0] * s + u[0] * p[1] * s + f[0] * z, A.pos[1] + r[1] * p[0] * s + u[1] * p[1] * s + f[1] * z, A.pos[2] + r[2] * p[0] * s + u[2] * p[1] * s + f[2] * z]; },
      local(q) { const d = [q[0] - A.pos[0], q[1] - A.pos[1], q[2] - A.pos[2]], s = 1 / A.scale; return [dot(d, A.rt) * s, dot(d, A.up) * s, -dot(d, A.f) * s]; },
      dirIn(d) { return [dot(d, A.rt), dot(d, A.up), -dot(d, A.f)]; },
      ground(p) { return A.env.ground(p); },
      // A running clock whose rate may change with mood: S(c.clock('tail', 1 + m.show)). S(t * (1 + m.show)) would race whenever the mood changes. Call it once a frame for each name.
      clock(k, rate) { const q = (this.clocks ||= {}); return (q[k] = (q[k] ?? this.t * rate) + this.dt * rate); }
    }; this.rt = cross(this.f, this.up);
  }
  // Stand at pos, heading f (made level with up).
  place(pos, f, up) { this.pos = pos; this.up = this.c.up = up; this.f = norm(mad(f, up, -dot(f, up))); this.rt = cross(this.f, up); }
  step(dt, env = this.env, cheap = false) {
    const c = this.c, P = this.pose, D = this.sp.def; this.env = env; c.dt = Math.min(dt, 0.05); c.t += dt; c.climb = this.climb; c.bank = this.bank; c.scale = this.scale; c.wind = env.wind || [0, 0, 0];
    // a sudden stop or turn is spread over a few frames
    const acc = Math.max(6 * (D.walk || 1), 1.8 * (D.run || 1), 4 * c.speed) * dt; c.speed = c.on ? c.speed + clamp(this.speed - c.speed, -acc, acc) : this.speed; if (this.speed === 0 && c.speed < 0.04) c.speed = 0; c.turn = c.on ? mix(c.turn, this.turn, damp(9, dt)) : this.turn; c.on = 1;
    for (const q of MOODS) this.m[q] = clamp(glide(this.mv, q, this.m[q], this.want[q], q === 'fear' || q === 'alert' ? 9 : 3.3, dt), 0, 1);
    // gaze
    let y = 0, x = 0; if (this.lookAt && this.m.rest < 0.6) { const h = P.id(D.head || 'head'), d = sub(c.local(this.lookAt), h === undefined ? [0, 1, 0] : P.P[h]); y = Math.atan2(-d[0], -d[2]); x = Math.atan2(d[1], Math.hypot(d[0], d[2])); if (Math.abs(y) > 2.3) y = x = 0; } const L = D.lookLimit || [1.15, 0.7], V = this.lv; this.look[0] = glide(V, 0, this.look[0], clamp(y, -L[0], L[0]), 6, dt); this.look[1] = glide(V, 1, this.look[1], clamp(x, -L[1], L[1]), 6, dt);
    // eyelids
    this.nextBlink -= dt; if (this.nextBlink < 0) this.nextBlink = this.r.range(1.8, 6.5); const b = this.nextBlink < 0.2 ? Math.sin(this.nextBlink / 0.2 * Math.PI) : 0; this.blink = c.blink = Math.max(b, this.m.rest * 0.97, this.shut || 0); c.wink = b; c.fur = this.fur;
    P.reset(); if (this.gait) { const G = this.gait; G.step(c); P.move(0, 0, G.y + G.bob, 0); P.turn(0, G.pit, 0, G.rol); c.gait = G; } D.pose(P, c); P.fk(); if (this.gait) { const q = this.gait.settle(P, c); if (q > 1e-4) { P.move(0, 0, -q, 0); P.fk(); } this.gait.solve(P, c); } if (!cheap) for (const h of this.chains) h.update(P, c);
  }
  // Bone matrices, relative to the camera, as rows of a 3x4. 12 numbers per bone.
  write(out, o, cam) {
    const P = this.pose, s = this.scale, f = this.f; let r = this.rt, u = this.up, X = this.pos[0] - cam[0], Y = this.pos[1] - cam[1], Z = this.pos[2] - cam[2];
    if (this.flop || this.lift || this.tip) { // tipped over on its side, or in the air for a moment: the body as a whole, stiff legs and all (see quirks.js)
      const w = (this.flop || 0) * 1.46 * (this.flopSide || 1) + (this.tip || 0), c = Math.cos(w), n = Math.sin(w), up = (this.lift || 0) + Math.abs(n) * (this.flop ? this.wide() : 0) * s, R = r; X += u[0] * up; Y += u[1] * up; Z += u[2] * up; r = [R[0] * c + u[0] * n, R[1] * c + u[1] * n, R[2] * c + u[2] * n]; u = [u[0] * c - R[0] * n, u[1] * c - R[1] * n, u[2] * c - R[2] * n];
    } const F = [r[0] * s, u[0] * s, -f[0] * s, r[1] * s, u[1] * s, -f[1] * s, r[2] * s, u[2] * s, -f[2] * s], T = [X, Y, Z];
    for (let i = 0; i < P.n; i++) {
      const R = P.R[i], q = P.P[i], a = P.b[i].at, S = P.S[i], tx = q[0] - S * (R[0] * a[0] + R[3] * a[1] + R[6] * a[2]), ty = q[1] - S * (R[1] * a[0] + R[4] * a[1] + R[7] * a[2]), tz = q[2] - S * (R[2] * a[0] + R[5] * a[1] + R[8] * a[2]);
      for (let k = 0; k < 3; k++) { const A = F[k * 3], B = F[k * 3 + 1], C = F[k * 3 + 2]; out[o++] = S * (A * R[0] + B * R[1] + C * R[2]); out[o++] = S * (A * R[3] + B * R[4] + C * R[5]); out[o++] = S * (A * R[6] + B * R[7] + C * R[8]); out[o++] = A * tx + B * ty + C * tz + T[k]; }
    }
  }
  // Half the width of the body, so that it lies on the ground and not in it.
  wide() { const L = this.sp.kit.legs; return (this.sp.halfW ??= Math.max((this.sp.def.height || 2) * 0.12, ...L.map(q => Math.abs(q.tip[0]) * 1.15))); }
  // World position of a point that rides on a bone (rest coordinates).
  point(bone, at) { return this.c.world(this.pose.point(bone, at)); }
}
