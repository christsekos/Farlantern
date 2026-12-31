// What makes one animal different from the next: a temperament for each, and a few rare habits.
//
// The owner's rule: these moments stay rare and the game never explains them. No tips, labels or messages here.
// A temperament comes from the animal's own seed, so the same one is found again with the same character.
// ai.mind: its temperament. ai.ham: may play dead when scanned. ai.sly: may run off with a crystal. ai.ape: copies the traveller.
// ai.odd: what it is up to right now, {k: 'faint' | 'thief' | 'ape', ...}. A companion's pebbles are kept on its friend record.
import { TAU, rng, hash, clamp, sub, mul, mad, dot, cross, anyPerp, rotAxis, len, dist, norm, flat } from './math.js';

export const RARE = { faint: { chance: 0.6, wait: 200 }, theft: { chance: 0.35, wait: 360 }, pebble: [150, 420], shelf: 24 };
const SHARE = [['brave', 0.13], ['clumsy', 0.11], ['nosy', 0.14], ['lazy', 0.12], ['dramatic', 0.1], ['grumpy', 0.09]]; // the rest are plain
// fear: how fast it builds up. run: how long it keeps running.
const TEMPER = { plain: { fear: 1, run: 1 }, brave: { fear: 0.65, run: 0.65 }, clumsy: { fear: 1, run: 1 }, nosy: { fear: 0.85, run: 0.85 }, lazy: { fear: 0.8, run: 0.7 }, dramatic: { fear: 1.4, run: 1.4 }, grumpy: { fear: 0.8, run: 0.8 } };
const level = (v, up) => mad(v, up, -dot(v, up)), between = (a, b) => a + (b - a) * Math.random();

export const begin = () => ({ faint: 0, theft: 0, dice: new Map(), things: [] });
export function character(a) {
  const ai = a.ai, T = ai.T, r = rng(hash(a.key, 4711)); let q = r(), mind = 'plain'; for (const [m, p] of SHARE) { if (q < p) { mind = m; break; } q -= p; } const x = r(), y = r(), land = T.group === 'ground' && !T.giant && !T.hunter;
  if (T.kind === 'swarm' || T.hunter && mind !== 'brave') mind = 'plain'; ai.mind = mind; ai.temper = TEMPER[mind]; ai.ham = land && mind === 'dramatic' && x < 0.7; ai.sly = land && !a.young && mind === 'nosy' && x < 0.7 && T.h < 4; ai.ape = land && !ai.sly && !ai.ham && mind !== 'grumpy' && mind !== 'lazy' && y < 0.13;
  if (mind === 'brave') ai.bold = clamp(ai.bold + 0.3, 0, 1); else if (mind === 'nosy') ai.bold = clamp(ai.bold + 0.15, 0, 1); else if (mind === 'dramatic') ai.bold = clamp(ai.bold - 0.2, 0, 1); else if (mind === 'grumpy') ai.bored = 1e9; // never comes to say hello
}

// Turning on the spot, counted up from the way the traveller faces: c.spun is 1 or -1 in the frame a full turn is done.
export function watch(c, x, dt) {
  c.jumped = !!x.jumped; c.spun = 0; c.loot = x.loot || null; c.shelf = x.shelf || null; const f = x.face; if (!f || !c.foot) { c.face0 = null; c.spin = 0; return; }
  if (c.face0) { const w = Math.atan2(dot(cross(c.face0, f), c.up), dot(c.face0, f)); if (Math.abs(w) > 1.5 * dt && Math.abs(w) < 1) c.spin = (c.spin || 0) * (w * c.spin < 0 ? 0 : 1) + w; else c.spin = (c.spin || 0) * Math.exp(-2.5 * dt); if (Math.abs(c.spin) > 5.4) { c.spun = Math.sign(c.spin); c.spin = 0; } } c.face0 = f;
}

const over = (F, a) => { const ai = a.ai; ai.odd = null; ai.spot = null; ai.act = 'idle'; ai.actT = 1; a.peek = 0; };
// Whatever it carries lands on the ground in front of it.
export function letGo(F, a) { const c = a.carry; if (!c) return; a.carry = null; if (c.kind !== 'crystal') return; const d = F.dir(mad(a.pos, a.f, 0.5 + a.ai.r)); F.odds.things.push({ ...c, d, p: F.at(d, F.G.raw(d)), h: Math.random() * TAU }); if (F.odds.things.length > 6) F.odds.things.shift(); }
// Where the mouth is, for things held in it. A species may say so itself: mouth: { bone, at }.
export function mouth(a) { const D = a.sp.def, P = a.pose; if (D.mouth) return a.point(D.mouth.bone, D.mouth.at); const n = ['jaw', 'head'].find(k => P.id(k) !== undefined) || D.head, i = P.id(n); if (i === undefined) return mad(a.pos, a.up, a.ai.T.h * a.scale * 0.6); const at = P.b[i].at, h = D.height || 2; return a.point(n, [at[0], at[1] - 0.02 * h, at[2] - 0.1 * h]); }

// Called at every thought of an animal on the ground, before anything else. True: it has made up its mind.
export function think(F, a, h, slow, fast) {
  const { c } = F, ai = a.ai, T = ai.T, t = F.time, w = a.want, up = ai.up, pv = level(sub(a.pos, c.pos), up), pd = len(pv) || 1e-3, O = F.odds, foot = c.foot && !c.riding, dark = c.menace && dist(c.menace, a.pos) < 60, other = c.threats.some(q => !q.me && dist(q.p, a.pos) < q.R);
  if (t < ai.trip) { w.rest = 0.8; ai.pace = 0; return true; }
  if (!ai.odd) {
    const calm = foot && !dark && !other && ai.flee <= 0 && a.m.rest < 0.4 && h.mode !== 'rest' && !ai.cmd && !h.dying;
    if (calm && ai.ham && !a.friend && c.pulse && ai.showAt === t && pd < 38 && t > O.faint) { O.faint = t + RARE.faint.wait * (Math.random() < RARE.faint.chance ? 1 : 0.2); if (O.faint - t > RARE.faint.wait * 0.5) { ai.odd = { k: 'faint', t, side: ai.side, next: t + between(4.5, 6.5) }; ai.showAt = -9; F.sing(a, 0, 0.7); } }
    else if (calm && ai.sly && !a.friend && c.loot && t > O.theft && worth(F, a, pd, fast)) { O.theft = t + RARE.theft.wait; ai.odd = { k: 'thief', t, loot: c.loot }; ai.visit = 0; }
    if (!ai.odd) return temper(F, a, h, pv, pd, slow, foot);
  }
  const o = ai.odd; if (o.k === 'faint') return faint(F, a, o, pv, pd, foot, other || dark); if (o.k === 'thief') return steal(F, a, o, pv, pd, slow, fast, foot, other || dark); return copy(F, a, o, pv, pd, foot, other || dark);
}

// Small everyday differences. True only when they decide for the animal.
function temper(F, a, h, pv, pd, slow, foot) {
  const ai = a.ai, w = a.want, t = F.time;
  if (ai.mind === 'clumsy' && ai.d < 90 && a.speed > 0.3 && a.r() < (a.speed > ai.T.walk * 1.6 ? 0.03 : 0.004)) { ai.trip = t + 0.65; w.rest = 0.8; return true; }
  if (ai.flee > 0 || a.friend || ai.visit || a === F.c.focus || h.mode === 'rest') return false;
  if (ai.mind === 'grumpy' && foot && pd < 7 + ai.r && pd > 1.2 + ai.r) { ai.face = mul(pv, 1 / pd); a.lookAt = null; ai.gaze = null; w.alert = 0.25; if (t > (ai.huff || 0)) { if (ai.huff) F.sing(a, 0, 0.5); ai.huff = t + 5 + ai.k * 6; } return true; } // turns its back on you
  if (ai.mind === 'lazy' && h.mode === 'graze' && !(foot && pd < 5 + ai.r) && Math.sin(t * 0.045 + ai.ph) > 0.1) { w.rest = 1; a.lookAt = null; return true; } // lies down while the others eat
  return false;
}

function faint(F, a, o, pv, pd, foot, danger) {
  const ai = a.ai, t = F.time, age = t - o.t; ai.pace = 0; ai.fear = 0; ai.visit = 0; a.lookAt = null;
  if (o.up) { a.want.alert = 0.6; a.lookAt = F.c.eye; if (t < o.up) return true; if (o.caught) { ai.from = F.c.pos; ai.flee = 2.6; F.sing(a, 0, 0.6); } else ai.showAt = t; over(F, a); return !o.caught; }
  const rise = caught => { o.up = t + 1.1; o.caught = caught; a.peek = 0; };
  if (danger) { ai.flee = 0; rise(true); return true; } ai.flee = 0; if (a.friend || !foot || age > 45 || pd > 30) { rise(false); return true; }
  if (age > 3.5 && pd < 1.9 + ai.r) { if (!o.near) o.near = t; a.peek = 1; a.lookAt = F.c.eye; if (t - o.near > 1.4) rise(a !== F.c.focus); if (a === F.c.focus) o.near = t; return true; } o.near = 0; // found out
  if (a === F.c.focus) { a.peek = 1; a.lookAt = F.c.eye; return true; }
  if (t > o.next) { a.peek = 1; a.lookAt = F.c.eye; if (t > o.next + 1.2) { a.peek = 0; o.next = t + between(3.5, 7); if (pd > 13) rise(false); } } // one look: still there?
  return true;
}

// Is this crystal worth the trouble, and can it be there first?
function worth(F, a, pd, fast) {
  const L = F.c.loot, O = F.odds, d = dist(a.pos, L.p), q = dist(F.c.pos, L.p); if (d > 34 || q < 3.6 || F.c.speed > 5.5 || L.gone() || d / dash(fast) > q / 4.5 + 1.2) return false;
  if (!O.dice.has(L.id)) { if (O.dice.size > 200) O.dice.clear(); O.dice.set(L.id, Math.random() < RARE.theft.chance); } return O.dice.get(L.id);
}
const dash = fast => clamp(fast * 0.8, 2.5, 6.4);
function steal(F, a, o, pv, pd, slow, fast, foot, danger) {
  const ai = a.ai, up = ai.up, t = F.time, w = a.want; ai.flee = ai.fear = 0; ai.visit = 0; const run = (v, pace) => { ai.dir = F.heading(a, v, 1.2 + ai.r + Math.max(a.speed, pace) * 0.9); ai.pace = pace; };
  if (!a.carry) {
    if (danger || !foot || o.loot.gone() || t - o.t > 12) { over(F, a); return false; } a.lookAt = o.loot.p;
    if (F.go(a, o.loot.p, dash(fast), 0.7 + ai.r)) { ai.pace = 0; o.loot.take(); a.carry = { kind: 'crystal', s: clamp(ai.T.h * a.scale * 0.22, 0.2, 0.42) }; o.t = t; o.stop = t + 0.4; F.sing(a, 0, 0.5); } else run(ai.dir, ai.pace); return true;
  }
  if (a.friend) { letGo(F, a); ai.showAt = t; over(F, a); return false; } // a fair trade
  if (a === F.c.focus) { ai.face = mul(pv, -1 / pd); w.alert = 0.5; a.lookAt = F.c.eye; return true; }
  if (danger || !foot || t - o.t > 38 || pd > 80 || pd < 1.9 + ai.r && t > o.stop) { const caught = pd < 1.9 + ai.r; letGo(F, a); over(F, a); if (caught || danger) { ai.from = F.c.pos; ai.flee = 3; F.sing(a, 0, 0.6); } return false; }
  if (t < o.stop) return true; if (pd < 8.5) o.far = false; else if (pd > 15) { if (!o.far) { o.far = true; ai.showAt = t; if (a.r() < 0.6) F.sing(a, 0, 0.6); } } // far enough: turns round and shows it to you
  if (o.far) { ai.face = mul(pv, -1 / pd); a.lookAt = F.c.eye; w.alert = 0.5; return true; } const s = cross(up, mul(pv, 1 / pd)); run(flat(mad(mul(pv, 1 / pd), s, 0.7 * Math.sin((t - o.t) * 1.1 + ai.ph)), up), dash(fast)); a.lookAt = null; return true;
}

function copy(F, a, o, pv, pd, foot, danger) {
  const ai = a.ai, { c } = F, t = F.time; if (danger || !foot || pd > 24 || t > o.end || ai.flee > 0) { over(F, a); return false; } a.lookAt = c.eye; a.want.alert = 0.45; ai.pace = 0;
  if (o.spin) { if (t < o.spin.end) { ai.face = rotAxis(ai.hd, ai.up, o.spin.s * 1.5); a.lookAt = null; } else { o.spin = null; ai.trip = t + 0.8; } return true; } // and now it is dizzy
  ai.face = mul(pv, -1 / pd); const q = o.todo[0]; if (q && t > q.t) { o.todo.shift(); if (q.k === 'hop') a.hop = { t: 0, T: between(0.42, 0.6), h: clamp(ai.T.h * a.scale * between(0.16, 0.34), 0.12, 0.8), tilt: between(-0.22, 0.22) }; else o.spin = { s: q.s, end: t + between(0.6, 1.2) * TAU / Math.max(0.8, ai.T.spin * 0.51) }; o.end = t + 9; } return true;
}
// The traveller's jumps and turns last one frame and thoughts come less often, so they are noted here, every frame. One copycat at a time.
export function note(F) {
  const { c } = F, O = F.odds; if (!c.jumped && !c.spun || !c.foot || c.riding) return; let a = O.ape; if (!a || a.ai.dead || !a.ai.odd || a.ai.odd.k !== 'ape') { a = null; for (const q of F.list) { const i = q.ai; if (i.ape && !i.odd && !i.cmd && i.d < 16 && i.flee <= 0 && q.m.rest < 0.4 && i.h.mode !== 'rest' && (!a || i.d < a.ai.d)) a = q; } if (!a) return; O.ape = a; a.ai.odd = { k: 'ape', t: F.time, end: F.time + 7, todo: [] }; a.ai.visit = 0; a.ai.next = 0; }
  const o = a.ai.odd; if (o.todo.length < 2) o.todo.push({ ...(c.jumped ? { k: 'hop' } : { k: 'spin', s: c.spun }), t: F.time + between(0.45, 0.95) });
}

// Falling over, getting up and hopping, every frame. The whole body tips over stiffly; Animal.write() does the drawing.
export function body(a, dt) {
  const o = a.ai.odd, down = o && o.k === 'faint' && !o.up; if (down || a.flop > 0) { if (!a.flopV) a.flopV = 0; if (down) { a.flopSide = o.side; a.flopV += (0.5 + (a.flop || 0) * 9) * dt * 2.2; a.flop = (a.flop || 0) + a.flopV * dt; if (a.flop > 1) { a.flop = 1; a.flopV = a.flopV > 0.6 ? -a.flopV * 0.22 : 0; } } else { a.flopV = 0; a.flop = Math.max(0, a.flop - dt * (0.5 + 1.6 * a.flop)); } }
  a.shut = down && !a.peek && a.flop > 0.6 ? Math.min(1, (a.shut || 0) + dt * 7) : Math.max(0, (a.shut || 0) - dt * 6);
  const q = a.hop; if (q) { q.t += dt; const x = q.t / q.T; if (x >= 1) { a.hop = null; a.lift = a.tip = 0; } else { a.lift = q.h * 4 * x * (1 - x); a.tip = q.tilt * Math.sin(x * Math.PI); } }
}

// ---- a companion and its pebbles. f: the friend record; f.pebbles is how many it has put away. True when busy.
export function pebble(F, a, pv, pd, slow, fast) {
  const { c } = F, ai = a.ai, t = F.time, f = F.crew, w = a.want; if (!f || f.a !== a || !c.foot || c.riding) return false; let q = ai.peb; if (!q) q = ai.peb = { at: t + between(...RARE.pebble) }; const full = (f.pebbles || 0) >= RARE.shelf;
  if (c.menace && dist(c.menace, c.pos) < 60) { if (q.k) { q.k = null; q.at = t + 20; } return false; }
  if (!q.k) {
    if (a.carry) { if (c.shelf && dist(c.shelf(0), a.pos) < 70 && c.speed < 4) { q.k = 'stow'; q.t = t; } else return false; }
    else { if (t < q.at || full || pd > 14 || c.speed > 3) return false; const e = rotAxis(anyPerp(ai.up), ai.up, Math.random() * TAU), d = F.dir(mad(c.pos, e, between(5, 9))), g = F.G.h(d); if (g < ai.T.minH + 0.3 || Math.abs(g - c.gh) > 3) { q.at = t + 2; return false; } q.k = 'seek'; q.t = t; q.p = F.at(d, g); }
  }
  const stop = 1.5 + ai.r + ai.T.h * a.scale * 0.3;
  if (t - q.t > 22) { q.k = null; q.at = t + 40; return false; }
  if (q.k === 'seek') { if (pd > 26) { q.k = null; q.at = t + 30; return false; } if (F.go(a, q.p, slow * 2, 0.5 + ai.r)) { a.lookAt = null; w.feed = 1; q.dig ||= t; if (t - q.dig > 2) { a.carry = { kind: 'pebble', seed: Math.floor(Math.random() * 1e6) }; q.k = 'bring'; q.t = t; q.dig = 0; q.shown = 0; } } return true; }
  if (q.k === 'bring') { if (!q.shown && pd > stop) { F.go(a, c.pos, Math.min(fast, Math.max(slow * 2.4, c.speed * 1.2)), stop * 0.9); return true; } if (!q.shown) { q.shown = t; ai.showAt = t; F.sing(a, 0); } ai.pace = 0; ai.face = mul(pv, -1 / pd); a.lookAt = c.eye; w.alert = 0.4; if (t - q.shown > 3.2) { q.k = null; } return true; } // look what I found
  if (!c.shelf) { q.k = null; return false; } const s = c.shelf(f.pebbles || 0); if (F.go(a, s, slow * 1.8, 0.45 + ai.r)) { ai.pace = 0; w.feed = 1; a.lookAt = null; q.dig ||= t; if (t - q.dig > 1.1) { f.stones = [...(f.stones || []), a.carry.seed].slice(-RARE.shelf); f.pebbles = f.stones.length; a.carry = null; q.k = null; q.dig = 0; q.at = t + between(...RARE.pebble); ai.showAt = t; } } return true;
}
// Going aboard or being left out of sight: what is in the mouth is not lost.
export function pocket(f, a) { if (f && a && a.carry && a.carry.kind === 'pebble') { f.stones = [...(f.stones || []), a.carry.seed].slice(-RARE.shelf); f.pebbles = f.stones.length; a.carry = null; } }
