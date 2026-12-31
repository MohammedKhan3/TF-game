// Statekeeper's Library: state, drift, remote state, locking.
import { APPLY, INIT, needs, past, REACH } from './common.js'
import { at, lit, settled, spans } from './geometry.js'
import { Workspace } from '../../tf/index.js'

const stair = rise => `
resource "reach_stair" "reading" {
  site = "reading-room"
  rise = ${rise}
}
`
const room = (rise, more = '') => ({ 'main.tf': `# The reading room. Quietly.\n\n${needs(REACH)}${stair(rise)}${more}` })
const BACKEND = `terraform {
  backend "s3" {
    bucket       = "archive"
    key          = "reach/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }
}
`
export const LOCK_ID = '7c1e2208-449a-0231-0240-61a4b1c2d3e4'
const archive = (volumes, length = 11) => `# The stacks. Shared: one writer at a time.

${needs(REACH)}
resource "reach_bridge" "stacks" {
  site   = "stacks"
  length = ${length}
}

resource "reach_lamp" "shelf" {
  for_each = toset([${volumes.map(v => `"${v}"`).join(', ')}])

  site       = "volume-\${each.key}"
  brightness = 4
}
`
const stacks = (...a) => ({ 'main.tf': archive(...a) })
const OLD = ['2206', '2207']
const KEY = 's3://archive/reach/terraform.tfstate'
export const lockOf = s => s.backends.get(KEY)?.lock ?? null
/** The Correction: applies whatever the reading-room page says. The gate at the top of the stair rings for it. */
export const correction = s => s.ws.reading.run(APPLY)

export default {
  sites: [
    { name: 'reading-room', kind: 'stair', span: 7 }, { name: 'stacks', kind: 'gorge', span: 11, elevation: 12 },
    ...['2206', '2207', '2208', '2209'].map((v, i) => ({ name: `volume-${v}`, kind: 'hook', span: 4, elevation: 14 + 2 * i })),
  ],
  workspaces: { reading: { files: room(4) }, archive: { files: { ...stacks(OLD), 'backend.tf': BACKEND } } },
  history(s) {
    past(s.ws.reading, INIT, APPLY)
    s.cloud.mutate(at(s.cloud, 'reach_stair', 'reading-room').id, { rise: 7 }) // propped up with books, by hand
    const hers = new Workspace({ files: { ...s.ws.archive.files }, who: 'ottoline@archive', registry: s.registryOf('archive'), cloud: s.cloud, backends: s.backends })
    past(hers, INIT, APPLY)
    s.cloud.mutate(at(s.cloud, 'reach_bridge', 'stacks').id, { length: 3 }) // planks borrowed for firewood
    s.backends.get(KEY).lock = { ID: LOCK_ID, Path: 'archive/reach/terraform.tfstate', Operation: 'OperationTypeApply', Who: 'ottoline@archive', Version: '1.17.3', Created: '0061-10-04 07:12:00.000000000 +0000 UTC', Info: 'I am thinking.' }
  },
  events: {
    /** Ottoline types "no". Fired by the level when the `stair` goal holds and the player speaks to her. */
    ottolineAnswers(s) { s.backends.get(KEY).lock = null },
    correction,
  },
  fragments: { moved: 'moved {\n  from = \n  to   = \n}\n' },
  puzzles: [
    {
      id: 'stair', ws: 'reading',
      // The climb needs rise 6 to 8, and it must survive the Correction.
      goal: s => { const r = at(s.cloud, 'reach_stair', 'reading-room')?.rise ?? 0; return r >= 6 && r <= 8 && settled(s, 'reading') },
      solutions: [
        { name: 'make the page say what is so', files: room(7), run: ['terraform plan -refresh-only', APPLY] },
        { name: 'ask for a stair you like better', files: room(8), run: [APPLY] },
        { name: 'stop correcting the rise', files: { 'main.tf': room(4)['main.tf'].replace('rise = 4\n', 'rise = 4\n\n  lifecycle {\n    ignore_changes = [rise]\n  }\n') }, run: ['terraform apply -refresh-only -auto-approve'] },
      ],
      mistakes: [
        { name: 'let the page win', run: [APPLY], expect: /1 changed/ },
        { name: 'only update the book', run: ['terraform apply -refresh-only -auto-approve', 'terraform plan'], expect: /7 -> 4/ },
        { name: 'forget the stair, then build one', run: ['terraform state rm reach_stair.reading', APPLY], expect: /SiteOccupied/,
          recover: { files: room(7), run: ['terraform import reach_stair.reading $STAIR'] } },
      ],
    },
    {
      id: 'stacks', ws: 'archive', goal: s => spans(s.cloud, 'stacks', 11) && !lockOf(s),
      solutions: [
        { name: 'let Ottoline finish, then restore', before: s => { s.backends.get(KEY).lock = null }, files: stacks(OLD), run: [INIT, 'terraform plan', APPLY] },
        { name: 'force-unlock with the ID from the lock', run: [INIT, 'terraform plan', `terraform force-unlock ${LOCK_ID}`, '>yes', APPLY], refused: 1 },
      ],
      mistakes: [
        { name: 'plan while she holds the pen', run: [INIT, 'terraform plan'], expect: /Who:\s+ottoline@archive/ },
        { name: 'force with a wrong ID', run: [INIT, 'terraform force-unlock -force 2208'], expect: /does not match/ },
        { name: 'write around the lock', run: [INIT, 'terraform apply -auto-approve -lock=false'], expect: /1 changed/ },
        { name: 'accept the short bridge', files: stacks(OLD, 3), run: [INIT, 'terraform plan -lock=false'], expect: /No changes/ },
      ],
    },
    {
      id: 'volume', ws: 'archive', goal: s => lit(s.cloud, 'volume-2209', 4) && lit(s.cloud, 'volume-2207', 4) && lit(s.cloud, 'volume-2206', 4),
      solutions: [
        { name: 'add one key', files: stacks([...OLD, '2209']), run: [APPLY] },
        { name: 'light the whole shelf, gap and all', files: stacks([...OLD, '2208', '2209']), run: [APPLY] },
      ],
      mistakes: [
        { name: 'swap a key', files: stacks(['2206', '2209']), run: ['terraform plan'], expect: /1 to add, 0 to change, 1 to destroy/ },
        { name: 'forget the quotes', files: { 'main.tf': archive([...OLD, '2209']).replace('"2209"', '2209x') }, run: [APPLY], expect: /Error/ },
      ],
    },
    {
      id: 'gap', optional: true, ws: 'archive', goal: s => lit(s.cloud, 'volume-2208', 4),
      solutions: [
        { name: 'light the empty slot', files: stacks([...OLD, '2208', '2209']), run: [APPLY] },
        { name: 'a lamp of its own', files: { 'gap.tf': 'resource "reach_lamp" "gap" {\n  site       = "volume-2208"\n  brightness = 4\n}\n' }, run: [APPLY] },
      ],
      mistakes: [],
    },
  ],
}
