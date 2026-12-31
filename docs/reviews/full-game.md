# Game Design Judge: full game, eight chapters

Frozen build `/tmp/judge-build`, headless Chromium (software rendering, 4 cores, shared with other sessions), played 2026-12-31. Scripts and screenshots: `/tmp/judge-game3/`.

**Verdict: a complete and often lovely game. No score reaches its gate yet.** I found no crash, no console error in the sessions whose log I checked, and no hard soft-lock. The gap is a short list of real defects, performance that is unproven, and no human playtest.

## Scores

| | Score | Gate |
|---|---|---|
| Gameplay & controls | **84** | 90 |
| Visual design | **89** | 90 |
| Puzzle creativity | **88** | 90 |
| Stability & performance | **83** | 95 |
| **Overall** | **86** | 93 |

## How it was tested
- `npm test`: 1038 passed. `npm run test:browser` (4 jobs): **90 passed, 2 failed**. Re-run of the two with 1 job: ch02 playthrough passed; ch08 "other ending" failed again (M4).
- Travel used the `journey` helpers (real key presses). Puzzles, failures and break attempts were my own inputs, with a few clicks on slate buttons. Teleport was used only in the phone and accessibility screenshot passes.
- Well over 40 screenshots read, mine and the suite's.
- Own hands, per chapter: see below. Hidden rooms entered and read by me: loft, dome, attic, founders' page. I tried for the hollow and did not get there; the cache lift stopped at the landing on my one try.
- Not walked by my own hand: ch3 after the culverts, ch5 past the stair, ch6 past the lift, ch7 high road and terrace, ch8 crossing and epilogue. For those I rely on the suite's runs and their pictures.

## Chapters

**1. Forgotten Outpost: 86.** Own play: opening, a 16 bridge (overshoot on purpose), a fall into the gorge, Restore this page, the loft and its receipt, destroy while standing on the bridge, reload just after `yes`, `state rm` then apply. All recovered: the fall lands in the yard, the reload keeps the bridge, `state rm` gives an honest `SiteOccupied`. Still the best teaching chapter. The plan hologram and red destroy ghost read at a glance. The loft was credited before I set foot in it (M2).

**2. Provider's Forest: 84.** Own play: failed `init`, a hand-written provider entry, root tone `high`, a spore fling, then emptied the page, destroyed the mast and restored the page. The forest is beautiful and the vertical shape is a real change from ch1. Spores are a good toy but the steering is fiddly: my two tries for the hollow failed, and the suite itself logged missed jumps. The fragment button can write a broken page (M1).

**3. Variable Vault: 86.** Own play: the variable prompt, my own `var.surface` with three offsets (instead of a local), pontoon to the dome, then `destroy` while standing up there. I dropped into a basin with a ladder in it. Water you set and then stand on is the clearest "code is the world" after the bridge. The three engraved floors make the arithmetic visible. Swimming is slow.

**4. Broken Blueprint Factory: 89.** Own play: the row solved with `count` over a list (the plan honestly shows 6 destroyed, 5 added), three falls at the gap, the hoist, names as a map, the attic. The best chapter for puzzle design: the obvious answer fails visibly and several answers have different costs. After the third fall Nib offers to "hold the air", a fine piece of assistance. The reach rings are excellent.

**5. Statekeeper's Library: 84.** Own play: rang without a ticket (clear refusal), solved the stair with `ignore_changes`, then destroyed the stair from the mezzanine. Drift and lock are staged well (the seal, the book plates). The stacks of dark shelves are the least readable layout, and there is more reading and waiting than doing.

**6. Dependency Mines: 83.** Own play: pipe, pump and a height-32 lift in one apply, buckets, lift ride, destroy of the mine page at the landing, reload. Taut and slack cables are a superb idea. The reload put me back at the mine head (M5). The dark palette flattens the level, and the cage puzzle's fragment does most of the work.

**7. Module Citadel: 87.** Own play: one `for_each` module plus gates in one apply without `moved`; Nib explained the demolition, four towers fell and rose, both puzzles counted. Echo lever. My odd solution just worked, which is the pillar. White on white is striking and costs some contrast (the quest line washes out).

**8. Final Infrastructure Core: 89.** Own play: `import` with 36 households (the plan exposes it), `destroy` of everything (the town refuses: `PeopleLiveHere`), rebuild, a 12-high spire to the founders' page, then the whole ring, the read-aloud, `yes` and the finale. The read-aloud before approval is the best moment in the game and the finale pays off all eight palettes. With nine-plus ghosts at once the labels and rings become a thicket (m2). Each sector has its own fragment, so synthesis is partly assembly.

## The criteria
- **Enjoyment:** strong writing restraint, each chapter has a moment. Walking between slate visits is still mostly walking.
- **Controls:** keys feel right; slate buttons, restore and hints work. Touch targets in the phone passes were all at least 40x40.
- **Difficulty progression:** good from 1 to 4; 5 and 6 ask for smaller ideas than 4; 8 is long but not harder.
- **Level variety:** the strongest quality: line, shaft, basins, production line, hub, mine, four-fold citadel, ring.
- **Replayability:** two endings, achievements, seven rooms, many valid solutions. Nothing rewards a neater solution on a second run.
- **Accessibility:** large text, high contrast, reduced motion, assisted jump and unhurried exist. See m1 and m4. Screen readers and colour blindness untested.

## Performance
**Not established.** Every run of mine shared the machine with other browsers (load 10 to 28 on 4 cores).

| Run | 1280x720 | 1920x1080 |
|---|---|---|
| Load about 10 to 13 | 15 to 60 fps, p95 17 to 100 ms; canvas often 720 wide | 13 to 33 fps, p95 50 to 150 ms; canvas 960 wide |
| Second run, load rising past 20 | 11 to 26 fps | 6 to 22 fps |

In the first run ch1 gave 48/35 fps (standing/walking), ch2 32/26, ch3 15/19, ch4 19/21, ch5 35/59, ch6 60/59, ch7 33/41, ch8 48/48. These are lower bounds. The order between chapters is too noisy to trust. The slice review measured 60/52 for ch1 on this machine. The canvas visibly drops resolution to cope.

## Defects

### Critical
None found.

### Major
**M1. A fragment button breaks the page (ch2).**
- Repro: open `canopy`, put the caret at the end of the `}` that closes `reach = {`, press "A tin maker's stamp".
- Seen: `signal = {…}` is written *inside* `reach`. Apply says `Invalid required_providers object`. Confirmed twice.
- Cause: `ui/slate.js` `insertFragment`: a caret line starting with `}` always inserts in front of that line, even when the caret is behind the brace.
- Accept: caret after a closing brace inserts after that line; from every caret position on the starting page, the stamp yields a page where `init` succeeds. Add that test.

**M2. Hidden rooms are "found" without going there.**
- Repro: ch1, apply a 16 bridge and stand at the gorge edge: `solved` is `gorge, loft`. Ch3 dome and ch4 attic were likewise counted while I stood elsewhere (gallery, hall).
- Effect: "Found the loft" and the seven-rooms achievement can be had unseen; the secret sound spoils the discovery. GAME_DESIGN intends this for the dome; I think that is wrong.
- Accept: a room counts, and sounds, only when the player is inside it. The page may still earn Nib's remark.

**M3. Phone landscape still hides the world (open since slice round 2, N2).**
- Seen at 844x390, ch2 and ch4: with the slate up the world strip is about 80 to 100 px, and in ch2 Nib's remark box covers most of it.
- Accept: a plan's target fills half the strip width, numbers at least 9 px, no remark over the target.

**M4. The browser suite is not green: ch08 "other ending" fails twice out of two.**
- Seen: the prompt held text in front of the typed command (`terrafoterraform init`, `terraform planterraform init`), so `init` never ran and apply said `Module not installed`.
- I did not establish whether the game keeps or swallows input or the test types too early.
- Accept: cause named; three green full runs.

**M5. Reload in ch6 loses a long stretch.**
- Repro: walk the chapter to the lift landing (43, 46) without touching the side checkpoints, reload, Continue: you are at the mine head (3, 8). The saved checkpoint is still `spawn`.
- Cause: `check-sump` (x 9) and `check-cage` (x 29) lie just off the route I and the helpers walk.
- Accept: every compulsory route crosses a checkpoint per section; reload after the lift resumes at the landing. Audit the other seven chapters the same way.

### Minor
- **m1.** Text at 175%: the slate header buttons are drawn over the "terminal" label (ch7), and the editor shows about four lines. Accept: no overlap; header wraps.
- **m2.** Ch8 full plan: labels and lamp rings cover each other. Accept: group `for_each` instances into one label; no overlap.
- **m3.** Touch: the d-pad covers the character at a level's left edge (ch2, both sizes). Accept: camera or pad leaves the character clear.
- **m4.** High contrast changes little in the world in ch2, ch6 and ch7; the design promises flat back layers. Accept: back layers visibly flattened in every chapter.
- **m5.** Ch1 `state rm` then apply: the error is honest, but the world gives no nudge towards `import` or Restore this place. Accept: one Nib line.
- **m6.** Ch2 spore steering needs more forgiveness. Accept: a catch or wider footing on the hollow and crown flings.

## What separates each score from its gate

| Score | Now → gate | Needed |
|---|---|---|
| Gameplay & controls | 84 → 90 | M1, M2, M5 and m3, m6; something to do on the longer walks (a second use of each toy inside its chapter) |
| Visual design | 89 → 90 | M3 and m2. Either alone with m1 would likely be enough |
| Puzzle creativity | 88 → 90 | One puzzle each in ch5 and ch6 as open as ch4's row, and less of ch6 and ch8 handed over in fragments |
| Stability & performance | 83 → 95 | M4, M5; a quiet-machine or real-GPU run showing p95 under 25 ms at 720p in all eight chapters and 1080p without heavy downscaling; Firefox and Safari; real phones |
| Overall | 86 → 93 | All of the above, plus evidence that newcomers finish unaided and enjoy it |

Fixing the listed defects would put visual design over its gate. It would not by itself put stability or overall over theirs: those need measurements and players that do not exist yet.

## Not tested
Sound and music; gamepad; real devices and on-screen keyboards; Firefox and Safari; screen readers; `dist` by my own hand (the suite covers ch1); human pacing and frustration.
