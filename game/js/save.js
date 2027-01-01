import { known } from './flames/index.js';
// Progress lives in this browser only. Everything is wrapped: storage may be missing or refuse.
const KEY = 'farlantern-1';
export const fresh = () => ({ v: 1, seed: 1, light: 40, lit: {}, seen: {}, friends: {}, pals: [], landed: {}, visited: { 1: 1 }, place: null, t: null, played: 0, taught: {}, flames: [], order: [], ended: false, goal: '' });
export const DEFAULTS = { quality: 'auto', master: 0.8, music: 0.7, effects: 0.8, sensitivity: 1, invert: false, fov: 62, third: true, hints: true, danger: 'full', saver: 'off' };
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const obj = x => x && typeof x === 'object' && !Array.isArray(x), num = (x, d) => (Number.isFinite(x) ? x : d);
// Accept only what makes sense, so an old or damaged save can never stop the game from starting.
export function tidy(s) { const d = fresh(); if (!obj(s) || s.v !== 1) return null; for (const k of ['lit', 'seen', 'friends', 'landed', 'visited', 'taught']) if (obj(s[k])) d[k] = s[k]; d.seed = Math.max(1, Math.floor(num(s.seed, 1))); d.light = Math.min(300, Math.max(0, num(s.light, 40))); d.played = num(s.played, 0); d.t = Number.isFinite(s.t) ? s.t : null; const v3 = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite), p = s.place; if (Array.isArray(s.pals)) d.pals = s.pals.filter(f => obj(f) && f.key && f.sp && v3(f.pos)).slice(-200); d.flames = known(s.flames); d.ended = s.ended === true; if (typeof s.goal === 'string' && s.goal.length < 80) d.goal = s.goal; { /* lanterns in the order they were lit; for older saves world by world */ const L = Object.keys(d.lit).filter(k => d.lit[k]), O = Array.isArray(s.order) ? [...new Set(s.order)].filter(k => typeof k === 'string' && d.lit[k]) : []; d.order = [...O, ...L.filter(k => !O.includes(k)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))]; } if (obj(p) && Number.isInteger(p.body) && v3(p.d) && v3(p.f)) d.place = p; return d; }
export const load = () => { const hot = globalThis.claude?.hot?.data?.farlantern; return tidy(hot) || tidy(read(KEY)); };
export const store = s => write(KEY, s);
export const loadSettings = () => { const s = read(KEY + '-settings'), d = { ...DEFAULTS }; if (obj(s)) for (const k in d) if (typeof s[k] === typeof d[k]) d[k] = s[k]; return d; };
export const storeSettings = s => write(KEY + '-settings', s);
