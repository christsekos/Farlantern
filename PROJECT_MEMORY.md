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
| 22 | Geet joins as a small clever companion, designed by the owner | Pairs in meadows and deserts; not rideable. A friend runs ahead towards the nearest unlit lantern, looks back and waits, and stands guard and calls when the Quell is near. `companion: true` in a species turns this on; fauna.js reads `ctx.lead` and `ctx.menace`, which game.js still has to pass. |  |
| 23 | Windharrow is a new original fast mount | It fills the role of a second design idea that was too close to a creature from a film. Everything in Farlantern has to be our own, so it got a new body, colours and name instead of small changes. |  |
| 24 | Dusk stalker, Tuft hopper and Shard bearer are redesigned from the silhouette up | The art director found each too close to something known. Polishing would not have fixed that. |  |
| 25 | The look is improved in shared light, materials and the final image first, single objects later | One change to the light helps every world, animal and building at once, and costs the same everywhere | Light pass: `bounce()` and `contact` in `renderer.js`, `contact()` and `uBnc` in `LIGHT` |
| 26 | Odd moments with animals stay rare and are never explained | The owner agreed: seen every hour it is a feature, seen once it is a story. So no tips, labels or messages about them | `RARE` at the top of `quirks.js` |
| 27 | Smooth on weak computers and on battery comes before the next flames. Sharpness is the last thing given up | The owner noticed lag on battery, and had asked earlier why the picture was blurry | Automatic quality follows the measured speed (`pace.js`), new level Very low, battery saver. The picture only gets softer below 30 frames a second |
| 28 | A mount goes where its rider looks | The owner asked for riding that moves with the player | Mouse turns the animal, A and D lead it aside, and it finds its own line past trees |
| 29 | The music takes turns between pieces, and a warden has a dark score of its own | The owner asked for rotation, and for something darker against the wardens | Three pieces per place, three parts for the warden, all composed by the game. Nothing is sampled or borrowed |
| 30 | The player chooses a lantern and is led there, but never steered | The owner asked for a way to lock a place and be guided to it | G opens the choice. A mark in the lantern's colour, and on foot an avenue of small flames. The ship is not flown for you |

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
| `game/index.html`, `game/js/main.js` | Page and start-up. `window.FL` gives tests `booted`, `error`, `G` (game), `R` (renderer) and `rate` (time scale) |
| `game/js/world.js` | Current system, sun, planetshine, lantern sites, opening spot |
| `game/js/tips.js` | The lessons for new players: what they say, when they come, when they are understood |
| `game/js/creatures/flesh.js`, `rig.js`, `kit.js`, `skin.js` | Creature toolkit: bodies, movement, assembly, skin shader |
| `game/js/game.js` | Joins everything: modes, tools, camera, markers, fight display |
| `game/js/player.js`, `ship.js`, `input.js`, `save.js` | Walking, jetpack and riding; flying and landing; controls; saving |
| `game/js/fauna.js`, `creatures/species/*.js` | Herds, moods, friendship and riding; one file for each of the 18 species |
| `game/js/quirks.js` | What makes single animals different: temperaments, the one that plays dead, the thief, the copycat, the companion's pebbles. Hooks in `fauna.js` (`Q.`), drawing of carried things in `game.js` (`oddments`) |
| `game/js/action.js`, `quell.js` | Fight rules (sieges, packs, warden, storms, flame runs); how the Quell and the light look |
| `game/js/wardens/index.js`, `common.js`, `<world>.js`, `tubes.js` | One file per kind of world for its warden, look and rules together. `index.js` explains what a warden can say about itself; `action.js` and `quell.js` only ask. `tubes.js` draws bending limbs |
| `game/js/audio.js`, `ui.js`, `ui.css`, `props.js` | Music and sound; menus and display; detailed ship, suit and lantern models |
| `game/js/pace.js`, `full.js` | Quality that follows the real speed, and the battery; full screen |
| `tools/play.mjs`, `tour.mjs`, `fight.mjs` | Start the real game, play through ground and flight actions, fight with real buttons |
| `tools/test-*.mjs` | Tests of the separate parts. `action-kit.mjs` holds the stand-in player, `warden-kit.mjs` the checks every warden must pass, `test-warden-eye.mjs` how well the camera shows them |
| `docs/GAME.md`, `CREATURES.md`, `JOINING.md` | Game design, species guide, saved list of joining fixes |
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
- G-buffer flag 1.0 is creature skin.
- An animal's first step after standing still needs its foot target set at once (`l.to` in `rig.js`), or the game crashes.
- The first world always gets Pæonixum (rule in `fauna.js`), because it otherwise had no land animal to ride.
- Test browsers share slots across the whole machine: two for the game, three for the creature studio.
- Bloom adds seven levels, so it has to be normalised, or the whole picture turns milky.
- Shade is the sky with half its blue taken out, plus daylight thrown back by the ground colour of that world (`bounce()`). More bounce than now flattens open snow and ash.
- Grass is in no shadow map. Its shading on the ground comes from `contact()`, a short walk through the depth picture; steps per quality are `contact` in `QUALITY`.
- The ground texture repeats every 4 m, so anything finer near the feet has to come from the second, closer layer in `TERRAIN_FS`.
- Pictures of the same view differ a little from run to run (terrain patches, clouds, wind). Compare sharpness only between runs made the same way.
- Killing a test script leaves its browser slot locked for five minutes.
- On battery the fast graphics chip of a laptop is held to a fraction of its power, and every timing comes out about four times too slow. Measure plugged in.
- A CSS gradient that is painted in one layer together with fine lines and words can make Chrome build a new shader the first time it shows. All drawing waits for it, one to three seconds. A fade in the display needs `will-change: transform`, so that it has a layer of its own. The game's own timings show nothing of this: only a browser trace does (look for `createGraphicsPipeline`). The same goes for a group with part opacity (an `svg` with several paths, a label with a background) inside a larger layer: give it `will-change: opacity`. Anything new in the display belongs in `rehearse()` too.

### GPU time per frame (one browser, nothing else running, 2026-12-29)

| View | Setting | Total |
|---|---|---|
| start | 1600x900, high, mid-range laptop GPU | 10.2 ms |
| noon | 1600x900, high, mid-range laptop GPU | 9.6 ms |
| start | 1440x810, low, `--gpu=low` (built-in graphics) | 23.2 ms |
| noon | 1440x810, low, `--gpu=low` (built-in graphics) | 22.3 ms |

Shadows are the largest part (3 to 5 ms). With a second browser running the same views take about twice as long, so measure alone. The first version of the start view took 47 ms.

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
16. Creature toolkit run for the first time, then 16 species built. Three follow the owner's own designs: Pæonixum, Kilnwalker and Xyphorath.
17. Game parts written separately (movement, flight, animals, sound, menus, models), then joined. First playable start.
18. Fighting added: the Quell, light moves, lantern sieges, one warden per world. Scripted fights with real buttons were won at the first lantern (42 s) and at the fifth with its warden (73 s, 5 hits taken).
19. Befriending, mounting and riding Pæonixum tested on the first world.
20. Work paused at the owner's request partway through polish. Everything unfinished was then uploaded, also at the owner's request.
21. Resumed on 2026-12-28. Small fixes: gallop no longer lurches, Pæonixum loads without a freeze, arrow-key look can follow real frame time, saves have room for befriended animals, test browsers free their slot when a start fails.
22. Geet and Windharrow built, reviewed and refined. Dusk stalker, Shard bearer and Tuft hopper redesigned; Tripod wader, Glass crawler and Rondelback finished. All 18 species are registered, and Geet has the companion role.
23. `art/land`: vertical steps in the ground removed, new trees for the luminous and tidal worlds, fractured ice, cleaner limb joints. `art/sky`: domed clouds, aurora curtains, ice halo, better water, torn belts on the giant, rainbow, meteors, ash clouds.
24. Paused again by the owner on 2026-12-28 with the fight check, landscapes and sky polish cut off partway. Everything was uploaded on 2026-12-29, still paused.
25. Resumed on 2026-12-29.
26. Fights, joining and animal movement finished. New riding camera for all rideable species, friends saved across reloads, cockpit drawn, photo mode working, sounds connected, Geet guides and guards.
27. Merged `art/sky` and `art/land`. Conflicts in `shaders.js` and `universe.js` were combined by hand: the sky's night fill and giant, the land's plants and leaf light. Lumen skies got greener glows to match.
28. Faults found by the merge and fixed: the fine-surface patch no longer fitted the prop shader; old sky stayed in front of near things; bare ground near the player on worlds with much grass, because the patch pool was full. `planet.js` now eases detail off (`ease`, 1 to 0.55) until everything near is loaded.
29. Three checks failed on the new terrain. One was a real fault: a sliding explorer stayed glued to the ground and dropped 1.75 m in one frame at a cliff edge; now they fall. Two were the checks: deep water lies further from the coasts (searched to 1 km now), and the alarm check compared a fixed time gap instead of "near animals first".

30. Private playable page made from `game/` without the demo pages and `studio.js` (50 files, 1.8 MB). The hosted copy was seen to load and reach its title screen. Found there: on a slow start the title appeared before the ground had loaded, so the field looked flooded. Loading now waits for the ground, up to 40 s. Waiting alone was not enough: at one or two frames a second only 28 patches were asked for per frame. While loading, `planet.js` (`deep`) now queues 20 per worker and takes in up to 40 ms of patches per frame; at 1.5 frames a second the title comes after 13 s with all ground ready. A page in the background may draw no frames at all, so the loading loop in `game.js` also runs a frame itself when none came for 250 ms.
31. The Shard bearer's seat moved up between the shell rims (`[0, 3.5, -0.62]`), and the Kilnwalker camera stands closer (fourth number in `OVER`).

32. The owner reported a blurry picture. Reproduced on the laptop's built-in graphics chip: `low` drew at 62%, and `pace()` shrank that to 392x290 in a 1218x904 window without winning any speed, because animals and shadows were the cost, not pixels. Now `low` draws at 90% with a floor of 74% of that, distant animals and their shadows use simpler meshes (`fauna` in `QUALITY`), the far shadow maps take turns, and `pace()` takes back a step that wins less than 8%. Result on that chip: 942x700 at about 27 ms, against 392x290 at 45 ms.
33. Better light and surfaces everywhere, for +0.1 to +0.3 ms at high and +0.3 to +0.6 ms at low (original and new measured in turn): warm shade with bounced daylight and a soft foot in the darks; contact shadows from the depth picture; night light with shadows on every world and lava that lights its ground; a finer ground layer with small stones on bare worlds; sharpening that lifts faint texture and spares hard edges and clouds.
34. Smoother control: the follow camera's distance is a soft spring (`c.d`, `c.dv`) that starts to close before a trunk or rise is in the way, and never jumps; ground bumps leave the view in the same frame; long mouse reports in slow frames are no longer cut short, and a jump when the mouse is caught is dropped; the ship's nose and view follow the mouse sooner; arrow keys start and stop softly. `tools/test-smooth.mjs` measures all of this at 25, 60, 144 and uneven frames without a browser.

34. Smoother play. The stops of 70 to 115 ms on the built-in chip came from `pace()` changing the picture size, which rebuilt every picture buffer in one frame. `resize()` now makes one buffer per frame (`targets`), swaps when all are there and carries the picture memory over (`carry`). The loop's `even()` gives the simulation the steady frame rate instead of single display ticks, with exact total time. The first two shadow maps draw only the plants that can reach them (`n0`, `n1` in `instances()`). Tried without gain: drawing animals after the ground with view culling, and skipping skin bumps far away. Animals still cost 6 to 7 ms near a herd on that chip, probably from their vertices, so a fourth, much simpler mesh level is the next step.

35. Level flight, asked for by the owner. Space alone climbs; Space with a direction flies level (`lift()` in `player.js`): 9.7 m/s sideways after half a second, 11 m/s in the end, 16 with Shift. It keeps 2.6 m above the ground here and just ahead, and follows the eyes up when they are raised. Fuel still lasts 5 s.
36. Lanterns have names and flame colours (`lampNames`, `FLAMES` in `universe.js`), grown from the world's seed, so every player sees the same ones. The name is on the marker, the prompt, the fight bar and the banner. `uFlameC` turns the amber fire of the model into another colour; zero means amber.
37. Ribbons of light join all lit lanterns of a world (`ribbons()` in `game.js`, `drawRibbons` in `renderer.js`, `RIBBON_VS/FS` in `shaders.js`). A new one grows out of the lantern just lit for about 5.5 s; with all five lit a veil hangs from them. Near a lantern each ribbon wears the colour of the lantern it leads to, so the sky shows the way. Points lie closer together near the lanterns, or corners show. `node tools/ribbons.mjs high 5 night,space` takes pictures (also `day`, `dusk`, `grow`).
38. Points 35 to 37 finished after the owner said "resume". Ribbons cost about 1 ms at most on the built-in chip, within the noise, and nothing measurable on the NVIDIA one. From the second lantern on, the banner waits 5 s (`this.later` in `game.js`) so the growing ribbons are seen first. Ribbons are stronger by day. In a 26 s fight without hitting back, flying took 5 hits, running 6 and standing still 16: level flight does not make dodging too easy.
39. A companion travels in the ship, the owner's idea. Hold E beside a befriended ground animal of at most 3.6 m to ask it along, and again to let it stay. One at a time. It boards with you from anywhere on that world, steps out on the side away from the hull, comes up from behind when you get more than 130 m ahead, and is saved. `friends` entries carry `from` (species, seed and colours, so it looks the same everywhere), `crew`, and `body: 'ship'` while aboard. Its species joins `guests`, not `kinds`, so no wild herd of it appears on the new world. Where it cannot stand (open sea) it stays inside. `node tools/companion.mjs geet 4` plays the whole journey on world 4.
40. `tools/browser.mjs` takes over the place of a run that was cut off, instead of waiting five minutes for it.

**Ideas, not started:** giants called down at a lit lantern; companions that refuse lava or ice; the companion visible inside the cockpit; in-game tips for winning light back.
**On the private page since 2026-12-31:** everything up to point 40. Ask the owner before each update of the page.

41. Several agents may now work on this repo. What is happening now, the owner's decisions and the open questions live in `PROJECT_CONTEXT.md` on the branch `memory` (see `AGENT_WORKFLOW.md`). This file stays the technical record.

42. The verdant warden (`wardens/verdant.js`): an arch of braided roots that walks, then a crouch on four legs, then an upturned crown. Its own attack, `roots`, runs lines through the ground that break out from the warden outward. Limbs are instanced tubes (`tubes.js`), a new kind of batch in `Fx`. Wear must run smoothly from piece to piece of a limb, or it ends in a clean cut in front of the camera.
43. On the built-in chip roots first cost 2.5 to 3 ms more than the old slabs. The cost was painting hidden pieces, not vertices: skipping back sides, drawing the nearest pieces first (`sort()`) and reading the noise once on low brought it level (24.9 against 25.2 ms a frame, 9.3 against 9.3 on the fast chip).
44. Plug-in point for wardens: `action.js` and `quell.js` name no world any more. Proved by comparing whole fights slice by slice before and after, near and far, on both danger settings: identical. The six worlds without a warden of their own have a small file that shows the common one. `node tools/quell-shots.mjs acts day --world=ember` shows every move by the real rules, `node tools/fight.mjs 4 .6 110 --world=ember` plays the fight in the real game.
45. Each warden decides how close the traveller can get (`skirt(e)` in its file), asked by `game.js` every frame. The common one and verdant keep the old widths of 5.6, 6 and 4.2 m. At 0 the obstacle is left out altogether: `player.js` adds 0.3 m to every obstacle, so a width of 0 alone would leave an invisible pole.

46. All seven wardens are built and joined: ember a bell on legs of basalt (`toll`), glacial a crown of ice (`gyre`), archipelago standing water (`drag`), dune fins under the sand (`breach`), lumen a flower of dark petals (`dusk`), barren stones that close in (`close`). Each has three shapes, its own attack and its own test, `tools/test-warden-<world>.mjs`.
47. The fight stood still for one to three seconds in its first moments, most often on the ember world. It was not the wardens: Chrome was building shaders for the fades behind the fight bar and the dials (see the fact above). The banner that names the warden did the same just before it rose. With layers of their own the longest frame of a whole ember fight is 35 ms, against pauses of 0.9 to 3.3 s before.
48. The fight camera stands up to 3 m further back from a warden wider than 6 m. Lumen filled the picture for 93% of a fight, now 28%; the others did not change. `tools/test-warden-eye.mjs` measures this for all seven and fails with the old camera. A penalty for standing close to the warden was tried too and changed nothing, so it was left out.
49. Lumen still stood still after entry 47, up to 2.8 seconds. Two more causes. The ring that closes around an enemy and the label of a sign fade as groups, inside the layer of the sign; that needs a picture within the picture, and Chrome built the shader for it in mid-fight. Both have a layer of their own now (`will-change: opacity`), and so has every part of the display. Beyond that there is a rehearsal behind the loading screen: `rehearse()` in `ui.js` runs a second, nearly invisible interface through a fight, and `Action.rehearse()` draws one shade, one wisp, the warden of this world and every light move. Loading still takes 11 to 12 seconds. Result: the first 12 seconds of a fight had no frame over 60 ms on any of the seven worlds. How the part was found: hide one part of the display at a time and list the `createGraphicsPipeline` lines of a trace; that does not depend on timing.
50. Whole fights showed two more causes of a standstill, on dune and archipelago. (a) A warden's own drawing programs were built when it rose, 1.8 and 2.5 seconds of driver work on dune. `Action.greet()` now draws it on arrival, 50 m below the ground ahead (behind the eye the clear water of archipelago was left out, and cost 0.7 seconds when it rose), until `g.waiting` (programs asked for and not finished) is empty; under a second, once per kind of world. (b) The blurred shadow of the sign labels: a label changes its width all the time, and Chrome built the blur in mid-fight, 1.3 seconds in the trace that caught it. The labels have a plain soft edge now. Result: the last whole fight on each of the seven worlds, three on archipelago and two on dune, had no frame over 80 ms except in one slow stretch. A freeze also raised the average frame time and made the game lower its sharpness; steps of sharpness alone cost no pause (14 measured).
51. The seven wardens on the built-in chip at low quality, ms per frame over the three stages, own look against the common one: barren 17 to 19 (15 to 18), dune 21 to 23 (22 to 24), verdant 28 to 31 (27 to 32), lumen 28 to 32 (29 to 30), glacial 29 to 33 (25 to 28), ember 28 to 36 (26 to 27), archipelago 30 to 35 (32 to 34). Three single readings of 43 to 49, two of them with the common warden, are left out as strays. The world costs most of it. A scripted player also won a whole fight against each of the seven at night, with no errors.
52. Tips for new players (the owner had to ask how these things work). `tips.js` holds every lesson: `fightTips` and `roamTips` say which moments call for one, `Tips.step` shows one at a time for at least 3.2 s, and `save.taught` remembers what is understood, so it never comes back. New: why the light comes back beside a lit lantern, drawing light from a lantern, what to do when it is low, why one falls, that the flame grows only within 50 m, the slip with C, a warning before the last lantern, the star chart at 100 light, and that a warden takes full damage only while it rests (40% otherwise), with a call to strike at that moment until three openings were used. Leaving a fight too far now says so. The hints setting turns the lessons off; warnings of a warden's attack and of storms stay. In a fight the line is larger. A new lesson is one entry in the list; `test-tips.mjs` checks length, names and timing.
53. The star chart led nowhere back: `neighbours()` only gives nine new stars, and none of them ever leads to the star one came from or to the first one. `reach(seed, visited)` in `universe.js` now adds both. `save.visited` holds, for every star, the seed it was first reached from (older saves hold 1 everywhere, which is the first star), so any route can be walked back and out again. Direction and distance come from adding up the hops; a star further than the chart's edge sits on the rim. The nine neighbours are the same as before. `test-chart.mjs` walks 12 jumps out and back, and tries older and damaged saves.
54. **Creatures with character**, 2026-12-31 (branch `feature/creature-character`). Seven temperaments from the animal's own seed, so the same animal always has the same one; a separate random stream leaves existing herds unchanged. Playing dead and hopping are drawn only (`flop`, `lift`, `tip`, `shut` in `animal.js`), the pose underneath goes on. The grass has a second uniform, `uPatch`, that presses it flat around the pebbles. Pebbles are saved on the friend record as `stones`. Found on the way: a grazing youngster could stroll through the traveller; now it keeps its distance. Pitfall: `col` in `Kit.orb` must return an array around the colour (`[rgb]`), otherwise the thing is black. Checks: `tools/test-quirks.mjs`; pictures: `tools/quirks.mjs faint|thief|ape|pebble <species>`.
55. **The base for the seven flames, with the first one**, 2027-01-01 (branch `feature/flames-base`, step 1 of `docs/FLAMES.md`). One file per flame in `game/js/flames/`; `action.js`, `player.js` and `game.js` only offer hooks and never name a flame. One with `built: false` cannot be won and is never asked; one that throws is reported once and the game goes on. New in `action.js`: stun, drag (the only thing that slows a warden), rings that follow one another, a long slip, lights that float, a blow that can be softened (never the weather), and the flame a warden leaves: where it fell, or beside the nearest lantern for older saves and with danger Off. In `player.js`: a second step in the air (4.5 m; holding on hands over to the jetpack), a slow glide, running on water, panes to stand on, seven small lights on the pack in the colours of the flames. In `save.js`: `flames`, `order` (lanterns as they were lit), `ended`. **Driftlight** (lumen): the third sweep leaves a light worth 5; with no foe near, up to six drift along and light the night. Pitfalls: the effects of `quell.js` turn every colour into fire, so flames draw through `flames/common.js`; at night the eye opens and the same halo looks three times as large; `A.slow` was already the traveller's own speed factor, hence `drag`. Cost of Driftlight with six lights: nothing measurable on the RTX 3060, and on the built-in chip less than the noise between two runs (1 ms more in one, less in the other). Tests: `test-flames.mjs` (51), `test-flame-lumen.mjs` (24), `flame-kit.mjs` for the other six.
56. **Hollow step and Undersand**, 2027-01-01 (branch `feature/flames-step-slip`, first pair of step 2 of `docs/FLAMES.md`), each in its own file; no shared rule changed. Hollow step: a six-sided pane of light that breaks under the boot, and wings of light while gliding on an empty jetpack. The step tops out at 5.9 m measured from the ground; the closing circle of the barren warden reaches 7 m, so it still catches. Undersand: 8.6 to 9.1 m at 30 to 144 frames a second, bends round a warden, stops before water and walls, and stays an ordinary slip above 0.7 m or within 1.6 s. New in `flames/common.js`: `soft(col, a)`, because `fire()` in `quell.js` turns a faint wide strip red. Checked: all 23 test files and `test-fauna --real` (122) pass; real last fights won by the stand-in player on barren (69 s) and dune (83 s with the flames, 74 s without, one run each). It never used the second step, so that is tested only by itself. Cost: no measurable difference on either chip. `tools/flame-moves.mjs` takes the pictures, `tools/wardenflame.mjs` now takes a world, flames and a time limit.
57. **Smooth on less power, riding that follows the view, full screen**, 2027-01-01 (branch `feature/smooth-low-power`). `pace.js` measures the time of each frame and moves through High, Medium, Low and Very low; `R.level(name)` switches while playing. Below 30 frames a second, and only there, the picture gets a little softer (0.86, then 0.74). A change that buys no speed is taken back. A level chosen by hand stays. Battery saver: off, on battery (where the browser says so) or always; holds 30 frames a second. New level `lowest`. New fourth shape for every animal (`thin` in `kit.js`), half the triangles or fewer, used far away and for shadows: a herd cost as much on Low as all the grass. Built-in chip, 1440x810, start view, all levels in one run with the owner's browser open beside it, card time per frame: High 62 ms, Medium 40, Low 30, Very low 23. In the real game at 1600x900, started too high on purpose, Auto went from 13 to 36 frames a second in 9 s and stayed sharp. The saver reached 26 a second there, not 30: that chip was too busy. Not measured: the fast chip on its own, and on battery. Riding: the animal turns to the view within about 0.65 s without overshooting, turns on the spot when standing, and tries lines to either side before it slows for a tree. The camera did not know the trees around a rider, only those where they got on; fixed. Full screen: O, the menus or Settings, offered only where the browser allows it; Esc then still belongs to the game where the browser can do that. Checks: `test-pace.mjs` (24), `test-fauna.mjs` (102).
58. **Music that takes turns, and the warden's score**, 2027-01-01 (branch `feature/music-rotation`, `audio.js`). Every place has three pieces (`verdant`, `verdant2`, `verdant3`) with their own key, pace and instruments; each lasts a little under three minutes, then 4 to 9 s of quiet, then the next. They never change in a fight or while the bells of a lantern ring, and a place goes on with its next piece when one comes back. The warden's score (`warden`, `warden2`, `warden3`) has a part for each of its three shapes at 84, 96 and 108 beats a minute: low strings, a deep choir, horns that grow into the next chord, drums written as strings of digits (`war`), and a key that depends on the world. `game.js` passes `warden: 1..3`. It ends within two seconds, and the world's music returns after 3.5 s. Measured: 6 to 9 dB louder than calm music, no clipping (highest 0.49), still a sixth of its strength between 250 and 1000 Hz so that laptop speakers carry it. Nobody has judged it by ear yet. Checks: `test-audio.mjs`; `tools/hear.mjs` renders any piece, or `fight` from calm to calm, into a sound file and measures it.
59. Gas giants say that they have no ground: the owner flew around one looking for a place to land. The label reads "Gas giant, no ground", and the lesson `tip.gas` names the nearest world to land on (`port()` in `game.js`), once. Idea for later, not decided: something of their own, such as a lantern above the clouds.
60. **Led to a lantern of your choice**, 2027-01-01 (branch `feature/lantern-guide`). `guide.js`: `places` lists the lanterns of a world, dark and near ones first, and the ship; `sight` puts the mark of what lies behind the curve of the world on the horizon, in the direction to travel; `seek` finds the easiest way on foot (A* on a 9 m grid, 420 m ahead, 110 heights a frame) round cliffs, deep water and lava; `Guide` keeps the trail fresh and draws it. Lanterns are 20 to 1400 km apart, so beyond 4 km the trail leads to the ship. Single file did not work for the trail: on open ground it hides behind the traveller, so it became two rows. The choice is saved (`goal`) and ends when the lantern is lit, or when you stand beside a lit one. Measured: 42 of 42 simulated walks arrive, no cost seen on the built-in chip (26 to 27 ms a frame with and without, one run). A flight of 606 km takes over 10 minutes low down and about one from 20 km up, hence the lesson `tip.climb`. Tools: `guidetrip.mjs` and `guidelook.mjs` take the pictures, `guidefly.mjs` times flights. Played in the real game with scripted keys and mouse, in three parts: 895 km from the choice to the far side in under two minutes at 24 km up (`guidewhole.mjs`), the landing 172 m from the lantern, and the last 120 m on foot to the lit lantern (`guideend.mjs`). The trail hides in the fight and ends when the lantern is lit. Seen on all seven kinds of worlds (`guideworlds.mjs`); on snow and pale rock by day the flames needed a deeper colour and about twice the light. All 25 test files pass. **Still open:** the page.

## Where it stands (2026-12-29)

**First complete version.** Landscapes, skies, 18 species, fights, riding, saving, sound and menus are all in `build/farlantern`. `art/land` and `art/sky` are fully merged and kept only as history.

**Checked after the merge:** models 2857, sound 1230, menus 281, movement 68, fights 117, animals 96 (122 with the real species) and saving all pass. The real game starts in about 13 s with no error. Scripted play with real buttons: scan, relight, befriend, ride, take off, reach space, star chart, jump to a new system, and a warden fight to its second stage. Every home world was rendered by day, most also by night.

**Not checked:** playing by hand, first-person fights, wisps against the ship, Xyphorath packs in fights, the worlds of other systems on the ground, medium quality.

**Known faults**
- The Kilnwalker's rider is small, because the animal is 8.6 m tall.
- Planet labels overlap when several worlds lie in the same direction.
- Archipelago's third stage once ran at about 10 frames per second for 1.3 seconds (frames of 80 to 130 ms). An earlier fight there and one on glacial had such a stretch too. The cause is not known; the card was not especially hot. It did not come back in the three fights after that, nor could a render of another session explain it.
- The camera passes through tree crowns when riding a tall animal.
- Barren's third shape looks loose, and glacial's low sweep is its weakest view.
- Nights on the volcanic world are dark in the foreground, though no longer black; the ground around an unlit lantern stays very dark.
- Members of a herd look alike.
- Seen from orbit, round lakes in a regular pattern look like punched holes. Shore reeds look like bent plastic strips up close.
- Xyphorath's front legs can jump 92 cm in one frame at full run. The Veil strider cannot be ridden yet.

## Next steps, in order

1. The owner plays the private page and says what to change.
2. The known faults above and the rest of `docs/JOINING.md`.
3. The seven flames and the dark star: a power from each warden, a last fight and an ending. The plan is `docs/FLAMES.md`, second version, with the changes the owner approved after a review (`docs/FLAMES_REVIEW.md`). The base, Driftlight, Hollow step and Undersand are built. Next pairs: Stillness and Clearwater, then Rootlight and Toll.
4. Later: a trial of a Blender-made warden.
