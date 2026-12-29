// How even is the game while somebody plays it? Records every frame during real key presses: gaps, script time and camera steps.
//   node tools/smooth.mjs [--gpu=low] [--size=1218x904] [--only=run,turn,jet,fly]
import { open } from './browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).filter(x => x.startsWith('--')).map(x => x.slice(2).split('='))), size = (o.size || '1218x904').split('x').map(Number);
const b = await open({ size, gpu: o.gpu || 'high' }), S = ms => b.sleep(ms), K = (k, c, on) => b.key(k, on, c);
const PROBE = `(()=>{const G=FL.G,f=G.frame.bind(G);let last=0,pc=null,pf=null;FL.rec=null;G.frame=dt=>{const t=performance.now();f(dt);const e=performance.now(),q=FL.rec;if(q){const b=G.body,c=G.cam,rel=c.pos.map((v,i)=>v-b.pos[i]),F=c.f.f||c.f[2]||c.f;let step=0,turn=0;if(pc){step=Math.hypot(...rel.map((v,i)=>v-pc[i]));turn=Math.acos(Math.min(1,F.reduce((s,v,i)=>s+v*pf[i],0)))}pc=rel;pf=[...F];if(last)q.push([t-last,e-t,step,turn])}last=t}})()`;
const SUM = `(()=>{const q=FL.rec.slice(3);FL.rec=null;const p=(a,k)=>{const s=[...a].sort((x,y)=>x-y);return +s[Math.min(s.length-1,Math.floor(s.length*k))].toFixed(1)},g=q.map(x=>x[0]),m=p(g,.5)||1;const rough=i=>{const v=q.map(x=>x[i]/x[0]),d=v.slice(1).map((x,j)=>Math.abs(x-v[j])),mean=v.reduce((a,b)=>a+b,0)/v.length;return mean>1e-7?+(100*d.reduce((a,b)=>a+b,0)/d.length/mean).toFixed(1):0};
return {frames:q.length,gap:{p50:p(g,.5),p95:p(g,.95),p99:p(g,.99),max:p(g,1)},late:+(100*g.filter(x=>x>m*1.6).length/g.length).toFixed(1),script:{p50:p(q.map(x=>x[1]),.5),p99:p(q.map(x=>x[1]),.99),max:p(q.map(x=>x[1]),1)},moveRough:rough(2),turnRough:rough(3),size:FL.G.R.canvas.width+'x'+FL.G.R.canvas.height,mode:FL.G.mode,err:FL.error||null}})()`;
const part = async (name, keys, ms) => { if (o.only && !o.only.split(',').includes(name)) return; for (const k of keys) await K(...k, true); await S(700); await b.eval('FL.rec=[]'); await S(ms); const r = await b.eval(SUM); for (const k of keys) await K(...k, false); console.log(name.padEnd(5), JSON.stringify(r)); await S(300); };
try {
  await b.goto('game/index.html?play=new'); await b.wait('window.FL&&(FL.booted||FL.error)', 45000); await S(3000); await b.eval(PROBE);
  const W = ['w', 'KeyW'], SH = ['Shift', 'ShiftLeft'], R = ['ArrowRight', 'ArrowRight'], J = [' ', 'Space'];
  await part('run', [W, SH], 6000); await part('turn', [W, SH, R], 5000); await part('jet', [W, J], 3500);
  await b.eval('FL.G.board()'); await S(1500); await K(...J, true); await S(1500); await K(...J, false); await part('fly', [W], 6000);
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 900)); process.exitCode = 1; }
console.log([...new Set(b.logs())].filter(x => !/favicon/.test(x)).slice(0, 5).join('\n').slice(0, 1200)); await b.close(); process.exit();
