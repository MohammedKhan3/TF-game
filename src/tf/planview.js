// Text rendering of plans and state, following the layout of the real CLI.
import { wordWrap } from './diag.js'
import { attrName, diff, formatValue, render, renderBlock, untyped } from './render.js'
import { equal, fromJS, mark } from './types.js'
import { outputVal } from './plan.js'

const W = 77
export const RULE = '─'.repeat(77)
const SYMBOL = { create: '  +', update: '  ~', delete: '  -', read: ' <=', 'no-op': '   ' }
const LEGEND = [['create', '  + create'], ['update', '  ~ update in-place'], ['delete', '  - destroy'], ['dtc', '-/+ destroy and then create replacement'], ['ctd', '+/- create replacement and then destroy'], ['read', ' <= read (data resources)']]

function comment(a) {
  const l = [`  # ${a.address} `]
  const note = t => l.push(`\n  # (${t})`)
  if (a.drift) l[0] += a.action === 'delete' ? 'has been deleted' : 'has changed'
  else if (a.action === 'create') l[0] += 'will be created'
  else if (a.action === 'update') l[0] += 'will be updated in-place'
  else if (a.action === 'read') { l[0] += 'will be read during apply'; note(a.reason === 'config_unknown' ? 'config refers to values not yet known' : 'depends on a resource or a module with changes pending') } else if (a.action === 'delete') { l[0] += 'will be destroyed'; if (a.note) note(a.note) } else if (a.action === 'replace') l[0] += { tainted: 'is tainted, so must be replaced', requested: 'will be replaced, as requested', triggered: 'will be replaced due to changes in replace_triggered_by' }[a.reason] ?? 'must be replaced'
  else if (a.prevAddress) l[0] = `  # ${a.prevAddress} has moved to ${a.address}`
  else l[0] += 'will be imported'
  if (a.prevAddress && a.action !== 'no-op') note(`moved from ${a.prevAddress}`)
  if (a.importing && a.action !== 'no-op') note(`imported from "${a.importing}"`)
  if (a.importing && a.action === 'replace') l.push('\n  # Warning: this will destroy the imported resource')
  return l.join('')
}
/** One resource change as text. */
export function changeText(a) {
  const forced = a.action === 'replace' && !a.drift ? a.replacePaths.filter(n => !(a.def.attrs[n].quiet && a.after.get(n).known)) : []
  const symbol = a.action === 'replace' ? (a.cbd ? '+/-' : '-/+') : SYMBOL[a.action]
  return `${comment(a)}\n${symbol} ${a.mode === 'data' ? 'data' : 'resource'} "${a.type}" "${a.name}" ${renderBlock(a.before, a.after, { forced, all: !!a.importing, attrs: a.def.attrs })}`
}

export function summarize(actions) {
  const n = k => actions.filter(a => a.action === k).length
  return { import: actions.filter(a => a.importing).length, add: n('create') + n('replace'), change: n('update'), destroy: n('delete') + n('replace') }
}
const visible = a => a.action !== 'no-op' || a.prevAddress || a.importing
export const isApplyable = p => p.actions.some(visible) || p.outputs.some(o => o.action !== 'no-op') || (p.mode === 'refresh-only' && p.drift.length > 0)

function outputsText(outputs) {
  const list = outputs.filter(o => o.action !== 'no-op')
  if (!list.length) return ''
  const w = Math.max(...outputs.map(o => attrName(o.name).length))
  return list.map(o => {
    const m = v => (v && o.sensitive ? mark(v) : untyped(v) ?? undefined)
    const d = diff(m(o.before), m(o.after))
    const act = { create: '+', update: '~', delete: '-' }[o.action]
    return `  ${act} ${attrName(o.name).padEnd(w)} = ${render(d, 0, {})}`
  }).join('\n')
}

/** Drift worth mentioning: only attributes that other parts of the configuration use, when something changes because of them. */
export function relevantDrift(plan) {
  if (plan.mode === 'refresh-only') return plan.drift
  if (!plan.actions.some(visible) && !plan.outputs.some(o => o.action !== 'no-op')) return []
  return plan.drift.map(d => {
    const used = plan.usedAttrs?.get(d.address)
    if (!used) return null
    if (d.action === 'delete' || used.has('*')) return used.size ? { ...d, relevant: used } : null
    return Object.keys(d.def.attrs).some(n => used.has(n) && !equal(fromJS(d.before[n] ?? null), fromJS(d.after[n] ?? null))) ? { ...d, relevant: used } : null
  }).filter(Boolean)
}
const driftAction = (d, vals) => {
  const before = vals(d.def, { ...d.inst, attrs: d.before })
  let after = d.after && vals(d.def, { ...d.inst, attrs: d.after })
  if (!after) after = new Map([...before].filter(([n]) => d.relevant && !d.relevant.has('*') && !d.relevant.has(n)))
  else if (d.relevant && !d.relevant.has('*')) after = new Map([...after].map(([n, v]) => [n, d.relevant.has(n) ? v : before.get(n)]))
  return { ...d.inst, def: d.def, drift: true, action: d.action, before, after, replacePaths: [] }
}

/** Whole plan as text (without the closing note). plan: {mode, actions, outputs, drift, usedAttrs}. */
export function planText(plan, valsOf, errored = false) {
  const out = []
  const p = t => out.push(t)
  const changes = plan.actions.filter(visible)
  const outputs = outputsText(plan.outputs)
  const drift = relevantDrift(plan)
  if (drift.length) {
    p('\nNote: Objects have changed outside of Terraform\n')
    p(wordWrap('Terraform detected the following changes made outside of Terraform since the last "terraform apply" which may have affected this plan:', W))
    for (const d of drift) p(`\n${changeText(driftAction(d, valsOf))}`)
    p(`\n${wordWrap(plan.mode === 'refresh-only'
      ? '\nThis is a refresh-only plan, so Terraform will not take any actions to undo these. If you were expecting these changes then you can apply this plan to record the updated values in the Terraform state without changing any remote objects.'
      : '\nUnless you have made equivalent changes to your configuration, or ignored the relevant attributes using ignore_changes, the following plan may include actions to undo or respond to these changes.', W)}`)
  }
  if (!changes.length && !outputs) {
    if (errored) p('\nPlanning failed. Terraform encountered an error while generating this plan.\n')
    else if (plan.mode === 'refresh-only') {
      if (!drift.length) p(`\nNo changes. Your infrastructure still matches the configuration.\n\n${wordWrap('Terraform has checked that the real remote objects still match the result of your most recent changes, and found no differences.', W)}`)
    } else if (plan.mode === 'destroy') p(`\nNo changes. No objects need to be destroyed.\n\n${wordWrap('Either you have not created any objects yet or the existing objects were already deleted outside of Terraform.', W)}`)
    else p(`\nNo changes. Your infrastructure matches the configuration.\n\n${wordWrap('Terraform has compared your real infrastructure against your configuration and found no differences, so no changes are needed.', W)}`)
    return out.join('\n')
  }
  if (drift.length) p(`\n${RULE}`)
  const acts = new Set(changes.filter(a => a.action !== 'no-op').map(a => (a.action === 'replace' ? (a.cbd ? 'ctd' : 'dtc') : a.action)))
  if (acts.size) {
    p(wordWrap('\nTerraform used the selected providers to generate the following execution plan. Resource actions are indicated with the following symbols:', W))
    for (const [k, t] of LEGEND) if (acts.has(k)) p(t)
  }
  if (changes.length) {
    p(`\n${errored ? 'Terraform planned the following actions, but then encountered a problem:' : 'Terraform will perform the following actions:'}`)
    for (const a of changes) p(`\n${changeText(a)}`)
    const s = summarize(changes)
    p(`\nPlan: ${s.import ? `${s.import} to import, ` : ''}${s.add} to add, ${s.change} to change, ${s.destroy} to destroy.`)
  }
  if (outputs) {
    p(`\nChanges to Outputs:\n${outputs}`)
    if (!acts.size) p(wordWrap('\nYou can apply this plan to save these new output values to the Terraform state, without changing any real infrastructure.', W))
  }
  return out.join('\n')
}

/** Style class for one output line. */
export function classify(line) {
  if (/^(  # |Plan:|Changes to Outputs|Apply complete|Destroy complete|Outputs:|Terraform has been success|Success!)/.test(line)) return /^(Apply|Destroy|Terraform has|Success)/.test(line) ? 'ok' : 'head'
  if (/^\s*(-\/\+|\+\/-) /.test(line)) return 'rep'
  const m = /^\s*([+~-]) /.exec(line)
  if (m) return { '+': 'add', '~': 'chg', '-': 'del' }[m[1]]
  if (/^\s*#/.test(line)) return 'dim'
  return 'plain'
}

export const stateResourceText = (inst, vals, attrs) => `# ${inst.address}:${inst.tainted ? ' (tainted)' : ''}\n${inst.mode === 'data' ? 'data' : 'resource'} "${inst.type}" "${inst.name}" ${renderBlock(vals, vals, { all: true, hide: true, attrs })}`
export function showOutputs(outputs) {
  const names = Object.keys(outputs)
  if (!names.length) return ''
  return names.map(n => {
    let v = outputVal(outputs[n])
    if (outputs[n].sensitive) v = mark(v)
    else if (v.v instanceof Map && v.t.k === 'object') v = Object.assign(Object.create(Object.getPrototypeOf(v)), v, { v: new Map([...v.v].filter(([, x]) => x.v !== null)) })
    return `${attrName(n)} = ${render(diff(v, v), 0, { all: true, hide: true })}`
  }).join('\n')
}
export const outputLines = outputs => Object.keys(outputs).map(n => `${attrName(n)} = ${outputs[n].sensitive ? '<sensitive>' : formatValue(outputVal(outputs[n]))}`).join('\n')
