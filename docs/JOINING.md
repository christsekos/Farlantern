# Joining fixes still to do

Collected from the part checks. Line numbers may have moved, and later work may already have fixed some items, so look before changing anything.

## fauna
- game.js placeStart(): in the new-game branch call `this.fauna.setBody(o.b)` and then `this.fauna.welcome(o.d, o.f)` (o = this.startAt) after the player is placed. Still missing; without it no large animal is near in the opening view.
- game.js relight(): remove the lines that set a.want.call = 1 on every animal and later reset it to 0. Fauna already answers when ctx.awake turns true, and it overwrites want.call every frame.
- game.js save/load: only s.friends[key] = 1 is stored, so a befriended animal is lost on reload. Store fauna.friendList() and [...fauna.seen]; after setBody call fauna.restore(list) and refill fauna.seen.
- game.js act(): pass `focus: a` in ctx while the player holds E on an animal, so it stands still and faces the player.
- game.js: fauna.events (breach, splash with pos and size) are not used. They need a splash sound and some spray.
- creatures/rig.js Gait.step: `run > 0.5 ? 1 : 0` switches the leg phases to a gallop in a single frame, and bodies jump by up to 1.3 m. Keep this.gallop and move it towards 0 or 1 by c.dt * 1.6 per step, then use it in the mix. In a trial copy the worst step fell from 131 to 24 cm (crystalback), 100 to 32 (hollowcrest) and 67 to 43 (xyphorath), and no species got worse. Also anticipating the landing feet in settle() helped the wader (64 to 6 cm) but made a running xyphorath worse (6 to 36 cm), so do not add that without more work.
- creatures/species/hollowcrest.js: its dry build takes 93 to 174 ms every time and blocks setBody, which gives a visible hitch on entering dune and lumen worlds. All other species take 0 to 12 ms. Please make the dry path cheaper or cache it.
- creatures/species/index.js imports every species statically, so one syntax error stops the whole game from loading. Consider a loader that skips a file that fails.
- creatures/species/strider.js still has no `ride`, although it is the main land animal of the opening world. Adding ride:{bone, at} would give a land mount there.
- math.js and creatures/rig.js still use Math.hypot in two places each. The previous agent measured about 53 ns against 14 ns for Math.sqrt and about 14% less fauna time in a trial copy; I did not repeat that measurement.
- creatures/animal.js write() allocates arrays on every call and was about 10% of the fauna profile. It could reuse them.
- docs/GAME.md, fauna.js row: add events, welcome, alarm, command, friendList, restore, seen, canRide, ride, seat, ctx.eye, ctx.focus and ctx.awake. Also note that draw() may push up to two lamps into R.lights at night, so R.lights must be cleared before fauna.update() and fauna.draw() called after the other lights are pushed.
- creatures/species/xyphorath.js: the previous report said its leg contact points moved to y = 0.67 and 0.35. I did not re-check whether the hands and feet sink; its owner should.
- Resolved since the last report: hollowcrest.js now has the name 'Pæonixum'.

## move
- game.js line 121 skips S.draw(dt) in cockpit view while flying, so the modelled cockpit, its light and the entry heat never show. Call S.draw(dt) always; the eye point sits inside the model. Still open.
- props.js canopyMesh() needs the see-through surface installed by props.fineProps(R), and neither game.js nor renderer.js calls it. After R.init add `R.fineProps = Props.fineProps(R)`. ship.js draws the glass only when R.fineProps is true. Still open.
- input.js line 20: arrow-key look adds a fixed 0.028 / 0.022 rad per frame, so it turns faster at higher frame rates. Multiply by dt*60. Still open.
- game.js line 139 (hear): the player's 'jet' and 'scorch' events have no sound. P.hot (0..1) could also drive R.hurt.
- game.js line 95 ignores the result of S.land(). When it is false, show a short message from S.landFail ('gas', 'high', 'lava', 'steep'); F now silently does nothing.
- species/wader.js (Tripod wader): the saddle bone jumps up to 76 cm in one frame at its run speed on real terrain. Likely the body drop in Gait.settle in creatures/rig.js; not traced. The riding camera smooths it, but the rider visibly hops with the bone.
- terrain.js: the surface has true vertical steps (measured 24 to 91 m of height over less than a micrometre on barren, dune, lumen, verdant and archipelago worlds). The crater and spire terms change abruptly where the nearest cell in cell() changes, which I believe is the cause. Movement now copes, but the mesh will show sheer, stretched walls. Fading each feature to zero before its cell border would remove them.
- fauna.js: a rideable sea animal (Tide leviathan) restored on dry land sat 15 m below the ground with its rider at 0.6 m/s. My test script forced this; normal spawning may prevent it. A guard in ride() or canRide() would be safe.

## sound
- game.js: Sound.prepare() is never called. Call it during boot(), for example at the 'Charting the system' step; otherwise start() does that work (about 240 ms) on the first click.
- game.js hear(): S.set() does not pass seed or lit. Add seed: b.seed and lit: b.lanterns.filter(l => l.lit).length. Without seed, all worlds of one biome share the same motifs and chords.
- game.js hear(): also pass menu: ui.open ? 1 : 0, landed: H.landed ? 1 : 0 and, if wanted, under when the camera is below the water. The menu softening and idle engine exist but are never used.
- game.js hear(): danger is fixed at 0. When action.js arrives, pass action.danger; the music then reacts within about a second.
- game.js hear(): third: P.third is also used in the ship. Use third: mode === 'ship' ? !H.cockpit : P.third, or the inside and outside engine sound will be wrong.
- game.js hear(): the ship event 'scrape' is mapped to 'land'. Map it to 'scrape', which has its own sound.
- game.js hear(): Player emits 'scorch' on lava, but the map drops it. Add scorch: 'scorch'.
- game.js hear(): Player landings are always played at the default strength. Pass speed: clamp(P.impact / 12, 0, 1) for 'land' and 'splash', and run for 'step'.
- game.js hear(): the step surface is b.kind, which audio.js now understands, but beaches, rock, snow caps and shallow water all sound alike. Passing a real surface name would be better.
- docs/GAME.md, audio.js row: add the state fields seed, lit, jet, under, menu, landed; Sound.prepare(); dispose(); and the effects scrape and scorch.
- tools/browser.mjs (reported by the earlier author, seen in the code by me): if Chrome needs more than 20 s to start, open() throws without killing the Chrome it spawned. Add ch.kill() in that branch and a longer limit.

## ui
- game/js/game.js, photo mode (seen again in the real game): pressing P opens and closes it in the same frame, because openPhoto() leaves KeyP in input.hit and flyPhoto() then resumes. Fix: this.input.hit.delete('KeyP') in openPhoto().
- game/js/game.js, action layer: pass fight: action.fight, gather: action.gather, danger: action.danger and hint: action.hint || the current hint to ui.hud(). Project action.marks() into markers, keeping id, kind, name and k and adding x, y, on and dist. On a 'hit' event call ui.hit(angle, e.k), with the angle measured from the view direction to e.from, 0 ahead and clockwise.
- game/js/save.js: DEFAULTS has no danger key. Add danger: 'full' so the Danger row appears in settings and is saved, and have game.js pass it to Action.
- game/js/input.js and game.js: bind the light tools (sweep, gather and wave, turn, burst), then add them to CONTROLS in ui.js. Mouse2 is already used for scan in game.js, while the hint in action.js says 'Right click just before a blow lands to turn it back'.
- game/js/input.js and game.js: KeyX is both the ship brake and scan, so one press in the ship does both.
- game/js/game.js, photo time: the slider reads and writes the phase of the world clock (W.t / DAY), not local time of day, so it does not match the sky. Convert to local solar time (0 midnight, 0.5 noon) both ways.
- game/js/game.js, lantern markers: lanterns 546 to 803 km away are marked on foot and in low flight, which crowds the lower edge. Consider only the nearest few, or a range limit on foot.
- game/js/game.js see(): add key to the ui.discover() call so a card can show the right engraving. Without it the species is looked up by name.
- game/js/creatures/species/hollowcrest.js: the display name is still 'Hollowcrest', while PROJECT_MEMORY.md decision 18 says it must be 'Pæonixum'. Until then, looking the species up by its new name finds no portrait.
- game/index.html: the Google Fonts link has no Figtree italics, so ui.css imports the fonts itself. Add the italics to the link and drop the @import to save a request.
- Publishing: ui.js starts a module worker from its own URL to cut the engravings. If the game is ever bundled into one page that worker cannot start, and it falls back to the main thread or to rosettes.
- docs/GAME.md: the UI row could record the additions marked (+) in the api field.

## models
- game.js, start(): right after `await R.init(...)` add `Props.fineProps?.(R);`. Without it the canopy glass is never drawn and ship.js's `panel: 1` draws a brick grid over the hull. Tested live in the running game: returns true, console clean.
- game.js, boot() and lanterns(): build `this.M = Props.lanternModels(R.g)` once. In lanterns(), replace the hand-written pushes of bodies and the light (the `if (d < 5000) {...}` line) with `Props.drawLantern(R, M, L, k, this.clock, cam.pos, { glow: br, body: b });`. Keep the beam code. Now the petals never open and hide the heart, and parts jump when a lantern is lit after long play. drawLantern pushes its own light, so remove the game's.
- game.js, frame(): `if (mode !== 'ship' || S.landed || !S.cockpit) S.draw(dt);` skips the ship in cockpit view, so the pilot never sees the cockpit. Change it to `S.draw(dt);`. I drew it that way in the running game by day and night: the view is clear, the displays are lit, no errors.
- player.js, dismount() (about line 64), a real bug: the comment `// from a flying animal you drop, and can use the jetpack` is on the same line as the code after it, so `this.mode = 'air'; this.grounded = false; this.air = 0; this.lock = 0; this.gAlt = h; this.a.feet = null; this.aim(); this.hopped(old);` never runs. Put a line break after the comment, and check that `old` is defined there.
- player.js, stand() (about line 210): the same fault. `if (t < 0.01) return { F, p };` is swallowed by the comment before it. Put a line break after the comment.
- player.js: after `this.write()` in animate(), set `this.cloth ||= {}; this.cloth.speed = this.speed; this.cloth.wind = <0..1>;` and call `Props.poseCloth?.(this.bones, dt, this.cloth);`. write() copies bone 0 into bones 11-15, so the call must come after it. Without it the legs can pass through the coat.
- player.js, draw(): the heat tint `[1 + this.hot, ..., 0]` has strength 0 in its fourth value, so the shader ignores it. Use for example `0.6 * this.hot` as the fourth value if the suit should glow on lava.
- ship.js, draw(): push the hull with `panel: 0`. With fineProps active the value does not matter; without it the brick grid is plainly visible.
- Optional, game.js or player.js: feed LANTERN.solids (turned into world space with the lantern's frame) to `player.solids`, so the explorer cannot walk through the petals and the bowl.
- renderer.js, drawBodies(): it uploads 16 bone matrices for every body in the main pass and three shadow passes, even without bones. Skip uBones when `b.bones` is missing, and skip bodies outside a cascade.
- renderer.js or the cloud pass: clouds are drawn over nearby tree crowns while the camera moves. Seen in several pictures.
- crystalMesh is not used by the game; planet crystals come from crystal() in meshes.js. Its owner can decide whether to switch; lod 1 and 2 exist for distance.
- Optional, shaders.js: FINE_GLSL could be merged into PROP_FS. Whoever edits PROP_FS should run tools/test-props.mjs, which fails if the patch no longer fits.
- tools/browser.mjs: the previous agent saw Chrome miss the 20 s start limit twice on the busy machine. A longer limit or one automatic retry would help, and it should end the child process when a start fails.

## creatures (from the builders of the last eight species, 2026-12-28)

Reported by the agents that built them. Items marked "unconfirmed" are their guess at a cause.

**Movement (`rig.js`)**
- `Gait.step`: the foot pitch factor jumps from 1 to 0.35 halfway through each swing, so ankles snap. Geet and Windharrow work around it.
- `Gait.step`: setting off mid-swing, or a change in ground contact while slowing, moves a foot part of the way in one frame.
- `Gait.settle`: when a planted foot gets out of reach the whole body drops in one frame (about 0.27 m measured on Windharrow; Pæonixum showed the same kind of fault in a made-up test).
- `Gait`: in a hard stop a planted foot can stay behind beyond the leg's reach. Lifting an over-stretched foot would fix it.
- `Pose.reach`: one pole vector sets both the current and the rest bend, so a pole that turns with the limb twists the skin.
- `Chain`: segment lengths ignore the bones' own scale, so a much shortened tail buckles at the tip.
- The change from walk to gallop could have its own rate per species; long legs need it slower.
- `animal.js`: `c.turn` reaches `pose()` unsmoothed. Ease it once there instead of in each species.
- `wader.js` moves its own foot targets for feeding and resting (`l.w`, `l.now`, `l.sw`, `l.off`). Check both if `Gait` changes how it stores feet.

**Skin and light (`skin.js`, `studio.js`)**
- Pass the region id as a flat value: interpolated and rounded, it leaves jagged slivers of a third colour on far models.
- Pupils shrink for friendly calls as well as fear, which looks startled. Let a species choose.
- `studio.js`: bloom takes 24 fixed samples, so small highlights turn into scattered white dots.
- `studio.js`: double-sided sheets turn blue on the back (unconfirmed: shadow uses the normal before it is flipped).
- `studio.js`: `hopper` is treated as a flyer, so its pictures have no ground or shadow. Check whether the game does the same.
- Pale legs and dark skin turn blue in shade; it seems to come from the shared sky light (unconfirmed).

**Animals and rides**
- Pass `blink` and fur length to `pose()`, so modelled eyelids can blink and a frightened animal can puff up.
- A second mesh per world for small herds would let a pair look different.
- Shard bearer's seat moved to `[0, 2.5, -0.66]` on `chest`. Check the rider's pose and camera there, and on Windharrow.
- Windharrow runs at 14 m/s and the pack chases at up to 12.5 m/s, so its rider always gets away. Decide whether that is the reward.
- `stalker.js` exports helpers that `wader.js` and `crystalback.js` use. Move them to a shared file before replacing it.

**Tools**
- `tools/creature.mjs`: report the largest one-frame joint jump per mood, and add a ridden pose.
- `tools/browser.mjs`: a profile can be in use without its lock file, and the start then fails after 60 s. Do not release a lock twice, and retry once.
- `tools/test-fauna.mjs`: "an alarm is a wave, not a switch" fails now and then (seen in 1 of 8 runs).
