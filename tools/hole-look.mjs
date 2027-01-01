// The hole in the stars from the first world, and on the chart: node tools/hole-look.mjs <out folder>
import { play } from './play-kit.mjs';
const out = process.argv[2], b = await play({ size: [1280, 720], q: 'high' });
await b.eval(`(()=>{const G=FL.G,W=G.W; W.t=1700; G.s.flames=['verdant','glacial','dune']; return 1})()`);
await b.eval(`(()=>{const G=FL.G,M=FL.K.M,P=G.player,h=G.hole().d,up=G.startAt.d; const f=M.norm(M.mad(h,up,-M.dot(h,up))); P.place(G.startAt.b,up,f); P.third=false; P.pitch=0.85; G.set.hints=false; return 1})()`);
await b.sleep(2500); await b.shot(out + '/hole-1.png');
await b.say(`(()=>{const G=FL.G,M=FL.K.M,h=G.hole().d,up=G.startAt.d; return 'height above the horizon '+(Math.asin(M.dot(h,up))*57.3).toFixed(0)+' deg; fov look '+JSON.stringify(G.cam.fov||0)})()`);
await b.eval(`FL.G.s.ended=true; 1`); await b.sleep(900); await b.shot(out + '/hole-2.png');
await b.eval(`FL.G.W.t=260; 1`); await b.sleep(3500); await b.shot(out + '/hole-3.png');
await b.eval(`FL.G.s.ended=false; FL.G.map(); 1`); await b.sleep(1800); await b.shot(out + '/hole-4.png');
await b.end();
