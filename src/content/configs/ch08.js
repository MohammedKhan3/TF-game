// Final Infrastructure Core: everything, from an empty page.
import { APPLY, INIT, needs, past, REACH, SIGNAL } from './common.js'
import { at, lit, objects, offBy, peek, said, spans } from './geometry.js'

export const TOWN = 'stl-small-hours'
const LAKE = 12
const OLD_HEAD = needs(REACH.replace('~> 2.0', '~> 1.4'))
// Thole's record. 449 on the prop; this is the slice of it that runs.
const OLD_RECORD = `# The complete record, as of year 61. - C.T.

${OLD_HEAD}
resource "reach_weir" "lake" {
  site  = "weir"
  crest = 9
}

resource "reach_settlement" "small_hours" {
  name       = "Small Hours"
  site       = "small-hours"
  households = 37
}
`
const askTown = `
data "reach_settlement" "town" {
  name = "Small Hours"
}
`
const importTown = (households = 37) => `
import {
  to = reach_settlement.town
  id = "${TOWN}"
}

resource "reach_settlement" "town" {
  name       = "Small Hours"
  site       = "small-hours"
  households = ${households}
}
`
const water = (crest = 'var.crest') => `
variable "crest" {
  type    = number
  default = 14
}

resource "reach_weir" "lake" {
  site  = "weir"
  crest = ${crest}
}

resource "reach_main" "trunk" {
  site      = "trunk"
  source_id = reach_weir.lake.id
}
`
const spires = `
module "spire" {
  source   = "./modules/tower"
  for_each = { north = 6, east = 4, south = 5 }

  site   = "\${each.key}-spire"
  height = each.value
}
`
const lamps = (names = '["bettany", "casimir", "idony", "ottoline", "sorrel", "tamsin"]') => `
resource "reach_lamp" "ring" {
  for_each = toset(${names})

  site       = each.key
  brightness = 5
}
`
const gate = `
resource "reach_gate" "ring" {
  site = "ring-gate"

  depends_on = [reach_main.trunk]
}
`
const crossing = (town = 'data.reach_settlement.town') => `
data "reach_site" "fog" {
  name = "fog-crossing"
}

resource "signal_relay" "core" {
  site    = "core-dish"
  bearing = ${town}.bearing
  power   = 9
}

resource "reach_bridge" "home" {
  site   = "fog-crossing"
  length = data.reach_site.fog.span

  depends_on = [reach_gate.ring]
}

output "reach" {
  value = "\${reach_bridge.home.length} to \${${town}.name}"
}
`
const TOWER = `# The drawing, mended.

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

variable "height" {
  type = number
}

resource "reach_tower" "this" {
  site   = var.site
  height = var.height
}

output "id" {
  value = reach_tower.this.id
}
`
const both = needs(REACH, SIGNAL)
const all = (...town) => `${both}${water()}${spires}${lamps()}${gate}${town.join('')}`
const byData = all(askTown, crossing())
const byImport = all(importTown(), crossing('reach_settlement.town'))
const NAMES = ['bettany', 'casimir', 'idony', 'ottoline', 'sorrel', 'tamsin']
const SPIRES = { north: 6, east: 4, south: 5 }

/** The five sectors of the ring. Each lights by itself, in any order. */
export const sectors = {
  water: s => (at(s.cloud, 'reach_weir', 'weir')?.crest ?? 0) > LAKE && !!at(s.cloud, 'reach_main', 'trunk'),
  spires: s => Object.entries(SPIRES).every(([w, h]) => at(s.cloud, 'reach_tower', `${w}-spire`)?.deck === h + ELEV[w]),
  lamps: s => NAMES.every(n => lit(s.cloud, n, 5)),
  gate: s => !!at(s.cloud, 'reach_main', 'trunk') && !!at(s.cloud, 'reach_gate', 'ring-gate'),
  crossing: s => { const r = at(s.cloud, 'signal_relay', 'core-dish'); return spans(s.cloud, 'fog-crossing', 16) && !!r && offBy(r.bearing, 74) <= 2 && r.power >= 7 && said(s.ws.core, 'reach') !== undefined },
}
const ELEV = { north: 8, east: 10, south: 9 }
/** null | 'import' | 'data': which epilogue the applied book tells. The town must stand once, untouched. */
export function ending(s) {
  const town = s.cloud.get(TOWN)
  if (town?.attrs.households !== 37 || objects(s.cloud, 'reach_settlement').length !== 1) return null
  const rows = (s.ws.core.state?.resources ?? []).filter(r => r.type === 'reach_settlement' && r.instances.some(i => i.attributes.id === TOWN))
  return rows.some(r => r.mode === 'managed') ? 'import' : rows.some(r => r.mode === 'data') ? 'data' : null
}

export default {
  sites: [
    { name: 'weir', kind: 'wall' }, { name: 'trunk', kind: 'pipe' }, { name: 'ring-gate', kind: 'arch' }, { name: 'core-dish', kind: 'dish' },
    { name: 'fog-crossing', kind: 'gorge', span: 16 }, { name: 'small-hours', kind: 'town', bearing: 74 },
    ...Object.entries(ELEV).map(([w, elevation]) => ({ name: `${w}-spire`, kind: 'base', elevation, span: SPIRES[w] })),
    ...NAMES.map(name => ({ name, kind: 'hook', span: 5 })),
  ],
  seeds(cloud) {
    cloud.seed('reach_lake', { level: LAKE }, 'lake')
    cloud.seed('reach_settlement', { name: 'Small Hours', site: 'small-hours', households: 37, bearing: 74 }, TOWN)
  },
  workspaces: {
    record: { files: { 'main.tf': OLD_RECORD }, who: 'thole@core' },
    core: { files: { 'main.tf': OLD_HEAD, 'modules/tower/main.tf': TOWER }, who: 'caretaker@slate' },
  },
  // For the test runner: a page the player types in the middle of a step list ("=data").
  pages: { data: { 'main.tf': byData } },
  history(s) { past(s.ws.record, INIT); past(s.ws.core, INIT) },
  fragments: { town: askTown.trimStart(), water: water('').trimStart(), spires: 'module "spire" {\n  source = "./modules/tower"\n\n}\n', import: 'import {\n  to = \n  id = ""\n}\n' },
  events: {
    /** After the first weir stands: Small Hours adds a course by hand. Harmless drift; both answers are safe. */
    oneMoreCourse(s) { const w = at(s.cloud, 'reach_weir', 'weir'); if (w && w.crest < 20) s.cloud.mutate(w.id, { crest: w.crest + 1 }) },
  },
  puzzles: [
    {
      id: 'ask', ws: 'core',
      // Thole cancels when the slate can show him the town. Any applied book or readable plan that found it will do.
      goal: s => { const r = peek(s, 'core'); return !!r.ok && (r.plan?.actions ?? []).some(a => a.type === 'reach_settlement' && a.after?.id === TOWN) },
      solutions: [
        { name: 'newer maker, then look it up', files: { 'main.tf': needs(REACH) + askTown }, run: ['terraform init -upgrade', 'terraform plan'] },
        { name: 'any 2.x, and adopt the town at once', files: { 'main.tf': needs(REACH.replace('~> 2.0', '>= 2.0')) + importTown() }, run: ['terraform init -upgrade', 'terraform plan'] },
      ],
      mistakes: [
        { name: 'asking a maker that does not look', files: { 'main.tf': OLD_HEAD + askTown }, run: ['terraform plan'], expect: /release 1\.4 cannot look up/ },
        { name: 'newer version without -upgrade', files: { 'main.tf': needs(REACH) + askTown }, run: [INIT], expect: /terraform init\s+│? *-upgrade/ },
        { name: 'declaring the town (only planned)', files: { 'main.tf': OLD_RECORD }, run: ['terraform plan'], expect: /2 to add/ },
      ],
    },
    {
      id: 'ring', ws: 'core', goal: s => Object.values(sectors).every(f => f(s)) && !!ending(s) && clean(s),
      solutions: [
        { name: 'know them: data', files: { 'main.tf': byData }, run: [INIT, APPLY] },
        { name: 'write them in: import', files: { 'main.tf': byImport }, run: [INIT, APPLY] },
        { name: 'sector by sector, in several files', files: { 'main.tf': both + water('14') + gate, 'light.tf': (spires + lamps()).trimStart(), 'town.tf': (askTown + crossing()).trimStart() }, run: [INIT, 'terraform apply -auto-approve -target reach_main.trunk', APPLY] },
      ],
      mistakes: [
        { name: 'crest nine, as written', files: { 'main.tf': byData.replace('default = 14', 'default = 9') }, run: [INIT, APPLY], expect: /LakeAboveCrest/ },
        { name: 'declaring the town without import', files: { 'main.tf': byImport.replace(/import \{[^}]*\}\n\n/, '') }, run: [INIT, APPLY], expect: /SiteOccupied/ },
        { name: 'import fragment with only "to" filled in', files: { 'main.tf': byImport.replace(`"${TOWN}"`, '""') }, run: [INIT, 'terraform plan'], expect: /Invalid import id argument[\s\S]*empty string/ },
        { name: 'import without a block for the town', files: { 'main.tf': both + importTown().slice(0, importTown().indexOf('resource')) }, run: [INIT, APPLY], expect: /Configuration for import target does not exist/ },
        { name: 'importing it with the wrong count', files: { 'main.tf': all(importTown(12), crossing('reach_settlement.town')) }, run: [INIT, APPLY], expect: /37 -> 12[\s\S]*PeopleLiveHere/,
          recover: { run: ['terraform state rm reach_settlement.town'] } },
        { name: 'changing your mind: from import to data', files: { 'main.tf': byImport }, run: [INIT, 'terraform apply -auto-approve -target reach_settlement.town', '=data', 'terraform apply -auto-approve'], expect: /PeopleLiveHere[\s\S]*terraform state/,
          recover: { run: ['terraform state rm reach_settlement.town'] } },
        { name: 'a lamp for somebody nobody knows', files: { 'main.tf': byData.replace('"tamsin"', '"tamsyn"') }, run: [INIT, APPLY], expect: /SiteNotSurveyed/ },
      ],
    },
  ],
}
/** Nothing half-finished: the next plan wants nothing, except to undo a course added by hand. */
export const clean = s => { const r = peek(s, 'core'); return !!r.ok && !!r.plan && r.plan.actions.every(a => a.action === 'no-op' || (a.type === 'reach_weir' && a.action === 'update' && a.before.crest > LAKE && a.after.crest > LAKE)) }
