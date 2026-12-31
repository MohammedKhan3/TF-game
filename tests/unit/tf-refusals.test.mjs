// What the slate must refuse and what it takes from the shell: findings of the Terraform judge on the full game that
// cannot be compared with the real CLI by tools/differential.mjs (remote backends, saved games) or are worth a direct test.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Workspace } from '../../src/tf/index.js'
import { splitLine } from '../../src/tf/shell.js'

const flat = r => r.lines.map(l => l.text).join('\n').replace(/[\s│╷╵]+/g, ' ')
const s3 = (over = {}) => `terraform {\n  backend "s3" {\n${Object.entries({ bucket: '"far-shore"', key: '"book/tide.tfstate"', region: '"eu-west-1"', ...over }).filter(([, v]) => v).map(([k, v]) => `    ${k} = ${v}`).join('\n')}\n  }\n}\n`
const init = over => new Workspace({ files: { 'main.tf': s3(over) } }).run('terraform init')
const LEVEL = 'variable "level" {\n  type = number\n}\noutput "level" {\n  value = var.level\n}\n'
const ws = main => new Workspace({ files: { 'main.tf': main } })

test('F4: the region of an s3 backend must exist, unless its check is skipped', () => {
  assert.equal(init().ok, true)
  const bad = init({ region: '"farrow"' })
  assert.equal(bad.ok, false)
  assert.match(flat(bad), /Error: Invalid region value .* Invalid AWS Region: farrow/)
  assert.equal(init({ region: '"farrow"', skip_region_validation: 'true' }).ok, true)
})
test('F4: an s3 backend without a region, a key or a bucket is refused', () => {
  for (const k of ['region', 'key', 'bucket']) assert.equal(init({ [k]: null }).ok, false, k)
  for (const k of ['key', 'bucket']) assert.equal(init({ [k]: '""' }).ok, false, `empty ${k}`)
  assert.match(flat(init({ region: null })), /Missing region value/)
})
test('F14: a value in front of the command lasts for that command', () => {
  const w = ws(LEVEL)
  w.run('terraform init')
  assert.match(flat(w.run('TF_VAR_level=7 terraform plan')), /level = 7/)
  assert.match(flat(w.run('terraform plan -input=false')), /No value for required variable/)
})
test('F14: export lasts, also in a saved game; unset ends it', () => {
  const w = ws(LEVEL)
  w.run('terraform init')
  w.run('export TF_VAR_level=7')
  const again = Workspace.restore ? Workspace.restore(JSON.parse(JSON.stringify(w.serialize())), {}) : w
  for (const x of [w, again]) assert.match(flat(x.run('terraform plan -input=false')), /level = 7/)
  w.run('unset TF_VAR_level')
  assert.equal(w.run('terraform plan -input=false').ok, false)
})
test('F14: other settings and $ are called unsupported, and nothing runs', () => {
  const w = ws(LEVEL)
  assert.match(flat(w.run('TF_LOG=debug terraform init')), /TF_LOG .*not supported in this simulator/)
  assert.match(splitLine('terraform plan -var level=$HOME').unsupported, /\$/)
  assert.equal(splitLine("terraform plan -var 'level=$HOME'").unsupported, undefined)
  assert.match(flat(w.run('terraform plan -var level=$HOME')), /value of a variable or command \(\$\) is not available here, so nothing was run/)
})
test('what a message says about values: unknown and sensitive ones only when they are the reason', () => {
  const w = ws('variable "s" {\n  sensitive = true\n  default = "x"\n}\noutput "a" {\n  value = tonumber(var.s)\n}\n')
  w.run('terraform init')
  assert.doesNotMatch(flat(w.run('terraform plan')), /has a sensitive value/)
})
