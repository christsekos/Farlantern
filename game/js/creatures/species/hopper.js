// Tuft hopper: a small furry jumper that carries its own parachute. Fourteen silk vanes grow from one tuft between its shoulders. On the
// ground they trail behind it like a comet; in a leap they burst open overhead and it floats down under them, feet dangling; to sleep it
// lets them hang all round and lies inside its own lit tent. Its eyes are carried on two soft lobes that stand out from a hammer-shaped
// head. The lobes rise, droop and fold with its mood, so its feelings can be read from its outline alone.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
import { vec } from '../rig.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, W = [1, 1, 1], NP = 14, DOWN = 0.055, HUB = [0, 0.39, 0.072], JOINT = 0.4;
const VANE = [[0.012, -0.02], [0.05, 0.15], [0.165, 0.245], [0.43, 0.13]]; // an open vane from tuft to tip: [out, up]
const vane = u => { const a = 1 - u, w = [a * a * a, 3 * a * a * u, 3 * a * u * u, u * u * u]; return [0, 1].map(i => w.reduce((s, q, j) => s + q * VANE[j][i], 0)); }, KNEE = vane(JOINT), TIP = vane(1);
const around = i => ((i + 0.5) / NP * 2 - 1) * PI, out = f => [S(f), 0, C(f)]; // vane i sits at this angle round the tuft; 0 is straight back
// Height of a leap, 0..1: quick to the top, slow on the way down because the parachute is open.
const arc = s => { const q = s < 0.36 ? (s - 0.36) / 0.36 : (s - 0.36) / 0.64; return 1 - q * q; };
const axes = f => { const d = norm(f), up = norm(mad([0, 1, 0], d, -d[1])); return { d, up, rt: cross(d, up) }; };
const LOOK = s => [s * 0.56, 0.02, -1], EYE = s => [s * 0.124, 0.402, -0.116];

// Sculpted flesh with a painted coat. paint(p, n, tags) returns the attributes of one point of skin.
function pelt(k, F, h, paint, relief) {
  if (k.dry) return; const m = polygonize(F, h * [1, 1.65, 3.1][k.lod], k.lod < 2 ? relief : null), st = k.x.p.length / 3;
  for (let i = 0; i < m.n; i++) { const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], w = []; for (let q = 0; q < 4; q++) if (m.bw[i * 4 + q] > 0) w.push([m.bi[i * 4 + q], m.bw[i * 4 + q]]); const t = paint(p, n, { region: m.at[i * 5], s: m.at[i * 5 + 1], limb: m.at[i * 5 + 2], lobe: m.at[i * 5 + 3], fur: m.at[i * 5 + 4] }); k.vtx(p, t.n || n, w, { ao: m.ao[i], ...t }); }
  for (const q of m.idx) k.x.i.push(q + st);
}
// A deep, dark eye: almost all pupil, with a thin bright ring at its edge.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const { d: f, up, rt } = axes(fwd), a = k.seg(26), b = k.seg(14), st = k.x.p.length / 3, E = 1.5;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * E, ph = i / a * PI * 2, x = S(th) * C(ph), y = S(th) * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = 0.7 * Math.pow(th / 1.16, 2.7); k.vtx(mad(c, d, r), d, bone, { region: R.EYE, u: C(ph) * g * 0.5 + 0.5, v: S(ph) * g * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// A small patch of light lying on the eyeball.
function spark(k, c, r, fwd, x, y, q, bone) { const { d, up, rt } = axes(fwd), n = norm(add(d, add(mul(rt, x), mul(up, y)))), a = axes(n); k.sheet(22, 3, (u, v) => { const g = u * PI * 2, h = q * v, e = norm(add(n, add(mul(a.rt, C(g) * h), mul(a.up, S(g) * h * 1.2)))); return { p: mad(c, e, r * (1.012 + 0.02 * (1 - v * v))), w: bone }; }, { region: R.SHELL, thin: 0, glow: 0.2, s: 0 }); }
// Half a dome of velvet that turns about the line through the corners of the eye.
function lid(k, c, r, fwd, bone) { if (k.lod > 1) return; // far away the shader closes the eye
  const { d: f, up, rt } = axes(fwd); k.sheet(16, 12, (u, v) => { const a = PI * (0.985 - 0.97 * u), b = mix(4.1, 1.42, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1.035 - 0.01 * Math.pow(v, 10)); return { p: [0, 1, 2].map(i => c[i] + q * (rt[i] * x + up[i] * y + f[i] * z)), w: bone, s: 0 }; }, { region: R.BODY, thin: 0, fur: 0.12 });
  if (!k.lod) k.tube([0, 1, 2, 3, 4, 5, 6].map(i => { const a = PI * (0.985 - 0.97 * i / 6), b = 1.42, x = C(a), y = S(a) * S(b), z = S(a) * C(b); return [0, 1, 2].map(j => c[j] + r * 1.03 * (rt[j] * x + up[j] * y + f[j] * z)); }), Array(7).fill(0.0042), { bones: [bone], region: R.FIN, seg: 5, steps: 14, s: [0, 0], thin: 0 }); }

// A quill that rides in a vane: same path, same weights, so the two can never part.
function rib(k, n, f, rad, o, glow) {
  if (k.dry) return; const N = k.seg(n), G = k.lod ? 3 : 5, st = k.x.p.length / 3; for (let i = 0; i <= N; i++) { const t = i / N, q = f(t), T = norm(sub(f(Math.min(1, t + 0.02)).p, f(Math.max(0, t - 0.02)).p)), a = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(T, a); for (let j = 0; j <= G; j++) { const w = j / G * PI * 2, d = add(mul(a, C(w)), mul(b, S(w))); k.vtx(mad(q.p, d, rad(t)), d, q.w, { ...o, s: t, glow: glow(t) }); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}
// Turns: the rotation that carries frame (d0, n0) to (d, n), as a quaternion with w >= 0.
const quat = (d0, n0, d, n) => { const A = [d0, n0, cross(d0, n0)], B = [d, n, cross(d, n)], m = (r, c) => A.reduce((s, a, k) => s + B[k][r] * a[c], 0), x = m(0, 0), y = m(1, 1), z = m(2, 2), t = x + y + z; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; } else if (x > y && x > z) { const s = Math.sqrt(1 + x - y - z) * 2; q = [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s]; } else if (y > z) { const s = Math.sqrt(1 + y - x - z) * 2; q = [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s]; } else { const s = Math.sqrt(1 + z - x - y) * 2; q = [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s]; } return q[3] < 0 ? q.map(v => -v) : q; };
const perp = (n, d) => norm(mad(n, d, -dot(n, d))), least = (d0, n0, d, n) => { const a = quat(d0, n0, d, perp(n, d)), b = quat(d0, n0, d, perp(mul(n, -1), d)); return a[3] >= b[3] ? a : b; };
// Every vane in every state: 0 trailing, 1 open overhead, 2 turned to the front as a disc, 3 hanging as a tent, 4 standing like a fountain, 5 clamped.
const STATES = Array.from({ length: NP }, (_, i) => {
  const f = around(i), r = out(f), rad = (a, b) => { const l = Math.hypot(a, b); return [mad([0, b / l, 0], r, a / l), mad([0, a / l, 0], r, -b / l)]; }, st = rad(KNEE[0] - VANE[0][0], KNEE[1] - VANE[0][1]), va = rad(TIP[0] - KNEE[0], TIP[1] - KNEE[1]), lat = f / PI, odd = i % 2, back = (az, el) => [S(az) * C(el), S(el), C(az) * C(el)], th = f * 0.74, disc = t => norm([S(th), C(th), t]), Q = (a, na, b, nb) => [least(...st, a, na), least(...va, b, nb)], lay = (a, b, n) => [quat(...st, a, perp(n, a)), quat(...va, b, perp(n, b))], fan = S(lat * PI), open = (a, b) => Q(...a, ...b);
  return { d: va[0], n: va[1], h: cross(va[0], va[1]), q: [(Math.abs(lat) > 0.62 ? Q : lay)(...Math.abs(lat) > 0.62 ? [back(0.5 * fan, 1.05 + 0.12 * odd), [0, 1, 0], back(0.36 * fan, 0.5 + 0.12 * odd - 0.1 * Math.abs(fan)), [0.3 * fan, 1, 0]] : [back(0.8 * fan, 0.9 + 0.1 * odd), back(0.62 * fan, 0.42 - 0.6 * Math.abs(fan) + 0.14 * odd), [0.6 * fan, 1, 0]]), [[0, 0, 0, 1], [0, 0, 0, 1]], Q(disc(0.42), [0, 0, -1], disc(0.1 + 0.16 * odd), [0, 0, -1]), open(rad(0.8, 0.62), rad(0.42 + 0.08 * odd, -0.9)), open(rad(0.2, 1), rad(0.52 + 0.16 * odd, 0.85)), (Math.abs(lat) > 0.62 ? Q : lay)(...Math.abs(lat) > 0.62 ? [back(0.2 * fan, 0.7), [0, 1, 0], back(0.1 * fan, 0.16 + 0.08 * odd), [0, 1, 0]] : [back(0.4 * fan, 0.62), back(0.2 * fan, 0.05 + 0.08 * odd - 0.16 * Math.abs(fan)), [fan, 1, 0]])] };
});
const mat = q => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const blend = (Q, w, j) => { const o = [0, 0, 0, 0]; for (let s = 0; s < 6; s++) if (w[s] > 1e-3) for (let a = 0; a < 4; a++) o[a] += Q[s][j][a] * w[s]; const l = Math.hypot(...o) || 1; for (let a = 0; a < 4; a++) o[a] /= l; return o; };

export default {
  id: 'hopper', name: 'Tuft hopper', kind: 'hopper', height: 0.72, headSize: 0.24, head: 'head', size: [0.8, 1.2], young: 0.55, herd: [4, 9], walk: 1.25, run: 5.2, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'glacial', 'lumen'],
  fur: { len: 0.04, den: 300, shells: 18 }, lookLimit: [0.9, 0.6],
  gait: { stride: 1.05, duty: 0.4, lift: 0.05, runDuty: 0.26, runSpeed: 5, bounce: 0 },
  build(k, r, P) {
    const L = k.lod, plump = r.range(0.94, 1.08), silk = r.range(0.9, 1.1), er = 0.063 * r.range(0.97, 1.04), broad = r.range(0.9, 1.12), warm = r(), blush = r(), flame = r.range(20, 27), wob = r() * 6;
    const ice = P.kind === 'glacial', lum = P.kind === 'lumen', vivid = (c, q) => { const l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map(v => Math.max(0, l + (v - l) * q)); };
    const coat = ice ? mix3(vivid(mix3(P.leaf[1], P.sea[1], 0.3), 1.2), W, 0.35 + 0.2 * warm) : lum ? mix3(mix3(P.leaf[0], P.leaf[2], 0.35 + 0.3 * warm), W, 0.18) : mix3(mix3(P.leaf[2], P.leaf[1], 0.1 + 0.2 * warm), P.sand, 0.55);
    const back = ice ? mix3(mul(vivid(mix3(P.sea[0], P.leaf[0], 0.3), 1.2), 0.6), P.rock[0], 0.25) : lum ? mix3(P.sea[0], P.rock[0], 0.35) : mix3(vivid(mix3(P.sea[0], P.rock[0], 0.35), 1.7), P.sand, 0.11), cream = ice ? mix3(P.leaf[2], W, 0.5) : mix3(P.sand, W, lum ? 0.25 : 0.5);
    const petal = ice ? vivid(mix3(P.sea[1], P.leaf[0], 0.35 * blush), 1.5) : lum ? mix3(P.leaf[2], P.leaf[0], 0.35 * blush) : mix3(P.leaf[1], P.leaf[2], 0.35 * blush), glow = P.glow || (ice ? mix3(P.sea[1], [0.35, 1, 0.95], 0.5) : mix3(P.sea[1], [0.55, 1, 0.42], 0.55)), warmth = P.glow || (ice ? glow : mix3(petal, P.leaf[2], 0.45)), gA = P.glow ? 1.1 : 0.85;
    // the relief here is so broad that it only darkens the skin between the hairs; the hairs themselves ignore it
    const under = { bump: BUMP.SCALES, bumpScale: 0.02, bumpAmt: 0.85 };
    k.skin(R.BODY, { a: coat, b: back, c: cream, pattern: PATTERN.FADE, scale: 9, sharp: 0.75, rough: 0.95, counter: 0.85, glow, glowAmt: gA, pulse: PULSE.BREATHE, pulseSpeed: 0.18, pulseFreq: 0.4, ...under });
    k.skin(R.BELLY, { a: cream, b: mix3(cream, petal, 0.4), c: cream, pattern: PATTERN.FADE, scale: 9, sharp: 0.2, rough: 0.95, counter: 0, glow, glowAmt: gA, ...under });
    k.skin(R.FIN, { a: mul(mix3(coat, back, 0.6), 0.45), b: mix3(petal, cream, 0.45), c: mix3(petal, cream, 0.4), pattern: PATTERN.FADE, scale: 10, sharp: 0.2, rough: 0.55, counter: 0.1, glow, glowAmt: gA });
    k.skin(R.CREST, { a: mix3(cream, W, 0.3), b: petal, c: petal, pattern: PATTERN.FADE, scale: 7, sharp: 0.05, thin: 0.95, rough: 0.5, irid: 0.1, counter: 0, glow: warmth, glowAmt: gA * 1.5, pulse: PULSE.BREATHE, pulseSpeed: 0.22, pulseFreq: 0.5 });
    k.skin(R.HORN, { a: mul(mix3(petal, back, 0.6), 0.6), b: mul(mix3(petal, back, 0.3), 0.8), c: petal, pattern: PATTERN.FADE, rough: 0.5, counter: 0, glow, glowAmt: gA * 1.2 });
    k.skin(R.EYE, { a: ice ? mul(P.sea[1], 0.7) : lum ? mix3(P.glow, P.leaf[0], 0.5) : mul(mix3(P.leaf[2], P.leaf[1], 0.4), 0.55), b: ice ? mix3(P.sea[1], P.sea[0], 0.6) : mul(mix3(petal, P.soil, 0.6), 0.6), c: mul(back, 0.12), glow, glowAmt: 0.28 });
    k.skin(R.SHELL, { a: W, b: W, c: W, rough: 0.2, glow: W, glowAmt: 0.45, counter: 0 });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.4), b: glow, c: glow, rough: 0.35, thin: 0.7, glow, glowAmt: gA * 3, pulse: PULSE.SPARKLE, pulseSpeed: 0.5, pulseFreq: 1.4, counter: 0 });

    // ---- bones
    const root = k.bone('body', null, [0, 0.24, 0.085]), chest = k.bone('chest', root, [0, 0.305, 0.01]), head = k.bone('head', chest, [0, 0.375, -0.065]), sn = [[0, 0.374, -0.15], [0, 0.343, -0.209], [0, 0.307, -0.24]], snout = k.bone('snout', head, sn[0]), tipB = k.bone('nib', snout, sn[1]), jaw = k.bone('jaw', tipB, [0, 0.309, -0.218]), hub = k.bone('hub', chest, HUB);
    const F = new Flesh(), soft = 0.045, B = (bone, o = {}) => ({ bone, fur: 0.9, soft, ...o });
    // ---- body: a round rump, a deep chest and a short raised neck, all one line, buried in long fur
    F.ball([0, 0.24, 0.105], [0.118 * plump, 0.114, 0.128], B(root, { k: 0.1 })).ball([0, 0.305, 0.012], [0.1 * plump, 0.1, 0.106], B(chest, { k: 0.1 })).ball([0, 0.272, -0.045], [0.078, 0.085, 0.066], B(chest, { k: 0.08, fur: 1 })).ball([0, 0.368, 0.062], [0.05, 0.04, 0.052], B(chest, { k: 0.06, fur: 1 }));
    F.ball([0, 0.424, -0.082], [0.084, 0.08, 0.084], B(head, { k: 0.07, fur: 1 })).ball([0, 0.378, -0.112], [0.074, 0.058, 0.066], B(head, { k: 0.05, fur: 0.6 }));
    F.cone(sn[0], mix3(sn[0], sn[1], 0.8), 0.044, 0.0315, B(snout, { k: 0.045, fur: 0.24, soft: 0.02 })).cone(sn[1], sn[2], 0.0285, 0.0195, B(tipB, { k: 0.02, fur: 0.1, soft: 0.016 }));
    k.bead([0, 0.3045, -0.2415], [0.0185, 0.0085, 0.0135], tipB, { region: R.FIN, glow: 0, thin: 0, s: 0.62, seg: 14 }); if (L < 2) k.bead([0, 0.297, -0.2335], [0.013, 0.0095, 0.0165], jaw, { region: R.FIN, glow: 0, thin: 0, s: 0.5 }).bead([0, 0.302, -0.234], [0.0095, 0.006, 0.012], tipB, { region: R.HORN, glow: 0, thin: 0, s: 0 });
    // ---- eye lobes: each ends in a round tuft with the eye sunk in it
    k.mirror((s, n) => {
      const e = EYE(s), f = axes(LOOK(s)).d, lobe = k.bone('lobe' + n, head, [s * 0.045, 0.415, -0.085]), t = [-0.28, -0.85].map(q => mad(e, f, q * er));
      F.cone([s * 0.03, 0.415, -0.085], [s * 0.09, 0.408, -0.09], 0.064, 0.05, B([head, lobe], { k: 0.035, fur: 0.8, thin: 1 })).ball(t[0], er * 1.3, B(lobe, { k: 0.03, fur: 1, thin: 1, soft: 0.02 })).cone(t[1], mad(e, f, -1.35 * er), er * 0.9, er * 0.62, B(lobe, { k: 0.04, fur: 1, thin: 1, soft: 0.02 }));
      const a = axes(f); F.cutBall(e, er * 0.94, 0.002).cutBall(mad(e, f, er * 2.84), er * 2.5, 0.012); eye(k, e, er, f, lobe); lid(k, e, er, f, k.bone('lid' + n, lobe, e)); const g = k.bone('spark' + n, lobe, mad(e, f, er)); spark(k, e, er, f, -s * 0.1 + 0.14, 0.44, 0.13, g); spark(k, e, er, f, -s * 0.1 - 0.22, -0.34, 0.055, g);
      if (L) { const Z = [[0.9, 0.42], [1.02, 0.47], [1.2, 0.36], [1.34, 0.06]]; k.sheet(L > 1 ? 40 : 30, L > 1 ? 10 : 6, (u, v) => { const w = u * PI * 2, i = Math.min(2, Math.floor(v * 3)), [q, z] = mix3([...Z[i], 0], [...Z[i + 1], 0], v * 3 - i); return { p: add(mad(e, f, z * er), add(mul(a.rt, C(w) * q * er), mul(a.up, S(w) * q * er))), w: lobe, s: ss(0.35, 0, v) * 0.9 }; }, { region: R.BODY, thin: 0 }); } // further off, one smooth ring covers the socket
      else k.tube(Array.from({ length: 17 }, (_, i) => { const w = i / 16 * PI * 2; return add(mad(e, f, er * 0.33), add(mul(a.rt, C(w) * er * 0.99), mul(a.up, S(w) * er * 0.99))); }), Array(17).fill(0.0066), { bones: [lobe], region: R.BODY, seg: 7, steps: 28, s: [0, 0], thin: 0, fur: 0.08 });
    });
    // ---- legs, modelled half stretched and below the ground line so that they fold and reach without pulling the skin: the thigh is lost in the fur of the flank; below it a slim dark shank, an ankle that stands clear of the ground and three round toes
    k.mirror((s, n) => {
      const h = [s * 0.082, 0.232, 0.082], q = [s * 0.118, 0.152, -0.052], a = [s * 0.1, 0.082 - DOWN, 0.102], t = [s * 0.1, 0.028 - DOWN, -0.006], u = k.bone('up' + n, root, h), l = k.bone('lo' + n, u, q), f = k.bone('ft' + n, l, a), o = k.bone('toe' + n, f, t), T = (bone, x = {}) => ({ bone, glow: 1, fur: 0.4, soft: 0.02, ...x });
      F.ball([s * 0.09, 0.213, 0.04], [0.05, 0.078, 0.092], T(u, { k: 0.05, tilt: -0.45, fur: 0.9, soft: 0.04 })).cone(h, q, 0.062, 0.036, T(u, { k: 0.04, fur: 0.75, soft: 0.03 })); if (L > 1) { k.tube([mix3(h, q, 0.75), q, mix3(q, a, 0.5), a, mix3(a, t, 0.5), t, [t[0], 0.022 - DOWN, -0.05]], [0.034, 0.036, 0.024, 0.02, 0.019, 0.022, 0.014], { bones: [u, l, l, f, o], region: R.BODY, seg: 17, steps: 30, s: [1, 1], thin: 0 }); k.bead([t[0], 0.018 - DOWN, -0.045], [0.042, 0.017, 0.05], o, { region: R.BODY, glow: 0, thin: 0, s: 1, seg: 17 }); }
      else { F.cone(q, a, 0.031, 0.0165, T(l, { k: 0.025, fur: 0.45 })).ball(a, [0.021, 0.024, 0.023], T(f, { k: 0.018, fur: 0.3 })).cone(a, t, 0.0175, 0.02, T(f, { k: 0.016, fur: 0.2 }));
      for (const [x, z, w] of [[-0.031, -0.058, 0.0155], [0, -0.08, 0.017], [0.031, -0.058, 0.0155]]) { const p = [t[0] + x, 0.02 - DOWN, z]; F.cone([t[0] + x * 0.35, 0.026 - DOWN, -0.006], p, 0.0145, w * 0.95, T(o, { k: 0.006, fur: 0.14, soft: 0.01 })); k.bead([p[0], 0.0125 - DOWN, p[2] - 0.003], [w * 0.8, 0.0115, w * 1.12], o, { region: R.FIN, glow: 0, thin: 0, s: 0.3, seg: 10 }); } }
      k.leg({ upper: u, lower: l, foot: f, toe: o, tip: [t[0], -DOWN, -0.02], pole: [s * 0.2, 0.1, -1], phase: 0, runPhase: n === 'L' ? 0 : 0.03 });
    });
    // ---- the coat: a dark cloak from the brow to the rump that breaks into flames down each side, over a warm flank and a pale front
    const spineY = z => mix(0.245, 0.36, ss(0.13, -0.08, z)), stripe = (p, n) => Math.exp(-((p[0] / 0.016) ** 2)) * ss(0.2, 0.7, n[1]);
    pelt(k, F, 0.0108, (p, n, T) => {
      const x = Math.abs(p[0]), s = Math.sign(p[0]) || 1, limb = T.limb, lobe = T.lobe, up = (p[1] - spineY(p[2])) / 0.12, fl = Math.pow(0.5 + 0.5 * S(p[2] * flame * 2 + p[1] * 34 + wob), 1.6), e = sub(p, EYE(s)), ed = len(e) / er, face = ss(-0.02, -0.07, p[2]) * (1 - limb) * ss(0.33, 0.36, p[1]);
      let c = ss(0.05, 0.42, up + 0.62 * fl * ss(0.02, 0.09, x) - 0.12); { const h = Math.atan2(-0.09 - p[2], p[1] - 0.41), w = 0.06 * (1 - sat(h / 1.5)); c = mix(c, ss(0.012, -0.012, x - w), face); }
      c = Math.max(mix(c, 1, ss(0.2, 0.7, limb)), ss(-0.2, -0.55, up) * (1 - face) * (1 - lobe)); c = Math.max(c, lobe * ss(2.05, 2.5, ed)); // dark legs; the back of each lobe is dark too
      const m = Math.hypot(p[1] - 0.212, (p[2] - 0.045) * 0.9), moon = limb * ss(0.012, 0.004, Math.abs(m - 0.05)) * ss(0.09, 0.0, p[2]) * ss(0.35, 0.6, n[0] * s) * ss(0.17, 0.19, p[1]); c = Math.min(c, 1 - moon) * (lobe > 0.3 ? ss(1.45, 1.75, ed) : 1); // a crescent on each thigh, a pale disc round each eye
      // fur: long everywhere but the face and the feet, and none where it would meet the eye or the ground. It grows in locks, lies back, and fans out round each eye
      let fur = T.fur * (0.72 + 0.42 * S(p[0] * 83 + 2 * S(p[2] * 51)) * S(p[1] * 77 + 1.7 * S(p[0] * 45)) * S(p[2] * 71 + wob)) * [1, 0.8, 1][L]; fur *= mix(ss(1.06, 1.3, ed), 1, ss(1.3, 1.6, ed)) * (1 - limb * ss(0.05, 0.015, p[1] + DOWN)); const w = mix3(mix3([0, -0.35, 1], mul(e, 1.2 / (ed * er)), lobe), [0, -1, 0.35], limb), t = mad(w, n, -dot(w, n)), nn = norm(mad(n, t, 0.75));
      let dots = 0; for (let j = 0; j < 6; j++) dots = Math.max(dots, ss(1.25, 0.75, Math.hypot(p[2] - 0.0 - 0.036 * j, p[1] - 0.335 + 0.0125 * j + 0.0016 * j * j) / (0.0135 - 0.0011 * j))); dots *= ss(0.03, 0.05, x) * (1 - limb * 0.6) * (1 - lobe); const root = Math.exp(-((len(sub(p, HUB)) / 0.085) ** 2));
      const bib = ss(0.012, -0.012, x - 0.02 - 0.05 * S(PI * sat((p[1] - 0.13) / 0.27)) - 0.004 * S(p[1] * 150)) * ss(0.2, -0.1, n[2]) * (1 - lobe) * (1 - limb) * ss(0.35, 0.335, p[1]) * ss(-0.175, -0.155, p[2]); if (bib > 0.5) return { region: R.BELLY, s: ss(0.28, 0.17, p[1]), n: nn, fur, glow: 0.02 };
      return { region: R.BODY, s: c, n: nn, fur, glow: Math.max(0.5 * stripe(p, n) * (1 - lobe) * ss(-0.12, -0.04, p[2]), 0.8 * dots, 0.6 * moon, 0.42 * root, 0.045) };
    }, (x, y, z) => y < 0.16 || z < -0.13 ? 0 : 0.0028 * S(x * 61 + 2 * S(z * 37)) * S(y * 57 + 1.7 * S(x * 43)) * S(z * 53));
    // ---- the parachute
    const lobes = L ? 0 : 0.12, wide = 0.066;
    for (let i = 0; i < NP; i++) {
      const f = around(i), o = out(f), t = [C(f), 0, -S(f)], size = silk * (i % 2 ? 0.86 : 1), a = k.bone('stem' + i, hub, add(HUB, add(mul(o, VANE[0][0]), [0, VANE[0][1], 0]))), b = k.bone('vane' + i, a, add(HUB, add(mul(o, KNEE[0]), [0, KNEE[1], 0]))), wt = u => { const q = ss(JOINT - 0.2, JOINT + 0.2, u); return q <= 0 ? a : q >= 1 ? b : [[a, 1 - q], [b, q]]; };
      const at = (u, x, w) => { const g = mix(1, size, ss(0.3, 1, u)), q = vane(u); return add(HUB, [o[0] * (KNEE[0] + (q[0] - KNEE[0]) * g) + t[0] * x * w, KNEE[1] + (q[1] - KNEE[1]) * g - 0.28 * x * x * w, o[2] * (KNEE[0] + (q[0] - KNEE[0]) * g) + t[2] * x * w]); };
      const wd = (u, x) => { const v = sat((u - 0.16) / 0.84); return 0.0035 + wide * Math.pow(S(PI * Math.min(0.995, Math.pow(v, 0.95))), 0.75) * (1 - lobes * Math.abs(x) * Math.pow(Math.abs(S(u * PI * 9)), 3)); };
      k.sheet(26, 4, (u, v) => { const x = (v - 0.5) * 2; return { p: at(u, x, wd(u, x)), w: wt(u), s: ss(0.2, 1, u), glow: 0.3 * Math.pow(Math.abs(x), 3) * ss(0.25, 0.5, u) + 0.34 * ss(0.78, 1, u) + 0.12 * ss(0.5, 0.2, u) }; }, { region: R.CREST, thin: 0.95 });
      rib(k, 14, u => ({ p: at(u, 0, 0), w: wt(u) }), u => mix(0.0068, 0.0015, Math.pow(u, 0.6)), { region: R.HORN }, u => 0.35 * u);
      k.bead(at(1, 0, 0), 0.0088, b, { seg: 8, s: i / NP });
    }
  },
  pose(p, c) {
    const m = c.m, t = c.t, M = c.mem, G = c.gait, dt = c.dt; if (!M.on) { M.on = 1; M.amp = 0; M.j = c.seed; M.vy = 0; M.y = 0; M.w = [1, 0, 0, 0, 0, 0]; M.g = [0, 0, 0, 0, 0, 0]; M.flex = 0; M.fv = 0; }
    const mov = c.speed / c.scale > 0.06, run = G.run, d = G.duty; M.amp += ((mov ? 1 : 0) - M.amp) * Math.min(1, dt * 12);
    // ---- where in the leap are we? u: 0..1 on the ground, s: 0..1 in the air
    let s = 0, u = 0.5, H = 0, air = 0, amp = M.amp; const jump = Math.max(m.show * 0.5, m.call * 0.45) * (1 - M.amp);
    if (amp > 0.02) { const ph = c.phase % 1; if (ph < d) u = ph / d; else { s = (ph - d) / (1 - d); air = 1; } H = mix(0.3, 0.17, run) * amp; }
    else if (jump > 0.12) { const T = mix(0.7, 1.25, m.show); M.j = (M.j + dt / T) % 1; const g = 0.6; if (M.j < g) u = M.j / g; else { s = (M.j - g) / (1 - g); air = 1; } amp = ss(0.1, 0.4, jump); H = 0.075 * amp; } else { M.j = 0; c.phase = 0; } // the next walk starts with a crouch, not in mid-air
    const yb = air ? H * arc(s) : -0.05 * amp * S(PI * u), vy = (yb - M.y) / Math.max(dt, 0.004); M.y = yb; M.vy += (vy - M.vy) * Math.min(1, dt * 18); const v = clamp(M.vy * 0.5, -1, 1);
    // ---- feet: planted by the gait, but they fly with the body
    for (const l of G.legs) {
      if (air && !mov && M.amp > 0.02 && l.last) { const h = [l.tip[0], 0, l.tip[2]]; l.w = l.from = l.to = c.ground(c.world(h)); l.now = c.world(h.map((v, i) => v + (l.last[i] - v) * amp)); l.sw = 0.5; l.pitch *= amp; if (amp < 0.06) l.sw = 0, l.now = l.w, l.pitch = 0; continue; }
      if (!air) { if (amp > 0.02) l.pitch = ss(0.45, 1, u) * 0.95 * amp; continue; }
      const still = amp > 0.02 && !mov || M.amp <= 0.02, tuck = H * arc(s) * ss(0, 0.3, s) * 0.96 + 0.035 * S(PI * s) * amp, a = l.sw > 0 && l.sw < 1 && l.from && l.to ? l.sw * l.sw * (3 - 2 * l.sw) : 0, A = a > 0 ? l.from : l.w, Bq = a > 0 ? l.to : l.w; if (still) l.sw = 0.5, l.to = l.from = l.w;
      l.now = [0, 1, 2].map(i => A[i] + (Bq[i] - A[i]) * a + c.up[i] * tuck * c.scale); if (mov) { const q = c.local(l.now); q[2] = clamp(q[2], -0.24, l.tip[2] + 0.17); l.now = c.world(q); l.last = q; } else l.last = null; // a trailing leg stays gathered under the hips
      l.pitch = (0.95 * (1 - ss(0.05, 0.4, s)) + 0.35 * ss(0.1, 0.3, s) * (1 - ss(0.55, 0.8, s)) - 0.4 * ss(0.6, 0.85, s) * (1 - ss(0.9, 1, s))) * amp;
    }
    const br = S(t * 2.1 + c.seed * 9), low = m.feed * (0.55 + 0.45 * ss(-0.5, 0, S(t * 0.9))), nib = m.feed * S(t * 15) * ss(0.6, 0.9, low);
    p.move('body', 0, yb + 0.004 * br - m.rest * 0.105 + m.alert * 0.045 - low * 0.06 - m.fear * 0.02 + m.show * 0.03, 0);
    const pit = (air ? mix(0.3, -0.26, ss(0.05, 0.95, s)) : mix(-0.2, 0.28, u) * amp) * mix(0.7, 1, run) * (mov || M.amp > 0.02 ? 1 : 0.4) - run * 0.1 + m.alert * 0.26 - low * 0.38 + m.show * 0.2 - m.fear * 0.06; p.turn('body', pit, 0, 0.02 * S(t * 0.7) * (1 - M.amp));
    p.turn('chest', 0.03 * br - low * 0.35 + m.alert * 0.1, c.look[0] * 0.22, 0);
    const tilt = 0.13 * S(t * 0.43 + c.seed * 7) * (1 - run) * (1 - m.rest) * (1 - m.fear); p.turn('head', c.look[1] * 0.7 - pit * 0.55 * (1 - m.feed) + m.call * 0.3 - low * 0.12 + 0.05 * nib - m.rest * 0.1, c.look[0] * 0.78, tilt + c.look[0] * 0.12);
    if (m.rest > 0.01) { p.move('head', 0, -0.05 * m.rest, 0.045 * m.rest); p.move('hub', 0, 0.035 * m.rest, -0.03 * m.rest); }
    // ---- a soft muzzle that reaches and purses
    const chirp = m.call * (0.55 + 0.45 * S(t * 11)), chew = m.feed * (0.5 + 0.5 * S(t * 15)); const sniff = S(t * 7.3) * ss(0.2, 0.7, S(t * 0.9 + c.seed * 5)) * (1 - m.rest) * (1 - run); p.turn('snout', 0.62 * chirp + 0.4 * m.alert - 0.1 * low + 0.05 * nib + 0.12 * m.show + 0.05 * sniff, 0.1 * S(t * 0.8 + c.seed * 3) * (1 - m.rest), 0); p.turn('nib', 0.5 * chirp + 0.32 * m.alert + 0.3 * low + 0.1 * nib + 0.12 * sniff - 0.5 * m.rest - 0.2 * m.fear + 0.25 * m.show + 0.1 * run + 0.22 * (1 - m.rest), 0.12 * S(t * 0.8 + c.seed * 3 - 0.6) * (1 - m.rest), 0); p.turn('jaw', -0.75 * chirp - 0.25 * chew - 0.15 * m.fear);
    // ---- lobes and lids: this is where it shows what it feels
    const sq = sat(0.3 + m.rest * 1.1 + m.call * 0.28 * (0.6 + 0.4 * S(t * 2.6)) - m.alert * 0.32 - m.fear * 0.32 + low * 0.18), gs = 1 - 0.98 * ss(0.5, 0.75, sq); p.scale('sparkL', gs); p.scale('sparkR', gs);
    for (const [n, q] of [['L', -1], ['R', 1]]) {
      const flick = Math.max(0, S(t * 1.3 + q * 2 + c.seed * 20) - 0.8) * 1.2, lift = 0.04 * S(t * 0.8 + q * 1.3) + flick * 0.35 + m.alert * 0.5 + m.show * 0.32 + m.call * 0.25 * chirp - m.rest * 0.62 - m.fear * 0.5 - low * 0.12 - run * 0.12 - v * 0.24; p.turn('lobe' + n, m.alert * 0.1 - m.rest * 0.12 - low * 0.15, q * (-0.06 * m.alert - 0.34 * m.fear - 0.22 * run + 0.1 * m.rest), q * lift);
      const h = q < 0 ? LL : LR, a = -1.75 * sq - 0.45 * ss(0.7, 1, sq); p.turn('lid' + n, h[0] * a, h[1] * a, h[2] * a);
    }
    // ---- the parachute: how much of each state, eased with a little spring so it snaps open and overshoots
    const fall = air ? ss(0.26, 0.44, s) : amp * (1 - ss(0.05, 0.5, u)) * (mov || M.amp > 0.02 ? 1 : 0), D = [0, fall * (1 - run) + m.call * chirp * 0.5, m.show * 1.6, m.rest * 1.5, m.alert + 0.16 * (1 - run), m.fear * 2.2 + run * 0.35]; D[0] = Math.max(0.05, 1 - D[1] - D[2] - D[3] - D[4] - D[5]); let sum = 0; for (let i = 0; i < 6; i++) { M.g[i] += ((D[i] - M.w[i]) * 260 - M.g[i] * 19) * dt; M.w[i] = Math.max(0, M.w[i] + M.g[i] * dt); sum += M.w[i]; }
    M.fv += ((-v * 0.62 - M.flex) * 220 - M.fv * 15) * dt; M.flex += M.fv * dt; const still = 1 - Math.max(m.rest, m.fear), W6 = M.w.map(q => q / (sum || 1)), sho = W6[2];
    p.turn('hub', -(pit + 0.03 * br) * 0.8 - sho * 0.12, 0.06 * S(t * 0.6) * still + sho * 0.16 * S(t * 0.9), -tilt * 0.3);
    for (let i = 0; i < NP; i++) {
      const Q = STATES[i], a = mat(blend(Q.q, W6, 0)), f = M.flex + (0.05 * S(t * 1.7 + i * 1.9) + 0.03 * S(t * 2.9 + i * 0.7)) * still + sho * 0.11 * S(t * 4.2 + i * 0.9) + m.fear * 0.04 * S(t * 23 + i) + run * 0.07 * S(t * 13 + i * 1.3), h = S(f / 2), q = qmul(blend(Q.q, W6, 1), [Q.h[0] * h, Q.h[1] * h, Q.h[2] * h, C(f / 2)]), b = mat(q);
      p.L[p.id('stem' + i)] = a; p.L[p.id('vane' + i)] = vec.mm([a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], b);
    }
  }
};
const LL = axes(LOOK(-1)).rt, LR = axes(LOOK(1)).rt;
