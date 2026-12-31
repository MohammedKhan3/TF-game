# Architecture

```
index.html, styles/*.css
src/
  main.js            boot
  tf/                Terraform simulator. Pure JS: no DOM, no timers, deterministic. Runs in Node.
  engine/            loop, input, physics, camera, particles, lighting, procedural audio
  world/             level loader, entities, binding between simulator and entities
  ui/                DOM overlays: terminal/editor, dialogue, inventory, journal, menus, touch, HUD
  content/           data: provider schema, chapters, dialogue, journal, achievements
tests/unit           node --test
tests/golden         real `terraform` CLI output captured with built-in terraform_data
tests/browser        Playwright: plays the actual game
tools/               serve.mjs, build.mjs (single-file dist/index.html), capture-golden.mjs
```

## Data flow
Player edits HCL text -> `Workspace.run("terraform plan")` -> plan object -> world draws holograms on bound entities
-> `terraform apply` + `yes` -> ordered apply steps -> world animates each step in that order -> entity physics change.
The world is a *view* of the simulated cloud. A puzzle is complete when a predicate over world/state/outputs holds.

## Simulator contract (src/tf/index.js)
```js
import { Workspace, Cloud, Backend, parseHCL } from './tf/index.js'

const cloud = new Cloud()              // "what really exists": Map id -> {id, type, provider, attrs}. Shared by workspaces.
cloud.seed(type, attrs, id?)           // pre-existing object nobody manages (for data sources / import)
cloud.mutate(id, patch); cloud.remove(id)   // out-of-band change = drift

const ws = new Workspace({
  files: { 'main.tf': '...', 'variables.tf': '...', 'terraform.tfvars': '...', 'modules/lamp/main.tf': '...' },
  registry,                            // provider schemas, see below
  cloud, backends,                     // backends: Map key -> Backend (remote state store with lock)
  who: 'player@slate'
})
ws.setFile(name, text); ws.files
const r = ws.run('terraform plan')     // any command line, options such as -var, -target, -out, -auto-approve, -replace, -refresh-only
r = { ok, command, lines:[{text, cls}], prompt?:{message, kind}, plan?, steps?, diagnostics?:[{severity,summary,detail,file,line,snippet}], outputs? }
ws.answer('yes')                       // answers r.prompt (apply/destroy approval, missing variable value)
plan = { actions:[{address, type, name, key, module, action:'create'|'update'|'replace'|'delete'|'read'|'no-op', before, after, unknown:[path], replacePaths, reason}], outputs, drift:[...], summary:{add,change,destroy} }
steps = [{address, type, action, id, attrs, wave, deps:[address]}]   // in dependency order; same wave = may run in parallel
ws.state                               // {serial, lineage, resources:[...], outputs}   JSON-serialisable
ws.serialize() / Workspace.restore(data, {registry, cloud, backends})   // same for Cloud and Backend
```
Apply commits atomically inside the simulator and returns `steps`; the game animates them afterwards. If a provider rule fails
mid-apply (`failWhen`), earlier steps remain in state, exactly as Terraform behaves.

### Provider registry (content/provider.js)
```js
registry = { 'namespace/name': { version:'2.1.0', versions:[...], configSchema:{ region:{type:'string',required:true} },
  resources: { some_type: { attrs: { length:{type:'number', required:true, forceNew?:true, default?, computed?:true, validate?:(v)=>string|null } },
                             idPrefix:'brg', compute?(attrs, ctx)->computedAttrs, failWhen?(attrs, cloud)->string|null } },
  dataSources: { some_type: { attrs:{...}, read(query, cloud)->attrs | throws } } } }
```

### Simulator extensions
Files: `lexer parser` (HCL -> AST), `types functions eval` (values and expressions), `config refs graph evaluator` (module tree, validation, dependency
graph, lazy evaluation), `plan apply` (decisions, execution), `render planview diag highlight` (text output, fmt), `provider versions store` (registry,
constraints, Cloud, Backend, state), `cli` (Workspace and commands), `index` (public exports). The model is the Terraform 1.17.3 CLI.

**Workspace**
- Extra options: `env` (`TF_VAR_*`), `clock()` -> ms (default: fixed epoch + one minute per command), `buckets` (names of existing S3 buckets; omit to accept any).
- Extra result fields: `exitCode`, `migrated` (init copied state). `outputs` is set by apply and output. Diagnostics also carry `column`, `context`, `address`, `values`.
- `prompt.kind`: `approve | variable | migrate | unlock | console`. `ws.abandon()` is Ctrl-C at a prompt; running another command does the same. A waiting apply holds the state lock.
- `ws.removeFile(name)`, `ws.backend()`, `ws.backendInfo`, `ws.highlight(text)` -> `[{text, cls, line, col}]` covering every character, `ws.graph()` -> `{nodes:[{id, kind}], edges:[{from, to}], diagnostics}`.
- `ws.files['.terraform.lock.hcl']` is the dependency lock file. Saved plans live in the workspace (`ws.plans`), not in `files`.
- Line classes: `add chg del rep head dim ok err warn prompt step code plain`. `-no-color` prints diagnostics without the box.
- `terraform console EXPR` evaluates one expression. This is not in the real CLI, which only reads expressions from its prompt.

**Plan and steps**
- Actions also have `mode, note, prevAddress, importing, cbd, sensitive`; `summary` also has `import`. `plan.drift` is always complete, while the text shows only drift that affects the plan (as the CLI does) or all of it with `-refresh-only`.
- `plan.outputs = [{name, action, before, after, unknown, sensitive, type}]`.
- A replacement gives two steps, `delete` and `create` (the other way round with `create_before_destroy`), both with `replace: true`. Steps also have `name, key, module, duration`.

**Provider schema**
- Attribute options: `optional` (with `computed`), `sensitive`, `quiet`, `recomputeOn: [attr]` (a computed value becomes unknown when one of these changes). `id` is implicit.
- Resource options: `duration` (seconds shown), `failDestroyWhen(attrs, cloud)`, `makeId(attrs, cloud)`, `virtual` (no cloud object), `uuid`, `planModify(after, prior)`.
- `failWhen(attrs, cloud, {address, prior, config})` returns a string or `{summary, detail}`.
- `compute(attrs, ctx)`: ctx is `{id, address, name, key, type, prior, cloud, config, hash(length, salt)}`; `config` is the provider configuration.

**Cloud and Backend**
- `cloud.get/has/list(type)/find(type, (attrs, obj) => bool)/create/update`. Objects also record the provider's `config`.
- `new Backend({type, path, state, lock})`; keys in `backends` come from `backendKey(type, config)`: `s3://bucket/key`, `http:address`.
- `lock = {ID, Path, Operation, Who, Version, Created, Info}`. Locks taken by a running command are not serialised; locks set by the game are. As in Terraform, s3 locks only when `use_lockfile = true`.

**Deliberate limits**
- Not supported: provisioners, `dynamic`, nested blocks in provider schemas, `removed`, CLI workspaces, registry or remote modules, deposed objects in state.
- Numbers are doubles. Only the first syntax error of a file is reported. `init` reports structural errors once (the CLI repeats them). `1/0` is an error.
- With `-auto-approve` the CLI prints plan warnings after the work; the simulator prints them with the plan. It does not print the "Applied changes may be incomplete" warning after a `-target` apply, and it lists outputs after `destroy -target`, which the CLI does not.

## Game modules
| File | Role |
|---|---|
| `src/game.js` | The only module that knows all others: scenes, loop, camera choice, simulator commands (`exec`, `answer`, `handle`, `finish`), saving |
| `src/engine/physics.js` | `Player`, fixed step 1/120 s, drawn with interpolation. Used by the unit tests too: no DOM |
| `src/engine/input.js` | Keys and touch. Presses and releases keep the browser's time stamp; `play(t)` hands them to the physics step they belong to, so a hold lasts as long at 10 frames a second as at 240, and a frame without a step loses nothing (tests/browser/slow.spec.mjs) |
| `src/engine/{camera,particles,lighting,audio,input,util}.js` | View 540 units high, 16:9 to 21:9; weather and bursts; darkness mask and glows; all sound is synthesised |
| `src/world/world.js` | A running level: geometry, entities, sockets, plan ghosts, step queue, draw order. Static layers are cached in 512 px chunks |
| `src/world/sockets.js`, `structures.js` | A socket shows the cloud object of one type at one site. A structure draws and collides one resource type |
| `src/world/labels.js` | Words on holograms: `begin`, `add`, `layout`, `draw`. Places all labels of a frame together, clear of each other and of `ui.taken()` |
| `src/world/entities.js`, `art/props.js` | Registries of things with behaviour and of decor |
| `src/world/director.js` | Triggers, scripts, dialogue lines, quests, puzzles, hints |
| `src/world/hints.js` | When Nib offers a hint (90 s without progress, 3 equal errors, 3 applies, 3 falls) and which tier is said next |
| `src/world/mastery.js`, `content/evidence.js`, `content/achievements.js` | What the player has shown they can do, from real commands and results; marks: met, used, ... per concept |
| `src/ui/tutor.js` | One key at a time under the player's feet, until done once |
| `src/world/compile.js` | GAME_DESIGN.md 6.2 chapter + layout -> native level |
| `src/ui/*` | DOM overlays: slate, dialogue, menus, journal, touch buttons |
| `src/save.js` | Three journeys (`SLOTS`, `selectSlot`, `listSlots`), versioned save (`SAVE_VERSION`, `MIGRATIONS`), memory fallback when storage is blocked |

After a command: print, ghosts or animated steps, then `finish()`: goals, triggers (`ok:` / `error:` / `command` / `applied`), Nib's general remark if nobody spoke, save.
A line with `;`, `&&`, `cd` or `cat` runs part by part: the slate starts one, and `finish()` calls `slate.proceed(exitCode)` for the next (`&&` stops at a failure; Ctrl-C drops the rest). A line of terraform alone goes whole to `game.exec`.
Running scripts and `keep` remarks are saved by name and position and go on after a reload (`director.remaining()` / `recall()`). The step in hand is done again, except `event`, which is never repeated.
`audio.unlock()` calls `wire(ctx)`; the tests pass an `OfflineAudioContext` to the same function, so they measure the sound the player hears.
Socket collision exists only for real, assembled objects. Ghosts never collide.

## Level files
Levels are data. Two formats give the same thing; register the result in `src/content/chapters/index.js`. Each chapter is loaded on its own (`loadLevels()`, dynamic `import()`): one that is missing, broken or throws is left out, and `FAULTS[id]` (`__game.faults`) says why; a file that exports `null` is "not built yet". `tools/build.mjs` follows literal `import('./x.js')` and does the same.

**Design format** (use this for the chapters): GAME_DESIGN.md 6.2 plus `layouts[id]`: `export default compile(chapter, layouts.ch01)`. Unknown ids throw at load time.
- Collision follows `geometry.js` `collide` (tests/browser/design.spec.mjs compares both for all eight layouts, as found and solved).
- Fields added to 6.2: `dialogue {id: [{who, text, mood}]}`, `lore {id: {title, text, record?}}`, `items {id: {title, text}}`, `fragments {id: {title, note}}` (code comes from the config), `pages {wsId: {label, readonly, locked, hidden}}`, `report {text, concepts}`, `slate {needs: flag, missing}`, `cinematics`, `intro`, `achievements`, `ends(g)` (condition of the finale).
- `spots[id]` may also have `who` (npc), `flag` (use), `stay` (a gift that is not picked up). `bind[site]` may be a list when several types share a site.
- `hints` names a dialogue entry `{puzzleId: [tier1, tier2, tier3]}`, or is a list `[{id, when(ctx), tiers | dialogue id, concept, mark}]`: the first entry whose `when` holds is used; `mark` is the text in the page that gets a pencil dot at tier 3.
- Reference: `chapters/ch01.js`. More fields: `start` (after `intro`), `finale`, `restart`, `forget` (flags cleared by "Restore this place"), `wear {coat, slate}`, `entities` (native), `toy.gust {on, off}` in seconds, `zones[].zoom / floor`, `posts[id].later` (first use does not open the slate), `pages[id].chips`, `puzzles[id].room`, `report.next`.
- More acts: `bark keys card nib shake cinematic achievement checkpoint`, or a function (ctx, game). With the slate open, `say` becomes a remark at the top left and never takes the keyboard; news toasts wait until the slate is closed.
- Also: act `sit: (x, face)` (walks there, then sits); `puzzles[id].here: [x, y, w, h]` (a goal met from afar waits until the player is there); `bind` of a lamp may have `target {at, yes, no}` (a mark the plan answers); `speak(id, {keep: true})` for a remark that must be read (`lasting`, `while`, `about`, `told`: see `Director.speak`). No line outlives its moment: what waits is dropped when its puzzle is solved, its scene ends or a newer plan replaces the one it was about. Act `hush` waits until everything has been heard out.
- A level may have `behind(g, view, world)` (scenery behind the terrain; see `art/mural.js`) and `sight(world)` (how many tiles Nib can measure). A chapter's own art, entities and structures live in `world/art/chNN.js` and register themselves; chapter 2 also swaps the layout's pads and movers for its own entity types after `compile`.
- Cinematic shots: `join: true` goes on into the next shot without a fade. `bark` takes options (`['bark', id, { keep: true }]`). A structure's `geo.focus` is the part the camera frames when `geo.box` is much larger. The last apply of chapter 8 is painted by `world/art/reach.js` (the whole Reach as one picture, `reach(g, w, h, t, {x, z, front, lamps, ...})`).
- `look`: the theme is chosen by chapter id (or `look.theme`); then `weather`, `darkness`, `sky {top, bottom, horizon, ridges, orb, stars}`, `terrain`, `styles {solid index: style}` and `props` are applied. A prop may have `when` / `until` / `lit`: a flag or function. `props` must exist in `art/props.js`.
- Not covered: `toy` kinds other than `sail` (belts, trays, swapping shelves, buckets and spores come from the layout; echo levers and light-rails do not exist yet), `puzzle.quest` (set quests with an action).

**Native format** (reference: `chapters/sandbox.js`). Units are tiles; x, y of an entity is its foot, of a rectangle its top left.
```
id number kicker title subtitle open hidden palette[3] config (configs id | inline def) theme ('outpost' | {extends, ...})
size{w,h} spawn{x,y,face} darkness weather music intro
solids [x,y,w,h,{style}]  oneWays [x,y,w]  ladders [x,y,h]  waters [x,y,w,h]  moss [x,y,w,h,{ledge,site,hook}]
winds {x,y,w,h,vx,vy,when, sail (only while jump is held), needs: flag}
decor [prop,x,y,{...}]   sockets {id,type,site,x,y,...}   entities {id,type,x,y,...}
workspaces {id: {label,open,frame[x,y,w,h],readonly[],newFiles,locked,hidden}}
fragments lore items quests dialogue triggers puzzles hints achievements cinematics slate report
```
- Conditions (`when`, `if`, `open`): function of ctx, `'flag'` or `'!flag'`. ctx = `{session, ws, workspaces, cloud, state, outputs, flags, taken, solved, quest, player, entities, sockets, jumps, last}`; `last = {cmd, ok, summaries, plan, steps, cancelled}`.
- Triggers: `{on, if, do, once = true, parallel, group}`. Events: `start resume enter:ID exit:ID talk:ID inspect:ID terminal:ID pickup:ID opened:ID flag:NAME slate slate-closed fell idle solved:ID command applied ok:CMD error:CMD create|update|delete:TYPE@SITE`; a trailing `*` matches any rest. In a `group` only the first trigger that talks fires per event.
- Actions: `say bark choose if/then/else wait(+blocks) flag give lore journal quest begin bypass camera(+time, hold) cinematic nib event walk pose slate(+from) sound shake toast achievement checkpoint teleport fade mood next complete`, or a function (ctx, game).
- Puzzles: the config supplies `goal(session)`; a level entry with the same id adds `do`, `when`, or its own `goal(ctx)`. Goals run after commands and events, never per frame.

**Registries**: `defineStructure(type, {geom, paint, live, update, use, assemble})`, `defineEntity(type, {init, update, draw, light, solids, ladders, prompt, use})`, `defineProp`. Entities: `npc inspect terminal pickup zone checkpoint door platform belt bounce ledge climb lever hazard exit prop`.
Attributes become tiles only in `content/configs/geometry.js` (`shapes`), for real objects and ghosts alike.

## Tools
- `npm start [port]` serves the sources. `npm run build` writes `dist/index.html`: one file, no requests, works from `file://` and in a sandboxed frame. The bundler needs `import`/`export` at the start of a line and no import cycles.
- `npm run test:browser -- [filter]` runs `tests/browser/*.spec.mjs`; page errors, console warnings and outside requests fail a test. Screenshots: `tests/browser/out/`.
- Tests run in four browsers side by side (`--jobs=N`), longest first. `step(ms)` waits on the game's clock, so a loaded machine makes a test slower, not different. `game.rate` speeds that clock up (3 by default in tests); options `{ rate: 1, sharp: true }` give real time and full resolution, as the two chapter 1 playthroughs use. After `page.reload()` call `ready()`.
- Keys in tests are real Playwright presses. `hold` and `keys([[ms, 'down' | 'up', key], ...])` time them on the game's clock from outside the page; `k.walk` looks where the feet are after every stretch, `k.climb(route, goal)` goes on from wherever a missed jump lands. At most three misses are let pass, and each is printed as a `note:` with the result. The option `fps` caps the frame rate like a slow machine.
- `npm run test:saga` plays the whole story on one save (`SAGA_TO=ch03` stops early). It is long and not part of `test:browser`. A chapter joins by exporting `journey(t, {begun})` from its `chNN.spec.mjs`.
- By subject: `polish` (labels, shell lines, ledges, remarks, idle HUD), `reload` (leaving in the middle of a scene), `audio` (every piece and effect rendered offline; `SHOW=1` prints levels), `touch` (chapters 2 to 6 at 844x390 and 390x844).

## Browser-test hooks
`window.__game` exposes: `state()` (serialisable snapshot: scene, chapter, player{x,y,vx,vy,grounded}, flags, quest, inventory, dialogue,
entities summary, fps), `ws` (current workspace), `teleport(x,y)` and `step(ms)` for tests only. Playthrough tests use real key events wherever possible.
Also: `manual(true)` stops real time so that only `step(ms)` advances the game (one draw at the end); `start(id, {fresh})` opens a level; `addLevel(def, layout?)` registers one; `game` is the `Game` object. `teleport` takes the foot position in px.
