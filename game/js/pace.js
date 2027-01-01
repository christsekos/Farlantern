// Keeps the game smooth by following the speed it really runs at, not the name of the graphics chip.
// On Auto it gives up shadows, clouds, grass and distance first, one level at a time, and only at the very end, below 30 frames a second, a little sharpness, which comes back first. With a level chosen by hand, that level stays.
export const LEVELS = ['high', 'medium', 'low', 'lowest'];
const SOFT = [0.86, 0.74]; // never softer than this
export class Pace {
  constructor() { this.ft = 16; this.best = 99; this.choose('high', true); }
  // cap: the time of one frame (ms) when the battery saver holds the rate, else 0
  choose(level, auto, cap = 0) {
    const from = auto ? Math.max(0, LEVELS.indexOf(level), cap ? 1 : 0) : 0; this.cap = cap; this.auto = !!auto; this.list = auto ? [...LEVELS.slice(from).map(l => [l, 1]), ...SOFT.map(d => ['lowest', d])] : [[level, 1], ...SOFT.map(d => [level, d])];
    this.full = this.list.length - 1 - SOFT.length; this.i = 0; this.slow = this.fast = this.wait = this.hold = 0; this.back = 12; this.rose = 99; this.run = null; this.was = null; this.time = 0;
  }
  get level() { return this.list[this.i][0]; }
  get dyn() { return this.list[this.i][1]; }
  // The charger was plugged in or pulled out: what was learned about the speed no longer holds.
  power(on) { this.back = on ? 3 : 12; this.hold = 0; this.run = this.was = null; this.slow = this.fast = 0; }
  go(i) { this.was = { i: this.i, ft: this.ft }; this.i = i; this.wait = 2.5; this.slow = this.fast = 0; }
  // One frame that took ms. True when level or sharpness changed.
  step(dt, ms) {
    if (!(ms >= 0) || !(dt >= 0)) return false; this.ft += (Math.min(ms, 120) - this.ft) * (1 - Math.exp(-dt / 0.35)); this.best = Math.min(this.best + dt * 0.05, this.ft); this.rose += dt; this.hold = Math.max(0, this.hold - dt); const end = this.i >= this.full, soft = this.i > this.full, bad = this.cap ? this.cap * 1.2 : end ? 34 : 23, good = this.cap ? this.cap * 1.07 : soft ? 24 : this.best < 15 ? 14.6 : 17.4, last = this.list.length - 1;
    if (this.wait > 0) { if ((this.wait -= dt) > 0) return false; const w = this.was; this.was = null;
      if (w && this.ft > bad && w.i < this.i) {
        if (this.i > this.full) { if (this.ft > w.ft * 0.92) { this.i = w.i; this.hold = 60; return true; } } // a softer picture has to buy speed
        else if (this.i === this.full && this.run && this.run.i < this.i && this.ft > this.run.ft * 0.9) { this.i = this.run.i; this.run = null; this.hold = 120; return true; } } // the picture was not what made it slow
    }
    if (this.ft > bad) { this.slow += dt; this.fast = 0; } else { this.slow = Math.max(0, this.slow - dt); this.fast = this.ft < good ? this.fast + dt : 0; if (this.slow === 0) this.run = null; }
    if (this.slow > 2 && this.i < last && !this.hold) {
      this.back = this.rose < 25 ? Math.min(300, this.back * 2.5) : 12; if (!this.run) this.run = { i: this.i, ft: this.ft }; this.go(this.i < this.full ? Math.min(this.full, this.i + (this.ft > bad * 1.8 ? 2 : 1)) : this.i + 1); return true;
    }
    if (this.fast > this.back && this.i > 0) { this.go(this.i - 1); this.rose = 0; return true; }
    return false;
  }
}
// Is the machine on battery? Calls f(true/false) at once and on every change; never where the browser does not say.
export async function battery(f) { try { const b = await globalThis.navigator?.getBattery?.(); if (!b) return; const say = () => f(!b.charging && b.dischargingTime !== undefined); say(); b.addEventListener('chargingchange', say); } catch { /* not told */ } }
