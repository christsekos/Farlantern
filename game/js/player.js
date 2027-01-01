// The traveller on foot: walking, jumping, the jetpack, swimming, riding, the body's animation and the camera.
// Movement runs in fixed-size slices, so it feels the same at any frame rate. Positions are absolute doubles;
// everything that is smoothed is stored relative to the traveller, so nothing trembles at planet scale.
import * as Base from './meshes.js';
import { Pose, vec } from './creatures/rig.js';
import { norm, sub, add, mul, mad, dot, cross, len, frame, rotAxis, anyPerp, clamp, sat, mix, mix3, ss, damp, TAU } from './math.js';

const Props = await import('./props.js').catch(() => ({}));
export const SLICE = 1 / 120, MAXDT = 0.1;

// ---------- shared with the ship ----------
const num = x => (typeof x === 'number' && isFinite(x) ? x : x === true ? 1 : 0);
export const finite = v => Array.isArray(v) && v.length > 2 && isFinite(v[0]) && isFinite(v[1]) && isFinite(v[2]);
// Any input, even a missing or broken one, becomes a safe one.
export function clean(i) {
  const o = i || {}, m = o.move || [0, 0], l = o.look || [0, 0];
  return { move: [clamp(num(m[0]), -1, 1), clamp(num(m[1]), -1, 1)], look: [clamp(num(l[0]), -3, 3), clamp(num(l[1]), -3, 3)], up: sat(num(o.up)), down: sat(num(o.down)), roll: clamp(num(o.roll), -1, 1), run: !!o.run, jump: !!o.jump, boost: !!o.boost, pulse: !!o.pulse, brake: !!o.brake };
}
export const frameTime = dt => clamp(num(dt), 0, MAXDT);
// The part of a level with unit n. Falls back to `alt`, then to any level direction, when a has no such part.
export function level(a, n, alt) { for (const v of [a, alt]) if (finite(v)) { const q = mad(v, n, -dot(v, n)), l = len(q); if (l > 1e-6) return mul(q, 1 / l); } return anyPerp(n); }
// Height of whatever holds you up. Water does not: there it is the sea bed.
export const footing = (w, b, d) => (b.gas ? 0 : b.sea === 1 ? w.height(b, d) : w.surface(b, d));
// Height nothing may sink below: ground, water, ice or lava.
export const lid = (w, b, d) => (b.gas ? 0 : w.surface(b, d));
export const lidNormal = (w, b, d, e) => (b.gas || (b.sea && w.height(b, d) <= 0) ? d : w.normal(b, d, e));
const level2 = (v, n) => mad(v, n, -dot(v, n));
export const altitude = (b, p) => len(sub(p, b.pos)) - b.R;
// Level direction away from whatever stands higher than `top` within r metres of direction d; null when it is open or closed all round.
export function wallNormal(w, b, d, top, r) { const e = anyPerp(d), q = cross(d, e); let x = 0, y = 0; for (let k = 0; k < 12; k++) { const c = Math.cos(k / 12 * TAU), s = Math.sin(k / 12 * TAU); if (lid(w, b, norm(mad(mad(d, e, c * r / b.R), q, s * r / b.R))) > top) { x -= c; y -= s; } } return Math.hypot(x, y) > 1e-3 ? norm(add(mul(e, x), mul(q, y))) : null; }
// How large a mount looks from behind: its height, or for the long low ones a share of its length.
const bulk = a => Math.max((a.sp?.def?.height || 1.6), 0.55 * (a.ai?.T?.l || 0)) * (a.scale || 1);
// From where a mount is watched: turned to the side, tipped down, and how much further round the eye stands than it looks.
// A high shell or fan behind the saddle hides the rider, so there the eye stands well to one side and the way ahead stays in view.
const SIDE = [0.3, 0.12], OVER = { crystalback: [0.5, 0.34, 0.22], kilnwalker: [0.62, 0.2, 0.36, 0.8], shellback: [0.4, 0.2], manta: [0.2, 0.1], leviathan: [0.32, 0.14] };
export const gravity = b => (b.atm ? 11 * clamp(Math.sqrt(b.R / 417000), 0.75, 1.1) : 4.4);

// ---------- tuning ----------
export const MOVE = { walk: 4.5, run: 9, jump: 5.6, steep: Math.cos(50 * Math.PI / 180), firm: Math.cos(46 * Math.PI / 180), jetClimb: 7.5, jetPush: 21, jetTime: 5, jetFly: 11, jetRun: 16, jetGrip: 4.2, jetLow: 2.6, refill: 2.4, float: -1.34, wade: 1.25, swim: 2.5, swimRun: 4, fall: 52 };
const RISE = 0.45; // ground that rises more than this in one slice is a wall, not a slope
const HIP = 0.92, HEAD = 1.63, PI = Math.PI;
// The skeleton. The hips lead and the chest turns on them at the belt. Bone i drives slot (i + 15) % 16 of the mesh, so the mesh keeps its own numbers.
const WAIST = 1.032, BONES = [['hips', -1, [0, 0.96, 0]], ['body', 0, [0, WAIST, 0]], ['head', 1, [0, 1.46, 0]], ['armL', 1, [-0.25, 1.4, 0]], ['foreL', 3, [-0.28, 1.13, 0]], ['armR', 1, [0.25, 1.4, 0]], ['foreR', 5, [0.28, 1.13, 0]], ['legL', 0, [-0.1, HIP, 0]], ['shinL', 7, [-0.1, 0.5, -0.01]], ['legR', 0, [0.1, HIP, 0]], ['shinR', 9, [0.1, 0.5, -0.01]], ['scarf', 1, [0, 1.46, 0.1]], ['tailL', 0, [-0.085, 0.985, 0.135]], ['tailL2', 12, [-0.09, 0.8, 0.165]], ['tailR', 0, [0.085, 0.985, 0.135]], ['tailR2', 14, [0.09, 0.8, 0.165]]].map(([name, parent, at]) => ({ name, parent, at }));
const HIPS = 0, CHEST = 1, NECK = 2, ARM = [3, 5], LEG = [7, 9], TIP = [[-0.1, 0.01, 0], [0.1, 0.01, 0]], PALM = [[-0.281, 0.845, -0.024], [0.281, 0.845, -0.024]], KNEE = [[-0.12, 0, -1], [0.12, 0, -1]], NOZZLE = [[-0.1, 1, 0.25], [0.1, 1, 0.25]];

// ---------- the acts: what the body does while the light flows ----------
// Every act is a set of short tracks, one number each, in a frame that faces the act's direction. Angles are radians, lengths metres.
//   hy hp hr / cy cp cr   turn (+ left), pitch (+ back) and roll (+ left side down) of the hips, and of the chest on top of them; np: nod
//   hx hh hz              where the hips go: right, up, ahead
//   la lh lr le / ra ...  left and right palm on a circle round the chest: angle (0 ahead, + right), height, distance, how far the elbow opens
//   lx lz / rx rz         where the feet stand: right, ahead of their usual place; ft lifts both heels; sw: how much the stance counts; wa: how much the arms do
// An act starts from whatever the body is doing: the difference, with its speed, dies away like a spring. So a chain reads as one phrase.
const CH = ['wa', 'sw', 'aim', 'hy', 'hp', 'hr', 'cy', 'cp', 'cr', 'np', 'hx', 'hh', 'hz', 'la', 'lh', 'lr', 'le', 'ra', 'rh', 'rr', 're', 'lx', 'lz', 'rx', 'rz', 'ft'], TURNS = ['aim', 'hy', 'la', 'ra'], HELD = ['la', 'lh', 'lr', 'le', 'ra', 'rh', 'rr', 're'], blank = () => Object.fromEntries(CH.map(k => [k, 0]));
const wrap = a => a - TAU * Math.round(a / TAU);
// Keys [time, {track: value}] become curves that pass each key without stopping or overshooting.
const curves = keys => { const C = {}; for (const [t, o] of keys) for (const k in o) { const c = (C[k] ||= { t: [], v: [], m: [] }); c.t.push(t); c.v.push(o[k]); } for (const c of Object.values(C)) { const n = c.t.length, d = i => (c.v[i + 1] - c.v[i]) / (c.t[i + 1] - c.t[i]); for (let i = 0; i < n; i++) { const a = i ? d(i - 1) : 0, b = i < n - 1 ? d(i) : 0; c.m[i] = !i ? (n > 1 ? b : 0) : i === n - 1 || a * b <= 0 ? 0 : 2 * a * b / (a + b); } } return C; };
const read = (c, t) => { const T = c.t, n = T.length; if (t <= T[0]) return c.v[0]; if (t >= T[n - 1]) return c.v[n - 1]; let i = 0; while (t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (t - T[i]) / h, w = 1 - u; return w * w * (1 + 2 * u) * c.v[i] + u * u * (3 - 2 * u) * c.v[i + 1] + h * u * w * (w * c.m[i] - u * c.m[i + 1]); };
const ON = { wa: 1, sw: 1 };
const MOVES = {
  // One: the right hand scoops the light from the left hip and opens it high to the right, the left arm draws back low: one long slanting line. The hips are a beat ahead of the shoulders and the left foot steps in.
  sweep0: curves([[0, { ...ON, hy: 0.35, cy: 0.42, hp: -0.08, cp: -0.12, cr: -0.16, np: 0, hx: -0.06, hh: -0.1, hz: 0, la: -1.05, lh: 0.98, lr: 0.46, le: 0.3, ra: -0.75, rh: 0.98, rr: 0.4, re: 0.5, lx: -0.06, lz: 0.32, rx: 0.1, rz: -0.24 }], [0.05, { hh: -0.19, ra: -0.45, rh: 0.98, hy: 0 }], [0.1, { la: -1.25, lh: 0.95, lr: 0.52, ra: 0.6, rh: 1.22, rr: 0.58, cy: 0 }], [0.14, { hy: -0.5 }], [0.19, { la: -1.62, lh: 0.96, lr: 0.6, ra: 1.42, rh: 1.62, rr: 0.72 }], [0.22, { cy: -0.4, cr: 0.24, hx: 0.05, hz: 0.09, hh: -0.13, cp: 0.05 }], [0.5, { hy: -0.58, cy: -0.5, cr: 0.26, la: -1.92, lh: 1, lr: 0.64, ra: 1.72, rh: 1.8, hh: -0.09, cp: 0.08, np: 0.05 }]]),
  // Two: the right hand falls through a lying eight, passes low in front and meets the left, and both reach out long to the other side. The feet stay; the weight rolls onto the front one. (Written as if to the right; it is mirrored.)
  sweep1: curves([[0, { ...ON, hy: 0.55, cy: 0.45, cr: -0.1, hp: -0.06, cp: 0, np: 0, hx: -0.05, hh: -0.12, hz: 0.06, la: -1.6, lh: 1.5, lr: 0.7, le: 0.4, ra: 0.5, rh: 0.95, rr: 0.46, re: 0.5, rx: 0.06, rz: 0.32, lx: -0.1, lz: -0.24 }], [0.06, { la: -1.15, lh: 1, lr: 0.6, ra: 0.3, rh: 0.92, rr: 0.42, cr: -0.2, hh: -0.27, hy: 0.05 }], [0.12, { la: -0.35, lh: 0.88, lr: 0.56, ra: 0.75, rh: 1.05, rr: 0.58, cy: 0, cp: -0.2 }], [0.15, { hy: -0.5 }], [0.21, { la: 0.35, lh: 1.18, lr: 0.56, ra: 1.5, rh: 1.55, rr: 0.72 }], [0.25, { cy: -0.55, cr: 0.24, hx: 0.08, hz: 0.15, hh: -0.17, cp: 0.02 }], [0.52, { hy: -0.62, cy: -0.66, cr: 0.27, la: 0.62, lh: 1.42, ra: 1.86, rh: 1.74, hh: -0.12, cp: 0.06 }]]),
  // Three: a whole turn on the front foot with the arms long, one high and one low, the other leg swinging round; it ends deep, wide and open.
  sweep2: curves([[0, { ...ON, hy: 0.55, cy: 0.42, hp: -0.04, cp: 0, cr: 0.1, np: 0, hx: -0.05, hh: -0.18, hz: 0.12, la: -1.8, lh: 1.55, lr: 0.68, le: 0.3, ra: -0.6, rh: 1.3, rr: 0.52, re: 0.4, lx: -0.05, lz: 0.32, rx: 0.16, rz: -0.36, ft: 0 }], [0.09, { hy: -1.1, cy: 0.1, hh: -0.1, hz: 0.24, la: -0.5, lh: 1.15, ra: 2.05, rh: 1.3, rr: 0.7, cr: -0.16, ft: 0.05 }], [0.19, { hy: -3.25, hh: 0.02, la: 1.6, lh: 0.98, lr: 0.68, ra: 4.45, rh: 1.6, ft: 0.07 }], [0.29, { hy: -5.05, cy: 0, hh: -0.04, hz: 0.24, la: 3.55, ra: 6.45, ft: 0.03 }], [0.4, { hy: -6.3, cy: -0.28, cr: -0.1, hh: -0.28, hz: 0.03, hx: 0.04, cp: 0.05, la: 4.85, lh: 1.45, lr: 0.68, ra: 7.75, rh: 1.12, rr: 0.72, ft: 0 }], [0.6, { hy: -6.72, cy: -0.42, cr: -0.16, hh: -0.31, la: 4.7, lh: 1.78, lr: 0.68, ra: 8.05, rh: 1.05, cp: 0.08, np: 0.06 }], [0.84, { hh: -0.2, lh: 1.66 }]]),
  // Let go: everything folds onto the chest lamp, drops, and opens outward and low as the ring runs away.
  wave: curves([[0, { ...ON, la: -0.3, lh: 1.24, lr: 0.27, le: 0.5, ra: 0.3, rh: 1.24, rr: 0.27, re: 0.5, hh: -0.17, cp: -0.22, hp: -0.08, np: -0.2, hz: 0, lx: -0.1, lz: 0.3, rx: 0.12, rz: -0.28 }], [0.07, { la: -0.36, ra: 0.36, lh: 1.08, rh: 1.08, lr: 0.24, rr: 0.24, hh: -0.3, cp: -0.26 }], [0.14, { la: -0.85, ra: 0.85, lh: 1.02, rh: 1.02, lr: 0.54, rr: 0.54, hz: 0.1 }], [0.24, { la: -1.5, ra: 1.5, lh: 1.1, rh: 1.1, lr: 0.7, rr: 0.7, cp: 0.17, hp: 0, np: 0.1, hh: -0.27 }], [0.42, { la: -1.74, ra: 1.74, lh: 1.36, rh: 1.36, hh: -0.15, cp: 0.13 }], [0.78, { la: -1.2, ra: 1.2, lh: 0.98, rh: 0.98, lr: 0.5, rr: 0.5, hh: -0.05, cp: 0, np: 0, hz: 0.02 }]]),
  // Send it back: the right hand meets the blow high, the hips draw it past the left side, and both hands hand it on.
  turn: curves([[0, { ...ON, ra: 0.75, rh: 1.3, rr: 0.5, re: 0.4, la: -0.6, lh: 1, lr: 0.36, le: 0.3, hy: -0.18, cy: -0.1, hh: -0.06, hp: 0, cp: 0, hx: 0, hz: 0, lx: -0.04, lz: 0.2, rx: 0.07, rz: -0.24 }], [0.08, { ra: 0.12, rh: 1.5, rr: 0.57, hh: -0.13, cp: 0.08 }], [0.16, { ra: -0.7, rh: 1.12, rr: 0.42, la: -1.35, lh: 1.02, lr: 0.46, hy: 0.55, cy: 0.42, hx: -0.06, hz: -0.05, hh: -0.2, cp: -0.05, cr: -0.12 }], [0.28, { ra: -0.02, rh: 1.26, rr: 0.63, la: -0.3, lh: 1.1, lr: 0.6, hy: -0.12, hz: 0.1, hh: -0.13 }], [0.36, { cy: -0.24, cr: 0.06, cp: -0.08 }], [0.44, { ra: 0.42, rh: 1.36, rr: 0.63, la: -0.12, lh: 1.2, lr: 0.6, hy: -0.2, cy: -0.28 }], [0.62, { ra: 0.8, rh: 1.08, rr: 0.5, la: -0.5, lh: 1, lr: 0.46, hh: -0.06, cy: -0.14, cp: 0 }]]),
  // Up: arms crossed low, then opened to the sky, the chest lifted and the legs long.
  burst: curves([[0, { ...ON, la: 0.1, lh: 0.95, lr: 0.32, le: 0.5, ra: -0.1, rh: 0.98, rr: 0.36, re: 0.5, hh: -0.2, hp: -0.06, cp: -0.2, np: -0.1, lx: 0, rx: 0 }], [0.05, { hh: -0.24 }], [0.15, { la: -0.55, ra: 0.55, lh: 1.42, rh: 1.45, lr: 0.52, rr: 0.52, hh: 0, cp: 0.05 }], [0.32, { la: -1.3, ra: 1.3, lh: 1.86, rh: 1.88, lr: 0.5, rr: 0.5, le: 0.8, re: 0.8, hp: 0.12, cp: 0.24, np: 0.12 }], [0.62, { la: -1.62, ra: 1.62, lh: 1.72, rh: 1.74, lr: 0.6, rr: 0.6, hp: 0.05, cp: 0.16 }], [0.9, { lh: 1.5, rh: 1.5, hp: 0, cp: 0.05 }]]),
  // No light left: a stagger, the knees give, and the body folds over the hands.
  fall: curves([[0, { ...ON, la: -0.9, lh: 1, lr: 0.36, le: 0.3, ra: 0.9, rh: 1, rr: 0.36, re: 0.3, hh: 0, hz: 0, hp: 0, cp: 0, cr: 0, np: 0, ft: 0, rx: 0.02, rz: -0.08 }], [0.14, { np: 0.22, cp: 0.16, hh: -0.07, hz: -0.03, cr: 0.08 }], [0.4, { hh: -0.27, hz: 0.12, cp: -0.12, np: -0.25, cr: -0.06, ft: 0.03, la: -0.95, lh: 0.96, ra: 0.95, rh: 0.94 }], [0.7, { hh: -0.51, hz: 0.29, hp: -0.06, cp: -0.12, ft: 0.11 }], [0.82, { hh: -0.48, hp: -0.12 }], [1.02, { la: -0.55, lh: 0.9, lr: 0.42, ra: 0.6, rh: 0.92, rr: 0.42 }], [1.25, { hh: -0.57, hz: 0.24, hp: -0.55, cp: -0.3, np: -0.4, cr: -0.03 }], [1.6, { hh: -0.58, hp: -0.62, cp: -0.33, np: -0.48, la: -0.4, lh: 0.86, ra: 0.5, rh: 0.88 }]])
};
// The light calls you back: the same way up again, slower.
MOVES.wake = curves([[0, { ...ON, la: -0.4, lh: 0.86, lr: 0.42, le: 0.3, ra: 0.5, rh: 0.88, rr: 0.42, re: 0.3, hh: -0.58, hz: 0.24, hp: -0.62, cp: -0.33, cr: -0.03, np: -0.45, ft: 0.11, rx: 0.02, rz: -0.08 }], [0.35, { hh: -0.57, hp: -0.58, np: -0.4, wa: 1 }], [0.85, { hh: -0.48, hz: 0.27, hp: -0.14, cp: -0.16, np: -0.05, ft: 0.1, la: -0.5, lh: 1.1, lr: 0.3, ra: 0.5, rh: 1.12, rr: 0.3 }], [1.25, { hh: -0.2, hz: 0.1, hp: -0.12, cp: 0.02, np: 0.1, ft: 0.02 }], [1.6, { hh: 0, hz: 0, hp: 0, cp: 0.04, np: 0.06, ft: 0, wa: 0.4 }]]);
// kind: [seconds, how fast it takes over, seconds the body keeps facing the act]
const TIME = { sweep0: [0.58, 38, 0.58], sweep1: [0.6, 34, 0.6], sweep2: [0.88, 34, 0.88], gather: [1e9, 8, 1e9], wave: [0.78, 32, 0.6], turn: [0.62, 38, 0.56], burst: [0.95, 24, 0.5], dodge: [0.56, 27, 0.56], fall: [1e9, 13, 0], wake: [1.65, 9, 0], '': [1e9, 9, 0] };
// Reeling light in: the palms go round in slow opposite circles, out wide, over, and down onto the chest lamp; the fuller, the closer and quicker.
function reel(V, ph, g) {
  for (const s of [-1, 1]) { const u = ph + (s > 0 ? PI : 0), c = 0.5 - 0.5 * Math.cos(u), q = s < 0 ? 'l' : 'r'; V[q + 'a'] = s * mix(mix(1.5, 1, g), mix(0.32, 0.24, g), c); V[q + 'r'] = mix(mix(0.62, 0.46, g), mix(0.3, 0.23, g), c); V[q + 'h'] = mix(1.24, 1.26, g) + Math.sin(u) * mix(0.34, 0.2, g); V[q + 'e'] = 0.55; }
  const c = Math.cos(ph), s = Math.sin(ph); V.wa = V.sw = 1; V.cy = 0.24 * c; V.hy = 0.1 * Math.cos(ph - 0.7); V.hx = -0.05 * c; V.cr = 0.08 * s; V.hh = -0.09 - 0.11 * g + 0.014 * Math.cos(ph * 2); V.cp = -0.03 - 0.12 * g; V.np = -0.05 - 0.05 * g; V.lx = -0.1; V.lz = 0.1; V.rx = 0.1; V.rz = -0.12;
}
const LOW = curves([[0, { e: 0.55, wa: 1, sw: 1 }], [0.08, { e: 1 }], [0.3, { e: 1 }], [0.45, { e: 0.4 }], [0.56, { e: 0.12 }]]);
// The low glide. x, z: where it goes, right and ahead of the look. The body stays low and leans in, the arms trail like cloth.
function glide(V, t, x, z) {
  const e = read(LOW.e, t), on = Math.max(z, 0), back = Math.max(-z, 0); V.wa = V.sw = 1; V.hh = -0.42 * e; V.hp = -(0.5 * on + 0.2 * back) * e; V.cp = -(0.12 * on + 0.1 * back) * e; V.np = 0.12 * e; V.hr = -0.4 * x * e; V.hy = -0.6 * x * e; V.cy = -0.25 * x * e; V.hx = 0.1 * x * e; V.hz = (0.1 * on - 0.12 * back) * e;
  for (const s of [-1, 1]) { const q = s < 0 ? 'l' : 'r', px = -x * 0.5 + s * 0.34, pz = -z * 0.52 + 0.34 * Math.abs(x); V[q + 'a'] = Math.atan2(px, pz); V[q + 'r'] = Math.min(0.72, Math.hypot(px, pz)); V[q + 'h'] = 1.12 + 0.3 * e * (s * x > 0 ? 0.2 : 1) * (on + 0.6 * Math.abs(x)); V[q + 'e'] = 0.35; const f = s * (Math.abs(x) > 0.3 ? x : z < 0 ? 1 : -1) > 0 ? 0.3 : -0.26; V[q + 'x'] = x * f + s * 0.05; V[q + 'z'] = z * f; }
}
// The same act to the other side.
const mirror = V => { for (const k of ['hy', 'hr', 'cy', 'cr', 'hx']) V[k] = -V[k]; for (const k of ['a', 'h', 'r', 'e', 'x', 'z']) { const q = V['l' + k]; V['l' + k] = V['r' + k]; V['r' + k] = q; } for (const k of ['la', 'ra', 'lx', 'rx']) V[k] = -V[k]; return V; };

// ---------- small tools for the pose ----------
const { mm, mv, tmv } = vec, flip = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], basis = (x, y) => { const Z = norm(cross(x, y)), Y = cross(Z, x); return [...x, ...Y, ...Z]; };
const quat = m => { const [a, b, c, d, e, f, g, h, i] = m, t = a + e + i; let q; if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = [(f - h) * s, (g - c) * s, (b - d) * s, 0.25 / s]; } else if (a > e && a > i) { const s = 2 * Math.sqrt(Math.max(1e-9, 1 + a - e - i)); q = [0.25 * s, (d + b) / s, (g + c) / s, (f - h) / s]; } else if (e > i) { const s = 2 * Math.sqrt(Math.max(1e-9, 1 + e - a - i)); q = [(d + b) / s, 0.25 * s, (h + f) / s, (g - c) / s]; } else { const s = 2 * Math.sqrt(Math.max(1e-9, 1 + i - a - e)); q = [(g + c) / s, (h + f) / s, 0.25 * s, (b - d) / s]; } return q; };
// Part of the way from one rotation to another. m[i] remembers the last pair, so that nearly opposite rotations never change sides on the way.
const between = (A, B, w, m, i) => { if (w > 0.999 || w < 0.001) { m[i] = null; return w > 0.5 ? B : A; } const near = (q, r) => (q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3] < 0 ? q.map(v => -v) : q), l = m[i], p = l ? near(quat(A), l[0]) : quat(A), q = near(quat(B), l ? l[1] : p); m[i] = [p, q]; let [x, y, z, r] = p.map((v, k) => v * (1 - w) + q[k] * w); const n = 1 / (Math.hypot(x, y, z, r) || 1); x *= n; y *= n; z *= n; r *= n; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * r), 2 * (x * z - y * r), 2 * (x * y - z * r), 1 - 2 * (x * x + z * z), 2 * (y * z + x * r), 2 * (x * z + y * r), 2 * (y * z - x * r), 1 - 2 * (x * x + y * y)]; };
// Everything of the suit below the belt goes with the hips, which take over the slot of the satchel. The belt hides where chest and hips turn on each other.
function belted(m) { const vtx = m.vtx.slice(0), F = new Float32Array(vtx), B = new Uint8Array(vtx); for (let i = 0; i < F.length / 8; i++) if (Math.floor(B[i * 32 + 28] / 255 * 16) === 0 && F[i * 8 + 1] < WAIST && F[i * 8 + 2] < 0.195) B[i * 32 + 28] = Math.round(15.5 / 16 * 255); return { ...m, vtx }; }
// Cloth that hangs from the body: [bone, length, air drag, where it may swing]. It is moved by the ground it crosses, not by the body's own pose.
const CLOTH = [[11, 0.62, 2.3], [12, 0.19, 2.6], [13, 0.2, 3], [14, 0.19, 2.6], [15, 0.2, 3]];


export class Player {
  constructor(world, R, o = {}) {
    this.world = world; this.R = R; this.model = null; this.mesh = o.mesh || null;
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.up = [0, 1, 0]; this.f = [0, 0, -1]; this.body = null; this.mode = 'walk'; this.fuel = 1; this.speed = 0; this.grounded = false; this.third = true; this.events = [];
    // Beyond the contract: useful to sound, screens and animals.
    this.riding = null; this.view = [0, 0, -1]; this.head = [0, 0, -1]; this.pitch = -0.1; this.sliding = false; this.depth = 0; this.hot = 0; this.impact = 0; this.stepFoot = 0; this.slope = 0; this.solids = [];
    this.powers = {}; this.drive = null; this.stepped = false; this.onPane = false; this.beads = []; this.gather = 0; this.pose = new Pose(BONES); this.bones = new Float32Array(256); for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) this.bones[i * 16 + k * 5] = 1; this.t = 0; this.rest();
  }
  // Forget every smoothed value: used after a jump in place.
  rest() {
    this.air = 0; this.coyote = 0; this.want = 0; this.armed = false; this.lock = 0; this.jetT = 0; this.wet = false; this.n = this.up; this.gAlt = 0;
    this.a = { ph: 0, feet: null, air: 0, swim: 0, jet: 0, ride: 0, run: 0, lean: 0, side: 0, yo: 0, vz: 0, dip: 0, dipV: 0, hip: 0, yaw: 0, look: [0, 0], turn: 0, stroke: 0, move: 0, go: 0, hd: 0, chest: 0, wring: 0, lamp: 1 };
    this.x = { kind: '', t: 0, T: 0, w: 8, side: 1, pw: 1, dir: null, tab: null, ph: 0, dx: 0, dz: 0 }; this.v = blank(); this.o = blank(); this.ov = blank(); this.dv = blank(); this.plan = this.v; this.sore = null; this.cloth = null; this.reachT = []; this.gather = 0;
    this.c = { d: 4.6, dv: 0, dip: 0, lag: [0, 0, 0], yo: 0, k: this.third ? 1 : 0, lift: 0, fov: 1.05, big: 0, hop: [0, 0, 0] }; this.near = []; this.nearT = 0;
  }
  place(b, d, f) {
    if (!b) return; const w = this.world; d = finite(d) && len(d) > 1e-6 ? norm(d) : [0, 1, 0]; this.body = b; this.up = d; this.f = level(f, d); this.head = this.f; this.pitch = -0.1; this.vel = [0, 0, 0]; this.speed = 0; this.riding = null; this.hot = 0; this.rest();
    let h = footing(w, b, d); this.mode = 'walk'; this.grounded = true; this.sliding = false; this.depth = 0; if (b.sea === 1 && h < 0) { this.depth = -h; if (h < -MOVE.wade) { h = Math.max(h, MOVE.float); this.mode = 'swim'; this.grounded = false; this.wet = true; } }
    this.pos = w.at(b, d, h); this.gAlt = h; this.n = lidNormal(w, b, d); this.aim();
  }
  aim() { this.view = norm(add(mul(this.head, Math.cos(this.pitch)), mul(this.up, Math.sin(this.pitch)))); }
  mount(a) { if (!a) return; const old = this.pos; this.riding = a; this.mode = 'ride'; this.grounded = false; this.sliding = false; this.vel = [0, 0, 0]; if (finite(a.f)) this.head = level(a.f, this.up, this.head); this.sit(); this.hopped(old); }
  hopped(old) { const v = add(this.c.hop, sub(old, this.pos)); this.c.hop = finite(v) && len(v) < 30 ? v : [0, 0, 0]; } // the camera glides after a change of seat
  dismount() {
    const a = this.riding; this.riding = null; if (!a || !this.body) { this.mode = 'air'; return; }
    const w = this.world, b = this.body, base = finite(a.pos) ? a.pos : this.pos, u = w.dir(b, base), r = norm(cross(level(a.f, u, this.f), u)), wide = 0.9 + 0.35 * (a.sp?.def?.height || 1.5) * (a.scale || 1); let best = null, bs = -1e9;
    for (const s of [-1, 1]) { const p = mad(base, r, s * wide), d = w.dir(b, p), h = footing(w, b, d), q = -Math.abs(h - altitude(b, base)); if (q > bs) { bs = q; best = [d, h]; } }
    const [d, h] = best, from = altitude(b, this.pos), old = this.pos; this.up = d; this.f = this.head = level(this.head, d, this.f); const high = from > Math.max(h, 0) + 3, sp = num(a.speed); this.vel = high && finite(a.f) ? mul(level(a.f, d, this.f), sp) : [0, 0, 0]; this.pos = w.at(b, d, high ? from : Math.max(h, Math.min(from, Math.max(h, b.sea === 1 ? MOVE.float : h) + 1.2))); // from a flying animal you drop, and can use the jetpack
    this.mode = 'air'; this.grounded = false; this.air = 0; this.lock = 0; this.gAlt = h; this.a.feet = null; this.aim(); this.hopped(old);
  }
  // Follow the animal's back.
  sit() {
    const a = this.riding, b = this.body; if (!a || !b) return; const D = a.sp?.def?.ride; let p = null; try { if (D && a.point && a.rt) p = a.point(D.bone, D.at); } catch { p = null; }
    if (!finite(p)) p = finite(a.pos) ? mad(a.pos, this.up, (a.sp?.def?.height || 1.6) * 0.75 * (a.scale || 1)) : this.pos;
    this.up = this.world.dir(b, p); this.pos = mad(p, this.up, -0.86); if (finite(a.f)) this.f = level(a.f, this.up, this.f); this.head = level(this.head, this.up, this.f); this.aim();
  }

  update(dt, input, cam) {
    this.events.length = 0; dt = frameTime(dt); const w = this.world, i = clean(input); if (!w || !w.sys) return; if (!finite(this.pos)) this.pos = [0, 0, 0]; if (!finite(this.vel)) this.vel = [0, 0, 0];
    const b = this.body = this.body && w.sys.bodies.includes(this.body) ? this.body : w.nearest(this.pos); if (!b) return; if (!b.gas && !b.terrain) return;
    this.t += dt; this.up = w.dir(b, this.pos); this.head = level(this.head, this.up, this.f); this.f = level(this.f, this.up, this.head);
    this.head = level(rotAxis(this.head, this.up, -i.look[0]), this.up, this.f); this.pitch = clamp(this.pitch + i.look[1], -1.38, 1.38); this.hot = Math.max(0, this.hot - dt * 0.5);
    if (this.riding) { const a = this.riding, sp = num(a.speed); if (Math.abs(i.look[0]) < 1e-5 && Math.abs(i.move[0]) > 0.05 && sp > 0.5 && finite(a.f)) /* the mount follows the view; only with A or D held does the view follow the mount, so it can run in a circle */ { const g = level(a.f, this.up, this.head), y = Math.atan2(dot(cross(this.head, g), this.up), dot(this.head, g)); this.head = rotAxis(this.head, this.up, y * damp(0.9, dt)); } this.mode = 'ride'; this.sit(); this.speed = sp; this.vel = mul(this.f, sp); this.fuel = Math.min(1, this.fuel + dt / MOVE.refill); this.move = 0; this.animate(dt); return; }
    if (this.mode === 'ride') this.mode = 'air'; if (i.jump) this.want = 0.14; this.trunks(b, dt);
    const n = Math.max(1, Math.ceil(dt / SLICE - 1e-6)), h = dt / n; if (dt > 0) for (let k = 0; k < n; k++) this.slice(h, i, b);
    this.aim(); this.animate(dt);
  }
  // Tree trunks and boulders close by, taken from the object tiles the renderer already keeps.
  trunks(b, dt) {
    this.nearT -= dt; const T = this.R && this.R.tiles; if (!T) { this.near.length = 0; return; } if (this.nearT > 0 && this.nearP && len(sub(this.pos, this.nearP)) < 4) return; this.nearT = 0.6; this.nearP = this.pos; this.near.length = 0; const o = sub(this.pos, b.pos);
    for (const t of T) { if (!t.c || (t.b && t.b !== b)) continue; const x = t.c[0] - o[0], y = t.c[1] - o[1], z = t.c[2] - o[2]; if (Math.hypot(x, y, z) > (t.arc || 64) * 1.5 + 200) continue; for (let k = 0; k < t.rules.length; k++) { const s = t.rules[k].slot; if (s > 2 && s !== 6) continue; const a = t.lists[k]; for (let j = 0; j < a.length; j += 6) { const X = a[j] + x, Y = a[j + 1] + y, Z = a[j + 2] + z, q = X * X + Y * Y + Z * Z; if (q > 260) continue; const sc = a[j + 3]; this.near.push({ p: [this.pos[0] + X, this.pos[1] + Y, this.pos[2] + Z], r: s === 6 ? sc * 0.42 : 0.12 + sc * 0.03, h: s === 6 ? sc * 0.75 : 60 }); } } }
  }
  // How fast the jetpack wants to rise. Alone it climbs. With a direction it flies level, high enough to clear the ground here and just ahead; ahead with the eyes raised, it follows them up.
  lift(b, up, alt, vh, push, ahead) {
    const M = MOVE, w = this.world, low = Math.max(lid(w, b, up), lid(w, b, w.dir(b, mad(this.pos, vh, 0.45)))), gap = clamp((M.jetLow - (alt - low)) * 3, 0, M.jetClimb), look = ahead > 0 ? ahead * M.jetFly * Math.max(0, Math.sin(this.pitch) - 0.2) * 1.4 : 0;
    return mix(M.jetClimb, Math.min(M.jetClimb, Math.max(gap, look)), sat(push * 1.5));
  }
  slice(h, i, b) {
    const w = this.world, M = MOVE, g = gravity(b), gas = b.gas; let up = w.dir(b, this.pos), alt = altitude(b, this.pos), d = up; const water = b.sea === 1;
    let hv = this.head; hv = level(hv, up, this.f); const rt = norm(cross(hv, up)); let wx = i.move[0], wy = i.move[1]; const wl = Math.hypot(wx, wy); if (wl > 1) { wx /= wl; wy /= wl; } const push = Math.min(1, wl), wish = add(mul(hv, wy), mul(rt, wx));
    let vz = dot(this.vel, up), vh = mad(this.vel, up, -vz); const ground = this.floor(b, d, alt); this.depth = water ? Math.max(0, -ground) : 0; const under = water ? -alt : 0; this.want = Math.max(0, this.want - h); this.lock = Math.max(0, this.lock - h); this.move = push;
    const ice = b.sea === 3 && !gas && w.height(b, d) < 0; let jet = false;

    if (this.powers.skim > 0 && this.mode === 'swim' && under < 1.7) this.want = 0.1; // up out of the water
    if (water && !this.grounded && this.lock <= 0 && under > 1 && this.depth > 1.1 || (this.mode === 'swim' && this.depth > 1.1 && under > 0.9)) { // ---- swimming
      if (this.mode !== 'swim') { this.mode = 'swim'; this.armed = false; this.jetT = 0; } const sp = push * (i.run ? M.swimRun : M.swim); vh = mix3(vh, mul(wish, sp), damp(2.6, h)); const goal = Math.max(i.down > 0.1 ? -2.6 : M.float, ground); vz += (30 * (goal - alt) - 9 * vz) * h; if (Math.abs(vz) > 6) vz = mix(vz, 6 * Math.sign(vz), damp(8, h)); this.fuel = Math.min(1, this.fuel + h / 7); this.sliding = false;
      if (this.want > 0 && under < 1.7) { vz = M.jump * 1.05 + (this.powers.skim > 0 ? 1.5 * Math.max(0, w.swell(b, d)) : 0); /* onto the wave, however high it is */ this.want = 0; this.mode = 'air'; this.air = 0; this.lock = 0.35; this.armed = false; this.events.push('jump'); }
    } else if (this.grounded) { // ---- on foot
      this.air = 0; const n = this.n, cs = dot(n, up); this.slope = Math.acos(clamp(cs, -1, 1)) * 180 / PI; if (cs < M.steep) this.sliding = true; else if (cs > M.firm) this.sliding = false; this.fuel = Math.min(1, this.fuel + h / M.refill);
      const nh = mad(n, up, -cs), wade = 1 - 0.55 * sat(this.depth / M.wade);
      if (this.sliding) { const down = mad(mul(up, -g), n, g * cs); let v = mad(this.vel, n, -dot(this.vel, n)); v = mad(v, down, h * 0.82); const dh = norm(mad(down, up, -dot(down, up))), side = mad(wish, dh, -dot(wish, dh)); v = mad(v, side, 5 * h); const climb = -dot(v, norm(down)); if (climb > 0) v = mad(v, norm(down), climb * damp(9, h)); v = mul(v, Math.exp(-0.35 * h)); const s = len(v); if (s > 15) v = mul(v, 15 / s); vz = dot(v, up); vh = mad(v, up, -vz); }
      else { let top = push * (i.run ? M.run : M.walk) * wade; const grade = push > 0.01 ? -dot(nh, wish) / (Math.max(cs, 0.3) * push) : 0; const ang = Math.atan(grade); top *= Math.cos(ang) * (1 - 0.32 * ss(0.3, 0.87, ang)); vh = mix3(vh, wl > 0.01 ? mul(wish, top / push) : [0, 0, 0], damp(ice ? 2.2 : push > 0.01 ? 11 : 13, h)); const lv = len(vh); vz = lv > 1e-6 ? -dot(nh, vh) / Math.max(cs, 0.3) : 0; }
      this.coyote = 0.12; this.mode = 'walk';
      if (this.want > 0) { if (this.sliding) vh = mad(vh, norm(nh), 3); this.leap(vz); }
    } else { // ---- in the air
      this.air += h; this.coyote -= h; this.sliding = false; if (this.want > 0) { if (this.coyote > 0 && this.lock <= 0) this.leap(0); else if (this.powers.step && !this.stepped && this.lock <= 0 && !gas) this.hop(g); else this.armed = true; } if (this.air > 0.3) this.armed = true; if (i.up < 0.1) this.jetOff = false;
      jet = i.up > 0.1 && this.armed && this.fuel > 0 && !this.jetOff && !this.jumped; vz -= g * h;
      if (jet) { const to = this.lift(b, up, alt, vh, push, wy); if (vz < to) vz = Math.min(to, vz + (M.jetPush + g) * i.up * h); this.fuel = Math.max(0, this.fuel - h * i.up / M.jetTime); if (this.fuel === 0) this.jetOff = true; vh = mix3(vh, mul(wish, i.run ? M.jetRun : M.jetFly), damp(push > 0.01 ? M.jetGrip : 0.7, h)); if (this.mode !== 'jet') { this.mode = 'jet'; this.events.push('jet'); } }
      else { this.mode = 'air'; const s = Math.max(len(vh), i.run ? M.run : M.walk); if (push > 0.01) vh = mix3(vh, mul(wish, Math.min(s, 14)), damp(2, h)); else if (b.atm) vh = mul(vh, Math.exp(-0.25 * h)); }
      if (this.powers.glide && this.fuel <= 0.001 && i.up > 0.1 && vz < -2.2) vz = mix(vz + g * h, -2.2, damp(5, h)); if (under > 0) { const k = damp(4 * sat(under), h); vz = mix(vz, 0, k); vh = mul(vh, 1 - k * 0.6); } if (vz < -M.fall) vz = -M.fall;
      if (this.jumped) { vz = this.jumped; this.jumped = 0; }
    }
    if (this.jumped) { vz = this.jumped; this.jumped = 0; }

    if (this.drive && this.mode !== 'swim') vh = level2(this.drive, up);
    // ---- move, then settle against the ground
    const was = alt; let vel = mad(vh, up, vz), p = mad(this.pos, vel, h); for (const list of [this.near, this.solids]) for (const s of list) { const q = sub(p, s.p), z = dot(q, up), top = s.h ?? 60; if (z > top || z < -2) continue; const r = (top < 20 ? s.r * Math.sqrt(1 - (Math.max(0, z) / top) ** 2) : s.r) + 0.3; /* boulders are domes: you slide off */ const e = mad(q, up, -z), l = len(e); if (l < r) { const o = l > 1e-5 ? mul(e, 1 / l) : hv; p = mad(p, o, Math.min(r - l, 0.12)); const k = dot(vel, o); if (k < 0) vel = mad(vel, o, -k); } }
    d = w.dir(b, p); alt = altitude(b, p); let fl = this.floor(b, d, alt);
    if (fl > Math.max(was, alt) + RISE && ground <= was + RISE) { const n = wallNormal(w, b, up, was + RISE, 0.7); for (let k = 0; k < 2; k++) { vel = k || !n ? mul(up, dot(vel, up)) : mad(vel, n, Math.max(0, -dot(vel, n))); p = mad(this.pos, vel, h); d = w.dir(b, p); alt = altitude(b, p); fl = this.floor(b, d, alt); if (fl <= Math.max(was, alt) + RISE) break; } } // slide along a cliff, or stop at it
    const run = len(mad(vel, up, -dot(vel, up))) * h;
    if (b.sea === 2 && !this.onPane && alt <= fl + 0.05 && w.height(b, d) < -0.05) { this.scorch(b, d, w); return; } // lava throws you back up, towards land
    if (this.grounded) {
      if (fl < was - (this.sliding ? run * 3.5 + 0.12 : run * 1.75 + (this.onPane ? 0.1 : 0.03))) { this.grounded = false; this.mode = 'air'; } // stepped off an edge
      else if (water && fl < -M.wade) { this.grounded = false; this.mode = 'swim'; p = w.at(b, d, Math.max(fl, Math.min(alt, fl + 0.02))); this.splash(vel, up); }
      else { p = w.at(b, d, fl); alt = fl; this.n = this.normal(b, d); }
    } else if (this.mode === 'swim') { if (alt < fl) { p = w.at(b, d, fl); alt = fl; } if (-fl < 1.12 && alt <= fl + 0.25) { this.grounded = true; this.mode = 'walk'; this.n = this.normal(b, d); p = w.at(b, d, fl); } }
    else {
      if (water && was > 0 && alt <= 0 && fl < -0.35) this.splash(vel, up);
      if (alt <= fl) {
        let n = this.normal(b, d); const hit = -dot(vel, n);
        if (dot(n, d) < M.steep && (jet || this.lock > 0 || dot(vel, up) > 1)) { for (let k = 0; k < 3 && alt < fl; k++) { p = mad(p, n, (fl - alt) * Math.max(0.1, dot(n, d)) + 1e-3); d = w.dir(b, p); alt = altitude(b, p); fl = this.floor(b, d, alt); n = this.normal(b, d); } if (alt < fl) p = w.at(b, d, fl); if (hit > 0) vel = mad(vel, n, hit); }
        else if (this.lock <= 0 || hit > 0.5) { this.grounded = true; this.mode = 'walk'; this.n = n; p = w.at(b, d, fl); if (hit > 0) { this.impact = hit; if (hit > 2.2 || this.air > 0.35) this.events.push('land'); this.a.dipV -= Math.min(hit, 14) * 0.24; } vel = mad(vel, n, hit); if (dot(n, d) >= M.steep) vel = mul(vel, 1 - 0.25 * sat(this.impact / 14)); this.jetT = 0; this.armed = false; this.sliding = dot(n, d) < M.steep; }
        else p = w.at(b, d, fl);
      }
    }
    if (this.grounded || this.mode === 'swim') this.stepped = false; this.pos = p; this.vel = vel; this.up = w.dir(b, p); this.gAlt = fl; this.head = level(this.head, this.up, this.f); this.f = level(this.f, this.up, this.head); this.speed = len(vel);
    // the body turns to face where it goes
    const go = mad(vel, this.up, -dot(vel, this.up)), gs = len(go); const face = this.facing(); let to = null; if (!this.third) to = this.head; else if (face) { this.turnTo = false; to = face; if (gs > 0.6 && push > 0.01) { const g = mul(go, 1 / gs), y = Math.atan2(dot(cross(g, face), this.up), dot(g, face)); to = Math.abs(y) > 1 ? rotAxis(g, this.up, Math.sign(y) * (Math.abs(y) - 1)) : g; } /* running, the legs keep their way and the body twists */ } else if (gs > 0.4 && (push > 0.01 || this.sliding)) to = mul(go, 1 / gs); else if (dot(this.f, this.head) < -0.15 && this.grounded) this.turnTo = true; if (this.turnTo && !to) { to = this.head; if (dot(this.f, this.head) > 0.93) this.turnTo = false; } else this.turnTo = false;
    if (to) { const y = Math.atan2(dot(cross(this.f, to), this.up), dot(this.f, to)), k = y * damp(this.third ? (face ? 19 : 11) : 26, h); this.f = level(rotAxis(this.f, this.up, k), this.up, this.head); this.a.turn = mix(this.a.turn, k / h, damp(8, h)); } else this.a.turn = mix(this.a.turn, 0, damp(8, h));
  }
  normal(b, d) { if (this.onPane) return d; return b.gas || (b.sea === 2 || b.sea === 3) && this.world.height(b, d) <= 0 ? d : this.world.normal(b, d); }
  // A second step in the air, about 4.5 m high. Whoever keeps holding rises on with the jetpack.
  hop(g) { this.jumped = Math.sqrt(9 * g); this.stepped = true; this.want = 0; this.lock = 0.05; this.air = 0; this.armed = false; this.mode = 'air'; this.events.push('hop'); }
  // What holds the traveller up here: the ground, or whatever a flame lays under the feet. See flames/index.js.
  floor(b, d, alt) {
    const w = this.world, Q = this.powers; let h = footing(w, b, d); this.onPane = false; if (Q.skim > 0 && b.sea === 1 && h < 0) { const y = w.swell(b, d); if (y > h && alt > y - 0.6) { h = y; this.onPane = true; } } // up and down over the waves
    if (Q.panes) for (const q of Q.panes) { const y = altitude(b, q.p); if (y <= h || alt < y - 0.4) continue; const v = sub(w.at(b, d, y), q.p); if (dot(v, v) < q.r * q.r) { h = y; this.onPane = true; } } return h;
  }
  leap(vz) { this.jumped = MOVE.jump + 0.6 * Math.max(0, vz); this.want = 0; this.coyote = 0; this.lock = 0.12; this.grounded = false; this.mode = 'air'; this.air = 0; this.armed = false; this.sliding = false; this.events.push('jump'); }
  splash(vel, up) { this.impact = Math.max(0, -dot(vel, up)); this.events.push('splash'); }
  scorch(b, d, w) { // find the way to firm ground
    const e = anyPerp(d), q = cross(d, e); let best = null, bh = -1e9; for (const r of [14, 45, 130]) { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, o = add(mul(e, Math.cos(a)), mul(q, Math.sin(a))), h = w.height(b, norm(mad(d, o, r / b.R))); if (h > bh) { bh = h; best = o; } } if (bh > 0.3) break; }
    const vh = mad(this.vel, d, -dot(this.vel, d)); this.vel = mad(add(mul(vh, 0.45), mul(best, 4.5)), d, 9); this.pos = w.at(b, d, 0.06); this.up = d; this.grounded = false; this.mode = 'air'; this.air = 0; this.lock = 0.2; this.armed = true; this.fuel = Math.max(this.fuel, 0.45); this.hot = 1; this.gAlt = 0; this.events.push('scorch');
  }

  // ---------- the acts ----------
  // kind: sweep, gather, wave, turn, burst, dodge, flinch, fall, wake. o: {step 0..2, side 1|-1, power 0..1, dir: where it goes, in the world}. Without dir it goes where the traveller looks; for a flinch dir points to what struck.
  act(kind, o) {
    o = o || {}; const X = this.x, dir = finite(o.dir) ? level(o.dir, this.up, this.head) : this.head, pw = typeof o.power === 'number' ? sat(num(o.power)) : 1; if (kind === 'flinch') { if (X.kind !== 'fall') this.sore = { t: 0, dir, pw: (0.55 + 0.45 * pw) * (o.soft ? 0.3 : 1) }; return; }
    if (kind === 'drop') { if (X.kind === 'gather') this.begin(''); return; } if (X.kind === 'fall' && kind !== 'wake') return; const step = clamp(Math.round(num(o.step)), 0, 2), id = kind === 'sweep' ? 'sweep' + (step === 2 && (this.riding || this.mode === 'swim' || this.mode === 'jet') ? 0 : step) : kind; if (!id || !TIME[id]) return;
    this.begin(id, { dir, pw, side: num(o.side) < 0 ? -1 : 1 });
  }
  begin(kind, o = {}) {
    const X = this.x, V = this.v; Object.assign(X, { kind, t: 0, side: 1, pw: 1, dir: null, ...o }); [X.T, X.w] = TIME[kind]; X.spin = kind === 'sweep2' ? 1 : 0; if (kind === 'dodge') { const r = cross(this.head, this.up); X.dx = dot(X.dir, r); X.dz = dot(X.dir, this.head); X.dir = null; } if (kind === 'gather') X.ph = Math.abs(wrap(V.la)) > Math.abs(wrap(V.ra)) ? 0 : PI;
    if (kind === '') { X.hold = {}; for (const k of HELD) X.hold[k] = V[k]; const c = wrap(this.a.chest) - V.aim; X.hold.la += c; X.hold.ra += c; } const a = this.target(blank(), 0), b = this.target(blank(), 0.01);
    for (const k of CH) { let d = V[k] - a[k]; if (TURNS.includes(k)) d = wrap(d); if (kind === 'wake') d = 0; this.o[k] = d; this.ov[k] = kind === 'wake' ? 0 : clamp(this.dv[k] - (b[k] - a[k]) / 0.01, -40, 40); V[k] = a[k] + d; }
  }
  // Where every track wants to be, t seconds into the act.
  target(V, t) {
    const X = this.x, k = X.kind; if (k === '') { Object.assign(V, X.hold); const c = this.v.aim - wrap(this.a.chest); V.la += c; V.ra += c; return V; } if (k === 'gather') { reel(V, X.ph, sat(num(this.gather))); } else if (k === 'dodge') glide(V, t, X.dx, X.dz); else { const C = MOVES[k]; for (const c in C) V[c] = read(C[c], t); if (k === 'wave') { const p = 0.55 + 0.45 * X.pw; for (const c of ['hh', 'cp', 'hp', 'lz', 'rz']) V[c] *= p; } if (X.side < 0) mirror(V); }
    const d = k === 'dodge' || k === 'gather' ? this.head : k === 'fall' || k === 'wake' ? null : X.dir; if (d) { const y = Math.atan2(dot(cross(this.f, d), this.up), dot(this.f, d)), q = this.v.aim; V.aim = Math.abs(q + wrap(y - q)) < 4 ? q + wrap(y - q) : y; } return V;
  }
  // The direction an act asks the body to face, or null.
  facing() { const X = this.x; return X.kind === '' || X.t >= TIME[X.kind][2] ? null : X.kind === 'gather' || X.kind === 'dodge' ? this.head : level(X.dir, this.up, this.head); }
  perform(dt) {
    const X = this.x, V = this.v, g = sat(num(this.gather)); this.gather = g; if (X.kind === '' && g > 0 && this.mode !== 'swim') this.begin('gather', {}); else if (X.kind === 'gather' && !(g > 0) && X.t > 0.3) this.begin(''); else if (X.kind !== '' && X.t >= X.T) this.begin('');
    X.t += dt; if (X.kind === 'fall' && !this.grounded && this.mode !== 'swim') X.t = Math.min(X.t, 0.16); if (X.kind === 'gather') X.ph = (X.ph + dt * mix(2.3, 4.2, g)) % TAU; const n = (this.plan = this.target(blank(), X.t)), w = X.w, e = Math.exp(-w * dt);
    for (const k of CH) { const o = this.o[k], s = (this.ov[k] + w * o) * dt; this.o[k] = (o + s) * e; this.ov[k] = (this.ov[k] - w * s) * e; const q = n[k] + this.o[k]; this.dv[k] = clamp((q - V[k]) / dt, -60, 60); if (k === 'aim' && Math.abs(this.dv[k]) > 30) this.dv[k] = 0; V[k] = q; }
    const a = this.a, lamp = X.kind === 'fall' ? 1 - 0.97 * ss(0.05, 0.8, X.t) : X.kind === 'wake' ? ss(0.3, 1.5, X.t) : X.kind === 'gather' ? 1 + 1.1 * g : X.kind === 'wave' ? 1 + 1.4 * X.pw * (1 - ss(0, 0.5, X.t)) : 1; a.lamp = X.kind === 'wake' && X.t < 0.1 ? lamp : mix(a.lamp, lamp, damp(9, dt)); return V;
  }

  // ---------- the body ----------
  local(p, F) { const q = sub(p, this.pos); return [dot(q, F.r), dot(q, F.u), -dot(q, F.f)]; }
  animate(dt) {
    const a = this.a, P = this.pose, w = this.world, b = this.body, up = this.up, F = { f: this.f, u: up, r: norm(cross(this.f, up)) }, vz = dot(this.vel, up), hv = mad(this.vel, up, -vz), sp = len(hv), on = this.grounded, ride = this.mode === 'ride', swim = this.mode === 'swim', jet = this.mode === 'jet', k = r => damp(r, dt);
    if (!(dt > 0) && this.posed) return; this.posed = true; const V = dt > 0 ? this.perform(dt) : this.v, X = this.x;
    // Small bumps in the ground move the feet, not the whole body.
    if (on && a.on) { a.vz = mix(a.vz, vz, k(12)); a.yo = clamp((a.yo + a.alt + a.vz * dt - this.gAlt) * Math.exp(-15 * dt), -0.3, 0.3); } else { a.vz = vz; a.yo *= Math.exp(-12 * dt); } a.on = on; a.alt = this.gAlt;
    for (let n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, j = 0; j < n; j++) { a.dipV += (-170 * a.dip - 19 * a.dipV) * h; a.dip = clamp(a.dip + a.dipV * h, -0.42, 0.12); }
    a.air = mix(a.air, on ? 0 : 1, k(on ? 16 : 10)); a.swim = mix(a.swim, swim ? 1 : 0, k(5)); a.jet = mix(a.jet, jet ? 1 : 0, k(7)); a.ride = mix(a.ride, ride ? 1 : 0, k(9)); a.run = mix(a.run, ss(5, 8.6, sp) * (on ? 1 : 0.4), k(7)); a.slide = mix(a.slide || 0, this.sliding ? 1 : 0, k(8)); a.move = mix(a.move, sat(sp / 3), k(9)); a.go = mix(a.go, this.move > 0.01 && sp > 0.6 && !ride ? 1 : 0, k(10));
    const fwd = dot(hv, F.f), lat = dot(hv, F.r), calm = 1 - 0.8 * V.sw * (1 - a.go); a.lean = mix(a.lean, clamp(fwd, -9, 14) * calm, k(5)); a.side = mix(a.side, clamp(on ? -a.turn * 0.045 * sat(sp / 4) : lat * 0.03, -0.35, 0.35) * calm, k(7)); a.up = mix(a.up || 0, clamp(vz, -14, 9), k(9));
    // where the eyes go
    const y = Math.atan2(dot(cross(F.f, this.head), up), dot(F.f, this.head)); a.look[0] = mix(a.look[0], Math.abs(y) > 2.2 ? 0 : clamp(y, -1.15, 1.15), k(7)); a.look[1] = mix(a.look[1], clamp(this.pitch + 0.08, -0.7, 0.75), k(7));
    if (ride) { const M = this.riding, m = M && M.pose && M.rt && finite(M.up) && M.sp?.def?.ride ? M.pose.R[M.pose.id(M.sp.def.ride.bone)] : null; let u = m ? add(add(mul(M.rt, m[3]), mul(M.up, m[4])), mul(M.f, -m[5])) : M && finite(M.up) ? M.up : up; u = finite(u) ? norm(mix3(up, u, 0.65 * ss(-0.2, 0.5, dot(u, up)))) : up; a.seat = a.seat ? norm(mix3(a.seat, u, k(9))) : u; if (!finite(a.seat) || dot(a.seat, up) < 0.2) a.seat = up; } else a.seat = null;
    // How much of the act the hips and legs may do: all of it on foot, some of it while running, little in the saddle.
    const G = 1 - Math.max(a.air, a.ride), S = a.swim * (1 - a.ride), J = a.jet * (1 - S), body = (1 - 0.85 * S) * (1 - 0.8 * a.ride) * (1 - 0.6 * J), deep = body * (1 - 0.5 * a.go), stance = V.sw * (1 - a.go) * G * (1 - S), AF = rotAxis(F.f, up, V.aim), AR = cross(AF, up), firm = (X.kind !== '' || !!this.sore) && on && a.go < 0.5 && S < 0.5 && !ride, N = firm ? this.plan : V, plan = firm ? 1 : stance;
    // stride: length and ground contact follow speed
    const stride = sp < 1.5 ? mix(0.9, 1.45, sp / 1.5) : sp < 4.5 ? mix(1.45, 2.75, (sp - 1.5) / 3) : mix(2.75, 4.2, sat((sp - 4.5) / 4.5)), duty = sp < 1.5 ? 0.62 : sp < 4.5 ? mix(0.62, 0.35, (sp - 1.5) / 3) : mix(0.35, 0.235, sat((sp - 4.5) / 4.5)), going = on && sp > 0.35 && !this.sliding && !(firm && this.move < 0.01), tr = duty * stride; if (going) a.ph = (a.ph + sp * dt / stride) % 1; a.duty = duty;
    const T = this.t, tau = TAU, dirH = sp > 0.05 ? mul(hv, 1 / sp) : F.f, home = s => { const p = mad(this.pos, F.r, s * 0.115); return plan > 0.01 ? mad(mad(p, AR, (s < 0 ? N.lx : N.rx) * plan), AF, (s < 0 ? N.lz : N.rz) * plan) : p; }, onG0 = p => { const d = w.dir(b, p); return w.at(b, d, clamp(footing(w, b, d), altitude(b, this.pos) - 0.75, 1e9)); }, onG = p => { const q = onG0(p); return altitude(b, q) > altitude(b, this.pos) + 0.7 ? onG0(mix3(this.pos, p, 0.35)) : q; }; // a foot never lands inside a wall
    if (!a.feet) a.feet = [-1, 1].map(s => { const p = onG(home(s)); return { s, p, cur: p, from: p, sw: 0 }; });
    if (on && going && a.feet[0].fly && a.feet[0].tip) { const d = a.feet.map(q => dot(sub(q.tip, this.pos), dirH)), l = d[1] > d[0] ? 1 : 0; a.ph = (clamp(duty * (0.5 - d[l] / tr), 0, duty * 0.7) + (l ? 0.5 : 0)) % 1; }
    if (!on) for (const q of a.feet) { q.p = q.cur = q.from = home(q.s); q.sw = 0; q.fly = true; q.spin = null; }
    else for (const [j, q] of a.feet.entries()) {
      const h = home(q.s * mix(1, 0.62, a.run)); if (q.fly) { const l = q.tip && sub(q.tip, h), e = l ? len(l) : 9; q.p = q.cur = onG(e < 1 ? q.tip : h); q.fly = false; q.sw = 0; q.moved = true; }
      if (going) { const ph = (a.ph + j * 0.5) % 1; q.spin = null; if (q.up > ph || ph >= duty) q.up = q.up > ph ? 0 : q.up; else if (!q.up && q.sw === 0 && q.moved !== false && dot(sub(this.pos, q.p), dirH) > 0.56) q.up = Math.max(ph, 1e-3); /* the leg cannot follow any longer: off the ground, early */ const u0 = q.up || duty; if (ph < u0) { if (q.sw > 0 || q.moved === false) { q.p = onG(mad(h, dirH, tr * (0.5 - ph / duty))); q.sw = 0; q.moved = true; this.stepFoot = j; this.events.push('step'); } q.cur = q.p; q.st = ph / duty; const far = len(sub(q.p, h)); if (far > tr * 0.5 + 0.55) q.p = q.cur = onG(mad(h, dirH, tr * (0.5 - ph / duty))); } else { const s = (ph - u0) / (1 - u0); if (q.sw === 0) q.from = q.cur; q.sw = Math.max(s, 1e-4); q.moved = true; const left = (1 - ph) * stride, to = onG(mad(h, dirH, tr * 0.5 + left)), e = s * s * (3 - 2 * s); q.cur = mad(mix3(q.from, to, e), up, Math.sin(PI * Math.pow(s, 0.82)) * mix(0.1, 0.3, ss(1.5, 8, sp))); const fd = w.dir(b, q.cur), dig = Math.min(footing(w, b, fd), altitude(b, this.pos) + 0.9) + 0.03 - altitude(b, q.cur); if (dig > 0) q.cur = mad(q.cur, up, dig); q.st = 1; } }
      else { q.up = 0; this.shift(q, a.feet[1 - j], h, onG, firm, sp, hv, dt); }
    }
    // ---- pose. x turns lift the front, y turns left, z rolls left side down.
    const c = Math.cos(a.ph * tau), s = Math.sin(a.ph * tau), mv = a.move * (1 - a.air) * mix(1, a.go, V.sw), br = Math.sin(T * 1.55), run = a.run, idle = (1 - a.move) * G; P.reset();
    // The act first: the hips turn and tip, and the chest goes on where they stop.
    const O = this.sting(dt, F), whirl = X.spin && X.kind === 'sweep2' ? 1 : 0, twist = V.hy * body * (whirl ? 1 : 1 - 0.55 * a.go), side = (a.wring += clamp(1.12 * Math.sin(V.aim) - a.wring, -9 * dt, 9 * dt)), hipY = side * 0.45 * deep + twist, chestY = clamp(side * (1 - 0.45 * deep) + V.cy + (V.hy * body - twist) * 0.6 + (ride ? V.hy * 0.7 : 0), -1.05, 1.05), tip = (i, x, z, h) => { const ch = Math.cos(h), sh = Math.sin(h); P.turn(i, x * ch + z * sh, 0, z * ch - x * sh); };
    P.turn(HIPS, 0, hipY, 0); tip(HIPS, V.hp * deep, V.hr * deep, V.aim); tip(HIPS, O.p * 0.6, O.r * 0.6, 0); P.turn(CHEST, 0, chestY + O.y, 0); tip(CHEST, V.cp, V.cr, V.aim - hipY); tip(CHEST, O.p, O.r, -hipY);
    { const ch = Math.cos(V.aim), sh = Math.sin(V.aim), x = V.hx * deep, z = -V.hz * deep; P.move(HIPS, x * ch + z * sh + O.x * body, (V.hh * (1 - 0.35 * a.go) + O.h) * body, z * ch - x * sh + O.z * body); }
    const bob = mv * mix(0.032, 0.055, run) * Math.sin((a.ph * 2 + 0.5 - duty) * tau + 0.6), weight = idle * (1 - V.sw) * 0.018 * Math.sin(T * 0.42), fall = a.air * (1 - S) * (1 - J) * (1 - a.ride), rise = fall * sat((a.up + 1.5) / 5), drop = fall * sat(-a.up / 6);
    let lean = -G * clamp(a.lean * 0.026 + (a.lean > 5 ? (a.lean - 5) * 0.018 : 0), -0.15, 0.36) - J * clamp(0.08 + a.lean * 0.034, -0.2, 0.5) - fall * clamp(a.lean * 0.015, -0.1, 0.16) + a.slide * 0.34 - a.dip * -0.9 - a.ride * clamp(0.05 + this.speed * 0.014, 0, 0.26);
    const swimP = S * sat(sp / 1.8), sway = mv * c * mix(0.09, 0.2, run), base = idle * (1 - V.sw) * a.look[0] * 0.22;
    P.move(HIPS, weight + a.side * 0.12, bob + a.dip * 0.8 - mv * 0.035 - idle * 0.012 - a.slide * 0.2 + a.ride * 0.045 * Math.sin(T * 9) * sat(this.speed / 7), 0);
    P.turn(HIPS, lean + idle * 0.012 * br, sway * -0.6 + base, -a.side - J * a.side * 0.4 + idle * 0.015 * Math.sin(T * 0.42) + mv * s * 0.03); P.turn(CHEST, -0.03 * mv * run, sway * 1.25 * (1 - V.wa), 0); // the shoulders answer the hips
    // The head stays on what the traveller looks at. In a whole turn it lets go late and is there again first.
    a.chest = hipY + chestY; const eye = a.look[0] * (idle > 0.5 ? 0.78 : 1), away = clamp(wrap(eye - hipY - chestY - O.y), -1.25, 1.25) - eye; a.hd = mix(a.hd, away, k(27));
    P.turn(NECK, a.look[1] * (1 - 0.6 * swimP) - lean * 0.85 - (V.hp * deep + V.cp) * 0.7 + V.np + O.n + swimP * 0.75 + idle * 0.03 * Math.sin(T * 0.7), eye + a.hd + sway * mix(-0.65, 0.5, V.wa), a.side * 0.5 - (V.hr * deep + V.cr) * 0.5);
    const st = (a.stroke = (a.stroke + dt * mix(0.55, 1.15, swimP)) % 1000) * tau;
    for (const [j, z] of [[0, -1], [1, 1]]) {
      const A = ARM[j], w1 = (j ? 1 : -1) * c, sw = mv * w1 * mix(0.55, 1.02, run), q = st + j * PI;
      // walking and running arms swing against the legs; elbows fold as speed grows
      let x = sw + G * 0.06 + idle * 0.03 * Math.sin(T * 1.55 + j) - mv * run * 0.12, out = G * mix(0.1, 0.16, run) + idle * 0.02 * br, el = G * mix(0.22, mix(0.75, 1.5, run), a.move) + mv * Math.max(0, w1) * 0.35, tw = 0;
      x += rise * (0.55 + 0.25 * z) - drop * 0.1; out += rise * 0.35 + drop * (1.05 + 0.12 * Math.sin(T * 11 + j * 2)); el += rise * 0.7 + drop * 0.55; // jumping, falling
      x += J * (-0.35 - a.lean * 0.02); out += J * (0.5 + 0.05 * Math.sin(T * 7 + j)); el += J * 0.5; // jet
      x += a.slide * 0.5; out += a.slide * (j ? 1.05 : 0.7); el += a.slide * 0.4;
      const crawl = swimP, tread = S - swimP; x += crawl * (PI * 0.62 + 1.35 * Math.cos(q)) + tread * (0.75 + 0.12 * Math.sin(st)); out += crawl * (0.28 + 0.22 * Math.sin(q)) + tread * (0.75 + 0.35 * Math.sin(st * 1.5)); el += crawl * (0.35 + 0.65 * sat(Math.sin(q))) + tread * 0.75;
      x += a.ride * (0.72 + 0.05 * Math.sin(T * 9 + j)); out += a.ride * 0.1; el += a.ride * 0.62; tw += a.ride * z * 0.25;
      P.turn(A, 0, 0, z * out); P.turn(A, x, tw, 0); P.turn(A + 1, el, z * 0.12 * G, 0);
    }
    P.fk();
    // ---- legs: planted feet in the world, air poses in body space
    const air = Math.max(a.air, a.ride), tgt = [], fl = Math.sin(st * 3), yaw = p => { const ch = Math.cos(hipY), sh = Math.sin(hipY); return [p[0] * ch + p[2] * sh, p[1], p[2] * ch - p[0] * sh]; }; let need = 0; const yo = a.yo;
    for (const [j, q] of a.feet.entries()) {
      const z = q.s, g = this.local(q.cur, F); g[1] -= yo; const back = clamp(g[2] / 0.9, -0.5, 0.5); if (q.st < 1 && back > 0 && G > 0.5) g[1] += 0.17 * back * a.move; g[1] += 0.01 + V.ft * stance;
      let o = [z * 0.12, 0.1 + 0.05 * Math.sin(T * 5 + j * 2) * drop, 0.03]; o = mix3(o, j ? [0.11, 0.5, -0.24] : [-0.11, 0.2, 0.3], rise); o = mix3(o, [z * 0.17, 0.17, j ? -0.13 : 0.12], drop * 0.9);
      if (X.kind === 'burst') o = mix3(o, j ? [0.12, 0.3, 0.02] : [-0.1, 0.04, 0.24], fall * V.wa * 0.85);
      if (X.kind === 'dodge') { const r = [z * 0.1, 0, 0], e = fall * V.wa, lead = (z < 0 ? V.lx * X.dx + V.lz * X.dz : V.rx * X.dx + V.rz * X.dz) > 0, l = lead ? 0.6 : -0.42; r[0] += X.dx * l; r[2] -= X.dz * l; const ch = Math.cos(V.aim), sh = Math.sin(V.aim), gy = this.gAlt - altitude(b, this.pos) + (lead ? 0.03 : 0.12); o = mix3(o, [r[0] * ch + r[2] * sh, gy, r[2] * ch - r[0] * sh], e); } // the leading foot skims the ground
      else if (hipY) o = yaw(o);
      o = mix3(o, [z * 0.12, 0.16 + 0.03 * Math.sin(T * 6 + j * 3), 0.2 + 0.018 * a.lean + (j ? 0.07 : 0)], J); o = mix3(o, mix3([z * (0.16 + 0.07 * Math.sin(st + j * PI)), 0.2, 0.12 * Math.cos(st + j * PI)], [z * 0.09, 0.08, 0.05 + 0.15 * (j ? fl : -fl)], swimP), S); o = mix3(o, [z * 0.4, 0.42, -0.12], a.ride);
      const t = mix3(g, o, air); if (on) { t[0] = g[0]; t[2] = g[2]; } tgt.push(t); if (air < 0.6 && !(firm && q.sw > 0)) { const H = P.P[LEG[j]], m = 0.914, e2 = (H[0] - t[0]) ** 2 + (H[2] - t[2]) ** 2, dy = H[1] - t[1]; need = Math.max(need, e2 < m * m ? dy - Math.sqrt(m * m - e2) : dy * 0.3); }
    }
    a.hip += clamp(mix(a.hip, clamp(need, 0, 0.55), k(need > a.hip ? 34 : 10)) - a.hip, -4.5 * dt, 4.5 * dt); const sink = a.hip * (1 - air); if (sink > 1e-4) { P.move(HIPS, 0, -sink, 0); P.fk(); }
    if (V.wa > 0.002 || O.g > 0.002) this.arms(V, O, dt); else this.reachT = [];
    for (const j of [0, 1]) P.reach(LEG[j], LEG[j] + 1, TIP[j], tgt[j], a.ride > 0.5 ? [j ? 0.8 : -0.8, 0.25, -1] : yaw(KNEE[j]));
    a.tilt = S * (swimP * 1.16 + 0.1); a.G = F; if (!on) for (const [j, q] of a.feet.entries()) q.tip = this.joint(LEG[j], TIP[j]); this.hang(dt, sp); this.write();
  }
  // Standing feet. A foot stays where it is until the stance asks for another place, then steps there; the other one waits for it. In a whole turn the free foot swings round the planted one.
  shift(q, o, h, onG, firm, sp, hv, dt) {
    const up = this.up, X = this.x; q.moved = false; q.st = 0.5; if (this.sliding) { q.p = q.cur = onG(mad(h, this.f, q.s * 0.2)); q.sw = 0; return; } const to = firm && sp > 0.3 ? mad(h, hv, Math.min(1 / 13, 0.36 / sp)) : h; // a push dies out within a thirteenth of its speed: step to where the body will be, but no further than the leg reaches
    if (X.spin === 1 && firm && X.t > 0.03 && q.s === X.side) { X.spin = 2; q.from = q.cur; q.sw = 1e-3; q.spin = { c: o.p }; }
    if (q.sw > 0) {
      const s = q.sw = Math.min(1, q.sw + dt * (q.spin ? 1 / 0.34 : firm ? 6.4 + sp * 0.35 : 3.8)); if (s >= 1) { q.p = q.cur = onG(to); q.sw = 0; q.spin = null; if (firm) this.events.push('step'); return; } const e = s * s * (3 - 2 * s), goal = onG(to);
      if (q.spin) { const c = q.spin.c, y0 = dot(sub(q.from, c), up), y1 = dot(sub(goal, c), up), v0 = mad(sub(q.from, c), up, -y0), v1 = mad(sub(goal, c), up, -y1), l0 = len(v0), l1 = len(v1); if (l0 > 0.02 && l1 > 0.02) { const an = (Math.atan2(dot(cross(v0, v1), up), dot(v0, v1)) - X.side * TAU) * mix(s, e, 0.5); q.cur = mad(mad(c, rotAxis(mul(v0, 1 / l0), up, an), mix(l0, l1, e) * (1 + 0.12 * Math.sin(PI * s))), up, mix(y0, y1, e) + 0.17 * Math.sin(PI * s)); return; } }
      q.cur = mad(mix3(q.from, goal, e), up, Math.sin(PI * s) * (firm ? 0.1 : 0.08)); return;
    }
    const d = sub(q.p, to), err = len(mad(d, up, -dot(d, up))), g = sub(q.p, this.pos), gone = len(mad(g, up, -dot(g, up))), wait = o.sw > 0 && o.sw < (firm ? 0.62 : 0.9) && !(sp > 2 && (gone > 0.66 || (err > 0.4 && o.sw > 0.12))); if (err > (firm ? 0.13 : sp > 0.2 ? 0.1 : 0.17) && !wait && !(X.spin && q.s === -X.side && X.t < 0.45 && err < 0.45)) { q.from = q.cur; q.sw = 1e-3; } else q.cur = q.p;
  }
  // A blow: the body gives way from where it came, folds a little, and finds itself again.
  sting(dt, F) {
    const o = (this.so ||= { x: 0, z: 0, h: 0, p: 0, r: 0, y: 0, n: 0, g: 0, s: [0, 0] }), q = this.sore; if (!q) { for (const k in o) if (k !== 's') o[k] = 0; return o; } q.t += dt; if (q.t > 0.7) { this.sore = null; return this.sting(0, F); }
    const e = q.pw * (q.t < 0.06 ? ss(0, 0.06, q.t) : Math.exp(-(q.t - 0.06) * 7.5) * Math.cos((q.t - 0.06) * 6.5)) * (1 - ss(0.5, 0.7, q.t)), l = q.pw * ss(0, 0.1, q.t) * (1 - ss(0.22, 0.65, q.t)), x = dot(q.dir, F.r), z = dot(q.dir, F.f); o.x = -0.13 * x * e; o.z = 0.15 * z * e; o.h = -0.1 * l; o.p = 0.26 * z * e - 0.1 * l; o.r = 0.3 * x * e; o.y = -0.45 * x * clamp(z + 0.3, -1, 1) * e; o.n = -0.32 * l - 0.12 * z * e; o.g = 0.85 * l; o.s[0] = x; o.s[1] = z; return o;
  }
  // The arms of an act: each palm goes to its place on the circle round the chest, and the elbow finds its own way.
  arms(V, O, dt) {
    const P = this.pose, C = P.point(CHEST, [0, 1.4, 0]), RC = P.R[CHEST], G = (this.sides ||= []), turned = this.a.chest, put = (j, an, h, r, e, w) => {
      if (w < 0.002) return; const u = ARM[j], z = j ? 1 : -1; an = clamp(wrap(an + turned - z * 0.8), -1.95, 1.95); if (this.reachT[j] !== undefined) an = this.reachT[j] + clamp(an - this.reachT[j], -19 * dt, 19 * dt); this.reachT[j] = an; an += z * 0.8 - turned; const A = P.P[u], ra = BONES[u].at, rb = BONES[u + 1].at, up = sub(rb, ra), fo = sub(PALM[j], rb), a = len(up), b = len(fo), L = a + b; let d = sub([C[0] + Math.sin(an) * r, C[1] + h - 1.4, C[2] - Math.cos(an) * r], A), D = len(d); d = mul(d, 1 / (D || 1)); let x = Math.max(D / L, 0.34); if (x > 0.82) x = 0.82 + 0.165 * (1 - Math.exp(-(x - 0.82) / 0.165)); D = x * L;
      const pole = mv(RC, [z * mix(0.4, 1, e), mix(-0.9, -0.25, e), 0.35]); let pl = mad(pole, d, -dot(pole, d)); pl = mad(pl, mv(RC, [0, 0, 1]), 0.4 * (1 - ss(0.1, 0.6, len(pl)))); pl = norm(mad(pl, d, -dot(pl, d))); const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca), kn = add(mul(d, a * ca), mul(pl, a * sa)), n1 = norm(kn), n2 = norm(sub(mul(d, D), kn)), hinge = cross(pl, d);
      const Ru = mm(basis(n1, hinge), flip(basis(norm(up), [1, 0, 0]))), Rf = mm(basis(n2, hinge), flip(basis(norm(fo), [1, 0, 0]))), U = between(P.R[u], Ru, w, G, j), f = between(mm(flip(P.R[u]), P.R[u + 1]), mm(flip(Ru), Rf), w, G, j + 2); P.R[u] = U; P.R[u + 1] = mm(U, f); P.P[u + 1] = add(A, mv(U, up));
    }; const w = sat(V.wa) * (1 - 0.6 * this.a.swim);
    put(0, V.la - V.aim, V.lh, V.lr, V.le, w); put(1, V.ra - V.aim, V.rh, V.rr, V.re, w); if (O.g > 0.002) { const s = Math.atan2(O.s[0], Math.max(O.s[1], 0.25)); put(0, s * 0.6 - 0.42, 1.36, 0.36, 0.5, O.g * (1 - 0.5 * w)); put(1, s * 0.6 + 0.42, 1.44, 0.34, 0.5, O.g * (1 - 0.5 * w)); }
  }
  // Scarf and coat tails: weights on short lines that hang from the moving body, dragged by the air and kept off back and legs.
  hang(dt, sp) {
    const P = this.pose, { F, p } = this.stand(), o = sub(p, this.pos), up = this.up, S = this.a.swim, g = gravity(this.body) * (1 - 0.9 * S), out = q => add(o, add(add(mul(F.r, q[0]), mul(F.u, q[1])), mul(F.f, -q[2]))), way = v => add(add(mul(F.r, v[0]), mul(F.u, v[1])), mul(F.f, -v[2])), inn = v => [dot(v, F.r), dot(v, F.u), -dot(v, F.f)], C = this.cloth, fresh = !C || len(sub(this.pos, C.at)) > 6 + sp * 0.3, W = fresh ? (this.cloth = { at: this.pos, L: CLOTH.map(() => ({})) }) : C, move = sub(this.pos, W.at); W.at = this.pos; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, T = this.t, air = this.body.atm ? 1 : 0.12, gust = mul(anyPerp(up), air * (this.body.wind || 0) * (1.2 + Math.sin(T * 0.7) + 0.6 * Math.sin(T * 1.9)));
    const legs = LEG.map(l => { const d = tmv(P.R[HIPS], mul([P.R[l][3], P.R[l][4], P.R[l][5]], -1)), e = tmv(P.R[HIPS], mul([P.R[l + 1][3], P.R[l + 1][4], P.R[l + 1][5]], -1)); return [Math.atan2(d[2], Math.max(-d[1], 0.05)), Math.atan2(e[2], Math.max(-e[1], 0.05))]; });
    for (const [i, [bone, L, drag]] of CLOTH.entries()) {
      const q = W.L[i], par = BONES[bone].parent, base = i ? HIPS : CHEST; P.place(bone); const at = out(P.P[bone]), rest = way(mv(P.R[par], [0, -1, 0])); if (!q.x) { q.at = at; q.x = mad(at, rest, L); q.v = [...this.vel]; } const a0 = q.at, s0 = i === 0 ? 14 : 10, c = drag * (0.25 + 0.75 * air) * (1 + 2 * S);
      for (let k = 1; k <= n && dt > 0; k++) {
        const H = mix3(a0, at, k / n), x0 = mad(q.x, move, -1 / n), fl = (1.5 + sp * 1.1) * air; q.v = mul(add(q.v, mul(add(add(mul(up, -g), mul(sub(mad(H, rest, L), x0), s0 + 60 * S)), add(mul(gust, c * 0.5), mul(F.r, fl * Math.sin(T * (7 + sp * 0.8) + i * 1.9 + k * 0.1)))), h)), Math.exp(-c * h)); let e = sub(mad(x0, q.v, h), H);
        // keep it off the body
        let l = tmv(P.R[base], inn(norm(e))); if (i) { const s = i > 2 ? 1 : 0, t = Math.max(0.02, i % 2 ? legs[s][0] + 0.04 : Math.max(legs[s][0] * 0.8, legs[s][1] * 0.45)); if (Math.atan2(l[2], -l[1]) < t && l[1] < 0.2) { const r = Math.hypot(l[1], l[2]); l = [l[0], -r * Math.cos(t), r * Math.sin(t)]; } l[1] = Math.min(l[1], -0.3); l[0] = clamp(l[0], s ? -0.35 : -0.85, s ? 0.85 : 0.35); } else { l[2] = Math.max(l[2], -0.12); l[1] = Math.min(l[1], 0.3); l[0] = clamp(l[0], -0.8, 0.25); }
        e = mul(way(mv(P.R[base], norm(l))), L); const x1 = add(H, e); q.v = mul(sub(x1, x0), 1 / h); q.v = len(q.v) > 45 ? mul(q.v, 45 / len(q.v)) : q.v; q.x = x1;
      }
      q.at = at; P.aim(bone, [0, -1, 0], inn(norm(sub(q.x, at))));
    }
  }
  write() {
    const P = this.pose, B = this.bones, hide = this.hideHead ? 0.001 : 1; for (let i = 0; i < 16; i++) { const R = P.R[i], q = P.P[i], a = P.b[i].at, s = i === NECK || i === 11 ? hide : 1, o = (i + 15) % 16 * 16; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) B[o + c * 4 + r] = R[c * 3 + r] * s; for (let r = 0; r < 3; r++) B[o + 12 + r] = q[r] - s * (R[r] * a[0] + R[3 + r] * a[1] + R[6 + r] * a[2]); }
  }
  // The point between the palms, in the world: where gathered light belongs.
  focus() { return mul(add(this.joint(3, PALM[0]), this.joint(5, PALM[1])), 0.5); }
  // Frame and foot point the mesh is drawn with. Swimming tips the whole body forward about the chest.
  stand() {
    const up = this.up, F = frame(level(this.f, up, this.head), up), t = this.a.tilt || 0; let p = mad(this.pos, up, this.a.yo); if (this.riding) { const u = this.a.seat || up; return { F: frame(F.f, u), p: mad(mad(this.pos, up, 0.86), u, -0.86) }; } // the hips stay on the saddle while the body leans with it
    if (t < 0.01) return { F, p };
    const H = { r: F.r, u: rotAxis(F.u, F.r, -t), f: rotAxis(F.f, F.r, -t) }, c = mad(p, F.u, 1.2 + 0.03 * Math.sin(this.t * 1.7)); return { F: H, p: mad(mad(c, H.u, -1.2), F.u, 0.06 * sat(t)) };
  }
  // A point given in the mesh's own rest coordinates, riding on a mesh bone, in the world.
  joint(i, at) { const { F, p } = this.stand(), q = this.pose.point((i + 1) % 16, at); return mad(mad(mad(p, F.r, q[0]), F.u, q[1]), F.f, -q[2]); }

  draw(dt) {
    const R = this.R, b = this.body; if (!R || !R.bodies || !b) return; if (!this.model) { if (!R.g || !R.g.model) return this.effects(dt); this.model = R.g.model(belted(this.mesh || (Props.explorerMesh || Base.explorerMesh)())); }
    if (this.riding) this.sit(); const { F, p } = this.stand(), first = this.c.k < 0.12; if (first !== !!this.hideHead) { this.hideHead = first; this.write(); }
    if (!(this.c.k >= 0.12 && this.c.d * this.c.k < 0.7)) R.bodies.push({ m: this.model, f: F, p, s: 1, bones: this.bones, glow: this.a.lamp, att: this.speed > 0.6 && !this.still ? 1 : 0, tint: this.hot > 0.05 ? [1 + this.hot, 1 - 0.2 * this.hot, 1 - 0.4 * this.hot, 0.6 * this.hot] : undefined }); this.effects(dt);
  }
  effects() {
    const R = this.R, w = this.world, up = this.up, J = this.a.jet; if (!R.beams || !R.lights) return;
    if (J > 0.03 && this.mode !== 'swim') { const D = this.stand().F, dn = norm(add(mul(D.u, -1), mul(D.f, -0.35))); let mid = null; for (const [j, n] of NOZZLE.entries()) { const a = this.joint(0, n), fl = 0.85 + 0.15 * Math.sin(this.t * 61 + j * 2.1), L = (0.75 + 0.2 * Math.sin(this.t * 43 + j)) * J; mid = a; R.beams.push({ a, b: mad(a, dn, L), w: [0.065, 0.13], c: [0.45, 0.85, 1, 7 * J * fl], m: 1 }); R.beams.push({ a, b: mad(a, dn, L * 0.42), w: [0.04, 0.03], c: [1, 0.95, 0.85, 9 * J * fl], m: 1 }); } R.lights.push({ p: mad(mid, dn, 0.4), r: 13, c: [2.2 * J, 4.2 * J, 5.4 * J] }); }
    // the flames won so far: small lights along the upper edge of the pack
    this.beads.forEach((q, i) => { if (!q) return; const x = (i - 3) * 0.024, a = this.joint(0, [x, 1.462 - 1.2 * x * x, 0.285]), fl = 0.9 + 0.1 * Math.sin(this.t * 1.7 + i * 2.1); R.beams.push({ a: mad(a, up, -0.009), b: mad(a, up, 0.01), w: [0.013, 0.013], c: [q[0] ** 3, q[1] ** 3, q[2] ** 3, 4.5 * fl], m: 1 }); });
    const sun = w.sun && w.s0 ? w.sun() : null, night = sun ? ss(0.05, -0.16, dot(up, sun)) : 0; if (night > 0.02 && this.mode !== 'ride') { const p = mad(mad(this.pos, up, 2.5), this.f, 0.5), n = night * Math.min(1, this.a.lamp); R.lights.push({ p, r: 16, c: [2.3 * n, 1.7 * n, 1.02 * n] }); }
  }

  // ---------- the camera ----------
  camera(cam, dt) {
    if (!cam || !this.body) return; dt = frameTime(dt); const w = this.world, b = this.body, c = this.c, a = this.a; if (this.riding) { this.sit(); this.trunks(b, dt); /* in the saddle too, or the camera would still mind the trees where you got on */ } const up = this.up, size = this.riding ? bulk(this.riding) : 0, big = c.big = Math.abs(c.big - size) < 0.01 ? size : mix(c.big, size, damp(2.6, dt)); this.aim();
    c.k = mix(c.k, this.third ? 1 : 0, damp(9, dt)); if (Math.abs(c.k - (this.third ? 1 : 0)) < 0.004) c.k = this.third ? 1 : 0;
    // The pivot trails a little behind the body, as if on a spring.
    const e = Math.exp(-13 * dt), rel = this.vel; c.lag = c.lag.map((v, i) => v * e + rel[i] * (1 - e) / 13); const cap = len(c.lag); if (cap > 1.1) c.lag = mul(c.lag, 1.1 / cap); c.dip = mix(c.dip, a.dip * 0.55, damp(20, dt)); c.yo = a.yo + c.dip; // the bumps are taken out in the same frame they come in
    c.fov = mix(c.fov, 1.05 + 0.07 * a.run + 0.1 * a.jet * sat(this.speed / 10), damp(3.5, dt)); const swim = this.a.swim, rk = a.ride * ss(0, 1, c.k); let V = this.view; // on a mount the eye stands a little to the right and above, and looks across its back
    if (rk > 0.001) { const o = this.riding ? (c.ang = OVER[this.riding.sp?.def?.id] || SIDE) : c.ang || SIDE; V = rotAxis(V, up, o[0] * rk); const r = norm(cross(V, up)), v = rotAxis(V, r, -o[1] * rk); if (dot(v, up) > -0.96) V = v; } const F = frame(V, up);
    // The rider sits on the animal's back, but the camera takes only the slow part of its bouncing.
    let at = this.pos; const M = this.riding; if (M && finite(M.pos)) { const r = sub(this.pos, M.pos); c.seat = c.seat && c.on === M && len(sub(c.seat, r)) < 6 ? mix3(c.seat, r, damp(6, dt)) : r; c.on = M; at = add(M.pos, c.seat); } else c.on = null; c.hop = mul(c.hop, Math.exp(-4.5 * dt)); if (len(c.hop) > 1e-3) at = add(at, c.hop);
    const bobA = (1 - c.k) * (this.grounded ? a.move : 0) * (1 - 0.3 * a.run), eye = mad(mad(at, up, mix(HEAD, 1.55, swim) + c.yo + (this.riding ? 0 : -a.hip * 0.6) + bobA * 0.028 * Math.sin((a.ph * 2 + 0.2) * TAU)), this.f, 0.13 * (1 - c.k)), first = mad(eye, F.r, bobA * 0.014 * Math.sin(a.ph * TAU));
    let p = first; if (c.k > 0) {
      const seen = 1.7 + big * 1.08 * (c.ang?.[3] ?? 1), top = mix(1.66 + c.yo - 0.25 * swim, 0.86 - 0.1 * big, rk); let piv = sub(mad(mad(at, up, top), F.r, mix(0.42, 0.05 * seen, rk)), c.lag), want = mix(3.9 + 0.7 * a.run + 1.3 * a.jet + 0.6 * swim, seen * (1 + 0.1 * sat(this.speed / 16)), rk), back = norm(mad(mul(V, -1), up, 0.05)); if (rk > 0.001 && c.ang && c.ang[2]) back = rotAxis(back, up, c.ang[2] * rk);
      let free = want; const gap = q => { const d = w.dir(b, q); return altitude(b, q) - lid(w, b, d); }; let g0 = gap(piv); if (g0 < -0.8) { piv = mad(at, up, top); g0 = gap(piv); } if (g0 < 0.6) { piv = mad(piv, up, 0.6 - g0); g0 = 0.6; } for (let i = 1; i <= 12; i++) { const s = want * i / 12, g = gap(mad(piv, back, s)); if (g < 0.32) { const t = g0 > 0.32 ? (g0 - 0.32) / Math.max(1e-4, g0 - g) : 0; free = Math.min(free, want * (i - 1 + t) / 12); break; } free = Math.min(free, mix(s, want, ss(0.32, 0.8, g))); g0 = g; }
      for (const s of this.near) { if (s.h < 20) continue; const q = sub(s.p, piv), fb = mad(back, up, -dot(back, up)), fl2 = len(fb); if (fl2 < 0.2) continue; const x = dot(q, fb) / fl2, off = len(mad(mad(q, up, -dot(q, up)), fb, -x / fl2)); if (x > 0.6 && off < s.r + 0.7) free = Math.min(free, mix(want, Math.max(1.1, (x - s.r - 0.2) / fl2), ss(s.r + 0.7, s.r + 0.1, off))); } // it begins to come closer before the trunk is in the way
      free = Math.max(free, 0.95); { const x = c.d - free, r = mix(5, 24, sat(x / 0.8)), v = c.dv + r * x, z = Math.exp(-r * dt); c.d = Math.max(0.8, free + (x + v * dt) * z); c.dv = (c.dv - r * v * dt) * z; } let q = mad(piv, back, c.d * mix(0.25, 1, c.k)); for (let i = 0; i < 6 && gap(q) < -0.8; i++) { c.d *= 0.72; q = mad(piv, back, c.d * mix(0.25, 1, c.k)); } // never lifted onto a cliff: it comes closer instead
      p = mix3(first, q, ss(0, 1, c.k));
    }
    const d = w.dir(b, p), lo = lid(w, b, d) + (c.k > 0.5 ? 0.3 : 0.16), h = altitude(b, p); if (h < lo) p = mad(p, d, lo - h);
    cam.pos = [p[0], p[1], p[2]]; cam.f = F; cam.fov = c.fov; // always a new array: the renderer keeps last frame's
  }
}
