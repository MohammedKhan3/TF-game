#!/usr/bin/env node
// Differential test: runs every scenario of differential-scenarios.mjs through the simulator and through the real CLI
// (.tf-bin/terraform or $TF_BIN) and compares text and exit codes after tools/normalize.mjs.
//
//   node tools/differential.mjs [filter] [--show] [--fresh] [--save]
// Scenarios named chapter-* are made from the puzzles (tools/differential-chapters.mjs) and are never saved.
//     --show    print a line diff for every difference (also the disclosed ones)
//     --fresh   ignore cached output of the real CLI (cache: <tmp>/tf-differential-cache)
//     --save    write what the real CLI printed to tests/golden/differential.json; the unit tests replay it without the CLI
//
// Exit code 1 when a difference is not disclosed, or when a scenario marked `known` no longer differs.
// SAFETY: only the built-in `terraform_data` is applied. External providers may be named only in scenarios that never
// run `init`; `checkSafe` enforces this. Every run uses a fresh directory under the OS temp dir and a minimal environment.
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Workspace } from '../src/tf/index.js'
import { digest, playScenario, transcript } from './normalize.mjs'
import { DISCLOSED, scenarios as fixed } from './differential-scenarios.mjs'
import { chapterScenarios } from './differential-chapters.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TF = process.env.TF_BIN || path.join(ROOT, '.tf-bin', 'terraform')
const argv = process.argv.slice(2)
const has = f => argv.includes(f)
const filter = argv.find(a => !a.startsWith('--')) ?? ''
const CACHE = path.join(os.tmpdir(), 'tf-differential-cache')
// Subcommands that accept -no-color get it through the environment, so the command line itself stays as written.
const NO_COLOR = Object.fromEntries(['init', 'validate', 'plan', 'apply', 'destroy', 'refresh', 'output', 'show', 'state_show', 'import'].map(c => [`TF_CLI_ARGS_${c}`, '-no-color']))

function checkSafe(s) {
  const text = [s.files, ...s.steps.map(x => x.files ?? {})].flatMap(f => Object.entries(f)).filter(([f]) => /\.tf$/.test(f)).map(e => e[1] ?? '').join('\n')
  const external = [...text.matchAll(/^\s*(resource|data|provider|ephemeral)\s+"([^"]+)"/gm)].some(m => m[2] !== 'terraform_data' && m[2] !== 'terraform') || /required_providers/.test(text)
  const init = s.steps.some(x => /\binit\b/.test(x.run))
  if (init && external && !s.builtinOnly) throw new Error(`${s.name}: init with an external provider is not allowed`)
  if (init && /backend\s+"(s3|http|gcs|azurerm|consul|cos|kubernetes|oci|oss|pg|remote)"/.test(text)) throw new Error(`${s.name}: init with a remote backend is not allowed`)
  if (/provisioner|local-exec|remote-exec/.test(text) && s.steps.some(x => /\b(apply|destroy)\b/.test(x.run))) throw new Error(`${s.name}: provisioners must not run`)
  if (/https?:|git::/.test(text) && init) throw new Error(`${s.name}: remote sources are not allowed`)
}

const write = (dir, files) => {
  for (const [f, t] of Object.entries(files)) {
    const p = path.join(dir, f)
    if (t === null) { fs.rmSync(p, { force: true }); continue }
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, t)
  }
}
const sh = (dir, line, env, stdin) => new Promise((resolve, reject) => {
  const log = path.join(dir, '..', 'out.log')
  const fd = fs.openSync(log, 'w')
  const p = spawn('/bin/sh', ['-c', line], { cwd: dir, env, stdio: ['pipe', fd, fd], timeout: 60000 })
  p.on('error', reject)
  p.stdin.on('error', () => {})
  p.stdin.end(stdin)
  p.on('close', exit => { fs.closeSync(fd); resolve({ exit, text: fs.readFileSync(log, 'utf8').replaceAll(dir, '/slate') }) })
})

async function real(s) {
  const key = path.join(CACHE, crypto.createHash('sha256').update(JSON.stringify([VERSION, NO_COLOR, s.files, s.steps, s.env])).digest('hex'))
  if (!has('--fresh') && fs.existsSync(key)) return JSON.parse(fs.readFileSync(key, 'utf8'))
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-diff-'))
  const dir = path.join(top, 'work')
  const bin = path.join(top, 'bin')
  fs.mkdirSync(dir)
  fs.mkdirSync(bin)
  fs.symlinkSync(TF, path.join(bin, 'terraform'))
  const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: top, CHECKPOINT_DISABLE: '1', TF_IN_AUTOMATION: '', ...NO_COLOR, ...s.env }
  delete env.TF_IN_AUTOMATION
  const out = []
  try {
    write(dir, s.files)
    for (const x of s.steps) {
      write(dir, x.files ?? {})
      out.push(await sh(dir, x.run, env, x.stdin ?? ''))
    }
  } finally { fs.rmSync(top, { recursive: true, force: true }) }
  fs.mkdirSync(CACHE, { recursive: true })
  fs.writeFileSync(key, JSON.stringify(out))
  return out
}
// Some commands do not accept -no-color and draw boxes: the simulator is asked for the same form of diagnostics.
const boxes = res => res.map(r => /╷/.test(r.text))

function lineDiff(a, b) {
  const x = a.split('\n')
  const y = b.split('\n')
  const t = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out = []
  let i = 0
  let j = 0
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { if (x[i].startsWith('$ ')) out.push(`    ${x[i]}`); i++; j++ } else if (j >= y.length || (i < x.length && t[i + 1][j] >= t[i][j + 1])) out.push(`    real| ${x[i++]}`)
    else out.push(`     sim| ${y[j++]}`)
  }
  return out.join('\n')
}

if (!fs.existsSync(TF)) { console.log(`No real CLI at ${TF}: nothing was compared.`); process.exit(0) }
const VERSION = fs.statSync(TF).size
const scenarios = [...fixed, ...chapterScenarios()]
const list = scenarios.filter(s => s.name.includes(filter))
const names = new Set()
for (const s of scenarios) { if (names.has(s.name)) throw new Error(`duplicate scenario ${s.name}`); names.add(s.name); checkSafe(s) }
const results = new Array(list.length)
let next = 0
await Promise.all(Array.from({ length: Math.min(8, os.cpus().length * 2) }, async () => {
  while (next < list.length) {
    const i = next++
    const s = list[i]
    const res = await real(s)
    const a = transcript(s, res)
    let b
    try { b = transcript(s, playScenario(Workspace, s, boxes(res))) } catch (e) { b = `CRASH ${e.stack}` }
    results[i] = { s, same: a === b, a, b, boxed: boxes(res) }
  }
}))

/** What must still hold where only the first syntax error is reported, or where the CLI repeats itself. */
const MORE = /\n\n\(and [^)]* similar warnings? elsewhere\)/g
const blocks = t => t.split(/\n(?=╷|Error: |Warning: |\$ |\[exit |Terraform has been successfully initialized)/).map(b => b.replace(/\n+$/, ''))
const CHECKS = {
  // Every diagnostic shown is one the CLI shows as well, starting with the same step results.
  first: (a, b) => { const x = blocks(a); return blocks(b).every(l => x.includes(l)) },
  // Identical apart from the text of a command's help.
  help: (a, b) => { const cut = t => t.replace(/^Usage: terraform[\s\S]*?(?=^(Error parsing|\[exit))/gm, 'Usage\n').replace(/\n+/g, '\n'); return cut(a) === cut(b) },
  // The message contains the name of the working directory, so its lines break elsewhere.
  wrap: (a, b) => a.replace(/[\s│]+/g, ' ') === b.replace(/[\s│]+/g, ' '),
  // Identical apart from the names of undeclared variables.
  names: (a, b) => { const cut = t => t.replace(/\s+/g, ' ').replace(/variable named "\w+"/g, 'variable'); return cut(a) === cut(b) },
  // Identical apart from which command is suggested.
  near: (a, b) => { const cut = t => t.replace(/Did you mean "[\w-]+"\?/g, 'Did you mean'); return cut(a) === cut(b) },
  // Identical once repeated diagnostics are dropped.
  twice: (a, b) => { const once = t => blocks(t).filter((l, i, all) => all.indexOf(l) === i || /^(\$ |\[exit )/.test(l)).join('\n'); return once(a.replace(MORE, '')) === once(b.replace(MORE, '')) },
}
// The CLI prints structural errors twice during init; the simulator prints them once.
for (const r of results) if (!r.same && !r.s.known && r.s.steps.some(x => /\binit\b/.test(x.run)) && CHECKS.twice(r.a, r.b)) r.s.known = DISCLOSED.twice
for (const r of results) for (const c of r.s.checks ?? []) if (!r.same && !CHECKS[c](r.a, r.b)) { r.s.known = null; r.s.name += ` (not even "${c}")` }
const same = results.filter(r => r.same && !r.s.known)
const known = results.filter(r => !r.same && r.s.known)
const bad = results.filter(r => !r.same && !r.s.known)
const stale = results.filter(r => r.same && r.s.known && !r.s.checks?.some(c => c === 'names' || c === 'near')) // random order may match by chance
for (const r of known) console.log(`disclosed  ${r.s.name}: ${r.s.known}${has('--show') ? `\n${lineDiff(r.a, r.b)}` : ''}`)
for (const r of stale) console.log(`STALE      ${r.s.name}: marked as known but identical`)
for (const r of bad) console.log(`DIFFERS    ${r.s.name}${has('--show') ? `\n${lineDiff(r.a, r.b)}` : ''}`)
const commands = list.reduce((n, s) => n + s.steps.length, 0)
console.log(`${list.length} scenarios, ${commands} command lines: ${same.length} identical, ${known.length} disclosed differences, ${bad.length} undisclosed, ${stale.length} stale`)
if (has('--save') && !filter && !bad.length && !stale.length) {
  // Long transcripts are stored as a digest: this tool shows the difference when one changes.
  const record = Object.fromEntries(same.filter(r => !r.s.live).map(r => [r.s.name, { boxed: r.boxed.map(Number).join(''), ...(r.a.length > 5000 ? { digest: digest(r.a) } : { text: r.a }) }]))
  fs.writeFileSync(path.join(ROOT, 'tests', 'golden', 'differential.json'), `${JSON.stringify(record, null, 1)}\n`)
  console.log(`saved ${Object.keys(record).length} transcripts`)
}
process.exit(bad.length || stale.length ? 1 : 0)
