// Static dependency graph over the configuration: resources, variables, locals, outputs and module calls.
import { traversals } from './eval.js'
import { parseRef, resKey } from './refs.js'
import { findProviderBlock } from './config.js'

const exprsOf = (attrs, blocks = []) => [...[...attrs.values()].map(a => a.expr), ...blocks.flatMap(b => exprsOf(b.body.attrs, b.body.blocks))]
const callNode = c => `${c.parentPrefix}module.${c.name} (expand)`

/** Returns {nodes: Map id -> {id, kind, mod, item}, deps: Map id -> Set id}. */
export function buildGraph(root) {
  const nodes = new Map()
  const deps = new Map()
  const add = (id, kind, mod, item) => { nodes.set(id, { id, kind, mod, item }); deps.set(id, new Set()) }
  for (const m of root.walk()) {
    for (const v of m.variables.values()) add(`${m.prefix}var.${v.name}`, 'var', m, v)
    for (const [n, l] of m.locals) add(`${m.prefix}local.${n}`, 'local', m, l)
    for (const o of m.outputs.values()) add(`${m.prefix}output.${o.name}`, 'output', m, o)
    for (const r of m.resources.values()) add(r.addr, r.mode === 'data' ? 'data' : 'resource', m, r)
    for (const c of m.calls.values()) { c.parentPrefix = m.prefix; add(callNode(c), 'module', m, c) }
  }
  const idsFor = (t, m, whole = false) => {
    const r = parseRef(t)
    if (r.kind === 'var' || r.kind === 'local') return [`${m.prefix}${r.kind}.${r.name}`]
    if (r.kind === 'resource') return [m.prefix + resKey(r)]
    if (r.kind !== 'module') return []
    const child = m.calls.get(r.name)?.child
    if (!child) return []
    const out = t.steps[1]?.name ?? t.steps[2]?.name
    if (whole) return [...child.walk()].flatMap(c => [...c.resources.values()].map(x => x.addr))
    if (out && child.outputs.has(out)) return [`${child.prefix}output.${out}`]
    return [...[...child.outputs.keys()].map(o => `${child.prefix}output.${o}`), callNode(m.calls.get(r.name))]
  }
  const link = (id, exprs, m, dependsOn = []) => {
    const set = deps.get(id)
    for (const t of traversals(exprs)) for (const d of idsFor(t, m)) if (nodes.has(d)) set.add(d)
    for (const t of dependsOn) for (const d of idsFor(t, m, true)) if (nodes.has(d)) set.add(d)
  }
  for (const m of root.walk()) {
    for (const v of m.variables.values()) {
      const id = `${m.prefix}var.${v.name}`
      if (m.call) { link(id, m.call.args.get(v.name)?.expr, m.parent); deps.get(id).add(callNode(m.call)) }
    }
    for (const [n, l] of m.locals) link(`${m.prefix}local.${n}`, l.expr, m)
    for (const o of m.outputs.values()) {
      link(`${m.prefix}output.${o.name}`, [o.expr], m, o.dependsOn)
      if (m.call) deps.get(`${m.prefix}output.${o.name}`).add(callNode(m.call))
    }
    for (const c of m.calls.values()) {
      link(callNode(c), [c.count?.expr, c.forEach?.expr], m, c.dependsOn)
      if (m.call) deps.get(callNode(c)).add(callNode(m.call))
    }
    for (const r of m.resources.values()) {
      const lc = r.lifecycle
      link(r.addr, [...exprsOf(r.args, r.blocks), r.count?.expr, r.forEach?.expr, ...lc.triggeredBy, ...exprsOf(new Map(), [...lc.preconditions, ...lc.postconditions])], m, r.dependsOn)
      deps.get(r.addr).delete(r.addr)
      if (m.call) deps.get(r.addr).add(callNode(m.call))
      const pb = findProviderBlock(m, r.provider.name, r.provider.alias)
      if (pb) for (const t of traversals(exprsOf(pb.p.attrs))) for (const d of idsFor(t, pb.mod)) if (nodes.has(d)) deps.get(r.addr).add(d)
    }
  }
  return { nodes, deps }
}

/** Strongly connected components with more than one node, or a self edge. In the order of the references, starting with the shortest name. */
export function findCycles({ nodes, deps }) {
  let n = 0
  const idx = new Map()
  const low = new Map()
  const stack = []
  const on = new Set()
  const out = []
  const visit = v => {
    idx.set(v, n); low.set(v, n++); stack.push(v); on.add(v)
    for (const w of deps.get(v)) {
      if (!idx.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))) } else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)))
    }
    if (low.get(v) !== idx.get(v)) return
    const comp = []
    let w
    do { w = stack.pop(); on.delete(w); comp.push(w) } while (w !== v)
    if (comp.length > 1 || deps.get(v).has(v)) out.push(ordered(comp.reverse()))
  }
  function ordered(ids) {
    if (!nodes) return ids
    const names = ids.map(id => nodeLabel(nodes.get(id)))
    const first = names.indexOf([...names].sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0])
    return [...ids.slice(first), ...ids.slice(0, first)]
  }
  for (const v of deps.keys()) if (!idx.has(v)) visit(v)
  return out
}
export const nodeLabel = ({ id, kind }) => (kind === 'resource' || kind === 'data' || kind === 'module' ? id : `${id} (expand)`)

const isRes = n => n.kind === 'resource' || n.kind === 'data'
/** Resources reachable from id without passing through another resource. */
export function resourceDeps(graph, id) {
  const out = new Set()
  const seen = new Set()
  const go = v => {
    for (const w of graph.deps.get(v) ?? []) {
      if (seen.has(w)) continue
      seen.add(w)
      if (isRes(graph.nodes.get(w))) out.add(w)
      else go(w)
    }
  }
  go(id)
  out.delete(id)
  return out
}
/** All resources id depends on, transitively. */
export function resourceClosure(graph, id) {
  const seen = new Set()
  const go = v => { for (const w of graph.deps.get(v) ?? []) if (!seen.has(w)) { seen.add(w); go(w) } }
  go(id)
  return new Set([...seen].filter(v => isRes(graph.nodes.get(v)) && v !== id).sort())
}

/** Longest-path levels for a Map id -> Set(dep ids). Nodes on a cycle get appended at the end. */
export function waves(deps) {
  const level = new Map()
  const left = new Set(deps.keys())
  for (let w = 0; left.size; w++) {
    const ready = [...left].filter(id => [...deps.get(id)].every(d => !left.has(d)))
    const batch = ready.length ? ready : [...left].slice(0, 1)
    for (const id of batch) level.set(id, w)
    for (const id of batch) left.delete(id)
  }
  return level
}

/** Data for the visual map: module expansion nodes are folded away. Edge from -> to means "from depends on to". */
export function uiGraph(graph) {
  const visible = n => n.kind !== 'module'
  const nodes = [...graph.nodes.values()].filter(visible).map(n => ({
    id: n.id, kind: n.kind, module: n.mod.addr, name: n.item.name ?? n.id.split('.').at(-1), ...(isRes(n) ? { type: n.item.type } : {}),
    file: n.item.block?.range.file ?? n.item.range?.file, line: n.item.block?.range.start.line ?? n.item.range?.start.line,
  }))
  const edges = []
  for (const n of nodes) {
    const seen = new Set()
    const go = v => {
      for (const w of graph.deps.get(v)) {
        if (seen.has(w)) continue
        seen.add(w)
        if (visible(graph.nodes.get(w))) edges.push({ from: n.id, to: w })
        else go(w)
      }
    }
    go(n.id)
  }
  return { nodes, edges }
}
