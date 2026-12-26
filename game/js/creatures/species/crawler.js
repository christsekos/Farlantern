// Glass crawler: a low, shy animal blown out of dark glass. Lanterns burn inside its flanks, one to each segment, and shine out through the
// skin; over them it wears lacquered back plates and two rows of stained-glass leaves that ripple like oars. A curtain of fine glass tines
// hangs in its wide mouth, and two soft palps comb the sand through it.
import { R, PATTERN, PULSE, mix, mix3, ss, sat, mul, mad, norm, add, cross } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, NP = 9, NL = 6, W = [1, 1, 1], SEG = 0.132, Z0 = -0.35;
const yy = z => 0.2 + 0.05 * C((z - 0.05) * 1.9) + 0.05 * ss(0.8, 1.15, z), pt = z => [0, yy(z), z];
const RUN = [[-0.56, 0.115], [-0.4, 0.138], [-0.2, 0.16], [0.03, 0.168], [0.25, 0.155], [0.47, 0.125], [0.69, 0.085], [0.92, 0.04], [1.12, 0.012]];
const girth = z => { let i = 0; while (i < RUN.length - 2 && z > RUN[i + 1][0]) i++; const [a, ra] = RUN[i], [b, rb] = RUN[i + 1]; return mix(ra, rb, sat((z - a) / (b - a))); };
const axes = (f, tilt = 0) => { const d = norm(f), u = norm([-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1]]), r = cross(d, u), c = C(tilt), s = S(tilt); return { f: d, x: r.map((v, i) => v * c + u[i] * s), y: u.map((v, i) => v * c - r[i] * s) }; };
const LOOK = s => [s * 0.78, 0.16, -1], EYE = s => [s * 0.1, 0.268, -0.7], HINGE = { L: axes(LOOK(-1), 0.2), R: axes(LOOK(1), -0.2) };
// Sculpted glass. paint(p, n, tags) says how one point of it looks.
function blow(k, F, h, paint, relief) {
  if (k.dry) return; const m = polygonize(F, h, k.lod < 2 ? relief : null), st = k.x.p.length / 3;
  for (let i = 0; i < m.n; i++) { const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], w = []; for (let q = 0; q < 4; q++) if (m.bw[i * 4 + q] > 0) w.push([m.bi[i * 4 + q], m.bw[i * 4 + q]]); k.vtx(p, n, w, { ao: m.ao[i], ...paint(p, n, { s: m.at[i * 5 + 1], limb: m.at[i * 5 + 2], face: m.at[i * 5 + 3] }) }); }
  for (const q of m.idx) k.x.i.push(q + st);
}
// A dark globe with a bright crescent rising round its lower edge, like a moon: the pupil sits high and swallows most of the eye.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const { f, x: rt, y: up } = axes(fwd), a = k.seg(24), b = k.seg(14), st = k.x.p.length / 3;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * PI * 0.6, ph = i / a * PI * 2, q = S(th), x = q * C(ph), y = q * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = Math.min(1, th / 1.35) * 0.5; k.vtx(mad(c, d, r), d, bone, { region: R.EYE, u: C(ph) * g * 0.45 + 0.5, v: (S(ph) * g - 0.17) * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// Part of a dome round the eye, from angle b0 (behind) to b1 (in front): the lid, and the heavy brow plate above it.
function dome(k, c, r, H, bone, b0, b1, flare, o) { k.sheet(16, 10, (u, v) => { const a = PI * (0.98 - 0.96 * u), b = mix(b0, b1, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1 + flare * v * v * S(a)); return { p: [0, 1, 2].map(i => c[i] + q * (H.x[i] * x + H.y[i] * y + H.f[i] * z)), w: bone, s: o.rim ? ss(0.75, 1, v) : 0.62, glow: o.rim ? 0.25 * ss(0.8, 1, v) : 0 }; }, { region: o.region, thin: 0.05 }); }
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
    const L = k.lod, broad = r.range(0.93, 1.08), tall = r.range(0.9, 1.12), sweep = r.range(0.85, 1.2), warm = r(), hue = r(), long = r.range(0.92, 1.12), vary = Array.from({ length: NP }, () => r.range(0.86, 1.1));
    const dune = P.kind === 'dune', hot = P.kind === 'ember', lum = !dune && !hot;
    const pane = dune ? mix3(P.sea[1], P.sea[0], 0.3 * warm) : hot ? mix3(P.rock[1], P.leaf[2], 0.4) : mix3(P.leaf[1], P.sea[1], 0.5 * hue), rim = dune ? mix3(P.leaf[2], P.sand, 0.4) : hot ? P.leaf[0] : P.leaf[2], lead = mul(mix3(P.rock[0], P.soil, 0.4), 0.3);
    const glass = dune ? mul(mix3(P.sea[0], P.sea[1], 0.18 + 0.15 * hue), 0.36) : hot ? mul(mix3(P.rock[1], P.leaf[1], 0.3), 0.42) : mul(mix3(P.sea[0], P.sea[1], 0.4), 0.7), deep = dune ? mul(mix3(P.sea[0], P.rock[0], 0.25), 0.32) : hot ? mul(P.rock[0], 0.8) : mul(P.sea[0], 0.45), clear = dune ? mul(mix3(P.sea[1], [0.75, 0.95, 0.8], 0.15), 0.6) : hot ? mul(mix3(P.rock[1], P.leaf[0], 0.35), 0.55) : mul(mix3(P.leaf[1], W, 0.1), 0.6), plate = dune ? mul(mix3(P.rock[0], P.sea[0], 0.35), 0.5) : hot ? mul(P.rock[0], 1.2) : mul(mix3(P.leaf[0], P.sea[0], 0.55), 0.6);
    const glow = P.glow || (hot ? P.leaf[0] : mix3(P.leaf[2], [1, 0.46, 0.07], 0.8)), gA = P.glow ? 1.6 : 1.25, wave = { pulse: PULSE.WAVE, pulseSpeed: 0.5, pulseFreq: 1.6 };
    k.skin(R.BODY, { a: glass, b: deep, c: clear, pattern: PATTERN.FADE, scale: 6, sharp: 0.7, rough: 0.21, thin: 0, counter: 0.6, glow, glowAmt: P.glow ? 3.6 : 5.6, pulse: PULSE.BREATHE, pulseSpeed: 0.24, pulseFreq: 1.3 });
    k.skin(R.FIN, { a: pane, b: lead, c: mix3(pane, W, 0.4), pattern: PATTERN.VEINS, scale: 5, sharp: 0.85, thin: 0.95, rough: 0.12, irid: 0.75, counter: 0, glow, glowAmt: gA, ...wave });
    k.skin(R.HORN, { a: lead, b: mul(lead, 0.5), c: lead, rough: 0.3, counter: 0, glow, glowAmt: gA });
    k.skin(R.SHELL, { a: plate, b: rim, c: rim, pattern: PATTERN.FADE, scale: 9, sharp: 0.6, rough: 0.15, irid: 0.42, counter: 0, glow, glowAmt: gA, ...wave });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.35), b: glow, c: glow, rough: 0.25, thin: 0.8, counter: 0, glow, glowAmt: gA * 1.6, ...wave });
    k.skin(R.CREST, { a: mix3(clear, W, 0.3), b: mix3(rim, W, 0.25), c: rim, pattern: PATTERN.FADE, scale: 8, sharp: 0.2, thin: 0.9, rough: 0.3, counter: 0, glow, glowAmt: gA, pulse: PULSE.BREATHE, pulseSpeed: 0.3, pulseFreq: 2 });
    k.skin(R.EYE, { a: mix3(glow, W, 0.12), b: mul(mix3(glow, rim, 0.3), 0.55), c: mul(deep, 0.6), pattern: 0, glow, glowAmt: 0.12 });
    // ---- spine
    const root = k.bone('body', null, pt(0.03)), f0 = k.bone('fore0', root, pt(-0.2)), f1 = k.bone('fore1', f0, pt(-0.4)), head = k.bone('head', f1, pt(-0.56)), jaw = k.bone('jaw', head, [0, 0.182, -0.63]), b0 = k.bone('back0', root, pt(0.25)), b1 = k.bone('back1', b0, pt(0.47)), b2 = k.bone('back2', b1, pt(0.69)), spine = [f1, f0, root, b0, b1, b2], near = z => spine[Math.max(0, Math.min(5, Math.round((z + 0.41) / 0.218)))];
    const F = new Flesh(), ids = [head, f1, f0, root, b0, b1, b2, b2, b2]; for (let i = 0; i < RUN.length - 1; i++) F.cone(pt(RUN[i][0]), pt(RUN[i + 1][0]), RUN[i][1], RUN[i + 1][1], { bone: [ids[i], ids[i + 1]], k: 0.06, sq: [1.06 * broad, 0.86, 1] });
    // ---- a wide, low face. The upper lip overhangs a mouth that really opens; the lower jaw is a separate scoop that closes up under it
    const lip = [[0.08, 0.186, -0.725], [0.066, 0.178, -0.772], [0.036, 0.183, -0.806], [0, 0.175, -0.815]], H = (o = {}) => ({ bone: head, thin: 1, k: 0.07, s: [0.4, 0.4], ...o });
    F.ball([0, 0.232, -0.65], [0.142, 0.1, 0.14], H({ k: 0.08 })).ball([0, 0.212, -0.742], [0.095, 0.047, 0.08], H()).cutBall([0, 0.146, -0.75], [0.07, 0.042, 0.1], 0.02);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) F.cone([lip[i][0] * s, lip[i][1], lip[i][2]], [lip[i + 1][0] * s, lip[i + 1][1], lip[i + 1][2]], 0.0115 + 0.0015 * i, 0.013 + 0.0015 * i, H({ k: 0.02, s: [0, 0] })); F.cutBall([s * 0.026, 0.224, -0.818], [0.0075, 0.004, 0.012], 0.008); }
    const J = new Flesh(), JO = (o = {}) => ({ bone: jaw, thin: 1, k: 0.02, s: [0.4, 0.4], ...o }); J.ball([0, 0.16, -0.68], [0.08, 0.034, 0.1], JO({ k: 0.04 })).ball([0, 0.155, -0.752], [0.06, 0.024, 0.052], JO({ k: 0.03 })).cutBall([0, 0.19, -0.735], [0.05, 0.03, 0.068], 0.012); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) J.cone([lip[i][0] * s * 0.93, lip[i][1] - 0.022, lip[i][2] + 0.008], [lip[i + 1][0] * s * 0.93, lip[i + 1][1] - 0.022, lip[i + 1][2] + 0.008], 0.009, 0.0105, JO({ k: 0.014, s: [0, 0] }));
    k.mirror((s, n) => {
      const e = EYE(s), f = LOOK(s), q = 0.053, A = axes(f); F.ball(mad(e, A.f, -0.022), 0.069, H({ k: 0.04, s: [1, 1] })).cutBall(e, q * 0.96, 0.002).cutBall(mad(e, A.f, 0.145), 0.128, 0.01); eye(k, e, q, f, head);
      dome(k, e, q * 1.045, HINGE[n], k.bone('lid' + n, head, e), 4.2, 1.7, 0, { region: R.BODY }); dome(k, e, q * 1.2, HINGE[n], k.bone('ridge' + n, head, e), 2.9, 1.42, 0.16, { region: R.SHELL, rim: 1 });
      // two soft palps, always busy
      const pb = k.bone('palp' + n, head, [s * 0.082, 0.186, -0.725]); for (const [ln, wd, dx] of L ? [[0.12, 0.025, 0]] : [[0.12, 0.025, 0], [0.085, 0.018, 0.02]]) { const at = u => [s * (0.084 + dx + 0.024 * S(u * PI * 0.9) - 0.035 * u * u), 0.192 - ln * 0.7 * u * u - 0.02 * u + dx * 0.2, -0.718 + dx * 1.6 - ln * 0.9 * S(u * 1.45)]; k.sheet(14, 4, (u, v) => { const x = (s > 0 ? v : 1 - v) * 2 - 1, q = wd * Math.pow(S(PI * Math.min(0.997, 0.12 + 0.877 * u)), 0.8), a = at(u), T = norm(add(at(Math.min(1, u + 0.03)), mul(at(Math.max(0, u - 0.03)), -1))), B = norm(cross(T, [s * 0.75, 0.35, -0.55])); return { p: mad(a, B, s * x * q), w: pb, s: 0.1 + 0.12 * Math.floor(u * 2.999), glow: 0.35 * ss(0.7, 1, u) + 0.25 * Math.pow(Math.abs(x), 5) }; }, { region: R.FIN, thin: 0.95 }); k.tube([0, 0.33, 0.66, 0.98].map(at), [0.006, 0.0045, 0.003, 0.001], { bones: [pb], region: R.HORN, seg: 5, steps: 8 }); }
      k.bead([s * 0.052, 0.31, -0.728], 0.0105, head, { region: R.GLOW, s: 0.05, glow: 0.45, seg: 9 }); k.bead([s * 0.032, 0.302, -0.757], 0.007, head, { region: R.GLOW, s: 0.05, glow: 0.45, seg: 8 }); // small light-sensing beads
      // long glass brows that sweep back over the leaves
      const g = [[s * 0.075, 0.318, -0.64], [s * 0.15, 0.45, -0.57], [s * 0.27, 0.52, -0.37], [s * 0.38, 0.5, -0.1], [s * 0.45, 0.42, 0.16]], w = k.spine('brow' + n, head, [g[0], g[2], g[4]]); k.tube(g, [0.0125, 0.0105, 0.0085, 0.0065, 0.004], { bones: w, region: R.SHELL, ridges: 24, ridgeDepth: 0.35, seg: 7, steps: 48, s: [0.1, 1], glow: u => ss(0.55, 1, u) * 0.7 }); k.blade(g[4], [s * 0.45, -0.55, 0.8], [s, 0, -0.5], 0.15, 0.024, w[1], { region: R.FIN, nu: 10, curl: 0.35, thin: 0.95, glow: 0.3 }); k.chain(w, g[4], { stiff: 0.55, grav: 0.4, wind: 0.5, drag: 0.1 });
    });
    // ---- a crown plate that comes to a point between the eyes
    const dome2 = (x, z) => Math.max(0.232 + 0.1 * Math.sqrt(Math.max(0, 1 - (x / 0.142) ** 2 - ((z + 0.65) / 0.14) ** 2)), 0.212 + 0.047 * Math.sqrt(Math.max(0, 1 - (x / 0.095) ** 2 - ((z + 0.742) / 0.08) ** 2)));
    k.sheet(12, 14, (u, v) => { const q = (0.5 - u) * 2, wv = 0.062 * Math.pow(1 - Math.pow(v, 1.8), 0.8) * (1 - 0.35 * Math.exp(-(((v - 0.55) / 0.2) ** 2))) + 0.001, x = q * wv, z = -0.545 - 0.235 * v; return { p: [x, dome2(x, z) + 0.016 - 0.012 * q * q * q * q, z], w: head, s: Math.max(ss(0.6, 0.95, Math.abs(q)), ss(0.86, 0.97, v)), glow: 0.3 * ss(0.75, 1, Math.abs(q)) }; }, { region: R.SHELL, thin: 0.05 });
    // ---- bonnet: a halo of panes behind the face
    const hood = k.bone('hood', f1, [0, 0.29, -0.52]), HP = (u, v) => { const a = (u - 0.5) * 3.1, sc = 0.84 + 0.16 * Math.pow(Math.abs(S(u * PI * 5)), 0.7), q = 0.05 + 0.24 * tall * v * (0.8 + 0.2 * C(a)) * mix(1, sc, v * v); return [S(a) * q * 1.12 * broad, 0.285 + C(a) * q * 0.9, -0.52 + 0.16 * v * v - 0.02 * v]; };
    k.sheet(40, 9, (u, v) => ({ p: HP(1 - u, v), w: hood, s: 0.05 + 0.13 * Math.floor(u * 4.999), glow: 0.3 * ss(0.84, 1, v) + 0.2 * ss(0.4, 0, v) }), { region: R.FIN, thin: 0.95 });
    for (let i = 0; i < 6; i++) k.tube([0.05, 0.5, 0.97].map(v => HP(i / 5, v)), [0.009, 0.007, 0.003], { bones: [hood], region: R.HORN, seg: 6, steps: 7 });
    // ---- back plates, one to a segment, each lapping over the next
    for (let i = 0; i < NP + 1; i++) { const z0 = Z0 - 0.07 + SEG * i, b = near(z0 + 0.06), tl = i === NP ? 1.5 : 1; k.sheet(18, 6, (u, v) => { const a = (0.5 - u) * 2.7, z = z0 + (SEG * 1.42 * v + 0.026 * v * C(a * 1.6)) * tl, q = girth(z), lift = mix(0.004, 0.02, v * v) * ss(1.36, 0.9, Math.abs(a)) + 0.002; return { p: [S(a) * (q * 1.06 * broad + lift), yy(z) + C(a) * (q * 0.86 + lift), z], w: b, s: Math.max(ss(0.72, 0.98, v), 0.75 * ss(1.2, 1.34, Math.abs(a))), glow: 0.35 * ss(0.84, 1, v) }; }, { region: R.SHELL, thin: 0.05 }); }
    // ---- the leaves: narrow at the keel, broad, then drawn out into a curved tip; no two pairs quite the same length, and the last grow from the tail itself
    for (let i = 0; i < NP; i++) {
      const q = i / (NP - 1), tr = ss(0.68, 1, q), z0 = Z0 + SEG * i + 0.15 * ss(0.86, 1, q), y0 = yy(z0) + girth(z0) * 0.86 + 0.004, len = mix(0.3 + 0.27 * S(PI * Math.min(1, 0.12 + 0.62 * q)), 0.64 * long, tr) * broad * vary[i], wd = mix(0.13 + 0.05 * S(PI * q), 0.064, tr); k.bead([0, y0 + 0.018, z0 + 0.02], [0.02, 0.015, 0.032].map(v => v * mix(1, 0.7, tr)), near(z0), { s: i / NP, seg: 10 });
      k.mirror((s, n) => {
        const b = k.bone('pet' + n + i, near(z0), [s * 0.03, y0, z0]), at = (u, x) => { const w = wd * mix(0.5, 1, ss(0, 0.4, u)) * Math.pow(Math.max(0, 1 - Math.pow(u, mix(4.6, 2.4, tr))), 0.9) + 0.0015, out = len * mix(1, 0.32, tr), back = sweep * mix(0.2, 0.62, tr) * Math.pow(u, 1.5) + 0.1 * Math.pow(u, 6) * (1 - 0.5 * tr); return [s * (mix(0.03, 0.015, tr) + out * (u - 0.14 * u * u)), y0 + tall * mix(0.17, 0.07, tr) * S(u * 2.1) - mix(0.23, 0.12, tr) * u * u * u + 0.03 * Math.pow(u, 6) - 0.03 * x * x * S(PI * Math.min(1, u * 1.1)) + 0.02 * x * (1 - tr) * (1 - u), z0 + x * w + back]; };
        k.sheet(24, 8, (u, v) => { const x = (s > 0 ? 1 - v : v) * 2 - 1; return { p: at(u, x), w: b, s: i / NP + 0.13 * Math.floor((x + 1) * 1.4999) + 0.09 * Math.floor(u * 2.999), glow: 0.26 * Math.pow(Math.abs(x), 6) * ss(0, 0.3, u) + 0.32 * ss(0.84, 1, u) + 0.24 * ss(0.35, 0, u) }; }, { region: R.FIN, thin: 0.95 });
        for (const x of L < 2 && tr < 0.5 ? [-0.36, 0.36] : [0]) k.tube([0.02, 0.35, 0.7, 0.97].map(u => { const z = at(u, x * (1 - 0.6 * u * u)); return [z[0], z[1] + 0.002, z[2]]; }), [0.0085, 0.0065, 0.0045, 0.0015], { bones: [b], region: R.HORN, seg: 5, steps: 10 });
      });
    }
    // ---- legs, six pairs, moving in a wave: a stout thigh, a high knee with a light in it, a slim shank, an ankle and a two-hooked foot. The first pair is the strongest, the last the longest
    const knees = []; for (let i = 0; i < NL; i++) k.mirror((s, n) => {
      const z = -0.37 + 0.19 * i, big = [1.16, 0.98, 0.88, 0.86, 0.92, 1.0][i], fan = [-0.1, -0.05, -0.01, 0.03, 0.08, 0.15][i], o = [1.02, 0.98, 0.95, 0.95, 0.98, 1.02][i] * broad, h = [s * 0.11 * broad, 0.19, z], q = [s * 0.242 * o, 0.288 + 0.05 * (big - 0.9), z + fan * 0.7], t = [s * 0.335 * o, 0, z + fan * 1.8], u = k.bone('up' + n + i, near(z), h), l = k.bone('lo' + n + i, u, q), m = (a, b, v) => [mix(a[0], b[0], v), mix(a[1], b[1], v), mix(a[2], b[2], v)], a = add(m(q, t, 0.7), [s * 0.022, 0.012, 0]), T = (b, x = {}) => ({ bone: b, glow: 1, k: 0.05, s: [0.3, 0.3], ...x });
      if (L < 2) F.cone([s * 0.085, 0.185, z], q, 0.056 * big, 0.026 * big, T(u)).ball(q, 0.0275 * big, T(l, { k: 0.02 })); else k.tube([[s * 0.085, 0.185, z], q], [0.055 * big, 0.036 * big], { bones: [u], region: R.BODY, seg: 14, steps: 8, s: [0.4, 0.4] }); knees.push([...q, big]);
      k.tube([q, m(q, a, 0.45), a, add(m(a, t, 0.62), [s * 0.004, 0, -0.004]), [t[0], 0.012, t[2] - 0.012]], [0.026 * big, 0.0185 * big, 0.017 * big, 0.0105 * big, 0.0105 * big], { bones: [l], region: R.BODY, seg: L ? 9 : 11, steps: 14, s: [0.95, 0.05], glow: v => 0.09 * Math.exp(-(((v - 0.12) / 0.05) ** 2)) + 0.07 * Math.exp(-(((v - 0.62) / 0.05) ** 2)) + 0.006 });
      if (L < 2) for (const x of [-1, 1]) k.tube([[t[0], 0.018, t[2] - 0.006], [t[0] + x * 0.013 * big, 0.019, t[2] - 0.034 * big], [t[0] + x * 0.017 * big, 0.003, t[2] - 0.058 * big]], [0.0105 * big, 0.0085 * big, 0.0018], { bones: [l], region: R.HORN, seg: 7, steps: 7 });
      k.leg({ upper: u, lower: l, tip: t, pole: [s * 0.75, 1, fan * 2], phase: (i * 0.17 + (n === 'L' ? 0 : 0.5)) % 1 });
    });
    // ---- the glass itself: dark along the back, clear below, a lantern in every segment
    const paint = (p, n, T) => {
      const up = p[1] - yy(p[2]), f = (p[2] - Z0 + 0.02) / SEG, d = Math.abs(f - Math.round(f)), lamp = Math.exp(-((d / 0.24) ** 2)) * Math.exp(-(((up + 0.018) / 0.03) ** 2)) * ss(0.35, 0.75, Math.abs(n[0])) * (1 - T.face) * ss(-0.52, -0.44, p[2]) * ss(0.95, 0.8, p[2]); let lit = 0; for (const q of knees) lit = Math.max(lit, Math.exp(-(((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) / (0.034 * q[3]) ** 2)));
      const s = T.face > 0.5 ? sat(T.s * 0.9 + 0.5 * ss(0.26, 0.31, p[1])) : mix(ss(-0.05, 0.05, up), 0.5, T.limb) + 0.4 * lit; return { region: R.BODY, s, thin: 0.55, glow: Math.max(0.3 * lamp * (1 - T.limb), 0.1 * lit, 0.006, 0.7 * T.face * (T.jaw ? ss(0.3, 0.8, n[1]) : ss(-0.3, -0.8, n[1]) * ss(0.2, 0.185, p[1])) * ss(-0.795, -0.765, p[2]) * ss(0.07, 0.045, Math.abs(p[0])) * ss(-0.6, -0.64, p[2]), 0.07 * T.face * Math.exp(-(p[0] ** 2 + (p[1] - 0.262) ** 2 + (p[2] + 0.79) ** 2) / 0.0007)) };
    };
    blow(k, F, [0.0135, 0.0276, 0.056][L], paint, null); blow(k, J, [0.0095, 0.018, 0.036][L], (p, n, T) => paint(p, n, { ...T, jaw: 1 }), null);
  },
  pose(p, c) {
    const m = c.m, t = c.t, G = c.gait, run = G.run, br = S(t * 1.1 + c.seed * 9), ph = c.phase * PI * 2, mov = Math.min(1, c.speed / c.scale / 0.5);
    G.o.stride = 0.42 * (1 - 0.4 * Math.min(1, Math.abs(c.turn) / 0.6)) * (1 - 0.3 * run); ease(G, c.mem, c, 0.055, 0.165); // short legs: quick small steps at a run and through a turn
    p.move('body', 0, 0.006 * br - m.rest * 0.075 - m.fear * 0.035 - run * 0.02 - c.mem.mv * 0.012 + m.show * 0.035 + m.alert * 0.03, 0);
    // the spine snakes a little, bends into turns, and rears in front when something catches its eye
    const bend = -c.turn * 0.12; ['fore0', 'fore1'].forEach((b, i) => p.turn(b, m.alert * 0.2 + m.call * 0.1 + m.show * 0.06 - m.feed * 0.05 + m.fear * 0.03 + 0.02 * S(ph * 2 - i), 0.07 * mov * S(ph + 0.9 * (i + 1)) - bend + c.look[0] * 0.14, 0)); ['back0', 'back1', 'back2'].forEach((b, i) => p.turn(b, 0.015 * S(ph * 2 + i) - 0.05 * m.show, -0.07 * mov * S(ph - 0.9 * (i + 1)) + bend + 0.03 * S(t * 0.8 - i) * (1 - m.rest), 0));
    const sing = m.call * (0.62 + 0.38 * S(t * 5.5)), chew = m.feed * (0.5 + 0.5 * S(t * 6)); p.turn('head', c.look[1] * 0.6 - m.feed * (0.32 + 0.05 * S(t * 3)) + m.alert * 0.1 + m.call * 0.06 - m.rest * 0.14 - m.fear * 0.04, c.look[0] * 0.6 + m.feed * 0.25 * S(t * 0.8), 0.08 * S(t * 0.7) * (1 - run)); p.turn('jaw', -0.62 * sing - 0.26 * chew - 0.04 * m.alert - 0.02 * (1 + br));
    // eyes: a lid and, above it, a brow plate that lifts, frowns and droops
    const sq = sat(0.16 + m.rest * 0.95 + m.show * 0.16 + m.call * 0.3 - m.alert * 0.16 - m.fear * 0.14), brow = 0.34 * sq + 0.5 * m.fear - 0.42 * m.alert - 0.24 * m.show - 0.2 * sing + 0.05 * S(t * 0.9 + c.seed * 5);
    for (const [n, q] of [['L', -1], ['R', 1]]) {
      const h = HINGE[n], a = -2.0 * sq - 0.75 * ss(0.6, 1, sq), w = -(brow + 0.09 * S(t * 0.55 + q)), f = q * (0.3 * m.fear - 0.12 * m.alert); p.turn('lid' + n, h.x[0] * a, h.x[1] * a, h.x[2] * a); p.turn('ridge' + n, h.x[0] * w + h.f[0] * f, h.x[1] * w + h.f[1] * f, h.x[2] * w + h.f[2] * f);
      const g = S(t * 6 + (q > 0 ? PI : 0)), idle = S(t * 1.6 + q * 1.1) * (1 - m.rest); p.turn('palp' + n, 0.12 * idle + m.feed * (0.2 + 0.32 * g) + 0.3 * sing + 0.2 * m.alert + 0.25 * m.rest + 0.2 * m.fear + 0.1 * run, q * (-0.05 - 0.3 * sing - 0.22 * m.show - 0.2 * m.alert + m.feed * 0.25 * g + 0.2 * m.fear), 0);
      for (let i = 0; i < 2; i++) p.turn('brow' + n + i, 0.07 * S(t * 1.3 - i * 0.9 + q) - (i ? 0.1 : 0.5) * m.alert - (i ? 0.1 : 0.3) * m.call - (i ? 0 : 0.12) * m.show + m.rest * 0.05 + run * 0.02 - m.feed * 0.1 * (1 - i) + m.fear * 0.08, q * (0.06 * S(t * 0.9 + i + q * 2) - 0.12 * run), 0);
    }
    // bonnet: up when curious, laid flat under the leaves when afraid
    p.turn('hood', 0.3 - 0.05 * br + m.alert * -0.24 + m.show * -0.12 - sing * 0.12 + run * 0.35 + m.fear * 0.4 + m.rest * 0.3 + m.feed * 0.12, 0, 0);
    // leaves: a ripple that follows the legs, or a full display
    const base = 0.12 + 0.95 * m.show + 0.3 * m.call + 0.2 * m.alert - 0.32 * m.rest - 0.26 * run - 0.34 * m.fear + 0.1 * m.feed; for (let i = 0; i < NP; i++) for (const [n, q] of [['L', -1], ['R', 1]]) {
      const w = 0.2 * mov * (1 - 0.6 * run) * S(ph - i * 0.75 + (q > 0 ? PI : 0)) + (0.05 + 0.12 * m.show) * (1 - m.rest) * (1 - 0.6 * m.fear) * S(t * (1.1 + m.show * 0.9) - i * 0.75) + m.call * 0.07 * S(t * 31 + i * 2.1) + m.fear * 0.02 * S(t * 27 + i), a = Math.max(-0.24, base + w); p.turn('pet' + n + i, 0.1 * m.show * S(t * 1.1 - i * 0.6), q * (0.1 * a - m.show * 0.12), q * a);
    }
  }
};
