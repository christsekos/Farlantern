// Frame graph: shadows, g-buffer, clouds, lighting, water + atmosphere, effects, temporal AA, bloom, grade.
import * as G from './shaders.js';
import { Surface } from './planet.js';
import { floraMeshes, islandMesh } from './meshes.js';
import { CREATURE_VS, CREATURE_FS } from './creatures/skin.js';
import { Zoo } from './creatures/zoo.js';
import { hex, rng, hash, norm, dot, cross, sub, mul, mad, len, anyPerp, clamp, sat, mix, ss, TAU, m4model, frame } from './math.js';
const DARK = [0, 0, 0];

export const QUALITY = {
  lowest: { scale: 0.9, fauna: 0.22, K: 1.25, shadow: 1024, clouds: [12, 2, 0.28], atmos: 6, contact: 0, ssr: 0, vol: 0, ao: 0, grass: 1900, grassFar: 56, treeR: 800, lod: 0.44, layers: 800, rest: 1 },
  low: { scale: 0.9, floor: 0.74, fauna: 0.4, K: 1.7, shadow: 1024, clouds: [18, 3, 0.34], atmos: 8, contact: 5, ssr: 0, vol: 0, ao: 0, grass: 3200, grassFar: 76, treeR: 1100, lod: 0.6, layers: 800 },
  medium: { scale: 0.92, floor: 0.74, fauna: 0.7, K: 2, shadow: 1536, clouds: [28, 4, 0.42], atmos: 11, contact: 8, ssr: 1, vol: 1, ao: 1, grass: 2200, grassFar: 68, treeR: 1600, lod: 0.85, layers: 1000 },
  high: { scale: 1, K: 2.45, shadow: 2048, clouds: [40, 5, 0.5], atmos: 14, contact: 12, ssr: 1, vol: 1, ao: 1, grass: 4096, grassFar: 92, treeR: 2100, lod: 1.15, layers: 1400 },
  ultra: { scale: 1.25, K: 3, shadow: 2048, clouds: [56, 6, 0.6], atmos: 20, contact: 16, ssr: 1, vol: 1, ao: 1, grass: 4096, grassFar: 120, treeR: 2600, lod: 1.6, layers: 1900 }
};
const HALTON = Array.from({ length: 16 }, (_, i) => [2, 3].map(b => { let f = 1, r = 0, k = i + 1; while (k) { f /= b; r += f * (k % b); k = Math.floor(k / b); } return r - 0.5; }));
const CUBE = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
const BASE = [22, 105, 680, 9000];

const HOLE_R = 0.024; // the radius of the hole in the stars: twice and a half that of a sun
export class Renderer {
  constructor(g, canvas, quality) {
    this.g = g; this.canvas = canvas; this.qName = quality; this.q = { ...QUALITY[quality] }; this.dyn = 1; this.frame = 0; this.time = 0; this.reset = 2; this.exp = 0; this.lights = []; this.beams = []; this.ribbons = []; this.bodies = []; this.bloomK = 0.075; this.warp = 0; this.fade = 1; this.hurt = 0; this.vig = 0.3; this.pulse = null; this.cas = [];
    this.surf = new Surface(g, { layers: this.q.layers }); this.surf.K = this.q.K; this.surf.treeR = this.q.treeR; this.P = {}; this.zoo = new Zoo(g, 192); const SM = this.q.shadow, F = G.FSV;
    const list = { noise3: [F, G.NOISE3], detail: [F, G.DETAIL], leaves: [F, G.LEAVES], lutT: [F, G.LUT_T], lutM: [F, G.LUT_M], lutE: [F, G.LUT_E], cloudMap: [F, G.CLOUDMAP], sky: [F, G.SKYBOX], terrain: [G.TERRAIN_VS(false), G.TERRAIN_FS], terrainS: [G.TERRAIN_VS(true), G.DEPTH_FS], prop: [G.PROP_VS(false, true), G.PROP_FS], propS: [G.PROP_VS(true, true), G.PROP_DEPTH_FS], body: [G.PROP_VS(false, false), G.PROP_FS], bodyS: [G.PROP_VS(true, false), G.PROP_DEPTH_FS], grass: [G.GRASS_VS, G.GRASS_FS], crea: [CREATURE_VS(G.HEAD, false), CREATURE_FS(G.HEAD)], creaS: [CREATURE_VS(G.HEAD, true), G.HEAD + 'void main(){}'], ssao: [F, G.SSAO], clouds: [F, G.CLOUDS], light: [F, G.LIGHT(SM)], air: [F, G.AIR(SM)], comp: [F, G.COMPOSITE(SM, false)], compW: [F, G.COMPOSITE(SM, true)], far: [F, G.FARATM], ring: [G.RING_VS, G.RING_FS], star: [G.STAR_VS, G.STAR_FS], hole: [G.HOLE_VS, G.HOLE_FS], part: [G.PART_VS, G.PART_FS], beam: [G.BEAM_VS, G.BEAM_FS], ribbon: [G.RIBBON_VS, G.RIBBON_FS], taa: [F, G.TAA], down: [F, G.DOWN], up: [F, G.UP], expo: [F, G.EXPO], local: [F, G.LOCAL], final: [F, G.FINAL] };
    for (const k in list) this.P[k] = g.program(k, ...list[k]);
  }
  async init(progress) {
    const all = Object.values(this.P); for (;;) { const d = all.filter(p => p.ready || this.g.done(p)).length; progress(d / all.length); if (d === all.length) break; await new Promise(r => setTimeout(r, 30)); }
    for (const p of all) this.g.finish(p); this.bake(); this.resize(true);
  }
  bake() {
    const { g } = this, gl = g.gl, tick = (t, w, h, n, P, U) => { for (let i = 0; i < n; i++) { const f = g.fbo([{ tex: t, layer: i }]); g.bind(f, w, h); g.use(P, U(i)); g.fs(); gl.deleteFramebuffer(f); } };
    Object.assign(g.common, { uFrame: 0, uTime: 0, uRes: [1, 1] }); const N = 128;
    this.n3 = g.tex('3d', 'rgba8', N, N, { d: N, rep: 1, mips: 1 }); tick(this.n3, N, N, N, this.P.noise3, i => ({ uZ: (i + 0.5) / N })); gl.bindTexture(gl.TEXTURE_3D, this.n3.t); gl.generateMipmap(gl.TEXTURE_3D);
    this.det = g.tex('arr', 'rgba8', 512, 512, { d: 5, rep: 1, mips: 1, aniso: 4 }); tick(this.det, 512, 512, 5, this.P.detail, i => ({ uL: i })); gl.bindTexture(this.det.tg, this.det.t); gl.generateMipmap(this.det.tg);
    this.leaf = g.tex('arr', 'rgba8', 512, 512, { d: 8, mips: 1, aniso: 4 }); tick(this.leaf, 512, 512, 8, this.P.leaves, i => ({ uL: i })); gl.bindTexture(this.leaf.tg, this.leaf.t); gl.generateMipmap(this.leaf.tg); g.common.uLeaf = this.leaf;
    this.lutT = g.tex('arr', 'rgba16f', 256, 64, { d: 9 }); this.lutM = g.tex('arr', 'rgba16f', 32, 32, { d: 9 }); this.lutE = g.tex('arr', 'rgba16f', 64, 16, { d: 9 });
    this.maps();
    this.expT = [0, 1].map(() => g.tex('2d', 'rgba32f', 1, 1, { near: 1 })); this.expF = this.expT.map(t => g.fbo([t]));
    // grass blade clump: three blades of three segments
    const v = [], ix = []; for (let b = 0; b < 3; b++) { const o = v.length / 3; for (const y of [0, 0.36, 0.7]) v.push(-1, y, b, 1, y, b); v.push(0, 1, b); ix.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4, o + 4, o + 5, o + 6); }
    this.gVao = gl.createVertexArray(); gl.bindVertexArray(this.gVao); g.buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); g.buf(new Uint8Array(ix), true); this.gN = ix.length; gl.bindVertexArray(null);
    // star points
    const r = rng(4242), st = []; for (let i = 0; i < 9000; i++) { const d = r.dir(), b = Math.pow(r(), 7), t = r(), m = 0.05 + b * 5; st.push(...d, m, ...(t < 0.3 ? [1, 0.72, 0.5] : t < 0.7 ? [1, 0.95, 0.88] : [0.68, 0.8, 1]), r()); }
    this.stVao = gl.createVertexArray(); gl.bindVertexArray(this.stVao); g.buf(new Float32Array(st)); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); } gl.bindVertexArray(null); this.stN = st.length / 8;
  }
  maps() { const { g } = this, sm = this.q.shadow; if (this.smTex) { g.gl.deleteTexture(this.smTex.t); for (const f of this.smF) g.gl.deleteFramebuffer(f); } this.smTex = g.tex('arr', 'd24', sm, sm, { d: 4, cmp: 1 }); this.smF = [0, 1, 2, 3].map(i => g.fbo([], { tex: this.smTex, layer: i })); this.cas = []; }
  // Another quality level while playing. The picture buffers follow by themselves, one a frame (see resize).
  level(name) { const Q = QUALITY[name], o = this.q; if (!Q || name === this.qName) return; this.q = { ...Q, layers: o.layers }; this.qName = name; this.surf.K = Q.K; this.surf.treeR = Q.treeR; if (Q.shadow !== o.shadow) this.maps(); }
  resize(force) {
    const { canvas: c } = this, dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = Math.max(320, Math.round(c.clientWidth * dpr)), H = Math.max(200, Math.round(c.clientHeight * dpr)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; force = true; }
    const cap = Math.min(1, Math.sqrt((this.q.scale > 1 ? 5.2e6 : 3e6) / (W * H * this.q.scale * this.q.scale))), s = this.q.scale * this.dyn * cap, w = Math.round(W * s) & ~1, h = Math.round(H * s) & ~1;
    if (force || !this.T) { this.drop(this.next); this.next = null; const n = { w, h, cs: this.q.clouds[2], T: [], F: [] }; for (const _ of this.targets(n, true)); this.swap(n); this.reset = 2; return; }
    // A new render size while playing: making every picture buffer at once stops the game for 70 to 90 ms. So one is made per frame (the work is done by the graphics process, script time does not show it), and the size changes once all are there.
    if (this.next && (this.next.w !== w || this.next.h !== h)) { this.drop(this.next); this.next = null; } const cs = this.q.clouds[2]; if (w === this.w && h === this.h && cs === this.cs) { this.drop(this.next); this.next = null; return; } if (this.next && this.next.cs !== cs) { this.drop(this.next); this.next = null; }
    const n = this.next || (this.next = { w, h, cs, T: [], F: [] }); n.job = n.job || this.targets(n, false); if (n.job.next().done) { this.next = null; this.carry(n); this.swap(n); }
  }
  drop(n) { const gl = this.g.gl; if (!n || !n.T) return; for (const t of n.T) gl.deleteTexture(t.t); for (const f of n.F) gl.deleteFramebuffer(f); }
  swap(n) { this.drop(this); delete n.job; Object.assign(this, n); }
  // Take the picture memory along into the new size, so the change does not flicker.
  carry(n) {
    const gl = this.g.gl, copy = (a, b, w, h, W, H, m) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, w, h, 0, 0, W, H, gl.COLOR_BUFFER_BIT, m); }, i = this.frame & 1; // this.frame is still the last drawn one here
    copy(this.taaF[i], n.taaF[i], this.w, this.h, n.w, n.h, gl.LINEAR);
    for (const [a, b, m] of [[this.cT[i], n.cT[i], gl.LINEAR], [this.cD[i], n.cD[i], gl.NEAREST]]) { const x = this.g.fbo([a], null, false), y = this.g.fbo([b], null, false); copy(x, y, this.cw, this.ch, n.cw, n.ch, m); gl.deleteFramebuffer(x); gl.deleteFramebuffer(y); }
  }
  // Makes all picture buffers of one size, one per step.
  *targets(o, check) {
    const { g } = this, { w, h } = o, t = (f, a = w, b = h, p) => { const x = g.tex('2d', f, a, b, p); o.T.push(x); return x; }, gl = g.gl, N = { near: 1 };
    const f = (a, d) => { const x = g.fbo(a, d, check); o.F.push(x); if (!check) { gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | (d ? gl.DEPTH_BUFFER_BIT : 0)); } /* the first use is what costs time, so it happens here */ return x; };
    o.g0 = t('rgba8', w, h, N); yield; o.g1 = t('rgb10', w, h, N); yield; o.g2 = t('rgba8', w, h, N); yield; o.dep = t('d32', w, h, N); yield; o.gF = f([o.g0, o.g1, o.g2], o.dep); yield;
    o.lit = t('rgba16f'); o.litF = f([o.lit]); yield; o.hdr = t('rgba16f'); yield; o.zT = t('r32f', w, h, N); yield; o.hdrF = f([o.hdr, o.zT]); yield; o.hdrOnly = f([o.hdr]); yield;
    o.aw = w >> 1; o.ah = h >> 1; o.ao = t('r8', o.aw, o.ah); o.aoF = f([o.ao]); yield; o.airL = t('rgba16f', o.aw, o.ah, N); yield; o.airT = t('rgba16f', o.aw, o.ah, N); o.airF = f([o.airL, o.airT]); yield;
    const cs = o.cs; o.cw = Math.round(w * cs); o.ch = Math.round(h * cs); o.cT = []; o.cD = []; o.cF = []; o.taaT = []; o.taaF = []; o.bl = [];
    for (const i of [0, 1]) { o.cT[i] = t('rgba16f', o.cw, o.ch); yield; o.cD[i] = t('rg32f', o.cw, o.ch, N); o.cF[i] = f([o.cT[i], o.cD[i]]); yield; o.taaT[i] = t('rgba16f'); o.taaF[i] = f([o.taaT[i]]); yield; }
    let a = w >> 1, b = h >> 1; for (let i = 0; i < 7 && a > 8 && b > 8; i++) { const x = t('rgba16f', a, b); o.bl.push({ t: x, f: f([x]), w: a, h: b }); a >>= 1; b >>= 1; yield; } o.loT = t('rgba16f', 64, 36); o.loF = f([o.loT]);
  }
  setSystem(sys) {
    const { g } = this, gl = g.gl; this.sys = sys; this.surf.setSystem(sys); this.reset = 2;
    if (this.sky) gl.deleteTexture(this.sky.t); const S = { lowest: 512, low: 512, medium: 768 }[this.qName] || 1024; this.sky = g.tex('cube', 'rgba16f', S, S, { mips: 1 }); const r = rng(hash(sys.seed, 3));
    this.eachFace(this.sky, S, this.P.sky, { uSeed: r() * 40, uN0: sys.neb[0], uN1: norm(cross(sys.neb[0], sys.neb[1])), uC0: sys.nebCol[0], uC1: sys.nebCol[1], uN3: this.n3 }); gl.bindTexture(this.sky.tg, this.sky.t); gl.generateMipmap(this.sky.tg);
    if (this.models) for (const m of this.models) for (const s of m) for (const l of s || []) g.free(l); if (this.cubes) for (const c of this.cubes) if (c) gl.deleteTexture(c.t);
    this.cubes = sys.bodies.map(b => { if (!b.cloud) return null; const c = g.tex('cube', 'rgba8', 512, 512); this.eachFace(c, 512, this.P.cloudMap, { uN3: this.n3, uSeed: b.cloud.seed, uCov: b.cloud.cov - 0.27 }); return c; }); if (!this.noCube) { this.noCube = g.tex('cube', 'rgba8', 1, 1); }
    this.models = sys.bodies.map(() => []); this.islands = null; this.packPlanets([0, 0, 0]); this.bakeLuts();
  }
  eachFace(t, s, P, U) { const { g } = this; for (let i = 0; i < 6; i++) { const f = g.fbo([{ tex: t, face: i }]); g.bind(f, s, s); g.use(P, { ...U, uFace: CUBE[i] }); g.fs(); g.gl.deleteFramebuffer(f); } }
  bakeLuts() { const { g, P } = this, gl = g.gl, n = this.sys.bodies.length; g.common.uLutT = this.lutT; g.common.uLutM = this.lutM; g.common.uLutE = this.lutE; for (const [t, w, h, p] of [[this.lutT, 256, 64, P.lutT], [this.lutM, 32, 32, P.lutM], [this.lutE, 64, 16, P.lutE]]) for (let i = 0; i < n; i++) { const f = g.fbo([{ tex: t, layer: i }]); g.bind(f, w, h); g.use(p, { uI: i }); g.fs(); gl.deleteFramebuffer(f); } }
  loadFlora(b) { if (!b.leafK) { const r = rng(hash(b.seed, 61)), L = { bloom: [0, 1, 3, 5], umbrella: [7, 0, 6, 1], spire: [4, 2] }; b.leafK = Array.from({ length: 9 }, () => [0, 0.5, 0, 0]); for (const f of b.flora) b.leafK[f.slot] = [r.pick(L[f.kind] || [0]), r.range(0.25, 0.75), 0, 0]; } if (!this.models[b.id].length && !b.gas) this.models[b.id] = floraMeshes(b).map(s => s && s.map(m => this.g.model(m, true))); if (b.biome.islands && !this.islands) this.islands = [0, 1, 2].map(i => this.g.model(islandMesh(b.pal, hash(b.seed, i)))); }
  packPlanets(cam) {
    const a = this.uP || (this.uP = new Float32Array(9 * 36)); this.sys.bodies.forEach((b, i) => { const o = i * 36, A = b.atm, c = sub(b.pos, cam), d = len(c), C = b.cloud; a.set([c[0], c[1], c[2], b.R], o); a.set(A ? [...A.bR, A.HR, A.bM, A.HM, A.g, A.H, ...A.bA, A.fog, A.fogH] : [0, 0, 0, 1000, 0, 1000, 0, 1000, 0, 0, 0, 0, 100], o + 4); a.set(C ? [C.b, C.t, C.cov] : [0, 1, 0], o + 17); a.set([d - b.R, d, A ? 1 : 0, 0], o + 20); if (A) a.set([...A.tint, A.aur, ...A.glow, A.gH], o + 24); if (C) a.set([...C.col, C.cir], o + 32); }); this.g.common.uP = a;
  }
  palette(b) {
    const p = b.pal; if (b.gas) return { uCol: [...p.bands[0], ...p.bands[1], ...p.bands[2], ...p.bands[3], ...Array(30).fill(0)], uMatA: [0, 0, 0, 0], uMatB: [0, 0, 0, 0] };
    const k = b.kind, dry = b.dry && k !== 'barren'; return { uCol: [...p.g.flat(), ...p.rock.flat(), ...p.sand, ...p.soil, ...p.snow, ...p.leaf[0], ...p.leaf[1], ...p.sea.flat(), ...(b.glow || [0, 0, 0]), ...p.leaf[2]].slice(0, 42), uMatA: [{ glacial: 0.75, barren: -1, dune: -1, ember: -0.3, dark: -1 }[k] ?? 0.2, 0, b.sea === 1 ? 4.5 : b.sea ? 2 : -1e5, { dune: 0.85, ember: 0.1, barren: 0.25, dark: 0.1 }[k] ?? 0.45], uMatB: [{ dune: 0.35, ember: 0, barren: 0.0, glacial: 0.25, dark: 0 }[k] ?? 1, dry ? 0.8 : 0, k === 'ember' ? 0.9 : 0, k === 'dark' ? 1 : 0] };
  }
  // The hole in the stars, or the star that took its place. q: {d: its direction in the world, rim: a colour or null for each flame, star: 0..1 how much it burns, k: how bright}
  hole(q, h) { const { g, P } = this, x = anyPerp(q.d), y = cross(q.d, x), C = new Float32Array(28); (q.rim || []).forEach((c, i) => c && C.set([...c, 1], i * 4)); g.bind(this.litF, this.w, h); g.use(P.hole, { uHd: q.d, uHx: x, uHy: y, uHr: q.star > 0 ? [0.011, 9, 1, q.star * (q.k || 1)] : [HOLE_R, 2.6, 0, 0], uHc: C }); g.gl.bindVertexArray(g.empty); g.gl.drawArrays(g.gl.TRIANGLE_STRIP, 0, 4); }
  // Mean colour of the ground of a world, for the light it throws back into the shade; the fourth number says how much stands around on it.
  bounce(b) {
    if (b.bounceC) return b.bounceC; const p = b.pal; if (b.gas) return b.bounceC = [0.21, 0.2, 0.17, 0]; const avg = (...c) => [0, 1, 2].map(i => c.reduce((s, x) => s + x[i], 0) / c.length), c = { dune: () => p.sand, glacial: () => p.snow, barren: () => avg(p.rock[0], p.rock[1], p.soil), ember: () => avg(p.rock[0], p.rock[1], p.soil) }[b.kind]?.() || avg(p.g[0], p.g[1], p.g[2], p.g[2], p.soil);
    const l = Math.max(c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, 1e-3), t = clamp(l, 0.15, 0.5) / l; return b.bounceC = [...c.map(v => mix(l, v, 0.6) * t), { dune: 0.4, barren: 0.3, glacial: 0.3, ember: 0.4 }[b.kind] ?? 0.62];
  }
  /* cam: {pos, f:{r,u,f}, fov}; act: nearest body */
  render(S, dt) {
    const { g, P, surf, q } = this, gl = g.gl, { cam, act, sun, sunRot, sunCol } = S, bs = this.sys.bodies; this.resize(); this.frame++; this.time += dt; const { w, h } = this, C = g.common;
    const alt = len(sub(cam.pos, act.pos)) - act.R, near = S.near || 0.12, tan = Math.tan(cam.fov / 2), asp = w / h, jit = HALTON[this.frame % 16], J = [jit[0] * 2 / w, jit[1] * 2 / h], F = cam.f;
    const cx = mul(F.r, tan * asp), cy = mul(F.u, tan), ax = mul(F.r, 1 / (tan * asp)), ay = mul(F.u, 1 / tan), az = F.f, zz = g.z01 ? 0 : -1;
    const vp = (jx, jy) => [0, 1, 2].flatMap(i => [ax[i] + az[i] * jx, ay[i] + az[i] * jy, az[i] * zz, az[i]]).concat([0, 0, g.z01 ? near : 2 * near, 0]);
    const camD = this.pCam ? sub(cam.pos, this.pCam) : [0, 0, 0]; if (len(camD) > 4000 + alt * 0.3) this.reset = Math.max(this.reset, 1);
    Object.assign(C, { uVP: vp(...J), uPVP: this.pVP || vp(0, 0), uCX: cx, uCY: cy, uCZ: F.f, uSun: sun, uSunCol: sunCol, uTime: this.time, uNear: near, uRes: [w, h], uJit: J, uFrame: this.frame % 1024, uN3: this.n3, uDet: this.det, uSky: this.sky, uSkyRot: sunRot.inv, uSkyInv: sunRot.m, uCamD: camD, uDepth: this.dep, uStar: act.atm ? Math.max(1 - ss(-0.24, -0.02, dot(norm(sub(cam.pos, act.pos)), sun)), ss(0.38, 0.95, alt / act.atm.H) * 2) : 2, uN0: this.sys.neb[0], uI: act.id, uCamPosD: [0, 0, 0] });
    this.zoo.detail = this.q.fauna || 1; this.zoo.upload(); this.packPlanets(cam.pos); this.pVP = vp(0, 0); this.pCam = cam.pos; const wT = this.time * (act.wind || 0) * 16; C.uWind = [wT, wT * 0.12, wT * 0.5]; C.uCloudRot = this.cloudRot(act); C.uCloudCube = this.cubes[act.id] || this.noCube; C.uReset = this.reset > 0 ? 1 : 0;
    // Seen from space the galaxy steps back behind sunlit ground, and planetshine no longer lifts a night side far below.
    { const H = act.atm ? act.atm.H : 36000, k = act.atm ? ss(0.38, 0.95, alt / H) : 1; C.uStar *= 1 - 0.55 * k * ss(-0.3, 0.2, dot(norm(sub(cam.pos, act.pos)), sun)); S = { ...S, shineC: mul(S.shineC, 1 - 0.88 * ss(3, 26, alt / H)) }; }
    // frustum planes through the camera
    const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => norm(a ? sub(mul(F.f, tan * asp), mul(F.r, a)) : sub(mul(F.f, tan), mul(F.u, b)))), planes = e;
    surf.begin(); surf.deep = !!this.loading; /* few frames may be drawn while loading, so each asks for more */ surf.drain(this.loading ? 40 : 4); surf.stats.patches = surf.stats.tris = 0; const lists = bs.map(b => { const l = [], d = len(sub(cam.pos, b.pos)); if (b.R / d / tan * h > 0.7) surf.select(b, sub(cam.pos, b.pos), planes, l); return l; }); const eye = sub(cam.pos, act.pos); this.loadFlora(act); const tiles = surf.scatter(act, eye, alt); surf.dispatch();
    if (this.gone) for (const t of tiles) t.gone = this.gone.get(t.key); { const m = S.night > 0.5 && S.shine[3] > 0, L = m ? S.shine.slice(0, 3) : sun, ks = clamp(alt / 90, 1, 9); this.instances(act, eye, tiles, planes, L, [0, 1].map(i => ({ o: mul(F.f, BASE[i] * ks * 0.62), r: BASE[i] * ks * 1.415 + 3 }))); } this.tiles = tiles; this.tileN = tiles.length;
    // ---- shadows
    g.mark('shadow');
    const moon = S.night > 0.5 && S.shine[3] > 0, lamp = moon ? S.shine.slice(0, 3) : sun; if (moon !== this.moon) { this.moon = moon; this.cas = []; }
    const pc = sub(act.pos, cam.pos), low = alt < 60000, X = anyPerp(lamp), Y = cross(lamp, X), ks = clamp(alt / 90, 1, 9), SM = q.shadow, sm = [], sr = []; gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearDepth(1); gl.disable(gl.CULL_FACE);
    for (let i = 0; i < 4; i++) {
      let c = this.cas[i]; const due = !c || this.reset > 0 || (q.rest ? i < 1 || (i === 1 ? this.frame % 4 === 1 : this.frame % 8 === i * 4 - 5) /* lowest: the far maps rest longer */ : q.fauna < 0.5 ? i < 1 || (i === 1 ? this.frame % 2 === 1 : this.frame % 4 === (i - 2) * 2) /* low: one more map a frame, in turn */ : i < 2 || this.frame % (i === 2 ? 2 : 4) === i - 2), r = BASE[i] * ks; if (due) { const o = mad(cam.pos, F.f, r * 0.62), tx = 2 * r / SM; c = this.cas[i] = { X, Y, L: lamp, a: Math.round(dot(o, X) / tx) * tx, b: Math.round(dot(o, Y) / tx) * tx, d: dot(o, lamp), r, z: Math.max(r * 3.2, 160 + r) }; }
      const tr = [(dot(cam.pos, c.X) - c.a) / c.r, (dot(cam.pos, c.Y) - c.b) / c.r, -(dot(cam.pos, c.L) - c.d) / c.z], col = (sx, sy, sz, ox, oy, oz) => [0, 1, 2].flatMap(k => [c.X[k] / c.r * sx, c.Y[k] / c.r * sy, -c.L[k] / c.z * sz, 0]).concat([tr[0] * sx + ox, tr[1] * sy + oy, tr[2] * sz + oz, 1]); sm.push(...col(0.5, 0.5, 0.5, 0.5, 0.5, 0.5)); sr.push(2 * c.r / SM);
      if (!due) continue; const U = { uSMat: g.z01 ? col(1, 1, 0.5, 0, 0, 0.5) : col(1, 1, 1, 0, 0, 0), uPC: pc }; g.bind(this.smF[i], SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); if (!low && i > 1) continue;
      if (low) { const L = lists[act.id].filter(t => { const p = [t.x, t.y, t.z], cr = [c.a - dot(cam.pos, c.X), c.b - dot(cam.pos, c.Y)]; return Math.abs(dot(p, c.X) - cr[0]) < c.r + t.n.r && Math.abs(dot(p, c.Y) - cr[1]) < c.r + t.n.r; }); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); g.use(P.terrainS, { ...U, uPos: surf.pos, uMorph: 0.75, uStep: i > 1 ? 2 : 1 }); surf.draw(surf.fill(L, surf.K * surf.ease), i > 1); gl.disable(gl.POLYGON_OFFSET_FILL); }
      if (i < 3) { this.drawBodies(P.bodyS, U, true); this.zoo.draw(P.creaS, U, true, i, this.q.fauna < 1); if (alt < 1500) { for (const [sl, ls] of this.models[act.id].entries()) { if (ls) g.use(P.propS, { ...U, uFade: q.treeR, uWindS: act.wind * 0.8, uPush: [0, 0, 0, 0], uLeafK: act.leafK[sl] }); if (!ls || (i === 2 && sl > 2 && sl !== 6) || (i === 0 && sl === 99)) continue; const k = i === 0 ? [0, 1] : i === 1 ? [0, 1, 2] : [1, 2]; for (const l of k) this.drawInst(ls[l], i === 0 ? 'n0' : i === 1 ? 'n1' : 'cnt'); } } }
    }
    Object.assign(C, { uShadow: this.smTex, uSM: sm, uSR: sr, uSOn: 1, uFarK: 1 - 0.86 * S.night, uShine: S.shine, uShineC: S.shineC, uNight: S.night });
    // ---- g-buffer
    g.mark('gbuffer');
    g.bind(this.gF, w, h); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 1, 0]); gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.GREATER); this.drawBodies(P.body, { uId: (100 + act.id) / 255, uPC: pc }); g.mark('creatures'); this.zoo.draw(P.crea, { uId: (100 + act.id) / 255 }, false);
    g.mark('props');
    if (alt < 1500) { gl.disable(gl.CULL_FACE); const U = { uPC: pc, uFade: q.treeR, uWindS: act.wind * 0.8, uPush: [0, 0, 0, 0], uId: (100 + act.id) / 255, uGlow: 1, uPanel: 0, uNight: S.night, uTint: [1, 1, 1, 0], uFlameC: DARK }; for (const [sl, ls] of this.models[act.id].entries()) if (ls) { g.use(P.prop, { ...U, uLeafK: act.leafK[sl], uDetS: sl < 3 ? 2.4 : sl === 6 ? 0.55 : sl === 7 ? 0.4 : 0, uFade: sl === 6 ? q.treeR * 0.75 : sl > 2 ? 185 : q.treeR }); for (const l of ls) this.drawInst(l); } g.mark('grass'); if (act.grass && alt < 120) this.drawGrass(act, lists[act.id], pc, planes, S); }
    g.mark('terrain'); gl.enable(gl.CULL_FACE); const shown = bs.map((b, i) => i).filter(i => lists[i].length).sort((a, b) => len(sub(bs[a].pos, cam.pos)) - len(sub(bs[b].pos, cam.pos)));
    for (const i of shown) { const b = bs[i], ax = b.gas ? (b.ring ? b.ring.n : norm([0.2, 1, 0.1])) : [0, 1, 0]; const all = lists[i].filter(t => t.vis).sort((a, b) => a.d - b.d); for (const half of [false, true]) { const L = all.filter(t => (t.n.l < b.maxL - 1 && !b.gas) === half); if (!L.length) continue; g.use(P.terrain, { ...this.palette(b), uPos: surf.pos, uNrm: surf.nrm, uMsk: surf.msk, uPC: sub(b.pos, cam.pos), uMorph: 0.75, uStep: half ? 2 : 1, uId: i / 255, uGas: b.gas ? 1 : 0, uCan: i === act.id ? q.treeR : 1, uGasP: b.gas ? [...ax, 0] : [b.wind, 0, 0, b.sea === 1 ? 1 : 0] }); surf.draw(surf.fill(L, surf.K * surf.ease), half); } }
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    // ---- ambient occlusion, clouds
    g.mark('ao+clouds');
    g.bind(this.aoF, this.aw, this.ah); if (q.ao && alt < 20000) { g.use(P.ssao, { uG1: this.g1, uFoc: 0.5 / tan / asp }); g.fs(); } else { gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    const ci = this.frame & 1, cl = act.cloud && alt < act.R * 5; if (cl) { g.bind(this.cF[ci], this.cw, this.ch); const inC = alt > act.cloud.b * 0.9 && alt < act.cloud.t * 1.1; g.use(P.clouds, { uHist: this.cT[1 - ci], uHistD: this.cD[1 - ci], uSteps: Math.round(q.clouds[0] * (inC ? 1.7 : 1)), uLSteps: q.clouds[1], uSeaOn: act.sea ? 1 : 0, uCR: [this.cw, this.ch], uReset: this.reset > 0 || !this.hadC ? 1 : 0 }); g.fs(); } this.hadC = cl;
    // ---- lighting
    g.mark('light');
    const G0 = bs.find(b => b.ring), rg = G0 && G0.ring, lt = this.lights.slice(0, 8), uL = new Float32Array(64); lt.forEach((l, i) => uL.set([...sub(l.p, cam.pos), l.r, ...l.c, 0], i * 8)); const pu = this.pulse, uPulse = pu ? [...sub(pu.p, cam.pos), pu.r] : [0, 0, 0, 0], LC = { uL, uNL: lt.length, uPulse, uPulseC: pu ? pu.c : [0, 0, 0] };
    g.bind(this.litF, w, h); g.use(P.light, { ...LC, uG0: this.g0, uG1: this.g1, uG2: this.g2, uAO: this.ao, uShine: S.shine, uShSel: moon ? 1 : 0, uNight: S.night, uBnc: this.bounce(act), uFire: act.sea === 2 ? [9, 2.5, 0.75] : [0, 0, 0], uCon: q.contact, uRingN: rg ? [...rg.n, 0] : [0, 1, 0, 0], uRingR: rg ? [rg.inner, rg.outer, 0, 1] : [0, 1, 0, 0], uRingP: [rg ? G0.id : -9, rg ? rg.seed : 0, 0], uCaus: [0, 0, 0, act.sea === 1 ? 1 : 0] }); g.fs();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); g.use(P.star, { uPx: h / 1000 }); gl.bindVertexArray(this.stVao); gl.drawArrays(gl.POINTS, 0, this.stN); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); if (S.hole) this.hole(S.hole, h);
    for (const b of [...bs].sort((a, b) => len(sub(b.pos, cam.pos)) - len(sub(a.pos, cam.pos)))) { const c = sub(b.pos, cam.pos), d = len(c), isA = b === act; if (b.ring) this.ring(b, c, isA && alt < b.atm.H ? 0 : isA ? 1 : 1); if (!isA && b.atm && b.R / d / tan * h > 1.2 && dot(c, F.f) > -b.R * 1.2) { if (this.scissor(c, b.R + b.atm.H, F, tan, asp, w, h)) { g.use(P.far, { uI: b.id, uCloudRot: this.cloudRot(b), uCC: this.cubes[b.id] || this.noCube, uSeaF: [b.sea, 0, 0, 0], uSeaC0: b.pal.sea ? b.pal.sea[0] : [0, 0, 0], uSeaC1: b.pal.sea ? b.pal.sea[1] : [0, 0, 0] }); g.fs(); gl.disable(gl.SCISSOR_TEST); } } if (b.ring && !isA) this.ring(b, c, 2); }
    gl.disable(gl.BLEND);
    // ---- water, atmosphere
    g.mark('composite');
    const md = v => ((v % 1024) + 1024) % 1024, sea = [act.sea, act.sea === 3 ? 0.12 : 0.35 + 0.55 * act.wind, act.sea === 1 ? 0.55 : 1.2, act.heart ? 1 : 0]; g.mark('air'); if (act.atm) { g.bind(this.airF, this.aw, this.ah); g.use(P.air, { uAS: q.atmos, uSea: sea, uVol: q.vol && alt < 12000 ? 1 : 0, uAurora: act.biome.aurora ? 1 : act.kind === 'lumen' ? 0.35 : 0 }); g.fs(); }
    g.mark('water'); g.bind(this.hdrF, w, h); const CU = { ...LC, uLit: this.lit, uCloudT: this.cT[ci], uCloudD: this.cD[ci], uCO: cl ? 1 : 0, uAirL: this.airL, uAirT: this.airT, uAR: [this.aw, this.ah], uSea: sea, uSeaC0: act.pal.sea ? act.pal.sea[0] : [0, 0, 0], uSeaC1: act.pal.sea ? act.pal.sea[1] : [0, 0, 0], uSeaOff: eye.map(md), uSSR: q.ssr && alt < 3000 ? 1 : 0, uCR: [this.cw, this.ch] }; g.use(P.comp, CU); g.fs(); if (act.sea) { g.use(P.compW, CU); g.fs(); }
    // ---- light effects
    g.mark('effects');
    g.bind(this.hdrOnly, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); if (act.ring && alt > act.atm.H) this.ring(act, sub(act.pos, cam.pos), 2, true); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(g.empty);
    for (const b of this.beams) { g.use(P.beam, { uA: sub(b.a, cam.pos), uB: sub(b.b, cam.pos), uW: b.w, uBC: b.c, uMode: b.m || 0, uZ: this.zT }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (this.ribbons.length) this.drawRibbons(act, alt, cl ? this.cT[ci] : null);
    for (const p of S.parts || []) { const bx = p.size; g.use(P.part, { uZ: this.zT, uBox: eye.map(v => ((v % bx) + bx) % bx), uUp: norm(eye), uVel: p.vel, uPCol: p.col, uKind: [bx, p.r, p.streak || 0, p.a], uAmp: [p.sway || 0, p.blink || 0, 0, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.n); } gl.disable(gl.BLEND);
    // ---- temporal AA, bloom, exposure, grade
    g.mark('post');
    const ti = this.frame & 1; g.bind(this.taaF[ti], w, h); g.use(P.taa, { uCur: this.hdr, uHist: this.taaT[1 - ti], uZ: this.zT, uG2: this.g2 }); g.fs(); let src = this.taaT[ti], sw = w, sh = h;
    this.bl.forEach((b, i) => { g.bind(b.f, b.w, b.h); g.use(P.down, { uT: src, uPx: [1 / sw, 1 / sh], uFirst: i ? 0 : 1 }); g.fs(); src = b.t; sw = b.w; sh = b.h; }); g.bind(this.loF, 64, 36); g.use(P.local, { uT: this.bl[Math.min(4, this.bl.length - 1)].t, uE: this.expT[this.exp] }); g.fs(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = this.bl.length - 1; i > 0; i--) { const a = this.bl[i], b = this.bl[i - 1]; g.bind(b.f, b.w, b.h); g.use(P.up, { uT: a.t, uPx: [1 / a.w, 1 / a.h], uK: 0.95 }); g.fs(); } gl.disable(gl.BLEND);
    const ei = this.exp ^= 1, lt3 = this.bl[Math.min(4, this.bl.length - 1)]; g.bind(this.expF[ei], 1, 1); g.use(P.expo, { uT: lt3.t, uPrev: this.expT[1 - ei], uDt: dt, uLim: S.expLim || [0.02, 1.5 + 3.3 * S.night] }); g.fs();
    const sc = [dot(sun, F.r) / (tan * asp), dot(sun, F.u) / tan, dot(sun, F.f)], canvas = this.canvas; g.bind(null, canvas.width, canvas.height); g.use(P.final, { uT: this.taaT[ti], uB: this.bl[0].t, uLo: this.loT, uE: this.expT[ei], uZ: this.zT, uSunP: sc[2] > 0.05 ? [sc[0] / sc[2] * 0.5 + 0.5, sc[1] / sc[2] * 0.5 + 0.5, S.flare ?? 1, 0] : [0, 0, 0, 0], uBloom: this.bloomK, uSat: S.sat || 1.3, uWarp: this.warp, uFade: this.fade, uVig: this.vig, uHurt: this.hurt, uSharp: [1.15, 0.7], uTintP: S.tint || [0.6, 0.8, 1], uOut: [canvas.width, canvas.height] }); g.fs(); g.mark(null); if (this.reset > 0) this.reset--;
  }
  // Ribbons {c: centre of the world, R, a, b: directions of two lanterns, H, k: grown 0..1 from a, c0, c1, s: strength, veil, flash, seed}.
  drawRibbons(act, alt, clouds) {
    const { g } = this, gl = g.gl, cam = this.pCam, air = act.atm ? sat(1 - (alt - act.atm.H * 0.5) / (act.atm.H * 0.7)) : 0; gl.bindVertexArray(g.empty);
    for (const q of this.ribbons) { const co = clamp(dot(q.a, q.b), -1, 1), t = norm(mad(q.b, q.a, -co)), U = { uZ: this.zT, uCloudT: clouds || this.zT, uPC: sub(q.c, cam), uDA: q.a, uDT: t, uArc: [q.R, q.H, Math.acos(co), q.k], uC0: q.c0, uC1: q.c1, uSky: [clouds && act.cloud && alt < act.cloud.b ? 1 : 0, act.cloud ? act.cloud.b : 0, q.here ? air : 0, 0.0135] };
      for (const veil of q.veil > 0.01 ? [1, 0] : [0]) { g.use(this.P.ribbon, { ...U, uRib: [q.s * (veil ? q.veil : 1), veil, q.flash || 0, q.seed || 0] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, G.RIB * 2 + 2); } }
  }
  cloudRot(b) { const w = this.time * 0.00002 * (1 + (b.wind || 0)) + (b.cloudPhase || 0), c = Math.cos(w), s = Math.sin(w); return [c, 0, -s, 0, 1, 0, s, 0, c]; }
  // Turn the cloud deck so that broken cloud stands around direction d, with a clear view along f.
  pickClouds(b, d, f) {
    const t = this.cubes[b.id]; if (!t) return; const gl = this.g.gl, N = 512, px = CUBE.map((_, i) => { const f = this.g.fbo([{ tex: t, face: i }]), a = new Uint8Array(N * N * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.deleteFramebuffer(f); return a; });
    const look = v => { let k = 0, m = -9; for (let i = 0; i < 6; i++) { const z = dot(v, CUBE[i].slice(6)); if (z > m) { m = z; k = i; } } const q = o => clamp(Math.floor((dot(v, CUBE[k].slice(o, o + 3)) / m * 0.5 + 0.5) * N), 0, N - 1); return px[k][(q(3) * N + q(0)) * 4] / 255; };
    const e1 = anyPerp(d), e2 = cross(d, e1), pts = [6e3, 14e3, 26e3, 45e3].flatMap((r, j) => Array.from({ length: 10 }, (_, i) => [norm(mad(mad(d, e1, Math.cos(i * 0.628 + j) * r / b.R), e2, Math.sin(i * 0.628 + j) * r / b.R)), j])); const sd = cross(f, d), clear = [3e3, 5e3, 7e3, 9e3, 12e3, 16e3].flatMap(r => [-0.45, -0.15, 0.15, 0.45].map(a => norm(mad(mad(d, f, r / b.R), sd, a * r / b.R)))); let best = -1e9, w0 = 0;
    for (let i = 0; i < 480; i++) { const w = i / 480 * TAU, c = Math.cos(w), s = Math.sin(w); let near = 0, all = 0, sq = 0; for (const [p, j] of pts) { const v = look([c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]); all += v; sq += v * v; if (j < 2) near += v; } let ahead = 0; for (const p of clear) ahead += look([c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]]) / 24; all /= 40; near /= 20; const k = -3 * Math.max(0, ahead - 0.22) - 9 * (all - 0.5) ** 2 - 5 * Math.max(0, near - 0.42) ** 2 + 1.8 * Math.sqrt(Math.max(0, sq / 40 - all * all)); if (k > best) { best = k; w0 = w; } }
    b.cloudPhase = w0; this.reset = 2;
  }
  scissor(c, R, F, tan, asp, w, h) { // tight box around a sphere; false when off screen
    const z = dot(c, F.f), d = len(c), gl = this.g.gl; if (d < R * 1.5 || z < R * 1.1) return z > -R; const x = dot(c, F.r) / z / (tan * asp), y = dot(c, F.u) / z / tan, k = R / Math.sqrt(Math.max(1, z * z - R * R)) * (1 + Math.hypot(x * tan * asp, y * tan)) * 1.05, rx = k / (tan * asp), ry = k / tan, x0 = Math.floor((x - rx) * 0.5 * w + w / 2) - 2, x1 = Math.ceil((x + rx) * 0.5 * w + w / 2) + 2, y0 = Math.floor((y - ry) * 0.5 * h + h / 2) - 2, y1 = Math.ceil((y + ry) * 0.5 * h + h / 2) + 2; const a = Math.max(0, x0), b = Math.max(0, y0), e = Math.min(w, x1), f = Math.min(h, y1); if (e <= a || f <= b) return false; gl.enable(gl.SCISSOR_TEST); gl.scissor(a, b, e - a, f - b); return true;
  }
  ring(b, c, side) { const { g } = this, gl = g.gl, r = b.ring, X = anyPerp(r.n); g.use(this.P.ring, { uPC: c, uRX: X, uRY: cross(r.n, X), uRN: r.n, uIO: [r.inner, r.outer], uPR: b.R, uSeed: r.seed, uSide: side, uTop: b.R + b.atm.H, uC0: r.col[0], uC1: r.col[1], uC2: r.col[2] }); gl.bindVertexArray(g.empty); gl.drawArrays(gl.TRIANGLES, 0, 256 * 6); }
  drawInst(m, part = 'cnt') { if (!m || !m[part]) return; const gl = this.g.gl; gl.bindVertexArray(m.v); gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.it, 0, m[part]); }
  // bodies: {m, model(rel matrix fn), bones, glow, panel, attached, tint}
  drawBodies(P, U, shadow) { const { g } = this, gl = g.gl, cam = this.pCam; for (const b of this.bodies) { if (shadow && b.noShadow) continue; g.use(P, { ...U, uModel: m4model(b.f, sub(b.p, cam), b.s || 1), uBones: b.bones || null, uSkin: b.bones ? 1 : 0, uGlow: b.glow ?? 1, uPanel: b.panel || 0, uNight: 1, uTint: b.tint || [1, 1, 1, 0], uFlameC: b.flame || DARK, uLeafK: [0, 0, 0, 0], uDetS: b.panel ? 0.23 : 0, ...(b.att && !shadow ? { uId: U.uId + 100 / 255 } : {}) }); gl.bindVertexArray(b.m.v); gl.drawElements(gl.TRIANGLES, b.m.n, b.m.it, 0); } }
  // Each list is kept in three parts: what can shade the first shadow map, what can shade the second, and the rest. So the near maps draw only the few plants that reach them.
  instances(act, eye, tiles, planes, lamp, reach) {
    const M = this.models[act.id], q = this.q; for (const s of M) for (const l of s || []) l.cnt = l.n0 = l.n1 = 0; if (!M.length) return; const L = q.lod, [lx, ly, lz] = lamp, [A, B] = reach, hit = (c, x, y, z, r) => { x -= c.o[0]; y -= c.o[1]; z -= c.o[2]; const a = x * lx + y * ly + z * lz, m = c.r + r; return x * x + y * y + z * z - a * a < m * m; };
    for (const t of tiles) {
      const x = t.c[0] - eye[0], y = t.c[1] - eye[1], z = t.c[2] - eye[2], R = t.arc * 0.72 + 420, dT = Math.hypot(x, y, z); let vis = true; if (dT > 260) for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z < -R) { vis = false; break; } if (!vis) continue;
      for (let k = 0; k < t.rules.length; k++) {
        const a = t.lists[k], sl = t.rules[k].slot, m = M[sl]; if (!m || !a.length) continue; const tr = sl < 3, d0 = (tr ? 95 : sl === 6 ? 60 : 22) * L, d1 = (tr ? 420 : sl === 6 ? 240 : 70) * L, dm = sl < 3 ? q.treeR : sl === 6 ? q.treeR * 0.75 : 185;
        for (let i = 0; i < a.length; i += 6) { const px = a[i] + x, py = a[i + 1] + y, pz = a[i + 2] + z, sc = a[i + 3], d = Math.sqrt(px * px + py * py + pz * pz); if (d > dm) continue; const kk = d * (tr ? 9 / sc : 1), l = m[kk < d0 ? 0 : kk < d1 ? 1 : 2]; if (t.gone && t.gone.has(k * 100000 + i)) continue; let o = l.cnt * 8; if (o + 8 > l.data.length) { const n = new Float32Array(l.data.length * 2); n.set(l.data); l.data = n; } const D = l.data, rd = l.rad * sc; if (hit(B, px, py, pz, rd)) { let q = l.n1++ * 8; D.copyWithin(o, q, q + 8); o = q; if (hit(A, px, py, pz, rd)) { q = l.n0++ * 8; D.copyWithin(o, q, q + 8); o = q; } } D[o] = px; D[o + 1] = py; D[o + 2] = pz; D[o + 3] = sc; D[o + 4] = a[i + 4]; D[o + 5] = a[i + 5]; l.cnt++; }
      }
    }
    for (const s of M) for (const l of s || []) if (l.cnt) this.g.upload(l);
  }
  drawGrass(b, list, pc, planes, S) {
    const { g, surf, q } = this, gl = g.gl, P = this.P.grass, far = q.grassFar, U = { ...this.palette(b), uPos: surf.pos, uNrm: surf.nrm, uMsk: surf.msk, uPC: pc, uFar: far, uWindS: b.wind, uTall: (b.kind === 'lumen' ? 0.85 : 0.72) * (0.6 + 0.4 * b.grass), uPush: S.push || [0, 0, 0, 0.01], uPatch: S.patch || [0, 0, 0, 0.001], uId: (100 + b.id) / 255, uGlowG: b.glow ? 0.9 * S.night : 0, uGlowC: b.glow || [0, 0, 0], uCount: q.grass, uSizeM: b.arcMin, uOrg: [0, 0, 0], uTile: [0, 0, 0, 0], uLay: [0, 0], uUVo: [0, 0] };
    g.use(P, U); const L = n => P.u.find(e => e.nm === n).loc, lo = P.loc || (P.loc = { o: L('uOrg'), t: L('uTile'), l: L('uLay'), v: L('uUVo') }); gl.bindVertexArray(this.gVao); this.grassTiles = 0;
    for (const t of list) { const n = t.n; if (n.l !== b.maxL || t.d - n.r > far || n.hi < 0.3) continue; const B = cross(norm(n.c), n.T), q4 = n.arc / 4; gl.uniform3f(lo.o, t.x, t.y, t.z); gl.uniform2i(lo.l, n.layer, 0); gl.uniform2f(lo.v, (n.x * n.arc) % 8192, (n.y * n.arc) % 8192);
      for (let k = 0; k < 16; k++) { const i = k & 3, j = k >> 2, u = (i - 1.5) * q4, v = (j - 1.5) * q4, x = t.x + n.T[0] * u + B[0] * v, y = t.y + n.T[1] * u + B[1] * v, z = t.z + n.T[2] * u + B[2] * v, d = Math.hypot(x, y, z), hr = q4 * 0.75 + (n.hi - n.lo) * 0.5 + 1; if (d - hr > far) continue; if (d > 16) { let vis = true; for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z < -hr) { vis = false; break; } if (!vis) continue; }
        const dn = Math.max(0, d - hr), f = clamp((dn / far - 0.12) / 0.68, 0, 1), ct = Math.ceil(q.grass * (1 - 0.8 * f * f * (3 - 2 * f))); const ps = q.grass > 3000 && d - hr < 9 ? 3 : q.grass > 2000 && d - hr < 20 ? 2 : 1; for (let e = 0; e < ps; e++) { gl.uniform4f(lo.t, i, j, n.x % 64 + e * 64, n.y % 64 + e * 19); gl.drawElementsInstanced(gl.TRIANGLES, this.gN, gl.UNSIGNED_BYTE, 0, ct); } this.grassTiles++; } }
  }
}
