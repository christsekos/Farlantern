// The ship: flight from a hover to the pulse drive, landing by itself, its chase camera, and its fire and dust.
// It cannot crash. Everything runs in fixed-size slices, so it handles the same at any frame rate.
import * as Base from './meshes.js';
import { clean, finite, frameTime, level, lid, lidNormal, wallNormal, altitude, SLICE } from './player.js';
import { norm, sub, add, mul, mad, dot, cross, len, frame, frameRot, orth, rotAxis, anyPerp, clamp, sat, mix, mix3, ss, damp, TAU } from './math.js';

const Props = await import('./props.js').catch(() => ({})), make = n => (Props[n] || Base[n])();
export const FLY = {
  hover: 95, thin: 4.3, space: 40e3, // speed near the ground (m/s), seconds of height added to it, and its limit without the pulse drive
  boost: 1.4, strafe: 30, lift: 26, turn: 1.25, hull: 3, margin: 5,
  pulse: 400e3, ramp: 2.6, ease: 2.6, trip: 45, longHaul: true // longHaul: far worlds are reached at more than `pulse`, so no trip drags on
};
// Points on the hull come with the model; these stand in when it names none.
const PT = Props.SHIP || {}, FEET = PT.gear && PT.gear.feet ? PT.gear.feet.map(p => [p[0], p[2]]) : [[0, -3.4], [-1.53, 1.8], [1.53, 1.8]], EYE = PT.eye ? [PT.eye[0], PT.eye[1], PT.eye[2] - 0.15] : [0, 1.16, -2.3], LAMP = PT.lamps && PT.lamps[0] || [0, -0.6, -4.2];
const bottom = m => { const v = new Float32Array(m.vtx); let y = 0; for (let i = 1; i < v.length; i += 8) if (v[i] < y) y = v[i]; return -y; };
const spin = (f, k, a) => (Math.abs(a) > 1e-12 ? frameRot(f, k, a) : f);

// Part of the way from frame a to frame b by real rotations, so even an upside-down start turns over smoothly.
// `most` caps each of the two turns, in radians.
const ease = (a, b, k, most = 9) => {
  let ax = cross(a.f, b.f), s = len(ax); const c = dot(a.f, b.f); if (s > 1e-9) ax = mul(ax, 1 / s); else ax = a.u; const n = c < 0 || s > 1e-9 ? frameRot(a, ax, Math.min(Math.atan2(s, c) * k, most)) : a, u = mad(b.u, n.f, -dot(b.u, n.f)); if (len(u) < 1e-4) return orth(n);
  return orth(frameRot(n, n.f, clamp(Math.atan2(dot(cross(n.u, u), n.f), dot(n.u, u)) * k, -most, most)));
};

export class Ship {
  constructor(world, R, o = {}) {
    this.world = world; this.R = R; const hull = o.mesh || make('shipMesh'), gear = o.gear || make('gearMesh'), g = bottom(gear) || 1.85; this.rest = Math.max(g, bottom(hull) + 0.18); this.legs = this.rest / g; if (R && R.g && R.g.model) this.m = { hull: R.g.model(hull), gear: R.g.model(gear), glass: Props.canopyMesh ? R.g.model(Props.canopyMesh()) : null };
    this.engines = o.engines || Props.ENGINES || [[-1.25, -0.28, 3.46], [1.25, -0.28, 3.46]]; this.halo = o.halo || Props.HALO || { at: [0, 0.06, 3.98], r: 2.2 }; this.open = Math.min(PT.halo && PT.halo.open || Math.PI, Math.PI * 0.9) * 0.94; this.tips = (Props.TIPS || [[-5.7, -0.44, -2.9], [5.7, -0.44, -2.9]]).map(p => [p[0], p[1], p[2] + 0.9]);
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.fr = frame([0, 0, -1], [0, 1, 0]); this.body = null; this.landed = false; this.landing = null; this.speed = 0; this.alt = 0; this.throttle = 0; this.boost = 0; this.pulse = 0; this.canPulse = false; this.heat = 0; this.shake = 0; this.cockpit = false; this.events = [];
    this.gear = 0; this.target = null; this.eta = 0; this.afloat = false; this.landFail = ''; this.t = 0; this.rest0();
  }
  rest0() { this.nav = orth(this.fr); this.seen = this.fr; this.bank = 0; this.q = [0, 0]; this.w = [0, 0]; this.wr = 0; this.eased = 0; this.free = 0; this.cap = FLY.hover; this.vmax = FLY.pulse; this.rising = 0; this.ready = false; this.hum = 0; this.scr = 0; this.cancel = 0; this.pulsing = false; this.hold = false; this.c = { f: this.nav, bank: 0, d: 13, fov: 1.05, oy: 0, op: 0, orbit: this.landed ? 1 : 0, lift: 0, slip: [0, 0, 0], near: 1, fresh: true, go: 0, view: null }; this.cush = 0; this.side = [0, 0, 0]; this.over = 0; }
  place(b, d, f, landed, height = 320) {
    if (!b) return; const w = this.world; d = finite(d) && len(d) > 1e-6 ? norm(d) : [0, 1, 0]; const F = level(f, d); this.body = b; this.vel = [0, 0, 0]; this.speed = this.throttle = this.boost = this.pulse = this.heat = this.shake = 0; this.landing = null; this.landed = !!landed && !b.gas; this.afloat = false; this.fr = frame(F, d);
    if (this.landed) { const s = this.seat(b, d, F); this.pos = s.p; this.fr = s.fr; this.afloat = s.water; this.gear = s.water ? 0 : 1; this.berth = s; } else { this.pos = w.at(b, d, lid(w, b, d) + (b.gas ? Math.max(height, this.roof(b) + 60) : height)); this.gear = 0; }
    this.rest0(); this.alt = this.landed ? 0 : altitude(b, this.pos) - lid(w, b, d);
  }
  // How the ship sits at a spot: a plane through its three feet, or level just above water.
  seat(b, d, F) {
    const w = this.world, u0 = d, r = norm(cross(F, d)); if ((b.sea === 1 || b.sea === 2) && w.height(b, d) < 0.4) return { b, d, h: 0, water: true, p: w.at(b, d, this.rest + 0.7), fr: frame(F, d), n: d };
    const P = FEET.map(([x, z]) => { const q = norm(mad(mad(d, r, x / b.R), F, -z / b.R)); return w.at(b, q, lid(w, b, q)); }); let n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))); if (dot(n, u0) < 0) n = mul(n, -1); if (!finite(n) || dot(n, u0) < 0.75) n = u0;
    const o = w.at(b, d, 0), k = dot(sub(P[0], o), n) / Math.max(0.5, dot(u0, n)); return { b, d, h: k, water: false, p: mad(mad(o, u0, k), n, this.rest), fr: frame(level(F, n, F), n), n };
  }
  // Lowest height the ship may fly at over a world without ground.
  roof(b) { return b.gas ? 9000 : 0; }
  floor(b, d) { return b.gas ? this.roof(b) : lid(this.world, b, d); }

  // ---------- landing ----------
  // Finds flat dry ground nearby, or hovers over water. Returns 'ground', 'water' or false (see landFail).
  land() {
    const w = this.world, b = this.body || (w.sys && w.nearest(this.pos)); this.landFail = ''; if (this.landed) return false; if (this.landing) return this.landing.water ? 'water' : 'ground'; if (!b || b.gas || !b.terrain) { this.landFail = 'gas'; return false; }
    const alt = altitude(b, this.pos) - lid(w, b, w.dir(b, this.pos)); if (alt > 4000 || this.pulse > 0.05) { this.landFail = 'high'; return false; }
    const up = w.dir(b, this.pos), F = level(this.nav.f, up), side = cross(F, up), vh = mad(this.vel, up, -dot(this.vel, up)), ahead = mul(vh, 0.8), d0 = norm(mad(up, ahead, 1 / b.R)), trees = this.clutter(b, d0); let best = null, bs = 1e9, sea = null;
    const wide = 60 + Math.min(alt, 1500) * 0.35, rings = 11; for (let i = 0; i < rings; i++) for (let k = 0, n = i ? 6 + i * 2 : 1; k < n; k++) {
      const far = i > 8 ? wide * (i === 9 ? 2.6 : 6) : wide * (i / 8) ** 1.4, a = (k / n + i * 0.137) * TAU, off = add(mul(F, Math.cos(a) * far), mul(side, Math.sin(a) * far)), d = norm(mad(d0, off, 1 / b.R)), h = w.height(b, d);
      if (b.sea && b.sea !== 3 && h < 1.2) { if (b.sea === 1 && h < -2 && (!sea || far < sea.far)) sea = { d, far }; continue; } if (b.sea === 3 && h < 0) { const s = far / wide * 0.5; if (s < bs) { bs = s; best = d; } continue; }
      const t1 = level(F, d, side), t2 = cross(t1, d), H = []; let lo = 1e9, hi = -1e9; for (let j = 0; j < 8; j++) { const c = Math.cos(j / 8 * TAU), s = Math.sin(j / 8 * TAU), q = lid(w, b, norm(mad(mad(d, t1, c * 5 / b.R), t2, s * 5 / b.R))); H.push(q); lo = Math.min(lo, q); hi = Math.max(hi, q); }
      const gx = (H[0] - H[4]) / 10, gy = (H[2] - H[6]) / 10, tilt = Math.hypot(gx, gy); let bump = Math.abs(H.reduce((s, q) => s + q, 0) / 8 - h); for (let j = 0; j < 8; j++) bump = Math.max(bump, Math.abs(H[j] - h - 5 * (gx * Math.cos(j / 8 * TAU) + gy * Math.sin(j / 8 * TAU)))); if (tilt > 0.32 || bump > 0.75) continue;
      const p = w.at(b, d, h); let near = 0; for (const t of trees) if (len(sub(t.p, p)) < t.r + 6.5) { near = 1; break; } if (near) continue; for (const L of b.lanterns || []) if (len(sub(L.p, p)) < 20) near = 1; if (near) continue;
      const s = far / wide + tilt * 5 + bump * 1.2; if (s < bs) { bs = s; best = d; }
    }
    if (!best && !sea) { this.landFail = b.sea === 2 ? 'lava' : 'steep'; return false; } if (sea && best && altitude(b, w.at(b, best, 0)) === 0 && bs > 3.2) best = null; const d = best || sea.d, s = this.seat(b, d, level(this.nav.f, d)); this.landing = { ...s, t: 0, done: 0 }; this.rising = 0; this.throttle = 0; return s.water ? 'water' : 'ground';
  }
  // Trees and boulders already placed around a direction, so the ship comes down between them.
  clutter(b, d) { const out = [], T = this.R && this.R.tiles; if (!T) return out; const c = this.world.at(b, d, this.world.height(b, d)); for (const t of T) { if (!t.c || !t.rules || (t.b && t.b !== b)) continue; for (let k = 0; k < t.rules.length; k++) { const s = t.rules[k].slot; if (s > 2 && s !== 6) continue; const a = t.lists[k]; for (let i = 0; i < a.length && out.length < 4000; i += 6) { const p = [a[i] + t.c[0] + b.pos[0], a[i + 1] + t.c[1] + b.pos[1], a[i + 2] + t.c[2] + b.pos[2]]; if (Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) < 900) out.push({ p, r: s === 6 ? a[i + 3] * 0.55 : 0.8 + a[i + 3] * 0.12 }); } } } return out; }
  takeoff() { if (!this.landed) return false; this.landed = false; this.landing = null; this.rising = 1; this.hop = this.pos; this.throttle = 0; this.vel = [0, 0, 0]; this.free = 0; this.cush = 0; this.ready = false; this.early = true; return true; // reported by the next update, whoever asked for it
  }
  // Where to stand after stepping out: level ground beside the hull. World position.
  enterPoint() {
    const w = this.world, b = this.body || w.nearest(this.pos), up = w.dir(b, this.pos), F = level(this.fr.f, up), r = cross(F, up); let best = null, bs = 1e9;
    for (const [x, z] of [[-4.6, -1.6], [4.6, -1.6], [-4.2, -5], [4.2, -5], [0, -10.5], [0, 8]]) { const d = w.dir(b, mad(mad(this.pos, r, x), F, -z)), h = b.gas ? 0 : w.height(b, d), base = altitude(b, this.pos) - this.rest, s = Math.abs(h - base) * 0.6 + (b.sea === 1 && h < 0.2 ? 2 : 0) + (b.sea === 2 && h < 0.2 ? 50 : 0) + (dot(lidNormal(w, b, d), d) < 0.75 ? 4 : 0) + Math.abs(z) * 0.04; if (s < bs) { bs = s; best = w.at(b, d, lid(w, b, d)); } } return best;
  }

  // ---------- flight ----------
  update(dt, input) {
    this.events.length = 0; if (this.early) { this.early = false; this.events.push('takeoff'); } dt = frameTime(dt); const w = this.world, i = clean(input); if (!w || !w.sys) return; if (!finite(this.pos)) this.pos = [0, 0, 0]; if (!finite(this.vel)) this.vel = [0, 0, 0];
    if (this.fr !== this.seen && this.fr && finite(this.fr.f)) { this.nav = orth(this.fr); this.bank = 0; this.c.f = this.nav; this.c.view = null; } // someone turned the ship by hand
    const b = this.body = w.nearest(this.pos); if (!b || (!b.gas && !b.terrain)) return; this.t += dt; this.scr = Math.max(0, this.scr - dt);
    if (this.landed) { this.sitting(dt, i, b); if (this.early) { this.early = false; this.events.push('takeoff'); } if (this.landed) return; }
    // Mouse movement is stored and spent at a smooth rate, so no part of a turn is lost and none of it jerks.
    this.q[0] = clamp(this.q[0] + i.look[0], -1.3, 1.3); this.q[1] = clamp(this.q[1] + i.look[1], -1.1, 1.1); this.idle = Math.abs(i.look[0]) + Math.abs(i.look[1]) > 1e-5 ? 0 : (this.idle || 0) + dt;
    this.sense(b); const n = Math.max(1, Math.ceil(dt / SLICE - 1e-6)), h = dt / n; if (dt > 0) for (let k = 0; k < n && !this.landed; k++) this.slice(h, i);
    this.show();
  }
  // Feels for hillsides around the hull, once a frame: gentle ones lift the ship, cliffs hold it off sideways.
  sense(b) {
    this.side = [0, 0, 0]; this.over = 0; if (b.gas || this.landing || this.rising > 0) return; const w = this.world, up = w.dir(b, this.pos), alt = altitude(b, this.pos); if (alt > 9000 || alt - lid(w, b, up) > 420) return; const e = level(this.nav.f, up), q = cross(e, up);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, o = add(mul(e, Math.cos(a)), mul(q, Math.sin(a))), z = lid(w, b, norm(mad(up, o, 9.5 / b.R))) - (alt - 1.6); if (z > 5) this.side = mad(this.side, o, -1); else if (z > this.over) this.over = z; }
    const l = len(this.side); this.side = l > 0.5 ? mul(this.side, 1 / l) : [0, 0, 0];
  }
  show() { this.fr = this.seen = Math.abs(this.bank) > 1e-5 ? frameRot(this.nav, this.nav.f, this.bank) : this.nav; this.speed = len(this.vel); }
  sitting(dt, i, b) {
    const s = this.berth && this.berth.b === b ? this.berth : (this.berth = this.seat(b, this.world.dir(b, this.pos), this.nav.f)); this.c.oy += i.look[0]; this.c.op = clamp(this.c.op + i.look[1], -1.2, 0.35); if (this.afloat) this.hum += dt; const goal = this.afloat ? mad(s.p, s.d, 0.09 * Math.sin(this.hum * 1.1)) : s.p;
    this.pos = mix3(this.pos, goal, damp(9, dt)); if (len(sub(this.pos, goal)) < 1e-4) this.pos = goal; this.vel = [0, 0, 0]; this.nav = ease(this.nav, s.fr, damp(7, dt), 2.4 * dt); this.bank = mix(this.bank, 0, damp(7, dt)); this.gear = clamp(this.gear + (this.afloat ? -dt : dt) / 1.3, 0, 1); this.alt = 0; this.throttle = 0; this.boost = mix(this.boost, 0, damp(5, dt)); this.pulse = 0; this.canPulse = false; this.heat = mix(this.heat, 0, damp(1, dt)); this.shake = mix(this.shake, 0, damp(6, dt)); this.show(); this.speed = 0;
    const go = i.move[1] > 0.5 || i.up > 0.5; if (!go) this.ready = true; else if (this.ready) this.takeoff();
  }
  slice(h, i) {
    const w = this.world, b = this.body, up = w.dir(b, this.pos), alt = altitude(b, this.pos), low = alt < 14000 || b.gas, fl = low ? this.floor(b, up) : 0, clear = alt - fl; let v = this.vel, N = this.nav; const sp = len(v), F = FLY; let L = this.landing; this.alt = alt - (b.gas ? 0 : low ? fl : lid(w, b, up));
    // look along the path for rising ground: how fast must we climb to stay above it?
    const margin = F.margin + Math.min(40, sp * 0.035); let need = -1e9, ahead = clear; if (low) for (const t of [0.25, 0.6, 1.2, 2.4]) { const p = mad(this.pos, v, t), d = w.dir(b, p), g = this.floor(b, d), bend = altitude(b, mad(p, up, -dot(v, up) * t)) - alt; need = Math.max(need, (g + margin - alt - bend) / t); if (t < 2) ahead = Math.min(ahead, altitude(b, p) - g); }
    if (!low) need = (margin - clear) / 0.6; if (this.over > 0) need = Math.max(need, this.over * 1.3);
    // ---- speed for this height
    const room = Math.max(0, Math.min(clear, Math.max(ahead, clear * 0.12))), cap0 = Math.min(F.space, F.hover + room / F.thin); this.cap = mix(this.cap, cap0, damp(cap0 < this.cap ? 9 : 1.6, h)); const cap = this.cap;
    const press = i.move[1], back = press < -0.1 && this.throttle <= 0.001; if (press > 0.1) this.throttle = Math.min(1, this.throttle + press * 0.85 * h); else if (press < -0.1) this.throttle = Math.max(0, this.throttle + press * 1.1 * h); if (i.brake) this.throttle = Math.max(0, this.throttle - 3.5 * h); if (i.boost && !L && this.throttle < 0.35) this.throttle = Math.min(0.35, this.throttle + 1.4 * h); this.boost = mix(this.boost, i.boost && !L && !i.brake ? 1 : 0, damp(i.boost ? 2.6 : 1.8, h)); if (this.boost < 1e-3) this.boost = 0;
    const thin = b.atm ? Math.exp(-Math.max(0, alt) / (b.atm.HR * 1.3)) : 0, air = b.atm ? ss(b.atm.H * 1.05, b.atm.H * 0.45, alt) : ss(30000, 6000, alt);
    if (L && (press > 0.5 || i.up > 0.5 || i.boost)) { this.cancel += h; if (this.cancel > 0.22) { this.landing = L = null; this.cancel = 0; } } else this.cancel = 0;

    // ---- turning
    const pt = this.pulse, most = F.turn * mix(1, 0.62, sat(sp / 30000)) * mix(1, 0.4, pt); for (const k of [0, 1]) { const to = L ? 0 : clamp(this.q[k] * 6.5, -most, most); this.w[k] = mix(this.w[k], to, damp(26, h)); const a = this.w[k] * h; this.q[k] = L ? this.q[k] * Math.exp(-6 * h) : this.q[k] - a; }
    N = spin(N, N.u, -this.w[0] * h - (L ? 0 : i.move[0] * 0.12 * h * (1 - pt))); N = spin(N, N.r, this.w[1] * h); this.wr = mix(this.wr, L ? 0 : i.roll * 1.9, damp(7, h)); N = spin(N, N.f, this.wr * h); if (Math.abs(i.roll) > 0.05) this.free = 1; else this.free = Math.max(0, this.free - h / 0.9);
    const steepness = Math.sqrt(Math.max(0, 1 - dot(N.f, up) ** 2)); if (air > 0 && steepness > 0.05) { const u = norm(mad(up, N.f, -dot(up, N.f))), a = Math.atan2(dot(cross(N.u, u), N.f), dot(N.u, u)); N = spin(N, N.f, clamp(a, -0.7, 0.7) * damp(2.4 * air * (1 - this.free) * ss(0.05, 0.45, steepness) * (0.5 + 0.5 * ss(4000, 200, clear)), h)); }
    // the nose lifts by itself when the ground is close
    const along = dot(v, N.f), near = low && !L ? ss(140 + sp * 1.6, 15 + sp * 0.25, Math.min(clear, ahead)) : 0; if (near > 0 && (this.throttle > 0.02 || sp > 25)) { const want = clamp(need / Math.max(40, along), -0.55, 0.6), s = dot(N.f, up); if (s < want) { const k = Math.min((Math.asin(clamp(want, -1, 1)) - Math.asin(clamp(s, -1, 1))) * damp(2.6 * near, h), 1.6 * h), ax = level(cross(N.f, up), N.f, N.r); N = spin(N, ax, k); this.eased += k; } }
    if (Math.abs(this.q[1]) > 0.02 || L) this.eased = 0; else if (this.eased > 1e-4) { const k = this.eased * damp(0.75 * (1 - near), h); N = spin(N, level(cross(N.f, up), N.f, N.r), -k); this.eased -= k; } // and drops back once it has passed
    this.nav = N; this.bank = mix(this.bank, clamp(this.w[0] * 0.72 + (L ? 0 : i.move[0] * 0.3), -0.95, 0.95) * (1 - 0.5 * pt), damp(4.2, h));

    if (this.pulseStep(h, i, b, alt, cap)) return;

    // ---- velocity
    let to; if (L) to = this.approach(h, b, alt, clear, need, up); else {
      const thr = back ? -0.22 * -press : this.throttle, side = F.strafe + Math.min(3500, 0.2 * (cap - F.hover)); to = mul(N.f, thr * cap * (1 + F.boost * this.boost)); to = mad(to, N.r, i.move[0] * side); to = mad(to, air > 0.5 ? up : N.u, (i.up - i.down) * (F.lift + Math.min(2500, 0.14 * (cap - F.hover))));
      if (this.rising > 0) { this.rising = Math.max(0, this.rising - h / 1.7); to = mad(to, up, 11 * ss(0, 0.35, this.rising)); } const z = dot(to, up); if (z < need) to = mad(to, up, Math.min(need, Math.max(70, sp * 1.3)) - z);
    }
    const df = mad(v, N.f, -along), tf = dot(to, N.f), grip = L ? 5 : mix(1.5, 2.8, Math.max(thin, near)); let a = along + (tf - along) * damp(L ? 5 : tf > along ? 1.25 : 1.9 + thin * 0.8, h), s = add(df, mul(sub(mad(to, N.f, -tf), df), damp(grip, h))); v = mad(s, N.f, a); if (!L && (near > 0 || clear < margin * 2)) { const z = dot(v, up); if (z < need) v = mad(v, up, (Math.min(need, Math.max(70, sp * 1.3)) - z) * damp(7, h)); }
    if (!L && dot(this.side, this.side) > 0.5) { const z = dot(v, this.side); if (z < 9) v = mad(v, this.side, (9 - z) * damp(7, h)); }
    // ---- move; the hull rests on a cushion and never touches down by accident
    if (L) this.cush = Math.min(F.hull, clear); else this.cush = Math.min(F.hull, Math.max(this.cush, Math.min(F.hull, clear)) + 2.2 * h); // the cushion fills gently after a start
    let p = mad(this.pos, v, h); if (low || altitude(b, p) < 14000) { let d = w.dir(b, p), g = this.floor(b, d), c = altitude(b, p) - g; const keep = L ? (L.water ? this.rest + 0.5 : this.rest * 0.9) : this.cush;
      if (!b.gas && c < keep - 1 - sp * h * 2 && clear > keep - 1) { // a cliff: slide along it and rise, never jump on top of it
        const n = wallNormal(w, b, up, alt - keep, 5) || mul(level(v, up, N.f), -1), hit = Math.max(0, -dot(v, n)); v = mad(v, n, hit); if (hit > 6) this.scrape(0.3 + hit * 0.006); v = mad(v, up, Math.max(0, 24 - dot(v, up)) * damp(9, h)); p = mad(this.pos, v, h); d = w.dir(b, p); g = this.floor(b, d); c = altitude(b, p) - g; if (c < keep - 1 - sp * h * 2) { v = mul(up, Math.max(24, dot(v, up))); p = mad(this.pos, v, h); d = w.dir(b, p); g = this.floor(b, d); c = altitude(b, p) - g; }
      }
      if (c < keep) { const n = b.gas ? d : lidNormal(w, b, d, 3), hit = -dot(v, n); p = mad(p, d, keep - c); if (hit > 0) v = mad(v, n, hit * 1.02); if (hit > 5 && !L) this.scrape(0.35 + hit * 0.01); } }
    this.pos = p; this.vel = v;
    if (L && this.touch(h, b)) return;
    this.gear = clamp(this.gear + (L && !L.water && L.near < 120 ? 1 : -1) * h / 1.5, 0, 1);
    const hot = sat(((sp - 700) / 2600) ** 2 * Math.sqrt(thin) * 1.1) * (sp > 700 ? 1 : 0) * (b.atm ? ss(b.atm.H * 1.25, b.atm.H * 0.75, alt) : 0); this.heat = mix(this.heat, hot, damp(1.8, h)); this.shake = mix(this.shake, sat(this.heat * 0.5 + this.boost * 0.16 * this.throttle * (0.3 + 0.7 * thin) + near * sat(sp / 260) * 0.14), damp(5, h));
  }
  scrape(k) { if (this.scr <= 0) { this.scr = 0.5; this.shake = Math.min(1, this.shake + k); this.events.push('scrape'); } }
  // ---- landing: glide over the spot, come down along a soft curve, settle on the ground's own slope
  approach(h, b, alt, clear, need, up) {
    const L = this.landing, e = sub(L.p, this.pos), z = dot(e, up), eh = mad(e, up, -z), far = len(eh), dir = far > 1e-6 ? mul(eh, 1 / far) : [0, 0, 0]; L.t += h; L.near = far + Math.max(0, -z); const over = far > 5 ? 7 + Math.min(far * 0.45, 260) : 7 * ss(0.4, 5, far), gz = z + over; let vz = clamp(gz * 0.95, -190, 70); vz = Math.max(vz, -0.75 - 0.7 * Math.max(0, -z)); if (far < 1.2) vz = Math.min(vz, -0.55); if (far > 9 && vz < need * 0.9) vz = Math.min(need * 0.9, 90); const vh = Math.min(far * 0.95, 210);
    const u = norm(mix3(up, L.n, ss(9, 0.5, -z) * ss(6, 1, far))), Fw = level(L.fr.f, u, this.nav.f), t = frame(Fw, u); this.nav = ease(this.nav, t, damp(mix(1.3, 3.2, ss(20, 2, L.near)), h), 1.7 * h); this.throttle = mix(this.throttle, 0, damp(3, h)); return mad(mul(dir, vh), up, vz);
  }
  touch(h, b) {
    const L = this.landing, d = this.world.dir(b, L.p), e = sub(this.pos, L.p), z = dot(e, d), far = len(mad(e, d, -z)); const down = z < 0.05 && far < 0.35; if (!down) { if (L.t > 60) this.landing = null; else if (L.t < 45 || len(e) > 1.5) return false; if (!this.landing) return false; } // held up for a minute: give the wheel back
    this.landing = null; this.landed = true; this.afloat = L.water; this.berth = L; this.vel = [0, 0, 0]; this.speed = 0; this.throttle = 0; this.alt = 0; this.ready = false; this.hum = 0; this.shake = Math.max(this.shake, L.water ? 0.05 : 0.22); this.c.oy = this.c.op = 0; this.events.push('land'); return true;
  }
  // ---- pulse drive. Returns true while it carries the ship.
  gate(b) { return b.atm ? b.atm.H * 1.25 : 25000; }
  pulseStep(h, i, b, alt, cap) {
    const F = FLY, w = this.world, N = this.nav; let limit = Infinity, open = !this.landing, aim = null, ac = -1, blockedBy = null;
    for (const q of w.sys.bodies) {
      const v = sub(q.pos, this.pos), D = len(v) || 1, al = D - q.R, c = dot(v, N.f) / D, g = this.gate(q), exit = Math.max(g * 1.15, q.R * (q.gas ? 0.4 : 0.75)); if (al < g) open = false;
      const miss = D * Math.sqrt(Math.max(0, 1 - c * c)) - q.R, on = sat((c + 0.02) / 0.1) * (1 - ss(exit * 0.7, exit * 2, miss)); if (on > 0) { const l = Math.max(0, al - exit) / F.ease / on; if (l < limit) { limit = l; blockedBy = q; } }
      const size = Math.asin(Math.min(1, q.R / D)), off = Math.acos(clamp(c, -1, 1)) - size; if (off < 0.16 && c > ac && al > exit * 0.6) { ac = c; aim = { q, D, al, v, off, exit }; }
    }
    this.target = aim ? aim.q : null; const slow = limit < cap * 1.05; this.canPulse = open && !slow; const go = i.pulse && !this.hold && (this.pulsing ? open : this.canPulse); if (!i.pulse) this.hold = false;
    if (go && !this.pulsing) { this.pulsing = true; this.events.push('pulse-on'); this.vmax = F.longHaul && aim ? Math.max(F.pulse, (aim.al - aim.exit) / F.trip) : F.pulse; }
    if (this.pulsing && (!go || slow)) { this.pulsing = false; if (slow) { this.hold = i.pulse; this.arrived = blockedBy; } this.events.push('pulse-off'); }
    this.pulse = clamp(this.pulse + (this.pulsing ? h / F.ramp : -h / 1.1), 0, 1); const run = dot(this.vel, N.f); this.eta = aim ? Math.max(0, aim.al - aim.exit) / Math.max(run, 1) : 0; if (!this.pulsing && (this.pulse <= 0 || len(this.vel) <= cap * 1.1)) return false;
    // a light hand on the wheel: drift towards the world being pointed at
    if (this.pulsing && aim && this.idle > 0.35) { const to = mul(aim.v, 1 / aim.D), ax = cross(N.f, to), s = len(ax); if (s > 1e-7) this.nav = spin(N, mul(ax, 1 / s), Math.min(Math.asin(Math.min(1, s)) * damp(0.8, h), 0.09 * h)); }
    const goal = F.longHaul && aim ? Math.max(F.pulse, Math.min(this.vmax, (aim.al + 1) / 2)) : F.pulse; const e = this.pulse * this.pulse * (3 - 2 * this.pulse), start = Math.max(cap, 1500), want = this.pulsing ? Math.min(start * Math.pow(goal / start, e), Math.max(limit, cap)) : Math.max(this.throttle, 0.02) * cap;
    const f = this.nav.f, al = dot(this.vel, f), side = mul(mad(this.vel, f, -al), Math.exp(-3.5 * h)), nv = al + (want - al) * damp(this.pulsing ? 6 : 2.4, h); this.vel = mad(side, f, nv); this.pos = mad(this.pos, this.vel, h); this.gear = Math.max(0, this.gear - h); this.heat = mix(this.heat, 0, damp(2, h)); this.shake = mix(this.shake, 0.1 + 0.5 * this.pulse * (1 - this.pulse) * 2 + 0.06 * this.pulse, damp(4, h)); this.rising = 0;
    for (const q of w.sys.bodies) { const a = altitude(q, this.pos), g = this.gate(q); if (a < g) this.pos = w.at(q, w.dir(q, this.pos), g); } return true;
  }

  // ---------- pictures ----------
  at(p) { const F = this.fr; return mad(mad(mad(this.pos, F.r, p[0]), F.u, p[1]), F.f, -p[2]); }
  draw(dt) {
    const R = this.R, b = this.body; if (!R || !R.bodies || !b) return; const F = this.fr, power = this.landed ? 0 : sat(0.3 + 0.5 * this.throttle + 0.35 * this.boost + this.pulse * 0.5 + (this.landing || this.rising ? 0.2 : 0)); this.power = mix(this.power || 0, power, damp(4, frameTime(dt))); const k = this.power, att = !this.landed && this.speed > 1 ? 1 : 0, glow = 0.25 + 0.85 * k + 0.6 * this.pulse;
    if (this.m) { R.bodies.push({ m: this.m.hull, f: F, p: this.pos, s: 1, glow, panel: 0, att }); if (this.m.glass && R.fineProps) R.bodies.push({ m: this.m.glass, f: F, p: this.pos, s: 1, glow: 0, att, noShadow: true }); if (this.gear > 0.02) { const g = ss(0, 1, this.gear) * this.legs; R.bodies.push({ m: this.m.gear, f: { r: F.r, u: mul(F.u, g), f: F.f }, p: this.pos, s: 1, glow, att }); } }
    if (!R.beams || !R.lights) return; const T = this.t, w = this.world, up = w.dir(b, this.pos), sun = w.s0 ? w.sun() : up, day = ss(-0.12, 0.12, dot(up, sun)), back = mul(F.f, -1), beam = (a, q, w0, w1, c, m) => R.beams.push({ a, b: q, w: [w0, w1], c, m });
    if (k > 0.02) { // engines
      const cool = mix3([0.35, 0.8, 1], [1, 0.72, 0.4], this.boost * (1 - this.pulse)), len0 = 1.1 + 3.6 * this.throttle + 4 * this.boost + 5 * this.pulse; for (const [j, e] of this.engines.entries()) { const a = this.at(e), n = 0.9 + 0.1 * Math.sin(T * 57 + j * 2); const w0 = j === 2 ? 0.34 : 0.2, L = len0 * n * (j === 2 ? 1 : 0.72); beam(a, mad(a, back, L), w0, w0 * (1.35 + 0.5 * this.boost), [...cool, 5.5 * k], 1); beam(a, mad(a, back, L * 0.45), w0 * 0.55, w0 * 0.4, [0.95, 0.97, 1, 8 * k], 1); }
      const H = this.halo, n = 8; if (this.boost + this.pulse > 0.03) for (let j = 0; j < n; j++) { const a = (j / (n - 1) * 2 - 1) * this.open, q = this.at([H.at[0] + Math.sin(a) * H.r, H.at[1] + Math.cos(a) * H.r, H.at[2] + 0.2]), g = Math.max(this.boost * 0.35, this.pulse); beam(q, mad(q, back, (2 + 7 * g) * (0.8 + 0.2 * Math.sin(T * 31 + j * 1.7))), 0.1, 0.05, [0.4, 0.85, 1, 2.6 * g], 1); } R.lights.push({ p: this.at([0, 0, 5.4]), r: 22 + 12 * this.boost, c: mul(cool, 9 * k + 14 * this.pulse) });
    }
    const alt = this.alt, thick = b.atm ? Math.exp(-Math.max(0, altitude(b, this.pos)) / b.atm.HR) : 0, air = mul(this.vel, -1 / Math.max(1, this.speed)), trail = !this.landed ? thick * day * ss(70, 260, this.speed) * (0.15 + 0.85 * sat(Math.abs(this.bank) * 1.6 + this.boost * 0.5)) : 0; if (trail > 0.02) for (const q of this.tips) { const a = this.at(q); beam(a, mad(a, air, 11 + 7 * trail), 0.06, 0.24, [0.85, 0.93, 1, 0.9 * trail], 0); }
    if (this.heat > 0.02) { // a cone of hot air streaming back from the nose
      const h = Math.min(1, 1.25 * Math.pow(this.heat, 0.65)), n = 11, tip = this.at([0, -0.18, -9.1]), dirt = mad(air, F.f, -0.6), bk = norm(dirt); for (let j = 0; j < n; j++) { const a = j / n * TAU + 0.3, o = add(mul(F.r, Math.cos(a)), mul(F.u, Math.sin(a))), L = (21 + 4 * Math.sin(T * 23 + j * 2.4)) * (0.6 + 0.4 * h); beam(mad(tip, o, 0.12), mad(mad(tip, bk, L), o, 4.6 + 0.6 * Math.sin(T * 17 + j)), 0.03, 1.7, [1, 0.4 + 0.12 * (j % 2), 0.13, 2.6 * h], 1); }
      for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + T * 0.4, o = add(mul(F.r, Math.cos(a)), mul(F.u, Math.sin(a))), r = 6.5 + 1.6 * Math.sin(T * 19 + j * 2.9); beam(mad(this.at([0, -0.1, -4.5]), o, 0.4), mad(mad(this.at([0, -0.1, -4.5]), o, r), bk, 5), 0.45, 2.2, [1, 0.33, 0.1, 7 * h], 1); } // the glow seen around the hull from behind
      for (const q of this.tips) { const a = this.at([q[0], q[1], q[2] - 1.4]), n = 0.85 + 0.15 * Math.sin(T * 41 + q[0]); beam(a, mad(a, air, (7 + 9 * h) * n), 0.12, 0.5, [1, 0.45, 0.16, 5 * h], 1); beam(a, mad(a, air, 4 * n), 0.09, 0.16, [1, 0.8, 0.5, 6 * h], 1); }
      beam(tip, mad(tip, bk, 4.5), 0.03, 0.8, [1, 0.72, 0.42, 3.2 * h], 1); R.lights.push({ p: mad(tip, F.u, 1.2), r: 20, c: [18 * h, 6.5 * h, 1.8 * h] });
    }
    if (this.cockpit && !this.landed) R.lights.push({ p: this.at([0, EYE[1] - 0.12, EYE[2] - 0.35]), r: 1.7, c: mul([0.5, 0.42, 0.3], 0.35 + 0.65 * day) });
    if (b.gas || alt > 90) return;
    // near the ground: lamps, and dust or spray thrown outwards
    const wash = this.landed ? 0 : ss(30, 5, alt) * sat(0.35 + k), d = w.dir(b, this.pos), wet = b.sea && w.height(b, d) <= 0, g = w.at(b, d, lid(w, b, d)); this.dust = mix(this.dust || 0, wash, damp(3, frameTime(dt)));
    if (this.dust > 0.02 && !(b.sea === 2 && wet)) {
      const e1 = level(F.f, d), e2 = cross(e1, d), P = b.pal || {}, col = wet ? [0.8, 0.95, 1] : mix3(P.sand || [0.6, 0.5, 0.4], [0.9, 0.85, 0.8], 0.35), br = (0.04 + 0.96 * day) * this.dust, ray = a => add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), rate = wet ? 0.95 : 0.7;
      const puff = (c, o, L, wd, q) => { beam(c, mad(c, o, L), wd, wd * 0.45, [...col, q], 0); beam(c, mad(c, o, -L), wd, wd * 0.45, [...col, q], 0); }; // two halves back to back, so neither end shows an edge
      for (let j = 0; j < 11; j++) { const v = T * rate + j * 0.618, life = v % 1, o = ray(j / 11 * TAU + Math.floor(v) * 2.4), rise = norm(mad(o, d, wet ? 0.45 : 0.7)); puff(mad(mad(g, o, 2.6 + life * 7), d, 1.1 + life * (wet ? 1.7 : 2.2)), rise, 1.3 + life * 2.2, 0.8 + life * 1.8, br * (wet ? 0.34 : 0.42) * Math.sin(Math.PI * life)); }
      if (wet) { const life = (T * 0.5) % 1, r = 2.5 + life * 10, n = 16, w = 0.5 + life * 0.8; for (let j = 0; j < n; j++) { const an = (j + 0.35 * Math.sin(j * 5.1)) / n * TAU, o = ray(an); puff(mad(mad(g, o, r * (1 + 0.07 * Math.sin(j * 3.7))), d, w * 0.95), cross(o, d), r * 0.42, w, br * (0.12 + 0.05 * Math.sin(j * 2.3)) * Math.sin(Math.PI * Math.sqrt(life))); } }
    }
    const lamp = (1 - 0.8 * day) * (this.landed ? 0.55 : ss(80, 25, alt)); if (lamp > 0.03) R.lights.push({ p: this.at([LAMP[0], LAMP[1] - 0.7, LAMP[2]]), r: 24, c: [7 * lamp, 6.2 * lamp, 4.8 * lamp] });
  }

  // ---------- camera ----------
  camera(cam, dt) {
    if (!cam || !this.body) return; dt = frameTime(dt); const c = this.c, w = this.world, b = this.body, N = this.nav, up = w.dir(b, this.pos), k = r => damp(r, dt), sit = this.landed || (this.landing && this.landing.near < 14) ? 1 : 0;
    c.f = ease(c.f, N, k(7), 3 * dt); if (!finite(c.f.f) || !finite(c.f.u)) c.f = N; c.bank = mix(c.bank, this.bank, k(2.8)); c.go = this.landed ? 0 : Math.min(1, c.go + dt / 1.2); if (!this.landed) { c.oy -= Math.round(c.oy / TAU) * TAU; const back = 1.9 * c.go * dt; c.oy -= clamp(c.oy * k(2.4), -back, back); c.op = mix(c.op, 0, k(2 * c.go)); } c.orbit = mix(c.orbit, sit, k(sit ? 1.6 : 1.6 * c.go * (1 - 0.85 * sat(Math.abs(c.oy))))); // after a takeoff the view swings home without a whip
    const fast = sat(this.speed / 260); c.d = mix(c.d, 12.6 + 2.2 * fast * this.throttle + 3.4 * this.boost + 3 * this.pulse - 0.6 * c.orbit, k(2.6)); c.fov = mix(c.fov, 1.05 + 0.05 * fast + 0.15 * this.boost + 0.34 * this.pulse + 0.06 * this.heat, k(3)); const T = this.t, s = this.shake, n = (a, q) => Math.sin(T * a + q) * 0.6 + Math.sin(T * a * 1.73 + q * 2.1) * 0.4;
    if (this.cockpit && !this.landed) { const F = this.fr, a = s * 0.006, f = frame(mad(mad(F.f, F.r, a * n(71, 1)), F.u, a * n(83, 2)), F.u), p = mad(mad(this.at(EYE), F.u, s * 0.02 * n(67, 0)), F.r, s * 0.014 * n(59, 3)); cam.pos = p; cam.f = f; cam.fov = c.fov + 0.12; return; }
    let F = Math.abs(c.bank) > 1e-5 ? frameRot(c.f, c.f.f, c.bank * 0.3) : c.f; // the horizon follows only part of the roll
    if (c.orbit > 0.001) { const base = level(this.landed ? this.fr.f : N.f, up), g = rotAxis(base, up, -c.oy - 0.55 * c.orbit), r = norm(cross(g, up)), O = frame(rotAxis(g, r, c.op - 0.17), up); F = ease(F, O, ss(0, 1, c.orbit)); }
    F = c.view = c.view && finite(c.view.f) ? ease(c.view, F, 1, 3.2 * dt) : F; // whatever moves the view, it never whips
    const slip = mad(this.vel, N.f, -dot(this.vel, N.f)), sl = len(slip), lagTo = sl > 0.01 ? mul(slip, -Math.min(1.5, sl * 0.02) / sl) : [0, 0, 0]; c.slip = mix3(c.slip, lagTo, k(3));
    let p = add(mad(mad(this.pos, F.f, -c.d), F.u, 3.3 - 0.9 * c.orbit), c.slip); p = mad(mad(p, F.r, s * 0.13 * n(61, 0)), F.u, s * 0.13 * n(73, 1.3));
    if (!b.gas && altitude(b, p) < 14000) { let lift = 0, cut = 1, t0 = 0.55; for (const t of [0.4, 0.55, 0.7, 0.85, 1]) { const q = mix3(this.pos, p, t), g = altitude(b, q) - lid(w, b, w.dir(b, q)), l = (1.4 * t + 0.2 - g) / t; if (l > 6) { cut = t0; break; } lift = Math.max(lift, l); t0 = Math.max(0.55, t); } if (c.fresh) { c.fresh = false; c.near = cut; c.lift = Math.max(0, lift); } c.near = cut < c.near ? mix(c.near, cut, k(24)) : mix(c.near, cut, k(1.6)); p = mix3(this.pos, p, c.near); // a cliff behind brings the camera closer
      c.lift = lift > c.lift ? mix(c.lift, lift, k(14)) : mix(c.lift, Math.max(0, lift), k(2.5)); p = mad(p, up, c.lift); const d = w.dir(b, p), g = altitude(b, p) - lid(w, b, d); if (g < 1) p = mad(p, d, 1 - g); } else c.lift = 0;
    const look = norm(mad(F.f, F.u, -0.075 + 0.045 * c.orbit - c.lift / Math.max(8, c.d) * 0.8)); cam.pos = p; cam.f = frame(mad(look, F.r, s * 0.004 * n(67, 2)), F.u); cam.fov = c.fov;
  }
}
