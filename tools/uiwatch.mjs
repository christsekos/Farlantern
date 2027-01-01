// scratch: what changed on the interface in the last moments before each pause. node tools/uiwatch.mjs <world> [secs]
import { play } from './play-kit.mjs'; const [, , world, secs] = process.argv, b = await play();
try {
  await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.eval(`(()=>{const q=FL.w={ev:[],out:[]},t0=performance.now(),nm=e=>e.nodeType!==1?'#'+(e.data||'').slice(0,20):(e.getAttribute('class')||e.tagName),pa=e=>e.parentElement?nm(e.parentElement).split(' ')[0]:'';
    new MutationObserver(l=>{const t=performance.now();for(const m of l){if(m.type==='childList')for(const n of m.addedNodes)q.ev.push([t,'+'+nm(n)+' in '+nm(m.target).split(' ')[0]]);else{const c=m.target.getAttribute('class');if(c!==m.oldValue)q.ev.push([t,(m.oldValue||'')+' => '+(c||'')+' ('+pa(m.target)+')'])}}if(q.ev.length>4000)q.ev.splice(0,2000)}).observe(document.getElementById('ui'),{subtree:true,childList:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});
    let last=0;const w=n=>{const t=performance.now();if(last&&n-last>90)q.out.push([Math.round(t-t0),Math.round(n-last),[...new Set(q.ev.filter(e=>e[0]>last-120&&e[0]<last+60).map(e=>Math.round(e[0]-last)+' '+e[1]))].slice(0,26)]);last=n;requestAnimationFrame(w)};requestAnimationFrame(w);return 1})()`);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep((+secs || 11) * 1000);
  for (const [t, d, l] of await b.eval('FL.w.out')) { console.log(world, 'at', t, 'pause', d); for (const x of l) console.log('     ', x.slice(0, 120)); }
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 500)); } await b.end();
