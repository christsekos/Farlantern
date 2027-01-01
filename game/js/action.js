// The rules of danger: the Quell, light as life, lantern sieges, hunting packs, the storm wall and the carried flame.
//
// How it works. update() cuts each frame into short slices, so timing is the same at any frame rate. Enemies take turns:
// a director hands out the right to attack, everybody else circles. Every blow is announced by a wind-up of at least
// WIND_MIN seconds, and its direction is fixed before it lands, so it can be dodged, jumped or turned back.
// Nothing here moves the traveller or spends saved light by itself: the game reads `events`, `settle()` and `push`.
import { TAU, rng, hash, clamp, sat, mix, mix3, ss, damp, add, sub, mul, mad, dot, cross, len, dist, norm, anyPerp, rotAxis } from './math.js';
import { wardenOf } from './wardens/index.js';
import { tang, level } from './wardens/common.js';
import { FLAMES, KINDS, known } from './flames/index.js';
import { bead, flare } from './flames/common.js';
import { Course, DARKFIGHT } from './course.js';

const Quell = await import('./quell.js').catch(() => ({}));

export const SLICE = 1 / 60, MAXDT = 0.1, WIND_MIN = 0.45, SAFE = 400, CAP = 12;
export const TOOL = {
  sweep: { gap: 0.3, chain: 0.95, reach: [3.9, 3.9, 5.2], arc: [1.15, 1.15, 2.4], dmg: [1, 1, 1.8], power: [0.6, 0.75, 1], hit: 0.08, show: 0.34 },
  gather: { base: 0.24, lantern: 0.24, crystal: 0.14, plant: 0.05, slow: 0.55 },
  wave: { r: 5, more: 7, speed: 26, dmg: 0.6, dmgMore: 1.8, cool: 1.1 },
  turn: { window: 0.22, cool: 0.7, dmg: 2.5 },
  dodge: { safe: 0.28, cool: 0.75, speed: 11, hop: 1.8 },
  burst: { cool: 2.5, cost: 4, r: 6, dmg: 1.2 }
};
export const LIGHT = { wake: 25, rekindle: 40, shade: 3, wisp: 2, warden: 12, driven: 8, spare: 30 };
// What each choice of pace changes. wind: longer warnings. gap: longer pauses between attacks. most: attackers at once.
export const PACE = { full: { dmg: 1, wind: 1, count: 1, gap: 1, most: 2 }, light: { dmg: 0.5, wind: 1.35, count: 0.6, gap: 1.5, most: 1 }, off: { dmg: 0, wind: 1, count: 0, gap: 1, most: 0 } };
// Lantern one to five: seconds to kindle, waves as [shades, wisps], damage of a shade, its health, wind-up, attackers at once, pause between attacks.
export const SIEGE = [
  { T: 20, waves: [[1, 0], [2, 0], [2, 0]], dmg: 4, hp: 2, wind: 1, most: 1, gap: 2 },
  { T: 24, waves: [[2, 0], [3, 0], [3, 1]], dmg: 7, hp: 3.2, wind: 0.75, most: 1, gap: 1 },
  { T: 28, waves: [[3, 0], [3, 2], [4, 1]], dmg: 8, hp: 3.4, wind: 0.66, most: 2, gap: 0.7 },
  { T: 32, waves: [[4, 1], [4, 2], [5, 3]], dmg: 9, hp: 3.7, wind: 0.6, most: 2, gap: 0.5 },
  { T: 26, waves: [[3, 0], [3, 2], [0, 0]], dmg: 8, hp: 3.4, wind: 0.6, most: 2, gap: 0.8, warden: true }
];
const BODY = { shade: { r: 0.8, h: 1.9 }, wisp: { r: 0.7, h: 0.8 } }, size = e => (e.kind === 'warden' ? wardenOf(e.look).size(e) : BODY[e.kind]);
const WARDEN = { hp: 11, walk: 1.9, leash: 30, guard: 0.4 };
const HAZE = { foot: 7.2, ride: 9.5, deep: 220 };

const num = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const fin = v => Array.isArray(v) && v.length > 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
const live = e => e.state !== 'burn' && e.state !== 'flee';
const EMPTY = [];
// Crowns of the trees for a height of 1: lowest leaf, highest leaf, radius.
const CROWN = { bloom: [0.22, 1, 0.58], spire: [0.02, 0.9, 0.26], umbrella: [0.5, 1.1, 0.66], shard: [0.1, 0.8, 0.38], bubble: [0.4, 1.02, 0.33], column: [0.3, 1, 0.24], cap: [0.6, 1.04, 0.38], coil: [0, 0.9, 0.16], coral: [0.3, 0.78, 0.45], frond: [0.4, 0.9, 0.64] }, NOCROWN = [0.3, 1, 0.4];
const crown = (b, slot) => { const f = b.flora && b.flora.find(f => f.slot === slot); return (f && CROWN[f.kind]) || NOCROWN; };

export class Action {
  // looks: { QuellLook, LightLook } replaces the real ones, for tests without a browser.
  constructor(world, R, looks = {}) {
    this.W = world; this.R = R || {}; this.body = null; this.list = []; this.events = []; this.late = []; this.danger = 0; this.time = 0; this.taught = {}; this.setting = 'full'; this.fauna = null; this.night = 0; this.met = new Set(); this.warm = null; this.own = [];
    const Q = looks.QuellLook || Quell.QuellLook, L = looks.LightLook || Quell.LightLook; this.quell = null; this.light = null; try { if (Q) this.quell = new Q(this.R); if (L) this.light = new L(this.R); } catch (e) { console.error('quell look', e); }
    this.me = { pos: [0, 0, 0], foot: [0, 0, 0], up: [0, 1, 0], vel: [0, 0, 0], f: [0, 0, -1], mode: 'foot', light: 40, alt: 0, off: 0, ship: null, ride: null, safe: false, lamp: null, ok: false };
    this.last = {}; this.tries = {}; this.count = 0; this.delta = 0; this.seen = false; this.reset();
  }
  // Forget every fight. What is remembered about a world (last lantern, failed tries) stays.
  reset() {
    this.list.length = 0; this.hold = null; this.queue = []; this.zones = []; this.packs = new Map(); this.friends = new WeakMap(); this.wall = null; this.ember = null; this.flame = null; this.down = null; this.cuts = []; this.waves = []; this.shows = []; this.pull = 0; this.pulling = false; this.sources = []; this.srcT = 0; this.push = [0, 0, 0]; this.haze = 0; this.parts = []; this.sting = 0; this.boost = 0; this.gone = null;
    this.chain = 0; this.chainT = 0; this.cd = { sweep: 0, wave: 0, turn: 0, dodge: 0, burst: 0 }; this.buffer = null; this.turnT = 0; this.dodgeT = 0; this.mercy = 0; this.next = 1.5; this.roam = null; this.roamT = 25; this.chaseT = 20; this.lurkT = 0; this.stormT = 420; this.skyT = 0; this.scanT = 0; this.stormHit = 0; this.nerve = 4; this.nerveOf = null; this.emberT = 0; this.rekT = 0; this.huntT = 0;
    this.motes = []; this.slide = null; this.gift = null; this.giftT = 0; this.fellAt = null; this.limbs = {}; this.q = {}; for (const k of KINDS) this.q[k] = FLAMES[k].state?.() || {};
    this.regrow(); this.rocks = []; this.mapT = 0; this.mapP = null; this.gloom = 0;
  }
  setBody(b) { if (b === this.body) return; const S = this.hold; this.reset(); if (S && !S.dark) this.say('lost', { lantern: S.L, why: 'left' }); this.body = b || null; this.course = b && b.dark && b.heart ? new Course(this, b, this.ended) : null; this.r = rng(hash(num(b && b.seed, 7), 4242, ++this.count)); this.seen = false; this.danger = 0; const k = b && !b.gas && b.kind; this.warm = k && !this.met.has(k) ? { n: 0, t: 0, it: { kind: 'warden', look: k, seed: 77, pos: [0, 0, 0], f: [0, 0, 1], up: [0, 1, 0], vel: [0, 0, 0], scale: 1, speed: 1, hurt: 0.3, wind: 0, strike: 0, dissolve: 0, stage: 0, state: 'wind', move: 'slam', t: 0 } } : null; }
  get off() { return this.setting === 'off'; }
  get tune() { return PACE[this.setting] || PACE.full; }
  // Change in light since the last call. The game adds it to the save.
  settle() { const d = this.delta; this.delta = 0; return d; }
  say(type, o) { this.late.push({ type, ...o }); }

  // ================================================================== the seven flames
  // What each of them does is in flames/<world>.js; the list of what they may use is in flames/index.js.
  each(fn, ...a) { for (const k of this.own) { const F = FLAMES[k]; if (!F.built || !F[fn]) continue; try { F[fn](this, this.q[k], ...a); } catch (e) { if (!this.sick) console.error('flame ' + k, e); this.sick = k; } } } // one broken flame must not stop the game
  used(k) { this.taught['use.' + k] = 1; }
  get hot() { if (this.hold || this.flame) return true; for (const e of this.list) if (live(e) && e.state !== 'lurk' && dist(e.pos, this.me.pos) < 45) return true; for (const p of this.packs.values()) if (p.mode === 'circle') return true; return false; }
  get range() { let r = 95; for (const k of this.own) if (FLAMES[k].built) r = Math.max(r, num(FLAMES[k].range)); return r; }
  scanned(p) { if (this.body && this.seen && !this.down) this.each('scan', p); }
  stun(e, s) { if (!e || e.kind === 'warden' || !live(e) || e.state === 'rise') return false; e.stunT = Math.max(s, e.state === 'stun' ? num(e.stunT, 0.6) - e.t : 0); e.state = 'stun'; e.t = 0; e.wind = e.strike = 0; return true; }
  drag(e, k, s) { if (e && live(e)) { e.slowK = clamp(num(k, 1), 0.3, 1); e.slowT = s; } }
  ring(o) { const m = this.me; this.waves.push({ pos: [...(o.pos || m.foot)], up: o.up || m.up, r: 0.5, R: num(o.R, 8), power: num(o.power, 0.5), k: num(o.k, 1), wait: num(o.wait), look: num(o.look, num(o.power, 0.5)), hit: new Set() }); }
  drop(o) { if (this.motes.length > 11) this.motes.shift(); this.motes.push({ t: 0, T: 6, r: 1.4, light: 0, col: [1, 0.8, 0.5], ph: this.r() * TAU, ...o, p: [...o.p] }); }
  stepFlames(h) {
    const m = this.me; this.limbs = {}; this.each('tick', h); const s = this.slide; if (s) { s.t -= h; if (s.t <= 0 || m.mode !== 'foot' || this.down) { this.slide = null; this.each('slid', s); } else this.dodgeT = Math.max(this.dodgeT, h * 1.5); }
    if (this.motes.length) this.motes = this.motes.filter(q => { q.t += h; if (q.t >= q.T) return false; const v = sub(q.p, m.foot), y = dot(v, m.up); if (m.mode === 'ship' || this.down || y < -1 || y > 3.2 || len(tang(v, m.up)) > q.r) return true; if (q.light) this.gain(q.light); this.say('mote', { pos: [...q.p], light: q.light, col: q.col }); return false; });
    this.stepGift(h);
  }
  // The flame a warden leaves. It waits where the warden fell or, for whoever comes back later or never had to fight, beside the nearest lantern of that world.
  stepGift(h) {
    if ((this.giftT -= h) > 0) return; this.giftT = 0.5; const m = this.me, b = this.body, F = FLAMES[b.kind]; if (!F || !F.built || !m.awake || this.own.includes(b.kind) || this.hold || this.down) { this.gift = null; return; } const G = this.gift; if (G && dist(G.p, m.foot) < 1500) return;
    let p = this.fellAt; this.fellAt = null; if (!p) { const L = m.lamp; if (!L || G && G.L === L) return; p = this.W.at(b, this.ledge(this.W.dir(b, L.p), 11.5, num(L.h)), 0); this.gift = { L }; } else this.gift = { L: null }; Object.assign(this.gift, { kind: b.kind, p: this.ground(p), up: this.W.dir(b, p), t: 0 });
  }
  take(G) { if (this.gift !== G) return; this.gift = null; this.giftT = 1; if (!this.own.includes(G.kind)) this.own = [...this.own, G.kind]; this.q[G.kind] = FLAMES[G.kind].state?.() || {}; this.say('won', { flame: G.kind, pos: mad(G.p, G.up, 1.3), col: FLAMES[G.kind].col }); }

  // ================================================================== one frame
  // ctx: {pos, vel, f (facing), mode:'foot'|'ship'|'ride', ship:{pos,vel,landed}, ride (animal), night, awake, light, lit (lanterns ever lit), setting, fauna, taught, home:{d,f}}
  update(dt, ctx) {
    this.events.length = 0; const out = () => { for (const e of this.late) this.events.push(e); this.late.length = 0; };
    dt = clamp(num(dt), 0, MAXDT); this.dt = dt; const c = ctx || {}, b = this.body; if (c.flames) this.own = known(c.flames); if (this.course) this.own = this.course.left(this.own); if (c.setting !== undefined) { const s = String(c.setting).toLowerCase(); this.setting = PACE[s] ? s : 'full'; }
    if (this.list.some(e => !e || !fin(e.pos) || !fin(e.vel) || !fin(e.f))) this.list = this.list.filter(e => e && fin(e.pos) && fin(e.vel) && fin(e.f)); if (!Number.isFinite(this.danger)) this.danger = 0; // one broken enemy must never spoil the others
    if (!(dt > 0) || !fin(c.pos) || !b || b.gas || !b.terrain) { this.push = [0, 0, 0]; this.parts.length = 0; if (dt > 0) this.danger = mix(this.danger, 0, damp(1, dt)); if (b && (b.gas || !b.terrain)) this.list.length = 0; out(); return; }
    this.time += dt; const from = this.me.pos, jump = !this.seen || dist(from, c.pos) > 80; this.sense(c, dt); this.seen = true;
    if (this.off) this.calm();
    const n = Math.max(1, Math.ceil(dt / SLICE - 1e-6)), h = dt / n, to = this.me.pos, foot = this.me.foot, gap = sub(foot, to);
    for (let k = 1; k <= n; k++) { if (!jump) { this.me.pos = k === n ? to : mix3(from, to, k / n); this.me.foot = add(this.me.pos, gap); } if (k === 1 && c.did) for (const d of c.did) this.each('heard', d); this.slice(h); }
    this.slow = this.pulling ? TOOL.gather.slow : 1; this.feelDanger(dt); out();
  }
  sense(c, dt) {
    const m = this.me, b = this.body, W = this.W; m.pos = [c.pos[0], c.pos[1], c.pos[2]]; m.up = W.dir(b, m.pos); m.vel = fin(c.vel) ? c.vel : [0, 0, 0]; m.f = level(c.f, m.up, len(tang(m.vel, m.up)) > 0.5 ? m.vel : m.f); m.mode = c.mode === 'ship' || c.mode === 'ride' ? c.mode : 'foot'; m.ship = c.ship && fin(c.ship.pos) ? c.ship : null; m.ride = m.mode === 'ride' && c.ride && fin(c.ride.pos) ? c.ride : null; m.foot = m.ride ? [...m.ride.pos] : m.pos;
    m.light = Math.max(0, num(c.light, m.light) + this.delta); m.awake = !!c.awake; m.home = c.home && fin(c.home.d) ? c.home : null; this.night = sat(num(c.night)); this.fauna = c.fauna || null; if (c.taught && typeof c.taught === 'object') this.taught = c.taught;
    m.alt = len(sub(m.foot, b.pos)) - b.R; m.off = m.alt - W.surface(b, m.up); m.speed = len(m.vel); const lamps = b.lanterns || EMPTY; let lit = 0, near = null, nd = 1e30, dark = null, dd = 1e30; for (const L of lamps) { if (!L || !fin(L.p)) continue; const d = dist(L.p, m.pos); if (L.lit) { lit++; if (d < nd) { nd = d; near = L; } } else if (d < dd) { dd = d; dark = L; } }
    m.lit = lit; m.lamp = near; m.lampD = nd; m.dark = dark; m.darkD = dd; m.safe = nd < SAFE; m.lamps = lamps.length; m.ever = Math.max(num(c.lit, lit), lit); m.fly = m.mode === 'ship' && !(m.ship && m.ship.landed); m.out = m.mode !== 'ship'; if (m.ride !== this.nerveOf) { this.nerveOf = m.ride; this.nerve = 4; }
    this.level = m.lamps - lit <= 1 && m.lamps > 1 ? 5 : clamp(lit + 1, 1, 4);
  }
  // Danger switched off: everything hostile is gone at once, and a lantern being kindled simply lights.
  calm() { if (this.course) this.list = this.list.filter(e => e.look === 'dark'); else this.list.length = 0; this.zones.length = this.queue.length = 0; this.wall = null; this.roam = null; this.flame = null; this.packs.clear(); if (this.down && !this.down.woke) { this.gain(Math.max(0, LIGHT.wake - this.me.light)); this.say('wake', this.down.to); } this.down = null; if (this.hold) { const S = this.hold; this.hold = null; if (!S.dark) this.lit(S.L, 0); } }
  slice(h) {
    const m = this.me, c = this.cd; for (const k in c) c[k] = Math.max(0, c[k] - h); this.turnT = Math.max(0, this.turnT - h); this.dodgeT = Math.max(0, this.dodgeT - h); this.mercy = Math.max(0, this.mercy - h); this.sting = Math.max(0, this.sting - h * 1.6); this.boost = Math.max(0, this.boost - h / 1.2); this.next -= h * (this.pulling ? 1.7 : 1); /* gathered light draws them */ if ((this.chainT -= h) <= 0) this.chain = 0;
    if (this.buffer && (this.buffer.t -= h) < 0) this.buffer = null; if (this.buffer && c.sweep <= 0) { const q = this.buffer; this.buffer = null; this.sweep(q.dir); }
    this.survey(h); this.tools(h); this.stepFlames(h); if (this.down) this.fallen(h);
    if (this.course) this.course.step(h);
    if (!this.off) { if (this.hold) { if (!this.hold.dark) this.stepSiege(h); } else if (!this.down) this.wander(h); this.spawnQueue(h); this.direct(h); this.stepFlame(h); this.stepStorm(h); this.hunt(h); this.allies(h); }
    for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; this.think(e, h); if (e.gone || !fin(e.pos) || !fin(e.vel)) this.list.splice(i, 1); }
    this.stepZones(h); this.stepSunk(h); this.rekindle(h);
    if (this.off || this.down) return; if (m.off > 2.5 && m.mode === 'foot') this.skyT += h; else this.skyT = Math.max(0, this.skyT - h * 2);
  }
  rekindle(h) { const m = this.me; if (this.down || m.lampD > 40 || m.light >= LIGHT.rekindle || this.hold) return; this.rekT += h * 6; if (this.rekT >= 1) { this.rekT -= 1; this.gain(1); } }
  gain(n) { this.delta += n; this.me.light = Math.max(0, this.me.light + n); }
  feelDanger(dt) {
    const m = this.me; let d = 0; if (!this.off) { for (const e of this.list) if (live(e) && e.state !== 'lurk') d += 0.22 * sat(1.3 - dist(e.pos, m.pos) / 70); for (const p of this.packs.values()) if (p.mode === 'stalk') d += 0.25; else if (p.mode === 'circle') d += 0.6; if (this.hold) d = Math.max(d, this.hold.warden ? 0.95 : 0.4 + 0.08 * this.hold.level); if (this.wall) d = Math.max(d, 0.35 + 0.3 * this.haze); if (this.flame) d = Math.max(d, 0.35); for (const e of this.list) if (e.state === 'lurk') d = Math.max(d, 0.18 * sat(1.6 - dist(e.pos, m.pos) / 60)); }
    d = sat(d); this.danger = sat(mix(this.danger, d, damp(d > this.danger ? 1.6 : 0.5, dt))); if (this.danger < 1e-3) this.danger = 0;
    // how much of the daylight the dark has swallowed
    const S = this.hold, g = this.off ? 0 : S ? (S.warden && live(S.warden) ? 1 : 0.34 + 0.07 * S.level) : this.wall ? 0.3 * this.haze : this.roam ? 0.3 : 0; this.gloom = mix(this.gloom, g, damp(g > this.gloom ? 0.75 : 1.5, dt)); if (this.gloom < 1e-3) this.gloom = 0;
  }

  // ================================================================== the traveller's tools
  // kind: sweep, gather (begin), wave (let go), turn, burst, dodge. dir: a world vector, where the traveller looks or wants to go.
  // Returns what happened, also reported as an `act` event, or null. impulse is a change of velocity for the game to add.
  strike(kind, pos, dir) {
    const m = this.me; if (!this.body || !this.seen || this.down) return null; if (fin(pos) && dist(pos, m.pos) < 80) { const q = sub(m.foot, m.pos); m.pos = [pos[0], pos[1], pos[2]]; m.foot = add(m.pos, q); m.up = this.W.dir(this.body, m.pos); } const d = level(dir, m.up, m.f);
    if (m.mode === 'ship' && kind !== 'burst') return null; switch (kind) {
      case 'sweep': if (this.cd.sweep > 0) { this.buffer = { dir: d, t: 0.22 }; return null; } return this.sweep(d);
      case 'gather': if (this.pulling || this.cd.wave > 0) return null; this.pulling = true; this.pull = 0; this.srcT = 0; return this.act('gather', { dir: d });
      case 'wave': return this.release(d);
      case 'turn': if (this.cd.turn > 0) return null; this.turnT = TOOL.turn.window; this.cd.turn = TOOL.turn.cool; this.shows.push({ kind: 'turn', t: 0, T: 0.4, dir: d }); return this.act('turn', { dir: d });
      case 'dodge': if (this.cd.dodge > 0 || m.mode !== 'foot') return null; this.cd.dodge = TOOL.dodge.cool; this.taught.slip = 1; this.dodgeT = TOOL.dodge.safe; this.pulling = false; this.pull = 0; return this.act('dodge', { dir: d, impulse: mad(mul(d, TOOL.dodge.speed), m.up, TOOL.dodge.hop) });
      case 'burst': return this.burst(d);
      default: return null;
    }
  }
  act(kind, o) { const e = { type: 'act', kind, ...o }; this.late.push(e); if (this.own.length) this.each('acted', e); return e; }
  // Turns one mouse button into sweep, gather and wave. Call each frame with whether it is down.
  button(held, dt, dir) { const B = (this.btn ||= { t: 0, on: false }); if (held) { if (!B.on) { B.on = true; B.t = 0; this.strike('sweep', null, dir); } else { B.t += num(dt); if (B.t > 0.28 && !this.pulling) this.strike('gather', null, dir); } } else if (B.on) { B.on = false; this.buffer = B.t > 0.28 ? null : this.buffer; if (this.pulling) this.strike('wave', null, dir); } }

  // Everything light can strike: calls fn(centre, radius, half height, hit, foe).
  foes(fn) {
    for (const e of [...this.list]) if (live(e) && !(e.kind === 'warden' && (e.state === 'shed' || wardenOf(e.look).away?.(e)))) { const B = size(e), c = mad(e.pos, e.up, e.kind === 'wisp' ? 0 : B.h * 0.5 * e.scale); fn(c, B.r * e.scale, B.h * 0.5 * e.scale, (n, from, push) => this.hurt(e, n, from, push), e); }
    for (const p of [...this.packs.values()]) if (p.mode !== 'gone') for (const a of p.m) if (fin(a.pos)) { const s = num(a.sp?.def?.height, 2) * num(a.scale, 1), u = this.W.dir(this.body, a.pos); fn(mad(a.pos, u, s * 0.5), num(a.ai?.r, 1), s * 0.5, (n, from) => this.scold(p, a, n, from), a); }
  }
  // The best target near direction d: near and roughly ahead wins.
  aim(d, reach, most = 1.75) { const m = this.me; let best = null, bs = 1e9; this.foes((c, r, hh, hit, e) => { const v = tang(sub(c, m.foot), m.up), l = len(v), g = l - r; if (g > reach) return; const a = l < 0.3 ? 0 : Math.acos(clamp(dot(v, d) / l, -1, 1)); if (a > most) return; const s = Math.max(0, g) + a * 2.5; if (s < bs) { bs = s; best = { d: l < 0.3 ? d : mul(v, 1 / l), g, e }; } }); return best; }
  sweep(d) {
    const T = TOOL.sweep, m = this.me, i = this.chain, t = this.aim(d, T.reach[i] + 3.5); this.pulling = false; this.pull = 0; this.cd.sweep = T.gap * (i === 2 ? 1.5 : 1); this.chain = (i + 1) % 3; this.chainT = T.chain; const dir = t ? t.d : d, step = t && m.mode === 'foot' ? (m.off > 0.4 ? clamp((t.g - 1.6) * 3, 0, 7) : clamp((t.g - 1.6) * 9, 0, 16)) : 0; // feet on the ground stop a push within a tenth of a second, so it has to be a strong one
    this.cuts.push({ t: 0, i, dir, side: i % 2 ? -1 : 1, done: false }); return this.act('sweep', { step: i, dir, side: i % 2 ? -1 : 1, power: T.power[i], impulse: mul(dir, step) });
  }
  release(d) {
    if (!this.pulling) return null; this.pulling = false; const k = this.pull; this.pull = 0; if (k < 0.12) return this.act('drop', {}); const m = this.me, W = TOOL.wave; this.cd.wave = W.cool; this.waves.push({ pos: [...m.foot], up: m.up, r: 0.5, R: W.r + W.more * k, power: k, hit: new Set() });
    if (this.sources.some(s => s.kind !== 'plant')) { this.gain(Math.floor(4 * k)); if (k >= 0.25) this.taught.draw = 1; } this.taught.gather = 1; if (this.hold) this.hold.did.wave = 1; return this.act('wave', { power: k, dir: d, r: W.r + W.more * k });
  }
  burst(d) {
    const T = TOOL.burst, m = this.me; if (this.cd.burst > 0 || m.light <= T.cost) return null; this.cd.burst = T.cool; this.gain(-T.cost); this.boost = 1; this.shows.push({ kind: 'burst', t: 0, T: 0.6 }); const R = m.mode === 'ship' ? 40 : T.r;
    this.foes((c, r, hh, hit) => { if (dist(c, m.pos) - r < R) hit(T.dmg, m.pos, 9); }); return this.act('burst', { dir: d, mode: m.mode, impulse: m.mode === 'ship' ? [0, 0, 0] : m.mode === 'ride' ? add(mul(d, 9), mul(m.up, 9)) : add(mul(d, 5), mul(m.up, 8)) });
  }
  tools(h) {
    const m = this.me, S = TOOL.sweep;
    for (const c of this.cuts) { c.t += h; if (c.done || c.t < S.hit) continue; c.done = true; let n = 0; const tall = m.ride ? 4 : 0; this.foes((q, r, hh, hit) => { const v = sub(q, m.foot), y = dot(v, m.up), f = tang(v, m.up), l = len(f); if (l - r > S.reach[c.i] + tall * 0.4 || y - hh > 3.6 + tall || y + hh < -2.4) return; if (l > r + 0.4 && Math.acos(clamp(dot(f, c.dir) / l, -1, 1)) > S.arc[c.i] / 1.15 + Math.asin(sat(r / Math.max(l, r)))) return; hit(S.dmg[c.i], m.foot, c.i === 2 ? 7 : 3); n++; }); if (n) { this.taught.sweep = 1; if (this.hold) this.hold.did.sweep = (this.hold.did.sweep || 0) + 1; } }
    if (this.cuts.length) this.cuts = this.cuts.filter(c => c.t < S.show);
    for (const w of this.waves) { if (w.wait > 0) { w.wait -= h; continue; } w.r += TOOL.wave.speed * h; this.foes((q, r, hh, hit, e) => { if (w.hit.has(e)) return; const v = sub(q, w.pos), y = dot(v, w.up), l = len(tang(v, w.up)) - r; if (l > w.r || l > w.R || y - hh > 7 || y + hh < -5) return; w.hit.add(e); hit((TOOL.wave.dmg + TOOL.wave.dmgMore * w.power) * num(w.k, 1) * (1 - 0.5 * sat(l / w.R)), w.pos, (6 + 8 * w.power) * num(w.k, 1)); }); }
    if (this.waves.length) this.waves = this.waves.filter(w => w.r < w.R); for (const s of this.shows) s.t += h; if (this.shows.length) this.shows = this.shows.filter(s => s.t < s.T);
    if (!this.pulling) return; if ((this.srcT -= h) <= 0) { this.srcT = 0.4; this.findSources(); } const G = TOOL.gather; let v = G.base, nc = 0, np = 0; for (const s of this.sources) if (s.kind === 'lantern') v += G.lantern; else if (s.kind === 'crystal' && nc++ < 3) v += G.crystal; else if (s.kind === 'plant' && np++ < 5) v += G.plant; this.pull = Math.min(1, this.pull + v * h);
  }
  // Lanterns, crystals and glowing plants close enough to draw light from.
  findSources() {
    const m = this.me, b = this.body, out = (this.sources = []); for (const L of b.lanterns || EMPTY) if (L && fin(L.p) && (L.lit || this.hold && this.hold.L === L) && dist(L.p, m.pos) < 60) out.push({ kind: 'lantern', p: mad(L.p, L.d || m.up, 7.4), d: 0 });
    const T = this.R.tiles; if (!Array.isArray(T)) return; const glow = new Set([8]); for (const f of b.flora || EMPTY) if (f.kind === 'bulb' || f.kind === 'cap') glow.add(f.slot); const o = sub(b.pos, m.pos), found = [];
    for (const t of T) { if (!t || !t.c || !t.rules || !t.lists || t.b && t.b !== b) continue; const x = t.c[0] + o[0], y = t.c[1] + o[1], z = t.c[2] + o[2]; if (len(tang([x, y, z], m.up)) > num(t.arc, 64) * 1.5 + 40) continue; /* tile centres lie at sea level, so only the level distance counts */ for (let k = 0; k < t.rules.length; k++) { const s = t.rules[k].slot; if (!glow.has(s)) continue; const a = t.lists[k] || EMPTY, far = s === 8 ? 26 : 14; for (let i = 0; i + 5 < a.length; i += 6) { if (t.gone && t.gone.has(k * 100000 + i)) continue; const X = a[i] + x, Y = a[i + 1] + y, Z = a[i + 2] + z, d = Math.hypot(X, Y, Z); if (d < far) found.push({ kind: s === 8 ? 'crystal' : 'plant', p: add(m.pos, [X, Y, Z]), d }); } } }
    found.sort((p, q) => p.d - q.d); let c = 0, p = 0; for (const f of found) if (f.kind === 'crystal' ? c++ < 3 : p++ < 5) out.push(f);
  }

  // ================================================================== being struck
  // One blow at the traveller. Returns 'miss', 'turn' or 'hit'. o.soft: weather, which never fells anybody.
  blow(n, from, kind, o = {}) {
    const m = this.me; if (this.down || this.off) return 'miss'; if (!o.soft) { if (this.turnT > 0) { this.cd.turn = 0; this.turnT = 0; this.mercy = Math.max(this.mercy, 0.35); this.taught.turn = 1; if (this.hold) this.hold.did.turn = 1; this.say('turn', { pos: [...m.pos], from: [...from], kind }); return 'turn'; } if (this.dodgeT > 0 || this.mercy > 0) return 'miss'; this.mercy = 0.8; }
    n = Math.max(1, Math.round(n * this.tune.dmg * (m.ride && !o.soft ? 0.6 : 1))); if (o.soft) n = Math.min(n, Math.floor(m.light - 5)); if (!o.soft) for (const k of this.own) { const F = FLAMES[k]; if (F.built && F.soften) { const q = F.soften(this, this.q[k], n, from, kind); if (Number.isFinite(q)) n = clamp(Math.round(q), 0, n); } } if (n <= 0) return 'miss'; n = Math.min(n, m.light); this.gain(-n); if (this.pulling && !o.soft) this.pull *= 0.5; this.sting = Math.max(this.sting, o.soft ? 0.25 : sat(0.45 + n * 0.04)); if (this.flame && !o.soft) this.flame.life -= 0.12;
    const v = tang(sub(from, m.pos), m.up); this.say('hit', { n, pos: [...m.pos], from: [...from], kind, k: sat(n / 16), soft: !!o.soft, ship: m.mode === 'ship', impulse: o.soft || m.mode !== 'foot' || len(v) < 1e-6 ? [0, 0, 0] : mul(norm(v), -Math.min(6, 2 + n * 0.3)) });
    if (m.ride && !o.soft && --this.nerve <= 0) { this.say('throw', { a: m.ride, pos: [...m.pos] }); this.rest(m.ride, 25); this.nerve = 4; }
    if (m.light <= 0.001) this.fall(); return 'hit';
  }
  // No light left: the world goes dark, and the last lit lantern calls the traveller back.
  fall() {
    const m = this.me; if (this.down) return; const S = this.hold, K = this.course; this.hold = null; this.pulling = false; this.pull = 0; this.buffer = null; this.wall = null; if (K) K.lost(); this.zones.length = this.queue.length = 0; this.roam = null; if (this.flame) { this.ember = null; this.flame = null; this.emberT = 20; this.say('flame', { done: false }); }
    if (S && !S.dark) { this.tries[S.L.id] = (this.tries[S.L.id] || 0) + 1; this.say('lost', { lantern: S.L, why: 'fall' }); } for (const e of this.list) this.leave(e); for (const p of this.packs.values()) this.giveUp(p);
    this.down = { t: 0, to: K ? K.place() : this.wakePlace(S ? S.L : null), woke: false }; this.say('fall', { pos: [...m.pos], to: this.down.to });
  }
  // Level ground close to p, away from it by r metres.
  ledge(d0, r, turn = 0) { const W = this.W, b = this.body, e = anyPerp(d0), q = cross(d0, e); let best = d0, bs = 1e9; for (let i = 0; i < 12; i++) { const a = turn + i / 12 * TAU, d = norm(mad(mad(d0, e, Math.cos(a) * r / b.R), q, Math.sin(a) * r / b.R)), h = W.height(b, d); let s = b.sea && h < 0.6 ? 50 : 0; s += (1 - dot(W.normal(b, d, 3), d)) * 60 + Math.abs(h - W.height(b, d0)) * 0.1 + i * 0.02; if (s < bs) { bs = s; best = d; } } return best; }
  wakePlace(L0) {
    const m = this.me, b = this.body, k = this.last[b.key], L = k && k.lit && (b.lanterns || EMPTY).includes(k) ? k : m.lamp; let c, r; if (L) { c = L.d || this.W.dir(b, L.p); r = 13; } else if (m.ship && m.ship.landed && dist(m.ship.pos, m.pos) < 3000) { c = this.W.dir(b, m.ship.pos); r = 14; } else if (m.home) { c = norm(m.home.d); r = 4; } else { c = L0 && fin(L0.d) ? L0.d : m.up; r = 90; }
    const d = this.ledge(c, r), far = !m.ship || !m.ship.landed || dist(m.ship.pos, this.W.at(b, d, 0)) > 3000; return { d, f: L || L0 ? level(sub(c, d), d, m.f) : level(m.f, d), lantern: L || null, ship: far ? this.ledge(c, 34, 2) : null };
  }
  fallen(h) { const D = this.down; D.t += h; if (!D.woke && D.t >= 1.6) { D.woke = true; { const n = this.course ? DARKFIGHT.wake : LIGHT.wake; this.gain(n - Math.min(n, this.me.light)); } this.say('wake', D.to); this.list.length = 0; } if (D.t >= 2.8) { this.down = null; this.mercy = 3; this.roamT = Math.max(this.roamT, 40); this.lurkT = 20; } }

  // ================================================================== the Quell
  spawn(kind, d, o = {}) {
    if (!this.body || this.list.length >= CAP + 1) return null; const b = this.body, W = this.W, r = this.r, up = norm(d), y = W.surface(b, up) + (kind === 'wisp' ? num(o.high, 5) : 0), pos = W.at(b, up, y), S = o.stats || SIEGE[clamp(this.level, 1, 5) - 1], hp = kind === 'warden' ? WARDEN.hp * (this.setting === 'light' ? 0.7 : 1) : S.hp * (kind === 'wisp' ? 0.65 : 1);
    const e = { kind, pos, vel: [0, 0, 0], f: level(sub(this.me.pos, pos), up), up, speed: 0, scale: kind === 'warden' ? 1 : r.range(0.9, 1.12), seed: Math.floor(r() * 1e6), hurt: 0, wind: 0, strike: 0, dissolve: 1, stage: 0, hp, max: hp, state: 'rise', t: 0, ready: r.range(0.3, 1.2), alt: y, slot: 0, S, siege: !!o.siege, roam: !!o.roam, idle: 0, far: 0, side: r.sign(), ph: r() * TAU, bump: 0, home: o.home || null, look: kind === 'warden' ? b.kind : null, windT: 1, dir: null, lurk: !!o.lurk };
    this.list.push(e); return e;
  }
  burn(e) { if (!live(e)) return; e.state = 'burn'; e.t = 0; e.wind = 0; const n = (LIGHT[e.kind] || 1) + (e.kind === 'warden' && this.own.includes(e.look) ? LIGHT.spare : 0); if (e.kind === 'warden') this.fellAt = [...e.pos]; this.gain(n); this.say('burn', { pos: [...e.pos], kind: e.kind, light: n }); }
  leave(e) { if (!live(e)) return; e.state = 'flee'; e.t = 0; e.wind = e.strike = 0; }
  hurt(e, n, from, push = 3) {
    if (!live(e) || !(n > 0) || e.kind === 'warden' && wardenOf(e.look).away?.(e)) return; { const c = mad(e.pos, e.up, e.kind === 'wisp' ? 0 : e.kind === 'warden' ? 1.7 : 0.9 * e.scale), v = fin(from) ? tang(sub(from, e.pos), e.up) : e.f, l = len(v) || 1; this.say('cut', { pos: mad(c, v, Math.min(size(e).r * 0.85, l) / l), dir: mul(v, -1 / l), n, kind: e.kind }); }
    if (e.state === 'lurk') { e.state = 'circle'; e.roam = true; } e.idle = 0; const open = e.state === 'rest' || e.state === 'stun';
    if (e.kind === 'warden') { if (open && !e.paid) { e.paid = true; this.taught.open = num(this.taught.open) + 1; } /* one lesson for each opening used */ e.hp -= n * (open ? 1 : e.armor ?? WARDEN.guard); e.hurt = sat(1 - e.hp / e.max); if (e.hp <= 0) { if (e.course) { if (this.hold) e.course.broke(e); } else this.shed(e); } return; }
    e.hp -= n; e.hurt = sat(1 - e.hp / e.max); const v = fin(from) ? tang(sub(e.pos, from), e.up) : e.f, l = len(v); if (l > 1e-6) e.vel = add(e.vel, mul(v, push / l)); e.bump = 0.25;
    if (e.hp <= 0) return this.burn(e); if (e.state !== 'rise' && (n >= 1.7 || e.state === 'wind' && e.t < e.windT * (e.S === SIEGE[0] ? 1 : 0.25))) this.stun(e, n >= 1.7 ? 0.9 : 0.45);
  }
  // The warden loses a shell. After the third it burns.
  shed(e) { if (e.stage >= 2) { this.burn(e); this.zones.length = 0; for (const q of this.list) if (q !== e) this.burn(q); return; } e.stage++; e.hp = e.max; e.hurt = 0; e.state = 'shed'; e.t = 0; e.wind = e.strike = 0; this.zones.length = 0; this.gain(LIGHT.warden); this.say('warden', { stage: e.stage, pos: [...e.pos] }); this.call(e.stage === 1 ? 2 : 1, e.stage === 1 ? 0 : 2, true, e.pos, 14, 20); }

  // Queue some enemies round a place, a moment apart, never on top of the traveller.
  call(shades, wisps, siege, at, r0, r1, o = {}) {
    const k = this.tune.count, r = this.r, n = shades ? Math.max(1, Math.round(shades * k)) : 0, w = wisps ? Math.max(1, Math.round(wisps * k)) : 0, all = n + w, d0 = this.W.dir(this.body, at), e = anyPerp(d0), q = cross(d0, e), base = r() * TAU; for (let i = 0; i < all; i++) { let d = null; for (let j = 0; j < 8; j++) { const a = o.dir ? 0 : base + (i + r.range(-0.25, 0.25)) / all * TAU + j * 0.8, R = r.range(r0, r1), v = o.dir ? rotAxis(o.dir, d0, (i - (all - 1) / 2) * 0.25 + r.range(-0.1, 0.1) + j * 0.4) : add(mul(e, Math.cos(a)), mul(q, Math.sin(a))); d = norm(mad(d0, v, R / this.body.R)); if (dist(this.W.at(this.body, d, this.W.surface(this.body, d)), this.me.foot) > 9) break; } this.queue.push({ t: i * 0.3, kind: i < n ? 'shade' : 'wisp', d, o: { siege, ...o } }); } return all;
  }
  spawnQueue(h) { for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= h; if (q.t <= 0 && this.list.filter(live).length < CAP) { this.spawn(q.kind, q.d, q.o); this.queue.splice(i, 1); } } }

  // Hands out turns. Those who wait keep circling; those in front of the traveller go first.
  direct(h) {
    const m = this.me, T = this.tune; if (this.down || this.off) return; let busy = 0, any = null, bs = 1e9; const S = this.hold ? SIEGE[this.hold.level - 1] : SIEGE[Math.min(this.level, 4) - 1];
    // even places round the traveller, given out by where each one already is
    if ((this.slotT = (this.slotT || 0) - h) <= 0) { this.slotT = 0.5; const L = this.list.filter(e => live(e) && e.kind === 'shade' && e.state !== 'lurk'), x = anyPerp(m.up), y = cross(m.up, x); for (const e of L) { const v = tang(sub(e.pos, m.foot), m.up); e.ang = Math.atan2(dot(v, y), dot(v, x)); } L.sort((a, b) => a.ang - b.ang); const n = L.length; if (n) { let sx = 0, sy = 0; L.forEach((e, i) => { const a = e.ang - i / n * TAU; sx += Math.cos(a); sy += Math.sin(a); }); const base = Math.atan2(sy, sx) + 0.12; L.forEach((e, i) => { e.slot = base + i / n * TAU; }); } }
    for (const e of this.list) { if (e.state === 'wind' || e.state === 'lunge') busy++; if (e.state !== 'circle' || e.kind === 'warden' || e.ready > 0 || !this.reaches(e) || e.idle < 6 && this.between(e.pos, m.foot)) continue; const v = tang(sub(e.pos, m.pos), m.up), l = len(v) || 1, s = l * 0.15 - dot(v, m.f) / l * 1.5 - e.idle * 0.2; if (s < bs) { bs = s; any = e; } }
    for (const p of this.packs.values()) if (p.turn && (p.turn.k === 'wind' || p.turn.k === 'lunge')) busy++;
    const teach = this.hold && this.hold.teach && !this.hold.did.sweep && this.hold.t < 8; if (!any || teach || busy >= Math.min(T.most, S.most) || this.next > 0) return;
    const behind = dot(sub(any.pos, m.pos), m.f) < 0; any.state = 'wind'; any.t = 0; any.idle = 0; any.windT = Math.max(WIND_MIN, (any.kind === 'wisp' ? 0.7 : any.S.wind) * T.wind + (behind ? 0.2 : 0)); any.dir = null; this.next = (S.gap + this.r.range(-0.15, 0.4)) * T.gap;
  }
  // Close enough, and not out of reach overhead.
  reaches(e) { const m = this.me, v = sub(m.foot, e.pos), y = dot(v, e.up), l = len(tang(v, e.up)); return e.kind === 'wisp' ? len(v) < (m.fly ? 60 : 22) : l < 9 && y < 1.6 && y > -3; }

  think(e, h) {
    const m = this.me, W = this.W, b = this.body, T = this.tune; if (e.kind === 'warden') wardenOf(e.look).tick?.(this, e, h); e.t += h; e.ready -= h; e.idle += h; e.bump = Math.max(0, e.bump - h); e.up = W.dir(b, e.pos); const flat = tang(sub(m.foot, e.pos), e.up), l = len(flat) || 1e-6, to = mul(flat, 1 / l), way = dist(e.pos, m.pos);
    if (e.state === 'burn') { e.dissolve = Math.min(1, e.dissolve + h / (e.kind === 'warden' ? 2.4 : 0.9)); e.vel = mul(e.vel, Math.exp(-5 * h)); this.shift(e, h); if (e.dissolve >= 1) e.gone = true; return; }
    if (e.state === 'flee') { e.dissolve = Math.min(1, e.dissolve + h / 1.4); e.vel = mix3(e.vel, mul(to, -8), damp(3, h)); this.shift(e, h); if (e.dissolve >= 1) e.gone = true; return; }
    if (e.kind === 'warden' && !e.course && (e.fellT = num(e.fellT) - h) <= 0) { e.fellT = 0.2; this.fell(e.pos, e.state === 'rise' ? 3 + 6 * e.t : 8.5); if (this.hold) this.bow(this.hold.L.p, 30); }
    if (e.state === 'rise') { e.dissolve = Math.max(0, 1 - e.t / 1.1); e.f = level(mix3(e.f, to, damp(5, h)), e.up, e.f); this.shift(e, h); if (e.t >= 1.1) { e.dissolve = 0; e.state = e.lurk ? 'lurk' : 'circle'; e.t = 0; } return; }
    // light keeps them out, and nobody is followed for ever
    if (!e.siege && m.safe && e.kind !== 'warden' && e.state !== 'lurk') { this.leave(e); return; } const most = m.fly ? 160 : m.ride ? 110 : 85; if (!e.siege && e.state !== 'lurk') { e.far = way > most ? e.far + h : 0; if (e.far > 3) { this.leave(e); return; } }
    if (e.siege && e.kind !== 'warden' && (way > 75 && e.t > 2 || e.idle > 24)) { this.again(e); return; }
    if (e.kind === 'warden') return this.warden(e, h, to, l); if (e.kind === 'wisp') return this.wisp(e, h);
    if (e.state === 'lurk') return this.lurk(e, h, to, l);
    let want = [0, 0, 0], quick = 9, face = to; const pace = m.ride ? clamp(m.speed + 1.5, 8.2, 12.5) : 8.2;
    if (e.state === 'circle') { const x = anyPerp(m.up), y = cross(m.up, x), a = e.slot + this.time * 0.22, R = 5.6 + 1.1 * Math.sin(this.time * 0.9 + e.ph), goal = mad(mad(m.foot, x, Math.cos(a) * R), y, Math.sin(a) * R), v = tang(sub(goal, e.pos), e.up), d = len(v); want = mul(v, Math.min(d * 2.2, l > 14 ? pace : 5.5) / (d || 1)); if (l < 3.2) want = mad(want, to, -3); face = l > 14 ? want : to; }
    else if (e.state === 'wind') { const k = sat(e.t / e.windT); e.wind = k; if (k < 0.7) want = mul(to, l > 4.4 ? 3.2 : l < 3 ? -2 : 0); else if (!e.dir) e.dir = to; if (e.dir) face = e.dir; if (l > 13) { e.state = 'circle'; e.wind = 0; e.ready = 0.6; } else if (k >= 1) { e.state = 'lunge'; e.t = 0; e.wind = 0; e.strike = 0; e.did = false; e.dir = e.dir || to; } }
    else if (e.state === 'lunge') { e.strike = sat(e.t / 0.36); want = mul(e.dir, 13.5); quick = 30; face = e.dir; if (!e.did) { const y = dot(sub(m.foot, e.pos), e.up); if (l < 1.35 + 0.35 * e.scale + (m.ride ? num(m.ride.ai?.r, 0.8) : 0) && y < (m.ride ? 1.8 : 1.05) && y > -2.2) { e.did = true; this.land(e, e.S.dmg); if (!live(e) || e.state !== 'lunge') return; } } if (e.t >= 0.36) { e.state = 'rest'; e.t = 0; e.strike = 0; } }
    else if (e.state === 'rest') { want = mul(to, -0.8); if (e.t > 0.95) { e.state = 'circle'; e.ready = this.r.range(1, 2) * Math.max(0.6, e.S.gap) * T.gap; } }
    else if (e.state === 'stun') { e.wind = e.strike = 0; if (e.t > num(e.stunT, 0.6)) { e.state = 'circle'; e.t = 0; e.ready = Math.max(e.ready, 0.7); } }
    for (const o of this.list) if (o !== e && o.kind === 'shade' && live(o)) { const v = tang(sub(e.pos, o.pos), e.up), d = len(v); if (d < 2.2 && d > 1e-4) want = mad(want, v, (2.2 - d) * 3 / d); }
    if (e.state !== 'lunge') want = this.steer(e, want); e.vel = mix3(e.vel, want, damp(e.bump > 0 ? 3 : quick, h)); e.f = level(mix3(e.f, face, damp(9, h)), e.up, e.f); this.shift(e, h); if (e.state === 'lunge' && e.struck > 6) this.crash(e);
  }
  // One blow lands, or is turned back on whoever gave it.
  land(e, n) { const r = this.blow(n * (e.force || 1), e.pos, e.kind); if (r === 'turn') { const from = this.me.foot; if (e.kind === 'warden') { e.state = 'stun'; e.t = 0; e.stunT = 3; e.strike = e.wind = 0; this.hurt(e, 4, from, 0); } else { this.hurt(e, TOOL.turn.dmg, from, 11); if (live(e)) { e.state = 'stun'; e.t = 0; e.stunT = 1.6; e.strike = e.wind = 0; } } this.each('turned', e); } return r; }
  // Stuck or left behind in a siege: sinks away and rises again nearer.
  again(e) { const S = this.hold; if (!S) { this.leave(e); return; } const near = dist(this.me.foot, S.L.p) < 60 ? this.me.foot : S.L.p, d0 = this.W.dir(this.body, near), a = this.r() * TAU, x = anyPerp(d0), d = norm(mad(mad(d0, x, Math.cos(a) * 15 / this.body.R), cross(d0, x), Math.sin(a) * 15 / this.body.R)); e.alt = this.W.surface(this.body, d) + (e.kind === 'wisp' ? 5 : 0); e.pos = this.W.at(this.body, d, e.alt); e.up = d; e.vel = [0, 0, 0]; e.state = 'rise'; e.t = 0; e.idle = 0; e.dissolve = 1; e.wind = e.strike = 0; }
  // Drifts about an unlit lantern until somebody comes too close. Before the first lantern is lit it only backs away.
  lurk(e, h, to, l) { const m = this.me, a = this.time * 0.07 * e.side + e.ph, up = this.W.dir(this.body, e.home), x = anyPerp(up), y = cross(up, x), R = 17 + 5 * Math.sin(this.time * 0.13 + e.ph), g = mad(mad(e.home, x, Math.cos(a) * R), y, Math.sin(a) * R); let v = tang(sub(g, e.pos), e.up), d = len(v) || 1; v = this.steer(e, mul(v, Math.min(d, 2.4) / d)); if (l < 14 && m.out) { if (m.ever > 0 && l < 8) { e.state = 'circle'; e.roam = true; e.t = 0; e.ready = 1; } else v = mul(to, -3.2); } e.vel = mix3(e.vel, v, damp(2.5, h)); e.f = level(mix3(e.f, l < 30 ? to : v, damp(3, h)), e.up, e.f); this.shift(e, h); if (l > 280 || !m.dark) this.leave(e); }

  // Moves along the ground, or through the air above it. Steep walls are climbed slowly instead of jumped.
  shift(e, h) {
    const b = this.body, W = this.W, S = this.hold; let p = mad(e.pos, e.vel, h); if (!fin(p)) { e.gone = true; return; } e.struck = e.kind !== 'warden' && live(e) && e.state !== 'rise' ? this.block(e, p, BODY[e.kind].r * 0.75 * e.scale) : 0;
    if (e.kind === 'wisp') { let d = W.dir(b, p), y = len(sub(p, b.pos)) - b.R; const lo = W.surface(b, d) + 1.1; if (y < lo) { const up = dot(e.vel, d); e.vel = mul(mad(e.vel, d, up < 0 ? -up : 0), Math.exp(-2.5 * h)); y = lo; p = W.at(b, d, y); } e.pos = p; e.alt = y; e.up = d; e.speed = len(e.vel); return; }
    if (S && e.kind === 'shade') { // the terraces stay clear
      const v = tang(sub(p, S.L.p), e.up), d = len(v); if (d < 6.8 && d > 1e-4 && Math.abs(dot(sub(p, S.L.p), e.up)) < 20) p = mad(p, v, (6.8 - d) / d * damp(12, h)); }
    let d = W.dir(b, p), g = W.surface(b, d); const rise = g - e.alt, can = (e.kind === 'warden' ? 5 : 12) * h; if (rise > can + 0.02 && rise > 0.3) { p = mad(e.pos, sub(p, e.pos), can / rise); d = W.dir(b, p); g = W.surface(b, d); } e.alt = g > e.alt ? g : Math.max(g, e.alt - 16 * h); e.pos = W.at(b, d, e.alt); e.up = d; e.vel = tang(e.vel, d); e.speed = len(e.vel);
  }
  // Wisps fly in the traveller's own moving frame, but can only turn so hard: tight turns and full speed shake them off.
  wisp(e, h) {
    const m = this.me, T = this.tune, ship = m.fly, cap = ship ? 125 : m.ride ? 19 : 11, grip = ship ? 55 : m.ride ? 22 : 26, mv = m.speed > cap ? mul(m.vel, cap / m.speed) : m.vel, mid = mad(m.pos, m.up, 1), rel = sub(mid, e.pos), d = len(rel) || 1e-6, to = mul(rel, 1 / d); let want, lim = grip;
    if (e.state === 'circle' || e.state === 'rest') { let g; if (ship) { const v = m.speed > 5 ? norm(m.vel) : m.f, s = norm(cross(v, m.up)), a = e.ph + this.time * 0.5; g = mad(mad(mad(mid, v, -20 - 5 * Math.sin(a)), s, Math.sin(a * 0.7) * 16), m.up, 4 + 5 * Math.cos(a)); } else { const x = anyPerp(m.up), y = cross(m.up, x), a = e.ph + this.time * 0.55 * e.side; g = mad(mad(mad(mid, x, Math.cos(a) * 9), y, Math.sin(a) * 9), m.up, 3.2 + 1.2 * Math.sin(this.time * 1.3 + e.ph)); } const v = sub(g, e.pos), l = len(v); want = add(mv, mul(v, Math.min(l * 1.6, cap * 0.6 + 4) / (l || 1))); if (e.state === 'rest' && e.t > 1) { e.state = 'circle'; e.ready = this.r.range(1.2, 2.4) * Math.max(0.7, e.S.gap) * T.gap; } }
    else if (e.state === 'wind') { const k = (e.wind = sat(e.t / e.windT)); want = add(mv, mul(to, d > 9 ? 4 : -1.5)); if (k >= 1) { e.state = 'lunge'; e.t = 0; e.wind = 0; e.did = false; const dash = ship ? 34 : 17; e.dash = add(mv, mul(to, dash)); e.long = clamp(d / dash + 0.3, 0.4, 1.4); } }
    else if (e.state === 'lunge') { want = e.dash; lim = 220; e.strike = sat(e.t / e.long); if (!e.did && d < (ship ? 4.6 : m.ride ? 2.4 : 1.45)) { e.did = true; this.land(e, e.S.dmg * 0.75); if (!live(e) || e.state !== 'lunge') return; } if (e.t >= e.long) { e.state = 'rest'; e.t = 0; e.strike = 0; } }
    else { want = mul(mv, 0.5); if (e.t > num(e.stunT, 0.6)) { e.state = 'circle'; e.t = 0; e.ready = Math.max(e.ready, 0.8); } }
    for (const o of this.list) if (o !== e && o.kind === 'wisp') { const v = sub(e.pos, o.pos), l = len(v); if (l < 3 && l > 1e-4) want = mad(want, v, (3 - l) * 2 / l); }
    if (e.state !== 'lunge') { if (!ship) want = this.steer(e, want); const w = len(want), top = cap * 1.04; if (w > top) want = mul(want, top / w); } const dv = sub(want, e.vel), dl = len(dv), step = Math.min(dl, Math.max(lim * h, 0)); if (dl > 1e-9) e.vel = mad(e.vel, dv, step / dl); e.f = level(mix3(e.f, e.state === 'circle' && len(e.vel) > 6 ? e.vel : to, damp(8, h)), e.up, e.f); this.shift(e, h); if (e.state === 'lunge' && e.struck > 8) this.crash(e);
  }

  // ------------------------------------------------------------------ the warden
  // What it does and how it looks depends on the world: see wardens/index.js. Here is what they share: walking, the turns of the fight, the shells.
  begin(e, name, to) { const M = wardenOf(e.look).moves[name]; e.move = name; e.state = 'wind'; e.t = 0; e.paid = false; e.dir = to; e.windT = Math.max(WIND_MIN + 0.3, M.wind * [1, 0.9, 0.78][e.stage] * this.tune.wind); M.start?.(this, e, to); }
  warden(e, h, to, l) {
    const S = this.hold, T = this.tune, r = this.r, K = wardenOf(e.look), M = K.moves[e.move]; if (e.course && e.course.drive(e, h, to, l)) return; if (!S) { this.leave(e); return; } let want = [0, 0, 0]; const quick = [1, 0.9, 0.78][e.stage];
    if (e.state === 'shed') { if (e.t > 2.2) { e.state = 'circle'; e.t = 0; e.ready = 0.8; } }
    else if (e.state === 'circle') {
      const home = tang(sub(e.pos, S.L.p), e.up), hd = len(home) || 1e-6; if (l > 8) want = mul(to, WARDEN.walk * (1 + 0.35 * e.stage)); if (hd > WARDEN.leash && dot(want, home) > 0) want = mad(want, home, -dot(want, home) / (hd * hd)); const sp = len(want); if (sp > 0.1) { const o = mul(home, -1 / hd), x = dot(o, to), side = cross(e.up, o), turn = dot(side, to) >= 0 ? 1 : -1; if (x > 0 && hd * Math.sqrt(Math.max(0, 1 - x * x)) < 13.5 && hd < l + 6) want = mad(mul(side, turn * sp * 1.3), o, hd > 17 ? sp * 0.4 : 0); } /* the lantern is in the way: walk round it */ if (hd < 14) want = mad(want, home, (14 - hd) / hd);
      if (e.ready <= 0 && !this.down) { const pick = K.pick(this, e, l); if (pick) this.begin(e, pick, to); }
    } else if (e.state === 'wind') { M?.during?.(this, e, h, to, l); e.wind = sat(e.t / e.windT); if (e.wind >= 1) { e.state = 'lunge'; e.t = 0; e.wind = 0; this.taught[e.move] = num(this.taught[e.move]) + 1; if (M?.land) { M.land(this, e, to, l); if (e.state !== 'lunge') return; } } }
    else if (e.state === 'lunge') { const long = M?.strike || 0.5; if (M?.run) { M.run(this, e, h, to, l); if (e.state !== 'lunge') return; } e.strike = sat(e.t / long); if (e.t > long) { e.state = 'rest'; e.t = 0; e.strike = 0; } }
    else if (e.state === 'rest') { if (e.t > 1.7) { e.state = 'circle'; e.t = 0; e.ready = r.range(0.8, 1.6) * quick * T.gap; } }
    else if (e.state === 'stun') { if (e.t > num(e.stunT, 2)) { e.state = 'circle'; e.t = 0; e.ready = 1; } }
    if (K.move) want = K.move(this, e, h, want, to, l); if (e.slowT > 0) { e.slowT -= h; if (e.state === 'circle') want = mul(want, e.slowK); } e.vel = mix3(e.vel, want, damp(2.5, h)); e.f = level(mix3(e.f, e.state === 'wind' || e.state === 'lunge' ? e.dir || to : to, damp(2.2, h)), e.up, e.f); this.shift(e, h);
    if (e.state === 'circle' && e.stage > 0) { e.callT = num(e.callT, 14) - h; if (e.callT < 0) { e.callT = 16; if (this.list.filter(live).length < 4) this.call(2, e.stage > 1 ? 1 : 0, true, e.pos, 12, 18); } }
  }
  ground(p) { const d = this.W.dir(this.body, p); return this.W.at(this.body, d, this.W.surface(this.body, d)); }
  // Marked places where something is about to come down.
  stepZones(h) { const m = this.me; for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; if (!z) continue; if (!z.by || !live(z.by) || z.by.state === 'shed' || z.by.state === 'stun') { z.cut = true; this.zones.splice(i, 1); continue; } if (z.step) { if (z.step(this, z, h)) { const j = this.zones.indexOf(z); if (j >= 0) this.zones.splice(j, 1); } if (this.down) return; continue; } z.t += h; if (z.t < z.T) continue; this.zones.splice(i, 1); if (z.low) { this.say('slam', { pos: [...z.p], r: z.r, low: true }); continue; } const v = sub(m.foot, z.p), y = dot(v, m.up); this.say('slam', { pos: [...z.p], r: z.r, fall: !!z.fall }); if (!z.fall) this.fell(z.p, z.r * 0.7); if (len(tang(v, m.up)) < z.r && y < (z.fall ? 2.4 : 1.05) && y > -3) { this.land(z.by, z.n); if (this.down) return; } } }

  // ================================================================== sieges
  // Begins the fight for a lantern. A `clear` event tells the game to light it; with danger off that comes at once.
  siege(L) {
    if (!L || !fin(L.p) || L.lit || !this.body || !this.seen || this.down) return false; if (this.hold) return this.hold.L === L; if (this.off) { this.lit(L, 0); return true; } const m = this.me, level = this.level, S = SIEGE[level - 1], teach = level === 1 && m.ever === 0;
    this.hold = { L, level, S, T: S.T, k: 0, i: -1, n: S.waves.length, t: 0, lull: teach ? 2.2 : 1.2, teach, out: 0, did: {}, warden: null, came: false, ease: Math.max(0.55, 1 - 0.15 * (this.tries[L.id] || 0)) }; if (this.ember && this.ember.L === L) this.ember = null; this.wall = null; this.roam = null; for (const p of this.packs.values()) this.giveUp(p);
    for (const e of this.list) if (e.state === 'lurk' || e.roam) { this.leave(e); } if (this.flame && this.flame.L === L) { this.flame = null; this.hold.k = 0.36; this.hold.i = 0; } this.next = 1.5; this.say('siege', { lantern: L, level, teach }); return true;
  }
  stepSiege(h) {
    const S = this.hold, m = this.me, d = dist(m.pos, S.L.p); S.t += h; S.lull -= h; S.wt = num(S.wt) + h; if (S.L.lit) { this.hold = null; for (const e of this.list) this.leave(e); return; }
    if (d > 140 || m.mode === 'ship') { S.out += h; if (S.out > 6 || d > 2000) { this.hold = null; this.queue.length = this.zones.length = 0; for (const e of this.list) this.leave(e); this.tries[S.L.id] = (this.tries[S.L.id] || 0) + 1; this.say('lost', { lantern: S.L, why: 'left' }); return; } } else S.out = 0;
    let alive = 0, choke = 0; for (const e of this.list) if (live(e) && e.siege) { alive++; if (e.kind === 'shade' && dist(e.pos, S.L.p) < 8) choke++; } alive += this.queue.length; const last = S.i === S.n - 1, gate = S.i < 0 ? 0.02 : last ? 1 : (S.i + 1) / S.n, fight = S.S.warden && last;
    if (d < 50) { if (S.k < gate && !(fight && (alive || !S.came))) S.k = Math.min(gate, S.k + h / S.T * (alive === 0 ? (last ? 2.5 : 1.35) : 1) * Math.max(0.3, 1 - 0.25 * choke)); } else S.k = Math.max(0, S.k - 0.02 * h);
    if (!last && S.lull <= 0 && S.k >= gate - 1e-6 && alive <= (S.i < 0 ? 99 : S.level > 2 ? 1 : 0)) {
      S.i++; S.lull = 2; S.wt = 0; S.came = true; const [a, b] = S.S.waves[S.i], boss = S.S.warden && S.i === S.n - 1; if (boss) { const w = this.spawn('warden', this.clearing(S.L), { siege: true }); S.warden = w; if (w) { w.ready = 4; this.bow(S.L.p, 30); this.bow(w.pos, 16); this.say('warden', { stage: 0, pos: [...w.pos] }); } } else this.call(Math.max(a ? 1 : 0, Math.round(a * S.ease)), Math.round(b * S.ease), true, S.L.p, 22, 32); this.say('wave', { n: S.i + 1, of: S.n, lantern: S.L });
    }
    // somebody hovering out of reach gets company in the air
    if (this.skyT > 4 && !S.teach && !this.list.some(e => e.kind === 'wisp' && live(e))) { this.skyT = 0; this.call(0, 1, true, m.foot, 12, 16); }
    if (last && S.k >= 1 && alive === 0 && S.wt > 1) { this.hold = null; this.queue.length = this.zones.length = 0; this.lit(S.L, S.level); }
  }
  // Open ground beside the lantern, where trees do not hide the warden: not behind the lantern, not on top of the traveller.
  clearing(L) {
    const m = this.me, b = this.body, up = this.W.dir(b, L.p), v = level(sub(L.p, m.pos), up, m.f), T = this.trees(L.p, 48); let best = up, bs = 1e9;
    for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * TAU, d = norm(mad(up, rotAxis(v, up, a), 19 / b.R)), p = this.ground(mad(b.pos, d, b.R)), w = sub(p, m.pos), l = len(w) || 1, side = Math.min(a, TAU - a); let s = 6 * Math.max(0, 0.95 - side) + 0.6 * Math.abs(side - 1.3) + 2 * Math.max(0, 14 - l) + (1 - dot(this.W.normal(b, d, 5), d)) * 30 + (b.sea && this.W.height(b, d) < 0.5 ? 8 : 0); for (const t of T) { const q = sub(t, p), x = dot(sub(t, m.pos), w) / l; if (len(tang(q, up)) < 8) s += 0.5; if (x > 1 && x < l) { const o = len(tang(sub(sub(t, m.pos), mul(w, x / l)), up)); if (o < 5) s += 0.7; } } if (s < bs) { bs = s; best = d; } }
    return best;
  }
  // Tree trunks within r metres of p.
  trees(p, r) { return this.things(p, r).filter(s => !s.dome).map(s => s.p); }
  lit(L, level) { for (const e of this.list) this.burn(e); if (this.body) this.last[this.body.key] = L; delete this.tries[L.id]; this.ember = null; this.roamT = Math.max(this.roamT, 60); this.say('clear', { lantern: L, level, pos: [...L.p] }); }

  // ================================================================== wood and stone
  // Trunks and boulders within r metres of p, from the object tiles the renderer keeps. a and i say where a tile keeps one, so that it can be moved.
  things(p, r) {
    const T = this.R.tiles, out = [], b = this.body; if (!Array.isArray(T) || !b) return out; const o = sub(b.pos, p), up = this.W.dir(b, p);
    for (const t of T) {
      if (!t || !t.c || !t.rules || !t.lists || t.b && t.b !== b) continue; const x = t.c[0] + o[0], y = t.c[1] + o[1], z = t.c[2] + o[2]; if (len(tang([x, y, z], up)) > num(t.arc, 64) * 1.5 + r) continue; // tile centres lie at sea level, so only the level distance counts
      for (let k = 0; k < t.rules.length; k++) { const q = t.rules[k].slot, dome = q === 6; if (q > 2 && !dome) continue; const a = t.lists[k] || EMPTY; for (let i = 0; i + 5 < a.length; i += 6) { const X = a[i] + x, Y = a[i + 1] + y, Z = a[i + 2] + z; let n = a[i + 3]; if (this.sunk.length) { const g = this.sunk.find(g => !g.to && g.i === i && g.a === a); if (g) n = g.o[3]; } if (X * X + Y * Y + Z * Z < r * r && !(n < 0.35)) out.push({ p: [p[0] + X, p[1] + Y, p[2] + Z], r: dome ? n * 0.42 : 0.12 + n * 0.03, h: dome ? n * 0.75 : 60, dome, size: n, crown: dome ? null : crown(b, q), a, i }); } }
    }
    return out;
  }
  // The warden needs room: when it comes, trees and rocks round the lantern bow and sink, nearest first.
  bow(p, r) { if (!this.rocks.some(s => s.a)) { this.mapT = 0; this.survey(0); } for (const s of this.rocks) if (s.a) { const d = dist(s.p, p); if (d < r) this.fell(s.p, 0, d / 13); } }
  // What stands round the traveller, renewed now and then while something hostile is about.
  survey(h) {
    if ((this.mapT -= h) > 0 && this.mapP && dist(this.mapP, this.me.foot) < 9) return; this.mapT = 0.8; this.mapP = this.me.foot; if (this.list.length || this.hold || this.sunk.length) this.lastT = this.time; else if (this.time - num(this.lastT, -99) > 8) { if (this.rocks.length) this.rocks = []; return; }
    const near = this.me.fly ? 0 : 55; this.rocks = near ? this.things(this.me.foot, near) : []; for (const L of this.body.lanterns || EMPTY) if (L && fin(L.p) && dist(L.p, this.me.foot) < 120) this.rocks.push({ p: L.p, r: 4.6, h: 15 }); if (this.body.seven) for (const L of this.body.seven) this.rocks.push({ p: L.p, r: 1.6, h: 4.8, dome: true, a: EMPTY });
  }
  // Keeps p, where e is about to be, out of wood and stone. Speed into it is lost, the rest slides round. Returns how hard e struck it.
  block(e, p, r) {
    const u = e.up, v = e.vel; let hard = 0;
    for (const s of this.rocks) {
      const x = p[0] - s.p[0], y = p[1] - s.p[1], z = p[2] - s.p[2], hi = x * u[0] + y * u[1] + z * u[2]; if (hi > s.h || hi < -4) continue; const R = r + (s.dome ? s.r * Math.sqrt(1 - (Math.max(0, hi) / s.h) ** 2) : s.r), X = x - u[0] * hi, Y = y - u[1] * hi, Z = z - u[2] * hi, l = Math.hypot(X, Y, Z); if (l >= R || l < 1e-4) continue;
      const a = X / l, b = Y / l, c = Z / l, k = Math.min(R - l, 0.35), w = v[0] * a + v[1] * b + v[2] * c; p[0] += a * k; p[1] += b * k; p[2] += c * k; if (w >= 0) continue; hard = Math.max(hard, -w);
      const A = u[1] * c - u[2] * b, B = u[2] * a - u[0] * c, C = u[0] * b - u[1] * a, g = v[0] * A + v[1] * B + v[2] * C, t = -w * 0.8 * (Math.abs(g) > 0.3 ? Math.sign(g) : e.side || 1); v[0] += A * t - a * w; v[1] += B * t - b * w; v[2] += C * t - c * w;
    }
    return hard;
  }
  // Bends a wish to move round whatever stands ahead.
  steer(e, want) {
    const sp = len(want); if (sp < 0.5) return want; const d = mul(want, 1 / sp), u = e.up, r = size(e).r * e.scale + 0.5; let out = want;
    for (const s of this.rocks) { const v = sub(s.p, e.pos), hi = -dot(v, u); if (hi > s.h) continue; const f = tang(v, u), x = dot(f, d), far = 2.2 + s.r + sp * 0.35; if (x < 0 || x > far) continue; const q = mad(f, d, -x), l = len(q), need = s.r + r; if (l < need) out = mad(out, l > 0.05 ? q : cross(u, d), -sp * 1.3 * (1 - l / need) * (1 - x / far) / (l > 0.05 ? l : 1)); }
    return out;
  }
  // Is there a trunk or a boulder between two places on the ground?
  between(a, b) { const u = this.me.up, v = tang(sub(b, a), u), l = len(v); if (l < 1) return false; for (const s of this.rocks) { if (s.h < 1.2) continue; const q = tang(sub(s.p, a), u), x = dot(q, v) / l; if (x > 0.3 && x < l - 0.3 && len(mad(q, v, -x / l)) < s.r + 0.25) return true; } return false; }
  // A rush that ends against wood or stone: the traveller can use the land as a shield.
  crash(e) { e.state = 'stun'; e.t = 0; e.stunT = 1.5; e.wind = e.strike = 0; e.vel = mul(e.vel, -0.25); this.say('crash', { pos: mad(e.pos, e.up, e.kind === 'wisp' ? 0 : 0.8), kind: e.kind }); e.hp -= 0.8; e.hurt = sat(1 - e.hp / e.max); if (e.hp <= 0) this.burn(e); }
  // The warden's dark pulls trees and boulders under. They grow back once it is gone.
  fell(p, r, wait = 0) {
    for (const s of this.rocks) { if (!s.a || s.h < 0 || len(tang(sub(s.p, p), this.me.up)) > r + s.r) continue; s.h = -9; let q = this.sunk.find(q => q.a === s.a && q.i === s.i); if (!q) { q = { a: s.a, i: s.i, o: [s.a[s.i], s.a[s.i + 1], s.a[s.i + 2], s.a[s.i + 3]], p: s.p, up: this.W.dir(this.body, s.p), k: 0, to: 0, wait: 0 }; this.sunk.push(q); if (!wait || this.sunk.length % 3 === 0) this.say('fell', { pos: [...s.p], size: s.size, dome: s.dome }); } if (!q.to) { q.to = 1; q.wait = wait; } }
  }
  // A tree or boulder that hides the traveller from the eye bows out of the way, and stays down while the traveller is near it.
  part(s) { let q = this.sunk.find(q => q.a === s.a && q.i === s.i); if (!q) { q = { a: s.a, i: s.i, o: [s.a[s.i], s.a[s.i + 1], s.a[s.i + 2], s.a[s.i + 3]], p: s.p, up: this.W.dir(this.body, s.p), k: 0, to: 1, wait: 0 }; this.sunk.push(q); } s.h = -9; q.to = 1; q.wait = 0; q.eye = 3; }
  stepSunk(h) {
    if (!this.sunk.length) return; const w = this.hold && this.hold.warden, on = w && live(w); for (let i = this.sunk.length - 1; i >= 0; i--) {
      const q = this.sunk[i]; if (q.eye > 0 && (this.danger < 0.3 || dist(q.p, this.me.foot) > 9 + q.o[3])) q.eye -= h; if (!on && q.to && !(q.eye > 0)) { q.to = 0; q.wait = 0.8 + dist(q.p, this.me.foot) / 16; } if ((q.wait -= h) > 0) continue; const k = clamp(q.k + (q.to ? h / (q.eye > 0 ? 0.45 : 1.2) : -h / 2.2), 0, 1); if (k === q.k) { if (!q.to) this.sunk.splice(i, 1); continue; } q.k = k; if (k === 0) { for (let c = 0; c < 4; c++) q.a[q.i + c] = q.o[c]; continue; }
      const e = ss(0, 1, k); for (let c = 0; c < 3; c++) q.a[q.i + c] = q.o[c] - q.up[c] * q.o[3] * 0.4 * e; q.a[q.i + 3] = q.o[3] * (1 - 0.985 * e);
    }
  }
  regrow() { for (const q of this.sunk || EMPTY) for (let c = 0; c < 4; c++) q.a[q.i + c] = q.o[c]; this.sunk = []; }

  // ================================================================== away from the lanterns
  wander(h) {
    const m = this.me, r = this.r; let dark = 0, roaming = 0; for (const e of this.list) if (live(e)) { if (e.state === 'lurk' || e.lurk && e.state === 'rise') dark++; else if (e.roam) roaming++; } if (this.roam && !roaming && !this.queue.length) { this.roam = null; this.roamT = r.range(70, 130); this.say('calm', {}); }
    // the dark gathers round an unlit lantern
    if ((this.lurkT -= h) <= 0) { this.lurkT = 1.5; if (m.dark && m.darkD < 170 && !m.safe && m.out && !this.roam) { const want = Math.max(1, Math.round((this.level > 2 ? 3 : 2) * this.tune.count)); if (dark < want) { const d0 = this.W.dir(this.body, m.dark.p), x = anyPerp(d0), a = r() * TAU, d = norm(mad(mad(d0, x, Math.cos(a) * 18 / this.body.R), cross(d0, x), Math.sin(a) * 18 / this.body.R)); if (dist(this.W.at(this.body, d, this.W.surface(this.body, d)), m.pos) > 16) this.spawn('shade', d, { lurk: true, home: m.dark.p }); else this.lurkT = 0.2; } else this.lurkT = 8; } }
    if (m.awake || m.safe || m.ever === 0) return; const hunted = [...this.packs.values()].some(p => p.mode === 'circle');
    if (m.fly) { const near = m.off < 350 && m.speed < 260 && (this.night > 0.5 || m.darkD < 4000); if (near && !this.roam && (this.chaseT -= h) <= 0) { this.chaseT = r.range(100, 200); this.chase(2 + (this.level > 2 ? 1 : 0) + (this.level > 3 ? 1 : 0)); } return; }
    if (!m.out || this.night < 0.7 || this.roam || hunted || this.wall || m.darkD < 170) return; if ((this.roamT -= h) > 0) return;
    this.roamT = r.range(70, 130); if (m.ride && m.off > 10) { this.chase(2); return; } this.roam = { t: 0 }; const n = 2 + (this.level > 2 ? 1 : 0); this.call(n, m.ride ? 1 : 0, false, m.foot, 38, 50, { roam: true, dir: rotAxis(m.f, m.up, r.range(-1.1, 1.1)) }); this.say('stir', { pos: [...m.pos] });
  }
  // Wisps rise behind a rider or a low ship.
  chase(n) { const m = this.me, v = level(m.vel, m.up, m.f), k = Math.max(1, Math.round(n * this.tune.count)), far = m.fly ? 70 : 26, s = cross(m.up, v); this.roam = { t: 0 }; for (let i = 0; i < k; i++) { const p = mad(mad(m.pos, v, -far - 4 * i), s, (i - (k - 1) / 2) * 9), d = this.W.dir(this.body, p), e = this.spawn('wisp', d, { roam: true, high: Math.max(4, m.off + 5) }); if (e) e.vel = mul(m.vel, m.speed > 110 ? 110 / m.speed : 1); } this.say('stir', { pos: [...m.pos], kind: 'wisp' }); }

  // ================================================================== living hunters
  // Packs of animals whose species says hunter: true. Light drives them off; they are never killed.
  hunt(h) {
    const F = this.fauna, m = this.me; if (!F || !Array.isArray(F.list)) { if (this.packs.size) this.packs.clear(); return; }
    this.huntT = Math.max(0, this.huntT - h); if ((this.scanT -= h) <= 0) { this.scanT = 0.3; const now = new Map(); for (const a of F.list) { if (!a || !a.ai || a.ai.dead || a.friend || a.young || !fin(a.pos) || !(a.sp?.def?.hunter === true) || dist(a.pos, m.pos) > 130) continue; const k = a.ai.h || a, g = now.get(k); if (g) g.push(a); else now.set(k, [a]); }
      for (const [k, g] of now) { let p = this.packs.get(k); if (!p) this.packs.set(k, (p = { m: g, mode: 'idle', t: 0, cool: this.r.range(2, 8), grit: 0, turn: null, next: 2, ph: this.r() * TAU, spin: this.r.sign(), cmd: 0, seen: 0 })); p.m = g; p.seen = this.time; } for (const [k, p] of this.packs) if (this.time - p.seen > 1 && !now.has(k)) this.packs.delete(k); }
    const may = m.out && !m.safe && !m.awake && !this.hold && !this.down && !this.wall && !this.flame && !this.roam && !(m.ride && (m.off > 6 || num(m.ride.sp?.def?.height) * num(m.ride.scale, 1) > 7.5)); let other = false; for (const p of this.packs.values()) if (p.mode === 'stalk' || p.mode === 'circle') other = true;
    for (const p of this.packs.values()) {
      p.t += h; p.cool -= h; p.next -= h; p.cmd -= h; const tell = p.cmd <= 0; if (tell) p.cmd = 0.1; p.m = p.m.filter(a => a && a.ai && !a.ai.dead && !a.friend && fin(a.pos)); if (!p.m.length) { p.mode = 'idle'; p.turn = null; continue; } let near = 1e9; for (const a of p.m) near = Math.min(near, dist(a.pos, m.pos));
      if (p.mode === 'idle') { if (may && !other && p.cool <= 0 && this.huntT <= 0 && near < 75) { p.mode = 'stalk'; p.t = 0; p.long = this.r.range(5, 9); p.grit = 3 + 1.5 * p.m.length; other = true; this.say('stalk', { pos: [...p.m[0].pos], a: p.m[0] }); } continue; }
      if (p.mode === 'gone') { if (tell) for (const a of p.m) this.send(a, mad(a.pos, level(sub(a.pos, m.pos), m.up, a.f), 60), num(a.sp?.def?.run, 8), { fear: 1 }); if (p.t > (p.beaten ? 9 : 4)) { p.mode = 'idle'; p.cool = p.beaten ? this.r.range(120, 180) : this.r.range(45, 80); } continue; }
      if (!may || near > 110 || p.t > 60) { this.giveUp(p); continue; } const n = p.m.length, x = anyPerp(m.up), y = cross(m.up, x), run = num(p.m[0].sp?.def?.run, 9), walk = num(p.m[0].sp?.def?.walk, 1.7); p.ph += p.spin * 0.16 * h;
      const ring = (a, i, R, v) => { const w = p.ph + i / n * TAU; this.send(a, mad(mad(m.foot, x, Math.cos(w) * R), y, Math.sin(w) * R), v, { alert: 0.6 }, mad(m.pos, m.up, 1.4)); }; for (const a of p.m) { a.ai.fear = 0; a.ai.flee = 0; }
      if (p.mode === 'stalk') { if (tell) p.m.forEach((a, i) => ring(a, i, 27, walk * 2.2)); if (p.t > p.long && m.ever > 0 && near < 60) { p.mode = 'circle'; p.t = 0; p.next = 1.6; } else if (p.t > 25) this.giveUp(p); continue; }
      const Q = p.turn; if (Q && !p.m.includes(Q.a)) p.turn = null; else if (Q) this.pounce(p, Q, h, tell, walk, run); if (tell) p.m.forEach((a, i) => { if (!p.turn || p.turn.a !== a) ring(a, i, 12 + num(a.ai.r, 1), dist(a.pos, m.pos) > 24 ? run * 0.8 : walk * 2.4); });
      if (!p.turn && p.next <= 0) { let best = null, bs = 1e9; for (const a of p.m) { const d = dist(a.pos, m.pos), s = d - dot(level(sub(a.pos, m.pos), m.up, m.f), m.f) * 4 + (a === p.was ? 8 : 0); if (d < 22 && s < bs) { bs = s; best = a; } } if (best) p.turn = { a: best, k: 'aim', t: 0, T: Math.max(WIND_MIN, 0.8 * this.tune.wind) }; else p.next = 0.4; }
    }
  }
  // Turn towards the traveller, crouch, rush along a fixed line, swing wide and rejoin the ring. Heavy animals turn slowly, so they line up first.
  pounce(p, Q, h, tell, walk, run) {
    const m = this.me, a = Q.a, r = num(a.ai.r, 1); Q.t += h; const v = tang(sub(m.foot, a.pos), m.up), l = len(v) || 1e-6;
    if (Q.k === 'aim') { if (tell) this.send(a, m.foot, l > 12 ? walk * 2.4 : walk * 0.9, { alert: 0.8 }, mad(m.pos, m.up, 1.2)); const face = dot(level(a.f, m.up), v) / l; if (Q.t > 0.3 && face > 0.93 && l > r + 2) { Q.k = 'wind'; Q.t = 0; } else if (Q.t > 5) { Q.k = 'away'; Q.t = 0; } }
    else if (Q.k === 'wind') { if (tell) this.send(a, m.foot, walk * 0.5, { alert: 1 }, mad(m.pos, m.up, 1)); if (Q.t >= Q.T) { Q.k = 'lunge'; Q.t = 0; Q.did = false; Q.to = mad(m.foot, mul(v, 1 / l), 8); this.say('lunge', { pos: [...a.pos], a }); } }
    else if (Q.k === 'lunge') { if (num(a.speed) < walk * 2.3) a.speed = num(a.speed) + run * 0.9 * h; /* pushes off hard */ if (tell) this.send(a, Q.to, run * 1.15, { alert: 1 }); const y = Math.abs(dot(sub(m.foot, a.pos), m.up)); if (!Q.did && l < r + 1.8 + (m.ride ? num(m.ride.ai?.r, 0.8) : 0) && dot(level(a.f, m.up), v) > -0.1 * l && y < 3.2 && num(a.speed, 9) > 3) /* a long forelimb swipes in passing */ { Q.did = true; if (this.blow(9, a.pos, 'hunter') === 'turn') this.scold(p, a, 3, m.pos); if (p.mode !== 'circle') return; } if (Q.t > 2.2 || dist(a.pos, Q.to) < 2.5 + r) { Q.k = 'away'; Q.t = 0; } }
    else { if (tell) this.send(a, mad(a.pos, mul(v, -1 / l), 12), run * 0.6, { alert: 0.4 }); if (Q.t > 1.4) { p.turn = null; p.was = a; p.next = this.r.range(0.8, 1.8) * this.tune.gap; } }
  }
  // Light in a hunter's face: the whole pack loses heart.
  scold(p, a, n, from) { if (p.mode === 'gone') return; if (p.mode === 'idle') { p.grit = 3 + 1.5 * p.m.length; p.mode = 'stalk'; p.t = 0; p.long = 6; } p.grit -= n; if (p.turn && p.turn.a === a) { p.turn.k = 'away'; p.turn.t = 0; } this.say('flinch', { pos: [...a.pos], a }); if (p.grit <= 0) { p.beaten = true; this.giveUp(p, true); this.gain(LIGHT.driven); this.say('driven', { pos: [...a.pos], a, light: LIGHT.driven }); } }
  giveUp(p, beaten = false) { if (p.mode === 'gone' || p.mode === 'idle') return; this.huntT = beaten ? 90 : 40; p.mode = 'gone'; p.t = 0; p.turn = null; p.beaten = beaten; }
  send(a, goal, pace, want, look) { const F = this.fauna; if (F && typeof F.command === 'function' && fin(goal)) try { F.command(a, goal, pace, { want, look }); } catch { /* an animal that will not listen */ } }

  // ================================================================== friends
  // Befriended animals join in. Tired ones fall back and recover.
  allies(h) {
    const F = this.fauna, m = this.me; if (!F || !Array.isArray(F.list)) return; const foe = this.list.some(e => live(e) && e.state !== 'rise' && e.state !== 'lurk'); if (m.ride && foe) this.ram(m.ride, m.speed, 1.6, h, true); this.helpT = num(this.helpT) - h; const tell = this.helpT <= 0; if (tell) this.helpT = 0.1; if (!foe && !tell) return;
    for (const a of F.list) {
      if (!a || !a.friend || a.young || a === m.ride || !a.ai || a.ai.dead || !fin(a.pos) || dist(a.pos, m.pos) > 60) continue; let q = this.friends.get(a); if (!q) this.friends.set(a, (q = { nerve: 3, rest: 0, cd: 0 }));
      const el = tell ? 0.1 : 0; q.rest -= el; q.cd -= el; const ground = (a.ai.T?.group || 'ground') === 'ground'; if (q.rest > 0) { if (tell && ground && foe) this.send(a, mad(m.foot, level(sub(a.pos, m.pos), m.up, m.f), 34), num(a.sp?.def?.run, 6) * 0.8, { fear: 0.6 }); continue; } if (q.nerve <= 0) q.nerve = 3; if (!foe) continue;
      let best = null, bd = ground ? 38 : 14; for (const e of this.list) if (live(e) && e.state !== 'rise' && e.state !== 'lurk' && (ground ? e.kind !== 'wisp' : e.kind === 'wisp')) { const d = dist(e.pos, a.pos); if (d < bd) { bd = d; best = e; } } if (!best) continue;
      if (ground && tell && q.cd <= 0) this.send(a, best.pos, num(a.sp?.def?.run, 6), { alert: 1 }); if (q.cd <= 0 && bd < num(a.ai.r, 1) + (ground ? 1.5 : 4) + size(best).r && (num(a.speed) > 1.5 || !ground)) { q.cd = 2.8; const struck = best.state === 'wind' || best.state === 'lunge'; this.hurt(best, 1.4, a.pos, 7); this.say('help', { a, pos: [...best.pos] }); q.nerve -= struck ? 1.5 : 0.5; if (q.nerve <= 0) this.rest(a, 20); }
    }
  }
  rest(a, s) { if (a && typeof a === 'object') { this.friends.set(a, { nerve: 0, rest: s, cd: 0 }); this.say('tired', { a, pos: fin(a.pos) ? [...a.pos] : null }); } }
  // A mount at speed bowls shades over and scatters wisps.
  ram(a, speed, n) { if (speed < 6) return; const r = num(a.ai?.r, 1); for (const e of [...this.list]) if (live(e) && e.state !== 'rise' && e.kind !== 'warden' && this.time - num(e.rammed, -9) > 1 && dist(e.pos, a.pos) < r + 1.3) { e.rammed = this.time; this.hurt(e, n, a.pos, 9); } }

  // ================================================================== the carried flame
  // Some lanterns have lost their flame: it lies a run away, and fades while it is carried back.
  near() { if (this.course) return this.course.near(); const E = this.ember, m = this.me, G = this.gift; if (G && !this.hold && !this.down && !this.flame && m.mode === 'foot' && dist(G.p, m.foot) < 4.5) return { text: 'Hold to take the flame', t: 1.2, fn: () => this.take(G) }; return E && !this.flame && !this.hold && !this.down && m.out && dist(E.p, m.foot) < 6 ? { text: 'Hold to lift the ember', t: 0.8, fn: () => this.carry(E.L, E.p) } : null; }
  carry(L, from) { if (this.off || this.down || this.hold || !L || !fin(L.p) || L.lit) return false; const p = fin(from) ? from : this.me.foot, D = dist(p, L.p); if (D > 3000) return false; this.flame = { L, life: 1, T: D / 5.4 + 12, D, chased: false }; this.ember = null; this.say('flame', { start: true, lantern: L, seconds: this.flame.T }); return true; }
  stepFlame(h) {
    const m = this.me, f = this.flame; if (f) {
      f.life -= h / f.T; const d = dist(m.foot, f.L.p); if (f.L.lit) { this.flame = null; return; } if (!f.chased && d < f.D * 0.66 && d > 60 && !this.down) { f.chased = true; this.roam = { t: 0 }; this.call(this.setting === 'full' ? 3 : 2, 0, false, m.foot, 24, 30, { roam: true, dir: level(sub(m.foot, f.L.p), m.up, m.f) }); this.say('stir', { pos: [...m.pos] }); }
      if (d < 11 && m.out) { const L = f.L; this.say('flame', { done: true, lantern: L }); this.gain(10); if (!this.siege(L)) this.flame = null; } else if (f.life <= 0 || m.mode === 'ship') { this.flame = null; this.emberT = 20; this.say('flame', { done: false, lantern: f.L }); } return;
    }
    if ((this.emberT -= h) > 0) return; this.emberT = 1; if (this.hold || this.down || !m.out) return; const L = m.dark; if (!L || (this.level !== 2 && this.level !== 4) || m.darkD > 900) { this.ember = null; return; } if (this.ember && this.ember.L === L) return;
    const b = this.body, W = this.W, r = rng(hash(num(b.seed), Math.round(num(L.h) * 100), 31)), d0 = W.dir(b, L.p), x = anyPerp(d0), y = cross(d0, x); let best = null, bs = 1e9; for (let i = 0; i < 16; i++) { const a = r() * TAU, R = r.range(260, 400), d = norm(mad(mad(d0, x, Math.cos(a) * R / b.R), y, Math.sin(a) * R / b.R)), g = W.height(b, d); if (b.sea && g < 1.5) continue; const s = (1 - dot(W.normal(b, d, 3), d)) * 200 + Math.abs(g - W.height(b, d0)) * 0.4; if (s < bs) { bs = s; best = W.at(b, d, W.surface(b, d)); } } if (best) this.ember = { L, p: best };
  }

  // ================================================================== the storm wall
  // A front that sweeps the land. Outrun it, or reach a lit lantern, the ship, or the lee of a hill.
  storm(o = {}) {
    const m = this.me, b = this.body; if (this.off || !b || !b.atm || !this.seen || this.wall || this.hold || this.down) return false; const dir = level(o.dir, m.up, rotAxis(m.f, m.up, this.r.range(-0.9, 0.9))), start = num(o.from, 240); this.wall = { o: mad(m.foot, dir, -start), dir, s: 0, v: num(o.speed, m.ride ? HAZE.ride : HAZE.foot), t: 0, start, lee: false, leeT: 0, inn: 0 }; this.say('storm', { dir, seconds: start / this.wall.v }); return true;
  }
  stepStorm(h) {
    const m = this.me, w = this.wall, b = this.body; if (!w) { this.haze = Math.max(0, this.haze - h); this.push = [0, 0, 0]; this.dust(); if (m.out && !m.safe && !m.awake && !this.hold && !this.down && !this.flame && !this.roam && m.ever > 1 && b.atm && num(b.wind) >= 0.6 && (this.stormT -= h) <= 0) { this.stormT = this.r.range(500, 950); this.storm(); } return; }
    w.t += h; w.s += w.v * h; const x = dot(sub(m.foot, w.o), w.dir) - w.s; w.x = x; const end = how => { this.wall = null; this.say('storm', { done: true, how }); }; if (m.mode === 'ship' || m.safe) return end('shelter'); if (x > w.start * 2.2) return end('outrun'); if (x < -HAZE.deep || w.t > 150) return end('passed');
    if ((w.leeT -= h) <= 0) { w.leeT = 0.4; w.lee = false; const g = this.W.surface(b, m.up); for (const q of [10, 22, 36]) if ((this.W.surface(b, norm(mad(m.up, w.dir, -q / b.R))) - g) / q > 0.27) w.lee = true; if (this.fauna && this.fauna.alarm && Math.abs(x) < 200) try { this.fauna.alarm(mad(m.foot, w.dir, -Math.max(20, x)), 110, 0.6, 0.9); } catch { /* no animals here */ } }
    const deep = ss(4, -14, x) * ss(-HAZE.deep, -HAZE.deep + 40, x) * (w.lee ? 0.25 : 1); this.haze = mix(this.haze, Math.max(deep, 0.3 * ss(90, 0, x)), damp(2.5, h)); this.push = mul(w.dir, deep * 3.2); if (deep > 0.4 && (this.stormHit += h) > 0.8) { this.stormHit = 0; this.blow(this.setting === 'light' ? 2 : 1, mad(m.pos, w.dir, -5), 'storm', { soft: true }); } this.dust();
  }
  dust() { const k = this.haze; this.parts.length = 0; if (k < 0.03 || !this.wall && k < 0.1) return; const d = this.wall ? (this.blowDir = this.wall.dir) : this.blowDir || [1, 0, 0], g = this.body && this.body.pal && this.body.pal.sand, c = g || [0.6, 0.5, 0.4]; this.parts.push({ size: 60, r: 0.016, n: Math.round(1600 * k), vel: mul(d, 24), col: mul(c, 1.3), a: 0.5 * k, streak: 5 }); }

  // ================================================================== for the screens
  // The bar in the middle of the display, or null.
  get fight() {
    const S = this.hold; if (this.course) return this.course.fight; if (S) { const w = S.warden && live(S.warden) ? S.warden : null; if (w) return { kind: 'warden', name: 'The warden', step: w.stage + 1, steps: 3, value: sat((w.stage + w.hurt) / 3) }; return { kind: 'siege', name: S.L.name ? 'Keep ' + S.L.name.replace(/^The /, 'the ') + ' alight' : 'Keep the flame alive', step: Math.max(1, S.i + 1), steps: S.n, value: sat(S.k) }; }
    if (this.flame) return { kind: 'flame', name: 'Carry the flame home', step: 0, steps: 1, value: sat(this.flame.life), text: '' }; return null;
  }
  get gather() { return this.pulling ? this.pull : 0; }
  // Whoever matters most to the eye right now, or null: whoever is about to strike, then the warden, then the nearest.
  focus() { const m = this.me; let best = null, bs = 1e9; for (const e of this.list) { if (!live(e) || e.state === 'lurk') continue; const d = dist(e.pos, m.pos), big = e.kind === 'warden'; if (d > (big ? 70 : 24)) continue; const s = d - (e.state === 'wind' || e.state === 'lunge' ? 9 : 0) - (big ? 16 : 0) - (e === this.eyed ? 3 : 0) - 3 * dot(sub(e.pos, m.pos), m.f) / (d || 1); if (s < bs) { bs = s; best = e; } } return (this.eyed = best); }
  // What has to be known this instant. The lessons are in tips.js.
  get hint() { const S = this.hold, K = this.course && this.course.hint; if (K) return K; if (this.wall && num(this.wall.x) < 200) return 'Take shelter: a lit lantern, your ship, or behind a hill'; if (S && S.warden && S.warden.state === 'wind' && num(this.taught[S.warden.move]) < 2) return wardenOf(S.warden.look).moves[S.warden.move]?.hint; return null; }
  // Marks for whatever is after the traveller: {id, p, kind, name, k}.
  marks() { const out = []; for (const e of this.list) if (live(e) && e.state !== 'lurk' && e.state !== 'sunk' && e.state !== 'still') out.push({ id: 'q' + e.seed, p: mad(e.pos, e.up, e.kind === 'warden' ? wardenOf(e.look).eye(e).mark : 1.8), kind: e.kind === 'warden' ? 'warden' : 'foe', name: e.kind === 'warden' ? 'Warden' : 'The Quell', k: e.wind }); let i = 0; for (const p of this.packs.values()) if (p.mode === 'circle' || p.mode === 'stalk') for (const a of p.m) out.push({ id: 'h' + i++, p: mad(a.pos, this.W.dir(this.body, a.pos), num(a.sp?.def?.height, 2) * num(a.scale, 1) + 0.4), kind: 'hunter', name: a.sp?.def?.name || 'Hunter', k: p.turn && p.turn.a === a && p.turn.k === 'wind' ? sat(p.turn.t / p.turn.T) : 0 }); if (this.ember && !this.flame) out.push({ id: 'ember', p: mad(this.ember.p, this.W.dir(this.body, this.ember.p), 2), kind: 'lantern', name: 'Ember', k: 0 }); const G = this.gift; if (G && this.me.out && dist(G.p, this.me.foot) < 2500) out.push({ id: 'gift', p: mad(G.p, G.up, 2.6), kind: 'lantern', name: 'A flame', k: 0 }); return out; }

  // ================================================================== drawing
  // Hands every marked place to the look.
  outline(L) { for (const z of this.zones) { const up = this.W.dir(this.body, z.p); if (!z.ring && z.trace) z.ring = z.trace(this, z, up); if (!z.ring) { const n = z.low ? 41 : z.r > 4 ? 56 : 32, v = level(z.dir, up); z.ring = Array.from({ length: n }, (_, i) => mad(this.ground(mad(z.p, rotAxis(v, up, z.low ? (i / (n - 1) - 0.5) * 2.5 : i / n * TAU), z.r)), up, 0.05)); } z.up = up; z.k = sat(z.t / z.T); L.zone(z); } }
  // Behind the loading screen each thing of a fight is drawn once. The graphics driver finishes a shader when it is first used, and in a fight the picture would stand still for that, up to three seconds.
  // Goes on until everything has been in the picture for a few frames, or for eight seconds at most.
  rehearse() { return new Promise(done => { this.trial = { n: 0, t0: performance.now(), done }; }); }
  // The warden of a world has drawing programs of its own, one to three seconds of work for the driver. They are made on arrival, not when it rises: it is drawn a few times 50 m below the ground ahead, where nobody can see it. Ahead, not behind: some parts, like the clear water of archipelago, are left out when they are not in the picture. So it waits until the traveller is near the ground and does not look far up or down.
  greet(cam, dt) {
    const q = this.warm, e = q.it, W = this.W, b = this.body, g = this.quell && this.quell.fx && this.quell.fx.g; if (!g || !cam.f) { this.warm = null; return []; } /* nothing that draws, as in the tests */ const up = W.dir(b, cam.pos), f = level(cam.f.f, up), low = d => Math.min(W.surface(b, d), W.height(b, d)), tilt = dot(cam.f.f, up), alt = len(sub(cam.pos, W.at(b, up, W.surface(b, up))));
    if (alt > 250) return []; const seen = tilt > -0.55 && tilt < 0.25; q.t += dt || 0.016; if (seen && !(g.waiting && g.waiting.size)) q.n++; if (q.n > 45 || q.t > 30) { this.met.add(e.look); this.warm = null; return []; }
    const d = W.dir(b, mad(cam.pos, f, 95)), M = Object.keys(wardenOf(e.look).moves); e.up = d; e.f = mul(level(f, d), -1); e.pos = W.at(b, d, low(d) - 50); e.t = (q.n % 15) / 15; e.wind = e.t; e.strike = q.n % 15 > 9 ? 0.5 : 0; e.stage = Math.floor(q.n / 15) % 3; e.move = M[q.n % M.length]; return [e];
  }
  scene(cam) {
    const q = this.trial, Q = this.quell, L = this.light, F = cam.f, at = (x, y, z) => mad(mad(mad(cam.pos, F.r, x), F.u, y), F.f, z), k = (q.n % 12) / 12, late = performance.now() - q.t0 > 8000, ready = !Q || !Q.fx || !Q.fx.ready || !Q.fx.g || Q.fx.ready();
    if (ready) q.n++; if (q.n > 40 && !this.warm || late) { this.trial = null; if (Q && Q.fx && Q.fx.eA) { Q.fx.eA.fill(0); Q.fx.pA.fill(0); } if (L && L.live) L.live.length = 0; q.done(); return []; }
    if (L && L.sweep) { L.sweep({ pos: at(0, -0.5, 6), f: F.f, up: F.u, k, power: 1, side: 1 }); L.wave({ pos: at(0, -1, 8), up: F.u, r: 1 + 9 * k, k, power: 1 }); L.gather({ from: at(3, 0, 12), to: at(0, -0.5, 6), k }); L.turn({ pos: at(-1, 0, 7), dir: F.f, k }); L.burst({ pos: at(1, 0, 8), up: F.u, k }); for (const f of KINDS) if (FLAMES[f].built && FLAMES[f].rehearse) try { FLAMES[f].rehearse(L, at, k); } catch (e) { console.error('flame ' + f, e); } }
    return ['shade', 'wisp', 'warden'].map((kind, i) => ({ kind, seed: 900 + i, pos: at([-2.5, 2.5, 0][i], [-1.5, 0.5, -4][i], [9, 9, 30][i]), f: mul(F.f, -1), up: F.u, vel: [0, 0, 0], scale: 1, speed: 1, hurt: 0.4, wind: 0.5 + 0.5 * k, strike: 0, dissolve: kind === 'warden' ? 0 : 0.5 * k, stage: 0, state: 'wind', move: 'slam', t: k, look: kind === 'warden' ? this.body.kind : null }));
  }
  draw(cam, dt = this.dt || 0) {
    this.dt = 0; const R = this.R, L = this.light, m = this.me, B = R.beams, U = R.lights; R.hurt = this.down ? 0.4 * (1 - ss(0.2, 1.2, this.down.t)) : Math.max(this.sting, 0); if (!this.body || !cam || !fin(cam.pos)) return;
    try { if (this.quell) this.quell.draw(this.trial ? [...this.scene(cam), ...(this.warm ? this.greet(cam, dt) : [])] : this.warm && !this.hold ? [...this.list, ...this.greet(cam, dt)] : this.list, cam, dt, this.night, m.fly ? null : mad(m.foot, m.up, 1.2)); } catch (e) { console.error('quell look', e); this.quell = null; }
    if (U && this.gloom > 0.05 && !m.fly) { const v = sub(cam.pos, m.pos), l = len(v) || 1, k = this.gloom * mix(9, 3.4, this.night); U.unshift({ p: mad(mad(m.foot, m.up, 2.3), v, Math.min(1.5, l * 0.4) / l), r: 8, c: [k, k * 0.62, k * 0.32] }); }
    if (L && L.event && dt > 0) for (const e of this.events) { const p = e.pos || e.lantern?.p; if (fin(p)) L.event(e, this.W.dir(this.body, p)); }
    if (L && L.storm) { const w = this.wall; if (w) { w.k = Math.min(1, num(w.k) + dt * 0.6); w.side = w.side || norm(cross(m.up, w.dir)); this.gone = w; } else if (this.gone && (this.gone.k -= dt * 0.7) <= 0) this.gone = null; const g = this.gone; if (g) L.storm({ o: g.o, dir: g.dir, side: g.side, up: m.up, s: g.s, at: m.foot, k: g.k }); }
    if (L && L.zone) this.outline(L);
    const E = this.flame ? null : this.ember, F = this.flame, glow = (p, k, tall) => { const up = this.W.dir(this.body, p), fl = 0.85 + 0.15 * Math.sin(this.time * 9); if (B) { B.push({ a: p, b: mad(p, up, 0.9 * k + 0.2), w: [0.16, 0.05], c: [1, 0.6, 0.24, 7 * k * fl], m: 1 }); if (tall) B.push({ a: p, b: mad(p, up, 160), w: [0.5, 2], c: [1, 0.62, 0.26, 0.7], m: 0 }); } if (U) U.push({ p: mad(p, up, 0.6), r: 16, c: [7 * k * fl, 4 * k * fl, 1.5 * k * fl] }); }; if (E) glow(mad(E.p, this.W.dir(this.body, E.p), 0.5), 1, true); if (F) glow(mad(mad(m.pos, m.up, 1.35), m.f, 0.45), 0.35 + 0.65 * sat(F.life), false);
    if (!L) return; try {
      const S = TOOL.sweep, hand = mad(m.pos, m.up, 1.1); for (const c of this.cuts) L.sweep({ pos: hand, f: c.dir, up: m.up, k: sat(c.t / S.show), power: S.power[c.i], side: c.side }); for (const w of this.waves) if (!(w.wait > 0)) L.wave({ pos: w.pos, up: w.up, r: w.r, k: sat(w.r / w.R), power: w.look ?? w.power });
      if (this.pulling) for (const s of this.sources) L.gather({ from: s.p, to: this.palms || hand, k: this.pull }); if (this.pulling && !this.sources.length) L.gather({ from: mad(mad(m.pos, m.f, 2.4), m.up, 0.2), to: this.palms || hand, k: this.pull }); for (const s of this.shows) if (s.kind === 'turn') L.turn({ pos: hand, dir: s.dir, k: sat(s.t / s.T) }); else L.burst({ pos: m.pos, up: m.up, k: sat(s.t / s.T) }); L.draw(cam, dt); this.glint(L, cam, dt);
    } catch (e) { console.error('light look', e); this.light = null; }
  }
  // Lights that float, the flame that waits, and whatever the flames of the traveller show of themselves.
  glint(L, cam, dt) {
    const fx = L.fx; if (!fx || !fx.pt) return; const c = fx.c, G = this.gift; for (const q of this.motes) { const k = ss(0, 0.35, q.t) * ss(q.T, q.T - 0.8, q.t), p = mad(sub(q.p, c), this.me.up, 0.12 * Math.sin(this.time * 2.4 + q.ph)); bead(fx, p, [0, 0, 0], k * 1.5, 0.75 + 0.25 * Math.sin(this.time * 6 + q.ph), q.ph, q.col, dt); }
    if (G) { G.t += dt; const d = dist(G.p, cam.pos); if (d < 900) flare(fx, sub(mad(G.p, G.up, 1.25 + 0.12 * Math.sin(this.time * 1.4)), c), G.up, FLAMES[G.kind].col, ss(0, 2.5, G.t), this.time, dt, this.night); } this.each('draw', L, cam, dt); if (this.course) this.course.draw(fx, cam, dt);
  }
}

// ================================================================== the eye behind the traveller
// In a fight it looks for a place from which both the traveller and the attacker are seen. It comes closer or walks round rather than pass through stone, wood or ground.
// Outline of a lantern as [height, radius], shut and wide open.
const BUD = [[0, 6.3], [0.5, 5.6], [0.9, 4.9], [1.3, 4.2], [1.7, 3.9], [2.6, 3.95], [4.9, 4.5], [7.4, 4.4], [10, 4.1], [12.2, 4.1], [14, 2], [17, 1.9]], BLOOM = [[0, 6.3], [0.5, 5.6], [0.9, 4.9], [1.3, 4.6], [1.9, 4.7], [3.3, 6.6], [5.3, 8.1], [7.8, 9.1], [12.5, 9.3], [13, 3.6], [20, 2.4]];
const outline = (T, y) => { for (let i = 1; i < T.length; i++) if (y < T[i][0]) { const [a, r] = T[i - 1], [b, q] = T[i]; return mix(r, q, sat((y - a) / (b - a))); } return -9; };
const ORBS = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3, 1.7, -1.7, 2.2, -2.2, 2.8, -2.8], LIFTS = [0, 0.38];
export class Eye {
  constructor(world) { this.W = world; this.near = []; this.only = 0; this.thin = 1; this.rest(); }
  rest() { this.w = 0; this.k = 1; this.orb = this.orbV = this.vyV = this.vpV = 0; this.lift = 0; this.goal = [0, 0]; this.scan = 0; this.side = 1; this.want = 1; this.d = 5; this.big = 0; this.over = 0; this.vy = 0; this.vp = 0; this.spot = null; this.foe = null; this.yaw = 0; this.close = 9; this.inn = false; this.veil = []; this.veilT = 0; }
  // Distance from q to whatever it may not enter. m scales the margin kept from it. only: 1 stone alone, 2 everything but trunks, which are thin enough to pass by.
  gap(q, u, m) {
    let g = 1e9; const only = this.only; for (const s of this.near) {
      if (only && (only === 1 || !s.leaf) && !s.lamp && !(s.dome && !s.beast)) continue;
      const x = q[0] - s.p[0], y = q[1] - s.p[1], z = q[2] - s.p[2], hi = x * u[0] + y * u[1] + z * u[2], l = Math.sqrt(Math.max(0, x * x + y * y + z * z - hi * hi)); let d;
      if (s.lamp) d = hi > 21 ? hi - 20 : l - mix(outline(BUD, Math.max(0, hi)), outline(BLOOM, Math.max(0, hi)), s.k) - 0.65 * m; else if (s.dome) d = (Math.hypot(l / (s.r * 1.08), Math.max(0, hi) / (s.h * 1.08)) - 1) * Math.min(s.r, s.h) - 0.75 * m; else if (hi > s.h) continue; else { d = only ? 1e9 : l - s.r - 0.22 * m; if (s.leaf) { const [a, b, r] = s.crown, n = s.size, H = (b - a) * 0.5 * n, w = r * 0.92 * n; d = Math.min(d, (Math.hypot(l / w, (hi - (a + b) * 0.5 * n) / H) - 1) * Math.min(w, H) - 0.3 * m); } }
      if (d < g) g = d;
    } return g;
  }
  // Does s stand between the eye at c and a point p on the traveller?
  hides(s, c, p, u) {
    const v = sub(p, c), D = len(v), low = s.crown ? s.crown[0] * s.size : 0; for (let t = 0; t < D - 0.1; t += 0.2) {
      const k = t / D, x = c[0] + v[0] * k - s.p[0], y = c[1] + v[1] * k - s.p[1], z = c[2] + v[2] * k - s.p[2], hi = x * u[0] + y * u[1] + z * u[2], l = Math.sqrt(Math.max(0, x * x + y * y + z * z - hi * hi)); if (hi < 0) continue; if (s.dome) { if (Math.hypot(l / s.r, hi / s.h) < 0.95) return true; continue; }
      const [a, b, r] = s.crown, n = s.size; if (hi < low && l < s.r + 0.1 + 0.25 * r * n * hi / low) return true; /* boughs spread on the way up */ if (Math.hypot(l / (r * 0.85 * n), (hi - (a + b) * 0.5 * n) / ((b - a) * 0.45 * n)) < 1) return true;
    } return false;
  }
  // How far one gets from a along unit v before something is in the way, at most D. The margin grows on the way out, because the traveller may lean on a wall.
  reach(b, a, v, D, u, fine) {
    let t = 0, q = a, slack = 0; for (let n = 0; n < 40 && t < D; n++) { q = mad(a, v, t); let g = this.gap(q, u, Math.min(1, 0.1 + t * 0.17) * this.thin); if (!n) slack = Math.max(0, 0.12 - g); g += slack * Math.max(0, 1 - t / 2); if (g < 0.02) break; t += Math.max(0.08, g); } t = Math.min(t, D); // who already leans on something may still step away from it
    if (!b.gas) { const over = s => { const p = mad(a, v, s), d = this.W.dir(b, p); return len(sub(p, b.pos)) - b.R - this.W.surface(b, d) - 0.35; }, n = fine ? 8 : 2; let g0 = 1; for (let i = 1; i <= n; i++) { const s = t * i / n, g = over(s); if (g < 0) { t = t * (i - 1 + g0 / (g0 - g)) / n; break; } g0 = g; } }
    return t;
  }
  // P: the player after P.camera has filled cam. o: {foe: {pos, up, kind, state, stage} or null, show: {p, d, top} (something worth looking at), rocks, lamp, k (how far it is open), fight, idle}.
  update(cam, P, o, dt) {
    const W = this.W, b = P.body, up = P.up, H = P.head, R = cross(H, up); if (!b || !fin(H)) return; const foe = o.foe, show = o.show, piv = sub(mad(P.pos, up, 1.55 + num(P.c?.yo)), P.c?.lag || [0, 0, 0]), yaw = v => Math.atan2(-dot(v, R), dot(v, H)), rise = v => Math.asin(clamp(dot(v, up) / (len(v) || 1), -1, 1)); this.near.length = 0;
    if (o.lamp) { const v = sub(P.pos, o.lamp.p), l = len(tang(v, up)); if (l < 2.9 && dot(v, up) < 14) this.inn = true; else if (this.inn && l > 3.3) { const v = sub(cam.pos, piv), n = len(v) || 1; this.near.push({ p: o.lamp.p, lamp: true, k: num(o.k) }); if (o.fight || l > 9 || this.reach(b, piv, mul(v, 1 / n), n, up, false) > n * 0.95) this.inn = false; this.near.length = 0; } } else this.inn = false; // between the petals there is no way round the stone: there the usual eye serves
    let on = show || foe || o.fight ? 1 : 0; if (o.lamp && !this.inn) { this.near.push({ p: o.lamp.p, lamp: true, k: num(o.k) }); if (!on && dist(o.lamp.p, P.pos) < 11) { const v = sub(cam.pos, piv), n = len(v); if (n > 1 && this.reach(b, piv, mul(v, 1 / n), n, up, false) < n * (this.w > 0 ? 0.85 : 0.6)) on = 1; } } // in quiet hours it only steps in when stone stands behind the traveller
    if (!on && !this.inn) { this.shy = Math.max(0, num(this.shy) - dt); for (const a of o.beasts || EMPTY) { const h = num(a.sp?.def?.height, 1) * num(a.scale, 1); if (h > 1.8 && fin(a.pos) && dist(a.pos, P.pos) < 8 + h && this.hides({ p: a.pos, dome: true, r: h * 0.45, h: h * 0.95 }, cam.pos, piv, up)) this.shy = 1.2; } if (this.shy > 0) on = 1; } // nor may a large animal stand in the picture
    this.w = mix(this.w, on, damp(on ? 2.4 : 1.3, dt)); if (this.w < 0.004 && !on) this.w = 0;
    if (this.w > 0) { for (const s of o.rocks || EMPTY) if (s.a && s.h > 0) { const l = dist(s.p, P.pos), w = s.crown ? s.crown[2] * s.size : s.r; if (l > 12 + w) continue; s.leaf = false; this.near.push(s); }
      for (const a of o.beasts || EMPTY) { const h = num(a.sp?.def?.height, 1) * num(a.scale, 1); if (h > 1.8 && fin(a.pos) && dist(a.pos, P.pos) < 14 + h) this.near.push({ p: a.pos, dome: true, r: h * 0.5, h: h * 0.95, beast: true }); }
      for (const e of o.dark || EMPTY) if (e.kind === 'warden' && e.dissolve < 0.6 && fin(e.pos)) { const { r, h } = wardenOf(e.look).eye(e); this.near.push({ p: e.pos, dome: true, r, h, beast: true }); } }
    for (const s of this.near) if (s.crown || s.beast) { s.leaf = true; const o = this.near; this.near = [s]; if (this.gap(piv, up, 1) < 0.05) { s.leaf = false; if (s.beast) s.h = s.r = 0.01; } this.near = o; } // under a crown there is no way round it
    let pos = cam.pos, F = cam.f.f; this.yaw = 0; if (this.w > 0) {
      const big = foe && foe.kind === 'warden' && !show ? 1 : 0; this.big = mix(this.big, big, damp(1.5, dt)); cam.fov += 0.12 * this.big * this.w; this.over = mix(this.over, big && (foe.state === 'wind' || foe.state === 'lunge') && wardenOf(foe.look).moves[foe.move]?.over || 0, damp(3, dt)); // over a blow along the ground, to see it come
      const E = big ? wardenOf(foe.look).eye(foe) : null;
      // the point to keep in sight glides from one attacker to the next
      const mark = show ? show.p : foe ? mad(foe.pos, foe.up, big ? E.aim : foe.kind === 'wisp' ? 0 : 0.8) : null; if (mark) { const v = sub(mark, piv); this.spot = this.spot ? mix3(this.spot, v, damp(5, dt)) : v; this.spotK = mix(num(this.spotK), 1, damp(4, dt)); } else { this.spotK = mix(num(this.spotK), 0, damp(3, dt)); if (this.spotK < 0.02) this.spot = null; }
      const spot = this.spot && add(piv, this.spot), far = this.spot ? len(tang(this.spot, up)) : 9, D0 = o.down ? 3.8 : show ? clamp(show.d - far, 7, 14) : big ? clamp(20 - far, 8.5, 13.5) + 1.6 * clamp(E.r - 6, 0, 2) : 5 + 0.09 * clamp(far, 0, 12), low = clamp(-P.pitch, big || show ? 0 : -0.1, 0.9) * (big ? 0.6 : 1) + 0.09 + 0.46 * this.over; this.d = mix(this.d, D0, damp(1.8, dt));
      const back = (a, e) => { const h = rotAxis(H, up, a); const c = Math.cos(e), x = this.side * 0.13; return add(add(mul(h, -c), mul(up, Math.sin(e) + 0.035)), mul(cross(h, up), x)); }, /* a little over one shoulder */ home = show ? yaw(sub(show.p, piv)) : 0;
      if ((this.scan -= dt) <= 0) { // a better place to stand?
        this.scan = 0.11; let bs = -1e9; const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), ways = ORBS.map(q => LIFTS.map(l => { const v = norm(back(q + home, low + l)); return [v, this.reach(b, piv, v, this.d, up, false)]; }));
        const pass = (a, j) => { const w = turn(a - this.orb); let m = 0; ORBS.forEach((q, i) => { const x = turn(q + home - this.orb); if (x * w > 0 && Math.abs(x) < Math.abs(w)) m = Math.max(m, 2.6 - ways[i][j][1]); }); return m; }; // swinging over there would press the eye against stone
        const tightAt = (i, j) => { let m = 0; ORBS.forEach((q, n) => { if (n !== i && Math.abs(q - ORBS[i]) < 0.61) m = Math.max(m, 2.6 - ways[n][j][1]); }); return m; }; // the very edge of the open side is lost at the next turn of the head
        for (let i = 0; i < ORBS.length; i++) for (let j = 0; j < LIFTS.length; j++) {
          const q = ORBS[i], l = LIFTS[j], a = q + home, [v, f] = ways[i][j], c = mad(piv, v, Math.max(0.5, f)); let s = 2.4 * f / this.d - (f < 2.6 ? 1.6 * (2.6 - f) : 0) - (show ? 0.8 : 0.34) * q * q - 0.3 * l - 0.32 * Math.abs(turn(a - this.orb)) - 0.2 * Math.abs(l - this.lift) - 0.9 * pass(a, j) - 0.45 * tightAt(i, j);
          if (spot) { const e = sub(spot, c), n = len(e), sep = Math.abs(turn(yaw(e) - a)); s -= 1.1 * Math.max(0, sep - 0.95) * this.spotK; if (n > 1.5) s += 0.8 * this.spotK * this.reach(b, c, mul(e, 1 / n), Math.min(n - 1, 14), up, false) / Math.min(n - 1, 14); } if (s > bs) { bs = s; this.goal = [turn(a), l]; } }
      }
      const t = damp(this.k < 0.5 ? 5 : show ? 1.6 : 2.8, dt), da = Math.atan2(Math.sin(this.goal[0] - this.orb), Math.cos(this.goal[0] - this.orb)); { const tight = this.k < 0.5, top = tight ? 4 : show ? 0.8 : 1.5, wish = clamp(da * (tight ? 6 : 2.6), -top, top); this.orbV = mix(num(this.orbV), wish, damp(tight ? 14 : 6, dt)); this.orb += this.orbV * dt; } this.lift = mix(this.lift, this.goal[1], t); if (this.spot && !show) { const y = yaw(this.spot); if (Math.abs(y) > 0.2 && Math.abs(y) < 2.6) this.want = y > 0 ? -1 : 1; } this.side = mix(this.side, this.want, damp(2.2, dt));
      let c = mad(piv, back(this.orb, low + this.lift), this.d);
      c = mad(piv, sub(c, piv), Math.max(0.3, this.k)); const to = p => sub(p, c), Hx = Math.atan(Math.tan(cam.fov / 2) * 1.6), e = to(piv), eY = yaw(e), eP = rise(e), turn = a => Math.atan2(Math.sin(a), Math.cos(a)); let vy = eY + clamp(turn(-eY), -0.62 * Hx, 0.62 * Hx), vp = clamp(P.pitch, eP - 0.34, eP + 0.38);
      if (spot) { const s = to(spot), y = turn(yaw(s) - vy), lim = 0.7 * Hx, k = this.spotK * (show ? 1 : ss(2.3, 1.5, Math.abs(yaw(this.spot)))), m = show ? y * 0.5 : Math.abs(y) > lim ? y - Math.sign(y) * lim : 0; vy = eY + clamp(turn(vy + m * k - eY), -0.68 * Hx, 0.68 * Hx); const top = show ? show.top : big ? E.top : 0; if (top) vp = clamp(Math.max(vp, mix(vp, rise(to(mad(spot, up, top))) - cam.fov * 0.42, k)), eP - 0.34, eP + 0.36); }
      this.vyV = mix(num(this.vyV), clamp(turn(vy - this.vy) * 6, -2.4, 2.4), damp(9, dt)); this.vy += this.vyV * dt; this.vpV = mix(num(this.vpV), clamp((vp - P.pitch - this.vp) * 6, -1.6, 1.6), damp(9, dt)); this.vp += this.vpV * dt; const f = rotAxis(H, up, this.vy), p = P.pitch + this.vp, w = ss(0, 1, this.w), aim = mad(mul(f, Math.cos(p)), up, Math.sin(p)); pos = mix3(cam.pos, mad(piv, sub(c, piv), 1 / Math.max(0.3, this.k)), w); F = norm(mix3(cam.f.f, aim, w)); this.yaw = turn(this.vy) * w;
      if (w > 0.99 && !show) { const g = this.vy * damp(1.3, dt); P.head = norm(rotAxis(H, up, g)); this.vy -= g; this.orb -= g; this.goal[0] -= g; this.yaw -= g; } // little by little the traveller looks where the eye looks, so nothing swings back afterwards
    } else { this.orb = this.vy = this.vp = this.lift = this.orbV = this.vyV = this.vpV = 0; this.spot = null; this.k = this.near.length ? this.k : 1; }
    // whatever the wish, the way from the traveller to the eye must be open
    if (this.near.length || this.w > 0) { const v = sub(pos, piv), n = len(v); if (n > 0.2) { const e = mul(v, 1 / n), L = this.near; this.only = 2; let f = this.reach(b, piv, e, n, up, true); if (f < 3.4 && L.some(s => s.leaf)) { for (const s of L) s.leaf = false; f = Math.max(f, Math.min(3.4, this.reach(b, piv, e, n, up, true))); } /* better a few leaves than a face full of helmet */
      this.only = 1; this.thin = 0.25; const k = f / n, stone = this.reach(b, piv, e, n, up, true) / n; this.only = 0; this.thin = 1; this.k = Math.min(stone, mix(this.k, k, damp(k < this.k ? (stone > k + 0.05 ? 6 : 16) : this.k < 0.5 ? 5 : 2.6, dt))); pos = mad(piv, v, this.k); this.close = n * this.k; for (const s of L) if (s.a && !s.dome) { const q = sub(pos, s.p), hi = dot(q, up), h = mad(q, up, -hi), l = len(h), R = s.r + 0.3; if (l < R && l > 1e-3) pos = mad(pos, h, R / l - 1); } } } else this.close = 9;
    this.veil.length = 0; if (o.fight && this.w > 0.5 && !show) { const A = mad(P.pos, up, 1.5), B = mad(P.pos, up, 0.8); for (const s of this.near) if (s.a && s.a !== EMPTY && (this.hides(s, pos, A, up) || this.hides(s, pos, B, up))) this.veil.push(s); } this.veilT = this.veil.length ? this.veilT + dt : 0; if (this.veilT < 0.06) this.veil.length = 0; // these should make room
    if (this.w > 0) { // wherever the eye had to go, the traveller stays in the picture
      const e = sub(mad(P.pos, up, 1.25), pos), y = Math.atan2(Math.sin(yaw(e) - yaw(F)), Math.cos(yaw(e) - yaw(F))), X = 0.68 * Math.atan(Math.tan(cam.fov / 2) * 1.6), p0 = rise(F), tall = cam.fov * mix(0.16, 0.38, ss(1.8, 4.5, len(e))), p1 = clamp(p0, rise(e) - tall, rise(e) + tall), w = ss(0, 1, this.w);
      const dy = (y - clamp(y, -X, X)) * w, dp = (p1 - p0) * w; if (dy || dp) { const g = rotAxis(tang(F, up), up, dy), n = len(g), p = p0 + dp; if (n > 1e-3) F = mad(mul(g, Math.cos(p) / n), up, Math.sin(p)); } }
    cam.pos = [pos[0], pos[1], pos[2]]; const r = norm(cross(F, up)); cam.f = { f: F, r, u: cross(r, F) };
  }
}
