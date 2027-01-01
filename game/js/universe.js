// Star systems, worlds, palettes and names, all grown from a seed.
import { rng, hash, hex, norm, cross, dot, mul, mad, mix, anyPerp, rotAxis } from './math.js';

const SYL = { a: ['Ae', 'Bel', 'Cai', 'Dru', 'El', 'Fen', 'Gal', 'Hes', 'Ith', 'Jor', 'Kel', 'Lum', 'Mir', 'Nox', 'Or', 'Pell', 'Quin', 'Rho', 'Sel', 'Tal', 'Um', 'Ves', 'Wyn', 'Xan', 'Yl', 'Zeph'], b: ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'o', 'e'], c: ['dra', 'lis', 'mar', 'neth', 'phor', 'rin', 'sa', 'thos', 'vane', 'wen', 'xis', 'ric', 'lune', 'mora', 'nd', 'th', 'ros', 'quill'] };
export const makeName = r => r.pick(SYL.a) + (r() < 0.55 ? r.pick(SYL.b) : '') + r.pick(SYL.c);
// Every lantern has a name of its own and a flame of its own colour. The same world always gets the same five.
export const FLAMES = [[1, 0.6, 0.24], [1, 0.3, 0.36], [0.36, 0.95, 0.5], [0.66, 0.42, 1], [0.26, 0.68, 1]];
const LAMP = { a: ['Ember', 'Ash', 'Thorn', 'Salt', 'Mist', 'Amber', 'Hollow', 'Cinder', 'Tallow', 'Heron', 'Willow', 'Copper', 'Marrow', 'Lark', 'Sable', 'Briar'], b: ['wake', 'mere', 'rest', 'reach', 'lea', 'hearth', 'vigil', 'tarn'], c: ['Hollow', 'Patient', 'Drowned', 'Wandering', 'Last', 'Sleeping', 'Crooked', 'Faithful', 'Buried', 'Gentle'], d: ['Star', 'Hearth', 'Beacon', 'Ember', 'Vigil', 'Promise'], e: ['Quiet', 'Stubborn', 'Borrowed', 'Homeward', 'Lonely', 'Unspoken', 'Elder', 'Watchful'], f: ['Flame', 'Candle', 'Wick', 'Lamp', 'Spark'], g: ['Keeper', 'Pilgrim', 'Ferryman', 'Weaver', 'Widow', 'Shepherd', 'Piper'], h: ['Light', 'Candle', 'Vigil', 'Lamp'] };
export function lampNames(seed, n = 5) {
  const r = rng(hash(seed, 808)), out = [], used = new Set(), take = k => { for (let i = 0; ; i++) { const w = r.pick(LAMP[k]); if (!used.has(w) || i > 40) { used.add(w); return w; } } };
  const forms = [() => take('a') + take('b'), () => take('c') + ' ' + take('d'), () => 'The ' + take('e') + ' ' + take('f'), () => take('a') + take('b'), () => take('g') + '\u2019s ' + take('h')];
  const tones = FLAMES.map((_, i) => i); for (const L of [forms, tones]) for (let i = L.length - 1; i > 0; i--) { const j = r.int(0, i); [L[i], L[j]] = [L[j], L[i]]; }
  for (let i = 0; i < n; i++) out.push({ name: forms[i % 5](), tone: tones[i % 5] }); return out;
}
const LAT = { a: ['Lumi', 'Vela', 'Cryo', 'Aer', 'Mosa', 'Thal', 'Oro', 'Nyct', 'Pter', 'Calo', 'Dendr', 'Gloss', 'Spir', 'Umbr'], b: ['phora', 'dendron', 'pteris', 'cephalus', 'anthes', 'morpha', 'ceras', 'donta', 'flora', 'stoma', 'gyra'], c: ['alata', 'mirabilis', 'nocturna', 'serena', 'vagans', 'aurea', 'tenuis', 'procera', 'umbrosa', 'solitaria', 'fluens', 'candens', 'errans', 'pendula'] };
export const speciesName = r => { const a = r.pick(LAT.a), b = r.pick(LAT.b); return a + (/[aeiou]$/.test(a) ? '' : 'o') + b + ' ' + r.pick(LAT.c); };

const base = { warpW: 70000, warpA: 9000, contW: 190000, bias: 0.12, ocean: 1300, plain: 420, mMaskW: 52000, mLo: 0.05, mHi: 0.5, coastMtn: 0, hill: 150, hillW: 2600, hillK: 0.8, mtn: 3400, mtnW: 15000, mGain: 0.5, mWarp: 0.15, moist: 0.05, temp: 0.6, forest: 0.05, treeLine: 1500, river: 0, riverW: 21000 };

// Each biome: look of ground, sky, sea, flora. Colours are the surface colour in daylight.
const BIOMES = {
  verdant: {
    label: 'Verdant', T: { roll: 26, bias: 0.0, spire: 270, spireW: 430, river: 1, moist: 0.12, forest: 0.12, mtn: 4300, mLo: -0.02, mHi: 0.42, ocean: 900 }, sea: 1, wind: 0.6,
    pals: [
      { g: ['#4a6132', '#7b8648', '#b3a26a'], rock: ['#625d54', '#a0927c'], sand: '#d9c79b', soil: '#4e4234', snow: '#f2f6fa', leaf: ['#546936', '#b85a3a', '#cf9a40'], bark: '#8a7765', sea: ['#0b4a5a', '#1f9c94'], sky: [1, 2.35, 5.4] },
      { g: ['#35685c', '#66917c', '#aab077'], rock: ['#5b5a66', '#8c8594'], sand: '#e4d3b8', soil: '#4a3b3a', snow: '#f4f4fb', leaf: ['#2f7568', '#d07f98', '#eac4c8'], bark: '#574250', sea: ['#0c3a66', '#2aa0b8'], sky: [1.2, 2.2, 5] },
      { g: ['#8f4632', '#b96f40', '#cf9c58'], rock: ['#5d5552', '#8f8078'], sand: '#e8cfa4', soil: '#59382c', snow: '#fbf4ef', leaf: ['#9c3230', '#cf7434', '#e3b052'], bark: '#3a2b2a', sea: ['#0d4650', '#2c9d8c'], sky: [1.1, 2.4, 4.8] }],
    trees: ['bloom', 'umbrella', 'spire', 'frond'], plants: ['fern', 'flower', 'tuft', 'pad'], grass: 1, atm: { d: 1, mie: 1, fog: 1 }, cloud: [0.44, 0.54], fauna: 1
  },
  archipelago: {
    label: 'Tidal', T: { bias: -0.03, contW: 60000, ocean: 420, plain: 700, mtn: 2300, mtnW: 9000, mMaskW: 24000, coastMtn: 0.05, moist: 0.3, forest: 0.34, spire: 190, spireW: 520, talus: 1, flats: 1, temp: 0.8 }, sea: 1, wind: 0.8,
    pals: [
      { g: ['#4e7a3c', '#8ba052', '#c4b872'], rock: ['#57524c', '#8d8272'], sand: '#f3e3bf', soil: '#6b5238', snow: '#ffffff', leaf: ['#3f7440', '#6f9a4c', '#eec458'], bark: '#7a634a', sea: ['#045277', '#25c7c0'], sky: [0.8, 2.35, 5.6] },
      { g: ['#7a57a8', '#a77fc0', '#d8a9c0'], rock: ['#4d4a5c', '#807a92'], sand: '#f7dfd6', soil: '#54405a', snow: '#ffffff', leaf: ['#8a4fc0', '#e08ac0', '#ffd0a8'], bark: '#5d4c6b', sea: ['#083f78', '#35c4d8'], sky: [0.9, 2.3, 5.7] }],
    trees: ['frond', 'umbrella', 'fan'], plants: ['pad', 'flower', 'fern'], grass: 0.8, atm: { d: 0.95, mie: 0.7, fog: 0.4 }, cloud: [0.52, 0.6], fauna: 1
  },
  dune: {
    label: 'Arid', T: { bias: 0.6, ocean: 200, plain: 500, dune: 46, duneW: 420, spire: 210, spireW: 820, talus: 1, canyon: 420, canyonW: 26000, terr: 0.85, terrH: 130, hill: 90, mtn: 2600, mLo: 0.1, moist: -0.35, forest: -0.35, temp: 0.95 }, sea: 0, wind: 1,
    pals: [
      { g: ['#c08a4a', '#c79a5c', '#b98348'], rock: ['#8e4527', '#d08a55'], sand: '#e0a765', soil: '#a4683a', snow: '#f4e3cf', leaf: ['#7f8f4d', '#a8a25a', '#d98a5a'], bark: '#6d5138', sea: ['#0f5a62', '#3cb0a2'], sky: [0.5, 2.5, 3.9] },
      { g: ['#c9a59a', '#d8b8a4', '#b98f8a'], rock: ['#6a3f4e', '#c98f86'], sand: '#f0d0b8', soil: '#94605c', snow: '#fff0ea', leaf: ['#5d8f86', '#90b8a4', '#e8b070'], bark: '#6d5560', sea: ['#0f5a62', '#3cb0a2'], sky: [1.5, 1.9, 4.1] }],
    trees: ['column', 'umbrella', 'bubble'], plants: ['tuft', 'bulb'], grass: 0.12, atm: { d: 1, mie: 6.4, HM: 1500, g: 0.68, fog: 5.5, fogH: 230, aur: 0.8, pal: [{ tint: [1, 0.66, 0.32] }, { tint: [1, 0.68, 0.62] }] }, cloudCol: [1, 0.93, 0.85], cirrus: 0.95, cloud: [0.3, 0.42], fauna: 1
  },
  glacial: {
    label: 'Glacial', T: { bias: 0.1, contW: 120000, ocean: 700, plain: 500, mtn: 4300, mtnW: 13000, mLo: -0.1, mHi: 0.4, hill: 190, temp: 0.02, moist: 0, forest: -0.12, treeLine: 900, river: 1, shelf: 34 }, sea: 3, wind: 1.1,
    pals: [
      { g: ['#dbe6ee', '#c9d9e6', '#b8c9d4'], rock: ['#3f4a58', '#74808e'], sand: '#cfdbe4', soil: '#6d7884', snow: '#eef5fc', leaf: ['#4f7f86', '#a8d0d8', '#e6f2f6'], bark: '#3a4048', sea: ['#1c5f80', '#8fd6e6'], sky: [0.95, 2.5, 5.6] },
      { g: ['#e2dcee', '#d2c8e4', '#c0b6d4'], rock: ['#46405c', '#7d7696'], sand: '#dcd6e8', soil: '#75708a', snow: '#f4f0fc', leaf: ['#6a5fa8', '#b8a8e0', '#f0d8f0'], bark: '#3c384c', sea: ['#2c4f8c', '#a4c8f0'], sky: [1.6, 2.3, 5.2] }],
    trees: ['spire', 'shard'], plants: ['tuft', 'bulb'], grass: 0, atm: { d: 0.8, mie: 1.2, fog: 1.6, fogH: 60, tint: [0.9, 0.96, 1] }, cirrus: 0.9, cloud: [0.34, 0.5], snowfall: 1, aurora: 1, fauna: 1
  },
  ember: {
    label: 'Volcanic', T: { bias: 0.05, contW: 90000, ocean: 160, plain: 380, mtn: 4200, mtnW: 12000, mLo: -0.05, mHi: 0.4, hill: 220, river: 1, riverW: 9000, volc: 2500, volcW: 27000, moist: -0.3, forest: -0.4, temp: 1 }, sea: 2, wind: 0.9,
    pals: [
      { g: ['#2e2927', '#3a3230', '#4a3c34'], rock: ['#1c1a1c', '#4a4344'], sand: '#38302c', soil: '#2a2220', snow: '#8f8780', leaf: ['#ff7a30', '#c23a1c', '#ffb050'], bark: '#1f1c1e', sea: ['#ff4a0c', '#ffb040'], sky: [3.5, 1.45, 1.05] }],
    trees: ['coral', 'shard'], plants: ['bulb'], grass: 0, atm: { d: 0.27, mie: 3.1, HM: 820, fog: 2.6, fogH: 150, tint: [0.7, 0.45, 0.34], abs: [0.35, 1.9, 2.6], glow: [30, 5.6, 0.9], gH: 640 }, cloudCol: [0.055, 0.035, 0.032], cirrus: 0.12, cloud: [0.56, 0.66], ash: 1, fauna: 0
  },
  lumen: {
    label: 'Luminous', T: { bias: 0.12, contW: 110000, ocean: 600, plain: 500, mtn: 2900, spire: 380, spireW: 560, river: 1, moist: 0.25, forest: 0.25, temp: 0.6 }, sea: 1, wind: 0.4,
    pals: [
      { g: ['#2b4f6e', '#3f7a86', '#6a5aa0'], rock: ['#3a3550', '#6c6288'], sand: '#a99ac0', soil: '#352c48', snow: '#e8e4ff', leaf: ['#7a3fd0', '#28b0c0', '#f060b0'], bark: '#50466c', sea: ['#1a2a70', '#4a70e0'], sky: [1.7, 1.9, 4.7], glow: '#b6f25a' },
      { g: ['#34406c', '#5f4f8c', '#a5708f'], rock: ['#34344c', '#6d6c94'], sand: '#c0a0b8', soil: '#30284a', snow: '#f0e8ff', leaf: ['#8a4c94', '#3f7fae', '#f08c9c'], bark: '#574e72', sea: ['#30206a', '#9050d8'], sky: [2.1, 1.9, 4.6], glow: '#ffc04a' }],
    trees: ['coil', 'sail', 'vessel', 'coil'], plants: ['bulb', 'fern', 'bulb'], grass: 0.9, atm: { d: 1, mie: 2.2, fog: 5, fogH: 70, abs: [0.3, 1.5, 0.35], pal: [{ tint: [0.84, 0.98, 0.94], glow: [14, 42, 24] }, { tint: [1, 0.84, 0.76], glow: [42, 24, 20] }], gH: 36 }, cloudCol: [0.96, 0.92, 1], cirrus: 0.8, cloud: [0.36, 0.5], spores: 1, islands: 1, fauna: 1
  },
  barren: {
    label: 'Barren', T: { bias: 0.7, plain: 300, crater: 900, craterW: 42000, hill: 60, hillW: 4000, mtn: 1500, mLo: 0.15, mHi: 0.6, moist: -0.5, forest: -1, temp: 0.4 }, sea: 0, wind: 0,
    pals: [
      { g: ['#807a74', '#8f8880', '#6f6a66'], rock: ['#5a5654', '#9a928a'], sand: '#948c84', soil: '#6c6662', snow: '#d8d8dc', leaf: ['#fff', '#fff', '#fff'].map(() => '#ffffff'), bark: '#5a5654', sea: ['#000000', '#000000'], sky: [1, 1, 1] },
      { g: ['#8a6a58', '#a07c64', '#7a5c50'], rock: ['#54403a', '#b08c74'], sand: '#a88468', soil: '#6e5048', snow: '#e8ddd4', leaf: ['#ffffff', '#ffffff', '#ffffff'], bark: '#54403a', sea: ['#000000', '#000000'], sky: [1, 1, 1] }],
    trees: [], plants: [], grass: 0, atm: null, cloud: null, fauna: 0
  }
};

// The world at the hole in the stars. It is none of the seven kinds, so it stands outside the table and no system is ever drawn from it.
const GLASS = {
  label: 'Black glass', T: { bias: -0.06, contW: 15000, ocean: 90, plain: 260, hill: 26, hillW: 1400, spires: 900, mtn: 620, mtnW: 5200, mLo: -0.1, mHi: 0.35, moist: -0.5, forest: -1, temp: 0.2, roll: 0 }, sea: 3, wind: 0,
  pals: [{ g: ['#0b0c10', '#101218', '#0a0b0f'], rock: ['#08090c', '#15171e'], sand: '#0c0d11', soil: '#090a0d', snow: '#1a1d26', leaf: ['#ffffff', '#ffffff', '#ffffff'], bark: '#0a0b0e', sea: ['#020306', '#0a1020'], sky: [1, 1, 1] }],
  trees: [], plants: [], grass: 0, atm: null, cloud: null, fauna: 0
};
export const DARK = 7770777; // beyond every seed a star can have
export const HOLE = norm([-0.446, -0.841, -0.305]); // where it is among the stars, in every sky: well up all through the first night
// ended: its star burns.
function makeDark(ended) {
  const r = rng(hash(DARK, 1)), w = makeWorld(DARK, 'dark', r, 65536, { pal: 0 }); Object.assign(w, { name: 'The dark star', dark: true, pos: [0, 0, 0], id: 0, lanterns: [], key: DARK + ':0' });
  return { seed: DARK, name: ended ? 'Farlantern' : '', dark: !ended, heart: true, star: ended ? { cls: 'golden', col: [1, 0.9, 0.74] } : { cls: 'dark', col: [0, 0, 0] }, bodies: [w], neb: [norm([0.3, 0.9, 0.25]), norm([1, 0.1, -0.4])], nebCol: ['#3a6cff', '#ff7a5a'].map(hex) };
}
// What the star chart knows of it.
export const darkOnChart = (flames, ended, seen) => ({ seed: DARK, hole: true, open: ended || flames.length >= 7, lit: ended, name: ended ? 'Farlantern' : '', star: ended ? { cls: 'golden', col: [1, 0.9, 0.74] } : { cls: 'dark', col: [0, 0, 0] }, worlds: [], ly: 14, x: -0.62, y: -0.72, back: true, visited: !!seen, flames });

const GAS = [
  ['#e8d5b0', '#c98f5a', '#f5ead2', '#9a5a3a'], ['#a8c8d8', '#5a88b0', '#e0eef2', '#38588c'],
  ['#e0b8a8', '#b0687a', '#f8e0d0', '#70405c'], ['#c8d8b8', '#6fa08c', '#eef4dc', '#3c6c64']];

// Undergrowth and debris beyond the named species, slots 9 and up. Slot 0 on barren worlds: impact slabs.
const EXTRA = { verdant: ['shrub', 'log', 'reeds', 'umbel', 'flower', 'sward', 'snag'], archipelago: ['shrub', 'log', 'reeds', 'umbel', 'sward', 'snag'], lumen: ['shrub', 'log', 'reeds', 'umbel', 'sward'], dune: ['shrub', 'log'], glacial: ['shrub', 'surf'], ember: ['shrub'], barren: ['slab'] };
// Per slot: leaf atlas layer, share of trees in autumn colour, how much instances differ in shape, scale of the surface detail.
function leafKinds(w, r) {
  const K = Array.from({ length: 16 }, () => [6, 0, 0, 0]), L = { bloom: [0, 1, 3], umbrella: [7, 0, 1], spire: [4], frond: [6], vessel: [7, 1], bubble: [7] };
  for (const e of w.extra) if (e.kind === 'shrub') K[e.slot] = [r.pick([0, 1]), 0.35, 0, 0];
  if (w.kind === 'archipelago' || w.kind === 'dune') K[6][0] = K[7][0] = 8; // bedded rock
  const top = { verdant: mul(w.pal.g ? w.pal.g[0] : [0, 0, 0], 0.9), lumen: w.pal.g && mul(w.pal.g[1], 0.7), glacial: w.pal.snow }[w.kind], by = v => Math.round(Math.min(1, Math.max(0, v)) * 255); if (top) K[6][3] = K[7][3] = by(top[0]) * 65536 + by(top[1]) * 256 + by(top[2]); // what lies on top of a stone, packed into one number
  for (const f of w.flora) K[f.slot] = [r.pick(L[f.kind] || [6]), f.kind === 'bloom' || f.kind === 'umbrella' ? r.range(0.4, 0.9) : 0, f.type === 'tree' ? (f.kind === 'spire' ? 0.35 : 1) : 0, 0];
  if (w.kind === 'lumen') for (const f of [...w.flora, ...w.extra]) K[f.slot][1] = -1; // no autumn here: below zero means leaves that shine a little of their own
  return K;
}
function makeWorld(seed, kind, r, F, o = {}) {
  const B = BIOMES[kind] || GLASS, R = F * 2 / Math.PI, k = R / 417000, pal = o.pal != null ? B.pals[o.pal] : r.pick(B.pals), P = {};
  for (const q in pal) P[q] = q === 'sky' ? pal[q] : Array.isArray(pal[q]) ? pal[q].map(hex) : hex(pal[q]);
  const pi = B.pals.indexOf(pal), w = {
    kind, label: B.label, seed, F, R, pal: P, biome: B, name: makeName(r), sea: B.sea, dry: !B.sea,
    T: { ...base, ...B.T, seed, F, R, dry: !B.sea }, grass: B.grass, wind: B.wind, ring: null, fauna: B.fauna, glow: P.glow || null
  };
  w.T.bias += r.range(-0.04, 0.06) * (B.sea ? 1 : 0); w.T.mtn *= r.range(0.85, 1.15);
  if (B.atm) {
    const a = { ...B.atm, ...(B.atm.pal && B.atm.pal[pi]) }, H = 36000 * Math.sqrt(k), HR = 6000 * Math.sqrt(k), sc = 0.076 * a.d / HR, sk = pal.sky;
    const mie = 0.0065 * a.mie / 900;
    w.atm = { H, HR, HM: a.HM || 850, bR: sk.map(v => v * sc), bM: mie, g: a.g || 0.78, bA: (a.abs || (sk[2] > sk[0] ? [1.1, 1.06, 0.07] : [0.21, 0.23, 0.02])).map(v => v * 1e-5), fog: 0.00004 * a.fog, fogH: a.fogH || 110, dens: a.d, tint: a.tint || [1, 1, 1], aur: a.aur || 0, glow: (a.glow || [0, 0, 0]).map(v => v * 1e-6), gH: a.gH || 150 };
    const c = B.cloud; w.cloud = c ? { cov: r.range(c[0], c[1]), b: 2000, t: 9000, seed: r() * 100, col: B.cloudCol || [1, 1, 1], cir: B.cirrus ?? 0.5 } : null;
  } else { w.atm = null; w.cloud = null; }
  w.flora = []; const rr = rng(hash(seed, 77));
  const tk = [...B.trees]; for (let i = 0; i < 3 && tk.length; i++) w.flora.push({ slot: i, type: 'tree', kind: tk.splice(rr.int(0, tk.length - 1), 1)[0], seed: hash(seed, i, 5), name: speciesName(rr) });
  const pk = [...B.plants]; for (let i = 0; i < 3 && pk.length; i++) w.flora.push({ slot: 3 + i, type: 'plant', kind: pk.splice(rr.int(0, pk.length - 1), 1)[0], seed: hash(seed, i, 6), name: speciesName(rr) });
  w.extra = (EXTRA[kind] || []).map((k, i) => ({ slot: k === 'slab' ? 0 : k === 'surf' ? 2 : 9 + i, kind: k, seed: hash(seed, i, 8), pick: k === 'flower' ? 1 : k === 'umbel' ? 2 : null }));
  w.leafK = leafKinds(w, rng(hash(seed, 61)));
  w.animals = B.fauna ? [{ kind: 'grazer', seed: hash(seed, 1, 9), name: speciesName(rr) }, { kind: 'flyer', seed: hash(seed, 2, 9), name: speciesName(rr) }, { kind: 'drifter', seed: hash(seed, 3, 9), name: speciesName(rr) }] : [];
  return w;
}
function makeGiant(seed, r, F, ringed, o = {}) {
  const R = F * 2 / Math.PI, pal = (o.pal != null ? GAS[o.pal] : r.pick(GAS)).map(hex);
  return {
    kind: 'giant', label: 'Gas giant', seed, F, R, name: makeName(r), sea: 0, gas: true, pal: { bands: pal }, T: { R, F, seed, gas: true }, grass: 0, wind: 0, flora: [], animals: [], fauna: 0, cloud: null, biome: { label: 'Gas giant' },
    atm: { H: R * 0.034, HR: R * 0.0036, HM: R * 0.0022, bR: [0.6, 1.4, 3].map(v => v * 0.02 / (R * 0.0036)), bM: 0.05 / (R * 0.0022), g: 0.7, bA: [0, 0, 0], fog: 0, fogH: 100, dens: 1, tint: [1, 0.86, 0.68], aur: 0, glow: [0, 0, 0], gH: 100 },
    ring: ringed ? { inner: R * r.range(1.32, 1.45), outer: R * r.range(2.1, 2.45), n: [0, 1, 0], col: pal, seed: r() * 50 } : null
  };
}

const STARS = [
  { cls: 'amber', col: [1, 0.86, 0.68] }, { cls: 'white', col: [1, 0.97, 0.92] }, { cls: 'gold', col: [1, 0.92, 0.79] }, { cls: 'blue-white', col: [0.84, 0.91, 1] }, { cls: 'rose', col: [1, 0.78, 0.66] }];

// What each kind of world is called on screen.
export const LABELS = Object.fromEntries(Object.entries(BIOMES).map(([k, b]) => [k, b.label]));
export function makeSystem(seed, ended = false) {
  if (seed === DARK) return makeDark(ended);
  const r = rng(hash(seed, 1234)), home = seed === 1, star = home ? STARS[2] : r.pick(STARS), bodies = [];
  const sys = { seed, name: home ? 'Halcyra' : makeName(r), star, bodies, neb: [r.dir(), r.dir()], nebCol: (c => home ? ['#3f86ff', '#ff5c94'] : c)(r.pick([['#3a6cff', '#ff5a8a'], ['#20c0b0', '#7a50ff'], ['#ff8a40', '#c03a90'], ['#50a0ff', '#40e0a0'], ['#ff6a50', '#4060ff']])).map(hex) };
  // A ringed giant with close moons, then scattered worlds further out.
  const gd = home ? norm([0.2, 0.1, 1]) : r.dir(), gp = mul(gd, 52e6), G = makeGiant(hash(seed, 9), r, 3932160, home || r() < 0.75, home ? { pal: 0 } : {});
  G.pos = gp; bodies.push(G);
  const kinds = Object.keys(BIOMES), pool = home ? null : [r.pick(['verdant', 'archipelago', 'lumen']), 'barren', ...kinds.filter(() => r() < 0.75)];
  const moonKinds = home ? ['verdant', 'barren', 'glacial'] : [pool[0], pool[1], r.pick(kinds)];
  let a = r() * 6.28; const e1 = anyPerp(gd), e2 = cross(gd, e1);
  moonKinds.forEach((k, i) => {
    const F = 8192 * (k === 'barren' ? r.int(28, 44) : r.int(68, 88)), w = makeWorld(hash(seed, i, 21), k, r, F, home ? { pal: 0 } : {});
    const D = [9.7e6, 13.2e6, 18e6][i] * r.range(0.97, 1.05); a += 1.9 + r() * 0.7;
    w.pos = mad(mad(mad(gp, e1, Math.cos(a) * D), e2, Math.sin(a) * D), gd, D * r.range(-0.15, 0.15)); w.moonOf = 0; bodies.push(w);
  });
  const outer = home ? ['dune', 'lumen', 'ember', 'archipelago'] : pool.slice(2, 6); if (!home && outer.length < 2) outer.push('dune', 'ember');
  outer.forEach((k, i) => {
    const w = makeWorld(hash(seed, i, 31), k, r, 8192 * r.int(66, 104), {}); let p;
    for (let t = 0; t < 40; t++) { p = mul(r.dir(), r.range(16e6, 95e6)); p[1] *= 0.35; if (bodies.every(b => Math.hypot(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]) > 17e6)) break; }
    w.pos = p; bodies.push(w);
  });
  if (home) { bodies[1].name = 'Ilveth'; G.name = 'Orroway'; }
  if (G.ring) { // tilt the rings so they open towards the first moon
    const d = norm([bodies[1].pos[0] - gp[0], bodies[1].pos[1] - gp[1], bodies[1].pos[2] - gp[2]]), p = rotAxis(anyPerp(d), d, home ? 0.5 : r() * 6.28);
    G.ring.n = norm(mad(p, d, 0.33));
  }
  bodies.forEach((b, i) => { b.id = i; b.lanterns = []; b.key = seed + ':' + i; });
  return sys;
}
// Where the nine stars round a star lie: direction on the chart and light-years. Nothing leads back by itself, see reach().
const around = seed => { const r = rng(hash(seed, 555)); return Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.28 + r() * 0.5, d = 0.42 + r() * 0.55; return { seed: hash(seed, i, 808) % 999983 + 2, x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, ly: 3 + d * 14 + r() * 4 }; }); };
export const neighbours = seed => around(seed).map(q => ({ ...makeSystemLite(q.seed), ...q }));
// Every star that can be travelled to from here: the nine round it, the one it was first reached from, and always the first star of all.
// visited: {seed: the seed it was first reached from}. Older saves hold 1 everywhere, which is the first star, so they get the way home too.
export function reach(seed, visited = {}) {
  const out = (seed === DARK ? [] : neighbours(seed)).map(q => ({ ...q, visited: !!visited[q.seed] })), from = s => { const p = Math.floor(Number(visited[s])); return p >= 1 && p !== s ? p : 1; };
  const back = to => { // the way there, hop by hop, gives its true direction and distance
    let x = 0, y = 0, s = seed; for (let n = 0; s !== to && n < 400; n++) { const p = from(s), q = around(p).find(q => q.seed === s), l = q ? Math.hypot(q.x, q.y) : 1, a = hash(s, 91) % 628 / 100; x -= q ? q.x / l * q.ly : Math.cos(a) * 18; y -= q ? q.y / l * q.ly : Math.sin(a) * 18; s = p; }
    const ly = Math.max(3, Math.hypot(x, y)); if (!out.some(q => q.seed === to)) out.push({ ...makeSystemLite(to), x: x || 1e-3, y, ly, visited: true, back: true }); };
  if (seed !== 1) { back(from(seed)); back(1); } for (const q of out) if (q.seed === 1) q.first = true; return out;
}
function makeSystemLite(seed) { const s = makeSystem(seed); return { seed, name: s.name, star: s.star, worlds: s.bodies.filter(b => !b.gas).map(b => b.label), ringed: !!s.bodies[0].ring }; }

// Which things grow where. Slots 0-2 trees, 3-5 plants, 6 boulders, 7 stones, 8 crystals.
export function scatterRules(w) {
  if (w.kind === 'dark') return { big: [{ slot: 6, dens: 0.05, mo0: -1, mo1: 2, forest: 0, h0: 2, h1: 1e5, slope: 1.6, s0: 0.8, s1: 12, sink: 0.15, zone: 320, zo: 5, z0: -0.12, zmin: 0.06 }], small: [{ slot: 7, dens: 0.05, mo0: -1, mo1: 2, forest: 0, h0: 1, h1: 1e5, slope: 1.8, s0: 0.12, s1: 0.9, sink: 0.22, zone: 38, zo: 61, zmin: 0.25 }] };
  const big = [], small = [], B = w.kind, tree = w.flora.filter(f => f.type === 'tree'), plant = w.flora.filter(f => f.type === 'plant');
  const lush = { verdant: 1, archipelago: 0.9, lumen: 0.8, dune: 0.05, glacial: 0.7, ember: 0.12 }[B] || 0;
  const S = { bloom: [5, 17], umbrella: [6, 18], spire: [5, 24], frond: [5, 13], coil: [5, 19], sail: [4, 13], vessel: [5, 15], coral: [3, 8], fan: [3, 9], column: [3, 8], bubble: [4, 10], shard: B === 'glacial' ? [3, 16] : [4, 17] };
  const lone = w.dry || B === 'ember' || B === 'glacial';
  tree.forEach((f, i) => big.push({ slot: f.slot, dens: (i ? 0.26 : 0.6) * lush * (w.dry ? 2.2 : 1), forest: lone ? 0 : 0.985, mo0: 0, mo1: 1.3, h0: f.kind === 'frond' ? 1 : 4, h1: w.T.treeLine, slope: 0.75, s0: S[f.kind][0], s1: S[f.kind][1], sink: 0.02, age: 1, zone: 230, zo: i * 17 + 23 }));
  if (B === 'verdant' || B === 'archipelago') tree.forEach((f, i) => { if (f.kind !== 'frond') big.push({ slot: f.slot, dens: i ? 0.07 : 0.2, forest: 0, mo0: 0, mo1: 1.3, h0: 3, h1: w.T.treeLine, slope: 0.8, s0: 1.2, s1: f.kind === 'spire' ? 6.5 : 4.2, sink: 0.02, zone: 105, zo: 77 + i * 13, z0: 0.02, zmin: 0.05 }); }); // thickets of young trees out on the grass
  // zone: size of the drifts in metres, z0..z1 where they fade in, zmin how much grows between them; open: keeps out of the forest; wet: may stand in shallow water
  const any = { mo0: -1, mo1: 2, h0: -1e4, h1: 1e5, forest: 0 }, damp = { mo0: 0, mo1: 1.3, h0: 1.2, h1: 2200 };
  if (B === 'archipelago') big.push({ ...any, slot: 6, dens: 0.011, wet: 1, h0: -9, h1: 9, slope: 1.2, s0: 9, s1: 52, sink: 0.05, zone: 700, zo: 5, z0: -0.1, zmin: 0.14 });
  else big.push({ ...any, slot: 6, dens: B === 'barren' ? 0.07 : B === 'dune' ? 0.034 : 0.024, wet: 1, slope: B === 'dune' ? 0.6 : 1.6, s0: B === 'dune' ? 3.5 : 0.8, s1: B === 'barren' ? 8 : B === 'dune' ? 30 : 6.5, sink: B === 'dune' ? 0.02 : 0.12, zone: B === 'dune' ? 520 : 320, zo: 5, z0: B === 'dune' ? 0.02 : -0.12, zmin: B === 'dune' ? 0.02 : 0.06 });
  if (B === 'barren') big.push({ ...any, slot: 0, dens: 0.009, slope: 1.2, s0: 1.5, s1: 26, sink: 0.1, zone: 1400, zo: 9, z0: 0.08, zmin: 0.02 });
  if (B === 'glacial') big.push({ ...any, slot: 2, dens: 0.42, open: 1, h0: 2, slope: 0.42, s0: 2.6, s1: 17, sink: 0.035, zone: 800, zo: 9, z0: -0.12, zmin: 0, row: 120, dir: rng(hash(w.seed, 71)).dir() });
  if (B === 'glacial') for (const f of tree) if (f.kind === 'shard') big.push({ ...any, slot: f.slot, dens: 0.05, wet: 1, afloat: 1, h0: -900, h1: 0.4, slope: 9, s0: 5, s1: 46, sink: 0.16, zone: 620, zo: 19, z0: -0.02, zmin: 0.02 }); // icebergs off the glacier front
  const X = k => (w.extra.find(e => e.kind === k) || {}).slot, own = k => plant.some(p => p.kind === k);
  if (X('reeds')) small.push({ ...damp, slot: X('reeds'), dens: 1.3, forest: 0, h0: -4.1, h1: 0.85, wet: 1, slope: 0.35, s0: 1.1, s1: 2.9, sink: 0.02, zone: 130, zo: 3, z0: -0.16, zmin: 0.05 });
  if (X('snag')) small.push({ ...damp, slot: X('snag'), dens: 0.007, forest: 0.8, h0: 1, slope: 0.6, s0: 3.5, s1: 13, sink: 0.02 });
  if (X('log')) small.push({ ...damp, slot: X('log'), dens: lone ? 0.0012 : 0.011, forest: lone ? 0 : 0.96, h0: 0.8, slope: 0.3, s0: 2.6, s1: 9, sink: 0.004 });
  if (X('flower')) small.push({ ...damp, slot: X('flower'), dens: 0.6, forest: 0, open: 1, slope: 0.7, s0: 0.35, s1: 0.75, sink: 0.02, zone: 64, zo: 11, z0: 0.12, zmin: 0.01 });
  if (X('umbel')) small.push({ ...damp, slot: X('umbel'), dens: 0.6, forest: 0, open: 0.8, slope: 0.7, s0: 0.5, s1: 1.15, sink: 0.02, zone: 48, zo: 23, z0: 0.14, zmin: 0.012 });
  if (X('shrub')) small.push({ ...damp, slot: X('shrub'), dens: lone ? 0.02 : 0.11, forest: lone ? 0 : 0.8, slope: 0.9, s0: 0.7, s1: 2.6, sink: 0.03, zone: 30, zo: 31, z0: -0.05, zmin: 0.1 });
  if (X('sward')) small.push({ ...damp, slot: X('sward'), dens: 0.2, forest: 0, open: 0.75, slope: 0.6, s0: 0.6, s1: 1.25, sink: 0.01, zone: 70, zo: 51, z0: -0.2, zmin: 0.15 });
  plant.forEach((f, i) => small.push({ ...damp, slot: f.slot, dens: [0.3, 0.2, 0.16][i] * (w.dry ? 0.2 : lone ? 0.25 : 1), forest: lone ? 0 : f.kind === 'fern' || f.kind === 'pad' ? 0.93 : 0.3, slope: 0.8, s0: 0.35, s1: f.kind === 'flower' ? 0.9 : 1.35, sink: 0.03, zone: 26, zo: 41 + i * 7, z0: -0.1, zmin: 0.06 }));
  small.push({ ...any, slot: 7, dens: B === 'ember' ? 0.13 : 0.055, wet: 1, slope: 1.8, s0: 0.12, s1: B === 'archipelago' || B === 'dune' ? 2.6 : B === 'ember' ? 1.5 : 0.9, sink: 0.22, zone: 38, zo: 61, zmin: 0.25 });
  small.push({ slot: 8, dens: 0.0035, forest: 0, mo0: -1, mo1: 2, h0: 2, h1: 1e5, slope: 1.2, s0: 0.8, s1: 1.9, sink: 0.06 });
  return { big, small };
}
