# The Lost Infrastructure

A mystery adventure for learning Terraform.

![Poster for The Lost Infrastructure](media/the-lost-infrastructure-poster.png)

[Watch the teaser](media/the-lost-infrastructure-teaser.mp4)

Terraform is a trademark of HashiCorp. This game is not affiliated with or endorsed by HashiCorp.

A browser adventure. A quiet region has lost its lamps, bridges and water overnight, and the slate you find can put them back. The slate holds Terraform. A bridge you describe long enough can be walked over; one that is too short is a shelf over nothing.

You need no Terraform to start and no account, cloud or installation to play.

## Setup
- To play: a current browser with ES modules and Canvas 2D.
- To develop: Node.js 22 (the version used here). There are no dependencies to install for the game, its build or the unit tests.
- For browser tests: Playwright, installed globally (`npm install -g playwright && npx playwright install chromium`).

## Play
```sh
npm start            # http://127.0.0.1:8080/
npm start 3000       # another port
```
Opening `index.html` from disk does not work, because browsers refuse modules from `file://`. The built file does (see Build).

The game saves by itself at checkpoints and after every command, in this browser's storage. There are three journeys.

## Controls
| | Keys | Touch |
|---|---|---|
| Move, climb, crouch | arrows or WASD | pad, left |
| Jump; hold in rising air to sail | Space | large button, right |
| Use, talk, next line | E or Enter | button, right |
| Slate (editor and terminal) | T | icon, top right |
| Look and measure | hold Q | eye |
| Hint | H | light bulb, top right |
| Journal, inventory | J, I | icons |
| Pause, mute | Esc, M | pause icon; sound in the settings |

In the slate, Ctrl+Enter switches between page and terminal, and Escape closes it. Type `terraform plan` to see a hologram of what would change, `terraform apply` and `yes` to make it so. Keys can be changed in the settings, next to text size, contrast, reduced motion, captions and an unhurried mode.

## This is a simulation
Everything called Terraform here runs inside the page: a parser, evaluator, graph and planner written for the game, covering a subset of the language and the CLI. It never contacts a provider, a registry or a cloud, and it cannot create or delete anything real. The `reach_*` resources exist only in the game. Wording and behaviour follow Terraform CLI 1.x; known differences are listed in [TERRAFORM_CURRICULUM.md](TERRAFORM_CURRICULUM.md) and, for players, in the journal.

This is an unofficial fan project for learning, not affiliated with or endorsed by HashiCorp. Terraform is a trademark of HashiCorp.

## Tests
```sh
npm test                               # simulator, puzzles, layouts, physics; plain Node
npm run test:browser                   # plays the game in Chromium, several browsers side by side
npm run test:browser -- ch03 --jobs=1  # only what matches, one at a time
npm run test:saga                      # one save through every chapter with a playthrough; long
```
Browser tests press real keys. Page errors, console warnings and requests to other hosts fail them. Screenshots go to `tests/browser/out/`.

## Build
```sh
npm run build        # dist/index.html
```
One file with everything in it. It makes no requests and works from `file://`.

## Deployment
Either way is static; there is no server side.

- **Single file**: put `dist/index.html` on any web host, or send it to somebody.
- **Sources**: serve the repository root as it is. `index.html`, `src/` and `styles/` are enough. `.js` files must be sent as JavaScript.
- **GitHub Pages**: in Settings > Pages, deploy from a branch, folder `/ (root)`. The live copy is at https://mohammedkhan3.github.io/TF-game/ (the path is case-sensitive). All paths are relative. To publish only the single file, use a Pages workflow that runs `npm run build` and uploads `dist/`. No such workflow is included.

A save belongs to one browser and one address; it does not follow a move to another host.

## Project map
| Path | What |
|---|---|
| `src/tf/` | the Terraform simulator: no DOM, no timers |
| `src/engine/` | loop, input, physics, camera, light, synthesised sound |
| `src/world/` | levels, entities, holograms, art |
| `src/ui/` | slate, dialogue, journal, menus, touch |
| `src/content/` | chapters, configurations, provider schema, hints, captions |
| `tests/` | unit tests, golden output of the real CLI, browser playthroughs |
| `tools/` | development server, build, golden capture |
| [ARCHITECTURE.md](ARCHITECTURE.md) | how the code fits together, level format |
| [GAME_DESIGN.md](GAME_DESIGN.md) | chapters, puzzles, interface |
| [STORY_BIBLE.md](STORY_BIBLE.md) | world, people, voices |
| [TERRAFORM_CURRICULUM.md](TERRAFORM_CURRICULUM.md) | what is taught, where, and how it differs from the real CLI |

If you enjoy it, you can [buy me a coffee](https://buy.stripe.com/9B6aEZ9XF601dmTcB7co001). Tips are optional.

## Documents
- Curriculum mapping: `TERRAFORM_CURRICULUM.md`
- Browser and unit test results: `TEST_REPORT.md`
- Judge reports: `docs/reviews/`, summarised in `REVIEW_LOG.md`

## Known limitations
- The quality gates are not all met; see `REVIEW_LOG.md`. Open work is in `TASK_BOARD.md`.
- Never played by a person. Sound has not been listened to.
- Not tried on a real graphics card, Firefox, Safari or a real phone.
- The Terraform here is a simulation. Its known differences are listed in the game and in `src/content/differences.js`.

## License and credit
Code is MIT. Story, art and media are CC BY 4.0. If you reuse them, credit **"The Lost Infrastructure by Fawzaan Khan"**. Details and exclusions: `NOTICE.md`.
