// Stillness: node tools/test-flame-glacial.mjs
import { flame } from './flame-kit.mjs'; import { STILL } from '../game/js/flames/glacial.js'; import { Player, altitude } from '../game/js/player.js';
const { ok, head, meet, done, still, M, home, W, R, st } = await flame('glacial'), { mad, mul, dot, dist, sub, len, norm } = M;
const put = (e, p) => { const d = W.dir(home, p); e.pos = W.at(home, d, W.surface(home, d)); }, turn = (p, e) => { p.A.strike('turn', p.pos, p.f); return p.A.land(e, 5); };
head('A blow turned back');
{
  const p = meet({ foes: 4 }), A = p.A, l = p.light; put(p.foes[3], mad(p.pos, p.f, 20)); ok(turn(p, p.foes[0]) === 'turn' && p.light >= l, 'costs nothing'); ok(p.foes.slice(0, 3).every(e => e.state !== 'circle'), 'stops the foes near'); ok(p.foes[3].state === 'circle', 'but not one 20 m away'); const at = p.foes[1].pos; p.run(1.5, still); ok(p.foes[1].state === 'stun' && dist(at, p.foes[1].pos) < 1, 'for about two seconds'); p.run(0.6, still); ok(p.foes[1].state !== 'stun', 'then they wake'); ok(A.taught['use.glacial'] === 1 && !A.q.glacial.panes.length, 'it counts as used, and no step appears in a fight');
}
{ const p = meet({ warden: true }), w = p.foes[0]; turn(p, w); let t = 0; while (w.state === 'stun' && t < 9) { p.frame(1 / 60, still); t += 1 / 60; } ok(Math.abs(t - STILL.warden) < 0.15, 'a warden stands still for 4.2 seconds', t.toFixed(1) + ' s'); const q = meet({ warden: true, flames: [] }), v = q.foes[0]; turn(q, v); t = 0; while (v.state === 'stun' && t < 9) { q.frame(1 / 60, still); t += 1 / 60; } ok(Math.abs(t - 3) < 0.15, 'and for 3 without the flame', t.toFixed(1) + ' s'); }
{ const p = meet({ foes: 2 }), w = p.A.spawn('warden', W.dir(home, mad(p.pos, p.f, 9)), { siege: true }); w.state = 'circle'; w.dissolve = 0; w.ready = 1e9; turn(p, p.foes[0]); ok(w.state === 'circle', 'a blow of somebody else does not stop a warden'); }
head('The step of light');
// the real body and the real rules together, the way game.js joins them
const both = (d = st.d, f = st.f) => { const p = meet(), P = new Player(W, R); P.place(home, d, f); p.A.hold = null; p.A.list.length = 0; for (const L of home.lanterns) L.lit = true; const step = (keys, dt = 1 / 60) => { P.powers = p.A.limbs; P.events.length = 0; P.update(dt, { move: [0, 0], look: [0, 0], up: 0, down: 0, roll: 0, ...keys }); p.pos = P.pos; p.A.update(dt, { pos: P.pos, vel: P.vel, f: P.f, mode: 'foot', night: 0, awake: true, light: 150, lit: 5, setting: 'full', flames: ['glacial'], did: P.events }); }; return { p, P, A: p.A, step }; };
{
  const { P, A, step } = both(); for (let i = 0; i < 30; i++) step({}); ok(!A.hot, 'nothing hostile is near'); A.strike('turn', P.pos, P.f); const q = A.q.glacial; ok(q.panes.length === 1, 'one lies before the feet'); const o = q.panes[0], a = P.pos; let on = 0, top = -1e9; const g = altitude(home, a); for (let i = 0; i < 40; i++) { step({ move: [0, 1] }); if (P.onPane) { on++; } } ok(on > 5, 'one can walk onto it', on + ' slices'); for (let i = 0; i < 330; i++) step({}); ok(!q.panes.length && !P.onPane, 'and it goes after six seconds'); for (let k = 0; k < 5; k++) { A.strike('turn', P.pos, P.f); for (let i = 0; i < 46; i++) step({}); } ok(q.panes.length === STILL.most, 'three at most');
}
for (const [what, fall] of [['a jump', 0], ['a fall', -9]]) {
  const { P, A, step } = both(); step({}); step({}); P.pos = mad(P.pos, P.up, 30); P.vel = mul(P.up, fall); P.grounded = false; P.mode = 'air'; step({}); A.strike('turn', P.pos, P.f); const y = altitude(home, P.pos); let on = false; for (let i = 0; i < 40; i++) { step({}); on ||= P.onPane && P.grounded; } ok(on && y - altitude(home, P.pos) < 3.5, `it catches ${what}`, (y - altitude(home, P.pos)).toFixed(1) + ' m lower');
}
{ // a stair up into the air, one after another
  const { P, A, step } = both(); for (let i = 0; i < 20; i++) step({}); const y = altitude(home, P.pos); let high = 0; for (let k = 0; k < 8; k++) { A.strike('turn', P.pos, P.f); for (let i = 0; i < 46; i++) step({ move: [0, i < 26 ? 0.65 : 0] }); high = Math.max(high, altitude(home, P.pos) - W.surface(home, W.dir(home, P.pos))); } ok(high > 0.2, 'one after another they carry', high.toFixed(1) + ' m above the ground');
}
{ // over deep water, and over lava
  const rnd = M.rng(4); let d = null; for (let i = 0; i < 60000 && !d; i++) { const q = rnd.dir(); if (W.height(home, q) < -4) d = q; } const sea = home.sea; for (const kind of [1, 2]) { home.sea = kind; const { P, A, step } = both(d); P.pos = W.at(home, d, 2.5); P.vel = [0, 0, 0]; P.grounded = false; P.mode = 'air'; step({}); A.strike('turn', P.pos, P.f); let hurt = false, on = 0; for (let i = 0; i < 200; i++) { step({}); hurt ||= P.events.includes('scorch'); on += P.onPane && P.grounded; } ok(on > 120 && !hurt && altitude(home, P.pos) > 0, kind === 1 ? 'it holds over deep water' : 'and over lava, unburnt', `${(on / 60).toFixed(1)} s`); } home.sea = sea;
}
done();
