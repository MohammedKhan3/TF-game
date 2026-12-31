// Syntax highlighting and `terraform fmt`, both based on the lexer.
import { lex } from './lexer.js'

const BLOCKS = new Set(['terraform', 'provider', 'resource', 'data', 'variable', 'output', 'locals', 'module', 'moved', 'import', 'check', 'required_providers', 'backend', 'lifecycle', 'validation', 'precondition', 'postcondition', 'assert'])
const REFS = new Set(['var', 'local', 'module', 'data', 'each', 'count', 'self', 'path', 'terraform'])
const TYPES = new Set(['string', 'number', 'bool', 'any', 'list', 'set', 'map', 'object', 'tuple', 'optional'])
const WORDS = new Set(['for', 'in', 'if', 'else', 'endif', 'endfor'])

/**
 * Splits text into [{text, cls, line, col}] covering every character.
 * cls: keyword label attr ref prop func type const number string escape interp comment op punct error plain
 */
export function highlight(text) {
  const { toks } = lex(text)
  const out = []
  let off = 0
  let line = 1
  let col = 1
  const push = (s, cls) => {
    if (!s) return
    out.push({ text: s, cls, line, col })
    for (const c of s) if (c === '\n') { line++; col = 1 } else col += c.length
    off += s.length
  }
  let lineStart = true
  let header = false
  toks.forEach((t, i) => {
    if (t.start.off > off) push(text.slice(off, t.start.off), 'plain')
    let cls = 'punct'
    const next = toks[i + 1]
    const prev = toks[i - 1]
    if (t.type === 'IDENT') {
      const opens = next && (next.type === 'OQUOTE' || next.type === '{' || next.type === 'IDENT')
      if (lineStart && opens && next.type !== '=') { cls = BLOCKS.has(t.text) ? 'keyword' : 'attr'; header = true } else if (header) cls = 'label'
      else if (next?.type === '=' || (next?.type === ':' && prev?.type !== '?' && lineStart)) cls = 'attr'
      else if (prev?.type === '.') cls = 'prop'
      else if (next?.type === '(') cls = TYPES.has(t.text) ? 'type' : 'func'
      else if (['true', 'false', 'null'].includes(t.text)) cls = 'const'
      else if (WORDS.has(t.text)) cls = 'keyword'
      else if (REFS.has(t.text) && next?.type === '.') cls = 'ref'
      else if (TYPES.has(t.text)) cls = 'type'
      else cls = 'ref'
    } else if (t.type === 'NUMBER') cls = 'number'
    else if (t.type === 'COMMENT') cls = 'comment'
    else if (['OQUOTE', 'CQUOTE', 'LIT', 'OHEREDOC', 'CHEREDOC'].includes(t.type)) cls = header ? 'label' : 'string'
    else if (['INTERP', 'CTRL', 'TEND'].includes(t.type)) cls = 'interp'
    else if (t.type === 'INVALID') cls = 'error'
    else if (['==', '!=', '<', '>', '<=', '>=', '&&', '||', '!', '+', '-', '*', '/', '%', '?', ':', '=>', '=', '...'].includes(t.type)) cls = 'op'
    else if (t.type === 'NEWLINE') cls = 'plain'
    if (t.type === '{' || t.type === 'NEWLINE') header = false
    lineStart = t.type === 'NEWLINE' || t.type === '{' || t.type === ',' || (lineStart && t.type === 'COMMENT')
    push(t.text, cls)
  })
  if (off < text.length) push(text.slice(off), 'plain')
  return out
}

const OPEN = new Set(['{', '[', '('])
const CLOSE = new Set(['}', ']', ')'])
const BINARY = new Set(['=', '==', '!=', '<', '>', '<=', '>=', '&&', '||', '+', '-', '*', '/', '%', '?', ':', '=>'])

/** Canonical formatting: indentation, spacing, aligned "=" and trailing comments. */
export function fmt(text) {
  if (/^\ufeff/.test(text)) return fmt(text.slice(1))
  // Line ends of the Windows kind are kept.
  if (/\r\n/.test(text) && !/[^\r]\n|^\n/.test(text)) return fmt(text.replaceAll('\r\n', '\n')).replaceAll('\n', '\r\n')
  const { toks, diags } = lex(text)
  if (diags.length) return text
  const items = quoteLabels(group(toks))
  const lines = [[]]
  for (const t of items) if (t.type === 'NEWLINE') lines.push([]); else if (t.type !== 'EOF') lines.at(-1).push(t)
  let stack = [] // one entry per line that left brackets open: how many
  const rows = lines.map(ts => {
    const old = stack
    stack = track(stack, nets(ts))
    return { indent: Math.min(old.length, stack.length), ts }
  })
  for (const r of rows) {
    const c = r.ts.at(-1)?.type === 'COMMENT' && r.ts.length > 1 ? r.ts.at(-1) : null
    const body = c ? r.ts.slice(0, -1) : r.ts
    // An assignment that opens a multi-line expression is not aligned with its neighbours.
    const eq = nets(body) ? -1 : assignIndex(body)
    r.comment = c ? c.text.trimEnd() : ''
    r.left = eq < 0 ? spaced(body) : spaced(body.slice(0, eq))
    r.right = eq < 0 ? null : spaced(body.slice(eq))
  }
  align(rows, r => r.right !== null, r => r.left.length + r.indent * 2, (r, w) => { r.left = r.left.padEnd(w - r.indent * 2) })
  for (const r of rows) r.code = r.right === null ? r.left : `${r.left} ${r.right}`
  align(rows, r => r.comment !== '', r => r.code.length + r.indent * 2, (r, w) => { r.code = r.code.padEnd(w - r.indent * 2) })
  return rows.map(r => (r.ts.length ? `${'  '.repeat(r.indent)}${r.code}${r.comment ? ` ${r.comment}` : ''}`.replace(/[ \t]+$/, '') : '')).join('\n')
}
/** Bracket bookkeeping: several brackets opened on one line indent only once. */
function track(stack, n) {
  const out = [...stack]
  if (n > 0) out.push(n)
  while (n < 0 && out.length) { const top = out.pop() + n; n = Math.min(top, 0); if (top > 0) out.push(top) }
  return out
}
const nets = ts => ts.reduce((n, t) => n + (OPEN.has(t.type) ? 1 : CLOSE.has(t.type) ? -1 : 0), 0)
function align(rows, has, width, set) {
  for (let i = 0; i < rows.length; i++) {
    if (!has(rows[i])) continue
    let j = i
    while (j < rows.length && has(rows[j])) j++
    const w = Math.max(...rows.slice(i, j).map(width))
    rows.slice(i, j).forEach(r => set(r, w))
    i = j - 1
  }
}
/** Index of the "=" that separates a name from its value, or -1. */
const assignIndex = ts => { const i = ts.findIndex(t => t.type === '='); return i > 0 ? i : -1 }

/** Joins strings and heredocs into single items; formats interpolations inside quotes. */
function group(toks) {
  const out = []
  let i = 0
  const template = closer => {
    let s = toks[i++].text
    while (toks[i] && toks[i].type !== closer) {
      if (toks[i].type === 'INTERP' || toks[i].type === 'CTRL') {
        const open = toks[i++]
        const inner = []
        while (toks[i].type !== 'TEND') inner.push(next())
        const close = toks[i++]
        s += `${open.text}${spaced(inner)}${close.text}`
      } else s += toks[i++].text
    }
    s += toks[i++]?.text ?? ''
    return s
  }
  const next = () => {
    const t = toks[i]
    if (t.type === 'OQUOTE') return { type: 'STRING', text: template('CQUOTE') }
    if (t.type === 'OHEREDOC') return { type: 'STRING', text: template('CHEREDOC') }
    i++
    return t
  }
  while (i < toks.length) out.push(next())
  return out
}
/** Terraform writes block labels in quotes: resource a b { -> resource "a" "b" {. */
function quoteLabels(ts) {
  return ts.map((t, i) => {
    if (t.type !== 'IDENT') return t
    let a = i
    while (['IDENT', 'STRING'].includes(ts[a - 1]?.type)) a--
    let z = i
    while (['IDENT', 'STRING'].includes(ts[z + 1]?.type)) z++
    const header = i > a && ts[z + 1]?.type === '{' && (a === 0 || ts[a - 1].type === 'NEWLINE')
    return header ? { type: 'STRING', text: `"${t.text}"` } : t
  })
}
function spaced(ts) {
  let s = ''
  ts.forEach((t, i) => {
    const p = ts[i - 1]
    s += (p && gap(p, t, ts[i - 2]) ? ' ' : '') + t.text
  })
  return s
}
const isUnary = (t, before) => t.type === '!' || (t.type === '-' && (!before || BINARY.has(before.type) || OPEN.has(before.type) || before.type === ','))
function gap(p, t, pp) {
  if (p.type === '{' && t.type === '}') return false
  if (t.type === ',' || t.type === '.' || p.type === '.' || t.type === '...' || t.type === '::' || p.type === '::') return false
  if (p.type === '(' || p.type === '[' || t.type === ')' || t.type === ']') return false
  if (t.type === '(' && p.type === 'IDENT' && !WORDS.has(p.text)) return false
  if (t.type === '[' && (p.type === 'IDENT' || p.type === ')' || p.type === ']' || p.type === 'STRING') && !WORDS.has(p.text)) return false
  if (isUnary(p, pp)) return false
  return true
}
