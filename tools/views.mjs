// Captures named views of the running game, several browsers at a time.
//   node tools/views.mjs shots/set1 start orbit water        (names from VIEWS below)
//   node tools/views.mjs shots/set1 --q=medium --gpu=low --prof all
import { open } from './browser.mjs';
export const VIEWS = {
  start: { start: 1, alt: 2, sunEl: 14, sunAz: 80, pitch: 6 },
  noon: { start: 1, alt: 2, sunEl: 55, sunAz: 60, pitch: 2 },
  dusk: { start: 1, alt: 2, sunEl: 2.5, sunAz: 25, pitch: 8 },
  night: { start: 1, alt: 2, sunEl: -22, sunAz: 200, pitch: 10 },
  grass: { start: 1, alt: 1.2, sunEl: 20, sunAz: 40, pitch: -8, yaw: 70 },
  hill: { start: 1, alt: 60, sunEl: 25, sunAz: 100, pitch: -8, yaw: 200 },
  air: { start: 1, alt: 900, sunEl: 25, sunAz: 100, pitch: -10, yaw: 30 },
  high: { start: 1, alt: 9000, sunEl: 25, sunAz: 100, pitch: -22, yaw: 30 },
  edge: { start: 1, alt: 60000, sunEl: 20, sunAz: 60, pitch: -28 },
  orbit: { start: 1, alt: 520000, sunEl: 35, sunAz: 60, pitch: -62 },
  planet: { start: 1, alt: 1500000, sunEl: 40, sunAz: 70, pitch: -90 }
};
for (const [n, id] of [['barren', 2], ['glacial', 3], ['dune', 4], ['lumen', 5], ['ember', 6], ['tidal', 7]]) { VIEWS[n] = { find: id, alt: 2, sunEl: 22, sunAz: 70, pitch: 5 }; VIEWS[n + 'Air'] = { find: id, alt: 700, sunEl: 28, sunAz: 70, pitch: -10 }; VIEWS[n + 'Night'] = { find: id, alt: 2, sunEl: -16, sunAz: 160, pitch: 8 }; }

const [, me, ...argv] = process.argv;
if (import.meta.url.endsWith(me?.split(/[\\/]/).pop() || '\0')) {
  const opt = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })), pos = argv.filter(a => !a.startsWith('--')), dir = pos.shift(), names = pos[0] === 'all' ? Object.keys(VIEWS) : pos, t0 = Date.now();
  const size = (opt.size || '1600x900').split('x').map(Number), n = Math.min(+(opt.jobs || 2), names.length), queue = [...names];
  await Promise.all(Array.from({ length: n }, async () => {
    const b = await open({ size, gpu: opt.gpu || 'high' });
    try {
      await b.goto(`game/index.html?dev=1&q=${opt.q || 'high'}&seed=${opt.seed || 1}`); await b.wait('window.FL&&(FL.booted||FL.error)', 45000); const err = await b.eval('FL.error||""'); if (err) throw new Error(err);
      for (let v; (v = queue.shift());) { const o = VIEWS[v]; if (!o) { console.log('no view', v); continue; } await b.eval(`FL.view(${JSON.stringify(o)})`); const s = await b.eval(`FL.settled(${opt.frames || 40})`); await b.shot(`${dir}/${v}.jpg`); const p = opt.prof ? await b.eval('FL.R.g.profile(20)') : ''; console.log(v.padEnd(12), `${s.ms} ms to settle, ${s.patches} patches, ${s.w}x${s.h}, exposure ${await b.eval('FL.exposure()')}`, p ? JSON.stringify(p) : ''); }
    } catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 1500)); }
    const bad = [...new Set(b.logs())].filter(x => !/favicon/.test(x)); if (bad.length) console.log(bad.slice(0, 8).join('\n').slice(0, 2500)); await b.close();
  }));
  console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
