# Terraform judge: full game, round 2

Reviewed 2026-12-31 against Terraform CLI 1.17.3. Build `/tmp/judge-build` (its `src/` matched the live repo). Only this file was written in the repo.

| Criterion | Round 1 | Round 2 | Gate |
|---|---|---|---|
| Terraform educational value | 93 | **95 / 100** | 95: met, narrowly |
| Technical accuracy | 88 | **95 / 100** | 100: **not met** |

## 1. What was run
- `npm test` (frozen build): 1473 pass, 0 fail.
- `tools/differential.mjs` with the real CLI: 1517 scenarios, 1284 identical, 232 disclosed, 0 undisclosed.
- My round 1 scenarios rerun (133).
- About 150 new scenarios, `terraform_data` only, fresh `/tmp` directories (`/tmp/judge-tf4/n1.mjs`, `n2.mjs`, `q.mjs`, `t*.mjs`).
- Chromium: chapter 3 culvert with a bad `terraform.tfvars`, and chapter 6 `depends_on` with `.id`. No page or console errors.

## 2. F1 to F15
| # | Status | Evidence |
|---|---|---|
| F1 import mistakes | Fixed | Round 1 import scenarios match, apart from repeated or second messages and help text. New cases (missing module or key, unknown id, data source, child module, CLI forms) match. Not replayed in chapter 8. |
| F2 `depends_on` attribute | Fixed | Scenarios identical, including output and module; chapter 6 cage now refuses `.id` in Chromium. |
| F3 renumbering line | Fixed in code | `ch04.js` says it only when a lamp's site really changes. Not replayed. |
| F4 backend region | Fixed | Pages use `eu-west-1`. |
| F5 to F14 | Fixed or disclosed | Round 1 and new scenarios match, apart from repeated messages. |
| F15 import `for_each` | Fixed | One "not supported" error; disclosed. |

## 3. Remaining defects (all undisclosed)

**N1. Major: a block in a `.tfvars` file is silently ignored.** The slate reads only the attributes (`src/tf/cli.js`, `fromFile`).
- Repro: variable with a default; `terraform.tfvars` containing `variable "cistern_level" { default = 6 }`, or `cistern_level { value = 6 }`, or `locals { cistern_level = 6 }`; `apply`.
- Real: `Variable declaration in .tfvars file` or `Unexpected "..." block`, exit 1.
- Simulator: apply succeeds with the default. In Chromium, chapter 3 created three cisterns and solved `culvert` and `ask` with the broken file present.
- Without a default, `plan` reports only "No value for required variable" for the block forms; the real cause is missing.
- The file is made with the slate's own "+" button.

**N2. Medium: `validate` does not check `.tfvars` values.** `cistern_level = six`, `= var.x`, `= local.b`, `= upper("x")`: real `validate` fails (`Variables not allowed`, `Function calls not allowed`); the simulator says `Success!`. `plan` and `apply` do report them.

**N3. Medium: a missing provider alias in a module call is accepted.** `providers = { terraform = terraform.x }` with no such alias. Real: `missing provider ...x`, exit 1. Simulator: valid with warnings, and it plans the create.

**N4. Minor: unknown argument in a `provider` block.** `provider "terraform" { region = "x" }`: real `validate` says `Unsupported argument`; simulator says `Success!` (plan then fails). Tested only with the built-in provider.

**N5. Minor: file loading.**
- `override.tf` redefining a resource: real merges it; simulator reports `Duplicate resource`.
- `.hidden.tf`: real ignores it; simulator parses it.
- `*.tf.json`, `*.tfvars.json`, `*.auto.tfvars.json` are ignored silently, and `-var-file=v.json` is a parse error. The slate cannot create these names.

**N6. Minor: `prevent_destroy` error on `plan`.** Real prints the planned actions, "Terraform planned the following actions, but then encountered a problem", then the error. The simulator omits the preview.

**N7. Trivial.** Where the CLI gives a second, different error (blank `to =`, `prevent_destroy = var.p`, newline in a string, `;` between arguments) the simulator gives only the first. The differences page covers this for syntax errors only. `init -migrate-state` with no answer and an out-of-range module index are worded slightly differently.

Honest "not supported" answers (`identity`, `ephemeral`, `connection`, `yamlencode`, `issensitive`, `removed`, import `provider`) were not counted as defects. Real Terraform rejects import `provider` here for another reason.

**Accept when:** N1 to N4 are identical as saved scenarios; N5 and N6 are identical or listed on the differences page.

## 4. Scores
- **Educational 95.** F2 and F3 no longer teach anything false, and import mistakes now get real errors. Deductions: variable precedence is never needed (-1); `validate` is never needed and `state show` only offered (-1); `import` arrives only in the last chapter (-1); N1 and N2 can let a wrong `.tfvars` look right (-2).
- **Accuracy 95.** The gate requires no false success and no undisclosed divergence a player could plausibly meet. N1 is a false success that reaches a solved puzzle; N2 and N3 are false successes too.

## 5. Not verified
- No full playthrough this round; the educational score relies on round 1 play.
- Chapter 8 import fragment, chapter 4 line and the Correction cutscene were not replayed.
- Invented providers, the S3 backend and `force-unlock` against a held lock cannot run in the real CLI; source was not reread.
- `console` differs from a piped real console and was not compared.
- The browser test suite was not run.
