// The warden of the lumen worlds: node tools/test-warden-lumen.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { Petals, PETAL, MOST } from '../game/js/wardens/lumen-petals.js';
const { ok, head, done, K } = await warden('lumen'), { sin, cos, hypot, min, max, abs, atan2, PI } = Math, UP = [0, 1, 0], near = x => atan2(sin(x), cos(x));
// The look on level ground, without the rules: the warden in the middle, the traveller l metres away in the direction a. step() lets time pass and calls fn(t) before every picture.
const scene = (l = 34, a = 0, o = {}) => {
  const R = { frame: 0, q: { fauna: o.low ? 0.4 : 1 } }, Q = new QuellLook(R), you = { foot: [0, 0, 0], up: UP }, it = { kind: 'warden', look: 'lumen', seed: o.seed || 7, pos: [0, 0, 0], f: [0, 0, 1], up: UP, speed: 0, scale: 1, hurt: 0, wind: 0, strike: 0, dissolve: 0, stage: o.stage || 0, state: 'circle', you };
  const S = { it, Q, own: null, bad: '', most: 0, put(l, a) { you.foot = [it.pos[0] + sin(a) * l, 0, it.pos[2] + cos(a) * l]; it.f = [sin(a), 0, cos(a)]; }, step(secs, fn, seen, dt = 1 / 60) { for (let t = 0; t < secs; t += dt) { if (fn) fn(t); R.frame++; const y = you.foot, d = hypot(y[0] - it.pos[0], y[2] - it.pos[2]) || 1; Q.draw([it], { pos: [y[0] + (y[0] - it.pos[0]) / d * 9, 4, y[2] + (y[2] - it.pos[2]) / d * 9] }, dt, 0.5, [y[0], 1.2, y[2]]); S.own = Q.map.get(it).own; const G = Petals.of(Q.fx); S.most = max(S.most, G.n); for (let i = 0; i < G.n * PETAL; i++) if (!Number.isFinite(G.d[i])) { S.bad ||= `number ${i % PETAL} after ${t.toFixed(2)} s`; break; } if (seen) seen(t); } return S; } }; S.put(l, a); return S;
};
const tip = l => ({ r: hypot(l.P[9], l.P[11]), y: l.P[10], a: atan2(l.P[9], l.P[11]) }), mean = q => q.reduce((s, x) => s + x, 0) / q.length;

head('Its breath');
{
  const S = scene().step(6), W = [], H = []; let slim = 9, low = 9, dip = 9, over = 9; S.step(16, null, () => { const T = S.own.outer.map(tip), w = mean(T.map(t => t.r)), h = max(...T.map(t => t.y)); W.push(w); H.push(h); const across = 2 * max(...T.map(t => t.r)); slim = min(slim, across / h); low = min(low, ...T.map(t => t.y)); const front = T.filter(t => abs(near(t.a - S.own.face)) < 0.7), back = T.filter(t => abs(near(t.a - S.own.face)) > 2.4); dip = min(dip, mean(back.map(t => t.y)) - mean(front.map(t => t.y))); for (const l of S.own.outer) over = min(over, tip(l).r / hypot(l.P[0], l.P[2])); });
  ok(max(...W) > min(...W) * 1.12, 'the ring opens and shuts', `rim ${min(...W).toFixed(1)} to ${max(...W).toFixed(1)} m from the middle`); ok(slim > 1.6, 'it is always much wider than tall', `at least ${slim.toFixed(2)} times, at most ${max(...H).toFixed(1)} m tall`); ok(over > 1.8, 'and widest at the rim', `${over.toFixed(1)} times the foot`); ok(dip > 1.5, 'the rim dips towards the traveller', `by ${dip.toFixed(1)} m or more`); ok(low > 1.5, 'no petal of the cup drags over the ground', low.toFixed(1) + ' m');
}
head('Its gate');
{
  const S = scene(9, 0.4).step(6); let gap = 9, roof = 9; const look = () => { const o = S.own, y = S.it.you.foot; for (const l of o.outer) { const p = l.s[1] > 0 ? near(l.s[0] - o.face) : 9; gap = min(gap, abs(p)); for (let u = 0.2; u <= 1; u += 0.1) { const q = o.along(l, u, [0, 0, 0]), w = o.out(q[0], q[1], q[2]); roof = min(roof, hypot(w[0] - y[0], w[1] - 1.2, w[2] - y[2])); } } };
  S.step(8, null, look); ok(gap > 0.75, 'opens before whoever comes near', `${(gap * 114.6).toFixed(0)} degrees wide`);
  gap = 9; roof = 9; S.step(20, t => S.put(9, 0.4 + t * 0.45), look); ok(roof > 2.2, 'while he runs round it no petal comes near his head', roof.toFixed(1) + ' m');
  const F = scene(34).step(8), T = F.own.outer.map(l => l.s[0]).sort((a, b) => a - b), D = T.map((a, i) => (i ? a - T[i - 1] : a - T[T.length - 1] + 2 * PI)); ok(max(...D) < 1.15, 'from far away the ring is closed', `widest gap ${(max(...D) * 57.3).toFixed(0)} degrees`);
}
head('How it stands');
{
  // it walks for ten seconds, and the traveller runs round it: a planted petal must not slide
  const S = scene(20).step(4), was = new Map(); let slid = 0, steps = 0, far = 0; S.step(14, t => { S.it.pos = [0.4 * t, 0, 1.9 * t]; S.put(12, t * 0.6); }, () => { const o = S.own; for (const l of o.feet) { const p = o.out(...l.o).map((x, c) => x + S.it.pos[c]), q = was.get(l); if (l.k >= 1) { if (q) slid = max(slid, hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); was.set(l, p); far = max(far, hypot(l.o[0], l.o[2])); } else { if (q) steps++; was.delete(l); } } });
  ok(slid < 0.02, 'its skirt never slides over the ground', slid.toFixed(3) + ' m'); ok(steps > 12, 'but steps after it', steps + ' steps'); ok(far < 12.5, 'and is not left behind', far.toFixed(1) + ' m at most');
  const J = scene(10); let jump = 0, blow = 0; const old = new Map(); J.step(12, t => { const m = ['slam', 'low', 'rain'][(t / 4) | 0] || 'rain', k = t % 4; J.it.move = m; J.it.stage = min(2, (t / 4) | 0); J.it.wind = k > 1 && k < 2.2 ? (k - 1) / 1.2 : 0; J.it.strike = k >= 2.2 && k < 2.7 ? (k - 2.2) / 0.5 : 0; J.it.state = J.it.wind ? 'wind' : J.it.strike ? 'lunge' : k > 3.4 ? 'stun' : 'circle'; J.it.dir = J.it.f; }, t => { for (const l of J.own.cup) { const p = [l.P[9], l.P[10], l.P[11]], q = old.get(l); if (q && t > 0.1) { const m = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (t % 4 > 2.15 && t % 4 < 2.9) blow = max(blow, m); else jump = max(jump, m); } old.set(l, p); } });
  ok(jump < 0.6 && blow < 4.5, 'nothing snaps when a blow begins or ends', `a tip moves ${jump.toFixed(2)} m in a frame at most, ${blow.toFixed(2)} m in the blow itself`);
}
{
  let bad = '', most = 0; for (const low of [false, true]) for (const stage of [0, 1, 2]) for (const move of Object.keys(K.moves)) { const S = scene(11, 1, { stage, low, seed: 3 + stage }); S.step(5, t => { S.it.move = move; S.it.wind = t > 1 && t < 2 ? t - 1 : 0; S.it.strike = t >= 2 && t < 2.5 ? (t - 2) * 2 : 0; S.it.hurt = t > 2.5 ? 0.8 : 0; S.it.dissolve = t > 3 ? min(1, (t - 3) / 1.6) : 0; }); bad ||= S.bad; most = max(most, S.most); }
  ok(!bad, 'every petal has sound numbers, also while it burns and in low quality', bad); ok(most > 0 && most <= MOST, 'and all of them fit', `${most} of ${MOST}`);
}
done();
