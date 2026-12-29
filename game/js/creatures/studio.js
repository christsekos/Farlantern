// Studio: renders contact sheets of one species, for judging shape, skin and movement. Not part of the game.
import { createGL } from '../gl.js';
import { HEAD, FSV } from '../shaders.js';
import { CREATURE_VS, SKIN_GLSL, SKINLIGHT } from './skin.js';
import { Zoo } from './zoo.js';
import { Animal } from './animal.js';
import { hex, norm, sub, add, mul, mad, dot, cross, len, frame, clamp, mix } from '../math.js';

const canvas = document.getElementById('view'), q = new URLSearchParams(location.search), ST = (window.ST = {}), SS = 2;
export const PALS = {
  verdant: { g: ['#4d7a2a', '#86a13a', '#b7a94c'], rock: ['#6d675c', '#9a8f7c'], sand: '#d9c79b', soil: '#5a4630', leaf: ['#3f7d2c', '#c9563c', '#e2a83a'], sea: ['#0b4a5a', '#1f9c94'], glow: null, kind: 'verdant', sky: ['#5f8fce', '#c9d6df', '#6f7a48'] },
  tidal: { g: ['#7a57a8', '#a77fc0', '#d8a9c0'], rock: ['#4d4a5c', '#807a92'], sand: '#f7dfd6', soil: '#54405a', leaf: ['#8a4fc0', '#e08ac0', '#ffd0a8'], sea: ['#083f78', '#35c4d8'], glow: null, kind: 'archipelago', sky: ['#6f8cd0', '#e4cfd6', '#b99aa8'] },
  dune: { g: ['#c08a4a', '#c79a5c', '#b98348'], rock: ['#8e4527', '#d08a55'], sand: '#e0a765', soil: '#a4683a', leaf: ['#7f8f4d', '#a8a25a', '#d98a5a'], sea: ['#0f5a62', '#3cb0a2'], glow: null, kind: 'dune', sky: ['#a9b4c4', '#e9cfa8', '#d09a62'] },
  glacial: { g: ['#dbe6ee', '#c9d9e6', '#b8c9d4'], rock: ['#3f4a58', '#74808e'], sand: '#cfdbe4', soil: '#6d7884', leaf: ['#4f7f86', '#a8d0d8', '#e6f2f6'], sea: ['#1c5f80', '#8fd6e6'], glow: null, kind: 'glacial', sky: ['#6a98d8', '#d6e4ee', '#d8e2ea'] },
  ember: { g: ['#2e2927', '#3a3230', '#4a3c34'], rock: ['#1c1a1c', '#4a4344'], sand: '#38302c', soil: '#2a2220', leaf: ['#ff7a30', '#c23a1c', '#ffb050'], sea: ['#ff4a0c', '#ffb040'], glow: '#ff7a30', kind: 'ember', sky: ['#7a4a3c', '#c98a5a', '#3a302c'] },
  lumen: { g: ['#2b4f6e', '#3f7a86', '#6a5aa0'], rock: ['#3a3550', '#6c6288'], sand: '#a99ac0', soil: '#352c48', leaf: ['#7a3fd0', '#28b0c0', '#f060b0'], sea: ['#1a2a70', '#4a70e0'], glow: '#46f0e0', kind: 'lumen', sky: ['#7a5ab0', '#c4a4c8', '#3f5a74'] },
  barren: { g: ['#807a74', '#8f8880', '#6f6a66'], rock: ['#5a5654', '#9a928a'], sand: '#948c84', soil: '#6c6662', leaf: ['#b0a8a0', '#d0c8c0', '#8a827a'], sea: ['#000000', '#000000'], glow: null, kind: 'barren', sky: ['#0a0c14', '#20222c', '#7a746e'] }
};
const lin = p => { const o = {}; for (const k in p) o[k] = Array.isArray(p[k]) ? p[k].map(hex) : typeof p[k] === 'string' && p[k][0] === '#' ? hex(p[k]) : p[k]; return o; };

const GRADE = `vec3 agx(vec3 c){ c=mat3(.842479062,.0423282423,.0423756950,.0784335999,.878468636,.0784336,.0792237451,.0791661059,.879142955)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; c=max((c-.44)*1.22+.44,0.); float l=lum(c); c=max(l+(c-l)*1.3,0.); c=mat3(1.19687901,-.0528968517,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297440,-.0989611768,1.15107367)*c; return max(c,0.); }`;
const ENV = `uniform vec3 uSky0,uSky1,uSky2; uniform float uAmb; uniform highp sampler2DShadow uSh; uniform mat4 uSM1; uniform vec3 uCenter;
vec3 envc(vec3 d,float ro){ float y=d.y; vec3 s=mix(uSky1,uSky0,pow(sat(y),mix(.55,1.,ro))); vec3 g=uSky2*.55; return mix(g,s,smoothstep(-.02-.35*ro,.02+.35*ro,y))*uAmb; }
float shd(vec3 p,vec3 N){ vec3 q=(uSM1*vec4(p+N*.02,1)).xyz; if(any(lessThan(q.xy,vec2(0)))||any(greaterThan(q.xy,vec2(1)))) return 1.; float s=0.; for(int i=0;i<12;i++){ float a=ign(gl_FragCoord.xy)*6.283+float(i)*2.4,r=sqrt((float(i)+.5)/12.)*.0035; s+=texture(uSh,vec3(q.xy+vec2(cos(a),sin(a))*r,q.z-.0015)); } return s/12.; }`;
const FS = HEAD + `in vec3 vRel,vN,vO,vRN; in vec4 vX,vY,vG0,vG1; flat in vec4 vA,vB; in float vAO,vLay; out vec4 o; vec3 vPosW; uniform int uDebug;
` + SKIN_GLSL + SKINLIGHT + ENV + `
float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
void main(){ if(vLay>=0.&&furCut(vO,vLay,vY.x)) discard; vPosW=vRel; vec3 N=normalize(vN),V=-normalize(vRel); if(!gl_FrontFacing&&vX.w>.02) N=-N; else if(dot(N,V)<-.35&&vX.w>.02) N=-N; vec3 Ng=N; Skin k=skin(N,V,vO,normalize(vRN),vec4(region(vG0,vG1),vX.yzw),vY,vA,vB,vAO,vLay,uTime); N=k.N; float nv=max(dot(N,V),.04);
 float sh=shd(vRel,Ng); vec3 S=uSunCol*sh; vec3 df=k.al*(1.-k.me); vec3 c=skinLit(df,N,V,uSun,S,k.th,k.ro); vec3 H=normalize(uSun+V); vec3 F0=mix(vec3(.04),k.al,k.me); float nl=sat(dot(N,uSun)); vec3 F=F0+(1.-F0)*pow(1.-sat(dot(V,H)),5.); float kk=(k.ro+1.)*(k.ro+1.)/8.; c+=S*nl*min(ggx(sat(dot(N,H)),k.ro*k.ro)*.25/((nl*(1.-kk)+kk)*(nv*(1.-kk)+kk))*F,vec3(20.));
 vec3 am=mix(envc(vec3(0,-1,0),1.),envc(vec3(0,1,0),1.),N.y*.5+.5); c+=df*am*k.ao*(1.+k.th*.5); vec3 R=reflect(-V,N); vec3 Fe=F0+(max(vec3(1.-k.ro),F0)-F0)*pow(1.-nv,5.); c+=envc(R,k.ro)*Fe*k.ao*mix(1.,.3,smoothstep(.5,.95,k.ro)); c+=k.em;
 if(uDebug==1) c=k.N*.5+.5; if(uDebug==2) c=vec3(k.ao); o=vec4(c,1); }`;
const BGF = HEAD + ENV + `in vec2 vUV; out vec4 o; uniform vec3 uCamW; uniform float uFly; void main(){ vec2 nd=vUV*2.-1.; vec3 d=normalize(uCZ+nd.x*uCX+nd.y*uCY); vec3 c=envc(d,.0); c=mix(c,uSky1*uAmb*1.15,exp(-abs(d.y)*7.)*.8); gl_FragDepth=0.; if(d.y<-.002&&uFly<.5){ float t=-uCamW.y/d.y; vec3 p=d*t,w=p+uCamW; float sh=shd(p,vec3(0,1,0)); float g=.9+.1*step(.5,fract((floor(w.x)+floor(w.z))*.5)); float n=h12(floor(w.xz*90.)); vec3 al=uSky2*.8*g*(.92+.16*n); vec3 l=al*(uSunCol*max(uSun.y,0.)*sh/PI+uSky0*uAmb*.9); c=mix(c,l,exp(-t*.012)); gl_FragDepth=clamp(uNear/(t*dot(d,normalize(uCZ))),0.,1.); } o=vec4(c,1); }`;
const POST = HEAD + GRADE + `in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform float uExp; void main(){ vec3 c=textureLod(uT,vUV,0.).rgb; vec3 b=vec3(0); for(int i=0;i<72;i++){ float a=float(i)*2.39996,r=sqrt(float(i)+.5)*.00346; b+=max(textureLod(uT,vUV+vec2(cos(a),sin(a))*r,2.).rgb-1.5,0.); } c+=b/72.*.5; /* close samples from a smaller copy: wide ones a pixel across would print every lamp 24 times */ o=vec4(agx(c*uExp),1); }`;

const ACTS = { idle: { speed: 0 }, walk: { speed: 'walk' }, run: { speed: 'run' }, rest: { speed: 0, want: { rest: 1 } }, feed: { speed: 0, want: { feed: 1 } }, call: { speed: 0, want: { call: 1 } }, show: { speed: 0, want: { show: 1 } }, alert: { speed: 0, want: { alert: 1 } }, fear: { speed: 'run', want: { fear: 1 } }, glide: { speed: 'walk', want: { glide: 1 } }, turn: { speed: 'walk', turn: 0.6 }, ridden: { speed: 'run', want: { ridden: 1 } } };
// A plain figure astride, to judge the seat, the reach of the legs and what the rider can see past.
const RIDER = { id: 'rider', name: 'Rider', kind: 'walker', height: 1.2, build(k) {
  k.res = 0.02; const b = k.bone('body', null, [0, 0, 0]), o = { bone: b, k: 0.05 }, F = k.flesh; F.cone([0, 0.02, 0.02], [0, 0.46, -0.03], 0.13, 0.16, o).cone([0, 0.5, -0.03], [0, 0.62, -0.04], 0.06, 0.06, o).ball([0, 0.76, -0.06], [0.115, 0.14, 0.13], o);
  k.mirror(s => { F.cone([s * 0.09, 0, 0], [s * 0.34, -0.1, -0.36], 0.095, 0.07, o).cone([s * 0.34, -0.1, -0.36], [s * 0.38, -0.5, -0.16], 0.065, 0.05, o).cone([s * 0.38, -0.52, -0.14], [s * 0.38, -0.55, -0.3], 0.05, 0.04, o).cone([s * 0.2, 0.44, -0.03], [s * 0.28, 0.2, -0.16], 0.06, 0.045, o).cone([s * 0.28, 0.2, -0.16], [s * 0.1, 0.14, -0.4], 0.045, 0.035, o); });
  k.skin(0, { a: [0.55, 0.5, 0.42], rough: 0.8, pattern: 0, counter: 0 });
}, pose() {} };

async function boot() {
  const g = createGL(canvas), gl = g.gl, id = q.get('sp') || 'strider', def = (await import(`./species/${id}.js`)).default, PN = q.get('pal') || def.studioPal || 'verdant', pal = lin(PALS[PN]), seed = +(q.get('seed') || 7);
  const P = { c: g.program('creature', CREATURE_VS(HEAD, false), FS), s: g.program('shadow', CREATURE_VS(HEAD, true), HEAD + 'void main(){}'), b: g.program('bg', FSV, BGF), p: g.program('post', FSV, POST) }; for (const k in P) g.finish(P[k]);
  const zoo = new Zoo(g, 32), t0 = performance.now(), sp = zoo.add(def, seed, pal); zoo.ask(sp, 0); const ms = performance.now() - t0; ST.sp = sp; ST.def = def;
  const shT = g.tex('2d', 'd24', 2048, 2048, { cmp: 1 }), shF = g.fbo([], shT); let hdr, hf;
  ST.info = () => { zoo.ask(sp, 1); zoo.ask(sp, 2); const l = sp.lods; return { id, bones: sp.kit.bones.length, legs: sp.kit.legs.length, chains: sp.kit.chains.length, verts: l.map(x => x.verts), tris: l.map(x => x.tris | 0), bad: l.map(x => x.bad), lo: l[0].lo.map(v => +v.toFixed(2)), hi: l[0].hi.map(v => +v.toFixed(2)), buildMs: ms | 0 }; };
  const size = () => { const l = sp.lods[0]; return { c: mul(add(l.lo, l.hi), 0.5), r: len(sub(l.hi, l.lo)) / 2 }; };
  const sky = pal.sky || lin(PALS.verdant).sky;
  // cell: {act, t, az, el, zoom, at:'head'|[x,y,z], lod, night, fov, count, wait}
  ST.sheet = (cells, cols = 3) => {
    const rows = Math.ceil(cells.length / cols), dpr = 1, W = canvas.clientWidth * dpr, H = canvas.clientHeight * dpr; canvas.width = W; canvas.height = H; const cw = Math.floor(W / cols), ch = Math.floor(H / rows); if (hdr) gl.deleteTexture(hdr.t); hdr = g.tex('2d', 'rgba16f', cw * SS, ch * SS, { mips: 1 }); const dp = g.tex('2d', 'd32', cw * SS, ch * SS, { near: 1 }); hf = g.fbo([hdr], dp); const out = [];
    cells.forEach((e, i) => {
      const A = ACTS[e.act || 'idle'], a = new Animal(sp, e.seed || 11, { scale: 1, young: !!e.young }); a.scale = 1; if (e.mem) Object.assign(a.mem ||= {}, e.mem); Object.assign(a.want, A.want || {}, e.want || {}); const sp0 = typeof A.speed === 'string' ? def[A.speed] || 1 : A.speed; a.speed = e.speed ?? sp0; a.turn = A.turn || 0; const fly = !['walker', 'crawler', 'hopper'].includes(def.kind), env = { ground: p => [p[0], e.bumpy ? 0.12 * Math.sin(p[0] * 1.7) * Math.cos(p[2] * 1.3) : 0, p[2]], wind: [1.2, 0, 0.4] }; let hd = 0, slip = 0; const prev = a.gait ? a.gait.legs.map(() => null) : [];
      if (e.look) a.lookAt = e.look; const N = Math.round((e.t ?? 4) * 60); for (let k = 0; k < N; k++) { hd += a.turn / 60; a.f = [-Math.sin(hd), 0, -Math.cos(hd)]; a.place(mad(a.pos, a.f, a.speed / 60), a.f, [0, 1, 0]); if (e.look === 'cam') { const ca = (e.az ?? 35) * Math.PI / 180; a.lookAt = add(a.pos, [Math.sin(ca) * 6, def.height || 2, -Math.cos(ca) * 6]); } a.step(1 / 60, env); if (a.gait) a.gait.legs.forEach((l, j) => { if (l.sw === 0 && prev[j]) { const tip = a.c.world(a.pose.point(l.foot ?? l.lower, l.tip)); slip = Math.max(slip, Math.hypot(tip[0] - l.w[0], tip[2] - l.w[2])); } prev[j] = l.sw === 0 && k > 60; }); }
      const S = size(), c0 = e.at === 'head' ? a.point(def.head || 'head', sp.kit.at(def.head || 'head')) : e.at ? a.c.world(e.at) : a.c.world(S.c), az = (e.az ?? 35) * Math.PI / 180, el = (e.el ?? 8) * Math.PI / 180, hv = Math.atan2(-a.f[0], -a.f[2]), fov = e.fov || 0.5, R = (e.at === 'head' ? (def.headSize || 0.5) * 1.7 : S.r * 0.86) / (e.zoom || 1), D = R / Math.tan(fov / 2) * Math.max(1, ch / cw), dv = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], dw = [dv[0] * Math.cos(hv) + dv[2] * Math.sin(hv), dv[1], -dv[0] * Math.sin(hv) + dv[2] * Math.cos(hv)]; const cam = mad(c0, dw, D); if (!fly) cam[1] = Math.max(cam[1], 0.08); const F = frame(sub(c0, cam), [0, 1, 0]);
      const tan = Math.tan(fov / 2), asp = cw / ch, near = 0.02, ax = mul(F.r, 1 / (tan * asp)), ay = mul(F.u, 1 / tan), az2 = F.f, zz = g.z01 ? 0 : -1, vp = [0, 1, 2].flatMap(k => [ax[k], ay[k], az2[k] * zz, az2[k]]).concat([0, 0, g.z01 ? near : 2 * near, 0]);
      const night = e.night ? 1 : 0, sun = norm(e.sun || [0.55 * F.r[0] - 0.55 * F.f[0], 0.75, 0.55 * F.r[2] - 0.55 * F.f[2]]), sr = S.r * 1.5, X = norm(cross([0, 1, 0.01], sun)), Y = cross(sun, X), o = sub(a.c.world(S.c), cam), col = (k, z0, zo, b) => [0, 1, 2].flatMap(j => [X[j] / sr * k, Y[j] / sr * k, -sun[j] / (sr * 4) * z0, 0]).concat([-dot(o, X) / sr * k + b, -dot(o, Y) / sr * k + b, dot(o, sun) / (sr * 4) * z0 + zo, 1]);
      Object.assign(g.common, { uVP: vp, uPVP: vp, uCX: mul(F.r, tan * asp), uCY: mul(F.u, tan), uCZ: F.f, uSun: sun, uSunCol: night ? [0.10, 0.13, 0.22] : [4.6, 4.2, 3.6], uTime: a.c.t, uNear: near, uRes: [cw * SS, ch * SS], uJit: [0, 0], uFrame: i, uSky0: sky[0], uSky1: sky[1], uSky2: sky[2], uAmb: night ? 0.03 : 1.05, uSh: shT, uSM1: col(0.5, g.z01 ? 0.5 : 0.5, 0.5, 0.5), uCenter: o, uCamW: cam, uFly: fly ? 1 : 0, uDebug: e.debug || 0, uId: 0, uPosW: 0, uExp: night ? 2.4 : 0.62 });
      zoo.begin(); if (e.lod !== undefined) { zoo.ask(sp, e.lod); const s = sp.lods; const keep = zoo.mesh; zoo.mesh = () => e.lod; zoo.put(a, cam, 1); zoo.mesh = keep; } else zoo.put(a, cam, 0.1);
      if (def.ride && (e.rider ?? e.act === 'ridden')) { const b = new Animal(ST.rider ||= zoo.add(RIDER, 1, pal), 1, { scale: 1 }); b.place(a.point(def.ride.bone, def.ride.at), a.f, a.up); b.step(1 / 60, env); zoo.put(b, cam, 0.1); } zoo.upload();
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); g.bind(shF, 2048, 2048); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LESS); zoo.draw(P.s, { uSMat: g.z01 ? col(1, 0.5, 0.5, 0) : col(1, 1, 0, 0) }, true);
      g.bind(hf, cw * SS, ch * SS); gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.ALWAYS); g.use(P.b); g.fs(); gl.depthFunc(gl.GREATER); zoo.draw(P.c, {}, false); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport((i % cols) * cw, H - (Math.floor(i / cols) + 1) * ch, cw, ch); gl.bindTexture(gl.TEXTURE_2D, hdr.t); gl.generateMipmap(gl.TEXTURE_2D); g.use(P.p, { uT: hdr }); g.fs(); out.push({ act: e.act || 'idle', slip: +slip.toFixed(3), y: +a.pose.P[0][1].toFixed(2) });
    }); gl.deleteTexture(dp.t); return new Promise(ok => requestAnimationFrame(() => ok(out)));
  };
  ST.ready = true;
}
boot().catch(e => { ST.error = String(e.stack || e); console.error(ST.error); });
