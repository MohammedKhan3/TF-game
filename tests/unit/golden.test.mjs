// Differential test: the simulator must print what the real CLI printed (tests/golden, captured with terraform_data).
// Normalised on both sides: ANSI codes, UUIDs (by first appearance), trailing blank lines, and the order of
// independent progress lines. Everything else must match exactly, except the differences listed in ALLOWED.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Workspace } from '../../src/tf/index.js'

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
const PROGRESS = /^\S+( \(deposed object \w+\))?: (Refreshing state|Creating|Creation|Modifying|Modifications|Destroying|Destruction|Reading|Read)/
function normalize(text) {
  const ids = new Map()
  let s = text.replace(/\x1b\[[0-9;]*m/g, '').replace(/deposed object \w+/g, 'deposed object 0a1b2c3d')
  const lines = s.split('\n').map(l => l.replace(/\s+$/, ''))
  const id = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
  // Sort runs of progress lines by address without ids, then number the ids.
  const out = []
  for (let i = 0; i < lines.length;) {
    let j = i
    while (j < lines.length && PROGRESS.test(lines[j])) j++
    if (j > i) { out.push(...lines.slice(i, j).sort((a, b) => (a.replace(id, '') < b.replace(id, '') ? -1 : 1))); i = j } else out.push(lines[i++])
  }
  s = out.join('\n').replace(id, m => { if (!ids.has(m)) ids.set(m, `id-${ids.size + 1}`); return ids.get(m) })
  return s.replace(/\n+(\[exit)/g, '\n$1').trimEnd()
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
      let r = ws.run(`terraform ${args.map(quote).join(' ')} -no-color`)
      const lines = [...r.lines]
      const answers = (step.stdin ?? '').split('\n')
      while (r.prompt) {
        const p = lines.pop().text
        r = ws.answer(answers.shift() ?? '')
        lines.push({ text: p + r.lines[0].text }, ...r.lines.slice(1))
      }
      if (step.args[0] === 'init' && spec.lockHeldBy) {
        const b = ws.backend()
        b.lock = { ...HOLDER, Path: b.type === 'local' ? 'terraform.tfstate' : '' }
      }
      assert.equal(r.exitCode, step.exit, `exit code of ${step.args.join(' ')}:\n${lines.map(l => l.text).join('\n')}`)
      if (!step.record) continue
      const allowed = ALLOWED[name]?.[recorded++]
      got.push(`$ terraform ${step.args.map(quote).join(' ')}\n${allowed ? 'ALLOWED' : lines.map(l => l.text).join('\n')}\n[exit ${r.exitCode}]\n`)
    }
    const blocks = expected.split(/^(?=\$ terraform )/m)
    for (const i of Object.keys(ALLOWED[name] ?? {})) blocks[i] = blocks[i].replace(/^(\$ .*\n)[\s\S]*(?=\[exit)/, '$1ALLOWED\n')
    assert.equal(normalize(got.join('\n')), normalize(blocks.join('')))
  })
}
test('golden allowances refer to existing cases', () => {
  for (const n of Object.keys(ALLOWED)) assert.ok(fs.existsSync(path.join(DIR, n)), n)

})
