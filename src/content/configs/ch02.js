// Provider's Forest: providers, validate, data sources.
import { APPLY, INIT, needs, REACH, SIGNAL } from './common.js'
import { at, BOUNCE, offBy, spans } from './geometry.js'

const mast = (name, site, tone) => `
resource "signal_mast" "${name}" {
  site = "${site}"
  tone = ${tone}
}
`
const root = (tone = '"low"') => mast('root', 'root-mast', tone)
const canopy = tone => mast('canopy', 'canopy-mast', tone)
const bough = n => `
resource "reach_bridge" "bough" {
  site   = "bough"
  length = ${n}
}
`
const relay = (bearing, power) => `
resource "signal_relay" "crown" {
  site    = "crown"
  bearing = ${bearing}
  power   = ${power}
}
`
const beacon = region => `
data "signal_beacon" "far" {
  region = "${region}"
}
`
const site = `
data "reach_site" "bough" {
  name = "bough"
}
`
const both = needs(REACH, SIGNAL)
const page = (top, ...parts) => ({ 'main.tf': `# The canopy walk.\n\n${top}${parts.join('')}` })
const walked = (...rest) => page(both, root(), canopy('"high"'), bough(13), ...rest)
const bounce = (s, where) => BOUNCE[at(s.cloud, 'signal_mast', where)?.tone] ?? 0

export default {
  sites: [
    { name: 'root-mast', kind: 'mast' }, { name: 'canopy-mast', kind: 'mast', elevation: 9 },
    { name: 'bough', kind: 'gorge', span: 13, elevation: 18 }, { name: 'crown', kind: 'dish', elevation: 27 },
  ],
  seeds(cloud) {
    cloud.seed('reach_store', { timber: 14, oil: 0 }, 'store-forest')
    cloud.seed('signal_beacon', { region: 'east-fog', bearing: 74, distance: 7, last_lit: 'last night', managed_by: '' }, 'bcn-east-fog')
    cloud.seed('signal_beacon', { region: 'north-ridge', bearing: 338, distance: 3, last_lit: 'year 61', managed_by: 'core' }, 'bcn-north-ridge')
  },
  workspaces: { canopy: { files: page(needs(REACH), root()) } },
  fragments: { mast: canopy('signal_mast.roots.tone').trimStart(), maker: SIGNAL, relay: relay(0, 1).trimStart(), beacon: beacon('north-ridge').trimStart(), survey: site.trimStart() },
  puzzles: [
    {
      id: 'maker', ws: 'canopy', goal: s => bounce(s, 'root-mast') >= 4,
      solutions: [
        { name: 'require vane/signal', files: page(both, root()), run: [INIT, APPLY] },
        { name: 'in a file of its own, any version', files: { 'versions.tf': 'terraform {\n  required_providers {\n    signal = {\n      source = "vane/signal"\n    }\n    reach = {\n      source = "farrow/reach"\n    }\n  }\n}\n', ...page('', root('"high"')) }, run: [INIT, APPLY] },
      ],
      mistakes: [
        { name: 'init with the maker unnamed', run: [INIT], expect: /hashicorp\/signal/ },
        { name: 'asking the bridge-maker', files: page(needs(REACH, SIGNAL.replace('vane/signal', 'farrow/signal')), root()), run: [INIT], expect: /farrow\/signal/ },
        { name: 'a version nobody released', files: page(needs(REACH, SIGNAL.replace('~> 1.2', '~> 9.0')), root()), run: [INIT], expect: /no available releases match/ },
        { name: 'named, but not fetched', files: page(both, root()), run: ['terraform plan'], expect: /terraform init/ },
      ],
    },
    {
      id: 'canopy', ws: 'canopy', goal: s => bounce(s, 'canopy-mast') >= 9,
      solutions: [
        { name: 'state the tone outright', files: page(both, root(), canopy('"high"')), run: [APPLY] },
        { name: 'mend the reference and raise the root', files: page(both, root('"high"'), canopy('signal_mast.root.tone')), run: [APPLY] },
      ],
      mistakes: [
        { name: 'fragment as found', files: page(both, root(), canopy('signal_mast.roots.tone')), run: ['terraform validate'], expect: /Reference to undeclared resource/ },
        { name: 'reference mended, still low', files: page(both, root(), canopy('signal_mast.root.tone')), run: [APPLY], expect: /1 added/ },
        { name: 'a tone the maker does not know', files: page(both, root(), canopy('"loud"')), run: ['terraform validate'], expect: /one of \["low" "mid" "high"\]/ },
      ],
    },
    {
      id: 'bough', ws: 'canopy', goal: s => spans(s.cloud, 'bough', 13),
      solutions: [
        { name: 'ask the surveyor: data.reach_site', files: page(both, root(), canopy('"high"'), site, bough('data.reach_site.bough.span')), run: [APPLY] },
        { name: 'pace it out along the ghost', files: walked(), run: [APPLY] },
        { name: 'all the timber in the forest', files: page(both, root(), canopy('"high"'), bough(14)), run: [APPLY] },
      ],
      mistakes: [
        { name: 'a guess into the fog', files: page(both, root(), canopy('"high"'), bough(6)), run: [APPLY], expect: /1 added/ },
        { name: 'looking up a place that is not there', files: page(both, root(), canopy('"high"'), site.replace('name = "bough"', 'name = "bow"'), bough('data.reach_site.bough.span')), run: ['terraform plan'], expect: /no site matches/ },
        { name: 'forgetting data. in the reference', files: page(both, root(), canopy('"high"'), site, bough('reach_site.bough.span')), run: ['terraform validate'], expect: /undeclared resource/ },
      ],
    },
    {
      id: 'relay', ws: 'canopy',
      goal: s => { const r = at(s.cloud, 'signal_relay', 'crown'); const b = s.cloud.get('bcn-east-fog').attrs; return !!r && offBy(r.bearing, b.bearing) <= 2 && r.power >= b.distance },
      solutions: [
        { name: 'aim by what the beacon answers', files: walked(beacon('east-fog'), relay('data.signal_beacon.far.bearing', 'data.signal_beacon.far.distance')), run: [APPLY] },
        { name: 'ask first, then write the numbers down', files: walked(relay(74, 9)), run: [APPLY] },
        { name: 'sweep by eye: within two degrees', files: walked(relay(76, 8)), run: [APPLY] },
      ],
      mistakes: [
        { name: 'building the beacon', files: walked(beacon('east-fog').replace('data ', 'resource '), relay(74, 7)), run: ['terraform validate'], expect: /signal_beacon/ },
        { name: 'the ridge beacon', files: walked(beacon('north-ridge'), relay('data.signal_beacon.far.bearing', 9)), run: [APPLY], expect: /1 added/ },
        { name: 'due east, as the card says', files: walked(relay(90, 9)), run: [APPLY], expect: /1 added/ },
        { name: 'aimed, but too weak to arrive', files: walked(beacon('east-fog'), relay('data.signal_beacon.far.bearing', 1)), run: [APPLY], expect: /1 added/ },
        { name: 'a region with no beacon', files: walked(beacon('east'), relay('data.signal_beacon.far.bearing', 7)), run: ['terraform plan'], expect: /no beacon matches "east"/ },
      ],
    },
  ],
}
