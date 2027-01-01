// How the trail reads at different strengths, by day and by night: node tools/guidelook.mjs [chip] [quality]
import { play } from './play-kit.mjs';
const b = await play({ size: [1200, 675], q: process.argv[3] || 'medium', gpu: process.argv[2] || 'low' }), E = x => b.eval(x);
await E("(()=>{const G=FL.G;G.lead(G.body.lanterns[0].id);return 1})()"); await b.sleep(2200);
for (const k of [0.5, 1, 2]) { await E(`FL.G.guide.glow=${k};1`); await b.sleep(400); await b.shot(`shots/guide/day-${k}.jpg`); }
console.log(await E("(()=>{const G=FL.G;G.W.t+=(0.0-G.hour())*600;return JSON.stringify({hour:G.hour(),beams:G.R.beams.length})})()")); for (const h of [0.02]) { await E(`(()=>{const G=FL.G,D=${'600'};G.ui.hud;const t0=G.hour();let best=null;for(let i=0;i<400;i++){G.W.t+=5;const M=FL.K.M;if(M.dot(G.player.up,G.W.sun())<-0.35){best=i;break}}return best})()`); await b.sleep(2500); for (const k of [0.5, 1, 2]) { await E(`FL.G.guide.glow=${k};1`); await b.sleep(400); await b.shot(`shots/guide/night-${k}.jpg`); } }
await b.end();
