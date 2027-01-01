// scratch: what happens around each pause: picture size, fight step, warden stage. node tools/when.mjs <world> <secs>
import { play } from './play-kit.mjs'; const [, , world = 'lumen', secs = 13] = process.argv, b = await play();
try {
  await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.eval(`(()=>{const q=FL.gp=[],R=FL.G.R,g=R.g||R,gl=g.gl||R.gl,A=FL.G.action,t0=performance.now();let last=0,sig='';const at=()=>Math.round(performance.now()-t0);const w=n=>{if(last&&n-last>60)q.push(at()+' PAUSE '+Math.round(n-last));last=n;const e=A.list.find(e=>e.kind==='warden'),s=[R.w+'x'+R.h,R.scale,A.hold?'step '+A.hold.i:'-',e?'warden '+e.stage+' '+e.state:'','n'+A.list.length].join(' ');if(s!==sig){sig=s;q.push(at()+' '+s)}requestAnimationFrame(w)};requestAnimationFrame(w);const cf=gl.checkFramebufferStatus.bind(gl);let nf=0;gl.checkFramebufferStatus=x=>{const t=performance.now(),r=cf(x),d=performance.now()-t;nf++;q.push(at()+' framebuffer '+d.toFixed(0)+' ms');return r};return 1})()`);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep(+secs * 1000);
  let n = 0; for (const l of await b.eval('FL.gp')) { if (/framebuffer 0 ms/.test(l)) { n++; continue; } if (n) console.log('   (' + n + ' quick framebuffers)'); n = 0; console.log(l); }
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 300)); } await b.end();
