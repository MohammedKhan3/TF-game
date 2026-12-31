// Makes output of the real CLI and of the simulator comparable. Used by the golden tests and by tools/differential.mjs.
// ANSI codes and trailing blanks go, ids are numbered by first appearance, and runs of progress lines are sorted
// because independent operations may finish in any order. Nothing else is changed.
import crypto from 'node:crypto'

const PROGRESS = /^- \S+ in( |$)|^\S+( \(deposed object \w+\))?: (Preparing import|Refreshing state|Creating|Creation|Modifying|Modifications|Destroying|Destruction|Reading|Read)/
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

export function normalize(text) {
  const ids = new Map()
  let s = text.replace(/\x1b\[[0-9;]*m/g, '').replace(/deposed object \w+/g, 'deposed object 0a1b2c3d')
  s = s.replace(/( complete after )\d+s/g, '$10s') // a busy machine may need a second
  const lines = s.split('\n').map(l => l.replace(/\s+$/, ''))
  const out = []
  for (let i = 0; i < lines.length;) {
    let j = i
    while (j < lines.length && PROGRESS.test(lines[j])) j++
    if (j > i) { out.push(...lines.slice(i, j).sort((a, b) => (a.replace(UUID, '') < b.replace(UUID, '') ? -1 : 1))); i = j } else out.push(lines[i++])
  }
  s = out.join('\n').replace(UUID, m => { if (!ids.has(m)) ids.set(m, `id-${ids.size + 1}`); return ids.get(m) })
  return s.replace(/\n+(\[exit)/g, '\n$1').trimEnd()
}

/** Runs one command line in a Workspace and answers its prompts. Returns {text, exit}; a typed answer is not echoed. */
export function simulate(ws, line, stdin = '') {
  let r = ws.run(line)
  const lines = [...r.lines]
  const answers = stdin.split('\n')
  while (r.prompt) {
    const p = lines.pop().text
    r = ws.answer(answers.shift() ?? '')
    lines.push({ text: p + (r.lines[0]?.text ?? '') }, ...r.lines.slice(1))
  }
  return { text: lines.map(l => l.text).join('\n'), exit: r.exitCode, result: r }
}

/** Runs the steps of a scenario of differential-scenarios.mjs. boxed[i]: draw boxes around the diagnostics of step i. */
export function playScenario(Workspace, s, boxed) {
  const ws = new Workspace({ files: { ...s.files }, env: s.env })
  return s.steps.map((x, i) => {
    ws.color = boxed[i]
    for (const [f, t] of Object.entries(x.files ?? {})) ws.setFile(f, t)
    return simulate(ws, x.run, x.stdin)
  })
}
/** One text for all steps; the output of a successful `quiet` step is left out. */
export const transcript = (s, res) => normalize(res.map((r, i) => (s.steps[i].quiet && r.exit === 0 ? '' : `$ ${s.steps[i].run}\n${r.text}\n[exit ${r.exit}]\n`)).join('\n'))
export const digest = text => crypto.createHash('sha256').update(text).digest('hex').slice(0, 24)
