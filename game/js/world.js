// The simulated world: which system we are in, the sun, planetshine, and where things stand.
import { swell } from './sea.js';
import { makeSystem, lampNames, FLAMES } from './universe.js';
import { placeRing } from './darkstar.js';
import { rng, hash, norm, sub, add, mul, mad, dot, cross, len, flat, rotAxis, anyPerp, clamp, ss, mix, TAU } from './math.js';

export const DAY = 2400; // seconds for one full day
export class World {
  constructor(renderer) { this.R = renderer; this.t = 0; this.seaT = 0; this.sys = null; }
  load(seed, ended) {
    this.sys = makeSystem(seed, ended); this.held = null; this.R.setSystem(this.sys); this.star = this.sys.star; this.sunCol = mul(this.star.col, 20);
    this.axis = norm([0.25, 1, 0.12]); this.s0 = norm(cross(this.axis, [0, 0, 1])); this.t = DAY * 0.1; for (const b of this.sys.bodies) this.placeLanterns(b); return this.sys;
  }
  // Rotate the sky so the sun stands in direction d right now.
  setSun(d, axis) { this.axis = axis || flat(this.axis, d); this.s0 = d; this.t = 0; }
  // held: the sun stands still in this direction, or there is none at all.
  sun() { return this.held || rotAxis(this.s0, this.axis, (this.t / DAY) * TAU); }
  sunRot() { const a = (this.t / DAY) * TAU, c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => rotAxis(v, this.axis, a)), m = c.flat(); return { m, inv: [c[0][0], c[1][0], c[2][0], c[0][1], c[1][1], c[2][1], c[0][2], c[1][2], c[2][2]] }; }
  nearest(p) { let b = null, m = Infinity; for (const x of this.sys.bodies) { const d = len(sub(p, x.pos)) - x.R; if (d < m) { m = d; b = x; } } return b; }
  dir(b, p) { return norm(sub(p, b.pos)); }
  height(b, d) { return b.terrain.height(d); }
  // Solid (or floating) surface height under a direction.
  surface(b, d) { const h = b.gas ? 0 : b.terrain.height(d); return b.sea ? Math.max(h, 0) : h; }
  // Where the surface of open water is right now, waves and all. seaT is the clock the waves are drawn with. Finding the depth is the dear part, so hand it over if it is known.
  swell(b, d, deep = -b.terrain.height(d)) { return b.sea === 1 ? swell(mul(d, b.R), this.seaT, b.wind || 0, deep) : 0; }
  at(b, d, h) { return mad(b.pos, d, b.R + h); }
  normal(b, d, e = 1.2) { const t = anyPerp(d), s = cross(d, t), k = e / b.R, h = b.terrain.height(d), a = b.terrain.height(norm(mad(d, t, k))), c = b.terrain.height(norm(mad(d, s, k))); return norm(mad(mad(d, t, -(a - h) / e), s, -(c - h) / e)); }
  placeLanterns(b) {
    b.lanterns = []; if (b.dark) placeRing(this, b); if (b.gas || b.dark) return; const r = rng(hash(b.seed, 404));
    for (let i = 0; i < 5; i++) for (let k = 0; k < 90; k++) {
      const d = r.dir(); if (Math.abs(d[1]) > 0.86) continue; const h = b.terrain.height(d); if (h < 6 || h > 1700) continue;
      const n = this.normal(b, d, 14); if (dot(n, d) < 0.97) continue; const f = flat(r.dir(), d); b.lanterns.push({ id: b.key + '/' + i, d, h, p: this.at(b, d, h), f: { f, u: d, r: norm(cross(f, d)) }, lit: false }); break;
    }
    lampNames(b.seed).forEach((q, i) => { const L = b.lanterns.find(l => l.id === b.key + '/' + i); if (L) { L.name = q.name; L.tone = q.tone; L.col = FLAMES[q.tone]; } });
  }
  // Light bouncing off the nearest big neighbour: gives nights their colour. Far from the giant it would fade to nothing and leave nights flat,
  // without a single shadow, so after sunset its strength is brought closer to that of the home world, as an eye used to the dark would see it.
  shine(p, act) {
    let best = null, k = 0; const s = this.sun(); for (const b of this.sys.bodies) { if (b === act) continue; const v = sub(b.pos, p), d = len(v), a = (b.R / d) ** 2, ph = 0.5 - 0.5 * dot(mul(v, 1 / d), s) * 1; const q = a * ph; if (q > k) { k = q; best = [norm(v), b]; } }
    if (!best) return { shine: [0, 1, 0, 0], shineC: [0, 0, 0] }; const c = best[1].gas ? best[1].pal.bands[0] : best[1].pal.g[0], n = ss(0.05, -0.18, dot(norm(sub(p, act.pos)), s)), x = clamp(k * 1.5, 0, 0.16) / 0.16, e = mix(x, Math.pow(x, 0.5), n) * 2.4; return { shine: [...best[0], 1], shineC: c.map((v, i) => v * e * this.star.col[i]) };
  }
  // Put a lantern within a short walk of a landing spot, so the first goal is always in sight.
  nearLantern(b, d, f, dist = 620) {
    let best = null, bs = -1e9; for (let i = 0; i < 90; i++) { const a = (i % 15 - 7) * 0.09, x = dist * (0.75 + 0.1 * Math.floor(i / 15)), q = norm(mad(d, rotAxis(f, d, a), x / b.R)), h = b.terrain.height(q); if (h < 4) continue; const n = this.normal(b, q, 14), s = dot(n, q) * 30 - Math.abs(a) * 1.5 + Math.min(h, 90) * 0.012; if (s > bs) { bs = s; best = [q, h]; } }
    if (!best || !b.lanterns.length) return; const [q, h] = best, L = b.lanterns[0], g = flat(f, q); Object.assign(L, { d: q, h, p: this.at(b, q, h), f: { f: g, u: q, r: norm(cross(g, q)) } });
  }
  // A first view worth waking up to: gentle ground, water ahead, peaks beyond, the giant above.
  findStart(b, target, el = 24) {
    const g = norm(sub(target.pos, b.pos)), e1 = anyPerp(g), e2 = cross(g, e1), r = rng(hash(b.seed, 99)); let best = null, bs = -1e9; const H = d => b.terrain.height(d);
    for (let i = 0; i < 2600; i++) {
      const a = r() * TAU, th = (90 - el + r.range(-5, 5)) * Math.PI / 180, d = norm(add(mul(g, Math.cos(th)), mul(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), Math.sin(th)))), h = H(d); if (h < 9 || h > 130) continue; const f = flat(g, d); let s = -Math.abs(h - 34) * 0.012, wet = 0, block = 0, peak = 0;
      for (const x of [60, 150, 320, 700, 1300, 2400, 3600, 5200, 7000, 9000, 12000]) for (const y of [-0.35, 0, 0.35]) { const w = norm(add(f, mul(cross(d, f), y))), q = norm(mad(d, w, x / b.R)), k = H(q), an = (Math.max(k, 0) - h - 2) / x; if (x < 2500 && an > 0.05) block += an * 6; if (x < 2600 && k < -0.5) wet++; if (x > 3000) peak = Math.max(peak, an); }
      const n = this.normal(b, d, 3); s += Math.min(wet, 5) * 0.5 - block * 1.4 + Math.min(peak, 0.27) * 17 - (1 - dot(n, d)) * 14; if (s > bs) { bs = s; best = { d, f, h, score: s }; }
    } return best;
  }
}
