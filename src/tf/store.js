// The simulated outside world: Cloud (what really exists) and Backend (remote state with a lock). Plus state helpers.
import { fail } from './diag.js'
import { parseExpr } from './parser.js'

export const clone = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)))

/** Deterministic hex digest (cyrb-style mixing, not cryptographic). */
export function hashHex(text, len = 8) {
  let out = ''
  for (let round = 0; out.length < len; round++) {
    let a = 0xdeadbeef ^ (round * 0x9e3779b1)
    let b = 0x41c6ce57 ^ (round * 0x85ebca6b)
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      a = Math.imul(a ^ c, 2654435761)
      b = Math.imul(b ^ c, 1597334677)
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
    out += (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0')
  }
  return out.slice(0, len)
}
export const uuid = text => { const h = hashHex(text, 32); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` }

export class Cloud {
  constructor(seed = 'slate') { this.seedText = seed; this.counter = 0; this.objects = new Map() }
  nextId(prefix, address) { return `${prefix}-${hashHex(`${this.seedText}/${address}/${++this.counter}`)}` }
  nextUuid(address) { return uuid(`${this.seedText}/${address}/${++this.counter}`) }
  create(type, attrs, { id, provider = '', address = type, idPrefix = 'obj', config = {} } = {}) {
    const oid = id ?? this.nextId(idPrefix, address)
    this.objects.set(oid, { id: oid, type, provider, config: clone(config), attrs: { ...clone(attrs), id: oid } })
    return oid
  }
  /** A pre-existing object that no workspace manages. Returns its id. */
  seed(type, attrs = {}, id = undefined) { return this.create(type, attrs, { id, address: `seed/${type}` }) }
  get(id) { return this.objects.get(id) }
  has(id) { return this.objects.has(id) }
  list(type) { return [...this.objects.values()].filter(o => !type || o.type === type) }
  find(type, pred = () => true) { return this.list(type).find(o => pred(o.attrs, o)) }
  update(id, attrs) { const o = this.get(id); if (o) o.attrs = { ...clone(attrs), id } }
  /** Out-of-band change (drift). */
  mutate(id, patch) {
    const o = this.get(id)
    if (!o) throw new Error(`no cloud object ${id}`)
    Object.assign(o.attrs, clone(patch))
    return o
  }
  remove(id) { return this.objects.delete(id) }
  serialize() { return { seed: this.seedText, counter: this.counter, objects: clone([...this.objects.values()]) } }
  static restore(d) {
    const c = new Cloud(d.seed)
    c.counter = d.counter
    for (const o of clone(d.objects)) c.objects.set(o.id, o)
    return c
  }
}

export class Backend {
  /** lock: {ID, Path, Operation, Who, Version, Created, Info} or null. A `transient` lock is not serialised. */
  constructor({ type = 's3', path = '', state = null, lock = null } = {}) { Object.assign(this, { type, path, state, lock }) }
  serialize() { return clone({ type: this.type, path: this.path, state: this.state, lock: this.lock?.transient ? null : this.lock }) }
  static restore(d) { return new Backend(clone(d)) }
}
/** Key under which a backend configuration is found in the shared `backends` Map. */
export function backendKey(type, cfg = {}) {
  if (type === 's3') return `s3://${cfg.bucket}/${cfg.key}`
  if (type === 'http') return `http:${cfg.address ?? ''}`
  return `local:${cfg.path ?? 'terraform.tfstate'}`
}

// --- addresses -----------------------------------------------------------------------------------------------
export const keyText = k => (k === undefined || k === null ? '' : typeof k === 'number' ? `[${k}]` : `[${JSON.stringify(k)}]`)
export const instAddr = r => `${r.module ? `${r.module}.` : ''}${r.mode === 'data' ? 'data.' : ''}${r.type}.${r.name}${keyText(r.key)}`
/** Removes all instance keys: module.a["x"].t.n[0] -> module.a.t.n */
export const configAddr = a => a.replace(/\[(?:\d+|"(?:[^"\\]|\\.)*")\]/g, '')

/** Parses a resource or module address. Returns {module, mode, type, name, key} (type undefined for modules). */
export function parseAddress(text, what = 'target') {
  const bad = d => fail(`Invalid ${what} "${text}"`, d)
  let e
  try { e = parseExpr(text, '<address>') } catch { return bad('Expected an attribute access or an index operator.') }
  if (e.k !== 'trav') return bad('Expected an attribute access or an index operator.')
  const parts = [e.root]
  const keys = []
  for (const s of e.steps) { if (s.name !== undefined) parts.push(s.name); else keys[parts.length - 1] = s.idx }
  let i = 0
  let module = ''
  while (parts[i] === 'module') {
    if (!parts[i + 1]) return bad('Prefix "module." must be followed by a module name.')
    module += `${module ? '.' : ''}module.${parts[i + 1]}${keyText(keys[i + 1])}`
    i += 2
  }
  if (i === parts.length) return { module, moduleOnly: true }
  let mode = 'managed'
  if (parts[i] === 'data') { mode = 'data'; i++ }
  if (parts.length - i < 2) return bad('Resource specification must include a resource type and name.')
  if (parts.length - i > 2) return bad('Unexpected extra operators after address.')
  return { module, mode, type: parts[i], name: parts[i + 1], key: keys[i + 1] }
}
/** Does the address pattern (resource/module, with or without key) cover the instance address? */
export function covers(pattern, addr) {
  return addr === pattern || addr.startsWith(`${pattern}[`) || (/(^|\.)module\.[^.]+$/.test(configAddr(pattern)) && addr.startsWith(`${pattern}.`))
}

// --- state ----------------------------------------------------------------------------------------------------
export const emptyState = lineage => ({ version: 4, terraform_version: '1.17.3', serial: 0, lineage, outputs: {}, resources: [] })

const depth = m => (m ? m.split(/\.?module\./).length - 1 : 0)
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
export function compareInst(a, b) {
  return depth(a.module) - depth(b.module) || cmp(a.module ?? '', b.module ?? '') || cmp(a.mode, b.mode) || cmp(a.type, b.type) || cmp(a.name, b.name) ||
    (typeof a.key === typeof b.key ? cmp(a.key ?? 0, b.key ?? 0) : typeof a.key === 'string' ? 1 : -1)
}

/** State file -> Map address -> flat instance {address,module,mode,type,name,key,provider,attrs,sens,deps,tainted}. */
export function instancesOf(state) {
  const out = new Map()
  for (const r of state?.resources ?? []) {
    for (const i of r.instances) {
      const inst = { module: r.module ?? '', mode: r.mode, type: r.type, name: r.name, key: i.index_key, provider: r.provider, attrs: clone(i.attributes), sens: i.sensitive_attributes ?? [], deps: i.dependencies ?? [], tainted: i.status === 'tainted', cbd: !!i.create_before_destroy }
      inst.address = instAddr(inst)
      out.set(inst.address, inst)
    }
  }
  return out
}
/** Inverse of instancesOf. */
export function resourcesFrom(insts) {
  const out = []
  for (const i of [...insts.values()].sort(compareInst)) {
    let r = out.at(-1)
    if (!r || (r.module ?? '') !== i.module || r.mode !== i.mode || r.type !== i.type || r.name !== i.name) {
      r = { ...(i.module ? { module: i.module } : {}), mode: i.mode, type: i.type, name: i.name, provider: i.provider, instances: [] }
      out.push(r)
    }
    r.instances.push({
      ...(i.key !== undefined ? { index_key: i.key } : {}), ...(i.tainted ? { status: 'tainted' } : {}), schema_version: 0, attributes: clone(i.attrs),
      sensitive_attributes: i.sens ?? [], ...(i.deps?.length ? { dependencies: i.deps } : {}), ...(i.cbd ? { create_before_destroy: true } : {}),
    })
  }
  return out
}
