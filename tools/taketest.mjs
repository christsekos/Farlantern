// scratch: is the waiting flame always taken? several tries in a row, with what the game says meanwhile
import { play } from './play-kit.mjs'; const b = await play({ size: [1280, 720] }); try {
await b.eval(`FL.K.go('lumen')`); await b.sleep(700); await b.eval(`(()=>{const G=FL.G;for(const L of G.body.lanterns){L.lit=true;G.s.lit[L.id]=1}G.action.list.length=0;return 1})()`); await b.sleep(1500);
for (let i = 0; i < 6; i++) { const ms = [600, 1000, 1300, 1500, 1500, 1500][i]; await b.eval(`(()=>{const G=FL.G;FL.K.flames();G.action.own=[];G.action.gift=null;return 1})()`); await b.sleep(1300);
 await b.eval(`(()=>{const G=FL.G,g=G.action.gift,M=FL.K.M,P=G.player;if(!g)return 0;const v=M.norm(M.flat(M.sub(g.p,P.pos),P.up));P.place(G.body,M.norm(M.sub(M.mad(g.p,v,-3),G.body.pos)),v);return 1})()`); await b.sleep(500);
 const a = await b.eval(`JSON.stringify({near:(FL.G.action.near()||{}).text,foes:FL.G.action.list.map(e=>e.kind+' '+e.state),d:FL.G.action.gift&&FL.K.M.dist(FL.G.action.gift.p,FL.G.player.pos).toFixed(1)})`); await b.eval(`FL.K.hold('KeyE',true)`); await b.sleep(ms); await b.eval(`FL.K.hold('KeyE',false)`); await b.sleep(200); console.log(ms, a, 'won', await b.eval('FL.G.s.flames.join()')); }
await b.eval(`FL.K.flames('all')`); await b.sleep(400); await b.eval(`(()=>{const c=FL.G.player.c;return 1})()`); await b.shot('shots/flames/pack.jpg');
} catch (e) { console.log(String(e.stack || e).slice(0, 400)); } await b.end();
