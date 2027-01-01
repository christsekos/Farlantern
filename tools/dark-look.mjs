// The dark star in the real game: node tools/dark-look.mjs <out folder> [low|high]
import { play } from './play-kit.mjs';
const out = process.argv[2], b = await play({ size: [1280, 720], q: process.argv[3] || 'high' });
await b.say(`(()=>{const {G}=FL,W=G.W,b=G.startAt.b,up=G.startAt.d,M=FL.K.M; let best=9,bt=0; const t0=W.t; for(let t=0;t<2400;t+=10){W.t=t; const e=M.dot(W.sun(),up); if(e<best){best=e;bt=t;}} W.t=t0; const g=M.norm(M.sub(W.sys.bodies[0].pos,b.pos)); return JSON.stringify({bt,best,giant:Math.asin(M.dot(g,up))*57.3}); })()`);
await b.eval(`FL.K.flames('all'); FL.G.enter(7770777); FL.G.ship.place(FL.G.startAt.b, FL.K.M.norm(FL.K.M.mad(FL.G.startAt.d, FL.G.startAt.f, -40/FL.G.startAt.b.R)), FL.G.startAt.f, true); FL.G.player.place(FL.G.startAt.b, FL.G.startAt.d, FL.G.startAt.f); FL.R.reset=2; 1`);
await b.sleep(7000); await b.shot(out + '/dark-1.png');
await b.say(`JSON.stringify({err:FL.error||null, free:0, mode:FL.G.mode, q:FL.R.surf.stats.queue, seven:FL.G.body.seven?.length})`);
await b.eval(`(()=>{const G=FL.G,b=G.body,M=FL.K.M,L=b.seven[6],d=M.norm(M.mad(L.d,L.f.f,7/b.R)); G.player.place(b,d,M.mul(L.f.f,-1)); G.eye?.rest?.(); return 1})()`); await b.sleep(2500); await b.shot(out + '/dark-2.png');
await b.eval(`(()=>{const G=FL.G,b=G.body,M=FL.K.M,H=b.heart; const d=M.norm(M.mad(H.d,H.ahead,-34/b.R)); G.player.place(b,d,H.ahead); b.seven.forEach(L=>{L.glow=1}); G.eye?.rest?.(); G.fake=setInterval(()=>{b.seven.forEach((L,i)=>{ if(i<4) FL.R.lights.push({p:M.mad(L.p,L.d,2.35),r:26,c:L.col.map(v=>v*26)}) })},1); return 1})()`); await b.sleep(2500); await b.shot(out + '/dark-3.png');
await b.end();
