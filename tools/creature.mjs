// Contact sheet of one species, rendered in the studio.
//   node tools/creature.mjs strider shots/c/strider.jpg                 six standard views
//   node tools/creature.mjs strider out.jpg --set=night|walk|acts|lods|head
//   node tools/creature.mjs strider out.jpg --cells='[{"act":"run","az":90}]' --cols=1 --pal=lumen --seed=3
import { open } from './browser.mjs';
const [id, out, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
const SETS = {
  main: [{ az: 35, el: 6 }, { az: 90, el: 4, act: 'walk' }, { az: 8, el: 4 }, { at: 'head', az: 50, el: 4, look: 'cam' }, { az: 150, el: 22 }, { az: 60, el: 5, act: 'run' }],
  night: [{ az: 35, el: 6, night: 1 }, { az: 90, el: 4, act: 'show', night: 1 }, { at: 'head', az: 40, night: 1, look: 'cam' }],
  walk: [0, 1, 2, 3, 4, 5].map(i => ({ act: 'walk', az: 90, el: 3, t: 4 + i * 0.22 })),
  run: [0, 1, 2, 3, 4, 5].map(i => ({ act: 'run', az: 90, el: 3, t: 4 + i * 0.11 })),
  acts: ['rest', 'feed', 'call', 'show', 'alert', 'turn'].map(act => ({ act, az: 55, el: 8 })),
  lods: [0, 1, 2].map(lod => ({ lod, az: 60, el: 6 })),
  head: [{ at: 'head', az: 10 }, { at: 'head', az: 55, look: 'cam' }, { at: 'head', az: 90 }]
};
const cells = o.cells ? JSON.parse(o.cells) : SETS[o.set || 'main'], cols = +(o.cols || Math.min(3, cells.length)), rows = Math.ceil(cells.length / cols), b = await open({ size: [cols * 640, rows * 560], kind: 'studio' });
try {
  await b.goto(`game/studio.html?sp=${id}${o.pal ? '&pal=' + o.pal : ''}${o.seed ? '&seed=' + o.seed : ''}`); await b.wait('window.ST&&(ST.ready||ST.error)', 40000); const e = await b.eval('ST.error||""'); if (e) throw new Error(e);
  console.log(JSON.stringify(await b.eval(`ST.sheet(${JSON.stringify(cells)},${cols})`))); await b.shot(out || `shots/c/${id}.jpg`); console.log(JSON.stringify(await b.eval('ST.info()')));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 2500)); process.exitCode = 1; }
const bad = [...new Set(b.logs())].filter(x => !/favicon/.test(x)); if (bad.length) console.log(bad.slice(0, 8).join('\n').slice(0, 2500)); await b.close(); process.exit();
