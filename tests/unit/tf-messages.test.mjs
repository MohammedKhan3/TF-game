// Messages that tools/differential.mjs cannot compare, because the real CLI would need a provider, a registry or a remote
// backend for them. The wording follows the sources of Terraform 1.17.3.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Workspace } from '../../src/tf/index.js'
import { REAL_FLAGS } from '../../src/tf/real.js'
import { createRegistry } from '../../src/content/provider.js'

const flat = r => r.lines.map(l => l.text).join('\n').replace(/[\s│]+/g, ' ')
const need = (version = '~> 2.0', source = 'farrow/reach', name = 'reach') => `terraform {\n  required_providers {\n    ${name} = {\n      source  = "${source}"\n      version = "${version}"\n    }\n  }\n}\n`
const ws = (main, extra = {}) => new Workspace({ registry: createRegistry(), color: false, files: { 'main.tf': main, ...extra } })
const bridge = length => `resource "reach_bridge" "gorge" {\n  site   = "outpost-gorge"\n  length = ${length}\n}\n`

test('U8: errors of the provider name the object, at validate and at plan', () => {
  const w = ws(need() + bridge(50))
  w.run('terraform init')
  for (const c of ['validate', 'plan']) assert.match(flat(w.run(`terraform ${c}`)), /Error: Invalid Attribute Value with reach_bridge\.gorge, on main\.tf line 11/, c)
  // The number is known only once the variable has a value, so this is found while planning.
  w.setFile('main.tf', `${need()}variable "n" {\n  default = [1, 50]\n}\n${bridge('var.n[count.index]').replace('{\n', '{\n  count = 2\n')}`)
  assert.equal(w.run('terraform validate').ok, true)
  assert.match(flat(w.run('terraform plan')), /with reach_bridge\.gorge\[1\], on main\.tf line/)
})
test('U8: errors about the form of a block name no object', () => {
  const w = ws(need() + bridge('"far"'))
  w.run('terraform init')
  const [d] = w.run('terraform validate').diagnostics
  assert.equal(d.summary, 'Incorrect attribute value type')
  assert.equal(d.address, undefined)
})
test('U6: a command that the slate has is suggested first', () => {
  assert.match(flat(ws('').run('terraform status')), /has no command named "status"\. Did you mean "state"\?/)
  assert.match(flat(ws('').run('terraform stacs')), /Did you mean "stacks"\?/)
})
test('U12: options of init', () => {
  for (const f of ['enable-pluggable-state-storage-experiment', 'state-provider-lock-file']) assert.ok(REAL_FLAGS.init.includes(f), f)
})
test('init: a provider nobody publishes, and the hint at the right one', () => {
  const mast = 'resource "signal_mast" "root" {\n  site = "x"\n  tone = "low"\n}\n'
  const alone = flat(ws(mast).run('terraform init'))
  assert.match(alone, /provider registry registry\.terraform\.io does not have a provider named registry\.terraform\.io\/hashicorp\/signal All modules should specify their required_providers/)
  const w = ws(mast, { 'm/main.tf': need('~> 1.0', 'vane/signal', 'signal'), 'm.tf': 'module "m" {\n  source = "./m"\n}\n' })
  assert.match(flat(w.run('terraform init')), /Did you intend to use vane\/signal\? If so, you must specify that source address in each module which requires that provider\. To see which modules are currently depending on hashicorp\/signal, run the following command: terraform providers/)
  assert.match(flat(ws(need('1.0', 'github.com/farrow/reach')).run('terraform init')), /Error: Invalid provider registry host The given source address "github\.com\/farrow\/reach" specifies a GitHub repository/)
})
test('init and plan: versions that do not fit', () => {
  const w = ws(need())
  assert.match(flat(w.run('terraform init')), /successfully initialized/)
  w.setFile('main.tf', need('~> 1.0'))
  assert.match(flat(w.run('terraform plan')), /locked version selection 2\.[\d.]+ doesn't match the updated version constraints "~> 1\.0" To update/)
  assert.match(flat(w.run('terraform init')), /must use terraform init -upgrade to allow selection of new versions To see which modules are currently depending on farrow\/reach and what versions are specified, run the following command: terraform providers/)
  w.setFile('main.tf', need('>= 9'))
  assert.match(flat(w.run('terraform init -upgrade')), /no available releases match the given constraints >= 9\.0\.0 To see which modules/)
})
test('s3: a held lock and force-unlock', () => {
  const s3 = 'terraform {\n  backend "s3" {\n    bucket       = "archive"\n    key          = "reach/x"\n    region       = "eu-west-1"\n    use_lockfile = true\n  }\n}\nresource "terraform_data" "a" {\n}\n'
  const w = ws(s3)
  w.run('terraform init')
  const ids = 'RequestID: [0-9A-F]{16}, HostID: [0-9a-z]+,'
  assert.match(flat(w.run('terraform force-unlock -force 2208')), new RegExp(`Failed to unlock state: unable to retrieve file from S3 bucket 'archive' with key 'reach/x\\.tflock': operation error S3: GetObject, https response error StatusCode: 404, ${ids} NoSuchKey`))
  w.backend().lock = { ID: '7c1e', Path: 'archive/reach/x', Operation: 'OperationTypeApply', Who: 'o@archive', Version: '1.17.3', Created: 'then', Info: '' }
  assert.match(flat(w.run('terraform plan')), new RegExp(`Error acquiring the state lock .*StatusCode: 412, ${ids} api error PreconditionFailed: .*Lock Info: ID: 7c1e`))
  assert.match(flat(w.run('terraform force-unlock -force 2208')), /lock ID '2208' does not match the existing lock ID '7c1e' Lock Info: ID: 7c1e/)
  assert.equal(w.run('terraform force-unlock -force 7c1e').ok, true)
})
