// The seven flames: what each warden leaves behind, and the move it deepens. action.js, player.js and game.js only ask here: none of them names a flame.
// To build a flame, change its own file and nothing else. The plan is docs/FLAMES.md. Everything but the first four lines may be left out.
//
//   kind, name      the kind of world, and what the flame is called
//   built           false: nobody can win it yet, and nothing below is asked for
//   col             its light, three numbers of about 1
//   won, tip        one line when it is taken, and one lesson shown until the flame was used: call A.used(kind) then
//   state()         a fresh object of its own, handed back as q. Made anew on every world and after every fall
//   acted(A, q, e)  a move was made. e: {kind: sweep, gather, wave, drop, turn, dodge, burst, dir, and step, power, r or impulse}. You may change e.impulse
//   heard(A, q, n)  the body did something: jump, hop (the second step), land, step, splash, jet
//   tick(A, q, h)   every slice, about 60 times a second. The place for A.limbs, see below
//   scan(A, q, p)   Q was pressed at p. Asked even while another wave of light is still running
//   range           how far a scan reaches, 95 if left out. Crystals and plants exist only up to 190 m
//   soften(A, q, n, from, kind)   a blow is about to take n light: return what it takes. Weather is not asked about
//   turned(A, q, e) a blow of e was turned back; e is stunned already and e.stunT may be lengthened. null: an animal of a pack
//   slid(A, q, s)   a long slip has ended
//   draw(A, q, L, cam, dt)        every frame. L: LightLook, L.fx: glow, pt, ember, patch, lamp (see quell.js), places relative to L.fx.c, the eye
// Colours: halo(), pure(), bead() and flare() in common.js keep a flame's own colour. Everything else drawn with L.fx turns to fire.
//   rehearse(L, at, k)            behind the loading screen: draw once whatever has drawing programs of its own. at(x, y, z): a place before the eye
//
// What action.js offers, besides what wardens use (see wardens/index.js):
//   A.me            the traveller: pos, foot, up, f, vel, light, mode (foot, ride, ship), off (metres above the ground), out (not in the ship)
//   A.hot           true while a fight is on or something hostile is near
//   A.foes(fn)      fn(centre, radius, half height, hit(damage, from, push), foe) for everything light can strike
//   A.stun(e, s)    stops a shade or a wisp for s seconds. Wardens are not impressed
//   A.drag(e, k, s) walks at k of its speed for s seconds. The one thing that works on a warden
//   A.ring({pos, up, R, power, k, wait, look})   one more wave, k times as strong, after wait seconds. look: how strong it seems, power if left out
//   A.say('sound', {name, gain, dir, n})   plays one of the effects of audio.js, from the direction dir
//   A.slide = {dir, v, t}                  carries the traveller along the ground for t seconds, out of reach of every blow
//   A.drop({p, light, T, r, col})          a light that floats at p for T seconds and is taken by walking through it
//   A.gain(n)       gives or takes light
//   A.limbs         what the body can do. Empty at the start of every slice, so set it in tick() as long as it holds:
//                   step: the second step in the air. glide: slow falls once the jetpack is empty. skim: runs on water.
//                   panes: [{p, r}] places one can stand on, wherever they float
//   A.r()           chance. Never Math.random() for anything that changes a fight
import { verdant } from './verdant.js';
import { glacial } from './glacial.js';
import { archipelago } from './archipelago.js';
import { dune } from './dune.js';
import { lumen } from './lumen.js';
import { barren } from './barren.js';
import { ember } from './ember.js';

export const FLAMES = { verdant, glacial, archipelago, dune, lumen, barren, ember }, KINDS = Object.keys(FLAMES);
// Only what makes sense: known kinds, each once, in the order they were won.
export const known = L => (Array.isArray(L) ? [...new Set(L)].filter(k => typeof k === 'string' && Object.hasOwn(FLAMES, k)) : []);
