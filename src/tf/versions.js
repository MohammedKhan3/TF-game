// Version constraints: "~> 2.0", ">= 1.2, < 3.0", "!= 1.5.0", "2.1.0".
const parse = v => v.split('-')[0].split('.').map(Number)
export function compareVersions(a, b) {
  const x = parse(a)
  const y = parse(b)
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}
/** Returns null when the constraint text is malformed. */
export function parseConstraint(text) {
  const out = []
  for (const part of text.split(',')) {
    const m = /^\s*(=|!=|>=|<=|>|<|~>)?\s*v?(\d+(?:\.\d+){0,2}(?:-[\w.]+)?)\s*$/.exec(part)
    if (!m) return null
    out.push({ op: m[1] ?? '=', v: m[2] })
  }
  return out
}
export function satisfies(version, constraints) {
  return constraints.every(({ op, v }) => {
    const c = compareVersions(version, v)
    if (op === '~>') {
      const p = parse(v)
      const got = parse(version)
      const fixed = Math.max(1, p.length - 1)
      return c >= 0 && p.slice(0, fixed).every((x, i) => x === (got[i] ?? 0))
    }
    return { '=': c === 0, '!=': c !== 0, '>': c > 0, '<': c < 0, '>=': c >= 0, '<=': c <= 0 }[op]
  })
}
const PRIORITY = ['>', '>=', '=', '~>3', '~>', '<=', '<', '!=']
/** Constraints as the CLI writes them: sorted by version, without repetitions, with the missing parts filled in. */
export function formatConstraints(texts) {
  const list = texts.flatMap(t => parseConstraint(String(t))).map(({ op, v }) => {
    const n = v.split('-')[0].split('.').length
    const full = v.split('-')[0].split('.').concat('0', '0').slice(0, 3).join('.') + (v.includes('-') ? v.slice(v.indexOf('-')) : '')
    const text = op === '~>' && n < 3 ? full.split('.').slice(0, 2).join('.') : full
    return { v: full, rank: PRIORITY.indexOf(op === '~>' && n === 3 ? '~>3' : op), text: op === '=' ? text : `${op} ${text}` }
  })
  list.sort((a, b) => compareVersions(a.v, b.v) || a.rank - b.rank)
  return list.map(c => c.text).filter((t, i, all) => t !== all[i - 1]).join(', ')
}
