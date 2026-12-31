// Bending limbs of black glass for the wardens: roots, vines, arms. One instance is one piece of a smooth curve between
// two points; pieces that share a point, a direction and a seed join without a seam. quell.js draws them with its shards.
//   i0 start, radius   i1 direction there, radius at the end   i2 end, wear there   i3 direction there, wear at the start (signs as for shards)
//   i4 seed, metres along the limb, cold light at the start, burn   i5 a vector the limb never runs along, cold light at the end
import { HEAD } from '../shaders.js';

export const TUBE = 24;
export const TUBE_VS = shadow => HEAD + `
layout(location=0) in vec2 aV; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3; layout(location=5) in vec4 i4; layout(location=6) in vec4 i5;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vT; out vec4 vQ; out float vA,vW; flat out vec3 vI; out float vC;'}
void main(){ float t=aV.x,a=aV.y*6.2831853,t2=t*t,t3=t2*t; vec3 p=(2.*t3-3.*t2+1.)*i0.xyz+(t3-2.*t2+t)*i1.xyz+(3.*t2-2.*t3)*i2.xyz+(t3-t2)*i3.xyz,d=normalize((6.*t2-6.*t)*(i0.xyz-i2.xyz)+(3.*t2-4.*t+1.)*i1.xyz+(3.*t2-2.*t)*i3.xyz+1e-6);
 vec3 X=normalize(cross(d,i5.xyz)+1e-6),Z=cross(X,d); float r=mix(i0.w,i1.w,t),v=i4.y+t*length(i2.xyz-i0.xyz),s=i4.x,k=mix(.35,1.1,h11(s*7.3)),w=a*3.+v*k*2.2+s*9.,w2=a*2.-v*k*.9+s*5.,R=r*(1.+.17*cos(w)+.13*cos(w2)+.1*sin(v*1.9+s*3.)),D=r*(-.51*sin(w)-.26*sin(w2));
 vec3 er=X*cos(a)+Z*sin(a),et=Z*cos(a)-X*sin(a),rel=p+er*R;
 ${shadow ? 'if(mix(mod(abs(i3.w),2.),i2.w,t)>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vN=er-et*D/max(R,1e-3); vT=et; vA=a; vW=mix(mod(abs(i3.w),2.),i2.w,t); vQ=vec4(cos(a),sin(a),v,r); vI=vec3(s,i3.w,i4.w); vC=mix(i4.z,i5.w,t); gl_Position=uVP*vec4(rel,1);'} }`;
export const TUBE_FS = cols => HEAD + cols + `
in vec3 vRel,vN,vT; in vec4 vQ; in float vA,vW; flat in vec3 vI; in float vC; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uFarK,uFine; uniform sampler3D uN3;
void main(){ vec3 N=normalize(vN),V=-normalize(vRel); float s=vI.x,g=.3+.75*vQ.w; vec4 n=textureLod(uN3,vec3(vQ.x*g*.42+s*3.7,vQ.z*.085+s,vQ.y*g*.42+s*1.3),0.),m=n.brga; if(uFine>0.) m=textureLod(uN3,vec3(vQ.x*g*1.15+s,vQ.z*.34,vQ.y*g*1.15-s*2.1),0.);
 float cl=smoothstep(2.4,.8,length(vRel)),dw=vW,th=step(1.9,abs(vI.y)),di=max(dw,cl),e=mix(n.b,m.b,.4)*1.5-.25-di*1.45+.16; if(di>.002&&e<0.) discard; float rm=di>.002?smoothstep(.2,0.,e)*(1.-.75*max(th,step(dw,cl))):0.,rim=vI.y>0.&&cl<=dw?rm:0.;
 // grain: grooves that wind along the limb, waver, part and close again
 float big=smoothstep(.12,.7,vQ.w),k=mix(.35,1.1,h11(s*7.3)),f1=vA*5.+vQ.z*k*3.+n.r*9.+s*7.,f2=vA*11.+vQ.z*k*4.1-n.g*11.+m.r*3.,g1=pow(abs(cos(f1*.5)),14.),g2=pow(abs(cos(f2*.5)),9.)*big*.7,groove=max(g1,g2),ridge=(1.-groove)*smoothstep(.35,.75,m.g);
 N=normalize(N+vT*(sin(f1)*(.2+g1)*.55+sin(f2)*(.15+g2)*.5*big)+(m.rga-.5)*.28); float fine=0.; if(uFine>0.&&length(vRel)<16.){ /* bark for the eye that stands right before it */ float f=smoothstep(16.,5.,length(vRel)); vec4 q=textureLod(uN3,vec3(vQ.x*g*3.1+s,vQ.z*.62,vQ.y*g*3.1-s),0.),q2=textureLod(uN3,vec3(vQ.x*g*6.7-s,vQ.z*2.6,vQ.y*g*6.7+s),0.); N=normalize(N+((q.rga-.5)*.9+(q2.rga-.5)*.6)*f); fine=f*(smoothstep(.56,.4,q.b)*.8+smoothstep(.55,.35,q2.g)*.35); } if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 vec3 al=mix(vec3(.056,.05,.046),vec3(.175,.16,.15),ridge); al*=(1.-.8*groove)*(1.-.75*min(fine,1.)); float ro=mix(.24,.5,m.b)+.25*groove+.2*fine;
 float c=vC*vC*(3.-2.*vC),pulse=.8+.2*sin(vQ.z*1.3-uTime*5.+s*20.),lit=sat(g1*g1*c*1.3*pulse*smoothstep(.5-.35*c,.75-.35*c,n.b)+rm-rim),h=sat(max(rim,vI.z*(groove*1.2+ridge*.3)));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),ro); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),1.-max(lit,h),1.,uId); }`;
// Puts the pieces nearest to the eye first, so that the ones behind them need not be painted.
export function sort(b) {
  const n = b.n, D = b.d; if (n < 2) return; if (!b.o || b.o.length < b.cap) { b.o = new Uint16Array(b.cap); b.z = new Float32Array(b.cap); b.e = new Float32Array(D.length); } const { o, z, e } = b; for (let i = 0; i < n; i++) { const k = i * TUBE, x = D[k] + D[k + 8], y = D[k + 1] + D[k + 9], w = D[k + 2] + D[k + 10]; z[i] = x * x + y * y + w * w; o[i] = i; }
  o.subarray(0, n).sort((p, q) => z[p] - z[q]); e.set(D.subarray(0, n * TUBE)); for (let i = 0; i < n; i++) { const k = o[i] * TUBE; D.set(e.subarray(k, k + TUBE), i * TUBE); }
}
// A sleeve of n rings with m sides: [along, around] pairs and triangles that face outward.
export function sleeve(n, m) {
  const v = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) v.push(i / n, j / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } return [new Float32Array(v), new Uint8Array(ix)];
}
const E = new Float32Array(64);
// Writes a limb of m points (at most 64) into a batch. q: points relative to the warden, in metres along the world's axes; o: the warden from the eye.
// ref: a direction the limb never runs along. cold(u) and wear(i, x, y, z, dx, dy, dz, l, r) are asked for every point and every piece.
export function limb(b, q, rad, m, o, ref, seed, burn, cold, wear) {
  // wear belongs to a piece, but it has to run smoothly along the limb, or the limb ends in a clean cut
  for (let i = 0; i < m - 1; i++) { const a = i * 3, x = q[a], y = q[a + 1], w = q[a + 2], X = q[a + 3], Y = q[a + 4], W = q[a + 5], l = Math.hypot(X - x, Y - y, W - w); E[i] = l < 0.01 ? 0 : wear(i, o[0] + (x + X) / 2, o[1] + (y + Y) / 2, o[2] + (w + W) / 2, (X - x) / l, (Y - y) / l, (W - w) / l, l, Math.max(rad[i], rad[i + 1])); }
  const amount = i => { const e = Math.abs(E[i]); return e >= 2 ? e - 2 : e; }, worn = i => Math.min(1, i <= 0 ? amount(0) : i >= m - 1 ? amount(m - 2) : (amount(i - 1) + amount(i)) / 2);
  let v = 0, c0 = cold(0); for (let i = 0; i < m - 1; i++) {
    if (b.n >= b.cap) return; const a = i * 3, z = a + 3, p = i ? a - 3 : a, n = i < m - 2 ? z + 3 : z, x = q[a], y = q[a + 1], w = q[a + 2], X = q[z], Y = q[z + 1], W = q[z + 2], l = Math.hypot(X - x, Y - y, W - w), c1 = cold((i + 1) / (m - 1)); if (l < 0.01 || rad[i] + rad[i + 1] < 0.02) { v += l; c0 = c1; continue; }
    const e0 = worn(i), e1 = worn(i + 1), thin = E[i] <= -2 || E[i - 1] <= -2 && i > 0 || E[i + 1] <= -2 && i < m - 2; if (e0 < 0.98 || e1 < 0.98) {
      const D = b.d, k = b.n++ * TUBE, f = i ? 0.5 : 1, h = i < m - 2 ? 0.5 : 1; D[k] = o[0] + x; D[k + 1] = o[1] + y; D[k + 2] = o[2] + w; D[k + 3] = rad[i]; D[k + 4] = (X - q[p]) * f; D[k + 5] = (Y - q[p + 1]) * f; D[k + 6] = (W - q[p + 2]) * f; D[k + 7] = rad[i + 1]; D[k + 8] = o[0] + X; D[k + 9] = o[1] + Y; D[k + 10] = o[2] + W; D[k + 11] = e1; D[k + 12] = (q[n] - x) * h; D[k + 13] = (q[n + 1] - y) * h; D[k + 14] = (q[n + 2] - w) * h; D[k + 15] = thin ? -2 - Math.min(e0, 0.999) : E[i] < 0 ? -e0 : e0;
      D[k + 16] = seed; D[k + 17] = v; D[k + 18] = c0; D[k + 19] = burn; D[k + 20] = ref[0]; D[k + 21] = ref[1]; D[k + 22] = ref[2]; D[k + 23] = c1; }
    v += l; c0 = c1;
  }
}
