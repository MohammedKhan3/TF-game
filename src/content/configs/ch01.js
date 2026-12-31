// Forgotten Outpost: init, plan, apply, resources.
import { APPLY, INIT, needs, past, REACH } from './common.js'
import { lit, spans } from './geometry.js'

const head = `# What should stand at the outpost.
# If it isn't here, don't blame me. I.M.

${needs(REACH)}`
const bridge = (name, site, length) => `
resource "reach_bridge" "${name}" {
  site   = "${site}"
  length = ${length}
}
`
const lamp = n => `
resource "reach_lamp" "way" {
  site       = "way-lamp"
  brightness = ${n}
}
`
const great = n => `
resource "reach_lamp" "great" {
  site       = "overlook"
  brightness = ${n}
}
`
/** From the head of the big lamp to the bench under it, in tiles, rounded up (chapters/ch01.js draws both). */
const BENCH = 5
const page = (...parts) => ({ 'main.tf': head + parts.join('') })
const gorge = n => bridge('gorge', 'outpost-gorge', n)
const ridge = n => bridge('ridge', 'ridge-step', n)

// The slate's own job. Its module directory is missing until chapter 7.
export const CARETAKER_MODULE = `# One caretaker. Don't give them my reasons; they'll spend their life being
# loyal to them. Give them a slate and somewhere to walk.
#
# There'll be no mains after tonight. By one lamp at a window I make it
# eleven years. Sorry about that, too.

terraform {
  required_providers {
    reach = {
      source = "farrow/reach"
    }
  }
}

variable "coat" {
  type    = string
  default = "ochre, too large"
}

variable "slate" {
  type    = string
  default = "cracked"
}

variable "purpose" {
  type = string
}

resource "reach_caretaker" "next" {
  coat    = var.coat
  slate   = var.slate
  purpose = var.purpose
}
`
export const NEXT_PAGE = `${needs(REACH).replace('terraform {\n', `terraform {
  backend "s3" {
    bucket       = "outpost"
    key          = "next/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }

`)}
module "caretaker" {
  source = "./caretaker"

  purpose = "put it back"
}
`
/** Eleven years ago somebody else started the job in next/. Its state is real; only the module directory is lost. */
export function castNext(s) {
  const ws = s.ws.next
  ws.setFile('caretaker/main.tf', CARETAKER_MODULE)
  past(ws, INIT, APPLY)
  ws.removeFile('caretaker/main.tf')
  ws.removeFile('.terraform.lock.hcl')
  ws.meta = { providers: {}, modules: null, backend: null, initialized: false }
}

export default {
  sites: [
    { name: 'outpost-gorge', kind: 'gorge', span: 12 },
    { name: 'ridge-step', kind: 'gorge', span: 7 },
    { name: 'way-lamp', kind: 'hook', span: 6 },
    { name: 'overlook', kind: 'post', span: 1 },
  ],
  seeds(cloud) { cloud.seed('reach_store', { timber: 20, oil: 10 }, 'store-outpost') },
  workspaces: { outpost: { files: page('\n# The new one. Four to start with, to see how it sits. I.M.', gorge(4)) }, next: { files: { 'main.tf': NEXT_PAGE }, who: 'caretaker@slate' } },
  history: castNext,
  fragments: { lamp: lamp(2).trimStart() },
  puzzles: [
    {
      id: 'gorge', ws: 'outpost', goal: s => spans(s.cloud, 'outpost-gorge', 12),
      solutions: [
        { name: 'measure and correct the length', files: page(gorge(12)), run: [INIT, APPLY] },
        { name: 'overshoot: any length the store allows', files: page(gorge(14)), run: [INIT, 'terraform plan -out=span', 'terraform apply span'] },
        { name: 'force a new bridge from a variable', files: { ...page(gorge('var.gap')), 'gap.tf': 'variable "gap" {\n  default = 12\n}\n' }, run: [INIT, APPLY] },
      ],
      mistakes: [
        { name: 'plan before init', run: ['terraform plan'], expect: /terraform init/ },
        { name: 'apply the page as found', run: [INIT, APPLY], expect: /1 added/ },
        { name: 'one length more', files: page(gorge(5)), run: [INIT, APPLY], expect: /1 added/ },
        { name: 'more timber than there is', files: page(gorge(30)), run: [INIT, APPLY], expect: /NotEnoughInStore[\s\S]*holds 20/ },
        { name: 'length as a word', files: page(gorge('"twelve"')), run: [INIT, 'terraform plan'], expect: /a number is required/ },
        { name: 'a lost brace', files: { 'main.tf': page(gorge(12))['main.tf'].trimEnd().slice(0, -1) }, run: [INIT], expect: /Unclosed configuration block/ },
        { name: 'answering y', files: page(gorge(12)), run: [INIT, 'terraform apply', '>y'], expect: /Apply cancelled/ },
      ],
    },
    {
      id: 'lamp', ws: 'outpost', goal: s => lit(s.cloud, 'way-lamp', 6),
      solutions: [
        { name: 'insert the fragment and turn it up', files: page(gorge(12), lamp(6)), run: [APPLY] },
        { name: 'as bright as it goes, in its own file', files: { 'lamp.tf': lamp(10).trimStart() }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'fragment as found', files: page(gorge(12), lamp(2)), run: [APPLY], expect: /1 added/ },
        { name: 'brighter than a lamp can be', files: page(gorge(12), lamp(60)), run: ['terraform validate'], expect: /range \(1 - 10\)/ },
        { name: 'the fragment twice', files: page(gorge(12), lamp(6), lamp(6)), run: ['terraform validate'], expect: /Duplicate resource/ },
        { name: 'replacing the bridge block with the lamp', files: page(lamp(2)), run: [APPLY], expect: /1 destroyed/ },
      ],
    },
    {
      id: 'ridge', ws: 'outpost', goal: s => spans(s.cloud, 'outpost-gorge', 12) && spans(s.cloud, 'ridge-step', 7),
      solutions: [
        { name: 'write a second bridge', files: page(gorge(12), lamp(6), ridge(7)), run: [APPLY] },
        { name: 'spend every length: 12 + 8', files: page(ridge(8), gorge(12), lamp(6)), run: [APPLY] },
      ],
      mistakes: [
        { name: 'copy without renaming', files: page(gorge(12), lamp(6), bridge('gorge', 'ridge-step', 7)), run: ['terraform validate'], expect: /Duplicate resource/ },
        { name: 'same sockets twice', files: page(gorge(12), lamp(6), bridge('ridge', 'outpost-gorge', 4)), run: [APPLY], expect: /SiteOccupied/ },
        { name: 'misspelt site', files: page(gorge(12), lamp(6), bridge('ridge', 'ridge', 4)), run: [APPLY], expect: /SiteNotSurveyed[\s\S]*ridge-step/ },
        { name: 'both bridges too long', files: page(gorge(14), lamp(6), ridge(7)), run: [APPLY], expect: /NotEnoughInStore/ },
        { name: 'moving the first bridge', files: page(bridge('gorge', 'ridge-step', 7), lamp(6)), run: ['terraform plan'], expect: /forces replacement/ },
      ],
    },
    {
      // The great lamp at the end of the ridge. Its light has to reach the bench under it. Ten measures of oil for the whole chapter: a tower at six or more has to give some back.
      id: 'beacon', ws: 'outpost', goal: s => lit(s.cloud, 'overlook', BENCH),
      solutions: [
        { name: 'the tower gives up what it can', files: page(gorge(12), lamp(5), ridge(7), great(5)), run: [APPLY, APPLY], refused: 1 },
        { name: 'a night-light in the tower, the rest up here, in a file of its own', files: { ...page(gorge(12), lamp(2), ridge(7)), 'great.tf': great(8).trimStart() }, run: [APPLY, APPLY], refused: 1 },
        { name: 'nobody needs the tower any more: all the oil', files: page(gorge(12), ridge(7), great(10)), run: [APPLY, APPLY], refused: 1 },
      ],
      mistakes: [
        { name: 'only the oil that is left', files: page(gorge(12), lamp(6), ridge(7), great(4)), run: [APPLY], expect: /1 added/ },
        { name: 'more oil than there is', files: page(gorge(12), lamp(6), ridge(7), great(8)), run: [APPLY], expect: /NotEnoughInStore[\s\S]*holds 10/ },
        { name: 'the wrong name for the place', files: page(gorge(12), lamp(6), ridge(7), great(4).replace('overlook', 'big-lamp')), run: [APPLY], expect: /SiteNotSurveyed[\s\S]*overlook/ },
        { name: 'a second lamp in the tower', files: page(gorge(12), lamp(6), ridge(7), great(4).replace('overlook', 'way-lamp')), run: [APPLY], expect: /SiteOccupied/ },
      ],
    },
    {
      id: 'loft', optional: true, ws: 'outpost', goal: s => spans(s.cloud, 'outpost-gorge', 16),
      solutions: [
        { name: 'take the ridge off the page, lengthen the gorge, apply until it holds', files: page(gorge(20), lamp(6)), run: [APPLY, APPLY], refused: 1 },
        { name: 'just long enough to jump the rest, from nothing', files: page(gorge(16)), run: ['terraform destroy -auto-approve', APPLY] },
      ],
      mistakes: [{ name: 'without giving the ridge timber back', files: page(gorge(20), lamp(6), ridge(7)), run: [APPLY], expect: /NotEnoughInStore/ }],
    },
  ],
}
