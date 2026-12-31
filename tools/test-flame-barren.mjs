// Hollow step: node tools/test-flame-barren.mjs
import { flame } from './flame-kit.mjs'; import { Player, altitude } from '../game/js/player.js';
const { ok, head, meet, done, still, M, home, W, R, st } = await flame('barren'), { mad, mul, dot, len } = M;
const I = o => ({ move: [0, 0], look: [0, 0], up: 0, down: 0, roll: 0, ...o });
// the real body and the real rules together, the way game.js joins them
const both = () => { const p = meet(), P = new Player(W, R); P.place(home, st.d, st.f); p.A.hold = null; p.A.list.length = 0; for (const L of home.lanterns) L.lit = true; const step = (keys, dt = 1 / 60) => { P.powers = p.A.limbs; P.events.length = 0; P.update(dt, I(keys)); p.pos = P.pos; p.A.update(dt, { pos: P.pos, vel: P.vel, f: P.f, mode: 'foot', night: 0, awake: true, light: 150, lit: 5, setting: 'full', flames: ['barren'], did: P.events }); }; return { p, P, A: p.A, step }; };
head('The step');
{
  const { P, A, step } = both(), q = () => A.q.barren, g = altitude(home, P.pos); step({}); step({}); let top = 0, n = 0; for (let k = 0; k < 150; k++) { step({ jump: k === 0 || k === 24 || k === 40, up: k < 3 || k >= 24 && k < 27 ? 1 : 0 }); if (P.events.includes('hop')) n++; top = Math.max(top, altitude(home, P.pos) - g); if (k === 26) { ok(q().steps.length === 1, 'a pane of light opens under the boot'); const s = q().steps[0], d = len(M.sub(s.p, P.pos)); ok(d < 1.6, 'where the boot was', d.toFixed(2) + ' m away'); } } ok(n === 1, 'one step in the air, not two'); ok(top > 4.5 && top < 8.5, 'and it carries over what crawls below', top.toFixed(1) + ' m high'); ok(!q().steps.length, 'then the pane is gone'); ok(A.taught['use.barren'] === 1, 'it counts as used');
}
head('The glide');
for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
  const { P, A, step } = both(), q = () => A.q.barren; step({}, dt); P.pos = mad(P.pos, P.up, 45); P.grounded = false; P.mode = 'air'; P.jetOff = true; let v = 0, w = 0, early = 0; for (let t = 0; t < 3; t += dt) { P.fuel = 0; step({ up: 1 }, dt); v = -dot(P.vel, P.up); w = q().wing; if (t < 0.2) early = Math.max(early, w); } ok(v < 2.7 && w > 0.9 && early < 0.3, `feathers open once one sinks slowly, ${(1 / dt).toFixed(0)} frames a second`, `${v.toFixed(1)} m/s, ${w.toFixed(2)}`); let m = 0; for (let t = 0; t < 1.2; t += dt) { P.fuel = 0; step({}, dt); m = q().wing; } ok(m < 0.12, 'and close when one lets go', m.toFixed(2));
}
{ const { P, A, step } = both(); step({}); P.pos = mad(P.pos, P.up, 60); P.grounded = false; P.mode = 'air'; let w = 0; for (let k = 0; k < 120; k++) { step({}); w = Math.max(w, A.q.barren.wing); } ok(w < 0.05, 'an ordinary fall has none'); }
{ const { A, step } = both(); let w = 0; for (let k = 0; k < 240; k++) { step({ move: [0, 1], run: true }); w = Math.max(w, A.q.barren.wing); } ok(w < 0.05, 'nor has running downhill'); }
done();
