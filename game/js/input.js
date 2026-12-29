import { clamp } from './math.js';
// Keyboard and mouse, turned into the one input object every controller reads.
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = new Set(); this.hit = new Set(); this.dx = this.dy = 0; this.wheel = 0; this.btn = new Set(); this.sens = 1; this.invert = false; this.onKey = null; this.onLock = null; this.enabled = false; this.soft = [0, 0]; this.most = 160; this.fresh = false;
    addEventListener('keydown', e => { if (this.onKey && this.onKey(e)) { e.preventDefault(); return; } if (!this.enabled || e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey) return; if (/^(Space|Tab|Arrow|Control|Alt)/.test(e.code)) e.preventDefault(); if (!e.repeat) this.hit.add(e.code); this.down.add(e.code); });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => this.clear());
    addEventListener('mousemove', e => { if (!this.enabled) return; if (this.locked || this.btn.has(0) || this.btn.has(2)) { const x = e.movementX || 0, y = e.movementY || 0; if (this.fresh) { this.fresh = false; if (Math.abs(x) + Math.abs(y) > 40) return; } /* the first report after locking can be the jump to the middle */ this.dx += clamp(x, -this.most, this.most); this.dy += clamp(y, -this.most, this.most); } });
    canvas.addEventListener('mousedown', e => { if (!this.enabled) return; if (!this.locked) this.lock(); this.btn.add(e.button); this.hit.add('Mouse' + e.button); }); addEventListener('mouseup', e => this.btn.delete(e.button)); canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const on = this.locked; this.dx = this.dy = 0; this.fresh = on; if (!on) this.clear(); this.onLock && this.onLock(on); });
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  // Only ever called from a click or key press. Refusal is fine: dragging with the mouse still looks around.
  lock() { try { const p = this.canvas.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch { /* not allowed here */ } }
  unlock() { try { if (this.locked) document.exitPointerLock(); } catch { /* fine */ } }
  clear() { this.down.clear(); this.btn.clear(); this.hit.clear(); this.dx = this.dy = 0; this.soft = [0, 0]; }
  is(...k) { return k.some(c => this.down.has(c)); }
  pressed(...k) { return k.some(c => this.hit.has(c)); }
  // Arrow keys turn at a steady rate per second, whatever the frame rate, and reach it within a twentieth of a second.
  read(dt = 1 / 60) {
    const k = 0.0021 * this.sens, ax = (p, n) => (this.is(...p) ? 1 : 0) - (this.is(...n) ? 1 : 0), T = Math.min(dt, 0.1), e = Math.exp(-24 * T), ease = (n, to) => { const d = this.soft[n] - to; this.soft[n] = to + d * e; return to * T + d * (1 - e) / 24; }, kx = ease(0, ax(['ArrowRight'], ['ArrowLeft'])) * 1.68, ky = ease(1, ax(['ArrowUp'], ['ArrowDown'])) * 1.32;
    const o = { move: [ax(['KeyD'], ['KeyA']), ax(['KeyW'], ['KeyS'])], look: [this.dx * k + kx, (this.invert ? 1 : -1) * this.dy * k + ky], up: this.is('Space') ? 1 : 0, down: this.is('KeyC', 'ControlLeft') ? 1 : 0, roll: ax(['KeyE'], ['KeyQ']), run: this.is('ShiftLeft', 'ShiftRight'), jump: this.pressed('Space'), boost: this.is('ShiftLeft', 'ShiftRight'), pulse: this.is('KeyR'), brake: this.is('KeyB') };
    this.dx = this.dy = 0; this.most = Math.max(160, 9600 * Math.min(dt, 0.1)); return o; // the browser sends one report per frame, so a slow frame may bring a longer one
  }
  end() { this.hit.clear(); this.wheel = 0; }
}
export const NO_INPUT = () => ({ move: [0, 0], look: [0, 0], up: 0, down: 0, roll: 0, run: false, jump: false, boost: false, pulse: false, brake: false });
