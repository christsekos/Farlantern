// Checks what makes single animals different, without a GPU: node tools/test-quirks.mjs
import { registerHooks } from 'node:module';
import { makeTerrain } from '../game/js/terrain.js';
import { buildSpecies } from '../game/js/creatures/kit.js';
import { World } from '../game/js/world.js';
import * as M from '../game/js/math.js';
let tick = 0; Object.defineProperty(performance, 'now', { value: () => (tick += 0.002), configurable: true, writable: true });
const legged = (k, h, l, w) => { const r = k.bone('body', null, [0, h * 0.6, 0]); k.bone('head', r, [0, h, -l]); for (const [n, x, z, ph] of [['a', -w, -l * 0.5, 0], ['b', w, -l * 0.5, 0.5], ['c', -w, l * 0.5, 0.75], ['d', w, l * 0.5, 0.25]]) { const u = k.bone('u' + n, r, [x, h * 0.6, z]), q = k.bone('l' + n, u, [x, h * 0.3, z + h * 0.16]); k.leg({ upper: u, lower: q, tip: [x, 0, z], pole: [0, 0, 1], phase: ph }); } };
globalThis.__SPECIES = [{ id: 'grazer', name: 'Test grazer', kind: 'walker', height: 2, herd: [6, 8], walk: 1.3, run: 8, voice: 'flute', curious: 0.4, shy: 0.4, nocturnal: false, companion: true, head: 'head', gait: { stride: 1.8 }, biomes: ['verdant'], pose: (p, c) => p.turn('head', c.look[1], c.look[0], 0), build: k => legged(k, 2, 1.2, 0.35) }];
registerHooks({ resolve: (s, c, next) => (s.endsWith('species/index.js') ? { url: 'data:text/javascript,export const SPECIES=globalThis.__SPECIES;', shortCircuit: true } : next(s, c)) });
const { Fauna } = await import('../game/js/fauna.js'), Q = await import('../game/js/quirks.js'), { norm, sub, mad, dist, anyPerp, dot, mul, rotAxis, len } = M;
const errors = []; console.error = (...a) => errors.push(a.map(x => String(x?.stack || x)).join(' ')); let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + t + (x !== '' ? '  (' + x + ')' : '')); };
class Zoo { constructor() { this.m = new Map(); } add(def, seed, pal) { const k = def.id + seed; if (!this.m.has(k)) this.m.set(k, { def, seed, pal, kit: buildSpecies(def, seed, pal, 0, true), height: def.height }); return this.m.get(k); } drop() {} begin() {} put() { return true; } }
const R = { zoo: new Zoo(), lights: [], setSystem: s => { for (const b of s.bodies) b.terrain = makeTerrain(b.T); } }, W = new World(R); W.load(1); const V = W.sys.bodies.find(b => b.kind === 'verdant'), D = W.findStart(V, W.sys.bodies[0], 20).d;
const stand = d => W.at(V, d, W.surface(V, d)), run = (F, c, s, each) => { for (let i = 0; i < s * 60; i++) { F.update(1 / 60, c); c.jumped = false; if (each) each(i / 60); } }, rnd = Math.random, luck = v => { Math.random = v === null ? rnd : () => v; };
// a herd with a traveller r metres from its first grown animal, which gets the given character
const scene = (r, set) => { const F = new Fauna(W, R); F.setBody(V); const c = { pos: stand(D), vel: [0, 0, 0], mode: 'foot', ship: { pos: mad(V.pos, D, V.R + 9e5), vel: [0, 0, 0], landed: false }, night: 0, pulse: null }; run(F, c, 4); const h = [...F.herds].filter(h => h.members.length > 3).sort((x, y) => x.d - y.d)[0], a = h.members.find(x => !x.young); for (const o of h.members) { Object.assign(o.ai, { ham: false, sly: false, ape: false, fear: 0, flee: 0 }); o.ai.mind = 'plain'; } h.mode = 'graze'; h.t = 1e9; const up = W.dir(V, a.pos); c.pos = stand(norm(mad(up, anyPerp(up), r / V.R))); Object.assign(a.ai, set); a.want.rest = 0; run(F, c, 1.2); return { F, c, h, a }; };
const walk = (c, to, v, dt = 1 / 60) => { const d = sub(to, c.pos), l = len(d) || 1; c.vel = mul(d, v / l); c.pos = stand(W.dir(V, mad(c.pos, d, Math.min(1, v * dt / l)))); };

console.log('\ntemperaments');
{
  const T = { group: 'ground', kind: 'walker', h: 2 }, N = {}, make = (k, t = T) => { const a = { key: k, young: false, ai: { T: t, bold: 0.5, bored: 9 } }; Q.character(a); return a.ai; }; let ham = 0, sly = 0, ape = 0; for (let i = 0; i < 6000; i++) { const q = make(i * 7919); N[q.mind] = (N[q.mind] || 0) + 1; ham += q.ham; sly += q.sly; ape += q.ape; }
  ok(Object.keys(N).length === 7 && Object.values(N).every(v => v > 300), 'seven kinds, none missing', Object.entries(N).map(([k, v]) => k + ' ' + Math.round(v / 60) + '%').join(', ')); ok(make(12345).mind === make(12345).mind && make(5).bold === make(5).bold, 'the same animal always has the same one'); ok([ham, sly, ape].every(v => v / 6000 > 0.03 && v / 6000 < 0.13), 'the odd ones are rare', [ham, sly, ape].map(v => (v / 60).toFixed(1) + '%').join(', '));
  const g = make(3, { ...T, giant: true }), s = make(3, { ...T, kind: 'swarm', group: 'swarm' }); let odd = 0; for (let i = 0; i < 2000; i++) for (const t of [{ ...T, giant: true }, { ...T, hunter: true }]) { const q = make(i, t); odd += q.ham + q.sly + q.ape; } ok(!odd && s.mind === 'plain' && !!g.mind, 'giants, hunters and swarms play no tricks');
}
{
  const { F, c, a } = scene(5, { mind: 'grumpy', temper: { fear: 1, run: 1 } }); let back = 0, k = 0; run(F, c, 6, t => { if (t > 3) { k++; const v = norm(sub(c.pos, a.pos)); if (dot(a.f, v) < -0.6) back++; } }); ok(back / k > 0.7, 'a grumpy one turns its back on you', Math.round(back / k * 100) + '%');
  const s = scene(6, { mind: 'clumsy' }); s.a.ai.trip = s.F.time + 0.65; let low = 0; run(s.F, s.c, 1.2, () => (low = Math.max(low, s.a.m.rest))); run(s.F, s.c, 2); ok(low > 0.4 && s.a.m.rest < 0.15, 'a clumsy one stumbles and gets up again', low.toFixed(2));
}
console.log('\nthe drama queen');
{
  luck(0.1); const { F, c, a } = scene(12, { mind: 'dramatic', ham: true }); a.ai.showAt = -99; let fell = 0, shut = 0, peeked = 0, t1 = 0; c.pulse = { p: c.pos, r: 0, v: 70 }; run(F, c, 1.2, () => { c.pulse.r += 70 / 60; }); c.pulse = null; ok(a.ai.odd && a.ai.odd.k === 'faint', 'a scan makes it faint'); const p = a.pos;
  run(F, c, 14, t => { if (a.flop > 0.95) fell = 1; if (a.shut > 0.9) shut = 1; if (shut && a.peek && a.shut < 0.2) peeked = 1; }); ok(fell && shut, 'it lies on its side with its eyes closed'); ok(peeked, 'and opens them for a look'); ok(dist(a.pos, p) < 0.5, 'it stays where it fell');
  const up = W.dir(V, a.pos); c.pos = stand(norm(mad(up, anyPerp(up), 20 / V.R))); run(F, c, 14, t => { if (!a.ai.odd && !t1) t1 = t; }); ok(t1 > 0 && !(a.flop > 0.01) && !(a.shut > 0.01), 'once you have left it gets up', t1.toFixed(1) + ' s');
  const s = scene(12, { mind: 'dramatic', ham: true }); s.a.ai.odd = { k: 'faint', t: s.F.time, side: 1, next: s.F.time + 5 }; run(s.F, s.c, 4); const u = W.dir(V, s.a.pos); s.c.pos = stand(norm(mad(u, anyPerp(u), 1.6 / V.R))); let ran = 0; run(s.F, s.c, 5, () => { if (s.a.ai.flee > 0) ran = 1; }); ok(ran && !s.a.ai.odd, 'found out, it jumps up and runs');
  const q = scene(12, { mind: 'dramatic', ham: true }); q.F.odds.faint = q.F.time + 99; q.a.ai.showAt = -99; q.c.pulse = { p: q.c.pos, r: 0, v: 70 }; run(q.F, q.c, 1.2, () => { q.c.pulse.r += 70 / 60; }); ok(!q.a.ai.odd, 'not twice in a row'); luck(null);
}
console.log('\nthe thief');
const loot = (F, c, a, r) => { const up = W.dir(V, a.pos), g = { p: stand(norm(mad(up, mul(anyPerp(up), -1), r / V.R))), id: 'x' + Math.random(), taken: 0 }; g.gone = () => !!g.taken; g.take = () => { g.taken = 'thief'; }; return g; };
{
  luck(0.1); const { F, c, a } = scene(6, { mind: 'nosy', sly: true }); luck(null); luck(0.1); c.loot = loot(F, c, a, 3); let far = 0; run(F, c, 6, () => { far = Math.max(far, a.carry ? dist(a.pos, c.pos) : 0); }); ok(c.loot.taken === 'thief' && a.carry, 'it takes the crystal'); c.loot = null; run(F, c, 8, () => { far = Math.max(far, dist(a.pos, c.pos)); }); ok(far > 11 && dist(a.pos, c.pos) < 40, 'it runs off, but not out of sight', far.toFixed(0) + ' m'); let t1 = 0; run(F, c, 20, t => { if (a.carry) walk(c, a.pos, 9); else if (!t1) { t1 = t; c.vel = [0, 0, 0]; } }); ok(t1 > 0 && F.odds.things.length === 1 && dist(F.odds.things[0].p, c.pos) < 12, 'caught, it drops it near you', t1.toFixed(1) + ' s');
  const s = scene(6, { mind: 'nosy', sly: true }); s.c.loot = loot(s.F, s.c, s.a, 3); run(s.F, s.c, 6); s.c.loot = null; const had = !!s.a.carry; s.F.befriend(s.a); run(s.F, s.c, 1); ok(had && !s.a.carry && s.F.odds.things.length === 1 && s.a.friend, 'light in return for the crystal: a fair trade');
  const l = scene(6, { mind: 'nosy', sly: true }); l.c.loot = loot(l.F, l.c, l.a, 3); run(l.F, l.c, 4); l.c.loot = null; run(l.F, l.c, 42); ok(!l.a.ai.odd && !l.a.carry && l.F.odds.things.length === 1, 'left alone, it gets bored and leaves it');
  const q = scene(6, { mind: 'nosy', sly: true }); q.c.loot = loot(q.F, q.c, q.a, 14); run(q.F, q.c, 0.4); const on = !!q.a.ai.odd; q.c.loot.taken = 'you'; run(q.F, q.c, 1); ok(on && !q.a.ai.odd && !q.a.carry, 'if you are quicker, it gives up'); luck(0.9); const w = scene(6, { mind: 'nosy', sly: true }); w.c.loot = loot(w.F, w.c, w.a, 3); run(w.F, w.c, 5); ok(!w.a.ai.odd, 'most crystals are left alone'); luck(null);
}
console.log('\nthe copycat');
{
  const { F, c, a, h } = scene(6, { ape: true }); let hi = 0; c.jumped = true; run(F, c, 2.5, () => (hi = Math.max(hi, a.lift || 0))); ok(hi > 0.1 && !a.lift, 'you jump, it jumps', hi.toFixed(2) + ' m'); ok(!h.members.some(o => o !== a && o.hop), 'only the one'); const f0 = anyPerp(W.dir(V, c.pos)), up = W.dir(V, c.pos); let turned = 0, last = a.f; run(F, c, 9, t => { c.face = rotAxis(f0, up, Math.min(t, 2.2) * 3); turned += Math.acos(M.clamp(dot(a.f, last), -1, 1)); last = a.f; }); ok(turned > 3, 'you spin, it spins', turned.toFixed(1) + ' rad'); c.face = null; run(F, c, 11); ok(!a.ai.odd, 'then it goes back to its day');
  const s = scene(6, {}); s.c.jumped = true; run(s.F, s.c, 2); ok(!s.h.members.some(o => o.hop || o.ai.odd), 'the others take no notice'); s.a.ai.ape = true; const g = anyPerp(W.dir(V, s.c.pos)); run(s.F, s.c, 6, t => { s.c.face = rotAxis(g, W.dir(V, s.c.pos), 0.5 * Math.sin(t)); }); ok(!s.a.ai.odd, 'looking around is not spinning');
}
console.log('\nthe pebble collector');
{
  const { F, c, a } = scene(4, {}); F.befriend(a); F.invite(a); run(F, c, 1); a.ai.peb = { at: F.time }; let held = 0, close = 99; run(F, c, 25, () => { if (a.carry) { held = 1; close = Math.min(close, dist(a.pos, c.pos)); } }); ok(held && a.carry && a.carry.kind === 'pebble', 'it finds a stone and keeps it'); ok(close < 4.5, 'and shows it to you first', close.toFixed(1) + ' m');
  const up = W.dir(V, c.pos), at = i => stand(norm(mad(up, anyPerp(up), (9 + i * 0.3) / V.R))); c.shelf = at; run(F, c, 25); ok(!a.carry && F.crew.stones?.length === 1, 'by the ship it puts it away'); const L = JSON.parse(JSON.stringify(F.friendList())); ok(L[0].stones.length === 1, 'the collection is saved'); a.carry = { kind: 'pebble', seed: 5 }; F.aboard(); ok(F.crew.stones.length === 2, 'what it holds when it goes aboard comes along'); const G = new Fauna(W, R); G.setBody(V); G.restore(L); ok(G.crew.stones.length === 1, 'and it is there again after loading');
  const s = scene(4, {}); s.F.befriend(s.a); run(s.F, s.c, 60); ok(!s.a.carry, 'other friends do not collect');
}
ok(!errors.length, 'no errors', errors.slice(0, 2).join('\n').slice(0, 700)); console.log(`\n${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
