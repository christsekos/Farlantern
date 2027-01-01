// What happens at the ring of the dark star: the last warden, the seven flames given back, and the light given at the end.
// action.js asks here instead of running a siege when the traveller stands on that world. Everything is counted in slices, like every other fight.
//
//   wait    nobody is here yet. Whoever walks into the ring wakes it.
//   one     the warden is very large and wears seven borrowed shapes. Its guard breaks, it sinks for SUNK seconds, and one flame can be given to an empty lantern.
//           That flame is gone for the fight, and with it the shape the warden had borrowed from its world.
//   two     nothing is left to give. It is hardly taller than the traveller, who has the powers of the first evening. The lanterns that burn help; it puts them out.
//   gift    it lies there, small. The traveller gives the light itself.
//   over    the star takes light: ending.js.
//   quiet   after the end. Holding E in the middle begins it again.
import { TAU, clamp, sat, ss, mix, damp, add, sub, mul, mad, dot, cross, len, dist, norm, anyPerp, frame } from './math.js';
import { FLAMES, KINDS } from './flames/index.js';
import { RING } from './darkstar.js';
import { flare, halo, strand } from './flames/common.js';
import { level, tang } from './wardens/common.js';

export const DARKFIGHT = { near: 24, far: 130, guard: 11, last: 30, armor: 0.14, force: 1.25, sunk: 6, hold: 0.9, heal: 10, wake: 60, out: 6.5, cool: 12, pause: 7, help: 8.5, knot: 25 };
const C = DARKFIGHT;

export class Course {
  constructor(A, b, ended = false) { this.A = A; this.b = b; this.H = b.heart; this.given = new Set(); this.mode = 'wait'; this.e = null; this.t = 0; this.keep = 0; this.drawn = 0; this.shows = []; this.told = {}; this.L = { id: 'dark', p: b.heart.p, d: b.heart.d, h: 0, name: '' }; for (const L of b.seven) Object.assign(L, { lit: false, glow: 0, out: 0, cool: 0, t: 0 }); this.ended = ended; if (ended) this.quiet(); }
  quiet() { this.mode = 'quiet'; this.e = null; for (const L of this.b.seven) { this.given.add(L.kind); L.lit = true; L.out = 0; } }
  // The flames the traveller still has here.
  left(own) { return this.mode === 'quiet' || this.mode === 'over' ? own : own.filter(k => !this.given.has(k)); }
  get fighting() { return this.mode === 'one' || this.mode === 'two'; }
  get size() { return this.mode === 'gift' || this.mode === 'over' ? 3.1 : this.mode === 'two' ? 2.3 : mix(16.5, 4.2, this.given.size / 7); }
  // ---- the turns of it
  rise(off) {
    const A = this.A, H = this.H; A.list.length = A.queue.length = A.zones.length = 0; const e = (this.e = A.spawn('warden', H.d, { siege: true })); if (!e) return; this.mode = off ? (this.given.size < 7 ? 'one' : 'gift') : this.given.size < 7 ? 'one' : 'two'; this.t = 0; this.arm(e);
    if (off) { A.hold = null; e.state = 'still'; e.dissolve = 0; return; } A.hold = { L: this.L, level: 5, S: { T: 1e9, waves: [], dmg: 8, hp: 3, wind: 1, most: 1, gap: 1, warden: true }, T: 1e9, k: 0, i: 0, n: 1, t: 0, lull: 0, did: {}, warden: e, dark: true }; if (A.me.light < C.wake) A.gain(C.wake - A.me.light); A.say('sound', { name: 'warden' }); A.say('dark', { what: this.mode });
  }
  arm(e) { const g = this.given.size, k = this.A.setting === 'light' ? 0.7 : 1; e.course = this; e.armor = C.armor; e.force = C.force; e.hp = e.max = (g < 7 ? C.guard : C.last) * k; e.hurt = 0; e.given = this.given; e.size = this.size; e.stage = this.mode === 'two' ? 1 : g > 4 ? 2 : g > 1 ? 1 : 0; e.ready = 1.1; }
  // Its guard is broken (hp at nothing).
  broke(e) { const A = this.A; A.zones.length = 0; e.wind = e.strike = 0; e.t = 0; e.slowT = 0; if (this.mode === 'one') { e.state = 'sunk'; this.left6 = C.sunk; A.say('sound', { name: 'slam', gain: 0.8 }); A.say('slam', { pos: [...e.pos], r: 7 }); } else this.fell(e); }
  fell(e) { const A = this.A; this.mode = 'gift'; this.t = 0; A.hold = null; e.state = 'still'; e.t = 0; e.hp = e.max; e.hurt = 0; A.say('sound', { name: 'wake' }); for (const L of this.b.seven) L.out = Math.min(L.out, 1.5); }
  give(L) {
    const A = this.A, e = this.e; if (L.lit || !e) return; L.lit = true; L.t = 0; L.out = 0; this.given.add(L.kind); this.keep = 0; A.taught.give = 1; A.say('sound', { name: 'lantern' }); A.say('given', { kind: L.kind, pos: mad(L.p, L.d, RING.solid * 2.4), left: 7 - this.given.size }); if (!A.off) A.gain(C.heal);
    if (this.given.size === 7) { if (A.off) this.fell(e); else { this.mode = 'two'; e.state = 'shed'; e.t = 0; this.arm(e); A.say('dark', { what: 'two' }); } } else if (!A.off) { e.state = 'shed'; e.t = 0.9; this.arm(e); } else this.arm(e);
  }
  // The traveller fell. What was given stays given.
  lost() { if (this.fighting) { this.mode = 'wait'; this.e = null; } this.keep = this.drawn = 0; }
  leave() { const A = this.A; if (this.e) A.leave(this.e); this.e = null; A.hold = null; A.zones.length = 0; this.mode = 'wait'; this.keep = this.drawn = 0; A.say('dark', { what: 'left' }); }
  place() { const H = this.H, d = norm(mad(H.d, H.ahead, -(RING.r + 9) / this.b.R)); return { d, f: level(H.ahead, d), lantern: null, ship: null, dark: true }; }

  // ---- one slice
  step(h) {
    const A = this.A, m = A.me, e = this.e, H = this.H, d = dist(m.foot, H.p), on = m.mode === 'foot' || m.mode === 'ride'; this.t += h; this.keep = Math.max(0, this.keep - h);
    for (const L of this.b.seven) { L.t += h; L.cool = Math.max(0, L.cool - h); L.out = Math.max(0, L.out - h); L.glow = mix(L.glow, L.lit && L.out <= 0 ? 1 : 0, damp(L.lit && L.out <= 0 ? 1.8 : 6, h)); } for (let i = this.shows.length - 1; i >= 0; i--) if ((this.shows[i].t += h) > 1.1) this.shows.splice(i, 1);
    if (A.down) return; if (this.mode === 'wait') { if (on && d < C.near && m.off < 3) this.rise(A.off); return; } if (this.mode === 'quiet' || this.mode === 'over') return;
    if (!e || e.gone || !A.list.includes(e)) { if (A.off && e) A.list.push(e); else { this.e = null; A.hold = null; this.mode = 'wait'; return; } } if (A.off && this.fighting && e.state !== 'still') { A.hold = null; A.zones.length = 0; e.state = 'still'; e.wind = e.strike = 0; if (this.mode === 'two') this.fell(e); } else if (!A.off && this.mode === 'one' && e.state === 'still') { A.list.length = 0; this.rise(false); return; }
    if (d > C.far || !on && this.mode !== 'gift') { this.leave(); return; }
    if (this.keep > 0) A.mercy = Math.max(A.mercy, 0.3); // nothing hurts whoever gives
    if (e.state === 'sunk') { if (this.keep <= 0) this.left6 -= h; if (this.left6 <= 0) { e.state = 'shed'; e.t = 1.2; e.hp = e.max * 0.6; e.hurt = 0.4; } }
    if (this.mode === 'two') this.help(e, h);
    if (this.fighting && !A.off && m.light < 30) { const L = this.b.seven.find(L => L.lit && L.out <= 0 && dist(L.p, m.foot) < 6); if (L && (this.warmT = (this.warmT || 0) + h) > 0.7) { this.warmT = 0; A.gain(1); } } // a lantern that burns warms whoever has little
    if (this.mode === 'gift') this.giving(h);
  }
  // A burning lantern acts when the warden comes too near. Each in the way of its own world; all of them leave it open for a moment.
  help(e, h) {
    const A = this.A; if ((this.helpT = (this.helpT || 0) - h) > 0 || e.state === 'stun' || e.state === 'shed' || e.state === 'rise' || e.state === 'rest') return; for (const L of this.b.seven) {
      if (!L.lit || L.out > 0 || L.cool > 0 || dist(L.p, e.pos) > C.help) continue; L.cool = C.cool; this.helpT = C.pause; const v = level(sub(e.pos, L.p), e.up, e.f), k = L.kind; A.zones.length = 0; e.state = 'stun'; e.t = 0; e.wind = e.strike = 0; e.stunT = { verdant: 2.6, barren: 2.1 }[k] || 1.6; A.taught.lamps = 1;
      if (k === 'ember' || k === 'archipelago') e.vel = add(e.vel, mul(v, 9)); if (k === 'barren') e.vel = add(e.vel, mul(v, -7)); if (k === 'glacial') { e.slowT = 7; e.slowK = 0.5; } if (k === 'lumen') for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, x = anyPerp(e.up), y = cross(e.up, x); A.drop({ p: mad(mad(mad(L.p, v, 4), x, Math.cos(a) * 2), y, Math.sin(a) * 2), T: 9, light: 3, col: L.col }); } if (k === 'dune') A.hurt(e, 1.2, L.p, 0);
      this.shows.push({ L, t: 0 }); A.say('sound', { name: 'foes', gain: 0.8 }); A.say('helped', { kind: k, pos: [...e.pos] }); return;
    }
  }
  // All the light flows out while E is held, and back while it is not.
  giving(h) {
    const A = this.A, m = A.me, e = this.e, all = m.light + this.drawn; if (this.keep > 0) { const q = Math.min(m.light, Math.max(all / 5, 8) * h); this.drawn += q; A.gain(-q); if (m.light <= 0.05) { A.gain(-m.light); this.mode = 'over'; this.t = 0; A.say('dark', { what: 'over' }); } } else if (this.drawn > 0) { const q = Math.min(this.drawn, 40 * h); this.drawn -= q; A.gain(q); }
    e.fill = all > 0 ? this.drawn / all : 0;
    // the animal that came along walks over and lies down beside it
    if (A.fauna?.list && (this.palT = (this.palT || 0) - h) <= 0) { this.palT = 0.25; const a = A.fauna.list.find(a => a.friend && dist(a.pos, e.pos) < 160 && a.ai); if (a) { const R = 1.7 + (a.ai.r || 1), v = level(sub(a.pos, e.pos), e.up, e.f); if (dist(a.pos, e.pos) > R + 1) A.send(a, mad(e.pos, v, R), a.sp?.def?.walk || 1.7, { alert: 0 }, e.pos); else { A.send(a, a.pos, 0.1, { rest: 1 }, e.pos); this.beside = a; } } }
  }
  // What E does here: {text, t, fn, keep}.
  near() {
    const A = this.A, m = A.me, e = this.e; if (A.down || m.mode !== 'foot') return null;
    if (this.mode === 'quiet') return dist(m.foot, this.H.p) < 3.5 ? { text: 'Hold to face it again', t: 1.6, fn: () => this.again() } : null; if (!e) return null;
    if (this.mode === 'one' && (e.state === 'sunk' || A.off)) { const L = this.b.seven.find(L => !L.lit && dist(L.p, m.foot) < RING.reach); return L ? { text: 'Hold to give back ' + FLAMES[L.kind].name, t: C.hold, keep: true, fn: () => this.give(L) } : null; }
    if (this.mode === 'gift' && e.t > 2.5 && dist(e.pos, m.foot) < 3.4) return { text: 'Hold to give your light', t: 1e9, keep: true, value: e.fill || 0, fn() {} }; return null;
  }
  again() { this.given.clear(); for (const L of this.b.seven) { L.lit = false; L.out = L.cool = 0; } this.mode = 'wait'; }
  get fight() { const e = this.e; if (!e || !this.fighting || this.A.off) return null; const g = this.given.size; return { kind: 'warden', name: 'The last warden', step: this.mode === 'two' ? 3 : g > 3 ? 2 : 1, steps: 3, value: this.mode === 'two' ? sat(0.7 + 0.3 * e.hurt) : sat((g + (e.state === 'sunk' ? 1 : e.hurt)) / 7 * 0.7) }; }
  // What the eye should turn to: whoever lies there, once the traveller is close.
  get show() { const e = this.e; return e && this.mode === 'gift' && dist(e.pos, this.A.me.foot) < 9 ? { p: mad(e.pos, e.up, 0.7), d: 8, top: 1.4 } : null; }
  // While the light is given the view goes round to the side and sees both.
  shot(cam, dt) {
    const e = this.e, m = this.A.me, k = (this.turnK = mix(this.turnK || 0, this.mode === 'gift' && this.keep > 0 && e ? 1 : 0, damp(1.5, dt))); if (k < 0.004 || !e) { this.sideV = null; return; }
    const a = mad(m.foot, m.up, 1), to = tang(sub(e.pos, m.foot), m.up), l = len(to) || 1, v = mul(to, 1 / l), s = (this.sideV ||= (x => mul(x, dot(x, cam.f.r) >= 0 ? 1 : -1))(norm(cross(v, m.up)))), mid = mad(mad(a, v, l * 0.55), m.up, -0.15), p = this.A.ground(mad(mad(mid, s, 4.3), v, -1.2)), q = mad(p, m.up, 1.35), d = norm(sub(mid, q)), w = k * k * (3 - 2 * k); cam.pos = mix3v(cam.pos, q, w); cam.f = frame(norm(mix3v(cam.f.f, d, w)), m.up);
  }
  get hint() { const A = this.A, e = this.e; if (!e || A.off) return null; if (e.state === 'sunk' && (A.taught.give || 0) < 1) return 'It is open: hold E at one of the empty lanterns'; if (this.mode === 'two' && !A.taught.lamps && this.t > 2) return 'Lead it to the lanterns that burn'; return null; }

  // ---- what the warden does when it does not fight. True when this was all of it.
  drive(e, h, to, l) {
    const A = this.A; e.size = mix(e.size ?? this.size, this.size, damp(1.6, h)); if (e.state !== 'sunk' && e.state !== 'still') return false; const home = tang(sub(this.H.p, e.pos), e.up), d = len(home); let want = [0, 0, 0]; if (e.state === 'still' && this.mode !== 'one' && d > 0.4 && e.t < 14) want = mul(home, Math.min(3, d) / d); if (e.state === 'still' && this.mode === 'one' && d > 0.4) want = mul(home, Math.min(2, d) / d);
    e.dissolve = Math.max(0, e.dissolve - h); e.vel = mix3v(e.vel, want, damp(4, h)); A.shift(e, h); return true;
  }

  // ---- how it looks: flames in the lanterns, ribbons that tie themselves together above the ring
  draw(fx, cam, dt) {
    const A = this.A, m = A.me, c = fx.c, t = A.time, up = this.H.d, K = sub(mad(this.H.p, up, C.knot), c), n = this.given.size; if (len(K) > 2500) return; const near = this.b.seven.map(L => [dist(L.p, cam.pos), L]).sort((a, b) => a[0] - b[0]); let lamps = 0; const sunk = this.e && (this.e.state === 'sunk' || A.off && this.mode === 'one') ? 1 : 0; this.call = mix(this.call || 0, sunk, damp(4, dt || 0.016)); this.tie = mix(this.tie || 0, this.knot ?? 1, damp(1.5, dt || 0.016));
    for (const [d, L] of near) {
      const p = sub(mad(L.p, L.d, 2.3), c), k = L.glow * (0.9 + 0.1 * Math.sin(t * 2.1 + L.i)); if (k > 0.02) {
        if (d < 130 && lamps++ < 3) { flare(fx, p, L.d, L.col, k * 1.05, t + L.i * 3, dt, 1); if (lamps === 1) fx.lamp(p[0], p[1], p[2], 30, 9 * k * L.col[0], 9 * k * L.col[1], 9 * k * L.col[2]); } else { halo(fx, p, 1.1 * k, L.col, 0.3 * k); halo(fx, p, 0.4, L.col, 1.3 * k); }
        // the ribbon
        const r = ss(0.2, 3.4, L.t), N = 26, side = cross(L.f.f, L.d), top = sub(mad(L.p, L.d, 4.2), c), P = []; if (r > 0) { for (let i = 0; i < N; i++) { const e = i / (N - 1) * r, q = e * e * (3 - 2 * e), w = Math.sin(e * Math.PI), a = e * 5 - t * 0.7 + L.i; P.push(add(add(mad(top, L.d, C.knot * 0.83 * e), mul(tang(sub(K, top), up), q)), add(mul(side, w * (1.5 * Math.sin(a) + 2.4)), mul(L.f.f, w * 0.9 * Math.cos(a * 1.3))))); } strand(fx, P, e => 0.34 * (1 - 0.55 * e), e => 0.85 * k * (0.55 + 0.45 * Math.sin(e * 9 - t * 2.2 + L.i)) * (0.35 + 0.65 * (1 - e)), L.i + 0.4, L.col); strand(fx, P, 0.06, e => 2.1 * k * (e > r - 0.02 ? 0.6 : 1), L.i + 7.4, L.col); }
      }
      // an empty lantern asks while it can be given to
      if (!L.lit && this.call > 0.02) { const q = sub(L.p, c), P = Array.from({ length: 10 }, (_, i) => mad(q, L.d, 0.6 + i * 1.5)); strand(fx, P, e => 0.22 * (1 - e) + 0.03, e => this.call * 0.9 * (1 - e) * (0.75 + 0.25 * Math.sin(t * 4 - e * 7 + L.i)), L.i + 2.2, L.col); halo(fx, mad(q, L.d, 2.3), 0.55 + 0.1 * Math.sin(t * 4 + L.i), L.col, 0.4 * this.call); }
    }
    if (n) { const k = Math.sqrt(n / 7) * this.tie; halo(fx, K, 2.6 * k, [0.9, 0.86, 1], 0.2 * k); for (let i = 0; i < 7; i++) { const L = this.b.seven[i]; if (!L.lit) continue; const a = t * (0.5 + 0.07 * i) + i * 0.9, x = anyPerp(up), y = cross(up, x), P = Array.from({ length: 15 }, (_, j) => { const b = a + j / 14 * TAU * 0.8, r = (0.7 + 0.12 * i) * (0.8 + 0.2 * k); return add(K, add(mul(x, Math.cos(b) * r), add(mul(y, Math.sin(b) * r * Math.cos(i * 1.1)), mul(up, Math.sin(b) * r * Math.sin(i * 1.1))))); }); strand(fx, P, 0.12, e => 1.5 * Math.sin(e * Math.PI) * L.glow, i + 0.9, L.col); } }
    // from the pack to the nearest empty lantern, and at the end to what lies there
    const line = (a, b, col, k, lift, seed) => { const P = Array.from({ length: 16 }, (_, i) => { const e = i / 15; return add(mix3v(a, b, e), mul(m.up, Math.sin(e * Math.PI) * lift + 0.12 * Math.sin(e * 11 - t * 5 + seed))); }); strand(fx, P, 0.07, e => k * (0.6 + 0.4 * Math.sin(e * 14 - t * 9)), seed, col); }, back = sub(mad(mad(m.foot, m.up, 1.35), m.f, -0.32), c);
    if (this.call > 0.02 && !m.fly) { const q = near.find(([, L]) => !L.lit); if (q) line(back, sub(mad(q[1].p, q[1].d, 2.3), c), q[1].col, 1.5 * this.call, 1.2, 3.3); } if (this.mode === 'gift' && this.keep > 0 && this.e) for (let i = 0; i < 3; i++) line(sub(mad(mad(m.foot, m.up, 1.2), m.f, 0.4), c), sub(mad(this.e.pos, m.up, 0.5), c), [1, 0.72, 0.36], 1.9, 0.35 + 0.25 * i, i * 2.1);
    if (this.finale) this.finale.draw(fx, cam); for (const s of this.shows) { const L = s.L, x = anyPerp(L.d), y = cross(L.d, x), r = 1.5 + 8 * ss(0, 0.5, s.t), k = (1 - s.t / 1.1) ** 1.5, P = Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return sub(mad(mad(mad(L.p, x, Math.cos(a) * r), y, Math.sin(a) * r), L.d, 0.5), c); }); strand(fx, P, 0.5, 1.6 * k, L.i, L.col); strand(fx, P, 0.1, 3 * k, L.i + 5, L.col); }
  }
}
const mix3v = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
