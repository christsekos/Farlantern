// Keeps species on the GPU and draws every visible animal in a few instanced calls.
import { buildSpecies } from './kit.js';
import { creatureVAO, drawCreatures, MAXBONES } from './skin.js';

export class Zoo {
  constructor(g, rows = 192) {
    this.g = g; this.rows = rows; this.tex = g.tex('2d', 'rgba32f', MAXBONES * 3, rows, { near: 1 }); this.data = new Float32Array(MAXBONES * 12 * rows); this.species = new Map(); this.batches = new Map(); this.n = 0; this.worker = null; this.jobs = new Map(); this.job = 0; this.tris = 0;
  }
  // Bones, limbs and skin settings are needed at once; meshes follow from a worker when there is one.
  add(def, seed, pal, key = def.id + ':' + seed) { let s = this.species.get(key); if (s) return s; const kit = buildSpecies(def, seed, pal, 0, true); s = { def, kit, key, seed, pal, reg: kit.uniforms(), lods: [null, null, null, null], asked: [false, false, false, false], used: 0, fur: def.fur || null, height: def.height || 2 }; this.species.set(key, s); return s; }
  useWorker(url) { this.worker = new Worker(url, { type: 'module' }); this.worker.onmessage = e => { const m = e.data, j = this.jobs.get(m.job); this.jobs.delete(m.job); if (m.error) { console.error('creature mesh', m.id, m.error); return; } if (j && this.species.get(j.sp.key) === j.sp) j.sp.lods[j.lod] = { ...creatureVAO(this.g, m.mesh), verts: m.mesh.verts, hi: m.mesh.hi, lo: m.mesh.lo }; }; }
  ask(sp, lod) { if (sp.asked[lod]) return; sp.asked[lod] = true; if (this.worker) { const job = ++this.job; this.jobs.set(job, { sp, lod }); this.worker.postMessage({ job, id: sp.def.id, seed: sp.seed, pal: sp.pal, lod }); } else { const m = buildSpecies(sp.def, sp.seed, sp.pal, lod).mesh(); sp.lods[lod] = { ...creatureVAO(this.g, m), verts: m.verts, bad: m.bad, hi: m.hi, lo: m.lo, tris: m.n / 3 }; } }
  mesh(sp, lod) { this.ask(sp, lod); if (sp.lods[lod]) return lod; for (const k of lod > 1 ? [2, 3, 1, 0] : [1, 2, 0, 3]) if (sp.lods[k]) return k; if (this.worker) this.ask(sp, 2); return -1; }
  ready(sp) { this.ask(sp, 2); this.ask(sp, 1); return !!(sp.lods[1] || sp.lods[2]); }
  drop(keep) { for (const [k, s] of this.species) if (!keep(s)) { for (const l of s.lods) if (l) { this.g.gl.deleteVertexArray(l.v); this.g.gl.deleteBuffer(l.ib); } this.species.delete(k); } }
  begin() { this.n = 0; for (const b of this.batches.values()) b.n = 0; }
  // d: distance from the camera in metres.
  put(a, cam, d) {
    if (this.n >= this.rows) return false; const sp = a.sp, size = sp.height * a.scale, q = this.detail || 1, far = size * (q < 0.35 ? 15 : 22) + 14, want = d < (size * 9 + 6) * q ? 0 : d < (size * 32 + 10) * q ? 1 : d < Math.max(far, (size * 32 + 10) * q * 1.6) ? 2 : 3, l = this.mesh(sp, want); if (l < 0) return false; const row = this.n++; a.write(this.data, row * MAXBONES * 12, cam);
    const k = sp.key + '/' + l; let b = this.batches.get(k); if (!b || b.sp !== sp) this.batches.set(k, b = { sp, l, n: 0, data: new Float32Array(8 * this.rows), near: 1e9 }); if (!b.n) b.near = 1e9; b.near = Math.min(b.near, d); b.data.set([row, a.seed, a.blink, Math.max(a.m.call, a.m.show, a.m.fear), a.hue, a.fade, a.glow, a.fur], b.n++ * 8); return true;
  }
  upload() { if (!this.n) return; const gl = this.g.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXBONES * 3, this.n, gl.RGBA, gl.FLOAT, this.data.subarray(0, this.n * MAXBONES * 12)); }
  // P: main program. Pf: the same program used again for fur shells.
  // light: shadows of a weaker graphics chip use the next simpler mesh, and the nearest shadow map only near animals.
  draw(P, U, shadow, cas = 0, light = false) {
    if (!this.n) return; const g = this.g; for (const b of this.batches.values()) {
      if (!b.n || (light && shadow && (cas === 0 ? b.near > 40 : cas === 2 && b.l < 2 && b.near < 25))) continue; const m = (light && shadow && b.sp.lods[Math.min(3, b.l + 1)]) || b.sp.lods[b.l]; if (!m) continue; const F = b.sp.fur, base = { ...U, uBones: this.tex, uReg: b.sp.reg, uShells: 1, uFurLen: 0, uFurDen: 1, uUpW: [0, 1, 0] }; g.use(P, base); drawCreatures(g, m, b.data, b.n, 1);
      if (F && !shadow && b.l < 2) { const sh = b.l ? 5 : Math.min(F.shells || 14, 20); g.use(P, { ...base, uShells: sh, uFurLen: F.len, uFurDen: F.den || 90 }); drawCreatures(g, m, b.data, b.n, sh); }
    }
  }
}
