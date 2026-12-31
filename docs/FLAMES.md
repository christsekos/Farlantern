# The seven flames and the dark star

Plan for the powers and the ending. The goal and the idea are approved by the owner; the details here are a proposal until the owner says yes. Numbers are first guesses, to be tuned with the stand-in players and then by real ones.

## In short
- Each kind of world has a warden. The first time you beat one of each kind, it leaves a **flame**, and the flame deepens **one move you already know**. Seven wardens, seven moves, no new buttons.
- With all seven flames a **dark star** can be reached from the star chart. There you give the flames back, one by one, during the last fight.
- The last act asks for the one thing the whole game taught you to protect: all of your light.

## What stays true
- Original in every name, shape, sound and word. The powers are things light does. They are not elements, and nobody belongs to a nation or a school.
- No guns, no gore, no inventory. Nothing that was lit or found is ever lost.
- Every flame can be earned in the first star system, because it holds all seven kinds of world. The order is free.
- Each flame is worth having outside a fight too, where the move allows it.

## The seven flames
| World | Move | Name | In a fight | Outside a fight |
|---|---|---|---|---|
| Verdant | Scan (Q) | **Rootlight** | Roots of light hold every foe within 25 m for 2.5 s. Again after 14 s | The scan reaches three times as far |
| Glacial | Turn (right click) | **Stillness** | A blow turned back in time stops all foes within 12 m for 1.5 s | none |
| Archipelago | Burst (R) | **Clearwater** | The burst leaves a clear skin of light round you. It takes the next blow, for up to 6 s | Works on the ship as well. No cold water or lava hurts while it lasts, if such harm is ever added |
| Dune | Slip (C) | **Undersand** | You slip under the ground, up to 14 m, through foes, and come up with a small blast | A quick way across open ground |
| Lumen | Sweep (click) | **Gleaning** | The third sweep of a chain brings back 1 light for each foe it strikes | none |
| Barren | Jump (Space) | **Hollow step** | A second jump in the air, high enough for any low attack or ring | Hold Space on the ground, let go, and leap about 25 m high |
| Ember | Wave (hold click) | **Toll** | The wave rolls out three times, each ring weaker than the one before | none |

Rules for all of them:
- A flame changes what a move adds, never how it is pressed or how long it takes. Somebody who ignores the flames plays as before.
- A warden cannot be held or stopped. Rootlight slows its walk, and Stillness makes its next rest 1 s longer. So the rhythm of a warden's fight stays: wait, strike while it rests.
- To keep later fights a match, a warden's shells grow about 8% stronger with each flame you carry, up to 50%. Aim: 60 to 90 s for a practised player with any number of flames.

## Winning a flame
1. The warden burns, the last lantern lights, the world wakes, as now.
2. Where the warden fell, a flame in that world's colour stays in the air. Hold E to take it.
3. It goes into the pack on your back, which has seven small windows. They light up one by one, so your progress can be seen on the traveller and by nobody reading a list.
4. One line says what has changed, and goes once it was used (`tips.js`).
5. A second warden of the same kind gives 30 light instead.

**Older saves:** on a world that is already awake, the flame waits at one of its lanterns. Nobody has to win a fight twice.

## The dark star
**Where:** with seven flames an unlit star appears on the star chart, close to the middle. It was always there: a small hole in the pattern of stars. The jump costs the usual 100 light.

**What it is:** a small world of black glass under a sky without a sun. In the middle of a wide plain stands a ring of seven empty lanterns, 60 m across, one shaped for each kind of world.

**What the story says, mostly without words:** the lanterns were lit from this star. When it went out, the cold that was left began to drink every light it could find. That is the Quell. The wardens were the lamps of this ring, and each had swallowed its own flame to keep it. You were never fighting something evil, only something cold.

## The last fight: about 5 minutes
**Act one, the ring.** The last warden rises in the middle. It has no form of its own: it borrows those of the seven, one after another. Each time it rests you may strike it, or run to a lantern and hold E for 1.2 s to **give a flame back**.
- A lantern that burns makes a safe circle of 9 m and weakens the warden for good.
- But the power that belonged to it is gone for the rest of the fight. **You choose the order**, so everybody decides which powers to keep to the end.

**Act two, bare hands.** With all seven given, you have only what you had on the first evening: sweep, wave, turn, slip. The warden is open now and fights with everything. The seven circles of light are the only shelter, and it puts them out for a few seconds at a time.

**Act three, the gift.** The warden falls to its knees and does not burn. There is nothing left to strike. One line: *Hold E to give your light.* The number on the screen runs down to zero, the one thing that has always meant falling. This time the star lights.

**If you fall** before that: you wake at the edge of the ring with 60 light. Flames already given stay given. The fight goes on from there.
**With danger set to Off** there is no fight: you walk the ring, give the flames and then your light.

## The ending: about 80 seconds
1. Darkness, one heartbeat. Then the first sunrise this place has seen in ages, from the ground, across the black glass.
2. The camera rises. World after world of the ones you woke turns towards the new star.
3. The names of the lanterns you lit pass by in the sky, in the order you lit them. They are the credits.
4. You wake beside your first lantern. The new star stands in the sky of every world from now on, by day as well.

**After it:** all seven powers are yours again, for good. The game goes on: other stars still have dark lanterns. The fight can be played again by sitting down at the lit star.

## How it is built
Each flame gets a file of its own, plugged in the way the wardens are, so several agents can work at once and never touch the same file.

| Step | What | Who | Needs |
|---|---|---|---|
| 1 | **Foundation:** `flames/index.js`, seven hooks (five moves in `action.js`, the jump in `player.js`, the scan in `game.js`), `save.flames`, the flame left by a warden, the windows on the pack, older saves, a test kit. One simple flame proves it: Gleaning | one agent | nothing |
| 2 | **Six flames**, one file and one test each: `flames/verdant.js`, `glacial.js`, `archipelago.js`, `dune.js`, `barren.js`, `ember.js` | up to six agents at once | 1 |
| 3 | **The place:** the dark star on the chart, its ground, sky and ring, `darkstar.js` | one agent, may run beside step 2 | 1 |
| 4 | **The last warden**, `wardens/last.js`, with the attacks of the seven | one agent | 2 and 3 |
| 5 | **The ending**, `ending.js`, its music and the new star in every sky | one agent | 3 |
| 6 | **Joining:** balance, whole fights by day and night, speed, pictures, the owner plays it | one agent | all |

What every step must keep:
- Whatever is drawn for the first time in a fight must be drawn once while loading (`rehearse()` in `ui.js` and `action.js`), or the game stands still at that moment.
- At most 1 ms a frame for one flame on the slow chip. Sharpness is never traded for speed.
- Every `tools/test-*.mjs` passes, and each flame is looked at in real pictures by day and by night.
- `fauna.js` and `game.js` are being changed for the creatures with character. Step 1 keeps its lines in `game.js` few and joins that work first.

## To be measured
- How long all seven worlds take. That is 35 lanterns and seven wardens. If a stand-in player needs more than about 6 hours, the later lanterns of a world get shorter fights, not fewer flames.
- Whether carrying all seven powers makes the fourth lantern too easy.
- Whether people understand giving a flame back without being told twice.

## For the owner to decide
1. **Giving the powers back in the last fight.** Recommended: yes, it makes the order a choice. Otherwise all seven stay until the end, which is easier and has less weight.
2. **The powers return after the ending.** Recommended: yes.
3. **The Quell was cold, not evil.** Recommended: yes. Otherwise the last warden is simply beaten.
