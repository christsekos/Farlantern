// The warden of the archipelago worlds: black water that has stood up. A pool with a raised lip lies on the land and climbs into one narrow,
// twisted column that never stops flowing, with the cold spark sunk inside it. A few long jets leave it and bend over under their own weight, slowly,
// as if time ran thin round it; from the end of each hangs a heavy drop that lets go, falls, and is made again. Small drops rise beside the column.
// First its look, then its rules; index.js says how both are asked for. archipelago-water.js holds the mesh and the water.
// Local places are in metres: x to its right, y up, z ahead. Points are kept along the world's axes, relative to the warden.
import { COMMON } from './common.js';
import { LIMBS, POINTS, SPOKES, DROPS, REACH, Waters } from './archipelago-water.js';
import { rng, hash, clamp, sat, mix, ss, TAU } from '../math.js';
const { sin, cos, abs, min, max, exp, pow, PI, hypot, random } = Math;

// The column at rest: height, radius and how far it bends over at the top. The first points lie flat: there it is still the pool.
const COLUMN = [[-0.1, 8.3, 0], [0.8, 5.6, 0], [1.05, 3.5, 0], [1.75, 2.1, 0], [3.1, 1.28, 0], [5.2, 0.96, 0], [7.5, 0.88, 0], [9.7, 1.12, 0], [11.8, 1.5, 0], [13.9, 1.15, 0], [16, 0.8, 0.2], [18.2, 0.58, 0.9], [20.2, 0.44, 2.4], [21.2, 0.31, 4.7], [20.5, 0.21, 7.5], [18, 0.14, 9.7]];
const WAY = COLUMN.reduce((o, p, i) => { o.push(i ? o[i - 1] + hypot(p[0] - COLUMN[i - 1][0], p[1] - COLUMN[i - 1][1], p[2] - COLUMN[i - 1][2]) : -2.5); return o; }, []); // metres along its skin
// The arms are jets that climb round the column out of the pool. Where each begins, how far it winds, how much of it climbs, where it lets go, then its reach,
// how far it is carried round, how steeply it still rises, how far it falls, thickness below and at the end, how far it stands off, size of the drop.
const ARMS = [
  { az: 2.2, wind: 5.4, climb: 0.45, y: 14.6, out: 9.4, side: 5, up: 8, fall: 13.5, r0: 0.37, r: 0.2, off: 1, drop: 0.42 }, { az: 5.3, wind: 4.6, climb: 0.4, y: 9.4, out: 10.6, side: 5.5, up: 9.5, fall: 13.5, r0: 0.35, r: 0.18, off: 0.85, drop: 0.38 },
  { az: 0.4, wind: 3.6, climb: 0.38, y: 5.6, out: 7.4, side: 3.6, up: 6, fall: 8.2, r0: 0.27, r: 0.13, off: 0.7, drop: 0.28 }];
const LONG = a => 1.12 * (hypot(a.y, a.wind * 2) + hypot(a.out, a.fall * 0.62)); // metres of a whole arm
const LAST = POINTS - 3; // the last point of a curve that it really reaches
const RISING = 14, BEADS = 12; // drops that climb, and beads that run ahead of the ends; the others are kept for those that fall

class Archipelago {
  constructor(st) {
    const r = (this.r = rng(hash(st.seed * 23 + 11, 59))); this.on = false; this.hold = this.drive = this.kick = this.spin = 0; this.mv = ''; this.side = 1; this.hit = 0; this.next = 0; this.lag = [0, 0, 0];
    this.q = Array.from({ length: LIMBS }, () => new Float64Array(POINTS * 3)); this.rad = Array.from({ length: LIMBS }, () => new Float32Array(POINTS)); this.arm = ARMS.map((a, i) => ({ ...a, i, a: r(), b: r(), full: r(), pace: r.range(0.1, 0.15), pull: 0, az: a.az + r.range(-0.12, 0.12) })); this.turn = r.range(-0.15, 0.15);
    this.edge = Array.from({ length: SPOKES }, (_, i) => { const a = i / SPOKES * TAU, k = st.seed % 97, tongue = (n, p, q) => pow(0.5 + 0.5 * sin(a * n + p), q); return 7.7 + 0.6 * sin(a * 2 + k) + 0.4 * sin(a * 5 + k * 0.6) + 2.6 * tongue(3, k * 1.7, 5) * (0.55 + 0.45 * sin(a + k * 3)) + 1.3 * tongue(4, k * 2.3, 7); }); // an uneven spill with a few tongues
    this.drops = Array.from({ length: DROPS }, (_, i) => i < RISING ? { up: true, k: r(), a: r() * TAU, s: r.range(0.09, 0.15) + 0.2 * pow(r(), 3), far: r(), v: r.range(0.045, 0.075), seed: r() } : i < RISING + BEADS ? { bead: true, l: (i - RISING) / 3 | 0, n: (i - RISING) % 3, seed: r() } : { up: false, r: 0, p: [0, 0, 0], v: [0, 0, 0], seed: r() });
    this.gpu = { uQ: new Float32Array(LIMBS * POINTS * 4), uW: new Float32Array(LIMBS * POINTS * 4), uRef: new Float32Array(LIMBS * 4), uTip: new Float32Array(LIMBS * 4), uPool: new Float32Array(SPOKES * 4), uDrop: new Float32Array(DROPS * 4), uPull: new Float32Array(DROPS * 4), uHit: [0, 0, 0, 9], uO: [0, 0, 0], uBX: [1, 0, 0], uBY: [0, 1, 0], uBZ: [0, 0, 1], uSeeE: [0, 0, 1, 0], uSpark: [0, 0, 0, 0], uCool: 0, uBurn: 0, uClear: 1 };
  }
  // World direction of a local one.
  out(x, y, z) { const B = this.B; return [B[0] * x + B[3] * y + B[6] * z, B[1] * x + B[4] * y + B[7] * z, B[2] * x + B[5] * y + B[8] * z]; }
  // Lets point j of limb l glide to a local place. om: how eagerly.
  put(l, j, x, y, z, om, dt) { const B = this.B, q = this.q[l], k = j * 3, e = this.on ? 1 - exp(-om * dt) : 1; for (let c = 0; c < 3; c++) q[k + c] += (B[c] * x + B[3 + c] * y + B[6 + c] * z - q[k + c]) * e; }

  // What an attack does to the body: hold brings it into the pose and lets go slowly, drive says how far the blow has come down.
  act(it, dt) {
    const w = it.wind || 0, k = it.strike || 0; if (w > 0) { if (this.hold <= 0.05 || it.move !== this.mv) { this.mv = it.move || 'slam'; this.hit = 0; this.side = random() < 0.5 ? 1 : -1; } this.hold = max(this.hold, ss(0, 0.75, w)); this.drive = 0.12 * ss(0.9, 1, w); this.spin = 0.4 * ss(0.8, 1, w); } else if (k > 0) { this.hold = 1; this.drive = mix(0.12, 1, ss(0, 0.2, k)); this.spin = 0.4 + 0.6 * ss(0, 0.5, k); } else this.hold = max(0, this.hold - dt * (this.mv === 'slam' ? 0.75 : 1.2)); this.kick = k > 0 ? 1 : this.kick * exp(-2.2 * dt);
  }
  // Middle of the column at height y while nothing is going on: it leans and winds slowly, and hangs back when the warden walks. bend: metres it bends over.
  spine(y, t, o, bend = 0) { const a = ss(1.5, 11, y), l = this.lag, g = pow(max(0, y) / 20, 1.4), c = this.turn + 0.25 * sin(t * 0.17); o[0] = a * (0.95 * sin(y * 0.29 + t * 0.33) + 0.45 * sin(y * 0.13 - t * 0.21)) + bend * cos(c) - l[0] * g; o[1] = y; o[2] = a * (0.8 * cos(y * 0.26 + t * 0.29 + 1) + 0.4 * sin(y * 0.16 + t * 0.19)) + bend * sin(c) - l[2] * g; return o; }

  draw(Q, st, it, s, dt) {
    const fx = Q.fx, { t } = st, B = (this.B = Q.B), O = Q.O, w = ss(0, 1, it.wind || 0), D = (st.D = it.dissolve || 0), born = ss(0, 2.4, st.age), live = (1 - ss(0.4, 1, D)) * ss(0, 1, st.age), G = this.gpu; this.lite = !!(fx.R.q && fx.R.q.fauna < 1);
    st.sg += clamp(clamp(it.stage || 0, 0, 2) - st.sg, -dt * 0.5, dt * 0.5); const fr = st.sg % 1, burst = 4 * fr * (1 - fr); this.act(it, dt); this.turn += dt * 0.035; const v = st.v, e0 = 1 - exp(-2.2 * dt); for (const [c, k] of [[0, 0], [2, 6]]) this.lag[c] += ((v[0] * B[k] + v[1] * B[k + 1] + v[2] * B[k + 2]) * 1.15 - this.lag[c]) * e0;
    const h = this.hold, d = this.drive, on = m => (this.mv === m ? h : 0), slam = on('slam'), low = on('low'), rain = on('rain'), glow = 0.05 + 0.2 * fx.night + 0.03 * sin(t * 1.3) + 0.8 * w + 0.6 * burst, P = [0, 0, 0];

    // ---- the column. A heavy blow: it draws itself up and back, then the upper half falls forward like a wave and flows back into place
    const quick = d > 0.13 && it.strike > 0 ? 19 : h > 0 ? 6 : 3.4, tall = mix(0.06, 1, born) * (1 + 0.1 * rain + 0.06 * burst - 0.14 * low), thin = 1 - 0.12 * rain; this.col = this.col || []; for (let j = 0; j < POINTS; j++) {
      const [y0, r0, bend] = COLUMN[j]; let y = j < 4 ? y0 : y0 * tall, r = r0 * (j < 4 ? mix(0.55, 1, born) : thin * mix(0.3, 1, born)); this.spine(y, t, P, bend * born); let [x, , z] = P; if (j < 4) x = z = 0; else if (bend > 2) y += 0.35 * sin(t * 0.6 + j);
      if (slam > 0 && j > 3) { const u = (j - 3) / 12, back = [x * 0.6, y * 1.04, z - 5.2 * u * u], fall = [x * 0.3 * (1 - u), max(0.9, 2 + 7.4 * sin(PI * min(1, pow(u, 0.75) * 1.04)) * (1 - 0.25 * u)), 8.6 * pow(u, 1.15)], k = ss(0, 1, d); x = mix(x, mix(back[0], fall[0], k), slam); y = mix(y, mix(back[1], fall[1], k), slam); z = mix(z, mix(back[2], fall[2], k), slam); r *= 1 + 0.45 * slam * k * ss(0.4, 1, u); }
      this.put(0, j, x, y, z, j < 4 ? 40 : quick * (1.15 - 0.03 * j), dt); this.rad[0][j] = r; this.col[j] = [x, y, z];
    }
    // ---- the arms climb round it, let go and bend over
    for (const a of this.arm) {
      const l = a.i + 1, whip = low > 0 && a.i < 2 ? low : 0, grow = ss(0.3, 1, born), wide = mix(0.4, 1, born), az = a.az + this.turn, C = this.col; this.drip(Q, st, it, a, l, dt, live * (1 - h)); let L = null, H = null;
      const climb = (u, o) => { const c = u / a.climb, y = mix(-0.2, a.y * tall, pow(max(c, 0), 0.92)) + min(c, 0) * 0.6, th = az + a.wind * c + 0.15 * sin(t * 0.31 + c * 3 + a.a * 9), f = clamp(this.level(y), 0, 13), n = f | 0, e = f - n, R = (this.girth(max(y, 0)) + a.off * (0.35 + 0.65 * sin(PI * min(1, max(c, 0)))) + 1.1 * exp(-max(y, 0) * 0.9)) * (0.92 + 0.12 * sin(t * 0.4 + c * 5 + a.b * 9)); for (let k = 0; k < 3; k += 2) o[k] = mix(C[n][k], C[n + 1][k], e) + (k ? sin(th) : cos(th)) * R; o[1] = y; return th; };
      for (let j = 0; j < POINTS; j++) {
        const u = (j - 1) / LAST; let x, y, z; if (u <= a.climb) { climb(u, P); [x, y, z] = P; }
        else { if (!L) { L = [0, 0, 0]; const th = climb(a.climb, L); H = [-sin(th) * 0.8 + cos(th) * 0.6, cos(th) * 0.8 + sin(th) * 0.6]; } const m = (u - a.climb) / (1 - a.climb), R = a.out * grow * m * (1 - 0.06 * a.pull) * (1 - 0.35 * slam * (1 - d)), side = a.side * m * m + 0.5 * m * sin(t * 0.5 - m * 2.4 + a.b * 9); x = L[0] + H[0] * R - H[1] * side * grow; z = L[2] + H[1] * R + H[0] * side * grow; y = L[1] + grow * (a.up * m - a.fall * m * m * (1 - 0.05 * a.pull)) + 0.45 * m * sin(t * 0.43 + a.a * 7 + m * 2) + rain * (3.5 * w + 2 * this.kick) * m - slam * d * m * 4; y = max(y, 0.6); }
        const m = max(u, 0); if (whip > 0) { const g = mix(1.75, -1.75, sat(this.spin - 0.08 * a.i)) * this.side + (this.spin > 0.02 && this.spin < 0.98 ? -0.7 : -0.3) * this.side * m * m, q = 1 + 12.6 * m, y1 = 1.05 + 0.35 * a.i + 2.6 * exp(-m * 6); x = mix(x, sin(g) * q, whip); y = mix(y, y1, whip); z = mix(z, cos(g) * q, whip); }
        this.put(l, j, x, y, z, whip > 0 && this.kick > 0.5 ? 24 : 5 - 2 * m + (h > 0 ? 5 : 0), dt); this.rad[l][j] = mix(a.r0, a.r, ss(0.1, 0.95, m)) * wide * (1 + 0.8 * whip);
      }
    }
    this.on = true; this.fill(Q, st, it, dt, born, glow, D); this.rise(Q, st, dt, born, D, rain, w); const spark = this.heart(t);
    G.uSpark = [O[0] + spark[0], O[1] + spark[1], O[2] + spark[2], (0.85 - 0.45 * fx.night + 1.1 * w + burst + 3 * st.flash) * live * (0.88 + 0.12 * sin(t * 23) * sin(t * 13 + 2))]; this.see(Q, it, fx); Waters.of(fx).add(G);
    const loc = c => spark[0] * B[c * 3] + spark[1] * B[c * 3 + 1] + spark[2] * B[c * 3 + 2]; Q.spark(st, it, s, loc(0), loc(1), loc(2), mix(3.2, 4.8, st.sg / 2) * s, w * 0.8 + 0.4 * burst, D, 26 * s);
    if (this.mv === 'slam' && d > 0.92 && !this.hit) { this.hit = 1; const p = this.out(0, 0.4, 6.6), W = [0, 1, 2].map(c => it.pos[c] + p[c]); this.spray(Q, W, 30, 8, 1.3); G.uHit = [p[0], p[1], p[2], 0]; }
    this.air(Q, st, it, dt, live, D, w);
  }
  // Which point of the column stands at height y.
  level(y) { const C = this.col; let j = 4; while (j < 13 && C[j][1] < y) j++; const a = C[j - 1][1], b = C[j][1]; return j - 2 + sat((y - a) / max(b - a, 0.1)); }
  // Where the spark is: deep in the thick of the column.
  heart(t) { const q = this.q[0], j = 24, k = 0.95, o = [0, 1, 2].map(c => mix(q[j - 3 + c], q[j + c], k)), r = this.out(0.25 * sin(t * 0.7), 0.3 * sin(t * 0.9), 0.25 * cos(t * 0.6)); return o.map((x, c) => x + r[c]); }

  // The drop at the end of an arm swells, its neck draws thin, it lets go. The arm springs up a little.
  drip(Q, st, it, a, l, dt, live) {
    a.full += dt * a.pace * live; a.pull += (0 - a.pull) * (1 - exp(-1.1 * dt)); const T = this.gpu.uTip, k = l * 4; if (a.full >= 1) { a.full = 0; a.pull = 1; const D = this.drops.find(q => q.p && q.r <= 0); if (D && this.on) { const q = this.q[l], j = (POINTS - 3) * 3; D.r = a.drop * 0.92; D.v = [...st.v]; D.p = [0, 1, 2].map(c => it.pos[c] + mix(q[j + c], q[j + 3 + c], 0.5)); } }
    T[k] = a.drop * mix(0.5, 1.05, pow(a.full, 0.7)) * mix(0.3, 1, sat(this.born || 1)); T[k + 1] = LONG(a); T[k + 2] = a.a; T[k + 3] = 0.62 * ss(0.55, 1, a.full);
  }
  // Drops that climb round the column and go back into it, and drops that fall.
  rise(Q, st, dt, born, D, rain, w) {
    const G = this.gpu, B = this.B, P = [0, 0, 0], fx = Q.fx; this.drops.forEach((d, i) => {
      const k = i * 4; let p, r, pull; if (d.up) { d.k += dt * d.v * (1 + rain * (3 * w + 16 * this.kick)); if (d.k >= 1) { d.k = 0; d.a = this.r() * TAU; } const u = d.k, y = mix(1, 19 + 16 * rain * this.kick, u), a = d.a + u * 5 + st.t * 0.1; this.spine(min(y, 20), st.t, P); const R = this.girth(y) + 0.35 + 1.7 * d.far * sin(PI * u) + 3 * D; p = this.out(P[0] + cos(a) * R, y, P[2] + sin(a) * R); r = d.s * pow(sin(PI * sat(u * 1.02)), 0.5) * born; pull = this.out(0, -0.25 - 1.2 * rain * this.kick, 0); }
      else if (d.bead) { const q = this.q[d.l], e = (POINTS - 2) * 3, a = this.arm[d.l - 1], f = a ? a.full : 0.5 + 0.5 * sin(st.t * 0.5), v = [0, 1, 2].map(c => q[e + c] - q[e - 3 + c]), n = 1 / (hypot(...v) || 1), s = 0.6 + (0.62 + 0.14 * d.n) * d.n + 0.5 * f; p = [0, 1, 2].map(c => q[e + c] + v[c] * n * s - B[3 + c] * 0.12 * s * s); r = [0.17, 0.11, 0.06][d.n] * (a ? a.drop / 0.4 : 1) * born * (this.hold > 0.02 ? 1 - this.hold : 1) * (0.75 + 0.25 * sin(st.t * 1.3 + d.seed * 9)); pull = v.map(x => -x * n * 0.3); }
      else if (d.r > 0) { const g = 6.5 * dt; for (let c = 0; c < 3; c++) { d.v[c] -= B[3 + c] * g; d.p[c] += d.v[c] * dt; } const v = hypot(...d.v), h = fx.ground(d.p[0], d.p[1], d.p[2]); p = [0, 1, 2].map(c => d.p[c] - this.at[c]); r = d.r; const f = min(0.75, v * 0.07) / (v || 1); pull = d.v.map(x => -x * f); if (h > -0.25) { const at = d.p.map((x, c) => x + B[3 + c] * h); this.spray(Q, at, 9, 3.2, d.r); G.uHit = [p[0] + B[3] * h, p[1] + B[4] * h, p[2] + B[5] * h, 0]; d.r = 0; } } else { p = [0, 0, 0]; r = 0; pull = [0, 0, 0]; }
      G.uDrop[k] = p[0]; G.uDrop[k + 1] = p[1]; G.uDrop[k + 2] = p[2]; G.uDrop[k + 3] = r * (1 - ss(0.2, 0.7, D)); G.uPull[k] = pull[0]; G.uPull[k + 1] = pull[1]; G.uPull[k + 2] = pull[2]; G.uPull[k + 3] = d.seed;
    }); G.uHit[3] = min(9, G.uHit[3] + dt);
  }
  girth(y) { let j = 4; while (j < 12 && COLUMN[j][0] < y) j++; const [a, r] = COLUMN[j - 1], [b, q] = COLUMN[j]; return mix(r, q, sat((y - a) / (b - a))); }
  // Hands the curves over to the graphics chip.
  fill(Q, st, it, dt, born, glow, D) {
    const G = this.gpu, B = this.B, O = Q.O, fx = Q.fx; this.at = it.pos; this.born = born; for (let l = 0; l < LIMBS; l++) { const q = this.q[l], a = this.arm[l - 1], far = a ? LONG(a) : 0; for (let j = 0; j < POINTS; j++) { const k = (l * POINTS + j) * 4, u = (j - 1) / LAST; G.uQ[k] = q[j * 3]; G.uQ[k + 1] = q[j * 3 + 1]; G.uQ[k + 2] = q[j * 3 + 2]; G.uQ[k + 3] = this.rad[l][j]; G.uW[k] = a ? 0.42 * sin(u * 19 - st.t * 0.45 + a.a * 9) * (1 - ss(0.8, 1, u)) : 0.12 * sin(u * 9 + st.t * 0.4) * ss(3, 6, j); G.uW[k + 1] = glow; G.uW[k + 2] = a ? u * far : WAY[j]; G.uW[k + 3] = a ? 0.35 + 0.65 * ss(0.1, 0.7, u) : ss(0.75, 1, u); }
      const ref = a ? this.ref(l) : this.out(0, 0, 1); G.uRef[l * 4] = ref[0]; G.uRef[l * 4 + 1] = ref[1]; G.uRef[l * 4 + 2] = ref[2]; G.uRef[l * 4 + 3] = l > ARMS.length ? 1 : sat(D * 1.5 - (a ? 0.35 * a.b : 0.3)); }
    { const T = G.uTip; T[0] = 0.27 * mix(0.3, 1, born); T[1] = WAY[POINTS - 1] - 2; T[2] = 0.4; T[3] = 0.25; }
    // the pool creeps about, and its ground is measured a few directions at a time
    const all = !this.seenGround; this.seenGround = true; for (let n = 0; n < (all ? SPOKES : 6); n++) { const i = (this.next = (this.next + 1) % SPOKES), a = i / SPOKES * TAU, k = i * 4, x = -cos(a), z = sin(a); for (let c = 0; c < 3; c++) { const p = this.out(x * REACH[c], 0, z * REACH[c]); G.uPool[k + 1 + c] = clamp(fx.ground(it.pos[0] + p[0], it.pos[1] + p[1], it.pos[2] + p[2]), -3, 3); } }
    for (let i = 0; i < SPOKES; i++) { const a = i / SPOKES * TAU, l = this.lag; G.uPool[i * 4] = (this.edge[i] + 0.35 * sin(a * 4 + st.t * 0.5) + 0.3 * sin(a * 3 - st.t * 0.37)) * mix(0.35, 1, ss(0, 0.7, born)) - (l[0] * -cos(a) + l[2] * sin(a)) * 0.35; }
    for (let c = 0; c < 3; c++) { G.uO[c] = O[c]; G.uBX[c] = B[c]; G.uBY[c] = B[3 + c]; G.uBZ[c] = B[6 + c]; } G.uCool = st.cool || D <= 0 ? 1 : 0; G.uBurn = st.burn;
  }
  // A direction an arm never runs along: across the plane in which it bends over, which is nearly level.
  ref(l) { const q = this.q[l], a = (POINTS >> 1) * 3, b = (POINTS - 1) * 3, U = this.B, x = q[b] - q[a], y = q[b + 1] - q[a + 1], z = q[b + 2] - q[a + 2], r = [U[4] * z - U[5] * y, U[5] * x - U[3] * z, U[3] * y - U[4] * x], n = hypot(...r) || 1; return r.map(v => v / n); }
  // Water that stands between the eye and the traveller opens. The rules tell who the traveller is (it.you).
  see(Q, it, fx) { const E = this.gpu.uSeeE, m = it.you; if (!Q.see || !m) { E[3] = 0; return; } const c = fx.c, u = m.up, x = m.foot[0] + u[0] * 1.2 - c[0], y = m.foot[1] + u[1] * 1.2 - c[1], z = m.foot[2] + u[2] * 1.2 - c[2], l = hypot(x, y, z) || 1; E[0] = x / l; E[1] = y / l; E[2] = z / l; E[3] = l; }
  // Spray thrown up from a place in the world.
  spray(Q, p, n, v, s) { const fx = Q.fx; for (let i = 0; i < n; i++) { const a = random() * TAU, k = v * (0.4 + 0.8 * random()), o = this.out(cos(a) * k, k * (0.5 + 0.9 * random()), sin(a) * k); fx.ember(p[0], p[1], p[2], o[0], o[1], o[2], (0.05 + 0.09 * random()) * s, 0.7 + 0.8 * random(), i % 4 ? 3 : 1); if (i % 3 === 0) fx.puff(p[0], p[1], p[2], o[0] * 0.5, o[1] * 0.4, o[2] * 0.5, 0.5 * s, 1.9 * s, 1.2, 0.4); } }
  // A low vapour that creeps over the pool, and a little of it wound up along the column.
  air(Q, st, it, dt, live, D, w) {
    const fx = Q.fx, O = Q.O, { t, rn } = st, n = this.lite ? 6 : 12, P = [0, 0, 0]; for (let i = 0; i < n; i++) { const A = rn[i * 4], u = (i / n + t * 0.03 * (0.7 + 0.6 * A)) % 1, a = i * 2.4 + A - u * 1.4, R = mix(11.5, 4.2, u), p = this.out(cos(a) * R, 0.9 + 0.5 * u, sin(a) * R); fx.cloud(O[0] + p[0], O[1] + p[1], O[2] + p[2], 1.7 + 1.2 * A, 0.45 + 0.3 * abs(u - 0.5) + 0.2 * D, A * 7 + i, 0.42 * live * sat(u * 5) * sat((1 - u) * 4), st.warm, 0, 0, 0, i + t * 0.05); }
    for (let i = 0; i < (this.lite ? 3 : 7); i++) { const A = rn[i * 4 + 1], u = (i * 0.618 + t * 0.022) % 1, y = mix(2, 20, u), a = i * 2.4 + u * 7; this.spine(y, t, P); const R = this.girth(y) + 0.5, p = this.out(P[0] + cos(a) * R, y, P[2] + sin(a) * R), X = O[0] + p[0], Y = O[1] + p[1], Z = O[2] + p[2], lx = st.sx - X, ly = st.sy - Y, lz = st.sz - Z, d2 = lx * lx + ly * ly + lz * lz, g = (0.3 + 0.7 * w + 3 * st.flash) / (d2 * 0.2 + 1) / Math.sqrt(d2 + 0.01); fx.cloud(X, Y, Z, 1.9 + 0.9 * A, 0.42 + 0.3 * D, A * 9 + i, 0.17 * live * this.born * sat(u * 6) * sat((1 - u) * 5), st.warm, lx * g, ly * g, lz * g, t * 0.1 + i); }
    fx.patch(O[0], O[1], O[2], 13, rn[1] * 9, 0, rn[2] * 9, 0.6 * live, st.up, 0); st.emit += dt * 5 * (1 - 0.6 * st.lod) * live; while (st.emit > 1) { st.emit--; const j = 3 * (4 + (random() * 8 | 0)), q = this.q[0], e = () => (random() - 0.5) * 1.6; fx.ember(it.pos[0] + q[j] + e(), it.pos[1] + q[j + 1] + e(), it.pos[2] + q[j + 2] + e(), e(), e(), e(), 0.03 + 0.04 * random(), 2 + 2 * random(), random() < 0.35 ? 1 : 3); }
    if (D > 0.02 && D < 0.9 && !st.cool || st.burn > 0.4 && random() < 0.3) for (let i = 0; i < 2; i++) { const l = random() * (ARMS.length + 1) | 0, j = 3 * (3 + (random() * 10 | 0)), q = this.q[l], e = () => (random() - 0.5) * 7; fx.ember(it.pos[0] + q[j], it.pos[1] + q[j + 1], it.pos[2] + q[j + 2], e(), e(), e(), 0.05 + 0.06 * random(), 0.8 + random(), 0); }
  }
}

/* ---------- its rules ---------- */
// So far it fights like the common one.
export const archipelago = {
  ...COMMON, Look: Archipelago,
  skirt: () => 4.6, // the traveller may wade into the pool, but not into the foot of the column
  eye: () => ({ r: 4.4, h: 21, aim: 6, top: 15, mark: 22.5 }),
  tick(A, e) { e.you = A.me; }
};
