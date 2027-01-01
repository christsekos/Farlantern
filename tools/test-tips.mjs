// The lessons for new players: node tools/test-tips.mjs
import { M, ok, keen, still, masher, begin, over, done, head, home, W } from './action-kit.mjs';
import { Tips, fightTips, roamTips } from '../game/js/tips.js';
import { parseHint } from '../game/js/ui.js';
const base = { mode: 'foot', clock: 99, light: 40, speed: 0, jet: false, alt: 2, shipAlt: 0, pulse: 0, awake: false, litHere: false, lamp: 1e30, dark: 1e30, last: false, visited: 1, fallen: false };
// How a lesson behaves
head('One at a time, long enough to read');
{
  const T = {}, t = new Tips(), a = { id: 'a', text: 'A', on: true }, b = { id: 'b', text: 'B', on: true }; ok(t.step(0.1, [a, b], T) === 'A', 'the most important comes first'); a.on = false; ok(t.step(1, [a, b], T) === 'A', 'it stays long enough to be read'); t.step(3, [a, b], T); ok(t.step(0.1, [a, b], T) === 'B', 'then the next one has its turn');
  a.on = true; a.now = true; ok(t.step(0.1, [a, b], T) === 'A', 'an urgent one pushes in at once'); a.on = false; a.brief = true; ok(t.step(0.1, [a, b], T) === 'B', 'and a brief one goes with its moment'); b.done = true; ok(t.step(0.1, [a, b], T) === null && T.b === 1, 'what has been done is learned'); b.done = false; ok(t.step(0.1, [a, b], T) === null, 'and never comes back');
  const u = new Tips(), c = { id: 'c', text: 'C', on: true, long: 5 }; let s = 0; while (u.step(0.1, [c], T)) s += 0.1; ok(s > 4.8 && s < 5.3 && T.c, 'a lesson with nothing to do ends once it was read', s.toFixed(1) + ' s');
}
// Which one comes when nothing is wrong
head('Walking about');
{
  const say = (o, T = {}) => new Tips().step(0.1, roamTips({ ...base, ...o }, T), T) || '', all = { walk: 1, scan: 1, jet: 1, lantern: 1, board: 1, fly: 1, pulse: 1, guide: 1 };
  ok(/to walk/.test(say({ clock: 1 })), 'a new player first learns to walk'); ok(/ran? out|runs out/.test(say({ fallen: true, light: 25, lamp: 13, litHere: true })), 'after a fall it says why'); ok(/by itself/.test(say({ light: 20, lamp: 13, litHere: true }, { ...all })), 'low light beside a lit lantern: it comes back'); ok(/crystals/.test(say({ light: 12, litHere: true }, { ...all })) && /scan/.test(say({ light: 12 }, { ...all })), 'low light elsewhere: where to find more');
  ok(/draw/.test(say({ lamp: 13, litHere: true, light: 60 }, { ...all })) && !say({ lamp: 13, litHere: true, light: 60 }, { ...all, draw: 1 }), 'drawing light from a lantern, until it has been done'); ok(/warden/.test(say({ last: true, dark: 90 }, { ...all })) && !say({ last: true, dark: 900 }, { ...all }), 'a warning before the last lantern, not from afar'); ok(/star chart/.test(say({ light: 120, awake: true }, { ...all })) && !say({ light: 120, awake: true, visited: 2 }, { ...all }), 'where to go with 100 light'); ok(!say({}, { ...all }), 'somebody who knows everything is left alone'); ok(/^G leads/.test(say({}, { ...all, guide: 0 })) && !/^G leads/.test(say({ goal: true }, { ...all, guide: 0 })) && !/^G leads/.test(say({ dark: 30 }, { ...all, guide: 0 })) && !/^G leads/.test(say({}, { ...all, guide: 0, lantern: 0 })), 'being led: after the first lantern, until it has been used'); ok(/F lands/.test(say({ mode: 'ship', near: true }, { ...all })) && !/F lands the ship/.test(say({ near: true }, { ...all })), 'over the chosen place: how to land'); ok(/^Climb first/.test(say({ mode: 'ship', far: true, alt: 300 }, { ...all })) && !/^Climb first/.test(say({ mode: 'ship', far: true, alt: 12000 }, { ...all })) && !/^Climb first/.test(say({ mode: 'ship', alt: 300 }, { ...all })), 'a far lantern: climb first'); ok(/boosts/.test(say({ mode: 'ship', shipAlt: 20 }, {})) && !/lantern|crystals/.test(say({ mode: 'ship', light: 5 }, { fly: 1 })), 'the ship has lessons of its own');
}
{
  const say = (o, T = {}) => new Tips().step(0.1, roamTips({ ...base, mode: 'ship', clock: 99, ...o }, T), T) || '', all = { fly: 1, pulse: 1, 'tip.jump': 1 };
  ok(/no ground/.test(say({ gas: true, port: 'Testholm', alt: 9100, light: 300 })) && /Testholm/.test(say({ gas: true, port: 'Testholm', alt: 9100 })), 'over a gas giant: no ground here, and where there is'); ok(/star chart/.test(say({ gas: true, port: '', alt: 9100 }, { ...all })), 'nowhere to land in this system: the star chart');
  ok(!/no ground/.test(say({ alt: 9100 })) && /pulse drive/.test(say({ gas: true, port: 'Testholm', alt: 90000 }, { fly: 1, 'tip.jump': 1 })), 'not over other worlds, and out in space the pulse drive'); const t = new Tips(), T = { ...all }; let s = 0; while (s < 60 && t.step(0.1, roamTips({ ...base, mode: 'ship', gas: true, port: 'Testholm', alt: 9100 }, T), T)) s += 0.1; ok(s > 12 && s < 16 && T['tip.gas'], 'it is said once', s.toFixed(0) + ' s');
}
// Whole fights, watched
const watch = (p, sec, habit, stop) => { const t = new Tips(), T = {}, got = new Map(), log = []; let last = null, since = 0, short = 0; p.run(sec, habit, 1 / 60, q => { const A = q.A; if (A.taught !== T) { A.taught = T; } const x = !A.down && !A.hint ? t.step(1 / 60, A.fight ? fightTips(A, T) : [], T) : null; if (x !== last) { log.push([q.t, x, A.hold?.warden?.state]); last = x; } if (x) got.set(x, (got.get(x) || 0) + 1 / 60); return stop && stop(q); }); return { got, log, T, has: r => [...got.keys()].some(k => r.test(k)) }; };
head('In a fight');
{
  let p = begin(0, { light: 40 }), w = watch(p, 60, keen(0.65), over); ok(w.has(/Stay close/) && w.has(/sweep/) && p.clean, 'the first lantern teaches to stay and to sweep', [...w.got.keys()].length + ' lessons'); ok(w.T.sweep && w.T.gather !== 0, 'and they are learned by doing');
  p = begin(0, { light: 40 }); w = watch(p, 90, masher, over); ok(w.has(/send a wave/), 'who only clicks is told about gathering'); p = begin(2, { light: 14 }); w = watch(p, 8, still); ok(w.has(/light is your life/), 'low light in a fight: how to win some back');
  p = begin(1, { light: 200 }); w = watch(p, 9, q => ({ move: M.mul(q.L.f.f, -9) })); ok(w.has(/Go back/), 'walking away: the flame shrinks');
  // the hint to strike must come exactly while blows count in full
  p = begin(4, { light: 300 }); p.run(90, q => ({ ...keen(0.8)(q) }), 1 / 60, q => q.A.hold?.warden || over(q)); let good = 0, bad = 0, open = 0; const T = {}, t = new Tips(); p.run(60, q => { q.light = 300; return q.A.hold?.warden?.state === 'rest' ? { ...still(q) } : still(q); }, 1 / 60, q => { const A = q.A, e = A.hold?.warden; A.taught = T; if (!e) return over(q); const x = A.hint ? null : t.step(1 / 60, fightTips(A, T), T), rest = e.state === 'rest' || e.state === 'stun'; if (rest) open++; if (x && /Now!/.test(x)) rest ? good++ : bad++; return false; });
  ok(good > 60 && !bad, 'the call to strike comes only while the warden rests', `${(good / 60).toFixed(1)} s of ${(open / 60).toFixed(1)} s`); const h0 = p.A.hold?.warden; if (h0) { h0.state = 'rest'; h0.t = 0; T.open = 0; h0.paid = false; for (let i = 0; i < 9; i++) p.A.hurt(h0, 0.01, p.pos); if (T.open !== 1) T.open = NaN; for (let i = 0; i < 2; i++) { h0.paid = false; p.A.hurt(h0, 0.01, p.pos); } } ok(T.open === 3 && !/Now!/.test(t.step(0.1, fightTips(p.A, T), T) || ''), 'and stops after three openings were used, however many strikes each');
}
head('The words');
{
  const texts = new Set([...roamTips({ ...base }, {}), ...roamTips({ ...base, litHere: true }, {})].map(q => q.text)); const p = begin(1); for (const q of fightTips(p.A, {})) texts.add(q.text); ok([...texts].every(x => x.length <= 90), 'short enough for one line', Math.max(...[...texts].map(x => x.length)) + ' letters at most'); ok(parseHint('Hold [Click] near').some(q => q.key === 'Click') && parseHint('[Right click] just').some(q => q.key === 'Right click'), 'mouse buttons are drawn as keys'); ok(new Set([...roamTips(base, {}), ...fightTips(p.A, {})].map(q => q.id)).size === roamTips(base, {}).length + fightTips(p.A, {}).length, 'no two lessons share a name');
}
done();
