# Game design

Normative together with this document, and already tested in Node:

| File | What it holds |
|---|---|
| `src/content/provider.js` | `createRegistry(lockText)`: the providers `farrow/reach` (1.4.0, 2.0.0, 2.1.0) and `vane/signal` (1.2.0, 1.3.0) with their world rules |
| `src/content/configs/chNN.js` | per chapter: sites, seeds, workspaces (starting HCL), history, fragments, events, puzzles (goal, solutions, mistakes) |
| `src/content/configs/index.js` | `openChapter(id, saved?)`, `saveChapter(session)` |
| `src/content/configs/geometry.js` | attributes to tiles (`shapes`, `collide`), goal helpers, `peek` |
| `src/content/configs/layouts.js` | level geometry and every placed thing (`spots`) |
| `tests/unit/puzzles.test.mjs`, `tests/unit/layouts.test.mjs` | proofs; see 3.0 |

If this text and those files disagree, the files win. Tiles are 32 px, y points down, positions of people and things are the tile **above** the ground line named by `y` (feet at `y * 32`).

---

## 1. What the player does and why it is fun

**Fantasy.** You are the only person awake in a place that was tidied away. You read what someone wrote, change a line, and the hillside obeys. You never cast anything: you *state* something, look at its ghost, and decide.

### Loops
| Loop | Beats |
|---|---|
| **30 seconds** | Run, jump, ride one toy. See an odd thing. Nib leans towards it. Touch it: one line of talk or a page. |
| **5 minutes** | An obstacle with visible sockets → measure it → open the slate → edit → `plan` (ghost in the world) → adjust → `apply`, `yes` → watch it build in dependency order → cross it with your own feet. |
| **Chapter (10 to 15 min)** | Arrive, meet someone, learn the toy (60 s, no code) → puzzle 1 *discover* → puzzle 2 *experiment, understand* → secret or detour → puzzle 3 *apply an older idea in a harder place* → revelation → short set piece. |
| **Game (about 2 h)** | Each chapter answers one question and spoils the previous answer. |

### Fun with the Terraform removed
- **Movement** is quick and forgiving: coyote time 0.10 s, jump buffer 0.13 s, variable height, automatic step-up of half a tile. Falling costs under a second.
- **One toy per chapter**, usable from its first minute and never explained in text:

| Ch | Toy | Rule in one line | Also used for |
|---|---|---|---|
| 1 | Coat-sail | Hold jump inside rising ash and the coat fills: up at 330 px/s | the watch-post, the lookout |
| 2 | Spores and nests | Awake spores fling you 4, 6 or 9 tiles; mast nests sway on the beat | speed, the hollow |
| 3 | Pontoons | The water you set carries a pontoon; you can swim and dive | every basin; the dome |
| 4 | Belts and the hoist | Belts add 70 px/s; the hoist tray passes only over an empty hook | shortcuts, dodging stampers |
| 5 | Trading shelves | Two sets of shelves swap places on every jump | the balcony |
| 6 | Counterweight buckets | Your bucket sinks, its twin rises; the lift stops at any landing within its travel | the cache |
| 7 | Echo levers | A lever pulled in one wing moves the same slab in all four | shortcuts between wings |
| 8 | Light-rails | Ride any lit dependency cable; the direction is the direction of creation | the whole ring |

- **Secrets**: per chapter three lore pieces (one in a hidden room). Seven hidden rooms open only to a page that is *odd but valid*: a bridge that is too long, a mast that is too loud, a lift that is too tall.
- **Company**: Nib looks at interesting things before you do, and hides behind you when red ghosts appear.

---

## 2. Visual language

### 2.1 Identity
Silhouette first, light second, detail last. Everything readable is a dark shape against a lighter layer or a lit edge against a dark one. Only three things glow: **lamps**, **the slate**, **Terraform's intentions** (ghosts). If a thing glows, it can be used or it is about to change.

Structures made by Terraform have straight edges, brass sockets and no wear. Things made by hand are crooked, mended and warm. This is how a player learns "unmanaged" long before the word.

### 2.2 Layers and palettes
Back to front: sky gradient + orb, **far** (parallax 0.08 to 0.18), **mid** (0.34), **near** (0.55), world (1.0), weather in front, darkness mask with lights, holograms *above* the mask, UI.

| Ch | Palette (dark → accent) | Far | Mid | Near | World dressing | Weather |
|---|---|---|---|---|---|---|
| 1 | `#1b2433 #3d4f66 #e8a23d #f3e3c2` | terraces with unlit lamp posts | empty bridge sockets in cliffs | leaning survey posts | ash drifts, footprints, telegraph wire, cot, mugs, calendar | ash |
| 2 | `#0f2a2a #2f6f5e #9fd8b4 #f2c14e` | fog sea, one blinking point | masts bent the same way | branches out of focus | wire nests, ceramic insulators, carved trunks, bench | spores, pulse on the beat |
| 3 | `#2a1b3d #6b4e9b #d9b44a #efe6d2` | colonnade, mirrored about the centre | giant dials with nameplates | hanging chains | inlay floor, tubes, trays of requests, brass gauges | dust |
| 4 | `#2b1a14 #a8432f #f08a3c #d8d2c4` | furnaces behind windows | moving belts of parts | swinging hooks | stampers, posters, lockers, bins | embers |
| 5 | `#14171f #394b59 #c9d6df #b5533c` | endless shelves | stopped clocks | ladders on rails | frost edges, books, one red seal | dust that does **not** move until the lock is free |
| 6 | `#0c0a0d #4a3426 #c97b2a #5fd0c5` | black with rare lamps | cable runs | pit props | helmets, pipes, crates, high-water line | motes; rain below y 60 |
| 7 | `#e9e4da #9aa5b1 #2d3e50 #c1121f` | the same tower, repeated | the same tower, repeated | banners | cracks, corridor plans, portraits, trophy case | petals of torn banner |
| 8 | `#0a0f1e #26456e #ffd38a #ffffff` | the drained lake and the Weir | the ring of 412 sockets | cables | each lit sector brings back its chapter's palette within 12 tiles | snow → none at dawn |

### 2.3 The grammar of change
Colour is never the only signal: each action has its own **line, fill pattern, motion and glyph**.

| Action | Ghost | Line | Pattern | Motion | Glyph tag |
|---|---|---|---|---|---|
| create | teal `#5fe0d0`, 35 % fill | dashed 6-4 | sparse dots | breathes, 0.5 Hz | `+` |
| update | amber `#ffc14d` outline of the **new** shape over the solid old one | solid 2 px, arrow old → new | none | arrow slides from old edge to new edge | `~ 4 → 12` |
| destroy | red `#ff5a4d` tint over the real object | solid, broken corners | diagonal hatching | edges flake downwards | `-` |
| replace | red hatching and teal outline alternate, 1 s each | double | hatching / dots | alternation | `-/+` |
| read (data) | thin white bracket around the **unmanaged** thing | corners only | none | one scan line | `<=` |
| no change | nothing in the world; a soft tick sound | | | | `=` |
| unknown until apply | value drawn as `?` on the tag | | | | `(known after apply)` |

- Tags show the address (`reach_bridge.gorge`) in monospace, scale with zoom, never overlap (push upwards).
- Ghosts come from `shapes[type](planned attributes)`: the *same function* that builds collision. They are never solid. Nib says so once.
- A plan stays visible in the world after the slate closes, until the page changes, the world changes, or 60 s pass.
- **Ruler.** Every plan ghost with a length or height shows tile ticks. Sites have engraved survey marks, so ghost ticks and world marks can be compared by eye.

### 2.4 Apply
Steps play in order of `wave`; steps in a wave start 120 ms apart and overlap. Real `duration` is shown in text; animation takes 0.6 to 1.4 s each, whole apply at most 9 s (compress, never skip; hold jump to double the speed).

| Type | Create | Destroy |
|---|---|---|
| bridge | planks unroll from the socket, one tick each, rope last | planks lift off from the **far** end |
| lamp | hook, glass, spark, light spreads; moss plates harden outwards | light shrinks to a point; plates soften over 0.5 s while blinking |
| mast | rises, hums its tone, spores inflate | sighs, spores go limp |
| cistern | water climbs at 3 tiles/s and carries the pontoon | drains |
| stair | steps slide out of the wall from the bottom | slide back from the top |
| pump, main | wheel turns; light runs along the pipe | reverse |
| lift | cage lowers on its cable; cable pulls taut | cable slackens first |
| scaffold | poles click upwards | folds, crown first |
| tower | courses of stone stack; sand mortar shows a crack at the end | courses lift away from the top |
| gate | arch locks like a zip from both ends | unzips |

While an apply runs, the camera frames the affected sites. The player can close the slate and watch; they cannot be hurt: a structure removed under their feet gives a 0.5 s blink, then a fall to the last checkpoint.

A **failed step** builds half its ghost, turns it red, drops it as harmless paper, and leaves the finished work standing.

### 2.5 Errors
Parse or validation errors never touch the world. The line gets a red gutter bar, a `▲` and the message under it; clicking the error in the output jumps to the line. In the world, the related socket buzzes and its brass turns dull red (pattern: three short ticks). Provider errors show the site they talk about.

### 2.6 Page, book, world
Three accounts of the same thing need three looks, always the same:

| Account | Look | Where |
|---|---|---|
| Page (configuration) | ink on warm paper `#f3e3c2` | editor |
| Book (state) | pale engraved plate, serif numerals, serial number | "Book" tab, chapter 5 shelves |
| World (reality) | the object itself | world |

When world and book differ and the player refreshes, the object casts an **offset shadow** in the shape the book remembers (dotted, blue-grey). It never appears before a command has looked: Terraform does not watch.

### 2.7 The slate
- Covers the lower 45 % (243 px of 540). A body of dark slate with a hairline crack from top right; brass corners; a strap end hangs into the picture. It rises in 180 ms (reduced motion: fades).
- Left 58 %: tabs of files, editor. Right 42 %: output, prompt line. Below 700 px width the two become tabs.
- Type: UI in `Inter, system-ui`; code in `ui-monospace, "Cascadia Mono", Menlo`; 15 px at 1x, line height 1.5. Captions and titles in a serif stack (`Iowan Old Style, Palatino, Georgia`). Contrast at least 4.5:1, code colours included.
- Buttons for `init`, `validate`, `plan`, `apply`, `fmt` write the command into the prompt line and run it, so the player always sees the real command. Everything can also be typed. `yes` is typed or pressed on a button that types it.
- Fragments sit in a row above the editor. Tap: inserted at the cursor (on a new line if it is a whole block). Undo works.
- The text area is plain text with highlighting from `ws.highlight`. Tab indents two spaces; Escape then Tab leaves the editor.
- The slate works anywhere in the chapter. **Posts** choose the page and camera frame: opening the slate uses the page of the nearest post already visited; a tab switches between visited pages.

### 2.8 Silhouettes
| Who | Shape rule | Motion |
|---|---|---|
| Caretaker | tall triangle: hood, ochre coat too wide, slate at the hip, scarf | hem lags 2 frames; idle: tugs at a sleeve; reads the slate one-handed |
| Nib | squashed circle, spout, handle, one lens eye | hovers 36 px behind; leans towards interesting spots; lid = mood; hides behind the hood at red ghosts |
| Sorrel | long vertical, hat like a bracket fungus | hardly moves; tilts the head to listen |
| Rusk | square, enormous gloves | never still: wipes, lifts, counts |
| Ottoline | perfect oval, high collar, pen | only hands move, until she types `no`; then she stands |
| Thole | narrow rectangle, chain of office; first only a tube | exact quarter turns; in chapter 8 he slumps |
| Idony | the player's silhouette **without** the coat | wipes her hands before a handshake |

### 2.9 Sound (all synthesised)
| Ch | Mode, bpm | Bed | Colours | Toy sound |
|---|---|---|---|---|
| 1 | D aeolian, 56 | wind (band-passed noise 200 to 500 Hz) | one sine bell, long tail | cloth flap |
| 2 | G dorian, 72 | hum of masts (three detuned triangles) | plucks on spore bounces, in key | 4/6/9 tiles = root/fifth/octave |
| 3 | E♭ lydian, 60 | water in pipes | harpsichord-like saw, very dry | pontoon knock |
| 4 | C phrygian, 104 | belts as rhythm | stampers on 1 and 3 | clank of the hoist |
| 5 | A aeolian, no pulse | near silence, room tone −38 dB | one string, once per page | page flutter |
| 6 | F♯ phrygian, 66 | drips, deep saw 40 Hz | cables: plucked low string when taut | bucket squeal |
| 7 | D major, 80 | the same 4 bars in four rooms, four octaves | brass-like saw pad | lever echo repeats four times |
| 8 | starts D aeolian, ends D major, 56 → 72 | each lit sector adds its chapter's motif | full band at the last bridge | rail glissando, rising in creation order |

Command sounds: `plan` = a breath in; `yes` = a stamp; wave n of an apply plays scale degree n, so dependency order is audible; destroy plays it downwards. Captions exist for every sound with meaning.

---

## 3. Chapters

### 3.0 Rules for every level
**Measured movement** (from `engine/physics.js`): jump apex 3.3 tiles; a flat gap of 5 tiles can be jumped, 7 cannot (both tested; treat 6 as not intended). A ruined crossing therefore always leaves at least 7 tiles. Assisted jump flies further and may clear 7 with good timing: that is fine, it counts as a bypass (below). Doors are 2 tiles high; a 1-tile gap is a crawl.

**Measuring is part of the play.** Hold *look* (`Q`, or the eye button): Nib flies to the next edge in the facing direction and reports a tile count with a dotted line. Survey marks are engraved wherever a value matters. Trial and error works, but nobody has to guess.

**Goals look at the world.** `puzzle.goal(session)` is a pure function of cloud, state and outputs. If a player reaches the far side in some other way (a short bridge and a brave jump), the level trigger counts too: quest, dialogue and checkpoint follow the *trigger or the goal*, whichever comes first.

**Failure.** Falling, sparks and cold water fade (250 ms) to the last checkpoint. Nothing else is lost. Pages, book and world stay as they are. *Restore this page* in the slate menu returns the files of one page to their starting text; *Restore this place* reopens the chapter's world (`openChapter`), with the note that real infrastructure has no such button.

**Proofs.** For every puzzle the tests show: unsolved at the start; at least two different solutions; every natural mistake gives a specific message and can be repaired without a reset (by editing and applying again, or a real state command); saving and loading keeps it. `layouts.test.mjs` drives the real player physics through every level and shows that each puzzle opens its place, that the place is closed before, and that the hidden rooms open only to the unusual page.

**Map key** (one character = 2 x 2 tiles, chapter as found): `#` solid · `=` ledge · `H` ladder · `^` wind · `+` light-hard plate · `o` spore · `~` shutter or flood · `S` socket · `P` post · `N` person · `L` lore · `G` fragment · `!` thing to look at or use · `C` checkpoint · `E` end · `@` start.

### 3.1 Chapter 1
**Name** Forgotten Outpost · **Shape** one long horizontal line, cut twice · **Toy** coat-sail · **Hidden room** the loft

| Zone | x | What happens |
|---|---|---|
| Outpost | 0 to 22 | Wake on the cot. Door is shut until the coat is worn. The slate lies on the desk. |
| Ash yard | 22 to 40 | Crate to climb, first gust column, watch-post above. Edge with sockets and survey posts. |
| Gorge | 40 to 52 | 12 tiles of nothing. |
| Sunken yard | 52 to 70 | A landing 2 tiles wide, ladder down, passage under the loft. The loft's open side faces the bridge, 7 tiles past the landing. |
| Way-tower | 70 to 84 | Dark shaft. Four moss ledges, soft without light. |
| Ridge | 84 to 107 | Daylight, gusts, lookout; then a second gap, 7 tiles. |
| Overlook | 107 to 132 | Way-lamp bench. |

**Toy lesson** The first gust lifts ash and an old scrap of cloth to the watch-post before the player gets there. Hold jump inside it.

**Puzzle `gorge`** (*discover → investigate → experiment*). Quest: "There is a page about a bridge."
1. Sockets are empty and clean. The post opens page `outpost`: a bridge of `length = 4`.
2. `plan` refuses: init has not run. `init` wakes the outpost (warm light in the window).
3. `plan` draws a teal ghost 4 tiles long with ticks; the survey posts count to 12.
4. Change the number, plan again, watch the ghost grow; apply; walk.
- Entity: `reach_bridge.*` at site `outpost-gorge` → one-way deck of `length` tiles growing right from (40, 20). Goal: length ≥ 12.
- Shorter: a shelf over nothing (`ch1.companion.short`). Over 20: `NotEnoughInStore`. Any length from 12 to 20 is right.

**Puzzle `lamp`** (*apply*). Quest: "It is dark in the way-tower." The fragment found in the yard has `brightness = 2`; rings on the wall are scratched at 3, 6 and 9 around the hook. Plates are solid while their centre lies within `brightness` tiles of the hook at (77.5, 20): 4 hardens three ledges, 6 all four. Goal: brightness ≥ 6. If the player pastes the lamp *over* the bridge, the plan shows the bridge in red: Nib's `sys.nib.plan_destroy`.

**Puzzle `ridge`** (*the first idea, harder*). Quest: "Another gap. No page for this one." No block, no fragment: write a second `reach_bridge` (site name is engraved on the socket: RIDGE-STEP). Need 7; the store has 20 lengths and the first bridge holds at least 12, so a wasteful first bridge must be shortened. Goal: both bridges reach.

**Puzzle `beacon`** (*added in the build: one page, one store*). Quest: "The big lamp ought to reach its bench." The bracket at the overlook is empty. A second lamp block needs the site on its sign (`overlook`) and light enough to touch the bench (brightness 5 or more). There are ten measures of oil in all and the way-tower burns six, so the store refuses. The tower has been climbed: turned down to 5 or less it gives the difference back. In one apply the new lamp may ask for oil before the old one has returned it; applying again finishes the job. Goal: the bench stands in light.

**Secret `loft`** A bridge of 16 or more passes the landing and touches the loft, or comes within a jump of it. It is cheapest *before* the ridge bridge exists; afterwards the timber must come back first. The kettle receipt is inside.

**Hidden clue** Scrollback at the desk (prop): `Still creating... [11y elapsed]`, `Apply complete! Resources: 1 added, 0 changed, 0 destroyed.` The page `next` is real: its state holds one object, but `init` fails because its module directory is missing.

**End** Bench at x 126: once `beacon` is lit, the player sits, the camera pulls back over the ridge (4 s), the player waits for the other lamps with Nib, and none answers. `ch1.companion.end`. Fade on wind.

**Map** 132 x 30 tiles, start (4,20).
```text
                                            ^^ !
                                   #######  ^^===
                                   #        ^^
                                   #        ^^
                ^=!=               #       C^^   PS   C        E
###########     ^^            #### #    ##########   #############
#         #     ^^               # # ++   ########   #############
#         #     ^^               # #   +  ########   #############
# @ !L!P!L   # !^^C!S           L# #  S   ########   #############
####################      #H  #### # +    ########   #############
####################      #H           +  ########   #############
####################      #HC   G   P     ########   #############
####################      ########################   #############
####################      ########################   #############
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| bed | look | 4, 20 | `ch1.companion.footprints` | the cot; footprints in the ash begin here and none lead to it |
| mugs | look | 8, 20 |  | two mugs: one furred with age, one never used |
| log | lore | 10, 20 | `lore.ch1.log` | Outpost Log, last page |
| calendar | look | 12, 20 |  | stopped at year 61 |
| desk | post | 15, 20 | `ch1.companion.scrollback` | the slate's dock: page `outpost`; scrollback; the folder next/ (page `next`) |
| coat | look | 17, 20 | `ch1.companion.coat` | the coat on its hook; becomes wearable, teaches the coat-sail |
| label | lore | 18, 20 | `lore.ch1.label` | label in the coat (available once worn) |
| gust | look | 31, 20 |  | ash blown upwards from a cracked vent; first coat-sail |
| post-ledge | look | 37, 11 |  | watch-post scope: the far lamps, all out |
| check-gorge | check | 36, 20 |  |  |
| edge | look | 39, 20 | `ch1.companion.sockets` | clean sockets; numbered survey posts across the gap (1 to 12) |
| store | look | 38, 20 |  | timber rack: 20 lengths, notches show lengths in use |
| check-yard | check | 57, 26 |  |  |
| fragment | gift | 65, 26 | `fragment.lamp` | torn page under the loft: the lamp block |
| receipt | lore | 65, 20 | `lore.ch1.receipt` | kettle parts receipt, in the loft |
| tower-post | post | 72, 26 |  | page `outpost`; rings scratched on the wall at 3, 6, 9 around the lamp hook |
| check-ridge | check | 86, 12 |  |  |
| ridge-post | post | 98, 12 |  | page `outpost`; survey posts 1 to 7 |
| lookout | look | 95, 4 |  | bench over the whole Reach; optional |
| check-end | check | 109, 12 |  |  |
| end | end | 126, 12 | `ch1.companion.end` | the way-lamp overlook |

**Starting pages**

Page `outpost`, `main.tf`
```hcl
# What should stand at the outpost.
# Order on this page does not matter. Only what is written does.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

# The new one. Four to start with, to see how it sits. I.M.
resource "reach_bridge" "gorge" {
  site   = "outpost-gorge"
  length = 4
}
```

Page `next`, `main.tf`
```hcl
terraform {
  backend "s3" {
    bucket       = "outpost"
    key          = "next/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }

  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

module "caretaker" {
  source = "./caretaker"

  coat    = "ochre, too large"
  slate   = "cracked"
  purpose = "put it back"
}
```

Fragments: `lamp`. Tested ways:

- `gorge`: measure and correct the length; overshoot: any length the store allows; force a new bridge from a variable. *Tested mistakes:* plan before init; apply the page as found; one length more; more timber than there is; length as a word; a lost brace; answering y.
- `lamp`: insert the fragment and turn it up; as bright as it goes, in its own file. *Tested mistakes:* fragment as found; brighter than a lamp can be; the fragment twice; replacing the bridge block with the lamp.
- `ridge`: write a second bridge; spend every length: 12 + 8. *Tested mistakes:* copy without renaming; same sockets twice; misspelt site; both bridges too long; moving the first bridge.
- `loft` (optional): take the ridge off the page, lengthen the gorge, apply until it holds; just long enough to jump the rest, from nothing. *Tested mistakes:* without giving the ridge timber back.

### 3.2 Chapter 2
**Name** Provider's Forest · **Shape** a tall shaft, 84 tiles, climbed in a zigzag · **Toy** spores and nests · **Hidden room** the hollow

| Zone | y | What happens |
|---|---|---|
| Glade | 78 | Sorrel, bench, deaf masts, limp spores. |
| Under-canopy | 74 to 66 | Three spores on the root mast's tone. |
| Canopy deck | 57 | Needs a 9-tile fling. |
| Nests | 54, 51 | Two swaying platforms, same period, opposed: they meet every 6 s. |
| Bough | 48 | 13 tiles of fog between two decks. |
| Crown | 39 to 30 | Ladder, last fling, relay dish. |

Spore speed is `bounceSpeed(tiles, GRAVITY)`; tones: low 4, mid 6, high 9 tiles.

**Puzzle `maker`** (*discover*). Quest: "Nobody has told the masts who is speaking." The page declares a `signal_mast` but names only the bridge-maker. `init` looks for `hashicorp/signal` and finds nobody: this is how Terraform really guesses. Fragment `maker` is the missing entry. Goal: the root mast stands.

**Puzzle `canopy`** (*validate; experiment*). Quest: "The canopy mast hums a wrong note." The fragment refers to `signal_mast.roots`; the mast is called `root`. `validate` names the line while the socket buzzes (`ch2.companion.hum`). Mended, the reference copies the root's *low* tone and throws the player 4 tiles: too little. State `high`, or raise the root and let both follow. Goal: canopy tone reaches 9 tiles.

**Puzzle `bough`** (*the ch 1 bridge, but the far side cannot be seen*). Fog hides everything past 6 tiles and Nib's measure stops at 8. The surveyor's card is a `data "reach_site"` block with `span`. Timber: 14. Goal: length ≥ 13. Feeling forward with ghosts also works.

**Puzzle `relay`** (*apply*). Quest: "Something out there answers." The dish has 360 notches. Two beacon plates name regions `north-ridge` and `east-fog`; Sorrel's card says "always from the east". Reading the beacon gives `bearing = 74`, `distance = 7`, `last_lit = "last night"`, `managed_by = ""`. Entity: beam at `bearing`, drawn `power` leagues long. Goal: within 2 degrees of the beacon and `power` ≥ its distance.
- `resource "signal_beacon"` is refused: the maker does not make beacons, only finds them.
- North-ridge: the beam finds a dead lamp (`last_lit = "year 61"`). A story beat, not a scolding.

**Hidden room** Root tone `high` flings the player from the second spore to the hollow (38, 65).

**End** The relay turns, the canopy lights from the crown down in a wave (each mast a note), silence for two beats, one far point blinks back. `ch2.sorrel.beacon`, `ch2.companion.auto`, `ch2.sorrel.end`.

**Map** 44 x 84 tiles, start (4,78).
```text
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#                    #
#      EPSG          #
#      =====         #
#                    #
#                    #
#                    #
#           o======H=#
#                  H #
#                  H #
#                  H #
# C GP S       C  !H #
#======      ========#
#               #    #
#               #    #
#               #    #
#        ====L  #    #
#               #    #
#               #    #
#                #####
#   CPGoo        ##L##
#  ======            #
#         o          #
#         ====       #
#            C oo    #
#            ====    #
# @!  N PSGoo  L !   #
######################
######################
######################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| rhyme-stub | look | 7, 78 | `ch2.sorrel.version` | mast carved with crossed-out version numbers |
| sorrel | npc | 12, 78 | `ch2.sorrel.meet` |  |
| root-post | post | 16, 78 | `ch2.sorrel.masts` | page `canopy` |
| maker-stamp | gift | 21, 78 | `fragment.maker` | tin maker's stamp: `source = "vane/signal"`; Sorrel hands it over after ch2.sorrel.maker |
| card | lore | 30, 78 | `lore.ch2.card` | Sorrel's tuning card |
| bench | look | 34, 78 | `ch2.sorrel.bench` | faces one dark gap in the trees |
| check-first | check | 27, 74 |  |  |
| check-canopy | check | 8, 66 |  |  |
| canopy-post | post | 10, 66 |  | page `canopy` |
| mast-note | gift | 12, 66 | `fragment.mast` | page nailed to the mast, with a wrong name in it |
| plate | lore | 26, 57 | `lore.ch2.plate` | maker's plate, 1.4 |
| rhyme | lore | 38, 65 | `lore.ch2.rhyme` | child's rhyme, in the hollow |
| check-west | check | 4, 48 |  |  |
| bough-post | post | 11, 48 |  | fog over the far side; surveyor's brass peg names the place: "bough" |
| survey | gift | 9, 48 | `fragment.survey` | the surveyor's card: a data block |
| check-east | check | 31, 48 |  |  |
| nest | look | 36, 48 |  | nest lined with signal wire |
| crown-post | post | 16, 30 |  | the relay dish, a compass rose of 360 notches, two beacon plates: north-ridge, east-fog |
| relay-note | gift | 21, 30 | `fragment.relay` | relay block; the beacon block is on the plate beside it |
| end | end | 22, 30 | `ch2.sorrel.end` | beside Sorrel; opens when the far point blinks back |

**Starting pages**

Page `canopy`, `main.tf`
```hcl
# The canopy walk.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "signal_mast" "root" {
  site = "root-mast"
  tone = "low"
}
```

Fragments: `mast`, `maker`, `relay`, `beacon`, `survey`. Tested ways:

- `maker`: require vane/signal; in a file of its own, any version. *Tested mistakes:* init with the maker unnamed; asking the bridge-maker; a version nobody released; named, but not fetched.
- `canopy`: state the tone outright; mend the reference and raise the root. *Tested mistakes:* fragment as found; reference mended, still low; a tone the maker does not know.
- `bough`: ask the surveyor: data.reach_site; pace it out along the ghost; all the timber in the forest. *Tested mistakes:* a guess into the fog; looking up a place that is not there; forgetting data. in the reference.
- `relay`: aim by what the beacon answers; ask first, then write the numbers down; sweep by eye: within two degrees. *Tested mistakes:* building the beacon; the ridge beacon; due east, as the card says; aimed, but too weak to arrive; a region with no beacon.

### 3.3 Chapter 3
**Name** Variable Vault · **Shape** symmetrical cross-section; three basins, player-set water · **Toy** pontoons, swimming · **Hidden room** the dome

Heights are measured from the vault datum (y 34): water surface `s` lies at y `34 - s`. Basin floors differ, engraved on the walls: west 0, centre +2, east −1. `surface = floor + level`. Shutters are held by the water itself: a shutter opens only while the basins on both sides stand **equally high** and within its range.

| Zone | Where | What happens |
|---|---|---|
| Hall | x 0 to 14, y 22 | Thole's tube, plaque, wrapped chair. |
| West basin | x 14 to 22 | Dry pit with a ladder out. |
| Gallery | x 0 to 14, y 26 | Behind a shutter that opens for surface 5 to 7. The settings wall. |
| Low culverts | y 31 | Open at an equal surface of 3 to 5. Lead to the pump room. |
| Pump room | x 50 to 63, y 31 | Unscrewed nameplate, request 8,113, lever that frees the high shutters. |
| High galleries | y 27 | Open at an equal surface of 7 to 9. Lead to the vestibule and the door. |

**Puzzle `ask`** (*discover variables*). Quest: "The dial is asking." `plan` stops and asks for `var.cistern_level`. Answering works; it asks again next time, which is the lesson. Default, `terraform.tfvars` and `-var` all work. Goal: west surface 5 to 7. Brim full (12) lifts the pontoon past the gallery.

**Puzzle `culvert`** (*experiment, understand*). Quest: "Three basins, one level." The page has one cistern. The centre's card is a fragment; the **east dial has no card and no nameplate**: the player writes that block (ch 1 skill) for the dial that served Small Hours. The same number everywhere gives three different heights. Goal: all surfaces equal, 3 to 5.

**Puzzle `door`** (*apply*). Quest: "Raise all of it. Then say so." After the lever the same water must stand at 7 to 9. Three hand-written numbers mean three edits; a local or variable means one. The door is engraved STATE THE SURFACE and compares the **applied** output `surface` with the real water. A lie is read aloud and refused; a new output counts only after apply. Goal: equal, 7 to 9, and output `surface` equal to the real height.

**Hidden room** With the player on the centre pontoon, `level = 11` in that basin alone carries it to the dome (surface 13, ledge at y 18). Thole's private note. As built it is an optional puzzle `dome` that counts, and sounds, only when the player is up there (as do the loft, the attic and the alcove); the culverts close meanwhile and open again when the levels are made equal.

**Order of the story** Nine in brass, fourteen in pencil: `ch3.companion.nine` at the settings wall; `weir_crest` is in `variables.tf`, unused, with its pencil comment.

**End** The three surfaces settle, the tube reads the number aloud, the door opens like an iris. `ch3.thole.output`, `ch3.thole.end`.

**Map** 64 x 40 tiles, start (3,22).
```text
             ######
             #    #
##############    ##############
#            #    #            #
#            #    #            #
#            #    #            #
#            #   L#            #
#            #  ==#            #
#@N !P  ==   #    #            #
#######   H###    ###    #######
# !GGL~   H~##H   ##~    ~######
#######   H~##H   ##~    ~G#P#E#
#######   H~##H   ##~    #######
#######   H~##H   ##~   H#!CL#!#
#######SC H###S######S  H#######
########################H#######
################################
################################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| thole | npc | 5, 22 | `ch3.thole.greet` | first speaking tube |
| storm | look | 9, 22 | `ch3.thole.storm` | storm plaque |
| hall-post | post | 11, 22 |  | page `vault` |
| chair | look | 2, 22 |  | visitor's chair, seat still wrapped |
| check-basin | check | 16, 34 |  |  |
| dials | look | 4, 26 | `ch3.companion.nine` | the settings wall: weir_crest, 9 in brass, 14 in pencil |
| centre-dial | gift | 7, 26 | `fragment.centre` | the centre basin's card |
| local-card | gift | 9, 26 | `fragment.local` | an index card headed "Worked out once" |
| etiquette | lore | 11, 26 | `lore.ch3.etiquette` | vault etiquette |
| check-gallery | check | 10, 26 |  |  |
| nameplate | look | 53, 31 | `ch3.companion.plate` | four screw holes: the east dial, site `east-cistern` |
| request | lore | 57, 31 | `lore.ch3.request` | amendment request 8,113 |
| lever | use | 60, 31 |  | frees the high shutters (sound: seven clacks along the wall) |
| check-pump | check | 55, 31 |  |  |
| note | lore | 34, 18 | `lore.ch3.note` | Thole's private note, in the dome |
| output-card | gift | 53, 27 | `fragment.output` | a card with a blank name and a blank value |
| door-post | post | 57, 27 |  | page `vault`; engraved: STATE THE SURFACE |
| door | end | 61, 27 | `ch3.thole.output` | listens for the output named `surface` |

**Starting pages**

Page `vault`, `main.tf`
```hcl
# The vault's water.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_cistern" "west" {
  site  = "west-cistern"
  level = var.cistern_level
}
```

Page `vault`, `variables.tf`
```hcl
variable "cistern_level" {
  description = "How high the west water should stand."
  type        = number
}

variable "weir_crest" {
  description = "Height of the Weir."
  type        = number
  default     = 9
  # 14 since spring. Ask anyone. Nobody asks.
}
```

Fragments: `centre`, `local`, `output`. Tested ways:

- `ask`: terraform.tfvars; answer the prompt; a default; on the command line. *Tested mistakes:* nobody answers; a word for a height; brim full; more than the basin holds; misspelt in tfvars.
- `culvert`: one local, three uses; three figures by hand; everything from the variable. *Tested mistakes:* the same number everywhere; the east dial left blank; var for a local; setting a local from outside.
- `door`: change one figure, state the result; report what was built; work it out from the centre basin. *Tested mistakes:* saying one thing, building another; written but never applied; a name the door does not know; only two of three raised.

### 3.4 Chapter 4
**Name** Broken Blueprint Factory · **Shape** a production line, then a tall hall · **Toy** belts, stampers, hoist · **Hidden room** the attic

| Zone | x | What happens |
|---|---|---|
| Lockers | 0 to 15 | Belt, two stampers (period 2.4 s, 0.6 s warning shadow), Rusk. |
| The line | 15 to 79 | Eight lit walkways, 7 tiles each. Lamp three is cracked: its arc blocks the way and hurts. |
| Bins | below the line | A fall returns to `check-line`. |
| Hall | 84 to 98 | Four hooks with engraved reaches; plates climb from y 23 to 14. |
| Gallery and dock | 98 to 126, y 11 | Catalogue, Tamsin's shelf, one worn hook, loading dock. |

Oil: 44 measures for the whole factory. The line burns 24, or 21 once three is gone.

**Puzzle `row`** (*discover, experiment*). Quest: "Pull number three." `count = 7` looks obvious: the plan destroys number **eight**, the arc stays, the last walkway goes dark (`ch4.rusk.last`). Then she shows what striking three off a *list* would do: a real plan, only planned, with brass numbers walking one hook along (`ch4.rusk.list`, `ch4.rusk.shift`). Goal: hook 3 empty, the seven others lit, and the page agrees, because the **shift bell** (x 14, rings by itself after 90 s or when pulled) applies the page as written. `destroy -target` therefore works exactly until the bell. With hook 3 empty the hoist tray crosses the gap.
- `for_each = toset(["1", "2", "4", ...])`: rebuilt once, stable ever after. With `moved` blocks nobody is disturbed.
- `count` over a list of hook numbers also works and shows its price: everyone after the gap is replaced.
- Watching the cost: Rusk's key hangs on lamp six and drops into the bin if that lamp is replaced.

**Puzzle `names`** (*understand, apply*). Quest: "Hang them by name." The page gives a list to `for_each` and one brightness to all. A set gets the lamps up, but ORRIN must reach 7 tiles and there is not enough oil for sevens everywhere. A map name → brightness is the natural answer. Goal: isolde 4, maud 3, orrin 7, piet 5, or more.

**Puzzle `order`** (*the data source of ch 2, harder*). Quest: "Piet has retired. Tamsin's hook wants a lamp." Replace one key; the others must not flicker (they do not, and Rusk notices: `ch4.rusk.hook`). TAMSIN's engraving is worn: measure 6, or read `data.reach_site.tamsin.span`. The oil does not suffice while piet still burns. A service ladder at x 104 drops once the gallery has been reached. Goal: piet's hook empty, the four lamps of the order lit.

**The Correction, and puzzle `again`** (*added in the build: state against the world*). When the order hangs and the player stands in the gallery, Thole speaks through a brass tee and his own page, which knows only the old names, is really applied: Tamsin's lamp shows red and is gone. Nothing is scripted into the state; it is a second configuration against the same cloud. The player's page still says Tamsin. Quest: "Put her lamp back." Plan shows one lamp missing; apply the **unchanged** page. Goal: the order lit again after the Correction. A reload in the middle carries on at the step that was playing, and he takes the lamp down once, not twice.

**Hidden room** `maud = 7` spends the last spare oil; her light then hardens a plate at (100, 8), the step up from the gallery to the attic (x 103 to 110, y 0 to 5): Tamsin's letter. Only possible before the order is filled, or by putting piet back.

**End** Lamps leave the line on hooks and fly to their names, each name lighting in turn; one crate, 37 pieces, stays: no address. `ch4.rusk.order`, `ch4.rusk.end`. The chapter ends only after `again`.

**Map** 126 x 32 tiles, start (2,20).
```text
                                                       #
                                                       #
                                                   ##L##

##########################################        +
                                                 PL! ++ ####E##
                                             S
                                               +
                                             + S      S
L@    N!                      !         C
########+S+++S+++S+++S+++S+++S+++S+++S++##H  S S
########                               ###H  +
########                               ###CP!
########                               ########################
########                               ########################
########                               ########################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| lockers | look | 2, 20 | `ch4.rusk.names` | numbered, renumbered, then named in chalk |
| rusk | npc | 12, 20 | `ch4.rusk.meet` |  |
| line-post | post | 13, 20 |  | page `line` |
| notice | lore | 1, 20 | `lore.ch4.notice` | shift notice |
| bell | use | 14, 20 |  | the shift bell: applies page `line` as written |
| check-line | check | 13, 20 |  |  |
| check-after | check | 81, 20 |  |  |
| key | look | 60, 20 |  | Rusk's lift key hangs on lamp six; falls into the bin if that lamp is replaced, and returns to her hook |
| order | look | 88, 26 | `ch4.rusk.order` | the order for Small Hours: 37 pieces, by name |
| hall-post | post | 86, 26 |  | page `hall`; hooks engraved MAUD 3, ISOLDE 4, PIET 5, ORRIN 7 |
| tag | gift | 87, 26 | `fragment.each` | a line of chalk: for_each = toset([]) |
| check-hall | check | 85, 26 |  |  |
| catalogue | lore | 101, 11 | `lore.ch4.catalogue` | page 40, ATTENDANT |
| tamsin | look | 102, 11 | `ch4.rusk.tamsin` | the shelf of forty lamps |
| gallery-post | post | 99, 11 |  | page `hall`; TAMSIN's engraving is worn away |
| check-gallery | check | 100, 11 |  |  |
| letter | lore | 107, 5 | `lore.ch4.letter` | Tamsin to Bettany, in the attic |
| end | end | 120, 11 | `ch4.rusk.end` | the loading dock |

**Starting pages**

Page `line`, `main.tf`
```hcl
# Lamp line. Do not lean on it.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_lamp" "line" {
  count = 8

  site       = "hook-${count.index + 1}"
  brightness = 3
}
```

Page `hall`, `main.tf`
```hcl
# Lamp line. Do not lean on it.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

variable "crew" {
  type    = list(string)
  default = ["maud", "orrin", "piet", "isolde"]
}

resource "reach_lamp" "hall" {
  for_each = var.crew

  site       = each.key
  brightness = 5
}
```

Fragments: `each`, `tags`. Tested ways:

- `row`: hang each by its own key; same, and tell the book who moved where; keep counting, over a list of hooks. *Tested mistakes:* pull one: count = 7; destroy only number three; a list for for_each; count and for_each together; count.index left behind.
- `names`: a map: name to brightness; a set of names, one exception; keep the list, look the figures up. *Tested mistakes:* page as found; everybody at five; everybody at seven; hung by hook number.
- `order`: swap one key; ask the worn hook how far it must reach. *Tested mistakes:* adding without taking piet down; piet's old brightness; keeping the key, renaming the hook.

### 3.5 Chapter 5
**Name** Statekeeper's Library · **Shape** one large hub; everything visible from the start, little reachable · **Toy** trading shelves · **Hidden room** the empty alcove

| Zone | Where | What happens |
|---|---|---|
| West stacks | x 1 to 13 | Trading shelves up to the balcony (rules of the reading room). |
| Desk | x 14 to 18 | Ottoline and her burned-in prompt. |
| Reading stair | x 24 to 31 | Real rise 7, propped with books. The book says 4. |
| Mezzanine | x 32 to 48, y 33 | The gate that rings the Correction. |
| Chasm and stacks | x 48 to 79, y 33 | A bridge of 11 that lost its planks: 3 are left. |
| Shelves | y 30 to 21 | Lamps by volume number; catalogue; alcove. |

No red ghosts appear by surprise here: silence, then a page turn, then the ghost.

**Puzzle `stair`** (*discover drift*). Quest: "The stair is higher than it should be. Good." The stair works. `plan` wants `~ rise = 7 -> 4` (`ch5.companion.stairs`). The gate at its top rings the Correction, a real `terraform apply` of page `reading`: with the old page the stair drops to 4 and the mezzanine is out of reach (`ch5.ottoline.dropped`); raising the number and applying brings it back. Goal: rise 6 to 8 **and** the next plan wants nothing.
- `plan -refresh-only` shows the drift itself. Accepting it into the book alone does not help: the page still says 4. This is the point of the puzzle.
- `ignore_changes = [rise]` is a legitimate third way.
- **The ticket** (*added in the build*). The gate takes a reader's ticket, and the tickets hang under the rules on the west balcony. The way up is the trading shelves: each jump swaps red for blue. Ringing without one says so and costs nothing. This makes the chapter's toy part of the way, not a side room.
- **The heap** (*added in the build*). When the stair falls below 6, its props slide into a heap at the foot (x 29). It is a one-way step, high enough to get back over from either side, so a dropped stair never locks anybody in.

**Puzzle `stacks`** (*apply: two judgements in one*). Quest: "One writer at a time." Page `archive` is shared (S3 backend, lock file) and locked by `ottoline@archive`. `state list` and `state show` still work, `plan` does not.
- Kind way: solve the stair, show her (she is at the desk, back down the stair). `ch5.ottoline.agree`, then she types `no`: event `ottolineAnswers`.
- Hard way: `force-unlock` with the ID from the message. It works. Flag `ch5.forced`, `ch5.ottoline.forced`; her goodbye is cooler, and she still helps in chapter 8.
- `-lock=false` writes past her: allowed, as in life. She looks up. The seal stays red, so the goal is not met until the lock is gone.
- Then the drift **the other way round**: the bridge has 3 planks, the page says 11, and here the page is right. Goal: bridge ≥ 11 and no lock.

**Puzzle `volume`** (*for_each of ch 4, in state*). Quest: "2209 is on a dark shelf." Add the key `"2209"` to the set; the lamps of 2206 and 2207 stay. Goal: three shelf lamps lit. Reaching the catalogue opens volume 2209.

**Hidden room** Light `"2208"`, the volume that is not there, and its plate leads to the alcove: the empty slot, the outline of a book in the dust.

**End** She types `no` (or, forced, closes the terminal herself). The seal dims, dust starts to fall, every clock starts, one per beat. `ch5.ottoline.who`, `ch5.companion.who`, `ch5.thole.end`.

**Map** 80 x 48 tiles, start (18,42).
```text
#                                      #
#                                      #
#                                      #
#                                      #
#                                      #
#                                      #
#                                      #
#                                      #
#                         ####         #
#                         #            #
#                         ##!# S   S##LE
#  L                             S     #
#====                          +   +   #
# ==                           S +     #
#                                      #
#   ==                         +       #
# ==            #L##C!#PS    #C#P####!#H
#                                      H
#   ==                                 H
# ==                                   H
#! !   N!@P!S                          H
########################################
########################################
########################################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| shelves | look | 7, 42 | `ch5.ottoline.state` | shelves by serial |
| flip | look | 3, 42 |  | the trading shelves start here |
| rules | lore | 6, 24 | `lore.ch5.rules` | rules of the reading room, on the balcony |
| ottoline | npc | 14, 42 | `ch5.ottoline.meet` |  |
| screen | look | 16, 42 | `ch5.ottoline.prompt` | `Enter a value:` burned into the glass |
| stair-post | post | 21, 42 |  | page `reading` |
| chocks | look | 23, 42 | `ch5.ottoline.stairs` | books chocked under the stair; chalk on the riser: 7 |
| check-hub | check | 18, 42 |  |  |
| slip | lore | 34, 33 | `lore.ch5.slip` | lock slip |
| gate | use | 43, 33 |  | the gate: pulling it rings the Correction, then opens if the stair still stands |
| check-mezz | check | 40, 33 |  |  |
| stacks-post | post | 46, 33 | `ch5.ottoline.lock` | page `archive` |
| check-stacks | check | 61, 33 |  |  |
| serial | look | 75, 33 | `ch5.ottoline.gap` | 2206, 2207, an empty slot, 2209 |
| shelf-post | post | 65, 33 |  | page `archive` |
| v2208 | look | 56, 21 |  | the empty slot itself; dust outline of a book, and a pressed flower |
| v2209 | lore | 76, 21 | `lore.ch5.v2209` | volume 2209: Operation: destroy |
| end | end | 78, 21 | `ch5.thole.end` |  |

**Starting pages**

Page `reading`, `main.tf`
```hcl
# The reading room. Quietly.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_stair" "reading" {
  site = "reading-room"
  rise = 4
}
```

Page `archive`, `main.tf`
```hcl
# The stacks. Shared: one writer at a time.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_bridge" "stacks" {
  site   = "stacks"
  length = 11
}

resource "reach_lamp" "shelf" {
  for_each = toset(["2206", "2207"])

  site       = "volume-${each.key}"
  brightness = 4
}
```

Page `archive`, `backend.tf`
```hcl
terraform {
  backend "s3" {
    bucket       = "archive"
    key          = "reach/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }
}
```

Fragments: `moved`. Tested ways:

- `stair`: make the page say what is so; ask for a stair you like better; stop correcting the rise. *Tested mistakes:* let the page win; only update the book; forget the stair, then build one.
- `stacks`: let Ottoline finish, then restore; force-unlock with the ID from the lock. *Tested mistakes:* plan while she holds the pen; force with a wrong ID; write around the lock; accept the short bridge.
- `volume`: add one key; light the whole shelf, gap and all. *Tested mistakes:* swap a key; forget the quotes.
- `gap` (optional): light the empty slot; a lamp of its own. *Tested mistakes:* none.

### 3.6 Chapter 6
**Name** Dependency Mines · **Shape** straight down, then up by lift, out to the side · **Toy** counterweight buckets, the tall lift · **Hidden room** the cache

| Zone | Where | What happens |
|---|---|---|
| Head | y 8 | Rusk and a spanner. |
| Shelf | y 20 | Empty sockets in the order they were emptied. |
| Buckets | x 21 to 24 | Down to y 34. |
| Sump | y 44 | A low tunnel under cold water. |
| Cage gallery | y 70 | Lift socket, slack cable, high-water line. |
| Old workings | y 46 | A floor you built nothing of, and scaffolds in the doorway. |
| Lower tunnel | y 60 | Where you land if the floor goes; a ladder back. |

**Cables** are drawn between entities whose instance in state lists the other in `dependencies`: taut and lit, or slack and dark. They come from the book, not from the page.

**Puzzle `drain`** (*implicit dependency*). Quest: "The pump wants a main." `source_id = "mn-0061"` names a pipe that has not existed for eleven years: `MainNotFound`, after the new main was built successfully (first partial apply). Refer to `reach_main.feeder.id` and the order comes free. Copying the new id from `state show` works too, until the main is ever rebuilt. Goal: pump rate ≥ 4 in `upper-sump`.

**Puzzle `cage`** (*explicit dependency*). Quest: "Lift's fine. Shaft's full of lake." Lift and pump on one page, neither mentions the other: both start at once and the lift fails (`ShaftFlooded`), pump done. **Applying again works**, and the cage stands, but on a slack cable: the brake opens only on a taut one, and Rusk will not ride something that worked the second time. Goal: lift ≥ 24, a pump in the shaft, and the dependency recorded in state. `depends_on = [reach_pump.deep]`, or `shaft = reach_pump.deep.shaft`. A cycle prints a loop of cables in the world.

**Built differently**: one bucket shaft with two counterweighted buckets (x 21 to 25, y 20 to 34); the player stands still and is carried. The cage's page is a loose sheet by the dock, picked up as a fragment. The shaft water drains when the pump really runs, and the lift moves by itself only on a taut cable. Rusk keeps ahead of the player and is met at each dock.

**Puzzle `scaffold`** (*destroy; ch 5's book, harder*). Quest: "Take it down. Not the floor." Page `works` manages three scaffolds **and the floor under the player's feet**. `terraform destroy` shows four red ghosts, one of them right below. Saying `no` is correct and praised. Saying `yes` drops the player into the lower tunnel, unhurt; the ladder leads back and the page can rebuild the floor. Goal: no scaffolds, floor standing. Ways: remove the blocks and apply; `destroy -target`; `state rm` the floor, then destroy.

**Hidden room** A lift of height 32 stops at the cache (34, 38), above the landing: Idony's pipe note.

**End, set piece (60 s)** The scaffolds fold crown first, on scale degrees going down. The pump coughs, water rises at 1.2 tiles/s in the shaft below (never faster than a walking player), pit props light the way out in creation order. At the adit: daylight. `ch6.companion.confess`, `ch6.rusk.end`. Reduced motion: water rises in steps.

**Map** 62 x 78 tiles, start (3,8).
```text
#    #
#    #
#    #
#@N  #
####H##########################
#   H       ####
#   H       ####
#   H       ####
#   H       ####
#   C  !    ####
#  ######## ####
#           ####
#           ####
#           ####
#           ####
#           ###################
#           ###################
#    H##### ##  #
#    H    ####  #L    S
#    H    ####  ##
#    H    ~~~~   #    S
#  !CHP S S~~~!  #
###############H##CP! S    L E
#            ##H    H    ######
#            ##H    H    ######
#            ##H    H    ######
#            ##H    H    ######
#            ##H    H    ######
#            ##H    H    ######
#            ##H    H    ######
#            ##H    ###########
#            ##H    #
#            ##H    #
#            ##H    #
#            ##PGLS #
#####################
####################
####################
####################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| rusk | npc | 5, 8 | `ch6.rusk.meet` |  |
| sockets | look | 15, 20 | `ch6.rusk.order` | empty sockets in sequence: lamps, lifts, mains |
| check-shelf | check | 8, 20 |  |  |
| sump-post | post | 12, 44 |  | page `mine` |
| helmets | look | 6, 44 |  | helmets hung neatly, none missing |
| check-sump | check | 9, 44 |  |  |
| ladder | look | 29, 44 | `ch6.companion.ladder` | the hand-built ladder |
| cage-post | post | 31, 70 |  | page `mine`; a slack cable between lift and pump |
| cage-note | gift | 32, 70 | `fragment.cage` | lift and pump on one greasy page |
| waterline | look | 30, 70 | `ch6.companion.cut` | a dry high-water line that stops dead at a cut pipe |
| saying | lore | 34, 70 | `lore.ch6.saying` | miners' saying |
| check-cage | check | 31, 70 |  |  |
| removed | look | 40, 46 | `ch6.rusk.removed` | torn record: 37 removed, 02:31 |
| works-post | post | 38, 46 |  | page `works`; you are standing on `gallery` |
| check-landing | check | 37, 46 |  |  |
| pipe | lore | 34, 38 | `lore.ch6.pipe` | Idony, on a pipe, in the cache |
| brass | lore | 55, 46 | `lore.ch6.brass` | etched destroy record |
| end | end | 59, 46 | `ch6.rusk.end` | the adit |

**Starting pages**

Page `mine`, `main.tf`
```hcl
# Pumps and lift. Mind the order. (What order? - B.R.)

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_main" "feeder" {
  site = "feeder"
}

resource "reach_pump" "drain" {
  shaft     = "upper-sump"
  rate      = 4
  source_id = "mn-0061"
}
```

Page `works`, `main.tf`
```hcl
# Old workings. Everything here was meant to be temporary.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_bridge" "gallery" {
  site   = "gallery-floor"
  length = 10
}

resource "reach_scaffold" "footing" {
  site = "footing"
}

resource "reach_scaffold" "deck" {
  site     = "deck"
  rests_on = reach_scaffold.footing.id
}

resource "reach_scaffold" "crown" {
  site     = "crown"
  rests_on = reach_scaffold.deck.id
}
```

Fragments: `cage`, `depends`. Tested ways:

- `drain`: refer to the main; build the main, then copy its id. *Tested mistakes:* page as found: an id from year 61; ask the pump for its own id; waiting for the main without using it.
- `cage`: depends_on; borrow the shaft from the pump. *Tested mistakes:* fragment as found; applied twice: it stands, on a slack cable; each waits for the other; waiting for the wrong pump.
- `scaffold`: take the scaffolds off the page; destroy, aimed at the footing; let the book forget the floor, then destroy. *Tested mistakes:* destroy everything, floor included; reading the plan and saying no; only the crown; pull the footing out of the page.

### 3.7 Chapter 7
**Name** Module Citadel · **Shape** four identical wings on uneven ground, joined high above · **Toy** echo levers · **Hidden room** the trophy room

| Zone | x | Ground above datum | Needed height |
|---|---|---|---|
| Court, north wing | 0 to 38 | 0 | 14 |
| East wing | 38 to 68 | 2 | 12 |
| South wing | 68 to 86 | 4 | 10 |
| Chasm | 86 to 104 | | the high road only |
| West wing | 104 to 114 | 1 | 13 |
| Terrace | 114 to 132 | 14 | Thole |

The road runs at level 14. `deck = ground + height`, minus 1 for `mortar = "sand"` (the crack). Plinths show the ground level in courses of stone. The wings use the **same art seed, props and music**, shifted only in height; one clock differs.

**Echo levers** Each wing has a lever and a sliding slab; pulling one moves all four, visible across the chasm.

**Puzzle `level`** (*discover, experiment, apply modules*). Quest: "Four towers, four different mistakes." The page holds four hand-made copies: heights 14, 21, 9, 12, three of them in sand. The drawing `modules/tower` exists, with height fixed at 12 and the crack in it. Mend the drawing (variable `height`, lime), call it four times. Goal: four decks at 14.
- Four literal edits also work; then `road` needs four more. The game never forbids it; Nib yawns.
- `moved` blocks keep the towers standing; without them the plan shows four red, four teal: a grand, harmless demolition while the player stands in the court. If they stand on a tower: checkpoint.
- After editing calls: "Module not installed", so `init` again.

**Puzzle `road`** (*module outputs, plus ch 6 references*). Quest: "Each tower must tell the next where it is." A gate needs `from` and `opens_to`: real tower ids. The module reports nothing, so `module.north.id` is an unsupported attribute until the drawing gains an output. Goal: gates north-east, east-south, south-west join the current towers, decks level. Each gate zips a road of 22 tiles; when all three stand, the portcullis at x 114 opens.

**Puzzle `next`** (*init of ch 1*). Quest: "There was a folder that would not open." The folder `modules/caretaker` from Thole's shelf lands on the slate (event `takeCaretaker`); page `next` still looks in `./caretaker`. Point `source` at it and `init`. The plan says **No changes**: one `reach_caretaker.next`, created minutes before the game began. Goal: page `next` can be planned and wants nothing.

**Hidden room** A south tower of height 14 overshoots the road by 4 and reaches the trophy room (90, 8): the Correction record. Put it back afterwards for the road.

**End** The banners fall in all four wings at once. `ch7.companion.next` to `ch7.companion.notyou` play at the post; then Thole's chair is empty and the tube swings. `ch7.companion.end`.

**Map** 132 x 40 tiles, start (3,28).
```text
                                           ####
                                             L#
                                           ####

            S              S              S               CN LP E
                                                         #########
                                                         #########
                                                         #########
                                                         #########
                                   LG!S                  #########
                    G !S          #########              #########
 @ NC!P!S          ########################         #S############
###########################################         ##############
###########################################         ##############
###########################################         ##############
###########################################         ##############
###########################################         ##############
###########################################         ##############
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| tube | npc | 6, 28 | `ch7.thole.welcome` |  |
| map | look | 10, 28 |  | corridor plan: YOU ARE HERE, in four places |
| court-post | post | 12, 28 |  | page `citadel` |
| plinth | look | 14, 28 |  | each wing's plinth is a different height: 0, 2, 4, 1 steps of the same stone |
| check-court | check | 8, 28 |  |  |
| crack | look | 45, 26 | `ch7.thole.crack` | the same crack, four times |
| call | gift | 41, 26 | `fragment.call` |  |
| check-east | check | 40, 26 |  |  |
| mason | lore | 71, 24 | `lore.ch7.mason` | mason's note |
| portraits | look | 74, 24 |  | two brothers, one unfinished |
| check-south | check | 70, 24 |  |  |
| gate-card | gift | 72, 24 | `fragment.gate` |  |
| trophies | lore | 91, 8 | `lore.ch7.record` | Correction record, year 61, in the trophy case of refused amendments |
| check-terrace | check | 116, 14 |  |  |
| thole | npc | 119, 14 | `ch7.thole.face` |  |
| folder | lore | 122, 14 | `lore.ch7.caretaker` | modules/caretaker: its description; puts the directory on the slate |
| terrace-post | post | 124, 14 | `ch7.companion.next` | page `next` |
| end | end | 129, 14 | `ch7.companion.end` |  |

**Starting pages**

Page `citadel`, `main.tf`
```hcl
# Four wings, copied by hand from modules/tower.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
  }
}

resource "reach_tower" "north" {
  site   = "north-wing"
  height = 14
  mortar = "sand"
  banner = "red"
}

resource "reach_tower" "east" {
  site   = "east-wing"
  height = 21
  mortar = "sand"
  banner = "red"
}

resource "reach_tower" "south" {
  site   = "south-wing"
  height = 9
  mortar = "lime"
  banner = "red"
}

resource "reach_tower" "west" {
  site   = "west-wing"
  height = 12
  mortar = "sand"
  banner = "red"
}
```

Page `citadel`, `modules/tower/main.tf`
```hcl
# The drawing. Every wing is this wing.

terraform {
  required_providers {
    reach = {
      source = "farrow/reach"
    }
  }
}

variable "site" {
  type = string
}

resource "reach_tower" "this" {
  site   = var.site
  height = 12
  mortar = "sand"
  banner = "red"
}
```

Page `next` is the one from chapter 1.

Fragments: `call`, `gate`, `moved`. Tested ways:

- `level`: one drawing, called four times; the same, with moved blocks: nothing falls; one call, for_each wing; mend four copies by hand. *Tested mistakes:* module called, not installed; no gap in the drawing for height; same height for every wing; the crack left in the drawing; forgetting to fill a gap.
- `road`: towers report their id; by for_each over the links. *Tested mistakes:* asking for what the module does not report; reaching inside the module; gates that open onto a name; one arch opens the wrong way.
- `next`: point source at the folder; put the folder where the page looks. *Tested mistakes:* plan straight away; init with the old path.

### 3.8 Chapter 8
**Name** Final Infrastructure Core · **Shape** a ring climbed upwards, every sector a chapter · **Toy** light-rails · **Hidden room** the founders' page

| Tier | Where | Sector | Needs |
|---|---|---|---|
| Floor | y 80 | Thole, the prompt, volume 2208 | puzzle `ask` |
| Lake wall | x 2 to 16 | `water` | weir crest above the lake (12), main fed from it |
| Spires | y 72 | `spires` | three towers of 6, 4, 5 from the given module: one level deck |
| Names | x 55 to 61, y 69 to 54 | `lamps` | six hooks by name, brightness 5 |
| Gate | (52, 51) | `gate` | ring gate, and a main to drive it |
| Crossing | (56, 51) → 72 | `crossing` | relay on the town (74 degrees), bridge of 16, output `reach` |

**Puzzle `ask`** (*data source, provider versions*). Quest: "He is about to say yes." The terminal beside Thole shows his page `record`: 1.4, crest 9, the town among the things to add. The player's page `core` is pinned to `~> 1.4` too, and 1.4 "does not look first". Raise the constraint, `init -upgrade`, ask for `data "reach_settlement"`. Goal: a readable plan of page `core` that has found the town. Thole then cancels: `ch8.sorrel.beacon` to `ch8.thole.no`. He never applies by himself; there is no timer.

**Puzzle `ring`** (*synthesis*). Quest: "There is an empty page." An empty page, the provider block the player has just mended, all fragments from earlier chapters, `modules/tower`. Each sector is checked separately (`sectors` in `ch08.js`) and lights alone, in any order; dark parts of the ring show engraved marks (heights, names, spans). The chair is engraved STATE THE REACH: any output called `reach` will do.
- Crest 9 to 12: `LakeAboveCrest`, the main is not built, everything independent of it is (`ch8.ottoline.crest`).
- The town declared without import: `SiteOccupied`, nobody harmed (`ch8.companion.occupied`).
- Import with a wrong or missing `households`: the plan wants to change the town (`37 -> null`); the provider refuses.
- Changing from import back to data: Terraform wants to destroy the town, 2.x refuses, and the way out is `terraform state rm`. That is Idony's own move, and Nib says nothing.
- **Drift without a hint**: 40 s after the first weir stands, Small Hours adds a course by hand (event `oneMoreCourse`, a small figure waves). The next plan shows `15 -> 14`. Accepting it, reverting it and ignoring it are all safe.

Goal: five sectors, the town standing once and untouched, known by import or by data, and a plan that wants nothing (a course added by hand excepted).

**Ending** `ending(session)` returns `'import'` or `'data'` from the applied state. The final plan is read aloud by the others (`ch8.thole.review`), one line each: *only then* does the approval prompt accept input. The last apply is always run once more as a whole-Reach replay in `wave` order (weir, main, gate, bridge, in 25 s, skippable), seen from the high road, then the player walks the last 16 tiles. At the end of the street the great lamp has burnt low: the player fills it and lights it (two key presses, `beacon` in `toys/core.js`), nothing is said until its beam has come round to the outpost window, and only then does Thole speak. `ends` needs `ch8.lit`. Cinematic `cine.end.*`, epilogue A or B, last scene.

**Hidden room** A north spire of 12 reaches the founders' first page at (15, 64). Set it back to 6 for the ring.

**Map** 92 x 92 tiles, start (18,80).
```text
          #
          #
          #                   S
          #   ###!####C###S#S       #L#####E##
          #                 S
          #                  +S
          #                ++
          #                 S
      ####                   +S
      #L                   ++
      ####                  S
                             ++
                           ++
            C

                 S
    S      S     ###   S##
         @ ### !=###=PN###!
        ############################
        ############################
 S      ############################
        ############################
        ############################
        ############################
```

**Spots**

| Spot | Kind | x, y | Id | Note |
|---|---|---|---|---|
| check-floor | check | 19, 80 |  |  |
| v2208 | lore | 42, 80 | `lore.ch8.v2208` | volume 2208, returned |
| chair | npc | 44, 80 | `ch8.thole.prompt` | Thole, at the prompt; the wall of 412 dark sockets and a bare patch for 37 |
| request | look | 31, 80 |  | request 8,113, opened at last |
| core-post | post | 43, 80 | `ch8.thole.chair` | page `core` |
| window | look | 53, 80 | `ch8.sorrel.beacon` | a beacon, through the window |
| check-decks | check | 24, 72 |  |  |
| check-tier | check | 45, 51 |  |  |
| dish | look | 35, 51 |  | the core dish |
| page | lore | 15, 64 | `lore.ch8.founders` | founders' first page |
| board | lore | 74, 51 | `lore.ch8.board` | Small Hours notice board |
| end | end | 86, 51 | `end.idony.meet` |  |

**Starting pages**

Page `record`, `main.tf`
```hcl
# The complete record, as of year 61. - C.T.

terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 1.4"
    }
  }
}

resource "reach_weir" "lake" {
  site  = "weir"
  crest = 9
}

resource "reach_settlement" "small_hours" {
  name       = "Small Hours"
  site       = "small-hours"
  households = 37
}
```

Page `core`, `main.tf`
```hcl
terraform {
  required_providers {
    reach = {
      source  = "farrow/reach"
      version = "~> 1.4"
    }
  }
}
```

Page `core`, `modules/tower/main.tf`
```hcl
# The drawing, mended.

terraform {
  required_providers {
    reach = {
      source = "farrow/reach"
    }
  }
}

variable "site" {
  type = string
}

variable "height" {
  type = number
}

resource "reach_tower" "this" {
  site   = var.site
  height = var.height
}

output "id" {
  value = reach_tower.this.id
}
```

Fragments: `town`, `water`, `spires`, `import`. Tested ways:

- `ask`: newer maker, then look it up; any 2.x, and adopt the town at once. *Tested mistakes:* asking a maker that does not look; newer version without -upgrade; declaring the town (only planned).
- `ring`: know them: data; write them in: import; sector by sector, in several files. *Tested mistakes:* crest nine, as written; declaring the town without import; importing it with the wrong count; changing your mind: from import to data; a lamp for somebody nobody knows.

---

## 4. Interface and access

### 4.1 On screen
| Element | Where | Rule |
|---|---|---|
| Quest line | top left, one sentence | fades when idle; full on change, or while *look* is held |
| Icon row | top right | after 5 s without use it fades out (stays faintly visible on touch), so it hides no sign. Pointer, keyboard focus, a touch or an offered hint brings it back; the buttons stay focusable throughout |
| Hologram labels | beside the thing | laid out together each frame: they avoid each other, the drawing, bubbles, docked remarks, toasts and the quest line. A label moved away gets a leader line. Never smaller than 9.5 px |
| Interaction prompt | above the thing | key glyph of the last device used, one verb |
| Nib's hint light | on Nib | glows when a hint is available; never opens by itself |
| Checkpoint | the lamp on the coat blinks once | no text |
| Store gauge | slate header, only if the chapter has a store | `timber 12 / 20` |

No health, score, timer or minimap.

- **Inventory** (`I`): fragments (insertable), keepsakes (lore objects with their text).
- **Journal** (`J`): People · Clues (unlocked by discovery, no solutions) · Terraform (15 concepts, unlocked on *discovered*; text from the curriculum) · How this differs from real Terraform.
- **Chapter select**: visited chapters with lore 0 to 3 and hidden room found. Replaying opens a fresh session and never overwrites the running one.
- **Save**: automatic at checkpoints and after every command: `saveChapter`, position, flags, journal, stats. Three slots.

### 4.2 Keys and touch
| Action | Keys | Touch (thumb zones, 56 px targets) |
|---|---|---|
| Move, climb, crouch | arrows, WASD | left thumb: 3-way pad, slides |
| Jump, sail | Space | right, large |
| Interact, next line | E, Enter | right, above jump |
| Slate | T | top right |
| Look and measure | Q | eye button, hold |
| Hint | H | light bulb, top right |
| Inventory, journal, pause | I, J, Esc | icons, top right |
| Mute | M | "Mute everything" in the settings |

The slate on touch: editor takes the full width, a key row above the keyboard offers `{ } [ ] " = . _` and Tab, arrows by dragging on the space between the lines. Portrait: the world takes the upper 40 %, the slate the rest.

### 4.3 Options
Text size 100 to 175 % · dyslexia-friendly font (wide stack with extra letter spacing) · high contrast (flat back layers, 2 px outlines, solid ghosts) · reduced motion (no shake, no parallax, fades instead of flights, still water) · captions for sounds · hold or toggle for crouch, climb, sail, look · assisted jump (coyote × 1.8, gravity × 0.86) · unhurried mode (stampers and rising water at half speed) · on-screen controls: auto, always, never · volumes for music, effects, ambience, voices · key rebinding.
Dialogue never advances by itself. Everything in the slate works by keyboard alone and has labels for screen readers; output is a polite live region that announces the summary line first.

---

## 5. Hints, achievements, mastery

### 5.1 Hints
- Offered (Nib's light), never pushed. Triggers: 90 s near a puzzle without a new action, 3 commands with the same diagnostic summary, 3 applies without reaching the goal, 3 falls at one place (offers assisted jump, once).
- `H` opens the next tier: 1 world, 2 idea, 3 place (texts `hint.chN`). Next tier after 45 s or another failed attempt. Tier 3 also marks the file and block with a pencil dot. No tier shows a finished line of code.
- After tier 3 and 3 more failures Nib offers "Shall I read it out?": the relevant concept page of the journal opens, with its real AWS example. The player still writes the line.
- A specific diagnostic beats a hint: if the last command printed an error, the first press of `H` points Nib at that line.
- Hints cost nothing. The report shows them only as "with help".

### 5.2 Achievements (14)
| Id | Name | Condition |
|---|---|---|
| `first_light` | Properly Solid | first successful apply |
| `measure_twice` | Measure Twice | cross the gorge with a first bridge of exactly 12 |
| `overshoot` | A Very Long Reach | find the loft |
| `no_thanks` | No Is an Answer | decline an apply whose plan contained a destroy |
| `asked_nicely` | Knock First | aim the relay from a data source |
| `one_figure` | Worked Out Once | move all three waters with a single edited line |
| `nobody_moved` | Nobody Moved | clear hook three with no other lamp replaced |
| `patience` | One Writer at a Time | free the archive without force-unlock or `-lock=false` |
| `both_ways` | Which One Can You Stand On? | accept one drift and revert another in chapter 5 |
| `first_time` | Worked the First Time | build lift and pump with one apply |
| `standing` | Still Standing | four towers from one module, none destroyed |
| `next_door` | Seven Odd Rooms | all seven hidden rooms outside the library |
| `reader` | Read By: | all 24 lore pieces |
| `nothing_to_do` | Savour It | end the game with a plan that wants nothing |

The seven rooms: loft, hollow, dome, attic, cache, trophy room, founders' page. The library's alcove holds only an absence and is not counted.

### 5.3 Mastery model
Evidence is taken from commands, plans, state and world only, never from text. Each concept has three marks; the completion report shows the mark, the chapter, and "with help" if a tier 3 hint was opened in the 3 minutes before.

Event stream (one object per command): `{cmd, ok, summaries: [diagnostic summaries], plan, steps, before, after, chapter, puzzle, hintTier}`.

| Concept | Discovered | Applied independently | Mastered later |
|---|---|---|---|
| Infrastructure as code | first plan ghost seen | page edited and planned again before applying | ch 8: page split into files, or first sector from the empty page |
| Providers | `init` fails for `hashicorp/signal` | `init` ok with `vane/signal`, mast applied | ch 8: `init -upgrade` to 2.x |
| Resources | page `outpost` opened | a managed address the page did not start with is created (ch 1 `ridge`) | ch 3 east cistern, or ch 8, without tier 3 |
| Data sources | first `data` read ok | a planned value comes from a data address (ch 2 `bough` or `relay`) | ch 4 `order` or ch 8 uses a lookup |
| Variables | variable prompt shown | value supplied by file, default or `-var` | ch 7: a module input added and set per call |
| Outputs | the door refuses, or `output` run | door opens | ch 7: gate ids come from module outputs |
| Locals | fragment `local` read | one edited expression changes ≥ 3 instances in one plan | a local in state-changing use in ch 4 to 8 |
| Init | plan refused before init | `init` run right after a new provider or module, or before any refusal | ch 7 `next` or ch 8 without a refused plan first |
| Validate | first validate | a validate error followed by a clean validate, then a plan | a validate that catches an error before any plan, ch 5 or later |
| Plan | first plan | ≥ 2 plans with different results before one apply | a destroy or replace plan declined and corrected, ch 4 or later |
| Apply | first apply | after a partial failure, apply again without destroying (ch 1 store, ch 6) | ch 8: goal within 3 applies, or resumed after `LakeAboveCrest` |
| count and for_each | count-shift plan seen (last index destroyed) | hook 3 cleared and page settled | ch 5 `volume`, ch 7 or ch 8 with keyed instances, others untouched |
| State | `state list` or `state show` run, or shelves read | ch 5 `stacks` or ch 6: state command used before a correct apply | `moved`, `state mv` or `state rm` used without losing an object |
| Drift | plan shows a change nobody wrote | ch 5 `stair` settled | ch 8 `oneMoreCourse` seen and the next apply still leaves the crest above the lake |
| Remote state and locking | lock error shown | archive freed: waited, or unlocked with the right ID | no `-lock=false` from then on, and ch 7 `next` read from its backend |
| Dependencies | `ShaftFlooded` or `MainNotFound` | taut cable between lift and pump | ch 8: gate waits for the main, first apply |
| Destroy | a red ghost seen | scaffolds gone, floor kept, no fall | ch 8: a rebuild or removal with only intended deletes |
| Modules | "Module not installed", or page `modules/tower` opened | ≥ 2 instances of one module in state, decks level | ch 8 spires from the module |

Report wording: discovered = "met", applied = "used", mastered = "used again, unprompted".

---

## 6. Chapter data

### 6.1 Division
`configs/chNN.js` = truth (cloud, pages, goals). `configs/layouts.js` = place (geometry, spots). `chapters/chNN.js` = drama (art, zones, talk, triggers), described here. All three use the same ids: **site names** join sockets to objects, **spot names** join things to talk, **puzzle ids** join goals to quests.

### 6.2 Schema
```ts
type Tile = number                       // 32 px
type Rect = [x: Tile, y: Tile, w: Tile, h: Tile]
type When = (g: Game) => boolean         // small, pure, no side effects
type Act =                               // one step of a script; scripts run in order, `say` waits for the reader
  | ['say', dialogueId] | ['lore', loreId] | ['give', itemId] | ['flag', name]
  | ['quest', text] | ['event', eventId]          // eventId of configs/chNN.js
  | ['sfx', name] | ['mood', nibMood] | ['look', spot]   // Nib flies there
  | ['frame', Rect, seconds] | ['wait', seconds] | ['pose', pose]
  | ['page', wsId] | ['end', nextChapterId]

interface Game {                         // what When may read
  s: Session                             // openChapter(): cloud, ws, backends
  flags: Set<string>; items: Set<string>; done: Set<PuzzleId>
  at: { x: Tile, y: Tile }
  last: CommandEvent | null              // 5.3
}
interface Chapter {
  id, title, year?: string
  look: { palette: string[4], sky: {...}, terrain: TerrainStyle, weather: WeatherKind, darkness: 0..1, props: PropSpec[] }
  music: { mode, bpm, root, bed, voices: string[] }
  zones: { id, rect: Rect, name?: string, darkness?: number, ambience?: string, camera?: Rect }[]
  posts: { [spot]: { ws: wsId, frame: Rect } }          // slate page and camera frame
  bind: { [site]: { entity: string, style?: string } }  // renderer; geometry comes from geometry.js
  spots: { [spot]: { label?: verb, when?: When, once?: Act[], again?: Act[] } }
  triggers: { id, rect: Rect, when?: When, once?: boolean, do: Act[] }[]
  on: { event: 'command'|'applied'|'goal'|'fall'|'idle', when?: When, once?: boolean, do: Act[] }[]
  puzzles: { [puzzleId]: { quest: string, zone: string, bypass?: Rect, hints: dialogueId, solved: Act[] } }
  toy: { kind: string, ... }
  finale: Act[]
}
```
Rules for the loader: unknown ids throw at load time; a spot without an entry in `spots` still shows its note from `layouts.js` as a plain inspection; `on` handlers run top to bottom and the first match with `say` wins; generic lines (`sys.nib.*`) speak only if no chapter handler did, at most one every 20 s. `goal` is evaluated after every command, event and load, never per frame (`peek` runs a plan).

### 6.3 Runtime order per command
1. `r = ws.run(line)`; print `r.lines`; build the event (5.3).
2. If `r.plan` and no steps: show ghosts from `shapes[type](after)`. If `r.steps`: play them (2.4), then rebuild collision with `collide(layout, cloud, {gravity, passed, done})`.
3. Evaluate goals; set `done`; run `solved`, then `on`.
4. Save.

### 6.4 Chapter 1, complete
```js
import { at, lit, spans } from '../configs/geometry.js'

const ran = (g, cmd) => g.last?.cmd.startsWith(cmd) && g.last.ok
const bridge = g => at(g.s.cloud, 'reach_bridge', 'outpost-gorge')

export default {
  id: 'ch01', title: 'Forgotten Outpost', year: '72',
  look: {
    palette: ['#1b2433', '#3d4f66', '#e8a23d', '#f3e3c2'],
    sky: { top: '#141b29', bottom: '#53667f', orb: { x: 0.72, y: 0.3, r: 26, color: '#cfd8e6' }, stars: 0.35, ridges: 'terraces' },
    terrain: 'rock', weather: 'ash', darkness: 0.42,
    props: [ // [kind, x, y, options]
      ['cot', 3, 20], ['footprints', 5, 20, { to: 14 }], ['table', 7, 20], ['mug', 8, 19, { fur: true }], ['mug', 9, 19], ['calendar', 12, 18, { text: '61' }],
      ['desk', 14, 20], ['window', 10, 17, { warm: 'init' }], ['coat', 17, 18, { until: 'coat' }], ['vent', 32, 20], ['cloth-scrap', 33, 14, { float: true }],
      ['timber-rack', 38, 20], ['survey-posts', 40, 21, { count: 12 }], ['telegraph', 24, 20, { to: 52 }], ['kettle-workshop', 62, 20],
      ['rings', 77.5, 20, { radii: [3, 6, 9] }], ['vent', 89, 12], ['bench', 95, 4], ['survey-posts', 100, 13, { count: 7 }], ['way-lamp', 126, 12, { lit: false }],
    ],
  },
  music: { mode: 'aeolian', root: 'D', bpm: 56, bed: 'wind', voices: ['bell'] },

  zones: [
    { id: 'outpost', rect: [0, 13, 22, 8], name: 'The outpost', darkness: 0.55, ambience: 'indoor' },
    { id: 'yard', rect: [22, 0, 18, 21] },
    { id: 'gorge', rect: [40, 0, 12, 30], camera: [36, 12, 20, 11] },
    { id: 'sunken', rect: [52, 0, 18, 30] },
    { id: 'tower', rect: [70, 0, 14, 30], name: 'The way-tower', darkness: 0.8, ambience: 'indoor' },
    { id: 'ridge', rect: [84, 0, 23, 30] },
    { id: 'overlook', rect: [107, 0, 25, 30], darkness: 0.3 },
  ],
  posts: {
    desk: { ws: 'outpost', frame: [34, 12, 24, 12] },
    'tower-post': { ws: 'outpost', frame: [70, 11, 15, 16] },
    'ridge-post': { ws: 'outpost', frame: [92, 4, 22, 12] },
  },
  bind: {
    'outpost-gorge': { entity: 'bridge', style: 'plank' },
    'way-lamp': { entity: 'lamp', style: 'lantern' },
    'ridge-step': { entity: 'bridge', style: 'plank' },
  },
  toy: { kind: 'sail', needs: 'coat', gust: { on: 2.4, off: 1.2 } }, // wind pushes only while jump is held

  spots: {
    bed: { label: 'Look', once: [['say', 'ch1.companion.footprints']] },
    log: { label: 'Read', once: [['lore', 'lore.ch1.log']] },
    desk: { label: 'Slate', once: [['say', 'ch1.companion.scrollback'], ['flag', 'slate'], ['page', 'outpost']], again: [['page', 'outpost']] },
    coat: { label: 'Take', when: g => !g.flags.has('coat'), once: [['pose', 'dress'], ['flag', 'coat'], ['say', 'ch1.companion.coat'], ['quest', 'See what is outside.']] },
    label: { label: 'Read', when: g => g.flags.has('coat'), once: [['lore', 'lore.ch1.label']] },
    edge: { label: 'Look', once: [['say', 'ch1.companion.sockets']] },
    fragment: { label: 'Pick up', once: [['give', 'fragment.lamp']] },
    receipt: { label: 'Read', once: [['lore', 'lore.ch1.receipt'], ['mood', 'worried']] },
  },
  triggers: [
    { id: 'wake', rect: [2, 17, 6, 4], once: true, do: [['pose', 'sit'], ['wait', 0.8], ['say', 'ch1.companion.wake']] },
    { id: 'name', rect: [9, 17, 4, 4], once: true, do: [['say', 'ch1.companion.name']] },
    { id: 'door', rect: [20, 17, 2, 4], when: g => !g.flags.has('coat'), do: [['look', 'coat']] },
    { id: 'gorge', rect: [34, 14, 6, 7], once: true, do: [['frame', [36, 12, 20, 11], 2.5], ['say', 'ch1.companion.gorge'], ['quest', 'There is a page about a bridge.']] },
    { id: 'crossed', rect: [52, 17, 3, 4], once: true, do: [['say', 'ch1.companion.bridge']] },
    { id: 'dark', rect: [70, 22, 4, 5], once: true, do: [['look', 'tower-post'], ['quest', 'It is dark in the way-tower.']] },
    { id: 'gap', rect: [94, 9, 6, 4], once: true, do: [['quest', 'Another gap. No page for this one.']] },
  ],
  on: [
    { event: 'command', once: true, when: g => ran(g, 'terraform init'), do: [['sfx', 'warm'], ['say', 'ch1.companion.init']] },
    { event: 'command', once: true, when: g => ran(g, 'terraform plan'), do: [['say', 'ch1.companion.first_plan']] },
    { event: 'applied', once: true, when: g => !!bridge(g) && !spans(g.s.cloud, 'outpost-gorge', 12), do: [['say', 'ch1.companion.short']] },
  ],
  puzzles: {
    gorge: { quest: 'There is a page about a bridge.', zone: 'gorge', bypass: [52, 17, 3, 4], hints: 'hint.ch1', solved: [['mood', 'wonder'], ['quest', 'Cross.']] },
    lamp: { quest: 'It is dark in the way-tower.', zone: 'tower', bypass: [80, 9, 6, 3], hints: 'hint.ch1', solved: [['mood', 'happy'], ['quest', 'Climb.']] },
    ridge: { quest: 'Another gap. No page for this one.', zone: 'ridge', bypass: [107, 9, 3, 4], hints: 'hint.ch1', solved: [['quest', 'To the overlook.']] },
    loft: { quest: '', zone: 'sunken', bypass: [61, 15, 6, 5], hints: 'hint.ch1', solved: [['sfx', 'secret']] },
  },
  finale: [
    ['pose', 'sit'], ['sfx', 'lamp'], ['frame', [60, -20, 100, 56], 4], ['wait', 3], ['say', 'ch1.companion.end'], ['end', 'ch02'],
  ],
  // The way-lamp must still burn when the player looks back; the renderer asks the world, not a flag.
  lampStillLit: g => lit(g.s.cloud, 'way-lamp', 6),
}
```

---

## 7. Notes for the other roles

**Story.** New names used by the levels and not in the bible's table: `signal_mast` (`site`, `tone`), `data.reach_site` (`name` → `span`, `elevation`), `mortar` on `reach_tower` (`sand` cracks), `source_id` and `rate` on `reach_pump`. Ids of lore pieces are `lore.chN.*` as listed in the spot tables; texts are the ones in the bible. Quest lines above are new and short; please edit freely.

**World-only objects** (seeded, never on a page): `reach_site`, `reach_store`, `reach_shaft`, `reach_lake`.

**Deliberate provider behaviour.** Two objects of one type cannot share a site in 2.x. Renaming a resource without `moved` can therefore fail once with `SiteOccupied` when the new object is created before the old one is gone; the message says to apply again. The store behaves the same way. Real clouds do this too.

**Budget.** Target length per chapter is 10 to 15 minutes. This is an estimate from level length and number of steps; it has not been playtested.
