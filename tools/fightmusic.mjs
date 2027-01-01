// Does the real game hand the warden to the music? node tools/fightmusic.mjs
import { play } from './play-kit.mjs'; const b = await play({ size: [960, 540], q: 'lowest', gpu: 'low' }), E = x => b.eval(x);
const say = async n => console.log(n.padEnd(16), JSON.stringify(await E("(()=>{const G=FL.G,S=G.sound;return {ready:S.ready,state:S.ctx?.state,warden:S.st.warden,piece:S.score?.key,danger:+G.action.danger.toFixed(2),fight:G.action.fight?.kind,step:G.action.fight?.step,voices:S.live.music.length,err:FL.error}})()")));
await E("FL.G.sound.start();1"); await b.sleep(1500); await say('calm');
await E("(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()"); await b.sleep(1500); await E('FL.K.hold("KeyE",true);1'); await b.wait('FL.G.action.hold', 8000); await E('FL.K.hold("KeyE",false);1'); await b.sleep(2000); await say('siege begins');
await E("(()=>{const A=FL.G.action,S=A.hold;S.i=S.n-2;A.queue.length=0;FL.hp=setInterval(()=>{FL.G.s.light=150;for(const e of A.list)if(e.kind!=='warden'&&e.state!=='burn')A.burn(e)},200);return 1})()"); await b.wait("FL.G.action.fight?.kind==='warden'", 25000).catch(() => console.log('no warden came')); await b.sleep(2500); await say('warden, shape 1');
for (const n of [2, 3]) { await E("(()=>{const A=FL.G.action;A.shed(A.list.find(e=>e.kind==='warden'));return 1})()"); await b.sleep(4500); await say('warden, shape ' + n); }
await E("(()=>{const A=FL.G.action;A.shed(A.list.find(e=>e.kind==='warden'));return 1})()"); await b.sleep(9000); await say('after'); await b.end();
