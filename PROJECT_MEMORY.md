# Farlantern: project memory

The running record of this build: what was decided, why, and every useful move, newest entries at the bottom of each section. Read this first before changing anything.

## What this is

Farlantern is an original space-exploration game that runs in a browser. You fly from orbit to the ground without a loading screen, walk around, catalogue life, and relight ancient lanterns to power the jump to the next star.

- **Original by design.** Own name, worlds, ship, creatures, look and story. No names, art, layouts, music or text from any existing game.
- **Top priority:** the 3D visuals.
- **Second priority:** getting to wonder quickly. One resource ("light"), no inventory juggling.

## Decisions

| # | Decision | Why | What it costs |
|---|---|---|---|
| 1 | Runs in the browser, published as a plain page | Nothing to install, easy to share | Sandbox rules: no downloads, no remote images |
| 2 | Custom WebGL2 engine, no 3D library | Full control of deferred shading, atmosphere, clouds, temporal AA | More code to own |
| 3 | No bundler, plain ES modules | Whoever edits next can read the real files | More requests on first load |
| 4 | Terrain heights computed on the CPU in workers | Double precision at planet scale, and collision uses the same function as the mesh | About 10-16 ms per patch per worker |
| 5 | Cube-sphere quadtree, 65x65 patches, geomorphing | Detail near the camera with no visible pops | Needs skirts to hide cracks while streaming |
| 6 | Planets do not orbit or spin; sun and stars wheel round together | A ringed giant can hang still over a landscape, and physics stays simple | Not a true orbital simulation |
| 7 | Water, air and clouds are solved per pixel against exact spheres | Perfect horizons from the beach to orbit | Heavier composite shader |
| 8 | Everything (models, textures, sound) is generated in code | No asset licences, tiny download, endless variety | Every model needs a generator |
| 9 | One resource, "light" | Exploration should not turn into inventory management | Less crafting depth |
| 10 | This repo holds the whole build | Requested by the owner. It started empty, so there was no earlier code to build on | It is public, so no personal details go in it |
| 11 | Work happens on the branch `build/farlantern`. Commits carry only the owner's identity, with no co-author line | Asked for by the owner | None |
| 12 | Air (scattering, light shafts, aurora) is drawn at half resolution, then scaled up with depth awareness | It was the largest single cost after the terrain | Very thin objects against the sky depend on the depth test in the upscale |
| 13 | Two terrain index lists: full, and every other vertex for all but the two finest levels | Distant patches had far more triangles than pixels | Slightly simpler far silhouettes |
| 14 | Tree crowns are textured cards. Eight branch textures of 40-200 small leaves are baked once at start | Modelled leaves looked like paper cut-outs, and drawing leaves in the shader gave only 18 per card | About 11 MB of texture memory |
| 15 | At night the brightest neighbouring body lights the ground and casts the shadows; distant bodies are dimmed to 14% | Ground and sky now fit one exposure, and nights have colour | Not physically exact |
| 16 | At the opening spot the cloud deck is rotated so broken cloud stands around it with a clear view of the giant | The random deck left the first view either empty or fully overcast | Reads the cloud map back once at load |
| 17 | Creatures get their own toolkit: soft signed-distance bodies turned into meshes, skeletons, gaits, spring chains, own skin shader; one file per species | The owner asked for fancy creatures, so they are a headline feature | Large. Now running: feet plant without sliding, a small herd costs about 0.6 ms of GPU time |
| 18 | Two species follow the owner's own creature designs closely: **Pæonixum** (file and id `hollowcrest`, display name must be `Pæonixum`) and Kilnwalker (`kilnwalker`) | The owner designed both and chose the name Pæonixum | The code id stays plain ASCII, so id and shown name differ. Keep Kilnwalker distinct from the other three-legged species, the wader |
| 19 | Real action: enemies made of living darkness (the Quell), fought with light, plus sieges at lanterns, mounted chases, storms and one giant warden per world. Danger can be set to Full, Light or Off. Design in `docs/GAME.md` | The owner does not want the game to be only discovery, and likes the idea of bonding with and riding creatures in a glowing world | Reverses the earlier no-combat plan. New enemy models, a combat module, balancing and fight music |
| 20 | Combat is flowing movement with light (sweep, gather, turn, ride), not shooting | Gives the game its own signature, agreed with the owner | Needs strong player animation, arcs of light and careful timing |
| 21 | Third species from the owner's own design: Xyphorath (`xyphorath`), a pack predator that hunts the player | The owner supplied the design and name | Needs lunge and swipe poses and pack behaviour; no gore |

## Architecture

| File | Job |
|---|---|
| `game/js/math.js` | Vectors, frames, matrices, seeded random |
| `game/js/terrain.js` | Surface function, patch and scatter builders (workers and main thread) |
| `game/js/worker.js` | Worker wrapper round `terrain.js` |
| `game/js/universe.js` | Systems, biomes, palettes, names, what grows where |
| `game/js/meshes.js` | Ship, explorer, lantern, flora, creatures |
| `game/js/shaders.js` | All GLSL |
| `game/js/gl.js` | Programs, textures, framebuffers |
| `game/js/planet.js` | Quadtree selection, streaming, object tiles |
| `game/js/renderer.js` | Frame graph and quality presets |
| `game/index.html`, `game/js/main.js` | Page and start-up. Today this is a development viewer with a scripted camera (`window.FL`), not a game |
| `game/js/world.js` | Current system, sun, planetshine, lantern sites, opening spot |
| `game/js/creatures/flesh.js`, `rig.js`, `kit.js`, `skin.js` | Creature toolkit: bodies, movement, assembly, skin shader |
| `tools/browser.mjs` | Drives headless Chrome for real GPU screenshots, no dependencies |
| `tools/views.mjs` | Named views, for example `node tools/views.mjs shots/a start night --q=high`; add `--jobs=1 --prof` for timings |

Frame order: shadows (4 cascades), g-buffer, occlusion, clouds, lighting, stars and far planets, water and air composite, light effects, temporal AA, bloom, exposure, grade.

## Facts worth remembering

- Units are metres. Planet radii run from about 150 to 540 km; the giant is about 2,500 km.
- Shaders only see camera-relative positions. Absolute positions stay in JavaScript doubles.
- Depth is reversed: `view distance = near / depth`, and 0 means sky.
- Object ids in the g-buffer: planet index, `100 + index` for things on a world, `200 + index` for things that move with the camera.
- Water noise tiles must divide 1024 m exactly, or the waves jump when the camera offset wraps.
- Ridged noise needs its mean removed per octave, or mountains change height between detail levels.
- Run at most two test browsers at once. Each starts its own terrain workers, and with three the patches never finish loading, so the screenshots mislead. Only trust timings taken with one browser.
- The patch pool must be larger than what the view asks for (`K` in the quality presets sets the demand). When it was too small, streaming never settled.
- Every missing level of the quadtree is requested at once, in-view patches first. When the pool is full, requests back off for 20 frames.
- A leaf card is marked by a glow value of about 2/255. Its texture coordinates travel in the roughness and metal channels.
- G-buffer flag 1.0 is reserved for creature skin. The lighting shader does not handle it yet.
- Bloom adds seven levels, so it has to be normalised, or the whole picture turns milky.

### GPU time per frame (1600x900, high, one browser, mid-range laptop GPU)

| View | Before the speed work | Now |
|---|---|---|
| start | 47 ms | 16.0 ms |
| air | not measured | 11.2 ms |

Part of the drop may be clock speed: the lighting pass also got faster (1.8 to 0.3 ms) although nothing in it was optimised, and the clock was not recorded the first time.

## Log

1. Checked tools and the publishing rules (scripts must be inline, own files, or listed CDNs; pointer lock and audio only after a click).
2. Wrote `math.js`, `terrain.js`, `worker.js`. Timed patches at 9-16 ms; a test world came out 66% land, peaks about 2,500 m.
3. Wrote `universe.js` and `meshes.js`. Checked 198 random systems: every biome appears and no model has invalid vertices.
4. Wrote `shaders.js`, then fixed on read-through: skirt direction, temporal jitter sign, cloud shadow scale, water tile sizes, grass thinning order.
5. Wrote `gl.js`, `planet.js`, `renderer.js`. Syntax checked only; not yet run on a GPU.
6. Moved the build into this repo and started this file. The repo was made public at the owner's request while it was still empty.
7. Created the branch, then wrote the screenshot tools. First real GPU renders.
8. Found that streaming never finished: the pool was smaller than the demand. Lowered the demand, enlarged the pool, added back-off and all-levels requests.
9. "No grass" turned out to be a false alarm. The blades were there; the shots were taken before the finest patches had loaded, because three browsers starved the processor.
10. Speed work: half-resolution air, half-density terrain indices, cheaper terrain texture lookups.
11. Look fixes: bloom normalised, stars hidden by day, flowers reduced to small heads on thin stems, exposure set by highlights, contrast around middle grey, rock and snow on the heights.
12. Leaves took three tries: modelled diamonds, leaves drawn in the shader, then the baked atlas, which is the one that works.
13. Nights: planetshine now lights the ground with real shadows, and water reflects the giant, its rings and the stars.
14. From orbit: deeper sea, blue instead of purple edge, less haze over the ground.
15. The first cloud placement hid the giant behind an overcast bank. Added a clear line of sight to the scoring and checked the opening view again.

## Where it stands

**Seen working in screenshots:** the opening view by day, dusk and night, the view from orbit, and the tidal world.

**Not checked since the latest changes:** barren, glacial, arid, luminous and volcanic worlds, water close up, and speed on an integrated GPU.

**Known faults:** green canopies still look a little too smooth and saturated at mid distance; damp soil on the tidal world has a repeating scale pattern; a tree partly covers the giant in the opening view.

## Next steps, in order

1. Run the creature toolkit for the first time and build a viewer page for it.
2. Teach the lighting shader about creature skin, then add instanced creatures and their shadows to the renderer.
3. Design the species, one file each: strider, garden-backed shell walker, sky eel, bell drifter, sky manta, hopper, crawler, stalker, wader, sea giant, moth swarm. Then herds, sleep, curiosity, fleeing, night displays, and riding a befriended one.
4. Flying, walking, scanning, lanterns, star map and warp, display, sound, saving, photo mode.
5. Adaptive resolution driven by frame time, and a check on an integrated GPU.
6. Playtest, fix, publish.
