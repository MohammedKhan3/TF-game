// The small part of a POSIX shell that people type around `terraform`: quotes, `&&`, `||`, `;` and comments.

/** Splits a command line like a POSIX shell would (quotes and backslashes; no expansion). */
export const splitArgs = line => splitLine(line).flatMap(c => c.words)

/**
 * Splits a line into simple commands: [{words, op, raw}], where op (null, '&&', '||' or ';') stands before the command.
 * A feature that is not available (pipes, redirection, background jobs) is reported in `unsupported`, a syntax error in `error`.
 */
export function splitLine(line) {
  const out = []
  let words = []
  let cur = null
  let q = null
  let op = null
  let from = 0
  const word = () => { if (cur !== null) words.push(cur); cur = null }
  const end = (i, next) => {
    word()
    if (words.length) out.push({ words, op, raw: line.slice(from, i).trim() })
    else if (next !== null || (op !== null && op !== ';')) out.error ??= next === null ? 'unexpected end of file' : `"${next}" unexpected`
    words = []
    op = next
  }
  let i = 0
  for (; i < line.length; i++) {
    const c = line[i]
    if (q === "'") { if (c === "'") q = null; else cur += c } else if (q === '"') {
      if (c === '"') q = null
      else if (c === '\\' && '"\\$`'.includes(line[i + 1])) cur += line[++i]
      else cur += c
    } else if (c === "'" || c === '"') { q = c; cur ??= '' } else if (/\s/.test(c)) word()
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
