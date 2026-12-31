# Story Judge, round 2: vertical slice (opening + chapter 1)

**Story & mystery: 80 / 100** (round 1: 66). This scores only what is in the build.
**Plan for chapters 2-8: 87 / 100** (round 1: 82). On paper only; no part of the 80.
**Full production: yes, with conditions.** Fix N1-N4 in the slice, and P1-P3 in the bible before those chapters are scripted. The slice is not yet at 90.

## How it was judged

- Chromium, 1280x720, real clock, real key presses, no teleports. Three runs against `node tools/serve.mjs 8791`. No page errors or console warnings in any of them.
- **Run 1:** opening unskipped, then the main path to the end card, stopping at most spots. **Run 2:** slate straight to coat, `init` in `next/`, the far light, the high bench. **Run 3:** a 16-length bridge and the jump into the loft.
- A script pressed the keys. It answered each box about 0.7 s after the line finished, so I cannot speak for a human's pace or puzzlement. Tests that need fresh players are marked **needs people**.
- **Not judged:** sound, most hint tiers, most failure lines, touch play.
- Evidence: `/tmp/judge-story2/` (`log.txt`, `log2.txt`, `log3.txt` with times, and numbered screenshots).

## Scores

| Aspect | R1 | R2 | Evidence |
|---|---|---|---|
| Opening hook | 12/15 | **13/15** | The hand reads as a hand, in a pale sleeve, under "Eleven years later, something finished." Loses points because shot 2 prints the chapter's first answer (N2). |
| Mystery & suspense | 10/15 | **12/15** | Every player now passes the empty sockets with "Not a splinter. Tidy sort of storm, wasn't it." The far light is an event nobody explains. But the socket clue is made twice in five seconds, and the light hangs in the sky like a star (N5). |
| Character | 11/15 | **12/15** | Nib now has a habit (counting), a fear and a lie. Idony has a hand, a temper and bad lettering. On the main path she is only "she", so what Nib has lost stays vague (N6). |
| Consistency | 5/10 | **7/10** | Ridge rule, sleeve, coat and dock are repaired. New: the page says 4 for a bridge the opening says was 12 (N2), and lamps still hang on posts that should be bare (N3). |
| Environmental storytelling | 8/15 | **12/15** | The footprints are now the best clue in the room: they start at the cot and grow as you walk. The nail post, the cut main and the kettle workshop all tell something. The main is never remarked on. |
| Dialogue | 8/10 | **9/10** | Specific, funny, short. Lessons in costume are gone from the path I played. Small losses: repeated moulds ("Somebody's had...", "She painted that sign"). |
| Emotional engagement | 6/10 | **8/10** | You light the big lamp yourself; "One." lands; eight seconds pass before "They used to answer." Then the Caretaker sits on nothing, beside the bench (N4). |
| Twists (planting) | 3/5 | **3/5** | `next/` now gives only "put it back", which is right. But the new east-window plant is lost to anyone who walks on (N1). |
| Ending promise | 3/5 | **4/5** | "Bridges: 2. Lamps: 2. Answers: 0." is excellent. The lone-lamp shot holds for its full 7 s. |
| **Total** | **66** | **80** | |

## Earlier faults

| Fault | Status | Evidence |
|---|---|---|
| S1 world vanishes after a command | **Fixed** | Three real-time runs with many commands each |
| S2 dialogue rewinds | **Fixed** | Wake line completes unaided in 2.1 s; no backward step logged at 40 ms sampling |
| S3 ridge gap breaks the rule | **Fixed** | "There was a page for this one. Somebody's had it.", with the nail in frame |
| S4 sleeve | **Fixed** | Pale in the shot and on waking. "Three of three viewers" still needs people |
| S5 footprints | **Fixed** | Clear at normal brightness, starting at the cot |
| S6 closing shot skipped | **Fixed as far as seen** | It ran 305.0-312.0 s. I did not press keys during it; the repo's own test does |
| S7 twist 2 given away | **Much better, unproven** | `coat` and `slate` are gone from the page, and the opening shows no count. The test needs people |
| S8 climax not the player's | **Fixed** | The lamp is the player's own resource, limited by real oil |
| S9 revelation optional | **Fixed** | Sockets are framed on the main path; the end card states no conclusion |
| S10 slate stays on its dock | **Fixed** | Empty dock, prompt "Dock the slate" |
| S11 coat label | **Fixed** | Read while putting the coat on |
| S12 silence at success | **Fixed** | Each success gets a line and about 2 s before the next quest line |
| S13 barks cut each other off | **Partly** | Fine at the slate. Dialogue still destroys a bark (N1) |
| S14 telescope | **Fixed** | A proper view through the glass, all lamps dark |
| S15 bridge named too early | **Fixed** | |
| Lessons in costume | **Fixed** | Comment, sign line and end card replaced. Concept marks sit on an optional second page |

## New and remaining faults

### Major

**N1. The east-window clue is lost.** The bible marks "It's used to that window. It's faced east for years." as main path, not to be skipped. In run 2 I went from slate to coat, two tiles away. The line showed for **0.9 s** (22.7-23.6 s) and never came back. In run 1 it lasted 1.3 s, because the calendar bark had been put back in front of it. It is the plant for how you were made.
- Cause: `src/world/director.js`, `updateBarks()`. When dialogue opens, a bark returns to the queue only if it has shown for under 0.8 s; `keep` is ignored. `finishPuzzle()` also empties the queue, `keep` lines included.
- Simplest story fix: make it the last box of the desk scene.
- *Accept when:* slate, then coat at full speed, still shows the whole line for at least 3 s or as a dialogue box.

**N2. The page and the past disagree, and the opening prints the answer.** Shot 2 shows `site = "outpost-gorge"`, `length = 12` in red. Minutes later the outpost's page says `length = 4`, and nobody asks why. In a story where records are honest, that is a false clue; I found no reason for it in the bible. It also hands over the first solution.
- *Accept when:* the opening shows a bridge the player never builds, and the page or Nib gives a reason for the 4.

**N3. The dead lamps have not been removed.** The rule is that everything on record was destroyed. The overlook obeys it: "Somebody's had the lamp off it." But the telescope view, the closing shot and the ridge's own posts show dark lanterns still hanging, with spans strung between them. The chapter's best visual evidence says "switched off", not "taken".
- *Accept when:* after the Quiet, every post on record has an empty bracket and every recorded span is gone. The opening's shot 3 should show each lantern vanish as it goes dark.

**N4. The Caretaker sits on air at the climax.** During "They used to answer." the figure is in a sitting pose to the left of the bench, clear of the seat (`64-end4.png`). The bench is drawn from x 126.4 and the finale sets the pose where the player stopped. The next shot shows them properly on a bench.
- *Accept when:* from any approach the figure is on the seat before the camera moves out.

### Minor

- **N5. The far light looks like a star.** It hangs well above the peaks, close to the moon, and slides past it as the camera moves. *Accept when* it sits low, in fog, between two hills, clear of the moon.
- **N6. "She" has no name or role on the main path.** Only the optional log is signed. *Accept when* a player who reads nothing optional can say whose signs these are.
- **N7. The socket point is made twice.** "Storms don't wipe up" follows "Tidy sort of storm" within five seconds and completes the player's deduction for them. The cut water main beside it, which the whole plot rests on, gets no word in the chapter. *Accept when* the second line points at the main.
- **N8. "I've not had a one before" is not true.** The lamps went out one at a time while Nib watched, so there was a one. The rewrite below avoids it.
- **N9. Telescope captions lack a space:** "NibNone. Still none."

## Exact line rewrites

| Id | Now | Rewrite |
|---|---|---|
| `ch1.nib.window` (box 3 of the desk scene, not a bark) | Careful with it. It's used to that window. It's faced east for years. | Careful with it. It's used to that window. Faced east every night for years. |
| Opening shot 2, page | `"gorge"`, `"outpost-gorge"`, `length = 12` | `"mill"`, `"mill-race"`, `length = 9` |
| `main.tf`, line above the bridge | (nothing) | `# The new one. Four to start with, to see how it sits. I.M.` |
| `ch1.nib.edge` | Clean as spoons. I've seen storms. Storms don't wipe up. | The water main stops here too. Cut square. I never met a storm with a ruler. |
| `ch1.nib.one` | One. / ...I've not had a one before. | One. / ...I'd forgotten what comes after none. |
| `ch1.nib.ridge` | RIDGE-STEP. She painted that sign. Look at the state of the S. | RIDGE-STEP. The Caretaker painted that. The last one, I mean. Look at the state of the S. |
| `ch1.nib.bare`, box 2 | Somebody's had the lamp off it. Left the post nice and tidy. | No lamp. Not broken. Just... no lamp. |
| `ch1.nib.overlook` | She painted that sign as well. You can see where she got bored. | Same brush. You can see where she got bored. |

The `main.tf` comment makes the page an unapplied draft for a replacement bridge. Add that to the bible's year 61. It must not say the old bridge was four long, because Idony crossed it that night.

Keep untouched: the wake lines, the footprints, "It's condensation", the receipt, "Weather does that", "They used to answer. / Let's go and ask them why not."

## What separates 80 from 90

1. **N1-N4** are worth about five points together. They are small jobs on moments that already work.
2. **A felt absence (about three).** On the main path Nib misses lamps more than a person. The receipt, the best thing in the chapter, sits behind an optional jump. *Accept when* the main path holds one image or line of Nib waiting for someone. The unused mug would do it.
3. **Proof from people (about two).** After chapter 1, five fresh players: at least four say the bridge was taken away; fewer than half say they were made; at least three ask unprompted who lit the far light.

## Plan for chapters 2-8: 87 / 100 (plan only)

**Round 1's six weaknesses are answered.** The log has an author and reads true twice. The eleven years have a cause the player can find. The town's silence is a vote. Nib confesses in steps. The sum and Thole's confession have moved out of chapter 8.

**Strongest additions**
- **The Correction (ch4).** The player loses something, by honest Terraform, in front of the person who made it. "No T on it. Course not. It's a new one." teaches replacement better than any lesson could, and then hurts again in chapter 7.
- **Made by a lamp in a window.** The town you save is the town that made you.
- **"Read by:"**, blank in chapters 4 and 7, filled in chapter 8.

**Faults to settle before scripting**

- **P1 (major, ch2). The beacon's visibility contradicts itself.** Sorrel says "You only get it from this side. One gap, one hour." But it lit the outpost's window every night, and chapter 1 shows it from the ridge. Rewrite `ch2.sorrel.told`: "Fog lifts one hour a night. You'd have to be up, and looking. / I did write to the Core. Twice. They sent a form." Change the matching answer in section 2. *Accept when* one rule explains the ridge, the window and the bench.
- **P2 (major, ch6). Idony's walk does not work.** The lamps go "far end first" and she is walking to the far end. Unless the bridges go the other way, she is cut off. State that the bridges went **near end first, behind her**, and let Rusk say so: "Bridges went near end first. She was walking in front of it." *Accept when* the timeline and the etched record give the same order.
- **P3 (major, ch5-8). Thirty-seven counts too many things.** It is entries in state, "roofs, wells", ordered lamps, votes and people. Make it households: one door, one lamp, one vote. Rewrite `ch5.ottoline.prompt`: "It offers me a town. Thirty-seven front doors. / It does not say who would be behind them." *Accept when* every use of 37 can be read as households.
- **P4 (medium, ch7). The confession is twelve boxes in a row.** It is the best writing in the script, given while the player only presses a key. Put one act in the middle, before `ch7.companion.minded`: the player turns the slate to the window. *Accept when* no run exceeds six boxes without the player acting.
- **P5 (medium, ch2-8). Everyone is an aphorist.** Nib, Thole, Ottoline and Rusk all favour a short statement followed by a dry reversal. Each is good; hundreds will tire the ear. *Accept when* each guest has several plain lines per chapter, and a reader can name the speaker of nine in ten unlabelled lines.
- **P6 (minor, ch4-8). Small Hours has one face, Tamsin.** Name two more people on the order in chapter 4, and meet them on the bridge.

**What separates 87 from 90:** P1-P3 settled in the text, and P4 staged. Above that, only a played build can prove it.

## Decision

I would start full production. The mystery is fair, the lead relationship works, and the plan now has a cost and an antagonist who acts. Correct N1-N4 first: they are small, and N1 is an engine fault that would swallow clues in every later chapter. Chapter 2 needs P1 before its dialogue goes in, chapter 5 needs P3, and chapter 6 needs P2.
