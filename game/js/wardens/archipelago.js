// The warden of the archipelago worlds: black water that has stood up. A pool with a raised lip lies on the land, and out of its middle stands one
// upright column, smooth and full, with swellings that climb it and drops that leave its head: a splash that never ends. The cold spark hangs inside it.
// Broad clear sheets peel off it and fall back into the pool. The first shell gone, the column is thin and the sheets wind round it, a slow whirl from the pool to its head.
// The second gone, the column has parted into heavy drops that climb one over another, the largest with the spark in it.
// First its look, then its rules; index.js says how both are asked for. archipelago-water.js holds the mesh and the water.
// Local places are in metres: x to its right, y up, z ahead. Points of streams are kept along the world's axes, relative to the warden.
import { COMMON, tang, level } from './common.js';
import { LIMBS, POINTS, RINGS, AXIS, TALL, SPOKES, DROPS, REACH, Waters } from './archipelago-water.js';
import { rng, hash, clamp, sat, mix, ss, TAU, sub, mad, mul, dot, cross } from '../math.js';
const { sin, cos, abs, min, max, exp, log, pow, PI, hypot, random, sqrt, atan2 } = Math;

// The column at each stage: height of its trunk, thickness below and at the top, how much fuller it is round the spark and where, and how thick its head is.
const TRUNK = [{ H: 22, w: 1.62, tip: 0.3, belly: 0.14, at: 7, head: 0.4 }, { H: 18.4, w: 1.12, tip: 0.5, belly: 0.62, at: 10.4, head: 0.6 }, { H: 4.4, w: 1.05, tip: 0.6, belly: 0, at: 10.9, head: 0.5 }];
const HEART = 3; // radius of the drop that holds the spark in the end
// Four broad sheets. At first they peel off the column and fall into the pool, each from another height, never two alike: a pair would look like arms. az: direction (0 its right, a quarter turn ahead), y: where they leave it, out: how far off
// they come down, up: how steeply they rise first, r: thickness. At the second stage they wind round it: a: where they begin, turns, R and Y: how far from the middle and how high, at the beginning, half way and at the end.
// At the last they leap out of the pool and back into it, round the foot of the column. leap: how high.
export const SHEETS = [
  { az: 0.75, y: 13.4, out: 7, up: 5, r: 0.5, leap: 6.6, a: 0, turns: 1.1, R: [5.3, 4.3, 0.8], Y: [0.6, 3.4, 8.6] }, { az: 3.35, y: 4.4, out: 5.6, up: 8.5, r: 0.5, leap: 4.2, a: 2.2, turns: 1.2, R: [0.7, 5.4, 0.8], Y: [6.4, 9.4, 14] },
  { az: -1.9, y: 9, out: 6.4, up: 9.5, r: 0.46, leap: 5.4, a: 4.4, turns: 1, R: [0.7, 4, 0.5], Y: [11.8, 15, 18.8] }, { az: 1.75, y: 6.2, out: 5.4, up: 3.6, r: 0.4, leap: 3, a: 3.2, turns: 0.95, R: [4.9, 4.2, 0.8], Y: [0.5, 2.2, 5.4] }];
const FELL = SHEETS.length + 1; // the first of the two streams that attack
const LAST = POINTS - 3; // the last point of a curve that it really reaches
const RISING = 13, WEIGHT = 6.5; // drops 1 to 12 climb beside the column, the others are thrown and fall, slowly
const by = (a, s) => { const i = min(1, s | 0); return mix(a[i], a[i + 1], ss(0, 1, s - i)); };

/* ---------- its own attack, as both the look and the rules see it ---------- */
// An arm falls along a line, lies there for a moment, then is dragged sideways and drawn in. from: where the marks begin, outside the pool. w: half its width. ang: how far it is dragged.
export const FALL = { from: 10.4, len: 31, w: 1.5, wait: 0.3, ang: [0.95, 1.2, 1.05], drag: 1.55, lag: 0.18, back: 0.3, high: 1.2, dmg: [12, 9], again: 1.05, still: 13 };
const ease = k => k * k * (3 - 2 * k), late = (z, x) => FALL.lag * (x / z.len) ** 2;
export const bearing = (z, x, t = z.t) => z.ang * ease(sat((t - z.T - FALL.wait - late(z, x)) / (FALL.drag - FALL.lag))); // its angle from the line, x metres out
export const reach = z => z.len * (1 - FALL.back * ease(sat((z.t - z.T - FALL.wait) / FALL.drag))), over = z => z.T + FALL.wait + FALL.drag;

class Archipelago {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 11, 59))), k = st.seed % 97, tongue = (a, n, p, q) => pow(0.5 + 0.5 * sin(a * n + p), q); this.hold = this.kick = this.spin = this.sag = this.surge = this.dt = 0; this.mv = ''; this.side = 1; this.hit = 0; this.next = 0; this.lag = [0, 0, 0]; this.lap = 0; this.whip = -1; this.on = false;
    this.q = Array.from({ length: LIMBS }, () => new Float64Array(POINTS * 3)); this.new = new Uint8Array(LIMBS).fill(1); this.ph = Array.from({ length: LIMBS }, () => r()); this.arms = new Map(); this.turn = r.range(-0.12, 0.12);
    this.edge = Array.from({ length: SPOKES }, (_, i) => { const a = i / SPOKES * TAU; return 7.7 + 0.35 * sin(a * 2 + k) + 0.25 * sin(a * 5 + k * 0.6) + 1.1 * tongue(a, 3, k * 1.7, 5) + 0.6 * tongue(a, 4, k * 2.3, 7); }); // an uneven spill with a few tongues
    this.drops = Array.from({ length: DROPS }, (_, i) => i && i < RISING ? { up: true, k: r(), a: r() * TAU, s: r.range(0.1, 0.17) + 0.24 * pow(r(), 3), far: r(), v: r.range(0.045, 0.075), seed: r() } : { up: false, r: 0, p: [0, 0, 0], v: [0, 0, 0], pull: [0, 0, 0], seed: r() });
    this.gpu = { uS: new Float32Array(RINGS * 4), uAx: new Float32Array(AXIS * 4), uQ: new Float32Array(LIMBS * POINTS * 4), uW: new Float32Array(LIMBS * POINTS * 4), uRef: new Float32Array(LIMBS * 4), uTip: new Float32Array(LIMBS * 4), uRoot: new Float32Array(LIMBS * 4), uPool: new Float32Array(SPOKES * 4), uDrop: new Float32Array(DROPS * 4), uPull: new Float32Array(DROPS * 4), uHit: [0, 0, 0, 9], uYou: [0, 0, 0, 0], uO: [0, 0, 0], uBX: [1, 0, 0], uBY: [0, 1, 0], uBZ: [0, 0, 1], uSeeE: [0, 0, 1, 0], uSpark: [0, 0, 0, 0], uCool: 0, uBurn: 0, uClear: 1, uWear: 0, uDew: 0 };
  }
  // World direction of a local one, and back.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y + B[6] * z, B[1] * x + B[4] * y + B[7] * z, B[2] * x + B[5] * y + B[8] * z]; }
  inn(p) { const B = this.B; return [0, 3, 6].map(c => p[0] * B[c] + p[1] * B[c + 1] + p[2] * B[c + 2]); }
  // Point j of stream l: a local place it glides to (om: how eagerly), its radius, how flat, how cold, how clear.
  put(l, j, x, y, z, r, flat, cold, clear, om, dt) {
    const B = this.B, q = this.q[l], k = j * 3, e = this.new[l] ? 1 : 1 - exp(-om * dt), G = this.gpu, n = (l * POINTS + j) * 4; for (let c = 0; c < 3; c++) q[k + c] += (B[c] * x + B[3 + c] * y + B[6 + c] * z - q[k + c]) * e;
    G.uQ[n] = q[k]; G.uQ[n + 1] = q[k + 1]; G.uQ[n + 2] = q[k + 2]; G.uQ[n + 3] = max(r, 0); G.uW[n] = flat; G.uW[n + 1] = cold; G.uW[n + 3] = clear; if (j === POINTS - 1) this.new[l] = 0;
  }
  // The rest of a stream: length, the drop at its end, the neck above it, how worn it is, and where it leaves the column (null: nowhere).
  tie(l, far, drop, neck, worn, root, ref) {
    const G = this.gpu, q = this.q[l], k = l * 4, a = (POINTS >> 1) * 3, b = (POINTS - 1) * 3, U = this.B, x = q[b] - q[a], y = q[b + 1] - q[a + 1], z = q[b + 2] - q[a + 2]; for (let j = 0; j < POINTS; j++) G.uW[(l * POINTS + j) * 4 + 2] = (j - 1) / LAST * far;
    let r = [U[4] * z - U[5] * y, U[5] * x - U[3] * z, U[3] * y - U[4] * x], n = hypot(...r); if (ref || n < 0.4) { r = ref || this.out(0, 0, 1); n = hypot(...r); } for (let c = 0; c < 3; c++) G.uRef[k + c] = r[c] / n; G.uRef[k + 3] = worn; G.uTip[k] = drop; G.uTip[k + 1] = far; G.uTip[k + 2] = this.ph[l]; G.uTip[k + 3] = neck;
    const p = root ? this.out(...root) : [0, 0, 0]; G.uRoot[k] = p[0]; G.uRoot[k + 1] = p[1]; G.uRoot[k + 2] = p[2]; G.uRoot[k + 3] = root ? this.girth(root[1]) : 0;
  }
  none(l) { const G = this.gpu, n = l * POINTS * 4; for (let i = 3; i < POINTS * 4; i += 4) G.uQ[n + i] = 0; G.uRef[l * 4] = 1; G.uRef[l * 4 + 1] = G.uRef[l * 4 + 2] = 0; G.uRef[l * 4 + 3] = 1; G.uTip[l * 4] = 0; this.new[l] = 1; }

  // What an attack does to the body: hold brings it into the pose and lets go slowly, kick is the blow itself, spin how far a low sweep has come round.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; this.side = random() < 0.5 ? 1 : -1; } this.hold = max(this.hold, ss(0, 0.6, w)); this.spin = 0; } else if (k > 0) { this.hold = 1; this.spin = ss(0, 0.8, k); } else this.hold = max(0, this.hold - dt * 1.3);
    this.kick = k > 0 && k < 0.7 ? 1 : this.kick * exp(-2.2 * dt); this.sag += ((it.state === 'stun' ? 1 : 0) - this.sag) * (1 - exp(-3 * dt));
  }
  // Middle of the column at height y: it stands upright, sways a little, and hangs back when the warden walks.
  mid(y, o = [0, 0]) {
    const t = this.t, a = ss(1.5, 11, y) * (1 + 1.6 * this.sag), l = this.lag, g = pow(max(0, y) / 20, 1.4); o[0] = a * (0.42 * sin(y * 0.2 + t * 0.33) + 0.2 * sin(y * 0.11 - t * 0.21)) - l[0] * g; o[1] = a * (0.36 * cos(y * 0.18 + t * 0.29 + 1) + 0.2 * sin(y * 0.13 + t * 0.19)) - l[2] * g; return o;
  }

  // The outline of the column: its radius at every height. A trunk with swellings that climb it, joined softly with the heavy drops above it.
  shape(sg, born, burst, dt) {
    const t = this.t, T = k => by(TRUNK.map(q => q[k]), sg), tip = T('tip'), part = ss(0, 1, sg), rag = (this.rag = 1 - part), torn = ss(0, 1, sg - 1), on = m => (this.mv === m ? this.hold : 0), rain = on('rain'), slam = on('slam'), up = this.kick;
    const H = T('H') * mix(0.08, 1, born) * (1 + rain * (up > 0.5 ? 0.16 : -0.2 * (1 - up)) + mix(-0.05, 0.14 * (1 - up), rag) * slam - 0.12 * on('low') - 0.18 * this.sag + 0.05 * burst), w = T('w') * mix(0.4, 1, born) * (1 + rain * (up > 0.5 ? -0.16 : 0.22) + 0.12 * this.sag + 0.2 * burst), belly = T('belly') * born, at = T('at') * mix(min(1, H / T('H')), 1, torn), head = T('head'), base = mix(4.5, 4.1, part), D = [];
    // swellings leave the pool one after another and climb; quicker while it gathers for a blow
    this.lap += dt * (1.9 + 2.4 * slam * (1 - up) + 5 * rain * up); const lap = this.lap, gap = 4.3;
    // drops that part from the head and drift upward, smaller and smaller
    for (let i = 0; i < 3; i++) { const f = (t * mix(0.15, 0.085, torn) + i / 3) % 1, y0 = mix(H - 0.6, at + 1.6, torn), y1 = mix(H + mix(3.6, 5.2, part), 25.4, torn), r = mix(mix(0.4, 0.58, part), 2, torn) * (1 - 0.72 * f) * ss(0, 0.16, f) * (1 - ss(0.86, 1, f)); D.push([mix(y0, y1, pow(f, 0.85)), r * born * (1 - 0.7 * slam * (1 - torn)) * (1 + 0.3 * burst)]); }
    if (torn > 0) { D.push([at + 0.3 * sin(t * 0.7), HEART * torn * (1 + 0.035 * sin(t * 1.7) + 0.1 * burst - 0.12 * slam + 0.06 * this.sag)]); for (let i = 0; i < 2; i++) { const f = (t * 0.13 + i / 2) % 1; D.push([mix(2.6, at - 1.7, f), 1.5 * torn * ss(0, 0.2, f)]); } }
    this.H = H; this.heart = at; this.torn = torn; const K = 0.45; this.S = y => { // the square of the radius, below nothing where there is no water
      const cap = H - head, u = y > cap ? (y - cap) / head : 0, lift = ss(2.5, 6, y), n = Math.floor((y - lap) / gap), v = y / H, thick = mix(w, tip, pow(sat(v), mix(1.2, 1, part))), tear = rag * ss(0.55, 1, v) * born; let r = thick * (1 + lift * (0.44 * (1 - 0.8 * rag * ss(0.3, 0.7, v)) * (0.75 + 0.35 * sin(n * 2.4)) * exp(-(((y - lap - (n + 0.5) * gap) / 0.95) ** 2)) - 0.16)) + belly * exp(-(((y - at) / 2.6) ** 2)) * (1 - torn) + (base - w) * exp(-max(0, y - 1.25) * mix(2.1, 1.4, part));
      r = r * (1 + 0.78 * tear * sin((y - lap) * 1.9 + 1.5 * sin((y - lap) * 0.8))) - 0.17 * tear; let s = exp((r > 0 ? r * r * (1 - u * u) * (u > 1.6 ? 9 : 1) : r - 3 * u) / K); for (const [c, q] of D) if (q > 0.02) { const e = q * q - (y - c) ** 2; if (e > -4) s += exp(e / K); } return K * log(s + 1e-9);
    };
    this.rings(born);
  }
  girth(y) { return sqrt(max(this.S(max(y, 1.3)), 0)); }
  // Places the rings along that outline, evenly, so that the ends of the drops stay round.
  rings(born) {
    const N = 330, y0 = 1.25, dy = (TALL - y0) / N, [X, Y, W] = this.p || (this.p = [0, 0, 0].map(() => new Float64Array(N * 2 + 8))); let n = 0, s0 = this.S(y0), top = 0; const add = (x, y) => { const gap = n && x < 1e-4 && X[n - 1] < 1e-4; W[n] = n ? W[n - 1] + (gap ? 1 : hypot(x - X[n - 1], y - Y[n - 1])) : 0; X[n] = x; Y[n++] = y; };
    add(sqrt(max(s0, 0)), y0); for (let i = 1; i <= N; i++) { const y = y0 + i * dy, s = this.S(y); if (s0 > 0 !== s > 0) add(0, y - dy * (s / (s - s0))); if (s > 0) { add(sqrt(s), y); top = n; } else if (s0 > 0) top = n; s0 = s; } n = max(top, 2); this.top = Y[n - 1];
    const U = this.gpu.uS, M = RINGS - 3, all = W[n - 1], cold = this.glow, clear = mix(0.8, 1, this.torn); let j = 0; for (let i = 0; i <= M; i++) { const w = all * i / M; while (j < n - 2 && W[j + 1] < w) j++; const e = sat((w - W[j]) / max(W[j + 1] - W[j], 1e-6)), k = (i + 1) * 4; U[k] = i === M ? 0 : mix(X[j], X[j + 1], e) * mix(0.75, 1, born); U[k + 1] = mix(Y[j], Y[j + 1], e); U[k + 2] = cold; U[k + 3] = clear * ss(2.5, 14, U[k + 1]) * ss(1.9, 0.6, U[k]); }
    for (let c = 0; c < 4; c++) { U[c] = 2 * U[4 + c] - U[8 + c]; U[(RINGS - 1) * 4 + c] = c ? U[(RINGS - 3) * 4 + c] : -U[(RINGS - 3) * 4]; }
  }

  draw(Q, st, it, s, dt) {
    const fx = (this.fx = Q.fx), { t } = st, O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = (this.born = ss(0, 2.4, st.age)), live = (1 - ss(0.4, 1, D)) * ss(0, 1, st.age), G = this.gpu; this.B = Q.B; this.t = t; this.at = it.pos; this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const fr = st.sg % 1, burst = 4 * fr * (1 - fr), sg = st.sg; this.act(it, dt); { const l = this.inn(st.v), e = 1 - exp(-2.2 * dt); for (const c of [0, 2]) this.lag[c] += (l[c] * 0.32 - this.lag[c]) * e; }
    this.glow = 0.1 + 0.36 * fx.night + 0.03 * sin(t * 1.3) + 0.35 * w + 0.5 * burst; this.shape(sg, born, burst, dt); for (let j = 0; j < AXIS; j++) { const p = this.mid(clamp((j - 1) / (AXIS - 3), 0, 1) * TALL); G.uAx.set(this.out(p[0], 0, p[1]), j * 4); }
    const worn = (G.uWear = sat(D * 1.5 - 0.3)); G.uDew = this.glow * this.rag; this.pour(sg, dt, worn); this.sweep(it, dt, w); this.fall(it, dt, worn); this.on = true; this.pool(Q, st, it, born); this.great(it, born, dt); this.rise(st, dt, born, D, w);
    const y = this.heart + 0.25 * sin(t * 0.9), m = this.mid(y), h = [m[0] + 0.2 * sin(t * 0.7), y, m[1] + 0.2 * cos(t * 0.6)], hw = this.out(...h), eye = this.inn([-O[0] - hw[0], -O[1] - hw[1], -O[2] - hw[2]]), far = hypot(...eye) || 1, R = min(this.girth(y) * 1.06 + 0.3, far * 0.5);
    G.uSpark = [O[0] + hw[0], O[1] + hw[1], O[2] + hw[2], (1.25 - 0.75 * fx.night + 1.1 * w + burst + 3 * st.flash) * live * (0.88 + 0.12 * sin(t * 23) * sin(t * 13 + 2))]; this.see(Q, it); Waters.of(fx).add(G);
    // the point of light is drawn where its light leaves the water, on the side of whoever looks
    Q.spark(st, it, s, h[0] + eye[0] / far * R, h[1] + eye[1] / far * R, h[2] + eye[2] / far * R, mix(3.6, 4.6, sg / 2) * s * clamp(0.32 + far / 46, 0.45, 1), w * 0.6 + 0.4 * burst, D, 26 * s); this.air(Q, st, it, dt, live, D);
    if (burst > 0.3 && random() < dt * 26) this.toss(this.skin(mix(4, this.top, random())), 7, 0.4);
  }
  // A place in the world on the skin of the column at height y, in a direction taken by chance.
  skin(y) { const a = random() * TAU, m = this.mid(y), R = this.girth(y); return this.out(m[0] + cos(a) * R, y, m[1] + sin(a) * R).map((x, c) => x + this.at[c]); }
  // The same for point j of stream l.
  spot(l, j) { const q = this.q[l]; return [0, 1, 2].map(c => this.at[c] + q[j * 3 + c]); }

  // The four sheets: peeling off and falling, or winding round.
  pour(sg, dt, worn) {
    const t = this.t, born = this.born, grow = ss(0.35, 1, born), whirl = ss(0.1, 0.9, sg) * (1 - ss(1.1, 1.9, sg)), leap = ss(1.1, 1.9, sg), calm = 1 - 0.75 * this.hold * (this.mv === 'slam' || this.mv === 'rain' ? 1 : 0), cold = this.glow * 0.8; this.round = (this.round || 0) + (this.dt = dt) * (0.42 + 0.9 * this.hold * whirl);
    SHEETS.forEach((A, l) => {
      const th = A.az + this.turn + 0.1 * sin(t * 0.23 + l * 2), y0 = min(A.y, this.H * 0.9) * mix(0.3, 1, born), m0 = this.mid(y0), r = A.r * mix(0.3, 1, grow) * calm, out = A.out * grow, rise = A.up * (1 + 0.1 * sin(t * 0.5 + l * 2)), R0 = this.girth(y0) * 0.8, x0 = cos(th), z0 = sin(th), bend = 1.3 * sin(t * 0.27 + l), three = (a, m) => (1 - m) * (1 - m) * a[0] + 2 * m * (1 - m) * (2 * a[1] - (a[0] + a[2]) / 2) + m * m * a[2], P = [0, 0, 0];
      for (let j = 0; j < POINTS; j++) {
        const u = (j - 1) / LAST, m = max(u, 0), R = mix(R0, out, pow(m, 1.45)), side = bend * m * (1 - m); P[0] = m0[0] * (1 - m) + x0 * R - z0 * side; P[1] = y0 + rise * m - (y0 + rise - 0.35) * m * m + min(u, 0) * 2 + 0.4 * sin(m * 9 - t * 2.1 + l * 2) * m * (1 - m); P[2] = m0[1] * (1 - m) + z0 * R + x0 * side; let w = r * (1 + 0.5 * exp(-m * 9)) * mix(1, 0.55, m), flat = -0.62 * ss(0, 0.25, m) * (1 - 0.4 * ss(0.6, 1, m));
        if (whirl > 0) { const a = A.a + this.round + u * A.turns * TAU, Rw = three(A.R, m) * (1 + 0.06 * sin(t * 0.6 + m * 5 + l)), y = three(A.Y, m) * (1 - 0.25 * this.sag) + 0.25 * sin(t * 0.9 + m * 6 + l), c = this.mid(y); P[0] = mix(P[0], c[0] + cos(a) * Rw, whirl); P[1] = mix(P[1], y, whirl); P[2] = mix(P[2], c[1] + sin(a) * Rw, whirl); w = mix(w, 0.38 * calm * (0.5 + 0.7 * sin(PI * mix(0.12, 0.9, m))), whirl); flat = mix(flat, -0.56 * ss(0, 0.2, m), whirl); }
        if (leap > 0) { const v = sat(mix(-0.06, 1.06, u)), a = A.a * 1.43 + this.round * 0.5 + 1.75 * v, Rl = 6.4 + 1.1 * sin(PI * v); P[0] = mix(P[0], Rl * cos(a), leap); P[1] = mix(P[1], 0.2 + 4 * A.leap * (1 + 0.08 * sin(t * 0.7 + l * 2)) * v * (1 - v), leap); P[2] = mix(P[2], Rl * sin(a), leap); w = mix(w, A.r * 1.1 * calm * (0.7 + 0.5 * exp(-v * 7)), leap); flat = mix(flat, -0.5 * ss(0.05, 0.3, v), leap); }
        this.put(l, j, P[0], P[1], P[2], w, flat, cold * (1 + 0.6 * whirl), ss(0, 0.2, m) * (1 - 0.3 * whirl), whirl + leap > 0 ? 14 : 6, dt);
      }
      // a sheet stands aslant, so that its breadth is seen from every side; one that winds round stands upright
      const s = (1 - whirl) * (l % 2 ? -0.62 : 0.62), k = 0.75 * (1 - whirl), up = 0.35 * (1 - whirl) + whirl; this.tie(l, mix(hypot(out, rise) + y0, 22, max(whirl, leap)), 0.2 + 0.25 * whirl, 0.4 * whirl, worn, whirl + leap > 0.3 ? null : [m0[0], y0, m0[1]], leap > 0.5 ? this.out(...[A.a * 1.43 + this.round * 0.5 + 0.88].flatMap(a => [cos(a) * 0.8, 0.6, sin(a) * 0.8])) : this.out(-z0 * k + x0 * s, up, x0 * k + z0 * s));
      // where it comes down the pool is stirred, and now and then a drop leaves it on the way
      if (this.on && grow > 0.9 && calm > 0.8) { if (whirl < 0.1) { const p = this.spot(l, LAST + 1); if (random() < dt * 7) this.spray(p.map((x, c) => x + this.B[3 + c] * 0.7), 2, 1.8, 0.7); if (random() < dt * 0.55 && this.gpu.uHit[3] > 1.1) this.gpu.uHit = [...p.map((x, c) => x - this.at[c]), 0]; } if (random() < dt * 0.7) this.toss(this.spot(l, 5 + (random() * 8 | 0)), 1, 0.3); }
    });
    // the head never holds: drops are thrown from it all the time
    if (this.on && born > 0.9 && random() < dt * mix(3.6 + 1.2 * this.rag, 2.2, this.torn) * calm) this.toss(this.skin(this.top - 0.8 - (2 + 3 * this.rag) * random()), 5, 0.46 - 0.08 * this.rag);
  }
  // The low sweep: one thick arm is drawn back to the side, high enough to be seen over the pool, comes down, and runs round over the ground.
  sweep(it, dt, w) {
    const h = this.mv === 'low' ? this.hold : 0; if (h < 0.02) { if (this.whip >= 0 && !this.taken(this.whip)) this.none(this.whip); this.whip = -1; return; } if (this.whip < 0) this.whip = this.taken(FELL) ? FELL + 1 : FELL;
    const l = this.whip, t = this.t, go = it.strike > 0 || w <= 0, k = go ? this.spin : 0, lift = go ? 0 : 1 - ss(0.72, 1, it.wind || 0), g = mix(1.7, -1.7, k) * this.side, e = s => (random() - 0.5) * s, u = this.B;
    for (let j = 0; j < POINTS; j++) {
      const m = max((j - 1) / LAST, 0), a = g + (go ? 0.55 * sin(PI * k) : 0.12) * this.side * m * m + 0.03 * sin(t * 5 + j) * m, R = mix(0.3, 14.4, m) * mix(0.45, 1, h), y = 1.55 + mix(3.4, 1.6, this.rag) * exp(-m * 5) + lift * (1.2 + mix(5.5, 1.2, this.rag) * sin(PI * 0.8 * m)) + 0.12 * sin(t * 3 - m * 8); this.put(l, j, sin(a) * R, y, cos(a) * R, mix(1.05, 0.34, m * m) * h * (1 + 0.8 * exp(-m * 12)), 0, 0.85 + 0.15 * w, 0.15, go ? 30 : 9, dt);
      if (go && k < 1 && m > 0.3 && random() < 0.7) { const p = this.spot(l, j); this.fx.ember(p[0], p[1], p[2], e(4) + u[3] * 3, e(4) + u[4] * 3, e(4) + u[5] * 3, 0.08 + 0.08 * random(), 0.5 + 0.4 * random(), random() < 0.6 ? 1 : 3); if (j % 2) this.fx.puff(p[0], p[1], p[2], e(4), e(4), e(4), 0.8, 2.2, 0.8, 0.5, 0.5); }
    } this.tie(l, 15, 0.3 * h, 0, 0, null);
  }
  taken(l) { for (const n of this.arms.values()) if (n === l) return true; return false; }
  // Its own attack. it.arms comes from the rules (see FALL). The arm grows out of the column and stands up beside it, aslant towards the side it will not sweep and thin at its end, never like a head above a body; it falls along its line, is dragged round, and is drawn in again.
  // One that is called off falls to pieces where it is.
  fall(it, dt, worn) {
    const L = it.arms || [], t = this.t, slots = [FELL, FELL + 1]; for (const z of [...this.arms.keys()]) if (!L.includes(z)) this.arms.delete(z); for (const l of slots) if (!this.taken(l) && l !== this.whip) this.none(l);
    for (const z of L) {
      let l = this.arms.get(z); if (l === undefined) { l = slots.find(n => !this.taken(n) && n !== this.whip); if (l === undefined) continue; this.arms.set(z, l); this.new[l] = 1; z.wet = 0; }
      const left = z.T - z.t, down = left > 0 ? (1 - sat(left / 0.36)) ** 2 : 1, rise = ss(0, min(0.9, z.T * 0.6), z.t), home = ss(0.05, 1, z.t - over(z)), gone = z.cut ? ss(0, 0.6, z.off || 0) : 0, slant = 0.42 * (1 - down), thin = 1 - down, far = left <= 0 ? reach(z) : mix(16, z.len, down), size = rise * (1 - ss(0.4, 1, home)) * (1 - 0.8 * gone), y0 = min(this.heart, this.top - 2), m0 = this.mid(y0), D = this.inn(z.dir), S = this.inn(z.across), hit = left <= 0 && !z.wet;
      for (let j = 0; j < POINTS; j++) {
        const m = max((j - 1) / LAST, 0), d = m * far * mix(mix(0.25, 1, rise), 0.3, home), phi = 1.62 * (1 - down) + 0.8 * m * down * (1 - down) + 0.16 * sin(t * 1.1 - m * 3) * m * (1 - down), rho = d * cos(phi), a = left > 0 ? 0 : bearing(z, d), x = D[0] * cos(a) + S[0] * sin(a), v = D[2] * cos(a) + S[2] * sin(a);
        let y = (y0 - 0.7) * exp(-((max(rho, 0) / 6.2) ** 2)) + 0.7 * down + d * sin(phi) * cos(slant) + home * 3 * sin(PI * m) - gone * 0.5; if (down > 0.3 && rho > 6) y += this.fx.ground(...this.out(x * rho, 0, v * rho).map((q, c) => it.pos[c] + q)) * ss(6, 11, rho) * down;
        const pulse = 0.22 * pow(0.5 + 0.5 * sin(m * 9 - t * 7), 3) * (1 - down) * (1 - 0.7 * thin * m), aside = -d * sin(phi) * sin(slant); this.put(l, j, m0[0] * (1 - m) + x * rho + S[0] * aside, y, m0[1] * (1 - m) + v * rho + S[2] * aside, (mix(1.05, mix(0.72, 0.3, thin), m) + pulse) * size * (1 + 0.7 * exp(-m * 14)) * (1 - 0.12 * down) * (gone >= 1 || home >= 1 ? 0 : 1), 0.12 * down, 0.9, 0.2, down > 0 ? 400 : 30, dt);
        if (m > 0.3 && down >= 1 && home <= 0 && !z.cut) { if (hit) { this.spray(this.spot(l, j), 4, 5, 1.3); if (j % 2) this.toss(this.spot(l, j), 5, 0.36); } else if (left < -FALL.wait && random() < dt * 14) this.spray(this.spot(l, j), 3, 3.4, 1); } if (z.cut && gone < 0.6 && random() < dt * 14) this.toss(this.spot(l, j), 2, 0.4);
      } if (hit) z.wet = 1; this.tie(l, far, 1.15 * size * (1 - 0.35 * down) * (1 - 0.75 * thin) * (gone >= 1 || home >= 1 ? 0 : 1), 0.25 * (1 - down), max(worn, gone * 0.5), [m0[0], y0, m0[1]]);
    }
  }
  // The heavy blow: the column sends a great drop up into its head and lets it go. It hangs over the ring for a moment, then comes down. The column itself stays upright.
  // The first stage throws its water up out of sight instead, and it comes down on the ring as one long pour: whatever hangs over or before a single column looks like a head or a hood.
  great(it, born, dt) {
    const d = this.drops[0], w = this.mv === 'slam' ? it.wind || 0 : 0, up = [this.B[3], this.B[4], this.B[5]]; d.r = 0; if (w <= 0 || !born) { if (this.mv === 'slam' && it.strike > 0 && !this.hit && this.aim) { this.hit = 1; const p = this.aim.map((x, c) => it.pos[c] + x); this.spray(p, 46 + 40 * this.rag | 0, 9 + 2 * this.rag, 1.8 + 0.8 * this.rag); for (let i = 0; i < 13; i++) this.toss(p, 8.5, 0.5); this.gpu.uHit = [...this.aim, 0]; } this.cast(it, w, dt); return; }
    const f = it.dir || this.out(0, 0, 1), h = this.fx.ground(...f.map((x, c) => it.pos[c] + x * 6.5)), aim = (this.aim = f.map((x, c) => x * 6.5 + up[c] * h)), rag = this.rag, R = 2.5 * ss(0.05, 0.6, w), off = ss(0.48, 0.78, w), fall = sat((w - 0.79) / 0.21) ** 2, m = this.mid(this.H), a = this.out(m[0], this.top + R * 0.45, m[1]), high = 12.5 /* low enough to be seen together with the ring */, hang = sin(PI * off) * (1 - fall);
    d.r = rag > 0.5 ? 0 : R; d.p = a.map((x, c) => mix(x, aim[c] + up[c] * mix(high, R * 0.7, fall), off) + up[c] * 2.2 * hang); d.pull = up.map(x => x * (0.75 * fall + 0.3 * hang)); this.cast(it, w, dt);
  }
  cast(it, w, dt) {
    const l = FELL - 1, k = it.strike || 0, on = this.mv === 'slam' && this.rag > 0.5; if (on && w > 0.3 && w < 0.62 && random() < dt * 34) this.toss(this.skin(this.top - 0.5), 13, 0.5); if (!on || !this.aim || !(w > 0.6 || k > 0 && k < 0.8)) { if (!this.new[l]) this.none(l); return; }
    const t = this.t, low = w > 0 ? mix(34, 0.2, sat((w - 0.6) / 0.4) ** 1.5) : 0.2, long = 10.5 * (w > 0 ? 1 : 1 - k / 0.8), p = this.inn(this.aim); for (let j = 0; j < POINTS; j++) { const m = max((j - 1) / LAST, 0), y = low + long * (1 - m), s = y * 1.3 + t * 26; this.put(l, j, p[0] + 0.3 * (1 - m) * sin(s * 0.5), p[1] + y, p[2] + 0.3 * (1 - m) * cos(s * 0.4), (mix(0.2, 1.45, pow(m, 0.75)) + 0.2 * sin(s)) * (w > 0 ? 1 : 1 - 0.5 * k), 0, 0.9, 0.12, 400, dt); }
    this.tie(l, long, 1.1, 0, 0, null, this.out(0, 0, 1));
  }
  // Drops that climb beside the column and go back into it, and drops that were thrown.
  rise(st, dt, born, D, w) {
    const G = this.gpu, B = this.B, rain = this.mv === 'rain' ? this.hold : 0; this.drops.forEach((d, i) => {
      const k = i * 4; let p = [0, 0, 0], r = 0, pull = p; if (!i) { if (d.r > 0) { p = d.p; r = d.r; pull = d.pull; } }
      else if (d.up) { d.k += dt * d.v * (1 + rain * (3 * w + 20 * this.kick)); if (d.k >= 1) { d.k = 0; d.a = this.r() * TAU; } const u = d.k, y = mix(1.4, this.top + 1 + 20 * rain * this.kick, u), a = d.a + u * 2.5 + st.t * 0.07, m = this.mid(min(y, 26)), R = this.girth(y) + 0.45 + 2 * d.far * sin(PI * u) + 3 * D; p = this.out(m[0] + cos(a) * R, y, m[1] + sin(a) * R); r = d.s * pow(max(sin(PI * sat(u * 1.02)), 0), 0.5) * born * (1 + rain * this.kick); pull = this.out(0, -0.2 - 1.2 * rain * this.kick, 0); }
      else if (d.r > 0) { const g = WEIGHT * dt; for (let c = 0; c < 3; c++) { d.v[c] -= B[3 + c] * g; d.p[c] += d.v[c] * dt; } const v = hypot(...d.v), h = this.fx.ground(d.p[0], d.p[1], d.p[2]); p = d.p.map((x, c) => x - this.at[c]); r = d.r; const f = min(0.75, v * 0.07) / (v || 1); pull = d.v.map(x => -x * f); if (h > -0.25) { this.spray(d.p.map((x, c) => x + B[3 + c] * h), 5, 3, d.r); if (G.uHit[3] > 0.8) G.uHit = [...p.map((x, c) => x + B[3 + c] * h), 0]; d.r = 0; } }
      G.uDrop[k] = p[0]; G.uDrop[k + 1] = p[1]; G.uDrop[k + 2] = p[2]; G.uDrop[k + 3] = r * (1 - ss(0.2, 0.7, D)); G.uPull[k] = pull[0]; G.uPull[k + 1] = pull[1]; G.uPull[k + 2] = pull[2]; G.uPull[k + 3] = d.seed;
    }); G.uHit[3] = min(9, G.uHit[3] + dt);
  }
  // Throws one drop from a place in the world. v: how fast, s: how large at most.
  toss(p, v, s) { const D = this.drops.find((d, i) => i >= RISING && d.r <= 0); if (!D) return; const a = random() * TAU, k = v * (0.35 + 0.65 * random()); D.r = s * (0.4 + 0.6 * random()); D.p = [...p]; D.v = this.out(cos(a) * k * 0.7, k * (0.6 + 0.6 * random()), sin(a) * k * 0.7); }
  // The pool creeps about, and its ground is measured a few directions at a time.
  pool(Q, st, it, born) {
    const G = this.gpu, B = this.B, all = !this.seenGround, wide = 0.7 * ss(0.2, 1, st.sg), swell = this.mv === 'drag' && it.wind > 0; if (swell && this.surge < 0.02) G.uHit = [0, 0, 0, 0]; /* a wave runs out over it */ this.surge += ((swell ? 1 : 0) - this.surge) * (1 - exp(-(swell ? 2.2 : 3) * this.dt)); this.seenGround = true; for (let n = 0; n < (all ? SPOKES : 6); n++) { const i = (this.next = (this.next + 1) % SPOKES), a = i / SPOKES * TAU, k = i * 4; for (let c = 0; c < 3; c++) G.uPool[k + 1 + c] = clamp(this.fx.ground(...this.out(-cos(a) * REACH[c], 0, sin(a) * REACH[c]).map((x, j) => it.pos[j] + x)), -3, 3); }
    for (let i = 0; i < SPOKES; i++) { const a = i / SPOKES * TAU, l = this.lag; G.uPool[i * 4] = min(FALL.from - 0.1, (this.edge[i] + wide + 0.25 * sin(a * 4 + st.t * 0.5) + 0.2 * sin(a * 3 - st.t * 0.37) + 1.6 * this.surge) * mix(0.55, 1, ss(0, 0.7, born)) - (l[0] * -cos(a) + l[2] * sin(a)) * 0.35); }
    for (let c = 0; c < 3; c++) { G.uO[c] = Q.O[c]; G.uBX[c] = B[c]; G.uBY[c] = B[3 + c]; G.uBZ[c] = B[6 + c]; } G.uCool = st.cool || G.uWear <= 0 ? 1 : 0; G.uBurn = st.burn; const f = it.you && it.you.foot, Y = G.uYou; Y[3] = f ? 1 : 0; if (f) for (let c = 0; c < 3; c++) Y[c] = f[c] - it.pos[c];
  }
  // Water that stands between the eye and the traveller opens. The rules tell who the traveller is (it.you).
  see(Q, it) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = this.fx.c, p = m.foot.map((x, i) => x + m.up[i] * 1.2 - c[i]), l = hypot(...p) || 1; for (let i = 0; i < 3; i++) E[i] = p[i] / l; E[3] = l; }
  // Spray thrown up from a place in the world.
  spray(p, n, v, s) { const fx = this.fx; for (let i = 0; i < n; i++) { const a = random() * TAU, k = v * (0.4 + 0.8 * random()), o = this.out(cos(a) * k, k * (0.5 + 0.9 * random()), sin(a) * k); fx.ember(p[0], p[1], p[2], o[0], o[1], o[2], (0.05 + 0.09 * random()) * s, 0.7 + 0.8 * random(), i % 4 ? 3 : 1); if (i % 3 === 0) fx.puff(p[0], p[1], p[2], o[0] * 0.5, o[1] * 0.4, o[2] * 0.5, 0.5 * s, 1.9 * s, 1.2, 0.35); } }
  // A low vapour that creeps over the pool, cold glints that leave the column, embers while it burns.
  air(Q, st, it, dt, live, D) {
    const fx = this.fx, O = Q.O, { t, rn } = st, n = this.lite ? 5 : 10, e = k => (random() - 0.5) * k; for (let i = 0; i < n; i++) { const A = rn[i * 4], u = (i / n + t * 0.03 * (0.7 + 0.6 * A)) % 1, a = i * 2.4 + A - u * 1.4, R = mix(11, 5.2, u), p = this.out(cos(a) * R, 1.1 + 0.5 * u, sin(a) * R); fx.cloud(O[0] + p[0], O[1] + p[1], O[2] + p[2], 1.5 + A, 0.5 + 0.3 * abs(u - 0.5) + 0.2 * D, A * 7 + i, 0.24 * live * sat(u * 5) * sat((1 - u) * 4), st.warm, 0, 0, 0, i + t * 0.05); }
    fx.patch(O[0], O[1], O[2], 12, rn[1] * 9, 0, rn[2] * 9, 0.55 * live, st.up, 0); st.emit += dt * 5 * (1 - 0.6 * st.lod) * live; while (st.emit > 1) { st.emit--; const p = this.skin(mix(3, this.top, random())); fx.ember(p[0], p[1], p[2], e(1.6), e(1.6), e(1.6), 0.03 + 0.04 * random(), 2 + 2 * random(), random() < 0.35 ? 1 : 3); }
    if (D > 0.02 && D < 0.9 && !st.cool || st.burn > 0.4 && random() < 0.3) for (let i = 0; i < 2; i++) { const p = this.skin(mix(2, this.top, random())); fx.ember(p[0], p[1], p[2], e(7), e(7), e(7), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
// A line of light along points on the ground. fn(u) gives brightness and strength there.
const strip = (fx, P, up, W, seed, fn) => { const c = fx.c, n = P.length; for (let i = 0; i < n; i++) { const p = P[i], u = i / (n - 1), [cold, a] = fn(u); fx.pt(p[0] - c[0] + up[0] * W * 0.7, p[1] - c[1] + up[1] * W * 0.7, p[2] - c[2] + up[2] * W * 0.7, W * (0.85 + 0.2 * sin(i * 1.9 + fx.t * 3 + seed)), up[0], up[1], up[2], 0.3 * abs(2 * u - 1), cold, 0, 0, a, seed, 2, n * 2, i < n - 1 ? 1 : 0); } };
// One falling arm, as a zone. Its clock runs on in tick(), so that it always comes to its own end.
const ARM = {
  arm: true, w: FALL.w, len: FALL.len, r: FALL.len / 3,
  // Where the traveller is: metres out from the warden, and the angle from the line, counted towards the side it is dragged to.
  polar(pos, up) { const v = tang(sub(pos, this.o), up), x = dot(v, this.dir), y = dot(v, this.across); return [hypot(x, y), atan2(y, x)]; },
  step(A, z) {
    if (z.t < z.T) return false; const m = A.me, [x, a] = z.polar(m.foot, m.up), t0 = z.s, inn = x > FALL.from - 0.4 && m.off < FALL.high && m.off > -3; z.s = z.t;
    if (!z.told) { z.told = true; A.say('slam', { pos: A.ground(mad(z.o, z.dir, clamp(x, FALL.from, z.len))), r: 3, fall: true }); if (inn && x < z.len + 0.5 && abs(x * sin(a)) < z.w && cos(a) > 0) { z.did = true; A.land(z.by, z.n); } return false; }
    if (!z.did && inn && x < reach(z) + 0.5) { const b0 = bearing(z, x, t0), b1 = bearing(z, x), half = z.w * 0.6 / x; if (b1 > b0 && a > b0 - half && a < b1 + half) { z.did = true; A.land(z.by, z.n); } } if (z.t >= over(z)) z.done = true; return !!z.done;
  },
  trace(A, z, up) {
    const at = (x, a, y = 0) => mad(A.ground(mad(mad(mad(z.o, z.dir, x * cos(a)), z.across, x * sin(a)), cross(z.dir, up), y)), up, 0.05), n = 13, side = k => Array.from({ length: n }, (_, i) => at(mix(FALL.from, z.len, i / (n - 1)), 0, k * z.w));
    z.arcs = [0, 0.24, 0.52, 0.8, 1].map(k => mix(FALL.from, z.len, k)).map(x => ({ x, P: Array.from({ length: 15 }, (_, i) => at(x, mix(z.w / x, z.ang, i / 14))) })); z.end = Array.from({ length: 9 }, (_, i) => at(mix(FALL.from, z.len, i / 8), z.ang)); z.way = Array.from({ length: 6 }, (_, i) => at(mix(FALL.from, z.len, (i + 0.5) / 6), 0)); z.field = Array.from({ length: 16 }, (_, i) => { const x = mix(FALL.from + 2.4, z.len - 2.4, (i % 4) / 3), u = ((i >> 2) + 0.75) / 4.2; return { x, u, p: at(x, u * z.ang) }; }); return [...side(1), ...side(-1).reverse()];
  },
  // The line it falls along; and the field it is dragged over: darkened ground with a bright edge all round, and chevrons that run the way the arm will go. What it has passed is ground like any other.
  paint(look, z, k, on, fence) {
    const fx = look.fx, c = fx.c, up = z.up, dark = 1 + 1.2 * fx.night, lit = (p, R, a) => fx.patch(p[0] - c[0] + up[0] * 0.5, p[1] - c[1] + up[1] * 0.5, p[2] - c[2] + up[2] * 0.5, R, 0.42, 0.54, 1, a, up, 1); if (z.t < z.T) { fence(1, 0.26 + 0.2 * k, (1.2 + 1.5 * k) * dark, on, 0.2); for (const p of z.way) lit(p, 3.2, (1.6 + 3.4 * k * k) * on); }
    const day = 1 - fx.night, white = mix(4.6, 2.4 * dark, fx.night), left = (u, x, e) => { const q = bearing(z, x) / z.ang; return ss(q - 0.02, q + e, u); }; if (day > 0) for (const { x, u, p } of z.field) { fx.patch(p[0] - c[0], p[1] - c[1], p[2] - c[2], 5.6, x, u * 7, 0, 0.7 * day * on * left(u, x, 0.12), up, 0); } if (fx.night > 0) for (const { x, u, p } of z.field) lit(p, 3.9, 2.6 * fx.night * on * left(u, x, 0.12));
    const hem = z.arcs.length - 1; for (const i of [0, hem]) strip(fx, z.arcs[i].P, up, 0.34 + 0.14 * k, i * 3 + 1, u => [white, on * left(u, z.arcs[i].x, 0.06)]); strip(fx, z.end, up, 0.4 + 0.14 * k, 7, () => [white, on]);
    // chevrons that run over it, one behind another
    for (let i = 1; i < hem; i++) { const { x, P } = z.arcs[i], N = P.length - 1, n = i + 2, at = (u, r) => { const g = clamp(u, 0, 1) * N, j = min(N - 1, g | 0), p = P[j].map((q, c) => mix(q, P[j + 1][c], g - j)), o = tang(sub(p, z.o), up), l = 1 / (hypot(...o) || 1); return p.map((q, c) => q + o[c] * l * r); }; for (let a = 0; a < n; a++) { const v = ((a + 0.4 * (i % 2)) / n + z.t * 0.3) % 1, tip = 2.3 / (x * z.ang), show = on * ss(0, 0.08, v) * ss(1, 0.9, v) * left(v, x, 0.08); if (show > 0.02) { const Q = Array.from({ length: 9 }, (_, j) => { const b = j / 4 - 1; return at(v + (1 - abs(b)) * tip, 2 * b); }), g = mix(1, 0.55, fx.night); Q.forEach((q, j) => { const T = sub(Q[min(j + 1, 8)], Q[max(j - 1, 0)]), l = 1 / (hypot(...T) || 1); fx.pt(q[0] - c[0] + up[0] * 0.75, q[1] - c[1] + up[1] * 0.75, q[2] - c[2] + up[2] * 0.75, 0.115 + 0.04 * k, T[0] * l, T[1] * l, T[2] * l, j / 8, 0.55 * g, 1.35 * g, 5.5 * g, show * ss(0, 0.6, 1 - abs(j / 4 - 1)), i + a, 1, 5, j < 8 ? 1 : 0); }); } } }
  },
  // For the stand-in players: off the line, to the side it is not dragged to; or up, when the arm is about to come by.
  escape(pos, up, slack) {
    const [x, a] = this.polar(pos, up); const y = x * sin(a), left = this.T - this.t; if (x < (left > 0 ? 3 : FALL.from - 1) || x > this.len + 1.5 || abs(a) > this.ang + 0.5) return null; if (left > 0) return y > -this.w - slack && y < this.w + left * 7 ? { go: mul(this.across, -1) } : null;
    for (let h = 0; h < 0.3; h += 0.06) if (a > 0 && bearing(this, x, this.t + h) > a - this.w / x && bearing(this, x) < a + 0.05) return { jump: true }; return null;
  }
};
// Lets an arm fall along direction d after T seconds, and be dragged to one side of it (1 or -1).
export function drop(A, e, d, T, side) { const z = { ...ARM, o: A.ground(e.pos), p: A.ground(mad(e.pos, d, (FALL.from + FALL.len) / 2)), up: e.up, dir: d, across: mul(cross(d, e.up), side), side, ang: FALL.ang[e.stage] * (A.setting === 'light' ? 0.75 : 1), t: 0, s: 0, T, by: e, n: FALL.dmg[e.stage > 1 ? 1 : 0] }; (e.arms = e.arms || []).push(z); A.zones.push(z); return z; }
const drag = {
  wind: 1.6, strike: FALL.wait + FALL.drag, over: 0.75, hint: 'An arm falls, then drags: get to the side it does not sweep',
  start(A, e, to) { drop(A, e, to, e.windT, A.r() < 0.5 ? 1 : -1); },
  // at the last stage another follows where the traveller is going, dragged to the same side
  land(A, e, to) { const z = e.arms && e.arms[e.arms.length - 1]; if (e.stage > 1 && A.setting !== 'light' && z) drop(A, e, level(mad(tang(sub(A.me.foot, e.pos), e.up), A.me.vel, 0.4), e.up, to), max(0.85, FALL.again * A.tune.wind), z.side); }
};
export const archipelago = {
  ...COMMON, Look: Archipelago, moves: { ...COMMON.moves, drag },
  // the traveller may wade into the pool, but not into the foot of the column. While an arm is raised the pool swells and carries them out to where the marks begin
  skirt: e => (e.state === 'wind' && e.move === 'drag' ? FALL.from + 0.6 : [4.6, 5.2, 4.6][e.stage]),
  eye: () => ({ r: 4.4, h: 21, aim: 6, top: 15, mark: 24 }),
  pick(A, e, l) { return l < 29 && A.r() < (l > 10 ? 0.6 : 0.4) ? 'drag' : COMMON.pick(A, e, l); },
  // its arms are long: it does not come nearer than it must
  move(A, e, h, want, to, l) { const k = dot(want, to); return l < FALL.still && k > 0 ? mad(want, to, -k) : want; },
  // the arms keep their own time, whatever the warden does. One that the rules called off falls to pieces
  tick(A, e, h) { e.you = A.me; if (!e.arms) return; for (const z of e.arms) { z.t += h; if (!z.done && !z.cut && !A.zones.includes(z)) z.cut = true; if (z.cut) z.off = (z.off || 0) + h; } e.arms = e.arms.filter(z => (z.cut ? z.off < 1 : z.t < over(z) + 1.1)); }
};
