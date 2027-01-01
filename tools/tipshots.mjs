import { play } from './play-kit.mjs';
const part = process.argv[2], b = await play({ size: [1600, 900] }); let n = 0; const seen = new Set();
await b.eval(`(()=>{const u=FL.G.ui,h=u.hud.bind(u);u.hud=s=>{if(s){FL.tip=s.hint||null;const l=FL.tips||(FL.tips=[]);if(!l.length||l[l.length-1][1]!==FL.tip)l.push([Math.round(performance.now()/100)/10,FL.tip,FL.G.action.hold?.warden?.state||'']);}return h(s);};return 1})()`);
const watch = async (sec, stop) => { const end = Date.now() + sec * 1000; while (Date.now() < end) { const t = await b.eval('FL.tip'); if (t && !seen.has(t)) { seen.add(t); await b.sleep(350); if (await b.eval('FL.tip') === t) await b.shot(`shots/play/tip2-${part}-${n++}.jpg`); } if (stop && await b.eval(stop)) break; await b.sleep(80); } };
if (part === 'first') {
  await watch(4); await b.eval(`FL.K.hold('KeyW',true)`); await watch(9); await b.eval(`FL.K.hold('KeyW',false);FL.K.press('KeyQ')`); await watch(4);
  await b.eval(`(()=>{const G=FL.G,K=FL.K,L=G.body.lanterns[0];K.at(L,9);setTimeout(()=>{G.action.siege(L);K.bot({skill:.6})},1200);return 1})()`); await watch(42, '!!FL.G.body.lanterns[0].lit'); await b.eval('FL.K.bot(null)'); await watch(5);
  await b.eval(`FL.G.s.light=12`); await watch(8);
} else {
  await b.eval(`(()=>{const G=FL.G,K=FL.K,b=G.body;K.light(4);G.s.light=240;Object.assign(G.s.taught,{walk:1,scan:1,lantern:1,jet:1,board:1,sweep:1,gather:1,turn:1,draw:1});K.at(b.lanterns[0],60);return 1})()`); await watch(4);
  await b.eval(`(()=>{const G=FL.G,K=FL.K,A=G.action,L=G.body.lanterns[0];K.at(L,9);setTimeout(()=>{A.siege(L);A.hold.i=1;A.hold.k=.67;A.hold.lull=0;A.hold.came=true;K.bot({skill:.6})},900);return 1})()`); await watch(34, '!FL.G.action.hold&&FL.G.clock>30');
  await b.eval(`FL.G.s.light=9`); await watch(7);
}
console.log((await b.eval(`JSON.stringify(FL.tips)`)).replace(/\],\[/g, '],\n[')); console.log('taught', await b.eval('JSON.stringify(FL.G.s.taught)'), 'error', await b.eval('String(FL.error||"none")')); await b.end();
