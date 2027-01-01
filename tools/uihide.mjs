// scratch: an ember fight with some css added; lists the pauses. node tools/uihide.mjs "<css>" [secs]
import { play } from './play-kit.mjs'; const [, , css, secs] = process.argv, b = await play();
try {
  await b.eval(`(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s);return 1})()`); await b.eval(`FL.K.go('${process.env.WORLD||'ember'}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.eval(`(()=>{const q=FL.gp=[],t0=performance.now();let last=0;const w=n=>{if(last&&n-last>60)q.push(Math.round(last-t0)+':'+Math.round(n-last));last=n;requestAnimationFrame(w)};requestAnimationFrame(w);return 1})()`);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep((+secs || 14) * 1000);
  console.log((css || 'nothing hidden').slice(0, 60).padEnd(62), 'pauses', JSON.stringify(await b.eval('FL.gp')));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 300)); } await b.end();
