import {makeSystem,neighbours,scatterRules} from '../game/js/universe.js';import * as M from '../game/js/meshes.js';
const s=makeSystem(1);for(const b of s.bodies)console.log(b.id,b.name,b.label,(b.R/1000|0)+'km',b.pos.map(x=>x/1e6|0).join(','),b.flora.map(f=>f.kind).join('/'));
const t0=performance.now();for(const b of s.bodies){const f=M.floraMeshes(b);console.log(b.label,f.map((x,i)=>i+':'+x.map(y=>y.n/3|0)).join(' '))}
for(const [n,f] of [['ship',M.shipMesh()],['lantern',M.lanternMesh()],['explorer',M.explorerMesh()],['graz',M.grazerMesh(s.bodies[1].pal,3)],['fly',M.flyerMesh(s.bodies[1].pal,3,true)],['isl',M.islandMesh(s.bodies[1].pal,3)]]){const v=new Float32Array(f.vtx);let bad=0;for(let i=0;i<v.length;i+=8)for(let k=0;k<6;k++)if(!isFinite(v[i+k]))bad++;console.log(n,f.n/3,'nan',bad)}
console.log(performance.now()-t0|0,'ms',neighbours(1).map(n=>n.name).join(' '));
const kinds={};for(let i=2;i<200;i++){const q=makeSystem(i);if(q.bodies.length<5)console.log('few',i);for(const b of q.bodies)kinds[b.kind]=(kinds[b.kind]||0)+1}console.log(kinds);
