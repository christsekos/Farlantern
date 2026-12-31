// Driftlight: node tools/test-flame-lumen.mjs
import { flame } from './flame-kit.mjs'; import { DRIFT } from '../game/js/flames/lumen.js';
const { ok, head, meet, done, still, begin, M, home, W } = await flame('lumen'), { dist, mad, len, sub } = M;
const chain = p => { for (let i = 0; i < 3; i++) { p.A.strike('sweep', p.pos, p.f); p.run(0.36, still); } };
head('In a fight');
{
  const p = meet({ foes: 1, r: 30 }), A = p.A; ok(A.hot, 'a fight is on'); chain(p); ok(A.motes.length === 1, 'the third sweep leaves one light'); const q = A.motes[0], d = dist(q.p, p.pos); ok(d > 2 && d < 5, 'a step ahead', d.toFixed(1) + ' m'); const l = p.light; p.run(1, still); ok(p.light === l, 'it has to be fetched'); p.put(W.at(home, W.dir(home, q.p), W.surface(home, W.dir(home, q.p)))); p.run(0.2, still); ok(p.light === l + DRIFT.gain && !A.motes.length, 'and gives five', p.light - l + '');
  let n = 0, most = 0; for (let i = 0; i < 12; i++) { const b = A.motes.length; chain(p); if (A.motes.length > b) n++; most = Math.max(most, A.motes.length); } ok(n <= 4 && most <= 2, 'at most one in four seconds', `${n} in 14 s, ${most} at once`); ok(!A.q.lumen.lights.length, 'none drift about during a fight'); ok(A.taught['use.lumen'] === 1, 'it counts as used');
}
head('In peace');
{
  const p = meet(), A = p.A; A.hold = null; A.list.length = 0; for (const L of home.lanterns) L.lit = true; p.awake = true; const l = p.light, D = A.q.lumen; ok(!A.hot, 'no fight'); chain(p); ok(D.lights.length === 3, 'a few come free'); for (let i = 0; i < 4; i++) chain(p); ok(D.lights.length <= DRIFT.most, 'never more than six', D.lights.length + ''); ok(p.light === l && !A.motes.length, 'they give no light to live on');
  let far = 0, low = 9, jump = 0, was = null; p.run(6, q => { const L = D.lights; for (const o of L) { far = Math.max(far, dist(o.p, q.pos)); low = Math.min(low, len(sub(o.p, home.pos)) - home.R - W.surface(home, W.dir(home, o.p))); } if (was) for (const o of L) { const b = was.get(o); if (b) jump = Math.max(jump, dist(b, o.p)); } was = new Map(L.map(o => [o, [...o.p]])); return { move: M.mul(q.f, 9) }; }); ok(far < 14, 'they keep up with somebody who runs', far.toFixed(1) + ' m at most'); ok(low > 0.45, 'stay above the ground', low.toFixed(2) + ' m'); ok(jump < 0.6, 'and never jump', jump.toFixed(2) + ' m a frame'); p.run(24, still); ok(!D.lights.length, 'after a while they go out');
}
done();
