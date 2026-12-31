// Planning: refresh against the cloud, then compare configuration with state.
import { collect, err, fail, TfError, warn } from './diag.js'
import { traversals } from './eval.js'
import { parseRef, resKey } from './refs.js'
import { Evaluator, importId, importTarget, memo, sensitiveOutput, silent } from './evaluator.js'
import { wholeObject } from './provider.js'
import { findCycles, resourceClosure } from './graph.js'
import { providerSource } from './config.js'
import { clone, compareInst, configAddr, covers, hashHex, instAddr, keyText, parseAddress } from './store.js'
import { deepKnown, deepSens, deepUnmark, equal, fromJS, markPaths, nul, object, paths, toJS, tuple, typeJSON, typeFromJSON, unknown } from './types.js'

export const providerRef = source => `provider["${source}"]`
export const sourceOf = ref => /^(?:module\.[^[]*\.)?provider\["([^"]+)"\]/.exec(ref)?.[1]

/** Instance attributes (JS) -> Map name -> Val, typed by the schema. */
export function valsOf(def, inst) {
  const v = markPaths(object(Object.entries(def.attrs).map(([n, a]) => [n, fromJS(inst.attrs[n] ?? null, a.type)])), [...(inst.sens ?? []), ...Object.keys(def.attrs).filter(n => def.attrs[n].sensitive && inst.attrs[n] != null)])
  return v.v
}
export const sensPaths = vals => paths(object(vals), v => v.s).filter(Boolean)
const objVal = (vals, def) => wholeObject(def, vals)

/** Decides what happens to one instance. prior: Map|null, conf: Map. Returns {action, after, replacePaths}. */
export function planInstance(def, prior, conf, { ignore = [], force = false, replace = undefined } = {}) {
  const names = Object.keys(def.attrs)
  const settable = n => !def.attrs[n].computed || def.attrs[n].optional
  const build = base => {
    const after = new Map()
    for (const n of names) {
      const a = def.attrs[n]
      const c = conf.get(n) ?? nul(a.type)
      if (a.computed && c.v === null) after.set(n, base ? base.get(n) : unknown(a.type))
      else after.set(n, base ? ignored(n, base.get(n), c, ignore, a.type === 'dynamic') : c)
    }
    return after
  }
  if (!prior) {
    const after = build(null)
    def.planModify?.(after, null)
    return { action: 'create', after, replacePaths: [] }
  }
  let after = build(prior)
  const changed = names.filter(n => settable(n) && !equal(prior.get(n), after.get(n)))
  const replacePaths = changed.filter(n => def.attrs[n].forceNew)
  if (replace ?? (force || replacePaths.length > 0)) {
    const kept = new Map(names.map(n => [n, settable(n) ? after.get(n) : nul(def.attrs[n].type)]))
    after = new Map(names.map(n => [n, settable(n) && !(def.attrs[n].computed && (conf.get(n)?.v ?? null) === null) ? kept.get(n) : unknown(def.attrs[n].type)]))
    def.planModify?.(after, null)
    return { action: 'replace', after, replacePaths }
  }
  if (!changed.length) return { action: 'no-op', after: prior, replacePaths: [] }
  for (const n of names) if (def.attrs[n].computed && (conf.get(n)?.v ?? null) === null && def.attrs[n].recomputeOn?.some(x => changed.includes(x))) after.set(n, unknown(def.attrs[n].type))
  def.planModify?.(after, prior)
  return { action: 'update', after, replacePaths: [] }
}
/** Applies ignore_changes to one attribute. A path into a value without a schema ignores all of it, as in the real CLI. */
function ignored(name, prior, conf, ignore, dynamic) {
  if (ignore === 'all') return prior
  let out = conf
  for (const i of ignore) {
    if (i.name !== name) continue
    if (!i.steps.length || dynamic) return prior
    const k = i.steps[0].name ?? i.steps[0].idx
    if (!(prior.v instanceof Map) || !(out.v instanceof Map)) continue
    const m = new Map(out.v)
    if (prior.v.has(k)) m.set(k, prior.v.get(k))
    else m.delete(k)
    out = Object.assign(object(m), { t: conf.t })
  }
  return out
}

// --- moves -----------------------------------------------------------------------------------------------------
const moveStatements = root => [...root.walk()].flatMap(m => m.moved.map(s => ({ ...s, m })))
/** Is the end of a move a single instance rather than a whole resource or module? One key on either side is enough. */
const byInstance = s => [s.start, s.end].some(e => (e.moduleOnly ? e.callKey : e.key) !== undefined)

/** Applies `moved` blocks and implicit count moves to the instance map. Returns {insts, moved: Map newAddr -> oldAddr, blocked}. */
export function applyMoves(insts, root, diags) {
  const moved = new Map()
  const blocked = new Map()
  let cur = new Map(insts)
  const rename = (old, addr) => {
    const inst = cur.get(old)
    cur.delete(old)
    const p = parseAddress(addr)
    const next = { ...inst, module: p.module, type: p.type, name: p.name, key: p.key, address: addr }
    cur.set(addr, next)
    moved.set(addr, moved.get(old) ?? old)
    moved.delete(old)
  }
  const stmts = moveStatements(root)
  // A move without an end is reported after the plan. Nothing is moved then.
  if (moveCycles(stmts).length) return { insts: cur, moved, blocked }
  for (let round = 0; round <= stmts.length; round++) {
    for (const s of stmts) {
      const whole = !byInstance(s)
      for (const addr of [...cur.keys()]) {
        if (!cur.has(addr)) continue
        const p = s.m.addr ? modulePrefix(addr, s.m) : ''
        if (p === null) continue
        const from = p + s.from
        const to = p + s.to
        if (addr !== from && !covers(from, addr)) continue
        const rest = addr.slice(from.length)
        if (rest.startsWith('[') && !whole) continue
        const target = to + rest
        if (target === addr) continue
        const i = cur.get(addr)
        // An object that is already there stays, together with everything that belongs to the same resource or module.
        const taken = s.start.moduleOnly ? a => a.startsWith(`${target.slice(0, to.length + (/^\[[^\]]*\]/.exec(rest)?.[0].length ?? 0))}.`) : whole ? a => configAddr(a) === configAddr(to) && covers(to, a) : a => a === target
        if ([...cur.keys()].some(a => taken(a) && !moved.has(a))) { blocked.set(s.start.moduleOnly ? i.module : whole ? from : addr, s.start.moduleOnly ? parseAddress(target).module : whole ? to : target); continue }
        const type = s.end.type
        if (type && type !== i.type) {
          const res = [...root.walk()].find(m => m.addr === configAddr(parseAddress(target).module))?.resources.get(`${type}.${s.end.name}`)
          const source = res && providerSource(res.mod, res.provider.name)
          if (source) diags.push(err('Unsupported `moved` across resource types', `The provider "${source}" does not support moved operations across resource types and providers.`, s.block.hdrRange))
          if (source) return { insts: cur, moved, blocked }
        }
        rename(addr, target)
      }
    }
  }
  for (const m of root.walk()) {
    for (const r of m.resources.values()) {
      if (r.mode === 'data') continue
      for (const i of [...cur.values()]) {
        if (configAddr(i.address) !== r.addr) continue
        const base = i.address.slice(0, i.address.length - keyText(i.key).length)
        if (i.key === undefined && r.count && !cur.has(`${base}[0]`)) rename(i.address, `${base}[0]`)
        else if (i.key === 0 && !r.count && !r.forEach && !cur.has(base)) rename(i.address, base)
      }
    }
  }
  return { insts: cur, moved, blocked }
}
export const blockedWarning = blocked => warn('Unresolved resource instance address changes', `Terraform tried to adjust resource instance addresses in the prior state based on change information recorded in the configuration, but some adjustments did not succeed due to existing objects already at the intended addresses:\n${[...blocked].map(([a, b]) => `  - ${a} could not move to ${b}`).join('\n')}\n\nTerraform has planned to destroy these objects. If Terraform's proposed changes aren't appropriate, you must first resolve the conflicts using the "terraform state" subcommands and then create a new plan.`)

/** Statements that are chained in a circle. */
function moveCycles(stmts) {
  const wide = (s, e) => `${s.m.path.map(p => `module.${p}[*].`).join('')}${e.address}${byInstance(s) ? '' : '[*]'}`
  const loose = (s, e) => s.m.prefix + configAddr(e.address)
  // a needs b first when b leads to where a starts, or to something that contains it.
  const needs = (a, b) => {
    if (wide(a, a.start) === wide(b, b.end)) return true
    const inside = (x, y) => x !== y && x.startsWith(`${y}.`)
    return inside(loose(a, a.start), loose(b, b.end)) || inside(loose(a, a.end), loose(b, b.end)) || inside(loose(b, b.start), loose(a, a.start)) || inside(loose(b, b.end), loose(a, a.start))
  }
  const deps = new Map(stmts.map(s => [s, new Set(stmts.filter(o => o !== s && needs(s, o)))]))
  return findCycles({ deps }).map(c => c.map(s => `  - ${s.block.hdrRange.file}:${s.block.hdrRange.start.line},${s.block.hdrRange.start.col}: ${wide(s, s.start)} → ${wide(s, s.end)}`).sort())
}
/** Checks `moved` blocks against what the plan found to be declared. Its errors replace those of the plan. */
export function validateMoves(root, ev) {
  const diags = []
  const stmts = moveStatements(root)
  if (!stmts.length) return diags
  const all = [...ev.instances()]
  const at = r => `${r.file}:${r.start.line},${r.start.col}`
  const byFrom = new Map()
  const byTo = new Map()
  for (const s of stmts) {
    const one = byInstance(s)
    const [noun, short] = s.start.moduleOnly ? (one ? ['module instance', 'instance'] : ['module call', 'call']) : one ? ['resource instance', 'instance'] : ['resource', 'resource']
    const no = (summary, detail) => diags.push(err(summary, detail, s.block.hdrRange))
    for (const mi of all.filter(x => x.mod === s.m)) {
      const [from, to] = [mi.prefix + s.from, mi.prefix + s.to]
      if (from === to) { no('Redundant move statement', `This statement declares a move from ${from} to the same address, which is the same as not declaring this move at all.`); continue }
      const decl = declared(ev, all, mi, s.start, one)
      if (decl) no('Moved object still exists', `This statement declares a move from ${from}, but that ${noun} is still declared at ${at(decl)}.\n\nChange your configuration so that this ${short} will be declared as ${to} instead.`)
      const f = byFrom.get(from)
      if (!f) byFrom.set(from, { other: to, s })
      else if (f.other !== to) no('Ambiguous move statements', `A statement at ${at(f.s.block.hdrRange)} declared that ${from} moved to ${f.other}, but this statement instead declares that it moved to ${to}.\n\nEach ${noun} can move to only one destination ${short}.`)
      const t = byTo.get(to)
      if (!t) byTo.set(to, { other: from, s })
      else if (t.other !== from) no('Ambiguous move statements', `A statement at ${at(t.s.block.hdrRange)} declared that ${t.other} moved to ${to}, but this statement instead declares that ${from} moved there.\n\nEach ${noun} can have moved from only one source ${short}.`)
    }
  }
  if (!diags.length) for (const c of moveCycles(stmts)) diags.push(err('Cyclic dependency in move statements', `The following chained move statements form a cycle, and so there is no final location to move objects to:\n${c.join('\n')}\n\nA chain of move statements must end with an address that doesn't appear in any other statements, and which typically also refers to an object still declared in the configuration.`))
  return diags
}
/** Where the object at the start of a move is still declared, or null. */
function declared(ev, all, mi, e, one) {
  const steps = e.module ? e.module.match(/module\.[^.[]+(\[[^\]]*\])?/g) : []
  if (e.moduleOnly) steps.pop()
  const owner = all.find(x => x.path === [mi.path, ...steps].filter(Boolean).join('.'))
  const o = e.moduleOnly ? owner?.mod.calls.get(e.module.split('.').at(-1).replace(/\[.*$/, '')) : owner?.mod.resources.get(`${e.mode === 'data' ? 'data.' : ''}${e.type}.${e.name}`)
  if (!o) return null
  if (!one) return o.block.hdrRange
  const key = e.moduleOnly ? e.callKey : e.key
  if (!(collect([], () => ev.expand(owner, o), []) ?? []).some(x => x.key === key)) return null
  return (o.forEach ?? o.count)?.expr.range ?? o.block.hdrRange
}
/** With -target, both ends of every move must be covered. */
export function targetedMoves(moved, targets) {
  const out = [...moved].flatMap(([to, from]) => [from, to]).filter(a => !targets.some(t => covers(t, a)))
  if (!out.length) return []
  const list = [...new Set(out.map(a => ({ ...parseAddress(a), address: a })).sort(compareInst).map(p => p.address.slice(0, p.address.length - keyText(p.key).length)))]
  return [err('Moved resource instances excluded by targeting', `Resource instances in your current state have moved to new addresses in the latest configuration. Terraform must include those resource instances while planning in order to ensure a correct result, but your -target=... options do not fully cover all of those resource instances.\n\nTo create a valid plan, either remove your -target=... options altogether or add the following additional target options:\n${list.map(a => `  -target=${JSON.stringify(a)}`).join('\n')}\n\nNote that adding these options may include further additional resource instances in your plan, in order to respect object dependencies.`)]
}
function modulePrefix(addr, mod) {
  let re = ''
  for (const p of mod.path) re += `module\\.${p}(?:\\[[^\\]]*\\])?\\.`
  return new RegExp(`^${re}`).exec(addr)?.[0] ?? null
}

// --- refresh ---------------------------------------------------------------------------------------------------
/** Reads every managed instance back from the cloud. Returns {insts, drift}. */
export function refresh(insts, registry, cloud, out) {
  const next = new Map()
  const drift = []
  for (const i of byDependency(insts)) {
    if (i.mode === 'data') { next.set(i.address, i); continue }
    const def = registry.get(sourceOf(i.provider))?.resources[i.type]
    out(`${i.address}: Refreshing state... [id=${i.attrs.id}]`)
    if (!def || def.virtual) { next.set(i.address, i); continue }
    const obj = cloud.get(i.attrs.id)
    if (!obj) { drift.push({ address: i.address, inst: i, def, action: 'delete', before: i.attrs, after: null }); continue }
    const attrs = Object.fromEntries(Object.entries(def.attrs).map(([n, a]) => [n, toJS(fromJS(obj.attrs[n] ?? null, a.type))]))
    const same = Object.keys(def.attrs).every(n => equal(fromJS(attrs[n]), fromJS(i.attrs[n] ?? null)))
    if (!same) drift.push({ address: i.address, inst: i, def, action: 'update', before: i.attrs, after: attrs })
    next.set(i.address, { ...i, attrs })
  }
  return { insts: next, drift }
}
function byDependency(insts) {
  const list = [...insts.values()].sort(compareInst)
  const done = new Set()
  const out = []
  const visit = i => {
    if (done.has(i)) return
    done.add(i)
    for (const j of list) if (i.deps?.includes(configAddr(j.address))) visit(j)
    out.push(i)
  }
  list.forEach(visit)
  return out
}

// --- planner ---------------------------------------------------------------------------------------------------
export class Planner {
  /**
   * o: {root, graph, registry, cloud, vars, prior: Map (refreshed and moved), moved: Map, priorOutputs, targets:[addr], replace:[addr], out(line)}
   */
  constructor(o) {
    Object.assign(this, o)
    this.actions = new Map() // address -> action
    this.diags = []
    this.done = new Map()
    this.closures = new Map()
    this.unread = new Set() // objects that the CLI does not get to: something before them went wrong
    this.ev = new Evaluator({ root: o.root, registry: o.registry, vars: o.vars, badVars: o.badVars, resourceValue: (mi, r, ref) => this.resource(mi, r, ref) })
    this.ev.onError = e => this.diags.push(...e.diags)
    this.cbd = this.forcedCbd()
    this.included = o.targets.length ? this.targetClosure() : null
  }
  closure(id) { if (!this.closures.has(id)) this.closures.set(id, resourceClosure(this.graph, id)); return this.closures.get(id) }
  *resources() { for (const n of this.graph.nodes.values()) if (n.kind === 'resource' || n.kind === 'data') yield n.item }
  forcedCbd() {
    const out = new Set()
    for (const r of this.resources()) if (r.lifecycle.cbd) { out.add(r.addr); for (const d of this.closure(r.addr)) out.add(d) }
    return out
  }
  targetClosure() {
    const set = new Set()
    for (const r of this.resources()) {
      if (this.targets.some(t => covers(configAddr(t), r.addr))) { set.add(r.addr); for (const d of this.closure(r.addr)) set.add(d) }
    }
    return set
  }
  targeted(address, cfg = configAddr(address)) {
    if (!this.included) return true
    if (this.targets.some(t => covers(t, address))) return true
    // Dependencies of a target are included whole; other instances of a keyed target are not.
    return this.included.has(cfg) && !this.targets.some(t => covers(configAddr(t), cfg) && !covers(t, address))
  }

  /** Finds the import blocks that matter: address -> {i, mi, res}. Their ids are worked out when the resource is planned. */
  readImports() {
    this.imports = new Map()
    this.homeless = []
    for (const mi of this.ev.instances()) {
      for (const i of mi.mod.imports) {
        const address = mi.prefix + i.to
        const { res } = importTarget(mi.mod, i)
        if (!res) this.homeless.push({ i, mi, address })
        else if (!this.prior.has(address)) this.imports.set(address, { i, mi, res })
      }
    }
  }
  importErrors() {
    for (const { i, mi, address } of this.homeless) {
      if (this.included && !this.targets.some(t => covers(t, address))) continue
      collect(this.diags, () => {
        importId(this.ev, mi, i.id)
        fail('Configuration for import target does not exist', `The configuration for the given import target ${address} does not exist. If you wish to automatically generate config for this resource, use the -generate-config-out option within terraform plan. Otherwise, make sure the target resource exists within your configuration. For example:\n\n  terraform plan -generate-config-out=generated.tf`, i.toExpr.range)
      })
    }
  }
  /** Import blocks whose instance does not exist, although the resource does: then none of its instances is planned. */
  strayFor(res) {
    for (const [address, m] of this.imports ?? []) {
      if (m.res !== res) continue
      const p = parseAddress(address)
      const owner = [...this.ev.instances()].find(x => x.path === p.module)
      if (owner && this.ev.expand(owner, res).some(r => r.key === p.key)) continue
      fail('Configuration for import target does not exist', `The configuration for the given import ${address} does not exist. All target instances must have an associated configuration to be imported.`)
    }
  }

  run() {
    this.readImports()
    for (const mi of this.ev.instances()) {
      for (const r of mi.mod.resources.values()) collect(this.diags, () => this.resource(mi, r))
    }
    this.orphans()
    this.importErrors()
    this.checkReplace()
    this.lateValidations()
    const outputs = this.outputs()
    // -target leaves check blocks out.
    if (!this.included) this.diags.push(...checkBlocks(this.ev))
    return { actions: [...this.actions.values()].sort((a, b) => compareInst(a, b)), outputs, diags: this.diags }
  }

  /** Rules of root variables that look at more than variables are checked once the rest is planned. */
  lateValidations() {
    for (const v of this.root.variables.values()) {
      const rules = v.validations.filter(beyondVars)
      if (rules.length && this.vars.has(v.name) && !this.badVars?.has(v.name)) collect(this.diags, () => this.ev.checkVariable(v, this.vars.get(v.name), this.ev.rootInst, undefined, rules))
    }
  }
  /** Plans all instances of a resource (once) and returns its planned value. */
  resource(mi, res, ref) {
    if (!mi.planned) mi.planned = new Map()
    return memo(mi.planned, res.key, () => {
      if (mi.planning?.has(res.key)) fail('Self-referential block', `Configuration for ${mi.prefix}${res.key} may not refer to itself.`, ref?.range ?? res.block.hdrRange)
      ;(mi.planning ??= new Set()).add(res.key)
      const def = this.ev.defOf(res)
      if (!def) throw silent()
      const own = [...this.prior.keys()].filter(a => configAddr(a) === res.addr)
      let reps
      try { reps = this.ev.expand(mi, res); if (this.imports?.size) this.strayFor(res) } catch (e) { own.forEach(a => this.unread.add(a)); throw e }
      const list = reps.map(({ key, rep }) => {
        const inst = { module: mi.path, mode: res.mode, type: res.type, name: res.name, key }
        const address = instAddr(inst)
        const act = { ...inst, address, res, mi, rep, def }
        if (!this.targeted(address, res.addr)) {
          const p = this.prior.get(address)
          this.done.set(address, 'skipped')
          return [key, p ? objVal(valsOf(def, p), def) : wholeObject(def)]
        }
        this.done.set(address, 'planned')
        return [key, res.mode === 'data' ? this.data(act) : this.managed(act)]
      })
      return res.count ? tuple(list.map(x => x[1])) : res.forEach ? object(list) : list[0][1]
    })
  }

  managed(act) {
    const { res, mi, rep, def, address } = act
    for (const t of traversals([...res.args.values()].map(a => a.expr))) {
      const r = parseRef(t)
      if (r.kind === 'resource' && resKey(r) === res.key) {
        this.unread.add(address)
        fail('Self-referential block', `Configuration for ${address} may not refer to itself.`, t.range)
      }
    }
    const lc = res.lifecycle
    let conf
    try { conf = this.ev.config(mi, res, rep) } catch (e) { if (e instanceof TfError && !e.diags.length) this.unread.add(address); throw e }
    act.providerConfig = this.ev.providerConfig(mi, res)
    let prev = this.prior.get(address)
    const block = this.imports?.get(address)
    const imp = block && importId(this.ev, block.mi, block.i.id)
    if (imp && !prev) prev = this.importObject(act, imp)
    const prior = prev ? valsOf(def, prev) : null
    const asked = this.replace.includes(address)
    const trig = lc.triggeredBy.map(t => this.triggered(act, t)).some(x => x) && prior
    const force = !!prev && (prev.tainted || asked || trig)
    const p = planInstance(def, prior, conf, { ignore: lc.ignore, force })
    Object.assign(act, p, { before: prior, cbd: this.cbd.has(res.addr) })
    if (p.action === 'replace') act.reason = prev.tainted ? 'tainted' : asked ? 'requested' : trig ? 'triggered' : 'cannot_update'
    const from = this.moved.get(address)
    if (from && from !== address) act.prevAddress = from
    if (imp && !this.prior.get(address)) act.importing = imp
    if (p.action === 'replace' && lc.preventDestroy) this.preventDestroy(res, address)
    const failed = this.ev.conditions('Resource precondition failed', lc.preconditions, mi, rep, null)
    if (failed.length) throw new TfError(failed)
    this.actions.set(address, act)
    const value = objVal(p.after, def)
    const after = this.ev.conditions('Resource postcondition failed', lc.postconditions, mi, rep, value)
    if (after.length) throw new TfError(after)
    return value
  }
  preventDestroy(res, address) {
    this.diags.push(err('Instance cannot be destroyed', `Resource ${address} has lifecycle.prevent_destroy set, but the plan calls for this resource to be destroyed. To avoid this error and continue with the plan, either disable lifecycle.prevent_destroy or reduce the scope of the plan using the -target option.`, res.block.hdrRange))
  }
  /** Did a replace_triggered_by reference change in this plan? */
  triggered({ res: own, mi, rep, address }, t) {
    const steps = t.steps.map(s => {
      if (!s.expr) return s
      const r = parseRef(s.expr.k === 'trav' ? s.expr : { root: '', steps: [] })
      if (r.kind === 'count' && !rep.count) fail('Reference to "count" in non-counted context', 'The "count" object can only be used in "resource" blocks when the "count" argument is set.', s.expr.range)
      if (r.kind === 'each' && !rep.each) fail('Reference to "each" in context without for_each', 'The "each" object can be used only in "resource" blocks when the "for_each" argument is set.', s.expr.range)
      return { idx: r.kind === 'count' ? rep.count.v : rep.each.key.v }
    })
    const ref = parseRef({ ...t, steps })
    const res = mi.mod.resources.get(resKey(ref))
    const where = mi.path || 'the root module'
    const nothing = () => fail(`no change found for ${mi.prefix}${resKey(ref)}${keyText(ref.key)} in ${where}`, '')
    if (!res) fail('Reference to undeclared resource', `A resource ${resKey(ref)} has not been declared in ${where}`, t.range)
    if (res === own) nothing()
    const known = collect([], () => { this.resource(mi, res); return true })
    if (!known) throw silent()
    const { key } = ref
    const rest = steps.slice(ref.used + (key === undefined ? 0 : 1))
    const attr = rest.find(s => s.name !== undefined)?.name
    const all = [...this.actions.values()].filter(a => a.res === res && a.mi === mi && (key === undefined || a.key === key))
    if (!all.length && this.targeted(address)) nothing()
    const same = a => {
      let [x, y] = [a.before?.get(attr), a.after?.get(attr)]
      for (const s of rest.slice(1)) { const k = s.name ?? s.idx; x = part(x, k); y = part(y, k) }
      return x && y ? equal(x, y) : x === y
    }
    return all.some(a => a.action !== 'no-op' && (attr === undefined || a.action !== 'update' || !same(a)))
  }
  importObject(act, id) {
    const { def, address } = act
    this.out(`${address}: Preparing import... [id=${id}]`)
    this.out(`${address}: Refreshing state... [id=${id}]`)
    const obj = def.virtual ? { attrs: { id } } : this.cloud.get(id)
    if (!obj || (!def.virtual && obj.type !== act.type)) fail('Cannot import non-existent remote object', `While attempting to import an existing object to "${address}", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.`)
    return { attrs: clone(obj.attrs), sens: [] }
  }

  data(act) {
    const { res, mi, rep, def, address } = act
    const conf = this.ev.config(mi, res, rep)
    const pending = [...res.dependsOn.length ? this.closure(res.addr) : []].some(d => [...this.actions.values()].some(a => a.res.addr === d && a.mode === 'managed' && a.action !== 'no-op'))
    if (pending || ![...conf.values()].every(deepKnown)) {
      const after = new Map(Object.entries(def.attrs).map(([n, a]) => [n, conf.get(n).v === null && a.computed ? unknown(a.type) : conf.get(n)]))
      this.actions.set(address, { ...act, action: 'read', before: null, after, replacePaths: [], reason: pending ? 'dependency_pending' : 'config_unknown' })
      return objVal(after, def)
    }
    this.out(`${address}: Reading...`)
    const after = readData(this.cloud, act, conf)
    this.out(`${address}: Read complete after 0s${after.get('id').v === null ? '' : ` [id=${after.get('id').v}]`}`)
    this.actions.set(address, { ...act, action: 'no-op', before: after, after, replacePaths: [] })
    return objVal(after, def)
  }

  orphans() {
    for (const p of this.prior.values()) {
      if (this.done.has(p.address)) continue
      const cfg = configAddr(p.address)
      const node = this.graph.nodes.get(cfg)
      if (p.mode === 'data') { if (!this.included) this.droppedData = [...(this.droppedData ?? []), p.address]; continue }
      if (this.included && !this.targets.some(t => covers(t, p.address)) && !this.included.has(cfg)) continue
      if (node && this.diags.some(d => d.severity === 'error')) continue // expansion failed: nothing is known about the instances
      const def = this.registry.get(sourceOf(p.provider))?.resources[p.type]
      if (!def) continue
      this.actions.set(p.address, { ...p, address: p.address, res: node?.item ?? null, def, action: 'delete', before: valsOf(def, p), after: null, replacePaths: [], ...this.deleteReason(p, node) })
      if (node?.item.lifecycle.preventDestroy) this.preventDestroy(node.item, p.address)
    }
  }
  deleteReason(p, node) {
    const from = this.moved.get(p.address)
    const prev = from && from !== p.address ? { prevAddress: from } : {}
    if (prev.prevAddress && !node && !this.implied?.has(p.address)) return { ...prev, reason: 'no_move_target', note: `because ${from} was moved to ${p.address}, which is not in configuration` }
    return { ...prev, ...this.whyDeleted(p, node) }
  }
  whyDeleted(p, node) {
    if (!node) {
      return { reason: 'no_resource_config', note: `because ${p.type}.${p.name} is not in configuration` }
    }
    const r = node.item
    const wanted = r.count ? 'number' : r.forEach ? 'string' : 'undefined'
    if (typeof p.key !== wanted) return { reason: 'wrong_repetition', note: p.key === undefined ? 'because resource uses count or for_each' : `because resource does not use ${typeof p.key === 'number' ? 'count' : 'for_each'}` }
    if (this.done.size && [...this.done.keys()].every(a => !a.startsWith(`${p.module}.`)) && p.module) return { reason: 'no_module', note: `because ${p.module} is not in configuration` }
    return r.count ? { reason: 'count_index', note: `because index [${p.key}] is out of range for count` } : { reason: 'each_key', note: `because key [${JSON.stringify(p.key)}] is not in for_each map` }
  }
  checkReplace() {
    for (const r of this.replace) {
      const keyed = [...this.actions.values()].filter(a => a.key !== undefined && a.address === `${r}${keyText(a.key)}`)
      if (keyed.length) this.diags.push(warn('Incompletely-matched force-replace resource instance', `Your force-replace request for ${r} doesn't match any resource instances because it lacks an instance key.\n\nTo force replacement of particular instances, use one or more of the following options instead:\n${keyed.sort(compareInst).map(a => `  -replace=${JSON.stringify(a.address)}`).join('\n')}`))
    }
  }

  outputs() {
    const out = []
    const seen = new Set()
    for (const o of this.root.outputs.values()) {
      if (!o.expr) continue
      seen.add(o.name)
      const deps = this.closure(`output.${o.name}`)
      if (this.included && !(deps.size && [...deps].every(d => this.included.has(d)))) continue
      collect(this.diags, () => {
        const v = this.ev.output(this.ev.rootInst, o.name)
        if (deepSens(v) && !o.sensitive) throw new TfError(sensitiveOutput(o))
        out.push(outputChange(o.name, this.priorOutputs[o.name], v, o.sensitive))
      })
    }
    if (!this.included) for (const [n, p] of Object.entries(this.priorOutputs)) if (!seen.has(n)) out.push(outputChange(n, p, null, p.sensitive))
    return out.filter(Boolean).sort((a, b) => (a.name < b.name ? -1 : 1))
  }
}

/** Failed `check` assertions are warnings, never errors. */
export function checkBlocks(ev) {
  const out = []
  for (const m of ev.instances()) {
    for (const a of m.mod.checks.flatMap(c => c.asserts)) out.push(...ev.conditions('Check block assertion failed', [a], m, {}, null, true).map(d => ({ ...d, severity: 'warning', check: true })))
  }
  return out
}

/** Reads a data source. Returns Map name -> Val. */
export function readData(cloud, act, conf) {
  const query = Object.fromEntries([...conf].map(([n, v]) => [n, toJS(v)]))
  let got
  try { got = act.def.read(query, cloud) } catch (e) {
    if (e instanceof TfError) throw e
    return fail(e.message, e.detail ?? '', act.res.block.hdrRange, { address: act.address })
  }
  if (!got) return fail('Your query returned no results', 'Please change your search criteria and try again.', act.res.block.hdrRange, { address: act.address })
  const attrs = { ...query, ...got }
  if (attrs.id === undefined || attrs.id === null) attrs.id = hashHex(JSON.stringify(attrs), 10)
  return new Map(Object.entries(act.def.attrs).map(([n, a]) => [n, fromJS(attrs[n] ?? null, a.type)]))
}

export function outputVal(o) { return o ? fromJS(o.value, typeFromJSON(o.type)) : null }
function outputChange(name, prior, after, sensitive) {
  const before = outputVal(prior)
  const a = after && after.v !== null ? deepUnmark(after) : null
  if (!before && !a) return null
  const action = !before ? 'create' : !a ? 'delete' : equal(before, a) && !!prior.sensitive === !!sensitive ? 'no-op' : 'update'
  return { name, action, before, after: a, sensitive: !!(sensitive || prior?.sensitive) }
}
export const outputState = (v, sensitive) => ({ value: toJS(v), type: typeJSON(v.t), ...(sensitive ? { sensitive: true } : {}) })
const part = (v, k) => (v?.v instanceof Map ? v.v.get(k) : Array.isArray(v?.v) ? v.v[k] : undefined)
/** Does a validation rule look at anything but variables? */
export const beyondVars = rule => traversals([...rule.body.attrs.values()].map(a => a.expr)).some(t => t.root !== 'var')
