// Normalises the provider registry and defines the built-in `terraform_data` resource.
import { parseExpr } from './parser.js'
import { evalType } from './eval.js'
import { fail } from './diag.js'
import { nul, object, unknown } from './types.js'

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

const LABEL = /^[\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?$/u
/** Why a namespace or type is not acceptable, or null. */
function badPart(s, namespace) {
  if (s.includes('.')) return 'dots are not allowed'
  if (s.includes('--')) return 'cannot use multiple consecutive dashes'
  if (LABEL.test(namespace ? s.replace(/(?<=.)_(?=.)/g, '-') : s)) return null
  return namespace ? 'must contain only letters, digits, dashes, and underscores, and may not use leading or trailing dashes or underscores' : 'must contain only letters, digits, and dashes, and may not use leading or trailing dashes'
}
/** Whether a name can be a provider's local name: null, or the reason why not. */
export const badLocalName = s => (badPart(s) ? `${s} is an invalid provider local name: ${badPart(s)}` : s !== s.toLowerCase() ? `Provider names must be normalized. Replace "${s}" with "${s.toLowerCase()}" to fix this error.` : null)
/** Reads a provider source address, with the messages of the CLI (terraform-registry-address). */
export function parseSource(text, range) {
  const parts = text.split('/')
  const q = JSON.stringify
  if (parts.length > 3 || parts.includes('')) fail('Invalid provider source string', 'The "source" attribute must be in the format "[hostname/][namespace/]name"', range)
  const [type, namespace, host] = parts.reverse()
  const t = badPart(type)
  if (t) fail('Invalid provider type', `Invalid provider type ${q(type)} in source ${q(text)}: ${t}"`, range)
  const n = namespace !== undefined && badPart(namespace, true)
  if (n) fail('Invalid provider namespace', `Invalid provider namespace "" in source ${q(text)}: ${n}"`, range)
  const odd = host && /[^\p{L}\p{N}.:-]/u.exec(host)
  if (odd) fail('Invalid provider source hostname', `Invalid provider source hostname namespace "" in source ${q(text)}: idna: disallowed rune U+${odd[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}"`, range)
  const full = fullSource(text)
  const name = type.toLowerCase()
  if (namespace !== undefined && name.startsWith('terraform-')) {
    const own = name.slice('terraform-provider-'.length)
    if (name.startsWith('terraform-provider-') && own && !badPart(own)) fail('Invalid provider type', `Provider source ${q(shortSource(full))} has a type with the prefix "terraform-provider-", which isn't valid. Although that prefix is often used in the names of version control repositories for Terraform providers, provider source strings should not include it.\n\nDid you mean ${q(shortSource(full).slice(0, -name.length) + own)}?`, range)
    fail('Invalid provider type', `Provider source ${q(full)} has a type with the prefix "terraform-", which isn't allowed because it would be redundant to name a Terraform provider with that prefix. If you are the author of this provider, rename it to not include the prefix.`, range)
  }
  return full
}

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
    output: { type: 'dynamic', computed: true, readOnly: true, recomputeOn: ['input'] },
    triggers_replace: { type: 'dynamic', forceNew: true, quiet: true },
  },
  // Present in the value of the whole object, but not in the plan of the resource itself.
  extra: { store: parseType('object({ input = any, output = any, replace = bool, sensitive = bool, sensitive_output = any, version = any })') },
  virtual: true, // exists only in state: never drifts and has no cloud object
  uuid: true,
  duration: 0,
  compute: a => ({ output: a.input ?? null }),
  planModify(after) { if (after.get('output').known) return; const i = after.get('input'); after.set('output', i.v === null ? nul() : unknown(i.t)) },
}
const builtin = { source: BUILTIN, builtin: true, versions: [], configSchema: {}, resources: { terraform_data: terraformData }, dataSources: {} }

/** The value that a reference to a whole resource gives. vals: Map or entries by attribute name; without them everything is unknown. */
export function wholeObject(def, vals = Object.entries(def?.attrs ?? {}).map(([n, a]) => [n, unknown(a.type)])) {
  return Object.assign(object([...vals, ...Object.entries(def?.extra ?? {}).map(([n, t]) => [n, nul(t)])]), { resource: true })
}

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

