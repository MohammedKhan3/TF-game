// Lexer, parser, expressions, functions, types and diagnostics.
import test from 'node:test'
import assert from 'node:assert/strict'
import { fmt, functionNames, highlight, parseHCL, Workspace } from '../../src/tf/index.js'
import { text } from './fixtures/registry.mjs'

const consoleWs = (files = {}) => { const ws = new Workspace({ files: { 'main.tf': 'locals {\n  a = 1\n}\n', ...files } }); ws.run('init'); return ws }
const ws = consoleWs()
const evaluate = e => { const r = ws.run(`console ${e}`); return r.ok ? text(r).trim() : `ERR ${r.diagnostics[0].summary}` }

const same = cases => { for (const [e, want] of cases) assert.equal(evaluate(e), want, e) }

test('operators, templates and precedence', () => same([
  ['1 + 2 * 3', '7'], ['(1 + 2) * 3', '9'], ['7 % 4', '3'], ['0.1 + 0.2', '0.3'], ['-(2 - 5)', '3'],
  ['1 < 2 && !false', 'true'], ['true || false && false', 'true'], ['1 == "1"', 'false'], ['"a" != "b"', 'true'],
  ['true ? "yes" : "no"', '"yes"'], ['"n=${1 + 1}"', '"n=2"'], ['"%{ if true }on%{ else }off%{ endif }"', '"on"'],
  ['"%{ for x in ["a", "b"] }<${x}>%{ endfor }"', '"<a><b>"'], ['"$${x}"', '"${x}"'], ['"a\\tb"', '"a\\tb"'], ['null', 'null'],
]))
test('for expressions, splats and indexing', () => same([
  ['[for x in [1, 2, 3] : x * 2 if x > 1][1]', '6'], ['{ for k, v in { a = 1 } : v => k }["1"]', '"a"'],
  ['{ for x in ["ab", "ac", "b"] : substr(x, 0, 1) => x... }["a"][1]', '"ac"'],
  ['join(",", [{ n = "x" }, { n = "y" }][*].n)', '"x,y"'], ['length("solo"[*])', '1'], ['[10, 20][1]', '20'], ['{ a = { b = 5 } }.a.b', '5'],
]))
test('functions', () => same([
  ['length([1, 2])', '2'], ['length("héé")', '3'], ['lookup({ a = 1 }, "b", 9)', '9'], ['merge({ a = 1 }, { a = 2 }).a', '2'], ['join("-", concat(["a"], ["b"]))', '"a-b"'],
  ['length(toset(["a", "a"]))', '1'], ['tostring(5)', '"5"'], ['tonumber("4.5")', '4.5'], ['join(",", keys({ b = 1, a = 2 }))', '"a,b"'], ['sum(values({ b = 1, a = 2 }))', '3'],
  ['contains(["a"], "a")', 'true'], ['element(["a", "b"], 3)', '"b"'], ['length(flatten([[1], [2, [3]]]))', '3'], ['length(distinct([1, 1, 2]))', '2'],
  ['join(",", range(3))', '"0,1,2"'], ['max(1, 5, 3)', '5'], ['min(4, 2)', '2'], ['ceil(1.2)', '2'], ['floor(1.8)', '1'], ['abs(-3)', '3'],
  ['split(",", "a,b")[1]', '"b"'], ['upper("a")', '"A"'], ['lower("A")', '"a"'], ['title("old relay")', '"Old Relay"'], ['replace("a-b", "-", "+")', '"a+b"'],
  ['format("%s-%03d", "x", 7)', '"x-007"'], ['trimspace("  a ")', '"a"'], ['substr("hello", 1, 3)', '"ell"'], ['zipmap(["a"], [1]).a', '1'], ['coalesce("", "b")', '"b"'],
  ['try({}.x, "fallback")', '"fallback"'], ['can(tonumber("x"))', 'false'], ['cidrsubnet("10.0.0.0/16", 8, 2)', '"10.0.2.0/24"'], ['reverse([1, 2])[0]', '2'],
  ['sort(["b", "a"])[0]', '"a"'], ['index(["a", "b"], "b")', '1'], ['one(["x"])', '"x"'], ['length(setunion(["a"], ["b"]))', '2'], ['length(tolist(["a"]))', '1'], ['tomap({ a = 1 })["a"]', '1'],
  ['length(jsonencode({ b = 1 }))', '7'],
]))
test('function and expression errors', () => {
  same([['nope(1)', 'ERR Call to unknown function'], ['length(1)', 'ERR Error in function call'], ['upper([])', 'ERR Invalid function argument'], ['upper()', 'ERR Not enough function arguments'], ['upper("a", "b")', 'ERR Too many function arguments'],
    ['[1][4]', 'ERR Invalid index'], ['{ a = 1 }.b', 'ERR Unsupported attribute'], ['1 + "x"', 'ERR Invalid operand'], ['1 / 0', 'ERR Division by zero'], ['true ? 1 : [1]', 'ERR Inconsistent conditional result types'], ['var.nope', 'ERR Reference to undeclared input variable']])
  assert.match(ws.run('console lenght([1])').diagnostics[0].detail, /There is no function named "lenght"\. Did you mean "length"\?/)
  assert.ok(functionNames.length >= 40)
})

test('parser: blocks, labels, heredocs and comments', () => {
  const r = parseHCL('# c\nresource "a" "b" {\n  x = 1 // d\n  /* e */\n  lifecycle {\n    y = [1,\n      2]\n  }\n  h = <<-EOT\n    one\n      two\n  EOT\n}\n')
  assert.deepEqual(r.diags, [])
  const b = r.ast.blocks[0]
  assert.deepEqual([b.type, ...b.labels], ['resource', 'a', 'b'])
  assert.deepEqual([...b.body.attrs.keys()], ['x', 'h'])
  assert.equal(b.body.blocks[0].type, 'lifecycle')
  assert.equal(b.body.attrs.get('x').range.start.line, 3)
})
const syntax = (src, summary, line, col) => {
  const d = parseHCL(src).diags[0]
  assert.equal(d?.summary, summary, src)
  assert.equal(d.range.start.line, line, src)
  if (col) assert.equal(d.range.start.col, col, src)
}
test('parser: syntax errors carry line and column', () => {
  syntax('resource "a" "b" {\n  x = 1\n', 'Unclosed configuration block', 1, 18)
  syntax('locals {\n  a = \n}\n', 'Invalid expression', 2)
  syntax('locals {\n  a = [1, 2\n}\n', 'Missing item separator', 3)
  syntax('locals {\n  a = "x\n}\n', 'Invalid multi-line string', 2)
  syntax("locals {\n  a = 'x'\n}\n", 'Invalid character', 2, 7)
  syntax('locals {\n  a = 1 b = 2\n}\n', 'Missing newline after argument', 2, 9)
  syntax('locals {\n  a = 1\n  a = 2\n}\n', 'Attribute redefined', 3, 3)
  syntax('locals\n{\n}\n', 'Invalid block definition', 1)
  syntax('locals {\n  a = "\\q"\n}\n', 'Invalid escape sequence', 2, 8)
  syntax('/* never closed\n', 'Argument or block definition required', 1, 1)
})

test('diagnostics are boxed like the CLI and carry a location', () => {
  const w = consoleWs({ 'main.tf': 'output "x" {\n  value = var.colr\n}\nvariable "color" {\n  default = 1\n}\n' })
  const r = w.run('terraform validate')
  assert.equal(r.ok, false)
  const lines = r.lines.map(l => l.text)
  assert.equal(lines[0], '╷')
  assert.equal(lines.at(-1), '╵')
  assert.equal(lines[1], '│ Error: Reference to undeclared input variable')
  assert.ok(lines.includes('│   on main.tf line 2, in output "x":'))
  assert.ok(lines.includes('│    2:   value = var.colr'))
  const d = r.diagnostics[0]
  assert.deepEqual([d.severity, d.file, d.line, d.column, d.snippet], ['error', 'main.tf', 2, 11, '  value = var.colr'])
  assert.match(d.detail, /Did you mean "color"\?/)
  assert.doesNotMatch(text(w.run('terraform validate -no-color')), /[╷│╵]/)
})

test('fmt', () => {
  const messy = 'resource "a" "b"{\nx=1\n    longer   = [ 1,2 ]\n  tags={\n  a="${ var.x }"\n  }\n}\n'
  const clean = 'resource "a" "b" {\n  x      = 1\n  longer = [1, 2]\n  tags = {\n    a = "${var.x}"\n  }\n}\n'
  assert.equal(fmt(messy), clean)
  assert.equal(fmt(clean), clean)
  const w = new Workspace({ files: { 'main.tf': messy, 'ok.tf': clean, 'm/x.tf': messy } })
  assert.equal(w.run('terraform fmt -check').exitCode, 3)
  assert.equal(w.files['main.tf'], messy)
  const r = w.run('terraform fmt')
  assert.equal(text(r), 'main.tf')
  assert.equal(w.files['main.tf'], clean)
  assert.equal(w.files['m/x.tf'], messy)
  assert.equal(text(w.run('terraform fmt -recursive')), 'm/x.tf')
  w.setFile('bad.tf', 'x = [')
  assert.equal(w.run('terraform fmt').ok, false)
})

test('highlight covers every character', () => {
  const src = '# note\nresource "slate_lamp" "a" {\n  power = upper("x-${var.p}") == null ? 1 : local.z\n}\n@'
  const toks = highlight(src)
  assert.equal(toks.map(t => t.text).join(''), src)
  const cls = s => toks.find(t => t.text === s)?.cls
  assert.deepEqual(['# note', 'resource', 'power', 'upper', 'var', 'p', 'null', '1', '${', '@'].map(cls), ['comment', 'keyword', 'attr', 'func', 'ref', 'prop', 'const', 'number', 'interp', 'error'])
  assert.equal(highlight('a = "unclosed').map(t => t.text).join(''), 'a = "unclosed')
})
test('broken text never crashes a command', () => {
  const src = 'variable "n" {\n  default = ["a", "b"]\n}\nresource "terraform_data" "t" {\n  for_each = toset(var.n)\n  input = "${each.key}-${upper("x")}"\n}\noutput "o" {\n  value = { for k, v in terraform_data.t : k => v.id if k != "" }\n}\n'
  for (let i = 0; i < src.length; i++) {
    for (const broken of [src.slice(0, i), src.slice(0, i) + src.slice(i + 1), `${src.slice(0, i)}{${src.slice(i)}`]) {
      const w = consoleWs({ 'main.tf': broken })
      const r = w.run('terraform plan')
      assert.ok(r.ok || r.diagnostics.length > 0, broken)
      assert.equal(w.highlight(broken).map(t => t.text).join(''), broken)
    }
  }
})
test('a damaged lock file is reported, not fatal', () => {
  const w = consoleWs({ '.terraform.lock.hcl': 'provider "x" {' })
  assert.doesNotThrow(() => w.run('terraform plan'))
})
