// The small part of a POSIX shell that people type around `terraform`: quotes, `&&`, `||`, `;`, comments and environment variables.

/** Splits a command line like a POSIX shell would (quotes and backslashes; no expansion). */
export const splitArgs = line => splitLine(line).flatMap(c => c.words)

/**
 * Splits a line into simple commands: [{words, op, raw, env?, shell?}], where op (null, '&&', '||' or ';') stands before the command.
 * env: assignments in front of the command ([[name, value]]), which are not among its words.
 * shell: the words of `export`, `unset` or a plain assignment (then ['=']). They only matter to terraform, which handles them:
 * their `words` are ['terraform'], so that whoever hands out the commands of a line passes them on.
 * A feature that is not available (pipes, redirection, background jobs) is reported in `unsupported`, a syntax error in `error`.
 */
export function splitLine(line) {
  const out = []
  let words = []
  let plain = [] // for each word: is the part before its first = free of quotes?
  let cur = null
  let quoted = -1 // where the first quote of the word stood
  let q = null
  let op = null
  let from = 0
  const word = () => { if (cur !== null) { words.push(cur); const n = cur.indexOf('='); plain.push(n > 0 && (quoted < 0 || quoted > n)) } cur = null; quoted = -1 }
  const end = (i, next) => {
    word()
    if (words.length) out.push({ ...command(words, plain), op, raw: line.slice(from, i).trim() })
    else if (next !== null || (op !== null && op !== ';')) out.error ??= next === null ? 'unexpected end of file' : `"${next}" unexpected`
    words = []
    plain = []
    op = next
  }
  let i = 0
  for (; i < line.length; i++) {
    const c = line[i]
    if (q !== "'" && ((c === '$' && /[\w{(]/.test(line[i + 1] ?? '')) || c === '`')) out.unsupported ??= c === '`' ? 'command in backticks (`)' : 'value of a variable or command ($)'
    if (q === "'") { if (c === "'") q = null; else cur += c } else if (q === '"') {
      if (c === '"') q = null
      else if (c === '\\' && '"\\$`'.includes(line[i + 1])) cur += line[++i]
      else cur += c
    } else if (c === "'" || c === '"') { q = c; cur ??= ''; if (quoted < 0) quoted = cur.length } else if (/\s/.test(c)) word()
    else if (c === '#' && cur === null) break
    else if (c === '\\' && i + 1 < line.length) cur = (cur ?? '') + line[++i]
    else if (c === ';' || line.startsWith('&&', i) || line.startsWith('||', i)) {
      const n = c === ';' ? 1 : 2
      end(i, line.slice(i, i + n))
      i += n - 1
      from = i + 1
    } else if ('|<>&'.includes(c)) { out.unsupported ??= c === '|' ? 'pipe (|)' : c === '&' ? 'background job (&)' : `redirection (${c})`; word() } else cur = (cur ?? '') + c
  }
  if (q) out.error ??= 'unterminated quoted string'
  end(i, null)
  return out
}
const ASSIGN = /^([A-Za-z_]\w*)=([\s\S]*)$/
/** Sorts out what the words of one command mean. */
function command(words, plain) {
  let n = 0
  while (n < words.length && plain[n] && ASSIGN.test(words[n])) n++
  const env = words.slice(0, n).map(w => ASSIGN.exec(w).slice(1))
  const rest = words.slice(n)
  if (!rest.length) return { words: ['terraform'], shell: ['='], env }
  if (rest[0] === 'export' || rest[0] === 'unset') return { words: ['terraform'], shell: rest, env: [] }
  return n ? { words: rest, env } : { words }
}
