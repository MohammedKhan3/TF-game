// Normalises the provider registry and defines the built-in `terraform_data` resource.
import { parseExpr } from './parser.js'
import { evalType } from './eval.js'
import { nul, unknown } from './types.js'

export const BUILTIN = 'terraform.io/builtin/terraform'
const HOST = 'registry.terraform.io'

const typeCache = new Map()
export function parseType(spec) {
  if (typeof spec !== 'string') return spec ?? 'dynamic'
  if (!typeCache.has(spec)) typeCache.set(spec, evalType(parseExpr(spec, '<schema>')))
  return typeCache.get(spec)
}

export function fullSource(source) {
  const parts = source.toLowerCase().split('/')
  if (parts.length === 1) return `${HOST}/hashicorp/${parts[0]}`
  return parts.length === 2 ? `${HOST}/${parts.join('/')}` : parts.join('/')
}
export const shortSource = full => (full.startsWith(`${HOST}/`) ? full.slice(HOST.length + 1) : full)

const attrs = raw => {
  const out = {}
  for (const [k, a] of Object.entries(raw ?? {})) out[k] = { ...a, type: parseType(a.type) }
  return out
}
function resourceDef(type, d) {
  const a = attrs(d.attrs)
  a.id ??= { type: 'string', computed: true }
  return { ...d, type, attrs: a }
}

const terraformData = {
  type: 'terraform_data',
  attrs: {
    id: { type: 'string', computed: true, readOnly: true },
    input: { type: 'dynamic' },
    output: { type: 'dynamic', computed: true, recomputeOn: ['input'] },
    triggers_replace: { type: 'dynamic', forceNew: true, quiet: true },
  },
  hidden: 1, // an internal attribute that shows up only when attributes are counted
  virtual: true, // exists only in state: never drifts and has no cloud object
  uuid: true,
  duration: 0,
  compute: a => ({ output: a.input ?? null }),
  planModify(after) { if (after.get('output').known) return; const i = after.get('input'); after.set('output', i.v === null ? nul() : unknown(i.t)) },
}
const builtin = { source: BUILTIN, builtin: true, versions: [], configSchema: {}, resources: { terraform_data: terraformData }, dataSources: {} }

/** registry (see ARCHITECTURE.md) -> {get(fullSource)} with parsed attribute types. */
export function normalizeRegistry(registry = {}) {
  const map = new Map([[BUILTIN, builtin]])
  for (const [name, p] of Object.entries(registry)) {
    const source = fullSource(name)
    const versions = [...new Set([...(p.versions ?? []), ...(p.version ? [p.version] : [])])]
    map.set(source, {
      source,
      versions: versions.length ? versions : ['1.0.0'],
      configSchema: attrs(p.configSchema),
      resources: Object.fromEntries(Object.entries(p.resources ?? {}).map(([t, d]) => [t, resourceDef(t, d)])),
      dataSources: Object.fromEntries(Object.entries(p.dataSources ?? {}).map(([t, d]) => [t, resourceDef(t, d)])),
    })
  }
  return map
}

