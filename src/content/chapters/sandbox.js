// Engine test level. It exercises every mechanic once and doubles as the reference for the level schema.
import { APPLY, needs, REACH } from '../configs/common.js'
import { lit, spans } from '../configs/geometry.js'

const page = `# What should stand at the outpost.
${needs(REACH)}
resource "reach_bridge" "gorge" {
  site   = "gorge"
  length = 4
}
`
const nib = (text, mood) => ({ who: 'nib', text, mood })
const sorrel = (text, mood) => ({ who: 'sorrel', text, mood })

export default {
  id: 'sandbox', kicker: 'Test ground', title: 'The Proving Terrace', subtitle: 'Everything here is safe to break.', open: true, hidden: true, practice: true, palette: ['#1b2433', '#3d4f66', '#e8a23d'],
  theme: 'outpost', size: { w: 126, h: 30 }, spawn: { x: 6, y: 20 },
  config: {
    sites: [{ name: 'gorge', kind: 'gorge', span: 12 }, { name: 'way-lamp', kind: 'hook', span: 6 }],
    seeds(cloud) { cloud.seed('reach_store', { timber: 20, oil: 10 }, 'store') },
    workspaces: { outpost: { files: { 'main.tf': page } } },
    fragments: { lamp: 'resource "reach_lamp" "way" {\n  site       = "way-lamp"\n  brightness = 2\n}\n' },
    puzzles: [
      { id: 'gorge', ws: 'outpost', goal: s => spans(s.cloud, 'gorge', 12), solutions: [{ run: ['terraform init', APPLY] }], mistakes: [] },
      { id: 'lamp', ws: 'outpost', optional: true, goal: s => lit(s.cloud, 'way-lamp', 6), solutions: [], mistakes: [] },
    ],
    events: { storm(s) { const b = s.cloud.find('reach_bridge'); if (b) s.cloud.mutate(b.id, { length: 7 }) } },
  },
  workspaces: { outpost: { label: 'outpost', open: 'main.tf', frame: [24, 11, 22, 11] } },

  // Geometry, in tiles: [x, y, w, h, options]
  solids: [
    [0, 20, 30, 10], [0, 11, 1, 9], [42, 20, 21, 10], [56, 14, 5, 1], [63, 12, 12, 18], [75, 18, 7, 12], [82, 12, 6, 18], [95, 12, 31, 18],
    [16, 18.5, 2, 1.5], [18, 17, 3, 3], [105, 9, 8, 0.6, { style: 'wood' }], [44, 26, 3, 1, { style: 'wood' }],
  ],
  oneWays: [[13, 16.5, 3], [8.4, 17, 3.2], [68, 9, 4], [99, 9.5, 3]],
  ladders: [[62, 12, 8], [112.4, 9, 3]],
  waters: [[75, 13, 7, 5]],
  winds: [{ x: 88, y: 4, w: 7, h: 26, vy: -1700 }],
  moss: [[52, 18, 2, 1], [54, 16, 2, 1]],
  decor: [
    ['room', 1, 13, { w: 12, h: 7 }], ['roof', 1, 13, { w: 12, h: 2.6 }],
    ['window', 9.8, 16.2], ['cot', 4, 20], ['desk', 10.6, 20], ['mug', 10, 19.16], ['mug', 10.8, 19.16, { color: '#7d93a8', furred: true }], ['calendar', 7.4, 17.4], ['shelf', 4.2, 16.4, { w: 2.4 }], ['stove', 12.2, 20, { pipe: 6.6 }], ['lantern', 6.4, 13.3, { len: 0.9, r: 6.5 }],
    ['lamppost', 14.6, 20, { lit: true }], ['grass', 15.6, 20], ['crate', 16.6, 18.5], ['barrel', 19.6, 17], ['fence', 24.4, 20, { w: 3 }], ['sign', 27.4, 20, { text: 'GORGE', w: 2 }], ['rock', 21.5, 20, { s: 0.5 }], ['grass', 26, 20], ['deadtree', 25.4, 20, { s: 1.4 }],
    ['socket', 29.2, 20], ['socket', 42.8, 20, { flip: true }], ['cable', 14.8, 17.1, { x2: 29, y2: 18, sag: 1.6 }],
    ['grass', 44.2, 20], ['rock', 47.6, 20, { s: 0.55 }], ['bench', 45.2, 20], ['deadtree', 48.6, 20, { s: 1.15 }], ['grass', 58.4, 20], ['mushrooms', 60, 20], ['text', 58.4, 13.4, { text: 'hand over hand', size: 12 }],
    ['column', 65, 12, { h: 4 }], ['banner', 66, 8.2, { h: 2.6 }], ['column', 73.6, 12, { h: 4 }], ['gear', 70, 6.4, { r: 0.9, speed: 0.5 }], ['pipe', 75, 19.2, { x2: 82, y2: 19.2 }],
    ['chain', 97, 4, { len: 2.4 }], ['machine', 117, 12], ['gauge', 115, 10.4], ['stove', 119.4, 12, { pipe: 3 }], ['candles', 109, 9], ['bookcase', 107, 9, { h: 3.6 }], ['window', 122, 9], ['poster', 111, 9, { }],
  ],
  // Where Terraform-managed objects appear: resource type + site.
  sockets: [
    { id: 'gorge', type: 'reach_bridge', site: 'gorge', x: 30, y: 20 },
    { id: 'lamp', type: 'reach_lamp', site: 'way-lamp', x: 50, y: 20, h: 100 },
  ],
  entities: [
    { id: 'desk', type: 'inspect', x: 10.6, y: 20, label: 'Look at the mugs', say: 'sb.mugs', eye: 34 },
    { id: 'dock', type: 'terminal', x: 22.8, y: 20, ws: 'outpost' },
    { id: 'start', type: 'checkpoint', x: 24.4, y: 20 }, { id: 'far', type: 'checkpoint', x: 43.6, y: 20 }, { id: 'top', type: 'checkpoint', x: 64, y: 12 }, { id: 'east', type: 'checkpoint', x: 96.4, y: 12 },
    { id: 'gorge-edge', type: 'zone', x: 27, y: 15, w: 3, h: 5 },
    { id: 'sorrel', type: 'npc', who: 'sorrel', x: 46.4, y: 20, talk: [{ if: 'metSorrel', say: 'sb.sorrel.again' }, { say: 'sb.sorrel', flag: 'metSorrel' }] },
    { id: 'lamp-page', type: 'pickup', x: 53.6, y: 20, fragment: 'lamp' },
    { id: 'note', type: 'pickup', x: 58.6, y: 14, lore: 'label' },
    { id: 'raft', type: 'platform', path: [[69, 8], [76, 6], [82, 8]], w: 3, speed: 90 },
    { id: 'spring', type: 'bounce', x: 85, y: 12, tiles: 6 },
    { id: 'line', type: 'belt', x: 100, y: 11.5, w: 5, speed: 90 },
    { id: 'vent', type: 'hazard', x: 114, y: 10, w: 1, h: 2, period: 3, duty: 0.35 },
    { id: 'lever', type: 'lever', x: 116, y: 12, flag: 'gateOpen' },
    { id: 'gate', type: 'door', x: 121, y: 12, h: 3, open: 'gateOpen' },
    { id: 'out', type: 'exit', x: 124, y: 8, w: 1.4, h: 4 },
  ],
  fragments: { lamp: { title: 'A page about a lamp', note: 'Torn at the edges. The figure at the end looks small.' } },
  lore: { label: { title: 'Label in the coat', text: 'PROPERTY OF THE CARETAKER. Under it, in newer thread: *whoever that is by now.*' } },
  quests: { start: { text: 'Cross the gorge' }, lamp: { text: 'Light the way to the loft' }, on: { text: 'Go east' } },
  dialogue: {
    'sb.wake': [nib("You're up. Good. That's good. You're very... up.", 'happy'), nib("Don't talk if you don't want to. I'll cover for us both.")],
    'sb.mugs': [nib('Two mugs. One of them has grown a coat.', 'wonder'), nib("The other one's never been used.", 'worried')],
    'sb.gorge': [nib("There was a bridge here. There's still a *page* about a bridge.", 'sad')],
    'sb.short': [nib("A very fine half of a bridge. The page doesn't mind being changed.")],
    'sb.bridge': [nib('Eleven years I\'ve looked at that gap.', 'wonder'), nib("I'm fine. It's condensation.", 'sad')],
    'sb.sorrel': [sorrel("That's the Caretaker's coat."), sorrel('Only ever saw it on the ridge, mind. Never the face.'), nib('Lots of people have coats!', 'alert')],
    'sb.sorrel.again': [sorrel("Trees don't lie. They do mumble.")],
  },
  triggers: [
    { on: 'start', do: [{ quest: 'start' }, { wait: 0.8, blocks: true }, { nib: { mood: 'happy' } }, { say: 'sb.wake' }] },
    { on: 'enter:gorge-edge', if: ({ solved }) => !solved.has('gorge'), do: [{ camera: { to: [36, 18], w: 24 }, time: 1.6 }, { bark: 'sb.gorge' }] },
    { on: 'ok:init', do: [{ journal: 'init' }] }, { on: 'ok:plan', do: [{ journal: 'plan' }] },
    { on: 'create:reach_bridge@gorge', if: ({ cloud }) => cloud.find('reach_bridge')?.attrs.length < 12, do: [{ bark: 'sb.short' }] },
  ],
  puzzles: [
    { id: 'gorge', do: [{ achievement: 'first_light' }, { journal: ['apply', 'resources'] }, { bark: 'sb.bridge' }, { quest: 'lamp' }] },
    { id: 'lamp', do: [{ quest: 'on' }] },
  ],
  hints: [
    { id: 'gorge', when: ({ solved }) => !solved.has('gorge'), tiers: ['The ghost stops before the far ledge does.', 'The page says how long. The gorge has its own opinion.', "Count the ledge posts, then look at the number inside the bridge's braces."] },
    { id: 'lamp', when: ({ solved }) => !solved.has('lamp'), tiers: ['The moss only holds where the light reaches.', 'A brighter lamp reaches further.', 'Six would do it.'] },
  ],
  report: { text: 'Nothing fell. Nothing that was meant to stand, anyway.', concepts: ['init', 'plan', 'apply', 'resources'] },
}
