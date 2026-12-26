// Lantern moths: tiny upright fliers with four stained-glass wing panes. At rest the panes close round the glowing body into a lit lantern.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, mul, add, mad, norm, cross, sub, clamp, sat, TAU } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, NX = 4, NY = 4;
// Same colour, deeper: glass and light keep their hue when they shine.
const rich = (c, k) => { const m = Math.max(...c, 1e-4); return c.map(v => m * Math.pow(v / m, k)); };
// Four wings stand round the body like the sides of a lantern: front left, front right, back left, back right.
const PHI = [-0.8, 0.8, -2.34, 2.34], OUT = PHI.map(a => [S(a), 0, -C(a)]), TAN = PHI.map(a => [C(a), 0, S(a)]);

const TAIL = ['tailL0', 'tailL1', 'tailL2', 'tailR0', 'tailR1', 'tailR2'];

export default {
  id: 'moths', name: 'Lantern moths', kind: 'swarm', height: 0.5, head: 'head', headSize: 0.075, size: [0.7, 1.25], young: 0.6, herd: [18, 48], walk: 0.6, run: 3.2, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'lumen', 'archipelago'], alt: [0.8, 7], lookLimit: [1.2, 0.8],
  build(k, r, P) {
    k.res = 0.0078; const V = { len: r.range(0.92, 1.1), wide: r.range(0.9, 1.12), tail: r.range(0.8, 1.5), point: r.range(0.75, 1.3), rows: r.range(-0.03, 0.03), swap: r() < 0.5, body: r.range(0.92, 1.1), spark: Array.from({ length: NX * NY }, () => r.range(0.55, 1)), tint: Array.from({ length: NX * NY }, () => r.range(-0.14, 0.14)) };
    // colours: two glasses, dark leading, a flame inside
    const [gA, gB] = V.swap ? [P.leaf[2], P.leaf[1]] : [mix3(P.leaf[2], P.leaf[1], 0.25), mix3(P.leaf[1], P.leaf[0], 0.25)], flame = mix3(P.leaf[2], [1, 0.5, 0.12], 0.6), cool = P.glow || mix3(P.sea[1], [0.3, 1, 0.75], 0.3), lead = mul(mix3(P.rock[0], P.leaf[0], 0.35), 0.28), coat = mix3(P.sand, [1, 0.95, 0.88], 0.5);
    k.skin(R.BODY, { a: mix3(mul(lead, 1.3), mul(rich(cool, 1.3), 0.16), 0.65), b: coat, c: coat, pattern: PATTERN.FADE, scale: 90, sharp: 0.6, rough: 0.62, counter: 0, glow: flame, glowAmt: 1.6, irid: 0.12 });
    k.skin(R.FIN, { a: gA, b: mix3(gA, gB, 0.75), c: gA, pattern: PATTERN.FADE, scale: 30, sharp: 0.35, rough: 0.22, thin: 1, counter: 0, glow: rich(mix3(gA, flame, 0.4), 1.5), glowAmt: 1.9, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1.1 });
    k.skin(R.CREST, { a: gB, b: mix3(cool, gB, 0.25), c: gB, pattern: PATTERN.FADE, scale: 30, sharp: 0.35, rough: 0.22, thin: 1, counter: 0, glow: rich(mix3(cool, gB, P.glow ? 0.1 : 0.2), 1.5), glowAmt: 1.7, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1.1 });
    k.skin(R.HORN, { a: lead, b: mul(lead, 0.5), c: lead, rough: 0.32, thin: 0.03, metal: 0.3, irid: 0.22, counter: 0 });
    k.skin(R.GLOW, { a: flame, b: mul(flame, 0.6), c: flame, rough: 0.3, thin: 0.8, glow: mix3(flame, [1, 0.36, 0.06], 0.3), glowAmt: 2.6, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 1.1 });
    k.skin(R.EYE, { a: [0.008, 0.01, 0.03], b: mul(rich(mix3(cool, gA, 0.2), 1.4), 0.55), c: [0.01, 0.01, 0.02], glow: cool, glowAmt: 0.25, pattern: 0 });
    // bones
    const B = V.body, root = k.bone('body', null, [0, 0, 0]), head = k.bone('head', root, [0, 0.066 * B, -0.006]), wick = k.spine('wick', root, [[0, -0.02, 0.002], [0, -0.075 * B, 0.008], [0, -0.15 * B, 0.004]]);
    const Lw = i => (i < 2 ? 0.2 : 0.215) * V.len, hinge = i => mad([0, 0.03, 0], OUT[i], 0.019);
    // wing surface: x across (-1..1), y from hinge to edge
    const wide = y => (0.012 + 0.083 * Math.pow(ss(-0.12, 0.78, y), 0.9) - 0.014 * ss(0.7, 1.2, y)) * V.wide;
    const at = (i, x, y) => { const w = wide(y), z = 0.062 * S(PI * Math.pow(sat(y * 0.92), 0.72)) - 0.052 * y * y - 0.026 * x * x * ss(0, 0.6, y); return add(mad(mad(hinge(i), OUT[i], Lw(i) * y), TAN[i], x * w), [0, z, 0]); };
    const wb = [], wo = []; for (let i = 0; i < 4; i++) wb.push(k.bone('wing' + i, root, hinge(i))); for (let i = 0; i < 4; i++) wo.push(k.bone('fan' + i, wb[i], at(i, 0, 0.45))); const ww = (i, y) => { const g = ss(0.22, 0.75, y); return [[wb[i], 1 - g], [wo[i], g]]; };
    // rows of panes end in scallops; the back wings draw out to a point
    const YS = [0.05, 0.31 + V.rows, 0.56 + V.rows, 0.8, 1], line = (i, j, x, a) => { const y = YS[j], e = i < 2 ? 1 - 0.2 * x * x : 1 + V.point * 0.3 * Math.pow(1 - Math.abs(x), 1.6) - 0.2 * x * x; return y * mix(1, e, y * y) + (j ? 0.045 : 0) * (1 - (2 * a - 1) ** 2) * (0.5 + 0.5 * y); };
    const pane = (i, c, j, a, b) => { const x = (c + a) / NX * 2 - 1, y = mix(line(i, j, x, a), line(i, j + 1, x, a), b); return [x, y]; };
    if (!k.dry) {
      const put = (i, x, y, lift, o) => { const e = 0.01, n = norm(cross(sub(at(i, x + e, y), at(i, x - e, y)), sub(at(i, x, y + e), at(i, x, y - e)))); return k.vtx(mad(at(i, x, y), n, lift), n, ww(i, y), { u: (x + 1) / 2, v: y, ...o }); }, tri = (a, b, c) => k.x.i.push(a, b, c), m = [8, 4, 4][k.lod];
      for (let i = 0; i < 4; i++) for (let c = 0; c < NX; c++) for (let j = 0; j < NY; j++) {
        const id = j * NX + (i & 1 ? NX - 1 - c : c), inner = c === 1 || c === 2, region = (inner ? j < 3 : j < 1) ? R.FIN : R.CREST, s = sat(0.12 + j * 0.24 + V.tint[id] + (inner ? 0 : 0.12)), gl = V.spark[id], h = 0.8;
        const ring = (q, o) => { const out = []; for (let n = 0; n < m; n++) { const f = (n / m + 0.125) * TAU, x = C(f), y = S(f), g = q === 1 ? 1 / Math.max(Math.abs(x), Math.abs(y)) : q / Math.pow(x ** 4 + y ** 4, 0.25), [X, Y] = pane(i, c, j, 0.5 + 0.5 * x * g, 0.5 + 0.5 * y * g); out.push(put(i, X, Y, o.lift || 0, o)); } return out; };
        const A = ring(1, { region: R.HORN, thin: 0.03, s }), D = ring(h, { region: R.HORN, thin: 0.03, s, lift: 0.0012 }), E = ring(h, { region, thin: 1, s, glow: gl * (k.lod === 2 ? 0.45 : 0.24) }), [X, Y] = pane(i, c, j, 0.5, 0.5), mid = k.lod === 2 ? -1 : put(i, X, Y, 0.003, { region, thin: 1, s, glow: gl * 0.85 });
        for (let n = 0; n < m; n++) { const q = (n + 1) % m; tri(A[n], A[q], D[q]); tri(A[n], D[q], D[n]); if (mid >= 0) tri(E[n], E[q], mid); } if (mid < 0) { tri(E[0], E[1], E[2]); tri(E[0], E[2], E[3]); }
      }
    }
    // body: a plump collar, a small round head, and the flame hanging below
    k.flesh.cone([0, 0.04, 0], [0, -0.012, 0.003], 0.02, 0.0165, { bone: root, k: 0.014, s: [0.3, 0.02] }).ball([0, 0.034, -0.003], [0.0245, 0.019, 0.023], { bone: root, k: 0.012, s: [0.3, 0.3] }); k.flesh.ball([0, 0.083 * B, -0.009], [0.0235, 0.0225, 0.0245], { bone: head, k: 0.012, s: [0.08, 0.08], tilt: 0.3 }).ball([0, 0.0795 * B, -0.0265], [0.0135, 0.016, 0.011], { bone: head, k: 0.01, s: [1, 1] }).cone([0, 0.074 * B, -0.032], [0, 0.065 * B, -0.0405], 0.0075, 0.0038, { bone: head, k: 0.009, s: [1, 1] });
    // a flame-shaped crest in the same glass
    for (const [x, L, w0] of [[0, 0.062, 0.0105], [-1, 0.046, 0.008], [1, 0.046, 0.008]]) k.sheet(6, 2, (u, w) => { const z = (w - 0.5) * 2, wd = w0 * S(PI * Math.min(0.995, 0.16 + 0.84 * Math.pow(u, 0.8))); return { p: [x * (0.007 + 0.02 * u + 0.006 * S(u * 3)) + z * wd * (x ? 0.55 : 1), 0.1 * B + L * u * (1 - 0.18 * u), 0.002 + 0.75 * L * u * u + Math.abs(z) * 0.003 + (x ? z * x * wd * 0.8 : 0)], w: head, s: 0.2 + 0.6 * u, glow: 0.12 + 0.55 * u * (1 - 0.6 * Math.abs(z)) }; }, { region: x ? R.CREST : R.FIN, thin: 1 });
    const rib = t => 1 + 0.12 * Math.pow(Math.abs(S(t * PI * 6)), 0.7), wp = [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => [0, mix(-0.008, -0.15 * B, t), 0.008 * S(PI * t)]); k.tube(wp, [0.014, 0.022, 0.0245, 0.019, 0.011, 0.001].map((q, i) => q * rib(i / 5 + 0.04)), { bones: wick, region: R.GLOW, seg: 9, steps: 14, thin: 0.8, s: [0, 0.8], glow: t => 0.25 + 0.75 * S(PI * Math.min(1, t * 1.05)) });
    // big dark eyes, cheap to draw
    if (!k.dry) k.mirror(s => { const c = [s * 0.0162, 0.0855 * B, -0.0215], q = 0.0134, f = norm([s * 0.72, 0.06, -0.69]), up = norm(mad([0, 1, 0], f, -f[1])), rt = cross(f, up), a = k.seg(12), b = k.seg(6), st = k.x.p.length / 3; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * PI * 0.66, ph = i / a * TAU, x = S(th) * C(ph), y = S(th) * S(ph), d = add(add(mul(rt, x), mul(up, y)), mul(f, C(th))); k.vtx(mad(c, d, q), d, head, { region: R.EYE, u: 0.5 + x * 0.25, v: 0.5 + y * 0.25, s: 0 }); } for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const n = st + j * (a + 1) + i; k.x.i.push(n, n + a + 1, n + a + 2, n, n + a + 2, n + 1); } });
    // curled feelers with a spark at the end, and a collar of soft petals
    k.mirror((s, n) => { const f = k.bone('feel' + n, head, [s * 0.011, 0.1 * B, -0.016]), q = [[0.011, 0.1, -0.016], [0.026, 0.128, -0.026], [0.05, 0.146, -0.014], [0.071, 0.142, 0.012], [0.078, 0.126, 0.03]].map(p => [s * p[0], p[1] * B, p[2]]); k.tube(q, [0.0026, 0.002, 0.0017, 0.0014, 0.001], { bones: [f], region: R.HORN, seg: 4, steps: 11 }); if (k.lod < 2) k.bead(q[4], 0.0042, f, { seg: 6 }); });
    if (k.lod < 2) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, d = [S(a), 0, -C(a)]; k.sheet(3, 1, (u, w) => ({ p: add(mad(mad([0, 0.045 * B, -0.002], d, 0.013 + 0.036 * u), [d[2], 0, -d[0]], (w - 0.5) * 0.026 * S(PI * (0.3 + 0.66 * u))), [0, 0.006 + 0.006 * S(PI * u) - 0.012 * u * u, 0]), w: root, s: 0.1 + u * 0.5, glow: 0.1 + 0.5 * u * u }), { region: R.FIN, thin: 0.9 }); }
    // streamers from the back wings
    k.mirror((s, n) => { const i = s < 0 ? 2 : 3, tip = at(i, 0, line(i, 4, 0, 1)), L = 0.17 * V.tail, d = norm(add(OUT[i], [0, -0.35, 0])), pt = t => add(mad(tip, d, L * t), [0, -0.05 * t * t, 0]), id = k.spine('tail' + n, wo[i], [pt(-0.04), pt(0.33), pt(0.66), pt(1)]); k.sheet(9, 1, (u, w) => ({ p: mad(pt(u * 1.04 - 0.04), TAN[i], (w - 0.5) * 0.011 * (1 - 0.6 * u)), w: k.along(id, u), s: 0.5 + 0.5 * u, glow: 0.3 + 0.4 * u }), { region: R.CREST, thin: 1 }); k.bead(pt(1), [0.006, 0.009, 0.006], id[2], { seg: 6, s: 0.9 }); });
  },
  pose(p, c) {
    const m = c.m, t = c.t, M = c.mem, sp = c.speed / c.scale, run = sat((sp - 0.8) / 2.4), hold = Math.max(m.show, m.glide * 0.9, m.rest, m.alert * 0.85, m.feed * 0.6); M.ph = (M.ph ?? c.seed * 7) + c.dt * (2.3 + 2.2 * run + 2 * m.fear + 6 * m.feed * (1 - m.rest) - 1.1 * m.rest); const ph = M.ph * TAU, amp = (0.72 + 0.18 * run) * (1 - hold) + 0.07 * m.feed * (1 - m.rest) + 0.05 * m.alert + 0.04 * m.show, wink = m.call * Math.pow(0.5 + 0.5 * S(t * 5.5), 2);
    p.turn('body', -(0.12 + 0.62 * run + 0.18 * m.feed) * (1 - 0.8 * Math.max(m.rest, m.show)) + 0.05 * S(t * 1.1 + c.seed * 8), 0.9 * m.show * S(t * 0.6), 0.09 * S(t * 0.83 + c.seed * 5) + c.bank * 0.7); p.move('body', 0.012 * S(t * 1.3 + c.seed * 11), -0.022 * S(ph - 0.5) * amp + 0.014 * S(t * 0.9), 0);
    for (let i = 0; i < 4; i++) { const back = i > 1, w = S(ph - (back ? 0.75 : 0)), l = S(ph - (back ? 0.75 : 0) - 0.95), base = mix(mix(mix(0.12, 1.1, m.alert), back ? 0.04 : 0.16, Math.max(m.show, m.glide)), -0.35, m.feed * 0.7), e = mix(base + w * amp - 0.9 * wink, -1.42 + 0.03 * S(t * 1.4), m.rest), o = mix(l * amp * 0.75 + 0.1 * m.show - 0.35 * wink, 0.06, m.rest), a = TAN[i]; p.turn('wing' + i, a[0] * e, 0.1 * (back ? 1 : -1) * (i & 1 ? 1 : -1) * run, a[2] * e); p.turn('fan' + i, a[0] * o, 0, a[2] * o); }
    for (let i = 0; i < 6; i++) { const j = i % 3, q = (0.2 + 0.3 * amp) * S(ph - 2 - j * 0.85) + 0.08 * S(t * 1.7 + i) - 0.16 * (1 - m.rest) + 0.22 * m.show, a = TAN[i < 3 ? 2 : 3]; p.turn(TAIL[i], a[0] * q, 0.07 * S(t * 1.3 + i * 0.9), a[2] * q); }
    p.turn('head', 0.45 * run + 0.1 + c.look[1] * 0.8 - 0.4 * m.feed + 0.25 * m.alert - 0.25 * m.rest, c.look[0] * 0.9, 0.12 * S(t * 0.7 + c.seed * 3)); p.turn('wick0', 0.1 * S(ph - 1.2) * amp + 0.25 * run, 0, 0.08 * S(t * 1.2)); p.turn('wick1', 0.16 * S(ph - 1.8) * amp + 0.25 * run + 0.4 * m.feed, 0, 0.1 * S(t * 1.2 - 0.8)); const f = 0.09 * S(t * 3.1 + c.seed * 4) + 0.35 * m.alert - 0.45 * run - 0.5 * m.feed - 0.6 * m.rest; p.turn('feelL', f, 0, 0.1 * S(t * 2.3)); p.turn('feelR', f, 0, -0.1 * S(t * 2.6));
    const g = 1 + 0.12 * wink + 0.18 * m.show * (0.5 + 0.5 * S(t * 2.2)); p.scale('wick0', g); p.scale('wick1', g);
  }
};
