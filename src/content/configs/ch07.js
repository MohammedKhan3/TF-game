// Module Citadel: modules, inputs, module outputs.
import { APPLY, INIT, needs, past, REACH } from './common.js'
import { CARETAKER_MODULE, castNext, NEXT_PAGE } from './ch01.js'
import { at, objects, peek } from './geometry.js'

export const WINGS = { north: 0, east: 2, south: 4, west: 1 } // ground elevation of each wing
const ROAD = 14
const want = Object.fromEntries(Object.entries(WINGS).map(([w, e]) => [w, ROAD - e])) // 14, 12, 10, 13
const copy = (wing, height, mortar) => `
resource "reach_tower" "${wing}" {
  site   = "${wing}-wing"
  height = ${height}
  mortar = "${mortar}"
  banner = "red"
}
`
const HAND = `# Four wings, copied by hand from modules/tower.\n\n${needs(REACH)}${copy('north', 14, 'sand')}${copy('east', 21, 'sand')}${copy('south', 9, 'lime')}${copy('west', 12, 'sand')}`
const drawing = ({ height = '12', mortar = 'sand', vars = '', outs = '' } = {}) => `# The drawing. Every wing is this wing.

terraform {
  required_providers {
    reach = {
      source = "farrow/reach"
    }
  }
}

variable "site" {
  type = string
}
${vars}
resource "reach_tower" "this" {
  site   = var.site
  height = ${height}
  mortar = "${mortar}"
  banner = "red"
}
${outs}`
const HEIGHT = '\nvariable "height" {\n  type = number\n}\n'
const ID = '\noutput "id" {\n  value = reach_tower.this.id\n}\n'
const mended = (outs = '') => drawing({ height: 'var.height', mortar: 'lime', vars: HEIGHT, outs })
const root = body => `# Four wings, one drawing.\n\n${needs(REACH)}${body}`
const call = (wing, height = want[wing]) => `
module "${wing}" {
  source = "./modules/tower"

  site   = "${wing}-wing"
  height = ${height}
}
`
const wings = Object.keys(WINGS)
const calls = root(wings.map(w => call(w)).join(''))
const keyed = root(`
module "wing" {
  source = "./modules/tower"
  for_each = {
    north = 14
    east  = 12
    south = 10
    west  = 13
  }

  site   = "\${each.key}-wing"
  height = each.value
}
`)
const moved = wings.map(w => `
moved {
  from = reach_tower.${w}
  to   = module.${w}.reach_tower.this
}
`).join('')
const gate = (a, b, ref = w => `module.${w}.id`) => `
resource "reach_gate" "${a}_${b}" {
  site     = "${a}-${b}"
  from     = ${ref(a)}
  opens_to = ${ref(b)}
}
`
const LINKS = [['north', 'east'], ['east', 'south'], ['south', 'west']]
const road = ref => LINKS.map(([a, b]) => gate(a, b, ref)).join('')
const CARET = 'modules/caretaker/main.tf'
const page = (main, tower) => ({ 'main.tf': main, 'modules/tower/main.tf': tower })

const tower = (s, wing) => at(s.cloud, 'reach_tower', `${wing}-wing`)
const level = s => wings.every(w => tower(s, w)?.deck === ROAD)

export default {
  sites: [
    ...Object.entries(WINGS).map(([w, elevation]) => ({ name: `${w}-wing`, kind: 'base', elevation, span: ROAD - elevation })),
    ...LINKS.map(([a, b]) => ({ name: `${a}-${b}`, kind: 'arch', elevation: ROAD })),
  ],
  workspaces: { citadel: { files: page(HAND, drawing()) }, next: { files: { 'main.tf': NEXT_PAGE } } },
  history(s) { past(s.ws.citadel, INIT, APPLY); castNext(s) },
  fragments: {
    call: 'module "" {\n  source = "./modules/tower"\n\n  site = ""\n}\n',
    gate: gate('north', 'east').trimStart(),
    moved: 'moved {\n  from = \n  to   = \n}\n',
  },
  events: {
    /** The player lifts modules/caretaker off Thole's shelf: the directory lands on the slate, but not where the page looks. */
    takeCaretaker(s) { s.ws.next.setFile(CARET, CARETAKER_MODULE) },
  },
  puzzles: [
    {
      id: 'level', ws: 'citadel', goal: level,
      solutions: [
        { name: 'one drawing, called four times', files: page(calls, mended()), run: [INIT, APPLY] },
        { name: 'the same, with moved blocks: nothing falls', files: page(calls + moved, mended()), run: [INIT, APPLY] },
        { name: 'one call, for_each wing', files: page(keyed, mended()), run: [INIT, APPLY] },
        { name: 'mend four copies by hand', files: { 'main.tf': root(wings.map(w => copy(w, want[w], 'lime')).join('')) }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'module called, not installed', files: page(calls, mended()), run: ['terraform plan'], expect: /Module not installed/ },
        { name: 'no gap in the drawing for height', files: page(calls, drawing()), run: [INIT], expect: /Unsupported argument|height/ },
        { name: 'same height for every wing', files: page(root(wings.map(w => call(w, 14)).join('')), mended()), run: [INIT, APPLY], expect: /added/ },
        { name: 'the crack left in the drawing', files: page(calls, drawing({ height: 'var.height', vars: HEIGHT })), run: [INIT, APPLY], expect: /added/ },
        { name: 'forgetting to fill a gap', files: page(calls.replace('  height = 13\n', ''), mended()), run: [INIT, 'terraform validate'], expect: /Missing required argument/ },
      ],
    },
    {
      id: 'road', ws: 'citadel',
      goal: s => level(s) && LINKS.every(([a, b]) => { const g = at(s.cloud, 'reach_gate', `${a}-${b}`); return g && g.from === tower(s, a).id && g.opens_to === tower(s, b).id }),
      solutions: [
        { name: 'towers report their id', files: page(calls + road(), mended(ID)), run: [APPLY] },
        { name: 'by for_each over the links', files: page(`${calls}
locals {
  id = {
    north = module.north.id
    east  = module.east.id
    south = module.south.id
    west  = module.west.id
  }
}

resource "reach_gate" "road" {
  for_each = { north = "east", east = "south", south = "west" }

  site     = "\${each.key}-\${each.value}"
  from     = local.id[each.key]
  opens_to = local.id[each.value]
}
`, mended(ID)), run: [APPLY] },
      ],
      mistakes: [
        { name: 'asking for what the module does not report', files: page(calls + road(), mended()), run: ['terraform validate'], expect: /Unsupported attribute/ },
        { name: 'reaching inside the module', files: page(calls + road(w => `module.${w}.reach_tower.this.id`), mended()), run: ['terraform validate'], expect: /Unsupported attribute/ },
        { name: 'gates that open onto a name', files: page(calls + road(w => `"${w}-wing"`), mended()), run: [APPLY], expect: /NowhereToOpen/ },
        { name: 'one arch opens the wrong way', files: page(calls + gate('north', 'east') + gate('east', 'south') + gate('west', 'south').replace('"west-south"', '"south-west"'), mended(ID)), run: [APPLY], expect: /3 added/ },
      ],
    },
    {
      id: 'next', ws: 'next', begin: s => { s.ws.next.setFile(CARET, CARETAKER_MODULE) },
      // The folder opens when the slate can read its own job and finds nothing left to do.
      goal: s => { const r = peek(s, 'next'); return !!r.ok && !!r.plan && !objects(s.cloud, 'reach_caretaker').some((_, i) => i > 0) && r.plan.actions.every(a => a.action === 'no-op') },
      solutions: [
        { name: 'point source at the folder', files: { 'main.tf': NEXT_PAGE.replace('./caretaker', './modules/caretaker') }, run: [INIT, 'terraform state list', 'terraform plan'] },
        { name: 'put the folder where the page looks', files: { 'caretaker/main.tf': CARETAKER_MODULE }, run: [INIT, 'terraform plan'] },
      ],
      mistakes: [
        { name: 'plan straight away', run: ['terraform plan'], expect: /terraform init/ },
        { name: 'init with the old path', run: [INIT], expect: /caretaker/ },
      ],
    },
  ],
}
