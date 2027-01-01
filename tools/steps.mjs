// scratch: what a step of the automatic sharpness costs. node tools/steps.mjs <world>
import { play } from './play-kit.mjs'; const [, , world = 'archipelago'] = process.argv, b = await play();
try {
  await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);K.at(G.body.lanterns[0],8);G.pace=()=>{};return 1})()`); await b.sleep(1500);
  await b.eval(`(()=>{const q=FL.gp=[],gl=FL.G.R.g.gl,t0=performance.now();let last=0;const at=()=>Math.round(performance.now()-t0);const cf=gl.checkFramebufferStatus.bind(gl);gl.checkFramebufferStatus=x=>{const t=performance.now(),r=cf(x),d=performance.now()-t;if(d>8)q.push(at()+' check '+d.toFixed(0));return r};const w=n=>{if(last&&n-last>45)q.push(at()+' PAUSE '+Math.round(n-last));last=n;requestAnimationFrame(w)};requestAnimationFrame(w);FL.say=s=>q.push(at()+' '+s);return 1})()`);
  for (const d of [0.86, 0.74, 0.62, 0.74, 0.86, 1, 0.86]) { await b.eval(`FL.say('to ${d}');FL.G.R.dyn=${d};1`); await b.sleep(3000); }
  console.log('##', world); for (const l of await b.eval('FL.gp')) console.log('  ', l);
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 300)); } await b.end();
