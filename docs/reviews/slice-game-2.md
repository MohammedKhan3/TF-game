# Game Design Judge: vertical slice (chapter 1), round 2

Played 2026-12-31 in headless Chromium through Playwright, in real time, with real key, mouse and touch events. Scripts and screenshots: `/tmp/judge-game2/`.

**Verdict: let full production start.** Every critical and major defect from round 1 is gone. I played New Game to the chapter card at 1280x720 with no page errors and no freeze. What remains is one weak puzzle goal, one weak phone viewport and a list of polish. Fix N1 and N2 before other chapters copy their patterns.

## Scores

| | Round 1, as shipped | Round 1, with C1 and C2 patched | **Round 2** |
|---|---|---|---|
| Gameplay & controls | 25 | 77 | **85** |
| Visual design | 80 | 83 | **88** |
| Puzzle creativity | 55 | 84 | **85** |
| Stability & performance | 8 | 74 | **87** |
| **Overall** | 25 | 78 | **86** |

These are scores for one opening chapter, not for a finished game.

## How it was tested
- **Full run, 1280x720, source:** title, opening, all four required puzzles, finale, chapter card, journal recap. Game clock 8:21, by a script that knew where to go. No hooks used for progress; a script placed the text caret for some edits.
- **After the finale:** hooks (`teleport`) took me back to the gorge for the loft, sloppy-jump and destroy tests.
- **390x844 touch:** New Game to walking on the bridge, by touch alone, except that the "12" came from Playwright's keyboard.
- **844x390 touch:** a copied save; title, gorge and tower slates only. Not a full run.
- **`dist/index.html` over `file://`:** opening to bridge, a reload during apply, then the tower and big lamp. Teleport used for travel.

## Round 1 defects, checked again

| # | Status | What I saw |
|---|---|---|
| C1 freeze on first command | **Fixed** | `init`, `plan`, `apply`, `validate`, `destroy` in real time; clock and camera stay finite; source and dist |
| C2 typewriter | **Fixed** | Text only grows; a full line completed untouched within my 5 s sample |
| M1 hints before a command | **Fixed** | "hint 1 of 3" appears in the world and in the slate |
| M2 lamp reach | **Fixed, very well** | Plans for 2, 6 and 8 draw different rings; each ledge says "holds" or "stays soft" (`l1`, `l6`, `l8`) |
| M3 fragment insert | **Fixed** | Caret inside a string, one click: the block landed below and `validate` passed |
| M4 phone slate size | **Fixed** | The slate controls I measured at both phone sizes are at least 40x40, apart from N11's popover button; close is on both tabs |
| m1 stale hint prompt | **Fixed** | Offered after 87 s stuck, gone once the puzzle was solved |
| m2 keyboard glyphs on touch | **Fixed** | Picture glyphs. A new overlap appeared (N5) |
| m3 wrong line, wrong place name | **Half fixed** | No "solid" line after destroy. "The ridge" still appears over the sunken yard (N4) |
| m4 ring numbers | **Fixed** | "6" measures about 10:1 before the lamp is lit; no moss over the numbers |
| m5 Enter edits the file | **Fixed** | Taking the slate no longer opens the page |
| m6 moss, indoor ash | **Fixed** | Moss is pale straw in the chapter's palette; no ash in the room |
| Tower forgiveness | **Fixed** | Ledges are still 3 tiles apart, but there is a ledge catch. 5 of 5 climbing jumps and 5 of 5 early-released jumps landed |

## Evidence

### Gameplay & controls: 85
- The loop now works end to end: look at a gap, open the slate, see the gorge above the code, plan, apply, walk across.
- After a successful apply the slate slides down, the camera takes over and Nib has a word before the next objective. This is the best moment in the chapter.
- Teaching is one key at a time, under the player's feet. The jump, sail, slate and measure prompts came when needed.
- Touch play in portrait works: walk, jump the crate, edit, apply, cross.
- Against it: long stretches ask only for walking right, and the sail stays optional, so the game's nicest movement is easy to miss.

### Visual design: 88
- Cohesive and confident: girder logo, dusk ridges, warm lamps against teal plans, amber for change, red for destroy.
- The slate frames the relevant place, so code and consequence are visible together at 1280x720.
- The big lamp's beam and the closing shot land emotionally.
- Against it: the tower before the lamp is murky, the lower third of walking shots is still mostly rock, and the overlays collide in places (N2, N4, N5, N6).

### Puzzle creativity: 85
- Four required puzzles form a good ladder: change a number, insert a block, write a block, share a budget.
- `6 + 6` was accepted. A 16-length bridge opened the loft: overbuilding on purpose is still the best idea here.
- The timber and oil limits create real trade-offs with other objects in the world.
- Against it: the fourth puzzle can be passed without meeting its own trade-off (N1), and the tower preview now states the outcome of each ledge, which is clear but leaves little to work out.

### Stability & performance: 87
- No page error or console warning in any played session, on source or dist.
- Reload during apply: bridge intact, next plan "No changes". Destroying everything while standing on the bridge: no trap.
- `npm test`: 852 passed. `npm run test:browser`: 59 passed, 1 failed (`tower: a jump that falls just short catches the ledge`). That test then passed twice on its own. My own browser was running at the same time, so load may be the cause.
- The suite now plays the chapter to its end on both source and dist.

| Software rendering, 4 cores | fps | p95 frame | canvas width |
|---|---|---|---|
| 1280x720 standing | 60 | 22.5 ms | 1280 |
| 1280x720 walking | 52 | 31.6 ms | 1280 |
| 1920x1080 standing | 51 | 31.1 ms | 1382 |
| 1920x1080 walking | 48 | 31.9 ms | 960 |
| dist 1280x720 walking | 56 | 24.1 ms | 1280 |

At 1080p the canvas falls to half width while walking. A real GPU should do better; I could not check.

## Remaining defects

### Critical
None found.

### Major
**N1. The last puzzle does not need its own idea, and can be solved out of order.**
- Seen: standing in the way-tower with the ridge bridge never built, I wrote the big lamp with `brightness = 1` and applied. It counted as solved, Nib said "One.", and the objective became "Sit down a minute." The bench was two obstacles away and I never saw the lamp light.
- Cause: the goal is `lit(cloud, 'overlook', 1)`. With the tower at 6 or 8, a lamp of 1 or 2 always fits in 10 measures of oil, so nothing has to be given up.
- Accept when: the big lamp has a visible physical need (something its light must reach) that cannot be met while the tower burns 8; at least two different budgets work; and applying from elsewhere either waits for the player to arrive before the scene plays, or replays it there. The objective never points past an unsolved gap.

**N2. In phone landscape the hologram is too small to read.**
- Seen at 844x390: the world strip above the slate is about 100 px high and shows from the outpost to the tower. The bridge is about 100 px wide, its post numbers are illegible, Nib's remark touches the plan label, and lamp labels sit on each other (`z0`, `z1`).
- Why it matters: seeing the result before applying is the core of the game.
- Accept when: at 844x390, with a plan showing, the target object fills at least half the strip's width, survey numbers are at least 9 px high, and no label overlaps another. Collapsing the slate during a plan would do it.

### Minor
- **N3. Nib runs one remark behind.** Running commands about 3 s apart, "Don't step on it! It's only what you've said so far" was on screen over the finished 4-plank bridge. Accept when a remark about a plan is dropped once that plan is applied or replaced.
- **N4. Place names replay.** "The ash yard", "The way-tower" and "The ridge" reappeared on closing the slate, the last one over the sunken yard, twice. Likely cause: `ui.js:66` hides and shows the label with the slate, which restarts its CSS animation. Accept when each name shows once, on entry only.
- **N5. Touch prompts overlap.** At 390x844 the "the slate" lesson is drawn over "Look" by the timber rack (`pc0`), and Nib's remark covers the bottom of the objective (`pc1`). Accept when no two prompts share pixels at either phone size.
- **N6. Landscape title.** With a save present, "Continue" and "New game" sit on the logo at 844x390 (`q0`). Accept when menu and logo do not touch.
- **N7. The useful half of an error is hidden.** At 1280x720 the terminal shows about 7 lines. "This needs 9 lengths of timber. The store holds 20 and 12 are already in use" is below the fold, and the line under the page only says `NotEnoughInStore`. Accept when the sentence with the numbers is visible without scrolling.
- **N8. The player sits on air.** In the finale the player stops left of the bench and takes the sitting pose there (`v1`). Accept when they sit on the bench.
- **N9. Reload during apply loses the moment.** The bridge stands, but the puzzle is unsolved and the objective still says "There is a page about a bridge" until another command runs. Accept when goals are checked on resume.
- **N10. The right budget edit fails once.** Lowering the tower and adding the big lamp in one apply gives an error that says to run apply again. This is honest Terraform, but it lands on the climax and the camera stays at the tower. Accept when Nib says plainly that oil has now come free, and the view returns to the big lamp.
- **N11. Small things.** The scope caption reads "NibEvery one of those", with no gap after the name. "Enter a value:" is printed twice. Tapping the world does not advance dialogue on touch; only the box does. The chapter subtitle runs to about 3 px from both edges at 390 px. The "What is different" button inside the `?` popover measured 34 px off the left edge there; I did not open the popover to confirm.

## What separates each score from 90 and 95

| | To reach 90 | To reach 95 |
|---|---|---|
| Gameplay & controls | N3, N9 and N10 fixed; one required use of the sail between puzzles | Movement with a second idea of its own, so walking stretches would be fun with no puzzle; confirmed by real players |
| Visual design | N2, N4, N5, N6 and N8 fixed; a more legible dark tower | Animation and lighting detail in every area at the level of the big lamp scene; sharp at 1080p on real hardware |
| Puzzle creativity | N1 fixed, so the budget is a real decision | One puzzle with clearly different good answers and visible consequences later; a tower preview that leaves something to deduce |
| Stability & performance | The browser suite green three runs in a row; walking p95 under 25 ms at 720p on this machine | Verified on real phones, Firefox and Safari; 1080p without dropping canvas scale |
| Overall | N1 and N2, plus the minor list | All of the above, and evidence that a newcomer finishes unaided and wants chapter 2 |

## Would I let full production start?
**Yes.** The core loop is proven, pleasant and stable, and chapter 1 can be finished on source and dist. Two conditions, in parallel with chapter 2:
1. N1: write down the rule that a puzzle's goal must need the idea it teaches, and must cope with being solved from elsewhere. Eight chapters will copy this pattern.
2. N2: settle the phone landscape layout before more structures and labels are designed for the slate view.

## Not tested
- Sound and music.
- Real GPU, real phones, on-screen keyboards, Firefox, Safari, gamepad.
- Human feel: pacing, frustration and reading time are my inference from scripted play and screenshots.
- Input latency was not measured again by me; the suite reports full run speed after 85 ms.
- Most accessibility settings, screen readers, colour blindness.
- The full chapter on either phone size, and the finale on dist by my own hand (the suite covers dist).
