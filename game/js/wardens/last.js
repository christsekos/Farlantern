// The last warden. It has no shape of its own: a tall figure of dark glass and cold mist that wears seven borrowed ones, one from each kind of world.
// Every flame given back takes one of them away, and it gets smaller, until something hardly taller than the traveller is left. The fight itself is in course.js.
// Places here are parts of its height: x to its right, y up, z ahead.
import { COMMON, level, tang, slam } from './common.js';
import { halo, strand } from '../flames/common.js';
import { FLAMES, KINDS } from '../flames/index.js';
import { TAU, clamp, sat, ss, mix, add, sub, mul, mad, dot, cross, len, norm, anyPerp, rotAxis, rng, hash } from '../math.js';
const { sin, cos, max, min, PI, hypot, random } = Math;

const EACH = 11, CORE = 128 - 7 * EACH; // shards
// The borrowed shapes: f(i of EACH, a b c random, t) -> place, long axis, flat side, length, width, thickness
const WEAR = {
  // ribs that arch up out of the ground round it
  verdant(i, a, b, c, t) { const s = i % 2 ? 1 : -1, n = (i >> 1) + 0.5, q = s * (0.5 + n * 0.42), u = (i % 3) / 2; return [sin(q) * (0.3 + 0.08 * u), 0.1 + 0.2 * u, cos(q) * (0.3 + 0.08 * u) - 0.05, sin(q) * (0.5 - 0.9 * u), 1, cos(q) * (0.5 - 0.9 * u), cos(q), 0, -sin(q), 0.32 + 0.08 * a, 0.045, 0.02]; },
  // tall spikes on its back
  glacial(i, a, b, c, t) { const q = (i / (EACH - 1) - 0.5) * 2.1, h = 1 - Math.abs(q) * 0.45; return [sin(q) * 0.17, 0.72 + 0.14 * h, -0.12 - 0.05 * a, sin(q) * 0.75, 1.1 * h, -0.5, cos(q), 0, -sin(q), 0.34 * h + 0.1 * b, 0.05, 0.03]; },
  // a shell behind it, like a wave about to break
  archipelago(i, a, b, c, t) { const q = (i / (EACH - 1) - 0.5) * 2.9, br = 0.03 * sin(t * 0.8 + i * 0.5); return [sin(q) * 0.3, 0.52 + cos(q) * 0.24 + br, -0.2 + 0.1 * cos(q), sin(q), 0.9 * cos(q) + 0.25, 0.35, 0, 0.2, 1, 0.3, 0.11, 0.015]; },
  // fins that cut the ground round its feet
  dune(i, a, b, c, t) { const q = i / EACH * TAU + t * 0.25; return [sin(q) * 0.34, 0.05 + 0.03 * sin(t * 1.3 + i), cos(q) * 0.34, cos(q), 0.35, -sin(q), sin(q), 0.3, cos(q), 0.24, 0.085, 0.015]; },
  // a bell over its head
  lumen(i, a, b, c, t) { const q = i / EACH * TAU + t * 0.1, br = 0.02 * sin(t * 1.5); return [sin(q) * (0.19 + br), 1.06 - br, cos(q) * (0.19 + br), sin(q) * 0.9, -0.62, cos(q) * 0.9, sin(q) * 0.5, 0.8, cos(q) * 0.5, 0.25, 0.1, 0.012]; },
  // broken blocks that go round it and touch nothing
  barren(i, a, b, c, t) { const q = i * 2.4 + t * (0.18 + 0.05 * (i % 3)), y = 0.25 + 0.65 * ((i * 0.37) % 1); return [sin(q) * 0.42, y + 0.02 * sin(t + i), cos(q) * 0.42, sin(i), cos(i * 1.7), 0.5, cos(q), 0.2, -sin(q), 0.13 + 0.05 * a, 0.09, 0.06]; },
  // horns, and tongues that hang from its shoulders
  ember(i, a, b, c, t) { if (i < 4) { const s = i % 2 ? 1 : -1, u = i >> 1; return [s * (0.1 + 0.1 * u), 1.0 + 0.1 * u, 0.02 + 0.07 * u, s * (1 - 0.7 * u), 0.45 + 0.7 * u, 0.35, 0, 0.3, 1, 0.19, 0.045 - 0.015 * u, 0.03]; } const q = (i - 4) / (EACH - 4) * TAU + 0.3; return [sin(q) * 0.22, 0.6 + 0.02 * sin(t * 2 + i), cos(q) * 0.17, sin(q) * 0.2, -1, cos(q) * 0.2, sin(q), 0, cos(q), 0.26, 0.05, 0.015]; }
};
const SPOT = { verdant: [0, 0.14, 0], glacial: [0, 0.86, -0.15], archipelago: [0, 0.68, -0.2], dune: [0, 0.06, 0], lumen: [0, 1.05, 0], barren: [0, 0.5, 0], ember: [0, 0.98, 0.05] };

class Last {
  constructor(st) { const r = rng(hash(st.seed * 31 + 5, 77)); this.r = r; this.gone = {}; this.low = 0; this.curl = 0; this.mist = Array.from({ length: 16 }, () => [r(), r(), r(), r()]); }
  draw(Q, st, it, s0, dt) {
    const fx = Q.fx, t = st.t, { rn } = st, s = it.size || 12, D = (st.D = it.dissolve || 0), w = ss(0, 1, it.wind || 0), k = it.strike || 0, born = ss(0, 1.8, st.age), given = it.given, mv = it.move, B = Q.B, O = Q.O; st.sg = it.stage || 0;
    const diving = mv === 'dune' && (it.state === 'wind' || it.state === 'lunge' && k < 0.12); this.low += ((it.state === 'sunk' ? 1 : diving ? 0.96 * ss(0, 0.3, it.wind || 0) : it.state === 'stun' ? 0.25 : 0) - this.low) * (1 - Math.exp(-dt * (it.state === 'lunge' ? 14 : 4))); this.curl += ((it.state === 'still' ? 1 : 0) - this.curl) * (1 - Math.exp(-dt * 1.6)); this.arm = mix(this.arm || 0, max(w, k > 0 ? 1 - k : 0), 1 - Math.exp(-dt * 8)); const low = this.low, curl = this.curl, lean = 0.16 * w - 0.34 * (k > 0 ? sin(PI * min(1, k * 1.2)) : 0), dim = it.fill || 0, out = (x, y, z, c) => B[c] * x + B[3 + c] * y + B[6 + c] * z;
    const put = (i, p, cold, dis, om = 9, lift = 1) => { // everything it is made of sinks, leans and curls together
      let [x, y, z, dx, dy, dz, nx, ny, nz, L, W, T] = p; const e = rn[i * 4], f = rn[i * 4 + 1]; z -= lean * y * y; if (low > 0.01) { const r = 1 + 0.9 * low, a = low * (0.4 + e); x = (x * cos(a) + z * sin(a)) * r; z = (z * cos(a) - x * sin(a) * 0.5) * r; y = mix(y, 0.03 + 0.05 * f, low); dy = mix(dy, 0.1, low); L *= 1 - 0.35 * low; }
      if (curl > 0.01) { const a = e * TAU + f * 2, v = 2 * rn[i * 4 + 2] - 1, q = Math.sqrt(1 - v * v), R = 0.16 + 0.05 * f, br = 1 + 0.03 * sin(t * 1.3), X = cos(a) * q * R * 1.5 * br, Y = 0.13 + v * R * 0.75 * br, Z = sin(a) * q * R * br; x = mix(x, X, curl); y = mix(y, Math.max(0.02, Y), curl); z = mix(z, Z, curl); dx = mix(dx, -sin(a), curl); dy = mix(dy, 0.25 * v, curl); dz = mix(dz, cos(a), curl); nx = mix(nx, cos(a) * q, curl); ny = mix(ny, v, curl); nz = mix(nz, sin(a) * q, curl); L = mix(L, 0.17 + 0.06 * f, curl); W = mix(W, 0.07, curl); T = mix(T, 0.02, curl); dis = max(dis, dim * 0.62 - e * 0.3); }
      const l = 1 / (hypot(dx, dy, dz) || 1); Q.shard(st, i, s, dt, x, (y * born - (1 - born) * 0.1) * lift, z, dx * l, dy * l, dz * l, nx, ny, nz, L, W, T, cold, sat(max(dis, D * 1.6 - e * 0.6)), om); };
    // itself: a robe of long blades, a mantle, a narrow head with nothing in it
    for (let i = 0; i < CORE; i++) {
      const a = rn[i * 4], b = rn[i * 4 + 1], c = rn[i * 4 + 2]; if (i < 26) { const q = i / 26 * TAU * 2.0 + 0.08 * sin(t * 0.7 + i), inn = i % 2, r0 = inn ? 0.13 : 0.19, y1 = inn ? 0.84 : 0.66 + 0.1 * a, x0 = sin(q) * (r0 + 0.02 * sin(t * 1.1 + i * 1.7)), z0 = cos(q) * r0, x1 = sin(q + 0.35) * 0.07, z1 = cos(q + 0.35) * 0.05; put(i, [(x0 + x1) / 2, y1 / 2, (z0 + z1) / 2, x1 - x0, y1, z1 - z0, sin(q), 0.15, cos(q), y1 * 1.04, 0.075 + 0.02 * b, 0.018], 0.14 + 0.3 * w, 0, 7); }
      else if (i < 40) { const n = i - 26, sd = n % 2 ? 1 : -1, u = (n >> 1) / 6, up = this.arm * (0.25 + 0.35 * u), reach = 0.1 + 0.24 * u; put(i, [sd * reach, 0.8 - 0.22 * u * u + up * 0.55, 0.05 * u + 0.12 * up, sd * 0.9, -0.75 + 1.9 * up, 0.25, 0, 0.5, 1, 0.22 - 0.04 * u, 0.055, 0.016], 0.2 + 0.5 * w, 0, 8); }
      else if (i < 46) { const q = (i - 40) / 6 * TAU; put(i, [sin(q) * 0.035, 0.93, 0.02 + cos(q) * 0.035, sin(q) * 0.15, 1, cos(q) * 0.1, sin(q), 0, cos(q), 0.17, 0.045, 0.012], 0.25, 0, 10); }
      else { const u = (a + t * 0.05 * (0.5 + b)) % 1, q = i * 2.4 + t * 0.3; put(i, [sin(q) * (0.2 + 0.25 * c), u, cos(q) * (0.2 + 0.25 * c), sin(i + t), cos(i * 2 + t), 0.4, 1, 0, 0.3, 0.05 * sin(PI * u), 0.02, 0.01], 0.3, 0, 5); }
    }
    // what it has borrowed
    KINDS.forEach((kind, j) => {
      const F = WEAR[kind], off = given && given.has(kind), g = this.gone[kind] = clamp((this.gone[kind] ?? (off ? 1 : 0)) + (off ? dt / 1.7 : -1), 0, 1); if (g >= 1) return; const mine = mv === kind ? max(w, k > 0 ? 1 - k : 0) : 0, big = 1 + 0.22 * mine + 1.8 * g * g, col = FLAMES[kind].col, hide = ss(0.35, 1, curl); if (hide >= 1) return;
      for (let i = 0; i < EACH; i++) { const n = CORE + j * EACH + i, q = n * 4, p = F(i, rn[q], rn[q + 1], rn[q + 2], t); if (g > 0) { p[1] += g * g * (0.5 * rn[q + 3] + 0.1); p[3] += g * 2 * (rn[q] - 0.5); } p[0] *= big; p[2] *= big; put(n, p, 0.16 + 0.7 * mine, max(sat(g * 1.5 - 0.5 * rn[q + 1]), hide), 8); }
      const [x, y, z] = SPOT[kind], yy = mix(y, 0.05, low), X = O[0] + out(x, yy, z, 0) * s, Y = O[1] + out(x, yy, z, 1) * s, Z = O[2] + out(x, yy, z, 2) * s, a = (1 - g) * born * (1 - D) * (1 - hide); halo(fx, [X, Y, Z], s * (0.2 + 0.14 * mine + 0.3 * g), col, a * (0.05 + 0.03 * sin(t * 1.1 + j) + 0.34 * mine + 0.3 * g * (1 - g) * 4));
      if (mine > 0.05) { const N = 20, R = s * (0.24 + 0.06 * sin(t * 3)), P = Array.from({ length: N }, (_, i) => { const b = i / (N - 1) * TAU + t * 1.2, u = [sin(b) * R, 0.3 * R * sin(b * 2 + t * 2), cos(b) * R]; return [X + out(...u, 0), Y + out(...u, 1), Z + out(...u, 2)]; }); strand(fx, P, 0.05 + 0.012 * s, 1.1 * mine, j + 0.5, col); } });
    // cold mist, and the spark that is all it has
    const live = (1 - ss(0.3, 1, D)) * born, n = Q.fx.R.q && Q.fx.R.q.fauna < 1 ? 9 : 16; for (let i = 0; i < n; i++) { const [a, b, c, d] = this.mist[i], u = (a + t * (0.03 + 0.03 * b)) % 1, q = i * 2.4 + t * 0.12, r = mix(0.2 + 0.2 * b + 0.3 * u, 0.16 + 0.12 * b, curl) * (1 + 0.5 * low), y = mix(0.02 + 0.4 * u * u * c, 0.05, max(low, curl)), x = sin(q) * r, z = cos(q) * r, X = O[0] + out(x, y, z, 0) * s, Y = O[1] + out(x, y, z, 1) * s, Z = O[2] + out(x, y, z, 2) * s, lx = (st.sx ?? X) - X, ly = (st.sy ?? Y) - Y, lz = (st.sz ?? Z) - Z, l2 = lx * lx + ly * ly + lz * lz, g = 0.5 / (l2 * 0.14 + 1) / Math.sqrt(l2 + 0.01); fx.cloud(X, Y, Z, s * (0.07 + 0.09 * u) + 0.25, 0.2 + 0.5 * u, d * 9 + i, 0.5 * live * sin(PI * u) * (1 - 0.6 * dim), 0, lx * g, ly * g, lz * g, i + t * 0.1); }
    fx.patch(O[0], O[1], O[2], s * 0.55 + 1, 0.2, 0, 0.1, 0.5 * live, st.up, 0); const e = mix(mix(0.92, 0.1, low), 0.14, curl), warm = dim; Q.spark(st, it, s, 0, e, 0.03, mix(0.1 * s + 0.5, 0.55, curl) * (1 + 0.5 * w), sat(w * 0.7), D, 8 + s); if (curl > 0.5) { const X = O[0] + out(0, 0.14, 0, 0) * s, Y = O[1] + out(0, 0.14, 0, 1) * s, Z = O[2] + out(0, 0.14, 0, 2) * s, b = 0.85 + 0.15 * sin(t * 1.3); { const c = [1, mix(0.8, 0.74, warm), mix(0.9, 0.42, warm)]; for (let i = 0; i < 4; i++) halo(fx, [X + st.up[0] * 0.12 * i, Y + st.up[1] * 0.12 * i, Z + st.up[2] * 0.12 * i], 0.3 * 1.75 ** i, c, (0.16 + 1.7 * warm) * 0.34 ** i * b * curl); } if (warm > 0.02) fx.lamp(X, Y + 0.2, Z, 16, 16 * warm, 11 * warm, 5.5 * warm); }
  }
}

/* ---------- its blows: each has only the sign of the world it was borrowed from ---------- */
const edge = (A, p, dir, up, a, b, w) => { const s = norm(cross(up, dir)); return [[a, -w], [b, -w], [b, w], [a, w]].flatMap(([x, y], i, Q) => { const [X, Y] = Q[(i + 1) % 4], n = i % 2 ? 3 : 14; return Array.from({ length: n }, (_, j) => { const e = j / n; return mad(A.ground(mad(mad(p, dir, mix(x, X, e)), s, mix(y, Y, e))), up, 0.05); }); }); };
// A strip of ground from a to b metres ahead, w to each side. v: how fast the blow runs along it; 0: all at once.
const strip = (A, e, to, o) => A.zones.push({ p: [...e.pos], r: o.w, dir: to, t: 0, T: e.windT, by: e, n: o.n, a: o.a, b: o.b, w: o.w, v: o.v || 0, col: o.col, trace: (A, z, up) => { const R = edge(A, z.p, z.dir, up, z.a, z.b, z.w); return [...R, R[0]]; },
  step(A, z, h) { const was = z.t; z.t += h; if (z.t < z.T) return false; const s0 = z.v ? z.a + Math.max(0, was - z.T) * z.v : z.a, s1 = z.v ? z.a + (z.t - z.T) * z.v : z.b; if (was < z.T) A.say('slam', { pos: mad(z.p, z.dir, z.v ? z.a : (z.a + z.b) / 2), r: 4 }); z.s = s1; if (!z.hit) { const m = A.me, v = tang(sub(m.foot, z.p), m.up), x = dot(v, z.dir), y = len(mad(v, z.dir, -x)); if (x > s0 - 0.8 && x < Math.min(s1, z.b) + 0.4 && y < z.w + 0.15 && m.off < 2.6) { z.hit = true; A.land(z.by, z.n); } } return !z.v || s1 > z.b; },
  paint(look, z, k) { const fx = look.fx, c = fx.c, q = ss(0, 0.2, k), P = z.ring.map(p => sub(p, c)), col = z.col; strand(fx, P, 0.1 + 0.06 * k, q * (0.9 + 1.2 * k * k), 1.1, col); const N = 9; for (let i = 0; i < N; i++) { const x = mix(z.a, z.b, (i + 0.5) / N), p = sub(mad(z.p, z.dir, x), c), hot = z.s === undefined ? 0 : Math.exp(-(((x - z.s) * 0.45) ** 2)); fx.patch(p[0], p[1], p[2], z.w * 1.5, col[0], col[1], col[2], q * (0.35 + 1.3 * k * k + 6 * hot), z.up, 2 + i); if (hot > 0.3) { const u = z.up, e = () => (random() - 0.5) * 3; fx.ember(p[0] + c[0] + e() * z.w * 0.3, p[1] + c[1], p[2] + c[2] + e() * z.w * 0.3, u[0] * 6 + e(), u[1] * 6 + e(), u[2] * 6 + e(), 0.05, 0.7, 1); halo(fx, mad(p, u, 1.1), z.w * 0.9, col, 0.5 * hot); } } },
  escape: (pos, up, slack) => { const z = A.zones.find(z => z.by === e && z.w === o.w && z.escape); if (!z) return null; const v = tang(sub(pos, z.p), up), x = dot(v, z.dir), s = mad(v, z.dir, -x), y = len(s); if (x < z.a - 1.5 - slack || x > z.b + 1 || y > z.w + slack) return null; return { go: y > 0.05 ? mul(s, 1 / y) : norm(cross(up, z.dir)) }; } });
const tint = k => FLAMES[k].col.map(v => min(v, 1.2)), ring = (A, e, p, r, T, n, o = {}) => A.zones.push({ p: A.ground(p), r, t: 0, T, by: e, n, paint: hoop, col: [0.62, 0.7, 1], ...o });
// A round place on the black glass: a clear line of light, a second one that closes in on it, and for what falls a streak from above.
function hoop(look, z, k) {
  const fx = look.fx, c = fx.c, q = ss(0, 0.15, k), col = z.col, up = z.up, o = sub(z.p, c), P = z.ring.map(p => sub(p, c)); P.push(P[0]); strand(fx, P, 0.1 + 0.06 * k, q * (1.1 + 1.5 * k * k), z.r, col); strand(fx, P.map(p => mad(add(mul(o, 1 - k), mul(p, k)), up, 0.03)), 0.07, q * 0.9, z.r + 3, col); fx.patch(o[0], o[1], o[2], z.r * 1.15, col[0], col[1], col[2], q * (0.25 + 1.1 * k * k), up, 2 + z.r);
  if (z.fall) { const h = 26 * (1 - k) ** 1.3 + 0.3, a = mad(o, up, h); strand(fx, Array.from({ length: 7 }, (_, i) => mad(a, up, i * 0.7)), e => 0.22 * (1 - e) + 0.02, e => 2 * q * (1 - e), z.r + 6, col); halo(fx, a, 0.7, col, 1.1 * q); }
}
const toll = { from: 2, to: 30, v: 12.5 };
const moves = {
  verdant: { wind: 1.25, hint: 'Keep moving, out of the rings', start(A, e) { const m = A.me, x = tang(m.vel, m.up); for (let i = 0; i < 3; i++) ring(A, e, mad(m.foot, x, 0.35 * i), 2.5, e.windT + i * 0.42, 9, { col: tint('verdant') }); } },
  glacial: { wind: 1.2, hint: 'Step aside, out of its line', start(A, e, to) { strip(A, e, to, { a: 1, b: 34, w: 1.9, n: 12, col: tint('glacial') }); } },
  archipelago: { wind: 1.1, strike: 1.4, hint: 'A wave: get to its side, or turn it back', start(A, e, to) { strip(A, e, to, { a: 2, b: 30, w: 4.6, v: 20, n: 11, col: tint('archipelago') }); } },
  dune: { wind: 1.7, hint: 'It is under you: run', start(A, e) { const m = A.me; ring(A, e, m.foot, 3.9, e.windT, 12, { hunt: true, col: tint('dune') }); }, during(A, e, h) { const z = A.zones.find(z => z.by === e && z.hunt); if (z && z.T - z.t > 0.62) { const p = A.ground(add(z.p, mul(sub(A.me.foot, z.p), 1 - Math.exp(-5 * h)))); z.p = p; z.ring = null; } }, land(A, e) { const z = A.zones.find(z => z.by === e && z.hunt); if (z) { e.pos = [...z.p]; e.alt = A.W.surface(A.body, A.W.dir(A.body, z.p)); } } },
  lumen: { wind: 1.2, hint: 'Small lights fall: stand between them', start(A, e) { const m = A.me, n = A.setting === 'light' ? 5 : 8, x = anyPerp(m.up), y = cross(m.up, x), o = A.r() * TAU; for (let i = 0; i < n; i++) { const a = o + i * 2.4, r = i ? 1.6 + 1.05 * i : 0; ring(A, e, mad(mad(m.foot, x, cos(a) * r), y, sin(a) * r), 1.75, e.windT + i * 0.12, 7, { fall: true, col: tint('lumen') }); } } },
  barren: { wind: 1.5, over: 1, hint: 'Stand inside the small ring', start(A, e, to) { const m = A.me, p = A.ground(mad(m.foot, rotAxis(to, m.up, A.r.range(-1.4, 1.4)), -3.6)); A.zones.push({ p, r: 2.5, far: 15, t: 0, T: e.windT, by: e, n: 12,
    step(A, z, h) { z.t += h; if (z.t < z.T) return false; A.say('slam', { pos: [...z.p], r: 9 }); const v = tang(sub(A.me.foot, z.p), A.me.up), l = len(v); if (l > z.r && l < z.far && A.me.off < 2.4) A.land(z.by, z.n); return true; },
    paint(look, z, k) { const fx = look.fx, c = fx.c, q = ss(0, 0.2, k), up = z.up, x = anyPerp(up), y = cross(up, x), col = tint('barren'), P0 = z.ring.map(p => sub(p, c)); strand(fx, [...P0, P0[0]], 0.12, q * 2.2, 0.6, [0.7, 1, 0.8]); const R = mix(z.far, z.r + 0.6, k * k); for (const [r, a] of [[R, 1.6], [z.far, 0.7]]) strand(fx, Array.from({ length: 49 }, (_, i) => { const b = i / 48 * TAU; return sub(mad(mad(mad(z.p, x, cos(b) * r), y, sin(b) * r), up, 0.12), c); }), 0.2, q * a, 2.1, col); for (let i = 0; i < 12; i++) { const b = i / 12 * TAU + z.t, r = mix(5.5, 12, (i * 0.37) % 1), p = sub(mad(mad(z.p, x, cos(b) * r), y, sin(b) * r), c); fx.patch(p[0], p[1], p[2], 4, col[0], col[1], col[2], q * (0.3 + 1.2 * k * k), up, 3 + i); } },
    escape(pos, up, slack) { const v = tang(sub(this.p, pos), up), l = len(v); return l < this.r - 0.3 || l > this.far + slack ? null : { go: mul(v, 1 / l) }; } }); } },
  ember: { wind: 1.1, strike: 2.1, over: 1, hint: 'Jump over the ring that rolls out', start(A, e) { A.zones.push({ p: A.ground(e.pos), r: 3, t: 0, T: e.windT, by: e, n: 11, toll: true, s: toll.from,
    step(A, z, h) { z.t += h; if (z.t < z.T) return false; if (!z.rang) { z.rang = true; A.say('slam', { pos: [...z.p], r: 4, low: true }); } const s0 = z.s; z.s += toll.v * h; const m = A.me, l = len(tang(sub(m.foot, z.p), m.up)); if (!z.hit && l > s0 - 0.35 && l < z.s + 0.35 && m.off < 0.8) { z.hit = true; A.land(z.by, z.n); } return z.s > toll.to; },
    paint(look, z, k) { const fx = look.fx, c = fx.c, up = z.up, x = anyPerp(up), y = cross(up, x), col = tint('ember'), run = z.t >= z.T, hoop = (r, w, a, hi) => strand(fx, Array.from({ length: 61 }, (_, i) => { const b = i / 60 * TAU; return sub(mad(mad(mad(z.p, x, cos(b) * r), y, sin(b) * r), up, hi + 0.06 * sin(b * 9 + z.t * 8)), c); }), w, a, r % 7, col); if (!run) { hoop(mix(13, 2.6, k * k), 0.14, 1.3 * ss(0, 0.2, k), 0.1); return; } const f = ss(toll.to, toll.to - 6, z.s); hoop(z.s, 0.55, 1.5 * f, 0.35); hoop(z.s, 0.12, 3 * f, 0.6); hoop(z.s - 0.6, 0.3, 0.7 * f, 0.15); },
    escape(pos, up) { const l = len(tang(sub(pos, this.p), up)), T = this.T - this.t + Math.max(0, l - toll.from) / toll.v; this.due = T; return l > toll.to || this.s > l + 0.5 ? null : T < 0.24 && T > -0.1 ? { jump: true } : null; } }); } },
  slam: { ...slam, start(A, e, to) { const r = clamp(e.size * 0.36, 2.6, 6); ring(A, e, mad(e.pos, to, r + 0.4), r, e.windT, 12); } },
  // what is left when it has nothing borrowed any more
  dash: { wind: 0.95, strike: 0.62, hint: 'Step aside, or turn it back', start(A, e, to) { strip(A, e, to, { a: 0, b: 11, w: 1.25, v: 18, n: 9, col: [0.55, 0.7, 1] }); }, run(A, e, h) { e.vel = mul(e.dir, 17); } },
  cut: { wind: 0.85, strike: 0.35, hint: 'Step back out of the ring', start(A, e) { ring(A, e, e.pos, 3.5, e.windT, 8); } },
  snuff: { wind: 2.4, strike: 0.4, hint: 'It reaches for a lantern: strike it', start(A, e) { e.hpWas = e.hp; }, during(A, e, h) { const L = e.goal; if (!L || L.out > 0 || e.hp < e.hpWas - 0.35) { e.state = 'stun'; e.t = 0; e.stunT = 1.1; e.wind = 0; } }, land(A, e) { const L = e.goal; if (L) { L.out = 6.5; A.say('sound', { name: 'fall', gain: 0.5 }); } e.goal = null; } }
};
export const last = {
  ...COMMON, Look: Last, moves,
  pick(A, e, l) {
    const c = e.course; if (!c) return 'slam'; if (c.mode === 'two') { const lit = c.b.seven.filter(L => L.lit && L.out <= 0).sort((a, b) => len(sub(a.p, e.pos)) - len(sub(b.p, e.pos))); if (lit.length > 3 && A.r() < 0.3 && e.wasMove !== 'snuff') { e.goal = lit[0]; return (e.wasMove = 'snuff'); } if (l > 14) return null; return (e.wasMove = l < 3.6 && A.r() < 0.6 ? 'cut' : 'dash'); }
    const has = KINDS.filter(k => !e.given.has(k) && k !== e.wasMove && !(k === 'dune' && l < 4)); if (l < e.size * 0.36 + 5 && A.r() < 0.22 && e.wasMove !== 'slam') return (e.wasMove = 'slam'); if (l > 34) return null; return (e.wasMove = has.length ? A.r.pick(has) : KINDS.find(k => !e.given.has(k)) || 'slam');
  },
  tick(A, e, h) { e.callT = 99; if (e.state === 'rest' && e.course?.mode === 'two') e.t += h * 0.35; },
  move(A, e, h, want, to, l) {
    const c = e.course; if (!c) return want; if (e.state === 'wind' && e.move === 'snuff' && e.goal) { const v = tang(sub(e.goal.p, e.pos), e.up), d = len(v); return d > 2.4 ? mul(v, 9 / d) : [0, 0, 0]; } if (e.state === 'lunge' && e.move === 'dash') return mul(e.dir, 17); if (e.state !== 'circle') return [0, 0, 0];
    const small = c.mode === 'two', near = small ? 3.2 : e.size * 0.3 + 4.5, sp = small ? 5.4 : mix(3.4, 4.6, e.given.size / 7), home = tang(sub(c.H.p, e.pos), e.up), hd = len(home); let w = l > near ? mul(to, sp) : l < near - 1.5 ? mul(to, -1.6) : mul(cross(e.up, to), (e.side || 1) * sp * 0.4); if (hd > 26) w = add(w, mul(home, sp / hd)); return w;
  },
  away: e => e.state === 'sunk' || e.state === 'still' || e.move === 'dune' && e.state === 'wind' && e.wind > 0.15,
  size: e => ({ r: clamp((e.size || 12) * 0.2, 0.7, 3.4), h: (e.size || 12) * 1.05 }),
  skirt: e => (e.state === 'sunk' || e.state === 'still' && e.size > 3 || e.move === 'dune' && e.state === 'wind' ? 0 : clamp((e.size || 12) * 0.2, 0.55, 3.2)),
  eye: e => { const s = e.state === 'sunk' ? 3 : e.size || 12; return { r: clamp(s * 0.24, 0.8, 4), h: s, aim: clamp(s * 0.4, 1, 6), top: s * 0.85, mark: s * 1.12 + 0.8 }; }
};
