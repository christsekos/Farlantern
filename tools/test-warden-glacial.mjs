// The warden of the glacial worlds: node tools/test-warden-glacial.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { CROWN, PARTS, N, LONG, JOINT, qrot } from '../game/js/wardens/glacial-crown.js';
const { ok, head, duel, done, M, K } = await warden('glacial'), { mad, dot, sub, len } = M;
head('Its crown');
{
  const V = CROWN.v, n = V.length / 14, of = i => CROWN.parts[V[i * 14 + 10]], kinds = k => CROWN.parts.filter(p => p.kind === k).length; const tip = LONG.map(() => 0); for (let i = 0; i < n; i++) { const p = of(i); if (p.kind !== 'plate') tip[p.i] = Math.min(tip[p.i], V[i * 14 + 1]); }
  ok(V.every(Number.isFinite) && CROWN.ix.every(i => i < n) && n < 65536 && PARTS * 3 < 200, 'the mesh is sound and its parts fit the shader', `${n} points, ${CROWN.ix.length / 3} triangles, ${PARTS} parts`); ok(kinds('plate') === N && kinds('blade') === N && LONG.length === N && tip.every((y, i) => Math.abs(y + LONG[i]) < 0.1), 'one blade hangs under every plate, as long as it should be');
}
{
  // The real look over a warden that moves by the real rules. For every frame: the lowest point of its glass over the ground it hangs above, and how far a blade has left its joint.
  const pts = []; for (let i = 0; i < CROWN.v.length; i += 14 * 3) pts.push([CROWN.v[i + 10], [CROWN.v[i], CROWN.v[i + 1], CROWN.v[i + 2]]]);
  const watch = (stage, d, move, secs) => {
    const D = duel(d, stage), { p, A, e } = D, R = { frame: 0 }, Q = new QuellLook(R), out = { low: 99, high: 0, loose: 0, end: 0, drift: 0, spark: 0, slam: 99 }; if (!move) { A.list.length = 1; A.list[0] = e; e.state = 'circle'; e.dissolve = 0; e.stage = stage; } let t = 0, was = [...e.pos];
    const look = () => { t += 1 / 60; R.frame++; e.ready = e.callT = 1e9; p.light = 300; const cam = mad(mad(p.pos, p.up, 3), p.f, -5); Q.draw([e], { pos: cam }, 1 / 60, 0.5, mad(p.pos, p.up, 1.2)); if (t < 7) return {}; const own = Q.map.get(e).own, G = own.gpu, o = sub(e.pos, cam); let low = 99, high = 0; for (const [i, v] of pts) { const j = i * 4, w = qrot([...G.uBQ.subarray(j, j + 4)], [v[0], v[1] * G.uBX[j + 2], v[2]]), y = dot(sub([G.uBP[j] + w[0], G.uBP[j + 1] + w[1], G.uBP[j + 2] + w[2]], o), e.up); low = Math.min(low, y); high = Math.max(high, y); }
      const loose = Math.max(...own.blades.map(b => b.drop)); if (e.state === 'lunge') out.slam = Math.min(out.slam, low); if (e.state === 'circle' || e.state === 'rest') { out.low = Math.min(out.low, low); out.high = Math.max(out.high, high); } out.loose = Math.max(out.loose, loose); out.end = loose; out.drift += len(sub(e.pos, was)); was = [...e.pos]; out.spark = Math.max(out.spark, own.K[1]); return {}; };
    p.run(7, look); if (move) { A.begin(e, move, D.to()); e.ready = 1e9; } p.run(secs, look); return out;
  };
  const near = watch(0, 9, null, 6), away = watch(0, 60, null, 4); ok(near.low > 2.2 && away.low > 5, 'nothing of it comes near the ground while it drifts', `lowest ${near.low.toFixed(1)} m over somebody close by, ${away.low.toFixed(1)} m from afar`); ok(near.high < away.high - 1.5 && near.high < 21, 'it sinks when somebody comes close', `${near.high.toFixed(1)} m high instead of ${away.high.toFixed(1)}`); ok(near.drift > 2, 'it never stands still', `${near.drift.toFixed(1)} m in 6 s`);
  const S = watch(0, 9, 'slam', 6); ok(S.loose > 1.5 && S.slam < 0.4 && S.slam > -1, 'its blades come loose and reach the ground when it strikes', `${S.loose.toFixed(1)} m, lowest point ${S.slam.toFixed(1)} m`); ok(S.end < 0.1, 'and they all come back', `${S.end.toFixed(2)} m`);
}
ok([0, 1, 2].every(stage => K.skirt({ stage }) === 0), 'one can walk through under it'); ok(JOINT[1] < 0, 'blades hang below the ring');
{ const D = duel(3), { p, A, e } = D; A.list.length = 1; A.list[0] = e; e.state = 'circle'; e.stage = 0; e.ready = 1e9; e.dissolve = 0; const hp = e.hp; let struck = false; p.run(2, () => { e.ready = 1e9; if (e.hp < hp) struck = true; return { press: [['sweep', D.to()]] }; }); ok(struck, 'light reaches it from right below'); }
done();
