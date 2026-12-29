# Joining fixes still to do

Collected from the part checks. The game-side list was worked through on 2026-12-29; what remains is below. Line numbers may have moved, so look before changing anything.

## Riding
- crystalback.js (Shard bearer): the saddle at `[0, 2.5, -0.66]` lies between the two shell halves, so the rider can hardly be seen from any riding view. Move the seat forward or up.
- kilnwalker.js: the saddle at `[0, 6.2, -0.6]` is in front of the fan. The camera now stands well to one side to show the rider, who is still small and partly hidden.
- player.js: the camera passes through tree crowns when a tall mount walks under trees, so leaves can fill much of the picture. Trunks and ground are respected, crowns are not.
- player.js: `SIDE` and `OVER` hold the view for each mount. Species not listed there use `SIDE`; add a line for any new one with something tall behind the saddle.
- wader.js: the saddle bone jumped up to 76 cm in one frame at run speed when last measured. The camera smooths it, the rider still hops with the bone.
- A dive with the Tide leviathan is watched from above the water: the camera never goes below the surface.

## Animals
- creatures/species/strider.js has no `ride`, although it was meant as a land mount.
- creatures/species/index.js imports every species statically, so one syntax error stops the whole game from loading. Consider a loader that skips a file that fails.
- creatures/rig.js still uses Math.hypot; Math.sqrt was measured several times faster.
- creatures/animal.js write() allocates arrays on every call and was about 10% of the fauna profile.
- game.js spray(): the water thrown up by a breach is thin and hard to see from a distance. It deserves a proper effect in the renderer.

## Ground and picture
- renderer.js drawBodies(): bodies outside a shadow cascade are still drawn into it.
- Clouds are drawn over nearby tree crowns while the camera moves (see the note on `CLOUDS` in shaders.js).
- crystalMesh in props.js is not used by the game; planet crystals come from crystal() in meshes.js.
- Optional, shaders.js: FINE_GLSL could be merged into PROP_FS. Whoever edits PROP_FS should run tools/test-props.mjs, which fails if the patch no longer fits.

## Screens
- In the cockpit the prompt and hints lie over the modelled displays.
- Publishing: ui.js starts a module worker from its own URL to cut the engravings. If the game is ever bundled into one page that worker cannot start, and it falls back to the main thread or to rosettes.

## docs/GAME.md
- fauna.js row: add events, welcome, alarm, command, friendList, restore, seen, canRide, ride, seat, and the ctx fields eye, focus, awake, lead and menace. draw() may push up to two lamps into R.lights at night, so R.lights must be cleared before fauna.update() and fauna.draw() called after the other lights are pushed. A companion species is always present on worlds where it can live.
- audio.js row: add the state fields seed, lit, jet, under, menu, landed; Sound.prepare(); dispose(); and the effects scrape and scorch.
- Controls: in the ship B brakes hard and X scans.
- A fall fades to dark through `Game.dusk` (canvas opacity); `R.fade` stays the white fade for the start and jumps. A mount in front is offered through `Game.mountBy`.
- The UI row could record the additions marked (+) in the api field.

## Creatures

The leg movement in `rig.js` was rewritten on 2026-12-29, so the older notes about `Gait` are gone. What remains:
- xyphorath.js: the front legs jump up to 92 cm in one frame at full run.
- Pale legs and dark skin turn blue in shade; it seems to come from the shared sky light (unconfirmed).
- A second mesh per world for small herds would let a pair look different.
- Windharrow runs at 14 m/s and the pack chases at up to 12.5 m/s, so its rider always gets away. Decide whether that is the reward.
- `stalker.js` exports helpers that `wader.js` and `crystalback.js` use. Move them to a shared file before replacing it.
- `studio.js`: bloom takes 24 fixed samples, so small highlights turn into scattered white dots.
