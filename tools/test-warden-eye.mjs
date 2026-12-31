// Does the fight camera show each warden, and not only its flank? node tools/test-warden-eye.mjs [world ...]
// A stand-in traveller circles the second stage of each warden, dodges some of its blows and turns the head at a hand's pace. No picture is drawn.
import { warden } from './warden-kit.mjs'; import { Eye } from '../game/js/action.js'; import { Player } from '../game/js/player.js'; import { wardenOf, WARDENS } from '../game/js/wardens/index.js';
const ask = process.argv.slice(2), worlds = ask.length ? ask : Object.keys(WARDENS), WIDE = { lumen: 50 }; /* its petals span 13 m: it may fill the picture more often than the rest */ let end = null;
for (const kind of worlds) {
  const { ok, duel, keen, W, M, home, done } = await warden(kind), { sub, dot, mad, len, norm, mul, cross, rotAxis } = M, spins = []; end = done; let n = 0, fill = 0, tight = 0, seen = 0, bad = 0;
  for (let s = 0; s < 2; s++) {
    const { p, A, e } = duel(11 + s * 5, 1, { seed: 60 + s * 11 }), P = new Player(W, home), eye = new Eye(W), cam = { pos: [0, 0, 0], fov: 1.05 }, act = keen(0.6); P.third = true; e.ready = 0.6 + s * 0.5; let head = [...p.f], t = 0, last = null;
    P.place(home, W.dir(home, p.pos), head);
    p.run(26, q => {
      t += 1 / 60; e.hp = e.max; if (e.state !== 'burn') e.stage = 1; e.callT = 1e9; A.queue.length = 0; A.list.length = 1; A.list[0] = e; p.light = 300;
      const r = { ...act(q) }, up = p.up, level = v => mad(v, up, -dot(v, up)), sk = wardenOf(kind).skirt(e) + 0.5, v0 = level(sub(p.pos, e.pos)), l0 = len(v0) || 1, o = mul(v0, 1 / l0), dodge = r.move && len(r.move) > 6;
      // Nobody walks in over its skirt, and a player keeps moving round it.
      if (!dodge) r.move = mad(mul(o, Math.max(-5, Math.min(5, (Math.max(sk + 1.5, 6 + 3 * Math.sin(t * 0.5 + s)) - l0) * 1.5))), cross(up, o), 4.5 * Math.sin(t * 0.37 + s * 1.7)); const inn = dot(r.move, o); if (l0 < sk) r.move = mad(r.move, o, 3 - Math.min(0, inn)); else if (l0 < sk + 0.4 && inn < 0) r.move = mad(r.move, o, -inn);
      const f = norm(level(dodge ? r.move : sub(e.pos, p.pos))), h = norm(level(head)), y = Math.atan2(dot(cross(h, f), up), dot(h, f)); head = rotAxis(h, up, Math.max(-0.07, Math.min(0.07, y * 0.12)));
      P.place(home, W.dir(home, p.pos), head); P.camera(cam, 1 / 60, {}); eye.update(cam, P, { foe: A.focus(), dark: A.list, rocks: A.rocks, beasts: [], fight: true, lamp: A.hold?.L, k: 0.3 }, 1 / 60); if (t < 3) return r;
      const E = wardenOf(kind).eye(e), v = sub(cam.pos, e.pos), l = len(level(v)), F = level(cam.f.f), w = mul(level(v), -1), H = Math.atan(Math.tan(cam.fov / 2) * 1.6), half = l > E.r ? Math.asin(E.r / l) : 1.57, off = Math.abs(Math.atan2(dot(cross(F, w), up), dot(F, w))), g = norm(F);
      n++; if (![...cam.pos, ...cam.f.f].every(Number.isFinite)) bad++; if (Math.max(0, Math.min(off + half, H) - Math.max(off - half, -H)) / (2 * H) > 0.45) fill++; if (len(sub(mad(p.pos, up, 1.2), cam.pos)) < 3.2) tight++; if (off < H * 0.95) seen++; if (last) spins.push(Math.acos(Math.min(1, dot(g, last))) * 60); last = g; return r;
    }, 1 / 60);
  }
  spins.sort((a, b) => a - b); const pc = x => 100 * x / n, top = spins[Math.floor(spins.length * 0.99)], lim = WIDE[kind] || 25;
  ok(bad === 0 && n > 1000, 'the camera is always somewhere', n + ' frames'); ok(pc(fill) < lim, 'it rarely fills the picture', pc(fill).toFixed(0) + '% of the time, allowed ' + lim); ok(pc(seen) > 88, 'it stays in sight', pc(seen).toFixed(0) + '%'); ok(pc(tight) < 8, 'the camera seldom comes right up behind the traveller', pc(tight).toFixed(0) + '%'); ok(top < 6.5, 'the view never whips round', top.toFixed(1) + ' rad/s at the 99th percentile');
}
end();
