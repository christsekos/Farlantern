// Checks how the quality follows the speed, with pretend computers: node tools/test-pace.mjs
import { Pace, LEVELS } from '../game/js/pace.js'; import { readFileSync } from 'node:fs';
let bad = 0, n = 0; const ok = (c, t, x = '') => { n++; if (!c) bad++; console.log((c ? '  ok   ' : '  FAIL ') + t + (x !== '' ? '  (' + x + ')' : '')); };
const COST = { ultra: 1.6, high: 1, medium: 0.75, low: 0.5, lowest: 0.34 };
// A computer that needs `slow` times 10 ms for High, `cpu` ms whatever the picture, on a display of hz. Frames end on display ticks.
const play = (p, s, { slow = 1, cpu = 0, hz = 60, log } = {}) => { const tick = 1000 / hz; let t = 0, jolts = 0, sum = 0, k = 0; while (t < s) { const need = Math.max(cpu, 10 * slow * COST[p.level] * p.dyn ** 1.6), at = Math.max(p.cap ? Math.ceil((p.cap - 2.5) / tick - 1e-6) * tick : tick, Math.ceil(need / tick - 1e-6) * tick); t += at / 1000; if (p.step(at / 1000, at)) { jolts++; if (log) log.push(t.toFixed(0) + 's ' + p.level + ' ' + p.dyn); } if (t > s - 10) { sum += at; k++; } } return { jolts, ms: sum / k }; };
const auto = (top = 'high', cap = 0) => { const p = new Pace(); p.choose(top, true, cap); return p; };
for (const hz of [60, 144]) {
  let p = auto(), r = play(p, 120, { hz }); ok(p.level === 'high' && !r.jolts, hz + ' Hz: a fast computer stays on High');
  let log = []; p = auto(); r = play(p, 120, { hz, slow: 4, log }); ok(p.dyn === 1 && r.ms < 24, hz + ' Hz: four times slower (on battery) it gets smooth and stays sharp', log.join(', ') + '; ' + (1000 / r.ms).toFixed(0) + ' a second');
  p = auto(); play(p, 60, { hz, slow: 4 }); const low = p.level; p.power(true); r = play(p, 60, { hz }); ok(p.level === 'high' && low !== 'high', hz + ' Hz: plugged in again it climbs back to High', low + ' to ' + p.level);
  p = auto(); r = play(p, 20, { hz, slow: 4 }); ok(r.ms < 24, hz + ' Hz: that takes less than 20 seconds');
  p = auto(); r = play(p, 600, { hz, slow: 2.4 }); ok(r.jolts < 14, hz + ' Hz: between two levels it does not swing back and forth', r.jolts + ' changes in ten minutes');
  p = auto(); r = play(p, 100, { hz, cpu: 45 }); ok(p.level === 'high' && p.dyn === 1, hz + ' Hz: when the picture is not the cause, it is not made worse for nothing', r.jolts + ' changes');
  p = auto('low'); r = play(p, 60, { hz, slow: 20 }); ok(p.level === 'lowest' && p.dyn === 0.74, hz + ' Hz: only a very weak computer gives up some sharpness, never below 74%', (1000 / r.ms).toFixed(0) + ' a second');
  p = auto('low'); play(p, 300, { hz, slow: 0.5 }); ok(p.level === 'low', hz + ' Hz: a weak chip never climbs above where it starts');
  p = new Pace(); p.choose('high', false); play(p, 60, { hz, slow: 4 }); ok(p.level === 'high' && p.dyn >= 0.74, hz + ' Hz: a level chosen by hand stays');
  p = auto('high', 1000 / 30); r = play(p, 100, { hz }); ok(p.level === 'medium' && !r.jolts && r.ms > 32 && r.ms < 35.5, hz + ' Hz: the battery saver holds a steady rate', (1000 / r.ms).toFixed(1) + ' a second');
  p = auto('high', 1000 / 30); r = play(p, 60, { hz, slow: 6 }); ok(r.ms < 40, hz + ' Hz: and goes lower where it must', p.level + ', ' + (1000 / r.ms).toFixed(0) + ' a second');
}
{ const p = auto(); p.step(0.016, NaN); p.ft = 16; for (const x of [0, 1e9, 5]) p.step(0.016, x); ok(Number.isFinite(p.ft), 'odd frame times do no harm'); const src = readFileSync(new URL('../game/js/renderer.js', import.meta.url), 'utf8'); ok(LEVELS.every(l => new RegExp('^  ' + l + ': \\{', 'm').test(src)), 'every level exists in the renderer'); }
console.log(bad ? `${bad} of ${n} FAILED` : `All ${n} passed`); process.exit(bad ? 1 : 0);
