// scratch: which program costs how much the first time it draws, in a fresh browser. node tools/first.mjs <world> [secs]
import { play } from './play-kit.mjs'; const [, , world, secs] = process.argv, b = await play();
try {
  await b.eval(`(()=>{const R=FL.R,g=R.g,gl=g.gl,seen=new Set(),q=FL.first=[];const t0=performance.now();for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const f=gl[n].bind(gl);gl[n]=(...a)=>{const P=g.cur,k=P&&P.name;if(!P||seen.has(k))return f(...a);seen.add(k);gl.getError();const t=performance.now();f(...a);gl.getError();const d=performance.now()-t;if(d>15)q.push([Math.round((performance.now()-t0)/100)/10,k,Math.round(d)])}}let last=0;const w=n=>{if(last&&n-last>150)q.push([Math.round((n-t0)/100)/10,'   GAP',Math.round(n-last)]);last=n;requestAnimationFrame(w)};requestAnimationFrame(w);return 1})()`);
  await b.sleep(1500); await b.eval(`FL.K.go('${world}')`); await b.sleep(5000); await b.eval('FL.first.push(["-- at the lantern"])');
  await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(2000); await b.eval('FL.first.push(["-- fight starts"])');
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep((+secs || 35) * 1000);
  console.log(world); for (const q of await b.eval('FL.first')) console.log('  ', q.join('  '));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 600)); } await b.end();
