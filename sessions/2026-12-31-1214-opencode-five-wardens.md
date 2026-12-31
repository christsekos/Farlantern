# Five wardens at once (glacial, archipelago, dune, lumen, barren) · OpenCode in T3 Code · claude-opus-5-6
**State:** waiting for review. All five wardens are finished; from 13:35 the chat ran in Claude Code in T3 Code (claude-opus-5-6), because OpenCode was stopped by a usage limit.
**Branch / PR:** one branch per world, `feature/warden-<world>`, all cut from `feature/world-wardens` at `7e90b8a`. One pull request each, back into `feature/world-wardens`. Nothing is merged from this chat.

This chat coordinates and writes no warden itself. One subagent per world, all in parallel, each in its own worktree. Only the coordinator writes to this memory. The brief: `2026-12-31-1045-claude-world-wardens.md`. The rules: `2026-12-31-1108-claude-wardens-parallel.md`, Step 2.

## Done
- Claimed the five rows.
- Five worktrees and branches, `.memory/` and the identity set in each, five subagents running since 2026-12-31 12:16 (claude-opus-5-6, extra high effort). Each one stops after a stage, reports, and is sent on at once.
- Outlines reserved: glacial hangs in the air, blades down; archipelago one narrow flowing column with slow arms; dune one leaning, lopsided fin; lumen a wide low cup of petals on the ground; barren separate stones round an empty middle.
- Glacial, first stage (`e1230e6`): `glacial.js` and its own mesh in `glacial-crown.js`. It hangs in the air, `skirt` is 0, and it sinks to about 11 m when somebody comes near, because the camera cannot look up further.
- Wish for the plug-in point, not essential: the height at which the light strikes is fixed at about 1.7 m in `action.js`, and under glacial there is only air there.
- Lumen, first stage (`a0341c5`): `lumen.js` and its own mesh in `lumen-petals.js`. Up to 22 large solid petals overlap, drawn nearest first: measure this one carefully on the slow chip in step 3.
- Barren, first stage (`6474d5e`): `barren.js` and its own stones in `barren-stones.js`. `skirt` is 0. Asked for in the next stage: a clearer empty middle, a better outline at night, and no carving of stones (0.15 to 0.3 s) when the game loads on other worlds.
- Dune, first stage (`02ac605`): `dune.js`, its glass in `dune-fin.js` and the sand in `dune-sand.js`. The round curl at the top is being replaced by layers that end at different heights, because of the rule "no close variations". Reviewers: check that it is really gone in all three stages.
- Archipelago, first stage (`ed95791`): `archipelago.js` and its water in `archipelago-water.js`. The see-through effect copies the picture at half size and draws the water a second time: measure this one carefully on the slow chip in step 3.
- All five first stages are built. Next to each other the outlines differ; two corrections are under way, the top of dune and the column of archipelago.
- Lumen, all three stages and its attack (`61c9488`), beam in `lumen-beam.js`. For step 3: measure stage three (14 large petals behind each other) and two beams at once on the slow chip; the beam of stage three was never met in a real fight; in one fight picture the camera stood among the petals at stage three and saw little.
- Worth knowing for every long attack: shades of the siege walk in while it lasts and their hits count against the warden in the shared test. Lumen lets them start no blow during its beam and for 2 s after.
- Archipelago, all three stages and its attack (`c4cd07d`). The see-through effect copies the picture at half size, at most once a frame, only while the warden is in view, and not at all on the low setting. A turned-back blow or a shed shell takes the marks of the drag away and the arm falls apart (rule in `action.js`).
- Glacial, all three stages and its attack (`aea3cc5`). Weakest view: the low sweep, where the spark is in the picture only half to two thirds of the time and large glass passes close to the camera. 4 to 13% of the marked circles are hardly in the picture, mostly when the player turns away and runs.
- Dune, all three stages and its attack (`b74dd89`). The curl is gone in all three stages, checked in the pictures. For step 3: the cracks are worked out for every pixel of very large panes, measure it on the slow chip. In a real fight the marked ring can sit at the lower edge of the picture.
- Found in dune, may touch every glass warden: the shared renderer dims reflections in the shade with a hard cut within 72 degrees of the sun, which shows as dark square patches. Dune softens it in its own shader.
- Barren, all three stages and its attack (`c0ee7f5`), in five files `barren*.js`. For step 3: look for a stutter when it first appears, on a quiet computer (single frames of 0.2 to 1.2 s were seen while other browsers ran, verdant showed the same; 76 ms in the quietest run). Stage three is the loosest shape.
- Wish for the plug-in point, from glacial: an option for the height at which light strikes, now fixed at about 1.7 m in `action.js`.
- Archipelago, last corrections (`b03c59d`): nothing in it looks like a person or a tree any more, and the field of the drag is clear by day.
## Half done
Nothing.
## Next steps
Step 3 of the parallel plan, by an agent that did not write them: review PR #2 (lumen), #3 (glacial), #4 (dune), #5 (barren) and #6 (archipelago), merge them one after the other, play each fight, also at night, and measure the speed on both graphics chips. The lines under Done marked `step 3` say what to measure first. The five join in any case: tried in a temporary copy on top of `6a9508d`, no conflict, every test file passes with all seven wardens in.
## Watch out for
- Speed is not measured here, that is step 3 of the parallel plan.
- Ember belongs to another chat.
