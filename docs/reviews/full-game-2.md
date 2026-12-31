# Game Design Judge: full game, round 2

Frozen build `/tmp/judge-build`, headless Chromium, software rendering, 4 cores, 2026-12-31. Scripts and screenshots: `/tmp/judge-game4/`.

**Verdict: a clear improvement. Most round-1 defects are fixed. No score passes its gate.** One new Major defect: high contrast erases signs and a clue.

## Scores

| | Round 1 | Now | Gate |
|---|---|---|---|
| Gameplay & controls | 84 | **89** | 90 |
| Visual design | 89 | **89** | 90 |
| Puzzle creativity | 88 | **88** | 90 |
| Stability & performance | 83 | **88** | 95 |
| Overall | 86 | **89** | 93 |

## Method
- `npm test`: 1473 passed, 0 failed.
- Browser specs I ran on a copy of the build: ch02 playthrough, ch06 both tests, ch08 "other ending" twice. All passed. **I did not run the full suite.**
- My own probes used real key presses where the point was input (fragment placement, walking, spores, state rm). Several set-ups used game calls (teleport, loading a solution's files, granting the tin stamp, submitting commands). Where that matters it is said below.
- I did not replay all eight chapters by hand this round.

## Round-1 defects

| | Result | Evidence |
|---|---|---|
| M1 fragment breaks the page | **Fixed** | Caret after the closing brace, real keys and button: entry lands inside `required_providers`, `init` succeeds. All 209 caret positions through `place()` give an entry inside the block. |
| M2 rooms found from outside | **Fixed** (loft, dome) | 16 bridge, standing at the edge: rooms `[]`. Inside the loft: `loft`. Dome built from the gallery: not counted; inside: counted. Attic not retested. |
| M3 phone hides the world | **Fixed** | 844x390, ch4 plan: slate shrinks to tabs and chips, the row of eight fills the width and labels read. Terminal comes back for validate and apply. |
| M4 suite not green | **Partly verified** | "Other ending" passed 2 of 2. The acceptance (three green full runs) is not met: TEST_REPORT records one full run, with one failure that was then fixed. |
| M5 reload in ch6 | **Fixed in ch6** | The ch06 playthrough, real keys, asserts `check-landing` at the landing; passed. I did not reload there myself, and did not audit the other seven chapters. |
| m1 text 175% | Fixed | Header buttons have their own row. The editor is still cramped, about six lines. |
| m2 ch8 label thicket | **Mostly fixed** | `for_each` instances are grouped (×3, ×6). Reach rings and "holds / reaches" tags still pile up at the upper right. |
| m3 d-pad covers character | Fixed | ch2, walked to the left edge at 844x390: character is clear of the pad. |
| m4 high contrast does little | **Changed, and now harmful** | See N1. |
| m5 no nudge after `state rm` | Fixed | Nib: "It's still standing. The book has only forgotten it." then names `import` and restore. |
| m6 spores too fiddly | Fixed | Root high: 5 of 6 steered flings with different delays reached the hollow level. The suite logged no missed jumps in ch2. |

## New and remaining defects

**N1 (Major). High contrast erases foreground information.**
- Repro: turn on High contrast and start ch7, ch2 or ch6.
- ch7: the site board ("YOU ARE HERE") and the "0" counter nearly vanish into white. ch2: the mast carved with crossed-out version numbers, which is a clue, is almost invisible. ch6: the "HEAD" sign disappears.
- Cause: `world/world.js`, chunk painting: every decor prop with `z < 5` is painted over with the flat colour, so readable props count as background.
- Accept: anything that carries text, a number or a clue stays at full contrast in all eight chapters.
- Screens: `hc.png`, `hc7.png`, `hc26.png`.

**N2 (Major, open). 1080p runs at half resolution without a graphics card.** See below.

**N3 (Minor).** Ch7 white on white still washes out the quest line, with high contrast on or off.

**Open from round 1:** long walks with little to do; in ch5 and ch6 no puzzle as open as ch4's row; ch6 and ch8 still hand much over in fragments (`fragment.cage` is still there). I saw no change that would move the puzzle score.

## Performance
Six seconds standing and six walking right from each chapter's start, one browser. `q` is the game's own resolution factor.

**Quiet run** (my browser only; load fell from about 8 to 2 on the 1-minute average):

| | fps | p95 | q |
|---|---|---|---|
| 1280x720 | 55 to 60 | 17 ms; ch2 standing 33 | 1 in ch1, 0.72 to 0.86 elsewhere |
| 1920x1080 | 53 to 60 | 17 ms; ch1 and ch2 walking 33 | 0.5 (960 px canvas) in ch2 to ch8; 0.6 to 0.72 in ch1 |

**Loaded run** (another session's browser suite running, load 5 to 12): 720p 36 to 56 fps, p95 up to 50 ms; 1080p 19 to 34 fps, p95 50 to 67 ms.

The frame rate is now good on a quiet machine. It is bought with resolution, and round 1's condition (p95 under 25 ms everywhere, 1080p without heavy downscaling) is not met. These are short samples at the chapter starts, not the heavy scenes.

## What separates each score from its gate
- **Gameplay 89 → 90:** something to do on the longer walks, and the checkpoint audit of the other seven chapters.
- **Visual 89 → 90:** fix N1. That alone should do it.
- **Puzzle 88 → 90:** one more open puzzle each in ch5 and ch6, and fewer handed-over blocks in ch6 and ch8.
- **Stability 88 → 95:** three green full suite runs; a real-GPU 1080p run at full or near-full resolution; Firefox, Safari, real phones.
- **Overall 89 → 93:** all of the above, and newcomers who finish unaided and say they enjoyed it.

## Not verified
Full browser suite; saga run; `dist`; full chapter replays by hand; attic entry; reload after the ch6 lift by my own hand; checkpoints in other chapters; reading the plan text while the phone slate is shrunk; real graphics card; Firefox; Safari; real phones; sound; gamepad; screen readers; colour blindness; human players.
