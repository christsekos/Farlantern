// Streams planet surfaces: a quadtree of 65x65 patches per cube face, built in workers, plus scattered objects.
import { GRID, faceDir, dirFace, makeTerrain } from './terrain.js';
import { scatterRules } from './universe.js';
import { dot, sub, len, norm, flat, cross, anyPerp, mul } from './math.js';

const S = GRID + 1;
export class Surface {
  constructor(g, o) {
    this.g = g; const gl = g.gl; this.max = Math.min(gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), o.layers);
    this.pos = g.tex('arr', 'rgba32f', S, S, { d: this.max, near: 1 }); this.nrm = g.tex('arr', 'rgb10', S, S, { d: this.max }); this.msk = g.tex('arr', 'rgba8', S, S, { d: this.max });
    this.free = Array.from({ length: this.max }, (_, i) => this.max - 1 - i); this.nodes = new Set(); this.gen = 0; this.frame = 0; this.pending = new Map(); this.want = []; this.wantS = []; this.inbox = []; this.tiles = new Map(); this.K = 3; this.stats = { patches: 0, queue: 0, tris: 0 }; this.full = 0; this.ease = 1;
    const n = Math.max(2, Math.min(7, (navigator.hardwareConcurrency || 4) - 2)); this.workers = [];
    for (let i = 0; i < n; i++) this.spawn(i);
    this.mesh(); this.instB = gl.createBuffer(); for (const v of [this.vao, this.half]) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); for (let l = 2; l < 5; l++) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, (l - 2) * 16); gl.vertexAttribDivisor(l, 1); } } gl.bindVertexArray(null);
  }
  spawn(i) {
    const w = { busy: 0, ok: false, q: [] }; this.workers[i] = w;
    const hook = k => { w.k = k; k.onmessage = e => this.recv(w, e.data); for (const m of w.q) k.postMessage(m); w.q = []; };
    const viaBlob = async () => { // some hosts refuse worker files: rebuild the worker from text
      const [a, b] = await Promise.all(['terrain.js', 'worker.js'].map(f => fetch(new URL(f, import.meta.url)).then(r => r.text())));
      hook(new Worker(URL.createObjectURL(new Blob([a.replace(/^export /gm, '') + '\n' + b.replace(/^import .*$/m, '')], { type: 'text/javascript' })), { type: 'module' }));
    };
    try { const k = new Worker(new URL('worker.js', import.meta.url), { type: 'module' }); let alive = false; k.addEventListener('message', () => (alive = true), { once: true }); k.onerror = () => { if (!alive) { alive = true; viaBlob(); } }; const h = e => { k.removeEventListener('message', h); hook(k); w.ok = true; }; k.addEventListener('message', h); w.wait = true; } catch { viaBlob(); }
  }
  post(w, m) { w.k ? w.k.postMessage(m) : w.q.push(m); }
  mesh() {
    const gl = this.g.gl, v = [], ix = [], id = (i, j) => j * S + i; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) v.push(i, j, 0);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) ix.push(id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1));
    const edge = [[t => [t, 0]], [t => [GRID, t]], [t => [GRID - t, GRID]], [t => [0, GRID - t]]];
    for (const [f] of edge) for (let t = 0; t < GRID; t++) { const a = f(t), b = f(t + 1), n = v.length / 3; v.push(a[0], a[1], 1, b[0], b[1], 1); ix.push(id(...a), n, n + 1, id(...a), n + 1, id(...b)); }
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); const vb = this.g.buf(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.g.buf(new Uint16Array(ix), true); this.idx = ix.length;
    const hx = []; for (let j = 0; j < GRID; j += 2) for (let i = 0; i < GRID; i += 2) hx.push(id(i, j), id(i + 2, j), id(i + 2, j + 2), id(i, j), id(i + 2, j + 2), id(i, j + 2));
    let n = S * S; for (const [f] of edge) for (let t = 0; t < GRID; t += 2) { const a = f(t), b = f(t + 2), p = n + t * 2, q = n + (t + 1) * 2 + 1; hx.push(id(...a), p, q, id(...a), q, id(...b)); if (t === GRID - 2) n += GRID * 2; }
    this.half = gl.createVertexArray(); gl.bindVertexArray(this.half); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.g.buf(new Uint16Array(hx), true); this.hdx = hx.length; gl.bindVertexArray(null);
  }
  setSystem(sys) {
    this.gen++; for (const n of this.nodes) if (n.layer >= 0) this.free.push(n.layer); this.nodes.clear(); this.pending.clear(); this.tiles.clear(); this.inbox = []; this.sys = sys;
    for (const w of this.workers) { w.busy = 0; this.post(w, { t: 'clear' }); }
    for (const b of sys.bodies) {
      b.terrain = makeTerrain(b.T); for (const w of this.workers) this.post(w, { t: 'planet', id: b.id, T: b.T }); b.maxL = b.gas ? 2 : Math.round(Math.log2(b.F / 64)); b.arcMin = b.F / (1 << b.maxL);
      b.roots = [0, 1, 2, 3, 4, 5].map(f => this.node(b, f, 0, 0, 0)); if (!b.gas) { b.rules = scatterRules(b); }
    }
  }
  node(b, f, l, x, y) {
    const n = 2 / (1 << l), d = faceDir(f, -1 + n * (x + 0.5), -1 + n * (y + 0.5), [0, 0, 0]), e = faceDir(f, -1 + n * (x + 0.501), -1 + n * (y + 0.5), [0, 0, 0]), arc = b.F * n / 2;
    const h = l > 3 ? b.terrain.sample(d[0], d[1], d[2], arc * 0.1, false) : 0, r = b.R + h;
    return { b, f, l, x, y, arc, c: [d[0] * r, d[1] * r, d[2] * r], r: arc * 0.75 + (l < 7 ? 1500 : 0), T: norm(sub(e, d)), layer: -1, ready: false, kids: null, used: 0, key: `${b.id}/${f}/${l}/${x}/${y}` };
  }
  recv(w, m) { if (m.t === 'ready') return; w.busy = Math.max(0, w.busy - 1); if (m.gen === this.gen) this.inbox.push(m); }
  drain(budget) {
    const gl = this.g.gl, t0 = performance.now(); let n = 0, i = 0;
    for (; i < this.inbox.length && (n < 4 || performance.now() - t0 < budget); i++) {
      const m = this.inbox[i], q = this.pending.get(m.key); this.pending.delete(m.key); if (!q) continue;
      if (m.t === 'scatter') { q.c = m.c; q.lists = m.lists; q.ready = true; continue; }
      const L = this.alloc(); if (L < 0) { this.full = this.frame + 20; this.ease = Math.max(0.55, this.ease * 0.94); continue; } n++;
      for (const [t, d] of [[this.pos, m.pos], [this.nrm, m.nrm], [this.msk, m.msk]]) { gl.bindTexture(t.tg, t.t); gl.texSubImage3D(t.tg, 0, 0, 0, L, S, S, 1, t.f, t.ty, d); }
      q.layer = L; q.c = m.c; q.r = m.r; q.lo = m.lo; q.hi = m.hi; q.ready = true; q.used = this.frame; this.nodes.add(q);
    }
    this.inbox.splice(0, i);
  }
  alloc() {
    if (this.free.length) return this.free.pop();
    const old = [...this.nodes].filter(n => n.l > 0 && this.frame - n.used > 30).sort((a, b) => a.used - b.used).slice(0, 48);
    for (const n of old) { this.nodes.delete(n); this.free.push(n.layer); n.layer = -1; n.ready = false; }
    return this.free.length ? this.free.pop() : -1;
  }
  split(n) { if (!n.kids) { n.kids = []; for (let q = 0; q < 4; q++) n.kids.push(this.node(n.b, n.f, n.l + 1, n.x * 2 + (q & 1), n.y * 2 + (q >> 1))); } }
  // Pick patches for one body. eye: camera relative to the body's centre.
  select(b, eye, planes, out) {
    const K = this.K * this.ease, D = len(eye), Ro = b.R * (b.gas ? 0.999 : 1) - (b.gas ? 0 : 900), dh = D > Ro ? Math.sqrt(D * D - Ro * Ro) : 0, fr = this.frame;
    const seen = (x, y, z, r) => { for (const p of planes) if (p[0] * x + p[1] * y + p[2] * z < -r) return false; return true; };
    // Walk down through patches that are still missing, so all levels load side by side instead of one by one.
    const ask = n => {
      n.used = fr; const x = n.c[0] - eye[0], y = n.c[1] - eye[1], z = n.c[2] - eye[2], d = Math.sqrt(x * x + y * y + z * z); if (!n.ready && !this.pending.has(n.key)) this.want.push([n, (d - n.r) / n.arc * 0.5 + n.l * 0.5 + (seen(x, y, z, n.r * 1.1) ? 0 : 5)]);
      if (n.l < b.maxL && d - n.r < K * n.arc && (n.l > 6 || D < Ro || d - n.r < dh * 1.4)) { this.split(n); for (const k of n.kids) ask(k); }
    };
    const visit = n => {
      n.used = fr; const x = n.c[0] - eye[0], y = n.c[1] - eye[1], z = n.c[2] - eye[2], d = Math.sqrt(x * x + y * y + z * z);
      const top = len(n.c) + n.r * (n.l > 5 ? 0.3 : 1) + 1200; if (n.l > 0 && D > Ro && d - n.r > dh + Math.sqrt(Math.max(0, top * top - Ro * Ro))) return;
      if (n.l < b.maxL && d - n.r < K * n.arc) {
        this.split(n);
        let all = true; for (const k of n.kids) if (!k.ready) all = false;
        if (all) { for (const k of n.kids) visit(k); return; }
        for (const k of n.kids) ask(k);
      } else if (n.kids && fr - (n.kidUse || 0) > 900) { if (n.kids.every(k => !k.ready && !k.kids)) n.kids = null; n.kidUse = fr; }
      out.push({ n, x, y, z, d, vis: seen(x, y, z, n.r * 1.05 + n.arc * 0.03) });
    };
    for (const r of b.roots) { if (r.ready) visit(r); else { r.used = fr; if (!this.pending.has(r.key)) this.want.push([r, -10]); } }
  }
  // When the pool cannot hold what the view asks for, everything a little further away gets coarser, so the ground underfoot always loads.
  begin() { this.frame++; if (this.ease < 1 && this.frame % 60 === 0) { let live = 0; for (const n of this.nodes) if (this.frame - n.used < 4) live++; if (live < this.max * 0.78) this.ease = Math.min(1, this.ease * 1.02); } this.want.length = 0; this.wantS.length = 0; }
  dispatch() {
    const w = this.frame < this.full ? [] : this.want, s = this.wantS; w.sort((a, b) => a[1] - b[1]); s.sort((a, b) => a[1] - b[1]); let i = 0, j = 0, turn = 0;
    for (;;) {
      let best = null; for (const k of this.workers) if (k.busy < (this.deep ? 20 : 4) && (!best || k.busy < best.busy)) best = k; if (!best) break;
      const scat = j < s.length && (i >= w.length || (turn++ % 3 === 2)); if (!scat && i >= w.length) break;
      if (scat) { const t = s[j++][0]; this.pending.set(t.key, t); best.busy++; this.post(best, { t: 'scatter', gen: this.gen, key: t.key, id: t.b.id, f: t.f, l: t.l, x: t.x, y: t.y, rules: t.rules, count: t.count }); }
      else { const n = w[i++][0]; if (this.pending.has(n.key)) continue; this.pending.set(n.key, n); best.busy++; this.post(best, { t: 'patch', gen: this.gen, key: n.key, id: n.b.id, f: n.f, l: n.l, x: n.x, y: n.y }); }
    }
    this.stats.queue = w.length - i + this.pending.size;
  }
  // Keep the object tiles around the camera alive; returns the ready ones.
  scatter(b, eye, alt) {
    const out = []; if (b.gas || alt > 3500) return out; const up = norm(eye), e1 = anyPerp(up), e2 = cross(up, e1), base = mul(up, b.R), fr = this.frame;
    for (const [lv, rad, rules, count] of [[b.maxL - 2, this.treeR, b.rules.big, 30], [b.maxL, 190, b.rules.small, 26]]) {
      if (lv === b.maxL && alt > 260) continue; const arc = b.F / (1 << lv), st = arc * 0.72, n = Math.ceil(rad / st), seen = new Set();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const dd = Math.hypot(i, j) * st; if (dd > rad + arc * 0.5) continue; const p = [base[0] + (e1[0] * i + e2[0] * j) * st, base[1] + (e1[1] * i + e2[1] * j) * st, base[2] + (e1[2] * i + e2[2] * j) * st], q = dirFace(p), N = 1 << lv;
        const x = Math.min(N - 1, Math.floor((q.u + 1) / 2 * N)), y = Math.min(N - 1, Math.floor((q.v + 1) / 2 * N)), key = `s${b.id}/${q.f}/${lv}/${x}/${y}`; if (seen.has(key)) continue; seen.add(key);
        let t = this.tiles.get(key); if (!t) { t = { key, b, f: q.f, l: lv, x, y, rules, count, arc, ready: false, used: 0 }; this.tiles.set(key, t); }
        t.used = fr; if (t.ready) out.push(t); else if (!this.pending.has(key)) this.wantS.push([t, dd / arc]);
      }
    }
    if (fr % 120 === 0) for (const [k, t] of this.tiles) if (fr - t.used > 400) this.tiles.delete(k);
    return out;
  }
  // Fill the instance stream for a list of patches. Returns the count.
  fill(list, morphK) {
    const gl = this.g.gl, need = list.length * 12; if (!this.arr || this.arr.length < need) this.arr = new Float32Array(Math.max(need, 4096)); const a = this.arr; let o = 0;
    for (const { n, x, y, z } of list) { const ox = (n.x * n.arc) % 8192, oy = (n.y * n.arc) % 8192; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = n.layer; a[o + 4] = ox; a[o + 5] = oy; a[o + 6] = n.arc; a[o + 7] = n.l ? morphK * n.arc * 2 : 1e14; a[o + 8] = n.T[0]; a[o + 9] = n.T[1]; a[o + 10] = n.T[2]; a[o + 11] = n.x * n.arc; o += 12; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); gl.bufferData(gl.ARRAY_BUFFER, a.subarray(0, Math.max(need, 12)), gl.DYNAMIC_DRAW); return list.length;
  }
  draw(n, half) { const gl = this.g.gl; if (!n) return; gl.bindVertexArray(half ? this.half : this.vao); gl.drawElementsInstanced(gl.TRIANGLES, half ? this.hdx : this.idx, gl.UNSIGNED_SHORT, 0, n); this.stats.patches += n; this.stats.tris += n * (half ? this.hdx : this.idx) / 3; }
}
