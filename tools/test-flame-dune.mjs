// Undersand: node tools/test-flame-dune.mjs
import { flame } from './flame-kit.mjs'; import { UNDER } from '../game/js/flames/dune.js';
const { ok, head, meet, done, still, begin, M, home, W } = await flame('dune'), { mad, mul, dist, dot, sub, len, norm } = M;
const calm = (o = {}) => { const p = meet(o); p.A.hold = null; if (!o.foes && !o.warden) p.A.list.length = 0; return p; }, slip = (p, d = p.f) => p.A.strike('dodge', p.pos, d), high = p => len(sub(p.pos, home.pos)) - home.R - W.surface(home, W.dir(home, p.pos));
head('The run');
{
  const p = calm(), A = p.A, a = p.pos, e = slip(p); ok(e && len(e.impulse) === 0 && A.slide, 'the slip becomes a run along the ground'); let safe = true, top = 0; for (let i = 0; i < 23; i++) { p.frame(1 / 60, still); if (A.slide && A.dodgeT <= 0) safe = false; top = Math.max(top, high(p)); } p.run(0.2, still); const d = dist(a, p.pos); ok(d > 7.6 && d < 9.4, 'about eight and a half metres', d.toFixed(1) + ' m'); ok(safe, 'out of reach all the way'); ok(top < 0.3, 'and never off the ground', top.toFixed(2) + ' m'); ok(A.taught['use.dune'] === 1, 'it counts as used');
  p.run(0.35, still); const b = p.pos, f = slip(p); ok(f && len(f.impulse) > 5 && !A.slide, 'again too soon it is an ordinary slip'); p.run(1.6, still); const c = p.pos; slip(p); p.run(0.6, still); ok(dist(c, p.pos) > 7, 'after a moment it runs again'); ok(A.q.dune.runs.length <= 3, 'three tracks at most'); p.run(UNDER.tracks + 0.5, still); ok(!A.q.dune.runs.length, 'and they fade');
}
{ const p = calm(); p.run(0.1, still); p.vy = 6; p.run(0.45, still); const e = slip(p); ok(high(p) > 0.7 && e && !p.A.slide, 'high in the air it stays an ordinary slip', high(p).toFixed(1) + ' m up'); }
for (const fps of [30, 144]) { const p = calm(), a = p.pos; slip(p); for (let t = 0; t < 0.6; t += 1 / fps) p.frame(1 / fps, still); const d = dist(a, p.pos); ok(d > 7.2 && d < 9.8, `as far at ${fps} frames a second`, d.toFixed(1) + ' m'); }
head('In a fight');
{
  const p = calm({ foes: 1, r: 4 }), A = p.A, e = p.foes[0]; e.pos = W.at(home, W.dir(home, mad(p.pos, p.f, 4)), W.surface(home, W.dir(home, mad(p.pos, p.f, 4)))); A.stun(e, 3); const l = p.light, h = e.hp, a = p.pos; slip(p); p.run(0.45, still); ok(dist(a, p.pos) > 7.2 && p.light >= l, 'through a small foe, unharmed', dist(a, p.pos).toFixed(1) + ' m'); const g = calm({ foes: 1 }), s = g.foes[0]; const at = mad(g.pos, g.f, 10); s.pos = W.at(home, W.dir(home, at), W.surface(home, W.dir(home, at))); g.A.stun(s, 3); const h0 = s.hp; slip(g); g.run(0.9, still); ok(s.hp < h0 && h0 - s.hp < 1, 'the blast at the end stings', (h0 - s.hp).toFixed(2));
}
for (const side of [0, 0.5, -1.2]) {
  const p = calm({ warden: true }), A = p.A, w = p.foes[0]; const at = mad(mad(p.pos, p.f, 5.5), M.cross(p.f, p.up), side); w.pos = W.at(home, W.dir(home, at), W.surface(home, W.dir(home, at))); w.state = 'stun'; w.t = 0; w.stunT = 9; let near = 9, r = 0; A.foes((c, q, hh, hit, e) => { if (e === w) r = q; }); const a = p.pos; slip(p); p.run(0.42, q => { const v = sub(w.pos, q.pos); near = Math.min(near, len(mad(v, q.up, -dot(v, q.up)))); return {}; }); ok(near > r * 0.8 && dist(a, p.pos) > 5, `round a warden that stands ${side} m aside`, `${near.toFixed(1)} m from its middle, it is ${r.toFixed(1)} m wide, ${dist(a, p.pos).toFixed(1)} m on`);
}
head('Where it must stop');
{
  const rnd = M.rng(9); let shore = null, wall = null; for (let i = 0; i < 60000 && !(shore && wall); i++) { const d = rnd.dir(), h = W.height(home, d); if (h < 0.4 || h > 900) continue; const x = M.anyPerp(d), y = M.cross(d, x); for (let k = 0; k < 6; k++) { const v = norm(mad(mul(x, Math.cos(k)), y, Math.sin(k))), at = s => W.height(home, norm(mad(d, v, s / home.R))); if (!shore && home.sea && h < 3 && at(2) > 0.2 && at(5) < -1 && at(4) - h < 1) shore = [d, v]; if (!wall && at(1) - h < 0.3 && at(4) - h > 6) wall = [d, v]; } }
  const go = ([d, v]) => { const p = calm(); p.put(W.at(home, d, W.surface(home, d))); p.f = norm(mad(v, p.up, -dot(v, p.up))); p.frame(1 / 60, still); const a = p.pos, h0 = W.height(home, W.dir(home, a)); slip(p, p.f); p.run(0.3, still); while (p.A.slide) p.frame(1 / 60, still); return { d: dist(a, p.pos), h: W.height(home, W.dir(home, p.pos)), h0 }; };
  if (shore) { const r = go(shore); ok(r.h > -1.2 && r.d < 7, 'at the edge of water', `${r.d.toFixed(1)} m, ground ${r.h.toFixed(1)} m`); } else console.log('  no shore found here'); if (wall) { const r = go(wall); ok(r.h - r.h0 < 4, 'at a wall, never up it', `${r.d.toFixed(1)} m, ${(r.h - r.h0).toFixed(1)} m higher`); } else console.log('  no wall found here');
}
done();
