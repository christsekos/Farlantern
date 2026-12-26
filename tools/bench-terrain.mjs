import { makeTerrain } from '../game/js/terrain.js';
const F=655360,T={seed:5,F,R:F*2/Math.PI,warpW:70000,warpA:9000,bias:.08,contW:190000,ocean:1400,plain:420,mMaskW:52000,mLo:.05,mHi:.5,coastMtn:0,hill:150,hillW:2600,hillK:.8,mtn:3200,mtnW:15000,mGain:.5,mWarp:.15,spire:260,spireW:420,river:1,riverW:21000,moist:.05,temp:.6,forest:.1,treeLine:1500};
const t=makeTerrain(T);
for(const l of [0,4,8,13]){const s=performance.now();let r;for(let i=0;i<10;i++)r=t.patch(4,l,((1<<l)*.4|0)+i%2,(1<<l)*.6|0);console.log('level',l,((performance.now()-s)/10).toFixed(1)+'ms','lo',r.lo.toFixed(0),'hi',r.hi.toFixed(0))}
let mn=1e9,mx=-1e9,land=0,N=40000;for(let i=0;i<N;i++){const z=Math.random()*2-1,a=Math.random()*6.283,q=Math.sqrt(1-z*z);const h=t.sample(q*Math.cos(a),z,q*Math.sin(a),200,true);mn=Math.min(mn,h);mx=Math.max(mx,h);land+=h>0}
console.log('min',mn|0,'max',mx|0,'land',(land/N).toFixed(2));
