// Turns parsed files into a module tree and reports structural errors (the ones `terraform init` also reports).
import { at, collect, didYouMean, err, fail, TfError, warn } from './diag.js'
import { evalExpr, evalType, NO_REFS, traversals, travText } from './eval.js'
import { parseExpr, parseHCL } from './parser.js'
import { notHere, REAL_ARGUMENTS, REAL_BLOCKS } from './real.js'
import { parseConstraint, satisfies } from './versions.js'
import { checkRef, parseRef } from './refs.js'
import { convert, ConvError, isPrim, toJS, typeName, unknown } from './types.js'
import { badLocalName, BUILTIN, fullSource, parseSource } from './provider.js'
import { notStatic, targetOf } from './address.js'
import { configAddr } from './store.js'

export const TF_VERSION = '1.17.3'
/** Arguments of each backend: their type, with an exclamation mark when a value is required. */
export const BACKENDS = {
  local: { path: 'string', workspace_dir: 'string' },
  http: { ...Object.fromEntries(['address', 'lock_address', 'unlock_address', 'update_method', 'lock_method', 'unlock_method', 'username', 'password'].map(k => [k, 'string'])), skip_cert_verification: 'bool', retry_max: 'number' },
  s3: { bucket: 'string!', key: 'string!', region: 'string!', use_lockfile: 'bool', encrypt: 'bool', profile: 'string', dynamodb_table: 'string', workspace_key_prefix: 'string', acl: 'string', kms_key_id: 'string', skip_region_validation: 'bool' },
}
const TOP = { terraform: 0, provider: 1, resource: 2, data: 2, variable: 1, output: 1, locals: 0, module: 1, moved: 0, import: 0, check: 1 }
const LABELS = { 1: ['name'], 2: ['type', 'name'] }
const META = ['count', 'for_each', 'depends_on', 'provider']
const NAME = /^[\p{L}_][\p{L}\p{N}_-]*$/u

/** Checks attributes/blocks of a body against {attrs:{name: required}, blocks:[...]}. */
function schema(b, attrs, blocks, diags) {
  for (const [n, a] of b.body.attrs) if (!(n in attrs)) diags.push(unsupportedArg(n, a, Object.keys(attrs).filter(k => !b.body.attrs.has(k)), blocks, b.type))
  for (const [n, req] of Object.entries(attrs)) if (req && !b.body.attrs.has(n)) diags.push(missing(n, b))
  for (const c of b.body.blocks) if (!blocks.includes(c.type)) diags.push(unsupportedBlock(c, attrs, blocks, b.type))
}
export const unsupportedArg = (n, a, names, blocks = [], where = '') => (REAL_ARGUMENTS[where] ?? []).includes(n) ? notHere(`The argument "${n}" is real Terraform, but it`, '', a.nameRange) : err('Unsupported argument', `An argument named "${n}" is not expected here.${didYouMean(n, names) || (blocks.includes(n) ? ` Did you mean to define a block of type "${n}"?` : '')}`, a.nameRange)
const REMEDY = {
  removed: 'Use "terraform state rm" to stop managing an object without destroying it.',
  cloud: 'Use a "backend" block instead.',
  dynamic: 'Write the nested blocks out one by one.',
}
export const missing = (n, b) => err('Missing required argument', `The argument "${n}" is required, but no definition was found.`, b.openRange)
export const unsupportedBlock = (c, attrs, blocks = [], where = '') => (REAL_BLOCKS[where] ?? []).includes(c.type) ? notHere(`A block of type "${c.type}" is real Terraform, but it`, REMEDY[c.type], c.typeRange) : err('Unsupported block type', `Blocks of type "${c.type}" are not expected here.${c.type in attrs ? ` Did you mean to define argument "${c.type}"? If so, use the equals sign to assign it a value.` : didYouMean(c.type, blocks)}`, c.typeRange)

function literal(a, type, diags, bare = false) {
  return collect(diags, () => {
    let v
    try { v = evalExpr(a.expr, NO_REFS) } catch (e) {
      if (e instanceof TfError && e.diags.every(d => ['Variables not allowed', 'Function calls not allowed'].includes(d.summary)) && !bare) e.diags.push(err('Unsuitable value type', 'Unsuitable value: value must be known', a.expr.range))
      throw e
    }
    if (v.v === null && v.known) fail('Unsuitable value type', 'Unsuitable value: null value is not allowed', a.expr.range)
    try { return toJS(convert(v, type)) } catch (e) {
      if (!(e instanceof ConvError)) throw e
      return fail('Unsuitable value type', `Unsuitable value: ${v.v === null || !isPrim(v.t) || v.t === 'string' ? e.message.replace(/, but have.*/, '') : e.message}`, a.expr.range)
    }
  })
}

/** Terraform leaves hidden files and editors' backups alone. */
export const ignored = f => /(^|\/)([.~#][^/]*)$/.test(f)

/** Parses all files once. sources: Map file -> {text, ast, diags} as plain object. */
export function parseFiles(files) {
  const out = {}
  for (const f of Object.keys(files).sort()) if ((f.endsWith('.tf') || f.endsWith('.tfvars')) && !(f.endsWith('.tf') && ignored(f))) out[f] = parseHCL(files[f], f)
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
export function loadConfig(sources, installed = null, dir = '') {
  const diags = []
  const root = new Module([], dir)
  loadModule(root, sources, installed, diags)
  if (!diags.some(d => d.severity === 'error')) for (const m of root.walk()) if (m.parent) passedProviders(m, diags)
  return { root, diags, rootDiags: root.ownDiags }
}

function loadModule(mod, sources, installed, diags) {
  let ok = true
  for (const f of filesIn(sources, mod.dir)) {
    if (/(^|[/_])override\.tf$/.test(f)) { diags.push(notHere(`Real Terraform merges the override file ${f} into the other files, but that`, 'Change the block itself instead.')); continue }
    const src = sources[f]
    if (src.diags.some(d => d.severity === 'error')) ok = false
    diags.push(...src.diags)
    for (const a of src.ast.attrs.values()) diags.push(unsupportedArg(a.name, a, [], Object.keys(TOP)))
    for (const b of src.ast.blocks) block(mod, b, diags)
  }
  mod.syntaxOk = ok
  for (const c of mod.calls.values()) moduleSource(mod, c, diags)
  if (!diags.some(d => d.severity === 'error')) { const found = []; resolveRequired(mod, found); diags.push(...found.map(d => ({ ...d, phase: 'graph' }))) }
  else for (const [n, r] of mod.required) Object.assign(r, { source: fullSource(n), version: undefined })
  mod.ownDiags = [...diags]
  // Only init goes on to the modules of a root module that has errors of its own.
  if (installed && !mod.parent && diags.some(d => d.severity === 'error' && d.phase !== 'graph')) return
  for (const c of mod.calls.values()) if (NAME.test(c.name)) loadChild(mod, c, sources, installed, diags)
}

/** 'local', 'remote', or null when the address is not one that Terraform understands. */
const sourceKind = s => (/^\.\.?\//.test(s) ? 'local' : /::|:\/\/|^(github\.com|bitbucket\.org|gitlab\.com)\/|^git@|^\/|^([\w.-]+\.[\w-]+(:\d+)?\/)?[\w-]+\/[\w-]+\/[a-z0-9]+(\/\/.*)?$/.test(s) ? 'remote' : null)

function loadChild(mod, c, sources, installed, diags) {
  if (c.source === undefined) return
  const key = [...mod.path, c.name].join('.')
  c.key = key
  if (sourceKind(c.source) !== 'local') {
    if (installed) diags.push(notInstalled(c))
    else diags.push(notHere(`Downloading a module from "${c.source}" works in real Terraform, but it`, 'Only local module paths ("./..." or "../...") are available.', c.sourceRange))
    return
  }
  if (installed && !(key in installed)) { diags.push(notInstalled(c)); return }
  if (installed && installed[key] !== c.source) {
    diags.push(err('Module source has changed', 'The source address was changed since this module was installed. Run "terraform init" to install all modules required by this configuration.', c.sourceRange))
    return
  }
  const dir = joinPath(mod.dir, c.source)
  if (dir in sources) {
    c.unreadable = dir
    diags.push(err('Unreadable module directory', `The directory ${dir} could not be read for module "${c.name}" at ${c.block.range.file}:${c.block.range.start.line}.`))
    return
  }
  if (dir === null || !filesIn(sources, dir).length) {
    diags.push(err('Unreadable module directory', `Unable to evaluate directory symlink: lstat ${missingPart(sources, dir) ?? c.source}: no such file or directory`))
    if (!installed) diags.push(err('Unreadable module directory', `The directory  could not be read for module "${c.name}" at ${c.block.range.file}:${c.block.range.start.line}.`))
    c.unreadable = ''
    return
  }
  if (mod.path.length > 12) return
  c.dir = dir
  c.child = new Module([...mod.path, c.name], dir, mod, c)
  loadModule(c.child, sources, installed, diags)
  if (!c.child.syntaxOk) return
  // Argument names are part of the module's interface, so they are checked while loading.
  for (const [n, a] of c.args) if (!c.child.variables.has(n)) diags.push(err('Unsupported argument', `An argument named "${n}" is not expected here.${didYouMean(n, [...c.child.variables.keys()].filter(k => !c.args.has(k)))}`, a.nameRange))
  for (const b of c.blocks ?? []) diags.push(unsupportedBlock(b, Object.fromEntries([...c.child.variables.keys()].map(n => [n, 1]))))
  for (const v of c.child.variables.values()) if (v.required && !c.args.has(v.name)) c.missing = [...(c.missing ?? []), v.name]
}
/** The first directory on the way to `dir` that does not exist. */
const missingPart = (sources, dir) => dir?.split('/').map((_, i, all) => all.slice(0, i + 1).join('/')).find(p => !Object.keys(sources).some(f => f.startsWith(`${p}/`))) ?? dir
const notInstalled = c => err('Module not installed', 'This module is not yet installed. Run "terraform init" to install all modules required by this configuration.', c.block.hdrRange)

function checkLabels(b, n, diags, names = LABELS[n] ?? []) {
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
  if (b.type === 'required_providers') { diags.push(err('Invalid required_providers block', 'A "required_providers" block must be nested inside a "terraform" block.', b.typeRange)); return }
  if (!(b.type in TOP)) { diags.push(unsupportedBlock(b, {}, Object.keys(TOP))); return }
  if (!checkLabels(b, TOP[b.type], diags)) return
  BLOCKS[b.type](mod, b, diags)
}

const BLOCKS = {
  terraform(mod, b, diags) {
    schema(b, { required_version: false }, ['required_providers', 'backend'], diags)
    const rv = b.body.attrs.get('required_version')
    if (rv) {
      const text = literal(rv, 'string', diags, true)
      const c = text && parseConstraint(text)
      if (text && !c) diags.push(err('Invalid version constraint', `This string does not use correct version constraint syntax.`, rv.expr.range))
      else if (c && !satisfies(TF_VERSION, c)) diags.push(err('Unsupported Terraform Core version', `This configuration does not support Terraform version ${TF_VERSION}. To proceed, either choose another supported Terraform version or update this version constraint. Version constraints are normally set for good reason, so updating the constraint may lead to other errors or unexpected behavior.`, rv.expr.range, { fatal: true }))
    }
    for (const c of b.body.blocks) {
      if (c.type === 'required_providers') requiredProviders(mod, c, diags)
      if (c.type === 'backend') {
        if (c.labels.length !== 1) { checkLabels(c, 1, diags, ['type']); continue }
        if (mod.parent) diags.push(warn('Backend configuration ignored', 'Any selected backend applies to the entire configuration, so Terraform expects backend configurations only in the root module.\n\nThis is a warning rather than an error because it\'s sometimes convenient to temporarily call a root module as a child module for testing purposes, but this backend configuration block will have no effect.', c.hdrRange))
        if (mod.backend) diags.push(err("Duplicate 'backend' configuration block", `A module may have only one 'backend' configuration block. The backend was previously configured at ${at(mod.backend.block.hdrRange)}.`, c.hdrRange))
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
    schema(b, { type: false, default: false, description: false, sensitive: false, nullable: false }, ['validation'], diags)
    const old = mod.variables.get(name)
    if (old) { diags.push(err('Duplicate variable declaration', `A variable named "${name}" was already declared at ${at(old.block.hdrRange)}. Variable names must be unique within a module.`, b.hdrRange)); return }
    const A = n => b.body.attrs.get(n)
    const v = { name, block: b, type: 'dynamic', required: !A('default'), default: null, sensitive: false, validations: [] }
    if (A('type')) v.type = collect(diags, () => evalType(A('type').expr), 'dynamic')
    v.literal = !A('type') || typeof v.type === 'string' && v.type !== 'dynamic' // values given as text are not parsed as expressions
    if (A('description')) v.description = literal(A('description'), 'string', diags)
    if (A('sensitive')) v.sensitive = literal(A('sensitive'), 'bool', diags)
    v.nullable = A('nullable') ? literal(A('nullable'), 'bool', diags) : true
    if (A('default')) {
      collect(diags, () => {
        const d = evalExpr(A('default').expr, NO_REFS)
        if (d.v === null && d.known && v.nullable === false) fail('Invalid default value for variable', 'A null default value is not valid when nullable=false.', A('default').expr.range)
        try { v.default = convert(d, v.type) } catch (e) {
          if (!(e instanceof ConvError)) throw e
          fail('Invalid default value for variable', `This default value is not compatible with the variable's type constraint: ${e.full}.`, A('default').expr.range)
        }
      })
    }
    for (const c of b.body.blocks) if (c.type === 'validation') { if (checkRule(c, diags)) v.validations.push(c); selfCheck(name, c, diags) }
    mod.variables.set(name, v)
  },
  output(mod, b, diags) {
    const [name] = b.labels
    if (!NAME.test(name)) diags.push(badName('output', b.labelRanges[0]))
    schema(b, { value: true, description: false, sensitive: false, depends_on: false }, ['precondition'], diags)
    const preconditions = b.body.blocks.filter(c => c.type === 'precondition' && checkRule(c, diags))
    const old = mod.outputs.get(name)
    if (old) { diags.push(err('Duplicate output definition', `An output named "${name}" was already defined at ${at(old.block.hdrRange)}. Output names must be unique within a module.`, b.hdrRange)); return }
    const A = n => b.body.attrs.get(n)
    mod.outputs.set(name, { name, block: b, expr: A('value')?.expr, sensitive: A('sensitive') ? literal(A('sensitive'), 'bool', diags) : false, description: A('description') ? literal(A('description'), 'string', diags) : undefined, preconditions, dependsOn: dependsOn(b, diags) })
  },
  locals(mod, b, diags) {
    for (const c of b.body.blocks) diags.push(err(`Unexpected "${c.type}" block`, 'Blocks are not allowed here.', c.typeRange))
    for (const [name, a] of b.body.attrs) {
      if (!NAME.test(name)) diags.push(badName('local value', a.nameRange))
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
    for (const x of b.body.blocks) {
      if (['lifecycle', 'locals', 'provider'].includes(x.type)) diags.push(err('Reserved block type name in module block', `The block type name "${x.type}" is reserved for use by Terraform in a future version.`, x.typeRange))
      else c.blocks = [...(c.blocks ?? []), x]
    }
    if (A('ignore_nested_deprecations')) { diags.push(unsupportedArg('ignore_nested_deprecations', A('ignore_nested_deprecations'), [], [], 'module')); c.args.delete('ignore_nested_deprecations') }
    if (!A('source')) diags.push({ ...missing('source', b), phase: 'modules' })
    else {
      c.sourceExpr = A('source').expr
      c.sourceRange = c.sourceExpr.range
      c.version = A('version')
    }
    repetition(c, b, diags, 'resources')
    c.dependsOn = dependsOn(b, diags)
    c.providers = new Map()
    if (A('providers') && A('providers').expr.k !== 'object') diags.push(err('Invalid expression', 'A static map expression is required.', A('providers').expr.range))
    c.passed = new Map()
    if (A('providers')?.expr.k === 'object') {
      for (const { key, value } of A('providers').expr.items) {
        const [k, v] = [key, value].map(e => (e.k === 'lit' && typeof e.v === 'string' && !e.bare ? collect([], () => parseExpr(e.v)) ?? e : e.bare ? { k: 'trav', root: e.v, steps: [], range: e.range } : e))
        const bad = [k, v].find(e => e.k !== 'trav' || e.steps.length > 1 || (e.steps.length && e.steps[0].name === undefined))
        if (bad) { diags.push(err('Invalid provider configuration reference', 'The provider argument requires a provider type name, optionally followed by a period and then a configuration alias.', (bad === k ? key : value).range)); continue }
        const [ref, from] = [k, v].map(e => ({ name: e.root, alias: e.steps[0]?.name ?? null }))
        const name = travText(k.root, k.steps)
        c.providers.set(name, v)
        c.passed.set(name, { ref, from: { ...from, range: value.range }, at: key.range })
      }
    }
    mod.calls.set(name, c)
  },
  moved(mod, b, diags) {
    const n = diags.length
    schema(b, { from: true, to: true }, [], diags)
    const end = k => {
      const e = b.body.attrs.get(k)?.expr
      if (e && e.k !== 'trav') diags.push(notStatic(e.range))
      return e?.k === 'trav' ? collect(diags, () => targetOf(e)) : undefined
    }
    const [f, t] = [end('from'), end('to')]
    if (f && t && !f.moduleOnly !== !t.moduleOnly) diags.push(err('Invalid "moved" addresses', 'The "from" and "to" addresses must either both refer to resources or both refer to modules.', b.hdrRange))
    if (f && t && diags.length === n) mod.moved.push({ from: f.address, to: t.address, start: f, end: t, block: b })
  },
  import(mod, b, diags) {
    const n = diags.length
    schema(b, { to: true, id: false }, [], diags)
    if (diags.slice(n).some(d => d.summary === 'Not supported in this simulator')) return
    const A = k => b.body.attrs.get(k)
    const to = A('to')?.expr
    let target
    if (to) {
      // The key may be any expression, so only the rest is an address.
      const base = to.k === 'index' && to.e.k === 'trav' ? to.e : to
      const parsed = base.k === 'trav' ? collect(diags, () => targetOf(base)) : diags.push(notStatic(base.range)) && undefined
      if (parsed?.moduleOnly) diags.push(err('Invalid address', 'A resource instance address is required here. The module path must be followed by a resource instance specification.', to.range))
      if (!parsed || parsed.moduleOnly || parsed.mode !== 'managed') diags.push(err('Invalid import address', 'Only managed resources can be imported.', A('to').range))
      else target = parsed
    }
    if (!A('id')) diags.push(err('Invalid import block', "At least one of 'id' or 'identity' must be specified.", b.hdrRange, { context: '' }))
    if (!target || diags.length > n) return
    const config = configAddr(target.address)
    const old = mod.imports.find(i => i.to === target.address && !i.dynamic && to.k === 'trav')
    if (old) diags.push(err(`Duplicate import configuration for ${JSON.stringify(config)}`, `An import block for the resource ${JSON.stringify(config)} was already declared at ${at(old.block.hdrRange)}. A resource can have only one import block.`, to.range))
    else mod.imports.push({ to: target.address, target, config, dynamic: to.k === 'index' ? to.key : null, toExpr: to, id: A('id').expr, block: b })
  },
  check(mod, b, diags) {
    const asserts = b.body.blocks.filter(c => c.type === 'assert')
    schema(b, {}, ['assert'], diags)
    const good = asserts.filter(c => checkRule(c, diags))
    if (!good.length) diags.push(err('Zero assert blocks', 'Check blocks must have at least one assert block.', b.hdrRange))
    const [name] = b.labels
    if (!NAME.test(name)) diags.push(badName('check block', b.labelRanges[0]))
    const old = mod.checks.find(c => c.name === name)
    if (old) diags.push(err(`Duplicate check ${JSON.stringify(name)} configuration`, `A check block named ${JSON.stringify(name)} was already declared at ${at(old.block.hdrRange)}. Check blocks must be unique within each module.`, b.hdrRange))
    else mod.checks.push({ name, block: b, asserts: good })
  },
}

/** Checks a validation, precondition, postcondition or assert block. Returns whether it can be used. */
function checkRule(c, diags) {
  const n = diags.length
  schema(c, { condition: true, error_message: true }, [], diags)
  const e = c.body.attrs.get('condition')?.expr
  if (e && !traversals(e).length) diags.push(err(`Invalid ${c.type} expression`, 'The condition expression must refer to at least one object from elsewhere in the configuration, or else its result would not be checking anything.', e.range))
  return diags.length === n
}
function selfCheck(name, c, diags) {
  const e = c.body.attrs.get('condition')?.expr
  if (e && !traversals(e).some(t => t.root === 'var' && t.steps[0]?.name === name)) diags.push(err('Invalid variable validation condition', `The condition for variable "${name}" must refer to var.${name} in order to test incoming values.`, e.range))
}
/** A reference written in quotes: deprecated, but still understood. */
function quotedRef(i, diags) {
  diags.push(warn('Quoted references are deprecated', 'In this context, references are expected literally rather than in quotes. Terraform 0.11 and earlier required quotes, but quoted references are now deprecated and will be removed in a future version of Terraform. Remove the quotes surrounding this reference to silence this warning.', i.range))
  const e = collect([], () => parseExpr(i.v))
  if (e?.k === 'trav') return { ...e, range: i.range, quoted: true }
  const word = /^\s*[\p{L}_]/u.test(i.v)
  diags.push(err(word ? 'Invalid character' : 'Variable name required', word ? 'Expected an attribute access or an index operator.' : 'Must begin with a variable name.', i.range))
  return null
}

function requiredProviders(mod, c, diags) {
  if (c.labels.length) { diags.push(err('Extraneous label for required_providers', 'No labels are expected for required_providers blocks.', c.labelRanges[0])); return }
  if (mod.requiredBlock) { diags.push(err('Duplicate required providers configuration', `A module may have only one required providers configuration. The required providers were previously configured at ${at(mod.requiredBlock.hdrRange)}.`, c.hdrRange)); return }
  mod.requiredBlock = c
  if (c.body.blocks.length) { for (const x of c.body.blocks) diags.push(err(`Unexpected "${x.type}" block`, 'Blocks are not allowed here.', x.typeRange)); return }
  const wrong = (detail, range) => { diags.push(err('Invalid required_providers object', detail, range)) }
  for (const [name, a] of c.body.attrs) {
    const e = a.expr
    const bad = badLocalName(name)
    if (bad) { diags.push(err('Invalid provider local name', bad, e.range)); continue }
    const r = { name, range: a.range, block: c, aliases: [] }
    if (e.k === 'object') {
      for (const { key, value } of e.items) {
        if (!['source', 'version', 'configuration_aliases'].includes(key.v)) { wrong('required_providers objects can only contain "version", "source" and "configuration_aliases" attributes. To configure a provider, use a "provider" block.', key.range); break }
        r[key.v] = value
      }
    } else {
      // The short form of old versions: only a version constraint.
      const v = collect(diags, () => evalExpr(e, NO_REFS))
      if (!v) continue
      if (!isPrim(v.t)) { wrong('required_providers entries must be strings or objects.', e.range); continue }
      if (v.v !== null && !parseConstraint(convert(v, 'string').v)) { diags.push(err('Invalid version constraint', 'This string does not use correct version constraint syntax.', e.range)); continue }
      r.version = e
    }
    if (r.configuration_aliases?.k === 'tuple') r.aliases = r.configuration_aliases.items.filter(i => i.k === 'trav').map(i => travText(i.root, i.steps))
    mod.required.set(name, r)
  }
}
/** Evaluates sources and versions. They may use local values, so the whole module must have been read. */
function resolveRequired(mod, diags) {
  for (const [name, r] of mod.required) {
    const value = (e, what) => constant(mod, e, `provider ${what}`)
    const [source, version] = [r.source, r.version]
    Object.assign(r, { source: fullSource(name), version: undefined })
    collect(diags, () => {
      if (source) {
        const text = value(source, 'source')
        if (text === null) fail('Unsuitable provider source', 'Unsuitable value: null value is not allowed.', source.range)
        r.source = parseSource(text, source.range)
      }
      const text = version && value(version, 'version')
      if (version && text !== null) {
        if (!parseConstraint(text)) fail('Invalid version constraint', 'This string is not a valid version constraint.', version.range)
        r.version = text
      }
    })
  }
}
/** The text of an expression that `init` must know. It may refer to local values. */
function constant(mod, e, what) {
  const busy = new Set()
  const scope = { resolve: t => {
    const ref = parseRef(t)
    const bad = ref.error ?? (['var', 'local'].includes(ref.kind) ? checkRef(t, mod, {}) : err(`Invalid ${what}`, `The ${what} can only reference constant input variables and local values.`, t.range))
    if (bad) throw new TfError(bad)
    if (ref.kind === 'var' || busy.has(ref.name)) return { val: unknown('string'), used: 1 }
    busy.add(ref.name)
    try { return { val: evalExpr(mod.locals.get(ref.name).expr, scope), used: 1 } } finally { busy.delete(ref.name) }
  } }
  const v = evalExpr(e, scope)
  if (!v.known) fail(`Unknown ${what}`, 'Only literal values and const variables can be evaluated during init.', e.range)
  if (v.v === null) return null
  try { return convert(v, 'string').v } catch (x) { if (!(x instanceof ConvError)) throw x; return fail('Incorrect value type', `Invalid expression value: string required, but have ${typeName(v.t)}.`, e.range) }
}
/** Works out where the code of a module is. */
function moduleSource(mod, c, diags) {
  if (!c.sourceExpr) return
  const found = []
  collect(found, () => {
    const text = constant(mod, c.sourceExpr, 'module source')
    if (text === null) fail('Unsuitable module source', 'Unsuitable value: null value is not allowed.', c.sourceRange)
    if (c.version && sourceKind(text) === 'local') fail('Invalid registry module source address', `Failed to parse module registry address: can't use local directory ${JSON.stringify(text)} as a module registry address.\n\nTerraform assumed that you intended a module registry source address because you also set the argument "version", which applies only to registry modules.`, c.sourceRange)
    if (!text) fail('Invalid module source address', 'Failed to parse module source address: invalid source address: .', c.sourceRange)
    if (!sourceKind(text)) fail('Invalid module source address', `Terraform failed to determine your intended installation method for remote module package "${text}".\n\nIf you intended this as a path relative to the current module, use "./${text}" instead. The "./" prefix indicates that the address is a relative filesystem path.`, c.sourceRange)
    c.source = text
  })
  diags.push(...found.map(d => ({ ...d, phase: 'modules' })))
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
    else if (i.k === 'lit' && typeof i.v === 'string') { const t = quotedRef(i, diags); if (t) out.push(t) }
    else diags.push(notStatic(i.range))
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
  if (p?.k === 'trav') { r.provider = { name: p.root, alias: p.steps[0]?.name ?? null }; r.providerRange = p.range } else if (p?.k === 'lit' && typeof p.v === 'string') {
    const t = quotedRef(p, diags)
    if (t) { r.provider = { name: t.root, alias: t.steps[0]?.name ?? null }; r.providerRange = p.range }
  } else if (p) diags.push(err('Invalid provider configuration reference', 'The provider argument requires a provider type name, optionally followed by a period and then a configuration alias.', p.range))
  let first = null
  for (const l of b.body.blocks.filter(c => c.type === 'lifecycle')) {
    if (l.labels.length) { checkLabels(l, 0, diags); continue }
    if (first) { diags.push(err('Duplicate lifecycle block', `This resource already has a lifecycle block at ${at(first.hdrRange)}.`, l.hdrRange)); continue }
    first = l
    lifecycle(r, l, diags)
  }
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
    if (ig.items.some(i => i.k === 'lit' && i.v === '*')) diags.push(err('Invalid ignore_changes wildcard', 'The ["*"] form of ignore_changes wildcard is was deprecated and is now invalid. Use "ignore_changes = all" to ignore changes to all attributes.', ig.range))
    for (const i of ig.items) {
      if (i.k === 'lit' && i.v === '*') continue
      const t = i.k === 'lit' && typeof i.v === 'string' ? quotedRef(i, diags) : i
      if (t?.k === 'trav') lc.ignore.push({ name: t.root, steps: t.steps, range: i.range })
      else if (t) diags.push(notStatic(i.range))
    }
  } else if (ig) diags.push(err('Invalid expression', 'A static list expression is required.', ig.range))
  const tr = A('replace_triggered_by')?.expr
  if (tr && tr.k !== 'tuple') diags.push(err('Invalid expression', 'A static list expression is required.', tr.range))
  if (tr?.k === 'tuple') lc.triggeredBy = tr.items.map(i => triggerRef(i, diags)).filter(Boolean)
  for (const c of l.body.blocks) {
    if (c.type !== 'precondition' && c.type !== 'postcondition') continue
    if (c.labels.length) { checkLabels(c, 0, diags); continue }
    const own = Object.values(Object.fromEntries(c.body.attrs)).flatMap(a => traversals(a.expr)).filter(t => { const x = parseRef(t); return x.kind === 'resource' && x.mode === r.mode && x.type === r.type && x.name === r.name })
    if (checkRule(c, diags) && !own.length) lc[`${c.type}s`].push(c)
    for (const t of own) diags.push(err(`Invalid reference in ${c.type}`, `Configuration for ${r.key} may not refer to itself.`, t.range))
  }
}
/** Reads one item of replace_triggered_by: a reference to a resource, possibly with a key that depends on count.index or each.key. */
function triggerRef(e, diags) {
  const bad = (detail, range = e.range) => { diags.push(err('Invalid replace_triggered_by expression', detail, range)); return null }
  const all = traversals(e)
  const refs = all.filter(t => !((t.root === 'count' && t.steps[0]?.name === 'index') || (t.root === 'each' && t.steps[0]?.name === 'key')))
  const invalid = refs.map(t => parseRef(t).error).find(Boolean)
  if (invalid) { diags.push(invalid); return null }
  for (const t of refs.filter(x => parseRef(x).kind !== 'resource')) {
    diags.push(err('Invalid reference in replace_triggered_by expression', 'Only resources, count.index, and each.key may be used in replace_triggered_by.', t.range))
    refs.splice(refs.indexOf(t), 1)
  }
  if (!refs.length) return bad('Missing resource reference in replace_triggered_by expression.')
  if (refs.length > 1) return bad('Multiple resource references in replace_triggered_by expression.')
  let core = e
  const tail = []
  while (core.k === 'rel' || core.k === 'index') {
    if (core.k === 'rel') tail.unshift(...core.steps)
    else tail.unshift({ expr: core.key, range: core.range })
    core = core.e
  }
  if (core.k !== 'trav') return bad('Unexpected expression found in replace_triggered_by.')
  return { ...core, steps: [...core.steps, ...tail], range: e.range }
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
    // An import without a block for its target still asks for the provider of that type.
    for (const i of m.imports) if (!i.target.module?.length && !m.resources.has(i.config)) add(providerSource(m, i.target.type.split('_')[0]), m)
  }
  return new Map([...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)))
}
/** Compares the providers that a module call passes with those that the module expects. */
function passedProviders(mod, diags) {
  const { call, parent } = mod
  const [here, there] = [mod.addr, parent.addr || 'the root module']
  const show = s => s.replace('registry.terraform.io/', '')
  const full = p => (p.alias ? `${p.name}.${p.alias}` : p.name)
  const real = mod.providers.filter(p => p.attrs.size || p.block.body.blocks.length || p.block.body.attrs.has('version'))
  const single = call.count ?? call.forEach
  const range = single?.expr.range ?? call.dependsOn[0]?.range
  if (real.length && range) diags.push(err('Module is incompatible with count, for_each, and depends_on', `The module at ${here} is a legacy module which contains its own local provider configurations, and so calls to it may not use the count, for_each, or depends_on arguments.\n\nIf you also control the module "${call.source}", consider updating this module to instead expect provider configurations to be passed by its caller.`, range))
  for (const [name, { ref, from, at: key }] of call.passed) {
    const own = mod.required.get(ref.name)
    if (real.some(p => full(p) === name)) diags.push(err('Cannot override provider configuration', `The configuration of ${here} has its own local configuration for ${name}, and so it cannot accept an overridden configuration provided by ${there}.`, key))
    const wanted = own?.source ?? fullSource(ref.name)
    const declared = (own && (!ref.alias || own.aliases.includes(name))) || mod.providers.some(p => full(p) === name && !real.includes(p))
    if (!declared) {
      diags.push(wanted.startsWith('registry.terraform.io/hashicorp/')
        ? warn('Reference to undefined provider', `There is no explicit declaration for local provider name "${name}" in ${here}, so Terraform is assuming you mean to pass a configuration for "${show(wanted)}".\n\nIf you also control the child module, add a required_providers entry named "${name}" with the source address "${show(wanted)}".`, key)
        : err('Reference to undefined provider', `The child module does not declare any provider requirement with the local name "${name}".\n\nIf you also control the child module, you can add a required_providers entry named "${name}" with the source address "${show(wanted)}" to accept this provider configuration.`, key))
    }
    const given = parent.required.get(from.name)?.source ?? fullSource(from.name)
    if (given === wanted) continue
    const other = [...mod.required.values()].find(r => r.source === given)
    diags.push(other
      ? err('Provider type mismatch', `The assigned configuration is for provider "${show(given)}", but local name "${ref.name}" in ${there} represents "${show(wanted)}".\n\nTo pass this configuration to the child module, use the local name "${other.name}" instead.`, key)
      : err('Provider type mismatch', `The local name "${full(from)}" in ${there} represents provider "${show(given)}", but "${name}" in ${here} represents "${show(wanted)}".\n\nEach provider has its own distinct configuration schema and provider types, so this module's "${name}" can be assigned only a configuration for ${show(wanted)}, which is not required by ${here}.`, from.range))
  }
  for (const r of mod.required.values()) {
    for (const name of r.aliases) {
      if (call.passed.has(name) || real.some(p => full(p) === name)) continue
      diags.push(err('Missing required provider configuration', `The child module requires an additional configuration for provider ${show(r.source)}, with the local name "${name}".\n\nRefer to the module's documentation to understand the intended purpose of this additional provider configuration, and then add an entry for ${name} in the "providers" meta-argument in the module block to choose which provider configuration the module should use for that purpose.`, call.block.hdrRange))
    }
  }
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
