# Story Judge: full game (8 chapters, two endings)

**Story & mystery: 85 / 100** (slice round 1: 66, round 2: 80). This is a score of the build, not the bible.
The story works from end to end. Its mystery is fair, its lead relationship pays off, and both endings are earned. What holds it below 90 is a set of late lines that contradict the scene they land in, a few facts that don't agree, and a finale the player mostly walks past.

## How it was judged

- Chromium, 1280x720, a snapshot of the repo taken at the start of the review. Copies of the repo's own `journey` helpers pressed the keys. I logged every line, card, paper and caption, and read about 100 screenshots on contact sheets.
- **Played first line to end card:** chapters 1-5, 7 and 8 on a stepped clock, chapter 6 in real time. **Both endings witnessed:** "known by asking" and "written in".
- **Chapters were played separately, not on one save.** My single-save run stopped at the chapter 1 bench. Several real-time runs also failed, because four browsers sharing the machine made the walking script overshoot. These were faults of my setup, and I don't count them against the game.
- **Limits.** The script answers a dialogue box in well under a second, so I can't judge pace or comedy timing, and it makes bark collisions more frequent than a person would. I read the optional lines I didn't trigger in the source. I didn't judge sound, touch play or the hidden rooms. No fresh players were tested.
- Evidence: `/tmp/judge-story3/`: `m/<chapter>/log.txt`, `j/3/log.txt` (chapter 6), `b/log.txt` (second ending), sheets `s1`-`s9.png`. Times below are game seconds in those logs.

## Scores

| Aspect | R2 | Now | Evidence |
|---|---|---|---|
| Opening hook | 13/15 | **13/15** | Clean image, clean question. The bridge in shot 2 is now the mill's, so nothing is given away. "Still creating... [11y elapsed]", then a waking hand, will let some players guess twist 2 at once; the story survives that, because the *how* is the real reveal. |
| Mystery & suspense | 12/15 | **13/15** | Each chapter changes the question: who took it, who lights the beacon, who ran it, why, who am I, who is alive. The clues are physical and honest. The link from the Weir to the flood is thin on the main path (M4). |
| Character | 12/15 | **13/15** | Nib, Ottoline and Thole each want something, do harm or fail, and change. Nib never answers for having watched the destroy (M5). The town itself is barely met (M1). |
| Consistency | 7/10 | **7/10** | The main sum and the timeline hold (table below). Around them: a finished world nobody accounts for, a diff the player never made, and a wrong number of years (M2, M3, N1). |
| Environmental storytelling | 12/15 | **13/15** | Emptied brackets, books under the stair, 2208's outline in the dust with a flower, the blank "Read by:", the unfinished portrait, the same chipped nose on three busts. |
| Dialogue | 9/10 | **9/10** | Very strong line by line. Voices are distinct. Loses a point for resumed lines that arrive late (S1) and for some repeated moulds. |
| Emotional engagement | 8/10 | **9/10** | The Correction in chapter 4 and the turned slate in chapter 7 are as good as anything in the genre. |
| Twists | 3/5 | **4/5** | All three are planted early and pay off. "It would have built the town on top of the town" is a superb use of the subject. |
| Ending | 4/5 | **4/5** | The bridge meeting, the coat on its hook and "...I'll just check again" all land. The player has nothing to *do* in Small Hours. |
| **Total** | **80** | **85** | |

## The best of it

1. **Chapter 4, the Correction.** Rusk scratches a T, Thole removes the lamp politely, and our page brings back a lamp without the T. "Course not. It's a new one." The Terraform behaviour *is* the grief.
2. **Chapter 7, the slate.** The player turns it to the window and the daylight goes. "I was disappointed. For about a minute."
3. **Chapter 5, Ottoline's "no".** "It only means 'not like this'. Eleven years. How silly."
4. **Chapter 8, reading aloud.** The plan becomes a scene with five people in it, and closes the blank "Read by:" from chapter 7.
5. **"We could see your window from here. You never once looked out of it."** The hardest line in the game, said without raising its voice.

## Arithmetic and timeline

| Clue | Verdict |
|---|---|
| 412 destroyed (ch6) + 37 removed (ch6) = 449 to add (ch5, 7, 8) | **Holds** |
| 37 as households: 37 doors (ch4, 5, 6), 37 lamps, 30 + 7 votes, 37-0 | **Holds**, except that Ottoline counts it out loud beside a row of people (N2) |
| 02:31 removed, 02:40 destroy, "nine minutes" (Rusk), 02:41 log, clock at twenty to three | **Holds** |
| Volumes: 2207 whole, 2208 the removal, 2209 the destroy | **Holds** |
| Bridges near end first, lamps far end first, Idony walking ahead | **Holds**; the brass and Rusk agree |
| Ridge-step length 7: missing in ch1, on the town's board in ch8 | **Holds**, and is a lovely find |
| Visitor's chair: year 44 to 72 = 28 years | **Holds** |
| Bearing 74 in chapters 2 and 8 | **Holds** |
| Weir 14 -> 9, lake at 12 | **Holds**, but 12 is only told in chapter 8 (M4) |
| Sorrel: "nine years" as an echo (ch2), "set my supper by it for eleven years" (ch8) | **Contradiction** (N1) |
| 412 sockets "all dark" (ch8), after seven chapters of building; then the whole Reach is lit by about 14 objects | **Unexplained** (M2) |

## Status of earlier faults

| Fault | Status |
|---|---|
| N1 east-window line lost | **Fixed**: it is a dialogue box now |
| N2 page against past, answer printed in the opening | **Fixed** in the opening (mill, 9). I didn't check the comment above the 4 |
| N3 lamps still hanging | **Fixed**: bare brackets in the opening, telescope and closing shots |
| N4 sitting on air | **Fixed** in the closing shot; the step before it wasn't photographed |
| N5 far light like a star | **Not rechecked in ch1.** In chapter 2 the answering light still reads as a bright star. In chapter 7 it sits low on the hills and is right |
| N6 "she" without a role | **Partly**: "The Caretaker painted that" exists, but at a spot my main-path run didn't trigger |
| N7 socket point made twice | **Fixed** |
| N8 "not had a one" | **Fixed** |
| N9 caption spacing | **Fixed on screen.** The text itself still has no space between name and line, which a screen reader may run together |
| P1 beacon visibility | **Fixed** |
| P2 order of the bridges | **Fixed**, with the exact testimony asked for |
| P3 meanings of 37 | **Fixed** but for N2 |
| P4 twelve boxes of confession | **Fixed**: the longest run without an act or a picture is six boxes, broken by pauses |
| P5 everyone an aphorist | **Better.** Thole's and Rusk's idle lines are plain and funny. Nib still closes most remarks with a reversal |
| P6 one face for Small Hours | **Partly**: Wenna and Joss are on the order and on the bridge, but only speak if spoken to |

## Defects

### Severe

**S1. Interrupted lines come back after they have stopped being true.** A bark cut off by dialogue is put back in the queue and resumed later, with no check that it still fits (`src/world/director.js`, `updateBarks`). Seen in play:
- **Ch8, "written in" ending (g220):** after the finale, on the way to meet Idony, Nib says "Put them in the book, and we can look after them. And lose them. / Or just know they're there." This is *the* choice of the game, offered after it has been made.
- **Ch4 (g78):** as Rusk climbs down to scratch the T, "There's a hook that never had its lamp. If you've a minute." The hook has its lamp.
- **Ch3 (g87):** Thole's refusal, "You said one thing and built another", plays after "Clearly stated" and after his farewell.
- **Ch4 (g28-32):** "Nobody moved, and everyone's somebody else" plays after the row has been put right.
- **Ch2 (g7):** "There's somebody *there*. Do I look all right?" plays after the talk with Sorrel.

*Accept when:* a queued line is dropped once its puzzle is solved, its scene has passed or a newer line contradicts it; none of the five cases can be reproduced at any input speed; and the choice lines are always heard before the final "yes", or not at all.

### Major

**M1. The player has nothing to do in the town that made them.** From "Walk over" to the end card, all there is to do is walk and listen. The most important object in the story, the lamp at the window, stands there and can't be touched. The child's line, "It's my night. You can hold the oil if you want", is an offer the game doesn't let you accept, and it is optional.
*Accept when:* on the main path, before Thole's scene, the child offers the oil, the player presses a key to fill and light the beacon, the beam turns west to the outpost, and four seconds pass without a word.

**M2. Nobody accounts for the other four hundred.** Thole says no to 449. The player's page builds about fourteen things. Then the forest, vault, factory, library and citadel all light. A story about honest records shouldn't skip this, and the missing step is the perfect last use of the sum: the right number was always 412.
*Accept when:* someone says, before the finale, what puts the rest back, and the figure 412 is spoken.

**M3. The "written in" epilogue shows a plan that never happened.** The board reads `~ households 37 -> ?` and `~ warden = ...`, and Ottoline says "It wants to alter the town". The player has just been told "Nobody moved an inch", and the import wanted no changes. It also skips the choice's only cost: the town voted thirty to seven *against* being written down, and the player did it before asking.
*Accept when:* the board shows what the player's own page did, and one person in the town mentions not having been asked.

**M4. Why the lake came is never said plainly.** Chapter 6 says the mains were full. Chapter 7 says "Fourteen to nine. One line." Joining them needs the chapter 3 dials, which are an optional spot. A player who opened the trophy case also gets a *shorter* confession, which loses the dinner and "I did not read the plan".
*Accept when:* a main-path line names the Weir, the lake and the difference, and both versions of the talk include the unread plan.

**M5. Nib saw it done and nobody asks.** Nib says "I was there that whole night", so Nib has known since chapter 1 that Idony ran the destroy. Rusk lifts a spanner over it and the Reach blamed a storm. The confession in chapter 7 covers the making and the waiting, not this silence.
*Accept when:* Nib admits it once, before the terrace.

### Minor

- **N1. Sorrel's years.** Nine or eleven. *Accept when* both chapters say nine.
- **N2. Ottoline counts people.** "Thirty-five. Thirty-six. Thirty-seven. All present" beside a crowd. "Write nothing down" is also wrong in the ending where they were just written in. *Accept when* she counts doors and the line suits both endings.
- **N3. Idony's name arrives too early.** `sys.nib.fail_line` can say "Idony used to swear at this bit" at the first typing error in chapter 1, five chapters before "I knew Idony". `sys.nib.apply_said_no`, "Took someone I know years", can play before chapter 5. *Accept when* the first waits for `ch6.companion.confess` and the second for Ottoline's "no".
- **N4. The quest line steals Thole's.** "It ought to be somebody who never signed anything" appears as the quest before he says it, and stays for the whole last puzzle. *Accept when* the quest says something else.
- **N5. The reunion is tiny.** Rusk and Tamsin meet in a wide shot, very small, in a row of eleven figures. *Accept when* the camera frames the two of them and the lamp from "Your hinge is wrong" to "There's dust".
- **N6. "Good manners" is used three times** (`sys.nib.plan_create`, `ch6.companion.drain_ok`, `ch6.rusk.destroy`), and Nib needs to sit down in both chapters 7 and 8. *Accept when* manners stay with the pump.

## Lines where a lesson feels inserted

Few, and none ruins a scene. Worst first:

1. `ch5.companion.stacks_ok`: "So the stair was right and the page was wrong. And here the page was right. / How is anyone supposed to know? ...You go and look." The room had already made the point, and its rules are on the wall.
2. `ch4.companion.book`: "So whoever goes last, wins. That can't be how it's meant to work." This is the lock lesson announced a chapter early.
3. `ch4.rusk.end`: "One pen, and you take *turns* with it." The same lesson, thirty seconds later.
4. `ch5.nib.archive`: "This page keeps its book somewhere else. Everybody shares it." A definition.
5. `ch6.nib.slack`: "The book doesn't know one needs the other." Rusk's "I'm not riding 'the second time'" has already said it, better.
6. `ch7.companion.fixed`: "Mend it once and it's mended everywhere." Saved, just, by "Somebody tell people."

## Exact line rewrites

A slash separates boxes.

| Id | Now | Rewrite |
|---|---|---|
| `ch8.ottoline.rest` (new, main path, straight after the ring is solved, before the finale) | (nothing) | My page goes behind yours. Four hundred and twelve, less what you have put up already. / I have asked who is there. |
| `ch7.thole.record` | I resumed it at dusk. I had a dinner. I did not read the plan. / Fourteen to nine. One line. It was *right there*. | I resumed it at dusk. I had a dinner. I did not read the plan. / It took the Weir from fourteen to nine. The lake stood at twelve. |
| `ch7.thole.knows` | You have been in my case. Then you have seen the blank. / Fourteen to nine. One line. It was *right there*. | You have seen the blank, then. I had a dinner. I did not read it. / It took the Weir from fourteen to nine. The lake stood at twelve. |
| `ch6.companion.twice` (add a third box) | ...I thought she meant the lamps. | ...I thought she meant the lamps. / I watched her say yes to it. I've told everyone it was weather. |
| `end.ottoline.count` | Thirty-five. Thirty-six. Thirty-seven. / All present. I have waited a long time to write nothing down. | Thirty-five. Thirty-six. Thirty-seven doors. I knocked. / There is somebody behind every one. |
| Import epilogue, shot 1 (Ottoline), board showing the player's own import, no `~` lines | It wants to alter the town to suit the page. We altered the page. | The page says thirty-seven. I went round and knocked before I believed it. |
| Import epilogue, shot 2 (Idony) | Thirty-seven to nothing. They'd like to be written down, now there's someone to read it. | Thirty-seven to nothing. They'd have liked to be asked first. They'd have said yes. |
| `ch8.child.plain` (move to the main path, with the act in M1) | It's my night. You can hold the oil if you want. | It's my night. You can do it, if you want. Mind, it's hot. |
| `ch8.sorrel.plain`, line 1 | That light. I set my supper by it for eleven years. | Nine years I set my clock by that. And called it an echo. |
| Quest after Thole's "No." | It ought to be somebody who never signed anything. | There is an empty page. |
| `ch5.companion.stacks_ok` | So the stair was right and the page was wrong. And here the page was right. / How is anyone supposed to know? ...You go and look. Oh. *Oh.* | Last time the page was wrong. This time the page was right. / I'd like it to pick one. |
| `ch4.companion.book` | Our page never changed. He's got his own page, and the same book. / So whoever goes last, wins. That can't be how it's meant to work. | Our page never changed. He's got his own page, and the same book. / I want to go last. Can we go last? |
| `ch5.nib.archive` | This page keeps its book somewhere else. Everybody shares it. | Its book's not here. It's in there, with everybody else's. |
| `ch6.nib.slack` | The cable's hanging loose. The book doesn't know one needs the other. | The cable's just hanging there. It's not holding on to anything. |
| `ch6.rusk.destroy` | Top to bottom, and we're still standing. Lovely manners. | Top to bottom, and we're still standing. I'd have charged for that. |

Leave alone: all of chapter 4's gallery after the lamp is lit, the chapter 7 confession from "One added" to "It isn't there", `ch5.ottoline.no`, `ch8.thole.no`, `end.idony.thole`, and the last four shots.

## What separates 85 from 90

1. **Let the player light the beacon (M1): about two points.** It turns the ending from something watched into something returned.
2. **Clear the stale lines (S1): about one and a half.** An engine rule, not a rewrite.
3. **Make the last sums honest (M2-M4, N1, N2): about one and a half.** Six lines and one prop.
4. **Nib's missing admission (M5): about half a point.**

Above 90 I would need people: five fresh players through all eight chapters, of whom at least four can say why Idony destroyed the Reach, at least three felt the choice had a cost, and at least three name a character they'd miss.

## Decision

The story is ready to ship once S1 and M1-M4 are done. Nothing in the structure needs to change. This is a real mystery whose solution depends on its subject, and that is rare.
