// HCL lexer. Produces a flat token list with positions; strings/heredocs are split into literal and template parts.
import { err } from './diag.js'

const ID_START = /[\p{L}_]/u
const ID_PART = /[\p{L}\p{N}_-]/u
const OPS3 = ['...']
const OPS2 = ['==', '!=', '<=', '>=', '&&', '||', '=>', '::']
const SPECIAL = {
  ';': 'The ";" character is not valid. Use newlines to separate arguments and blocks, and commas to separate items in collection values.',
  '`': 'The "`" character is not valid. To create a multi-line string, use the "heredoc" syntax, like "<<EOT".',
}
const BITWISE = { '&': ' Did you mean boolean AND ("&&")?', '|': ' Did you mean boolean OR ("||")?', '~': ' Did you mean boolean NOT ("!")?', '^': '' }
const OPS1 = '{}[]()=<>!?:,.+-*/%'

/** Token: {type, text, start:{line,col,off}, end, value?, nl? }. `diags` holds lexical errors in source order. */
export function lex(text, file = 'main.tf') {
  const toks = []
  const diags = []
  let off = 0
  let line = 1
  let col = 1
  const modes = [{ kind: 'normal', depth: 0 }]
  const pos = () => ({ line, col, off })
  const advance = n => {
    for (let i = 0; i < n; i++) {
      if (text[off] === '\n') { line++; col = 1 } else col++
      off++
    }
  }
  const take = (type, n, extra) => {
    const start = pos()
    const s = text.slice(off, off + n)
    advance(n)
    const t = { type, text: s, start, end: pos(), ...extra }
    toks.push(t)
    return t
  }
  const report = (summary, detail, t) => diags.push(err(summary, detail, { file, start: t.start, end: t.end }))

  const normal = m => {
    const c = text[off]
    if (c === '\n') return take('NEWLINE', 1)
    if (c === ' ' || c === '\t' || c === '\r') return advance(1)
    if (c === '#' || text.startsWith('//', off)) {
      let n = 0
      while (off + n < text.length && text[off + n] !== '\n') n++
      return take('COMMENT', n)
    }
    if (text.startsWith('/*', off)) {
      const e = text.indexOf('*/', off + 2)
      // An unclosed comment is not a comment: its tokens are read as ordinary (invalid) syntax.
      if (e >= 0) return take('COMMENT', e + 2 - off)
    }
    if (c === '"') { take('OQUOTE', 1); return modes.push({ kind: 'quote' }) }
    const here = /^<<(-?)([\p{L}_][\p{L}\p{N}_-]*)[ \t\r]*\n/u.exec(text.slice(off, off + 200))
    if (here) { take('OHEREDOC', here[0].length, { flush: here[1] === '-' }); return modes.push({ kind: 'heredoc', marker: here[2] }) }
    if (/[0-9]/.test(c)) return take('NUMBER', /^\d+(\.\d+)?([eE][-+]?\d+)?/.exec(text.slice(off, off + 60))[0].length)
    if (ID_START.test(c)) {
      let n = 1
      while (off + n < text.length && ID_PART.test(text[off + n])) n++
      return take('IDENT', n)
    }
    if (m.template && m.depth === 0 && (c === '}' || text.startsWith('~}', off))) {
      const t = take('TEND', c === '}' ? 1 : 2)
      t.trim = t.text.length === 2
      return modes.pop()
    }
    if (text.startsWith('**', off)) {
      const t = take('INVALID', 2)
      report('Unsupported operator', '"**" is not a supported operator. Exponentiation is not supported as an operator.', t)
      return t
    }
    for (const op of [...OPS3, ...OPS2]) if (text.startsWith(op, off)) return take(op, op.length)
    if (OPS1.includes(c)) {
      if (c === '{') m.depth++
      if (c === '}') m.depth--
      return take(c, 1)
    }
    const t = take('INVALID', 1)
    if (c === "'") {
      const q = /^'[^'\n]*'/.exec(text.slice(t.start.off))
      if (q) { advance(q[0].length - 1); t.text = q[0]; t.end = pos() }
      report('Invalid character', 'Single quotes are not valid. Use double quotes (") to enclose strings.', t)
    } else if (c in BITWISE) report('Unsupported operator', `Bitwise operators are not supported.${BITWISE[c]}`, t)
    else if (c in SPECIAL) report('Invalid character', SPECIAL[c], t)
    else if (c === '“' || c === '”') report('Invalid character', '"Curly quotes" are not valid here. These can sometimes be inadvertently introduced when sharing code via documents or discussion forums. It might help to replace the character with a "straight quote".', t)
    else report('Invalid character', 'This character is not used within the language.', t)
    return t
  }

  const templateStart = () => {
    const two = text.slice(off, off + 2)
    if (two !== '${' && two !== '%{') return false
    const trim = text[off + 2] === '~'
    take(two === '${' ? 'INTERP' : 'CTRL', trim ? 3 : 2, { trim })
    modes.push({ kind: 'normal', depth: 0, template: true })
    return true
  }

  const quote = () => {
    if (text[off] === '"') { take('CQUOTE', 1); return modes.pop() }
    if (templateStart()) return undefined
    let n = 0
    let value = ''
    let bad = null
    for (;;) {
      const c = text[off + n]
      if (c === undefined || c === '"') break
      if (c === '\n') {
        const t = take('LIT', n + 1, { value })
        report('Invalid multi-line string', 'Quoted strings may not be split over multiple lines. To produce a multi-line string, either use the \\n escape to represent a newline character or use the "heredoc" multi-line template syntax.', t)
        return modes.pop()
      }
      const two = text.slice(off + n, off + n + 3)
      if (two === '$${' || two === '%%{') { value += two.slice(1); n += 3; continue }
      if (two.startsWith('${') || two.startsWith('%{')) break
      if (c === '\\') {
        const e = text[off + n + 1]
        const simple = { n: '\n', r: '\r', t: '\t', '"': '"', '\\': '\\' }[e]
        if (simple !== undefined) { value += simple; n += 2; continue }
        const u = /^\\(?:u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8}))/.exec(text.slice(off + n, off + n + 10))
        if (u) { value += String.fromCodePoint(parseInt(u[1] ?? u[2], 16)); n += u[0].length; continue }
        bad ??= n
        n += 2
        continue
      }
      value += c
      n++
    }
    const t = take('LIT', n, { value })
    if (bad !== null) {
      const s = { line: t.start.line, col: t.start.col + bad, off: t.start.off + bad }
      report('Invalid escape sequence', `The symbol "${t.text[bad + 1]}" is not a valid escape sequence selector.`, { start: s, end: { line: s.line, col: s.col + 2, off: s.off + 2 } })
    }
    return t
  }

  const heredoc = m => {
    if (col === 1) {
      const rest = text.slice(off)
      const end = new RegExp(`^[ \\t]*${m.marker}(?=[ \\t\\r]*(\\n|$))`).exec(rest)
      if (end) { take('CHEREDOC', end[0].length); return modes.pop() }
    }
    if (templateStart()) return undefined
    let n = 0
    let value = ''
    for (;;) {
      const c = text[off + n]
      if (c === undefined) break
      const three = text.slice(off + n, off + n + 3)
      if (three === '$${' || three === '%%{') { value += three.slice(1); n += 3; continue }
      if (three.startsWith('${') || three.startsWith('%{')) break
      value += c
      n++
      if (c === '\n') break
    }
    return take('LIT', n, { value })
  }

  while (off < text.length) {
    const m = modes.at(-1)
    if (m.kind === 'normal') normal(m)
    else if (m.kind === 'quote') quote()
    else heredoc(m)
  }
  toks.push({ type: 'EOF', text: '', start: pos(), end: pos() })
  return { toks, diags }
}
