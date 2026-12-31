// Lazy evaluation of a module tree. Values are computed on demand and memoised per module instance.
import { collect, didYouMean, err, fail, TfError } from './diag.js'
import { evalExpr, traversals, valueNotes } from './eval.js'
import { findProviderBlock, missing, providerSource, unsupportedBlock } from './config.js'
import { checkRef, parseRef, resKey } from './refs.js'
import { convert, ConvError, deepSens, fromJS, kind, listT, mark, nul, num, object, str, toJS, tuple, typeName, unknown } from './types.js'
import { wholeObject } from './provider.js'
import { keyText } from './store.js'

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
  scope(mi, rep = {}, self = null) { return { resolve: t => this.resolve(mi, rep, self, t), quiet: this.validate, check: e => traversals(e).flatMap(t => this.badRef(mi, rep, self, t)) } }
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
      if (!mi.parent) return this.validate ? mark(unknown(v.type), v.sensitive) : this.vars.get(name) ?? nul(v.type)
      const arg = mi.mod.call.args.get(name)
      let val = v.default ?? nul(v.type)
      if (arg) {
        const raw = this.eval(arg.expr, mi.parent, mi.rep)
        try { val = convert(raw, v.type) } catch (e) {
          if (!(e instanceof ConvError)) throw e
          fail('Invalid value for input variable', `The given value is not suitable for ${mi.prefix}var.${name} declared at ${where(v.block)}: ${e.message}.`, arg.expr.range)
        }
        if (val.v === null && !v.nullable && v.default) val = v.default
      } else if (v.required) throw silent()
      this.checkVariable(v, val, mi, arg?.expr.range)
      return mark(val, v.sensitive)
    })
  }
  /** Runs validation blocks. Used for root variables too (range = where the value was given). */
  checkVariable(v, val, mi, range = v.block.hdrRange) {
    const diags = []
    for (const c of v.validations) {
      const scope = { resolve: t => (t.root === 'var' && t.steps[0]?.name === v.name ? { val: mark(val, v.sensitive), used: 1 } : this.resolve(mi, {}, null, t)), quiet: this.validate }
      const cond = c.body.attrs.get('condition').expr
      const ok = evalExpr(cond, scope)
      if (!ok.known || (ok.t === 'bool' && ok.v)) continue
      const msg = evalExpr(c.body.attrs.get('error_message').expr, scope)
      const r = c.hdrRange
      diags.push(err('Invalid value for variable', `${deepSens(msg) ? 'The error message included a sensitive value, so it will not be displayed.' : msg.v}\n\nThis was checked by the validation rule at ${r.file}:${r.start.line},${r.start.col}-${r.end.col}.`, range, { values: valueNotes(cond, scope) }))
    }
    if (diags.length) throw new TfError(diags)
  }
  output(mi, name) {
    return memo(mi.outputs, name, () => {
      const o = mi.mod.outputs.get(name)
      return mark(this.eval(o.expr, mi), o.sensitive)
    })
  }
  moduleValue(mi, call) {
    if (!call.child) return unknown()
    const one = c => object([...c.mod.outputs.keys()].map(n => [n, this.output(c, n)]))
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
    if (raw.s) no('Sensitive values, or values derived from sensitive values, cannot be used as count arguments. If used, the sensitive value could be exposed as a count index.')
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
    const no = (d, s = 'Invalid for_each argument') => fail(s, d, e.range, { values: valueNotes(e, scope) })
    if (deepSens(v) && (v.s || v.t.k === 'set')) no('Sensitive values, or values derived from sensitive values, cannot be used as for_each arguments. If used, the sensitive value could be exposed as a resource instance key.')
    if (v.v === null) no('The given "for_each" argument value is unsuitable: the given "for_each" argument value is null. A map, or set of strings is allowed.')
    const k = kind(v.t)
    if (!['map', 'object', 'set', 'dynamic'].includes(k)) no(`The given "for_each" argument value is unsuitable: the "for_each" argument must be a map, or set of strings, and you have provided a value of type ${typeName(v.t)}.`)
    if (k === 'set' && v.t.e !== 'string' && v.t.e !== 'dynamic') no(`The given "for_each" argument value is unsuitable: "for_each" supports maps and sets of strings, but you have provided a set containing type ${typeName(v.t.e)}.`, 'Invalid for_each set argument')
    if (!v.known) {
      if (this.validate) return null
      const tail = '\n\nAlternatively, you could use the -target planning option to first apply only the resources that the for_each value depends on, and then apply a second time to fully converge.'
      no(k === 'set'
        ? `The "for_each" set includes values derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.\n\nWhen working with unknown values in for_each, it's better to use a map value where the keys are defined statically in your configuration and where only the values contain apply-time results.${tail}`
        : `The "for_each" map includes keys derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.\n\nWhen working with unknown values in for_each, it's better to define the map keys statically in your configuration and place apply-time results only in the map values.${tail}`)
    }
    if (this.validate) return null
    if (Array.isArray(v.v)) {
      if (v.v.some(x => x.v === null)) no('The given "for_each" argument value is unsuitable: "for_each" sets must not contain null values.', 'Invalid for_each set argument')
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
        const e = b.body.attrs.get('condition').expr
        const v = evalChecked(e, scope)
        if (!v.known && warnUnknown) diags.push(err('Check block assertion known after apply', 'The condition could not be evaluated at this time, a result will be known when this plan is applied.', e.range, { values: valueNotes(e, { ...scope, quiet: true }) }))
        if (!v.known || v.v === true) return
        const msg = evalExpr(b.body.attrs.get('error_message').expr, scope)
        diags.push(err(kindName, msg.known ? String(msg.v) : 'The error message is not yet known.', e.range, { values: valueNotes(e, scope) }))
      })
    }
    return diags
  }
}
/** Suggests the other kind of block when the type exists only there. */
function otherKind(r, p) {
  if (r.mode === 'managed' && p.dataSources[r.type]) return `\n\nDid you intend to use the data source "${r.type}"? If so, declare this using a "data" block instead of a "resource" block.`
  if (r.mode === 'data' && p.resources[r.type]) return `\n\nDid you intend to use the managed resource type "${r.type}"? If so, declare this using a "resource" block instead of a "data" block.`
  return ''
}
const where = b => `${b.hdrRange.file}:${b.hdrRange.start.line},${b.hdrRange.start.col}-${b.hdrRange.end.col}`

/** Everything `terraform validate` checks beyond structure. Returns diagnostics. */
export function validateConfig(root, registry, graph, findCycles, nodeLabel) {
  const diags = []
  // Found while the graph is built, before anything is looked at in detail.
  for (const m of root.walk()) {
    for (const r of m.resources.values()) {
      if (!r.provider.alias || findProviderBlock(m, r.provider.name, r.provider.alias)) continue
      const at = `${m.prefix}provider["${providerSource(m, r.provider.name)}"].${r.provider.alias}`
      diags.push(err('Provider configuration not present', `To work with ${r.addr} its original provider configuration at ${at} is required, but it has been removed. This occurs when a provider configuration is removed while objects created by that provider still exist in the state. Re-add the provider configuration to destroy ${r.addr}, after which you can remove the provider configuration again.`))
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
        if (p && table?.[r.type] && !(i.name in table[r.type].attrs)) diags.push(err('Unsupported attribute', `This object has no argument, nested block, or exported attribute named "${i.name}".${didYouMean(i.name, Object.keys(table[r.type].attrs))}`, i.range))
      }
      for (const t of [...r.dependsOn, ...r.lifecycle.triggeredBy]) { const d = checkRef(t, m, {}); if (d && d.summary !== 'Missing resource instance key') diags.push(d) }
    }
    for (const c of m.calls.values()) {
      for (const n of c.missing ?? []) diags.push(missing(n, c.block))
      for (const t of c.dependsOn) { const d = checkRef(t, m, {}); if (d) diags.push(d) }
    }
    for (const o of m.outputs.values()) for (const t of o.dependsOn) { const d = checkRef(t, m, {}); if (d) diags.push(d) }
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
  for (const mi of ev.instances()) {
    const m = mi.mod
    const run = fn => collect(diags, fn)
    for (const v of m.variables.values()) run(() => ev.variable(mi, v.name))
    for (const n of m.locals.keys()) run(() => ev.resolve(mi, {}, null, { k: 'trav', root: 'local', steps: [{ name: n }] }))
    for (const p of m.providers) {
      const schema = registry.get(providerSource(m, p.name))
      if (schema && !schema.builtin) run(() => { const d = []; ev.args(p.attrs, schema.configSchema, p.block, p.block.body.blocks, ev.scope(mi), d, `${m.prefix}provider["${schema.source}"]${p.alias ? `.${p.alias}` : ''}`); if (d.length) throw new TfError(d) })
    }
    for (const r of m.resources.values()) {
      if (r.badType || !ev.defOf(r)) continue
      const reps = collect(diags, () => ev.expand(mi, r))
      const rep = reps ? reps[0]?.rep ?? {} : r.count ? { count: unknown('number') } : { each: { key: unknown('string'), value: unknown() } }
      // Go through the memo for single resources so that errors are not reported again by references to it.
      run(() => (r.count || r.forEach ? ev.config(mi, r, rep) : ev.resource(mi, r)))
      const self = unknown()
      for (const b of [...r.lifecycle.preconditions, ...r.lifecycle.postconditions]) for (const a of b.body.attrs.values()) run(() => ev.eval(a.expr, mi, rep, self))
    }
    for (const o of m.outputs.values()) {
      if (!o.expr) continue
      run(() => {
        const v = ev.output(mi, o.name)
        if (!mi.parent && deepSens(v) && !o.sensitive) throw new TfError(sensitiveOutput(o))
      })
    }
    for (const c of m.checks) for (const a of c.asserts) { for (const x of a.body.attrs.values()) run(() => ev.eval(x.expr, mi)) }
  }
  return diags
}
export const sensitiveOutput = o => err('Output refers to sensitive values', 'To reduce the risk of accidentally exporting sensitive data that was intended to be only internal, Terraform requires that any root module output containing sensitive data be explicitly marked as sensitive, to confirm your intent.\n\nIf you do intend to export this data, annotate the output value as sensitive by adding the following argument:\n    sensitive = true', o.block.hdrRange)
