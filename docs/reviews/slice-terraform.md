# Terraform judge: vertical slice (chapter 1)

Reviewed 2026-12-31 against Terraform CLI 1.17.3. No file in `src/` was changed.

| Criterion | Score |
|---|---|
| Terraform educational value | **87 / 100** |
| Technical accuracy | **82 / 100** |

**Verdict.** The core loop (init, plan, apply, update, replace, destroy, state) is real evaluation and matches the CLI almost line for line. No journal text, hint or line of dialogue teaches a false Terraform concept. Accuracy is held down by three groups of defects a player can reach: commands that silently drop arguments, a wrong first error from `validate`, and real Terraform features reported as non-existent. The last breaks our own rule in TERRAFORM_CURRICULUM.md 4.9.

## 1. What was done

- **Game, Chromium 1280x720.** Two sessions with typed commands and edited pages (about 75 commands), no page or console errors. The first walked from New Game to the gorge with real keys. The second set the coat and slate flags and used `teleport` between the gorge, tower and ridge. I did not walk the whole chapter by hand.
- **Existing browser suite.** `run.mjs ch01`: 5 of 5 passed, including the keys-only playthrough to the report. `npm test`: 337 of 337 passed.
- **Differential run, simulator against the real CLI.** 166 scenarios, each running several commands, using `terraform_data` and no external provider. Text and exit codes were compared after normalising ids, blank lines and progress order. **101 were identical, 65 differed.** Of the 65:
  - 13 differ only because real `init` prints structural errors twice (disclosed in ARCHITECTURE.md).
  - 6 differ because only the first syntax error is reported (also disclosed there).
  - A few come from my harness: `console -no-color`, and end of input at a prompt.
  - The rest are the defects below, or shortened help text.
- **Functions.** All 119 names from the real `metadata functions -json` were tried in the simulator.
- **Game provider.** `farrow/reach` cannot run in the real CLI. Its messages were checked against strings in the 1.17.3 binary, or are marked as not reproduced.

"Disclosed" below means the player is told. ARCHITECTURE.md is a developer document and does not count.

## 2. What is right

- Before `init`, `plan` refuses with the real message. `init` writes a lock file; a second `init` reuses it.
- `length 4 -> 12` is an in-place update; changing `site` shows `# forces replacement`; removing the block shows `(because reach_bridge.gorge is not in configuration)`.
- Only `yes` approves. `y`, `YES`, `no` and empty input cancel, as in the CLI.
- Count and for_each changes, `moved`, `-replace`, `create_before_destroy`, `prevent_destroy`, `ignore_changes`, saved and stale plans, partial failure, variable precedence, cycles and nested diffs were all identical.
- Solutions are judged by the world: `12`, `"12"`, `6 * 2` and `var.n` are all accepted.
- Provider errors at apply (`NotEnoughInStore`, `SiteOccupied`) honestly show that a good plan can still fail.
- "Restore this place" says "Real infrastructure has no such button."

## 3. Defects

### Major

**T1. `init` and `validate` ignore extra arguments and report success.**
- Repro: `terraform init && terraform plan` in the slate. Also `terraform init foo`, `terraform validate foo`.
- Real: a shell runs both commands. `terraform init foo` fails with `No positional arguments are expected`; `validate foo` fails with `Failed to read module directory`. Exit 1 for both.
- Simulator: runs `init` only, prints success, exit 0. The plan never runs and nothing says so. `terraform plan && terraform apply` gives `Too many command line arguments`, and `plan;` gives `no command named "plan;"`.
- Source: `cmdInit` and `cmdValidate` in `src/tf/cli.js` take no `args`; `submit` in `src/ui/slate.js` does not handle shell operators.

**T2. `validate` before `init` gives the wrong error.**
- Repro: press the `validate` chip first on the untouched chapter 1 page.
- Real (run with only a `required_providers` block for `farrow/reach`): `Error: Missing required provider`, then `This configuration requires provider registry.terraform.io/farrow/reach, but that provider isn't available. You may be able to install it automatically by running: terraform init`.
- Simulator: `Error: Inconsistent dependency lock file`, which is the message for `plan`.
- Source: `cmdValidate` calls `checkProviders`. Nib's line for this moment matches `/lock file/` in `chapters/ch01.js`, so it must be widened with the fix.

**T3. Real features are reported as non-existent.** Curriculum 4.9 requires "not supported in this simulator" and says "Never report it as a Terraform error".
- **Functions:** 50 of 119 real functions give `There is no function named "timestamp"`. Others include `md5`, `sha256`, `file`, `templatefile`, `base64encode`, `yamlencode`, `formatdate`, `chomp`, `indent`, `transpose`, `uuid`. `md5` even suggests `max`.
- **Commands:** `workspace`, `get`, `test`, `login`, `metadata` and others give `Terraform has no command named "workspace"`. `-chdir=x` is treated as a command name.
- **Flags:** `plan -json`, `plan -generate-config-out`, `init -get`, `init -lockfile` give `flag provided but not defined`.
- **Blocks:** `provisioner`, `dynamic` and `ephemeral` give `Blocks of type "provisioner" are not expected here`. `provider::reach::foo()` gives `Missing newline after argument`.
- `removed` is the good example: it says the block "is not available in this environment".

**T4. The game says the AWS provider does not exist.**
- Repro: paste the journal's own `aws_s3_bucket` example ("Outside the Reach") into `main.tf`, then `terraform init`.
- Simulator: `provider registry registry.terraform.io does not have a provider named registry.terraform.io/hashicorp/aws`.
- Real: that provider exists on the registry; the journal itself uses it. This is a false statement about the real world, on the most natural experiment a curious player can make.
- Source: `initProviders` in `src/tf/cli.js`.

**T5. `validate` accepts an index on a single resource.**
- Repro: `output "n" { value = reach_bridge.gorge[0].length }`, then `validate`.
- Real: `Error: Unexpected resource instance key`, exit 1, at validate and at plan.
- Simulator: `Success! The configuration is valid.` Plan then fails with a different error, `Invalid index`.

### Minor

| # | Repro | Real | Simulator |
|---|---|---|---|
| T6 | Second `terraform init` | 1.17.3 contains only `- Reusing version %s of %s from the dependency lock file` (binary string; also curriculum 4.5) | `- Reusing previous version of farrow/reach from…` |
| T7 | `input = 1,` | `Unexpected comma after argument` | `Missing newline after argument` |
| T8 | `;`, or backticks | Explains the character and what to use instead | `This character is not used within the language.` |
| T9 | Two arguments in a one-line block; `resource "t" "n" = {` | Same error, current wording | Different detail text |
| T10 | `type = "number"` | `Invalid legacy variable type hint` | `Invalid quoted type constraints`, with 0.11 wording |
| T11 | `input = "${4}"` | The number `4` | The string `"4"` |
| T12 | `plan -out=x` with no changes | Ends after "no changes are needed" | Also prints "Saved the plan to: x" |
| T13 | `apply` in an empty directory | "Apply requires configuration to be present…" | The `plan` wording |
| T14 | Wrong value typed at a variable prompt | "set using an interactive prompt" | "set using interactive input" |
| T15 | `apply -auto-approve` with an invalid variable value | The error only | Adds "Planning failed…" |
| T16 | `init` in `next/` | Two errors, and a `- caretaker in` line | One error, no line |
| T17 | `-var "gap = 3"` | `Invalid -var option`, names the trailing space | `Value for undeclared variable` |
| T18 | `output "x" { value = 1/3 }` | About 150 digits | 16 digits (undisclosed to the player) |
| T19 | `fmt -diff` | Prints a diff | Prints the file name only |
| T20 | `check` block without a valid `assert`; a constant `precondition` | `init` refuses | `init` succeeds; `validate` or `plan` catches it later |

Attribute range errors, and setting `id`, are shown without a `with reach_bridge.gorge,` line. From memory, real providers include it. I could not reproduce that with `terraform_data`.

### Known before this review, confirmed and scored

| # | Behaviour | Severity |
|---|---|---|
| K1 | `-auto-approve` prints plan warnings before the work; the CLI prints them after | Minor |
| K2 | `apply -target` and `destroy -target` lack `Applied changes may be incomplete`. That warning is the lesson about `-target` | Minor, highest of this group |
| K3 | `destroy -target` lists outputs; the CLI does not | Minor |
| K4 | A misspelt tfvars name plus a missing variable hides the `Value for undeclared variable` warning, which explains the failure. Real `init` also prints it | Minor |
| K5 | `resource "reach_site"` has no `Did you intend to use the data source` hint (string is in the binary). It suggests `reach_gate`, which misleads | Minor in ch 1, major in ch 2 |

### Player-visible text

All chapter 1 dialogue, hints, items, papers, system lines and the 18 journal entries were read.

| # | Text | Problem | Severity |
|---|---|---|---|
| P1 | The page "How this differs from real Terraform" is missing | Required by curriculum 4.9 and GAME_DESIGN.md. The `simulation` note covers fictional providers and no network. It does not cover partial language support, placeholder hashes, invented durations or fixed order | Major |
| P2 | Typing `y` gets "No is a perfectly good answer." | The player meant yes. The CLI's lesson, that only `yes` counts, is contradicted by the companion. By reading the source, `y` also earns the "No Is an Answer" mark on a destroy plan | Minor |
| P3 | "It's telling you which line." after `state list` with no state, after `init` with an unknown provider | Those errors have no line | Minor |
| P4 | Scrollback `[10y11m elapsed]`, `[11y elapsed]` | 1.17.3 prints `[00m10s elapsed]`. Acceptable as fiction | Trivial |

## 4. Could the player write a real configuration afterwards?

**Mostly yes, for one simple resource.**

- **They can:** write a `resource` block from nothing (the ridge requires it), explain type and name, run the loop in order, read `+ ~ - -/+` and the summary line, predict that a second apply does nothing, and recover from a failed apply.
- **They would stall on:**
  1. **Providers.** `help` and Nib say "makers"; the word "provider" is only met inside errors, and its journal page belongs to chapter 2. The `terraform { required_providers }` block is given and never touched.
  2. **Starting a directory.** No journal example for chapter 1 is a complete file with both a provider requirement and a resource.
  3. **Why Terraform knows the bridge exists.** `state list` is a chip, but nothing asks the player to use it.
  4. **Real consequences.** Cost, credentials and slow operations are not mentioned. That is reasonable for a first chapter, but belongs on the P1 page.

`validate` and `destroy` are listed in the report but no puzzle needs them.

## 5. Improvements and acceptance criteria

1. **T1.** `init foo` and `validate foo` exit 1 with the real text. A line with `&&`, `;` or `|` either runs as a shell would, or prints a slate message that chaining is not supported and runs nothing.
2. **T2.** `validate` with no lock file prints `Missing required provider`, matching a new golden case captured with a `required_providers` block only. Nib still reacts.
3. **T3.** Every name in `metadata functions -json`, every real command, documented flag and block type either works or says "not supported in this simulator". A unit test reads a stored list and fails if any gets "There is no function named", "has no command named", "not defined" or "not expected here".
4. **T4.** `init` for a provider outside the game says that this simulator has only the Reach's own providers and that the provider may exist on the real registry. It never claims the registry lacks it.
5. **T5.** Indexing a resource without `count` or `for_each` fails at `validate` with `Unexpected resource instance key`. Add a golden case.
6. **P1.** The page is reachable from the journal in chapter 1 and covers every row of curriculum 4.9 that needs a notice, plus number precision.
7. **P2, P3.** Input other than `yes` or `no` gets a line saying only `yes` counts, and no mark. The "which line" remark is used only when a diagnostic has a line.
8. **T6 to T20, K1 to K5.** Each gets a golden case that passes, or a row on the P1 page.
9. **Transfer.** After the first `init`, one journal page uses the word "provider" for "makers" and shows a complete minimal file. Check: a tester who finished chapter 1 can write a file with `required_providers` and one resource that passes `validate` in the real CLI, without help.

Fixing T1 to T5 and P1 would put accuracy in the low 90s. A score of 100 also needs every minor row fixed or told to the player.
