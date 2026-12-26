// Starts the real game in a test browser, walks a little, saves pictures and prints errors.
//   node tools/play.mjs [out-prefix] [--gpu=low] [--q=high]
import { open } from './browser.mjs';
const a = process.argv.slice(2), out = a.find(x => !x.startsWith('--')) || 'shots/play/run', o = Object.fromEntries(a.filter(x => x.startsWith('--')).map(x => x.slice(2).split('=')));
const b = await open({ size: [1600, 900], gpu: o.gpu || 'high' });
try {
  await b.goto(`game/index.html?play=new${o.q ? '&q=' + o.q : ''}`); const t0 = Date.now(); await b.wait('window.FL&&(FL.booted||FL.error)', 40000);
  console.log('started in', Date.now() - t0, 'ms; error:', await b.eval('FL.error||"none"')); await b.sleep(4000); await b.shot(out + '-1.jpg');
  await b.key('w'); await b.sleep(3000); await b.key('w', false); await b.shot(out + '-2.jpg');
  console.log(JSON.stringify(await b.eval('({mode:FL.G.mode,ft:+FL.G.ft.toFixed(1),w:FL.R.w,h:FL.R.h,gpu:FL.gpu,animals:(FL.G.fauna.list||[]).length,kinds:[...new Set((FL.G.fauna.list||[]).map(a=>a.sp?.id||a.id))],error:FL.error||null})')));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 2500)); process.exitCode = 1; await b.shot(out + '-fail.jpg').catch(() => {}); }
console.log([...new Set(b.logs())].filter(x => !/favicon/.test(x)).slice(0, 14).join('\n').slice(0, 5000)); await b.close(); process.exit();
