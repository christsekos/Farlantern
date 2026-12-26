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

Frame order: shadows (4 cascades), g-buffer, occlusion, clouds, lighting, stars and far planets, water and air composite, light effects, temporal AA, bloom, exposure, grade.

## Facts worth remembering

- Units are metres. Planet radii run from about 150 to 540 km; the giant is about 2,500 km.
- Shaders only see camera-relative positions. Absolute positions stay in JavaScript doubles.
- Depth is reversed: `view distance = near / depth`, and 0 means sky.
- Object ids in the g-buffer: planet index, `100 + index` for things on a world, `200 + index` for things that move with the camera.
- Water noise tiles must divide 1024 m exactly, or the waves jump when the camera offset wraps.
- Ridged noise needs its mean removed per octave, or mountains change height between detail levels.

## Log

1. Checked tools and the publishing rules (scripts must be inline, own files, or listed CDNs; pointer lock and audio only after a click).
2. Wrote `math.js`, `terrain.js`, `worker.js`. Timed patches at 9-16 ms; a test world came out 66% land, peaks about 2,500 m.
3. Wrote `universe.js` and `meshes.js`. Checked 198 random systems: every biome appears and no model has invalid vertices.
4. Wrote `shaders.js`, then fixed on read-through: skirt direction, temporal jitter sign, cloud shadow scale, water tile sizes, grass thinning order.
5. Wrote `gl.js`, `planet.js`, `renderer.js`. Syntax checked only; not yet run on a GPU.
6. Moved the build into this repo and started this file. The repo was made public at the owner's request while it was still empty.
