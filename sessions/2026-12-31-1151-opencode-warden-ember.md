# Warden: ember · OpenCode in T3 Code · claude-opus-5-6
**State:** waiting for review
**Branch / PR:** `feature/warden-ember`, cut from `feature/world-wardens` at `4e2e9df`. Pull request: #1, into `feature/world-wardens`.

The brief: `2026-12-31-1045-claude-world-wardens.md`. The rules for working side by side: `2026-12-31-1108-claude-wardens-parallel.md`, Step 2.

## Done
- Claimed the task, own worktree and branch.
- First stage (`a217f44`): `ember.js` (look and rules), `ember-bell.js` (the mesh, its shader, and how it joins the renderer without changing it).
- Stages two and three and the attack `toll` (`5efe878`), own test file with 18 checks of its own. `skirt(e)` from `7e90b8a` is merged in and used.
- Finished and pushed (`578dfa8`), PR #1 into `feature/world-wardens`. Two real fights won with real buttons, every test file passes, `test-fauna.mjs --real` too.
## Half done
Nothing.
## Next steps
1. Somebody who did not write it reviews PR #1. Then it is joined as step 3 of the parallel plan says.
2. Measure the speed on both chips: `node tools/quell-shots.mjs perf --world=ember --one=0,1,2`, and the same with `--gpu=low`. If it is too slow, look first at the smoke (`C` in `air()`), then at the noise reads in the shader of `ember-bell.js`.
## Watch out for
- The private page needs the new file `game/js/wardens/ember-bell.js` too.
- `ember-bell.js` wraps `zoo.draw` to draw its own mesh. Another warden with a mesh of its own can do the same; the wrappers chain.
- Its places are right-handed with z BEHIND the warden, unlike the rest of the wardens, where z is ahead.
- `tick()` keeps the traveller on the warden as `e.you`; the shell needs it to wear away in front of the eye.
- Not checked: a whole fight at night, medium and low quality, riding during the toll, play by hand.
