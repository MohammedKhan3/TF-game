// The `terraform` command line: Workspace owns files, state and init metadata and runs commands as generators
// so that prompts (approval, missing variables) can pause and resume.
import { collect, consolidate, didYouMean, err, fail, locate, renderDiag, sortDiags, TfError, warn } from './diag.js'
import { applyPlan } from './apply.js'
import { BACKENDS, filesIn, ignored, joinPath, loadConfig, parseFiles, providerSource, requiredProvidersOf, TF_VERSION, unsupportedArg, unsupportedBlock } from './config.js'
import { evalExpr, NO_REFS, traversals } from './eval.js'
import { Evaluator, validateConfig } from './evaluator.js'
import { buildGraph, findCycles, nodeLabel, uiGraph } from './graph.js'
import { fmt, highlight } from './highlight.js'
import { parseExpr, parseHCL } from './parser.js'
import { unifiedDiff } from './udiff.js'
import { parseRef, resKey } from './refs.js'
import { applyMoves, beyondVars, blockedWarning, checkBlocks, outputState, Planner, refresh, sensPaths, sourceOf, targetedMoves, validateMoves, valsOf } from './plan.js'
import { classify, isApplyable, outputLines, planText, RULE, showOutputs, stateResourceText, summarize } from './planview.js'
import { BUILTIN, normalizeRegistry, shortSource, wholeObject } from './provider.js'
import { AWS_REGIONS, isKnownProvider, notHere, REAL_BACKENDS, REAL_COMMANDS, REAL_FLAGS } from './real.js'
import { formatValue } from './render.js'
import { splitArgs, splitLine } from './shell.js'
import { Backend, backendKey, Cloud, clone, compareInst, configAddr, covers, emptyState, hashHex, instancesOf, parseAddress, resourcesFrom, uuid } from './store.js'
import { compareVersions, formatConstraints, parseConstraint, satisfies } from './versions.js'
import { convert, ConvError, fromJS, isPrim, markPaths, mark, object, paths, toJS, tuple, typeFromJSON, typeJSON, typeName, unknown, str } from './types.js'

const LOCK = '.terraform.lock.hcl'
/** A values file holds only `name = value`; the first block in it is an error. */
const blockInValues = (b, file) => {
  const [name = 'name'] = b.labels
  if (b.type === 'variable') return err('Variable declaration in .tfvars file', `A .tfvars file is used to assign values to variables that have already been declared in .tf files, not to declare new variables. To declare variable "${name}", place this block in one of your .tf files, such as variables.tf.\n\nTo set a value for this variable in ${file}, use the definition syntax instead:\n    ${name} = <value>`, b.typeRange, { context: '' })
  return err(`Unexpected "${b.type}" block`, 'Blocks are not allowed here.', b.typeRange, { context: '' })
}
const freshMeta = () => ({ providers: {}, modules: null, backend: null, initialized: false })
const EPOCH = Date.UTC(2026, 0, 1)
// Options of the simulator by command; FLAG_KIND says how the value is read (default: a string). Everything else in
// REAL_FLAGS is recognised and reported as not supported.
const words = t => t.trim().split(/\s+/)
const PLANNING = 'var var-file target replace destroy refresh-only refresh input lock lock-timeout compact-warnings parallelism'
const FLAGS = Object.fromEntries(Object.entries({
  init: 'upgrade reconfigure migrate-state force-copy backend-config backend input get lock lock-timeout lockfile compact-warnings',
  validate: 'json var var-file',
  plan: `${PLANNING} out detailed-exitcode`,
  apply: `${PLANNING} auto-approve`,
  destroy: `${PLANNING} auto-approve`,
  refresh: PLANNING,
  output: 'json raw',
  show: 'json',
  fmt: 'check recursive list write diff',
  import: 'var var-file input lock lock-timeout parallelism',
  'force-unlock': 'force',
  console: 'var var-file',
  taint: 'allow-missing lock lock-timeout',
  untaint: 'allow-missing lock lock-timeout',
  'state list': 'id',
  'state mv': 'dry-run lock lock-timeout',
  'state rm': 'dry-run lock lock-timeout',
}).map(([k, v]) => [k, words(v)]))
const FLAG_KIND = {
  ...Object.fromEntries(words('allow-deferral allow-missing auto-approve backend check cloud compact-warnings destroy detailed-exitcode diff draw-cycles dry-run force force-copy get ignore-remote-version input json list lock migrate-state minimal-refresh no-tests query raw reconfigure recursive refresh refresh-only update upgrade verbose write').map(f => [f, 'bool'])),
  parallelism: 'int', 'module-depth': 'int', 'lock-timeout': 'duration',
  target: 'list', replace: 'list', 'backend-config': 'list',
}
const CONSOLE_EXPR = /^\s*(?:terraform\s+)?console\s+(?!--?[a-z][\w-]*(?:=|\s|$))(\S)/
const BOOLS = { 1: true, t: true, T: true, true: true, TRUE: true, True: true, 0: false, f: false, F: false, false: false, FALSE: false, False: false }
const TAINT = c => `The ${c} command expects exactly one argument: the address of the resource to ${c}.`
/** Number of positional arguments: [min, max, message when too few, message when too many]; a message is [summary, detail]. */
const MANY = 'Too many command line arguments'
const FEW = 'Required argument missing'
const ARITY = {
  init: [0, 0, null, ['No positional arguments are expected', 'The init command does not expect any positional arguments. Did you mean to use -chdir?']],
  validate: [0, 1, null, [MANY, 'Expected at most one positional argument.']],
  plan: [0, 0, null, [MANY, 'To specify a working directory for the plan, use the global -chdir flag.']],
  apply: [0, 1, null, [MANY, 'Expected at most one positional argument.']],
  destroy: [0, 1, null, [MANY, 'Expected at most one positional argument.']],
  refresh: [0, 0, null, [MANY, 'Expected at most one positional argument.']],
  output: [0, 1, null, ['Unexpected argument', 'The output command expects exactly one argument with the name of an output variable or no arguments to show all outputs.']],
  show: [0, 1, null, [MANY, 'Expected at most one positional argument.']],
  graph: [0, 0, null, [MANY, 'Expected no positional arguments. Did you mean to use -chdir?']],
  providers: [0, 0, null, [MANY, 'Did you mean to use -chdir?']],
  import: [2, 2, ['Wrong number of arguments', 'The import command expects two arguments: ADDR and ID.'], ['Wrong number of arguments', 'The import command expects two arguments: ADDR and ID.']],
  taint: [1, 1, [FEW, TAINT('taint')], [MANY, TAINT('taint')]],
  untaint: [1, 1, [FEW, TAINT('untaint')], [MANY, TAINT('untaint')]],
  'state show': [1, 1, [FEW, 'Exactly one argument expected: the address of a resource instance to show.'], [FEW, 'Exactly one argument expected: the address of a resource instance to show.']],
  'state mv': [2, 2, [FEW, 'Exactly two arguments expected: the source and destination addresses.'], [FEW, 'Exactly two arguments expected: the source and destination addresses.']],
  'state rm': [1, Infinity, [FEW, 'At least one address is required.'], null],
}
/** Commands that print each diagnostic followed by an empty line. */
const UI_COMMANDS = ['taint', 'untaint', 'graph', 'providers', 'version', 'console', 'state list', 'state mv', 'state rm']
/** Commands that point to their help after an argument error. */
const PROMPTS_HELP = ['validate', 'plan', 'apply', 'destroy', 'refresh', 'output', 'show', 'state show']
/** Commands may be ended early with an exit code after printing. */
class Exit extends Error { constructor(code) { super('exit'); this.code = code } }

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
    this.shellVars = {} // set but not exported
    this.buckets = o.buckets ?? null
    this.color = o.color ?? true // false: diagnostics without the box, as with -no-color
    this.runs = 0
    this.clock = o.clock ?? (() => EPOCH + this.runs * 60000)
    this.meta = freshMeta()
    this.localStates = {} // path -> Backend for the local backend
    this.plans = {} // file name -> saved plan
    this.dirs = {} // subdirectory -> {meta, localStates, plans} for -chdir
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

  /**
   * Runs a command line, which may chain commands with `&&`, `||` and `;`.
   * Returns {ok, exitCode, command, commands: [{command, exitCode}], lines, prompt?, plan?, steps?, diagnostics, outputs?}.
   */
  run(command) {
    this.abandon()
    this.runs++
    const ctx = { command, commands: [], lines: [], diagnostics: [], sources: null, extra: {}, boxed: true, code: 0 }
    return this.advance(ctx, this.chain(ctx, command))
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
    const r = gen.next(input)
    const res = { ok: !ctx.failed && (ctx.code === 0 || !!ctx.detailed), exitCode: ctx.code, command: ctx.command, commands: ctx.commands, lines: ctx.lines, diagnostics: ctx.diagnostics, ...ctx.extra }
    if (!r.done) { this.pending = { ctx, gen }; res.ok = true; res.prompt = r.value }
    if (r.done && ctx.outputs) res.outputs = ctx.outputs
    return res
  }
  /** Runs the commands of one line in order, as a shell would. */
  * chain(ctx, line) {
    // `terraform console EXPR` is an extension that takes the rest of the line as it is.
    const whole = CONSOLE_EXPR.test(line)
    const list = whole ? [{ words: splitArgs(line), op: null, raw: line }] : splitLine(line)
    if (list.unsupported || list.error) {
      this.print(ctx, list.unsupported
        ? `slate: a ${list.unsupported} is not available here, so nothing was run.\nCommands can be chained with && or with ; and text that contains special characters needs quotes.`
        : `slate: syntax error: ${list.error}`, 'err')
      ctx.failed = true
      ctx.code = 2
      return
    }
    if (!list.length) list.push({ words: [], op: null, raw: '' })
    for (const c of list) {
      if ((c.op === '&&' && ctx.code) || (c.op === '||' && !ctx.code)) continue
      ctx.commands.push({ command: c.raw, exitCode: null })
      yield* this.one(ctx, c, list.length > 1)
      ctx.commands.at(-1).exitCode = ctx.code
    }
  }
  /** Runs one command; leaves its exit code in ctx.code. */
  /** `export`, `unset` and assignments: the environment of the commands that follow. Returns an exit code. */
  shell(ctx, [name, ...args], env) {
    const set = (n, v) => { if (n in this.env || name === 'export') this.env[n] = v; else this.shellVars[n] = v }
    const bad = text => { this.print(ctx, `slate: ${name}: ${text}`, 'err'); return 1 }
    if (name === '=') { if (!this.checkEnv(ctx, env)) return 1; for (const [n, v] of env) set(n, v); return 0 }
    if (args[0]?.startsWith('-')) return bad(`the option ${args[0]} is not available here`)
    if (!args.length && name === 'export') { for (const n of Object.keys(this.env).sort()) this.print(ctx, `export ${n}='${this.env[n].replace(/'/g, "'\\''")}'`, 'plain'); return 0 }
    let code = 0
    for (const a of args) {
      const [n, v] = a.includes('=') && name === 'export' ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, null]
      if (!/^[A-Za-z_]\w*$/.test(n)) { code = bad(`\`${a}': not a valid identifier`); continue }
      if (name === 'unset') { delete this.env[n]; delete this.shellVars[n]; continue }
      const value = v ?? this.env[n] ?? this.shellVars[n]
      if (!this.checkEnv(ctx, [[n, value]])) { code = 1; continue }
      if (value !== undefined) { this.env[n] = value; delete this.shellVars[n] }
    }
    return code
  }
  /** Terraform reads more variables than the simulator does. Setting one of the others would be without effect, so it is refused. */
  checkEnv(ctx, env) {
    const other = env.find(([n]) => /^TF_(?!VAR_)/.test(n))
    if (other) this.report(ctx, [notHere(`The environment variable ${other[0]} may have a meaning for Terraform, but it`, 'It knows only TF_VAR_name.')])
    return !other
  }
  * one(ctx, { words, raw, env = [], shell }, chained) {
    Object.assign(ctx, { failed: false, code: 0, detailed: false, cmd: undefined, sources: null, compact: false, held: null, absolute: false })
    ctx.boxed = this.color && !words.some(x => /^--?no-color$/.test(x))
    if (shell) { ctx.code = this.shell(ctx, shell, env); ctx.failed = !!ctx.code; return }
    if (env.length && words[0] === 'terraform') {
      if (!this.checkEnv(ctx, env)) { ctx.failed = true; ctx.code = 1; return }
      const before = this.env
      this.env = { ...before, ...Object.fromEntries(env) }
      try { yield* this.one(ctx, { words, raw }, chained) } finally { this.env = before }
      return
    }
    if (chained && words[0] !== 'terraform') {
      this.print(ctx, `slate: ${words[0]}: only terraform commands can be chained`, 'err')
      ctx.failed = true
      ctx.code = 127
      return
    }
    try { yield* this.dispatch(ctx, words[0] === 'terraform' ? words.slice(1) : words, raw) } catch (e) {
      if (e instanceof TfError) { this.report(ctx, e.diags); ctx.code = 1 } else if (e instanceof Exit) ctx.code = e.code
      else throw e
    }
    if (ctx.failed) ctx.code ||= 1
    else if (ctx.code && !ctx.detailed) ctx.failed = true
  }

  // --- printing
  print(ctx, text, cls) { for (const t of text.split('\n')) ctx.lines.push({ text: t, cls: cls ?? classify(t) }) }
  report(ctx, given) {
    const diags = consolidate(sortDiags(given))
    if (!diags.length) return
    const located = diags.map(d => locate(d, ctx.sources))
    if (ctx.absolute) for (const l of located) if (l.file) l.file = `/slate/${l.file}` // `graph` names files by their full path
    ctx.diagnostics.push(...located)
    if (ctx.compact && !diags.some(d => d.severity === 'error')) {
      this.print(ctx, `\nWarnings:\n\n${diags.map((d, i) => `- ${d.summary}${d.range ? `\n  on ${located[i].file} line ${located[i].line}${d.similar ? ` (and ${d.similar} more)` : ''}` : ''}`).join('\n')}\n\nTo see the full warning notes, run Terraform without -compact-warnings.`, 'warn')
      return
    }
    for (const l of located) {
      ctx.lines.push(...renderDiag(l, { boxed: ctx.boxed }))
      if (l.severity === 'error') ctx.failed = true
      if (ctx.boxed && UI_COMMANDS.includes(ctx.cmd)) ctx.lines.push({ text: '', cls: 'plain' })
    }
    const help = given.find(d => d.helpFor)
    if (help) this.print(ctx, `\nFor more help on using this command, run:\n  terraform ${help.helpFor} -help`, 'dim')
  }
  /** Prints errors and stops when there are any. */
  stopOnErrors(ctx, diags) {
    if (!diags.some(d => d.severity === 'error')) return
    this.report(ctx, diags)
    throw new Exit(1)
  }

  // --- dispatch
  * dispatch(ctx, given, raw) {
    const words = [...given]
    const HELP_FLAG = ['-help', '--help', '-h']
    // Global options stand before the subcommand.
    let dir = null
    let help = false
    let version = false
    while (words[0]?.startsWith('-')) {
      const w = words.shift()
      if (w === '-chdir' || w === '-chdir=') { this.print(ctx, 'Invalid -chdir option: must include an equals sign followed by a directory path, like -chdir=example', 'err'); throw new Exit(1) }
      if (w.startsWith('-chdir=')) dir = w.slice(7)
      else if (HELP_FLAG.includes(w)) help = true
      else if (['-version', '--version', '-v'].includes(w)) version = true
      else { words.unshift(w); break }
    }
    if (dir !== null) {
      const path = joinPath('', dir)
      if (path === null || (path && !Object.keys(this.files).some(f => f.startsWith(`${path}/`)))) { this.print(ctx, `Error handling -chdir option: chdir ${dir}: no such file or directory`, 'err'); throw new Exit(1) }
      if (path) { yield* this.inDirectory(path, ws => ws.dispatch(ctx, [...(help ? ['-help'] : []), ...(version ? ['-version'] : []), ...words], raw)); return }
    }
    if (version) { this.cmdVersion(ctx); return }
    const name = words.shift()
    if (name === undefined) { this.print(ctx, HELP, 'plain'); if (help) return; throw new Exit(127) }
    const fn = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null
    if (!fn) {
      if (Object.hasOwn(REAL_COMMANDS, name)) {
        const sub = REAL_COMMANDS[name].includes(words[0]) ? ` ${words[0]}` : ''
        const why = name === 'workspace' || name === 'env' ? 'Each place in the Reach has its own state instead.' : name === 'get' ? 'Use "terraform init" to install modules.' : ''
        throw new TfError(notHere(`"terraform ${name}${sub}" is a real Terraform command, but it`, why))
      }
      this.print(ctx, `Terraform has no command named "${name}".${didYouMean(name, Object.keys(REAL_COMMANDS), Object.keys(COMMANDS))}\n\nTo see all of Terraform's top-level commands, run:\n  terraform -help\n`, 'plain')
      throw new Exit(1)
    }
    if (name === 'console' && CONSOLE_EXPR.test(raw)) { yield* this.cmdConsole(ctx, raw.replace(CONSOLE_EXPR, '$1')); return }
    // Two-word commands.
    let cmd = name
    const subs = REAL_COMMANDS[name]
    if (subs.includes(words[0])) {
      cmd = `${name} ${words.shift()}`
      if (!Object.hasOwn(SUBCOMMANDS, cmd)) throw new TfError(notHere(`"terraform ${cmd}" is a real Terraform command, but it`))
    } else if (name === 'state') {
      this.print(ctx, STATE_HELP, 'plain')
      if (help || HELP_FLAG.includes(words[0])) return
      throw new Exit(1)
    }
    if (help || words.some(a => HELP_FLAG.includes(a))) { this.commandHelp(ctx, cmd); return }
    ctx.cmd = cmd
    const { flags, args } = this.parseFlags(ctx, cmd, words)
    ctx.compact ||= !!flags['compact-warnings']
    yield* (SUBCOMMANDS[cmd] ?? fn[0]).call(this, ctx, flags, args)
  }
  commandHelp(ctx, cmd) {
    const [, text, usage] = COMMANDS[cmd] ?? [null, `See "terraform state -help" for the subcommands.`]
    const own = [...(FLAGS[cmd] ?? []), 'no-color']
    this.print(ctx, `Usage: terraform [global options] ${cmd} [options]${usage ? ` ${usage}` : ''}\n\n  ${text}\n\nOptions in this simulator (the real command may have more):\n${own.map(f => `  -${f}${FLAG_KIND[f] === 'bool' || f === 'no-color' ? '' : '=...'}`).join('\n')}`, 'plain')
  }
  /** Runs fn on a workspace for a subdirectory (-chdir). It has its own state and init data, but the same files and world. */
  * inDirectory(dir, fn) {
    const inside = f => f.startsWith(`${dir}/`)
    const files = Object.fromEntries(Object.entries(this.files).filter(([f]) => inside(f)).map(([f, t]) => [f.slice(dir.length + 1), t]))
    const own = (this.dirs[dir] ??= { meta: freshMeta(), localStates: {}, plans: {} })
    const ws = new Workspace({ files, registry: this.registry, cloud: this.cloud, backends: this.backends, who: this.who, env: this.env, buckets: this.buckets, color: this.color, clock: this.clock })
    Object.assign(ws, own, { runs: this.runs })
    try { yield* fn(ws) } finally {
      Object.assign(own, { meta: ws.meta, localStates: ws.localStates, plans: ws.plans })
      for (const f of Object.keys(this.files)) if (inside(f)) delete this.files[f]
      for (const [f, t] of Object.entries(ws.files)) this.files[`${dir}/${f}`] = t
    }
  }
  /** Reads options up to the first positional argument, as the CLI does. Throws every problem together. */
  parseFlags(ctx, cmd, given) {
    // These two are accepted anywhere on the line.
    const anywhere = ['no-color', ...(PROMPTS_HELP.includes(cmd) ? ['compact-warnings'] : [])]
    const words = given.filter(x => !anywhere.some(n => x === `-${n}` || x === `--${n}`))
    if (words.length < given.length) ctx.compact = given.some(x => /^--?compact-warnings$/.test(x))
    const known = ['no-color', ...(FLAGS[cmd] ?? [])]
    const real = REAL_FLAGS[cmd] ?? []
    const flags = { var: [], target: [], replace: [] }
    const diags = []
    const bad = d => { diags.push(err('Failed to parse command-line flags', d)); return { stop: true } }
    let i = 0
    const read = () => {
      const m = /^--?([^-=][^=]*)(?:=([\s\S]*))?$/.exec(words[i])
      if (!m) return { stop: true, end: true }
      const [, n, given] = m
      i++
      if (!known.includes(n)) {
        if (!real.includes(n)) return bad(`flag provided but not defined: -${n}`)
        throw new TfError(notHere(`The option -${n} of "terraform ${cmd}" is real, but it`))
      }
      const kind = n === 'no-color' ? 'bool' : FLAG_KIND[n]
      if (kind === 'bool') {
        if (given !== undefined && !Object.hasOwn(BOOLS, given)) return bad(`invalid boolean value ${JSON.stringify(given)} for -${n}: parse error`)
        flags[n] = given === undefined ? true : BOOLS[given]
        return {}
      }
      let v = given
      if (v === undefined) { if (i >= words.length) return bad(`flag needs an argument: -${n}`); v = words[i++] }
      if (kind === 'int' && !/^[-+]?\d+$/.test(v)) return bad(`invalid value ${JSON.stringify(v)} for flag -${n}: parse error`)
      if (kind === 'duration' && !/^[-+]?(\d+(\.\d+)?(ns|us|ms|s|m|h))+$|^0$/.test(v)) return bad(`invalid value ${JSON.stringify(v)} for flag -${n}: parse error`)
      if (n === 'var' || n === 'var-file') flags.var.push({ file: n === 'var-file', v })
      else if (kind === 'list') (flags[n] ??= []).push(v)
      else flags[n] = v
      return {}
    }
    while (i < words.length && !read().stop);
    if (words[i] === '--') i++
    const args = words.slice(i)
    const rule = ARITY[cmd]
    const problem = rule && (args.length < rule[0] ? rule[2] : args.length > rule[1] ? rule[3] : null)
    if (problem) diags.push(err(...problem))
    this.checkOptions(cmd, flags, args, diags)
    if (cmd === 'fmt' || cmd === 'force-unlock') {
      const d = diags[0]
      if (d) { this.commandHelp(ctx, cmd); this.print(ctx, `Error parsing command-line flags: ${d.detail}\n`, 'err'); throw new Exit(1) }
      if (cmd === 'force-unlock' && args.length !== 1) { this.print(ctx, 'Expected a single argument: LOCK_ID', 'err'); this.commandHelp(ctx, cmd); throw new Exit(1) }
    }
    if (cmd === 'import' && problem) { this.report(ctx, diags); this.print(ctx, ''); this.commandHelp(ctx, cmd); throw new Exit(1) }
    if (diags.length) {
      if (PROMPTS_HELP.includes(cmd)) {
        // Values given for variables are looked at as well.
        if (FLAGS[cmd]?.includes('var')) { const found = []; collect(found, () => this.givenVariables(ctx, flags)); diags.push(...found.map(d => ({ ...d, helpFor: undefined }))) }
        diags.at(-1).helpFor = cmd
      }
      throw new TfError(diags)
    }
    return { flags, args }
  }
  /** Combinations of options that make no sense together. */
  checkOptions(cmd, flags, args, diags) {
    for (const k of ['target', 'replace']) {
      flags[k] = flags[k].flatMap(t => collect(diags, () => {
        const what = k === 'target' ? 'target' : 'force-replace address'
        const p = parseAddress(t, what)
        if (k === 'replace' && p.moduleOnly) fail(`Invalid force-replace address "${t}"`, 'A resource instance address is required here. The module path must be followed by a resource instance specification.')
        if (k === 'replace' && p.mode === 'data') fail(`Invalid force-replace address "${t}"`, 'Only managed resources can be used with the -replace=... option.')
        return [p.address]
      }, []))
    }
    if (flags.destroy && flags['refresh-only']) diags.push(err('Incompatible plan mode options', 'The -destroy and -refresh-only options are mutually-exclusive.'))
    else if (flags['refresh-only'] && flags.refresh === false) diags.push(err('Incompatible refresh options', 'It doesn\'t make sense to use -refresh-only at the same time as -refresh=false, because Terraform would have nothing to do.'))
    if (cmd === 'destroy' && flags.destroy) diags.push(err('Invalid mode option', 'The -destroy option is not valid for "terraform destroy", because this command always runs in destroy mode.'))
    if (cmd === 'destroy' && flags['refresh-only']) diags.push(err('Invalid mode option', 'The -refresh-only option is not valid for "terraform destroy".'))
    if (cmd === 'init' && flags.reconfigure && flags['migrate-state']) diags.push(err('Invalid init options', 'The -migrate-state and -reconfigure options are mutually-exclusive.'))
    if (cmd === 'output' && flags.raw && flags.json) diags.push(err('Invalid output format', 'The -raw and -json options are mutually-exclusive.'))
    if (cmd === 'output' && flags.raw && !flags.json && !args.length) diags.push(err('Output name required', 'You must give the name of a single output value when using the -raw option.'))
  }

  /** What a path that is no saved plan is: null (nothing), 'directory', or how a text file fails as a state and as a plan. */
  fileKind(path) {
    const p = joinPath('', path)
    if (p === null) return null
    if (!p || Object.keys(this.files).some(f => f.startsWith(`${p}/`))) return 'directory'
    if (this.files[p] === undefined) return null
    const bad = badJSON(this.files[p])
    return {
      plan: `either a local plan file (zip: not a valid zip file) or a saved cloud plan (${bad.text})`,
      state: this.files[p] === '' ? 'no state' : `2 problems:\n\n- Unsupported state file format: The state file could not be parsed as JSON: syntax error at byte offset ${bad.at}.\n- Unsupported state file format: The state file does not have a "version" attribute, which is required to identify the format version.`,
    }
  }

  // --- configuration, backend, providers
  load(ctx, installed = this.meta.modules ?? {}) {
    ctx.sources = { ...ctx.sources, ...parseFiles(this.files) }
    const cfg = loadConfig(ctx.sources, installed)
    return cfg
  }
  /** What every command that reads the state does first: read the root module and compare its backend. full: all modules must be readable. */
  open(ctx, full = false) {
    if (full) this.givenVariables(ctx, { var: [] })
    const cfg = this.load(ctx)
    this.stopOnErrors(ctx, full ? cfg.diags : cfg.rootDiags.filter(d => !d.phase))
    this.checkBackend(cfg.root)
    return cfg
  }
  /** `state rm` and `state mv` word the errors of the backend in their own way. */
  openToChange(ctx) {
    this.givenVariables(ctx, { var: [] })
    this.stopOnErrors(ctx, this.load(ctx).diags)
    const diags = []
    collect(diags, () => this.open(ctx))
    if (!diags.length) return
    this.print(ctx, `Error loading the state: ${diags.map(d => `${d.summary}: ${d.detail}`).join('\n')}\n\nPlease ensure that your Terraform state exists and that you've\nconfigured it properly. You can use the "-state" flag to point\nTerraform at another state file.`, 'err')
    throw new Exit(1)
  }
  /** Loads the configuration for a command that needs an initialised directory. */
  ready(ctx, { allowEmpty = false, providers = true } = {}) {
    const { root, diags } = this.open(ctx)
    if (!allowEmpty && !filesIn(ctx.sources, '').length) fail('No configuration files', ctx.cmd === 'apply' ? 'Apply requires configuration to be present. Applying without a configuration would mark everything for destruction, which is normally not what is desired. If you would like to destroy everything, run \'terraform destroy\' instead.' : 'Plan requires configuration to be present. Planning without a configuration would mark everything for destruction, which is normally not what is desired. If you would like to destroy everything, run plan with the -destroy option. Otherwise, create a Terraform configuration file (.tf file) and try again.')
    this.stopOnErrors(ctx, diags)
    if (providers) this.checkProviders(root)
    return { root, warnings: diags }
  }
  unknownBackend(root, summary) {
    const { type, block } = root.backend
    if (REAL_BACKENDS.includes(type)) return notHere(`The backend "${type}" is real, but it`, 'It offers "local", "s3" and "http".', block.labelRanges[0])
    return err(summary, `There is no backend type named "${type}".`, block.labelRanges[0])
  }
  backendConfig(root, extra = [], ctxDiags = null) {
    if (!root.backend) return null
    const { type, block } = root.backend
    const spec = BACKENDS[type]
    if (!spec) throw new TfError(this.unknownBackend(root, ctxDiags ? 'Unsupported backend type' : 'Invalid backend type'))
    const diags = []
    const config = {}
    const names = Object.keys(spec)
    for (const c of block.body.blocks) diags.push(unsupportedBlock(c, spec, [], 'backend'))
    for (const [n, a] of block.body.attrs) {
      if (!(n in spec)) { diags.push(unsupportedArg(n, a, names.filter(k => !block.body.attrs.has(k)), [], `backend ${type}`)); continue }
      const v = collect(diags, () => evalExpr(a.expr, NO_REFS))
      if (!v) continue
      try { config[n] = toJS(convert(v, spec[n].replace('!', ''))) } catch (e) {
        if (!(e instanceof ConvError)) throw e
        diags.push(err('Incorrect attribute value type', `Inappropriate value for attribute "${n}": ${e.message}.`, a.expr.range))
      }
      if (config[n] === null) delete config[n]
    }
    for (const kv of extra) {
      const m = /^([\w-]+)=([\s\S]*)$/.exec(kv)
      if (!m || !(m[1] in spec)) { diags.push(err('Invalid backend configuration argument', `The backend configuration argument "${m?.[1] ?? kv}" given on the command line is not expected for the selected backend type.`)); continue }
      config[m[1]] = m[2] === 'true' ? true : m[2] === 'false' ? false : m[2]
    }
    if (diags.length) throw new TfError(diags)
    if (ctxDiags) {
      const where = n => block.body.attrs.get(n)?.expr.range ?? block.openRange
      const empty = n => config[n] !== undefined && !String(config[n]).trim()
      const invalid = (n, d) => diags.push(err('Invalid Value', d, where(n)))
      for (const n of names.filter(k => spec[k].endsWith('!'))) {
        if (n === 'region' ? !config[n] && !this.env.AWS_REGION && !this.env.AWS_DEFAULT_REGION : config[n] === undefined) diags.push(n === 'region' ? err('Missing region value', 'The "region" attribute or the "AWS_REGION" or "AWS_DEFAULT_REGION" environment variables must be set.', where(n)) : err('Missing Required Value', `The attribute "${n}" is required by the backend.\n\nRefer to the backend documentation for additional information which attributes are required.`, block.openRange))
        else if (n !== 'region' && empty(n)) invalid(n, 'The value cannot be empty or all whitespace')
      }
      if (type === 's3' && config.key) {
        if (/^\/|\/$/.test(config.key)) invalid('key', 'The value must not start or end with "/"')
        if (config.key.includes('//')) invalid('key', 'Value must not contain "//"')
      }
      if (type === 'local' && config.path === '') diags.push(err('Invalid local state file path', 'The "path" attribute value must not be empty.', where('path')))
      if (type === 'local' && config.workspace_dir === '') diags.push(err('Invalid local workspace directory path', 'The "workspace_dir" attribute value must not be empty.', where('workspace_dir')))
      if (type === 's3' && !diags.length && !config.skip_region_validation && config.region && !AWS_REGIONS.has(config.region)) diags.push(err('Invalid region value', `Invalid AWS Region: ${config.region}`, where('region')))
    }
    if (diags.length) throw new TfError(diags)
    return { type, config }
  }
  checkBackend(root) {
    const have = this.meta.backend
    const broken = []
    const want = collect(broken, () => this.backendConfig(root), null) ?? (root.backend ? { type: root.backend.type, config: {} } : null)
    if (broken.some(d => d.summary === 'Invalid backend type')) throw new TfError(broken)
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
  checkProviders(root, validating = false) {
    const lock = this.readLockFile()
    const wanted = requiredProvidersOf(root)
    wanted.delete(BUILTIN)
    // The packages of the lock file are looked up before anything else, whether the configuration needs them or not.
    const gone = Object.keys(lock).filter(s => this.meta.providers[s] !== lock[s].version).sort()
    const why = s => `there is no package for ${s} ${lock[s].version} cached in .terraform/providers`
    if (gone.length && validating) fail(gone.length === 1 ? `${gone[0]}: ${why(gone[0])}` : `missing or corrupted provider plugins:${gone.map(s => `\n  - ${s}: ${why(s)}`).join('')}`)
    if (gone.length) fail('Required plugins are not installed', `The installed provider plugins are not consistent with the packages selected in the dependency lock file:\n${gone.map(s => `  - ${s}: ${why(s)}`).join('\n')}\n\nTerraform uses external plugins to integrate with a variety of different infrastructure services. To download the plugins required for this configuration, run:\n  terraform init`)
    const absent = (list, what) => {
      const diags = list.filter(s => !lock[s]).sort().map(s => err('Missing required provider', `This ${what} requires provider ${s}, but that provider isn't available. You may be able to install it automatically by running:\n  terraform init`))
      if (diags.length) throw new TfError(diags)
    }
    if (validating) { absent([...wanted.keys()], 'configuration'); return }
    const problems = []
    for (const r of wanted.values()) {
      const l = lock[r.source]
      const now = formatConstraints(r.constraints)
      if (!l) problems.push(`  - provider ${r.source}: required by this configuration but no version is selected`)
      else if (!satisfies(l.version, r.constraints.flatMap(parseConstraint))) problems.push(`  - provider ${r.source}: ${l.constraints === now ? `version constraints "${now}" don't match the locked version selection ${l.version}` : `locked version selection ${l.version} doesn't match the updated version constraints "${now}"`}`)
    }
    if (problems.length) fail('Inconsistent dependency lock file', `The following dependency selections recorded in the lock file are inconsistent with the current configuration:\n${problems.join('\n')}\n\n${Object.keys(lock).length ? 'To update the locked dependency selections to match a changed configuration, run:\n  terraform init -upgrade' : 'To make the initial dependency selections that will initialize the dependency lock file, run:\n  terraform init'}`)
    absent([...this.requiredSources(root).keys()], 'state')
  }

  // --- state access
  acquire(operation, flags) {
    const b = this.backend()
    const locks = b.type !== 's3' || this.meta.backend?.config.use_lockfile
    if (!locks || flags.lock === false) return () => {}
    if (b.lock) {
      const l = b.lock
      const why = b.type === 'local' ? 'resource temporarily unavailable' : b.type === 'http' ? `HTTP remote state already locked:\nID=${l.ID}` : `operation error S3: PutObject, https response error StatusCode: 412, ${this.requestIds()}, api error PreconditionFailed: At least one of the pre-conditions you specified did not hold`
      fail('Error acquiring the state lock', `Error message: ${why}\n${lockInfo(l)}\n\n\nTerraform acquires a state lock to protect the state from being written\nby multiple users at the same time. Please resolve the issue above and try\nagain. For most commands, you can disable locking with the "-lock=false"\nflag, but this is not recommended.`)
    }
    const mine = this.newLock(operation, b)
    b.lock = mine
    return () => { if (b.lock === mine) b.lock = null }
  }
  /** Invented: the service names every request. */
  requestIds() { return `RequestID: ${hashHex(`request/${this.runs}`, 16).toUpperCase()}, HostID: ${hashHex(`host/${this.runs}`, 32)}` }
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
  /** Collects values from the environment, files and options. Needs no configuration. Throws for files or options that cannot be read. */
  givenVariables(ctx, flags) {
    const raw = new Map() // name -> {text? | expr?, from, src?, file?, range?}
    const diags = []
    for (const [k, v] of Object.entries(this.env)) if (k.startsWith('TF_VAR_')) raw.set(k.slice(7), { text: v, from: 'env', src: k })
    ctx.sources ??= {}
    const fromFile = (f, named) => {
      const src = parseFiles({ 'x.tfvars': this.files[f] })['x.tfvars']
      const own = Object.assign(parseHCL(this.files[f], f), { ast: src.ast })
      ctx.sources[f] = own
      if (own.diags.length) { diags.push(...own.diags); return }
      const parsed = parseHCL(this.files[f], f)
      const block = parsed.ast.blocks[0]
      if (block) { diags.push(blockInValues(block, f)); return }
      for (const [n, a] of parsed.ast.attrs) raw.set(n, { expr: a.expr, from: named ? 'named' : 'file', file: f, range: a.nameRange })
    }
    const json = Object.keys(this.files).find(f => f === 'terraform.tfvars.json' || (f.endsWith('.auto.tfvars.json') && !f.includes('/')))
    if (json) diags.push(notHere(`The values file ${json} would be read by real Terraform, but JSON`, 'Write the values in terraform.tfvars instead.'))
    if (this.files['terraform.tfvars'] !== undefined) fromFile('terraform.tfvars')
    for (const f of Object.keys(this.files).filter(x => x.endsWith('.auto.tfvars') && !x.includes('/')).sort()) fromFile(f)
    for (const { file, v } of flags.var) {
      if (file) {
        if (this.files[v] === undefined) diags.push(err('Failed to read variables file', `Given variables file ${v} does not exist.`))
        else if (v.endsWith('.json')) diags.push(notHere(`A JSON values file such as ${v} works in real Terraform, but it`))
        else fromFile(v, true)
        continue
      }
      const i = v.indexOf('=')
      const n = v.slice(0, i)
      if (i < 0) diags.push(err('Invalid -var option', `The given -var option ${JSON.stringify(v)} is not correctly specified. Must be a variable name and value separated by an equals sign, like -var="key=value".`))
      else if (n.endsWith(' ')) diags.push(err('Invalid -var option', `Variable name ${JSON.stringify(n)} is invalid due to trailing space. Did you mean -var="${n.slice(0, -1)}=${v.slice(i + 1).replace(/^ /, '')}"?`))
      else raw.set(n, { text: v.slice(i + 1), from: 'cli' })
    }
    if (diags.some(d => d.severity === 'error')) {
      if (ctx.cmd !== 'validate' && PROMPTS_HELP.includes(ctx.cmd) && FLAGS[ctx.cmd]?.includes('var')) diags.at(-1).helpFor = ctx.cmd
      throw new TfError(diags)
    }
    return raw
  }
  /** Values for names that the root module does not declare. */
  undeclared(raw, declared) {
    const diags = []
    let n = 0
    for (const [name, r] of raw) {
      if (declared.has(name)) continue
      if (r.from === 'cli') diags.push(err('Value for undeclared variable', `A variable named "${name}" was assigned on the command line, but the root module does not declare a variable of that name. To use this value, add a "variable" block to the configuration.`))
      else if (r.file && !collect([], () => evalExpr(r.expr, NO_REFS))) continue
      else if (r.file && ++n <= 2) diags.push(warn('Value for undeclared variable', `The root module does not declare a variable named "${name}" but a value was found in file "${r.file}". If you meant to use this value, add a "variable" block to the configuration.\n\nTo silence these warnings, use TF_VAR_... environment variables to provide certain "global" settings to all configurations in your organization. To reduce the verbosity of these warnings, use the -compact-warnings option.`))
    }
    if (n > 2) diags.push(warn('Values for undeclared variables', `In addition to the other similar warnings shown, ${n - 2} other variable(s) defined without being declared.`))
    return diags
  }
  /** Reads the text or expression of one value. Text for a primitive or untyped variable is taken literally. */
  parseVariable(v, r) {
    if (r.expr) return evalExpr(r.expr, NO_REFS)
    return v.literal ? str(r.text) : evalExpr(parseExpr(r.text, `<value for var.${v.name}>`), NO_REFS)
  }
  /** Yields prompts for missing values. Returns the values by name plus warnings; throws when one cannot be read or is missing. */
  * variables(ctx, root, flags, given = this.givenVariables(ctx, flags)) {
    const V = root.variables
    const raw = new Map(given)
    if (flags.input !== false) {
      for (const v of [...V.values()].filter(x => x.required && !raw.has(x.name)).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        this.print(ctx, `var.${v.name}${v.description ? `\n  ${v.description}\n` : ''}`, 'head')
        this.print(ctx, '  Enter a value: ', 'prompt')
        raw.set(v.name, { text: yield { message: `var.${v.name}`, kind: 'variable', name: v.name, description: v.description }, from: 'prompt' })
      }
    }
    const diags = []
    const out = new Map()
    for (const [name, r] of raw) if (V.has(name)) collect(diags, () => out.set(name, { ...r, val: this.parseVariable(V.get(name), r) }))
    diags.push(...this.undeclared(raw, V))
    for (const v of V.values()) if (v.required && !out.has(v.name)) diags.push(err('No value for required variable', `The root module input variable "${v.name}" is not set, and has no default value. Use a -var or -var-file command line argument to provide a value for this variable.`, v.block.hdrRange))
    if (diags.some(d => d.severity === 'error')) throw new TfError(diags)
    return { raw: out, warnings: diags }
  }
  /** Converts and validates raw variable values. */
  finalVariables(root, raw, ev) {
    const out = new Map()
    const diags = []
    const bad = new Set(root.variables.keys())
    for (const v of root.variables.values()) {
      collect(diags, () => {
        const r = raw.get(v.name)
        let val = v.default ?? null
        if (r) {
          const decl = v.block.hdrRange
          try { val = convert(r.val, v.type) } catch (e) {
            if (!(e instanceof ConvError)) throw e
            if (r.file) fail('Invalid value for input variable', `The given value is not suitable for var.${v.name} declared at ${decl.file}:${decl.start.line},${decl.start.col}-${decl.end.col}: ${e.message}.`, r.range)
            const how = r.from === 'cli' ? `set using -var="${v.name}=..."` : r.from === 'env' ? `set using the ${r.src} environment variable` : 'set using an interactive prompt'
            fail('Invalid value for input variable', `Unsuitable value for var.${v.name} ${how}: ${e.message}.`, decl)
          }
          if (val.v === null && !v.nullable) val = v.default ?? val
        }
        out.set(v.name, mark(val, v.sensitive))
      })
    }
    ev.vars = out
    for (const v of root.variables.values()) if (out.has(v.name)) collect(diags, () => { ev.checkVariable(v, out.get(v.name), ev.rootInst, undefined, v.validations.filter(c => !beyondVars(c))); bad.delete(v.name) })
    return { vars: out, diags, bad }
  }

  // --- planning
  /** Produces a serialisable plan record. mode: normal | destroy | refresh-only. */
  * makePlan(ctx, flags, mode) {
    if (flags.replace.length && mode !== 'normal') fail('Unsupported plan mode', 'Forcing resource instance replacement (with -replace=...) is allowed only in normal planning mode.')
    const given = this.givenVariables(ctx, flags)
    const { root, warnings } = this.ready(ctx, { allowEmpty: mode === 'destroy' || ctx.cmd === 'refresh', providers: false })
    const { raw, warnings: w2 } = yield* this.variables(ctx, root, flags, given)
    this.checkProviders(root)
    const release = this.acquire(ctx.cmd === 'plan' ? 'OperationTypePlan' : 'OperationTypeApply', flags)
    ctx.release = release
    const state = this.readState()
    const early = ctx.cmd === 'refresh' && !state.resources.length ? [warn('Empty or non-existent state', 'There are currently no remote objects tracked in the state, so there is nothing to refresh.')] : []
    const graph = buildGraph(root)
    const wrong = validateConfig(root, this.registry, graph, findCycles, nodeLabel)
    if (wrong.some(d => d.severity === 'error')) this.stopOnErrors(ctx, [...warnings.filter(d => d.severity === 'warning'), ...w2, ...wrong])

    const diags = [...warnings.filter(d => d.severity === 'warning'), ...w2, ...early]
    if (flags.target.length) diags.push(warn('Resource targeting is in effect', 'You are creating a plan with the -target option, which means that the result of this plan may not represent all of the changes requested by the current configuration.\n\nThe -target option is not for routine use, and is provided only for exceptional situations such as recovering from errors or mistakes, or when Terraform specifically suggests to use it as part of an error message.'))
    const vr = this.finalVariables(root, raw, new Evaluator({ root, registry: this.registry }))
    const plan = { mode, actions: [], outputs: [], drift: [] }
    let insts = instancesOf(state)
    const fail2 = d => this.finishPlan(ctx, plan, [...diags, ...d], flags, null)
    // Without any object in the state there is nothing to destroy, and the values are not looked at.
    if (vr.diags.length && (mode === 'refresh-only' || (mode === 'destroy' && state.resources.length))) return fail2(vr.diags)
    if (mode === 'normal') diags.push(...wrong.filter(d => d.summary === 'Redundant ignore_changes element'), ...vr.diags) // the rest of the configuration is still planned
    const moves = applyMoves(insts, root, diags)
    insts = moves.insts
    const { moved } = moves
    if (flags.target.length) diags.push(...targetedMoves(moved, flags.target))
    if (diags.some(d => d.severity === 'error' && !vr.diags.includes(d))) return fail2([])
    // Refresh. With -target only the targeted objects and their dependencies are read.
    const planner = new Planner({ root, graph, registry: this.registry, cloud: this.cloud, vars: vr.vars, badVars: vr.bad, prior: insts, moved, priorOutputs: state.outputs, targets: flags.target, replace: flags.replace, out: t => this.print(ctx, t, 'dim') })
    const scope = this.refreshScope(insts, graph, planner, flags.target, mode)
    const doomed = mode === 'destroy' ? this.destroyScope(insts.values(), flags.target) : null
    if (flags.refresh !== false) {
      const r = refresh(new Map([...insts].filter(([a]) => scope(a))), this.registry, this.cloud, t => this.print(ctx, t, 'dim'))
      plan.drift = r.drift
      for (const a of [...insts.keys()]) if (scope(a)) { if (r.insts.has(a)) insts.set(a, r.insts.get(a)); else insts.delete(a) }
    }
    if (mode === 'destroy') {
      for (const i of [...insts.values()].filter(x => x.mode === 'managed' && doomed(x.address))) {
        const def = this.registry.get(sourceOf(i.provider))?.resources[i.type]
        const res = graph.nodes.get(configAddr(i.address))?.item ?? null
        plan.actions.push({ ...i, def, res, action: 'delete', before: valsOf(def, i), after: null, replacePaths: [] })
        if (res?.lifecycle.preventDestroy) planner.preventDestroy(res, i.address)
      }
      plan.actions.sort(compareInst)
      // The CLI first plans the configuration as it stands. Where that already fails, there is no preview.
      if (planner.diags.length) {
        const first = new Planner({ root, graph, registry: this.registry, cloud: this.cloud, vars: vr.vars, badVars: vr.bad, prior: new Map(insts), moved, priorOutputs: state.outputs, targets: flags.target, replace: [], out: () => {} })
        const found = []
        collect(found, () => found.push(...first.run().diags))
        plan.noPreview = found.some(d => d.severity === 'error')
      }
      if (!flags.target.length) { planner.root = { outputs: new Map(), walk: () => [] }; plan.outputs = planner.outputs(); for (const [a, i] of insts) if (i.mode === 'data') insts.delete(a) }
      diags.push(...planner.diags)
    } else if (mode === 'refresh-only') {
      const ev = this.stateEvaluator(root, insts, vr.vars)
      planner.ev = ev
      plan.outputs = planner.outputs()
      diags.push(...planner.diags, ...(flags.target.length ? [] : checkBlocks(ev)))
    } else {
      const p = planner.run()
      if (planner.unread.size) ctx.lines = ctx.lines.filter(l => ![...planner.unread].some(a => l.text.startsWith(`${a}: Refreshing state...`)))
      plan.actions = p.actions
      plan.outputs = p.outputs
      diags.push(...p.diags)
      for (const a of p.actions) if (a.mode === 'data' && a.action === 'no-op') insts.set(a.address, { module: a.module, mode: 'data', type: a.type, name: a.name, key: a.key, address: a.address, provider: `provider["${providerSource(a.res.mod, a.res.provider.name)}"]`, attrs: toJS(object(a.after)), sens: sensPaths(a.after), deps: [] })
      for (const a of planner.droppedData ?? []) insts.delete(a)
    }
    const moveErrors = validateMoves(root, planner.ev)
    if (moveErrors.length) { this.stopOnErrors(ctx, [...diags.filter(d => d.severity === 'warning'), ...moveErrors]) }
    if (moves.blocked.size && !diags.some(d => d.severity === 'error')) diags.push(blockedWarning(moves.blocked))
    plan.usedAttrs = usedAttributes(plan, graph)
    const record = {
      v: 1, mode, files: { ...this.files }, modules: clone(this.meta.modules), base: { serial: state.serial, lineage: state.lineage },
      vars: Object.fromEntries([...vr.vars].map(([n, v]) => [n, { value: toJS(v), type: typeJSON(v.t), sens: paths(v, x => x.s) }])),
      prior: resourcesFrom(insts), priorOutputs: state.outputs,
    }
    if (ctx.cmd === 'refresh') {
      // Outputs are taken from the refreshed objects, not from the changes that a plan would make.
      planner.ev = this.stateEvaluator(root, insts, vr.vars)
      const outs = planner.outputs().filter(o => o.after)
      record.refreshed = { ...state.outputs, ...Object.fromEntries(outs.map(o => [o.name, outputState(o.after, o.sensitive)])) }
    }
    return this.finishPlan(ctx, plan, diags, flags, record)
  }
  refreshScope(insts, graph, planner, targets, mode) {
    if (!targets.length) return () => true
    if (mode !== 'destroy') return a => planner.targeted(a)
    // Objects without a block are linked only to each other: there the dependents of a target are read as well.
    const orphans = this.destroyScope([...insts.values()].filter(i => !graph.nodes.has(configAddr(i.address))), targets)
    return a => planner.targeted(a) || orphans(a)
  }
  /** Destroying a target also destroys everything that depends on it. */
  destroyScope(insts, targets) {
    if (!targets.length) return () => true
    const all = [...insts]
    const hit = new Set(all.map(i => i.address).filter(a => targets.some(t => covers(t, a))))
    for (let grew = true; grew;) {
      grew = false
      for (const i of all) if (!hit.has(i.address) && [...hit].some(h => i.deps.includes(configAddr(h)))) { hit.add(i.address); grew = true }
    }
    return a => hit.has(a)
  }
  /** Evaluator that answers resource references from state. */
  stateEvaluator(root, insts, vars) {
    const ev = new Evaluator({ root, registry: this.registry, vars, resourceValue: (mi, res) => {
      const def = ev.defOf(res)
      const base = mi.prefix + res.key
      const list = [...insts.values()].filter(i => i.address === base || i.address.startsWith(`${base}[`)).sort(compareInst).map(i => [i.key, wholeObject(def, valsOf(def, i))])
      if (res.count) return tuple(list.map(x => x[1]))
      if (res.forEach) return object(list)
      return list[0]?.[1] ?? wholeObject(def)
    } })
    return ev
  }
  /** Prints the plan with its diagnostics and attaches it to the result. */
  finishPlan(ctx, plan, diags, flags, record) {
    const errored = diags.some(d => d.severity === 'error')
    // After an error a plan is shown as far as it got, except where the CLI has nothing to show.
    const shown = plan.actions.some(a => a.action !== 'no-op') || plan.outputs.some(o => o.action !== 'no-op')
    if (ctx.cmd === 'refresh') {
      this.report(ctx, diags)
      if (errored) throw new Exit(1)
      return record
    }
    if (!errored || (ctx.cmd === 'plan' ? plan.mode !== 'destroy' || (!plan.noPreview && plan.actions.length > 0) : shown)) this.print(ctx, planText(plan, valsOf, errored))
    const pub = publicPlan(plan)
    ctx.extra.plan = pub
    // Without a question to answer, the CLI keeps the warnings until the work is done. Failed checks are then evaluated again.
    const asks = isApplyable(plan) && !flags['auto-approve']
    if (!errored && ['apply', 'destroy'].includes(ctx.cmd) && !asks) ctx.held = diags.filter(d => !d.check)
    else this.report(ctx, diags)
    if (errored) throw new Exit(1)
    record.targeted = flags.target.length > 0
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
    const vars = new Map(Object.entries(record.vars).map(([n, v]) => [n, markPaths(fromJS(v.value, typeFromJSON(v.type)), v.sens)]))
    if (record.mode === 'refresh-only') {
      const outs = Object.fromEntries(record.outputs.filter(o => o.action !== 'delete').map(o => [o.name, { value: o.after, type: o.type, ...(o.sensitive ? { sensitive: true } : {}) }]))
      // Outputs that -target left out of the plan stay as they are.
      this.writeState(prior, Object.fromEntries(Object.entries({ ...(record.targeted ? record.priorOutputs : {}), ...outs }).sort((a, b) => (a[0] < b[0] ? -1 : 1))))
      ctx.extra.steps = []
      return { counts: { import: 0, add: 0, change: 0, destroy: 0 }, diags: record.targeted ? [] : checkBlocks(this.stateEvaluator(root, prior, vars)) }
    }
    const r = applyPlan({ root, targeted: record.targeted, graph: buildGraph(root), registry: this.registry, cloud: this.cloud, vars, prior, actions: record.actions, outputs: record.outputs, priorOutputs: record.priorOutputs, out: t => this.print(ctx, t, 'step') })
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
      this.print(ctx, `\n${title}`, 'head')
      this.print(ctx, `${body}\n`, 'plain')
      this.print(ctx, '  Enter a value: ', 'prompt')
      if (flags.input === false) { this.print(ctx, ''); fail('error asking for approval: EOF') }
      const a = yield { message: title, kind: 'approve' }
      if (a.replace(/\r?\n$/, '') !== 'yes') { this.print(ctx, `${mode === 'destroy' ? 'Destroy' : 'Apply'} cancelled.`, 'warn'); throw new Exit(1) }
    }
    const r = this.applyRecord(ctx, record)
    const incomplete = record.targeted ? [warn('Applied changes may be incomplete', 'The plan was created with the -target option in effect, so some changes requested in the configuration may have been ignored and the output values may not be fully updated. Run the following command to verify that no other changes are pending:\n    terraform plan\n\nNote that the -target option is not suitable for routine use, and is provided only for exceptional situations such as recovering from errors or mistakes, or when Terraform specifically suggests to use it as part of an error message.')] : []
    this.report(ctx, [...(ctx.held ?? []), ...incomplete, ...r.diags])
    ctx.outputs = this.outputsJS()
    if (ctx.failed) throw new Exit(1)
    const c = r.counts
    if (ctx.cmd === 'destroy') this.print(ctx, `\nDestroy complete! Resources: ${c.destroy} destroyed.`)
    else this.print(ctx, `\nApply complete! Resources: ${c.import ? `${c.import} imported, ` : ''}${c.add} added, ${c.change} changed, ${c.destroy} destroyed.`)
    // `destroy` never lists outputs, not even those that -target left in the state; `apply -destroy` does.
    const outs = ctx.cmd === 'destroy' ? {} : this.state.outputs
    if (Object.keys(outs).length) this.print(ctx, `\nOutputs:\n\n${outputLines(outs)}`)
  }
  outputsJS() { return Object.fromEntries(Object.entries(this.state.outputs).map(([n, o]) => [n, o.value])) }
  * guarded(ctx, fn) { try { yield* fn() } finally { ctx.release?.(); ctx.release = null } }

  // --- commands
  * cmdPlan(ctx, flags, args) {
    const self = this
    yield* this.guarded(ctx, function* () {
      const rec = yield* self.makePlan(ctx, flags, flags.destroy ? 'destroy' : flags['refresh-only'] ? 'refresh-only' : 'normal')
      if (flags.out) self.plans[flags.out] = rec
      if (flags['detailed-exitcode'] && rec.applyable) { ctx.code = 2; ctx.detailed = true }
      if (!rec.applyable) return
      self.print(ctx, `\n${RULE}\n`, 'dim')
      if (flags.out) self.print(ctx, `Saved the plan to: ${flags.out}\n\nTo perform exactly these actions, run the following command to apply:\n    terraform apply ${JSON.stringify(flags.out)}`)
      else self.print(ctx, 'Note: You didn\'t use the -out option to save this plan, so Terraform can\'t\nguarantee to take exactly these actions if you run "terraform apply" now.', 'dim')
    })
  }
  * cmdApply(ctx, flags, args) {
    const mode = flags.destroy ? 'destroy' : flags['refresh-only'] ? 'refresh-only' : 'normal'
    const self = this
    yield* this.guarded(ctx, function* () {
      if (!args.length) { yield* self.execute(ctx, flags, mode, yield* self.makePlan(ctx, flags, mode)); return }
      const given = self.givenVariables(ctx, flags)
      const rec = self.plans[args[0]]
      if (!rec) {
        const what = self.fileKind(args[0])
        fail(`Failed to load "${args[0]}" as a plan file`, what === 'directory' ? 'The specified path is a directory, not a plan file. You can use the global -chdir flag to use this directory as the configuration root.' : what ? `Error: couldn't load the provided path as ${what.plan}` : `Error: stat ${args[0]}: no such file or directory`)
      }
      if (ctx.cmd === 'destroy') fail('Destroy can\'t be called with a plan file', `If this plan was created using plan -destroy, apply it using:\n  terraform apply ${JSON.stringify(args[0])}`)
      const { root } = self.ready(ctx)
      if (flags.destroy && rec.mode !== 'destroy') ctx.modeWarning = warn("Can't change plan mode when applying a saved plan", 'The -destroy flag was supplied to the apply command, but the plan file was not created with the -destroy flag. This flag will be ignored and won\'t influence the apply operation.')
      ctx.release = self.acquire('OperationTypeApply', flags)
      const now = self.readState()
      if (now.serial !== rec.base.serial || now.lineage !== rec.base.lineage) fail('Saved plan is stale', 'The given plan file can no longer be applied because the state was changed by another operation after the plan was created.')
      const undeclared = self.undeclared(given, root.variables)
      ctx.held = [...(ctx.modeWarning ? [ctx.modeWarning] : []), ...undeclared.filter(d => d.severity === 'warning')]
      const diags = undeclared.filter(d => d.severity === 'error')
      for (const [n, g] of given) {
        const planned = rec.vars[n]
        if (!planned || !['cli', 'named'].includes(g.from)) continue
        const val = collect(diags, () => toJS(convert(self.parseVariable(root.variables.get(n), g), root.variables.get(n).type)))
        const show = x => (planned.sens.length ? '(sensitive value)' : JSON.stringify(x))
        if (val !== undefined && JSON.stringify(val) !== JSON.stringify(planned.value)) diags.push(err('Can\'t change variable when applying a saved plan', `The variable ${n} cannot be set using the -var and -var-file options when applying a saved plan file, because a saved plan includes the variable values that were set when it was created. The saved plan specifies ${show(planned.value)} as the value whereas during apply the value ${show(val)} was ${g.from === 'cli' ? 'set using the -var option' : 'set from a file'}. To declare an ephemeral variable which is not saved in the plan file, use ephemeral = true.`, root.variables.get(n).block.hdrRange))
      }
      self.stopOnErrors(ctx, diags)
      ctx.extra.plan = rec.plan
      yield* self.execute(ctx, { ...flags, saved: true }, rec.mode, clone(rec))
    })
  }
  * cmdDestroy(ctx, flags, args) { yield* this.cmdApply(ctx, { ...flags, destroy: true }, args) }
  /** A refresh is a normal plan of which only the refreshed state is kept. */
  * cmdRefresh(ctx, flags) {
    const self = this
    yield* this.guarded(ctx, function* () {
      const rec = yield* self.makePlan(ctx, flags, 'normal')
      self.writeState(instancesOf({ resources: rec.prior }), Object.fromEntries(Object.entries(rec.refreshed).sort((a, b) => (a[0] < b[0] ? -1 : 1))))
      ctx.extra.steps = []
      const outs = self.state.outputs
      if (Object.keys(outs).length) self.print(ctx, `\nOutputs:\n\n${outputLines(outs)}`)
    })
  }
  * cmdValidate(ctx, flags, args) {
    const dir = args.length ? joinPath('', args[0]) : ''
    if (dir === null || (dir && !Object.keys(this.files).some(f => f.startsWith(`${dir}/`)))) fail('Failed to read module directory', `Module directory ${args[0]} does not exist or cannot be read.`)
    const given = this.givenVariables(ctx, flags)
    ctx.sources = { ...ctx.sources, ...parseFiles(this.files) }
    const { root, diags } = loadConfig(ctx.sources, this.meta.modules ?? {}, dir)
    // A value in a file must be a constant, whether or not anything uses it.
    for (const r of given.values()) if (r.file) collect(diags, () => evalExpr(r.expr, NO_REFS))
    if (!diags.some(d => d.severity === 'error')) diags.push(...this.undeclared(given, root.variables))
    if (!diags.some(d => d.severity === 'error')) {
      if (root.backend && !BACKENDS[root.backend.type]) diags.push(this.unknownBackend(root, 'Unsupported backend type'))
      collect(diags, () => this.checkProviders(root, true))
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
    this.print(ctx, `Success! The configuration is valid${diags.length ? ', but there were some validation warnings\nas shown above.' : '.'}\n`)
  }

  * cmdInit(ctx, flags) {
    const given = this.givenVariables(ctx, flags)
    const sources = { ...ctx.sources, ...parseFiles(this.files) }
    ctx.sources = sources
    if (!filesIn(sources, '').length) {
      this.print(ctx, 'Terraform initialized in an empty directory!\n\nThe directory has no Terraform configuration files. You may begin working\nwith Terraform immediately by creating Terraform configuration files.')
      return
    }
    const { root, diags, rootDiags } = loadConfig(sources)
    const unreadable = []
    if (!rootDiags.some(d => d.severity === 'error')) for (const [n, r] of given) if (root.variables.has(n)) collect(unreadable, () => this.parseVariable(root.variables.get(n), r))
    const backend = flags.backend !== false
    if (backend && !unreadable.length) this.print(ctx, 'Initializing the backend...')
    const early = [...rootDiags.filter(d => d.severity === 'error' && d.phase !== 'modules'), ...unreadable]
    const core = early.filter(d => d.fatal)
    const wrong = []
    if (backend && !unreadable.length && !core.length) {
      try { yield* this.initBackend(ctx, root, flags) } catch (e) {
        if (!(e instanceof TfError)) throw e
        wrong.push(...e.diags)
        if (ctx.lines.at(-1)?.text === '') ctx.lines.pop()
      }
    }
    // With modules to install, the errors come from the installer, which has no introduction.
    if (root.calls.size && !core.length && !unreadable.length) this.initModules(ctx, root, diags)
    if (early.length) {
      ctx.lines.push({ text: '', cls: 'plain' })
      if (!core.length) {
        const intro = err('Terraform encountered problems during initialisation, including problems with the configuration, described below.', 'The Terraform configuration must be valid before initialization so that Terraform can determine which modules and providers need to be installed.')
        if (wrong.some(d => !d.range)) { this.report(ctx, wrong.filter(d => !d.range)); wrong.splice(0, wrong.length, ...wrong.filter(d => d.range)) }
        this.report(ctx, [intro])
        // The introduction is not a problem of its own.
        ctx.diagnostics.pop()
        ctx.lines.splice(0, ctx.lines.length, ...ctx.lines.flatMap(l => (/^(│ )?Error: Terraform encountered problems/.test(l.text) ? [{ ...l, text: l.text.replace(/ with the configuration, described below\.$/, '') }, { ...l, text: `${/^│ /.test(l.text) ? '│ ' : ''}with the configuration, described below.` }] : [l])))
        ctx.lines.push({ text: '', cls: 'plain' })
      }
      this.report(ctx, core.length ? core : [...wrong, ...early])
      throw new Exit(1)
    }
    if (wrong.length) { ctx.lines.push({ text: '', cls: 'plain' }); throw new TfError(wrong) }
    this.initProviders(ctx, root, flags)
    this.meta.initialized = true
    this.report(ctx, [...(ctx.extraDiags ?? []), ...diags.filter(d => d.severity === 'warning'), ...this.undeclared(given, root.variables).filter(d => d.severity === 'warning')])
    this.print(ctx, '\nTerraform has been successfully initialized!\n\nYou may now begin working with Terraform. Try running "terraform plan" to see\nany changes that are required for your infrastructure. All Terraform commands\nshould now work.\n\nIf you ever set or change modules or backend configuration for Terraform,\nrerun this command to reinitialize your working directory. If you forget, other\ncommands will detect it and remind you to do so if necessary.')
  }
  * initBackend(ctx, root, flags) {
    let want
    try { want = this.backendConfig(root, flags['backend-config'] ?? [], []) } catch (e) { ctx.lines.push({ text: '', cls: 'plain' }); throw e }
    if (!want && flags['backend-config']) ctx.extraDiags = [warn('Missing backend configuration', '-backend-config was used without a "backend" block in the configuration.\n\nIf you intended to override the default local backend configuration,\nno action is required, but you may add an explicit backend block to your\nconfiguration to clear this warning:\n\nterraform {\n  backend "local" {}\n}\n\nHowever, if you intended to override a defined backend, please verify that\nthe backend configuration is present and valid.\n')]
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
    this.print(ctx, `${ctx.lines.length ? '\n' : ''}Initializing modules...`)
    const old = this.meta.modules ?? {}
    const next = {}
    for (const m of root.walk()) {
      for (const c of m.calls.values()) {
        if (c.unreadable !== undefined) this.print(ctx, `- ${c.key} in ${c.unreadable}`)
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
    this.print(ctx, `${ctx.lines.length ? '\n' : ''}Initializing provider plugins...`)
    const lock = this.readLockFile()
    const req = this.requiredSources(root)
    if (requiredProvidersOf(root).has(BUILTIN)) this.print(ctx, `- ${BUILTIN} is built in to Terraform`)
    const chosen = []
    const diags = []
    for (const r of req.values()) {
      const short = shortSource(r.source)
      const cons = r.constraints.flatMap(parseConstraint)
      const text = formatConstraints(r.constraints)
      const p = this.registry.get(r.source)
      const tail = `\n\nTo see which modules are currently depending on ${short} and what versions are specified, run the following command:\n    terraform providers`
      const locked = flags.upgrade ? null : lock[r.source]
      this.print(ctx, locked ? `- Reusing version ${locked.version} of ${short} from the dependency lock file` : text ? `- Finding ${short} versions matching "${text}"...` : `- Finding latest version of ${short}...`)
      if (!p) {
        if (isKnownProvider(short)) { diags.push(notHere(`${short} is a real provider, but it`, 'This simulation has no connection to the services behind it and offers only the providers of the Reach.')); continue }
        const [host, namespace, type] = r.source.split('/')
        if (host === 'github.com') { diags.push(err('Invalid provider registry host', `The given source address ${JSON.stringify(r.source)} specifies a GitHub repository rather than a Terraform provider. Refer to the documentation of the provider to find the correct source address to use.`)); continue }
        // Within the Reach the answer of the registry is certain; about any other name only the limit of the simulator is.
        const own = [...this.registry.keys()].filter(s => s !== BUILTIN).map(s => s.split('/'))
        if (host === 'registry.terraform.io' && own.some(o => o[1] === namespace || (namespace === 'hashicorp' && o[2] === type))) {
          const other = namespace === 'hashicorp' && [...req.keys()].find(s => s !== r.source && s.split('/')[2] === type)
          diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: provider registry ${host} does not have a provider named ${r.source}\n\n${other ? `Did you intend to use ${shortSource(other)}? If so, you must specify that source address in each module which requires that provider.` : 'All modules should specify their required_providers so that external consumers will get the correct providers when using a module.'} To see which modules are currently depending on ${short}, run the following command:\n    terraform providers`))
          continue
        }
        diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: this simulator has no provider named ${r.source}. It offers only the providers of the Reach and has no connection to the real registry.\n\nAll modules should specify their required_providers so that external consumers will get the correct providers when using a module. To see which modules are currently depending on ${short}, run the following command:\n    terraform providers`))
        continue
      }
      if (locked && !satisfies(locked.version, cons)) { diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: locked provider ${r.source} ${locked.version} does not match configured version constraint ${text}; must use terraform init -upgrade to allow selection of new versions${tail}`)); continue }
      const version = locked?.version ?? p.versions.filter(v => satisfies(v, cons)).sort(compareVersions).at(-1)
      if (!version) { diags.push(err('Failed to query available provider packages', `Could not retrieve the list of available versions for provider ${short}: no available releases match the given constraints ${text}${tail}`)); continue }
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
    if (flags.lockfile === 'readonly') fail('Provider dependency changes detected', 'Changes to the required provider dependencies were detected, but the lock file is read-only. To use and record these requirements, run "terraform init" without the "-lockfile=readonly" flag.')
    this.files[LOCK] = text
    this.print(ctx, before === undefined
      ? '\nTerraform has created a lock file .terraform.lock.hcl to record the provider\nselections it made above. Include this file in your version control repository\nso that Terraform can guarantee to make the same selections by default when\nyou run "terraform init" in the future.'
      : '\nTerraform has made some changes to the provider dependency selections recorded\nin the .terraform.lock.hcl file. Review those changes and commit them to your\nversion control system if they represent changes you intended to make.')
  }

  * cmdOutput(ctx, flags, args) {
    this.open(ctx)
    const outs = this.state.outputs
    ctx.outputs = this.outputsJS()
    if (!args.length) {
      if (flags.json) { this.print(ctx, JSON.stringify(Object.fromEntries(Object.entries(outs).map(([n, o]) => [n, { sensitive: !!o.sensitive, type: o.type, value: o.value }])), null, 2), 'plain'); return }
      if (!Object.keys(outs).length) { this.report(ctx, [warn('No outputs found', NO_OUTPUTS)]); return }
      this.print(ctx, outputLines(outs), 'plain')
      return
    }
    if (!Object.keys(outs).length) { this.report(ctx, [warn('No outputs found', NO_OUTPUTS)]); return }
    const o = outs[args[0]]
    if (!o) fail(`Output "${args[0]}" not found`, 'The output variable requested could not be found in the state file. If you recently added this to your configuration, be sure to run `terraform apply`, since the state won\'t be updated with new output variables until that command is run.')
    const v = fromJS(o.value, typeFromJSON(o.type))
    if (flags.json) this.print(ctx, JSON.stringify(o.value), 'plain')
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
      const what = p ? null : this.fileKind(args[0])
      if (what) {
        const [state, plan] = what === 'directory'
          ? [`Failed to read state file: The state file could not be read: read ${args[0]}: is a directory`, `either a local plan file (read ${args[0]}: is a directory) or a saved cloud plan (read ${args[0]}: is a directory)`]
          : [what.state, what.plan]
        fail('Failed to read the given file as a state or plan file', `State read error: Error reading ${args[0]} as a statefile: ${state}\n\nPlan read error: couldn't load the provided path as ${plan}`)
      }
      if (!p) fail('Failed to read the given file as a state or plan file', `State read error: Error loading statefile: open ${args[0]}: no such file or directory\n\nPlan read error: couldn't load the provided path as either a local plan file (open ${args[0]}: no such file or directory) or a saved cloud plan (open ${args[0]}: no such file or directory)`)
      ctx.extra.plan = p.plan
      this.print(ctx, flags.json ? JSON.stringify({ format_version: '1.2', terraform_version: TF_VERSION, resource_changes: p.plan.actions, output_changes: p.plan.outputs }) : p.lines)
      return
    }
    this.open(ctx)
    this.givenVariables(ctx, { var: [] })
    const st = this.backend().state
    if (flags.json) { this.print(ctx, JSON.stringify(st ? { format_version: '1.0', terraform_version: TF_VERSION, values: jsonValues(st) } : { format_version: '1.0' }), 'plain'); return }
    if (!st) { this.print(ctx, 'No state.', 'plain'); return }
    const insts = [...instancesOf(st).values()].sort(compareInst)
    if (!insts.length && !Object.keys(st.outputs).length) { this.print(ctx, 'The state file is empty. No resources are represented.', 'plain'); return }
    // As in the CLI: a blank line between objects, two before a module, none where only sibling modules came before.
    let out = ''
    let mod = null
    for (const i of insts) {
      if (i.module === mod) out += '\n'
      else if (insts.some(x => x.module === '' ? i.module !== '' : i.module.startsWith(`${x.module}.`))) out += '\n\n'
      mod = i.module
      out += `${this.instanceText(i)}\n`
    }
    const o = showOutputs(st.outputs)
    if (o) out += `\n\nOutputs:\n\n${o}`
    this.print(ctx, out.trimEnd(), 'plain')
  }
  /** State instances for a state subcommand; ends the command when there is no state at all. */
  stateInsts(ctx) {
    const b = this.backend()
    if (b.state) return instancesOf(b.state)
    if (ctx.cmd === 'state show') fail(NO_STATE, '')
    this.print(ctx, NO_STATE, 'err')
    throw new Exit(1)
  }
  /** Instances that an address stands for. */
  lookup(insts, text, allowMissing) {
    const p = stateAddress(text)
    const hit = [...insts.values()].filter(i => covers(text, i.address)).sort(compareInst)
    if (hit.length || allowMissing) return hit
    if (p.moduleOnly) fail('Unknown module', `The current state contains no module at ${text}. If you've just added this module to the configuration, you must run "terraform apply" first to create the module's entry in the state.`)
    const family = [...insts.values()].some(i => configAddr(i.address) === configAddr(text))
    if (p.key !== undefined || family) fail('Unknown resource instance', `The current state contains no resource instance ${text}. If you've just added its resource to the configuration or have changed the count or for_each arguments, you must run "terraform apply" first to update the resource's entry in the state.`)
    return fail('Unknown resource', `The current state contains no resource ${text}. If you've just added this resource to the configuration, you must run "terraform apply" first to create the resource's entry in the state.`)
  }
  * statePull(ctx) { this.open(ctx, true); const b = this.backend(); if (b.state) this.print(ctx, JSON.stringify(b.state, null, 2), 'plain') }
  * stateList(ctx, flags, args) {
    this.open(ctx)
    if (!this.backend().state && this.backend().type !== 'local') return
    const insts = this.stateInsts(ctx)
    const diags = []
    const list = args.length ? args.flatMap(a => collect(diags, () => this.lookup(insts, a), [])) : [...insts.values()].sort(compareInst)
    this.stopOnErrors(ctx, diags)
    for (const i of list) if (flags.id === undefined || i.attrs.id === flags.id) this.print(ctx, i.address, 'plain')
  }
  * stateShow(ctx, flags, args) {
    this.open(ctx)
    let p = null
    try { p = parseAddress(args[0], 'address') } catch (e) { if (!(e instanceof TfError)) throw e }
    if (!p || p.moduleOnly) fail(`Error parsing instance address: ${args[0]}\n\nThis command requires that the address references one specific instance.\nTo view the available instances, use "terraform state list". Please modify\nthe address to reference a specific instance.`)
    this.stopOnErrors(ctx, this.load(ctx).diags)
    const i = this.stateInsts(ctx).get(args[0])
    if (!i) fail('No instance found for the given address!', 'This command requires that the address references one specific instance.\nTo view the available instances, use "terraform state list". Please modify\nthe address to reference a specific instance.')
    this.print(ctx, this.instanceText(i), 'plain')
  }
  * stateRm(ctx, flags, args) {
    const self = this
    yield* this.guarded(ctx, function* () {
      self.openToChange(ctx)
      ctx.release = self.acquire('state-rm', flags)
      const insts = self.stateInsts(ctx)
      const diags = []
      const hit = args.flatMap(a => collect(diags, () => self.lookup(insts, a, true), []))
      self.stopOnErrors(ctx, diags)
      for (const i of hit) { self.print(ctx, `${flags['dry-run'] ? 'Would remove' : 'Removed'} ${i.address}`, 'plain'); insts.delete(i.address) }
      if (flags['dry-run']) { if (!hit.length) self.print(ctx, 'Would have removed nothing.', 'plain'); return }
      if (!hit.length) fail('Invalid target address', 'No matching objects found. To view the available instances, use "terraform state list". Please modify the address to reference a specific instance.')
      self.writeState(insts, self.state.outputs)
      self.print(ctx, `Successfully removed ${hit.length} resource instance(s).`, 'ok')
    })
  }
  * stateMv(ctx, flags, [from, to]) {
    const self = this
    yield* this.guarded(ctx, function* () {
      self.openToChange(ctx)
      ctx.release = self.acquire('state-mv', flags)
      const insts = self.stateInsts(ctx)
      const diags = []
      const pf = collect(diags, () => stateAddress(from))
      const pt = collect(diags, () => stateAddress(to))
      self.stopOnErrors(ctx, diags)
      const hit = [...insts.values()].filter(i => covers(from, i.address)).sort(compareInst)
      if (!hit.length) fail('Invalid source address', `Cannot move ${from}: does not match anything in the current state.`)
      if (pf.moduleOnly && !pt.moduleOnly) fail('Invalid target address', `Cannot move ${from} to ${to}: the target must also be a module.`)
      if (!pf.moduleOnly && pt.moduleOnly) fail('Invalid target address', `Cannot move ${from} to ${to}: the target must also be a resource instance.`)
      const single = hit.length === 1 && hit[0].address === from
      if (!pf.moduleOnly && !single && pt.key !== undefined) fail('Invalid target address', `Cannot move ${from} to ${to}: the source is a whole resource (not a resource instance) so the target must also be a whole resource.`)
      if (!pf.moduleOnly && (pf.mode !== pt.mode || pf.type !== pt.type)) fail('Invalid state move request', `Cannot move ${from} to ${to}: ${pf.mode !== pt.mode ? `a ${pf.mode} resource can be moved only to another ${pf.mode} resource address` : 'resource types don\'t match'}.`)
      if ([...insts.keys()].some(a => (from === to || !hit.some(h => h.address === a)) && (a === to || (single ? false : covers(to, a))))) {
        if (pf.moduleOnly) { self.print(ctx, 'Error moving state: destination module already exists\n\nPlease ensure your addresses and state paths are valid. No\nstate was persisted. Your existing states are untouched.', 'err'); throw new Exit(1) }
        fail('Invalid target address', `Cannot move to ${to}: there is already a resource${single ? ' instance' : ''} at that address in the current state.`)
      }
      const dry = !!flags['dry-run']
      // One line for each moved object: a module, a whole resource, or a single instance.
      const units = pf.moduleOnly ? [...new Set(hit.map(i => i.module))].sort((a, b) => (a < b ? -1 : 1)) : [from]
      for (const u of units) self.print(ctx, `${dry ? 'Would move' : 'Move'} ${JSON.stringify(u)} to ${JSON.stringify(to + u.slice(from.length))}`, 'plain')
      if (dry) return
      for (const i of hit) {
        const addr = to + i.address.slice(from.length)
        const p = parseAddress(addr)
        insts.delete(i.address)
        insts.set(addr, { ...i, module: p.module, name: p.name, key: p.key, address: addr })
      }
      const [cf, ct] = [configAddr(from), configAddr(to)]
      if (![...insts.keys()].some(a => covers(cf, configAddr(a)))) for (const i of insts.values()) i.deps = i.deps.map(d => (d === cf || d.startsWith(`${cf}.`) ? ct + d.slice(cf.length) : d))
      self.writeState(insts, self.state.outputs)
      self.print(ctx, `Successfully moved ${units.length} object(s).`, 'ok')
    })
  }
  * taint(ctx, flags, [text], on) {
    const p = stateAddress(text)
    if (p.moduleOnly) fail('Invalid address', 'A resource instance address is required here. The module path must be followed by a resource instance specification.', ADDRESS_LINE)
    if (p.mode === 'data' && on) { this.print(ctx, `Resource instance ${text} cannot be tainted`, 'err'); throw new Exit(1) }
    const self = this
    yield* this.guarded(ctx, function* () {
      self.open(ctx, on)
      ctx.release = self.acquire(on ? 'taint' : 'untaint', flags)
      const st = self.readState()
      const insts = instancesOf(st)
      const i = insts.get(text)
      if (!i) {
        if (flags['allow-missing']) { self.report(ctx, [warn('No such resource instance', `Resource instance ${text} was not found, but this is not an error because -allow-missing was set.`)]); return }
        fail('No such resource instance', insts.size || Object.keys(st.outputs).length
          ? `There is no resource instance in the state with the address ${text}. If the resource configuration has just been added, you must run "terraform apply" once to create the corresponding instance(s) before they can be tainted.`
          : 'The state currently contains no resource instances whatsoever. This may occur if the configuration has never been applied or if it has recently been destroyed.')
      }
      if (!on && !i.tainted) fail('Resource instance is not tainted', `Resource instance ${text} is not currently tainted, and so it cannot be untainted.`)
      i.tainted = on
      self.writeState(insts, st.outputs)
      self.print(ctx, `Resource instance ${text} has been ${on ? 'marked as tainted' : 'successfully untainted'}.`, 'plain')
    })
  }

  * cmdImport(ctx, flags, args) {
    const [addr, id] = args
    ctx.sources = { ...ctx.sources, '<import-address>': { text: addr } }
    let p
    try {
      p = importAddress(addr)
      if (p.moduleOnly) fail('Invalid address', 'A resource instance address is required here. The module path must be followed by a resource instance specification.', wholeAddress(addr))
    } catch (e) {
      if (!(e instanceof TfError)) throw e
      this.report(ctx, e.diags)
      this.print(ctx, '\nFor information on valid syntax, see:\nhttps://developer.hashicorp.com/terraform/cli/state/resource-addressing', 'plain')
      throw new Exit(1)
    }
    if (p.mode === 'data') { this.print(ctx, 'Error: A managed resource address is required. Importing into a data resource is not allowed.', 'err'); throw new Exit(1) }
    const self = this
    yield* this.guarded(ctx, function* () {
      const given = self.givenVariables(ctx, flags)
      const { root } = self.ready(ctx)
      const mod = [...root.walk()].find(m => m.addr === configAddr(p.module))
      if (!mod) fail('Import to non-existent module', `${p.module} is not defined in the configuration. Please add configuration for this module before importing into it.`)
      const res = mod.resources.get(`${p.type}.${p.name}`)
      if (!res) {
        const early = self.undeclared(given, root.variables)
        if (early.length) { self.report(ctx, early); self.print(ctx, '') }
        self.print(ctx, `Error: resource address "${addr}" does not exist in the configuration.\n\nBefore importing this resource, please create its configuration in ${p.module || 'the root module'}. For example:\n\nresource "${p.type}" "${p.name}" {\n  # (resource arguments)\n}`, 'err')
        throw new Exit(1)
      }
      const { raw } = yield* self.variables(ctx, root, flags, given)
      ctx.release = self.acquire('OperationTypeImport', flags)
      const st = self.readState()
      const insts = instancesOf(st)
      const src = providerSource(mod, res.provider.name)
      const def = self.registry.get(src).resources[p.type]
      const vr = self.finalVariables(root, raw, new Evaluator({ root, registry: self.registry }))
      self.stopOnErrors(ctx, vr.diags)
      const ev = self.stateEvaluator(root, insts, vr.vars)
      const at = [...ev.instances()].find(mi => mi.path === p.module)
      if (!at || !ev.expand(at, res).some(r => r.key === p.key)) fail('Configuration for import target does not exist', `The configuration for the given import ${addr} does not exist. All target instances must have an associated configuration to be imported.`)
      self.print(ctx, `${addr}: Importing from ID "${id}"...`, 'step')
      self.print(ctx, `${addr}: Import prepared!\n  Prepared ${p.type} for import`, 'step')
      if (insts.has(addr)) fail('Resource already managed by Terraform', `Terraform is already managing a remote object for ${addr}. To import to this address you must first remove the existing object from the state.`)
      self.print(ctx, `${addr}: Refreshing state...${id ? ` [id=${id}]` : ''}`, 'dim')
      const obj = def.virtual ? { attrs: { id }, type: p.type } : self.cloud.get(id)
      if (!obj || obj.type !== p.type) fail('Cannot import non-existent remote object', `While attempting to import an existing object to "${addr}", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.`)
      insts.set(addr, { module: p.module, mode: 'managed', type: p.type, name: p.name, key: p.key, address: addr, provider: `provider["${src}"]`, attrs: Object.fromEntries(Object.keys(def.attrs).map(n => [n, obj.attrs[n] ?? null])), sens: [], deps: [] })
      self.writeState(insts, st.outputs)
      self.print(ctx, '\nImport successful!\n\nThe resources that were imported are shown above. These resources are now in\nyour Terraform state and will henceforth be managed by Terraform.')
    })
  }
  * cmdUnlock(ctx, flags, args) {
    this.open(ctx)
    const b = this.backend()
    if (b.type === 'local') { this.print(ctx, flags.force ? 'Failed to unlock state: LocalState not locked' : 'Local state cannot be unlocked by another process', 'err'); throw new Exit(1) }
    if (!flags.force) {
      this.print(ctx, 'Do you really want to force-unlock?', 'head')
      this.print(ctx, '  Terraform will remove the lock on the remote state.\n  This will allow local Terraform commands to modify this state, even though it\n  may still be in use. Only \'yes\' will be accepted to confirm.\n', 'plain')
      this.print(ctx, '  Enter a value: ', 'prompt')
      const a = yield { message: 'Do you really want to force-unlock?', kind: 'unlock' }
      if (a.trim() !== 'yes') { this.print(ctx, 'force-unlock cancelled.', 'warn'); throw new Exit(1) }
    }
    // The http protocol treats unlocking an unlocked state as success; s3 reports the missing lock file.
    if (b.lock ? b.lock.ID !== args[0] : b.type !== 'http') {
      const file = this.meta.backend.config
      this.print(ctx, `Failed to unlock state: ${b.type !== 's3' ? `lock ID "${args[0]}" does not match existing lock ("${b.lock.ID}")` : b.lock ? `lock ID '${args[0]}' does not match the existing lock ID '${b.lock.ID}'\n${lockInfo(b.lock)}\n` : `unable to retrieve file from S3 bucket '${file.bucket}' with key '${file.key}.tflock': operation error S3: GetObject, https response error StatusCode: 404, ${this.requestIds()}, NoSuchKey: The specified key does not exist.`}`, 'err')
      throw new Exit(1)
    }
    b.lock = null
    this.print(ctx, 'Terraform state has been successfully unlocked!', 'ok')
    this.print(ctx, '\nThe state has been unlocked, and Terraform commands should now be able to\nobtain a new lock on the remote state.', 'ok')
  }

  * cmdProviders(ctx) {
    const given = this.givenVariables(ctx, { var: [] })
    const { root, diags } = this.load(ctx)
    if (!filesIn(ctx.sources, '').length) fail('No configuration files', 'The directory /slate contains no Terraform configuration files.')
    this.stopOnErrors(ctx, diags)
    this.checkBackend(root)
    const line = (m, r) => `provider[${r}]${[...m.required.values()].filter(x => x.source === r && x.version).map(x => ` ${formatConstraints([x.version])}`).join('')}`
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
    this.report(ctx, this.undeclared(given, root.variables))
  }
  * cmdGraph(ctx) {
    this.givenVariables(ctx, { var: [] })
    this.open(ctx)
    ctx.absolute = true
    const { root } = this.ready(ctx, { allowEmpty: true })
    const g = buildGraph(root)
    this.stopOnErrors(ctx, findCycles(g).map(c => err(`Cycle:\n${c.map(id => `  ${nodeLabel(g.nodes.get(id))}`).join('\n')}`, '')))
    const ui = uiGraph(g)
    const stray = root.imports.filter(i => !i.target.module && !g.nodes.has(i.config)).map(i => i.config)
    const res = [...ui.nodes.filter(n => n.kind === 'resource' || n.kind === 'data').map(n => n.id), ...stray].sort()
    const reach = id => { const seen = new Set(); const out = new Set(); const go = v => { for (const e of ui.edges) if (e.from === v && !seen.has(e.to)) { seen.add(e.to); if (res.includes(e.to)) out.add(e.to); else go(e.to) } }; go(id); return [...out].sort() }
    const mods = [...root.walk()].filter(m => m.addr && m.resources.size)
    const label = (r, m) => `"${r}" [label="${m ? r.slice(m.length + 1) : r}"];\n`
    const own = res.filter(r => !g.nodes.get(r)?.mod.addr).map(r => `  ${label(r)}`).join('')
    const clusters = mods.map(m => `  subgraph "cluster_${m.addr}" {\n    label = "${m.addr}"\n    fontname = "sans-serif"\n${[...m.resources.values()].map(r => r.addr).sort().map(r => `    ${label(r, m.addr)}`).join('')}  }\n`).join('')
    const empty = res.length ? '' : '  /* This configuration does not contain any resources.         */\n  /* For a more detailed graph, try: terraform graph -type=plan */\n'
    this.print(ctx, `digraph G {\n  rankdir = "RL";\n  node [shape = rect, fontname = "sans-serif"];\n${empty}${own}${clusters}${res.flatMap(r => reach(r).map(d => `  "${r}" -> "${d}";\n`)).join('')}}`, 'plain')
  }
  * cmdFmt(ctx, flags, args) {
    const all = Object.keys(this.files).sort()
    const formats = f => /\.(tf|tfvars)$/.test(f)
    const within = dir => all.filter(f => (dir ? f.startsWith(`${dir}/`) : true) && formats(f) && (flags.recursive || !f.slice(dir ? dir.length + 1 : 0).includes('/')) && !ignored(f))
    const diags = []
    const list = []
    for (const a of args.length ? args : ['.']) {
      const p = joinPath('', a)
      if (p !== null && this.files[p] !== undefined) {
        if (formats(p)) list.push(p)
        else diags.push(err('Only .tf, .tfvars, and .tftest.hcl files can be processed with terraform fmt', ''))
      } else if (p !== null && (!p || all.some(f => f.startsWith(`${p}/`)))) list.push(...within(p))
      else diags.push(err(`No file or directory at ${a}`, ''))
    }
    let changed = 0
    for (const f of list) {
      const src = { [f]: parseHCL(this.files[f], f) }
      if (src[f].diags.length) { ctx.sources = { ...ctx.sources, ...src }; diags.push(...src[f].diags); continue }
      const next = fmt(this.files[f])
      if (next === this.files[f]) continue
      changed++
      if (flags.list !== false) this.print(ctx, f, 'plain')
      if (flags.diff) this.print(ctx, unifiedDiff(f, this.files[f], next), 'plain')
      if (!flags.check && flags.write !== false) this.files[f] = next
    }
    if (diags.length) { this.report(ctx, diags); throw new Exit(2) }
    if (flags.check && changed) throw new Exit(3)
  }
  cmdVersion(ctx) {
    this.print(ctx, `Terraform v${TF_VERSION}\non linux_amd64${Object.entries(this.meta.providers).map(([s, v]) => `\n+ provider ${s} v${v}`).join('')}\n`, 'plain')
  }
  /** With an expression argument evaluates it once (extension); otherwise prompts until "exit". */
  * cmdConsole(ctx, text, flags = { var: [] }) {
    ctx.cmd = 'console'
    const { root } = this.ready(ctx)
    const { raw } = yield* this.variables(ctx, root, flags)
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
    const { files, who, env, shellVars, runs, meta, plans, buckets } = this
    const states = l => Object.fromEntries(Object.entries(l).map(([k, b]) => [k, b.serialize()]))
    const dirs = Object.fromEntries(Object.entries(this.dirs).map(([k, d]) => [k, { ...d, localStates: states(d.localStates) }]))
    return clone({ files, who, env, shellVars, runs, meta, plans, buckets, dirs, localStates: states(this.localStates) })
  }
  static restore(d, { registry, cloud, backends, clock } = {}) {
    const c = clone(d)
    const ws = new Workspace({ files: c.files, who: c.who, env: c.env, buckets: c.buckets, registry, cloud, backends, clock })
    const states = l => Object.fromEntries(Object.entries(l).map(([k, b]) => [k, Backend.restore(b)]))
    const dirs = Object.fromEntries(Object.entries(c.dirs ?? {}).map(([k, x]) => [k, { ...x, localStates: states(x.localStates) }]))
    Object.assign(ws, { runs: c.runs, shellVars: c.shellVars ?? {}, meta: c.meta, plans: c.plans, dirs, localStates: states(c.localStates) })
    return ws
  }
}

const COMMANDS = {
  init: [Workspace.prototype.cmdInit, 'Initialize a new or existing Terraform working directory by creating\n  initial files, loading any remote state, downloading modules, etc.'],
  validate: [Workspace.prototype.cmdValidate, 'Validate the configuration files in a directory, referring only to the\n  configuration and not accessing any remote services.'],
  plan: [Workspace.prototype.cmdPlan, 'Generates a speculative execution plan, showing what actions Terraform\n  would take to apply the current configuration.'],
  apply: [Workspace.prototype.cmdApply, 'Creates or updates infrastructure according to Terraform configuration\n  files in the current directory. A saved plan file can be given as argument.', '[PLAN]'],
  destroy: [Workspace.prototype.cmdDestroy, 'Destroy Terraform-managed infrastructure. Alias for "terraform apply -destroy".'],
  output: [Workspace.prototype.cmdOutput, 'Reads an output variable from a Terraform state file and prints the value.', '[NAME]'],
  show: [Workspace.prototype.cmdShow, 'Reads and outputs a Terraform state or plan file in a human-readable form.', '[PATH]'],
  state: [null, 'Advanced state management: list, show, mv, rm, pull.'],
  import: [Workspace.prototype.cmdImport, 'Import existing infrastructure into your Terraform state.', 'ADDR ID'],
  'force-unlock': [Workspace.prototype.cmdUnlock, 'Manually unlock the state for the defined configuration.', 'LOCK_ID'],
  fmt: [Workspace.prototype.cmdFmt, 'Rewrites all Terraform configuration files to a canonical format.', '[target...]'],
  providers: [Workspace.prototype.cmdProviders, 'Prints out a tree of modules annotated with their required providers.'],
  graph: [Workspace.prototype.cmdGraph, 'Produces a representation of the dependency graph in the DOT language.'],
  refresh: [Workspace.prototype.cmdRefresh, 'Update the state file to match remote systems.'],
  taint: [function* (ctx, f, a) { yield* this.taint(ctx, f, a, true) }, 'Marks a resource instance as tainted, so that the next plan replaces it.'],
  untaint: [function* (ctx, f, a) { yield* this.taint(ctx, f, a, false) }, 'Removes the "tainted" mark from a resource instance.'],
  version: [function* (ctx) { this.cmdVersion(ctx) }, 'Displays the version of Terraform and all installed plugins.'],
  console: [function* (ctx, f, a) { yield* this.cmdConsole(ctx, a.join(' '), f) }, 'Try Terraform expressions at an interactive command prompt.'],
}
const SUBCOMMANDS = Object.fromEntries(['list', 'show', 'mv', 'rm', 'pull'].map(n => [`state ${n}`, Workspace.prototype[`state${n[0].toUpperCase()}${n.slice(1)}`]]))
const NO_OUTPUTS = 'The state file either has no outputs defined, or all the defined outputs are empty. Please define an output in your configuration with the `output` keyword and run `terraform refresh` for it to become available. If you are using interpolation, please verify the interpolated value is not empty. You can use the `terraform console` command to assist.'
const NO_STATE = 'No state file was found!\n\nState management commands require a state file. Run this command\nin a directory where Terraform has been run or use the -state flag\nto point the command to a specific state location.'
/** Addresses given as arguments have a position but no file. */
const ADDRESS_LINE = { file: '', start: { line: 1, col: 1, off: 0 }, end: { line: 1, col: 1, off: 0 } }
function stateAddress(text) {
  try { return parseAddress(text, 'address') } catch (e) {
    if (e instanceof TfError) throw new TfError(e.diags.map(d => ({ ...d, summary: d.title ?? 'Invalid address', range: ADDRESS_LINE })))
    throw e
  }
}
function importAddress(text) {
  try { return parseAddress(text, 'address') } catch (e) {
    if (!(e instanceof TfError)) throw e
    throw new TfError(e.diags.map(d => ({ ...d, summary: d.title ?? 'Invalid address', range: wholeAddress(text) })))
  }
}
const wholeAddress = text => ({ file: '<import-address>', start: { line: 1, col: 1, off: 0 }, end: { line: 1, col: text.length + 1, off: text.length } })
/** How Go's encoding/json describes text that is not JSON, and where. */
function badJSON(text) {
  const from = text.search(/[^ \t\r\n]/)
  if (from < 0) return { text: 'unexpected end of JSON input', at: text.length }
  const word = { t: 'true', f: 'false', n: 'null' }[text[from]]
  let i = 1
  while (word && i < word.length && text[from + i] === word[i]) i++
  if (word && i < word.length) return { text: `invalid character ${quoteChar(text[from + i])} in literal ${word} (expecting '${word[i]}')`, at: from + i + 1 }
  return { text: `invalid character ${quoteChar(text[from])} looking for beginning of value`, at: from + 1 }
}
const quoteChar = c => (c === "'" ? "'\\''" : c === '"' ? "'\"'" : c === '\n' ? "'\\n'" : `'${c}'`)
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
  version       Show the current Terraform version

Global options (use these before the subcommand, if any):
  -chdir=DIR    Switch to a different working directory before executing the
                given subcommand.
  -help         Show this help output or the help for a specified subcommand.
  -version      An alias for the "version" subcommand.`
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
