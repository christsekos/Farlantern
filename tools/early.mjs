// scratch: the first seconds of a fight: long frames, with the time spent in each part of the game's own code. node tools/early.mjs <world>
import { play } from './play-kit.mjs'; const [, , world] = process.argv, b = await play();
try {
  await b.eval(`FL.K.go('${world}')`); await b.sleep(5000); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(2500);
  await b.eval(`(()=>{const G=FL.G,A=G.action,R=FL.R,q=FL.e={long:[],now:{}};const wrap=(o,n,l)=>{if(!o||!o[n])return;const f=o[n].bind(o);o[n]=(...a)=>{const t=performance.now(),r=f(...a);q.now[l]=(q.now[l]||0)+performance.now()-t;return r}};
    wrap(G,'frame','frame');wrap(A,'update','rules');wrap(A,'draw','fight look');wrap(G.fauna,'update','fauna');wrap(R,'render','render');wrap(R,'draw','render');wrap(G.sound,'update','sound');wrap(G.sound,'cue','cue');wrap(G.ui,'update','ui');wrap(A.quell.fx,'ready','fx ready');wrap(R.g,'finish','finish');
    new PerformanceObserver(l=>{for(const e of l.getEntries())q.long.push(['task',Math.round(e.startTime-t0),Math.round(e.duration)])}).observe({entryTypes:['longtask']});let last=0;const t0=performance.now();const f=n=>{if(last&&n-last>60)q.long.push(['gap',Math.round(n-t0),Math.round(n-last),JSON.stringify(Object.fromEntries(Object.entries(q.now).filter(x=>x[1]>3).map(([k,v])=>[k,Math.round(v)]))),FL.K.log.slice(-3).map(x=>x[1]).join(',')]);q.now={};last=n;requestAnimationFrame(f)};requestAnimationFrame(f);return 1})()`);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep(13000);
  console.log(world); for (const q of await b.eval('FL.e.long')) console.log('  ', q.join('  '));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 600)); } await b.end();
