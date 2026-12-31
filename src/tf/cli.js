// The `terraform` command line: Workspace owns files, state and init metadata and runs commands as generators
// so that prompts (approval, missing variables) can pause and resume.
import { collect, didYouMean, err, fail, locate, renderDiag, TfError, warn } from './diag.js'
import { applyPlan } from './apply.js'
import { BACKENDS, filesIn, joinPath, loadConfig, parseFiles, providerSource, requiredProvidersOf, TF_VERSION } from './config.js'
import { evalExpr, NO_REFS, traversals } from './eval.js'
import { Evaluator, validateConfig } from './evaluator.js'
import { buildGraph, findCycles, nodeLabel, uiGraph } from './graph.js'
import { fmt, highlight } from './highlight.js'
import { parseExpr } from './parser.js'
import { parseRef, resKey } from './refs.js'
import { applyMoves, Planner, refresh, sensPaths, sourceOf, valsOf } from './plan.js'
import { classify, isApplyable, outputLines, planText, RULE, showOutputs, stateResourceText, summarize } from './planview.js'
import { BUILTIN, normalizeRegistry, shortSource } from './provider.js'
import { formatValue } from './render.js'
import { Backend, backendKey, Cloud, clone, compareInst, configAddr, covers, emptyState, hashHex, instancesOf, parseAddress, resourcesFrom, uuid } from './store.js'
import { compareVersions, formatConstraint, parseConstraint, satisfies } from './versions.js'
import { convert, ConvError, fromJS, isPrim, markPaths, mark, object, paths, toJS, tuple, typeFromJSON, typeJSON, typeName, unknown, str } from './types.js'

const LOCK = '.terraform.lock.hcl'
const EPOCH = Date.UTC(2026, 0, 1)
const FLAGS = {
  common: { 'no-color': 0 },
  init: { upgrade: 0, reconfigure: 0, 'migrate-state': 0, 'force-copy': 0, 'backend-config': 2, backend: 1, input: 1 },
  validate: { json: 0 },
  plan: { var: 2, 'var-file': 2, target: 2, replace: 2, destroy: 0, 'refresh-only': 0, refresh: 1, out: 1, input: 1, lock: 1, 'lock-timeout': 1, 'compact-warnings': 0, 'detailed-exitcode': 0, parallelism: 1 },
  apply: { var: 2, 'var-file': 2, target: 2, replace: 2, destroy: 0, 'refresh-only': 0, refresh: 1, 'auto-approve': 0, input: 1, lock: 1, 'lock-timeout': 1, 'compact-warnings': 0, parallelism: 1 },
  output: { json: 0, raw: 0 },
  show: { json: 0 },
  fmt: { check: 0, recursive: 0, list: 1, write: 1, diff: 0 },
  import: { var: 2, 'var-file': 2, input: 1, lock: 1 },
  'force-unlock': { force: 0 },
  state: { 'dry-run': 0, id: 1, lock: 1 },
}
FLAGS.destroy = FLAGS.apply
FLAGS.refresh = FLAGS.apply
/** Commands may be ended early with an exit code after printing. */
class Exit extends Error { constructor(code) { super('exit'); this.code = code } }

/** Splits a command line like a POSIX shell would (quotes and backslashes; no expansion). */
export function splitArgs(line) {
  const out = []
  let cur = null
  let q = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q === "'") { if (c === "'") q = null; else cur += c } else if (q === '"') {
      if (c === '"') q = null
      else if (c === '\\' && '"\\$`'.includes(line[i + 1])) cur += line[++i]
      else cur += c
    } else if (c === "'" || c === '"') { q = c; cur ??= '' } else if (/\s/.test(c)) { if (cur !== null) out.push(cur); cur = null } else if (c === '\\' && i + 1 < line.length) cur = (cur ?? '') + line[++i]
    else cur = (cur ?? '') + c
  }
  if (cur !== null) out.push(cur)
  return out
}

export class Workspace {
  /**
   * o: {files, registry, cloud, backends, who, env (TF_VAR_*), clock () => ms, buckets (names of existing buckets; omit to allow any)}
   */
  constructor(o = {}) {
    this.files = { ...(o.files ?? {}) }
    this.cloud = o.cloud ?? new Cloud()
    this.backends = o.backends ?? new Map()
    this.registry = normalizeRegistry(o.registry)
    this.who = o.who ?? 'player@slate'
    this.env = { ...(o.env ?? {}) }
    this.buckets = o.buckets ?? null
    this.runs = 0
    this.clock = o.clock ?? (() => EPOCH + this.runs * 60000)
    this.meta = { providers: {}, modules: null, backend: null, initialized: false }
    this.localStates = {} // path -> Backend for the local backend
    this.plans = {} // file name -> saved plan
    this.pending = null
  }

  // --- public API
  setFile(name, text) { if (text === null || text === undefined) delete this.files[name]; else this.files[name] = text }
  removeFile(name) { delete this.files[name] }
  highlight(text) { return highlight(text) }
  /** Dependency map of the current files. Never throws; `diagnostics` lists structural problems. */
  graph() {
    const sources = parseFiles(this.files)
    const { root, diags } = loadConfig(sources)
    return { ...uiGraph(buildGraph(root)), diagnostics: diags.map(d => locate(d, sources)) }
  }
  get state() { return this.backend().state ?? emptyState(this.lineage()) }
  get backendInfo() { return this.meta.backend ? { type: this.meta.backend.type, config: { ...this.meta.backend.config } } : { type: 'local', config: {} } }

  /** Runs a command line. Returns {ok, exitCode, command, lines, prompt?, plan?, steps?, diagnostics, outputs?}. */
  run(command) {
    this.abandon()
    this.runs++
    const ctx = { command, lines: [], diagnostics: [], sources: null, extra: {}, boxed: !/(^|\s)-?-no-color(\s|$)/.test(command) }
    return this.advance(ctx, this.dispatch(ctx, command))
  }
  /** Answers the prompt of the previous result. */
  answer(text) {
    if (!this.pending) throw new Error('no command is waiting for an answer')
    const { ctx, gen } = this.pending
    this.pending = null
    ctx.lines = [{ text: '', cls: 'plain' }]
    ctx.diagnostics = []
    return this.advance(ctx, gen, String(text))
  }
  /** Ctrl-C at a prompt: releases locks. */
  abandon() { const p = this.pending; this.pending = null; p?.gen.return() }

  advance(ctx, gen, input) {
    let r
    let code = 0
    try { r = gen.next(input) } catch (e) {
      if (e instanceof TfError) { this.report(ctx, e.diags); code = 1 } else if (e instanceof Exit) code = e.code
      else throw e
      r = { done: true }
    }
    const res = { ok: code === 0 && !ctx.failed, exitCode: ctx.failed ? 1 : code, command: ctx.command, lines: ctx.lines, diagnostics: ctx.diagnostics, ...ctx.extra }
    if (!r.done) { this.pending = { ctx, gen }; res.ok = true; res.prompt = r.value }
    if (r.done && ctx.outputs) res.outputs = ctx.outputs
    return res
  }

  // --- printing
  print(ctx, text, cls) { for (const t of text.split('\n')) ctx.lines.push({ text: t, cls: cls ?? classify(t) }) }
  report(ctx, diags) {
    for (const d of diags) {
      const l = locate(d, ctx.sources)
      ctx.diagnostics.push(l)
      ctx.lines.push(...renderDiag(l, { boxed: ctx.boxed }))
      if (d.severity === 'error') ctx.failed = true
    }
  }
  /** Prints errors and stops when there are any. */
  stopOnErrors(ctx, diags) {
    if (!diags.some(d => d.severity === 'error')) return
    this.report(ctx, diags)
    throw new Exit(1)
  }

  // --- dispatch
  dispatch(ctx, command) {
    const words = splitArgs(command.trim())
    if (words[0] === 'terraform') words.shift()
    const [name, ...rest] = words
    const self = this
    return (function* () {
      if (name === undefined || ['-help', '--help', '-h', 'help'].includes(name)) { self.print(ctx, HELP, 'plain'); return }
      if (name === '-version' || name === '--version') { self.cmdVersion(ctx); return }
      const fn = COMMANDS[name]
      if (!fn) {
        self.print(ctx, `Terraform has no command named "${name}".${didYouMean(name, Object.keys(COMMANDS))}\n\nTo see all of Terraform's top-level commands, run:\n  terraform -help\n`, 'plain')
        throw new Exit(1)
      }
      if (name === 'console') { yield* self.cmdConsole(ctx, command.replace(/^\s*(terraform\s+)?console\s*/, '')); return }
      if (rest.some(a => ['-help', '--help', '-h'].includes(a))) { self.print(ctx, `Usage: terraform [global options] ${name} [options]\n\n  ${fn[1]}`, 'plain'); return }
      const { flags, args } = self.parseFlags(name, rest)
      yield* fn[0].call(self, ctx, flags, args)
    })()
  }
  parseFlags(cmd, words) {
    const known = { ...FLAGS.common, ...(FLAGS[cmd] ?? {}) }
    const flags = { var: [] }
    const args = []
    const bad = d => fail('Failed to parse command-line flags', `${d}\n\nFor more help on using this command, run:\n  terraform ${cmd} -help`)
    for (let i = 0; i < words.length; i++) {
      const m = /^--?([a-z][\w-]*)(?:=([\s\S]*))?$/.exec(words[i])
      if (!m) { args.push(words[i]); continue }
      const [, n, given] = m
      if (!(n in known)) bad(`flag provided but not defined: -${n}`)
      if (known[n] === 0) { flags[n] = given === undefined ? true : given !== 'false'; continue }
      let v = given
      if (v === undefined) { if (i + 1 >= words.length) bad(`flag needs an argument: -${n}`); v = words[++i] }
      if (n === 'var' || n === 'var-file') flags.var.push({ file: n === 'var-file', v })
      else if (known[n] === 2) (flags[n] ??= []).push(v)
      else flags[n] = v
    }
    for (const k of ['target', 'replace']) {
      flags[k] = (flags[k] ?? []).map(t => {
        try { const p = parseAddress(t, k === 'target' ? 'target' : 'force-replace address'); if (k === 'replace' && p.moduleOnly) fail(`Invalid force-replace address "${t}"`, 'Only resource instances can be replaced.') } catch (e) {
          throw new TfError(e.diags.map(d => ({ ...d, detail: `${d.detail}\n\nFor more help on using this command, run:\n  terraform ${cmd} -help` })))
        }
        return t.replace(/\s/g, '')
      })
    }
    return { flags, args }
  }

  // --- configuration, backend, providers
  load(ctx, installed = this.meta.modules ?? {}) {
    ctx.sources = parseFiles(this.files)
    const cfg = loadConfig(ctx.sources, installed)
    return cfg
  }
  /** Loads the configuration for a command that needs an initialised directory. */
  ready(ctx, { allowEmpty = false, providers = true } = {}) {
    const { root, diags } = this.load(ctx)
    if (!allowEmpty && !filesIn(ctx.sources, '').length) fail('No configuration files', 'Plan requires configuration to be present. Planning without a configuration would mark everything for destruction, which is normally not what is desired. If you would like to destroy everything, run plan with the -destroy option. Otherwise, create a Terraform configuration file (.tf file) and try again.')
    this.stopOnErrors(ctx, diags)
    this.checkBackend(root)
    if (providers) this.checkProviders(root)
    return { root, warnings: diags }
  }
  backendConfig(root, extra = [], ctxDiags = null) {
    if (!root.backend) return null
    const { type, block } = root.backend
    const spec = BACKENDS[type]
    if (!spec) fail('Unsupported backend type', `There is no backend type named "${type}".`, root.backend.block.labelRanges[0])
    const diags = []
    const config = {}
    for (const [n, a] of block.body.attrs) {
      if (!(n in spec)) { diags.push(err('Unsupported argument', `An argument named "${n}" is not expected here.`, a.nameRange)); continue }
      const v = collect(diags, () => evalExpr(a.expr, NO_REFS))
      if (v) config[n] = toJS(v)
    }
    for (const kv of extra) {
      const m = /^([\w-]+)=([\s\S]*)$/.exec(kv)
      if (!m || !(m[1] in spec)) { diags.push(err('Invalid backend configuration argument', `The backend configuration argument "${m?.[1] ?? kv}" given on the command line is not expected for the selected backend type.`)); continue }
      config[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : m[2]
    }
    if (ctxDiags) {
      for (const [n, req] of Object.entries(spec)) {
        if (!req || config[n]) continue
        if (n === 'region') diags.push(err('Missing region value', 'The "region" attribute or the "AWS_REGION" or "AWS_DEFAULT_REGION" environment variables must be set.', block.openRange))
        else diags.push(err('Missing Required Value', `The attribute "${n}" is required by the backend.\n\nRefer to the backend documentation for additional information which attributes are required.`, block.openRange))
      }
    }
    if (diags.length) throw new TfError(diags)
    return { type, config }
  }
  checkBackend(root) {
    const want = this.backendConfig(root)
    const have = this.meta.backend
    const reason = !want && !have ? null
      : !have ? `Initial configuration of the requested backend "${want.type}"`
        : !want ? `Unsetting the previously set backend "${have.type}"`
          : want.type !== have.type ? `Backend type changed from "${have.type}" to "${want.type}"`
            : Object.entries(want.config).some(([k, v]) => have.config[k] !== v) || Object.keys(have.config).some(k => !(k in want.config) && !(have.extra ?? []).includes(k)) ? 'Backend configuration block has changed' : null
    if (reason) {
      fail('Backend initialization required, please run "terraform init"', `Reason: ${reason}\n\nThe "backend" is the interface that Terraform uses to store state,\nperform operations, etc. If this message is showing up, it means that the\nTerraform configuration you're using is using a custom configuration for\nthe Terraform backend.\n\nChanges to backend configurations require reinitialization. This allows\nTerraform to set up the new configuration, copy existing state, etc. Please run\n"terraform init" with either the "-reconfigure" or "-migrate-state" flags to\nuse the current configuration.\n\nIf the change reason above is incorrect, please verify your configuration\nhasn't changed and try again. At this point, no changes to your existing\nconfiguration or state have been made.`)
    }
  }
  storeFor(b) {
    if (!b || b.type === 'local') {
      const path = b?.config.path ?? 'terraform.tfstate'
      return (this.localStates[path] ??= new Backend({ type: 'local', path }))
    }
    const key = backendKey(b.type, b.config)
    if (!this.backends.has(key)) this.backends.set(key, new Backend({ type: b.type, path: b.type === 's3' ? `${b.config.bucket}/${b.config.key}` : '' }))
    return this.backends.get(key)
  }
  backend() { return this.storeFor(this.meta.backend) }
  lineage() { return uuid(`lineage/${this.who}/${this.meta.backend ? backendKey(this.meta.backend.type, this.meta.backend.config) : 'local'}`) }

  readLockFile() {
    const src = this.files[LOCK]
    const out = {}
    if (!src) return out
    for (const b of parseFiles({ 'lock.tf': src })['lock.tf'].ast.blocks) {
      const v = b.body.attrs.get('version')
      if (b.type === 'provider' && v?.expr.k === 'lit') out[b.labels[0]] = { version: v.expr.v, constraints: b.body.attrs.get('constraints')?.expr.v }
    }
    return out
  }
  requiredSources(root) {
    const req = requiredProvidersOf(root)
    for (const i of instancesOf(this.backend().state).values()) {
      const s = sourceOf(i.provider)
      if (!req.has(s)) req.set(s, { source: s, constraints: [], modules: [], fromState: true })
    }
    req.delete(BUILTIN)
    return req
  }
  checkProviders(root) {
    const lock = this.readLockFile()
    const problems = []
    let missing = false
    for (const r of this.requiredSources(root).values()) {
      const l = lock[r.source]
      if (!l) { problems.push(`  - provider ${r.source}: required by this configuration but no version is selected`); missing = true } else if (!satisfies(l.version, r.constraints.flatMap(parseConstraint))) problems.push(`  - provider ${r.source}: locked version selection ${l.version} doesn't match the updated version constraints "${r.constraints.map(formatConstraint).join(', ')}"`)
    }
    if (problems.length) {
      const all = missing && !Object.keys(lock).length
      fail('Inconsistent dependency lock file', `The following dependency selections recorded in the lock file are inconsistent with the current configuration:\n${problems.join('\n')}\n\n${all ? 'To make the initial dependency selections that will initialize the dependency lock file, run:\n  terraform init' : 'To update the locked dependency selections to match a changed configuration, run:\n  terraform init -upgrade'}`)
    }
    const gone = [...this.requiredSources(root).values()].filter(r => this.meta.providers[r.source] !== lock[r.source].version)
    if (gone.length) fail('Required plugins are not installed', `The installed provider plugins are not consistent with the packages selected in the dependency lock file:\n${gone.map(r => `  - ${r.source}: there is no package for ${r.source} ${lock[r.source].version} cached in .terraform/providers`).join('\n')}\n\nTerraform uses external plugins to integrate with a variety of different infrastructure services. To download the plugins required for this configuration, run:\n  terraform init`)
  }

  // --- state access
  acquire(operation, flags) {
    const b = this.backend()
    const locks = b.type !== 's3' || this.meta.backend?.config.use_lockfile
    if (!locks || flags.lock === 'false') return () => {}
    if (b.lock) {
      const l = b.lock
      const why = b.type === 'local' ? 'resource temporarily unavailable' : b.type === 'http' ? `HTTP remote state already locked:\nID=${l.ID}` : 'operation error S3: PutObject, https response error StatusCode: 412, api error PreconditionFailed: At least one of the pre-conditions you specified did not hold'
      fail('Error acquiring the state lock', `Error message: ${why}\n${lockInfo(l)}\n\n\nTerraform acquires a state lock to protect the state from being written\nby multiple users at the same time. Please resolve the issue above and try\nagain. For most commands, you can disable locking with the "-lock=false"\nflag, but this is not recommended.`)
    }
    const mine = this.newLock(operation, b)
    b.lock = mine
    return () => { if (b.lock === mine) b.lock = null }
  }
  newLock(operation, b) {
    return { ID: uuid(`lock/${this.who}/${this.runs}/${operation}`), Path: b.type === 'http' ? '' : b.path, Operation: operation, Who: this.who, Version: TF_VERSION, Created: stamp(this.clock()), Info: '', transient: true }
  }
  readState() { return clone(this.backend().state) ?? emptyState(this.lineage()) }
  /** Writes state, bumping the serial when something changed. */
  writeState(insts, outputs) {
    const b = this.backend()
    const old = b.state ?? emptyState(this.lineage())
    const next = { ...old, terraform_version: TF_VERSION, outputs: clone(outputs), resources: resourcesFrom(insts) }
    const same = b.state && JSON.stringify([old.outputs, old.resources]) === JSON.stringify([next.outputs, next.resources])
    b.state = same ? old : { ...next, serial: old.serial + 1 }
  }

  // --- variables
  /** Yields prompts for missing values. Returns Map name -> Val plus warnings. */
  * variables(ctx, root, flags) {
    const raw = new Map() // name -> {val?, text?, from, range?}
    const warnings = []
    const V = root.variables
    for (const [k, v] of Object.entries(this.env)) if (k.startsWith('TF_VAR_') && V.has(k.slice(7))) raw.set(k.slice(7), { text: v, from: 'env', src: k })
    const fromFile = (f, cli) => {
      const src = parseFiles({ [f]: this.files[f] })[f] ?? parseFiles({ 'x.tfvars': this.files[f] })['x.tfvars']
      ctx.sources[f] = src
      if (src.diags.length) throw new TfError(src.diags)
      for (const [n, a] of src.ast.attrs) {
        const val = evalExpr(a.expr, NO_REFS)
        if (!V.has(n)) { warnings.push(warn('Value for undeclared variable', `The root module does not declare a variable named "${n}" but a value was found in file "${f}". If you meant to use this value, add a "variable" block to the configuration.\n\nTo silence these warnings, use TF_VAR_... environment variables to provide certain "global" settings to all configurations in your organization. To reduce the verbosity of these warnings, use the -compact-warnings option.`)); continue }
        raw.set(n, { val, from: 'file', range: a.nameRange, cli })
      }
    }
    if (this.files['terraform.tfvars'] !== undefined) fromFile('terraform.tfvars')
    for (const f of Object.keys(this.files).filter(x => x.endsWith('.auto.tfvars') && !x.includes('/')).sort()) fromFile(f)
    for (const { file, v } of flags.var) {
      const help = `\n\nFor more help on using this command, run:\n  terraform ${ctx.cmd} -help`
      if (file) {
        if (this.files[v] === undefined) fail('Failed to read variables file', `Given variables file ${v} does not exist.${help}`)
        fromFile(v, true)
        continue
      }
      const i = v.indexOf('=')
      if (i < 0) fail('Invalid -var option', `The given -var option "${v}" is not correctly specified. Must be a variable name and value separated by an equals sign, like -var="key=value".${help}`)
      const n = v.slice(0, i)
      if (!V.has(n)) fail('Value for undeclared variable', `A variable named "${n}" was assigned on the command line, but the root module does not declare a variable of that name. To use this value, add a "variable" block to the configuration.`)
      raw.set(n, { text: v.slice(i + 1), from: 'cli' })
    }
    const missing = [...V.values()].filter(v => v.required && !raw.has(v.name)).sort((a, b) => (a.name < b.name ? -1 : 1))
    if (missing.length && flags.input === 'false') throw new TfError(missing.map(v => err('No value for required variable', `The root module input variable "${v.name}" is not set, and has no default value. Use a -var or -var-file command line argument to provide a value for this variable.`, v.block.hdrRange)))
    for (const v of missing) {
      this.print(ctx, `var.${v.name}${v.description ? `\n  ${v.description}\n` : ''}`, 'head')
      this.print(ctx, '  Enter a value: ', 'prompt')
      raw.set(v.name, { text: yield { message: `var.${v.name}`, kind: 'variable', name: v.name, description: v.description }, from: 'prompt' })
    }
    return { raw, warnings }
  }
  /** Converts and validates raw variable values. */
  finalVariables(root, raw, ev) {
    const out = new Map()
    const diags = []
    for (const v of root.variables.values()) {
      collect(diags, () => {
        const r = raw.get(v.name)
        let val = v.default ?? null
        if (r) {
          const decl = v.block.hdrRange
          let given = r.val
          if (r.text !== undefined) {
            if (isPrim(v.type) || v.type === 'dynamic') given = str(r.text)
            else given = evalExpr(parseExpr(r.text, `<value for var.${v.name}>`), NO_REFS)
          }
          try { val = convert(given, v.type) } catch (e) {
            if (!(e instanceof ConvError)) throw e
            if (r.from === 'file') fail('Invalid value for input variable', `The given value is not suitable for var.${v.name} declared at ${decl.file}:${decl.start.line},${decl.start.col}-${decl.end.col}: ${e.full}.`, r.range)
            const how = r.from === 'cli' ? `set using -var="${v.name}=..."` : r.from === 'env' ? `set using the ${r.src} environment variable` : 'set using interactive input'
            fail('Invalid value for input variable', `Unsuitable value for var.${v.name} ${how}: ${e.full}.`, decl)
          }
          if (val.v === null && !v.nullable) val = v.default ?? val
        }
        out.set(v.name, mark(val, v.sensitive))
      })
    }
    ev.vars = out
    for (const v of root.variables.values()) if (out.has(v.name)) collect(diags, () => ev.checkVariable(v, out.get(v.name), ev.rootInst))
    return { vars: out, diags }
  }

  // --- planning
  /** Produces a serialisable plan record. mode: normal | destroy | refresh-only. */
  * makePlan(ctx, flags, mode) {
    if (mode === 'destroy' && flags['refresh-only']) fail('Incompatible plan mode options', 'The -destroy and -refresh-only options are mutually-exclusive.')
    if (flags.replace.length && mode !== 'normal') fail('Incompatible plan options', `The -replace option is not compatible with ${mode === 'destroy' ? '-destroy' : '-refresh-only'}: it applies only when creating or updating resources.`)
    const { root, warnings } = this.ready(ctx, { allowEmpty: mode === 'destroy' })
    const { raw, warnings: w2 } = yield* this.variables(ctx, root, flags)
    const release = this.acquire(ctx.cmd === 'plan' ? 'OperationTypePlan' : 'OperationTypeApply', flags)
    ctx.release = release
    const graph = buildGraph(root)
    this.stopOnErrors(ctx, validateConfig(root, this.registry, graph, findCycles, nodeLabel))

    const state = this.readState()
    const diags = [...warnings.filter(d => d.severity === 'warning'), ...w2]
    if (flags.target.length) diags.push(warn('Resource targeting is in effect', 'You are creating a plan with the -target option, which means that the result of this plan may not represent all of the changes requested by the current configuration.\n\nThe -target option is not for routine use, and is provided only for exceptional situations such as recovering from errors or mistakes, or when Terraform specifically suggests to use it as part of an error message.'))
    const vr = this.finalVariables(root, raw, new Evaluator({ root, registry: this.registry }))
    const plan = { mode, actions: [], outputs: [], drift: [] }
    let insts = instancesOf(state)
    const fail2 = d => this.finishPlan(ctx, plan, [...diags, ...d], flags, null)
    if (vr.diags.length) return fail2(vr.diags)
    let moved = new Map()
    if (mode === 'normal') {
      const md = []
      const m = applyMoves(insts, root, md)
      this.stopOnErrors(ctx, md)
      diags.push(...md)
      insts = m.insts
      moved = m.moved
    }
    // Refresh. With -target only the targeted objects and their dependencies are read.
    const planner = new Planner({ root, graph, registry: this.registry, cloud: this.cloud, vars: vr.vars, prior: insts, moved, priorOutputs: state.outputs, targets: flags.target, replace: flags.replace, out: t => this.print(ctx, t, 'dim') })
    const scope = this.refreshScope(insts, graph, planner, flags.target, mode)
    if (flags.refresh !== 'false') {
      const r = refresh(new Map([...insts].filter(([a]) => scope(a))), this.registry, this.cloud, t => this.print(ctx, t, 'dim'))
      plan.drift = r.drift
      for (const a of [...insts.keys()]) if (scope(a)) { if (r.insts.has(a)) insts.set(a, r.insts.get(a)); else insts.delete(a) }
    }
    if (mode === 'destroy') {
      for (const i of [...insts.values()].filter(x => x.mode === 'managed' && scope(x.address))) {
        const def = this.registry.get(sourceOf(i.provider))?.resources[i.type]
        const res = graph.nodes.get(configAddr(i.address))?.item ?? null
        plan.actions.push({ ...i, def, res, action: 'delete', before: valsOf(def, i), after: null, replacePaths: [] })
        if (res?.lifecycle.preventDestroy) planner.preventDestroy(res, i.address)
      }
      plan.actions.sort(compareInst)
      if (!flags.target.length) { planner.root = { outputs: new Map(), walk: () => [] }; plan.outputs = planner.outputs(); for (const [a, i] of insts) if (i.mode === 'data') insts.delete(a) }
      diags.push(...planner.diags)
    } else if (mode === 'refresh-only') {
      const ev = this.stateEvaluator(root, insts, vr.vars)
      planner.ev = ev
      plan.outputs = planner.outputs()
      diags.push(...planner.diags)
    } else {
      planner.imports = this.importMap(root, planner.ev)
      const p = planner.run()
      plan.actions = p.actions
      plan.outputs = p.outputs
      diags.push(...p.diags)
      for (const a of p.actions) if (a.mode === 'data' && a.action === 'no-op') insts.set(a.address, { module: a.module, mode: 'data', type: a.type, name: a.name, key: a.key, address: a.address, provider: `provider["${providerSource(a.res.mod, a.res.provider.name)}"]`, attrs: toJS(object(a.after)), sens: sensPaths(a.after), deps: [] })
      for (const a of planner.droppedData ?? []) insts.delete(a)
    }
    plan.usedAttrs = usedAttributes(plan, graph)
    const record = {
      v: 1, mode, files: { ...this.files }, modules: clone(this.meta.modules), base: { serial: state.serial, lineage: state.lineage },
      vars: Object.fromEntries([...vr.vars].map(([n, v]) => [n, { value: toJS(v), type: typeJSON(v.t), sens: paths(v, x => x.s) }])),
      prior: resourcesFrom(insts), priorOutputs: state.outputs,
    }
    return this.finishPlan(ctx, plan, diags, flags, record)
  }
  refreshScope(insts, graph, planner, targets, mode) {
    if (!targets.length) return () => true
    if (mode !== 'destroy') return a => planner.targeted(a)
    // Destroying a target also destroys everything that depends on it.
    const hit = new Set([...insts.keys()].filter(a => targets.some(t => covers(t, a))))
    for (let grew = true; grew;) {
      grew = false
      for (const i of insts.values()) if (!hit.has(i.address) && [...hit].some(h => i.deps.includes(configAddr(h)))) { hit.add(i.address); grew = true }
    }
    return a => hit.has(a)
  }
  importMap(root, ev) {
    const out = new Map()
    for (const i of root.imports) out.set(i.to, toJS(convert(ev.eval(i.id, ev.rootInst), 'string')))
    return out
  }
  /** Evaluator that answers resource references from state. */
  stateEvaluator(root, insts, vars) {
    const ev = new Evaluator({ root, registry: this.registry, vars, resourceValue: (mi, res) => {
      const def = ev.defOf(res)
      const base = mi.prefix + res.key
      const list = [...insts.values()].filter(i => i.address === base || i.address.startsWith(`${base}[`)).sort(compareInst).map(i => [i.key, Object.assign(object(valsOf(def, i)), { resource: true })])
      if (res.count) return tuple(list.map(x => x[1]))
      if (res.forEach) return object(list)
      return list[0]?.[1] ?? object(Object.entries(def?.attrs ?? {}).map(([n, a]) => [n, unknown(a.type)]))
    } })
    return ev
  }
  /** Prints the plan with its diagnostics and attaches it to the result. */
  finishPlan(ctx, plan, diags, flags, record) {
    const errored = diags.some(d => d.severity === 'error')
    this.print(ctx, planText(plan, valsOf, errored))
    const pub = publicPlan(plan)
    ctx.extra.plan = pub
    this.report(ctx, diags)
    if (errored) throw new Exit(1)
    record.actions = pub.actions
    record.outputs = pub.outputs
    record.applyable = isApplyable(plan)
    record.lines = planText(plan, valsOf)
    record.plan = pub
    return record
  }

  // --- applying
  applyRecord(ctx, record) {
    ctx.sources = parseFiles(record.files)
    const { root } = loadConfig(ctx.sources, record.modules ?? {})
    const prior = instancesOf({ resources: clone(record.prior) })
    if (record.mode === 'refresh-only') {
      this.writeState(prior, Object.fromEntries(record.outputs.filter(o => o.action !== 'delete').map(o => [o.name, { value: o.after, type: o.type, ...(o.sensitive ? { sensitive: true } : {}) }])))
      ctx.extra.steps = []
      return { counts: { import: 0, add: 0, change: 0, destroy: 0 }, diags: [] }
    }
    const vars = new Map(Object.entries(record.vars).map(([n, v]) => [n, markPaths(fromJS(v.value, typeFromJSON(v.type)), v.sens)]))
    const r = applyPlan({ root, graph: buildGraph(root), registry: this.registry, cloud: this.cloud, vars, prior, actions: record.actions, outputs: record.outputs, priorOutputs: record.priorOutputs, out: t => this.print(ctx, t, 'step') })
    this.writeState(r.insts, r.outputs)
    ctx.extra.steps = r.steps
    return r
  }

  * execute(ctx, flags, mode, record) {
    if (record.applyable && !flags['auto-approve'] && !flags.saved) {
      const [title, body] = mode === 'destroy'
        ? ['Do you really want to destroy all resources?', '  Terraform will destroy all your managed infrastructure, as shown above.\n  There is no undo. Only \'yes\' will be accepted to confirm.']
        : mode === 'refresh-only'
          ? ['Would you like to update the Terraform state to reflect these detected changes?', '  Terraform will write these changes to the state without modifying any real infrastructure.\n  There is no undo. Only \'yes\' will be accepted to confirm.']
          : ['Do you want to perform these actions?', '  Terraform will perform the actions described above.\n  Only \'yes\' will be accepted to approve.']
      if (flags.input === 'false') fail('Approval required', 'This command requires approval, but -input=false was given. Use -auto-approve to skip the question.')
      this.print(ctx, `\n${title}`, 'head')
      this.print(ctx, `${body}\n`, 'plain')
      this.print(ctx, '  Enter a value: ', 'prompt')
      const a = yield { message: title, kind: 'approve' }
      if (a.trim() !== 'yes') { this.print(ctx, `${ctx.cmd === 'destroy' ? 'Destroy' : 'Apply'} cancelled.`, 'warn'); throw new Exit(1) }
    }
    const r = this.applyRecord(ctx, record)
    this.report(ctx, r.diags)
    ctx.outputs = this.outputsJS()
    if (ctx.failed) throw new Exit(1)
    const c = r.counts
    if (ctx.cmd === 'destroy') this.print(ctx, `\nDestroy complete! Resources: ${c.destroy} destroyed.`)
    else this.print(ctx, `\nApply complete! Resources: ${c.import ? `${c.import} imported, ` : ''}${c.add} added, ${c.change} changed, ${c.destroy} destroyed.`)
    const outs = this.state.outputs
    if (Object.keys(outs).length) this.print(ctx, `\nOutputs:\n\n${outputLines(outs)}`)
  }
  outputsJS() { return Object.fromEntries(Object.entries(this.state.outputs).map(([n, o]) => [n, o.value])) }
  * guarded(ctx, fn) { try { yield* fn() } finally { ctx.release?.(); ctx.release = null } }

  // --- commands
  * cmdPlan(ctx, flags, args) {
    if (args.length) fail('Too many command line arguments', 'To specify a working directory for the plan, use the global -chdir flag.')
    ctx.cmd = 'plan'
    const self = this
    yield* this.guarded(ctx, function* () {
      const rec = yield* self.makePlan(ctx, flags, flags.destroy ? 'destroy' : flags['refresh-only'] ? 'refresh-only' : 'normal')
      if (flags.out) self.plans[flags.out] = rec
      if (!rec.applyable && !flags.out) return
      self.print(ctx, `\n${RULE}\n`, 'dim')
      if (flags.out) self.print(ctx, `Saved the plan to: ${flags.out}\n\nTo perform exactly these actions, run the following command to apply:\n    terraform apply ${JSON.stringify(flags.out)}`)
      else self.print(ctx, 'Note: You didn\'t use the -out option to save this plan, so Terraform can\'t\nguarantee to take exactly these actions if you run "terraform apply" now.', 'dim')
    })
  }
  * cmdApply(ctx, flags, args) {
    ctx.cmd ??= 'apply'
    const mode = flags.destroy ? 'destroy' : flags['refresh-only'] ? 'refresh-only' : 'normal'
    if (args.length > 1) fail('Too many command line arguments', 'Expected at most one positional argument.')
    const self = this
    yield* this.guarded(ctx, function* () {
      if (!args.length) { yield* self.execute(ctx, flags, mode, yield* self.makePlan(ctx, flags, mode)); return }
      const rec = self.plans[args[0]]
      if (!rec) fail(`Failed to load "${args[0]}" as a plan file`, `Error: stat ${args[0]}: no such file or directory`)
      if (flags.var.length) fail('Can\'t set variables when applying a saved plan', 'The -var and -var-file options cannot be used when applying a saved plan file, because a saved plan includes the variable values that were set when it was created.')
      self.checkBackend(self.ready(ctx).root)
      ctx.release = self.acquire('OperationTypeApply', flags)
      const now = self.readState()
      if (now.serial !== rec.base.serial || now.lineage !== rec.base.lineage) fail('Saved plan is stale', 'The given plan file can no longer be applied because the state was changed by another operation after the plan was created.')
      ctx.extra.plan = rec.plan
      yield* self.execute(ctx, { ...flags, saved: true }, rec.mode, clone(rec))
    })
  }
  * cmdDestroy(ctx, flags, args) { ctx.cmd = 'destroy'; if (args.length) fail('Too many command line arguments', 'Expected no positional arguments.'); yield* this.cmdApply(ctx, { ...flags, destroy: true }, []) }
  * cmdRefresh(ctx, flags) {
    ctx.cmd = 'refresh'
    const self = this
    yield* this.guarded(ctx, function* () {
      const keep = ctx.lines
      const mark0 = { ...ctx, lines: [], extra: {} }
      ctx.lines = mark0.lines
      const rec = yield* self.makePlan(ctx, flags, 'refresh-only')
      keep.push(...ctx.lines.filter(l => /: Refreshing state\.\.\./.test(l.text)))
      ctx.lines = keep
      self.applyRecord(ctx, rec)
      const outs = self.state.outputs
      if (Object.keys(outs).length) self.print(ctx, `\nOutputs:\n\n${outputLines(outs)}`)
    })
  }
  * cmdValidate(ctx, flags) {
    const { root, diags } = this.load(ctx)
    if (!diags.some(d => d.severity === 'error')) {
      collect(diags, () => this.checkProviders(root))
      if (!diags.some(d => d.severity === 'error')) diags.push(...validateConfig(root, this.registry, buildGraph(root), findCycles, nodeLabel))
    }
    const errors = diags.filter(d => d.severity === 'error')
    if (flags.json) {
      const list = diags.map(d => locate(d, ctx.sources))
      ctx.diagnostics.push(...list)
      this.print(ctx, JSON.stringify({ format_version: '1.0', valid: !errors.length, error_count: errors.length, warning_count: diags.length - errors.length, diagnostics: list.map(d => ({ severity: d.severity, summary: d.summary, detail: d.detail, ...(d.file ? { range: { filename: d.file, start: { line: d.line, column: d.column } } } : {}) })) }, null, 2), 'plain')
      if (errors.length) throw new Exit(1)
      return
    }
    this.report(ctx, diags)
    if (errors.length) throw new Exit(1)
    this.print(ctx, `${diags.length ? '\n' : ''}Success! The configuration is valid${diags.length ? ', but there were some\nvalidation warnings as shown above.' : '.'}\n`)
  }

  * cmdInit(ctx, flags) {
    if (flags.reconfigure && flags['migrate-state']) fail('Invalid init options', 'The -migrate-state and -reconfigure options are mutually-exclusive.')
    const sources = parseFiles(this.files)
    ctx.sources = sources
    if (!filesIn(sources, '').length) {
      this.print(ctx, 'Terraform initialized in an empty directory!\n\nThe directory has no Terraform configuration files. You may begin working\nwith Terraform immediately by creating Terraform configuration files.')
      return
    }
    const { root, diags, rootDiags } = loadConfig(sources)
    this.print(ctx, 'Initializing the backend...')
    const early = rootDiags.filter(d => d.severity === 'error' && d.phase !== 'modules')
    if (early.length) {
      ctx.lines.push({ text: '', cls: 'plain' })
      const core = early.filter(d => d.fatal)
      if (!core.length) {
        this.report(ctx, [err('Terraform encountered problems during initialisation, including problems with the configuration, described below.', 'The Terraform configuration must be valid before initialization so that Terraform can determine which modules and providers need to be installed.')])
        // The introduction is not a problem of its own.
        ctx.diagnostics.pop()
        ctx.lines.splice(0, ctx.lines.length, ...ctx.lines.flatMap(l => (/^(│ )?Error: Terraform encountered problems/.test(l.text) ? [{ ...l, text: l.text.replace(/ with the configuration, described below\.$/, '') }, { ...l, text: `${/^│ /.test(l.text) ? '│ ' : ''}with the configuration, described below.` }] : [l])))
        ctx.lines.push({ text: '', cls: 'plain' })
      }
      this.report(ctx, core.length ? core : early)
      throw new Exit(1)
    }
    this.report(ctx, rootDiags.filter(d => d.severity === 'warning'))
    yield* this.initBackend(ctx, root, flags)
    if (root.calls.size) this.initModules(ctx, root, diags)
    this.initProviders(ctx, root, flags)
    this.meta.initialized = true
    this.print(ctx, '\nTerraform has been successfully initialized!\n\nYou may now begin working with Terraform. Try running "terraform plan" to see\nany changes that are required for your infrastructure. All Terraform commands\nshould now work.\n\nIf you ever set or change modules or backend configuration for Terraform,\nrerun this command to reinitialize your working directory. If you forget, other\ncommands will detect it and remind you to do so if necessary.')
  }
  * initBackend(ctx, root, flags) {
    let want
    try { want = this.backendConfig(root, flags['backend-config'] ?? [], []) } catch (e) { ctx.lines.push({ text: '', cls: 'plain' }); throw e }
    if (want && flags['backend-config']) want.extra = flags['backend-config'].map(x => x.split('=')[0])
    const have = this.meta.backend
    if (want?.type === 's3' && this.buckets && !this.buckets.includes(want.config.bucket)) { ctx.lines.push({ text: '', cls: 'plain' }); fail('Error inspecting states in the "s3" backend:', `    S3 bucket "${want.config.bucket}" does not exist.\n\nThe referenced S3 bucket must have been previously created. If the S3 bucket\nwas created within the last minute, please wait for a minute or two and try\nagain.`) }
    if (!want && !have) return
    const same = want && have && want.type === have.type && JSON.stringify(sortKeys(want.config)) === JSON.stringify(sortKeys(have.config))
    if (same && !flags.reconfigure) return
    if (have && !flags.reconfigure && !flags['migrate-state'] && !flags['force-copy']) {
      ctx.lines.push({ text: '', cls: 'plain' })
      fail('Backend configuration changed', 'A change in the backend configuration has been detected, which may require migrating existing state.\n\nIf you wish to attempt automatic migration of the state, run "terraform init -migrate-state".\nIf you wish to store the current configuration with no changes to the state, run "terraform init -reconfigure".')
    }
    if (have && !flags.reconfigure) {
      this.print(ctx, want ? `Backend configuration changed!\n\nTerraform has detected that the configuration specified for the backend\nhas changed. Terraform will now check for existing state in the backends.` : `Terraform has detected you're unconfiguring your previously set "${have.type}" backend.`)
    }
    const from = this.storeFor(have)
    const to = this.storeFor(want)
    const a = have?.type ?? 'local'
    const b = want?.type ?? 'local'
    let copied = null
    if (!flags.reconfigure && from !== to && from.state?.resources.length) {
      if (to.lock) fail('Error locking destination state', `Error message: state is locked\n${lockInfo(to.lock)}`)
      const busy = to.state && (to.state.resources.length > 0) && JSON.stringify(to.state) !== JSON.stringify(from.state)
      if (JSON.stringify(to.state) !== JSON.stringify(from.state)) {
        let yes = flags['force-copy'] ? 'yes' : null
        if (!yes) {
          this.print(ctx, 'Do you want to copy existing state to the new backend?', 'head')
          this.print(ctx, busy
            ? `  Pre-existing state was found while migrating the previous "${a}" backend to the\n  newly configured "${b}" backend. An existing non-empty state already exists in\n  the new backend. Do you want to overwrite the state in the new backend with the\n  previous state? Enter "yes" to copy and "no" to start with the existing state in\n  the newly configured "${b}" backend.\n`
            : `  Pre-existing state was found while migrating the previous "${a}" backend to the\n  newly configured "${b}" backend. No existing state was found in the newly\n  configured "${b}" backend. Do you want to copy this state to the new "${b}"\n  backend? Enter "yes" to copy and "no" to start with an empty state.\n`, 'plain')
          this.print(ctx, '  Enter a value: ', 'prompt')
          yes = (yield { message: 'Do you want to copy existing state to the new backend?', kind: 'migrate' }).trim()
          if (yes !== 'yes' && yes !== 'no') { this.print(ctx, 'State migration cancelled.', 'warn'); throw new Exit(1) }
        }
        copied = yes === 'yes'
        if (copied) { to.state = clone(from.state); if (!want) from.state = null }
      }
    }
    if (copied !== null) ctx.extra.migrated = copied
    this.meta.backend = want ? { type: want.type, config: want.config, ...(want.extra ? { extra: want.extra } : {}) } : null
    this.print(ctx, want ? `\nSuccessfully configured the backend "${want.type}"! Terraform will automatically\nuse this backend unless the backend configuration changes.` : `\n\nSuccessfully unset the backend "${have.type}". Terraform will now operate locally.`)
  }
  initModules(ctx, root, diags) {
    this.print(ctx, '\nInitializing modules...')
    const old = this.meta.modules ?? {}
    const next = {}
    for (const m of root.walk()) {
      for (const c of m.calls.values()) {
        if (!c.child) continue
        next[c.key] = c.source
        if (old[c.key] !== c.source) this.print(ctx, `- ${c.key} in ${joinPath(m.dir, c.source)}`)
      }
    }
    this.stopOnErrors(ctx, diags)
    this.meta.modules = next
  }
  initProviders(ctx, root, flags) {
    this.meta.modules ??= {}
    this.print(ctx, '\nInitializing provider plugins...')
    const lock = this.readLockFile()
    const req = this.requiredSources(root)
    if (requiredProvidersOf(root).has(BUILTIN)) this.print(ctx, `- ${BUILTIN} is built in to Terraform`)
    const chosen = []
    const diags = []
    for (const r of req.values()) {
      const short = shortSource(r.source)
      const cons = r.constraints.flatMap(parseConstraint)
      const text = r.constraints.map(formatConstraint).join(', ')
      const p = this.registry.get(r.source)
      const locked = flags.upgrade ? null : lock[r.source]
      this.print(ctx, locked ? `- Reusing previous version of ${short} from the dependency lock file` : text ? `- Finding ${short} versions matching "${text}"...` : `- Finding latest version of ${short}...`)
      if (!p) {
        diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: provider registry registry.terraform.io does not have a provider named ${r.source}\n\nAll modules should specify their required_providers so that external consumers will get the correct providers when using a module. To see which modules are currently depending on ${short}, run the following command:\n    terraform providers`))
        continue
      }
      if (locked && !satisfies(locked.version, cons)) { diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: locked provider ${r.source} ${locked.version} does not match configured version constraint ${text}; must use terraform init -upgrade to allow selection of new versions`)); continue }
      const version = locked?.version ?? p.versions.filter(v => satisfies(v, cons)).sort(compareVersions).at(-1)
      if (!version) { diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: no available releases match the given constraints ${text}`)); continue }
      chosen.push({ source: r.source, short, version, constraints: text, had: this.meta.providers[r.source] === version })
    }
    this.stopOnErrors(ctx, diags)
    let signed = false
    for (const c of chosen) {
      if (c.had) { this.print(ctx, `- Using previously-installed ${c.short} v${c.version}`); continue }
      const official = c.short.startsWith('hashicorp/')
      signed ||= !official
      this.print(ctx, `- Installing ${c.short} v${c.version}...\n- Installed ${c.short} v${c.version} (${official ? 'signed by HashiCorp' : `self-signed, key ID ${hashHex(c.source.split('/')[1], 16).toUpperCase()}`})`)
    }
    if (signed) this.print(ctx, 'Partner and community providers are signed by their developers.\nIf you\'d like to know more about provider signing, you can read about it here:\nhttps://developer.hashicorp.com/terraform/cli/plugins/signing')
    this.meta.providers = Object.fromEntries(chosen.map(c => [c.source, c.version]))
    if (!chosen.length) return
    const text = `# This file is maintained automatically by "terraform init".\n# Manual edits may be lost in future updates.\n${chosen.map(c => `\nprovider "${c.source}" {\n  version     = "${c.version}"${c.constraints ? `\n  constraints = "${c.constraints}"` : ''}\n  hashes = [\n    "h1:${hashHex(c.source + c.version, 43)}=",\n  ]\n}\n`).join('')}`.replace(/  version {5}= ("[^"]*")\n  hashes/g, '  version = $1\n  hashes')
    const before = this.files[LOCK]
    if (before === text) return
    this.files[LOCK] = text
    this.print(ctx, before === undefined
      ? '\nTerraform has created a lock file .terraform.lock.hcl to record the provider\nselections it made above. Include this file in your version control repository\nso that Terraform can guarantee to make the same selections by default when\nyou run "terraform init" in the future.'
      : '\nTerraform has made some changes to the provider dependency selections recorded\nin the .terraform.lock.hcl file. Review those changes and commit them to your\nversion control system if they represent changes you intended to make.')
  }

  * cmdOutput(ctx, flags, args) {
    if (args.length > 1) fail('Unexpected argument', 'The output command expects exactly one argument with the name of an output variable or no arguments to show all outputs.')
    const outs = this.state.outputs
    ctx.outputs = this.outputsJS()
    if (!args.length) {
      if (flags.raw) fail('Output name required', 'You must give the name of a single output value when using the -raw option.')
      if (flags.json) { this.print(ctx, JSON.stringify(Object.fromEntries(Object.entries(outs).map(([n, o]) => [n, { sensitive: !!o.sensitive, type: o.type, value: o.value }])), null, 2), 'plain'); return }
      if (!Object.keys(outs).length) { this.report(ctx, [warn('No outputs found', 'The state file either has no outputs defined, or all the defined outputs are empty. Please define an output in your configuration with the `output` keyword and run `terraform refresh` for it to become available. If you are using interpolation, please verify the interpolated value is not empty. You can use the `terraform console` command to assist.')]); return }
      this.print(ctx, outputLines(outs), 'plain')
      return
    }
    const o = outs[args[0]]
    if (!o) fail(`Output "${args[0]}" not found`, 'The output variable requested could not be found in the state file. If you recently added this to your configuration, be sure to run `terraform apply`, since the state won\'t be updated with new output variables until that command is run.')
    const v = fromJS(o.value, typeFromJSON(o.type))
    if (flags.json) this.print(ctx, JSON.stringify(o.value, null, 2), 'plain')
    else if (flags.raw) {
      if (!isPrim(v.t)) fail('Unsupported value for raw output', `The -raw option only supports strings, numbers, and boolean values, but output value "${args[0]}" is ${typeName(v.t)}.\n\nUse the -json option for machine-readable representations of output values that have complex types.`)
      this.print(ctx, convert(v, 'string').v, 'plain')
    } else this.print(ctx, formatValue(v), 'plain')
  }

  instanceText(i) {
    const def = this.registry.get(sourceOf(i.provider))?.[i.mode === 'data' ? 'dataSources' : 'resources'][i.type] ?? { attrs: Object.fromEntries(Object.keys(i.attrs).map(k => [k, { type: 'dynamic' }])) }
    return stateResourceText(i, valsOf(def, i), def.attrs)
  }
  * cmdShow(ctx, flags, args) {
    if (args.length) {
      const p = this.plans[args[0]]
      if (!p) fail('Failed to read the given file as a state or plan file', `State read error: Error loading statefile: open ${args[0]}: no such file or directory\n\nPlan read error: couldn't load the provided path as either a local plan file (open ${args[0]}: no such file or directory) or a saved cloud plan (open ${args[0]}: no such file or directory)`)
      ctx.extra.plan = p.plan
      this.print(ctx, flags.json ? JSON.stringify({ format_version: '1.2', terraform_version: TF_VERSION, resource_changes: p.plan.actions, output_changes: p.plan.outputs }) : p.lines)
      return
    }
    const st = this.backend().state
    if (flags.json) { this.print(ctx, JSON.stringify(st ? { format_version: '1.0', terraform_version: TF_VERSION, values: jsonValues(st) } : { format_version: '1.0' }), 'plain'); return }
    if (!st) { this.print(ctx, 'No state.', 'plain'); return }
    const insts = [...instancesOf(st).values()].sort(compareInst)
    if (!insts.length && !Object.keys(st.outputs).length) { this.print(ctx, 'The state file is empty. No resources are represented.', 'plain'); return }
    let out = ''
    let mod = ''
    for (const i of insts) {
      if (i.module !== mod) { out += '\n'; mod = i.module }
      out += `${this.instanceText(i)}\n\n`
    }
    const o = showOutputs(st.outputs)
    if (o) out += `\nOutputs:\n\n${o}`
    this.print(ctx, out.trimEnd(), 'plain')
  }
  * cmdState(ctx, flags, args) {
    const [sub, ...rest] = args
    const usage = () => { this.print(ctx, STATE_HELP, 'plain'); throw new Exit(1) }
    if (!['list', 'show', 'mv', 'rm', 'pull'].includes(sub)) usage()
    const b = this.backend()
    if (sub === 'pull') { if (b.state) this.print(ctx, JSON.stringify(b.state, null, 2), 'plain'); return }
    if (!b.state) {
      if (b.type === 'local' || sub !== 'list') { this.print(ctx, 'No state file was found!\n\nState management commands require a state file. Run this command\nin a directory where Terraform has been run or use the -state flag\nto point the command to a specific state location.', 'err'); throw new Exit(1) }
      return
    }
    const insts = instancesOf(b.state)
    const self = this
    const none = () => fail('No instance found for the given address!', 'This command requires that the address references one specific instance.\nTo view the available instances, use "terraform state list". Please modify\nthe address to reference a specific instance.')
    if (sub === 'list') {
      const list = [...insts.values()].sort(compareInst)
      for (const a of rest) {
        const p = parseAddress(a, 'address')
        if (!p.moduleOnly && !list.some(i => covers(a, i.address))) fail('Unknown resource', `The current state contains no resource ${a}. If you've just added this resource to the configuration, you must run "terraform apply" first to create the resource's entry in the state.`)
      }
      for (const i of list) if (!rest.length || rest.some(a => covers(a, i.address))) this.print(ctx, i.address, 'plain')
      return
    }
    if (sub === 'show') {
      if (rest.length !== 1) usage()
      parseAddress(rest[0], 'address')
      const i = insts.get(rest[0]) ?? none()
      this.print(ctx, this.instanceText(i), 'plain')
      return
    }
    ctx.cmd = 'state'
    yield* this.guarded(ctx, function* () {
      ctx.release = self.acquire(sub === 'mv' ? 'state-mv' : 'state-rm', flags)
      if (sub === 'rm') {
        if (!rest.length) usage()
        const hit = []
        for (const a of rest) { parseAddress(a, 'address'); hit.push(...[...insts.values()].filter(i => covers(a, i.address)).sort(compareInst)) }
        if (!hit.length) fail('Invalid target address', 'No matching objects found. To view the available instances, use "terraform state list". Please modify the address to reference a specific instance.')
        for (const i of hit) { self.print(ctx, `${flags['dry-run'] ? 'Would remove' : 'Removed'} ${i.address}`, 'plain'); insts.delete(i.address) }
        if (!flags['dry-run']) { self.writeState(insts, b.state.outputs); self.print(ctx, `Successfully removed ${hit.length} resource instance(s).`, 'ok') }
        return
      }
      if (rest.length !== 2) usage()
      const [from, to] = rest
      const pf = parseAddress(from, 'source address')
      const pt = parseAddress(to, 'target address')
      const hit = [...insts.values()].filter(i => i.address === from || covers(from, i.address)).sort(compareInst)
      if (!hit.length) fail('Invalid source address', `Cannot move ${from}: does not match anything in the current state.`)
      if (!!pf.moduleOnly !== !!pt.moduleOnly || (!pf.moduleOnly && (pf.mode !== pt.mode || pf.type !== pt.type))) fail('Invalid state move request', `Cannot move ${from} to ${to}: ${pf.moduleOnly || pt.moduleOnly ? 'the target must also be a module' : 'resource types don\'t match'}.`)
      const single = hit.length === 1 && hit[0].address === from
      if ([...insts.keys()].some(a => !hit.some(h => h.address === a) && (a === to || (single ? false : covers(to, a))))) fail('Invalid target address', `Cannot move to ${to}: there is already a resource instance at that address in the current state.`)
      const word = flags['dry-run'] ? 'Would move' : 'Move'
      for (const i of hit) {
        const addr = to + i.address.slice(from.length)
        const p = parseAddress(addr)
        insts.delete(i.address)
        insts.set(addr, { ...i, module: p.module, name: p.name, key: p.key, address: addr })
        self.print(ctx, `${word} "${i.address}" to "${addr}"`, 'plain')
      }
      if (flags['dry-run']) return
      const [cf, ct] = [configAddr(from), configAddr(to)]
      if (![...insts.keys()].some(a => covers(cf, configAddr(a)))) for (const i of insts.values()) i.deps = i.deps.map(d => (d === cf || d.startsWith(`${cf}.`) ? ct + d.slice(cf.length) : d))
      self.writeState(insts, b.state.outputs)
      self.print(ctx, `Successfully moved ${hit.length} object(s).`, 'ok')
    })
  }
  * taint(ctx, args, on) {
    const st = this.readState()
    const insts = instancesOf(st)
    if (args.length !== 1) fail('Wrong number of arguments', `The ${on ? 'taint' : 'untaint'} command expects exactly one argument: the address of the resource to ${on ? 'taint' : 'untaint'}.`)
    const i = insts.get(args[0]) ?? fail('No such resource instance', `There is no resource instance in the state with the address ${args[0]}.`)
    const release = this.acquire(on ? 'taint' : 'untaint', {})
    if (!on && !i.tainted) { release(); fail('Resource instance is not tainted', `Resource instance ${i.address} is not currently tainted, and so it cannot be untainted.`) }
    i.tainted = on
    this.writeState(insts, st.outputs)
    release()
    this.print(ctx, `Resource instance ${i.address} has been ${on ? 'marked as tainted' : 'successfully untainted'}.`, 'plain')
  }

  * cmdImport(ctx, flags, args) {
    ctx.cmd = 'import'
    if (args.length !== 2) fail('Wrong number of arguments', 'The import command expects two arguments: ADDR and ID.')
    const [addr, id] = args
    const p = parseAddress(addr, 'address')
    if (p.moduleOnly || p.mode === 'data') fail('Invalid address', 'A managed resource address is required. Importing into a data resource or a module is not allowed.')
    const self = this
    yield* this.guarded(ctx, function* () {
      const { root } = self.ready(ctx)
      const mod = [...root.walk()].find(m => m.addr === configAddr(p.module))
      const res = mod?.resources.get(`${p.type}.${p.name}`)
      if (!res) {
        self.print(ctx, `Error: resource address "${addr}" does not exist in the configuration.\n\nBefore importing this resource, please create its configuration in ${p.module || 'the root module'}. For example:\n\nresource "${p.type}" "${p.name}" {\n  # (resource arguments)\n}`, 'err')
        throw new Exit(1)
      }
      const { raw } = yield* self.variables(ctx, root, flags)
      ctx.release = self.acquire('OperationTypeImport', flags)
      const graph = buildGraph(root)
      self.stopOnErrors(ctx, validateConfig(root, self.registry, graph, findCycles, nodeLabel))
      const st = self.readState()
      const insts = instancesOf(st)
      const src = providerSource(mod, res.provider.name)
      const def = self.registry.get(src).resources[p.type]
      self.print(ctx, `${addr}: Importing from ID "${id}"...`, 'step')
      const { diags } = self.finalVariables(root, raw, new Evaluator({ root, registry: self.registry }))
      self.stopOnErrors(ctx, diags)
      self.print(ctx, `${addr}: Import prepared!\n  Prepared ${p.type} for import`, 'step')
      if (insts.has(addr)) fail('Resource already managed by Terraform', `Terraform is already managing a remote object for ${addr}. To import to this address you must first remove the existing object from the state.`)
      self.print(ctx, `${addr}: Refreshing state... [id=${id}]`, 'dim')
      const obj = def.virtual ? { attrs: { id }, type: p.type } : self.cloud.get(id)
      if (!obj || obj.type !== p.type) fail('Cannot import non-existent remote object', `While attempting to import an existing object to "${addr}", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.`)
      insts.set(addr, { module: p.module, mode: 'managed', type: p.type, name: p.name, key: p.key, address: addr, provider: `provider["${src}"]`, attrs: Object.fromEntries(Object.keys(def.attrs).map(n => [n, obj.attrs[n] ?? null])), sens: [], deps: [] })
      self.writeState(insts, st.outputs)
      self.print(ctx, '\nImport successful!\n\nThe resources that were imported are shown above. These resources are now in\nyour Terraform state and will henceforth be managed by Terraform.')
    })
  }
  * cmdUnlock(ctx, flags, args) {
    if (args.length !== 1) fail('Wrong number of arguments', 'Expected a single argument: LOCK_ID')
    this.ready(ctx, { allowEmpty: true, providers: false })
    const b = this.backend()
    if (b.type === 'local') { this.print(ctx, 'Local state cannot be unlocked by another process', 'err'); throw new Exit(1) }
    if (!flags.force) {
      this.print(ctx, 'Do you really want to force-unlock?', 'head')
      this.print(ctx, '  Terraform will remove the lock on the remote state.\n  This will allow local Terraform commands to modify this state, even though it\n  may still be in use. Only \'yes\' will be accepted to confirm.\n', 'plain')
      this.print(ctx, '  Enter a value: ', 'prompt')
      const a = yield { message: 'Do you really want to force-unlock?', kind: 'unlock' }
      if (a.trim() !== 'yes') { this.print(ctx, 'force-unlock cancelled.', 'warn'); throw new Exit(1) }
    }
    // The http protocol treats unlocking an unlocked state as success; s3 reports the missing lock file.
    if (b.lock ? b.lock.ID !== args[0] : b.type !== 'http') {
      this.print(ctx, `Failed to unlock state: ${b.lock ? `lock ID "${args[0]}" does not match existing lock ("${b.lock.ID}")` : `lock ID "${args[0]}" does not exist: the state is not locked`}`, 'err')
      throw new Exit(1)
    }
    b.lock = null
    this.print(ctx, 'Terraform state has been successfully unlocked!', 'ok')
    this.print(ctx, '\nThe state has been unlocked, and Terraform commands should now be able to\nobtain a new lock on the remote state.', 'ok')
  }

  * cmdProviders(ctx) {
    const { root, diags } = this.load(ctx, null)
    this.stopOnErrors(ctx, diags)
    const line = (m, r) => `provider[${r}]${[...m.required.values()].filter(x => x.source === r && x.version).map(x => ` ${formatConstraint(String(x.version))}`).join('')}`
    const walk = (m, indent) => {
      const own = [...new Set([...[...m.required.values()].map(r => r.source), ...m.providers.map(p => providerSource(m, p.name)), ...[...m.resources.values()].map(r => providerSource(m, r.provider.name))])].sort().map(s => [line(m, s)])
      const kids = [...m.calls.values()].filter(c => c.child).map(c => [`module.${c.name}`, c.child])
      const all = [...own, ...kids]
      return all.flatMap(([t, child], i) => {
        const last = i === all.length - 1
        return [`${indent}${last ? '└── ' : '├── '}${t}`, ...(child ? walk(child, `${indent}${last ? '    ' : '│   '}`) : [])]
      })
    }
    this.print(ctx, `\nProviders required by configuration:\n.\n${walk(root, '').join('\n')}\n`, 'plain')
    const st = [...new Set([...instancesOf(this.backend().state).values()].map(i => sourceOf(i.provider)))].sort()
    if (st.length) this.print(ctx, `Providers required by state:\n\n${st.map(s => `    provider[${s}]`).join('\n')}\n`, 'plain')
  }
  * cmdGraph(ctx) {
    const { root } = this.ready(ctx, { providers: false })
    const g = buildGraph(root)
    this.stopOnErrors(ctx, findCycles(g).map(c => err(`Cycle:\n${c.map(id => `  ${nodeLabel(g.nodes.get(id))}`).join('\n')}`, '')))
    const ui = uiGraph(g)
    const res = ui.nodes.filter(n => n.kind === 'resource' || n.kind === 'data').map(n => n.id).sort()
    const reach = id => { const seen = new Set(); const out = new Set(); const go = v => { for (const e of ui.edges) if (e.from === v && !seen.has(e.to)) { seen.add(e.to); if (res.includes(e.to)) out.add(e.to); else go(e.to) } }; go(id); return [...out].sort() }
    const mods = [...root.walk()].filter(m => m.addr && m.resources.size)
    const label = (r, m) => `"${r}" [label="${m ? r.slice(m.length + 1) : r}"];\n`
    const own = res.filter(r => !g.nodes.get(r).mod.addr).map(r => `  ${label(r)}`).join('')
    const clusters = mods.map(m => `  subgraph "cluster_${m.addr}" {\n    label = "${m.addr}"\n    fontname = "sans-serif"\n${[...m.resources.values()].map(r => r.addr).sort().map(r => `    ${label(r, m.addr)}`).join('')}  }\n`).join('')
    const empty = res.length ? '' : '  /* This configuration does not contain any resources.         */\n  /* For a more detailed graph, try: terraform graph -type=plan */\n'
    this.print(ctx, `digraph G {\n  rankdir = "RL";\n  node [shape = rect, fontname = "sans-serif"];\n${empty}${own}${clusters}${res.flatMap(r => reach(r).map(d => `  "${r}" -> "${d}";\n`)).join('')}}`, 'plain')
  }
  * cmdFmt(ctx, flags, args) {
    const only = args.filter(a => a !== '.')
    let changed = 0
    for (const f of Object.keys(this.files).sort()) {
      if (!/\.(tf|tfvars)$/.test(f)) continue
      if (only.length ? !only.includes(f) : f.includes('/') && !flags.recursive) continue
      const src = parseFiles({ [f]: this.files[f] })
      if (src[f].diags.length) { ctx.sources = src; this.report(ctx, src[f].diags); continue }
      const next = fmt(this.files[f])
      if (next === this.files[f]) continue
      changed++
      if (flags.list !== 'false') this.print(ctx, f, 'plain')
      if (!flags.check && flags.write !== 'false') this.files[f] = next
    }
    if (ctx.failed) throw new Exit(2)
    if (flags.check && changed) throw new Exit(3)
  }
  cmdVersion(ctx) {
    this.print(ctx, `Terraform v${TF_VERSION}\non linux_amd64${Object.entries(this.meta.providers).map(([s, v]) => `\n+ provider ${s} v${v}`).join('')}\n`, 'plain')
  }
  /** With an expression argument evaluates it once (extension); otherwise prompts until "exit". */
  * cmdConsole(ctx, text) {
    ctx.cmd = 'console'
    const { root } = this.ready(ctx)
    const { raw } = yield* this.variables(ctx, root, { var: [] })
    const vr = this.finalVariables(root, raw, new Evaluator({ root, registry: this.registry }))
    this.stopOnErrors(ctx, vr.diags)
    const ev = this.stateEvaluator(root, instancesOf(this.readState()), vr.vars)
    const evaluate = line => {
      ev.invalidate()
      this.print(ctx, formatValue(ev.eval(parseExpr(line), ev.rootInst)), 'plain')
    }
    const q = /^(['"])([\s\S]*)\1$/.exec(text.trim())
    if (text.trim()) { evaluate(q && (q[1] === "'" || q[2].includes('\\"')) ? (q[1] === '"' ? splitArgs(text)[0] : q[2]) : text); return }
    for (;;) {
      this.print(ctx, '> ', 'prompt')
      const line = (yield { message: '> ', kind: 'console' }).trim()
      ctx.lines.length = 0
      if (line === 'exit') return
      if (!line) continue
      try { evaluate(line) } catch (e) { if (!(e instanceof TfError)) throw e; this.report(ctx, e.diags); ctx.failed = false }
    }
  }

  // --- persistence
  serialize() {
    const { files, who, env, runs, meta, plans, buckets } = this
    return clone({ files, who, env, runs, meta, plans, buckets, localStates: Object.fromEntries(Object.entries(this.localStates).map(([k, b]) => [k, b.serialize()])) })
  }
  static restore(d, { registry, cloud, backends, clock } = {}) {
    const c = clone(d)
    const ws = new Workspace({ files: c.files, who: c.who, env: c.env, buckets: c.buckets, registry, cloud, backends, clock })
    Object.assign(ws, { runs: c.runs, meta: c.meta, plans: c.plans, localStates: Object.fromEntries(Object.entries(c.localStates).map(([k, b]) => [k, Backend.restore(b)])) })
    return ws
  }
}

const COMMANDS = {
  init: [Workspace.prototype.cmdInit, 'Initialize a new or existing Terraform working directory by creating\n  initial files, loading any remote state, downloading modules, etc.'],
  validate: [Workspace.prototype.cmdValidate, 'Validate the configuration files in a directory, referring only to the\n  configuration and not accessing any remote services.'],
  plan: [Workspace.prototype.cmdPlan, 'Generates a speculative execution plan, showing what actions Terraform\n  would take to apply the current configuration.\n\nOptions: -destroy -refresh-only -replace=resource -target=resource -var \'foo=bar\' -var-file=filename -out=path -input=true -lock=false'],
  apply: [Workspace.prototype.cmdApply, 'Creates or updates infrastructure according to Terraform configuration\n  files in the current directory. A saved plan file can be given as argument.\n\nOptions: -auto-approve and all options of "terraform plan" except -out'],
  destroy: [Workspace.prototype.cmdDestroy, 'Destroy Terraform-managed infrastructure. Alias for "terraform apply -destroy".'],
  output: [Workspace.prototype.cmdOutput, 'Reads an output variable from a Terraform state file and prints the value.\n\nOptions: -json -raw'],
  show: [Workspace.prototype.cmdShow, 'Reads and outputs a Terraform state or plan file in a human-readable form.\n\nOptions: -json'],
  state: [Workspace.prototype.cmdState, 'Advanced state management: list, show, mv, rm, pull.'],
  import: [Workspace.prototype.cmdImport, 'Import existing infrastructure into your Terraform state: import ADDR ID'],
  'force-unlock': [Workspace.prototype.cmdUnlock, 'Manually unlock the state for the defined configuration: force-unlock LOCK_ID\n\nOptions: -force'],
  fmt: [Workspace.prototype.cmdFmt, 'Rewrites all Terraform configuration files to a canonical format.\n\nOptions: -check -recursive -list=false -write=false'],
  providers: [Workspace.prototype.cmdProviders, 'Prints out a tree of modules annotated with their required providers.'],
  graph: [Workspace.prototype.cmdGraph, 'Produces a representation of the dependency graph in the DOT language.'],
  refresh: [Workspace.prototype.cmdRefresh, 'Update the state file to match remote systems.'],
  taint: [function* (ctx, f, a) { yield* this.taint(ctx, a, true) }, 'Marks a resource instance as tainted, so that the next plan replaces it.'],
  untaint: [function* (ctx, f, a) { yield* this.taint(ctx, a, false) }, 'Removes the "tainted" mark from a resource instance.'],
  version: [function* (ctx) { this.cmdVersion(ctx) }, 'Displays the version of Terraform and all installed plugins.'],
  console: [Workspace.prototype.cmdConsole, 'Try Terraform expressions at an interactive command prompt.'],
}
const HELP = `Usage: terraform [global options] <subcommand> [args]

The available commands for execution are listed below.
The primary workflow commands are given first, followed by
less common or more advanced commands.

Main commands:
  init          Prepare your working directory for other commands
  validate      Check whether the configuration is valid
  plan          Show changes required by the current configuration
  apply         Create or update infrastructure
  destroy       Destroy previously-created infrastructure

All other commands:
  console       Try Terraform expressions at an interactive command prompt
  fmt           Reformat your configuration in the standard style
  force-unlock  Release a stuck lock on the current workspace
  graph         Generate a Graphviz graph of the steps in an operation
  import        Associate existing infrastructure with a Terraform resource
  output        Show output values from your root module
  providers     Show the providers required for this configuration
  refresh       Update the state to match remote systems
  show          Show the current state or a saved plan
  state         Advanced state management
  taint         Mark a resource instance as not fully functional
  untaint       Remove the 'tainted' state from a resource instance
  version       Show the current Terraform version`
const STATE_HELP = `Usage: terraform [global options] state <subcommand> [options] [args]

  This command has subcommands for advanced state management.

Subcommands:
    list                List resources in the state
    mv                  Move an item in the state
    pull                Pull current state and output to stdout
    rm                  Remove instances from the state
    show                Show a resource in the state`
export const lockInfo = l => `Lock Info:\n  ID:        ${l.ID}\n  Path:      ${l.Path}\n  Operation: ${l.Operation}\n  Who:       ${l.Who}\n  Version:   ${l.Version}\n  Created:   ${l.Created}\n  Info:      ${l.Info ?? ''}`
const stamp = ms => `${new Date(ms).toISOString().replace('T', ' ').replace('Z', '000000')} +0000 UTC`
const sortKeys = o => Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1)))

function jsonValues(st) {
  const res = [...instancesOf(st).values()].sort(compareInst).map(i => ({ address: i.address, mode: i.mode, type: i.type, name: i.name, ...(i.key !== undefined ? { index: i.key } : {}), provider_name: sourceOf(i.provider), schema_version: 0, values: i.attrs, ...(i.deps.length ? { depends_on: i.deps } : {}), module: i.module }))
  const strip = ({ module, ...r }) => r // eslint-disable-line no-unused-vars
  const mods = [...new Set(res.map(r => r.module).filter(Boolean))]
  return {
    outputs: Object.fromEntries(Object.entries(st.outputs).map(([n, o]) => [n, { sensitive: !!o.sensitive, value: o.value, type: o.type }])),
    root_module: { resources: res.filter(r => !r.module).map(strip), ...(mods.length ? { child_modules: mods.map(m => ({ address: m, resources: res.filter(r => r.module === m).map(strip) })) } : {}) },
  }
}

/** Which attributes of each resource are used by changing resources or outputs (decides which drift is worth showing). */
function usedAttributes(plan, graph) {
  const out = new Map()
  const active = new Set(plan.actions.filter(a => a.action !== 'no-op' && a.res).map(a => a.res.addr))
  for (const o of plan.outputs) if (o.action !== 'no-op') active.add(`output.${o.name}`)
  const seen = new Set()
  const add = (addr, attr) => { for (const d of plan.drift) if (configAddr(d.address) === addr) { if (!out.has(d.address)) out.set(d.address, new Set()); out.get(d.address).add(attr) } }
  const visit = id => {
    if (seen.has(id)) return
    seen.add(id)
    const n = graph.nodes.get(id)
    if (!n) return
    const mod = n.kind === 'var' ? n.mod.parent : n.mod
    const it = n.item
    const exprs = n.kind === 'var' ? [n.mod.call?.args.get(it.name)?.expr] : n.kind === 'local' || n.kind === 'output' ? [it.expr] : [...[...(it.args?.values() ?? [])].map(a => a.expr), it.count?.expr, it.forEach?.expr]
    for (const t of traversals(exprs)) {
      const r = parseRef(t)
      if (r.kind !== 'resource' || !mod) continue
      add(mod.prefix + resKey(r), t.steps.slice(r.used).find(s => s.name !== undefined)?.name ?? '*')
    }
    for (const d of graph.deps.get(id)) if (!['resource', 'data'].includes(graph.nodes.get(d).kind)) visit(d)
  }
  for (const id of active) visit(id)
  return out
}

const plain = m => (m ? toJS(object(m)) : null)
function publicPlan(plan) {
  const actions = plan.actions.map(a => ({
    address: a.address, type: a.type, name: a.name, key: a.key, module: a.module, mode: a.mode, action: a.action, before: plain(a.before), after: plain(a.after),
    unknown: a.after ? paths(object(a.after), v => !v.known) : [], sensitive: [...new Set([a.before, a.after].flatMap(m => (m ? sensPaths(m) : [])))], replacePaths: a.replacePaths ?? [],
    reason: a.reason ?? null, ...(a.note ? { note: a.note } : {}), ...(a.prevAddress ? { prevAddress: a.prevAddress } : {}), ...(a.importing ? { importing: a.importing } : {}), ...(a.action === 'replace' ? { cbd: !!a.cbd } : {}),
  }))
  return {
    mode: plan.mode, actions,
    outputs: plan.outputs.map(o => ({ name: o.name, action: o.action, before: o.before ? toJS(o.before) : null, after: o.after ? toJS(o.after) : null, unknown: o.after ? paths(o.after, v => !v.known) : [], sensitive: o.sensitive, ...(o.after ? { type: typeJSON(o.after.t) } : {}) })),
    drift: plan.drift.map(d => ({ address: d.address, type: d.inst.type, name: d.inst.name, action: d.action, before: d.before, after: d.after })),
    summary: summarize(plan.actions),
  }
}
