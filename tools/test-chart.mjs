// The star chart always leads back: to the star one came from, and to the first star of all. Run: node tools/test-chart.mjs
import { neighbours, reach, makeSystem } from '../game/js/universe.js';
import { fresh, tidy } from '../game/js/save.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const fine = L => L.every(q => [q.x, q.y, q.ly].every(Number.isFinite) && q.ly >= 3 && Math.hypot(q.x, q.y) > 0 && q.name && q.star && q.worlds.length), seeds = L => L.map(q => q.seed);
// what enter() in game.js does on arrival
const arrive = (s, to) => { s.visited[to] = s.visited[to] || s.seed || 1; s.seed = to; };
{ const L = reach(1, { 1: 1 }); ok(L.length === 9 && !L.some(q => q.back || q.seed === 1 || q.visited), 'the first star shows its nine and not itself'); }
let slow = 0; for (let run = 0; run < 6; run++) { // out along a path of its own, then all the way back, one star at a time
  const s = fresh(), path = [1]; for (let i = 0; i < 12; i++) { const L = reach(s.seed, s.visited), go = L.filter(q => !q.back)[(run * 5 + i * 7) % 9]; arrive(s, go.seed); path.push(go.seed); }
  const t = performance.now(), L = reach(s.seed, s.visited); slow = Math.max(slow, performance.now() - t); ok(fine(L) && new Set(seeds(L)).size === L.length && !seeds(L).includes(s.seed), 'every star once, none is this one');
  ok(L.some(q => q.seed === 1 && q.first && q.visited), 'the first star is one jump away after twelve'); const kept = tidy(JSON.parse(JSON.stringify(s))); ok(JSON.stringify(kept.visited) === JSON.stringify(s.visited), 'the way back is saved');
  for (let i = path.length - 2; i >= 0; i--) { const R = reach(s.seed, kept.visited), q = R.find(q => q.seed === path[i]); ok(q && q.visited, `run ${run}: back to star ${i}`); const f = R.filter(q => !q.back).length; ok(f === 9, 'the nine are still there'); arrive(s, path[i]); }
  for (let i = 1; i < path.length; i++) ok(reach(path[i - 1], s.visited).some(q => q.seed === path[i] && q.visited), 'and out again to a star one knows');
}
{ // the way back is the way there, turned round
  const q = neighbours(1)[3], b = reach(q.seed, { 1: 1, [q.seed]: 1 }).find(o => o.seed === 1), l = Math.hypot(q.x, q.y); ok(Math.abs(b.ly - q.ly) < 1e-9 && Math.abs(b.x / b.ly + q.x / l) < 1e-9 && Math.abs(b.y / b.ly + q.y / l) < 1e-9, 'same distance, opposite direction'); ok(b.name === makeSystem(1).name, 'it has its name'); }
{ const far = neighbours(neighbours(neighbours(1)[2].seed)[4].seed)[7].seed, L = reach(far, { 1: 1, [far]: 1 }); ok(fine(L) && L.filter(q => q.back).length === 1 && L.some(q => q.first), 'an older save gets the way home'); }
for (const v of [undefined, {}, { 5: 5 }, { 5: 6, 6: 5 }, { 5: 'x' }, { 5: -3 }, { 5: null }, { 5: 1e99 }, { 5: true }]) { let L = null; const t = performance.now(); try { L = reach(5, v); } catch (e) { console.log(e.message); } ok(L && fine(L) && L.some(q => q.seed === 1) && !seeds(L).includes(5), 'a damaged save still leads home: ' + JSON.stringify(v)); ok(performance.now() - t < 500, 'and at once'); }
ok(slow < 150, 'the chart opens at once: ' + slow.toFixed(0) + ' ms'); console.log(bad ? `${bad} of ${n} FAILED` : `All ${n} passed`, `(slowest chart ${slow.toFixed(0)} ms)`); process.exit(bad ? 1 : 0);
