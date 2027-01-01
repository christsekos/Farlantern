// scratch: which stage of a frame a pause sits in. node tools/phase.mjs <world> [secs]
import { play } from './play-kit.mjs'; const [, , world, secs] = process.argv, b = await play();
try {
  await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.eval(`(()=>{const R=FL.R,g=R.g,gl=g.gl,q=FL.ph=[],t0=performance.now(),at=()=>Math.round(performance.now()-t0);let pt=0,pn='';
    const m=g.mark;g.mark=n=>{m(n);gl.getError();const t=performance.now();if(pt&&t-pt>60)q.push([at(),'STAGE '+pn+' -> '+n,Math.round(t-pt)]);pt=t;pn=n};
    const lap=n=>{gl.getError();const t=performance.now();if(pt&&t-pt>60)q.push([at(),'STAGE '+pn+' -> '+n,Math.round(t-pt)]);pt=t;pn=n};
    const G=FL.G,split=(o,k,n)=>{if(!o||typeof o[k]!=='function'){q.push([0,'no '+n]);return}const f=o[k];o[k]=function(...a){lap('before '+n);const r=f.apply(this,a);lap('after '+n);return r}};
    split(G,'frame','game frame');split(G.fauna,'update','fauna');split(G.fauna,'draw','fauna draw');split(G.action,'update','rules');split(G.action,'draw','fight look');split(R,'render','render');split(G.ui,'frame','ui');split(G.ui,'update','ui');split(R.zoo,'add','zoo add');split(R.zoo,'upload','zoo upload');
    const us=g.use;let lu='';g.use=(P,U)=>{const t=performance.now();gl.getError();const d=performance.now()-t;if(d>60)q.push([at(),'USE after '+lu+' before '+P.name,Math.round(d)]);lu=P.name;us(P,U)};
    const fb=g.fbo;g.fbo=(...a)=>{const t=performance.now(),r=fb(...a);q.push([at(),'fbo '+(a[0][0]?(a[0][0].tex||a[0][0]).w:'depth'),Math.round(performance.now()-t)]);return r};
    const pr=g.program;g.program=(n,...a)=>{const t=performance.now(),r=pr(n,...a);q.push([at(),'program '+n,Math.round(performance.now()-t)]);return r};const fi=g.finish;g.finish=P=>{const t=performance.now();fi(P);q.push([at(),'finish '+P.name,Math.round(performance.now()-t)])};
    const seen={};for(const n of ['bufferData','texStorage2D','texStorage3D','createFramebuffer','generateMipmap','texSubImage2D','texSubImage3D','readPixels','checkFramebufferStatus','getBufferSubData','clientWaitSync','fenceSync','createVertexArray']){const f=gl[n].bind(gl);gl[n]=(...a)=>{const t=performance.now(),r=f(...a);const d=performance.now()-t;if(d>20)q.push([at(),'call '+n,Math.round(d)]);return r}}
    let last=0;const w=n=>{if(last&&n-last>90)q.push([at(),'   GAP',Math.round(n-last)]);last=n;requestAnimationFrame(w)};requestAnimationFrame(w);
    const w0=window.Worker;window.Worker=function(...a){q.push([at(),'worker '+a[0]]);return new w0(...a)};return 1})()`);
  await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.ph.push([0,"-- fight"]);FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep((+secs || 14) * 1000);
  console.log(world); for (const q of (await b.eval('FL.ph')).slice(0, 60)) console.log('  ', q.join('  '));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 600)); } await b.end();
