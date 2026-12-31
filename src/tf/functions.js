// Built-in function library. Each entry: params (names, '*' suffix = variadic), arg types, implementation.
import {
  Val, UNK, bool, convert, ConvError, deepKnown, deepSens, deepUnmark, equal, isMapLike, isPrim, isSeq, kind, list, listT, map, mark,
  mapT, nul, num, numToString, object, set, setT, str, toJS, tuple, typeName, unify, unknown, fromJS,
} from './types.js'

import { jsonProblem } from './json.js'

/** Thrown by functions: arg = index of the offending argument, or null for a general failure. */
export class FnError extends Error { constructor(msg, arg = null) { super(msg); this.arg = arg } }
const bad = (msg, arg = null) => { throw new FnError(msg, arg) }

const STR = 'string'
const NUM = 'number'
const ANY = 'dynamic'
const SEQ = 'seq' // any list, set or tuple
const LSTR = listT(STR)
const LANY = listT(ANY)
const F = {}
/** spec: 'a:type b:type c*:type' ; opts.ret = type when unknown; opts.shallow = elements may be unknown; opts.nulls = accepts null */
const def = (name, params, ret, fn, opts = {}) => { F[name] = { params, ret, fn, ...opts } }

const items = (v, i) => (isSeq(v.t) ? v.v : bad('list, set, or tuple required', i))
const seqLike = (src, arr) => (src.t.k === 'tuple' ? tuple(arr) : list(arr, src.t.e))
const WHOLE = 'value must be a whole number, between -9223372036854775808 and 9223372036854775807'
const int = (v, prefix = '', arg = null, text = WHOLE) => (Number.isInteger(v.v) ? v.v : bad(prefix + text, arg))

// --- strings
def('upper', [['str', STR]], STR, s => str(s.v.toUpperCase()))
def('lower', [['str', STR]], STR, s => str(s.v.toLowerCase()))
def('title', [['str', STR]], STR, s => str(s.v.replace(/(^|[^\p{L}\p{N}_])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())))
def('trimspace', [['str', STR]], STR, s => str(s.v.trim()))
def('trim', [['str', STR], ['cutset', STR]], STR, (s, c) => str(trimSet(s.v, c.v)))
def('trimprefix', [['str', STR], ['prefix', STR]], STR, (s, p) => str(p.v && s.v.startsWith(p.v) ? s.v.slice(p.v.length) : s.v))
def('trimsuffix', [['str', STR], ['suffix', STR]], STR, (s, p) => str(p.v && s.v.endsWith(p.v) ? s.v.slice(0, -p.v.length) : s.v))
def('startswith', [['str', STR], ['prefix', STR]], 'bool', (s, p) => bool(s.v.startsWith(p.v)))
def('endswith', [['str', STR], ['suffix', STR]], 'bool', (s, p) => bool(s.v.endsWith(p.v)))
def('strcontains', [['str', STR], ['substr', STR]], 'bool', (s, p) => bool(s.v.includes(p.v)))
def('substr', [['str', STR], ['offset', NUM], ['length', NUM]], STR, (s, o, l) => {
  const chars = [...s.v]
  const from = int(o) < 0 ? Math.max(0, chars.length + o.v) : o.v
  return str(chars.slice(from, int(l) < 0 ? undefined : from + l.v).join(''))
})
def('replace', [['str', STR], ['substr', STR], ['replace', STR]], STR, (s, a, b) => {
  if (a.v.length > 1 && a.v.startsWith('/') && a.v.endsWith('/')) return str(s.v.replace(regexOf(a.v.slice(1, -1), 1, 'gu'), b.v.replace(/\$\{?(\w+)\}?/g, (_, n) => (/^\d+$/.test(n) ? `$${n}` : `$<${n}>`))))
  return str(s.v.replaceAll(a.v, () => b.v))
})
def('regex', [['pattern', STR], ['string', STR]], ANY, (p, s) => {
  const m = regexOf(p.v, 0, 'u').exec(s.v)
  if (!m) bad('pattern did not match any part of the given string')
  return matchVal(m)
})
def('regexall', [['pattern', STR], ['string', STR]], listT(ANY), (p, s) => list([...s.v.matchAll(regexOf(p.v, 0, 'gu'))].map(matchVal)))
def('join', [['separator', STR], ['lists*', LSTR]], STR, (sep, ...ls) => str(ls.flatMap((l, n) => l.v.map((x, i) => (x.v === null ? bad(`element ${i} of list ${n + 1} is null; cannot concatenate null values`, n + 1) : x.v))).join(sep.v)))
def('split', [['separator', STR], ['str', STR]], LSTR, (sep, s) => list((s.v === '' ? [''] : s.v.split(sep.v)).map(str), STR))
def('format', [['format', STR], ['args*', ANY]], STR, (f, ...args) => str(format(f.v, args)), { nulls: 1 })
def('formatlist', [['format', STR], ['args*', ANY]], LSTR, (f, ...args) => {
  const lens = args.filter(a => isSeq(a.t) && a.v !== null).map(a => a.v.length)
  const n = lens.length ? Math.max(...lens) : 1
  if (lens.some(l => l !== n)) bad(`argument 2 has length ${lens.at(-1)}, which is inconsistent with argument 1 of length ${lens[0]}`, 2)
  return list(Array.from({ length: n }, (_, i) => {
    try { return str(format(f.v, args.map(a => (isSeq(a.t) && a.v !== null ? a.v[i] : a)))) } catch (e) { if (e instanceof FnError) bad(`error on format iteration ${i}: ${e.message}`); throw e }
  }), STR)
}, { nulls: 1 })
def('jsonencode', [['val', ANY]], STR, v => str(JSON.stringify(toJS(v)).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)), { nulls: true })
def('jsondecode', [['str', STR]], ANY, s => { try { return fromJS(JSON.parse(s.v)) } catch { return bad(jsonProblem(s.v)) } })
def('chomp', [['str', STR]], STR, s => str(s.v.replace(/[\r\n]+$/, '')))
def('indent', [['spaces', NUM], ['str', STR]], STR, (n, s) => str(s.v.replaceAll('\n', `\n${' '.repeat(int(n) < 0 ? bad('the number of spaces must not be negative', 0) : n.v)}`)))
def('strrev', [['str', STR]], STR, s => str([...s.v].reverse().join('')))
def('base64encode', [['str', STR]], STR, s => str(btoa(String.fromCharCode(...new TextEncoder().encode(s.v)))))
def('base64decode', [['str', STR]], STR, s => {
  let bytes
  try { if (!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s.v)) throw new Error(); bytes = Uint8Array.from(atob(s.v), c => c.charCodeAt(0)) } catch { return bad(`failed to decode base64 data ${JSON.stringify(s.v)}`) }
  try { return str(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)) } catch { return bad('the result of decoding the provided string is not valid UTF-8') }
})
def('urlencode', [['str', STR]], STR, s => str(encodeURIComponent(s.v).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replaceAll('%20', '+')))

// --- numbers
def('max', [['numbers*', NUM]], NUM, (...n) => (n.length ? num(Math.max(...n.map(x => x.v))) : bad('must pass at least one number')))
def('min', [['numbers*', NUM]], NUM, (...n) => (n.length ? num(Math.min(...n.map(x => x.v))) : bad('must pass at least one number')))
def('ceil', [['num', NUM]], NUM, n => num(Math.ceil(n.v)))
def('floor', [['num', NUM]], NUM, n => num(Math.floor(n.v)))
def('abs', [['num', NUM]], NUM, n => num(Math.abs(n.v)))
def('signum', [['num', NUM]], NUM, n => num(Math.sign(int(n))))
def('pow', [['num', NUM], ['power', NUM]], NUM, (a, b) => num(a.v ** b.v))
def('log', [['num', NUM], ['base', NUM]], NUM, (a, b) => { const r = Math.log(a.v) / Math.log(b.v); return Number.isNaN(r) ? bad('result is not a number') : num(r) })
def('parseint', [['number', ANY], ['base', NUM]], NUM, (s, b) => {
  if (s.t !== STR) bad(`first argument must be a string, not ${typeName(s.t)}`, 0)
  if (int(b, '', 1) < 2 || b.v > 62) bad('base must be a whole number between 2 and 62 inclusive', 1)
  if (b.v > 36) bad('bases above 36 are not supported in this simulator', 1)
  const digits = `0-${Math.min(9, b.v - 1)}${b.v > 10 ? `a-${String.fromCharCode(86 + b.v)}` : ''}`
  return new RegExp(`^[-+]?[${digits}]+$`, 'i').test(s.v) ? num(parseInt(s.v, b.v)) : bad(`cannot parse "${s.v}" as a base ${b.v} integer`, 0)
})
def('sum', [['list', ANY]], NUM, l => {
  if (isPrim(l.t)) bad('cannot sum noniterable', 0)
  if (!(l.v.length ?? l.v.size)) bad('cannot sum an empty list', 0)
  if (!isSeq(l.t)) bad(`argument must be list, set, or tuple. Received ${typeName(l.t)}`, 0)
  return num(l.v.reduce((a, x) => {
    if (x.v === null) bad('argument must be list, set, or tuple of number values', 0)
    return cleanFloat(a + asNum(x, 0))
  }, 0))
})
def('range', [['params*', NUM]], listT(NUM), (...p) => {
  const [a, b, c] = p.map(x => x.v)
  if (p.length < 1 || p.length > 3) bad('must have one, two, or three arguments')
  const from = p.length === 1 ? 0 : a
  const to = p.length === 1 ? a : b
  const step = c ?? (to < from ? -1 : 1)
  if (step < 0 && to > from) bad('end must be less than start when step is negative', 1)
  if (step > 0 && to < from) bad('end must be greater than start when step is positive', 1)
  if (step === 0 || (to - from) / step > 1024) bad('more than 1024 values were generated; either decrease the difference between start and end or use a smaller step')
  const out = []
  for (let x = from; step > 0 ? x < to : x > to; x = cleanFloat(x + step)) out.push(num(x))
  return list(out, NUM)
})

// --- conversion
def('tostring', [['v', ANY]], STR, v => conv(v, STR), { nulls: true, conv: STR })
def('tonumber', [['v', ANY]], NUM, v => conv(v, NUM), { nulls: true, conv: NUM })
def('tobool', [['v', ANY]], 'bool', v => (v.t === STR && v.v !== 'true' && v.v !== 'false' && v.v !== null ? bad(`cannot convert "${v.v}" to bool; only the strings "true" or "false" are allowed`, 0) : conv(v, 'bool')), { nulls: true })
def('tolist', [['v', ANY]], listT(ANY), v => conv(v, listT(ANY)), { nulls: true, shallow: true })
def('toset', [['v', ANY]], setT(ANY), v => conv(v, setT(ANY)), { nulls: true, shallow: true })
def('tomap', [['v', ANY]], mapT(ANY), v => conv(v, mapT(ANY)), { nulls: true, shallow: true })
def('sensitive', [['value', ANY]], ANY, v => mark(v), { nulls: true, unk: true })
def('nonsensitive', [['value', ANY]], ANY, v => deepUnmark(v), { nulls: true, unk: true, clearsMarks: true })
def('type', [['value', ANY]], STR, v => str(typeName(v.t)), { nulls: true, unk: true })

// --- collections
def('length', [['value', ANY]], NUM, v => {
  if (v.t === STR) return num([...v.v].length)
  if (Array.isArray(v.v)) return num(v.v.length)
  return v.v instanceof Map ? num(v.v.size) : bad('argument must be a string, a collection type, or a structural type')
}, { shallow: true })
def('element', [['list', ANY], ['index', NUM]], ANY, (l, i) => {
  if (!isSeq(l.t) || l.t.k === 'set') bad(`cannot read elements from ${typeName(l.t)}`)
  if (!l.v.length) bad('cannot use element function with an empty list')
  const n = int(i, 'invalid index: ') % l.v.length
  return l.v[n < 0 ? n + l.v.length : n]
}, { shallow: true })
def('lookup', [['inputMap', ANY], ['key', STR], ['default*', ANY]], ANY, (m, k, d, ...more) => {
  if (more.length) bad(`lookup() takes two or three arguments, got ${3 + more.length}`)
  if (!isMapLike(m.t)) bad('lookup() requires a map as the first argument', 0)
  if (m.v.has(k.v)) return m.v.get(k.v)
  if (d) return m.t.k === 'map' ? convertOr(d, m.t.e, 2) : d
  return bad(m.t.k === 'object' ? `the given object has no attribute "${k.v}"` : `the given key does not identify an element in this collection value`, m.t.k === 'object' ? 0 : 1)
}, { shallow: true, nulls: 2 })
def('merge', [['maps*', ANY]], ANY, (...ms) => {
  const out = []
  for (const m of ms) {
    if (m.v === null) continue
    if (!isMapLike(m.t)) bad(`arguments must be maps or objects, got "${typeName(m.t)}"`)
    out.push(...m.v)
  }
  const maps = ms.filter(m => m.v !== null)
  if (maps.length && maps.every(m => m.t.k === 'map')) {
    const e = unify(maps.map(m => m.t.e))
    if (e !== null) return map(out.map(([k, v]) => [k, convert(v, e)]), e)
  }
  return object(out)
}, { shallow: true, nulls: true })
def('concat', [['seqs*', ANY]], ANY, (...ls) => {
  if (!ls.length) bad('at least one argument is required')
  ls.forEach((l, i) => { if (!isSeq(l.t) || l.t.k === 'set') bad(`all arguments must be lists or tuples; got ${typeName(l.t)}`, i) })
  const all = ls.flatMap(l => l.v)
  if (ls.every(l => l.t.k === 'list')) { const e = unify(ls.map(l => l.t.e)); if (e !== null) return list(all.map(x => convert(x, e)), e) }
  return tuple(all)
}, { shallow: true })
def('keys', [['inputMap', ANY]], LSTR, m => {
  if (!isMapLike(m.t)) bad('must have map or object type', 0)
  const ks = [...m.v.keys()].map(str)
  return m.t.k === 'object' ? tuple(ks) : list(ks, STR)
}, { shallow: true })
def('values', [['mapping', ANY]], ANY, m => {
  if (!isMapLike(m.t)) bad('values() requires a map as the first argument')
  const vs = [...m.v.values()]
  return m.t.k === 'object' ? tuple(vs) : list(vs, m.t.e)
}, { shallow: true })
def('contains', [['list', SEQ], ['value', ANY]], 'bool', (l, v) => bool(l.v.some(x => sameAs(x, v))), { nulls: 1, seqError: 'argument must be list, tuple, or set' })
def('index', [['list', ANY], ['value', ANY]], NUM, (l, v) => {
  if (!isSeq(l.t) || l.t.k === 'set') bad('argument must be a list or tuple')
  if (!l.v.length) bad('cannot search an empty list')
  const i = l.v.findIndex(x => sameAs(x, v))
  return i < 0 ? bad('item not found') : num(i)
})
def('flatten', [['list', SEQ]], ANY, l => {
  const out = []
  const walk = v => { for (const x of v.v) if (isSeq(x.t) && x.known && x.v !== null) walk(x); else out.push(x) }
  walk(l)
  return tuple(out)
}, { shallow: true, seqError: 'can only flatten lists, sets and tuples' })
def('distinct', [['list', LANY]], ANY, l => {
  const out = []
  for (const x of asList(l)) if (!out.some(y => equal(x, y))) out.push(x)
  return list(out, asListType(l))
})
def('compact', [['list', LSTR]], LSTR, l => list(l.v.filter(x => x.v !== null && x.v !== ''), STR))
def('reverse', [['list', ANY]], ANY, l => (!isSeq(l.t) ? bad(`can only reverse list or tuple values, not ${typeName(l.t)}`, 0) : seqLike(l.t.k === 'set' ? list(l.v, l.t.e) : l, [...l.v].reverse())), { shallow: true })
def('sort', [['list', LSTR]], LSTR, l => list([...l.v.map((x, i) => (x.v === null ? bad(`given list element ${i} is null; a null string cannot be sorted`) : x))].sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0)), STR))
def('slice', [['list', ANY], ['start_index', NUM], ['end_index', NUM]], ANY, (l, a, b) => {
  if (!isSeq(l.t)) bad('must be a list or tuple value', 0)
  if (l.t.k === 'set') bad('cannot slice a set, because its elements do not have indices; explicitly convert to a list if the ordering of the result is not important', 0)
  if (int(a, 'invalid start index: ', 1) < 0) bad('start index must not be less than zero', 1)
  if (a.v > l.v.length) bad('start index must not be greater than the length of the list', 1)
  if (int(b, 'invalid end index: ', 2) < 0) bad('end index must not be less than zero', 2)
  if (b.v > l.v.length) bad(`end index must not be greater than the length of the list`, 2)
  if (a.v > b.v) bad('start index must not be greater than end index', 1)
  return seqLike(l, l.v.slice(a.v, b.v))
}, { shallow: true })
def('chunklist', [['list', LANY], ['size', NUM]], ANY, (l, n) => {
  if (int(n, 'invalid size: ') < 0) bad('the size argument must be positive')
  const xs = asList(l)
  const e = asListType(l)
  const out = []
  for (let i = 0; i < xs.length; i += n.v || xs.length) out.push(list(xs.slice(i, i + (n.v || xs.length)), e))
  return list(out, listT(e))
})
def('zipmap', [['keys', LSTR], ['values', ANY]], ANY, (k, v) => {
  if (!isSeq(v.t) || v.t.k === 'set') bad('values argument must be a list or tuple value')
  if (k.v.length !== v.v.length) bad(`number of keys (${k.v.length}) does not match number of values (${v.v.length})`)
  const e = k.v.map((x, i) => [x.v ?? bad(`keys list has null value at index ${i}`), v.v[i]])
  return v.t.k === 'tuple' ? object(e) : map(e, v.t.e)
}, { shallow: true })
def('coalesce', [['vals*', ANY]], ANY, (...vs) => {
  const t = unify(vs.map(v => v.t))
  if (t === null) bad('all arguments must have the same type')
  for (const v of vs) {
    if (!v.known) return unknown(t)
    const c = convert(v, t)
    if (c.v !== null && c.v !== '') return c
  }
  return bad('no non-null, non-empty-string arguments')
}, { nulls: true, unk: true })
def('coalescelist', [['vals*', ANY]], ANY, (...vs) => {
  if (vs.some(v => !isSeq(v.t) || v.t.k === 'set')) bad('coalescelist arguments must be lists or tuples')
  return vs.find(v => v.v?.length) ?? bad('no non-null arguments')
}, { shallow: true, nulls: true })
def('one', [['list', ANY]], ANY, l => (!isSeq(l.t) || l.v.length > 1 ? bad('must be a list, set, or tuple value with either zero or one elements', 0) : l.v[0] ?? nul()), { shallow: true })
def('alltrue', [['list', listT('bool')]], 'bool', l => bool(l.v.every(x => x.v)))
def('anytrue', [['list', listT('bool')]], 'bool', l => bool(l.v.some(x => x.v)))
def('matchkeys', [['values', LANY], ['keys', LANY], ['searchset', LANY]], ANY, (v, k, s) => {
  if (unify([k.t.e, s.t.e]) === null) bad('keys and searchset must be of the same type')
  if (k.v.length !== v.v.length) bad('length of keys and values should be equal')
  const vs = asList(v)
  const want = asList(s)
  return list(vs.filter((_, i) => want.some(x => equal(x, asList(k)[i]))), asListType(v))
})
def('transpose', [['values', mapT(LSTR)]], mapT(LSTR), m => {
  const out = new Map()
  for (const [k, l] of m.v) for (const x of l.v) out.set(x.v, [...(out.get(x.v) ?? []), k])
  return map([...out].map(([k, ks]) => [k, list(ks.sort().map(str), STR)]), LSTR)
})
const setOp = (name, op) => def(name, [['first_set', setT(ANY)], ['other_sets*', setT(ANY)]], setT(ANY), (first, ...rest) => {
  const e = unify([first, ...rest].map(s => s.t.e)) ?? bad('given sets must all have compatible element types')
  return set(rest.map(r => convert(r, setT(e))).reduce((a, b) => op(a, b.v), convert(first, setT(e)).v), e)
})
const has = (xs, x) => xs.some(y => equal(x, y))
setOp('setunion', (a, b) => [...a, ...b])
setOp('setintersection', (a, b) => a.filter(x => has(b, x)))
def('setsubtract', [['a', setT(ANY)], ['b', setT(ANY)]], setT(ANY), (a, b) => {
  const e = unify([a.t.e, b.t.e]) ?? bad('given sets must all have compatible element types')
  const [x, y] = [a, b].map(s => convert(s, setT(e)))
  return set(x.v.filter(i => !has(y.v, i)), e)
})
def('setproduct', [['sets*', ANY]], ANY, (...ss) => {
  if (ss.length < 2) bad('at least two arguments are required')
  ss.forEach((s, i) => { if (!isSeq(s.t)) bad('a set or a list is required', i) })
  const rows = ss.reduce((acc, s) => acc.flatMap(r => asList(s).map(x => [...r, x])), [[]])
  const out = rows.map(tuple)
  return ss.some(s => s.t.k === 'set') ? set(out) : list(out)
})

// --- network
def('cidrhost', [['prefix', STR], ['hostnum', NUM]], STR, (p, h) => { const [ip, len] = cidr(p.v); if (int(h, '', null, 'value must be a whole number') >= 2 ** (32 - len) || -h.v > 2 ** (32 - len)) bad(`prefix of ${len} does not accommodate a host numbered ${h.v}`); return str(ipStr(ip + (h.v < 0 ? 2 ** (32 - len) : 0) + h.v)) })
def('cidrsubnet', [['prefix', STR], ['newbits', NUM], ['netnum', NUM]], STR, (p, bits, n) => {
  const [ip, len] = cidr(p.v)
  const l = len + int(bits)
  int(n, '', null, 'value must be a whole number')
  if (bits.v < 0 || n.v < 0) bad('the number of additional bits and the network number must not be negative')
  if (l > 32) bad(`insufficient address space to extend prefix of ${len} by ${bits.v}`)
  if (n.v >= 2 ** bits.v) bad(`prefix extension of ${bits.v} does not accommodate a subnet numbered ${n.v}`)
  return str(`${ipStr(ip + n.v * 2 ** (32 - l))}/${l}`)
})

def('cidrnetmask', [['prefix', STR]], STR, p => str(ipStr(2 ** 32 - 2 ** (32 - cidr(p.v)[1]))))

// --- helpers
function regexOf(src, arg, flags) {
  try { return new RegExp(src.replace(/\(\?P</g, '(?<'), flags) } catch (e) { return arg === 1 ? bad(`error parsing regexp: ${/Unterminated group/.test(e.message) ? `missing closing ): \`${src}\`` : e.message.replace(/^.*: /, '')}`) : bad(`invalid regexp pattern: ${e.message}`, arg) }
}
function matchVal(m) {
  if (m.groups) return object(Object.entries(m.groups).map(([k, v]) => [k, v === undefined ? nul(STR) : str(v)]))
  return m.length > 1 ? tuple(m.slice(1).map(x => (x === undefined ? nul(STR) : str(x)))) : str(m[0])
}
function trimSet(s, chars) {
  let a = 0
  let b = s.length
  while (a < b && chars.includes(s[a])) a++
  while (b > a && chars.includes(s[b - 1])) b--
  return s.slice(a, b)
}
const cleanFloat = n => (Number.isInteger(n) ? n : Number(n.toPrecision(15)))
const asNum = (v, i) => { try { return convert(v, NUM).v } catch { return bad('argument must be list, set, or tuple of number values', i) } }
const asListType = l => (l.t.k === 'tuple' ? unify(l.t.e) ?? 'dynamic' : l.t.e)
const asList = l => { const e = asListType(l); return e === 'dynamic' ? l.v : l.v.map(x => convert(x, e)) }
const sameAs = (a, b) => kind(a.t) === kind(b.t) && equal(a, b)
function conv(v, t) {
  try { return convert(v, t) } catch (e) {
    if (!(e instanceof ConvError)) throw e
    if (t === NUM && v.t === STR) bad(`cannot convert "${v.v}" to number; given string must be a decimal representation of a number`, 0)
    return bad(`cannot convert ${typeName(v.t)} to ${typeName(t)}`, 0)
  }
}
const convertOr = (v, t, i) => { try { return convert(v, t) } catch { return bad('the default value must have the same type as the map elements', i) } }
function cidr(p) {
  if (p.includes(':')) bad('IPv6 addresses are not supported in this simulator')
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec(p)
  if (!m || m.slice(1, 5).some(x => x > 255) || m[5] > 32) bad(`invalid CIDR expression: invalid CIDR address: ${p}`)
  const ip = m.slice(1, 5).reduce((a, x) => a * 256 + Number(x), 0)
  const size = 2 ** (32 - m[5])
  return [Math.floor(ip / size) * size, Number(m[5])]
}
const ipStr = n => [24, 16, 8, 0].map(b => Math.floor(n / 2 ** b) % 256).join('.')

function format(f, args) {
  let next = 0
  let used = 0
  const out = f.replace(/%(%|(?:\[(\d+)\])?([-+ 0#]*)(\d+)?(?:\.(\d+))?([a-zA-Z]))|%/g, (m, all, idx, flags, width, prec, verb, off) => {
    if (all === '%') return '%'
    if (!all) return bad(`unrecognized format character at offset ${off}`)
    if (idx) next = Number(idx) - 1
    const a = args[next++]
    used = Math.max(used, next)
    if (!a) bad(`not enough arguments for "${m}" at ${off}: need index ${next} but have ${args.length} total`)
    const wrong = want => bad(`unsupported value for "${m}" at ${off}: ${want} is required`)
    let s
    if (verb === 'v') s = isPrim(kind(a.t)) && a.v !== null ? convert(a, STR).v : JSON.stringify(toJS(a))
    else if (a.v === null) bad(`unsupported value for "${m}" at ${off}: null value cannot be formatted`)
    else if (verb === 's' || verb === 'q') {
      if (!isPrim(kind(a.t))) bad(`unsupported value for "${m}" at ${off}: string required, but have ${typeName(a.t)}`)
      s = convert(a, STR).v
      if (verb === 'q') s = JSON.stringify(s)
    } else if ('dfeEgGbxXot'.includes(verb)) {
      if (verb === 't') { try { s = String(convert(a, 'bool').v) } catch { wrong('a bool') } } else {
        let n
        try { n = convert(a, NUM).v } catch { wrong('a number') }
        if (verb === 'f') s = n.toFixed(prec ?? 6)
        else if (verb === 'e' || verb === 'E') s = n.toExponential(prec ?? 6)
        else if (verb === 'g' || verb === 'G') s = numToString(n)
        else s = Math.trunc(n).toString({ b: 2, o: 8, x: 16, X: 16 }[verb] ?? 10)
        if (verb === 'X') s = s.toUpperCase()
        if (flags.includes('+') && n >= 0) s = `+${s}`
      }
    } else bad(`unsupported format verb '${verb}' in "${m}" at offset ${off}`)
    if (prec !== undefined && verb === 's') s = s.slice(0, prec)
    if (width) {
      if (flags.includes('-')) s = s.padEnd(width)
      else if (flags.includes('0') && verb !== 's') s = s.startsWith('-') ? `-${s.slice(1).padStart(width - 1, '0')}` : s.padStart(width, '0')
      else s = s.padStart(width)
    }
    return s
  })
  if (used < args.length) bad(`too many arguments; ${used ? `only ${used} used by` : 'no verbs in'} format string`, used + 1)
  return out
}

export const functions = F
export const functionNames = Object.keys(F).concat(['try', 'can'])
export const signature = name => (F[name] ? `${name}(${F[name].params.map(p => p[0].replace('*', '...')).join(', ')})` : `${name}(${name === 'can' ? 'expression' : 'expressions...'})`)

/** Calls a function with evaluated args. Throws FnError (arg set => "Invalid function argument"). */
export function callFunction(name, args) {
  const f = F[name]
  const variadic = f.params.at(-1)[0].endsWith('*')
  const spec = i => f.params[Math.min(i, f.params.length - 1)]
  const required = f.params.length - (variadic ? 1 : 0)
  if (args.length < required) throw Object.assign(new FnError(`Function "${name}" expects ${required}${variadic ? ' or more' : ''} argument(s). Missing value for "${f.params[args.length][0]}".`), { arity: 'Not enough function arguments' })
  if (!variadic && args.length > f.params.length) throw Object.assign(new FnError(`Function "${name}" expects only ${f.params.length} argument(s).`), { arity: 'Too many function arguments' })
  // The parts of a call are converted first, and all that fail are reported together.
  const wrong = args.flatMap((a, i) => {
    const t = spec(i)[1]
    if (t === SEQ || t === ANY || a.v === null) return []
    try { convert(a, t); return [] } catch (e) { if (!(e instanceof ConvError)) throw e; return [Object.assign(new FnError(e.message), { arg: i })] }
  })
  if (wrong.length > 1) throw Object.assign(wrong[0], { more: wrong.slice(1) })
  let anyUnknown = false
  const cooked = args.map((a, i) => {
    const t = spec(i)[1]
    if (a.v === null && !(f.nulls === true || i >= f.nulls)) bad('argument must not be null', i)
    let v = a
    if (t === SEQ) { if (a.known && !isSeq(a.t)) bad(f.seqError ?? 'list, set, or tuple required', f.seqError ? null : i) } else if (t !== ANY) {
      try { v = convert(a, t) } catch (e) {
        if (!(e instanceof ConvError)) throw e
        bad(e.message, i)
      }
    }
    if (!f.unk && !(f.shallow ? v.known : deepKnown(v))) anyUnknown = true
    return v
  })
  const sens = !f.clearsMarks && args.some(a => (f.shallow ? a.s : deepSens(a)))
  if (anyUnknown) return new Val(retType(f, cooked), UNK, sens)
  const r = f.fn(...cooked)
  return sens ? mark(r) : r
}
function retType(f, args) {
  if (f === F.toset || f === F.tolist) {
    const t = args[0].t
    const e = isSeq(t) ? (t.k === 'tuple' ? unify(t.e) : t.e) : null
    if (e) return { k: f.ret.k, e }
  }
  return f.ret
}
