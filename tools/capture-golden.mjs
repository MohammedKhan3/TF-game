#!/usr/bin/env node
// Captures the output of the REAL Terraform CLI into tests/golden/<case>/ as ground truth for the simulator.
//
//   node tools/capture-golden.mjs            capture every case
//   node tools/capture-golden.mjs plan-      only cases whose name contains the filter
//   node tools/capture-golden.mjs --check    capture to memory and report differences; writes nothing
//
// SAFETY: configurations use only the built-in `terraform_data` resource (checked below before anything runs), no
// external provider, and every run happens in a fresh directory under the OS temp dir with a minimal environment.
// Two cases use the `http` state backend against a tiny server inside this process, on 127.0.0.1.
//
// Case layout
//   *.tf, *.tfvars, modules/   configuration used by the recorded commands (phase "main")
//   phases/<name>/             configuration used by an earlier/other step that names that phase
//   cmd.json                   { title, terraform, notes?, steps:[{ args, phase?, stdin?, record, exit }] }
//                              A step with a phase REPLACES the configuration; state is kept. record:false = setup only.
//   expected.txt               for each recorded step: "$ terraform <args>", merged stdout+stderr, "[exit N]", blank line
//
// Normalised so captures are repeatable: colour codes removed, UUIDs (numbered by first appearance), lock Who/Created, deposed keys, backend port.
// Durations are left as printed ("0s"). Output comes from a non-terminal, so text wraps at 78 columns and an answer
// typed at a prompt is not echoed. Independent resources may log in any order: compare those lines as a set.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TF = process.env.TF_BIN || path.join(ROOT, '.tf-bin', 'terraform')
const OUT = path.join(ROOT, 'tests', 'golden')
const argv = process.argv.slice(2)
const CHECK = argv.includes('--check')
const filter = argv.find(a => !a.startsWith('--')) || ''

const main = text => ({ 'main.tf': text.replace(/^\n/, '') })
const res = (name, body) => `resource "terraform_data" "${name}" {\n${body}\n}\n`
const INIT = { args: 'init', record: false }
const YES = 'yes\n'
const setup = (phase, extra = '') => [
  { args: 'init', phase, record: false },
  { args: `apply -auto-approve${extra}`, record: false },
]

const BRIDGE = res('bridge', '  input = "oak planks"')
const LANTERNS = names => `
locals {
  names = [${names.map(n => `"${n}"`).join(', ')}]
}

resource "terraform_data" "lantern" {
  count            = length(local.names)
  input            = local.names[count.index]
  triggers_replace = local.names[count.index]
}
`
const LANTERNS_EACH = names => `
resource "terraform_data" "lantern" {
  for_each         = toset([${names.map(n => `"${n}"`).join(', ')}])
  input            = each.key
  triggers_replace = each.key
}
`
const VARS = `
variable "span" {
  type        = number
  description = "Bridge length in metres"
  default     = 4
}

variable "material" {
  type = string
}

resource "terraform_data" "bridge" {
  input = {
    length   = var.span
    material = var.material
  }
}

output "length" {
  value = terraform_data.bridge.output.length
}
`
const OUTPUTS = `
resource "terraform_data" "beacon" {
  input = "north"
}

output "beacon_name" {
  description = "Which beacon is lit"
  value       = terraform_data.beacon.output
}

output "heights" {
  value = [3, 5, 8]
}

output "tags" {
  value = { colour = "amber", lit = true }
}
`
const MODULE_ROOT = `
module "tower" {
  source = "./modules/tower"
  floors = 2
}

output "tower_floors" {
  value = module.tower.floors
}
`
const MODULE_CHILD = `variable "floors" {
  type = number
}

resource "terraform_data" "floor" {
  count = var.floors
  input = "floor \${count.index}"
}

output "floors" {
  value = terraform_data.floor[*].output
}
`
const INVENTORY = `
resource "terraform_data" "gate" {
  input = "iron"
}

resource "terraform_data" "lamp" {
  count = 2
  input = "lamp \${count.index}"
}

resource "terraform_data" "bell" {
  for_each = toset(["north", "south"])
  input    = each.key
}

module "tower" {
  source = "./modules/tower"
  floors = 1
}
`
const HTTP_BACKEND = `
terraform {
  backend "http" {}
}
` + BRIDGE

const cases = {
  // ---- init / validate
  'init-local': { title: 'init with the default local backend and only the built-in provider', files: main(BRIDGE), steps: [{ args: 'init' }] },
  'init-module': { title: 'init installs a local module', files: { ...main(MODULE_ROOT), 'modules/tower/main.tf': MODULE_CHILD }, steps: [{ args: 'init' }] },
  'init-empty': { title: 'init in a directory without configuration', files: {}, steps: [{ args: 'init' }, { args: 'plan' }] },
  'validate-ok': { title: 'validate succeeds', files: main(BRIDGE), steps: [INIT, { args: 'validate' }] },
  'validate-undeclared-resource': { title: 'reference to an undeclared resource', files: main(res('lamp', '  input = terraform_data.bridge.id')), steps: [INIT, { args: 'validate' }] },
  'validate-undeclared-variable': {
    title: 'reference to an undeclared variable, without and with a similar name to suggest',
    files: main(res('lamp', '  input = var.colour')),
    phases: { similar: main('variable "color" {\n  default = "amber"\n}\n\n' + res('lamp', '  input = var.colour')) },
    steps: [INIT, { args: 'validate' }, { args: 'validate', phase: 'similar' }],
  },
  'validate-missing-argument': {
    title: 'missing required argument (terraform_data has none, so shown on a module call and an output)',
    files: { ...main('module "tower" {\n  source = "./modules/tower"\n}\n'), 'modules/tower/main.tf': MODULE_CHILD },
    phases: { output: main('output "empty" {\n}\n') },
    steps: [INIT, { args: 'validate' }, { args: 'validate', phase: 'output' }],
  },
  'validate-unsupported-argument': {
    title: 'unsupported argument, without and with a suggestion',
    files: main(res('bridge', '  length = 4')), phases: { typo: main(res('bridge', '  inputs = 4')) },
    steps: [INIT, { args: 'validate' }, { args: 'validate', phase: 'typo' }],
  },
  'validate-unsupported-attribute': { title: 'reference to an attribute that does not exist', files: main(BRIDGE + '\noutput "x" {\n  value = terraform_data.bridge.length\n}\n'), steps: [INIT, { args: 'validate' }] },
  'validate-unclosed-brace': { title: 'syntax error: unclosed block; init and validate both refuse', files: main('resource "terraform_data" "bridge" {\n  input = "oak planks"\n'), steps: [{ args: 'validate' }, { args: 'init' }] },
  'validate-duplicate-resource': { title: 'the same address declared twice', files: main(BRIDGE + '\n' + BRIDGE), steps: [{ args: 'validate' }] },
  'validate-foreach-list': { title: 'for_each given a tuple', files: main('resource "terraform_data" "lantern" {\n  for_each = ["ash", "birch"]\n  input    = each.key\n}\n'), steps: [INIT, { args: 'validate' }, { args: 'plan' }] },
  'validate-cycle': { title: 'dependency cycle and self reference', files: main(res('a', '  input = terraform_data.b.id') + '\n' + res('b', '  input = terraform_data.a.id')), phases: { self: main(res('a', '  input = terraform_data.a.id')) }, steps: [INIT, { args: 'validate' }, { args: 'validate', phase: 'self' }, { args: 'plan' }] },
  'validate-unknown-function': { title: 'call to a function that does not exist', files: main(res('a', '  input = shout("hey")')), steps: [INIT, { args: 'validate' }] },
  'validate-count-and-foreach': { title: 'count and for_each together; missing instance key; init also refuses some invalid configurations', files: main('resource "terraform_data" "a" {\n  count    = 2\n  for_each = toset(["x"])\n}\n'), phases: { index: main('resource "terraform_data" "a" {\n  count = 2\n}\n\noutput "id" {\n  value = terraform_data.a.id\n}\n') }, steps: [{ args: 'init' }, { args: 'validate' }, { args: 'validate', phase: 'index' }] },
  'module-not-installed': { title: 'module added but init not re-run', files: { ...main(MODULE_ROOT), 'modules/tower/main.tf': MODULE_CHILD }, phases: { before: main(BRIDGE) }, steps: [{ args: 'init', phase: 'before', record: false }, { args: 'validate', phase: 'main' }, { args: 'plan' }] },
  'foreach-unknown-keys': { title: 'for_each keys must be known at plan time', files: main(res('seed', '  input = "ash"') + '\nresource "terraform_data" "lantern" {\n  for_each = toset([terraform_data.seed.output])\n}\n'), steps: [INIT, { args: 'validate' }, { args: 'plan' }] },

  // ---- plan
  'plan-create': { title: 'plan creates resources; computed values are unknown', files: main(OUTPUTS), steps: [INIT, { args: 'plan' }] },
  'plan-no-changes': { title: 'plan after apply: nothing to do', files: main(BRIDGE), steps: [...setup(), { args: 'plan' }] },
  'plan-update': { title: 'update in place', files: main(res('bridge', '  input = "granite blocks"')), phases: { before: main(BRIDGE) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }, { args: 'apply', stdin: YES }] },
  'plan-replace': { title: 'replace: attribute that forces replacement, then -replace', files: main(res('bridge', '  input            = "oak planks"\n  triggers_replace = "span-6"')), phases: { before: main(res('bridge', '  input            = "oak planks"\n  triggers_replace = "span-4"')) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }, { args: 'apply', stdin: YES }, { args: 'plan -replace=terraform_data.bridge' }] },
  'plan-create-before-destroy': { title: 'replacement with create_before_destroy', files: main(res('bridge', '  triggers_replace = "span-6"\n\n  lifecycle {\n    create_before_destroy = true\n  }')), phases: { before: main(res('bridge', '  triggers_replace = "span-4"\n\n  lifecycle {\n    create_before_destroy = true\n  }')) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }, { args: 'apply -auto-approve' }] },
  'plan-remove-from-config': { title: 'deleting a block plans a destroy', files: main('# the bridge block was deleted\n'), phases: { before: main(BRIDGE) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }] },
  'plan-destroy': { title: 'plan -destroy', files: main(BRIDGE), steps: [...setup(), { args: 'plan -destroy' }] },
  'plan-out': { title: 'saved plan, applied without a prompt, then stale', files: main(BRIDGE), steps: [INIT, { args: 'plan -out=tfplan' }, { args: 'apply tfplan' }, { args: 'apply tfplan' }] },
  'plan-target': { title: '-target plans a subset and warns', files: main(BRIDGE + '\n' + res('lamp', '  input = "amber"')), steps: [INIT, { args: 'plan -target=terraform_data.lamp' }] },
  'plan-locals': { title: 'locals are evaluated', files: main(`
variable "spans" {
  default = [2, 3]
}

locals {
  total = sum(var.spans)
  name  = "bridge-\${local.total}"
}

resource "terraform_data" "bridge" {
  input = local.name
}
`), steps: [INIT, { args: 'plan' }] },

  // ---- variables
  'plan-variables': { title: 'default < TF_VAR_ < terraform.tfvars < auto.tfvars < -var', files: { ...main(VARS), 'terraform.tfvars': 'material = "from terraform.tfvars"\n' }, phases: { auto: { ...main(VARS), 'terraform.tfvars': 'material = "from terraform.tfvars"\n', 'z.auto.tfvars': 'material = "from z.auto.tfvars"\n' } }, env: { TF_VAR_material: 'from environment', TF_VAR_span: '6' }, steps: [INIT, { args: 'plan' }, { args: 'plan', phase: 'auto' }, { args: ['plan', '-var', 'material=from -var', '-var=span=9'] }] },
  'variable-missing': { title: 'required variable without a value: error with -input=false, prompt otherwise', files: main(VARS), steps: [INIT, { args: 'plan -input=false' }, { args: 'plan', stdin: 'oak\n' }] },
  'variable-invalid-type': { title: 'value of the wrong type from -var and from terraform.tfvars', files: main(VARS), phases: { tfvars: { ...main(VARS), 'terraform.tfvars': 'material = "oak"\nspan     = "wide"\n' } }, steps: [INIT, { args: 'plan -var=material=oak -var=span=wide' }, { args: 'plan', phase: 'tfvars' }] },
  'variable-validation': { title: 'validation block rejects a value', files: main(`
variable "span" {
  type = number

  validation {
    condition     = var.span >= 6
    error_message = "The chasm is 6 metres wide; a shorter bridge would not reach."
  }
}

resource "terraform_data" "bridge" {
  input = var.span
}
`), steps: [INIT, { args: 'plan -var=span=4' }] },
  'variable-undeclared-value': { title: 'values for undeclared variables: tfvars warns, -var is an error', files: { ...main(BRIDGE), 'terraform.tfvars': 'colour = "amber"\n' }, steps: [INIT, { args: 'plan' }, { args: 'plan -var=colour=amber' }] },

  // ---- apply / destroy
  'apply-create': { title: 'full apply transcript with approval', files: main(OUTPUTS), steps: [INIT, { args: 'apply', stdin: YES }, { args: 'apply' , stdin: YES }] },
  'apply-cancelled': { title: 'anything but yes cancels', files: main(BRIDGE), steps: [INIT, { args: 'apply', stdin: 'y\n' }] },
  'apply-depends-on': { title: 'explicit and implicit dependencies order creation; destroy runs in reverse', files: main(res('foundation', '  input = "stone"') + '\n' + res('tower', '  input      = "tower"\n  depends_on = [terraform_data.foundation]') + '\n' + res('beacon', '  input = terraform_data.tower.id')), steps: [INIT, { args: 'apply -auto-approve' }, { args: 'destroy -auto-approve' }] },
  'apply-partial-failure': { title: 'an apply that fails part-way keeps what succeeded', files: main(res('foundation', '  input = "sand"') + '\n' + res('tower', '  input = "tower"\n\n  lifecycle {\n    precondition {\n      condition     = terraform_data.foundation.output == "stone"\n      error_message = "The tower needs a stone foundation."\n    }\n  }')), steps: [INIT, { args: 'apply -auto-approve' }, { args: 'state list' }] },
  'destroy': { title: 'destroy with approval, then again with nothing left', files: main(OUTPUTS), steps: [...setup(), { args: 'destroy', stdin: YES }, { args: 'destroy', stdin: YES }] },
  'prevent-destroy': { title: 'prevent_destroy blocks a destroy', files: main(res('archive', '  lifecycle {\n    prevent_destroy = true\n  }')), steps: [...setup(), { args: 'destroy' }] },

  // ---- outputs
  'output': { title: 'output: all, single, -json, -raw, missing', files: main(OUTPUTS), steps: [...setup(), { args: 'output' }, { args: 'output beacon_name' }, { args: 'output -json' }, { args: 'output -raw beacon_name' }, { args: 'output -raw heights' }, { args: 'output nope' }] },
  'output-none': { title: 'output when state has none', files: main(BRIDGE), steps: [INIT, { args: 'output' }] },
  'output-only-change': { title: 'only an output changes', files: main(BRIDGE + '\noutput "material" {\n  value = "oak"\n}\n'), phases: { before: main(BRIDGE) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }] },
  'output-sensitive': { title: 'sensitive values are redacted, but not by -json/-raw; unmarked output is an error', files: main('variable "rune" {\n  type      = string\n  sensitive = true\n  default   = "ember"\n}\n\nresource "terraform_data" "seal" {\n  input = var.rune\n}\n\noutput "rune" {\n  value     = var.rune\n  sensitive = true\n}\n'), phases: { unmarked: main('variable "rune" {\n  sensitive = true\n  default   = "ember"\n}\n\noutput "rune" {\n  value = var.rune\n}\n') }, steps: [INIT, { args: 'apply -auto-approve' }, { args: 'output' }, { args: 'output rune' }, { args: 'output -raw rune' }, { args: 'plan', phase: 'unmarked' }] },

  // ---- state
  'state-list-show': { title: 'state list with count, for_each and module; state show; bad address', files: { ...main(INVENTORY), 'modules/tower/main.tf': MODULE_CHILD }, steps: [...setup(), { args: 'state list' }, { args: 'state list module.tower' }, { args: 'state show terraform_data.gate' }, { args: ['state', 'show', 'terraform_data.bell["north"]'] }, { args: 'state show terraform_data.nope' }] },
  'state-empty': { title: 'state commands with no state', files: main(BRIDGE), steps: [INIT, { args: 'state list' }, { args: 'show' }] },
  'state-mv-rm': { title: 'state mv and state rm', files: main(res('span', '  input = "oak planks"')), phases: { before: main(BRIDGE) }, steps: [...setup('before'), { args: 'state mv terraform_data.bridge terraform_data.span', phase: 'main' }, { args: 'plan' }, { args: 'state rm terraform_data.span' }, { args: 'plan' }] },
  'count-remove-middle': { title: 'count: removing the middle element shifts every later index', files: main(LANTERNS(['ash', 'cedar'])), phases: { before: main(LANTERNS(['ash', 'birch', 'cedar'])) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }] },
  'foreach-remove-middle': { title: 'for_each: removing one key touches only that instance', files: main(LANTERNS_EACH(['ash', 'cedar'])), phases: { before: main(LANTERNS_EACH(['ash', 'birch', 'cedar'])) }, steps: [...setup('before'), { args: 'plan', phase: 'main' }] },
  'moved-rename': { title: 'renaming a block without, then with, a moved block', files: main(res('span', '  input = "oak planks"') + '\nmoved {\n  from = terraform_data.bridge\n  to   = terraform_data.span\n}\n'), phases: { before: main(BRIDGE), nomove: main(res('span', '  input = "oak planks"')) }, steps: [...setup('before'), { args: 'plan', phase: 'nomove' }, { args: 'plan', phase: 'main' }, { args: 'apply -auto-approve' }] },
  'count-to-foreach': { title: 'switching count to for_each re-addresses instances; adding count moves to [0]', files: main(LANTERNS_EACH(['ash', 'birch'])), phases: { before: main(LANTERNS(['ash', 'birch'])), single: main(BRIDGE), counted: main('resource "terraform_data" "bridge" {\n  count = 1\n  input = "oak planks"\n}\n') }, steps: [...setup('before'), { args: 'plan', phase: 'main' }, { args: 'apply -auto-approve', phase: 'single', record: false }, { args: 'plan', phase: 'counted' }] },
  'refresh-only-no-drift': { title: 'refresh-only when nothing drifted', files: main(BRIDGE), steps: [...setup(), { args: 'plan -refresh-only' }, { args: 'apply -refresh-only', stdin: YES }] },

  // ---- locking (a second process waits at its approval prompt while holding the lock)
  'lock-local': { title: 'local state locked by a waiting apply; force-unlock cannot help', files: main(BRIDGE), hold: 'apply', steps: [INIT, { args: 'plan' }, { args: 'force-unlock 00000000-0000-0000-0000-000000000001' }] },
  'lock-remote': { title: 'remote (http) state locked; force-unlock cancelled, then confirmed, then with -force', files: main(HTTP_BACKEND), backend: true, hold: 'stale', steps: [INIT, { args: 'plan' }, { args: 'force-unlock $LOCK_ID', stdin: 'no\n' }, { args: 'force-unlock $LOCK_ID', stdin: YES }, { args: 'plan' }, { args: 'force-unlock -force $LOCK_ID' }] },
  'init-remote-backend': { title: 'init with a remote backend; then plan after changing the backend without init', files: main(HTTP_BACKEND), phases: { local: main(BRIDGE) }, backend: true, steps: [{ args: 'init' }, { args: 'plan', phase: 'local' }] },
}

// ---------------------------------------------------------------- runner
function assertSafe(name, files) {
  for (const [file, text] of Object.entries(files)) {
    for (const m of text.matchAll(/^\s*(resource|data|provider|ephemeral)\s+"([^"]+)"/gm))
      if (m[1] !== 'resource' || m[2] !== 'terraform_data') throw new Error(`${name}/${file}: only terraform_data is allowed, found ${m[0].trim()}`)
    if (/required_providers|provisioner|local-exec|https?:/.test(text)) throw new Error(`${name}/${file}: providers, provisioners and URLs are not allowed`)
  }
}
function writeFiles(dir, files) {
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true })
    fs.writeFileSync(path.join(dir, f), text)
  }
}
function setPhase(dir, files) {
  for (const f of fs.readdirSync(dir)) if (/\.(tf|tfvars)$/.test(f) || f === 'modules') fs.rmSync(path.join(dir, f), { recursive: true })
  writeFiles(dir, files)
}
function run(dir, args, env, stdin) {
  return new Promise((resolve, reject) => {
    const log = path.join(dir, '..', 'out.log')
    const fd = fs.openSync(log, 'w')
    const p = spawn(TF, args, { cwd: dir, env, stdio: ['pipe', fd, fd], timeout: 60000 })
    p.on('error', reject)
    p.stdin.on('error', () => {})
    p.stdin.end(stdin || '')
    p.on('close', exit => { fs.closeSync(fd); resolve({ exit, text: fs.readFileSync(log, 'utf8') }) })
  })
}
// Starts an apply that stops at its approval prompt, holding the state lock.
async function hold(dir, env, noColor) {
  const p = spawn(TF, ['apply', noColor], { cwd: dir, env, stdio: ['pipe', 'pipe', 'inherit'] })
  const closed = new Promise(r => p.on('close', r))
  await new Promise((resolve, reject) => {
    let out = ''
    const t = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('lock holder never reached its prompt')) }, 30000)
    p.stdout.on('data', d => { out += d; if (out.includes('Enter a value:')) { clearTimeout(t); resolve() } })
    closed.then(() => reject(new Error('lock holder exited early:\n' + out)))
  })
  return { release: async signal => { if (signal) p.kill(signal); else p.stdin.end('no\n'); await closed } }
}
// Minimal remote state store implementing the protocol of Terraform's http backend.
async function startBackend() {
  let state = null, lock = null
  const srv = http.createServer((req, rsp) => {
    let body = ''
    req.on('data', d => { body += d })
    req.on('end', () => {
      const send = (code, text = '') => { rsp.writeHead(code, { 'content-type': 'application/json' }); rsp.end(text) }
      if (req.method === 'GET') return state ? send(200, state) : send(404)
      if (req.method === 'POST') { state = body; return send(200) }
      if (req.method === 'LOCK') { if (lock) return send(423, lock); lock = body; return send(200) }
      if (req.method === 'UNLOCK') {
        if (lock && body && JSON.parse(body).ID !== JSON.parse(lock).ID) return send(409, lock)
        lock = null; return send(200)
      }
      send(405)
    })
  })
  await new Promise(r => srv.listen(0, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${srv.address().port}/state`, lockId: () => lock && JSON.parse(lock).ID, close: () => new Promise(r => { srv.closeAllConnections(); srv.close(r) }) }
}
function normaliser() {
  const ids = new Map()
  return t => t
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, u => {
      if (u.startsWith('00000000-0000-0000')) return u
      if (!ids.has(u)) ids.set(u, `aaaaaaaa-0000-4000-8000-${String(ids.size + 1).padStart(12, '0')}`)
      return ids.get(u)
    })
    .replace(/\(deposed object [0-9a-f]{8}\)|\(destroy deposed [0-9a-f]{8}\)|\(deposed [0-9a-f]{8}\)/g, m => m.replace(/[0-9a-f]{8}/, '0a1b2c3d'))
    .replace(/\x1b\[[0-9;]*m/g, '')
    .replace(/^(.*\bWho:\s+).*$/gm, '$1player@slate')
    .replace(/^(.*\bCreated:\s+).*$/gm, '$12026-01-01 00:00:00.000000000 +0000 UTC')
    .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:PORT')
}

async function capture(name, c, version) {
  assertSafe(name, c.files)
  for (const [p, f] of Object.entries(c.phases || {})) assertSafe(`${name}/phases/${p}`, f)
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-golden-'))
  const dir = path.join(top, 'work')
  fs.mkdirSync(dir)
  const env = { HOME: top, PATH: '/usr/bin:/bin', CHECKPOINT_DISABLE: '1', TMPDIR: top, ...c.env }
  const backend = c.backend ? await startBackend() : null
  if (backend) for (const k of ['ADDRESS', 'LOCK_ADDRESS', 'UNLOCK_ADDRESS']) env[`TF_HTTP_${k}`] = backend.url
  const norm = normaliser()
  let text = '', holder = null, heldId = '', first = true
  const steps = []
  try {
    for (const s of c.steps) {
      const record = s.record !== false
      if (s.phase || first) setPhase(dir, !s.phase || s.phase === 'main' ? c.files : c.phases[s.phase])
      first = false
      if (record && c.hold && !holder) {
        holder = await hold(dir, env, '-no-color')
        if (backend) heldId = backend.lockId()
        if (c.hold === 'stale') await holder.release('SIGKILL') // crashed operator: the remote lock stays behind
      }
      const args = Array.isArray(s.args) ? s.args : s.args.split(' ')
      const real = args.map(a => a.replace('$LOCK_ID', heldId))
      // -no-color goes after the subcommand; colour codes from the others are stripped in the normaliser
      const nested = real[0] === 'state' ? 2 : 1
      const noFlag = ['state', 'force-unlock'].includes(real[0]) && !(real[1] === 'show')
      const full = noFlag ? real : [...real.slice(0, nested), '-no-color', ...real.slice(nested)]
      const r = await run(dir, full, env, s.stdin)
      if (!record && r.exit !== 0) throw new Error(`${name}: setup step "${args.join(' ')}" failed\n${r.text}`)
      const shown = args.map(a => (/[\s"[\]]/.test(a) ? `'${a}'` : a)).join(' ')
      steps.push({ args, ...(s.phase && { phase: s.phase }), ...(s.stdin && { stdin: s.stdin }), record, exit: r.exit })
      if (record) text += `$ terraform ${shown}\n${norm(r.text).replace(/\n*$/, '\n')}[exit ${r.exit}]\n\n`
    }
  } finally {
    if (holder && c.hold !== 'stale') await holder.release()
    if (backend) await backend.close()
    fs.rmSync(top, { recursive: true, force: true })
  }
  const cmd = { title: c.title, terraform: version, ...(c.env && { env: c.env }), ...(c.hold && { lockHeldBy: c.hold === 'stale' ? 'a killed apply' : 'an apply waiting for approval' }), steps }
  const files = { ...c.files, 'cmd.json': JSON.stringify(cmd, null, 2) + '\n', 'expected.txt': text }
  for (const [p, f] of Object.entries(c.phases || {})) for (const [k, v] of Object.entries(f)) files[`phases/${p}/${k}`] = v
  return files
}

// Independent resources log in any order, which also renumbers IDs, so --check compares lines as a set with IDs blanked.
const loose = t => t.replace(/aaaaaaaa-0000-4000-8000-\d{12}/g, 'ID').split('\n').sort().join('\n')

const vTop = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-golden-'))
fs.mkdirSync(path.join(vTop, 'work'))
const v = await run(path.join(vTop, 'work'), ['version'], { CHECKPOINT_DISABLE: '1', HOME: vTop })
fs.rmSync(vTop, { recursive: true })
const version = /Terraform v(\S+)/.exec(v.text)[1]
let bad = 0, n = 0
for (const [name, c] of Object.entries(cases)) {
  if (!name.includes(filter)) continue
  n++
  let files
  try { files = await capture(name, c, version) } catch (e) { bad++; console.log(`FAILED   ${e.message}`); continue }
  const dest = path.join(OUT, name)
  if (CHECK) {
    const diff = Object.entries(files).filter(([f, t]) => !fs.existsSync(path.join(dest, f)) || loose(fs.readFileSync(path.join(dest, f), 'utf8')) !== loose(t))
    if (diff.length) { bad++; console.log(`differs  ${name}: ${diff.map(d => d[0]).join(', ')}`) }
  } else {
    fs.rmSync(dest, { recursive: true, force: true })
    writeFiles(dest, files)
    console.log(`captured ${name}`)
  }
}
console.log(`${n} cases, Terraform ${version}${bad ? `, ${bad} failed or differ` : ''}`)
process.exit(bad ? 1 : 0)
