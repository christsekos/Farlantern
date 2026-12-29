// Kindlewhorl: a small limbless flier built on a single spiral. Eleven panes, thin as cut agate, climb round a glowing body like a spiral stair, from
// a few small leaves on the brow down to the tail. It does not flap: a wave runs down the stair, each pane scooping air after the one above it,
// while the body winds and unwinds like a spring. Asleep, the panes shingle shut round the light and it becomes a lantern.
// (The file and id are still called "moths".)
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, mul, add, mad, norm, cross, dot, sub, clamp, sat, len, TAU } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, DEG = PI / 180, N = 11, STEP = TAU / 7.2, BANDS = 15;
// Same colour, deeper: glass and light keep their hue when they shine.
const rich = (c, k) => { const m = Math.max(...c, 1e-4); return c.map(v => m * Math.pow(v / m, k)); };
// Where each pane sits: angle round the body (0 is ahead), way out, and the axis that lifts it. Pane 0 starts at the shoulder.
const PHI = Array.from({ length: N }, (_, i) => 4.7 + i * STEP), OUT = PHI.map(a => [S(a), 0, -C(a)]), TAN = PHI.map(a => [C(a), 0, S(a)]);
const LEN = [0.15, 0.188, 0.21, 0.216, 0.208, 0.192, 0.172, 0.15, 0.127, 0.103, 0.08], HY = i => 0.09 - 0.0165 * i;
// The body's centre line and thickness, from the back of the head to the tip of the tail.
const LINE = [[0, 0.108, 0.006], [0, 0.094, 0.006], [0, 0.074, 0.002], [0, 0.044, 0], [0, 0.006, 0], [0, -0.034, 0.004], [0, -0.076, 0.012], [0, -0.12, 0.029], [0, -0.16, 0.058]], THICK = [0.021, 0.0205, 0.0215, 0.0245, 0.0275, 0.0245, 0.0155, 0.0078, 0.0015];

// A grid of skin with our own detail per level. seg: [[u, v] for each level]; from: a point the surface must face away from.
function patch(k, seg, fn, o = {}) {
  if (k.dry) return; const [U, V] = seg[k.lod], st = k.x.p.length / 3, e = 0.006;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) {
    const u = i / U, v = j / V, q = fn(u, v), n = cross(sub(fn(Math.min(1, u + e), v).p, fn(Math.max(0, u - e), v).p), sub(fn(u, Math.min(1, v + e)).p, fn(u, Math.max(0, v - e)).p)); let m = len(n) < 1e-12 ? [0, 1, 0] : norm(n); if (o.from && dot(m, sub(q.p, o.from)) < 0) m = mul(m, -1); if (q.n) m = q.n;
    k.vtx(q.p, m, q.w, { u, v, ...o, ...q });
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = st + i * (V + 1) + j; k.x.i.push(a, a + V + 1, a + V + 2, a, a + V + 2, a + 1); }
}

// A pane: loops round an off-centre heart, wavering like the bands of a cut stone, so colour and light both follow the rings.
// at(u, c) is the surface, half(u) its half width. s counts the rings; every pane starts whole rings further on (step), which keeps the bands
// in place and lets light run down the stair.
const LOOPS = [[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.25], [0.5, 1, 1.5, 2, 2.5, 3.1, 4.25], [2, 4.25]], HEART = 0.42;
function agate(k, M, at, half, o) {
  if (k.dry) return; const loops = LOOPS[k.lod], rho = q => Math.pow(sat((q - 0.25) / 4), 1 / 1.35), e = 0.004;
  const spot = (q, j) => { const a = j / M, b = a < 0.5 ? a * 2 : 2 - a * 2, u = 0.5 - 0.5 * C(PI * b), x = u * 0.995, y = j % M === 0 || a === 0.5 ? 0 : half(u) * (a < 0.5 ? -1 : 1), g = a * TAU, z = q * (1 + 0.16 * (1 - q) * (S(3 * g + o.f) + 0.7 * S(5 * g - o.f * 2))); return [mix(HEART, x, z), y * z]; };
  const put = ([u, c], q) => { const n = norm(cross(sub(at(u + e, c), at(u - e, c)), sub(at(u, c + e * 0.1), at(u, c - e * 0.1)))), y = Math.abs((q % 1) - 0.5) * 2, d = (q - 0.25) / 4; return k.vtx(at(u, c), n, o.w(u), { region: o.region, thin: 1, u, v: 0.5, s: (q + o.step) / BANDS, glow: 0.015 + (0.1 + 0.2 * (1 - d) ** 2 + 0.16 * d * d) * (k.lod > 1 ? 0.5 : 1 - ss(0.2, 0.8, y)) }); };
  const mid = put([HEART, 0], 0.5), id = loops.map(q => Array.from({ length: M }, (_, j) => put(spot(rho(q), j), q)));
  for (let j = 0; j < M; j++) { const n = (j + 1) % M; k.x.i.push(mid, id[0][j], id[0][n]); for (let q = 0; q + 1 < loops.length; q++) k.x.i.push(id[q][j], id[q + 1][j], id[q + 1][n], id[q][j], id[q + 1][n], id[q][n]); }
}

export default {
  id: 'moths', name: 'Kindlewhorl', kind: 'swarm', height: 0.5, head: 'head', headSize: 0.085, size: [0.7, 1.25], young: 0.6, herd: [18, 48], walk: 0.6, run: 3.2, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'lumen', 'archipelago'], alt: [0.8, 7], lookLimit: [1.2, 0.8],
  build(k, r, P) {
    const V = { len: r.range(0.92, 1.1), wide: r.range(0.88, 1.12), lean: r.range(0.16, 0.34), swap: r() < 0.5, body: r.range(0.94, 1.08), turns: r.range(2.4, 3.4), point: r.range(0.44, 0.64), ph: Array.from({ length: N }, () => r.range(0, TAU)) };
    // colours: the stair runs from warm glass at the top to cool glass at the tail, round a flame, on a dark velvet animal
    const flame = mix3(P.leaf[2], [1, 0.46, 0.1], 0.6), cool = P.glow || mix3(P.sea[1], [0.3, 1, 0.75], 0.3), [w0, w1] = V.swap ? [P.leaf[2], P.leaf[1]] : [mix3(P.leaf[2], [1, 0.9, 0.6], 0.15), mix3(P.leaf[1], P.leaf[2], 0.2)], dark = mix3(mul(rich(mix3(w1, P.sea[0], 0.25), 1.2), 0.1), [0.03, 0.016, 0.06], 0.6);
    const glass = (a, b, g, amt) => ({ a, b, c: mix3(a, [1, 1, 1], 0.4), pattern: PATTERN.BANDS, scale: BANDS, sharp: 0.55, rough: 0.2, thin: 1, counter: 0, irid: 0.1, glow: rich(g, 1.6), glowAmt: amt, pulse: PULSE.WAVE, pulseSpeed: 0.4, pulseFreq: 2.2 });
    k.skin(R.FIN, glass(mix3(w0, flame, 0.25), mul(rich(mix3(w1, flame, 0.3), 1.5), 0.6), mix3(w0, flame, 0.5), 3.4));
    k.skin(R.CREST, glass(mix3(w1, w0, 0.3), mul(rich(w1, 1.5), 0.5), mix3(w1, flame, 0.3), 3.2));
    k.skin(R.SHELL, glass(mix3(cool, w0, 0.12), mul(rich(mix3(cool, P.sea[0], 0.45), 1.4), 0.6), mix3(cool, w0, 0.05), 3));
    k.skin(R.BODY, { a: dark, b: mul(rich(mix3(flame, [1, 0.42, 0.06], 0.5), 1.4), 0.5), c: dark, pattern: PATTERN.FADE, scale: 60, sharp: 0.3, rough: 0.5, counter: 0, glow: rich(mix3(flame, [1, 0.4, 0.06], 0.5), 1.25), glowAmt: 6, pulse: PULSE.BREATHE, pulseSpeed: 0.45, pulseFreq: 0, irid: 0.03 });
    k.skin(R.HORN, { a: mix3(w0, [1, 0.9, 0.75], 0.45), b: mix3(w1, w0, 0.5), c: w0, pattern: PATTERN.FADE, sharp: 0.2, rough: 0.35, thin: 0.3, counter: 0, glow: flame, glowAmt: 2 });
    k.skin(R.GLOW, { a: flame, b: flame, c: flame, rough: 0.4, thin: 0.6, counter: 0, glow: mix3(flame, [1, 0.36, 0.06], 0.3), glowAmt: 2.6 });
    k.skin(R.EYE, { a: rich(mix3(flame, [1, 0.75, 0.2], 0.4), 1.2), b: mul(rich(mix3(flame, w1, 0.4), 1.4), 0.6), c: mul(dark, 0.5), glow: flame, glowAmt: 0.5, pattern: 0 });

    // bones
    const B = V.body, ln = LINE.map(([x, y, z]) => [x, y * B, z * B]), root = k.bone('body', null, [0, 0, 0]), chest = k.bone('chest', root, ln[3]), neck = k.bone('neck', chest, ln[1]), H = [0, 0.125 * B, -0.013], head = k.bone('head', neck, [0, 0.106 * B, 0.004]), jaw = k.bone('jaw', head, [0, H[1] - 0.004, 0.008]), crest = k.bone('crest', head, [0, H[1] - 0.004, 0.014]), belly = k.bone('belly', root, ln[4]), tail0 = k.bone('tail0', belly, ln[5]), tail1 = k.bone('tail1', tail0, ln[7]);
    const fine = k.smooth(ln, THICK, 64), on = t => { const f = clamp(t, 0, 1) * 64, i = Math.min(63, Math.floor(f)), a = fine[i], b = fine[i + 1]; return { p: mix3(a.p, b.p, f - i), r: mix(a.r, b.r, f - i) }; }, run = [[head, 0], [neck, 0.12], [chest, 0.34], [belly, 0.52], [tail0, 0.7], [tail1, 0.9]], bodyW = t => { let i = 0; while (i < run.length - 2 && t > run[i + 1][1]) i++; const g = sat((t - run[i][1]) / (run[i + 1][1] - run[i][1])); return [[run[i][0], 1 - g], [run[i + 1][0], g]]; }, atY = y => { let b = 0; for (let i = 1; i <= 64; i++) if (Math.abs(fine[i].p[1] - y) < Math.abs(fine[b].p[1] - y)) b = i; return b / 64; };

    // panes. u runs out from the body, x across (-1 the edge nearer the pane above). Cupped, so that they close into a globe.
    const T = Array.from({ length: N }, (_, i) => atY(HY(i) * B)), HG = T.map((t, i) => mad(on(t).p, OUT[i], on(t).r * 0.75)), shape = u => Math.pow(u, V.point) * Math.pow(1 - u, 0.56) * Math.pow(V.point + 0.56, V.point + 0.56) / (Math.pow(V.point, V.point) * Math.pow(0.56, 0.56)), half = (i, u) => LEN[i] * V.len * 0.27 * V.wide * shape(clamp(u, 0, 1)) + 0.003 * (1 - u), at = (i, u, c = 0) => {
      const L = LEN[i] * V.len, w = L * 0.27, tw = 0.3 * (1 - 0.5 * u), p = mad(HG[i], OUT[i], u * L); return add(add(p, mul(TAN[i], c * C(tw) + V.lean * L * Math.pow(Math.max(u, 0), 2.3))), [0, -c * S(tw) - 0.42 * L * u * u + 0.1 * L * u - 0.4 * c * c / w, 0]);
    };
    const pb = [], qb = []; for (let i = 0; i < N; i++) { const p = bodyW(T[i]), b = p[0][1] > p[1][1] ? p[0][0] : p[1][0]; pb.push(k.bone('pane' + i, b, HG[i])); qb.push(k.bone('tip' + i, pb[i], at(i, 0.46))); }
    const region = i => (i < 4 ? R.FIN : i < 7 ? R.CREST : R.SHELL);
    for (let i = 0; i < N; i++) {
      const pw = u => { const g = ss(0.24, 0.72, u); return [[pb[i], 1 - g], [qb[i], g]]; }, f = V.ph[i];
      agate(k, [26, 14, 10][k.lod], (u, c) => at(i, u, c), u => half(i, u), { f, step: i, w: pw, region: region(i) });
      if (k.lod < 2) patch(k, [[10, 3], [5, 3]], (u, v) => { const a = v * TAU, q = 0.0032 * (1 - 0.85 * u), t = u * 0.86, p = at(i, t); return { p: add(mad(p, TAN[i], q * C(a)), [0, q * S(a), 0]), n: norm(add(mul(TAN[i], C(a)), [0, S(a), 0])), w: pw(t), s: u, glow: 0.1 * (1 - u) }; }, { region: R.HORN, thin: 0.3 });
    }

    // body: one smooth tube. Dark velvet runs into live flame through a spiral of stripes that follows the stair.
    const lit = t => ss(0.16, 0.44, t) * ss(1, 0.64, t);
    patch(k, [[40, 18], [18, 9], [8, 5]], (u, v) => { const t = u, a = -v * TAU, q = on(t), l = lit(t), sp = 0.5 + 0.5 * C(a + t * V.turns * TAU), d = [S(a), 0, -C(a)], fil = Math.pow(sp, 3) * ss(0.3, 0.5, t), bump = 1 + 0.05 * l * fil; return { p: mad(q.p, d, q.r * bump), w: bodyW(t), n: d, s: sat(0.1 + l * (0.62 + 0.25 * sp)), glow: l * (0.14 + 0.4 * fil), thin: 0.4 * l }; }, { region: R.BODY });

    // head: a soft dark drop. Broad blunt muzzle, a wide mouth that really opens on the light inside, a crown swept back into the spiral
    const ball = (a, e) => [S(a) * C(e), S(e), -C(a) * C(e)], bumps = [[ball(0, -0.25), 0.0085, 0.6], [ball(PI, 0.8), 0.016, 0.55], [ball(1.1, -0.35), 0.004, 0.4], [ball(-1.1, -0.35), 0.004, 0.4], [ball(0.72, 0.72), 0.0045, 0.3], [ball(-0.72, 0.72), 0.0045, 0.3], [ball(0.74, 0.12), -0.0055, 0.36], [ball(-0.74, 0.12), -0.0055, 0.36]];
    const rad = d => { let q = 1 / Math.hypot(d[0] / 0.037, d[1] / 0.031, d[2] / 0.035); for (const [c, h, w] of bumps) q += h * Math.exp(-((d[0] - c[0]) ** 2 + (d[1] - c[1]) ** 2 + (d[2] - c[2]) ** 2) / (w * w)); return q; }, skull = (a, e, g = 1) => { const d = ball(a, e); return mad(H, d, rad(d) * g); };
    const MA = 1.42, lip = a => -0.4 + 0.26 * Math.pow(Math.min(1, Math.abs(a) / MA), 2) - 0.03 * C(a * 3), hinge = a => ss(MA + 0.25, MA - 0.35, Math.abs(a));
    if (k.lod < 2) {
      const hs = [[30, 12], [16, 7], [1, 1]];
      const V1 = 1 / hs[k.lod][1], V2 = 1 / [8, 5, 1][k.lod], roll = (v, w) => (v < w ? mix(0.84, 1, S(v / w * PI / 2)) : 1);
      patch(k, hs, (u, v) => { const a = (u - 0.5) * TAU, t = sat((v - V1) / (1 - V1)); return { p: skull(a, mix(lip(a), PI / 2, Math.pow(t, 1.15)), roll(v, V1)), w: head, s: v < V1 * 0.5 ? 0.6 : 0.08, glow: v < V1 * 0.5 ? 0.25 : 0 }; }, { region: R.BODY, from: H });
      patch(k, [[30, 8], [16, 5], [1, 1]], (u, v) => { const a = (u - 0.5) * TAU, t = sat((v - V2) / (1 - V2)), j = hinge(a) * ss(1.05, 0.5, t); return { p: skull(a, mix(lip(a) + 0.03 * hinge(a), -PI / 2, t), roll(v, V2) * (1 - 0.02 * ss(0.3, 0, t))), w: [[jaw, j], [head, 1 - j]], s: v < V2 * 0.5 ? 0.6 : 0.08 + 0.4 * ss(0, 0.5, t) * ss(2.4, 0.6, Math.abs(a)), glow: v < V2 * 0.5 ? 0.25 : 0.07 * ss(0.15, 0.7, t) * ss(2, 0.5, Math.abs(a)) }; }, { region: R.BODY, from: H });
      k.bead(add(H, [0, -0.004, -0.004]), [0.0285, 0.021, 0.029], head, { region: R.GLOW, glow: 0.7, seg: 14, thin: 0.6 });
    } else k.bead(add(H, [0, 0.001, -0.002]), [0.04, 0.034, 0.041], head, { region: R.BODY, glow: 0, thin: 0, s: 0.1, seg: 36 });
    // eyes: large, low and wide apart, under a soft lid
    k.mirror(s => {
      const er = 0.0142, d0 = ball(s * 0.72, 0.13), g = norm([s * 0.56, 0.1, -0.8]), c = mad(H, d0, rad(d0) - 0.0062), up = norm(mad([0, 1, 0], g, -g[1])), rt = cross(g, up), lid = k.bone(s < 0 ? 'lidL' : 'lidR', head, c);
      patch(k, [[18, 7], [11, 5], [6, 2]], (u, v) => { const th = v * PI * 0.56, ph = u * TAU, x = S(th) * C(ph), y = S(th) * S(ph), d = add(add(mul(rt, x), mul(up, y)), mul(g, C(th))); return { p: mad(c, d, er), n: d, w: head, u: 0.5 + x * 0.36, v: 0.5 + y * 0.36, s: 0 }; }, { region: R.EYE });
      // two lids meet at the corners. The upper one rides on its own bone, so the eye can narrow, widen and close
      const shut = (seg, a0, a1, bow, bone, rr) => patch(k, seg, (u, v) => { const h = (u - 0.5) * 2, w = v < 0.25 ? 0 : (v - 0.25) / 0.75, y = mix(a0 - bow * h * h, a1, w), d = norm(add(add(mul(g, C(y) * C(h * 1.5)), mul(rt, S(h * 1.5) * C(y))), mul(up, S(y)))); return { p: mad(c, d, er * (v < 0.25 ? mix(1.0, rr, v / 0.25) : rr)), w: bone, s: v < 0.3 ? 0.3 : 0.1, glow: 0 }; }, { region: R.BODY, from: c });
      if (k.lod < 2) { shut([[16, 8], [8, 4]], 0.62, 2.1, 0.3, lid, 1.09); shut([[16, 4], [8, 2]], -0.66, -1.5, -0.32, head, 1.07); }
    });
    // the spiral starts on the brow: a trail of sparks over the crown, then five small leaves on the nape
    if (k.lod < 2) for (let i = 0; i < (k.lod ? 3 : 5); i++) { const f = i / (k.lod ? 2 : 4), a = -0.35 + 2.5 * f, d = ball(a, 0.75 + 0.35 * S(PI * f)); k.bead(mad(H, d, rad(d)), 0.0016 + 0.0012 * f, head, { seg: 6, glow: 0.8 }); }
    for (let i = 0; i < 5; i++) { const a = PI * 0.52 + i * 0.62, o = [S(a), 0, -C(a)], t = [C(a), 0, S(a)], L = 0.05 + 0.0095 * i, b = mad(add(H, [0, -0.006 - 0.004 * i, 0.002]), o, 0.028); agate(k, [14, 8, 7][k.lod], (u, c) => add(add(mad(b, o, L * (0.85 * u - 0.12 * u * u)), mul(t, c + 0.2 * L * u * u)), [0, L * (0.12 * u - 0.8 * u * u) - c * c / (L * 0.6), 0]), u => L * 0.36 * shape(sat(u)) + 0.002, { f: V.ph[i], step: i >> 1, w: u => (u < 0.15 ? [[head, 0.6], [crest, 0.4]] : crest), region: R.FIN }); }
  },
  pose(p, c) {
    const m = c.m, t = c.t, M = c.mem, sp = c.speed / c.scale, run = sat((sp - 0.8) / 2.4), rest = m.rest, still = Math.max(m.show, m.glide * 0.9, rest, m.alert * 0.7);
    M.ph = (M.ph ?? c.seed * 7) + c.dt * (1.5 + 1.5 * run + 1.6 * m.fear + 3.4 * m.feed * (1 - rest) - 0.9 * m.show - 1.2 * rest); const ph = M.ph * TAU, amp = (0.36 + 0.2 * run - 0.12 * m.feed) * (1 - still) * (1 - 0.6 * m.fear) + 0.05 * m.alert + 0.24 * m.show, wind = S(ph * 0.5) * (0.22 + 0.2 * run) * (1 - still) + 0.75 * m.show * S(t * 0.9) + 0.25 * rest;
    const tip = -(0.06 + 0.24 * sat(sp * 1.8) + 0.82 * run + 0.55 * m.feed) * (1 - Math.max(rest, m.show)) + 0.12 * m.show + 0.05 * S(t * 1.1 + c.seed * 8) + 0.22 * m.alert; p.turn('body', tip, 0.5 * m.show * S(t * 0.45), 0.08 * S(t * 0.83 + c.seed * 5) + c.bank * 0.7 + 0.1 * rest); p.move('body', 0.012 * S(t * 1.3 + c.seed * 11), 0.012 * S(ph - 0.5) * amp + 0.014 * S(t * 0.9) + 0.05 * m.alert - 0.02 * rest, 0);
    // the spring: the upper half winds one way, the lower half the other
    p.turn('chest', 0.05 * S(ph - 0.6) * amp, wind, 0); p.turn('belly', -0.05 * S(ph) * amp + 0.12 * run + 0.12 * m.feed, -wind, 0); p.turn('tail0', -0.25 * m.show + 0.12 * S(ph - 1) * amp + 0.2 * run + 0.3 * m.feed - 0.2 * m.alert + 0.35 * rest, -wind * 0.8, 0.07 * S(t * 1.2)); p.turn('tail1', -0.35 * m.show + 0.2 * S(ph - 1.7) * amp + 0.2 * run + 0.35 * m.feed - 0.3 * m.alert + 0.5 * rest, -wind * 0.8, 0.1 * S(t * 1.2 - 0.8));
    for (let i = 0; i < N; i++) {
      const a = TAN[i], o = OUT[i], w = ph - i * 0.58, q = m.call * Math.pow(0.5 + 0.5 * C(t * 4.6 - i * 0.62), 3), lay = mix(-0.3, -0.5, run) + 0.95 * m.alert + (1.02 - 0.05 * i) * m.show + 0.05 * m.feed - (0.02 + 0.075 * i) * m.fear - 0.25 * m.call - 0.6 * Math.max(0, -o[2]) * Math.max(m.alert, 0.75 * m.show), e = mix(lay + S(w) * amp + 1.25 * q, -0.8 + 0.03 * S(t * 1.4 - i * 0.3), rest), f = mix(-0.34 * C(w) * amp * 1.6 - 0.2 * run + 0.25 * m.show * S(t * 1.6 - i * 0.6), 0.12, rest), b = mix(S(w - 1) * amp * 0.75 + 0.12 * m.show + 0.3 * q - 0.2 * m.fear, -0.62, rest);
      p.turn('pane' + i, a[0] * e + o[0] * f, 0, a[2] * e + o[2] * f); p.turn('tip' + i, a[0] * b, 0, a[2] * b); p.scale('pane' + i, 1 + 0.1 * q + 0.2 * m.show - 0.06 * m.fear);
    }
    // the neck undoes the winding and the tilt, so the face stays level and calm
    p.move('neck', 0, -0.02 * rest, 0); p.turn('neck', -tip * 0.42 + c.look[1] * 0.3 - 0.25 * m.feed + 0.2 * m.call - 0.2 * rest, -wind * 0.5 + c.look[0] * 0.4, 0); p.turn('head', -tip * 0.5 + c.look[1] * 0.6 - 0.3 * m.feed + 0.4 * m.call + 0.08 * m.alert - 0.38 * rest, -wind * 0.5 + c.look[0] * 0.55, 0.12 * S(t * 0.7 + c.seed * 3) * (1 - rest)); p.turn('jaw', -(0.5 * m.call * (0.65 + 0.35 * S(t * 9.2)) + 0.3 * m.feed * (0.5 + 0.5 * S(t * 7)) + 0.18 * m.fear), 0, 0);
    p.turn('crest', -(0.55 * m.call + 0.5 * m.alert + 0.35 * m.show - 0.2 * run - 0.3 * m.fear) + 0.06 * S(t * 2.1), 0, 0); { const l = Math.max(1.35 * c.wink, 0.02 * S(t * 0.7) - 0.2 * m.alert - 0.24 * m.fear + 0.3 * m.call + 0.12 * m.show + 1.4 * rest); p.turn('lidL', -l * 0.82, 0, l * 0.573); p.turn('lidR', -l * 0.82, 0, -l * 0.573); } p.scale('crest', 1 + 0.45 * m.call + 0.3 * m.alert + 0.35 * m.show - 0.15 * rest);
  }
};
