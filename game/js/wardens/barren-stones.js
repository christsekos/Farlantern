// How the stones of the barren warden are drawn: a pale weathered rind outside, black glass inside, like broken flint. barren-carve.js cuts them.
// Everything is one mesh; each piece moves as a rigid body with its own turn and place.
import { HEAD } from '../shaders.js';
import { HOLLOW, order } from './barren-carve.js';
import { PARTS } from './barren-ways.js';

const ROT = 'vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }\n';
const VS = shadow => HEAD + ROT + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aQ; layout(location=3) in vec3 aS; uniform vec4 uBQ[${PARTS}],uBP[${PARTS}],uBX[${PARTS}];
${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vO; out vec2 vE; flat out vec4 vX,vR; flat out vec3 vS; flat out vec2 vK;'}
void main(){ int i=int(aQ.x+.5); vec4 q=uBQ[i],x=uBX[i]; vec3 rel=uBP[i].xyz+rot(q,aP);
 ${shadow ? 'if(x.x>.55) rel=vec3(0); gl_Position=uSMat*vec4(rel,1);' : 'vRel=rel; vN=aN; vO=aP; vE=aQ.zw; vX=x; vR=q; vS=aS; vK=vec2(aQ.y,aQ.x); gl_Position=uVP*vec4(rel,1);'} }`;
const FS = HEAD + ROT + `#define HOLY ${HOLLOW.y.toFixed(2)}
const vec3 COLD=vec3(.40,.47,1.); vec3 fire(float x){ return mix(mix(vec3(.86,.13,.012),vec3(1.,.44,.07),smoothstep(0.,.5,x)),vec3(1.,.86,.56),smoothstep(.55,1.5,x)); }
in vec3 vRel,vN,vO; in vec2 vE; flat in vec4 vX,vR; flat in vec3 vS; flat in vec2 vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId,uCool,uDark; uniform vec4 uSeeE; uniform sampler3D uN3; uniform sampler2DArray uDet;
vec3 Dx,Dy;
// Detail seen from three sides, so that no face is stretched: rg tilt, b height, a tone.
vec4 tr3(vec3 p,float s,vec3 w,float l,out vec3 n){ vec3 x=Dx*s,y=Dy*s; vec4 a=textureGrad(uDet,vec3(p.zy,l),x.zy,y.zy),b=textureGrad(uDet,vec3(p.xz,l),x.xz,y.xz),c=textureGrad(uDet,vec3(p.xy+.37,l),x.xy,y.xy); vec2 A=a.xy*2.-1.,B=b.xy*2.-1.,C=c.xy*2.-1.; n=vec3(0,A.y,A.x)*w.x+vec3(B.x,0,B.y)*w.y+vec3(C.x,C.y,0)*w.z; return a*w.x+b*w.y+c*w.z; }
void main(){ Dx=dFdx(vO); Dy=dFdy(vO); vec3 N=normalize(vN),V=-normalize(vRel); float k=vK.x,e=vE.x,c=vE.y,d=length(vRel),sd=vK.y*.37; vec3 q=vO+floor(vK.y)*vec3(3.1,1.7,5.3); vec4 n=textureLod(uN3,q*.075,0.),m=textureLod(uN3,q*.33+.3,0.).brga;
 // worn away: while it burns, when it comes right before the eye (then the whole piece goes, vX.x is below 0), and round the line of sight to the traveller. That hole is a little
 // narrower at the back than at the front, so that a rim of the inside shows and the stone looks as thick as it is.
 bool inside=!gl_FrontFacing; float t=dot(vRel,uSeeE.xyz),L=uSeeE.w,ec=9.,dw=abs(vX.x),ew=dw>.002?mix(n.b,m.b,.4)*1.5-.09-dw*1.45:9.;
 if(L>0.&&t>0.&&t<L-.3){ vec3 vd=vRel/d; float rag=textureLod(uN3,vd*2.2+.2,0.).b*.8+textureLod(uN3,vd*7.,0.).g*.2-.5; ec=length(vRel-uSeeE.xyz*t)-(.62+.95*t/L)*(inside?.84:1.)-rag*.7; } if(ec<0.||ew<0.) discard;
 float rm=max(smoothstep(.2,0.,ew)*(vX.x<0.?.1:1.),smoothstep(.16,0.,ec)*.3),rim=uCool<.5?smoothstep(.2,0.,ew):0.,fine=smoothstep(30.,8.,d); vec4 f=vec4(.5); if(fine>0.) f=textureLod(uN3,q*1.6+.1,0.);
 if(inside){ // the inside, seen through a hole: dull black glass
  vec3 I=normalize(mix(-rot(vR,N),V,.5)+(m.rga-.5)*.7); float g=smoothstep(.5,.75,m.g),lit=sat(rm*.8-rim+.1*g*(.3+uDark)),h=sat(rim); vec3 al=mix(mix(vec3(.018,.019,.028),vec3(.06,.062,.085),g),COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(al),.4); o1=vec4(I*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),1.-max(lit,h),.55,uId); return; }
 vec3 al; float ro,ao=1.,seam=0.,vein=0.,form=0.,crestK=0.,print=0.;
 // the rind: weathered stone, as pale as the ground it was torn from
 float rd=.1+.34*smoothstep(.3,.7,n.b)+.22*(m.g-.5)+.07*(f.b-.5); bool skin=k<.5; float rind=skin?1.:smoothstep(rd+.03,rd-.03,c);
 // old fractures: long lines that run through rind and glass alike
 float crackD=abs(textureLod(uN3,vec3(dot(vO,vec3(.62,.7,.36)),dot(vO,vec3(-.5,.72,-.48))*.2,dot(vO,vec3(.6,-.12,-.79))*.2)*.13+sd,0.).b-.5+.05*(m.g-.5));
 vec3 G=N; if(!skin){ // black glass: shells of ripples round the place where the stroke fell
  vec3 g=vO-vS; float r=length(g); g/=max(r,.01); g-=N*dot(g,N); float rp=sin(r*3.6+n.b*7.)*exp(-r*.16)+.35*sin(r*11.+m.b*5.)*exp(-r*.3); G=normalize(N+g*rp*.3+(n.rga-.5)*.34+(m.rga-.5)*.13+(f.rga-.5)*.1*fine); float crest=smoothstep(.45,.95,sin(r*3.6+n.b*7.+1.3))*exp(-r*.13);
  if(k>1.5&&k<2.5){ // the print that the missing thing left: long folds
   float a=atan(vO.x,vO.z)*6.,ph=vO.y*2.1+1.5*sin(a*.42+vO.y*.31)+n.b*2.2,s=sin(ph),fold=pow(.5+.5*cos(ph),7.); G=normalize(G+vec3(.12*cos(a*.42+vO.y*.31),1.,0.)*s*(.22+.3*fold)); vec3 in1=normalize(vec3(0.,HOLY,0.)-vO); float to=sat(dot(G,in1)); print=pow(to,5.)*(.3+.7*fold)*(.45+.9*n.b); seam+=fold*.2*smoothstep(.45,.7,n.r); form+=.35*fold; }
  float chip=smoothstep(.2,.0,e+.45*(m.g-.42)); al=mix(vec3(.036,.037,.054),vec3(.11,.112,.15),smoothstep(.4,.75,m.g)); al+=vec3(.1,.102,.13)*crest*(.3+m.g)+vec3(.12,.122,.145)*chip; ro=.15+.17*n.b+.12*smoothstep(.55,.8,m.g)+.2*chip; form+=crest*.5; crestK=crest; float live=smoothstep(.42,.66,n.r+.3*(m.b-.5));
  seam+=exp(-e*e*mix(1600.,260.,live))*mix(.05,1.2,live); float under=c-rd; seam+=exp(-under*under*mix(700.,160.,live))*step(0.,under)*live*.8; vein=smoothstep(.011,0.,crackD)*smoothstep(.36,.6,n.r+.2*(m.g-.5)); form+=exp(-e*e*30.)+.12*smoothstep(.45,.75,n.b); }
 if(rind>.01){ vec3 an=pow(abs(N),vec3(3.)),n1,n2; an/=an.x+an.y+an.z; vec4 a=tr3(q*.23,.23,an,0.,n1),b=tr3(q*.95+.4,.95,an,4.,n2); float beds=smoothstep(.3,.7,textureLod(uN3,vec3(.2,vO.y*.16+.05*n.r+sd,.6),0.).b),fresh=skin?smoothstep(.55,.0,e+.3*(m.g-.5)):0.;
  vec3 st=mix(vec3(.19,.181,.17),vec3(.3,.286,.265),beds)*(.36+1.2*a.w)*(.58+.84*b.w)*(.38+.9*smoothstep(.15,.6,a.z)); st=mix(st,vec3(.44,.428,.41)*(.55+.75*b.w),fresh*.6); if(!skin) st*=mix(1.25,.7,smoothstep(0.,rd,c)); vec3 R=normalize(N+n1*1.25+n2*.7+(m.rga-.5)*.45);
  // glass has bled into the skin along old cracks
  float cr=skin?smoothstep(.02,.007,crackD)*smoothstep(.42,.56,n.r+.25*exp(-e*1.1)):0.; st=mix(st,vec3(.03,.031,.045),cr); vein=mix(vein,cr*smoothstep(.008,0.,crackD)*1.3,rind); float rs=mix(mix(.86,.72,b.w),.18,cr);
  al=skin?st:mix(al,st,rind); ro=skin?rs:mix(ro,.84,rind); G=normalize(mix(G,R,rind)); ao=mix(1.,.25+.75*smoothstep(.1,.6,a.z),rind); seam=skin?exp(-e*e*700.)*.35:seam*(1.-rind); form*=1.-.85*rind; }
 G=normalize(rot(vR,G)); if(dot(G,V)<0.) G=normalize(G-V*dot(G,V)*1.02);
 // by night the edges carry the outline: a cold thread where two faces meet, and a faint bloom where a face turns away from the eye
 float turn=1.-abs(dot(normalize(rot(vR,N)),V)),edge=uDark*(.12+.95*smoothstep(.38,.72,n.g))*(exp(-e*e*(skin?90.:160.))*(skin?.55:.32)+(skin?.2:.07)*turn*turn*turn);
 float fr=pow(1.-sat(dot(G,V)),3.),sheen=(1.-rind)*(uDark*(.12*form+.2*fr*(.4+n.b))+(1.-uDark)*(.085*crestK*(.4+n.b)+.03*form+.11*fr)+print*(.1+.35*vX.y)),g=vX.y,pulse=.82+.18*sin(uTime*1.9+n.b*14.+sd*5.),lit=sat((seam*smoothstep(.04,.8,g)*1.1+vein*smoothstep(.15,1.,g)*1.1)*pulse+sheen+edge+rm-rim),h=sat(max(rim,vX.w*(seam+vein*1.4+.1*smoothstep(.55,.8,m.b))));
 al=mix(al,COLD,lit); al=mix(al,fire(h*.62),h); o0=vec4(sqrt(sat(al)),clamp(ro,.06,1.)); o1=vec4(G*.5+.5,0.); o2=vec4(max(lit*.62,h*.66),(1.-rind)*(1.-max(lit,h)),ao,uId); }`;

// The stones of a frame. The first barren warden has them carved. A look calls add(); they are drawn wherever the renderer draws the animals, so they get light, shadows and reflections.
export class Stones {
  static of(fx) { return fx.R.barrenStones || (fx.R.barrenStones = new Stones(fx)); }
  constructor(fx) {
    this.fx = fx; this.list = []; this.at = -1; const g = (this.g = fx.g); if (!g) return; const z = fx.R.zoo, d0 = z.draw, me = this; this.P = g.program('stone', VS(false), FS); this.S = g.program('stoneS', VS(true), HEAD + 'void main(){}'); this.cut = order();
    z.draw = function (P, U, shadow, lod, ...more) { d0.call(this, P, U, shadow, lod, ...more); me.draw(U, shadow, lod); };
  }
  // Sends the mesh to the graphics chip once it has been carved.
  build(levels) {
    const g = this.g, gl = g.gl; this.m = levels.map(({ v, ix }) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); g.buf(v); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 3, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 52, o); }); g.buf(ix, true); gl.bindVertexArray(null); return { v: a, n: ix.length, t: ix.BYTES_PER_ELEMENT > 2 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; });
  }
  // One thing per frame: first the mesh, then the two programs, and then a moment for the graphics driver, which goes on working at them in the background. Drawn at once they would hold up the picture.
  ready() {
    if (this.ok) return true; if (this.fx.seen === this.asked) return false; this.asked = this.fx.seen; if (!this.m) { const q = this.cut(); if (q) this.build(q); return false; } for (const p of [this.S, this.P]) if (!p.ready) { if (this.g.done(p)) { this.g.finish(p); this.since = performance.now(); } return false; }
    return (this.ok = performance.now() - this.since > 400);
  }
  // Is there still work to do before anything can be seen?
  get busy() { return !!this.g && !this.ready(); }
  // b: {uBQ, uBP, uBX, uSeeE, uCool, uDark, open: whether some of it is worn through, so that its inside can be seen}
  add(b) { if (this.at !== this.fx.seen) { this.at = this.fx.seen; this.list.length = 0; } this.list.push(b); }
  // The far shadows and low quality make do with the plain mesh.
  draw(U, shadow, lod) { if (!this.list.length || this.at !== this.fx.R.frame - 1 || !this.ready()) return; const { g, fx } = this, gl = g.gl, m = this.m[(shadow && lod > 1) || (fx.R.q && fx.R.q.fauna < 1) ? 1 : 0]; for (const { open, ...b } of this.list) { if (!shadow && !open) gl.enable(gl.CULL_FACE); g.use(shadow ? this.S : this.P, { ...U, ...b }); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, m.t, 0); if (!shadow && !open) gl.disable(gl.CULL_FACE); } gl.bindVertexArray(null); }
}
