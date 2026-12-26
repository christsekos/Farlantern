# Farlantern: how the game fits together

Original game, own world, names, look, sound and story. Nothing may imitate an existing game's screens, text, music, ships or characters.

**Feeling:** quiet wonder. You are a keeper of light. Ancient lanterns have gone dark; you fly from orbit to the ground, walk among living creatures, relight lanterns, and jump to the next star. No combat, no inventory.

## Loop
- One resource, **light**: lantern +40, new species +5, crystal +3, first landing on a world +10, warp costs 100. Holds at most 300.
- Five lanterns per solid world. Relighting all five wakes the world: night sky brightens, creatures sing.
- Scan pulse (range about 90 m) reveals and names species, plants and crystals nearby. Share light with a creature (hold interact, costs 2) to befriend it; some can be ridden.
- Star map lists 9 neighbours; warp there with 100 light.

## Conventions
World positions are absolute metres as double arrays `[x,y,z]`. Frames are `{r,u,f}`. `world` is `World` in `world.js`, `R` is `Renderer`. Up at p on body b is `world.dir(b, p)`; ground is `world.height(b, dir)`, floating surface `world.surface(b, dir)`; `b.sea` 0 none, 1 water, 2 lava, 3 ice sheet. Plain ES modules, no dependencies, no build. Per-frame code must not allocate heavily. Never throw in a frame: guard inputs.
Things drawn: push to `R.bodies` `{m, f:frame, p:[x,y,z], s, bones:Float32Array(16*16), glow, panel, att, tint, noShadow}`; lights `R.lights` `{p, r, c}` (first 8 used); beams `R.beams` `{a, b, w:[w0,w1], c:[r,g,b,k], m:0 soft|1 flame}`; pulse `R.pulse {p, r, c}`; screen `R.warp, R.fade, R.hurt, R.vig, R.bloomK`. Models are uploaded with `R.g.model(mesh)`.

## Modules and owners
| File | Exports |
|---|---|
| `fauna.js` | `class Fauna(world, R)`: `setBody(b)`, `update(dt, ctx)`, `draw(cam)`, `list`, `pick(pos, dir, range)` → animal or null, `nearby(pos, r)`, `scan(pos, r)` → newly seen `[{key, name, def, a}]`, `befriend(a)`, `song` (array of `{a, voice, pos, gain}` started this frame), `species` (all of this world: `{key, name, def}`), `ride` helpers below. `ctx = {pos, vel, mode:'foot'|'ship'|'ride', ship:{pos, vel, landed}, night, pulse}` |
| `player.js` | `class Player(world, R)`: `place(b, d, f)`, `update(dt, input, cam)`, `draw(dt)`, state `pos, vel, f, up, body, mode:'walk'|'air'|'jet'|'swim', fuel 0..1, speed, grounded, third`, `mount(animal)`, `dismount()`, `camera(cam, dt)`, `events` (array filled each update: `step, land, jet, splash, jump`) |
| `ship.js` | `class Ship(world, R)`: `place(b, d, f, landed)`, `update(dt, input)`, `draw(dt)`, state `pos, vel, fr (frame), landed, landing, speed, alt, throttle, boost, pulse 0..1, canPulse, heat, shake`, `land()`, `takeoff()`, `camera(cam, dt)`, `enterPoint()`, `events` (`takeoff, land, pulse-on, pulse-off, scrape`) |
| `audio.js` | `class Sound`: `start()` (after a click), `set(state)` each frame `{mode, speed, throttle, boost, pulse, alt, night, wind, biome, water, space, danger, awake, third}`, `play(name, o)`, `voice(kind, seed, gain, pan)`, `volume(master, music, effects)`, `suspend(on)` |
| `ui.js` + `ui.css` | `class UI(root)`: described in the owner's brief |
| `props.js` | `shipMesh, gearMesh, lanternMesh, explorerMesh, crystalMesh` with the vertex format of `meshes.js` |
| `game.js` | Glue: input, states, lanterns, scanning, light, warp, saving, photo mode |

`input` = `{move:[x,y] (right, forward, -1..1), look:[dx,dy] radians this frame, up, down (0..1), roll (-1..1), run, jump (pressed this frame), boost, pulse (held), brake}`.
`cam` = `{pos, f:frame, fov}`; `camera()` writes into it, smoothly, without clipping through ground.

## Tests
Logic must run in Node without a GPU: a stub `R` is enough. Put quick checks in `tools/test-<module>.mjs`, each finishing in seconds. For real pictures use `tools/browser.mjs` (`open({size})` queues for one of two game slots; always `close()`; keep a script under a minute).
