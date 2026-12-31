// The warden of the dune worlds: node tools/test-warden-dune.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { Pose, SHAPES, PIECES, STUMPS, MAST, GREAT, NODES, CORNER, FIN } from '../game/js/wardens/dune-fin.js'; import { Sand } from '../game/js/wardens/dune-sand.js';
const { ok, head, duel, done, M, K } = await warden('dune'), { mad, len, sub, dot } = M, { max, min, abs, hypot, sin, cos, acos, PI } = Math;

// Plays a move by the real rules with the real look and calls see(look, sand, duel) after every frame.
const show = (move, stage, see, d = 12) => { const D = duel(d, stage), R = { frame: 0 }, Q = new QuellLook(R); D.try(move, () => { R.frame++; Q.draw([D.e], { pos: mad(mad(D.p.pos, D.p.up, 3), D.p.f, -5) }, 1 / 60, 0.5, mad(D.p.pos, D.p.up, 1.2)); see(Q.state(D.e).own, Sand.of(Q.fx), D); return {}; }); };

head('Its fin');
SHAPES.forEach((S, stage) => {
  const still = { spin: 0, leanX: 0, leanZ: 0, sink: 0.35, open: 0, swell: 0.42 }, body = []; let worst = 0, side = 0, low = 99, high = 0, curl = 0, thin = 9, held = 9, far = 0; const tops = [];
  for (const t of [0, 2.5, 5, 7.5]) {
    const P = new Pose().set(S, { ...still, t }), pts = []; for (let n = 0; n < PIECES; n++) for (let k = 0; k <= 1.0001; k += 1 / 60) for (const x of [-1, -0.6, -0.2, 0.2, 0.6, 1]) pts.push(P.point(n, min(1, k), x, 0)); const up = pts.filter(p => p[1] > 0); high = max(high, ...up.map(p => p[1])); low = min(low, max(...up.map(p => p[1]))); body.push(P);
    // the outline as a picture of half-metre squares, laid over its own mirror image
    for (let a = 0; a < 8; a++) { const c = cos(a / 8 * PI * 2), s = sin(a / 8 * PI * 2), U = up.map(p => [p[0] * c + p[2] * s, p[1]]), mid = (min(...U.map(u => u[0])) + max(...U.map(u => u[0]))) / 2, cell = m => { const o = new Set(); for (const [x, y] of U) for (const e of [-0.25, 0.25]) o.add(Math.round((m * (x - mid) + e) * 1.5) * 100 + Math.round(y * 1.5)); return o; }, A = cell(1), B = cell(-1); let both = 0; for (const q of A) if (B.has(q)) both++; const same = both / (A.size + B.size - both); if (same > worst) { worst = same; side = a * 45; } }
    // how far any piece bends along its own length: broken glass is straight, a curl would be more than 90 degrees
    for (let n = 0; n < PIECES; n++) { const dir = k => { const a = P.point(n, k, 0, 0), b = P.point(n, k + 0.08, 0, 0), v = b.map((x, i) => x - a[i]), l = hypot(...v); return v.map(x => x / l); }, from = n < STUMPS ? 0.3 : 0, a = dir(from), b = dir(0.92); curl = max(curl, acos(min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / PI); }
    for (let n = MAST; n < PIECES; n++) { const a = P.point(n, 0.95, -1, 0), b = P.point(n, 0.95, 1, 0); if (n < MAST + 3) thin = min(thin, hypot(...a.map((x, i) => x - b[i]))); if (!t) tops.push(P.point(n, 1, 0, 0)[1]); }
    const E = P.eye, gap = n => min(...Array.from({ length: 60 }, (_, i) => min(...[-1, 0, 1].map(x => hypot(...P.point(n, i / 59, x, 0).map((v, c) => v - E[c])))))); held = min(held, 6 - max(gap(MAST), gap(GREAT))); far = max(far, ...P.foot.map(f => hypot(f[0], f[1])));
  }
  tops.sort((a, b) => a - b); const step = min(...tops.slice(1).map((y, i) => y - tops[i])), n = `stage ${stage + 1}: `;
  ok(worst < 0.8, n + 'lopsided from all eight sides', `${Math.round(worst * 100)}% at most covers its own mirror image, seen from ${side} degrees`); ok(low > 21 && high < 34, n + 'it stands 21 to 34 m high', `${low.toFixed(1)} to ${high.toFixed(1)} m`);
  ok(curl < 40, n + 'nothing in it curls: every piece is nearly straight', curl.toFixed(0) + ' degrees at most'); ok(thin > 3, n + 'its great plates end broad, not in points', thin.toFixed(1) + ' m at least'); ok(tops[tops.length - 1] - tops[0] > 8 && step > 0.15, n + 'its plates end at different heights', tops.map(y => y.toFixed(0)).join(', ') + ' m');
  ok(held > 0 && body.every(P => P.eye[1] > 9 && P.eye[1] < 26), n + 'the spark hangs between the mast and the great plate', body.map(P => P.eye[1].toFixed(0)).join(', ') + ' m up'); ok(far < 9.5, n + 'the light reaches every part of its foot', far.toFixed(1) + ' m from its middle at most');
});
{ const top = FIN.v.length / CORNER; ok(max(...FIN.ix) < top && max(...FIN.rough) < top && top < 65536 && FIN.v.every(Number.isFinite), 'the mesh is sound', FIN.ix.length / 3 + ' triangles near, ' + FIN.rough.length / 3 + ' in shadows and on low'); }
head('How it moves');
{
  let bare = '', bad = '', most = 0, short = 99; for (const stage of [0, 1, 2]) for (const move of Object.keys(K.moves)) show(move, stage, (own, sand) => { const N = own.pose.nodes; for (let i = 0; i < N.length; i++) if (!Number.isFinite(N[i])) { bad ||= `${move} ${stage}: glass`; break; } for (let i = 0; i < sand.n * 9; i++) if (!Number.isFinite(sand.v[i])) { bad ||= `${move} ${stage}: sand`; break; } most = max(most, sand.n); short = min(short, ...own.pose.long); if (own.p[5] < 0.05 && own.p[6] < 0.05) for (let n = 0; n < STUMPS; n++) if (N[n * 3 * NODES * 4 + 1] > -1) bare ||= `piece ${n} in ${move}, stage ${stage}`; });
  ok(!bad, 'glass and sand have sound numbers in every move', bad); ok(!bare, 'no stump ever ends above the ground at its foot', bare); ok(most > 100 && most < 3000, 'the heap of sand fits its buffer', most + ' corners'); ok(short > 0.5, 'no piece ever shrinks to nothing', short.toFixed(1) + ' m at least');
  let out = 0, n = 0, down = 99; show('slam', 0, (own, sand, D) => { const e = D.e; if (e.state !== 'lunge' || e.strike < 0.5) return; for (let i = MAST; i < PIECES; i++) for (const k of [0.1, 0.4, 0.7, 0.95]) { const q = own.pose.point(i, k, 0, 0); n++; down = min(down, q[1]); if (hypot(q[0], q[2] + 6.5) > 6.2 + 1) out++; } });
  ok(n > 0 && out / n < 0.12, 'the slam brings the plates down on the marked ring', `${Math.round(100 * (1 - out / max(1, n)))}% of them inside`); ok(down < 1.5, 'and all the way to the ground', down.toFixed(1) + ' m');
}
{ let tall = 0, far = 0, a0 = 9, a1 = -9; show('low', 1, (own, sand, D) => { const e = D.e; if (e.state !== 'lunge' || e.strike > 0.6) return; for (let i = MAST; i < PIECES; i++) for (const k of [0.1, 0.4, 0.7, 0.98]) for (const x of [-0.9, 0.9]) { const q = own.pose.point(i, k, x, -1); tall = max(tall, q[1]); const r = hypot(q[0], q[2]); far = max(far, r); if (i === GREAT && k > 0.9) { const a = Math.atan2(q[0], -q[2]); a0 = min(a0, a); a1 = max(a1, a); } } }); ok(tall < 2, 'the low sweep stays low enough to be jumped', tall.toFixed(1) + ' m high at most'); ok(far > 11 && far < 14.5, 'and reaches as far as its mark', far.toFixed(1) + ' m'); ok(a1 - a0 > 1, 'and sweeps on past the front', `${(a0 * 57.3).toFixed(0)} to ${(a1 * 57.3).toFixed(0)} degrees`); }
{ const D = duel(12), m = D.A.me; K.tick(D.A, D.e, 0); ok(D.e.you === m && len(sub(m.foot, D.p.pos)) < 1 && dot(m.up, D.p.up) > 0.99, 'it knows where the traveller stands, so that its glass can wear away before him'); }
done();
