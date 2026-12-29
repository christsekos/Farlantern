// Tuft hopper: a small furry jumper that carries its own parachute. Fourteen silk plumes grow from one tuft on its hump. On the ground
// they trail behind it like a comet; in a leap they burst open overhead and it floats down under them, feet dangling; to sleep it lets
// them hang all round and lies inside its own lit tent. It has no forelegs. Its upper lip has grown into two soft mitts instead, and it
// does everything with them: picks seeds, wrings them when it waits, cups them to call, throws them wide to dance, and hides its eyes.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, clamp, mul, mad, norm, sub, add, cross, dot, len } from '../kit.js';
import { Flesh, polygonize } from '../flesh.js';
import { vec } from '../rig.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, W = [1, 1, 1], NP = 14, DOWN = 0.055, HUB = [0, 0.402, 0.062], JOINT = 0.4;
const VANE = [[0.012, -0.02], [0.05, 0.15], [0.165, 0.245], [0.43, 0.13]]; // an open plume from tuft to tip: [out, up]
const vane = u => { const a = 1 - u, w = [a * a * a, 3 * a * a * u, 3 * a * u * u, u * u * u]; return [0, 1].map(i => w.reduce((s, q, j) => s + q * VANE[j][i], 0)); }, KNEE = vane(JOINT), TIP = vane(1);
const around = i => ((i + 0.5) / NP * 2 - 1) * PI, out = f => [S(f), 0, C(f)]; // plume i sits at this angle round the tuft; 0 is straight back
// Height of a leap, 0..1: quick to the top, slow on the way down because the parachute is open.
const arc = s => { if (s < 0.4) { const q = (s - 0.4) / 0.4; return 1 - q * q; } const q = (s - 0.4) / 0.6, w = q * q; return 1 - w * (1.6 - 0.6 * w); };
const axes = f => { const d = norm(f), up = norm(mad([0, 1, 0], d, -d[1])); return { d, up, rt: cross(d, up) }; };
const LOOK = s => [s * 0.64, 0.05, -1], EYE = s => [s * 0.064, 0.319, -0.1505], ER = 0.0385;
const MIT = s => [[s * 0.0135, 0.274, -0.203], [s * 0.043, 0.247, -0.23], [s * 0.066, 0.209, -0.244], [s * 0.074, 0.163, -0.248]]; // a mitt as it is modelled, held out to the side

// Sculpted flesh with a painted coat. paint(p, n, tags) returns the attributes of one point of skin.
function pelt(k, F, h, paint, relief) {
  if (k.dry) return; const m = polygonize(F, h * [1, 1.65, 2.45][k.lod], k.lod < 2 ? relief : null), st = k.x.p.length / 3;
  for (let i = 0; i < m.n; i++) { const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], w = []; for (let q = 0; q < 4; q++) if (m.bw[i * 4 + q] > 0) w.push([m.bi[i * 4 + q], m.bw[i * 4 + q]]); const t = paint(p, n, { s: m.at[i * 5 + 1], limb: m.at[i * 5 + 2], mitt: m.at[i * 5 + 3], fur: m.at[i * 5 + 4] }); k.vtx(p, t.n || n, w, { ao: mix(m.ao[i], 1, 0.3), ...t }); }
  for (const q of m.idx) k.x.i.push(q + st);
}
// A deep, dark eye with a ring of warm colour round a wide pupil.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const { d: f, up, rt } = axes(fwd), a = k.seg(24), b = k.seg(14), st = k.x.p.length / 3, E = 1.5;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * E, ph = i / a * PI * 2, x = S(th) * C(ph), y = S(th) * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = Math.min(1, th < 0.86 ? 0.34 * th / 0.86 : 0.34 + 1.15 * (th - 0.86)); k.vtx(mad(c, d, r), d, bone, { region: R.EYE, u: C(ph) * g * 0.5 + 0.5, v: S(ph) * g * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// Half a dome of velvet that turns about the line through the corners of the eye.
function lid(k, c, r, fwd, bone) { if (k.lod > 1) return; // far away the shader closes the eye
  const { d: f, up, rt } = axes(fwd); k.sheet(16, 12, (u, v) => { const a = PI * (0.985 - 0.97 * u), b = mix(4.1, 1.42, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1.05 - 0.012 * Math.pow(v, 10)); return { p: [0, 1, 2].map(i => c[i] + q * (rt[i] * x + up[i] * y + f[i] * z)), w: bone, s: 1 }; }, { region: R.BODY, thin: 0, fur: 0.1 });
}
// A quill that rides in a plume: same path, same weights, so the two can never part.
function rib(k, n, f, rad, o, glow) {
  if (k.dry) return; const N = k.seg(n), G = k.lod ? 3 : 5, st = k.x.p.length / 3; for (let i = 0; i <= N; i++) { const t = i / N, q = f(t), T = norm(sub(f(Math.min(1, t + 0.02)).p, f(Math.max(0, t - 0.02)).p)), a = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(T, a); for (let j = 0; j <= G; j++) { const w = j / G * PI * 2, d = add(mul(a, C(w)), mul(b, S(w))); k.vtx(mad(q.p, d, rad(t)), d, q.w, { ...o, s: t, glow: glow(t) }); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < G; j++) { const a = st + i * (G + 1) + j; k.x.i.push(a, a + 1, a + G + 2, a, a + G + 2, a + G + 1); }
}
// Turns: the rotation that carries frame (d0, n0) to (d, n), as a quaternion with w >= 0.
const quat = (d0, n0, d, n) => { const A = [d0, n0, cross(d0, n0)], B = [d, n, cross(d, n)], m = (r, c) => A.reduce((s, a, k) => s + B[k][r] * a[c], 0), x = m(0, 0), y = m(1, 1), z = m(2, 2), t = x + y + z; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; } else if (x > y && x > z) { const s = Math.sqrt(1 + x - y - z) * 2; q = [s / 4, (m(0, 1) + m(1, 0)) / s, (m(0, 2) + m(2, 0)) / s, (m(2, 1) - m(1, 2)) / s]; } else if (y > z) { const s = Math.sqrt(1 + y - x - z) * 2; q = [(m(0, 1) + m(1, 0)) / s, s / 4, (m(1, 2) + m(2, 1)) / s, (m(0, 2) - m(2, 0)) / s]; } else { const s = Math.sqrt(1 + z - x - y) * 2; q = [(m(0, 2) + m(2, 0)) / s, (m(1, 2) + m(2, 1)) / s, s / 4, (m(1, 0) - m(0, 1)) / s]; } return q[3] < 0 ? q.map(v => -v) : q; };
const perp = (n, d) => norm(mad(n, d, -dot(n, d))), least = (d0, n0, d, n) => { const a = quat(d0, n0, d, perp(n, d)), b = quat(d0, n0, d, perp(mul(n, -1), d)); return a[3] >= b[3] ? a : b; };
// Every plume in every state: 0 trailing, 1 open overhead, 2 turned to the front as a disc, 3 hanging as a tent, 4 standing like a fountain, 5 clamped.
const STATES = Array.from({ length: NP }, (_, i) => {
  const f = around(i), r = out(f), rad = (a, b) => { const l = Math.hypot(a, b); return [mad([0, b / l, 0], r, a / l), mad([0, a / l, 0], r, -b / l)]; }, st = rad(KNEE[0] - VANE[0][0], KNEE[1] - VANE[0][1]), va = rad(TIP[0] - KNEE[0], TIP[1] - KNEE[1]), lat = f / PI, odd = i % 2, back = (az, el) => [S(az) * C(el), S(el), C(az) * C(el)], th = f * 0.74, disc = t => norm([S(th), C(th), t]), Q = (a, na, b, nb) => [least(...st, a, na), least(...va, b, nb)], lay = (a, b, n) => [quat(...st, a, perp(n, a)), quat(...va, b, perp(n, b))], fan = S(lat * PI), open = (a, b) => Q(...a, ...b);
  return { d: va[0], n: va[1], h: cross(va[0], va[1]), q: [(Math.abs(lat) > 0.62 ? Q : lay)(...Math.abs(lat) > 0.62 ? [back(0.5 * fan, 1.05 + 0.12 * odd), [0, 1, 0], back(0.36 * fan, 0.5 + 0.12 * odd - 0.1 * Math.abs(fan)), [0.3 * fan, 1, 0]] : [back(0.8 * fan, 0.9 + 0.1 * odd), back(0.62 * fan, 0.42 - 0.6 * Math.abs(fan) + 0.14 * odd), [0.6 * fan, 1, 0]]), [[0, 0, 0, 1], [0, 0, 0, 1]], Q(disc(0.42), [0, 0, -1], disc(0.1 + 0.16 * odd), [0, 0, -1]), open(rad(0.8, 0.62), rad(0.42 + 0.08 * odd, -0.9)), open(rad(0.2, 1), rad(0.52 + 0.16 * odd, 0.85)), (Math.abs(lat) > 0.62 ? Q : lay)(...Math.abs(lat) > 0.62 ? [back(0.2 * fan, 0.7), [0, 1, 0], back(0.1 * fan, 0.16 + 0.08 * odd), [0, 1, 0]] : [back(0.4 * fan, 0.62), back(0.2 * fan, 0.05 + 0.08 * odd - 0.16 * Math.abs(fan)), [fan, 1, 0]])] };
});
const mat = q => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const blend = (Q, w, j) => { const o = [0, 0, 0, 0]; for (let s = 0; s < 6; s++) if (w[s] > 1e-3) for (let a = 0; a < 4; a++) o[a] += Q[s][j][a] * w[s]; const l = Math.sqrt(o[0] * o[0] + o[1] * o[1] + o[2] * o[2] + o[3] * o[3]) || 1; for (let a = 0; a < 4; a++) o[a] /= l; return o; };
// What the mitts do, as turns of their three joints on the right-hand side (found by reaching for a target): held, hidden eyes, cupped, wide, reaching down, at the mouth, folded for a leap
const HOLD = { hold: [[-0.006, 0.135, -0.385], [-0.237, -0.233, -0.06], [0.342, 0.06, 0.009]], hide: [[-0.209, 0.194, 0.725], [-0.491, -0.349, 1.03], [-0.425, -0.127, 0.597]], cup: [[0.551, -0.075, -0.056], [0.585, 0.205, -0.362], [0.462, 0.12, -0.43]], wide: [[-0.108, -0.177, 0.655], [0.018, 0.04, 0.635], [-0.094, -0.104, 0.936]], pick: [[-0.084, -0.277, -0.194], [0.04, 0.03, -0.27], [-0.042, 0.025, -0.365]], eat: [[0.272, -0.397, -0.033], [0.162, -0.043, -0.465], [-0.331, 0.067, -1.489]], fold: [[-0.171, -0.329, 0.236], [-0.483, 0.01, -0.485], [-0.635, -0.056, -0.601]] };
const KEYS = Object.keys(HOLD);

export default {
  id: 'hopper', name: 'Tuft hopper', kind: 'hopper', height: 0.72, headSize: 0.24, head: 'head', size: [0.8, 1.2], young: 0.55, herd: [4, 9], walk: 1.25, run: 5.2, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'glacial', 'lumen'],
  fur: { len: 0.044, den: 430, shells: 18 }, lookLimit: [0.9, 0.6],
  gait: { stride: 0.86, duty: 0.4, lift: 0.05, runDuty: 0.22, runSpeed: 5, bounce: 0 },
  build(k, r, P) {
    const L = k.lod, plump = r.range(0.94, 1.08), silk = r.range(0.9, 1.12), warm = r(), blush = r(), scal = r.range(26, 34), wob = r() * 6, peak = r.range(0.7, 1.25), er = ER * r.range(0.96, 1.05);
    const ice = P.kind === 'glacial', lum = P.kind === 'lumen', vivid = (c, q) => { const l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map(v => Math.max(0, l + (v - l) * q)); };
    // three colours: a warm flank, a dark cloak that also dips the hands and boots, and a pale face and front
    const coat = ice ? mix3(vivid(mix3(P.leaf[1], P.sea[1], 0.35), 1.2), W, 0.12 + 0.2 * warm) : lum ? vivid(mix3(mix3(P.leaf[0], P.leaf[2], 0.12 + 0.4 * warm), mix3(P.sand, W, 0.2), 0.42), 0.85) : mix3(mul(mix3(P.leaf[2], P.leaf[1], 0.04 + 0.3 * warm * warm), 0.72), P.sand, 0.42);
    const back = ice ? mix3(mul(vivid(mix3(P.sea[0], P.leaf[0], 0.3), 1.2), 0.5), P.rock[0], 0.3) : lum ? mix3(P.sea[0], P.rock[0], 0.35) : mul(mix3(vivid(mix3(P.sea[0], P.rock[0], 0.35), 1.35), P.soil, 0.2), 1.15), cream = ice ? mix3(P.leaf[2], W, 0.5) : mix3(P.sand, W, lum ? 0.25 : 0.45);
    const petal = ice ? vivid(mix3(P.sea[1], P.leaf[0], 0.35 * blush), 1.5) : lum ? mix3(P.leaf[2], P.leaf[0], 0.35 * blush) : mix3(P.leaf[1], P.leaf[2], 0.3 * blush), glow = P.glow || (ice ? mix3(P.sea[1], [0.35, 1, 0.95], 0.5) : mix3(P.sea[1], [0.6, 1, 0.5], 0.5)), warmth = P.glow || (ice ? glow : mix3(petal, P.leaf[2], 0.5)), gA = P.glow ? 1.1 : 0.85;
    // the relief here is so broad that it only darkens the skin between the hairs; the hairs themselves ignore it
    const under = { bump: BUMP.SCALES, bumpScale: 0.02, bumpAmt: 0.85 };
    k.skin(R.BODY, { a: coat, b: back, c: mix3(coat, cream, 0.5), pattern: PATTERN.FADE, scale: 9, sharp: 0.75, rough: 0.95, counter: 0.1, glow, glowAmt: gA, pulse: PULSE.BREATHE, pulseSpeed: 0.18, pulseFreq: 0.4, ...under });
    k.skin(R.BELLY, { a: cream, b: coat, c: cream, pattern: PATTERN.FADE, scale: 9, sharp: 0.75, rough: 0.95, counter: 0, glow, glowAmt: gA, ...under });
    k.skin(R.FIN, { a: mul(mix3(coat, back, 0.75), 0.4), b: mix3(petal, cream, 0.3), c: mix3(petal, cream, 0.4), pattern: PATTERN.FADE, scale: 10, sharp: 0.2, rough: 0.5, counter: 0.1, glow: warmth, glowAmt: gA * 1.4 });
    k.skin(R.CREST, { a: mix3(cream, W, 0.25), b: petal, c: petal, pattern: PATTERN.FADE, scale: 7, sharp: 0.05, thin: 0.95, rough: 0.45, irid: 0.16, counter: 0, glow: warmth, glowAmt: gA * 1.5, pulse: PULSE.BREATHE, pulseSpeed: 0.22, pulseFreq: 0.5 });
    k.skin(R.HORN, { a: mul(mix3(petal, back, 0.6), 0.6), b: mul(mix3(petal, back, 0.3), 0.8), c: petal, pattern: PATTERN.FADE, rough: 0.5, counter: 0, glow, glowAmt: gA * 1.2 });
    k.skin(R.EYE, { pupil: 1.16, a: ice ? mul(P.sea[1], 0.3) : lum ? mul(mix3(P.glow, P.leaf[0], 0.5), 0.38) : mul(mix3(P.leaf[2], P.leaf[1], 0.35), 0.13), b: ice ? mul(mix3(P.sea[1], P.sea[0], 0.6), 0.22) : mul(mix3(petal, P.soil, 0.7), 0.1), c: mul(back, 0.1), glow, glowAmt: 0.06 });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.4), b: glow, c: glow, rough: 0.35, thin: 0.7, glow, glowAmt: gA * 3, pulse: PULSE.SPARKLE, pulseSpeed: 0.5, pulseFreq: 1.4, counter: 0 });

    // ---- bones
    const root = k.bone('body', null, [0, 0.24, 0.085]), chest = k.bone('chest', root, [0, 0.29, 0.02]), head = k.bone('head', chest, [0, 0.315, -0.06]), jaw = k.bone('jaw', head, [0, 0.27, -0.155]), hub = k.bone('hub', chest, HUB);
    const F = new Flesh(), soft = 0.04, B = (bone, o = {}) => ({ bone, fur: 0.9, soft, ...o });
    // ---- body: one seed, fat at the rump, rising to a hump that carries the tuft, then sloping without any neck to a low, wide face
    F.ball([0, 0.236, 0.1], [0.12 * plump, 0.11, 0.122], B(root, { k: 0.1 })).ball([0, 0.302, 0.048], [0.1 * plump, 0.108, 0.1], B(chest, { k: 0.1, fur: 1 })).ball([0, 0.238, -0.012], [0.1 * plump, 0.092, 0.092], B(chest, { k: 0.1, fur: 1 }));
    const H = (o = {}) => B(head, { k: 0.05, fur: 0.75, ...o });
    F.ball([0, 0.327, -0.098], [0.104, 0.08, 0.088], H({ k: 0.08 })).ball([0, 0.281, -0.165], [0.05, 0.034, 0.044], H({ fur: 0.3, soft: 0.02, k: 0.04 })).ball([0, 0.262, -0.176], [0.03, 0.0135, 0.026], B(jaw, { k: 0.008, fur: 0.16, soft: 0.01 }));
    k.mirror((s, n) => {
      F.ball([s * 0.058, 0.287, -0.122], [0.052, 0.046, 0.054], H({ fur: 0.8 })); // cheeks
      // ---- the mitts: two short soft arms of lip, each with a thumb and a warm bare palm
      const m = MIT(s), a = k.bone('mit' + n + 0, head, m[0]), b = k.bone('mit' + n + 1, a, m[1]), c = k.bone('mit' + n + 2, b, m[2]), T = (bone, o = {}) => B(bone, { thin: 1, fur: 0.34, soft: 0.014, k: 0.02, ...o }), dn = norm(sub(m[3], m[2]));
      F.cone([s * 0.007, 0.284, -0.176], m[0], 0.025, 0.021, H({ k: 0.03, fur: 0.3, soft: 0.02, s: [0, 0.05], thin: 0.6 })).cone(m[0], m[1], 0.0205, 0.0175, T(a, { s: [0.05, 0.4], k: 0.02 })).cone(m[1], m[2], 0.0175, 0.016, T(b, { s: [0.4, 0.72], k: 0.015 })).cone(m[2], mad(m[2], dn, 0.026), 0.016, 0.02, T(c, { s: [0.72, 1], fur: 0.28, k: 0.015 }));
      F.ball(mad(m[2], dn, 0.036), [0.0195, 0.0215, 0.0215], T(c, { s: [1, 1], fur: 0.22 })).cone(add(mad(m[2], dn, 0.018), [-s * 0.01, 0, 0.004]), add(mad(m[2], dn, 0.031), [-s * 0.026, 0.003, 0.0]), 0.0105, 0.0095, T(c, { k: 0.01, s: [1, 1], fur: 0.18 }));
      if (L < 2) k.bead(add(mad(m[2], dn, 0.036), [-s * 0.0095, 0, 0.012]), [0.013, 0.0145, 0.0125], c, { region: R.FIN, glow: 0.5, thin: 0, s: 0.95, seg: 10 }); // the palm
      // brow tufts, which it raises and knits
      F.cone([s * 0.046, 0.371, -0.146], [s * 0.076, 0.384, -0.122], 0.011, 0.0075, B(k.bone('brow' + n, head, [s * 0.056, 0.368, -0.13]), { k: 0.012, fur: 1, soft: 0.008 }));
    });
    if (L < 2) k.bead([0, 0.268, -0.186], [0.021, 0.0055, 0.018], head, { region: R.FIN, glow: 0, thin: 0, s: 0.5, seg: 12 }); // the roof of the mouth, seen when the jaw drops
    // ---- eyes, set in the dark band at the corners of the face, looking half sideways
    k.mirror((s, n) => {
      const e = EYE(s), f = axes(LOOK(s)).d, a = axes(f); F.ball(mad(e, f, -0.25 * er), er * 1.22, H({ k: 0.03, fur: 0.5, soft: 0.015 })).cutBall(e, er * 0.95, 0.002).cutBall(mad(e, f, er * 2.75), er * 2.35, 0.01); eye(k, e, er, f, head); lid(k, e, er, f, k.bone('lid' + n, head, e));
      if (L) { const Z = [[0.86, 0.42], [1.0, 0.44], [1.16, 0.3], [1.3, 0.0]]; k.sheet(L > 1 ? 40 : 30, L > 1 ? 10 : 6, (u, v) => { const w = u * PI * 2, i = Math.min(2, Math.floor(v * 3)), [q, z] = mix3([...Z[i], 0], [...Z[i + 1], 0], v * 3 - i); return { p: add(mad(e, f, z * er), add(mul(a.rt, C(w) * q * er), mul(a.up, S(w) * q * er))), w: head, s: 1 }; }, { region: R.BODY, thin: 0 }); } // further off, one smooth ring covers the socket
      else k.tube(Array.from({ length: 17 }, (_, i) => { const w = i / 16 * PI * 2; return add(mad(e, f, er * 0.36), add(mul(a.rt, C(w) * er * 0.97), mul(a.up, S(w) * er * 0.97))); }), Array(17).fill(0.0042), { bones: [head], region: R.BODY, seg: 7, steps: 28, s: [1, 1], thin: 0, fur: 0.04 });
    });
    // ---- legs, modelled half stretched and below the ground line so that they fold and reach without pulling the skin: the thigh is lost in the fur of the flank, the shank is slim, and long hair falls from the ankle over a two-toed foot
    k.mirror((s, n) => {
      const h = [s * 0.084, 0.232, 0.082], q = [s * 0.12, 0.152, -0.052], a = [s * 0.102, 0.082 - DOWN, 0.102], t = [s * 0.102, 0.028 - DOWN, -0.006], u = k.bone('up' + n, root, h), l = k.bone('lo' + n, u, q), f = k.bone('ft' + n, l, a), o = k.bone('toe' + n, f, t), T = (bone, x = {}) => ({ bone, glow: 1, fur: 0.4, soft: 0.02, ...x });
      F.ball([s * 0.09, 0.213, 0.04], [0.05, 0.078, 0.092], T(u, { k: 0.05, tilt: -0.45, fur: 0.9, soft: 0.04 })).cone(h, q, 0.062, 0.036, T(u, { k: 0.04, fur: 0.7, soft: 0.03 }));
      if (L > 1) { k.tube([mix3(h, q, 0.75), q, mix3(q, a, 0.5), a, mix3(a, t, 0.5), t, [t[0], 0.022 - DOWN, -0.05]], [0.034, 0.036, 0.026, 0.025, 0.025, 0.027, 0.016], { bones: [u, l, l, f, o], region: R.BODY, seg: 17, steps: 30, s: [1, 1], thin: 0 }); k.bead([t[0], 0.018 - DOWN, -0.045], [0.036, 0.017, 0.046], o, { region: R.BODY, glow: 0, thin: 0, s: 1, seg: 17 }); }
      else {
        F.cone(q, a, 0.031, 0.0185, T(l, { k: 0.025, fur: 0.5 })).ball(a, [0.0225, 0.025, 0.025], T(f, { k: 0.018, fur: 0.62 })).cone(a, t, 0.0205, 0.0215, T(f, { k: 0.016, fur: 0.58 }));
        for (const x of [-1, 1]) { const p = [t[0] + x * 0.0175, 0.02 - DOWN, -0.056]; F.cone([t[0] + x * 0.011, 0.026 - DOWN, -0.006], p, 0.0165, 0.0165, T(o, { k: 0.006, fur: 0.3, soft: 0.01 })); k.bead([p[0] + x * 0.001, 0.0125 - DOWN, p[2] - 0.0085], [0.0115, 0.0105, 0.0145], o, { region: R.FIN, glow: 0, thin: 0, s: 0, seg: 10 }); }
      }
      k.leg({ upper: u, lower: l, foot: f, toe: o, tip: [t[0], -DOWN, -0.02], pole: [s * 0.2, 0.1, -1], phase: 0, runPhase: n === 'L' ? 0 : 0.03 });
    });
    // ---- the coat
    const seg = (p, a, b) => { const d = sub(b, a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1); return [len(sub(p, mad(a, d, t))), t]; };
    pelt(k, F, 0.0104, (p, n, T) => {
      const x = Math.abs(p[0]), s = Math.sign(p[0]) || 1, leg = T.limb, mit = T.mitt, e = sub(p, EYE(s)), ed = len(e) / er, z = p[2], face = ss(-0.05, -0.085, z) * (1 - leg) * (1 - mit);
      const hem = 0.326 - 0.034 * ss(-0.02, 0.07, z) - 0.085 * ss(0.05, 0.2, z), up = (p[1] - hem) / 0.115, edge = up + 0.09 * Math.abs(S(z * scal + wob)) * ss(-0.05, 0.0, z) - 0.04;
      // cloak: hangs from the hump in scallops, runs down the brow in a point, and joins the band that crosses each eye
      let c = ss(-0.07, 0.07, edge); const brow = ss(0.008, -0.008, x - 0.05 * peak * Math.pow(sat((z + 0.178) / 0.1), 0.8)) * ss(0.32, 0.345, p[1]), [bd, bt] = seg(p, EYE(s), [s * 0.112, 0.342, -0.03]); c = mix(c, brow, face); c = Math.max(c, ss(0.007, -0.007, bd - er * mix(1.16, 0.62, bt)) * (1 - leg) * (1 - mit));
      c = mix(c, ss(0.2, 0.14, p[1]), ss(0.35, 0.75, leg)); c = mix(c, ss(0.42, 0.6, T.s), ss(0.3, 0.7, mit)); const tuft = Math.exp(-((seg(p, [s * 0.05, 0.38, -0.146], [s * 0.076, 0.39, -0.124])[0] / 0.016) ** 2)) * face;
      // hair: long on the back and ruff, close on the face, hanging over the feet, none at the eye, the lips or the ground. It lies back and fans out round the eye
      let fur = T.fur * (0.74 + 0.4 * S(p[0] * 83 + 2 * S(z * 51)) * S(p[1] * 77 + 1.7 * S(p[0] * 45)) * S(z * 71 + wob)) * [1, 0.85, 1][L]; fur *= mix(ss(1.04, 1.3, ed), 1, ss(1.3, 1.7, ed)) * (1 - leg * ss(0.045, 0.012, p[1] + DOWN)) * (1 - 0.8 * Math.exp(-((x / 0.03) ** 2 + ((p[1] - 0.268) / 0.012) ** 2 + ((z + 0.2) / 0.025) ** 2)));
      const w = mix3(mix3([0, -0.35, 1], mul(e, 1.2 / (ed * er + 1e-4)), Math.exp(-(((ed - 1.2) / 0.5) ** 2)) * face), [0, -1, 0.3], Math.max(leg, 0.8 * mit)), t = mad(w, n, -dot(w, n)), nn = norm(mad(n, t, 0.75));
      let dots = 0; for (let j = 0; j < 6; j++) { const zz = 0.165 - 0.036 * j; dots = Math.max(dots, ss(1.3, 0.6, Math.hypot(z - zz, p[1] - (0.326 - 0.034 * ss(-0.02, 0.07, zz) - 0.085 * ss(0.05, 0.2, zz) + 0.021)) / (0.0085 + 0.0045 * S((j + 0.8) / 6.6 * PI)))); } dots *= ss(0.03, 0.06, x) * (1 - mit) * (1 - face) * (1 - ss(0.2, 0.7, leg) * 0.7); const root = Math.exp(-((len(sub(p, HUB)) / 0.08) ** 2));
      // the pale front: cheeks, lips and a bib that widens down the chest
      const jaws = face * ss(0.314, 0.272, p[1] - 0.02 * ss(0.04, 0.0, x)), bib = (1 - face) * (1 - leg) * (1 - mit) * Math.max(ss(0.05, -0.05, z + 0.0 - 0.6 * (0.25 - p[1]) * ss(0.27, 0.15, p[1])) * ss(0.1, -0.35, up), ss(0.2, 0.135, p[1]) * 0.9), lip = mit * ss(0.45, 0.02, T.s), pale = Math.max(jaws, bib, lip, 0.85 * ss(0.25, 0.7, tuft)); c *= 1 - tuft; if (pale > 0.02 && c < 0.3) return { region: R.BELLY, s: 1 - pale, n: nn, fur, glow: 0.03 };
      return { region: R.BODY, s: c, n: nn, fur, glow: Math.max(0.5 * dots, 0.26 * root, 0.035) };
    }, (x, y, z) => y < 0.16 || z < -0.12 ? 0 : 0.0028 * S(x * 61 + 2 * S(z * 37)) * S(y * 57 + 1.7 * S(x * 43)) * S(z * 53));
    // ---- the parachute: a silk blade on a quill, its edges drawn out into a fringe
    const wide = L > 1 ? 0.058 : 0.044;
    for (let i = 0; i < NP; i++) {
      const f = around(i), o = out(f), t = [C(f), 0, -S(f)], size = silk * (i % 2 ? 0.84 : 1.04), a = k.bone('stem' + i, hub, add(HUB, add(mul(o, VANE[0][0]), [0, VANE[0][1], 0]))), b = k.bone('vane' + i, a, add(HUB, add(mul(o, KNEE[0]), [0, KNEE[1], 0]))), wt = u => { const q = ss(JOINT - 0.2, JOINT + 0.2, u); return q <= 0 ? a : q >= 1 ? b : [[a, 1 - q], [b, q]]; };
      const at = (u, x, w) => { const g = mix(1, size, ss(0.3, 1, u)), q = vane(u); return add(HUB, [o[0] * (KNEE[0] + (q[0] - KNEE[0]) * g) + t[0] * x * w, KNEE[1] + (q[1] - KNEE[1]) * g - 0.28 * x * x * w, o[2] * (KNEE[0] + (q[0] - KNEE[0]) * g) + t[2] * x * w]); };
      const wd = u => { const v = sat((u - 0.14) / 0.86); return 0.003 + wide * Math.pow(S(PI * Math.min(0.996, Math.pow(v, 0.8))), 0.7) * mix(1, 0.72, v); }, tone = u => ss(0.12, 0.95, u);
      k.sheet(24, 4, (u, v) => { const x = (v - 0.5) * 2; return { p: at(u, x, wd(u)), w: wt(u), s: tone(u), glow: 0.22 * Math.pow(Math.abs(x), 3) * ss(0.2, 0.5, u) + 0.3 * ss(0.75, 1, u) + 0.16 * ss(0.5, 0.15, u) }; }, { region: R.CREST, thin: 0.95 });
      if (!k.dry && L < 2) for (const x of [-1, 1]) for (let j = 0, N = L ? 9 : 24; j < N; j++) { // the fringe
        const u0 = 0.17 + 0.77 * (j + 0.5) / N, w = 0.17 / N, l = 0.021 + 0.009 * S(j * 2.4 + i * 1.7), q = [[u0 - w, 0.985, 0], [u0 + w, 0.985, 0], [u0 + 0.062 - w * 0.6, 1, 0.6], [u0 + 0.062 + w * 0.6, 1, 0.6], [u0 + 0.135, 1, 1]].map(([u, e, d]) => [Math.min(1, u), e, d]), st = k.x.p.length / 3, n = norm(cross(sub(at(u0 + 0.04, x, 0.02), at(u0 - 0.04, x, 0.02)), sub(at(u0, x, 0.03), at(u0, x, 0))));
        for (const [u, e, d] of q) k.vtx(at(u, x, wd(u0) * e + l * d), n, wt(u0), { region: R.CREST, thin: 0.95, s: tone(u0) * (1 - 0.75 * d), glow: 0.12 + 0.35 * d }); k.x.i.push(st, st + 1, st + 3, st, st + 3, st + 2, st + 2, st + 3, st + 4);
      }
      rib(k, 14, u => ({ p: at(u, 0, 0), w: wt(u) }), u => mix(0.0062, 0.0014, Math.pow(u, 0.6)), { region: R.HORN }, u => 0.35 * u);
      k.bead(at(1, 0, 0), 0.0072, b, { seg: 8, s: i / NP });
    }
  },
  pose(p, c) {
    const m = c.m, t = c.t, M = c.mem, G = c.gait, dt = c.dt; if (!M.on) { M.on = 1; M.amp = 0; M.j = 0; M.vy = 0; M.y = 0; M.w = [1, 0, 0, 0, 0, 0]; M.g = [0, 0, 0, 0, 0, 0]; M.flex = 0; M.fv = 0; M.pit = 0; M.h = KEYS.map((_, i) => i ? 0 : 1); M.eat = 0; }
    const sp = c.speed / c.scale, mov = sp > 0.06, run = G.run, lead = G.legs[0], d = G.duty; M.amp += ((mov ? 1 : 0) - M.amp) * Math.min(1, dt * 10);
    // ---- where in the leap are we? u: 0..1 on the ground, s: 0..1 in the air
    let s = 0, u = 0.5, H = 0, air = 0, amp = 0; const fly = lead.sw > 0 && lead.sw < 1, jump = Math.max(m.show * 0.55, m.call * 0.45) * (1 - M.amp);
    if (mov || fly && !M.spot) { M.spot = 0; amp = mov ? sat(sp / 0.6) : 1; if (fly) { s = lead.sw; air = 1; if (M.top === undefined) M.top = mix(0.23, 0.125, run) * amp; H = M.top; } else { M.top = undefined; u = !mov ? 1 : c.phase % 1 < d ? c.phase % 1 / d : 0; } }
    else { M.top = undefined; c.phase = 0; if (jump > 0.12 || M.j > 0.02) { const T = mix(0.75, 1.2, m.show), g = 0.6; if (jump <= 0.12 && M.j < g) M.j = 0; else { M.j += dt / T; if (M.j >= 1) M.j = 0; } if (M.j < g) u = M.j / g; else { s = (M.j - g) / (1 - g); air = 1; } amp = Math.max(0.3, ss(0.1, 0.4, jump)); H = 0.075 * amp; M.spot = air; } else { M.j = 0; M.spot = 0; } } // the next walk starts with a crouch, not in mid-air
    M.cr = (M.cr || 0) + ((air ? 0 : (mov || M.j > 0 ? amp : 0) * S(PI * clamp(u, 0, 1))) - (M.cr || 0)) * Math.min(1, dt * 26); const yb = (air ? H * arc(s) : 0) - 0.055 * M.cr, vy = (yb - M.y) / Math.max(dt, 0.004); M.y = yb; M.vy += (vy - M.vy) * Math.min(1, dt * 18); const v = clamp(M.vy * 0.5, -1, 1);
    // ---- feet: planted by the gait. In the air they are carried with the body: they trail, gather under it, then reach for the ground
    for (const l of G.legs) {
      if (M.spot) { const h = c.world([l.tip[0], 0, l.tip[2]]); if (!l.up) l.w0 = l.w; l.up = 1; l.now = [0, 1, 2].map(i => l.w[i] + c.up[i] * (H * arc(s) * 0.96 + 0.02 * S(PI * s)) * c.scale); l.sw = 0.5; l.to = l.from = l.w; l.pitch = l.pp = 0.7 * amp * (1 - ss(0, 0.5, s)); continue; }
      if (l.up) { l.up = 0; l.sw = 0; l.now = l.w; }
      if (l.sw > 0 && l.sw < 1 && l.from && l.to) {
        const a = l.sw; if (!l.air || a < l.air) l.q0 = c.local(l.from); l.air = a; const e = ss(0.04, 0.96, a), q1 = c.local(l.to); if (mov) q1[2] += (1 - d) * G.o.stride * mix(0.75, 1.9, sat(sp / G.o.runSpeed)) * (1 - a); if (a < 0.08 || !l.q1) l.q1 = q1; { const g = Math.min(1, dt * 16 + ss(0.72, 1, a)); for (let i = 0; i < 3; i++) l.q1[i] += (q1[i] - l.q1[i]) * g; } const q = [0, 1, 2].map(i => mix(l.q0[i], l.q1[i], e)); q[1] += H * arc(a) * 0.97 + 0.034 * S(PI * Math.pow(a, 0.9)) - G.drop / c.scale * S(PI * a); l.now = c.world(q);
        l.pitch = 0.8 * (1 - ss(0.05, 0.42, a)) + 0.3 * ss(0.1, 0.35, a) * (1 - ss(0.5, 0.75, a)) - 0.4 * ss(0.55, 0.82, a) * (1 - ss(0.88, 1, a));
      } else { l.air = 0; l.pitch = mov ? ss(0.45, 1, u) * 0.8 * amp : M.j > 0 ? ss(0.4, 1, u) * 0.7 * amp : (l.pp || 0) * (1 - Math.min(1, dt * 14)); }
      l.pp = l.pitch; // our own last pitch: the gait writes one too, for a step that is not taken
    }
    for (const l of G.legs) { const f = c.local(l.now || l.w), h = p.P[p.id(l.upper)], a = p.b[p.id(l.foot)].at, q = -l.pitch, y = a[1] - l.tip[1], z = a[2] - l.tip[2], dy = Math.min(-0.13, f[1] + y * C(q) - z * S(q) - h[1]), dz = f[2] + y * S(q) + z * C(q) - h[2], n = Math.sqrt(dy * dy + dz * dz) || 1; l.pole = [l.tip[0] * 2.4, Math.min(0.25, -dz / n), Math.min(-0.5, dy / n)]; }
    const br = S(t * 2.1 + c.seed * 9), still = (1 - m.rest) * (1 - run), cyc = (t * 0.62 + c.seed * 3) % 1, dip = m.feed * ss(0, 0.16, cyc) * (1 - ss(0.4, 0.56, cyc)), low = m.feed * 0.55 + dip * 0.45, chew = m.feed * (1 - dip) * (0.5 + 0.5 * S(t * 17));
    const shy = m.fear * (1 - run) * (1 - ss(0.62, 0.8, S(t * 0.9 + c.seed * 4)) * 0.55);
    p.move('body', 0, yb + 0.004 * br - m.rest * 0.112 + m.alert * 0.05 - low * 0.05 - m.fear * 0.035 * (1 - run) + m.show * 0.03, 0);
    const want = (air ? mix(0.3, -0.24, ss(0.05, 0.95, s)) : mix(-0.2, 0.28, sat(u)) * (mov || M.j > 0 ? amp : 0)) * mix(0.75, 1, run) * (M.spot ? 0.4 : 1); M.pit += (want - M.pit) * Math.min(1, dt * 22); const pit = M.pit - run * 0.06 + m.alert * 0.3 - low * 0.42 + m.show * 0.2 - m.fear * 0.08; p.turn('body', pit, 0, 0.02 * S(t * 0.7) * (1 - M.amp) + m.show * 0.09 * S(t * 2.4));
    p.turn('chest', 0.03 * br - low * 0.3 + m.alert * 0.1, c.look[0] * 0.2, 0);
    const tilt = 0.15 * S(t * 0.43 + c.seed * 7) * still * (1 - m.fear); p.turn('head', c.look[1] * 0.7 - pit * 0.6 * (1 - m.feed) + m.call * 0.34 - low * 0.05 - m.rest * 0.22 + 0.16 * m.alert + 0.03 * chew, c.look[0] * 0.7, tilt + c.look[0] * 0.12);
    // ---- voice and chewing
    const chirp = m.call * (0.55 + 0.45 * S(t * 11)), sniff = S(t * 7.3) * ss(0.2, 0.7, S(t * 0.9 + c.seed * 5)) * still; p.turn('jaw', -0.62 * chirp - 0.3 * chew - 0.12 * m.fear - 0.1 * m.show, 0, 0);
    // ---- lids and brows
    const sq = Math.max(c.wink, sat(0.33 + m.rest * 1.1 + m.call * 0.3 * (0.6 + 0.4 * S(t * 2.6)) - m.alert * 0.24 - m.fear * 0.2 + 0.85 * ss(0.5, 0.95, shy) + low * 0.14 + m.show * 0.1));
    for (const [n, q] of [['L', -1], ['R', 1]]) {
      const h = q < 0 ? LL : LR, a = -1.75 * sq - 0.45 * ss(0.7, 1, sq), flick = Math.max(0, S(t * 1.3 + q * 2 + c.seed * 20) - 0.82) * 2.4; p.turn('lid' + n, h[0] * a, h[1] * a, h[2] * a);
      p.turn('brow' + n, 0.2 * m.alert + 0.25 * chirp - 0.2 * m.rest + 0.1 * flick, 0, q * (0.35 * m.alert + 0.3 * m.show - 0.5 * m.fear - 0.25 * m.rest + 0.3 * flick)); p.move('brow' + n, 0, 0.008 * m.alert + 0.006 * flick + 0.006 * chirp - 0.006 * m.fear, 0);
    }
    // ---- the mitts: a mix of seven holds, each with a life of its own
    const busy = Math.max(run, M.amp * 0.8), D = M.d ||= KEYS.map(() => 0); D[1] = shy * 2.5 + m.rest * 0.8; D[2] = m.call * 2.2; D[3] = m.show * 2.2; D[4] = dip * 2.4; D[5] = m.feed * (1 - dip) * 2; D[6] = busy * (1 - m.show) * 1.3 + m.rest * 0.4 + m.alert * 0.25; D[0] = Math.max(0.04, 1 - D[1] - D[2] - D[3] - D[4] - D[5] - D[6]); let tot = 0; for (let i = 0; i < 7; i++) { M.h[i] += (D[i] - M.h[i]) * Math.min(1, dt * 9); tot += M.h[i]; }
    for (const [n, q] of [['L', -1], ['R', 1]]) for (let j = 0; j < 3; j++) {
      let x = 0, y = 0, z = 0; for (let i = 0; i < 7; i++) { const w = M.h[i] / tot; if (w < 1e-3) continue; const g = HOLD[KEYS[i]][j]; x += g[0] * w; y += g[1] * w; z += g[2] * w; }
      const wring = still * (1 - M.amp) * (1 - m.feed) * (1 - m.show) * (1 - m.call), w = S(t * 2.6 + q * 1.5 - j * 0.7 + c.seed * 6) * ss(-0.2, 0.6, S(t * 0.5 + c.seed * 11)); x += 0.13 * w * wring + 0.05 * sniff * (j === 0 ? 1 : 0) + m.show * 0.24 * S(t * 7.2 - j * 0.9 + (q > 0 ? PI * 0.5 : 0)) + chew * 0.05 - v * 0.1 * M.amp + 0.05 * chirp; z += 0.05 * w * wring + m.show * 0.2 * S(t * 3.6 - j * 0.8) + m.alert * 0.02 * S(t * 19 + j); p.turn('mit' + n + j, x, q * y, q * z);
    }
    // ---- the parachute: how much of each state, eased with a little spring so it snaps open and overshoots
    const fall = air && !M.spot ? ss(0.24, 0.42, s) * (1 - 0.6 * ss(0.9, 1, s)) : 0, E = M.e ||= [0, 0, 0, 0, 0, 0]; E[1] = fall * (1 - run * 0.85) + m.call * chirp * 0.5; E[2] = m.show * 1.6; E[3] = m.rest * 1.5; E[4] = m.alert + 0.16 * (1 - run); E[5] = m.fear * 2.2 + run * 0.35; E[0] = Math.max(0.05, 1 - E[1] - E[2] - E[3] - E[4] - E[5]); let sum = 0; for (let i = 0; i < 6; i++) { M.g[i] += ((E[i] - M.w[i]) * 260 - M.g[i] * 21) * dt; M.w[i] = Math.max(0, M.w[i] + M.g[i] * dt); sum += M.w[i]; }
    M.fv += ((-v * 0.62 - M.flex) * 220 - M.fv * 15) * dt; M.flex += M.fv * dt; const calm = 1 - Math.max(m.rest, m.fear), W6 = M.n6 ||= [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) W6[i] = M.w[i] / (sum || 1); const sho = W6[2];
    p.turn('hub', -(pit + 0.03 * br) * 0.8 - sho * 0.12, 0.06 * S(t * 0.6) * calm + sho * 0.16 * S(t * 0.9), -tilt * 0.3);
    for (let i = 0; i < NP; i++) {
      const Q = STATES[i], a = mat(blend(Q.q, W6, 0)), f = M.flex + (0.05 * S(t * 1.7 + i * 1.9) + 0.03 * S(t * 2.9 + i * 0.7)) * calm + sho * 0.11 * S(t * 4.2 + i * 0.9) + m.fear * 0.04 * S(t * 23 + i) + run * 0.07 * S(t * 13 + i * 1.3), h = S(f / 2), q = qmul(blend(Q.q, W6, 1), [Q.h[0] * h, Q.h[1] * h, Q.h[2] * h, C(f / 2)]), b = mat(q);
      p.L[p.id('stem' + i)] = a; p.L[p.id('vane' + i)] = vec.mm([a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], b);
    }
  }
};
const LL = axes(LOOK(-1)).rt, LR = axes(LOOK(1)).rt;
