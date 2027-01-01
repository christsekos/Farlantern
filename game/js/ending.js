// The end of the long dark. The light has been given: darkness, one heartbeat, then the knot of ribbons above the ring takes fire and becomes a star.
// The first sunrise runs over the black glass, the view climbs, and the names of the lanterns pass in the order they were lit. Then one wakes beside the first of them.
// Game holds one Ending while it lasts (this.end). It owns the camera, the darkness, the height of the sun and the words; nothing else has to know about it.
import { ss, sat, mix, add, sub, mul, mad, dot, cross, norm, len, flat, frame, anyPerp, rotAxis } from './math.js';
import { DAY } from './world.js';
import { lampNames, makeSystem, DARK } from './universe.js';
import { FLAMES, KINDS } from './flames/index.js';
import { halo, strand } from './flames/common.js';

// Seconds: the heart beats, the knot catches, the sun starts to rise, the view starts to climb, the names, the title, dark again, over.
export const WHEN = { beat: 4, star: 7.4, rise: 9, climb: 27, names: 30, title: 65, dark: 74, over: 78, short: 8 };
// Which lantern a saved id means: {seed, body, i, name, world}.
export function lampOf(id) { const m = /^(\d+):(\d+)\/(\d+)$/.exec(id); if (!m) return null; const sys = makeSystem(+m[1]), b = sys.bodies[+m[2]], n = b && lampNames(b.seed)[+m[3]]; return n ? { seed: +m[1], body: +m[2], i: +m[3], name: n.name, tone: n.tone, world: b.name } : null; }
// All names within the time there is, in four columns beside the star, the next one in a column only when the last has made room, and all gone before the title: [{name, world, tone, at, x, life}].
export function roll(order, T = WHEN.title - WHEN.names - 8) { const seen = new Map(), L = order.map(id => { const k = id.split('/')[0]; if (!seen.has(k)) seen.set(k, lampOf(k + '/0')); return lampOf(id); }).filter(Boolean), gap = Math.min(2.2, T / Math.max(1, L.length)); return L.map((q, i) => ({ ...q, at: WHEN.names + i * gap, x: [31, 69, 13, 87][i % 4], life: Math.min(8.5, Math.max(2, gap * 18)) })); }

export class Ending {
  // again: the star already burns. Then it is only a breath of darkness, and the light comes back.
  constructor(G, again = false) {
    this.G = G; this.again = again; this.t = 0; this.done = {}; this.dark = 0; const { s } = G; this.K = G.action.course; this.H = this.K.H; this.b = G.body; this.names = again ? [] : roll(s.order); this.first = lampOf(s.order[0] || '') || lampOf('1:1/0'); G.show = null; this.K.finale = this;
    if (!again) { s.ended = true; s.light = 100; /* whoever closes the window now wakes beside the first lantern as well */ const P = s.place, t = s.t; s.seed = this.first.seed; s.place = null; s.t = null; G.store(); s.place = P; s.t = t; s.seed = DARK; s.light = 0; }
  }
  once(k, at, fn) { if (this.t >= at && !this.done[k]) { this.done[k] = 1; fn(); } }
  skip() { if (!this.again && this.t > WHEN.rise && this.t < WHEN.dark) { this.t = WHEN.dark; this.names = []; } }
  step(dt) {
    const { G, K, H } = this, W = WHEN, t = (this.t += dt), e = K.e, S = G.sound; this.once('fall', 0, () => { G.player.act('fall'); S.play('fall'); }); this.once('beat', W.beat, () => S.play('heart')); K.knot = 1;
    if (e) { e.fill = 1; e.dissolve = ss(W.star - 1.6, W.star + 0.4, t); if (e.dissolve >= 1) { K.A.list.length = 0; K.e = null; } }
    if (this.again) { this.dark = t > 1.2 && t < W.short - 2.6 ? 1 : 0; this.once('back', W.short - 2.6, () => { K.quiet(); G.player.act('wake'); S.play('wake'); G.gain(Math.max(0, 100 - G.s.light)); }); if (t > W.short) { K.finale = null; G.end = null; } return; }
    this.dark = t > 0.9 && t < W.star - 0.7 || t > W.dark ? 1 : 0; this.once('star', W.star, () => { S.play('awaken'); G.pulse = { p: [...H.p], r: 2, c: [1.5, 1.2, 0.9], v: 130, max: 1100 }; });
    { const a = mix(mix(-0.13, 0.13, sat((t - W.rise) / 15)), 0.36, ss(W.rise + 8, W.dark, t)), v = ss(W.rise - 1, W.rise + 2, t) * 20; /* until now this star gave no light at all */ G.W.sunCol = [v, 0.88 * v, 0.7 * v]; G.W.star.col = [1, 0.9, 0.74].map(x => x * v / 20); G.W.held = t < W.rise ? mul(H.d, -1) : norm(mad(mul(this.fore, Math.cos(a)), H.d, Math.sin(a))); }
    for (const n of this.names) if (!n.el && t >= n.at) { if (t < n.at + 1) this.word(n); else n.el = true; } this.once('title', W.title, () => this.title()); this.once('over', W.over, () => this.wake());
  }
  get fore() { return flat(this.H.ahead, this.H.d); }
  // The view: low over the glass behind the ring, then up and back.
  camera(cam, dt) {
    const { H, t } = this, W = WHEN; if (this.again || t < W.star - 0.8 || t >= W.over) return; const u = H.d, f = this.fore, r = norm(cross(f, u)), q = ss(W.star - 1, W.climb + 6, t), c = ss(W.climb, W.dark + 2, t), back = mix(mix(74, 60, q), 300, c * c), h = mix(mix(2.1, 3.4, q), 210, c * c), side = mix(mix(-15, -6, q), 30, c);
    const ground = this.G.action.ground(mad(mad(H.p, f, -back), r, side)), p = mad(ground, u, h), a = mix(mix(0.2, 0.15, q), -0.14, c), d = norm(mad(mad(f, u, a), r, mix(0.12, 0.05, q) - 0.06 * c)); cam.pos = p; cam.f = frame(d, u); cam.fov = 1.05;
  }
  // Light from what lies there up into the knot; the knot burns white until the sun itself has risen; the woken worlds stand round it as small lights.
  draw(fx, cam) {
    const { H, t, K } = this, W = WHEN, c = fx.c, up = H.d, P = sub(mad(H.p, up, 25), c), a = ss(W.star - 1.4, W.star, t) * (this.again ? 1 - ss(W.short - 1, W.short, t) : 1 - ss(W.rise + 6, W.climb, t) * 0.8); if (a < 0.01) return; const fl = Math.exp(-(((t - W.star - 0.3) / 0.9) ** 2)), low = sub(mad(H.p, up, 0.3), c), n = 24, k = ss(W.star - 1.4, W.star - 0.2, t) * (1 - ss(W.star + 1, W.star + 3, t));
    for (let i = 0; i < 7; i++) halo(fx, P, (1.1 + 0.5 * fl) * 1.75 ** i, [1, 0.97 - 0.045 * i, 0.9 - 0.09 * i], a * 2.6 * 0.4 ** i * (1 + 2.5 * fl)); this.worlds(fx, cam); fx.lamp(P[0], P[1], P[2], 130, 46 * a, 36 * a, 26 * a);
    if (k > 0.01) for (let j = 0; j < 4; j++) { const x = anyPerp(up), y = cross(up, x); strand(fx, Array.from({ length: n }, (_, i) => { const e = i / (n - 1), b = e * 5 + t * 2 + j * 1.57, r = 0.9 * Math.sin(e * Math.PI); return add(add(mul(low, 1 - e), mul(P, e)), add(mul(x, Math.cos(b) * r), mul(y, Math.sin(b) * r))); }), 0.12, e => 2.2 * k * (0.6 + 0.4 * Math.sin(e * 20 - t * 14)), j + 0.3, [1, 0.76, 0.42]); }
  }
  // Every world that was woken: a small light of its own colour that comes up and turns toward the new star.
  worlds(fx, cam) {
    const { H, t } = this; if (this.again || t < WHEN.climb) return; const L = (this.woken ||= [...new Map(this.names.length ? this.names.map(n => [n.seed + ':' + n.body, n]) : []).values()].slice(0, 40)), up = H.d, f = this.fore, r = norm(cross(f, up)), s = this.G.W.held, out = 1 - ss(WHEN.dark - 2, WHEN.dark, t); L.forEach((n, i) => { const k = ss(0, 4, t - WHEN.climb - 2 - i * Math.min(1.5, 24 / L.length)) * out; if (k < 0.01) return; const a = i * 2.4 + t * 0.02, q = 0.2 + 0.055 * Math.sqrt(i) * 2, d = norm(add(s, add(mul(r, Math.cos(a) * q * 1.5), mul(up, Math.sin(a) * q * 0.5 + 0.12)))), p = mul(d, 600), c = [[0.55, 1, 0.6], [1, 0.62, 0.4], [0.7, 0.75, 1], [1, 0.85, 0.5], [0.6, 0.95, 1]][n.tone % 5]; halo(fx, p, 14, c, 0.22 * k); halo(fx, p, 5, c, 0.9 * k); halo(fx, p, 2.4, [1, 1, 1], 3 * k); });
  }
  // ---- words
  box() { if (!this.el) { this.el = document.createElement('div'); this.el.className = 'farewell'; this.el.setAttribute('aria-live', 'polite'); (this.G.ui.root || document.body).appendChild(this.el); } return this.el; }
  word(n) { const e = document.createElement('div'), w = document.createElement('small'); e.className = 'lampname'; e.textContent = n.name; w.textContent = n.world; e.appendChild(w); e.style.left = n.x + '%'; e.style.animationDuration = n.life + 's'; e.style.setProperty('--c', `rgb(${['verdant', 'ember', 'lumen', 'dune', 'glacial'].map(k => FLAMES[k].col)[n.tone % 5].map(v => Math.round(255 * mix(Math.min(v, 1), 1, 0.45))).join(',')})`); n.el = e; this.box().appendChild(e); setTimeout(() => e.remove(), n.life * 1000 + 300); }
  title() { const e = document.createElement('h1'); e.textContent = 'Farlantern'; this.box().appendChild(e); }
  // Beside the first lantern, with the new star in the sky behind it.
  wake() {
    const { G } = this, { s, W, R } = G, q = this.first; G.ui.close?.(); s.light = 100; G.enter(q.seed); // the first lantern from which the star can be seen at night: nearly always the very first
    const order = [q, ...s.order.map(lampOf).filter(o => o && o.seed === q.seed)]; let b, L, up, best = 0, pick = null;
    for (const o of order) { const B = W.sys.bodies[o.body], l = B?.lanterns?.find(l => l.id === B.key + '/' + o.i) || B?.lanterns?.[0]; if (!l) continue; let bs = -9, bt = 0, high = -9; for (let t = 0; t < DAY; t += DAY / 160) { W.t = t; const d = dot(G.hole().d, l.d), v = -Math.abs(d - 0.3) * 2 - Math.abs(dot(W.sun(), l.d) + 0.12); if (v > bs) { bs = v; bt = t; high = d; } } if (!pick || high > 0.17) { pick = o; b = B; L = l; up = l.d; best = bt; } if (high > 0.17) break; }
    W.t = best; const star = flat(G.hole().d, up), v = rotAxis(star, up, 0.95), at = a => norm(mad(up, a, 1 / b.R)); let d = at(mul(v, -15)); for (let i = 0; i < 12; i++) { const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, x = at(add(mul(v, -15 * Math.cos(a)), mul(cross(up, v), 15 * Math.sin(a)))); if (W.surface(b, x) > 0.6 && dot(W.normal(b, x, 4), x) > 0.9) { d = x; break; } }
    const f = norm(mad(flat(sub(L.p, W.at(b, d, L.h)), d), flat(star, d), 1.15)); R.pickClouds(b, d, star); G.startAt = { b, d, f, h: L.h }; G.player.place(b, d, f); const sd = norm(mad(mad(d, norm(cross(d, flat(star, d))), (dot(cross(d, flat(star, d)), v) > 0 ? 1 : -1) * 19 / b.R), f, -6 / b.R)); G.ship.place(b, sd, flat(f, sd), true); G.mode = 'foot'; G.rideA = null; G.blend = null; G.fauna.setBody(b); G.fauna.ashore(G.player.pos, sub(G.ship.pos, G.player.pos)); G.eye.rest(); R.reset = 2; for (const n of R.surf.nodes) n.used = 0; G.player.act('wake'); G.arrive = { t: 0, far: true }; G.sound.play('wake'); const el = this.el; if (el) setTimeout(() => el.remove(), 1500); G.end = null; G.save(); G.later = { t: 6, fn: () => G.ui.toast('Your flames are back. The dark star can be visited again.') };
  }
}
