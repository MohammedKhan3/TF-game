// Diagnostics: structured errors/warnings and their rendering in Terraform's style.

export class TfError extends Error {
  constructor(diags) {
    const list = Array.isArray(diags) ? diags : [diags]
    super(list.map(d => (d.detail ? `${d.summary}: ${d.detail}` : d.summary)).join('\n'))
    this.diags = list
  }
}

/** range: {file, start:{line,col,off}, end:{line,col,off}} */
export function mkDiag(severity, summary, detail = '', range = null, extra = {}) {
  return { severity, summary, detail, range, ...extra }
}
export const err = (summary, detail, range, extra) => mkDiag('error', summary, detail, range, extra)
export const warn = (summary, detail, range, extra) => mkDiag('warning', summary, detail, range, extra)
export const fail = (summary, detail, range, extra) => { throw new TfError(err(summary, detail, range, extra)) }

/** Runs fn, collecting TfError diagnostics into `diags`. Returns fallback when it failed. */
export function collect(diags, fn, fallback = undefined) {
  try { return fn() } catch (e) {
    if (!(e instanceof TfError)) throw e
    diags.push(...e.diags)
    return fallback
  }
}

export const at = r => `${r.file}:${r.start.line},${r.start.col}-${r.end.line === r.start.line ? '' : `${r.end.line},`}${r.end.col}`

/**
 * Word wrap like Terraform: lines that start with a space are left alone. Paragraphs that were already
 * wrapped by hand (several lines of up to 80 columns) stay as they are when `keep` is set.
 */
export function wordWrap(text, width, keep = false) {
  const lines = text.split('\n')
  return lines.map((line, i) => {
    if (line.startsWith(' ') || line.length <= width) return line
    if (keep && line.length <= 80 && (lines[i - 1] || lines[i + 1])) return line
    const out = []
    let cur = ''
    for (const word of line.split(' ')) {
      if (cur && cur.length + 1 + word.length > width) { out.push(cur); cur = word } else cur = cur ? `${cur} ${word}` : word
    }
    out.push(cur)
    return out.join('\n')
  }).join('\n')
}

/** Finds the header of the outermost block that contains the position just before `range`. */
function contextOf(range, sources) {
  const src = sources?.[range.file]
  const off = range.start.off - 1
  for (const b of src?.ast?.blocks ?? []) {
    if (off >= b.range.start.off && off < b.range.end.off) return b.type + b.labels.map(l => ` "${l}"`).join('')
  }
  return ''
}

/** Source lines that overlap the range. Empty lines never overlap, and the lines shown are numbered in sequence, as in the CLI. */
function snippet(text, range, showFrom = range.start.line) {
  const lines = text.split('\n')
  const starts = [0]
  for (const l of lines) starts.push(starts.at(-1) + l.length + 1)
  const from = showFrom < range.start.line ? starts[showFrom - 1] : range.start.off
  const to = Math.max(range.end.off, from + 1)
  const has = (a, b, x) => a <= x && x < b
  const out = lines.filter((l, i) => {
    const [s, e] = [starts[i], starts[i] + l.length]
    return l && (has(s, e, from) || has(s, e, to) || has(from, to, s) || has(from, to, e))
  })
  return (out.length ? out : ['']).map((l, i) => [Math.min(showFrom, range.start.line) + i, l])
}

const union = (a, b) => ({ start: a.start.off < b.start.off ? a.start : b.start, end: a.end.off > b.end.off ? a.end : b.end })
/** Adds {file, line, snippet, context} to a diagnostic so that UIs do not need the sources. */
export function locate(d, sources) {
  const out = { severity: d.severity, summary: d.summary, detail: d.detail }
  if (d.address) out.address = d.address
  if (d.values?.length) out.values = d.values
  if (d.range) {
    const text = sources?.[d.range.file]?.text
    out.file = d.range.file
    out.line = d.range.start.line
    out.column = d.range.start.col
    out.context = d.context ?? contextOf(d.range, sources)
    out.snippetLines = text === undefined ? null : snippet(text, d.within ? union(d.range, d.within) : d.range, d.showFrom)
    out.snippet = (out.snippetLines ?? []).map(l => l[1]).join('\n')
  }
  return out
}

/** Order of the CLI: warnings first, then what has no position, then by file and position. Otherwise as given. */
export function sortDiags(diags) {
  const depth = f => f.split('/').length
  return [...diags].sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'warning' ? -1 : 1
    if (!a.range || !b.range) return (a.range ? 1 : 0) - (b.range ? 1 : 0)
    const [x, y] = [a.range, b.range]
    if (x.file !== y.file) return depth(x.file) - depth(y.file) || (x.file < y.file ? -1 : 1)
    return x.start.off - y.start.off || x.end.off - y.end.off
  })
}
/** Several warnings of one kind that have a position are shown as the first one plus a count. */
export function consolidate(diags) {
  const first = new Map()
  const out = []
  for (const d of diags) {
    if (d.severity !== 'warning' || !d.range || d.summary === 'Check block assertion failed') { out.push(d); continue }
    if (first.has(d.summary)) { first.get(d.summary).similar++; continue }
    const g = { ...d, similar: 0 }
    first.set(d.summary, g)
    out.push(g)
  }
  for (const g of first.values()) if (g.similar) g.detail += g.similar === 1 ? '\n\n(and one more similar warning elsewhere)' : `\n\n(and ${g.similar} more similar warnings elsewhere)`
  return out
}

/** Renders a located diagnostic to lines [{text, cls}]. boxed = colour terminal style. */
export function renderDiag(d, { boxed = true, width = 77 } = {}) {
  const cls = d.severity === 'error' ? 'err' : 'warn'
  const body = [...`${d.severity === 'error' ? 'Error' : 'Warning'}: ${d.summary}`.split('\n').map(text => ({ text, cls })), { text: '' }]
  if (d.address) body.push({ text: `  with ${d.address},` })
  if (d.file !== undefined) {
    body.push({ text: `  on ${d.file} line ${d.line}${d.context ? `, in ${d.context}` : ''}:` })
    if (!d.snippetLines) body.push({ text: '  (source code not available)' })
    for (const [n, text] of d.snippetLines ?? []) body.push({ text: `${String(n).padStart(4)}: ${text}`, cls: 'code' })
    if (d.values?.length) {
      body.push({ text: '    ├────────────────', cls: 'dim' })
      for (const v of d.values) body.push({ text: `    │ ${v}`, cls: 'dim' })
    }
    body.push({ text: '' })
  }
  if (d.detail) for (const text of wordWrap(d.detail, boxed ? width - 2 : width, boxed).split('\n')) body.push({ text })
  while (body.length && body.at(-1).text === '') body.pop()
  if (boxed && !d.detail && d.file === undefined) body.push({ text: '' }, { text: '' })
  const lines = body.map(l => ({ text: l.text, cls: l.cls ?? 'plain' }))
  if (!boxed) return [{ text: '', cls: 'plain' }, ...lines]
  return [
    { text: '╷', cls },
    ...lines.map(l => ({ text: `│ ${l.text}`, cls: l.cls })),
    { text: '╵', cls },
  ]
}

/** Levenshtein based "Did you mean" helper, same threshold as Terraform (distance < 3). */
export function suggest(given, options) {
  let best = ''
  let bestD = 3
  for (const o of [...options].sort()) {
    const d = distance(given, o)
    if (d < bestD) { best = o; bestD = d }
  }
  return best
}
export const didYouMean = (given, options) => {
  const s = suggest(given, options)
  return s ? ` Did you mean "${s}"?` : ''
}
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}
