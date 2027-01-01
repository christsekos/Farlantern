// All sound in Farlantern, made at runtime with WebAudio: score, ambience, engine, effects, creature voices.
// Nothing is sampled. Pitched one-shots are damped partials rendered into small buffers; everything else is live oscillators and noise.
import { rng, hash, clamp, sat, mix, ss, TAU } from './math.js';

export const SCALES = {
  ionian: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], acoustic: [0, 2, 4, 6, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11], hijaz: [0, 1, 4, 5, 7, 8, 10]
};
// The score of each place. root: midi note of the key. beats: length of one chord. moves: how chord roots like to travel (scale steps).
// colours: chord shapes as scale steps above the chord root. reg: range of the melody. rest: how much silence the melody keeps.
export const SCENES = {
  verdant: { root: 50, scale: 'lydian', bpm: 54, beats: 8, moves: [4, 1, -2, 3, 1], colours: [[0, 2, 4, 8], [0, 4, 6, 9], [0, 2, 4, 5]], pad: 'warm', cut: 1500, lead: 'felt', alt: 'glass', night: 'glass', reg: [62, 81], padReg: [50, 69], rest: 0.3, arp: 'lute', lv: 1.12 },
  archipelago: { root: 53, scale: 'ionian', bpm: 72, beats: 12, moves: [3, 1, -2, 4, -1], colours: [[0, 2, 4, 8], [0, 2, 4, 5], [0, 4, 8, 9]], pad: 'warm', cut: 1700, choir: 'oo', lead: 'wood', alt: 'breath', night: 'felt', reg: [60, 82], padReg: [52, 71], rest: 0.25, arp: 'wood', roll: 1, lv: 1.15 },
  dune: { root: 52, scale: 'dorian', bpm: 48, beats: 8, moves: [3, -1, 1, -3, 2], colours: [[0, 4, 7, 8], [0, 4, 6, 9], [0, 2, 4, 8]], pad: 'bowed', cut: 1200, lead: 'breath', alt: 'lute', night: 'lute', reg: [59, 76], padReg: [47, 66], rest: 0.42, arp: 'lute', lv: 0.92 },
  glacial: { root: 47, scale: 'aeolian', bpm: 46, beats: 7, moves: [-2, 5, 3, -1, 2], colours: [[0, 2, 4, 8], [0, 4, 8, 9], [0, 2, 4, 6]], pad: 'warm', cut: 2100, choir: 'oo', lead: 'glass', alt: 'felt', night: 'glass', reg: [69, 88], padReg: [54, 74], rest: 0.4, arp: 'glass', lv: 1.12 },
  ember: { root: 48, scale: 'phrygian', bpm: 44, beats: 7, moves: [1, -1, 5, -2, 3], colours: [[0, 4, 7, 9], [0, 2, 4, 7], [0, 4, 6, 9]], pad: 'bowed', cut: 750, lead: 'bowed', alt: 'felt', night: 'felt', reg: [48, 65], padReg: [47, 65], rest: 0.4, arp: 'felt', heart: 1, lv: 1.0 },
  lumen: { root: 54, scale: 'acoustic', bpm: 58, beats: 10, moves: [1, 4, -1, 1, -2], colours: [[0, 2, 4, 8], [0, 4, 8, 9], [0, 2, 4, 5]], pad: 'warm', cut: 1700, choir: 'ah', lead: 'glass', alt: 'wood', night: 'wood', reg: [64, 85], padReg: [51, 70], rest: 0.28, arp: 'wood', stars: 0.7, lv: 1.15 },
  barren: { root: 45, scale: 'aeolian', bpm: 40, beats: 8, moves: [3, -3, 2, -1], colours: [[0, 3, 4, 7], [0, 4, 7, 8]], pad: 'warm', cut: 800, lead: 'felt', alt: 'glass', night: 'felt', reg: [57, 76], padReg: [50, 68], rest: 0.6, arp: 'felt', lv: 1.25 },
  giant: { root: 46, scale: 'lydian', bpm: 42, beats: 8, moves: [1, 4, -2, 1], colours: [[0, 4, 8, 9], [0, 2, 4, 8]], pad: 'warm', cut: 1150, choir: 'ah', lead: 'bowed', alt: 'glass', night: 'glass', reg: [53, 72], padReg: [46, 66], rest: 0.5, arp: 'glass', lv: 0.84 },
  space: { root: 48, scale: 'lydian', bpm: 40, beats: 8, moves: [4, 1, -2, 1, 2], colours: [[0, 4, 8, 9], [0, 2, 4, 8], [0, 4, 6, 8]], pad: 'warm', cut: 1250, choir: 'oo', lead: 'felt', alt: 'glass', night: 'felt', reg: [60, 79], padReg: [48, 69], rest: 0.55, arp: 'glass', stars: 0.55, lv: 0.96 }
};
// Two more pieces for every place: another key, pace and choice of instruments. They take turns, with a breath of quiet in between.
const more = (k, a, b) => { SCENES[k + '2'] = { ...SCENES[k], roll: 0, choir: '', ...a }; SCENES[k + '3'] = { ...SCENES[k], roll: 0, choir: '', ...b }; };
more('verdant', { root: 45, scale: 'dorian', bpm: 66, moves: [3, -1, 2, -3], pad: 'bowed', cut: 1300, lead: 'wood', alt: 'breath', night: 'felt', roll: 1, lv: 1.0 }, { root: 55, scale: 'ionian', bpm: 46, moves: [3, 1, -2, 4], choir: 'oo', lead: 'breath', alt: 'felt', night: 'felt', reg: [59, 78], rest: 0.4, arp: 'glass' });
more('archipelago', { root: 50, scale: 'dorian', bpm: 60, beats: 8, lead: 'lute', alt: 'glass', night: 'lute', reg: [57, 76], arp: 'lute', rest: 0.32 }, { root: 56, scale: 'lydian', bpm: 50, beats: 10, choir: 'ah', lead: 'felt', alt: 'wood', night: 'glass', rest: 0.35, arp: 'glass' });
more('dune', { root: 45, scale: 'hijaz', bpm: 63, moves: [3, 1, -1, 5], lead: 'lute', alt: 'breath', night: 'breath', roll: 1, rest: 0.35 }, { root: 55, scale: 'aeolian', bpm: 42, pad: 'warm', choir: 'oo', lead: 'bowed', alt: 'glass', night: 'glass', reg: [52, 71], arp: 'felt', lv: 1.0 });
more('glacial', { root: 54, scale: 'dorian', bpm: 56, beats: 8, lead: 'felt', alt: 'glass', night: 'felt', reg: [62, 81], roll: 1 }, { root: 49, scale: 'lydian', bpm: 40, beats: 7, choir: 'ah', lead: 'bowed', alt: 'glass', night: 'bowed', reg: [55, 74], padReg: [52, 71], rest: 0.45, lv: 1.0 });
more('ember', { root: 50, scale: 'harmonic', bpm: 52, beats: 8, moves: [3, 1, -1, 5], lead: 'breath', alt: 'lute', night: 'breath', reg: [55, 73], arp: 'lute', rest: 0.38 }, { root: 46, scale: 'aeolian', bpm: 38, heart: 0, choir: 'oo', lead: 'felt', alt: 'bell', night: 'felt', reg: [53, 72], rest: 0.5 });
more('lumen', { root: 49, scale: 'ionian', bpm: 66, beats: 8, lead: 'wood', alt: 'glass', night: 'glass', roll: 1 }, { root: 52, scale: 'lydian', bpm: 46, beats: 10, choir: 'ah', lead: 'breath', alt: 'glass', night: 'felt', reg: [60, 79], rest: 0.38, arp: 'glass' });
more('barren', { root: 51, scale: 'dorian', bpm: 44, lead: 'glass', alt: 'felt', night: 'glass', reg: [66, 85], choir: 'oo', rest: 0.55 }, { root: 47, scale: 'phrygian', bpm: 36, pad: 'bowed', lead: 'bowed', alt: 'felt', night: 'bowed', reg: [48, 66], padReg: [47, 66], rest: 0.6, lv: 1.05 });
more('giant', { root: 53, scale: 'aeolian', bpm: 48, lead: 'glass', alt: 'felt', night: 'felt', reg: [62, 81], choir: 'oo' }, { root: 49, scale: 'acoustic', bpm: 42, pad: 'bowed', lead: 'breath', alt: 'glass', night: 'glass', reg: [57, 76], choir: 'ah' });
more('space', { root: 52, scale: 'ionian', bpm: 46, lead: 'glass', alt: 'felt', night: 'glass', reg: [64, 84], rest: 0.5 }, { root: 45, scale: 'acoustic', bpm: 46, pad: 'bowed', cut: 1000, lead: 'bowed', alt: 'glass', night: 'bowed', reg: [52, 70], padReg: [47, 67], choir: 'ah', rest: 0.5 });
export const placeOf = k => String(k).replace(/[23]$/, '');
// The warden's score: one part for each of its three shapes, every one faster and heavier. war: the drums (eighth notes, 0 silent to 9 loud), the low strings and the great drum.
const WAR = { beats: 8, colours: [[0, 4, 7, 9], [0, 2, 4, 7], [0, 4, 7, 8]], pad: 'bowed', cut: 820, choir: 'ah', lead: 'bowed', alt: 'bowed', night: 'bowed', reg: [45, 64], padReg: [45, 73], rest: 0.12, arp: 'felt', lv: 1.05 };
SCENES.warden = { ...WAR, root: 38, scale: 'phrygian', bpm: 84, moves: [1, -1, 5, -2], war: { tom: '9000600080060050', str: '7040500070405020', boom: '9000000000000000' } };
SCENES.warden2 = { ...WAR, root: 40, scale: 'harmonic', bpm: 96, moves: [3, 1, -1, 5], war: { tom: '9006008090060765', str: '7454745474547465', boom: '9000000060000000' } };
SCENES.warden3 = { ...WAR, root: 41, scale: 'hijaz', bpm: 108, moves: [1, -1, 3, -3], cut: 1000, war: { tom: '9507507095075878', str: '8565856585658675', boom: '9000007000900000' } };
// The dark star: almost nothing, low and slow. And the piece for the first sunrise there. Last in the list: a piece's place in it is part of its seed.
SCENES.dark = { root: 41, scale: 'aeolian', bpm: 34, beats: 9, moves: [-2, 3, -1, 2], colours: [[0, 4, 7, 8], [0, 2, 4, 8]], pad: 'bowed', cut: 520, lead: 'glass', alt: 'felt', night: 'glass', reg: [62, 79], padReg: [46, 66], rest: 0.75, arp: 'felt', lv: 0.95 };
SCENES.dawn = { root: 48, scale: 'ionian', bpm: 54, beats: 8, moves: [3, 1, -2, 4, 1], colours: [[0, 4, 8, 9], [0, 2, 4, 8], [0, 4, 7, 9]], pad: 'warm', cut: 1900, choir: 'ah', lead: 'felt', alt: 'breath', night: 'felt', reg: [60, 84], padReg: [48, 72], rest: 0.16, arp: 'glass', stars: 0.6, roll: 1, lv: 1.2 };
// What the air sounds like: wind amount, foliage, night insects, night chimes, lava, colour of the wind (Hz), least wind (a gas giant is never still, whatever its body says).
const AIR = {
  verdant: { wind: 1, leaf: 1, bugs: 1, chime: 0, tone: 480 }, archipelago: { wind: 1, leaf: 0.8, bugs: 0.6, chime: 0, tone: 560 }, dune: { wind: 1.1, leaf: 0.1, bugs: 0.3, chime: 0, tone: 700 },
  glacial: { wind: 1.15, leaf: 0, bugs: 0, chime: 0.45, tone: 820 }, ember: { wind: 0.8, leaf: 0, bugs: 0, chime: 0, tone: 300, lava: 1 }, lumen: { wind: 0.7, leaf: 0.55, bugs: 0.35, chime: 1, tone: 520 },
  barren: { wind: 0, leaf: 0, bugs: 0, chime: 0, tone: 300 }, giant: { wind: 1.3, leaf: 0, bugs: 0, chime: 0, tone: 260, least: 0.9 },
  dark: { wind: 0, leaf: 0, bugs: 0, chime: 0, tone: 240 }, dawn: { wind: 0, leaf: 0, bugs: 0, chime: 0, tone: 240 }
};
const LABEL = { tidal: 'archipelago', arid: 'dune', volcanic: 'ember', luminous: 'lumen', gas: 'giant', 'gas giant': 'giant', ice: 'glacial', moon: 'barren' };
const ALIAS = { 'pulse-on': 'pulseOn', 'pulse-off': 'pulseOff', uiMove: 'ui-move', uiOpen: 'ui-open', uiSelect: 'ui-select', 'land-ship': 'touchdown' };
export const EFFECTS = ['step', 'jump', 'land', 'jet', 'splash', 'scan', 'discover', 'crystal', 'lantern', 'awaken', 'takeoff', 'touchdown', 'boost', 'pulseOn', 'pulseOff', 'warp', 'ui-move', 'ui-open', 'ui-select', 'mount', 'share', 'scrape', 'scorch', 'sweep', 'gather', 'wave', 'turn', 'burst', 'dodge', 'parry', 'burn', 'hurt', 'foes', 'warden', 'slam', 'fall', 'wake', 'root', 'toll', 'answer', 'heart'];
export const VOICES = ['flute', 'bell', 'horn', 'chirp', 'choir', 'click'];
export const SURFACES = ['grass', 'soil', 'sand', 'rock', 'snow', 'ice', 'water', 'ash', 'crystal', 'metal'];
export const LIMITS = { music: 54, fx: 18, voice: 7, amb: 12, ui: 4 };

const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const num = (x, d = 0) => (x === true ? 1 : typeof x === 'number' && x === x && Math.abs(x) < 1e12 ? x : d);
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// Slow controls need not be worked out for every sample.
const slow = p => { try { p.automationRate = 'k-rate'; } catch { /* fixed rate */ } return p; };
// Always carry two channels. Otherwise a panner changes its law, and so its level, the moment a stereo source beside a mono one ends.
const two = n => { n.channelCount = 2; n.channelCountMode = 'explicit'; return n; };
const mod = (a, n) => ((a % n) + n) % n;
export const sceneOf = b => { let k = b && typeof b === 'object' ? b.kind || b.label : b; k = String(k || '').toLowerCase(); return own(SCENES, k) ? k : own(LABEL, k) || null; };

/* ---------- pure composing, no audio ---------- */
export const degree = (sc, d) => sc.root + 12 * Math.floor(d / 7) + SCALES[sc.scale][mod(d, 7)];
// A note that grinds against a held one: a semitone away, or a semitone above it in any octave.
export const clash = (m, held) => held.some(p => Math.abs(m - p) === 1 || (m > p && mod(m - p, 12) === 1));
// Choose the closest comfortable set of pitches for a chord: small steps, open spacing, no grinding.
export function voicing(pcs, reg, prev, n = 4) {
  const c = []; for (let m = reg[0]; m <= reg[1]; m++) if (pcs.includes(mod(m, 12))) c.push(m);
  let best = null, bs = 1e9; const pick = [];
  const go = i => {
    if (pick.length === n) {
      let s = 0; const seen = new Set(pick.map(x => mod(x, 12))); s += (Math.min(n, pcs.length) - seen.size) * 9;
      if (!seen.has(pcs[0])) s += 3; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = pick[b] - pick[a]; if (d === 1 || d === 13) s += 60; if (d === 2) s += pick[a] < 60 ? 14 : 5; if (d < 5 && pick[a] < 50) s += 8; if (d === 6) s += 2; }
      for (let a = 0; a < n; a++) s += prev ? Math.abs(pick[a] - prev[a]) * 1.0 : Math.abs(pick[a] - mix(reg[0] + 2, reg[1] - 2, a / (n - 1))) * 0.6;
      s += Math.max(0, pick[n - 1] - pick[0] - 21) + Math.max(0, 10 - (pick[n - 1] - pick[0])); s += prev ? Math.abs((pick[0] + pick[n - 1]) / 2 - (reg[0] + reg[1]) / 2) * 0.35 : 0;
      if (s < bs) { bs = s; best = pick.slice(); } return;
    }
    for (let k = i; k < c.length; k++) { pick.push(c[k]); go(k + 1); pick.pop(); }
  }; go(0); return best || [reg[0], reg[0] + 7, reg[0] + 12, reg[0] + 16].slice(0, n);
}
// Composes one chord at a time: { beats, root, pcs, pads, bass, notes:[{b, i:instrument, m, d, v, role}] }.
export class Composer {
  constructor(key, seed = 1) {
    this.key = SCENES[key] ? key : 'space'; this.sc = SCENES[this.key]; if (this.sc.war) this.sc = { ...this.sc, root: this.sc.root + mod(seed, 5) - 2 }; /* every world's warden in its own key */ const r = this.r = rng(hash(seed, 7331, Object.keys(SCENES).indexOf(this.key))), sc = this.sc, S = SCALES[sc.scale];
    // Roots whose fifth is not perfect sound unstable for a long chord, so they are left out.
    this.ok = [0, 1, 2, 3, 4, 5, 6].filter(d => mod(S[(d + 4) % 7] - S[d], 12) === 7);
    const walk = from => { const o = [from]; while (o.length < 4) { let d = o[o.length - 1], k = 0; do d = mod(o[o.length - 1] + r.pick(sc.moves), 7); while ((!this.ok.includes(d) || d === o[o.length - 1] || (o.length === 3 && d === 0)) && k++ < 30); o.push(this.ok.includes(d) ? d : 0); } return o; };
    this.cycles = [walk(0), walk(0), walk(r.pick(this.ok))]; this.col = this.cycles.map(c => c.map(() => r.pick(sc.colours)));
    // Motifs: three to five notes, mostly steps, one leap at most and then a turn back.
    this.motifs = [0, 1, 2].map(() => { const n = r.int(3, 5), o = [{ s: 0, l: r.pick([1, 1.5, 2]) }]; let leap = false, s = 0, dir = r.sign(); for (let i = 1; i < n; i++) { let q; if (!leap && r() < 0.38) { q = dir * r.int(3, 4); leap = true; dir = -dir; } else { q = dir * r.pick([1, 1, 2]); if (r() < 0.35) dir = -dir; } s += q; o.push({ s, l: i === n - 1 ? 3 : r.pick([0.5, 1, 1, 1.5, 2]) }); } return o; });
    this.arp = [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i === 0 || r() < 0.66 ? r.int(0, 5) : -1)); this.i = 0; this.sect = 0; this.kind = 'still'; this.pads = null; this.lastM = (sc.reg[0] + sc.reg[1]) / 2; this.silent = 0; this.cyc = 0;
  }
  // A colour note that would sit a semitone from the root or the fifth gives way to the third.
  pcs(d, col) { const R = degree(this.sc, d), near = x => { const q = mod(degree(this.sc, d + x) - R, 12); return q === 1 || q === 6 || q === 8; }; return [...new Set(col.map(x => mod(degree(this.sc, d + (x % 7 !== 0 && x % 7 !== 4 && near(x) ? 2 : x)), 12)))]; }
  home() { this.i = 0; this.cyc = 0; this.kind = 'full'; this.fresh = true; }
  near(m, pcs, lo, hi) { let b = m, s = 99; for (let q = lo; q <= hi; q++) if (pcs.includes(mod(q, 12)) && Math.abs(q - m) < s) { s = Math.abs(q - m); b = q; } return b; }
  scaleNear(m, held) { const S = SCALES[this.sc.scale]; let b = m, s = 99; for (let q = m - 5; q <= m + 5; q++) if (S.includes(mod(q - this.sc.root, 12)) && !clash(q, held) && Math.abs(q - m) < s) { s = Math.abs(q - m); b = q; } return b; }
  next(o = {}) {
    const { r, sc } = this, night = sat(num(o.night)), awake = sat(num(o.awake)), lit = sat(num(o.lit) / 5), danger = sat(num(o.danger)), k = this.i % 4;
    if (k === 0) { if (!this.fresh) { const p = this.sect++ % 6; this.cyc = [0, 1, 0, 2, 0, 1][p]; this.kind = p === 4 ? 'still' : r() < 0.3 + awake * 0.4 + lit * 0.2 ? 'full' : r() < sc.rest * 0.5 ? 'still' : 'tell'; } this.fresh = false; if (sc.war) this.kind = this.sect % 3 ? 'full' : 'tell'; }
    const C = this.cycles[this.cyc], root = C[k], col = this.col[this.cyc][k], pcs = this.pcs(root, col), nx = this.pcs(C[(k + 1) % 4], this.col[this.cyc][(k + 1) % 4]), B = sc.beats, notes = [];
    let bass = degree(sc, root); while (bass > 47) bass -= 12; while (bass < 36) bass += 12; const pads = this.pads = voicing(pcs, [Math.max(sc.padReg[0], bass + 7), sc.padReg[1]], this.pads); const held = [...pads, bass];
    const add = (b, i, m, d, v, role) => notes.push({ b, i, m, d, v, role });
    // Melody: a motif bent to the harmony. Long notes rest on chord tones; the last one also fits the next chord when it can.
    const want = this.kind === 'still' ? 0.12 : 1 - sc.rest * (1 + night * 0.35) + awake * 0.15 - danger * 0.3; let end = 0;
    if (r() < want || this.i === 1 || this.silent > 2) {
      this.silent = 0; const mot = r.pick(this.motifs), inv = r() < 0.25 ? -1 : 1, cut = r() < 0.25 ? Math.max(2, mot.length - 1) : mot.length, stretch = night > 0.5 ? 1.25 : 1, inst = night > 0.5 ? sc.night : sc.lead, reg = sc.reg;
      const c0 = clamp(this.lastM, reg[0] + 4, reg[1] - 5), m0 = this.near(Math.round(c0 + r.range(-3, 3)), pcs, reg[0], reg[1]); let d0 = 0; for (let d = -14; d < 36; d++) if (Math.abs(degree(sc, d) - m0) < Math.abs(degree(sc, d0) - m0)) d0 = d;
      let b = r.pick([0.5, 1, 1.5, 2]), prev = m0; const total = mot.slice(0, cut).reduce((a, x) => a + x.l * stretch, 0); b = Math.max(0.5, Math.min(b, B - total));
      for (let i = 0; i < cut; i++) {
        const last = i === cut - 1, l = (last ? 3 : mot[i].l) * stretch; let m = degree(sc, d0 + mot[i].s * inv); while (m > reg[1]) m -= 12; while (m < reg[0]) m += 12;
        if (last) { const both = pcs.filter(x => nx.includes(x)); m = this.near(m, both.length ? both : pcs, reg[0], reg[1]); } else if (l >= 1.5 || i === 0) m = this.near(m, pcs, reg[0], reg[1]); if (clash(m, held)) m = this.scaleNear(m, held);
        if (Math.abs(m - prev) > 9) m = this.near(prev + Math.sign(m - prev) * 5, pcs, reg[0], reg[1]); if (clash(m, held)) m = this.near(m, pcs, reg[0], reg[1]); if (clash(m, held) || m > reg[1]) { let to = m, far = 99; for (let q = reg[0]; q <= reg[1]; q++) if (pcs.includes(mod(q, 12)) && !clash(q, held) && Math.abs(q - m) < far) { far = Math.abs(q - m); to = q; } m = to; }
        if (b < B - 0.4) { add(b, inst, m, l + (last ? 1 : 0.35), (0.62 + 0.3 * Math.sin((i + 0.6) / cut * Math.PI)) * r.range(0.9, 1.06), 'lead'); prev = m; if (last && r() < 0.4 && inst !== 'breath' && inst !== 'bowed') { const h = this.near(m - 5, pcs, reg[0] - 7, m - 3); if (h < m - 2 && !clash(h, held)) add(b + 0.04, inst, h, l, 0.42, 'lead'); } } b += l; end = b;
      } this.lastM = mix(prev, (reg[0] + reg[1]) / 2, 0.3);
      // A distant answer: the tail of the phrase, an octave up, in another colour.
      if ((this.kind === 'full' || r() < 0.25) && end < B - 1) { const tail = notes.filter(n => n.role === 'lead').slice(-2); tail.forEach((n, i) => { let m = n.m + (n.m < 72 ? 12 : 0); if (clash(m, held)) m = this.near(m, pcs, 60, 90); if (sc.alt === 'breath' || sc.alt === 'bowed') m = n.m; const at = end + 0.5 + i * 1; if (at < B - 0.3) add(at, night > 0.5 ? 'glass' : sc.alt, m, 2, 0.36, 'answer'); }); }
    } else this.silent++;
    // Soft moving figure: always on rolling seas, elsewhere once a world is awake (or half lit).
    const fig = Math.max(awake, lit * 0.6, sc.roll ? 0.5 : 0) * (1 - danger * 0.6); if (fig > 0.15 && (this.kind !== 'still' || awake > 0.5)) { const step = sc.roll ? 1 : 0.5, pool = []; for (let m = sc.padReg[0] + 7; m <= sc.padReg[1] + 12; m++) if (pcs.includes(mod(m, 12)) && !clash(m, held)) pool.push(m); for (let j = 0; j * step < B - 0.01 && pool.length; j++) { const a = this.arp[j % 8]; if (a < 0 || r() < 0.12) continue; add(j * step, sc.arp, pool[Math.min(pool.length - 1, a + (j % 16 > 7 ? 1 : 0))], 1.4, (0.2 + 0.16 * fig) * (j % 4 ? 0.8 : 1), 'arp'); } }
    // Little far lights: high single notes at night, in space and over an awake world.
    const st = sc.war ? 0 : Math.max(sc.stars || 0, night * 0.6, awake * 0.5); for (let j = 0; j < 4; j++) if (r() < st * 0.45) { const m = this.near(r.int(82, 95), pcs, 80, 96); if (!clash(m, held)) add(r.range(0, B - 0.5), 'glass', m, 2, r.range(0.1, 0.2), 'star'); }
    if (sc.heart) for (const b of [0, 0.75, B / 2 + 0.5]) add(b, 'drum', 36, 1, b === 0.75 ? 0.3 : 0.5, 'heart');
    const choir = sc.choir || awake > 0.5 || (this.kind === 'full' && night > 0.5) ? (this.kind === 'full' ? 0.85 : awake > 0.5 ? 0.7 : 0.45) : 0, res = { beats: B, root, pcs, pads, bass, notes, kind: this.kind, choir, bassOn: this.kind !== 'still' || k % 2 === 0, index: this.i }; this.i++; return res;
  }
}

/* ---------- raw material: buffers made once ---------- */
const TINES = {
  // [ratio, level, seconds to fall 60 dB at 220 Hz]
  glass: { p: [[1, 1, 5], [1.0015, 0.5, 4.6], [2.003, 0.14, 2.4], [2.93, 0.16, 1.7], [5.12, 0.05, 0.7]], a: 0.005, n: 0.02, nf: 0.25, len: 5 },
  wood: { p: [[1, 1, 1.9], [1.001, 0.3, 1.5], [2.01, 0.1, 0.8], [3.94, 0.13, 0.4], [6.3, 0.03, 0.15]], a: 0.004, n: 0.05, nf: 0.12, len: 2.4 },
  bell: { p: [[0.5, 0.5, 9], [1, 1, 7], [1.002, 0.5, 6.4], [1.5, 0.2, 4.2], [2, 0.36, 4], [2.52, 0.1, 2.2], [3.01, 0.12, 1.7], [4.2, 0.05, 0.9]], a: 0.007, n: 0.02, nf: 0.2, len: 7.5 },
  felt: { a: 0.007, n: 0.11, nf: 0.05, len: 5 }, lute: { a: 0.004, n: 0.05, nf: 0.12, len: 3.2 }
};
for (let n = 1; n < 15; n++) { (TINES.felt.p ||= []).push([n * Math.sqrt(1 + 0.0004 * n * n), Math.pow(n, -1.25) * Math.exp(-n / 5.5) * (0.25 + Math.abs(Math.sin(Math.PI * n / 7.3))) * 1.2, 5.6 / (1 + (n - 1) * 0.5)]); if (n < 4) TINES.felt.p.push([n * 1.0009, Math.pow(n, -1.25) * 0.42, 6.4 / n]); if (n < 13) (TINES.lute.p ||= []).push([n * Math.sqrt(1 + 0.0001 * n * n), Math.pow(n, -1.15) * Math.exp(-n / 6) * Math.abs(Math.sin(Math.PI * n * 0.21)) * 1.5, 3 / Math.pow(n, 0.75)]); }
export function renderTine(kind, midi, sr) { const g = tineJob(kind, midi, sr); let q; do q = g.next(); while (!q.done); return q.value; }
// The same work in steps well under a millisecond, so that it can be spread over frames.
function* tineJob(kind, midi, sr) {
  const T = TINES[kind], f = hz(midi), k = Math.pow(220 / f, 0.4), N = Math.floor(sr * Math.min(T.len, T.len * Math.max(0.4, k))), o = new Float32Array(N), r = rng(hash(midi, kind.length, 5));
  for (const [q, lv, t60] of T.p) { const w = TAU * f * q / sr; if (w > 2.2) continue; const d = Math.exp(-6.91 / (t60 * k * sr)), a1 = 2 * d * Math.cos(w), a2 = d * d, dark = 1 / (1 + Math.pow(f * q / 3200, 2)); const M = Math.min(N, Math.ceil(t60 * k * sr * 1.6)); let y1 = 0, y2 = -Math.sin(w) * lv * dark / d; for (let i = 0; i < M;) { for (const z = Math.min(M, i + 24000); i < z; i++) { const y = a1 * y1 - a2 * y2; o[i] += y1; y2 = y1; y1 = y; } yield; } }
  let l = 0, m = 0; for (let i = 0, e = Math.floor(sr * 0.09); i < e && i < N; i++) { l += (r() * 2 - 1 - l) * T.nf; m += (l - m) * T.nf; o[i] += m * T.n * 14 * Math.exp(-i / (sr * 0.012)) * Math.max(0, 1 - i / e); }
  const A = T.a * sr, F = Math.min(N * 0.3, sr * 0.6); let pk = 0; for (let i = 0; i < N; i++) { if (i % 24000 === 23999) yield; if (i < A) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / A); if (N - i < F) { const q = (N - i - 1) / F; o[i] *= q * q * (3 - 2 * q); } pk = Math.max(pk, Math.abs(o[i])); } yield; const g = 0.9 / (pk || 1); for (let i = 0; i < N; i++) o[i] *= g; return o;
}
// Noise loops without a seam: the tail is blended into the head.
export function renderNoise(kind, sr, sec, seed) {
  const N = Math.floor(sr * sec), X = Math.floor(sr * 0.25), r = rng(seed), a = new Float32Array(N + X); let b0 = 0, b1 = 0, b2 = 0, br = 0;
  for (let i = -8000; i < N + X; i++) { const w = r() * 2 - 1; let v; if (kind === 'white') v = w * 0.5; else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; v = (b0 + b1 + b2 + w * 0.1848) * 0.16; } else { br = br * 0.9965 + w * 0.0835; v = br * 0.42; } if (i >= 0) a[i] = v; }
  const o = a.slice(0, N); for (let i = 0; i < X; i++) { const t = i / X * Math.PI / 2; o[i] = a[i] * Math.sin(t) + a[N + i] * Math.cos(t); } return o;
}
// A wide, soft hall: quiet early taps, a slow build, highs that die first.
export function renderHall(sr, sec, seed) {
  const N = Math.floor(sr * sec), pre = Math.floor(sr * 0.022), out = [0, 1].map(ch => {
    const r = rng(hash(seed, ch)), o = new Float32Array(N); let l = 0, l2 = 0, hp = 0, hx = 0; for (let i = pre; i < N; i++) { const t = (i - pre) / sr, fc = 1000 + 8000 * Math.exp(-t * 1.4), c = 1 - Math.exp(-TAU * fc / sr); l += (r() * 2 - 1 - l) * c; l2 += (l - l2) * c; const x = l2 / Math.sqrt(c); hp = 0.985 * (hp + x - hx); hx = x; o[i] = hp * Math.exp(-6.91 * t / (sec * 0.92)) * (1 - Math.exp(-t / 0.045)); }
    for (let k = 0; k < 11; k++) { const at = pre + Math.floor(sr * (0.004 + 0.085 * Math.pow(r(), 1.2))), g = 0.35 * r.sign() * (1 - k / 16), w = Math.floor(sr * 0.0006) + 1; for (let j = -w; j <= w; j++) o[at + j] += g * (1 + Math.cos(Math.PI * j / w)) / 2; }
    const F = Math.floor(sr * 0.4); for (let i = 0; i < F; i++) o[N - 1 - i] *= i / F; return o;
  }); let e = 0; for (const o of out) for (let i = 0; i < N; i++) e += o[i] * o[i]; const g = 1 / Math.sqrt(e / 2); for (const o of out) for (let i = 0; i < N; i++) o[i] *= g; return out;
}
// Night insects: several small singers, each with its own pitch, trill and pauses. Loops cleanly because every phrase ends before the seam.
export function renderBugs(sr, sec, seed) {
  const N = Math.floor(sr * sec), r = rng(seed), out = [new Float32Array(N), new Float32Array(N)];
  for (let k = 0; k < 6; k++) { const f = r.range(2500, 4300), rate = r.range(13, 27), pan = r(), lv = r.range(0.25, 1), gap = r.range(0.35, 1.3), ph = r.range(0.35, 0.95); let t = r.range(0.05, 0.8); while (t + ph < sec - 0.05) { const L = ph * r.range(0.8, 1), i0 = Math.floor(t * sr), n = Math.floor(L * sr), v = lv * r.range(0.6, 1); for (let i = 0; i < n; i++) { const u = i / n, p = (i / sr * rate) % 1, a = p < 0.55 ? Math.sin(p / 0.55 * Math.PI) ** 2 : 0, s = Math.sin(TAU * f * (1 + 0.012 * p) * i / sr) * a * Math.sin(u * Math.PI) * v * 0.16; out[0][i0 + i] += s * Math.cos(pan * Math.PI / 2); out[1][i0 + i] += s * Math.sin(pan * Math.PI / 2); } t += L + gap * r.range(0.6, 1.6); } }
  return out;
}

/* ---------- one sounding event ---------- */
// Everything short-lived is a Note: sources, one group gain that can always be faded without a click, and a clean-up when it ends.
class Note {
  constructor(S, cat, t, o = {}) {
    this.S = S; const c = S.ctx; this.cat = cat; this.t = t; this.end = t; this.src = []; this.dead = false; this.pri = o.pri || 0;
    const g = this.out = two(c.createGain()); g.gain.value = o.gain ?? 1; let e = g; this.nodes = [g];
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = S.fr(o.lp); f.Q.value = 0.4; e.connect(f); e = f; this.nodes.push(f); }
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = clamp(num(o.pan), -1, 1); e.connect(p); e = p; this.nodes.push(p); }
    e.connect(o.dest || S.bus.fx); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; e.connect(w); w.connect(o.send || S.bus.fxSend); this.nodes.push(w); }
  }
  // Attack, optional decay to a sustain level, hold, release. Times in seconds; rel and dec are time constants.
  env(p, t, e) { const pk = e.g ?? 0.2, a = Math.max(0.003, e.a ?? 0.005), h = e.h ?? 0, r = Math.max(0.006, e.r ?? 0.1); p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(pk, t + a); if (e.dec) p.setTargetAtTime(pk * (e.s ?? 0.5), t + a, e.dec); p.setTargetAtTime(0, t + a + h, r); return t + a + h + r * 8; }
  add(src, t, end, off) { off === undefined ? src.start(t) : src.start(t, off); src.stop(end); this.src.push(src); if (end > this.end) this.end = end; return src; }
  // e: {f, to, glide, wave, det, vib, vr, vd, a, h, r, g, dec, s, lp, lpTo, q, into}
  osc(t, e) {
    const S = this.S, c = S.ctx, o = c.createOscillator(), g = c.createGain(), f = S.fr(e.f); if (e.wave) o.setPeriodicWave(S.wave(e.wave)); else o.type = e.type || 'sine'; o.frequency.setValueAtTime(f, t); if (e.to) o.frequency.exponentialRampToValueAtTime(S.fr(e.to), t + (e.glide || 0.1)); if (e.det) o.detune.value = e.det;
    const end = this.env(g.gain, t, e); if (e.vib) { const v = c.createOscillator(), d = c.createGain(); v.frequency.value = e.vr || 5; d.gain.value = 0; d.gain.setValueAtTime(0, t + (e.vd || 0)); d.gain.linearRampToValueAtTime(e.vib, t + (e.vd || 0) + 0.5); v.connect(d); slow(o.detune); d.connect(o.detune); this.add(v, t, end); }
    this.chain(o, t, e).connect(g); g.connect(e.into || this.out); this.add(o, t, end); return end;
  }
  noise(t, e) { const S = this.S, c = S.ctx, b = c.createBufferSource(), g = c.createGain(), buf = S.buf[e.n || 'pink']; b.buffer = buf; b.loop = true; const end = this.env(g.gain, t, e); this.chain(b, t, e).connect(g); g.connect(e.into || this.out); this.add(b, t, end, S.r() * (buf.duration - 0.1)); return end; }
  chain(n, t, e) { const c = this.S.ctx; for (const [type, k, q, dq] of [['bandpass', 'bp', 'q', 1], ['highpass', 'hp', '', 0.5], ['lowpass', 'lp', '', 0.4]]) if (e[k]) { const f = c.createBiquadFilter(); f.type = type; f.Q.value = (q && e[q]) || dq; f.frequency.setValueAtTime(this.S.fr(e[k]), t); if (e[k + 'To']) f.frequency.exponentialRampToValueAtTime(this.S.fr(e[k + 'To']), t + (e.sweep || 0.2)); n.connect(f); n = f; } return n; }
  tine(t, kind, m, v, o = {}) {
    const S = this.S, c = S.ctx, [buf, base] = S.tine(kind, m), b = c.createBufferSource(), g = c.createGain(), rate = Math.pow(2, (m - base) / 12); b.buffer = buf; b.playbackRate.value = rate; let L = buf.duration / rate; g.gain.value = v; if (o.damp && o.damp < L) { g.gain.setValueAtTime(v, t + o.damp); g.gain.setTargetAtTime(0, t + o.damp, 0.12); L = o.damp + 1; }
    this.chain(b, t, o).connect(g); g.connect(this.out); this.add(b, t, t + L); return t + L;
  }
  done() { const S = this.S; if (!this.src.length) { this.free(); return this; } this.left = this.src.length; for (const s of this.src) s.onended = () => { if (--this.left <= 0) this.free(); }; S.track(this); return this; }
  free() { this.dead = true; for (const n of this.nodes) try { n.disconnect(); } catch { /* already gone */ } }
  kill(t, tau = 0.03) { if (this.dead || this.killed) return; this.killed = true; this.out.gain.setTargetAtTime(0, t, tau); this.end = Math.min(this.end, t + tau * 8); for (const s of this.src) try { s.stop(Math.max(t + tau * 8, this.t + 0.001)); } catch { /* ended */ } }
}

/* ---------- the score, sounding ---------- */
class Score {
  constructor(S, key, seed, t) {
    this.S = S; this.key = key; this.C = new Composer(key, seed); this.sc = this.C.sc; this.len = 4 * Math.max(3, Math.round(165 / (4 * this.sc.beats * 60 / this.sc.bpm))); /* chords until the next piece, a little under three minutes */ this.next = t + (S.own ? 0.6 : 0.12); this.q = []; const c = S.ctx, sc = this.sc; this.nodes = [];
    const gain = v => { const g = two(c.createGain()); g.gain.value = v; this.nodes.push(g); return g; }; this.out = gain(0); this.wet = gain(0); this.duck = gain(1); this.duckW = gain(1); this.out.connect(this.duck).connect(S.bus.music); this.wet.connect(this.duckW).connect(S.bus.musicSend); this.level(1, t, sc.war ? 0.25 : 2.2);
    // Strips: [level, reverb, echo]. The echo is a slow stereo ping-pong tied to the beat.
    const beat = 60 / sc.bpm; this.beat = beat; this.echo = gain(1); const dl = c.createDelay(2.5), dr = c.createDelay(2.5), fb = gain(0.34), lp = c.createBiquadFilter(), pl = c.createStereoPanner(), pr = c.createStereoPanner(), hp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; hp.type = 'highpass'; hp.frequency.value = 260; dl.delayTime.value = Math.min(2.4, beat * 0.75); dr.delayTime.value = Math.min(2.4, beat * 0.75); pl.pan.value = -0.7; pr.pan.value = 0.7;
    this.echo.connect(hp).connect(lp).connect(dl); dl.connect(pl); dl.connect(dr); dr.connect(pr); dr.connect(fb).connect(dl); const er = gain(0.5); pl.connect(er); pr.connect(er); er.connect(this.out); er.connect(this.wet); this.nodes.push(dl, dr, lp, hp, pl, pr);
    this.strip = {}; for (const [k, l, w, e] of [['pad', 1, 0.55, 0], ['choir', 0.8, 1.1, 0], ['bass', 1, 0.12, 0], ['bowed', 0.8, 0.8, 0.1], ['breath', 0.75, 0.9, 0.15], ['felt', 1, 0.6, 0.16], ['glass', 0.8, 0.95, 0.3], ['wood', 0.95, 0.55, 0.28], ['lute', 0.9, 0.6, 0.25], ['drum', 1, 0.6, 0], ['tom', 1, 0.5, 0], ['boom', 1, 0.55, 0], ['bell', 0.7, 1, 0.2], ['swell', 1, 0.6, 0], ['spic', 1, 0.5, 0.1], ['star', 0.5, 1.2, 0.3]]) { const i = gain(1), d = gain(l), v = gain(w); i.connect(d).connect(this.out); i.connect(v).connect(this.wet); if (e) { const x = gain(e); i.connect(x).connect(this.echo); } this.strip[k] = i; }
  }
  level(v, t, tau) { const g = v * this.sc.lv; this.out.gain.setTargetAtTime(g, t, tau); this.wet.gain.setTargetAtTime(g, t, tau); }
  // Ducks may overlap (the fifth lantern and the awakening come together): the deeper and the longer one wins.
  dip(v, t, back) { let end = t + back; if (this.dipEnd > t) { v = Math.min(v, this.dipV); end = Math.max(end, this.dipEnd); } this.dipV = v; this.dipEnd = end; for (const g of [this.duck.gain, this.duckW.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.5); g.setTargetAtTime(1, end, 2); } }
  // The chord heard at time t. A chord is written up to a second early, and effects must not follow it before it sounds.
  at(t) { return this.up && t >= this.up.t - 0.15 ? this.up.o : this.cur; }
  plan(t, o) { const n = this.at(this.S.ctx.currentTime); if (n) this.cur = n; else this.cur = o; this.up = { t, o }; }
  tick(now, st) {
    const S = this.S; if (this.next < now - 0.05) { this.next = now + 0.1; this.q.length = 0; }
    if (!this.gone && this.next < now + 1) { const o = this.C.next(st), t = this.next, B = this.beat, L = o.beats * B; this.plan(t, o); this.t0 = t; this.chord(t, L, o, st); for (const n of o.notes) this.q.push({ t: t + n.b * B + S.r() * 0.024, n }); this.q.sort((a, b) => a.t - b.t); this.next = t + L; }
    while (this.q.length && this.q[0].t < now + 0.9) { if (S.own && this.q[0].t > now + 0.2 && S.lacks(this.q[0].n)) break; const e = this.q.shift(); if (e.t > now - 0.1) this.note(Math.max(e.t, now + 0.004), e.n, st); }
    if (!this.gone) this.drive(now, st);
  }
  // A fight cannot wait for the next chord. A low pulse and a short bowed figure, on the beat of the piece, start and stop within half a second.
  drive(now, st) {
    if (this.sc.war) return this.war(now, st);
    const S = this.S, d = st.danger, n = Math.max(2, Math.round(this.beat / 0.34)), gap = this.beat / n; if (d < 0.2 || this.t0 === undefined) { this.dt = 0; return; }
    if (!(this.dt > now - 0.02)) { this.di = Math.ceil((now + 0.08 - this.t0) / gap); this.dt = this.t0 + this.di * gap; }
    while (this.dt < now + 0.42) {
      if (Math.abs(this.dt - this.t0) < gap / 2) { this.dt = this.t0; this.di = 0; } const t = Math.max(this.dt, now + 0.004), i = mod(this.di, n * 2), hit = i === 0 ? 1 : i === n ? 0.75 : i === n * 2 - 1 ? 0.5 : i === n - 1 && this.C.arp[1] >= 0 ? 0.4 : 0, o = this.at(t); this.di++; this.dt += gap; if (S.dipped(this, t)) continue;
      if (hit) this.note(t, { i: 'tom', m: 41, d: 1, v: hit * (0.35 + 0.65 * d), role: 'drive' }, st);
      if (o && d > 0.45 && (hit || this.C.arp[i % 8] >= 0)) { const m = this.C.near(o.bass + (i === n + 1 ? 19 : 12), o.pcs, o.bass + 9, o.bass + 21); this.note(t, { i: 'spic', m, d: 0.1, v: (0.45 + 0.35 * hit) * d, role: 'drive' }, st); }
    }
  }
  // The warden's drums and low strings. They keep to the beat of the piece from its first note to its last.
  war(now, st) {
    const S = this.S, W = this.sc.war, gap = this.beat / 2, d = Math.max(st.warden ? 0.8 : 0, st.danger); if (d < 0.2 || this.t0 === undefined) { this.dt = 0; return; }
    if (!(this.dt > now - 0.02)) { this.di = Math.max(0, Math.ceil((now + 0.06 - this.t0) / gap)); this.dt = this.t0 + this.di * gap; }
    while (this.dt < now + 0.42) {
      if (Math.abs(this.dt - this.t0) < gap / 2) { this.dt = this.t0; this.di = 0; } const t = Math.max(this.dt, now + 0.004), i = mod(this.di, 16), o = this.at(t), [a, b, c] = [W.tom, W.str, W.boom].map(x => +x[i] / 9); this.di++; this.dt += gap; if (S.dipped(this, t)) continue;
      if (a) this.note(t, { i: 'tom', m: 41, d: 1, v: a * (0.5 + 0.5 * d), role: 'drive' }, st); if (c) this.note(t, { i: 'boom', m: 31, d: 1, v: c * (0.6 + 0.4 * d), role: 'drive' }, st);
      if (o && b) { const up = i % 8 === 6 ? 15 : i % 8 === 3 ? 12 : 7; this.note(t, { i: 'spic', m: i % 2 || i % 8 === 6 ? this.C.near(o.bass + up, o.pcs, o.bass + 5, o.bass + 17) : o.bass, d: 0.1, v: b * 0.95 * d, role: 'drive' }, st); }
    }
  }
  chord(t, L, o, st) {
    const S = this.S, c = S.ctx, sc = this.sc, dark = 1 - 0.38 * st.night - 0.25 * st.danger + 0.2 * st.awake, cut = sc.cut * dark, a = Math.min(3.4, L * 0.36), rel = 1.5; if (S.trace) { o.pads.forEach(m => S.trace.push({ t, i: 'pad', m, d: L, v: 0.3, role: 'pad' })); if (o.bassOn) S.trace.push({ t, i: 'bass', m: o.bass, d: L, v: 0.3, role: 'bass' }); }
    // Pads: each voice is two slightly detuned oscillators, one leaning left and one right, through a slowly breathing filter.
    const P = new Note(S, 'music', t, { dest: this.strip.pad, pri: 5 }), sides = [-0.62, 0.62].map((x, i) => { const f = c.createBiquadFilter(), p = c.createStereoPanner(); f.type = 'lowpass'; f.Q.value = 0.3; slow(f.frequency); f.frequency.setValueAtTime(S.fr(cut * 0.45), t); f.frequency.linearRampToValueAtTime(S.fr(cut * (i ? 1.05 : 0.95)), t + L * 0.55); f.frequency.linearRampToValueAtTime(S.fr(cut * 0.55), t + L + 3); p.pan.value = x; f.connect(p).connect(P.out); P.nodes.push(f, p); return f; });
    o.pads.forEach((m, i) => { const g = 0.0145 * (i === 0 ? 1.05 : 1 - i * 0.07) * (sc.pad === 'bowed' ? 1.05 : 1), at = t + i * 0.13; for (const k of [0, 1]) P.osc(at, { f: hz(m), wave: sc.pad === 'bowed' ? 'string' : 'warm', det: (k ? 1 : -1) * (m < 57 ? 3 : 5) + S.r() * 2 - 1, a, h: L - a, r: rel, g, vib: sc.pad === 'bowed' ? 5 : 0, vr: 4.3 + S.r() * 1, vd: 1, into: sides[k] }); }); P.done();
    if (o.bassOn) { const b = new Note(S, 'music', t, { dest: this.strip.bass, pri: 5 }); b.osc(t, { f: hz(o.bass), wave: 'round', a: 0.9, h: L - 1.2, r: 0.9, g: 0.027, lp: 420 }); b.done(); }
    if (o.choir > 0) this.sing(t + 0.3, L, o.pads.slice(1), 0.0125 * o.choir * (sc.choir === 'ah' ? 0.9 : 1) * (1 + 0.25 * st.awake), sc.choir || 'oo', this.strip.choir); if (sc.war) this.sing(t + 0.3, L, o.pads.slice(1, 3).map(m => m + 12), 0.011, 'ah', this.strip.choir);
    if (sc.war) { const w = new Note(S, 'music', t, { dest: this.strip.swell, pri: 4 }); for (const m of [o.bass, o.bass + 7, o.bass + 12]) for (const q of [-6, 6]) w.osc(t, { f: hz(m), wave: 'string', det: q, a: L * 0.55, h: L * 0.2, r: 0.35, g: 0.021, lp: 160, lpTo: 1900, sweep: L * 0.75 }); w.done(); } // low horns that grow towards the next chord
    if (st.danger > 0.25) { const d = new Note(S, 'music', t, { dest: this.strip.bass, pri: 4 }); for (const q of [0, 0.7]) d.osc(t, { f: hz(o.bass) + q, a: 2, h: L - 2, r: 0.8, g: 0.017 * st.danger }); d.done(); }
  }
  // Distant voices: rich waves through three vowel resonances that drift from one vowel towards another.
  sing(t, L, ms, g, vowel, dest, a = 2.4, cat = 'music', extra = {}) {
    const S = this.S, c = S.ctx, V = vowel === 'ah' ? [[620, 760, 1, 5], [1080, 1180, 0.5, 7], [2500, 2600, 0.1, 9]] : [[330, 420, 1, 4], [760, 900, 0.32, 6], [2250, 2350, 0.05, 9]], N = new Note(S, cat, t, { dest, pri: 4, ...extra }), mixer = c.createGain(); N.nodes.push(mixer); mixer.gain.value = 1;
    for (const [f0, f1, lv, q] of V) { const f = c.createBiquadFilter(), k = c.createGain(); f.type = 'bandpass'; f.Q.value = q * 0.5; slow(f.frequency); f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + L * 0.6); k.gain.value = lv * 1.5; mixer.connect(f).connect(k).connect(N.out); N.nodes.push(f, k); }
    for (const m of ms) for (const d of [-7, 6]) N.osc(t + S.r() * 0.25, { f: hz(m), wave: 'voice', det: d + S.r() * 3, a, h: Math.max(0.05, L - a), r: 1.3, g, vib: 9, vr: 4.6 + S.r() * 0.9, vd: 0.6 + S.r() * 0.4, into: mixer }); N.done(); return N;
  }
  note(t, n, st) {
    const S = this.S, sc = this.sc, d = n.d * this.beat, v = n.v; if (S.trace) S.trace.push({ t, i: n.i, m: n.m, d, v, role: n.role }); const star = n.role === 'star', dest = this.strip[star ? 'star' : n.i] || this.strip.felt, pan = n.role === 'lead' ? (S.r() - 0.5) * 0.3 : n.role === 'heart' || n.i === 'tom' || n.i === 'boom' ? 0 : (S.r() - 0.5) * 1.3, N = new Note(S, 'music', t, { dest, pan, gain: pan ? 0.71 : 1, pri: n.role === 'lead' ? 3 : n.role === 'heart' || n.role === 'drive' ? 2 : 1 });
    if (n.i === 'breath') { N.osc(t, { f: hz(n.m), wave: 'reed', a: 0.16, dec: 0.5, s: 0.8, h: d, r: 0.22, g: 0.105 * v, vib: 11, vr: 4.7, vd: 0.45, lp: 2200 }); N.noise(t, { n: 'pink', bp: hz(n.m) * 2, q: 3, a: 0.09, dec: 0.2, s: 0.5, h: d * 0.9, r: 0.16, g: 0.07 * v }); }
    else if (n.i === 'bowed') { for (const q of [-4, 4]) N.osc(t, { f: hz(n.m), wave: 'string', det: q, a: 0.45, h: d, r: 0.5, g: 0.075 * v, vib: 9, vr: 4.9 + q * 0.03, vd: 0.7, lp: 700, lpTo: sc.war ? 3200 : 1500, sweep: 0.9 }); if (sc.war) N.osc(t, { f: hz(n.m + 12), wave: 'string', det: 2, a: 0.5, h: d, r: 0.5, g: 0.034 * v, vib: 10, vr: 5.1, vd: 0.5, lp: 2600 }); }
    else if (n.i === 'spic') { for (const q of [-5, 5]) N.osc(t, { f: hz(n.m), wave: 'string', det: q, a: 0.022, h: 0.07, r: 0.075, g: (sc.war ? 0.1 : 0.075) * v, lp: sc.war ? 1000 + 3200 * v : 600 + 900 * v }); if (sc.war && v > 0.6) N.noise(t, { n: 'pink', bp: 2100, q: 0.9, a: 0.004, r: 0.025, g: 0.035 * v }); /* the bite of the bow, which small speakers need */ }
    else if (n.i === 'tom') { N.osc(t, { f: 158, to: 84, glide: 0.09, a: 0.007, r: 0.1, g: 0.11 * v }); N.osc(t, { f: 78, to: 54, glide: 0.12, a: 0.01, r: 0.1, g: 0.07 * v }); N.noise(t, { n: 'pink', bp: 420, q: 0.7, a: 0.006, r: 0.03, g: 0.2 * v }); }
    else if (n.i === 'boom') { N.osc(t, { f: 96, to: 41, glide: 0.2, a: 0.006, r: 0.42, g: 0.24 * v }); N.noise(t, { n: 'brown', lp: 190, a: 0.005, r: 0.16, g: 0.3 * v }); N.noise(t, { n: 'pink', bp: 900, q: 0.6, a: 0.003, r: 0.02, g: 0.1 * v }); }
    else if (n.i === 'drum') { N.osc(t, { f: 86, to: 52, glide: 0.16, a: 0.012, r: 0.18, g: 0.21 * v }); N.noise(t, { n: 'brown', lp: 260, a: 0.008, r: 0.05, g: 0.12 * v }); }
    else N.tine(t, n.i, n.m, v * ({ felt: 0.27, glass: 0.23, wood: 0.3, lute: 0.32, bell: 0.2 }[n.i] || 0.2) * (n.m < 55 ? 1.15 : 1), { lp: 1400 + 6500 * v * (1 - 0.35 * st.night) });
    N.done();
  }
  // Leave: fade, then take the whole strip apart.
  leave(t, tau = 1.8) { this.gone = t + tau * 8; this.q.length = 0; this.level(0, t, tau); }
  free() { for (const n of this.nodes) try { n.disconnect(); } catch { /* gone */ } }
}

/* ---------- the public class ---------- */
const KNOBS = ['boost', 'pulse', 'night', 'water', 'space', 'danger', 'awake', 'third', 'jet', 'under', 'menu', 'landed'];
const WAVES = { warm: n => Math.pow(n, -1.7), round: n => [0, 1, 0.42, 0.12, 0.05][n] || 0, string: n => Math.pow(n, -1.25) * (n % 2 ? 1 : 0.72) * Math.exp(-n / 16), voice: n => Math.pow(n, -1.05) * Math.exp(-n / 20), reed: n => [0, 1, 0.22, 0.16, 0.05, 0.03][n] || 0, core: n => Math.pow(n, -1.1) * Math.exp(-n / 9) };
export class Sound {
  // o: {ctx} to use a given (for example offline) context, {seed} for repeatable sound, {trace: []} to record every note of the score.
  constructor(o = {}) {
    this.ctx = o.ctx || null; this.own = !o.ctx; this.r = rng(num(o.seed, 20260)); this.trace = o.trace || null; this.vol = { master: 0.9, music: 0.8, effects: 0.9 }; this.ready = false; this.paused = false; this.hiddenPause = false; this.live = { music: [], fx: [], voice: [], amb: [], ui: [] }; this.stats = { stolen: 0, dropped: 0 }; this.tines = new Map(); this.waves = new Map(); this.score = null; this.old = []; this.last = {}; this.jetHold = false; this.jetT = -1; this.lastSet = -1; this.gust = 0.4; this.gustTo = 0.5; this.gustT = 0; this.nextWave = 0; this.nextChime = 0; this.nextPop = 0; this.nextCreak = 0; this.want = null; this.wantT = 0; this.build = [];
    this.st = { mode: 'foot', speed: 0, throttle: 0, boost: 0, pulse: 0, alt: 0, night: 0, wind: 0, biome: null, water: 0, space: 0, danger: 0, awake: 0, third: 0, lit: 0, jet: 0, under: 0, menu: 0, landed: 0, seed: 0, warden: 0 }; this.turn = new Map();
  }
  fr(f) { const x = num(f, 440); return clamp(x, 16, this.ctx.sampleRate * 0.44); }
  wave(k) { let w = this.waves.get(k); if (!w) { const N = 40, im = new Float32Array(N), re = new Float32Array(N); let s = 0; for (let n = 1; n < N; n++) { im[n] = WAVES[k](n) * (n % 4 > 1 ? -1 : 1); s += im[n] * im[n]; } s = 1 / Math.sqrt(s); for (let n = 1; n < N; n++) im[n] *= s; w = this.ctx.createPeriodicWave(re, im, { disableNormalization: true }); this.waves.set(k, w); } return w; }
  // Note buffers are kept, up to a limit; the one unused for longest goes first.
  tine(kind, m) { const base = Math.round(m / 4) * 4, k = kind + base; let b = this.tines.get(k); if (b) { this.tines.delete(k); this.tines.set(k, b); } else { if (this.tines.size >= 60) this.tines.delete(this.tines.keys().next().value); let q; const g = this.job?.k === k ? this.job.g : tineJob(kind, base, this.ctx.sampleRate); do q = g.next(); while (!q.done); if (this.job?.k === k) this.job = null; const a = q.value; b = this.ctx.createBuffer(1, a.length, this.ctx.sampleRate); b.getChannelData(0).set(a); this.tines.set(k, b); } return [b, base]; }
  stereo(a, b) { const u = this.ctx.createBuffer(2, a.length, this.ctx.sampleRate); u.getChannelData(0).set(a); u.getChannelData(1).set(b); return u; }

  // The hall and the noise loops take a moment to make. Calling this while the game loads keeps the first click smooth.
  static prepare(sr = 48000) { if (Sound.raw?.sr === sr) return Sound.raw.b; const b = { hall: renderHall(sr, 4.6, 11), bugs: renderBugs(sr, 7.3, 77) }; [['white', 2.3], ['pink', 5.3], ['brown', 6.1]].forEach(([k, s], i) => { b[k] = [renderNoise(k, sr, s, 101 + i), renderNoise(k, sr, s, 202 + i)]; }); Sound.raw = { sr, b }; return b; }

  // Call from a click or key press. Safe to call again.
  start() {
    if (this.ready) { if (this.own && !this.paused && !this.hiddenPause && this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {}); return true; }
    try {
      if (!this.ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false; try { this.ctx = new A({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { this.ctx = new A(); } }
      const c = this.ctx, sr = c.sampleRate, gain = v => { const g = two(c.createGain()); g.gain.value = v; return g; }, filt = (type, f, q = 0.5) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = this.fr(f); n.Q.value = q; return n; };
      // Mix desk: music / effects -> sum -> rumble filter -> limiter -> safety curve -> out.
      const B = this.bus = { music: gain(0), musicSend: gain(0), fx: gain(0), fxSend: gain(0), amb: gain(1), eng: gain(1), ui: gain(0) }; B.sum = gain(1); B.master = gain(0); const low = this.low = filt('highpass', 32, 0.6), lim = this.lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = 0.004; lim.release.value = 0.22;
      const post = gain(0.62), clip = c.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.2 * Math.tanh((a - 0.7) / 0.2)); } clip.curve = cv;
      const muffle = this.muffle = filt('lowpass', 20000, 0.3), musLp = this.musLp = filt('lowpass', 16000, 0.3), sum = B.sum; const air = filt('highshelf', 1400); air.gain.value = 4; B.music.connect(air).connect(musLp).connect(sum); B.amb.connect(B.fx); B.eng.connect(B.fx); B.fx.connect(muffle).connect(sum); B.ui.connect(sum); const hall = c.createConvolver(); hall.normalize = false; const raw = Sound.prepare(sr); hall.buffer = this.stereo(raw.hall[0], raw.hall[1]); B.musicSend.connect(hall); B.fxSend.connect(hall); const ret = gain(0.5); hall.connect(ret).connect(sum); sum.connect(B.master).connect(low).connect(lim).connect(post).connect(clip).connect(c.destination);
      this.buf = {}; for (const k in raw) if (k !== 'hall') this.buf[k] = this.stereo(raw[k][0], raw[k][1]);
      // Beds: looping noise or tones whose level and colour follow the state.
      this.P = {}; const reg = (k, p, v) => { p.value = v; this.P[k] = { p, v }; return p; }, bed = (k, buf, dest, fs, off = 0, rate = 1) => { const s = c.createBufferSource(); s.buffer = this.buf[buf]; s.loop = true; s.playbackRate.value = rate; let e = s; fs.forEach(([ty, f, q], i) => { const x = filt(ty, f, q); slow(reg(k + 'F' + (i || ''), x.frequency, this.fr(f))); e.connect(x); e = x; }); const g = gain(0); reg(k, g.gain, 0); e.connect(g); this.nap(k, g, dest); s.start(0, off); (this.beds ||= []).push(s); return g; };
      bed('windLow', 'brown', B.amb, [['lowpass', 260, 0.4], ['highpass', 70, 0.5]], 1); bed('windMid', 'pink', B.amb, [['bandpass', 480, 0.7]], 2); bed('windHigh', 'pink', B.amb, [['bandpass', 1500, 2.2]], 4); bed('leaf', 'pink', B.amb, [['highpass', 1700, 0.3], ['lowpass', 5200, 0.3]], 0.5, 0.9); bed('surf', 'pink', B.amb, [['lowpass', 520, 0.3], ['highpass', 80, 0.5]], 3); bed('bugs', 'bugs', B.amb, [['lowpass', 5200, 0.3]]); bed('lava', 'brown', B.amb, [['lowpass', 230, 0.5], ['highpass', 45, 0.5]], 5, 0.8); bed('under', 'brown', B.amb, [['lowpass', 260, 0.5], ['highpass', 60, 0.5]], 2.5, 0.7);
      bed('engLow', 'brown', B.eng, [['lowpass', 110, 0.7], ['highpass', 42, 0.5]], 0.7); bed('engAir', 'pink', B.eng, [['bandpass', 900, 0.6], ['lowpass', 4000, 0.3]], 1.3); bed('engBoost', 'brown', B.eng, [['bandpass', 320, 0.6], ['lowpass', 2400, 0.3]], 3.3, 1.3); bed('jet', 'pink', B.fx, [['bandpass', 620, 0.55], ['lowpass', 2600, 0.3]], 2.2); bed('jetLow', 'brown', B.fx, [['lowpass', 200, 0.6], ['highpass', 60, 0.5]], 4.1);
      const tone = (k, wave, f, dest, det = 0) => { const o = c.createOscillator(); if (wave) o.setPeriodicWave(this.wave(wave)); o.detune.value = det; reg(k + 'P', o.frequency, f); const g = gain(0); reg(k, g.gain, 0); o.connect(g); if (k.startsWith('pt')) g.connect(dest); else this.nap(k, g, dest); o.start(0); (this.beds ||= []).push(o); return g; };
      const coreLp = filt('lowpass', 260, 0.6); reg('coreF', coreLp.frequency, 260); coreLp.connect(B.eng); tone('core1', 'core', 49, coreLp, -4); tone('core2', 'core', 49, coreLp, 5); const tl = filt('lowpass', 1500, 0.3); tl.connect(B.eng); tone('turb1', null, 330, tl); tone('turb2', null, 331.4, tl); tone('hum1', 'round', 55, B.eng); tone('hum2', null, 110.4, B.eng); tone('hum3', null, 165.3, B.eng);
      const pw = gain(0), pOut = gain(1); reg('pulse', pw.gain, 0); this.nap('pulse', pw, pOut); pOut.connect(B.eng); const pf = filt('lowpass', 900, 0.4); reg('pulseF', pf.frequency, 900); pf.connect(pw); const pws = gain(0.6); pOut.connect(pws).connect(B.fxSend); [[1, -4, 0.09], [1.5, 3, 0.055], [2, 5, 0.06], [3, -5, 0.028], [4, 4, 0.016]].forEach(([q, det, lv], i) => { const g = tone('pt' + i, 'warm', 55 * q, pf, det); this.P['pt' + i].p.value = lv; this.P['pt' + i].v = lv; g.gain.value = lv; }); this.pq = [1, 1.5, 2, 3, 4]; bed('pulseAir', 'pink', B.eng, [['bandpass', 700, 0.8]], 5.5);
      this.ready = true; this.failed = false; if (this.own) Sound.raw = null; if (this.paused || this.hiddenPause) { this.quiet = true; this.apply(); } this.volume(this.vol.master, this.vol.music, this.vol.effects, 0.4); { const k = this.key(); this.scene(k, k === 'space' ? 0 : this.st.seed, c.currentTime); }
      if (this.own) { if (c.state !== 'running' && !this.quiet) c.resume?.()?.catch?.(() => {}); this.beat = setInterval(() => { this.tick(); this.ahead(2); }, 350); this.beat?.unref?.(); if (globalThis.document?.addEventListener) { this.onHide = () => { this.hiddenPause = document.hidden; this.apply(); }; document.addEventListener('visibilitychange', this.onHide); } } return true;
    } catch (e) { console.warn('Sound is off:', e?.message || e); this.dispose(); this.failed = true; return false; }
  }
  volume(master = this.vol.master, music = this.vol.music, effects = this.vol.effects, tau = 0.05) {
    const v = this.vol = { master: sat(num(master, 0.9)), music: sat(num(music, 0.8)), effects: sat(num(effects, 0.9)) }; if (!this.ready) return; const t = this.ctx.currentTime, k = x => x * x, B = this.bus, set = (g, x) => g.gain.setTargetAtTime(x, t, tau); if (!this.quiet) set(B.master, k(v.master) * 1.6); set(B.music, k(v.music) * 1.5); set(B.musicSend, k(v.music) * 1.5); set(B.fx, k(v.effects) * 1.2); set(B.fxSend, k(v.effects) * 1.2); set(B.ui, k(v.effects) * 1.2);
  }
  // Fade out, then stop the clock; fade back in on return. Nothing piles up meanwhile because the audio clock stands still.
  suspend(on) { this.paused = !!on; this.apply(); }
  apply() {
    if (!this.ready) return; const off = this.paused || this.hiddenPause, c = this.ctx, g = this.bus.master.gain; clearTimeout(this.timer); if (off) { if (!this.quiet) { this.quiet = true; g.setTargetAtTime(0, c.currentTime, 0.03); } this.timer = setTimeout(() => { if (this.quiet) c.suspend?.()?.catch?.(() => {}); }, 220); this.timer?.unref?.(); }
    else if (this.quiet) { const back = () => { if (!this.quiet || this.paused || this.hiddenPause) return; this.quiet = false; g.setTargetAtTime(this.vol.master ** 2 * 1.6, c.currentTime + 0.02, 0.09); }; const p = c.resume?.(); p?.then ? p.then(back, () => {}) : back(); }
  }
  dispose() { clearInterval(this.beat); clearTimeout(this.timer); if (this.onHide) document.removeEventListener('visibilitychange', this.onHide); for (const s of this.beds || []) try { s.stop(); s.disconnect(); } catch { /* not started */ } try { this.bus?.master?.disconnect(); } catch { /* never joined */ } this.ready = false; this.quiet = false; this.score = null; this.beds = this.naps = null; this.old = []; this.last = {}; this.build = []; this.job = null; this.tines.clear(); this.waves.clear(); for (const k in this.live) this.live[k] = []; this.jetHold = false; this.jetT = -1; this.lastTick = this.want = this.musCut = this.mufCut = undefined; this.framed = false; this.nextWave = this.nextChime = this.nextPop = this.nextCreak = 0; if (this.own) { this.ctx?.close?.()?.catch?.(() => {}); this.ctx = null; } }
  track(n) {
    const L = this.live[n.cat], now = this.ctx.currentTime; for (let i = L.length - 1; i >= 0; i--) if (L[i].dead || L[i].end < now) L.splice(i, 1); if (L.length >= LIMITS[n.cat]) { let w = 0; for (let i = 1; i < L.length; i++) if (L[i].pri < L[w].pri || (L[i].pri === L[w].pri && L[i].t < L[w].t)) w = i; if (L[w].pri > n.pri) { n.kill(now, 0.004); this.stats.dropped++; return; } L[w].kill(now, 0.05); L.splice(w, 1); this.stats.stolen++; } L.push(n);
  }
  // A silent bed is unplugged, so it costs nothing until it is wanted again.
  nap(k, node, dest) { this.P[k].node = node; this.P[k].dest = dest; this.P[k].off = true; (this.naps ||= []).push(this.P[k]); }
  to(k, v, tau) {
    const q = this.P[k], d = Math.abs(v - q.v), now = this.ctx.currentTime; if (q.node && v < 2e-5) { v = 0; if (q.v === 0) { if (!q.off && now > q.idle) { q.off = true; q.node.disconnect(); } return; } } else if (d < 1e-5 || d < Math.abs(q.v) * 0.004) return;
    if (q.node) { q.idle = now + tau * 10; if (q.off && v > 0) { q.off = false; q.node.connect(q.dest); } } q.v = v; q.p.setTargetAtTime(v, now, tau);
  }

  /* ---- state, once a frame ---- */
  set(s) {
    const z = this.st; if (s && typeof s === 'object') {
      z.mode = typeof s.mode === 'string' ? s.mode : z.mode; for (const k of KNOBS) z[k] = sat(num(s[k])); z.throttle = Math.min(1, Math.abs(num(s.throttle))); z.wind = clamp(num(s.wind), 0, 2); z.lit = clamp(num(s.lit), 0, 5); z.warden = Math.floor(clamp(num(s.warden), 0, 3)); z.speed = Math.min(1e9, Math.abs(num(s.speed))); z.alt = clamp(num(s.alt), 0, 1e9); if (s.seed !== undefined) z.seed = num(s.seed) >>> 0; const b = sceneOf(s.biome); if (b) z.biome = b; else if (s.biome === null || s.biome === undefined) z.biome = z.biome || null;
    } if (this.ready) { this.framed = true; this.tick(true); if (this.own) this.ahead(1); }
  }
  tick(framed) {
    if (!this.ready || this.quiet) return; try {
      if (framed && this.own && !this.paused && this.ctx.state !== 'running') { const w = performance.now(); if (!(w - this.tryT < 1000)) { this.tryT = w; this.ctx.resume?.()?.catch?.(() => {}); } }
      const now = this.ctx.currentTime; if (this.lastTick !== undefined && now - this.lastTick < 0.03 && now >= this.lastTick) return; const dt = clamp(now - (this.lastTick ?? now), 0, 0.5); this.lastTick = now;
      this.music(now); this.beds_(now, dt); this.nature(now);
    } catch (e) { if (!this.warned) { this.warned = true; console.warn('Sound:', e?.stack || e); } }
  }
  // A note whose buffer is not made yet. It may wait in the queue a little, while ahead() makes it.
  lacks(n) { return !!own(TINES, n.i) && !this.tines.has(n.i + Math.round(n.m / 4) * 4); }
  // The list is worked from its end: calls and rewards, which come unasked, before notes the score will announce itself.
  // Make note buffers ahead of need, a few milliseconds at a time: first what the written chord still asks for, then the rest of the place and the effects.
  ahead(ms = 4) {
    if (!this.ready || this.quiet) return; const t0 = performance.now(), late = () => performance.now() - t0 > ms, need = (i, m) => this.lacks({ i, m });
    while (!late()) {
      if (!this.job) { let w = null; for (const e of this.score?.q || []) if (need(e.n.i, e.n.m)) { w = [e.n.i, e.n.m]; break; } while (!w && this.build.length) { const b = this.build.pop(); if (need(b[0], b[1])) w = b; } if (!w) return; const m = Math.round(w[1] / 4) * 4; this.job = { k: w[0] + m, kind: w[0], m, g: tineJob(w[0], m, this.ctx.sampleRate) }; }
      const J = this.job, q = J.g.next(); if (q.done) { J.g = { next: () => q }; this.tine(J.kind, J.m); }
    }
  }
  key() { if (this.st.warden) return 'warden' + (this.st.warden > 1 ? this.st.warden : ''); return this.st.space > 0.5 ? 'space' : this.st.biome || 'space'; }
  // place: a place or a part of the warden's score. A place goes on with its next piece whenever one comes back to it. rest: seconds of quiet first.
  scene(place, seed, t, rest = 0) {
    const war = SCENES[place].war, n = war ? 0 : this.turn.get(place) || 0, key = n ? place + (n + 1) : place; if (!war && SCENES[place + '2']) this.turn.set(place, (n + 1) % 3); const was = this.score;
    if (was) { was.leave(t, war ? 0.5 : was.sc.war ? 2.2 : 1.8); this.old.push(was); } this.score = new Score(this, key, seed || hash(key.length, 40), t + rest); this.score.seed = seed; this.score.place = place; const sc = SCENES[key], S = new Set(), want = (k, a, b) => { if (own(TINES, k)) for (let m = Math.round(a / 4) * 4; m <= Math.round(b / 4) * 4; m += 4) S.add(k + '|' + m); }; want(sc.arp, sc.padReg[0] + 7, sc.padReg[1] + 12); for (const k of [sc.night, sc.alt, sc.lead]) want(k, sc.reg[0], sc.reg[1]); for (const k of ['felt|64', 'felt|68', 'wood|68', 'wood|72', 'lute|52', 'lute|56', 'lute|60']) { S.delete(k); S.add(k); } S.forEach(k => { if (/^(glass|bell)/.test(k)) S.delete(k); }); want('glass', 60, 100); want('bell', 56, 88); this.build = [...S].map(x => { const [k, m] = x.split('|'); return [k, +m]; }); }
  music(now) {
    const z = this.st, key = this.key(), id = key + (key === 'space' ? '' : z.seed), P = this.score, war = P.sc.war; if (id !== this.want) { this.want = id; this.wantT = now; }
    const have = P.place + (P.place === 'space' ? '' : P.seed || 0); if (id !== have && now - this.wantT >= (z.warden ? 0.25 : war ? 1.2 : this.firstScene ? 2.5 : 0)) { this.scene(key, key === 'space' ? 0 : z.seed, now, war && !z.warden ? 3.5 : 0); }
    else if (id === have && !war && SCENES[key + '2'] && P.C.i >= P.len && P.C.i % 4 === 0 && P.next < now + 1.1 && z.danger < 0.1 && !(P.dipEnd > now)) this.scene(key, P.seed, now, 4 + this.r() * 5); // the piece is over: a breath, then another
    else if (z.danger > 0.2 && this.score.t0 === undefined && this.score.next > now + 0.7) { this.score.next = now + 0.1; this.score.level(1, now, 0.4); } // no quiet when a fight begins
    if (this.framed) this.firstScene = true;
    for (let i = this.old.length - 1; i >= 0; i--) if (this.old[i].gone < now) { this.old[i].free(); this.old.splice(i, 1); } this.score.tick(now, z); const cut = z.menu > 0.5 ? 1400 : 16000; if (cut !== this.musCut) { this.musCut = cut; this.musLp.frequency.setTargetAtTime(this.fr(cut), now, 0.25); } const mf = z.under > 0.5 ? 420 : z.menu > 0.5 ? 1200 : 20000; if (mf !== this.mufCut) { this.mufCut = mf; this.muffle.frequency.setTargetAtTime(this.fr(mf), now, 0.12); }
  }
  // Notes of the present harmony, so that effects and creatures always fit the music.
  chordTones(lo, hi) { const c = this.score?.at(this.ctx.currentTime), pcs = c ? c.pcs : [0, 4, 7], o = []; for (let m = lo; m <= hi; m++) if (pcs.includes(mod(m, 12)) && !(c && clash(m, c.pads))) o.push(m); if (o.length < 2) for (let m = lo; m <= hi; m++) if (pcs.includes(mod(m, 12))) o.push(m); return o.length ? o : [lo]; }
  dipped(sc, t) { return sc.dipEnd > t && sc.dipV < 0.2; }
  tuned(m) { const sc = this.score?.sc || SCENES.space, S = SCALES[sc.scale], held = this.score?.at(this.ctx.currentTime)?.pads || []; for (const d of [0, 1, -1, 2, -2, 3, -3]) { const q = Math.round(m) + d; if (S.includes(mod(q - sc.root, 12)) && !clash(q, held)) return q; } return Math.round(m); }

  beds_(now, dt) {
    const z = this.st, A = AIR[z.biome] || AIR.verdant, ship = z.mode === 'ship', out = 1 - z.space, thin = Math.exp(-z.alt / 9000) * out * (A.wind ? 1 : 0), fast = sat(Math.log1p(z.speed / (ship ? 30 : 9)) / (ship ? 3.2 : 1.9)), inside = ship && !z.third ? 0.45 : 1;
    this.gustT -= dt; if (this.gustT < 0) { this.gustT = 1.2 + this.r() * 3.4; this.gustTo = Math.pow(this.r(), 1.4); } this.gust += (this.gustTo - this.gust) * (1 - Math.exp(-dt * 0.8)); const gu = this.gust, high = ss(40, 900, z.alt), base = Math.max(z.wind, A.least || 0) * A.wind * thin * (0.4 + 0.75 * gu) * (1 + 0.6 * high), rush = fast * thin, wnd = (base * 0.5 + rush * (ship ? 0.95 : 0.55)) * inside * (1 - 0.7 * z.under);
    this.to('windLow', 0.2 * wnd, 0.35); this.to('windLowF', 170 + 260 * wnd, 0.4); this.to('windMid', 0.17 * wnd * (0.6 + 0.6 * gu), 0.3); this.to('windMidF', this.fr(A.tone * (0.7 + 0.55 * gu + 0.7 * rush)), 0.5); this.to('windHigh', 0.075 * wnd * wnd * (0.3 + gu), 0.4); this.to('windHighF', 1050 + 620 * gu + 800 * rush, 0.6);
    const ground = Math.exp(-z.alt / 60) * out * (1 - z.under) * inside; this.to('leaf', 0.05 * A.leaf * ground * (0.12 + z.wind * gu * 1.1), 0.5); this.to('bugs', 0.18 * A.bugs * ground * ss(0.35, 0.9, z.night), 1.2); const lava = z.biome === 'ember', sea = z.water * out * (1 - z.under) * inside * Math.exp(-z.alt / 160); this.to('surf', lava || z.biome === 'glacial' ? 0 : 0.085 * sea, 0.6); this.to('lava', lava ? out * inside * (0.05 + 0.2 * z.water) * Math.exp(-z.alt / 500) : 0, 0.8); this.to('under', 0.16 * z.under, 0.2);
    // Ship: a low body, a soft tone, air, a boost roar, a hum for the quiet between worlds and a chord for the long pulse flight.
    const on = ship ? 1 : 0, th = ship ? z.throttle * (1 - 0.7 * z.landed) : 0, bo = ship ? z.boost : 0, pu = ship ? z.pulse : 0, sp = ship ? sat(Math.log10(1 + z.speed / 40) / 2) : 0, ext = z.third ? 1.15 : 0.9, live = on * (1 - 0.4 * z.landed), body = 0.25 + 0.75 * th;
    this.to('engLow', live * ext * (0.13 * body + 0.09 * bo), 0.22); this.to('engLowF', 85 + 90 * th + 80 * bo + 30 * sp, 0.3); this.to('engAir', live * ext * (0.012 + 0.075 * th + 0.06 * bo) * (0.35 + 0.65 * out), 0.2); this.to('engAirF', 520 + 700 * th + 600 * bo + 300 * sp, 0.3); this.to('engBoost', live * 0.17 * bo, 0.16); this.to('engBoostF', 240 + 260 * bo + 120 * sp, 0.4);
    const f0 = hz(24 + mod(this.score.sc.root, 12) + (mod(this.score.sc.root, 12) < 4 ? 12 : 0)), pitch = f0 * (1 + 0.1 * th + 0.09 * bo + 0.08 * sp); for (const k of ['core1', 'core2']) { this.to(k, live * (0.01 + 0.012 * th + 0.006 * bo) * (k === 'core2' ? 0.4 : 1), 0.25); this.to(k + 'P', pitch, 0.45); } this.to('coreF', (z.third ? 200 : 150) + 330 * th + 300 * bo, 0.3); this.to('turb1', live * (0.0015 + 0.003 * th) * (1 - 0.6 * pu), 0.4); this.to('turb2', live * (0.0015 + 0.003 * th) * (1 - 0.6 * pu), 0.4); this.to('turb1P', pitch * 6 * (1 + 0.33 * th + 0.16 * bo), 0.7); this.to('turb2P', pitch * 6.035 * (1 + 0.33 * th + 0.16 * bo), 0.7);
    const hum = on * z.space * (1 - 0.6 * th); this.to('hum1', 0.011 * hum, 1); this.to('hum2', 0.006 * hum, 1); this.to('hum3', 0.003 * hum, 1); this.to('hum1P', f0, 0.8); this.to('hum2P', f0 * 2.006, 0.8); this.to('hum3P', f0 * 3.004, 0.8); this.to('pulse', pu * 0.32, 0.5); this.to('pulseF', 260 + 1500 * pu, 0.8); this.to('pulseAir', 0.05 * pu, 0.5); this.to('pulseAirF', 350 + 900 * pu, 0.9); this.pq.forEach((q, i) => this.to('pt' + i + 'P', f0 * q, 0.8));
    const jet = this.jetHold || z.jet > 0.1 || z.mode === 'jet' || now < this.jetT ? 1 : 0; this.to('jet', 0.2 * jet, jet ? 0.05 : 0.12); this.to('jetF', 430 + 330 * jet + 90 * gu, 0.15); this.to('jetLow', 0.13 * jet, jet ? 0.06 : 0.16);
  }
  // Things that happen now and then: waves, chimes, bubbling lava, ice.
  nature(now) {
    const z = this.st, A = AIR[z.biome] || AIR.verdant, r = this.r, ship = z.mode === 'ship' && !z.third ? 0.4 : 1, near = Math.exp(-z.alt / 120) * (1 - z.space) * (1 - z.under) * ship, lava = z.biome === 'ember', ice = z.biome === 'glacial', w = z.water * near;
    if (w > 0.04 && !lava && !ice && now > this.nextWave) { this.nextWave = now + r.range(3.6, 6.6); const N = new Note(this, 'amb', now, { dest: this.bus.amb, pan: r.range(-0.6, 0.6), wet: 0.12, gain: w }), t = now + 0.05, up = r.range(1.5, 2.4), g = r.range(0.09, 0.15); N.noise(t, { n: 'pink', a: up, r: 0.75, g, lp: 320, lpTo: r.range(1300, 2200), sweep: up }); N.noise(t + up * 0.8, { n: 'white', a: 0.7, r: 1, g: g * 0.24, hp: 1500, lp: 5000, lpTo: 2200, sweep: 3 }); N.done(); }
    if (lava && (z.water + 0.15) * near > 0.05 && now > this.nextPop) { this.nextPop = now + r.range(0.35, 2.4) / (0.4 + z.water); const N = new Note(this, 'amb', now, { dest: this.bus.amb, pan: r.range(-0.8, 0.8), wet: 0.25, gain: (z.water * 0.85 + 0.15) * near }), f = r.range(60, 150); N.osc(now + 0.02, { f, to: f * r.range(1.4, 2), glide: 0.09, a: 0.02, r: 0.045, g: r.range(0.04, 0.1) }); N.noise(now + 0.02, { n: 'brown', lp: r.range(250, 900), a: 0.012, r: r.range(0.04, 0.16), g: 0.1 }); N.done(); }
    if (A.chime && z.night > 0.45 && near > 0.1 && now > this.nextChime) { this.nextChime = now + r.range(2.5, 9) / A.chime; const P = this.chordTones(76, 93), N = new Note(this, 'amb', now, { dest: this.bus.amb, pan: r.range(-0.9, 0.9), wet: 1, gain: 0.035 * near * z.night }); let t = now + 0.05; for (let i = 0, n = r.int(1, 4); i < n; i++) { N.tine(t, 'glass', r.pick(P), r.range(0.4, 1)); t += r.range(0.12, 0.5); } N.done(); }
    if (ice && near > 0.1 && now > this.nextCreak) { this.nextCreak = now + r.range(7, 22); if (z.water > 0.1) { const N = new Note(this, 'amb', now, { dest: this.bus.amb, pan: r.range(-0.8, 0.8), wet: 1.1, gain: z.water * near }), f = r.range(180, 420); N.osc(now + 0.02, { f: f * 2.1, to: f * 0.7, glide: 0.5, a: 0.01, r: 0.14, g: 0.03 }); N.noise(now + 0.02, { n: 'pink', bp: f * 3, q: 5, a: 0.008, r: 0.12, g: 0.09 }); N.done(); } }
  }

  /* ---- effects ---- */
  play(name, o) {
    if (!this.ready || this.quiet) return false; try {
      o = o || {}; name = own(ALIAS, name) || name; const F = own(FX, name); if (!F) return false; const now = this.ctx.currentTime; if (name === 'jet') { if (o.on === true) this.jetHold = true; else if (o.on === false) { this.jetHold = false; this.jetT = -1; } else this.jetT = now + 0.35; return true; }
      if (now - (this.last[name] ?? -9) < (F.gap || 0.04)) return false; this.last[name] = now; F.f(this, now + 0.008 + clamp(num(o.delay), 0, 10), o, clamp(num(o.gain, 1), 0, 2) * (TRIM[name] ?? 1), clamp(num(o.pan), -1, 1)); return true;
    } catch (e) { if (!this.warned) { this.warned = true; console.warn('Sound:', e?.stack || e); } return false; }
  }
  // A creature calls. The same seed always sings the same phrase, tuned to the music of the moment. Quiet calls sound far away.
  voice(kind, seed = 1, gain = 1, pan = 0) {
    if (!this.ready || this.quiet || (this.own && this.ctx.state !== 'running')) return false; try {
      const g0 = clamp(num(gain, 1), 0, 1.5); if (g0 < 0.01) return false; const s = (typeof seed === 'number' && seed > 0 && seed < 1 ? Math.floor(seed * 1e9) : num(seed, 1)) >>> 0; if (!VOICES.includes(kind)) kind = VOICES[hash(s, String(kind).length) % 6]; const r = rng(hash(s, VOICES.indexOf(kind), 31)), h = this.r, now = this.ctx.currentTime + 0.01, far = 1 - sat(g0), T = m => hz(this.tuned(m));
      const N = new Note(this, 'voice', now, { pan, gain: g0, lp: 7000 * (1 - 0.8 * far) + 500, wet: 0.35 + 0.5 * far, pri: g0 }); let t = now;
      if (kind === 'flute') { let m = r.range(65, 77); const n = r.int(2, 5), br = r.range(0.1, 0.35); for (let i = 0; i < n; i++) { const d = r.range(0.22, 0.75) * h.range(0.92, 1.1), f = T(m), e = r() < 0.4 ? T(m + r.pick([2, 3, 5])) : 0; N.osc(t, { f, to: e || f, glide: d * 0.7, wave: 'reed', a: 0.06, dec: 0.2, s: 0.8, h: d, r: 0.09, g: 0.075, vib: r.range(10, 26), vr: r.range(4.5, 6.5), vd: 0.12, lp: 3200 }); N.noise(t, { n: 'pink', bp: f * 2, q: 4, a: 0.03, h: d * 0.8, r: 0.07, g: br * 0.16 }); t += d + r.range(0.03, 0.22); m = clamp(m + r.pick([-5, -3, -2, 2, 3, 5, 7]), 62, 84); } }
      else if (kind === 'bell') { let m = r.range(66, 82); const n = r.int(2, 4), k = r() < 0.5 ? 'glass' : 'bell'; for (let i = 0; i < n; i++) { const q = this.tuned(m); N.tine(t, k, q, 0.2 * (i ? 0.8 : 1), { damp: 2.6 }); N.osc(t, { f: hz(q) * 1.003, a: 0.05, r: 0.35, g: 0.05, vib: 14, vr: r.range(5, 9) }); t += r.pick([0.18, 0.27, 0.42, 0.6]) * h.range(0.95, 1.08); m += r.pick([-7, -4, 3, 5, 7]); m = clamp(m, 62, 88); } }
      else if (kind === 'horn') { let m = r.range(36, 50); const n = r.int(1, 3); for (let i = 0; i < n; i++) { const d = r.range(0.7, 1.7) * h.range(0.94, 1.08), f = T(m); for (const q of [-6, 6]) N.osc(t, { f: f * 0.94, to: f, glide: 0.24, wave: 'string', det: q, a: 0.16, h: d, r: 0.24, g: 0.055, vib: 12, vr: r.range(3.5, 5), vd: 0.4, lp: 350, lpTo: r.range(800, 1500), sweep: d * 0.6 }); N.osc(t, { f: f, a: 0.2, h: d, r: 0.25, g: 0.03 }); N.noise(t, { n: 'pink', bp: f * 5, q: 2, a: 0.2, h: d * 0.6, r: 0.2, g: 0.03 }); t += d + r.range(0.1, 0.4); m = clamp(m + r.pick([-5, -2, 3, 5, 7]), 33, 55); } }
      else if (kind === 'chirp') { const n = r.int(3, 9), f0 = r.range(1300, 2700), up = r() < 0.55, gap = r.range(0.055, 0.15), d = r.range(0.025, 0.07), cur = r.range(-0.06, 0.06); for (let i = 0; i < n; i++) { const f = f0 * (1 + cur * i) * h.range(0.98, 1.02), q = r.range(1.18, 1.6); N.osc(t, { f: up ? f : f * q, to: up ? f * q : f, glide: d + 0.03, a: 0.01, h: d, r: 0.018, g: 0.085 * (0.6 + 0.4 * Math.sin((i + 1) / (n + 1) * Math.PI)) }); N.osc(t, { f: (up ? f : f * q) * 2, to: (up ? f * q : f) * 2, glide: d + 0.03, a: 0.01, h: d * 0.6, r: 0.014, g: 0.012 }); t += d + gap * (r() < 0.2 ? 2.2 : 1); } }
      else if (kind === 'choir') { const m = r.range(50, 62), d = r.range(1.4, 2.6), ms = [m, m + r.pick([3, 4, 5]), m + r.pick([7, 9, 12])].map(x => this.tuned(x)); N.free(); this.score.sing(now, d, ms, 0.032, r() < 0.5 ? 'ah' : 'oo', this.bus.fx, 0.5, 'voice', { pan, gain: g0 * 1.3, wet: 0.7, lp: 5000 * (1 - 0.7 * far) + 500, pri: g0 }); return true; }
      else { const n = r.int(4, 11), f0 = r.range(700, 1900), g = r.range(0.05, 0.13), q = r.range(7, 14); for (let i = 0; i < n; i++) { const f = f0 * (1 + 0.25 * Math.sin(i * r.range(0.4, 1))) * h.range(0.97, 1.03); N.osc(t, { f: f * 1.25, to: f, glide: 0.012, a: 0.003, r: 0.012, g: 0.16 }); N.noise(t, { n: 'white', bp: f * 1.7, q, a: 0.003, r: 0.009, g: 0.32 }); N.osc(t, { f: f * 0.31, a: 0.004, r: 0.02, g: 0.07 }); t += g * (1 - 0.45 * i / n) * h.range(0.9, 1.1); } }
      N.done(); return true;
    } catch (e) { if (!this.warned) { this.warned = true; console.warn('Sound:', e?.stack || e); } return false; }
  }
}

/* ---------- the effects themselves: f(sound, time, options, gain, pan) ---------- */
const TRIM = { discover: 0.6, lantern: 0.5, awaken: 0.5, takeoff: 0.6, warp: 0.55, pulseOn: 0.6, pulseOff: 0.7, mount: 0.5, share: 0.5, scan: 0.7, crystal: 0.7, land: 0.7, touchdown: 0.7, boost: 0.65, splash: 0.85, jump: 0.8, wave: 0.7, hurt: 0.75, warden: 0.7, slam: 0.75, root: 0.8, toll: 0.7, answer: 0.8 };
const N_ = (S, t, o) => new Note(S, 'fx', t, o);
const STEP = {
  // body thump [Hz, level], scuff [noise, band Hz, width, level, length], grit count, reverb
  grass: { b: [85, 0.1], s: ['pink', 2300, 0.6, 0.12, 0.045], s2: ['pink', 900, 0.7, 0.1, 0.03], w: 0.05 }, soil: { b: [90, 0.16], s: ['pink', 700, 0.7, 0.15, 0.035], w: 0.05 }, sand: { b: [75, 0.09], s: ['pink', 1500, 0.4, 0.13, 0.07], w: 0.04 },
  rock: { b: [130, 0.12], s: ['pink', 1700, 0.9, 0.17, 0.018], s2: ['white', 3200, 1.2, 0.045, 0.012], w: 0.12 }, snow: { b: [80, 0.1], s: ['pink', 1200, 0.8, 0.13, 0.05], g: 5, w: 0.03 }, ice: { b: [140, 0.1], s: ['white', 2900, 1.6, 0.07, 0.016], ring: 0.018, w: 0.2 },
  water: { b: [100, 0.07], s: ['pink', 800, 0.6, 0.17, 0.07], s2: ['white', 2600, 0.6, 0.04, 0.09], drop: 2, w: 0.1 }, ash: { b: [70, 0.12], s: ['pink', 950, 0.5, 0.13, 0.06], w: 0.03 }, crystal: { b: [150, 0.08], s: ['white', 3300, 1.4, 0.045, 0.014], ring: 0.05, w: 0.3 }, metal: { b: [160, 0.13], s: ['pink', 1300, 1.4, 0.13, 0.025], ring: 0.02, w: 0.2 }
};
// Kinds of world stand for the ground most often found there, so a caller that only knows the world still gets fitting steps.
const ground = k => own(STEP, k) || own(STEP, own(SURF, k)) || STEP.soil;
const SURF = { verdant: 'grass', archipelago: 'sand', dune: 'sand', glacial: 'snow', ember: 'ash', lumen: 'grass', barren: 'rock', giant: 'metal', stone: 'rock', dirt: 'soil', mud: 'soil', wood: 'soil', shallow: 'water', lava: 'ash', gravel: 'rock' };
const FX = {
  step: { gap: 0.09, f(S, t, o, g, pan) { const r = S.r, q = ground(o.surface), v = g * r.range(0.5, 0.72) * (o.run ? 1.3 : 1), n = N_(S, t, { gain: v, pan: pan || (S.foot = -(S.foot || 1)) * 0.12, wet: q.w }), j = r.range(0.88, 1.12); n.osc(t, { f: q.b[0] * 1.5 * j, to: q.b[0] * j * 0.8, glide: 0.05, a: 0.006, r: 0.028, g: q.b[1] * 0.55 }); const nz = (s, at) => n.noise(at, { n: s[0], bp: s[1] * j, q: s[2], a: 0.007, h: s[4] * 0.5, r: s[4] * 0.6, g: s[3] * 2 }); nz(q.s, t); if (q.s2) nz(q.s2, t + 0.012); if (r() < 0.6) nz([q.s[0], q.s[1] * 0.85, q.s[2], q.s[3] * 0.4, q.s[4]], t + r.range(0.05, 0.085)); for (let i = 0; i < (q.g || 0); i++) n.noise(t + 0.01 + i * r.range(0.01, 0.017), { n: 'pink', bp: r.range(700, 2000), q: 5, a: 0.004, r: 0.008, g: 0.22 }); if (q.ring) n.tine(t, 'glass', r.int(84, 92), q.ring, { damp: 0.25 }); for (let i = 0; i < (q.drop || 0); i++) { const f = r.range(500, 1000); n.osc(t + r.range(0.04, 0.13), { f, to: f * 1.7, glide: 0.05, a: 0.008, r: 0.018, g: 0.04 }); } n.done(); } },
  jump: { gap: 0.12, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.08 }); n.noise(t, { n: 'pink', bp: 500, bpTo: 1300, sweep: 0.16, q: 0.8, a: 0.03, h: 0.04, r: 0.05, g: 0.4 }); n.osc(t, { f: 95, to: 150, glide: 0.12, a: 0.012, r: 0.05, g: 0.08 }); n.done(); } },
  land: { gap: 0.15, f(S, t, o, g, pan) { const p = clamp(num(o.speed, 0.5), 0, 1), n = N_(S, t, { gain: g * (0.55 + 0.7 * p), pan, wet: 0.12 }), q = ground(o.surface); n.osc(t, { f: 125, to: 48, glide: 0.11, a: 0.005, r: 0.06 + 0.04 * p, g: 0.24 }); n.noise(t, { n: 'brown', lp: 420, a: 0.005, r: 0.05, g: 0.3 }); n.noise(t + 0.008, { n: q.s[0], bp: q.s[1], q: q.s[2], a: 0.006, h: 0.02, r: 0.05, g: q.s[3] * 3 }); n.done(); } },
  jet: { f() {} },
  splash: { gap: 0.2, f(S, t, o, g, pan) { const r = S.r, p = clamp(num(o.speed, 0.5), 0, 1), n = N_(S, t, { gain: g * (0.6 + 0.6 * p), pan, wet: 0.25 }); n.noise(t, { n: 'pink', lp: 2600, lpTo: 700, sweep: 0.5, a: 0.014, h: 0.05, r: 0.16, g: 0.36 }); n.noise(t + 0.05, { n: 'white', bp: 3000, bpTo: 1700, sweep: 0.6, q: 0.5, a: 0.06, r: 0.2, g: 0.09 }); n.osc(t, { f: 130, to: 60, glide: 0.14, a: 0.008, r: 0.07, g: 0.22 }); for (let i = 0; i < 7; i++) { const f = r.range(420, 1200); n.osc(t + r.range(0.08, 0.6), { f, to: f * r.range(1.4, 2), glide: 0.05, a: 0.008, r: 0.02, g: r.range(0.02, 0.06) }); } n.done(); } },
  // A ring of light running outward: rising air, a soft fifth, three fading echoes.
  scan: { gap: 0.3, f(S, t, o, g, pan) { const P = S.chordTones(64, 82), a = P[0], n = N_(S, t, { gain: g, pan, wet: 0.6 }); n.noise(t, { n: 'pink', bp: 380, bpTo: 2300, sweep: 0.8, q: 1.4, a: 0.22, h: 0.2, r: 0.3, g: 0.13 }); n.osc(t, { f: hz(a - 12), to: hz(a), glide: 0.32, wave: 'round', a: 0.05, h: 0.25, r: 0.3, g: 0.11 }); for (let i = 0; i < 4; i++) n.tine(t + 0.26 + i * 0.23, 'glass', P[Math.min(P.length - 1, i + 1)], 0.13 * Math.pow(0.66, i)); n.done(); } },
  // Something new: four rising notes of the present chord, the last one doubled.
  discover: { gap: 0.5, f(S, t, o, g, pan) { const P = S.chordTones(62, 88), n = N_(S, t, { gain: g, pan, wet: 0.7, pri: 3 }), s = [0, 2, 3, 5]; s.forEach((k, i) => { const m = P[Math.min(P.length - 1, k)], at = t + [0, 0.15, 0.3, 0.54][i]; n.tine(at, 'bell', m, 0.15 + 0.02 * i); if (i > 1) n.tine(at + 0.02, 'glass', m + 12, 0.05); }); n.osc(t, { f: hz(P[0] - 12), wave: 'warm', a: 0.3, h: 0.7, r: 0.5, g: 0.07, lp: 900 }); n.done(); } },
  crystal: { gap: 0.12, f(S, t, o, g, pan) { const r = S.r, P = S.chordTones(76, 94), n = N_(S, t, { gain: g, pan, wet: 0.6 }); let at = t; for (let i = 0; i < 5; i++) { n.tine(at, 'glass', P[Math.min(P.length - 1, i + (i > 2 ? 1 : 0))], 0.15 * Math.pow(0.86, i)); at += 0.05 + r() * 0.035; } n.noise(t, { n: 'white', bp: 4200, q: 1, a: 0.01, r: 0.05, g: 0.03 }); n.osc(t, { f: hz(P[0] - 24), a: 0.03, r: 0.22, g: 0.1 }); n.done(); } },
  // A lantern takes light: a breath in, a low bloom, bells climbing through the chord, voices.
  lantern: { gap: 2, f(S, t, o, g, pan) {
    const P = S.chordTones(55, 90), b = S.score?.at(S.ctx.currentTime)?.bass ?? 36, n = N_(S, t, { gain: g, pan, wet: 0.75, pri: 6 }); S.score?.dip(0.4, t, 4); n.noise(t, { n: 'pink', bp: 260, bpTo: 1500, sweep: 1.2, q: 0.9, a: 1, h: 0.05, r: 0.3, g: 0.11 }); n.osc(t + 0.9, { f: hz(b + 12), wave: 'round', a: 0.35, h: 1.6, r: 0.9, g: 0.15 }); n.osc(t + 0.95, { f: hz(b), to: hz(b), a: 0.1, r: 0.8, g: 0.16 });
    [0, 1, 2, 4, 5, 7].forEach((k, i) => n.tine(t + 1.05 + i * 0.19, 'bell', P[Math.min(P.length - 1, k)], 0.13 + 0.01 * i)); n.done(); S.score?.sing(t + 0.8, 3.4, P.slice(1, 4), 0.06, 'ah', S.bus.fx, 1.1, 'fx', { gain: g, wet: 0.9, pri: 6 });
  } },
  // All five are lit: the whole world breathes in and opens into its home chord. The score then returns from the beginning, fuller.
  awaken: { gap: 6, f(S, t, o, g) {
    // The last lantern and the awakening arrive in the same frame. Let the lantern's bells climb first, then breathe in.
    if (t - (S.last.lantern ?? -9) < 1.5) t += 2.4;
    const sc = S.score?.sc || SCENES.space, R = sc.root, col = [0, 4, 7, 9, 11].map(d => degree(sc, d)), b = 24 + mod(R, 12) + (mod(R, 12) < 4 ? 12 : 0), n = N_(S, t, { gain: g, wet: 0.8, pri: 9 }), up = 3.4; if (S.score) { S.score.dip(0.06, t, 9); S.score.C.home(); S.score.next = t + 9.4; S.score.q.length = 0; S.score.plan(t, { pcs: [...new Set(col.map(m => mod(m, 12)))], pads: col, bass: b }); }
    n.noise(t, { n: 'pink', lp: 240, lpTo: 3600, sweep: up, a: up, h: 0.1, r: 1, g: 0.11 }); n.osc(t + 0.3, { f: hz(b), wave: 'round', a: up, h: 4, r: 1.5, g: 0.11 }); for (const [i, m] of col.entries()) for (const d of [-3.5, 3.5]) n.osc(t + i * 0.45, { f: hz(m), wave: 'warm', det: d, a: up - i * 0.3, h: 4.6, r: 1.6, g: 0.055, lp: 320, lpTo: 3200, sweep: up + 0.6, vib: 4, vd: 1 });
    n.osc(t + up, { f: hz(b + 12) * 1.4, to: hz(b), glide: 0.22, a: 0.02, r: 0.6, g: 0.24 }); [0, 2, 4, 7, 9, 11, 14, 16].forEach((d, i) => n.tine(t + up + 0.02 + i * 0.27, i < 3 ? 'bell' : 'glass', clamp(S.near5(sc, d) + 12, 55, 98), 0.15 - i * 0.007)); n.done(); S.score?.sing(t + 0.8, 7.4, col.slice(1).map(m => m + (m < 60 ? 12 : 0)), 0.062, 'ah', S.bus.fx, 2.6, 'fx', { gain: g, wet: 1, pri: 9 });
  } },
  takeoff: { gap: 0.8, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.25, pri: 2 }); n.noise(t, { n: 'brown', lp: 130, lpTo: 900, sweep: 1.5, a: 0.5, h: 0.7, r: 0.6, g: 0.36 }); n.noise(t + 0.1, { n: 'pink', bp: 300, bpTo: 1500, sweep: 1.7, q: 0.7, a: 0.7, h: 0.4, r: 0.5, g: 0.36 }); n.osc(t, { f: 44, to: 104, glide: 1.6, wave: 'core', a: 0.3, h: 1.1, r: 0.45, g: 0.13, lp: 420 }); n.done(); } },
  touchdown: { gap: 0.8, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.2, pri: 2 }); n.osc(t, { f: 92, to: 40, glide: 0.2, a: 0.008, r: 0.13, g: 0.3 }); n.noise(t, { n: 'brown', lp: 600, a: 0.008, r: 0.12, g: 0.4 }); n.osc(t + 0.17, { f: 120, to: 62, glide: 0.1, a: 0.008, r: 0.07, g: 0.17 }); n.noise(t + 0.22, { n: 'pink', bp: 2300, bpTo: 900, sweep: 0.8, q: 0.6, a: 0.06, h: 0.15, r: 0.28, g: 0.2 }); n.done(); } },
  boost: { gap: 0.35, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.2, pri: 1 }); n.noise(t, { n: 'brown', lp: 260, lpTo: 1300, sweep: 0.22, a: 0.06, h: 0.12, r: 0.34, g: 0.36 }); n.noise(t, { n: 'pink', bp: 500, bpTo: 1700, sweep: 0.3, q: 0.8, a: 0.08, r: 0.28, g: 0.42 }); n.osc(t, { f: 62, to: 112, glide: 0.3, wave: 'round', a: 0.04, h: 0.1, r: 0.24, g: 0.2 }); n.done(); } },
  pulseOn: { gap: 0.4, f(S, t, o, g, pan) { const P = S.chordTones(48, 74), n = N_(S, t, { gain: g, pan, wet: 0.5, pri: 2 }); n.noise(t, { n: 'pink', bp: 240, bpTo: 2100, sweep: 1.3, q: 0.9, a: 0.9, h: 0.1, r: 0.4, g: 0.36 }); [0, 2, 4].forEach((k, i) => n.osc(t + i * 0.12, { f: hz(P[Math.min(P.length - 1, k)] - 12), to: hz(P[Math.min(P.length - 1, k)]), glide: 1.1, wave: 'warm', a: 0.7, h: 0.5, r: 0.5, g: 0.07, lp: 1500 })); n.osc(t + 1.05, { f: 95, to: 42, glide: 0.3, a: 0.015, r: 0.25, g: 0.3 }); n.done(); } },
  pulseOff: { gap: 0.4, f(S, t, o, g, pan) { const P = S.chordTones(48, 74), n = N_(S, t, { gain: g, pan, wet: 0.5, pri: 2 }); n.noise(t, { n: 'pink', bp: 1900, bpTo: 220, sweep: 1.1, q: 0.8, a: 0.05, h: 0.2, r: 0.4, g: 0.36 }); [0, 2].forEach(k => n.osc(t, { f: hz(P[Math.min(P.length - 1, k)]), to: hz(P[Math.min(P.length - 1, k)] - 12), glide: 0.9, wave: 'warm', a: 0.05, h: 0.4, r: 0.4, g: 0.08, lp: 1200 })); n.osc(t, { f: 80, to: 38, glide: 0.35, a: 0.012, r: 0.2, g: 0.26 }); n.done(); } },
  // Between stars: a long gathering, a hush, then an open low bloom with a trail of glass.
  warp: { gap: 3, f(S, t, o, g) {
    const P = S.chordTones(45, 86), n = N_(S, t, { gain: g, wet: 0.7, pri: 8 }), b = P[0], up = 2.6; S.score?.dip(0.25, t, 5); n.noise(t, { n: 'pink', bp: 160, bpTo: 3000, sweep: up, q: 0.8, a: up, r: 0.12, g: 0.26 }); n.noise(t, { n: 'brown', lp: 90, lpTo: 500, sweep: up, a: up, r: 0.2, g: 0.36 }); for (const [i, k] of [0, 2, 4, 5].entries()) n.osc(t + i * 0.2, { f: hz(P[Math.min(P.length - 1, k)] - 12), to: hz(P[Math.min(P.length - 1, k)] + 12), glide: up - i * 0.2, wave: 'warm', a: up - i * 0.2, r: 0.18, g: 0.05, lp: 500, lpTo: 2400, sweep: up });
    const q = t + up + 0.16; n.osc(q, { f: hz(b) * 1.5, to: hz(b - 12), glide: 0.5, a: 0.015, h: 0.1, r: 0.75, g: 0.34 }); n.noise(q, { n: 'brown', lp: 1400, lpTo: 120, sweep: 2, a: 0.02, h: 0.1, r: 0.9, g: 0.42 }); for (let i = 0; i < 9; i++) n.tine(q + 0.15 + i * 0.16, 'glass', P[P.length - 1 - (i % P.length)], 0.1 * Math.pow(0.88, i)); n.done(); S.score?.sing(q, 2.6, P.slice(2, 5), 0.055, 'ah', S.bus.fx, 0.5, 'fx', { gain: g, wet: 1, pri: 8 });
  } },
  'ui-move': { gap: 0.03, f(S, t, o, g, pan) { const n = new Note(S, 'ui', t, { gain: g, pan, dest: S.bus.ui }); n.tine(t, 'wood', S.chordTones(72, 84)[0], 0.055, { damp: 0.1 }); n.done(); } },
  'ui-open': { gap: 0.1, f(S, t, o, g, pan) { const P = S.chordTones(62, 80), n = new Note(S, 'ui', t, { gain: g, pan, dest: S.bus.ui, wet: 0.35 }); n.tine(t, 'felt', P[0], 0.12, { damp: 0.6 }); n.tine(t + 0.09, 'felt', P[Math.min(2, P.length - 1)], 0.11, { damp: 0.8 }); n.noise(t, { n: 'pink', bp: 700, bpTo: 1600, sweep: 0.2, q: 0.8, a: 0.05, r: 0.06, g: 0.05 }); n.done(); } },
  'ui-select': { gap: 0.05, f(S, t, o, g, pan) { const P = S.chordTones(67, 86), n = new Note(S, 'ui', t, { gain: g, pan, dest: S.bus.ui, wet: 0.3 }); n.tine(t, 'wood', P[0], 0.13, { damp: 0.4 }); n.tine(t + 0.07, 'glass', P[Math.min(2, P.length - 1)], 0.08, { damp: 0.9 }); n.done(); } },
  mount: { gap: 0.4, f(S, t, o, g, pan) { const P = S.chordTones(50, 74), n = N_(S, t, { gain: g, pan, wet: 0.3 }); n.noise(t, { n: 'pink', bp: 650, q: 0.7, a: 0.05, h: 0.06, r: 0.08, g: 0.2 }); n.osc(t + 0.12, { f: 105, to: 58, glide: 0.1, a: 0.01, r: 0.06, g: 0.22 }); [0, 2, 3].forEach((k, i) => n.tine(t + 0.2 + i * 0.12, 'lute', P[Math.min(P.length - 1, k)], 0.2)); n.done(); } },
  // Giving light: a warm falling-then-rising sigh.
  share: { gap: 0.4, f(S, t, o, g, pan) { const P = S.chordTones(60, 84), n = N_(S, t, { gain: g, pan, wet: 0.7 }); [2, 1, 3, 4].forEach((k, i) => n.tine(t + i * 0.17, i < 2 ? 'felt' : 'glass', P[Math.min(P.length - 1, k)], i < 2 ? 0.2 : 0.12)); n.osc(t, { f: hz(P[0] - 12), wave: 'warm', a: 0.25, h: 0.6, r: 0.4, g: 0.09, lp: 1000 }); n.noise(t, { n: 'pink', bp: 1300, bpTo: 2600, sweep: 0.7, q: 1.2, a: 0.3, r: 0.25, g: 0.04 }); n.done(); } },
  // Boots on lava: a slap, a hiss and a little spitting.
  scorch: { gap: 0.3, f(S, t, o, g, pan) { const r = S.r, n = N_(S, t, { gain: g, pan, wet: 0.15 }); n.osc(t, { f: 120, to: 58, glide: 0.1, a: 0.006, r: 0.06, g: 0.2 }); n.noise(t + 0.01, { n: 'white', bp: 3400, bpTo: 1300, sweep: 0.7, q: 0.5, a: 0.03, h: 0.12, r: 0.2, g: 0.2 }); for (let i = 0; i < 6; i++) n.noise(t + r.range(0.08, 0.7), { n: 'pink', bp: r.range(900, 2400), q: 4, a: 0.004, r: 0.014, g: r.range(0.1, 0.25) }); n.done(); } },
  scrape: { gap: 0.18, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.15 }); n.noise(t, { n: 'pink', bp: 700 * S.r.range(0.8, 1.2), q: 1.2, a: 0.02, h: 0.12, r: 0.09, g: 0.3 }); n.noise(t, { n: 'brown', lp: 300, a: 0.01, h: 0.08, r: 0.1, g: 0.34 }); n.done(); } },
  // Light as a tool: silk drawn through air, always with a tone of the present chord.
  sweep: { gap: 0.12, f(S, t, o, g, pan) { const P = S.chordTones(67, 84), n = N_(S, t, { gain: g, pan, wet: 0.3 }), j = S.r.range(0.9, 1.12); n.noise(t, { n: 'pink', bp: 520 * j, bpTo: 2100 * j, sweep: 0.16, q: 1.1, a: 0.045, h: 0.04, r: 0.07, g: 0.34 }); n.osc(t + 0.03, { f: hz(P[S.r.int(0, Math.min(2, P.length - 1))] - 12), wave: 'warm', a: 0.03, h: 0.03, r: 0.12, g: 0.09, lp: 1600 }); n.done(); } },
  gather: { gap: 0.4, f(S, t, o, g, pan) { const P = S.chordTones(55, 80), n = N_(S, t, { gain: g, pan, wet: 0.5 }); n.noise(t, { n: 'pink', bp: 300, bpTo: 1700, sweep: 1, q: 1.3, a: 0.7, h: 0.1, r: 0.2, g: 0.16 }); [0, 1, 2].forEach((k, i) => n.tine(t + 0.1 + i * 0.22, 'glass', P[Math.min(P.length - 1, k + 1)], 0.07 + 0.02 * i)); n.done(); } },
  wave: { gap: 0.3, f(S, t, o, g, pan) { const P = S.chordTones(52, 84), n = N_(S, t, { gain: g, pan, wet: 0.5, pri: 2 }); n.osc(t, { f: 128, to: 46, glide: 0.24, a: 0.01, h: 0.03, r: 0.16, g: 0.32 }); n.noise(t, { n: 'pink', bp: 420, bpTo: 2400, sweep: 0.45, q: 0.7, a: 0.03, h: 0.12, r: 0.24, g: 0.36 }); [0, 2, 4].forEach((k, i) => n.tine(t + 0.02 + i * 0.05, 'bell', P[Math.min(P.length - 1, k)], 0.1)); n.done(); } },
  turn: { gap: 0.2, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.25 }); n.noise(t, { n: 'pink', bp: 1500, bpTo: 700, sweep: 0.14, q: 1.6, a: 0.015, h: 0.03, r: 0.06, g: 0.28 }); n.osc(t, { f: 310, to: 440, glide: 0.09, wave: 'round', a: 0.012, r: 0.07, g: 0.07 }); n.done(); } },
  parry: { gap: 0.15, f(S, t, o, g, pan) { const P = S.chordTones(72, 96), n = N_(S, t, { gain: g, pan, wet: 0.6, pri: 3 }); [1, 2, 4].forEach((k, i) => n.tine(t + i * 0.035, 'bell', P[Math.min(P.length - 1, k)], 0.17 - 0.03 * i)); n.osc(t, { f: 210, to: 95, glide: 0.1, a: 0.005, r: 0.07, g: 0.2 }); n.done(); } },
  burst: { gap: 0.3, f(S, t, o, g, pan) { const P = S.chordTones(60, 84), n = N_(S, t, { gain: g, pan, wet: 0.4, pri: 1 }); n.osc(t, { f: 74, to: 150, glide: 0.18, a: 0.01, h: 0.03, r: 0.12, g: 0.28 }); n.noise(t, { n: 'pink', bp: 380, bpTo: 2600, sweep: 0.26, q: 0.7, a: 0.02, h: 0.06, r: 0.2, g: 0.36 }); n.tine(t + 0.04, 'glass', P[Math.min(P.length - 1, 2)], 0.12); n.done(); } },
  dodge: { gap: 0.2, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.12 }); n.noise(t, { n: 'pink', bp: 900, bpTo: 420, sweep: 0.2, q: 0.8, a: 0.03, h: 0.05, r: 0.08, g: 0.36 }); n.done(); } },
  // The dark: dull glass, breath and low tones a half step apart. It never shrieks.
  burn: { gap: 0.07, f(S, t, o, g, pan) { const P = S.chordTones(64, 90), n = N_(S, t, { gain: g, pan, wet: 0.5 }), r = S.r; for (let i = 0; i < 6; i++) n.tine(t + r.range(0, 0.28), 'glass', P[r.int(0, P.length - 1)] - 12, r.range(0.04, 0.1)); n.noise(t, { n: 'white', bp: 3200, bpTo: 900, sweep: 0.5, q: 0.8, a: 0.02, h: 0.08, r: 0.18, g: 0.13 }); n.osc(t, { f: 150, to: 62, glide: 0.2, a: 0.008, r: 0.1, g: 0.18 }); n.done(); } },
  hurt: { gap: 0.12, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.2, pri: 3 }); n.osc(t, { f: 118, to: 44, glide: 0.16, a: 0.005, h: 0.02, r: 0.1, g: 0.34 }); n.noise(t, { n: 'brown', lp: 900, lpTo: 240, sweep: 0.25, a: 0.006, h: 0.04, r: 0.12, g: 0.36 }); n.osc(t + 0.02, { f: 233, to: 220, glide: 0.4, wave: 'warm', a: 0.03, h: 0.1, r: 0.18, g: 0.06, lp: 900 }); n.done(); } },
  foes: { gap: 1, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.7, pri: 2 }); n.noise(t, { n: 'brown', bp: 180, bpTo: 420, sweep: 1.4, q: 1.2, a: 0.8, h: 0.3, r: 0.4, g: 0.4 }); [98, 104].forEach(q => n.osc(t + 0.2, { f: q, to: q * 0.94, glide: 1.6, wave: 'warm', a: 0.6, h: 0.5, r: 0.5, g: 0.1, lp: 700 })); n.done(); } },
  warden: { gap: 1, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.8, pri: 5 }); [55, 58.3, 82].forEach((q, i) => n.osc(t + i * 0.18, { f: q * 1.12, to: q, glide: 1.2, wave: 'warm', a: 0.35, h: 1.1, r: 0.6, g: 0.14, lp: 600 })); n.noise(t, { n: 'brown', lp: 200, lpTo: 700, sweep: 1.1, a: 0.6, h: 0.4, r: 0.5, g: 0.36 }); for (let i = 0; i < 5; i++) n.tine(t + 0.3 + i * 0.16, 'wood', 40 + S.r.int(0, 7), 0.12); n.done(); } },
  // One heartbeat, alone in the dark: everything else falls silent for it.
  heart: { gap: 2, f(S, t, o, g) { S.score?.dip(0.03, t, 3.2); const n = N_(S, t, { gain: g, wet: 0.5, pri: 9 }); [[0, 1], [0.34, 0.7]].forEach(([d, k]) => { n.osc(t + d, { f: 74, to: 38, glide: 0.14, a: 0.006, h: 0.03, r: 0.22, g: 0.7 * k }); n.noise(t + d, { n: 'brown', lp: 240, lpTo: 90, sweep: 0.3, a: 0.006, h: 0.03, r: 0.2, g: 0.4 * k }); }); n.done(); } },
  // Rootlight: wood that stretches, and small dry knocks running outward.
  root: { gap: 0.6, f(S, t, o, g, pan) { const P = S.chordTones(48, 76), n = N_(S, t, { gain: g, pan, wet: 0.45, pri: 3 }); n.osc(t, { f: 62, to: 104, glide: 0.5, wave: 'warm', a: 0.05, h: 0.25, r: 0.4, g: 0.16, lp: 500 }); n.noise(t, { n: 'brown', bp: 180, bpTo: 900, sweep: 0.55, q: 2.2, a: 0.04, h: 0.25, r: 0.3, g: 0.34 }); for (let i = 0; i < 7; i++) n.tine(t + 0.03 + i * 0.06 + 0.02 * S.r(), 'wood', P[Math.min(P.length - 1, i)], 0.15 - 0.012 * i); n.done(); } },
  // Toll: one deep bell struck three times, each softer. The times are those of flames/ember.js.
  toll: { gap: 0.3, f(S, t, o, g, pan) { const P = S.chordTones(43, 62), m = P[0], n = N_(S, t, { gain: g, pan, wet: 0.8, pri: 4 }); [1, 0.5, 0.26].forEach((k, i) => { const at = t + [0, 0.4, 0.82][i]; n.tine(at, 'bell', m, 0.3 * k, { damp: 3.2 }); n.tine(at + 0.01, 'bell', m + 12, 0.14 * k, { damp: 2.4 }); n.osc(at, { f: hz(m - 12), a: 0.008, h: 0.05, r: 0.5, g: 0.16 * k }); }); n.done(); } },
  // A dark lantern answers the toll: the same bell, small and far away.
  answer: { gap: 0.2, f(S, t, o, g, pan) { const P = S.chordTones(67, 91), m = P[Math.min(P.length - 1, Math.max(0, Math.round(num(o.n))))], n = N_(S, t, { gain: g, pan, wet: 1, pri: 3 }); [1, 0.5, 0.25].forEach((k, i) => { n.tine(t + i * 0.56, 'bell', m, 0.09 * k); n.tine(t + i * 0.56 + 0.02, 'glass', m + 12, 0.03 * k); }); n.done(); } },
  slam: { gap: 0.1, f(S, t, o, g, pan) { const n = N_(S, t, { gain: g, pan, wet: 0.35, pri: 3 }); n.osc(t, { f: 92, to: 34, glide: 0.2, a: 0.006, h: 0.04, r: 0.16, g: 0.42 }); n.noise(t, { n: 'brown', lp: 1400, lpTo: 160, sweep: 0.35, a: 0.006, h: 0.05, r: 0.16, g: 0.46 }); n.done(); } },
  fall: { gap: 2, f(S, t, o, g, pan) { const P = S.chordTones(52, 76), n = N_(S, t, { gain: g, pan, wet: 0.8, pri: 6 }); [4, 3, 1, 0].forEach((k, i) => n.tine(t + i * 0.26, 'felt', P[Math.min(P.length - 1, k)], 0.2 - 0.02 * i)); n.noise(t, { n: 'pink', bp: 1500, bpTo: 200, sweep: 1.4, q: 0.8, a: 0.1, h: 0.3, r: 0.4, g: 0.16 }); n.done(); } },
  wake: { gap: 2, f(S, t, o, g, pan) { const P = S.chordTones(60, 86), n = N_(S, t, { gain: g, pan, wet: 0.8, pri: 4 }); [0, 2, 3].forEach((k, i) => n.tine(t + 0.1 + i * 0.3, 'glass', P[Math.min(P.length - 1, k)], 0.12)); n.osc(t, { f: hz(P[0] - 12), wave: 'warm', a: 0.7, h: 0.6, r: 0.6, g: 0.08, lp: 900 }); n.done(); } }
};
Sound.prototype.near5 = function (sc, d) { const m = degree(sc, d); return clash(m, [0, 4, 7, 9].map(x => degree(sc, x))) ? degree(sc, d + 1) : m; };
