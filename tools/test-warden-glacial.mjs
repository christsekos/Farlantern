// The warden of the glacial worlds: node tools/test-warden-glacial.mjs
import { warden } from './warden-kit.mjs'; import { QuellLook } from '../game/js/quell.js'; import { CROWN, PARTS, N, LONG, JOINT, qrot } from '../game/js/wardens/glacial-crown.js'; import { GYRE, coil } from '../game/js/wardens/glacial.js'; import { Eye } from '../game/js/action.js'; import { Player } from '../game/js/player.js';
const { ok, head, duel, done, M, K, W, R: world, home } = await warden('glacial'), { mad, dot, sub, len, mul, add } = M;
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
head('Its falling spiral');
// The point of every blade in the world, from what the look hands to the shader.
const TIP = LONG.map((_, i) => { let at = null, part = 0; for (let j = 0; j < CROWN.v.length; j += 14) { const p = CROWN.v[j + 10]; if (CROWN.parts[p].kind !== 'plate' && CROWN.parts[p].i === i && (!at || CROWN.v[j + 1] < at[1])) { at = [CROWN.v[j], CROWN.v[j + 1], CROWN.v[j + 2]]; part = p; } } return { part, at }; });
const point = (own, i, cam) => { const { part: p, at: v } = TIP[i], G = own.gpu, j = p * 4, w = qrot([...G.uBQ.subarray(j, j + 4)], [v[0], v[1] * G.uBX[j + 2], v[2]].map(x => x * G.uBP[j + 3])); return [0, 1, 2].map(k => cam[k] + G.uBP[j + k] + w[k]); };
const level = (v, up) => len(mad(v, up, -dot(v, up)));
{
  const flat = ([a, r]) => [Math.cos(a) * r, Math.sin(a) * r], far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]); let near = 9, step = 0, worst = 0; for (const stage of [0, 1, 2]) for (const n of [GYRE.n[stage], GYRE.few[stage]]) { const L = coil(n, stage), P = L.map(flat); if (P.length !== n) near = 0; P.forEach((p, i) => { P.forEach((q, j) => { if (j > i) near = Math.min(near, far(p, q)); }); if (L[i][2] >= 0) step = Math.max(step, far(p, P[L[i][2]])); }); for (let x = -9; x <= 9; x += 0.5) for (let y = -9; y <= 9; y += 0.5) { const free = q => P.every(p => far(p, q) > GYRE.r + 0.3); let best = 99; for (let a = 0; a < 48; a++) for (let r = 0; r < 5; r += 0.25) { const q = [x + Math.cos(a / 48 * 6.2832) * r, y + Math.sin(a / 48 * 6.2832) * r]; if (r < best && free(q)) best = r; } worst = Math.max(worst, best); } }
  ok(near > 3.3 && step < 5, 'its places lie side by side along a spiral, never on top of each other', `${near.toFixed(1)} to ${step.toFixed(1)} m apart`); ok(worst < 3.4, 'from every place in it there is safe ground a few steps away', `${worst.toFixed(1)} m at most, 0.75 s at a walk`);
}
// The real look over the real rules, with every mark and every blade watched. play(frame) moves the traveller and may meddle.
const film = (stage, secs, play, o = {}) => {
  const D = duel(o.d || 11, stage, { seed: o.seed || 5, setting: o.setting || 'full' }), { p, A, e } = D, R = { frame: 0 }, Q = new QuellLook(R), seen = new Map(), out = { D, marks: 0, casts: 0, told: 9, late: 0, still: 0, bare: 0, miss: 0, sunk: 9, early: 99, order: 0, jump: 0, home: 0, struck: 0, cut: 0, swift: 0, fell: 0, left: 0 }; A.list.length = 1; A.list[0] = e; e.state = 'circle'; e.dissolve = 0; e.stage = stage; e.t = 0; e.ready = o.ready ?? 0.5; let was = null, spell = null, last = 0, t = 0;
  const step = () => {
    t += 1 / 60; R.frame++; if (e.state !== 'burn') { e.hp = e.max; e.stage = stage; } e.callT = 1e9; A.queue.length = 0; p.light = 300; const cam = mad(mad(p.pos, p.up, 3), p.f, -5); Q.draw([e], { pos: cam }, 1 / 60, 0.5, mad(p.pos, p.up, 1.2)); const own = Q.map.get(e).own, tips = LONG.map((_, i) => point(own, i, cam));
    if (e.gyre && e.gyre !== spell) { spell = e.gyre; out.casts++; last = -1; }
    for (const z of e.falls || []) { let m = seen.get(z); if (!m) { seen.set(z, (m = { t: z.t, age: z.age, n: 0 })); out.marks++; out.told = Math.min(out.told, z.T - z.t); if (!own.blades.some(b => b.fly && b.fly.z === z)) out.bare++; } else if (!z.done && !z.cut) { if (z.t <= m.t) out.still++; if (z.t > z.T + 0.05) out.late++; } m.t = z.t;
      const i = own.blades.findIndex(b => b.fly && b.fly.z === z), v = i < 0 ? null : sub(tips[i], z.p); if (v && !z.done && !z.cut && z.T - z.t > 0.3 && z.age > 0.6) out.early = Math.min(out.early, dot(v, z.up)); if (z.done && !m.done) { m.done = 1; out.struck++; if (z.j < last && z.by.gyre === spell && spell.at.length > 1) out.order++; last = z.j; if (v) { out.miss = Math.max(out.miss, level(v, z.up)); } else out.bare++; } if (z.done && z.age - z.T > 0.15 && z.age - z.T < 0.3 && v) { out.sunk = Math.min(out.sunk, -dot(v, z.up)); } if (z.cut && !m.cut) { m.cut = 1; out.cut++; m.fell = i >= 0 && own.blades[i].fly.fell; } if (m.fell && !m.down && v && dot(v, z.up) < 0) { m.down = 1; out.fell++; } }
    for (const z of A.zones) if (z.gyre && !seen.has(z)) out.bare++; if (was && t > 0.5) tips.forEach((q, i) => { const d = len(sub(q, was[i])); if (d > out.jump) { out.jump = d; out.who = i; } }); was = tips; out.left = own.blades.filter(b => b.fly).length; return play ? play(p, D, t, out) || {} : {};
  };
  p.run(secs, step); return out;
};
const pace = (p, { e }) => { const v = mad(sub(p.pos, e.pos), p.up, -dot(sub(p.pos, e.pos), p.up)), l = len(v) || 1; return { move: mul(v, (l < 10 ? 5 : l > 16 ? -5 : 0) / l) }; };
{
  // left to its own timing for more than three minutes in every shape
  const F = [0, 1, 2].map(stage => film(stage, 190, pace, { seed: 20 + stage })), all = k => F.map(q => q[k]), most = k => Math.max(...all(k)), least = k => Math.min(...all(k));
  ok(least('casts') > 12, 'it comes again and again', all('casts').join(', ') + ' spirals in 190 s'); ok(!most('still') && !most('late'), 'no mark ever stands still or outlives its time', `${all('marks').join(', ')} marks`); ok(least('told') >= 0.75, 'every place is marked in time', least('told').toFixed(2) + ' s at least'); ok(!most('bare') && F.every(q => q.struck + q.cut >= q.marks - 13), 'every mark has a blade of its own that comes down on it'); ok(!most('order'), 'they fall one after another along the spiral');
  ok(most('miss') < 1.2 && least('sunk') > 0.8, 'the point lands in the middle of its mark and stands in the ground', `${most('miss').toFixed(1)} m off at most, ${least('sunk').toFixed(1)} m deep at least`); ok(least('early') > 3, 'until then it hangs well over the head', least('early').toFixed(1) + ' m at least'); ok(most('jump') < 3, 'no blade ever jumps', `${most('jump').toFixed(2)} m from one picture to the next at most, while it falls`);
}
{
  // turned back in the middle: the others are called off, and nothing more strikes
  let hits = 0, stun = 0; const T = film(1, 7, (p, { A, e }, t, o) => { if (o.struck === 4 && !stun) { stun = t; A.turnT = 0.2; A.land(e, 9); hits = p.log.filter(q => q.type === 'hit').length; } return {}; }, { d: 12 }), D = T.D; ok(stun > 0 && T.cut > 3 && D.p.log.filter(q => q.type === 'hit').length === hits, 'turned back, it calls off the blades that still hang', `${T.cut} of ${T.marks}`); ok(T.fell > 0, 'but one that falls already comes down all the same', `${T.fell} did`);
  let once = 0; const S = film(1, 9, (p, { A, e }, t, o) => { if (o.casts) e.ready = 1e9; if (o.struck >= 4 && !once) { once = 1; A.turnT = 0.2; A.land(e, 9); } return {}; }, { d: 12 }); ok(S.left === 0 && S.cut > 0, 'and all of them fly home');
}
{
  // the next blow begins while blades of this one still fall
  const S = [0, 1, 2].map(stage => { let again = 0; return film(stage, 8, (p, { A, e, to }, t, o) => { if (o.casts === 1 && o.struck >= 3 && !again) { again = 1; A.begin(e, 'gyre', to()); } if (o.casts === 2) e.ready = 1e9; return pace(p, { e }); }, { d: 12 }); }); ok(S.every(q => q.casts === 2 && !q.still && !q.late && !q.cut && q.struck === q.marks), 'a new blow leaves the blades of the last one to their own end', S.map(q => `${q.struck} of ${q.marks}`).join(', '));
  const B = film(2, 6, (p, { A, e }, t, o) => { if (o.struck >= 3 && e.state !== 'burn') { A.shed(e); } return {}; }, { d: 12 }); ok(B.jump < 3 && !B.still, 'and so does its end', `${B.jump.toFixed(2)} m from one picture to the next at most`);
  const L = film(2, 30, pace, { setting: 'light' }); ok(L.marks / L.casts <= GYRE.few[2] && L.casts > 1, 'with danger on light fewer blades fall', `${Math.round(L.marks / L.casts)} instead of ${GYRE.n[2]}`);
}
head('What the traveller sees of it');
{
  // the game's own camera behind a traveller who stands under it, beside it and some way off
  const share = (stage, d, face) => { const D = duel(d, stage), { p, A, e } = D, R = { frame: 0 }, Q = new QuellLook(R), P = new Player(W, world), eye = new Eye(W), cam = { pos: [0, 0, 0], fov: 1.05 }; P.third = true; A.list.length = 1; A.list[0] = e; e.state = 'circle'; e.stage = stage; e.dissolve = 0; P.place(home, W.dir(home, p.pos), mul(D.to(), -1)); let n = 0, spark = 0, glass = 0, t = 0; const own = () => Q.map.get(e).own;
    p.run(9, () => { t += 1 / 60; R.frame++; e.ready = e.callT = 1e9; e.stage = stage; A.queue.length = 0; if (d < 3) { e.vel = [0, 0, 0]; e.pos = W.at(home, W.dir(home, mad(p.pos, p.f, d)), W.surface(home, W.dir(home, mad(p.pos, p.f, d)))); } P.place(home, W.dir(home, p.pos), M.rotAxis(mul(D.to(), -1), p.up, face)); P.camera(cam, 1 / 60, {}); eye.update(cam, P, { foe: e, dark: [e], fight: true, k: 0 }, 1 / 60); const F = cam.f.f ? cam.f : M.frame(cam.f, p.up); Q.draw([e], cam, 1 / 60, 0, mad(p.pos, p.up, 1.2)); if (t < 5) return {}; const G = own().gpu, T = Math.tan(cam.fov / 2), see = (x, y, z) => { const v = [x, y, z], q = dot(v, F.f); return q > 0 && Math.abs(dot(v, F.r) / q / T) < 1.7 && Math.abs(dot(v, F.u) / q / T) < 0.95; }; n++; if (see(...G.uHeart)) spark++; for (let i = 0; i < PARTS; i++) if (see(...G.uBP.subarray(i * 4, i * 4 + 3))) glass += 1 / PARTS; return {}; }); return { spark: spark / n, glass: glass / n }; };
  const say = []; let spark = 1, glass = 1; for (const stage of [0, 1, 2]) for (const d of [1.5, 7, 13, 22]) { const q = share(stage, d, 0); spark = Math.min(spark, q.spark); glass = Math.min(glass, q.glass); say.push(`${stage}/${d}: ${(q.spark * 100).toFixed(0)}/${(q.glass * 100).toFixed(0)}`); } if (process.argv.includes('--say')) console.log(say.join('  '));
  ok(spark > 0.97, 'its spark is in the picture, right under it as well as from afar', `${(spark * 100).toFixed(0)}% of the time at least`); ok(glass > 0.3, 'and so is a good part of its glass', `${(glass * 100).toFixed(0)}% of its pieces at least`);
}
done();
