// Dependency Mines: implicit and explicit dependencies, destroy.
import { APPLY, INIT, needs, past, REACH } from './common.js'
import { at, cabled, objects, spans } from './geometry.js'

const main = `
resource "reach_main" "feeder" {
  site = "feeder"
}
`
const pump = (name, shaft, rate, source, extra = '') => `
resource "reach_pump" "${name}" {
  shaft     = "${shaft}"
  rate      = ${rate}
  source_id = ${source}
${extra}}
`
const drain = source => pump('drain', 'upper-sump', 4, source)
const deep = pump('deep', 'main-shaft', 8, 'reach_main.feeder.id')
const lift = (shaft = '"main-shaft"', extra = '') => `
resource "reach_lift" "cage" {
  shaft  = ${shaft}
  height = 24
${extra}}
`
const BY_NAME = '\n  depends_on = [reach_pump.deep]\n'
const FEED = 'reach_main.feeder.id'
const mine = (...parts) => ({ 'main.tf': `# Pumps and lift. Mind the order. (What order? - B.R.)\n\n${needs(REACH)}${parts.join('')}` })
const scaffold = (name, on) => `
resource "reach_scaffold" "${name}" {
  site = "${name}"${on ? `\n  rests_on = reach_scaffold.${on}.id` : ''}
}
`.replace(on ? 'site = ' : '\0', 'site     = ')
const floor = `
resource "reach_bridge" "gallery" {
  site   = "gallery-floor"
  length = 10
}
`
const OLDWORK = `# Old workings. Everything here was meant to be temporary.\n\n${needs(REACH)}`
const works = (...parts) => ({ 'main.tf': OLDWORK + parts.join('') })
const full = [scaffold('footing'), scaffold('deck', 'footing'), scaffold('crown', 'deck')]

export default {
  sites: [
    { name: 'feeder', kind: 'pipe' }, { name: 'upper-sump', kind: 'shaft' }, { name: 'main-shaft', kind: 'shaft', span: 24 },
    { name: 'footing', kind: 'frame' }, { name: 'deck', kind: 'frame', elevation: 4 }, { name: 'crown', kind: 'frame', elevation: 8 },
    { name: 'gallery-floor', kind: 'gorge', span: 10 },
  ],
  seeds(cloud) {
    cloud.seed('reach_shaft', { name: 'upper-sump', inflow: 4 }, 'shaft-upper')
    cloud.seed('reach_shaft', { name: 'main-shaft', inflow: 6 }, 'shaft-main')
  },
  workspaces: { mine: { files: mine(main, drain('"mn-0061"')) }, works: { files: works(floor, ...full) } },
  history(s) { past(s.ws.works, INIT, APPLY) },
  fragments: { cage: `${deep.trimStart()}${lift()}`, depends: 'depends_on = []\n' },
  puzzles: [
    {
      id: 'drain', ws: 'mine', goal: s => objects(s.cloud, 'reach_pump').some(p => p.shaft === 'upper-sump' && p.rate >= 4),
      solutions: [
        { name: 'refer to the main', files: mine(main, drain(FEED)), run: [INIT, APPLY] },
        { name: 'build the main, then copy its id', run: [INIT, "terraform apply -auto-approve -target reach_main.feeder", '=copy-main-id', APPLY] },
      ],
      mistakes: [
        { name: 'page as found: an id from year 61', run: [INIT, APPLY], expect: /MainNotFound[\s\S]*mn-0061/ },
        { name: 'ask the pump for its own id', files: mine(main, drain('reach_pump.drain.id')), run: [INIT, 'terraform plan'], expect: /[Ss]elf-referential/ },
        { name: 'waiting for the main without using it', files: mine(main, drain('"mn-0061"').replace('}\n', '\n  depends_on = [reach_main.feeder]\n}\n')), run: [INIT, APPLY], expect: /MainNotFound/ },
      ],
    },
    {
      id: 'cage', ws: 'mine',
      // The brake opens only on a taut cable: the book must record that the lift waits for a pump.
      goal: s => (at(s.cloud, 'reach_lift', 'main-shaft')?.height ?? 0) >= 24 && objects(s.cloud, 'reach_pump').some(p => p.shaft === 'main-shaft') && cabled(s.ws.mine, 'reach_lift', 'reach_pump'),
      solutions: [
        { name: 'depends_on', files: mine(main, drain(FEED), deep, lift('"main-shaft"', BY_NAME)), run: [APPLY] },
        { name: 'borrow the shaft from the pump', files: mine(main, drain(FEED), deep, lift('reach_pump.deep.shaft')), run: [APPLY] },
      ],
      mistakes: [
        { name: 'fragment as found', files: mine(main, drain(FEED), deep, lift()), run: [APPLY], expect: /ShaftFlooded/ },
        { name: 'applied twice: it stands, on a slack cable', files: mine(main, drain(FEED), deep, lift()), run: [APPLY, APPLY], expect: /1 added/ },
        { name: 'each waits for the other', files: mine(main, drain(FEED), deep.replace(/}\n$/, '\n  depends_on = [reach_lift.cage]\n}\n'), lift('"main-shaft"', BY_NAME)), run: ['terraform plan'], expect: /Cycle:/ },
        { name: 'waiting for an id: only whole objects can be waited for', files: mine(main, drain(FEED), deep, lift('"main-shaft"', '\n  depends_on = [reach_pump.deep.id]\n')), run: ['terraform validate', APPLY], expect: /Invalid depends_on reference[\s\S]*to a whole object/ },
        { name: 'waiting for the wrong pump', files: mine(main, drain(FEED), deep, lift('"main-shaft"', '\n  depends_on = [reach_pump.drain]\n')), run: [APPLY], expect: /ShaftFlooded/ },
      ],
    },
    {
      id: 'scaffold', ws: 'works', goal: s => !objects(s.cloud, 'reach_scaffold').length && spans(s.cloud, 'gallery-floor', 10),
      solutions: [
        { name: 'take the scaffolds off the page', files: works(floor), run: ['terraform plan', APPLY] },
        { name: 'destroy, aimed at the footing', run: ['terraform destroy -auto-approve -target reach_scaffold.footing'] },
        { name: 'let the book forget the floor, then destroy', run: ['terraform state rm reach_bridge.gallery', 'terraform destroy -auto-approve'] },
      ],
      mistakes: [
        { name: 'destroy everything, floor included', run: ['terraform destroy', '>yes'], expect: /4 destroyed/ },
        { name: 'reading the plan and saying no', run: ['terraform destroy', '>no'], expect: /cancelled/ },
        { name: 'only the crown', files: works(floor, full[0], full[1]), run: [APPLY], expect: /1 destroyed/ },
        { name: 'pull the footing out of the page', files: works(floor, full[1], full[2]), run: ['terraform plan'], expect: /undeclared resource/ },
      ],
    },
  ],
}
