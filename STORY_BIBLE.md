# Terraform: The Lost Infrastructure. Story Bible

Working subtitle: **The Small Hours**

**Implementation notes.** Screens marked *record* are props written in Terraform's format, not simulator output, and must look like paper or etched brass, never the live terminal. The player's own commands always go through the real simulator. The player character never speaks; they act, and others answer.

---

## 1. Three directions

**A. The Small Hours (forensic mystery).** A drowned-quiet highland where everything built vanished in one night, too neatly. You cross it with a cracked slate and a talkative lantern, rebuilding as you go. Every record you find is accurate, and no two agree. The truth sits in the gap between what was written, what was remembered and what is standing. Tone: melancholy, dry humour, lamplight.

**B. The Weatherwrights (travelling comedy).** You are the apprentice on a caravan that installs weather for villages who never read the contract. Declared rain falls on the wrong wedding; a duplicated sun must be tactfully destroyed. Each chapter is a client, each client is lying about what they already own. Tone: farce with a warm centre.

**C. The Salvage Rite (undersea gothic).** Divers of a sunken city re-declare its rooms one at a time, and each restored room replays its last hour. Two rival crews hold different ledgers of the same city, and both apply them. Tone: dread, pressure, choral music.

| | A. Small Hours | B. Weatherwrights | C. Salvage Rite |
|---|---|---|---|
| Entertainment | High: one question pulls through eight chapters | High per scene, weak long pull | High mood, slow movement |
| Educational value | Highest: state, drift and locks *are* the clues | Medium: concepts become gags | High for state, thin on modules and variables |
| Canvas and procedural art | High: silhouettes, fog, lamps, straight-edged structures | Medium: crowds and expressive faces | Low to medium: water, swimming, room replays |
| Main risk | Too sombre (Nib is the cure) | Episodic | Cost and claustrophobia |

**Selected: A.** Its mystery cannot be solved without understanding Terraform, and its art is what procedural canvas does best: fog, light and architecture. From B we keep the comedy of people who misdescribe what they own. From C we keep two honest ledgers that disagree.

---

## 2. The world and the truth

**The Farrow Reach** is a chain of highland terraces above a sea of fog. Nothing grows straight there unless someone declared it. Bridges, lamps, lifts and gates are raised from written configuration by the Core. Every bridge also carries a water main, fed from a mountain lake held back by **the Weir**. Remember the mains.

**What people believe:** eleven years ago a storm took the Reach. They call it the Quiet. The worst loss was **Small Hours**, the night-shift town where the lamp crews lived.

### True timeline

| Year | Event |
|---|---|
| 0 | The Core is lit. The founders write the Reach down, then build it. |
| 38 | A bridge is altered by hand and nobody is told. It fails under **Casimir Thole**'s younger brother. |
| 44 | Thole, now Overseer, begins the **Correction**: a nightly apply that returns everything to the written record. Accidents fall. He is right for fifteen years. |
| 59 | The lake rises. The crews of Small Hours raise the Weir's crest by hand, from 9 to 14. The Correction is paused for the work. They ask for the record to be amended. The request waits in a tray. |
| 61, spring | The page on the outpost slate is hers too: a first draft for a *replacement* bridge ("four to start with"), never applied. The bridge that stood at the gorge was twelve long. |
| 61, dusk | Thole resumes the Correction without reading the plan. It says `~ crest = 14 -> 9`. It is approved automatically. The Weir drops, and the lake enters the mains. |
| 61, night | Caretaker **Idony Marsh** finds the mains running full and the wrong way: every bridge is now a pipe pointing at Small Hours. She sends the night shift home, walks the line to see that nobody is standing on any of it, and leaves a sentence on a pipe in the Mines. |
| 61, 02:10 | Back at the outpost, she starts a separate job: one new caretaker, for whoever must put this back. She stands the slate in the east window, facing Small Hours, because by morning there will be no mains to finish the work. |
| 61, 02:31 | She removes Small Hours from state: 37 entries, one for each household. Terraform forgets the town. The town does not notice. This is Volume 2208. |
| 61, 02:40 | She runs destroy. 412 managed objects go, in reverse dependency order: lamps, then bridges, near end first, then mains, and the Weir last. The bridges wait for the lamps, and go from the outpost outwards, one at a time. With no mains to follow, the lake leaves by the old river. The town is safe, stranded, and on nobody's record. |
| 61, 02:41 | One minute in, with the far lamps already going out, she writes the outpost log's last page and initials it. She tells Nib to wait, and to mind the slate. She takes the page for the ridge bridge off its nail, to find her way home by. The run takes most of an hour, and she walks in front of it: each bridge goes behind her once she is over. Passing the Mines she scratches a line beside the record as it etches itself. She crosses into Small Hours just before the last bridge, the far one, goes. |
| 61, morning | Statekeeper **Ottoline Fenn** runs apply to bring it all back. The plan offers 449 to add, a town among them: houses without people. She can answer neither yes nor no. The prompt stays open, and so does the lock. Volume 2208 is already missing: Thole has taken it, left a flower, and never dared to open it. |
| 61 to 72 | Small Hours lights one lamp every night, turned on the outpost's window. That light is all the power the job has. It prints `Still creating...` for eleven years. Every evening Nib shoves the slate round to face the east. |
| 72 | The last night's worth arrives. `Apply complete! Resources: 1 added.` **You** open your eyes. |

### Four questions a careful player will ask
- **Who wrote the outpost's last log page?** Idony, at 02:41, watching her own destroy begin. She is frightened because she is doing it. Nothing on the page is false: she "counted twice" the people, not the lamps.
- **Why did you take eleven years, and why did you finish now?** A caretaker needs one night on full mains. There were none. You were made by one distant lamp, a night at a time, and in year 72 it was enough. The town that was saved finished the person who came to find it. Nobody planned the date; Idony worked it out on a biscuit tin as "about eleven years".
- **Why did nobody cross from Small Hours, or call out?** The lake left by the old river, which now runs between them and everyone else; there is no bridge and nothing to build one with. And they chose not to sign the light. Whatever is written on the record can be corrected, and the man who corrects does not read. They voted, thirty to seven, to shine and not to say who they were. Hence `managed_by = ""`.
- **Why did only Sorrel notice?** Fog. It lifts for one hour a night, everywhere at once; anyone up, and looking, sees the beacon. Hardly anyone is. The bench at the gap is only where Sorrel looks from, and what Sorrel mostly did was hear it. Sorrel wrote to the Core twice. Thole filed it under weather. Nib saw it every night, never knew who lit it, and was afraid to hope.

### The central mystery
*Who destroyed the Farrow Reach, and why does no record of Small Hours exist?* The player examines three witnesses: **configuration** (what was wanted), **state** (what was remembered) and **reality** (what is there). Each tells the truth. Each has been mistaken for the whole truth.

**The arithmetic:** 412 destroyed, 449 to add. An attentive player can do the sum in chapter 6. Ottoline's letter does it aloud in chapter 7. Thirty-seven things are missing from the record and were never destroyed. What that *means* is left for chapter 8.

### Twists
1. **The Quiet was a destroy, run from your slate, and it was a rescue.** Storms leave rubble. This left clean sockets, emptied in dependency order (hinted ch1, exposed ch5, understood ch6).
2. **You have not lost your memory. You are new.** You were declared by Idony and created minutes before chapter 1. The `1 added` on the slate was you. There is no missing past to recover, and so no guilt; only a job, and the freedom to want something else. *Nib lets it out in steps:* evades (ch1), flinches at a catalogue (ch4), says "it wasn't you, you weren't there" (ch5), "she said mind the slate" (ch6), confesses (ch7). Many players will be ahead of the fact by then. What they cannot know is how you were made, that Nib did the turning, and that Nib was hoping for someone else.
3. **Small Hours was forgotten, not lost.** Being absent from state saved it. Now the lock is off, Thole's faithful restoration would *add* a town where one already stands. The most hopeful line in the plan is the most dangerous (planted ch2, sprung ch8).

**The cost of Thole, early:** in chapter 4 his Correction puts out the one lamp that mattered, in front of the woman who made it. His page simply has no such name.

**The midpoint sting:** the player frees the lock in chapter 5, knowing what he did to one lamp, and that is what lets Thole proceed.

---

## 3. Characters

**The Caretaker (you).** Hooded silhouette, oversized ochre coat, slate on a strap. Silent. Want: to know what you did. Arc: from suspect, to replacement, to author.

**Nib, companion.** A hovering survey lantern Idony built by hand from a kettle, a lens and spite. Never declared, never in any plan, and touchy about it. *Voice:* quick, precise, changes the subject when frightened. *Want:* to be counted. *Wound:* Idony said "wait here", and Nib did, for eleven years. *Secret:* Nib watched you being created, turned the slate to the light every evening so that you would be, and was disappointed for about a minute that you were not Idony. *Habit:* counts the ridge lamps. None (ch1), One (ch1), Two (ch2), and at the end loses count. *Arc:* from wanting a line in the plan to knowing who would notice without one. "I'm not a kettle. I have kettle *heritage*."

**Sorrel Vane, mast-warden of the Forest.** Sixties, unhurried, tunes signal masts by ear. *Voice:* short country sentences, never surprised. *Want:* one clear signal before the end. *Wound:* heard a beacon for years, reported it twice, got a form, and decided it was wishful thinking. *Arc:* learns to trust the reading. "Trees don't lie. They do mumble."

**Bettany Rusk, factory forewoman.** Forties, enormous gloves, does three jobs because two people left. *Voice:* blunt, fast, affection disguised as complaint. *Want:* to make something that goes *to* someone. *Wound:* her sister Tamsin lived in Small Hours; she keeps making Tamsin's lamp. *Arc:* from numbering things to naming them. "Sit down before you fall on something I've just swept."

**Ottoline Fenn, Statekeeper.** Seventies, immaculate, ink to the elbow. She sits at an unanswered prompt. *Voice:* formal, exact, devastating when kind. *Want:* that nothing else be lost. *Wound:* she could not say yes to a town without its people. *Arc:* she says no, and is free. "I have not been idle. I have been *undecided*, with great discipline."

**Casimir Thole, Overseer, the antagonist.** Seventies, courteous, heard through speaking tubes until chapter 7. He believes the record is the truth because a lie on a bridge killed his brother. He is not cruel and often helps you; he needs the lock released. He has always known whose apply came first, and let Idony carry the blame. He owns two unread things: a plan, and Volume 2208. *Arc:* the man who never read the plan asks someone to check it. "I don't ask to be liked. I ask what is written."

**Idony Marsh, the previous Caretaker.** Marginalia first, person last. *Voice:* wry, practical, apologises by fixing things. *Want:* for someone to come who owes her nothing. *Wound:* she had thirty minutes and told no one. "If you're reading this, I'm sorry about the coat. It never did fit."

---

## 4. Chapters

### Ch1. Forgotten Outpost
- **Mood / look:** lonely, curious, first warmth. Blue slate dusk, one amber light. `#1b2433 #3d4f66 #e8a23d #f3e3c2`. Long horizontals, fine ash.
- **Problem:** the footbridge over the gorge is gone and the way-lamp with it. The outpost holds a page that describes a bridge, but nothing has acted on it.
- **Concepts and why:** *IaC* (the bridge survives as writing), *init* (the outpost has forgotten which maker understands the page), *resources, plan, apply* (see it in light before trusting your weight to it).
- **NPC:** Nib.
- **Environment:** the ash on the floor is unbroken until you walk on it, so the only trail begins at the cot and none leads to it; the slate's dock faces the east window; bridge sockets are empty and clean, with no rubble below; at the second gap, a nail where a page hung; two mugs, one furred with age, one never used; a wall calendar stopped at year 61.
- **Hidden clue:** old scrollback on the slate, address lost under the crack: `Still creating... [11y elapsed]`, then `Apply complete! Resources: 1 added, 0 changed, 0 destroyed.` Beside it, a folder `next/` that will not open: its module is not installed. All it shows is a purpose: *put it back*.
- **The uncanny beat:** on the ridge a light shows far off in the fog, and is gone when Nib turns. Nib says it was weather. Nib dodges a good deal, but this is the only lie Nib tells.
- **Lore:**
  - *Outpost Log, last page:* "02:41. Wind nil. Fog low. Lamps out along the ridge one at a time, far end first, like someone going round the house at bedtime. I have counted twice. I have never been so frightened of anything so tidy. I.M."
  - *Label in the coat:* "PROPERTY OF THE CARETAKER. Under it, in newer thread: *whoever that is by now.*"
  - *Receipt, kettle parts:* "One kettle, dented. One survey lens. Purpose of purchase: 'company'. Not entered on the inventory. Nobody needs to know I've started talking to it."
- **Revelation:** nothing fell here. It was *removed*.
- **Completion:** the bridge assembles plank by plank. The big lamp has no page, so the player writes one; it catches, and the far lamps fail to answer.

### Ch2. Provider's Forest
- **Mood / look:** hushed, musical. Signal masts grown over like pines. `#0f2a2a #2f6f5e #9fd8b4 #f2c14e`. Verticals, drifting spores that pulse with sound.
- **Problem:** the masts are deaf. Structures and signals come from different makers, and the forest's maker was never named. A relay must be aimed, but at what?
- **Concepts and why:** *providers* (each maker speaks for its own things), *validate* (a mast hums false before it is ever raised), *data sources* (the target exists, and is not ours to build; you can only ask about it).
- **NPC:** Sorrel Vane.
- **Environment:** a mast carved with crossed-out version numbers; nests lined with signal wire; a bench facing one dark gap in the trees, worn by years of sitting; every mast bent the same way.
- **Hidden clue:** the data source returns a real beacon with `managed_by = ""` and `last_lit = "last night"`.
- **Lore:**
  - *Sorrel's tuning card:* "Mast nine sings flat after rain. Mast twelve sings in a voice I don't know, always the same hour, always from the east. I have written *echo*. I wrote it in pencil."
  - *Maker's plate, 1.4:* "This release builds where it is told. It does not look first." Scratched beneath: "Fixed in 2.0. Core won't upgrade. Core says it has never needed to look."
  - *Child's rhyme, carved low:* "Name the maker, name the thing, / ask it kindly, make it sing. / If it's there and isn't yours, / knock, and mind you shut the doors."
- **Revelation:** someone out in the fog lights a beacon that no record owns.
- **Completion:** the relay turns, the canopy lights in a wave, and one far point blinks back.

### Ch3. Variable Vault
- **Mood / look:** wry, precise, slightly pompous. `#2a1b3d #6b4e9b #d9b44a #efe6d2`. Dials, cisterns, engraved doors, symmetry.
- **Problem:** every town's settings are kept here as empty questions. Lifts, water levels and doors wait for values, and the last door opens only to what your configuration *reports*.
- **Concepts and why:** *variables* (one design, many towns), *defaults* (what the vault assumes when nobody answers), *locals* (one worked-out figure used in three places), *outputs* (the door listens for a stated result).
- **NPC:** Thole, by speaking tube.
- **Environment:** town nameplates over dials, one plate unscrewed; a tray of amendment requests stacked to the ceiling; a chalk 14 over an engraved 9, wiped but legible; a visitor's chair with its seat still wrapped.
- **Hidden clue:** `weir_crest`: "Height of the Weir. Default 9." In pencil: *14 since spring. Ask anyone. Nobody asks.*
- **Lore:**
  - *Amendment request 8,113:* "Crest raised to 14 by hand, all crews, two nights. Please correct the record before the Correction corrects us. Third time of asking. Yours, Small Hours." Stamped: RECEIVED.
  - *Vault etiquette:* "A default is not a fact. It is what we say when you say nothing. Please say something."
  - *Thole, private note:* "A bridge was shortened by hand, and a boy of nineteen was told it was the usual length. I will have one true book. I will be hated for it, and nobody will fall."
- **Revelation:** the record and the Weir disagreed, and someone knew.
- **Completion:** cisterns settle to one level, the door reads the result aloud, and it opens.

### Ch4. Broken Blueprint Factory
- **Mood / look:** noisy, comic, then tender. `#2b1a14 #a8432f #f08a3c #d8d2c4`. Belts, stamps, sparks.
- **Problem:** lamps are made in a numbered row. Remove a cracked one from the middle and every later lamp becomes its neighbour, so the wrong walkways go dark.
- **Concepts and why:** *count* (fast, identical, anonymous), *for_each* (each lamp keeps its own name, whoever leaves the line).
- **NPC:** Bettany Rusk.
- **Environment:** lockers numbered, then renumbered, then named in chalk; a shelf of near-identical lamps all marked *Tamsin*; a safety poster reading DAYS SINCE LAST RENUMBERING: 0; one packed crate with no address the system will accept.
- **The Correction:** the player lights Tamsin's lamp and Bettany scratches a T in the glass. Thole applies *his* page to the same state. No such name; one destroyed. The player's page brings back a lamp, not that lamp. He knows the name, and lets it be. Everyone leaves the chapter wishing for one pen at a time.
- **Hidden clue:** an unshipped order for Small Hours, 37 pieces, itemised by name.
- **Lore:**
  - *Shift notice:* "Following the departure of Worker 3, Worker 4 is now Worker 3. Worker 4's wife has asked us to stop writing to her."
  - *Catalogue, page 40, ATTENDANT:* "Raised to order. Steady hands, sound judgement, arrives without a past. Allow one night on full mains. Without mains, allow patience. Discontinued: customers kept apologising to them."
  - *Tamsin to Bettany:* "You'd like it here. Everybody's awake at the wrong time and nobody minds. Send a lamp. Not a number eleven. *Mine.*"
- **Revelation:** Small Hours was 37 particular households, and the record had only ever held a quantity.
- **Completion:** the lamps leave the line and fly to their own hooks, each name lighting in turn.

### Ch5. Statekeeper's Library
- **Mood / look:** held breath. `#14171f #394b59 #c9d6df #b5533c`. Frost-pale shelves, still dust, a single red seal.
- **Problem:** the shared state is locked, and has been for eleven years. The reading-room stairs were propped up by hand, and the obvious apply would put them "right" and drop them.
- **Concepts and why:** *state* (the library is what Terraform remembers), *drift* (the stairs are not as remembered), *remote state and locking* (one writer at a time, and she has not finished).
- **NPC:** Ottoline Fenn.
- **Environment:** a teacup worn thin on one side; shelves by serial with 2208 empty; books chocked under the stairs; a screen that has glowed on one sentence so long it has burned in: `Enter a value:`.
- **Hidden clue:** the open *record*: `Plan: 449 to add, 0 to change, 0 to destroy.`
- **Solutions:** write the propped height into config until the plan wants nothing, and Ottoline, seeing a record bend to a real thing, answers her own prompt. Or use `force-unlock` with the lock's ID, which works and costs warmth (`ch5.ottoline.forced`).
- **Lore:**
  - *Lock slip:* "Operation: apply. Who: ottoline@archive. Created: the morning after. Reason, if any: *I am thinking.*"
  - *Volume 2209, flyleaf:* "Operation: destroy. Who: caretaker@slate. Complete. The hand is steady. I looked for a tremor, and I am ashamed of how much I wanted one."
  - *Rules of the reading room:* "The book is not the town. If they differ, go and look. If you cannot go and look, do not write."
- **Revelation:** the Quiet was a destroy, and it was run from the slate you carry.
- **Completion:** she types `no`. The seal dims, the dust begins to fall, and every clock starts.

### Ch6. Dependency Mines
- **Mood / look:** pressure, trust. `#0c0a0d #4a3426 #c97b2a #5fd0c5`. Black depth, teal water, taut cables that light along their dependencies.
- **Problem:** the lift needs a pump the page never mentions, so it rises into flood. Below, old scaffolding seals the way out and must be destroyed without taking the floor you stand on.
- **Concepts and why:** *implicit dependencies* (the cable follows a reference), *explicit* (the lift needs a dry shaft but uses nothing of the pump's), *destroy* (it unbuilds in reverse, and that order is testimony).
- **NPC:** Rusk, who has come down after her ore; Nib is unusually quiet.
- **Environment:** empty sockets in sequence, lamps then lifts then mains; a dry high-water line that stops dead at a cut pipe; helmets hung neatly, none missing; a hand-built ladder, intact, which nothing ever managed.
- **Hidden clue:** torn *record*: `Successfully removed 37 resource instance(s).`, stamped 02:31, nine minutes *before* the destroy.
- **Lore:**
  - *Etched destroy record:* "Lamps. Bridges, near end first. Mains. Weir. `Destroy complete! Resources: 412 destroyed.`" In the margin, by hand, level with *Bridges*, so written while it ran: "Nobody is standing on any of it. I checked. Twice."
  - *Miners' saying:* "What went up last comes down first. Any fool can remember the going up."
  - *Idony, on a pipe:* "Every bridge is a pipe tonight and they all point at the same beds. Can't stop water. Can stop it having anywhere to go."
- **Revelation:** the destroy was a firebreak.
- **Completion:** scaffolds fold away in reverse order, and the lift carries you into real daylight.

### Ch7. Module Citadel
- **Mood / look:** grandeur, unease. `#e9e4da #9aa5b1 #2d3e50 #c1121f`. White repeated towers, one red banner, unnerving symmetry.
- **Problem:** four towers were copied by hand from one drawing, and each copy went wrong differently. The high road needs all four to agree.
- **Concepts and why:** *modules* (one drawing, called four times), *inputs* (what may differ), *module outputs* (how towers hand each other the road).
- **NPC:** Thole, in person.
- **Environment:** the same crack faithfully repeated in every tower; corridor plans with YOU ARE HERE in four places; a trophy case of refused amendments; two brothers' portraits, one unfinished.
- **Hidden clue:** `modules/caretaker/`. Its inputs are `coat`, `slate` and `purpose`. `coat` and `slate` have defaults; the page only had to say the purpose. There is no input for memory. With it installed, the slate's `next/` folder opens: `reach_caretaker.next`.
- **Lore:**
  - *Description, modules/caretaker:* "One caretaker. Don't give them my reasons; they'll spend their life being loyal to them. Give them a slate and somewhere to walk. There'll be no mains after tonight. By one lamp at a window I make it eleven years. Sorry about that, too."
  - *Correction record, year 61, dusk:* "`~ crest = 14 -> 9`. Who: thole@core. Approved: automatically. Read by:" The rest is blank.
  - *Mason's note:* "They asked why all four towers have the crack. Because the drawing has the crack. Mend the drawing."
- **Main path, on the high road:** Ottoline's letter does the subtraction. On the terrace Thole tells you himself about the dinner and the plan he did not read.
- **Revelation:** Thole knows Idony's face, and you are not her. You are what was added, by lamplight, while Nib held you up to it.
- **Completion:** four towers rise from one drawing and the high road locks across. Thole is already gone. The lock is free, and he has a plan to run.

### Ch8. Final Infrastructure Core
- **Mood / look:** vast, quiet, then dawn. `#0a0f1e #26456e #ffd38a #ffffff`. A dark ring of sockets above the fog. Palettes of earlier chapters return as each system lights.
- **Problem:** Thole waits at the prompt with the old record: 449 to add, crest 9, version 1.4. It would lay a second Small Hours over the first and hold back the lake with a wall already proven too low. Then the page is blank, and yours.
- **Concepts and why:** *everything*: provider version, crest as a variable, towers from a module, lamps by name, mains before gates, a stated output, and Small Hours included without being created.
- **NPC:** all.
- **Environment:** every speaking tube ends at one chair; a wall of 412 dark sockets and a bare patch for 37; on the desk, request 8,113, opened after he says no; through the window, a beacon.
- **Hidden clue, resolved:** a data lookup for `small_hours` returns a town. The bench in the Forest faced it all along.
- **Lore:**
  - *Volume 2208, returned (after he says no):* "Everything in 2207, less 37 entries. Destroyed: nothing. In the margin: 'It can't take what it doesn't know. Forgive me, all of you. I'm making you nobody.'"
  - *Small Hours notice board:* "Beacon rota, year 11. If your night is foggy, light it anyway. *Especially* then. Biscuits in the tin. Motion to sign the beacon: defeated again, thirty to seven. While he can still read a page, nobody writes us on one." On the back, in the Caretaker's hand, a page with a nail-hole: *ridge-step, length 7.*
  - *Founders' first page:* "We write it down so that anyone may read it, and anyone may tell us we are wrong."
- **Revelation:** Small Hours is alive. This scene has only that to carry: the sum was done in chapter 7, and the returned volume, the opened request and the vote each wait until he has said no.
- **Completion:** the final apply runs in dependency order across the whole Reach, seen from the high road, ending at one bridge into the fog.

**The final choice (one decision, two epilogues).** Both are correct and are detected from the player's configuration:
- **Write them in:** a `resource` for the town plus an `import` block. It joins the record: looked after, and within reach of the next mistake.
- **Know them:** a `data` source. The bridge can find the town, and nothing written here can alter or destroy it.

If the player instead declares the town with no import, provider 2.x refuses: the site is occupied. No harm is done, and Nib needs a moment.

---

## 5. Dialogue script

Format: `id` | speaker | trigger | lines. A slash with spaces separates dialogue boxes; each box is at most 110 characters.
Ids ending in `_in`, `_fail`, `_ok` belong to a puzzle: on arrival, on the first failed attempt (once), on success. They are barks, except where the text has two boxes and the player is standing still; then they are `say`. `_again` is the second talk with a person and may repeat. System lines rotate and must not repeat back to back.
A specific line beats a `_fail` line, and a `_fail` line beats a `sys.nib.*` line.

### Opening cinematic
- `cine.open.1` | Caption | Lit terraces at night, seen from far off | The Farrow Reach was written down before it was built.
- `cine.open.2` | Caption | A page of text; a bridge grows from it in light | Every bridge. Every lamp. Every gate.
- `cine.open.3` | Caption | Lamps go out one by one, far end first | Then, one night, it went quiet.
- `cine.open.4` | Caption | Clean empty sockets, fog rising, no rubble | People said it was a storm.
- `cine.open.5` | Caption | One dim window; a cursor blinking in the dark | People were not there to see it.
- `cine.open.6` | Caption | The cursor stops. A hand in a pale shirt-sleeve moves on a cot. On the slate: `Apply complete!`, no count | Eleven years later, something finished.

### System reactions, any chapter
- `sys.nib.plan_create` | Nib | Plan with creates | Look at that. It isn't there so beautifully. / Ghost first, bridge second. I like to be warned.
- `sys.nib.plan_change` | Nib | Plan with updates | Same thing, different shape. We should all be so lucky.
- `sys.nib.plan_destroy` | Nib | Plan with destroys | Red. I don't love red. Are we standing on any of it? / Something's leaving. Make sure it's something you meant.
- `sys.nib.plan_replace` | Nib | Plan with a replacement | Gone, then back. It won't be the same one, you know. / Whatever it picked up along the way won't come with it.
- `sys.nib.plan_none` | Nib | Plan with no changes | Nothing to do. The page and the world agree. Savour it.
- `sys.nib.plan_nib` | Nib | Fifth plan, once | Five plans and I'm not in any of them. Not even a squiggle.
- `sys.nib.apply_ok` | Nib | Apply created or changed something | Oh, that's solid. That's properly solid. / I felt that in my handle. / You wrote that. You wrote that and now it's *there*.
- `sys.nib.apply_gone` | Nib | Apply only destroyed things | And that's gone. The page didn't even raise its voice.
- `sys.nib.apply_partial` | Nib | Apply fails midway | Some of it stuck. It'll remember which. So should we.
- `sys.nib.apply_no` | Nib | Player answers `no` | No is a perfectly good answer. / No is a perfectly good answer. Took someone I know years. *(this one only once `ch5.ottoline.no` or `ch5.ottoline.closes` has been said)*
- `sys.nib.apply_y` | Nib | Any answer that is neither `yes` nor `no` | It wants the whole word. All three letters. It's formal like that.
- `sys.nib.validate_fail` | Nib | Error with a line number | It's not cross. It's telling you which line. / Something in there doesn't mean what you meant. / Idony used to swear at this bit. Creatively. *(this one only after `ch6.companion.confess`: until then Nib says "she")*
- `sys.nib.error_noline` | Nib | Error without a line number | It's not cross. It's telling you what it went looking for.
- `sys.nib.validate_ok` | Nib | Validate succeeds | It reads. Whether it's wise is another matter.
- `sys.nib.locked` | Nib | Lock error | Someone's got the pen. We wait, or we go and find them.
- `sys.nib.fall` | Nib | Player falls and returns | We'll call that a survey. / The bottom's still there, then. Good to know.
- `sys.nib.idle` | Nib | Idle for 60 seconds | Take your time. I've had practice.
- `sys.nib.offer_air` | Nib | Third fall in one place; offers assisted jump | That one again. I could ask the air to be kinder about it.
- `sys.nib.read_out` | Nib | After tier 3 and three more failures | Shall I read you the page on this? Out loud, slowly, no charge.

### Ch1. Forgotten Outpost
Room
- `ch1.companion.wake` | Nib | Player sits up | You're up. Good. That's good. You're very... up. / Don't talk if you don't want to. I'll cover for us both.
- `ch1.companion.name` | Nib | First steps | I'm Nib. Survey lantern. Not a kettle, whatever you're thinking.
- `ch1.companion.footprints` | Nib | Spot `bed`: smooth ash, one trail, starting at the cot | Those are yours. From the bed. Only... from the bed. / Ash gets everywhere! Shall we look at the door? It's an excellent door.
- `ch1.nib.mugs` | Nib | Spot `mugs` | Two mugs. One of them has grown a coat. / The other one's never been used. It's very clean, mind.
- `ch1.nib.log` | Nib | After the log page closes | That's the last page. She never left a page half full. Look at it.
- `ch1.nib.calendar` | Nib | Spot `calendar` | Stopped at sixty-one. I'd have turned the page. No thumbs.
- `ch1.companion.scrollback` | Nib | Old scrollback read, at `desk` | "One added." / Well. That could be anything. Is that a draught? I think that's a draught.
- `ch1.nib.window` | Nib | Bark after the slate is taken, main path | Careful with it. It's used to that window. Faced east every night for years.
- `ch1.companion.coat` | Nib | Coat taken, before the label shows | That was the Caretaker's. So I suppose... well. It's cold out.
- `ch1.nib.no_slate` | Nib | Slate key before the slate | Nothing to write on yet. There's a slate on the dock.
- `ch1.nib.door_coat` | Nib | Door without coat | Not dressed like that. There's a coat.
- `ch1.nib.door_slate` | Nib | Door without slate | Bring the slate. You'll want something to read.

Yard and gorge
- `ch1.nib.gust` | Nib | Spot `gust` | Warm air, up out of the old workings. It lifts anything with enough coat.
- `ch1.nib.scope` | Nib | Spot `post-ledge`, after the telescope shots ("Every one of those was lit. I still count them. Habit." and "None. Still none.") | I'll do it again tomorrow. Somebody should.
- `ch1.nib.store` | Nib | Spot `store` | Twenty lengths. That's all the timber there is.
- `ch1.companion.gorge` | Nib | Trigger `gorge`; entry of `gorge` | There was a bridge here. There's still a *page* about a bridge.
- `ch1.companion.sockets` | Nib | Same trigger, close shot on the empty socket, main path | Not a splinter. Tidy sort of storm, wasn't it.
- `ch1.nib.edge` | Nib | Spot `edge` | The water main stops here too. Cut square. I never met a storm with a ruler.
- `ch1.nib.page` | Nib | Slate opened the first time | There it is. In writing, it's a perfectly good bridge.
- `ch1.nib.makers` | Nib | Refused before init; first failure of `gorge` | It's forgotten who builds bridges. *Providers*, the page calls them. / I say makers. It does say what would remind it.
- `ch1.companion.init` | Nib | Init succeeds | Hear that? The outpost's remembered who it knows.
- `ch1.companion.first_plan` | Nib | First plan hologram | Don't step on it! It's only what you've *said* so far.
- `ch1.companion.short` | Nib | Applied bridge is 4 long | A very fine third of a bridge. The page won't mind being told.
- `ch1.nib.short` | Nib | Applied bridge is too short, any other length | Nearer. The far side hasn't moved to help, I notice.
- `ch1.nib.rack` | Nib | More timber than there is | Twenty lengths in the rack. It can count. It's a good rack.
- `ch1.nib.stands` | Nib | `gorge` solved, held shot | Oh. Oh, look at it. It goes *all the way*.
- `ch1.companion.bridge` | Nib | Far side reached | Eleven years I've looked at that gap. / I'm fine. It's condensation.
- `ch1.nib.next` | Nib | A command fails in `next/` | That one? Old. Not ours. It never opened for me either.

Loft, tower, ridge
- `ch1.nib.torn` | Nib | Spot `fragment` | A page about a lamp. Half of one. It still reads.
- `ch1.nib.loft_ok` | Nib | `loft` reached | You built it too long on purpose. / I'd like you to know I noticed, and I approve.
- `ch1.nib.receipt` | Nib | After the receipt closes | That's... private. Lots of people buy kettle parts.
- `ch1.nib.dark` | Nib | Way-tower entered; entry of `lamp` | Way-tower. The moss used to hold, when there was light to hold it.
- `ch1.nib.rings` | Nib | Spot `tower-post` | Three, six, nine. Somebody measured how far the light got.
- `ch1.nib.dim` | Nib | Lamp lit, too weak; first failure of `lamp` | Cosy. It doesn't reach the top, mind.
- `ch1.nib.moss` | Nib | `lamp` solved, held shot | There. The moss remembers what light is for.
- `ch1.nib.far` | Nib | Trigger `far`: a light far off in the fog, gone as Nib turns | What? Where? / ...No. That's weather. Weather does that.
- `ch1.nib.lookout` | Nib | Spot `lookout` | Somebody used to sit up here. It's a bench for two.
- `ch1.nib.gap` | Nib | Trigger `gap`, a bare nail in frame; entry of `ridge` | Same trouble, smaller. There was a page for this one. Somebody's had it.
- `ch1.nib.ridge` | Nib | Spot `ridge-post` | RIDGE-STEP. The Caretaker painted that. The last one, I mean. Look at the state of the S.
- `ch1.nib.ridge_fail` | Nib | On the first failure of `ridge` | Close. It's a fussy reader. So was she, about everything but signs.
- `ch1.nib.two` | Nib | `ridge` solved, held shot | Two bridges. That's a *road*, that is.
- `ch1.nib.over` | Nib | Ridge crossed | You wrote that one yourself. From nothing. I watched.

The big lamp
- `ch1.nib.bare` | Nib | Trigger `bare`; entry of `beacon` | The big one. You could see it from every door in the Reach. / No lamp. Not broken. Just... no lamp.
- `ch1.nib.overlook` | Nib | Spot `overlook-post` | Same brush. You can see where she got bored.
- `ch1.nib.beacon_fail` | Nib | Not enough oil; first failure of `beacon` | Ten measures of oil, all told. The way-tower's had most of it.
- `ch1.nib.one` | Nib | `beacon` solved, held shot | One. / ...I'd forgotten what comes after none.
- `ch1.companion.end` | Nib | On the bench, after 2.5 s in which nothing answers | They used to answer. / Let's go and ask them why not.
- `ch1.nib.mug` | Nib | Coat and slate taken, passing the mugs again | I kept that second mug clean. Eleven years. In case.
- `ch1.nib.freed` | Nib | Oil ran short, but the same run took some back | The tower's let go of its oil *now*. A moment too late. Ask again.
- `ch1.nib.beacon_dim` | Nib | Big lamp lit, short of its bench | Lit! And the bench is still in the dark. It used to reach the bench.


### Ch2. Provider's Forest
- `ch2.sorrel.meet` | Sorrel | First approach | That's the Caretaker's coat. / Only ever saw it on the ridge, mind. Never the face.
- `ch2.companion.deflect` | Nib | After meet | Lots of people have coats!
- `ch2.sorrel.meet_again` | Sorrel | Talked to again | I'm listening. Not to you. No offence.
- `ch2.sorrel.version` | Sorrel | Version carving inspected | One-point-four built my shed. On my other shed.
- `ch2.sorrel.masts` | Sorrel | Spot `root-post`; entry of `maker` | They're not dead. Nobody's told them who's speaking.
- `ch2.sorrel.maker` | Sorrel | Signal provider missing; first failure of `maker` | Your bridge-maker's grand with bridges. Wouldn't know a signal if it bit. / Here. That's the stamp off the crate they came in.
- `ch2.sorrel.maker_ok` | Sorrel | `maker` solved | There she goes. Low and a bit rude. That's a root mast.
- `ch2.sorrel.bench` | Sorrel | Bench inspected | Good spot for not looking at anything in particular.
- `ch2.companion.bench` | Nib | After bench | The seat's worn right through on the side facing that gap.
- `ch2.companion.spores` | Nib | First spore bounce | It sang and it threw you. I'd be offended. You seem delighted.
- `ch2.companion.canopy_in` | Nib | Spot `canopy-post`; entry of `canopy` | This page is nailed on. Somebody was in a hurry, or in a temper.
- `ch2.companion.hum` | Nib | Validation error here; first failure of `canopy` | That mast is humming a semitone of pure disagreement.
- `ch2.companion.canopy_low` | Nib | Canopy mast stands, tone too low | It works. It just hasn't got much *throw*. Same note as the one below.
- `ch2.companion.canopy_ok` | Nib | `canopy` solved | Oh, that's high. I'll meet you up there. I'm going the long way.
- `ch2.companion.hollow` | Nib | Hidden room `hollow` | A house in a tree, for someone about this tall. Mind the ceiling.
- `ch2.companion.bough_in` | Nib | Spot `bough-post`; entry of `bough` | I can see eight along, and then it's all just white. / I don't like measuring what I can't see. Is there anyone we could ask?
- `ch2.companion.bough_fail` | Nib | Bridge ends in fog; first failure of `bough` | It goes into the fog and doesn't come out. That's not a bridge, that's a pier.
- `ch2.companion.data` | Nib | First data source read | We didn't make that. We only asked. And it *answered*.
- `ch2.companion.bough_ok` | Nib | `bough` solved | Somebody stood here once and measured it, so we wouldn't have to. Bless them.
- `ch2.companion.nest` | Nib | Spot `nest` | Signal wire. The birds have been listening in for years.
- `ch2.companion.relay_in` | Nib | Spot `crown-post`; entry of `relay` | Three hundred and sixty ways to point it. I vote we don't guess.
- `ch2.sorrel.relay_fail` | Sorrel | First failure of `relay` | You can't make a thing that's already lit. Ask it where it is.
- `ch2.companion.north` | Nib | Beam finds the north-ridge beacon | That's a lamp post. It was lit in sixty-one. / Hello, lamp post.
- `ch2.sorrel.relay_weak` | Sorrel | Right bearing, too little power | Right way. Wrong shout. Louder.
- `ch2.sorrel.beacon` | Sorrel | `relay` solved | Say that again. Lit when? / Nine years I've had that down as an echo. / The first two, I wasn't writing anything down.
- `ch2.companion.two` | Nib | The far point blinks back | ...Two. / Does that count? I'm counting it.
- `ch2.sorrel.told` | Sorrel | After two | Fog lifts one hour a night. You'd have to be up, and looking. / I did write to the Core. Twice. They sent a form.
- `ch2.companion.auto` | Nib | After told | Could be automatic. Things can be automatic. / Somebody would still have to bring the oil.
- `ch2.sorrel.managed` | Sorrel | Beacon record inspected again | "Managed by", and then nothing. Funny thing to leave off. / Most folk forget to sign. That's somebody *not signing*.
- `ch2.sorrel.end` | Sorrel | Chapter end | Road east goes by the Vault. Wipe your feet. He notices.
- `ch2.sorrel.ladder` | Sorrel | Sorrel on the east bough, after `bough` | I've a ladder round the back. You never asked.
- `ch2.sorrel.came_up` | Sorrel | Player reaches the crown | Came up the back ladder. I wanted to hear this one.
- `ch2.sorrel.plates` | Sorrel | Talked to at the crown before `relay` | Two plates. One I know. The other one I only ever *heard*.
- `ch2.nib.in` | Nib | Chapter start | Signal masts. They used to hum. You could hear it from the ridge, on a good night.
- `ch2.nib.someone` | Nib | First sight of Sorrel | There's somebody *there*. Do I look all right? Is my lid straight?
- `ch2.nib.limp` | Nib | Limp spore, before `maker` | Bouncy once, by the scuff marks. It's got nothing to sing along to.
- `ch2.nib.stamp` | Nib | Stamp taken from the crate itself | A maker's stamp. It names whoever made the signals.
- `ch2.nib.fetch` | Nib | Maker named, init not run | Named, but not sent for. It says how, there, under the red.
- `ch2.nib.swings` | Nib | Canopy deck, below the nests | Nests. Wire ones. They swing, so I shan't be looking.
- `ch2.nib.peg` | Nib | Lookup of a place nobody surveyed | Nobody surveyed one called that. There's a peg by the edge with the name on.
- `ch2.nib.pages` | Nib | Spot `relay-note` | Two pages. One points at things. One only asks about them.
- `ch2.nib.nothing` | Nib | Relay built, beam finds nothing | It's shouting at nothing. Beautifully, though.
- `ch2.nib.record` | Nib | `relay` solved, before `ch2.sorrel.beacon` | It says: last lit, *last night*.


### Ch3. Variable Vault
- `ch3.thole.greet` | Thole | Enters the vault | Good evening. You are standing on the inlay. / Casimir Thole. I keep the Core. What's left of it.
- `ch3.companion.tube` | Nib | After greeting | He's talking to us through plumbing. Be polite to the plumbing.
- `ch3.thole.greet_again` | Thole | Talked to again | I am still here. One is always still here.
- `ch3.thole.storm` | Thole | Storm plaque inspected | A storm, yes. One says "a storm". It saves everyone time.
- `ch3.companion.chair` | Nib | Spot `chair` | A chair for visitors, still in its wrapping. Since year forty-four.
- `ch3.thole.ask_in` | Thole | Spot `hall-post`; entry of `ask` | Every town's figures, kept as questions. That one has been waiting some time.
- `ch3.thole.badtype` | Thole | Wrong-typed value; first failure of `ask` | It asked how high. You have told it a word.
- `ch3.companion.ask_fail` | Nib | No value given; first failure of `ask` | It asked, and nobody said anything. I know the feeling.
- `ch3.companion.asks_twice` | Nib | The prompt asks a second time | You *told* it. It didn't write it down. Perhaps you should.
- `ch3.companion.brim` | Nib | West basin overfull | Lovely view of the ceiling. The door's down there.
- `ch3.thole.default` | Thole | A default is used | You said nothing, so the vault assumed. Most people prefer it.
- `ch3.companion.default` | Nib | After default | Assumed. For a whole town. From a *cupboard*.
- `ch3.companion.ask_ok` | Nib | `ask` solved | Up it comes. I'd forgotten water could do as it's told.
- `ch3.companion.nine` | Nib | Weir entry read at `dials` | Nine, in brass. Fourteen, in pencil. Guess who won.
- `ch3.companion.culvert_in` | Nib | Low culverts seen; entry of `culvert` | The shutters only open when both sides stand level. Very fair-minded shutters.
- `ch3.companion.culvert_fail` | Nib | First failure of `culvert` | Same number in every basin, and three different heights. Look at the floors.
- `ch3.companion.plate` | Nib | Missing nameplate inspected | Four screw holes. Someone took a town off the wall.
- `ch3.thole.plate` | Thole | After plate | That dial served Small Hours. I found I could not walk past it.
- `ch3.companion.local` | Nib | A local is reused | Worked out once, used three times. That's nearly rest.
- `ch3.thole.culvert_ok` | Thole | `culvert` solved | Level. All three. / You have no idea how long it is since anyone did that for me.
- `ch3.companion.tray` | Nib | After request 8,113 closes | Third time of asking. It's got a stamp on it. The stamp says he *got* it.
- `ch3.companion.sorrel` | Nib | Request closed, second paper in the tray | "Light observed, east fog. S. Vane." Filed under weather. / That's a funny place to file it.
- `ch3.companion.lever` | Nib | Spot `lever` | Seven clacks. That's the high shutters. I counted. I always count.
- `ch3.thole.door_in` | Thole | Spot `door-post`; entry of `door` | It will not open for a guess. Tell it what is so. It checks.
- `ch3.thole.door_fail` | Thole | Output does not match the water; first failure of `door` | You said one thing and built another. / I have some experience of where that leads.
- `ch3.companion.unsaid` | Nib | Output written, not applied | You've written it. You haven't *said* it yet. It only hears the ones we apply.
- `ch3.thole.output` | Thole | `door` solved, after the tube reads the number | Clearly stated. You'd be surprised how rarely that happens.
- `ch3.companion.note` | Nib | Hidden room `dome`, after the note | Nineteen. He was only nineteen. / I liked it better when I could just not like him.
- `ch3.thole.end` | Thole | Chapter end | The archive has been locked a long while. I should like it opened. / I ask, you understand. I no longer instruct.

### Ch4. Broken Blueprint Factory
The line
- `ch4.rusk.meet` | Rusk | First approach | Mind the belt. Mind the other belt. Who are you, and can you lift?
- `ch4.companion.meet` | Nib | After meet | We're here about the lamps.
- `ch4.rusk.lamps` | Rusk | After Nib | It's always about the lamps.
- `ch4.rusk.meet_again` | Rusk | Talked to again | Still here? Good. Hold this. No, other hand. Never mind.
- `ch4.rusk.names` | Rusk | Lockers inspected | Tried numbers for people too. Got two resignations and a poem.
- `ch4.rusk.row` | Rusk | Spot `line-post`; entry of `row` | One to eight. Number three's cracked, so pull three. Simple!
- `ch4.rusk.last` | Rusk, Nib | First apply that puts out lamp 8 and leaves 3 | That took the *last* one. There was nothing wrong with the last one. / Three's still up there. Spitting.
- `ch4.rusk.list` | Rusk | After `last`, or once `row` is solved if she has not shown it yet; the slate bows, and a list with three struck off is planned (only planned) on the real row | I struck three off a list, once. This is what it wanted to do.
- `ch4.rusk.shift` | Rusk | Only while a plan on screen really shifts the row: hers, or the player's own. Brass numbers leave their hooks and hang one along; the last one falls | Four thinks it's three. Five thinks it's four. All down the line, and the last one's in the bin.
- `ch4.companion.shift` | Nib | After shift | Nobody moved, and everyone's somebody else. I hate it.
- `ch4.rusk.bell` | Rusk | Shift bell rings | That's the bell. Whatever's on the page, that's what you get. / Don't argue with it. I've tried.
- `ch4.rusk.key` | Rusk | Key drops from lamp six | My key was on that! New lamp, no key. They never keep your *things*.
- `ch4.rusk.row_ok` | Rusk | `row` solved | One gone and seven where I left them. Who taught you that? / Don't tell me. I'll want to hire them.
- `ch4.rusk.row_new` | Rusk | Instead, if any lamp of the seven was hung anew on the way | Three's out and the rest are lit. That'll do me. / Some of those are new lamps on old hooks, mind. I knew the old ones.

The hall
- `ch4.rusk.names_in` | Rusk | Spot `hall-post`; entry of `names` | Four hooks, four people. They each want their own reach. Fussy, the lot.
- `ch4.companion.names_fail` | Nib | First failure of `names` | It wants to know who's who, not who's first.
- `ch4.companion.orrin` | Nib | All lamps at one brightness | Orrin can't reach. I expect Orrin's used to that.
- `ch4.rusk.foreach` | Rusk | Named lamps planned | You've put their names on. / No. Good. Dust. It's a factory, there's dust.
- `ch4.rusk.names_ok` | Rusk | `names` solved | Maud. Isolde. Piet. Orrin. All in, all lit. / I used to say that every night at the gate.
- `ch4.companion.catalogue` | Nib | After catalogue page 40 closes | "Arrives without a past." Well. That's just how they talk in catalogues. / Put it back exactly where it was, would you?
- `ch4.rusk.tamsin` | Rusk | Tamsin shelf inspected | My sister's. She was in Small Hours. I keep getting the hinge wrong.
- `ch4.companion.tamsin` | Nib | After Tamsin | There are forty of them, Bettany.
- `ch4.rusk.hinge` | Rusk | After forty | I *said* I keep getting it wrong.
- `ch4.rusk.order` | Rusk | Order for 37 found | Thirty-seven, all by name. The system wouldn't take names.
- `ch4.rusk.order_in` | Rusk | Spot `gallery-post`; entry of `order` | Piet's retired. Sent a card and everything. So that's a measure of oil. / There's a hook that never had its lamp. If you've a minute.
- `ch4.rusk.order_fail` | Rusk | First failure of `order` | There's only so much oil. Somebody has to go home first.
- `ch4.companion.attic` | Nib | Hidden room `attic`, after the letter | "Mine." With a line under it. / We should get this one right, I think.
- `ch4.rusk.hook` | Rusk | `order` solved, first time | Everybody else stayed put. Well, look at that. / ...Hang on. Hold the ladder.
- `ch4.rusk.tee` | Rusk | She scratches a T into the glass with her thumbnail | T. So she'll know which.

The Correction (new; see Revision 2)
- `ch4.thole.notice` | Thole | Tube, 2 s after `ch4.rusk.tee` | Good evening. There is a lamp on a hook I have no name for. / Do stand clear. It is only a correction.
- `ch4.companion.red` | Nib | Red ghost on Tamsin's lamp | That's red. We didn't say that. *We didn't say that!*
- `ch4.thole.done` | Thole | His apply completes; the way to the dock goes dark | One destroyed. There is no Tamsin on the record. / Nobody was hurt. That is what a record is for.
- `ch4.companion.instruct` | Nib | After done | You said you didn't instruct any more!
- `ch4.thole.instruct` | Thole | After Nib | That was not an instruction. It was a correction.
- `ch4.rusk.gone` | Rusk | Quiet, with her back turned | It was lit. It was lit for as long as it takes to climb down a ladder.
- `ch4.companion.book` | Nib | Slate next opened; entry of `again` | Our page never changed. He's got his own page, and the same book. / I want to go last. Can we go last?
- `ch4.rusk.again_ok` | Rusk | Tamsin's lamp lit again | TAMSIN. T, A, M. Write it *down*, you long streak of brass!
- `ch4.thole.pause` | Thole | After four seconds of nothing | I know the name, Miss Rusk. / I shall leave the hall be, tonight.
- `ch4.rusk.nail` | Rusk | She looks at the glass; it is blank | No T on it. Course not. It's a new one. / Hold the light, kettle. I've got a nail.
- `ch4.companion.kettle` | Nib | After nail | ...I'll allow it. This once.
- `ch4.rusk.end` | Rusk | Chapter end | He'll be back with his page. I'll be here with my nail. / If you're off to the archive, take a cushion. She doesn't get up.

### Ch5. Statekeeper's Library
- `ch5.ottoline.meet` | Ottoline | First approach | Quietly, please. I am in the middle of something.
- `ch5.companion.meet` | Nib | After meet | How long have you been in the middle of it?
- `ch5.ottoline.year` | Ottoline | After Nib | What year have you got?
- `ch5.ottoline.meet_again` | Ottoline | Talked to again, before she answers | I have not been idle. I have been *undecided*, with great discipline.
- `ch5.ottoline.state` | Ottoline | Shelves inspected | This is not the Reach. It is what was *remembered* of it. / Visitors confuse the two. So did we.
- `ch5.companion.flip` | Nib | Spot `flip` | The shelves change places when you jump. Don't look at me. I hover.
- `ch5.ottoline.prompt` | Ottoline | Her screen inspected | It offers me a town. Thirty-seven front doors. / It does not say who would be behind them.
- `ch5.ottoline.stairs` | Ottoline | Spots `chocks` and `stair-post`; entry of `stair` | The book says that stair is lower. The book has never climbed it.
- `ch5.companion.stairs` | Nib | Plan would lower the stair | It wants to fix it. That's the trouble. It really wants to help.
- `ch5.companion.gate` | Nib | Spot `gate` | That bell's a Correction. We've met one of those.
- `ch5.ottoline.dropped` | Ottoline | The revert was applied; first failure of `stair` | Correct, and unusable. I've known men like that. Try again.
- `ch5.companion.refreshed` | Nib | Refresh-only applied, page still says 4 | So the book knows now. The page doesn't. It'll still pull it down.
- `ch5.ottoline.agree` | Ottoline | `stair` solved; config matches reality | You changed the *page*. / In sixty years I never saw that done without a form.
- `ch5.ottoline.lock` | Ottoline | Lock error at `stacks-post`; entry of `stacks` | Yes, that is me. One writer at a time. I have not finished.
- `ch5.companion.lock` | Nib | After lock | It's the lock that keeps *him* off this shelf. You saw what he did to one lamp. / And we want it open. I just thought someone should say it.
- `ch5.ottoline.around` | Ottoline | `-lock=false` used; first failure of `stacks` | I felt that. You wrote in my book while I was holding it.
- `ch5.companion.wrongid` | Nib | Force-unlock with a wrong ID | It wants the number off the lock. It won't open for just anyone.
- `ch5.ottoline.no` | Ottoline | She answers the prompt | I thought "no" would mean I'd let them go. / It only means "not like this". Eleven years. How silly.
- `ch5.ottoline.forced` | Ottoline | Player used force-unlock | You took the pen out of my hand. / You were within your rights. Do not make a habit of it.
- `ch5.ottoline.closes` | Ottoline | Forced: she types `no` herself, at chapter end | It is asking nobody, now. I may as well answer.
- `ch5.companion.stacks_ok` | Nib | `stacks` solved | Last time the page was wrong. This time the page was right. / I'd like it to pick one.
- `ch5.nib.archive` | Nib | Spot `stacks-post` | Its book's not here. It's in there, with everybody else's.
- `ch5.ottoline.gap` | Ottoline | Empty 2208 slot inspected | One volume was never returned. I have drafted some very firm letters.
- `ch5.ottoline.volume_in` | Ottoline | Spot `shelf-post`; entry of `volume` | 2209 is on the dark shelf. I have not been up there. I know what it is about.
- `ch5.companion.volume_fail` | Nib | First failure of `volume` | Leave the others burning. We're adding one, not swapping.
- `ch5.companion.volume_ok` | Nib | `volume` solved | Three lamps, one dark tooth. Up we go.
- `ch5.companion.alcove` | Nib | Spot `v2208`, hidden room | The dust has the shape of a book in it. And there's a flower, pressed flat. / Who steals a book and leaves a flower?
- `ch5.ottoline.who` | Ottoline | Volume 2209 opens | Destroy. Complete. No storm at all, then. / caretaker@slate. My dear... what is that you're carrying?
- `ch5.companion.who` | Nib | After reveal | It's the *slate's* name. It says that for anyone. / It'd say it for anyone.
- `ch5.ottoline.farewell` | Ottoline | She stands. Not if forced | I am going to stand up now. Do look away. I should like it to go well.
- `ch5.ottoline.farewell_forced` | Ottoline | She stands. Forced | You will find I do not hold a grudge. I hold a *record*.
- `ch5.thole.end` | Thole | Chapter end, by tube | The lock is off. Thank you. I mean that more than you'll like.
- `ch5.companion.sting` | Nib | After Thole | One lamp, he did. Now he's got the whole shelf.
- `ch5.companion.admit` | Nib | Outside, last thing before the fade; Nib does not look round | It wasn't you. / I was there that whole night, and you weren't. That's as much as I can say in one go.

### Ch6. Dependency Mines
- `ch6.rusk.meet` | Rusk | First approach | Don't look at me like that. Lamps need ore, and ore's down here.
- `ch6.rusk.slate` | Rusk | After meet | Ottoline wrote to me. She says it was your slate. / I'm holding a very large spanner. I'd like you to say something.
- `ch6.companion.defend` | Nib | After slate | It wasn't them. I was *there*. And they don't talk. They build. / So let them build, and *then* hit them.
- `ch6.rusk.meet_again` | Rusk | Talked to again | Your lantern says it wasn't you. Your lantern would.
- `ch6.rusk.order` | Rusk | Empty sockets inspected | Lamps first. Then lifts. Then mains. That's not breakage. / That's how I'd do it. If I was being *careful*.
- `ch6.companion.helmets` | Nib | Spot `helmets` | All on their pegs. Nobody left in a hurry. Somebody sent them home early.
- `ch6.rusk.drain_in` | Rusk | Spot `sump-post`; entry of `drain` | Pump wants a main. It's asking for one that went eleven years ago.
- `ch6.rusk.drain_fail` | Rusk | First failure of `drain` | You built a lovely new pipe and then asked for the old one!
- `ch6.companion.drain_ok` | Nib | `drain` solved | It said "that one there", so it waited for it. Good manners, for a pump.
- `ch6.nib.slack` | Nib | After `ch6.rusk.slack`: a lift that does not wait for the pump | The cable's just hanging there. It's not holding on to anything.
- `ch6.companion.ladder` | Nib | Hand-built ladder inspected | Still here. Nobody wrote it down, so nobody took it. / Unlisted. Like some lanterns.
- `ch6.companion.cut` | Nib | Dry high-water line inspected | The water came to here. Then there wasn't any more *here*.
- `ch6.companion.cage_in` | Nib | Spot `cage-post`; entry of `cage` | Lift and pump on one page, and neither's been introduced.
- `ch6.rusk.flood` | Rusk | Lift rises into water; first failure of `cage` | Lift's fine! Shaft's full of lake! Nobody told the lift!
- `ch6.rusk.slack` | Rusk | Lift stands after a second apply, cable slack | It worked the *second* time. I'm not riding "the second time".
- `ch6.companion.edge` | Nib | In the lift, looking at the cable; before `confess` | They never touch, and one still can't start without the other. / I'm not going to say anything about that.
- `ch6.rusk.cage_ok` | Rusk | `cage` solved | Hear that cable? That's a cable that knows what it's holding.
- `ch6.companion.cache` | Nib | Hidden room `cache`, after the pipe note | She was down here. That night. Before she came home. / She had pipe dust on her sleeves. I told her off about the floor.
- `ch6.rusk.removed` | Rusk | 37 removed record found | Thirty-seven removed. That's one for every front door in Small Hours. / Nine minutes before the rest. She did them *first*.
- `ch6.companion.word` | Nib | After removed | It says "removed". The others say "destroyed". / I only mention it. I'm fussy about words.
- `ch6.rusk.scaffold_in` | Rusk | Spot `works-post`; entry of `scaffold` | Scaffolds out. Floor stays. I'm particularly keen on the floor.
- `ch6.companion.scaffold_red` | Nib | Destroy plan includes the floor | Four red. Three over there, and one... under us. It's under *us*.
- `ch6.rusk.scaffold_no` | Rusk | Player answers `no` to it | Good. You read it. You'd be amazed who doesn't.
- `ch6.rusk.scaffold_fail` | Rusk | The floor went; first failure of `scaffold` | That was the floor! There's a ladder. Everyone uses the ladder once.
- `ch6.rusk.destroy` | Rusk | `scaffold` solved | Top to bottom, and we're still standing. I'd have charged for that.
- `ch6.rusk.brass` | Rusk | Etched record read | "Nobody is standing on any of it. I checked. Twice." / You don't check twice if you're wrecking the place.
- `ch6.rusk.walked` | Rusk | After brass | Bridges went near end first. She was walking in front of it.
- `ch6.companion.twice` | Nib | After that | That's in the log, at home. "I have counted twice." / ...I thought she meant the lamps. / I watched her say yes to it. I've told everyone it was weather.
- `ch6.companion.saw` | Nib | On the way out, only if the brass was not read: Nib owns up once, on every path | I watched her tell the slate yes. I've told everyone it was weather.
- `ch6.companion.confess` | Nib | Lift ascending | I knew Idony. She said wait here and mind the slate. So I did. / There's another thing. I'll tell you at the top. / ...I'll tell you near the top.
- `ch6.rusk.end` | Rusk | Chapter end | Mains full of lake, all running one way. So she took away the mains. / I'm still angry. I've just run out of people to aim it at.

### Ch7. Module Citadel
The four wings
- `ch7.thole.welcome` | Thole | Enters, by tube | You'll find it easy to navigate. Every wing is the same wing.
- `ch7.thole.welcome_again` | Thole | Tube used again | I am on the terrace. There is no hurry. There is, in fact, no road.
- `ch7.companion.map` | Nib | Spot `map` | YOU ARE HERE. And here. And here, and here. *Pick* one.
- `ch7.companion.plinth` | Nib | Spot `plinth` | Same stone, different steps. The ground never read the drawing.
- `ch7.companion.wings` | Nib | Second wing | We've been here. No, we haven't. I miss the mine.
- `ch7.companion.level_in` | Nib | Spot `court-post`; entry of `level` | Four towers, all meant to meet up there. They've been missing each other for years.
- `ch7.thole.crack` | Thole | Cracks inspected | Four towers, copied by hand. Four sets of mistakes. Mine.
- `ch7.companion.level_fail` | Nib | First failure of `level` | The drawing's got no gap to write that in. It thinks every wing's the same.
- `ch7.companion.notinstalled` | Nib | Module called, not installed | It's never met that drawing. It'll want introducing first. You know the word.
- `ch7.companion.yawn` | Nib | Third tower mended by hand | One more after this. Unless anyone's got a better idea. No? Fine.
- `ch7.companion.module` | Nib | Module called twice | One drawing, and you just keep *asking* it. Cheeky.
- `ch7.companion.level_ok` | Nib | `level` solved | Four tops, one line. You could roll an egg along that.
- `ch7.companion.fixed` | Nib | The drawing corrected and all of its towers mended with it | That crack's gone. And that one. And *that* one. We only mended a drawing. Somebody tell people.
- `ch7.companion.portraits` | Nib | Spot `portraits` | Two brothers. One's finished. / The other one stops at the collar.
- `ch7.companion.road_in` | Nib | Spot `gate-card`; entry of `road` | A gate wants to know what's on each side of it. Sensible. I would.
- `ch7.companion.road_fail` | Nib | First failure of `road` | The tower knows its own name. It just isn't *telling* anyone.
- `ch7.companion.road_ok` | Nib | `road` solved | Click, click, click. All the way across. After you. No, really.
- `ch7.companion.trophies` | Nib | Hidden room, after the Correction record | Refused, refused, refused. In a *trophy* case. / And that last one. "Read by", and then nobody.

On the high road
- `ch7.ottoline.letter` | Ottoline | A paper drops from a tube, midway on the road | Four hundred and twelve destroyed. Four hundred and forty-nine to add. / I have done the subtraction eleven times. It will not come out as nothing.
- `ch7.companion.letter` | Nib | After letter | Thirty-seven over. The ones she *removed*. / So those never... No. Keep walking. I can't think and hover.

The terrace
- `ch7.thole.face` | Thole | Meets the player in person | At last. Idony, I owe you... / No. Forgive me. You're not her. You are nothing like her.
- `ch7.companion.face` | Nib | After face | No. They're not. I've been meaning to bring that up.
- `ch7.thole.record` | Thole | After face, main path | I resumed it at dusk. I had a dinner. I did not read the plan. / It took the Weir from fourteen to nine. The lake stood at twelve.
- `ch7.thole.knows` | Thole | Instead of `ch7.thole.record`, if the trophy record was read | You have seen the blank, then. I had a dinner. I did not read it. / It took the Weir from fourteen to nine. The lake stood at twelve.
- `ch7.thole.blame` | Thole | After record | They said "storm", and I let them. Then "Idony", and I let them.
- `ch7.thole.shelf` | Thole | Spot `folder`, before it is taken | Take what is hers. She drew it, and I only kept it. / There is a book beside it I have never opened. I know which year it is.
- `ch7.thole.again` | Thole | Talked to again | I owe Miss Rusk a lamp. I find I cannot get past that one, either.

The folder that would not open
- `ch7.companion.folder` | Nib | After the module description closes | Coat. Slate. Purpose. That's all there's room for. / There's no line for what you remember. She'd have put one in, if there was anything.
- `ch7.companion.next_in` | Nib | Spot `terrace-post`; entry of `next` | It's looking for the drawing in the old place. It could be told. / You don't have to. I'd just like it noted that I didn't stop you.
- `ch7.companion.next_fail` | Nib | First failure of `next` | It still can't find it. ...I could go on not saying it. I'm very good at that.
- `ch7.companion.next` | Nib | `next` solved: `No changes`, one caretaker | "One added." I said it could be anything. / It was you. Sitting on a cot, looking at your hands.
- `ch7.companion.new` | Nib | After next | You didn't forget anything. There wasn't anything yet.
- `ch7.companion.light` | Nib | After new; the frame shows the outpost window, eastward | The mains were gone, so it came in at the window. One far lamp, every night. / That light you saw. I said it was weather. / It's what you're made of.
- `ch7.companion.minded` | Nib | After light | Every evening I shoved the slate round to face it. No thumbs. Took an hour. / That's what "wait here" was. I thought I was waiting for *her*.
- `ch7.companion.sorry` | Nib | After minded; 2 s before it | And then you sat up, and I said "good". And I was disappointed. For about a minute. / I've felt bad about that minute ever since.
- `ch7.companion.notyou` | Nib | After sorry; the player's pose `sit`, Nib settles on their knee | So. It wasn't you. Whatever she did, you hadn't happened yet. / You don't owe anybody. I looked for it, in the page. It isn't there.
- `ch7.thole.resolve` | Thole | Chapter end, by tube; his chair is empty | The old record is complete. I can put back every stone of it. / I can give them back their town. Don't stop me doing one good thing.
- `ch7.companion.end` | Nib | After Thole | He's going to put it *all* back. Why does that frighten me?

### Ch8. Final Infrastructure Core
The prompt
- `ch8.companion.wall` | Nib | Enters the core | Four hundred and twelve sockets. All dark. / And a bare patch. Nobody even drilled it.
- `ch8.rusk.arrive` | Rusk | She, Sorrel and Ottoline come in behind the player | You left the roads up. Did you think nobody would *use* them?
- `ch8.thole.prompt` | Thole | Player reaches him | Four hundred and forty-nine to add. And there they are. Small Hours. / I read it this time. All of it. It's beautiful.
- `ch8.ottoline.sum` | Ottoline | After prompt; entry of `ask` | You are thirty-seven over, Casimir. / Before you add a thing, one asks whether it is already there.
- `ch8.thole.wait` | Thole | After sum; the quest starts | Then ask. I have waited eleven years. I can wait for one question.
- `ch8.companion.ask_fail` | Nib | Release 1.4 cannot look things up; first failure of `ask` | One-point-four. "It does not look first." It said so on a plate, in a forest.
- `ch8.companion.upgrade` | Nib | New version named, `-upgrade` missing | You've asked for the new one. It's still holding on to the old one. People do.
- `ch8.sorrel.beacon` | Sorrel | `ask` solved; bearing 74 on the slate, the light in the window | Seventy-four. That's my echo. / That's my echo's *address*.
- `ch8.companion.alive` | Nib | After beacon | She didn't destroy them. She made it *forget* them. / That's who was bringing the oil.
- `ch8.rusk.alive` | Rusk | After alive | Tamsin's been over there eleven years with no lamp? / I'll kill her. Build the bridge.
- `ch8.thole.no` | Thole | He cancels | It would have built the town on top of the town. / No. / ...There. My brother would have liked that word.

After the no
- `ch8.thole.volume` | Thole | He holds a book out to Ottoline; spot `v2208` opens | This is yours. I left a flower. It seemed inadequate at the time.
- `ch8.ottoline.volume` | Ottoline | After Thole | There is no fine for grief, Casimir. / There is a fine for *books*.
- `ch8.companion.volume` | Nib | After volume 2208 closes | "I'm making you nobody." That's a terrible thing to say to someone. / It's the kindest thing I ever heard.
- `ch8.ottoline.request` | Ottoline | Spot `request`, after the no | 8,113. Opened, at last, with a butter knife. "Read by: C. Thole." / The ink is still wet. Let it dry. Some things ought to.
- `ch8.thole.weather` | Thole | Spot `window`, after the no | Sorrel Vane wrote to me about a light. Twice. I filed it under weather.
- `ch8.thole.chair` | Thole | Spot `core-post`, after the no; entry of `ring` | It ought to be somebody who never signed anything. Sit, please.
- `ch8.thole.again` | Thole | Talked to again | I am told I may carry things. I am carrying things.

The ring
- `ch8.companion.ring_in` | Nib | The empty page opens | There's nothing on it. / No, that's not sad. That's *room*.
- `ch8.companion.ring_fail` | Nib | First failed apply; first failure of `ring` | Some of it stood up. Look, it's still standing. Mend the bit that didn't.
- `ch8.ottoline.crest` | Ottoline | Crest below the lake | Nine is what we wrote. It was never what we needed.
- `ch8.thole.water_ok` | Thole | Sector `water` lights | It is holding. I keep looking at it, and it keeps holding.
- `ch8.companion.course` | Nib | Event `oneMoreCourse` | Somebody just put another course on it. By *hand*. / They waved. I waved back. I haven't got a hand.
- `ch8.companion.spires_ok` | Nib | Sector `spires` lights | Three towers, one drawing, no crack. He's smiling. I think that's what that is.
- `ch8.rusk.names` | Rusk | Sector `lamps` lights | Every one of them. Spelled right, too. / And that one's got a T on it. I brought my nail.
- `ch8.thole.hook` | Thole | After names | There is one with my name on. I had not expected to be on the list.
- `ch8.ottoline.gate_ok` | Ottoline | Sector `gate` lights | It waited for the main. Somebody has finally taught this place to queue.
- `ch8.companion.dish` | Nib | Spot `dish` | Three hundred and sixty ways to point it. We only ever needed the one.
- `ch8.sorrel.crossing_ok` | Sorrel | Sector `crossing` lights | Steady on seventy-four. And listen. / Not an echo. Echoes don't say it first.
- `ch8.companion.occupied` | Nib | Town declared without import | "Site occupied." By *people*. I need to sit down. I can't sit down.
- `ch8.companion.wrongcount` | Nib | Import would change the town | It wants to change how many of them there are. And the maker says no. / Good maker.
- `ch8.companion.choice` | Nib | The town first appears in a valid plan. If it was not heard out then, it is said in the reading, before the last yes; never after | Put them in the book, and we can look after them. And lose them. / Or just know they're there. It's how you've always done me.
- `ch8.companion.founders` | Nib | Hidden room, after the founders' page | "Anyone may tell us we are wrong." Page *one*. / It was the first thing they wrote down, and the first thing they stopped reading.

Read by
- `ch8.thole.review` | Thole | `ring` solved, final plan shown; the prompt waits | Before you answer it, would someone read this with me? Aloud?
- `ch8.review.ottoline` | Ottoline | Weir highlighted | The wall first. Higher than the lake. I have checked that it says so.
- `ch8.review.rusk` | Rusk | Lamps highlighted | Lamps, six, by name. Mine's there. So's hers.
- `ch8.review.sorrel` | Sorrel | Relay highlighted | One relay. That's for saying good evening.
- `ch8.review.data` | Nib | Town known by data | And one town. Asked after. Not touched.
- `ch8.review.import` | Nib | Town imported | And one town. Written in. Nobody moved an inch.
- `ch8.review.thole` | Thole | Summary line; plan destroys nothing | Nothing to destroy. I have read that line twice. / Read by: all of us.
- `ch8.review.red` | Thole | Instead, if the plan destroys something | There is something here to destroy. / Shall we go and ask what it did?
- `ch8.companion.yes` | Nib | Final approval prompt | Go on, then. It's only a word.
- `ch8.ottoline.rest` | Ottoline | `ring` solved, before the finale; close on her at the lectern, one sheet of paper heard | My page goes behind yours. Four hundred and twelve, less what you have put up already. / I have asked who is there.
- `ch8.companion.board` | Nib | Spot `board`, last walk, after the notice closes | Thirty to seven. They *voted* on not telling us. / And then all of them, every night, with the lamp. Oh, you lovely stubborn people.

### Ending cinematic
- `cine.end.1` | Caption | The Weir rises, crest high; the lake begins to gather | First the wall, at the height it needed to be.
- `cine.end.2` | Caption | Mains fill, gates turn, towers light | Then everything that had been waiting on it.
- `cine.end.3` | Caption | Lamps answer one another down the ridge to the outpost | The far lamps lit back.
- `end.nib.count` | Nib | Over the same shot | Three. Four. Seven... no. Nine. Hold still! / I've lost count. / I've *lost count!*
- `cine.end.4` | Caption | One bridge extends into the fog, plank by plank | And one bridge went where no record said to go.
- `cine.end.5` | Caption | The fog thins. A town with every window lit | It was three in the morning. Everybody was up.

### On the bridge to Small Hours
- `end.idony.meet` | Idony | She meets the player halfway. No coat; she wipes her hands first | You took your time. / No, I mean it. I hoped you would.
- `end.idony.coat` | Idony | After meet | It doesn't fit you either. Good. Get your own.
- `end.nib.idony` | Nib | Nib comes out from behind the hood | You said "wait here".
- `end.idony.nib` | Idony | After Nib | I did. I was wrong about how long, and I thought about it every night.
- `end.nib.minded` | Nib | After Idony | I minded the slate. It came out all right.
- `end.idony.minded` | Idony | She looks at the player | It came out better than I wrote it.
- `end.idony.light` | Idony | She points back at the beacon, and the people around it | One lamp, turned on that window, every night. We took it in shifts. / There's a whole town here that made you. They'd like to see how you came out.
- `end.idony.sorry` | Idony | After light | I gave you a job before I gave you a name. That was badly done. / "Put it back." Well. It's back. You can put it *down*.
- `end.rusk.tamsin` | Rusk | Tamsin at the rail | Your hinge is wrong. I've brought forty more.
- `end.tamsin.rusk` | Tamsin | Close on the two of them and the lamp he has set down between them | You put a T on it.
- `end.rusk.dust` | Rusk | After Tamsin | There's *dust*. It's a bridge, there's dust.
- `end.sorrel.keeper` | Sorrel | At the beacon, hat off, to the child on tonight's rota | Evening. You go flat after rain. / Don't change it.
- `end.ottoline.count` | Ottoline | She walks past every door, pointing with her pen | Thirty-five. Thirty-six. Thirty-seven doors. I knocked. / There is somebody behind every one.
- `ch8.child.oil` | Child on the rota | The great lamp has burnt low and comes down its chain to them | It's my night. You can do it, if you want. Mind, it's hot.
- *(no line)* | | The player fills it, then lights it. The music stops. The lamp goes up; the whole street turns west; the beam comes round over the Reach. Cut to the outpost: an empty cot, a bare hook, the calendar at 72, and the light crossing the floor to the pillow | *Nobody says a word for some fifteen seconds.*
- `ch8.child.lit` | Child on the rota | Back in the street; then the music, softly | There. Now somebody's up.
- `end.thole.idony` | Thole | He stops one plank short of the town | I let them say it was you.
- `end.idony.thole` | Idony | After Thole | I know. We could see your window from here. You never once looked out of it. / Mind the last plank, Casimir. There's tea. Nobody's finished being cross.

### Epilogue A: Write them in (import)
- `epi.import.ottoline` | Ottoline | The town's lines of the player's own import, pinned up in the square: address, count, what their plan wanted changed | The page says thirty-seven. I went round and knocked before I believed it.
- `epi.import.vote` | Idony | A show of hands under the notice board | Thirty-seven to nothing. They'd have liked to be asked first. They'd have said yes.
- `epi.import.thole` | Thole | He files request 8,113 | Amended. I have read it twice, and so has somebody else.
- `epi.import.nib` | Nib | Final plan, no changes | No changes. All of them in the book, and not a door moved. / I had a look for me. Still not there. Rusk's knitted me a label.
- `epi.import.caption` | Caption | The unscrewed plate goes back on the vault wall, four screws | Small Hours, written down, by people who had been to look.

### Epilogue B: Know them (data)
- `epi.data.ottoline` | Ottoline | The lookup, read nightly | I ask after them each evening. They answer. I don't file it.
- `epi.data.vote` | Idony | A show of hands under the notice board | Thirty-seven to nothing. They'll stay off the page. But they'll sign the beacon.
- `epi.data.thole` | Thole | He leaves the bare patch bare | There ought to be something we can't correct. I find I can bear it.
- `epi.data.nib` | Nib | Final plan, no changes | No changes. It knows they're there, and it'll leave them be. / That's the nicest thing a page has ever said about anyone like me.
- `epi.data.caption` | Caption | The beacon and the relay blink, turn about | Small Hours stayed off the record, and on the map.

### Last scene, both endings
Dawn, the outpost step, two mugs, both steaming. The coat is back on its hook. The calendar has been turned.
- `epi.last.idony` | Idony | She hands over the second mug | I only ever wrote you down as "next". You'll want a name.
- `epi.last.nib` | Nib | After Idony | No rush. It isn't a name yet. It's a direction.
- `epi.last.slate` | Caption | An empty file on the slate; the cursor waits | main.tf

### Credits
Etched brass on dark, one card at a time, 3 s each, any key moves on. The cards look like a state listing but are a *record* prop, not output. The bed is wind, then chapter 1's bell, answered.
- `credits.1` | Caption | Over the lit ridge | TERRAFORM: THE LOST INFRASTRUCTURE / The Small Hours
- `credits.2` | Caption | Names set like an address list, one per line | In the book: / bettany. casimir. idony. ottoline. sorrel. tamsin.
- `credits.3` | Caption | A gap on the plate, clean, no sockets | Not in the book: / One ladder. One lantern. One echo. (After epilogue A the echo is left out.)
- `credits.4` | Caption | The number the player's own cloud holds | Still standing: {standing}. / Written by: you.
- `credits.5` | Caption | Dedication | For whoever has the pager tonight.
- `credits.last` | Nib | After the last card: the telescope on the watch-post, every lamp lit. The final line of the game | All of them. / ...I'll just check again.

### Quest lines
Short, never an instruction to type something. Chapter 1's replace the ones in the build; the rest are GAME_DESIGN.md's, with the additions this script needs.

| Ch | When | Line |
|---|---|---|
| 1 | Wake / both taken | Get up. Look around. / See what is outside. |
| 1 | `gorge` / solved | There is a page about a bridge. / Cross. |
| 1 | `lamp` / solved | It is dark in the way-tower. / Climb. |
| 1 | `ridge` / solved | Another gap, and its page is missing. / To the overlook. |
| 1 | `beacon` / solved | The big lamp ought to reach its bench. / Sit down a minute. |
| 2 | `maker` | Nobody has told the masts who is speaking. |
| 2 | `canopy` | The canopy mast hums a wrong note. |
| 2 | `bough` | The far side is somewhere in the fog. |
| 2 | `relay` | Something out there answers. |
| 3 | `ask` | The dial is asking. |
| 3 | `culvert` | Three basins, one level. |
| 3 | `door` | Raise all of it. Then say so. |
| 4 | `row` | Pull number three. |
| 4 | `names` | Hang them by name. |
| 4 | `order` | Piet has retired. Tamsin's hook wants a lamp. |
| 4 | `again` | Put her lamp back. |
| 5 | `stair` | The stair is higher than it should be. Good. |
| 5 | `stacks` | One writer at a time. |
| 5 | `volume` | 2209 is on a dark shelf. |
| 6 | `drain` | The pump wants a main. |
| 6 | `cage` | Lift's fine. Shaft's full of lake. |
| 6 | `scaffold` | Take it down. Not the floor. |
| 7 | `level` | Four towers, four different mistakes. |
| 7 | `road` | Each tower must tell the next where it is. |
| 7 | `next` | There was a folder that would not open. |
| 8 | `ask` | He is about to say yes. |
| 8 | `ring` | There is an empty page. |
| 8 | the lamp | Fill the lamp. / Light it. |
| 8 | Review / after | Read it together. / Walk over. |

### Every place and person
What each spot in GAME_DESIGN.md says. Checkpoints (`check-*`) never speak. `lore.*` texts are in section 4, `fragment.*` cards below. A spot may show its paper first and speak after.

| Ch | Spot | Prompt | Says |
|---|---|---|---|
| 1 | `bed` | Look at the ash | `ch1.companion.footprints` |
| 1 | `mugs` | Look | `ch1.nib.mugs` |
| 1 | `log` | Read the log | `lore.ch1.log`, then `ch1.nib.log` |
| 1 | `calendar` | Look | `ch1.nib.calendar` |
| 1 | `desk` | Take the slate | `ch1.companion.scrollback`, then `ch1.nib.window`; afterwards the page |
| 1 | `coat` | Take the coat | `ch1.companion.coat`, then `lore.ch1.label` |
| 1 | `label` | (no spot of its own any more) | `lore.ch1.label`, read from the coat as it is put on; again in the inventory |
| 1 | `gust` | Look | `ch1.nib.gust` |
| 1 | `post-ledge` | Look through | `ch1.nib.scope` |
| 1 | `edge` | Look at the sockets | `ch1.nib.edge` (`ch1.companion.sockets` has played on the way, from the trigger) |
| 1 | `store` | Count | `ch1.nib.store` |
| 1 | `fragment` | Pick up | `fragment.lamp`, then `ch1.nib.torn` |
| 1 | `receipt` | Read | `lore.ch1.receipt`, then `ch1.nib.receipt` |
| 1 | `tower-post` | Slate dock | `ch1.nib.rings` |
| 1 | `ridge-post` | Slate dock | `ch1.nib.ridge` |
| 1 | `lookout` | Sit | `ch1.nib.lookout` |
| 1 | `overlook-post` | Slate dock | `ch1.nib.overlook` |
| 1 | `end` | Sit | silence, `ch1.companion.end` |
| 2 | `rhyme-stub` | Look | `ch2.sorrel.version` |
| 2 | `sorrel` | Talk | `ch2.sorrel.meet`, `ch2.companion.deflect`; again `ch2.sorrel.meet_again` |
| 2 | `root-post` | Slate dock | `ch2.sorrel.masts` |
| 2 | `maker-stamp` | Take | `fragment.maker`; handed over with `ch2.sorrel.maker` |
| 2 | `card` | Read | `lore.ch2.card` |
| 2 | `bench` | Look | `ch2.sorrel.bench`, `ch2.companion.bench` |
| 2 | `canopy-post` | Slate dock | `ch2.companion.canopy_in` |
| 2 | `mast-note` | Take | `fragment.mast` |
| 2 | `plate` | Read | `lore.ch2.plate` |
| 2 | `rhyme` | Read | `lore.ch2.rhyme`, then `ch2.companion.hollow` |
| 2 | `bough-post` | Slate dock | `ch2.companion.bough_in` |
| 2 | `survey` | Take | `fragment.survey` |
| 2 | `nest` | Look | `ch2.companion.nest` |
| 2 | `crown-post` | Slate dock | `ch2.companion.relay_in` |
| 2 | `relay-note` | Take | `fragment.relay`, `fragment.beacon`, then `ch2.nib.pages` |
| 2 | `end` | Listen | `ch2.sorrel.end` |
| 3 | `thole` | Talk | `ch3.thole.greet`, `ch3.companion.tube`; again `ch3.thole.greet_again` |
| 3 | `storm` | Read | `ch3.thole.storm` |
| 3 | `hall-post` | Slate dock | `ch3.thole.ask_in` |
| 3 | `chair` | Look | `ch3.companion.chair` |
| 3 | `dials` | Look | `ch3.companion.nine` |
| 3 | `centre-dial` | Take | `fragment.centre` |
| 3 | `local-card` | Take | `fragment.local` |
| 3 | `etiquette` | Read | `lore.ch3.etiquette` |
| 3 | `nameplate` | Look | `ch3.companion.plate`, `ch3.thole.plate` |
| 3 | `request` | Read | `lore.ch3.request`, `ch3.companion.tray`, `ch3.companion.sorrel` |
| 3 | `lever` | Pull | `ch3.companion.lever` |
| 3 | `note` | Read | `lore.ch3.note`, `ch3.companion.note` |
| 3 | `output-card` | Take | `fragment.output` |
| 3 | `door-post` | Slate dock | `ch3.thole.door_in` |
| 3 | `door` | Listen | `ch3.thole.output`, `ch3.thole.end` |
| 4 | `lockers` | Look | `ch4.rusk.names` |
| 4 | `rusk` | Talk | `ch4.rusk.meet`, `ch4.companion.meet`, `ch4.rusk.lamps`; again `ch4.rusk.meet_again` |
| 4 | `line-post` | Slate dock | `ch4.rusk.row` |
| 4 | `notice` | Read | `lore.ch4.notice` |
| 4 | `bell` | Ring | `ch4.rusk.bell` |
| 4 | `key` | Look | `ch4.rusk.key` once it has dropped; before that, only the note in the layout |
| 4 | `order` | Read | `ch4.rusk.order` |
| 4 | `hall-post` | Slate dock | `ch4.rusk.names_in` |
| 4 | `tag` | Take | `fragment.each`, `fragment.tags` |
| 4 | `catalogue` | Read | `lore.ch4.catalogue`, `ch4.companion.catalogue` |
| 4 | `tamsin` | Look | `ch4.rusk.tamsin`, `ch4.companion.tamsin`, `ch4.rusk.hinge` |
| 4 | `gallery-post` | Slate dock | `ch4.rusk.order_in`; after the Correction `ch4.companion.book` |
| 4 | `letter` | Read | `lore.ch4.letter`, `ch4.companion.attic` |
| 4 | `end` | Leave | `ch4.rusk.end` |
| 5 | `shelves` | Look | `ch5.ottoline.state` |
| 5 | `flip` | Look | `ch5.companion.flip` |
| 5 | `rules` | Read | `lore.ch5.rules`; gives the reader's ticket |
| 5 | `ottoline` | Talk | `ch5.ottoline.meet`, `ch5.companion.meet`, `ch5.ottoline.year`; again `ch5.ottoline.meet_again`; stair solved: `ch5.ottoline.agree`, `ch5.ottoline.no` |
| 5 | `screen` | Look | `ch5.ottoline.prompt` |
| 5 | `stair-post` | Slate dock | `ch5.ottoline.stairs` |
| 5 | `chocks` | Look | `ch5.ottoline.stairs` (once, whichever comes first) |
| 5 | `slip` | Read | `lore.ch5.slip` |
| 5 | `gate` | Ring (needs the reader's ticket from `rules`) | the Correction; if the stair drops, `ch5.ottoline.dropped`, `ch5.companion.gate` |
| 5 | `stacks-post` | Slate dock | `ch5.ottoline.lock`, `ch5.companion.lock` on the lock error |
| 5 | `serial` | Look | `ch5.ottoline.gap` |
| 5 | `shelf-post` | Slate dock | `ch5.ottoline.volume_in` |
| 5 | `v2208` | Look | `ch5.companion.alcove` |
| 5 | `v2209` | Open | `lore.ch5.v2209`, `ch5.ottoline.who`, `ch5.companion.who` |
| 5 | `end` | Leave | `ch5.ottoline.closes` if forced, `ch5.ottoline.farewell` or `ch5.ottoline.farewell_forced`, `ch5.thole.end`, `ch5.companion.sting`, `ch5.companion.admit` |
| 6 | `rusk` | Talk | `ch6.rusk.meet`, `ch6.rusk.slate`, `ch6.companion.defend`; again `ch6.rusk.meet_again` |
| 6 | `sockets` | Look | `ch6.rusk.order` |
| 6 | `sump-post` | Slate dock | `ch6.rusk.drain_in` |
| 6 | `helmets` | Look | `ch6.companion.helmets` |
| 6 | `ladder` | Look | `ch6.companion.ladder` |
| 6 | `cage-post` | Slate dock | `ch6.companion.cage_in` |
| 6 | `cage-note` | Take | `fragment.cage` |
| 6 | `waterline` | Look | `ch6.companion.cut` |
| 6 | `saying` | Read | `lore.ch6.saying` |
| 6 | `removed` | Read | `ch6.rusk.removed`, `ch6.companion.word` |
| 6 | `works-post` | Slate dock | `ch6.rusk.scaffold_in` |
| 6 | `pipe` | Read | `lore.ch6.pipe`, `ch6.companion.cache` |
| 6 | `brass` | Read | `lore.ch6.brass`, `ch6.rusk.brass`, `ch6.rusk.walked`, `ch6.companion.twice` (else `ch6.companion.saw` in the finale) |
| 6 | `end` | Leave | `ch6.rusk.end` |
| 7 | `tube` | Listen | `ch7.thole.welcome`; again `ch7.thole.welcome_again` |
| 7 | `map` | Look | `ch7.companion.map` |
| 7 | `court-post` | Slate dock | `ch7.companion.level_in` |
| 7 | `plinth` | Look | `ch7.companion.plinth` |
| 7 | `crack` | Look | `ch7.thole.crack` |
| 7 | `call` | Take | `fragment.call` |
| 7 | `mason` | Read | `lore.ch7.mason` |
| 7 | `portraits` | Look | `ch7.companion.portraits` |
| 7 | `gate-card` | Take | `fragment.gate`, then `ch7.companion.road_in` |
| 7 | `trophies` | Read | `lore.ch7.record`, `ch7.companion.trophies` |
| 7 | `thole` | Talk | `ch7.thole.face`, `ch7.companion.face`, `ch7.thole.record`, `ch7.thole.blame`; again `ch7.thole.again` |
| 7 | `folder` | Take | `ch7.thole.shelf`, `lore.ch7.caretaker`, `ch7.companion.folder` |
| 7 | `terrace-post` | Slate dock | `ch7.companion.next_in`; solved: `ch7.companion.next` to `ch7.companion.notyou` |
| 7 | `end` | Leave | `ch7.thole.resolve`, `ch7.companion.end` |
| 8 | `chair` | Talk | `ch8.thole.prompt`, `ch8.ottoline.sum`, `ch8.thole.wait`; after the no `ch8.thole.again` |
| 8 | `v2208` | Read | shut until the no; then `lore.ch8.v2208`, `ch8.companion.volume` |
| 8 | `request` | Look | `ch8.ottoline.request` after the no |
| 8 | `core-post` | Slate dock | `ch8.thole.chair` after the no, `ch8.companion.ring_in` |
| 8 | `window` | Look | `ch8.sorrel.beacon` when `ask` is solved; later `ch8.thole.weather` |
| 8 | `dish` | Look | `ch8.companion.dish` |
| 8 | `page` | Read | `lore.ch8.founders`, `ch8.companion.founders` |
| 8 | `board` | Read | `lore.ch8.board`, `ch8.companion.board` |
| 8 | `end` | Cross | `end.idony.meet` onwards |

### Found cards and carried things
| Id | Title | Note |
|---|---|---|
| `fragment.lamp` | A page about a lamp | Torn from something longer. The figure at the end looks small. |
| `fragment.maker` | A tin maker's stamp | Still sticky. It came off a crate, and a crate came from somewhere. |
| `fragment.mast` | A page nailed to a mast | One name on it is spelled the way you'd say it, not the way it's written. |
| `fragment.survey` | The surveyor's card | "Stood here till noon for a gap in the fog. Didn't get one. Measured it anyway." |
| `fragment.relay` | A page about a relay | The bearing is blank. Somebody has rubbed it out more than once. |
| `fragment.beacon` | Rubbing of a beacon plate | It names a region. It does not name an owner. |
| `fragment.centre` | The centre dial's card | Filled in once, neatly, by someone standing on a different floor. |
| `fragment.local` | A card headed "Worked out once" | The rest is empty. That may be the point. |
| `fragment.output` | A blank card | A line for a name, a line for a value. The door has several of these and trusts none. |
| `fragment.each` | A line of chalk | Bettany's. Under it, smaller: *for each WHAT, though.* |
| `fragment.tags` | Four brass tags on a ring | Name on one side, figure on the other. |
| `fragment.moved` | A change-of-address slip | From, to. "So the post doesn't go to Worker 4's wife." |
| `fragment.cage` | One greasy page | Lift and pump. Somebody has drawn a line between them in pencil, and a question mark. |
| `fragment.depends` | A strip of cable-tape | *Waits for:* and then a blank. |
| `fragment.call` | A requisition slip | "One tower, as drawn. State what differs." |
| `fragment.gate` | A gate card | From here. Opens to there. |
| `fragment.town` | A question on a card | One name. No instructions. In Ottoline's hand. |
| `fragment.water` | The Weir's page | The crest is blank. The paper is very thin there. |
| `fragment.spires` | A requisition slip, clean | "As drawn, mended." |
| `fragment.import` | A form nobody has used | "For something that is already so." |
| `slate` | The slate | Cracked across one corner. It holds pages, and something behind the pages that acts on them. |
| `coat` | An ochre coat | Too large. It fills when the air goes up. |

### End cards
A story card, shown alone after the closing image. Quiet facts, true for this player, no lesson and no verdict. `{...}` is counted from the player's own world. Concept marks come on a second page, headed "In the journal". If a count would be odd (a bridge taken down again), the count is still told; it is their Reach.

| Ch | Card |
|---|---|
| 1 | Bridges: {bridges}. Lamps: {lamps}. Answers: 0. |
| 2 | Lights that answered: 1. Names given: 0. / Echoes, corrected: 1. |
| 3 | The water stands at {surface}, and says so. / The Weir is written down as 9. |
| 4 | Lamps on their hooks: {hall}. Hung twice: 1. / One crate still has no address. |
| 5 | Volumes on the shelf: one short. Locks: none. / Every clock is running. None of them knows the year. |
| 6 | Taken down: 3 scaffolds. Still standing: one ladder, unlisted. / Helmets on their pegs: all. |
| 7 | Towers: 4. Drawings: 1. / Caretakers added, year 72: 1. Never lost: anything. |
| 8, import | In the book: Small Hours. Changes wanted: none. / Read by: everyone who was awake. |
| 8, data | Not in the book: Small Hours. Lit when: last night. / Read by: everyone who was awake. |

The line under a card names the next place, nothing more: "The road goes down into the Provider's Forest." "East, by the Vault." "North, to the Factory." "The Archive. Bring a cushion." "Down." "The high road." "The Core."

---

## 6. Hints (in character, three tiers)

Offered only when asked for, or after repeated failure. Tiers are at most 110 characters. Tier 1 points at the world, tier 2 at the idea, tier 3 at the place to look.

| id | Speaker | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| `hint.ch1` | Nib | The ghost stops before the far ledge does. | The page says how long. The gorge has its own opinion. | Count the ledge posts, then look at the number inside the bridge's braces. |
| `hint.ch2` | Sorrel | You're building a thing that's already standing out there. | Some things you make. Some you only ask after. | Name the signal-maker up top. Then look it up, and aim by what it tells you. |
| `hint.ch3` | Nib | The dials are asking. Has anybody answered? | The same figure's in three places. They won't stay the same for long. | Ask once, work it out once, and say the result where the door can hear. |
| `hint.ch4` | Rusk | Pull one out and watch who moves. | A place in the queue isn't who you are. | Stop counting them. Give it the set of names, and hang each lamp by its own. |
| `hint.ch5` | Ottoline | Before you correct the stair, climb it. | Three accounts: the page, the book, the stair. Which one can you stand on? | Read what the plan would undo. Then make the page say what is already so. |
| `hint.ch6` | Rusk | It all got built. Just not in an order you'd want to ride. | If one thing uses another's name, it waits. The lift never mentions the pump. | Where there's nothing to borrow, say outright what the lift depends on. |
| `hint.ch7` | Nib | Four towers, four different mistakes. Which would you like to fix four times? | Draw it once. Leave gaps for whatever's allowed to differ. | Call the drawing per tower, fill its gaps, and pass what one reports to the next. |
| `hint.ch8` | Any, by gap | Walk the ring. The dark parts are what you haven't said. | You've done each of these before. Only never on the same page. | Wall height, makers, names, order. And the town: is it yours to create? |

`hint.chN` above is the fallback for a chapter. Where a puzzle is known, its own row speaks:

| id | Speaker | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| `hint.ch1.lamp` | Nib | The top ledge is still soft. The light gives out before it gets there. | The rings on the wall say how far. The page says how bright. | One number in the lamp's block is too small. The rings are numbered. |
| `hint.ch1.ridge` | Nib | Two sockets, clean as spoons, and the page that filled them gone. | One block, one bridge. So: two bridges... | Write a second block under the first. A new name, and the site that's painted on the sign. |
| `hint.ch1.beacon` | Nib | A post, a bracket, and nothing in it. | You've lit one before. This one is only bigger. | A lamp block of its own: a new name, the site that's painted on the sign, and light enough to reach the bench. |
| `hint.ch2.maker` | Sorrel | Nobody's told it who makes the signals. | Page names one maker. There's two things on it. | Maker's stamp goes up top, beside the other one. Then wake them again. |
| `hint.ch2.canopy` | Sorrel | It's asking after a mast that isn't there. | Right mast, wrong name. And then: is that note loud enough for up here? | Fix the name it borrows from. Then either raise the root, or give this one its own tone. |
| `hint.ch2.bough` | Nib | We could build into the fog until it stops being fog. | Somebody measured this once. Their card's by the post. | The survey card asks; the bridge can use the answer. Borrow its span for the length. |
| `hint.ch2.relay` | Sorrel | Two plates up there. One's a dead lamp. | Card says east. Ask the east one where it stands. | Aim by the bearing it gives you. And it's a fair way off, so mind the power. |
| `hint.ch3.ask` | Nib | It keeps asking. We could write the answer down. | A figure can live in the question, or in a file of answers. | Six would float us in nicely. Put it as the default, or in the values file. |
| `hint.ch3.culvert` | Nib | The figures match. The water doesn't. | Every floor's at a different height. It's carved on the walls. | Pick one height for the water. Take each floor away from it. Write a dial for the east one. |
| `hint.ch3.door` | Nib | It wants all three higher, and then it wants telling. | If the height's written once, you only change it once. | State an output with the name that's on the door, and let it borrow the figure you built from. |
| `hint.ch4.row` | Rusk | Take one off the count and see who goes. It's not three. | They've got places. They haven't got names. | Swap the count for a set of hook numbers, and leave three out of it. |
| `hint.ch4.names` | Rusk | It won't take a list. Lists have an order. People don't. | Each of them wants a name *and* a reach. | Give it a map. Name on the left, how far on the right. It's all on the hooks. |
| `hint.ch4.order` | Rusk | There's one too many up there for the oil. | Take a name out, put a name in. Don't touch the rest. | Piet's line goes, Tamsin's comes. The hook's worn, so measure it, or ask it. |
| `hint.ch4.again` | Nib | The page still says Tamsin. Only the world doesn't. | Ask for a plan. See what it thinks is missing. | Nothing to edit. Just apply our page again, and say yes. |
| `hint.ch5.stair` | Ottoline | Before you correct the stair, climb it. | Three accounts: the page, the book, the stair. Which one can you stand on? | Read what the plan would undo. Then make the page say what is already so. |
| `hint.ch5.stacks` | Ottoline | I hold the pen. You might show me something worth putting it down for. | Mend the stair and tell me about it. Or take the pen; the lock has a number on it. | Once it is free: read the plan. This time ask whether the *page* is the one that's right. |
| `hint.ch5.volume` | Ottoline | The shelf lamps go by volume number. | It is a set. One may add to a set. | Put 2209 in beside the others, in quotation marks, and leave the others in. |
| `hint.ch6.drain` | Rusk | It's asking for a pipe with an old number on. | You've got a new pipe right there on the page. Use *that*. | Where the number is, point at the new main's own id. Don't copy it. Point. |
| `hint.ch6.cage` | Rusk | They both started at once. Only one of them minds the wet. | If one thing uses another's name, it waits. The lift never mentions the pump. | Where there's nothing to borrow, say outright what the lift depends on. |
| `hint.ch6.scaffold` | Rusk | Read it before you say yes. Count what's red. | The floor's on the same page. So don't pull the *whole* page down. | Strike the three scaffolds off the page and leave the floor on it. Then apply. |
| `hint.ch7.level` | Nib | Four towers, four different mistakes. Which would you like to fix four times? | Draw it once. Leave a gap for whatever's allowed to differ. | Give the drawing a height it can be told. Call it once per wing. Plinths say what's left over. |
| `hint.ch7.road` | Nib | The gate's asking a tower its name, and the tower's saying nothing. | You can only see what a drawing chooses to report. | Add an output to the drawing for its id. Then each gate borrows two of them. |
| `hint.ch7.next` | Nib | The folder's here now. The page is looking somewhere else for it. | It says where it's looking. That's the bit to change. | Point its source at modules/caretaker. Then the first word you ever typed. |
| `hint.ch8.ask` | Ottoline | One does not add a thing before asking whether it is there. | This release does not know how to ask. A later one does. | Raise the version, upgrade, and look the town up. Looking changes nothing. |
| `hint.ch8.water` | Rusk | Lake's at twelve. What's your wall at? | Wall first, and the main drinks from it. | Set the crest above the lake, and give the main the wall's id. |
| `hint.ch8.spires` | Nib | Three stumps, three figures carved in them. | We've got a good drawing. Ask it three times. | One call, three names, each with its own height. |
| `hint.ch8.lamps` | Rusk | Six hooks. Go and read them. | Names, not numbers. We've been through this. | One lamp block, a set of six names, each hung on its own hook. |
| `hint.ch8.gate` | Ottoline | The gate would like something behind it. | It uses nothing of the main's, and still needs it first. | Say outright that it waits for the main. |
| `hint.ch8.crossing` | Sorrel | You know where they are. Turn and face them. | Bearing off the town, length off the fog. Ask both. | Relay, bridge, and one output called reach. That's what's carved on the chair. |

---

## 7. Fictional providers

| Source | Version | Prefix | Speaks for |
|---|---|---|---|
| `farrow/reach` | `~> 2.0` (old Core: 1.4, does not check the site) | `reach_` | Structures |
| `vane/signal` | `~> 1.2` | `signal_` | Light and messages at a distance |

| Type | Suggested attributes | First seen |
|---|---|---|
| `reach_bridge` | `length`, `site`; computed `id` | ch1 |
| `reach_lamp` | `site`, `brightness` | ch1, ch4 |
| `signal_mast` | `site`, `tone` | ch2 |
| `data.reach_site` | query `name`; reads `span`, `elevation` | ch2 |
| `signal_relay` | `bearing`, `power` | ch2 |
| `data.signal_beacon` | query `region`; reads `bearing`, `distance`, `last_lit`, `managed_by` | ch2 |
| `reach_cistern`, `reach_lift` | `level`; `height`, `shaft` | ch3, ch6 |
| `reach_stair` | `rise` | ch5 |
| `reach_pump`, `reach_scaffold` | `shaft`, `rate`; `rests_on` | ch6 |
| `reach_tower`, `reach_gate` | `site`, `height`, `mortar`, `banner`; `site`, `from`, `opens_to` | ch7 |
| `reach_weir`, `reach_main` | `crest`; `source_id` | ch8 |
| `reach_settlement` (resource and data) | `name`, `site`; reads `households`, `bearing` | ch8 |
| `reach_caretaker` | `coat`, `slate`, `purpose` | ch7, read-only |

**Facts the fiction relies on, for the Terraform Judge**
- An apply that is waiting for approval holds the state lock. Answering anything but `yes` cancels it and releases the lock.
- `state rm` makes Terraform forget objects without destroying them. A later destroy cannot see them.
- If configuration still declares a forgotten object, the next plan proposes to *create* it. Terraform does not know one already exists; whether creation fails or duplicates is up to the provider. Hence 1.4 against 2.x.
- Refresh notices drift only on managed objects, and a normal apply moves them back towards configuration. That is the whole tragedy of the Weir.
- Two pages applied to one state: whatever the last page does not declare is destroyed. Chapter 4's Correction is exactly this, and a lock alone would not prevent it, only make it take turns.
- Something scratched by hand onto a managed object is lost when Terraform makes a new one.
- Destroy order is the reverse of create order. A replacement is a new object; what was never in configuration does not carry over.
- An imported object may still show changes until configuration matches it.

**Scope notes.** `state rm` appears only as a *record*, so the player need not run it. Chapter 8 needs `import` blocks in the simulator; if they slip, ship the data-source ending alone rather than faking the import. The 412, 449 and 37 are story totals on record props; the final playable configuration is a small representative slice and must report its own true counts.

---

## 8. Continuity

| Clue | Planted | Paid off |
|---|---|---|
| Only trail starts at the cot; an unused mug | ch1 | ch7 (you are new); last scene (both mugs used) |
| `Still creating... [11y elapsed]`, `1 added` | ch1 | ch7 |
| Slate faces the east window | ch1 `ch1.nib.window` | ch7 (Nib turned it), ending (`end.idony.light`) |
| A light in the fog; "That's weather" | ch1 `far` | ch2 (beacon), ch3 (filed under weather), ch7 (Nib owns up), ch8 (Thole too) |
| `next/` will not open, module not installed | ch1 | ch7 (module found) |
| The log: 02:41, "counted twice", I.M. | ch1 | ch6 (destroy at 02:40; "I checked. Twice.") |
| A nail and no page at the ridge | ch1 | ch8 (back of the notice; Idony took it) |
| Nib's count of far lamps: None, One | ch1 | ch2 (Two), ending (lost count), final line |
| Clean sockets, lamps out far end first | ch1 | ch5 (destroy), ch6 (order) |
| "What it picked up won't come with it" | Any replacement plan | ch4 (the T), ch7 |
| Unmanaged beacon, lit last night | ch2 | ch8 (the rota) |
| "That's somebody not signing" | ch2 | ch8 (the vote); epilogue B (they sign) |
| "Somebody would still have to bring the oil" | ch2 | ch8 `ch8.companion.alive` |
| Sorrel's bench, "echo", two letters | ch2, ch3 tray | ch8 |
| Provider 1.4 does not look first | ch2 plate, two sheds | ch8 (town on top of town) |
| Crest 9 against 14 | ch3 vault, request 8,113 | ch7 (`ch7.thole.record`), ch8 (player's value) |
| Unscrewed nameplate | ch3 | Epilogue A |
| "I no longer instruct" | ch3 | ch4 ("It was a correction") |
| "Arrives without a past... without mains, allow patience" | ch4 catalogue | ch7 (light) |
| Order for 37, by name | ch4 | ch6 (37 removed), ch8 |
| Lamps marked Tamsin; the T | ch4 | ch8 lamps sector, ending |
| The Correction removes a name he does not hold | ch4 | ch5 (why the lock matters), ch7 (he owes a lamp), ch8 |
| "Can we go last?" | ch4 (`ch4.companion.book`) | ch5 (lock) |
| `449 to add` | ch5 prompt | ch7 (letter), ch8 (thirty-seven over) |
| Volume 2208 missing; a pressed flower | ch5 | ch7 (a book he never opened), ch8 (returned) |
| `caretaker@slate` | ch5 | ch7 (the slate's name, not yours) |
| "It wasn't you. You weren't there" | ch5 | ch7 |
| Thole wants the lock released | ch3 | ch5 end, ch7 end |
| Helmets on their pegs | ch6 | ch6 (she sent them home) |
| "Removed", not "destroyed" | ch6 | ch7 (letter), ch8 |
| Hand-built ladder survives | ch6 | ch8; credits |
| Nib is never in a plan | ch1 onwards | ch8 choice, both epilogues, credits |
| Someone sits at an open prompt | ch5 Ottoline | ch8 Thole; then the player answers |
| "Read by:" left blank | ch4 Correction card, ch7 | ch8 (request 8,113, then `ch8.review.thole`) |
| "Wait here" | ch6 | ch7 (`ch7.companion.minded`), ending |
| "Not entered on the inventory" | ch1 receipt | Epilogue A label; credits |

**Who knows what, and when.** Nib: that Idony worked at the slate that night, that you are new, that a light comes every night. Not: what the run was, who lights the lamp, that the town lives. Thole: that his apply came first. Not: that the town lives; he believes he drowned it. Ottoline: the figures. Not: whose hand. Rusk and Sorrel: nothing but what they saw. Idony: everything except whether you would come.

---

## 9. Revision 2 — changes for the developer

Answers docs/reviews/slice-story.md. Sections 5 and 6 are the full text; this section says what is **different from the build** and what must be wired. Boxes are separated by ` / `.

While this was being written, the working tree had already gained part of it: the `beacon` puzzle, the `far` light, held shots after each success, the socket shot on the main path, the pale sleeve, the label read from the coat, and the counted end card. Where the build had good lines I took them into section 5. What follows is only what is still missing or must change.

### 9.1 Chapter 1: exact replacement lines

| Id | New text |
|---|---|
| `ch1.companion.footprints` | Those are yours. From the bed. Only... from the bed. / Ash gets everywhere! Shall we look at the door? It's an excellent door. |
| `ch1.nib.far` | What? Where? / ...No. That's weather. Weather does that. |
| `ch1.nib.two` | Two bridges. That's a *road*, that is. |
| `ch1.nib.makers` | It's forgotten who builds bridges. *Providers*, the page calls them. / I say makers. It does say what would remind it. |
| `lore.ch1.log` | 02:41. Wind nil. Fog low. Lamps out along the ridge one at a time, far end first, like someone going round the house at bedtime. I have counted twice. I have never been so frightened of anything so tidy. I.M. |

- `ch1.nib.far` matters most: "weather" is answered in chapters 3, 7 and 8, and it is the one real lie Nib tells.
- `ch1.nib.two`: "that's two" belongs to the lamp count, which reaches two only in chapter 2.
- New lines (texts in section 5): `ch1.nib.log`, `ch1.nib.window`, `ch1.nib.loft_ok`, `ch1.nib.ridge_fail`, `ch1.nib.beacon_fail`.
- `system.js`, new: `sys.nib.apply_y`, `sys.nib.error_noline` (P2 and P3 of the Terraform review).

### 9.2 New and changed triggers

| Ch | Trigger | When | Do |
|---|---|---|---|
| 1 | `window` | slate taken and `desk` closed | bark `ch1.nib.window`; Nib looks at the east window for 2 s. Main path, must not be skipped |
| 1 | trail | the player walks in the outpost | draw the `footprints` prop only as far as the player has been (its end follows the furthest x reached). The prints are **the player's own**; before the first step the ash is unbroken. Offer `bed` once the player is 3 tiles from the cot |
| 1 | `far` | as built | drop the bell: the light makes no sound. It must be out before Nib faces it, and nothing in chapter 1 explains it |
| 1 | `log` | the log page closes | bark `ch1.nib.log` |
| 1 | nail | the ridge post | a small prop: a bare nail on the post beside the RIDGE-STEP dock, in frame when `ch1.nib.gap` plays |
| 1 | finale | the player sits | keep at least 2.5 s in which nothing answers before `ch1.companion.end` |
| 2 | `two` | after the far point blinks back | two beats of silence, `ch2.companion.two`, then `ch2.sorrel.told` |
| 4 | the Correction | `order` solved | 9.4 |
| 5 | `lock` | first lock error | `ch5.ottoline.lock`, then `ch5.companion.lock` |
| 5 | `admit` | finale, after `ch5.companion.sting` and 1.5 s of silence | Nib ahead, facing away; `ch5.companion.admit`; fade |
| 7 | `letter` | rect in the middle of the high road, after `road` | a paper slides from a tube; `ch7.ottoline.letter`, `ch7.companion.letter` |
| 7 | terrace | talk to `thole` | `ch7.thole.record` is now on the **main path**. A player who has read the trophy record hears `ch7.thole.knows` instead; both name the unread plan, the Weir and the lake |
| 7 | confession | `next` solved | the run `ch7.companion.next` to `ch7.companion.notyou`. During `ch7.companion.light`, a still of the outpost window with the far point in it (one shot, no caption). 2 s of nothing before `ch7.companion.sorry` |
| 8 | after the no | `ask` solved and its scene over | opens the spots `v2208`, `request`, `core-post`; until then they offer no prompt |
| 8 | sectors | each sector lights the first time | its line, once: `ch8.thole.water_ok`, `ch8.companion.spires_ok`, `ch8.rusk.names` + `ch8.thole.hook`, `ch8.ottoline.gate_ok`, `ch8.sorrel.crossing_ok`. If several light in one apply, queue them in that order as barks |
| 8 | review | approval prompt of the final apply, or a final plan that wants nothing | the readers in order: ottoline, rusk, sorrel, then data **or** import (by `ending`), then `ch8.review.thole`, or `ch8.review.red` if the plan destroys anything, and `ch8.companion.choice` if it has not been heard. Then the prompt takes input |
| 8 | the other four hundred | `ring` solved, everything read | `ch8.ottoline.rest`, then the finale |
| 8 | the lamp | the child, after `end.sorrel.keeper` | 5, "On the bridge": two key presses, silence, the outpost window, `ch8.child.lit`; only then Thole on the last plank |
| all | every remark | its puzzle solved, its scene over, or a newer plan | dropped, never said late (`Director.finishPuzzle`, `forget`, `overtaken`, `stale`) |
| 8 | bridge | last 16 tiles | the `end.*` scenes in the order of section 5; the player keeps control and may stand and listen, or walk |
| 8 | credits | after `epi.last.slate` | cards `credits.1` to `credits.5`, then `credits.last` in play view at the telescope. After epilogue A leave the echo off `credits.3` |

### 9.3 The big lamp (S8)
The build's `beacon` puzzle is right and stays. The end card counts bridges and lamps from the player's own world.

### 9.4 The Correction (chapter 4)
**Why.** Thole needs one act that costs the player something, and `for_each` gives it: his page has no such key. It is a real apply of a real page against the same state.

**When.** `order` solved for the first time. Order of events: `ch4.rusk.hook` → Rusk climbs → `ch4.rusk.tee` (a decal T on the lamp, stored against the lamp's **object id**) → 2 s → `ch4.thole.notice` → Tamsin's lamp gets the red ghost for 1.5 s, `ch4.companion.red` → event `correction` → the lamp goes out and its plates over the dock approach soften → `ch4.thole.done` → `ch4.companion.instruct` → `ch4.thole.instruct` → `ch4.rusk.gone` → quest "Put her lamp back.". The player is on the gallery (x < 106); if on the plates, the usual blink and checkpoint.

**Event.** Run his page in the `hall` workspace, then give the player's files back untouched:
```js
correction(s) {
  const w = s.ws.hall, mine = w.files, who = w.who
  w.files = Object.fromEntries(Object.entries(mine).filter(([f]) => !/\.tf(vars)?$/.test(f)))
  w.files['main.tf'] = THOLES_HALL   // for_each = { isolde = 4, maud = 3, orrin = 7 }
  w.who = 'thole@core'
  try { return w.run(APPLY) } finally { w.files = mine; w.who = who }
}
```
`THOLES_HALL` starts `# The factory hall, as recorded. - C.T.` and holds the provider block and one `reach_lamp.hall` with those three keys. Piet is recorded as retired; Tamsin is not recorded.

**Checked** by running it in the simulator after all 18 combinations of the tested solutions for `row`, `names` and `order`: his apply says `0 added, 0 changed, 1 destroyed`; the player's next plan says `1 to add`; applying again meets the goal; the new lamp has a new id. If the player used another resource name, his apply removes their lamps and stops at `SiteOccupied`, and one apply of the player's page still repairs it. Nothing can be blocked.

**After.** Show his output as a small brass *record* card, not in the player's terminal: `Operation: apply. Who: thole@core. Approved: automatically. Read by:` and a blank. Puzzle `again`: `order`'s goal holds once more after the event. Then `ch4.rusk.again_ok`, 4 s of nothing, `ch4.thole.pause`, `ch4.rusk.nail` (the new lamp has no T, because it has a new id; draw a fresh one), `ch4.companion.kettle`. He does not come back in this chapter. The event fires once per playthrough of the chapter; save the flag. `nobody_moved` is judged before the event and is not affected.

### 9.5 `next/` says less in chapter 1 (S7)
- `NEXT_PAGE` keeps only `purpose = "put it back"`. `coat` and `slate` become variables with defaults in `CARETAKER_MODULE`: `default = "ochre, too large"`, `default = "cracked"`. I ran this for chapter 7: `init` then `plan` gives `No changes`, and the state is as before.
- The module's opening comment becomes `lore.ch7.caretaker` (section 4), so the paper and the file agree.
- The opening's last shot stays as now built: `Apply complete!`, no count, pale sleeve (S4).

### 9.6 End cards, journal, toasts
- Cards for all eight chapters are in section 5. They fit the build's `tally` function; `{surface}` is the applied output, `{hall}` the lit lamps in the hall, `{standing}` every managed object in the saved worlds.
- Order: closing image → story card (section 5, End cards) → second page "In the journal" with the concept marks. Neither names a lesson on the first page.
- Toast on closing the slate: `The journal has new pages.` No list of concepts.
- Journal pages speak to "you", not as "I": *Resources*: "...Two labels give its address: the type, then a name you choose." *Init*: "...Run it again when any of those change." *Apply*: "Apply carries out a plan once you answer yes. ... Fix the cause and apply again; only what is missing is done." Same change in the other fifteen (`I state` → `you state`, `mine` → `yours`).

### 9.7 Story faults that are code only
S1, S2, S6, S10, S13 and S14 need no text. Please check them against the acceptance lines in the review; I have not tested the build.

### 9.8 What answers what

| Finding | Answer |
|---|---|
| S3 ridge gap | The page existed; a nail is left. Idony took it to find her way home: it is the back of the notice in `lore.ch8.board` |
| S5 prints, S7 overplanting | 9.1, 9.2, 9.5 |
| S4 sleeve, S8 lamp, S9 sockets and card, S11 label, S12 success lines, S15 bridge named too early | In the build already; the texts are kept in section 5 |
| Plan 1, who wrote the log | Idony, 02:41, one minute into her own destroy. Every word is true; "counted twice" is people, not lamps. Paid off by `lore.ch6.brass` and `ch6.companion.twice` |
| Plan 2, why eleven years, why now | With the mains gone the job ran on the light of one far lamp, a night at a time. Clues: the slate faces east (ch1), the light `far` (ch1), the beacon (ch2), "without mains, allow patience" (ch4), module text and Nib (ch7), the rota (ch8), Idony (ending) |
| Plan 3, eleven years of silence | No crossing: the lake went down the old river, between them and everyone. No name: they voted, thirty to seven, to light but not sign, because whatever is written down gets corrected. Sorrel reported it twice; Thole filed it under weather |
| Plan 4, twist 2 | Steps: ch1 evasion, ch4 catalogue, ch5 "It wasn't you... you weren't there", ch6 "wait here and mind the slate", ch7 the confession. Chapter 7 now turns on what Nib did and felt, which nobody can guess from a page |
| Plan 5, danger | The Correction in chapter 4; it also makes freeing the lock in chapter 5 frightening |
| Plan 6, crowded chapter 8 | The sum moves to ch7 (letter); Thole's confession to the ch7 main path; 2208 and request 8,113 open after the no; the vote and the rota wait at the notice board. Only the living town is left for the scene itself |
