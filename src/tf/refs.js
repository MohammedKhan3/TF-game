// Interprets reference traversals (var.x, local.y, module.m.out, data.t.n.attr, type.name[key].attr, ...).
import { didYouMean, err } from './diag.js'

const INVALID = 'Invalid reference'
/**
 * Returns {kind, name?, type?, mode?, key?, used, error?}. `used` = number of steps that belong to the reference.
 * `key` is the static instance key when the traversal has one.
 */
export function parseRef(t) {
  const s = t.steps
  const nameAt = i => s[i]?.name
  const bad = detail => ({ kind: 'invalid', used: 0, error: err(INVALID, detail, t.range) })
  switch (t.root) {
    case 'var': case 'local': case 'module': {
      if (nameAt(0) === undefined) return bad(`The "${t.root}" object cannot be accessed directly. Instead, access one of its attributes.`)
      return { kind: t.root, name: nameAt(0), used: 1, key: s[1]?.idx }
    }
    case 'each': case 'count': case 'path': case 'terraform':
      if (nameAt(0) === undefined) return bad(`The "${t.root}" object cannot be accessed directly. Instead, access one of its attributes.`)
      return { kind: t.root, name: nameAt(0), used: 1 }
    case 'self': return { kind: 'self', used: 0 }
    case 'data':
      if (nameAt(0) === undefined || nameAt(1) === undefined) return bad('The "data" object must be followed by two attribute names: the data source type and the resource name.')
      return { kind: 'resource', mode: 'data', type: nameAt(0), name: nameAt(1), used: 2, key: s[2]?.idx }
    case 'resource':
      if (nameAt(0) === undefined || nameAt(1) === undefined) return bad('The "resource" object must be followed by two attribute names: the resource type and the resource name.')
      return { kind: 'resource', mode: 'managed', type: nameAt(0), name: nameAt(1), used: 2, key: s[2]?.idx }
    default:
      if (nameAt(0) === undefined) return bad('A reference to a resource type must be followed by at least one attribute access, specifying the resource name.')
      return { kind: 'resource', mode: 'managed', type: t.root, name: nameAt(0), used: 1, key: s[1]?.idx }
  }
}
export const resKey = r => `${r.mode === 'data' ? 'data.' : ''}${r.type}.${r.name}`

const PATH = ['cwd', 'module', 'root']
/** Static check of one reference against the module configuration. ctx: {each, count, self}. Returns a diag or null. */
export function checkRef(t, mod, ctx, attrsOf) {
  const r = parseRef(t)
  if (r.error) return r.error
  const where = mod.addr || 'the root module'
  switch (r.kind) {
    case 'var':
      if (mod.variables.has(r.name)) return null
      return err('Reference to undeclared input variable', `An input variable with the name "${r.name}" has not been declared.${didYouMean(r.name, mod.variables.keys()) || ` This variable can be declared with a variable "${r.name}" {} block.`}`, t.range)
    case 'local':
      return mod.locals.has(r.name) ? null : err('Reference to undeclared local value', `A local value with the name "${r.name}" has not been declared.${didYouMean(r.name, mod.locals.keys())}`, t.range)
    case 'module': {
      const call = mod.calls.get(r.name)
      if (!call) return err('Reference to undeclared module', `No module call named "${r.name}" is declared in ${where}.${didYouMean(r.name, mod.calls.keys())}`, t.range)
      return null
    }
    case 'each':
      if (!ctx.each && r.name === 'value') return err('each.value cannot be used in this context', 'A reference to "each.value" has been used in a context in which it is unavailable, such as when the configuration no longer contains the value in its "for_each" expression. Remove this reference to each.value in your configuration to work around this error.', t.range)
      if (!ctx.each) return err('Reference to "each" in context without for_each', 'The "each" object can be used only in "module" or "resource" blocks, and only when the "for_each" argument is set.', t.range)
      return ['key', 'value'].includes(r.name) ? null : err('Invalid "each" attribute', `The "each" object does not have an attribute named "${r.name}". The supported attributes are each.key and each.value, the current key and value pair of the "for_each" attribute set.`, t.range)
    case 'count':
      if (!ctx.count) return err('Reference to "count" in non-counted context', 'The "count" object can only be used in "module", "resource", and "data" blocks, and only when the "count" argument is set.', t.range)
      return r.name === 'index' ? null : err('Invalid "count" attribute', `The "count" object does not have an attribute named "${r.name}". The only supported attribute is count.index, which is the index of each instance of a resource block that has the "count" argument set.`, t.range)
    case 'path':
      return PATH.includes(r.name) ? null : err('Invalid "path" attribute', `The "path" object does not have an attribute named "${r.name}".${didYouMean(r.name, PATH)}`, t.range)
    case 'terraform':
      return r.name === 'workspace' ? null : err('Invalid "terraform" attribute', `The "terraform" object does not have an attribute named "${r.name}". The only supported attributes are terraform.workspace, the name of the currently-selected workspace, and terraform.applying, a boolean which is true only during apply.`, t.range)
    case 'self':
      return ctx.self ? null : err('Invalid "self" reference', 'The "self" object is not available in this context. This object can be used only in resource provisioner, connection, and postcondition blocks.', t.range)
    default: {
      const res = mod.resources.get(resKey(r))
      if (!res) {
        const other = r.mode === 'managed' && mod.resources.has(`data.${r.type}.${r.name}`) ? `\n\nDid you mean the data resource data.${r.type}.${r.name}?` : ''
        return err('Reference to undeclared resource', `A ${r.mode} resource "${r.type}" "${r.name}" has not been declared in ${where}.${other}`, t.range)
      }
      const s = t.steps[r.used]
      if (!s) return null
      if (r.key !== undefined && !res.count && !res.forEach) return err('Unexpected resource instance key', `Because ${resKey(r)} does not have "count" or "for_each" set, references to it must not include an index key. Remove the bracketed index to refer to the single instance of this resource.`, t.range)
      if ((res.count || res.forEach) && s.name !== undefined) return missingKey(resKey(r), res, t)
      const a = s.name !== undefined ? s : t.steps[r.used + 1]
      const attrs = attrsOf?.(res)
      if (attrs && a?.name !== undefined && !(a.name in attrs) && (s.name !== undefined || res.count || res.forEach)) {
        return err('Unsupported attribute', `This object has no argument, nested block, or exported attribute named "${a.name}".${didYouMean(a.name, Object.keys(attrs))}`, a.range)
      }
      return null
    }
  }
}
function missingKey(addr, res, t) {
  const by = res.count ? 'count' : 'for_each'
  const ex = res.count ? 'count.index' : 'each.key'
  return err('Missing resource instance key', `Because ${addr} has "${by}" set, its attributes must be accessed on specific instances.\n\nFor example, to correlate with indices of a referring resource, use:\n    ${addr}[${ex}]`, t.range)
}
