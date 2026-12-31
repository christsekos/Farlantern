// What the tests of the fights share: a world, stand-in looks, animals and players. Used by test-action.mjs and warden-kit.mjs.
// A stand-in traveller plays whole fights with different habits, at steady and at odd frame rates.
import { World } from '../game/js/world.js'; import { makeTerrain } from '../game/js/terrain.js'; import * as M from '../game/js/math.js';
import { Action, SIEGE, TOOL, WIND_MIN, SAFE, LIGHT, CAP } from '../game/js/action.js';

export { M, Action, SIEGE, TOOL, WIND_MIN, SAFE, LIGHT, CAP };
const { norm, sub, add, mul, mad, dot, cross, len, dist, anyPerp, rotAxis, rng } = M, t0 = performance.now();
export const R = { bodies: [], lights: [], beams: [], setSystem(s) { for (const b of s.bodies) b.terrain = makeTerrain(b.T); } }, W = new World(R); W.load(1); const home = W.sys.bodies[1], st = W.findStart(home, W.sys.bodies[0], 19); W.nearLantern(home, st.d, st.f);
let bad = 0, count = 0; export const ok = (c, name, info = '') => { count++; if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + name + (info !== '' ? '  ' + info : '')); }, head = s => console.log(s), errors = [], say = console.error; console.error = (...a) => { errors.push(a.map(x => String(x?.stack || x)).join(' ')); };
export const sound = v => (typeof v === 'number' ? Number.isFinite(v) : Array.isArray(v) ? v.every(sound) : true), KEYS = ['pos', 'vel', 'f', 'up', 'speed', 'scale', 'seed', 'hurt', 'wind', 'strike', 'dissolve', 'stage', 'hp', 'alt'];

// ---- stand-in looks: they check everything they are given
export const looks = () => { const log = { quell: 0, light: {}, bad: [] }, need = (o, ks, n) => { for (const k of ks) if (o[k] === undefined || !sound(o[k])) log.bad.push(n + '.' + k); }, unit = (o, ks, n) => { for (const k of ks) if (!(o[k] >= 0 && o[k] <= 1)) log.bad.push(n + '.' + k + '=' + o[k]); };
  class QuellLook { constructor(r) { this.R = r; } draw(list, cam, dt, night) { log.quell++; unit({ night }, ['night'], 'draw'); for (const e of list) { if (!['shade', 'wisp', 'warden'].includes(e.kind)) log.bad.push('kind ' + e.kind); need(e, KEYS.slice(0, 12), e.kind); unit(e, ['hurt', 'wind', 'strike', 'dissolve'], e.kind); if (![0, 1, 2].includes(e.stage)) log.bad.push('stage'); if (Math.abs(len(e.f) - 1) > 1e-3 || Math.abs(dot(e.f, e.up)) > 0.05) log.bad.push('facing'); } } }
  class LightLook { constructor() { const seen = (n, ks) => o => { log.light[n] = (log.light[n] || 0) + 1; need(o, ks, n); if (o.k !== undefined) unit(o, ['k'], n); }; this.sweep = seen('sweep', ['pos', 'f', 'up', 'k', 'power', 'side']); this.wave = seen('wave', ['pos', 'up', 'r', 'k', 'power']); this.gather = seen('gather', ['from', 'to', 'k']); this.turn = seen('turn', ['pos', 'dir', 'k']); this.zone = seen('zone', ['p', 'up', 'r', 'k', 'ring']); this.storm = seen('storm', ['o', 'dir', 'side', 'up', 's', 'at', 'k']); this.burst = seen('burst', ['pos', 'up', 'k']); } draw() {} }
  return { QuellLook, LightLook, log }; };

// ---- stand-in animals that obey `command`, at the pace of the real ones
export class Herds {
  constructor(w, b) { this.W = w; this.b = b; this.list = []; this.alarms = 0; }
  add(p, o = {}) { const a = { pos: p, f: anyPerp(this.W.dir(this.b, p)), scale: 1, speed: 0, friend: !!o.friend, young: false, fade: 1, sp: { def: { name: o.name || 'Pack', height: o.h || 5.8, run: o.run || 10.5, walk: 1.7, hunter: !!o.hunter } }, ai: { h: o.herd || {}, r: o.r || 1.6, dead: false, fear: 0, flee: 0, T: { group: o.group || 'ground' } }, v: [0, 0, 0] }; this.list.push(a); return a; }
  // Turns no faster than the real xyphorath: a hunter that spins on the spot would hide lunges that miss.
  command(a, goal, pace, o) { if (!sound(goal) || !sound(pace) || o.look && !sound(o.look)) errors.push('bad command'); a.cmd = { goal, pace, t: 0.3 }; return true; }
  alarm(p) { if (!sound(p)) errors.push('bad alarm'); this.alarms++; }
  step(dt) { for (const a of this.list) { let want = [0, 0, 0]; const u = this.W.dir(this.b, a.pos); if (a.cmd && (a.cmd.t -= dt) > 0) { const v = mad(sub(a.cmd.goal, a.pos), u, -dot(sub(a.cmd.goal, a.pos), u)), d = len(v); if (d > 1.2) want = mul(v, Math.min(a.cmd.pace, d * 2) / d); } const wl = len(want); if (wl > 0.05) { const g = norm(mad(a.f, u, -dot(a.f, u))), y = Math.atan2(dot(cross(g, want), u), dot(g, want)), most = 0.6 * dt; a.f = rotAxis(g, u, M.clamp(y, -most, most)); want = mul(a.f, Math.max(0.4, wl * Math.max(0.1, Math.cos(Math.min(1.5, Math.abs(y)))))); } a.v = M.mix3(a.v, want, M.damp(4, dt)); const d = this.W.dir(this.b, mad(a.pos, a.v, dt)); a.pos = this.W.at(this.b, d, this.W.surface(this.b, d)); a.speed = len(a.v); } }
}

// ---- a stand-in traveller. habit(game) returns {move: world velocity, look, press: [[kind, dir]]}
export class Play {
  constructor(o = {}) {
    this.body = o.body || home; this.looks = looks(); this.A = new Action(W, R, this.looks); this.A.setBody(this.body); this.light = o.light ?? 40; this.setting = o.setting || 'full'; this.night = o.night ?? 0; this.ever = o.ever ?? 0; this.mode = o.mode || 'foot'; this.r = rng(o.seed || 5); this.t = 0; this.ev = {}; this.log = []; this.min = 300; this.y = 0; this.vy = 0; this.kick = [0, 0, 0]; this.vel = [0, 0, 0]; this.fauna = o.fauna || null; this.ride = null; this.ship = null; this.awake = false; this.flames = o.flames || []; this.woundUp = new Map(); this.unfair = []; this.most = 0; this.crowd = 0; this.wild = [];
    this.put(o.at || W.at(this.body, st.d, W.surface(this.body, st.d))); this.f = o.f || st.f;
  }
  put(p) { this.pos = p; this.up = W.dir(this.body, p); this.y = 0; this.vy = 0; }
  frame(dt, habit) {
    const A = this.A, b = this.body, q = (habit && habit(this)) || {}; this.t += dt; if (q.look) this.f = norm(mad(q.look, this.up, -dot(q.look, this.up))); if (!sound(this.f)) this.f = anyPerp(this.up); for (const [k, d] of q.press || []) A.strike(k, this.pos, d || this.f); if (q.held !== undefined) A.button(q.held, dt, this.f); if (q.jump && this.y <= 0) this.vy = 5.6;
    if (!A.down) { const v = add(mul(q.move || [0, 0, 0], A.slow ?? 1), A.slide ? mul(A.slide.dir, A.slide.v) : add(this.kick, A.push)); this.vel = q.fly || v; if (q.fly) this.pos = mad(this.pos, q.fly, dt); else { this.vy -= 11 * dt; this.y = Math.max(q.hover || 0, this.y + this.vy * dt); if (this.y <= 0) this.vy = 0; const d = W.dir(b, mad(this.pos, v, dt)); this.pos = W.at(b, d, W.surface(b, d) + this.y); } this.kick = mul(this.kick, Math.exp((this.y > 0 ? -2 : -12) * dt)); /* boots grip like the real traveller's */ } this.up = W.dir(b, this.pos); if (this.ride) this.ride.pos = mad(this.pos, this.up, -2);
    const c = { pos: this.pos, vel: this.vel, f: this.f, mode: this.mode, ship: this.ship, ride: this.ride, night: this.night, awake: this.awake, light: this.light, lit: this.ever, setting: this.setting, fauna: this.fauna, flames: this.flames, did: q.did, ...(q.ctx || {}) }; if (this.fauna) this.fauna.step(dt);
    A.update(dt, c); this.light = M.clamp(this.light + A.settle(), 0, 300); this.min = Math.min(this.min, this.light); A.draw({ pos: mad(this.pos, this.up, 3) }, dt); R.beams.length = R.lights.length = 0; this.check(dt);
    for (const e of A.events) { this.ev[e.type] = (this.ev[e.type] || 0) + 1; this.log.push({ ...e, at: this.t }); if (e.impulse) { const h = dot(e.impulse, this.up); this.kick = add(this.kick, mad(e.impulse, this.up, -h)); if (h > 1) this.vy = Math.max(this.vy, h); } if (e.type === 'wake') this.put(W.at(b, e.d, W.surface(b, e.d))); if (e.type === 'clear') { e.lantern.lit = true; this.ever++; this.light = Math.min(300, this.light + 40); } if (e.type === 'throw') { this.ride = null; this.mode = 'foot'; } }
  }
  check(dt) {
    const A = this.A; let busy = 0; for (const e of A.list) { for (const k of KEYS) if (!sound(e[k])) this.wild.push(e.kind + '.' + k); const w = this.woundUp.get(e) || { t: 0, last: '' }; if (e.state === 'wind') w.t = w.last === 'wind' ? w.t + dt : dt; else if (e.state === 'lunge' && w.last === 'wind' && w.t < WIND_MIN - dt * 1.01 - 0.02) this.unfair.push(w.t.toFixed(3)); w.last = e.state; this.woundUp.set(e, w); if (e.kind !== 'warden' && (e.state === 'wind' || e.state === 'lunge')) busy++; if (e.kind === 'shade') { const g = len(sub(e.pos, this.body.pos)) - this.body.R - W.surface(this.body, W.dir(this.body, e.pos)); if (g < -0.6) this.wild.push('sunk ' + g.toFixed(2)); } }
    this.most = Math.max(this.most, busy); this.crowd = Math.max(this.crowd, A.list.length); for (const v of [A.danger, A.haze, this.light, A.push, this.pos, A.pull, A.sting]) if (!sound(v)) this.wild.push('state'); if (A.danger < 0 || A.danger > 1) this.wild.push('danger ' + A.danger); const f = A.fight; if (f && !(f.value >= 0 && f.value <= 1)) this.wild.push('bar'); for (const m of A.marks()) if (!sound(m.p)) this.wild.push('mark'); A.hint;
  }
  run(s, habit, dt = 1 / 60, stop) { const end = this.t + s; while (this.t < end) { this.frame(typeof dt === 'function' ? dt(this) : dt, habit); if (stop && stop(this)) return true; } return false; }
  get clean() { return !this.wild.length && !this.looks.log.bad.length && !this.unfair.length; } get dirt() { return [...new Set([...this.wild, ...this.looks.log.bad, ...this.unfair.map(x => 'wind-up ' + x)])].slice(0, 4).join(', '); }
}
// ---- habits
export const flat = (v, up) => mad(v, up, -dot(v, up)), foe = p => { let b = null, d = 1e9; for (const e of p.A.list) if (e.state !== 'burn' && e.state !== 'flee' && e.state !== 'lurk') { const l = dist(e.pos, p.pos); if (l < d) { d = l; b = e; } } return [b, d]; };
export const toward = (p, q, v) => { const u = flat(sub(q, p.pos), p.up), l = len(u); return l < 0.5 ? [0, 0, 0] : mul(u, v / l); };
// Fights the way somebody would who has understood it, with a human reaction time and some mistakes.
export const keen = (skill = 0.6) => p => {
  const A = p.A, [e, d] = foe(p), L = A.hold && A.hold.L; if (!e) { p.pulled = 0; return { move: L && dist(p.pos, L.p) > 14 ? toward(p, L.p, 6) : [0, 0, 0] }; } const press = [], look = sub(e.pos, p.pos), S = p.mind || (p.mind = { act: 0, plan: new Map() });
  for (const z of A.zones) if (z.low) { if (!z.plan) z.plan = p.r() < skill ? 1 : 2; if (z.plan === 1 && z.T - z.t < 0.22) return { look, jump: true, press }; } else if (z.escape) { const q = z.escape(p.pos, p.up, 0.6); if (!q) continue; if (!z.plan) z.plan = p.r() < skill ? 1 : 2; if (z.plan === 1 && q.jump && z.T - z.t < 0.22) return { look, jump: true, press }; if (z.plan === 1 && q.go && z.t > 0.35) return { look, move: mul(q.go, 8.5), press }; } else if (len(flat(sub(p.pos, z.p), p.up)) < z.r + 0.5) { const v = flat(sub(p.pos, z.p), p.up), away = len(v) > 0.1 ? norm(v) : rotAxis(p.f, p.up, 1.5); if (!z.plan) z.plan = p.r() < skill ? 1 : 2; if (z.plan === 1 && z.t > 0.35) { if (z.T - z.t < 0.3) press.push(['dodge', away]); return { look, move: mul(away, 8.5), press }; } }
  for (const q of A.list) if (q.state === 'lunge' || q.state === 'wind' && q.kind === 'warden') { let s = S.plan.get(q); if (!s || s.t !== q.hits) S.plan.set(q, (s = { t: q.hits, does: p.r() < skill ? (p.r() < 0.5 ? 'turn' : 'dodge') : 'miss' })); if (q.state === 'lunge' && q.t > (q.kind === 'wisp' ? Math.max(0, q.long - 0.45) : 0.08 + 0.06 * p.r()) && q.kind !== 'warden' && !s.used) { s.used = true; if (s.does !== 'miss') press.push([s.does, s.does === 'dodge' ? cross(norm(look), p.up) : look]); } } else S.plan.delete(q);
  if (p.t > S.act && !press.length) { if (A.pulling) { if (A.pull > 0.6) { press.push(['wave']); S.act = p.t + 0.3; } } else if (d > 6 && A.list.length > 2) press.push(['gather']); else if (d < 5.5 + (e.kind === 'warden' ? 4 : 0) && (e.kind !== 'wisp' || d < 4.5)) { press.push(['sweep', look]); S.act = p.t + 0.36 + p.r() * 0.2; } }
  const reach = e.kind === 'warden' ? 7 : 3; return { look, press, move: L && dist(p.pos, L.p) > 40 ? toward(p, L.p, 7) : d > reach ? toward(p, e.pos, A.pulling ? 0 : 5) : [0, 0, 0] };
};
export const still = () => ({}), masher = p => { const [e] = foe(p); return { look: e ? sub(e.pos, p.pos) : p.f, press: [['sweep']] }; };
export const KIND = ['sweep', 'gather', 'wave', 'turn', 'dodge', 'burst', 'nonsense', undefined], mad1 = p => { const a = p.r() * 6.283, x = rotAxis(p.f, p.up, (p.r() - 0.5) * 0.6); return { look: x, move: mul(rotAxis(x, p.up, a), p.r() * 9), jump: p.r() < 0.03, press: p.r() < 0.3 ? [[KIND[Math.floor(p.r() * KIND.length)], p.r() < 0.1 ? [NaN, 0, 1] : p.r() < 0.1 ? [0, 0, 0] : mul(p.r.dir(), 3)]] : [] }; };
export const lamps = home.lanterns, dark = () => { for (const b of W.sys.bodies) for (const L of b.lanterns) L.lit = false; }, by = (L, r = 14) => { const d = norm(mad(L.d, L.f.f, -r / home.R)); return W.at(home, d, W.surface(home, d)); };
export const begin = (i, o = {}) => { dark(); for (let k = 0; k < i; k++) lamps[k].lit = true; const L = lamps[i], p = new Play({ at: by(L), f: L.f.f, light: 100, ever: i, seed: 11 + i, ...o }); p.L = L; p.frame(1 / 60); p.started = p.A.siege(L); return p; };
export const over = p => p.ev.clear || p.ev.lost || p.ev.fall;
// The last line of a test file.
export const done = () => { console.log(`\n${bad ? bad + ' of ' + count + ' FAILED' : 'All ' + count + ' passed'}  (${((performance.now() - t0) / 1000).toFixed(1)} s)`); process.exit(bad ? 1 : 0); };
export { t0, home, st };
