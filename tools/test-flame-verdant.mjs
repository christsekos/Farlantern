// Rootlight: node tools/test-flame-verdant.mjs
import { flame } from './flame-kit.mjs'; import { ROOT } from '../game/js/flames/verdant.js';
const { ok, head, meet, done, still, M, home, W } = await flame('verdant'), { mad, dist, norm, sub, len } = M;
const put = (e, p) => { const d = W.dir(home, p); e.pos = W.at(home, d, W.surface(home, d)); }, quiet = lit => { const p = meet(); p.A.hold = null; p.A.list.length = 0; home.lanterns.forEach((L, i) => (L.lit = i < lit)); p.frame(1 / 60, still); return p; };
head('In a fight');
{
  const p = meet({ foes: 5 }), A = p.A, q = A.q.verdant; put(p.foes[3], mad(p.pos, p.f, 18)); put(p.foes[4], mad(p.pos, p.f, 30)); const l = p.light, hp = p.foes.map(e => e.hp); A.scanned(p.pos); ok(p.foes.slice(0, 4).every(e => e.state === 'stun'), 'it holds every foe within 22 m'); ok(p.foes[4].state === 'circle', 'but not one 30 m away'); ok(p.light === l && p.foes.every((e, i) => e.hp === hp[i]), 'it costs nothing and hurts nobody'); ok(q.holds.length === 4 && q.webs.length === 1, 'vines on each of them');
  p.run(0.5, still); /* the stones of the lantern push it aside first */ const at = p.foes[3].pos; p.run(1.8, still); ok(p.foes[3].state === 'stun' && dist(at, p.foes[3].pos) < 1, 'for 2.5 seconds', `${p.foes[3].state}, moved ${dist(at, p.foes[3].pos).toFixed(2)} m`); p.run(0.5, still); ok(p.foes.slice(0, 4).every(e => e.state !== 'stun') && !q.holds.length, 'then they tear loose'); A.scanned(p.pos); ok(!q.holds.length, 'not again at once'); p.run(ROOT.rest - 2.7, still); p.foes.forEach(e => e.state === 'circle' && put(e, mad(p.pos, p.f, 8))); A.scanned(p.pos); ok(q.holds.length > 0, 'but again after 14 seconds'); ok(A.taught['use.verdant'] === 1, 'it counts as used');
}
{ // a warden walks on, a third slower
  const walk = own => { const p = meet({ warden: true, flames: own }), w = p.foes[0]; put(w, mad(p.pos, p.f, 20)); p.A.scanned(p.pos); const was = w.state; let v = 0, n = 0; for (let i = 0; i < 230; i++) { const a = w.pos; p.frame(1 / 60, still); if (i > 50 && w.state === 'circle') { v += dist(a, w.pos) * 60; n++; } } return [v / Math.max(1, n), was, p]; }, [a] = walk([]), [b, was, p] = walk(['verdant']); ok(was === 'circle', 'a warden is not stopped'); ok(p.A.q.verdant.holds.length <= 1, 'vines at its feet'); ok(a < 0.05 || b / a > 0.5 && b / a < 0.85, 'but it walks about a third slower', `${b.toFixed(2)} against ${a.toFixed(2)} m/s`);
}
head('Outside a fight');
{
  const p = quiet(1), A = p.A, q = A.q.verdant; ok(A.range === 185, 'the scan reaches 185 m'); ok(!A.hot, 'nothing hostile is near'); A.scanned(p.pos); const far = home.lanterns.filter(L => !L.lit && dist(L.p, p.pos) > ROOT.far); ok(far.length > 0 && q.glints.length === far.length && q.glints.every(o => !o.L.lit), 'every dark lantern farther out gives a glint', String(q.glints.length)); ok(q.rest === 0, 'and the roots are still ready'); A.scanned(p.pos); ok(q.glints.length === far.length, 'not twice at once'); p.run(5, still); ok(!q.glints.length && !q.webs.length, 'short ones'); for (let i = 0; i < 9; i++) A.scanned(p.pos); ok(q.webs.length <= 2, 'pressing often does not pile up roots');
}
{ const p = quiet(5), q = p.A.q.verdant; p.A.scanned(p.pos); ok(!q.glints.length && q.webs.length === 1, 'an awake world has no dark lanterns to show'); }
{ const p = meet({ flames: [] }); ok(p.A.range === 95, 'without the flame it reaches 95 m'); }
{ // nothing is laid into the air or under the ground
  const p = meet({ foes: 5 }); const t0 = performance.now(); p.A.scanned(p.pos); const ms = performance.now() - t0; let off = 0; for (const r of p.A.q.verdant.webs[0].P) for (const x of r.Q) { const d = W.dir(home, x); off = Math.max(off, Math.abs(len(sub(x, home.pos)) - home.R - W.surface(home, d) - 0.07)); } ok(off < 0.02, 'every root lies on the ground', off.toFixed(3) + ' m'); ok(ms < 30, 'and is laid quickly', ms.toFixed(1) + ' ms');
}
done();
