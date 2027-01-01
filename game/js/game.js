// The game itself: joins the world, the traveller, the ship, the animals, sound and screens.
import { Ending } from './ending.js';
import { createGL } from './gl.js';
import { Renderer, QUALITY } from './renderer.js'; import * as Full from './full.js'; import { Pace, battery } from './pace.js';
import { World, DAY } from './world.js';
import { reach, LABELS, darkOnChart, DARK, HOLE } from './universe.js'; import { rim, RING } from './darkstar.js';
import { dirFace } from './terrain.js';
import { Input, NO_INPUT } from './input.js';
import { Player } from './player.js';
import { Ship } from './ship.js';
import { Fauna } from './fauna.js';
import { mouth } from './quirks.js';
import { Guide, places, sight, arc, WALK } from './guide.js';
import { Action, Eye } from './action.js';
import { wardenOf } from './wardens/index.js';
import { Sound } from './audio.js';
import { UI, rehearse } from './ui.js';
import { Tips, fightTips, roamTips, flameTips } from './tips.js';
import { FLAMES, KINDS as WON } from './flames/index.js';
import * as Props from './props.js';
import * as Save from './save.js';
import { norm, sub, add, mul, mad, dot, cross, len, dist, flat, frame, rotAxis, clamp, sat, mix, ss, damp, anyPerp, TAU } from './math.js';

const the = s => String(s || 'the lantern').replace(/^The /, 'the '); // a name inside a sentence
const MAX = 300, GAIN = { lantern: 40, species: 5, crystal: 3, world: 10 }, WARP = 100, SHARE = 2;
const PARTS = { // air life per kind of world: [day, night]
  verdant: [{ size: 46, r: 0.013, n: 260, vel: [0.5, 0.12, 0.2], col: [1.2, 1.05, 0.7], a: 0.35, sway: 0.5 }, { size: 34, r: 0.02, n: 170, vel: [0.1, 0.06, 0], col: [3, 3.4, 1], a: 0.9, sway: 1.2, blink: 1 }],
  archipelago: [{ size: 50, r: 0.012, n: 200, vel: [1, 0.05, 0.4], col: [1.2, 1.15, 1.1], a: 0.3, sway: 0.4 }, { size: 36, r: 0.018, n: 130, vel: [0.1, 0.04, 0.1], col: [1, 2.6, 3.2], a: 0.8, sway: 1.1, blink: 1 }],
  dune: [{ size: 60, r: 0.012, n: 420, vel: [7, 0.1, 2.4], col: [1.1, 0.8, 0.5], a: 0.3, streak: 3 }, { size: 60, r: 0.012, n: 260, vel: [4, 0.1, 1.2], col: [0.3, 0.26, 0.24], a: 0.3, streak: 2 }],
  glacial: [{ size: 40, r: 0.02, n: 1400, vel: [2.4, -1.5, 1], col: [1.5, 1.6, 1.8], a: 0.65, sway: 0.4 }, { size: 40, r: 0.02, n: 1200, vel: [1.8, -1.3, 0.7], col: [0.22, 0.28, 0.4], a: 0.7, sway: 0.4 }],
  ember: [{ size: 46, r: 0.02, n: 520, vel: [1.4, 0.9, 0.5], col: [3.4, 1, 0.25], a: 0.75, sway: 0.8, blink: 1 }, { size: 46, r: 0.02, n: 620, vel: [1.4, 1, 0.5], col: [4, 1.1, 0.25], a: 0.85, sway: 0.8, blink: 1 }],
  lumen: [{ size: 40, r: 0.024, n: 420, vel: [0.2, 0.22, 0.1], col: [0.7, 1.8, 1.7], a: 0.55, sway: 1, blink: 1 }, { size: 40, r: 0.028, n: 560, vel: [0.2, 0.24, 0.1], col: [0.8, 3.2, 3], a: 0.95, sway: 1.1, blink: 1 }]
};
const pairKey = (a, b) => (a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id);
const GLOOM = [1.5, 0.85]; // the widest the lens opens by day: without and with the dark about
const LAND = { gas: 'There is no ground here to land on.', high: 'Too high to land. Fly down below 4 km first.', lava: 'Nothing but lava below. Look for solid ground.', steep: 'Too steep here. Look for flatter ground.' };
const PLAIN = { tree: 'Tree', plant: 'Plant' }, KINDS = { bloom: 'Crown tree', umbrella: 'Parasol tree', spire: 'Spire tree', frond: 'Frond palm', cap: 'Lantern cap', coil: 'Coil tree', coral: 'Coral tree', column: 'Pillar plant', bubble: 'Bubble tree', shard: 'Shard tree', fern: 'Fern', flower: 'Wildflower', tuft: 'Tuft', pad: 'Pad plant', bulb: 'Glow bulb' };

export async function start(canvas, FL, url) {
  const ui = new UI(document.getElementById('ui')); FL.ui = ui; ui.loading(0.02, 'Waking the instruments');
  const g = createGL(canvas); if (!g) { ui.loading(0, 'Farlantern needs WebGL2 with float textures. Try a current Chrome, Edge or Firefox.'); return; }
  const set = Save.loadSettings(), weak = /Intel|Radeon\(TM\) Graphics|Radeon Graphics|SwiftShader|Mali|Adreno|Apple GPU/i.test(g.gpu), auto = weak ? 'low' : 'high', pick = url.get('q') || (set.quality === 'auto' ? auto : set.quality), R = new Renderer(g, canvas, QUALITY[pick] ? pick : auto); FL.R = R; FL.gpu = g.gpu;
  await R.init(p => ui.loading(0.05 + p * 0.55, 'Grinding the lenses')); Props.fineProps?.(R); /* glass, and fine surfaces on ship, suit and lanterns */ const G = (FL.G = new Game(R, ui, set, canvas)); G.top = auto; G.fixed = QUALITY[url.get('q')] ? url.get('q') : ''; await G.boot(FL, url); return G;
}

class Game {
  constructor(R, ui, set, canvas) { this.tips = new Tips(); this.fell = false;
    Object.assign(this, { R, ui, set, canvas }); this.W = new World(R); this.input = new Input(canvas); this.sound = new Sound(); this.cam = { pos: [0, 0, 0], f: frame([0, 0, 1], [0, 1, 0]), fov: 1.05 }; this.s = Save.load() || Save.fresh(); this.mode = 'title'; this.hold = 0; this.marks = 0; this.anim = 0; this.pulse = null; this.warping = null; this.photo = null; this.clock = 0; this.ft = 16; this.keep = new Pace(); this.cap = 0; this.drain = false; this.lift = {}; this.crys = []; this.sprays = []; this.near = null; R.gone = new Map(); R.fade = 1;
    this.guide = new Guide(); this.eye = new Eye(this.W); this.trauma = this.stop = this.breath = this.shakeT = this.idleT = this.catchT = 0; this.show = null; this.calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  async boot(FL, url) {
    const { R, ui, W } = this; this.M = Props.lanternModels(R.g);
    ui.loading(0.62, 'Tuning the instruments'); await tick(); Sound.prepare(); ui.loading(0.64, 'Charting the system'); await tick(); this.player = new Player(W, R); this.ship = new Ship(W, R); this.fauna = new Fauna(W, R); this.action = new Action(W, R); this.has = !!Save.load(); this.enter(this.s.seed); ui.loading(0.75, 'Growing the ground'); this.placeStart(); this.wire(); this.apply(this.set);
    battery(on => { const was = this.drain; this.drain = on; this.told = true; if (this.set.saver === 'battery') { if (was !== on) this.tune(); } else this.keep.power(!on); }); let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const cap = this.cap || (ui.open && !this.photo && this.mode !== 'title' && !R.loading ? 1000 / 30 : 0); if (cap && now - last < cap - 2.5) return; /* battery saver, and behind a menu */ const dt = this.even(clamp((now - last) / 1000, 0.0005, 0.1)); last = now; if (this.halt) return; try { this.frame(dt * (FL.rate ?? 1)); this.fails = 0; } catch (e) { FL.error = String(e.stack || e); console.error(FL.error); if (++this.fails > 60) this.halt = true; } }; this.fails = 0; R.loading = true; requestAnimationFrame(loop);
    const t0 = performance.now(), ready = Promise.all([rehearse(), this.action.rehearse()]); for (;;) { await new Promise(r => setTimeout(r, 60)); if (performance.now() - last > 250) { last = performance.now(); try { this.frame(0.016); } catch (e) { console.error(e.stack || e); } } /* a page in the background draws no frames: keep loading anyway */ const q = R.surf.stats.queue || 0, el = performance.now() - t0; ui.loading(1 - 0.25 * Math.exp(-el / 5000), 'Growing the ground'); if ((el > 900 && q === 0) || el > 40000) break; } await ready; R.loading = false; this.fadeTo = 0; FL.booted = true;
    if (url.get('play')) this.begin(url.get('play') !== 'new'); else this.title();
  }
  // ---- places
  enter(seed) {
    const { W, R, s } = this; W.load(seed, s.ended); s.visited[seed] = s.visited[seed] || s.seed || 1; /* where it was first reached from: the way back */ s.seed = seed; R.gone.clear(); this.home = this.home || {}; const sys = W.sys; if (sys.heart) { this.enterDark(sys); return; } const i = seed === 1 ? 1 : Math.max(1, sys.bodies.findIndex(b => !b.gas && b.atm)), b = sys.bodies[i]; const st = W.findStart(b, sys.bodies[0], 19) || { d: norm([0.3, 0.4, 1]), f: flat([0, 1, 0], norm([0.3, 0.4, 1])) }; W.nearLantern(b, st.d, st.f); this.startAt = { b, ...st }; R.pickClouds(b, st.d, st.f);
    for (const q of sys.bodies) for (const L of q.lanterns) L.lit = !!s.lit[L.id]; this.lift = {}; this.later = this.flash = null; this.knit = {}; this.body = null; const el = 0.27, r2 = norm(cross(rotAxis(st.f, st.d, -1.35), st.d)); W.setSun(rotAxis(norm(cross(st.d, r2)), r2, el), norm(add(mul(st.d, 0.35), r2)));
  }
  // The dark star: one world, no sun. The way in leads to the ring.
  enterDark(sys) { const { W } = this, b = sys.bodies[0], H = b.heart; this.startAt = { b, d: H.start, f: H.f, h: 0 }; this.lift = {}; this.later = this.flash = null; this.knit = {}; this.body = null; W.setSun(mul(H.d, -1)); if (sys.dark) W.held = mul(H.d, -1); else W.setSun(norm(mad(mul(H.ahead, 0.9), H.d, 0.42)), norm(cross(H.ahead, H.d))); }
  // The hole in the stars, in every sky but its own.
  hole() { const { W, s } = this; if (W.sys.heart) return null; const m = W.sunRot().m, d = [0, 1, 2].map(i => m[i] * HOLE[0] + m[3 + i] * HOLE[1] + m[6 + i] * HOLE[2]); return s.ended ? { d, star: 1 } : { d, rim: rim(s.flames) }; }
  placeStart() {
    const F = this.fauna, home = this.startAt; F.friends.clear(); F.seen = new Set(Object.keys(this.s.seen)); if (F.body) F.setBody(null); // the animals of whoever played before are not yours
    const { W, s } = this, p = s.place, b = p && W.sys.bodies[p.body]; if (b && !b.gas) { const d = norm(p.d), f = flat(p.f, d); this.player.place(b, d, f); const sd = p.ship ? norm(p.ship) : norm(mad(d, cross(f, d), 14 / b.R)); this.ship.place(b, sd, flat(f, sd), true); if (s.t != null) W.t = s.t; }
    else { const o = this.startAt, sd = norm(mad(mad(o.d, cross(o.f, o.d), 13 / o.b.R), o.f, 9 / o.b.R)); this.player.place(o.b, o.d, o.f); this.ship.place(o.b, sd, flat(rotAxis(o.f, o.d, 0.5), sd), true); }
    F.restore(s.pals); F.setBody(this.player.body); F.ashore(this.player.pos, sub(this.ship.pos, this.player.pos)); { const { body: b, up, f } = this.player; this.view = { b, d: up, f }; } if (this.player.body === home.b) F.welcome(home.d, home.f); // a peaceful herd near the first steps, the same one every time
  }
  store() { Save.store(this.s); }
  save() { const { s, W } = this; if (this.mode === 'title' || this.warping || this.end) return; const b = this.player.body || this.body; let place = null; const inShip = this.mode === 'ship', p = inShip ? this.ship.pos : this.player.pos, act = W.nearest(p); if (!act.gas && len(sub(p, act.pos)) - act.R < 60000) { let d = W.dir(act, p); if (act.sea && W.height(act, d) < 1 && inShip) d = W.dir(act, p); place = { body: act.id, d, f: inShip ? flat(this.ship.fr.f, d) : [...this.player.f], ship: inShip ? norm(mad(d, anyPerp(d), 14 / act.R)) : W.dir(act, this.ship.pos) }; } if (place) s.place = place; s.pals = this.fauna.friendList(); s.t = W.t; Save.store(s); }
  // ---- screens
  wire() {
    const I = this.input, ui = this.ui; I.onKey = e => { if (e.code === 'KeyO' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && Full.can()) { Full.toggle(); return true; } if (ui.open || this.mode === 'title') { const used = ui.key(e); if (!used && e.code === 'Escape' && this.mode !== 'title') this.resume(); return used; } return false; };
    I.onLock = on => { if (!on && !ui.open && !this.photo && !this.warping && this.mode !== 'title' && !this.quiet) this.pause(); this.quiet = false; };
    addEventListener('beforeunload', () => this.save()); document.addEventListener('visibilitychange', () => { this.sound.suspend(document.hidden); if (document.hidden) this.save(); }); try { globalThis.claude?.hot?.snapshot?.(() => ({ farlantern: { ...this.s, t: this.W.t } })); } catch { /* only inside Claude */ }
  }
  title() { this.mode = 'title'; this.input.enabled = false; this.input.unlock(); this.ui.title({ canContinue: this.has, onStart: () => { if (this.has) { this.s = Save.fresh(); this.tips = new Tips(); this.fell = false; this.enter(1); this.placeStart(); } this.begin(false); }, onContinue: () => this.begin(true), onSettings: () => this.settings(() => this.title()) }); }
  begin() { this.sound.start(); this.sound.volume(this.set.master, this.set.music, this.set.effects); this.ui.close(); this.mode = 'foot'; this.R.reset = 1; this.input.enabled = true; this.input.lock(); this.sound.play('ui-select'); this.blend = { pos: [...this.cam.pos], f: this.cam.f, k: 0 }; this.has = true; if (!this.set.third) this.player.third = false; }
  resume() { this.ui.close(); this.photo = null; this.input.enabled = true; this.input.clear(); this.input.lock(); }
  pause() { this.save(); this.input.enabled = false; this.input.unlock(); this.sound.play('ui-open'); this.ui.pause({ onResume: () => this.resume(), onSettings: () => this.settings(() => this.pause()), onMap: () => this.map(), onGuide: () => this.whereTo(() => this.pause()), onJournal: () => this.journal(), onPhoto: () => this.openPhoto(), onTitle: () => { this.save(); this.title(); } }); }
  settings(back) { this.ui.settings({ ...this.set, told: !!this.told }, (v, done) => { Object.assign(this.set, v); Save.storeSettings(this.set); this.apply(v); if (done) back(); }, back); }
  apply(v) { const { set, input, sound, player, R } = this; input.sens = set.sensitivity; input.invert = set.invert; sound.volume(set.master, set.music, set.effects); if (v.third !== undefined) player.third = set.third; if (v === set || v.quality || v.saver) this.tune(); }
  free() { this.quiet = true; this.input.enabled = false; this.input.unlock(); }
  // Kinds of world whose guardian has fallen, by the name on screen: the name of its flame, or '' where all lanterns burn but no flame was left.
  beaten() { const { s } = this, W = {}; for (const [k, w] of Object.entries(s.landed)) if (w && w.label && [0, 1, 2, 3, 4].every(i => s.lit[k + '/' + i])) W[w.label] = ''; for (const k of s.flames) if (LABELS[k] && FLAMES[k]) W[LABELS[k]] = FLAMES[k].name; return W; }
  map() { this.free(); this.sound.play('ui-open'); const { s, W } = this, here = W.sys; this.ui.map({ won: this.beaten(), here: { seed: here.seed, name: here.name, star: here.star }, systems: [...reach(here.seed, s.visited), ...(here.heart ? [] : [darkOnChart(s.flames, s.ended, s.visited[DARK])])], light: Math.floor(s.light), cost: WARP, onWarp: q => { if (s.light < WARP) { this.ui.toast('The jump needs ' + WARP + ' light. Relight a lantern or two.'); return; } this.ui.close(); this.warp(typeof q === 'object' ? q.seed : q); }, onClose: () => this.resume() }); }
  // Choose a place to be led to. The choice is kept with the saved game until you are there.
  whereTo(back) {
    const { W, s, ship: S, player: P, body: b } = this, ship = this.mode === 'ship', L = b ? places(b, ship ? S.pos : P.pos, ship ? null : S.pos) : []; if (!L.length) { this.ui.toast(b && b.gas && this.port(b) ? `There are no lanterns here. Fly to ${this.port(b)} first.` : 'There are no lanterns here.'); return; }
    this.free(); this.sound.play('ui-open'); this.ui.guide({ world: b.name, places: L, goal: s.goal, onPick: id => this.lead(id), onClose: () => (back ? back() : this.resume()) });
  }
  lead(id) { const { s } = this; s.goal = id || ''; s.taught.guide = 1; this.resume(); this.sound.play('ui-select'); const g = this.goal(); if (g && g.id !== 'ship' && this.mode !== 'ship' && g.b === this.body) { const d = arc(g.b, this.player.pos, g.p); if (d > WALK) this.ui.toast(`${g.name} is ${Math.round(d / 1000)} km away. The trail leads to your ship.`); } this.save(); }
  goal() { const { s, W } = this; if (!s.goal || !W.sys) return null; if (s.goal === 'ship') return { id: 'ship', b: W.nearest(this.ship.pos), p: this.ship.pos, name: 'Your ship', col: [0.95, 0.9, 0.78] }; for (const b of W.sys.bodies) for (const L of b.lanterns || []) if (L.id === s.goal) return { id: L.id, b, p: L.p, d: L.d, L, name: L.name || 'The lantern', col: L.col || Props.LANTERN.light }; s.goal = ''; return null; }
  // Once a frame: is the chosen place reached, and where does the trail lead?
  guiding(dt, b, pos, mode, night) {
    let g = this.goal(); if (g && mode !== 'ship' && g.L && g.L.lit && dist(g.p, pos) < 14) { this.s.goal = ''; this.sound.play('ui-select'); g = null; } const A = this.action, on = mode !== 'ship' && !A.fight && A.danger < 0.3 && !A.down; this.aim = g; this.via = this.guide.step(dt, { W: this.W, b, pos, goal: g, ship: this.ship.landed && this.W.nearest(this.ship.pos) === b ? this.ship.pos : null, on });
    if (!this.photo && !this.hideHud) this.guide.draw(this.R, this.cam, this.clock, night);
  }
  journal() { this.free(); this.sound.play('ui-open'); const { s } = this; this.ui.journal({ worlds: Object.entries(s.landed).map(([key, w]) => ({ key, ...w, lit: [0, 1, 2, 3, 4].filter(i => s.lit[key + '/' + i]).length })), species: Object.entries(s.seen).map(([key, q]) => ({ key, ...q, friend: !!s.friends[key] })), onClose: () => this.resume() }); }
  openPhoto() { const c = this.cam; this.free(); this.input.hit.clear(); /* the P that opens it must not close it again */ this.photo = { pos: [...c.pos], f: c.f, fov: c.fov, tilt: 0, hide: false }; const W = this.W; this.ui.photo({ time: this.hour(), fov: c.fov * 57.3, onTime: t => { W.t += (t - this.hour()) * DAY; }, onFov: v => (this.photo.fov = clamp(v > 3 ? v / 57.3 : v, 0.12, 2)), onTilt: v => (this.photo.tilt = v), onHide: v => (this.photo.hide = v), onExit: () => this.resume() }); this.input.enabled = true; }
  // Local time of day where the eye is: 0 midnight, 0.25 sunrise, 0.5 noon.
  hour() { const W = this.W, e = W.dir(this.body || W.nearest(this.cam.pos), this.cam.pos), s = W.sun(); return sat(0.5 - Math.atan2(dot(cross(W.axis, s), e), dot(s, e)) / TAU); }
  // ---- light and discoveries
  gain(n) { this.s.light = clamp(this.s.light + n, 0, MAX); }
  see(key, name, latin, kind) { const { s, body } = this; if (s.seen[key]) return false; s.seen[key] = { name, latin, world: body.name, note: body.label, kind }; this.gain(GAIN.species); this.ui.discover({ key, title: name, sub: latin, kind, reward: GAIN.species }); this.sound.play('discover'); return true; }
  scan() {
    if (this.mode === 'title') return; const p = this.mode === 'ship' ? this.ship.pos : this.player.pos, b = this.body; this.action.scanned(p); if (this.pulse) return; const far = (this.reach = this.action.range); this.pulse = { p: [...p], r: 1, c: [0.25, 0.7, 0.8], max: far + 15 }; this.sound.play('scan'); this.marks = 14; this.s.taught.scan = 1; if (!b || b.gas) return;
    for (const q of this.fauna.scan(p, far) || []) this.see(q.key, q.name, q.latin || q.def?.latin || b.label, 'Creature'); this.crys = this.crystals(p, far).slice(0, far > 95 ? 12 : 8);
    const near = new Set(); for (const t of this.R.tiles || []) for (let k = 0; k < t.rules.length; k++) { const f = b.flora.find(f => f.slot === t.rules[k].slot); if (!f || near.has(f) || !t.lists[k].length) continue; const a = t.lists[k], o = [t.c[0] + b.pos[0] - p[0], t.c[1] + b.pos[1] - p[1], t.c[2] + b.pos[2] - p[2]]; for (let i = 0; i < a.length; i += 6) if ((a[i] + o[0]) ** 2 + (a[i + 1] + o[1]) ** 2 + (a[i + 2] + o[2]) ** 2 < 6400) { near.add(f); break; } } let n = 0; for (const f of near) if (n < 2 && this.see(b.key + '/f' + f.slot, KINDS[f.kind] || PLAIN[f.type], f.name, PLAIN[f.type])) n++;
  }
  crystals(p, r) { const out = [], b = this.body; if (!b || b.gas) return out; for (const t of this.R.tiles || []) for (let k = 0; k < t.rules.length; k++) if (t.rules[k].slot === 8) { const a = t.lists[k], ox = t.c[0] + b.pos[0], oy = t.c[1] + b.pos[1], oz = t.c[2] + b.pos[2]; for (let i = 0; i < a.length; i += 6) { if (t.gone && t.gone.has(k * 100000 + i)) continue; const q = [a[i] + ox, a[i + 1] + oy, a[i + 2] + oz], d = dist(q, p); if (d < r) out.push({ p: q, d, t, id: k * 100000 + i }); } } return out.sort((x, y) => x.d - y.d); }
  take(c) { if (c.thing) { const T = this.fauna.odds.things, i = T.indexOf(c.thing); if (i >= 0) T.splice(i, 1); } else this.pluck(c); this.gain(GAIN.crystal); this.sound.play('crystal'); this.s.taught.crystal = 1; }
  // The nearest world with ground, seen from one without.
  port(b) { let n = '', m = 1e30; for (const q of this.W.sys.bodies) { const d = dist(q.pos, b.pos); if (!q.gas && d < m) { m = d; n = q.name; } } return n; }
  // Somebody else was quicker: it is gone from the ground, and the light with it.
  pluck(c) { let g = this.R.gone.get(c.t.key); if (!g) this.R.gone.set(c.t.key, (g = new Set())); g.add(c.id); this.crys = this.crys.filter(x => x.id !== c.id || x.t !== c.t); }
  relight(L) { const { s, body: b } = this; (b.lanterns || []).forEach(q => { if (q !== L && q.lit) this.knit[pairKey(L, q)] = { from: L, t: -1.4 }; }); L.lit = true; s.lit[L.id] = 1; if (s.goal === L.id) s.goal = ''; if (!s.order.includes(L.id)) s.order.push(L.id); s.taught.lantern = 1; this.gain(GAIN.lantern); const n = b.lanterns.filter(q => q.lit).length; this.sound.play('lantern'); this.pulse = { p: [...L.p], r: 2, c: mul(L.col || Props.LANTERN.light, 1.4), v: 160, max: 900 }; if (n === b.lanterns.length) this.flash = { b, t: -5 }; this.later = { t: n > 1 ? 5 : 0, fn: () => { this.ui.awaken(b.name, n, b.lanterns.length, L.name); if (n === b.lanterns.length) this.sound.play('awaken'); } }; /* first the ribbons are seen, then the words come */ /* the animals answer by themselves */ this.save(); }
  awake(b = this.body) { return !!b && b.lanterns.length > 0 && b.lanterns.every(l => l.lit); }
  // ---- travel between stars
  warp(seed) { if (this.mode !== 'ship') { this.mode = 'ship'; } if (this.ship.landed) this.ship.takeoff(); this.warping = { seed, t: 0, done: false }; this.gain(-WARP); this.sound.play('warp'); this.input.enabled = false; }
  stepWarp(dt) {
    const w = this.warping, R = this.R, W = this.W; w.t += dt; const a = ss(0, 2.4, w.t); R.warp = w.done ? 1 - ss(0, 1.8, w.t - w.at) : a; R.fade = w.done ? 1 - ss(0, 0.9, w.t - w.at) : ss(2.2, 3, w.t);
    if (!w.done && w.t > 3.05) { this.enter(w.seed); const { b, d, f } = this.startAt, out = norm(add(d, mul(f, 0.35))), p = mad(b.pos, out, b.R * 3.4); this.ship.place(b, out, flat(f, out), false); this.ship.pos = p; this.ship.fr = frame(norm(sub(mad(b.pos, d, b.R), p)), out); if (this.ship.vel) this.ship.vel = [0, 0, 0]; this.player.pos = [...p]; w.done = true; w.at = w.t + 0.12; R.reset = 2; }
    if (w.done && w.t > w.at + 1.8) { this.warping = null; R.warp = 0; R.fade = 0; this.input.enabled = true; this.input.lock(); const y = this.W.sys; if (y.name) this.ui.discover({ title: y.name, sub: `${y.star.cls} star, ${y.bodies.length} worlds`, kind: 'System', reward: 0 }); this.save(); }
  }
  // ---- what the traveller can do right now
  act(dt) {
    const { input: I, player: P, ship: S, fauna: F, body: b, s, action: A } = this; let prompt = null, hold = null; const E = I.is('KeyE'); this.near = null; if (A.down || this.arrive) { this.prompt = null; this.hold = 0; return; } this.tools(dt);
    if (this.mode === 'ship') {
      if (I.pressed('KeyF')) { if (S.landed) this.leave(); else if (b && !S.land() && LAND[S.landFail]) this.ui.toast(LAND[S.landFail]); } if (S.landed && I.pressed('Space', 'KeyW')) S.takeoff(); if (S.landed) prompt = { key: 'F', text: 'Step outside' }; else if (S.alt < 260 && !S.landing && b && !b.gas) prompt = { key: 'F', text: 'Land' };
    } else if (this.mode === 'ride') { prompt = { key: 'F', text: 'Climb down' }; if (I.pressed('KeyF')) { P.dismount(); this.rideA = null; this.mode = 'foot'; this.sound.play('mount'); } }
    else if (this.mode === 'foot' && b) {
      const L = !A.fight && b.lanterns.find(l => !l.lit && dist(l.p, P.pos) < 11), em = A.near(), ds = dist(S.pos, P.pos), up = this.W.dir(b, P.pos); const a = F.pick(P.pos, P.f, 7), m = F.canRide(a) ? a : this.mountBy(P, 5.5), can = !!m, lost = !L && F.odds.things.find(t => dist(t.p, P.pos) < 2.6), c = lost ? { thing: lost } : !L && this.crystals(P.pos, 3.2)[0], pal = !A.fight && a && F.canBoard(a) ? a : null;
      if (L) hold = { key: 'E', text: 'Hold to relight ' + the(L.name), t: 1.8, fn: () => A.siege(L) };
      else if (em) hold = { key: 'E', ...em };
      else if (c) { prompt = { key: 'E', text: 'Take the crystal' }; if (I.pressed('KeyE')) this.take(c); }
      else if (pal && (E || this.hold > 0 || !can && ds >= 11 && (!F.friendOf(pal).crew || P.speed < 0.3))) hold = { key: 'E', text: F.friendOf(pal).crew ? 'Hold to let it stay here' : 'Hold to travel together', t: 1.2, fn: () => this.travel(pal) };
      else if (ds < 11) prompt = { key: 'F', text: 'Board the ship' };
      else if (a && !a.friend && !A.fight && (!can || E || this.hold > 0)) hold = { key: 'E', text: 'Hold to share light', t: 1.4, fn: () => { if (s.light < SHARE) { this.ui.toast('You have no light to share.'); return; } this.gain(-SHARE); F.befriend(a); s.friends[a.key2 || a.sp.key] = 1; this.sound.play('share'); s.taught.share = 1; } };
      else if (can) prompt = { key: 'F', text: m === pal && !F.friendOf(m).crew ? 'Ride, or hold E to travel together' : 'Ride' };
      if (a && E && !L && !em && !c) this.near = a; // it stands still and looks at you while you offer light
      if (I.pressed('KeyF')) { if (can && ds >= 11) { this.rideA = m; P.mount(m); this.mode = 'ride'; this.sound.play('mount'); } else if (ds < 11) this.board(); }
    }
    if (hold) { this.hold = E ? Math.min(1, this.hold + dt / hold.t) : Math.max(0, this.hold - dt * 3); if (hold.keep && E) A.course.keep = 0.25; prompt = { key: hold.key, text: hold.text, progress: hold.value ?? this.hold }; if (this.hold >= 1) { this.hold = 0; I.down.delete('KeyE'); hold.fn(); } } else this.hold = 0;
    if (I.pressed('KeyX') || (this.mode !== 'ship' && I.pressed('KeyQ'))) this.scan(); if (I.pressed('KeyV')) { if (this.mode === 'ship') S.cockpit = !S.cockpit; else P.third = !P.third; } if (I.pressed('KeyM')) this.map(); else if (I.pressed('KeyG')) this.whereTo(); else if (I.pressed('KeyJ')) this.journal(); else if (I.pressed('KeyP')) this.openPhoto(); else if (I.pressed('Escape') && !I.locked) this.pause(); if (I.pressed('KeyH')) this.hideHud = !this.hideHud; this.prompt = prompt;
  }
  // Ask a friend along in the ship, or let it stay where it is.
  travel(a) { const F = this.fauna, n = a.sp.def.name, on = F.friendOf(a)?.crew; if (on ? F.settleHere(a) : F.invite(a)) { this.sound.play('share'); this.ui.toast(on ? `${n} will stay on ${this.body.name}.` : `${n} will travel with you, to any world.`); this.save(); } }
  // The nearest friend in front that can be ridden: a herd mate who steps closer must not take its place.
  mountBy(P, r) { let best = null, bd = 1e9; for (const a of this.fauna.list) { if (a.fade < 0.5 || !this.fauna.canRide(a)) continue; const v = sub(a.pos, P.pos), d = len(v), k = (a.sp.def.height || 1) * (a.scale || 1) * 0.4; if (d < r + k && d < bd && dot(v, P.f) > d * 0.3) { best = a; bd = d; } } return best; }
  // Light as a tool: mouse buttons, C and R. In the ship a click bursts light at wisps.
  tools(dt) {
    const { input: I, player: P, action: A } = this, look = this.facing(); if (this.mode === 'ship') { if (I.pressed('Mouse0') && !this.ship.landed) A.strike('burst'); return; }
    A.button(I.btn.has(0) || I.pressed('Mouse0'), dt, look); if (I.pressed('Mouse2')) A.strike('turn', null, look); if (I.pressed('KeyR')) A.strike('burst', null, look); if (I.pressed('KeyC') && P.mode !== 'swim') { const x = I.is('KeyD') - I.is('KeyA'), y = I.is('KeyW') - I.is('KeyS'); A.strike('dodge', null, x || y ? add(mul(look, y), mul(cross(look, P.up), x)) : mul(look, -1)); }
  }
  // The way the eye looks along the ground. In a fight it may stand to one side, and hands and feet follow the eye.
  facing() { const P = this.player; return this.mode === 'foot' && P.third && this.eye.yaw ? rotAxis(P.head, P.up, this.eye.yaw) : P.head; }
  // A mount goes where its rider looks. A and D lead off to the side of that, and alone they set it walking that way.
  rein(inp) { const P = this.player, [x, y] = inp.move, go = y > 0.05 ? y : y > -0.05 && Math.abs(x) > 0.05 ? Math.abs(x) : y; return { ...inp, move: [0, go], heading: rotAxis(P.head, P.up, -inp.look[0] - (go > 0 ? Math.atan2(x, Math.max(y, 0) + 0.35) * 0.85 : 0)) }; }
  steer(inp, dt) {
    const { player: P, action: A } = this; if (this.mode !== 'foot' || !P.third) return; const a = this.eye.yaw, [x, y] = inp.move; if (a) { const c = Math.cos(a), s = Math.sin(a); inp.move = [x * c - y * s, y * c + x * s]; }
    // hands off the mouse: the head turns by itself toward whoever is about to strike
    const L = Math.abs(inp.look[0]) + Math.abs(inp.look[1]); this.idleT = L > 2e-4 ? 0 : this.idleT + dt; if (L > 0.004) this.show = null; const e = A.fight && this.idleT > 0.6 && A.focus(); if (!e || !(e.kind === 'warden' || e.state === 'wind' || e.state === 'lunge')) return; const v = flat(sub(e.pos, P.pos), P.up), g = Math.atan2(dot(cross(P.head, v), P.up), dot(P.head, v)); if (Math.abs(g) > 0.45) P.head = norm(rotAxis(P.head, P.up, clamp(g, -1, 1) * 1.3 * ss(0.6, 1.4, this.idleT) * dt));
  }
  // What a blow does to the picture: the eye shakes, time catches for an instant, and it holds its breath when the dark breaks.
  feel(e, far) {
    const near = 1 / (1 + (far / 13) ** 2), hit = (shake, stop = 0) => { this.trauma = Math.min(1, this.trauma + shake); if (stop && this.catchT <= 0) { this.stop = stop; this.catchT = 0.3; } }, w = e.kind === 'warden';
    if (e.type === 'hit') hit(0.4 + 0.45 * e.k, 0.06); else if (e.type === 'turn') hit(0.3, 0.09); else if (e.type === 'cut') hit(0.09 + 0.03 * Math.min(e.n, 4), 0.025); else if (e.type === 'crash') hit(0.25 * near); else if (e.type === 'slam') hit((e.fall ? 0.3 : 0.85) * near); else if (e.type === 'fell') hit(0.3 * near);
    else if (e.type === 'burn') { hit(w ? 0.9 : 0.2 * near, w ? 0.12 : 0.045); if (w) this.breath = 1.5; } else if (e.type === 'warden') { hit(0.75); if (e.stage) this.breath = 0.9; } else if (e.type === 'clear') { this.breath = Math.max(this.breath, 0.8); this.show = { t: 5, L: e.lantern }; }
  }
  tempo(dt) { this.catchT -= dt; if (this.mode !== 'foot' && this.mode !== 'ride') return dt; if (this.stop > 0) { this.stop -= dt; return dt * 0.06; } if (this.breath > 0) { this.breath -= dt; return dt * mix(1, 0.32, ss(0, 0.45, this.breath)); } return dt; }
  shake(dt) {
    const c = this.cam; this.shakeT += dt; this.trauma = Math.max(0, this.trauma - dt * 1.5); const s = this.trauma ** 2 * (this.calm ? 0.12 : 1), t = this.shakeT; if (s < 1e-3) return; const n = k => Math.sin(t * 29 + k * 1.7) * 0.6 + Math.sin(t * 47.3 + k * 4.1) * 0.4;
    c.pos = mad(mad(c.pos, c.f.r, n(0) * 0.09 * s), c.f.u, n(1) * 0.09 * s); const f = norm(mad(mad(c.f.f, c.f.r, n(2) * 0.02 * s), c.f.u, n(3) * 0.02 * s)), r = rotAxis(norm(cross(f, c.f.u)), f, n(4) * 0.026 * s); c.f = { f, r, u: cross(r, f) };
  }
  // The dark swallows daylight: g 0..1. By night there is little left to take, so only the colours pale.
  mood(g, el) { const R = this.R; R.vig = 0.3 + 0.27 * g; if (g < 0.002) return {}; const c = this.W.sunCol, day = ss(-0.05, 0.12, el), o = { sat: mix(1.3, 1.04, g), sunCol: [c[0] * (1 - 0.72 * g), c[1] * (1 - 0.66 * g), c[2] * (1 - 0.5 * g)] }; if (day > 0) o.expLim = [0.02, Math.exp(mix(Math.log(GLOOM[0]), Math.log(GLOOM[1]), g * day))]; return o; }
  // Danger, once a frame: action.js decides, this spends the light, moves the traveller and tells the player.
  brave(dt, pos, vel, mode, night, b) {
    const { action: A, player: P, ship: S, W, s, ui, sound, cam } = this; A.update(dt, { pos, vel, f: mode === 'ship' ? S.fr.f : this.facing(), mode, ship: { pos: S.pos, vel: S.vel, landed: S.landed }, ride: this.rideA, night, awake: this.awake(b), light: s.light, lit: Object.keys(s.lit).length, setting: this.set.danger, fauna: this.fauna, taught: s.taught, flames: s.flames, did: P.events, home: this.startAt.b === b ? this.startAt : null }); this.gain(A.settle()); if (mode === 'foot') P.vel = mad(P.vel, A.push, dt * (P.grounded ? 12 : 1)); P.powers = A.limbs; P.drive = A.slide && mode === 'foot' ? mul(A.slide.dir, A.slide.v) : null; P.beads = WON.map(k => A.own.includes(k) ? FLAMES[k].col : null); const lamp = (this.lamp = b.lanterns.find(L => dist(L.p, pos) < 40)); P.solids = A.list.filter(e => e.kind === 'warden' && e.dissolve < 0.5).map(e => { /* how close one gets is up to the warden; at 0 nothing stands in the way */ const v = sub(pos, e.pos), l = len(mad(v, e.up, -dot(v, e.up))); e.skirt = Math.min(wardenOf(e.look).skirt(e), Math.max(e.skirt || 0, l - 0.3) + 3 * dt); return { p: e.pos, r: e.skirt, h: 20 }; }).filter(s => s.r > 0); if (lamp) for (const o of Props.LANTERN.solids) P.solids.push({ p: mad(mad(mad(lamp.p, lamp.f.r, o.p[0]), lamp.d, o.p[1]), lamp.f.f, -o.p[2]), r: o.r, h: o.h }); if (b.seven) for (const L of b.seven) if (dist(L.p, pos) < 14) P.solids.push({ p: L.p, r: RING.solid, h: 4.6 });
    // while the dark is here nobody slips in between the petals; who stands inside is eased out
    if (lamp && A.hold && A.hold.L === lamp) { const v = sub(pos, lamp.p), l = len(mad(v, lamp.d, -dot(v, lamp.d))); this.ring = Math.min(3.75, Math.max(this.ring || 0, l - 0.3) + 2.2 * dt); P.solids.push({ p: lamp.p, r: this.ring, h: 20 }); } else this.ring = 0;
    // wild animals run before the dark gathers
    if (A.hold && this.fauna.alarms && (this.alarmT = (this.alarmT || 0) - dt) <= 0) { this.alarmT = 1; this.fauna.alarms.push({ p: A.hold.L.p, v: [0, 0, 0], R: A.hold.S.warden ? 75 : 50, k: 1, until: this.fauna.time + 1.1 }); }
    P.gather = mode === 'ship' ? 0 : A.gather; A.palms = mode !== 'ship' && P.third ? P.focus() : null; // the body gathers with the light, and the light flows into the palms
    for (const e of A.events) {
      if (mode !== 'ship') { if (e.type === 'act') P.act(e.kind, e); else if (e.type === 'hit') P.act('flinch', { dir: sub(e.from, pos), power: e.k, soft: e.soft }); else if (e.type === 'fall') P.act('fall'); }
      if (e.impulse && mode === 'foot') { P.vel = add(P.vel, e.impulse); if (dot(e.impulse, P.up) > 1) { P.grounded = false; P.mode = 'air'; P.air = 0; P.lock = 0.12; P.armed = false; } } const v = e.pos ? sub(e.pos, cam.pos) : null, far = v ? len(v) : 0; const cue = e.type === 'act' ? e.kind : { hit: 'hurt', turn: 'parry', wave: 'foes', burn: 'burn', slam: 'slam', warden: 'warden', fall: 'fall', wake: 'wake', storm: e.done ? '' : 'foes', cut: 'burn', crash: 'slam', fell: 'slam', siege: 'warden' }[e.type]; this.feel(e, far); if (cue) sound.play(cue, { gain: ({ cut: 0.4, crash: 0.5, fell: 0.4, siege: 0.6 }[e.type] ?? 1) / (1 + far * far / 2500), pan: v ? clamp(dot(v, cam.f.r) / Math.max(far, 1), -1, 1) : 0 });
      if (e.type === 'hit') { const q = sub(e.from, pos); ui.hit(Math.atan2(dot(q, cam.f.r), dot(q, cam.f.f)), e.k); if (e.ship) S.shake = Math.max(S.shake, 0.2 + 0.5 * e.k); }
      else if (e.type === 'act' && e.kind === 'burst' && mode === 'ride' && this.rideA) this.rideA.speed += 5;
      else if (e.type === 'clear') this.relight(e.lantern);
      else if (e.type === 'sound') sound.play(e.name, { gain: e.gain ?? 1, n: e.n, pan: e.dir ? clamp(dot(e.dir, cam.f.r), -1, 1) * 0.8 : 0 });
      else if (e.type === 'mote') sound.play('crystal', { gain: 0.6 });
      else if (e.type === 'won') { const F = FLAMES[e.flame]; if (!s.flames.includes(e.flame)) s.flames.push(e.flame); ui.discover({ title: F.name, sub: F.won, kind: 'Flame', reward: 0 }); sound.play('awaken', { gain: 0.7 }); this.save(); }
      else if (e.type === 'warden' && !e.stage) ui.discover({ title: 'The warden', sub: 'It holds the last flame of this world', kind: 'Warden', reward: 0 });
      else if (e.type === 'storm' && !e.done) ui.discover({ title: 'Storm wall', sub: 'Outrun it, or find shelter', kind: 'Storm', reward: 0 });
      else if (e.type === 'throw' || (e.type === 'fall' && this.mode === 'ride')) { P.dismount(); this.rideA = null; this.mode = 'foot'; }
      if (e.type === 'given') { const F = FLAMES[e.kind]; P.act('wave', { power: 0.6 }); this.pulse = { p: [...e.pos], r: 1.5, c: mul(F.col, 0.25), v: 60, max: 120 }; if (e.left) ui.toast(F.name + ' is given back.'); this.save(); }
      else if (e.type === 'dark') { if (e.what === 'over') this.end = new Ending(this, W.sys.dark === false); else if (e.what === 'left') ui.toast('You left the ring. What you gave stays given.'); else if (e.what === 'one' && !A.course.given.size) ui.discover({ title: 'The last warden', sub: 'It wears a shape from every kind of world', kind: 'Warden', reward: 0 }); else if (e.what === 'two') ui.toast('Nothing is left to give. Your own light has to do.'); }
      if (e.type === 'lost' && e.why === 'left') ui.toast('You went too far from the lantern, and it stayed dark. Go back and try again.');
      if (e.type === 'fall') { this.fell = true; ui.discover({ title: 'Your light went out', sub: e.to.dark ? 'You wake at the edge of the ring' : e.to.lantern ? 'A lantern calls you back' : 'You wake where you began', kind: 'Fall', reward: 0 }); }
      else if (e.type === 'wake') { const far = dist(W.at(b, e.d, 0), pos) > 1500; P.place(b, e.d, e.f); P.act('wake'); this.arrive = { t: 0, far }; if (far) for (const n of this.R.surf.nodes) n.used = 0; /* the old ground may go at once */ if (e.ship) S.place(b, e.ship, e.f, true); this.rideA = null; this.mode = 'foot'; this.blend = null; this.eye.rest(); this.R.reset = 2; this.save(); }
    }
    // the light returns once there is ground to stand on: the last lantern may be half a world away
    const q = this.arrive; if (q) { const S = this.R.surf; q.t += dt; this.R.loading = q.far; if (q.far) S.K = this.R.q.K * 0.5; /* the near ground first, the fine distance later */ if (!q.far || q.t > 0.5 && this.footing(b) >= b.maxL - 1 || q.t > 5) { this.arrive = null; S.K = this.R.q.K; this.R.loading = false; P.act('wake'); } }
  }
  // When the traveller's light goes out the picture goes dark, not white: first the fall is seen, then the dark comes, and it lifts once there is ground to stand on.
  dusk(dt) { const D = this.action.down, to = this.arrive || this.end?.dark || (D && !D.woke && D.t > 0.75) ? 1 : 0, k = this.dim || 0; if (!to && !k) return; const n = mix(k, to, damp(to ? 6 : 2.2, dt)); this.dim = !to && n < 0.004 ? 0 : n; this.canvas.style.opacity = this.dim ? 1 - this.dim : ''; }
  // How fine the ground under the traveller is by now, as a level of the patch tree.
  footing(b) { const q = dirFace(sub(this.player.pos, b.pos)); let n = b.roots[q.f]; for (;;) { const N = 2 << n.l, x = Math.min(N - 1, Math.floor((q.u + 1) / 2 * N)), y = Math.min(N - 1, Math.floor((q.v + 1) / 2 * N)); if (!n.kids || !n.kids.every(k => k.ready)) return n.ready ? n.l : -1; n = n.kids[(x & 1) + 2 * (y & 1)]; } }
  board() { this.mode = 'ship'; if (this.s.goal === 'ship') this.s.goal = ''; if (this.fauna.aboard()) { this.ui.toast(this.fauna.crewName() + ' climbs aboard with you.'); this.sound.play('mount'); } this.s.taught.board = 1; this.sound.play('ui-select'); this.blend = { pos: [...this.cam.pos], f: this.cam.f, k: 0 }; }
  leave() { const { W, ship: S, player: P } = this, b = W.nearest(S.pos), q = S.enterPoint ? S.enterPoint() : mad(S.pos, S.fr.r, -4), d = W.dir(b, Array.isArray(q) ? q : q.p); P.place(b, d, flat(S.fr.f, d)); this.mode = 'foot'; this.fauna.ashore(P.pos, sub(S.pos, P.pos)); /* on the side away from the hull */ this.blend = { pos: [...this.cam.pos], f: this.cam.f, k: 0 }; if (!this.s.landed[b.key]) { this.s.landed[b.key] = { name: b.name, label: b.label, system: W.sys.name }; this.gain(GAIN.world); this.ui.discover({ title: b.name, sub: b.label + ' world', kind: 'First steps', reward: GAIN.world }); this.sound.play('discover'); } this.save(); }
  // ---- one frame
  frame(real) {
    const dt = this.tempo(real), { R, W, cam, player: P, ship: S, fauna: F, input: I, ui, s } = this, busy = !!ui.open && !this.photo; this.clock += dt; W.seaT = R.time; if (!busy && !this.photo) W.t += dt; s.played += real; this.pace(real); if (this.fadeTo !== undefined && !this.warping) R.fade = mix(R.fade, this.fadeTo, damp(2.4, dt)); this.dusk(real);
    const inp = busy || this.photo || this.warping || this.mode === 'title' || this.action.down || this.arrive || this.end ? NO_INPUT() : I.read(real), A = this.action; if (!busy && !this.photo && !this.warping && this.mode !== 'title') { if (this.end) { this.prompt = null; if (I.pressed('Space')) this.end.skip(); this.end.step(dt); } else this.act(dt); } const live = !(busy && this.mode !== 'title') && !this.photo;
    R.bodies.length = R.lights.length = R.beams.length = R.ribbons.length = 0; const idle = NO_INPUT();
    if (live) { if (this.mode === 'ship') { S.update(dt, inp); P.pos = [...S.pos]; } else { S.update(dt, idle); if (this.mode === 'ride' && this.rideA) { if (A.boost > 0) { inp.run = true; inp.up = Math.max(inp.up, A.boost); } F.ride(this.rideA, this.rein(inp), dt); } this.steer(inp, real); inp.move[0] *= A.slow ?? 1; inp.move[1] *= A.slow ?? 1; P.update(dt, inp, cam); } }
    if (this.warping) this.stepWarp(dt); // before anything asks which world this is: the system may change here
    const mode = this.mode === 'title' ? 'foot' : this.mode, pos = mode === 'ship' ? S.pos : P.pos, act = W.nearest(pos), up = W.dir(act, pos), alt = len(sub(pos, act.pos)) - act.R; if (act !== this.body) { this.body = act; F.setBody(act); A.ended = s.ended; A.setBody(act); this.crys = []; }
    const sun = W.sun(), night = ss(0.05, -0.18, dot(up, sun)); if (live && this.mode !== 'title' && !this.warping) this.brave(dt, pos, mode === 'ship' ? S.vel : P.vel, mode, night, act); if (live) F.update(dt, { pos, vel: mode === 'ship' ? S.vel : P.vel, mode, ship: { pos: S.pos, vel: S.vel, landed: S.landed }, night, pulse: this.pulse, awake: this.awake(act), focus: this.near, ...this.sense(act, pos), ...this.around(dt, act, mode) });
    // camera
    if (this.photo) this.flyPhoto(dt); else if (this.mode === 'title') this.drift(dt); else { (mode === 'ship' ? S : P).camera(cam, dt, inp); if (this.set.fov && mode !== 'ship') cam.fov = this.set.fov * Math.PI / 180;
      if (this.show && (this.show.t -= real) <= 0) this.show = null; const L = this.lamp, Q = this.show && this.show.L; if (mode === 'foot' && P.third) this.eye.update(cam, P, { foe: !A.down && (A.fight || A.danger > 0.3) ? A.focus() : null, show: Q ? { p: mad(Q.p, Q.d, 5), d: 21, top: 12 } : A.course ? A.course.show : null, rocks: A.rocks, beasts: F.list, dark: A.list, down: !!A.down, lamp: L, k: L ? this.lift[L.id] : 0, fight: A.danger > 0.3 }, real), this.eye.veil.forEach(s => A.part(s)); else this.eye.rest(); this.shake(real);
      const B = this.blend; if (B) { B.k += dt / 0.9; const k = ss(0, 1, B.k); if (B.k >= 1 || dist(B.pos, cam.pos) > 400) this.blend = null; else { cam.pos = mad(mul(B.pos, 1 - k), cam.pos, k); cam.f = frame(add(mul(B.f.f, 1 - k), mul(cam.f.f, k)), add(mul(B.f.u, 1 - k), mul(cam.f.u, k))); } } }
    if (A.course && !this.photo && mode === 'foot') A.course.shot(cam, real); if (this.end) this.end.camera(cam, real);
    S.draw(dt); if (mode !== 'ship' && !(this.photo && this.photo.hide)) P.draw(dt); this.lanterns(dt, act, night); if (this.mode !== 'title') this.guiding(live ? dt : 0, act, pos, mode, night); F.draw(cam); this.oddments(act); A.draw(cam, live ? dt : 0); this.spray(live ? dt : 0);
    if (this.pulse) { const q = this.pulse; q.r += dt * (q.v || 70); if (q.r > (q.max || 110)) this.pulse = null; } R.pulse = this.pulse; this.marks = Math.max(0, this.marks - dt); if (!this.warping) R.warp = mix(R.warp, mode === 'ship' && S.pulse > 0.02 ? Math.min(0.42, S.pulse * 0.42) : 0, damp(3, dt));
    this.hear(dt, mode, act, alt, night); const lit = this.awake(act), sh = W.shine(cam.pos, act); if (lit) sh.shineC = sh.shineC.map((v, i) => v * 1.25 + [0.05, 0.035, 0.02][i]); const pk = PARTS[act.kind], low = pk && alt < 400, parts = low ? [pk[night > 0.5 ? 1 : 0]] : []; parts.push(...A.parts); if (lit && low) parts.push({ size: 60, r: 0.03, n: 220, vel: [0.1, 0.5, 0.1], col: [3.4, 1.9, 0.7], a: 0.8 * (0.3 + 0.7 * night), sway: 1.4, blink: 1 });
    R.render({ hole: this.hole(), cam, act, sun, sunRot: W.sunRot(), sunCol: W.sunCol, night, ...sh, ...this.mood(A.gloom || 0, dot(up, sun)), near: mode === 'ship' && S.cockpit ? 0.08 : 0.12, parts, push: mode === 'foot' && P.grounded ? [...sub(P.pos, cam.pos), 1.1] : [0, 0, 0, 0.01], patch: this.nest && [...sub(this.nest, cam.pos), 1.5] }, dt); this.shown(dt, mode, act, alt, night);
    if ((this.saveT = (this.saveT || 0) + dt) > 20) { this.saveT = 0; this.save(); } I.end();
  }
  // What a companion can notice for you: the nearest dark lantern, and where the nearest of the Quell stands.
  sense(b, p) { const near = (l, at) => { let q = null, d = 1e12; for (const x of l) { const k = dist(at(x), p); if (k < d) { d = k; q = at(x); } } return q; }; return { lead: near((b.lanterns || []).filter(l => !l.lit), l => l.p), menace: near(this.action.list.filter(e => e.state !== 'burn' && e.state !== 'flee'), e => e.pos) }; }
  // What the animals notice of the traveller's doings: a jump, the way they face, a crystal they are walking up to, and where the ship leaves room for small stones.
  around(dt, b, mode) {
    const P = this.player, S = this.ship; if (mode !== 'foot' || !b || b.gas) return {}; if ((this.lootT = (this.lootT || 0) - dt) <= 0) { this.lootT = 0.4; const c = this.action.fight ? null : this.crystals(P.pos, 13)[0]; this.loot = c ? { p: c.p, id: c.t.key + '/' + c.id, gone: () => !!this.R.gone.get(c.t.key)?.has(c.id), take: () => this.pluck(c) } : null; }
    return { jumped: P.events.some(e => (e.name || e.type || e) === 'jump'), face: this.facing(), loot: this.loot, shelf: S.landed ? i => this.shelf(b, i) : null };
  }
  // A neat row beside the ship.
  shelf(b, i) { const S = this.ship, W = this.W; if (!this.row || dist(this.row.at, S.pos) > 0.5) { const q = S.enterPoint(), up = W.dir(b, q), out = flat(sub(q, S.pos), up); this.row = { at: [...S.pos], q: mad(q, out, 1.1), up, out, s: cross(up, out) }; } const { q, up, out, s } = this.row, d = W.dir(b, mad(mad(q, s, (i % 8 - 3.5) * 0.27), out, Math.floor(i / 8) * 0.27)); return W.at(b, d, W.height(b, d)); }
  // Things carried in a mouth or left lying about.
  oddments(b) {
    const { R, fauna: F } = this; this.nest = null; if (!b || b.gas) return; const put = (c, p, up, f, s) => { if (c.kind === 'crystal') { const g = b.pal.glow || (b.kind === 'ember' ? [1, 0.32, 0.05] : [0.21, 0.75, 1]), k = b.key; if (this.gemOf !== k) { this.gemOf = k; this.gem = R.g.model(Props.crystalMesh(g, 7, 1)); } R.bodies.push({ m: this.gem, f: frame(f, up), p, s, glow: 0.8 }); } else { const m = ((this.stones ||= [])[c.seed % 8] ||= R.g.model(Props.pebbleMesh(c.seed % 8 + 1))); R.bodies.push({ m, f: frame(f, up), p, s, glow: 0 }); } };
    for (const a of F.list) if (a.carry && a.fade > 0.3 && !a.ai.stale) put(a.carry, mouth(a), a.carry.kind === 'crystal' ? a.rt : a.up, a.carry.kind === 'crystal' ? a.up : a.f, a.carry.s || 0.75);
    for (const t of F.odds.things) put(t, t.p, t.d, rotAxis(anyPerp(t.d), t.d, t.h), t.s);
    const q = F.crew; if (q && q.stones && q.body === b.key && this.ship.landed && dist(this.ship.pos, this.cam.pos) < 120) { this.nest = q.stones.length ? this.shelf(b, 3) : null; q.stones.forEach((n, i) => { const p = this.shelf(b, i), up = this.row.up; put({ kind: 'pebble', seed: n }, p, up, rotAxis(this.row.out, up, n % 6), 0.7 + n % 5 * 0.07); }); }
  }
  // Frame times arrive in whole display ticks (20.8, then 27.8 ms) while the pictures follow evenly, so a step taken straight from them jitters. This gives the steady rate and pays the difference back
  // a little at a time (owe), so the total stays exact. A frame that really was long passes through whole: the world stands where the clock says.
  even(raw) {
    const m = this.beat ?? raw, k = this.owe || 0; this.beat = m + (Math.min(raw, m * 2) - m) * (Math.abs(k) > Math.max(m * 0.5, 0.009) ? 0.35 : 0.1); if (raw > m * 2 && raw > m + 0.012) { this.owe = 0; return Math.max(0.0005, raw + k); }
    const dt = clamp(m + (k + raw - m) * 0.12, m * 0.7, m * 1.3); this.owe = k + raw - dt; return dt;
  }
  // Follows the real speed: see pace.js.
  pace(dt) { const q = this.keep, R = this.R; this.ft = q.ft; if (this.clock < 6 || this.warping || this.arrive || R.loading || document.hidden) return; if (q.step(dt, dt * 1000)) { R.level(q.level); R.dyn = q.dyn; } this.ft = q.ft; }
  // What the settings ask for: a level by hand or by speed, and whether the battery saver holds the rate.
  tune() { const { set, R } = this, save = set.saver === 'on' || set.saver === 'battery' && this.drain; this.cap = save ? 1000 / 30 : 0; const auto = !QUALITY[set.quality] && !this.fixed; this.keep.choose(auto ? this.top : this.fixed || set.quality, auto, this.cap); R.level(this.keep.level); R.dyn = this.keep.dyn; }
  drift(dt) { const { b, d, f } = this.view || this.startAt, c = this.cam, W = this.W, a = Math.sin(this.clock * 0.05) * 0.16, q = norm(mad(d, f, -5 / b.R)), h = Math.max(W.surface(b, q), W.surface(b, d)) + 2.6; c.pos = W.at(b, q, h); const g = rotAxis(f, d, a), r = norm(cross(g, d)); c.f = frame(rotAxis(g, r, 0.1 + 0.02 * Math.sin(this.clock * 0.09)), d); c.fov = 0.98; }
  flyPhoto(dt) { const q = this.photo, I = this.input, n = I.read(dt), W = this.W, act = W.nearest(q.pos), up = W.dir(act, q.pos), sp = (I.is('ShiftLeft') ? 22 : 5) * dt; let F = rotAxis(q.f.f, up, -n.look[0]); const r = norm(cross(F, up)); const g = rotAxis(F, r, n.look[1]); if (Math.abs(dot(g, up)) < 0.985) F = g; q.pos = mad(mad(mad(q.pos, F, n.move[1] * sp), r, n.move[0] * sp), up, (n.up - n.down) * sp); const o = this.mode === 'ship' ? this.ship.pos : this.player.pos, v = sub(q.pos, o); if (len(v) > 260) q.pos = mad(o, norm(v), 260); const h = len(sub(q.pos, act.pos)) - act.R, m = act.gas ? 0 : W.surface(act, W.dir(act, q.pos)) + 0.4; if (h < m) q.pos = W.at(act, W.dir(act, q.pos), m); q.f = frame(F, up); const c = this.cam; c.pos = [...q.pos]; c.fov = q.fov; c.f = q.tilt ? { f: q.f.f, r: rotAxis(q.f.r, q.f.f, q.tilt), u: rotAxis(q.f.u, q.f.f, q.tilt) } : q.f; if (I.pressed('Escape', 'KeyP')) this.resume(); }
  // The ring of the dark star. Empty ones are only stone; whoever walks up sees them by the light on their own back.
  seven(b) { const { R, cam } = this, M = (this.lamps7 ||= {}), H = b.heart, far = dist(H.p, cam.pos), w0 = Math.max(1, far * 0.0016);
    if (far < 3e5 && far > 400 && !this.end) R.beams.push({ a: mad(H.p, H.d, 2), b: mad(H.p, H.d, 7000), w: [w0, w0 * 2.6], c: [...(this.s.ended ? [1, 0.8, 0.5] : [0.62, 0.72, 1]), ss(400, 1500, far) * (this.s.ended ? 1.6 : 0.9)], m: 0 }); /* seen from far off: nothing else shows the way */
    for (const L of b.seven) { const d = dist(L.p, cam.pos); if (d > 20000) continue; const m = (M[L.kind] ||= R.g.model(Props.ringLampMesh(L.kind))), k = L.glow || 0; R.bodies.push({ m, f: L.f, p: L.p, glow: k, noShadow: d > 300 }); if (d > 30) { const w = Math.max(0.35, d * 0.0013), a = mad(L.p, L.d, 4.6); R.beams.push({ a, b: mad(a, L.d, 900), w: [w, w * 2], c: k > 0.05 ? [...L.col.map(v => Math.min(v, 1)), 1.6 * k * ss(260, 700, d)] : [0.5, 0.58, 0.72, 0.22 * ss(160, 500, d)], m: 0 }); } } }
  lanterns(dt, b, night) {
    if (b.seven) this.seven(b);
    const q = this.later; if (q && (q.t -= dt) <= 0) { this.later = null; q.fn(); } this.ribbons(dt, b, night); const { R, cam, M } = this, C = Props.LANTERN; if (b.gas) return; for (const L of b.lanterns) {
      const d = dist(L.p, cam.pos); if (d > 90000) continue; const k = (this.lift[L.id] = mix(this.lift[L.id] ?? (L.lit ? 1 : 0), L.lit ? 1 : 0, damp(0.9, dt))), core = mad(L.p, L.d, C.core[1]), br = 0.85 + 0.15 * Math.sin(this.clock * 1.3 + L.h);
      Props.drawLantern(R, M, L, k, this.clock, cam.pos, { glow: br, body: b });
      if (d > 30) { const w = Math.max(0.7, d * 0.0016); R.beams.push({ a: core, b: mad(core, L.d, 2600), w: [w, w * 2.6], c: k > 0.05 ? [...(L.col || C.light), (1.2 + 2 * night) * k] : [0.55, 0.62, 0.7, 0.12 + 0.2 * night], m: 0 }); }
    }
  }
  // Lit lanterns of a world are joined by ribbons of light across the sky. A new one grows from the lantern just lit; five close the pattern, and a veil hangs from it.
  ribbons(dt, here, night) {
    const { R, W } = this, high = ss(3e4, 2e5, dist(this.cam.pos, here.pos) - here.R), F = this.flash; if (F && (F.t += dt) > 9) this.flash = null;
    for (const b of W.sys.bodies) { const L = (b.lanterns || []).filter(l => l.lit); if (L.length < 2) continue; const all = this.awake(b), fl = F && F.b === b && F.t > 0 ? Math.exp(-F.t * 0.7) * ss(0, 0.5, F.t) : 0, full = F && F.b === b ? ss(0, 4, F.t) : 1;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const key = pairKey(L[i], L[j]), q = this.knit[key], [x, y] = q && q.from === L[j] ? [L[j], L[i]] : [L[i], L[j]]; let k = 1; if (q) { q.t += dt; k = ss(0, 5.5, q.t); if (q.t > 5.5) delete this.knit[key]; } if (k <= 0) continue;
        const th = Math.acos(clamp(dot(x.d, y.d), -1, 1)); if (th < 0.004 || th > 3.12) continue; const D = b === here ? mix(mix(1.9, 1.3, night), 1.9, high) : 1.6;
        R.ribbons.push({ c: b.pos, R: b.R, a: x.d, b: y.d, H: Math.min(th * 0.17, 0.2) * b.R, k, c0: x.col, c1: y.col, s: D * (all ? 1.25 : 1), veil: all ? 0.9 * full : 0, flash: fl, seed: (i * 7 + j) * 1.3, here: b === here }); } }
  }
  hear(dt, mode, b, alt, night) {
    const { sound: S, player: P, ship: H, fauna: F, cam } = this; for (const [o, map] of [[P, { step: 'step', land: 'land', jump: 'jump', hop: 'jump', splash: 'splash', scorch: 'scorch' }], [H, { takeoff: 'takeoff', land: 'touchdown', 'pulse-on': 'pulseOn', 'pulse-off': 'pulseOff', scrape: 'scrape' }]]) { for (const e of o.events || []) { const n = e.name || e.type || e; if (map[n]) S.play(map[n], { surface: this.under(b), run: P.speed > 6, ...(o === P && (n === 'land' || n === 'splash') ? { speed: sat(P.impact / 12) } : {}), ...(typeof e === 'object' ? e : {}) }); } if (o.events) o.events.length = 0; }
    for (const q of F.song || []) { const v = sub(q.pos, cam.pos), d = len(v); if (d < 260) S.voice(q.voice, q.seed ?? q.a?.seed ?? 0, (q.gain ?? 1) / (1 + d * d / 900), clamp(dot(v, cam.f.r) / Math.max(d, 1), -1, 1)); } if (F.song) F.song.length = 0;
    for (const q of F.events) { const v = sub(q.pos, cam.pos), d = len(v), k = Math.min(1.4, (q.size || 1) * 0.22); S.play('splash', { gain: k / (1 + d * d / 6400), speed: 1, pan: clamp(dot(v, cam.f.r) / Math.max(d, 1), -1, 1) }); this.sprays.push({ p: q.pos, u: this.W.dir(b, q.pos), t: 0, k }); }
    const sea = b.sea && !b.gas ? sat(1 - (this.W.height(b, this.W.dir(b, cam.pos)) - 1) / 14) * sat(1 - alt / 200) : 0; S.set({ mode, speed: mode === 'ship' ? H.speed : P.speed, throttle: H.throttle, boost: H.boost ? 1 : 0, pulse: H.pulse, alt, night, wind: b.atm ? b.wind : 0, biome: this.end && !this.end.again && this.end.t > 9 ? 'dawn' : b.kind, water: sea, space: b.atm ? ss(0.35, 1, alt / b.atm.H) : ss(200, 4000, alt), danger: this.action.danger, warden: this.action.fight?.kind === 'warden' ? this.action.fight.step : 0, awake: this.awake(b) ? 1 : 0, third: mode === 'ship' ? !(H.cockpit && !H.landed) : P.third, jet: P.mode === 'jet' ? 1 : 0, seed: b.seed, lit: b.lanterns.filter(l => l.lit).length, menu: this.ui.open && this.mode !== 'title' ? 1 : 0, landed: H.landed ? 1 : 0, under: b.sea === 1 && len(sub(cam.pos, b.pos)) < b.R - 0.05 ? 1 : 0 });
  }
  // What is underfoot, by name, for the sound of a step.
  under(b) { const P = this.player, d = this.W.dir(b, P.pos); if (b.gas) return b.kind; const h = P.gAlt ?? 0; if (b.sea === 1 && this.W.height(b, d) < -0.03) return 'water'; if (b.sea === 3 && h < 0.05) return 'ice'; if (b.sea === 1 && h < 2.2) return 'sand'; if (P.slope > 33) return 'rock'; const T = b.T || {}; if (T.snow !== undefined && h > T.snow) return 'snow'; return b.kind; }
  // Water thrown up where a sea animal breaks the surface: thin sheets that rise, lean out and fall back.
  spray(dt) { const R = this.R, S = this.sprays; for (let i = S.length - 1; i >= 0; i--) { const q = S[i]; q.t += dt; if (q.t > 1.9) { S.splice(i, 1); continue; } const e = anyPerp(q.u), a = Math.max(0, 1 - q.t / 1.9), day = 0.12 + 0.88 * ss(-0.1, 0.25, dot(q.u, this.W.sun())); for (let j = 0; j < 34; j++) { const h = j * 2.399, g = rotAxis(e, q.u, h), m = (j * 0.618) % 1, mist = j > 27, v = q.k * (mist ? 2 : 3 + 8 * m), o = q.k * (mist ? 3.5 : 0.8 + 3.4 * ((j * 0.382) % 1)), at = t => mad(mad(q.p, g, q.k * 1.2 + o * t), q.u, Math.max(-0.4, v * t - 4.9 * t * t)); R.beams.push(mist ? { a: at(q.t), b: mad(at(q.t), q.u, 0.8 * q.k), w: [q.k * (1 + 1.6 * q.t), q.k * (0.7 + 1.4 * q.t)], c: [0.8, 0.92, 1, 0.5 * a * a * day], m: 0 } : { a: at(Math.max(0, q.t - 0.07 - 0.06 * m)), b: at(q.t), w: [0.16 + q.t * 0.5, 0.26 + q.t * 0.7], c: [0.8, 0.92, 1, 1.9 * a * a * day], m: 0 }); } } }
  shown(dt, mode, b, alt, night) {
    const A7 = this.action.course, { ui, cam, s, W, player: P, ship: S, fauna: F } = this; if (this.mode === 'title' || (ui.open && !this.photo)) return; if (this.photo || this.hideHud || this.warping || this.end) { ui.hud(null); return; }
    const tan = Math.tan(cam.fov / 2), asp = this.canvas.clientWidth / this.canvas.clientHeight, M = [], mk = (id, p, kind, name, o = {}) => { const v = sub(p, cam.pos), z = dot(v, cam.f.f), x = dot(v, cam.f.r) / (Math.abs(z) * tan * asp + 1e-6), y = dot(v, cam.f.u) / (Math.abs(z) * tan + 1e-6), on = z > 0 && Math.abs(x) < 0.97 && Math.abs(y) < 0.94; M.push({ id, x: z > 0 ? x * 0.5 + 0.5 : x < 0 ? 0 : 1, y: 0.5 - y * 0.5, on, dist: len(v), kind, name, ...o }); }, Z = this.aim, via = this.via && this.via.id === 'ship' && (!Z || Z.id !== 'ship');
    if (Z && Z.L) { const q = sight(Z.b, cam.pos, mad(Z.p, Z.d, 12)); mk(Z.id, q.p, 'lantern', Z.name, { lit: Z.L.lit, goal: !via, col: Z.col, dist: q.dist }); }
    if (b.heart && !(A7 && A7.mode !== 'wait' && A7.mode !== 'quiet') && dist(b.heart.p, cam.pos) > 70) { const q = sight(b, cam.pos, mad(b.heart.p, b.heart.d, 14)); mk('ring', q.p, 'lantern', 'Seven lanterns', { lit: !!s.ended, dist: q.dist }); } // the only place on this world
    if (!b.gas && alt < 90000) { const L = b.lanterns.filter(l => !l.lit && l.id !== this.s.goal).sort((x, y) => dist(x.p, cam.pos) - dist(y.p, cam.pos)); L.filter((l, i) => !i || dist(l.p, cam.pos) < (mode !== 'ship' ? 2e4 : alt < 4000 ? 9e4 : 1e12)).slice(0, mode === 'ship' ? 5 : 2).forEach((l, i) => mk(l.id, mad(l.p, l.d, 12), 'lantern', l.name || 'Lantern', { lit: false, dim: i > 0 })); const Y = mode !== 'ship' && b.lanterns.filter(l => l.lit && l.id !== this.s.goal && dist(l.p, cam.pos) < 2500 && dist(l.p, cam.pos) > 60)[0]; if (Y) mk(Y.id, mad(Y.p, Y.d, 12), 'lantern', Y.name || 'Lantern', { lit: true, dim: true }); } if (mode !== 'ship') mk('ship', mad(S.pos, W.dir(b, S.pos), 3), 'ship', 'Ship', via || Z && Z.id === 'ship' ? { goal: true, col: Z.col } : { dim: dist(S.pos, P.pos) < 25 }); if (mode === 'ship' && alt > 25000) for (const q of W.sys.bodies) if (q !== b || alt > q.R * 0.5) mk(q.key, q.pos, 'body', q.name, { label: q.label, dim: q.gas });
    if (this.marks > 0) { const p = mode === 'ship' ? S.pos : P.pos; for (const c of this.crys) mk('c' + c.t.key + c.id, c.p, 'crystal', 'Crystal'); (F.nearby(p, this.reach || 95) || []).slice(0, 10).forEach((a, i) => mk('a' + (a.key ?? i), mad(a.pos, a.up, (a.sp.def.height || 1.5) * a.scale + 0.3), 'creature', a.sp.def.name, { friend: a.friend })); }
    const A = this.action; for (const q of A.marks()) mk(q.id, q.p, q.kind, q.name, { k: q.k, lit: false });
    // one short lesson at a time, when it is needed: see tips.js
    let tip = null; if (this.set.hints && !A.down && !this.arrive && !A.hint && !(A.course && A.course.mode !== 'wait' && !A.fight)) { const q = A.me; tip = this.tips.step(dt, (A.course ? [] : flameTips(A, s.taught)).concat(A.fight ? fightTips(A, s.taught) : roamTips({ mode, clock: this.clock, light: s.light, speed: P.speed, jet: P.mode === 'jet', alt, shipAlt: S.alt, pulse: S.pulse, awake: this.awake(b), litHere: q.lit > 0, lamp: q.lampD, dark: q.darkD, last: A.level === 5 && !!q.dark, visited: Object.keys(s.visited).length, fallen: this.fell, gas: !!b.gas, port: b.gas ? this.port(b) : '', goal: !!s.goal, near: !!Z && !!Z.L && Z.b === b && !S.landed && (S.alt ?? alt) < 2500 && arc(b, S.pos, Z.p) < 800, far: !!Z && !!Z.L && Z.b === b && mode === 'ship' && !S.landed && arc(b, S.pos, Z.p) > 30000 }, s.taught)), s.taught); }
    const e = W.dir(b, cam.pos), t = Math.atan2(dot(cross(W.axis, W.sun()), e), dot(W.sun(), e)); ui.hud({ mode, light: Math.floor(s.light), lightMax: MAX, speed: mode === 'ship' ? S.speed : P.speed, alt: b.gas ? alt : mode === 'ship' ? S.alt ?? alt : alt, throttle: S.throttle, boost: S.boost, pulse: S.pulse, canPulse: S.canPulse, fuel: P.fuel, body: { name: b.name, label: b.gas ? b.label + ', no ground' : b.label }, time: sat(0.5 - t / TAU), night, lanterns: b.lanterns.map(l => ({ lit: l.lit })), prompt: this.prompt, markers: M, reticle: mode !== 'ship' ? 'dot' : 'ship', hint: A.hint || tip, fight: A.fight, gather: A.gather, danger: A.danger > 0.3 ? A.danger : 0 });
  }
}
const tick = () => new Promise(r => setTimeout(r, 0));
