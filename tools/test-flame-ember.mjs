// Toll: node tools/test-flame-ember.mjs
import { flame } from './flame-kit.mjs'; import { TOLL } from '../game/js/flames/ember.js';
const { ok, head, meet, done, still, M, home, W } = await flame('ember'), { mad, dist, dot, len } = M;
const put = (e, p) => { const d = W.dir(home, p); e.pos = W.at(home, d, W.surface(home, d)); }, cast = (p, k = 1) => { p.A.pulling = true; p.A.pull = k; return p.A.strike('wave', p.pos, p.f); }, quiet = lit => { const p = meet(); p.A.hold = null; p.A.list.length = 0; home.lanterns.forEach((L, i) => (L.lit = i < lit)); p.frame(1 / 60, still); return p; };
head('In a fight');
{
  const hit = (flames, k = 1) => { const p = meet({ flames, foes: 1 }), e = p.foes[0]; e.hp = e.max = 90; put(e, mad(p.pos, p.f, 3)); p.A.stun(e, 9); const at = [], l = p.light; let h = e.hp; cast(p, k); for (let i = 0; i < 120; i++) { p.frame(1 / 60, still); if (e.hp < h - 1e-6) { at.push([i / 60, h - e.hp]); h = e.hp; } } return { at, sum: 90 - e.hp, gain: p.light - l, p }; };
  const a = hit([]), b = hit(['ember']); ok(a.at.length === 1 && b.at.length === 3, 'the wave strikes three times', `${b.at.length} against ${a.at.length}`); const [x, y, z] = b.at.map(v => v[1]); ok(Math.abs(y / x - 0.45) < 0.12 && Math.abs(z / x - 0.2) < 0.08, 'each time fainter', `${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`); ok(Math.abs(b.at[1][0] - b.at[0][0] - TOLL.at[1]) < 0.3 && Math.abs(b.at[2][0] - b.at[0][0] - TOLL.at[2]) < 0.3, 'like strokes of a bell', b.at.map(v => v[0].toFixed(2)).join(', ') + ' s'); ok(b.gain === a.gain, 'it draws light only once'); ok(b.p.A.taught['use.ember'] === 1, 'it counts as used');
  const p = meet({ foes: 1 }); cast(p, 0.05); ok(!p.A.q.ember.bells.length && !p.A.waves.length, 'a wave let go too early does not ring'); const s = meet({ foes: 1 }); cast(s, 1); ok(!s.A.q.ember.calls.length && s.A.hot, 'nobody answers during a fight'); ok(s.A.waves.every((w, i, L) => !i || w.look < L[i - 1].look || w.look < L[0].power), 'the later ones look fainter too');
}
{ const p = meet({ foes: 1 }), a = p.pos; cast(p, 1); const c = [...p.A.waves[0].pos]; p.run(0.5, () => ({ move: M.mul(p.f, 6) })); ok(p.A.waves.every(w => dist(w.pos, c) < 0.01), 'they start where the first one did', dist(a, p.pos).toFixed(1) + ' m walked'); }
head('Outside a fight');
{
  const p = quiet(2), A = p.A, q = A.q.ember; ok(!A.hot, 'nothing hostile is near'); const rang = [], say = A.say.bind(A); A.say = (t, o) => { if (t === 'sound') rang.push([o.name, o.dir, o.gain]); return say(t, o); }; cast(p, 1); const dark = home.lanterns.filter(L => !L.lit && dist(L.p, p.pos) > 60); ok(dark.length > 0 && q.calls.length === dark.length, 'every dark lantern far away will answer', String(dark.length)); ok(rang.length === 1 && rang[0][0] === 'toll', 'first the bell'); p.run(1, still); ok(rang.length === 1, 'then a silence'); p.run(5, still); const R = rang.slice(1); ok(R.length === dark.length && R.every(r => r[0] === 'answer' && Math.abs(len(r[1]) - 1) < 1e-6 && r[2] > 0), 'then one chime from each'); p.run(4, still); ok(!q.calls.length && !q.bells.length, 'and it is quiet again'); p.A.cd.wave = 0; cast(p, 0.3); ok(!q.calls.length && q.bells.length === 1, 'a small wave is not heard that far');
}
{ const p = quiet(5); cast(p, 1); ok(!p.A.q.ember.calls.length, 'in an awake world nobody is left to answer'); }
done();
