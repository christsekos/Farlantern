// Geet: a small, clever prowler that lives in pairs. A wedge of a face that is mostly eyes and ears, a body like a drawn bow with a
// ridge of dark quills down it, and hands made for picking the world apart. Ears, eyes and quills say what it feels. Designed after
// the owner's own concept picture.
import { R, PATTERN, BUMP, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len, hex } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, SP = 100, ARM = 110, LEG = 111, TAIL = 112;
// Rest space is written as (forward, up, right): easier to think in than -z.
const g = (f, y, x = 0) => [x, y, -f];

// ---- small maths
const hs = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z); x -= i; y -= j; z -= l; x *= x * (3 - 2 * x); y *= y * (3 - 2 * y); z *= z * (3 - 2 * z); return mix(mix(mix(hs(i, j, l), hs(i + 1, j, l), x), mix(hs(i, j + 1, l), hs(i + 1, j + 1, l), x), y), mix(mix(hs(i, j, l + 1), hs(i + 1, j, l + 1), x), mix(hs(i, j + 1, l + 1), hs(i + 1, j + 1, l + 1), x), y), z) - 0.5; };
const online = (L, p) => { let bd = 1e18, bt = 0; const n = L.length - 1; for (let i = 0; i < n; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = p[0] - a[0], v = p[1] - a[1], w = p[2] - a[2], t = clamp((u * x + v * y + w * z) / (x * x + y * y + z * z), 0, 1), d = (u - x * t) ** 2 + (v - y * t) ** 2 + (w - z * t) ** 2; if (d < bd) { bd = d; bt = (i + t) / n; } } return [bt, Math.sqrt(bd)]; };
const fade = t => 0.5 - S(Math.asin(clamp(1 - 2 * t, -1, 1)) / 3); // undoes a smooth step
const lerpAt = (L, t) => { const q = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(q)); return typeof L[0] === 'number' ? mix(L[i], L[i + 1], q - i) : mix3(L[i], L[i + 1], q - i); };
// Shares a place on a row of bones: three at a time along a spine, or only near each joint of a limb.
const share = (ids, t, joint = 0) => { const n = ids.length, f = clamp(t, 0, 1) * n; if (joint) { const j = clamp(Math.round(f), 1, n - 1), k = ss(-joint, joint, f - j); return [[ids[j - 1], 1 - k], [ids[j], k]]; } const q = f - 0.5, i = clamp(Math.round(q), 0, n - 1), d = clamp(q - i, -0.5, 0.5), at = j => ids[clamp(j, 0, n - 1)]; return [[at(i), 0.75 - d * d], [at(i + 1), 0.5 * (d + 0.5) ** 2], [at(i - 1), 0.5 * (0.5 - d) ** 2]]; };
const fold = W => { const m = new Map(); for (const [b, v] of W) if (v > 1e-4) m.set(b, (m.get(b) || 0) + v); return [...m]; };

// Removes corners the eye would never miss. Where skin is nearly flat and no marking ends, a corner slides into a neighbour; corners that stay
// never move. v[i]: tone of corner i, tol: how much it may differ, lock[i]: leave it alone. bend: how far normals may differ, far: longest edge allowed.
function thin(P, N, idx, n, v, lock, bend, far, passes, tol = 0.06) {
  const hit = new Int32Array(n), ring = []; let stamp = 0; far *= far;
  for (let q = 0; q < passes; q++) {
    const m = idx.length, st = new Int32Array(n + 1), li = new Int32Array(m), busy = Uint8Array.from(lock); for (let i = 0; i < m; i++) st[idx[i] + 1]++; for (let i = 0; i < n; i++) st[i + 1] += st[i]; const fill = st.slice(0, n); for (let i = 0; i < m; i++) li[fill[idx[i]]++] = (i / 3) | 0; let gone = 0;
    for (let c = 0; c < n; c++) {
      const a = st[c], b = st[c + 1]; if (a === b || busy[c]) continue; ring.length = 0; stamp++; let ok = true; const nx = N[c * 3], ny = N[c * 3 + 1], nz = N[c * 3 + 2];
      for (let i = a; i < b && ok; i++) for (let e = 0, t = li[i] * 3; e < 3; e++) { const w = idx[t + e]; if (w === c || hit[w] === stamp) continue; hit[w] = stamp; ring.push(w); if (busy[w] === 2 || Math.abs(v[w] - v[c]) > tol || N[w * 3] * nx + N[w * 3 + 1] * ny + N[w * 3 + 2] * nz < bend) { ok = false; break; } }
      if (!ok || ring.length !== b - a) continue; let best = -1, bq = 0.14;
      for (const u of ring) {
        let s = 1; for (const w of ring) if ((P[w * 3] - P[u * 3]) ** 2 + (P[w * 3 + 1] - P[u * 3 + 1]) ** 2 + (P[w * 3 + 2] - P[u * 3 + 2]) ** 2 > far) { s = -1; break; } if (s < 0) continue;
        for (let i = a; i < b; i++) { const t = li[i] * 3; let A = idx[t], B = idx[t + 1], G = idx[t + 2]; if (A === u || B === u || G === u) continue; if (A === c) A = u; else if (B === c) B = u; else G = u; const x1 = P[B * 3] - P[A * 3], y1 = P[B * 3 + 1] - P[A * 3 + 1], z1 = P[B * 3 + 2] - P[A * 3 + 2], x2 = P[G * 3] - P[A * 3], y2 = P[G * 3 + 1] - P[A * 3 + 1], z2 = P[G * 3 + 2] - P[A * 3 + 2], cx = y1 * z2 - z1 * y2, cy = z1 * x2 - x1 * z2, cz = x1 * y2 - y1 * x2, f = cx * nx + cy * ny + cz * nz; if (f < 0.88 * Math.sqrt(cx * cx + cy * cy + cz * cz)) { s = -1; break; } s = Math.min(s, f / Math.max(x1 * x1 + y1 * y1 + z1 * z1, x2 * x2 + y2 * y2 + z2 * z2, (x1 - x2) ** 2 + (y1 - y2) ** 2 + (z1 - z2) ** 2)); }
        if (s > bq) { bq = s; best = u; }
      }
      if (best < 0) continue; let both = 0; stamp++; for (const w of ring) hit[w] = stamp; for (let i = st[best]; i < st[best + 1]; i++) for (let e = 0, t = li[i] * 3; e < 3; e++) { const w = idx[t + e]; if (w !== best && hit[w] === stamp) { hit[w] = 0; both++; } } if (both !== 2) continue;
      for (let i = a; i < b; i++) { const t = li[i] * 3; if (idx[t] === best || idx[t + 1] === best || idx[t + 2] === best) { idx[t] = idx[t + 1] = idx[t + 2] = 0; gone++; } else for (let e = 0; e < 3; e++) if (idx[t + e] === c) idx[t + e] = best; } for (const w of ring) busy[w] = 2; busy[c] = 2;
    }
    if (!gone) break; let o = 0; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1]) { idx[o++] = idx[i]; idx[o++] = idx[i + 1]; idx[o++] = idx[i + 2]; } idx = idx.slice(0, o);
  }
  return idx;
}

// ---- From sculpture to skin. Only the right half is kept; the left is its mirror image, so the two share one clean seam.
// runs: a made-up bone number that stands for a row of real ones. twin: right bone -> left bone. paint(p, n, region) gives the skin of
// a corner; where two sorts of skin meet, each triangle asks for its own sort, so colours never bleed through the ones between.
function hide(k, F, h, o) {
  if (k.dry) return; h *= (o.steps || [1, 2, 3.9])[k.lod]; const m = polygonize(F, h, k.lod < 2 ? o.relief : null), P = m.pos, N = m.nor, n = m.n, half = !o.apart, at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], ok = new Uint8Array(n), reg = new Uint8Array(n), tone = new Float32Array(n), lock = new Uint8Array(n), first = []; let use = [];
  for (let i = 0; i < n; i++) { const p = at3(P, i); ok[i] = (!half || p[0] > 0.0004 ? 1 : 0) | (!o.keep || o.keep(p) ? 2 : 0); }
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t], b = m.idx[t + 1], c = m.idx[t + 2]; if (((ok[a] | ok[b] | ok[c]) & 1) && ((ok[a] | ok[b] | ok[c]) & 2)) use.push(a, b, c); }
  const seen = new Uint8Array(n), other = []; for (const i of use) if (!seen[i]) { seen[i] = 1; if (half && P[i * 3] < h * 0.32) { P[i * 3] = 0; const l = Math.hypot(N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] = 0; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } const p = at3(P, i), q = at3(N, i), a = first[i] = o.paint(p, q, -1, 1), b = other[i] = o.sides && P[i * 3] > 0 ? o.paint(p, q, -1, -1) : a; reg[i] = a.region; tone[i] = a.region * 9 + (a.key ?? clamp(a.s, 0.38, 0.62)) + 1.6 * (b.key ?? 0); }
  for (let t = 0; t < use.length; t += 3) for (let e = 0; e < 3; e++) { const i = use[t + e]; if (half && P[i * 3] === 0 || (ok[use[t]] & ok[use[t + 1]] & ok[use[t + 2]]) !== 3) lock[i] = 1; } if (o.thin?.[k.lod]) use = thin(P, N, Int32Array.from(use), n, tone, lock, o.bend?.[k.lod] || 0.95, h * 4.2, o.thin[k.lod], o.tol);
  for (const side of [1, -1]) {
    const at = new Map(), put = (i, z) => {
      const key = i * 8 + z; let v = at.get(key); if (v !== undefined) return v; const p = at3(P, i), nn = at3(N, i), W = [];
      for (let q = 0; q < 4; q++) { const w = m.bw[i * 4 + q], b = m.bi[i * 4 + q]; if (w <= 0) continue; const G = o.runs?.[b], L = G ? share(G.ids, online(G.line, p)[0], G.joint) : [[b, 1]]; for (const [c, u] of L) { const tw = o.twin?.get(c); W.push([side < 0 ? tw ?? c : c, u * w * (tw === undefined || !half ? 1 : ss(0, 0.03, p[0]) + 0.0001)]); } }
      const a = z === reg[i] ? (side < 0 ? other : first)[i] : o.paint(p, nn, z, side); v = k.vtx([p[0] * side, p[1], p[2]], [nn[0] * side, nn[1], nn[2]], fold(W), { thin: 0, glow: 0, ...a, region: z, ao: m.ao[i] * (a.ao ?? 1) }); at.set(key, v); return v;
    };
    for (let t = 0; t < use.length; t += 3) { const [a, b, c] = [use[t], use[t + 1], use[t + 2]], z = Math.min(reg[a], reg[b], reg[c]), A = put(a, z), B = put(b, z), D = put(c, z); side > 0 ? k.x.i.push(A, B, D) : k.x.i.push(A, D, B); }
  }
}
// A patch of skin over a grid of points. at(u, v) gives {p, w, ...}; the normals point away from `from`.
function patch(k, nu, nv, at, o = {}) {
  if (k.dry) return; const st = k.x.p.length / 3, G = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(at(i / nu, j / nv));
  const q = (i, j) => G[clamp(i, 0, nu) * (nv + 1) + clamp(j, 0, nv)].p; let flip = 0;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const e = G[i * (nv + 1) + j], N = cross(sub(q(i + 1, j), q(i - 1, j)), sub(q(i, j + 1), q(i, j - 1))); let nn = len(N) < 1e-12 ? e.out || [0, 1, 0] : norm(N); if (e.out && dot(nn, e.out) < 0) { nn = mul(nn, -1); flip++; } k.vtx(e.p, e.n ? norm(add(mul(nn, 1), mul(e.n, 1))) : nn, e.w, { region: R.BODY, thin: 0, ...o, ...e, u: i / nu, v: j / nv }); }
  const rev = flip > (nu + 1) * (nv + 1) / 2; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = st + i * (nv + 1) + j, b = a + nv + 1; rev ? k.x.i.push(a, b + 1, b, a, a + 1, b + 1) : k.x.i.push(a, b, b + 1, a, b + 1, a + 1); }
}
// An eyeball. The shader draws the pupil out to 0.34 of the picture and the iris to 0.74, so the picture is stretched to suit: an upright pupil in
// a wide iris that lies darker under the upper lid.
function eyeball(k, c, r, fwd, bone) {
  if (k.dry) return; const f = norm(fwd), up = norm(mad([0, 1, 0], f, -f[1])), rt = cross(f, up), a = k.seg(30), rows = [[0, 0, 0], [0, 0.5, 0.17], [0, 1, 0.34], [0.12, 1, 0.38], [0.45, 1, 0.53], [0.75, 1, 0.65], [1, 1, 0.74], [1.12, 1, 0.84], [1.4, 1, 0.95], [2.4, 1, 0.98]].filter((_, i) => k.lod < 2 || i % 2 === 0 || i === 9), b = rows.length - 1, st = k.x.p.length / 3;
  for (const [o, i, d] of rows) for (let j = 0; j <= a; j++) { const ph = j / a * 2 * PI, x = C(ph), y = S(ph), tp = 1 / Math.hypot(x / 0.2, y / 0.31), th = o ? tp + (0.9 - tp) * o : tp * i, n = add(add(mul(rt, S(th) * x), mul(up, S(th) * y)), mul(f, C(th))), e = d + 0.16 * Math.max(0, y) * (o > 0 && o < 1 ? S(PI * o) : 0); k.vtx(mad(c, n, r * (1 + 0.03 * ss(0.8, 0.3, th))), n, bone, { region: R.EYE, u: 0.5 + 0.5 * e * x, v: 0.5 + 0.5 * e * y, s: 0.5, glow: 0 }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// A round tube. at(u): {p, r, w}; paint(p, d, u).
function hose(k, U, G, at, paint) {
  if (k.dry) return; const st = k.x.p.length / 3; let ref = [1, 0, 0.01];
  for (let i = 0; i <= U; i++) { const u = i / U, q = at(u), T = norm(sub(at(Math.min(1, u + 0.01)).p, at(Math.max(0, u - 0.01)).p)); ref = norm(mad(ref, T, -dot(ref, T))); const B = cross(T, ref); for (let j = 0; j <= G; j++) { const a = j / G * 2 * PI, d = add(mul(ref, C(a)), mul(B, S(a))); k.vtx(mad(q.p, d, q.r), norm(mad(d, T, q.cap || 0)), fold(q.w), paint(q.p, d, u)); } }
  for (let i = 0; i < U; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}
// A quill or a lock of hair: a slim blade with a raised midrib. dir: where it points, up: its outer face, bend: how far the tip curls up.
function blade(k, n, p, dir, up, L, W, o) {
  if (k.dry) return; const d = norm(dir), s = norm(cross(d, up)), U = cross(s, d), st = k.x.p.length / 3, m = o.flat ? 1 : 2;
  for (let i = 0; i <= n; i++) { const t = i / n, w = W * Math.pow(S(PI * Math.min(0.995, 0.16 + 0.84 * Math.pow(t, o.shape || 0.75))), 0.9), c = mad(mad(mad(p, d, L * t), U, (o.bend || 0) * L * t * t), s, (o.side || 0) * L * t * t); for (let j = 0; j <= m; j++) { const x = m === 1 ? j * 2 - 1 : j - 1, q = mad(mad(c, s, x * w), U, x === 0 && m > 1 ? w * (o.rib ?? 0.55) : 0); k.vtx(q, norm(add(U, mul(s, x * 0.7))), o.w(t), { thin: 0.05, ao: mix(0.5, 1, ss(0, 0.45, t)), u: t, v: x * 0.5 + 0.5, ...o.skin(t, x) }); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = st + i * (m + 1) + j; k.x.i.push(a, a + m + 2, a + m + 1, a, a + 1, a + m + 2); }
}

// ---- the coat. Short flat hairs, one triangle each, are laid over the finished hide along the lie of the fur, so markings break up the way
// they do on a real animal and the light runs along the hair. thick(p, n): how closely they stand. hair(p, n, w, q) gives {d, L, W, up, skin}:
// where it points, how long and wide it is, how far the tip stands off; w: share of limb in the bones here, q(i): numbers from 0 to 1.
function thatch(k, i0, i1, count, seed, limbs, thick, hair) {
  if (k.dry) return; const { p: P, n: N, i: I, bi, bw } = k.x, sum = new Float64Array((i1 - i0) / 3 + 1), at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
  for (let t = i0, o = 0; t < i1; t += 3, o++) { const a = at(P, I[t]), b = at(P, I[t + 1]), c = at(P, I[t + 2]), m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; sum[o + 1] = sum[o] + len(cross(sub(b, a), sub(c, a))) * thick(m, at(N, I[t])); }
  const all = sum[sum.length - 1]; let o = 0;
  for (let j = 0; j < count; j++) {
    const q = i => hs(j, i, seed), want = (j + q(0)) / count * all; while (sum[o + 1] < want) o++; const t = i0 + o * 3, v = [I[t], I[t + 1], I[t + 2]], r = Math.sqrt(q(1)), B = [1 - r, r * (1 - q(2)), r * q(2)], A = v.map(i => at(P, i)), M = v.map(i => at(N, i));
    const p = [0, 1, 2].map(e => A[0][e] * B[0] + A[1][e] * B[1] + A[2][e] * B[2]), n = norm([0, 1, 2].map(e => M[0][e] * B[0] + M[1][e] * B[1] + M[2][e] * B[2])), W = []; let limb = 0; for (let c = 0; c < 3; c++) for (let e = v[c] * 4; e < v[c] * 4 + 4; e++) { const x = bw[e] * B[c]; if (x < 0.004) continue; const f = W.find(z => z[0] === bi[e]); f ? (f[1] += x) : W.push([bi[e], x]); if (limbs.has(bi[e])) limb += x; }
    const h = hair(p, n, limb, q); if (!h) continue; const d = norm(h.free ? h.d : mad(h.d, n, -dot(h.d, n))), s = h.free ? norm(cross(n, add(d, [0, 0.01, 0]))) : cross(n, d);
    // how the hide curves away along the hair, so that the tip follows it
    const e1 = sub(A[1], A[0]), e2 = sub(A[2], A[0]), a11 = dot(e1, e1), a12 = dot(e1, e2), a22 = dot(e2, e2), det = a11 * a22 - a12 * a12, y1 = dot(d, e1), y2 = dot(d, e2), x1 = det > 1e-14 ? (y1 * a22 - y2 * a12) / det : 0, x2 = det > 1e-14 ? (y2 * a11 - y1 * a12) / det : 0, bow = h.free ? 0 : clamp(dot(sub(M[1], M[0]), d) * x1 + dot(sub(M[2], M[0]), d) * x2, -12, 22);
    const root = mad(p, n, -0.0008), tip = mad(mad(p, d, h.L), n, h.up - bow * h.L * h.L * 0.5), nt = norm(add(mad(n, d, bow * h.L), mul(s, (q(3) - 0.5) * 1.2)));
    const a = k.vtx(mad(root, s, h.W), norm(mad(n, s, 0.3)), W, { thin: 0, fur: 0, ao: 0.62, ...h.skin }), b = k.vtx(mad(root, s, -h.W), norm(mad(n, s, -0.3)), W, { thin: 0, fur: 0, ao: 0.62, ...h.skin }), c = k.vtx(tip, nt, W, { thin: 0, fur: 0, ao: 1, ...h.skin }); I.push(a, c, b);
  }
}

// Drops a point on to the hide against `out`, among the first n corners of the mesh.
function decal(k, n, p, out) {
  const { p: P, n: N, i: I, bi, bw } = k.x, at = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], o = mad(p, out, 0.08); let hit = null, best = 0.16;
  for (let t = 0; t < n; t += 3) { const a = at(P, I[t]), e1 = sub(at(P, I[t + 1]), a), e2 = sub(at(P, I[t + 2]), a), h = cross(out, e2), d = -dot(e1, h); if (Math.abs(d) < 1e-12) continue; const s = sub(o, a), u = -dot(s, h) / d, q = cross(s, e1), v = -dot(out, q) / d, l = dot(e2, q) / d; if (u < 0 || v < 0 || u + v > 1 || l < 0 || l > best) continue; best = l; hit = [t, 1 - u - v, u, v]; }
  if (!hit) return null; const [t, ...B] = hit, nn = [0, 0, 0], W = []; for (let c = 0; c < 3; c++) { const i = I[t + c]; for (let e = 0; e < 3; e++) nn[e] += N[i * 3 + e] * B[c]; for (let e = i * 4; e < i * 4 + 4; e++) if (bw[e] * B[c] > 1e-3) W.push([bi[e], bw[e] * B[c]]); }
  const m = norm(nn); return { p: mad(mad(o, out, -best), m, 0.0035), n: m, w: fold(W).sort((a, b) => b[1] - a[1]).slice(0, 4) };
}

// ---- the skeleton, right side, at rest
const FORE = [g(0.262, 0.605, 0.082), g(0.115, 0.375, 0.112), g(0.225, 0.098, 0.1), g(0.297, 0.042, 0.103)], HIND = [g(-0.325, 0.665, 0.07), g(-0.165, 0.425, 0.118), g(-0.475, 0.285, 0.104), g(-0.415, 0.034, 0.11)];
const BACK = [g(-0.44, 0.7), g(-0.32, 0.7), g(-0.15, 0.715), g(0, 0.715), g(0.17, 0.7), g(0.305, 0.715), g(0.375, 0.775), g(0.42, 0.83), g(0.452, 0.872)], HC = g(0.525, 0.888);
const TP = [[-0.44, 0.705], [-0.56, 0.665], [-0.69, 0.605], [-0.83, 0.54], [-0.97, 0.488], [-1.11, 0.458], [-1.25, 0.463], [-1.38, 0.512], [-1.48, 0.6], [-1.53, 0.71]];
const hd = (x, y, f) => [HC[0] + x, HC[1] + y, HC[2] - f]; // a place on the head: right, up, forward of its middle
// The right eye: middle, size, where it looks, and the line from its inner to its outer corner, about which the upper lid turns.
const EYE = hd(0.0395, 0.0025, 0.0465), ER = 0.0345, EF = norm([0.42, 0.05, -0.9]), RT = norm(cross(EF, [0, 1, 0])), UP = cross(RT, EF), SLANT = 0.27, EX = add(mul(RT, C(SLANT)), mul(UP, S(SLANT))), EY = add(mul(UP, C(SLANT)), mul(RT, -S(SLANT)));
const OUT = 0.022; // how much wider than drawn here the hands stand
// Fingers: [angle outwards, length, where the root lies across the palm, how far ahead]. The last is the thumb.
const FING = [[-0.22, 0.148, -0.034, 0], [-0.03, 0.168, -0.012, 0.009], [0.17, 0.16, 0.0115, 0.005], [0.44, 0.13, 0.034, -0.01], [-0.95, 0.098, -0.033, -0.042]], TOES = [[-0.26, 0.092, -0.026], [-0.05, 0.108, -0.009], [0.14, 0.104, 0.009], [0.38, 0.086, 0.026]];

export default {
  id: 'geet', name: 'Geet', kind: 'walker', height: 1.1, headSize: 0.26, head: 'head', size: [0.92, 1.08], young: 0.55, herd: [2, 2], walk: 0.95, run: 8.6, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'dune'], lookLimit: [1.25, 0.6], curious: 0.95, shy: 0.4, hunter: false, companion: true,
  gait: { stride: 0.9, duty: 0.64, lift: 0.07, runDuty: 0.18, runSpeed: 4, bounce: 0 },
  build(k, r, P) {
    const own = { ear: r.range(0.92, 1.1), tail: r.range(0.94, 1.07), bush: r.range(0.9, 1.14), quill: r.range(0.84, 1.18), chest: r.range(0.94, 1.07), rings: r.int(7, 9), warm: r(), dark: r(), blot: r.range(0.85, 1.18), slant: r.range(-0.5, 0.1) }, rr = Array.from({ length: 240 }, () => r()), lod = k.lod;

    // ---- colour: pale sand and brown, leaning only a little towards the world
    const sand = mul(mix3(mix3(hex('#cbb497'), hex('#c0b09a'), own.warm), P.sand, 0.12), 0.52), brown = mul(mix3(mix3(hex('#6a5443'), hex('#59493d'), own.dark), P.soil, 0.08), 0.48), dark = mix3(hex('#352a24'), P.rock[0], 0.06), pink = hex('#7a4a45'), umber = mul(mix3(brown, dark, 0.5), 0.8), cream = mul(mix3(hex('#dccdb4'), P.sand, 0.08), 0.8), pale = mix3(sand, cream, 0.8);
    const coat = { a: sand, b: brown, c: cream, pattern: PATTERN.FADE, rough: 0.86, counter: 0.7 };
    k.skin(R.BODY, { ...coat, scale: 2.4, sharp: 0.9, bump: BUMP.WRINKLES, bumpScale: 230, bumpAmt: 0.05 });
    k.skin(R.SHELL, { ...coat, a: pale, b: umber, scale: 34, sharp: 0, counter: 0.3, bump: BUMP.WRINKLES, bumpScale: 330, bumpAmt: 0.036 }); // the face runs from cream over sand to nearly black
    k.skin(R.BELLY, { ...coat, a: sand, b: dark, c: dark, scale: 10, sharp: 0, rough: 0.8, counter: 0, bump: BUMP.WRINKLES, bumpScale: 210, bumpAmt: 0.045 });
    k.skin(R.FIN, { a: pink, b: mul(mix3(pink, dark, 0.7), 0.8), c: mul(pink, 0.8), pattern: PATTERN.FADE, scale: 30, sharp: 0.1, rough: 0.55, thin: 0, counter: 0, bump: BUMP.PORES, bumpScale: 420, bumpAmt: 0.022 });
    k.skin(R.HORN, { a: mul(dark, 0.55), b: cream, c: dark, pattern: PATTERN.FADE, scale: 20, sharp: 0.1, rough: 0.3, counter: 0 });
    k.skin(R.CREST, { a: mul(dark, 0.95), b: mix3(brown, sand, 0.7), c: dark, pattern: PATTERN.FADE, scale: 40, sharp: 0.2, rough: 0.78, counter: 0 });
    k.skin(R.GLOW, { a: [0.9, 0.9, 0.86], b: [0.9, 0.9, 0.86], c: [0.9, 0.9, 0.86], rough: 0.3, glow: [1, 0.97, 0.9], glowAmt: 0.5, counter: 0 });
    k.skin(R.EYE, { pupil: 1.16, a: hex('#d79a28'), b: hex('#8f5a14'), c: mul(dark, 0.3), glow: hex('#ff9d1a'), glowAmt: 0.05, pattern: 0 });

    // ---- bones
    const body = k.bone('body', null, BACK[3]), chest = k.bone('chest', body, BACK[4]), loin = k.bone('loin', body, BACK[2]), hip = k.bone('hip', loin, BACK[1]), neck = k.spine('neck', chest, BACK.slice(5)), head = k.bone('head', neck[2], BACK[8]), jaw = k.bone('jaw', head, hd(0, -0.04, -0.005));
    const tp = TP.map(([f, y]) => g(-0.44 + (f + 0.44) * own.tail, y)), tail = k.spine('tail', hip, tp), twin = new Map(), B = {}, EB = hd(0.061, 0.035, -0.024);
    const both = (n, par, at) => { const id = ['L', 'R'].map((q, i) => k.bone(n + q, Array.isArray(par) ? par[i] : par, i ? at : [-at[0], at[1], at[2]])); twin.set(id[1], id[0]); return (B[n] = id); };
    const EA = norm([0.46, 0.88, 0.14]); both('eye', head, EYE); both('lid', head, EYE); both('ear', head, EB); both('tip', B.ear, mad(EB, EA, 0.1)); both('whisk', head, hd(0.02, -0.04, 0.1));
    both('blade', chest, g(0.23, 0.765, 0.04)); both('arm', B.blade, FORE[0]); both('fore', B.arm, FORE[1]); both('hand', B.fore, FORE[2]); both('thigh', hip, HIND[0]); both('shank', B.thigh, HIND[1]); both('meta', B.shank, HIND[2]); both('toes', B.meta, HIND[3]);
    const root = FING.map(([a, L, x, f]) => add(FORE[3], [x, x < -0.029 && f < -0.03 ? 0.012 : -0.001, -f])); FING.forEach((q, i) => both('f' + i, B.hand, root[i]));
    const QF = [0.4, 0.3, 0.205, 0.105, 0, -0.11, -0.225], QB = [neck[1], neck[0], chest, chest, body, loin, loin], qb = QF.map((f, i) => k.bone('quill' + i, QB[i], g(f, i ? 0.79 : 0.85)));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, m = p => [p[0] * s, p[1], p[2]], n = i ? 'R' : 'L';
      k.leg({ upper: 'arm' + n, lower: 'fore' + n, foot: 'hand' + n, tip: m(add(FORE[3], [OUT, 0, 0])), pole: [s * 0.25, 0, 1], phase: i ? 0.5 : 0, runPhase: i ? 0.93 : 0, heel: 1 }); k.leg({ upper: 'thigh' + n, lower: 'shank' + n, foot: 'meta' + n, tip: m(HIND[3]), pole: [s * 0.35, 0, -1], phase: i ? 0.75 : 0.25, runPhase: i ? 0.53 : 0.58, heel: 1 });
    }
    k.chain(tail.slice(3).map(b => k.bones[b].name), tp[9], { stiff: 0.2, grav: 0.8, wind: 0.25, drag: 0.1 });
    const atHead = p => (-p[2] - 0.44) * 0.78 + (p[1] - 0.85) * 0.62; // how far a place lies beyond the top of the neck
    // The head was drawn a little small and the hands too close together. The head grows about the top of the neck and the forearms splay, bones
    // and skin alike.
    const big = (p, o) => { if (p[o + 2] < -0.05 && p[o + 1] < 0.5) p[o] += Math.sign(p[o]) * OUT * ss(0.5, 0.15, p[o + 1]); const e = 0.15 * ss(-0.03, 0.05, atHead([p[o], p[o + 1], p[o + 2]])); p[o] *= 1 + e; p[o + 1] += (p[o + 1] - BACK[8][1] + 0.02) * e; p[o + 2] += (p[o + 2] - BACK[8][2]) * e; }; for (const b of k.bones) big(b.at, 0);
    if (k.dry) return;

    const face = (T, o) => ({ region: R.SHELL, s: 0.09 + 0.82 * fade(clamp(T, 0, 1)), fur: 0, ...o });
    // ---- markings. Blotches are flat ovals laid on the hide; each has its own strength, and the shader shifts the threshold from animal to
    // animal, so weak ones come and go between the two of a pair.
    let ri = 0; const rnd = (a, b) => a + (b - a) * rr[ri++ % 240], sides = { 1: [], [-1]: [] }, blot = (sd, c, ax, a, b, q, out = [1, 0, 0]) => sides[sd].push({ c, out, x: norm(ax), a: a * own.blot * 1.12, b: b * own.blot * 1.2, q: q + 0.002 });
    const spine = f => { for (let i = 0; i < 8; i++) { const a = -BACK[i][2], b = -BACK[i + 1][2]; if (f <= b || i === 7) return mix3(BACK[i], BACK[i + 1], clamp((f - a) / (b - a), 0, 1)); } };
    for (const sd of [1, -1]) {
      for (const [a, w, n, q] of [[0.42, 0.075, 8, 0.02], [0.95, 0.09, 8, 0.024], [1.5, 0.095, 7, 0.019], [2.05, 0.09, 6, 0.01]]) for (let i = 0; i < n; i++) { const f = mix(-0.4, 0.31, (i + 0.5 + rnd(-0.35, 0.35)) / n), t = a + rnd(-0.18, 0.18), c = spine(f), big = i % 3 === 1 && a < 1.6 ? 1.3 : 1; blot(sd, [c[0] + S(t) * w, c[1] + C(t) * w * 1.05 - 0.02, c[2]], [0, own.slant + rnd(-0.3, 0.3), -1], big * rnd(0.024, 0.046), big * rnd(0.01, 0.019), q * (i % 2 ? 1.2 : 0.6) + rnd(-0.006, 0.006), [S(t), C(t), 0]); }
      for (const [f, y, x, sl, a, b, q] of [[0.3, 0.7, 0.07, 1.2, 0.032, 0.013, 0.014], [0.345, 0.76, 0.05, 1, 0.03, 0.011, 0.013], [0.33, 0.68, 0.045, 1.5, 0.028, 0.01, 0.008], [0.4, 0.82, 0.05, 0.8, 0.024, 0.009, 0.012],
        [0.23, 0.66, 0.11, -1.4, 0.046, 0.022, 0.022], [0.19, 0.57, 0.12, 1.2, 0.036, 0.017, 0.02], [0.22, 0.5, 0.12, 0.8, 0.028, 0.012, 0.012], [0.135, 0.45, 0.13, 1.5, 0.036, 0.013, 0.02], [0.14, 0.33, 0.13, -2, 0.035, 0.01, 0.016], [0.175, 0.26, 0.12, -2.4, 0.03, 0.008, 0.012],
        [-0.27, 0.63, 0.13, 1.6, 0.06, 0.031, 0.026], [-0.36, 0.56, 0.12, 1.1, 0.048, 0.021, 0.024], [-0.21, 0.53, 0.13, 1.8, 0.036, 0.016, 0.016], [-0.3, 0.48, 0.12, 0.8, 0.036, 0.016, 0.02], [-0.4, 0.67, 0.1, 0.9, 0.036, 0.018, 0.02], [-0.2, 0.41, 0.14, 0.3, 0.034, 0.013, 0.014], [-0.3, 0.375, 0.13, 0.45, 0.034, 0.012, 0.02], [-0.39, 0.335, 0.12, 0.45, 0.026, 0.01, 0.014]]) blot(sd, g(f + rnd(-0.018, 0.018), y + rnd(-0.018, 0.018), x), [0, sl + rnd(-0.3, 0.3), -1], a * rnd(0.8, 1.25), b * rnd(0.8, 1.25), q + rnd(-0.004, 0.004));
    }
    // How deep a place lies inside a marking, in metres; below nought outside.
    const spots = (p, sd = 1) => { const wx = 0.024 * vn(p[0] * 26, p[1] * 26, p[2] * 26 + sd) + 0.01 * vn(p[0] * 70, p[1] * 70, p[2] * 70), wy = 0.024 * vn(p[0] * 26 + 9, p[1] * 26, p[2] * 26 + sd) + 0.01 * vn(p[0] * 70 + 5, p[1] * 70, p[2] * 70); let m = -0.03; for (const e of sides[sd]) { const x = p[0] - e.c[0], y = p[1] - e.c[1] + wx, z = p[2] - e.c[2] + wy; if (x * x + y * y + z * z > 0.012) continue; const u = y * e.x[1] + z * e.x[2], v = y * e.x[2] - z * e.x[1], a = u / e.a, b = v / e.b, c = x / 0.055, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a / e.a) ** 2 + (b / e.b) ** 2 + (c / 0.055) ** 2), d = k1 < 1e-6 ? e.b : -k0 * (k0 - 1) / k1; m = Math.max(m, d > 0 ? Math.min(d * 1.6, e.q) - 0.35 * Math.max(0, d - 0.012) : d); } return m; };
    // The coat is sand or brown, and the shader moves the edge between them by up to a centimetre from animal to animal, so one of a pair is dark and
    // heavily marked where the other is pale. Below elbow and hock a second sort of skin runs from sand to the dark of hands and feet.
    const dark01 = p => { const e = 0.05 * vn(p[0] * 34, p[1] * 13, p[2] * 34); return p[2] < 0 ? ss(0.29, 0.1, p[1] + e) : ss(0.29, 0.1, p[1] + e); }, SHIN = 0.335;
    const inside = (p, n, sd) => spots(p, sd) + (p[1] < 0.4 ? -0.02 * ss(0.2, -0.5, n[0]) : 0.02 * ss(0.75, 1, n[1]) * ss(0.045, 0.012, p[0]) - 0.02 * ss(-0.2, -0.75, n[1]));
    const hidePaint = (p, n, z, sd = 1) => {
      const d = inside(p, n, sd), shin = z < 0 ? p[1] < SHIN : z === R.BELLY; if (shin) { const T = Math.max(dark01(p), 0.42 * ss(-0.005, 0.005, d) * ss(0.12, 0.2, p[1])); return { region: R.BELLY, s: 0.09 + 0.82 * fade(T), fur: 0, key: 0.18 * T }; }
      const v = lod < 2 ? d : -0.012; return { region: R.BODY, s: clamp(0.5 + 5.5 * v, 0.15, 0.68), fur: 0, key: 0.18 * ss(-0.009, 0.009, v) };
    };

    // ---- the body: ribs, loin and hips strung on one bow, with the muscles of shoulder and thigh laid over them
    const runs = { [SP]: { ids: [hip, loin, body, body, chest, ...neck], line: BACK }, [ARM]: { ids: [B.arm[1], B.fore[1], B.hand[1]], line: FORE, joint: 0.24 }, [LEG]: { ids: [B.thigh[1], B.shank[1], B.meta[1]], line: HIND, joint: 0.2 } };
    const F = new Flesh(), sp = { bone: SP, soft: 0.03 }, w = own.chest, bl = { bone: B.blade[1], soft: 0.03 }, am = { bone: ARM, soft: 0.02 }, lg = { bone: LEG, soft: 0.022 };
    F.cone(g(0.19, 0.668), g(0.06, 0.67), 0.09, 0.108, { ...sp, k: 0.06, sq: [0.68 * w, 1.16, 1] }).cone(g(0.06, 0.668), g(-0.15, 0.722), 0.11, 0.07, { ...sp, k: 0.06, sq: [0.7, 1, 1] }).cone(g(-0.15, 0.722), g(-0.33, 0.7), 0.07, 0.078, { ...sp, k: 0.06, sq: [0.78, 1, 1] }).cone(g(-0.33, 0.7), g(-0.45, 0.703), 0.074, 0.044, { ...sp, k: 0.05 })
      .ball(g(0.155, 0.598), [0.05 * w, 0.08, 0.1], { ...sp, k: 0.055, tilt: 0.24 }).ball(g(0.262, 0.655), [0.036 * w, 0.08, 0.03], { ...sp, k: 0.045, tilt: 0.3 }).cone(g(0.3, 0.775), g(0.02, 0.783), 0.018, 0.016, { ...sp, k: 0.05 }).cone(g(0.02, 0.783), g(-0.36, 0.768), 0.016, 0.015, { ...sp, k: 0.05 });
    const nape = (G, n = 0) => { const q = [[0.27, 0.705, 0.084], [0.345, 0.748, 0.072], [0.4, 0.8, 0.061], [0.44, 0.85, 0.056], [0.475, 0.878, 0.056]]; for (let i = n; i < 4; i++) G.cone(g(q[i][0], q[i][1]), g(q[i + 1][0], q[i + 1][1]), q[i][2], q[i + 1][2], { ...sp, k: 0.035, sq: [0.8, 1.04, 1] }); };
    nape(F);
    F.ball(g(0.225, 0.695, 0.058), [0.03, 0.105, 0.052], { ...bl, k: 0.035, tilt: -0.28 }).cone(g(0.215, 0.76, 0.045), g(0.265, 0.62, 0.075), 0.02, 0.028, { ...bl, k: 0.03 }).cone(g(0.292, 0.69, 0.01), g(0.272, 0.665, 0.074), 0.0085, 0.0105, { ...sp, bone: [chest, B.blade[1]], k: 0.014 }).cone(g(0.268, 0.63, 0.014), g(0.222, 0.545, 0.082), 0.02, 0.015, { ...sp, bone: [chest, B.arm[1]], k: 0.024 })
      .ball(g(0.258, 0.612, 0.08), [0.031, 0.056, 0.048], { ...am, bone: [B.blade[1], B.blade[1]], k: 0.05 }).cone(FORE[0], FORE[1], 0.046, 0.03, { ...am, k: 0.03, sq: [0.86, 1, 1] }).cone(g(0.2, 0.6, 0.084), g(0.105, 0.42, 0.108), 0.037, 0.022, { ...am, bone: B.arm[1], k: 0.03 }).ball(g(0.165, 0.525, 0.092), [0.026, 0.07, 0.036], { ...am, bone: B.arm[1], k: 0.03, tilt: 0.55 })
      .ball(g(0.102, 0.374, 0.113), [0.021, 0.026, 0.024], { ...am, bone: [B.fore[1], B.fore[1]], k: 0.018 });
    const forearm = (G, all) => (all ? G.cone(FORE[1], g(0.148, 0.29, 0.112), 0.029, 0.035, { ...am, k: 0.02 }) : G).cone(g(0.148, 0.29, 0.112), g(0.2, 0.165, 0.103), 0.035, 0.0215, { ...am, k: 0.02 }).cone(g(0.2, 0.165, 0.103), FORE[2], 0.0215, 0.021, { ...am, k: 0.02, sq: [1.12, 1, 1] }).cone(g(0.114, 0.33, 0.123), g(0.18, 0.2, 0.11), 0.019, 0.012, { ...am, k: 0.014 }).cone(g(0.115, 0.315, 0.1), g(0.185, 0.16, 0.093), 0.014, 0.008, { ...am, k: 0.012 });
    if (lod < 2) forearm(F, 1);
    F.ball(g(-0.285, 0.605, 0.083), [0.044, 0.115, 0.098], { ...lg, bone: B.thigh[1], k: 0.05, tilt: -0.35 }).cone(HIND[0], g(-0.18, 0.445, 0.112), 0.075, 0.041, { ...lg, bone: B.thigh[1], k: 0.04, sq: [0.8, 1, 1] }).cone(g(-0.375, 0.65, 0.07), g(-0.235, 0.435, 0.104), 0.05, 0.028, { ...lg, bone: B.thigh[1], k: 0.035, sq: [0.8, 1, 1] }).ball(g(-0.162, 0.424, 0.119), [0.023, 0.028, 0.024], { ...lg, bone: B.shank[1], k: 0.03 });
    const shank = (G, all) => (all ? G.cone(g(-0.18, 0.418, 0.117), g(-0.275, 0.372, 0.113), 0.029, 0.035, { ...lg, k: 0.028 }).cone(g(-0.275, 0.372, 0.113), g(-0.4, 0.315, 0.106), 0.036, 0.0165, { ...lg, k: 0.022 }).cone(g(-0.3, 0.405, 0.11), g(-0.492, 0.302, 0.104), 0.016, 0.0095, { ...lg, k: 0.012 }).cone(g(-0.4, 0.315, 0.106), HIND[2], 0.0165, 0.018, { ...lg, k: 0.02 }) : G).ball(g(-0.488, 0.293, 0.104), [0.0165, 0.02, 0.017], { ...lg, bone: B.meta[1], k: 0.016 }).cone(HIND[2], g(-0.445, 0.16, 0.107), 0.02, 0.0165, { ...lg, k: 0.018, sq: [1.1, 1, 1] }).cone(g(-0.445, 0.16, 0.107), HIND[3], 0.0165, 0.024, { ...lg, k: 0.018, sq: [1.25, 1, 1] });
    if (lod < 2) shank(F, 1);
    const rib = (x, y, z) => { const f = -z; if (y < 0.5 || y > 0.8) return 0; return 0.0022 * S((f + 0.35 * (y - 0.65)) * 118) * ss(-0.09, -0.02, f) * ss(0.21, 0.14, f) * ss(0.77, 0.72, y) * ss(0.55, 0.6, y) * ss(0.04, 0.06, Math.abs(x)); };
    const CUTF = 0.215, CUTB = 0.235; // where the finer parts take over
    hide(k, F, 0.0122, { sides: true, tol: 0.12, runs, twin, thin: [10, 8, 5], bend: [0.87, 0.82, 0.8], steps: [1, 2.2, 3.7], relief: rib, paint: hidePaint, keep: p => atHead(p) < 0.002 && p[1] > (p[2] < 0 ? CUTF : CUTB) });

    const hideEnd = k.x.p.length / 3, tris = k.x.i.length;
    // ---- the coat: short hair combed towards the tail and down the limbs, long and shaggy down the throat and between the arms
    const limbs = new Set(['arm', 'fore', 'hand', 'thigh', 'shank', 'meta'].flatMap(q => B[q])), tang = (L, p) => { const t = online(L, p)[0], n = L.length - 1, i = Math.min(n - 1, Math.floor(t * n)); return sub(L[i + 1], L[i]); };
    const lie = (p, n, w) => { const ap = [Math.abs(p[0]), p[1], p[2]], f = -p[2], a = mul(norm(tang(BACK, ap)), -1), l = norm(tang(f > -0.05 ? FORE : HIND, ap)); l[0] *= Math.sign(p[0]); const d = mix3([a[0], a[1] - 0.45 * ss(0.9, 0.2, n[1]), a[2]], l, w); d[1] += 0.5 * vn(p[0] * 9, p[1] * 9, p[2] * 9 + 7); d[2] += 0.5 * vn(p[0] * 9 + 5, p[1] * 9, p[2] * 9); return d; };
    const throat = (p, n) => ss(0.2, 0.3, -p[2]) * ss(0.55, 0.62, p[1]) * ss(0.35, -0.3, n[2]) * ss(0.5, 0, n[1]), breast = (p, n, w) => ss(-0.14, 0.02, -p[2]) * ss(0.45, 0.5, p[1]) * ss(0.2, -0.5, n[1]) * (1 - w);
    thatch(k, 0, k.x.i.length, [7700, 1800, 0][lod], 5, limbs, (p, n) => ss(0.12, 0.16, p[1]) * (1 + 0.9 * throat(p, n) + 0.7 * breast(p, n, 0)), (p, n, w, q) => {
      const m = [Math.abs(p[0]), p[1], p[2]], r = [Math.abs(n[0]), n[1], n[2]], sd = p[0] < 0 ? -1 : 1, a = hidePaint(m, r, -1, sd), th = Math.max(throat(p, n), 0.75 * breast(p, n, w)), under = ss(-0.3, -0.9, n[1]) * (1 - w), T = ss(-0.008, 0.008, inside(m, r, sd)), j = q(10) - 0.5;
      if (a.region === R.BODY && q(9) < 0.45) Object.assign(a, face(mix(mix(0.34 + 0.5 * Math.max(0, vn(p[0] * 17, p[1] * 17, p[2] * 17 + sd * 5)), 0.12, Math.max(under, 0.8 * th)), 0.76, T) + 0.34 * j)); else if (a.region === R.BELLY) a.s = clamp(a.s + 0.12 * j, 0.09, 0.91);
      return { d: add(add(lie(p, n, w), [0, -0.9 * th * ss(0.18, 0.26, -p[2]), 0]), [0, (q(4) - 0.5) * 0.3, (q(5) - 0.5) * 0.3]), L: mix(mix(0.022, 0.038, q(6)) * (1 - 0.4 * ss(0.35, 0.15, p[1])), mix(0.04, 0.072, q(6)), th) * (1 + 0.4 * under) * [1, 1.15, 1][lod], W: mix(0.0018, 0.003, q(7)) * [1, 1.8, 1][lod], up: 0.0015 + 0.002 * q(8) + th * 0.007 * q(8), skin: a };
    });
    if (lod === 2) for (const sd of [1, -1]) for (const e of sides[sd].filter(e => e.c[1] > 0.4 && e.q > 0.011).sort((a, b) => b.a * b.b * b.q - a.a * a.b * a.q).slice(0, 24)) { // from afar the hide is too coarse for its blotches, so the largest are laid on it
      const m = v => [v[0] * sd, v[1], v[2]], out = m(e.out), ax = norm(mad(e.x, out, -dot(e.x, out))), up = cross(out, ax), pts = [decal(k, tris, e.c = m(e.c), out)]; for (let i = 0; i < 6; i++) { const a = i / 3 * PI, r = mix(0.8, 1.2, hs(i, e.a * 1e5 | 0, 2)); pts.push(decal(k, tris, add(e.c, add(mul(ax, C(a) * e.a * r * 1.05), mul(up, S(a) * e.b * r))), out)); }
      if (pts.every(Boolean)) { const id = pts.map(q => k.vtx(q.p, q.n, q.w, { region: R.BODY, s: clamp(0.5 + 6 * e.q, 0.57, 0.64), fur: 0, thin: 0 })); for (let i = 0; i < 6; i++) sd > 0 === dot(cross(ax, up), out) > 0 ? k.x.i.push(id[0], id[1 + i], id[1 + (i + 1) % 6]) : k.x.i.push(id[0], id[1 + (i + 1) % 6], id[1 + i]); }
    }
    // ---- hands and feet
    const paw = (p, n, z) => hidePaint(p, n, z);
    if (lod === 2) k.mirror((s, n) => { // seen from afar, limbs are plain tubes
      const i = s > 0 ? 1 : 0, m = p => [p[0] * s, p[1], p[2]], limb = (L, rad, run, U) => { const ids = run.ids.map(b => (s < 0 ? twin.get(b) : b)), at = u => { const p = lerpAt(L, u); return { p: m(p), r: lerpAt(rad, u), w: share(ids, online(run.line, p)[0], run.joint) }; }; hose(k, U, 6, at, (p, d) => hidePaint(m(p), m(d), -1)); };
      limb([FORE[1], g(0.148, 0.29, 0.112), g(0.2, 0.165, 0.103), FORE[2], FORE[3]], [0.03, 0.037, 0.023, 0.023, 0.027], runs[ARM], 8); limb([HIND[1], g(-0.275, 0.372, 0.113), g(-0.4, 0.315, 0.106), HIND[2], g(-0.445, 0.16, 0.107), HIND[3]], [0.03, 0.037, 0.018, 0.021, 0.018, 0.026], runs[LEG], 10);
      const digit = (b, a, L, r, bone, own) => { const d = [S(a), 0, -C(a)], q = [mad(b, d, -0.03), mad(b, d, L * 0.42), mad(b, d, L + 0.03)]; q[1] = [q[1][0], b[1] + 0.02, q[1][2]]; q[2] = [q[2][0], 0.004, q[2][2]]; hose(k, 4, 4, u => ({ p: m(lerpAt(q, u)), r: r * (1.05 - 0.85 * u * u * u), w: u < 0.2 ? [[own, 1]] : [[bone, 1]] }), () => ({ region: R.BELLY, s: 0.91, fur: 0 })); };
      FING.forEach(([a, L], j) => digit(root[j], a, L, 0.0145, B['f' + j][i], B.hand[i])); TOES.forEach(([a, L, x]) => digit(add(HIND[3], [x, -0.002, -0.004]), a, L, 0.0135, B.toes[i], B.meta[i]));
    }); else {
    const HA = new Flesh(); forearm(HA); HA.ball(FORE[2], [0.024, 0.02, 0.021], { bone: B.hand[1], k: 0.02, soft: 0.012 }).cone(FORE[2], add(FORE[3], [0, 0.004, 0.012]), 0.021, 0.02, { bone: B.hand[1], k: 0.02, soft: 0.012, sq: [1.5, 1, 1] });
    FING.forEach(([a, L, x, f], i) => {
      const b = root[i], d = [S(a), 0, -C(a)], th = i === 4, q = (t, y, x1 = 0) => [b[0] + d[0] * L * t, y, b[2] + d[2] * L * t], o = { bone: B['f' + i][1], k: 0.009, soft: 0.006 }, R0 = th ? 0.0138 : 0.0136, y0 = b[1], K1 = q(0.42, th ? 0.052 : 0.06), K2 = q(0.77, 0.037), T = q(1, 0.0145);
      HA.cone(add(FORE[2], [x * 0.4, -0.004, -0.006]), b, 0.0135, 0.0138, { bone: B.hand[1], k: 0.014, soft: 0.01 }).ball(b, 0.0165, { ...o, bone: [B.hand[1], B.hand[1]], k: 0.012 }).cone(b, K1, R0, R0 * 0.88, o).ball(K1, R0 * 1.05, o).cone(K1, K2, R0 * 0.9, R0 * 0.78, o).ball(K2, R0 * 0.9, o).cone(K2, T, R0 * 0.8, R0 * 0.72, o);
      for (const s of [1, -1]) { const c = [T, mad(add(T, [0, 0.0075, 0]), d, 0.014), mad([T[0], 0.013, T[2]], d, 0.03), mad([T[0], 0.0005, T[2]], d, 0.041)].map(p => [p[0] * s, p[1], p[2]]); k.tube(c, [0.0088, 0.0082, 0.0054, 0.0004], { bones: [B['f' + i][s > 0 ? 1 : 0]], region: R.HORN, seg: 6, steps: 6, s: [0.1, 0], thin: 0 }); }
    });
    hide(k, HA, 0.0068, { runs, twin, apart: true, thin: [10, 8], bend: [0.83, 0.74], steps: [1, 2.4], paint: paw, keep: p => p[1] < CUTF + 0.002 });
    const FO = new Flesh(); shank(FO); FO.ball(add(HIND[3], [0, 0.002, 0.006]), [0.036, 0.022, 0.03], { bone: B.meta[1], k: 0.02, soft: 0.012 });
    TOES.forEach(([a, L, x], i) => {
      const b = add(HIND[3], [x, -0.002, -0.004]), d = [S(a), 0, -C(a)], q = (t, y) => [b[0] + d[0] * L * t, y, b[2] + d[2] * L * t], o = { bone: B.toes[1], k: 0.01, soft: 0.01 }, K1 = q(0.45, 0.04), T = q(1, 0.0135);
      FO.cone(b, K1, 0.0135, 0.0125, o).ball(K1, 0.0138, o).cone(K1, T, 0.0118, 0.0092, o);
      for (const s of [1, -1]) { const c = [T, mad(add(T, [0, 0.006, 0]), d, 0.012), mad([T[0], 0.011, T[2]], d, 0.025), mad([T[0], 0.0005, T[2]], d, 0.034)].map(p => [p[0] * s, p[1], p[2]]); k.tube(c, [0.0078, 0.007, 0.0045, 0.0004], { bones: [B.toes[s > 0 ? 1 : 0]], region: R.HORN, seg: 6, steps: 6, s: [0.1, 0], thin: 0 }); }
    });
    hide(k, FO, 0.007, { runs, twin, apart: true, thin: [10, 8], bend: [0.83, 0.74], steps: [1, 2.4], paint: paw, keep: p => p[1] < CUTB + 0.002 });
    }

    // ---- the head: broad at the ears and cheekbones, then a wedge that runs in long planes down to a small nose
    const H = new Flesh(), hb = { bone: head, soft: 0.016 }; nape(H, 2);
    H.ball(hd(0, 0.002, -0.032), [0.07, 0.055, 0.076], { ...hb, k: 0.04 }).ball(hd(0, 0.017, -0.014), [0.044, 0.05, 0.062], { ...hb, k: 0.045 }).cone(hd(0.05, -0.002, -0.01), hd(0.08, 0.018, -0.034), 0.034, 0.024, { ...hb, k: 0.04 }).ball(hd(0, 0.0095, 0.024), [0.05, 0.033, 0.05], { ...hb, k: 0.04, tilt: -0.4 }).cone(hd(0, 0.013, 0.045), hd(0, -0.0155, 0.135), 0.0265, 0.0135, { ...hb, k: 0.028, sq: [0.86, 1, 1] }).cone(hd(0, -0.018, 0.03), hd(0, -0.0335, 0.115), 0.036, 0.0165, { ...hb, k: 0.03 })
      .ball(hd(0.0585, -0.0165, 0.004), [0.024, 0.019, 0.046], { ...hb, k: 0.03, tilt: -0.12 }).ball(hd(0.029, -0.032, -0.036), [0.031, 0.032, 0.044], { ...hb, k: 0.035 }).ball(hd(0.0235, -0.039, 0.044), [0.022, 0.0185, 0.043], { ...hb, k: 0.02, tilt: 0.12 }).ball(hd(0.0145, -0.0365, 0.1185), [0.0168, 0.0132, 0.0245], { ...hb, k: 0.014, tilt: -0.1 }).ball(hd(0, -0.018, 0.143), [0.0105, 0.0078, 0.0085], { ...hb, k: 0.008, tilt: -0.5 })
      .ball(mad(EYE, UP, ER * -0.06), ER * 1.1, { ...hb, k: 0.026 }).cone(hd(0.017, 0.021, 0.069), hd(0.056, 0.026, 0.034), 0.009, 0.01, { ...hb, k: 0.024 }).cone(add(mad(EB, EA, -0.035), [0, 0, 0.012]), add(mad(EB, EA, -0.008), [0, 0, 0.012]), 0.034, 0.024, { ...hb, k: 0.045 });
    H.cutCone(add(mad(EYE, EF, ER * 0.98), add(mul(EX, ER * -0.42), mul(EY, ER * -0.06))), add(mad(EYE, EF, ER * 0.86), add(mul(EX, ER * 0.42), mul(EY, ER * -0.06))), ER * 0.5, ER * 0.54, 0.006);
    // Lines drawn on the face: [points, half width at each end, strength]. Those over the crown are laid out from above as [right, along], where
    // along runs from the brow to the nape; those on the cheeks from the side as [up, forward].
    const over = [[[0, 0.088], [0, 0.02], [0, -0.08]], [[0.0065, 0.1], [0.0115, 0.045], [0.0135, -0.08]], [[0.0165, 0.092], [0.0255, 0.045], [0.029, -0.08]], [[0.032, 0.08], [0.0415, 0.045], [0.045, -0.04]]].map((L, i) => [L, 0.0016, [0.0036, 0.0042, 0.004, 0.0034][i], 1]),
      cheek = [[[[0.0085, 0.042], [0.007, 0.014], [0.0045, -0.016], [0.01, -0.052]], 0.003, 0.0048, 1], [[[-0.0195, 0.052], [-0.022, 0.015], [-0.022, -0.016], [-0.016, -0.05]], 0.0026, 0.0046, 1], [[[-0.034, 0.04], [-0.04, 0.006], [-0.04, -0.03]], 0.0014, 0.0036, 0.9]], tear = [[[-0.0065, 0.077], [-0.0125, 0.09], [-0.0205, 0.108]], 0.0034, 0.001, 1],
      dots = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) dots.push(hd(0.02 + i * 0.004, -0.0285 - j * 0.0062 - i * 0.0008, 0.139 - i * 0.0088 - j * 0.002));
    const near = ([L, a, b, q], u, v, w) => { const [t, e] = online(L.map(x => [x[0], x[1], 0]), [u, v, 0]); return ((a + (b - a) * t) * Math.min(1, 0.25 + 5 * (1 - t)) - e + w) * q; };
    // How dark the face is at a place: 0 cream, 1 nearly black.
    const faceTone = (p, n) => {
      const y = p[1] - HC[1], f = HC[2] - p[2], x = Math.abs(p[0]), w = 0.0018 * vn(x * 150, y * 150, f * 150), rim = len(sub([x, p[1], p[2]], EYE)) - ER; let d = -0.02;
      const crown = ss(-0.45, -0.1, n[1] - 0.3 * Math.abs(n[0])) * ss(0.006, 0.016, y); if (crown > 0) for (const L of over) d = Math.max(d, near(L, x, f - 0.45 * (y - 0.03), w) - 0.006 * (1 - crown)); if (n[0] * Math.sign(p[0] || 1) > 0.15) for (const L of cheek) d = Math.max(d, near(L, y, f, w)); if (x > 0.004 && f > 0.07) d = Math.max(d, near(tear, y, f, w));
      for (const c of dots) d = Math.max(d, 0.0014 - Math.hypot(y - c[1] + HC[1], f + c[2] - HC[2]));
      if (f < 0 && y > -0.03) d = Math.max(d, 0.02 * vn(x * 95, y * 95, f * 55 + 3) - 0.0045 - 0.01 * ss(-0.05, 0, f)); if (f > 0.13 && x < 0.004 && y < -0.024) d = Math.max(d, 0.0014 - x); if (n[1] < -0.6 && y < -0.04 && f > 0.035) d = Math.max(d, Math.min(0.003, 0.016 + 0.1 * (0.115 - f) - x, 0.112 - f));
      const light = Math.max(ss(0.075, 0.105, f) * ss(-0.012, -0.03, y), ss(0.017, 0.007, rim) * ss(0.02, 0.07, f), 0.75 * ss(-0.032, -0.055, y), 0.4 * ss(0.05, 0.09, f) * ss(0.012, 0.0, y)), base = 0.5 + 0.44 * vn(x * 60, y * 60, f * 26) + 0.1 * ss(0.3, 0.9, n[1]) + 0.08 * ss(0.05, -0.02, f) * ss(-0.03, 0, y);
      return mix(base * (1 - 0.85 * light), 1, ss(-0.0016, 0.0024, d));
    };
    const facePaint = (p, n) => face(faceTone(p, n));
    const headKeep = p => atHead(p) > -0.002;
    const headStart = k.x.i.length; hide(k, H, 0.0047, { runs, twin, thin: [10, 7, 4], bend: [0.93, 0.89, 0.88], steps: [1, 2.45, 4.2], paint: facePaint, keep: headKeep }); const headStop = k.x.i.length;
    const NO = new Flesh(); NO.ball(hd(0, -0.0145, 0.1475), [0.0118, 0.0052, 0.007], { bone: head, k: 0.004, tilt: -0.35 }).cone(hd(0, -0.017, 0.15), hd(0, -0.0235, 0.1475), 0.0072, 0.0036, { bone: head, k: 0.005 }).cutBall(hd(0.0078, -0.0195, 0.154), [0.0034, 0.0024, 0.0045], 0.002).cutBall(hd(0, -0.0215, 0.1572), [0.0008, 0.005, 0.0018], 0.0016);
    if (lod < 2) hide(k, NO, 0.0021, { twin, steps: [1, 1.9, 3.4], paint: p => ({ region: R.FIN, s: 0.3 + 0.7 * ss(0.0052, 0.0022, Math.hypot((p[0] - 0.0078), p[1] - HC[1] + 0.0195)) + 0.3 * ss(0.146, 0.142, HC[2] - p[2]), fur: 0 }) });
    const J = new Flesh(), jb = { bone: jaw, soft: 0.01 }; J.cone(hd(0.024, -0.05, 0.0), hd(0.0095, -0.0495, 0.096), 0.02, 0.0112, { ...jb, k: 0.02 }).ball(hd(0, -0.0515, 0.103), [0.0135, 0.0092, 0.0115], { ...jb, k: 0.018 }).cone(hd(0, -0.053, 0.0), hd(0, -0.0535, 0.09), 0.021, 0.0105, { ...jb, k: 0.024 });
    const jawStart = k.x.i.length; hide(k, J, 0.0052, { twin, thin: [4, 2, 1], steps: [1, 2.1, 3.7], paint: (p, n, z) => { const inn = n[1] > 0.6; return z === R.FIN || (z < 0 && inn) ? { region: R.FIN, s: 0.7, fur: 0, ao: 0.5 } : face(mix(mix(0.1, 0.4, ss(0.075, 0.02, HC[2] - p[2])) + 0.2 * vn(p[0] * 80, p[1] * 80, p[2] * 40), [1, 0.9, 0.4][lod], ss(0.3, 0.55, n[1]))); } });

    const jawStop = k.x.i.length;
    if (lod < 2) k.mirror((s, n) => { for (const [a, b, bone] of [[[0.0105, -0.038, 0.118], [0.0095, -0.0515, 0.119], head], [[0.0062, -0.0485, 0.108], [0.0072, -0.039, 0.111], jaw]]) { const p = hd(...a), q = hd(...b); k.tube([[p[0] * s, p[1], p[2]], [(p[0] + q[0]) / 2 * s + 0.0006 * s, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 - 0.0005], [q[0] * s, q[1], q[2]]], [0.0021, 0.0015, 0.0002], { bones: [bone], region: R.HORN, seg: 6, steps: 4, s: [0.62, 0.72], thin: 0 }); } });

    // ---- eyes, with lids that open and close: an almond, lowest at the inner corner, edged with a thin dark rim
    k.mirror(s => eyeball(k, [EYE[0] * s, EYE[1], EYE[2]], ER, [EF[0] * s, EF[1], EF[2]], B.eye[s > 0 ? 1 : 0])); const lidStart = k.x.i.length;
    k.mirror((s, n) => {
      const i = s > 0 ? 1 : 0, m = p => [p[0] * s, p[1], p[2]];
      for (const sg of [1, -1]) patch(k, k.seg(22), Math.max(4, k.seg(8)), (u, v) => {
        const a = (u * 2 - 1) * 1.3, t = clamp(a / (a < 0 ? 0.88 : 0.95), -1, 1), e0 = (sg > 0 ? 0.31 * (1 + 0.08 * t) : -0.47 * (1 + 0.2 * t)) * (1 - t * t), q = Math.pow(Math.max(0, (v - 0.14) / 0.86), 1.7), e = e0 + sg * q * (sg > 0 ? 1.65 : 0.8), ra = ER * (v < 0.14 ? mix(1.0, 1.08, v / 0.14) : mix(1.08, 0.98, q * q * q) + (sg > 0 ? 0.08 * S(PI * Math.min(1, q * 1.1)) : 0)), d = add(mul(add(mul(EF, C(a)), mul(EX, S(a))), C(e)), mul(EY, S(e)));
        return { p: m(mad(EYE, d, ra)), out: m(d), w: sg > 0 ? fold([[B.lid[i], 1 - ss(0.3, 0.9, q)], [head, ss(0.3, 0.9, q)]]) : [[head, 1]], ...face(mix(1, mix(0.2, 0.5, sg > 0 ? ss(0.25, 0.5, q) : 0), ss(0.07, 0.15, q * (sg > 0 ? 1 : 0.6)))), ao: 0.92 - 0.35 * (sg > 0 ? ss(0.4, 0.75, q) : 0) }; }, { region: R.SHELL });
    });
    const lidStop = k.x.i.length; k.mirror((s, n) => { const i = s > 0 ? 1 : 0, m = p => [p[0] * s, p[1], p[2]]; // the light in the eye goes under with the lid when it sleeps
      k.bead(m(mad(EYE, norm(add(add(EF, mul(UP, 0.2)), mul(RT, -0.17 * s))), ER * 1.0305)), [0.0029, 0.0034, 0.0005], B.lid[i], { region: R.GLOW, glow: 1, thin: 0, seg: 8 });
    });
    // ---- ears: tall cups that open forwards and outwards, furred outside and bare within
    const earStart = k.x.i.length, EH = 0.212 * own.ear, EO = norm(mad([0.5, 0.12, -0.86], EA, -dot([0.5, 0.12, -0.86], EA))), EL = norm(cross(EO, EA)); // height, where it opens, across it (towards the outer edge or the inner one)
    const outerSide = EL[0] > 0 ? 1 : -1, ear = (u, v, off) => { const w = 0.07 * Math.pow(1 - u, 0.82) * (0.84 + 0.85 * u) + 0.0006, A = mix(1.75, 0.62, ss(0, 0.85, u)), Q = w / S(Math.min(A, PI / 2)), a = v * A, lob = v * outerSide > 0 ? 1 + 0.16 * S(PI * sat(u * 1.6)) : 1, c = add(mad(EB, EA, EH * u - 0.012), add(mul(EL, outerSide * (0.012 * S(PI * u) + 0.006 * u)), mul(EO, -0.02 * u * u + 0.012))), d = add(mul(EL, S(a)), mul(EO, -C(a))); return { p: add(c, add(mul(EL, Q * S(a) * lob + d[0] * 0), mul(EO, -Q * (C(a) - C(A) * 0.6)))), d, c, off }; };
    k.mirror((s, n) => {
      const i = s > 0 ? 1 : 0, m = p => [p[0] * s, p[1], p[2]], W = u => { const t = ss(0.3, 0.75, u); return [[B.ear[i], 1 - t], [B.tip[i], t]].filter(q => q[1] > 0.001); }, nu = [18, 9, 5][lod], nv = [14, 7, 4][lod];
      patch(k, nu, nv, (u, v) => { const x = v * 2 - 1, q = ear(u, x), t = 0.0052 * (1 - 0.6 * u) * Math.sqrt(Math.max(0, 1 - x * x * x * x)); const T = Math.max(0.25 + 1.4 * vn(u * 9 + 3, x * 3, 1), 1.5 * ss(0.8, 0.95, u), 1.2 * ss(0.86, 1, Math.abs(x)) * ss(0.2, 0.5, u)); return { p: m(mad(q.p, q.d, t)), out: m(q.d), w: W(u), s: clamp(0.5 + 0.1 * (T - 0.5), 0.2, 0.7), ao: mix(0.7, 1, ss(0, 0.3, u)) }; }, { region: R.BODY });
      patch(k, nu, nv, (u, v) => { const x = v * 2 - 1, q = ear(u, x); return { p: m(mad(q.p, q.d, -0.0004 * (1 - x * x))), out: m(mul(q.d, -1)), w: W(u), s: clamp(0.18 + 0.75 * ss(0.42, 0.02, u) * (1 - x * x) + 0.45 * ss(0.8, 1, Math.abs(x)) + 0.3 * ss(0.75, 1, u) + 0.35 * vn(u * 5, x * 16, 4), 0, 1), ao: mix(0.42, 1, ss(0, 0.5, u + 0.35 * Math.abs(x))), thin: 0.16 }; }, { region: R.FIN });
      if (lod < 2) for (let j = 0; j < [30, 8][lod]; j++) { const u = 0.01 + 0.42 * Math.pow((j + rr[j] * 0.8) / [30, 8][lod], 1.3), sd = j % 6 === 5 ? 1 : -1, q = ear(u, sd * outerSide * (0.97 - 0.16 * rr[j + 12])), z = ear(Math.min(1, u + 0.36), sd * outerSide * 0.45); blade(k, 3, m(mad(q.p, EA, -0.006)), m(add(norm(sub(z.p, q.p)), mul(EO, 0.25 + 0.35 * rr[j + 50]))), m(EO), 0.052 * (1 - 0.7 * u) * (0.6 + 0.7 * rr[j + 30]), [0.0011, 0.002][lod], { w: () => W(u), skin: t => ({ region: R.SHELL, s: 0.18, ao: mix(0.65, 1, t) }), bend: -0.18, rib: 0.2, shape: 0.5 }); }
    });

    if (lod === 0) thatch(k, earStart, k.x.i.length, 320, 41, limbs, (p, n) => ss(0.4, 0.8, n[2]) * ss(0.2, 0.06, dot(sub([Math.abs(p[0]), p[1], p[2]], EB), EA)), (p, n, w, q) => ({ d: [EA[0] * Math.sign(p[0]) + 0.3 * (q(4) - 0.5), EA[1], EA[2]], L: mix(0.009, 0.017, q(6)), W: mix(0.0011, 0.0019, q(7)), up: 0.001 + 0.001 * q(8), skin: face(0.4 + 0.42 * (q(9) - 0.5)) }));

    // ---- tail
    const sm = k.smooth(tp, tp.map(() => 1), 40).map(q => q.p), trad = u => (mix(0.042, 0.034, ss(0, 0.45, u)) + 0.009 * ss(0.45, 0.95, u) * own.bush) * Math.sqrt(Math.max(0.0004, 1 - (Math.max(0, u - 0.86) / 0.14) ** 2 * 0.998)), ringT = u => { const q = Math.pow(u, 0.92) * own.rings, c = Math.abs(((q + 0.35) % 1) - 0.5) * 2; return u > 0.9 ? 1.6 : 0.5 + (c - mix(0.6, 0.4, u)) * 2.6 - 0.5 * ss(0.16, 0.02, u); };
    const tailStart = k.x.i.length, ringOf = (d, u) => ss(0.15, 0.85, ringT(u + 0.006 * S(Math.atan2(d[0], d[1]) * 3 + u * 40)) - 0.25 * ss(0.65, 0.5, u) * ss(-0.2, -0.6, d[1])), ringSkin = (d, u, j = 0) => face(mix(0.46 - 0.2 * ss(0.2, 0.9, u), mix(0.76, 1, ss(0.1, 0.75, u)), ringOf(d, u)) + j, { thin: 0 });
    hose(k, [58, 34, 20][lod], [10, 7, 6][lod], u => { const p = lerpAt(sm, u); return { p, r: trad(u), w: share(tail, online(tp, p)[0]), cap: ss(0.88, 1, u) * 2.2 }; }, (p, d, u) => ringSkin(d, u));
    if (lod < 2) thatch(k, tailStart, k.x.i.length, [1900, 420][lod], 21, limbs, p => 0.8 + 1.6 * ss(0.8, 0.95, online(tp, p)[0]), (p, n, w, q) => { const t = online(sm, p)[0], a = ringSkin(n, t, 0.3 * (q(10) - 0.5)), tuft = ss(0.8, 0.95, t); return { d: add(tang(tp, p), [0, -0.02 + (q(4) - 0.5) * 0.04, (q(5) - 0.5) * 0.04]), free: t > 0.95, L: mix(0.024, 0.04, q(6)) * (1 + 0.5 * tuft), W: mix(0.0018, 0.003, q(7)) * [1, 1.9][lod] * (1 + 0.6 * tuft), up: 0.003 + 0.004 * q(8) + 0.012 * tuft * q(8), skin: a }; });

    // ---- quills
    const X = k.x, land = (x, f) => { let b = -1, bd = 1e9; for (let i = 0; i < hideEnd; i++) { const j = i * 3; if (X.n[j + 1] < 0.25 || X.p[j + 1] < 0.66) continue; const d = (X.p[j] - x) ** 2 + (X.p[j + 2] + f) ** 2; if (d < bd) { bd = d; b = j; } } const n = [X.n[b], X.n[b + 1], X.n[b + 2]]; return { p: [x, X.p[b + 1] - clamp((n[0] * (x - X.p[b]) + n[2] * (-f - X.p[b + 2])) / n[1], -0.02, 0.02), -f], n }; };
    const rows = lod === 2 ? [[0, 12, 1.2]] : lod ? [[0, 14, 1.2], [0.024, 11, 0.85]] : [[0, 18, 1.2], [0.02, 17, 0.92], [0.042, 14, 0.72]];
    for (const [x, n, q] of rows) for (const s of x ? [1, -1] : [1]) for (let i = 0; i < n; i++) {
      const u = (i + (x ? 0.5 : 0)) / n, f = mix(0.43, -0.33, u) + 0.008 * (rr[(i * 3 + 7) % 240] - 0.5), L = land(x * s, f), N = norm([L.n[0], L.n[1], L.n[2]]), T = norm(sub(land(x * s, f - 0.03).p, land(x * s, f + 0.03).p)), size = q * own.quill * (0.55 + 0.45 * S(PI * Math.pow(clamp(u + 0.06, 0, 1), 0.8))) * (0.7 + 0.55 * rr[(i * 7 + (s > 0 ? 3 : 50)) % 240]), p0 = mad(L.p, N, -0.006);
      let b = 0; for (let j = 1; j < 7; j++) if (Math.abs(QF[j] - f) < Math.abs(QF[b] - f)) b = j; const wr = share(runs[SP].ids, online(BACK, spine(f))[0]);
      blade(k, [5, 4, 2][lod], p0, add(T, mul(N, mix(0.42, 0.66, ss(0.05, 0.3, u) * ss(0.95, 0.6, u)))), add(N, mul(T, -0.2)), 0.138 * size, 0.0158 * Math.sqrt(size), { w: t => { const e = ss(0.05, 0.55, t); return fold([...wr.map(([c, v]) => [c, v * (1 - e)]), [qb[b], e]]); }, skin: (t, e) => ({ region: R.CREST, s: clamp(0.06 + 0.62 * Math.abs(e) * ss(0.12, 0.5, t) + 0.5 * ss(0.8, 1, t), 0, 1) }), bend: -0.1 + 0.12 * rr[(i * 5 + 11) % 240], side: s * (x ? 0.1 : 0) + 0.1 * (rr[(i + 90) % 240] - 0.5), shape: 0.62 });
    }

    // ---- loose locks that break the outline: the ruff behind the cheeks
    const lock = (p, d, o, L, W, w, sk, bend = 0.2) => k.mirror((s, n) => { const m = q => [q[0] * s, q[1], q[2]], i = s > 0 ? 1 : 0; blade(k, [4, 3][lod], m(p), m(d), m(o), L, W, { w: () => (typeof w === 'function' ? w(i) : [[w[i] ?? w, 1]]), skin: sk, bend, rib: 0.35, shape: 0.5 }); });
    if (lod < 2) {
      const face = T => t => ({ region: R.SHELL, s: 0.09 + 0.82 * fade(clamp(T, 0, 1)), ao: mix(0.75, 1, t) }), HD = [head, head];
      for (let j = 0; j < [28, 12][lod]; j++) { const a = (j % 14) / 13, b = j / 14 | 0, q = rr[j + 100], y = mix(0.004, -0.062, a) + 0.004 * q, f = mix(-0.034, 0.006, a) - 0.013 * b - 0.012 * q, x = 0.074 - 0.034 * a * a - 0.003 * b; lock(hd(x, y, f), [0.1 + 0.3 * q, -0.3 - 0.7 * a, 1], [1, 0.1, 0.1], 0.04 + 0.03 * q, [0.0019, 0.0034][lod], HD, face(j % 5 === 1 ? 0.7 : 0.34 + 0.1 * q)); }
    }

    if (lod === 0) thatch(k, headStart, headStop, 3300, 9, limbs, (p, n) => { const f = HC[2] - p[2]; return ss(0.142, 0.125, f) * ss(0.002, 0.008, len(sub([Math.abs(p[0]), p[1], p[2]], EYE)) - ER); }, (p, n, w, q) => { const y = p[1] - HC[1], f = HC[2] - p[2], back = ss(0.04, -0.06, f); return { d: add(norm([p[0], y - 0.01, HC[2] - 0.13 - p[2]].map((e, i) => (i === 2 ? p[2] - HC[2] + 0.13 : e))), [(q(4) - 0.5) * 0.3, (q(5) - 0.5) * 0.3 - 0.35 * back * ss(0.5, -0.2, n[1]), 0]), L: mix(0.0125, 0.026, back) * mix(0.8, 1.4, q(6)), W: mix(0.0009, 0.0016, q(7)) * (1 + 0.5 * back), up: 0.0002 + 0.0008 * q(8), skin: face(faceTone(p, n) + 0.36 * (q(9) - 0.5) + (q(10) < 0.4 ? 0.34 * ss(0.115, 0.075, f) * ss(-0.03, 0, y) : 0)) }; });
    if (lod === 0) thatch(k, jawStart, jawStop, 260, 33, limbs, (p, n) => ss(0.35, 0.1, n[1]), (p, n, w, q) => ({ d: [p[0] * 6, -0.25 + 0.3 * (q(4) - 0.5), 1], L: mix(0.009, 0.018, q(6)), W: mix(0.001, 0.0017, q(7)), up: 0.0005 + 0.001 * q(8), skin: face(mix(0.12, 0.4, ss(0.08, 0.02, HC[2] - p[2])) + 0.3 * (q(9) - 0.5)) }));
    if (lod === 0) thatch(k, lidStart, lidStop, 420, 31, limbs, p => ss(0.006, 0.01, Math.hypot(p[1] - EYE[1], Math.abs(p[0]) - EYE[0])), (p, n, w, q) => ({ d: [p[0] * 4 * q(4), p[1] < EYE[1] ? -1 : 1, 0.3], L: mix(0.007, 0.013, q(6)), W: mix(0.0009, 0.0015, q(7)), up: 0.0004, skin: face((p[1] > EYE[1] + 0.016 ? 0.48 : 0.26) + 0.4 * (q(9) - 0.5)) }));
    // ---- whiskers
    if (lod < 2) k.mirror((s, n) => { const i = s > 0 ? 1 : 0; for (let j = 0; j < [9, 5][lod]; j++) { const row = j % 3, q = rr[j + 60], a = 0.35 + 0.22 * row + 0.3 * q, y = 0.12 - 0.17 * row, L = 0.15 + 0.07 * rr[j + 70], p = dots[Math.min(dots.length - 1, row * 4 + (j / 3 | 0) + 1)], d = norm([C(a) * s, y, S(a) * 0.55 - 0.1]), at = t => add([p[0] * s, p[1], p[2]], [d[0] * L * t, d[1] * L * t - 0.045 * t * t, d[2] * L * t + 0.05 * t * t]); hose(k, [10, 5][lod], 3, u => ({ p: at(u), r: mix(0.00095, 0.0002, u), w: [[B.whisk[i], 1]] }), (p, e, u) => ({ region: R.HORN, s: mix(0.36, 0.8, u), thin: 0.1 })); } });

    for (let i = 0; i < k.x.p.length; i += 3) big(k.x.p, i);
  },
  pose(p, c) {
    const K = p.gt || (p.gt = prep(p)), m = c.m, t = c.t, G = c.gait, M = c.mem, dt = c.dt, sd = c.seed < 0.5 ? -1 : 1, sp = c.speed / c.scale, still = sp < 0.06, run = G.run, z = c.seed * 97;
    // ---- what it is doing. It sits up when something is worth a look, and now and then when nothing is.
    if (!M.leg) { Object.assign(M, { sit: 0, rest: 0, show: 0, feed: 0, k: 0, go: 0, idle: 0, w0: null, leg: G.legs.map(() => ({ at: null, big: 0, p: 0, r: [0, 0, 0], rp: 0 })), was: 0 }); }
    const ease = (k, to, up, dn) => (M[k] += (to - M[k]) * (1 - Math.exp(-dt * (to > M[k] ? up : dn)))), off = q => (still ? q : 0), out = still ? 3.2 : 8;
    M.idle = still && m.alert + m.feed + m.rest + m.show + m.fear < 0.1 ? M.idle + dt : 0; const long = M.idle > 8 + 6 * c.seed && (M.idle * 0.045 + c.seed) % 1 < 0.6, cl = q => ss(0.02, 0.97, q);
    ease('go', sat(sp / 0.5), 9, 7); ease('rest', off(m.rest), 4, out); ease('show', off(m.show), 5, out); ease('feed', off(m.feed), 5, out); ease('sit', still && m.fear < 0.2 && (m.alert > 0.35 || long) ? 1 : 0, 3, out); ease('k', still && (m.fear < 0.2 && (m.alert > 0.35 || long) || Math.max(m.rest, m.show, m.feed) > 0.2) ? 1 : 0, 4, out);
    const go = M.go, walk = go * (1 - run), rest = cl(M.rest), show = cl(M.show) * (1 - rest), feed = cl(M.feed) * (1 - rest) * (1 - show), sit = cl(M.sit) * (1 - rest) * (1 - show) * (1 - feed), stand = 1 - rest - show - feed - sit, fear = m.fear, call = m.call * (1 - rest), alert = m.alert * (1 - rest);
    const br = S(c.clock('a', 1.5 + 2.5 * fear + 2 * run) + z), ph = c.phase, W = 2 * PI, ext = C((ph - 0.85) * W) * run, fly = clamp((ph % 1 - 0.65) / 0.37, 0, 1), air = run * ss(0, 0.42, fly) * ss(1, 0.55, fly), tuck = run * ss(0.16, 0.36, ph % 1) * ss(0.54, 0.38, ph % 1), sway = S(ph * W) * walk, cower = fear * (1 - go);
    G.o.stride = Math.min(mix(0.8 + 0.09 * sp, 1.4 + 0.21 * sp, run), 0.57 / G.duty) / mix(0.75, 1.9, sat(sp / 4)); // never longer than a hand or foot can follow
    // ---- builds: no two are quite the same size anywhere
    const b1 = ss(0.05, 0.95, (c.seed * 17.6) % 1), b2 = (c.seed * 41.7) % 1, b3 = (c.seed * 73.1) % 1, yg = c.young ? 1 : 0, headS = mix(0.94, 1.06, b3) * (1 + 0.24 * yg), earS = headS * mix(0.85, 1.15, b2) * (1 + 0.08 * yg), tailS = mix(1.13, 0.9, b1) * (1 + 0.14 * fear) * (1 - 0.1 * yg), A = p.S; // b1: from long-legged to stocky
    A[K.chest] = mix(0.89, 1.13, b1) * (1 + 0.008 * br); A[K.body] = mix(0.93, 1.08, b1); A[K.loin] = mix(0.89, 1.12, b1) * (1 - 0.006 * br); A[K.hip] = mix(0.9, 1.1, 0.7 * b1 + 0.3 * b2); A[K.head] = A[K.jaw] = headS; for (let i = 0; i < 2; i++) { A[K.ear[i]] = A[K.tip[i]] = earS; A[K.eye[i]] = A[K.lid[i]] = A[K.whisk[i]] = headS; } for (let i = 0; i < 9; i++) A[K.tail[i]] = mix(A[K.hip], tailS, Math.min(1, i / 2)); // no step where it leaves the rump

    // ---- the trunk. Pitches in radians, positive lifts the front.
    const pick = feed > 0.01 ? (t / 3.4 + b1) % 1 : 0, up = ss(0.3, 0.5, pick) * ss(1, 0.86, pick), down = 1 - up; // one meal: reach down, close the hand, lift it, nibble
    const bend = q => q[0] * sit + q[1] * rest + q[2] * show + q[3] * feed, idle = 1 - go;
    const Pb = bend(TR.body) + stand * (0.05 * alert + 0.16 * call - 0.09 * cower + 0.02 * idle * S(t * 0.5 + z)) + 0.2 * run * C((ph - 0.62) * W) - 0.04 * walk, Pc = bend(TR.chest) + stand * 0.05 + 0.16 * ext + 0.02 * br * idle, Pl = bend(TR.loin) - 0.05 * stand - 0.11 * ext, Ph = bend(TR.hip) + 0.12 * stand - 0.2 * ext;
    const curl = rest * sd, lean = idle * stand * 0.02 * S(t * 0.37 + z);
    p.move(K.body, lean + 0.012 * sway, bend(TR.y) - stand * (0.05 + 0.035 * walk + 0.1 * cower) + 0.006 * br * idle + stand * mix(0.025, -0.02, b1) * (1 - 0.5 * run) + 0.14 * air + 0.045 * tuck + 0.008 * walk * S(ph * 2 * W + 0.6), -bend(TR.f) + 0.05 * cower - 0.05 * run * C((ph - 0.4) * W));
    p.turn(K.body, Pb, 0.03 * sway, 0.12 * curl + 0.035 * sway - lean); p.turn(K.chest, Pc, 0.3 * curl + 0.06 * sway, -0.04 * sway); p.turn(K.loin, Pl, -0.3 * curl - 0.08 * sway - c.turn * 0.12 * go, 0.03 * sway); p.turn(K.hip, Ph, -0.3 * curl - 0.05 * sway, -0.06 * sway);

    // ---- neck and head. The neck first undoes what the trunk does, so the head stays level whatever the body is about.
    const wander = idle * (1 - 0.8 * rest) * (1 - feed), yaw = clamp(c.look[0] + wander * (0.5 * dart(t * 0.33, z) * (1 - 0.7 * sat(Math.abs(c.look[0]) * 3))), -1.3, 1.3) * (1 - rest), pit = (c.look[1] + wander * 0.1 * dart(t * 0.41, z + 5)) * (1 - rest) * (1 - 0.7 * feed), tilt = 0.4 * dart(t * 0.45, z + 11) * (0.85 * alert + 0.3 * sit + 0.12 * stand * idle + 0.4 * show) * (1 - 0.6 * go);
    const chew = feed * ss(0.52, 0.6, pick) * ss(0.98, 0.9, pick) * (0.5 + 0.5 * S(t * 17)), Pn = bend(TR.neck) + stand * (0.1 * idle + 0.16 * alert - 0.12 * walk - 0.3 * run + 0.3 * call - 0.3 * cower) - 0.1 * ext, total = Pb + Pc, Px = bend(TR.head) + 0.42 * call - 0.12 * feed * down + 0.1 * feed * up + 0.05 * chew - 0.05 * idle * stand;
    for (let i = 0; i < 3; i++) { p.turn(K.neck[i], 0, yaw * NY[i] + curl * NC[i] + 0.02 * S(t * 0.7 - i) * idle, tilt * 0.12); p.turn(K.neck[i], (Pn - total * 0.62) * NP[i] + pit * 0.12, 0, 0); }
    p.turn(K.head, pit * 0.64, yaw * 0.42 + 0.2 * curl, tilt * 0.64 + 0.25 * curl); p.turn(K.head, Px - total * 0.38 - Pn, 0, 0);
    p.turn(K.jaw, -call * (0.42 + 0.1 * S(t * 23) + 0.08 * S(t * 7)) - 0.16 * chew - 0.1 * fear * (0.6 + 0.4 * S(t * 9)) - 0.06 * show, 0, 0);

    // ---- ears, eyes and quills: how it feels
    const wide = Math.min(0.13 * alert + 0.24 * fear + 0.16 * show + 0.06 * dart(t * 0.8, z + 3) - 0.16 * call - 0.8 * rest - 0.12 * feed * up, 0.3 - 1.1 * c.wink), back = 0.24 * run * (1 - fear) + 0.95 * fear + 0.05 * call + 0.35 * rest, hear = (1 - fear) * (1 - 0.5 * run) * (1 - 0.7 * alert), ey = clamp(c.look[0] * (1 - rest) - yaw, -0.3, 0.3) + 0.12 * dart(t * 0.9, z + 7) * (1 - rest), ez = 0.06 * dart(t * 0.8, z + 9) + 0.12 * c.look[1];
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, w = hear * (0.28 * dart(t * 0.4 + i * 0.5, z + 20 * i + 13) + 0.75 * sat(dart(t * 0.7, z + 21 * i + 5) * 5 - 3.6)), f = 0.03 * S(t * 31 + i) * ss(0.93, 1, S(t * 0.9 + z + i * 2)); // each ear follows sounds of its own, and flicks
      p.turn(K.ear[i], 0.95 * back - 0.14 * alert - 0.1 * show + f * 6, s * (0.35 * alert * (1 - fear) - w - 0.8 * back), s * (-0.3 * back - 0.1 * w - 0.12 * rest + 0.06 * alert)); p.turn(K.tip[i], 0.2 * back - 0.06 * alert, 0, s * -0.12 * w);
      p.turn(K.lid[i], EX[0] * wide, s * EX[1] * wide, s * EX[2] * wide); p.turn(K.eye[i], ez, ey + s * 0.18, 0); A[K.eye[i]] *= 1 + 0.05 * sat(alert + fear + show); p.turn(K.whisk[i], 0.1 * chew - 0.15 * fear, s * (0.35 * fear + 0.2 * run - 0.25 * alert - 0.08 * S(t * 11) * ss(0.7, 1, S(t * 0.6 + z))), s * 0.1 * alert);
    }
    const bristle = 0.12 * alert + 0.45 * fear + 0.62 * show + 0.25 * call - 0.12 * run; for (let i = 0; i < 7; i++) { p.turn(K.quill[i], -bristle * (0.8 + 0.2 * S(t * 3 - i)) - 0.05 * br - 0.06 * walk * S(ph * 2 * W - i * 0.9), 0, 0); A[K.quill[i]] = mix(0.86, 1.16, b3) * (1 + 0.12 * sat(bristle)); }

    // ---- tail. Its line is drawn in the open air, height and heading of every joint, whatever the hips are doing.
    let a0 = Pb + Pl + Ph, h0 = -0.6 * curl; const nb = 1 - sit - rest, flick = 0.35 * dart(t * 1.3, z + 31);
    for (let i = 0; i < 9; i++) {
      const e = (TL.stand[i] * stand * (1 - run) * (1 - call) + TL.run[i] * run + TL.sit[i] * sit + TL.rest[i] * rest + TL.feed[i] * feed + TL.high[i] * (show + stand * (1 - run) * call)) * (1 - cower) + TL.low[i] * cower + nb * ((0.05 + 0.1 * walk) * S(t * 0.8 - i * 0.55 + z) + 0.22 * run * S((ph - i * 0.085) * W)) + (i > 6 ? sit * (0.25 + 0.3 * flick) : 0) + 0.1 * alert * stand, q = i / 8;
      const h = sd * (TL.sitY[i] * sit + TL.restY[i] * rest) + nb * ((0.3 + 0.2 * show) * q * S(t * 0.75 - i * 0.45 + z * 2) + 0.3 * q * flick * q + 0.22 * walk * S(ph * W - i * 0.6) + c.turn * 0.35 * q * go), a = TL.stand[i] - e;
      p.turn(K.tail[i], a, 0, 0); p.turn(K.tail[i], 0, h - h0, 0); p.turn(K.tail[i], -a0, 0, 0); a0 = a; h0 = h;
    }

    // ---- limbs. While it stands about, hands and feet are set down one after another where the pose wants them. On the move the stride has them.
    const held = still && M.k > 0.004, hand = b2 < 0.5 ? 0 : 1; // left- or right-handed
    if (still && M.go < 0.01) c.phase = hand ? 0.37 : 0.87; // it always sets off with a hand, while the hind legs unfold
    if (!held) M.w0 = null; else if (!M.w0) M.w0 = G.legs.map(l => { const w = l.sw > 0 ? c.ground(l.now) : l.w; return w.slice(); });
    if (still && !held) for (let i = 0; i < 4; i++) { const l = G.legs[i], w = c.local(l.w), q = c.ground(c.world([l.tip[0], 0, l.tip[2]])), e = Math.hypot(w[0] - l.tip[0], w[2] - l.tip[2]); if (l.sw === 0 && e > (G.legs[(i + 2) % 4].sw === 0 ? 0.2 : 0.3)) { l.from = l.w; l.to = q; l.sw = 0.001; l.now = l.w; } } // gathers itself quickly after a sudden stop
    for (let i = 0; i < 4; i++) {
      const l = G.legs[i], fore = i % 2 === 0, r = i > 1 ? 1 : 0, s = r ? 1 : -1, T = fore ? FP : HP, q0 = (ph + mix(l.phase, l.runPhase, G.gallop)) % 1, q = l.sw === 0 && l.done && q0 > G.duty ? 0 : q0 /* landed a moment early */, busy = fore && r === hand, L = l.tip; let lift = L[1], pitch, spread = 0, grip = 0; const mine = M.leg[i], o = K.limb[i];
      if (held) {
        const d = 0.09 * ((i * 3 + r) % 4), e = x => ss(d, 0.62 + d, x), n0 = 1 / (M.sit + M.rest + M.show + M.feed + 1e-9), k = e(M.k), vs = e(M.sit * n0), vr = e(M.rest * n0), vh = e(M.show * n0), vf = e(M.feed * n0), n = 1 / Math.max(1e-6, vs + vr + vh + vf), es = vs * n, er = vr * n, eh = vh * n, ef = vf * n, wv = (a, b, g, h) => a * es + b * er + g * eh + h * ef, swap = 4 * (es * (er + eh + ef) + er * (eh + ef) + eh * ef);
        const reach = busy ? 1 : 0, paw = busy ? es * k * ss(0.5, 0.85, S(t * 0.85 + z)) : 0, x = wv(T.sit[0], T.rest[0], T.show[0], T.feed[0]) * s + 0.05 * paw * s + curl * T.rest[4] * er, y = 0.35 * paw + wv(T.sit[1], T.rest[1], (T.show[1] + (fore ? 0.05 * S(t * 2.6 + r * 1.9) : 0)) * eh * k, T.feed[1] + reach * mix(0.012 * S(t * 9) * ss(0.12, 0.2, pick) * down, 0.4 + 0.01 * chew, up)), f = 0.02 * paw + wv(T.sit[2], T.rest[2], T.show[2] + (fore ? 0.03 * S(t * 2.1 + r * 2.3) + 0.3 * S(PI * eh * k) : 0), T.feed[2] + reach * mix(0.13, 0.235, up)); pitch = wv(T.sit[3], T.rest[3], T.show[3] + (fore ? 0.15 * S(t * 3.1 + r) : 0), T.feed[3] + reach * mix(0.25, 0.95, up));
        pitch += 0.85 * paw; // sitting up, it lifts a hand now and then, fingers stirring, as if to try the air
        const g1 = c.ground(c.world([mix(x, x - s * 0.035, reach * ef * up), 0, -f])), g0 = M.w0[i]; l.w = [mix(g0[0], g1[0], k), mix(g0[1], g1[1], k), mix(g0[2], g1[2], k)]; l.sw = 0; lift += y * k + 0.07 * S(PI * k) * (k < 0.999 ? 1 : 0) + 0.06 * Math.min(1, swap) * k; if (fore) lift = Math.min(lift, Math.max(L[1], p.P[o.up][1] - 0.08) + 1 - sat(eh * 8)); /* hands go up no faster than the shoulders */ l.now = l.w; pitch *= k; spread = fore ? 0.3 * eh + reach * ef * 0.22 * ss(0.36, 0.2, pick) - 0.1 * er : 0; grip = fore ? paw * (0.3 + 0.25 * S(t * 4.5)) + reach * ef * 0.75 * ss(0.22, 0.36, pick) * ss(1, 0.9, pick) - 0.12 * eh * (1 + S(t * 5 + r)) + 0.15 * er : 0;
      } else {
        const push = (fore ? 0.62 : 0.72) * go, sw = l.sw > 0 ? l.sw : 0; pitch = sw ? push * (1 - ss(0.1, 0.75, sw)) + (fore ? 0.75 : 0.5) * S(PI * Math.min(1, sw * 1.2)) * (0.45 + 0.55 * go) - (fore ? 0.45 : 0.15) * run * S(PI * sat((sw - 0.45) / 0.55)) : push * ss(G.duty * 0.5, G.duty, q) * go;
        if (sw && (!mine.s || sw < mine.s)) mine.f0 = c.local(l.from);
        if (sw && !fore && run > 0.001) { // On the run the hind legs trail with the soles up while it flies, and swing through late and low. Their path is drawn beside the body.
          const F0 = mine.f0, reach = G.o.stride * mix(0.75, 1.9, sat(sp / 4)), e = ss(0.32, 0.97, sw), u = 1 - sw, k = (1 - G.duty) * reach, y0 = c.local(l.from)[1], y1 = c.local(l.to)[1];
          l.now = mix3(l.now, c.world([mix(F0[0], L[0], e), mix(y0, y1, sw) + 0.25 * S(PI * Math.pow(sw, 0.62)) + 0.1 * air, mix(F0[2] + 0.1 * ss(0, 0.3, sw), L[2] - G.duty * reach * 0.5, e) + k * (sw * Math.exp(-sw * 8) - u * Math.exp(-u * 16))]), run); pitch = mix(pitch, mix(push, 1.85, ss(0, 0.2, sw)) * ss(0.75, 0.36, sw) + 0.3 * ss(0.4, 0.7, sw) * u, run);
        }
        mine.s = sw;
        if (sw) { const late = S(PI * sat(sw * 1.05)); lift += run * (fore ? 0.1 * S(PI * Math.pow(sw, 2.2)) : 0); spread = fore ? 0.3 * run * ss(0.35, 0.75, sw) + 0.1 * late * walk : 0; grip = fore ? 0.5 * S(PI * sat(sw * 1.7)) - 0.25 * run * ss(0.5, 0.8, sw) * ss(1, 0.9, sw) : 0; }
      }
      // Whatever makes a hand or foot jump, setting off or stopping short, is spread over the next few steps of time.
      l.now = mad(l.now, c.up, lift * c.scale); const at = c.local(l.now), nw = at.slice(), old = mine.at; if (old && (M.was !== (held ? 1 : 0) || (!held && Math.hypot(at[0] - old[0], at[1] - old[1], at[2] - old[2]) > 0.08 + sp * dt * 4))) { for (let q = 0; q < 3; q++) mine.r[q] += old[q] - at[q]; mine.rp += mine.p - pitch; mine.big = Math.hypot(mine.r[0], mine.r[2]); } mine.at = nw; mine.p = pitch;
      const die = Math.exp(-dt * 10); mine.rp *= die; let rest2 = 0; for (let q = 0; q < 3; q++) { mine.r[q] *= die; at[q] += mine.r[q]; rest2 += mine.r[q] ** 2; } if (rest2 > 1e-6) { const x = sat(Math.hypot(mine.r[0], mine.r[2]) / Math.max(1e-3, mine.big)); at[1] = Math.max(at[1], Math.min(nw[1], L[1])) + Math.min(0.06, 0.5 * mine.big) * 4 * x * (1 - x); l.now = c.world(at); } pitch += mine.rp;
      l.pitch = pitch; const flat = l.sw > 0 ? 0.35 + 0.65 * ss(0.75, 1, l.sw) : 1;
      // knees point ahead of the line from hip to heel and elbows behind the line from shoulder to wrist, however the limb is turned
      {
        const A = p.P[o.up], q = o.ankle, d = norm([at[0] + q[0] - A[0], at[1] + q[1] * C(pitch) + q[2] * S(pitch) - A[1], at[2] + q[2] * C(pitch) - q[1] * S(pitch) - A[2]]), e = fore ? -1 : 1, flatly = v => norm(mad(v, d, -dot(v, d)));
        const T = flatly(mix3([s * (fore ? 0.2 + 0.3 * show : 0.3 - 0.15 * run + 0.15 * sit + 0.1 * feed), -d[2] * e + (fore ? 0 : 0.35 * sit), d[1] * e], [s * (fore ? 0.35 : 0.6), fore ? 0.45 : 0.25, -e], rest)), k = flatly(mine.k || T), a = Math.atan2(dot(d, cross(k, T)), dot(k, T)) * (1 - Math.exp(-dt * 18)), w = clamp(a, -14 * dt, 14 * dt); mine.k = add(mul(k, C(w)), mul(cross(d, k), S(w))); l.pole = mad(mine.k, d, 3 * dot(d, o.bend)); // never flips over; the last part keeps the skin from twisting round a limb that is swung far
      }
      const droop = Math.asin(sat((at[1] - 0.022) / (fore ? 0.19 : 0.14))) + 0.02; // fingers and toes hang no lower than the ground
      if (fore) {
        const dz = clamp((at[2] - L[2]) * 0.22, -0.075, 0.075) * (1 - sit - rest), load = l.sw > 0 ? -0.012 * S(PI * l.sw) : 0.02 * S(PI * sat(q / G.duty)) * go; p.move(o.blade, -s * 0.018 * sit, load - 0.05 * sit, dz + 0.02 * sit); p.turn(o.blade, dz * -2.2, 0, 0); // the shoulder blade glides after the hand
        for (let j = 0; j < 5; j++) p.turn(o.f[j], pitch - Math.min(droop, pitch * (1 - flat * sat(1 - show * 0.85 - feed * (busy ? 0.8 * up : 0))) + grip * (j === 4 ? 0.7 : 1 + 0.12 * j)), -s * (SPR[j] * spread) * (j === 4 ? 1 : 1), 0);
      } else p.turn(o.toes, pitch - Math.min(droop, pitch * (1 - flat * (1 - 0.8 * run))), 0, 0);
    }
    M.was = held ? 1 : 0;
  }
};
// Poses of the trunk: [sitting up, asleep, rearing up in greeting, feeding]. y and f move the root up and forward; neck and head are where they point.
const TR = { y: [-0.258, -0.54, 0.15, -0.29], f: [0.02, 0.02, -0.04, -0.02], body: [0.9, 0.2, 1.08, 0.3], chest: [0.15, -0.1, 0.16, 0.08], loin: [0, 0, 0.05, 0.1], hip: [-0.2, -0.12, -0.12, -0.05], neck: [0.16, -1.2, 0.42, -1.05], head: [0.02, 0.02, 0.03, -0.4] };
const NY = [0.14, 0.2, 0.24], NC = [0.2, 0.25, 0.25], NP = [0.26, 0.34, 0.4], SPR = [-0.95, -0.3, 0.45, 1.25, -1.3];
// Where hands and feet go: [right, up, forward, pitch, sideways when curled]
const FP = { sit: [0.08, 0, 0.335, 0], rest: [0.085, 0, 0.53, -0.5, -0.05], show: [0.17, 0.96, 0.36, -1.05], feed: [0.1, 0, 0.3, 0] }, HP = { sit: [0.15, 0, 0.19, -1.18], rest: [0.17, 0, -0.1, -1.24, -0.03], show: [0.14, 0, 0.04, -0.28], feed: [0.15, 0, 0.04, -0.95] };
const el = TP.slice(1).map(([f, y], i) => Math.atan2(y - TP[i][1], TP[i][0] - f)); // how steeply each part of the tail rises at rest
const TL = { stand: el, run: [0.3, 0.75, 0.75, 0.3, -0.15, -0.5, -0.5, -0.1, 0.6], sit: [-0.55, -0.08, 0, 0, 0.02, 0.2, 0.6, 1.0, 1.15], sitY: [0.35, 0.8, 1.4, 2.0, 2.5, 2.85, 3.1, 3.3, 3.5], rest: [-0.35, -0.1, 0, 0, 0, 0, 0, 0, 0], restY: [-1.0, -1.7, -2.3, -2.75, -3.0, -3.1, -3.2, -3.4, -3.8], feed: [-0.12, 0, 0.02, 0.03, 0.05, 0.1, 0.25, 0.45, 0.6], high: [0.6, 1.0, 1.25, 1.4, 1.45, 1.3, 0.8, 0, -0.8], low: [-0.7, -0.75, -0.45, -0.1, 0, 0, 0, 0.05, 0.1] };
// Holds a value for a while, then darts to another: how small animals look about. From -1 to 1.
const dart = (t, s) => { const i = Math.floor(t), f = ss(0, 0.2, t - i), a = hs(i - 1, s | 0, 3), b = hs(i, s | 0, 3); return (a + (b - a) * f) * 2 - 1; };
// Which way a limb bends at rest.
const bent = (p, [a, b, c]) => { const A = p.b[a].at, d = norm(sub(p.b[c].at, A)), q = sub(p.b[b].at, A); return norm(mad(q, d, -dot(q, d))); };
function prep(p) { const id = n => p.id(n), two = n => [id(n + 'L'), id(n + 'R')], row = (n, k) => Array.from({ length: k }, (_, i) => id(n + i)); return { body: id('body'), chest: id('chest'), loin: id('loin'), hip: id('hip'), head: id('head'), jaw: id('jaw'), neck: row('neck', 3), tail: row('tail', 9), quill: row('quill', 7), ear: two('ear'), tip: two('tip'), eye: two('eye'), lid: two('lid'), whisk: two('whisk'), limb: ['L', 'L', 'R', 'R'].map((n, i) => ({ up: id((i % 2 ? 'thigh' : 'arm') + n), ankle: sub(p.b[id((i % 2 ? 'meta' : 'hand') + n)].at, i % 2 ? [n === 'L' ? -HIND[3][0] : HIND[3][0], HIND[3][1], HIND[3][2]] : [n === 'L' ? -FORE[3][0] - OUT : FORE[3][0] + OUT, FORE[3][1], FORE[3][2]]), bend: bent(p, (i % 2 ? ['thigh', 'shank', 'meta'] : ['arm', 'fore', 'hand']).map(q => id(q + n))), blade: id('blade' + n), toes: id('toes' + n), f: [0, 1, 2, 3, 4].map(j => id('f' + j + n)) })) }; }
