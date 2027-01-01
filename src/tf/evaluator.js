// Lazy evaluation of a module tree. Values are computed on demand and memoised per module instance.
import { collect, didYouMean, err, fail, TfError, warn } from './diag.js'
import { notStatic, partsOf, restRange, targetOf } from './address.js'
import { evalExpr, traversals, valueNotes } from './eval.js'
import { findProviderBlock, missing, providerSource, unsupportedBlock } from './config.js'
import { checkRef, parseRef, resKey } from './refs.js'
import { convert, ConvError, deepSens, deepUnmark, fromJS, kind, listT, mark, nul, num, object, str, toJS, tuple, typeName, unknown } from './types.js'
import { BUILTIN, wholeObject } from './provider.js'
import { configAddr, keyText } from './store.js'

const NOWHERE = { file: '', start: { line: 0, col: 0, off: 0 }, end: { line: 0, col: 0, off: 0 } }
/** `var` without a name is followed by a second error in the CLI: about an object with an empty name, at no position. */
const nameless = (t, mod) => (['var', 'local', 'each', 'count', 'path', 'terraform'].includes(t.root) && t.steps[0]?.name === undefined
  ? checkRef({ root: t.root, steps: [{ name: '' }], range: NOWHERE }, mod, { each: true, count: true }) : null)

/** Evaluates an expression after reporting all of its wrong references together. */
function evalChecked(e, scope) {
  const bad = scope.check?.(e) ?? []
  if (bad.length) throw new TfError(bad)
  return evalExpr(e, scope)
}

/** A failure that was already reported: carries no diagnostics. */
export const silent = () => new TfError([])
export function memo(map, key, fn) {
  if (map.has(key)) { const m = map.get(key); if (m.failed) throw silent(); return m.v }
  try { const v = fn(); map.set(key, { v }); return v } catch (e) { map.set(key, { failed: true }); throw e }
}

export class Evaluator {
  /**
   * resourceValue(mi, res, ref) returns the value of a whole resource (object, tuple or object of instances).
   * validate = true: root variables, counts and computed values are unknown and every block has one placeholder instance.
   */
  constructor({ root, registry, vars = new Map(), validate = false, resourceValue = null, badVars = new Set() }) {
    Object.assign(this, { root, registry, vars, badVars, validate, hook: resourceValue })
    this.rootInst = this.instance(root, '', null, {})
  }
  instance(mod, path, parent, rep) {
    return { mod, path, prefix: path ? `${path}.` : '', parent, rep, vars: new Map(), locals: new Map(), outputs: new Map(), resources: new Map(), calls: new Map(), reps: new Map(), providers: new Map() }
  }
  *instances(mi = this.rootInst) {
    yield mi
    for (const c of mi.mod.calls.values()) {
      if (!c.child) continue
      let kids = []
      try { kids = this.moduleInstances(mi, c) } catch (e) { if (!(e instanceof TfError)) throw e; this.onError?.(e) }
      for (const k of kids) yield* this.instances(k.mi)
    }
  }

  /** Forgets computed values (not module instances) because the resources they were computed from have changed. */
  invalidate(mi = this.rootInst) {
    for (const m of [mi.vars, mi.locals, mi.outputs, mi.reps, mi.providers]) m.clear()
    for (const { v } of mi.calls.values()) for (const c of v ?? []) this.invalidate(c.mi)
  }

  // --- scopes
  scope(mi, rep = {}, self = null) { return { resolve: t => this.resolve(mi, rep, self, t), check: e => traversals(e).flatMap(t => this.badRef(mi, rep, self, t)) } }
  eval(expr, mi, rep, self) { return evalChecked(expr, this.scope(mi, rep, self)) }
  /** What is wrong with a reference, without evaluating it. */
  badRef(mi, rep, self, t) {
    const bad = checkRef(t, mi.mod, { each: rep.each, count: rep.count, self }, r => this.defOf(r)?.attrs)
    return bad ? [bad, nameless(t, mi.mod)].filter(Boolean) : []
  }

  resolve(mi, rep, self, t) {
    const bad = this.badRef(mi, rep, self, t)
    if (bad.length) throw new TfError(bad)
    const r = parseRef(t)
    const val = () => {
      switch (r.kind) {
        case 'var': return this.variable(mi, r.name)
        case 'local': return memo(mi.locals, r.name, () => this.eval(mi.mod.locals.get(r.name).expr, mi))
        case 'module': return this.moduleValue(mi, mi.mod.calls.get(r.name))
        case 'each': return rep.each[r.name]
        case 'count': return rep.count
        case 'self': return self
        case 'path': return str(r.name === 'module' ? mi.mod.dir || '.' : r.name === 'root' ? '.' : '/slate')
        case 'terraform': return str('default')
        default: return this.resource(mi, mi.mod.resources.get(resKey(r)), t)
      }
    }
    return { val: val(), used: r.used }
  }

  // --- variables, outputs, modules
  variable(mi, name) {
    return memo(mi.vars, name, () => {
      const v = mi.mod.variables.get(name)
      if (!mi.parent && this.badVars.has(name)) throw silent()
      if (!mi.parent && this.validate) { this.checkVariable(v, unknown(v.type), mi); return mark(unknown(v.type), v.sensitive) }
      if (!mi.parent) return this.vars.get(name) ?? nul(v.type)
      const arg = mi.mod.call.args.get(name)
      let val = v.default ?? nul(v.type)
      if (arg) {
        // While checking, any argument may use each and count, as in the CLI.
        const raw = this.eval(arg.expr, mi.parent, this.validate ? { count: unknown('number'), each: { key: unknown('string'), value: unknown() }, ...mi.rep } : mi.rep)
        try { val = convert(raw, v.type) } catch (e) {
          if (!(e instanceof ConvError)) throw e
          fail('Invalid value for input variable', `The given value is not suitable for ${mi.prefix}var.${name} declared at ${where(v.block)}: ${e.message}.`, arg.expr.range)
        }
        if (val.v === null && !v.nullable && v.default) val = v.default
      } else if (v.required) throw silent()
      this.checkVariable(v, val, mi, arg?.expr.range)
      return mark(this.validate ? unknown(v.type) : val, v.sensitive)
    })
  }
  /** Runs validation blocks. Used for root variables too (range = where the value was given). */
  checkVariable(v, val, mi, range = v.block.hdrRange, rules = v.validations) {
    const diags = []
    const own = { val: mark(val, v.sensitive), used: 1 }
    const scope = { resolve: t => (t.root === 'var' && t.steps[0]?.name === v.name ? own : this.resolve(mi, {}, null, t)) }
    const A = (c, n) => c.body.attrs.get(n).expr
    const bad = rules.flatMap(c => ['condition', 'error_message'].flatMap(n => this.scope(mi).check(A(c, n))))
    if (bad.length) throw new TfError(bad)
    for (const c of rules) {
      const [cond, message] = [A(c, 'condition'), A(c, 'error_message')]
      const ok = collect(diags, () => evalExpr(cond, scope))
      const e0 = diags.length
      let msg = collect(diags, () => evalExpr(message, scope))
      if (!ok || diags.length > e0 || !ok.known) continue
      const no = detail => diags.push(err('Invalid variable validation result', detail, cond.range, { values: valueNotes(cond, scope) }))
      if (ok.v === null) { no('Validation condition expression must return either true or false, not null.'); continue }
      let yes
      try { yes = convert(ok, 'bool').v } catch (e) { if (!(e instanceof ConvError)) throw e; no(`Invalid validation condition result value: ${e.message}.`); continue }
      if (yes) continue
      const about = (summary, detail, because) => diags.push(err(summary, detail, message.range, { values: valueNotes(message, scope, because) }))
      let text = ''
      if (!msg.known) {
        if (!this.validate) about('Invalid error message', 'Unsuitable value for error message: expression refers to values that won\'t be known until the apply phase.', 'unknown')
        continue
      }
      if (msg.v !== null) {
        try { msg = convert(msg, 'string'); text = msg.v.trim() } catch (e) { if (!(e instanceof ConvError)) throw e; about('Invalid error message', `Unsuitable value for error message: ${e.message}.`) }
        if (text && deepSens(msg)) {
          about('Error message refers to sensitive values', 'The error expression used to explain this condition refers to sensitive values. Terraform will not display the resulting message.\n\nYou can correct this by removing references to sensitive values, or by carefully using the nonsensitive() function if the expression will not reveal the sensitive data.')
          text = 'The error message included a sensitive value, so it will not be displayed.'
        }
      }
      const r = c.hdrRange
      diags.push(err('Invalid value for variable', `${text || 'Failed to evaluate condition error message.'}\n\nThis was checked by the validation rule at ${r.file}:${r.start.line},${r.start.col}-${r.end.col}.`, range, { values: valueNotes(cond, scope) }))
    }
    if (diags.length) throw new TfError(diags)
  }
  output(mi, name) {
    return memo(mi.outputs, name, () => {
      const o = mi.mod.outputs.get(name)
      const failed = this.validate ? [] : this.conditions('Module output value precondition failed', o.preconditions, mi, {}, null)
      if (failed.some(d => d.severity === 'error')) throw new TfError(failed)
      return mark(this.eval(o.expr, mi), o.sensitive)
    })
  }
  moduleValue(mi, call) {
    if (!call.child) return unknown()
    // `validate` does not know yet which outputs of a module are sensitive.
    const seen = v => (this.validate ? deepUnmark(v) : v)
    const one = c => object([...c.mod.outputs.keys()].map(n => [n, seen(this.output(c, n))]))
    if (this.validate && (call.count || call.forEach)) {
      const v = one(this.moduleInstances(mi, call)[0].mi)
      return unknown(call.count ? listT(v.t) : { k: 'map', e: v.t })
    }
    return this.combine(call, this.moduleInstances(mi, call).map(x => [x.key, one(x.mi)]))
  }
  moduleInstances(mi, call) {
    return memo(mi.calls, call.name, () => this.expand(mi, call).map(({ key, rep }) => ({ key, mi: this.instance(call.child, `${mi.prefix}module.${call.name}${keyText(key)}`, mi, rep) })))
  }
  combine(o, list) {
    if (o.count) return tuple(list.map(x => x[1]))
    if (o.forEach) return object(list)
    return list[0]?.[1] ?? unknown()
  }

  // --- count / for_each
  /** Returns [{key, rep}] for a resource or module call. */
  expand(mi, o) {
    return memo(mi.reps, o, () => {
      if (o.count) {
        const n = this.countOf(mi, o.count.expr)
        if (n === null) return [{ key: 0, rep: { count: unknown('number') } }]
        return Array.from({ length: n }, (_, i) => ({ key: i, rep: { count: num(i) } }))
      }
      if (o.forEach) {
        const items = this.forEachOf(mi, o.forEach.expr)
        if (items === null) return [{ key: '*', rep: { each: { key: unknown('string'), value: unknown() } } }]
        return items.map(([k, v]) => ({ key: k, rep: { each: { key: str(k), value: v } } }))
      }
      return [{ key: undefined, rep: {} }]
    })
  }
  countOf(mi, e) {
    const scope = this.scope(mi)
    const raw = evalChecked(e, scope)
    const no = d => fail('Invalid count argument', d, e.range, { values: valueNotes(e, scope) })
    if (raw.v === null) no('The given "count" argument value is null. An integer is required.')
    let v
    try { v = convert(raw, 'number') } catch (x) { return fail('Incorrect value type', `Invalid expression value: ${x.message}.`, e.range) }
    if (!v.known) {
      if (this.validate) return null
      fail('Invalid count argument', 'The "count" value depends on resource attributes that cannot be determined until apply, so Terraform cannot predict how many instances will be created. To work around this, use the -target argument to first apply only the resources that the count depends on.', e.range)
    }
    if (!Number.isInteger(v.v)) no('The given "count" argument value is unsuitable: value must be a whole number, between -9223372036854775808 and 9223372036854775807.')
    if (v.v < 0) no('The given "count" argument value is unsuitable: must be greater than or equal to zero.')
    return this.validate ? null : v.v
  }
  forEachOf(mi, e) {
    const scope = this.scope(mi)
    const v = evalChecked(e, scope)
    const no = (d, s = 'Invalid for_each argument', because) => fail(s, d, e.range, { values: valueNotes(e, scope, because) })
    if (deepSens(v) && (v.s || v.t.k === 'set')) no('Sensitive values, or values derived from sensitive values, cannot be used as for_each arguments. If used, the sensitive value could be exposed as a resource instance key.', undefined, 'sensitive')
    if (v.v === null) no('The given "for_each" argument value is unsuitable: the given "for_each" argument value is null. A map, or set of strings is allowed.')
    const k = kind(v.t)
    if (!['map', 'object', 'set', 'dynamic'].includes(k)) no(`The given "for_each" argument value is unsuitable: the "for_each" argument must be a map, or set of strings, and you have provided a value of type ${typeName(v.t)}.`)
    if (k === 'set' && v.t.e !== 'string' && v.t.e !== 'dynamic') no(`The given "for_each" argument value is unsuitable: "for_each" supports maps and sets of strings, but you have provided a set containing type ${typeName(v.t.e)}.`, 'Invalid for_each set argument')
    const nulls = v.known && Array.isArray(v.v) && v.v.some(x => x.v === null)
    if (nulls) no('The given "for_each" argument value is unsuitable: "for_each" sets must not contain null values.', 'Invalid for_each set argument')
    if (!v.known) {
      if (this.validate) return null
      const tail = '\n\nAlternatively, you could use the -target planning option to first apply only the resources that the for_each value depends on, and then apply a second time to fully converge.'
      no(k === 'set'
        ? `The "for_each" set includes values derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.\n\nWhen working with unknown values in for_each, it's better to use a map value where the keys are defined statically in your configuration and where only the values contain apply-time results.${tail}`
        : `The "for_each" map includes keys derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.\n\nWhen working with unknown values in for_each, it's better to define the map keys statically in your configuration and place apply-time results only in the map values.${tail}`, undefined, 'unknown')
    }
    if (this.validate) return null
    if (Array.isArray(v.v)) {
      return v.v.map(x => [x.v, x])
    }
    return [...v.v]
  }

  // --- resources
  defOf(res) {
    const p = this.registry.get(providerSource(res.mod, res.provider.name))
    return (res.mode === 'data' ? p?.dataSources : p?.resources)?.[res.type]
  }
  resource(mi, res, ref) {
    if (this.hook) return this.hook(mi, res, ref)
    if (res.count || res.forEach) return res.count ? unknown(listT('dynamic')) : unknown()
    // validate accepts a block that refers to itself; the plan rejects it.
    if ((mi.busy ??= new Set()).has(res.key)) return unknown()
    return memo(mi.resources, res.key, () => {
      const def = this.defOf(res)
      if (!def) return unknown()
      mi.busy.add(res.key)
      try { this.config(mi, res, {}, []) } finally { mi.busy.delete(res.key) } // reports what is wrong with the arguments
      // As in the CLI, no value of a resource is known while the configuration is only checked.
      return wholeObject(def, Object.entries(def.attrs).map(([n, a]) => [n, mark(unknown(a.type), !!a.sensitive)]))
    })
  }
  /** Evaluates the arguments of one instance against the schema. Returns Map name -> Val (null when unset). Throws all errors together. */
  config(mi, res, rep, diags = []) {
    const out = this.args(res.args, this.defOf(res).attrs, res.block, res.blocks, this.scope(mi, rep), diags, this.validate ? res.addr : mi.prefix + res.key + keyText(rep.count ? rep.count.v : rep.each?.key.v))
    if (diags.length || diags.blocked) throw new TfError(diags)
    return out
  }
  /** address: named by the errors of the provider itself (not by those about the form of the block). */
  args(args, attrs, block, blocks, scope, diags, address) {
    const out = new Map()
    // Wrong references are reported alone: nothing else in the block is looked at.
    const bad = scope.check?.([...args].filter(([n]) => attrs[n]).map(([, a]) => a.expr)) ?? []
    if (bad.length) { diags.push(...bad); return out }
    for (const [n, a] of args) {
      if (attrs[n]) continue
      diags.push(err('Unsupported argument', `An argument named "${n}" is not expected here.${didYouMean(n, Object.keys(attrs))}`, a.nameRange))
    }
    for (const b of blocks) diags.push(unsupportedBlock(b, attrs, [], block.type))
    for (const [n, def] of Object.entries(attrs)) {
      const a = args.get(n)
      if (!a) {
        if (def.required) diags.push(missing(n, block))
        out.set(n, def.default !== undefined ? fromJS(def.default, def.type) : nul(def.type))
        continue
      }
      const n0 = diags.length
      const done = collect(diags, () => {
        if (def.readOnly) fail(`"${n}" attribute is read-only`)
        if (def.computed && !def.optional) fail('Value for unconfigurable attribute', `Can't configure a value for "${n}": its value will be decided automatically based on the result of applying this configuration.`, a.expr.range, { address })
        const raw = evalExpr(a.expr, scope)
        let v
        try { v = convert(raw, def.type) } catch (e) {
          if (!(e instanceof ConvError)) throw e
          fail('Incorrect attribute value type', `Inappropriate value for attribute "${n}": ${e.message}.`, a.expr.range, { values: valueNotes(a.expr, scope) })
        }
        if (v.v === null && def.required) fail('Missing required argument', `The argument "${n}" is required, but the given value is null.`, a.expr.range)
        if (v.v === null && def.default !== undefined) v = fromJS(def.default, def.type)
        if (def.validate && v.known && v.v !== null) {
          const msg = def.validate(toJS(v))
          if (msg) fail('Invalid Attribute Value', `Attribute ${n}: ${msg}`, a.expr.range, { address })
        }
        out.set(n, def.sensitive ? mark(v) : v)
        return true
      })
      if (!done && diags.length === n0) diags.blocked = true // depends on something that already failed
    }
    return out
  }
  /** Provider configuration (plain JS) that applies to a resource. */
  providerConfig(mi, res) {
    const src = providerSource(res.mod, res.provider.name)
    const schema = this.registry.get(src)?.configSchema ?? {}
    const found = findProviderBlock(mi.mod, res.provider.name, res.provider.alias)
    if (!found) return Object.fromEntries(Object.entries(schema).map(([k, a]) => [k, a.default ?? null]))
    let owner = mi
    while (owner.mod !== found.mod) owner = owner.parent
    return memo(owner.providers, found.p, () => {
      const diags = []
      const m = this.args(found.p.attrs, schema, found.p.block, found.p.block.body.blocks, this.scope(owner), diags, `${owner.prefix}provider["${src}"]${found.p.alias ? `.${found.p.alias}` : ''}`)
      if (diags.length || diags.blocked) throw new TfError(diags)
      return Object.fromEntries([...m].map(([k, v]) => [k, toJS(v)]))
    })
  }

  /** Evaluates precondition/postcondition blocks. Returns diagnostics. */
  conditions(kindName, blocks, mi, rep, self, warnUnknown = false) {
    const diags = []
    for (const b of blocks) {
      collect(diags, () => {
        const scope = this.scope(mi, rep, self)
        const [e, m] = ['condition', 'error_message'].map(n => b.body.attrs.get(n).expr)
        const text = this.message(b, scope, diags)
        const v = evalExpr(e, scope)
        const no = detail => diags.push(err('Invalid condition result', detail, e.range, { values: valueNotes(e, scope) }))
        if (diags.some(d => d.severity === 'error' && d.range === m.range)) return
        if (!v.known && warnUnknown) diags.push(err('Check block assertion known after apply', 'The condition could not be evaluated at this time, a result will be known when this plan is applied.', e.range, { values: valueNotes(e, scope) }))
        if (!v.known) return
        if (v.v === null) { no('Condition expression must return either true or false, not null.'); return }
        let ok
        try { ok = convert(v, 'bool').v } catch (x) { if (!(x instanceof ConvError)) throw x; no(`Invalid condition result value: ${x.message}.`); return }
        if (!ok) diags.push(err(kindName, text || 'This check failed, but has an invalid error message as described in the other accompanying messages.', e.range, { values: valueNotes(e, scope) }))
      })
    }
    return diags
  }
  /** What `validate` finds in a rule. */
  checkRuleBlock(b, mi, rep, self = null) {
    const scope = this.scope(mi, rep, self)
    this.ruleRefs(b, scope)
    const diags = []
    for (const a of b.body.attrs.values()) collect(diags, () => evalExpr(a.expr, scope))
    if (diags.length) throw new TfError(diags)
  }
  /** Reports wrong references in the condition and the message of a rule. `self` is also missing as a plain variable then. */
  ruleRefs(b, scope) {
    const bad = ['condition', 'error_message'].flatMap(n => scope.check(b.body.attrs.get(n).expr))
    if (bad.length) throw new TfError(bad.flatMap(d => (d.summary === 'Invalid "self" reference' ? [d, err('Unknown variable', 'There is no variable named "self".', d.range)] : d)))
  }
  /** The error message of a condition; it is worked out even when the condition holds. */
  message(b, scope, diags) {
    const [e, m] = ['condition', 'error_message'].map(n => b.body.attrs.get(n).expr)
    this.ruleRefs(b, scope)
    let msg = evalExpr(m, scope)
    const no = detail => diags.push(err('Invalid error message', `Unsuitable value for error message: ${detail}.`, m.range, { values: valueNotes(m, scope) }))
    try { msg = convert(msg, 'string') } catch (x) { if (!(x instanceof ConvError)) throw x; no(x.message); return '' }
    if (!msg.known) return ''
    if (msg.v === null) { no('must not be null'); return '' }
    if (!deepSens(msg)) return msg.v.trim()
    diags.push(warn('Error message refers to sensitive values', 'The error expression used to explain this condition refers to sensitive values, so Terraform will not display the resulting message.\n\nYou can correct this by removing references to sensitive values, or by carefully using the nonsensitive() function if the expression will not reveal the sensitive data.', m.range, { values: valueNotes(m, scope) }))
    return ''
  }
}
/** Suggests the other kind of block when the type exists only there. */
function otherKind(r, p) {
  if (r.mode === 'managed' && p.dataSources[r.type]) return `\n\nDid you intend to use the data source "${r.type}"? If so, declare this using a "data" block instead of a "resource" block.`
  if (r.mode === 'data' && p.resources[r.type]) return `\n\nDid you intend to use the managed resource type "${r.type}"? If so, declare this using a "resource" block instead of a "data" block.`
  return ''
}
/** Finds the resource block that an import block names. */
export function importTarget(m, i) {
  const addr = m.prefix + (i.target.module ? configAddr(i.target.module) : '')
  const mod = [...m.walk()].find(c => c.addr === (i.target.module ? addr : m.addr))
  return { mod, res: mod?.resources.get(`${i.target.type}.${i.target.name}`) ?? null }
}
/** What `validate` can tell about an import block. Those in child modules are left to the plan, as in the CLI. */
function checkImport(ev, m, i) {
  const no = (detail, range = i.toExpr.range, summary = "Invalid import 'to' expression") => fail(summary, detail, range)
  const { mod, res } = importTarget(m, i)
  if (!res) {
    if (mod !== m || m.parent) no(`Resource ${mod.prefix}${i.target.type}.${i.target.name} not found. Only resources within the root module are eligible for config generation.`, undefined, 'Configuration for import target does not exist')
    if (i.target.key !== undefined || i.dynamic) no('The given import block is not compatible with config generation. The -generate-config-out option cannot be used with import blocks which use for_each, or resources which use for_each or count.', undefined, 'Configuration for import target does not exist')
  }
  if (m.parent) return
  const own = traversals(i.id).find(t => { const r = parseRef(t); return r.kind === 'resource' && r.mode === 'managed' && r.type === i.target.type && r.name === i.target.name })
  if (own) no('The import ID cannot reference the resource being imported.', own.range, 'Invalid import id argument')
  if (i.dynamic) throw new TfError([notStatic(i.toExpr.range), err('Invalid address', 'A resource instance address is required here. The module path must be followed by a resource instance specification.', NOWHERE)])
  if (res) {
    const k = typeof i.target.key
    if (k === 'string' && !res.forEach) no('The target resource does not use for_each.')
    if (k === 'number' && !res.count) no('The target resource does not use count.')
    if (k === 'undefined' && res.forEach) no('The target resource is using for_each.')
    if (k === 'undefined' && res.count) no('The target resource is using count.')
  }
  importId(ev, ev.rootInst, i.id, true)
}
/** The id of an import block. unknownOk: while the configuration is only checked. */
export function importId(ev, mi, e, unknownOk = false) {
  const no = d => fail('Invalid import id argument', d, e.range)
  const raw = ev.eval(e, mi)
  let v
  try { v = convert(raw, 'string') } catch (x) { if (!(x instanceof ConvError)) throw x; return fail('Incorrect value type', `Invalid expression value: ${x.message}.`, e.range) }
  if (v.v === null) no('The import ID cannot be null.')
  if (!v.known) return unknownOk ? null : no('The import block "id" argument depends on resource attributes that cannot be determined until apply, so Terraform cannot plan to import this resource.')
  return v.v === '' ? no('The import ID value evaluates to an empty string, please provide a non-empty value.') : v.v
}
/** The entries of depends_on name whole objects. Anything more is refused, whether the object exists or not. */
function checkDepends(list, m, diags) {
  for (const t of list) {
    const r = parseRef(t)
    if (r.error) { diags.push(r.error); continue }
    let used = r.used
    if (r.kind === 'resource' && r.key !== undefined) used++
    if (r.kind === 'module') { if (t.steps[1]?.idx !== undefined) used++; if (t.steps[used]?.name !== undefined) used++ }
    if (t.steps.length > used) { diags.push(err('Invalid depends_on reference', 'References in depends_on must be to a whole object (resource, etc), not to an attribute of an object.', t.quoted ? t.range : restRange(t, partsOf(t), used + 1))); continue }
    const d = checkRef(t, m, {})
    if (d && d.summary !== 'Missing resource instance key') diags.push(d)
  }
}
const where = b => `${b.hdrRange.file}:${b.hdrRange.start.line},${b.hdrRange.start.col}-${b.hdrRange.end.col}`

/** Everything `terraform validate` checks beyond structure. Returns diagnostics. */
/**
 * `providers = {}` may name a configuration that does not exist. An alias then is missing for certain; of the default
 * configurations only that of the built-in provider is refused, as others are created empty.
 */
function missingPassed(mod, { name, alias }) {
  const source = providerSource(mod, name)
  let m = mod
  let passed = false
  while (m.parent) {
    if (m.providers.some(p => p.name === name && p.alias === alias)) return null
    const given = m.call.passed.get(alias ? `${name}.${alias}` : name)
    if (!given) break
    ;({ name, alias } = given.from)
    m = m.parent
    passed = true
  }
  if (!passed || findProviderBlock(m, name, alias) || (!alias && source !== BUILTIN)) return null
  return `missing provider ${m.prefix}provider["${source}"]${alias ? `.${alias}` : ''}`
}

export function validateConfig(root, registry, graph, findCycles, nodeLabel) {
  const diags = []
  // Found while the graph is built, before anything is looked at in detail.
  for (const m of root.walk()) {
    for (const r of m.resources.values()) {
      if (!r.provider.alias || findProviderBlock(m, r.provider.name, r.provider.alias)) continue
      const at = `${m.prefix}provider["${providerSource(m, r.provider.name)}"].${r.provider.alias}`
      diags.push(err('Provider configuration not present', `To work with ${r.addr} its original provider configuration at ${at} is required, but it has been removed. This occurs when a provider configuration is removed while objects created by that provider still exist in the state. Re-add the provider configuration to destroy ${r.addr}, after which you can remove the provider configuration again.`))
    }
    for (const i of m.imports) {
      if (!importTarget(m, i).mod) diags.push(err('Configuration for import target does not exist', `The configuration for the given import target ${i.to} does not exist. All target instances must have an associated configuration to be imported.`, i.toExpr.range))
    }
  }
  for (const m of root.walk()) {
    for (const r of m.resources.values()) {
      const lost = missingPassed(m, r.provider)
      if (lost && !diags.some(d => d.summary === lost)) diags.push(err(lost, ''))
    }
  }
  if (diags.length) return diags
  for (const m of root.walk()) {
    for (const r of m.resources.values()) {
      const src = providerSource(m, r.provider.name)
      const p = registry.get(src)
      const table = r.mode === 'data' ? p?.dataSources : p?.resources
      if (p && !table[r.type]) {
        const word = r.mode === 'data' ? 'data source' : 'resource type'
        diags.push(err(`Invalid ${word}`, `The provider ${src.replace('registry.terraform.io/', '')} does not support ${word === 'data source' ? word : 'resource type'} "${r.type}".${otherKind(r, p) || didYouMean(r.type, Object.keys(table))}`, r.block.labelRanges[0]))
        r.badType = true
      }
      for (const i of r.lifecycle.ignore === 'all' ? [] : r.lifecycle.ignore) {
        const def = p && table?.[r.type]
        if (def && i.name in def.attrs && def.attrs[i.name].computed && !def.attrs[i.name].optional && r.mode === 'managed') diags.push(warn('Redundant ignore_changes element', `Adding an attribute name to ignore_changes tells Terraform to ignore future changes to the argument in configuration after the object has been created, retaining the value originally configured.\n\nThe attribute ${i.name} is decided by the provider alone and therefore there can be no configured value to compare with. Including this attribute in ignore_changes has no effect. Remove the attribute from ignore_changes to quiet this warning.`, r.block.hdrRange, { context: `resource "${r.type}" "${r.name}"` }))
        if (def && !(i.name in def.attrs)) diags.push(err('Unsupported attribute', `This object has no argument, nested block, or exported attribute named "${i.name}".${didYouMean(i.name, Object.keys(table[r.type].attrs))}`, i.range))
      }
      checkDepends(r.dependsOn, m, diags)
    }
    for (const c of m.calls.values()) {
      for (const n of c.missing ?? []) diags.push(missing(n, c.block))
      checkDepends(c.dependsOn, m, diags)
    }
    for (const o of m.outputs.values()) checkDepends(o.dependsOn, m, diags)
    for (const [n, l] of m.locals) {
      if (traversals(l.expr).some(t => t.root === 'local' && t.steps[0]?.name === n)) diags.push(err('Self-referencing local value', `Local value local.${n} cannot use its own result as part of its expression.`, l.expr.range))
    }
  }
  if (diags.some(d => d.summary === 'Self-referencing local value')) return diags
  const cycles = findCycles(graph)
  for (const c of cycles) diags.push(err(`Cycle:\n${c.map(id => `  ${nodeLabel(graph.nodes.get(id))}`).join('\n')}`, ''))
  if (cycles.length) return diags

  const ev = new Evaluator({ root, registry, validate: true })
  ev.onError = e => diags.push(...e.diags)
  for (const m of root.walk()) for (const i of m.imports) collect(diags, () => checkImport(ev, m, i))
  for (const mi of ev.instances()) {
    const m = mi.mod
    const run = fn => collect(diags, fn)
    for (const v of m.variables.values()) run(() => ev.variable(mi, v.name))
    for (const n of m.locals.keys()) run(() => ev.resolve(mi, {}, null, { k: 'trav', root: 'local', steps: [{ name: n }] }))
    for (const p of m.providers) {
      const schema = registry.get(providerSource(m, p.name))
      if (schema) run(() => { const d = []; ev.args(p.attrs, schema.configSchema, p.block, p.block.body.blocks, ev.scope(mi), d, `${m.prefix}provider["${schema.source}"]${p.alias ? `.${p.alias}` : ''}`); if (d.length) throw new TfError(d) })
    }
    for (const r of m.resources.values()) {
      if (r.badType || !ev.defOf(r)) continue
      const reps = collect(diags, () => ev.expand(mi, r))
      const rep = reps ? reps[0]?.rep ?? {} : r.count ? { count: unknown('number') } : { each: { key: unknown('string'), value: unknown() } }
      // Go through the memo for single resources so that errors are not reported again by references to it.
      run(() => (r.count || r.forEach ? ev.config(mi, r, rep) : ev.resource(mi, r)))
      for (const [self, blocks] of [[null, r.lifecycle.preconditions], [unknown(), r.lifecycle.postconditions]]) for (const b of blocks) run(() => ev.checkRuleBlock(b, mi, rep, self))
    }
    for (const o of m.outputs.values()) {
      if (!o.expr) continue
      run(() => {
        const v = ev.output(mi, o.name)
        if (!mi.parent && deepSens(v) && !o.sensitive) throw new TfError(sensitiveOutput(o))
      })
    }
    for (const c of m.checks) for (const a of c.asserts) run(() => ev.checkRuleBlock(a, mi))
    for (const o of m.outputs.values()) for (const p of o.preconditions) run(() => ev.checkRuleBlock(p, mi))
  }
  return diags
}
export const sensitiveOutput = o => err('Output refers to sensitive values', 'To reduce the risk of accidentally exporting sensitive data that was intended to be only internal, Terraform requires that any root module output containing sensitive data be explicitly marked as sensitive, to confirm your intent.\n\nIf you do intend to export this data, annotate the output value as sensitive by adding the following argument:\n    sensitive = true', o.block.hdrRange)
