// The traveller on foot: walking, jumping, the jetpack, swimming, riding, the body's animation and the camera.
// Movement runs in fixed-size slices, so it feels the same at any frame rate. Positions are absolute doubles;
// everything that is smoothed is stored relative to the traveller, so nothing trembles at planet scale.
import * as Base from './meshes.js';
import { Pose } from './creatures/rig.js';
import { norm, sub, add, mul, mad, dot, cross, len, frame, rotAxis, anyPerp, clamp, sat, mix, mix3, ss, damp, TAU } from './math.js';

const Props = await import('./props.js').catch(() => ({}));
export const SLICE = 1 / 120, MAXDT = 0.1;

// ---------- shared with the ship ----------
const num = x => (typeof x === 'number' && isFinite(x) ? x : x === true ? 1 : 0);
export const finite = v => Array.isArray(v) && v.length > 2 && isFinite(v[0]) && isFinite(v[1]) && isFinite(v[2]);
// Any input, even a missing or broken one, becomes a safe one.
export function clean(i) {
  const o = i || {}, m = o.move || [0, 0], l = o.look || [0, 0];
  return { move: [clamp(num(m[0]), -1, 1), clamp(num(m[1]), -1, 1)], look: [clamp(num(l[0]), -3, 3), clamp(num(l[1]), -3, 3)], up: sat(num(o.up)), down: sat(num(o.down)), roll: clamp(num(o.roll), -1, 1), run: !!o.run, jump: !!o.jump, boost: !!o.boost, pulse: !!o.pulse, brake: !!o.brake };
}
export const frameTime = dt => clamp(num(dt), 0, MAXDT);
// The part of a level with unit n. Falls back to `alt`, then to any level direction, when a has no such part.
export function level(a, n, alt) { for (const v of [a, alt]) if (finite(v)) { const q = mad(v, n, -dot(v, n)), l = len(q); if (l > 1e-6) return mul(q, 1 / l); } return anyPerp(n); }
// Height of whatever holds you up. Water does not: there it is the sea bed.
export const footing = (w, b, d) => (b.gas ? 0 : b.sea === 1 ? w.height(b, d) : w.surface(b, d));
// Height nothing may sink below: ground, water, ice or lava.
export const lid = (w, b, d) => (b.gas ? 0 : w.surface(b, d));
export const lidNormal = (w, b, d, e) => (b.gas || (b.sea && w.height(b, d) <= 0) ? d : w.normal(b, d, e));
export const altitude = (b, p) => len(sub(p, b.pos)) - b.R;
// Level direction away from whatever stands higher than `top` within r metres of direction d; null when it is open or closed all round.
export function wallNormal(w, b, d, top, r) { const e = anyPerp(d), q = cross(d, e); let x = 0, y = 0; for (let k = 0; k < 12; k++) { const c = Math.cos(k / 12 * TAU), s = Math.sin(k / 12 * TAU); if (lid(w, b, norm(mad(mad(d, e, c * r / b.R), q, s * r / b.R))) > top) { x -= c; y -= s; } } return Math.hypot(x, y) > 1e-3 ? norm(add(mul(e, x), mul(q, y))) : null; }
export const gravity = b => (b.atm ? 11 * clamp(Math.sqrt(b.R / 417000), 0.75, 1.1) : 4.4);

// ---------- tuning ----------
export const MOVE = { walk: 4.5, run: 9, jump: 5.6, steep: Math.cos(50 * Math.PI / 180), firm: Math.cos(46 * Math.PI / 180), jetClimb: 7.5, jetPush: 21, jetTime: 5, refill: 2.4, float: -1.34, wade: 1.25, swim: 2.5, swimRun: 4, fall: 52 };
const RISE = 0.45; // ground that rises more than this in one slice is a wall, not a slope
const HIP = 0.92, HEAD = 1.63, PI = Math.PI;
const BONES = [['body', -1, [0, 0.96, 0]], ['head', 0, [0, 1.46, 0]], ['armL', 0, [-0.25, 1.4, 0]], ['foreL', 2, [-0.28, 1.13, 0]], ['armR', 0, [0.25, 1.4, 0]], ['foreR', 4, [0.28, 1.13, 0]], ['legL', 0, [-0.1, HIP, 0]], ['shinL', 6, [-0.1, 0.5, -0.01]], ['legR', 0, [0.1, HIP, 0]], ['shinR', 8, [0.1, 0.5, -0.01]], ['scarf', 0, [0, 1.46, 0.1]]].map(([name, parent, at]) => ({ name, parent, at }));
const TIP = [[-0.1, 0.01, 0], [0.1, 0.01, 0]], KNEE = [[-0.12, 0, -1], [0.12, 0, -1]], NOZZLE = [[-0.1, 1, 0.25], [0.1, 1, 0.25]];

export class Player {
  constructor(world, R, o = {}) {
    this.world = world; this.R = R; this.model = null; this.mesh = o.mesh || null;
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.up = [0, 1, 0]; this.f = [0, 0, -1]; this.body = null; this.mode = 'walk'; this.fuel = 1; this.speed = 0; this.grounded = false; this.third = true; this.events = [];
    // Beyond the contract: useful to sound, screens and animals.
    this.riding = null; this.view = [0, 0, -1]; this.head = [0, 0, -1]; this.pitch = -0.1; this.sliding = false; this.depth = 0; this.hot = 0; this.impact = 0; this.stepFoot = 0; this.slope = 0; this.solids = [];
    this.pose = new Pose(BONES); this.bones = new Float32Array(256); for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) this.bones[i * 16 + k * 5] = 1; this.t = 0; this.rest();
  }
  // Forget every smoothed value: used after a jump in place.
  rest() {
    this.air = 0; this.coyote = 0; this.want = 0; this.armed = false; this.lock = 0; this.jetT = 0; this.wet = false; this.n = this.up; this.gAlt = 0;
    this.a = { ph: 0, feet: null, air: 0, swim: 0, jet: 0, ride: 0, run: 0, lean: 0, side: 0, yo: 0, vz: 0, dip: 0, dipV: 0, hip: 0, yaw: 0, look: [0, 0], turn: 0, stroke: 0, move: 0, scarf: 0 };
    this.c = { d: 4.6, lag: [0, 0, 0], yo: 0, k: this.third ? 1 : 0, lift: 0, fov: 1.05, big: 0, hop: [0, 0, 0] }; this.near = []; this.nearT = 0;
  }
  place(b, d, f) {
    if (!b) return; const w = this.world; d = finite(d) && len(d) > 1e-6 ? norm(d) : [0, 1, 0]; this.body = b; this.up = d; this.f = level(f, d); this.head = this.f; this.pitch = -0.1; this.vel = [0, 0, 0]; this.speed = 0; this.riding = null; this.hot = 0; this.rest();
    let h = footing(w, b, d); this.mode = 'walk'; this.grounded = true; this.sliding = false; this.depth = 0; if (b.sea === 1 && h < 0) { this.depth = -h; if (h < -MOVE.wade) { h = Math.max(h, MOVE.float); this.mode = 'swim'; this.grounded = false; this.wet = true; } }
    this.pos = w.at(b, d, h); this.gAlt = h; this.n = lidNormal(w, b, d); this.aim();
  }
  aim() { this.view = norm(add(mul(this.head, Math.cos(this.pitch)), mul(this.up, Math.sin(this.pitch)))); }
  mount(a) { if (!a) return; const old = this.pos; this.riding = a; this.mode = 'ride'; this.grounded = false; this.sliding = false; this.vel = [0, 0, 0]; if (finite(a.f)) this.head = level(a.f, this.up, this.head); this.sit(); this.hopped(old); }
  hopped(old) { const v = add(this.c.hop, sub(old, this.pos)); this.c.hop = finite(v) && len(v) < 30 ? v : [0, 0, 0]; } // the camera glides after a change of seat
  dismount() {
    const a = this.riding; this.riding = null; if (!a || !this.body) { this.mode = 'air'; return; }
    const w = this.world, b = this.body, base = finite(a.pos) ? a.pos : this.pos, u = w.dir(b, base), r = norm(cross(level(a.f, u, this.f), u)), wide = 0.9 + 0.35 * (a.sp?.def?.height || 1.5) * (a.scale || 1); let best = null, bs = -1e9;
    for (const s of [-1, 1]) { const p = mad(base, r, s * wide), d = w.dir(b, p), h = footing(w, b, d), q = -Math.abs(h - altitude(b, base)); if (q > bs) { bs = q; best = [d, h]; } }
    const [d, h] = best, from = altitude(b, this.pos), old = this.pos; this.up = d; this.f = this.head = level(this.head, d, this.f); const high = from > Math.max(h, 0) + 3, sp = num(a.speed); this.vel = high && finite(a.f) ? mul(level(a.f, d, this.f), sp) : [0, 0, 0]; this.pos = w.at(b, d, high ? from : Math.max(h, Math.min(from, Math.max(h, b.sea === 1 ? MOVE.float : h) + 1.2))); // from a flying animal you drop, and can use the jetpack
    this.mode = 'air'; this.grounded = false; this.air = 0; this.lock = 0; this.gAlt = h; this.a.feet = null; this.aim(); this.hopped(old);
  }
  // Follow the animal's back.
  sit() {
    const a = this.riding, b = this.body; if (!a || !b) return; const D = a.sp?.def?.ride; let p = null; try { if (D && a.point && a.rt) p = a.point(D.bone, D.at); } catch { p = null; }
    if (!finite(p)) p = finite(a.pos) ? mad(a.pos, this.up, (a.sp?.def?.height || 1.6) * 0.75 * (a.scale || 1)) : this.pos;
    this.up = this.world.dir(b, p); this.pos = mad(p, this.up, -0.86); if (finite(a.f)) this.f = level(a.f, this.up, this.f); this.head = level(this.head, this.up, this.f); this.aim();
  }

  update(dt, input, cam) {
    this.events.length = 0; dt = frameTime(dt); const w = this.world, i = clean(input); if (!w || !w.sys) return; if (!finite(this.pos)) this.pos = [0, 0, 0]; if (!finite(this.vel)) this.vel = [0, 0, 0];
    const b = this.body = this.body && w.sys.bodies.includes(this.body) ? this.body : w.nearest(this.pos); if (!b) return; if (!b.gas && !b.terrain) return;
    this.t += dt; this.up = w.dir(b, this.pos); this.head = level(this.head, this.up, this.f); this.f = level(this.f, this.up, this.head);
    this.head = level(rotAxis(this.head, this.up, -i.look[0]), this.up, this.f); this.pitch = clamp(this.pitch + i.look[1], -1.38, 1.38); this.hot = Math.max(0, this.hot - dt * 0.5);
    if (this.riding) { const a = this.riding, sp = num(a.speed); if (Math.abs(i.look[0]) < 1e-5 && sp > 0.5 && finite(a.f)) { const g = level(a.f, this.up, this.head), y = Math.atan2(dot(cross(this.head, g), this.up), dot(this.head, g)); this.head = rotAxis(this.head, this.up, y * damp(0.9, dt)); } this.mode = 'ride'; this.sit(); this.speed = sp; this.vel = mul(this.f, sp); this.fuel = Math.min(1, this.fuel + dt / MOVE.refill); this.move = 0; this.animate(dt); return; }
    if (this.mode === 'ride') this.mode = 'air'; if (i.jump) this.want = 0.14; this.gather(b, dt);
    const n = Math.max(1, Math.ceil(dt / SLICE - 1e-6)), h = dt / n; if (dt > 0) for (let k = 0; k < n; k++) this.slice(h, i, b);
    this.aim(); this.animate(dt);
  }
  // Tree trunks and boulders close by, taken from the object tiles the renderer already keeps.
  gather(b, dt) {
    this.nearT -= dt; const T = this.R && this.R.tiles; if (!T) { this.near.length = 0; return; } if (this.nearT > 0 && this.nearP && len(sub(this.pos, this.nearP)) < 4) return; this.nearT = 0.6; this.nearP = this.pos; this.near.length = 0; const o = sub(this.pos, b.pos);
    for (const t of T) { if (!t.c || (t.b && t.b !== b)) continue; const x = t.c[0] - o[0], y = t.c[1] - o[1], z = t.c[2] - o[2]; if (Math.hypot(x, y, z) > (t.arc || 64) * 1.5 + 200) continue; for (let k = 0; k < t.rules.length; k++) { const s = t.rules[k].slot; if (s > 2 && s !== 6) continue; const a = t.lists[k]; for (let j = 0; j < a.length; j += 6) { const X = a[j] + x, Y = a[j + 1] + y, Z = a[j + 2] + z, q = X * X + Y * Y + Z * Z; if (q > 260) continue; const sc = a[j + 3]; this.near.push({ p: [this.pos[0] + X, this.pos[1] + Y, this.pos[2] + Z], r: s === 6 ? sc * 0.42 : 0.12 + sc * 0.03, h: s === 6 ? sc * 0.75 : 60 }); } } }
  }
  slice(h, i, b) {
    const w = this.world, M = MOVE, g = gravity(b), gas = b.gas; let up = w.dir(b, this.pos), alt = altitude(b, this.pos), d = up; const water = b.sea === 1;
    let hv = this.head; hv = level(hv, up, this.f); const rt = norm(cross(hv, up)); let wx = i.move[0], wy = i.move[1]; const wl = Math.hypot(wx, wy); if (wl > 1) { wx /= wl; wy /= wl; } const push = Math.min(1, wl), wish = add(mul(hv, wy), mul(rt, wx));
    let vz = dot(this.vel, up), vh = mad(this.vel, up, -vz); const ground = footing(w, b, d); this.depth = water ? Math.max(0, -ground) : 0; const under = water ? -alt : 0; this.want = Math.max(0, this.want - h); this.lock = Math.max(0, this.lock - h); this.move = push;
    const ice = b.sea === 3 && !gas && w.height(b, d) < 0; let jet = false;

    if (water && !this.grounded && this.lock <= 0 && under > 1 && this.depth > 1.1 || (this.mode === 'swim' && this.depth > 1.1 && under > 0.9)) { // ---- swimming
      if (this.mode !== 'swim') { this.mode = 'swim'; this.armed = false; this.jetT = 0; } const sp = push * (i.run ? M.swimRun : M.swim); vh = mix3(vh, mul(wish, sp), damp(2.6, h)); const goal = Math.max(i.down > 0.1 ? -2.6 : M.float, ground); vz += (30 * (goal - alt) - 9 * vz) * h; if (Math.abs(vz) > 6) vz = mix(vz, 6 * Math.sign(vz), damp(8, h)); this.fuel = Math.min(1, this.fuel + h / 7); this.sliding = false;
      if (this.want > 0 && under < 1.7) { vz = M.jump * 1.05; this.want = 0; this.mode = 'air'; this.air = 0; this.lock = 0.35; this.armed = false; this.events.push('jump'); }
    } else if (this.grounded) { // ---- on foot
      this.air = 0; const n = this.n, cs = dot(n, up); this.slope = Math.acos(clamp(cs, -1, 1)) * 180 / PI; if (cs < M.steep) this.sliding = true; else if (cs > M.firm) this.sliding = false; this.fuel = Math.min(1, this.fuel + h / M.refill);
      const nh = mad(n, up, -cs), wade = 1 - 0.55 * sat(this.depth / M.wade);
      if (this.sliding) { const down = mad(mul(up, -g), n, g * cs); let v = mad(this.vel, n, -dot(this.vel, n)); v = mad(v, down, h * 0.82); const dh = norm(mad(down, up, -dot(down, up))), side = mad(wish, dh, -dot(wish, dh)); v = mad(v, side, 5 * h); const climb = -dot(v, norm(down)); if (climb > 0) v = mad(v, norm(down), climb * damp(9, h)); v = mul(v, Math.exp(-0.35 * h)); const s = len(v); if (s > 15) v = mul(v, 15 / s); vz = dot(v, up); vh = mad(v, up, -vz); }
      else { let top = push * (i.run ? M.run : M.walk) * wade; const grade = push > 0.01 ? -dot(nh, wish) / (Math.max(cs, 0.3) * push) : 0; const ang = Math.atan(grade); top *= Math.cos(ang) * (1 - 0.32 * ss(0.3, 0.87, ang)); vh = mix3(vh, wl > 0.01 ? mul(wish, top / push) : [0, 0, 0], damp(ice ? 2.2 : push > 0.01 ? 11 : 13, h)); const lv = len(vh); vz = lv > 1e-6 ? -dot(nh, vh) / Math.max(cs, 0.3) : 0; }
      this.coyote = 0.12; this.mode = 'walk';
      if (this.want > 0) { if (this.sliding) vh = mad(vh, norm(nh), 3); this.leap(vz); }
    } else { // ---- in the air
      this.air += h; this.coyote -= h; this.sliding = false; if (this.want > 0) { if (this.coyote > 0 && this.lock <= 0) this.leap(0); else this.armed = true; } if (this.air > 0.3) this.armed = true; if (i.up < 0.1) this.jetOff = false;
      jet = i.up > 0.1 && this.armed && this.fuel > 0 && !this.jetOff && !this.jumped; vz -= g * h;
      if (jet) { if (vz < M.jetClimb) vz = Math.min(M.jetClimb, vz + (M.jetPush + g) * i.up * h); this.fuel = Math.max(0, this.fuel - h * i.up / M.jetTime); if (this.fuel === 0) this.jetOff = true; vh = mix3(vh, mul(wish, i.run ? 14 : 9), damp(push > 0.01 ? 1.7 : 0.7, h)); if (this.mode !== 'jet') { this.mode = 'jet'; this.events.push('jet'); } }
      else { this.mode = 'air'; const s = Math.max(len(vh), i.run ? M.run : M.walk); if (push > 0.01) vh = mix3(vh, mul(wish, Math.min(s, 14)), damp(2, h)); else if (b.atm) vh = mul(vh, Math.exp(-0.25 * h)); }
      if (under > 0) { const k = damp(4 * sat(under), h); vz = mix(vz, 0, k); vh = mul(vh, 1 - k * 0.6); } if (vz < -M.fall) vz = -M.fall;
      if (this.jumped) { vz = this.jumped; this.jumped = 0; }
    }
    if (this.jumped) { vz = this.jumped; this.jumped = 0; }

    // ---- move, then settle against the ground
    const was = alt; let vel = mad(vh, up, vz), p = mad(this.pos, vel, h); for (const list of [this.near, this.solids]) for (const s of list) { const q = sub(p, s.p), z = dot(q, up), top = s.h ?? 60; if (z > top || z < -2) continue; const r = (top < 20 ? s.r * Math.sqrt(1 - (Math.max(0, z) / top) ** 2) : s.r) + 0.3; /* boulders are domes: you slide off */ const e = mad(q, up, -z), l = len(e); if (l < r) { const o = l > 1e-5 ? mul(e, 1 / l) : hv; p = mad(p, o, Math.min(r - l, 0.12)); const k = dot(vel, o); if (k < 0) vel = mad(vel, o, -k); } }
    d = w.dir(b, p); alt = altitude(b, p); let fl = footing(w, b, d);
    if (fl > Math.max(was, alt) + RISE && ground <= was + RISE) { const n = wallNormal(w, b, up, was + RISE, 0.7); for (let k = 0; k < 2; k++) { vel = k || !n ? mul(up, dot(vel, up)) : mad(vel, n, Math.max(0, -dot(vel, n))); p = mad(this.pos, vel, h); d = w.dir(b, p); alt = altitude(b, p); fl = footing(w, b, d); if (fl <= Math.max(was, alt) + RISE) break; } } // slide along a cliff, or stop at it
    const run = len(mad(vel, up, -dot(vel, up))) * h;
    if (b.sea === 2 && alt <= fl + 0.05 && w.height(b, d) < -0.05) { this.scorch(b, d, w); return; } // lava throws you back up, towards land
    if (this.grounded) {
      if (fl < was - run * 1.75 - 0.03 && !this.sliding) { this.grounded = false; this.mode = 'air'; } // stepped off an edge
      else if (water && fl < -M.wade) { this.grounded = false; this.mode = 'swim'; p = w.at(b, d, Math.max(fl, Math.min(alt, fl + 0.02))); this.splash(vel, up); }
      else { p = w.at(b, d, fl); alt = fl; this.n = this.normal(b, d); }
    } else if (this.mode === 'swim') { if (alt < fl) { p = w.at(b, d, fl); alt = fl; } if (-fl < 1.12 && alt <= fl + 0.25) { this.grounded = true; this.mode = 'walk'; this.n = this.normal(b, d); p = w.at(b, d, fl); } }
    else {
      if (water && was > 0 && alt <= 0 && fl < -0.35) this.splash(vel, up);
      if (alt <= fl) {
        let n = this.normal(b, d); const hit = -dot(vel, n);
        if (dot(n, d) < M.steep && (jet || this.lock > 0 || dot(vel, up) > 1)) { for (let k = 0; k < 3 && alt < fl; k++) { p = mad(p, n, (fl - alt) * Math.max(0.1, dot(n, d)) + 1e-3); d = w.dir(b, p); alt = altitude(b, p); fl = footing(w, b, d); n = this.normal(b, d); } if (alt < fl) p = w.at(b, d, fl); if (hit > 0) vel = mad(vel, n, hit); }
        else if (this.lock <= 0 || hit > 0.5) { this.grounded = true; this.mode = 'walk'; this.n = n; p = w.at(b, d, fl); if (hit > 0) { this.impact = hit; if (hit > 2.2 || this.air > 0.35) this.events.push('land'); this.a.dipV -= Math.min(hit, 14) * 0.24; } vel = mad(vel, n, hit); if (dot(n, d) >= M.steep) vel = mul(vel, 1 - 0.25 * sat(this.impact / 14)); this.jetT = 0; this.armed = false; this.sliding = dot(n, d) < M.steep; }
        else p = w.at(b, d, fl);
      }
    }
    this.pos = p; this.vel = vel; this.up = w.dir(b, p); this.gAlt = fl; this.head = level(this.head, this.up, this.f); this.f = level(this.f, this.up, this.head); this.speed = len(vel);
    // the body turns to face where it goes
    const go = mad(vel, this.up, -dot(vel, this.up)), gs = len(go); let to = null; if (!this.third) to = this.head; else if (gs > 0.4 && (push > 0.01 || this.sliding)) to = mul(go, 1 / gs); else if (dot(this.f, this.head) < -0.15 && this.grounded) this.turnTo = true; if (this.turnTo && !to) { to = this.head; if (dot(this.f, this.head) > 0.93) this.turnTo = false; } else this.turnTo = false;
    if (to) { const y = Math.atan2(dot(cross(this.f, to), this.up), dot(this.f, to)), k = y * damp(this.third ? 11 : 26, h); this.f = level(rotAxis(this.f, this.up, k), this.up, this.head); this.a.turn = mix(this.a.turn, k / h, damp(8, h)); } else this.a.turn = mix(this.a.turn, 0, damp(8, h));
  }
  normal(b, d) { return b.gas || (b.sea === 2 || b.sea === 3) && this.world.height(b, d) <= 0 ? d : this.world.normal(b, d); }
  leap(vz) { this.jumped = MOVE.jump + 0.6 * Math.max(0, vz); this.want = 0; this.coyote = 0; this.lock = 0.12; this.grounded = false; this.mode = 'air'; this.air = 0; this.armed = false; this.sliding = false; this.events.push('jump'); }
  splash(vel, up) { this.impact = Math.max(0, -dot(vel, up)); this.events.push('splash'); }
  scorch(b, d, w) { // find the way to firm ground
    const e = anyPerp(d), q = cross(d, e); let best = null, bh = -1e9; for (const r of [14, 45, 130]) { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, o = add(mul(e, Math.cos(a)), mul(q, Math.sin(a))), h = w.height(b, norm(mad(d, o, r / b.R))); if (h > bh) { bh = h; best = o; } } if (bh > 0.3) break; }
    const vh = mad(this.vel, d, -dot(this.vel, d)); this.vel = mad(add(mul(vh, 0.45), mul(best, 4.5)), d, 9); this.pos = w.at(b, d, 0.06); this.up = d; this.grounded = false; this.mode = 'air'; this.air = 0; this.lock = 0.2; this.armed = true; this.fuel = Math.max(this.fuel, 0.45); this.hot = 1; this.gAlt = 0; this.events.push('scorch');
  }

  // ---------- the body ----------
  local(p, F) { const q = sub(p, this.pos); return [dot(q, F.r), dot(q, F.u), -dot(q, F.f)]; }
  animate(dt) {
    const a = this.a, P = this.pose, w = this.world, b = this.body, M = MOVE, up = this.up, F = { f: this.f, u: up, r: norm(cross(this.f, up)) }, vz = dot(this.vel, up), hv = mad(this.vel, up, -vz), sp = len(hv), on = this.grounded, ride = this.mode === 'ride', swim = this.mode === 'swim', jet = this.mode === 'jet', k = r => damp(r, dt);
    if (!(dt > 0) && this.posed) return; this.posed = true;
    // Small bumps in the ground move the feet, not the whole body.
    if (on && a.on) { a.vz = mix(a.vz, vz, k(12)); a.yo = clamp((a.yo + a.alt + a.vz * dt - this.gAlt) * Math.exp(-15 * dt), -0.3, 0.3); } else { a.vz = vz; a.yo *= Math.exp(-12 * dt); } a.on = on; a.alt = this.gAlt;
    for (let n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, j = 0; j < n; j++) { a.dipV += (-170 * a.dip - 19 * a.dipV) * h; a.dip = clamp(a.dip + a.dipV * h, -0.42, 0.12); }
    a.air = mix(a.air, on ? 0 : 1, k(on ? 16 : 10)); a.swim = mix(a.swim, swim ? 1 : 0, k(5)); a.jet = mix(a.jet, jet ? 1 : 0, k(7)); a.ride = mix(a.ride, ride ? 1 : 0, k(9)); a.run = mix(a.run, ss(5, 8.6, sp) * (on ? 1 : 0.4), k(7)); a.slide = mix(a.slide || 0, this.sliding ? 1 : 0, k(8)); a.move = mix(a.move, sat(sp / 3), k(9));
    const fwd = dot(hv, F.f), lat = dot(hv, F.r); a.lean = mix(a.lean, clamp(fwd, -9, 14), k(5)); a.side = mix(a.side, clamp(on ? -a.turn * 0.045 * sat(sp / 4) : lat * 0.03, -0.35, 0.35), k(7)); a.up = mix(a.up || 0, clamp(vz, -14, 9), k(9));
    // where the eyes go
    const y = Math.atan2(dot(cross(F.f, this.head), up), dot(F.f, this.head)); a.look[0] = mix(a.look[0], Math.abs(y) > 2.2 ? 0 : clamp(y, -1.15, 1.15), k(7)); a.look[1] = mix(a.look[1], clamp(this.pitch + 0.08, -0.7, 0.75), k(7));
    if (ride) { const M = this.riding, m = M && M.pose && M.rt && finite(M.up) && M.sp?.def?.ride ? M.pose.R[M.pose.id(M.sp.def.ride.bone)] : null; let u = m ? add(add(mul(M.rt, m[3]), mul(M.up, m[4])), mul(M.f, -m[5])) : M && finite(M.up) ? M.up : up; u = finite(u) ? norm(mix3(up, u, 0.65 * ss(-0.2, 0.5, dot(u, up)))) : up; a.seat = a.seat ? norm(mix3(a.seat, u, k(9))) : u; if (!finite(a.seat) || dot(a.seat, up) < 0.2) a.seat = up; } else a.seat = null;
    // stride: length and ground contact follow speed
    const stride = sp < 1.5 ? mix(0.9, 1.45, sp / 1.5) : sp < 4.5 ? mix(1.45, 2.75, (sp - 1.5) / 3) : mix(2.75, 4.2, sat((sp - 4.5) / 4.5)), duty = sp < 1.5 ? 0.62 : sp < 4.5 ? mix(0.62, 0.35, (sp - 1.5) / 3) : mix(0.35, 0.235, sat((sp - 4.5) / 4.5)), going = on && sp > 0.35 && !this.sliding, tr = duty * stride; if (going) a.ph = (a.ph + sp * dt / stride) % 1; a.duty = duty;
    const T = this.t, tau = TAU, dirH = sp > 0.05 ? mul(hv, 1 / sp) : F.f, home = s => mad(this.pos, F.r, s * 0.115), onG0 = p => { const d = w.dir(b, p); return w.at(b, d, clamp(footing(w, b, d), altitude(b, this.pos) - 0.75, 1e9)); }, onG = p => { const q = onG0(p); return altitude(b, q) > altitude(b, this.pos) + 0.7 ? onG0(mix3(this.pos, p, 0.35)) : q; }; // a foot never lands inside a wall
    if (!a.feet) a.feet = [-1, 1].map(s => { const p = onG(home(s)); return { s, p, cur: p, from: p, sw: 0 }; });
    if (!on) for (const q of a.feet) { q.p = q.cur = q.from = home(q.s); q.sw = 0; q.fly = true; }
    else for (const [j, q] of a.feet.entries()) {
      const h = home(q.s * mix(1, 0.62, a.run)); if (q.fly) { q.p = q.cur = onG(h); q.fly = false; q.sw = 0; }
      if (going) { const ph = (a.ph + j * 0.5) % 1; if (ph < duty) { if (q.sw > 0 || q.moved === false) { q.p = onG(mad(h, dirH, tr * (0.5 - ph / duty))); q.sw = 0; q.moved = true; this.stepFoot = j; this.events.push('step'); } q.cur = q.p; q.st = ph / duty; const far = len(sub(q.p, h)); if (far > tr * 0.5 + 0.55) q.p = q.cur = onG(mad(h, dirH, tr * (0.5 - ph / duty))); } else { const s = (ph - duty) / (1 - duty); if (q.sw === 0) q.from = q.cur; q.sw = Math.max(s, 1e-4); q.moved = true; const left = (1 - s) * (1 - duty) * stride, to = onG(mad(h, dirH, tr * 0.5 + left)), e = s * s * (3 - 2 * s); q.cur = mad(mix3(q.from, to, e), up, Math.sin(PI * Math.pow(s, 0.82)) * mix(0.1, 0.3, ss(1.5, 8, sp))); const fd = w.dir(b, q.cur), dig = Math.min(footing(w, b, fd), altitude(b, this.pos) + 0.9) + 0.03 - altitude(b, q.cur); if (dig > 0) q.cur = mad(q.cur, up, dig); q.st = 1; } }
      else { q.moved = false; const err = len(mad(sub(q.p, h), up, -dot(sub(q.p, h), up))), o = a.feet[1 - j]; if (this.sliding) { q.p = q.cur = onG(mad(h, F.f, q.s * 0.2)); q.sw = 0; } else if (q.sw > 0) { q.sw += dt * 3.8; if (q.sw >= 1) { q.p = q.cur = onG(h); q.sw = 0; } else { const e = q.sw * q.sw * (3 - 2 * q.sw); q.cur = mad(mix3(q.from, onG(h), e), up, Math.sin(PI * q.sw) * 0.08); } } else if (err > (sp > 0.2 ? 0.1 : 0.17) && !(o.sw > 0 && o.sw < 0.9)) { q.from = q.cur; q.sw = 1e-3; } else q.cur = q.p; q.st = 0.5; }
    }
    // ---- pose. x turns lift the front, y turns left, z rolls left side down.
    const c = Math.cos(a.ph * tau), s = Math.sin(a.ph * tau), mv = a.move * (1 - a.air), br = Math.sin(T * 1.55), run = a.run, G = 1 - Math.max(a.air, a.ride), S = a.swim * (1 - a.ride), J = a.jet * (1 - S), idle = (1 - a.move) * G; P.reset();
    const bob = mv * mix(0.032, 0.055, run) * Math.sin((a.ph * 2 + 0.5 - duty) * tau + 0.6), weight = idle * 0.018 * Math.sin(T * 0.42), fall = a.air * (1 - S) * (1 - J) * (1 - a.ride), rise = fall * sat((a.up + 1.5) / 5), drop = fall * sat(-a.up / 6);
    let lean = -G * clamp(a.lean * 0.026 + (a.lean > 5 ? (a.lean - 5) * 0.018 : 0), -0.15, 0.36) - J * clamp(0.08 + a.lean * 0.034, -0.2, 0.5) - fall * clamp(a.lean * 0.015, -0.1, 0.16) + a.slide * 0.34 - a.dip * -0.9 - a.ride * clamp(0.05 + this.speed * 0.014, 0, 0.26);
    const swimP = S * sat(sp / 1.8), sway = mv * c * mix(0.09, 0.2, run);
    P.move(0, weight + a.side * 0.12, bob + a.dip * 0.8 - mv * 0.035 - idle * 0.012 - a.slide * 0.2 + a.ride * 0.045 * Math.sin(T * 9) * sat(this.speed / 7), 0);
    P.turn(0, lean + idle * 0.012 * br, sway * -0.6 + idle * a.look[0] * 0.22, -a.side - J * a.side * 0.4 + idle * 0.015 * Math.sin(T * 0.42) + mv * s * 0.03);
    P.turn(1, a.look[1] * (1 - 0.6 * swimP) - lean * 0.85 + swimP * 0.75 + idle * 0.03 * Math.sin(T * 0.7), a.look[0] * (idle > 0.5 ? 0.78 : 1) + sway * 0.5, a.side * 0.5);
    const st = (a.stroke = (a.stroke + dt * mix(0.55, 1.15, swimP)) % 1000) * tau;
    for (const [j, z] of [[0, -1], [1, 1]]) {
      const A = 2 + j * 2, w1 = (j ? 1 : -1) * c, sw = mv * w1 * mix(0.55, 1.02, run), q = st + j * PI;
      // walking and running arms swing against the legs; elbows fold as speed grows
      let x = sw + G * 0.06 + idle * 0.03 * Math.sin(T * 1.55 + j) - mv * run * 0.12, out = G * mix(0.1, 0.16, run) + idle * 0.02 * br, el = G * mix(0.22, mix(0.75, 1.5, run), a.move) + mv * Math.max(0, w1) * 0.35, tw = 0;
      x += rise * (0.55 + 0.25 * z) - drop * 0.1; out += rise * 0.35 + drop * (1.05 + 0.12 * Math.sin(T * 11 + j * 2)); el += rise * 0.7 + drop * 0.55; // jumping, falling
      x += J * (-0.35 - a.lean * 0.02); out += J * (0.5 + 0.05 * Math.sin(T * 7 + j)); el += J * 0.5; // jet
      x += a.slide * 0.5; out += a.slide * (j ? 1.05 : 0.7); el += a.slide * 0.4;
      const crawl = swimP, tread = S - swimP; x += crawl * (PI * 0.62 + 1.35 * Math.cos(q)) + tread * (0.75 + 0.12 * Math.sin(st)); out += crawl * (0.28 + 0.22 * Math.sin(q)) + tread * (0.75 + 0.35 * Math.sin(st * 1.5)); el += crawl * (0.35 + 0.65 * sat(Math.sin(q))) + tread * 0.75;
      x += a.ride * (0.72 + 0.05 * Math.sin(T * 9 + j)); out += a.ride * 0.1; el += a.ride * 0.62; tw += a.ride * z * 0.25;
      P.turn(A, 0, 0, z * out); P.turn(A, x, tw, 0); P.turn(A + 1, el, z * 0.12 * G, 0);
    }
    a.scarf = mix(a.scarf, clamp(Math.max(sp, this.speed) * 0.1 + Math.max(0, -a.up) * 0.08, 0, 1.25), k(4)); P.turn(10, -a.scarf - 0.06 * Math.sin(T * (3 + a.scarf * 8)) * (0.4 + a.scarf), 0.12 * Math.sin(T * 2.3), 0);
    P.fk();
    // ---- legs: planted feet in the world, air poses in body space
    const air = Math.max(a.air, a.ride), tgt = [], fl = Math.sin(st * 3); let need = 0; const yo = a.yo;
    for (const [j, q] of a.feet.entries()) {
      const z = q.s, g = this.local(q.cur, F); g[1] -= yo; const back = clamp(g[2] / 0.9, -0.5, 0.5); if (q.st < 1 && back > 0 && G > 0.5) g[1] += 0.17 * back * a.move; g[1] += 0.01;
      let o = [z * 0.12, 0.1 + 0.05 * Math.sin(T * 5 + j * 2) * drop, 0.03]; o = mix3(o, j ? [0.11, 0.5, -0.24] : [-0.11, 0.2, 0.3], rise); o = mix3(o, [z * 0.17, 0.17, j ? -0.13 : 0.12], drop * 0.9);
      o = mix3(o, [z * 0.12, 0.16 + 0.03 * Math.sin(T * 6 + j * 3), 0.2 + 0.018 * a.lean + (j ? 0.07 : 0)], J); o = mix3(o, mix3([z * (0.16 + 0.07 * Math.sin(st + j * PI)), 0.2, 0.12 * Math.cos(st + j * PI)], [z * 0.09, 0.08, 0.05 + 0.15 * (j ? fl : -fl)], swimP), S); o = mix3(o, [z * 0.4, 0.42, -0.12], a.ride);
      const t = mix3(g, o, air); tgt.push(t); if (air < 0.6) { const H = P.P[6 + j * 2], m = 0.914, e2 = (H[0] - t[0]) ** 2 + (H[2] - t[2]) ** 2, dy = H[1] - t[1]; need = Math.max(need, e2 < m * m ? dy - Math.sqrt(m * m - e2) : dy * 0.3); }
    }
    a.hip = mix(a.hip, clamp(need, 0, 0.55), k(need > a.hip ? 34 : 10)); const sink = a.hip * (1 - air); if (sink > 1e-4) { P.move(0, 0, -sink, 0); P.fk(); }
    for (const j of [0, 1]) P.reach(6 + j * 2, 7 + j * 2, TIP[j], tgt[j], a.ride > 0.5 ? [j ? 0.8 : -0.8, 0.25, -1] : KNEE[j]);
    a.tilt = S * (swimP * 1.16 + 0.1); a.G = F; this.write();
  }
  write() {
    const P = this.pose, B = this.bones, hide = this.hideHead ? 0.001 : 1; for (let i = 0; i < 11; i++) { const R = P.R[i], q = P.P[i], a = P.b[i].at, s = i === 1 || i === 10 ? hide : 1, o = i * 16; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) B[o + c * 4 + r] = R[c * 3 + r] * s; for (let r = 0; r < 3; r++) B[o + 12 + r] = q[r] - s * (R[r] * a[0] + R[3 + r] * a[1] + R[6 + r] * a[2]); }
    for (let i = 11; i < 16; i++) B.copyWithin(i * 16, 0, 16);
  }
  // Frame and foot point the mesh is drawn with. Swimming tips the whole body forward about the chest.
  stand() {
    const up = this.up, F = frame(level(this.f, up, this.head), up), t = this.a.tilt || 0; let p = mad(this.pos, up, this.a.yo); if (this.riding) { const u = this.a.seat || up; return { F: frame(F.f, u), p: mad(mad(this.pos, up, 0.86), u, -0.86) }; } // the hips stay on the saddle while the body leans with it
    if (t < 0.01) return { F, p };
    const H = { r: F.r, u: rotAxis(F.u, F.r, -t), f: rotAxis(F.f, F.r, -t) }, c = mad(p, F.u, 1.2 + 0.03 * Math.sin(this.t * 1.7)); return { F: H, p: mad(mad(c, H.u, -1.2), F.u, 0.06 * sat(t)) };
  }
  // A point given in the mesh's own rest coordinates, riding on a bone, in the world.
  joint(i, at) { const { F, p } = this.stand(), q = this.pose.point(i, at); return mad(mad(mad(p, F.r, q[0]), F.u, q[1]), F.f, -q[2]); }

  draw(dt) {
    const R = this.R, b = this.body; if (!R || !R.bodies || !b) return; if (!this.model) { if (!R.g || !R.g.model) return this.effects(dt); this.model = R.g.model(this.mesh || (Props.explorerMesh || Base.explorerMesh)()); }
    if (this.riding) this.sit(); const { F, p } = this.stand(), first = this.c.k < 0.12; if (first !== !!this.hideHead) { this.hideHead = first; this.write(); }
    if (!(this.c.k >= 0.12 && this.c.d * this.c.k < 0.7)) R.bodies.push({ m: this.model, f: F, p, s: 1, bones: this.bones, glow: 1, att: this.speed > 0.6 && !this.still ? 1 : 0, tint: this.hot > 0.05 ? [1 + this.hot, 1 - 0.2 * this.hot, 1 - 0.4 * this.hot, 0] : undefined }); this.effects(dt);
  }
  effects() {
    const R = this.R, w = this.world, up = this.up, J = this.a.jet; if (!R.beams || !R.lights) return;
    if (J > 0.03 && this.mode !== 'swim') { const D = this.stand().F, dn = norm(add(mul(D.u, -1), mul(D.f, -0.35))); let mid = null; for (const [j, n] of NOZZLE.entries()) { const a = this.joint(0, n), fl = 0.85 + 0.15 * Math.sin(this.t * 61 + j * 2.1), L = (0.75 + 0.2 * Math.sin(this.t * 43 + j)) * J; mid = a; R.beams.push({ a, b: mad(a, dn, L), w: [0.065, 0.13], c: [0.45, 0.85, 1, 7 * J * fl], m: 1 }); R.beams.push({ a, b: mad(a, dn, L * 0.42), w: [0.04, 0.03], c: [1, 0.95, 0.85, 9 * J * fl], m: 1 }); } R.lights.push({ p: mad(mid, dn, 0.4), r: 13, c: [2.2 * J, 4.2 * J, 5.4 * J] }); }
    const sun = w.sun && w.s0 ? w.sun() : null, night = sun ? ss(0.05, -0.16, dot(up, sun)) : 0; if (night > 0.02 && this.mode !== 'ride') { const p = mad(mad(this.pos, up, 2.5), this.f, 0.5); R.lights.push({ p, r: 16, c: [2.3 * night, 1.7 * night, 1.02 * night] }); }
  }

  // ---------- the camera ----------
  camera(cam, dt) {
    if (!cam || !this.body) return; dt = frameTime(dt); const w = this.world, b = this.body, c = this.c, a = this.a; if (this.riding) this.sit(); const up = this.up, size = this.riding ? (this.riding.sp?.def?.height || 1.6) * (this.riding.scale || 1) : 0, big = c.big = Math.abs(c.big - size) < 0.01 ? size : mix(c.big, size, damp(2.6, dt)); this.aim();
    c.k = mix(c.k, this.third ? 1 : 0, damp(9, dt)); if (Math.abs(c.k - (this.third ? 1 : 0)) < 0.004) c.k = this.third ? 1 : 0;
    // The pivot trails a little behind the body, as if on a spring.
    const e = Math.exp(-13 * dt), rel = this.vel; c.lag = c.lag.map((v, i) => v * e + rel[i] * (1 - e) / 13); const cap = len(c.lag); if (cap > 1.1) c.lag = mul(c.lag, 1.1 / cap); c.yo = mix(c.yo, a.yo + a.dip * 0.55, damp(20, dt));
    c.fov = mix(c.fov, 1.05 + 0.07 * a.run + 0.1 * a.jet * sat(this.speed / 10), damp(3.5, dt)); const V = this.view, F = frame(V, up), swim = this.a.swim;
    // The rider sits on the animal's back, but the camera takes only the slow part of its bouncing.
    let at = this.pos; const M = this.riding; if (M && finite(M.pos)) { const r = sub(this.pos, M.pos); c.seat = c.seat && c.on === M && len(sub(c.seat, r)) < 6 ? mix3(c.seat, r, damp(6, dt)) : r; c.on = M; at = add(M.pos, c.seat); } else c.on = null; c.hop = mul(c.hop, Math.exp(-4.5 * dt)); if (len(c.hop) > 1e-3) at = add(at, c.hop);
    const bobA = (1 - c.k) * (this.grounded ? a.move : 0) * (1 - 0.3 * a.run), eye = mad(mad(at, up, mix(HEAD, 1.55, swim) + c.yo + (this.riding ? 0 : -a.hip * 0.6) + bobA * 0.028 * Math.sin((a.ph * 2 + 0.2) * TAU)), this.f, 0.13 * (1 - c.k)), first = mad(eye, F.r, bobA * 0.014 * Math.sin(a.ph * TAU));
    let p = first; if (c.k > 0) {
      let piv = sub(mad(mad(at, up, 1.66 + 0.16 * big + c.yo - 0.25 * swim), F.r, 0.42 * (1 - sat(big / 4))), c.lag), want = 3.9 + 0.7 * a.run + 1.3 * a.jet + 0.6 * swim + big * 1.55, back = norm(mad(mul(V, -1), up, 0.05));
      let free = want; const gap = q => { const d = w.dir(b, q); return altitude(b, q) - lid(w, b, d); }; let g0 = gap(piv); if (g0 < -0.8) { piv = mad(at, up, 1.66 + 0.16 * big + c.yo - 0.25 * swim); g0 = gap(piv); } if (g0 < 0.6) { piv = mad(piv, up, 0.6 - g0); g0 = 0.6; } for (let i = 1; i <= 12; i++) { const s = want * i / 12, g = gap(mad(piv, back, s)); if (g < 0.32) { const t = g0 > 0.32 ? (g0 - 0.32) / Math.max(1e-4, g0 - g) : 0; free = want * (i - 1 + t) / 12; break; } g0 = g; }
      for (const s of this.near) { if (s.h < 20) continue; const q = sub(s.p, piv), fb = mad(back, up, -dot(back, up)), fl2 = len(fb); if (fl2 < 0.2) continue; const x = dot(q, fb) / fl2, off = len(mad(mad(q, up, -dot(q, up)), fb, -x / fl2)); if (x > 0.6 && off < s.r + 0.15) free = Math.min(free, Math.max(1.1, (x - s.r - 0.2) / fl2)); }
      free = Math.max(free, 0.95); c.d = mix(c.d, free, damp(free < c.d - 0.02 && free < want ? 22 : 3, dt)); if (free < want) c.d = Math.min(c.d, free + 0.6); let q = mad(piv, back, c.d * mix(0.25, 1, c.k)); for (let i = 0; i < 6 && gap(q) < -0.8; i++) { c.d *= 0.72; q = mad(piv, back, c.d * mix(0.25, 1, c.k)); } // never lifted onto a cliff: it comes closer instead
      p = mix3(first, q, ss(0, 1, c.k));
    }
    const d = w.dir(b, p), lo = lid(w, b, d) + (c.k > 0.5 ? 0.3 : 0.16), h = altitude(b, p); if (h < lo) p = mad(p, d, lo - h);
    cam.pos = [p[0], p[1], p[2]]; cam.f = F; cam.fov = c.fov; // always a new array: the renderer keeps last frame's
  }
}
