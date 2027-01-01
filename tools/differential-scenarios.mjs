// Scenarios for tools/differential.mjs. Each runs its command lines in one directory, first with the real CLI, then here.
//   {name, files, env?, steps: [{run, stdin?, files? (null deletes), quiet?}], known?: 'why this may differ'}
// Rules: only `terraform_data`; no `init` when an external provider is named.
import { DISCLOSED } from './differential-disclosed.mjs'
import { more as refused } from './differential-more.mjs'

export { DISCLOSED }
const list = []
const res = (name, body = '', type = 'terraform_data') => `resource "${type}" "${name}" {\n${body ? `${body}\n` : ''}}\n`
const INIT = { run: 'terraform init', quiet: true }
const APPLY = { run: 'terraform apply -auto-approve', quiet: true }
const step = x => (typeof x === 'string' ? { run: `terraform ${x}` } : x)
/** main: text of main.tf, or a map of files. steps: command strings without "terraform", or step objects. */
const add = (name, main, steps, extra = {}) => list.push({ ...(/^cli-(unknown-flag-(fmt|import|force-unlock)|extra-args)$/.test(name) ? { known: DISCLOSED.help, checks: ['help'] } : {}), ...(FOLLOW_ON.has(name) ? { known: DISCLOSED.first, checks: ['first'] } : {}), name, files: typeof main === 'string' ? { 'main.tf': main } : main, steps: steps.map(step), ...extra })
// The CLI goes on after a syntax error and reports what follows from it; only the first one is reported here.
const FOLLOW_ON = new Set(['comma-top', 'semicolon-char', 'backticks', 'single-quotes', 'curly-quotes', 'odd-char', 'dollar-char', 'bitwise-and', 'caret-char', 'missing-quote', 'missing-open-brace', 'unclosed-interpolation', 'label-interpolation', 'two-errors'].map(n => `syntax-${n}`))
const line = run => ({ run })
const A = res('a', '  input = "oak"')
const TWO = `${res('a', '  input = "oak"')}\n${res('b', '  input = terraform_data.a.output')}`

// ---- command line (T1, T3)
add('cli-init-positional', A, ['init foo', 'init foo bar'])
add('cli-validate-positional', A, [INIT, 'validate foo', 'validate foo bar'])
add('cli-and-chain', A, [line('terraform init && terraform plan'), line('terraform validate && terraform apply -auto-approve && terraform output')])
add('cli-and-stops-on-error', A, [INIT, line('terraform plan foo && terraform apply -auto-approve'), 'state list'])
add('cli-semicolon', A, [line('terraform init; terraform validate'), line('terraform plan foo; terraform validate;')])
add('cli-or', A, [INIT, line('terraform plan foo || terraform validate'), line('terraform validate || terraform plan')])
add('cli-comment', A, [line('terraform init # prepare the directory'), line('terraform validate   # check && terraform plan')])
add('cli-hash-inside-word', 'variable "x" {}\noutput "x" {\n  value = var.x\n}\n', [INIT, line('terraform plan -var x=a#b'), line("terraform plan -var 'x=a && b; c'")])
add('cli-chain-prompt', A, [INIT, { run: 'terraform apply && terraform state list', stdin: 'yes\n' }, { run: 'terraform destroy && terraform state list', stdin: 'no\n' }])
for (const c of ['init', 'validate', 'plan', 'apply', 'destroy', 'output', 'show', 'refresh', 'graph', 'providers', 'version', 'fmt', 'console', 'taint', 'untaint', 'import', 'force-unlock']) add(`cli-unknown-flag-${c}`, A, [INIT, `${c} -wibble`])
add('cli-unknown-command', A, ['plam', 'aply', 'wibble', 'initt'])
add('cli-extra-args', A, [INIT, 'plan foo', 'apply foo bar', 'destroy foo', 'output a b', 'show a b', 'force-unlock', 'import a', 'taint', 'graph foo', 'providers foo', 'refresh foo', 'version foo'])
add('cli-chdir', { 'main.tf': A, 'sub/main.tf': res('inner', '  input = 1') }, ['-chdir', '-chdir=', '-chdir=nowhere plan', '-chdir=. init', '-chdir=. validate'])
add('cli-chdir-sub', { 'main.tf': A, 'sub/main.tf': res('inner', '  input = 1') }, ['-chdir=sub init', '-chdir=sub validate', '-chdir=sub plan', '-chdir=sub apply -auto-approve', '-chdir=sub state list', 'state list', 'plan'])
add('cli-flag-forms', A, [INIT, 'plan --input=false', 'plan -input false', 'plan -lock=maybe', 'plan -out', 'plan -parallelism=x', 'plan -parallelism=2', 'plan -refresh=false', 'plan -destroy -refresh-only'])
add('cli-flag-order', A, [INIT, 'plan foo -destroy', 'plan -destroy foo'])
add('cli-version', A, ['version', '-version', '--version', '-v'])
add('cli-help', A, ['-help', '--help', '-h', 'help'], { known: DISCLOSED.help, checks: ['help'] })

// ---- validate before init, inconsistent directories (T2)
const NEED = 'terraform {\n  required_providers {\n    reach = {\n      source  = "farrow/reach"\n      version = "~> 2.0"\n    }\n  }\n}\n'
add('provider-missing', NEED, ['validate', 'plan', 'apply', 'destroy', 'refresh'])
add('provider-missing-two', NEED.replace('    reach', '    aether = {\n      source = "farrow/aether"\n    }\n    reach'), ['validate', 'plan'])
add('provider-missing-json', NEED, ['validate -json'])
add('uninitialised-builtin', A, ['validate', 'plan', 'state list', 'output', 'show'])
add('empty-directory', {}, ['init', 'validate', 'plan', 'apply', 'destroy', 'refresh', 'output', 'state list', 'show', 'fmt', 'graph'])
add('empty-directory-providers', {}, ['providers'], { known: 'the message contains the name of the directory', checks: ['wrap'] })

// ---- index on a single resource (T5)
add('index-on-single', `${A}\noutput "n" {\n  value = terraform_data.a[0].input\n}\n`, [INIT, 'validate', 'plan'])
add('index-on-single-key', `${A}\noutput "n" {\n  value = terraform_data.a["x"].input\n}\n`, [INIT, 'validate'])
add('index-on-single-in-resource', `${A}\n${res('b', '  input = terraform_data.a[0].id')}`, [INIT, 'validate'])
add('index-on-single-whole', `${A}\noutput "n" {\n  value = terraform_data.a[0]\n}\n`, [INIT, 'validate'])
add('splat-on-single', `${A}\noutput "n" {\n  value = terraform_data.a[*].input\n}\n`, [INIT, 'validate', 'plan'])
add('index-in-depends-on', `${A}\n${res('b', '  depends_on = [terraform_data.a[0]]')}`, [INIT, 'validate'])
add('index-variable-key', `${A}\nvariable "k" {\n  default = 0\n}\noutput "n" {\n  value = terraform_data.a[var.k]\n}\n`, [INIT, 'validate', 'plan'])

// ---- syntax (T7 to T9)
const syntax = {
  'comma-after-argument': 'resource "terraform_data" "a" {\n  input = 1,\n}\n',
  'comma-top': 'x = 1, y = 2\n',
  'semicolon-char': 'resource "terraform_data" "a" {\n  input = 1;\n}\n',
  backticks: 'resource "terraform_data" "a" {\n  input = `oak`\n}\n',
  'single-quotes': "resource \"terraform_data\" \"a\" {\n  input = 'oak'\n}\n",
  'curly-quotes': 'resource "terraform_data" "a" {\n  input = “oak”\n}\n',
  'odd-char': 'resource "terraform_data" "a" {\n  input = 1 @ 2\n}\n',
  'dollar-char': 'resource "terraform_data" "a" {\n  input = $x\n}\n',
  'bitwise-and': 'resource "terraform_data" "a" {\n  input = 1 & 2\n}\n',
  'caret-char': 'resource "terraform_data" "a" {\n  input = 2 ^ 3\n}\n',
  'two-in-one-line': 'resource "terraform_data" "a" { input = 1 triggers_replace = 2 }\n',
  'two-in-one-line-comma': 'resource "terraform_data" "a" { input = 1, triggers_replace = 2 }\n',
  'one-line-newline': 'resource "terraform_data" "a" { input = 1\n}\n',
  'nested-one-line': 'resource "terraform_data" "a" { lifecycle { prevent_destroy = true } }\n',
  'equals-before-brace': 'resource "terraform_data" "a" = {\n  input = 1\n}\n',
  'equals-only-type': 'resource = {\n  input = 1\n}\n',
  'colon-argument': 'resource "terraform_data" "a" {\n  input: 1\n}\n',
  'missing-value': 'resource "terraform_data" "a" {\n  input =\n}\n',
  'missing-equals': 'resource "terraform_data" "a" {\n  input 1\n}\n',
  'missing-quote': 'resource "terraform_data" "a" {\n  input = "oak\n}\n',
  'missing-open-brace': 'resource "terraform_data" "a"\n  input = 1\n}\n',
  'brace-next-line': 'resource "terraform_data" "a"\n{\n  input = 1\n}\n',
  'extra-close-brace': 'resource "terraform_data" "a" {\n  input = 1\n}\n}\n',
  'missing-close-bracket': 'resource "terraform_data" "a" {\n  input = [1, 2\n}\n',
  'missing-comma-list': 'resource "terraform_data" "a" {\n  input = [1 2]\n}\n',
  'missing-close-paren': 'resource "terraform_data" "a" {\n  input = upper("a"\n}\n',
  'missing-object-equals': 'resource "terraform_data" "a" {\n  input = { a 1 }\n}\n',
  'unclosed-interpolation': 'resource "terraform_data" "a" {\n  input = "x ${1 + 2"\n}\n',
  'extra-in-interpolation': 'resource "terraform_data" "a" {\n  input = "x ${1 2} y"\n}\n',
  'bad-escape': 'resource "terraform_data" "a" {\n  input = "a\\qb"\n}\n',
  'quoted-argument-name': 'resource "terraform_data" "a" {\n  "input" = 1\n}\n',
  'argument-twice': 'resource "terraform_data" "a" {\n  input = 1\n  input = 2\n}\n',
  'stray-word': 'hello\n',
  'stray-number': '42\n',
  'conditional-no-else': 'resource "terraform_data" "a" {\n  input = true ? 1\n}\n',
  'for-no-colon': 'resource "terraform_data" "a" {\n  input = [for x in [1] x]\n}\n',
  'operator-dangling': 'resource "terraform_data" "a" {\n  input = 1 +\n}\n',
  'label-interpolation': 'resource "terraform_data" "a${1}" {\n}\n',
  'trailing-text-after-block': 'resource "terraform_data" "a" {\n} hello\n',
  'attribute-name-missing': 'output "x" {\n  value = terraform_data.a.\n}\n',
  'heredoc-unclosed': 'output "x" {\n  value = <<EOT\nhello\n}\n',
}
for (const [n, t] of Object.entries(syntax)) add(`syntax-${n}`, t, ['validate'])
add('syntax-two-errors', { 'main.tf': syntax['comma-after-argument'], 'other.tf': syntax.backticks.replace('"a"', '"b"') }, ['validate'])
add('syntax-init', syntax['comma-after-argument'], ['init'])
add('syntax-plan', syntax['comma-after-argument'], ['plan'])

// ---- structure
const structure = {
  'unknown-block': 'resorce "terraform_data" "a" {\n}\n',
  'unknown-block-far': 'bridge "a" {\n}\n',
  'argument-at-top': 'input = 1\n',
  'missing-name': 'resource "terraform_data" {\n}\n',
  'missing-labels': 'resource {\n}\n',
  'too-many-labels': 'resource "terraform_data" "a" "b" {\n}\n',
  'variable-no-name': 'variable {\n}\n',
  'locals-label': 'locals "x" {\n  a = 1\n}\n',
  'bad-resource-name': 'resource "terraform_data" "1a" {\n}\n',
  'bad-resource-name-space': 'resource "terraform_data" "my bridge" {\n}\n',
  'duplicate-variable': 'variable "a" {\n}\nvariable "a" {\n}\n',
  'duplicate-output': 'output "a" {\n  value = 1\n}\noutput "a" {\n  value = 2\n}\n',
  'duplicate-local': 'locals {\n  a = 1\n}\nlocals {\n  a = 2\n}\n',
  'variable-type-quoted': 'variable "a" {\n  type = "number"\n}\n',
  'variable-type-quoted-list': 'variable "a" {\n  type = "list"\n}\n',
  'variable-type-quoted-map': 'variable "a" {\n  type = "map"\n}\n',
  'variable-type-quoted-other': 'variable "a" {\n  type = "wibble"\n}\n',
  'variable-type-quoted-string': 'variable "a" {\n  type = "string"\n}\n',
  'variable-type-unknown': 'variable "a" {\n  type = text\n}\n',
  'variable-type-bare-list': 'variable "a" {\n  type = list\n}\n',
  'variable-type-list-no-arg': 'variable "a" {\n  type = list()\n}\n',
  'variable-type-set': 'variable "a" {\n  type = set\n}\n',
  'variable-type-object': 'variable "a" {\n  type = object\n}\n',
  'variable-default-mismatch': 'variable "a" {\n  type    = number\n  default = "wide"\n}\n',
  'variable-default-reference': 'variable "a" {\n  default = var.b\n}\nvariable "b" {\n}\n',
  'variable-unsupported': 'variable "a" {\n  length = 4\n}\n',
  'variable-reserved': 'variable "count" {\n}\n',
  'output-no-value': 'output "a" {\n}\n',
  'lifecycle-unknown': res('a', '  lifecycle {\n    keep = true\n  }'),
  'lifecycle-non-constant': `variable "k" {\n  default = true\n}\n${res('a', '  lifecycle {\n    prevent_destroy = var.k\n  }')}`,
  'check-no-assert': 'check "x" {\n}\n',
  'check-assert-incomplete': 'check "x" {\n  assert {\n    condition = true\n  }\n}\n',
  'check-assert-constant': 'check "x" {\n  assert {\n    condition     = true\n    error_message = "No."\n  }\n}\n',
  'precondition-constant': res('a', '  lifecycle {\n    precondition {\n      condition     = 1 == 2\n      error_message = "No."\n    }\n  }'),
  'postcondition-constant': res('a', '  lifecycle {\n    postcondition {\n      condition     = true\n      error_message = "No."\n    }\n  }'),
  'precondition-incomplete': res('a', '  lifecycle {\n    precondition {\n    }\n  }'),
  'validation-other-variable': 'variable "a" {\n  validation {\n    condition     = 1 == 1\n    error_message = "No."\n  }\n}\n',
  'required-version-old': 'terraform {\n  required_version = "< 1.0"\n}\n',
  'required-version-bad': 'terraform {\n  required_version = "banana"\n}\n',
  'terraform-unknown-argument': 'terraform {\n  version = "1"\n}\n',
  'terraform-unknown-block': 'terraform {\n  provider "x" {\n  }\n}\n',
  'moved-incomplete': 'moved {\n  from = terraform_data.a\n}\n',
  'moved-expression': 'moved {\n  from = "terraform_data.a"\n  to   = terraform_data.b\n}\n',
  'depends-on-quoted': `${A}\n${res('b', '  depends_on = ["terraform_data.a"]')}`,
  'depends-on-expression': `${A}\n${res('b', '  depends_on = terraform_data.a')}`,
  'count-and-foreach': res('a', '  count    = 2\n  for_each = toset(["x"])'),
  'module-no-source': 'module "m" {\n}\n',
  'module-missing-dir': 'module "m" {\n  source = "./nowhere"\n}\n',
  'module-bare-source': 'module "m" {\n  source = "modules/m"\n}\n',
  'ignore-changes-quoted': res('a', '  lifecycle {\n    ignore_changes = ["input"]\n  }'),
  'ignore-changes-all': res('a', '  lifecycle {\n    ignore_changes = all\n  }'),
}
const VALIDATE_ONLY = new Set(['terraform-unknown-block'])
for (const [n, t] of Object.entries(structure)) add(`structure-${n}`, t, VALIDATE_ONLY.has(n) ? ['validate'] : ['validate', 'init'])
add('structure-two-errors', `${structure['duplicate-variable']}\n${structure['lifecycle-unknown']}`, ['validate'])

// ---- references and types
const refs = {
  'undeclared-resource': 'output "x" {\n  value = terraform_data.nope.id\n}\n',
  'undeclared-near': `${res('bridge')}\noutput "x" {\n  value = terraform_data.bridg.id\n}\n`,
  'undeclared-variable-near': 'variable "length" {\n  default = 1\n}\noutput "x" {\n  value = var.lenght\n}\n',
  'undeclared-local': 'output "x" {\n  value = local.nope\n}\n',
  'undeclared-module': 'output "x" {\n  value = module.nope.x\n}\n',
  'bare-word': 'output "x" {\n  value = oak\n}\n',
  'bare-type': 'output "x" {\n  value = terraform_data\n}\n',
  'attribute-missing': `${A}\noutput "x" {\n  value = terraform_data.a.length\n}\n`,
  'attribute-near': `${A}\noutput "x" {\n  value = terraform_data.a.imput\n}\n`,
  'self-reference': res('a', '  input = terraform_data.a.id'),
  'local-cycle': 'locals {\n  a = local.b\n  b = local.a\n}\n',
  'local-self': 'locals {\n  a = local.a\n}\n',
  'each-outside': res('a', '  input = each.key'),
  'count-outside': res('a', '  input = count.index'),
  'each-wrong': res('a', '  for_each = toset(["x"])\n  input    = each.name'),
  'count-wrong': res('a', '  count = 1\n  input = count.number'),
  'path-wrong': 'output "x" {\n  value = path.home\n}\n',
  'terraform-wrong': 'output "x" {\n  value = terraform.version\n}\n',
  'self-outside': res('a', '  input = self.id'),
  'data-incomplete': 'output "x" {\n  value = data.terraform_data\n}\n',
  'unknown-function': 'output "x" {\n  value = bridge("a")\n}\n',
  'near-function': 'output "x" {\n  value = uper("a")\n}\n',
  'function-too-few': 'output "x" {\n  value = split(",")\n}\n',
  'function-too-many': 'output "x" {\n  value = upper("a", "b")\n}\n',
  'function-type': 'output "x" {\n  value = length(5)\n}\n',
  'function-null': 'output "x" {\n  value = upper(null)\n}\n',
  'operand-type': 'output "x" {\n  value = "oak" + 1\n}\n',
  'operand-null': 'output "x" {\n  value = null + 1\n}\n',
  'operand-list': 'output "x" {\n  value = [1] + [2]\n}\n',
  'not-a-bool': 'output "x" {\n  value = !"oak"\n}\n',
  'condition-type': 'output "x" {\n  value = "oak" ? 1 : 2\n}\n',
  'condition-null': 'output "x" {\n  value = null ? 1 : 2\n}\n',
  'branches-differ': 'output "x" {\n  value = true ? [1] : { a = 1 }\n}\n',
  'index-out-of-range': 'output "x" {\n  value = [1, 2][5]\n}\n',
  'index-negative': 'output "x" {\n  value = [1, 2][-1]\n}\n',
  'index-key-missing': 'locals {\n  m = { a = 1 }\n}\noutput "x" {\n  value = local.m["b"]\n}\n',
  'index-attr-missing': 'locals {\n  m = { a = 1 }\n}\noutput "x" {\n  value = local.m.b\n}\n',
  'attribute-on-string': 'locals {\n  m = "oak"\n}\noutput "x" {\n  value = local.m.b\n}\n',
  'attribute-on-list': 'locals {\n  m = [{ a = 1 }]\n}\noutput "x" {\n  value = local.m.a\n}\n',
  'null-attribute': 'locals {\n  m = null\n}\noutput "x" {\n  value = local.m.a\n}\n',
  'interpolate-list': 'output "x" {\n  value = "a ${[1]}"\n}\n',
  'interpolate-null': 'output "x" {\n  value = "a ${null}"\n}\n',
  'for-over-string': 'output "x" {\n  value = [for c in "abc" : c]\n}\n',
  'for-over-null': 'output "x" {\n  value = [for c in null : c]\n}\n',
  'for-duplicate-key': 'output "x" {\n  value = { for c in ["a", "a"] : c => 1 }\n}\n',
  'divide-by-zero': 'output "x" {\n  value = 1 / 0\n}\n',
  'count-string': res('a', '  count = "two"'),
  'count-negative': res('a', '  count = -1'),
  'count-fraction': res('a', '  count = 1.5'),
  'count-null': res('a', '  count = null'),
  'foreach-null': res('a', '  for_each = null'),
  'foreach-number': res('a', '  for_each = 3'),
  'foreach-numbers-set': res('a', '  for_each = toset([1, 2])'),
  'missing-key-count': `${res('a', '  count = 2')}\noutput "x" {\n  value = terraform_data.a.id\n}\n`,
  'missing-key-each': `${res('a', '  for_each = toset(["x"])')}\noutput "x" {\n  value = terraform_data.a.id\n}\n`,
  'configure-id': res('a', '  id = "x"'),
  'unsupported-block': res('a', '  tags {\n    a = 1\n  }'),
  'argument-as-block': res('a', '  input {\n    a = 1\n  }'),
  'unsupported-near': res('a', '  imput = 1'),
}
for (const [n, t] of Object.entries(refs)) add(`refs-${n}`, t, [INIT, 'validate', 'plan'], n === 'divide-by-zero' ? { known: DISCLOSED.zero } : {})

// ---- values (T11, T18)
const values = {
  numbers: { a: '"${4}"', b: '"${4} m"', c: '4.50', d: '1e3', e: '0.1 + 0.2', f: '10 / 4', g: '-3 % 2', h: '2 * (3 + 4)', i: '100000000000', j: '1.0' },
  'template-types': { a: '"${true}"', b: '"${[1, 2]}"', c: '"${"x"}"', d: '"%{if true}a%{else}b%{endif}"', e: '"%{for x in [1, 2]}${x},%{endfor}"', f: '"$${x}"' },
  escapes: { a: '"a\\nb"', b: '"tab\\tx"', c: '"q\\"q"', d: '"\\u00e9"', e: '"back\\\\slash"' },
  heredocs: { a: '<<EOT\none\ntwo\nEOT\n', b: '<<-EOT\n    one\n      two\n    EOT\n' },
  collections: { a: '[1, "two", true]', b: '{ b = 1, a = "x" }', c: '{ "a b" = 1 }', d: 'toset(["b", "a", "b"])', e: 'tolist([1, 2])', f: 'tomap({ a = 1 })', g: '[]', h: '{}', i: '[[1], [2, 3]]', j: 'null' },
  splats: { a: '[{ n = 1 }, { n = 2 }][*].n', b: 'null[*]', c: '"x"[*]' },
  conditionals: { a: 'true ? 1 : 2', b: 'false ? "a" : 2', c: 'true ? null : "x"', d: '1 == 1 && "a" != "b"', e: 'true ? [1] : ["a", "b"]' },
  fors: { a: '[for i, x in ["a", "b"] : "${i}${x}"]', b: '{ for k, v in { a = 1, b = 2 } : k => v * 2 }', c: '[for x in [1, 2, 3] : x if x > 1]', d: '{ for x in ["ab", "ac", "b"] : substr(x, 0, 1) => x... }' },
  equality: { a: '1 == "1"', b: '[1] == [1]', c: '{ a = 1 } == { a = 1 }', d: 'null == null', e: '"a" == null' },
  strings: { a: 'upper("oak")', b: 'title("old bridge")', c: 'join("-", ["a", "b"])', d: 'split(",", "a,b")', e: 'replace("a-b", "-", "+")', f: 'format("%03d %s %q %v", 7, "x", "y", [1])', g: 'substr("bridge", 1, 3)', h: 'trimspace("  x ")', i: 'regex("[a-z]+", "12ab")', j: 'regexall("[0-9]", "a1b2")', k: 'formatlist("%s!", ["a", "b"])', l: 'trim("xxaxx", "x")', m: 'chomp("a\\n\\n")', n: 'indent(2, "a\\nb")', o: 'strrev("abc")', p: 'startswith("abc", "ab")', q: 'format("%.2f|%5s|%-5s|%x", 3.14159, "a", "b", 255)' },
  numerics: { a: 'max(1, 5, 3)', b: 'min(1, 5)', c: 'ceil(1.2)', d: 'floor(-1.2)', e: 'abs(-3)', f: 'pow(2, 10)', g: 'log(8, 2)', h: 'signum(-4)', i: 'parseint("ff", 16)', j: 'sum([1, 2.5])', k: 'range(3)', l: 'range(1, 10, 4)' },
  'collection-functions': { a: 'length({ a = 1 })', b: 'concat([1], [2])', c: 'contains(["a"], "a")', d: 'distinct([1, 1, 2])', e: 'element(["a", "b"], 3)', f: 'flatten([[1], [2, [3]]])', g: 'keys({ b = 1, a = 2 })', h: 'values({ b = 1, a = 2 })', i: 'lookup({ a = 1 }, "z", 9)', j: 'merge({ a = 1 }, { b = 2 })', k: 'reverse([1, 2])', l: 'slice([1, 2, 3], 1, 2)', m: 'sort(["b", "a"])', n: 'zipmap(["a"], [1])', o: 'chunklist([1, 2, 3], 2)', p: 'coalesce("", "b")', q: 'compact(["a", ""])', r: 'one([1])', s: 'setunion(["a"], ["b"])', t: 'setproduct(["a"], ["x", "y"])', u: 'index(["a", "b"], "b")', v: 'matchkeys(["i-1", "i-2"], ["a", "b"], ["b"])', w: 'transpose({ a = ["x", "y"], b = ["y"] })', x: 'coalescelist([], [1])', y: 'alltrue([true, false])', z: 'anytrue([true, false])' },
  'encoding-functions': { a: 'jsonencode({ a = [1, true, null] })', b: 'jsondecode("{\\"a\\": 1}")', c: 'base64encode("oak")', d: 'base64decode("b2Fr")', e: 'urlencode("a b&c")', f: 'cidrsubnet("10.0.0.0/16", 8, 2)', g: 'cidrhost("10.0.0.0/16", 5)', h: 'cidrnetmask("10.0.0.0/12")', i: 'try(jsondecode("x"), "fallback")', j: 'can(tonumber("x"))', k: 'tostring(5)', l: 'tonumber("5")', m: 'tobool("true")' },
}
for (const [n, o] of Object.entries(values)) add(`values-${n}`, Object.entries(o).map(([k, v]) => `output "${k}" {\n  value = ${v.endsWith('\n') ? v : `${v}\n`}}\n`).join('\n'), [INIT, 'plan', APPLY, 'output', 'output -json'])
add('values-long-fraction', 'output "x" {\n  value = 1 / 3\n}\n', [INIT, 'plan'], { known: DISCLOSED.digits })
for (const [n, e] of Object.entries({ jsondecode: 'jsondecode("{")', regex: 'regex("a", "b")', format: 'format("%d", "x")', element: 'element([], 0)', lookup: 'lookup({ a = 1 }, "z")', max: 'max()', tonumber: 'tonumber("wide")', index: 'index(["a"], "b")', slice: 'slice([1], 0, 4)', one: 'one([1, 2])', coalesce: 'coalesce("", null)', cidrsubnet: 'cidrsubnet("10.0.0.0/30", 8, 0)', tobool: 'tobool("maybe")', toset: 'toset("a")', try: 'try(local.a.b, tonumber("x"))', zipmap: 'zipmap(["a"], [])', base64decode: 'base64decode("%%")' })) add(`function-error-${n}`, `locals {\n  a = {}\n}\noutput "x" {\n  value = ${e}\n}\n`, [INIT, 'validate'])

// ---- variables (T14, T15, T17, K4)
const SPAN = 'variable "span" {\n  type = number\n}\n\noutput "span" {\n  value = var.span\n}\n'
add('var-prompt-wrong', SPAN, [INIT, { run: 'terraform plan', stdin: 'wide\n' }])
add('var-prompt-ok', SPAN, [INIT, { run: 'terraform plan', stdin: '4\n' }])
add('var-prompt-description', SPAN.replace('  type', '  description = "How wide?"\n  type'), [INIT, { run: 'terraform apply -auto-approve', stdin: '4\n' }])
add('var-prompt-sensitive', SPAN.replace('  type', '  sensitive = true\n  type').replace('value =', 'sensitive = true\n  value ='), [INIT, { run: 'terraform plan', stdin: '4\n' }])
add('var-invalid-auto-approve', SPAN, [INIT, 'apply -auto-approve -var span=wide', 'plan -var span=wide', 'destroy -auto-approve -var span=wide'])
add('var-invalid-env', SPAN, [INIT, 'plan', 'apply -auto-approve'], { env: { TF_VAR_span: 'wide' } })
add('var-spaces', SPAN, [INIT, line('terraform plan -var "span = 3"'), line('terraform plan -var "span =3"'), line('terraform plan -var "span= 3"'), line('terraform plan -var span'), line('terraform plan -input=false -var =3'), line('terraform plan -var ""')])
add('var-undeclared-tfvars-and-missing', { 'main.tf': SPAN, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'plan -input=false', { run: 'terraform plan', stdin: '3\n' }])
add('var-undeclared-init', { 'main.tf': SPAN, 'terraform.tfvars': 'spam = 3\n' }, ['init'])
add('var-undeclared-auto-approve', { 'main.tf': A, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'apply -auto-approve'])
add('var-undeclared-many', { 'main.tf': A, 'terraform.tfvars': 'spam = 3\nham = 4\neggs = 5\ntoast = 6\n' }, [INIT, 'plan', 'plan -compact-warnings'], { known: 'the CLI picks the two names it shows at random', checks: ['names'] })
add('var-undeclared-cli', A, [INIT, 'plan -var x=1'])
add('var-tfvars-type', { 'main.tf': SPAN, 'terraform.tfvars': 'span = [1]\n' }, [INIT, 'plan'])
add('var-tfvars-syntax', { 'main.tf': SPAN, 'terraform.tfvars': 'span = \n' }, [INIT, 'plan'])
add('var-tfvars-reference', { 'main.tf': SPAN, 'terraform.tfvars': 'span = var.x\n' }, [INIT, 'plan'])
add('var-file', { 'main.tf': SPAN, 'big.tfvars': 'span = 30\n' }, [INIT, 'plan -var-file=big.tfvars', 'plan -var-file=none.tfvars', 'plan -var-file=big.tfvars -var span=2', 'plan -var span=2 -var-file=big.tfvars'])
add('var-complex-cli', 'variable "l" {\n  type = list(string)\n}\noutput "l" {\n  value = var.l\n}\n', [INIT, line(`terraform plan -var 'l=["a","b"]'`), line('terraform plan -var l=a'), line(`terraform plan -var 'l=[a'`)])
add('var-object-optional', 'variable "o" {\n  type = object({\n    a = string\n    b = optional(number, 3)\n    c = optional(bool)\n  })\n  default = { a = "x" }\n}\noutput "o" {\n  value = var.o\n}\n', [INIT, 'plan', line(`terraform plan -var 'o={}'`)])
add('var-nullable', 'variable "n" {\n  type     = string\n  default  = "x"\n  nullable = false\n}\noutput "n" {\n  value = var.n\n}\n', [INIT, line('terraform plan -var n=null'), 'plan'])
add('var-two-invalid', 'variable "a" {\n  type = number\n}\nvariable "b" {\n  type = bool\n}\n', [INIT, 'plan -var a=x -var b=y', 'plan -input=false'])
add('var-validation-two', 'variable "a" {\n  default = 1\n  validation {\n    condition     = var.a > 2\n    error_message = "Too small."\n  }\n  validation {\n    condition     = var.a > 3\n    error_message = "Still too small."\n  }\n}\n', [INIT, 'plan', 'validate'])

// ---- plan and apply
add('plan-out-no-changes', A, [INIT, APPLY, 'plan -out=x', 'apply x', 'show x'])
add('plan-out-changes', A, [INIT, 'plan -out=x', 'show x', 'apply -var a=1 x', 'apply x', 'apply x', 'apply y'])
add('plan-out-output-only', 'output "x" {\n  value = 1\n}\n', [INIT, 'plan -out=x', 'apply x', 'plan'])
add('plan-detailed-exitcode', A, [INIT, 'plan -detailed-exitcode', APPLY, 'plan -detailed-exitcode'])
add('apply-empty', {}, ['apply', 'apply -auto-approve', 'plan', 'plan -destroy', 'destroy'])
add('apply-answers', A, [INIT, ...['y', 'YES', 'Yes', 'no', '', ' yes '].map(a => ({ run: 'terraform apply', stdin: `${a}\n` }))])
add('apply-input-false', A, [INIT, 'apply -input=false'])
add('apply-update-replace', res('a', '  input            = 1\n  triggers_replace = 1'), [INIT, APPLY, { run: 'terraform apply -auto-approve', files: { 'main.tf': res('a', '  input            = 2\n  triggers_replace = 1') } }, { run: 'terraform apply -auto-approve', files: { 'main.tf': res('a', '  input            = 2\n  triggers_replace = 2') } }])
add('apply-remove-block', TWO, [INIT, APPLY, { run: 'terraform apply -auto-approve', files: { 'main.tf': A } }, { run: 'terraform apply -auto-approve', files: { 'main.tf': '\n' } }])
add('apply-nested-diff', res('a', '  input = { list = [1, 2, 3], name = "x", deep = { a = 1 } }'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = { list = [1, 3, 4], name = "y", deep = { a = 1, b = [] } }') } }])
add('apply-type-change', res('a', '  input = "4"'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = 4') } }, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = [4]') } }, { run: 'terraform plan', files: { 'main.tf': res('a') } }])
add('apply-multiline', res('a', '  input = "one\\ntwo\\nthree"'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = "one\\n2\\nthree"') } }])
add('apply-json-string', res('a', '  input = jsonencode({ a = 1, b = [1, 2] })'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = jsonencode({ a = 2, b = [1, 2] })') } }])
add('apply-chain-unknown', TWO, [INIT, 'plan', APPLY, { run: 'terraform plan', files: { 'main.tf': TWO.replace('oak', 'ash') } }])
add('apply-count-grow', res('a', '  count = 1\n  input = count.index'), [INIT, APPLY, { run: 'terraform apply -auto-approve', files: { 'main.tf': res('a', '  count = 3\n  input = count.index') } }, { run: 'terraform apply -auto-approve', files: { 'main.tf': res('a', '  count = 0\n  input = count.index') } }])
add('apply-foreach-map', res('a', '  for_each = { x = 1, y = 2 }\n  input    = "${each.key}=${each.value}"'), [INIT, 'apply -auto-approve', 'state list', { run: 'terraform plan', files: { 'main.tf': res('a', '  for_each = { x = 1, z = 2 }\n  input    = "${each.key}=${each.value}"') } }])
add('apply-foreach-to-count', res('a', '  for_each = toset(["x"])'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  count = 1') } }, { run: 'terraform plan', files: { 'main.tf': res('a') } }])
add('apply-replace-flag', TWO, [INIT, APPLY, 'plan -replace=terraform_data.a', 'plan -replace=terraform_data.zzz', 'plan -replace=wibble', 'plan -replace=module.x', 'plan -destroy -replace=terraform_data.a'])
add('apply-cbd', `${res('a', '  triggers_replace = 1\n  lifecycle {\n    create_before_destroy = true\n  }')}\n${res('b', '  input = terraform_data.a.id')}`, [INIT, APPLY, { run: 'terraform apply -auto-approve', files: { 'main.tf': `${res('a', '  triggers_replace = 2\n  lifecycle {\n    create_before_destroy = true\n  }')}\n${res('b', '  input = terraform_data.a.id')}` } }])
add('apply-triggered-by', `${A}\n${res('b', '  lifecycle {\n    replace_triggered_by = [terraform_data.a]\n  }')}`, [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': `${res('a', '  input = "ash"')}\n${res('b', '  lifecycle {\n    replace_triggered_by = [terraform_data.a]\n  }')}` } }])
add('apply-ignore-changes', res('a', '  input = 1\n  lifecycle {\n    ignore_changes = [input]\n  }'), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': res('a', '  input = 2\n  lifecycle {\n    ignore_changes = [input]\n  }') } }])
add('apply-prevent-destroy', res('a', '  triggers_replace = 1\n  lifecycle {\n    prevent_destroy = true\n  }'), [INIT, APPLY, 'destroy -auto-approve', { run: 'terraform plan', files: { 'main.tf': res('a', '  triggers_replace = 2\n  lifecycle {\n    prevent_destroy = true\n  }') } }, 'plan -destroy'])
add('apply-postcondition', res('a', '  input = 1\n  lifecycle {\n    postcondition {\n      condition     = self.output == 2\n      error_message = "Not two."\n    }\n  }'), [INIT, 'plan', 'apply -auto-approve', 'state list'])
add('apply-check-warning', `${A}\ncheck "oak" {\n  assert {\n    condition     = terraform_data.a.input == "ash"\n    error_message = "Wrong wood."\n  }\n}\n`, [INIT, 'plan', { run: 'terraform apply', stdin: 'yes\n' }])
add('apply-check-warning-auto', `${A}\ncheck "oak" {\n  assert {\n    condition     = terraform_data.a.input == "ash"\n    error_message = "Wrong wood."\n  }\n}\n`, [INIT, 'apply -auto-approve', 'apply', 'apply -refresh-only -auto-approve', 'destroy -auto-approve'])
add('apply-target', TWO, [INIT, 'apply -auto-approve -target=terraform_data.a'])
add('destroy-target', `${TWO}\noutput "x" {\n  value = 1\n}\n`, [INIT, APPLY, 'destroy -auto-approve -target=terraform_data.a'])
// Plan warnings, "Applied changes may be incomplete" and outputs with -target (K1 to K3)
const OUTS = `${TWO}\n${res('c', '  input = terraform_data.b.output')}\noutput "x" {\n  value = 1\n}\noutput "b" {\n  value = terraform_data.b.output\n}\n`
const OAK = 'check "oak" {\n  assert {\n    condition     = terraform_data.a.output == "ash"\n    error_message = "Wrong wood."\n  }\n}\n'
const NOT_TWO = res('a', '  input = 1\n  lifecycle {\n    postcondition {\n      condition     = self.output == 2\n      error_message = "Not two."\n    }\n  }')
add('target-apply-asks', OUTS, [INIT, { run: 'terraform apply -target=terraform_data.a', stdin: 'yes\n' }, { run: 'terraform apply -target=terraform_data.b', stdin: 'no\n' }, 'apply -target=terraform_data.a', 'plan'])
add('target-apply-saved', OUTS, [INIT, 'plan -out=p -target=terraform_data.b', 'apply p'])
add('target-apply-compact', { 'main.tf': OUTS, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'apply -auto-approve -compact-warnings -target=terraform_data.a', { run: 'terraform apply -compact-warnings -target=terraform_data.b', stdin: 'yes\n' }])
add('target-apply-fails', { 'main.tf': NOT_TWO, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'apply -auto-approve -target=terraform_data.a'])
add('target-apply-check', `${TWO}\n${OAK}`, [INIT, APPLY, 'plan -target=terraform_data.a', 'apply -auto-approve -target=terraform_data.a', 'apply -auto-approve', 'plan -refresh-only', 'plan -refresh-only -target=terraform_data.a', 'plan -destroy -target=terraform_data.b', 'destroy -auto-approve -target=terraform_data.b'])
add('target-apply-saved-warning', { 'main.tf': OUTS, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'plan -out=p -target=terraform_data.a', 'apply p', 'apply p'])
add('target-plan-compact', { 'main.tf': OUTS, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'plan -compact-warnings -target=terraform_data.a', 'plan -compact-warnings -out=p', 'apply -compact-warnings p'])
add('target-apply-refresh-only', OUTS, [INIT, APPLY, 'apply -refresh-only -auto-approve -target=terraform_data.a'])
add('target-destroy-asks', OUTS, [INIT, APPLY, { run: 'terraform destroy -target=terraform_data.b', stdin: 'yes\n' }, 'output', 'destroy -target=terraform_data.b', 'destroy -auto-approve', 'output'])
add('target-destroy-apply', OUTS, [INIT, APPLY, 'apply -destroy -auto-approve -target=terraform_data.c'])
add('target-destroy-saved', OUTS, [INIT, APPLY, 'plan -destroy -out=p -target=terraform_data.c', 'apply p'])
add('target-destroy-keyed', `${res('k', '  count = 2\n  input = count.index')}\n${res('l', '  input = terraform_data.k[0].output')}`, [INIT, APPLY, line("terraform plan -destroy '-target=terraform_data.k[1]'"), 'plan -destroy -target=terraform_data.l', line("terraform destroy -auto-approve '-target=terraform_data.k[0]'")])
add('target-destroy-no-block', OUTS, [INIT, APPLY, { run: 'terraform plan -destroy -target=terraform_data.a', files: { 'main.tf': A } }, 'plan -destroy -target=terraform_data.c', 'destroy -auto-approve -target=terraform_data.b'])
add('auto-approve-check-unknown', `${TWO}\n${OAK}`, [INIT, 'apply -auto-approve', 'plan -out=p', 'apply p'])
add('auto-approve-fails-with-warning', { 'main.tf': NOT_TWO, 'terraform.tfvars': 'spam = 3\n' }, [INIT, 'apply -auto-approve'])
add('auto-approve-destroy-warning', { 'main.tf': OUTS, 'terraform.tfvars': 'spam = 3\n' }, [INIT, APPLY, 'apply', 'destroy -auto-approve', 'destroy'])
add('plan-target', TWO, [INIT, 'plan -target=terraform_data.a', 'plan -target=terraform_data.b', 'plan -target=wibble', 'plan -target=terraform_data.zzz'])
add('destroy-outputs', `${A}\noutput "x" {\n  value = terraform_data.a.input\n}\n`, [INIT, APPLY, 'plan -destroy', { run: 'terraform destroy', stdin: 'yes\n' }, 'output', 'state list', 'show'])
add('destroy-answers', A, [INIT, APPLY, { run: 'terraform destroy', stdin: 'y\n' }, { run: 'terraform apply -destroy', stdin: 'no\n' }, { run: 'terraform apply -destroy', stdin: 'yes\n' }])
add('import-block', `import {\n  to = terraform_data.a\n  id = "abc"\n}\n${A}`, [INIT, 'plan', 'apply -auto-approve'])
add('moved-to-module', { 'main.tf': A }, [INIT, APPLY, { run: 'terraform init', quiet: true, files: { 'main.tf': 'module "m" {\n  source = "./m"\n}\nmoved {\n  from = terraform_data.a\n  to   = module.m.terraform_data.a\n}\n', 'm/main.tf': A } }, 'plan', 'apply -auto-approve', 'state list'])
add('moved-still-there', `${TWO}\nmoved {\n  from = terraform_data.a\n  to   = terraform_data.b\n}\n`, [INIT, 'validate', 'plan'])
add('sensitive-variable', 'variable "s" {\n  sensitive = true\n  default   = "x"\n}\nresource "terraform_data" "a" {\n  input = { k = var.s, open = 1 }\n}\noutput "s" {\n  value     = var.s\n  sensitive = true\n}\n', [INIT, 'plan', 'apply -auto-approve', 'show', 'state show terraform_data.a', 'output', 'output s'])

// ---- modules
const TOWER = { 'main.tf': 'module "tower" {\n  source = "./tower"\n  floors = 2\n}\n\noutput "n" {\n  value = module.tower.n\n}\n', 'tower/main.tf': 'variable "floors" {\n  type = number\n}\n\nresource "terraform_data" "floor" {\n  count = var.floors\n}\n\noutput "n" {\n  value = length(terraform_data.floor)\n}\n' }
add('module-basic', TOWER, ['init', 'validate', 'plan', 'apply -auto-approve', 'state list', 'output', 'show', 'providers', 'graph', 'init'])
add('module-undeclared-output', { ...TOWER, 'main.tf': TOWER['main.tf'].replace('tower.n', 'tower.height') }, [INIT, 'validate'])
add('module-near-argument', { ...TOWER, 'main.tf': TOWER['main.tf'].replace('floors', 'floor') }, ['init', 'validate'])
add('module-wrong-type', { ...TOWER, 'main.tf': TOWER['main.tf'].replace('= 2', '= "many"') }, [INIT, 'validate', 'plan'])
add('module-foreach', { ...TOWER, 'main.tf': 'module "tower" {\n  source   = "./tower"\n  for_each = toset(["x", "y"])\n  floors   = 1\n}\n\noutput "n" {\n  value = module.tower["x"].n\n}\n' }, [INIT, 'validate', 'plan', 'apply -auto-approve', 'state list', 'state list module.tower', `state list 'module.tower["x"]'`])
add('module-count-no-key', { ...TOWER, 'main.tf': 'module "tower" {\n  source = "./tower"\n  count  = 1\n  floors = 1\n}\n\noutput "n" {\n  value = module.tower.n\n}\n' }, [INIT, 'validate'])
add('module-index-on-single', { ...TOWER, 'main.tf': TOWER['main.tf'].replace('module.tower.n', 'module.tower[0].n') }, [INIT, 'validate'])
add('module-inner-error', { ...TOWER, 'tower/main.tf': `${TOWER['tower/main.tf']}\noutput "z" {\n  value = local.nope\n}\n` }, [INIT, 'validate'])
add('module-removed', TOWER, [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': '\n' } }])

// ---- state, output, show, taint
add('state-commands', `${TWO}\n${res('c', '  count = 2')}`, [INIT, APPLY, 'state', 'state wibble', 'state list terraform_data.c', "state list 'terraform_data.c[1]'", 'state list terraform_data.z', 'state list wibble', "state show 'terraform_data.a'", 'state show', 'state show terraform_data.c', 'state show module.x', 'state rm', 'state rm terraform_data.z', 'state rm -dry-run terraform_data.c', "state rm 'terraform_data.c[0]'", 'state mv terraform_data.a', 'state mv terraform_data.z terraform_data.y', 'state mv terraform_data.a terraform_data.b', 'state mv terraform_data.a terraform_data.q', 'state mv -dry-run terraform_data.q terraform_data.r', 'state list'], { known: 'help of `state` lists only what the simulator supports' })
add('state-basic', `${TWO}\n${res('c', '  count = 2')}`, [INIT, APPLY, 'state list terraform_data.c', "state list 'terraform_data.c[1]'", 'state list terraform_data.z', 'state list wibble', "state show 'terraform_data.a'", 'state show', 'state show terraform_data.c', 'state show module.x', 'state rm', 'state rm terraform_data.z', 'state rm -dry-run terraform_data.c', "state rm 'terraform_data.c[0]'", 'state mv terraform_data.a', 'state mv terraform_data.z terraform_data.y', 'state mv terraform_data.a terraform_data.b', 'state mv terraform_data.a terraform_data.q', 'state mv -dry-run terraform_data.q terraform_data.r', 'state list'])
add('state-none', A, [INIT, 'state list', 'state show terraform_data.a', 'state rm terraform_data.a', 'state mv terraform_data.a terraform_data.b', 'state pull', 'taint terraform_data.a', 'untaint terraform_data.a', 'show', 'show -json', 'output', 'output x', 'output -json', 'refresh'])
add('taint', A, [INIT, APPLY, 'taint terraform_data.a', 'plan', 'state show terraform_data.a', 'untaint terraform_data.a', 'untaint terraform_data.a', 'plan', 'taint terraform_data.z', 'taint wibble', 'taint a b'])
add('output-forms', 'output "s" {\n  value = "x"\n}\noutput "m" {\n  value = { a = [1, { b = null }] }\n}\noutput "t" {\n  value = "one\\ntwo"\n}\n', [INIT, APPLY, 'output', 'output s', 'output m', 'output t', 'output -raw s', 'output -raw m', 'output -raw', 'output -json m', 'output -json -raw s', 'output z', 'output -json z'])
add('refresh', `${A}\noutput "x" {\n  value = 1\n}\n`, [INIT, 'refresh', APPLY, 'refresh', 'plan -refresh-only', { run: 'terraform apply -refresh-only', stdin: 'yes\n' }])
add('import-command', A, [INIT, 'import terraform_data.a abc', 'import terraform_data.a abc', 'import terraform_data.z abc', 'import wibble abc', 'state show terraform_data.a'])
add('console', `${A}\nlocals {\n  l = [1, 2]\n}\n`, [INIT, { run: 'terraform console', stdin: '1 + 2\nlocal.l\nterraform_data.a.input\nupper("x")\nlocal.nope\nexit\n' }], { known: 'the prompt text of the console is visible' })

// ---- fmt (T19)
const UGLY = 'resource "terraform_data" "a" {\n input="oak"\n    triggers_replace = [1,2]\n}\n'
const LONG = `${Array.from({ length: 12 }, (_, i) => `# line ${i}`).join('\n')}\nlocals {\na=1\n}\n${Array.from({ length: 12 }, (_, i) => `# more ${i}`).join('\n')}\nlocals {\nb=1\n}\n`
add('fmt-basic', UGLY, ['fmt', 'fmt', line('cat main.tf')].slice(0, 2))
add('fmt-diff', UGLY, ['fmt -diff', 'fmt -diff'])
add('fmt-diff-hunks', LONG, ['fmt -diff -write=false', 'fmt -diff -check', 'fmt -check', 'fmt -list=false -diff'])
add('fmt-check', { 'main.tf': UGLY, 'b.tf': '', 'sub/x.tf': UGLY }, ['fmt -check', 'fmt -check -recursive', 'fmt -recursive', 'fmt -check -recursive'])
add('fmt-args', { 'main.tf': UGLY, 'b.tf': UGLY, 'sub/x.tf': UGLY }, ['fmt b.tf', 'fmt nope.tf', 'fmt sub', 'fmt .', 'fmt main.tf b.tf'])
add('fmt-syntax', syntax['comma-after-argument'], ['fmt'])

// ---- init (T6, T16, T20)
add('init-twice', A, ['init', 'init', 'init -upgrade', 'init -reconfigure', 'init -migrate-state -reconfigure', 'init -input=false', 'init -backend=false', 'init -get=false', 'init -lockfile=readonly'])
add('init-builtin-required', 'terraform {\n  required_providers {\n    terraform = {\n      source = "terraform.io/builtin/terraform"\n    }\n  }\n}\n', ['init', 'validate'], { builtinOnly: true })
add('init-module-type-error', { 'main.tf': 'module "m" {\n  source = "./m"\n  size   = 1\n  sise   = 2\n}\n', 'm/main.tf': 'variable "size" {\n}\n' }, ['init', 'validate'])
add('init-module-inner-structure', { 'main.tf': 'module "m" {\n  source = "./m"\n}\n', 'm/main.tf': 'variable "a" {\n}\nvariable "a" {\n}\n' }, ['init', 'validate'])
add('init-module-two-errors', { 'main.tf': 'module "m" {\n  source = "./m"\n}\nmodule "n" {\n  source = "./nowhere"\n}\n', 'm/main.tf': A }, ['init'])
add('init-local-backend', { 'main.tf': `terraform {\n  backend "local" {\n    path = "x.tfstate"\n  }\n}\n${A}` }, ['plan', 'init', 'apply -auto-approve', 'init', { run: 'terraform plan', files: { 'main.tf': A } }, { run: 'terraform init' }, { run: 'terraform init -migrate-state', stdin: 'yes\n' }, 'state list'])
add('init-unknown-backend', 'terraform {\n  backend "wibble" {\n  }\n}\n', ['init', 'plan'])
add('init-backend-argument', 'terraform {\n  backend "local" {\n    pth = "x"\n  }\n}\n', ['init'])

// ---- validate extras
add('validate-json', `${A}\noutput "x" {\n  value = var.nope\n}\n`, [INIT, 'validate -json'], { known: '-json shows a shorter record of each problem' })
add('validate-warning', `${A}\n${res('b', '  depends_on = ["terraform_data.a"]')}`, [INIT, 'validate'])
add('validate-many-errors', `output "x" {\n  value = var.a\n}\noutput "y" {\n  value = local.b\n}\n${res('a', '  inputt = 1\n  other  = 2')}`, [INIT, 'validate', 'plan'])
add('graph-basic', `${TWO}\n${res('c')}`, [INIT, 'graph'])
add('graph-empty', 'output "x" {\n  value = 1\n}\n', [INIT, 'graph'])
add('providers', A, ['providers', INIT, APPLY, 'providers'])

// ---- expressions that span several lines
const wide = {
  call: 'tonumber(\n    "x"\n  )', operand: '1 +\n    "oak"', index: '[\n    1,\n    2,\n  ][5]', attribute: '{\n    a = 1\n  }.b', template: '"a${\n    [1]\n  }"', condition: 'true ? 1 : (\n    "x" + 1\n  )',
  conditional: '"x" ?\n    1 :\n    2', nested: 'upper(\n    join(",", 5)\n  )', object: '{\n    (null) = 1\n  }', many: 'upper(\n    "a",\n    "b"\n  )', few: 'split(\n    ","\n  )', unknown: 'uper(\n    "a"\n  )', for: '[\n    for x in 5 :\n    x\n  ]',
  each: '{\n    for x in ["a", "a"] :\n    x => 1\n  }', max: 'max(\n    [1, 2]...,\n    3\n  )', spread: 'max(\n    5...\n  )', reference: '[\n    1,\n    var.nope,\n  ]',
}
for (const [n, e] of Object.entries(wide)) add(`wide-${n}`, `output "x" {\n  value = ${e}\n}\n`, [INIT, 'validate'])
const json = { word: 'nope', comma: '{\\"a\\":1,}', quote: '{a:1}', empty: '', open: '[1, 2', tail: '1 2', bare: '[1 2]' }
for (const [n, e] of Object.entries(json)) add(`json-${n}`, `output "x" {\n  value = jsondecode("${e}")\n}\n`, [INIT, 'validate'])
const more = {
  matchkeys: 'matchkeys(["a"], ["b", "c"], ["b"])', base64: 'base64encode("ünï")', urlencode: 'urlencode("é/?=~!*")', netmask: 'cidrnetmask("10.0.0.0/33")', core: 'core::upper("a")',
  transpose: 'transpose({ a = "x" })', chomp: 'chomp("a\\r\\n\\nb\\n")', strrev: 'strrev(12)', mask: 'cidrnetmask("0.0.0.0/0")', concat: 'concat("a", [1])', merge: 'merge({ a = 1 }, [1])', keys: 'keys([1])', sort: 'sort([1, "a"])',
  join: 'join(",", "a")', distinct: 'distinct("a")', flatten: 'flatten("a")', element: 'element(["a"], -1)', substr: 'substr("abc", -2, 1)', format: 'format("%s")', extra: 'format("%s", "a", "b")', verb: 'format("%z", 1)', range: 'range(0, 5, 0)', contains: 'contains("a", "a")', values: 'values([1])', sum: 'sum(["a"])', emptysum: 'sum([])', host: 'cidrhost("10.0.0.0/30", 9)', product: 'setproduct()', union: 'setunion([1], ["a"])', pow: 'pow("a", 2)', replace: 'replace("a", "/(/", "b")', length: 'length(null)', chunk: 'chunklist([1, 2], -1)', tomap: 'tomap([1])', tolist: 'tolist({ a = 1 })', title: 'title("it\'s an old-bridge")', parseint: 'parseint("zz", 10)', trimprefix: 'trimprefix("oak", "o")', coalescelist: 'coalescelist([], [])', setsubtract: 'setsubtract([1, 2], [2])', jsonencode: 'jsonencode("<a>")', nested: 'try(upper(null), lower("A"))', can: 'can(5, 6)',
}
for (const [n, e] of Object.entries(more)) add(`more-${n}`, `output "x" {\n  value = ${e}\n}\n`, [INIT, 'validate', 'plan'])

// ---- more variables
const anyVar = 'variable "v" {\n  type = any\n}\noutput "v" {\n  value = var.v\n}\n'
add('var-any', anyVar, [INIT, line("terraform plan -var 'v=[1, 2]'"), line('terraform plan -var v=5'), line('terraform plan -var v=oak'), line("terraform plan -var 'v=\"oak\"'")])
add('var-two-rules', 'variable "n" {\n  type = number\n  validation {\n    condition     = var.n > 2\n    error_message = "Too small."\n  }\n  validation {\n    condition     = var.n % 2 == 0\n    error_message = "Must be even."\n  }\n}\n', [INIT, 'plan -var n=1', 'plan -var n=4'])
add('var-precedence', { 'main.tf': 'variable "v" {\n  default = "default"\n}\noutput "v" {\n  value = var.v\n}\n', 'terraform.tfvars': 'v = "tfvars"\n', 'a.auto.tfvars': 'v = "a"\n', 'b.auto.tfvars': 'v = "b"\n', 'c.tfvars': 'v = "c"\n' }, [INIT, 'plan', 'plan -var-file=c.tfvars', 'plan -var v=x -var-file=c.tfvars', 'plan -var-file=c.tfvars -var v=x'], { env: { TF_VAR_v: 'env' } })
add('var-wrong-types', 'variable "a" {\n  type = list(string)\n}\nvariable "b" {\n  type = map(object({ n = number, m = bool }))\n  default = {}\n}\noutput "a" {\n  value = [var.a, var.b]\n}\n', [INIT, ...['a=[[1]]', 'a=5', 'a={}', 'a=[1]'].map(v => line(`terraform plan -var '${v}'`)), ...['b={x={n=1}}', 'b={x={n="q",m=true}}', 'b={x={n=1,m="True"}}', 'b={x=1}', 'b=[1]', 'b={x={}}', 'b={x={n=[],m=true}}'].map(v => line(`terraform plan -var 'a=[]' -var '${v}'`))])
add('var-wrong-types-file', { 'main.tf': 'variable "a" {\n  type = list(number)\n}\nvariable "b" {\n  type = map(object({ n = number, m = bool }))\n  default = {}\n}\noutput "a" {\n  value = [var.a, var.b]\n}\n', '1.tfvars': 'a = [[1]]\n', '2.tfvars': 'a = ["x"]\n', '3.tfvars': 'a = []\nb = { x = { n = "q", m = true } }\n', '4.tfvars': 'a = []\nb = { x = { n = 1, m = [] } }\n', '5.tfvars': 'a = {}\n' }, [INIT, ...[1, 2, 3, 4, 5].map(n => `plan -var-file=${n}.tfvars`)])
add('var-wrong-default', 'variable "a" {\n  type    = list(number)\n  default = ["x"]\n}\nvariable "b" {\n  type    = object({ n = number })\n  default = { m = 1 }\n}\nvariable "c" {\n  type    = map(string)\n  default = { m = [1] }\n}\nvariable "d" {\n  type    = tuple([string, number])\n  default = ["a"]\n}\n', [INIT, 'validate'])
add('module-wrong-types', { 'main.tf': 'module "m" {\n  source = "./m"\n  a      = ["x"]\n  b      = { n = "z" }\n  c      = [[1]]\n}\n', 'm/main.tf': 'variable "a" {\n  type = list(number)\n}\nvariable "b" {\n  type = object({ n = number })\n}\nvariable "c" {\n  type = set(string)\n}\n' }, [INIT, 'validate', 'plan'])
add('var-object', 'variable "o" {\n  type = object({\n    a = number\n    b = optional(string, "x")\n  })\n}\noutput "o" {\n  value = var.o\n}\n', [INIT, line("terraform plan -var 'o={a=1}'"), line("terraform plan -var 'o={b=1}'"), line("terraform plan -var 'o={a=\"q\"}'"), line('terraform plan -var o=5')])
add('var-list', 'variable "l" {\n  type = list(number)\n}\noutput "l" {\n  value = var.l\n}\n', [INIT, line("terraform plan -var 'l=[1,\"2\"]'"), line("terraform plan -var 'l=[1,\"x\"]'"), line("terraform plan -var 'l=[1'"), line('terraform plan -var l=')])
add('module-index-each', { ...TOWER, 'main.tf': TOWER['main.tf'].replace('module.tower.n', 'module.tower["a"].n') }, [INIT, 'validate'])

// ---- generated: every function of the simulator with each argument replaced by values of other types, one argument
// missing and one too many. The messages are compared by `validate`, the results by `plan` of the same calls in try().
const GOOD = {
  upper: ['"oAk"'], lower: ['"oAk"'], title: ['"an oak_tree b2b"'], trimspace: ['"\\n a "'], trim: ['"??a?"', '"?"'], trimprefix: ['"aab"', '"a"'], trimsuffix: ['"baa"', '"a"'], startswith: ['"ab"', '"a"'], endswith: ['"ab"', '"b"'], strcontains: ['"abc"', '"b"'],
  substr: ['"bridge"', '1', '3'], replace: ['"a.b.c"', '"."', '"-"'], regex: ['"(b)(z)?"', '"abc"'], regexall: ['"[a-c]"', '"xaybz"'], join: ['"-"', '["a", "b"]', '["c"]'], split: ['","', '"a,b"'], format: ['"%s-%v"', '"a"', '[1]'], formatlist: ['"%s-%s"', '["a", "b"]', '"c"'],
  jsonencode: ['{ a = [1, "x"] }'], jsondecode: ['"[1, {}]"'], chomp: ['"a\\n"'], indent: ['2', '"a\\nb"'], strrev: ['"abc"'], base64encode: ['"a"'], base64decode: ['"YWI="'], urlencode: ['"a b"'],
  max: ['1', '2.5'], min: ['1', '2.5'], ceil: ['1.5'], floor: ['1.5'], abs: ['-1'], signum: ['-2'], pow: ['2', '3'], log: ['16', '2'], parseint: ['"101"', '2'], sum: ['[1, 2]'], range: ['1', '7', '2'],
  tostring: ['1'], tonumber: ['"1"'], tobool: ['"true"'], tolist: ['["a"]'], toset: ['["a", "a"]'], tomap: ['{ a = "b" }'],
  length: ['[1, 2]'], element: ['["a", "b"]', '3'], lookup: ['{ a = "b" }', '"a"', '"c"'], merge: ['{ a = 1 }', '{ b = "x" }'], concat: ['["a"]', '[1]'], keys: ['{ b = 1 }'], values: ['{ b = 1 }'], contains: ['["a"]', '"a"'], index: ['["a"]', '"a"'], flatten: ['[["a"], [["b"]]]'], distinct: ['["a", "a"]'], compact: ['["a", "", null]'], reverse: ['["a", 1]'], sort: ['["b", "a"]'],
  slice: ['["a", "b", "c"]', '1', '2'], chunklist: ['["a", "b", "c"]', '2'], zipmap: ['["a"]', '[1]'], coalesce: ['""', '"a"'], coalescelist: ['[]', '["a"]'], one: ['["a"]'], alltrue: ['[true, "true"]'], anytrue: ['[false]'], setunion: ['["a"]', '["b"]'], setintersection: ['["a", "b"]', '["b"]'], setsubtract: ['["a", "b"]', '["b"]'], setproduct: ['["a"]', '["b", "c"]'],
  matchkeys: ['["x", "y"]', '["a", "b"]', '["b"]'], transpose: ['{ a = ["x"] }'], cidrhost: ['"10.1.0.0/16"', '-2'], cidrsubnet: ['"10.1.0.0/16"', '4', '3'], cidrnetmask: ['"10.1.0.0/20"'], can: ['1'], try: ['"a"', '"b"'],
}
const OTHER = ['null', '"zz"', '""', '5', '-1', '1.5', 'true', '[]', '{}', '{ a = 1 }', '["a"]', '[1, 2]', '[null]', '[["a"], ["b", "c"]]', 'toset(["b", "a"])', 'tolist(["a", "b"])', 'tomap({ a = "x" })']
// Left out: calls for which the CLI only has an accidental result (a crash, a value that never becomes known, addresses that wrap around).
const ACCIDENT = new Set(['indent(-1, "a\\nb")', 'contains(["a"], null)', 'cidrsubnet("10.1.0.0/16", -1, 3)', 'cidrsubnet("10.1.0.0/16", 4, -1)'])
for (const [f, good] of Object.entries(GOOD)) {
  const calls = [good, good.slice(1), good.slice(0, -1), [...good, '"a"'], ...good.flatMap((_, i) => OTHER.map(o => good.with(i, o)))].map(a => `${f}(${a.join(', ')})`).filter(c => !ACCIDENT.has(c))
  const file = wrap => [...new Set(calls)].map((c, i) => `output "o${String(i).padStart(2, '0')}" {\n  value = ${wrap(c)}\n}\n`).join('')
  add(`function-${f}-messages`, file(c => c), [INIT, 'validate'])
  add(`function-${f}-values`, file(c => `try(${c}, "ERROR")`), [INIT, 'plan', APPLY, 'output'])
}

// ---- judge round 2: required_providers (U1, U4, U5)
const LOCAL = 'terraform.io/builtin/terraform'
const own = (...entries) => `terraform {\n  required_providers {\n${entries.map(e => `    ${e}\n`).join('')}  }\n}\n`
const builtinEntry = extra => `terraform = {\n      source = "${LOCAL}"${extra ? `\n      ${extra}` : ''}\n    }`
const reach = (source, version, extra = '') => `reach = {\n      source  = ${source}\n      version = ${version}${extra}\n    }`
const PAIR = own(builtinEntry())
add('req-prov-twice', `${NEED}\n${NEED}`, ['validate', 'plan', 'apply', 'destroy'])
add('req-prov-twice-files', { 'main.tf': NEED, 'lamps.tf': `${NEED}\n${A}` }, ['validate', 'plan'])
add('req-prov-twice-in-block', NEED.replace(/^}/m, '  required_providers {\n  }\n}'), ['validate'])
add('req-prov-twice-other', `${NEED}\n${NEED.replaceAll('reach', 'signal')}`, ['validate'])
add('req-prov-twice-init', `${PAIR}\n${PAIR}`, ['init', 'validate'], { builtinOnly: true })
add('req-prov-twice-init-files', { 'main.tf': PAIR, 'lamps.tf': `${PAIR}\n${A}` }, ['init', 'validate', 'plan'], { builtinOnly: true })
const entries = {
  'bad-version': reach('"farrow/reach"', '"two"'), 'bad-version-operator': reach('"farrow/reach"', '"=> 2.0"'), 'bad-version-empty': reach('"farrow/reach"', '""'), 'version-number': reach('"farrow/reach"', '2.0'), 'version-null': reach('"farrow/reach"', 'null'), 'version-list': reach('"farrow/reach"', '["2.0"]'),
  'bad-source': reach('"farrow reach"', '"~> 2.0"'), 'source-url': reach('"https://github.com/farrow/reach"', '"~> 2.0"'), 'source-registry-url': reach('"https://registry.terraform.io/farrow/reach"', '"~> 2.0"'), 'source-github': reach('"github.com/farrow/reach"', '"~> 2.0"'), 'source-four': reach('"a/b/c/d"', '"~> 2.0"'), 'source-empty': reach('""', '"~> 2.0"'), 'source-prefix': reach('"farrow/terraform-provider-reach"', '"~> 2.0"'),
  'source-prefix-short': reach('"terraform-reach"', '"~> 2.0"'), 'source-dot': reach('"./reach"', '"~> 2.0"'), 'source-upper': reach('"Farrow/Reach"', '"~> 2.0"'), 'source-underscore': reach('"farrow_/reach"', '"~> 2.0"'), 'source-dashes': reach('"far--row/reach"', '"~> 2.0"'), 'source-namespace': reach('"far row/reach"', '"~> 2.0"'), 'source-host': reach('"exa mple/farrow/reach"', '"~> 2.0"'), 'source-null': reach('null', '"~> 2.0"'), 'source-var': reach('var.where', '"~> 2.0"'), 'source-bare': reach('farrow/reach', '"~> 2.0"'),
  extra: reach('"farrow/reach"', '"~> 2.0"', '\n      region  = "x"'), misspelt: 'reach = {\n      sorce   = "farrow/reach"\n      version = "~> 2.0"\n    }', 'misspelt-version': 'reach = {\n      source  = "farrow/reach"\n      verison = "~> 2.0"\n    }',
  'version-var': reach('"farrow/reach"', 'var.nope'), 'legacy-string': 'reach = "~> 2.0"', 'legacy-bad': 'reach = "two"', list: 'reach = ["farrow/reach"]', number: 'reach = 2', upper: '"Reach" = {\n      source = "farrow/reach"\n    }'.replace(/"Reach"/, 'Reach'), block: 'reach {\n      source  = "farrow/reach"\n      version = "~> 2.0"\n    }', 'block-label': 'provider "reach" {\n      source = "farrow/reach"\n    }',
  'two-mistakes': `${reach('"farrow reach"', '"two"')}\n    ${reach('"vane signal"', '"x"').replace('reach =', 'signal =')}`, 'no-source': 'reach = {\n      version = "~> 2.0"\n    }', empty: 'reach = {\n    }', underscore: 'my_reach = {\n      source = "farrow/reach"\n    }',
}
for (const [n, e] of Object.entries(entries)) add(`req-prov-${n}`, own(e), ['validate', 'plan'])
add('req-prov-version-declared', `${own(reach('"farrow/reach"', 'var.v'))}\nvariable "v" {\n  default = "~> 2.0"\n}\n`, ['validate', 'plan'])
add('req-prov-version-local', `${own(reach('"farrow/reach"', 'local.v'))}\nlocals {\n  v = "~> 2.0"\n}\n`, ['validate', 'plan'])
add('req-prov-version-resource', `${own(reach('"farrow/reach"', 'terraform_data.a.id'))}\n${A}`, ['validate'])
add('req-prov-unused-block', own('reach {\n      source = "farrow/reach"\n    }'), ['validate', 'plan', 'apply', 'destroy'])
for (const [n, e] of Object.entries({ 'bad-version': 'version = "two"', extra: 'region = "x"', 'version-var': 'version = var.nope' })) add(`req-prov-init-${n}`, own(builtinEntry(e)), ['init', 'validate'], { builtinOnly: true })
add('req-prov-init-block', own(builtinEntry().replace(' =', '')), ['init', 'validate'], { builtinOnly: true })
add('req-prov-init-in-module', { 'main.tf': 'module "m" {\n  source = "./m"\n}\n', 'm/main.tf': `${PAIR}\n${PAIR}` }, ['init', 'validate'], { builtinOnly: true })
add('req-prov-module-bad-version', { 'main.tf': 'module "m" {\n  source = "./m"\n}\n', 'm/main.tf': own(builtinEntry('version = "two"')) }, ['init', 'validate'], { builtinOnly: true })
add('req-prov-label', 'terraform {\n  required_providers "x" {\n  }\n}\n', ['validate'])
add('req-prov-top', 'required_providers {\n}\n', ['validate'])

// ---- a lock file that does not fit the page (chapters 2 and 8). Nothing is installed: these never run `init`.
const lockFile = o => Object.entries(o).map(([s, [v, c]]) => `provider "registry.terraform.io/${s}" {\n  version = "${v}"\n${c ? `  constraints = "${c}"\n` : ''}  hashes = [\n    "h1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",\n  ]\n}\n`).join('\n')
const LOCKFILE = '.terraform.lock.hcl'
const SIGNAL = NEED.replace('farrow/reach', 'vane/signal').replace('reach =', 'signal =').replace('~> 2.0', '~> 1.2')
const BOTH = NEED.replace(/ {2}}\n}\n$/, `${SIGNAL.split('\n').slice(2, 6).join('\n')}\n  }\n}\n`)
add('lock-missing-one', { 'main.tf': BOTH, [LOCKFILE]: lockFile({ 'farrow/reach': ['2.1.0', '~> 2.0'] }) }, ['validate', 'plan', 'apply'])
add('lock-other-version', { 'main.tf': NEED, [LOCKFILE]: lockFile({ 'farrow/reach': ['1.4.0', '~> 1.4'] }) }, ['plan', 'apply', 'destroy', 'refresh'])
add('lock-both-wrong', { 'main.tf': BOTH, [LOCKFILE]: lockFile({ 'farrow/reach': ['1.4.0', '~> 1.4'] }) }, ['plan'])
add('lock-same-constraint', { 'main.tf': NEED, [LOCKFILE]: lockFile({ 'farrow/reach': ['1.4.0', '~> 2.0'] }) }, ['plan'])
add('lock-not-installed', { 'main.tf': NEED, [LOCKFILE]: lockFile({ 'farrow/reach': ['2.1.0', '~> 2.0'] }) }, ['plan', 'apply'])
add('lock-not-installed-two', { 'main.tf': BOTH, [LOCKFILE]: lockFile({ 'farrow/reach': ['2.1.0', '~> 2.0'], 'vane/signal': ['1.3.0', '~> 1.2'] }) }, ['plan'])
for (const [n, c] of Object.entries({ short: '>= 2', two: '< 3.0, >= 2.0', pessimistic: '~> 2', exact: '2.0.0', equals: '= 2', not: '!= 1.4, > 1.9' })) add(`lock-constraint-${n}`, { 'main.tf': NEED.replace('~> 2.0', c), [LOCKFILE]: lockFile({ 'farrow/reach': ['1.4.0', '~> 1.4'] }) }, ['plan'])
add('implied-provider', 'resource "signal_mast" "root" {\n  site = "root-mast"\n}\n\ndata "reach_site" "bough" {\n  name = "bough"\n}\n', ['validate', 'plan'])
add('providers-tree', { 'main.tf': `${BOTH}\nmodule "m" {\n  source = "./m"\n}\n`, 'm/main.tf': NEED.replace('~> 2.0', '>= 2.0') }, ['providers'])
add('providers-only', NEED, ['providers', 'graph'])
add('providers-without-lock', BOTH, ['graph'])

// ---- the page in next/ (U2) and other pages whose backend is not ready. Never `init`: this backend is remote.
const NEXT = 'terraform {\n  required_providers {\n    reach = {\n      source  = "farrow/reach"\n      version = "~> 2.0"\n    }\n  }\n\n  backend "s3" {\n    bucket = "archive"\n    key    = "next/terraform.tfstate"\n    region = "eu-west-1"\n  }\n}\n\nmodule "caretaker" {\n  source = "./caretaker"\n\n  coat = "mended"\n}\n'
const EVERY = ['validate', 'plan', 'apply', 'destroy', 'refresh', 'output', 'output coat', 'output -json', 'show', 'show -json', 'state list', 'state show module.caretaker', 'state show terraform_data.a', 'state rm terraform_data.a', 'state mv terraform_data.a terraform_data.b', 'state pull', 'taint terraform_data.a', 'untaint terraform_data.a', 'import terraform_data.a x', 'force-unlock x', 'force-unlock -force x', 'graph', 'providers', line('echo 1 | terraform console')]
const quietly = steps => steps.filter(x => typeof x === 'string')
add('next-page', NEXT, quietly(EVERY))
add('backend-not-ready', NEXT.replace(/module[\s\S]*$/, A), quietly(EVERY))
add('backend-not-ready-lock', { 'main.tf': NEXT.replace(/module[\s\S]*$/, A), [LOCKFILE]: lockFile({ 'farrow/reach': ['2.1.0', '~> 2.0'] }) }, ['plan', 'state list', 'output', 'force-unlock x'])
add('backend-syntax-error', { 'main.tf': NEXT.replace('region = "eu-west-1"', 'region = ') }, ['validate', 'plan', 'state list', 'output', 'show', 'state show terraform_data.a', 'state rm terraform_data.a', 'taint terraform_data.a'])
add('syntax-every-command', syntax['missing-value'], quietly(EVERY))
add('undeclared-every-command', 'output "x" {\n  value = var.nope\n}\n', [INIT, ...quietly(EVERY)])
add('module-missing-every-command', 'module "m" {\n  source = "./m"\n}\n', quietly(EVERY))
add('backend-local-changed', { 'main.tf': `terraform {\n  backend "local" {\n    path = "x.tfstate"\n  }\n}\n${A}` }, [INIT, APPLY, ...['state list', 'output', 'show', 'state show terraform_data.a', 'taint terraform_data.a', 'plan', 'init'].map(c => ({ run: `terraform ${c}`, files: { 'main.tf': `terraform {\n  backend "local" {\n    path = "y.tfstate"\n  }\n}\n${A}` } })), ...['state list', 'output', 'show', 'plan'].map(c => ({ run: `terraform ${c}`, files: { 'main.tf': A } }))])

// ---- commands and files (U6, U7, U11 to U14)
add('cli-near-commands', A, ['status', 'stat', 'stack', 'version2', 'shows', 'plans', 'destory', 'int', 'valdate', 'inport', 'outputs', 'formt', 'ls', 'workspaces', 'gett', 'tests', 'locks'], { known: DISCLOSED.near, checks: ['near'] })
add('cli-alone', A, [line('terraform'), line('terraform && terraform validate'), line('terraform || terraform validate')], { known: DISCLOSED.help, checks: ['help'] })
add('cli-plan-file-is-text', { 'main.tf': A, 'dir/x.tf': A }, [INIT, 'apply main.tf', 'show main.tf', 'destroy main.tf', 'apply nope', 'show nope', 'destroy nope', 'show dir', 'apply dir'])
add('cli-plan-file-other-text', { 'main.tf': `terraform {\n}\n${A}`, 'note.txt': '\n# a note\n', 'false.txt': 'far\n', 'empty.txt': '' }, [INIT, ...['main.tf', 'note.txt', 'false.txt', 'empty.txt'].flatMap(f => [`apply ${f}`, `show ${f}`])])
add('cli-plan-out-is-page', A, [INIT, 'plan -out=x', 'apply main.tf', 'show x'])
add('file-byte-order-mark', `\ufeff${A}`, [INIT, 'validate', 'plan', 'fmt -check'])
add('file-byte-order-mark-tfvars', { 'main.tf': 'variable "v" {\n}\noutput "v" {\n  value = var.v\n}\n', 'terraform.tfvars': '\ufeffv = "x"\n' }, [INIT, 'plan'])
add('file-crlf', `${A}\noutput "x" {\n  value = terraform_data.a.input\n}\n`.replaceAll('\n', '\r\n'), [INIT, 'validate', 'plan', 'fmt -check'])
add('file-crlf-error', 'resource "terraform_data" "a" {\r\n  inputt = "oak"\r\n}\r\n', [INIT, 'validate'])
add('var-without-equals', SPAN, [INIT, line('terraform plan -var span 9'), line('terraform plan -var span= 9'), line('terraform plan -var span 9 -input=false'), line('terraform apply -var span 9'), line('terraform plan -wibble foo')])
add('provider-quoted', `${res('a', '  provider = "terraform"')}`, [INIT, 'validate', 'plan'])
add('provider-quoted-alias', res('a', '  provider = "terraform.x"'), [INIT, 'validate'])
add('provider-reference-alias', res('a', '  provider = terraform.x'), [INIT, 'validate', 'plan'])
add('provider-expression', res('a', '  provider = 1 + 2'), ['validate'])
add('value-whole-resource', `${A}\noutput "x" {\n  value = terraform_data.a\n}\n`, [INIT, 'plan', APPLY, 'output', 'output -json', 'plan', 'show'])
add('value-whole-resource-count', `${res('a', '  count = 2\n  input = count.index')}\noutput "x" {\n  value = terraform_data.a\n}\noutput "y" {\n  value = terraform_data.a[*].output\n}\n`, [INIT, 'plan', APPLY, 'output'])
add('value-whole-resource-input', `${A}\n${res('b', '  input = terraform_data.a')}`, [INIT, 'plan', APPLY, 'state show terraform_data.b'])
add('console-whole-resource', A, [INIT, APPLY, { run: 'terraform console', stdin: 'terraform_data.a\nexit\n' }], { known: 'the prompt text of the console is visible' })

// ---- source lines and follow-on errors (U9, U10)
for (const [n, e] of Object.entries({ 'open-paren': '(6 * 2', 'open-paren-sum': '1 + (2', 'open-call': 'max(6, 2', 'open-list': '[6, 2', 'open-index': 'local.a[0', 'open-index-expression': 'local.a[count.index', 'open-index-text': 'local.a["x"', 'open-index-junk': 'local.a[0 1]', 'open-index-brace': '{ a = local.a[0 }', 'open-index-in-list': '[local.a[0, 1]', 'open-splat-index': 'local.a[*][0', 'open-nested': 'max((1 + 2)', 'extra-paren': '6 * 2)', 'missing-operand': '6 * ', 'open-condition': 'true ? 1', 'open-for': '[for x in [1] : x' })) add(`source-${n}`, res('a', `  input = ${e}`), ['validate'], n === 'extra-paren' ? {} : {})
for (const [n, e] of Object.entries({ word: '"${var}"', 'word-text': '"a ${var} b"', bare: 'var', local: '"${local}"', count: '"${count}"', module: '"${module}"', each: 'each', data: 'data', 'data-one': 'data.x', path: '"${path}"', self: '"${self}"', terraform: 'terraform', twice: '"${var} ${var}"' })) add(`reference-alone-${n}`, `output "x" {\n  value = ${e}\n}\n`, [INIT, 'validate', 'plan'])
for (const e of ['var', '"${var}"', '"${local}"', '"${each}"', 'count', 'module', 'data', 'data.x', 'path', '[var, var]']) add(`reference-alone-in-resource-${e.replace(/\W+/g, '-')}`, res('a', `  input = ${e}`), [INIT, 'validate'])
for (const [n, e] of Object.entries({ template: '"${var.nope} ${var.nada}"', list: '[var.nope, var.nada]', object: '{ a = var.nope, b = var.nada }', call: 'max(var.nope, var.nada)', sum: 'var.nope + var.nada', same: '"${var.nope} ${var.nope}"', condition: 'var.nope ? var.nada : local.x', call_unknown: 'nofun(var.nope)' })) add(`reference-two-${n}`, `${res('a', `  input = ${e}`)}\noutput "x" {\n  value = ${e}\n}\nlocals {\n  y = ${e}\n}\n`, [INIT, 'validate', 'plan'])
add('reference-and-operator', res('a', '  input = var.nope\n  triggers_replace = 1 + "a"'), [INIT, 'validate', 'plan'])
add('reference-and-operator-in-one', res('a', '  input = [var.nope, 1 + "a"]'), [INIT, 'validate', 'plan'])
add('reference-and-unknown-argument', res('a', '  input = var.nope\n  inputt = 1'), [INIT, 'validate', 'plan'])
add('reference-in-unknown-argument', res('a', '  inputt = var.nope'), [INIT, 'validate', 'plan'])
add('reference-in-meta-and-body', res('a', '  count = var.nope\n  input = var.nada'), [INIT, 'validate', 'plan'])
// ---- values for undeclared variables, and broken value files, in every command
// The JSON records are shorter here (disclosed), and nobody answers a prompt.
const PLAIN = quietly(EVERY).filter(x => !/json|state pull/.test(x)).map(x => (x === 'apply' ? APPLY : x === 'destroy' ? { run: 'terraform destroy -auto-approve' } : x))
const LEVEL = 'variable "level" {\n  type    = number\n  default = 5\n}\noutput "x" {\n  value = 1\n}\n'
add('tfvars-undeclared-every-command', { 'main.tf': LEVEL, 'terraform.tfvars': 'levle = 6\n' }, [INIT, ...PLAIN])
add('tfvars-broken-every-command', { 'main.tf': LEVEL, 'terraform.tfvars': 'level = \n' }, ['init', ...PLAIN])
add('tfvars-wrong-type-every-command', { 'main.tf': LEVEL, 'terraform.tfvars': 'level = "high"\n' }, [INIT, ...PLAIN])
add('tfvars-undeclared-and-error', { 'main.tf': LEVEL.replace('= 1', '= var.nope'), 'terraform.tfvars': 'levle = 6\n' }, [INIT, 'validate', 'plan -input=false'])
add('tfvars-undeclared-and-structural', { 'main.tf': LEVEL.replace('value', 'valu'), 'terraform.tfvars': 'levle = 6\n' }, ['validate', 'plan -input=false', 'init'])
add('tfvars-undeclared-three', { 'main.tf': LEVEL, 'terraform.tfvars': 'a = 6\nb = 1\nc = 1\n' }, [INIT, 'validate'], { known: DISCLOSED.order, checks: ['names'] })
// ---- after a failure, what depends on it is not read
add('plan-error-dependents', TWO, [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': `${res('a', '  input = "oak"\n  lifecycle {\n    precondition {\n      condition     = terraform_data.c.output == "x"\n      error_message = "No."\n    }\n  }')}\n${res('b', '  input = terraform_data.a.output')}\n${res('c', '  input = "y"')}` } }, APPLY])
add('plan-error-dependents-expression', `${TWO}\n${res('c', '  input = terraform_data.b.output')}`, [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': `${res('a', '  input = "oak"')}\n${res('b', '  input = 1 + terraform_data.a.output')}\n${res('c', '  input = terraform_data.b.output')}` } }])
add('whole-resource-in-validate', `${A}\noutput "n" {\n  value = 1 + terraform_data.a\n}\noutput "m" {\n  value = 1 + terraform_data.a.input\n}\noutput "o" {\n  value = terraform_data.a.input.wood\n}\n`, [INIT, 'validate', 'plan'])
add('errors-in-one-value', `locals {\n  a = { x = 1 + "a", y = 1 + "b" }\n  b = [1 + "a", 1 + "b"]\n  c = max(1 + "a", 1 + "b")\n  d = "\${1 + "a"} \${1 + "b"}"\n  e = { (1 + "a") = 1 + "b" }\n  f = true ? 1 + "a" : 1 + "b"\n  g = [for x in ["a", "b"] : 1 + x]\n}\n`, [INIT, 'validate', 'plan'])
add('errors-in-for', `locals {\n  g = [for x in ["a", "b"] : 1 + x]\n  h = [for x in ["a"] : 1 + x]\n  i = [for x in ["a"] : x.y]\n  j = [for x in ["a", "b"] : x.y]\n  k = { for x in ["a", "b"] : x => 1 + x }\n  l = [for x in ["a", "b"] : x if x > 1]\n  m = [for x in [1, "b"] : 1 + x]\n  n = "%{ for x in ["a", "b"] }\${x.y}%{ endfor }"\n}\n`, [INIT, 'validate'])
add('stray-label-terraform', 'terraform "x" {\n}\n', ['validate', 'init', 'plan'])
add('stray-label-twice', 'terraform "x" {\n}\nlocals "y" {\n}\n', ['validate'], { known: DISCLOSED.twice, checks: ['twice'] })

// ---- refresh prints the warnings of the plan it makes
const SPAM = { 'main.tf': `${A}\n${OAK}`, 'terraform.tfvars': 'spam = 3\n' }
add('refresh-undeclared', SPAM, [INIT, 'refresh', APPLY, 'refresh', 'refresh -compact-warnings'])
add('refresh-target', OUTS, [INIT, APPLY, 'refresh -target=terraform_data.a', 'refresh -target=terraform_data.zzz'])
add('refresh-check', `${A}\n${OAK}`, [INIT, APPLY, 'refresh'])
add('refresh-deprecated', `${A}\n${res('b', '  depends_on = ["terraform_data.a"]')}`, [INIT, 'refresh', APPLY, 'refresh'])
add('refresh-changed-page', `${A}\noutput "x" {\n  value = terraform_data.a.output\n}\n`, [INIT, APPLY, { run: 'terraform refresh', files: { 'main.tf': `${res('a', '  input = "ash"')}\n${res('b')}\noutput "x" {\n  value = terraform_data.a.output\n}\noutput "y" {\n  value = 5\n}\n` } }, 'output', 'plan'])
add('refresh-errors', NOT_TWO, [INIT, 'refresh', { run: 'terraform refresh', files: { 'main.tf': `${A}\noutput "x" {\n  value = var.nope\n}\n` } }])
add('refresh-foreach-list', `${A}\n${res('b', '  for_each = ["x"]')}`, [INIT, 'refresh'])
add('refresh-prevent-destroy', res('a', '  triggers_replace = 1\n  lifecycle {\n    prevent_destroy = true\n  }'), [INIT, APPLY, { run: 'terraform refresh', files: { 'main.tf': res('a', '  triggers_replace = 2\n  lifecycle {\n    prevent_destroy = true\n  }') } }])
add('refresh-removed', TWO, [INIT, APPLY, { run: 'terraform refresh', files: { 'main.tf': A } }, 'state list', { run: 'terraform refresh', files: { 'main.tf': '' } }, 'state list'])
add('refresh-moved', A, [INIT, APPLY, { run: 'terraform refresh', files: { 'main.tf': `${res('z', '  input = "oak"')}\nmoved {\n  from = terraform_data.a\n  to   = terraform_data.z\n}\n` } }, 'state list'])
add('refresh-variable', SPAN, [INIT, 'refresh -input=false', { run: 'terraform refresh', stdin: '4\n' }, 'refresh -var span=5', 'output'])
add('refresh-output-removed', 'output "x" {\n  value = 1\n}\noutput "y" {\n  value = 2\n}\n', [INIT, APPLY, { run: 'terraform refresh', files: { 'main.tf': 'output "x" {\n  value = 3\n}\n' } }, 'output'])

// ---- round 2 of the full-game review, N1 to N7
const LVL = 'variable "cistern_level" {\n  type    = number\n  default = 3\n}\noutput "x" {\n  value = var.cistern_level\n}\n'
const REQ = LVL.replace('  default = 3\n', '')
for (const [n, text] of Object.entries({ variable: 'variable "cistern_level" {\n  default = 6\n}\n', unknown: 'cistern_level {\n  value = 6\n}\n', locals: 'locals {\n  cistern_level = 6\n}\n', labelled: 'resource "terraform_data" "x" {\n}\n', two: 'a {\n}\ncistern_level = 6\nb "c" {\n}\n' })) {
  add(`n1-tfvars-block-${n}`, { 'main.tf': LVL, 'terraform.tfvars': text }, [INIT, 'validate', 'plan', 'apply -auto-approve', 'output', 'console -var-file=terraform.tfvars'])
  add(`n1-tfvars-block-${n}-required`, { 'main.tf': REQ, 'terraform.tfvars': text }, [INIT, 'plan -input=false'])
  add(`n1-tfvars-block-${n}-varfile`, { 'main.tf': LVL, 'v.tfvars': text }, [INIT, 'validate -var-file=v.tfvars', 'plan -var-file=v.tfvars', 'destroy -auto-approve -var-file=v.tfvars'])
}
for (const [n, e] of Object.entries({ word: 'six', variable: 'var.x', local: 'local.b', call: 'upper("x")', template: '"a${var.x}"', sum: '1 + "a"', list: '[six, max(1)]', wrongtype: '"high"' })) add(`n2-tfvars-value-${n}`, { 'main.tf': LVL, 'terraform.tfvars': `cistern_level = ${e}\n` }, [INIT, 'validate', 'plan', 'apply -auto-approve'])
add('n2-tfvars-auto', { 'main.tf': LVL, 'a.auto.tfvars': 'cistern_level = six\n' }, [INIT, 'validate'])
const CALL = x => ({ 'main.tf': `module "m" {\n  source = "./m"\n  providers = {\n    ${x}\n  }\n}\n`, 'm/main.tf': res('a') })
add('n3-provider-alias-missing', CALL('terraform = terraform.x'), [INIT, 'validate', 'plan', 'apply -auto-approve'])
add('n3-provider-alias-missing-count', { ...CALL('terraform = terraform.x'), 'main.tf': 'module "m" {\n  source = "./m"\n  count = 2\n  providers = {\n    terraform = terraform.x\n  }\n}\n' }, [INIT, 'validate', 'plan'])
add('n3-provider-default-passed', CALL('terraform = terraform'), [INIT, 'validate', 'plan'])
add('n4-provider-argument', `provider "terraform" {\n  region = "x"\n}\n${res('a')}`, [INIT, 'validate', 'plan', 'apply -auto-approve'])
add('n4-provider-block', `provider "terraform" {\n  nest {\n  }\n}\n${res('a')}`, [INIT, 'validate', 'plan'])
add('n5-override', { 'main.tf': res('a', '  input = "base"'), 'override.tf': res('a', '  input = "over"') }, [INIT, 'validate', 'plan'])
add('n5-hidden', { 'main.tf': res('a'), '.hidden.tf': res('a') }, [INIT, 'validate', 'plan', 'fmt -check'])
add('n5-tfvars-json', { 'main.tf': LVL, 'terraform.tfvars.json': '{"cistern_level": 6}\n' }, [INIT, 'plan'])
add('n5-var-file-json', { 'main.tf': LVL, 'v.json': '{"cistern_level": 6}\n' }, [INIT, 'plan -var-file=v.json'])
add('n5-tf-json', { 'main.tf': res('a'), 'x.tf.json': '{"output": {"y": {"value": 1}}}\n' }, [INIT, 'plan'])
const PD = v => res('a', `  triggers_replace = ${v}\n  lifecycle {\n    prevent_destroy = true\n  }`)
add('n6-prevent-destroy-replace', PD(1), [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': PD(2) } }, 'apply -auto-approve'])
add('n6-prevent-destroy-destroy', PD(1), [INIT, APPLY, 'plan -destroy', 'destroy -auto-approve'])
add('n6-prevent-destroy-more', `${PD(1)}${res('b', '  input = 1')}`, [INIT, APPLY, { run: 'terraform plan', files: { 'main.tf': `${PD(2)}${res('b', '  input = 2')}` } }])
add('n7-blank-to', `import {\n  to =\n  id = "a"\n}\n`, ['validate'])
add('n7-prevent-destroy-var', `variable "p" {\n  default = true\n}\n${res('a', '  lifecycle {\n    prevent_destroy = var.p\n  }')}`, [INIT, 'validate', 'plan'])
add('n7-newline-string', res('a', '  input = "a\nb"'), ['validate'])
add('n7-semicolon', res('a', '  input = 1; triggers_replace = 2'), ['validate'])
add('n7-module-index', { 'main.tf': `module "m" {\n  source = "./m"\n  count = 1\n}\noutput "x" {\n  value = module.m[3]\n}\n`, 'm/main.tf': res('a') }, [INIT, 'validate', 'plan'])
// Where the simulator stops short of the CLI, each case says why.
for (const s of list) {
  const why = /^n5-(override|tfvars-json|var-file-json|tf-json)$/.test(s.name) ? 'unsupported' : /^n7-(blank-to|newline-string|semicolon)$/.test(s.name) ? 'second' : s.name === 'n7-module-index' ? 'wording' : null
  if (why) Object.assign(s, { known: DISCLOSED[why], checks: why === 'second' ? ['first'] : [] })
}

export const scenarios = [...list, ...refused]
