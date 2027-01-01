// Every kind of world and the warden that guards its last lantern. action.js and quell.js only ask here: neither names a world.
// To build a warden, change its own file and nothing else. Whatever you leave out comes from COMMON in common.js.
//
//   Look            class that draws it, or null for the common slabs. new Look(st) once, then draw(Q, st, it, s, dt) every frame.
//                   Q: QuellLook. Q.B right, up and ahead as 9 numbers, Q.O the warden from the eye, Q.fx smoke, embers, light and the batches
//                   (fx.tubes and fx.vines for limb() in tubes.js, Q.shard for splinters), Q.spark the cold spark (call it once a frame).
//                   st: what is remembered of it (seed, t, v speed, sg the stage as it changes, which draw() must move on, burn, D). See verdant.js.
//                   it: the warden itself: stage, move, wind 0..1, then strike 0..1, dissolve, and whatever your rules put on it.
//   moves           {name: move}. Keep the common ones you want: moves: { ...COMMON.moves, mine }. A move is
//     wind          seconds of warning, before the stage and the pace of the player change it. At least 1, so that 0.75 are left at the last stage
//     strike        seconds the blow takes, 0.5 if left out. After it the warden rests for 1.7 s and takes full damage
//     hint          one line for the player, shown the first two times
//     over          0..1: how far the camera rises to show the ground while it lasts
//     start(A, e, to)          the warning begins: mark the ground in A.zones. to: level direction to the traveller; e.windT: seconds left
//     during(A, e, h, to, l)   every slice of the warning. l: metres to the traveller
//     land(A, e, to, l)        the warning is over
//     run(A, e, h, to, l)      every slice of the strike
//   pick(A, e, l)              name of the next move, or null to walk on. Take chance only from A.r()
//   tick(A, e, h)              every slice, in every state, also while it burns
//   move(A, e, h, want, to, l) its own way of moving: returns the speed it wants, given the common one
//   away(e)                    true while nothing can strike it, for example under the sand
//   size(e)                    {r, h}: how wide and tall it is for the traveller's light
//   skirt(e)                   how close the traveller can get: metres from its middle, asked every frame, so it may change with stage, move and state.
//                              0: nothing stands in the way. When it grows round somebody it pushes them out gently, 3 m a second
//   eye(e)                     {r, h}: room the camera keeps from it, {aim, top}: heights it looks at, mark: height of its sign
//
// A blow is A.land(e, damage): it handles light, dodging and turning back. After it, e.state may no longer be 'lunge'.
// A zone is {p, r, t: 0, T: seconds until it strikes, by: e, n: damage}: a ring, struck at once. For anything else give it functions of its own:
//     step(A, z, h)            every slice; count z.t yourself; true when it is over. z.cut is set when it is called off
//     trace(A, z, up)          points of its outline on the ground
//     paint(look, z, k, on, fence)   its marks on the ground, k 0..1 as the blow comes near
//     escape(pos, up, slack)   null when safe there, or {go: unit vector} or {jump: true}. The stand-in players of the tests use it
import { COMMON } from './common.js';
import { verdant } from './verdant.js';
import { ember } from './ember.js';
import { glacial } from './glacial.js';
import { dune } from './dune.js';
import { archipelago } from './archipelago.js';
import { lumen } from './lumen.js';
import { barren } from './barren.js';
import { last } from './last.js';

export const WARDENS = { verdant, ember, glacial, dune, archipelago, lumen, barren };
const ALL = { ...WARDENS, dark: last }; // the one at the dark star guards no kind of world
export const wardenOf = kind => (Object.hasOwn(ALL, kind) ? ALL[kind] : COMMON);
