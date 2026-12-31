# Story Judge: full game, round 2

**Story & mystery: 90 / 100** (round 1: 85; gate 90). It passes, with no margin.
The stale lines are gone, the sums are accounted for, Nib owns the silence, and the player now does something in the town that made them.

## How it was judged
- Frozen build, copied to `/tmp/judge-story4/build`. Chromium, the repo's journey specs with a line logger added. Chapters 4, 6, 7 and 8 played, including both endings (`known by asking`, `written in`): 9 of 9 passed.
- Read: the line logs (`/tmp/judge-story4/*.log`), two screenshot sheets (`s1.png`, `s2.png`), and the changed source.
- One synthetic probe for S1 in chapter 3 (refusal queued, door forced open).
- Each chapter was played from a fresh start, not on one save.

## Scores
| Aspect | R1 | Now | Evidence |
|---|---|---|---|
| Opening hook | 13/15 | 13 | Unchanged (not replayed) |
| Mystery & suspense | 13/15 | 14 | Ch7 now says Weir fourteen to nine, lake at twelve, unread plan, in both versions |
| Character | 13/15 | 14 | "I watched her say yes to it. I've told everyone it was weather." Town still thin |
| Consistency | 7/10 | 9 | 412 spoken before the finale; the board shows the player's own import, `0 to change` |
| Environmental storytelling | 13/15 | 13 | Beacon, oil can, T lamp, the beam reaching the bed |
| Dialogue | 9/10 | 9 | Lesson lines rewritten well |
| Emotional engagement | 9/10 | 9 | Fill, light, silence, "Now somebody's up." |
| Twists | 4/5 | 4 | Unchanged |
| Ending | 4/5 | 5 | The last act is the player's; both epilogues fit what the page did |

## Earlier faults
| Item | Status |
|---|---|
| S1 stale lines | **Fixed** for the five cases, by reading the code (remarks die on talk; three cases are now remarks or dialogue) and the ch3 probe. Not reproduced by hand at several input speeds. Choice lines came before "yes" in both runs |
| M1 beacon | **Fixed**: offered on the main path, two key presses, at least 4 s without a word (asserted and seen) |
| M2 the other 400 | **Fixed** |
| M3 import epilogue | **Fixed**, including "They'd have liked to be asked first" |
| M4 why the lake came | **Fixed** |
| M5 Nib's silence | **Fixed**; said at the terrace if the brass is skipped (source only) |
| N1 Sorrel's years | **Fixed** (nine in both) |
| N2 counting doors | **Fixed** |
| N3 early Idony | **Fixed** in source (gated on what has been told) |
| N4 quest line | **Fixed**: "There is an empty page." |
| N5 reunion framing | **Better**: readable, still two small figures in a row of people |
| N6 manners, sitting down | **Fixed** as far as searched |

## Remaining defects (none severe)
1. **The town is still scenery (moderate).** In neither ending's main-path log does Wenna or Joss speak. The child and Tamsin carry it alone. One unprompted line from Wenna and one from Joss on the walk would do it.
2. **The choice can pass as chatter (moderate).** In the asking run, "Put them in the book... / Or just know they're there." arrived as an overhead bark (g116-121) between building remarks, some 110 s before "yes", and was not repeated at the read-aloud. The import run has it in the held scene. Give both a held moment.
3. **Nine against eleven (minor).** Idony lit the lamp nightly for eleven years; Sorrel logged the echo for nine. Nobody remarks on the gap.
4. **Terrace fallback (minor, source only).** `ch6.companion.saw` follows Rusk's "run out of people to aim it at" with no brass read, so "say yes to it" has a weak antecedent. Suggest "I watched her tell the slate yes."
5. **Ch4 second box (minor, unconfirmed).** "I want to go last. Can we go last?" did not appear in my factory-run log after the first box of `ch4.companion.book`; the scripted pace may be the cause.

## Not verified
Chapters 1, 2, 3 and 5 were not replayed. Sound, music, touch, hidden rooms, the journal pages, pace and comic timing at human speed, the chapter 2 far light (old N5), and any fresh player. As in round 1, a score above 90 needs five fresh players.
