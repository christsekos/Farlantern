# Wardens in parallel: how to split the work · Claude Code · claude-opus-5-6
**State:** plan ready. The six wardens below are free once the plug-in point is pushed.
**Branch / PR:** every warden gets its own branch `feature/warden-<world>`, cut from `feature/world-wardens`, with a pull request back into `feature/world-wardens`.

The shapes, the rules of the fight and the meaning of "done" are in `2026-12-31-1045-claude-world-wardens.md`. This file replaces its order of work, and its rule against several agents at once.

## Step 1: the plug-in point (by the agent that built verdant, before anyone else starts)
Verdant's look has its own file, but its attack sits inside shared lines of `action.js` (`think`, `warden`, `stepZones`, `hint`, the camera). Six branches changing those lines cannot be merged. So:
1. `game/js/wardens/index.js` maps the kind of world to its warden: how it looks (the class that `quell.js` draws) and how it fights.
2. A warden's file holds everything of its own: its moves with their warning times, when it picks them, what happens when a move starts, lands and runs on, the marks on the ground, the hint for the player, and what the camera needs.
3. `action.js` and `quell.js` only ask the warden. No world is named in them any more. Verdant is the first to use this, and plays exactly as before.
4. Six small files stand ready, `ember.js`, `glacial.js`, `dune.js`, `archipelago.js`, `lumen.js` and `barren.js`, already listed in the index. Until they are built they show the present warden.
5. Each warden has its own test file, `tools/test-warden-<world>.mjs`. `tools/quell-shots.mjs` and `tools/fight.mjs` take the world as an option.
6. All tests pass, then commit and push `feature/world-wardens`, and record it in **Actions** as "plug-in point ready".

## Step 2: six wardens at the same time
All that are left run at once: **glacial, archipelago, dune, lumen, barren** (ember is already being built in its own chat).

One chat coordinates and starts one agent per world, all in parallel:
- The coordinator makes a worktree for each world from the newest `origin/feature/world-wardens`, for example `git worktree add -b feature/warden-glacial ../farlantern-wardens/glacial origin/feature/world-wardens`, clones `.memory/` into it and sets its identity.
- The coordinator claims the five rows and is the only one of them that writes to the shared memory. The agents report to it.
- The coordinator writes no warden itself. It checks that the five outlines differ from each other, from verdant and from ember, and shows the owner the pictures.
- Every agent commits and pushes its branch after each stage, so nothing is lost if the credits run out.

Rules for each agent:
- **Before you start:** check that "plug-in point ready" is in **Actions**. If it is not, stop and say so.
- **Own working copy.** Work in your own Git worktree or clone. `.memory/` is not copied into a new worktree: clone it as section 2 of `AGENT_WORKFLOW.md` says, then set its identity before the first commit, because a new clone does not take it from the code repository: `git -C .memory config user.name "$(git config user.name)"` and `git -C .memory config user.email "$(git config user.email)"`. The address must end in `@users.noreply.github.com`.
- **Own files only:** `game/js/wardens/<world>.js`, `tools/test-warden-<world>.mjs`, new helper files named after your world. Do not change `action.js`, `quell.js`, `tubes.js`, `index.js` or another warden. If the plug-in point lacks something, write it in **Open questions** and tell the owner.
- **Look different.** Look at the pictures of the wardens that are already done. If yours could be mistaken for one of them from far away, change its outline.
- **Do not measure speed** while others run, the numbers would mean nothing. That happens in step 3. `tools/browser.mjs` lets two browsers run at a time and the others wait, so a slow start is normal.
- Show the owner pictures of the first stage, and go on without waiting unless the owner objects.

**A mistake to avoid (found in ember):** if a zone counts its own time in `tick()` through a list on the warden, a new attack must not drop the zones of the last one while they still run. They would stop in place and still hurt. Test it by letting the warden attack by its own timing for a minute, not one attack at a time.

## Step 3: joining (Claude Code)
Review each pull request, merge them one after the other, run every test, play each fight, measure the speed on both graphics chips, show the owner pictures. The page is updated only after the owner says yes.
