# Terraform: The Lost Infrastructure — working agreement

Browser adventure game. Plain ES modules, Canvas 2D, zero runtime dependencies, no build step for development.

## Pillars (do not trade these away)
1. **Adventure first.** It must be fun with the Terraform removed: movement, secrets, mood, mystery.
2. **The code is the world.** Puzzles are solved by the *physical result* of configuration (a bridge long enough to cross), checked against world/state. Never compare the player's text to an answer. Several solutions must work.
3. **Honest Terraform.** The simulator is a real HCL-subset parser, evaluator, graph and planner. No canned success messages. Behaviour and wording follow Terraform CLI 1.x; deliberate differences are listed in TERRAFORM_CURRICULUM.md.
4. **Plan is a hologram, apply is a transformation, mistakes are reversible.** No permanent block is ever possible.
5. **Little text, real voices.** Dialogue lines are short; no lectures; no multiple-choice quizzes.

## The six roles and what they own
| Role | Owns |
|---|---|
| Creative Director | STORY_BIBLE.md, dialogue and lore text |
| Designer | GAME_DESIGN.md, level layouts, visual language |
| Developer | src/, tests/, tools/, ARCHITECTURE.md, TEST_REPORT.md |
| Game Judge / Story Judge / Terraform Judge | docs/reviews/*, scores in REVIEW_LOG.md; judges never edit src/ |
| Orchestrator | TASK_BOARD.md, priorities, gate decisions, git |

## Rules
- Run `npm test` after touching `src/tf`; run the browser suite after touching anything else in `src`.
- Never run Terraform against a real provider or cloud. The real CLI is only used locally with the built-in `terraform_data` resource to capture golden output.
- Only the orchestrator commits and pushes.
- Never report a test or playtest that was not run.
- Playwright is installed globally: `require('playwright')` (use createRequire in ESM), `chromium.launch()`, no install step. Always use timeouts.
