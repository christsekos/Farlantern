// Everything the player reads: instruments, cards, menus, star chart, journal, photo controls.
// One idea runs through all of it: engraved graduations that light up as a lantern is raised.
// Amber always means light. Lengths are in units of --u, which resize() derives from the window.
import { FLAMES, KINDS as WON } from './flames/index.js';
import * as Full from './full.js';
import { rng, hash, clamp, sat, TAU } from './math.js';

/* ---------- small helpers ---------- */
const NS = 'http://www.w3.org/2000/svg';
const put = (n, kids) => { for (const k of kids.flat(4)) if (k != null && k !== false) n.appendChild(k.nodeType ? k : document.createTextNode(String(k))); return n; };
const attrs = (n, a) => { for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k === 'on') for (const e in v) n.addEventListener(e, v[e]); else n.setAttribute(k, v === true ? '' : v); } return n; };
const h = (t, a, ...k) => put(attrs(document.createElement(t), a || {}), k);
const g = (t, a, ...k) => put(attrs(document.createElementNS(NS, t), a || {}), k);
const num = (x, d = 0) => { x = typeof x === 'boolean' ? +x : x; return Number.isFinite(x) ? x : d; };
const call = (f, ...a) => { if (typeof f === 'function') return f(...a); };
const low = s => { s = String(s ?? ''); return s.charAt(0).toLowerCase() + s.slice(1); }, cap = s => { s = String(s ?? ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = n => WORDS[n] ?? String(n);
export const strHash = s => { s = String(s ?? ''); let k = 2166136261; for (let i = 0; i < s.length; i++) k = Math.imul(k ^ s.charCodeAt(i), 16777619); return k >>> 0; };
// Writes that touch the page only when the value is new.
const text = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } };
const tf = (n, v) => { if (n._f !== v) { n._f = v; n.style.transform = v; } };
const op = (n, v) => { if (n._o !== v) { n._o = v; n.style.opacity = v; } };
const flag = (n, c, on) => { const m = n._c || (n._c = {}); on = !!on; if (m[c] !== on && (on || m[c] !== undefined)) { m[c] = on; n.classList.toggle(c, on); } else if (m[c] === undefined) m[c] = false; };

const hue = c => 'rgb(' + c.map(v => Math.round(255 * Math.min(1, Math.max(0, num(v))) ** 0.7)).join(',') + ')'; // a light's colour, as paint
const group = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
// [number, unit] for a length in metres and a speed in metres per second.
export function fmtDist(m) { m = Math.abs(num(m, NaN)); if (!(m >= 0)) return ['', '']; if (m < 999.5) return [String(Math.round(m)), 'm']; const k = m / 1000; if (k < 99.95) return [k.toFixed(1), 'km']; return k < 999950 ? [group(Math.round(k)), 'km'] : [(k / 1e6).toFixed(1), 'million km']; }
export function fmtSpeed(v) { v = Math.abs(num(v)); if (v < 999.5) return [String(Math.round(v)), 'm/s']; const k = v / 1000; return [k < 99.95 ? k.toFixed(1) : group(Math.round(k)), 'km/s']; }

/* ---------- drawn parts ---------- */
const DROP = 'M0-9.6C2.4-5.4 5.7-2.6 5.7 1.7A5.7 5.7 0 0 1-5.7 1.7C-5.7-2.6-2.4-5.4 0-9.6Z';
const BLADES = 'M-4.4 8C-5.6 2.6-5.2-4-8-11.4M4.4 8C5.6 2.6 5.2-4 8-11.4M-6 8.2H6M-7.8 11H7.8';
const RING = 'M-23 0A23 23 0 0 1 23 0A23 23 0 0 1-23 0Z';
const KINDS = {
  lantern: [BLADES, 'M0-6.2C1.4-3.6 3.2-2 3.2 .6A3.2 3.2 0 0 1-3.2 .6C-3.2-2-1.4-3.6 0-6.2Z'],
  ship: ['M0-10C3-5.5 3.6 .5 2.2 7.5H-2.2C-3.6 .5-3-5.5 0-10ZM3 0L9 6.5M-3 0L-9 6.5', ''],
  body: ['M-7 0A7 7 0 0 1 7 0A7 7 0 0 1-7 0ZM-6.4-2.8Q0 1 6.4-2.8M-6.4 2.8Q0 6.6 6.4 2.8', ''],
  creature: ['M-8.6 0Q0-8 8.6 0Q0 8-8.6 0Z', 'M-2.5 0A2.5 2.5 0 0 1 2.5 0A2.5 2.5 0 0 1-2.5 0Z'],
  crystal: ['M0-9.5L5-2.5L0 9.5L-5-2.5ZM-5-2.5L0 0L5-2.5M0 0V9.5', ''],
  foe: ['M0-10C5-5 7.6 0 4.8 6L1.7 3.6L0 9.4L-1.7 3.6L-4.8 6C-7.6 0-5-5 0-10Z', 'M0-3.6L1.7-.6L0 2.4L-1.7-.6Z'],
  hunter: ['M-9 1.4Q0-8.6 9 1.4Q0 7.4-9 1.4ZM-6.4-6.6L-2.4-4.4M6.4-6.6L2.4-4.4', 'M0-3.4Q1.9 0 0 3.8Q-1.9 0 0-3.4Z'],
  warden: ['M0-8C4-4 6 0 3.8 4.8L1.4 3L0 7.6L-1.4 3L-3.8 4.8C-6 0-4-4 0-8ZM-9.5-6A11.2 11.2 0 0 0-9.5 6M9.5-6A11.2 11.2 0 0 1 9.5 6', 'M0-3L1.5-.5L0 2L-1.5-.5Z'],
  other: ['M0-6L6 0L0 6L-6 0Z', '']
};
// Every glyph is drawn twice: a soft dark line underneath keeps it readable on a bright sky.
const glyph = (kind, cls = '') => { const [a, b] = KINDS[kind] || KINDS.other; return g('svg', { class: 'gl ' + cls, viewBox: '-13 -13 26 26', 'aria-hidden': 'true' }, g('path', { class: 'ha', d: a + b }), g('path', { class: 'ln', d: a }), b && g('path', { class: 'co', d: b })); };
const flame = (cls = '') => g('svg', { class: 'fl-drop ' + cls, viewBox: '-14 -14 28 28', 'aria-hidden': 'true' }, g('circle', { class: 'halo', r: 14, fill: 'url(#fl-glow)' }), g('path', { class: 'body', d: DROP, fill: 'url(#fl-flame)' }), g('path', { class: 'core', d: 'M0-3.4C1.2-1.3 2.7 0 2.7 2.1A2.7 2.7 0 0 1-2.7 2.1C-2.7 0-1.2-1.3 0-3.4Z' }));
const at = (r, a) => [+(r * Math.sin(a)).toFixed(2), +(-r * Math.cos(a)).toFixed(2)]; // 0 is up, clockwise
const pathOf = (pts, shut) => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + (shut ? 'Z' : '');
const tickPath = (n, a0, a1, r0, len) => { let d = ''; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, p = at(r0, a), q = at(r0 + len(i), a); d += `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`; } return d; };

// A ring of graduations. set(0..1) lights them one after another and only touches those that changed.
class Dial {
  constructor({ n = 60, from = -2.36, to = 2.36, r = 40, len = 5, every = 0, big = 8, cls = '' } = {}) {
    this.n = n; this.k = 0; this.t = []; this.el = g('g', { class: 'dial ' + cls }); for (let i = 0; i < n; i++) { const a = from + (to - from) * (n > 1 ? i / (n - (to - from > 6.2 ? 0 : 1)) : 0), m = every && i % every === 0, p = at(r, a), q = at(r + (m ? big : len), a); this.el.appendChild(this.t[i] = g('path', { class: m ? 'tk mj' : 'tk', d: `M${p[0]} ${p[1]}L${q[0]} ${q[1]}` })); }
  }
  set(v) { const k = Math.round(sat(num(v)) * this.n); if (k === this.k) return false; for (let i = Math.min(k, this.k); i < Math.max(k, this.k); i++) this.t[i].classList.toggle('on', i < k); this.k = k; return true; }
}
// The same graduations along a straight line. A fight in several parts gets a taller mark where each part ends.
class Scale {
  constructor(n) { this.n = n; this.k = 0; this.p = 0; this.t = []; this.el = g('svg', { class: 'line', viewBox: `0 0 ${n * 6} 18`, 'aria-hidden': 'true' }); for (let i = 0; i <= n; i++) this.el.appendChild(this.t[i] = g('path', { class: 'tk' })); this.set(0, 1); }
  set(v, parts = 1) { const n = this.n, k = Math.round(sat(num(v)) * n); if (parts !== this.p) { this.p = parts; const e = Math.max(1, Math.round(n / clamp(parts, 1, 12))); this.t.forEach((t, i) => { const m = i % e === 0 || i === n; t.setAttribute('d', `M${i * 6} 18V${m ? 3 : 9}`); t.classList.toggle('mj', m); }); } if (k === this.k) return; for (let i = Math.min(k, this.k); i <= Math.max(k, this.k); i++) this.t[i].classList.toggle('on', i <= k && k > 0); this.k = k; }
}
// Figures in fixed cells, so a changing number never shivers.
class Digits {
  constructor(cls) { this.el = h('span', { class: 'dg ' + cls }); this.c = []; this.s = null; }
  set(s) { if (s === this.s) return; this.s = s; while (this.c.length < s.length) { const c = h('i'); this.c.push(c); this.el.appendChild(c); } for (let i = 0; i < this.c.length; i++) { const k = s[i] || ''; text(this.c[i], k); flag(this.c[i], 'pt', k === '.' || k === ','); flag(this.c[i], 'no', !k); flag(this.c[i], 'z', k === '0'); } }
}

// A woven rosette grown from a name, one family per kind of thing. Returns svg path strings.
export function rosette(key, kind = 'creature', fine = 190) {
  const r = rng(hash(strHash(key), 71)), out = [], K = String(kind).toLowerCase(), ring = (n, A, B, L, spin = 0, p = 1) => { const N = clamp(n * 16, 96, fine) * (fine > 190 ? 2 : 1); for (let i = 0; i < L; i++) { const pts = [], f = i / L * TAU; for (let j = 0; j < N; j++) { const a = j / N * TAU, w = Math.cos(n * a + f + spin), q = A + B * (p === 1 ? w : Math.sign(w) * Math.abs(w) ** p); pts.push([q * Math.cos(a), q * Math.sin(a)]); } out.push(pathOf(pts, 1)); } };
  if (/crystal|stone/.test(K)) { const s = r.int(4, 7), t = r.range(0.07, 0.13) * r.sign(); for (let i = 0; i < 13; i++) { const q = 45 * 0.86 ** i, pts = []; for (let j = 0; j < s; j++) { const a = j / s * TAU + i * t - Math.PI / 2; pts.push([q * Math.cos(a), q * Math.sin(a)]); } out.push(pathOf(pts, 1)); } }
  else if (/plant|tree|flower|flora/.test(K)) { const n = r.int(5, 9), w = r.range(0.26, 0.42); for (let i = 0; i < 5; i++) { const q = 45 - i * 7.4; for (let j = 0; j < n; j++) { const a = j / n * TAU + (i % 2) * Math.PI / n, c = Math.cos(a), s = Math.sin(a), b = q * w, m = q * 0.55; out.push(`M0 0Q${(c * m - s * b).toFixed(1)} ${(s * m + c * b).toFixed(1)} ${(c * q).toFixed(1)} ${(s * q).toFixed(1)}Q${(c * m + s * b).toFixed(1)} ${(s * m - c * b).toFixed(1)} 0 0`); } } }
  else if (/world|step|planet/.test(K)) { out.push('M-40 0A40 40 0 0 1 40 0A40 40 0 0 1-40 0Z'); for (let i = 1; i < 9; i++) { const y = -40 + i * 80 / 9, x = Math.sqrt(1600 - y * y); out.push(`M${(-x).toFixed(1)} ${y.toFixed(1)}Q0 ${(y + 9).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`); } for (const x of [-26, -11, 11, 26]) out.push(`M0-40Q${x * 2} 0 0 40`); }
  else if (/system|star/.test(K)) { let d = ''; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, m = i % 9 === 0 ? 46 : i % 3 === 0 ? 34 : 25, p = at(13, a), q = at(m, a); d += `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`; } out.push(d, 'M-9 0A9 9 0 0 1 9 0A9 9 0 0 1-9 0Z', 'M-5 0A5 5 0 0 1 5 0A5 5 0 0 1-5 0Z'); }
  else { const n = r.int(5, 11), m = r.int(3, 7); ring(n, 36, r.range(7, 9.5), 6, 0, r.pick([1, 1, 0.7])); ring(m, 19, r.range(5, 8), 5, r() * 6); ring(2, 6.5, 1.6, 3); }
  return out;
}
const plate = (key, kind) => g('svg', { class: 'ros', viewBox: '-50 -50 100 100', 'aria-hidden': 'true' }, g('path', { d: rosette(key, kind).join('') }));

// Small engraved globes, one drawing per kind of world.
const LOOK = { verdant: '#8fbf6d', tidal: '#5cc3c6', arid: '#dba067', glacial: '#c4dcec', volcanic: '#e8683c', luminous: '#b48be8', barren: '#a59c94', 'gas giant': '#e2c49a' };
export const worldColour = l => LOOK[String(l || '').toLowerCase()] || '#cbbfa8';
const FORM = {
  verdant: 'M-13-8Q-6-12-1-7T9-9M-16 2Q-9-3-3 3T8 2L15 4M-11 11Q-3 7 5 12', tidal: 'M-15-6Q-11-9-7-6T1-6T9-6T14-7M-17 1Q-13-2-9 1T-1 1T7 1T16 1M-14 8Q-10 5-6 8T2 8T10 8T14 8', arid: 'M-14-9Q-2-3 11-12M-17-1Q-3 5 16-5M-15 7Q0 12 16 3', glacial: 'M-7-15L-3-6L-12-1M-3-6L6-3L9-13M6-3L8 6L16 8M8 6L-1 10L-3 16M-1 10L-13 8',
  volcanic: 'M0-3L-5-11M0-3L7-9M0-3L10 3M0-3L3 9L-2 15M0-3L-9 2L-15 0M-9 2L-10 10', luminous: 'M-8-7A3 3 0 0 1-2-7A3 3 0 0 1-8-7M4-3A4.5 4.5 0 0 1 13-3A4.5 4.5 0 0 1 4-3M-9 7A4 4 0 0 1-1 7A4 4 0 0 1-9 7M5 10A2 2 0 0 1 9 10A2 2 0 0 1 5 10', barren: 'M-11-5A4 2.6 0 0 1-3-5A4 2.6 0 0 1-11-5M2 4A6 4 0 0 1 14 4A6 4 0 0 1 2 4M4-11A3 1.8 0 0 1 10-11A3 1.8 0 0 1 4-11M-10 9A3 2 0 0 1-4 9A3 2 0 0 1-10 9', 'gas giant': 'M-15-9H15M-17-4H17M-18 1H18M-17 6H17M-14 11H14'
};
const orb = label => { const k = String(label || '').toLowerCase(); let shade = ''; for (let i = 0; i < 9; i++) { const y = -16 + i * 4, x = Math.sqrt(Math.max(0, 324 - y * y)); shade += `M${(x * 0.25).toFixed(1)} ${y}L${x.toFixed(1)} ${y}`; } return g('svg', { class: 'orb', viewBox: '-20 -20 40 40', 'aria-hidden': 'true', style: '--c:' + worldColour(label) }, g('circle', { class: 'fill', r: 18 }), g('path', { class: 'shade', d: shade }), g('path', { class: 'land', d: FORM[k] || FORM.barren }), g('circle', { class: 'rim', r: 18 })); };

/* ---------- engraved portraits ----------
   Journal and cards show the game's own models, cut into strokes like a copperplate: level lines that follow the form, thick where
   light falls, amber where the body glows. The cutting runs in a worker made from this same file, once per species. Where no model
   can be found the woven rosette simply stays. */
const FLORA = { 'crown tree': 'bloom', 'parasol tree': 'umbrella', 'spire tree': 'spire', 'frond palm': 'frond', 'lantern cap': 'cap', 'coil tree': 'coil', 'coral tree': 'coral', 'pillar plant': 'column', 'bubble tree': 'bubble', 'shard tree': 'shard', fern: 'fern', wildflower: 'flower', tuft: 'tuft', 'pad plant': 'pad', 'glow bulb': 'bulb' }, LOW = /^(fern|flower|tuft|pad|bulb)$/;
// Which model an entry shows: 'f:' plant kind, 'c:' species file (from a key such as 1:1/strider), 'n:' species found by its name.
export function modelOf(o) { const n = String(o?.name ?? o?.title ?? '').trim().toLowerCase(), k = /(?:^|\/)([a-z][a-z0-9_-]{2,30})$/.exec(String(o?.key ?? '')); if (FLORA[n]) return 'f:' + FLORA[n]; if (/tree|plant|crystal|stone/i.test(String(o?.kind ?? ''))) return null; return k ? 'c:' + k[1] : n && /creature|animal/i.test(String(o?.kind ?? '')) ? 'n:' + n : null; }
// Box blur that only mixes marked cells.
const soften = (A, M, N, r, passes, only = M) => { const B = new Float32Array(N * N); for (let p = 0; p < passes; p++) for (const [sx, sy] of [[1, N], [N, 1]]) { for (let l = 0; l < N; l++) { let s = 0, n = 0; const o = l * sy; for (let i = -r; i < N; i++) { const a = i + r, b = i - r - 1; if (a < N && M[o + a * sx]) { s += A[o + a * sx]; n++; } if (b >= 0 && M[o + b * sx]) { s -= A[o + b * sx]; n--; } if (i >= 0) B[o + i * sx] = M[o + i * sx] && n > 0 ? s / n : A[o + i * sx]; } } for (let i = 0; i < N * N; i++) if (only[i]) A[i] = B[i]; } };
// Turns a mesh into strokes. flora: the 32-byte vertices of meshes.js, otherwise the 36-byte ones of kit.js. Numbers come back times 96, which keeps the widest cut inside 16 bits.
export const FINE = 96;
export function engrave(mesh, flora = false, { N = 420, lines = 56, yaw = 0.95, pitch = 0.16 } = {}) {
  const st = flora ? 32 : 36, f = new Float32Array(mesh.vtx), s16 = new Int16Array(mesh.vtx), u8 = new Uint8Array(mesh.vtx), nv = mesh.vtx.byteLength / st, X = new Float32Array(nv * 9), idx = mesh.idx, cy = Math.cos(yaw), sy = Math.sin(yaw), low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9]; let x0, x1, y0, y1;
  const turn = pitch => {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), rot = (x, y, z) => { const a = x * cy + z * sy, b = -x * sy + z * cy; return [a, y * cp - b * sp, y * sp + b * cp]; }; x0 = y0 = 1e9; x1 = y1 = -1e9;
    for (let i = 0; i < nv; i++) { const o = i * st / 4, q = i * 18 + 6, p = rot(f[o], f[o + 1], f[o + 2]), n = flora ? rot(f[o + 3], f[o + 4], f[o + 5]) : rot(s16[q] / 32767, s16[q + 1] / 32767, s16[q + 2] / 32767), card = flora && u8[i * 32 + 27] === 2; X.set([p[0], p[1], p[2], n[0], n[1], n[2], card ? -1 : (flora ? u8[i * 32 + 27] : u8[i * 36 + 30]) / 255, card ? u8[i * 32 + 30] / 255 : flora ? 1 : s16[i * 18 + 9] / 32767, card ? u8[i * 32 + 31] / 255 : 0], i * 9); }
    for (let i = 0; i < mesh.n; i++) { const k = idx[i], o = k * 9, v = k * st / 4; if (!Number.isFinite(X[o] + X[o + 1])) continue; x0 = Math.min(x0, X[o]); x1 = Math.max(x1, X[o]); y0 = Math.min(y0, X[o + 1]); y1 = Math.max(y1, X[o + 1]); for (let a = 0; a < 3; a++) { low[a] = Math.min(low[a], f[v + a]); high[a] = Math.max(high[a], f[v + a]); } }
  };
  turn(pitch); if (pitch < 0.6 && y1 - y0 < 0.62 * (x1 - x0)) turn(0.62); if (!(x1 > x0) || !(y1 > y0)) return null; // flat bodies are seen from higher up
  const S = (N - 10) / Math.max(x1 - x0, y1 - y0), ox = N / 2 - (x0 + x1) / 2 * S, oy = N / 2 + (y0 + y1) / 2 * S, NN = N * N, Z = new Float32Array(NN).fill(-1e9), T = new Float32Array(NN), G = new Float32Array(NN), M = new Uint8Array(NN), C = new Uint8Array(NN); let leafy = false;
  for (let t = 0; t < mesh.n; t += 3) {
    const a = idx[t] * 9, b = idx[t + 1] * 9, c = idx[t + 2] * 9, ax = X[a] * S + ox, ay = oy - X[a + 1] * S, bx = X[b] * S + ox, by = oy - X[b + 1] * S, qx = X[c] * S + ox, qy = oy - X[c + 1] * S, D = (bx - ax) * (qy - ay) - (qx - ax) * (by - ay); if (!(Math.abs(D) > 1e-7)) continue; const card = X[a + 6] < 0;
    const px = (x, y, w0, w1, w2) => {
      const m = k => X[a + k] * w0 + X[b + k] * w1 + X[c + k] * w2, z = m(2) * S, i = y * N + x; if (!(z > Z[i])) return; const cv = card ? m(8) : 0;
      if (card && Math.abs(m(7) - 0.5) * 2 > Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.max(0, cv) ** 0.75)) * (0.45 + 0.55 * Math.abs(Math.sin(cv * 11 - Math.abs(m(7) - 0.5) * 5)))) return; // leaf cards get a toothed edge
      let nx = m(3), ny = m(4), nz = m(5); const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q; if (nz < 0) { nx = -nx; if (!card) ny = -ny; nz = -nz; }
      const lam = Math.max(0, -0.521 * nx + 0.71 * ny + 0.473 * nz), p = sat((nz - 0.04) * 2.4); Z[i] = z; M[i] = 1; C[i] = card ? 1 : 0; leafy = leafy || card; T[i] = sat((0.05 + 0.98 * lam ** 1.4) * (card ? 0.55 + 0.45 * Math.abs(Math.cos(cv * 9)) : flora ? 1 : 0.35 + 0.65 * m(7)) * (0.25 + 0.75 * p * p * (3 - 2 * p))); G[i] = card ? 0 : sat((m(6) - 0.05) * 5);
    };
    const l = Math.max(0, Math.ceil(Math.min(ax, bx, qx))), r = Math.min(N - 1, Math.floor(Math.max(ax, bx, qx))), u = Math.max(0, Math.ceil(Math.min(ay, by, qy))), d = Math.min(N - 1, Math.floor(Math.max(ay, by, qy)));
    for (let y = u; y <= d; y++) for (let x = l; x <= r; x++) { const w1 = ((x - ax) * (qy - ay) - (qx - ax) * (y - ay)) / D, w2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D, w0 = 1 - w1 - w2; if (w0 >= -1e-4 && w1 >= -1e-4 && w2 >= -1e-4) px(x, y, w0, w1, w2); }
    // threads thinner than a cell would fall between the samples, so slivers are drawn along their edges too
    const E = [Math.hypot(bx - ax, by - ay), Math.hypot(qx - bx, qy - by), Math.hypot(ax - qx, ay - qy)], long = Math.max(...E); if (!card && Math.abs(D) < long * 1.5) for (let k = 0; k < 3; k++) { const n = Math.min(2 * N, Math.ceil(E[k])); for (let j = 0; j <= n; j++) { const v = n ? j / n : 0, w = [0, 0, 0]; w[k] = 1 - v; w[(k + 1) % 3] = v; const x = Math.round(ax * w[0] + bx * w[1] + qx * w[2]), y = Math.round(ay * w[0] + by * w[1] + qy * w[2]); if (x >= 0 && y >= 0 && x < N && y < N) px(x, y, w[0], w[1], w[2]); } }
  }
  const Z0 = Z.slice(), jump = N * 0.028, B = v => Math.max(1, Math.round(v * N / 420)); if (leafy) soften(Z, M, N, B(12), 3, C); soften(Z, M, N, B(1), N > 500 ? 2 : 1); soften(T, M, N, B(leafy ? 3 : 2), 2); soften(G, M, N, B(2), 1);
  // level lines of height, tilted towards the viewer, so that they wrap round the form
  const seg = [], ct = Math.cos(0.6), sn = Math.sin(0.6), F = new Float32Array(NN), gap = N / lines * ct; for (let i = 0; i < NN; i++) F[i] = M[i] ? (N - Math.floor(i / N)) * ct + Z[i] * sn : NaN;
  const cut = (x, y, a, b, c, d, v, out, ...o) => { const P = []; if (a < v !== b < v) P.push(x + (v - a) / (b - a), y); if (b < v !== c < v) P.push(x + 1, y + (v - b) / (c - b)); if (d < v !== c < v) P.push(x + (v - d) / (c - d), y + 1); if (a < v !== d < v) P.push(x, y + (v - a) / (d - a)); for (let k = 0; k + 3 < P.length; k += 4) out.push(P[k], P[k + 1], P[k + 2], P[k + 3], ...o); };
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const i = y * N + x, a = F[i], b = F[i + 1], c = F[i + N + 1], d = F[i + N]; if (!(a + b + c + d === a + b + c + d)) continue; const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d); if (hi - lo > jump) continue; for (let q = Math.ceil(lo / gap); q * gap < hi; q++) cut(x, y, a, b, c, d, q * gap, seg, T[i], G[i], q & 1); }
  // a clean contour round the whole, and fine dots where one part stands in front of another
  const W = Float32Array.from(M), all = new Uint8Array(NN).fill(1), rim = [], dots = []; soften(W, all, N, 1, 2); for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const i = y * N + x, a = W[i], b = W[i + 1], c = W[i + N + 1], d = W[i + N], v = 0.31; if (a < v === b < v && b < v === c < v && c < v === d < v) continue; cut(x, y, a, b, c, d, v, rim, Math.max(G[i], G[i + 1], G[i + N], G[i + N + 1])); }
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!M[i]) continue; const z = Z0[i] - jump * (C[i] ? 1.8 : 0.8); for (const j of [i - 1, i + 1, i - N, i + N]) if (M[j] && Z0[j] < z) { dots.push(x, y, G[i]); break; } }
  const pack = a => Uint16Array.from(a, v => Math.round(v * FINE)); return { N, lines, seg: pack(seg), rim: pack(rim), dots: pack(dots), size: flora ? null : low.map((v, a) => +(high[a] - v).toFixed(3)) };
}
// Builds the model named by modelOf() and cuts it; with a ! at the end the cut is finer, for a large plate. Resolves to null when there is no such model.
export async function carve(id, lod = 1) {
  const s = String(id), fine = s.endsWith('!'), t = s.slice(0, 2), n = s.slice(2, fine ? -1 : undefined), o = fine ? { N: 660, lines: 92 } : {};
  try {
    if (t === 'f:') { const [{ floraMeshes }, { makeSystem }] = await Promise.all([import('./meshes.js'), import('./universe.js')]); return engrave(floraMeshes({ pal: makeSystem(1).bodies[1].pal, seed: 1, kind: 'verdant', flora: [{ slot: 0, type: LOW.test(n) ? 'plant' : 'tree', kind: n, seed: strHash(n) }] })[0][0], true, { ...o, pitch: /flower|pad/.test(n) ? 0.62 : 0.16 }); }
    const { buildSpecies } = await import('./creatures/kit.js'); let def = null; if (t === 'c:' && /^[a-z0-9_-]+$/.test(n)) try { def = (await import(`./creatures/species/${n}.js`)).default; } catch { /* perhaps listed under another file */ }
    if (!def) def = (await import('./creatures/species/index.js')).SPECIES.find(s => s && (s.id === n || String(s.name).toLowerCase() === n)); if (!def) return null; const { makeSystem } = await import('./universe.js'); return engrave(buildSpecies(def, strHash(def.id), makeSystem(1).bodies[1].pal, lod).mesh(), false, o);
  } catch { return null; }
}
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) { let line = Promise.resolve(); globalThis.onmessage = e => { const id = e.data; line = line.then(() => carve(id)).then(cut => postMessage({ id, cut }, cut ? [cut.seg.buffer, cut.rim.buffer, cut.dots.buffer] : [])); }; }

const cuts = new Map(); let carver = null, alone = false, rest = null, slow = Promise.resolve(); // id -> { cut, wait }
const carved = ({ id, cut }) => { const p = cuts.get(id); if (!p || p.done) return; p.done = true; p.cut = cut; for (const f of p.wait) if (cut) f(cut); p.wait = null; clearTimeout(rest); rest = setTimeout(() => { if ([...cuts.values()].every(q => q.done) && carver) { carver.terminate(); carver = null; } }, 15000); if (rest && rest.unref) rest.unref(); };
// Calls f with the strokes, now or when they are ready; never calls it when there are none. calm: the game is paused, so a short hitch is fine.
function portrait(id, calm, f) {
  if (!id) return; let p = cuts.get(id); if (p && p.done) { if (p.cut) f(p.cut); return; } if (p) { p.calm = p.calm || calm; p.wait.push(f); return; } if (alone && !calm) return; cuts.set(id, p = { done: false, cut: null, wait: [f], calm });
  const here = i => { slow = slow.then(() => new Promise(r => setTimeout(r, 40))).then(() => carve(i, 2)).then(cut => carved({ id: i, cut })); }; if (alone) { here(id); return; } // hosts that refuse workers: one at a time on this thread
  try { if (!carver) { carver = new Worker(new URL('./ui.js', import.meta.url), { type: 'module' }); carver.onmessage = e => carved(e.data); carver.onerror = () => { alone = true; if (carver) carver.terminate(); carver = null; for (const [i, q] of cuts) if (!q.done) { if (q.calm) here(i); else cuts.delete(i); } }; } carver.postMessage(id); } catch { alone = true; carver = null; if (calm) here(id); else cuts.delete(id); }
}
// Draws strokes into a square of the given size in canvas pixels. Small pictures use every second line.
export function paint(c, e, size, warm = false) {
  const s = size / e.N / FINE, px = 1 / s, coarse = size / e.lines < 2.6, pitch = e.N / e.lines * (coarse ? 2 : 1) * FINE, S = e.seg, B = 14, INK = warm ? '255,226,178' : '246,234,208', GLOW = '255,186,92', col = (g, a) => `rgba(${g ? GLOW : INK},${a.toFixed(2)})`, lit = v => v > FINE * 0.4; c.save(); c.scale(s, s); c.lineCap = 'round';
  for (const g of [false, true]) for (let b = 0; b < B; b++) { let any = false; c.beginPath(); for (let i = 0; i < S.length; i += 7) { if (lit(S[i + 5]) !== g || (coarse && S[i + 6]) || Math.min(B - 1, Math.floor(S[i + 4] * B / FINE)) !== b) continue; any = true; c.moveTo(S[i], S[i + 1]); c.lineTo(S[i + 2], S[i + 3]); } if (!any) continue; const t = (b + 0.5) / B; c.lineWidth = Math.max(0.5 * px, pitch * (0.07 + 0.6 * t ** 1.25)); c.strokeStyle = col(g, 0.45 + 0.55 * t); c.stroke(); }
  const w = e.N * FINE / 600, busy = Math.min(1, 5200 / 420 * e.N / (e.dots.length / 3 + e.rim.length / 5 + 1)); for (const g of [false, true]) { c.beginPath(); for (let i = 0; i < e.dots.length; i += 3) if (lit(e.dots[i + 2]) === g) c.rect(e.dots[i] - w, e.dots[i + 1] - w, w * 2, w * 2); c.fillStyle = col(g, 0.45 * busy); c.fill(); c.beginPath(); for (let i = 0; i < e.rim.length; i += 5) if (lit(e.rim[i + 4]) === g) { c.moveTo(e.rim[i], e.rim[i + 1]); c.lineTo(e.rim[i + 2], e.rim[i + 3]); } c.lineWidth = Math.max(0.8 * px, e.N * FINE * 0.0036); c.strokeStyle = col(g, 0.8 * busy); c.stroke(); }
  c.restore();
}
// Painting is spread over frames, so opening a full journal never stalls.
const brush = []; let brushing = false; const soon = f => { brush.push(f); if (!brushing && globalThis.requestAnimationFrame) { brushing = true; const go = () => { const t = now(); while (brush.length && now() - t < 7) try { brush.shift()(); } catch { /* a picture is never worth a crash */ } if (brush.length) requestAnimationFrame(go); else brushing = false; }; requestAnimationFrame(go); } };
// The picture beside a name: a woven rosette at once, then the portrait over it. show() paints, hide() gives the memory back.
class Plate {
  constructor(o, { warm = false, calm = false, fine = false, onSize } = {}) { this.o = o; this.id = modelOf(o); this.fine = fine; this.warm = warm; this.calm = calm; this.onSize = onSize; this.on = false; this.n = 0; this.a = h('canvas', { class: 'wov', width: 0, height: 0 }); this.b = h('canvas', { class: 'cut', width: 0, height: 0 }); this.el = h('span', { class: 'plt', 'aria-hidden': 'true' }, this.a, this.b); }
  fit(c) { const s = Math.max(16, Math.round((this.el.clientWidth || 96) * Math.min(2, globalThis.devicePixelRatio || 1))); c.width = c.height = s; return s; }
  show() {
    const n = ++this.n; this.on = true; soon(() => { if (!this.on || n !== this.n) return; const s = this.fit(this.a), c = this.a.getContext('2d'); if (!c) return; c.setTransform(s / 100, 0, 0, s / 100, s / 2, s / 2); c.lineWidth = 0.6; c.strokeStyle = this.warm ? 'rgba(255,205,130,.95)' : 'rgba(240,226,196,.82)'; for (const d of rosette(String(this.o.name ?? this.o.title ?? '') + String(this.o.latin ?? this.o.sub ?? ''), this.o.kind || 'creature', s > 320 ? 400 : 190)) c.stroke(new Path2D(d)); });
    let best = 0; const put = cut => { if (this.on && n === this.n) soon(() => { if (!this.on || n !== this.n || cut.N <= best) return; best = cut.N; const c = this.b.getContext('2d'), s = this.fit(this.b); if (!c) return; paint(c, cut, s, this.warm); this.el.classList.add('has'); if (cut.size) call(this.onSize, cut.size); }); };
    portrait(this.id, this.calm, cut => { put(cut); if (this.fine) portrait(this.id + '!', this.calm, put); });
  }
  hide() { if (!this.on) return; this.on = false; this.n++; this.a.width = this.a.height = this.b.width = this.b.height = 0; }
}
// [width, height, length] in metres, as words.
export const fmtSize = a => { const [w, t, l] = [0, 1, 2].map(i => Math.max(0, num(a && a[i]))), up = t >= Math.max(w, l) * 0.8, m = up ? t : Math.max(w, l), s = m < 0.995 ? `${Math.max(1, Math.round(m * 100))} cm` : `${m.toFixed(m < 9.95 ? 1 : 0)} m`; return `${s} ${up ? 'tall' : l >= w ? 'long' : 'across'}`; };

/* ---------- controls shown in the help screen: keep in step with input.js and game.js ---------- */
export const CONTROLS = [
  { title: 'On foot', keys: [[['W', 'A', 'S', 'D'], 'Walk'], [['Mouse'], 'Look around'], [['Shift'], 'Run'], [['Space'], 'Jump. Hold to climb, add a direction to fly level'], [['E'], 'Hold to relight, share light, or ask a friend aboard'], [['Q'], 'Send out a scan'], [['F'], 'Board the ship, ride a friend. It goes where you look'], [['Click'], 'Sweep light. Hold to gather it, let go to send a wave'], [['Right click'], 'Turn a blow back'], [['C'], 'Slip aside'], [['R'], 'Burst of light, leap']] },
  { title: 'In the ship', keys: [[['Mouse'], 'Steer'], [['W', 'A', 'S', 'D'], 'Speed up, slow down, slide'], [['Space', 'C'], 'Rise, sink'], [['Q', 'E'], 'Roll'], [['Shift'], 'Boost'], [['R'], 'Hold for the pulse drive'], [['B'], 'Brake hard'], [['X'], 'Send out a scan'], [['Click'], 'Burst of light against wisps'], [['F'], 'Land, step outside']] },
  { title: 'Anywhere', keys: [[['G'], 'Choose a place to be led to'], [['M'], 'Star chart'], [['J'], 'Journal'], [['P'], 'Photo mode'], [['V'], 'Change the view'], [['H'], 'Hide the display'], [['O'], 'Full screen'], [['Esc'], 'Pause']] }
];
const SETTINGS = { quality: 'auto', master: 0.8, music: 0.7, effects: 0.8, sensitivity: 1, invert: false, fov: 62, third: true, hints: true, danger: 'full' };
const chip = k => h('kbd', { class: k.length > 1 ? 'wide' : '' }, k);
// Turns "Press [F] to board" or "Q sends out a scan" into text with key caps.
export function parseHint(s) { const out = [], re = /\[([^\]]{1,12})\]|(^|[^\p{L}\p{N}])(W A S D|Space|Shift|Escape|Esc|Tab|Enter|Ctrl|[B-HJ-Z])(?![\p{L}\p{N}'.\u2019])/gu; let i = 0, m; s = String(s ?? ''); while ((m = re.exec(s))) { const at = m.index + (m[2] || '').length; if (at > i) out.push(s.slice(i, at)); if (m[3] === 'W A S D') out.push({ key: 'W' }, { key: 'A' }, { key: 'S' }, { key: 'D' }); else out.push({ key: m[1] || m[3] }); i = m.index + m[0].length; } if (i < s.length) out.push(s.slice(i)); return out; }

/* ---------- the interface ---------- */
const NAV = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const now = () => (globalThis.performance ? performance.now() : Date.now());

export class UI {
  constructor(root) {
    this.root = root || document.body.appendChild(h('div', { id: 'ui' })); this.root.classList.add('fl'); this.stack = []; this.jobs = []; this.queue = []; this.heralds = []; this.heraldNow = null; this.shown = 0; this.toasts = []; this.marks = new Map(); this.spare = {}; this.stamp = 0; this.last = null; this.memory = {}; this.timer = null;
    const mq = globalThis.matchMedia && matchMedia('(prefers-reduced-motion: reduce)'); this.still = !!(mq && mq.matches); this.onstill = e => { this.still = e.matches; }; this.mq = mq && mq.addEventListener ? mq : null; if (this.mq) this.mq.addEventListener('change', this.onstill);
    this.root.appendChild(g('svg', { class: 'defs', width: 0, height: 0, 'aria-hidden': 'true' }, g('defs', null, g('radialGradient', { id: 'fl-glow' }, g('stop', { offset: 0, 'stop-color': '#ffb95a', 'stop-opacity': 0.62 }), g('stop', { offset: 0.38, 'stop-color': '#ff9d3c', 'stop-opacity': 0.2 }), g('stop', { offset: 1, 'stop-color': '#ff8a2a', 'stop-opacity': 0 })), g('linearGradient', { id: 'fl-flame', x1: 0, y1: 0, x2: 0, y2: 1 }, g('stop', { offset: 0, 'stop-color': '#f0953a' }), g('stop', { offset: 0.55, 'stop-color': '#ffc063' }), g('stop', { offset: 1, 'stop-color': '#ffe6ae' })))));
    this.buildHud(); this.cards = h('div', { class: 'cards' }); this.toastEl = h('div', { class: 'toasts' }); this.heraldEl = h('div', { class: 'heralds' }); this.layer = h('div', { class: 'layer' }); this.live = h('div', { class: 'sr', 'aria-live': 'polite' }); put(this.root, [this.heraldEl, this.cards, this.toastEl, this.layer, this.live]);
    this.onsize = () => { if (!this.sizing) this.sizing = requestAnimationFrame(() => { this.sizing = 0; this.resize(); }); }; addEventListener('resize', this.onsize); this.resize();
  }
  get open() { const p = this.stack[this.stack.length - 1]; return p ? p.name : null; }
  get top() { return this.stack[this.stack.length - 1] || null; }
  resize() { this.w = Math.max(1, globalThis.innerWidth || 1600); this.h = Math.max(1, globalThis.innerHeight || 900); this.u = clamp(5 + Math.min(this.w * 0.006875, this.h * 0.012222), 14, 40) / 16; this.root.style.setProperty('--u', this.u.toFixed(4) + 'px'); for (const p of this.stack) call(p.lay); }
  say(s) { this.live.textContent = s; }

  /* ----- a clock that stands still while a screen is open, so no card is missed ----- */
  after(s, fn) { this.jobs.push({ s, fn }); if (!this.timer && globalThis.setInterval) { let t = now(); this.timer = setInterval(() => { const n = now(), d = Math.min(0.4, (n - t) / 1000); t = n; this.tick(d); if (!this.jobs.length) { clearInterval(this.timer); this.timer = null; } }, 90); if (this.timer.unref) this.timer.unref(); } }
  tick(dt) { if (this.stack.length) return; const due = []; for (const j of this.jobs) if ((j.s -= dt) <= 0) due.push(j); if (due.length) { this.jobs = this.jobs.filter(j => j.s > 0); for (const j of due) j.fn(); } }
  drop(el, ms = 420) { el.classList.add('out'); const t = setTimeout(() => el.remove(), ms); if (t && t.unref) t.unref(); }

  /* ================= display while playing ================= */
  buildHud() {
    const svg = (cls, ...k) => g('svg', { class: 'inst ' + cls, viewBox: '-50 -50 100 100' }, g('circle', { class: 'face', r: 48.5 }), g('circle', { class: 'rim', r: 48.5 }), ...k), H = (this.H = {});
    // where and when
    let soil = ''; for (let i = 0; i < 7; i++) { const y = 4 + i * 4.6, x = Math.sqrt(33 * 33 - y * y); soil += `M${(-x).toFixed(1)} ${y}H${x.toFixed(1)}`; }
    H.sky = g('path', { class: 'sky', d: 'M-34 0A34 34 0 0 1 34 0Z' }); H.wheel = g('g', { class: 'wheel' }, g('g', { class: 'sun' }, g('circle', { cy: -23, r: 12, fill: 'url(#fl-glow)' }), g('circle', { class: 'disc', cy: -23, r: 5.6 }), g('path', { class: 'rays', d: tickPath(8, 0, TAU, 8, () => 2.6).replace(/(M|L)(-?[\d.]+) (-?[\d.]+)/g, (m, c, x, y) => `${c}${x} ${(+y - 23).toFixed(2)}`) })), g('path', { class: 'moon', d: 'M-4.6 19.4A6 6 0 1 0 4.8 26A7.4 7.4 0 0 1-4.6 19.4Z' }));
    H.name = h('div', { class: 'nm' }); H.label = h('div', { class: 'lb' }); H.row = h('div', { class: 'pips' }); H.pips = []; for (let i = 0; i < 5; i++) { const p = glyph('lantern', 'pip'); H.pips.push(p); H.row.appendChild(p); }
    H.place = h('div', { class: 'place' }, svg('day', g('path', { class: 'hours', d: tickPath(24, 0, TAU, 39, i => (i % 6 ? 3.4 : 6)) }), H.sky, H.wheel, g('path', { class: 'soilbg', d: 'M-34 0A34 34 0 0 0 34 0Z' }), g('path', { class: 'soil', d: soil }), g('path', { class: 'hz', d: 'M-39 0H39' })), h('div', { class: 'tx' }, H.name, H.label, H.row));
    // light carried
    H.lightDial = new Dial({ n: 60, r: 39, len: 5.2, every: 20, big: 7.4, cls: 'amber' }); H.flame = flame('big'); H.lightN = new Digits('n1'); H.lightT = h('div', { class: 'lb' }); H.gain = h('div', { class: 'gain' }); H.light = h('div', { class: 'light' }, h('div', { class: 'ins' }, svg('lamp', H.lightDial.el, g('path', { class: 'foot', d: 'M-13 40H13M-9 44H9' })), H.flame), h('div', { class: 'tx' }, h('div', { class: 'rowb' }, H.lightN.el, h('span', { class: 'un' }, 'light'), H.gain), H.lightT));
    // flight
    H.thr = new Dial({ n: 54, r: 40, len: 5, every: 27, big: 7, cls: 'ivory' }); H.pul = new Dial({ n: 44, r: 33.5, len: 2.6, cls: 'ice' }); H.spd = new Digits('n2'); H.spdU = h('span', { class: 'un' }); H.alt = new Digits('n1'); H.altU = h('span', { class: 'un' }); H.fly = h('div', { class: 'fly' }, h('div', { class: 'tx' }, h('div', { class: 'rowb' }, H.alt.el, H.altU), H.altL = h('div', { class: 'lb' }, 'Altitude')), h('div', { class: 'ins' }, svg('speed', H.thr.el, H.pul.el), h('div', { class: 'sp-n' }, H.spd.el, H.spdU)));
    // jetpack fuel, only while it is being used or refilling
    H.fuelD = new Dial({ n: 40, r: 38, len: 6, cls: 'ivory' }); H.fuel = h('div', { class: 'fuel' }, h('div', { class: 'tx' }, h('div', { class: 'lb' }, 'Jetpack')), h('div', { class: 'ins' }, svg('jet', H.fuelD.el, g('path', { class: 'jetg', d: 'M-13-1L0-15L13-1M-13 13L0-1L13 13' }))));
    // middle
    H.ret = g('svg', { class: 'ret', viewBox: '-30 -30 60 60' }, g('g', { class: 'r-ship' }, g('path', { class: 'ha', d: RET }), g('path', { class: 'ln', d: RET })), g('circle', { class: 'r-dot ha2', r: 2.7 }), g('circle', { class: 'r-dot', r: 1.5 }));
    H.keyD = new Dial({ n: 32, from: 0, to: TAU, r: 21, len: 3.6, cls: 'amber' }); H.keyT = h('span', { class: 'kt' }); H.prText = h('span', { class: 'pt-t' }); H.prompt = h('div', { class: 'prompt' }, h('div', { class: 'pk' }, g('svg', { viewBox: '-27 -27 54 54' }, g('circle', { class: 'face', r: 26 }), g('circle', { class: 'rim', r: 18.6 }), H.keyD.el), H.keyT), H.prText);
    H.pullD = new Dial({ n: 48, from: 0, to: TAU, r: 21.5, len: 4, cls: 'amber' }); H.ret.appendChild(g('g', { class: 'r-pull' }, g('circle', { class: 'pb-g', r: 23.5 }), H.pullD.el)); H.hits = h('div', { class: 'hits' }); H.hitA = [];
    H.barL = new Scale(72); H.barN = h('div', { class: 'nm' }); H.barT = h('div', { class: 'lb' }); H.barG = h('div', { class: 'bg' }, glyph('lantern', 'lit'), glyph('warden')); H.bar = h('div', { class: 'fight' }, H.barG, h('div', { class: 'tx' }, H.barN, H.barL.el, H.barT));
    H.hint = h('div', { class: 'hint' }); H.markers = h('div', { class: 'markers' }); H.el = h('div', { class: 'hud', 'aria-hidden': 'true' }, H.markers, H.hits, H.ret, H.place, H.light, H.fly, H.fuel, H.bar, H.prompt, H.hint); this.root.appendChild(H.el);
    this.lv = null; this.slow = 0; this.lt = 0; this.hudOn = false; this.gainN = 0; this.gainT = -1e9;
  }
  // Called every frame. Null hides the display. Anything missing from the state is simply not shown.
  hud(st) {
    const H = this.H, on = !!st; if (on !== this.hudOn) { this.hudOn = on; H.el.classList.toggle('show', on); } this.last = st || null; if (!st) return;
    const t = now(), dt = clamp((t - this.lt) / 1000, 0, 0.1), beat = t - this.slow > 80; this.lt = t; if (beat) this.slow = t; const ship = this.flying = st.mode === 'ship', b = st.body;
    // light: the number rolls to its new value
    const L = Math.max(0, num(st.light)), max = Math.max(1, num(st.lightMax, 300)); if (this.lv === null) { this.lv = L; this.lw = L; } if (L !== this.lw) { const d = Math.round(L - this.lw); this.lw = L; if (d) { const more = t - this.gainT < 1300 && d > 0 === this.gainN > 0; this.gainN = more ? this.gainN + d : d; this.gainT = t; text(H.gain, (d > 0 ? '+' : '\u2212') + Math.abs(this.gainN)); flag(H.gain, 'less', d < 0); H.gain.style.animationDelay = more ? '-.5s' : '0s'; this.flash(H.gain); if (d > 0 && !more) this.flash(H.light); } }
    if (this.lv !== L) { const s = (L - this.lv) * (1 - Math.exp(-6 * dt)); this.lv = this.still || Math.abs(L - this.lv) < 0.6 ? L : this.lv + s; } const li = Math.round(this.lv);
    if (li !== this.li || max !== this.lm) { this.li = li; this.lm = max; H.lightN.set(String(li)); H.lightDial.set(li / max); const q = sat(li / max), s = (0.5 + 0.5 * Math.sqrt(q)).toFixed(3); H.flame.style.setProperty('--k', s); flag(H.flame, 'cold', li < 1); }
    const cost = Math.max(1, num(st.cost, 100)), jumps = Math.floor(L / cost), low = num(st.danger) > 0.05 && L < Math.min(60, max * 0.2), say = low ? -1 - cost : L + cost * 1e4; flag(H.light, 'low', low); if (this.lj !== say) { this.lj = say; text(H.lightT, low ? 'Your light is fading' : jumps ? `Enough for ${word(jumps)} jump${jumps > 1 ? 's' : ''}` : `${Math.ceil(cost - L)} short of a jump`); }
    // place
    flag(H.place, 'off', !b); if (b) { text(H.name, String(b.name ?? '')); text(H.label, String(b.label ?? '')); const tm = num(st.time, 0.5), q = Math.round((tm - Math.floor(tm)) * 720) / 2; if (q !== this.hr) { this.hr = q; tf(H.wheel, `rotate(${q - 180}deg)`); const day = sat(Math.cos((q - 180) / 57.2958) * 2.2 + 0.35); op(H.sky, (0.12 + 0.5 * day).toFixed(2)); flag(H.place, 'dark', day < 0.25); } }
    const la = Array.isArray(st.lanterns) ? st.lanterns : [], n = Math.min(la.length, 12); if (n > H.pips.length) while (H.pips.length < n) { const p = glyph('lantern', 'pip'); H.pips.push(p); H.row.appendChild(p); } flag(H.row, 'off', !n); for (let i = 0; i < H.pips.length; i++) { flag(H.pips[i], 'off', i >= n); flag(H.pips[i], 'lit', i < n && la[i] && la[i].lit); }
    // flight and jetpack
    flag(H.fly, 'off', !ship); if (ship) { H.thr.set(st.throttle); flag(H.fly, 'boost', num(st.boost) > 0.05); const pu = num(st.pulse); H.pul.set(pu); flag(H.fly, 'pulse', st.canPulse || pu > 0.02); if (beat) { const s = fmtSpeed(st.speed), a = fmtDist(st.alt); H.spd.set(s[0]); text(H.spdU, s[1]); H.alt.set(a[0]); text(H.altU, a[1]); flag(H.alt.el, 'none', !a[0]); } }
    const fu = num(st.fuel, 1); if (fu < 0.985) this.fuelT = t; flag(H.fuel, 'off', ship || !(t - (this.fuelT ?? -1e9) < 900)); H.fuelD.set(fu); flag(H.fuel, 'low', fu < 0.2);
    // middle
    const pull = sat(num(st.gather)); H.pullD.set(pull); flag(H.ret, 'pull', pull > 0.01); flag(H.ret, 'full', pull > 0.985); const r = st.reticle; flag(H.ret, 'off', !r && !(pull > 0.01)); flag(H.ret, 'ship', r === 'ship' || (r === true && ship)); flag(H.ret, 'focus', r === 'focus' || !!st.prompt);
    const p = st.prompt; flag(H.prompt, 'off', !p); if (p) { const k = String(p.key ?? ''); text(H.keyT, k); flag(H.prompt, 'long', k.length > 2); flag(H.prompt, 'nokey', !k); text(H.prText, String(p.text ?? '')); flag(H.prompt, 'hold', p.progress != null); H.keyD.set(p.progress); }
    const hi = st.hint ? (typeof st.hint === 'string' ? st.hint : String(st.hint.text ?? '')) : ''; if (hi !== this.hi) { this.hi = hi; flag(H.hint, 'off', !hi); if (hi) { H.hint.textContent = ''; H.hint._t = null; for (const q of parseHint(hi)) H.hint.appendChild(q.key ? chip(q.key) : document.createTextNode(q)); this.flash(H.hint); } }
    const f = st.fight; flag(H.bar, 'off', !f); flag(this.root, 'fighting', f); if (f) { const n = Math.round(num(f.step)), of = Math.round(num(f.steps)), cold = f.kind === 'warden', w = cold ? 'Stage' : 'Wave'; text(H.barN, String(f.name ?? (cold ? 'The warden' : 'Keep the flame alive'))); text(H.barT, f.text != null ? String(f.text) : of > 1 && n > 0 ? `${w} ${word(Math.min(n, of))} of ${word(of)}` : ''); flag(H.bar, 'cold', cold); H.barL.set(f.value, of > 1 ? of : 1); }
    this.markers(Array.isArray(st.markers) ? st.markers : [], dt, beat);
  }
  // A blow from somewhere: a cold arc round the middle, on the side it came from. angle in radians, 0 ahead, clockwise; k 0..1 how hard.
  hit(angle = 0, k = 0.5) { const H = this.H; let e = H.hitA.length < 4 ? null : H.hitA.shift(); if (!e) { e = g('svg', { class: 'hitarc', viewBox: '-200 -200 400 400' }, g('path', { class: 'ha', d: HIT }), g('path', { class: 'ln', d: HIT })); H.hits.appendChild(e); } H.hitA.push(e); e.style.transform = `rotate(${(num(angle) * 57.2958).toFixed(1)}deg)`; e.style.setProperty('--k', (0.45 + 0.55 * sat(num(k, 0.5))).toFixed(2)); this.flash(e); }
  flash(n) { n.classList.remove('go'); void (n.offsetWidth ?? n.getBoundingClientRect()); n.classList.add('go'); }
  markers(list, dt, beat) {
    const W = this.w, Hh = this.h, u = this.u, cx = W / 2, cy = Hh / 2, rx = Math.max(60, cx - 52 * u), rt = Math.max(50, cy - 56 * u), rb = Math.max(50, cy - 192 * u), k = this.still ? 1 : 1 - Math.exp(-9 * dt), S = ++this.stamp, M = this.marks;
    for (let i = 0; i < list.length && i < 40; i++) {
      const q = list[i]; if (!q || q.id == null) continue; let m = M.get(q.id); if (m && m.s === S) continue; const kind = KINDS[q.kind] ? q.kind : 'other';
      if (!m || m.kind !== kind) { if (m) this.shed(q.id, m); m = (this.spare[kind] || (this.spare[kind] = [])).pop() || this.mark(kind); m.e = q.on ? 0 : 1; m.a = null; m.dt = null; m.sh = m.to = 0; M.set(q.id, m); this.H.markers.appendChild(m.el); }
      m.s = S; let x = num(q.x, 0.5) * W, y = num(q.y, 0.5) * Hh, dx = x - cx, dy = y - cy; if (!dx && !dy) dy = 1; let an = Math.atan2(dy, dx); // off view: slide round an ellipse that clears the instruments
      if (!q.on && !this.flying && Math.sin(an) > 0.22) { const c = dx / Math.hypot(dx, dy); if (!m.side || Math.abs(c) > 0.2) m.side = c < 0 ? -1 : 1; an = m.side > 0 ? 0.22 : Math.PI - 0.22; } // on foot, a thing behind you points to the side to turn to, not at your boots
      if (m.a === null) m.a = an; else { let d = an - m.a; d -= Math.round(d / TAU) * TAU; m.a = q.on && m.e < 0.02 ? an : m.a + d * k; } m.e += ((q.on ? 0 : 1) - m.e) * k; if (Math.abs(m.e - (q.on ? 0 : 1)) < 0.01) m.e = q.on ? 0 : 1;
      m.sh += (m.to - m.sh) * k; if (m.e > 0) { const c = Math.cos(m.a + m.sh), s = Math.sin(m.a + m.sh), ry = s > 0 ? rb : rt, l = 1 / Math.sqrt((c / rx) ** 2 + (s / ry) ** 2), ex = cx + c * l, ey = cy + s * l; x = clamp(x, 0, W); y = clamp(y, 0, Hh); x += (ex - x) * m.e; y += (ey - y) * m.e; }
      m.x = x; m.y = y; tf(m.el, `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`); flag(m.el, 'off', m.e > 0.5); flag(m.el, 'gone', m.e > 0.5 && (kind === 'creature' || kind === 'crystal')); flag(m.el, 'high', m.e > 0.5 && Math.sin(m.a) > 0.5); if (m.e > 0.5) tf(m.arrow, `rotate(${Math.round(m.a * 57.2958)}deg)`);
      if (m.wind) { const v = Math.round(sat(num(q.k)) * 24) / 24; op(m.wind, v ? (0.35 + 0.65 * v).toFixed(2) : '0'); tf(m.wind, `scale(${(2.3 - 1.3 * v).toFixed(3)})`); flag(m.el, 'strike', v > 0.8); } // a blow being drawn back: a ring closes on the mark, and lands with it
      flag(m.el, 'lit', q.lit || q.friend); flag(m.el, 'goal', q.goal); if (m.g = !!q.goal, (q.col ? q.col.join() : '') !== (m.cl || '')) { m.cl = q.col ? q.col.join() : ''; flag(m.el, 'own', !!q.col); if (q.col) m.el.style.setProperty('--c', hue(q.col)); } flag(m.el, 'dim', q.dim); flag(m.el, 'under', this.covered(x / u, y / u, W / u, Hh / u)); m.d = num(q.dist, Infinity); m.n = q.name ? String(q.name) : ''; text(m.name, m.n);
      if (beat || m.dt === null) { const f = q.dist == null ? '' : fmtDist(q.dist), s = f && f[0] ? f[0] + ' ' + f[1] : ''; if (s !== m.dt) { m.dt = s; text(m.dist, s); } }
    }
    for (const [id, m] of M) if (m.s !== S) this.shed(id, m);
    if (t5(this)) { this.spread(rx, rt, rb); this.label(cx, cy); }
  }
  // True where a marker would lie behind an instrument, a card or an announcement. All in units.
  covered(x, y, w, h) {
    const c = Math.abs(x - w / 2), st = this.last || {}, top = Math.max(h * 0.17, 160); if (x < 320 && (y < 124 || y > h - 146)) return true; if (this.flying ? x > w - 300 && y > h - 166 : st.fuel < 0.985 && x > w - 190 && y > h - 126) return true;
    return (this.shown > 0 && x > w - 396 && y < 58 + this.shown * 126) || (st.fight && c < 330 && y < 98) || (this.heraldNow && c < 310 && y > top - 30 && y < top + 236) || (c < 220 && ((st.prompt && y > h - 178 && y < h - 84) || (st.hint && y > h - 96)));
  }
  mark(kind) { const name = h('span', { class: 'mn' }), dist = h('span', { class: 'md' }), arrow = g('svg', { class: 'arrow', viewBox: '-26 -26 52 52' }, g('path', { class: 'ha', d: 'M18-5L23.5 0L18 5' }), g('path', { class: 'ln', d: 'M18-5L23.5 0L18 5' })); const wind = /^(foe|hunter|warden)$/.test(kind) ? g('svg', { class: 'wind', viewBox: '-26 -26 52 52' }, g('path', { class: 'ha', d: RING }), g('path', { class: 'ln', d: RING })) : null; return { kind, name, dist, arrow, wind, el: h('div', { class: 'mk k-' + kind }, wind, arrow, glyph(kind), h('div', { class: 'ml' }, name, dist)) }; }
  shed(id, m) { this.marks.delete(id); m.el.remove(); const s = this.spare[m.kind] || (this.spare[m.kind] = []); if (s.length < 12) s.push(m); }
  // Things that lie the same way slide apart along the edge, so each can be read.
  spread(rx, rt, rb) {
    const L = []; for (const m of this.marks.values()) { m.to = 0; if (m.e > 0.5 && m.kind !== 'creature' && m.kind !== 'crystal') L.push(m); } if (L.length < 2) return; L.sort((a, b) => a.a - b.a || (a.n < b.n ? -1 : 1));
    const gap = Math.min(66 * this.u, 0.8 * (2 * rx + rt + rb) * 1.5 / L.length); for (let p = 0; p < 24; p++) for (let i = 0; i < L.length; i++) { const m = L[i], o = L[(i + 1) % L.length], last = i === L.length - 1; if (last && L.length === 2) break; let d = o.a + o.to - m.a - m.to + (last ? TAU : 0); if (d > 1) continue; const a = m.a + m.to + d / 2, c = Math.cos(a), s = Math.sin(a), ry = s > 0 ? rb : rt, l = 1 / Math.sqrt((c / rx) ** 2 + (s / ry) ** 2), need = gap / Math.max(40, Math.hypot(l, l ** 3 * c * s * (1 / ry ** 2 - 1 / rx ** 2))); if (d < need) { d = (need - d) / 2; m.to -= d; o.to += d; } }
  }
  // Five times a second: decide which labels to show so that they never pile up.
  label(cx, cy) {
    const u = this.u, all = [...this.marks.values()], best = new Map(), near = 150 * u, pull = num(this.last && this.last.gather) > 0.01; for (const m of all) { m.c = m.e < 0.5 ? Math.hypot(m.x - cx, m.y - cy) : 1e6; m.foe = m.kind === 'foe' || m.kind === 'hunter'; if (m.kind === 'creature' || m.kind === 'crystal') { const b = best.get(m.n); if (!b || m.d < b.d) best.set(m.n, m); } }
    all.sort((a, b) => a.c - b.c || a.d - b.d); const used = []; for (const m of all) { if (m.foe || !(m.n || m.dt)) { flag(m.el, 'mute', true); continue; } const small = m.kind === 'creature' || m.kind === 'crystal', full = m.g || m.kind === 'body' || m.kind === 'ship' || m.kind === 'warden' || m.c < near || (small && best.get(m.n) === m); let show = small ? full && m.e < 0.5 : true; if (show) { const w = Math.max(full ? m.n.length * 8.2 : 0, 58) * u / 2, tall = (full ? 38 : 20) * u, aim = this.flying && m.e < 0.5 && Math.abs(m.x - cx) < w + 26 * u && m.y > cy - 72 * u && m.y < cy + 14 * u, span = up => (up ? [m.y - 14 * u - tall, m.y - 14 * u] : [m.y + 14 * u, m.y + 14 * u + tall]), hits = ([a, b]) => used.some(o => Math.abs(o[0] - m.x) < o[1] + w && o[2] < b && o[3] > a) || all.some(o => o !== m && !o.foe && Math.abs(o.x - m.x) < w + 13 * u && o.y + 13 * u > a && o.y - 13 * u < b); /* neither on another label nor on another mark */ let up = aim || (m.e > 0.5 && Math.sin(m.a) > 0.5); if (!small && m.e < 0.5 && hits(span(up)) && !hits(span(!up))) up = !up; const [y0, y1] = span(up); flag(m.el, 'aim', m.e < 0.5 && up); if (pull && Math.abs(m.x - cx) < w + 46 * u && y0 < cy + 46 * u && y1 > cy - 46 * u) show = false; if (hits([y0, y1])) show = false; if (show) used.push([m.x, w, y0, y1]); } flag(m.el, 'named', full); flag(m.el, 'mute', !show); }
  }

  /* ================= news ================= */
  // Forget everything still waiting to be announced (done by itself when the title or loading screen opens).
  clear() { this.jobs.length = this.queue.length = this.heralds.length = this.toasts.length = 0; this.shown = 0; this.dealing = false; this.crown(null); this.cards.textContent = this.toastEl.textContent = this.heraldEl.textContent = ''; }
  toast(s) {
    s = String(s ?? ''); if (!s) return; this.say(s); const old = this.toasts.find(t => t.s === s); if (old) { old.till++; this.flash(old.el); this.after(3.4, () => this.endToast(old)); return; } const t = { s, till: 1, el: h('div', { class: 'toast' }, parseHint(s).map(q => (q.key ? chip(q.key) : q))) }; this.toasts.push(t); this.toastEl.appendChild(t.el); if (this.toasts.length > 3) { this.toasts[0].till = 1; this.endToast(this.toasts[0]); } this.after(3.4, () => this.endToast(t));
  }
  endToast(t) { if (--t.till > 0) return; const i = this.toasts.indexOf(t); if (i >= 0) { this.toasts.splice(i, 1); this.drop(t.el); } }
  // Finds arrive as cards. Places get a wider announcement in the middle of the sky.
  discover(o) { o = o || {}; const k = String(o.kind ?? ''); if (PLACE.test(k)) { this.heralds.push({ ...o, kind: k }); this.herald(); } else { this.queue.push({ ...o, kind: k }); this.deal(); } }
  deal() {
    const room = this.h / this.u < 760 ? 2 : 3; if (!this.queue.length || this.shown >= room || this.dealing) return; const o = this.queue.shift(), title = String(o.title ?? ''), r = Math.round(num(o.reward)); this.shown++; this.dealing = true;
    const pic = new Plate(o, { warm: true }), el = h('article', { class: 'card' }, h('div', { class: 'art' }, pic.el), h('div', { class: 'tx' }, o.kind && h('div', { class: 'lb' }, cap(o.kind)), h('div', { class: 'nm' }, title), o.sub && h('div', { class: 'sb' }, String(o.sub))), r > 0 && h('div', { class: 'rw' }, flame('sm'), h('span', null, '+' + r)));
    this.cards.appendChild(el); pic.show(); this.say(`${cap(o.kind || 'Found')}: ${title}${r > 0 ? `, ${r} light` : ''}`); this.after(0.42, () => { this.dealing = false; this.deal(); }); this.after(this.queue.length > 2 ? 3.6 : 5.6, () => { this.shown--; this.drop(el, 460); this.after(0.3, () => this.deal()); });
  }
  awaken(name, n, of = 5, lamp = '') { of = clamp(Math.round(num(of, 5)), 1, 12); n = clamp(Math.round(num(n)), 0, of); this.heralds.unshift({ kind: 'lantern', title: String(name ?? ''), n, of, lamp: String(lamp || '') }); if (this.heraldNow) { this.drop(this.heraldNow, 300); this.crown(null); this.heraldId = (this.heraldId || 0) + 1; } this.herald(); }
  crown(el) { this.heraldNow = el; flag(this.root, 'crowned', el); }
  herald() {
    if (this.heraldNow || !this.heralds.length) return; const o = this.heralds.shift(), id = (this.heraldId = (this.heraldId || 0) + 1), lamp = o.kind === 'lantern', all = lamp && o.n >= o.of, r = Math.round(num(o.reward)), title = lamp && !all && o.lamp ? o.lamp : String(o.title ?? '');
    const on = lamp && o.lamp && !all ? ` on ${o.title}` : ''; const sub = lamp ? (all ? `All ${word(o.of)} lanterns burn` : `${cap(word(o.n))} of ${word(o.of)} lanterns ${o.n === 1 ? 'burns' : 'burn'}${on}`) : cap(o.sub); const world = LOOK[String(o.sub ?? '').replace(/ world$/i, '').toLowerCase()], row = lamp ? h('div', { class: 'lamps' }, Array.from({ length: o.of }, (_, i) => h('span', { class: 'lp' + (i < o.n ? ' lit' : '') + (i === o.n - 1 ? ' new' : '') }, glyph('lantern')))) : h('div', { class: 'art' }, /fall/i.test(o.kind) ? glyph('lantern') : DARK.test(o.kind) ? glyph('warden') : world ? orb(String(o.sub).replace(/ world$/i, '')) : plate(title, o.kind));
    const el = h('div', { class: 'herald' + (all ? ' all' : '') + (lamp ? ' lamp' : '') + (DARK.test(o.kind) ? ' cold' : '') }, all && g('svg', { class: 'burst', viewBox: '-300 -300 600 600' }, g('path', { d: tickPath(180, 0, TAU, 190, i => (i % 15 ? (i % 5 ? 10 : 20) : 36)) }), g('path', { d: tickPath(120, 0, TAU, 222, i => (i % 10 ? 4 : 0)) })), row, h('div', { class: 'rule' }, h('i')), h('h2', null, all ? `${title} is awake` : title), h('p', null, sub, r > 0 && h('span', { class: 'rw' }, flame('sm'), '+' + r)));
    this.crown(el); this.heraldEl.appendChild(el); this.say(`${title}. ${sub}`); this.after(all ? 8 : 5.4, () => { if (this.heraldId !== id) return; this.drop(el, 900); this.crown(null); this.after(0.5, () => this.herald()); });
  }

  /* ================= screens ================= */
  // root: replaces every open screen. Otherwise it lies on top, and closing it brings back what was below.
  screen(name, o, build) {
    let p = this.stack.find(q => q.name === name); const again = !!p; if (p) while (this.top !== p) this.pull(this.top); else { if (o.root) while (this.top) this.pull(this.top); else this.keep(this.top); delete this.memory[name]; p = { name }; }
    const old = p.el; if (again) call(p.stop); const el = h('section', { class: `pn p-${name}${again ? ' again' : ''}`, role: 'dialog', 'aria-label': o.label || name, tabindex: -1 }); Object.assign(p, { el, lay: null, key: null, stop: null, back: null, first: null, sub: null }, o); build(el, p); if (old && again) { this.layer.insertBefore(el, old); old.remove(); } else { if (this.top) this.top.el.classList.add('beneath'); this.layer.appendChild(el); this.stack.push(p); }
    if (name === 'title' || name === 'loading') { this.clear(); this.lv = null; } this.root.classList.add('busy'); flag(this.root, 'photo', name === 'photo'); call(p.lay); if (name !== 'photo' && name !== 'loading') this.focus(p); return p;
  }
  // Remember where the keyboard was, for when a screen is uncovered again. A freshly opened screen starts at its own first choice.
  keep(p) { const a = p && document.activeElement; if (a && a.getAttribute && p.el.contains(a)) { const id = a.getAttribute('data-id'); if (id) this.memory[p.name] = id; } }
  focus(p, el) { const id = this.memory[p.name], f = el || (id && this.stops(p).find(e => e.getAttribute('data-id') === id)) || p.first || this.stops(p)[0] || p.el; try { f.focus({ preventScroll: true }); } catch { /* fine */ } call(f._active); }
  pull(p) { const i = this.stack.indexOf(p); if (i < 0) return; this.keep(p); this.stack.splice(i, 1); call(p.stop); p.el.setAttribute('inert', ''); this.drop(p.el, p.name === 'loading' ? 1300 : 320); const t = this.top; if (t) { t.el.classList.remove('beneath'); } else this.root.classList.remove('busy'); flag(this.root, 'photo', t && t.name === 'photo'); }
  // Close one screen from the inside, then tell the game.
  leave(p, fn, ...a) { if (!this.stack.includes(p)) return; this.pull(p); const t = this.top; if (t && t.name !== 'photo') this.focus(t); call(fn, ...a); }
  // Tell the game first; if it did not change the screen itself, close it.
  act(p, fn, ...a) { call(fn, ...a); if (this.stack.includes(p) && this.top === p) while (this.top) this.pull(this.top); }
  close() { while (this.top) this.pull(this.top); try { const a = document.activeElement; if (a && a.blur && this.root.contains(a)) a.blur(); } catch { /* fine */ } }
  stops(p) { return [...(p.sub || p.el).querySelectorAll('[data-id]')].filter(e => !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e.getAttribute('data-id') && !e._hid); }

  // True when the key was used. Browser shortcuts and keys that mean nothing here are left alone.
  key(e) {
    const p = this.top; if (!e || !p || p.name === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return false; const c = e.code || e.key || '', a = document.activeElement, inside = a && a !== p.el && p.el.contains(a) ? a : null;
    if (inside && inside._key && inside._key(c, e)) return true; if (p.key && p.key(c, e)) return true;
    if (c === 'Escape') { if (!p.back) return false; if (!e.repeat) p.back(); return true; }
    if (c === 'Tab') { const s = this.stops(p); if (!s.length) return true; const i = s.indexOf(inside); this.go(s[(i + (e.shiftKey ? -1 : 1) + s.length + (i < 0 && e.shiftKey ? 1 : 0)) % s.length]); return true; }
    if (p.name === 'photo' && !inside) return false;
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!inside) return false; if (!e.repeat) { this.synth = true; try { inside.click(); } finally { this.synth = false; this.acted = now(); } } return true; }
    if (p.name === 'photo' && !/^Arrow/.test(c)) return false; const d = NAV[c]; if (!d) return false; const n = this.toward(p, inside, d); if (n) this.go(n); return true;
  }
  go(el) { el.focus({ preventScroll: true }); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); call(el._active); }
  // The nearest stop in a direction; a plain list wraps round at its ends.
  toward(p, from, d) {
    const s = this.stops(p); if (!s.length) return null; if (!from) return s[0]; const c = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, o = c(from); let best = null, bs = Infinity; for (const e of s) { if (e === from) continue; const q = c(e), x = q[0] - o[0], y = q[1] - o[1], f = x * d[0] + y * d[1], w = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (f < 6 || (p.name === 'map' && w > f * 2.2)) continue; const k = f + w * 2.4; if (k < bs) { bs = k; best = e; } } if (!best && p.wrap && d[1]) best = d[1] > 0 ? s[0] : s[s.length - 1]; return best;
  }
  // A button that answers mouse and keyboard once, however the browser reports them.
  button(id, cls, fn, ...kids) { const b = h('button', { type: 'button', class: cls, 'data-id': id }, ...kids); b.addEventListener('click', e => { if (!this.synth && e && e.detail === 0 && now() - (this.acted || -1e9) < 300) return; if (b.getAttribute('aria-disabled') === 'true') return; fn(e); }); return b; }

  /* ----- loading ----- */
  loading(p, line) {
    p = sat(num(p)); let s = this.top; if (!s || s.name !== 'loading') { s = this.screen('loading', { root: true, label: 'Loading' }, (el, q) => { q.dial = new Dial({ n: 120, from: 0, to: TAU, r: 104, len: 9, every: 10, big: 16, cls: 'amber' }); q.fl = flame('huge'); q.line = h('p', { role: 'status' }); put(el, [h('div', { class: 'lo' }, h('div', { class: 'ring' }, g('svg', { viewBox: '-130 -130 260 260', 'aria-hidden': 'true' }, g('circle', { class: 'hair', r: 98 }), g('circle', { class: 'hair', r: 126 }), g('g', { class: 'weave' }, g('path', { d: rosette('farlantern', 'creature').slice(0, 6).join('') })), q.dial.el, g('path', { class: 'blades', d: BLADES, transform: 'translate(0 6) scale(3.3)' })), q.fl), h('div', { class: 'wm' }, 'Farlantern'), q.line)]); }); }
    s.dial.set(p); s.fl.style.setProperty('--k', (0.28 + 0.72 * p).toFixed(3)); if (line != null) text(s.line, String(line)); flag(s.el, 'long', String(line ?? '').length > 60);
  }

  /* ----- the curved scale used by the title and pause menus ----- */
  limb(el, p, items, { cy = 0.6, gap = 56, R = 470, out = 142 } = {}) {
    const ring = g('g', { class: 'turn' }, g('path', { class: 't1', d: tickPath(720, 0, TAU, R, i => (i % 5 ? 7 : 0)) }), g('path', { class: 't2', d: tickPath(144, 0, TAU, R, i => (i % 2 ? 12 : 20)) })), frame = g('g', null, g('circle', { class: 'hair', r: R }), g('circle', { class: 'hair dim', r: R + 25 }), g('circle', { class: 'hair dim', r: R - 9 }), ring), svg = g('svg', { class: 'limb', 'aria-hidden': 'true' }, frame), beam = h('div', { class: 'ptr' }, flame('mid')), nav = h('div', { class: 'items', role: 'menu' }); let cur = -1;
    const n = items.length, ang = i => (i - (n - 1) / 2) * gap / R, pick = i => { if (cur === i) return; const o = btn[cur]; if (o) { o.classList.remove('cur'); if (o._ask) { o._ask = false; o.classList.remove('ask'); text(o._l, items[cur].text); } } cur = i; btn[i].classList.add('cur'); const a = ang(i) * 57.2958; beam.style.transform = `rotate(${a.toFixed(2)}deg) translateX(${((R - 24) * this.u).toFixed(1)}px) rotate(${(-a).toFixed(2)}deg)`; ring.style.transform = `rotate(${(a * -0.62).toFixed(2)}deg)`; };
    const btn = items.map((it, i) => { const l = h('span', { class: 'l' }, it.text), by = it.note && h('span', { class: 'nt' }, it.mark && glyph(it.mark, it.lit ? 'lit' : ''), it.note); l._t = it.text; const b = this.button(it.id, 'mi', () => { if (it.ask && !b._ask) { pick(i); b._ask = true; b.classList.add('ask'); text(l, it.ask); return; } it.fn(); }, l, by); if (it.col) b.style.setProperty('--c', hue(it.col)); b._l = l; b._active = () => pick(i); b.setAttribute('role', 'menuitem'); b.addEventListener('pointermove', e => { if (cur === i || !(e.movementX || e.movementY)) return; b.focus({ preventScroll: true }); pick(i); }); b.addEventListener('focus', () => pick(i)); nav.appendChild(b); return b; });
    put(el, [svg, beam, nav]); p.wrap = true; p.first = btn[0]; p.lay = () => { const u = this.u, X = (out - R) * u, Y = this.h * cy; frame.setAttribute('transform', `translate(${X.toFixed(1)} ${Y.toFixed(1)}) scale(${u.toFixed(4)})`); beam.style.left = X.toFixed(1) + 'px'; beam.style.top = Y.toFixed(1) + 'px'; const hd = el.querySelectorAll('header')[0], dy = Y - num(hd && hd.offsetTop + hd.offsetHeight), e = (R + 25) * u; if (hd) hd.style.left = Math.max(96 * u, Math.abs(dy) < e ? X + Math.sqrt(e * e - dy * dy) + 22 * u : 0).toFixed(1) + 'px'; // in a low window the heading steps clear of the scale
      btn.forEach((b, i) => { const a = ang(i); b.style.left = (X + Math.cos(a) * (R + 44) * u).toFixed(1) + 'px'; b.style.top = (Y + Math.sin(a) * R * u).toFixed(1) + 'px'; b.style.setProperty('--i', i); }); const c = cur; cur = -1; pick(c < 0 ? 0 : c); };
  }
  title({ canContinue, onStart, onContinue, onSettings } = {}) {
    this.screen('title', { root: true, label: 'Farlantern' }, (el, p) => {
      put(el, [h('div', { class: 'shade' }), h('header', null, h('h1', { 'aria-label': 'Farlantern' }, h('span', { 'aria-hidden': 'true' }, 'Far', h('span', { class: 'ell' }, 'l', flame('dot')), 'antern')), h('p', null, 'Every world kept five lanterns. Go and light them again.'))]);
      const it = []; if (canContinue) it.push({ id: 'continue', text: 'Continue', fn: () => this.act(p, onContinue) }); it.push({ id: 'start', text: canContinue ? 'New journey' : 'Begin', ask: canContinue && 'Leave the old journey behind?', fn: () => this.act(p, onStart) }, { id: 'settings', text: 'Settings', fn: () => call(onSettings) }, ...this.full(), { id: 'controls', text: 'Controls', fn: () => this.controls() }); this.limb(el, p, it, { cy: 0.66 });
    });
  }
  full() { return Full.can() ? [{ id: 'full', text: Full.on() ? 'Leave full screen' : 'Full screen', fn: () => Full.toggle() }] : []; }
  // Where to? places: [{id, kind, name, col, lit, dist}], goal: the one chosen now.
  guide({ world, places, goal = '', onPick, onClose } = {}) {
    this.screen('guide', { root: true, label: 'Where to?' }, (el, p) => {
      const L = (places || []).filter(Boolean).slice(0, 12), dark = L.filter(q => q.kind === 'lantern' && !q.lit).length; p.back = () => this.act(p, onClose);
      put(el, [h('div', { class: 'shade' }), h('header', null, h('h2', null, 'Where to?'), h('p', null, [world ? world + ', ' : '', dark ? `${word(dark)} ${dark === 1 ? 'lantern' : 'lanterns'} still dark` : 'every lantern lit']))]);
      const it = L.map(q => ({ id: q.id, text: q.name, mark: q.kind, lit: q.lit, col: q.col, note: [fmtDist(q.dist).join(' '), q.kind === 'lantern' && (q.lit ? 'lit' : 'dark'), q.id === goal && 'you are being led here'].filter(Boolean).join(', '), fn: () => this.act(p, onPick, q.id) })); if (goal) it.push({ id: 'none', text: 'Stop leading me', fn: () => this.act(p, onPick, '') }); it.push({ id: 'close', text: 'Back', fn: p.back });
      this.limb(el, p, it, { cy: 0.6, gap: 60 }); p.key = (c, e) => { if (c !== 'KeyG') return false; if (!e.repeat) p.back(); return true; };
    });
  }
  pause({ onResume, onSettings, onMap, onGuide, onJournal, onPhoto, onTitle } = {}) {
    this.screen('pause', { root: true, label: 'Paused' }, (el, p) => {
      const s = this.last, b = s && s.body, lit = s && Array.isArray(s.lanterns) ? s.lanterns.filter(l => l && l.lit).length : 0, of = s && Array.isArray(s.lanterns) ? s.lanterns.length : 0; put(el, [h('div', { class: 'shade' }), h('header', null, h('h2', null, b && b.name ? b.name : 'Paused'), h('p', null, b && b.name ? ['Paused', of ? `, ${lit === of ? 'every lantern lit' : `${word(lit)} of ${word(of)} lanterns lit`}` : ''] : 'Take your time'), of > 0 && h('div', { class: 'pips' }, s.lanterns.slice(0, 12).map(l => glyph('lantern', 'pip' + (l && l.lit ? ' lit' : '')))))]); p.back = () => this.act(p, onResume);
      this.limb(el, p, [{ id: 'resume', text: 'Resume', fn: p.back }, onGuide && { id: 'guide', text: 'Lead me to', fn: () => onGuide() }, onMap && { id: 'map', text: 'Star chart', fn: () => onMap() }, onJournal && { id: 'journal', text: 'Journal', fn: () => onJournal() }, onPhoto && { id: 'photo', text: 'Photo mode', fn: () => onPhoto() }, onSettings && { id: 'settings', text: 'Settings', fn: () => onSettings() }, ...this.full(), { id: 'controls', text: 'Controls', fn: () => this.controls() }, onTitle && { id: 'title', text: 'Title screen', fn: () => this.act(p, onTitle) }].filter(Boolean), { cy: 0.59, gap: 50 });
    });
  }

  /* ----- parts of a form ----- */
  slider(o) {
    const N = o.ticks || 41, tk = Array.from({ length: N }, (_, i) => h('i', { class: i % 10 === 0 ? 'mj' : '' })), knob = h('b', null, flame('sm')), val = h('span', { class: 'val' }), track = h('div', { class: 'track' }, tk, knob), el = h('div', { class: 'ctl slider', role: 'slider', tabindex: 0, 'data-id': o.id, 'aria-label': o.label, 'aria-valuemin': o.min, 'aria-valuemax': o.max }, track, o.fmt && val); let v = null, k = 0;
    const show = x => { const q = (x - o.min) / (o.max - o.min), n = Math.round(q * (N - 1)) + (q > 0 ? 1 : 0); for (let i = Math.min(n, k); i < Math.max(n, k); i++) tk[i].classList.toggle('on', i < n); k = n; knob.style.left = (q * 100).toFixed(2) + '%'; el.setAttribute('aria-valuenow', +x.toFixed(3)); if (o.fmt) { const s = o.fmt(x); text(val, s); el.setAttribute('aria-valuetext', s); } }, go = (x, tell = true) => { x = clamp(Math.round((x - o.min) / o.step) * o.step + o.min, o.min, o.max); x = +x.toFixed(5); if (x === v) return; v = x; show(x); if (tell) call(o.on, x); };
    go(clamp(num(o.value, o.min), o.min, o.max), false); let r = null; const move = e => { if (r) go(o.min + sat((e.clientX - r.left) / Math.max(1, r.width)) * (o.max - o.min)); }; el.addEventListener('pointerdown', e => { if (e.button) return; r = track.getBoundingClientRect(); try { el.setPointerCapture(e.pointerId); } catch { /* fine */ } el.focus({ preventScroll: true }); if (e.preventDefault) e.preventDefault(); move(e); }); el.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { if (r) { r = null; if (o.free) el.blur(); } });
    const big = Math.max(o.step, (o.max - o.min) / 10); el._key = (c, e) => { const s = e && e.shiftKey ? big : o.step, d = { ArrowLeft: -s, KeyA: -s, ArrowRight: s, KeyD: s, PageDown: -big, PageUp: big }[c]; if (d) { go(v + d); return true; } if (c === 'Home' || c === 'End') { go(c === 'Home' ? o.min : o.max); return true; } return false; }; el.value = () => v; el.go = go; return el;
  }
  toggle(o) { let v = !!o.value; const w = h('span', { class: 'val' }), el = this.button(o.id, 'ctl switch', () => { v = !v; show(); call(o.on, v); if (o.free) el.blur(); }, h('span', { class: 'cup' }, flame('sm')), w), show = () => { el.setAttribute('aria-checked', String(v)); flag(el, 'on', v); text(w, o.words ? o.words[+v] : v ? 'On' : 'Off'); }; el.setAttribute('role', 'switch'); el.setAttribute('aria-label', o.label); el._key = c => { const t = { ArrowLeft: false, KeyA: false, ArrowRight: true, KeyD: true }[c]; if (t === undefined) return false; if (t !== v) { v = t; show(); call(o.on, v); } return true; }; show(); return el; }
  choice(o) { let i = Math.max(0, o.options.findIndex(q => q[0] === o.value)); const opt = o.options.map((q, k) => h('span', { role: 'radio', class: 'opt', on: { click: () => go(k) } }, q[1])), el = h('div', { class: 'ctl choice', role: 'radiogroup', tabindex: 0, 'data-id': o.id, 'aria-label': o.label }, opt), show = () => opt.forEach((e, k) => { e.setAttribute('aria-checked', String(k === i)); flag(e, 'on', k === i); }), go = k => { k = clamp(k, 0, opt.length - 1); if (k === i) return; i = k; show(); call(o.on, o.options[i][0]); }; el._key = c => { const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[c]; if (!d) return false; go(i + d); return true; }; show(); return el; }

  /* ----- settings: onChange gets only what changed ----- */
  settings(values, onChange, onClose) {
    const v = { ...SETTINGS, ...(values || {}) }, row = (label, ctl, note, k = '') => h('div', { class: 'row' + k }, h('div', { class: 'rl' }, label, note && h('small', null, note)), ctl), put1 = k => x => { v[k] = x; call(onChange, { [k]: x }); }, pc = x => Math.round(x * 100) + '%';
    const S = (id, label, min, max, step, fmt, note) => row(label, this.slider({ id, label, min, max, step, value: num(v[id], SETTINGS[id]), fmt, on: put1(id) }), note), T = (id, label, note) => row(label, this.toggle({ id, label, value: v[id], on: put1(id) }), note);
    this.screen('settings', { label: 'Settings' }, (el, p) => {
      p.back = () => this.leave(p, onClose || (() => call(onChange, {}, true)));
      put(el, [h('div', { class: 'veil' }), h('div', { class: 'plate form' }, h('header', null, h('h2', null, 'Settings'), this.button('done', 'text', p.back, 'Done', chip('Esc'))), h('div', { class: 'cols' },
        h('div', null, h('h3', null, 'Picture'), row('Quality', this.choice({ id: 'quality', label: 'Quality', value: v.quality, options: [['auto', 'Auto'], ['lowest', 'Very low'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], on: put1('quality') }), 'Auto follows how fast the game runs', ' wide'), v.saver != null && row('Battery saver', this.choice({ id: 'saver', label: 'Battery saver', value: v.saver, options: [['off', 'Off'], ...(v.told || v.saver === 'battery' ? [['battery', 'On battery']] : []), ['on', 'Always']], on: put1('saver') }), 'A steady 30 frames a second, cooler and quieter', ' wide'), S('fov', 'Field of view', 45, 95, 1, x => Math.round(x) + '\u00b0'), Full.can() && row('Full screen', (p.full = this.toggle({ id: 'full', label: 'Full screen', value: Full.on(), on: x => Full.toggle(x) })), 'O does the same at any time'), T('third', 'Third person', 'See the traveller from behind'), T('hints', 'Hints', 'Short reminders at the foot of the screen'), v.danger != null && row('Danger', this.choice({ id: 'danger', label: 'Danger', value: String(v.danger).toLowerCase(), options: [['full', 'Full'], ['light', 'Light'], ['off', 'Off']], on: put1('danger') }), 'How hard the dark fights back')),
        h('div', null, h('h3', null, 'Sound'), S('master', 'Everything', 0, 1, 0.05, pc), S('music', 'Music', 0, 1, 0.05, pc), S('effects', 'Effects', 0, 1, 0.05, pc), h('h3', null, 'Handling'), S('sensitivity', 'Look speed', 0.2, 3, 0.1, x => x.toFixed(1) + '\u00d7'), T('invert', 'Invert look', 'Pull back to look up'))))]); p.first = this.stops(p).find(e => e.getAttribute('data-id') === 'quality');
    });
  }
  controls(o = {}) { this.screen('controls', { label: 'Controls' }, (el, p) => { p.back = () => this.leave(p, o.onClose); put(el, [h('div', { class: 'veil' }), h('div', { class: 'plate help' }, h('header', null, h('h2', null, 'Controls'), this.button('done', 'text', p.back, 'Done', chip('Esc'))), h('div', { class: 'cols' }, (o.groups || CONTROLS).map(q => h('div', null, h('h3', null, q.title), h('dl', null, q.keys.map(([k, t]) => h('div', { class: 'kv' }, h('dt', null, k.map(chip)), h('dd', null, t))))))))]); }); }

  /* ----- star chart ----- */
  map({ here, systems, won, light = 0, cost = 100, onWarp, onClose } = {}) { won = won || {}; const fate = l => (!SIGHTS[l] ? '' : SIGHTS[l] + (!(l in won) ? ', guardian not beaten yet' : won[l] ? `, ${won[l]} is yours` : ', guardian beaten')), row = (l, t, a) => h('li', null, orb(l), h('span', null, t, a && h('small', { class: l in won ? 'yes' : '' }, a)));
    const H = typeof here === 'object' && here ? here : { seed: num(here), name: '' }, max = Math.max(...(systems || []).map(s => (s && s.back ? 0 : num(s && s.ly, 0))), 10), LY = Math.ceil((max + 0.5) / 5) * 5; light = num(light); cost = num(cost, 100);
    const sys = (systems || []).filter(Boolean).map((s, i) => { const x = num(s.x, Math.cos(i)), y = num(s.y, Math.sin(i)), a = Math.atan2(y, x || 1e-6), ly = num(s.ly, Math.hypot(x, y) * LY); return { ...s, a, ly, k: Math.min(1, ly / LY), /* a far star you know sits on the rim */ name: String(s.name ?? 'Unnamed'), worlds: s.worlds || [], star: s.star || { cls: 'white', col: [1, 1, 1] }, i }; });
    this.screen('map', { label: 'Star chart' }, (el, p) => {
      const cv = h('canvas', { 'aria-hidden': 'true' }), dots = h('div', { class: 'dots' }), info = h('aside'), C = (p.chart = new Chart(cv, H, sys, LY)); let sel = null; p.back = () => this.leave(p, onClose); const can = light >= cost;
      const show = s => { if (sel === s) return; sel = s; C.sel = s; C.since = now(); C.wake(); for (const q of sys) flag(q.b, 'sel', q === s); info.textContent = ''; if (!s) return; const left = Math.max(0, light - cost), scale = Array.from({ length: 61 }, (_, i) => h('i', { class: (i % 20 ? '' : 'mj') + (i * 5 < light && i * 5 < (can ? left : light) ? ' on' : i * 5 < light ? ' spend' : '') }));
        p.go = this.button('travel', 'lamp-btn', () => { if (can) { call(onWarp, s.raw); if (this.top === p) this.close(); } }, flame('sm'), h('span', null, can ? (s.name ? `Travel to ${s.name}` : 'Travel there') : 'Not enough light yet')); if (!can) p.go.setAttribute('aria-disabled', 'true');
        put(info, [h('div', { class: 'sel' }, h('h2', null, s.name || '\u2014'), h('p', { class: 'cls' }, s.hole && !s.lit ? 'No star shines here' : `${cap(s.star.cls)} star, ${s.ly.toFixed(1)} light-years away`), h('p', { class: 'seen' + (s.visited ? ' yes' : '') }, s.hole && !s.lit ? '' : s.first ? 'Your first star' : s.visited ? 'You have been here' : 'Not yet visited')), h('ul', null, s.ringed && row('Gas giant', 'Ringed giant', 'Only cloud, no ground'), tally(s.worlds).map(([l, n]) => row(l, n > 1 ? `${l}, ${word(n)} worlds` : `${l} world`, fate(l)))), h('div', { class: 'fare' }, h('div', { class: 'scale', 'aria-hidden': 'true' }, scale), h('p', null, can ? [`The jump takes ${cost} light and leaves you `, h('b', null, group(Math.floor(left)))] : [`The jump takes ${cost} light. You carry `, h('b', null, group(Math.floor(light))), '. Relight a lantern to gather more.']), p.go)]); };
      sys.forEach((s, i) => { s.raw = systems.filter(Boolean)[i]; if (s.hole && !s.open) { s.b = h('i'); return; } /* it is there to be seen, and that is all */ const b = (s.b = this.button('s' + i, 'star' + (s.visited ? ' seen' : ''), e => { show(s); if (this.synth && can) this.go(p.go); }, h('i', { class: 'fr' }), h('span', { class: 'cap' }, h('span', { class: 'nm' }, s.name), h('span', { class: 'ly' }, s.hole && !s.lit ? '' : s.ly.toFixed(1) + ' ly')))); b._active = () => show(s); b.setAttribute('aria-label', s.hole && !s.lit ? 'A hole in the stars' : `${s.name}, ${s.star.cls} star, ${s.ly.toFixed(1)} light-years${s.visited ? ', visited' : ''}`); b.addEventListener('focus', () => show(s)); b.addEventListener('dblclick', () => { if (can && p.go) p.go.click(); }); dots.appendChild(b); });
      const mid = h('div', { class: 'here' }, h('span', { class: 'nm' }, String(H.name || 'Here')), h('span', { class: 'ly' }, 'You are here')); dots.appendChild(mid);
      put(el, [cv, h('header', null, h('h2', null, 'Star chart'), h('p', null, `${cap(word(sys.filter(s => !s.hole || s.lit).length))} stars within reach of ${H.name || 'here'}`)), dots, info, this.button('close', 'text shut', p.back, 'Close', chip('Esc')), h('ul', { class: 'legend' }, h('li', null, h('i', { class: 'a' }), 'Visited'), h('li', null, h('i', { class: 'b' }), 'Not visited'), h('li', null, h('i', { class: 'c' }), 'Ringed giant'))]);
      const order = sys.filter(s => !s.hole).sort((a, b) => !!a.visited - !!b.visited || a.ly - b.ly); if (order[0]) p.first = order[0].b; p.lay = () => { C.size(this.w, this.h, this.u); for (const s of sys) { s.b.style.left = s.px.toFixed(1) + 'px'; s.b.style.top = s.py.toFixed(1) + 'px'; s.b.setAttribute('data-side', s.side); } mid.style.left = C.cx.toFixed(1) + 'px'; mid.style.top = C.cy.toFixed(1) + 'px'; }; p.key = (c, e) => { if (c === 'KeyM') { if (!e.repeat) p.back(); return true; } return false; }; C.still = this.still; C.run(); p.stop = () => C.stop(); const F = document.fonts, need = ['16px Marcellus', '500 16px Figtree']; if (F && F.check && F.load && !need.every(q => F.check(q))) Promise.all(need.map(q => F.load(q))).then(() => { if (this.stack.includes(p) && p.chart === C) p.lay(); }, () => {});
    });
  }

  /* ----- journal: a book of engraved plates ----- */
  journal({ worlds, species, onClose } = {}) {
    const W = (Array.isArray(worlds) ? worlds : []).filter(Boolean).map(w => (typeof w === 'string' ? { name: w } : w)), A = (Array.isArray(species) ? species : []).filter(Boolean), friends = A.filter(s => s.friend).length;
    // Names of worlds repeat between stars, so a find belongs to a world by its key (1:1/strider lies on 1:1) and only without one by name.
    const on = (s, w) => { const k = String(s.key ?? ''), i = k.lastIndexOf('/'); return i > 0 && w.key != null ? k.slice(0, i) === String(w.key) : s.world === w.name; };
    this.screen('journal', { label: 'Journal' }, (el, p) => {
      const grid = h('div', { class: 'grid' }), side = h('nav', { 'aria-label': 'Worlds' }), tabs = []; let cur = null, list = [], pics = [], seer = null, at = 0, big = null;
      const lines = s => [h('span', { class: 'nm' }, String(s.name ?? 'Unnamed')), s.latin && s.latin !== s.note && h('span', { class: 'sb' }, String(s.latin)), h('span', { class: 'lb' }, [s.world, s.note && low(s.note)].filter(Boolean).join(', '))];
      const shut = () => { if (!p.sub) return; p.sub.remove(); p.sub = null; big = null; const b = pics[at] && pics[at].card; if (b) this.go(b); };
      const study = i => { // one plate, large
        const s = list[i]; if (!s || !this.stack.includes(p)) return; if (p.sub) p.sub.remove(); at = i; const size = h('span', { class: 'lb' }), n = list.length, turn = d => study((at + d + n) % n); big = new Plate(s, { warm: !!s.friend, calm: true, fine: true, onSize: q => text(size, fmtSize(q)) });
        p.sub = h('div', { class: 'study', role: 'dialog', 'aria-label': String(s.name ?? 'Unnamed') }, h('div', { class: 'veil', on: { click: shut } }), h('div', { class: 'plate folio' }, h('div', { class: 'art' }, big.el), h('div', { class: 'tx' }, s.kind && h('span', { class: 'kd' }, cap(s.kind)), ...lines(s), size, s.friend && h('span', { class: 'fr' }, flame('sm'), 'Befriended')), h('div', { class: 'leafs' }, n > 1 && this.button('prev', 'text', () => turn(-1), 'Previous', chip('\u2190')), n > 1 && this.button('next', 'text', () => turn(1), 'Next', chip('\u2192')), this.button('shut', 'text', shut, 'Back', chip('Esc')))));
        el.appendChild(p.sub); big.show(); this.focus(p, p.sub.querySelectorAll('[data-id]')[n > 1 ? 1 : 0]);
      };
      p.back = () => (p.sub ? shut() : this.leave(p, onClose)); p.key = (c, e) => { if (p.sub && (c === 'ArrowLeft' || c === 'ArrowRight') && list.length > 1) { study((at + (c === 'ArrowLeft' ? -1 : 1) + list.length) % list.length); return true; } if (c === 'KeyJ') { if (!e.repeat) p.back(); return true; } return false; };
      const show = w => { if (cur === w) return; cur = w; tabs.forEach(t => { flag(t, 'sel', t._w === w); t.setAttribute('aria-pressed', String(t._w === w)); }); if (seer) seer.disconnect(); pics.forEach(q => q.pic.hide()); pics = []; grid.textContent = ''; grid.scrollTop = 0; list = w ? A.filter(s => on(s, w)) : [...A];
        if (!list.length) { grid.appendChild(h('div', { class: 'empty' }, plate('nothing yet', 'creature'), h('h3', null, w ? `Nothing named on ${w.name ?? 'this world'} yet` : 'The pages are still blank'), h('p', null, 'Send out a scan near living things, and they will be drawn here.'))); return; }
        const mine = list, add = (s, i) => { const pic = new Plate(s, { warm: !!s.friend, calm: true }), card = this.button('e' + i, 'sp' + (s.friend ? ' friend' : ''), () => study(i), pic.el, ...lines(s).slice(0, s.friend ? 2 : 3), s.friend && h('span', { class: 'fr' }, flame('sm'), s.world ? `Befriended on ${s.world}` : 'Befriended')); card.style.setProperty('--i', Math.min(i, 14)); card._pic = pic; pics.push({ pic, card }); grid.appendChild(card); if (seer) seer.observe(card); else if (!globalThis.IntersectionObserver && i < 40) pic.show(); };
        // only plates near the window are painted; the rest give their memory back
        seer = globalThis.IntersectionObserver ? new IntersectionObserver(L => { for (const q of L) { const c = q.target._pic; if (q.isIntersecting) { if (!c.on) c.show(); } else c.hide(); } }, { root: grid, rootMargin: '260px 0px' }) : null;
        let i = 0; const some = n => { if (list !== mine || !(this.stack.includes(p) || !i)) return; for (const e = Math.min(mine.length, i + n); i < e; i++) add(mine[i], i); if (i < mine.length) requestAnimationFrame(() => some(30)); }; some(48); };
      const tab = (id, w, ...k) => { const b = this.button(id, 'wd', () => show(w), ...k); b._w = w; tabs.push(b); side.appendChild(b); }; tab('all', 0, g('svg', { class: 'orb all', viewBox: '-20 -20 40 40' }, g('circle', { class: 'rim', r: 18 }), g('path', { class: 'land', d: tickPath(24, 0, TAU, 9, i => (i % 3 ? 4 : 7)) })), h('span', { class: 'tx' }, h('span', { class: 'nm' }, 'All worlds'), h('span', { class: 'lb' }, A.length ? `${A.length} named` : 'Nothing named')));
      W.forEach((w, i) => { const of = clamp(num(w.of, 5), 0, 12), lit = Array.isArray(w.lit) ? w.lit.length : num(w.lit); tab('w' + i, w, orb(w.label), h('span', { class: 'tx' }, h('span', { class: 'nm' }, String(w.name ?? 'Unnamed')), h('span', { class: 'lb' }, [w.label, w.system].filter(Boolean).join(', ')), w.lit != null && h('span', { class: 'pips', role: 'img', 'aria-label': `${lit} of ${of} lanterns lit` }, Array.from({ length: of }, (_, k) => glyph('lantern', 'pip' + (k < lit ? ' lit' : '')))))); });
      flag(el, 'blank', !A.length); const count = [A.length ? `${cap(word(A.length))} living thing${A.length === 1 ? '' : 's'} named` : 'Nothing named yet', friends && `${word(friends)} befriended`, W.length && `${word(W.length)} world${W.length === 1 ? '' : 's'} walked`].filter(Boolean).join(', '); put(el, [g('svg', { class: 'mark', viewBox: '-50 -50 100 100', 'aria-hidden': 'true' }, g('path', { d: rosette('journal of farlantern', 'creature', 191).join('') })), h('header', null, h('h2', null, 'Journal'), h('p', null, count)), this.button('close', 'text shut', () => this.leave(p, onClose), 'Close', chip('Esc')), side, grid]); show(0); p.first = tabs[0];
      let u = this.u; p.lay = () => { if (u === this.u) return; u = this.u; for (const q of pics) if (q.pic.on) q.pic.show(); if (big) big.show(); }; p.stop = () => { list = []; if (seer) seer.disconnect(); const old = big ? [...pics, { pic: big }] : pics; pics = []; const t = setTimeout(() => old.forEach(q => q.pic.hide()), 500); if (t && t.unref) t.unref(); };
    });
  }

  /* ----- photo mode: the picture stays clear, one bar at the foot ----- */
  photo({ time = 0.5, fov = 60, tilt = 0, onTime, onFov, onTilt, onHide, onExit } = {}) {
    this.screen('photo', { root: true, label: 'Photo mode' }, (el, p) => {
      p.back = () => this.act(p, onExit); const level = h('div', { class: 'level' }), F = (label, ctl) => h('div', { class: 'pf' }, h('span', { class: 'lb' }, label), ctl), bare = () => { p.bare = !p.bare; flag(el, 'bare', p.bare); const a = document.activeElement; if (a && a.blur && el.contains(a)) a.blur(); };
      const tl = this.slider({ id: 'tilt', label: 'Tilt', min: -45, max: 45, step: 1, ticks: 31, value: num(tilt) * 57.2958, free: true, fmt: x => Math.round(x) + '\u00b0', on: x => { level.style.transform = `rotate(${x}deg)`; flag(level, 'show', x !== 0); call(onTilt, x / 57.2958); } }); tl.addEventListener('dblclick', () => tl.go(0));
      const tm = num(time, 0.5); put(el, [h('div', { class: 'finder' }, h('i'), h('i'), h('i'), h('i'), h('u'), h('u'), h('u', { class: 'v' }), h('u', { class: 'v' })), level, h('div', { class: 'bar' }, F('Time of day', this.slider({ id: 'time', label: 'Time of day', min: 0, max: 1, step: 0.005, value: tm - Math.floor(tm), ticks: 31, free: true, on: onTime })), F('Lens', this.slider({ id: 'fov', label: 'Lens', min: 12, max: 100, step: 1, value: num(fov, 60), ticks: 31, free: true, fmt: x => Math.round(x) + '\u00b0', on: onFov })), F('Tilt', tl), F('Traveller', this.toggle({ id: 'who', label: 'Show the traveller', value: true, words: ['Hidden', 'Shown'], free: true, on: x => call(onHide, !x) })), h('div', { class: 'pb' }, this.button('bare', 'text', bare, 'Clear view', chip('H')), this.button('exit', 'text', p.back, 'Leave', chip('Esc'))))]);
      p.key = (c, e) => { if (c === 'KeyH') { if (!e.repeat) bare(); return true; } if (c === 'KeyP') { if (!e.repeat) p.back(); return true; } if (p.bare && c === 'Tab') { bare(); return false; } return false; };
    });
  }
  destroy() { this.close(); this.jobs.length = 0; if (this.timer) clearInterval(this.timer); removeEventListener('resize', this.onsize); if (this.sizing) cancelAnimationFrame(this.sizing); if (this.mq) this.mq.removeEventListener('change', this.onstill); this.root.textContent = ''; }
}
const PLACE = /system|world|step|fall|quell|warden|siege|storm/i, DARK = /quell|warden|siege|storm/i, HIT = Array.from({ length: 41 }, (_, i) => { const a = (i - 20) * 0.027, l = 2.5 + 19 * Math.cos((i - 20) / 20 * 1.5) ** 1.6, r = 146, s = Math.sin(a), c = -Math.cos(a); return `M${(s * r).toFixed(1)} ${(c * r).toFixed(1)}L${(s * (r - l)).toFixed(1)} ${(c * (r - l)).toFixed(1)}`; }).join('');
const RET = 'M-9.6-12.5A15.8 15.8 0 0 1 9.6-12.5M-9.6 12.5A15.8 15.8 0 0 0 9.6 12.5M-24 0H-15.8M15.8 0H24M0 15.8V20';
const t5 = o => { const t = now(); if (t - (o.t5 || -1e9) < 200) return false; o.t5 = t; return true; };
// One line for each kind of world on the star chart.
const SIGHTS = { Verdant: 'Meadows', Tidal: 'Islands', Arid: 'Desert', Glacial: 'Ice', Volcanic: 'Lava', Luminous: 'Glowing plants', Barren: 'Bare rock' };
const tally = a => { const m = new Map(); for (const x of a) m.set(x, (m.get(x) || 0) + 1); return [...m]; };
const css = (c, a) => `rgba(${c.map(v => Math.round(255 * Math.pow(sat(num(v, 1)), 1 / 1.6))).join(',')},${a})`;

const tint = c => { const m = Math.max(...c, 0.01); return c.map(v => Math.pow(sat(v / m), 3.2)); }; // star colours are subtle; a chart may exaggerate

/* ---------- the chart itself: a still engraving, with the live route and glow drawn over it ---------- */
class Chart {
  constructor(cv, here, sys, LY) { this.cv = cv; this.c = cv.getContext('2d'); this.back = document.createElement('canvas'); this.here = here; this.sys = sys; this.LY = LY; this.sel = null; this.since = 0; this.raf = 0; this.t = 0; this.last = 0; }
  size(w, H, u) {
    const d = Math.min(2, globalThis.devicePixelRatio || 1); this.w = w; this.h = H; this.u = u; this.d = d; for (const c of [this.cv, this.back]) { c.width = Math.round(w * d); c.height = Math.round(H * d); } const side = 372 * u, top = 20 * u; this.R = Math.max(80, Math.min((w - side) / 2 - 62 * u, H / 2 - 54 * u)); this.cx = Math.max(this.R + 58 * u, (w - side) * 0.5 + 6 * u); this.cy = H / 2 + top * 0.1; for (const s of this.sys) s.a = s.a0 ?? (s.a0 = s.a); const put = s => { const q = s.k * this.R * 0.97; s.px = this.cx + Math.cos(s.a) * q; s.py = this.cy + Math.sin(s.a) * q; }; this.sys.forEach(put); // stars that nearly touch drift apart round their own ring, so distances stay true
    for (let i = 0; i < 40; i++) { let moved = false; for (const s of this.sys) for (const o of this.sys) { if (o.i <= s.i) continue; const l = Math.hypot(s.px - o.px, s.py - o.py), gap = 92 * u; if (l > gap) continue; let v = s.a - o.a; v -= Math.round(v / TAU) * TAU; const k = Math.min(0.03, (gap - l) / this.R * 0.3) * (v >= 0 ? 1 : -1); s.a += k; o.a -= k; put(s); put(o); moved = true; } if (!moved) break; } this.place(); this.engrave(); this.wake();
  }
  // Names go on whichever side of their star is clearest.
  place() {
    const u = this.u, home = [this.cx - 60 * u, this.cy + 26 * u, 120 * u, 44 * u], stars = [...this.sys.map(s => [s.px, s.py]), [this.cx, this.cy]], hw = s => (Math.max(s.name.length * 9.6, 52) * u), sides = { r: (s, w) => [s.px + 28 * u, s.py - 21 * u, w, 42 * u], l: (s, w) => [s.px - 28 * u - w, s.py - 21 * u, w, 42 * u], b: (s, w) => [s.px - w / 2, s.py + 24 * u, w, 42 * u], t: (s, w) => [s.px - w / 2, s.py - 66 * u, w, 42 * u] }, over = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
    for (const s of this.sys) s.box = null; for (let pass = 0; pass < 4; pass++) for (const s of [...this.sys].sort((a, b) => a.ly - b.ly)) { const done = [home]; for (const o of this.sys) if (o !== s && o.box) done.push(o.box); let best = null, bk = Infinity; for (const k in sides) { const q = sides[k](s, hw(s)); let v = k === (Math.cos(s.a) >= 0 ? 'r' : 'l') ? 0 : k === 'b' ? 60 : 90; for (const o of done) v += over(q, o) * 9 / (u * u); for (const [x, y] of stars) if (x !== s.px || y !== s.py) v += over(q, [x - 26 * u, y - 26 * u, 52 * u, 52 * u]) * 3 / (u * u); for (const o of this.sys) for (let t = 0.12; t < 0.96; t += 0.06) { const x = this.cx + (o.px - this.cx) * t, y = this.cy + (o.py - this.cy) * t; if (x > q[0] - 4 * u && x < q[0] + q[2] + 4 * u && y > q[1] && y < q[1] + q[3]) v += 420; } const dx = Math.max(Math.abs(q[0] - this.cx), Math.abs(q[0] + q[2] - this.cx)), dy = Math.max(Math.abs(q[1] - this.cy), Math.abs(q[1] + q[3] - this.cy)); v += Math.max(0, Math.hypot(dx, dy) - this.R) * 40; if (v < bk) { bk = v; best = [k, q]; } } s.side = best ? best[0] : 'r'; s.box = best && best[1]; } this.boxes = [home, ...this.sys.map(s => s.box).filter(Boolean)];
  }
  engrave() {
    const c = this.back.getContext('2d'); if (!c) return; const { w, h: H, u, d, R, cx, cy } = this, r = rng(hash(num(this.here.seed, 1), 4141)), I = a => `rgba(238,226,200,${a})`, ln = Math.max(1, u * 0.9); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, H);
    let q = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, H) * 0.8); q.addColorStop(0, '#141d35'); q.addColorStop(0.45, '#0e1527'); q.addColorStop(1, '#080c17'); c.fillStyle = q; c.fillRect(0, 0, w, H);
    q = c.createRadialGradient(cx, cy, 0, cx, cy, R); q.addColorStop(0, 'rgba(52,72,122,.55)'); q.addColorStop(0.55, 'rgba(30,44,84,.42)'); q.addColorStop(1, 'rgba(16,24,48,.5)'); c.fillStyle = q; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    // currents: fine flow lines, denser along one great river of stars
    const P = Array.from({ length: 6 }, () => [r.range(1.2, 3.4), r.range(1.2, 3.4), r() * TAU, r.range(0.4, 1)]), F = (x, y) => { let v = 0; for (const p of P) v += p[3] * Math.sin(x * p[0] + y * p[1] * (p[2] > 3 ? 1 : -1) + p[2]); return v; }, tilt = r() * TAU, ct = Math.cos(tilt), st = Math.sin(tilt), band = (x, y) => { const a = x * ct + y * st, b = -x * st + y * ct - 0.2 * Math.sin(a * 2.6 + P[0][2]); return Math.exp(-b * b * 11); };
    c.save(); c.beginPath(); c.arc(cx, cy, R - 1, 0, TAU); c.clip(); c.lineWidth = ln * 0.7; for (let i = 0; i < 1700; i++) { const a = r() * TAU, s = Math.sqrt(r()); let x = Math.cos(a) * s, y = Math.sin(a) * s; const b = band(x, y); if (r() > 0.16 + b) continue; c.strokeStyle = r() < 0.14 ? `rgba(255,196,120,${(0.1 + 0.2 * b).toFixed(3)})` : `rgba(178,200,242,${(0.07 + 0.3 * b * r()).toFixed(3)})`; c.beginPath(); c.moveTo(cx + x * R, cy + y * R); const n = r.int(8, 26); for (let k = 0; k < n; k++) { const f = tilt + F(x, y) * 0.42; x += Math.cos(f) * 0.0125; y += Math.sin(f) * 0.0125; c.lineTo(cx + x * R, cy + y * R); } c.stroke(); }
    for (let i = 0; i < 4200; i++) { const a = r() * TAU, s = Math.sqrt(r()), x = Math.cos(a) * s, y = Math.sin(a) * s, b = band(x, y); if (r() > 0.12 + b * 0.9) continue; const z = r(), m = (z > 0.985 ? 1.5 : z > 0.9 ? 0.95 : 0.55) * u; c.fillStyle = r() < 0.2 ? `rgba(255,214,160,${(0.2 + 0.5 * r()).toFixed(2)})` : `rgba(214,226,255,${(0.14 + 0.46 * r()).toFixed(2)})`; c.beginPath(); c.arc(cx + x * R, cy + y * R, m, 0, TAU); c.fill(); }
    // distance rings and bearings
    c.lineWidth = ln; for (let l = 5; l < this.LY; l += 5) { c.strokeStyle = I(0.2); c.beginPath(); c.arc(cx, cy, l / this.LY * R * 0.97, 0, TAU); c.stroke(); } c.setLineDash([1.2 * u, 5 * u]); for (let l = 2.5; l < this.LY; l += 5) { c.strokeStyle = I(0.2); c.beginPath(); c.arc(cx, cy, l / this.LY * R * 0.97, 0, TAU); c.stroke(); } c.setLineDash([]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, k = i % 3 ? 5 / this.LY : 0.13; c.strokeStyle = I(i % 3 ? 0.07 : 0.13); c.beginPath(); c.moveTo(cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); } c.restore();
    // paths from here
    for (const s of this.sys) { if (s.hole && !s.open) continue; c.strokeStyle = I(s.visited ? 0.4 : 0.17); c.lineWidth = ln; c.setLineDash(s.visited ? [] : [2 * u, 6 * u]); const a = s.a, l = Math.hypot(s.px - cx, s.py - cy) - 30 * u; c.beginPath(); c.moveTo(cx + Math.cos(a) * 34 * u, cy + Math.sin(a) * 34 * u); c.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.stroke(); } c.setLineDash([]);
    // graduated limb
    for (const [k, a] of [[R, 0.6], [R + 4 * u, 0.22], [R + 23 * u, 0.36], [R + 27 * u, 0.7]]) { c.strokeStyle = I(a); c.lineWidth = ln; c.beginPath(); c.arc(cx, cy, k, 0, TAU); c.stroke(); } for (let i = 0; i < 360; i++) { const a = i / 360 * TAU, m = i % 10 === 0 ? 19 : i % 5 === 0 ? 13 : 7; c.strokeStyle = I(i % 10 === 0 ? 0.75 : i % 5 === 0 ? 0.5 : 0.28); c.beginPath(); c.moveTo(cx + Math.cos(a) * (R + 4 * u), cy + Math.sin(a) * (R + 4 * u)); c.lineTo(cx + Math.cos(a) * (R + (4 + m) * u), cy + Math.sin(a) * (R + (4 + m) * u)); c.stroke(); }
    const fs = Math.max(13, 13.5 * u); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${fs}px Marcellus, Georgia, serif`; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, k = R + 39 * u; c.save(); c.translate(cx + Math.sin(a) * k, cy - Math.cos(a) * k); c.rotate(a > Math.PI / 2 + 0.01 && a < Math.PI * 1.5 - 0.01 ? a + Math.PI : a); c.fillStyle = I(0.62); c.fillText(String(i * 30) + '\u00b0', 0, 0); c.restore(); }
    c.font = `500 ${fs}px Figtree, system-ui, sans-serif`; let ga = 0, gs = -1; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; let m = 1e9; for (let l = 5; l < this.LY; l += 5) { const k = l / this.LY * R * 0.97, x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k; for (const b of this.boxes) m = Math.min(m, Math.hypot(Math.max(b[0] - x, 0, x - b[0] - b[2]), Math.max(b[1] - y, 0, y - b[1] - b[3]))); for (const s of this.sys) { m = Math.min(m, Math.hypot(s.px - x, s.py - y) - 18 * u); const v = Math.abs(((a - s.a + Math.PI * 3) % TAU) - Math.PI); if (k < s.k * R) m = Math.min(m, k * v); } } if (m > gs) { gs = m; ga = a; } } for (let l = 5; l < this.LY; l += 5) { const k = l / this.LY * R * 0.97, x = cx + Math.cos(ga) * k, y = cy + Math.sin(ga) * k, tx = l + ' ly', tw = c.measureText(tx).width || 30; c.fillStyle = 'rgba(17,25,46,.92)'; c.fillRect(x - tw / 2 - 5 * u, y - fs * 0.62, tw + 10 * u, fs * 1.24); c.fillStyle = I(0.72); c.fillText(tx, x, y + 0.5); }
    for (const s of this.sys) this.star(c, s.px, s.py, 5.6 * u, s); this.star(c, cx, cy, 7.4 * u, { star: this.here.star || { col: [1, 0.92, 0.79] }, worlds: this.here.worlds || [], ringed: this.here.ringed, here: true });
  }
  // The hole: nothing at all inside, and a thread on its rim for each flame.
  hole(c, x, y, r, s) { const u = this.u; let q = c.createRadialGradient(x, y, r * 0.9, x, y, r * 2.4); q.addColorStop(0, 'rgba(190,206,240,.16)'); q.addColorStop(1, 'rgba(190,206,240,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 2.4, 0, TAU); c.fill(); c.fillStyle = '#02030a'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.lineWidth = Math.max(1, u * 0.8); c.strokeStyle = 'rgba(190,206,240,.22)'; c.stroke(); c.lineWidth = Math.max(1.5, 2 * u); WON.forEach((k, i) => { if (!(s.flames || []).includes(k)) return; const a = (i + 0.5) / 7 * TAU - Math.PI / 2; c.strokeStyle = css(tint(FLAMES[k].col.map(v => Math.min(1, v))), 0.95); c.beginPath(); c.arc(x, y, r * 1.14, a - 0.38, a + 0.38); c.stroke(); }); }
  star(c, x, y, r, s) {
    if (s.hole && !s.lit) { this.hole(c, x, y, r * 2.5, s); return; }
    const col = tint((s.star && s.star.col) || [1, 1, 1]), u = this.u, I = a => css([0.86, 0.76, 0.6], a), rays = s.here ? 24 : 16; let q = c.createRadialGradient(x, y, 0, x, y, r * 7); q.addColorStop(0, css(col, 0.85)); q.addColorStop(0.16, css(col, 0.4)); q.addColorStop(0.45, css(col, 0.12)); q.addColorStop(1, css(col, 0)); c.fillStyle = q; c.beginPath(); c.arc(x, y, r * 7, 0, TAU); c.fill();
    const ring = back => { c.lineWidth = Math.max(1, u); for (const [k, a] of [[3.3, 0.95], [2.8, 0.6]]) { c.strokeStyle = I(a); c.beginPath(); c.ellipse(x, y, r * k, r * k * 0.3, -0.42, back ? Math.PI : 0, back ? TAU : Math.PI); c.stroke(); } }; if (s.ringed) ring(true);
    c.fillStyle = css(col, 0.92); for (let i = 0; i < rays; i++) { const a = i / rays * TAU, m = r * (i % 4 === 0 ? 3.1 : i % 2 === 0 ? 2.15 : 1.6), b = r * 0.16, ca = Math.cos(a), sa = Math.sin(a), i0 = r * 0.8; c.beginPath(); c.moveTo(x + ca * i0 - sa * b, y + sa * i0 + ca * b); c.lineTo(x + ca * m, y + sa * m); c.lineTo(x + ca * i0 + sa * b, y + sa * i0 - ca * b); c.fill(); } c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,253,246,.96)'; c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.fill(); if (s.ringed) ring(false);
    const o = r * (s.here ? 3.9 : 4.3), W = s.worlds || []; c.lineWidth = Math.max(1, u); c.strokeStyle = s.visited || s.here ? 'rgba(255,190,100,.85)' : I(0.42); c.setLineDash(s.visited || s.here ? [] : [1.5 * u, 3.5 * u]); c.beginPath(); c.arc(x, y, o, 0, TAU); c.stroke(); c.setLineDash([]); W.forEach((l, i) => { const a = -Math.PI / 2 + (i - (W.length - 1) / 2) * 0.4, px = x + Math.cos(a) * o, py = y + Math.sin(a) * o; c.fillStyle = '#0d1426'; c.beginPath(); c.arc(px, py, 3.7 * u, 0, TAU); c.fill(); c.fillStyle = worldColour(l); c.beginPath(); c.arc(px, py, 2.1 * u, 0, TAU); c.fill(); });
  }
  wake() { this.dirty = true; }
  run() { const f = t => { this.raf = requestAnimationFrame(f); if (t - this.last < 30 || (this.still && !this.dirty)) return; this.last = t; this.dirty = false; try { this.draw(t); } catch { /* a chart is never worth a crash */ } }; if (globalThis.requestAnimationFrame) this.raf = requestAnimationFrame(f); }
  stop() { if (globalThis.cancelAnimationFrame) cancelAnimationFrame(this.raf); this.raf = 0; }
  draw(t) {
    const c = this.c, { u, d, cx, cy } = this; if (!c || !this.back.width) return; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.back, 0, 0); c.setTransform(d, 0, 0, d, 0, 0); const s = this.sel, T = this.still ? 0 : t / 1000;
    for (const q of this.sys) { const k = 0.1 + 0.07 * Math.sin(T * 1.7 + q.i * 2.1), col = tint(q.star.col || [1, 1, 1]), g1 = c.createRadialGradient(q.px, q.py, 0, q.px, q.py, 26 * u); g1.addColorStop(0, css(col, k)); g1.addColorStop(1, css(col, 0)); c.fillStyle = g1; c.beginPath(); c.arc(q.px, q.py, 26 * u, 0, TAU); c.fill(); }
    if (!s) return; const a = s.a, L = Math.hypot(s.px - cx, s.py - cy), g0 = 34 * u, l1 = L - 31 * u, e = this.still ? 1 : 1 - Math.pow(1 - sat((now() - this.since) / 520), 3), end = g0 + (l1 - g0) * e, ca = Math.cos(a), sa = Math.sin(a), A = (x, k) => `rgba(255,${x},${k})`;
    for (const [w, k] of [[9, 0.08], [4.5, 0.16], [1.6, 0.95]]) { c.strokeStyle = A('196,107', k); c.lineWidth = w * u; c.beginPath(); c.moveTo(cx + ca * g0, cy + sa * g0); c.lineTo(cx + ca * end, cy + sa * end); c.stroke(); }
    c.lineWidth = Math.max(1, u); const per = this.R * 0.97 / this.LY; for (let l = 1; l < s.ly; l++) { const q = l * per; if (q < g0 || q > end) continue; const m = (l % 5 ? 4 : 8) * u; c.strokeStyle = A('214,150', l % 5 ? 0.6 : 0.95); c.beginPath(); c.moveTo(cx + ca * q - sa * m, cy + sa * q + ca * m); c.lineTo(cx + ca * q + sa * m, cy + sa * q - ca * m); c.stroke(); }
    if (!this.still && e >= 1) { const q = g0 + (l1 - g0) * ((T * 0.28) % 1), f = Math.sin(((T * 0.28) % 1) * Math.PI), x = cx + ca * q, y = cy + sa * q, g2 = c.createRadialGradient(x, y, 0, x, y, 13 * u); g2.addColorStop(0, A('240,206', 0.95 * f)); g2.addColorStop(0.25, A('196,107', 0.5 * f)); g2.addColorStop(1, A('160,60', 0)); c.fillStyle = g2; c.beginPath(); c.arc(x, y, 13 * u, 0, TAU); c.fill(); }
    // the chosen star wears a slow graduated ring
    const R = 33 * u; c.save(); c.translate(s.px, s.py); c.rotate(T * 0.12); for (let i = 0; i < 48; i++) { const b = i / 48 * TAU; c.strokeStyle = A('196,107', (i % 4 ? 0.55 : 1) * e); c.beginPath(); c.moveTo(Math.cos(b) * R, Math.sin(b) * R); c.lineTo(Math.cos(b) * (R + (i % 4 ? 4 : 7.5) * u), Math.sin(b) * (R + (i % 4 ? 4 : 7.5) * u)); c.stroke(); } c.restore();
  }
}

/* ---------- a rehearsal behind the loading screen ---------- */
// Chrome builds a shader the first time a new mix of lines, words and fades is painted, and the whole picture waits for it, up to three seconds.
// So a second interface, too faint to see, goes through a fight once while the world loads. The real one keeps its state and never knows.
export async function rehearse(gap = 65) {
  if (!globalThis.document || !document.body) return; const root = h('div', { 'aria-hidden': 'true', style: 'opacity:.012;z-index:6' }); document.body.appendChild(root); let ui = null, at = 0;
  try {
    ui = new UI(root); ui.say = () => {}; const foe = (i, kind, on, k) => ({ id: kind + i, kind, name: kind === 'warden' ? 'Warden' : 'The Quell', x: on ? (0.12 + 0.13 * i + 0.037 * at) % 0.9 + 0.05 : i % 2, y: 0.25 + (0.06 * i + 0.071 * at) % 0.6, on, dist: 6 + 9 * i, k });
    for (let n = 0; n < 24; n++) {
      at = n; const ship = n > 20, cold = n % 4 > 1, k = (n % 5) / 4;
      ui.hud({ mode: ship ? 'ship' : 'foot', light: 270 - 9 * n + (n % 4 > 1 ? 34 : 0), lightMax: 300, cost: 100, danger: n % 3 ? 0.6 : 0, body: { name: 'Rehearsal', label: 'World' }, time: n / 24, lanterns: [1, 1, 0, 0, 0].map(lit => ({ lit })), fuel: n % 4 < 2 ? 0.15 + k / 2 : 1, throttle: k, boost: k, pulse: k, canPulse: true, speed: 300, alt: 900,
        gather: n % 3 ? k : 0, reticle: ship ? 'ship' : 'dot', prompt: n % 5 > 2 ? { key: 'E', text: 'Hold to wake the lantern', progress: k } : null, hint: n % 6 > 2 ? 'Right click turns a blow back' : null, fight: n % 7 === 6 ? null : { kind: cold ? 'warden' : 'siege', step: 1 + n % 3, steps: 3, value: 1 - n / 24 },
        markers: [foe(0, 'foe', true, k), foe(1, 'foe', n % 2 > 0, 1 - k), foe(2, 'foe', false, k), foe(3, 'hunter', n % 3 > 0, k), foe(4, cold ? 'warden' : 'foe', n % 4 > 0, k), { ...foe(5, 'lantern', true, 0), name: 'Lantern' }, { ...foe(6, 'ship', false, 0), name: 'Ship', dim: true }] });
      if (n % 3 === 1) ui.hit(n, 0.4 + k / 2); if (n === 1) ui.discover({ kind: 'warden', title: 'The warden', sub: 'It holds the last flame of this world' }); if (n === 2) ui.discover({ kind: 'creature', title: 'Rehearsal', sub: 'Seen once', reward: 5 }); if (n === 4) ui.toast('Press [E] to hold'); if (n === 7) ui.awaken('Rehearsal', 3, 5, 'Lantern');
      await new Promise(r => setTimeout(r, gap));
    }
  } catch (e) { console.warn('rehearsal', e); }
  try { if (ui) ui.destroy(); } finally { root.remove(); }
}
