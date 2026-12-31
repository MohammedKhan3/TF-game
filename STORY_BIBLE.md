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
| 61, dusk | Thole resumes the Correction without reading the plan. It says `~ crest = 14 -> 9`. It is approved automatically. The Weir drops, and the lake enters the mains. |
| 61, 02:10 | Caretaker **Idony Marsh** sees that every bridge is now a pipe pointing at Small Hours. She starts a separate job at the outpost: one new caretaker, for whoever must put this back. |
| 61, 02:31 | She removes Small Hours from state: 37 entries. Terraform forgets the town. The town does not notice. |
| 61, 02:40 | She runs destroy. 412 managed objects go, in reverse dependency order: lamps, bridges, mains, and the Weir last. With no mains to follow, the lake leaves by the old river. Idony crosses into Small Hours just before the last bridge goes. The town is safe, stranded, and on nobody's record. |
| 61, morning | Statekeeper **Ottoline Fenn** runs apply to bring it all back. The plan offers 449 to add, a town among them: houses without people. She can answer neither yes nor no. The prompt stays open, and so does the lock. |
| 61 to 72 | The outpost, on a trickle of power, prints `Still creating...` for eleven years. |
| 72 | `Apply complete! Resources: 1 added.` **You** open your eyes. |

### The central mystery
*Who destroyed the Farrow Reach, and why does no record of Small Hours exist?* The player examines three witnesses: **configuration** (what was wanted), **state** (what was remembered) and **reality** (what is there). Each tells the truth. Each has been mistaken for the whole truth.

**The arithmetic, visible to an attentive player from chapter 6:** 412 destroyed, 449 to add. Thirty-seven things are missing from the record and were never destroyed.

### Twists
1. **The Quiet was a destroy, run from your slate, and it was a rescue.** Storms leave rubble. This left clean sockets, emptied in dependency order (hinted ch1, exposed ch5, understood ch6).
2. **You have not lost your memory. You are new.** You were declared by Idony and created minutes before chapter 1. The `1 added` on the slate was you. There is no missing past to recover, and so no guilt; only a job, and the freedom to want something else (planted ch1, revealed ch7).
3. **Small Hours was forgotten, not lost.** Being absent from state saved it. Now the lock is off, Thole's faithful restoration would *add* a town where one already stands. The most hopeful line in the plan is the most dangerous (planted ch2, sprung ch8).

**The midpoint sting:** the player frees the lock in chapter 5, which is what lets Thole proceed.

---

## 3. Characters

**The Caretaker (you).** Hooded silhouette, oversized ochre coat, slate on a strap. Silent. Want: to know what you did. Arc: from suspect, to replacement, to author.

**Nib, companion.** A hovering survey lantern Idony built by hand from a kettle, a lens and spite. Never declared, never in any plan, and touchy about it. *Voice:* quick, precise, changes the subject when frightened. *Want:* to be counted. *Wound:* Idony said "wait here", and Nib did, for eleven years. *Secret:* Nib watched you being created, and doesn't know how to say so. *Arc:* from wanting a line in the plan to knowing who would notice without one. "I'm not a kettle. I have kettle *heritage*."

**Sorrel Vane, mast-warden of the Forest.** Sixties, unhurried, tunes signal masts by ear. *Voice:* short country sentences, never surprised. *Want:* one clear signal before the end. *Wound:* heard a beacon for years and decided it was wishful thinking. *Arc:* learns to trust the reading. "Trees don't lie. They do mumble."

**Bettany Rusk, factory forewoman.** Forties, enormous gloves, does three jobs because two people left. *Voice:* blunt, fast, affection disguised as complaint. *Want:* to make something that goes *to* someone. *Wound:* her sister Tamsin lived in Small Hours; she keeps making Tamsin's lamp. *Arc:* from numbering things to naming them. "Sit down before you fall on something I've just swept."

**Ottoline Fenn, Statekeeper.** Seventies, immaculate, ink to the elbow. She sits at an unanswered prompt. *Voice:* formal, exact, devastating when kind. *Want:* that nothing else be lost. *Wound:* she could not say yes to a town without its people. *Arc:* she says no, and is free. "I have not been idle. I have been *undecided*, with great discipline."

**Casimir Thole, Overseer, the antagonist.** Seventies, courteous, heard through speaking tubes until chapter 7. He believes the record is the truth because a lie on a bridge killed his brother. He is not cruel and often helps you; he needs the lock released. He has always known whose apply came first, and let Idony carry the blame. *Arc:* the man who never read the plan asks someone to check it. "I don't ask to be liked. I ask what is written."

**Idony Marsh, the previous Caretaker.** Marginalia first, person last. *Voice:* wry, practical, apologises by fixing things. *Want:* for someone to come who owes her nothing. *Wound:* she had thirty minutes and told no one. "If you're reading this, I'm sorry about the coat. It never did fit."

---

## 4. Chapters

### Ch1. Forgotten Outpost
- **Mood / look:** lonely, curious, first warmth. Blue slate dusk, one amber light. `#1b2433 #3d4f66 #e8a23d #f3e3c2`. Long horizontals, fine ash.
- **Problem:** the footbridge over the gorge is gone and the way-lamp with it. The outpost holds a page that describes a bridge, but nothing has acted on it.
- **Concepts and why:** *IaC* (the bridge survives as writing), *init* (the outpost has forgotten which maker understands the page), *resources, plan, apply* (see it in light before trusting your weight to it).
- **NPC:** Nib.
- **Environment:** footprints in the ash begin at the cot, and none lead to it; bridge sockets are empty and clean, with no rubble below; two mugs, one furred with age, one never used; a wall calendar stopped at year 61.
- **Hidden clue:** old scrollback on the slate, address lost under the crack: `Still creating... [11y elapsed]`, then `Apply complete! Resources: 1 added, 0 changed, 0 destroyed.` Beside it, a folder `next/` that will not open: its module is not installed.
- **Lore:**
  - *Outpost Log, last page:* "Wind nil. Fog low. Lamps out along the ridge one at a time, far end first, like someone going round the house at bedtime. I have never been so frightened of anything so tidy."
  - *Label in the coat:* "PROPERTY OF THE CARETAKER. Under it, in newer thread: *whoever that is by now.*"
  - *Receipt, kettle parts:* "One kettle, dented. One survey lens. Purpose of purchase: 'company'. Not entered on the inventory. Nobody needs to know I've started talking to it."
- **Revelation:** nothing fell here. It was *removed*.
- **Completion:** the bridge assembles plank by plank, the lamp catches, and far lamps fail to answer.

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
- **Hidden clue:** an unshipped order for Small Hours, 37 pieces, itemised by name.
- **Lore:**
  - *Shift notice:* "Following the departure of Worker 3, Worker 4 is now Worker 3. Worker 4's wife has asked us to stop writing to her."
  - *Catalogue, page 40, ATTENDANT:* "Raised to order. Steady hands, sound judgement, arrives without a past. Discontinued: customers kept apologising to them."
  - *Tamsin to Bettany:* "You'd like it here. Everybody's awake at the wrong time and nobody minds. Send a lamp. Not a number eleven. *Mine.*"
- **Revelation:** Small Hours was 37 particular things, and the record had only ever held a quantity.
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
  - *Etched destroy record:* "Lamps. Bridges. Mains. Weir. `Destroy complete! Resources: 412 destroyed.` Whoever cut this into brass added: 'Nobody was standing on any of it. I checked. Twice.'"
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
- **Hidden clue:** `modules/caretaker/`. Its inputs are `coat`, `slate` and `purpose`. There is no input for memory. With it installed, the slate's `next/` folder opens: `reach_caretaker.next`.
- **Lore:**
  - *Description, modules/caretaker:* "One caretaker. Don't give them my reasons; they'll spend their life being loyal to them. Give them a slate and somewhere to walk."
  - *Correction record, year 61, dusk:* "`~ crest = 14 -> 9`. Who: thole@core. Approved: automatically. Read by:" The rest is blank.
  - *Mason's note:* "They asked why all four towers have the crack. Because the drawing has the crack. Mend the drawing."
- **Revelation:** Thole knows Idony's face, and you are not her. You are what was added.
- **Completion:** four towers rise from one drawing and the high road locks across. Thole is already gone. The lock is free, and he has a plan to run.

### Ch8. Final Infrastructure Core
- **Mood / look:** vast, quiet, then dawn. `#0a0f1e #26456e #ffd38a #ffffff`. A dark ring of sockets above the fog. Palettes of earlier chapters return as each system lights.
- **Problem:** Thole waits at the prompt with the old record: 449 to add, crest 9, version 1.4. It would lay a second Small Hours over the first and hold back the lake with a wall already proven too low. Then the page is blank, and yours.
- **Concepts and why:** *everything*: provider version, crest as a variable, towers from a module, lamps by name, mains before gates, a stated output, and Small Hours included without being created.
- **NPC:** all.
- **Environment:** every speaking tube ends at one chair; a wall of 412 dark sockets and a bare patch for 37; on the desk, request 8,113, opened at last; through the window, a beacon.
- **Hidden clue, resolved:** a data lookup for `small_hours` returns a town. The bench in the Forest faced it all along.
- **Lore:**
  - *Volume 2208, returned:* "Everything in 2207, less 37 entries. Destroyed: nothing. In the margin: 'It can't take what it doesn't know. Forgive me, all of you. I'm making you nobody.'"
  - *Small Hours notice board:* "Beacon rota, year 11. If your night is foggy, light it anyway. *Especially* then. Biscuits in the tin."
  - *Founders' first page:* "We write it down so that anyone may read it, and anyone may tell us we are wrong."
- **Revelation:** Small Hours is alive.
- **Completion:** the final apply runs in dependency order across the whole Reach, seen from the high road, ending at one bridge into the fog.

**The final choice (one decision, two epilogues).** Both are correct and are detected from the player's configuration:
- **Write them in:** a `resource` for the town plus an `import` block. It joins the record: looked after, and within reach of the next mistake.
- **Know them:** a `data` source. The bridge can find the town, and nothing written here can alter or destroy it.

If the player instead declares the town with no import, provider 2.x refuses: the site is occupied. No harm is done, and Nib needs a moment.

---

## 5. Dialogue script

Format: `id` | speaker | trigger | lines. A slash separates dialogue boxes. System lines rotate and must not repeat back to back.

### Opening cinematic
- `cine.open.1` | Caption | Lit terraces at night, seen from far off | The Farrow Reach was written down before it was built.
- `cine.open.2` | Caption | A page of text; a bridge grows from it in light | Every bridge. Every lamp. Every gate.
- `cine.open.3` | Caption | Lamps go out one by one, far end first | Then, one night, it went quiet.
- `cine.open.4` | Caption | Clean empty sockets, fog rising, no rubble | People said it was a storm.
- `cine.open.5` | Caption | One dim window; a cursor blinking in the dark | People were not there to see it.
- `cine.open.6` | Caption | The cursor stops. A hand moves on a cot | Eleven years later, something finished.

### System reactions, any chapter
- `sys.nib.plan_create` | Nib | Plan with creates | Look at that. It isn't there so beautifully. / Ghost first, bridge second. I like the manners.
- `sys.nib.plan_change` | Nib | Plan with updates | Same thing, different shape. We should all be so lucky.
- `sys.nib.plan_destroy` | Nib | Plan with destroys | Red. I don't love red. Are we standing on any of it? / Something's leaving. Make sure it's something you meant.
- `sys.nib.plan_replace` | Nib | Plan with a replacement | Gone, then back. It won't be the same one, you know. / Whatever it picked up along the way won't come with it.
- `sys.nib.plan_none` | Nib | Plan with no changes | Nothing to do. The page and the world agree. Savour it.
- `sys.nib.plan_nib` | Nib | Fifth plan, once | Five plans and I'm not in any of them. Not even a squiggle.
- `sys.nib.apply_ok` | Nib | Apply succeeds | Oh, that's solid. That's properly solid. / I felt that in my handle. / You wrote that. You wrote that and now it's *there*.
- `sys.nib.apply_partial` | Nib | Apply fails midway | Some of it stuck. It'll remember which. So should we.
- `sys.nib.apply_no` | Nib | Player declines apply | No is a perfectly good answer. Took someone I know years.
- `sys.nib.validate_fail` | Nib | Validate or parse error | It's not cross. It's telling you which line. / Something in there doesn't mean what you meant. / Idony used to swear at this bit. Creatively.
- `sys.nib.validate_ok` | Nib | Validate succeeds | It reads. Whether it's wise is another matter.
- `sys.nib.locked` | Nib | Lock error | Someone's got the pen. We wait, or we go and find them.
- `sys.nib.fall` | Nib | Player falls and returns | We'll call that a survey. / The bottom's still there, then. Good to know.
- `sys.nib.idle` | Nib | Idle for 60 seconds | Take your time. I've had practice.

### Ch1. Forgotten Outpost
- `ch1.companion.wake` | Nib | Player stands | You're up. Good. That's good. You're very... up. / Don't talk if you don't want to. I'll cover for us both.
- `ch1.companion.name` | Nib | First steps | I'm Nib. Survey lantern. Not a kettle, whatever you're thinking.
- `ch1.companion.coat` | Nib | Coat picked up | That was the Caretaker's. So I suppose... well. It's cold out.
- `ch1.companion.footprints` | Nib | Footprints inspected | Ash gets everywhere. Shall we look at the door? It's an excellent door.
- `ch1.companion.scrollback` | Nib | Old scrollback read | "One added." I've had a look round for it. / Couldn't tell you what it was. Anyway! Bridge.
- `ch1.companion.gorge` | Nib | Reaches the gorge | There was a bridge here. There's still a *page* about a bridge.
- `ch1.companion.sockets` | Nib | Sockets inspected | Not a splinter. Tidy sort of storm, wasn't it.
- `ch1.companion.init` | Nib | Init succeeds | Hear that? The outpost's remembered who it knows.
- `ch1.companion.first_plan` | Nib | First plan hologram | Don't step on it! It's only what you've *said* so far.
- `ch1.companion.short` | Nib | Applied bridge does not reach | A very fine half of a bridge. The page doesn't mind being changed.
- `ch1.companion.bridge` | Nib | Bridge reaches | Eleven years I've looked at that gap. / I'm fine. It's condensation.
- `ch1.companion.end` | Nib | Way-lamp lit, chapter end | The others used to light back, all down the ridge. / Let's go and ask them why not.

### Ch2. Provider's Forest
- `ch2.sorrel.meet` | Sorrel | First approach | That's the Caretaker's coat. / Only ever saw it on the ridge, mind. Never the face.
- `ch2.companion.deflect` | Nib | After meet | Lots of people have coats!
- `ch2.sorrel.masts` | Sorrel | Asked about the masts | They're not dead. Nobody's told them who's speaking.
- `ch2.sorrel.maker` | Sorrel | Signal provider missing | Your bridge-maker's grand with bridges. Wouldn't know a signal if it bit.
- `ch2.companion.hum` | Nib | Validation error here | That mast is humming a semitone of pure disagreement.
- `ch2.sorrel.version` | Sorrel | Version carving inspected | One-point-four built my shed. On my other shed.
- `ch2.sorrel.bench` | Sorrel | Bench inspected | Good spot for not looking at anything in particular.
- `ch2.companion.data` | Nib | Data source read | We didn't make that. We only asked. And it *answered*.
- `ch2.sorrel.beacon` | Sorrel | Relay aimed at the beacon | Say that again. Lit when? / Nine years I've had that down as an echo.
- `ch2.companion.auto` | Nib | After beacon | Could be automatic. Things can be automatic. / Somebody would still have to bring the oil.
- `ch2.sorrel.end` | Sorrel | Chapter end | Road east goes by the Vault. Wipe your feet. He notices.

### Ch3. Variable Vault
- `ch3.thole.greet` | Thole | Enters the vault | Good evening. You are standing on the inlay. / Casimir Thole. I keep the Core. What's left of it.
- `ch3.companion.tube` | Nib | After greeting | He's talking to us through plumbing. Be polite to the plumbing.
- `ch3.thole.storm` | Thole | Storm plaque inspected | A storm, yes. One says "a storm". It saves everyone time.
- `ch3.thole.default` | Thole | A default is used | You said nothing, so the vault assumed. Most people prefer it.
- `ch3.companion.default` | Nib | After default | Assumed. For a whole town. From a *cupboard*.
- `ch3.thole.badtype` | Thole | Wrong-typed value | It asked how high. You have told it a word.
- `ch3.companion.local` | Nib | A local is reused | Worked out once, used three times. That's nearly rest.
- `ch3.companion.plate` | Nib | Missing nameplate inspected | Four screw holes. Someone took a town off the wall.
- `ch3.thole.plate` | Thole | After plate | That dial served Small Hours. I found I could not walk past it.
- `ch3.companion.nine` | Nib | Weir entry read | Nine, in brass. Fourteen, in pencil. Guess who won.
- `ch3.thole.output` | Thole | Door output accepted | Clearly stated. You'd be surprised how rarely that happens.
- `ch3.thole.end` | Thole | Chapter end | The archive has been locked a long while. I should like it opened. / I ask, you understand. I no longer instruct.

### Ch4. Broken Blueprint Factory
- `ch4.rusk.meet` | Rusk | First approach | Mind the belt. Mind the other belt. Who are you, and can you lift?
- `ch4.companion.meet` | Nib | After meet | We're here about the lamps.
- `ch4.rusk.lamps` | Rusk | After Nib | It's always about the lamps.
- `ch4.rusk.row` | Rusk | Lamp row inspected | One to eight. Number three's cracked, so pull three. Simple!
- `ch4.rusk.shift` | Rusk | Count shift applied | Now four thinks it's three, and the last one's in the bin. / There was nothing *wrong* with the last one.
- `ch4.companion.shift` | Nib | After shift | Nobody moved, and everyone's somebody else. I hate it.
- `ch4.rusk.names` | Rusk | Lockers inspected | Tried numbers for people too. Got two resignations and a poem.
- `ch4.rusk.foreach` | Rusk | Named lamps planned | You've put their names on. / No. Good. Dust. It's a factory, there's dust.
- `ch4.rusk.tamsin` | Rusk | Tamsin shelf inspected | My sister's. She was in Small Hours. I keep getting the hinge wrong.
- `ch4.companion.tamsin` | Nib | After Tamsin | There are forty of them, Bettany.
- `ch4.rusk.hinge` | Rusk | After forty | I *said* I keep getting it wrong.
- `ch4.rusk.order` | Rusk | Order for 37 found | Thirty-seven, all by name. The system wouldn't take names.
- `ch4.rusk.hook` | Rusk | Lamps reach their hooks | Take the cracked one out now. Go on. / ...Everybody else stayed put. Well, look at that.
- `ch4.rusk.end` | Rusk | Chapter end | If you're off to the archive, take a cushion. She doesn't get up.

### Ch5. Statekeeper's Library
- `ch5.ottoline.meet` | Ottoline | First approach | Quietly, please. I am in the middle of something.
- `ch5.companion.meet` | Nib | After meet | How long have you been in the middle of it?
- `ch5.ottoline.year` | Ottoline | After Nib | What year have you got?
- `ch5.ottoline.lock` | Ottoline | Lock error appears | Yes, that is me. One writer at a time. I have not finished.
- `ch5.ottoline.state` | Ottoline | Shelves inspected | This is not the Reach. It is what was *remembered* of it. / Visitors confuse the two. So did we.
- `ch5.ottoline.stairs` | Ottoline | Stair drift planned | The book says that stair is lower. The book has never climbed it.
- `ch5.companion.stairs` | Nib | Plan would lower the stair | It wants to fix it. That's the trouble. It really wants to help.
- `ch5.ottoline.dropped` | Ottoline | Player applied the revert | Correct, and unusable. I've known men like that. Try again.
- `ch5.ottoline.agree` | Ottoline | Config matches reality | You changed the *page*. / In sixty years I never saw that done without a form.
- `ch5.ottoline.gap` | Ottoline | Empty 2208 slot inspected | One volume was never returned. I have drafted some very firm letters.
- `ch5.ottoline.prompt` | Ottoline | Her screen inspected | It offers me a town. Roofs, wells, thirty-seven fine things. / It does not say who would be in it.
- `ch5.ottoline.no` | Ottoline | She answers the prompt | I thought "no" would mean I'd let them go. / It only means "not like this". Eleven years. How silly.
- `ch5.ottoline.forced` | Ottoline | Player used force-unlock | You took the pen out of my hand. / You were within your rights. Do not make a habit of it.
- `ch5.ottoline.who` | Ottoline | Volume 2209 opens | Destroy. Complete. No storm at all, then. / caretaker@slate. My dear... what is that you're carrying?
- `ch5.companion.who` | Nib | After reveal | It's the *slate's* name. It says that for anyone. / It'd say it for anyone.
- `ch5.thole.end` | Thole | Chapter end, by tube | The lock is off. Thank you. I mean that more than you'll like.

### Ch6. Dependency Mines
- `ch6.rusk.meet` | Rusk | First approach | Don't look at me like that. Lamps need ore, and ore's down here.
- `ch6.rusk.slate` | Rusk | After meet | Ottoline wrote to me. She says it was your slate. / I'm holding a very large spanner. I'd like you to say something.
- `ch6.companion.defend` | Nib | After slate | They don't talk. They build. So let them build, and *then* hit them.
- `ch6.rusk.flood` | Rusk | Lift rises into water | Lift's fine! Shaft's full of lake! Nobody told the lift!
- `ch6.companion.edge` | Nib | Explicit dependency drawn | They never touch, and one still can't start without the other. / I'm not going to say anything about that.
- `ch6.rusk.order` | Rusk | Empty sockets inspected | Lamps first. Then lifts. Then mains. That's not breakage. / That's how I'd do it. If I was being *careful*.
- `ch6.companion.ladder` | Nib | Hand-built ladder inspected | Still here. Nobody wrote it down, so nobody took it. / Unlisted. Like some lanterns.
- `ch6.companion.cut` | Nib | Dry high-water line inspected | The water came to here. Then there wasn't any more *here*.
- `ch6.rusk.removed` | Rusk | 37 removed record found | Thirty-seven removed. That's Small Hours. That's all of it. / Nine minutes before the rest. She did them *first*.
- `ch6.companion.word` | Nib | After removed | It says "removed". The others say "destroyed". / I only mention it. I'm fussy about words.
- `ch6.rusk.destroy` | Rusk | Scaffold destroy completes | Top to bottom, and we're still standing. Lovely manners.
- `ch6.companion.confess` | Nib | Lift ascending | I knew Idony. She told me to wait, so I waited. / There's another thing. I'll tell you at the top. / ...I'll tell you near the top.
- `ch6.rusk.end` | Rusk | Chapter end | I'm still angry. I've just run out of people to aim it at.

### Ch7. Module Citadel
- `ch7.thole.welcome` | Thole | Enters, by tube | You'll find it easy to navigate. Every wing is the same wing.
- `ch7.companion.wings` | Nib | Second tower | We've been here. No, we haven't. I miss the mine.
- `ch7.thole.crack` | Thole | Cracks inspected | Four towers, copied by hand. Four sets of mistakes. Mine.
- `ch7.companion.module` | Nib | Module called twice | One drawing, and you just keep *asking* it. Cheeky.
- `ch7.companion.fixed` | Nib | Module corrected | Mend it once and it's mended everywhere. Somebody tell people.
- `ch7.thole.face` | Thole | Meets the player in person | At last. Idony, I owe you... / No. Forgive me. You're not her. You are nothing like her.
- `ch7.companion.next` | Nib | `next/` opens | It said "one added". I told you I couldn't find it. / I'd found it. It was you, sitting on a cot, looking at your hands.
- `ch7.companion.new` | Nib | After next | You didn't forget anything. There wasn't anything yet. / First thing you ever saw was me. I've felt bad about it since.
- `ch7.companion.notyou` | Nib | After new | So it wasn't you. Whatever she did, you were still being made.
- `ch7.thole.record` | Thole | Correction record read | I resumed it at dusk. I had a dinner. I did not read the plan. / Fourteen to nine. One line. It was *right there*.
- `ch7.thole.blame` | Thole | After record | They said "storm", and I let them. Then "Idony", and I let them.
- `ch7.thole.resolve` | Thole | Chapter end | The old record is complete. I can put back every stone of it. / I can give them back their town. Don't stop me doing one good thing.
- `ch7.companion.end` | Nib | After Thole leaves | He's going to put it *all* back. Why does that frighten me?

### Ch8. Final Infrastructure Core
- `ch8.thole.prompt` | Thole | Player reaches him | Four hundred and forty-nine to add. And there they are. Small Hours. / I read it this time. All of it. It's beautiful.
- `ch8.ottoline.sum` | Ottoline | After prompt | Casimir. Four hundred and twelve were destroyed. I shelved it myself. / You are thirty-seven over.
- `ch8.sorrel.beacon` | Sorrel | Town lookup succeeds | That's my echo. That's my echo's *address*.
- `ch8.companion.alive` | Nib | After beacon | She didn't destroy them. She made it *forget* them. / You can't knock down what you don't know about.
- `ch8.rusk.alive` | Rusk | After alive | Tamsin's been over there eleven years with no lamp? / I'll kill her. Build the bridge.
- `ch8.thole.no` | Thole | He cancels | It would have built the town on top of the town. / No. There. My brother would have liked that word.
- `ch8.thole.chair` | Thole | Blank page begins | It ought to be somebody who never signed anything. Sit, please.
- `ch8.ottoline.crest` | Ottoline | Crest set too low | Nine is what we wrote. It was never what we needed.
- `ch8.companion.occupied` | Nib | Town declared without import | "Site occupied." By *people*. I need to sit down. I can't sit down.
- `ch8.rusk.names` | Rusk | Lamps keyed by name | Every one of them. Spelled right, too.
- `ch8.companion.choice` | Nib | Player considers the town | Put them in the book, and we can look after them. And lose them. / Or just know they're there. It's how you've always done me.
- `ch8.thole.review` | Thole | Final plan shown | Before you answer it, would someone read this with me? Aloud?
- `ch8.companion.yes` | Nib | Final approval prompt | Go on, then. It's only a word.

### Ending cinematic
- `cine.end.1` | Caption | The Weir rises, crest high; the lake begins to gather | First the wall, at the height it needed to be.
- `cine.end.2` | Caption | Mains fill, gates turn, towers light | Then everything that had been waiting on it.
- `cine.end.3` | Caption | Lamps answer one another down the ridge to the outpost | The far lamps lit back.
- `cine.end.4` | Caption | One bridge extends into the fog, plank by plank | And one bridge went where no record said to go.
- `cine.end.5` | Caption | The fog thins. A town with every window lit | It was three in the morning. Everybody was up.
- `end.idony.meet` | Idony | She meets the player on the bridge | You took your time. / No, I mean it. I hoped you would.
- `end.idony.coat` | Idony | After meet | It doesn't fit you either. Good. Get your own.
- `end.nib.idony` | Nib | Nib sees Idony | You said "wait here".
- `end.idony.nib` | Idony | After Nib | I did. I was wrong about how long, and I thought about it every night.
- `end.rusk.tamsin` | Rusk | Tamsin at the rail | Your hinge is wrong. I've brought forty more.

### Epilogue A: Write them in (import)
- `epi.import.ottoline` | Ottoline | The import plan | It wants to alter the town to suit the page. We altered the page.
- `epi.import.thole` | Thole | He files request 8,113 | Amended. I have read it twice, and so has somebody else.
- `epi.import.nib` | Nib | Final plan, no changes | No changes. All of them in the book, and not a door moved. / I had a look for me. Still not there. Rusk's knitted me a label.
- `epi.import.caption` | Caption | A new name-plate is screwed to the vault wall | Small Hours, written down, by people who had been to look.

### Epilogue B: Know them (data)
- `epi.data.ottoline` | Ottoline | The lookup, read nightly | I ask after them each evening. They answer. I don't file it.
- `epi.data.thole` | Thole | He leaves the bare patch bare | There ought to be something we can't correct. I find I can bear it.
- `epi.data.nib` | Nib | Final plan, no changes | No changes. It knows they're there, and it'll leave them be. / That's the nicest thing a page has ever said about anyone like me.
- `epi.data.caption` | Caption | The beacon and the relay blink, turn about | Small Hours stayed off the record, and on the map.

### Last scene, both endings
- `epi.last.idony` | Idony | On the outpost step, two used mugs | I only ever wrote you down as "next". You'll want a name.
- `epi.last.nib` | Nib | After Idony | No rush. It isn't a name yet. It's a direction.
- `epi.last.slate` | Caption | An empty file on the slate; the cursor waits | main.tf

---

## 6. Hints (in character, three tiers)

Offered only when asked for, or after repeated failure. Tier 1 points at the world, tier 2 at the idea, tier 3 at the place to look.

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
| `signal_relay` | `bearing`, `power` | ch2 |
| `data.signal_beacon` | query `region`; reads `bearing`, `last_lit`, `managed_by` | ch2 |
| `reach_cistern`, `reach_lift` | `level`; `height`, `shaft` | ch3, ch6 |
| `reach_stair` | `rise` | ch5 |
| `reach_pump`, `reach_scaffold` | `shaft`, `rate`; `rests_on` | ch6 |
| `reach_tower`, `reach_gate` | `height`, `banner`; `opens_to` | ch7 |
| `reach_weir`, `reach_main` | `crest`; `source_id` | ch8 |
| `reach_settlement` (resource and data) | `name`, `site`; reads `households`, `bearing` | ch8 |
| `reach_caretaker` | `coat`, `slate`, `purpose` | ch7, read-only |

**Facts the fiction relies on, for the Terraform Judge**
- An apply that is waiting for approval holds the state lock. Answering anything but `yes` cancels it and releases the lock.
- `state rm` makes Terraform forget objects without destroying them. A later destroy cannot see them.
- If configuration still declares a forgotten object, the next plan proposes to *create* it. Terraform does not know one already exists; whether creation fails or duplicates is up to the provider. Hence 1.4 against 2.x.
- Refresh notices drift only on managed objects, and a normal apply moves them back towards configuration. That is the whole tragedy of the Weir.
- Destroy order is the reverse of create order. A replacement is a new object; what was never in configuration does not carry over.
- An imported object may still show changes until configuration matches it.

**Scope notes.** `state rm` appears only as a *record*, so the player need not run it. Chapter 8 needs `import` blocks in the simulator; if they slip, ship the data-source ending alone rather than faking the import. The 412, 449 and 37 are story totals on record props; the final playable configuration is a small representative slice and must report its own true counts.

---

## 8. Continuity

| Clue | Planted | Paid off |
|---|---|---|
| Footprints begin at the cot; an unused mug | ch1 | ch7 (you are new); epilogue (both mugs used) |
| `Still creating... [11y elapsed]`, `1 added` | ch1 | ch7 |
| `next/` will not open, module not installed | ch1 | ch7 (module found) |
| "Attendant: arrives without a past" | ch4 catalogue | ch7 |
| "What it picked up won't come with it" | Any replacement plan | ch7 |
| Clean sockets, lamps out far end first | ch1 | ch5 (destroy), ch6 (order) |
| Bridges carry water mains | ch6 pipe note, cut pipe | ch6 (firebreak), ending |
| Unmanaged beacon, lit last night | ch2 | ch8 (Small Hours' rota) |
| Sorrel's bench and "echo" | ch2 | ch8 |
| Provider 1.4 does not look first | ch2 plate, two sheds | ch8 (town on top of town) |
| Crest 9 against 14 | ch3 vault, request 8,113 | ch7 (Correction record), ch8 (player's value) |
| Unscrewed nameplate | ch3 | Epilogue A |
| Order for 37, by name | ch4 | ch6 (37 removed), ch8 |
| Lamps marked Tamsin | ch4 | Ending |
| `449 to add` | ch5 prompt | ch8 (thirty-seven over) |
| Volume 2208 missing | ch5 | ch8 (returned) |
| `caretaker@slate` | ch5 | ch7 (the slate's name, not yours) |
| Thole wants the lock released | ch3 | ch5 end, ch7 end |
| "Removed", not "destroyed" | ch6 | ch8 |
| Hand-built ladder survives | ch6 | ch8 (unmanaged means untouched) |
| Nib is never in a plan | ch1 onwards | ch8 choice, both epilogues |
| Someone sits at an open prompt | ch5 Ottoline | ch8 Thole; then the player answers |
| "Read by:" left blank | ch7 | ch8 (`ch8.thole.review`) |
