// Tuft hopper: a palm-soft jumper that springs up fast and floats down under its own parasol of plumes.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, sat, mul, norm } from '../kit.js';
const S = Math.sin, C = Math.cos, PI = Math.PI, N = 12, EARS = 6;
const W = [1, 1, 1], SY = S(0.65), CY = C(0.65); // the fern ears curl outwards and a little forwards
// Height of a leap, 0..1: quick to the top, slow on the way down because the parasol is open.
const arc = s => { const q = s < 0.38 ? (s - 0.38) / 0.38 : (s - 0.38) / 0.62; return 1 - q * q; };
// A softer eye than k.eye: the pupil is wider and hardly any white shows.
function eye(k, c, r, fwd, bone) {
  if (k.dry) return; const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]], a = k.seg(26), b = k.seg(16), st = k.x.p.length / 3;
  for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const th = j / b * PI * 0.6, ph = i / a * PI * 2, q = S(th), x = q * C(ph), y = q * S(ph), z = C(th), d = [0, 1, 2].map(n => rt[n] * x + up[n] * y + f[n] * z), g = th > PI / 2 ? 1 : Math.pow(q, 0.42); k.vtx([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], d, bone, { region: R.EYE, u: x * g * 0.5 + 0.5, v: y * g * 0.5 + 0.5, s: th / PI }); }
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = st + j * (a + 1) + i; k.x.i.push(q, q + a + 1, q + a + 2, q, q + a + 2, q + 1); }
}
// Half a dome that swings down over the eye about the line through its corners: a real, furry eyelid.
function lid(k, c, r, fwd, bone) {
  const f = norm(fwd), up = norm([-f[0] * f[1], 1 - f[1] * f[1], -f[2] * f[1]]), rt = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
  k.sheet(18, 9, (u, v) => { const a = PI * (0.98 - 0.96 * u), b = mix(3.1, 1.35, v), x = C(a), y = S(a) * S(b), z = S(a) * C(b), q = r * (1.06 - 0.025 * Math.pow(v, 8)); return { p: [0, 1, 2].map(i => c[i] + q * (rt[i] * x + up[i] * y + f[i] * z)), w: bone, s: v > 0.93 ? 1 : 0.2, fur: v > 0.93 ? 0 : 0.14 }; }, { region: R.BODY, thin: 0 }); return rt;
}
export default {
  id: 'hopper', name: 'Tuft hopper', kind: 'hopper', height: 0.72, headSize: 0.24, head: 'head', size: [0.8, 1.2], young: 0.55, herd: [4, 9], walk: 1.25, run: 5.2, voice: 'chirp', studioPal: 'verdant', biomes: ['verdant', 'glacial', 'lumen'],
  fur: { len: 0.034, den: 290, shells: 18 }, lookLimit: [0.9, 0.6],
  gait: { stride: 1.05, duty: 0.4, lift: 0.05, runDuty: 0.34, runSpeed: 5, bounce: 0 },
  build(k, r, P) {
    k.res = 0.0112; const L = k.lod;
    const plump = r.range(0.94, 1.07), frond = r.range(0.88, 1.14), eyeR = 0.071 * r.range(0.97, 1.04), plume = r.range(0.92, 1.1), warm = r(), blush = r();
    const ice = P.kind === 'glacial', vivid = (c, q) => { const l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; return c.map(v => Math.max(0, l + (v - l) * q)); };
    const moss = mix3(P.leaf[0], P.leaf[2], 0.22 + 0.2 * warm), coat = ice ? mix3(vivid(mix3(P.leaf[1], P.sea[1], 0.35), 1.25), W, 0.32 + 0.2 * warm) : mix3(mix3(moss, P.leaf[2], 0.2), P.sand, 0.4), dark = ice ? mul(vivid(mix3(P.sea[0], P.leaf[0], 0.4), 1.2), 0.55) : mul(mix3(P.leaf[0], P.soil, 0.6), 0.42), cream = ice ? mix3(P.leaf[2], W, 0.6) : mix3(mix3(P.sand, P.leaf[2], 0.25), W, 0.5), petal = ice ? vivid(mix3(P.sea[1], P.leaf[1], 0.4 * blush), 1.5) : mix3(P.leaf[1], P.leaf[2], 0.2 + 0.4 * blush), glow = P.glow || (ice ? mix3(P.sea[1], [0.5, 1, 1], 0.4) : mix3(P.leaf[2], [0.8, 1, 0.8], 0.5)), gA = P.glow ? 1.3 : 0.55;
    k.skin(R.BODY, { a: coat, b: dark, c: mix3(coat, cream, 0.6), pattern: PATTERN.FADE, scale: 10, sharp: 0.4, rough: 0.95, counter: 0.5, glow, glowAmt: gA });
    k.skin(R.BELLY, { a: cream, b: mix3(cream, petal, 0.65), c: cream, pattern: PATTERN.FADE, scale: 10, sharp: 0.05, rough: 0.95, counter: 0.3, glow, glowAmt: gA });
    k.skin(R.CREST, { a: mix3(cream, W, 0.35), b: petal, c: mix3(petal, W, 0.5), pattern: PATTERN.FADE, scale: 14, sharp: 0.15, thin: 0.95, rough: 0.65, counter: 0, glow, glowAmt: gA * 1.3, pulse: PULSE.BREATHE, pulseSpeed: 0.22, pulseFreq: 0.5 });
    k.skin(R.FIN, { a: ice ? vivid(P.leaf[0], 1.8) : mix3(P.leaf[0], P.leaf[2], 0.25), b: ice ? vivid(P.sea[1], 1.4) : mix3(P.leaf[0], P.leaf[2], 0.7), c: cream, pattern: PATTERN.FADE, scale: 14, sharp: 0.2, thin: 0.8, rough: 0.55, counter: 0, glow, glowAmt: gA, pulse: PULSE.WAVE, pulseSpeed: 0.4, pulseFreq: 1 });
    k.skin(R.HORN, { a: mul(mix3(dark, P.leaf[1], 0.2), 0.3), b: mul(dark, 0.3), c: mul(dark, 0.4), rough: 0.25, counter: 0 });
    k.skin(R.EYE, { a: ice ? vivid(P.sea[1], 1.7) : mix3(P.leaf[2], [1, 0.55, 0.12], 0.4), b: ice ? mul(P.sea[0], 0.7) : mul(mix3(P.leaf[1], P.soil, 0.45), 0.5), c: mul(dark, 0.2), glow, glowAmt: 0.1 });
    k.skin(R.SHELL, { a: W, b: W, c: W, rough: 0.2, glow: W, glowAmt: 0.5, counter: 0 });
    k.skin(R.GLOW, { a: mix3(glow, W, 0.4), b: glow, c: glow, rough: 0.4, thin: 0.7, glow, glowAmt: gA * 3.2, pulse: PULSE.SPARKLE, pulseSpeed: 0.5, pulseFreq: 1.4, counter: 0 });
    // ---- bones
    const root = k.bone('body', null, [0, 0.23, 0.07]), chest = k.bone('chest', root, [0, 0.27, 0.0]), head = k.bone('head', chest, [0, 0.32, -0.04]), jaw = k.bone('jaw', head, [0, 0.302, -0.15]), mouth = k.bone('mouth', head, [0, 0.292, -0.24]);
    const tp = [[0, 0.24, 0.2], [0, 0.34, 0.31], [0, 0.48, 0.335], [0, 0.61, 0.28], [0, 0.7, 0.19]], tail = k.spine('tail', root, tp), hub = k.bone('hub', tail[3], tp[4]);
    const F = (bone, o = {}) => ({ bone, fur: 1, s: [0.2, 0.2], ...o }), G = (bone, o = {}) => F(bone, { region: R.BELLY, s: [0, 0], ...o });
    // ---- one soft dumpling: rump, middle and face melt together with no neck
    k.flesh.ball([0, 0.215, 0.095], [0.158 * plump, 0.142, 0.155], F(root, { k: 0.1 })).ball([0, 0.27, 0.0], [0.15 * plump, 0.15, 0.13], F(chest, { k: 0.1 })).ball([0, 0.205, -0.055], [0.112 * plump, 0.105, 0.085], G(chest, { k: 0.08 }));
    k.flesh.ball([0, 0.36, -0.055], [0.16, 0.14, 0.138], F(head, { k: 0.07 })).ball([0, 0.445, -0.035], [0.1, 0.07, 0.1], F(head, { k: 0.08, s: [0.45, 0.45] })).ball([0, 0.33, -0.115], [0.142, 0.1, 0.1], G(head, { k: 0.04 }));
    k.flesh.ball([0, 0.318, -0.205], [0.048, 0.034, 0.042], G(head, { k: 0.05, fur: 0.18 })).ball([0, 0.29, -0.19], [0.034, 0.02, 0.036], G(jaw, { k: 0.022, fur: 0.18 }));
    k.mirror((s, n) => {
      // cheeks sweep back into soft points
      k.flesh.cone([s * 0.1, 0.31, -0.12], [s * 0.165, 0.305, -0.06], 0.052, 0.034, G(head, { k: 0.05, s: [0.2, 0.7] })).cone([s * 0.16, 0.305, -0.065], [s * 0.225, 0.325, 0.0], 0.034, 0.008, G(head, { k: 0.03, s: [0.7, 1] }));
      // brow and socket keep the fur short, so the eyes stay clear
      k.flesh.ball([s * 0.083, 0.372, -0.14], [0.074, 0.074, 0.05], F(head, { k: 0.03, s: [0.8, 0.8], fur: 0 })).cone([s * 0.038, 0.43, -0.16], [s * 0.13, 0.414, -0.138], 0.021, 0.02, F(head, { k: 0.04, s: [0.2, 0.2], fur: 0.5 }));
      k.flesh.cutBall([s * 0.08, 0.366, -0.138], eyeR * 0.93, 0.004); eye(k, [s * 0.08, 0.366, -0.138], eyeR, [s * 0.42, 0.03, -1], head); lid(k, [s * 0.08, 0.366, -0.138], eyeR, [s * 0.42, 0.03, -1], k.bone('lid' + n, head, [s * 0.08, 0.366, -0.138]));
      const gl = k.bone('glint' + n, head, [s * 0.08 + eyeR * (0.25 + s * 0.21), 0.366 + eyeR * 0.42, -0.2]); for (const [x, y, q] of [[0.25 + s * 0.21, 0.42, 0.0105], [-0.17 + s * 0.2, -0.24, 0.0045]]) { const z = -Math.sqrt(1 - x * x - y * y); k.bead([s * 0.08 + eyeR * x, 0.366 + eyeR * y, -0.138 + eyeR * z * 1.0], [q * 0.9, q, q * 0.42], gl, { region: R.SHELL, glow: 0.2, thin: 0, seg: 10 }); }
    });
    k.bead([0, 0.334, -0.248], [0.015, 0.0105, 0.01], head, { region: R.HORN, glow: 0, thin: 0 });
    k.bead([0, 0.294, -0.229], [0.018, 0.018, 0.007], mouth, { region: R.HORN, glow: 0, thin: 0 });
    if (L < 2) k.tube([[-0.042, 0.3215, -0.232], [-0.024, 0.306, -0.2445], [0, 0.3005, -0.2505], [0.024, 0.306, -0.2445], [0.042, 0.3215, -0.232]], [0.0012, 0.0028, 0.003, 0.0028, 0.0012], { bones: [head], region: R.HORN, seg: 5, steps: 14 });
    // moss dapples down the back
    for (let i = 0; i < 8; i++) { const a = [0.8, 1.35, 1.05, 1.6, 0.8, 0.95, 0.45, 1.1][i] + r.range(-0.08, 0.08), e = [-0.3, -0.05, 0.25, 0.42, 0.62, 0.8, 1.02, 1.2][i] + r.range(-0.06, 0.06), q = 0.02 + 0.01 * r(), hi = i > 4; k.mirror(s => k.flesh.ball(hi ? [s * 0.16 * S(a) * C(e) * 0.96, 0.36 + 0.14 * S(e) * 0.96, -0.05 + 0.138 * C(a) * C(e) * 0.96] : [s * 0.158 * plump * S(a) * C(e) * 0.97, 0.215 + 0.142 * S(e) * 0.97, 0.095 + 0.155 * C(a) * C(e) * 0.97], q, F(hi ? head : root, { k: 0.004, soft: 0.012, s: [0.9, 0.9], glow: P.glow ? 0.3 : 0.1 }))); }
    // ---- ears: fern fronds that lie curled and unroll when it listens
    k.mirror((s, n) => {
      const len = [0.09, 0.082, 0.066, 0.052, 0.04, 0.031].map(v => v * frond), p = [[s * 0.07, 0.47, -0.015]]; len.forEach((l, i) => p.push([p[i][0] + s * l * 0.3, p[i][1] + l * 0.95, p[i][2] + l * 0.06]));
      const e = k.spine('ear' + n, head, p); k.flow(e, p, [0.03, 0.017, 0.0145, 0.0135, 0.013, 0.013, 0.014], { k: 0.004, fur: 0.12, s: [0.4, 0.75] });
      const NB = 17; for (let i = 2; i < NB; i++) { const u = i / NB * 6, j = Math.min(5, Math.floor(u)), f = u - j, q = [0, 1, 2].map(a => mix(p[j][a], p[j + 1][a], f)), l = 0.095 * frond * Math.pow(S(PI * (0.12 + 0.8 * i / NB)), 0.7) * (0.9 + 0.2 * r()); for (const z of [-1, 1]) k.blade(q, [-z * SY, 0.5, -z * s * CY], [s * CY, 0.2, -SY], l, 0.0135, e[j], { region: R.FIN, nu: 5, curl: -0.3 * z, thin: 0.8, glow: ss(0.4, 1, i / NB) * 0.22 }); }
    });
    // ---- forepaws, tucked under the chin
    k.mirror((s, n) => { const a = k.bone('arm' + n, chest, [s * 0.075, 0.235, -0.1]), h = k.bone('paw' + n, a, [s * 0.082, 0.175, -0.14]); k.flesh.cone([s * 0.075, 0.235, -0.095], [s * 0.082, 0.175, -0.14], 0.03, 0.02, F(a, { k: 0.02, fur: 0.6, s: [0.3, 0.7] })).cone([s * 0.082, 0.175, -0.14], [s * 0.07, 0.155, -0.172], 0.02, 0.019, F(h, { k: 0.015, fur: 0.3, s: [0.9, 1] })); });
    // ---- tail stalk and its parasol
    k.flow(tail, tp, [0.075, 0.034, 0.019, 0.0145, 0.014], { k: 0.02, fur: 0.4, s: [0.3, 0.7] }); k.flesh.ball([0, 0.708, 0.185], [0.034, 0.026, 0.034], G(hub, { k: 0.012, fur: 0.75, s: [0.5, 0.5] }));
    const teeth = [22, 11, 5][L], nu = Math.round(teeth * 2 / [1, 0.55, 0.3][L]), hx = 0.71, hz = 0.185;
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) / N * PI * 2, o = [C(a), S(a)], t = [S(a), -C(a)], b = k.bone('pl' + i, hub, [o[0] * 0.016, hx, hz + o[1] * 0.016]), len = 0.31 * plume * (i % 2 ? 0.86 : 1), wd = 0.056, at = (u, x, w, th) => { const out = len * u * (0.74 - 0.12 * u), up = len * (u * 0.6 + u * u * 0.26) + x * x * w * 0.6 + 0.008 * th * Math.abs(x); return [o[0] * (0.016 + out) + t[0] * x * w, hx + up, hz + o[1] * (0.016 + out) + t[1] * x * w]; };
      k.sheet(nu, 4, (u, v) => { const x = (v - 0.5) * 2, th = Math.abs(((u * teeth) % 1) - 0.5) * 2, w = wd * Math.pow(S(PI * Math.min(0.995, 0.06 + 0.935 * Math.pow(u, 0.9))), 0.75) * (1 - 0.62 * th * Math.abs(x)); return { p: at(u, x, w, th), w: b, s: mix(0.05, 1, u), glow: ss(0.45, 1, u) * (0.12 + 0.3 * u * Math.pow(Math.abs(x), 1.5)) + 0.07 * ss(0.5, 0, Math.abs(x)) + 0.1 * ss(0.3, 0, u) }; }, { region: R.CREST, thin: 0.95 });
      k.bead(at(1, 0, 0, 0), 0.0085, b, { seg: 8 });
    }
    // ---- spring legs
    k.mirror((s, n) => {
      const h = [s * 0.098, 0.205, 0.105], q = [s * 0.158, 0.155, -0.04], a = [s * 0.148, 0.062, 0.15], u = k.bone('up' + n, root, h), l = k.bone('lo' + n, u, q), f = k.bone('ft' + n, l, a);
      k.flesh.ball([s * 0.122, 0.19, 0.055], [0.06, 0.085, 0.105], F(u, { k: 0.05, tilt: -0.5 })).cone(h, q, 0.072, 0.042, F(u, { k: 0.04, s: [0.2, 0.4] })).cone(q, a, 0.033, 0.018, F(l, { k: 0.03, fur: 0.45, s: [0.5, 1] })).cone(a, [s * 0.144, 0.03, -0.02], 0.02, 0.022, F(f, { k: 0.02, fur: 0.3, s: [1, 1] }));
      for (const x of [-0.027, 0.027]) k.flesh.cone([s * 0.144 + x * 0.3, 0.027, -0.01], [s * 0.144 + x, 0.023, -0.1], 0.021, 0.0215, F(f, { k: 0.01, fur: 0.25, s: [1, 1] }));
      k.leg({ upper: u, lower: l, foot: f, tip: [s * 0.144, 0, -0.04], pole: [s * 0.3, 0.1, -1], phase: 0, runPhase: n === 'L' ? 0 : 0.03 });
    });
    // clumps in the coat
    k.relief((x, y, z) => y < 0.12 || y > 0.52 ? 0 : 0.0035 * S(x * 61 + 2 * S(z * 37)) * S(y * 57 + 1.7 * S(x * 43)) * S(z * 53));
  },
  pose(p, c) {
    const m = c.m, t = c.t, M = c.mem, G = c.gait, dt = c.dt; if (!M.on) { M.on = 1; M.amp = 0; M.j = c.seed; M.ear = [0, 0]; M.open = 0; M.vy = 0; M.y = 0; }
    const mov = c.speed / c.scale > 0.06, run = G.run, d = G.duty, w = Math.min(1, dt * 12); M.amp += ((mov ? 1 : 0) - M.amp) * w;
    // ---- where in the leap are we? u: 0..1 on the ground, s: 0..1 in the air
    let s = 0, u = 0.5, H = 0, air = 0, amp = M.amp; const jump = Math.max(m.show, m.call * 0.55) * (1 - M.amp);
    if (amp > 0.02) { const ph = c.phase % 1; if (ph < d) u = ph / d; else { s = (ph - d) / (1 - d); air = 1; } H = mix(0.3, 0.2, run) * amp; }
    else if (jump > 0.12) { const T = mix(0.75, 1.9, m.show); M.j = (M.j + dt / T) % 1; const g = mix(0.5, 0.36, m.show); if (M.j < g) u = M.j / g; else { s = (M.j - g) / (1 - g); air = 1; } H = mix(0.1, 0.42, m.show) * ss(0.1, 0.5, jump); amp = ss(0.1, 0.5, jump); } else { M.j = 0; c.phase = 0; } // the next walk starts with a crouch, not in mid-air
    const yb = air ? H * arc(s) : -0.055 * amp * S(PI * u), vy = (yb - M.y) / Math.max(dt, 0.004); M.y = yb; M.vy += (vy - M.vy) * Math.min(1, dt * 18); const v = Math.max(-1, Math.min(1, M.vy * 0.5));
    // ---- feet: planted by the gait, but they fly with the body
    for (const l of G.legs) { if (air && !mov && M.amp > 0.02 && l.last) { const h = [l.tip[0], 0, l.tip[2]]; l.w = l.from = l.to = c.ground(c.world(h)); l.now = c.world(h.map((v, i) => v + (l.last[i] - v) * amp)); l.sw = 0.5; l.pitch *= amp; if (amp < 0.06) l.sw = 0, l.now = l.w, l.pitch = 0; continue; } if (!air) { if (amp > 0.02) l.pitch = ss(0.45, 1, u) * 1.15 * amp; continue; } const inplace = amp > 0.02 && !mov || M.amp <= 0.02, tuck = H * arc(s) * ss(0, 0.3, s) * 0.98 + 0.05 * S(PI * s) * amp, a = l.sw > 0 && l.sw < 1 && l.from && l.to ? l.sw * l.sw * (3 - 2 * l.sw) : 0, A = a > 0 ? l.from : l.w, B = a > 0 ? l.to : l.w; if (inplace) l.sw = 0.5, l.to = l.from = l.w; l.now = [0, 1, 2].map(i => A[i] + (B[i] - A[i]) * a + c.up[i] * tuck * c.scale); l.pitch = (1.15 * (1 - ss(0.05, 0.5, s)) - 0.45 * ss(0.4, 0.75, s) * (1 - ss(0.88, 1, s))) * amp; l.last = mov ? c.local(l.now) : null; }
    const br = S(t * 2.1 + c.seed * 9), low = m.feed * (0.5 + 0.5 * ss(-0.35, 0.1, S(t * 0.9))), nib = m.feed - low;
    p.move('body', 0, yb + 0.004 * br - m.rest * 0.085 + m.alert * 0.055 - low * 0.03, 0);
    const pit = (air ? mix(0.32, -0.3, ss(0.05, 0.95, s)) : mix(-0.25, 0.3, u) * amp) * mix(0.7, 1, run) - run * 0.12 + m.alert * 0.22 - low * 0.42 + nib * 0.15; p.turn('body', pit, 0, 0.02 * S(t * 0.7) * (1 - M.amp));
    p.turn('chest', 0.03 * br - low * 0.35 + m.alert * 0.1, c.look[0] * 0.25, 0);
    p.turn('head', c.look[1] * 0.7 - (air ? mix(0.3, -0.3, s) : 0) * amp * 0.8 + m.call * 0.32 - low * 0.35 + run * 0.1 - m.rest * 0.12, c.look[0] * 0.75, 0.1 * S(t * 0.43 + c.seed * 7) * (1 - run) * (1 - m.rest) + c.look[0] * 0.12);
    const chew = m.feed * (0.5 + 0.5 * S(t * 17)); p.turn('jaw', -0.16 * chew - m.call * 0.3); p.scale('mouth', 0.05 + m.call * (0.65 + 0.35 * S(t * 11)) + m.fear * 0.35);
    // ---- lids: asleep, sulking, or squeezed shut with joy
    const sq = sat(m.rest * 1.02 + m.call * (0.55 + 0.45 * S(t * 2.6)) * 0.9 + 0.26 - m.alert - m.fear); const gs = 1 - 0.98 * ss(0.4, 0.7, sq); p.scale('glintL', gs); p.scale('glintR', gs); for (const q of [-1, 1]) p.turn(q < 0 ? 'lidL' : 'lidR', -1.85 * sq * 0.9218, 0, -q * 1.85 * sq * 0.387);
    // ---- ears
    for (const [n, q] of [['L', -1], ['R', 1]]) { const tw = 0.12 * Math.max(0, S(t * 1.3 + q * 2 + c.seed * 20) - 0.75) * 4, curl = mix(mix(1.02, 0.2, m.alert), 1.25, m.rest) * (1 - 0.35 * run) - v * 0.35 - tw - m.show * 0.25; for (let i = 0; i < EARS; i++) { const g = i ? curl * (0.25 + 0.22 * i) : 0.1 - m.alert * 0.2 + m.rest * 0.5 - S(t * 0.8 + q) * 0.04; p.turn('ear' + n + i, (i ? 0 : -0.8 * (m.fear + run * 0.5)) - v * 0.12 - g * SY, 0, -q * g * CY); } }
    // ---- paws
    for (const [n, q] of [['L', -1], ['R', 1]]) { const up = nib * (0.9 + 0.1 * S(t * 17 + q)); p.turn('arm' + n, 1.15 * up - air * 0.5 * amp + m.show * 0.5 + m.rest * 0.2, q * -0.5 * up, q * (0.5 * m.show * air)); p.turn('paw' + n, 0.7 * up + 0.2 * S(t * 3 + q) * m.call, 0, 0); }
    // ---- tail and parasol
    const want = sat((air ? ss(0.22, 0.45, s) : 1 - ss(0, 0.35, u)) * amp * mix(1, 0.55, run) + m.rest * 0.95 + m.alert * 0.25 + 0.55 * (1 - amp)) * (1 - m.fear * 0.75); M.open += (want - M.open) * Math.min(1, dt * 14); const o = M.open;
    for (let i = 0; i < 4; i++) p.turn('tail' + i, 0.05 * S(t * 1.1 - i * 0.8) - v * 0.05 + run * 0.05 - m.rest * 0.12 - m.fear * 0.1, 0, 0.05 * S(t * 0.9 - i * 0.7)); p.turn('hub', m.rest * 0.3 - (pit - v * 0.2 + run * 0.2) * 0.85, 0, 0);
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * PI * 2, k = mix(-0.42, 0.72, o) + m.rest * 0.4 + 0.05 * S(t * 2.3 + i * 1.7) - v * 0.3 * o + 0.1 * m.show * S(t * 5 + i * 1.26); p.turn('pl' + i, S(a) * k, 0, -C(a) * k); }
  }
};
