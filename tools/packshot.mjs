// scratch: the lights on the pack by day and by night
import { play } from './play-kit.mjs'; const b = await play({ size: [1920, 1080] }); try {
await b.eval(`FL.K.go('lumen')`); await b.sleep(700); await b.eval(`(()=>{const G=FL.G;for(const L of G.body.lanterns)L.lit=true;G.action.list.length=0;FL.K.flames('all');return 1})()`); await b.sleep(2200); await b.shot('shots/flames/pack-d.jpg');
await b.eval(`(()=>{const G=FL.G,M=FL.K.M,L=G.body.lanterns[0];G.W.setSun(M.norm(M.mad(M.mul(L.d,-.45),L.f.r,.9)),G.W.axis);FL.R.reset=2;return 1})()`); await b.sleep(2500); await b.shot('shots/flames/pack-n.jpg'); } catch (e) { console.log(String(e).slice(0, 300)); } await b.end();
