// Veil strider: a very tall, slow grazer that sails. The whole animal is one crescent slung between four long reeds. One arm of the
// crescent is the neck, with a hanging bell for a head. The other is a living mast, and between mast and back hangs a lantern of ribbed
// membrane, open to the front, that fills with wind and holds light at night. The same membrane runs on up the nape as a low frill, hangs
// from the chin as a curtain of silks and folds against each thigh as a vane. Frightened, it claps the sail shut and throws the vanes open.
// The sail is strung between mast and back only, so the neck is free and nothing can tear. Its two walls hang on bones of their own, so
// they can fill, spill and clap together. Asleep, the reeds fold under the belly and the sail lies shut along the ground behind.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
import { rotVec, vec } from '../rig.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, NECK = 200, MAST = 201, WALL = 5, PEAK = 0.4, bump = (x, w) => Math.exp(-(x / w) * (x / w));
const ang = (a, b) => Math.atan2(b[1] - a[1], a[2] - b[2]) / DEG;

// Nearest place on a polyline: [index-based position 0..1, distance].
const onLine = (L, p) => { let bd = 1e9, bt = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z), 0, 1), d = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t); if (d < bd) { bd = d; bt = (i + t) / (L.length - 1); } } return [bt, bd]; };
// Turns one sculpture into skin at its own resolution. rig[id] spreads a made-up bone smoothly along a run of real ones.
// Returns the range of indices it wrote, so that threads can be laid on it afterwards.
function grow(k, F, h, o) {
  if (k.dry) return [0, 0]; const m = polygonize(F, h * (o.steps || [1, 2.05, 3.9])[k.lod], null), P = m.pos, N = m.nor, x = k.x, at = new Int32Array(m.n).fill(-1), ok = new Uint8Array(m.n), i0 = x.i.length;
  for (let i = 0; i < m.n; i++) ok[i] = !o.keep || o.keep(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
  const put = i => {
    if (at[i] >= 0) return at[i]; const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], W = new Map(), a = (b, w) => W.set(b, (W.get(b) || 0) + w);
    for (let q = 0; q < 4; q++) { const w = m.bw[i * 4 + q], b = m.bi[i * 4 + q]; if (w <= 0) continue; const g = o.rig && o.rig[b]; if (g) for (const [c, v] of k.along(g.ids, onLine(g.line, p)[0])) a(c, v * w); else a(b, w); }
    return (at[i] = k.vtx(p, n, [...W], { region: m.at[i * 5], s: m.at[i * 5 + 1], thin: 0, ...o.paint(p, n), ao: m.ao[i] * (o.shade ? o.shade(p) : 1) }));
  };
  for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (ok[a] || ok[b] || ok[c]) x.i.push(put(a), put(b), put(c)); } return [i0, x.i.length];
}
// Where a line from o (inside) along d leaves the skin written in that range: the point and the weights of the skin there.
function land(k, [i0, i1], o, d) {
  const { p: P, i: I, bi, bw } = k.x; let bt = 1e9, bi0 = -1, bu = 0, bv = 0;
  for (let t = i0; t < i1; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ex = P[b] - ax, ey = P[b + 1] - ay, ez = P[b + 2] - az, fx = P[c] - ax, fy = P[c + 1] - ay, fz = P[c + 2] - az, hx = d[1] * fz - d[2] * fy, hy = d[2] * fx - d[0] * fz, hz = d[0] * fy - d[1] * fx, q = ex * hx + ey * hy + ez * hz; if (q > -1e-12 && q < 1e-12) continue; const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * hx + sy * hy + sz * hz) / q; if (u < 0 || u > 1) continue; const gx = sy * ez - sz * ey, gy = sz * ex - sx * ez, gz = sx * ey - sy * ex, v = (d[0] * gx + d[1] * gy + d[2] * gz) / q; if (v < 0 || u + v > 1) continue; const s = (fx * gx + fy * gy + fz * gz) / q; if (s > 1e-4 && s < bt) { bt = s; bi0 = t; bu = u; bv = v; } }
  if (bi0 < 0) return null; const W = new Map(); [[I[bi0], 1 - bu - bv], [I[bi0 + 1], bu], [I[bi0 + 2], bv]].forEach(([v, q]) => { for (let j = 0; j < 4; j++) if (bw[v * 4 + j] > 0) W.set(bi[v * 4 + j], (W.get(bi[v * 4 + j]) || 0) + bw[v * 4 + j] * q); }); return { p: mad(o, d, bt), w: [...W] };
}
// Membrane: like kit.sheet, but veins run from edge to edge (v) and the weights are ours.
function veil(k, nu, nv, f, o = {}) {
  if (k.dry) return; const U = k.seg(nu), V = k.seg(nv), st = k.x.p.length / 3, e = 0.004;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const u = i / U, v = j / V, q = f(u, v), a = f(Math.min(1, u + e), v).p, b = f(Math.max(0, u - e), v).p, c = f(u, Math.min(1, v + e)).p, d = f(u, Math.max(0, v - e)).p, n = cross(sub(a, b), sub(c, d)); if (o.from && dot(n, sub(q.p, o.from)) < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } k.vtx(q.p, len(n) < 1e-9 ? [1, 0, 0] : norm(n), q.w, { region: R.FIN, thin: 0.95, u: v, v: u, s: u, ...o, ...q }); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = st + i * (V + 1) + j; k.x.i.push(a, a + V + 1, a + V + 2, a, a + V + 2, a + 1); }
}
// A ray that rides in a membrane: same shape function, same weights, so the two can never part.
function ray(k, n, f, rad, o) {
  if (k.dry) return; const N = o.exact || k.seg(n), G = o.sides ? Math.max(o.least || 3, k.seg(o.sides)) : k.lod ? 4 : 6, st = k.x.p.length / 3; let ref = [1, 0, 0];
  for (let i = 0; i <= N; i++) { const t = i / N, q = f(t), T = norm(sub(f(Math.min(1, t + 0.02)).p, f(Math.max(0, t - 0.02)).p)); ref = norm(mad(ref, T, -dot(ref, T))); const b = cross(T, ref); for (let j = 0; j <= G; j++) { const a = j / G * PI * 2, d = add(mul(ref, C(a)), mul(b, S(a))), x = o.thinX || 1, p = mad(q.p, [d[0] * x, d[1], d[2]], rad(t)), m = x === 1 ? d : norm([d[0] / x, d[1], d[2]]); k.vtx(p, m, q.w, { ...o, s: q.s ?? t, glow: o.glow ? o.glow(t) : 0, u: t, ...(o.paint ? o.paint(p, m) : 0) }); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}
// A thread of light laid along points that already lie on the skin. It is rounded where it bends, swells from nothing and dies away again.
function thread(k, H, r0, o = {}) {
  const share = (A, B, e) => { if (e < 0.01) return A; if (e > 0.99) return B; const W = new Map(), put = (L, m) => (Array.isArray(L) ? L : [[L, 1]]).forEach(([b, w]) => W.set(b, (W.get(b) || 0) + w * m)); put(A, 1 - e); put(B, e); return [...W]; };
  H = H.filter(Boolean); if (H.length < 4) return; const n = H.length - 1, N = o.fine ? n * 2 : n, P = i => H[clamp(i, 0, n)].p; for (let q = 0; q < (o.ease || 0); q++) H = H.map((h, i) => (i && i < n ? { p: [0, 1, 2].map(a => (P(i - 1)[a] + 2 * h.p[a] + P(i + 1)[a]) / 4), w: share(share(H[i - 1].w, H[i + 1].w, 0.5), h.w, 0.5) } : h));
  const curve = (i, e) => { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return [0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * e + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * e * e + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * e * e * e)); };
  ray(k, N, t => { const g = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(g)); return { p: curve(i, g - i), w: share(H[i].w, H[i + 1].w, g - i), s: mix(...(o.s || [0, 1]), t) }; }, t => r0 * Math.pow(S(PI * clamp(t, 0.02, 0.98)), 0.7) + 0.0008, { region: R.GLOW, exact: N, sides: 4, glow: t => (o.glow ?? 0.7) * Math.pow(S(PI * clamp(t, 0, 1)), 0.8) });
}
// One bone of a limb as a surface of revolution with muscle on it: from a to b, front is the way the joint points. rad(y, w) is the radius
// at y metres along and angle w round from the front. Both ends close in a dome, so neighbours turn against each other like ball joints.
function shaft(k, a, b, front, Y, rad, w, paint, o = {}) {
  const L = len(sub(b, a)), D = norm(sub(b, a)), F = norm(mad(front, D, -dot(front, D))), Q = cross(D, F), W = (o.ring || RING)[k.lod], at = (y, g) => { let c = 1, z = y; if (y > L || (y < 0 && !o.open)) { const q = y > L ? L : 0, r = rad(q, g), e = clamp((y - q) / r, -1, 1); c = Math.sqrt(1 - e * e); z = q + e * r; } return mad(mad(a, D, z), add(mul(F, C(g)), mul(Q, S(g))), rad(clamp(y, o.open ? -1 : 0, L), g) * c); };
  if (k.dry) return at; const st = k.x.p.length / 3, n = W.length; for (const y of Y[k.lod]) for (let j = 0; j <= n; j++) { const g = W[j % n], p = at(y, g), c = mad(a, D, clamp(y, o.open ? -1 : 0, L)), e = 0.003, t = sub(at(y + e, g), at(y - e, g)), s = sub(at(y, g + 0.05), at(y, g - 0.05)); let m = cross(s, t); if (len(m) < 1e-10) m = sub(p, c); if (dot(m, sub(p, c)) < 0) m = mul(m, -1); k.vtx(p, norm(m), typeof w === 'function' ? w(y, g) : w, { region: R.BODY, ao: 0.97, thin: 0, glow: 0, ...paint(p) }); }
  for (let i = 0; i < Y[k.lod].length - 1; i++) for (let j = 0; j < n; j++) { const q = st + i * (n + 1) + j; k.x.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } return at;
}
// Rings are finer at the front (shin, knee cap) and at the back, where the tendon stands out.
const RING = [[0, 0.32, 0.75, 1.3, 1.85, 2.3, 2.6, 2.88, PI, 3.4, 3.68, 3.98, 4.43, 4.98, 5.53, 5.96], [0, 0.8, 1.6, 2.5, PI, 3.78, 4.68, 5.48], [0, 1.25, 2.5, 3.77, 5.03]];
const wrap = (g, c) => { let d = (g - c) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };

export default {
  id: 'strider', name: 'Veil strider', kind: 'walker', height: 6.2, headSize: 0.95, head: 'head', size: [0.88, 1.14], young: 0.42, herd: [3, 7], walk: 1.25, run: 6.6, voice: 'flute', studioPal: 'verdant', biomes: ['verdant', 'archipelago', 'lumen'], lookLimit: [1.3, 0.6],
  gait: { stride: 2.5, duty: 0.7, lift: 0.4, runDuty: 0.44, runSpeed: 6.4, bounce: 0.03 },
  build(k, r, P) {
    const tall = r.range(0.95, 1.06), bow = r.range(0.9, 1.12), crook = r.range(0.94, 1.06), cells = r.int(8, 10), warm = r(), ruff = r.int(7, 10);
    // colour: a wine-dark cloak over pale rose sand, and a sail lit like stained glass
    const hot = P.glow ? P.leaf[2] : P.leaf[1], cream = mul(mix3(mix3(P.sand, [1, 0.9, 0.8], 0.25), hot, 0.3), 0.92), cloak = mul(mix3(mix3(hot, P.leaf[0], P.glow ? 0.6 : 0.1), P.soil, 0.42), 0.34), face = mix3(mix3(P.sand, [1, 0.92, 0.82], 0.35), hot, 0.12), lit = P.glow || mix3(P.leaf[2], [1, 0.92, 0.7], 0.4), sail = mix3(P.leaf[2], P.leaf[1], 0.15 + 0.35 * warm);
    k.skin(R.BODY, { a: cream, b: cloak, c: face, pattern: PATTERN.FADE, scale: 2.4, sharp: 0, rough: 0.56, bump: BUMP.WRINKLES, bumpScale: 38, bumpAmt: 0.26, counter: 0.55, glow: lit, glowAmt: 1.6, pulse: PULSE.WAVE, pulseSpeed: 0.22, pulseFreq: 1.6, irid: 0.05 });
    k.skin(R.FIN, { a: sail, b: mul(mix3(P.leaf[1], cloak, 0.35), 0.8), c: mix3(sail, [1, 1, 1], 0.2), pattern: PATTERN.VEINS, scale: 11, sharp: 0.7, rough: 0.42, thin: 0.95, counter: 0, glow: P.glow ? mix3(P.leaf[2], P.leaf[0], 0.45) : mul(mix3(P.leaf[2], P.leaf[1], 0.35), 1.1), glowAmt: 1.1, pulse: PULSE.WAVE, pulseSpeed: 0.3, pulseFreq: 1.2, irid: 0.12 });
    const glass = { ...k.skins[R.FIN] }, tint = (a, b, m) => ({ ...glass, a, b, glow: mix3(glass.glow, a, m) }); k.skin(R.SHELL, tint(mix3(P.leaf[1], sail, 0.35), mul(mix3(P.leaf[1], cloak, 0.6), 0.7), 0.3)).skin(R.CREST, tint(mix3(P.leaf[2], face, 0.07), mix3(P.leaf[1], sail, 0.2), 0.3)).skin(R.BELLY, { ...k.skins[R.BODY], a: face, c: mix3(face, hot, 0.12) });
    k.skin(R.HORN, { a: mul(cloak, 0.75), b: mul(cloak, 0.45), c: cream, rough: 0.38, counter: 0, glow: lit, glowAmt: 2.2, pulse: PULSE.WAVE, pulseSpeed: 0.3, pulseFreq: 1.4 });
    k.skin(R.GLOW, { ...k.skins[R.HORN], a: mix3(lit, cream, 0.3), b: mix3(lit, sail, 0.4), rough: 0.42 });
    const lo = Math.min(...P.leaf[2]) * 0.8, vivid = P.leaf[2].map(v => (v - lo) / (Math.max(...P.leaf[2]) - lo)); k.skin(R.EYE, { pupil: 1.16, a: mul(cloak, 0.12), b: mul(mix3(vivid, [1, 0.52, 0.14], 0.78), 0.28), c: mul(cloak, 0.25), glow: mix3(lit, sail, 0.5), glowAmt: 0.035, pattern: 0 });

    // ---- bones
    const body = k.bone('body', null, [0, 2.95, 0.02]), hip = k.bone('hip', body, [0, 3.0, 0.34]), chest = k.bone('chest', body, [0, 3.0, -0.3]), RY = 3.14, RF = -0.6, RB = 0.6;
    const np = [[0, 0, 0], [0, 0.45, -0.37], [0, 0.96, -0.57], [0, 1.45, -0.74], [0, 1.74, -1.11], [0, 1.6, -1.57], [0, 1.2, -1.8]].map(p => [0, RY + p[1] * tall, RF + p[2] * crook]);
    const neck = k.spine('neck', chest, np), H = np[6], ha = -76, f = [0, S(ha * DEG), -C(ha * DEG)], up = [0, C(ha * DEG), S(ha * DEG)], Z = 1.42, hd = (x, y, z) => [x * Z, H[1] + (up[1] * y + f[1] * z) * Z, H[2] + (up[2] * y + f[2] * z) * Z];
    const head = k.bone('head', neck[5], H), jaw = k.bone('jaw', head, hd(0, -0.03, 0.36));
    const mp = [[0, 0, 0], [0, 0.32, 0.44], [0, 0.84, 0.78], [0, 1.46, 0.92], [0, 2.08, 0.84], [0, 2.63, 0.54], [0, 3.0, 0.06], [0, 3.1, -0.49]].map(p => [0, RY + p[1] * tall, RB + p[2] * bow]), mast = k.spine('mast', hip, mp);
    const NS = 22, MN = 30, neckR = t => 0.09 + 0.2 * Math.pow(1 - t, 1.9), nl = k.smooth(np, np.map(() => 1), NS).map(q => q.p), mlS = k.smooth(mp, [0.225, 0.145, 0.106, 0.082, 0.063, 0.047, 0.036, 0.026], MN), ml = mlS.map(q => q.p);
    const at = (L, t) => { const g = clamp(t, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(g)); return mix3(L[i], L[i + 1], g - i); }, along = (L, t) => norm(sub(at(L, t + 0.03), at(L, t - 0.03))), onMast = t => at(ml, t), radM = t => { const g = clamp(t, 0, 1) * MN, i = Math.min(MN - 1, Math.floor(g)); return mix(mlS[i].r, mlS[i + 1].r, g - i); };

    // ---- the lantern's shape: two walls strung like a harp from the mast to either side of the back, swelling apart into a hollow sail
    const ridge = (u, s) => { const z = mix(RB - 0.02, -0.44, u); return [s * (0.05 + 0.09 * S(PI * Math.min(1, 0.15 + u))), 3.2 + 0.52 * (z - 0.1) ** 2, z]; }, fill = v => { const t = clamp((v - PEAK) / (1 - PEAK), 0, 1); return Math.pow(S(PI / 2 * Math.min(1, v / PEAK)), 0.9) * mix(1 - t, 0.5 + 0.5 * C(PI * t), 0.8); }, swell = u => 0.185 * len(sub(onMast(0.05 + 0.95 * u), ridge(u, 0)));
    const walls = [-1, 1].map(s => Array.from({ length: WALL }, (_, i) => { const u = (i + 0.5) / WALL, q = mix3(onMast(0.05 + 0.95 * u), ridge(u, s), PEAK); q[0] = s * swell(u); return k.bone('wall' + (s < 0 ? 'L' : 'R') + i, mast[Math.min(6, Math.floor((0.05 + 0.95 * u) * 7))], q); }));

    // ---- trunk, neck root, mast root and thighs in one piece: a deep chest, a tucked waist, a haunch over every leg
    const B = new Flesh(), rig = { [NECK]: { ids: neck, line: nl }, [MAST]: { ids: mast, line: ml } }, legs = [], T = { soft: 0.14 };
    B.cone([0, 3.1, -0.54], [0, 2.99, -0.14], 0.27, 0.3, { ...T, bone: [chest, body], k: 0.3, sq: [0.84, 1, 1] }).cone([0, 2.99, -0.14], [0, 3.05, 0.26], 0.3, 0.235, { ...T, bone: [body, hip], k: 0.3, sq: [0.84, 1, 1] }).cone([0, 3.05, 0.26], [0, 3.11, 0.56], 0.235, 0.225, { ...T, bone: hip, k: 0.26, sq: [0.9, 1, 1] }).ball([0, 2.79, -0.2], [0.14, 0.25, 0.42], { ...T, bone: body, k: 0.2 });
    for (let i = 0; i < 12; i += 2) B.cone(nl[i], nl[i + 2], neckR(i / NS), neckR((i + 2) / NS), { bone: NECK, k: Math.max(0.01, 0.25 - 0.035 * i), sq: [0.8, 1, 1], soft: Math.max(0.06, 0.1 - 0.008 * i) });
    for (let i = 0; i < 10; i += 2) B.cone(mlS[i].p, mlS[i + 2].p, mlS[i].r, mlS[i + 2].r * (i > 7 ? 0.6 : 1), { bone: MAST, k: Math.max(0.01, 0.25 - 0.035 * i), soft: 0.05 });
    k.mirror((s, n) => {
      const FR = [[s * 0.19, 2.96, -0.38], [s * 0.58, 1.88, -0.9], [s * 0.44, 0.66, -0.66], -0.92], BK = [[s * 0.19, 2.96, 0.42], [s * 0.62, 1.9, 0.97], [s * 0.55, 0.66, 0.7], 0.95];
      [[FR, 'F', n === 'L' ? 0 : 0.5, -0.75, 1], [BK, 'B', n === 'L' ? 0.75 : 0.25, 0.8, 1.06]].forEach(([[A, K, E, tz], q, ph, pz, g]) => {
        const u = k.bone('up' + q + n, body, A), l = k.bone('lo' + q + n, u, K), a = k.bone('ft' + q + n, l, E), tip = [E[0], 0, tz], toe = k.bone('to' + q + n, a, [E[0], 0.1, tz]), pole = norm([s * 0.62, 0, pz]), ax = norm(sub(K, A)), m = mix3(A, K, 0.4), out = norm(mad(pole, ax, -dot(pole, ax)));
        const back = mad(mix3(A, K, 0.22), out, -0.07 * g); B.ball([s * 0.19, 3.04, A[2]], [0.14, 0.27, 0.23], { bone: q === 'F' ? chest : hip, k: 0.2, soft: 0.14 }).cone(A, mix3(A, m, 0.5), 0.175 * g, 0.1535 * g, { bone: [q === 'F' ? chest : hip, u], k: 0.17, soft: 0.07 }).cone(mix3(A, m, 0.5), m, 0.1535 * g, 0.132 * g, { bone: u, k: 0.1, soft: 0.07 }).cone(m, K, 0.132 * g, 0.078, { bone: u, k: 0.05, soft: 0.05 }).ball(back, [0.085, 0.24, 0.1], { bone: [q === 'F' ? chest : hip, u], k: 0.12, soft: 0.05 });
        const vane = k.bone('vane' + q + n, u, mix3(A, K, 0.5)); legs.push({ q, n, s, g, u, l, a, toe, vane, A, K, E, tip, pole, ax, out }); k.leg({ upper: u, lower: l, foot: a, toe, tip, pole, phase: ph, runPhase: q === 'B' ? (n === 'L' ? 0.58 : 0.08) : (n === 'L' ? 0 : 0.5), heel: 0.55 });
      });
    });

    // ---- coat. The cloak runs unbroken along the inside of the crescent: crown, nape, back and mast. Its edge arches over each haunch like
    // water round a stone and melts down the flanks like dusk. s: 0 pale, 1 cloak.
    const PALE = 0, DARK = 1, arcS = k.smooth([...np.slice(1)].reverse().concat([[0, 3.1, -0.5], [0, 3.0, -0.08], [0, 3.06, 0.36]], mp.slice(1)), [0.09, 0.092, 0.105, 0.135, 0.175, 0.23, 0.29, 0.31, 0.26, 0.15, 0.106, 0.085, 0.063, 0.047, 0.036, 0.026], 75), arc = arcS.map(q => q.p);
    const seat = g => { g = clamp(g, 0, 75); const i = Math.min(74, Math.floor(g)), e = g - i, T = norm(sub(mix3(arc[Math.min(i + 3, 75)], arc[Math.min(i + 4, 75)], e), mix3(arc[Math.max(i - 3, 0)], arc[Math.max(i - 2, 0)], e))); return [mix3(arc[i], arc[i + 1], e), T]; }; // g: 0 at the head, 30-40 on the trunk, 75 at the tip of the mast
    const hem = g => 0.2 + 0.3 * (bump(g - 30.6, 3.7) + bump(g - 41.4, 3.4)) - 1.5 * ss(13, 4, g) - 1.7 * ss(43.5, 50, g);
    const coat = p => { const g = onLine(arc, p)[0] * 75, [c, T] = seat(g), y = (p[1] - c[1]) * T[2] - (p[2] - c[2]) * T[1], b = y / Math.max(1e-4, Math.hypot(y, p[0])); return { s: clamp((b - hem(g) + 1.05) / 1.3, 0, 1), glow: 0 }; }, shin = p => ({ s: clamp(1.08 - p[1] / 2.5, 0, 1), glow: 0 });
    const J2 = at(nl, 0.4), jd2 = along(nl, 0.4), onLeg = p => { let b = 0; for (const l of legs) if (p[0] * l.s > 0) { const t = dot(sub(p, l.A), l.ax) / len(sub(l.K, l.A)), d = len(sub(p, mad(l.A, l.ax, t * len(sub(l.K, l.A))))); if (d < 0.24 && t > b) b = t; } return b; };
    const trunk = grow(k, B, 0.04, { rig, steps: [1, 2.16, 3.2], keep: (x, y, z) => (z > -1 || (y - J2[1]) * jd2[1] + (z - J2[2]) * jd2[2] < 0.04) && (y > 2.75 || onLeg([x, y, z]) < 0.6), shade: p => 1 - 0.3 * ss(0.2, 0.04, Math.abs(p[0])) * ss(2.75, 2.5, p[1]), paint: p => { const q = coat(p); q.s = mix(q.s, shin(p).s, ss(2.9, 2.5, p[1])); return q; } });
    ray(k, 30, t => { const u = mix(0.36, 0.9, t); return { p: at(nl, u), w: k.along(neck, u) }; }, t => neckR(mix(0.36, 0.9, t)), { region: R.BODY, sides: 18, least: 7, thinX: 0.8, paint: coat }); // the slender upper neck is a smooth tube

    // ---- the reeds. Thigh, shin and shank are separate shafts that turn on each other like ball joints, with a knee cap, a calf, a tendon and an ankle.
    for (const g of legs) {
      const { A, K, E, pole, tip } = g, La = len(sub(K, A)), Lb = len(sub(E, K)), Lc = len(sub([tip[0], 0.1, tip[2]], E)), dome = (r, t) => t.map(a => r * S(a)), th = (y, w) => mix(0.132 * g.g, 0.078, clamp((y / La - 0.4) / 0.6, 0, 1)) + ss(0.55, 0.7, y / La) * (0.012 * bump(wrap(w, PI), 0.5) * ss(1, 0.85, y / La) - 0.006 * bump(Math.abs(wrap(w, PI)) - 0.95, 0.35) + 0.008 * bump(w > PI ? w - PI * 2 : w, 0.6));
      const Ya = [[0.5, 0.54, 0.58, 0.62, 0.68, 0.74, 0.82, 0.9, 0.96, 1], [0.5, 0.57, 0.67, 0.84, 1], [0.48, 0.6, 0.76, 1]].map((q, i) => q.map(v => v * La).concat(dome(0.077, [[0.4, 0.85, 1.25], [0.8], [0.9]][i]).map(v => v + La), La + 0.2));
      // the top of the thigh shaft is fitted to the haunch it grows from: it follows the skin measured there and then eases into its own shape
      const hold = [], FQ = cross(g.ax, g.out), HY = [0.5, 0.545, 0.59], fit = HY.map(y => Array.from({ length: 16 }, (_, j) => { const w = j / 8 * PI, h = land(k, trunk, mad(A, g.ax, y * La), add(mul(g.out, C(w)), mul(FQ, S(w)))), r = th(y * La, w); if (h) hold.push([y, j, h.w]); return h ? clamp(len(sub(h.p, mad(A, g.ax, y * La))) - r, -0.05, 0.07) : 0; })), gap = (y, w) => { const a = ((w / PI * 8) % 16 + 16) % 16, j = Math.floor(a), e = a - j, q = clamp((y - 0.5) / 0.045, 0, 1.9999), i = Math.floor(q), at = i => mix(fit[i][j % 16], fit[i][(j + 1) % 16], e); return mix(at(i), at(i + 1), q - i); }, thigh = (y, w) => { const u = y / La; return th(y, w) + (u < 0.8 ? (gap(u, w) + mix(-0.014, 0.004, ss(0.5, 0.54, u))) * ss(0.8, 0.6, u) : 0); };
      // and it bends with that skin too, so the seam stays shut when the leg folds
      const grip = (y, w) => { const u = y / La; if (u > 0.84 || !hold.length) return g.u; const j = Math.round(((w / PI * 8) % 16 + 16) % 16) % 16; let b = null, d = 9; for (const h of hold) { const e = Math.abs(h[0] - u) * 8 + Math.min(Math.abs(h[1] - j), 16 - Math.abs(h[1] - j)); if (e < d) { d = e; b = h[2]; } } const q = ss(0.62, 0.84, u); return b.map(([i, v]) => [i, v * (1 - q)]).concat([[g.u, q]]); };
      const sh = (y, w) => { const u = y / Lb, b = wrap(w, PI), f = wrap(w, 0); let q = u < 0.2 ? mix(0.08, 0.077, u / 0.2) : u < 0.55 ? mix(0.077, 0.052, ss(0.2, 0.55, u)) : mix(0.052, 0.045, ss(0.55, 0.8, u)); q += 0.014 * ss(0.86, 1, u); q += 0.026 * bump(u - 0.17, 0.11) * bump(b, 0.95); q += ss(0.32, 0.5, u) * ss(1, 0.93, u) * (0.017 * bump(b, 0.36) - 0.007 * bump(Math.abs(b) - 0.75, 0.3)); q += 0.024 * bump(f, 0.62) * bump(y - 0.005, 0.055) + 0.009 * bump(f, 0.4) * ss(0.04, 0.14, u) * ss(0.8, 0.5, u); return q + 0.013 * bump(y - Lb, 0.045) * bump(Math.abs(f) - PI / 2, 0.5); };
      const Yb = [[0, 0.03, 0.06, 0.11, 0.17, 0.24, 0.32, 0.42, 0.52, 0.64, 0.76, 0.86, 0.93, 0.97, 1], [0, 0.05, 0.17, 0.32, 0.5, 0.75, 0.93, 1], [0, 0.2, 0.55, 1]].map((q, i) => [-0.2].concat(dome(0.08, [[-1.25, -0.8, -0.4], [-0.8], [-0.9]][i]), q.map(v => v * Lb), dome(0.058, [[0.5, 1.1], [0.9], []][i]).map(v => v + Lb), Lb + 0.2));
      const fo = (y, w) => { const u = y / Lc, b = wrap(w, PI); return mix(0.057, 0.046, ss(0, 0.4, u)) + 0.022 * ss(0.55, 1, u) + ss(0.1, 0.3, u) * ss(0.95, 0.7, u) * (0.013 * bump(b, 0.4) - 0.005 * bump(Math.abs(b) - 0.8, 0.3)); }, Yc = [[0, 0.12, 0.28, 0.45, 0.65, 0.85, 1], [0, 0.35, 0.7, 1], [0, 1]].map((q, i) => [-0.2].concat(dome(0.057, [[-1.25, -0.8, -0.35], [-0.8], []][i]), q.map(v => v * Lc)));
      g.thigh = shaft(k, A, K, pole, Ya, thigh, grip, shin, { open: 1 }); g.grip = grip; g.shin = shaft(k, K, E, pole, Yb, sh, g.l, shin); shaft(k, E, [tip[0], 0.1, tip[2]], pole, Yc, fo, g.a, shin); g.La = La; g.Lb = Lb;
      // foot: an open flower of five round, thick pads round one hub
      const L = new Flesh(), o = (d, y, w) => [tip[0] + S(w) * d, y, tip[2] - C(w) * d], b = { bone: g.toe, soft: 0.02 }; L.ball([tip[0], 0.115, tip[2]], [0.07, 0.055, 0.07], { ...b, bone: g.a, k: 0.05 }); for (let i = 0; i < 5; i++) { const w = i * PI * 0.4; L.cone(o(0.03, 0.1, w), o(0.115, 0.066, w), 0.055, 0.058, { ...b, k: 0.04 }).ball(o(0.15, 0.05, w), [0.066, 0.05, 0.066], { ...b, k: 0.014 }); }
      if (k.lod > 1) k.bead([tip[0], 0.055, tip[2]], [0.2, 0.065, 0.2], g.toe, { region: R.BODY, s: DARK, glow: 0, thin: 0, seg: 16 }); else grow(k, L, 0.025, { steps: [1, 1.7, 3], paint: () => ({ s: DARK, glow: 0 }) });
    }

    // ---- head: the bud of the crozier, a hanging bell with calm inset eyes, a brow, and a soft muzzle that shows where the curtain parts.
    const D = new Flesh(), J = at(nl, 0.88), jd = along(nl, 0.88), past = (x, y, z) => (y - J[1]) * jd[1] + (z - J[2]) * jd[2], hb = { bone: head, soft: 0.03 }, tl = ha * DEG, ea = 0.96, er = 0.09, ec = [S(ea) * 0.082, C(ea) * 0.078, 0.25], RIM = 0.355;
    for (let i = k.lod > 1 ? 14 : 18; i < NS; i++) D.cone(nl[i], nl[i + 1], neckR(i / NS), neckR((i + 1) / NS), { bone: NECK, k: 0.004, sq: [0.8, 1, 1], soft: 0.06 });
    D.cone(hd(0, 0, 0), hd(0, 0.004, 0.22), 0.078 * Z, 0.146 * Z, { ...hb, k: 0.06, sq: [1, 0.96, 1] }).ball(hd(0, 0.004, 0.26), [0.158 * Z, 0.15 * Z, 0.14 * Z], { ...hb, k: 0.06, tilt: tl }).cone(hd(0, 0.012, 0.32), hd(0, 0.024, 0.5), 0.122 * Z, 0.066 * Z, { ...hb, k: 0.08 }).ball(hd(0, 0.02, 0.545), [0.07 * Z, 0.054 * Z, 0.055 * Z], { ...hb, k: 0.05, tilt: tl }).cone(hd(0, -0.05, 0.34), hd(0, -0.036, 0.53), 0.075 * Z, 0.04 * Z, { bone: jaw, k: 0.03, soft: 0.02 }).cutBall(hd(0, -0.014, 0.56), [0.1 * Z, 0.0075 * Z, 0.1 * Z], 0.012, tl);
    k.mirror(s => {
      const g = [s * S(ea), C(ea), 0.05], q = [s * C(ea), -S(ea), 0], c = hd(s * ec[0], ec[1], ec[2]), o = (a, b, z) => hd(s * ec[0] + g[0] * er * b + q[0] * a, ec[1] + g[1] * er * b + q[1] * a, ec[2] + z);
      D.ball(c, er * 1.14 * Z, { ...hb, k: 0.09 }).cone(o(-0.07, 0.42, -0.125), o(0.085, 0.42, -0.09), 0.02 * Z, 0.016 * Z, { ...hb, k: 0.12 }).cutCone(o(-0.042, 1.12, -0.004), o(0.04, 1.12, 0.0), 0.069, 0.066, 0.006).cutBall(hd(s * 0.034, 0.066, 0.56), [0.009 * Z, 0.02 * Z, 0.014 * Z], 0.012, tl);
      // one smooth lid runs all the way round: it rises from the skin, rolls over a dark rim and lies on the eyeball
      const PRO = [[0.95, 0.95], [1.0, 1.06], [1.1, 1.12], [1.3, 1.17], [1.6, 1.16], [2.05, 0.98]], lid = (u, v) => { const w = u * PI * 2, x = C(w), y = S(w), r0 = Math.pow(Math.pow(Math.abs(x) / 1.1, 1.9) + Math.pow(Math.abs(y) / (y > 0 ? 0.56 - 0.13 * x : 0.66), 1.9), -1 / 1.9), i = Math.min(4, Math.floor(v * 5)), [a, m] = mix3([...PRO[i], 0], [...PRO[i + 1], 0], v * 5 - i), q0 = r0 * a, X = S(q0) * x, Y = S(q0) * y, W = C(q0) * m * er; return { p: hd(s * ec[0] + g[0] * W + q[0] * X * m * er, ec[1] + g[1] * W + q[1] * X * m * er, ec[2] + g[2] * W - Y * m * er), w: head, s: 0.95 * (1 - ss(0.18, 0.48, v)), ao: mix(0.6, 1, ss(0.1, 0.5, v)) }; };
      veil(k, 36, 5, lid, { region: R.BODY, thin: 0, glow: 0, from: c });
      const n = norm(g); k.eye(c, er * Z, [n[0], up[1] * n[1] + f[1] * n[2], up[2] * n[1] + f[2] * n[2]], head);
    });
    // a dark calyx runs down from the neck in five points; the lips are dark inside
    grow(k, D, 0.0185, { rig, steps: [1, 2.05, 3.6], keep: (x, y, z) => past(x, y, z) > 0, paint: p => { if (past(...p) < -0.04) return coat(p); const d = mul(sub(p, H), 1 / Z), z = d[1] * f[1] + d[2] * f[2], y = d[1] * up[1] + d[2] * up[2], w = Math.atan2(p[0], y), edge = 0.03 + 0.24 * Math.pow(Math.abs(C(w * 1.64)), 1.5), mouth = z > 0.43 && z < 0.64 ? bump(y + 0.014, 0.013) : 0; return { region: z > 0.1 ? R.BELLY : R.BODY, s: Math.max(ss(edge + 0.07, edge - 0.07, z), 0.95 * mouth, 0.62 * ss(0.53, 0.62, z)), glow: 0 }; } });

    // ---- the lantern itself. Mast first, then the wall bones, then the back: the back only takes hold once the mast has let go, so four
    // influences are always enough. The swell follows the weight of the wall bones exactly, so drawing them in shuts the sail flat.
    const harp = (u, v, s) => {
      const T = 0.05 + 0.95 * u, m = onMast(T), b = ridge(u, s), q = u * cells, pil = Math.abs(S(q * PI)), h = 4 * v * (1 - v), F = fill(v), o = v < PEAK ? F : 1, p = mix3(m, b, v); p[2] += h * (0.06 + 0.4 * u * u); p[1] -= h * 0.1 * u; p[0] += s * (F * swell(u) * (1 + 0.1 * pil) + 0.4 * radM(T) * (1 - v));
      const w = []; if (o < 1) for (const [e, a] of k.along(mast, T)) w.push([e, a * (1 - o)]); for (const [e, a] of k.along(walls[s < 0 ? 0 : 1], u)) w.push([e, a * F]); if (o >= 1) w.push([body, 1 - F]); return { p, w: w.filter(e => e[1] > 1e-4) };
    };
    const pane = [R.SHELL, R.FIN, R.FIN, R.CREST]; k.mirror(s => {
      for (let i = 0; i < cells; i++) veil(k, 6, 16, (a, v) => { const u = Math.min(1, (i + a) / cells), e = ss(0.9, 1, u); return { ...harp(u, v, s), s: u, u: v, v: u, region: pane[Math.min(3, Math.floor(i / (cells - 1) * 3.4))], glow: 0.16 + 0.4 * e * e + 0.2 * Math.pow(Math.abs(C(u * cells * PI)), 8) * (1 - v) + 0.14 * ss(0.4, 0, v) }; });
      for (let i = 1; i <= cells; i++) { const u = i / cells, last = i === cells; if (k.lod < 2 || last) ray(k, 14, t => ({ ...harp(u, t, s), s: u }), t => mix(last ? 0.02 : 0.014, 0.007, t), { region: last ? R.GLOW : R.HORN, glow: t => (last ? 0.5 : 0.16) * (1 - 0.5 * t), sides: last ? 6 : 5 }); }
    });

    // ---- the frill: the sail's own edge running on up the nape, scalloped, lower and lower until it meets the calyx
    const frill = (u, v) => { const g = mix(27.5, 4, u), [c, T] = seat(g), h = (0.02 + 0.105 * Math.pow(S(PI * Math.min(1, 0.12 + u * 0.88)), 0.8)) * (0.86 + 0.14 * C(u * 7 * PI * 2)), rr = neckR(clamp(1 - g / 30, 0, 1)); return { p: [0.02 * v * S(u * 24), c[1] + T[2] * (rr * 0.93 + h * v), c[2] - T[1] * (rr * 0.93 + h * v)], w: k.along(neck, clamp(1 - g / 30, 0, 1)), s: u }; };
    if (k.lod < 2) veil(k, 44, 2, (u, v) => ({ ...frill(u, v), region: R.CREST, glow: 0.1 + 0.4 * v * v, u: v * 0.5, v: u * 2.2 }));

    // ---- the veil: a scalloped skirt round the face with the muzzle showing beneath it, and under it five long silks that comb the meadow
    const HANG = [0.95, 2.05, PI, -2.05, -0.95], hung = []; HANG.map((w, i) => {
      const L = [0.66, 1.0, 1.22, 1.0, 0.66][i], q = [0, 0.4, 1].map(v => hd(S(w) * (0.11 + 0.08 * v), C(w) * (0.1 + 0.05 * v) - 0.08 * v, RIM - 0.03 + L * v)), b = k.spine('comb' + i, head, q), l = k.smooth(q, [1, 1, 1], 14).map(e => e.p), W = 0.082 + 0.02 * L; k.chain(b, q[2], { stiff: 0.05, grav: 1.4, wind: 2, drag: 0.05 }); hung.push(b);
      const strip = (u, v) => { const p = at(l, u), h = (v - 0.5) * 2, wd = W * Z * Math.pow(S(PI * Math.min(0.999, 0.22 + 0.78 * Math.pow(u, 0.9))), 0.7) * (1 - 0.25 * u), a = w + h * 0.5, e = 0.03 * h * h * S(u * 15 + i * 1.7 + h * 1.2) * ss(0.05, 0.4, u) + 0.02 * S(u * 7 + i); return { p: add(p, [C(w) * h * wd + S(a) * e, (up[1] * -S(w)) * h * wd + up[1] * C(a) * e, (up[2] * -S(w)) * h * wd + up[2] * C(a) * e]), w: u < 0.04 ? head : k.along(b, u), s: u }; };
      veil(k, 22, 4, (u, v) => ({ ...strip(u, v), glow: 0.35 * ss(0.4, 0, u) + 0.3 * ss(0.7, 1, u) + 0.25 * Math.pow(Math.abs(v - 0.5) * 2, 3), u: u * 0.9, v: 0.2 * i + v * 0.18 })); if (k.lod < 2) ray(k, 14, t => strip(t, 0.5), t => mix(0.011, 0.003, t), { region: R.HORN, glow: t => 0.55 - 0.3 * t });
    });
    // the hem of the skirt hangs on the first bone of the two nearest silks, so it opens when they spread
    const skirt = (u, v) => { const w = u * PI * 2, a = 0.014 * Math.pow(v, 1.3) * C(w * ruff + 1.6), rr = mix(0.128, 0.226, Math.pow(v, 0.8)) + a, l = 0.165 + 0.045 * Math.abs(C(w * ruff / 2)) - 0.06 * C(w), g = HANG.map((h, i) => [hung[i][0], Math.max(0, 1 - Math.abs(wrap(w, h)) / 1.15)]), t = g.reduce((q, e) => q + e[1], 0) || 1; return { p: hd(S(w) * rr, C(w) * rr * 0.95, RIM - 0.045 + l * v), w: [[head, 1 - v * 0.6], ...g.filter(e => e[1] > 0).map(e => [e[0], e[1] / t * v * 0.6])], s: v }; };
    veil(k, ruff * 7, 4, (u, v) => ({ ...skirt(u, v), glow: 0.06 + 0.55 * Math.pow(v, 6), u: v * 0.4, v: u })); if (k.lod < 2) for (let i = 0; i < ruff; i++) ray(k, 4, t => skirt((i + 0.5) / ruff, t), t => mix(0.007, 0.003, t), { region: R.HORN, glow: t => 0.3 + 0.3 * t });

    // ---- threads of light: three along each flank, following the hem of the cloak over the haunches, and one down the outside of every reed
    if (k.lod < 2 && !k.dry) k.mirror(s => {
      const N = k.lod ? 15 : 30, line = (g0, g1, drop, r0, glow) => thread(k, Array.from({ length: N + 1 }, (_, i) => { const t = i / N, g = mix(g0, g1, t), [c, T] = seat(g), b = clamp(hem(g) - drop * Math.pow(S(PI * t), 0.6), -0.96, 0.96), x = Math.sqrt(1 - b * b); const d = [s * x, T[2] * b, -T[1] * b], q = land(k, trunk, c, d); return q && { p: mad(q.p, d, 0.004), w: q.w }; }), r0, { glow, ease: 2, fine: !k.lod }); line(17, 46.5, 0.0, 0.0125, 0.7); line(22, 45, 0.3, 0.0105, 0.6); if (!k.lod) line(27, 43.5, 0.56, 0.0085, 0.5);
    });
    for (const g of legs) if (k.lod < 2 && !k.dry) {
      const n = k.lod ? 7 : 14, w = g.s * (g.q === 'F' ? 1 : -1) * 0.75, T = Array.from({ length: n + 1 }, (_, i) => { const t = mix(0.12, 0.93, i / n); if (t > 0.54) return { p: g.thigh(t * g.La, w), w: g.grip(t * g.La, w) }; const F = g.out, Q = cross(g.ax, F); return land(k, trunk, mad(g.A, g.ax, t * g.La), add(mul(F, C(w)), mul(Q, S(w)))); });
      thread(k, T, 0.0095, { glow: 0.65, ease: 1 }); thread(k, Array.from({ length: n + 1 }, (_, i) => ({ p: g.shin(mix(0.09, 0.9, i / n) * g.Lb, w * mix(1, 1.5, i / n)), w: g.l })), 0.0085, { glow: 0.55 });
    }

    // ---- vanes: a leaf of sail folded back along every thigh, hinged on a bone, and a narrow pennant trailing from every shin
    for (const g of legs) {
      const Q = cross(g.ax, g.out), side = Q[0] * g.s > 0 ? Q : mul(Q, -1), lie = norm(mad(mul(g.out, -1), side, 0.45)), hinge = t => mad(mad(g.A, g.ax, t * g.La), norm(add(mul(side, 0.8), mul(g.out, -0.6))), mix(0.15 * g.g, 0.08, ss(0.2, 1, t)) * 0.9), F = (u, v) => { const t = mix(0.16, 0.95, u), h = 0.27 * Math.pow(S(PI * (0.03 + 0.94 * Math.pow(u, 0.62))), 0.85) * (0.95 + 0.05 * C(u * 4 * PI * 2)); return { p: add(mad(hinge(t), lie, h * v), mul(g.ax, 0.12 * v * v)), w: g.vane, s: u }; };
      veil(k, 16, 4, (u, v) => ({ ...F(u, v), region: R.FIN, glow: 0.06 + 0.5 * v ** 5, u: v * 0.5, v: u * 0.5 })); if (k.lod < 2) for (let i = 1; i < 5; i++) ray(k, 5, t => F(i / 5, t), t => mix(0.008, 0.003, t), { region: R.HORN, glow: t => 0.2 + 0.4 * t });
      veil(k, 14, 3, (u, v) => { const p = mix3(g.K, g.E, mix(0.1, 0.92, u)), h = 0.14 * Math.pow(S(PI * (0.03 + 0.94 * u)), 0.8); return { p: [p[0] + 0.012 * S(u * 22) * v, p[1] - h * 0.35 * v, p[2] + 0.03 + h * v], w: g.l, s: u, glow: 0.02 + 0.3 * v * v * v, u: v * 0.25 }; });
    }

    // ---- the mast ends in a curl with a small lamp in it, and two streamers
    const tip = mp[7], cr = 0.13, spiral = w => [0, tip[1] - cr + C(w) * cr * (1 - 0.13 * w), tip[2] - S(w) * cr * (1 - 0.13 * w)];
    ray(k, 44, u => { const t = 0.24 + u * 1.06; return t <= 1 ? { p: onMast(t), w: k.along(mast, t), s: 1 } : { p: spiral((t - 1) / 0.3 * 5.4), w: mast[6], s: 1 }; }, u => { const t = 0.24 + u * 1.06; return t <= 1 ? radM(t) : mix(radM(1), 0.012, (t - 1) / 0.3); }, { region: R.BODY, glow: () => 0, sides: 11 }); k.bead([0, tip[1] - cr, tip[2]], 0.036, mast[6], { region: R.HORN, glow: 1 });
    k.mirror((s, n) => {
      const q = [tip, [s * 0.1, tip[1] - 0.06, tip[2] + 0.8], [s * 0.2, tip[1] - 0.85, tip[2] + 1.62]], b = k.spine('stream' + n, mast[6], q), l = k.smooth(q, [1, 1, 1], 18).map(e => e.p);
      veil(k, 24, 2, (u, v) => { const p = at(l, u), h = (v - 0.5) * 2 * 0.085 * Math.pow(S(PI * (0.05 + 0.95 * Math.pow(u, 0.7))), 0.8), tw = 0.5 + 2.6 * u + s * 0.5; return { p: [p[0] + S(u * 9) * 0.03 + S(tw) * h * s, p[1] + C(tw) * h + 0.03 * S(u * 11 + s), p[2]], w: k.along(b, u), s: u, glow: 0.12 + 0.45 * u * u, u: u * 0.6, v: v * 0.2 }; }); k.chain(b, q[2], { stiff: 0.02, grav: 2.2, wind: 3, drag: 0.05 });
    });
  },
  pose(p, c) {
    const K = p.veil || (p.veil = prep(p)), m = c.m, t = c.t, g = c.gait, run = g.run, w = g.sway, br = S(t * 1.05 + c.seed * 9), M = c.mem, dt = c.dt, rest = m.rest, fear = m.fear, walk = sat(c.speed) * (1 - run);
    // The sail hears about everything late. t1 and t2 follow the turn 0.15 s and 0.35 s behind, v1 the speed; rp is the running ripple.
    if (M.t1 === undefined) { M.t1 = M.t2 = c.turn; M.v1 = c.speed; M.rp = c.seed * 9; M.side = M.aft = 0; }
    const wind = c.dirIn(c.wind), e = Math.min(1, dt * 2.2); M.t1 += (c.turn - M.t1) * Math.min(1, dt / 0.15); M.t2 += (M.t1 - M.t2) * Math.min(1, dt / 0.2); M.v1 += (c.speed - M.v1) * Math.min(1, dt / 0.5); M.side = mix(M.side, clamp(wind[0], -3, 3) * 0.16 * (1 - 0.6 * run), e); M.aft = mix(M.aft, Math.max(0, wind[2] + c.speed * 0.8), e);
    const luff = Math.min(1, Math.abs(M.t2) * 1.6) * sat(c.speed), surge = clamp(c.speed - M.v1, -3, 3); M.rp += dt * (1.3 + 0.7 * m.show + 7 * run + 5 * luff + 9 * fear);
    const beat = c.speed > 0.06 ? c.speed / c.scale / (g.o.stride * mix(0.75, 1.9, sat(c.speed / c.scale / g.o.runSpeed))) : 0, late = (s, k) => S((c.phase - beat * s) * 6.2832 * k + 0.6); // the stride as it was s seconds ago
    p.turn('body', 0.008 * br - 0.1 * m.feed + 0.04 * m.show - 0.05 * run - 0.03 * fear, 0.02 * w, 0.03 * w); p.move('body', 0.035 * w, 0.012 * br - rest * 2.5 - m.feed * 0.42 + m.show * 0.05 + m.alert * 0.03 - run * 0.12 - fear * 0.24, 0); p.turn('chest', 0, 0.05 * w - 0.02 * run, -0.02 * w); p.turn('hip', 0, -0.05 * w, 0.02 * w);
    // lying down, the knees slide out along the ground and shin and shank fold back under the belly
    const lie = sat(rest * 1.3); for (let i = 0; i < 4; i++) { const l = g.legs[i], q = K.pole[i], b = i % 2; l.pole = [mix(q[0], Math.sign(q[0]) * 0.4, lie), 0.12 * lie, mix(q[2], b ? 0.92 : -0.92, lie)]; l.pitch = mix(l.pitch, (b ? 1.06 : -1.03) / 0.55, lie); }
    const nod = S(c.phase * 12.566 + 0.5) * (walk * 1.6 + run * 4 * (1 - fear)), shape = (T, rest0, out) => { let sum = 0; for (const k in T) sum += k === 'run' ? run * (1 - fear) : m[k]; sum = Math.max(1, sum); for (let i = 0; i < rest0.length; i++) { let a = 0; for (const k in T) a += (k === 'run' ? run * (1 - fear) : m[k]) / sum * (T[k][i] - rest0[i]); out[i] = a; } return out; };
    // neck and head: every segment gets its own pitch and heading, so a curled or turned neck stays level
    const n = shape(NK, K.n, K.on), curl = rest * (c.seed < 0.5 ? -1 : 1), yaw = c.look[0] * 0.75, pit = c.look[1] * 14 * (1 - m.feed) * (1 - rest); let Q = null, yw = 0, last = 0;
    for (let i = 0; i < 7; i++) {
      const a = (n[i] + pit * i / 3 + (i < 6 ? nod * (1 - i / 7) : 0) + 1.5 * S(t * 0.55 - i * 0.6) * (1 - run) * (1 - rest)) * DEG; yw += yaw * LOOK[i] + curl * CURL[i] + 0.02 * S(t * 0.4 - i * 0.5) * (1 - rest);
      const A = vec.mm(rotVec(0, yw, 0), rotVec(a, 0, 0)); p.L[i < 6 ? K.neck[i] : K.head] = Q ? vec.mm(flip(Q), A) : A; Q = A;
    }
    p.turn('jaw', -0.5 * m.call * (1 + 0.15 * S(t * 5)) - 0.12 * m.show - 0.1 * m.feed * (0.5 + 0.5 * S(t * 3)) - 0.06 * fear);
    // mast: lies down behind the sleeper, stands up to show, streams back in a run. Each segment answers a little later than the one below.
    const ck = c.clock('mast', 0.8 + 0.5 * m.show), a = shape(MS, K.m, K.om), awake = 1 - rest; last = 0; for (let i = 0; i < 7; i++) { const u = (i + 1) / 7, d = 0.08 + 0.2 * u, b = (a[i] + ((M.aft * 1.1 + (1.6 + 4 * m.show) * S(ck - i * 0.5)) * (i / 7) + (run * 6 + walk * 1.3) * (1 - 0.5 * fear) * u * late(d, 2) + surge * 5 * u) * awake) * DEG; p.turn(K.mast[i], b - last, 0, (-M.side * 0.05 - 0.012 * S(t * 0.9 - i * 0.5) - 0.045 * (walk + run) * late(d, 1) - 0.13 * mix(M.t1, M.t2, u) * sat(c.speed) * 0.7) * awake); last = b; }
    // the sail: draw in both walls to shut it, let them out to show. In a turn the inner wall spills its wind and shakes.
    const shut = 0.04 + 0.42 * run * (1 - fear) + 0.93 * fear + 0.92 * rest - 0.42 * m.show - 0.14 * m.call - 0.1 * m.alert - 0.04 * M.aft * (1 - run) + 0.05 * S(t * 1.1); const rip = (0.03 + 0.05 * m.show + 0.17 * run + 0.13 * luff) * (1 - 0.8 * fear) * awake + 0.012 * fear;
    for (let s = -1, j = 0; s < 2; s += 2, j++) for (let i = 0; i < WALL; i++) { const u = (i + 0.5) / WALL, b = K.wall[j * WALL + i], inner = sat(-s * M.t2 * 1.4) * sat(c.speed), q = Math.min(0.94, shut + (0.62 * inner - 0.18 * sat(s * M.t2 * 1.4)) * awake); p.move(b, -s * q * K.wx[i] + (M.side * (0.4 + 0.5 * u) * 0.6 * awake + rip * (0.35 + 0.9 * u) * S(M.rp - u * 5.2) + 0.1 * inner * S(M.rp * 2.3 - u * 8)), 0.05 * rip * S(M.rp * 1.3 - u * 6), (Math.min(0.26, M.aft * 0.05) * u + 0.35 * rip * S(M.rp - u * 5.2 + 1.3)) * awake); }
    for (const q of K.stream) p.turn(q, -rest * 0.3);
    // vanes: folded, rippling a little; thrown wide in fear and in display
    for (let i = 0; i < 4; i++) { const a = clamp(0.1 + 0.05 * S(t * 1.3 + i * 1.7) + 0.16 * (run + walk * 0.5) * (0.5 + 0.5 * S(M.rp + i)) + 0.3 * m.alert + 0.95 * m.show * (0.9 + 0.1 * S(t * 2 - i)) + 1.35 * fear * (0.93 + 0.07 * S(M.rp * 2 + i)) - 0.35 * rest, -0.3, 1.5), v = K.vane[i]; p.turn(v[0], v[1] * a, v[2] * a, v[3] * a); }
    // the silks swing back over the grass when the head comes down, and spread to call or show; the skirt opens and shuts with them
    const low = m.feed, sp = 0.5 * m.call + 0.62 * m.show + 0.14 * m.alert - 0.14 * fear; for (let i = 0; i < 5; i++) { const w = K.at[i], q = K.comb[i]; p.turn(q[0], -low * 1.2 + m.feed * 0.18 * S(t * 1.5 + i) + sp * C(w), 0, sp * S(w)); p.turn(q[1], -low * 0.25 + 0.07 * S(t * 1.2 - i) - sp * 0.3 * C(w), 0, -sp * 0.3 * S(w)); }
  }
};
// Shapes of neck and mast for each mood: the direction of every segment in degrees (0 ahead, 90 up, 180 back).
const LOOK = [0.04, 0.08, 0.14, 0.2, 0.24, 0.3, 0.3], CURL = [0, 0.12, 0.28, 0.4, 0.42, 0.26, 0.1], flip = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const NK = { feed: [30, 0, -40, -70, -84, -88, -80], call: [72, 88, 94, 86, 62, 30, 4], show: [58, 78, 90, 50, -24, -74, -84], alert: [80, 92, 92, 88, 70, 14, -22], fear: [18, 8, 2, -2, -4, -8, -16], run: [56, 44, 26, 4, -24, -48, -60], rest: [48, 36, 6, -31, -50, -43, -20] };
const MS = { rest: [172, 178, 177, 172, 160, 138, 104], show: [118, 104, 92, 82, 72, 62, 52], run: [150, 142, 132, 118, 98, 74, 46], fear: [166, 168, 168, 164, 156, 146, 130], call: [134, 114, 97, 82, 66, 48, 26], alert: [112, 100, 90, 78, 64, 48, 28] };
function prep(p) {
  const id = (n, k) => Array.from({ length: k }, (_, i) => p.id(n + i)), neck = id('neck', 6), mast = id('mast', 7), wall = [...id('wallL', WALL), ...id('wallR', WALL)], run = (ids, n) => ids.map((b, i) => (i < ids.length - 1 ? ang(p.b[b].at, p.b[ids[i + 1]].at) : n));
  // each vane turns about the line of its thigh, from lying back along it to standing straight out
  const vane = ['FL', 'BL', 'FR', 'BR'].map(n => { const A = p.b[p.id('up' + n)].at, K = p.b[p.id('lo' + n)].at, s = Math.sign(K[0]), ax = norm(sub(K, A)), pole = [s * 0.62, 0, n[0] === 'F' ? -0.75 : 0.8], out = norm(mad(pole, ax, -dot(pole, ax))), Q = cross(ax, out), side = Q[0] * s > 0 ? Q : mul(Q, -1), d = Math.sign(dot(cross(mul(out, -1), side), ax)); return [p.id('vane' + n), ax[0] * d, ax[1] * d, ax[2] * d]; });
  return { neck, mast, wall, wx: wall.slice(0, WALL).map(b => Math.abs(p.b[b].at[0])), vane, head: p.id('head'), stream: [p.id('streamL0'), p.id('streamR0')], comb: [0, 1, 2, 3, 4].map(i => id('comb' + i, 2)), at: [0.95, 2.05, PI, -2.05, -0.95], n: [...run([...neck, p.id('head')], 0).slice(0, 6), -76], m: run(mast, 8), on: new Float64Array(7), om: new Float64Array(7), pole: [-1, -1, 1, 1].map((s, i) => { const z = i % 2 ? 0.8 : -0.75, l = Math.hypot(0.62, z); return [s * 0.62 / l, 0, z / l]; }) };
}
