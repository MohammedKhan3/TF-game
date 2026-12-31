// Addresses of modules and resources, with the rules and the wording of internal/addrs of Terraform.
import { err, fail } from './diag.js'

export const keyText = k => (k === undefined || k === null ? '' : typeof k === 'number' ? `[${k}]` : `[${JSON.stringify(k)}]`)
export const instAddr = r => `${r.module ? `${r.module}.` : ''}${r.mode === 'data' ? 'data.' : ''}${r.type}.${r.name}${keyText(r.key)}`

const STATIC = 'A single static variable reference is required: only attribute access and indexing with constant keys. No calculations, function calls, template expressions, etc are allowed here.'
export const notStatic = range => err('Invalid expression', STATIC, range)

const RESERVED = ['count', 'each', 'local', 'module', 'path', 'self', 'terraform', 'var', 'template', 'lazy', 'arg']
/** The parts of a traversal with their positions: the root and each step. */
export function partsOf(t) {
  const { file, start } = t.range
  const end = { ...start, col: start.col + t.root.length, off: start.off + t.root.length }
  return [{ name: t.root, range: { file, start, end } }, ...t.steps]
}
/** The position of a traversal from its part i on. */
export const restRange = (t, parts, i) => ({ file: t.range.file, start: parts[i].range.start, end: t.range.end })

/**
 * Reads a traversal as the address of a module or a resource (with or without instance key).
 * Returns {module, moduleOnly?, callKey?, mode, type, name, key, address}. Throws the error of the CLI.
 */
export function targetOf(t) {
  const parts = partsOf(t)
  const no = (detail, range, summary = 'Invalid address') => fail(summary, detail, range)
  const rest = i => restRange(t, parts, i)
  let i = 0
  let module = ''
  let callKey
  while (i < parts.length) {
    if (parts[i].name === undefined) no('Module address prefix must be followed by dot and then a name.', parts[i].range, 'Invalid address operator')
    if (parts[i].name !== 'module') break
    if (parts[i + 1]?.name === undefined) no('Prefix "module." must be followed by a module name.', (parts[i + 1] ?? parts[i]).range, 'Invalid address operator')
    module += `${module ? '.' : ''}module.${parts[i + 1].name}`
    i += 2
    callKey = parts[i]?.idx
    if (callKey !== undefined) { module += keyText(callKey); i++ }
  }
  if (i === parts.length) return { module, moduleOnly: true, callKey, address: module }
  const word = parts[i].name
  if (RESERVED.includes(word)) no(`The keyword "${word}" is reserved and cannot be used to target a resource address. If you are targeting a resource type that uses a reserved keyword, please prefix your address with "resource.".`, rest(i))
  const mode = word === 'data' ? 'data' : 'managed'
  if (['data', 'resource', 'ephemeral', 'list'].includes(word)) i++
  if (parts.length - i < 2) no('Resource specification must include a resource type and name.', parts.length > i ? rest(i) : t.range)
  const [type, name, key, more] = parts.slice(i)
  if (type.name === undefined) no(mode === 'data' ? 'A data source name is required.' : 'A resource type name is required.', type.range)
  if (name.name === undefined) no('A resource name is required.', name.range)
  if (more) no('Unexpected extra operators after address.', more.range)
  if (key && key.idx === undefined) no('Resource instance key must be given in square brackets.', key.range)
  const out = { module, mode, type: type.name, name: name.name, key: key?.idx }
  return { ...out, address: instAddr(out) }
}
