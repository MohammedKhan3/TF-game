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

/** Adds {file, line, snippet, context} to a diagnostic so that UIs do not need the sources. */
export function locate(d, sources) {
  const out = { severity: d.severity, summary: d.summary, detail: d.detail }
  if (d.address) out.address = d.address
  if (d.values?.length) out.values = d.values
  if (d.range) {
    const lines = (sources?.[d.range.file]?.text ?? '').split('\n')
    out.file = d.range.file
    out.line = d.range.start.line
    out.column = d.range.start.col
    out.context = d.context ?? contextOf(d.range, sources)
    const from = d.showFrom ?? d.range.start.line
    out.snippetLines = []
    for (let n = from; n <= Math.min(d.range.end.line, lines.length); n++) out.snippetLines.push([n, lines[n - 1]])
    out.snippet = out.snippetLines.map(l => l[1]).join('\n')
  }
  return out
}

/** Renders a located diagnostic to lines [{text, cls}]. boxed = colour terminal style. */
export function renderDiag(d, { boxed = true, width = 77 } = {}) {
  const cls = d.severity === 'error' ? 'err' : 'warn'
  const body = [{ text: `${d.severity === 'error' ? 'Error' : 'Warning'}: ${d.summary}`, cls }, { text: '' }]
  if (d.address) body.push({ text: `  with ${d.address},` })
  if (d.file) {
    body.push({ text: `  on ${d.file} line ${d.line}${d.context ? `, in ${d.context}` : ''}:` })
    for (const [n, text] of d.snippetLines) body.push({ text: `${String(n).padStart(4)}: ${text}`, cls: 'code' })
    if (d.values?.length) {
      body.push({ text: '    ├────────────────', cls: 'dim' })
      for (const v of d.values) body.push({ text: `    │ ${v}`, cls: 'dim' })
    }
    body.push({ text: '' })
  }
  if (d.detail) for (const text of wordWrap(d.detail, boxed ? width - 2 : width, boxed).split('\n')) body.push({ text })
  while (body.length && body.at(-1).text === '') body.pop()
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
