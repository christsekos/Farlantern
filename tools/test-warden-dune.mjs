// The warden of the dune worlds: node tools/test-warden-dune.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { Pose, SHAPES, SPLINTS, MAIN, NODES, FIN } from '../game/js/wardens/dune-fin.js'; import { Sand } from '../game/js/wardens/dune-sand.js';
const { ok, head, duel, done, M, K } = await warden('dune'), { mad, len, sub, dot } = M, { max, min, abs, hypot, sin, cos, PI } = Math;

// Plays a move by the real rules with the real look and calls see(look, sand, duel) after every frame.
const show = (move, stage, see, d = 12) => { const D = duel(d, stage), R = { frame: 0 }, Q = new QuellLook(R); D.try(move, () => { R.frame++; Q.draw([D.e], { pos: mad(mad(D.p.pos, D.p.up, 3), D.p.f, -5) }, 1 / 60, 0.5, mad(D.p.pos, D.p.up, 1.2)); see(Q.state(D.e).own, Sand.of(Q.fx), D); return {}; }); };

head('Its fin');
{
  const still = { spin: 0, leanX: 0, leanZ: 0, sink: 0.35, roll: 1, bow: 0, open: 0, swell: 0.42 }, body = []; let worst = 0, side = 0, thin = 9, low = 99, high = 0;
  for (const t of [0, 2.5, 5, 7.5]) {
    const P = new Pose().set(SHAPES[0], { ...still, t }), pts = []; for (let n = 0; n < SPLINTS; n++) for (let k = 0; k <= 1.0001; k += 1 / 60) for (const x of [-1, -0.6, -0.2, 0.2, 0.6, 1]) pts.push(P.point(n, min(1, k), x, 0)); const up = pts.filter(p => p[1] > 0); high = max(high, ...up.map(p => p[1])); low = min(low, max(...up.map(p => p[1]))); body.push(P);
    // the outline as a picture of half-metre squares, laid over its own mirror image
    for (let a = 0; a < 8; a++) { const c = cos(a / 8 * PI * 2), s = sin(a / 8 * PI * 2), U = up.map(p => [p[0] * c + p[2] * s, p[1]]), mid = (min(...U.map(u => u[0])) + max(...U.map(u => u[0]))) / 2, cell = m => { const o = new Set(); for (const [x, y] of U) for (const e of [-0.25, 0.25]) o.add(Math.round((m * (x - mid) + e) * 1.5) * 100 + Math.round(y * 1.5)); return o; }, A = cell(1), B = cell(-1); let both = 0; for (const q of A) if (B.has(q)) both++; const same = both / (A.size + B.size - both); if (same > worst) { worst = same; side = a * 45; } const wide = y0 => { const row = U.filter(u => abs(u[1] - y0) < 1).map(u => u[0]); return max(...row) - min(...row); }; thin = min(thin, wide(18)); }
  }
  ok(worst < 0.8, 'its outline is lopsided from all eight sides', `${Math.round(worst * 100)}% at most covers its own mirror image, seen from ${side} degrees`); ok(thin > 3.5, 'and never a spike: it is still broad 18 m up', thin.toFixed(1) + ' m at least'); ok(low > 22 && high < 32, 'it stands 22 to 32 m high', `${low.toFixed(1)} to ${high.toFixed(1)} m`);
  const eye = body.map(P => P.eye), far = max(...body.flatMap(P => P.foot.map(f => hypot(f[0], f[1])))); ok(eye.every(e => e[1] > 14 && e[1] < 26), 'the spark hangs high in the roll of the crest', eye.map(e => e[1].toFixed(0)).join(', ') + ' m'); ok(far < 9.5, 'the light reaches every part of its foot', far.toFixed(1) + ' m from its middle at most');
  ok(max(...FIN.ix) < FIN.v.length / 8 && max(...FIN.rough) < FIN.v.length / 8 && FIN.v.every(Number.isFinite), 'the mesh is sound', FIN.ix.length / 3 + ' triangles near, ' + FIN.rough.length / 3 + ' in shadows and on low');
}
head('How it moves');
{
  let bare = '', bad = '', most = 0; for (const stage of [0, 1, 2]) for (const move of Object.keys(K.moves)) show(move, stage, (own, sand) => { const N = own.pose.nodes; for (let i = 0; i < N.length; i++) if (!Number.isFinite(N[i])) { bad ||= `${move} ${stage}: glass`; break; } for (let i = 0; i < sand.n * 9; i++) if (!Number.isFinite(sand.v[i])) { bad ||= `${move} ${stage}: sand`; break; } most = max(most, sand.n); for (let n = 0; n < SPLINTS; n++) if (N[n * 3 * NODES * 4 + 1] > -1) bare ||= `splint ${n} in ${move}, stage ${stage}`; });
  ok(!bad, 'glass and sand have sound numbers in every move', bad); ok(!bare, 'no splint ever ends above the ground at its foot', bare); ok(most > 100 && most < 3000, 'the heap of sand fits its buffer', most + ' corners');
  let out = 0, n = 0, down = 99; show('slam', 0, (own, sand, D) => { const e = D.e; if (e.state !== 'lunge' || e.strike < 0.5) return; for (let i = 0; i < MAIN - 2; i++) for (const k of [0.75, 0.85, 0.95]) { const q = own.pose.point(i, k, 0, 0); n++; down = min(down, q[1]); if (hypot(q[0], q[2] + 6.5) > 6.2 + 1.5) out++; } });
  ok(n > 0 && out / n < 0.12, 'the slam brings the crest down on the marked ring', `${Math.round(100 * (1 - out / max(1, n)))}% of it inside`); ok(down < 1.5, 'and all the way to the ground', down.toFixed(1) + ' m');
}
{ const D = duel(12), m = D.A.me; K.tick(D.A, D.e, 0); ok(D.e.you === m && len(sub(m.foot, D.p.pos)) < 1 && dot(m.up, D.p.up) > 0.99, 'it knows where the traveller stands, so that its glass can wear away before him'); }
done();
