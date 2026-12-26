// Kilnwalker: a walking kiln. Three great arches of metal bone carry a half-moon fan of fitted scales, and a hot ribbed vessel
// hangs between them on arms. It has no head: twelve violet lights round the vessel are its eyes, and they gather towards what it notices.
import { R, PATTERN, BUMP, PULSE, mix, mix3, clamp, ss, sat, norm, sub, add, mul, mad, cross, dot, len, TAU } from '../kit.js';
import { rotVec, swing, vec } from '../rig.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, { mm, mv } = vec, tr = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

// Legs stand 120 degrees apart. o points away from the body, s along the side; every bone is drawn in the plane (o, up).
const LEGS = [-60, 60, 180].map(d => ({ a: d * DEG, o: [S(d * DEG), 0, -C(d * DEG)], s: [C(d * DEG), 0, S(d * DEG)] }));
const W = (L, r, y, x = 0) => [L.o[0] * r + L.s[0] * x, y, L.o[2] * r + L.s[2] * x];
const HUB = 5.84, J1 = [2.1, 4.66], KN = [3.96, 2.9], AN = [4.36, 0.4], FT = 4.38, VY = 3.44, HANG = [1.0, 0.13], LIGHTS = 12;
const FILM = 2 / 255; // share of a film vertex that follows its far-off bone: moving that bone by 1 m lifts the film by 8 mm

// ---- small solid noise, independent of the seeded generator, so every level of detail sees the same dents
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), c = h * h * (3 - 2 * h), e = (q, w) => mix(h3(i, q, w), h3(i + 1, q, w), a); return mix(mix(e(j, k), e(j + 1, k), b), mix(e(j, k + 1), e(j + 1, k + 1), b), c); };
const fbm = (p, s) => 0.62 * vn(p[0] * s, p[1] * s, p[2] * s) + 0.38 * vn(p[0] * s * 2.3 + 5, p[1] * s * 2.3, p[2] * s * 2.3 + 9) - 0.5;

// A smooth curve through points, measured in metres along its length. Runs on in a straight line past both ends.
function curve(pts, n = 120) {
  const D = pts[0].length, m = pts.length, t = [0]; for (let i = 1; i < m; i++) t.push(t[i - 1] + Math.sqrt(Math.hypot(...pts[i].map((v, a) => v - pts[i - 1][a]))) + 1e-6);
  const T = pts.map((_, i) => Array.from({ length: D }, (_, a) => { const s = j => (pts[j + 1][a] - pts[j][a]) / (t[j + 1] - t[j]); if (i === 0) return s(0); if (i === m - 1) return s(m - 2); const u = t[i] - t[i - 1], w = t[i + 1] - t[i]; return (s(i - 1) * w + s(i) * u) / (u + w); }));
  const raw = [], L = [0]; for (let i = 0; i <= n * 2; i++) { const f = i / (n * 2) * t[m - 1]; let k = 0; while (k < m - 2 && f > t[k + 1]) k++; const h = t[k + 1] - t[k], u = (f - t[k]) / h, u2 = u * u, u3 = u2 * u; raw.push(Array.from({ length: D }, (_, a) => (2 * u3 - 3 * u2 + 1) * pts[k][a] + (u3 - 2 * u2 + u) * h * T[k][a] + (3 * u2 - 2 * u3) * pts[k + 1][a] + (u3 - u2) * h * T[k + 1][a])); if (i) L.push(L[i - 1] + Math.hypot(...raw[i].map((v, a) => v - raw[i - 1][a]))); }
  const len = L[n * 2], P = []; for (let i = 0, j = 0; i <= n; i++) { const d = i / n * len; while (j < n * 2 - 1 && L[j + 1] < d) j++; const u = clamp((d - L[j]) / (L[j + 1] - L[j] || 1), 0, 1); P.push(raw[j].map((v, a) => mix(v, raw[j + 1][a], u))); }
  const at = d => { const f = d / len * n, i = clamp(Math.floor(f), 0, n - 1), u = f - i; return P[i].map((v, a) => v + (P[i + 1][a] - v) * u); }, dir = d => { const e = len / n, m = clamp(d, e, len - e), a = at(m - e), b = at(m + e), l = Math.hypot(...a.map((v, i) => b[i] - v)) || 1; return a.map((v, i) => (b[i] - v) / l); };
  // n places along the curve, closer together where it bends
  const loops = (c, bend = 0.9) => { const w = [0]; for (let i = 1; i <= n; i++) { const a = dir((i - 1) / n * len), b = dir(i / n * len); w.push(w[i - 1] + len / n + bend * Math.hypot(...a.map((v, q) => b[q] - v)) * 0.35); } const out = []; for (let i = 0, j = 0; i < c; i++) { const g = i / (c - 1) * w[n]; while (j < n - 1 && w[j + 1] < g) j++; out.push((j + clamp((g - w[j]) / (w[j + 1] - w[j] || 1), 0, 1)) / n * len); } return out; };
  return { len, at, dir, loops };
}

// Skin over f(u, v), closed in v. The shape itself says where metal is worn (outward bends) and where it is dark (hollows).
function loft(k, us, nv, f, o = {}) {
  const vs = Array.isArray(nv) ? nv : null; if (vs) nv = vs.length;
  if (k.dry) return; const st = k.x.p.length / 3, E = o.eps || 0.03, rad = o.rad || (() => 0.2);
  for (let i = 0; i < us.length; i++) {
    const u = us[i], ev = Math.min(0.6, E / Math.max(0.02, Math.abs(rad(u))));
    for (let j = 0; j <= nv; j++) {
      const v = vs ? vs[j % nv] : (j % nv) / nv * TAU, p = f(u, v); let a = f(u + E, v), b = f(u - E, v), c = f(u, v + ev), d = f(u, v - ev), n = cross(sub(c, d), sub(a, b)); if (len(n) < 1e-7) { const q = u + (i ? -E : E); a = f(q + E * 0.5, v); b = f(q - E * 0.5, v); c = f(q, v + 0.3); d = f(q, v - 0.3); n = cross(sub(c, d), sub(a, b)); } n = norm(n);
      const la = dot(sub(a, b), sub(a, b)) || 1, lc = dot(sub(c, d), sub(c, d)) || 1, bend = -2 * (dot(n, sub(add(a, b), mul(p, 2))) / la + dot(n, sub(add(c, d), mul(p, 2))) / Math.max(lc, 1e-4)), g = fbm(p, 1.7), q = o.q ? o.q(u, v, p, n) : {}, m = q.m ?? 1, wear = ss((o.w0 ?? 3) + (1 - m), (o.w1 ?? 12) + 2 * (1 - m), bend + g * 8 * m), hol = ss(-0.6, -7, bend);
      k.vtx(p, n, q.w ?? o.w ?? 0, { region: o.region || 0, glow: Math.max(q.glow ?? o.glow ?? 0, o.lit ? o.lit(p, n) : 0), s: sat((q.s ?? o.s ?? 0.1) + (o.mot ?? 0.3) * (0.3 + 0.7 * m) * g + wear * (o.wear ?? 0.8) - hol * 0.2), ao: (q.ao ?? 1) * (1 - 0.55 * hol) * (o.occ ? o.occ(p, n) : 1), u: v / TAU, v: i / us.length });
    }
  }
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < nv; j++) { const a = st + i * (nv + 1) + j; k.x.i.push(a, a + 1, a + nv + 2, a, a + nv + 2, a + nv + 1); }
}
// A bone of this animal: a path in the leg's plane, a profile [distance, radius] with cupped ends, and form(d, v) for ridges and knuckles. Wear keeps to the cups; the long faces stay dark.
function shaft(k, L, path, pr, nu, nv, o) { const worn = u => { const d = pr.at(u)[0], m = Math.max(ss(0.34, 0.02, d), ss(path.len - 0.4, path.len - 0.04, d)); return { m, s: 0.04 + 0.34 * m, w: o.bend && o.bend(d) }; }; loft(k, pr.loops(nu), nv, limb(L, path, pr, o), { rad: u => pr.at(u)[1], q: worn, ...o }); }
const limb = (L, path, pr, o) => (u, v) => { const [d0, r] = pr.at(u), cv = C(v), sv = S(v), d = d0 + (o.slant ? o.slant(d0, cv) : 0), c = path.at(d), T = path.dir(d), at = q => W(L, c[0] - T[1] * cv * q, c[1] + T[0] * cv * q, sv * q); let q = r * (o.form ? o.form(d0, v, cv) : 1); const p = at(q); q += (o.dent ?? 0.05) * Math.min(1, Math.abs(r) * 4) * fbm(p, 2.6) + (o.dent ?? 0.05) * 0.9 * fbm(p, 5.5); return at(q); };
// A ball or egg: axes is [x, y, z] directions, r three radii.
function egg(k, c, r, ax, nu, nv, o) { loft(k, Array.from({ length: nu }, (_, i) => i / (nu - 1) * PI * r[1]), nv, (u, v) => { const t = u / r[1], a = S(t) * r[0] * C(v), b = C(t) * r[1], d = S(t) * r[2] * S(v), p = add(add(mad(c, ax[0], a), mul(ax[1], b)), mul(ax[2], d)); return o.dent ? mad(p, norm(sub(p, c)), o.dent * fbm(p, 4)) : p; }, { rad: u => S(u / r[1]) * r[0], ...o }); }

// A blunt shield bent over what lies under it: out(a) is its outline [across, up], h its height, bend how fast it falls away across and up.
function plate(k, c, up, n, out, h, bend, nu, nv, o) {
  const pr = curve([[0, 1], [0.4, 0.93], [0.7, 0.72], [0.86, 0.47], [0.95, 0.3], [1, 0.05], [0.985, -0.3], [0.93, -0.75]].map(([a, b]) => [a, b * h]), 60), sd = cross(n, up);
  loft(k, pr.loops(nu), nv, (q, a) => { const [e, z] = pr.at(q), [x0, y0] = out(a), x = x0 * e, y = y0 * e, p = add(add(mad(c, sd, x), mul(up, y)), mul(n, z - bend[0] * x * x - bend[1] * y * y + (o.ridge || 0) * Math.exp(-x * x / 0.003) * (1 - e * e))); return o.dent ? mad(p, n, o.dent * fbm(p, 4)) : p; }, { eps: 0.018, rad: q => pr.at(q)[0] * 0.28, ...o });
}

export default {
  id: 'kilnwalker', name: 'Kilnwalker', kind: 'walker', height: 8.6, headSize: 1.35, head: 'vessel', size: [0.82, 1.06], young: 0.4, herd: [1, 3], walk: 1.35, run: 4.8, voice: 'horn', studioPal: 'ember', biomes: ['ember', 'dune', 'glacial'], lookLimit: [2.25, 0.6], ride: { bone: 'body', at: [0, 6.2, -0.6] },
  gait: { stride: 2.5, duty: 0.7, lift: 0.8, runDuty: 0.6, runSpeed: 5, bounce: 0 },
  build(k, r, P) {
    const v = { fan: r.range(0.95, 1.06), horn: r.range(96, 101), bowl: r.range(0.1, 0.125), cols: 2 * r.int(7, 9), vessel: r.range(1.03, 1.17), heft: r.range(0.94, 1.07), ribs: r.int(16, 18), hue: r(), heat: r(), knobs: r.int(19, 23) };
    const rnd = Array.from({ length: 160 }, () => r());
    skins(k, P, v); const N = (n, m = 3) => Math.max(m, Math.round(n * [1, 0.52, 0.27][k.lod])), l0 = k.lod === 0, far = k.lod === 2;

    // ---- bones
    const body = k.bone('body', null, [0, HUB, 0]), F = shell(v), fan = k.bone('fan', body, F.ray(0, 0)), fb = [k.bone('fanL0', fan, F.ray(-0.6, 0.3)), 0, k.bone('fanR0', fan, F.ray(0.6, 0.3)), 0]; fb[1] = k.bone('fanL1', fb[0], F.ray(-1.2, 0.3)); fb[3] = k.bone('fanR1', fb[2], F.ray(1.2, 0.3));
    const ves = k.bone('vessel', body, [0, VY, 0]), VR = 1.17 * v.vessel, eyeAt = i => ((i % 4) - 1.5) * 20.5 * DEG + (Math.floor(i / 4) * 120) * DEG, lamps = Array.from({ length: LIGHTS }, (_, i) => { const a = eyeAt(i); return k.bone('lamp' + i, ves, [S(a) * (VR - 0.02), VY, -C(a) * (VR - 0.02)]); });
    const heart = k.bone('heart', ves, [0, VY + 0.42, 0]);
    const legs = LEGS.map((L, i) => {
      const cox = k.bone('cox' + i, body, W(L, 0.15, HUB)), fem = k.bone('fem' + i, cox, W(L, ...J1)), tib = k.bone('tib' + i, fem, W(L, ...KN)), ft = k.bone('ft' + i, tib, W(L, ...AN)), cap = k.bone('cap' + i, tib, W(L, ...KN)), arm = k.bone('arm' + i, cox, W(L, ...J1)), arn = k.bone('arn' + i, arm, W(L, HANG[0] * v.vessel, VY + HANG[1])), sa = k.bone('sa' + i, tib, W(L, 3.93, 1.74, 0.06)), sb = k.bone('sb' + i, ft, W(L, FT - 0.77, 0.1, 0.06)), drip = k.bone('drip' + i, ft, W(L, FT, 0.05)), drop = k.bone('drop' + i, ft, W(L, FT, 0.05));
      k.bones[arm].to = W(L, HANG[0] * v.vessel, VY + HANG[1]); k.leg({ upper: fem, lower: tib, foot: ft, tip: W(L, FT, 0), pole: norm(W(L, 0.87, 0.5)), phase: i / 3, runPhase: i / 3, heel: 0.3 });
      return { L, cox, fem, tib, ft, cap, arm, arn, sa, sb, drip, drop };
    });
    // Each fan bone has two shadows, one for each face of the fan: moved far off along the normal, they lift a thin film of light through the scales.
    const glim = new Map([[fan, [0, 1.6]], [fb[0], [-1.6, 1.8]], [fb[1], [-2.6, 0.6]], [fb[2], [1.6, 1.8]], [fb[3], [2.6, 0.6]]].map(([b, xy], i) => [b, [0, 1].map(s => { const g = k.bone('glim' + s + i, b, k.bones[b].at); k.bones[g].out = mul(F.nor(...xy), s ? -1 : 1); return g; })]));
    if (k.dry) return;

    // ---- the bones as paths and profiles, all read off one leg
    const g = v.heft, cx = curve([[0.4, 5.84], [0.76, 5.76], [1.17, 5.57], [1.6, 5.25], [1.935, 4.875]]), fm = curve([[2.29, 4.83], [2.64, 4.46], [3.01, 4.03], [3.35, 3.65], [3.6, 3.32], [3.77, 3.05]]), tb = curve([[3.96, 2.67], [4.02, 2.25], [4.13, 1.65], [4.26, 1.06], [4.34, 0.52]]), am = curve([J1, [mix(J1[0], HANG[0] * v.vessel, 0.46) - 0.02, mix(J1[1], VY + HANG[1], 0.5) - 0.05], [HANG[0] * v.vessel, VY + HANG[1]]]);
    const lx = cx.len, lf = fm.len, lt = tb.len, la = am.len, cup = (at, s, r, deep = 0.2) => far ? [[at, 0.02]] : [[at + s * deep, 0.02], [at + s * deep * 0.8, r * 0.45], [at + s * deep * 0.3, r * 0.76], [at - s * 0.015, r * 0.9]], prof = q => curve(q.map(([a, b]) => [a, b * g]));
    const pc = prof([[-0.02, 0], [0.005, 0.2], [0.05, 0.33], [0.13, 0.4], [0.23, 0.395], [0.4, 0.35], [0.65, 0.31], [0.95, 0.292], [lx - 0.5, 0.31], [lx - 0.28, 0.365], [lx - 0.1, 0.435], [lx - 0.02, 0.435], ...cup(lx, -1, 0.42).reverse()]);
    const pf = prof([...cup(0, 1, 0.36), [0.03, 0.385], [0.1, 0.42], [0.35, 0.45], [0.7, 0.4], [1.02, 0.335], [1.35, 0.285], [1.7, 0.272], [lf - 0.38, 0.3], [lf - 0.15, 0.38], [lf - 0.04, 0.4], ...cup(lf, -1, 0.39).reverse()]);
    pf.kn = 0; for (let i = 0, on = 0; i <= 400; i++) { const u = i / 400 * pf.len, [d, q] = pf.at(u); if (q > 0.38 * g) on = 1; if (on && d > 0.1) { pf.kn = u; break; } } // where the outer face begins, past the cup
    const pt = prof([...cup(0, 1, 0.375), [0.03, 0.39], [0.1, 0.4], [0.35, 0.345], [0.7, 0.285], [1.1, 0.255], [1.5, 0.255], [lt - 0.32, 0.295], [lt - 0.12, 0.365], [lt - 0.03, 0.365], ...cup(lt, -1, 0.35, 0.12).reverse()]);
    // the arm starts at the centre of the ball: a true socket, hollow inside, with its rim a fixed 0.24 m out
    const pa = prof([[0.34, 0.02], [0.33, 0.18], [0.27, 0.275], [0.235, 0.31], [0.25, 0.352], [0.31, 0.362], [0.42, 0.315], [0.58, 0.23], [0.8, 0.178], [la - 0.42, 0.175], [la - 0.2, 0.225], [la - 0.05, 0.285], [la + 0.04, 0.285], [la + 0.1, 0.2], [la + 0.11, 0]]);

    // ---- light that cannot get in: a few plain solids stand for the whole animal
    const sol = [], cap3 = (a, b, q) => { const d = sub(b, a); sol.push([a, d, dot(d, d) || 1e-6, q]); };
    for (const { L } of legs) { const run = (c, pr, n, e = 0.86) => { for (let i = 0; i < n; i++) { const a = i / n * c.len, b = (i + 1) / n * c.len, q = d => { let m = 9; for (let j = 0; j <= 24; j++) { const [x, y] = pr.at(j / 24 * pr.len); if (Math.abs(x - d) < 0.25 && y > 0.1) m = Math.min(m, y); } return m > 8 ? 0.2 : m; }; cap3(W(L, ...c.at(a)), W(L, ...c.at(b)), q((a + b) / 2) * e); } }; run(cx, pc, 3); run(fm, pf, 3); run(tb, pt, 2); run(am, { len: pa.len, at: q => { const [d, e] = pa.at(q); return [d, d < 0.45 ? Math.min(e, 0.25) : e]; } }, 1); cap3(W(L, ...J1), W(L, J1[0] + 0.15, J1[1] - 0.08), 0.26); cap3(W(L, ...KN), W(L, ...KN), 0.24); cap3(W(L, FT, 0.02), W(L, FT, 0.3), 0.3); }
    cap3([0, HUB + 0.1, 0], [0, HUB - 0.05, 0], 0.36); cap3([0, VY - 0.7, 0], [0, VY + 0.8, 0], 0.27); for (let i = 0; i < 6; i++) { const a = i * PI / 3, b = a + PI / 3, q = VR - 0.42; cap3([S(a) * q, VY, C(a) * q], [S(b) * q, VY, C(b) * q], 0.3); } for (const t of [-1.3, -0.8, -0.35, 0.35, 0.8, 1.3]) cap3(F.ray(t, 0.1), F.ray(t, 0.8), 0.05);
    const occ = (p, n) => { let oc = 0, wt = 1; for (const t of [0.07, 0.18, 0.4, 0.8]) { const x = p[0] + n[0] * t, y = p[1] + n[1] * t, z = p[2] + n[2] * t; let m = t; for (const [a, d, l, q] of sol) { const X = x - a[0], Y = y - a[1], Z = z - a[2], h = clamp((X * d[0] + Y * d[1] + Z * d[2]) / l, 0, 1), e = Math.hypot(X - d[0] * h, Y - d[1] * h, Z - d[2] * h) - q; if (e < m) m = e; } oc += wt * Math.max(0, t - m) / t; wt *= 0.75; } return clamp(1 - oc * 0.3, 0.3, 1); };

    // heat light: what the two mouths of the vessel throw on everything that faces them. It breathes with the vessel.
    const warm = m => (p, n) => { let e = 0; for (const [y, w] of [[VY + 0.95, 1], [VY - 0.95, 0.75]]) { const x = -p[0], h = y - p[1], z = -p[2], l = Math.hypot(x, h, z) + 1e-6; e += w * Math.max(0, (n[0] * x + n[1] * h + n[2] * z) / l * 0.85 + 0.15) / (1 + 0.6 * Math.pow(l, 1.55)); } return m * Math.min(0.02, e * 0.029); }, lit = warm(1), litF = warm(1.6);

    // ---- legs
    const near = (d, c, w) => peak(d - c, w * w), side = a => Math.abs(Math.atan2(S(a), C(a))), peak = (x, w) => Math.exp(-x * x / w);
    // Every long bone has the same section: a rounded outer face between two crests, a dished flank below each crest, a worn keel under that, a hollow, and a round inner edge.
    const half0 = [[0, 0.36, 0.6, 0.86, 1.18, 1.48, 1.66, 1.83, 2.05, 2.35, 2.72], [0, 0.62, 1.2, 1.68, 2.2], [0.5, 1.2, 1.7, 2.4]][k.lod], VS = [...half0, ...(far ? [] : [PI]), ...half0.filter(a => a > 0).reverse().map(a => TAU - a)];
    const keel = (a, m = 1) => { const b = side(a); return 1 + m * (0.14 * peak(b - 1.66, 0.055) - 0.17 * peak(b - 2.2, 0.11) + 0.08 * peak(b - 0.6, 0.045) - 0.085 * peak(b - 1.15, 0.07) + 0.02 * peak(b - PI, 0.2)); }, crest = (a, m) => m * 0.05 * peak(side(a), 0.05), lobe = c => 0.5 - c * c; // lobe: the flanks of a cup reach further over the joint than its outer and inner lips
    for (const [li, { L, ...b }] of legs.entries()) {
      const u = L.s, cf = { slant: (d, c) => (0.12 * lobe(c) - 0.02 * c) * ss(lx - 0.6, lx, d), form: (d, a) => keel(a, 1.7 * ss(0.02, 0.3, d)) + crest(a, ss(0.05, 0.25, d) * ss(lx - 0.15, lx - 0.7, d)) + 0.05 * ss(lx - 0.5, lx, d) * C(2 * a) };
      const ff = { slant: (d, c) => -0.24 * c * ss(0.95, 0, d) - 0.2 * lobe(c) * ss(0.6, 0, d) + (0.17 * lobe(c) + 0.03 * c) * ss(lf - 0.6, lf, d), form: (d, a) => keel(a, mix(0.75, 1.05, ss(0.2, 0.9, d))) + 0.05 * ss(0.7, 0, d) * C(2 * a) + 0.04 * ss(lf - 0.5, lf, d) * C(2 * a) };
      const tf = { slant: (d, c) => -0.22 * lobe(c) * ss(0.65, 0, d) + (0.24 * lobe(c) + 0.08 * c) * ss(lt - 0.6, lt, d), form: (d, a) => keel(a, 1.05) + 0.06 * ss(0.6, 0, d) * C(2 * a) };
      shaft(k, L, cx, pc, N(28), VS, { w: b.cox, occ, lit, ...cf }); shaft(k, L, fm, pf, N(34), VS, { w: b.fem, occ, lit, ...ff }); shaft(k, L, tb, pt, N(33), VS, { w: b.tib, occ, lit, dent: 0.06, ...tf });
      shaft(k, L, am, pa, N(21), N(16, 5), { bend: d => { const e = ss(0.55, la - 0.35, d); return [[b.arm, 1 - e], [b.arn, e]]; }, occ, lit, dent: 0.025, w0: 7, w1: 20, slant: (d, c) => -0.05 * lobe(c) * ss(0.5, 0.25, d), form: (d, a) => 1 + 0.12 * near(d, 0.8, 0.4) * peak(side(a) - 1.5, 0.12) + 0.1 * ss(la - 0.35, la, d) * C(2 * a) });
      // joints: a blue steel ball at the shoulder, a kneecap over folded sinew at the knee, more sinew at the ankle
      egg(k, W(L, ...J1), [0.4 * g, 0.4 * g, 0.4 * g], [L.o, [0, 1, 0], u], N(10, 4), N(19, 6), { w: b.cox, region: R.FIN, occ, lit: litF, dent: 0.02, wear: 0.15, s: 0.04, mot: 0.12 });
      const bel = curve([[KN[0] - 0.17, KN[1] + 0.27], [KN[0], KN[1]], [KN[0] + 0.03, KN[1] - 0.32]]), n1 = N(20, 5); loft(k, Array.from({ length: n1 }, (_, i) => i / (n1 - 1) * bel.len), N(16, 6), (q, a) => { const c = bel.at(q), T = bel.dir(q), f = q / bel.len, e = 0.268 * g * (1 + 0.1 * Math.pow(Math.abs(S((f * 4 + 0.35 * C(a) * S(f * PI)) * PI)), 0.7)); return W(L, c[0] - T[1] * C(a) * e, c[1] + T[0] * C(a) * e, S(a) * e); }, { eps: 0.016, occ, w0: 9, w1: 26, wear: 0.4, s: 0, rad: () => 0.26, q: (q, a) => { const f = q / bel.len, fold = 1 - Math.pow(Math.abs(S((f * 4 + 0.35 * C(a) * S(f * PI)) * PI)), 0.7); return { glow: 0.085 * fold * fold * ss(0.05, 0.2, f) * ss(0.98, 0.85, f), w: [[b.fem, 1 - ss(0.15, 0.85, f)], [b.tib, ss(0.15, 0.85, f)]] }; } });
      const cn = norm(W(L, 0.95, 0.32)), cu = norm(sub([0, 1, 0], mul(cn, cn[1]))); plate(k, mad(W(L, KN[0] + 0.02, KN[1] + 0.05), cn, 0.235 * g), cu, cn, a => [0.27 * g * Math.sign(C(a)) * Math.pow(Math.abs(C(a)), 0.82) * (1 + 0.1 * S(a)), g * (S(a) > 0 ? 0.37 : 0.33) * Math.sign(S(a)) * Math.pow(Math.abs(S(a)), 0.88)], 0.15, [1.5, 0.75], N(9, 4), N(22, 7), { w: b.cap, region: R.FIN, occ, dent: 0.03, wear: 0.45, s: 0.04, mot: 0.15, w0: 11, w1: 32 });
      const ank = curve([[0.38, 0.27], [0.34, 0.33], [0.29, 0.355], [0.31, 0.4], [0.262, 0.44], [0.285, 0.485], [0.25, 0.53], [0.25, 0.66]]); loft(k, ank.loops(N(18, 5)), N(16, 6), (q, a) => { const [e, y] = ank.at(q); return W(L, FT - 0.02 + C(a) * e, y, -S(a) * e); }, { eps: 0.016, occ, w0: 9, w1: 26, wear: 0.4, s: 0.02, rad: q => ank.at(q)[0], q: (q, a, p) => ({ glow: 0.075 * Math.max(peak(p[1] - 0.355, 0.0005), peak(p[1] - 0.44, 0.0005)), w: [[b.ft, 1 - ss(0.36, 0.56, p[1])], [b.tib, ss(0.36, 0.56, p[1])]] }) });
      const stud = (on, d, a, rr, pk, w) => {
        const p = on(d, a), e = 0.03, n = norm(cross(sub(on(d, a + 0.1), on(d, a - 0.1)), sub(on(d + e, a), on(d - e, a)))), tg = sub(on(d + e, a), on(d - e, a)), x = norm(mad(tg, n, -dot(tg, n))), y = cross(n, x), sp = curve([[1.95, -0.14], [1.4, 0.05], [1.02, 0.34 * pk], [0.74, 0.74 * pk], [0.36, 0.96 * pk], [0, pk]].map(([a, b]) => [a * rr, b * rr]), 30), fine = l0 && rr > 0.06;
        loft(k, sp.loops(fine ? 6 : l0 ? 4 : 3), fine ? 12 : l0 ? 7 : 5, (q, a) => { const [e, z] = sp.at(q), f = 1 + 0.07 * S(a * 2 + d * 40) + 0.05 * S(a * 3 + d * 71); return add(mad(p, n, z - 1.5 * e * e), add(mul(x, C(a) * e * f), mul(y, S(a) * e * f))); }, { w, eps: rr * 0.22, rad: q => sp.at(q)[0], q: q => ({ s: mix(0.12, 0.66, ss(0.2, 0.95, sp.at(q)[1] / rr / pk)) }), wear: 0.35, w0: 16, w1: 60, occ, lit });
      };
      // growths crowd the outer face of the upper leg, biggest at the top: [distance, angle, size], each repeated on the far flank
      const skin = limb(L, fm, pf, ff), KB = [[0.1, 0.04, 0.125], [0.4, 0.74, 0.112], [0.2, 1.26, 0.1], [0.38, 0.1, 0.095], [0.22, 0.4, 0.07], [0.5, 1.14, 0.068], [0.62, 0.48, 0.066], [0.63, 0.02, 0.07], [0.66, 0.84, 0.056], [0.1, 0.92, 0.05], [0.8, 0.64, 0.048], [0.92, 0.94, 0.044], [0.86, 0.08, 0.046], [0.74, 1.12, 0.038], [0.98, 0.34, 0.04]].flatMap(q => (q[1] > 0.3 ? [q, [q[0] + 0.05, -q[1] - 0.06, q[2] * 0.94]] : [q]));
      KB.slice(0, far ? 3 : k.lod ? 8 : v.knobs + 3).forEach(([d, a, rr], i) => stud(skin, pf.kn + 0.08 + d + 0.07 * (rnd[i] - 0.5), a + 0.2 * (rnd[i + 26] - 0.5), rr * (0.88 + 0.26 * rnd[i + 52]), i < 2 ? 1.12 : 0.9, b.fem));
      if (l0) for (let i = 0; i < 2; i++) stud(limb(L, cx, pc, cf), 0.62 + 0.75 * i + 0.25 * rnd[i + 110 + li * 2], (i ? 0.75 : -0.6) * (li === 1 ? -1 : 1) + 0.2 * rnd[i + 120 + li * 2], 0.045 + 0.012 * i, 0.95, b.cox);
      foot(k, L, b, { N, far, occ, lit, rnd, l0 });
      // the strut: a sleeve on the shin and a rod from the foot that slides in it
      const m = k.bones[b.sa].at, f = k.bones[b.sb].at, dir = norm(sub(f, m)), sx = norm(cross(dir, u)), sy = cross(dir, sx), rod = (pr, w, n) => { const c = curve(pr, 40); loft(k, c.loops(N(n, 4)), N(10, 4), (q, a) => { const [d, e] = c.at(q); return add(mad(m, dir, d), add(mul(sx, C(a) * e), mul(sy, S(a) * e))); }, { w, eps: 0.014, rad: q => c.at(q)[1], w0: 14, w1: 40, wear: 0.5, s: 0.18, occ, lit }); }, D = len(sub(f, m));
      rod([[-0.16, 0], [-0.12, 0.07], [0.02, 0.1], [0.36, 0.092], [0.46, 0.098], [0.475, 0.066], [0.5, 0.078], [0.6, 0.078], [0.63, 0.05], [0.63, 0]], b.sa, 16); rod([[0.3, 0.03], [0.32, 0.047], [D - 0.14, 0.05], [D - 0.07, 0.07], [D + 0.02, 0.08], [D + 0.08, 0]], b.sb, 9);
    }

    // ---- hub: one dark muscle under the root of the fan, three-lobed towards the legs
    egg(k, [0, HUB + 0.02, 0], [0.44, 0.46, 0.44], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], N(12, 5), N(24, 7), { w: body, occ: (p, n) => 0.75 * occ(p, n), lit, dent: 0.09, s: 0.3 }); egg(k, [0, HUB - 0.33, 0.02], [0.4, 0.26, 0.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], N(9, 4), N(18, 6), { w: body, occ, lit, dent: 0.06, s: 0.3 });

    vessel(k, v, { ves, heart, lamps, eyeAt, VR, N, far, l0, occ, lit }); crown(k, v, F, fan, fb, { N, far, l0, occ, glim });
  },
  pose(p, c) { move(p, c); }
};

// ---- colours. Dark bronze and gunmetal at home; each world only leans on the hue.
function skins(k, P, v) {
  const cold = P.kind === 'glacial', tint = (c, q, t) => mix3(c, mul(q, (c[0] + c[1] + c[2]) / Math.max(0.05, q[0] + q[1] + q[2])), t), rock = P.rock[1], warm = P.kind === 'ember' ? 0 : 0.6, lean = (a, b) => mix3(a, b, warm);
  const gun = tint(lean([0.07, 0.088, 0.122], [0.086, 0.093, 0.112]), rock, 0.05), flank = tint(lean([0.082, 0.066, 0.132], [0.092, 0.078, 0.122]), rock, 0.05), bronze = tint(mix3([0.36, 0.262, 0.187], [0.345, 0.272, 0.202], v.hue), P.sand, cold ? 0.3 : 0.1), steel = tint(lean([0.142, 0.19, 0.252], [0.158, 0.18, 0.21]), P.sea[0], 0.03), plum = tint(lean([0.094, 0.122, 0.188], [0.112, 0.118, 0.152]), rock, 0.05);
  const heat = mix3([1, 0.36, 0.09], [1, 0.5, 0.16], v.heat), violet = mix3([0.26, 0.2, 1], [0.36, 0.22, 1], v.hue), soil = mix3(P.soil, P.sand, 0.35), sum = soil[0] + soil[1] + soil[2], mud = mul(mix3(soil, mul([0.4, 0.33, 0.27], sum), 0.5), (cold ? 0.3 : 0.17) / sum);
  const metal = { pattern: PATTERN.FADE, scale: 4.6, sharp: 0.25, metal: 0.52, counter: 0.06, bump: BUMP.PORES }, ember = { glow: heat, glowAmt: 4, pulse: PULSE.BREATHE, pulseSpeed: 0.13, pulseFreq: 0 };
  // c is the oil film on faces that look down: blue-violet on the bones, wet black mud under the feet
  k.skin(R.BODY, { ...metal, ...ember, a: gun, b: bronze, c: flank, rough: 0.35, irid: 0.08, counter: 0.4, bumpScale: 5, bumpAmt: 0.27 });
  k.skin(R.BELLY, { ...metal, ...ember, a: mul(mix3(bronze, gun, 0.35), 0.36), b: mud, c: mul(mud, 0.3), rough: 0.4, metal: 0.3, irid: 0.03, counter: 0.75, bumpScale: 7, bumpAmt: 0.6 });
  // the fan: pewter, plum in drifts, and a teal that only comes out of the sheen. Its seams carry a slow wave of heat.
  const fan = { ...metal, b: mix3(bronze, [0.62, 0.6, 0.58], 0.35), c: gun, rough: 0.35, metal: 0.68, irid: 0.18, counter: 0, bumpScale: 5, bumpAmt: 0.3, glow: heat, glowAmt: 2.2, pulse: PULSE.WAVE, pulseSpeed: 0.16, pulseFreq: 2 };
  k.skin(R.FIN, { ...fan, a: steel });
  // HORN and SHELL also make the film of light that rises through the scales: a wave that sets out teal at the root and ends violet at the rim and the horns
  k.skin(R.SHELL, { ...fan, a: plum, glow: [0.52, 0.34, 1], glowAmt: 9, pulse: PULSE.BREATHE, pulseFreq: 13 }).skin(R.HORN, { ...fan, a: steel, glow: [0.42, 1, 0.94], glowAmt: 6, pulse: PULSE.BREATHE, pulseFreq: 13 });
  k.skin(R.GLOW, { a: mul(violet, 0.12), b: violet, c: violet, rough: 0.16, glow: violet, glowAmt: 2.1, pulse: PULSE.STEADY, counter: 0 });
  k.skin(R.CREST, { ...ember, a: mul(gun, 0.4), b: mul(gun, 0.3), c: gun, rough: 0.8, counter: 0, glowAmt: 1.6, pulseFreq: 0.35 });
}

// ---- a foot: a wide shallow cone with eight openings, a thick worn rim, and mud that hangs from it
function foot(k, L, b, { N, far, occ, lit, rnd, l0 }) {
  const at = (a, q, y) => W(L, FT + C(a) * q, y - 0.045, -S(a) * q), top = q => 0.095 + 0.27 * Math.pow(clamp((0.9 - q) / 0.56, 0, 1.2), 1.12), dirt = (p, y) => sat(0.95 - (y - 0.02) * 3.2 + 1.1 * fbm(p, 3.4)), X = k.x, w = [[b.ft, 1]];
  const AN8 = l0 ? [15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345] : [0, 45, 90, 135, 180, 225, 270, 315], M = AN8.length, RG = l0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 4], half = PI / 8, sq = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  if (far) loft(k, [0, 0.14, 0.44, 0.6], 16, (q, a) => at(a, 0.93 - q, q < 0.01 ? 0.02 : q < 0.5 && C(a * 8) < 0 ? 0.03 : top(0.93 - q)), { region: R.BELLY, w, eps: 0.05, rad: q => 0.93 - q, wear: 0, occ, lit, q: (q, a, p) => ({ s: dirt(p, p[1]), ao: q > 0.01 && q < 0.5 && C(a * 8) < 0 ? 0.06 : 1 }) }); // every other wedge sinks in, like the openings
  else for (let s = 0; s < 8; s++) {
    const m0 = (s + 0.5) * PI / 4, V = []; for (let i = 0; i <= M; i++) {
      const a = AN8[i % M] * DEG, x = C(a), y = S(a), m = Math.max(Math.abs(x), Math.abs(y)), Q = 0.6 + y / m * 0.27, A = m0 + x / m * half, q = 0.635 + sq(y, 0.62) * 0.175, hw = half - 0.075 / q, B = m0 + sq(x, 0.62) * hw, q2 = 0.635 + sq(y, 0.62) * 0.15, B2 = m0 + sq(x, 0.62) * (hw - 0.02 / q2);
      V.push([[A, Q, top(Q)], [mix(A, B, 0.72), mix(Q, q, 0.72), top(mix(Q, q, 0.72)) + 0.012], [B, q, top(q) - 0.008], [B2, q2, top(q2) - 0.05], [B2, q2, 0.0], [A, Q, -0.02]]);
    }
    const st = X.p.length / 3, R1 = RG.length; for (let i = 0; i <= M; i++) for (const j of RG) { const e = V[i], pt = q => at(q[0], q[1], q[2]), a = V[(i + 1) % M], d = V[(i + M - 1) % M], jn = e[Math.min(5, j + 1)], jp = e[Math.max(0, j - 1)], p = pt(e[j]); let n = cross(sub(pt(jn), pt(jp)), sub(pt(a[j]), pt(d[j]))); n = norm(n); if (j === 0) n = norm(mix3(n, [0, 1, 0], 0.6)); if (j === 5) n = [0, -1, 0]; k.vtx(p, n, w, { region: R.BELLY, glow: j < 3 ? lit(p, n) : 0, s: j === 1 || j === 2 ? dirt(p, e[j][2]) * 0.6 : dirt(p, e[j][2]), ao: [0.95, 1, 0.9, 0.42, 0.2, 0.35][j] * (j < 3 ? occ(p, n) : 1) }); }
    for (let i = 0; i < M; i++) for (let j = 0; j < R1 - 1; j++) { const a = st + i * R1 + j; X.i.push(a, a + R1, a + R1 + 1, a, a + R1 + 1, a + 1); }
  }
  if (far) return;
  const lip = curve([[0.84, 0.0], [0.835, 0.075], [0.86, 0.125], [0.9, 0.115], [0.935, 0.06], [0.93, -0.01], [0.88, -0.05], [0.82, -0.04], [0.84, 0.0]].reverse()); loft(k, lip.loops(l0 ? 7 : 5), l0 ? 32 : 16, (q, a) => { const [e, y] = lip.at(q), z = at(a, e, y), o = fbm(z, 4) * 0.05; return at(a, e + o, y + o * 0.6); }, { region: R.BELLY, w, eps: 0.012, rad: q => lip.at(q)[0], wear: -0.35, w0: 10, w1: 30, q: (q, a, p) => ({ s: dirt(p, p[1]) * ss(-0.02, 0.1, p[1]), ao: p[1] < 0 ? 0.6 : 1 }) });
  const col = curve([[0.0, 0.1], [0.3, 0.06], [0.36, 0.2], [0.36, 0.33], [0.4, 0.375], [0.36, 0.42], [0.28, 0.43]]); loft(k, col.loops(N(8, 5)), N(18, 8), (q, a) => { const [e, y] = col.at(q); return at(a, e, y); }, { region: R.BELLY, w, eps: 0.016, rad: q => col.at(q)[0], wear: -0.2, occ, lit, q: (q, a, p) => ({ s: dirt(p, p[1]) * 0.7 }) });
  // clots and fat threads of mud under the rim, each with a bead at its end, and drops that let go: all hidden in the ground while the foot stands
  const n = l0 ? 9 : 5; for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd[i] * 0.45, q = i % 4 === 3 ? 0.4 + 0.2 * rnd[i + 20] : 0.87, h = 0.17 + 0.4 * rnd[i + 40] * Math.sqrt(rnd[i + 60]), z = at(a, q, -0.01), c = curve([[0, 0.085], [0.16, 0.056], [0.45, 0.032], [0.7, 0.024], [0.86, 0.046], [0.96, 0.036], [1, 0]].map(([y, e]) => [y * h, e]), 24); loft(k, c.loops(l0 ? 6 : 4), l0 ? 4 : 3, (u, t) => { const [y, e] = c.at(u); return [z[0] + C(t) * e, z[1] - y, z[2] + S(t) * e]; }, { region: R.BELLY, w: b.drip, eps: 0.008, rad: u => c.at(u)[1], wear: 0, s: 0.3 }); }
  if (l0) for (let i = 0; i < 4; i++) { const a = (i + 0.2 + 0.7 * rnd[i + 130]) * PI / 2, e = 0.09 + 0.05 * rnd[i + 134]; egg(k, at(a, 0.84, -0.045), [e * 1.5, e * 0.75, e], [[-S(a) * L.o[0] - C(a) * L.s[0], 0, -S(a) * L.o[2] - C(a) * L.s[2]], [0, 1, 0], [C(a) * L.o[0] - S(a) * L.s[0], 0, C(a) * L.o[2] - S(a) * L.s[2]]], 5, 6, { region: R.BELLY, w, eps: 0.02, dent: 0.05, wear: 0, s: 0.25 }); }
  for (let i = 0; i < (l0 ? 5 : 3); i++) { const a = rnd[i + 80] * TAU, q = 0.86 * Math.sqrt(0.3 + 0.7 * rnd[i + 90]), z = at(a, q, -0.14 - 0.35 * rnd[i + 100]); egg(k, z, [0.036, 0.062, 0.036], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 4, l0 ? 4 : 3, { region: R.BELLY, w: b.drop, eps: 0.008, wear: 0, s: 0.3 }); }
}

// ---- the vessel: a lobed ring with a seam of lights, and a ribbed flue above and below round a hot core
function vessel(k, v, { ves, heart, lamps, eyeAt, VR, N, far, l0, occ, lit }) {
  const y0 = VY, q0 = v.vessel, lob = 18, Rg = [[0.44, 0.31], [0.5, 0.34], [0.62, 0.365], [0.82, 0.35], [1.0, 0.27], [1.125, 0.13], [1.165, 0.04], [1.15, 0], [1.165, -0.04], [1.125, -0.13], [1.0, -0.26], [0.82, -0.335], [0.62, -0.35], [0.48, -0.33], [0.42, -0.3]].map(([a, b]) => [a * q0, b]), c = curve(Rg, 160);
  const cut = a => 1 - ss(0, 0.3, Math.abs(S(a * lob / 2))), nv = far ? 16 : l0 ? 72 : 36; loft(k, c.loops(N(20, 6)), nv, (u, a0) => { const a = a0 - 0.88 * S(a0 * lob) / lob, [e, y] = c.at(u), z = 0.35 * (Math.pow(Math.abs(S(a * lob / 2)), 0.8) - 1) - cut(a), m = 0.042 * z * ss(0.38, 0.62, e) * (0.35 + 0.65 * ss(0.03, 0.12, Math.abs(y))), T = c.dir(u); const p = [S(a) * (e + T[1] * m), y0 + y - T[0] * m, -C(a) * (e + T[1] * m)], o = fbm(p, 3.5) * 0.035; return [p[0] + S(a) * o, p[1] + o * Math.sign(y) * 0.6, p[2] - C(a) * o]; }, { w: ves, occ, lit, eps: 0.022, w0: 6, w1: 24, wear: 0.4, s: 0.06, rad: u => c.at(u)[0], q: (u, a0, p) => { const g = cut(a0 - 0.88 * S(a0 * lob) / lob), e = Math.hypot(p[0], p[2]) / q0; return { ao: 1 - 0.55 * g, glow: p[1] > y0 ? g * ss(0.86, 0.6, e) * 0.22 : g * ss(0.75, 0.5, e) * 0.12 }; } });
  // flues: broad ribs that flare into the ring and close to a plain band at a flat cut mouth, with real slots between them where the heat shows
  for (const sg of [1, -1]) {
    const pr = sg > 0 ? [[0.62, 0.27], [0.5, 0.36], [0.41, 0.48], [0.35, 0.62], [0.318, 0.77], [0.305, 0.92]] : [[0.58, 0.24], [0.47, 0.35], [0.395, 0.47], [0.345, 0.6], [0.318, 0.74], [0.305, 0.88]], f = curve(pr.map(([a, b]) => [a * q0, b]), 40), H = f.at(f.len), n = far ? 12 : v.ribs, Q = far ? [0, 0.5, 1] : l0 ? [0, 0.22, 0.48, 0.68, 0.77, 1] : [0, 0.45, 0.76, 1], gap = far ? [0.8, 0.8, 1] : l0 ? [0.6, 0.55, 0.62, 0.78, 1.01, 1.01] : [0.6, 0.62, 1.01, 1.01], J = Q.length - 1, X = k.x;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, o = [S(a), 0, -C(a)], s = [C(a), 0, S(a)], st = X.p.length / 3; for (let j = 0; j <= J; j++) { const [e, y] = f.at(Q[j] * f.len), hw = gap[j] * PI * e / n, d = 0.09 * q0, T = f.dir(Q[j] * f.len), out = norm([o[0] * T[1], -T[0] * sg, o[2] * T[1]]), pt = (x, z) => [o[0] * (e - z) + s[0] * x, y0 + sg * y, o[2] * (e - z) + s[2] * x], ao = 0.95 * (sg > 0 ? 1 : 0.75), top = ss(0.72, 1, Q[j]); for (const [x, z, nn, sh, wr] of (l0 ? q => q : q => [q[0], q[2], q[3], q[5]])([[-hw, d, mul(s, -1), 0.3, 0], [-hw, 0.014 * (1 - 0.7 * top), mul(s, -1), 0.7, 0.1], [-hw * 0.72, 0, norm(add(out, mul(s, -0.35 * (1 - top)))), ao, 0.22], [hw * 0.72, 0, norm(add(out, mul(s, 0.35 * (1 - top)))), ao, 0.22], [hw, 0.014 * (1 - 0.7 * top), s, 0.7, 0.1], [hw, d, s, 0.3, 0]])) { const p = pt(x, z); k.vtx(p, nn, ves, { region: R.BODY, s: sat(0.02 + wr * (1 - 0.5 * top) + 0.4 * fbm(p, 3)), ao: sh * mix(0.55, 1, ss(0, 0.4, Q[j])), glow: Math.max(z > 0.05 ? 0.16 * (1 - 0.5 * Q[j]) : 0, lit(p, nn)) }); } } for (let j = 0; j < J; j++) for (let q = 0, w = l0 ? 6 : 4; q < w - 1; q++) { const a = st + j * w + q; X.i.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } }
    // the cut mouth: a flat ring, hot on its inner edge
    const lip = curve([[-0.085, -0.13], [-0.082, -0.004], [-0.07, 0.003], [-0.004, 0.003], [0.005, -0.012]], 60), Lp = far ? [0, 0.5, 1] : [0, 0.6, 0.66, 0.94, 1]; loft(k, Lp.map(q => q * lip.len), N(24, 8), (u, a) => { const [e, y] = lip.at(u); return [S(a) * (H[0] + e), y0 + sg * (H[1] + y), -C(a) * sg * (H[0] + e)]; }, { w: ves, eps: 0.006, wear: 0, s: 0.12, rad: () => H[0], q: u => ({ glow: 0.2 * ss(0.72, 0.4, u / lip.len) }) });
    // core: glows hardest near the ring and cools towards the mouth
    const cr = curve([[0.46, 0.25], [0.34, 0.42], [0.25, 0.6], [0.21, H[1] - 0.08]].map(([a, b]) => [a * q0, b]).reverse(), 30); loft(k, cr.loops(N(7, 3)), N(16, 6), (u, a) => { const [e, y] = cr.at(u); return [S(a) * e, y0 + sg * y, -C(a) * sg * e]; }, { region: R.CREST, w: ves, rad: u => cr.at(u)[0], wear: 0, s: 0.3, q: u => ({ glow: mix(0.4, 0.95, u / cr.len), ao: 0.4 }) });
  }
  // the heart: an ember in the upper flue that lifts when the animal calls or shows
  egg(k, [0, VY + 0.62, 0], [0.19 * q0, 0.13, 0.19 * q0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], N(9, 4), N(18, 6), { region: R.CREST, w: heart, wear: 0, s: 0.6, glow: 1 }); egg(k, [0, VY - 0.66, 0], [0.19 * q0, 0.1, 0.19 * q0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], N(7, 4), N(16, 6), { region: R.CREST, w: ves, wear: 0, s: 0.4, glow: 0.7 });
  // lights: a worn collar, dark violet glass, and a bright pupil on its own bone
  for (let i = 0; i < LIGHTS; i++) {
    const a = eyeAt(i), o = [S(a), 0, -C(a)], s = [C(a), 0, S(a)], ce = [o[0] * (VR - 0.02), y0, o[2] * (VR - 0.02)], put = (x, y, z) => [ce[0] + s[0] * x + o[0] * z, ce[1] + y, ce[2] + s[2] * x + o[2] * z];
    if (!far) { const rr = curve([[0.062, -0.05], [0.064, 0.03], [0.08, 0.048], [0.102, 0.034], [0.115, -0.05]], 30); loft(k, rr.loops(l0 ? 5 : 3), l0 ? 12 : 7, (u, t) => { const [e, z] = rr.at(u); return put(C(t) * e, S(t) * e, z); }, { w: ves, region: R.FIN, eps: 0.009, w0: 20, w1: 60, wear: 0.4, s: 0.02, rad: u => rr.at(u)[0] }); }
    const orb = (z, q, w, a, b, o2) => loft(k, Array.from({ length: a }, (_, j) => j / (a - 1) * q * 1.7), b, (u, t) => put(S(u / q) * q * C(t), S(u / q) * q * S(t), z + C(u / q) * q), { region: R.GLOW, w, eps: 0.01, rad: u => S(u / q) * q, wear: 0, ...o2 });
    if (!far) orb(-0.012, 0.07, ves, l0 ? 4 : 3, N(11, 5), { glow: 0.17, s: 0.1 }); orb(0.036, far ? 0.04 : 0.035, lamps[i], l0 ? 4 : 3, N(9, 4), { glow: 1, s: 0.8 });
  }
}

// ---- the fan as a surface: angle from upright, share of the way to the rim, height above the middle sheet (towards the front)
function shell(v) {
  const rf = 3.2 * v.fan, y = 5.55, z = -0.2, e = 0.42, WIDE = 1.08, tip = v.horn * DEG, by = 0.075, slope = 13.6 * DEG, A0 = 80 * DEG;
  // lower edge: a broad root, a shallow arch over each shoulder, then a long sweep down into the horn
  const ET = [0, 0.25, 0.4, 0.53, 0.65, 0.78, 0.9, 1], EA = [80, 70, 63.5, 64, 71.5, 80.5, 88, 95.5].map((a, i) => (a + (v.horn - 95.5) * ET[i] ** 2) * DEG), D = ET.map((_, i) => { const g = j => (EA[j + 1] - EA[j]) / (ET[j + 1] - ET[j]); return i === 0 ? g(0) : i === 7 ? g(6) : (g(i - 1) + g(i)) / 2; });
  const edge = t => { let i = 0; while (i < 6 && t > ET[i + 1]) i++; const h = ET[i + 1] - ET[i], u = clamp((t - ET[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * EA[i] + (u3 - 2 * u2 + u) * h * D[i] + (3 * u2 - 2 * u3) * EA[i + 1] + (u3 - u2) * h * D[i + 1]; };
  const seam = t => A0 + slope * (1 - t), trim = t => Math.min(edge(t), seam(t)); // scales stop at the seam; a solid claw goes on from there
  const dz = (X, Y) => v.bowl * X * X + by * Y * Y, nor = (X, Y) => norm([2 * v.bowl * X, 2 * by * Y, -1]);
  // outline measured on the picture: a dome a little narrower than a half circle that flares out again into the horns
  const DP = [0.012, 0, 0.012, 0.036, 0.062, 0.08, 0.094, 0.098, 0.07, 0.002, -0.08, -0.16], dip = a => { const x = Math.min(Math.abs(a) / 0.2075, 8.99), i = Math.floor(x), u = x - i, [p, q, r, s] = DP.slice(i, i + 4); return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); };
  const xy = (a, t) => { const q = rf * t * (1 - dip(a) * ss(0.25, 0.95, t)); return [S(a) * q * WIDE, C(a) * q]; }, flat = (X, Y, h) => mad([X, y + Y, z + dz(X, Y)], nor(X, Y), h), thick = t => mix(0.17, 0.055, ss(0.1, 1, t));
  // spoke(b, t): the same surface measured from the root of the fan, where it hinges and where its finger bones start
  const spoke = (b, t) => { const q = (-e * C(b) + Math.sqrt(rf * rf - e * e * S(b) * S(b))) * t; return [S(b) * q * WIDE, e + C(b) * q]; };
  let tk = 0.5; for (let lo = 0.6, hi = 1, i = 0; i < 24; i++) { tk = (lo + hi) / 2; if (edge(tk) < seam(tk)) lo = tk; else hi = tk; } // where lower edge and seam meet
  return { y, z, e, rf, tk, tip, A0, slope, edge, trim, xy, flat, nor, thick, spoke, ray: (b, t) => flat(...spoke(b, t), 0) };
}
function crown(k, v, F, fan, fb, { N, far, l0, occ, glim }) {
  const X = k.x, J = 8, dA = 2 * F.A0 / v.cols, row = [0.14, 0.235, 0.313, 0.398, 0.499, 0.617, 0.752, 0.876, 1], lv = row.map((c, j) => { const w = j && j < J ? (row[j + 1] - row[j - 1]) * 0.085 : 0; return { a: c - w, b: c + w }; }); // seams between the rows, measured on the picture
  const wt = (x, Y) => { const y = Y - F.e, a = Math.atan2(x, y), s = a < 0 ? 0 : 2, m = Math.abs(a), p = ss(0.36, 0.84, m), q = ss(0.98, 1.46, m), e = ss(0.05, 0.35, Math.hypot(x, y)); return [[fan, 1 - p * e], [fb[s], p * e * (1 - q)], [fb[s + 1], p * e * q]].filter(z => z[1] > 0.004); };
  // lattice corner: level j (low or high of the zigzag), half-column h
  const corner = (j, hi, h) => { let a = h * dA / 2, t = hi ? lv[j].b : lv[j].a; if (j > 0 && j < J) { const w = (lv[j].b - lv[j - 1].b) || 0.1; a += dA * 0.16 * (h3(j, h, 11) - 0.5); t += w * 0.16 * (h3(j, h, 29) - 0.5); } else if (j === J && Math.abs(h) < v.cols) a += dA * 0.1 * (h3(j, h, 5) - 0.5); return [a, t]; };
  // trim a scale to the lower edge: corners close to it snap onto it, sides that cross it are cut there, and neighbours share the cuts
  const snap = ([a, t]) => { const E = F.trim(t), x = E - Math.abs(a); return Math.abs(x) < 0.3 * dA ? [E * (Math.sign(a) || 1), t, 0] : [a, t, x]; }, cross1 = (A, B) => { if (A[1] > B[1] || (A[1] === B[1] && A[0] > B[0])) [A, B] = [B, A]; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, x = F.trim(mix(A[1], B[1], m)) - Math.abs(mix(A[0], B[0], m)); if (x > 0 === A[2] > 0) lo = m; else hi = m; } return [mix(A[0], B[0], lo), mix(A[1], B[1], lo), 0]; };
  const trim = L => { const P = L.map(snap), O = []; P.forEach((A, a) => { const B = P[(a + 1) % P.length]; if (A[2] >= 0) O.push(A); if (A[2] * B[2] < 0) O.push(cross1(A, B)); }); return O.flatMap((A, a) => { const B = O[(a + 1) % O.length]; return A[2] === 0 && B[2] === 0 && (A[1] - F.tk) * (B[1] - F.tk) < -1e-7 ? [A, [F.edge(F.tk) * (Math.sign(A[0]) || 1), F.tk, 0]] : [A]; }); }, spot = (a, t, e) => { const p = F.xy(a, t); return { x: p[0], y: p[1], t, e: e && t > 0.14 ? 1 : 0, r: t > 0.99999 ? 1 : 0 }; };
  let reg = R.FIN; const push = (p, n, w, s, ao, glow) => { k.vtx(p, n, w, { region: reg, s: sat(s), ao, glow }); return X.p.length / 3 - 1; }, face = (a, b, c, n) => { const P = i => [X.p[i * 3], X.p[i * 3 + 1], X.p[i * 3 + 2]], g = cross(sub(P(b), P(a)), sub(P(c), P(a))); dot(g, n) > 0 ? X.i.push(a, b, c) : X.i.push(a, c, b); };
  if (far) { const st = X.p.length / 3, U = 10, V = 7; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const t = [0.15, 0.3, 0.42, 0.54, 0.66, 0.79, 0.9, 1][j], p = F.xy(F.edge(t) * (i / U * 2 - 1), t); push(F.flat(p[0], p[1], -F.thick(t)), mul(F.nor(...p), -1), wt(...p), 0.2, mix(0.6, 1, t), 0); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = st + i * (V + 1) + j; X.i.push(a, a + V + 1, a + V + 2, a, a + V + 2, a + 1); }
    for (const [rg, T] of [[R.HORN, [0.3, 0.52, 0.72]], [R.SHELL, [0.72, 0.86, 0.98]]]) {
      const s2 = X.p.length / 3; for (let i = 0; i <= 8; i++) for (const t of T) { const a = F.edge(t) * 0.95 * (i / 4 - 1), p = F.xy(a, t), w = wt(...p); k.vtx(F.flat(p[0], p[1], F.thick(t) - 0.012), F.nor(...p), [...w.map(([b, q]) => [b, q * (1 - FILM)]), [glim.get(w.reduce((m, e) => (e[1] > m[1] ? e : m))[0])[0], FILM]], { region: rg, s: 0.085 * t + 0.06 * Math.abs(a) / F.tip, glow: 0.07 }); }
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const a = s2 + i * 3 + j; X.i.push(a, a + 3, a + 4, a, a + 4, a + 1); }
    }
  }
  // one fitted scale from its outline Q. ridge: the two ends of its crest, for the long plates of the horns; they thin out by z.k towards the point.
  const scale = (Q, sd, i, j, cutAt, ridge) => {
    let ar = 0, cx = 0, cy = 0; for (let a = 0; a < Q.length; a++) { const A = Q[a], B = Q[(a + 1) % Q.length], z = A.x * B.y - B.x * A.y; ar += z; cx += (A.x + B.x) * z; cy += (A.y + B.y) * z; } if (Math.abs(ar) < 0.0012) return; cx /= 3 * ar; cy /= 3 * ar; reg = vn(cx / F.rf * 2.3 + 7, cy / F.rf * 2.3, 3) + 0.4 * h3(i, j, 51) + 0.62 * Math.abs(Math.atan2(cx, cy)) / F.tip + 0.15 * cx / F.rf - 0.2 * ss(0.5, 0.8, cy / F.rf) > 0.95 ? R.SHELL : R.FIN; const own = reg; const size = Math.sqrt(Math.abs(ar) / 2), n0 = mul(F.nor(cx, cy), sd), id = h3(i, j, 77), ax = ridge ? sub([...ridge[1], 0], [...ridge[0], 0]) : [cx, cy], rl = Math.hypot(ax[0], ax[1]) || 1, rx = ax[0] / rl, ry = ax[1] / rl, t0 = Q.reduce((s, z) => s + z.t, 0) / Q.length;
    const deep = mix(0.5, 1, ss(0.1, 0.42, t0)), H = z => F.thick(z.t) * (z.k ?? 1), HC = (x, y) => (ridge ? H(Q.reduce((b, z) => (Math.hypot(z.x - x, z.y - y) < Math.hypot(b.x - x, b.y - y) ? z : b))) : F.thick(t0)), P3 = (x, y, h) => F.flat(x, y, h * sd), tl = [(h3(i, j, 3) - 0.5) * 0.07, (h3(i, j, 4) - 0.5) * 0.06 + 0.04].map(z => (ridge ? 0 : z)), lift = (x, y) => { const X1 = x - cx, Y1 = y - cy; return tl[0] * (X1 * ry - Y1 * rx) + tl[1] * (X1 * rx + Y1 * ry); };
    const inset = (z, d) => { const x = cx - z.x, y = cy - z.y, l = Math.hypot(x, y) || 1, f = Math.min(0.42, d / l); return [z.x + x * f, z.y + y * f]; };
    const ring = (d, up, nm, s, ao, gl) => Q.map(z => { const [x, y] = inset(z, d), p = P3(x, y, H(z) + up + (d > 0 ? lift(x, y) : 0)), o = norm([x - cx, y - cy, 0]), n = norm(add(mul(mul(F.nor(x, y), sd), nm[0]), mul(o, nm[1]))); return push(p, n, wt(x, y), s, ao * (far ? 1 : deep) * (l0 && sd > 0 ? 1 : 0.9), gl); });
    const zip = (A, B) => { for (let a = 0; a < A.length; a++) { const b = (a + 1) % A.length; face(A[a], A[b], B[b], n0); face(A[a], B[b], B[a], n0); } };
    // a scale cut down to a thin crescent has no middle to rise from: give it a plain flat top that keeps to its outline
    const sees = (x, y) => { let m = 9; for (let a = 0; a < Q.length; a++) { const A = Q[a], B = Q[(a + 1) % Q.length], dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy); if (l > 1e-3) m = Math.min(m, (dx * (y - A.y) - dy * (x - A.x)) / l * Math.sign(ar)); } return m; };
    if (cutAt && !ridge && sees(cx, cy) < size * 0.05) { const A = ring(0, -0.018, [1, 0], 0.16, 0.4, 0), B = ring(0, 0.004, [1, 0], 0.14, 0.9, 0); if (!far) zip(A, B); const id2 = Q.map((_, a) => a), O = (a, b, c) => ((Q[b].x - Q[a].x) * (Q[c].y - Q[a].y) - (Q[c].x - Q[a].x) * (Q[b].y - Q[a].y)) * Math.sign(ar); for (let guard = 0; id2.length > 2 && guard < 200; guard++) { let cut = -1, best = -1; for (let a = 0; a < id2.length; a++) { const p = id2[(a + id2.length - 1) % id2.length], c = id2[a], q = id2[(a + 1) % id2.length], z = O(p, c, q); if (z < -1e-9) continue; if (id2.some(w => w !== p && w !== c && w !== q && O(p, c, w) > 1e-9 && O(c, q, w) > 1e-9 && O(q, p, w) > 1e-9)) continue; const e = Math.hypot(Q[p].x - Q[q].x, Q[p].y - Q[q].y), sc = 1 / (e + 1e-3); if (sc > best) { best = sc; cut = a; } } if (cut < 0) break; const p = id2[(cut + id2.length - 1) % id2.length], c = id2[cut], q = id2[(cut + 1) % id2.length]; if (O(p, c, q) > 1e-8) face(B[p], B[c], B[q], n0); id2.splice(cut, 1); } }
    else if (far || (sd < 0 && !l0)) { const A = ring(0, 0, [1, 0.3], far ? 0.3 : 0.22, far ? 0.12 : 0.62, 0), m = push(P3(cx, cy, HC(cx, cy) + size * (far ? 0.08 : 0.14)), n0, wt(cx, cy), 0.02 + 0.12 * id, far ? 1.1 * deep : deep * 0.9, 0); for (let a = 0; a < A.length; a++) face(A[a], A[(a + 1) % A.length], m, n0); }
    else {
      const bv = Math.min(0.026, size * 0.12), A = l0 && sd > 0 ? null : (reg = R.FIN, ring(0, -0.018, [1, 0], sd > 0 ? 0.1 + 0.3 * t0 : 0.06, 0.22, sd > 0 ? 0.1 : 0.2)); let B; if (l0 && sd > 0) { reg = R.FIN; const A2 = ring(0, -0.018, [1, 0], 0.1 + 0.3 * t0, 0.22, 0.12), m = ring(bv * 0.32, 0.004, [0.5, 1], 0.42, 0.7, 0); zip(A2, m); reg = own; const m2 = ring(bv * 0.32, 0.004, [0.5, 1], 0.5, 0.7, 0); B = ring(bv, size * 0.06, [1, 0.4], 0.4, 1, 0); zip(m2, B); } else { B = ring(bv * (sd > 0 ? 1 : 0.7), size * 0.06, [1, 0.45], sd > 0 ? 0.34 : 0.16, 0.8, 0); zip(A, B); reg = own; }
      // the cut-gem top: two ends of a ridge along the scale, every facet flat so each one catches its own light
      let lo = 9, hi = -9; for (const z of Q) { const d = (z.x - cx) * rx + (z.y - cy) * ry; lo = Math.min(lo, d); hi = Math.max(hi, d); } const pk = size * (sd > 0 ? 0.1 : 0.08), E = ridge ? ridge.map(([x, y], a) => ({ p: P3(x, y, HC(x, y) + pk * (a ? 0.5 : 1)), w: wt(x, y), d: (x - cx) * rx + (y - cy) * ry, x, y })) : [lo * 0.56, hi * 0.56].map((d0, a) => { let f = 1; while (cutAt && f > 0.01 && sees(cx + (rx * d0 + (id - 0.5) * size * 0.1) * f, cy + ry * d0 * f) < size * 0.05) f *= 0.7; const d = d0 * f, x = cx + rx * d + (id - 0.5) * size * 0.1 * f, y = cy + ry * d; return { p: P3(x, y, HC(x, y) + pk * (a ? 1.12 : 0.85) + lift(x, y)), w: wt(x, y), d, x, y }; }), md = (E[0].d + E[1].d) / 2, base = 0.02 + 0.2 * id;
      const V = Q.map(z => { const [x, y] = inset(z, bv * (sd > 0 ? 1 : 0.7)); return { p: P3(x, y, H(z) + size * 0.06 + lift(x, y)), w: wt(x, y), x, y, d: (x - cx) * rx + (y - cy) * ry }; }), film = t0 > 0.24 && (l0 || sd > 0), flat = (a, b, c) => { let n = cross(sub(b.p, a.p), sub(c.p, a.p)); if (len(n) < 1e-9) return; n = norm(n); if (dot(n, n0) < 0) n = mul(n, -1); const q = [a, b, c].map(z => { const o = [(z.x - cx) / size, (z.y - cy) / size, 0], g = 0.3 * (vn(z.p[0] * 5, z.p[1] * 5, 8 + sd) - 0.5); return { ...z, n: norm(add(add(mul(n, 0.5), mul(F.nor(z.x, z.y), 0.5 * sd)), [o[0] * 0.14 + g, o[1] * 0.14 + 0.3 * (vn(z.p[0] * 5, z.p[1] * 5, 31) - 0.5), 0])) }; }); face(...q.map(z => push(z.p, z.n, z.w, base + (z.top ? 0.1 : 0) + 0.1 * (vn(z.p[0] * 3, z.p[1] * 3, 15) - 0.5), deep, 0)), n0);
        // the film: the same facet once more, a finger deep inside the scale, teal near the root and violet towards the rim with a ragged border, bright at the seams and clear in the middle. Its phase runs from the root out to the horns.
        if (film) { const teal = Math.hypot(cx, cy) / F.rf + 0.22 * Math.abs(Math.atan2(cx, cy)) / F.tip + 0.24 * (h3(i, j, 23) - 0.5) < 0.78; reg = teal ? R.HORN : R.SHELL; face(...q.map(z => push(z.p, z.n, [...z.w.map(([b, w]) => [b, w * (1 - FILM)]), [glim.get(z.w.reduce((m, e) => (e[1] > m[1] ? e : m))[0])[sd > 0 ? 0 : 1], FILM]], 0.085 * Math.hypot(z.x, z.y) / F.rf + 0.06 * Math.abs(Math.atan2(z.x, z.y)) / F.tip + 0.012 * h3(i, j, 29), deep, z.top ? 0.006 : 0.15)), n0); reg = own; } }; E[0].top = E[1].top = 1;
      for (let a = 0; a < V.length; a++) { const A1 = V[a], B1 = V[(a + 1) % V.length], ea = A1.d > md ? 1 : 0, eb = B1.d > md ? 1 : 0; flat(A1, B1, E[ea]); if (ea !== eb) flat(B1, E[ea], E[eb]); }
    }
    // rounded edge between the two faces, along the rim and under the horns
    if (sd > 0) for (let a = 0; a < Q.length; a++) { const A = Q[a], B = Q[(a + 1) % Q.length]; if (!((A.e && B.e) || (A.r && B.r))) continue; if (Math.hypot(A.x - B.x, A.y - B.y) < 1e-4) continue; const m = [B.y - A.y, A.x - B.x], l = Math.hypot(...m), sg = m[0] * ((A.x + B.x) / 2 - cx) + m[1] * ((A.y + B.y) / 2 - cy) > 0 ? 1 / l : -1 / l, o = [m[0] * sg, m[1] * sg, 0], hs = !l0 ? [1, -1] : l0 ? [1, 0.72, 0, -0.72, -1] : [1, 0, -1], cols = [A, B].map(z => hs.map(h => { const e = Math.sqrt(1 - h * h) * 0.5, x = z.x + o[0] * H(z) * e, y = z.y + o[1] * H(z) * e, p = F.flat(x, y, H(z) * h * (Math.abs(h) === 1 && !far ? 0.86 : 1)); return push(p, norm(add(mul(F.nor(x, y), h), mul(o, 1.05 - Math.abs(h) * 0.7))), wt(z.x, z.y), 0.16 + 0.25 * h3(i, j, 9), mix(0.7, 0.9, sat(z.t)), 0); })); for (let b = 0; b < hs.length - 1; b++) { const nn = add(mul(F.nor(cx, cy), (hs[b] + hs[b + 1]) / 2), o); face(cols[0][b], cols[1][b], cols[1][b + 1], nn); face(cols[0][b], cols[1][b + 1], cols[0][b + 1], nn); } }
  };
  for (const sd of far ? [1] : [1, -1]) for (let j = 0; j < J; j++) for (let i = -v.cols; i <= v.cols; i++) {
    const h = 2 * i + (j & 1), L = [corner(j, 0, h), corner(j, 1, h + 1), corner(j + 1, 0, h + 1), corner(j + 1, 1, h), corner(j + 1, 0, h - 1), corner(j, 1, h - 1)]; if (Math.abs(h * dA / 2) > F.tip + dA * 1.2) continue;
    const O = trim(L); if (O.length < 3) continue; const cutAt = O.some(z => z[2] === 0), sub2 = l0 && sd > 0 && j > 3 ? 2 : 1, Q = []; O.forEach((A, a) => { const B = O[(a + 1) % O.length]; for (let b = 0; b < sub2; b++) Q.push(spot(mix(A[0], B[0], b / sub2), mix(A[1], B[1], b / sub2), A[2] === 0 && (b === 0 || B[2] === 0))); }); scale(Q, sd, i, j, cutAt);
  }
  // finger bones behind the fan carry it, and a keel in front locks it between the front legs
  const n = 7; for (let i = 0; i < n; i++) { const a = mix(-1.17, 1.17, i / (n - 1)), end = 0.87 - 0.06 * a * a, c = curve([[-0.02, 0], [0.02, 0.12], [0.2, 0.165], [0.36, 0.115], [0.46, 0.15], [0.55, 0.112], [0.72, 0.085], [0.8, 0.09], [0.9, 0.055], [1, 0.02], [1.01, 0]].map(([t, e]) => [t * 2.4, e]), 60); loft(k, c.loops(N(14, 5)), N(8, 4), (u, z) => { const [d, e] = c.at(u), t = mix(0.04, end, d / 2.4), aa = a * (1 + 0.12 * ss(0.4, 1, t)), p = F.spoke(aa, t), o = [C(aa), -S(aa)]; return F.flat(p[0] + o[0] * C(z) * e, p[1] + o[1] * C(z) * e, -F.thick(t) * 0.75 + S(z) * e); }, { rad: u => c.at(u)[1], eps: 0.02, w0: 9, w1: 28, wear: 0.4, s: 0.14, occ, q: (u, z, p) => ({ w: wt(p[0], p[1] - F.y) }) }); }
  // where the fan locks between the front legs its last scales run down over one small dark drop
  const up = norm([0, 1, 0.2]), nn = norm([0, 0.2, -1]), chip = (x, y, z, q, h, o) => plate(k, [x, F.y + y, F.z + z], up, nn, a => { const X1 = C(a), Y1 = S(a), e = Math.pow([[0, 1, 0.2], [0.93, 0.37, 0.205], [0.8, -0.6, 0.165]].reduce((s, [nx, ny, d]) => s + Math.pow(Math.max(0, Math.abs(X1) * nx + Y1 * ny) / d, 9), 0), -1 / 9) * q; return [X1 * e, Y1 * e]; }, h, [1.9, 0.4], o.nu, o.nv, { region: R.FIN, w: fan, occ, dent: 0.015, w0: 9, w1: 30, wear: 0.5, s: 0.06, mot: 0.15, ...o });
  chip(0, 0.46, -0.4, 0.72, 0.1, { nu: N(9, 4), nv: N(22, 7), ridge: 0.03 });
  // the horns: the last scales grow long and narrow, two along the rim and one below, and run together into one sharp point
  const at0 = (u, t) => mix(F.A0, F.tip, u) + (1 - u) * F.slope * (1 - t), slot = u => { let lo = 0.5, hi = 1; for (let q = 0; q < 24; q++) { const t = (lo + hi) / 2; if (F.edge(t) < at0(u, t)) lo = t; else hi = t; } return (lo + hi) / 2; };
  const END = 0.9, part = u => 0.52 * (1 - Math.pow(sat(u) / END, 1.25)), pt = (sg, u, f) => { const t = f > 0.9999 ? 1 : mix(slot(u), 1, f), p = F.xy(at0(u, t) * sg, t); return { x: p[0], y: p[1], t, e: f < 1e-4 || u > 0.9999 ? 1 : 0, r: f > 0.9999 ? 1 : 0, k: mix(1, 0.4, ss(0.25, 1, u)) }; }, run = (a, b, n) => Array.from({ length: Math.max(1, N(n, 1)) }, (_, i, l) => mix(a, b, i / N(n, 1)));
  const U0 = -0.02, PL = [
    [[...run(0.45, 1, 2).map(f => [U0, mix(part(0), 1, (f - 0.45) / 0.55)]), ...run(U0, 0.37, 4).map(u => [u, 1]), [0.37, 1], ...run(0.3, U0, 3).map(u => [u, part(u)])], [[0.06, 0.76], [0.26, 0.72]]],
    [[[0.3, part(0.3)], ...run(0.37, 1, 8).map(u => [u, 1]), [1, 1], ...run(0.975, END, 2).map(u => [u, 0]), ...run(END, 0.3, 6).slice(1).map(u => [u, part(u)])], [[0.45, 0.7], [0.86, 0.5]]],
    [[[U0, 0], ...run(U0, END, 8).map(u => [u, part(u)]), ...run(END, U0, 9).map(u => [u, 0])], [[0.1, 0.26], [0.58, 0.13]]]];
  for (const sd of far ? [1] : [1, -1]) for (const sg of [-1, 1]) PL.forEach(([o, r], i) => { const Q = o.map(q => pt(sg, ...q)).filter((z, a, l) => { const p = l[(a + 1) % l.length]; return Math.hypot(z.x - p.x, z.y - p.y) > 2e-3; }); scale(Q, sd, sg * (40 + i), 9, true, r.map(q => { const z = pt(sg, ...q); return [z.x, z.y]; })); });
}

// ---- movement
const half = m => { const c = clamp((m[0] + m[4] + m[8] - 1) / 2, -1, 1), a = Math.acos(c); if (a < 1e-4) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const s = a / (4 * S(a)); return rotVec((m[5] - m[7]) * s, (m[6] - m[2]) * s, (m[1] - m[3]) * s); };
function prep(p) {
  const id = n => p.id(n), at = n => p.b[id(n)].at, K = { fan: ['fan', 'fanL0', 'fanL1', 'fanR0', 'fanR1'].map(id), vessel: id('vessel'), heart: id('heart'), glim: p.b.flatMap((b, i) => (b.out ? [[i, b.out]] : [])), lamps: [], legs: [] }; for (let i = 0; i < LIGHTS; i++) { const a = at('lamp' + i), v = at('vessel'); K.lamps.push({ b: id('lamp' + i), n: norm([a[0] - v[0], 0, a[2] - v[2]]) }); }
  const f = p.b[K.fan[0]].at; K.hinge = [-0.6, -1.22, 0.6, 1.22].map((_, i) => norm(sub(p.b[K.fan[i + 1]].at, f)));
  for (let i = 0; i < 3; i++) { const q = {}; for (const n of ['cox', 'fem', 'tib', 'ft', 'cap', 'arm', 'arn', 'sa', 'sb', 'drip', 'drop']) q[n] = id(n + i); q.to = p.b[q.arm].to; q.ad = sub(q.to, p.b[q.arm].at); q.al = len(q.ad); q.ad = norm(q.ad); q.sd = norm(sub(p.b[q.sb].at, p.b[q.sa].at)); K.legs.push(q); }
  return K;
}
function move(p, c) {
  const K = p.kiln || (p.kiln = prep(p)), m = c.m, t = c.t, g = c.gait, M = c.mem, dt = Math.max(c.dt, 1e-3), run = g.run, sp = c.speed / c.scale, walk = sat(sp) * (1 - run), br = S(t * 0.8 + c.seed * 9), calm = 1 - Math.max(m.alert, m.fear, m.show, m.call), idle = 1 - sat(sp * 2);
  // weight: the body leans away from the foot that is in the air, and gives as each foot lands
  let ox = 0, oz = 0, hit = 0; const up = [0, 0, 0]; if (!M.k) M.k = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, bx: 0, bz: 0, bv: [0, 0], sp, tw: 0, was: [0, 0, 0] }; const q = M.k;
  for (let i = 0; i < 3; i++) { const l = g.legs[i], s = l.sw > 0 ? S(PI * l.sw) : 0; up[i] = s; ox -= LEGS[i].o[0] * s; oz -= LEGS[i].o[2] * s; if (q.was[i] > 0.5 && l.sw === 0) hit = 1; q.was[i] = l.sw; }
  const e = 1 - Math.exp(-5 * dt), nx = mix(q.bx, ox * 0.3, e), nz = mix(q.bz, oz * 0.26, e), ax = ((nx - q.bx) / dt - q.bv[0]) / dt, az = ((nz - q.bz) / dt - q.bv[1]) / dt; q.bv[0] = (nx - q.bx) / dt; q.bv[1] = (nz - q.bz) / dt; q.bx = nx; q.bz = nz;
  const push = clamp((sp - q.sp) / dt, -6, 6); q.sp = sp; const cl = v => clamp(v, -9, 9);
  // the vessel is a pendulum: slow to start, slow to settle, and it nods when a foot comes down
  const N = Math.min(3, Math.ceil(dt / 0.017)), h = dt / N; for (let i = 0; i < N; i++) { q.vx += h * (-7.5 * q.x - 0.9 * q.vx - cl(ax) + 0.5 * c.turn * sp); q.vz += h * (-7.5 * q.z - 0.9 * q.vz - cl(az) + push); q.vy += h * (-60 * q.y - 4.5 * q.vy); q.x = clamp(q.x + h * q.vx, -0.34, 0.34); q.z = clamp(q.z + h * q.vz, -0.34, 0.34); q.y = clamp(q.y + h * q.vy, -0.16, 0.16); } if (hit) q.vy -= 0.55 + 0.7 * run;
  const throb = m.call * (0.5 + 0.5 * S(t * 2.1)), sip = m.feed * (0.5 + 0.5 * S(t * 1.5 + c.seed * 5)), tall = m.alert * (1 - run) * (1 - m.rest), low = walk * 0.3 + run * 0.98 + m.fear * 0.08 + m.rest * 2.8 + m.feed * (1.98 + 0.14 * sip) - tall * 0.5 + throb * 0.42 + m.show * 0.16 * (1 + S(t * 1.3));
  // at ease it shifts its weight from leg to leg, and now and then a shiver runs through the fan
  const ease = idle * calm * (1 - m.rest) * (1 - 0.6 * m.feed), sv = (t * 0.071 + c.seed * 5) % 1, shiv = ease * ss(0, 0.012, sv) * ss(0.075, 0.03, sv);
  p.move('body', nx + 0.12 * ease * S(t * 0.31 + c.seed * 7), -low + 0.022 * br * (1 - m.rest * 0.4) + 0.35 * q.y * (1 - m.rest), nz - run * 0.25 + 0.09 * ease * S(t * 0.23 + c.seed * 3));
  p.turn('body', -m.feed * (0.15 + 0.02 * sip) - 0.05 * run - 0.035 * oz * walk + 0.03 * m.show + 0.07 * throb - 0.02 * m.alert + 0.012 * S(t * 0.43), 0.07 * c.turn + 0.03 * S(c.phase * TAU + 0.6) * walk, -0.045 * nx * 3 + 0.01 * S(t * 0.37 + 2)); p.place(0); const Rb = p.R[0], Pb = p.P[0], Rbt = tr(Rb);

  // shoulders: each swings after its foot, lifts with it, and hunches when the body sinks
  for (let i = 0; i < 3; i++) {
    const L = LEGS[i], l = g.legs[i], b = K.legs[i], f = c.local(l.now), X = f[0] - Pb[0], Z = f[2] - Pb[2], out = X * L.o[0] + Z * L.o[2], sd = X * L.s[0] + Z * L.s[2], da = Math.atan2(sd, Math.max(out, 0.5)), far = Math.hypot(X, Z) - FT, el = 0.13 * up[i] - clamp(far, -1, 2) * 0.13 + 0.05 * low - 0.02 * br - 0.13 * tall, yaw = -da * 0.62;
    p.turn(b.cox, L.s[0] * el, 0, L.s[2] * el); p.turn(b.cox, 0, yaw, 0); p.place(b.cox); p.place(b.fem); const a = L.a + da * 0.8, lie = ss(0.35, 1, m.rest) * 1.15, pu = 0.5 * C(lie), po = 0.87 * C(lie * 0.6), ps = 0.95 * S(lie); l.pole = norm([S(a) * po + C(a) * ps, pu, -C(a) * po + S(a) * ps]); // asleep, all three knees tip over to the same side
    // mud: threads hang straight down from a raised foot and thin out; drops fall away from it
    const tilt = l.pitch * l.heel, s = l.sw; p.turn(b.drip, tilt * 0.12, 0, 0); p.move(b.drip, 0, s > 0 ? 0.045 * ss(0.35, 1, s) : 0, 0); p.turn(b.drop, tilt, 0, 0); const fall = s > 0 ? (s * 2.2) % 1 : 0, dy = -2.2 * fall * fall + 0.12; p.move(b.drop, 0, dy * C(tilt), dy * S(tilt)); if (s <= 0 || s > 0.9) p.scale(b.drop, 0.02);
  }

  // vessel: hangs level whatever the body does, and leans a little towards what holds its attention
  const gz = [-S(c.look[0]) * C(c.look[1]), S(c.look[1]), -C(c.look[0]) * C(c.look[1])], att = Math.max(m.alert, sat(Math.abs(c.look[0]) * 1.6 + Math.abs(c.look[1]) * 1.6)) * (1 - m.rest);
  const vb = p.b[K.vessel].at, bb = p.b[0].at, drop = mix(0, -0.2 - 0.2 * sip, m.feed) + 0.2 * throb + 0.12 * m.show + 0.34 * m.rest + 0.02 * br + q.y, Pv = add(add(Pb, mv(Rb, sub(vb, bb))), [q.x + 0.15 * att * gz[0], drop, q.z + 0.15 * att * gz[2]]); q.tw = mix(q.tw, clamp(c.look[0], -1, 1) * 0.16 + 0.03 * S(t * 0.5) + m.call * 0.1 * S(t * 4.2), 1 - Math.exp(-2.5 * dt));
  const Rv = mm(rotVec(-q.z * 0.5 + 0.03 * S(t * 0.61) - 0.1 * att * gz[2], 0, q.x * 0.5 + 0.1 * att * gz[0]), rotVec(0, q.tw, 0)), ov = mv(Rbt, sub(sub(Pv, Pb), mv(Rb, sub(vb, bb)))); p.L[K.vessel] = mm(Rbt, Rv); p.O[K.vessel][0] = ov[0]; p.O[K.vessel][1] = ov[1]; p.O[K.vessel][2] = ov[2]; p.place(K.vessel);
  for (const b of K.legs) { const to = p.point(K.vessel, b.to), d = sub(to, p.P[b.arm] = p.P[b.fem]), R0 = p.R[b.cox], l = len(d); p.L[b.arm] = mm(tr(R0), mm(swing(mv(R0, b.ad), mul(d, 1 / l)), R0)); const e = clamp(l, b.al * 0.62, b.al * 1.7) - b.al; p.O[b.arn][0] = b.ad[0] * e; p.O[b.arn][1] = b.ad[1] * e; p.O[b.arn][2] = b.ad[2] * e; } // only the shaft grows: the socket stays on its ball and the foot of the arm on the ring
  p.move(K.heart, 0, 0.26 * Math.max(throb, m.show * (0.6 + 0.4 * S(t * 3))) - 0.12 * m.rest + 0.03 * S(t * 0.82 + 1), 0);

  // the ring of lights looks: those that face what it notices swell and turn to it, the rest dim. Now and then a blink runs round.
  const bl = (t * 0.16 + c.seed) % 1 * 4.2;
  for (let i = 0; i < LIGHTS; i++) { const l = K.lamps[i], a = dot(l.n, gz), k0 = i / LIGHTS, d = Math.abs(bl - k0 - 0.1), blink = 1 - 0.85 * sat(1 - d * 9) * (1 - m.alert), pat = m.show * 0.55 * S(t * 5 - i * TAU / 6) + m.call * 0.45 * S(t * 4.2) + 0.1 * S(t * 1.1 - k0 * TAU * 2); p.scale(l.b, Math.max(0.12, (1 + pat * (1 - m.rest)) * blink * mix(1, 0.62 + 1.1 * ss(-0.1, 0.95, a), att) * (1 - 0.8 * m.rest) * (1 + 0.25 * m.fear))); const w = norm(mad(l.n, gz, 0.9 * att * sat(a + 0.6))); p.L[l.b] = swing(l.n, w); }

  // fan: a slow sail in peace, tilted and rippling to show, thrown up and shivering when alarmed, laid back at speed, folded down to sleep
  const wind = c.dirIn(c.wind), sh = S(t * 23) * 0.022 * Math.max(m.alert * 0.7, m.fear, 1.3 * shiv), wv = i => S(t * 3.1 - i * 0.9), lean = 0.035 * br + 0.24 * run + 0.5 * m.fear + 1.17 * m.rest + 0.3 * m.call + 0.24 * throb - 0.1 * tall + m.show * (0.1 + 0.17 * S(t * 1.3)) + 0.12 * m.feed + 0.1 * (m.ridden || 0) + clamp(wind[2], -3, 3) * 0.012 + 0.12 * q.z + 0.25 * q.y;
  // the scales slide apart to make the crest larger, and close up in flight and in sleep
  const big = 1 + 0.17 * tall + 0.15 * m.show * (1 + 0.12 * S(t * 1.3 + 1)) - 0.05 * run - 0.06 * m.fear - 0.05 * m.rest + 0.004 * br; for (const b of K.fan) p.S[b] = big;
  p.move(K.fan[0], 0, 0.1 * tall + 0.06 * m.show, 0);
  p.turn(K.fan[0], lean + sh, clamp(c.look[0], -1, 1) * 0.12 * (1 - m.rest) + 0.2 * m.show * S(t * 0.9), -0.12 * q.x - 0.05 * c.turn + 0.02 * S(t * 0.47 + 1) + 0.05 * m.show * S(t * 1.8));
  // light under the scales: the film sits 3 cm deep and comes up through them to show, to call and at an alarm
  const lit = sat(Math.max(m.show, m.call * (0.4 + 0.6 * throb), m.alert * (1 - m.rest)) * 1.6 - 0.35), up1 = (mix(-0.034, 0.03, lit)) / FILM; for (const [b, n] of K.glim) { p.O[b][0] = n[0] * up1; p.O[b][1] = n[1] * up1; p.O[b][2] = n[2] * up1; p.S[b] = big; }
  const f0 = 0.05 * br + 0.12 * run + 0.34 * m.fear + 0.72 * m.rest - 0.1 * tall - 0.1 * m.show + 0.1 * throb, f1 = 0.06 * S(t * 0.8 - 0.8) + 0.16 * run + 0.4 * m.fear + 0.5 * m.rest - 0.12 * tall - 0.14 * m.show + 0.12 * throb, H = K.hinge, bend = (b, h, a) => p.turn(b, h[0] * a, h[1] * a, h[2] * a), wing = 0.14 * tall + 0.1 * m.show; // wing: both horns swing up and out
  for (const [b, a] of [[1, -0.6], [2, -1], [3, 0.6], [4, 1]]) p.turn(K.fan[b], 0, 0, a * wing);
  bend(K.fan[1], H[0], f0 + 0.13 * m.show * wv(1) + sh); bend(K.fan[2], H[1], f1 + 0.2 * m.show * wv(2) + sh * 1.6); bend(K.fan[3], H[2], -(f0 + 0.13 * m.show * wv(1.6) + sh)); bend(K.fan[4], H[3], -(f1 + 0.2 * m.show * wv(2.6) + sh * 1.6));

  // the kneecap and the struts need to know where the legs will end up, so solve them once ahead of time
  p.fk(); const d0 = g.drop, dn = g.settle(p, c); g.drop = d0; if (dn > 1e-4) { p.O[0][1] -= dn; p.fk(); } g.solve(p, c);
  for (const b of K.legs) {
    const Rt = p.R[b.tib], Rf = p.R[b.ft]; p.L[b.cap] = half(mm(tr(Rt), p.R[b.fem])); const A = p.point(b.tib, p.b[b.sa].at), B = p.point(b.ft, p.b[b.sb].at), d = norm(sub(B, A)); p.L[b.sa] = mm(tr(Rt), mm(swing(mv(Rt, b.sd), d), Rt)); p.L[b.sb] = mm(tr(Rf), mm(swing(mv(Rf, b.sd), d), Rf));
  }
  if (dn > 1e-4) p.O[0][1] += dn;
}
