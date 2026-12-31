// The petals of the lumen warden: broad torn plates, black glass on the outside, a dark on the inside that gives no light back, and a thin cold edge.
// One petal is one instance. It is laid along a curve through four points, so it can stand, open, shut, rear up or lie down, and nothing in it is stiff.
//   i0 to i3 the four points from the eye, with: half its width, how much it wraps round at the foot and at the tip (1 / metres), its thickness
//   i4 across at the foot, wear   i5 across at the tip, burn   i6 seed, cold light, how narrow the foot is, 1 when both sides are glass   i7 length, flutter, tears, pulse
// Wear: 0 to 1, below 0 when it leaves no embers.
import { HEAD } from '../shaders.js';

export const PETAL = 32, MOST = 40; // numbers for one petal, petals in one frame

// Two sheets that meet in a sharp edge: [across -1..1, along 0..1, 1 for the inside and -1 for the outside]. Points lie closer together near the border.
export function sheet(nu, nv) {
  const v = [], ix = []; for (const s of [1, -1]) { const o = v.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 2 - 1, b = j / nv; v.push(a * (1.4 - 0.4 * a * a), b * (1.3 - 0.3 * b), s); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (s > 0) ix.push(a, b, d, a, d, c); else ix.push(a, d, b, a, c, d); } }
  return [new Float32Array(v), new Uint16Array(ix)];
}

const VS = shadow => HEAD + `
layout(location=0) in vec3 aV; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3; layout(location=5) in vec4 i4; layout(location=6) in vec4 i5; layout(location=7) in vec4 i6; layout(location=8) in vec4 i7;
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vS,vT,vE; out vec4 vQ; flat out vec4 vI,vJ;'}
vec3 S,T; float w,y;
// How wide the petal is at y (0..1 of its length), and how far up it reaches at u: rounded shoulders and an uneven hem.
float wide(float y){ return i0.w*mix(i6.z,1.,smoothstep(0.,.72,y))*mix(1.,.8,smoothstep(.72,1.,y)); }
float hem(float u){ float s=i6.x; return 1.-.36*(1.-sqrt(1.-.95*u*u))+.022*sin(u*4.3+s*9.)+.014*sin(u*9.7-s*5.); }
vec3 at(float u,float v,float sd){ y=v*hem(u); float a=1.-y; vec3 p=a*a*a*i0.xyz+3.*a*a*y*i1.xyz+3.*a*y*y*i2.xyz+y*y*y*i3.xyz; T=normalize(a*a*(i1.xyz-i0.xyz)+2.*a*y*(i2.xyz-i1.xyz)+y*y*(i3.xyz-i2.xyz)+1e-6); S=mix(i4.xyz,i5.xyz,y); S=normalize(S-T*dot(S,T)+1e-6); vec3 N=cross(S,T);
 w=wide(y); float x=u*w,k=mix(i1.w,i2.w,y); k=abs(k)<.002?.002:k; float f=x*k,q=(1.-u*u*u*u)*(1.-v*v*v*v*v*v),t=i3.w*mix(1.,.34,y)*q*(2.-q); if(sd<0.) t+=i3.w*1.5*(1.-y)*exp(-u*u*26.)*(1.-v*v); // a keel along the back
 float fl=i7.y*y*y*(sin(u*3.4+i6.x*7.+uTime*.9)*.6+sin(u*7.1-i6.x*3.-uTime*1.3)*.28)*(.35+.65*u*u);
 vec3 A=S*cos(f)+N*sin(f),M=N*cos(f)-S*sin(f); p+=(S*sin(f)+N*(1.-cos(f)))/k+M*(sd*t*.5+fl); S=A; return p; }
void main(){ float u=aV.x,v=aV.y,sd=aV.z; vec3 p=at(u,v,sd);
 ${shadow ? 'if(abs(i4.w)>.55) p=vec3(0); gl_Position=uSMat*vec4(p,1);' : `vS=S; vT=T; vQ=vec4(u,y,u*w,y*i7.x); vE=vec3(w,(1.-abs(u))*w,(1.-v)*hem(u)*i7.x);
 float eu=u>0.?-.03:.03,ev=v>.5?-.03:.03; vec3 a=at(u+eu,v,sd)-p,b=at(u,v+ev,sd)-p; vN=cross(a,b)*sign(eu*ev)*sd; vRel=p; vI=vec4(i6.xy,i5.w,i4.w); vJ=vec4(i7.x,sd>0.&&i6.w<.5?1.:0.,i7.zw); gl_Position=uVP*vec4(p,1);`} }`;

const FS = HEAD + `const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vS,vT,vE; in vec4 vQ; flat in vec4 vI,vJ; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uDark,uFine,uFan; uniform vec3 uUpW; uniform vec4 uSeeE; uniform sampler3D uN3;
float px; vec4 noise(vec3 q,float f){ return textureLod(uN3,q*f,max(0.,log2(px*128.*f))); }
void main(){ float d=length(vRel),s=vI.x,L=vJ.x,u=vQ.x,v=vQ.y; bool dark=vJ.y>.5; px=d*1.3/uRes.y; vec3 V=-vRel/d,N=normalize(vN),S=normalize(vS),T=normalize(vT),q=vec3(vQ.z,vQ.w*.55,s*41.);
 vec4 n=noise(q,.075),m=noise(q+3.7,.31).brga;
 // the border: the hem is worn uneven, and a few tears run down from it along the ribs
 float e=min(vE.y,vE.z)+(m.r-.5)*.16-.03; for(int i=0;i<3;i++){ float k=float(i),h=h11(s*13.1+k*7.7),r=h11(s*5.3+k*3.1); if(r>vJ.z) continue; float dp=.09+.27*h11(s*3.9+k*11.3)*h,x=abs(u-(h11(s*7.7+k*5.9)-.5)*1.5+(n.r-.5)*.07)*vE.x,y=(v-1.+dp)/dp; e=min(e,y>0.?x-pow(y,1.4)*(.08+.3*h):length(vec2(x,y*dp*L))); } if(e<0.) discard;
 // worn away: while it burns, right before the eye, and wherever it stands between the eye and the traveller
 float t=dot(vRel,uSeeE.xyz),l=uSeeE.w,hide=l>0.&&t>0.&&t<l-.3?smoothstep(1.9+1.5*t/l,.7+1.5*t/l,length(vRel-uSeeE.xyz*t)):0.,cl=max(smoothstep(4.5,1.6,d),hide),dw=abs(vI.w),di=max(dw,cl),wr=mix(n.b,m.b,.4)*1.5-.25-di*1.45+.16; if(di>.002&&wr<0.) discard;
 float rm=di>.002?smoothstep(.2,0.,wr)*(1.-.75*step(dw,cl)):0.,rim=uCool<.5&&cl<=dw?rm:0.;
 // cords that fan out from the foot and part in two wherever there is room for one more
 float a=u*.5+.5+(n.g-.5)*.018*v,W=2.*vE.x,lv=log2(max(W/.95,1.)),c=exp2(floor(lv)),sp=W/c,nu=smoothstep(.15,.95,fract(lv)),x1=(fract(a*c+.5)-.5)*sp,x2=(fract(a*c)-.5)*sp,far=smoothstep(.3,.08,px),r1=.075+.055*sp,g1=sat(1.-x1*x1/(r1*r1)),g2=sat(1.-x2*x2/(r1*r1*.55))*nu,cord=max(g1,g2),id=floor(a*c+.5)+c*3.1;
 float slope=(g1>g2?x1/r1*step(.001,g1):x2/r1*1.35*nu*step(.001,g2))*far;
 vec4 st=noise(vec3(vQ.z*1.15,vQ.w*.075,s*5.),.62),f=vec4(.5); float fine=uFine*smoothstep(26.,8.,d); if(fine>0.) f=noise(vec3(vQ.z*1.3,vQ.w*.14,s*7.),1.9); // grain drawn out along the petal
 float gy=vQ.w*.62+n.r*1.7+u*u*.9,gd=(fract(gy)-.5)/.62,seam=smoothstep(.04,0.,abs(gd))*smoothstep(.5,.66,m.g)*smoothstep(.05,.015,px); // where it stopped growing for a while
 vec3 al; float ro,me=1.,ao=1.,D=uDark,cold=vI.y;
 float w0=.042,w1=max(w0,px*1.15),edge=exp(-e*e/(w1*w1))*mix(.5,1.,w0/w1),halo=exp(-max(e,0.)*4.); // never thinner than a pixel, so the shape still reads from far away
 float run=fract(v*1.25+uTime*vJ.w*.21+h11(id+s*3.)),drink=smoothstep(.72,.98,run)*smoothstep(1.,.985,run),vw=max(.022,px*.85),vein=max(exp(-x1*x1/(vw*vw)),nu*exp(-x2*x2/(vw*vw)))*.022/vw; // light it has caught runs down the cords towards the heart
 float grain=st.b-.5+(f.b-.5)*.55*fine,wear=smoothstep(.0,.3,grain),crest=smoothstep(.45,1.,cord);
 if(dark){ N=normalize(N+S*slope*.8+S*grain*1.2); al=mix(vec3(.0022,.002,.0042),vec3(.034,.03,.066),cord*(.3+.7*wear)*.85+wear*.14)*(1.-.6*seam); ro=mix(.75,.5,cord); ao=mix(.3,1.,smoothstep(.05,.6,v)); }
 else { N=normalize(N+S*slope*.8+S*grain*.75*(1.-.5*cord)+T*gd/.04*seam*.3+(m.rga-.5)*.1); al=mix(vec3(.012,.013,.032),vec3(.05,.055,.135),wear*.16+crest*(.2+.6*wear)); al=mix(al,vec3(.12,.13,.27),smoothstep(.26,0.,e)*(.3+.7*wear)); al*=(1.-.75*seam)*(.7+.6*n.b); ro=mix(.07,.17,m.b)+.09*sat(-grain*3.)+.2*seam; ao=mix(.5,1.,smoothstep(0.,.35,v)); }
 if(dot(N,V)<0.) N=normalize(N-V*dot(N,V)*1.02);
 if(!dark) ao*=mix(1.,.1,smoothstep(.3,-.2,dot(reflect(-V,N),uUpW))); // what the underside mirrors is the ground in its own shade
 float nv=sat(dot(N,V)),sheen=(dark?.3:1.)*D*.15*pow(1.-nv,3.)*(.5+n.b),breath=.86+.14*sin(uTime*1.7+n.b*9.),lit=sat((edge*mix(.42,.95,cold)*mix(.8,1.,D)+halo*halo*.06*cold+(dark?uFan:0.)*(halo*.07+crest*(.35+.65*wear)*(.05+.2*exp(-v*2.2)))*(.6+.6*cold)*mix(3.,1.3,D)+vein*(dark?1.:.5)*(.1*cold+drink*(.35+.75*cold))*smoothstep(.02,.2,v))*breath+sheen+rm-rim),h=sat(max(rim,vI.z*(cord*.4+vein+edge+.12*smoothstep(.55,.8,m.b))));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); float g=max(lit,h); o0=vec4(sqrt(al),clamp(ro,.06,1.)); o1=vec4(N*.5+.5,0.); o2=vec4(max(lit*mix(1.25,.62,D),h*.66),me*(1.-g),mix(ao,1.,g),uId); }`;

// The petals of a frame. A look calls add() for each; they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Petals {
  static of(fx) { return fx.R.lumenPetals || (fx.R.lumenPetals = new Petals(fx)); }
  constructor(fx) {
    this.fx = fx; this.n = 0; this.at = this.sent = -1; this.d = new Float32Array(PETAL * MOST); this.z = new Float32Array(MOST); this.U = { uSeeE: [0, 0, 1, 0], uUpW: [0, 1, 0], uCool: 0, uDark: 0, uFan: 0 }; /* uFan: 1 when they stand behind the spark and it shines on their ribs */ this.plain = false; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('petal', VS(false), FS); this.S = g.program('petalS', VS(true), HEAD + 'void main(){}');
    const gl = g.gl, ib = (this.ib = gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, this.d.byteLength, gl.DYNAMIC_DRAW); // a fine sheet, and a plain one that is enough for shadows, for low quality and from far away
    this.sl = [[14, 20], [8, 9]].map(([a, b]) => { const [p, x] = sheet(a, b), v = gl.createVertexArray(); gl.bindVertexArray(v); g.buf(p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let l = 0; l < 8; l++) { gl.enableVertexAttribArray(l + 1); gl.vertexAttribPointer(l + 1, 4, gl.FLOAT, false, PETAL * 4, l * 16); gl.vertexAttribDivisor(l + 1, 1); } g.buf(x, true); gl.bindVertexArray(null); return { v, n: x.length }; });
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); me.draw(U, shadow); };
  }
  ready() { if (this.ok) return true; for (const p of [this.P, this.S]) if (!p.ready && !this.g.done(p)) return false; for (const p of [this.P, this.S]) if (!p.ready) this.g.finish(p); return (this.ok = true); }
  begin() { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.n = 0; } }
  // p: twelve numbers, the four points along the world's axes from the warden; o: the warden from the eye; a, b: across at the foot and at the tip.
  add(o, p, a, b, W, k0, k1, thick, wear, burn, seed, cold, foot, glass, L, flutter, tears, pulse) {
    if (this.n >= MOST) return; const D = this.d, k = this.n * PETAL; for (let i = 0; i < 4; i++) for (let c = 0; c < 3; c++) D[k + i * 4 + c] = o[c] + p[i * 3 + c]; D[k + 3] = W; D[k + 7] = k0; D[k + 11] = k1; D[k + 15] = thick; D[k + 16] = a[0]; D[k + 17] = a[1]; D[k + 18] = a[2]; D[k + 19] = wear; D[k + 20] = b[0]; D[k + 21] = b[1]; D[k + 22] = b[2]; D[k + 23] = burn; D[k + 24] = seed; D[k + 25] = cold; D[k + 26] = foot; D[k + 27] = glass; D[k + 28] = L; D[k + 29] = flutter; D[k + 30] = tears; D[k + 31] = pulse;
    const x = D[k + 4] + D[k + 8], y = D[k + 5] + D[k + 9], z = D[k + 6] + D[k + 10]; this.z[this.n++] = x * x + y * y + z * z;
  }
  // The nearest first, so that the ones behind them need not be painted.
  sort() { const { n, d, z } = this, o = Array.from({ length: n }, (_, i) => i).sort((a, b) => z[a] - z[b]), e = d.slice(0, n * PETAL); o.forEach((k, i) => d.set(e.subarray(k * PETAL, (k + 1) * PETAL), i * PETAL)); }
  draw(U, shadow) {
    if (!this.n || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g, n } = this, gl = g.gl; if (this.sent !== this.at) { this.sent = this.at; this.sort(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.d, 0, n * PETAL); }
    const lite = this.fx.R.q && this.fx.R.q.fauna < 1, s = this.sl[shadow || lite || this.plain ? 1 : 0]; g.use(shadow ? this.S : this.P, shadow ? U : { ...U, ...this.U, uFine: lite ? 0 : 1 }); if (!shadow) gl.enable(gl.CULL_FACE); gl.bindVertexArray(s.v); gl.drawElementsInstanced(gl.TRIANGLES, s.n, gl.UNSIGNED_SHORT, 0, n); gl.bindVertexArray(null); if (!shadow) gl.disable(gl.CULL_FACE);
  }
}
