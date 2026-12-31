// Terraform values and types.
// Type: 'string' | 'number' | 'bool' | 'dynamic'
//     | {k:'list'|'set'|'map', e:Type} | {k:'tuple', e:[Type]} | {k:'object', a:{name:Type}, opt?:{name:Val|null}}
// Val:  {t:Type, v, s}   v = JS primitive | null | UNK | Val[] (list,set,tuple) | Map<string,Val> (map,object); s = sensitive

export const UNK = Symbol('unknown')
export class Val {
  constructor(t, v, s = false) { this.t = t; this.v = v; this.s = s }
  get known() { return this.v !== UNK }
  get isNull() { return this.v === null }
}

export const str = v => new Val('string', v)
export const num = v => new Val('number', v)
export const bool = v => new Val('bool', v)
export const nul = (t = 'dynamic') => new Val(t, null)
export const unknown = (t = 'dynamic') => new Val(t, UNK)
export const kind = t => (typeof t === 'string' ? t : t.k)
export const isPrim = t => t === 'string' || t === 'number' || t === 'bool'
export const isSeq = t => ['list', 'set', 'tuple'].includes(kind(t))
export const isMapLike = t => ['map', 'object'].includes(kind(t))
export const listT = e => ({ k: 'list', e })
export const setT = e => ({ k: 'set', e })
export const mapT = e => ({ k: 'map', e })

export const tuple = items => new Val({ k: 'tuple', e: items.map(i => i.t) }, items)
export const list = (items, e) => new Val(listT(e ?? unify(items.map(i => i.t)) ?? 'dynamic'), items)
export const map = (entries, e) => {
  const m = sortedMap(entries)
  return new Val(mapT(e ?? unify([...m.values()].map(i => i.t)) ?? 'dynamic'), m)
}
export const object = entries => {
  const m = sortedMap(entries)
  return new Val({ k: 'object', a: Object.fromEntries([...m].map(([k, v]) => [k, v.t])) }, m)
}
export function set(items, e) {
  const et = e ?? unify(items.map(i => i.t)) ?? 'dynamic'
  if (items.some(i => !deepKnown(i))) return unknown(setT(et))
  const seen = new Map()
  for (const i of items) seen.set(JSON.stringify(toJS(i)), i)
  return new Val(setT(et), [...seen.values()].sort(cmpVal))
}
const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const cmpVal = (a, b) => (kind(a.t) === 'number' ? a.v - b.v : cmpStr(typeof a.v === 'string' ? a.v : JSON.stringify(toJS(a)), typeof b.v === 'string' ? b.v : JSON.stringify(toJS(b))))
export function sortedMap(entries) {
  const arr = entries instanceof Map ? [...entries] : Array.isArray(entries) ? entries : Object.entries(entries)
  return new Map([...new Map(arr)].sort((a, b) => cmpStr(a[0], b[0])))
}

export const mark = (val, s = true) => (s && !val.s ? new Val(val.t, val.v, true) : val)
export const unmark = val => (val.s ? new Val(val.t, val.v, false) : val)
export function children(val) {
  if (Array.isArray(val.v)) return val.v
  return val.v instanceof Map ? [...val.v.values()] : []
}
export const deepSens = val => val.s || children(val).some(deepSens)
export const deepKnown = val => val.known && children(val).every(deepKnown)
export function deepUnmark(val) {
  if (!deepSens(val)) return val
  if (Array.isArray(val.v)) return new Val(val.t, val.v.map(deepUnmark))
  if (val.v instanceof Map) return new Val(val.t, new Map([...val.v].map(([k, x]) => [k, deepUnmark(x)])))
  return new Val(val.t, val.v)
}

/** Friendly type names used in messages: "list of string", "object", "tuple". */
export function typeName(t) {
  if (t === 'dynamic') return 'dynamic'
  if (typeof t === 'string') return t
  if (t.k === 'object' || t.k === 'tuple') return t.k
  return t.e === 'dynamic' ? `${t.k} of any single type` : `${t.k} of ${typeName(t.e)}`
}
export function typeEq(a, b) {
  if (a === b) return true
  if (typeof a === 'string' || typeof b === 'string' || a.k !== b.k) return false
  if (a.k === 'tuple') return a.e.length === b.e.length && a.e.every((x, i) => typeEq(x, b.e[i]))
  if (a.k === 'object') {
    const ka = Object.keys(a.a)
    return ka.length === Object.keys(b.a).length && ka.every(k => k in b.a && typeEq(a.a[k], b.a[k]))
  }
  return typeEq(a.e, b.e)
}
/** JSON form used in state files and `output -json`. */
export function typeJSON(t) {
  if (typeof t === 'string') return t
  if (t.k === 'tuple') return ['tuple', t.e.map(typeJSON)]
  if (t.k === 'object') return ['object', Object.fromEntries(Object.keys(t.a).sort().map(k => [k, typeJSON(t.a[k])]))]
  return [t.k, typeJSON(t.e)]
}
export function typeFromJSON(j) {
  if (typeof j === 'string') return j
  if (j[0] === 'tuple') return { k: 'tuple', e: j[1].map(typeFromJSON) }
  if (j[0] === 'object') return { k: 'object', a: Object.fromEntries(Object.entries(j[1]).map(([k, x]) => [k, typeFromJSON(x)])) }
  return { k: j[0], e: typeFromJSON(j[1]) }
}

/** Finds a single type all given types convert to, or null. */
export function unify(types) {
  const ts = types.filter(t => t !== 'dynamic')
  if (!ts.length) return types.length ? 'dynamic' : null
  if (ts.every(t => typeEq(t, ts[0]))) return ts[0]
  if (ts.every(isPrim)) return ts.includes('string') || new Set(ts).size > 1 ? 'string' : ts[0]
  const ks = new Set(ts.map(kind))
  if ([...ks].every(k => k === 'tuple' || k === 'list' || k === 'set')) {
    const e = unify(ts.flatMap(t => (t.k === 'tuple' ? t.e : [t.e])))
    return e === null ? null : { k: ks.has('list') || !ks.has('set') ? 'list' : 'set', e }
  }
  if ([...ks].every(k => k === 'object' || k === 'map')) {
    if (!ks.has('map')) {
      const keys = JSON.stringify(Object.keys(ts[0].a).sort())
      if (ts.every(t => JSON.stringify(Object.keys(t.a).sort()) === keys)) {
        const a = {}
        for (const k of Object.keys(ts[0].a)) { a[k] = unify(ts.map(t => t.a[k])); if (a[k] === null) return null }
        return { k: 'object', a }
      }
    }
    const e = unify(ts.flatMap(t => (t.k === 'object' ? Object.values(t.a) : [t.e])))
    return e === null ? null : mapT(e)
  }
  return null
}

export function numToString(n) {
  if (Number.isInteger(n) && Math.abs(n) >= 1e21) {
    const [, sign, i, f = '', e] = /^(-?)(\d)(?:\.(\d+))?e\+(\d+)$/.exec(String(n))
    return sign + (i + f).padEnd(Number(e) + 1, '0')
  }
  return String(n)
}

export class ConvError extends Error {
  constructor(msg, path = '') { super(msg); this.path = path }
  get full() { return this.path ? `${this.path}: ${this.message}` : this.message }
}
const inPath = (seg, fn) => {
  try { return fn() } catch (e) { if (e instanceof ConvError) e.path = seg + e.path; throw e }
}
const mismatch = (val, t) => { throw new ConvError(why(val.t, t)) }
const dyn = t => (t.e === 'dynamic' ? `${t.k} of dynamic` : typeName(t))
/** Says why values of one type can never become another one, in the words of the CLI. */
function why(from, to) {
  const need = `${typeName(to)} required`
  const both = `${isPrim(to) ? to : dyn(to)} required, but have ${typeName(from)}`
  if (isPrim(from) || isPrim(to)) return isPrim(from) === isPrim(to) && to !== 'string' && from === 'string' ? need : both
  if (from.k === 'object' && to.k === 'object') {
    const missing = Object.keys(to.a).filter(k => !(k in from.a) && !(to.opt && k in to.opt)).sort().map(k => JSON.stringify(k))
    if (missing.length) return missing.length === 1 ? `attribute ${missing[0]} is required` : `attributes ${missing.length > 2 ? `${missing.slice(0, -1).join(', ')},` : missing[0]} and ${missing.at(-1)} are required`
    const k = Object.keys(to.a).find(n => n in from.a && !convertible(from.a[n], to.a[n]))
    return `attribute ${JSON.stringify(k)}: ${why(from.a[k], to.a[k])}`
  }
  const structure = from.k === 'tuple' || from.k === 'object'
  if (structure && to.e === 'dynamic' && isSeq(from) === isSeq(to) && to.k !== 'tuple') return `all ${to.k} elements must have the same type`
  if (structure && ['list', 'set', 'map'].includes(to.k)) {
    if (isSeq(from) !== isSeq(to)) return need
    const [n, t] = (from.k === 'tuple' ? from.e.map((x, i) => [i, x]) : Object.entries(from.a)).find(([, x]) => !convertible(x, to.e))
    return `element ${JSON.stringify(n)}: ${why(t, to.e)}`
  }
  if (!structure && ['list', 'set', 'map'].includes(to.k)) return isSeq(from) !== isSeq(to) ? need : `incorrect ${to.k} element type: ${why(from.e, to.e)}`
  return from.k === 'tuple' && to.k === 'object' ? both : need
}

/** Converts a value to a type following Terraform's rules or throws ConvError. */
export function convert(val, t) {
  const r = convert0(val, t)
  return val.s && !r.s ? mark(r) : r
}
function convert0(val, t) {
  if (t === 'dynamic') return val
  if (val.v === null) return new Val(t, null)
  if (typeEq(val.t, t) && !(t.k === 'object' && t.opt) && !hasOpt(t)) return val
  const from = kind(val.t)
  if (from !== 'dynamic' && !convertible(val.t, t)) mismatch(val, t)
  if (!val.known) return new Val(t, UNK)
  if (isPrim(t)) {
    if (!isPrim(val.t)) mismatch(val, t)
    if (t === 'string') return str(val.t === 'number' ? numToString(val.v) : String(val.v))
    if (t === 'number') {
      if (val.t !== 'string') mismatch(val, t)
      if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(val.v)) throw new ConvError('a number is required')
      return num(Number(val.v))
    }
    if (val.t !== 'string') mismatch(val, t)
    if (val.v === 'true' || val.v === 'false') return bool(val.v === 'true')
    throw new ConvError(`a bool is required${['True', 'TRUE', '1', 'False', 'FALSE', '0'].includes(val.v) ? `; to convert from string, use lowercase "${['True', 'TRUE', '1'].includes(val.v)}"` : ''}`)
  }
  if (t.k === 'list' || t.k === 'set') {
    if (!isSeq(val.t)) mismatch(val, t)
    let et = t.e
    if (et === 'dynamic') {
      et = val.t.k === 'tuple' ? unify(val.t.e) ?? (val.v.length ? null : 'dynamic') : val.t.e
      if (et === null) throw new ConvError('all list elements must have the same type')
    }
    const items = val.v.map((x, i) => inPath(`[${i}]`, () => convert(x, et)))
    return t.k === 'set' ? set(items, et) : new Val(listT(et), items)
  }
  if (t.k === 'map') {
    if (!isMapLike(val.t)) mismatch(val, t)
    let et = t.e
    if (et === 'dynamic') {
      et = val.t.k === 'object' ? unify(Object.values(val.t.a)) ?? (val.v.size ? null : 'dynamic') : val.t.e
      if (et === null) throw new ConvError('all map elements must have the same type')
    }
    return new Val(mapT(et), new Map([...val.v].map(([k, x]) => [k, inPath(`["${k}"]`, () => convert(x, et))])))
  }
  if (t.k === 'tuple') {
    if (!isSeq(val.t) || val.v.length !== t.e.length) mismatch(val, t)
    return new Val(t, val.v.map((x, i) => inPath(`[${i}]`, () => convert(x, t.e[i]))))
  }
  if (!isMapLike(val.t)) mismatch(val, t)
  const out = []
  for (const k of Object.keys(t.a)) {
    const x = val.v.get(k)
    if (x === undefined || (x.v === null && t.opt?.[k])) {
      if (!(t.opt && k in t.opt)) {
        if (x === undefined) throw new ConvError(`map has no element for required attribute "${k}"`)
        out.push([k, new Val(t.a[k], null)])
      } else out.push([k, t.opt[k] ? convert(t.opt[k], t.a[k]) : new Val(t.a[k], null)])
    } else out.push([k, inPath(`.${k}`, () => convert(x, t.a[k]))])
  }
  return object(out)
}
const hasOpt = t => typeof t !== 'string' && (t.k === 'object' ? !!t.opt || Object.values(t.a).some(hasOpt) : t.k === 'tuple' ? t.e.some(hasOpt) : hasOpt(t.e))
function convertible(from, to) {
  if (to === 'dynamic' || from === 'dynamic') return true
  if (isPrim(to) || isPrim(from)) return isPrim(from) && isPrim(to) && (to === 'string' || from === 'string' || from === to)
  if (to.k === 'tuple') return from.k === 'tuple' && from.e.length === to.e.length && from.e.every((x, i) => convertible(x, to.e[i]))
  if (to.k === 'object') return from.k === 'map' ? Object.values(to.a).every(x => convertible(from.e, x)) : from.k === 'object' && Object.keys(to.a).every(k => (k in from.a ? convertible(from.a[k], to.a[k]) : !!to.opt && k in to.opt))
  if (isSeq(to) !== isSeq(from)) return false
  if (from.k !== 'tuple' && from.k !== 'object') return convertible(from.e, to.e)
  const items = from.k === 'tuple' ? from.e : Object.values(from.a)
  return to.e === 'dynamic' ? !items.length || unify(items) !== null : items.every(x => convertible(x, to.e))
}

/** Plain JS -> Val. With a type the value is converted; without one tuples/objects are inferred. */
export function fromJS(js, t) {
  let v
  if (js instanceof Val) v = js
  else if (js === null || js === undefined) return nul(t ?? 'dynamic')
  else if (typeof js === 'string') v = str(js)
  else if (typeof js === 'number') v = num(js)
  else if (typeof js === 'boolean') v = bool(js)
  else if (Array.isArray(js)) v = tuple(js.map(x => fromJS(x)))
  else v = object(Object.entries(js).map(([k, x]) => [k, fromJS(x)]))
  return t ? convert(v, t) : v
}
/** Val -> plain JS. Unknown parts become `unk` (default null). */
export function toJS(val, unk = null) {
  if (val.v === UNK) return unk
  if (Array.isArray(val.v)) return val.v.map(x => toJS(x, unk))
  if (val.v instanceof Map) return Object.fromEntries([...val.v].map(([k, x]) => [k, toJS(x, unk)]))
  return val.v
}
/** Dotted paths of unknown parts, e.g. ["id", "tags.name", "list[0]"]. */
export function paths(val, test, prefix = '') {
  if (test(val)) return [prefix]
  if (Array.isArray(val.v)) return val.v.flatMap((x, i) => paths(x, test, `${prefix}[${i}]`))
  if (val.v instanceof Map) return [...val.v].flatMap(([k, x]) => paths(x, test, prefix ? `${prefix}.${k}` : k))
  return []
}
/** Marks the parts named by `list` (as produced by paths) sensitive. */
export function markPaths(val, list, prefix = '') {
  if (!list?.length) return val
  if (list.includes(prefix)) return mark(val)
  if (Array.isArray(val.v)) return new Val(val.t, val.v.map((x, i) => markPaths(x, list, `${prefix}[${i}]`)), val.s)
  if (val.v instanceof Map) return new Val(val.t, new Map([...val.v].map(([k, x]) => [k, markPaths(x, list, prefix ? `${prefix}.${k}` : k)])), val.s)
  return val
}

/** Deep equality on the JSON level (list vs tuple does not matter). Unknown is never equal. */
export function equal(a, b) {
  if (!a.known || !b.known) return false
  if (a.v === null || b.v === null) return a.v === b.v
  if (Array.isArray(a.v)) return Array.isArray(b.v) && a.v.length === b.v.length && a.v.every((x, i) => equal(x, b.v[i]))
  if (a.v instanceof Map) return b.v instanceof Map && a.v.size === b.v.size && [...a.v].every(([k, x]) => b.v.has(k) && equal(x, b.v.get(k)))
  return a.v === b.v
}
