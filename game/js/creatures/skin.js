// How creatures are drawn: skinned vertices from a bone texture, and a skin shader that paints patterns, relief and light.
export const MAXBONES = 64;
export const CREATURE_VS = (HEAD, shadow) => HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in uvec4 aI; layout(location=3) in vec4 aW; layout(location=4) in vec4 aX; layout(location=5) in vec4 aY; layout(location=6) in vec4 iA; layout(location=7) in vec4 iB;
uniform sampler2D uBones; uniform int uShells; uniform float uFurLen; ${shadow ? 'uniform mat4 uSMat;' : 'out vec3 vRel,vN,vO,vRN; out vec4 vX,vY,vG0,vG1; flat out vec4 vA,vB; out float vAO; out float vLay;'}
void main(){ int row=int(iA.x+.5); vec3 p=vec3(0),n=vec3(0); for(int i=0;i<4;i++){ float w=aW[i]; if(w<=0.) continue; int b=int(aI[i])*3; vec4 x=texelFetch(uBones,ivec2(b,row),0),y=texelFetch(uBones,ivec2(b+1,row),0),z=texelFetch(uBones,ivec2(b+2,row),0); p+=w*vec3(dot(x,vec4(aP,1)),dot(y,vec4(aP,1)),dot(z,vec4(aP,1))); n+=w*vec3(dot(x.xyz,aN.xyz),dot(y.xyz,aN.xyz),dot(z.xyz,aN.xyz)); } n=normalize(n);
 float lay=0.; if(uShells>1){ lay=float(gl_InstanceID%uShells)/float(uShells-1); float L=uFurLen*aY.x*iB.w; p+=n*L*lay; p+=normalize(vec3(0,-1,0)+n*.2)*L*lay*lay*.0; }
 ${shadow ? 'gl_Position=uSMat*vec4(p,1);' : 'vRel=p; vN=n; vO=aP; vRN=aN.xyz; vX=vec4(aX.x*255.,aX.yzw); vY=aY; { int g=int(aX.x*255.+.5); vG0=vec4(g==0,g==1,g==2,g==3); vG1=vec4(g==4,g==5,g==6,g==7); } vA=iA; vB=iB; vAO=aN.w; vLay=uShells>1?lay:-1.; gl_Position=uVP*vec4(p,1);'} }`;

export const SKIN_GLSL = `
uniform vec4 uReg[56]; uniform vec3 uUpW; uniform float uFurDen;
// The region a pixel belongs to: the one with the largest share of the triangle. Never a number between two others, which would draw slivers of a third skin.
float region(vec4 a,vec4 b){ float r=0.,m=a.x; if(a.y>m){ m=a.y; r=1.; } if(a.z>m){ m=a.z; r=2.; } if(a.w>m){ m=a.w; r=3.; } if(b.x>m){ m=b.x; r=4.; } if(b.y>m){ m=b.y; r=5.; } if(b.z>m){ m=b.z; r=6.; } if(b.w>m) r=7.; return r; }
vec4 vor3(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),h=h33(i+g+7.1),q=g+.15+.7*h-f; float d=dot(q,q); if(d<a){ b=a; a=d; id=h.x; } else b=min(b,d); } return vec4(sqrt(a),sqrt(b),id,0.); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ vec3 g=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-f,f,g); r+=w.x*w.y*w.z*h33(i+g+3.7).x; } return r; }
float fb3(vec3 p){ return .55*vn3(p)+.28*vn3(p*2.1+1.7)+.17*vn3(p*4.3+5.1); }
// Pattern amount in x, accent in y.
vec2 coat(float ty,vec3 o,float s,vec2 uv,float sc,float sh,float seed){ float e=mix(.22,.02,sh); vec3 q=o*sc+seed*13.; vec3 w=(vec3(vn3(q*.5),vn3(q*.5+9.),vn3(q*.5+21.))-.5);
 if(ty<.5) return vec2(0); if(ty<1.5){ vec4 v=vor3(q+w*.7); float r=.2+.3*v.z; return vec2(smoothstep(r+e,r-e,v.x),0.); }
 if(ty<2.5){ float k=o.z*sc+o.y*sc*.25+w.x*2.6+w.y*1.2; float t=abs(fract(k)-.5)*2.; float wd=.38+.25*vn3(q*.8+3.); return vec2(smoothstep(wd-e,wd+e,t),0.); }
 if(ty<3.5){ vec4 v=vor3(q*.8+w*.6); float r=.38+.1*v.z,br=smoothstep(.3,.62,vn3(q*2.6)); float ring=smoothstep(r+.12+e,r+.12,v.x)*smoothstep(r-.1-e,r-.1,v.x)*mix(.35,1.,br); return vec2(ring,smoothstep(r,r-.16,v.x)); }
 if(ty<4.5){ vec4 v=vor3(q*.75+w*.5); return vec2(smoothstep(.02,.1+e,v.y-v.x),v.z); }
 if(ty<5.5){ float t=sin((q.x+q.y*.6+q.z*.8)*1.3+w.x*9.+w.y*7.); return vec2(smoothstep(-e-.1,e+.5,t),smoothstep(.75,1.,t)); }
 if(ty<6.5) return vec2(smoothstep(.5-.5*e-.3*(1.-sh),.5+.5*e+.3*(1.-sh),s+w.x*.18),0.);
 if(ty<7.5){ float t=abs(fract(s*sc+w.x*.5)-.5)*2.; return vec2(smoothstep(.5-e,.5+e,t),0.); }
 if(ty<8.5){ vec2 c=(uv-vec2(.58,.5))*vec2(1.5,1.); float d=length(c)*sc*.5; float a=smoothstep(1.,1.-e*3.,d)*smoothstep(.55,.55+e*3.,d)+smoothstep(.32,.32-e*3.,d); return vec2(a,smoothstep(.62,.5,d)*smoothstep(.3,.36,d)); }
 vec2 g=uv*vec2(sc*.35,sc); g.x+=(vn3(vec3(uv*7.,1.))-.5)*.5; float a=abs(fract(g.y+.12*sin(g.x*5.))-.5)*2.; vec4 v=vor3(vec3(uv*vec2(sc*.7,sc*1.1),seed)); return vec2(max(smoothstep(.82,.97,a),.75*smoothstep(.11,.02,v.y-v.x)),0.); }
float relief(float ty,vec3 o,float s,float sc){ if(ty<.5) return 0.; if(ty<1.5){ vec4 v=vor3(o*sc); return smoothstep(0.,.4,v.y-v.x)*(1.-.4*v.x); } if(ty<2.5){ return .6*abs(vn3(o*sc*vec3(1.,1.,.35))-.5)*2.+.4*vn3(o*sc*2.3); } if(ty<3.5){ vec4 v=vor3(o*sc*.45); return smoothstep(0.,.16,v.y-v.x)*.8+.2*fb3(o*sc); } if(ty<4.5) return vn3(o*sc*2.)*.6+.4*vn3(o*sc*5.); return .5+.5*sin(s*sc*6.2831853); }
struct Skin{ vec3 al,N,em; float ro,me,th,ao; };
bool furCut(vec3 o,float lay,float fur){ vec3 q=o*uFurDen; vec3 i=floor(q); vec3 h=h33(i+1.3); float d=length(fract(q)-.5-(h-.5)*.55); return lay>.02&&(fur<.03||lay>(.35+.65*h.x)*(1.-d*1.5)); }
Skin skin(vec3 N,vec3 V,vec3 O,vec3 RN,vec4 X,vec4 Y,vec4 A,vec4 B,float ao,float lay,float time){
 Skin k; int r=int(X.x+.5)*7; vec4 g0=uReg[r],g1=uReg[r+1],g2=uReg[r+2],g3=uReg[r+3],g4=uReg[r+4],g5=uReg[r+5],g6=uReg[r+6]; float seed=A.y,s=X.y; vec3 a=g0.rgb,b=g1.rgb,c=g2.rgb;
 float dors=RN.y*.5+.5; vec3 col=a; k.ro=g0.a; k.me=g1.a; k.th=max(X.w,g2.a*step(.001,X.w+g2.a)); k.em=vec3(0); k.ao=ao; k.N=N;
 bool eye=X.x>3.5&&X.x<4.5;
 if(eye){ vec2 e=(Y.yz-.5)*2.; float d=length(e); float an=atan(e.y,e.x); float fib=.5+.5*sin(an*38.+vn3(vec3(e*9.,seed))*7.); float pu; float ps=mix(1.,g5.z,A.w); if(g3.x<.5) pu=d/(.34*ps); else if(g3.x<1.5) pu=max(abs(e.y)/(.13*ps),abs(e.x)/.52); else if(g3.x<2.5) pu=max(abs(e.x)/(.13*ps),abs(e.y)/.52); else pu=d/(.2*ps*(1.+.55*cos(an*4.)));
  float ir=smoothstep(.78,.7,d); col=mix(c,mix(a,b,smoothstep(.2,.74,d))*(.55+.75*fib),ir); col=mix(vec3(.004),col,smoothstep(.88,1.08,pu)); col*=1.-.55*smoothstep(.62,.78,d)*ir; k.em=g4.rgb*g4.a*ir*smoothstep(.9,1.3,pu)*(.4+.6*fib)*B.z; k.ro=.05; k.me=0.; k.th=0.;
  float lid=A.z,up=1.12-lid*1.18,lo=-1.15+lid*.95; float L=max(smoothstep(up-.05,up+.02,e.y+.16*e.x*e.x),smoothstep(lo+.05,lo-.02,e.y-.12*e.x*e.x)); if(L>.0){ col=mix(col,uReg[0].rgb*(.55+.3*L),L); k.em*=1.-L; k.ro=mix(k.ro,.6,L); } col*=mix(1.,.55,smoothstep(.75,1.15,d)); k.al=col; return k; }
 float dw=mix(1.,smoothstep(.25,.8,g3.w>0.?dors:1.-dors),abs(g3.w)); vec2 p=coat(g3.x,O,s,Y.yz,g3.y,g3.z,seed); col=mix(a,b,p.x*dw); col=mix(col,c,p.y*dw*.8); col=mix(col,c,smoothstep(.52,.12,dors)*g6.w); float gr=fb3(O*g3.y*1.7+3.); col*=.8+.4*gr; col=mix(col,col.gbr,(fract(seed*7.3)-.5)*.16+B.x);
 if(g6.x>.5&&lay<0.){ float ee=.18/g6.y; float h0=relief(g6.x,O,s,g6.y); vec3 T=normalize(cross(RN,abs(RN.y)<.9?vec3(0,1,0):vec3(1,0,0))),U=cross(RN,T); float hu=relief(g6.x,O+T*ee,s+ee*.0,g6.y)-h0,hv=relief(g6.x,O+U*ee,s,g6.y)-h0; if(g6.x>4.5){ hu=0.; hv=cos(s*g6.y*6.2831853)*.35; }
  vec3 dx=dFdx(O),dy=dFdy(O); vec3 gd=T*hu+U*hv; vec3 vx=dFdx(-V),vy=dFdy(-V); float dt=dot(dx,dx)+dot(dy,dy); if(dt>1e-12){ vec3 px=dFdx(O),py=dFdy(O); float du=dot(gd,px),dv=dot(gd,py); vec3 wx=dFdx(vPosW),wy=dFdy(vPosW); vec3 r1=cross(wy,N),r2=cross(N,wx); float det=dot(wx,r1); vec3 G=sign(det)*(du*r1+dv*r2); float fade=smoothstep(.6/g6.y,.12/g6.y,length(dx)+length(dy)); k.N=normalize(abs(det)*N-G*g6.z*(6./g6.y)*fade*.09*g6.y*g6.y*.16); }
  col*=mix(1.,.6+.55*h0,.75*g6.z); k.ao*=mix(1.,.65+.35*h0,g6.z); k.ro=clamp(k.ro+(.5-h0)*.2*g6.z,.08,1.); }
 if(g5.w>0.){ float nv=sat(dot(k.N,V)); vec3 ir=.5+.5*cos(6.2831853*(vec3(0.,.33,.67)+nv*1.35+gr*.35+s*.4)); float f=g5.w*(.35+.65*pow(1.-nv,1.5)); col=mix(col,ir*(.35+.65*lum(col)+.15),f*.75); k.me=max(k.me,f*.55); k.ro=mix(k.ro,.28,f*.7); }
 float gm=X.z; if(gm>0.&&g4.a>0.){ float pl=1.,ph=s*g5.z-time*g5.y*(1.+A.w*2.)+seed*3.; if(g5.x>.5&&g5.x<1.5) pl=.22+1.1*pow(.5+.5*cos(ph*6.2831853),5.); else if(g5.x<2.5&&g5.x>1.5) pl=.45+.55*sin(ph*6.2831853); else if(g5.x>2.5) pl=.2+1.2*pow(sat(vn3(O*g5.z*4.+time*g5.y*3.)*1.4-.3),3.); vec3 e=g4.rgb*g4.a*gm*max(pl,0.)*B.z; k.em+=e; col=mix(col,g4.rgb*.7+.15,gm*.65); }
 if(lay>=0.){ col*=mix(.32,1.18,lay); k.ao*=mix(.45,1.,lay); k.ro=.95; k.th=max(k.th,.25*lay); }
 k.al=max(col,0.); return k; }
`;
// Lighting shared by the game and the studio. th: 0 solid skin, 1 a thin sheet with light behind it.
export const SKINLIGHT = `
vec3 skinLit(vec3 al,vec3 N,vec3 V,vec3 L,vec3 S,float th,float ro){ float nl=dot(N,L),wr=sat((nl+.28)/1.28); vec3 warm=al*mix(vec3(1),vec3(1.35,.62,.48),.55); vec3 c=al*wr*mix(1.,.62,th); c+=warm*.16*smoothstep(-.32,.12,nl)*smoothstep(.5,.0,nl); vec3 tn=pow(max(al,1e-3),vec3(.75)); c+=tn*th*(.55*sat(-nl)+.55*pow(sat(dot(-V,L)),5.)+.1); float nv=sat(dot(N,V)); c+=al*pow(1.-nv,3.)*.22*sat(nl+.6)*smoothstep(.5,.9,ro); return c*S/3.14159265; }
`;
export const CREATURE_FS = HEAD => HEAD + `in vec3 vRel,vN,vO,vRN; in vec4 vX,vY,vG0,vG1; flat in vec4 vA,vB; in float vAO,vLay; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId; vec3 vPosW;
` + SKIN_GLSL + `
void main(){ if(vB.y<1.&&ign(gl_FragCoord.xy)>vB.y) discard; if(vLay>=0.&&furCut(vO,vLay,vY.x)) discard; vPosW=vRel; vec3 N=normalize(vN),V=-normalize(vRel); if(!gl_FrontFacing&&vX.w>.02) N=-N; else if(dot(N,V)<-.35&&vX.w>.02) N=-N;
 Skin k=skin(N,V,vO,normalize(vRN),vec4(region(vG0,vG1),vX.yzw),vY,vA,vB,vAO,vLay,uTime); float e=max(k.em.r,max(k.em.g,k.em.b)); float es=sqrt(sat(e/16.)); vec3 al=e>.01?mix(k.al,k.em/max(e,1e-4),sat(e*1.5)):k.al; bool sh=k.me>.12||k.ro<.2; o0=vec4(sqrt(sat(al)),k.ro); o1=vec4(k.N*.5+.5,sh?0.:1.); o2=vec4(es,sh?k.me:k.th,k.ao,uId); }`;
// Vertex layout: 36 bytes. Instance layout: iA (bone row, seed, blink, mood), iB (hue shift, fade, glow gain, fur gain).
export function creatureVAO(g, m) {
  const gl = g.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); g.buf(new Uint8Array(m.vtx)); const A = (l, n, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 36, o); };
  A(0, 3, gl.FLOAT, false, 0); A(1, 4, gl.SHORT, true, 12); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 36, 20); A(3, 4, gl.UNSIGNED_BYTE, true, 24); A(4, 4, gl.UNSIGNED_BYTE, true, 28); A(5, 4, gl.UNSIGNED_BYTE, true, 32); g.buf(m.idx, true);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (const l of [6, 7]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 6) * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); return { v, ib, n: m.n, it: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
}
// data: Float32Array of 8 numbers per creature. shells > 1 draws that many fur layers.
export function drawCreatures(g, m, data, count, shells = 1) { const gl = g.gl; gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 8), gl.DYNAMIC_DRAW); for (const l of [6, 7]) gl.vertexAttribDivisor(l, shells); gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.it, 0, count * shells); }
