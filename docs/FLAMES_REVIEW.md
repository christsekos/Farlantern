# Review of `docs/FLAMES.md`: The Seven Flames and the Dark Star

> Written by Gemini Neon High in Antigravity on 31 December 2026 about the first version of the plan (commit `9c470ed`). The plan has changed since then. Which points were taken is in `docs/FLAMES.md`. Its loading times are estimates, not measurements, and some line numbers are off.

## 1. What I read

### Files read (with exact line counts)

**Required by the brief:**
- `REVIEW_BRIEF.md` — 32 lines
- `docs/FLAMES.md` — 94 lines (read twice)
- `docs/GAME.md` — 46 lines
- `PROJECT_MEMORY.md` — 200 lines
- `.memory/PROJECT_CONTEXT.md` — 122 lines
- `docs/CREATURES.md` — 33 lines
- `docs/JOINING.md` — 44 lines
- `README.md` — 136 lines
- `game/js/wardens/index.js` — 43 lines
- `game/js/wardens/common.js` — 23 lines
- `game/js/action.js` — 571 lines
- `game/js/tips.js` — 56 lines
- `game/js/save.js` — 12 lines
- `game/js/player.js` — 400 lines
- `game/js/game.js` — 257 lines (full file, including `scan()`)

**Additional code and docs read in full to verify claims and warden mechanics:**
- `AGENT_WORKFLOW.md` — 257 lines
- `game/js/wardens/verdant.js` — 143 lines
- `game/js/wardens/ember.js` — 161 lines
- `game/js/wardens/glacial.js` — 186 lines
- `game/js/wardens/dune.js` — 158 lines
- `game/js/wardens/archipelago.js` — 241 lines
- `game/js/wardens/lumen.js` — 176 lines
- `game/js/wardens/barren.js` — 122 lines
- `game/js/wardens/lumen-beam.js` — 94 lines
- `game/js/wardens/barren-close.js` — 56 lines
- `game/js/universe.js` — 188 lines
- `game/js/input.js` — 28 lines
- `game/js/props.js` — 559 lines
- `game/js/world.js` — 51 lines
- `game/js/quell.js` — 499 lines
- `game/js/ui.js` — 529 lines
- `game/js/renderer.js` — 201 lines
- `game/js/fauna.js` — 539 lines
- `game/js/planet.js` — 124 lines
- `game/js/ship.js` — 213 lines

### Summary of every heading in `docs/FLAMES.md`, in order
1. **# The seven flames and the dark star** — Frames the document as an unapproved detailed proposal built on an owner-approved goal, with placeholder numbers meant to be tuned by testing.
2. **## In short** — Summarizes the loop: seven world wardens drop seven flames that deepen seven existing moves with no new buttons, unlock a dark star on the chart, get returned one by one in the final fight, and end with giving away all of your light.
3. **## What stays true** — Locks the project's non-negotiables: original light-based powers, no guns/gore/inventory, permanent progress, all seven obtainable in any order inside the first star system, and out-of-combat utility where the move allows.
4. **## The seven flames** — Specifies all seven flames in a table (in-fight and out-of-fight effects) plus three global rules: inputs and timing never change, wardens resist hard holds/stops, and warden shells scale up +8% per flame (to +50%) to preserve 60–90 s fights.
5. **## Winning a flame** — Describes collecting a floating coloured flame with Hold E after a warden burns, lighting one of seven pack windows, showing a single-use tip, granting 30 light for repeat wardens, and placing waiting flames at lanterns on already-awake worlds for older saves.
6. **## The dark star** — Introduces the endgame destination: an unlit star near the centre of the chart (100 light jump), a sunless black-glass plain with a 60 m ring of seven biome-shaped empty lanterns, and the wordless reveal that the Quell is cold starved light rather than evil.
7. **## The last fight: about 5 minutes** — Details a three-act finale (Act 1: return flames at lanterns during a shapeshifting warden's rests, choosing which powers to give up; Act 2: fight bare-handed while the warden dims the safe circles; Act 3: hold E to drain light to zero and relight the star) plus retry and Danger-Off behaviour.
8. **## The ending: about 80 seconds** — Outlines the post-climax sequence: heartbeat darkness into first sunrise, camera rising as awakened worlds turn toward the new star, lit lantern names scrolling in the sky in lit order as credits, waking by your first lantern with the new star permanently in every sky, all seven powers restored, and replayability by sitting at the star.
9. **## How it is built** — Maps a six-step parallel implementation plan starting with a shared foundation and Gleaning proof, followed by six isolated flame modules, `darkstar.js`, `wardens/last.js`, `ending.js`, and integration, while enforcing `rehearse()` pre-warming, a 1 ms GPU frame cap per flame, automated tests/screenshots, and minimal edits to `game.js` during `feature/creature-character`.
10. **## To be measured** — Lists three tuning checks for testing: whether 35 lanterns and 7 wardens stay under ~6 hours, whether seven flames trivialize the fourth lantern, and whether players intuitively grasp returning flames without repeated text.
11. **## For the owner to decide** — Puts three open design calls to the owner: whether powers are given back during the last fight, whether they return afterward, and whether the Quell is revealed as cold rather than evil.

---

## 2. Verdict

The core frame of this plan—seven flames deepening the seven moves you already know, paid back one by one at a sunless black-glass star before you give away all your light—is genuinely strong and fits Farlantern's voice. As written, however, the middle of the plan under-delivers on both feel and fairness: three flames are dead outside combat, two break the input or balance of existing warden fights, and the seven-world road to the star risks turning exploration into a 35-lantern chore. The technical plan also hides several real collisions with the current codebase—most sharply `Space` jumping versus jetpack, the 8-light renderer cap on a seven-lantern ring, one-way star-chart warps away from Halcyra, and the GPU stall risk of loading seven warden rigs into one last boss. With sharper flame designs (every one joyful in the open world), a single-vessel last warden whose ring actively joins the fight, and a cleaner handoff in Act One, this can move from a solid checklist into an ending players talk about for years.

---

## 3. What is strong and must stay

- **Zero new buttons; seven flames for seven existing verbs.** Farlantern's controls are already tight and readable. Deepening `Q`, `Right click`, `R`, `C`, `Click`, `Space`, and `Hold click` preserves muscle memory, keeps the HUD uncluttered, and ensures a player who ignores mechanics can still play normally.
- **Diegetic progress on the explorer's back.** Seven glowing windows on the pack (instead of a checklist or inventory screen) fit the game's wordless craft and give players a constant visual reminder of where they have been—and an unforgettable visual gut-punch in the finale as they dim one by one.
- **The wordless reveal that the Quell is cold, not evil.** Farlantern is a game about befriending creatures, lighting lamps, and restoring warmth to lonely worlds. Ending on mercy and warmth rather than triumphantly killing a bigger monster makes the entire journey cohere retroactively.
- **Act Three: holding E to drain your own light to zero.** This is the best single design beat in the entire document. Every hour before this moment trains the player that `0 light = falling`. Asking them to watch that meter drop to zero by their own hand turns the UI itself into storytelling—without a single speech.
- **Lit lantern names scrolling in the sky in lit order as credits.** Because every player lights worlds in their own order, this produces a genuinely personal ending that celebrates exploration instead of a generic staff roll.
- **Support for Danger Off and preserving returned flames on a fall.** Never punishing a player with lost progress on the final encounter—and letting peaceful explorers experience the whole dark-star ritual—matches the owner's fixed rules.
- **Parallel module architecture (`flames/index.js` + per-world files).** Following the `wardens/` pattern keeps merge conflicts low and lets agents iterate independently once the shared hooks are properly designed.

---

## 4. Problems

Ranked worst first.

### 1. **Hollow step (`Barren`) contradicts the plan's own input rule AND collides with jumping and the jetpack**
- **What goes wrong:** The plan states *"A flame changes what a move adds, never how it is pressed or how long it takes."* Yet Hollow step adds *"Hold Space on the ground, let go, and leap about 25 m high."* In the current code, pressing `Space` triggers a jump on the very first frame (`want = 0.14`, calling `leap()` immediately). Detecting a "hold on the ground and let go" forces you to either delay normal jumps until key-release (destroying jump responsiveness across the whole game) or trigger a tiny hop before charging. Worse, a mid-air second jump on `Space` collides with jetpack arming (`this.armed` turns `true` on a second `Space` press in air or after `0.3 s` airborne, and holding `Space` fires the jetpack). On top of that, a 25 m super-leap plus a mid-air jump trivializes almost every ground-bound warden attack in the game: `common.js` `low` (`off < 1.1`), `ember.js` `toll` (`off < 1`), `lumen-beam.js` `dusk` (`off < 0.8`), `archipelago.js` `drag` (`off < 1.2`), `verdant.js` `roots` (`y < 2.6`), and even `barren-close.js` `close` (`y < 7`—you can jump right out of the closing ring instead of stepping into the warm hollow!).
- **Where:** `docs/FLAMES.md` ("The seven flames"); `game/js/input.js` (`read()`); `game/js/player.js` (`slice()`, lines 173–190); `game/js/wardens/barren-close.js` (`close`).
- **Fix:** Drop "hold Space on the ground" completely so normal jumping stays instant. Make Hollow step a crisp **mid-air rebound** triggered by a fresh `Space` press *before* the jetpack fires (capped around +5–6 m rise so it clears ground rings cleanly without escaping `barren`'s `close` or `dune`'s `breach`), and give its out-of-combat utility to a **slip-vault** (pressing `Space` during a Slip/sprint) or **low-gravity glide** that uses zero jetpack fuel while descending, keeping jump timing 100% untouched.

### 2. **Clearwater (`Archipelago`) breaks combat risk/reward and does nothing outside a fight today**
- **What goes wrong:** Burst (`R`) costs **4 light** on a **2.5 s cooldown** (`TOOL.burst`), whereas warden attacks deal **9 to 13 light** (`9`–`13` in `verdant.js`, `ember.js`, `glacial.js`, `dune.js`, `archipelago.js`, `lumen.js`, `barren.js`, `common.js`). A 6-second damage-absorbing shield means pressing `R` lazily before any telegraphed move yields a **+5 to +9 light profit** with zero timing skill. It obsoletes Turn (`0.22 s` parry window) and Slip, and lets players casually tank `close`, `breach`, `toll`, or `dusk` every 2.5 seconds. Meanwhile, its out-of-combat pitch (*"No cold water or lava hurts while it lasts, if such harm is ever added"*) is a hollow promise: `player.js` `scorch()` bounces you off lava with **zero light loss**, and cold water harm does not exist. Also, in the ship, `R` is pulse drive, not Burst (`Mouse0` fires Burst in `game.js` `tools()` line 139).
- **Where:** `docs/FLAMES.md` ("The seven flames"); `game/js/action.js` (`TOOL.burst`, `burst()`, `blow()`); `game/js/player.js` (`scorch()`, line 214); `game/js/game.js` (`tools()`, line 139).
- **Fix:** Replace the 6 s free-absorb shield with a **short resonant crest (~1.8 s)** on Burst that **halves** an incoming hit and knocks close shades back (so a warden blow still costs 5–6 light + 4 light burst = worse than dodging/turning, keeping it a clutch recovery tool rather than a skill-free replacement for Turn). Give it a real, immediate out-of-combat joy: **skimming across water and lava without sinking or bouncing** for 6 s—and in the ship, a bright wake surge on `Mouse0` that sheds wisps and skips smoothly over waves.

### 3. **The 35-lantern road and one-way star-chart jumps risk fatigue and soft-locking Halcyra**
- **What goes wrong:** Two separate problems collide here:
  1. **Pacing fatigue:** Earning all 7 flames requires lighting **35 lanterns** (28 standard multi-wave lantern sieges + 7 wardens). Every world repeats the same 4-lantern warm-up before its unique warden appears. The plan's only hedge (*"the later lanterns of a world get shorter fights"*) treats the symptom instead of making carrying flames transform the journey itself.
  2. **One-way star-chart trap:** `docs/FLAMES.md` relies on all 7 biomes existing in Halcyra (`seed === 1`) and on older saves picking up waiting flames on already-awake worlds. That is true in `makeSystem(1)`, **but `universe.js` `neighbours(seed)` (line 153) computes `hash(seed, i, 808) % 999983 + 2` — every neighbour seed is `>= 2`!** Once a player warps out of Halcyra, they can **never** jump back to Halcyra (nor to any previously visited system where an already-awake world's waiting flame was placed), and random systems do not guarantee all 7 biomes!
- **Where:** `docs/FLAMES.md` ("What stays true", "Winning a flame", "To be measured"); `game/js/universe.js` (`neighbours()`, line 153); `game/js/ui.js` (`Chart`).
- **Fix:** (a) Always allow warping back to **visited systems** (or pin Halcyra / systems with uncollected flames on the star chart). (b) Make the flames you already hold meaningfully speed up or vary earlier lanterns (see Idea 2 in Section 7), and show the dark star on the chart **as soon as you hold your first flame** (locked with 7 dim sockets) so players feel an active pull toward the ending from hour one instead of wondering why they are clearing world #5.

### 4. **Act One of the last fight has a frustrating timing trap and an unclear strike-vs-return loop**
- **What goes wrong:** In `action.js` `warden()` (line 194), a warden's `rest` lasts **1.7 seconds** (`if (e.t > 1.7)`). In Act One of the last fight, the lanterns sit around a **60 m diameter ring** (30 m from center). Running even 12 m to a lantern at sprint speed (`9 m/s`) takes `1.3 s`, plus **1.2 s** holding `E` = `2.5 s`—the warden has already finished resting and hit you in the back before the flame goes in! Worse, the plan says *"Each time it rests you may strike it, or run to a lantern and hold E for 1.2 s."* If returning the 7 flames is what ends Act One, striking the warden during rests is either a false trap that wastes the opening or forces a hidden HP bar the plan never defines.
- **Where:** `docs/FLAMES.md` ("The last fight: about 5 minutes"); `game/js/action.js` (`warden()`, line 194).
- **Fix:** Make striking and returning part of **one clean loop**: you fight each borrowed form until you break its posture (or stun/stagger it with Turn or strikes), which opens a **5-second golden tether** from the warden straight to that world's empty lantern (or any lantern you choose). During that stagger window—or while standing at a lantern with a brief protective flare once you start holding `E`—holding `E` for `0.9 s` pulls the flame out of your pack into the lantern with zero cheap back-hits.

### 5. **`wardens/last.js` borrowing all 7 wardens' forms risks a 10+ second GPU stall and violates the 8-light renderer cap**
- **What goes wrong:**
  1. **Shader / worker stall:** Each existing warden carries bespoke shaders and meshes (`ember-bell.js`, `glacial-crown.js`, `dune-fin.js`, `archipelago-water.js`, `lumen-petals.js`, `barren-carve.js` worker + `barren-stones.js`), and `Action.greet()` warms only **one** warden per planet (already taking ~1–2.5 s). Loading all seven `Look` classes on the dark star risks a huge load stall, heavy VRAM use, and exceeding the 30 ms frame budget on the slow built-in GPU.
  2. **8-light hard cap:** `renderer.js` line 160 slices `this.lights.slice(0, 8)`. On a 60 m ring with **7 lit lanterns** (`drawLantern` adds 1 light per lit lantern within 400 m), plus the player's night lamp (1), plus `Action`'s gloom light (1), plus warden and attack lamps (1–2), you have **10–12 dynamic lights fighting for 8 slots**. Because `fx.lamp` uses `unshift()`, every player sweep or warden telegraph will cause lit lanterns around the ring to abruptly flicker off and on.
- **Where:** `docs/FLAMES.md` ("The dark star", "The last fight", "How it is built"); `game/js/renderer.js` (`lights.slice(0, 8)`, line 160); `game/js/quell.js` (`QuellLook.warden()`, line 191); `game/js/action.js` (`greet()`, line 313).
- **Fix:** (a) Build the last warden as **one bespoke black-glass and smoke vessel** that telegraphs the seven worlds' attacks through **shared `Fx` batches** (`shards`, `tubes`, `vines`, `rib`, `smoke`) rather than instantiating all seven heavy `Look` classes (see Idea 10). (b) On the dark star, reserve light slots cleanly—either cap active dynamic ring-lantern lights to the **4 nearest lanterns** (with smooth distance fade) while letting all 7 lanterns shine via emissive bloom + a gentle ring-wide fill light, so combat sparks never pop the arena lighting.

### 6. **Undersand (`Dune`) breaks movement balance, terrain culling, and solid/warden collision**
- **What goes wrong:** `TOOL.dodge.cool` is **0.75 s**. Slipping 14 m every 0.75 s gives **~18.6 m/s** travel speed on foot—faster than sprinting (`9 m/s`), level jetpack (`11 m/s`), and Windharrow mounts (`14 m/s`)—turning mounts obsolete and making every warden's radial attack trivial to exit. Technically, `player.js` has no underground mode (`slice()` clamps position to `footing()`, `camera()` clamps above `lid() + 0.3`, and `renderer.js` enables `gl.CULL_FACE` so dipping under terrain shows empty sky), and passing *through* `P.solids` or warden `skirt`s risks popping up stuck inside a boulder, lantern base, or lava pool.
- **Where:** `docs/FLAMES.md` ("The seven flames"); `game/js/action.js` (`TOOL.dodge`, `dodge()`); `game/js/player.js` (`slice()`, `camera()`); `game/js/renderer.js` (line 153).
- **Fix:** Keep the player **surface-hugging** as a low, rippling **sand-and-light wake** (so the camera never dips under terrain), reduce the dash distance to **8–9 m** (up from base ~3 m) with a **1.6 s cooldown** on the emergence blast, and resolve collisions by sliding cleanly around `P.solids` / cliffs / warden skirts and refusing to emerge inside lava.

### 7. **Three flames have no out-of-combat life, and Gleaning (`Lumen`) is underwhelming even in combat**
- **What goes wrong:** Farlantern is an exploration game first and an action game second (and supports Danger `Off`). Leaving Glacial, Lumen, and Ember with `"none"` outside a fight means almost half the worlds reward peaceful or exploration-focused players with nothing. Worse, **Gleaning** (+1 light per foe on the 3rd sweep of a chain) is barely noticeable: against a solo warden it yields **+1 light** per full 3-hit combo when a single graze costs 9–13 light, a crystal gives +3, and a lantern gives +40. Using Gleaning as the Step 1 showcase flame also risks making the whole flame system feel timid on first playtest.
- **Where:** `docs/FLAMES.md` ("The seven flames", "How it is built").
- **Fix:** Give Lumen, Glacial, and Ember tactile, memorable open-world uses (detailed in Section 5), and overhaul Gleaning so the third sweep produces a visible, rewarding **luminous bloom/mote** instead of a silent `+1` trickle.

### 8. **Rootlight (`Verdant`) promises 3× scan range (285 m) beyond what the engine actually streams or draws**
- **What goes wrong:** Base scan is `95 m` (`game.js` `scan()`, lines 89–93). Three times that is **285 m**, but:
  - Small scatter tiles—which hold **crystals (slot 8)** and plants—only stream within **190 m** (`planet.js` `scatter()`, line 103). Past 190 m, crystals literally do not exist in memory to scan.
  - Visual scan rings hard-cap at `110 m` (`game.js` `frame()`, line 180: `q.r > (q.max || 110)`).
  - Creature scan markers in `game.js` `shown()` (line 249) hardcode `F.nearby(p, 95)`.
  - Many small creatures have spawn radii (`see`) down to `120 m` (`fauna.js` `traits()`, line 106).
  - `scan()` is completely blocked while `this.pulse` is running (`if (this.pulse || this.mode === 'title') return;`), which locks out Rootlight for ~5.6 s after every lantern relight (`max: 900, v: 160`) and prevents pressing `Q` while the scan ring is still expanding!
- **Where:** `docs/FLAMES.md` ("The seven flames"); `game/js/game.js` (`scan()`, `frame()`, `shown()`); `game/js/planet.js` (`scatter()`); `game/js/fauna.js` (`traits()`).
- **Fix:** Cap Rootlight's crystal/flora scan at the true streamed radius (**~185 m**, ~2× base) while using the long wave (`max: 240`, `v: 120`) to also ping **unlit lanterns and large fauna silhouettes** farther out; update `shown()` to match the active scan radius; and decouple Rootlight's combat pulse from `this.pulse` so a lantern relight wave never blocks `Q` in combat.

### 9. **Invisible +8% per-flame warden HP scaling punishes utility-first players**
- **What goes wrong:** Scaling every warden's shell HP up by +8% per flame (up to +50%) silently penalizes players who explore Verdant, Barren, or Lumen first. Carrying three non-DPS flames makes your fourth warden **+24% spongier** while your offensive damage has not risen at all. Worse, scaling up HP erases the satisfying feeling of having grown stronger across the star system.
- **Where:** `docs/FLAMES.md` ("The seven flames").
- **Fix:** Instead of blanket HP inflation on all wardens, scale **warden aggression slightly** (e.g., shorter idle spacing or one extra combo weave in Stage 2) OR only give later wardens a modest **+4% shell bump per combat-damage flame** (capped around +20%), while letting good use of your flames earn genuinely faster, flashier 45–75 s kills.

### 10. **Pack windows, Danger-Off flame drops, and lit-order credits have missing data/rendering support**
- **What goes wrong:** Three smaller but concrete mismatches with the code:
  1. **Pack windows:** `props.js` `pack(b)` (lines 483–491) has **no seven windows**, and the explorer renders as a single mesh (`player.js` line 365) with one `uGlow` and one `uFlameC` uniform—so seven independently coloured glowing windows cannot be lit by flipping a flag on `explorerMesh`.
  2. **Danger Off:** When `danger === 'off'`, `action.js` `siege()` (line 206) lights the 5th lantern directly without spawning a warden, so *"where the warden fell"* never exists.
  3. **Credits order:** `save.js` stores `lit` as `{ "1:1/0": 1 }` with no lantern names, and `tidy()` strips any unrecognized keys. Showing the names of lit lanterns across multiple systems in lit order requires saving a compact `litLog` (or persisting names on relight) so `ending.js` doesn't have to regenerate past star systems.
- **Where:** `docs/FLAMES.md` ("Winning a flame", "The ending"); `game/js/props.js` (`pack()`); `game/js/player.js`; `game/js/action.js` (`siege()`); `game/js/save.js` (`tidy()`).
- **Fix:** Render the 7 flame gems as tiny additive/emissive beads anchored via `player.joint(0, ...)` (zero changes to `PROP_FS` or `explorerMesh` voxel baking); when Danger is Off, spawn the flame gently hovering above the 5th lantern as it wakes; and extend `save.js` `fresh()`/`tidy()` with `flames`, `litLog` (ordered array of `{ name, kind }`), and `ended`.

---

## 5. The seven flames, one by one

Every flame should feel like something **light physically does** (blooming, freezing into glass, skimming like sun on water, rippling like heat mirage, drifting as motes, lifting as an updraft, ringing like a struck filament)—and every single one should delight the player when no enemy is in sight.

| World | Move | Verdict | Proposed Name | Why & How |
|---|---|---|---|---|
| **Verdant** | Scan (`Q`) | **Change** | **Rootlight** | Keep the core idea, fix the numbers and feel. In combat, `Q` sends a fast golden-green ground pulse (decoupled from `this.pulse` lockout) that threads **light-roots** under shades/wisps within 22 m for 2.5 s (14 s CD) and visually tethers a warden's feet, slowing its walk by 35% for 4 s so kiting `verdant`, `ember`, and `barren` feels tactile. **Does it break a warden?** No—ranged/burrowing wardens (`glacial`, `dune`, `lumen`) still threaten you. **Outside a fight:** Scan reaches the true streamed limit (~185 m) for crystals/flora, pings distant unlit lanterns with a brief vertical glint, AND **calms wild creatures** caught in the pulse—shy species pause, bloom with tiny sparkles, and let you walk closer to befriend them. |
| **Glacial** | Turn (`Right click`) | **Change + add open-world use** | **Stillness** | In combat, align with real code: turning a warden's blow in `action.js` already triggers `e.stunT = 3` (not `rest`). Make Stillness **crystallize the turn**: freezing nearby shades within 12 m for 1.8 s and extending a warden's `stunT` from `3 s` to `4.2 s` with a crisp glass-chime shatter when you strike it. **Does it break a warden?** No—it rewards the game's highest-skill `0.22 s` timing. **Outside a fight (new):** Right-clicking outside combat lays a **Mirrorpane**—a glowing 3 m pane of still, glass-hard light right beneath your feet for 3.5 s (cooldown 2 s). Tap right-click as you run onto water or lava to skate across on panes of light, or press it mid-stride on a sheer cliff face to catch one flat crystal foothold! Pure Glacial magic, zero extra buttons. |
| **Archipelago** | Burst (`R`) | **Change** | **Clearwater** (or **Sunwake**) | The proposed 6 s full-absorb shield breaks every warden fight (4 light to negate 9–13 damage with no timing). **Change in combat:** Burst leaves a **1.8 s bright veil** that cuts the next hit in half and splashes close attackers backward—useful as an emergency brace without replacing Turn or Slip. **Outside a fight:** Pressing `R` on water, lava, or while sprinting launches a **luminous skim-wake** for 5 s: you glide across ocean waves at sprint speed (no slow swimming), skip safely across lava without `scorch()` bouncing you, and kick up turquoise foam trails. In the ship, `Mouse0` Burst leaves a brief wake that clears clinging wisps and boosts low-altitude wave-skimming. |
| **Dune** | Slip (`C`) | **Change** | **Undersand** (or **Mirage**) | The proposed 14 m invincible underground dash on a 0.75 s cooldown beats mounts for traversal and lets you teleport out of `barren`'s `close` and `dune`'s `breach`. **Change in combat:** Slip turns you into a low **ribbon of golden light** skimming just over the ground for **8.5 m** (passing through shades and leaving a 1.6 s-cooldown emergence pop that staggers small foes; against wardens you slip *around* their `skirt`, never clipping inside terrain). **Does it break a warden?** At 8.5 m (down from 14 m) with the blast on a 1.6 s CD, `close` (11 m radius) still requires respecting the warm hollow, and `breach` still requires timing. **Outside a fight:** A slick burst across flat dunes and shallow slopes—faster than walking, slower than Windharrow mounts—that leaves shimmering light-tracks behind you for a few seconds. |
| **Lumen** | Sweep (`Click`) | **Replace** | **Driftlight** (replaces Gleaning) | `+1 light` on hit 3 is dull, numerically irrelevant on wardens, and encourages mindless click-spamming. **Replace in combat:** The third sweep of a chain detaches a **hanging lantern-mote** that drifts for 6 s where it struck; if a shade touches it, or if *you* pass through it or hit it with a Wave, it blooms for **+5 light** (once per 4 s) and a small stagger flash. That turns a passive `+1` into a tiny spatial mini-game during boss rests! **Outside a fight (new):** Completing a 3-sweep flourish (or sweeping in the dark) releases **3–5 slow-drifting firefly motes** that float softly around you for 25 s—lighting up pitch-black volcanic nights and canyons (fixing a known playability pain point!) and gently **luring curious nearby wildlife and swarms** to follow your light trail. |
| **Barren** | Jump (`Space`) | **Change** | **Hollow step** | Holding `Space` on the ground breaks instant jumping, and a 25 m leap breaks half the wardens' attacks (`roots`, `toll`, `dusk`, `drag`, `close`, `slam`, `rain`). **Change in combat:** Keep a clean, tactile **mid-air second step**—a visible ring of pale stone-light blooms under your boots when you tap `Space` once in mid-air (before jetpack fires), lifting you **~4.5 m**—high enough to cleanly hop `toll`, `dusk`, `drag`, `low`, and `roots`, while keeping `barren`'s `close` (`y < 7`) and `dune`'s `breach` (`y < 12`) dangerous and meaningful. **Outside a fight:** Pressing `Space` right after a Slip (`C`) vaults you in a long graceful arc (~12 m), AND holding `Space` after your second step lets you **feather-glide** gently downward with zero jetpack fuel drain—giving Barren's low-gravity dreaminess everywhere without ever touching ground-jump latency. |
| **Ember** | Wave (`Hold click`) | **Keep combat (tune) + add open-world use** | **Toll** | Three expanding rings on a charged Wave is visually iconic, fits Ember's bell warden, and feels distinct from every other flame. **Tune in combat:** Scale the three rings to **100% / 45% / 20%** damage (and ensure `release()` only pulls light once, not 3×) so a single Wave during a warden rest deals ~3.8 total damage instead of deleting half a shell in one click, with a descending warm bell tone on each ring. **Does it break a warden?** Not once tuned; `hold` still requires standing still for 0.7 s to charge, creating real risk/reward. **Outside a fight (new):** Releasing a charged Wave in the open **rings the landscape like a bell**—its three echoes visibly ripple off cliffs and crystals, **shaking loose crystal shards** within 25 m straight to your hand, making distant **unlit lanterns answer with a faint warm chime and horizon flare** in their direction, and prompting nearby giant fauna or herds to call back in chorus! |

---

## 6. The last fight and the ending

### Is giving the powers back fun or frustrating?
**Emotionally, it is brilliant; mechanically, as currently written, it will frustrate players.**

Two things make the current Act One awkward:
1. **The 1.7 s rest vs. 1.2 s E-hold trap:** Running across a 60 m ring and holding `E` for 1.2 s inside a 1.7 s rest window will get players hit mid-channel over and over. They won't blame their own greed—they'll think the prompt is unfair.
2. **Pure subtraction feels thin in Act Two:** Losing powers one by one in Act One is a fantastic tactical puzzle (*"Do I keep Clearwater or Hollow step for last?"*), because **choosing what to sacrifice** creates agency. Once all seven are gone, though, if Act Two is a long 2-minute bare-hands slugfest where you just wait out cooldowns and poke with base sweeps, the climax risks feeling *flatter* than Act One.

**How to make both acts sing:**
- **Make returning a flame a triumphant climax, not a frantic chore:** Each time you break a borrowed form's guard (via strikes or a Turn), the warden staggers for **5 seconds** and a bright ribbon shoots from your pack to the matching empty lantern. Run to *any* empty lantern—you still pick the order!—and hold `E` for `0.9 s`. The moment you begin holding `E`, the lantern flares with a warm ward so you cannot be cheap-shotted mid-ritual.
- **Keep Act Two short, fierce, and cooperative (~45–60 s):** Don't let Act Two drag. Even better: **your returned flames aren't deleted—they now live in the seven lanterns of the ring!** When the warden tries to snuff a lantern in Act Two, striking or passing near a still-lit lantern triggers a small echo of the power you gave it (see Idea 3). You fight with your bare hands, *surrounded by the warmth you already gave away*.

### Does giving away all light land without explanation?
**Yes—it is the most emotionally resonant moment in the entire plan, and it needs almost no words.**

Every rule in Farlantern builds toward this single inversion:
- Light is health, sprint safety, warp fuel, and the glow on your lantern-staff.
- In `ui.js` (line 159), dropping low flashes the meter in the `cold` state and whispers *"Your light is fading."*
- Because the player has internalized *"0 light = I fall"*, seeing the simple prompt **`Hold E to give your light`** while the warden kneels—and having to *keep holding E* as the meter drops through 30, 15, 5, 1, **0**—creates genuine physical hesitation. Players will genuinely wonder if they're sacrificing themselves.

**One subtle touch to double its power:** Let the game's own "falling" cues start to play as the meter crosses 15 → 0: the screen edges cool toward dusk, the explorer's shoulders drop, the heartbeat slows, *"Your light is fading"* flickers once and goes quiet—and at exact `0`, instead of waking at a lantern, a single silent heartbeat passes and **dawn breaks across the black glass**.

### What would make the finale truly unforgettable?
1. **The warden shrinks as it gives up its masks.** Right now, "you were never fighting something evil, only something cold" is mostly conveyed by the kneeling pose in Act Three. Show it throughout the *entire* fight: at the start, the last warden is towering, jagged, wrapped in seven stolen world-silhouettes. Every time you return a flame to its lantern, that stolen shape peels away and floats to the ring. The warden physically becomes **smaller, quieter, and more fragile** with every lantern you light—until in Act Three it is no taller than your explorer, curled around one dying ember on the black glass, shivering. Nobody will need a cutscene to understand what happened.
2. **Seven ribbons knit the new sun overhead.** Farlantern already has the sky-ribbons when a world wakes. On the dark star, as each of the 7 lanterns lights, a single coloured ribbon rises from it and knots directly overhead in the sunless zenith. By lantern 7, a seven-stranded dark knot hangs directly above the kneeling warden—waiting for your final spark to ignite it into a star.
3. **Your travelling companion walks out onto the black glass.** Farlantern lets you befriend creatures and bring one aboard your ship (`docs/CREATURES.md`). If you arrived with a companion, have it step off the ship during Act Three, pad quietly across the glass, and sit beside the kneeling warden as dawn hits—making your personal journey part of the ending frame.
4. **Fix the replay verb.** The plan mentions *"sitting down at the lit star"* to replay the fight, but there is no "sit" action in `player.js` or `game.js`. Either add a simple `Hold E` at the star's heart stone (with a gentle kneeling/resting pose) or let the player rest at the center ring to relive the eclipse.

---

## 7. New ideas

All ten ideas below are original, built around things light does and systems Farlantern already renders.

### 1. The Shrinking Sovereign (Visual Arc for "Cold, Not Evil")
- **The idea:** In Act One of the last fight, the last warden begins huge and tangled in seven spectral shells borrowed from the seven worlds. Each time you return a flame to a lantern, that shell unravels off the warden's body and settles into the lantern. By the seventh flame, the towering boss has peeled down into a small, hunched, glass-and-ember creature no taller than you—and in Act Two it fights not with rage, but with desperate, frantic sweeps to keep its last warmth, before collapsing into Act Three.
- **Why a player would tell a friend about it:** *"Wait until you see what happens to the final boss as you light the ring—it gets smaller and smaller until you realize you're just warming up a freezing creature."*
- **Cost:** Medium (morph/scale stages on `wardens/last.js` + dissolving rib/shard detach effect).
- **Replaces:** A static-sized shapeshifting boss that suddenly kneels at the end.

### 2. The Ring Remembers (Returned Flames Become Arena Allies in Act Two)
- **The idea:** When you give a flame to one of the seven lanterns in Act One, that power doesn't vanish into thin air—it wakes inside the lantern. In Act Two, while you fight bare-handed, each still-lit lantern radiates a subtle active echo when you lure the warden near or strike its post: Ember's lantern rings a shockwave if you hit it with a Sweep, Glacial's chills the warden's stride if it crosses the edge, Lumen's sheds drifting light-motes to heal your meter, Verdant's snags the warden's feet briefly. When the warden snuffs a lantern for a few seconds, you feel the loss and rush to defend the others.
- **Why a player would tell a friend about it:** *"You give up all your powers, right? Except you don't lose them—you hand them to the arena, and the lanterns start fighting alongside you."*
- **Cost:** Medium (7 tiny 10-line triggers inside `darkstar.js` / `wardens/last.js` reusing existing flame visuals).
- **Replaces:** Static identical 9 m safe circles in Act Two.

### 3. The Unlit Hole in Every Sky (Early Foreshadowing)
- **The idea:** From the very first minute on Ilveth—long before you know there is a dark star—there is a tiny, perfect circular void in the night starfield where no stars shine. Each time you claim a flame from a warden, a razor-thin coloured thread appears on the rim of that dark circle in the sky, like a faint halo growing segment by segment. And on the star chart, the dark star is visible from Flame #1 as an unreachable dark pit with 7 dim pips around it, lighting one by one as you travel.
- **Why a player would tell a friend about it:** *"Remember that weird empty black spot in the night sky? It was the final star the whole time—it was filling in every time I beat a warden!"*
- **Cost:** Small (one sky-dot mask + 7 tiny arc pips in `renderer.js` star pass and `ui.js` `Chart`).
- **Replaces:** The dark star popping into existence out of nowhere only after flame 7.

### 4. Flame-Woven Lanterns (Curing the 35-Lantern Grind)
- **The idea:** Every flame you carry subtly resonates with unlit lanterns on later worlds, shortening and freshening the road from lantern 1 to 4:
  - Carrying 3+ flames lets a lantern start its siege **already half-awake** (skipping Wave 1 and jumping straight to the punchier mixed wave), while letting your flames create natural **light synergies**—sweeping through a `Toll` ring supercharges its sparks; slipping (`Undersand`) through a `Rootlight` tether snaps the roots in a bright burst.
  - Lighting a world's 5th lantern while holding other flames weaves those flame colours faintly into the sky-ribbons overhead.
- **Why a player would tell a friend about it:** *"Once you get a few flames, they actually combine when you overlap moves—and the older lantern fights speed up so the late game never drags."*
- **Cost:** Medium (`action.js` wave-skip threshold + 3–4 lightweight cross-flame checks in `flames/index.js`).
- **Replaces:** Blanket "+8% warden HP" scaling and repetitive identical Wave-1 drags across 7 worlds.

### 5. The Companion Steps Into the Dawn
- **The idea:** If the player has an active travelling companion aboard their ship (`save.pals` / `game.js` companion system), it does not stay parked on the landing pad during the dark star finale. At the start of Act Three—as the warden kneels and your light drains—your companion pads quietly out of the ship across the black glass, touches its nose to the dimming warden, and adds one tiny warm spark beside yours as the star catches. In the ending sunrise, it stands next to you watching the sky turn.
- **Why a player would tell a friend about it:** *"I brought this little creature I met on my second planet all the way to the end, and it walked out of my ship to help me light the sun."*
- **Cost:** Small-to-Medium (scripted walk/pose path for the existing companion entity during Act 3 and `ending.js`).
- **Replaces:** Nothing—pure emotional payoff that bridges Farlantern's creature system and its ending.

### 6. Quiet Creature Choirs (Unexplained Open-World Secrets)
- **The idea:** Honouring the owner's fixed rule (*"Keep rare odd personal moments unexplained"*), each flame quietly triggers one hidden, zero-UI reaction from wild creatures when used near them outside combat:
  - `Driftlight` (Lumen) motes cause nearby sky-swarms or small curious beasts to orbit you in a gentle glowing halo.
  - `Toll` (Ember) makes distant large fauna (like Kilnwalkers or Tide giants) pause and answer your bell with a low harmonic call across the valley.
  - `Stillness` (Glacial) Mirrorpane lets water-striding creatures skate beside you curiously.
  - `Rootlight` (Verdant) makes small shy fauna hop once and mimic your explorer's stance.
- **Why a player would tell a friend about it:** *"Try ringing the Ember wave next to one of the huge coastal creatures—it actually sings back to you, and the game never tells you it can do that."*
- **Cost:** Small (one lightweight callback from `flames/index.js` into `fauna.js` once `feature/creature-character` merges).
- **Replaces:** Nothing—adds rare magic to every planet.

### 7. Living Pack Windows (Diegetic Cooldowns, Zero New HUD)
- **The idea:** Turn the seven windows on the explorer's pack from static progress lights into living instruments: when a flame's move is on cooldown (like Rootlight's 14 s root or Clearwater's wake), that specific window on your back dims to a quiet ember and blooms bright with a soft flash the instant it's ready again. During Act One of the last fight, watching your own pack go dark window by window while the ring behind you fills with colour tells the whole story with zero text.
- **Why a player would tell a friend about it:** *"There's no cooldown bar anywhere on screen—you just glance at the little lights on your backpack."*
- **Cost:** Small (7 tiny joint-attached emissive gems on `player.js`, driven by `flames.charge[kind]`).
- **Replaces:** Any temptation to add HUD cooldown icons or extra UI clutter.

### 8. Early Pilgrimage to the Dark Star (Optional Haunting Visit)
- **The idea:** Let the player jump to the dark star *before* having all seven flames (say, any time after earning 3 flames). On an early visit, the black-glass plain is quiet and the last warden does not even rise—you can walk up to the empty ring, place the flames you *do* hold into their sockets to hear a partial, haunting chord ring out across the glass, watch the dark sky fail to catch, and gently reclaim your flames when you leave (with a soft hint: the remaining empty stone sockets glow faintly in the colours of the worlds you haven't woken yet).
- **Why a player would tell a friend about it:** *"I flew to the dark star halfway through the game just to see what was there, and the empty stone rings showed me the exact colours of the worlds I still needed to find."*
- **Cost:** Medium (peaceful state branch in `darkstar.js` + chart unlock at 3 flames instead of 7).
- **Replaces:** Hard-locking the dark star behind an invisible 7/7 gate on the star chart.

### 9. Dawn-Touched Skies (Post-Ending World Transformation)
- **The idea:** After the ending, the new star doesn't just sit passively as a daytime dot in every sky—it gently enriches post-ending exploration. On any already-awake world, holding `Q` (Scan) while looking straight up at the new daytime star makes a **starbeam chime** point softly toward an unvisited neighbour system or an unbefriended rare species on your current world, and rare peaceful auroras occasionally drift across nights in every system you visit afterward.
- **Why a player would tell a friend about it:** *"After you beat the game, the sun you lit actually stays in every galaxy's sky—and if you scan it, it hums back and points you toward things you missed."*
- **Cost:** Small (one sky-angle check in `scan()` + subtle night aurora tint tied to `save.ended`).
- **Replaces:** Post-ending play feeling identical to pre-ending play except for one sky sprite.

### 10. Spectral Vessel Architecture for `wardens/last.js` (Design + Performance Win)
- **The idea:** Instead of loading all 7 bespoke warden rigs and shaders onto the dark star (which risks a huge GPU stall and messy visual identity), design the last warden as **one iconic silhouette of dark glass, cold mist, and seven hollow ribs** built purely on the shared `Fx` batches (`shards`, `tubes`, `vines`, `rib`, `smoke`). When it "borrows" a world's attack, only that world's *signature geometry* coalesces out of its smoky mantle (e.g., three luminous bell-rings for Ember, four floating crystal blades for Glacial, a translucent sand-fin cutting the glass for Dune, sweeping petals of cold light for Lumen) in that world's colour—then shatters back into mist when you return that flame.
- **Why a player would tell a friend about it:** *"The final boss is made of black glass and starlight mist, and every attack turns it into a ghost of one of the worlds you saved."*
- **Cost:** Medium (replaces a high-risk multi-rig architecture with a cleaner, faster single-rig design).
- **Replaces:** Instantiating all seven separate `Look` classes inside `wardens/last.js`.

---

## 8. Technical check

Verified line by line against the actual codebase. Several assumptions in `docs/FLAMES.md` do not yet have hooks or directly collide with existing systems:

1. **`game/js/input.js` + `game/js/player.js` (`slice()`, lines 173–190) — `Space` jump/jetpack collision:**
   - `Input.read()` binds `Space` to both `jump` (pressed edge) and `up` (held).
   - On the ground, `i.jump` sets `want = 0.14`, which immediately calls `this.leap(vz)` on the first slice—so "hold Space on the ground, let go" is impossible without adding jump-input lag.
   - In the air, pressing `Space` again immediately sets `this.armed = true` (line 183), and `i.up > 0.1 && this.armed` fires the jetpack (line 185). A mid-air double jump requires inserting a `doubleJumped` branch *before* `this.armed = true` on `i.jump` and suppressing jetpack ignition until the next press or apex.
2. **`game/js/action.js` — Missing hooks for 5 of the 7 flames:**
   - **No enemy slow/root state:** Shades and wisps only have `stun`; wardens have `move()` hooks and fixed speeds (`4.6`–`6.5`). Rootlight needs a `rootT` / `slowT` timer respected by `stepMob()` and `warden()`.
   - **Hardcoded warden rest duration & Turn→Stun mismatch:** `warden()` line 194 hardcodes `if (e.t > 1.7)` (no `e.restT` field), AND turning a warden's blow in `land()` (line 183) sets `e.stunT = 3`, NOT `rest`! Stillness must hook `e.stunT` (or explicitly pass the attacker `e` into `blow()` so `blow()` knows who was turned—right now `blow(dmg, from, opts)` doesn't receive `e`).
   - **No shield/mitigation hook in `blow()`:** `blow()` (line 141) immediately deducts light unless `turn` or `inv` is active. Clearwater needs a pre-damage hook in `blow()` AND a `scorch()` hook in `player.js` (line 214) if it prevents lava bounce.
   - **No multi-ring wave queue in `release()`:** `release()` (line 125) pushes one wave into `this.waves` and draws light from nearby sources (`gain(Math.floor(4 * k))`). Toll needs a scheduled echo queue in `Action.step()` that spawns rings 2 and 3 *without* re-running the light-gather gain.
   - **No underground/extended-slide dodge mode:** `dodge()` only returns a single impulse vector (`mad(mul(d, 11), m.up, 1.8)`), which `player.js` ground damping (`damp(13, h)`) kills after ~2.5 m. Undersand needs a timed dash state in `player.js` plus safe `P.solids` / warden `skirt` resolution and an exit-blast callback in `action.js`.
   - **Gleaning / `sweep` hook:** `tools()` (line 131) already tracks `c.i === 2` (third sweep) and `n` hit count, making it the one hook that already nearly exists—note `player.js` line 222 plays `sweep0` animation while swimming/riding/jetpacking even when `action.js` `chain === 2`.
3. **`game/js/game.js` (`scan()`, `frame()`, `shown()`) & `game/js/planet.js` (`scatter()`) — Rootlight caps & lockouts:**
   - `scan()` (line 89) returns early if `this.pulse` is active (`if (this.pulse || this.mode === 'title') return;`). During relight pulses (`max: 900`, ~5.6 s) or back-to-back scans, Rootlight would silently fail to fire!
   - `frame()` (line 180) terminates `this.pulse` at `q.r > (q.max || 110)`.
   - `shown()` (line 249) hardcodes `F.nearby(p, 95)` for creature markers.
   - `planet.js` `scatter()` (line 103) only streams small scatter tiles (crystals slot 8, plants slots 3–5) out to `190 m`—so scanning at `285 m` finds no crystals beyond `190 m`.
4. **`game/js/props.js` (`pack()`, lines 483–491) & `game/js/player.js` (`model`, line 365) — Pack windows:**
   - The pack mesh has no seven windows, and `explorerMesh` is a single batched draw call sharing one `uGlow` and one `uFlameC` (`renderer.js` line 191). Do **not** modify `PROP_FS` casually (it risks breaking `fineProps()` shader-string patching in `props.js` line 552 and `tools/test-props.mjs`). Instead, render 7 tiny gem quads/beads transformed by `player.joint(0, localPos)` (cost: 7 tiny meshes or 1 tiny 7-instance batch, <0.05 ms).
5. **`game/js/universe.js` (`neighbours()`, line 153) & `game/js/ui.js` (`Chart`, line 480) — One-way star chart & center overlap:**
   - `neighbours(seed)` generates seeds `% 999983 + 2` — **never `1` (Halcyra)**. Players who warp out early can never return to Halcyra or collect waiting flames on previously awakened worlds! `Chart` should list visited systems (or pin Halcyra/home) alongside new neighbours.
   - `Chart` places `here` at `(cx, cy)` with a `120*u × 44*u` label box and `34*u` line start radius. Putting the dark star "close to the middle" collides directly with the current-star marker unless positioned on a dedicated inner orbit (~`75*u`–`90*u` offset from center).
6. **`game/js/renderer.js` (line 160 & line 80) & `game/js/world.js` — Dark star lighting & permanent daytime star:**
   - **8-light hard cap:** `this.lights.slice(0, 8)` will flicker during the dark-star fight when 7 lit lanterns + player lamp + gloom lamp + attack sparks exceed 8 lights. Cap ring-lantern dynamic point lights to the 4 closest lit lanterns and rely on emissive meshes + a low ring fill light for the other 3.
   - **Sunless black glass:** `world.js` sets `sunCol = mul(star.col, 20)`. Setting `sunCol = [0,0,0]` with no neighboring giant leaves almost zero ambient/specular in deferred shading (`vec3(.002,.0025,.004)`), risking pitch-black unreadable ground unless `darkstar.js` supplies a subtle cold starlight/rim floor and strong lantern pool falloff.
   - **New star in every sky by day:** `renderer.js` `P.star` uses a static baked `stVao` faded out by `uStar` during daylight (line 123). Rendering the new star *"by day as well"* requires a dedicated bright-star draw or uniform in the sky pass that bypasses the daytime `uStar` fade.
7. **`game/js/action.js` (`stepSiege()`, `warden()`, `fall()`, `greet()`) & `game/js/quell.js` (`QuellLook`) — Last fight architecture mismatch:**
   - `Action` assumes a siege has **one** lantern (`S.L`), a 140 m leash, 3 stages (`stage` 0, 1, 2 burning at `stage >= 2`), and `fall()` clears `this.hold = null` and dismisses all enemies.
   - The dark-star encounter has **7 lanterns**, **no pre-warden waves**, **3 Acts**, and **persists returned flames across a fall**. Step 4 (`wardens/last.js`) will not cleanly plug into `wardens/index.js` alone—it needs a dedicated encounter controller (in `darkstar.js` or a clean `action.js` hook) and careful `rehearse()` pre-warming so zero first-frame hitches occur.
8. **`game/js/save.js` (`fresh()`, `tidy()`) — Missing schema fields:**
   - `tidy()` strictly whitelists `['lit', 'seen', 'friends', 'landed', 'visited', 'taught']`. Add `flames` (object of collected flame kinds), `litLog` (ordered array of `{ name, kind }` for the ending credits), and `ended` (boolean for the permanent daytime star).
9. **Branch collision with `feature/creature-character`:**
   - As `docs/FLAMES.md` notes, `fauna.js` and `game.js` are actively changing on `feature/creature-character`. Keep `game.js` flame hooks to **3 one-line calls** (`flames.onScan(...)`, `flames.step(...)`, `flames.onWin(...)`) and postpone creature-choir hooks in `fauna.js` until after that branch merges.

---

## 9. The three questions for the owner

1. **Giving the powers back in the last fight?**
   - **Answer: Yes—emphatically yes, with the timing and Act Two fixes above.**
   - **Reason:** Choosing *which* power to surrender first and which to cling to until the end is the only place in the whole game where all seven flames become a single personal decision. It gives the finale genuine emotional and tactical weight that a normal "use all your upgrades to beat a big boss" fight can never reach. Fix the 1.7 s rest / 1.2 s E-hold friction and let the lit lanterns echo your returned powers in Act Two, and this becomes the defining set-piece of the game.

2. **The powers return after the ending?**
   - **Answer: Yes.**
   - **Reason:** Farlantern is built for lingering in its universe after the climax, and the fixed project rules state *"Nothing that was lit or found is ever lost."* Taking seven hard-earned movement and exploration joys away permanently would punish finishing the game and make post-ending play feel hollow. Having the newly lit star pour them back into your pack—now permanently bright—feels earned, generous, and thematically clean: what you gave freely comes back multiplied.

3. **The Quell was cold, not evil?**
   - **Answer: Yes—this is the soul of the ending.**
   - **Reason:** Everything else in Farlantern rejects violence and hatred: there are no guns, no gore, creatures become friends, and you heal worlds by lighting lamps. Revealing without a single speech that the Quell was never malice—just a starved dark trying to huddle near warmth—elevates the entire game from "clear dark monsters off seven planets" into a fable people remember. Pair it with the warden physically shrinking as its stolen masks return to the ring, and Act Three will land with real weight.

---

## 10. If I could change only three things

1. **Fix the broken/hollow flames so all seven are balanced in combat and joyful in the open world.** Scrap ground-hold `Space` on Hollow step (preventing input lag and warden-cheese), tone down Clearwater's free shield and Undersand's mount-beating dash, replace Gleaning's tiny `+1` light with drifting firefly motes, and give Glacial (`Mirrorpane` light-ice stepping), Lumen (`Driftlight` motes that light dark nights and lure creatures), and Ember (`Toll` landscape bell-echoes that chime toward unlit lanterns and summon wildlife choruses) real open-world magic.
2. **Build the last warden as one shrinking black-glass vessel whose seven ring lanterns join Act Two.** Avoid the GPU/shader stall of instantiating all seven warden rigs, replace the frustrating 1.2 s E-hold inside a 1.7 s rest with a clear stagger-tether ritual, shrink the boss visibly as each mask returns to the ring, and let the lit lanterns echo your returned flames during a punchy 45–60 s Act Two before Act Three's voluntary drain to zero.
3. **Fix the road to the dark star (one-way warps + 35-lantern pacing + early sky foreshadowing).** Let players warp back to visited stars/Halcyra on the star chart so nobody gets locked out of a missing biome or waiting flame, show the dark void in the night sky and on the chart from Flame #1, and let carrying multiple flames shorten early lantern waves and unlock light-synergies so the seven-world journey accelerates instead of dragging.
