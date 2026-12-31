// Executes a plan: walks the action graph in waves, talks to the cloud, resolves unknown values and updates state.
import { collect, fail, TfError } from './diag.js'
import { Evaluator } from './evaluator.js'
import { providerSource } from './config.js'
import { resourceClosure, waves } from './graph.js'
import { wholeObject } from './provider.js'
import { compareInst, configAddr, hashHex } from './store.js'
import { checkBlocks, outputState, planInstance, providerRef, readData, sensPaths, sourceOf, valsOf } from './plan.js'
import { deepUnmark, fromJS, object, toJS, tuple, unknown } from './types.js'

const VERBS = { create: ['Creating...', 'Creation complete after'], update: ['Modifying...', 'Modifications complete after'], delete: ['Destroying...', 'Destruction complete after'], read: ['Reading...', 'Read complete after'] }

/**
 * o: {root, graph, registry, cloud, vars, prior: Map addr->inst, actions:[{address, action, cbd, importing, ...}], priorOutputs, keepOutputs:Set|null, out}
 * Returns {insts, outputs, steps, diags, counts}.
 */
export function applyPlan(o) {
  const { registry, cloud, graph, out } = o
  const insts = new Map(o.prior)
  const diags = []
  const steps = []
  const counts = { import: 0, add: 0, change: 0, destroy: 0 }
  const defFor = i => registry.get(sourceOf(i.provider))?.[i.mode === 'data' ? 'dataSources' : 'resources'][i.type]

  const ev = new Evaluator({ root: o.root, registry, vars: o.vars, resourceValue: (mi, res) => {
    const def = ev.defOf(res)
    const list = ev.expand(mi, res).map(({ key }) => {
      const i = insts.get(address(mi, res, key))
      const v = wholeObject(def, i ? valsOf(def, i) : undefined)
      return [key, v]
    })
    return res.count ? tuple(list.map(x => x[1])) : res.forEach ? object(list) : list[0][1]
  } })

  // Objects adopted by import blocks join the state first; a planned update then works on them.
  for (const a of o.actions) {
    if (!a.importing || insts.has(a.address)) continue
    const res = graph.nodes.get(configAddr(a.address)).item
    const def = ev.defOf(res)
    const attrs = def.virtual ? { id: a.importing } : cloud.get(a.importing)?.attrs ?? { id: a.importing }
    const i = { module: a.module, mode: 'managed', type: a.type, name: a.name, key: a.key, address: a.address, provider: providerRef(providerSource(res.mod, res.provider.name)), attrs: Object.fromEntries(Object.keys(def.attrs).map(n => [n, attrs[n] ?? null])), sens: [], deps: [] }
    insts.set(a.address, i)
    o.prior.set(a.address, i)
    counts.import++
    out(`${a.address}: Importing... [id=${a.importing}]`)
    out(`${a.address}: Import complete [id=${a.importing}]`)
  }

  // --- operation graph
  const closures = new Map()
  const closure = id => { if (!closures.has(id)) closures.set(id, graph.nodes.has(id) ? resourceClosure(graph, id) : new Set()); return closures.get(id) }
  const ops = new Map()
  for (const a of o.actions) {
    if (a.action === 'no-op') continue
    if (a.action !== 'delete') ops.set(`apply ${a.address}`, { id: `apply ${a.address}`, a, verb: a.action === 'replace' ? 'create' : a.action, phase: 'apply' })
    if (a.action === 'delete' || a.action === 'replace') ops.set(`destroy ${a.address}`, { id: `destroy ${a.address}`, a, verb: 'delete', phase: 'destroy', deposed: a.action === 'replace' && a.cbd })
  }
  const deps = new Map([...ops.keys()].map(k => [k, new Set()]))
  const list = [...ops.values()]
  for (const op of list) {
    const cfg = configAddr(op.a.address)
    for (const other of list) {
      const ocfg = configAddr(other.a.address)
      if (op.phase === 'apply' && other.phase === 'apply' && closure(cfg).has(ocfg)) deps.get(op.id).add(other.id)
      if (op.phase === 'destroy') {
        const uses = (o.prior.get(other.a.address)?.deps ?? []).includes(cfg)
        if (uses && other.phase === 'destroy') deps.get(op.id).add(other.id)
        if (op.deposed && other.phase === 'apply' && closure(ocfg).has(cfg)) deps.get(op.id).add(other.id)
      }
    }
    if (op.phase === 'apply' && ops.has(`destroy ${op.a.address}`) && !op.a.cbd) deps.get(op.id).add(`destroy ${op.a.address}`)
    if (op.deposed) deps.get(op.id).add(`apply ${op.a.address}`)
  }
  const level = waves(deps)

  // --- execution
  const failed = new Set()
  const reps = new Map()
  ev.onError = e => diags.push(...e.diags)
  for (const mi of ev.instances()) for (const res of mi.mod.resources.values()) reps.set(mi.prefix + res.key, { mi, res })
  const order = list.sort((a, b) => level.get(a.id) - level.get(b.id) || compareInst(a.a, b.a) || (a.phase === 'destroy' ? -1 : 1))
  for (let w = 0; w <= Math.max(-1, ...level.values()); w++) {
    const finish = []
    for (const op of order.filter(x => level.get(x.id) === w)) {
      if ([...deps.get(op.id)].some(d => failed.has(d))) { failed.add(op.id); continue }
      const before = o.prior.get(op.a.address)
      const name = op.deposed ? `${op.a.address} (deposed object ${hashHex(before.attrs.id + op.a.address)})` : op.a.address
      const start = () => out(`${name}: ${VERBS[op.verb][0]}${op.verb === 'update' || op.verb === 'delete' ? ` [id=${(op.verb === 'delete' ? before : insts.get(op.a.address)).attrs.id}]` : ''}`)
      try {
        ev.invalidate()
        const r = op.phase === 'destroy' ? destroy(op, before, start) : run(op, before, start)
        finish.push(() => out(`${op.a.address}: ${VERBS[op.verb][1]} ${r.duration}s${op.verb === 'delete' ? '' : ` [id=${r.id}]`}`))
        steps.push({
          address: op.a.address, type: op.a.type, name: op.a.name, key: op.a.key, module: op.a.module, action: op.verb, replace: op.a.action === 'replace', id: r.id, attrs: r.attrs, wave: w, duration: r.duration,
          deps: [...new Set([...deps.get(op.id)].map(d => ops.get(d).a.address))].filter(x => x !== op.a.address),
        })
        if (r.after?.length) { diags.push(...r.after); failed.add(op.id) }
      } catch (e) {
        if (!(e instanceof TfError)) throw e
        failed.add(op.id)
        diags.push(...e.diags)
      }
    }
    finish.forEach(f => f())
  }

  function destroy(op, inst, start) {
    const def = defFor(inst)
    start()
    const why = def?.failDestroyWhen?.(inst.attrs, cloud)
    if (why) providerError(op, why, 'deleting')
    if (!def?.virtual) cloud.remove(inst.attrs.id)
    if (!op.deposed) insts.delete(op.a.address)
    counts.destroy++
    return { id: inst.attrs.id, attrs: inst.attrs, duration: def?.duration ?? 1 }
  }

  function run(op, before, start) {
    const a = op.a
    const base = a.key === undefined ? a.address : a.address.slice(0, a.address.lastIndexOf('['))
    const { mi, res } = reps.get(base)
    const def = ev.defOf(res)
    const rep = ev.expand(mi, res).find(x => x.key === a.key)?.rep ?? fail('Provider produced inconsistent final plan', `The instance ${a.address} is no longer part of the configuration.`, res.block.hdrRange)
    const pre = ev.conditions('Resource precondition failed', res.lifecycle.preconditions, mi, rep, null)
    if (pre.length) throw new TfError(pre)
    const conf = ev.config(mi, res, rep)
    const inst = { module: a.module, mode: res.mode, type: a.type, name: a.name, key: a.key, address: a.address, provider: providerRef(providerSource(res.mod, res.provider.name)), deps: [...closure(res.addr)], cbd: a.cbd }
    if (op.verb === 'read') {
      start()
      const vals = readData(cloud, { ...a, res, def }, conf)
      insts.set(a.address, { ...inst, attrs: toJS(object(vals)), sens: sensPaths(vals) })
      return { id: vals.get('id').v, attrs: toJS(object(vals)), duration: 0 }
    }
    const updating = op.verb === 'update'
    // Same decision as during planning, now with known values. `ignore_changes` also applies to a replacement.
    const { after } = planInstance(def, before ? valsOf(def, before) : null, conf, { ignore: res.lifecycle.ignore, replace: a.action === 'replace' })
    start()
    const attrs = toJS(object(after))
    const config = ev.providerConfig(mi, res)
    const why = def.failWhen?.(attrs, cloud, { address: a.address, prior: updating ? before.attrs : null, config })
    if (why) providerError(op, why, updating ? 'updating' : 'creating', res)
    const id = updating ? before.attrs.id : def.uuid ? cloud.nextUuid(a.address) : def.makeId?.(attrs, cloud) ?? cloud.nextId(def.idPrefix ?? a.type, a.address)
    attrs.id = id
    const open = [...after].filter(([n, v]) => n !== 'id' && !v.known).map(x => x[0])
    const made = def.compute?.(attrs, { id, address: a.address, name: a.name, key: a.key, type: a.type, prior: updating ? before.attrs : null, cloud, config, hash: (n = 8, salt = '') => hashHex(`${id}/${salt}`, n) }) ?? {}
    for (const n of open) attrs[n] = toJS(fromJS(made[n] ?? null, def.attrs[n].type))
    if (!def.virtual) {
      if (updating) cloud.update(id, attrs)
      else cloud.create(a.type, attrs, { id, provider: providerSource(res.mod, res.provider.name), config })
    }
    const vals = new Map([...after].map(([n, v]) => [n, v.known && n !== 'id' ? v : fromJS(attrs[n] ?? null, def.attrs[n].type)]))
    insts.set(a.address, { ...inst, attrs, sens: sensPaths(vals) })
    if (updating) counts.change++
    else counts.add++
    const self = wholeObject(def, valsOf(def, insts.get(a.address)))
    return { id, attrs, duration: def.duration ?? 1, after: ev.conditions('Resource postcondition failed', res.lifecycle.postconditions, mi, rep, self) }
  }
  function providerError(op, why, verb, res = graph.nodes.get(configAddr(op.a.address))?.item) {
    const w = typeof why === 'string' ? { summary: why } : why
    fail(w.summary ?? `${verb} ${op.a.address}`, w.detail ?? '', res?.block.hdrRange, { address: op.a.address, ...(res ? { context: `resource "${res.type}" "${res.name}"` } : {}) })
  }

  // Conditions of objects without changes are looked at once more, now that every value is known.
  ev.invalidate()
  for (const a of o.actions) {
    const own = a.action === 'no-op' && a.mode === 'managed' && reps.get(a.key === undefined ? a.address : a.address.slice(0, a.address.lastIndexOf('[')))
    if (!own || !insts.has(a.address)) continue
    collect(diags, () => {
      const def = ev.defOf(own.res)
      const rep = ev.expand(own.mi, own.res).find(x => x.key === a.key)?.rep ?? {}
      diags.push(...ev.conditions('Resource precondition failed', own.res.lifecycle.preconditions, own.mi, rep, null))
      diags.push(...ev.conditions('Resource postcondition failed', own.res.lifecycle.postconditions, own.mi, rep, wholeObject(def, valsOf(def, insts.get(a.address)))))
    })
  }

  for (const i of insts.values()) if (graph.nodes.has(configAddr(i.address))) i.deps = [...closure(configAddr(i.address))]
  ev.invalidate()
  if (!o.targeted) diags.push(...checkBlocks(ev).filter(d => !/known after apply$/.test(d.summary)))
  return { insts, steps, diags, counts, outputs: finalOutputs(o, ev) }
}

function finalOutputs(o, ev) {
  const out = {}
  for (const x of o.outputs) {
    if (x.action === 'delete') continue
    const def = o.root.outputs.get(x.name)
    const v = def?.expr ? collect([], () => ev.output(ev.rootInst, x.name)) : null
    if (v && v.v !== null && isKnown(v)) out[x.name] = outputState(deepUnmark(v), def.sensitive)
    else if (o.priorOutputs[x.name] && !(v && v.v === null)) out[x.name] = o.priorOutputs[x.name]
  }
  for (const [n, p] of Object.entries(o.priorOutputs)) if (!(n in out) && !o.outputs.some(x => x.name === n)) out[n] = p
  return Object.fromEntries(Object.entries(out).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
}
const isKnown = v => v.known && (Array.isArray(v.v) ? v.v.every(isKnown) : v.v instanceof Map ? [...v.v.values()].every(isKnown) : true)
const address = (mi, res, key) => `${mi.prefix}${res.key}${key === undefined ? '' : typeof key === 'number' ? `[${key}]` : `[${JSON.stringify(key)}]`}`
