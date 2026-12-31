# World wardens · brief by Claude Code · claude-opus-5-6
**State:** done: verdant and the plug-in point, by OpenCode in T3 Code (claude-opus-5-6). The other wardens follow `2026-12-31-1108-claude-wardens-parallel.md`. Approved by the owner on 2026-12-31.
**Branch / PR:** `feature/world-wardens`, cut from `build/farlantern`. Open a pull request at the end and do not merge it yourself.

## The goal
Today every world has the same warden, and up close it looks like slabs. Give each kind of world **its own giant guardian**, with its own shape, its own way of moving and one attack nobody else has. Landing on a new world should make the player wonder what is guarding the last lantern.

The tokens for this run out on **3 January 2027**. Build one warden at a time, finished, tested and pushed, so the work is worth having wherever it stops.

## Working within a fixed budget
- **One chat per warden.** A long chat costs more with every message. Sync out, then start the next warden in a new chat: this file and the code carry everything over.
- **Commit and push after every working step**, not only at the end.
- **After verdant, stop and report** what it cost, using the owner's usage page, and how many more the rest of the budget can carry. Give the amounts to the owner in the chat only, not in this public repo.
- **Keep a reserve** for the last tests, the pull request and fixes from the review. Do not start a warden that cannot be finished.
- Look at a few well-chosen pictures at a time, and do not start other agents without the owner's yes.

## Starting ideas (proposals, better ones are welcome)
Every warden is still the Quell: black glass, smoke and one cold spark. The silhouette alone must tell them apart from 100 m.

| World | Shape | Its own attack |
| --- | --- | --- |
| `verdant` (first, most players meet this one) | A walking arch of braided, thorned roots, the spark hanging inside it | Roots run through the ground in lines and burst up |
| `ember` | A cracked bell on four short legs, dark smoke pouring from its rim | It tolls: rings roll outward and must be jumped |
| `glacial` | A hanging crown of long black blades that never touches the ground | Blades drop one after another in a spiral |
| `dune` | A tall spiral fin that sinks into the sand and comes up elsewhere | The fin circles under the sand, then breaches |
| `archipelago` | A column of black water with slow glass arms | An arm falls along one long line, then drags back |
| `lumen` | A ring of dark petals that open and close | Petals turn a beam of darkness slowly round it |
| `barren` | Broken stones circling an empty centre | The stones close in, leaving one gap to stand in |

## Order of work
1. **Verdant**, complete. It sets the quality for the rest. Show the owner pictures before going on.
2. Ember and glacial. 3. Dune and archipelago. 4. Lumen and barren.

A world without its own warden yet keeps the present one.

## Where the code is
- `game/js/quell.js`: the look. `SIZE`, `SHARDS`, `QuellLook.make / pose / warden`. `pose()` places 128 shards for the three stages. Put each new warden in its own file, for example `game/js/wardens/verdant.js`, and choose by the world's kind. Shards alone may not be enough: `game/js/creatures/` can turn soft bodies into real meshes.
- `game/js/action.js`: the rules. `WARDEN`, `BODY.warden`, `Action.warden()` (states circle, wind, lunge, rest, stun, shed), `shed()`, `stepZones()`. Moves today are `slam`, `low` and `rain`.
- `docs/GAME.md`: what the fight should feel like.

## What must stay the same
- Three shells, then it burns. Between attacks it takes 40% damage, and full damage for about 1.7 s after one.
- A well-timed right click turns a blow back and stuns it for 3 s.
- Every attack is announced on the ground at least 0.75 s before it lands, and can be avoided on foot.
- Danger set to Light or Off still works. The fight can be won with 150 light.
- Saves from before must still load.

## Files
Yours: `game/js/quell.js`, `game/js/action.js`, new files in `game/js/wardens/`, their tests and tools.
Ask the owner first, because other work happens there: `game.js`, `fauna.js`, `player.js`, `renderer.js`, `shaders.js`, `ui.js`.

## How to check
- `node tools/quell-shots.mjs warden night` (also `day`, `wardenSide`, `wardenActs`): pictures. `node tools/quell-shots.mjs perf`: cost of a full fight.
- `node tools/fight.mjs 4`: the whole warden fight with real buttons.
- `node tools/test-action.mjs`: the rules, 117 checks today. Add checks for every new attack.
- Then every other `tools/test-*.mjs`. They need Node and Chrome, nothing to install.
- **Done** for one warden means: pictures of all three stages by day and night, a won fight, all tests passing, and no more frame time than the present warden on both graphics chips.

## Done
- Verdant, first stage (`ea61b73`): `game/js/wardens/verdant.js`. `wardens/tubes.js` holds bending limbs (instanced tubes) that later wardens can use too. `OWN` in `quell.js` lists the worlds with a warden of their own, chosen by `it.look`. Pictures: `node tools/quell-shots.mjs close day`.
- Verdant, stages two and three and the attack `roots` (`760605c`): `ROOTS`, `roots()` and `stepLine()` in `action.js`, drawn by `outbreak()` in `verdant.js`. Pictures: `node tools/quell-shots.mjs verdantActs day`.

- Verdant finished (`a89559a`). Slow chip 24.9 ms against 25.2 ms for the old warden (three runs in turn), fast chip 9.3 against 9.3.

- Plug-in point (`4e2e9df`). Read the top of `game/js/wardens/index.js` first: it lists everything a warden can say about itself. `verdant.js` is the example. Checks every warden must pass: `tools/warden-kit.mjs`, run by `node tools/test-warden-<world>.mjs`. Pictures: `node tools/quell-shots.mjs warden day,night --world=<world>`, the same with `close` and `acts`. A real fight: `node tools/fight.mjs 4 .6 110 --world=<world>`.
- Option `skirt(e)` (`7e90b8a`), described in `wardens/index.js`: barren and dune can return 0 while the traveller may stand inside or above them.

## Half done
Nothing.
## Next steps
An agent from another provider, or at least another chat, reviews `feature/world-wardens`. Then the six wardens, as the parallel plan says.
## Watch out for
- The private page needs the new folder `game/js/wardens/` as well, all of it.
- The camera often stands among the legs in a real fight. Look at pictures from `fight.mjs`, not only at the posed ones.
- On the slow chip many limbs behind each other are what costs. `sort()` in `tubes.js` helps, more limbs do not.
- Read "Project rules" in `PROJECT_CONTEXT.md`, above all originality and the commit identity.
- Nights on volcanic worlds are dark in front of the player: check that the ember warden can be seen.
- The warden can hide the player for half a second when it changes stage. Do not make that worse.
