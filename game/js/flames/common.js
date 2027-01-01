// Light that several flames draw with. All places are relative to the eye (fx.c).
// The effects of quell.js turn every colour into fire: right for the traveller's own light, wrong for a flame that is green or blue. halo() and pure() keep the colour.
import { TAU, clamp, sat, mix, sub, mul, mad, cross, len, anyPerp } from '../math.js';
import { sight } from '../guide.js';

// A soft round light of radius r in its true colour.
export const halo = (fx, p, r, col, a) => fx.glow(p[0], p[1], p[2], r, 0, 0, col[0], col[1], col[2], a);
// The colour to hand to fx.pt so that a thread of kind 1 comes out as col.
export const pure = col => [col[0], Math.min(col[1] / 0.52, 5), Math.min(col[2] / 0.17, 7)];
// The same for a wide, faint strip: the dimmer it is the redder fire() makes it, so the colour depends on its strength a.
const FIRE = [[0.86, 0.13, 0.012], [1, 0.44, 0.07], [1, 0.86, 0.56]], step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const soft = (col, a) => { const x = a * 0.5, p = step(0, 0.5, x), q = step(0.55, 1.5, x); return col.map((v, i) => v / mix(mix(FIRE[0][i], FIRE[1][i], p), FIRE[2][i], q)); };
// A strand of light through the places P (from the eye) in its true colour. w, a: width and strength, numbers or functions of 0..1 along it.
export const strand = (fx, P, w, a, seed, col) => { const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[Math.min(n - 1, i + 1)], o = P[Math.max(0, i - 1)], x = q[0] - o[0], y = q[1] - o[1], z = q[2] - o[2], l = Math.hypot(x, y, z) || 1, e = i / (n - 1), b = typeof a === 'function' ? a(e) : a, c = soft(col, b); fx.pt(p[0], p[1], p[2], typeof w === 'function' ? w(e) : w, x / l, y / l, z / l, e, c[0], c[1], c[2], b, seed, 1, 1, i < n - 1 ? 1 : 0); } };
// Where a place far away is shown, from the eye: in its own direction, just over the curve of the world, and never farther than D metres.
export const yonder = (A, cam, p, D = 600) => { const s = sight(A.body, cam.pos, p), v = sub(s.p, cam.pos), l = len(v) || 1; return mul(v, Math.min(D, l) / l); };
const pale = (col, k) => col.map(v => mix(v, 1, k));

// A small living light at p, moving at v: a bright seed, a soft halo and a tail of light behind it. night 0..1: in the dark the eye opens, so the halo needs less.
export function bead(fx, p, v, k, beat, seed, col, dt = 0, night = fx.night || 0) {
  if (k < 0.01) return; const [x, y, z] = p, l = len(v), s = clamp(l, 0, 9), U = fx.up || [0, 1, 0], far = 1 + 0.03 * clamp(len(p) - 6, 0, 40), D = mix(1, 0.36, night), near = sat((len(p) - 0.8) / 2.5); // right before the eye it stays small
  halo(fx, p, mix(0.8, 0.62, night) * far * (0.9 + 0.1 * beat), col, 0.17 * k * beat * D * near); halo(fx, p, 0.24 * far, col, 0.8 * k * D); halo(fx, p, 0.085 * far, pale(col, 0.8), 3 * k * mix(1, 0.7, night));
  if (s > 0.4) for (let i = 1; i < 12; i++) { const e = i / 12, T = 0.3 * e, w = Math.sin(seed * 5 + e * 5 + fx.t * 7) * 0.09 * e; halo(fx, [x - v[0] * T + U[0] * w, y - v[1] * T + U[1] * w, z - v[2] * T + U[2] * w], 0.12 * far * (1 - 0.8 * e), col, 0.55 * k * (1 - e) * sat(s / 3) * D); }
  if (dt > 0 && Math.random() < dt * 2.5 * k) { const c = fx.c, j = () => (Math.random() - 0.5) * 0.5; fx.ember(x + c[0], y + c[1], z + c[2], j(), j(), j(), 0.014, 0.9 + Math.random(), 1); }
}

// A flame that waits to be taken: threads of light that wind upward round a bright heart.
export function flare(fx, p, up, col, k, t, dt, night) {
  if (k < 0.01) return; const x = anyPerp(up), y = cross(up, x), beat = 0.9 + 0.1 * Math.sin(t * 5.3) * Math.sin(t * 3.1), D = mix(1, 0.55, night), c1 = pure(col);
  halo(fx, p, 2 * k, col, 0.13 * k * D * D * beat); halo(fx, p, 0.9 * k, col, 0.36 * k * D * D * beat); halo(fx, mad(p, up, -0.12), 0.36 * k, pale(col, 0.6), 1.7 * k * beat);
  for (let j = 0; j < 7; j++) { const N = 18, H = 1.9 + 0.4 * Math.sin(t * 1.3 + j * 2), a0 = j / 7 * TAU + t * 1.1, m = j % 2 ? 0.62 : 1; for (let i = 0; i < N; i++) { const e = i / (N - 1), a = a0 + e * 3.1 + 0.3 * Math.sin(t * 2.2 + e * 6 + j), r = 0.44 * m * Math.sin(Math.PI * Math.min(1, e * 0.9 + 0.1)) * (1 - 0.5 * e), q = mad(mad(mad(p, x, Math.cos(a) * r), y, Math.sin(a) * r), up, (e - 0.36) * H * k); fx.pt(q[0], q[1], q[2], 0.075 * (1 - e) + 0.008, up[0], up[1], up[2], e, c1[0], c1[1], c1[2], 1.3 * k * D * Math.sin(Math.PI * Math.min(1, e + 0.06)), j * 1.7 + 0.3, 1, H, i < N - 1 ? 1 : 0); } }
  fx.lamp(p[0], p[1], p[2], 15, 6 * k * col[0] * beat, 6 * k * col[1] * beat, 6 * k * col[2] * beat); if (dt > 0 && Math.random() < dt * 9 * k) { const c = fx.c, j = () => Math.random() - 0.5; fx.ember(p[0] + c[0] + j() * 0.5, p[1] + c[1] + j() * 0.5, p[2] + c[2] + j() * 0.5, up[0] * 0.8 + j() * 0.4, up[1] * 0.8 + j() * 0.4, up[2] * 0.8 + j() * 0.4, 0.016, 1.2 + Math.random(), 1); }
}
