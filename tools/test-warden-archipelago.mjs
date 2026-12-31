// The warden of the archipelago worlds: node tools/test-warden-archipelago.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { buildWater, Waters, LIMBS, POINTS, RINGS, SPOKES, DROPS } from '../game/js/wardens/archipelago-water.js'; import * as arch from '../game/js/wardens/archipelago.js';
const { ok, head, duel, done, home, M, K } = await warden('archipelago'), { sub, mad, dot, len } = M, fix = (x, n = 1) => x.toFixed(n), span = a => a.map(x => fix(x)).join(' to '), wide = ([a, b], x) => [Math.min(a, x), Math.max(b, x)];
head('Its water');
{
  const W = buildWater(), n = W.v.length / 4, sound = ix => { for (const i of ix) if (!(i < n)) return false; return ix.length % 3 === 0; }; ok(n < 65536 && sound(W.full) && sound(W.plain) && W.plain.length < W.full.length / 2.5, 'the mesh is sound, and the plain one for shadows and slow chips is much smaller', `${n} corners, ${W.full.length / 3} and ${W.plain.length / 3} triangles`);
  const eye = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 0.1, 0], at = (...o) => Waters.inView({ uO: o, uBY: [0, 1, 0] }, eye); ok(at(0, 0, -60) && at(50, 0, -40) && !at(0, 0, 60) && !at(220, 0, -60), 'what is behind it is copied only while it is in the picture');
}
// Draws a warden for some time on real ground, without a graphics chip, and hands every frame to see(gpu, own, D).
const watch = (secs, stage, see, move) => {
  const R = { frame: 0, sys: { bodies: [home] } }, Q = new QuellLook(R), D = duel(16, stage), look = () => { R.frame++; Q.draw([D.e], { pos: mad(mad(D.p.pos, D.p.up, 3), D.p.f, -5) }, 1 / 60, 0.5, mad(D.p.pos, D.p.up, 1.2)); const G = R.standingWater.list; if (G.length !== 1) throw new Error('one water a frame, not ' + G.length); see(G[0], Q.map.get(D.e).own, D); return {}; };
  if (move) D.try(move, look, secs); else { D.e.state = 'circle'; D.e.dissolve = 0; D.p.run(secs, () => { D.e.ready = D.e.callT = 1e9; D.A.queue.length = 0; return look(); }); } return D;
};
{
  let bad = '', frames = 0, limp = 0; for (const stage of [0, 1, 2]) for (const m of Object.keys(K.moves)) watch(0, stage, (G, own, D) => { frames++; for (const k in G) for (const x of [G[k]].flat()) for (const y of x.length ? x : [x]) if (!Number.isFinite(y)) bad ||= `${k}, stage ${stage}, ${m}`; for (const y of [4, 8, 12, 16, 20]) limp = Math.max(limp, Math.hypot(...own.mid(y))); }, m);
  ok(!bad && frames > 1000, 'every ring, curve, drop and edge is a sound number in every move', bad || `${frames} frames`); ok(limp < 3, 'the column stays upright through every move: it never bends over', `${fix(limp)} m out of the middle at most`);
}
for (const stage of [0, 1, 2]) {
  let lean = 0, fat = 0, high = [99, 0], out = [99, 0], under = 9, edge = [99, 0], thrown = 0, was = 0, lost = 0, t = 0, climb = [], last = null, parts = [9, 0]; const at = (G, l, j) => { const k = (l * POINTS + j) * 4; return [G.uQ[k], G.uQ[k + 1], G.uQ[k + 2]]; };
  watch(34, stage, (G, own, D) => {
    if ((t += 1 / 60) < 6) return; const up = D.e.up, side = p => len(mad(p, up, -dot(p, up))); high = wide(high, own.top); for (let y = 2; y < 21; y += 2) lean = Math.max(lean, Math.hypot(...own.mid(y))); for (let y = 5; y < own.top; y += 1) fat = Math.max(fat, own.girth(y));
    { let n = 0, on = false; for (let y = 1.5; y < (stage < 2 ? own.H - 1 : 27); y += 0.1) { const w = own.S(y) > 0; if (w && !on) n++; on = w; } parts = wide(parts, n); }
    // where the column is thickest between 5 and 8 m: that place must move upward
    if (stage < 2) { let best = 0, y0 = 0; for (let y = 5; y < 8.4; y += 0.05) { const r = own.girth(y); if (r > best) { best = r; y0 = y; } } if (last && Math.abs(y0 - last) < 0.3 && y0 > 5.1 && y0 < 8.3) climb.push((y0 - last) * 60); last = y0; }
    for (let l = 0; l < 4; l++) { let far = 0; for (let j = 1; j < POINTS - 1; j++) { const p = at(G, l, j); far = Math.max(far, side(p)); under = Math.min(under, dot(p, up)); } out = wide(out, far); } for (let i = 0; i < SPOKES; i++) edge = wide(edge, G.uPool[i * 4]);
    const now = own.drops.filter((d, i) => i && !d.up && d.r > 0).length; if (now < was) thrown += was - now; was = now; for (let i = 0; i < DROPS; i++) if (G.uDrop[i * 4 + 3] > 0.02 && dot([G.uDrop[i * 4], G.uDrop[i * 4 + 1], G.uDrop[i * 4 + 2]], up) < -4) lost++;
  });
  head('Stage ' + (stage + 1)); ok(lean < 2 && fat < [2.9, 2.3, 3.6][stage], 'one narrow column, upright over its own foot', `at most ${fix(fat * 2)} m thick, ${fix(lean)} m out of the middle`); ok(high[0] > 18 && high[1] < 27.5, 'as tall as a warden should be', span(high) + ' m');
  if (stage < 2) { const v = climb.reduce((s, x) => s + x, 0) / climb.length; ok(v > 1.2 && v < 2.8, 'its thickness travels upward', `${fix(v)} m a second`); } ok(stage < 2 ? parts[1] === 1 : parts[0] >= 3 && parts[1] >= 5, stage < 2 ? 'it is one body from its foot to its head' : 'it has parted into drops that hang over one another', `${parts.join(' to ')} pieces`);
  ok(out[0] > 3 && out[1] < 9 && under > -1.2, 'its sheets stay over the pool', `${span(out)} m`); ok(edge[0] > K.skirt({ stage }) + 0.4 && edge[1] < 10.4, 'the pool is wider than the place it keeps the traveller out of, and ends before the marks on the ground begin', `${span(edge)} m`); ok(thrown >= 20 && !lost, 'drops are thrown, fall, and are gone when they reach the ground', `${thrown} in 28 s`);
}
done();
