# Terraform judge: vertical slice (chapter 1), round 2

Reviewed 2026-12-31 against Terraform CLI 1.17.3. No file in `src/` was changed.

| Criterion | Round 1 | Round 2 |
|---|---|---|
| Terraform educational value | 87 | **93 / 100** |
| Technical accuracy | 82 | **92 / 100** |

**Verdict.** Every defect from round 1 is fixed or disclosed to the player. The core loop, the plan text and the error text are now very close to the CLI. New scenarios found three reachable major defects: a second `required_providers` block is accepted, the page in `next/` gives wrong answers, and the slate drops commands after `&&` in lines that start with `ls`, `cat` or `cd`.

**Full production: yes, it may start**, on one condition: U1 to U4 are fixed before chapter 2 is accepted. All are local fixes. U1 and U4 concern `required_providers`, which chapter 2's first puzzle is about.

## 1. What was done

- **Game, Chromium 1280x720.** Four scripted sessions, about 90 typed commands, with page edits, new files, the journal and the differences page. No page or console errors in the three sessions that ran to the end. One session stopped on a mistake in my script and was rerun. I used coat and slate flags and `teleport`, so I did not walk the chapter by hand.
- **Existing suites, run by me.** `npm test`: 852 of 852. `run.mjs ch01`: 5 of 5, including the keys-only playthrough. `tools/differential.mjs`: 570 scenarios, 496 identical, 74 disclosed, 0 undisclosed (real CLI output partly from its cache).
- **New differential scenarios: 126, 383 command lines.** Files: `/tmp/judge-tf2/s1.mjs`, `s2.mjs`, `s3.mjs` (temporary).

| Result | Scenarios |
|---|---|
| Identical | 95 |
| Differ only in a way the player is told about, or that the slate cannot reach (`.tf.json`) | 10 |
| Undisclosed difference | 21 |

- **Names.** All real functions (119, plain and `core::`), 27 commands and 172 command options were tried. None is reported as non-existent, except two obscure `init` options (U12).
- **Limits.** `farrow/reach` cannot run in the real CLI. `init` with the `s3` backend was not run for real.
- **Network.** Asking the real CLI for the help of every command made it try `app.terraform.io` four times and HashiCorp's version check once. The sandbox refused all five. No provider was fetched, and nothing but `terraform_data` was applied.

## 2. Round 1 defects

| Defect | Status | Evidence |
|---|---|---|
| T1 dropped arguments | **Fixed for `terraform` lines** | `init foo` exits 1 with the real text. `terraform init && terraform plan` runs both. A pipe runs nothing and says so. Remainder: U3 |
| T2 `validate` before `init` | **Fixed** | `Missing required provider`; Nib reacts |
| T3 real features "do not exist" | **Fixed** | "Not supported in this simulator" for functions, commands, flags, `provisioner`, `dynamic`, `ephemeral`, `action`, `cloud`, provider functions |
| T4 AWS "does not exist" | **Fixed** | "hashicorp/aws is a real provider, but it is not supported in this simulator" |
| T5 index on a single resource | **Fixed** | `Unexpected resource instance key` |
| T6 to T17, T19, T20 | **Fixed** | Project scenarios identical or disclosed; T6 and T16 also seen in the game |
| T18 long fractions | **Disclosed** | "Numbers" on the differences page |
| K1 to K4 | **Fixed** | Project scenarios identical; `Applied changes may be incomplete` seen in the game |
| K5 `resource "reach_site"` | **Fixed** | Suggests the data source |
| P1 differences page | **Fixed** | Opens from the slate and the journal; 13 entries. One entry is false: U3 |
| P2 answer `y` | **Fixed** | "It wants the whole word. All three letters." The No mark now needs a real `no` (read in source) |
| P3 "which line" | **Fixed** | Errors without a line get "what it went looking for" |
| P4 scrollback durations | Unchanged | Accepted as fiction |

## 3. Remaining defects

### Major

**U1. A second `required_providers` block is accepted.**
- Repro: after `init`, make `lamps.tf` with its own `terraform { required_providers { reach = ... } }` header and a lamp. Run `init`, then `apply`. Or paste the header twice into `main.tf` and run `validate`.
- Real: `Error: Duplicate required providers configuration` ("A module may have only one required providers configuration..."), exit 1.
- Simulator: `Success! The configuration is valid.` The lamp is built.
- Why it matters: it is a false success on a natural action. The journal's Init page now shows "A complete file", which invites a copy. Pasting that page gives the right refusal for `hashicorp/random`, but never mentions the real mistake.
- Accept when: `validate`, `plan` and `init` give the real error, in one file and across two, with a saved scenario for each.

**U2. The page in `next/` gives wrong answers before `init`.** It opens once the first bridge stands.
- Repro: `cd next`, then `terraform plan`, `state list`, `output` or `show`.
- Real, on the same file: `Error: Backend initialization required, please run "terraform init"`, exit 1. `apply` and `destroy` say the same.
- Simulator: `plan`, `apply` and `destroy` say `Module not installed`. `state list` says `No state file was found!`. `output` warns `No outputs found` and `show` prints `No state.`, both exit 0.
- Why it matters: "no state" is untrue. The state is in the remote backend, which the story relies on later. `validate` is correct.
- Accept when: the scenario `next-page` (this `main.tf`, no `init`) is identical for `validate plan apply destroy refresh output show`, `state list`, `state show`, `state rm`, `taint`. An error that is only reachable after a failed `init` may stay as it is.

**U3. The slate drops commands after `ls`, `cat` and `cd`.**
- Repro and result:
  - `cat main.tf && terraform plan` prints the file. The plan never runs, and nothing says so.
  - `ls && terraform validate` prints `(empty)`. So does `ls -la`.
  - `clear; terraform validate` gives `clear;: command not found`.
- The differences page says "The slate understands &&, ||, ; and # comments, as a shell does." That is false for these lines.
- `cd` reads only its first word (source: `submit` in `src/ui/slate.js`). My test of `cd next && ...` ran before `next/` was open.
- Accept when: every line goes through the same splitter. Built-ins either chain or the whole line is refused with a message. `ls -la` lists files or refuses the option.

### Minor

| # | Repro | Real | Simulator | Accept when |
|---|---|---|---|---|
| U4 | Mistakes in a `required_providers` entry: bad version, bad source, misspelt key | Points at the wrong line itself. `This string is not a valid version constraint.` `farrow reach` gives `Invalid provider type` | Points at the first line of the entry. `This string does not use correct version constraint syntax.` `Invalid provider source string` | Scenarios `req-prov-bad-version`, `-bad-source`, `-source-url`, `-extra`, `-version-var` identical |
| U5 | `reach {` instead of `reach = {` | `Unexpected "reach" block` | Ignores it and asks for `hashicorp/reach` | Identical. **Must be fixed with U4, before chapter 2** |
| U6 | `terraform status` | `Did you mean "state"?` | `Did you mean "stacks"?`, a command the slate does not have | Identical |
| U7 | `terraform apply main.tf` | The file is not a valid plan (zip error) | `stat main.tf: no such file or directory`; the file exists | An existing file is never called missing |
| U8 | `length = 50`, `brightness = 12` | `with reach_bridge.gorge,` before the `on` line. From memory; `terraform_data` cannot show it | No `with` line for provider value errors at validate and plan. Apply errors have it | Line present |
| U9 | `input = (6 * 2` | Shows source line 2 and the next | Leaves out line 2, where the mistake is | Identical |
| U10 | `"${var}"` | A second error about an empty variable name | `Invalid reference` only | Identical, or the Errors entry covers it |
| U11 | `terraform` alone | Exit 127, so `&&` stops | Exit 0, so the next command runs | Exit 127 |
| U12 | `init -enable-pluggable-state-storage-experiment`, `init -state-provider-lock-file` | Real options | `flag provided but not defined` | On the list of real options |
| U13 | File that starts with a byte order mark | Accepted | `Invalid character` | Accepted |
| U14 | `provider = "reach.x"`; `-var gap 9`; a whole `terraform_data` as a value | Deprecation warning; `Invalid -var option`; includes `store = null` | Other error; one of two errors; no `store` | Fixed or disclosed |
| U15 | `terraform "x" {` with `validate` | Same error three times | Once. The page mentions repeats only for `init` | Entry says "some commands" |

## 4. Player-visible text

I read all chapter 1 dialogue, hints, items, papers and system lines, the journal entries and the differences page.

- **One false statement:** the shell entry (U3).
- Checked and true: `terraform console 1 + 2` is refused by the real CLI; the entries on numbers and division by zero, repeated `init` errors, lock file shape, and missing features.
- The journal texts on init, plan, apply, resources, validate, destroy, state and variable precedence are correct. The code examples are plausible for their real providers, but I did not run them.

## 5. Educational value

Better than round 1:
- Nib now links "makers" to *Providers* at the first refusal, and the Init page has a complete minimal file.
- "Real things cost money" covers cost and credentials.
- The great lamp makes the player write a second block type from nothing and give back oil by changing another resource. That teaches shared limits and partial failure through the world.
- Answers other than `yes` now teach the CLI's rule.

What still costs points:
1. The header is given and never touched, and U1 teaches that every file may have its own (-3).
2. `state list` is a chip, but nothing asks why Terraform knows the bridge exists (-2).
3. No puzzle needs `validate` or `destroy`, though the report lists both as chapter concepts (-2).

**Could the player write a real configuration afterwards?** Yes, for one provider and a few resources in one file. Splitting it into several files would probably fail on the first real run, because of U1.

## 6. Why 92 and not more

By the strict rule, 100 needs no false statement and no undisclosed divergence that a chapter 1 player would plausibly meet. U1, U2, U3, U6, U7 and U8 are such cases. U4 and U5 need an edit to a header the chapter never asks the player to touch.

- U1 to U3 fixed, with their scenarios saved: about 96.
- U4 to U9 as well: about 99.
- 100 also needs U10 to U15 fixed or disclosed.
