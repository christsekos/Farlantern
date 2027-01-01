// The waves of every sea, once for the eye (shaders.js) and once for the feet: swell() is the same height that waveH() draws.
// Fixed set of sea waves, worked out here so that the shader only sees numbers: swell to chop, all sharing one wind.
export const WAVES = Array.from({ length: 16 }, (_, i) => { const f = x => x - Math.floor(x), h = [1.7, 5.3, 9.1].map(k => f(Math.sin((i + 1) * 12.9898 * k + k * 78.233) * 43758.5453) * 2 - 1), W = [0.62, 0.28, -0.733].map((v, j) => v * (i % 4 === 3 ? -0.35 : 1.25) + h[j]), n = 13 * 1.43 ** i / Math.hypot(...W), k = W.map(v => (Math.floor(v * n + 0.5) || 1) * 2 * Math.PI / 1024), l = Math.hypot(...k); return { k, l, s: i < 7 ? 0.034 + 0.0045 * i : i < 11 ? 0.082 : 0.115, w: Math.sqrt(9.8 * l) * (0.8 + 0.2 * h[0]), p: i * 1.7 }; });
// Height of the water above its level at p (from the middle of the world) at time t. wind 0..1, deep: how deep it is there; close to the shore waves are small.
export function swell(p, t, wind, deep) {
  let g = 0; for (let i = 0; i < 6; i++) { const w = WAVES[i], k = w.k; g += (Math.exp(Math.sin(k[0] * p[0] + k[1] * p[1] + k[2] * p[2] + t * w.w + w.p) - 1) - 0.466) * 2.4 * w.s / w.l; }
  const x = Math.min(1, Math.max(0, deep / 2.6)); return g * (0.35 + 0.55 * wind) * (0.16 + 0.84 * x * x * (3 - 2 * x));
}
