// Differential test: the simulator must print what the real CLI printed (tests/golden, captured with terraform_data).
// Normalised on both sides: ANSI codes, UUIDs (by first appearance), trailing blank lines, and the order of
// independent progress lines. Everything else must match exactly, except the differences listed in ALLOWED.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Workspace } from '../../src/tf/index.js'
import { digest, normalize, playScenario, simulate, transcript } from '../../tools/normalize.mjs'
import { scenarios } from '../../tools/differential-scenarios.mjs'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../golden')
const HOLDER = { ID: 'bbbbbbbb-0000-4000-8000-00000000000f', Path: '', Operation: 'OperationTypeApply', Who: 'player@slate', Version: '1.17.3', Created: '2026-01-01 00:00:00.000000000 +0000 UTC', Info: '' }

/** case -> {step index (recorded steps): reason}. The step is run but its text is not compared. */
const ALLOWED = {
  'validate-count-and-foreach': { 0: 'real `init` prints each structural error twice; the simulator prints it once' },
}

function readTree(dir, base = '') {
  const out = {}
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (base === '' && ['phases', 'cmd.json', 'expected.txt'].includes(e.name)) continue
    if (e.isDirectory()) Object.assign(out, readTree(path.join(dir, e.name), `${base}${e.name}/`))
    else out[base + e.name] = fs.readFileSync(path.join(dir, e.name), 'utf8')
  }
  return out
}
const quote = a => (/^[\w./=:$-]+$/.test(a) ? a : `'${a}'`)

for (const name of fs.readdirSync(DIR).sort()) {
  const dir = path.join(DIR, name)
  if (!fs.existsSync(path.join(dir, 'expected.txt'))) continue
  test(`golden: ${name}`, () => {
    const spec = JSON.parse(fs.readFileSync(path.join(dir, 'cmd.json'), 'utf8'))
    const expected = fs.readFileSync(path.join(dir, 'expected.txt'), 'utf8')
    const phases = { main: readTree(dir) }
    if (fs.existsSync(path.join(dir, 'phases'))) for (const p of fs.readdirSync(path.join(dir, 'phases'))) phases[p] = readTree(path.join(dir, 'phases', p))
    const backends = new Map()
    const ws = new Workspace({ backends, env: spec.env })
    let phase = null
    const got = []
    let recorded = 0
    for (const step of spec.steps) {
      const want = step.phase ?? phase ?? 'main'
      if (want !== phase) {
        for (const f of Object.keys(ws.files)) if (f !== '.terraform.lock.hcl') ws.removeFile(f)
        for (const [f, t] of Object.entries(phases[want])) ws.setFile(f, t)
        phase = want
      }
      const args = step.args.map(a => a.replace('$LOCK_ID', HOLDER.ID))
      const r = simulate(ws, `terraform ${args.map(quote).join(' ')} -no-color`, step.stdin)
      if (step.args[0] === 'init' && spec.lockHeldBy) {
        const b = ws.backend()
        b.lock = { ...HOLDER, Path: b.type === 'local' ? 'terraform.tfstate' : '' }
      }
      assert.equal(r.exit, step.exit, `exit code of ${step.args.join(' ')}:\n${r.text}`)
      if (!step.record) continue
      const allowed = ALLOWED[name]?.[recorded++]
      got.push(`$ terraform ${step.args.map(quote).join(' ')}\n${allowed ? 'ALLOWED' : r.text}\n[exit ${r.exit}]\n`)
    }
    const blocks = expected.split(/^(?=\$ terraform )/m)
    for (const i of Object.keys(ALLOWED[name] ?? {})) blocks[i] = blocks[i].replace(/^(\$ .*\n)[\s\S]*(?=\[exit)/, '$1ALLOWED\n')
    assert.equal(normalize(got.join('\n')), normalize(blocks.join('')))
  })
}
test('golden allowances refer to existing cases', () => {
  for (const n of Object.keys(ALLOWED)) assert.ok(fs.existsSync(path.join(DIR, n)), n)

})

// What the real CLI printed for the scenarios of tools/differential-scenarios.mjs, saved by `node tools/differential.mjs --save`.
const SAVED = JSON.parse(fs.readFileSync(path.join(DIR, 'differential.json'), 'utf8'))
for (const s of scenarios) {
  const saved = SAVED[s.name]
  if (!saved) continue
  test(`real CLI: ${s.name}`, () => {
    const got = transcript(s, playScenario(Workspace, s, [...saved.boxed].map(x => x === '1')))
    if (saved.digest) assert.equal(digest(got), saved.digest, 'run tools/differential.mjs with --show to see the difference')
    else assert.equal(got, saved.text)
  })
}
test('every scenario is saved or disclosed', () => {
  const names = new Set(scenarios.map(s => s.name))
  assert.deepEqual(Object.keys(SAVED).filter(n => !names.has(n)), [])
  assert.ok(Object.keys(SAVED).length >= 450)
  // `known` is also set by the tool when only the repetition of structural errors by init differs.
  const open = scenarios.filter(s => !SAVED[s.name] && !s.known && !s.steps.some(x => /\binit\b/.test(x.run)))
  assert.deepEqual(open.map(s => s.name), [])
})
