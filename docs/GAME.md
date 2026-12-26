# Farlantern: how the game fits together

Original game, own world, names, look, sound and story. Nothing may imitate an existing game's screens, text, music, ships or characters.

**Feeling:** wonder, then a racing heart. You are a keeper of light. Ancient lanterns have gone dark; you fly from orbit to the ground, walk among living creatures, relight lanterns, and jump to the next star. A living darkness, the Quell, wants them to stay dark, and you fight it with light. No guns, no gore, no inventory.

## Loop
- One resource, **light**: lantern +40, new species +5, crystal +3, first landing on a world +10, warp costs 100. Holds at most 300.
- Five lanterns per solid world. Relighting all five wakes the world: night sky brightens, creatures sing.
- Scan pulse (range about 90 m) reveals and names species, plants and crystals nearby. Share light with a creature (hold interact, costs 2) to befriend it; some can be ridden.
- Star map lists 9 neighbours; warp there with 100 light.

## Action (owner's request: not only discovery)
Built in `action.js` after the modules below are joined. All designs original.
- **The Quell:** the smothering dark that put the lanterns out. It gathers at unlit lanterns and in deep night as creatures of smoke and black glass with one cold spark inside. Three kinds: *shades* (fast, hunt in packs on the ground), *wisps* (flying, chase riders and low ships), and one *warden* per world (building-sized, holds the last lantern, several stages). Light burns them away; they never bleed.
- **Light is also your life.** Hits drain light. At zero you fall and wake at the last lit lantern, losing only carried light. Nothing discovered is ever lost.
- **Your tools: light that moves with your body**, flowing like a martial art rather than shooting. *Sweep* (tap) throws a cutting arc and chains into three; *gather* (hold) draws light from nearby lanterns, crystals and glowing plants, so position matters, and releases it as a wave; *turn* (well-timed) sends an attack back; *ride* uses a burst to leap, glide or launch from a mount. Generous aim help. No elements, nations or named styles from any existing story.
- **Living predators:** xyphorath packs (`hunter: true`, the owner's design) stalk, circle and lunge. Light drives them off; they flee and are never killed on screen. They are animals, not part of the Quell.
- **Lantern fights:** relighting takes about 20 to 40 seconds while waves arrive, growing from lantern one to the warden at five. The first lantern on the first world is gentle and teaches.
- **Riding into it:** befriended creatures join in. Ground mounts charge and leap; sky mounts dive, roll and outrun wisps through canyons and floating islands. Fallen friends retreat and recover; they never die.
- **Set pieces:** a storm wall that chases you to shelter, stampedes, a leviathan breaching under fire, light runs (carry a flame between two lanterns before it fades), wisps chasing the ship down to the surface.
- **Rhythm:** calm, tension, fight, wonder. Lit lanterns make a safe circle of about 400 m, and a fully woken world stays safe unless the player seeks out a rift.
- **Choice of pace:** a setting with `Full`, `Light` and `Off` for danger, so explorers can still wander in peace.

`class Action(world, R)`: `setBody(b)`, `update(dt, ctx)`, `draw(cam)`, `strike(kind, pos, dir)`, `siege(lantern)`, `list`, `danger` 0..1 (drives the music), `events` (`hit, burn, wave, warden, clear, fall`).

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
