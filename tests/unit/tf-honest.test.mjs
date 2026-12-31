// The simulator never calls something non-existent that exists in the real tool, and treats a line as a shell does.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { functionNames, parseHCL, splitLine, Workspace } from '../../src/tf/index.js'
import { REAL_ARGUMENTS, REAL_BLOCKS, REAL_COMMANDS, REAL_FLAGS, REAL_FUNCTIONS } from '../../src/tf/real.js'
import { DIFFERENCES } from '../../src/content/differences.js'

const DENIED = /There is no function named|has no command named|not defined|not expected here|does not have a provider/
const A = 'resource "terraform_data" "a" {\n  input = "oak"\n}\n'
const flat = r => r.lines.map(l => l.text).join('\n').replace(/[\s│]+/g, ' ')
const ws = (main = A, extra = {}) => { const w = new Workspace({ files: { 'main.tf': main }, ...extra }); w.run('terraform init'); return w }
const honest = (r, what) => assert.doesNotMatch(flat(r), DENIED, what)

test('T3: every real function works or is called unsupported', () => {
  assert.equal(REAL_FUNCTIONS.length, 119)
  for (const f of REAL_FUNCTIONS) {
    for (const name of [f, `core::${f}`]) {
      const r = ws(`output "x" {\n  value = ${name}()\n}\n`).run('terraform validate')
      honest(r, name)
      if (!functionNames.includes(f)) assert.match(flat(r), /is not supported in this simulator/, name)
    }
  }
  assert.match(flat(ws('output "x" {\n  value = provider::reach::span(1)\n}\n').run('terraform validate')), /not supported in this simulator/)
  assert.match(flat(ws('output "x" {\n  value = bridgeify(1)\n}\n').run('terraform validate')), /There is no function named "bridgeify"/)
})
test('T3: every real command and option works or is called unsupported', () => {
  for (const [c, subs] of Object.entries(REAL_COMMANDS)) for (const line of [c, ...subs.map(s => `${c} ${s}`)]) honest(ws().run(`terraform ${line}`), line)
  for (const [c, flags] of Object.entries(REAL_FLAGS)) for (const f of flags) honest(ws().run(`terraform ${c} -${f}`), `${c} -${f}`)
  assert.match(flat(ws().run('terraform wibble')), /has no command named "wibble"/)
})
test('T3: every real block and argument is called unsupported', () => {
  const inside = {
    '': b => b, terraform: b => `terraform {\n${b}\n}\n`, resource: b => `resource "terraform_data" "a" {\n${b}\n}\n`, data: b => `data "terraform_data" "a" {\n${b}\n}\n`, provider: b => `provider "reach" {\n${b}\n}\n`, check: b => `check "a" {\n${b}\n}\n`,
    lifecycle: b => `resource "terraform_data" "a" {\n  lifecycle {\n${b}\n  }\n}\n`, output: b => `output "a" {\n  value = 1\n${b}\n}\n`, variable: b => `variable "a" {\n${b}\n}\n`, module: b => `module "a" {\n  source = "./m"\n${b}\n}\n`, import: b => `import {\n  to = terraform_data.a\n  id = "x"\n${b}\n}\n`,
    'backend s3': b => `terraform {\n  backend "s3" {\n    bucket = "b"\n    key    = "k"\n    region = "eu-west-1"\n${b}\n  }\n}\n`,
    'backend http': b => `terraform {\n  backend "http" {\n    address = "https://x"\n${b}\n  }\n}\n`,
  }
  for (const [where, list, form] of [...Object.entries(REAL_BLOCKS).map(([w, l]) => [w, l, b => `${b} "x" {\n}`]), ...Object.entries(REAL_ARGUMENTS).map(([w, l]) => [w, l, a => `${a} = true`])]) {
    for (const b of list) {
      const r = new Workspace({ files: { 'main.tf': inside[where](form(b)), 'm/x.tf': '' } }).run('terraform init && terraform validate')
      honest(r, `${b} in ${where || 'a file'}`)
      assert.equal(r.ok, false, `${b} in ${where || 'a file'}`)
    }
  }
})
test('T4: a provider outside the game is never said to be missing from the registry', () => {
  const need = s => `terraform {\n  required_providers {\n    x = {\n      source = "${s}"\n    }\n  }\n}\n`
  const aws = flat(new Workspace({ files: { 'main.tf': need('hashicorp/aws') } }).run('terraform init'))
  assert.match(aws, /hashicorp\/aws is a real provider, but it is not supported in this simulator/)
  const other = flat(new Workspace({ files: { 'main.tf': need('someone/thing') } }).run('terraform init'))
  assert.match(other, /this simulator has no provider named .*someone\/thing.*no connection to the real registry/)
  for (const t of [aws, other]) assert.doesNotMatch(t, DENIED)
})
test('K5: a data source written as a resource is recognised, and the reverse', () => {
  const type = { attrs: { name: { type: 'string', optional: true } } }
  const registry = { 'a/reach': { versions: ['1.0.0'], resources: { reach_gate: type }, dataSources: { reach_site: type } } }
  const head = 'terraform {\n  required_providers {\n    reach = {\n      source = "a/reach"\n    }\n  }\n}\n'
  const run = body => flat(ws(head + body, { registry }).run('terraform validate'))
  assert.match(run('resource "reach_site" "a" {\n}\n'), /does not support resource type "reach_site"\. Did you intend to use the data source "reach_site"\? If so, declare this using a "data" block instead of a "resource" block\./)
  assert.match(run('data "reach_gate" "a" {\n}\n'), /does not support data source "reach_gate"\. Did you intend to use the managed resource type "reach_gate"\?/)
})

test('T1: a line runs as in a shell', () => {
  const w = new Workspace({ files: { 'main.tf': A } })
  assert.equal(w.run('terraform init && terraform plan').plan.summary.add, 1)
  assert.equal(w.run('terraform plan foo && terraform apply -auto-approve').ok, false)
  assert.equal(w.backend().state, null)
  assert.equal(w.run('terraform plan foo; terraform validate').ok, true)
  assert.equal(w.run('terraform validate # && terraform apply').ok, true)
  assert.equal(w.run('terraform init foo').ok, false)
  assert.equal(w.run('terraform validate foo').ok, false)
  let r = w.run('terraform apply && terraform state list')
  assert.equal(r.prompt.kind, 'approve')
  r = w.answer('y')
  assert.equal(r.ok, false)
  assert.equal(w.backend().state, null)
  w.run('terraform apply && terraform state list')
  assert.match(flat(w.answer('yes')), /Apply complete!.*terraform_data\.a/)
})
test('T1: what the slate cannot do runs nothing and says so', () => {
  for (const line of ['terraform apply -auto-approve | grep oak', 'terraform apply -auto-approve > out.txt', 'terraform apply -auto-approve &', 'terraform apply -auto-approve "x']) {
    const w = ws()
    assert.equal(w.run(line).ok, false, line)
    assert.equal(w.backend().state, null, line)
  }
  assert.deepEqual(splitLine('a "b && c" && d # e').map(x => x.words), [['a', 'b && c'], ['d']])
})
test('-chdir works in a subdirectory with its own state, which is saved with the workspace', () => {
  const w = new Workspace({ files: { 'main.tf': A, 'sub/main.tf': A.replace('"a"', '"inner"') } })
  assert.equal(w.run('terraform -chdir=sub init && terraform -chdir=sub apply -auto-approve').ok, true)
  assert.equal(w.backend().state, null)
  const again = Workspace.restore(JSON.parse(JSON.stringify(w.serialize())))
  assert.match(flat(again.run('terraform -chdir=sub state list')), /terraform_data\.inner/)
  assert.equal(w.run('terraform -chdir=nowhere plan').ok, false)
})
test('unusual input never crashes the simulator', () => {
  const w = ws()
  for (const l of ['', ' ', ';', '&&', '|', '#', 'terraform', 'terraform -', 'terraform --', 'terraform plan --', 'terraform plan -var', 'terraform -chdir', 'ls', 'terraform state', 'terraform console', 'terraform plan -var ""', 'terraform fmt ""', "terraform plan '", 'terraform toString', 'terraform plan -constructor']) {
    let r = w.run(l)
    for (let i = 0; r.prompt && i < 5; i++) r = w.answer('exit')
    assert.ok(Array.isArray(r.lines), l)
  }
  assert.ok(parseHCL('a = 1,').diags.length)
})

test('P1: the page of differences names every disclosed difference', () => {
  for (const d of DIFFERENCES) {
    assert.ok(d.title && d.body, JSON.stringify(d))
    assert.ok(d.body.split(/\s+/).length <= 50, `${d.title} is too long`)
  }
  const all = DIFFERENCES.map(d => `${d.title} ${d.body}`).join('\n')
  for (const word of ['no reset', 'invented', 'downloaded', 'hashes', 'minutes', 'any order', 'not supported in this simulator', '16 digits', 'zero', 'first one', 'twice', 'Help texts', 'credentials']) assert.ok(all.includes(word), word)
})
