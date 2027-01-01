// The same view at each quality level, switched while playing: node tools/levels.mjs <chip> <level,level> [world]
import { play } from './play-kit.mjs';
const [, , gpu = 'low', levels = 'low,lowest', world = ''] = process.argv, b = await play({ size: [1440, 810], q: levels.split(',')[0], gpu }), E = x => b.eval(x);
await E("FL.G.pace=()=>{};FL.G.hideHud=true;FL.R.dyn=1;1"); if (world) { await E(`FL.K.go('${world}')`); await b.sleep(5000); }
for (const q of levels.split(',')) { await E(`FL.R.level('${q}');1`); await b.sleep(2500); await b.wait('!(FL.R.surf.stats.queue>2)&&!FL.R.next', 9000).catch(() => console.log(q, 'ground still loading'));
  const r = await E(`(async()=>{const R=FL.R,K=FL.K;K.ft.length=0;await new Promise(r=>setTimeout(r,2000));const f=K.stats(K.ft),p=await R.g.profile(16);return {f,sum:p&&p.total,p,w:R.w+'x'+R.h,cw:R.cw+'x'+R.ch,sm:R.q.shadow,tris:R.surf.stats.tris,err:FL.error}})()`); console.log(gpu, world, q.padEnd(7), JSON.stringify(r)); await b.shot(`shots/levels/${world || 'start'}-${q}.jpg`); }
await E("FL.G.hideHud=false;FL.G.pause();1"); await b.sleep(500); await E("FL.G.settings(()=>FL.G.pause());1"); await b.sleep(700); await b.shot('shots/levels/settings.jpg'); await b.end();
