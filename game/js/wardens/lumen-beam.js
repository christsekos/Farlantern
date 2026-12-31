// The beam of darkness that the lumen warden turns slowly round itself, like the hand of a clock: its rules, its path on the ground, and its look.
// Whoever is in its way can run ahead of it, cross its line before it wakes, or jump it. Nothing of it is remembered anywhere but in A.zones, so it
// is gone the moment its zone is: the look asks for the zones anew every slice (e.hands) and lets what has gone fade out by itself.
import { tang } from './common.js';
import { sat, mix, ss, sub, mad, mul, dot, cross, len, rotAxis } from '../math.js';
const { sin, min, max, exp, abs, asin, atan2, hypot, round, random } = Math;

// For each stage: how many hands, their speed (radians a second), how far they turn, and whether they come back. lead: how far before the traveller the
// first one waits. again: the warning before they turn back. from, to: where a hand begins and ends; w: half its width; high: how high one has to be above it.
export const DUSK = { n: [1, 2, 2], v: [0.68, 0.66, 0.85], turn: [3.8, 3.6, 2], back: [false, false, true], lead: 0.95, again: 0.9, from: 5, to: 22, w: 0.85, high: 0.8, dmg: 10, fade: 0.35 };
const NEAR = 8.5, STEP = 0.14; // the inner row of marks, and the angle between two marks

// Where a hand points now.
export const aim = z => rotAxis(z.x, z.up, z.s * min(z.turn, max(0, z.t - z.T) * z.v));
// How far round from the hand somebody stands, the way it turns: 0 on it, above 0 in front of it, below 0 behind it. And how far from the middle.
const round0 = (z, pos, up) => { const d = aim(z), f = tang(sub(pos, z.p), up), l = len(f); return [atan2(dot(f, cross(up, d)) * z.s, dot(f, d)), l, d, f]; };

const HAND = {
  hand: true, r: DUSK.to / 3, n: DUSK.dmg,
  step(A, z, h) {
    z.t += h; const past = z.t - z.T; if (past < 0) return false; if (!z.told) { z.told = true; A.say('slam', { pos: [...z.p], r: 8, low: true }); } if (past > z.dur) return past > z.dur + DUSK.fade;
    if (z.did) return false; const m = A.me, [, l, d, f] = round0(z, m.foot, m.up), x = dot(f, d); if (l > DUSK.from && l < DUSK.to && x > 0 && len(mad(f, d, -x)) < DUSK.w && m.off < DUSK.high && m.off > -3) { z.did = true; A.land(z.by, z.n); } return false;
  },
  // The marks of a dial along its path, with the height of the ground at both of their ends.
  trace(A, z, up) {
    const n = max(8, round(z.turn / STEP)), lie = (d, r) => { const p = mad(z.p, d, r); return dot(sub(A.ground(p), p), up); }; z.tick = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * z.turn, d = rotAxis(z.x, up, z.s * a); return { a, d, big: i % 4 === 0 || i === n, g: [lie(d, NEAR), lie(d, DUSK.to)] }; }); return z.tick.map(q => mad(mad(z.p, q.d, DUSK.to), up, q.g[1]));
  },
  // First a thin line runs along the whole path, the way the hand will turn, and lights the marks one by one: two torn rims, arrows between them, and a cold
  // shine over the ground. The hand puts them out again as it comes by.
  paint(look, z, k, on) {
    if (!z.tick) return; const fx = look.fx, c = fx.c, up = z.up, X = z.p[0] - c[0], Y = z.p[1] - c[1], Z = z.p[2] - c[2], past = z.t - z.T, wait = past < 0, run = min(z.turn, max(0, past) * z.v), seen = wait ? z.turn * ss(0.05, 0.6, k) : z.turn, a = wait ? on : 1 - ss(z.dur - 0.1, z.dur + DUSK.fade, past), cold = 1.9 + 1.5 * fx.night, T = z.tick; if (a < 0.02) return;
    const lie = (q, r) => mix(q.g[0], q.g[1], (r - NEAR) / (DUSK.to - NEAR)), dash = (q, r, vd, vt, l, size, b) => { const h = lie(q, r) + 0.55, t = cross(up, q.d), v = l * 45; mote(fx, X + q.d[0] * r + up[0] * h, Y + q.d[1] * r + up[1] * h, Z + q.d[2] * r + up[2] * h, (q.d[0] * vd + t[0] * vt * z.s) * v, (q.d[1] * vd + t[1] * vt * z.s) * v, (q.d[2] * vd + t[2] * vt * z.s) * v, size, 0.5, 0.58, 1, b); };
    const line = (d, g, w, b, sd) => { for (let j = 0; j < 9; j++) { const u = j / 8, r = mix(NEAR - 1.5, DUSK.to, u), h = mix(g[0], g[1], u) + 0.45; fx.pt(X + d[0] * r + up[0] * h, Y + d[1] * r + up[1] * h, Z + d[2] * r + up[2] * h, w, up[0], up[1], up[2], 0.1 + 0.2 * u, cold, 0, 0, b * a, sd, 2, 16, j < 8 ? 1 : 0); } };
    for (const q of T) {
      if (q.a > seen) break; const flash = wait ? exp(-(((seen - q.a) / 0.25) ** 2)) * ss(0.72, 0.55, k) : 0, b = (wait ? 0.8 + 0.9 * flash : ss(run - 0.02, run + 0.12, q.a)) * a; if (b < 0.02) continue; dash(q, DUSK.to - (q.big ? 1.2 : 0.5), 1, 0, q.big ? 1.4 : 0.55, 0.1, b); if (!q.big) { dash(q, NEAR + 0.4, 1, 0, 0.35, 0.08, b); continue; } dash(q, NEAR + 0.7, 1, 0, 0.8, 0.09, b);
      for (const r of [NEAR + 3.4, NEAR + 8.4]) for (const e of [-1, 1]) dash(q, r + e * 0.42, e * 0.77, -0.64, 0.5, 0.1, b); // an arrow
      fx.patch(X + q.d[0] * 14.5, Y + q.d[1] * 14.5, Z + q.d[2] * 14.5, 8, 0.42, 0.54, 1, (0.8 + 1.1 * fx.night + 1.6 * flash) * min(1, b), up, 1); }
    const arc = T.filter(q => q.a >= run - 0.01 && q.a <= seen + 0.01), n = arc.length; if (n > 1) for (const [r, i0] of [[DUSK.to, 1], [NEAR, 0]]) arc.forEach((q, i) => { const w = i0 ? 0.34 : 0.22, h = q.g[i0] + w + 0.12; fx.pt(X + q.d[0] * r + up[0] * h, Y + q.d[1] * r + up[1] * h, Z + q.d[2] * r + up[2] * h, w, up[0], up[1], up[2], 0.1 + 0.2 * i / n, cold, 0, 0, a, 3 + i0, 2, n * (i0 ? 3 : 1.2), i < n - 1 ? 1 : 0); });
    if (wait && k > 0.05 && k < 0.74) { const i = min(T.length - 1, round(seen / z.turn * (T.length - 1))), d = rotAxis(z.x, up, z.s * seen); line(d, T[i].g, 0.26, ss(0.74, 0.64, k), 5); } if (seen > z.turn * 0.97) line(T[T.length - 1].d, T[T.length - 1].g, 0.2, 0.9, 7);
  },
  // For the stand-in players: leave the ground just before it is here, and do not wait on its line.
  escape(pos, up) {
    const [a, l, d] = round0(this, pos, up), wait = this.T - this.t; if (l < DUSK.from - 0.5 || l > DUSK.to + 0.5 || wait < -this.dur) return null; const half = asin(min(1, (DUSK.w + 0.3) / l)); if (a < -half) return null; if (wait > 0.3 && a < half) return { go: mul(cross(up, d), -this.s) };
    const left = this.turn - max(0, -wait) * this.v; return a < left + half && max(0, wait) + (a - half) / this.v < 0.24 ? { jump: true } : null;
  }
};
// The hands of one stage, the first of them waiting beside the traveller; they wake after T seconds. from: the hands before them, to turn back along the same way.
export function hands(A, e, to, T, from) {
  const i = e.stage, light = A.setting === 'light', n = light ? 1 : DUSK.n[i], v = DUSK.v[i] * (light ? 0.8 : 1), turn = min(DUSK.turn[i], light ? 3 : 9), s = from ? -from.s : A.r.sign(), up = e.up, x = from ? rotAxis(from.x, up, from.s * from.turn) : rotAxis(to, up, -s * DUSK.lead), p = from ? from.p : A.ground(mad(e.pos, e.vel, 0.4)); // where it will have come to a stand
  const L = Array.from({ length: n }, (_, j) => ({ ...HAND, p, up, x: rotAxis(x, up, j / n * 2 * Math.PI), s, v, turn, dur: turn / v, t: 0, T, by: e })); A.zones.push(...L); e.dusk = !from && !light && DUSK.back[i] ? L[0] : null; return L;
}
export const mine = (A, e) => A.zones.filter(z => z.hand && z.by === e && !z.cut);
export const dusk = {
  wind: 1.6, strike: 6.5, over: 0.7, hint: 'A beam of dark will turn round it: run ahead of it, or jump it',
  start(A, e, to) { hands(A, e, to, e.windT); },
  // It stands and turns them for as long as they last; then it is open. The shades keep away from the beam as well, and from the moment after it.
  run(A, e, h, to) { A.next = max(A.next, 0.5); if (mine(A, e).length) return; if (e.dusk) hands(A, e, to, DUSK.again * A.tune.wind, e.dusk); else { e.t = max(e.t, dusk.strike + 0.01); A.next = max(A.next, 2.2); } }
};

/* ---------- its look ---------- */
// A small light. When it is fast it leaves a streak; v: metres a second. Right before the eye it goes out.
export function mote(fx, x, y, z, vx, vy, vz, size, r, g, b, a) { const B = fx.spark; a *= ss(1.5, 5, hypot(x, y, z)); if (B.n >= B.cap - 40 || a < 0.01) return; const D = B.d, o = B.n++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = vx; D[o + 5] = vy; D[o + 6] = vz; D[o + 7] = 0; D[o + 8] = r; D[o + 9] = g; D[o + 10] = b; D[o + 11] = a; }

// The beams a look knows about: those of e.hands, and those that have just gone.
export class Beams {
  constructor() { this.list = []; }
  // angle: gives the angle of a world direction round the warden.
  track(it, dt, angle) {
    const L = (it.hands || []).filter(z => !z.cut); for (const z of L) if (!this.list.some(q => q.z === z)) this.list.push({ z, s: z.s, g: new Float64Array(7), lit: 0, thin: 0, bow: 0, gone: 0, dust: 0, seed: this.list.length * 3.7 + 1 });
    this.list = this.list.filter(q => {
      const z = q.z, past = z.t - z.T, k = sat(z.t / z.T); if (L.includes(z)) { const end = 1 - ss(z.dur, z.dur + DUSK.fade, past); q.lit = ss(-0.06, 0.18, past) * end; q.thin = ss(0, 0.16, k); q.bow = ss(0.2, 0.95, k) * end; } else { q.gone += dt; const e = exp(-7 * dt); q.lit *= e; q.thin *= e; q.bow *= e; }
      q.d = aim(z); q.a = angle(q.d); return q.gone < 0.7 && !(past > z.dur && q.lit < 0.02 && q.bow < 0.02);
    });
  }
  // heart: the spark from the eye. live: 0..1.
  draw(fx, heart, t, live, lite) {
    for (const q of this.list) {
      const z = q.z, d = q.d, up = z.up, n = mul(cross(up, d), z.s), c = fx.c, X = [z.p[0] - c[0], z.p[1] - c[1], z.p[2] - c[2]], lit = q.lit * live, thin = q.thin * live * (1 - 0.6 * lit), dark = 1 + 0.9 * fx.night, o = [0, 0, 0], R = DUSK.to; if (lit < 0.01 && thin < 0.01) continue;
      for (let i = 0; i < 7; i++) { const r = i / 6 * R; q.g[i] = fx.ground(z.p[0] + d[0] * r, z.p[1] + d[1] * r, z.p[2] + d[2] * r); } const lay = r => { const f = min(5.999, max(0, r / R * 6)), i = f | 0; return mix(q.g[i], q.g[i + 1], f - i); };
      // a place r metres out along the beam, h above the ground, off metres to the side it turns to. It pours down from the spark over the petals that bow before it
      const at = (r, h, off) => { const k = ss(7.6, 0.7, r), y = lay(r) + h; for (let i = 0; i < 3; i++) o[i] = mix(X[i] + d[i] * r + up[i] * y, heart[i] + d[i] * r * 0.8 - up[i] * 0.4, k) + n[i] * off; return o; };
      const strip = (h, off, W, lean, cold, a, u0, u1, sd, kind, end = R) => { const M = lite ? 15 : 24, ce = Math.cos(lean), se = sin(lean); for (let j = 0; j < M; j++) { const u = j / (M - 1), r = mix(0.7, end, u), w = W * (0.3 + 0.7 * ss(0.5, 7, r)) * (0.9 + 0.16 * sin(r * 1.3 - t * 5 + sd)) * (1 - 0.85 * ss(0.92, 1, u)); at(r, h, off + 0.14 * sin(r * 0.9 - t * 4 + sd * 2) * sat(r / 5)); const f = kind > 2; fx.pt(o[0], o[1], o[2], w, f ? d[0] : up[0] * ce + n[0] * se, f ? d[1] : up[1] * ce + n[1] * se, f ? d[2] : up[2] * ce + n[2] * se, mix(u0, u1, u), cold * dark, 0, 0, a, sd + q.seed + t * 0.22, kind, R, j < M - 1 ? 1 : 0); } };
      if (thin > 0.02) strip(0.35, 0, 0.2, 0, 1.6, thin, 0.05, 0.3, 1, 3, R * min(1, 0.1 + q.thin)); if (lit < 0.02) continue;
      strip(0.15, -0.5, 1.5 * lit, 1.45, 0.8, lit, 0.05, 0.4, 2, 2); strip(0.7, 0, 0.95 * lit, 0, 1.2, lit, 0.05, 0.42, 3, 3); strip(0.6, 0.55, 0.75 * lit, 0.6, 1.9, lit, 0.05, 0.4, 4, 2); if (!lite) strip(0.4, -1.3, 0.8 * lit, -0.9, 0.7, 0.9 * lit, 0.15, 0.6, 5, 2);
      // the light it passes over goes out, and comes back slowly behind it
      const put = (r, back, size, a) => { const e = rotAxis(d, up, -z.s * back), y = lay(r); fx.patch(X[0] + e[0] * r + up[0] * y, X[1] + e[1] * r + up[1] * y, X[2] + e[2] * r + up[2] * y, size, q.seed + r, 0, q.seed, a * lit, up, 0); }, run = min(z.turn, max(0, z.t - z.T) * z.v); for (let i = 0; i < 6; i++) put(7 + i * 2.9, 0, 3, 0.97); for (let j = 1; j < (lite ? 2 : 4); j++) if (run > j * 0.2) for (let i = 0; i < 3; i++) put(9.5 + i * 5, j * 0.2, 4.6, 0.75 - 0.18 * j);
      for (let i = 0; i < (lite ? 1 : 3); i++) { at(9 + i * 5, 0.8, 1.6); fx.patch(o[0], o[1], o[2], 4.5, 0.42, 0.54, 1, (0.9 + 1.5 * fx.night) * lit, up, 1); }
      const C = lite ? 5 : 10; for (let i = 0; i < C; i++) { const u = (i / C + t * 0.16) % 1, r = mix(3, R - 1, u); at(r, 0.65 + 0.25 * sin(i * 2.3 + t), -0.35 + 0.5 * sin(i * 4.1)); fx.cloud(o[0], o[1], o[2], 1.15 + 0.35 * sin(i * 1.7), 0.18 + 0.25 * u, i * 1.37 + q.seed, 0.95 * lit * sat(u * 8) * sat((1 - u) * 6), 0, 0, 0, 0, i + t * 0.3, d[0] * 4, d[1] * 4, d[2] * 4); }
      // lights of the ground before it are drawn into it, turn cold and run up it to the spark
      const M = lite ? 10 : 26; for (let i = 0; i < M; i++) { const h = (i * 0.618 + 0.13) % 1, g = (i * 0.381 + 0.4) % 1, u = (g + t * (0.45 + 0.3 * h)) % 1, r0 = mix(7, R - 1, h), k = sat(u / 0.45), e = sat((u - 0.45) / 0.55), r = mix(r0, 1, e * e), off = mix(2.6 + 2.2 * g, 0, k * k), x = ss(0.3, 0.5, u), a = lit * sat(u * 9) * (1 - ss(0.94, 1, u)); at(r, mix(0.25, 0.9, k), off); const s = e > 0 ? -34 * e : 0, w = e > 0 ? 0 : -16 * k; mote(fx, o[0], o[1], o[2], d[0] * s + n[0] * w, d[1] * s + n[1] * w, d[2] * s + n[2] * w, 0.08 + 0.05 * g, mix(1, 0.5, x), mix(0.62, 0.58, x), mix(0.24, 1, x), a); }
      if (q.gone > 0 && !q.dust) { q.dust = 1; for (let i = 0; i < 12; i++) { at(mix(4, R, i / 11), 0.7, 0); const e = () => (random() - 0.5) * 4; fx.puff(o[0] + c[0], o[1] + c[1], o[2] + c[2], e() + up[0], e() + up[1], e() + up[2], 0.9, 2.6, 1.3, 0.8); fx.ember(o[0] + c[0], o[1] + c[1], o[2] + c[2], e() + up[0] * 3, e() + up[1] * 3, e() + up[2] * 3, 0.05, 1.2, i % 3 ? 3 : 1); } }
    }
  }
}
