// The living world: which species belong here, where their herds live, and what every animal is up to.
//
// How it works. Each species has its own grid of cells laid over the world. A cell always rolls the same herd from
// the world's seed, so animals are found again where they were left. A herd has a mode (graze, travel, drink, rest,
// watch, shadow, soar, school ...); each member thinks a few times a second about where it wants to go, and is moved
// every frame by steering limits, so nothing ever slides sideways. Skeletons are posed as often as the eye can tell.
import * as Q from './quirks.js';
import { SPECIES } from './creatures/species/index.js';
import { Animal } from './creatures/animal.js';
import { buildSpecies } from './creatures/kit.js';
import { speciesName } from './universe.js';
import { faceDir, dirFace } from './terrain.js';
import { TAU, rng, hash, clamp, sat, mix, ss, damp, add, sub, mul, mad, dot, cross, anyPerp, rotAxis } from './math.js';

export const LIMITS = { full: 60, rows: 192, ground: 64, air: 44, swarm: 64, sea: 28, ms: 1.8, hard: 1.8 };
// ground: walks on land. slope: steepest path it will take. p: chance that a cell holds a herd. see: how far away it still matters.
const KIND = {
  walker: { group: 'ground', slope: 0.62, p: 0.46, see: 1 }, crawler: { group: 'ground', slope: 1.05, p: 0.42, see: 1.1 }, hopper: { group: 'ground', slope: 0.7, p: 0.46, see: 1.15 },
  flyer: { group: 'air', p: 0.5, see: 1.4 }, drifter: { group: 'air', p: 0.44, see: 1 }, swimmer: { group: 'sea', p: 0.6, see: 1.1 }, swarm: { group: 'swarm', p: 0.42, see: 1 }
};
// The same as in math.js, but with a plain square root: Math.hypot takes four times as long, and these run thousands of times a frame.
const len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), dist = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }, norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, flat = (a, n) => norm(mad(a, n, -dot(a, n)));
const clock = () => (typeof performance !== 'undefined' ? performance.now() : 0), fin = v => !!v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
// Part of v along the ground at up.
const tang = (v, up) => mad(v, up, -dot(v, up));
const angle = (a, b, up) => { const c = cross(a, b); return Math.atan2(dot(c, up), dot(a, b)); }; // positive: b lies to the left of a

// ---- Ground heights near one place, read from a 1 m grid that is filled in as it is needed.
class Ground {
  constructor(b) { this.b = b; this.n = 1 << 16; this.ki = new Int32Array(this.n); this.kj = new Int32Array(this.n); this.v = new Float32Array(this.n); this.ice = b.sea === 3; this.calls = 0; this.gx = this.gy = 0; this.d0 = null; }
  anchor(d) { if (this.d0 && dot(this.d0, d) > 1 - 0.5 * (2500 / this.b.R) ** 2) return; this.d0 = d; this.e1 = anyPerp(d); this.e2 = cross(d, this.e1); this.ki.fill(0x7fffffff); }
  raw(d) { this.calls++; const h = this.b.terrain.height(d); return this.ice && h < 0 ? 0 : h; }
  corner(i, j) {
    const k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 16; if (this.ki[k] === i && this.kj[k] === j) return this.v[k];
    const a = i / this.b.R, c = j / this.b.R, z = Math.sqrt(Math.max(0, 1 - a * a - c * c)), p = this.e1, q = this.e2, o = this.d0; this.ki[k] = i; this.kj[k] = j;
    return (this.v[k] = this.raw([p[0] * a + q[0] * c + o[0] * z, p[1] * a + q[1] * c + o[1] * z, p[2] * a + q[2] * c + o[2] * z]));
  }
  h(d) {
    if (!this.d0) this.anchor(d); const R = this.b.R, x = dot(d, this.e1) * R, y = dot(d, this.e2) * R; if (x > 2e4 || x < -2e4 || y > 2e4 || y < -2e4 || dot(d, this.d0) < 0.5) return this.raw(d);
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = this.corner(i, j), b = this.corner(i + 1, j), c = this.corner(i, j + 1), e = this.corner(i + 1, j + 1); return (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + e * u) * w;
  }
}

export class Fauna {
  constructor(world, R) {
    this.W = world; this.R = R || {}; this.body = null; this.list = []; this.herds = []; this.cells = new Map(); this.kinds = []; this.species = []; this.song = []; this.events = []; this.seen = new Set(); this.friends = new Map(); this.time = 0; this.echo = []; this.todo = []; this.nest = []; this.alarms = []; this.turnK = 0; this.lod = 1; this.ms = 0; this.cap = 1; this.wait = 1.2; this.stats = { ms: 0, posed: 0, full: 0, drawn: 0, thinks: 0 }; this.cam = null; this.vis = []; this.late = []; this.sites = []; this.rot = 0; this.beat = 0; this.odds = Q.begin(); this.trunks = new WeakMap(); this.lamps = []; this.count = { ground: 0, air: 0, swarm: 0, sea: 0 };
    this.c = { pos: [0, 0, 0], vel: [0, 0, 0], up: [0, 1, 0], eye: [0, 0, 0], speed: 0, alt: 0, still: 0, foot: true, night: 0, awake: false, focus: null, pulse: null, mode: 'foot', threats: [], lights: [], solid: [] }; this.wasAwake = undefined;
    this.env = { ground: p => { const b = this.body, d = norm(sub(p, b.pos)), A = this.who; let h = this.fine ? this.G.raw(d) : this.G.h(d); if (A && A.ai.T.group === 'ground') { const m = 0.1 + A.ai.T.h * A.scale * 0.17; h = clamp(h, A.y - m, A.y + m); } return mad(b.pos, d, b.R + h); } /* feet do not reach down over an edge */, wind: [0, 0, 0] }; this.fine = false;
    this.startWorker();
  }
  startWorker() {
    const Z = this.R.zoo; if (!Z || !Z.useWorker || Z.worker || Z.faunaWorker || typeof Worker === 'undefined') return; Z.faunaWorker = true;
    try { Z.useWorker(new URL('./creatures/builder.js', import.meta.url)); if (Z.worker) Z.worker.onerror = () => { // no worker allowed here: build on the main thread instead
      Z.worker = null; for (const { sp, lod } of Z.jobs.values()) sp.asked[lod] = false; Z.jobs.clear(); }; } catch { Z.worker = null; }
  }

  // ------------------------------------------------------------------ species of this world
  setBody(b) {
    if (b === this.body) return; for (const a of this.list) a.ai.dead = true; for (const q of this.friends.values()) if (q.a) { Q.pocket(q, q.a); q.pos = q.a.pos; q.a = null; } for (const h of this.herds) h.members.length = 0; this.herds.length = 0; this.list.length = 0; this.cells.clear(); this.echo.length = 0; this.todo.length = 0; this.nest.length = 0; this.alarms.length = 0; this.kinds = []; this.guests = []; this.species = []; this.song.length = 0; this.count = { ground: 0, air: 0, swarm: 0, sea: 0 }; this.spot = null; this.sites = []; this.wasAwake = undefined; this.warm = false; this.odds = Q.begin();
    this.body = b || null; if (!b || b.gas || !b.terrain) return; this.G = new Ground(b);
    const r = rng(hash(b.seed, 611)), fit = SPECIES.filter(d => d && d.build && (d.biomes || []).includes(b.kind) && ((KIND[d.kind] || KIND.walker).group !== 'sea' || b.sea === 1)); for (let i = fit.length - 1; i > 0; i--) { const j = r.int(0, i), t = fit[i]; fit[i] = fit[j]; fit[j] = t; }
    if (this.W.sys?.seed === 1 && b.id === 1) { const i = fit.findIndex(d => d.id === 'hollowcrest'); if (i > 0) fit.unshift(...fit.splice(i, 1)); } // the first world is always home to the Pæonixum
    // One from each way of life first, then whatever else fits.
    const pick = []; for (const g of ['ground', 'air', 'sea', 'swarm']) { const d = fit.find(q => (KIND[q.kind] || KIND.walker).group === g); if (d) pick.push(d); } const mount = q => q.ride && (KIND[q.kind] || KIND.walker).group !== 'sea'; let n = 4 + r.int(0, 2); if (!pick.some(mount)) { const d = fit.find(mount); if (d) { pick.push(d); n++; } } /* always somebody to ride, where the biome has one */ const pal = fit.find(q => q.companion); let most = 6; if (pal && !pick.includes(pal)) { pick.push(pal); n++; most++; } /* and the companion, wherever it can live */ for (const d of fit) if (pick.length < n && !pick.includes(d)) pick.push(d); pick.length = Math.min(pick.length, most);
    const names = rng(hash(b.seed, 612)); let id = 0; for (const def of pick) {
      const latin = speciesName(names), seed = hash(b.seed, ...[...def.id].map(c => c.charCodeAt(0))) % 999983; let sp; const pal = { ...b.pal, glow: b.pal.glow || null, kind: b.kind };
      try { sp = this.R.zoo && this.R.zoo.add ? this.R.zoo.add(def, seed, pal) : { def, kit: buildSpecies(def, seed, pal, 0, true), height: def.height || 2 }; } catch (e) { console.error('species', def.id, e); continue; }
      const T = this.traits(def, sp, b, id++, rng(seed)); this.posture(T); T.key = b.key + '/' + def.id; T.name = def.name; T.latin = latin; this.kinds.push(T); this.species.push({ key: T.key, name: def.name, latin, def, nocturnal: T.nocturnal });
    }
    for (const f of this.friends.values()) if (f.from && (f.crew || f.body === b.key)) this.guest(f);
    const Z = this.R.zoo; if (Z && Z.drop) { const now = new Set([...this.kinds, ...this.guests].map(k => k.sp)), old = this.lastSp || new Set(); Z.drop(s => now.has(s) || old.has(s)); this.lastSp = now; }
  }
  // ------------------------------------------------------------------ the companion: one friend that travels in the ship
  // f.from keeps what its body grew from, so it looks the same under any sun; f.crew marks the one that comes along; f.body is 'ship' while aboard.
  guest(f) {
    const b = this.body, def = f.from && SPECIES.find(d => d.id === f.from.id); if (!def || !b || this.kinds.some(k => k.key === f.sp) || this.guests.some(k => k.key === f.sp)) return;
    try { const { seed, pal } = f.from, sp = this.R.zoo && this.R.zoo.add ? this.R.zoo.add(def, seed, pal) : { def, kit: buildSpecies(def, seed, pal, 0, true), height: def.height || 2 }, T = this.traits(def, sp, b, 90 + this.guests.length, rng(seed)); this.posture(T); T.key = f.sp; T.name = def.name; T.latin = f.from.latin; this.guests.push(T); } catch (e) { console.error('companion', f.sp, e); }
  }
  friendOf(a) { return a && a.friend && a.ai ? this.friends.get(a.ai.T.key + '#' + a.key) || null : null; }
  get crew() { for (const f of this.friends.values()) if (f.crew) return f; return null; }
  crewName() { const f = this.crew, d = f && f.from && SPECIES.find(q => q.id === f.from.id); return d ? d.name : ''; }
  canBoard(a) { const T = a && a.ai && a.ai.T; return !!(T && a.friend && !a.ai.dead && T.group === 'ground' && (a.sp.def.height || 9) <= 3.6 && this.friendOf(a)); } // what fits through the hatch
  invite(a) { if (!this.canBoard(a)) return false; const f = this.friendOf(a), T = a.ai.T; for (const o of this.friends.values()) o.crew = false; f.crew = true; f.from = f.from || { id: T.def.id, seed: T.sp.seed, pal: T.sp.pal, latin: T.latin }; a.ai.showAt = this.time; a.ai.gaze = 'you'; a.ai.look = 4; this.sing(a, 0); return true; }
  settleHere(a) { const f = this.friendOf(a); if (!f || !f.crew) return false; f.crew = false; f.pos = a.pos; this.sing(a, 0); return true; }
  // Into the ship, from wherever it is on this world: a companion is never left behind. True if there was one.
  aboard() { const f = this.crew; if (!f || f.body === 'ship') return false; if (f.a && !f.a.ai.dead) { Q.pocket(f, f.a); this.remove(f.a); } f.a = null; f.body = 'ship'; return true; }
  // Out again beside p. Where it could not stand it stays inside.
  ashore(p, f) { const q = this.crew, b = this.body; if (!q || q.body !== 'ship' || !b || !b.terrain || !fin(p)) return false; this.guest(q); const s = this.foothold(q, p, f, 3.4); if (!s) return false; q.body = b.key; q.pos = s; q.a = null; return true; }
  kindOf(f) { return this.kinds.find(k => k.key === f.sp) || this.guests.find(k => k.key === f.sp); }
  // Firm, level ground at distance r from p, first behind the way f and then all round.
  foothold(q, p, f, r) { const T = this.kindOf(q); if (!T) return null; const d = this.dir(p), w = flat(fin(f) ? mul(f, -1) : anyPerp(d), d), here = Math.max(0, this.G.h(d)); for (const k of [1, 1.6, 2.4]) for (const a of [0.5, -0.5, 1.2, -1.2, 2, -2, Math.PI]) { const R = (r + T.r) * k, e = norm(mad(d, rotAxis(w, d, a), R / this.body.R)), h = this.G.h(e); if (h > T.minH + 0.1 && Math.abs(h - here) < R * 0.6) return this.at(e, h); } return null; }
  // Everything the behaviour needs to know about a species, once.
  traits(def, sp, b, id, r) {
    const K = KIND[def.kind] || KIND.walker, S = def.size || [0.9, 1.1], k = (S[0] + S[1]) / 2, h = Math.max(0.05, (def.height || 2) * k), walk = Math.max(0.05, def.walk || h * 0.5), run = Math.max(walk * 1.2, def.run || walk * 4); let w = 0.1, l = 0.1; for (const q of sp.kit.bones) { w = Math.max(w, Math.abs(q.at[0])); l = Math.max(l, Math.abs(q.at[2])); } if (sp.kit.legs.length) { w = Math.max(...sp.kit.legs.map(q => Math.abs(q.tip[0]))); }
    const id2 = def.id || '', G = def.gait, arm = Math.max(0, ...sp.kit.legs.map(q => Math.hypot(q.tip[0], q.tip[2]))), nimble = arm && G ? 0.68 * (G.stride || 1.5) / arm : 9; // turning no faster than the farthest foot can step after it
    let see = clamp(190 * Math.pow(h, 0.8) * K.see, 120, 1500); const alt = def.alt || (def.kind === 'flyer' ? [18, 60] : def.kind === 'swarm' ? [0.6, 2.4] : [2.5, 8]); if (K.group === 'air') see = Math.max(see, alt[1] * 2.4 + 160); if (K.group === 'ground' && h < 7) see = Math.min(see, 620); const cell = K.group === 'ground' ? clamp(see * 0.42, 75, h < 7 ? 230 : 460) : see * (K.group === 'air' ? 0.5 : 0.62);
    const hunter = def.hunter ?? def.predator ?? /stalk|hunt|prowl/.test(id2), giant = def.giant ?? (h >= 7.5 && K.group !== 'air'), nocturnal = def.nocturnal ?? (def.kind === 'swarm' || def.kind === 'drifter' || hunter || r() < 0.22), sp0 = r();
    return {
      def, sp, id, K, kind: KIND[def.kind] ? def.kind : 'walker', group: K.group, h, w, l, r: clamp(w * 0.6 + l * (K.group === 'ground' ? 0.42 : 0.32), h * 0.12, h * 0.9), walk, run, alt, see, cell, depth: def.depth || [h * 0.8 + 1, h * 3 + 8], hunter, giant, nocturnal, herd: def.herd || [2, 5], companion: !!def.companion, voice: def.voice || 'chirp',
      slope: def.slope ?? K.slope, p: K.p * (hunter ? 0.55 : 1) * (giant ? 0.7 : 1), minH: b.sea === 1 ? (K.group === 'ground' ? -(def.wade ?? h * (def.shore ?? /wade|shore/.test(id2) ? 0.18 : 0.09)) : 0.4) : b.sea === 2 ? 2.4 : -1e9, treeline: Math.max(300, b.T.treeLine || 1500) * 1.05,
      arm, spin: Math.min((def.spin ?? 2.3) / (1 + 0.2 * h), nimble), shy: def.shy ?? (hunter ? 0.35 : 0.3 + 0.5 * sp0), curious: def.curious ?? (0.45 + 0.5 * r()), breach: def.breach ?? (h > 4 || l > 5), shore: def.shore ?? /wade|shore/.test(id2)
    };
  }

  // Some species pitch and roll their own bodies when they climb and bank, some leave it to us. Try it once and see.
  posture(T) {
    T.pitch = T.roll = 0; if (T.group === 'ground') return; const P = T.sp.kit.bones; let z0 = 0, z1 = 0; P.forEach((q, i) => { if (q.at[2] < P[z0].at[2]) z0 = i; if (q.at[2] > P[z1].at[2]) z1 = i; }); const look = (climb, bank) => { const a = new Animal(T.sp, 5, { scale: 1 }); a.speed = (T.walk + T.run) / 2; a.climb = climb; a.bank = bank; for (let i = 0; i < 24; i++) { a.pos = mad(a.pos, a.f, a.speed / 30); a.step(1 / 30, this.env0 ||= { ground: p => [p[0], -500, p[2]], wind: [0, 0, 0] }, true); } const v = sub(a.pose.P[z0], a.pose.P[z1]), R = a.pose.R[0]; return [Math.atan2(v[1], -v[2]), Math.atan2(-R[3], R[4])]; };
    try { const o = look(0, 0), c = look(0.5, 0), b = look(0, 0.5); T.pitch = clamp((c[0] - o[0]) / 0.5, 0, 1.3) || 0; T.roll = clamp((b[1] - o[1]) / 0.5, 0, 1.3) || 0; } catch { T.pitch = T.roll = 0.5; }
  }

  // ------------------------------------------------------------------ finding homes for herds
  // Lists the cells around the player, one species per call, and queues the ones not looked at yet.
  scout() {
    const { body: b, c } = this; if (!this.kinds.length) return; const T = this.kinds[this.turnK++ % this.kinds.length], S = T.see; if (c.alt > S * 1.2 || c.fast > 420) return;
    if (T.at && dist(T.at, c.pos) < T.cell * 0.18) return; T.at = c.pos.slice(); const d0 = this.dir(c.pos), e1 = anyPerp(d0), e2 = cross(d0, e1), N = Math.max(1, Math.round(b.F / T.cell)), st = T.cell * 0.7, n = Math.ceil(S / st), done = new Set();
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      if (Math.hypot(i, j) * st > S + st * 0.5) continue; const q = dirFace(norm(mad(mad(d0, e1, i * st / b.R), e2, j * st / b.R))), x = clamp(Math.floor((q.u + 1) / 2 * N), 0, N - 1), y = clamp(Math.floor((q.v + 1) / 2 * N), 0, N - 1), key = T.id + '/' + q.f + '/' + x + '/' + y; if (done.has(key)) continue; done.add(key);
      if (!this.cells.has(key)) { const d = faceDir(q.f, -1 + 2 * (x + 0.5) / N, -1 + 2 * (y + 0.5) / N, [0, 0, 0]), C = { key, T, d, seed: hash(b.seed, T.id, q.f, x, y), herd: null, p: this.at(d, 0), far: 0 }; this.cells.set(key, C); this.todo.push(C); }
    }
    for (const s of this.sites) if (s.T === T && !this.cells.has(s.key) && dist(s.p, c.pos) < S) { const C = { ...s, herd: null, far: 0 }; this.cells.set(s.key, C); this.todo.push(C); }
    for (const [k, C] of this.cells) if (C.T === T && !C.herd && dist(C.p, c.pos) > S * 1.6 + T.cell) this.cells.delete(k);
  }
  settle() {
    const { c, todo } = this; if (this.nest.length) { const t0 = clock(); while (this.nest.length && clock() - t0 < 0.5) { const h = this.nest[0]; if (h.gone || h.T.broken || !h.unborn) this.nest.shift(); else this.hatch(h); } return; }
    if (!todo.length || this.herds.length > 10 && ++this.beat % 5) return; let best = -1, bd = 1e9, swap = null; for (let i = todo.length - 1; i >= 0; i--) { const C = todo[i]; if (this.cells.get(C.key) !== C || dist(C.p, c.pos) > C.T.see * 1.7 + C.T.cell) { if (this.cells.get(C.key) === C) this.cells.delete(C.key); todo[i] = todo[todo.length - 1]; todo.pop(); } }
    for (let i = 0; i < todo.length; i++) { const C = todo[i], d = dist(C.p, c.pos) / C.T.see; if (d < bd) { if (this.count[C.T.group] + (C.T.kind === 'swarm' ? 18 : 1) <= LIMITS[C.T.group] * this.cap) { bd = d; best = i; } else if (!swap || d < swap.d) swap = { d, m: d * C.T.see, g: C.T.group }; } }
    if (swap && swap.d < bd) { let far = null; for (const h of this.herds) if (h.T.group === swap.g && !h.friend && (!far || h.d > far.d)) far = h; if (far && !far.dying && far.d > swap.m * 1.5 + 90) far.dying = far.cull = true; } if (best < 0) return; const C = todo[best]; todo[best] = todo[todo.length - 1]; todo.pop();
    const r = rng(C.seed), T = C.T; if (r() > T.p && !C.sure) return; const d = this.home(T, C.d, r, C.sure ? 7 : 0); if (d) this.makeHerd(C, d, r);
  }
  // Promises a peaceful herd a short walk from direction d, towards f: for the first steps on a world. The same one is found there every time.
  welcome(d, f, far = 24) {
    const b = this.body; if (!b || !this.G || !fin(d) || len(d) < 1e-6) return false; const up = norm(d), can = this.kinds.filter(k => k.group === 'ground' && !k.hunter && !k.broken), T = can.find(k => !k.giant && k.h > 1.2) || can.find(k => !k.giant) || can[0]; if (!T || this.sites.some(s => s.T === T)) return false;
    const g = fin(f) ? tang(f, up) : [0, 0, 0], w = len(g) > 1e-3 ? norm(g) : anyPerp(up), L = far + T.r * 4, seed = hash(b.seed, T.id, 4242), can2 = []; for (const o of [0.35, -0.35, 0.7, -0.7, 0, 1.1, -1.1]) for (const k of [1, 1.5, 2.2]) { const q = norm(mad(up, rotAxis(w, up, o), L * k / b.R)), h = this.G.raw(q); if (h < T.minH + 1 || h > T.treeline) continue; const e = 9, s = Math.max(Math.abs(this.G.raw(this.off(q, e, 0)) - h), Math.abs(this.G.raw(this.off(q, 0, e)) - h)) / e * 3 + Math.abs(h - this.G.raw(up)) / L + (k - 1) * 0.8 + Math.abs(o) * 0.2; can2.push([s, q]); }
    can2.sort((x, y) => x[0] - y[0]); let best = null; for (const [, q] of can2) { const r = rng(seed); r(); if (this.home(T, q, r, 7)) { best = q; break; } } // only where they will really settle
    if (!best) return false; this.sites.push({ T, d: best, key: T.id + '/welcome', seed, p: this.at(best, 0), sure: true }); T.at = null; return true;
  }
  // A spot in the cell where this species would choose to live, or null.
  home(T, d0, r, within = 0) {
    const { body: b, G } = this, e1 = anyPerp(d0), e2 = cross(d0, e1), w = (within || T.cell * 0.44) / b.R; let best = null, bs = -1e9;
    for (let k = 0; k < (T.group === 'air' ? 3 : 7); k++) {
      const d = norm(mad(mad(d0, e1, r.range(-w, w)), e2, r.range(-w, w))), h = G.raw(d); let s = 0;
      if (T.group === 'sea') { const need = T.depth[0] + T.h * 0.6; if (h > -need * 1.3) continue; let ok = 0; for (let i = 0; i < 5; i++) if (G.raw(this.off(d, Math.cos(i * 1.2566), Math.sin(i * 1.2566), 55 + T.l * 3)) < -need) ok++; if (ok < 4) continue; return d; }
      if (h > T.treeline) continue; if (T.group === 'air') { if (b.sea !== 2 || h > -5) return d; continue; }
      if (h < T.minH + 0.8) continue; const S = 4 + T.r, x1 = G.raw(this.off(d, 1, 0, S)), x2 = G.raw(this.off(d, -1, 0, S)), y1 = G.raw(this.off(d, 0, 1, S)), y2 = G.raw(this.off(d, 0, -1, S)), g = Math.max(Math.abs(x1 - h), Math.abs(x2 - h), Math.abs(y1 - h), Math.abs(y2 - h)) / S; if (g > T.slope * 0.6 || Math.min(x1, x2, y1, y2) < T.minH) continue;
      s = -g * 3 + r() * 0.6; if (T.shore) s -= Math.abs(h) * 0.12; if (T.kind === 'swarm') { const q = b.terrain.info(d); s += q.forest * 2 + q.moist; } if (s > bs) { bs = s; best = d; }
    } return best;
  }
  makeHerd(C, d, r) {
    const T = C.T, n = T.kind === 'swarm' ? Math.max(18, Math.min(34, r.int(Math.max(18, T.herd[0]), Math.max(24, T.herd[1])))) : r.int(T.herd[0], T.herd[1]); // always the whole herd, even if that goes a little over the limit: it must be the same one next time
    const p = this.at(d, this.floor(T, d)), h = { T, C, key: C.key, cull: false, gone: false, home: p, centre: p, up: d, members: [], r, mode: 'graze', t: r.range(8, 40), next: r() * 0.2, goal: null, water: undefined, look: 0, watch: null, songT: r.range(4, 30), showT: r.range(5, 30), near: [], hunted: null, d: dist(p, this.c.pos), spin: r.sign(), dying: false, size: 0, wander: r.range(0, TAU), altK: r(), night: r.range(0.42, 0.62), friend: false, born: this.time };
    const young = T.kind === 'swarm' || T.hunter ? 0 : n >= 5 ? r.int(1, 2) : n >= 3 && r() < 0.6 ? 1 : 0, gap = T.r * 2.3 + 0.8; C.herd = h;
    h.unborn = n; h.n = n; h.n0 = n; h.kids = young; h.gap = gap; h.d0 = d; h.mode = T.group === 'ground' ? (this.asleep(h) ? 'rest' : r() < 0.7 ? 'graze' : 'nap') : T.kind === 'flyer' ? (r() < 0.6 ? 'soar' : 'cruise') : 'roam';
    while (h.unborn && h.members.length < 2) this.hatch(h); if (!h.members.length) { C.herd = null; return null; } this.herds.push(h); if (h.unborn) this.nest.push(h); this.mean(h); return h;
  }
  // Brings the next member into the world, in the middle of its day rather than at the start of it.
  hatch(h) {
    const { T, r, C, d0: d, n } = h, i = n - h.unborn--, seed = hash(C.seed, i, 77), a = i * 2.4 + r() * 0.8, isY = i >= n - h.kids && i > 0, rad = i ? h.gap * Math.sqrt(i) * (T.group === 'air' ? 1.8 : 1) : 0, head = r() * TAU, w = r.range(2, 9); if (h.gone || this.friends.has(T.key + '#' + seed)) return;
    const mum = isY ? h.members[Math.min(i - (n - h.kids), Math.max(0, n - h.kids - 1))] || h.members[0] || null : null, near = T.group === 'ground' ? T.r * 2.2 + 0.5 : T.r * 2 + T.w + 1; let q = mum ? this.off(this.dir(mum.pos), Math.cos(a) * near, Math.sin(a) * near) : this.off(d, Math.cos(a) * rad, Math.sin(a) * rad); if (T.group === 'ground') { const g = this.G.h(q); if (g < T.minH || Math.abs(g - this.G.h(d)) > (rad + 1) * T.slope) q = d; } const A = this.birth(T, seed, isY, q, head, h, i); A.ai.mum = mum; if (mum && T.group !== 'ground') { A.y = A.ai.wantH = mum.y; A.pos = A.ai.p0 = this.at(q, A.y); }
    if (T.group === 'ground') { if (h.mode === 'rest' || (h.mode === 'nap' && A.ai.k < 0.5)) A.want.rest = A.m.rest = 1; else if (A.ai.k < 0.6 && !T.hunter) { A.want.feed = A.m.feed = 1; A.ai.actT = w; A.ai.act = 'feed'; } }
  }
  birth(T, seed, young, d, head, h, i) {
    this.making = T; const up = d, a = new Animal(T.sp, seed, { young }), f = rotAxis(anyPerp(up), up, head), r = a.r, floor = this.floor(T, d); let y = floor;
    const ai = a.ai = { h, T, i, up, hd: f, dir: f, pace: 0, face: null, next: r() * 0.3, fear: 0, flee: 0, from: null, k: r(), bold: sat(1 - T.shy + r.range(-0.2, 0.2)), spot: null, act: 'idle', actT: r.range(0, 5), slot: [0, 0], look: 0, gaze: null, showAt: -9, callAt: -9, visit: 0, bored: r.range(5, 25), mum: null, romp: 0, side: r.sign(), acc: r() * 0.05, tick: i % 5, stale: true, cheap: false, vv: 0, wantH: 0, w1: r.range(0.5, 1.2), ph: r() * TAU, v: [0, 0, 0], air: 0, breach: 0, stuck: 0, rode: 0, seat: 0, r: T.r * a.scale / ((T.def.size ? (T.def.size[0] + T.def.size[1]) / 2 : 1)), off: 0, dead: false, d: 1e9 };
    if (T.group === 'air' || T.kind === 'swarm') { y = Math.max(floor, 0) + mix(T.alt[0], T.alt[1], r()); ai.wantH = y; } else if (T.group === 'sea') { y = -clamp(mix(T.depth[0], T.depth[1], r()), 0.5, Math.max(0.6, -floor - T.h * 0.5)); ai.wantH = y; }
    a.y = y; const back = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; ai.slot = [back * (T.r * 2.2 + 1.2) + r() * T.r, i ? sd * (T.r * 1.5 + 0.8 + back * T.r * 0.9 + r() * T.r * 0.6) : 0]; if (T.kind === 'flyer') ai.slot = [back * (T.l * 1.5 + T.w * 0.5 + 2), i ? sd * back * (T.w * 1.7 + 2) : 0];
    a.fade = 0; a.friend = false; a.key2 = T.key; a.species = T; a.giant = T.giant; a.place(this.at(d, y), f, up); ai.p0 = a.pos; Q.character(a); h.members.push(a); this.list.push(a); this.count[T.group]++; return a;
  }
  remove(a) { const h = a.ai.h, i = h.members.indexOf(a), j = this.list.indexOf(a); if (i >= 0) h.members.splice(i, 1); if (j >= 0) { this.list.splice(j, 1); this.count[a.ai.T.group]--; } a.ai.dead = true; Q.letGo(this, a); for (const o of h.members) if (o.ai.mum === a) o.ai.mum = h.members.find(q => !q.young) || null; }

  // ------------------------------------------------------------------ small helpers
  dir(p) { return norm(sub(p, this.body.pos)); }
  at(d, h) { return mad(this.body.pos, d, this.body.R + h); }
  off(d, x, y, k = 1) { const e = anyPerp(d), s = cross(d, e), q = k / this.body.R; return norm(mad(mad(d, e, x * q), s, y * q)); }
  floor(T, d) { const h = this.G.h(d); return T.group === 'ground' ? h : T.group === 'sea' ? h : this.body.sea ? Math.max(h, 0) : h; }
  heightAt(p) { return this.G.h(this.dir(p)); }
  mean(h) { let x = 0, y = 0, z = 0, n = 0; for (const a of h.members) { x += a.pos[0]; y += a.pos[1]; z += a.pos[2]; n++; } if (n) { h.centre = [x / n, y / n, z / n]; h.up = this.dir(h.centre); } let s = 0; for (const a of h.members) s = Math.max(s, dist(a.pos, h.centre)); h.size = s; h.d = dist(h.centre, this.c.pos); }
  asleep(h) { const n = this.c.night; return h.T.nocturnal ? n < 0.25 && Math.sin(this.time * 0.021 + h.night * 60) > -0.1 : n > h.night && !(this.c.awake && h.altK < 0.35); }
  lead(h) { return h.members[0]; }

  // Trees and boulders near a direction, read from the tiles the renderer already holds.
  tile(d) {
    const S = this.R.surf, b = this.body; if (!S || !S.tiles || !S.tiles.get || !b.maxL) return null; const lv = b.maxL - 2, N = 1 << lv, q = dirFace(d), u = (q.u + 1) / 2 * N, v = (q.v + 1) / 2 * N, x = Math.min(N - 1, Math.floor(u)), y = Math.min(N - 1, Math.floor(v)), t = S.tiles.get(`s${b.id}/${q.f}/${lv}/${x}/${y}`); if (!t || !t.ready || !t.lists || !t.rules) return null;
    let g = this.trunks.get(t); if (!g) { if (this.trunkTurn) return null; this.trunkTurn = true; const n = Math.max(1, Math.ceil(t.arc / 9)); g = { n, m: new Map() }; t.rules.forEach((R, k) => { const L = t.lists[k]; if (!L || (R.slot > 2 && R.slot !== 6)) return; for (let i = 0; i + 5 < L.length; i += 6) { const p = [L[i] + t.c[0], L[i + 1] + t.c[1], L[i + 2] + t.c[2]], e = dirFace(p), key = Math.floor(((e.u + 1) / 2 * N - x) * n) + Math.floor(((e.v + 1) / 2 * N - y) * n) * 4096, o = g.m.get(key), it = [p[0], p[1], p[2], R.slot === 6 ? L[i + 3] * 0.55 : 0.12 + L[i + 3] * 0.045]; if (o) o.push(it); else g.m.set(key, [it]); } }); this.trunks.set(t, g); }
    this.tu = Math.floor((u - x) * g.n); this.tv = Math.floor((v - y) * g.n); return g;
  }
  blocked(d, h, r) {
    const b = this.body, k = b.R + h; for (const s of this.c.solid) if ((s[0] - d[0] * k) ** 2 + (s[1] - d[1] * k) ** 2 + (s[2] - d[2] * k) ** 2 < (s[3] + r) ** 2) return true; const g = this.tile(d); if (!g || !g.m.size) return false; const x = d[0] * k, y = d[1] * k, z = d[2] * k, u = this.tu, v = this.tv;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const L = g.m.get(u + i + (v + j) * 4096); if (L) for (const o of L) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 + (o[2] - z) ** 2 < (o[3] + r) ** 2 + 1) return true; } return false;
  }
  // How bad it would be to walk L metres along w: 0 fine, 1 and more blocked.
  risk(a, w, L) {
    const { T, r } = a.ai, up = a.ai.up, R = this.body.R; const n0 = clamp(r * 0.5, 0.5, 2) + 0.15; let h0 = this.G.h(up), bad = 0, x0 = 0; for (const s of [Math.min(0.3, n0 / L), 0.4, 0.7, 1]) { /* the first look is as short as the step itself, so that no ledge is missed */ const x = L * s, d = norm(mad(up, w, x / R)), h = this.G.h(d), g = Math.abs(h - h0) / (x - x0); if (g > T.slope) bad += 1 + (g - T.slope) * 2; if (h < T.minH) bad += 1.5 + Math.min(3, (T.minH - h) * 0.3); if (bad < 1 && this.blocked(d, h, r * 0.7)) bad += 1; if (bad) return bad * (1.6 - s); h0 = h; x0 = x; } return 0;
  }
  // The nearest heading to w that can be walked.
  heading(a, w, L) {
    const ai = a.ai, up = ai.up; if (!this.risk(a, w, L)) { ai.stuck = 0; return w; } let best = w, bs = 1e9; for (const o of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const q = rotAxis(w, up, o * ai.side), k = this.risk(a, q, L * 0.8), s = k * 4 + Math.abs(o) * 0.5 + (o < 0 ? 0.35 : 0); if (s < bs) { bs = s; best = q; if (o < 0 && !k) ai.flip = true; } if (!k && Math.abs(o) < 1.7 && o > 0) break; } if (ai.flip) { ai.flip = false; ai.side = -ai.side; } if (bs > 4) ai.stuck++; return best;
  }
  // Ask animal a to go to point q. True once it is there.
  go(a, q, pace, stop) { const ai = a.ai, v = tang(sub(q, a.pos), ai.up), d = len(v); if (d < stop) { ai.pace = 0; return true; } ai.dir = mul(v, 1 / d); ai.pace = Math.min(pace, Math.max(ai.T.walk * 0.4, (d - stop * 0.5) * 0.8)); return false; }

  // ------------------------------------------------------------------ one frame
  // ctx: {pos, vel, mode, ship, night, pulse, awake?, eye?, focus?, lead?, menace?}. lead: a place worth finding, such as the nearest
  // unlit lantern; menace: where the nearest Quell is. Species with companion: true point out the one and warn of the other.
  update(dt, ctx) {
    this.song.length = 0; this.events.length = 0; const b = this.body; if (!(dt > 0) || !ctx || !fin(ctx.pos) || !b || b.gas || !b.terrain) return; dt = Math.min(dt, 0.1); const t0 = clock(); this.time += dt; this.trunkTurn = false; this.stats.thinks = 0;
    this.sense(dt, ctx); Q.watch(this.c, ctx, dt); if (!this.kinds.length && !this.guests.length) return; const c = this.c; this.G.anchor(this.spot ||= this.dir(c.pos)); if (dot(this.spot, c.dir) < 1 - 0.5 * (1200 / b.R) ** 2) { this.spot = c.dir; this.G.anchor(c.dir); }
    if (!this.warm && c.alt < 60000) { this.warm = true; const Z = this.R.zoo; if (Z && Z.ready && Z.worker) for (const k of [...this.kinds, ...this.guests]) try { Z.ready(k.sp); } catch { /* shown later */ } }
    Q.note(this); this.scout(); try { this.settle(); if (this.friends.size) this.recall(); } catch (e) { const T = this.making; if (T) this.fault(T, e); else console.error(e); }
    for (let i = this.herds.length - 1; i >= 0; i--) { const h = this.herds[i]; try { this.runHerd(h, dt); } catch (e) { this.fault(h.T, e); } if (!h.members.length) { this.herds.splice(i, 1); h.gone = true; if (h.C && h.C.herd === h) { h.C.herd = null; this.cells.delete(h.C.key); h.T.at = null; } } }
    for (let i = this.echo.length - 1; i >= 0; i--) { const e = this.echo[i]; if (this.time < e.t) continue; this.echo[i] = this.echo[this.echo.length - 1]; this.echo.pop(); if (!e.a.ai.dead) this.sing(e.a, e.left); }
    this.pose(dt, t0); const ms = clock() - t0 + (this.drawMs || 0); this.ms = mix(this.ms || Math.min(ms, 1), Math.min(ms, 4), 0.05); this.stats.ms = this.ms; if (this.ms > LIMITS.ms) this.lod = Math.max(0.6, this.lod * 0.985); else if (this.ms < LIMITS.ms * 0.7) this.lod = Math.min(1, this.lod * 1.004); this.relief(dt);
  }
  // A machine that still struggles at the lowest detail keeps fewer animals: the furthest herds leave first, and return when there is time for them.
  relief(dt) {
    if ((this.wait -= dt) > 0) return; this.wait = 1.2; if (this.ms < LIMITS.ms * 0.75) { this.cap = Math.min(1, this.cap + 0.04); return; } if (this.ms < 2.3 || this.lod > 0.65) return; this.cap = Math.max(0.45, this.cap - 0.08);
    for (const g in this.count) { if (this.count[g] <= LIMITS[g] * this.cap) continue; let far = null; for (const h of this.herds) if (h.T.group === g && !h.friend && !h.dying && h.d > 90 && (!far || h.d / h.T.see > far.d / far.T.see)) far = h; if (far) far.dying = far.cull = true; }
  }
  // A broken species must never take the frame down with it.
  fault(T, e) { if (!T.broken) { T.broken = true; console.error('creature', T.def.id, e); } T.p = -1; for (const h of this.herds) if (h.T === T) for (const a of [...h.members]) this.remove(a); }
  sense(dt, x) {
    const { c, body: b } = this, v = fin(x.vel) ? x.vel : [0, 0, 0]; c.pos = x.pos; c.dir = c.up = this.dir(x.pos); c.vel = v; c.mode = x.mode || 'foot'; c.foot = c.mode !== 'ship'; c.fast = len(v); c.speed = len(tang(v, c.up)); const s = dist(x.pos, b.pos) - b.R; c.gh = b.sea ? Math.max(0, this.G.h(c.up)) : this.G.h(c.up); c.alt = s - c.gh; c.night = Number.isFinite(x.night) ? sat(x.night) : 0; c.still = c.foot && c.speed < 0.6 ? c.still + dt : 0; c.eye = fin(x.eye) ? x.eye : mad(x.pos, c.up, c.foot ? 1.55 : 0.5); c.focus = x.focus && x.focus.ai ? x.focus : null; c.riding = c.mode === 'ride'; c.lead = fin(x.lead) ? x.lead : null; c.menace = fin(x.menace) ? x.menace : null;
    const P = x.pulse, T = c.threats; c.pulse = P && fin(P.p) && Number.isFinite(P.r) ? P : P ? { p: x.pos, r: (c.pulseR = (c.pulseR || 0) + 70 * dt) } : null; if (!P) c.pulseR = 0; T.length = 0; c.solid.length = 0; const S = x.ship;
    if (S && fin(S.pos)) { const sv = fin(S.vel) ? S.vel : [0, 0, 0], sp = len(sv), d = this.dir(S.pos), al = dist(S.pos, b.pos) - b.R - this.G.h(d); if (!S.landed && al < 170 && sp > 16) T.push({ p: S.pos, v: sv, R: clamp(50 + sp * 0.8, 60, 210) * (1 - 0.4 * sat(al / 170)), k: 1 }); else if (!S.landed && al < 45) T.push({ p: S.pos, v: sv, R: 34, k: 0.55 }); if (S.landed || al < 6) { const q = sub(S.pos, b.pos); c.solid.push([q[0], q[1], q[2], 7]); } }
    for (let i = this.alarms.length - 1; i >= 0; i--) { const q = this.alarms[i]; if (this.time > q.until) { this.alarms.splice(i, 1); continue; } T.push(q); }
    if (c.foot && !c.riding && c.fast > 4.2) T.push({ p: x.pos, v, R: 5 + c.fast * 1.3, k: 0.75, me: true }); if (c.foot && !c.riding && c.alt < 3) { const q = sub(x.pos, b.pos); c.solid.push([q[0], q[1], q[2], 0.7]); } for (const l of b.lanterns || []) if (l.p && dist(l.p, x.pos) < 900) { const q = sub(l.p, b.pos); c.solid.push([q[0], q[1], q[2], 4.5]); }
    const w = b.wind || 0, g = w * (1.1 + 0.5 * Math.sin(this.time * 0.31) + 0.3 * Math.sin(this.time * 0.83)), wd = tang([1, 0.12, 0.5], c.up), wl = len(wd) || 1; this.env.wind = mul(wd, g * 1.4 / wl);
    const aw = x.awake ?? ((b.lanterns || []).length > 0 && b.lanterns.every(l => l.lit)); c.awake = !!aw; if (aw && this.wasAwake === false) this.chorus(); this.wasAwake = !!aw;
  }
  // The world wakes: every animal lifts its head, sings and shines, near ones first.
  chorus() { for (const a of this.list) { const d = a.ai.d / 110; a.ai.showAt = this.time + d; a.ai.showN = 7; a.ai.fear = 0; this.echo.push({ t: this.time + d + a.ai.k * 5, a, left: 0 }); } }

  // ------------------------------------------------------------------ herds
  runHerd(h, dt) {
    const T = h.T, c = this.c; h.t -= dt; h.next -= dt; h.songT -= dt * (c.awake ? 2 : 1); h.showT -= dt * (c.awake ? 1.8 : 1);
    if (h.next <= 0) {
      const el = 0.25; h.next += h.d < 200 ? el : el * 2.5; if (h.next < 0) h.next = el; this.mean(h); const far = T.see * 1.3 + 30, hd = dist(h.home, c.pos); if (!h.dying && !h.friend && (h.d > far && hd > T.see * 1.12 || c.alt > T.see * 1.7)) h.dying = true; if (h.dying && !h.cull && h.d < T.see) h.dying = false;
      h.near = this.herds.filter(o => o !== h && o.T.group === T.group && T.kind !== 'swarm' && dist(o.centre, h.centre) < o.size + h.size + 14 + T.r * 3); if (T.group === 'ground') this.groundHerd(h); else if (T.kind === 'flyer') this.flyerHerd(h); else this.looseHerd(h); this.voices(h); if (h.friend && c.foot && h.d < 200) h.home = h.centre;
    }
    for (let i = h.members.length - 1; i >= 0; i--) {
      const a = h.members[i], ai = a.ai; ai.d = dist(a.pos, c.pos); a.fade = clamp(a.fade + (h.dying ? -dt * 1.2 : dt * 1.1), 0, 1); if (h.dying && a.fade <= 0) { this.remove(a); continue; }
      if (ai.rode > 0) { ai.rode--; continue; } if (ai.ridden) this.endRide(a); // far ones save up their steps until the frame in which they are posed, so that feet and ground agree
      const lag = (ai.owed = (ai.owed || 0) + dt), still = ai.d > 40 && lag < 0.09 && !ai.breach && ai.due === false; if (!still) ai.owed = 0; if (T.kind === 'swarm') { if (!still) this.moveSwarm(a, h, Math.min(lag, 0.2)); continue; }
      ai.next -= dt; if (ai.next <= 0) { this.stats.thinks++; ai.next += (ai.d < 45 || ai.flee > 0 ? 0.13 : ai.d < 140 ? 0.24 : 0.5) * (1 + 0.3 * (1 - this.lod)); if (ai.next < 0) ai.next = 0.15; ai.pace = 0; ai.face = null; const w = a.want; w.rest = w.feed = w.alert = w.fear = w.glide = w.swim = w.ridden = 0; this.feel(a, h); if (T.group === 'ground') this.groundThink(a, h); else if (T.kind === 'flyer') this.flyerThink(a, h); else if (T.kind === 'drifter') this.driftThink(a, h); else this.swimThink(a, h); }
      ai.flee = Math.max(0, ai.flee - dt); ai.actT -= dt; ai.bored -= ai.mind === 'nosy' ? dt * 2 : dt; if (ai.odd || a.flop || a.hop || a.shut) Q.body(a, dt); const s = this.time - ai.showAt; a.want.show = s > 0 && s < (ai.showN || 2.4) ? 1 : 0; if (s > (ai.showN || 2.4)) ai.showN = 0; a.want.call = this.time < ai.callAt ? 1 : 0;
      // the lights of the body: dim in sleep, brighter after dark, and flaring in a display
      const N = this.c.night, lit = (0.8 + 0.5 * N) * (1 - 0.6 * a.m.rest) + (a.want.show ? 2.2 + 2.4 * N : 0) + (a.want.call ? 0.5 : 0); a.glow += (lit - a.glow) * damp(lit > a.glow ? 6 : 2.2, dt);
      if (still) continue; const p = a.pos, step = Math.min(lag, 0.2); if (T.group === 'ground') this.moveGround(a, step); else this.moveFree(a, step); if (!fin(a.pos)) { a.pos = p; a.speed = 0; ai.vv = 0; ai.dir = ai.hd = flat(anyPerp(ai.up), ai.up); }
    }
  }
  // Fear, the scan pulse and gaze: the part that is the same for every kind of animal.
  feel(a, h) {
    const { c } = this, ai = a.ai, T = ai.T, step = clamp(this.time - (ai.felt ?? this.time - 0.13), 0.02, 0.6), size = T.h * a.scale; ai.felt = this.time;
    if (c.pulse && this.time - ai.showAt > 5 && Math.abs(dist(a.pos, c.pulse.p) - c.pulse.r) < 11 + (c.pulse.v || 60) * step) { ai.showAt = this.time; if (a.want.rest < 0.5 && ai.flee <= 0) { ai.look = 2.5; ai.gaze = 'you'; } }
    if (!T.giant && !a.friend && a !== c.focus) {
      let f = 0; for (const t of c.threats) { if (t.me && ai.ape && c.speed < 4.2) continue; /* the copycat does not mind jumps */ const d = dist(a.pos, t.p); if (d < t.R * (t.me ? 0.6 + T.shy : 1)) { const k = t.k * (1 - d / (t.R * 1.15)); if (k > f) { f = k; ai.from = t.p; h.watch = t.p; } } } if (h.hunted && this.time < h.hunted.t) { const d = dist(a.pos, h.hunted.p()); if (d < 26) { f = Math.max(f, 1 - d / 30); ai.from = h.watch = h.hunted.p(); } }
      if (f > 0) ai.fear = Math.min(1, ai.fear + step * (1.2 + f * 6) * (1.15 - ai.bold * 0.4) * ai.temper.fear); else ai.fear = Math.max(0, ai.fear - step * 0.22);
      // alarm runs from neighbour to neighbour
      if (ai.flee <= 0 && this.time - (ai.ran ?? -99) > 14) for (const o of h.members) if (o !== a && o.ai.flee > 0.8 && !o.friend) { const d = dist(o.pos, a.pos); if (d < 14 + size * 3) { ai.fear = Math.min(1, ai.fear + step * (1.6 + 1.6 * ai.k) * (1 - d / (30 + size * 4))); ai.from = o.ai.from; } }
      if (ai.fear > 0.6 && ai.from) { if (ai.flee <= 0 && this.time > ai.callAt + 2 && ai.k > 0.6) this.sing(a, 0, 0.6); if (ai.flee <= 0) ai.ran = this.time; if (f > 0 || ai.flee <= 0) ai.flee = Math.max(ai.flee, (f > 0 ? 3.2 + ai.k * 2 : 1.8 + ai.k * 1.4) * ai.temper.run); if (f <= 0) ai.fear = 0.55; ai.visit = 0; if (this.time - (h.scare ?? -99) > 4 || !h.away) this.bolt(h, ai.from); h.scare = this.time; }
    } else ai.fear = 0;
    // where to look
    ai.look -= step; if (ai.look <= 0) { const q = a.r(), n = ai.d < (10 + size * 5) * (T.giant ? 0.5 : 1) && !(c.mode === 'ship' && T.giant); ai.look = a.r.range(1.6, 5); ai.gaze = n && q < 0.35 + T.curious * 0.45 ? 'you' : q > 0.72 && h.members.length > 1 ? h.members[Math.floor(a.r() * h.members.length)] : null; if (ai.gaze === a) ai.gaze = null; }
    if (ai.flee > 0) a.lookAt = null; else if (a === c.focus || ai.visit) a.lookAt = c.eye; else if (ai.gaze === 'you') a.lookAt = ai.d < 90 ? c.eye : null; else if (ai.gaze && !ai.gaze.ai.dead) a.lookAt = mad(ai.gaze.pos, ai.gaze.ai.up, ai.gaze.ai.T.h * ai.gaze.scale * 0.7); else a.lookAt = null;
  }
  // The way the whole herd will run: off from the danger, or if that is right among them, the way they were facing.
  bolt(h, from) { const L = h.members[0], v = tang(sub(h.centre, from), h.up), d = len(v); h.away = d > 6 + h.size * 0.7 ? mul(v, 1 / d) : flat(add(L ? L.ai.hd : anyPerp(h.up), mul(v, 0.5 / (d + 1))), h.up); }
  // Songs get answered, first within the herd, then from further off. Light displays run through the group like a wave.
  voices(h) {
    const { c } = this, T = h.T, m = h.members; if (!m.length || h.dying) return; const quiet = h.mode === 'rest' || h.mode === 'nap';
    if (h.songT <= 0) { h.songT = h.r.range(14, 46) * (T.giant ? 1.7 : 1) * (T.kind === 'swarm' ? 3 : 1); if (h.d < 420 && (!quiet || c.awake)) this.sing(m[Math.floor(h.r() * m.length)], h.r() < 0.75 ? 1 + Math.floor(h.r() * 3) : 0); }
    if (h.showT <= 0) { const dark = c.night > 0.3; h.showT = h.r.range(11, 32) * (dark ? 1 : 3.5); if ((dark || h.r() < 0.4 || c.awake) && !quiet && h.d < 500) this.ripple(h, m[Math.floor(h.r() * m.length)]); }
  }
  ripple(h, from) { const v = 5 + h.T.h * 1.5; for (const a of h.members) { a.ai.showAt = this.time + dist(a.pos, from.pos) / v; a.ai.showN = 2.2 + a.ai.k * 0.5; } }
  sing(a, left = 0, len0 = 0) {
    const ai = a.ai, h = ai.h, T = ai.T, t = this.time; if (ai.dead || t < ai.callAt) return; ai.callAt = t + (len0 || 1.3 + T.h * 0.12 + ai.k * 0.8); a.want.call = 1; a.want.rest = 0; const s = T.h * a.scale; this.song.push({ a, voice: T.voice, pos: mad(a.pos, ai.up, s * 0.85), gain: clamp(0.45 + s * 0.12, 0.35, 2.2) * (a.young ? 0.7 : 1) * (T.kind === 'swarm' ? 0.4 : 1) });
    if (left <= 0 || this.echo.length > 40) return; let q = null, o = null; if (h.members.length > 1 && a.r() < 0.7) q = h.members[Math.floor(a.r() * h.members.length)]; else for (const g of this.herds) if (g !== h && g.T === T && !g.dying && g.members.length && dist(g.centre, h.centre) < 320 && (!o || a.r() < 0.5)) o = g; if (o) q = o.members[Math.floor(a.r() * o.members.length)]; if (q && q !== a) this.echo.push({ t: t + a.r.range(1.5, 3.4) + dist(q.pos, a.pos) / 330, a: q, left: left - 1 });
  }

  // ------------------------------------------------------------------ life on the ground
  groundHerd(h) {
    const { c } = this, T = h.T, r = h.r, L = h.members[0]; if (!L) return; const scared = this.time - (h.scare ?? -99); if (h.friend) return;
    if (scared < 1.5) { h.mode = 'flee'; h.goal = null; return; } if (h.mode === 'flee') { h.mode = 'watch'; h.t = r.range(4, 8); for (const a of h.members) a.ai.spot = null; } if (h.mode === 'watch' && h.t > 0) return;
    const sleep = this.asleep(h); if (sleep && h.mode !== 'rest') { h.mode = 'rest'; h.t = 30; h.goal = null; } if (h.mode === 'rest') { if (sleep) { h.t = 30; return; } h.mode = 'graze'; h.t = r.range(20, 50); }
    if (T.hunter && this.shadow(h)) return; if (h.water === undefined || h.water === null && h.look < 60) this.findWater(h);
    // bring the curious one forward when the traveller stands still
    if (c.foot && !c.riding && c.still > 2.2 && !h.visitor && h.d < 32 + T.h * 5 + h.size && !T.giant && scared > 9) { let best = null, bs = 0.25; for (const a of h.members) { const s = a.ai.bold * T.curious + (a.young ? 0.12 : 0) - a.ai.d * 0.004; if (a.ai.bored < 0 && s > bs && !a.friend && a.m.rest < 0.4) { bs = s; best = a; } } if (best) { h.visitor = best; best.ai.visit = 1; best.ai.actT = r.range(16, 32); if (h.mode === 'travel') { h.mode = 'graze'; h.goal = null; h.t = 12; } } }
    if (h.visitor) { const a = h.visitor, i = a.ai; const M = a.young ? i.mum : null; if (i.dead || !i.visit || i.actT < 0 || c.speed > 3 || !c.foot || i.d > 70 || M && dist(M.pos, a.pos) > 12 + M.ai.r * 4) { if (!i.dead) { i.visit = 0; i.bored = r.range(20, 60); i.spot = null; } h.visitor = null; } }
    if (h.mode === 'travel' || h.mode === 'drink') { if (h.goal && len(tang(sub(h.goal, L.pos), h.up)) > T.r + 2.5 && h.t > 0) return; if (h.mode === 'drink' && !h.there && h.t > 0) { h.there = true; h.t = r.range(16, 32); return; } if (h.mode === 'drink' && h.t > 0) return; h.mode = 'graze'; h.t = r.range(22, 60); h.goal = null; for (const a of h.members) a.ai.spot = null; return; }
    if (h.t > 0) return; if (h.visitor) { h.t = 3; return; } const q = r(); h.there = false; if (q < 0.2 && h.water) { h.mode = 'drink'; h.goal = h.water; h.t = 90; } else if (q < 0.72) { const g = this.wander(h); if (g) { h.mode = 'travel'; h.goal = g; h.t = 80; } else { h.mode = 'graze'; h.t = 12; } } else if (q < 0.84) { h.mode = 'nap'; h.t = r.range(22, 50); } else { h.mode = 'graze'; h.t = r.range(20, 45); }
  }
  // Another pasture within reach, along ground that can be walked.
  wander(h) {
    const { T, r } = h, d0 = this.dir(h.members[0].pos), R = this.body.R, leash = Math.min(150, T.see * 0.4), back = tang(sub(h.home, h.centre), h.up), far = len(back) > leash; for (let k = 0; k < 4; k++) { let w = rotAxis(anyPerp(d0), d0, r() * TAU); if (far) w = flat(mad(w, back, 1.6 / len(back)), d0); const D = r.range(0.35, 1) * leash; let ok = true, p = this.G.raw(d0), end = d0; for (let i = 1; i <= 7; i++) { end = norm(mad(d0, w, D * i / 7 / R)); const g = this.G.raw(end); if (g < T.minH + 0.3 || Math.abs(g - p) / (D / 7) > T.slope * 0.8 || g > T.treeline) { ok = false; break; } p = g; } if (ok) return this.at(end, p); } return null;
  }
  // Feels its way outward for a shore, a few steps at a time. h.water: undefined not looked, null none yet, or a point.
  findWater(h) { const b = this.body; if (b.sea !== 1) { h.water = null; h.look = 99; return; } const T = h.T, d0 = this.dir(h.home), k = h.look++, a = (k % 12) * 0.5236 + 0.2, row = Math.floor(k / 12) * 45 + 22, d = this.off(d0, Math.cos(a), Math.sin(a), row); h.water = h.water || null; if (row > Math.min(200, T.see * 0.6)) { h.look = 99; return; } if (this.G.raw(d) < 0) { let lo = Math.max(0, row - 45), hi = row; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (this.G.raw(this.off(d0, Math.cos(a), Math.sin(a), m)) < 0.25) hi = m; else lo = m; } const q = this.off(d0, Math.cos(a), Math.sin(a), Math.max(0, lo - 0.3)); if (this.G.raw(q) < 3) { h.water = this.at(q, this.G.raw(q)); h.wet = this.at(d, 0); h.look = 99; } } }
  // A hunter keeps a respectful distance from its herd, creeps when it is not watched, and now and then makes a rush that comes to nothing.
  shadow(h) {
    const { c } = this, r = h.r; if (!h.prey || !h.prey.members.length || h.prey.d > h.prey.T.see * 1.3 || dist(h.prey.centre, h.centre) > 420) { h.prey = null; let bd = 340; for (const o of this.herds) if (o.T.group === 'ground' && !o.T.hunter && !o.T.giant && !o.friend && !o.dying) { const d = dist(o.centre, h.centre); if (d < bd) { bd = d; h.prey = o; } } h.ang = undefined; } const P = h.prey; if (!P) return false;
    if (h.mode === 'rush') { P.hunted = { t: this.time + 1, p: () => (h.members[0] ? h.members[0].pos : h.centre) }; if (h.t < 0 || h.d < 14) { h.mode = 'nap'; h.t = r.range(14, 26); } return true; } if (h.mode === 'nap' && h.t > 0) return true;
    const v = tang(sub(h.centre, P.centre), P.up), d = len(v) || 1, keep = P.size + 26 + P.T.h * 1.5; if (h.ang === undefined) { h.ang = r.sign() * r.range(0.004, 0.012); h.t = r.range(25, 70); } const w = rotAxis(mul(v, 1 / d), P.up, h.ang * 20), q = this.dir(mad(P.centre, w, keep)); h.goal = this.at(q, this.G.h(q)); h.mode = 'shadow'; if (h.t < 0) { h.t = r.range(40, 90); if (d < keep * 1.5 && h.d > 20 && P.mode !== 'rest') { h.mode = 'rush'; h.t = r.range(3, 5); } } return true;
  }
  groundThink(a, h) {
    const { c } = this, ai = a.ai, T = ai.T, w = a.want, L = h.members[0], up = ai.up, size = T.h * a.scale, slow = T.walk * (a.young ? 0.85 : 1), fast = T.run * Math.pow(Math.min(1, a.scale), 0.4); const pv = tang(sub(a.pos, c.pos), up), pd = len(pv) || 1e-3; let push = null, room = 1; if (Q.think(this, a, h, slow, fast)) return; if (ai.late && ai.lag < (12 + T.r * 5 * Math.sqrt(h.members.length)) * 0.6) ai.late = false;
    // keep clear of each other; wait for whoever is in front
    const crowd = (o) => { if (o === a) return; const v = tang(sub(a.pos, o.pos), up), d = len(v) || 0.01, min = (ai.r + o.ai.r) * (o === ai.mum || ai.mum === null && a.young ? 0.85 : 1.1) + 0.25; if (d > min * 1.7) return; push = mad(push || [0, 0, 0], v, (1 - d / (min * 1.7)) / d * (1.5 + 5 * sat(1 - d / min))); ai.tight = Math.min(ai.tight, d / min); if (d < min * 1.3 && dot(v, ai.hd) < -0.55 * d) room = Math.min(room, sat((d / min - 0.75) * 1.8)); }; ai.tight = 9; for (const o of h.members) crowd(o); for (const g of h.near) for (const o of g.members) crowd(o);
    if (ai.flee > 0 && ai.from) { // run from the danger, a little across its path, and stay together
      const v = tang(sub(a.pos, ai.from), up), away = len(v) > 0.1 ? norm(v) : ai.hd, s = cross(up, away), side = dot(s, ai.hd) >= 0 ? 0.35 : -0.35, co = tang(sub(h.centre, a.pos), up), cl = len(co) || 1; let q = add(mad(away, s, side), mul(ai.hd, 0.4)); if (h.away) q = add(mul(q, 0.55 + 0.6 * sat(1 - len(v) / 12)), mul(h.away, 1.25)); q = mad(q, co, 0.7 * sat((cl - 3) / 14) / cl); if (ai.mum && a.young && !ai.mum.ai.dead) { const m = tang(sub(ai.mum.pos, a.pos), up), ml = len(m); if (ml > ai.r * 3) q = mad(q, m, 0.8 / ml); } ai.dir = flat(q, up); ai.pace = fast * (0.85 + 0.15 * ai.k); w.fear = 1; ai.act = 'idle';
    } else if (ai.cmd && this.time < ai.cmd.t) { const q = ai.cmd; this.go(a, q.goal, Math.min(Number.isFinite(q.pace) ? Math.max(0, q.pace) : slow, fast * 1.15), q.stop || 1 + ai.r); if (q.want) for (const k in q.want) w[k] = q.want[k]; if (fin(q.look)) a.lookAt = q.look; }
    else if (a === c.focus) { ai.face = flat(mul(pv, -1), up); w.alert = 0.35; }
    else if (a.friend) this.friendThink(a, h, pv, pd, slow, fast);
    else if (pd < 1 + ai.r + size * 0.3 && c.foot && !T.giant && !c.riding && !ai.visit && (c.speed > 0.4 || pd < ai.r + 0.6)) { // step aside, out of the walker's line
      const m = c.speed > 0.4 ? flat(c.vel, up) : flat(pv, up), s = cross(up, m), k = dot(s, pv) >= 0 ? 1 : -1; ai.dir = flat(add(mul(s, k), mul(pv, 0.7 / pd)), up); ai.pace = slow * 1.5; w.alert = 0.6; ai.gaze = 'you'; ai.look = 2; ai.spot = null;
    } else if (ai.visit) { // come and see
      const stop = 1.7 + ai.r + size * 0.35; if (pd > stop) { ai.dir = mul(pv, -1 / pd); ai.pace = Math.min(slow * 0.75, 0.25 + (pd - stop) * 0.35); if (pd < stop * 2.2 && Math.sin(this.time * 0.9 + ai.ph) > 0.45) ai.pace = 0; } if (ai.pace === 0) ai.face = mul(pv, -1 / pd); w.alert = 0.3; if (pd < stop * 1.2 && a.r() < 0.012) this.sing(a, 0); if (pd < stop * 1.3 && a.r() < 0.01) ai.showAt = this.time;
    } else if (h.mode === 'watch' || (ai.fear > 0.18 && h.mode !== 'rest')) { w.alert = 0.8; if (h.watch) { const v = tang(sub(h.watch, a.pos), up); if (len(v) > 1) ai.face = norm(v); a.lookAt = dist(h.watch, c.pos) < 4 ? c.eye : h.watch; } const v = tang(sub(h.centre, a.pos), up), d = len(v); if (d > 9 + ai.r * 5) { ai.dir = mul(v, 1 / d); ai.pace = slow * 1.6; } }
    else if (a !== L && !a.young && h.mode !== 'shadow' && h.mode !== 'rush' && (ai.lag = len(tang(sub(h.centre, a.pos), up))) > (12 + T.r * 5 * Math.sqrt(h.members.length)) * (ai.late ? 0.6 : 1)) { ai.late = true; ai.spot = null; ai.dir = flat(tang(sub(h.centre, a.pos), up), up); ai.pace = Math.min(fast * 0.6, slow * 2.4); } // left behind: trot back
    else if (h.mode === 'rest' || (h.mode === 'nap' && (T.hunter || ai.k < 0.55))) { // lie down together, where there is room; the little ones beside a grown one
      const M = ai.mum, co = tang(sub(h.centre, a.pos), up), cl = len(co), wide = 4 + T.r * 3 * Math.sqrt(h.members.length); if (cl > wide * (a.m.rest > 0.3 ? 1.6 : 1) && !(M && a.young)) { ai.dir = mul(co, 1 / cl); ai.pace = cl > wide * 2.5 ? slow * 2 : slow; } else if (M && !M.ai.dead && len(tang(sub(M.pos, a.pos), up)) > (ai.r + M.ai.r) * 1.5 + 0.8) this.go(a, M.pos, slow * 1.2, (ai.r + M.ai.r) * 1.2 + 0.3); else if (ai.tight > 0.8 && !this.near(a, pd)) { w.rest = 1; a.lookAt = null; } }
    else if (h.mode === 'shadow' || h.mode === 'rush') this.huntThink(a, h, slow, fast);
    else if (h.mode === 'travel' && h.goal) {
      if (a === L) { const lag = len(tang(sub(h.centre, a.pos), up)); this.go(a, h.goal, slow * (lag > 9 + h.members.length * T.r * 1.5 ? 0.35 : 1), T.r + 2); } else this.follow(a, a.young && ai.mum ? ai.mum : L, slow, fast);
    } else if (h.mode === 'drink' && h.goal) {
      if (!h.there) { if (a === L) this.go(a, h.goal, slow, T.r + 2); else this.follow(a, a.young && ai.mum ? ai.mum : L, slow, fast); }
      else { if (!ai.spot || ai.act !== 'shore') { ai.act = 'shore'; const e = flat(tang(sub(h.wet || h.goal, h.goal), up), up), s = cross(up, e); ai.spot = this.dir(mad(h.goal, s, ai.slot[1] * 1.1 + (ai.i ? 0 : 0.01))); ai.spot = this.at(ai.spot, 0); ai.spotF = e; } const st = this.go(a, ai.spot, slow, 1 + T.r); const wet = this.G.h(norm(mad(up, ai.hd, (T.l * 0.8 + 0.6) / this.body.R))) < 0.12; if (st || wet && ai.tight > 0.8) { ai.pace = 0; ai.face = ai.spotF; w.feed = Math.sin(this.time * 0.35 + ai.ph) > -0.55 ? 1 : 0; } }
    } else this.grazeThink(a, h, slow, fast);
    // make room, then find a way that can be walked
    if (c.foot && !c.riding && !a.friend && ai.pace > 0 && pd < ai.r + 1.3) push = mad(push || [0, 0, 0], pv, 2.5 * (1 - pd / (ai.r + 1.3)) / pd); // nor does it stroll through the traveller
    if (ai.guard && a.friend && ai.pace === 0) push = null; // on guard it holds its ground in a crowd
    if (push) { if (ai.pace > 0) ai.dir = flat(ai.tight < 0.8 && ai.flee <= 0 ? push : mad(ai.dir, push, ai.flee > 0 ? 1.6 : 1), up); else if (ai.tight < 0.82 && w.rest === 0 && a.m.rest < 0.3) { ai.dir = flat(push, up); ai.pace = slow * 0.6; w.feed = 0; } } if (push && ai.tight < 0.85 && ai.flee <= 0 && ai.pace > 0 && dot(ai.dir, ai.hd) < 0.25) { ai.face = ai.dir; ai.pace = 0; } /* too close: turn first, then step away */ ai.pace *= Math.max(ai.flee > 0 ? 0.55 : 0.3, room);
    if (ai.pace > 0) { ai.dir = this.heading(a, ai.dir, 1.2 + ai.r + Math.max(a.speed, ai.pace) * (ai.flee > 0 ? 1.3 : 0.9)); if (ai.stuck > 14 && ai.flee <= 0) { ai.stuck = 0; ai.spot = null; if (a === L) { h.goal = null; h.mode = 'graze'; h.t = 6; } } }
  }
  near(a, pd) { return this.c.foot && pd < a.ai.r + 2.2 && this.c.speed > 1.2; }
  follow(a, L, slow, fast) { const ai = a.ai, up = ai.up, y = ai.mum && a.young, back = y ? ai.r * 0.4 : ai.slot[0], side = y ? (L.ai.r + ai.r + 0.35) * ai.side : ai.slot[1], s = cross(up, L.ai.hd), q = mad(mad(L.pos, L.ai.hd, -back + L.speed * 0.8), s, side), v = tang(sub(q, a.pos), up), d = len(v); if (d < 0.8 + ai.r * 0.5 && L.speed < 0.1) return; if (d > 0.05) ai.dir = flat(add(mul(v, 1 / d), mul(L.ai.hd, sat(2.5 / d) * sat(L.speed * 2))), up); const ah = dot(v, L.ai.hd); ai.pace = clamp(L.speed + (L.speed > 0.1 ? ah : d) * 0.45, slow * 0.3, d > 14 + ai.r * 4 ? fast * 0.7 : slow * 1.9); if (ah < -ai.r && L.speed > 0.1) ai.pace = slow * 0.3; }
  grazeThink(a, h, slow, fast) {
    const ai = a.ai, T = ai.T, up = ai.up, w = a.want, r = a.r, M = a.young ? ai.mum : null; if (M && !M.ai.dead) { const d = len(tang(sub(M.pos, a.pos), up)); if (ai.romp > 0) { ai.romp -= 0.15; if (ai.spot && this.go(a, ai.spot, fast * 0.45, 0.8 + ai.r)) ai.spot = null; if (ai.spot && ai.romp > 0) return; ai.spot = null; ai.romp = 0; } if (d > (M.ai.r + ai.r) * 2 + 4) { ai.spot = null; this.go(a, M.pos, d > 14 ? fast * 0.5 : slow * 1.4, (M.ai.r + ai.r) * 1.4); return; } }
    if (ai.act === 'feed' && ai.actT > 0 && !ai.spot) { w.feed = Math.sin(this.time * 0.23 + ai.ph) > -0.72 ? 1 : 0; if (!w.feed && ai.k > 0.5) w.alert = 0.3; else a.lookAt = null; return; } if (ai.act === 'idle' && ai.actT > 0 && !ai.spot) return;
    if (!ai.spot) { const o = M || null, base = o ? o.pos : h.goal || h.centre, R = o ? (o.ai.r + ai.r) * 1.6 + 1 : 3 + T.r * 2.2 * Math.sqrt(h.members.length), t = r() * TAU; if (a.young && r() < 0.35) { ai.romp = 6; } const e = rotAxis(anyPerp(up), up, t), q = this.dir(mad(base, e, R * (0.4 + 0.6 * r()) * (ai.romp > 0 ? 2.2 : 1))), g = this.G.h(q); if (g < T.minH + 0.2) { ai.act = 'idle'; ai.actT = 1; return; } ai.spot = this.at(q, g); ai.since = this.time; }
    if (this.go(a, ai.spot, slow * (ai.romp > 0 ? 2.5 : 0.8), 0.7 + ai.r * 0.6) || this.time - ai.since > 14) { ai.spot = null; ai.act = !T.hunter && r() < 0.72 ? 'feed' : 'idle'; ai.actT = ai.act === 'feed' ? r.range(5, 16) : r.range(2, 6); }
  }
  // A small clever friend. Near the Quell it backs in beside the traveller, faces the danger and calls. Otherwise, now and then, it runs
  // some way towards the lead, looks back and waits there. Returns false when it would rather just follow.
  guide(a, pv, pd, slow, fast) {
    const { c } = this, ai = a.ai, up = ai.up, w = a.want, t = this.time;
    if (c.menace && dist(c.menace, c.pos) < 45) {
      const v = tang(sub(c.menace, c.pos), up), d = len(v) || 1, q = mad(c.pos, v, -(1.6 + ai.r) / d); ai.scout = 0; ai.scoutAt = t + 12; ai.guard = pd < (ai.guard ? 4.6 : 2.8) + ai.r; /* anywhere at the traveller's side will do */ if (!ai.guard) { this.go(a, q, pd > 6 ? fast : slow * 1.6, 0.4); w.alert = 1; return true; } ai.pace = 0;
      ai.face = mul(v, 1 / d); a.lookAt = c.menace; w.alert = 1; w.show = 1; if (t > (ai.warnAt || 0)) { ai.warnAt = t + 3.5; this.sing(a, 0); } return true;
    } ai.guard = false;
    const far = c.lead ? len(tang(sub(c.lead, c.pos), up)) : 0; if (!c.lead || far < 16 || c.speed > 5 || pd > 60) { ai.scout = 0; return false; }
    if (!ai.scout) { if (ai.scoutAt === undefined) ai.scoutAt = t + 5; if (t < ai.scoutAt || pd > 14) return false; ai.scout = t; this.sing(a, 0); }
    const v = tang(sub(c.lead, c.pos), up), ahead = Math.min(18, far - 8), q = mad(c.pos, v, ahead / far); if (t - ai.scout > 26) { ai.scout = 0; ai.scoutAt = t + 14; return false; }
    if (!this.go(a, q, Math.min(fast * 0.7, slow * 3 + c.speed), 2.2 + ai.r)) { a.lookAt = null; w.alert = 0.4; return true; }
    ai.face = mul(pv, -1 / pd); a.lookAt = c.eye; w.alert = 0.5; if (t > (ai.warnAt || 0)) { ai.warnAt = t + 7; ai.showAt = t; this.sing(a, 0); } return true;
  }
  huntThink(a, h, slow, fast) {
    const { c } = this, ai = a.ai, up = ai.up, P = h.prey; if (!P || !P.members.length || !h.goal) return; const v = tang(sub(P.centre, a.pos), up), d = len(v) || 1; if (h.mode === 'rush') { if (d > P.size * 0.6 + 8 && ai.d > 12) { ai.dir = mul(v, 1 / d); ai.pace = fast * 0.8; a.want.alert = 0.8; } return; }
    if (c.foot && ai.d < 22 && !c.riding) { const q = tang(sub(a.pos, c.pos), up); ai.dir = flat(q, up); ai.pace = slow * 1.8; a.want.alert = 0.7; a.lookAt = c.eye; return; } // slips away from people
    const watched = P.members.some(o => o.want.alert > 0.5 || o.ai.gaze && o.ai.gaze.ai && o.ai.gaze.ai.h === h); a.lookAt = mad(P.centre, up, P.T.h * 0.6); if (watched && d < P.size + 45) { a.want.alert = 0.6; ai.face = mul(v, 1 / d); return; } // freezes when looked at
    const s = cross(up, mul(v, 1 / d)), q = mad(mad(h.goal, s, ai.slot[1] * 1.6), v, -ai.slot[0] / d); if (this.go(a, q, len(tang(sub(q, a.pos), up)) > 40 ? slow * 3 : slow, 3 + ai.r)) { ai.face = mul(v, 1 / d); a.want.alert = 0.25; }
  }
  // A friend walks with you, waits when you stop, and stays put when you fly off.
  friendThink(a, h, pv, pd, slow, fast) {
    const { c } = this, ai = a.ai, up = ai.up, T = ai.T, stop = 1.9 + ai.r + T.h * a.scale * 0.3; if (!c.foot || pd > 160 || c.alt > 30) { this.grazeThink(a, h, slow, fast); return; } h.home = a.pos; if (pd < stop * 0.6 && c.speed > 0.3) { ai.dir = flat(add(mul(pv, 1 / pd), cross(up, flat(pv, up))), up); ai.pace = slow; return; } ai.guard = ai.guard && !!c.menace; if (Q.pebble(this, a, pv, pd, slow, fast)) return; if (T.companion && this.guide(a, pv, pd, slow, fast)) return;
    if (pd > stop * (ai.go ? 1.15 : 1.9)) { ai.go = true; ai.dir = mul(pv, -1 / pd); ai.pace = Math.min(fast, pd > 11 ? fast * sat(pd / 30 + 0.3) : Math.max(slow, c.speed * 1.05)); ai.act = 'idle'; ai.actT = 2; return; } ai.go = false; if (c.still > 9 && ai.k > 0.2) { if (ai.act !== 'feed' && ai.actT < 0) { ai.act = 'feed'; ai.actT = 7; } if (ai.act === 'feed' && ai.actT > 0) { a.want.feed = 1; return; } if (ai.actT < 0) { ai.act = 'idle'; ai.actT = 5; } } ai.face = mul(pv, -1 / pd); ai.gaze = 'you'; ai.look = 1; a.lookAt = c.eye; if (a.r() < 0.003) this.sing(a, 0);
  }
  moveGround(a, dt) {
    const ai = a.ai, T = ai.T, up = ai.up, size = T.h * a.scale, scared = ai.flee > 0; let pace = ai.pace, turn = 0; if (a.m.rest > 0.3) pace = 0;
    const aim = pace > 0 ? ai.dir : ai.face; if (aim && a.m.rest < 0.4) { const rid = ai.ridden, e = angle(ai.hd, aim, up), wm = rid ? Math.min(T.spin * (pace > 0 ? 1.6 : 1.2), 15 / Math.max(0.5, a.speed)) : Math.min(T.spin * (scared ? 1.35 : 0.85) * (pace > 0 ? 1 : 0.6), 7.5 / Math.max(0.5, a.speed)); /* a mount answers its rider quicker than it would turn by itself */ if (pace > 0 || Math.abs(e) > (rid ? (ai.turning ? 0.02 : 0.1) : ai.turning ? 0.12 : 0.55)) { turn = clamp(e * (rid ? 4.2 : 2.6), -wm, wm); ai.turning = true; } else ai.turning = false; if (pace > 0) pace = Math.max(T.walk * 0.22, pace * Math.max(rid ? 0.5 : 0.1, Math.cos(Math.min(1.5, Math.abs(e))))); }
    const ta = (T.spin * (ai.ridden ? 9 : 5) + 1) * dt; a.turn += clamp(turn - a.turn, -ta, ta); if (Math.abs(a.turn) < 1e-4) a.turn = 0; const up2 = (scared || a.speed > T.walk * 2.2 ? T.run * 0.9 : T.walk * 1.3) * dt, dn = Math.max(T.walk * 2.6, a.speed * 1.8) * dt; a.speed += clamp(pace - a.speed, -dn, up2); if (pace === 0 && a.speed < 0.07 * a.scale) a.speed = 0;
    if (a.turn) ai.hd = flat(rotAxis(ai.hd, up, a.turn * dt), up); if (a.speed > 0) this.stepGround(a, dt); else if (a.turn) a.place(a.pos, ai.hd, up);
  }
  // Moves along the heading, but never onto ground this animal could not stand on. False when it had to stop.
  stand(ai, d) { const h = this.G.h(d); return ai.d < 45 ? mix(this.G.raw(d), h, sat((ai.d - 30) / 15)) : h; }
  stepGround(a, dt) {
    const ai = a.ai, T = ai.T, R = this.body.R, up = ai.up, h0 = this.G.h(up), m = a.speed * dt, L = m + clamp(ai.r * 0.5, 0.5, 2), hA = this.G.h(norm(mad(up, ai.hd, L / R))), g = Math.abs(hA - h0) / L, wet = hA < T.minH && hA < h0;
    if (g > T.slope * 1.12 || wet) { const e = 1.2 / R, s = cross(up, ai.hd), x = this.G.h(norm(mad(up, ai.hd, -e))), y = Math.max(Math.abs(this.G.h(norm(mad(up, s, e))) - h0), Math.abs(this.G.h(norm(mad(up, s, -e))) - h0), Math.abs(x - h0)) / 1.2; if (wet || g > y * 1.02) { a.speed = 0; if (ai.next > 0.08) ai.next = 0.05; if (a.turn) a.place(a.pos, ai.hd, up); return false; } }
    const d = norm(mad(up, ai.hd, m / R)), h = this.stand(ai, d); ai.up = d; ai.hd = flat(ai.hd, d); a.y = h; a.place(this.at(d, h), ai.hd, d); if (!a.gait) this.lean(a, dt); return true;
  }
  // Bodies without legs lie along the slope.
  lean(a, dt) { const ai = a.ai, d = ai.up, s = cross(d, ai.hd), e = Math.max(0.6, ai.r) / this.body.R, h = this.G.h(d), x = (this.G.h(norm(mad(d, ai.hd, e))) - h) / (e * this.body.R), y = (this.G.h(norm(mad(d, s, e))) - h) / (e * this.body.R), n = norm(mad(mad(d, ai.hd, -x), s, -y)); ai.n = ai.n ? norm(add(ai.n, mul(sub(n, ai.n), damp(5, dt)))) : n; a.place(a.pos, ai.hd, ai.n); }

  // ------------------------------------------------------------------ life in the air
  flyerHerd(h) {
    const T = h.T, r = h.r, L = h.members[0]; if (!L || h.friend) return; this.caller(h, 90); if (h.goal && h.mode === 'cruise' && len(tang(sub(h.goal, L.pos), h.up)) < 30 + T.walk * 4) { h.mode = 'soar'; h.t = r.range(22, 50); h.spin = r.sign(); h.rise = 0; } if (h.mode === 'soar') h.rise = Math.min(1, (h.rise || 0) + 0.25 / 22);
    if (h.t > 0 && h.goal) return; const leash = T.see * 0.45, d = this.off(this.dir(h.home), r.range(-1, 1) * leash, r.range(-1, 1) * leash); h.goal = this.at(d, this.G.raw(d)); h.mode = 'cruise'; h.t = 120; h.altK = r(); if (r() < 0.5 && h.members.length > 2) { const q = h.members.findIndex((a, i) => i && !a.young && !a.friend); if (q > 0) { const s = h.members[q].ai.slot; h.members[q].ai.slot = L.ai.slot; L.ai.slot = s; h.members[0] = h.members[q]; h.members[q] = L; } } // someone else takes the front
  }
  // One of the group comes down for a closer look at somebody who stands still.
  caller(h, reach) { const { c } = this; if (h.visitor) { const i = h.visitor.ai; if (i.dead || i.actT < 0 || c.speed > 3 || !c.foot || i.flee > 0 || i.d > reach * 1.6) { i.visit = 0; i.bored = h.r.range(25, 70); h.visitor = null; } return; } if (!c.foot || c.riding || c.still < 3 || h.d > reach || h.T.giant || this.time - (h.scare ?? -99) < 9) return; let best = null, bs = 0.24; for (const a of h.members) { const s = a.ai.bold * h.T.curious; if (a.ai.bored < 0 && !a.friend && !a.young && s > bs && !a.ai.breach) { bs = s; best = a; } } if (best) { h.visitor = best; best.ai.visit = 1; best.ai.actT = h.r.range(16, 30); } }
  roof(a, dir) { const R = this.body.R, sea = this.body.sea, up = a.ai.up; let m = -1e9; for (const s of [0, 1.2, 3, 5.5]) { const h = this.G.h(norm(mad(up, dir, (4 + a.speed * s) / R))); m = Math.max(m, (sea ? Math.max(0, h) : h) - (s > 3 ? 4 : 0)); } return m; }
  flyerThink(a, h) {
    const { c } = this, ai = a.ai, T = ai.T, up = ai.up, L = h.members[0], M = this.mother(a), K = M || L, cruise = mix(T.walk, T.run, 0.42), sc = Math.sqrt(a.scale); let alt = mix(T.alt[0], T.alt[1], 0.25 + 0.5 * h.altK) + Math.sin(ai.ph) * T.h * 0.5; ai.pace = cruise * sc; ai.dir = ai.hd;
    if (ai.flee > 0 && ai.from) { const v = tang(sub(a.pos, ai.from), up); ai.dir = flat(add(len(v) > 0.1 ? norm(v) : ai.hd, mul(cross(up, ai.hd), 0.5 * ai.side)), up); ai.pace = T.run * sc; alt = T.alt[1] * 1.15 + 4; a.want.fear = 1; }
    else if ((a.friend || ai.visit) && c.foot && ai.d < 260) { const v = tang(sub(c.pos, a.pos), up), d = len(v) || 1, R0 = T.r * 2 + 4 + T.walk * 1.6; if (ai.visit || c.still > 1.2 || a === c.focus) { alt = Math.min(T.alt[0], 1.6 + T.h * 0.5); ai.pace = clamp((d - 3 - T.l) * 0.5, 0, cruise); ai.dir = mul(v, 1 / d); } else { this.circle(a, v, d, R0, ai.side); alt = mix(T.alt[0], T.alt[1], 0.2) + 2; ai.pace = Math.max(cruise * 0.8, Math.min(T.run, c.speed * 1.1)); } a.lookAt = c.eye; }
    else if (a === c.focus) { ai.pace = 0; alt = Math.max(1.5, a.y - this.roof(a, ai.hd)); }
    else if (!M && (h.mode === 'soar' || !L || !h.goal)) { const g = h.goal || h.home, v = tang(sub(g, a.pos), up), d = len(v) || 1, R0 = Math.max(14, T.walk * 3.2, T.w * 5) * (0.8 + ai.k * 0.9); this.circle(a, v, d, R0, h.spin); alt = mix(T.alt[0], T.alt[1], sat((h.rise || 0) * 0.8 + ai.k * 0.3)); ai.pace = mix(T.walk, T.run, 0.2) * sc; a.want.glide = a.climb < 0.12 ? 1 : 0.6; }
    else if (a === L) { const v = tang(sub(h.goal, a.pos), up), d = len(v) || 1; ai.dir = flat(add(mul(v, 1 / d), mul(cross(up, mul(v, 1 / d)), 0.3 * Math.sin(this.time * 0.17 + ai.ph))), up); a.want.glide = Math.sin(this.time * 0.4) > 0.35 ? 1 : 0; }
    else { const S = M ? this.beside(a) : ai.slot, s = cross(up, K.ai.hd), q = mad(mad(K.pos, K.ai.hd, -S[0]), s, -S[1]), v = tang(sub(q, a.pos), up), ah = dot(v, K.ai.hd), d = len(v); ai.dir = d > 40 ? mul(v, 1 / d) : flat(add(mul(K.ai.hd, (M ? 4 : 9) + K.speed), v), up); ai.pace = clamp(K.speed + ah * 0.35, T.walk * 0.6, T.run); if (d < 60) alt = null; a.want.glide = K.want.glide; }
    if (alt === null) ai.wantH = Math.max(K.y + Math.sin(this.time * 0.5 + ai.ph) * 0.6 - (M ? 0 : 0.12 * ai.slot[0]), this.roof(a, ai.hd) + T.alt[0] * 0.5); else ai.wantH = this.roof(a, ai.dir) + alt;
    this.part(a, h); // too steep to climb: swing round towards the lower side
    const need = this.roof(a, ai.hd) + Math.min(T.alt[0] * 0.5, 6) - a.y; if (need > 0 && need > Math.max(3, a.speed) * 2.4) { const s = cross(up, ai.hd), l = this.G.h(norm(mad(up, mad(ai.hd, s, 1.4), 40 / this.body.R))), q = this.G.h(norm(mad(up, mad(ai.hd, s, -1.4), 40 / this.body.R))); ai.dir = flat(mad(mul(ai.hd, -0.3), s, l < q ? 1 : -1), up); ai.pace = T.walk; }
  }
  circle(a, v, d, R0, spin) { const up = a.ai.up, n = mul(v, 1 / d), t = mul(cross(up, n), spin); a.ai.dir = d > R0 * 3 ? n : flat(mad(t, n, clamp((d - R0) / R0, -1, 1.5) * 1.3), up); }
  // Fliers and swimmers make room in all three directions.
  mother(a) { const M = a.young ? a.ai.mum : null; return M && !M.ai.dead ? M : null; }
  beside(a) { const T = a.ai.T; return [T.l * 0.5, (T.r * 2 + T.w + 1) * a.ai.side]; }
  part(a, h) { const ai = a.ai, min = ai.T.r * 2 + ai.T.w + 0.6; for (const o of h.members) { if (o === a) continue; const v = sub(a.pos, o.pos), d = len(v) || 0.01; if (d < min) { const k = 1 - d / min, t = tang(v, ai.up); ai.dir = flat(mad(ai.dir, t, 1.6 * k / d), ai.up); ai.wantH += (dot(v, ai.up) >= 0 ? 1 : -1) * k * ai.T.h; if (dot(t, ai.hd) < 0) ai.pace *= 1 - 0.4 * k; } } }
  looseHerd(h) {
    const T = h.T, r = h.r; if (h.friend) return; if (T.group === 'sea') this.caller(h, 55); if (h.t > 0 && h.goal && len(tang(sub(h.goal, h.centre), h.up)) > 10 + T.r * 3) return; const first = !h.goal; h.t = r.range(first ? 8 : 35, 90); if (T.kind === 'swarm') { h.t = 8; this.lure(h); return; } const leash = T.group === 'sea' ? T.see * 0.4 : Math.min(130, T.see * 0.35);
    for (let k = 0; k < 4; k++) { const d = this.off(this.dir(h.home), r.range(-1, 1) * leash, r.range(-1, 1) * leash); if (T.group === 'sea' && this.G.raw(d) > -T.depth[0] - T.h) continue; h.goal = this.at(d, 0); break; } if (!h.goal) h.goal = h.home; h.altK = r();
    if (!first && T.group === 'sea' && T.breach && r() < 0.42) { const a = h.members[Math.floor(r() * h.members.length)]; if (a && !a.ai.breach && a.ai.rode <= 0 && -this.G.h(a.ai.up) > T.h * 1.6 + T.l) a.ai.breach = 1; }
  }
  driftThink(a, h) {
    const { c } = this, ai = a.ai, T = ai.T, up = ai.up, w = tang(this.env.wind, up), wl = len(w), goal = h.goal || h.home, v = tang(sub(goal, a.pos), up), d = len(v) || 1, M = this.mother(a), co = tang(sub(M ? M.pos : h.centre, a.pos), up), cd = len(co) || 1; let alt = mix(T.alt[0], T.alt[1], sat(0.15 + 0.4 * h.altK + 0.3 * ai.k)); const pv = tang(sub(c.pos, a.pos), up), pd = len(pv) || 1; ai.pace = T.walk * (0.6 + 0.4 * Math.sin(this.time * 0.2 + ai.ph)); ai.dir = flat(mad(mad(mad(mul(ai.hd, 0.6), v, 0.7 / d), co, (M ? 2 * sat(cd / (4 + T.r * 4)) : 0.8 * sat(cd / (8 + T.r * 6))) / cd), w, 0.3 / (wl || 1)), up); if (M && cd > 4 + T.r * 3) { ai.pace = Math.min(T.run, T.walk + (cd - 4 - T.r * 3) * 0.3); ai.dir = flat(co, up); }
    if (ai.flee > 0 && ai.from) { ai.dir = flat(tang(sub(a.pos, ai.from), up), up); ai.pace = T.run; alt = T.alt[1] + 3; a.want.fear = 1; } else if (a === c.focus) { ai.pace = 0; alt = 1.6 + T.h * 0.2; ai.dir = mul(pv, 1 / pd); }
    else if (c.foot && (a.friend ? pd < 200 : c.still > 3 && ai.bored < 0 && pd < 34 && ai.bold * T.curious > 0.22)) { const stop = 2.6 + T.r * 1.4; alt = a.friend && c.speed > 1 ? T.alt[0] : 1.7 + T.h * 0.25; ai.dir = mul(pv, (pd > stop ? 1 : -1) / pd); ai.pace = a.friend ? clamp((pd - stop) * 0.5, 0.05, T.run) : Math.min(T.walk, Math.abs(pd - stop) * 0.4); a.lookAt = c.eye; if (!a.friend && pd < stop + 1.5 && a.r() < 0.01) { ai.bored = 30; } }
    else if (this.asleep(h)) { a.want.rest = 0.7; ai.pace *= 0.25; alt *= 0.7; } ai.wantH = this.roof(a, ai.dir) + alt + Math.sin(this.time * 0.35 + ai.ph) * T.h * 0.18; this.part(a, h);
  }
  // Deep enough for this animal all the way along w?
  sound(a, w, L) { const { T, up } = a.ai, n = -(T.h * 1.4 + 1); for (const s of [0.2, 0.5, 0.75, 1]) if (this.G.h(norm(mad(up, w, L * s / this.body.R))) > n) return false; return true; }
  swimThink(a, h) {
    const { c } = this, ai = a.ai, T = ai.T, up = ai.up, L = h.members[0], v = tang(sub(h.goal || h.home, a.pos), up), d = len(v) || 1, need = T.h * 0.75 + 0.8, cruise = mix(T.walk, T.run, 0.15); a.want.swim = 1; ai.pace = cruise; ai.wantH = -mix(T.depth[0], T.depth[1], sat(0.2 + 0.5 * h.altK + 0.3 * Math.sin(this.time * 0.06 + ai.ph)));
    if (ai.breach === 1) { ai.pace = T.run; ai.wantH = -Math.min(T.depth[1], -this.G.h(up) - need); ai.dir = ai.hd; if (a.speed > T.run * 0.8 && a.y < -Math.min(T.h + T.l * 0.6, -this.G.h(up) - need - 1)) ai.breach = this.sound(a, ai.hd, 30 + T.run * 3.5) ? 2 : 0; if ((ai.bt = (ai.bt || 0) + 0.2) > 14) { ai.breach = 0; ai.bt = 0; } }
    else if (ai.breach >= 2) { ai.dir = ai.hd; ai.pace = T.run; ai.wantH = 6; return; }
    else if (ai.flee > 0 && ai.from) { ai.dir = flat(tang(sub(a.pos, ai.from), up), up); ai.pace = T.run; ai.wantH = -T.depth[1]; a.want.fear = 1; } else if ((a.friend || ai.visit) && c.foot && ai.d < 120) { const q = tang(sub(c.pos, a.pos), up), e = len(q) || 1; if (e > 4 + T.r) { ai.dir = mul(q, 1 / e); ai.pace = clamp(e * 0.3, 0.2, T.run); } else ai.pace = 0.1; ai.wantH = -need; a.lookAt = c.eye; }
    else if (a === L || h.members.length === 1) ai.dir = flat(add(mul(v, 1 / d), mul(cross(up, mul(v, 1 / d)), 0.5 * Math.sin(this.time * 0.11 + ai.ph))), up);
    else { const M = this.mother(a), K = M || L, S = M ? this.beside(a) : ai.slot, s = cross(up, K.ai.hd), q = mad(mad(K.pos, K.ai.hd, -S[0] * 1.3), s, S[1] * (M ? 1 : 1.4)), e = tang(sub(q, a.pos), up), l = len(e); ai.dir = l > 30 ? mul(e, 1 / l) : flat(add(mul(K.ai.hd, 5 + K.speed * 2), e), up); ai.pace = clamp(K.speed + dot(e, K.ai.hd) * 0.3, T.walk * 0.5, T.run); ai.wantH = Math.min(-need, (K.ai.breach ? ai.wantH : K.y) + Math.sin(ai.ph) * T.h * 1.2); }
    this.part(a, h); // stay off the beach
    const look = 6 + T.l * 1.5 + a.speed * 2.5, deep = w => { let m = -1e9; for (const s of [0.5, 1]) m = Math.max(m, this.G.h(norm(mad(up, w, look * s / this.body.R)))); return m < -(need + T.h * 0.6 + 0.8); }; if (!deep(ai.dir)) { let ok = false; for (const o of [0.6, -0.6, 1.2, -1.2, 2, -2, 3]) { const w = rotAxis(ai.dir, up, o * ai.side); if (deep(w)) { ai.dir = w; ok = true; break; } } if (!ok) ai.dir = flat(tang(sub(h.home, a.pos), up), up); ai.pace = Math.min(ai.pace, cruise); }
  }
  // Everything that flies, floats or swims: turn, climb and speed limits, then a step along the heading.
  moveFree(a, dt) {
    const ai = a.ai, T = ai.T, sea = T.group === 'sea', drift = T.kind === 'drifter', up = ai.up, R = this.body.R, size = T.h * a.scale; let turn = 0;
    if (ai.breach === 3) { // out of the water: only gravity decides
      ai.vv -= 9.8 * dt; a.y += ai.vv * dt; this.glideOn(a, dt); a.climb = mix(a.climb, clamp(Math.atan2(ai.vv, Math.max(1, a.speed)), -0.62, 0.8), damp(3.2, dt)); this.tilt(a); if (a.y < -T.h * 0.35 && ai.vv < 0) { ai.breach = 0; ai.bt = 0; ai.vv *= 0.45; ai.wantH = -T.depth[1]; this.events.push({ type: 'splash', pos: this.at(ai.up, 0), size, a }); } return; }
    const rid = ai.ridden ? 1.7 : 1, e = angle(ai.hd, ai.dir, up), wm = Math.min(T.spin * (drift ? 0.35 : 0.75) * rid, (sea ? 5 : 8) * rid / Math.max(1, a.speed)); turn = clamp(e * 1.8 * rid, -wm, wm); a.turn += clamp(turn - a.turn, -wm * 2.5 * rid * dt, wm * 2.5 * rid * dt);
    const acc = (drift ? 0.5 : 0.55) * (ai.flee > 0 || ai.breach ? 1.8 : 1) * mix(T.walk, T.run, 0.5); a.speed = Math.max(0, a.speed + clamp(ai.pace - a.speed, -acc * dt, acc * dt)); if (!drift && !sea) a.speed = Math.max(a.speed, Math.min(T.walk * 0.6, ai.pace));
    if (sea && !ai.breach && a.speed > 0.2) { const g1 = this.G.h(norm(mad(up, ai.hd, (T.l + a.speed) / R))); if (g1 > -(T.h * 0.6 + 0.6) && g1 > this.G.h(up)) { a.speed *= 1 - damp(3, dt); if (ai.next > 0.1) ai.next = 0.1; } }
    // climb
    const dh = ai.wantH - a.y, top = drift ? Math.max(0.5, T.run * 0.4) : Math.max(sea && ai.ridden ? 3.5 : 1.2, a.speed * (sea ? 0.5 : 0.42)), vv = ai.breach === 2 ? Math.max(6, a.speed * 1.1) : clamp(dh * (drift ? 0.35 : sea && ai.ridden ? 1.3 : 0.5), -top, top); ai.vv += clamp(vv - ai.vv, -(3 + top * 1.4) * dt, (3 + top * (ai.breach === 2 ? 4 : 1.4)) * dt); if (ai.breach === 2 && a.y > -T.h * 0.2) { ai.breach = 3; ai.vv = clamp(Math.sqrt(19.6 * (T.l * 0.32 + size * 0.2)), 4.5, 13); this.events.push({ type: 'breach', pos: this.at(ai.up, 0), size, a }); this.sing(a, 1); }
    a.y += ai.vv * dt; this.glideOn(a, dt); const g = this.G.h(ai.up); if (sea) { const lid = ai.ridden ? 0 : -size * 0.4; if (ai.breach < 2 && a.y > lid) { a.y = mix(a.y, lid, damp(4, dt)); ai.vv = Math.min(ai.vv, 0); } const lo = Math.min(-0.2, g + size * 0.45); if (a.y < lo) { a.y = mix(a.y, lo, damp(6, dt)); ai.vv = Math.max(0, ai.vv); } }
    else { const lo = (this.body.sea ? Math.max(0, g) : g) + Math.min(T.alt[0] * 0.4, 0.7 + size * 0.45); if (a.y < lo) { a.y = Math.max(a.y + (lo - a.y) * damp(9, dt), lo - Math.min(T.alt[0] * 0.3, 0.6)); ai.vv = Math.max(ai.vv, 1); } }
    const cl = drift ? clamp(ai.vv * 0.25, -0.3, 0.3) : Math.atan2(ai.vv, Math.max(1.5, a.speed)), bk = drift ? a.turn * 0.4 : Math.atan(a.speed * a.turn / 9.8) * (sea ? 0.7 : 1.35); a.climb = mix(a.climb, cl, damp(3, dt)); a.bank = mix(a.bank, clamp(bk, -0.95, 0.95), damp(3, dt)); this.tilt(a);
  }
  glideOn(a, dt) { const ai = a.ai; if (a.turn && ai.breach !== 3) ai.hd = rotAxis(ai.hd, ai.up, a.turn * dt); const d = norm(mad(ai.up, ai.hd, a.speed * dt / this.body.R)); ai.up = d; ai.hd = flat(ai.hd, d); a.pos = this.at(d, a.y); }
  // The frame carries whatever part of the pitch and roll the species does not do itself (see posture).
  tilt(a) { const ai = a.ai, p = a.climb * (1 - ai.T.pitch), k = a.bank * (1 - ai.T.roll), s = cross(ai.hd, ai.up); let u = ai.up; if (Math.abs(p) > 0.002) u = rotAxis(u, s, p); if (Math.abs(k) > 0.002) u = rotAxis(u, ai.hd, -k); const f = Math.abs(p) > 0.002 ? rotAxis(ai.hd, s, p) : ai.hd; a.place(a.pos, f, u); }

  // ------------------------------------------------------------------ swarms
  // Drawn to lit lanterns and lamps after dark, to damp green places by day.
  lure(h) {
    const { c, body: b } = this, r = h.r; let best = null, bd = 75; if (c.night > 0.3) { for (const l of b.lanterns || []) if (l.lit && l.p) { const d = dist(l.p, h.centre); if (d < bd) { bd = d; best = mad(l.p, h.up, 2.5); } } for (const p of this.lamps) { const d = dist(p, h.centre); if (d < bd && dist(p, c.pos) > 5) { bd = d; best = p; } } }
    h.lit = !!best; if (best) { h.goal = best; return; } const d = this.off(this.dir(h.home), r.range(-14, 14), r.range(-14, 14)), g = this.G.h(d); h.goal = g > h.T.minH ? this.at(d, g) : h.home;
  }
  moveSwarm(a, h, dt) {
    const { c } = this, ai = a.ai, T = ai.T, t = this.time, up = ai.up; if (ai.flee > 0) ai.flee -= dt; const g = a.friend && c.foot ? c.eye : h.goal || h.home, day = T.nocturnal ? 1 - c.night : c.night, R = (h.lit ? 2.2 : 3.6) * (1 - 0.35 * day) * (ai.flee > 0 ? 2.6 : 1) * (0.5 + 0.8 * ai.k), w = ai.w1 * (h.lit ? 1.5 : 0.9) * h.spin;
    if (c.foot && ai.d < 1.6 + c.speed * 0.5 && c.speed > 1.4) ai.flee = 1.5; const e1 = ai.e1 ||= anyPerp(h.up), e2 = ai.e2 ||= cross(h.up, e1), th = t * w + ai.ph; const y = mix(T.alt[0], T.alt[1], 0.5 + 0.5 * Math.sin(t * 0.43 * ai.w1 + ai.ph * 3)) * (1 - 0.5 * day) + (h.lit ? 0 : 0.2), wob = 0.6 * Math.sin(t * 1.9 * ai.w1 + ai.ph * 5);
    const q = mad(mad(mad(g, e1, Math.cos(th) * R + wob), e2, Math.sin(th * 1.07) * R - wob), up, y), dv = sub(q, a.pos), dl = len(dv) || 1, sp = Math.min(T.run, dl * 1.6), k = damp(2.6, dt), v = ai.v; for (let i = 0; i < 3; i++) v[i] += (dv[i] / dl * sp - v[i]) * k; let p = mad(a.pos, v, dt); const d = this.dir(p), fl = this.floor(T, d); let hgt = dist(p, this.body.pos) - this.body.R; if (hgt < fl + 0.25) { hgt = fl + 0.25; p = this.at(d, hgt); } if (!fin(p)) { ai.v = [0, 0, 0]; return; }
    ai.up = d; a.y = hgt; const f = tang(v, d), s = len(f); if (s > 0.08) { const o = ai.hd; ai.hd = flat(add(o, mul(f, damp(7, dt) / s)), d); a.turn = mix(a.turn, clamp(angle(o, ai.hd, d) / Math.max(dt, 1e-3), -6, 6), damp(6, dt)); } else ai.hd = flat(ai.hd, d); a.speed = len(v); a.climb = mix(a.climb, clamp(Math.atan2(dot(v, d), Math.max(0.3, s)), -0.8, 0.8), damp(5, dt)); a.bank = clamp(a.turn * 0.12, -0.6, 0.6); a.pos = p; this.tilt(a);
    const z = t - ai.showAt; a.want.show = z > 0 && z < 2.4 ? 1 : c.night * 0.35; a.glow = 1 + 0.7 * c.night + (z > 0 && z < 2.4 ? 1.5 : 0); a.want.call = t < ai.callAt ? 1 : 0; a.want.fear = ai.flee > 0 ? 1 : 0; if (c.pulse && z > 5 && Math.abs(dist(p, c.pulse.p) - c.pulse.r) < 8) ai.showAt = t;
  }

  // ------------------------------------------------------------------ bodies follow minds
  // Near ones every frame, far ones in turn, and nobody once the time for this frame is used up: they come first next time.
  pose(dt, t0) {
    const { list, cam, late } = this, st = this.stats, N = list.length; let full = 0, posed = 0, i0 = N ? (this.rot = (this.rot + 7) % N) : 0; late.length = 0; const step = a => { const ai = a.ai, cheap = ai.q < 0.05 || full >= LIMITS.full || !ai.seen; if (!cheap) full++; ai.tick = 0; this.stepPose(a, Math.min(ai.acc, 0.4), cheap); posed++; };
    for (let k = 0; k < N; k++) {
      const a = list[(i0 + k) % N], ai = a.ai; if (ai.posed) { ai.posed = false; continue; } ai.acc += dt; ai.tick++; const size = Math.max(ai.T.h, ai.T.l * 1.4) * a.scale, ed = cam ? dist(a.pos, cam.pos) : ai.d, q = (ai.q = size / Math.max(0.5, ed)), seen = (ai.seen = !cam || this.inView(a.pos, size * 1.4)); if (!seen && q < 0.09) { a.m.rest = mix(a.m.rest, a.want.rest, damp(1.8, dt)); a.m.feed = a.want.feed; ai.stale = true; ai.due = ai.tick % 4 === 0; continue; }
      let n = !seen ? 3 : q > 0.1 ? 1 : q > 0.045 ? 2 : q > 0.018 ? 3 : 5; if (this.lod < 1 && q < 0.11) n = Math.round(n / this.lod); ai.due = ai.stale || ai.tick + 1 >= n; if (!ai.stale && ai.tick < n) continue; ai.due = n < 2; if (q > 0.1 && seen) { if (posed < 8 || clock() - t0 < LIMITS.hard || ai.tick > 3) step(a); } else late.push(a);
    }
    for (const a of late) if (posed < 5 || clock() - t0 < LIMITS.hard || a.ai.tick > 14) step(a); else a.ai.due = true; st.full = full; st.posed = posed;
  }
  stepPose(a, dt, cheap) {
    const ai = a.ai, G = a.gait; if (ai.stale || ai.acc > 0.45) { if (G) for (const l of G.legs) { l.w = null; l.sw = 0; } for (const k of a.chains) k.x = null; ai.stale = false; } else if (ai.cheap && !cheap) for (const k of a.chains) k.x = null; ai.cheap = cheap; ai.acc = 0;
    // the gait only counts 50 ms a step: give it the rest, so that feet keep pace with the ground
    if (G && dt > 0.05) { const s = a.speed / a.scale; if (s > 0.06) a.c.phase = (a.c.phase + (dt - 0.05) * s / (G.o.stride * mix(0.75, 1.9, sat(s / G.o.runSpeed)))) % 1e6; }
    // turning takes steps too, so a slow walk in a tight curve lifts its feet often enough
    if (G && Math.abs(a.turn) > 0.15 && a.speed / a.scale > 0.06) a.c.phase = (a.c.phase + Math.min(dt, 0.1) * Math.max(0, Math.abs(a.turn) * Math.max(ai.r, ai.T.arm * a.scale) - a.speed * 0.5) / (G.o.stride * 0.75 * a.scale)) % 1e6;
    // set off with the leg that was left furthest behind
    if (G) { const mov = a.speed / a.scale > 0.06; if (mov && !ai.mov) { let L = null, m = G.o.stride * 0.1 * a.scale; for (const l of G.legs) if (l.w) { const e = dot(sub(a.c.world(l.tip), l.w), a.f); if (e > m) { m = e; L = l; } } if (L) a.c.phase = (G.o.duty - L.phase + 1.001) % 1; } ai.mov = mov; }
    // a leg that starts a step in place needs a target from the first moment
    if (G) for (const l of G.legs) if (!l.to || l.sw === 0) l.to = l.w || a.pos;
    this.fine = ai.q > 0.12; this.who = a; try { a.step(dt, this.env, cheap); } catch (e) { ai.T.fail = (ai.T.fail || 0) + 1; if (ai.T.fail > 5) ai.T.bad = e; } this.fine = false; this.who = null; if (ai.T.bad) this.drop(ai.T, ai.T.bad);
  }
  drop(T, e) { if (T.broken) return; T.broken = true; T.p = -1; console.error('creature', T.def.id, e); for (const h of this.herds) if (h.T === T) h.dying = h.cull = true; }
  inView(p, r) { const c = this.cam, x = p[0] - c.pos[0], y = p[1] - c.pos[1], z = p[2] - c.pos[2]; for (const n of c.planes) if (n[0] * x + n[1] * y + n[2] * z < -r) return false; return true; }
  // Hands every visible animal to the zoo, nearest first.
  draw(cam) {
    const Z = this.R.zoo; if (!Z || !Z.begin) return; Z.begin(); if (!cam || !fin(cam.pos) || !cam.f || !fin(cam.f.f) || !fin(cam.f.r) || !fin(cam.f.u)) return; const t0 = clock(), F = cam.f, tan = Math.tan((cam.fov || 1.05) / 2) * 1.04, tiny = (0.0055 + 0.006 * (1 - this.lod)) * tan, asp = this.R.w && this.R.h ? this.R.w / this.R.h : 1.9; this.cam = { pos: cam.pos.slice(), planes: [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => norm(x ? sub(mul(F.f, tan * asp), mul(F.r, x)) : sub(mul(F.f, tan), mul(F.u, y)))) }; if (!this.body) return;
    const V = this.vis; V.length = 0; for (const a of this.list) { const ai = a.ai; if (ai.stale && ai.q === undefined) continue; const size = Math.max(ai.T.h, ai.T.l * 1.4) * a.scale, d = dist(a.pos, cam.pos); if (a.fade <= 0.01 || size / d < tiny) continue; const seen = this.inView(a.pos, size * 1.4); if (!seen && (d > 26 + size * 5 || size < d * 0.09)) continue; /* out of view only for its shadow: small ones would be posed anew every frame for nothing */ if (ai.stale) { try { this.stepPose(a, 0.016, true); } catch { continue; } } ai.cd = d - (seen ? 0 : -60); V.push(a); }
    V.sort((a, b) => a.ai.cd - b.ai.cd); let n = 0; for (const a of V) { if (n >= LIMITS.rows) break; try { if (Z.put(a, cam.pos, dist(a.pos, cam.pos))) n++; } catch (e) { this.drop(a.ai.T, e); } } this.shine(V, cam); this.stats.drawn = n; this.drawMs = mix(this.drawMs || 0, Math.min(clock() - t0, 3), 0.1);
  }

  // After dark a display throws its own light on the grass: the two nearest, if the renderer has room for them.
  shine(V, cam) {
    const L = this.R.lights, N = this.c.night; if (!Array.isArray(L)) return; this.lamps.length = 0; for (const l of L) if (l && l.r > 8 && fin(l.p) && this.lamps.length < 8) this.lamps.push(l.p); if (N < 0.2) return; let left = 2;
    for (const a of V) { if (!left || L.length > 5) break; const k = a.m.show * a.fade * N, T = a.ai.T, h = T.h * a.scale, d = dist(a.pos, cam.pos); if (k < 0.15 || T.kind === 'swarm' || d > 40 + h * 8) continue; if (!T.lit) { let m = 0, q = [0.6, 0.9, 1]; for (const S of T.sp.kit.skins || []) { const g = S && S.glow, v = g ? Math.max(g[0], g[1], g[2]) * (S.glowAmt || 0) : 0; if (v > m && fin(g)) { m = v; q = g; } } const w = Math.max(q[0], q[1], q[2]) || 1; T.lit = mul(q, 1 / w); } left--; L.push({ p: mad(a.pos, a.ai.up, T.group === 'ground' ? h * 0.6 : 0), r: 7 + h * 3, c: mul(T.lit, (k - 0.15) * (1.8 + h * 1.1)) }); }
  }

  // ------------------------------------------------------------------ meeting them
  // The animal the traveller is pointing at. Range is measured to its skin, and near misses count.
  pick(pos, dir, range = 8) {
    if (!fin(pos) || !fin(dir) || !this.body) return null; const D = norm(dir); if (len(D) < 0.5) return null; let best = null, bs = 1e9; for (const a of this.list) { if (a.fade < 0.5) continue; const ai = a.ai, s = ai.T.h * a.scale, air = ai.T.group !== 'ground', rad = Math.max(0.35, s * 0.42, ai.r), c = mad(a.pos, ai.up, air ? 0 : Math.min(1.4, s * 0.5)), v = sub(c, pos), d = len(v), gap = d - rad; if (gap > range) continue; const t = Math.max(0, dot(v, D)), miss = len(sub(v, mul(D, t))); if (t <= 0 && d > rad || miss > rad + (air ? 1.4 : 0.5) + t * 0.12) continue; const k = gap + miss * 0.8 + (ai.T.kind === 'swarm' ? 1.5 : 0); if (k < bs) { bs = k; best = a; } } return best;
  }
  nearby(pos, r) { if (!fin(pos)) return []; const out = []; for (const a of this.list) { const d = dist(a.pos, pos); if (d < r + a.ai.r) out.push([d, a]); } return out.sort((x, y) => x[0] - y[0]).map(x => x[1]); }
  // Species within r that had not been seen before. Set fauna.seen from a save to remember older finds.
  scan(pos, r) { const out = []; if (!fin(pos)) return out; for (const a of this.nearby(pos, r)) { const T = a.ai.T; if (this.seen.has(T.key)) continue; this.seen.add(T.key); out.push({ key: T.key, name: T.name, latin: T.latin, def: T.def, a }); } return out; }
  befriend(a) {
    if (!a || !a.ai || a.ai.dead || a.friend) return false; const ai = a.ai, h = ai.h, T = ai.T; a.friend = true; ai.fear = ai.flee = 0; ai.visit = 0; if (h.visitor === a) h.visitor = null; const i = h.members.indexOf(a); if (i >= 0) h.members.splice(i, 1); for (const o of h.members) if (o.ai.mum === a) o.ai.mum = h.members.find(q => !q.young) || null; ai.mum = null;
    const n = { ...h, C: null, key: 'friend/' + T.key + '#' + a.key, members: [a], home: a.pos, goal: null, friend: true, dying: false, prey: null, near: [], visitor: null, hunted: null, r: rng(hash(a.key, 5)), t: 1e9, mode: T.kind === 'flyer' ? 'soar' : 'graze' }; ai.h = n; ai.i = 0; this.herds.push(n); this.friends.set(T.key + '#' + a.key, { key: T.key + '#' + a.key, body: this.body.key, sp: T.key, seed: a.key, young: a.young, pos: a.pos, a }); ai.showAt = this.time; ai.showN = 3; ai.gaze = 'you'; ai.look = 6; this.sing(a, 0); if (h.members.length) for (const o of h.members) if (dist(o.pos, a.pos) < 25) { o.ai.showAt = this.time + 0.4 + dist(o.pos, a.pos) / 9; o.ai.bold = sat(o.ai.bold + 0.25); } return true;
  }
  // Friends are remembered where they were left. Plain data for a save: friendList(), and restore(list).
  friendList() { return [...this.friends.values()].map(({ key, body, sp, seed, young, a, pos, from, crew, stones }) => ({ key, body, sp, seed, young, ...(from ? { from } : {}), ...(crew ? { crew } : {}), ...(stones ? { stones, pebbles: stones.length } : {}), pos: a && !a.ai.dead ? [...a.pos] : pos })); }
  restore(list) { if (Array.isArray(list)) for (const f of list) { const o = f && f.key && this.friends.get(f.key); if (f && fin(f.pos) && f.key && !(o && o.a)) this.friends.set(f.key, { ...f, a: null }); } }
  recall() {
    for (const f of this.friends.values()) {
      if (f.crew && f.a && !f.a.ai.dead && !f.a.ai.ridden && this.c.foot && this.c.alt < 30 && dist(f.a.pos, this.c.pos) > 130) { const s = this.foothold(f, this.c.pos, this.c.fast > 1 ? this.c.vel : null, 22); if (s) { Q.pocket(f, f.a); this.remove(f.a); f.a = null; f.pos = s; } } // fell far behind: it comes up again from the rear
      if (f.a && !f.a.ai.dead) { f.pos = f.a.pos; const h = f.a.ai.h; if (h.d > Math.max(500, f.a.ai.T.see * 1.4)) h.dying = true; continue; } f.a = null; if (f.body !== this.body.key || dist(f.pos, this.c.pos) > 380) continue; const T = this.kindOf(f); if (!T || T.broken) continue; for (const o of [...this.list]) if (o.key === f.seed && o.ai.T === T) this.remove(o); const d = this.dir(f.pos), r = rng(hash(f.seed, 9));
      const h = { T, C: null, key: 'friend/' + f.key, home: f.pos, centre: f.pos, up: d, members: [], r, mode: T.kind === 'flyer' ? 'soar' : 'graze', t: 1e9, next: 0, goal: null, water: null, look: 99, songT: 20, showT: 12, near: [], hunted: null, d: 0, spin: 1, dying: false, size: 0, altK: r(), night: 0.5, friend: true }; const a = this.birth(T, f.seed, f.young, d, 0, h, 0); a.friend = true; f.a = a; this.herds.push(h);
    }
  }

  // For other modules. alarm: something frightening at p. command: walk a ground animal to goal; call it again within a quarter second to keep hold of it.
  alarm(p, r = 40, seconds = 1, k = 1) { if (fin(p) && this.alarms.length < 12) this.alarms.push({ p: p.slice(), v: [0, 0, 0], R: clamp(+r || 0, 0, 1000), k: clamp(+k || 0, 0, 2), until: this.time + clamp(+seconds || 0, 0, 60) }); }
  command(a, goal, pace, o = {}) { if (!a || !a.ai || a.ai.dead || !fin(goal)) return false; a.ai.cmd = { ...o, goal, pace, t: this.time + 0.3 }; return true; }

  // ------------------------------------------------------------------ riding
  canRide(a) { return !!(a && a.ai && !a.ai.dead && a.friend && a.sp.def.ride && !a.young && (a.ai.T.group !== 'sea' || this.G.h(a.ai.up) < -a.ai.T.h * 0.6)); } // a sea animal only where it can swim
  // Steers a mount for one frame. input: {move:[right, forward], run, up, down, jump}; heading (a world vector) is optional and wins over move[0].
  ride(a, input, dt) {
    if (!a || !a.ai || a.ai.dead || !this.body || !(dt > 0)) return false; dt = Math.min(dt, 0.1); const ai = a.ai, T = ai.T, I = input || {}, m = I.move || [0, 0], x = clamp(+m[0] || 0, -1, 1), y = clamp(+m[1] || 0, -1, 1), up = ai.up, run = I.run || I.boost ? 1 : 0; ai.rode = 2; ai.ridden = true; ai.flee = ai.fear = 0; ai.visit = 0; ai.h.home = a.pos; const w = a.want; for (const k in w) if (k !== 'call' && k !== 'show') w[k] = 0; w.ridden = 1; a.lookAt = null; if (!this.c.dir) this.c.dir = up; if (I.jump) this.sing(a, 2); w.call = this.time < ai.callAt ? 1 : 0; const s = this.time - ai.showAt; w.show = s > 0 && s < 2.6 ? 1 : 0; a.glow += (1 + 0.5 * this.c.night + (w.show ? 2.2 : 0) - a.glow) * damp(4, dt);
    ai.steer = mix(ai.steer || 0, -x, damp(5, dt)); const H = fin(I.heading) ? tang(I.heading, up) : null; ai.dir = H && len(H) > 0.01 ? norm(H) : flat(rotAxis(ai.hd, up, ai.steer * 0.75), up); const full = T.run * Math.pow(a.scale, 0.3), base = y > 0 ? (run ? full : mix(T.walk, full, 0.35)) * y : 0;
    if (T.group === 'ground') { ai.pace = base; if (!base && H) ai.face = ai.dir; else if (!base && Math.abs(ai.steer) > 0.05) { ai.pace = 0; ai.face = ai.dir; ai.turning = true; } else ai.face = null; if (base && H) { // a trunk or a steep bank in the way: it finds its own line past it, as near as it can to where the rider looks
        const L = 2 + ai.r + a.speed * 0.8; if (this.risk(a, ai.dir, L)) { const side = ai.past || (angle(ai.dir, ai.hd, up) < 0 ? -1 : 1); let to = null; for (const o of [0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.15, -1.15]) { const w = rotAxis(ai.dir, up, o * side); if (!this.risk(a, w, L)) { to = w; ai.past = o * side < 0 ? -1 : 1; break; } } if (to) ai.dir = flat(to, up); } else ai.past = 0; }
      if (base) { const q = this.risk(a, ai.hd, 1 + ai.r + a.speed * 0.5); if (q >= 1) ai.pace = Math.min(ai.pace, T.walk * 0.6); } this.moveGround(a, dt); }
    else { const v = clamp((+I.up || 0) - (+I.down || 0), -1, 1); w.glide = T.kind === 'flyer' && y <= 0 && !v ? 1 : 0; if (T.group === 'sea') w.swim = 1; ai.pace = y > 0 ? base : y < 0 ? 0 : T.kind === 'flyer' ? T.walk : 0; const lo = T.group === 'sea' ? this.G.h(up) + T.h : this.roof(a, ai.hd) + 1.2 + T.h * 0.4, hi = T.group === 'sea' ? clamp(0.5 - (ai.sat ?? T.h * 0.4), -T.h * 0.6, 0) /* the saddle just clear of the water */ : lo + Math.max(220, T.alt[1] * 2); ai.wantH = clamp((v ? a.y + v * (6 + a.speed) : Math.abs(ai.hold - a.y) < 30 ? ai.hold : T.group === 'sea' ? hi : a.y), lo, Math.max(lo, hi)); if (v || ai.hold === undefined && T.group !== 'sea') ai.hold = a.y; if (v > 0 && T.group === 'sea' && a.y > hi - 1) ai.hold = undefined; ai.breach = 0; this.moveFree(a, dt); if (T.group === 'sea' && this.G.h(ai.up) > -T.h) { a.speed *= 1 - damp(6, dt); } }
    ai.q = 1; ai.acc = dt; ai.stale = ai.stale && !a.gait; this.stepPose(a, dt, false); ai.posed = true; ai.d = 0; ai.sag = null; const q = this.seat(a); if (q) { const y = dot(sub(q.p, a.pos), ai.up); ai.sat = ai.sat === undefined || Math.abs(y - ai.sat) > 1.5 ? y : mix(ai.sat, y, damp(20, dt)); ai.sag = ai.sat - y; } return true;
  }
  endRide(a) { const ai = a.ai; ai.ridden = false; ai.rode = 0; ai.steer = 0; ai.sag = null; ai.sat = undefined; ai.hold = undefined; ai.next = 0; ai.spot = null; ai.act = 'idle'; ai.actT = 4; a.want.ridden = 0; }
  // Where a rider sits, in world space, moving with the bone underneath.
  seat(a) {
    if (!a || !a.pose || !a.rt) return null; const S = a.sp.def.ride, P = a.pose; let b = S ? P.id(S.bone ?? 0) : 0; if (b === undefined || !P.R[b]) b = 0; const at = (S && S.at) || [0, (a.sp.def.height || 2) * 0.62, 0], p = a.point(b, at), m = P.R[b], w = (x, y, z) => [a.rt[0] * x + a.up[0] * y - a.f[0] * z, a.rt[1] * x + a.up[1] * y - a.f[1] * z, a.rt[2] * x + a.up[2] * y - a.f[2] * z]; const f = norm(w(-m[6], -m[7], -m[8])), u0 = w(m[3], m[4], m[5]), r = norm(cross(f, u0)); return { p: a.ai && a.ai.sag ? mad(p, a.ai.up, a.ai.sag) : p, frame: { r, u: cross(r, f), f } };
  }
}
