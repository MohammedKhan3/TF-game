# Story Judge: vertical slice (opening + chapter 1)

**Story & mystery: 66 / 100** (the story as written and staged, seen with one bug worked around).
**Gate: not passed.** As shipped, a real player cannot see the story past their first command (S1), and most dialogue never finishes typing (S2).
**Eight-chapter plan: 82 / 100, plan only.** This judges STORY_BIBLE.md on paper and is no part of the 66.

## How it was judged

- Played in Chromium at 1280x720 with real key presses. The opening was watched un-skipped in real time. The bible was opened only after I had reached the end card.
- **Workaround.** Real-time play broke at the first command (S1). To go on, I replaced the page's frame timer at run time. No source file was changed.
- **Teleports.** The test hook placed me in the loft, on the high bench and at the start of the ridge. I climbed the first four moss ledges by key press, partly in stepped time, but not the last jump to the ridge. So I cannot speak for the pacing of the loft, bench and ridge-top approaches.
- **Read in source only:** Nib's lines about the wall rings and about failing to open `next/`, most hint tiers, and the over-budget lines.
- **Not judged:** sound, and players' real completion time. My 4:57 on the end card is a scripted run.

## Scores

| Aspect | Score | Evidence |
|---|---|---|
| Opening hook | 12/15 | Six captions, about 32 s, one idea each. `Still creating... [11y elapsed]` is a superb image that only this game could own. "People said it was a storm. / People were not there to see it." sets the question in eleven words. Loses points for the sleeve error (S4) and for nearly answering twist 2 on the spot. |
| Mystery & suspense | 10/15 | The log, the scrollback and the `next/` page are first-rate clues. But the chapter's one deduction (it was removed) sits on an optional prompt and is then announced by the end card. There is no pressure: nothing in the chapter threatens, contradicts or pursues. |
| Character | 11/15 | Nib is distinct from the first line, funny, and visibly hiding something. The Caretaker has no expressive action beyond waking and sitting. There is no second voice except on paper. |
| Consistency | 5/10 | Year 61 to 72 and the eleven years agree everywhere. Against that: the ridge gap breaks the plot's central rule (S3), the coat is in two places (S4), and the slate stays on its dock after you take it (S8). |
| Environmental storytelling | 8/15 | Excellent: two mugs, the kettle workshop, the bench for two, the numbered survey posts, the main slung under the rebuilt bridge. The most important exhibit, the footprints, cannot be seen (S5). |
| Dialogue | 8/10 | Short, specific and dry; subtext does the work. A few lines are hints in costume (see below). |
| Emotional engagement | 6/10 | The receipt lands. The two biggest moments, first crossing and big lamp, are underplayed: one passes in silence, the other happens *to* the player. |
| Twists (planting) | 3/5 | Everything needed is planted, but twist 2 is overplanted (S7). |
| Ending promise | 3/5 | "Let's go and ask them why not." is the right last line, and the lone-lamp shot is the right last image. It is easily skipped by accident (S6), then followed by a syllabus checklist. |
| **Total** | **66/100** | |

Against a well-reviewed narrative indie (90), the prose is already close. The staging is not: discoveries are told, optional or invisible.

## Defects

### Blockers

**S1. The world vanishes after the first command.** In real-time play, the first `terraform` command left an empty orange sky and an interface with no way on. Camera position, zoom and clock were all `NaN`. It happened with `terraform plan` on a new game, and again with `terraform state list` after a reload.
- Cause: `this.last` in `src/game.js` holds the previous frame's time (lines 446-447) and is also overwritten with the last command's result (line 340).
- Reloading resumes the save, but the next command breaks it again.
- The browser tests I read miss this because they drive time by hand (`manual(true)`), and `frame()` returns early in that mode.
- *Accept when:* a browser test in real time, never calling `manual`, runs init, plan and apply, closes the slate and walks across the bridge with a finite camera.

**S2. Dialogue rewinds itself at punctuation.** Nib's first line cycled "You're up. G", "You're up. Goo", "You're" for 32 s until I stopped watching. At 53 fps the letter count ran 25-29, 25-29, over and over.
- Cause: `src/ui/dialogue.js`, `update()`. The pause after `.,!?` makes `acc` negative, and `if (n)` then accepts a negative step and moves the text backwards.
- Pressing a key completes the line, so the story survives, but every comic pause is destroyed. Auto-advance waits for the full line, so it stalls too.
- *Accept when:* in real time the shown length never decreases, and the wake line completes unaided in under 4 s with a visible pause at each full stop.

### Major

**S3. The ridge gap contradicts the mystery's central rule.** Nib: "Only nobody ever wrote this one down." Hint: "Two sockets, clean as spoons, and not a word written about them." In this story, only what was on record could be removed; the unlisted ladder in chapter 6 survives for exactly that reason. A bridge nobody wrote down would still be standing.
- *Accept when:* the text says the page is missing, not that it never existed, in the bark, the hint and the quest line.

**S4. The first image of the player is wrong.** In the last opening shot the waking hand wears an ochre sleeve. Seconds later the player sits up in a pale shirt, with the ochre coat on its hook, and must go and fetch it. Close readers of a mystery will take this for a clue. The arm also reads as a carrot or broom before it reads as an arm.
- *Accept when:* the sleeve matches the waking sprite, and three of three fresh viewers say "a hand waking" from a still.

**S5. The footprints are invisible.** The prompt says "Look at the ash" and Nib nervously changes the subject, but no prints can be seen on the floor, even with the screenshot brightened to 220%. The best clue in the room, tracks that start at the bed with none leading to it, is lost, and Nib's evasion becomes a non sequitur.
- *Accept when:* the prints are visible at normal brightness, start at the cot and lead away, and a fresh viewer can say what is odd about them.

**S6. The closing shot is easily skipped by accident.** Enter, Space and E all advance a cinematic, and the closing one has a single shot. One extra Enter after Nib's last line ended it 0.3 s in. S2 trains players to press twice per line.
- *Accept when:* confirm keys do nothing for the first 1.5 s of a cinematic, and Esc still skips.

**S7. Twist 2 is almost given away in chapter 1, six chapters early.** The opening shows "something finished", `1 added` and a waking hand in one shot. The desk repeats it, and Nib says they cannot find what was added. Then `next/`, readable once the gorge is bridged, shows `module "caretaker"` with `coat = "ochre, too large"`, `slate = "cracked"`, `purpose = "put it back"`. That is the answer, itemised.
- *Accept when:* fewer than half of fresh players state after chapter 1 that they were made. Otherwise accept that they know, and rebuild chapter 7 around Nib's confession rather than the fact.

**S8. The climax is not the player's doing.** The way-tower lamp is yours, but the big overlook lamp lights by itself when you sit. The chapter's emotional peak ignores pillar 2, "the code is the world".
- *Accept when:* the overlook lamp lights as a result of something the player declared, or Nib visibly lights it as a deliberate gift.

**S9. The revelation is optional, then announced.** "Not a splinter. Tidy sort of storm, wasn't it." is the chapter's key line, and I missed it on my first pass: it sits behind an unlabelled "Look" beside another "Look". The end card then states "Nothing fell here. It was removed." to everyone.
- *Accept when:* every player passes the empty sockets with a line or image pointing at them, and the end card no longer states the conclusion.

### Minor

- **S10.** After you take the slate it still glows on its dock, and the prompt still says "Take the slate".
- **S11.** The coat label is read at a poster on the wall, after you are already wearing the coat. It should be read from the coat.
- **S12.** Finishing the gorge bridge, lighting the tower and bridging the ridge drew no word from Nib at the moment of success in my runs. The quest line just changed to "Cross.", "Climb.", "To the overlook.".
- **S13.** At a quick typist's pace, barks replace one another in under two seconds ("There it is..." lasted 1.6 s). Those that matter should queue.
- **S14.** The telescope prompt frames the way-tower, while Nib talks about the lamps ("Every one of those was lit"). The dark ridge lamps are hard to pick out.
- **S15.** Nib says "Anyway! Bridge." indoors, before the player has seen a gorge or heard of a bridge.

## Lessons that feel inserted

Overall the slice teaches with restraint. These lines break the spell:

1. `main.tf` comment: **"Order on this page does not matter. Only what is written does."** A teacher's note posing as a caretaker's.
2. Ridge dock bark: **"RIDGE-STEP, the sign says. Every site has a name."** The second sentence is syntax help.
3. End card: **"Infrastructure as Code met / Validate not met yet / Destroy not met yet."** A syllabus straight after the saddest image in the chapter.
4. Toast on closing the slate: **"Resources, Init and 3 more."** Course vocabulary over the half-built bridge.
5. Journal: **"A resource block declares something Terraform must create and look after..."** Documentation with "I" and "my" dropped in. Optional, so forgivable, but it is not the Caretaker's voice.

## Line notes

| Line | Why | Proposed rewrite |
|---|---|---|
| "Lamps out along the ridge one at a time... I have never been so frightened of anything so tidy." | Best sentence in the slice. Clue, voice and dread at once. | Keep. See the plan notes on who wrote it. |
| "Purpose of purchase: 'company'... Nobody needs to know I've started talking to it." / "That's... private. Lots of people buy kettle parts." | Two characters and a relationship in five short sentences. The emotional high point, and it is in a hidden room. | Keep. Echo it once on the main path. |
| "Eleven years I've looked at that gap. / I'm fine. It's condensation." | Real feeling, then a joke that protects it. | Keep. |
| "\"One added.\" I've had a look round for it. / Couldn't tell you what it was. Anyway! Bridge." | Nib knows, and the script says so. Naming the mystery and dropping it is too loud, and the bridge is not yet known. | "\"One added.\" / Well. That could be anything. Is that a draught? I think that's a draught." |
| "A very fine half of a bridge." | Four of twelve is a third, beside posts that number it. This Nib is a survey lantern. | "A very fine third of a bridge. The page won't mind being told." |
| "Same trouble, smaller. Only nobody ever wrote this one down." | Breaks the rule of the mystery (S3). | "Same trouble, smaller. There was a page for this one. Somebody's had it." |
| "Two sockets, clean as spoons, and not a word written about them." (hint) | Same. | "Two sockets, clean as spoons, and the page that filled them gone." |
| "RIDGE-STEP, the sign says. Every site has a name." | Hint in costume. | "RIDGE-STEP. She painted that sign. Look at the state of the S." |
| "None. Still none." (telescope) | A lovely setup that is never paid off. | Keep, and pay it off at the big lamp: "One. / ...I've not had a one before." |
| "The others used to light back, all down the ridge." | Good, but it explains the picture. | After "One.": a held silence, then "They used to answer." |
| "Let's go and ask them why not." | Perfect exit line. | Keep. |
| "Nothing fell here. It was removed." (end card) | States the deduction. | "Bridges: 2. Lamps: 2. Answers: 0." with true counts |
| "# Order on this page does not matter..." | Lesson. | "# What should stand at the outpost. If it isn't here, don't blame me. I.M." |

## Improvements, in order

1. **Fix S1 and S2.** Nothing else can be felt until then. Criteria above.
2. **Make the player light the big lamp.** *Accept when* its light follows from the player's page, and Nib's count goes from "None" to "One".
3. **Put the empty sockets on the main path.** *Accept when* four of five fresh players answer "what happened to the bridge?" with some form of "it was taken away".
4. **Show the footprints and correct the sleeve.** Criteria in S4 and S5.
5. **Trim twist 2.** Drop either the hand from the `1 added` shot, or `coat` and `slate` from the visible `next/` page. *Accept when* the S7 test passes.
6. **Add one beat of unease.** For example, a light far off that is gone when Nib looks. *Accept when* the chapter holds one event the player did not cause and Nib cannot explain.
7. **Let success breathe.** *Accept when* each of the three solved gaps gets a Nib reaction or a held shot of at least 1.5 s before the quest text changes.
8. **Separate the end card from the ending.** *Accept when* the story card shows first, with concept marks on a second page or in the journal.

## The eight-chapter plan: 82 / 100 (plan only)

**Does the slice plant what it must?** Mostly. Present: the calendar at 61, the mugs, the scrollback, `next/`, the clean sockets, the lamps going out far end first, the main under the bridge, Nib's absence from the record. Failed: the footprints. Damaged: "only what is written can be removed" (S3).

**Strengths**
- The mystery cannot be solved without understanding state. `state rm` as an act of rescue is an original and moving idea.
- 412, 449 and 37 is a fair clue a player can add up.
- Thole is an antagonist with a reason, and the final choice (import or data source) is about ethics, not syntax.
- Each guest is comic first and wounded second, with a voice you could identify unlabelled.

**Weaknesses**
1. **Who wrote the outpost's last log page?** It reads as a frightened onlooker watching the lamps go out. If it was Idony, she ran the destroy herself, so the page misleads unfairly. *Accept when* the author is named in the bible and the text is true on a second reading.
2. **Why did your creation take eleven years, and why finish now?** "A trickle of power" is a convenience at the root of the story. *Accept when* the finish has a cause the player can find.
3. **Eleven years of silence from Small Hours.** They light a beacon every night, and Sorrel alone notices. Chapter 8 should say why nobody else came.
4. **Twist 2 is held too long** (S7). By chapter 7 most players will be waiting for Nib to admit it.
5. **Little danger before chapter 7.** Thole is polite down a pipe for five chapters. He needs one early act that costs the player something, ideally undoing their work with a Correction in chapter 3 or 4.
6. **The final reveals come thick.** Volume 2208, request 8,113, the beacon, the sum and Thole's refusal share one scene. Move one earlier.
