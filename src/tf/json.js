// Explains why a text is not valid JSON, in the words of the reader behind jsondecode().
const show = c => (c === "'" ? "'\\''" : c === '"' ? "'\"'" : `'${JSON.stringify(c).slice(1, -1)}'`)
export function jsonProblem(s) {
  let i = 0
  const bad = (where, at = i) => { throw new SyntaxError(`invalid character ${show([...s.slice(at)][0])}${where}`) }
  const need = () => { while (i < s.length && ' \t\r\n'.includes(s[i])) i++; if (i >= s.length) throw new SyntaxError('EOF'); return s[i] }
  const literal = (word) => {
    for (let n = 1; n < word.length; n++) {
      if (i + n >= s.length) throw new SyntaxError('unexpected EOF')
      if (s[i + n] !== word[n]) bad(` in literal ${word} (expecting '${word[n]}')`, i + n)
    }
    i += word.length
  }
  const string = () => {
    for (i++; s[i] !== '"'; i++) {
      if (i >= s.length) throw new SyntaxError('unexpected EOF')
      if (s[i] < ' ') bad(' in string literal')
      if (s[i] !== '\\') continue
      i++
      if (!'"\\/bfnrtu'.includes(s[i] ?? '')) bad(' in string escape code')
      if (s[i] === 'u') for (let n = 0; n < 4; n++) { i++; if (!/[0-9a-f]/i.test(s[i] ?? '')) bad(' in \\u hexadecimal character escape') }
    }
    i++
  }
  const value = () => {
    const c = need()
    const word = { t: 'true', f: 'false', n: 'null' }[c]
    if (word) return literal(word)
    if (c === '"') return string()
    if (c === '[') return list()
    if (c === '{') return object()
    const n = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?/.exec(s.slice(i))
    if (!n) bad(' looking for beginning of value')
    i += n[0].length
  }
  const list = () => {
    i++
    if (need() === ']') { i++; return }
    for (;;) {
      value()
      if (need() === ']') { i++; return }
      if (s[i] !== ',') bad(' after array element')
      i++
    }
  }
  const object = () => {
    i++
    if (need() === '}') { i++; return }
    for (let first = true; ; first = false) {
      if (need() !== '"') bad(first ? '' : ' looking for beginning of object key string')
      string()
      if (need() !== ':') bad(' after object key')
      i++
      value()
      if (need() === '}') { i++; return }
      if (s[i] !== ',') bad(' after object key:value pair')
      i++
    }
  }
  try { value(); return s.slice(i).trim() ? 'extraneous data after JSON object' : 'invalid JSON document' } catch (e) { return e.message }
}
