// scratch: a browser trace of the first seconds of a fight; prints the long tasks of the graphics process. node tools/trace.mjs <world> [secs]
import { play } from './play-kit.mjs'; import { readdir, stat, readFile, rm, mkdir, writeFile } from 'node:fs/promises'; const [, , world, secs] = process.argv, b = await play();
try {
  await b.eval(`(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(process.env.CSS||'')};document.head.appendChild(s);return 1})()`); await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.send('Tracing.start', { transferMode: 'ReturnAsStream', streamFormat: 'json', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: (process.env.CATS || 'toplevel,gpu,disabled-by-default-skia.gpu').split(','), excludedCategories: ['*'] } }, null);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})');
  await b.eval(`(()=>{const q=FL.gp=[];let last=0,t0=performance.now();const w=n=>{if(last&&n-last>90)q.push([Math.round(n-t0),Math.round(n-last),(FL.G.action.list.find(e=>e.kind==='warden')||{state:'waves'}).state]);last=n;requestAnimationFrame(w)};requestAnimationFrame(w);return 1})()`); await b.sleep((+secs || 9) * 1000);
  console.log(world, 'gaps', JSON.stringify(await b.eval('FL.gp')));
  // the stream handle arrives as an event: poll for it through a second listener
  await b.send('Tracing.end', {}, null); const h = await b.traced; let txt = ''; for (;;) { const r = await b.send('IO.read', { handle: h, size: 4 << 20 }, null); txt += r.base64Encoded ? Buffer.from(r.data, 'base64').toString() : r.data; if (r.eof) break; }
  await writeFile(`../join-all-out/trace${process.env.OUT||''}.json`, txt); const T = JSON.parse(txt).traceEvents, nm = {}, pn = {}; for (const e of T) { if (e.name === 'thread_name') nm[e.pid + ':' + e.tid] = e.args.name; if (e.name === 'process_name') pn[e.pid] = e.args.name; }
  const L = T.filter(e => e.ph === 'X' && e.dur > 80000 && !/^(ThreadPool|ThreadController active)/.test(e.name)).sort((x, y) => y.dur - x.dur).slice(0, 26), t0 = T.reduce((m, e) => e.ts > 0 && e.ts < m ? e.ts : m, Infinity); console.log(T.length, 'events');
  for (const e of L) console.log(' ', Math.round((e.ts - t0) / 1000), Math.round(e.dur / 1000) + ' ms', (pn[e.pid] || '?') + '/' + (nm[e.pid + ':' + e.tid] || '?'), e.name, JSON.stringify(e.args || {}).slice(0, 170));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 600)); } await b.end();
