# The seven flames and the dark star

Plan for the powers and the ending. Second version: reviewed by Gemini Neon High in Antigravity (`docs/FLAMES_REVIEW.md`), its main claims checked in the code, and the changes approved by the owner on 31 December 2026. All of it is built; the owner has not played the dark star yet. Where the text below and the code differ, the code is right: the numbers live in `DARKFIGHT` (`game/js/course.js`) and `WHEN` (`game/js/ending.js`).

## In short
- Each kind of world has a warden. The first time you beat one of each kind, it leaves a **flame**, and the flame deepens **one move you already know**. Seven wardens, seven moves, no new buttons.
- Every flame is a joy outside a fight too.
- With all seven a **dark star** can be reached. There you give the flames back, one by one, and the lanterns you gave them to fight beside you.
- The last act asks for the one thing the whole game taught you to protect: all of your light.

## What stays true
- Original in every name, shape, sound and word. The powers are things light does. They are not elements, and nobody belongs to a nation or a school.
- No guns, no gore, no inventory. Nothing that was lit or found is ever lost.
- Every flame can be earned in the first star system, because it holds all seven kinds of world. The order is free, and the star chart always leads back there.
- A flame never changes how a move is pressed or how long it takes. Somebody who ignores the flames plays as before.
- Odd, personal moments stay rare and are never explained: no tip, label or message gives them away.

## The seven flames
| World | Move | Name | In a fight | Outside a fight |
|---|---|---|---|---|
| Verdant | Scan (Q) | **Rootlight** | Roots of light hold every foe within 22 m for 2.5 s. A warden walks a third slower for 4 s. Again after 14 s | The scan reaches about 185 m, twice as far, and unlit lanterns further out give a short glint |
| Glacial | Turn (right click) | **Stillness** | A blow turned back in time stops all foes within 12 m for 1.8 s, and a warden stays stunned for 4.2 s, not 3 | With no foe near, a pane of still light appears before your feet for 6 s: a step over lava or water, or a foothold on a cliff |
| Archipelago | Burst (R) | **Clearwater** | The burst leaves a veil for 1.8 s that halves the next blow and pushes small foes back | On water you skim over the waves at running speed for 5 s |
| Dune | Slip (C) | **Undersand** | The slip becomes a low ribbon of light, 8.5 m long, through small foes and round a warden, with a small blast where it ends. Again after 1.6 s; a slip before that is an ordinary one | A quick way across open ground that leaves shimmering tracks for a few seconds |
| Lumen | Sweep (click) | **Driftlight** | The third sweep of a chain leaves a small light in the air for 6 s. Walk through it for 5 light, at most once in 4 s | The same flourish sets a few lights free. They drift along with you for 25 s and light up dark nights and canyons |
| Barren | Jump (Space) | **Hollow step** | A second step in the air, about 4.5 m high: over every ring and low attack, but not out of a warden's closing circle | With the jetpack empty, hold Space to glide down slowly |
| Ember | Wave (hold click) | **Toll** | The wave rolls out three times, at 100%, 45% and 20% strength. It draws light only once | It rings like a bell, and unlit lanterns answer from far away with a chime and a glow on the horizon |

Why these numbers:
- **Hollow step** never touches the first jump. A new press of Space in the air gives the step; keep holding and the jetpack takes over. The great leap from the ground is gone, because it would have delayed every ordinary jump.
- **Clearwater** used to take a whole blow for 4 light, for 6 s, every 2.5 s. That was a shield without end.
- **Undersand** used to be 14 m every 0.75 s, twice as fast as running and faster than any animal one can ride. It also stays above the ground, because the camera cannot look out from under it.
- **Rootlight** cannot look further than 190 m for crystals and plants: beyond that they do not exist yet.
- **Stillness** and **Clearwater** both meet water, but one is a place to stand and the other is speed.
- A warden can never be held or stopped by a flame alone. Its rhythm stays: wait, strike while it rests. Aim: 60 to 90 s for a practised player.

## Winning a flame
1. The warden burns, the last lantern lights, the world wakes, as now.
2. Where the warden fell, a flame in that world's colour stays in the air. Hold E to take it. With danger Off there is no warden, so it hangs above the last lantern.
3. It goes to the pack on your back, which wears seven small lights. They come on one by one, so your progress can be seen on the traveller and by nobody reading a list.
4. One line says what has changed, and goes once it was used (`tips.js`).
5. A second warden of the same kind gives 30 light instead.

**Older saves:** on a world that is already awake, the flame waits at one of its lanterns. Nobody has to win a fight twice.

## The dark star
**It was always there.** From the first night on, there is a small round hole in the stars, always in the same place. With each flame a thread of that flame's colour appears on its rim. The star chart has the same hole, without a name. Nothing in the game ever mentions it. With seven flames it can be travelled to, for the usual 100 light.

**What it is:** a small world of black glass under a sky without a sun. In the middle of a wide plain stands a ring of seven empty lanterns, 44 m across, one shaped for each kind of world.

**What the story says, without words:** the lanterns were lit from this star. When it went out, the cold that was left began to drink every light it could find. That is the Quell. You were never fighting something evil, only something cold.

## The last fight: about 5 minutes
**The last warden** is one new creature of dark glass and cold mist, very large, wrapped in seven borrowed shapes. It does not load the seven wardens: when it strikes like one of them, only that one's sign forms out of the mist, such as Ember's rings or Glacial's blades.

**Act one, the ring: about 3 minutes.**
- Strike it while it rests, or turn a blow back, until its guard breaks. It sinks down for 6 s, and a thread of light runs from your pack to the ring.
- Run to any empty lantern and hold E for 0.9 s to **give a flame back**. While you hold, nothing can hurt you.
- The power is gone from you for the rest of the fight. **You choose the order**, so everybody decides which powers to keep to the end.
- One borrowed shape falls away from the warden, and it is **smaller** than before. A ribbon rises from the lantern and ties itself to the others high above the ring.

**Act two, the lanterns help: about 1 minute.** You have only what you had on the first evening. But what you gave away lives on in the ring. Each lantern that burns helps in its own way when the fight comes near it: Ember's rings out, Verdant's catches the warden's feet, Lumen's sheds small lights for you to take. The warden, now hardly taller than you, puts them out for a few seconds at a time. It is not rage any more. It is trying to get warm.

**Act three, the gift.** The warden is no taller than you and lies curled on the glass. There is nothing left to strike.
- If an animal travels with you, it comes out of the ship, walks across the glass and sits down beside the warden.
- One line: *Hold E to give your light.* The number runs down to zero, the one thing that has always meant falling. Everything the game does when you fall begins: the edges turn cold, the heartbeat slows. This time the star lights.

**If you fall** before that: you wake at the edge of the ring with 60 light. Flames already given stay given. The fight goes on from there.
**With danger set to Off** there is no fight: you walk the ring, give the flames and then your light.

## The ending: about 80 seconds
1. Darkness, one heartbeat. The knot of ribbons above the ring catches. Then the first sunrise this place has seen in ages, across the black glass.
2. The camera rises. World after world of the ones you woke turns towards the new star.
3. The names of the lanterns you lit pass by in the sky, in the order you lit them. They are the credits.
4. You wake beside your first lantern. The new star stands in the sky of every world from now on, by day as well.

**After it:** all seven powers are yours again, for good. The game goes on: other stars still have dark lanterns. The fight can be played again by holding E at the heart of the ring.

## How it is built
Each flame gets a file of its own, plugged in the way the wardens are, so several agents can work at once and never touch the same file.

| Step | What | Who | Needs |
|---|---|---|---|
| 0 | **The way back on the star chart.** Done | | |
| 1 | **Foundation.** Done, see below: `flames/index.js`, the hooks below, the save, the flame left by a warden, the lights on the pack, older saves, a test kit. One flame proves it: Driftlight | one agent | nothing |
| 2 | **Six flames.** Done, all six, one file and one test each: `flames/verdant.js`, `glacial.js`, `archipelago.js`, `dune.js`, `barren.js`, `ember.js` | up to six agents at once | 1 |
| 3 | **The place.** Done: `darkstar.js` (the place) and `course.js` (the fight's course), with the hole in every sky and on the chart, the ground, the ring, and the course of the fight | one agent, may run beside step 2 | 1 |
| 4 | **The last warden.** Done, `wardens/last.js`: its look, its shrinking, the seven borrowed blows, the help from the lanterns | one agent | 2 and 3 |
| 5 | **The ending.** Done, `ending.js`, its music, the companion, the new star in every sky | one agent | 3 |
| 6 | **Joining.** Done except the owner's own game: whole fights by day and night, speed, pictures, the owner plays it | one agent | all |

**Building one of the six flames (step 2).** Everything a flame may use is listed at the top of `game/js/flames/index.js`; `lumen.js` is the finished example.
1. Change only `game/js/flames/<world>.js` and write `tools/test-flame-<world>.mjs`. If the shared code lacks something, write it down in the pull request instead of changing it: five others are working on top of it.
2. `const { ok, meet, done } = await flame('<world>')` from `tools/flame-kit.mjs` runs the common checks (sound numbers, whole fights with and without the flame, drawing, cost). Then come the flame's own.
3. Set `built: true`, with `won` and `tip`. From then on the warden of that world leaves it behind.
4. Take pictures in the real game by day and by night (`tools/flame-shots.mjs` shows how) and look at them. Colours keep their hue only through `common.js`.

What step 1 added, because the code had no place for it:
- `action.js`: foes that are held or slowed, a chance to soften a blow before it takes light (`blow()` does not know who struck), a stun and a rest of changing length, waves that follow one another, a slip that lasts longer than one push, something that floats and can be picked up.
- `player.js`: the step in the air before the jetpack is armed, the glide, skimming on water, panes one can stand on.
- `game.js`: the scan. It does nothing while another wave of light is still running, and its marks stop at 95 m. Keep the changes few and join `feature/creature-character` first, since it works on the same file.
- `save.js`: `flames`, `ended`, and the lanterns with their names in the order they were lit. `tidy()` throws away every field it does not know. Older saves have no order: theirs goes world by world.
- The lights on the pack are seven small beads fixed to the traveller, not part of the model, which is drawn in one piece with one glow.

What steps 3 to 5 have to mind:
- The picture carries **8 lights at once**. The ring uses at most 4 of them, for the nearest lanterns; the others glow without lighting the ground. Otherwise the ring flickers with every sweep.
- A siege knows one lantern, waves and three stages. The last fight has seven lanterns and three acts, so it needs a course of its own in `darkstar.js`.
- Black glass without a sun is black on black. It needs a faint light along the edges and strong pools of light round the lanterns.
- Stars fade by day, so the new star has to be drawn on its own.

What every step must keep:
- Whatever is drawn for the first time in a fight must be drawn once while loading (`rehearse()` in `ui.js` and `action.js`), or the game stands still at that moment.
- At most 1 ms a frame for one flame on the slow chip. Sharpness is never traded for speed.
- Every `tools/test-*.mjs` passes, and each flame is looked at in real pictures by day and by night.

## To be measured
- How long all seven worlds take. That is 35 lanterns and seven wardens. If a stand-in player needs more than about 6 hours, somebody who carries three or more flames starts a lantern at its second wave.
- Whether seven powers make later wardens too easy. The first version let their shells grow with every flame. That would punish somebody who won the peaceful flames first, so shells stay as they are until a measurement says otherwise.
- Whether people understand giving a flame back without being told twice.
- How long the dark star takes to load on the slow chip.

## Decided with this version
1. The powers are given back in the last fight, and live on in the lanterns.
2. The Quell was cold, not evil, and the shrinking warden shows it.
3. Every flame has a use outside a fight.

The powers return for good after the ending. The owner was told so and has not objected, but may still change it.

## Left out on purpose
- **Powers that combine with each other.** Much balancing for little gain.
- **Animals that answer a power every time.** Such moments stay rare and unexplained, so at most a very small chance, never mentioned anywhere. They come after `feature/creature-character` is joined.
- **An early visit to the dark star, and a new star that points the way after the ending.** Good ideas, kept for later.
- **Lights on the pack that dim while a power recovers.** Pretty, but every power keeps its own clock, so all seven files would have to change. Left for later.
