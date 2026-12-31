// Unified diff of two texts, as `diff -u` prints it (used by "terraform fmt -diff").
const CONTEXT = 3
export function unifiedDiff(name, a, b) {
  const x = a.split('\n')
  const y = b.split('\n')
  if (x.at(-1) === '') x.pop()
  if (y.at(-1) === '') y.pop()
  const t = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const rows = [] // [sign, text, line in a, line in b]
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && j < y.length && x[i] === y[j]) { rows.push([' ', x[i], i, j]); i++; j++ } else if (j >= y.length || (i < x.length && t[i + 1][j] >= t[i][j + 1])) rows.push(['-', x[i], i++, j])
    else rows.push(['+', y[j], i, j++])
  }
  const out = [`--- old/${name}`, `+++ new/${name}`]
  for (let k = 0; k < rows.length;) {
    while (k < rows.length && rows[k][0] === ' ') k++
    if (k === rows.length) break
    const from = Math.max(0, k - CONTEXT)
    let end = k
    for (let n = k; n < rows.length && n - end <= 2 * CONTEXT; n++) if (rows[n][0] !== ' ') end = n
    const hunk = rows.slice(from, end + CONTEXT + 1)
    const span = (sign, at) => { const n = hunk.filter(r => r[0] !== sign).length; const start = hunk[0][at] + (n ? 1 : 0); return n === 1 ? start : `${start},${n}` }
    out.push(`@@ -${span('+', 2)} +${span('-', 3)} @@`, ...hunk.map(r => r[0] + r[1]))
    k = end + 1
  }
  return out.join('\n')
}
