# Game Design Judge: vertical slice (chapter 1)

Played 2026-12-31 in headless Chromium through Playwright, with real key, mouse and tap events. First pass blind; source read only after the game froze. Scripts and screenshots: `/tmp/judge-game/`.

**Verdict: do not ship. The first Terraform command permanently freezes the game**, in `src/` and in `dist/index.html`. Behind that bug is a good game.

## Scores

"As shipped" is the official score. "With C1 and C2 patched" is what I saw after changing the frame-clock name and the typewriter condition **in my own browser only** (request interception; `src/` untouched).

| | As shipped | With C1 and C2 patched |
|---|---|---|
| Gameplay & controls | **25** | 77 |
| Visual design | **80** | 83 |
| Puzzle creativity | **55** | 84 |
| Stability & performance | **8** | 74 |
| **Overall** | **25** | **78** |

The patched column is not a promise: retest after the real fix. 90 would mean standing beside a well-reviewed indie release.

## How it was tested
- Unpatched: blind play from title to first command (opening watched in full, room and yard explored), then three clean repeats: two on source, one on dist.
- Patched: played from New Game to the "Chapter 1 complete" card, across several sittings of one save, including a reload.
- After completion I used the `teleport` test hook to return to the gorge for the loft and jump tests. Viewport checks used hooks to grant slate and coat and to reach the gorge.
- Viewports 1280x720, 1920x1080, 390x844 touch, 844x390 touch: title, room, gorge and slate only. Not a full playthrough on each.

## Evidence

### Gameplay & controls
- Keydown to movement: 10 presses, 5.5 to 28 ms, mean about 17 ms. Full run speed 210 px/s in 85 to 92 ms. Tap jump 1.69 tiles, held jump 3.38. This is responsive.
- Falling returns you to the checkpoint within about a second, with a joke ("We'll call that a survey").
- The coat-sail updraft is a pleasure, and it leads to optional ledges.
- As shipped, nothing after the first command can be played.
- Way-tower ledges are 3 tiles apart against a 3.38 maximum: about 11% margin, and a miss drops you down. My bot fell on its first try, partly from releasing jump early. "Assisted jump" exists in Settings; I did not test it.

### Visual design
- Strong, coherent mood: girder logo, dusk ridges, warm lantern against teal holograms, bridge assembly, red dissolve on destroy (`a0`, `x1`, `ap0`, `de0`).
- Weak spots: lit moss is flat neon green, unlike anything else on screen (`c_top2`); ash falls inside the closed outpost room (`c1`); the lower third of most walking shots is empty rock.
- On this software renderer the canvas drops to 60-72% resolution and looks soft.

### Puzzle creativity
- **Gorge:** hanging posts numbered 1 to 12 turn a number in code into a distance you can see. A 4-plank bridge really is 4 planks. 9 planks plus a running jump was accepted, as were `6 + 6`, `"12"` and `max(3,12)` in plan.
- **Loft:** over-building to 20 planks and jumping reaches a hidden room. Best idea in the chapter.
- **Ridge:** a gap with no page, so you write the block yourself. Good progression: edit, insert, author.
- **Tower:** light radius that hardens moss is a fine idea, badly previewed (M2).

### Stability & performance
- As shipped: total failure (C1).
- Patched, all survived: destroying the bridge while standing on it, reload during apply (bridge intact, plan clean), six applies typed back to back, empty file, duplicate site, wrong-case site, over-budget timber, 14 odd `length` values. Errors were specific and named the line. No page errors in the patched session. No soft lock found.
- Load: 77 files, 876 KB, about 0.2 s from localhost. Heap about 10 MB.

| Software rendering, 4 cores | fps | p95 frame | canvas scale |
|---|---|---|---|
| 1280x720 yard, settled | 60 | 21 ms | 0.72 |
| 1280x720 slate open | 44 | 29 ms (one 410 ms stall) | 0.72 |
| 1920x1080 yard, settled | 58 | 22 ms | 0.60 |
| 1920x1080 slate open | 53 | 25 ms | 0.60 |

A 1080p session read 19 fps shortly after loading, before quality had adapted.

- `npm test`: 337 passed. `npm run test:browser`: 39 passed, 1 failed (`slate > history, completion, and saying no`); that file then passed twice on its own, so it looks flaky. An earlier run was cut off by my own timeout and is not counted.
- **Why a green suite missed C1:** its chapter playthrough uses `manual(true)` and `step(ms)`, which bypasses `frame()`, where the bug is.

### Accessibility
- Very good settings: text size, plain font, high contrast, reduced motion (picked up from the system preference), captions, assisted jump, half speed, press-once toggles. I saw that they exist; I did not test each effect.
- Dimmed objective text measures about 4.0:1 at 1280x720. The wall ring's "6" measures about 2.2:1, and moss covers the "3".

### Replayability
Moderate for its length: hidden loft, papers, two sail ledges, achievements, chapter card. My run's game clock read 6:56, by someone moving with scripts. No reason to replay the puzzles beyond the loft.

## Defects

### Critical
**C1. The first command of any kind freezes the game for good.**
- Repro: New Game, take the slate, click `init` (or `plan`). Wait 5 s.
- Seen: world disappears, only sky remains; command output never finishes; after closing the slate the player cannot move (`brick_init_1`, `brick_src_2`). Reloading recovers until the next command.
- Cause: `Game.last` is both the frame timestamp (`game.js:446-447`) and the last-command record (`game.js:340`). `now - {object}` is `NaN`, which spreads to time, camera and physics.

### Major
**C2 (major, and the first thing a player sees). Dialogue types backwards and never finishes.**
- Repro: New Game, do not press anything at Nib's first line.
- Seen: text loops between about 33 and 42 characters; still looping after more than 50 s. Pressing a key completes it. It also hit "I'm Nib."
- Cause: the punctuation pause (`dialogue.js`, `this.acc -= 5`) makes `n` negative, and `if (n)` then removes characters.

**M1. Hints throw errors and do nothing before the first command.**
- Repro: take slate and coat, walk into the yard, press H while the hint button glows. No response; repeated `Cannot read properties of undefined (reading 'some')`.
- Cause: same field as C1, a timestamp read as a command (`ch01.js:10`).

**M2. The lamp hologram does not show its reach.** Plans for brightness 2, 6 and 8 look the same (`l_2`, `l_6`, `l_8`). The hologram pillar fails in the one puzzle about radius.

**M3. Clicking a code fragment breaks the page.** It pastes at the caret, which sat inside the bridge block when the slate opened: "Unsupported block type" (`l0`). The tier 3 hint says the piece is "above the page"; it is below it.

**M4. Phone slate controls are too small.** At 844x390, command chips are 19 px high, `esc` is 20 px, labels 10 to 11 px, and `destroy` runs off the edge. At 390x844, `esc` is 20 px high and is missing from the Page tab.

### Minor
- m1. "H Nib has a thought" stayed on screen from the tower to the end of the chapter, after its puzzle was solved.
- m2. Touch players are shown keyboard keys (`← →`, `T`, `E`, `Esc`); at 844x390 the walk prompt sits under the d-pad.
- m3. After destroying the bridge underfoot, Nib says "Oh, that's solid", and "The sunken yard" appears over the ash yard.
- m4. Ring numbers are low contrast and partly covered.
- m5. Taking the slate puts the caret in the code, so Enter pressed to skip talk edits the file.
- m6. Moss colour, indoor ash.

## Ranked improvements

| # | Change | Accept when |
|---|---|---|
| 1 | Separate the frame clock from the command record (C1, M1) | A **real-time** browser test (no `manual`, no `step`) plays New Game to the chapter card on source and dist; `game.time` and camera are finite after every command; zero page errors |
| 2 | Fix the typewriter (C2) | In real time, visible length never decreases and every chapter 1 line completes untouched within 6 s |
| 3 | Show planned light radius (M2) | Plans for 2, 6 and 8 draw rings of those radii in tiles, and mark which ledges would harden |
| 4 | Insert fragments safely (M3) | With the caret on any line of the page, one click leaves a page that passes `validate`; hint text matches the layout |
| 5 | Phone slate (M4, m2) | At both phone sizes every slate control is at least 40x40 px, fully on screen, and the slate can be closed from both tabs; no keyboard glyphs in touch mode |
| 6 | Retire stale prompts and lines (m1, m3) | The hint prompt disappears within 1 s of its puzzle being solved; no "solid" line when the bridge does not exist |
| 7 | Readable rings (m4) | Numbers at least 4.5:1 and never overlapped by moss, at 1280x720 |
| 8 | Tower forgiveness | Ledge rises of at most 2.75 tiles, or a ledge-grab; a missed jump costs at most one ledge |
| 9 | Moss and indoor weather (m6) | Moss uses the chapter palette; no ash particles inside the closed outpost room |

## Not tested
- Sound and music: not heard at all.
- Real GPU, real phones, on-screen keyboards, Firefox, Safari, gamepad.
- Human feel: jump timing, reading pace, boredom and frustration are my inference from scripted input and screenshots.
- Screen readers, colour blindness, enlarged text, and the effect of most accessibility settings.
- Offered-hint pacing for a real stuck newcomer; I knew the solutions by then.
