// Glass crawler: a soft, shy animal under two rows of stained-glass petals that ripple like oars. Light runs down its keel and out through the panes.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, mul, norm } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, NP = 9, NL = 6, W = [1, 1, 1];
// A soft-edged eye with a wide pupil. u and v are bent so that little white shows.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], a = k.seg(24), b = k.seg(16), st = k.x.p.length / 3;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * PI * 0.78, ph = i / a * PI * 2, q = S(th), x = q * C(ph), y = q * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = th > PI / 2 ? 1 / Math.max(q, 0.2) : Math.pow(q, 0.7); k.vtx([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], d, bone, { region: R.EYE, u: x * g * 0.5 + 0.5, v: y * g * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// The line an eyelid turns about, tilted so the outer corner hangs lower and the look stays gentle.
const hinge = (fwd, tilt) => { const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], c = C(tilt), s = S(tilt); return { f, x: rt.map((v, i) => v * c + up[i] * s), y: up.map((v, i) => v * c - rt[i] * s) }; };
const LOOK = s => [s * 0.7, 0.12, -1], HINGE = { L: hinge(LOOK(-1), -0.06), R: hinge(LOOK(1), 0.06) };
// Half a dome that swings down over the eye about that line.
function lid(k, c, r, H, bone) {
  k.sheet(18, 9, (u, v) => { const a = PI * (0.98 - 0.96 * u), b = mix(4.4, 1.35, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1.05 - 0.02 * Math.pow(v, 8)); return { p: [0, 1, 2].map(i => c[i] + q * (H.x[i] * x + H.y[i] * y + H.f[i] * z)), w: bone, s: 0 }; }, { region: R.BODY, thin: 0 });
}
// A soft rim round the eye where it meets the face.
function socket(k, c, r, dir, tube, bone) { const f = norm(dir), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; k.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI * 2; return [0, 1, 2].map(j => c[j] - f[j] * r * 0.1 + r * (rt[j] * C(a) + up[j] * S(a))); }), Array(13).fill(tube), { bones: [bone], region: R.BODY, seg: 8, steps: 30, s: [0, 0], thin: 0 }); }
// Catchlights: two small bright beads that sit up and forward of the pupil, on a bone that shrinks away when the lids close.
function glint(k, c, r, fwd, bone) {
  const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), ah = norm([f[0] * f[2], f[1] * f[2], -1 + f[2] * f[2]]); for (const [a, b, q] of [[0.3, 0.36, 0.15], [-0.2, -0.26, 0.065]]) { const d = norm([0, 1, 2].map(i => f[i] + ah[i] * a + up[i] * b)), t = norm([-d[2], 0, d[0]]), w = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]]; k.sheet(12, 4, (u, v) => { const g = u * PI * 2, h = Math.cos(v * PI / 2) * 0.03 * r; return { p: [0, 1, 2].map(i => c[i] + d[i] * (r * Math.sqrt(1 - (q * v) ** 2) + h + 0.004 * r) + r * q * v * (t[i] * C(g) + w[i] * S(g) * 1.15)), w: bone, s: 0, glow: 1 }; }, { region: R.CREST, thin: 0 }); }
}
// Keeps starts and stops smooth. A leg caught mid-swing when a walk begins steps from where it stands, and a leg left
// too far behind takes a quick extra step that lands on its normal schedule, so the body never has to drop to reach it.
function ease(G, M, c, lift, lim) {
  const O = G.o, sp = c.speed / c.scale, mov = sp > 0.06, st = G.duty * O.stride * mix(0.75, 1.9, sat(sp / O.runSpeed)) * Math.min(1, sp / 0.35), up = G.legs.filter(l => l.sw > 0 && l.sw < 1).length;
  const path = (l, a, b, q) => { const e = q * q * (3 - 2 * q), h = S(PI * q) * lift * c.scale; l.now = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * e + c.up[i] * h); };
  G.legs.forEach((l, i) => {
    const ph = (c.phase + l.phase) % 1; if (mov && !M.mov && l.sw > 0) l.s0 = l.sw;
    if (l.x > 0) { if (!mov || ph > G.duty) { l.x = 0; if (l.sw > 0) { l.from = l.seen; l.s0 = Math.min(l.sw, 0.95); } } else { l.x = Math.min(1, l.x + c.dt * 7); const to = c.ground(c.world([l.tip[0], 0, l.tip[2] - st * (0.5 - ph / G.duty)])); path(l, l.x0, to, l.x); l.pitch = 0.5 * S(PI * l.x); l.to = to; l.sw = 0.5; if (l.x === 1) { l.w = to; l.now = to; l.sw = 0; l.x = 0; } } }
    else if (l.sw === 0 && l.w) { const q = c.local(l.w), e = Math.hypot(q[0] - l.tip[0], q[2] - l.tip[2]); if (mov ? e > lim : e > lim || (e > 0.05 && up < G.legs.length / 3 && i % 3 === Math.floor(c.t * 5) % 3)) { l.x0 = l.from = l.to = l.now = l.w; l.sw = 0.001; if (mov) l.x = 0.001; } }
    if (l.s0) { if (l.sw < l.s0 || l.sw >= 1) l.s0 = 0; else { const q = (l.sw - l.s0) / (1 - l.s0); path(l, l.from, l.to, q); l.pitch *= q; } }
    l.seen = l.now;
  });
  M.mv = (M.mv || 0) + ((mov ? 1 : 0) - (M.mv || 0)) * Math.min(1, c.dt * 7); M.mov = mov;
}
export default {
  id: 'crawler', name: 'Glass crawler', kind: 'crawler', height: 0.62, headSize: 0.4, head: 'head', size: [0.75, 1.3], young: 0.4, herd: [2, 5], walk: 0.6, run: 2.8, voice: 'click', studioPal: 'dune', biomes: ['dune', 'ember', 'lumen'],
  gait: { stride: 0.42, duty: 0.7, lift: 0.055, runDuty: 0.52, runSpeed: 2.6, bounce: 0.003 }, lookLimit: [0.8, 0.5],
  build(k, r, P) {
    k.res = 0.0175; const L = k.lod, broad = r.range(0.93, 1.08), tall = r.range(0.9, 1.12), sweep = r.range(0.85, 1.2), warm = r(), hue = r(), long = r.range(0.92, 1.12);
    const dune = P.kind === 'dune', hot = P.kind === 'ember';
    const pane = dune ? mix3(P.sea[1], P.sea[0], 0.3 * warm) : hot ? mix3(P.rock[1], P.leaf[2], 0.4) : mix3(P.leaf[1], P.sea[1], 0.5 * hue), rim = dune ? mix3(P.leaf[2], P.sand, 0.4) : hot ? P.leaf[0] : P.leaf[2], lead = mul(mix3(P.rock[0], P.soil, 0.4), 0.3), hide = dune ? mix3(mix3(P.sand, P.g[1], 0.3), W, 0.3) : hot ? mix3(P.rock[1], P.leaf[1], 0.18) : mix3(P.sand, P.leaf[2], 0.25), back = dune ? mul(mix3(P.rock[0], P.sea[0], 0.3), 0.55) : mul(mix3(P.rock[0], P.leaf[0], 0.25), 0.7), pale = mix3(mix3(hide, P.sand, 0.4), W, 0.45), glow = P.glow || (hot ? P.leaf[0] : mix3(P.sea[1], [0.6, 1, 0.85], 0.35)), gA = P.glow ? 1.6 : 0.9;
    k.skin(R.BODY, { a: hide, b: back, c: pale, pattern: PATTERN.MARBLE, scale: 7.5, sharp: 0.55, dorsal: 0.6, rough: 0.42, bump: BUMP.PORES, bumpScale: 85, bumpAmt: 0.28, counter: 0.9, glow, glowAmt: gA, pulse: PULSE.WAVE, pulseSpeed: 0.5, pulseFreq: 1.6 });
    k.skin(R.FIN, { a: pane, b: lead, c: mix3(pane, W, 0.4), pattern: PATTERN.VEINS, scale: 5, sharp: 0.85, thin: 0.95, rough: 0.12, irid: 0.75, counter: 0, glow, glowAmt: gA, pulse: PULSE.WAVE, pulseSpeed: 0.5, pulseFreq: 1.6 });
    k.skin(R.HORN, { a: lead, b: mul(lead, 0.5), c: lead, rough: 0.3, counter: 0 });
    k.skin(R.SHELL, { a: mix3(rim, pane, 0.4), b: pane, c: rim, pattern: PATTERN.FADE, scale: 2, sharp: 0.1, rough: 0.16, irid: 0.5, counter: 0, glow, glowAmt: gA });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.35), b: glow, c: glow, rough: 0.25, thin: 0.8, counter: 0, glow, glowAmt: gA * 1.6, pulse: PULSE.WAVE, pulseSpeed: 0.5, pulseFreq: 1.6 });
    k.skin(R.CREST, { a: W, b: W, c: W, rough: 0.2, counter: 0, glow: W, glowAmt: 0.16 });
    k.skin(R.EYE, { a: mix3(pane, W, 0.25), b: mul(pane, 0.35), c: mul(pane, 0.22), glow, glowAmt: 0.05 });
    // ---- spine
    const yy = z => 0.2 + 0.05 * C((z - 0.05) * 1.9), pt = z => [0, yy(z), z];
    const root = k.bone('body', null, pt(0.03)), f0 = k.bone('fore0', root, pt(-0.2)), f1 = k.bone('fore1', f0, pt(-0.4)), head = k.bone('head', f1, pt(-0.56)), jaw = k.bone('jaw', head, [0, 0.165, -0.62]), b0 = k.bone('back0', root, pt(0.25)), b1 = k.bone('back1', b0, pt(0.47)), b2 = k.bone('back2', b1, pt(0.69)), spine = [f1, f0, root, b0, b1, b2], near = z => spine[Math.max(0, Math.min(5, Math.round((z + 0.41) / 0.218)))];
    const run = [[-0.56, head, 0.115], [-0.4, f1, 0.138], [-0.2, f0, 0.16], [0.03, root, 0.168], [0.25, b0, 0.155], [0.47, b1, 0.125], [0.69, b2, 0.085], [0.95, b2, 0.03]];
    for (let i = 0; i < run.length - 1; i++) k.flesh.cone(pt(run[i][0]), pt(run[i + 1][0]), run[i][2], run[i + 1][2], { bone: [run[i][1], run[i + 1][1]], k: 0.06, sq: [1.06 * broad, 0.86, 1], s: [i / 7, (i + 1) / 7] });
    // soft rolls along the sides
    k.relief((x, y, z) => z < -0.46 || y < 0.1 ? 0 : 0.0065 * S((z + 0.42) * PI / 0.075));
    // ---- a broad, gentle face
    k.flesh.ball([0, 0.225, -0.66], [0.142, 0.108, 0.14], { bone: head, k: 0.08, s: [0, 0] }).ball([0, 0.195, -0.765], [0.104, 0.064, 0.07], { bone: head, k: 0.07, s: [0, 0] }).ball([0, 0.158, -0.73], [0.088, 0.035, 0.085], { bone: jaw, k: 0.03, s: [0, 0] });
    k.tube([[-0.098, 0.212, -0.752], [-0.062, 0.18, -0.815], [0, 0.17, -0.836], [0.062, 0.18, -0.815], [0.098, 0.212, -0.752]], [0.0015, 0.0042, 0.0045, 0.0042, 0.0015], { bones: [head], region: R.HORN, seg: 5, steps: 16 });
    k.mirror((s, n) => {
      const e = [s * 0.096, 0.272, -0.712], f = LOOK(s), q = 0.061; const sd = norm([s * 0.95, 0.18, -0.85]); k.flesh.ball([0, 1, 2].map(i => e[i] - sd[i] * 0.034), 0.067, { bone: head, k: 0.03, s: [0, 0] }); socket(k, e, q, sd, 0.0085, head); eye(k, e, q, f, head); lid(k, e, q, HINGE[n], k.bone('lid' + n, head, e)); glint(k, e, q, f, k.bone('glint' + n, head, e));
      k.flesh.cutBall([s * 0.03, 0.222, -0.838], [0.007, 0.005, 0.01], 0.008);
      // long glass brows that sweep back over the petals
      const g = [[s * 0.075, 0.318, -0.68], [s * 0.15, 0.45, -0.6], [s * 0.27, 0.52, -0.38], [s * 0.38, 0.5, -0.1], [s * 0.45, 0.42, 0.16]], w = k.spine('brow' + n, head, [g[0], g[2], g[4]]); k.tube(g, [0.012, 0.0105, 0.0085, 0.0065, 0.004], { bones: w, region: R.SHELL, ridges: 24, ridgeDepth: 0.35, seg: 7, steps: 48, glow: t => ss(0.55, 1, t) * 0.7 }); k.blade(g[4], [s * 0.45, -0.55, 0.8], [s, 0, -0.5], 0.13, 0.026, w[1], { region: R.FIN, nu: 8, curl: 0.15, thin: 0.95, glow: 0.3 }); k.chain(w, g[4], { stiff: 0.55, grav: 0.4, wind: 0.5, drag: 0.1 });
    });
    // ---- bonnet: a halo of panes behind the face
    const hood = k.bone('hood', f1, [0, 0.29, -0.52]), HP = (u, v) => { const a = (u - 0.5) * 3.1, sc = 0.84 + 0.16 * Math.pow(Math.abs(S(u * PI * 5)), 0.7), q = 0.05 + 0.24 * tall * v * (0.8 + 0.2 * C(a)) * mix(1, sc, v * v); return [S(a) * q * 1.12 * broad, 0.285 + C(a) * q * 0.9, -0.52 + 0.16 * v * v - 0.02 * v]; };
    k.sheet(40, 9, (u, v) => ({ p: HP(1 - u, v), w: hood, s: 0.05 + 0.13 * Math.floor(u * 4.999), glow: 0.3 * ss(0.84, 1, v) + 0.2 * ss(0.4, 0, v) }), { region: R.FIN, thin: 0.95 });
    for (let i = 0; i < 6; i++) k.tube([0.05, 0.5, 0.97].map(v => HP(i / 5, v)), [0.009, 0.007, 0.003], { bones: [hood], region: R.HORN, seg: 6, steps: 7 });
    // ---- the petals: narrow at the keel, broad and pointed at the end, the last two pairs drawn out into a train
    for (let i = 0; i < NP; i++) {
      const q = i / (NP - 1), z0 = -0.35 + 0.132 * i, y0 = yy(z0) + 0.13 - 0.06 * ss(0.6, 1, q), tr = ss(0.68, 1, q), len = mix(0.27 + 0.27 * S(PI * Math.min(1, 0.12 + 0.62 * q)), 0.62 * long, tr) * broad, wd = mix(0.125 + 0.045 * S(PI * q), 0.06, tr); k.bead([0, y0 + 0.012, z0 + 0.02], [0.02, 0.015, 0.032], near(z0), { s: i / NP, seg: 10 });
      k.mirror((s, n) => {
        const b = k.bone('pet' + n + i, near(z0), [s * 0.03, y0, z0]), at = (u, x) => { const w = wd * Math.pow(S(PI * (0.1 + 0.89 * Math.pow(u, 1.35))), 0.75) * mix(0.5, 1, ss(0, 0.4, u)), out = len * mix(1, 0.32, tr), back = sweep * mix(0.2, 0.62, tr) * Math.pow(u, 1.5); return [s * (0.03 + out * (u - 0.12 * u * u)), y0 + tall * mix(0.17, 0.07, tr) * S(u * 2.1) - mix(0.24, 0.12, tr) * u * u * u - 0.03 * x * x * S(PI * Math.min(1, u * 1.1)) + 0.02 * x * (1 - tr), z0 + x * w + back]; };
        k.sheet(18, 8, (u, v) => { const x = (s > 0 ? 1 - v : v) * 2 - 1; return { p: at(u, x), w: b, s: i / NP + 0.13 * Math.floor((x + 1) * 1.4999) + 0.09 * Math.floor(u * 2.999), glow: 0.26 * Math.pow(Math.abs(x), 6) * ss(0, 0.3, u) + 0.32 * ss(0.84, 1, u) + 0.24 * ss(0.35, 0, u) }; }, { region: R.FIN, thin: 0.95 });
        for (const x of L < 2 && tr < 0.5 ? [-0.36, 0.36] : [0]) k.tube([0.02, 0.35, 0.7, 0.97].map(u => { const z = at(u, x * (1 - 0.5 * u * u)); return [z[0], z[1] + 0.002, z[2]]; }), [0.0085, 0.0065, 0.0045, 0.002], { bones: [b], region: R.HORN, seg: 5, steps: 9 });
      });
    }
    // ---- plump legs, six pairs, moving in a wave
    for (let i = 0; i < NL; i++) k.mirror((s, n) => {
      const z = -0.37 + 0.19 * i, fan = (i - 2.4) * 0.016, big = 0.86 + 0.18 * S(PI * (i + 0.7) / (NL + 0.4)), h = [s * 0.115 * broad, 0.175, z], q = [s * 0.235 * broad, 0.2, z + fan], t = [s * 0.262 * broad, 0, z + fan * 1.6], u = k.bone('up' + n + i, near(z), h), l = k.bone('lo' + n + i, u, q), sv = (z + 0.5) / 1.4;
      k.flesh.cone([s * 0.09, 0.17, z], q, 0.062 * big, 0.044 * big, { bone: u, k: 0.045, s: [sv, sv] }).cone(q, [t[0], 0.045, t[2]], 0.043 * big, 0.03 * big, { bone: l, k: 0.03, s: [sv, sv] }).ball([t[0], 0.028, t[2] - 0.012], [0.042 * big, 0.029, 0.05 * big], { bone: l, k: 0.02, s: [sv, sv] });
      for (const x of [-0.026, 0, 0.026]) k.bead([t[0] + x * big, 0.02, t[2] - 0.055 * big + Math.abs(x) * 0.35], [0.0125, 0.0125, 0.017], l, { s: sv, seg: 8, glow: 0.35 });
      k.leg({ upper: u, lower: l, tip: t, pole: [s, 0.9, 0], phase: (i * 0.17 + (n === 'L' ? 0 : 0.5)) % 1 });
    });
  },
  pose(p, c) {
    const m = c.m, t = c.t, G = c.gait, run = G.run, br = S(t * 1.1 + c.seed * 9), ph = c.phase * PI * 2, mov = Math.min(1, c.speed / c.scale / 0.5);
    G.o.stride = 0.42 * (1 - 0.4 * Math.min(1, Math.abs(c.turn) / 0.6)) * (1 - 0.3 * run); ease(G, c.mem, c, 0.055, 0.165); // short legs: quick small steps at a run and through a turn
    p.move('body', 0, 0.006 * br - m.rest * 0.075 - m.fear * 0.02 - run * 0.02 - c.mem.mv * 0.012 + m.show * 0.035 + m.alert * 0.025, 0);
    // the spine snakes a little, and bends into turns
    const bend = -c.turn * 0.12; ['fore0', 'fore1'].forEach((b, i) => p.turn(b, m.alert * 0.16 + m.call * 0.12 + m.show * 0.06 - m.feed * 0.05 + 0.02 * S(ph * 2 - i), 0.07 * mov * S(ph + 0.9 * (i + 1)) - bend + c.look[0] * 0.14, 0)); ['back0', 'back1', 'back2'].forEach((b, i) => p.turn(b, 0.015 * S(ph * 2 + i), -0.07 * mov * S(ph - 0.9 * (i + 1)) + bend, 0));
    p.turn('head', c.look[1] * 0.6 - m.feed * (0.32 + 0.05 * S(t * 3)) + m.alert * 0.12 + m.call * 0.28 - m.rest * 0.2 - m.fear * 0.12, c.look[0] * 0.6 + m.feed * 0.25 * S(t * 0.8), 0.08 * S(t * 0.7) * (1 - run)); p.turn('jaw', -0.18 * m.call * (0.6 + 0.4 * S(t * 9)) - 0.12 * m.feed * (0.5 + 0.5 * S(t * 7)));
    const sq = sat(0.13 + m.rest * 0.95 + m.show * 0.2 + m.call * 0.35 - m.alert * 0.2 - m.fear * 0.2); for (const n of ['L', 'R']) { p.scale('glint' + n, 1 - 0.3 * ss(0.4, 0.7, sq)); const h = HINGE[n].x, a = -1.9 * sq - 0.75 * ss(0.6, 1, sq); p.turn('lid' + n, h[0] * a, h[1] * a, h[2] * a); }
    for (const [n, q] of [['L', -1], ['R', 1]]) for (let i = 0; i < 2; i++) p.turn('brow' + n + i, 0.07 * S(t * 1.3 - i * 0.9 + q) - m.alert * 0.3 + m.rest * 0.12 + run * 0.15 - m.feed * 0.2 * (1 - i), q * (0.06 * S(t * 0.9 + i + q * 2) - 0.12 * run), 0);
    // bonnet: up when curious, laid flat under the petals when afraid
    p.turn('hood', 0.3 - 0.05 * br + m.alert * -0.2 + m.show * -0.12 + run * 0.35 + m.fear * 0.35 + m.rest * 0.3 + m.feed * 0.12, 0, 0);
    // petals: a ripple that follows the legs, or a full display
    const base = 0.12 + 0.95 * m.show + 0.3 * m.call + 0.18 * m.alert - 0.32 * m.rest - 0.26 * run - 0.3 * m.fear + 0.1 * m.feed; for (let i = 0; i < NP; i++) for (const [n, q] of [['L', -1], ['R', 1]]) {
      const w = 0.2 * mov * (1 - 0.6 * run) * S(ph - i * 0.75 + (q > 0 ? PI : 0)) + (0.05 + 0.12 * m.show) * (1 - m.rest) * S(t * (1.1 + m.show * 0.9) - i * 0.75) + m.call * 0.07 * S(t * 31 + i * 2.1), a = Math.max(-0.24, base + w); p.turn('pet' + n + i, 0.1 * m.show * S(t * 1.1 - i * 0.6), q * (0.1 * a - m.show * 0.12), q * a);
    }
  }
};
