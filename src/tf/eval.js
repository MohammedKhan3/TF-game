// Expression evaluator. A scope provides resolve(trav) for references; `for` variables are layered on top.
import { at, collect, didYouMean, fail, TfError } from './diag.js'
import { callFunction, FnError, functions, signature } from './functions.js'
import { notHere, REAL_FUNCTIONS } from './real.js'
import {
  Val, UNK, bool, convert, ConvError, deepKnown, deepSens, equal, fromJS, isMapLike, isPrim, isSeq, kind, mark, nul, num, object, str, tuple,
  typeName, unify, unknown,
} from './types.js'

/** Evaluates several parts and reports the errors of all of them together. */
function evalAll(list, fn) {
  const diags = []
  let failed = false
  const out = list.map(x => { const none = {}; const v = collect(diags, () => fn(x), none); failed ||= v === none; return v })
  if (failed) throw new TfError(diags)
  return out
}
/** scope: {resolve(trav) -> {val, used}, locals?: Map} */
export function evalExpr(e, scope) {
  switch (e.k) {
    case 'lit': return e.v === null ? nul() : fromJS(e.v)
    case 'paren': case 'wrap': return evalExpr(e.e, scope)
    case 'tuple': return tuple(evalAll(e.items, x => evalExpr(x, scope)))
    case 'object': return evalObject(e, scope)
    case 'tmpl': return evalTemplate(e, scope)
    case 'tif': { const b = condition(e.c, scope, e.c); return b === UNK ? unknown('string') : evalExpr(b ? e.t : e.f, scope) }
    case 'tfor': return evalTemplateFor(e, scope)
    case 'trav': return evalTraversal(e, scope)
    case 'rel': return steps(evalExpr(e.e, scope), e.steps, e, scope)
    case 'index': return index(evalExpr(e.e, scope), evalExpr(e.key, scope), e.range, e, scope)
    case 'splat': return evalSplat(e, scope)
    case 'un': return evalUnary(e, scope)
    case 'bin': return evalBinary(e, scope)
    case 'cond': return evalCond(e, scope)
    case 'for': return evalFor(e, scope)
    case 'call': return evalCall(e, scope)
    default: throw new Error(`unknown expression kind ${e.k}`)
  }
}

// --- value notes ("var.x is 4") -------------------------------------------------------------------------------
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
function describe(v, because) {
  if (v.s) return because === 'sensitive' ? 'has a sensitive value' : null
  if (!v.known && because !== 'unknown') return v.t === 'dynamic' ? null : `is a ${typeName(v.t)}`
  if (!v.known) return v.t === 'dynamic' ? 'will be known only after apply' : `is a ${typeName(v.t)}, known only after apply`
  if (v.v === null) return 'is null'
  if (isPrim(v.t)) return `is ${typeof v.v === 'string' ? JSON.stringify(v.v) : v.v}`
  if (v.t.k === 'object') return v.v.size ? `is object with ${v.v.size === 1 ? `1 attribute ${JSON.stringify([...v.v.keys()][0])}` : plural(v.v.size, 'attribute')}` : 'is object with no attributes'
  const n = Array.isArray(v.v) ? v.v.length : v.v.size
  return n ? `is ${typeName(v.t)} with ${plural(n, 'element')}` : `is empty ${typeName(v.t)}`
}
export function travText(root, sts) {
  return root + sts.map(s => (s.name !== undefined ? `.${s.name}` : `[${JSON.stringify(s.idx)}]`)).join('')
}
/** because: 'unknown' or 'sensitive' when that is what is wrong; otherwise these are left out, as they would mislead. */
export function valueNotes(e, scope, because) {
  const out = new Set()
  for (const t of traversals(e)) {
    if (scope.locals?.has(t.root)) {
      continue
    }
    try {
      const r = scope.resolve(t)
      let v = r.val
      let n = r.used
      for (; n < t.steps.length; n++) { try { v = steps(v, [t.steps[n]], t, scope) } catch { break } }
      const d = describe(v, because)
      if (d) out.add(`${travText(t.root, t.steps.slice(0, n))} ${d}`)
    } catch { /* unresolvable references are reported elsewhere */ }
  }
  return [...out].sort()
}
const oops = (summary, detail, range, e, scope, first, extra) => fail(summary, detail, range, { values: [...(first ? [first] : []), ...valueNotes(e, scope)], ...extra })
/** The text of a string literal, without its quotes. */
const contentRange = ({ k, v, range: r }) => (k !== 'lit' || typeof v !== 'string' || r.end.off - r.start.off < 3 ? r : { ...r, start: { ...r.start, col: r.start.col + 1, off: r.start.off + 1 }, end: { ...r.end, col: r.end.col - 1, off: r.end.off - 1 } })

/** All free traversals of an expression (excluding `for` variables). */
export function traversals(e, bound = new Set(), out = []) {
  if (!e || typeof e !== 'object') return out
  if (Array.isArray(e)) { for (const x of e) traversals(x, bound, out); return out }
  if (e.k === 'trav') { if (!bound.has(e.root)) out.push(e); return out }
  if (e.k === 'for' || e.k === 'tfor') {
    traversals(e.coll, bound, out)
    const inner = new Set([...bound, e.valVar, ...(e.keyVar ? [e.keyVar] : [])])
    for (const k of ['key', 'val', 'cond', 'body']) traversals(e[k], inner, out)
    return out
  }
  if (e.k === 'object') { for (const i of e.items) { traversals(i.key, bound, out); traversals(i.value, bound, out) } return out }
  for (const k of ['e', 'parts', 'items', 'c', 't', 'f', 'l', 'r', 'key', 'args']) if (e[k] && k in e) traversals(e[k], bound, out)
  if (e.k === 'splat') for (const s of e.steps ?? []) if (s.expr) traversals(s.expr, bound, out)
  return out
}

// --- references and indexing ----------------------------------------------------------------------------------
function evalTraversal(e, scope) {
  if (scope.locals?.has(e.root)) return steps(scope.locals.get(e.root), e.steps, e, scope)
  const { val, used } = scope.resolve(e)
  return steps(val, e.steps.slice(used), e, scope)
}
function steps(v, list, e, scope) {
  for (const s of list) {
    if (s.idx !== undefined) v = index(v, fromJS(s.idx), s.range, e, scope)
    else if (s.expr) v = index(v, evalExpr(s.expr, scope), s.range, e, scope)
    else v = attr(v, s, e, scope)
  }
  return v
}
function attr(v, s, e, scope) {
  if (v.v === null) oops('Attempt to get attribute from null value', 'This value is null, so it does not have any attributes.', s.range, e, scope)
  if (v.t === 'dynamic') return mark(unknown(), v.s)
  const k = kind(v.t)
  if (isPrim(v.t)) oops('Unsupported attribute', `Can't access attributes on a primitive-typed value (${v.t}).`, s.range, e, scope)
  if (k === 'object') {
    if (!(s.name in v.t.a)) {
      if (v.resource) fail('Unsupported attribute', `This object has no argument, nested block, or exported attribute named "${s.name}".${didYouMean(s.name, Object.keys(v.t.a))}`, s.range)
      oops('Unsupported attribute', `This object does not have an attribute named "${s.name}".`, s.range, e, scope)
    }
    return mark(v.known ? v.v.get(s.name) : unknown(v.t.a[s.name]), v.s)
  }
  if (k === 'map') {
    if (!v.known) return mark(unknown(v.t.e), v.s)
    return v.v.has(s.name) ? mark(v.v.get(s.name), v.s) : oops('Invalid index', 'The given key does not identify an element in this collection value.', s.range, e, scope)
  }
  const el = v.t.e
  if (k === 'tuple' || kind(el) !== 'object') oops('Unsupported attribute', 'This value does not have any attributes.', s.range, e, scope)
  return oops('Unsupported attribute', k === 'set'
    ? "Can't access attributes on a set of objects. Did you mean to access an attribute across all elements of the set?"
    : `Can't access attributes on a list of objects. Did you mean to access attribute "${s.name}" for a specific element of the list, or across all elements of the list?`, s.range, e, scope)
}
function index(v, key, range, e, scope) {
  const no = (detail, plain) => oops('Invalid index', `The given key does not identify an element in this collection value${detail}`, plain ?? range, e, scope)
  if (v.v === null) oops('Attempt to index null value', 'This value is null, so it does not have any indices.', range, e, scope)
  const s = v.s || key.s
  if (v.t === 'dynamic' || key.t === 'dynamic') return key.v === null ? oops('Invalid index', "Can't use a null value as an indexing key.", range, e, scope) : mark(unknown(), v.s)
  const k = kind(v.t)
  if (isPrim(v.t)) fail('Invalid index', 'This value does not have any indices.', range)
  if (k === 'set') oops('Invalid index', 'Elements of a set are identified only by their value and don\'t have any separate index or key to select with, so it\'s only possible to perform operations across all elements of the set.', range, e, scope)
  if (isSeq(v.t)) {
    let n
    try { n = convert(key, 'number') } catch { return no(': a number is required.') }
    if (!n.known || !v.known) return mark(unknown(k === 'list' ? v.t.e : 'dynamic'), v.s)
    if (!Number.isInteger(n.v)) return no(': indexing a sequence requires a whole number, but the given index has a fractional part.')
    if (n.v < 0) return no(': a negative number is not a valid index for a sequence.')
    if (n.v >= v.v.length) return no(v.v.length ? '.' : ': the collection has no elements.')
    return mark(v.v[n.v], s)
  }
  if (k === 'object' && key.t === 'number') return no('. An object only supports looking up attributes by name, not by numeric index.')
  let name
  try { name = convert(key, 'string') } catch { return no(': string required.') }
  if (!name.known || !v.known) return mark(unknown(k === 'map' ? v.t.e : v.t.a[name.v] ?? 'dynamic'), v.s)
  // As in the CLI, a sensitive key makes the result sensitive for a map but not for an object.
  return v.v.has(name.v) ? mark(v.v.get(name.v), k === 'map' ? s : v.s) : no('.')
}
function evalSplat(e, scope) {
  const src = evalExpr(e.e, scope)
  if (src.v === null) return tuple([])
  if (src.t === 'dynamic') return mark(unknown(), src.s)
  const seq = isSeq(src.t)
  if (seq && !src.known) return mark(unknown(), src.s)
  const vals = (seq ? src.v : [src]).map(x => {
    let v = x
    for (const s of e.steps ?? []) v = steps(v, [s], e, scope)
    return v
  })
  const out = src.t.k === 'list' || src.t.k === 'set' ? listLike(vals) : tuple(vals)
  return mark(out, src.s)
}
function listLike(vals) {
  const t = unify(vals.map(v => v.t))
  return t && vals.length ? new Val({ k: 'list', e: t }, vals.map(v => convert(v, t))) : tuple(vals)
}

// --- constructors ---------------------------------------------------------------------------------------------
function evalObject(e, scope) {
  const out = []
  let unk = false
  let sens = false
  for (const [{ key }, [k, v]] of evalAll(e.items, i => [i, evalAll([i.key, i.value], x => evalExpr(x, scope))])) {
    sens ||= k.s
    if (!k.known) { unk = true; continue }
    if (k.v === null) oops('Null value as key', "Can't use a null value as a key.", key.range, key, scope)
    let ks
    try { ks = convert(k, 'string') } catch (x) { oops('Incorrect key type', `Can't use this value as a key: ${x.message}.`, key.range, key, scope) }
    out.push([ks.v, v])
  }
  return mark(unk ? unknown() : object(out), sens)
}
const iterScope = (scope, e, k, v) => ({ ...scope, locals: new Map([...(scope.locals ?? []), ...(e.keyVar ? [[e.keyVar, k]] : []), [e.valVar, v]]) })
function entries(coll, e, scope) {
  if (coll.v === null) oops('Iteration over null value', "A null value cannot be used as the collection in a 'for' expression.", e.coll.range, e.coll, scope, null, { within: e.range })
  if (isPrim(coll.t)) oops('Iteration over non-iterable value', `A value of type ${coll.t} cannot be used as the collection in a 'for' expression.`, e.coll.range, e.coll, scope, null, { within: e.range })
  if (Array.isArray(coll.v)) return coll.v.map((v, i) => [coll.t.k === 'set' ? v : num(i), v])
  return [...coll.v].map(([k, v]) => [str(k), v])
}
function evalFor(e, scope) {
  const coll = evalExpr(e.coll, scope)
  if (!coll.known) return mark(unknown(), coll.s)
  const list = []
  const obj = new Map()
  let unk = false
  let sens = coll.s
  evalAll(entries(coll, e, scope), ([k, v]) => {
    const sc = iterScope(scope, e, k, v)
    if (e.cond) {
      const c = evalExpr(e.cond, sc)
      sens ||= c.s
      let b
      try { b = convert(c, 'bool') } catch { oops("Invalid 'for' condition", "The 'if' clause value is invalid: a bool is required.", e.cond.range, e.cond, sc, null, { within: e.range }) }
      if (b.v === null) oops("Invalid 'for' condition", "The value of the 'if' clause must not be null.", e.cond.range, e.cond, sc, null, { within: e.range })
      if (!b.known) { unk = true; return }
      if (!b.v) return
    }
    const val = evalExpr(e.val, sc)
    if (!e.key) { list.push(val); return }
    const key = evalExpr(e.key, sc)
    sens ||= key.s
    if (!key.known) { unk = true; return }
    if (key.v === null) oops('Invalid object key', 'Key expression in \'for\' expression must not produce a null value.', e.key.range, e.key, sc, null, { within: e.range })
    let ks
    try { ks = convert(key, 'string').v } catch { oops('Invalid object key', 'The key expression produced an invalid result: string required.', e.key.range, e.key, sc, null, { within: e.range }) }
    if (e.group) obj.set(ks, [...(obj.get(ks) ?? []), val])
    else if (obj.has(ks)) fail('Duplicate object key', `Two different items produced the key "${ks}" in this 'for' expression. If duplicates are expected, use the ellipsis (...) after the value expression to enable grouping by key.`, e.key.range, { within: e.range })
    else obj.set(ks, val)
  })
  if (unk) return mark(unknown(), sens)
  if (!e.key) return mark(tuple(list), sens)
  return mark(object(e.group ? [...obj].map(([k, v]) => [k, tuple(v)]) : obj), sens)
}

// --- templates ------------------------------------------------------------------------------------------------
function evalTemplate(e, scope) {
  let out = ''
  let unk = false
  let sens = false
  evalAll(e.parts, p => {
    const v = evalExpr(p, scope)
    sens ||= v.s
    if (v.v === null) oops('Invalid template interpolation value', 'The expression result is null. Cannot include a null value in a string template.', p.range, p, scope, null, { within: e.range })
    let s
    try { s = convert(v, 'string') } catch (x) { oops('Invalid template interpolation value', `Cannot include the given value in a string template: ${x.message}.`, p.range, p, scope, null, { within: e.range }) }
    if (s.known) out += s.v
    else unk = true
  })
  return new Val('string', unk ? UNK : out, sens)
}
function evalTemplateFor(e, scope) {
  const coll = evalExpr(e.coll, scope)
  if (!coll.known) return mark(unknown('string'), coll.s)
  const vs = evalAll(entries(coll, e, scope), ([k, v]) => evalExpr(e.body, iterScope(scope, e, k, v)))
  return new Val('string', vs.every(v => v.known) ? vs.map(v => v.v).join('') : UNK, coll.s || vs.some(v => v.s))
}

// --- operators ------------------------------------------------------------------------------------------------
function operand(e, t, side, scope) {
  const v = evalExpr(e, scope)
  const no = why => oops('Invalid operand', `Unsuitable value for ${side} operand: ${why}.`, e.range, e, scope)
  try { return convert(v, t) } catch (x) { if (x instanceof ConvError) return no(x.message); throw x }
}
const nullOperand = (e, scope) => oops('Operation failed', 'Error during operation: argument must not be null.', e.range, e, scope)
function evalUnary(e, scope) {
  const v = operand(e.e, e.op === '-' ? 'number' : 'bool', 'unary', scope)
  if (v.v === null) nullOperand(e, scope)
  if (!v.known) return v
  return mark(e.op === '-' ? num(-v.v) : bool(!v.v), v.s)
}
const OPS = {
  '+': ['number', (a, b) => a + b], '-': ['number', (a, b) => a - b], '*': ['number', (a, b) => a * b], '/': ['number', (a, b) => a / b],
  '%': ['number', (a, b) => a % b], '<': ['number', (a, b) => a < b], '>': ['number', (a, b) => a > b], '<=': ['number', (a, b) => a <= b],
  '>=': ['number', (a, b) => a >= b], '&&': ['bool', (a, b) => a && b], '||': ['bool', (a, b) => a || b],
}
function evalBinary(e, scope) {
  if (e.op === '==' || e.op === '!=') {
    const a = evalExpr(e.l, scope)
    const b = evalExpr(e.r, scope)
    const s = deepSens(a) || deepSens(b)
    const nullCheck = (a.v === null && b.known) || (b.v === null && a.known)
    if (!nullCheck && !(deepKnown(a) && deepKnown(b))) {
      // Values of different types are never equal, and some unknown values are certain not to be null.
      const never = a.v === null ? nonNull(e.r) : b.v === null ? nonNull(e.l) : definite(a.t) && definite(b.t) && typeKey(a.t) !== typeKey(b.t)
      return mark(never ? bool(e.op !== '==') : unknown('bool'), s)
    }
    const same = nullCheck ? a.v === b.v : sameType(a, b) && equal(a, b)
    return mark(bool(e.op === '==' ? same : !same), s)
  }
  const [t, fn] = OPS[e.op]
  const diags = []
  const a = collect(diags, () => operand(e.l, t, 'left', scope))
  const b = collect(diags, () => operand(e.r, t, 'right', scope))
  if (diags.length || !a || !b) throw new TfError(diags)
  if (a.v === null || b.v === null) nullOperand(e, scope)
  const s = a.s || b.s
  // Logical operators short-circuit when one side already decides the result.
  if (e.op === '&&' && (a.v === false || b.v === false)) return mark(bool(false), s)
  if (e.op === '||' && (a.v === true || b.v === true)) return mark(bool(true), s)
  const rt = typeof fn(1, 1) === 'number' && t === 'number' ? 'number' : 'bool'
  if (!a.known || !b.known) return mark(unknown(rt), s)
  if ((e.op === '/' || e.op === '%') && b.v === 0) oops('Division by zero', 'Cannot divide by zero.', e.r.range, e, scope)
  let r = fn(a.v, b.v)
  if (rt === 'number' && !Number.isInteger(r) && '+-*'.includes(e.op)) r = Number(r.toPrecision(15))
  return mark(rt === 'number' ? num(r) : bool(r), s)
}
const typeKey = t => JSON.stringify(t, (k, v) => (k === 'opt' ? undefined : v))
const definite = t => !typeKey(t).includes('"dynamic"')
const MAY_BE_NULL = ['try', 'one', 'element', 'lookup', 'coalesce', 'sensitive', 'nonsensitive', 'jsondecode', 'yamldecode']
/** Can this expression, whose value is not known yet, never turn out to be null? */
const nonNull = e => (e.k === 'trav' ? e.root === 'terraform_data' && e.steps.at(-1).name === 'id' : e.k === 'tif' || e.k === 'cond' ? [e.t, e.f].every(nonNull) : e.k === 'lit' ? e.v !== null : e.k === 'paren' ? nonNull(e.e) : e.k === 'call' ? !MAY_BE_NULL.includes(e.name) : ['bin', 'un', 'tmpl'].includes(e.k))
const sameType = (a, b) => (definite(a.t) && definite(b.t) ? typeKey(a.t) === typeKey(b.t) : kind(a.t) === kind(b.t))

function condition(e, scope, whole = e) {
  const extra = { within: whole.range }
  const c = evalExpr(e, scope)
  if (c.v === null) oops('Null condition', 'The condition value is null. Conditions must either be true or false.', e.range, e, scope, null, extra)
  let b
  try { b = convert(c, 'bool') } catch { fail('Incorrect condition type', 'The condition expression must be of type bool.', e.range, extra) }
  return b.v
}
function evalCond(e, scope) {
  const cv = evalExpr(e.c, scope)
  const c = condition(e.c, scope, e)
  // Only the selected side may fail; the other one is evaluated just for its type.
  const side = (x, needed) => { try { return evalExpr(x, scope) } catch (y) { if (needed || c === UNK || !(y instanceof TfError)) throw y; return null } }
  const t = side(e.t, c === true)
  const f = side(e.f, c === false)
  const pick = c === UNK ? null : c ? t : f
  const s = cv.s
  if (!t || !f) return mark(pick, s)
  let ty = t.v === null && t.t === 'dynamic' ? f.t : f.v === null && f.t === 'dynamic' ? t.t : unify([t.t, f.t])
  if (ty === null && !isPrim(t.t) && !isPrim(f.t) && isSeq(t.t) === isSeq(f.t) && isMapLike(t.t) === isMapLike(f.t)) ty = 'dynamic'
  if (ty === null) oops('Inconsistent conditional result types', `The true and false result expressions must have consistent types. The 'true' value is ${typeName(t.t)}, but the 'false' value is ${typeName(f.t)}.`, { ...e.t.range, end: e.f.range.end }, e, scope, null, { within: e.range })
  if (!pick) return mark(unknown(ty), s || t.s || f.s)
  return mark(convert(pick, ty), s)
}

/** The closing parenthesis of a call. */
const close = r => ({ ...r, start: { ...r.end, col: r.end.col - 1, off: r.end.off - 1 } })
function evalCall(e, scope) {
  if (scope.noCalls) fail('Function calls not allowed', 'Functions may not be called here.', e.range)
  if (e.name === 'try' || e.name === 'can') return evalTry(e, scope)
  if (e.name.startsWith('core::') && REAL_FUNCTIONS.includes(e.name.slice(6))) return evalCall({ ...e, name: e.name.slice(6) }, scope)
  if (!functions[e.name]) {
    if (e.name.startsWith('provider::')) throw new TfError(notHere('Functions of providers are real, but calling them', '', e.nameRange, { within: e.range }))
    if (REAL_FUNCTIONS.includes(e.name)) throw new TfError(notHere(`"${e.name}" is a real Terraform function, but it`, '', e.nameRange, { within: e.range }))
    fail('Call to unknown function', `There is no function named "${e.name}".${didYouMean(e.name, REAL_FUNCTIONS)}`, e.nameRange, { within: e.range })
  }
  let args = evalAll(e.args, a => evalExpr(a, scope))
  if (e.expand) {
    const last = args.pop()
    if (last.v === null) oops('Invalid expanding argument value', 'The expanding argument (indicated by ...) must not be null.', e.args.at(-1).range, e, scope, `while calling ${signature(e.name)}`, { within: e.range })
    if (!last.known || last.t === 'dynamic') return unknown()
    if (!isSeq(last.t)) oops('Invalid expanding argument value', 'The expanding argument (indicated by ...) must be of a tuple, list, or set type.', e.args.at(-1).range, e, scope, `while calling ${signature(e.name)}`, { within: e.range })
    args = args.concat(last.v.map(x => mark(x, last.s)))
  }
  try { return callFunction(e.name, args) } catch (x) {
    if (!(x instanceof FnError)) throw x
    const diags = []
    for (const y of [x, ...(x.more ?? [])]) collect(diags, () => explain(y))
    throw new TfError(diags)
  }
  function explain(x) {
    const calling = `while calling ${signature(e.name)}`
    if (x.arity) fail(x.arity, x.message, x.arity.startsWith('Too') ? e.args.at(functions[e.name].params.length)?.range ?? e.range : close(e.range), { values: [calling], within: e.range })
    if (x.arg === null) return oops('Error in function call', `Call to function "${e.name}" failed: ${x.message}.`, e.nameRange, e, scope, calling, { within: e.range })
    const p = functions[e.name].params
    const pname = p[Math.min(x.arg, p.length - 1)][0].replace('*', '')
    const node = e.args[Math.min(x.arg, e.args.length - 1)]
    return oops('Invalid function argument', `Invalid value for "${pname}" parameter: ${x.message}.`, node.range, node, scope, calling, { from: contentRange(node), within: e.range })
  }
}
function evalTry(e, scope) {
  if (e.name === 'can') {
    if (e.args.length !== 1) fail(e.args.length ? 'Too many function arguments' : 'Not enough function arguments', e.args.length ? 'Function "can" expects only 1 argument(s).' : 'Function "can" expects 1 argument(s). Missing value for "expression".', e.args[1]?.range ?? close(e.range), { values: [`while calling ${signature('can')}`], within: e.range })
    try { const v = evalExpr(e.args[0], scope); return v.known ? bool(true) : unknown('bool') } catch (x) { if (x instanceof TfError) return bool(false); throw x }
  }
  if (!e.args.length) return oops('Error in function call', 'Call to function "try" failed: at least one argument is required.', e.nameRange, e, scope, `while calling ${signature('try')}`, { within: e.range })
  const diags = []
  for (const a of e.args) {
    try { return evalExpr(a, scope) } catch (x) { if (!(x instanceof TfError)) throw x; diags.push(...x.diags) }
  }
  const list = diags.map(d => `- ${d.summary}${d.range ? ` (at ${at(d.from ?? d.range)})` : ''}\n  ${d.detail}`).join('\n')
  return oops('Error in function call', `Call to function "try" failed: no expression succeeded:\n${list}\n\nAt least one expression must produce a successful result.`, e.nameRange, e, scope, `while calling ${signature('try')}`, { within: e.range })
}

const NEEDS = { list: 'the element type', set: 'the element type', map: 'the element type', object: 'the attribute types and values as a map', tuple: 'the element types as a list' }
/** Evaluates a type constraint expression to a Type. */
export function evalType(e, optional = false) {
  const bad = (detail, r = e.range) => fail('Invalid type specification', detail, r)
  if (e.k === 'trav' && !e.steps.length) {
    if (['string', 'number', 'bool'].includes(e.root)) return e.root
    if (e.root === 'any') return 'dynamic'
    if (e.root === 'list' || e.root === 'map') return { k: e.root, e: 'dynamic' } // legacy shorthand
    if (['set', 'object', 'tuple'].includes(e.root)) return bad(`The ${e.root} type constructor requires one argument specifying ${NEEDS[e.root]}.`)
    return bad(`The keyword "${e.root}" is not a valid type specification.`)
  }
  if (e.k === 'lit' && typeof e.v === 'string') {
    if (!['string', 'list', 'map'].includes(e.v)) fail('Invalid legacy variable type hint', 'To provide a full type expression, remove the surrounding quotes and give the type expression directly.', e.range)
    const more = e.v === 'string' ? '.' : ` and write ${e.v}(string) instead to explicitly indicate that the ${e.v} elements are strings.`
    return fail('Invalid quoted type constraints', `Terraform 0.11 and earlier required type constraints to be given in quotes, but that form is now deprecated and will be removed in a future version of Terraform. Remove the quotes around "${e.v}"${more}`, e.range)
  }
  if (e.k !== 'call') return bad('A type specification is either a primitive type keyword (bool, number, string) or a complex type constructor call, like list(string).')
  const arg = e.args[0]
  if (['string', 'number', 'bool'].includes(e.name)) return bad(`Primitive type keyword "${e.name}" does not expect arguments.`)
  if (e.name === 'any') return bad('Type constraint keyword "any" does not expect arguments.')
  if (e.args.length !== 1 && NEEDS[e.name]) return bad(`The ${e.name} type constructor requires one argument specifying ${NEEDS[e.name]}.`)
  if (['list', 'set', 'map'].includes(e.name)) return { k: e.name, e: evalType(arg) }
  if (e.name === 'tuple' && arg.k !== 'tuple') return bad('Tuple type constructor requires a list of element types.')
  if (e.name === 'object' && arg.k !== 'object') return bad('Object type constructor requires a map whose keys are attribute names and whose values are the corresponding attribute types.')
  if (e.name === 'tuple' && arg.k === 'tuple') return { k: 'tuple', e: arg.items.map(x => evalType(x)) }
  if (e.name === 'object' && arg.k === 'object') {
    const t = { k: 'object', a: {} }
    for (const { key, value } of arg.items) {
      if (value.k === 'call' && value.name === 'optional') {
        t.opt ??= {}
        t.a[key.v] = evalType(value.args[0], true)
        const d = value.args[1] ? evalExpr(value.args[1], NO_REFS) : null
        try { t.opt[key.v] = d && convert(d, t.a[key.v]) } catch (x) {
          if (!(x instanceof ConvError)) throw x
          fail('Invalid default value for optional attribute', `This default value is not compatible with the attribute's type constraint: ${x.full}.`, value.args[1].range)
        }
      } else t.a[key.v] = evalType(value)
    }
    return t
  }
  if (e.name === 'optional' && !optional) return bad('Keyword "optional" is valid only as a modifier for object type attributes.')
  return bad(`Keyword "${e.name}" is not a valid type constructor.`)
}
/** Scope for places where references are not allowed. */
export const NO_REFS = { noCalls: true, resolve: t => fail('Variables not allowed', 'Variables may not be used here.', t.range) }
