// Short lessons at the bottom of the screen. Each one waits for the moment it is needed, one at a time, and never comes back once it is understood.
import { dist } from './math.js';
import { wardenOf } from './wardens/index.js';
import { FLAMES } from './flames/index.js';

const HOLD = 3.2; // seconds a lesson stays at least, so that it can be read
const LOW = 30, REKINDLE = 40, WARP = 100;

// An entry: {id, text, on: is this the moment, done: understood already, long: seconds on screen after which it counts as read, now: may push another aside, brief: goes as soon as its moment is over}.
// The most important comes first. `taught` belongs to the saved game.
export class Tips {
  constructor() { this.now = null; this.t = 0; this.seen = {}; }
  step(dt, list, taught) {
    let next = null; for (const q of list) { if (taught[q.id]) continue; if (q.done || q.long && (this.seen[q.id] || 0) >= q.long) { taught[q.id] = 1; continue; } if (q.on && !next) next = q; }
    const c = this.now && list.find(q => q.id === this.now); this.t += dt; // a lesson from another list (a fight began or ended) goes at once
    if (c && !taught[c.id] && (c.on || !c.brief && this.t < HOLD) && !(next && next !== c && (next.now || !c.on || this.t >= HOLD) && list.indexOf(next) < list.indexOf(c))) next = c;
    if (!next) { this.now = null; return null; } if (next.id !== this.now) { this.now = next.id; this.t = 0; } this.seen[next.id] = (this.seen[next.id] || 0) + dt; return next.text;
  }
}

// During a fight. A is the Action, T what has been learned.
export function fightTips(A, T) {
  const S = A.hold, m = A.me; if (!S) return A.flame ? [{ id: 'tip.flame', text: 'Run to the lantern: the flame fades, and every blow costs some of it', on: true, long: 7 }] : [];
  const w = S.warden && S.warden.state !== 'burn' && S.warden.state !== 'flee' ? S.warden : null, away = w && wardenOf(w.look).away?.(w), foes = A.list.some(e => e.state !== 'burn' && e.state !== 'flee' && e.kind !== 'warden'), last = S.i === S.n - 1, far = dist(m.pos, S.L.p) > 50;
  return [
    { id: 'tip.far', text: 'Go back to the lantern: its flame shrinks while you are away', on: far, now: true, brief: true },
    { id: 'tip.low', text: 'Your light is your life. Hold [Click] near the lantern, then let go, to win some back', on: m.light < 20 && !far, long: 14, now: true },
    { id: 'tip.open', text: 'Now! Strike it while it rests', on: !!w && !away && (w.state === 'rest' || w.state === 'stun'), done: (T.open || 0) >= 3, now: true, brief: true },
    { id: 'tip.guard', text: 'Its shell turns most blows. Wait for its attack, then strike while it rests', on: !!w && w.state !== 'rest' && w.state !== 'stun', done: (T.open || 0) >= 3, long: 16 },
    { id: 'sweep', text: '[Click] to sweep your light through them', on: foes && S.i >= 0 },
    { id: 'tip.stay', text: 'Stay close to the lantern. Its flame grows by itself while you guard it', on: !foes && !w && !far, long: 5 },
    { id: 'gather', text: 'Hold [Click] to gather light, then let go to send a wave', on: S.i > 0 && foes },
    { id: 'turn', text: '[Right click] just before a blow lands turns it back', on: S.i > 0 && foes, long: 14 },
    { id: 'tip.slip', text: 'C slips you aside. No blow can touch you while you do it', on: S.i > 0 && (foes || !!w), done: !!T.slip, long: 10 },
    { id: 'tip.last', text: 'The flame is ready. Burn away the last of the dark', on: last && !w && S.k >= 1 && foes, long: 6 }
  ];
}

// The rest of the time. o: {mode, clock, light, speed, jet, night, alt, shipAlt, pulse, awake, ever (lanterns lit so far), litHere, lamp (metres to the nearest lit lantern), dark (metres to the nearest dark one), last (only one is dark), visited, fallen, gas (over a giant without ground), port (name of the nearest world to land on), goal (a place is chosen), near (the ship is close to it), far (it is a long flight away)}
export function roamTips(o, T) {
  const foot = o.mode === 'foot', out = o.mode !== 'ship', ship = !out;
  return [
    { id: 'tip.fell', text: 'You fall when your light runs out. The lanterns you lit stay lit, so try again', on: out && o.fallen, long: 7 },
    { id: 'tip.rest', text: 'Beside a lit lantern your light comes back by itself', on: out && o.light < REKINDLE && o.lamp < 40, long: 6 },
    { id: 'tip.low2', text: o.litHere ? 'Your light is low. Rest beside a lit lantern, or take crystals' : 'Your light is low. Take crystals, or scan new life with Q', on: out && o.light < LOW && !(o.lamp < 40), long: 12 },
    { id: 'tip.guarded', text: 'A warden guards the last lantern of a world. Come with plenty of light', on: out && o.last && o.dark < 150, long: 8 },
    { id: 'walk', text: 'W A S D to walk, mouse to look around', on: foot, done: foot && o.speed > 1 && o.clock > 8 },
    { id: 'tip.draw', text: 'Hold [Click] near a lit lantern, then let go: each time you draw a little light', on: foot && o.lamp < 40 && o.light >= REKINDLE && o.light < WARP, done: !!T.draw, long: 12 },
    { id: 'tip.guide', text: 'G leads you to a lantern of your choice', on: !!T.lantern && !o.goal && !o.gas && o.clock > 20 && !(o.dark < 60) && !o.awake, done: !!T.guide, long: 10 },
    { id: 'tip.climb', text: 'Climb first. The higher you fly, the faster the ship: a far lantern is a minute away', on: ship && !!o.far && o.alt < 9000, done: !!o.far && ship && o.alt > 15000, long: 12 },
    { id: 'tip.near', text: 'The lantern you chose is close. F lands the ship', on: ship && !!o.near, long: 9 },
    { id: 'tip.gas', text: o.port ? `There is no ground here, only cloud. Climb into space and fly to ${o.port}, the nearest world to land on` : 'There is no ground here, only cloud. M opens the star chart', on: ship && !!o.gas && o.alt < 60000, long: 14 },
    { id: 'tip.jump', text: 'You have light enough to reach another star. M opens the star chart', on: o.light >= WARP && (o.awake || o.light >= 180) && (out || !!T.fly), done: o.visited > 1, long: 14 },
    { id: 'scan', text: 'Q sends out a scan. It names whatever lives nearby', on: out },
    { id: 'jet', text: 'Hold Space in the air to climb. Add W A S D to fly level', on: foot, done: o.jet },
    { id: 'lantern', text: 'Follow the pale beam to the dark lantern', on: out },
    { id: 'board', text: 'Your ship is close. Press F beside it to board', on: foot },
    { id: 'fly', text: 'Mouse steers, W speeds up, Space lifts, Shift boosts', on: ship, done: ship && o.shipAlt > 300 },
    { id: 'pulse', text: 'Out in space, hold R for the pulse drive', on: ship && o.alt >= 60000, done: o.pulse > 0.3 }
  ];
}

// What the last flame changed. It goes once the flame was used, or after it had time to be read.
export function flameTips(A) {
  const k = A.own[A.own.length - 1], F = k && FLAMES[k]; return F && F.built && F.tip ? [{ id: 'use.' + k, text: F.tip, on: A.me.mode === 'foot' && !A.gift, long: 14 }] : [];
}
