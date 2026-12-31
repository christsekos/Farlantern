# Farlantern: shared project context

## 1. What this project is
An original space-exploration game that runs in the browser. You fly from orbit to the ground without a loading screen, befriend and ride creatures, and relight five lanterns on every world while living darkness (the Quell) tries to stop you.
- **What matters most:** breathtaking 3D visuals, then smooth play, then real action. It must not be only discovery.
- **How it is built:** own WebGL2 engine, plain ES modules, no libraries, no build step. Models, textures and sound are all made in code.
- **Where things are:** the game is in `game/`, test and picture tools in `tools/`, design in `docs/GAME.md`, the technical record in `PROJECT_MEMORY.md`, all on `build/farlantern`, the main code branch.

## 2. Now
| Task | Agent and place | State | Updated (UTC) | Session file |
| --- | --- | --- | --- | --- |
| Joining the seven wardens | Claude Code (claude-opus-5-6), a separate copy, later branch `feature/world-wardens` | in progress: reviewed, joined and fought; measuring speed, then fixes | 2026-12-31 16:04 | 2026-12-31-1108-claude-wardens-parallel.md |
| README with pictures | Claude Code (claude-opus-5-6), owner's working copy, files `README.md` and `docs/media/` only | paused: on GitHub as `7773f08`. The second update, with the wardens, comes when they are finished and merged | 2026-12-31 14:01 | 2026-12-31-1216-claude-readme.md |
| Warden: ember | OpenCode in T3 Code (claude-opus-5-6), own worktree, branch `feature/warden-ember` | merged into `feature/world-wardens` with the ring fix, PR #1 | 2026-12-31 12:25 | 2026-12-31-1151-opencode-warden-ember.md |
| Warden: glacial | Claude Code in T3 Code (claude-opus-5-6), one subagent with its own worktree, branch `feature/warden-glacial` | waiting for review, PR #3 | 2026-12-31 14:51 | 2026-12-31-1214-opencode-five-wardens.md |
| Warden: archipelago | Claude Code in T3 Code (claude-opus-5-6), one subagent with its own worktree, branch `feature/warden-archipelago` | waiting for review, PR #6 | 2026-12-31 15:08 | 2026-12-31-1214-opencode-five-wardens.md |
| Warden: dune | Claude Code in T3 Code (claude-opus-5-6), one subagent with its own worktree, branch `feature/warden-dune` | waiting for review, PR #4 | 2026-12-31 14:56 | 2026-12-31-1214-opencode-five-wardens.md |
| Warden: lumen | Claude Code in T3 Code (claude-opus-5-6), one subagent with its own worktree, branch `feature/warden-lumen` | reviewed, ready to join, PR #2 | 2026-12-31 14:12 | 2026-12-31-1214-opencode-five-wardens.md |
| Warden: barren | Claude Code in T3 Code (claude-opus-5-6), one subagent with its own worktree, branch `feature/warden-barren` | waiting for review, PR #5 | 2026-12-31 14:56 | 2026-12-31-1214-opencode-five-wardens.md |

**Waiting for the owner:** nothing. All six wardens can start, the second group after the first.

## 3. Decisions (newest first)
- 2026-12-31 13:59 · **Decided** · The README goes to GitHub now, pushed by the owner. The wardens follow as a second update once they are finished. · (owner, in Claude Code)
- 2026-12-31 12:28 · **Decided** · The new wardens may be added to the README, after they are finished. · (owner, in Claude Code)
- 2026-12-31 12:09 · **Decided** · The five wardens that are left (glacial, archipelago, dune, lumen, barren) are built all at once, started from one chat in T3. This replaces the two groups. · (owner, in Claude Code)
- 2026-12-31 11:59 · **Decided** · `game.js` asks each warden how close the traveller can get, because barren and dune need it. Verdant and the common warden keep their distances exactly. · (owner, in T3 Code)
- 2026-12-31 11:30 · **Decided** · After verdant the same agent builds the plug-in point (step 1 of the parallel plan). Verdant must play exactly as before and all tests must pass. · (owner, in T3 Code)
- 2026-12-31 11:08 · **Decided** · The other wardens are built by several agents at the same time in T3, not one by one. · (owner, in Claude Code)
- 2026-12-31 10:38 · **Decided** · The T3 agent builds World wardens, a different guardian for every kind of world, starting with verdant. The budget there is fixed, so finish one at a time. · (owner, in Claude Code)
- 2026-12-31 · **Decided** · Agents share this memory, following `AGENT_WORKFLOW.md`. Use the Claude tokens that expire on 3 January 2027 in T3 for a Farlantern task. · (owner, in Claude Code)
- 2026-12-31 · **Decided** · Update the private page with level flight, named lanterns, ribbons and the travel companion. · (owner, in Claude Code)
- 2026-12-30 · **Decided** · Build level flight, named lanterns with their own flames, and ribbons of light between lit lanterns. The travelling companion was the owner's idea too. · (owner, in Claude Code)
- 2026-12-29 · **Declined** · Multiplayer, not now. · (owner, in Claude Code)
- 2026-12-29 · **Decided** · Movement must feel as smooth as possible, and the picture must never look blurry: do not trade sharpness for speed. · (owner, in Claude Code)
- 2026-12 · **Decided** · The repository stays public for now, and nothing that should not be public may be in it. · (owner, in Claude Code)
- 2026-12 · **Decided** · More action, not only discovery: the Quell, lantern fights, a warden on every world. · (owner, in Claude Code)
- 2026-12 · **Decided** · Creatures are a headline feature. The first one is named Pæonixum (file id `hollowcrest`). · (owner, in Claude Code)
- 2026-12 · **Decided** · Commits carry only the owner's identity, with no co-author line. · (owner, in Claude Code)
- Earlier technical decisions and their reasons: the table in `PROJECT_MEMORY.md`.

## 4. Open questions
- 2026-12-31 12:25 · May the ember warden get a bell sound of its own? The toll now uses the ordinary slam, because `audio.js` is shared by all wardens. Recommended: yes, after the wardens are joined, together with sounds the others may need. · asked by OpenCode
- Ideas for later (proposals): giants such as the Kilnwalker called down in a beam at a lit lantern; short in-game tips for winning light back and beating the warden.

## 5. Project rules
- **Original only.** No names, characters, creatures, art, levels, music or text from any existing game, film or book, and no close variations of them.
- **Commit identity.** Commit only as the owner, with their GitHub noreply address, and no co-author or "generated with" line. A fresh clone may fall back to another address, so check `git config user.email` in every clone, `.memory/` included, before the first commit. It must end in `@users.noreply.github.com`.
- **The repo is public, this branch too.** No real names, emails, computer paths, private links or the owner's pictures.
- **The private page.** A friend plays there. Only the owner's Claude Code desktop session updates it, and only after the owner says yes each time.
- **Pictures.** Show the owner pictures when a stage is ready. `shots/` is ignored by Git, so put them there.
- **Effort.** Extra high for visual work, high for code.
- **Tests before "done".** Run every `tools/test-*.mjs`, and `test-fauna.mjs` once more with `--real`. Look at real pictures as well: tests cannot see ugliness.
- **Speed.** The game must stay playable on a slow built-in graphics chip (about 30 ms a frame) as well as on a fast one. `--gpu=low` in the tools picks the slow chip.
- **One browser at a time when measuring speed**, and at most two for pictures. `tools/browser.mjs` keeps the queue.
- An untracked `trailer/` folder in the owner's own working copy belongs to another chat. Leave it alone.

## 6. Actions (newest first)
- 2026-12-31 16:04 · Claude Code (claude-opus-5-6) · Reviewing PR #3 to #6 and joining all seven wardens, in a separate copy, nothing pushed yet. No conflict, every test file passes, own files only. Six different fights per stage by their own timing: no attack stood still. One whole siege won against each of the seven in the real game, by day, no errors. Speed on both graphics chips is being measured now
- 2026-12-31 15:08 · Claude Code in T3 Code (claude-opus-5-6) · Archipelago warden finished, and with it all five: every test file passes on `b03c59d`, seven real fights won. The five branches were joined in a temporary copy on top of `6a9508d`: no conflict, every test file passes with all seven wardens in. Nothing merged, not reviewed, speed not measured · PR #6
- 2026-12-31 14:56 · Claude Code in T3 Code (claude-opus-5-6) · Archipelago warden: stage one no longer looks like a person (a jet that grows thinner and tears into drops), and the field of the drag is dark with cold arrows, clear by day. Every test file passes, two more real fights won. One small change left: no ball on the raised arm in stages two and three · `2394434`
- 2026-12-31 14:56 · Claude Code in T3 Code (claude-opus-5-6) · Dune and barren wardens finished: every test file passes on `b74dd89` and on `c0ee7f5`, `test-fauna.mjs --real` too. Not reviewed yet, speed not measured · PR #4, PR #5
- 2026-12-31 14:51 · Claude Code in T3 Code (claude-opus-5-6) · Glacial warden finished: every test file passes on `aea3cc5`, `test-fauna.mjs --real` too. Not reviewed yet, speed not measured · PR #3
- 2026-12-31 14:48 · Claude Code in T3 Code (claude-opus-5-6) · Dune warden: new crest without any curl (a split pane of black glass), stages two and three and its own attack: it goes under the sand, circles and breaks out where the ground was marked. 67 warden checks pass, four real fights won, speed not measured · `b74dd89`
- 2026-12-31 14:48 · Claude Code in T3 Code (claude-opus-5-6) · Barren warden: stages two and three and its own attack, the stones close in round the traveller and leave one hollow, marked by a ring of warm light. 62 warden checks and 117 action checks pass, five real fights won; the stones are carved in a worker only when it appears. Speed not measured · `c0ee7f5`
- 2026-12-31 14:47 · Claude Code in T3 Code (claude-opus-5-6) · Glacial warden: stages two and three and its own attack `gyre`, blades that fall one after another along a marked spiral; crown, then hanging screw, then a wall of blades. 44 warden checks and 117 action checks pass, a real fight won in 65 s, speed not measured · `aea3cc5`
- 2026-12-31 14:25 · Claude Code in T3 Code (claude-opus-5-6) · Archipelago warden: the outline reads as standing water now, stages two and three built, own attack `drag`: an arm falls along a line and is dragged sideways. 59 warden checks and 117 action checks pass, four real fights won. The coordinator sent it back for two things: stage one looks like a robed figure from far away, and the marks of the drag are too faint on violet grass by day · `c4cd07d`
- 2026-12-31 14:22 · Claude Code (claude-opus-5-6) · Reviewed PR #2 (lumen): own files only, no fault found, ready to join. Joined with ember in a throwaway copy without a conflict: every test file passes there (lumen 46, ember 32, action 117, fauna 96). Both wardens also fought about four minutes per stage by their own timing: no attack stood still. PR #1 as merged has the ring fix. Not checked: speed, a fight in the real game, and the camera among lumen's petals at stage three · `61c9488`
- 2026-12-31 14:12 · Claude Code in T3 Code (claude-opus-5-6) · Lumen warden finished: every test file passes on `61c9488`, `test-fauna.mjs --real` too. Not reviewed yet, speed not measured. It joins the newest `feature/world-wardens` (ember is in it since PR #1 was merged on GitHub at 13:59) without a conflict; the two were not tested together · PR #2
- 2026-12-31 14:05 · Claude Code in T3 Code (claude-opus-5-6) · Lumen warden: stages two and three and its own attack `dusk`, a beam of dark that turns round it (run ahead of it, cross behind it or jump it); cup, then flat flower, then a standing fan. 46 warden checks and 117 action checks pass, a real fight won in 78 s, speed not measured · `61c9488`
- 2026-12-31 14:01 · Claude Code (claude-opus-5-6) · Pushed the README, its pictures and the trailer scripts to `build/farlantern`, for the owner. The front page shows it and all ten picture files load from GitHub · `7773f08`
- 2026-12-31 13:35 · Claude Code in T3 Code (claude-opus-5-6) · Took over the five wardens in the same chat, as the owner asked, after a usage limit stopped all five OpenCode subagents in the middle of stages two and three. Checked first: every pushed first stage passes its own checks (barren 25, glacial 24 with its unsaved work, lumen 26, dune 24, archipelago 19) and the 117 action checks; nothing pushed was lost · `sessions/2026-12-31-1214-opencode-five-wardens.md`
- 2026-12-31 13:23 · OpenCode in T3 Code (claude-opus-5-6) · Archipelago warden: first stage built and shown to the owner in pictures by day and night, a column of black water in its own pool with glass jets bending out of it; its 19 checks and 117 action checks pass, no real fight played yet. The coordinator asked for a smoother column, because from far away it looked like a twisted tree and so too close to verdant · `ed95791`
- 2026-12-31 13:14 · OpenCode in T3 Code (claude-opus-5-6) · Dune warden: first stage built and shown to the owner in pictures by day and night, one leaning fin of layered black glass out of the sand; its 24 checks and 117 action checks pass, other test files not run yet. The coordinator had the crest changed: a single clean curl came too close to a known film image, against the rule on originality · `02ac605`
- 2026-12-31 13:10 · OpenCode in T3 Code (claude-opus-5-6) · Barren warden: first stage built and shown to the owner in pictures by day and night, nine broken stones with black glass inside circling an empty middle; its 25 checks and 117 action checks pass, other test files not run yet · `6474d5e`
- 2026-12-31 13:08 · OpenCode in T3 Code (claude-opus-5-6) · Lumen warden: first stage built and shown to the owner in pictures by day and night, a wide cup of dark petals on the ground that breathes and parts like a gate when the traveller comes near; its 26 checks and 117 action checks pass, other test files not run yet · `a0341c5`
- 2026-12-31 12:53 · OpenCode in T3 Code (claude-opus-5-6) · Glacial warden: first stage built and shown to the owner in pictures by day and night, a hanging crown with its blades pointing down, own mesh; its 22 checks and 117 action checks pass, other test files not run yet · `e1230e6`
- 2026-12-31 12:36 · Claude Code (claude-opus-5-6) · Fixed the rings that stood still in PR #1 (ember), as the owner asked. New check: three minutes at stage two by its own timing, fails without the fix. Every test file passes, ember has 32 checks. Ready to join; speed and a fight in the real game come then · `535e1b0`
- 2026-12-31 12:29 · Claude Code (claude-opus-5-6) · Reviewed PR #1 (ember): own files only, its 31 checks, verdant's and the action checks pass. **One bug to fix before merging:** a second toll at stage two replaces `e.tolls`, so rings of the first that are still rolling stop where they are and can still hurt (24 of them in 8 minutes of play). A one-line fix in `tick()` was tried in a separate copy and leaves none; not on the branch yet. Not checked: speed, a fight by hand · `578dfa8`
- 2026-12-31 12:28 · Claude Code (claude-opus-5-6) · Committed the README, its pictures and the trailer scripts on `build/farlantern`, asked for by the owner. The two trailer videos (100 MB) were left out. Not pushed · `7773f08`
- 2026-12-31 12:25 · OpenCode in T3 Code (claude-opus-5-6) · Ember warden finished: three stages by day and night, the toll, two real fights won (63 s and 70 s), every test file passes (ember has 31 checks). Speed not measured, as the parallel plan says; not reviewed yet · PR #1, `578dfa8`
- 2026-12-31 12:16 · OpenCode in T3 Code (claude-opus-5-6) · Started five subagents at once, one per warden (glacial, archipelago, dune, lumen, barren), each in its own worktree on its own pushed branch; each has a reserved outline so that no two look alike · `sessions/2026-12-31-1214-opencode-five-wardens.md`
- 2026-12-31 12:16 · Claude Code (claude-opus-5-6) · New README with a banner, three moving clips, pictures of the seven worlds and twelve creatures, controls and how to run it. Rendered through GitHub's own Markdown service, every link and picture found, run command tried · not committed yet
- 2026-12-31 12:16 · OpenCode in T3 Code (claude-opus-5-6) · Ember warden: stages two and three and its own attack, the toll (rings that roll out and must be jumped, 1, 2 and 3 of them); 31 warden checks pass, real fight not played yet, speed not measured · `5efe878`
- 2026-12-31 12:07 · OpenCode in T3 Code (claude-opus-5-6) · Ember warden: first stage built and shown to the owner in pictures by day and night, own mesh of glass sherds and basalt legs; it still fights like the common one, 117 action checks and 12 warden checks pass · `a217f44`
- 2026-12-31 11:59 · OpenCode in T3 Code (claude-opus-5-6) · New option `skirt(e)` for wardens: how close the traveller can get, 0 for no obstacle. Verdant and the common one measured in the running game at 5.6, 6 and 4.2 m as before; all tests pass, a real fight won · `7e90b8a`
- 2026-12-31 11:48 · Claude Code (claude-opus-5-6) · Checked the plug-in point: read how wardens plug in and ran every test file, all pass. Ember, glacial and archipelago can start. The full code review comes when the wardens are joined · `4e2e9df`
- 2026-12-31 11:44 · OpenCode in T3 Code (claude-opus-5-6) · **plug-in point ready** on `feature/world-wardens`: one file per warden, six stand ready. Verdant and the common warden play exactly as before (whole fights compared slice by slice), all tests pass, not reviewed yet · `4e2e9df`
- 2026-12-31 11:30 · OpenCode in T3 Code (claude-opus-5-6) · Verdant warden finished: three stages, its own attack, fight won three times with real buttons, every test passes, frame time level with the old warden on both chips · `a89559a`
- 2026-12-31 11:08 · Claude Code (claude-opus-5-6) · Planned the parallel work on the other six wardens: a plug-in point first, then one branch per warden · `sessions/2026-12-31-1108-claude-wardens-parallel.md`
- 2026-12-31 11:04 · OpenCode in T3 Code (claude-opus-5-6) · Verdant warden: stages two and three, the root attack, and the game now uses it on verdant worlds; 131 action checks pass, real fight and speed not measured yet · `760605c`
- 2026-12-31 10:57 · OpenCode in T3 Code (claude-opus-5-6) · Verdant warden: first stage built and shown to the owner in pictures; the rules are unchanged so far, action tests pass · `ea61b73`
- 2026-12-31 10:45 · Claude Code (claude-opus-5-6) · Set up this shared memory and wrote the brief for World wardens · branch `memory`
- 2026-12-31 10:28 · Claude Code (claude-opus-5-6) · Updated the private page, and checked that all 11 changed files match the repo · code commit `1ce5c84`
- 2026-12-30 · Claude Code (claude-opus-5-6) · Built the travel companion and finished the ribbons, all tests pass · `1ce5c84`
- 2026-12-30 · Claude Code (claude-opus-5-6) · Built level flight, named lanterns with their own flames, and the ribbons · `9bc69b5`
- Everything before that: the log in `PROJECT_MEMORY.md`.
