// Human readable output: plan diffs, `terraform show`, and output values. Works on Val trees.
import { equal, fromJS, isPrim, kind, mark, numToString, object, tuple, typeName, UNK } from './types.js'

const IDENT = /^[\p{L}_][\p{L}\p{N}_-]*$/u
export const attrName = k => (IDENT.test(k) ? k : JSON.stringify(k))
const pad = n => '    '.repeat(n)
const NOTE = { create: '+', update: '~', delete: '-', noop: ' ' }

// --- differ ----------------------------------------------------------------------------------------------------
// Diff node: {act:'create'|'update'|'delete'|'noop', kind, ...}; act noop with before === after null is dropped by objects of resources.
const isNull = v => v === undefined || v.v === null
const actOf = (b, a) => (isNull(b) ? (isNull(a) ? 'noop' : 'create') : isNull(a) ? 'delete' : equal(b, a) ? 'noop' : 'update')

/** before/after: Val or undefined. ctx: 'list'|'object' only matters for nulls inside dynamic values. */
export function diff(before, after, forces = false) {
  const act = before === undefined && after === undefined ? 'noop' : before === undefined ? 'create' : after === undefined ? 'delete' : actOf(before, after)
  if ((before && before.s) || (after && after.s)) return { act: act === 'update' && !after.known && before.s ? 'update' : act, kind: 'sensitive', forces }
  if (after && after.v === UNK) return { act: isNull(before) ? 'create' : 'update', kind: 'unknown', before: isNull(before) ? null : diff(before, undefined), forces }
  const b = isNull(before) ? null : before
  const a = isNull(after) ? null : after
  if (!a && !b) return { act, kind: 'prim', b: null, a: null, forces }
  const kb = b && shape(b)
  const ka = a && shape(a)
  if (kb && ka && kb !== ka && !(kb === 'object' && ka === 'map') && !(kb === 'map' && ka === 'object')) return { act: 'update', kind: 'typechange', before: diff(b, undefined), after: diff(undefined, a), forces }
  const k = ka ?? kb
  if (k === 'prim') return primDiff(b, a, act, forces)
  if (k === 'list' || k === 'set') {
    const xs = b?.v ?? []
    const ys = a?.v ?? []
    return { act: act, kind: k, items: k === 'set' ? setItems(xs, ys) : listItems(xs, ys), forces }
  }
  const keys = [...new Set([...(b?.v.keys() ?? []), ...(a?.v.keys() ?? [])])].sort()
  return { act: act, kind: k, items: keys.map(n => [n, member(b?.v.get(n), a?.v.get(n))]), forces }
}
const shape = v => (isPrim(v.t) ? 'prim' : { list: 'list', tuple: 'list', set: 'set', map: 'map', object: 'object' }[kind(v.t)] ?? 'prim')

/** Inside objects an attribute that is explicitly null still exists, so going to or from null is an update. */
function member(b, a) {
  const d = diff(b, a)
  return b && a && (d.act === 'delete' || d.act === 'create') && a.known ? { ...d, act: 'update', toNull: d.act === 'delete', fromNull: d.act === 'create' } : d
}

function primDiff(b, a, act, forces) {
  if (b && a && b.t !== a.t) return { act: 'update', kind: 'typechange', before: primDiff(b, null, 'delete'), after: primDiff(null, a, 'create'), forces }
  const jb = b && jsonOf(b)
  const ja = a && jsonOf(a)
  if ((jb || ja) && (!b || jb) && (!a || ja)) return { act, kind: 'json', inner: diff(jb ?? undefined, ja ?? undefined), forces }
  return { act, kind: 'prim', b, a, forces }
}
function jsonOf(v) {
  if (v.t !== 'string' || !/^\s*[[{]/.test(v.v)) return null
  try { return fromJS(JSON.parse(v.v)) } catch { return null }
}
function setItems(xs, ys) {
  return [...xs.map(x => (ys.some(y => equal(x, y)) ? diff(x, x) : diff(x, undefined))), ...ys.filter(y => !xs.some(x => equal(x, y))).map(y => diff(undefined, y))]
}
function listItems(xs, ys) {
  const inside = (p, qs) => qs.some(q => equal(p, q))
  // Same length and different members: compare position by position. Otherwise align on the longest common subsequence.
  if (xs.length === ys.length && !(xs.every(x => inside(x, ys)) && ys.every(y => inside(y, xs)))) return xs.map((x, i) => diff(x, ys[i]))
  const common = lcs(xs, ys)
  const obj = v => v && v.known && v.v !== null && shape(v) === 'object'
  const out = []
  let i = 0
  let j = 0
  let c = 0
  while (i < xs.length || j < ys.length) {
    while (i < xs.length && (c >= common.length || !equal(xs[i], common[c]))) {
      if (obj(xs[i]) && obj(ys[j]) && (c >= common.length || !equal(ys[j], common[c]))) out.push(diff(xs[i++], ys[j++]))
      else out.push(diff(xs[i++], undefined))
    }
    while (j < ys.length && (c >= common.length || !equal(ys[j], common[c]))) out.push(diff(undefined, ys[j++]))
    if (c < common.length) { out.push(diff(xs[i], ys[j])); i++; j++; c++ }
  }
  return out
}
function lcs(a, b) {
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = equal(a[i - 1], b[j - 1]) ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1])
  const out = []
  for (let i = a.length, j = b.length; i && j;) {
    if (equal(a[i - 1], b[j - 1])) { out.unshift(a[i - 1]); i--; j-- } else if (t[i - 1][j] > t[i][j - 1]) i--
    else j--
  }
  return out
}

/** Values without a schema (outputs, `any` attributes) are shown like JSON: maps as objects, sets as lists. */
export function untyped(v) {
  if (!v || !v.known || v.v === null) return v
  if (Array.isArray(v.v)) { const t = tuple(v.v.map(untyped)); return v.s ? mark(t) : t }
  if (v.v instanceof Map) { const o = object([...v.v].map(([k, x]) => [k, untyped(x)])); return v.s ? mark(o) : o }
  return v
}

// --- renderer --------------------------------------------------------------------------------------------------
// opts: {all: show unchanged children, hide: no action symbols, noNull: omit "-> null"}
const sym = (act, o) => (o.hide ? '' : `  ${NOTE[act]} `)
const nullSuffix = (d, o) => ((d.act === 'delete' && !o.noNull) || d.toNull ? ' -> null' : '')
const force = d => (d.forces ? ' # forces replacement' : '')
const hidden = (n, what) => `# (${n} unchanged ${what}${n === 1 ? '' : 's'} hidden)`

export function render(d, indent, o) {
  if (d.fromNull) return `null -> ${render({ ...d, fromNull: false, act: 'create' }, indent, o)}`
  switch (d.kind) {
    case 'sensitive': return `(sensitive value)${nullSuffix(d, o)}${force(d)}`
    case 'unknown': return d.before ? `${render(d.before, indent, { ...o, noNull: true })} -> (known after apply)${force(d)}` : `(known after apply)${force(d)}`
    case 'typechange': return `${render(d.before, indent, { ...o, noNull: true })} -> ${render(d.after, indent, o)}${force(d)}`
    case 'json': {
      const s = d.inner.act === 'update' ? sym('update', o) : sym('noop', o)
      const inner = render(d.inner, indent + 1, { ...o, noNull: true })
      if (!inner.includes('\n')) return `jsonencode(${inner})${force(d)}`
      return `jsonencode(${force(d)}\n${pad(indent + 1)}${s}${inner}\n${pad(indent)}${sym('noop', o)})${nullSuffix(d, o)}`
    }
    case 'prim': return renderPrim(d, indent, o)
    case 'list': case 'set': return renderList(d, indent, o)
    default: return renderObject(d, indent, o)
  }
}
const primText = v => (v === null || v.v === null ? 'null' : v.t === 'string' ? JSON.stringify(v.v) : v.t === 'number' ? numToString(v.v) : String(v.v))
function renderPrim(d, indent, o) {
  const multi = v => v && v.t === 'string' && v.v.includes('\n')
  if (multi(d.b) || multi(d.a)) {
    const lines = v => (v ? v.v.replace(/\n$/, '').split('\n').map(x => fromJS(x)) : [])
    const items = d.b && d.a ? (d.act === 'noop' ? lines(d.a).map(x => diff(x, x)) : listItems(lines(d.b), lines(d.a))) : lines(d.b ?? d.a).map(x => diff(x, x))
    const row = (act, v) => `${pad(indent + 1)}${sym(act, o)}${v.v}\n`
    const body = items.map(i => (i.act === 'update' ? row('delete', i.b) + row('create', i.a) : row(i.act, i.a ?? i.b))).join('')
    return `<<-EOT${force(d)}\n${body}${pad(indent)}${sym('noop', o)}EOT${nullSuffix(d, o)}`
  }
  if (d.act === 'update' && !d.toNull) return `${primText(d.b)} -> ${primText(d.a)}${force(d)}`
  return `${primText(d.a ?? d.b)}${nullSuffix(d, o)}${force(d)}`
}
function renderList(d, indent, o) {
  if (!d.items.length) return `[]${nullSuffix(d, o)}${force(d)}`
  const eo = { ...o, noNull: true }
  const uo = { ...o, all: true }
  const row = (i, oo) => `${pad(indent + 1)}${sym(i.act, oo)}${render(i, indent + 1, oo)},\n`
  let out = `[${force(d)}\n`
  let skipped = []
  let next = false
  for (const i of d.items) {
    if (i.act === 'noop' && !next && !o.all) { skipped.push(i); continue }
    next = false
    let oo = eo
    if (d.kind === 'list') {
      if (skipped.length > 1) out += `${pad(indent + 1)}${sym('noop', o)}${hidden(skipped.length - 1, 'element')}\n`
      if (skipped.length) out += row(skipped.at(-1), uo)
      skipped = []
      if (i.act === 'noop') oo = uo
      else next = true
    }
    out += row(i, oo)
  }
  if (skipped.length) out += `${pad(indent + 1)}${sym('noop', o)}${hidden(skipped.length, 'element')}\n`
  return `${out}${pad(indent)}${sym('noop', o)}]${nullSuffix(d, o)}`
}
function renderObject(d, indent, o) {
  if (!d.items.length) return `{}${nullSuffix(d, o)}${force(d)}`
  const isMap = d.kind === 'map'
  const name = isMap ? k => JSON.stringify(k) : attrName
  const eo = { ...o, noNull: !isMap || d.act === 'delete' || o.noNull }
  const w = Math.max(...d.items.map(i => name(i[0]).length))
  let out = `{${force(d)}\n`
  let n = 0
  for (const [k, i] of d.items) {
    if (i.act === 'noop' && !o.all) { n++; continue }
    out += `${pad(indent + 1)}${sym(i.act, eo)}${name(k).padEnd(w)} = ${render(i, indent + 1, eo)}\n`
  }
  if (n) out += `${pad(indent + 1)}${sym('noop', o)}${hidden(n, isMap ? 'element' : 'attribute')}\n`
  return `${out}${pad(indent)}${sym('noop', o)}}${nullSuffix(d, o)}`
}

/** Body of a resource block. before/after: Map name -> Val or null; forced: attribute names that force replacement. */
export function renderBlock(before, after, { forced = [], all = false, hide = false, attrs = {} } = {}) {
  const json = m => m && new Map([...m].map(([k, v]) => [k, attrs[k]?.type === 'dynamic' ? untyped(v) : v]))
  before = json(before)
  after = json(after)
  const keys = [...new Set([...(before?.keys() ?? []), ...(after?.keys() ?? [])])].sort()
  const items = keys.map(k => [k, diff(before?.get(k), after?.get(k), forced.includes(k))]).filter(([k, d]) => !(isNull(before?.get(k)) && isNull(after?.get(k)) && d.act === 'noop'))
    .map(([k, d]) => [k, isNull(before?.get(k)) && isNull(after?.get(k)) ? null : d]).filter(x => x[1])
  const o = { hide, all }
  if (!items.length) return `{\n${hide ? '' : '    '}}`
  const w = Math.max(...items.map(i => i[0].length))
  let out = '{\n'
  let n = 0
  for (const [k, d] of items) {
    const important = k === 'id' || k === 'name' || k === 'tags'
    if (d.act === 'noop' && !all && !important) { n++; continue }
    out += `${pad(1)}${sym(d.act, o)}${k.padEnd(w)} = ${render(d, 1, important ? { ...o, all: true } : o)}\n`
  }
  if (n) out += `${pad(1)}${sym('noop', o)}${hidden(n, 'attribute')}\n`
  return `${out}${hide ? '' : '    '}}`
}

/** Value syntax used by `terraform output` and `console`. */
export function formatValue(v, indent = 0) {
  if (v.s) return '(sensitive value)'
  if (v.v === UNK) return '(known after apply)'
  const k = kind(v.t)
  if (v.v === null) return k === 'dynamic' ? 'null' : isPrim(v.t) ? `to${v.t}(null)` : `null /* ${typeName(v.t)} */`
  if (k === 'string') {
    if (v.v.includes('\n')) return indent ? `<<-EOT\n${v.v.split('\n').map(l => `${' '.repeat(indent)}${l}\n`).join('')}${' '.repeat(indent)}EOT` : `<<EOT\n${v.v}\nEOT`
    return JSON.stringify(v.v)
  }
  if (isPrim(v.t)) return primText(v)
  const sp = ' '.repeat(indent)
  const seq = (o, c) => (v.v.length ? `${o}[\n${v.v.map(x => `${sp}  ${formatValue(x, indent + 2)},\n`).join('')}${sp}]${c}` : `${o}[]${c}`)
  if (k === 'tuple') return seq('', '')
  if (k === 'list' || k === 'set') return seq(`to${k}(`, ')')
  const [o, c] = k === 'map' ? ['tomap(', ')'] : ['', '']
  return v.v.size ? `${o}{\n${[...v.v].map(([n, x]) => `${sp}  ${JSON.stringify(n)} = ${formatValue(x, indent + 2)}\n`).join('')}${sp}}${c}` : `${o}{}${c}`
}
