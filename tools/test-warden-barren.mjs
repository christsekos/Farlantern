// The warden of the barren worlds: node tools/test-warden-barren.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { MESH, STONES, HOLLOW, orbit, qrot } from '../game/js/wardens/barren-stones.js';
const { ok, head, duel, done, M, K } = await warden('barren'), { mad } = M, { hypot, min, max } = Math;
head('Its stones');
{ // the mesh itself
  const parts = MESH.parts, [fine, plain] = MESH.levels; let bad = 0; for (const { v, ix } of MESH.levels) { for (const x of v) if (!Number.isFinite(x)) bad++; for (const i of ix) if (!(i < v.length / 13)) bad++; } ok(!bad, 'the mesh is sound', `${fine.ix.length / 3} triangles, ${plain.ix.length / 3} in the plain one`);
  const kinds = STONES.map(() => new Set()); for (let i = 0; i < fine.v.length; i += 13) kinds[parts[fine.v[i + 6]].stone].add(fine.v[i + 7]); ok(kinds.every(k => k.has(0) && k.has(1) && k.has(2)), 'every stone has a rind, a fresh break and a face of the hollow'); let near = 99; for (let i = 0; i < fine.v.length; i += 13) near = min(near, hypot(fine.v[i], fine.v[i + 1] - HOLLOW.y, fine.v[i + 2])); ok(near > HOLLOW.r - 0.3, 'none of them reaches into the hollow', near.toFixed(2) + ' m from its middle');
}
{ // heavy: what comes down is faster than what climbs
  const slow = STONES.every(o => { const at = c => orbit(o, c)[2], v = c => { const a = at(c - 0.01), b = at(c + 0.01); return hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }; let lo = [9], hi = [-9]; for (let c = 0; c < Math.PI * 4; c += 0.05) { const y = at(c)[1]; if (y < lo[0]) lo = [y, v(c)]; if (y > hi[0]) hi = [y, v(c)]; } return lo[1] > hi[1] * 1.4; }); ok(slow, 'they fall fast and climb slowly'); ok(STONES.some(o => o.w < 0) && STONES.some(o => o.w > 0) && new Set(STONES.map(o => Math.abs(o.w))).size > 1, 'they go round both ways and at different speeds');
}
{ // the real look, through one whole round of its clock, with nobody near and then with the traveller under it
  const look = (d, secs) => {
    const R = { frame: 0 }, Q = new QuellLook(R), D = duel(d), e = Object.assign(D.e, { state: 'circle', dissolve: 0 }), V = MESH.levels[1].v, own = STONES.map(() => []); for (let i = 0, n = 0; i < V.length; i += 13) if (n++ % 4 === 0) own[MESH.parts[V[i + 6]].stone].push([V[i], V[i + 1], V[i + 2], V[i + 6]]); const cam = { pos: mad(mad(D.p.pos, D.p.up, 3), D.p.f, -5) }, r = { gap: 99, mid: 99, low: 99, high: -99, hid: 0, head: 99, n: 0 };
    for (let i = 0; i < secs * 20; i++) {
      R.frame++; K.tick(D.A, e, 0.05); Q.draw([e], cam, 0.05, 0, null); if (i < 90 || i % 10) continue; const st = Q.map.get(e), G = st.own.gpu, c = cam.pos, B = Q.B, O = Q.O, P = own.map(list => list.map(([x, y, z, k]) => { const j = k * 4, v = qrot(G.uBQ.subarray(j, j + 4), [x, y, z]), w = [G.uBP[j] + v[0] - O[0], G.uBP[j + 1] + v[1] - O[1], G.uBP[j + 2] + v[2] - O[2]]; return [w[0] * B[0] + w[1] * B[1] + w[2] * B[2], w[0] * B[3] + w[1] * B[4] + w[2] * B[5], -(w[0] * B[6] + w[1] * B[7] + w[2] * B[8])]; }));
      const f = M.sub(D.p.pos, e.pos), F = [f[0] * B[0] + f[1] * B[1] + f[2] * B[2], f[0] * B[3] + f[1] * B[4] + f[2] * B[5], -(f[0] * B[6] + f[1] * B[7] + f[2] * B[8])], eye = [F[0], F[1] + 1.6, F[2]], to = [-eye[0], HOLLOW.y - 0.4 - eye[1], -eye[2]], l = hypot(...to); r.n++;
      let hid = false; P.forEach((a, m) => { for (const p of a) { r.mid = min(r.mid, hypot(p[0], p[1] - HOLLOW.y, p[2])); r.low = min(r.low, p[1]); r.high = max(r.high, p[1]); if (hypot(p[0] - F[0], p[2] - F[2]) < 0.8) r.head = min(r.head, p[1] - F[1]); const q = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], s = (q[0] * to[0] + q[1] * to[1] + q[2] * to[2]) / l; if (s > 0 && s < l && hypot(q[0] - to[0] / l * s, q[1] - to[1] / l * s, q[2] - to[2] / l * s) < 0.6) hid = true; } for (let n = m + 1; n < P.length; n++) for (const p of a) for (const q of P[n]) { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], g = x * x + y * y + z * z; if (g < r.gap * r.gap) r.gap = Math.sqrt(g); } }); if (hid) r.hid++;
    } return r;
  };
  const far = look(26, 70); ok(far.gap > 0.25, 'no two of them ever touch', far.gap.toFixed(2) + ' m at the closest'); ok(far.mid > HOLLOW.r - 1, 'the middle stays empty', far.mid.toFixed(1) + ' m from the spark at the closest'); ok(far.hid === 0, 'none of them hides the spark from the traveller', `${far.hid} of ${far.n} moments`); ok(far.low > -1.5 && far.low < 1 && far.high > 20, 'they reach from the ground to above 20 m', `${far.low.toFixed(1)} to ${far.high.toFixed(1)} m`);
  for (const d of [1, 7, 11]) { const q = look(d, 70); ok(q.head > 1.9, `they pass over the head of somebody ${d} m from the middle`, q.head.toFixed(1) + ' m above his feet at the lowest'); }
}
ok([0, 1, 2].every(stage => K.skirt({ stage }) === 0), 'nothing stands in the way: the traveller can walk in under the spark');
done();
