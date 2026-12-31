# Terraform judge: full game (chapters 1 to 8)

Reviewed 2026-12-31 against Terraform CLI 1.17.3. No file in `src/` was changed.

| Criterion | Slice, round 2 | Full game |
|---|---|---|
| Terraform educational value | 93 | **93 / 100** |
| Technical accuracy | 92 | **88 / 100** |

**Verdict.** Every Terraform puzzle I played can be solved by understanding, in more than one way, and the player really does assemble the last configuration alone. The core workflow, providers, variables, loops, state, locking and modules are very close to the CLI. Accuracy is lower than in the slice because new features have new holes. The `import` block, which chapter 8 hands to the player, gives false successes on its most likely mistakes. So does `depends_on`, which chapter 6 is about.

**Gate:** fix F1, F2 and F3 before release. F1 and F2 are missing checks in two functions of `src/tf/config.js` plus the planner. F3 is two lines of dialogue.

## 1. What was done

- **Game, Chromium 1280x720, real slate.** Chapters 2 to 8 were played at their docks: right ways, alternatives and plausible mistakes. I used `start(..., {fresh})`, `teleport`, manual stepping and some flags. Pages were filled in at once rather than typed key by key. There were no page or console errors in the sessions that ran to the end. Three sessions stopped or went wrong because of my own scripts and were rerun.
- **Chapter 1** was not replayed. It was covered by the two slice reviews.
- **Existing suites, run by me.** `npm test`: 1038 of 1038. `tools/differential.mjs`: 955 scenarios: 865 identical, 89 disclosed, 0 undisclosed.
- **New differential scenarios: 133, 436 command lines**, only `terraform_data`. Files (temporary): `/tmp/judge-tf3/sc1.mjs` and `tail2.mjs`.

| Result | Scenarios |
|---|---|
| Identical | 93 |
| Differ only in a way the player is told about | 13 |
| Undisclosed difference | 27 (first batch 15 of 113; second batch, aimed at the holes found, 12 of 20) |

- **Source read** (tag v1.17.3): S3 backend and client, `force-unlock`, lock error text. The region check was read in `aws-sdk-go-base` (main branch).

## 2. Puzzles, as played

| Ch | Right and alternative ways that worked | Wrong ways and what happened |
|---|---|---|
| 2 | Maker added and `init`; tone stated; `data.reach_site` for the span; beacon's bearing by reference | Maker missing, wrong shape of entry, `plan` before `init`, `roots`, missing `data.`, `resource` for a beacon, bearing 90. All refused or visibly short; the errors point the right way |
| 3 | Answer at the prompt; default; one local; output | `-input=false`, `var.` and `locals.` for a local, empty output name, output not yet applied. Nib's "You haven't *said* it yet" is exactly right |
| 4 | `for_each` with `moved`; map of names; swap one key; apply again after the Correction | `count = 7`, list for `for_each`, everyone at five. All correct, but see F3 |
| 5 | Page changed to 7; `force-unlock` with the ID | Refresh-only alone, wrong lock ID, `-lock=false` (declined at the prompt), number for a string key (harmless: it is converted, as in Terraform), swapped key |
| 6 | Reference; `depends_on`; scaffolds taken off the page | Old ID, whole object, reference in quotes, no dependency, destroy answered `no`. `depends_on = [reach_pump.deep.id]` **solves the puzzle**: F2 |
| 7 | Four calls with `moved`; one call with `for_each`; output for the gates; `./modules/caretaker` | Empty call, not installed, no `height` variable, missing output, `modules/...` without `./`. All correct |
| 8 | By `data`; by `import`; import with the ID taken from a data source | Release 1.4, `init` without `-upgrade`, crest nine, town declared without import. All correct. Import mistakes: F1 |

**Guessing.** No puzzle needs it. Every number is carved, asked or shown by the hologram, and hints go from question to method.
**Progression.** Sound. References (2) lead to locals and outputs (3), then instances (4), state (5), order (6), modules (7). Chapter 8 introduces `import` and `init -upgrade`, although the curriculum says "no new concept".
**Does the player assemble a configuration?** Yes. The chapter 8 page starts with only a provider header. The finished page has two providers, a variable, two data sources or an import, a module with `for_each`, `depends_on` and an output.

## 3. Concepts

"Played" means I saw it in the game. "Rule" means I only read the evidence rule in the source. The first 15 are the core concepts; the last 3 are the additions.

| # | Concept | Discover | Investigate / experiment | Understand / apply | Master |
|---|---|---|---|---|---|
| 1 | IaC | Ch 1, slice | Ch 1, slice | Ch 1, slice | Ch 8 page from a header, played |
| 2 | Providers | Ch 2, unknown maker, played | Ch 2 error text, played | Ch 2 maker, played | Ch 8 `-upgrade`, played |
| 3 | Resources | Ch 1, slice | Ch 1, slice | Ch 3 east dial, played | Ch 8, played |
| 4 | Data sources | Ch 2 survey card, played | Ch 2 missing `data.`, played | Ch 2 bough and relay, played | Ch 8 town and fog, played |
| 5 | Variables | Ch 3 prompt, played | Ch 3 default, played | Ch 3 ask, played; precedence never needed | Ch 7 module inputs, played |
| 6 | Outputs | Ch 3 door, played | Ch 3 before apply, played | Ch 3 door, played | Ch 7 gates, played |
| 7 | Locals | Ch 3 card, played | Ch 3 `var.` for `local.`, played | Ch 3 culvert and door, played | Later chapters, rule |
| 8 | Init | Ch 1, slice | Ch 2, 5, played | Ch 7 modules, played | Ch 7 `next`, played |
| 9 | Validate | Ch 2 canopy, played | Ch 2, played | Never required | Rule only |
| 10 | Plan | Ch 1, slice | Ch 5 `7 -> 4`, played | Ch 6 four red, played | Ch 8 read aloud, played |
| 11 | Apply | Ch 1, slice | Ch 6 partial failure, played | Ch 4 again, played | Ch 8 after crest nine, played |
| 12 | State | Ch 5, played | Ch 5 `state list`, played | Ch 5, played; `state show` never needed | Ch 7 `moved`, played |
| 13 | Drift | Ch 5 stair, played | Ch 5 `-refresh-only`, played | Ch 5 both directions, played | Ch 8 extra course, rule; not played |
| 14 | Remote state, locking | Ch 5 seal, played | Ch 5 lock text and ID, played | Ch 5 force-unlock, played | Ch 7 `next`, played |
| 15 | Dependencies | Ch 6 pump, played | Ch 6 flood, played | Ch 6 cage, played; F2 | Ch 8 gate, played |
| +1 | Destroy | Ch 6 plan, played | Ch 6 `no`, played | Ch 6 scaffold, played | Optional in ch 8, rule |
| +2 | count and for_each | Ch 4, played | Ch 4 list refused, played | Ch 4 row, names, order, played; F3 | Ch 8 lamps, played |
| +3 | Modules | Ch 7, played | Ch 7 not installed, played | Ch 7 level and road, played | Ch 8 spires, played |

## 4. Defects

### Major

**F1. Mistakes in an `import` block are accepted, or silently do nothing (chapter 8).**
Chapter 8 hands out the fragment `import { to =  id = "" }`, so these are the likely first tries. All were compared with the real CLI; the first two were also played.

| Repro | Real | Simulator |
|---|---|---|
| Import block with no matching resource block, or a misspelt `to`; `plan` | `Error: Configuration for import target does not exist`, exit 1 | `No changes. Your infrastructure matches the configuration.`, exit 0 |
| `id = ""` left as found, resource block added; `validate`, `plan` | `Error: Invalid import id argument` (empty string) | `validate` succeeds. `plan` offers to **create a second town** |
| `id = null` | `Invalid import id argument` | `validate` succeeds |
| `id` taken from a resource not built yet | `Invalid import id argument` (cannot be determined until apply) | Plans a create |
| Two import blocks for one address | `Duplicate import configuration`, already in `init` | Accepted; the last one wins |
| `to = town` | `Invalid import address` | `validate` succeeds |
| `to` names a key that does not exist, or no key on a `for_each` resource | Error | The import is ignored and a create is planned |
| `terraform import terraform_data.town ID` when the block uses `count` | `Configuration for import target does not exist` | `Import successful!`, then the next plan destroys the object |

- Why it matters: it teaches that an import that does nothing succeeded, at the point where the story asks for care.
- Accept when: each row is a saved scenario with identical text and exit code. In the game, the fragment with only `to` filled in, or with no resource block, never gives `No changes` or a create.

**F2. `depends_on` accepts an attribute (chapter 6 and 8).**
- Repro: cage puzzle, `depends_on = [reach_pump.deep.id]`, then `validate` and `apply`. The same with `reach_main.trunk.id` on the chapter 8 gate. Both chapters were completed this way. The scenarios also cover `x[0].id`, the quoted form and `depends_on` in an output.
- Real: `Error: Invalid depends_on reference`. "References in depends_on must be to a whole object (resource, etc), not to an attribute of an object." Exit 1.
- Simulator: `Success! The configuration is valid.` The lift stands and Bettany praises it.
- Why it matters: the drain puzzle just before it is solved with `reach_main.feeder.id`, so this is the natural next try. The player leaves with a form that fails everywhere else.
- Accept when: all five variants are identical and the cage does not open with `.id`.

### Medium

**F3. Chapter 4 says lamps were renumbered when none were.**
- Repro: line page, `count = 7`, apply. The plan shows only `reach_lamp.line[7]` destroyed; the other seven keep their address, site and ID.
- Bettany: "Now four thinks it's three, and the last one's in the bin." Nib: "Nobody moved, and everyone's somebody else."
- The first half is false for this page. Lamp four is still `line[3]`. Renumbering happens when an item is taken from the middle of a **list** that `count` runs over, and no puzzle shows that.
- Accept when: the lines describe what the plan shows (the last one goes, never the third), or the page counts over a list so that the shift is real and visible.

**F4. The backend region would be refused.**
- `backend "s3"` in the archive page and in `next/` has `region = "farrow"`. `s3` is a real backend, so "the makers are invented" does not cover it.
- Real, from the source, not run: `init` stops with `Invalid region value`, "Invalid AWS Region: farrow", unless `skip_region_validation = true`.
- Simulator: `Successfully configured the backend "s3"!`
- Accept when: the pages use a real region, or set `skip_region_validation = true` (then supported by the simulator), or the differences page says so.

### Minor

| # | Repro | Real | Simulator | Accept when |
|---|---|---|---|---|
| F5 | `moved` with `from = x.a.id`; or from a resource to a module | `Invalid address`; `Invalid "moved" addresses` | `validate` succeeds | Identical |
| F6 | `moved` to an address that has no block | "(because A was moved to B, which is not in configuration)" and "(moved from A)" | "(because B is not in configuration)" | Identical |
| F7 | `moved` whose source still has a block, in state; `plan` | Prints a `Refreshing state...` line before the error | Line missing | Identical |
| F8 | Import block without `id` | `Invalid import block`: at least one of 'id' or 'identity' | `Missing required argument` | Identical |
| F9 | `to` in quotes | `Invalid import address`, and a longer second error | Only a shortened second error | Identical |
| F10 | `terraform import data.x.y z` | One-line error, "Importing into a data resource is not allowed." | A box titled `Invalid address`, other words | Identical |
| F11 | Two calls with the same module name, or `module ""` as the slip has it | `init` starts the module step; `validate` does not add `Module not installed` | `init` prints the "encountered problems during initialisation" preamble; `validate` adds the extra error | Identical |
| F12 | `source = var.s` in a module call | `Unknown module source`, mentioning const variables | `Variables not allowed` and a second error | Identical, or disclosed |
| F13 | Cycle of three | Members in the order a, c, b (six runs of six) | Another order | Identical, or disclosed |
| F14 | `TF_VAR_level=7 terraform plan` | Works | "command not found". The journal says the environment is one of the sources of a value, but the slate has none | One sentence in "A small shell" |
| F15 | Import block with `for_each` | Works | Correctly "not supported in this simulator", then a second, false error about `to` | Only the first error |

## 5. Player-visible text

- Read: all 18 journal concepts, the differences page, hints, remarks and papers of chapters 2 to 8, as far as they state something about Terraform.
- **False: F3 only.** F4 is a false success rather than a false sentence.
- Checked and good: the lock advice (ask first, force only a dead run), "So the book knows now. The page doesn't", "The drawing has the crack", "You can only see what a drawing chooses to report", "Looking changes nothing".
- Provider, lock file, S3 lock and `force-unlock` wording agree with the source files I read.

## 6. Educational value: why 93

- Strong: drift is solved once by changing the page and once by trusting it. The Correction shows two pages on one state. `import` and `data` lead to two endings with the right meaning.
- F2 lets a wrong form pass as understanding (-2).
- The shift of `count` indexes, the main reason for `for_each`, is told wrongly and never shown (-2).
- Variable precedence is in the journal but no puzzle needs it (-1).
- `validate` is never needed, and `state show` only offered (-1).
- `import` is new in the last chapter, and its error feedback is the weakest of the game (-1).

## 7. Accuracy: why 88

100 means no false statement and no undisclosed divergence that a player would plausibly meet. F1 to F4 and F11 are such cases. F1 costs most, because it is a family of false successes on a block the game hands out.
With F1 to F4 fixed and their scenarios saved: about 96. With F5 to F15 fixed or disclosed as well: 99 to 100.

## 8. Not tested

- Walking between docks, bypasses and touch: other judges.
- `farrow/reach`, `vane/signal` and the S3 backend cannot run in the real CLI. For those I only have the source and the project's own notes.
- In chapter 7 I triggered the caretaker folder by calling its event, not by picking it up. In chapter 3 I did not create a `terraform.tfvars` through the slate.
- Letting Ottoline finish (the unforced way) and changing from import to data in chapter 8 were not played; the project's own tests cover both.
