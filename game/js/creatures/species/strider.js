// Veil strider: a tall, slow grazer that carries a translucent sail and trails a ribbon tail.
import { R, PATTERN, BUMP, PULSE, mix, mix3, ss, mul, norm } from '../kit.js';
const S = Math.sin, C = Math.cos;
export default {
  id: 'strider', name: 'Veil strider', kind: 'walker', height: 3.6, headSize: 0.62, head: 'head', size: [0.85, 1.15], young: 0.45, herd: [3, 7], walk: 1.3, run: 8.5, voice: 'flute', studioPal: 'verdant', biomes: ['verdant', 'archipelago', 'lumen'],
  gait: { stride: 2.3, duty: 0.66, lift: 0.34, runDuty: 0.4, runSpeed: 7, bounce: 0.035 },
  build(k, r, P) {
    k.res = 0.032; const warm = P.leaf[2], deep = P.leaf[1], hide = mix3(P.sand, P.rock[1], 0.35), dark = mul(mix3(P.rock[0], deep, 0.25), 0.55), glow = P.glow || mix3(P.leaf[2], [0.5, 1, 0.9], 0.6);
    k.skin(R.BODY, { a: hide, b: dark, c: mix3(P.sand, [1, 1, 1], 0.4), pattern: PATTERN.ROSETTES, scale: 5.5, sharp: 0.55, dorsal: 0.7, rough: 0.62, bump: BUMP.WRINKLES, bumpScale: 22, bumpAmt: 0.35, counter: 0.7, glow, glowAmt: 5, pulse: PULSE.WAVE, pulseSpeed: 0.35, pulseFreq: 2 });
    k.skin(R.FIN, { a: mix3(warm, [1, 0.95, 0.8], 0.25), b: deep, c: mix3(warm, [1, 1, 1], 0.5), pattern: PATTERN.VEINS, scale: 9, sharp: 0.6, rough: 0.45, thin: 0.95, glow, glowAmt: 3.5, pulse: PULSE.WAVE, pulseSpeed: 0.5, pulseFreq: 1.5, irid: 0.15 });
    k.skin(R.HORN, { a: mul(dark, 0.7), b: mul(dark, 0.4), c: hide, rough: 0.35 }).skin(R.EYE, { a: mix3(warm, [1, 0.8, 0.3], 0.5), b: mul(deep, 0.5), c: [0.9, 0.88, 0.8], glow, glowAmt: 0.6, pattern: 1 });
    // spine: chest is the root
    const root = k.bone('body', null, [0, 2.12, 0.05]), hip = k.bone('hip', root, [0, 2.1, 0.75]), chest = k.bone('chest', root, [0, 2.16, -0.55]);
    const np = [[0, 2.28, -0.85], [0, 2.62, -1.16], [0, 3.0, -1.32], [0, 3.34, -1.42], [0, 3.55, -1.62]], neck = k.spine('neck', chest, np), head = k.bone('head', neck[3], [0, 3.55, -1.62]), jaw = k.bone('jaw', head, [0, 3.47, -1.72]);
    const tp = [[0, 2.12, 1.15], [0, 2.05, 1.6], [0, 1.95, 2.1], [0, 1.86, 2.65], [0, 1.8, 3.2]], tail = k.spine('tail', hip, tp);
    // body: deep chest, tucked waist
    k.flesh.cone([0, 2.08, -0.62], [0, 2.14, 0.1], 0.43, 0.37, { bone: [chest, root], s: [0.25, 0.45], k: 0.3, sq: [0.8, 1.08, 1] }).cone([0, 2.14, 0.1], [0, 2.12, 0.85], 0.35, 0.36, { bone: [root, hip], s: [0.45, 0.7], k: 0.3, sq: [0.82, 1.02, 1] }).ball([0, 2.02, -0.6], [0.3, 0.44, 0.42], { bone: chest, k: 0.25, s: [0.25, 0.25] });
    k.flow(neck, np, [0.29, 0.2, 0.155, 0.13, 0.125], { s: [0.24, 0.05], k: 0.2, sq: [0.86, 1, 1] }).flow(tail, tp, [0.24, 0.12, 0.07, 0.045, 0.02], { s: [0.7, 1], k: 0.18 });
    // head: long, gentle, with a swept brow
    k.flesh.ball([0, 3.58, -1.7], [0.135, 0.15, 0.2], { bone: head, k: 0.1, s: [0.05, 0.05] }).cone([0, 3.54, -1.82], [0, 3.41, -2.22], 0.115, 0.062, { bone: head, k: 0.09, s: [0.04, 0], sq: [0.9, 1, 1] }).cone([0, 3.44, -1.8], [0, 3.355, -2.15], 0.06, 0.036, { bone: jaw, k: 0.03, s: [0.04, 0] }).cone([0, 3.68, -1.72], [0, 3.6, -2.0], 0.05, 0.02, { bone: head, k: 0.09 });
    k.mirror(s => { k.flesh.ball([s * 0.115, 3.605, -1.79], [0.05, 0.06, 0.07], { bone: head, k: 0.06 }).cutBall([s * 0.03, 3.43, -2.24], [0.012, 0.016, 0.024], 0.012); k.eye([s * 0.118, 3.602, -1.8], 0.058, [s, 0.08, -0.42], head); });
    // sweeping antler-reeds
    k.mirror((s, n) => { const e = [k.bone('reed' + n + 0, head, [s * 0.07, 3.7, -1.62]), 0]; e[1] = k.bone('reed' + n + 1, e[0], [s * 0.2, 4.02, -1.42]); k.tube([[s * 0.07, 3.68, -1.64], [s * 0.15, 3.9, -1.55], [s * 0.27, 4.2, -1.3], [s * 0.3, 4.5, -0.95]], [0.032, 0.022, 0.015, 0.008], { bones: e, region: R.HORN, ridges: 14, ridgeDepth: 0.18 }); for (let i = 0; i < 3; i++) { const t = 0.45 + i * 0.22; k.bead([s * mix(0.16, 0.3, t), mix(3.8, 4.5, t), mix(-1.6, -0.95, t)], 0.026 - i * 0.004, e[1]); } k.chain(e, [s * 0.3, 4.5, -0.95], { stiff: 0.5, grav: 0.5 }); });
    // sail along the back
    const line = t => [0, t < 0.35 ? mix(3.32, 2.5, t / 0.35) : mix(2.5, 2.42, (t - 0.35) / 0.65), mix(-1.3, 1.25, Math.pow(t, 0.85))], sailB = [neck[2], neck[1], chest, root, hip]; const sb = [0, 1, 2, 3].map(i => { const t = 0.16 + i * 0.23, p = line(t); return k.bone('sail' + i, [neck[1], chest, root, hip][i], p); });
    k.sheet(44, 12, (u, v) => { const p = line(u), h = 1.15 * Math.pow(S(Math.PI * Math.min(1, 0.05 + u * 0.95)), 0.8) * (0.86 + 0.14 * Math.abs(C(u * Math.PI * 9))), f = u * 4 - 0.64, i = Math.max(0, Math.min(3, Math.floor(f + 0.5))), base = [sailB[Math.min(4, Math.floor(u * 5))], 1 - v]; const a = Math.max(0, Math.min(2.999, f)), i0 = Math.floor(a), q = a - i0; return { p: [0.02 * S(u * 40) * v, p[1] - 0.1 + h * v, p[2] + v * v * 0.45], w: [base, [sb[i0], v * (1 - q)], [sb[Math.min(3, i0 + 1)], v * q]], s: v, glow: ss(0.7, 1, v) * 0.9 }; });
    sb.forEach((b, i) => { const p = line(0.16 + i * 0.23); k.chain([b], [0, p[1] + 1, p[2] + 0.35], { stiff: 0.35, wind: 1.2, grav: 0 }); });
    // ribbon fins on the tail
    k.mirror(s => k.sheet(24, 5, (u, v) => { const z = mix(1.7, 3.5, u), y = mix(2.03, 1.78, u); return { p: [s * v * 0.34 * Math.pow(S(Math.PI * (0.06 + 0.9 * u)), 0.7), y + 0.05 * v, z + v * 0.25], w: k.along(tail, 0.2 + 0.8 * u), s: v, glow: v * v * 0.8 }; })); k.chain(tail, [0, 1.8, 3.2], { stiff: 0.1, grav: 1.5, drag: 0.08 });
    // legs
    k.mirror((s, n) => {
      const F = [[s * 0.24, 2.02, -0.62], [s * 0.3, 1.12, -0.52], [s * 0.3, 0.2, -0.62]], B = [[s * 0.22, 2.02, 0.78], [s * 0.3, 1.18, 0.62], [s * 0.3, 0.2, 0.92]];
      [[F, 'F', chest, n === 'L' ? 0 : 0.5, [0, 0, 1]], [B, 'B', hip, n === 'L' ? 0.75 : 0.25, [0, 0, -1]]].forEach(([p, q, par, ph, pole]) => {
        const u = k.bone('up' + q + n, par, p[0]), l = k.bone('lo' + q + n, u, p[1]), f = k.bone('ft' + q + n, l, p[2]), back = q === 'B';
        k.flesh.cone([p[0][0] * 0.8, p[0][1], p[0][2]], [mix(p[0][0], p[1][0], 0.55), mix(p[0][1], p[1][1], 0.55), mix(p[0][2], p[1][2], 0.55)], back ? 0.26 : 0.22, 0.125, { bone: u, k: 0.16, s: [0.5, 0.6] }).cone([mix(p[0][0], p[1][0], 0.5), mix(p[0][1], p[1][1], 0.5), mix(p[0][2], p[1][2], 0.5)], p[1], 0.13, 0.085, { bone: u, k: 0.08, s: [0.6, 0.75] }).ball(p[1], [0.085, 0.095, 0.095], { bone: l, k: 0.05, s: [0.75, 0.75] }).cone(p[1], [p[2][0], mix(p[1][1], p[2][1], 0.5), mix(p[1][2], p[2][2], 0.5) + 0.03], 0.082, 0.056, { bone: l, k: 0.05, s: [0.75, 0.9] }).cone([p[2][0], mix(p[1][1], p[2][1], 0.5), mix(p[1][2], p[2][2], 0.5) + 0.03], p[2], 0.056, 0.05, { bone: l, k: 0.05, s: [0.9, 1] });
        for (const x of [-0.09, 0, 0.09]) k.flesh.cone([p[2][0], 0.17, p[2][2]], [p[2][0] + x, 0.045, p[2][2] - 0.17 + Math.abs(x) * 0.5], 0.05, 0.042, { bone: f, region: R.HORN, k: 0.035, s: [1, 1] }); k.flesh.cone([p[2][0], 0.17, p[2][2]], [p[2][0], 0.04, p[2][2] + 0.09], 0.045, 0.035, { bone: f, region: R.HORN, k: 0.035, s: [1, 1] });
        k.leg({ upper: u, lower: l, foot: f, tip: [p[2][0], 0, p[2][2]], pole, phase: ph, runPhase: back ? (n === 'L' ? 0.55 : 0.65) : (n === 'L' ? 0 : 0.12) });
      });
    });
  },
  pose(p, c) {
    const m = c.m, t = c.t, br = S(t * 1.25 + c.seed * 9), w = c.gait.sway, run = c.gait.run; p.turn('body', 0.01 * br, 0, 0.02 * w); p.move('body', 0, 0.012 * br - m.rest * 1.32, 0); p.turn('chest', 0, 0.05 * w, 0); p.turn('hip', 0, -0.06 * w, 0);
    const low = Math.max(m.feed, m.rest * 0.6), nod = 0.05 * S(c.phase * 12.566) * (1 + run); p.gaze(['neck0', 'neck1', 'neck2', 'neck3'], c.look[0] * 0.75 + 0.05 * S(t * 0.31), c.look[1] * 0.5 - low * 2.15 + m.alert * 0.35 + m.call * 0.5 - run * 0.55 + nod); p.turn('head', c.look[1] * 0.5 + low * 1.05 - m.call * 0.1 + run * 0.45 - nod, c.look[0] * 0.25, 0); p.turn('jaw', -m.call * (0.25 + 0.12 * S(t * 7)) - m.feed * 0.12 * (0.5 + 0.5 * S(t * 6)));
    for (let i = 0; i < 4; i++) { p.turn('sail' + i, 0, 0, 0.07 * S(t * 0.9 - i * 0.7) + m.show * 0.2 * S(t * 2.4 - i * 0.9)); p.turn('tail' + i, 0.05 * S(t * 0.7 - i * 0.6) + run * 0.08, 0.1 * S(t * 0.8 - i * 0.7) - 0.08 * w, 0); }
  }
};
