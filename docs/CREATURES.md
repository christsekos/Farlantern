# Making a creature for Farlantern

One file per species in `game/js/creatures/species/<id>.js`, default export. Read `strider.js` for a full example, then `kit.js`, `rig.js`, `flesh.js`, `skin.js`.
Space: +x right, +y up, **-z forward**, metres, origin on the ground under the body. Fliers and swimmers put the origin at the body centre.

## Fields
`id, name, kind` (`walker | crawler | hopper | flyer | drifter | swimmer | swarm`), `height` (m), `head` (bone the camera and gaze use), `headSize` (m, frames the head shot), `size:[min,max]` scale, `young` (scale of young), `herd:[min,max]`, `walk`, `run` (m/s), `gait`, `fur:{len,den,shells}` (optional), `voice` (`flute | bell | horn | chirp | choir | click`), `studioPal`, `biomes` (from verdant, archipelago, dune, glacial, ember, lumen), `build(k, r, P)`, `pose(p, c)`.
Optional: `alt:[min,max]` cruising height for fliers and drifters, `depth:[min,max]` for swimmers, `ride:{bone, at:[x,y,z]}` where a rider sits, `lookLimit:[yaw,pitch]`.

## build(k, r, P)
- Bones first: `k.bone(name, parent, at)`, `k.spine(name, parent, points)`. At most 64. The first bone is the root.
- Flesh melts together: `k.flesh.cone/ball/cutCone/cutBall`, `k.flow`. `k.res` is the cell size (0.02 for 1 m animals, 0.03 for 3 m, larger for giants). `k.relief(fn)` raises real bumps.
- Extras: `tube`, `sheet` (fins, sails, wings, veils), `blade` (feathers, fronds), `eye`, `bead`.
- `k.skin(region, {...})` for each region used. `k.leg({...})`, `k.chain(bones, tip, {...})`.
- `P` holds linear colours: `g[3], rock[2], sand, soil, leaf[3], sea[2], glow|null, kind`. Derive every colour from it so the species belongs to its world, and use `r` so seeds differ in proportion and marking.
- **Any randomness must come from `r` and be drawn in the same order at every level of detail.** `build` also runs with `k.dry` (no mesh), so never depend on mesh results.
## pose(p, c)
Runs every frame before inverse kinematics; must be cheap and allocation-light. `c`: `t, dt, seed, speed, turn, climb, bank, phase, look:[yaw,pitch], m:{rest,feed,alert,call,show,fear,glide,swim,ridden}, mem, young, gait:{run,sway,bob,rock}`. Legs are solved for you afterwards. The body sinks by itself when a leg cannot reach.
Positive x rotation lifts the front (looks up). Every mood must be visibly different.

## Look at it
`node tools/creature.mjs <id> shots/c/<id>.jpg` and `--set=night|walk|run|acts|lods|head`, `--pal=`, `--seed=`, `--cells='[{"act":"walk","az":90,"el":4,"t":4,"at":"head","zoom":1.4,"night":1}]' --cols=2`. It prints foot slip, counts and errors. Then open the image and judge it.

## Bar
- **Original.** No resemblance to a creature from any film, game, show or book, and not an Earth animal with parts added. If a stranger would say "that's a giraffe" or name a character, redesign it.
- Silhouette readable as a black shape at 100 m. One big idea, two supporting ones.
- Real anatomy: weight, joints, muscle under skin, a head with expression and living eyes that are clearly visible.
- No tearing, no parts floating loose, no holes, in any mood and at any level of detail. Slip 0. `bad` 0.
- Level 0 under 60k triangles, level 1 under 16k, level 2 under 5k, build under 1.5 s.

## Companions

`companion: true` makes a befriended ground animal scout and stand guard. It needs two places in the context given to `fauna.update()`: `lead` (the nearest unlit lantern) and `menace` (the nearest Quell). Without them it follows like any other friend.
