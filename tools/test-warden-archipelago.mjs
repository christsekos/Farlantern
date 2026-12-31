// The warden of the archipelago worlds: node tools/test-warden-archipelago.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { buildWater, LIMBS, POINTS, SPOKES, DROPS } from '../game/js/wardens/archipelago-water.js';
const { ok, head, duel, done, home, M, K } = await warden('archipelago'), { sub, mad, dot, len } = M;
head('Its water');
{
  const W = buildWater(), n = W.v.length / 4, sound = ix => { for (const i of ix) if (!(i < n)) return false; return ix.length % 3 === 0; }; ok(n < 65536 && sound(W.full) && sound(W.plain) && W.plain.length < W.full.length / 2.5, 'the mesh is sound, and the plain one for shadows and slow chips is much smaller', `${n} corners, ${W.full.length / 3} and ${W.plain.length / 3} triangles`);
}
// Draws a warden for some time on real ground, without a graphics chip, and hands every frame to see(gpu, own, up).
const watch = (secs, stage, see, move) => {
  const R = { frame: 0, sys: { bodies: [home] } }, Q = new QuellLook(R), D = duel(16, stage), look = () => { R.frame++; Q.draw([D.e], { pos: mad(mad(D.p.pos, D.p.up, 3), D.p.f, -5) }, 1 / 60, 0.5, mad(D.p.pos, D.p.up, 1.2)); const G = R.standingWater.list; if (G.length !== 1) throw new Error('one water a frame, not ' + G.length); see(G[0], Q.map.get(D.e).own, D); return {}; };
  if (move) D.try(move, look, secs); else { D.e.state = 'circle'; D.e.dissolve = 0; D.p.run(secs, () => { D.e.ready = D.e.callT = 1e9; D.A.queue.length = 0; return look(); }); } return D;
};
{
  let bad = '', frames = 0; for (const stage of [0, 1, 2]) for (const m of Object.keys(K.moves)) watch(0, stage, G => { frames++; for (const k in G) for (const x of [G[k]].flat()) for (const y of x.length ? x : [x]) if (!Number.isFinite(y)) bad ||= `${k}, stage ${stage}, ${m}`; }, m); ok(!bad && frames > 1000, 'every curve, drop and edge is a sound number in every move', bad || `${frames} frames`);
}
{
  let lean = 0, fat = 0, high = [99, 0], reach = [99, 0], under = 9, edge = [99, 0], fallen = 0, was = 0, lost = 0, t = 0; const at = (G, l, j) => { const k = (l * POINTS + j) * 4; return [G.uQ[k], G.uQ[k + 1], G.uQ[k + 2]]; };
  watch(40, 0, (G, own, D) => {
    if ((t += 1 / 60) < 3) return; const up = D.e.up, side = p => len(mad(p, up, -dot(p, up))); let top = 0; for (let j = 4; j < POINTS; j++) { const p = at(G, 0, j), y = dot(p, up); top = Math.max(top, y); if (j < 11) { lean = Math.max(lean, side(p)); fat = Math.max(fat, G.uQ[j * 4 + 3]); } } high = [Math.min(high[0], top), Math.max(high[1], top)];
    for (let l = 1; l < LIMBS; l++) if (G.uTip[l * 4 + 1] > 0) { let far = 0; for (let j = 1; j < POINTS; j++) { const p = at(G, l, j); far = Math.max(far, side(p)); if (j > 6) under = Math.min(under, dot(p, up)); } reach = [Math.min(reach[0], far), Math.max(reach[1], far)]; }
    for (let i = 0; i < SPOKES; i++) edge = [Math.min(edge[0], G.uPool[i * 4]), Math.max(edge[1], G.uPool[i * 4])]; const now = own.drops.filter(d => d.p && d.r > 0).length; if (now < was) fallen += was - now; was = now; for (let i = 0; i < DROPS; i++) if (G.uDrop[i * 4 + 3] > 0.02 && dot([G.uDrop[i * 4], G.uDrop[i * 4 + 1], G.uDrop[i * 4 + 2]], up) < -4) lost++;
  });
  ok(fat < 1.8 && lean < 3.6, 'one narrow column that stands over its own foot', `at most ${(fat * 2).toFixed(1)} m thick, ${lean.toFixed(1)} m out of the middle`); ok(high[0] > 18 && high[1] < 25, 'as tall as a warden should be', `${high.map(x => x.toFixed(1)).join(' to ')} m`);
  ok(reach[0] > 5 && reach[1] < 16 && under > 0.4, 'its arms reach far out and never dip into the ground', `${reach.map(x => x.toFixed(1)).join(' to ')} m, ${under.toFixed(1)} m above it`); ok(edge[0] > 5 && edge[1] < 12.5 && K.skirt({ stage: 0 }) < edge[0], 'the pool is wider than the place it keeps the traveller out of', `${edge.map(x => x.toFixed(1)).join(' to ')} m`); ok(fallen >= 3 && !lost, 'drops let go, fall and are gone when they reach the ground', `${fallen} in 40 s`);
}
done();
