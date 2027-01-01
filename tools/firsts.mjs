// scratch: names the first use of each drawing program (with its target, layout and blending) just before a pause. node tools/firsts.mjs <world> <secs>
import { play } from './play-kit.mjs'; const [, , world = 'archipelago', secs = 12] = process.argv, b = await play();
try {
  await b.eval(`(()=>{const R=FL.G.R,g=R.g,gl=g.gl,seen=FL.fs=new Map(),new_=FL.fn=[];let pr='?',fb=0,va=0,bl='';const names=new Map(),fid=new Map(),lay=new Map(),t0=FL.t0=performance.now();
    const W=(n,f)=>{const o=gl[n];if(!o)return;const k=o.bind(gl);gl[n]=function(...a){f(a);return k(...a)}};
    const gu=g.use.bind(g);g.use=(P,...r)=>{if(P&&P.name)names.set(P.p||P.prog||P.program||P,P.name);FL.cp=P&&P.name;return gu(P,...r)};
    W('useProgram',a=>{pr=a[0]?(names.get(a[0])||FL.cp||'?'):'-'});W('bindFramebuffer',a=>{if(!fid.has(a[1]))fid.set(a[1],fid.size);fb=fid.get(a[1])});W('bindVertexArray',a=>{va=a[0]});
    W('vertexAttribPointer',a=>{const l=lay.get(va)||{};l[a[0]]=a[1]+'/'+a[2]+(a[3]?'n':'');lay.set(va,l)});W('blendFuncSeparate',a=>{bl=a.join(',')});W('blendFunc',a=>{bl=a.join(',')});let be=0;W('enable',a=>{if(a[0]===gl.BLEND)be=1});W('disable',a=>{if(a[0]===gl.BLEND)be=0});
    const d=()=>{const k=(FL.cp||pr)+' fb'+fb+' '+JSON.stringify(lay.get(va)||0).replace(/["{}]/g,'')+(be?' blend '+bl:'');if(!seen.has(k)){const t=performance.now()-t0;seen.set(k,t);new_.push([Math.round(t),k])}};for(const n of['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])W(n,d);
    const cp=gl.compileShader.bind(gl);gl.compileShader=s=>{new_.push([Math.round(performance.now()-t0),'COMPILE']);return cp(s)};
    let last=0;const w=n=>{if(last&&n-last>60)new_.push([Math.round(performance.now()-t0),'PAUSE '+Math.round(n-last)]);last=n;requestAnimationFrame(w)};requestAnimationFrame(w);return 1})()`);
  await b.eval(`FL.K.go('${world}')`); await b.sleep(4500); await b.eval(`(()=>{const K=FL.K,G=FL.G;K.light(4);G.s.light=150;K.at(G.body.lanterns[0],8);return 1})()`); await b.sleep(1500);
  await b.eval('FL.fn.push([Math.round(performance.now()-FL.t0),"---- fight"]);1'); await b.eval('FL.K.hold("KeyE",true)'); await b.wait('FL.G.action.hold', 6000); await b.eval('FL.K.hold("KeyE",false);FL.K.bot({skill:.7})'); await b.sleep(+secs * 1000);
  const L = await b.eval('FL.fn'), i = L.findIndex(x => x[1] === '---- fight'); console.log('##', world, L.length, 'firsts, in the fight:'); for (const [t, k] of L.slice(i)) console.log(String(t).padStart(6), k.slice(0, 150));
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 300)); } await b.end();
