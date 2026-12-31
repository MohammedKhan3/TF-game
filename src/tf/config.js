// Turns parsed files into a module tree and reports structural errors (the ones `terraform init` also reports).
import { at, collect, didYouMean, err, fail, warn } from './diag.js'
import { evalExpr, evalType, NO_REFS, travText } from './eval.js'
import { parseHCL } from './parser.js'
import { parseConstraint, satisfies } from './versions.js'
import { convert, ConvError, toJS } from './types.js'
import { BUILTIN, fullSource } from './provider.js'

export const TF_VERSION = '1.17.3'
export const BACKENDS = {
  local: { path: false, workspace_dir: false },
  http: Object.fromEntries(['address', 'lock_address', 'unlock_address', 'update_method', 'lock_method', 'unlock_method', 'username', 'password', 'skip_cert_verification', 'retry_max'].map(k => [k, false])),
  s3: { bucket: true, key: true, region: true, use_lockfile: false, encrypt: false, profile: false, dynamodb_table: false, workspace_key_prefix: false, acl: false, kms_key_id: false },
}
const TOP = { terraform: 0, provider: 1, resource: 2, data: 2, variable: 1, output: 1, locals: 0, module: 1, moved: 0, import: 0, check: 1, removed: 0 }
const LABELS = { 1: ['name'], 2: ['type', 'name'] }
const META = ['count', 'for_each', 'depends_on', 'provider']
const NAME = /^[\p{L}_][\p{L}\p{N}_-]*$/u

/** Checks attributes/blocks of a body against {attrs:{name: required}, blocks:[...]}. */
function schema(b, attrs, blocks, diags) {
  for (const [n, a] of b.body.attrs) if (!(n in attrs)) diags.push(err('Unsupported argument', `An argument named "${n}" is not expected here.${didYouMean(n, Object.keys(attrs))}`, a.nameRange))
  for (const [n, req] of Object.entries(attrs)) if (req && !b.body.attrs.has(n)) diags.push(missing(n, b))
  for (const c of b.body.blocks) if (!blocks.includes(c.type)) diags.push(unsupportedBlock(c, attrs, blocks))
}
export const missing = (n, b) => err('Missing required argument', `The argument "${n}" is required, but no definition was found.`, b.openRange)
export const unsupportedBlock = (c, attrs, blocks = []) => err('Unsupported block type', `Blocks of type "${c.type}" are not expected here.${c.type in attrs ? ` Did you mean to define argument "${c.type}"? If so, use the equals sign to assign it a value.` : didYouMean(c.type, blocks)}`, c.typeRange)

function literal(a, type, diags) {
  return collect(diags, () => {
    const v = evalExpr(a.expr, NO_REFS)
    try { return toJS(convert(v, type)) } catch (e) {
      if (!(e instanceof ConvError)) throw e
      return fail('Unsuitable value type', `Unsuitable value: ${e.message.replace(/, but have.*/, '')}`, a.expr.range)
    }
  })
}

/** Parses all files once. sources: Map file -> {text, ast, diags} as plain object. */
export function parseFiles(files) {
  const out = {}
  for (const f of Object.keys(files).sort()) if (f.endsWith('.tf') || f.endsWith('.tfvars')) out[f] = parseHCL(files[f], f)
  return out
}
export const filesIn = (sources, dir) => Object.keys(sources).filter(f => f.endsWith('.tf') && (dir ? f.startsWith(`${dir}/`) && !f.slice(dir.length + 1).includes('/') : !f.includes('/')))

export function joinPath(base, rel) {
  const out = base ? base.split('/') : []
  for (const p of rel.split('/')) {
    if (p === '' || p === '.') continue
    if (p === '..') { if (!out.length) return null; out.pop() } else out.push(p)
  }
  return out.join('/')
}

export class Module {
  constructor(path, dir, parent = null, call = null) {
    Object.assign(this, { path, dir, parent, call, addr: path.map(p => `module.${p}`).join('.'), variables: new Map(), locals: new Map(), outputs: new Map(), resources: new Map(), calls: new Map(), providers: [], required: new Map(), backend: null, moved: [], imports: [], checks: [], triggersInit: false })
  }
  get prefix() { return this.addr ? `${this.addr}.` : '' }
  *walk() { yield this; for (const c of this.calls.values()) if (c.child) yield* c.child.walk() }
}

/**
 * Loads the root module and all children.
 * installed: null = resolve freely (init) or a map callKey -> source written by init.
 */
export function loadConfig(sources, installed = null) {
  const diags = []
  const root = new Module([], '')
  loadModule(root, sources, installed, diags)
  return { root, diags, rootDiags: root.ownDiags }
}

function loadModule(mod, sources, installed, diags) {
  let ok = true
  for (const f of filesIn(sources, mod.dir)) {
    const src = sources[f]
    if (src.diags.some(d => d.severity === 'error')) ok = false
    diags.push(...src.diags)
    for (const a of src.ast.attrs.values()) diags.push(err('Unsupported argument', `An argument named "${a.name}" is not expected here.`, a.nameRange))
    for (const b of src.ast.blocks) block(mod, b, diags)
  }
  mod.syntaxOk = ok
  mod.ownDiags = [...diags]
  for (const c of mod.calls.values()) loadChild(mod, c, sources, installed, diags)
}

function loadChild(mod, c, sources, installed, diags) {
  if (c.source === undefined) return
  const key = [...mod.path, c.name].join('.')
  c.key = key
  if (!/^\.\.?\//.test(c.source)) {
    if (installed) diags.push(notInstalled(c))
    else diags.push(err('Failed to download module', `Could not download module "${c.name}" (${c.block.range.file}:${c.block.range.start.line}) source code from "${c.source}": only local module paths ("./..." or "../...") are reachable from this environment.`, c.block.hdrRange))
    return
  }
  if (installed && !(key in installed)) { diags.push(notInstalled(c)); return }
  if (installed && installed[key] !== c.source) {
    diags.push(err('Module source has changed', 'The source address was changed since this module was installed. Run "terraform init" to install all modules required by this configuration.', c.sourceRange))
    return
  }
  const dir = joinPath(mod.dir, c.source)
  if (dir === null || !filesIn(sources, dir).length) {
    diags.push(err('Unreadable module directory', `Unable to evaluate directory symlink: lstat ${dir ?? c.source}: no such file or directory`))
    return
  }
  if (mod.path.length > 12) return
  c.dir = dir
  c.child = new Module([...mod.path, c.name], dir, mod, c)
  loadModule(c.child, sources, installed, diags)
  if (!c.child.syntaxOk) return
  // Argument names are part of the module's interface, so they are checked while loading.
  for (const [n, a] of c.args) if (!c.child.variables.has(n)) diags.push(err('Unsupported argument', `An argument named "${n}" is not expected here.${didYouMean(n, c.child.variables.keys())}`, a.nameRange))
  for (const v of c.child.variables.values()) if (v.required && !c.args.has(v.name)) c.missing = [...(c.missing ?? []), v.name]
}
const notInstalled = c => err('Module not installed', 'This module is not yet installed. Run "terraform init" to install all modules required by this configuration.', c.block.hdrRange)

function checkLabels(b, n, diags) {
  const names = LABELS[n] ?? []
  if (b.labels.length > n) {
    diags.push(err(`Extraneous label for ${b.type}`, n ? `Only ${n} labels (${names.join(', ')}) are expected for ${b.type} blocks.` : `No labels are expected for ${b.type} blocks.`, b.labelRanges[n]))
    return false
  }
  if (b.labels.length < n) {
    diags.push(err(`Missing ${names[b.labels.length]} for ${b.type}`, `All ${b.type} blocks must have ${n} labels (${names.join(', ')}).`, b.openRange))
    return false
  }
  return true
}
const badName = (what, range) => err(`Invalid ${what} name`, 'A name must start with a letter or underscore and may contain only letters, digits, underscores, and dashes.', range)

function block(mod, b, diags) {
  if (!(b.type in TOP)) { diags.push(unsupportedBlock(b, {}, Object.keys(TOP))); return }
  if (!checkLabels(b, TOP[b.type], diags)) return
  BLOCKS[b.type](mod, b, diags)
}

const BLOCKS = {
  terraform(mod, b, diags) {
    schema(b, { required_version: false, experiments: false }, ['required_providers', 'backend', 'cloud', 'provider_meta'], diags)
    const rv = b.body.attrs.get('required_version')
    if (rv) {
      const text = literal(rv, 'string', diags)
      const c = text && parseConstraint(text)
      if (text && !c) diags.push(err('Invalid version constraint', `This string does not use correct version constraint syntax.`, rv.expr.range))
      else if (c && !satisfies(TF_VERSION, c)) diags.push(err('Unsupported Terraform Core version', `This configuration does not support Terraform version ${TF_VERSION}. To proceed, either choose another supported Terraform version or update this version constraint. Version constraints are normally set for good reason, so updating the constraint may lead to other errors or unexpected behavior.`, rv.expr.range, { fatal: true }))
    }
    for (const c of b.body.blocks) {
      if (c.type === 'required_providers') requiredProviders(mod, c, diags)
      if (c.type === 'cloud') diags.push(err('Unsupported block type', 'HCP Terraform is not reachable from this environment. Use a "backend" block instead.', c.typeRange))
      if (c.type === 'backend') {
        if (c.labels.length !== 1) { checkLabels(c, 1, diags); continue }
        if (mod.backend) diags.push(err('Duplicate backend configuration', `A module may have only one backend configuration. The backend was previously configured at ${at(mod.backend.block.hdrRange)}.`, c.hdrRange))
        else mod.backend = { type: c.labels[0], block: c }
      }
    }
  },
  provider(mod, b, diags) {
    const alias = b.body.attrs.get('alias')
    const p = { name: b.labels[0], alias: alias ? literal(alias, 'string', diags) : null, block: b, attrs: new Map([...b.body.attrs].filter(([k]) => k !== 'alias' && k !== 'version')) }
    const old = mod.providers.find(o => o.name === p.name && o.alias === p.alias)
    if (old) {
      diags.push(p.alias
        ? err('Duplicate provider configuration', `A provider configuration for "${p.name}" with alias "${p.alias}" was already given at ${at(old.block.hdrRange)}. Each configuration for the same provider must have a distinct alias.`, b.hdrRange)
        : err('Duplicate provider configuration', `A default (non-aliased) provider configuration for "${p.name}" was already given at ${at(old.block.hdrRange)}. If multiple configurations are required, set the "alias" argument for alternative configurations.`, b.hdrRange))
    } else mod.providers.push(p)
  },
  resource: (mod, b, diags) => resource(mod, b, 'managed', diags),
  data: (mod, b, diags) => resource(mod, b, 'data', diags),
  variable(mod, b, diags) {
    const [name] = b.labels
    if (!NAME.test(name)) diags.push(badName('variable', b.labelRanges[0]))
    if (['source', 'version', 'providers', 'count', 'for_each', 'lifecycle', 'depends_on', 'locals'].includes(name)) diags.push(err('Invalid variable name', `The variable name "${name}" is reserved due to its special meaning inside module blocks.`, b.labelRanges[0]))
    schema(b, { type: false, default: false, description: false, sensitive: false, nullable: false, ephemeral: false }, ['validation'], diags)
    const old = mod.variables.get(name)
    if (old) { diags.push(err('Duplicate variable declaration', `A variable named "${name}" was already declared at ${at(old.block.hdrRange)}. Variable names must be unique within a module.`, b.hdrRange)); return }
    const A = n => b.body.attrs.get(n)
    const v = { name, block: b, type: 'dynamic', required: !A('default'), default: null, sensitive: false, validations: [] }
    if (A('type')) v.type = collect(diags, () => evalType(A('type').expr), 'dynamic')
    if (A('description')) v.description = literal(A('description'), 'string', diags)
    if (A('sensitive')) v.sensitive = literal(A('sensitive'), 'bool', diags)
    v.nullable = A('nullable') ? literal(A('nullable'), 'bool', diags) : true
    if (A('default')) {
      collect(diags, () => {
        const d = evalExpr(A('default').expr, NO_REFS)
        try { v.default = convert(d, v.type) } catch (e) {
          if (!(e instanceof ConvError)) throw e
          fail('Invalid default value for variable', `This default value is not compatible with the variable's type constraint: ${e.full}.`, A('default').expr.range)
        }
      })
    }
    for (const c of b.body.blocks) if (c.type === 'validation') { schema(c, { condition: true, error_message: true }, [], diags); if (c.body.attrs.size === 2) v.validations.push(c) }
    mod.variables.set(name, v)
  },
  output(mod, b, diags) {
    const [name] = b.labels
    if (!NAME.test(name)) diags.push(badName('output', b.labelRanges[0]))
    schema(b, { value: true, description: false, sensitive: false, depends_on: false, ephemeral: false }, ['precondition'], diags)
    const old = mod.outputs.get(name)
    if (old) { diags.push(err('Duplicate output definition', `An output named "${name}" was already defined at ${at(old.block.hdrRange)}. Output names must be unique within a module.`, b.hdrRange)); return }
    const A = n => b.body.attrs.get(n)
    mod.outputs.set(name, { name, block: b, expr: A('value')?.expr, sensitive: A('sensitive') ? literal(A('sensitive'), 'bool', diags) : false, description: A('description') ? literal(A('description'), 'string', diags) : undefined, dependsOn: dependsOn(b, diags) })
  },
  locals(mod, b, diags) {
    for (const c of b.body.blocks) diags.push(err(`Unexpected "${c.type}" block`, 'Blocks are not allowed here.', c.typeRange))
    for (const [name, a] of b.body.attrs) {
      const old = mod.locals.get(name)
      if (old) diags.push(err('Duplicate local value definition', `A local value named "${name}" was already defined at ${at(old.range)}. Local value names must be unique within a module.`, a.nameRange))
      else mod.locals.set(name, a)
    }
  },
  module(mod, b, diags) {
    const [name] = b.labels
    if (!NAME.test(name)) diags.push(badName('module instance', b.labelRanges[0]))
    const old = mod.calls.get(name)
    if (old) { diags.push(err('Duplicate module call', `A module call named "${name}" was already defined at ${at(old.block.hdrRange)}. Module calls must have unique names within a module.`, b.hdrRange)); return }
    const A = n => b.body.attrs.get(n)
    const c = { name, block: b, args: new Map([...b.body.attrs].filter(([k]) => !['source', 'version', 'count', 'for_each', 'depends_on', 'providers'].includes(k))) }
    for (const x of b.body.blocks) diags.push(unsupportedBlock(x, {}))
    if (!A('source')) diags.push({ ...missing('source', b), phase: 'modules' })
    else {
      c.source = literal(A('source'), 'string', diags)
      c.sourceRange = A('source').expr.range
    }
    repetition(c, b, diags, 'modules')
    c.dependsOn = dependsOn(b, diags)
    c.providers = new Map()
    if (A('providers')?.expr.k === 'object') for (const { key, value } of A('providers').expr.items) c.providers.set(key.k === 'trav' ? travText(key.root, key.steps) : key.v, value)
    mod.calls.set(name, c)
  },
  moved(mod, b, diags) {
    schema(b, { from: true, to: true }, [], diags)
    const f = b.body.attrs.get('from')?.expr
    const t = b.body.attrs.get('to')?.expr
    if (f?.k === 'trav' && t?.k === 'trav') mod.moved.push({ from: travText(f.root, f.steps), to: travText(t.root, t.steps), block: b })
    else if (f && t) diags.push(err('Invalid expression', 'A single static variable reference is required: only attribute access and indexing with constant keys. No calculations, function calls, template expressions, etc are allowed here.', (f.k === 'trav' ? t : f).range))
  },
  import(mod, b, diags) {
    schema(b, { to: true, id: true, provider: false, for_each: false }, [], diags)
    if (mod.parent) { diags.push(err('Invalid import configuration', 'An import block was detected in a child module. Import blocks are only allowed in the root module.', b.hdrRange)); return }
    const to = b.body.attrs.get('to')?.expr
    if (to && to.k !== 'trav') diags.push(err('Invalid expression', 'A single static variable reference is required.', to.range))
    else if (to && b.body.attrs.has('id')) mod.imports.push({ to: travText(to.root, to.steps), id: b.body.attrs.get('id').expr, block: b })
  },
  check(mod, b, diags) {
    const asserts = b.body.blocks.filter(c => c.type === 'assert')
    if (!asserts.length) diags.push(err('Zero assert blocks', 'Check blocks must have at least one assert block.', b.hdrRange))
    for (const c of asserts) schema(c, { condition: true, error_message: true }, [], diags)
    mod.checks.push({ name: b.labels[0], block: b, asserts: asserts.filter(c => c.body.attrs.size === 2) })
  },
  removed: (mod, b, diags) => diags.push(err('Unsupported block type', 'The "removed" block is not available in this environment. Use "terraform state rm" to stop managing an object without destroying it.', b.typeRange)),
}

function requiredProviders(mod, c, diags) {
  for (const [name, a] of c.body.attrs) {
    const v = collect(diags, () => evalExpr(a.expr, NO_REFS))
    if (!v) continue
    const js = toJS(v)
    const spec = typeof js === 'string' ? { version: js } : js
    if (typeof spec !== 'object' || spec === null || Array.isArray(spec)) { diags.push(err('Invalid required_providers object', 'required_providers entries must be strings or objects.', a.expr.range)); continue }
    for (const k of Object.keys(spec)) if (!['source', 'version', 'configuration_aliases'].includes(k)) diags.push(err('Invalid required_providers object', 'required_providers objects can only contain "version", "source" and "configuration_aliases" attributes. To configure a provider, use a "provider" block.', a.expr.range))
    if (spec.source !== undefined && !/^([\w.-]+\/){0,2}[\w-]+$/.test(spec.source)) { diags.push(err('Invalid provider source string', 'The "source" attribute must be in the format "[hostname/][namespace/]name"', a.expr.range)); continue }
    if (spec.version !== undefined && !parseConstraint(String(spec.version))) { diags.push(err('Invalid version constraint', 'This string does not use correct version constraint syntax.', a.expr.range)); continue }
    mod.required.set(name, { source: fullSource(spec.source ?? name), version: spec.version, range: a.range })
  }
}

function repetition(o, b, diags, what) {
  const c = b.body.attrs.get('count')
  const f = b.body.attrs.get('for_each')
  if (c && f) diags.push(err('Invalid combination of "count" and "for_each"', `The "count" and "for_each" meta-arguments are mutually-exclusive, only one should be used to be explicit about the number of ${what} to be created.`, [c, f].sort((x, y) => y.range.start.off - x.range.start.off)[0].nameRange))
  o.count = c
  o.forEach = f
}
function dependsOn(b, diags) {
  const a = b.body.attrs.get('depends_on')
  if (!a) return []
  if (a.expr.k !== 'tuple') { diags.push(err('Invalid expression', 'A static list expression is required.', a.expr.range)); return [] }
  const out = []
  for (const i of a.expr.items) {
    if (i.k === 'trav') out.push(i)
    else if (i.k === 'lit' && typeof i.v === 'string') diags.push(warn('Quoted references are deprecated', 'In this context, references are expected literally rather than in quotes. Terraform 0.11 and earlier required quotes, but quoted references are now deprecated and will be removed in a future version of Terraform. Remove the quotes surrounding this reference to silence this warning.', i.range))
    else diags.push(err('Invalid expression', 'A single static variable reference is required: only attribute access and indexing with constant keys. No calculations, function calls, template expressions, etc are allowed here.', i.range))
  }
  return out
}

function resource(mod, b, mode, diags) {
  const [type, name] = b.labels
  const word = mode === 'data' ? 'data' : 'resource'
  if (!NAME.test(name)) diags.push(badName(word, b.labelRanges[1]))
  if (!NAME.test(type)) diags.push(badName(word, b.labelRanges[0]))
  const key = `${mode === 'data' ? 'data.' : ''}${type}.${name}`
  const old = mod.resources.get(key)
  if (old) {
    diags.push(err(`Duplicate ${word} "${type}" configuration`, `A ${type} ${mode === 'data' ? 'data resource' : 'resource'} named "${name}" was already declared at ${at(old.block.hdrRange)}. Resource names must be unique per type in each module.`, b.hdrRange))
    return
  }
  const r = { mode, type, name, key, mod, addr: mod.prefix + key, block: b, lifecycle: { preconditions: [], postconditions: [], ignore: [], triggeredBy: [] } }
  r.args = new Map([...b.body.attrs].filter(([k]) => !META.includes(k)))
  r.blocks = b.body.blocks.filter(c => c.type !== 'lifecycle')
  repetition(r, b, diags, 'resources')
  r.dependsOn = dependsOn(b, diags)
  const p = b.body.attrs.get('provider')?.expr
  r.provider = { name: type.split('_')[0], alias: null }
  if (p?.k === 'trav') { r.provider = { name: p.root, alias: p.steps[0]?.name ?? null }; r.providerRange = p.range } else if (p) diags.push(err('Invalid provider configuration reference', 'The provider argument requires a provider type name, optionally followed by a period and then a configuration alias.', p.range))
  for (const l of b.body.blocks.filter(c => c.type === 'lifecycle')) lifecycle(r, l, diags)
  mod.resources.set(key, r)
}
function lifecycle(r, l, diags) {
  schema(l, { prevent_destroy: false, create_before_destroy: false, ignore_changes: false, replace_triggered_by: false }, ['precondition', 'postcondition'], diags)
  const A = n => l.body.attrs.get(n)
  const lc = r.lifecycle
  if (A('prevent_destroy')) lc.preventDestroy = literal(A('prevent_destroy'), 'bool', diags)
  if (A('create_before_destroy')) lc.cbd = literal(A('create_before_destroy'), 'bool', diags)
  const ig = A('ignore_changes')?.expr
  if (ig?.k === 'trav' && ig.root === 'all') lc.ignore = 'all'
  else if (ig?.k === 'tuple') {
    for (const i of ig.items) {
      if (i.k === 'trav') lc.ignore.push({ name: i.root, steps: i.steps, range: i.range })
      else diags.push(err('Invalid expression', 'A single static variable reference is required: only attribute access and indexing with constant keys. No calculations, function calls, template expressions, etc are allowed here.', i.range))
    }
  } else if (ig) diags.push(err('Invalid expression', 'A static list expression is required.', ig.range))
  const tr = A('replace_triggered_by')?.expr
  if (tr?.k === 'tuple') lc.triggeredBy = tr.items.filter(i => i.k === 'trav')
  for (const c of l.body.blocks) {
    if (c.type !== 'precondition' && c.type !== 'postcondition') continue
    schema(c, { condition: true, error_message: true }, [], diags)
    if (c.body.attrs.size === 2) lc[`${c.type}s`].push(c)
  }
}

// --- providers -------------------------------------------------------------------------------------------------
/** Full provider source used by a resource. */
export function providerSource(mod, name) {
  if (mod.required.has(name)) return mod.required.get(name).source
  return name === 'terraform' ? BUILTIN : fullSource(name)
}
/** source -> {source, constraints:[text], modules:[addr], implied} for the whole tree. */
export function requiredProvidersOf(root) {
  const out = new Map()
  const add = (source, mod, version) => {
    if (!out.has(source)) out.set(source, { source, constraints: [], modules: [] })
    const e = out.get(source)
    if (version && !e.constraints.includes(version)) e.constraints.push(String(version))
    if (!e.modules.includes(mod.addr)) e.modules.push(mod.addr)
  }
  for (const m of root.walk()) {
    for (const r of m.required.values()) add(r.source, m, r.version)
    for (const p of m.providers) add(providerSource(m, p.name), m)
    for (const r of m.resources.values()) add(providerSource(m, r.provider.name), m)
  }
  return new Map([...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)))
}
/** Finds the provider block that configures `name`(.alias) for a module, following `providers = {}` maps. */
export function findProviderBlock(mod, name, alias) {
  const own = mod.providers.find(p => p.name === name && p.alias === alias)
  if (own) return { mod, p: own }
  if (!mod.parent) return null
  const passed = mod.call.providers.get(alias ? `${name}.${alias}` : name)
  if (passed?.k === 'trav') return findProviderBlock(mod.parent, passed.root, passed.steps[0]?.name ?? null)
  return alias ? null : findProviderBlock(mod.parent, name, null)
}
