// What a quality level costs while playing: node tools/qcost.mjs <high|low chip> <level,level> [1600x900]
import { play } from './play-kit.mjs';
const [, , gpu = 'high', levels = 'low,medium,high', size = '1600x900'] = process.argv;
for (const q of levels.split(',')) {
  const b = await play({ size: size.split('x').map(Number), q, gpu }); await b.sleep(2500);
  const r = await b.eval(`(async()=>{const G=FL.G,K=FL.K,R=FL.R;G.pace=()=>{};R.dyn=1;const t=performance.now();while((R.surf.stats.queue||0)>2&&performance.now()-t<9000)await new Promise(r=>setTimeout(r,100));const out={chip:FL.gpu.replace(/.*?(RTX \\d+|Radeon).*/,'$1'),size:R.w+'x'+R.h};
    K.bot({skill:0});K.bot(null);K.ft.length=0;await new Promise(r=>setTimeout(r,2500));out.frame=K.stats(K.ft);const p=await R.g.profile(24);out.gpu=p;out.sum=+Object.values(p||{}).reduce((s,x)=>s+(+x||0),0).toFixed(1);out.err=FL.error;return out})()`);
  console.log(gpu, q.padEnd(7), r.size, 'frame', JSON.stringify(r.frame), 'card', r.sum, JSON.stringify(r.gpu), r.err || ''); await b.close();
}
process.exit();
