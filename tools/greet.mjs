// scratch: arrive on a world, watch the warm-up, take pictures during it. node tools/greet.mjs <world>...
import { play } from './play-kit.mjs'; const b = await play();
try {
  await b.eval(`(()=>{const q=FL.gp=[],t0=performance.now();let last=0,s='';const at=()=>Math.round(performance.now()-t0);const w=n=>{const A=FL.G.action,g=FL.G.R.g,sw=FL.G.R.standingWater,m=(sw&&sw.copies?'glass ':'')+(A.warm?'warm '+A.warm.it.look+(g.waiting.size?' waiting '+[...g.waiting].map(p=>p.name).join(','):' drawing'):'none')+' met '+[...A.met].join('/');if(m!==s){s=m;q.push(at()+' '+m)}if(last&&n-last>90)q.push(at()+' PAUSE '+Math.round(n-last));last=n;requestAnimationFrame(w)};requestAnimationFrame(w);FL.say=x=>q.push(at()+' == '+x);return 1})()`);
  for (const w of process.argv.slice(2)) { await b.eval(`FL.say('${w}');FL.K.go('${w}')`); for (let i = 0; i < 3; i++) { await b.sleep(1300); await b.shot(`shots/play/greet-${w}-${i}.jpg`); } await b.sleep(2500); }
  for (const l of await b.eval('FL.gp')) console.log('  ', l.slice(0, 150)); console.log(await b.eval('FL.error||"no error"'));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 300)); } await b.end();
