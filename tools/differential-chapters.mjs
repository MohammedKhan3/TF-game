// Scenarios made from the puzzles of the chapters: starting pages, solutions and listed mistakes, rewritten so that every
// resource and data source of the Reach is a built-in `terraform_data` whose arguments sit in `input`. What a player
// reads about variables, references, loops, modules, moved blocks and state is then compared with the real CLI. What
// only a provider or a remote backend can say is not covered here. Never saved: the pages change with the story.
import { chapters, openChapter } from '../src/content/configs/index.js'
import { parseHCL } from '../src/tf/index.js'

const META = ['count', 'for_each', 'depends_on']
const TYPE = '(?:reach|signal)_[a-z]+'
/** Rewrites references and addresses. */
const refs = t => t
  .replace(new RegExp(`\\b(data\\.)?(${TYPE})\\.([\\w-]+)((?:\\[[^\\]\\n]*\\])*)(\\.(?!id\\b)(?=[a-z]))?`, 'g'), (all, data, type, name, key, dot) => `terraform_data.${data ? 'data_' : ''}${type}_${name}${key}${dot ? '.input.' : ''}`)
const RESULTS = { signal_beacon: 'bearing = 40\n    tone = "low"\n    code = "x"', reach_settlement: 'households = 37' } // what a data source would have found

/** One page. Pages with a syntax error only have their names rewritten. */
function rewrite(text) {
  const src = parseHCL(text)
  if (src.diags.length) return refs(text).replace(/^(terraform|provider "\w+") \{\n[\s\S]*?^\}\n/gm, '').replace(new RegExp(`resource "(${TYPE})" "([\\w-]+)"`, 'g'), 'resource "terraform_data" "$1_$2"').replace(new RegExp(`data "(${TYPE})" "([\\w-]+)"`, 'g'), 'resource "terraform_data" "data_$1_$2"')
  const cut = r => text.slice(r.start.off, r.end.off)
  let out = ''
  let from = 0
  for (const b of src.ast.blocks) {
    out += text.slice(from, b.range.start.off)
    from = b.range.end.off
    if (b.type === 'terraform' || b.type === 'provider') continue
    if (b.type !== 'resource' && b.type !== 'data') { out += refs(cut(b.range)); continue }
    const attrs = [...b.body.attrs.values()].filter(a => a.name !== 'provider')
    const own = attrs.filter(a => !META.includes(a.name)).map(a => `    ${refs(cut(a.range))}`)
    if (b.type === 'data') own.push(`    ${RESULTS[b.labels[0]] ?? ''}`)
    const blocks = b.body.blocks.map(x => `  ${refs(cut(x.range)).replace(/ignore_changes = \[.*?\]/, 'ignore_changes = [input]')}\n`)
    out += `resource "terraform_data" "${b.type === 'data' ? 'data_' : ''}${b.labels.join('_')}" {\n${attrs.filter(a => META.includes(a.name)).map(a => `  ${refs(cut(a.range))}\n`).join('')}  input = {\n${own.join('\n')}\n  }\n${blocks.join('')}}`
  }
  return out + text.slice(from)
}
const pages = files => Object.fromEntries(Object.entries(files).filter(([f]) => !f.endsWith('.hcl')).map(([f, t]) => [f, t === null || !f.endsWith('.tf') ? t : rewrite(t)]))

/** Play commands as shell steps: answers to prompts become the input of the command before them. */
function steps(run) {
  const out = []
  for (const cmd of run) {
    if (cmd.startsWith('>')) { out.at(-1).stdin = `${out.at(-1).stdin ?? ''}${cmd.slice(1)}\n`; continue }
    if (cmd.startsWith('=') || /\$|force-unlock|state pull/.test(cmd)) continue
    out.push({ run: refs(cmd) })
  }
  // The CLI reads all of its input at the first prompt: a second prompt would find none.
  return out.some(x => x.stdin?.split('\n').length > 2) ? [] : out
}

/** Pages that still name a provider or a backend after rewriting are left out: they must never reach `init`. */
const external = files => Object.entries(files ?? {}).some(([f, t]) => f.endsWith('.tf') && /required_providers|backend\s+"|^\s*provider\s+"|(resource|data|ephemeral)\s+"(?!terraform_data")/m.test(t ?? ''))

export function chapterScenarios() {
  const out = []
  const first = files => ({ run: 'terraform init', files })
  for (const [id, def] of Object.entries(chapters)) {
    let files = Object.fromEntries(Object.entries(openChapter(id).ws).map(([n, ws]) => [n, { ...ws.files }]))
    for (const p of def.puzzles) {
      const page = files[p.ws]
      const tries = [{ name: 'start', run: ['terraform validate', 'terraform plan -input=false'] }, ...p.solutions, ...p.mistakes]
      tries.forEach((t, i) => {
        const kind = i === 0 ? 'start' : i <= p.solutions.length ? `solution-${i}` : `mistake-${i - p.solutions.length}`
        const before = i === 0 ? [first({})] : [first({}), { run: 'terraform apply -auto-approve -input=false' }]
        const own = steps(t.run)
        if (!own.length) return
        const changed = Object.keys(t.files ?? {}).length ? pages(t.files) : {}
        out.push({ name: `chapter-${id}-${p.id}-${kind}`, live: true, files: pages(page), steps: [...before, first(changed), { run: 'terraform validate' }, ...own, { run: 'terraform plan -input=false' }] })
      })
      if (!p.optional) files = { ...files, [p.ws]: { ...page, ...p.solutions[0].files } }
    }
  }
  return out.filter(s => !external(s.files) && !s.steps.some(x => external(x.files)))
}
