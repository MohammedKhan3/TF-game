// Where a found piece of HCL goes on a page. Pure text in, one edit out, so that every piece can be tried at every caret position.
import { lex } from '../tf/lexer.js'

const OPEN = new Set(['{', '[', '(', 'INTERP', 'CTRL'])
const CLOSE = new Set(['}', ']', ')', 'TEND'])
const INSIDE = 'This piece goes inside a block. Put the cursor between its braces first.'
const VALUE = 'This piece is a value. Put the cursor on the line it belongs to, after the =.'

/** Line ends that are not inside a string or a comment, and every block with where it begins and ends. */
function scan(text) {
  const { toks } = lex(text)
  const ends = [] // {at, depth}
  const blocks = [] // {type, depth, from, open, close}
  const stack = []
  let lineStart = 0
  let first = null
  let prev = null
  for (const t of toks) {
    if (t.type === 'NEWLINE') { ends.push({ at: t.start.off, depth: stack.length }); lineStart = t.start.off + t.text.length; first = null } else {
      first ??= t
      if (OPEN.has(t.type)) {
        const b = t.type === '{' && prev && ['IDENT', 'CQUOTE'].includes(prev.type) && first.type === 'IDENT' ? { type: first.text, depth: stack.length, from: lineStart, open: t.start.off, close: text.length } : null
        if (b) blocks.push(b)
        stack.push(b)
        first = null // `terraform { required_providers {` on one line
      } else if (CLOSE.has(t.type)) { const b = stack.pop(); if (b) b.close = t.start.off }
    }
    if (t.type !== 'COMMENT') prev = t
  }
  ends.push({ at: text.length, depth: stack.length })
  return { ends, blocks }
}

/** The piece without its own indentation, at the depth where it will stand. */
function indent(code, pad) {
  const lines = code.replace(/^\s*\n|\s+$/g, '').split('\n')
  const cut = lines.length > 1 ? Math.min(...lines.slice(1).filter(l => l.trim()).map(l => /^ */.exec(l)[0].length)) : 0
  const tail = /^\s*[}\])]/.test(lines.at(-1)) ? 0 : 2 // the closing line of the piece sits under its first
  return lines.map((l, i) => (i ? pad + ' '.repeat(Math.max(0, /^ */.exec(l)[0].length - cut + tail)) + l.trimStart() : pad + l.trimStart())).join('\n')
}

const lineEnd = (text, at) => { const n = text.indexOf('\n', at); return n < 0 ? text.length : n }

/** An edit that puts the lines of `code` inside block `b`: behind the caret's line if that is between two of its entries, else last. */
function into(text, map, b, pos, code) {
  const pad = '  '.repeat(b.depth + 1)
  const piece = indent(code, pad)
  const here = pos > b.open && pos <= b.close ? map.ends.find(e => e.at >= pos && e.at > b.open && e.at < b.close && e.depth === b.depth + 1) : null
  if (here) return { from: here.at, to: here.at, text: `\n${piece}`, land: [here.at + 1, piece] }
  const from = text.lastIndexOf('\n', b.close - 1) + 1
  if (!text.slice(from, b.close).trim() && from > b.open) return { from, to: from, text: `${piece}\n`, land: [from, piece] }
  return { from: b.close, to: b.close, text: `\n${piece}\n${'  '.repeat(b.depth)}`, land: [b.close + 1, piece] }
}

/** The line of `block` that already says `name = ...`. */
const entry = (text, map, b, name) => { const re = new RegExp(`^\\s*${name}\\s*=`); for (const e of map.ends) { const from = e.at + 1; if (from > b.open && from < b.close && e.depth === b.depth + 1 && re.test(text.slice(from, lineEnd(text, from)))) return from } return -1 }

export function kindOf(code) {
  const c = code.trim()
  if (/^(resource|data|variable|output|locals|module|terraform|provider|import|moved|removed|check)\b/.test(c)) return 'block'
  if (/^[\w-]+\s*=\s*\{[\s\S]*\bsource\s*=/.test(c)) return 'maker'
  if (/^[[{]/.test(c)) return 'value'
  return 'argument'
}

/**
 * The edit that puts `code` on the page `text` with the caret at `pos`: {from, to, text, land: [at, piece]}.
 * Or {say, show?: offset} when nothing should change, or {elsewhere: true} when this page has no place for it.
 */
export function place(text, pos, code, { vars = false } = {}) {
  const map = scan(text)
  const kind = kindOf(code)
  if (kind === 'block') {
    const p = map.ends.find(e => e.at >= pos && e.depth === 0)?.at ?? text.length
    const before = text.slice(0, p)
    const after = text.slice(p).replace(/^\n+/, '')
    const lead = before.trim() ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
    const piece = code.replace(/^\n+|\s+$/g, '')
    // A page that was left open is closed first, so that the new block stands by itself.
    const shut = '}\n'.repeat(map.ends.at(-1).at === p ? map.ends.at(-1).depth : 0)
    return { from: p, to: text.length - after.length, text: `${lead}${shut}${piece}\n${after ? '\n' : ''}`, land: [before.length + lead.length + shut.length, piece] }
  }
  if (kind === 'maker') {
    const name = /^\s*([\w-]+)/.exec(code)[1]
    const b = map.blocks.find(q => q.type === 'required_providers')
    if (!b) return { elsewhere: true }
    const has = entry(text, map, b, name)
    return has >= 0 ? { show: has, say: `${name} is on the page already.` } : into(text, map, b, pos, code)
  }
  if (kind === 'value') {
    const from = text.lastIndexOf('\n', pos - 1) + 1
    const line = text.slice(from, lineEnd(text, from))
    const m = /^(\s*)([\w-]+)(\s*=\s*)(.*?)\s*$/.exec(line)
    const inside = map.blocks.filter(b => from > b.open && from < b.close)
    if (!m || (!inside.length && !vars) || inside.some(b => b.type === 'required_providers' || b.type === 'terraform')) return { say: VALUE }
    const [, pad, name, eq, old] = m
    const balanced = [...old].reduce((n, c) => n + ('([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0), 0) === 0
    if (!(old === '' || /^(\[\]|\{\}|toset\(\[\]\))$/.test(old) || (balanced && /^(for_each|default)$/.test(name)))) return { say: VALUE }
    const piece = indent(code, pad).trimStart()
    const at = from + pad.length + name.length
    return { from: at, to: from + line.length, text: `${eq.trimEnd()} ${piece}`, land: [at + eq.trimEnd().length + 1, piece] }
  }
  const name = /^\s*([\w-]+)/.exec(code)[1]
  const types = name === 'for_each' ? ['resource', 'data', 'module'] : ['resource', 'data', 'module', 'output']
  const b = map.blocks.find(q => q.depth === 0 && types.includes(q.type) && pos >= q.from && pos <= lineEnd(text, q.close))
  if (!b) return { say: INSIDE }
  const has = entry(text, map, b, name)
  return has >= 0 ? { show: has, say: `This block has ${name} already.` } : into(text, map, b, pos, code)
}
