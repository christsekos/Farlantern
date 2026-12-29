// Plays through one half of the game's actions with real key presses, saving pictures and errors.
//   node tools/tour.mjs ground|air [out-prefix] [--gpu=low]
import { open } from './browser.mjs';
const a = process.argv.slice(2), part = a[0] || 'ground', out = a.slice(1).find(x => !x.startsWith('--')) || 'shots/play/' + part, o = Object.fromEntries(a.filter(x => x.startsWith('--')).map(x => x.slice(2).split('=')));
const b = await open({ size: [1600, 900], gpu: o.gpu || 'high' }), S = ms => b.sleep(ms), tap = async (k, c, ms = 90) => { await b.key(k, true, c); await S(ms); await b.key(k, false, c); };
let n = 0; const shot = name => b.shot(`${out}-${++n}-${name}.jpg`), say = async (name, x) => console.log(name.padEnd(10), JSON.stringify(await b.eval(`(()=>{const G=FL.G;return {mode:G.mode,ft:+G.ft.toFixed(1),err:FL.error||null,...(${x || '{}'})}})()`)));
try {
  await b.goto('game/index.html?play=new'); await b.wait('window.FL&&(FL.booted||FL.error)', 45000); await S(1500);
  if (part === 'ground') {
    await tap('q', 'KeyQ'); await S(1200); await shot('scan'); await say('scan', '{seen:Object.values(G.s.seen).map(q=>q.name)}');
    await b.eval(`(()=>{const G=FL.G,W=G.W,b=G.body,L=b.lanterns.slice().sort((x,y)=>Math.hypot(...x.p.map((v,i)=>v-G.player.pos[i]))-Math.hypot(...y.p.map((v,i)=>v-G.player.pos[i])))[0];const e=G.player.f,d=L.d.map((v,i)=>v-e[i]*9/b.R),l=Math.hypot(...d);G.player.place(b,d.map(v=>v/l),e)})()`); await b.eval('FL.G.set.danger="off";0'); /* a quiet relight: fights are tested by fight.mjs */ await S(4500); await shot('lantern'); await say('lantern', '{prompt:G.prompt,light:G.s.light}');
    await b.key('e', true, 'KeyE'); await S(2400); await b.key('e', false, 'KeyE'); await S(2500); await shot('relit'); await say('relit', '{lit:G.body.lanterns.filter(l=>l.lit).length,light:G.s.light}');
    await say('animals', '{n:G.fauna.list.length,kinds:[...new Set(G.fauna.list.map(a=>a.sp.def.id))],ride:G.fauna.list.filter(a=>a.sp.def.ride).length}');
    const ok = await b.eval(`(()=>{const G=FL.G,b=G.body,p=G.player.pos,a=G.fauna.list.filter(a=>a.sp.def.ride).sort((x,y)=>Math.hypot(...x.pos.map((v,i)=>v-p[i]))-Math.hypot(...y.pos.map((v,i)=>v-p[i])))[0];if(!a)return null;const d=G.W.dir(b,a.pos),q=d.map((v,i)=>v+G.player.f[i]*-4/b.R),l=Math.hypot(...q);G.player.place(b,q.map(v=>v/l),G.player.f);G.fauna.befriend(a);window.__a=a;return a.sp.def.id})()`); console.log('ride target', ok);
    if (ok) { await S(2500); await shot('friend'); await say('friend', '{prompt:G.prompt}'); await tap('f', 'KeyF'); await S(800); await b.key('w'); await S(3000); await shot('ride'); await say('ride', '{speed:G.player.speed}'); await b.key('w', false); }
  } else {
    await b.eval('(()=>{const G=FL.G;G.board()})()'); await S(1200); await say('board'); await tap(' ', 'Space', 1500); await b.key('w'); await S(4000); await shot('fly'); await say('fly', '{alt:G.ship.alt|0,speed:G.ship.speed|0}'); await b.key('w', false);
    await b.eval(`(()=>{const G=FL.G,b=G.body,d=G.W.dir(b,G.ship.pos);G.ship.pos=b.pos.map((v,i)=>v+d[i]*b.R*2.2)})()`); await S(4500); await shot('space'); await say('space', '{alt:G.ship.alt|0,canPulse:G.ship.canPulse}');
    await tap('m', 'KeyM'); await S(1200); await shot('map'); await say('map', '{open:!!G.ui.open}'); await b.eval('FL.G.resume()'); await S(300); await tap('j', 'KeyJ'); await S(1200); await shot('journal'); await b.eval('FL.G.resume()'); await S(300);
    await b.eval('FL.G.pause()'); await S(900); await shot('pause'); await b.eval('FL.G.resume()'); await S(300); await b.eval('FL.G.s.light=200;FL.G.warp(2)'); await S(8000); await shot('warp'); await say('warp', '{system:G.W.sys.name}');
  }
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 1800)); process.exitCode = 1; await shot('fail').catch(() => {}); }
console.log([...new Set(b.logs())].filter(x => !/favicon/.test(x)).slice(0, 10).join('\n').slice(0, 4000)); await b.close(); process.exit();
