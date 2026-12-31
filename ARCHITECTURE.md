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

## Browser-test hooks
`window.__game` exposes: `state()` (serialisable snapshot: scene, chapter, player{x,y,vx,vy,grounded}, flags, quest, inventory, dialogue,
entities summary, fps), `ws` (current workspace), `teleport(x,y)` and `step(ms)` for tests only. Playthrough tests use real key events wherever possible.
