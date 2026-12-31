// Variable Vault: variables, defaults, locals, outputs.
import { APPLY, INIT, needs, REACH } from './common.js'
import { at, said, surface } from './geometry.js'

const variables = (level = '') => `variable "cistern_level" {
  description = "How high the west water should stand."
  type        = number
${level}}

variable "weir_crest" {
  description = "Height of the Weir."
  type        = number
  default     = 9
  # 14 since spring. Ask anyone. Nobody asks.
}
`
const cistern = (name, level) => `
resource "reach_cistern" "${name}" {
  site  = "${name}-cistern"
  level = ${level}
}
`
const locals = body => `
locals {
${body}
}
`
const output = value => `
output "surface" {
  value = ${value}
}
`
const page = (...parts) => `# The vault's water.

${needs(REACH)}${parts.join('')}`
const three = (west, centre, east, ...rest) => page(...rest, cistern('west', west), cistern('centre', centre), cistern('east', east))
const line = (value, ...rest) => three('local.surface', 'local.surface - 2', 'local.surface + 1', locals(`  surface = ${value}`), ...rest)

export const level = (s, name) => { const a = at(s.cloud, 'reach_cistern', `${name}-cistern`); return a ? surface(a, s.cloud) : null }
const together = (s, lo, hi) => { const [w, c, e] = ['west', 'centre', 'east'].map(n => level(s, n)); return w !== null && w === c && c === e && w >= lo && w <= hi }

export default {
  sites: [
    { name: 'west-cistern', kind: 'basin', elevation: 0 }, { name: 'centre-cistern', kind: 'basin', elevation: 2 }, { name: 'east-cistern', kind: 'basin', elevation: -1 },
  ],
  workspaces: { vault: { files: { 'main.tf': page(cistern('west', 'var.cistern_level')), 'variables.tf': variables() } } },
  fragments: { centre: cistern('centre', 4).trimStart(), local: 'locals {\n  \n}\n', output: 'output "" {\n  value = \n}\n' },
  puzzles: [
    {
      id: 'ask', ws: 'vault', goal: s => level(s, 'west') >= 5 && level(s, 'west') <= 7,
      solutions: [
        { name: 'terraform.tfvars', files: { 'terraform.tfvars': 'cistern_level = 6\n' }, run: [INIT, APPLY] },
        { name: 'answer the prompt', run: [INIT, 'terraform apply', '>6', '>yes'] },
        { name: 'a default', files: { 'variables.tf': variables('  default     = 7\n') }, run: [INIT, APPLY] },
        { name: 'on the command line', run: [INIT, 'terraform apply -auto-approve -var cistern_level=5'] },
      ],
      mistakes: [
        { name: 'nobody answers', run: [INIT, 'terraform plan -input=false'], expect: /No value for required variable/ },
        { name: 'a word for a height', run: [INIT, 'terraform plan -var cistern_level=high'], expect: /number is required/ },
        { name: 'brim full', run: [INIT, 'terraform apply -auto-approve -var cistern_level=12'], expect: /1 added/ },
        { name: 'more than the basin holds', run: [INIT, 'terraform plan -var cistern_level=40'], expect: /range \(0 - 12\)/ },
        { name: 'misspelt in tfvars', files: { 'terraform.tfvars': 'cistern_levle = 6\n' }, run: [INIT, 'terraform plan -input=false'], expect: /variable "cistern_level" is not set/ },
      ],
    },
    {
      id: 'culvert', ws: 'vault', goal: s => together(s, 3, 5),
      solutions: [
        { name: 'one local, three uses', files: { 'main.tf': line(4) }, run: [APPLY] },
        { name: 'three figures by hand', files: { 'main.tf': three(4, 2, 5) }, run: [APPLY] },
        { name: 'everything from the variable', files: { 'main.tf': three('var.cistern_level', 'var.cistern_level - 2', 'var.cistern_level + 1'), 'terraform.tfvars': 'cistern_level = 5\n' }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'the same number everywhere', files: { 'main.tf': three(4, 4, 4) }, run: [APPLY], expect: /2 added/ },
        { name: 'the east dial left blank', files: { 'main.tf': page(cistern('west', 4), cistern('centre', 2)) }, run: [APPLY], expect: /1 added/ },
        { name: 'var for a local', files: { 'main.tf': line(4).replace('local.surface - 2', 'var.surface - 2') }, run: ['terraform validate'], expect: /undeclared input variable/ },
        { name: 'setting a local from outside', files: { 'main.tf': line(4) }, run: ['terraform plan -var surface=8'], expect: /undeclared variable/ },
      ],
    },
    {
      id: 'door', ws: 'vault', goal: s => together(s, 7, 9) && said(s.ws.vault, 'surface') === level(s, 'west'),
      solutions: [
        { name: 'change one figure, state the result', files: { 'main.tf': line(8, output('local.surface')) }, run: [APPLY] },
        { name: 'report what was built', files: { 'main.tf': three(8, 6, 9, output('reach_cistern.west.level')) }, run: [APPLY] },
        { name: 'work it out from the centre basin', files: { 'main.tf': line(7, output('reach_cistern.centre.level + 2')) }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'saying one thing, building another', files: { 'main.tf': line(8, output('9')) }, run: [APPLY], expect: /surface = 9/ },
        { name: 'written but never applied', files: { 'main.tf': line(8, output('local.surface')) }, run: ['terraform plan', 'terraform output surface'], expect: /not found|No outputs/ },
        { name: 'a name the door does not know', files: { 'main.tf': line(8, output('local.surface').replace('"surface"', '"level"')) }, run: [APPLY], expect: /level = 8/ },
        { name: 'only two of three raised', files: { 'main.tf': three(8, 6, 5, output('8')) }, run: [APPLY], expect: /changed/ },
      ],
    },
    {
      // Thole's own room, above the middle basin: only an extravagant centre reaches it.
      id: 'dome', optional: true, ws: 'vault', goal: s => level(s, 'centre') >= 13,
      solutions: [
        { name: 'the middle basin by itself', files: { 'main.tf': three(8, 11, 9) }, run: [APPLY] },
        { name: 'one odd figure among the worked-out ones', files: { 'main.tf': line(8).replace('local.surface - 2', 'local.surface + 3') }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'more than the basin holds', files: { 'main.tf': three(8, 13, 9) }, run: [APPLY], expect: /range \(0 - 12\)/ },
        { name: 'not quite under the ledge', files: { 'main.tf': three(8, 9, 9) }, run: [APPLY], expect: /changed/ },
      ],
    },
  ],
}
