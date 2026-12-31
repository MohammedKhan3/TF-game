// Chapter 8: the Core. Drama and dressing (GAME_DESIGN.md 3.8, STORY_BIBLE.md 5). Geometry: configs/layouts.js. Truth: configs/ch08.js.
// A ring of dark sockets, an almost empty page, and one question nobody had asked. Each sector comes back in the light of the chapter
// that taught it. The last plan is read by everyone before anyone says yes.
import { at } from '../configs/geometry.js'
import { TOWN, ending, sectors } from '../configs/ch08.js'
import { layouts } from '../configs/layouts.js'
import { chapters } from '../configs/index.js'
import { defineEvidence } from '../evidence.js'
import { ROOMS } from '../achievements.js'
import { compile } from '../../world/compile.js'
import { BEHIND, TOWN_AT } from '../../world/art/ch08.js'
import { EPILOGUE, FINALE, THREE, WINDOW, standing } from '../../world/art/ending.js'
import '../../world/toys/core.js'

const line = who => (text, mood) => ({ who, text, mood })
const [nib, thole, ottoline, rusk, sorrel, idony, tamsin, wenna, joss, child] = ['nib', 'thole', 'ottoline', 'rusk', 'sorrel', 'idony', 'tamsin', 'wenna', 'joss', 'child'].map(line)
const has = (g, ...f) => f.every(x => g.flags.has(x))
const told = (g, re) => !!g.last && !g.last.ok && [...g.last.summaries, ...g.last.details].some(s => re.test(s))
const then = f => (c, g) => { const s = g.director.scripts[0]; s.actions.splice(s.i, 0, ...f(c, g)) }
const close = (c, g) => g.closeSlate()
const save = (c, g) => g.save()

const VIEW = { water: [0, 67, 23, 13], spires: [20, 66, 32, 17], lamps: [47, 47, 23, 22], gate: [42, 43, 20, 12], crossing: [50, 41, 26, 15], town: [73, 41, 19, 12] }
/** Keeps the picture where it is while people talk. */
const held = (x, y, w, h, time, zoom) => ({ camera: { x, y, w, h, zoom }, time, hold: true })
const hold = (...a) => then(() => [held(...a)])
const release = (c, g) => { g.cameraFrame = null }
const cam = (k, time) => { const [x, y, w, h] = VIEW[k]; return { camera: { x, y, w, h }, time } }

// ---------------------------------------------------------------- the question
const ARRIVE = [['flag', 'ch8.in'], ['wait', 0.5], ['nib', { look: [25, 76] }], ['say', 'ch8.rusk.arrive'], ['nib', { look: null }]]
const MEET = [['flag', 'ch8.in'], ['flag', 'ch8.met'], ['quest', null], then(() => [{ camera: { x: 35, y: 71.6, w: 22, h: 12.4 }, time: 1.6, hold: true }]), ['say', 'ch8.thole.prompt'], ['say', 'ch8.ottoline.sum'], ['say', 'ch8.thole.wait'], (c, g) => { g.cameraFrame = null }, ['bark', 'ch8.nib.ours'], ['quest', 'He is about to say yes.']]
const BRIEF = [{ flag: 'ch8.in' }, { flag: 'ch8.met' }, { camera: { x: 34, y: 72.4, w: 22, h: 12.4 }, time: 1.6 }, { say: 'ch8.thole.prompt' }, { say: 'ch8.ottoline.sum' }]
/** Papers from every earlier chapter, laid out beside the empty page. */
const PAPERS = [['ch01', 'lamp', 'A page about a lamp'], ['ch04', 'each', 'A list of names, and room for more'], ['ch02', 'relay', 'A page about a relay'], ['ch02', 'survey', 'How to ask the ground'], ['ch06', 'depends', 'A strip of cable-tape'], ['ch07', 'call', 'A requisition slip'], ['ch03', 'output', 'What to carve on the door'], ['ch05', 'moved', 'A change-of-address slip'], ['ch08', 'water', 'A page about a wall'], ['ch08', 'spires', 'The drawing, asked by name'], ['ch08', 'import', 'How to write somebody in'], ['ch08', 'town', 'How to ask after a town']]
function papers(c, g) { for (const [ch, id, title] of PAPERS) if (!g.found.some(f => f.id === id)) { const code = chapters[ch].fragments?.[id]; if (code !== undefined) g.found.push({ id, title, note: undefined, code }) } }

// ---------------------------------------------------------------- the ring
const LIT = { water: ['ch8.thole.water_ok'], spires: ['ch8.companion.spires_ok'], lamps: ['ch8.rusk.names', 'ch8.thole.hook'], gate: ['ch8.ottoline.gate_ok'], crossing: ['ch8.sorrel.crossing_ok'] }
/** Whoever a sector belongs to says one thing the first time it lights. */
const lights = then((c, g) => {
  if (!c.flags['ch8.no'] || g.director.solved.has('ring')) return []
  const now = Object.keys(LIT).filter(k => !c.flags[`lit:${k}`] && sectors[k](c.session))
  return now.flatMap(k => [{ flag: `lit:${k}` }, { sound: 'warm' }, ...LIT[k].slice(0, now.length > 2 ? 1 : 2).map(id => ({ bark: id, keep: true, about: 'lit' }))])
})
const sweep = then((c, g) => { const left = Object.keys(LIT).filter(k => !c.flags[`lit:${k}`]); void g; return left.flatMap(k => [{ flag: `lit:${k}` }, { sound: 'warm' }, { ...cam(k, 1.8), hold: true }, { say: LIT[k][0] }]) })
/** Nobody in Small Hours is ever lost to a mistake: whatever a page did to the town, they put it right by hand. */
function neighbours(c, g) {
  const { cloud } = c.session; const mine = new Set((c.session.ws.core.state?.resources ?? []).flatMap(r => r.instances.map(i => i.attributes.id)))
  let empty = 0; let mended = 0
  for (const o of cloud.list('reach_settlement')) if (o.id !== TOWN && !mine.has(o.id)) { cloud.remove(o.id); empty++ }
  const town = cloud.get(TOWN)
  if (!town) { cloud.seed('reach_settlement', { name: 'Small Hours', site: 'small-hours', households: 37, bearing: 74 }, TOWN); mended++ } else if (town.attrs.households !== 37 || town.attrs.name !== 'Small Hours') { cloud.mutate(TOWN, { households: 37, name: 'Small Hours' }); mended++ }
  if (empty || mended) { g.world.reconcile(() => {}); g.director.speak(empty ? 'ch8.nib.carted' : 'ch8.nib.byhand', { keep: true }) }
}
/** What would stand if the question on the slate were answered yes? Tried out on a copy of the world, never on the world. */
function foresee(g) {
  const s = g.session; const w = s.ws.core
  try {
    const cloud = s.cloud.constructor.restore(s.cloud.serialize()); const backends = new Map([...s.backends].map(([k, b]) => [k, b.constructor.restore(b.serialize())]))
    const copy = w.constructor.restore(w.serialize(), { registry: s.registryOf('core'), cloud, backends })
    copy.run(`${g.ui.slate.asked ?? 'terraform apply'} -auto-approve -lock=false`)
    const t = Object.assign(Object.create(Object.getPrototypeOf(s)), s, { cloud, backends, ws: { ...s.ws, core: copy } })
    return Object.values(sectors).every(f => f(t)) ? ending(t) : null
  } catch { return null }
}
const reds = plan => (plan?.actions ?? []).some(a => a.action === 'delete' || a.action === 'replace')
/** One line each, with the part of the hologram it is about. */
const readers = (how, red) => [['ch8.review.ottoline', 'water'], ['ch8.review.rusk', 'lamps'], ['ch8.review.sorrel', 'crossing'], [`ch8.review.${how}`, 'town'], [red ? 'ch8.review.red' : 'ch8.review.thole', 'gate']]
function review(c, g) {
  const how = foresee(g); if (!how) return
  const d = g.director; const red = reds(g.asked)
  // The choice is put to the player before the word that makes it, never after.
  const list = [['ch8.thole.review', 'gate'], ...readers(how, red), ...(c.flags['ch8.chose'] ? [] : [['ch8.companion.choice', 'town']])]
  const free = () => { g.holding = null; g.cameraFrame = null; g.world.reading = false }
  const script = { actions: [...list.flatMap(([id, k]) => [(q, h) => h.director.speak(id, { replace: true, keep: true }), cam(k, 1.2 + [].concat(d.lines[id]).reduce((n, l) => n + 1.5 + l.text.length * 0.055, 0))]), free, { flag: 'ch8.read' }, { flag: 'ch8.chose' }, { bark: 'ch8.companion.yes', keep: true }], i: 0, busy: null }
  d.scripts.push(script); g.world.reading = true
  // Answering before they have finished only hurries them along: the question waits until everybody has read.
  g.holding = () => { if (g.director !== d || !d.scripts.includes(script)) { g.holding = null; g.world.reading = false; return } script.busy = null; g.cameraFrame = null }
}
const plainly = then((c, g) => (c.flags['ch8.read'] ? [] : [{ flag: 'ch8.read' }, ...readers(ending(c.session) ?? 'data', false).flatMap(([id, k]) => [{ ...cam(k, 1), hold: true }, { say: id }])]))
/** What the player's own page did about the town, for the board in the square: the plan that wrote it in, or the question that found it. */
function witness(c, g) {
  const a = g.lastRun?.steps && (g.lastRun.plan?.actions ?? []).find(q => q.importing === TOWN)
  if (a) g.stats.adopted = { address: a.address, change: a.action !== 'no-op' }
}
function decide(c, g) {
  const how = g.stats.ending = ending(c.session) ?? g.stats.ending ?? 'data'; witness(c, g)
  const row = (c.session.ws.core.state?.resources ?? []).find(r => r.type === 'reach_settlement' && r.mode === (how === 'import' ? 'managed' : 'data') && r.instances.some(i => i.attributes.id === TOWN))
  if (!row) return
  const adopted = how === 'import' && g.stats.adopted
  g.stats.town = { type: row.type, name: row.name, households: row.instances.find(i => i.attributes.id === TOWN).attributes.households, adopted: !!adopted, change: !!adopted && adopted.change }
}
const epilogue = then((c, g) => { decide(c, g); return [{ cinematic: g.stats.ending }] })
const calm = g => g.last?.ok && /^terraform\s+plan/.test(g.last.cmd) && !!g.last.plan && g.last.plan.actions.every(a => a.action === 'no-op')
const over = g => has(g, 'ch8.over')

// ---------------------------------------------------------------- the beacon: the one thing in the town that is the player's to do
const hush = (c, g) => g.audio.setMood(null)
/** Down it comes, burnt low, on the child's night. */
const LOW = [['flag', 'ch8.low'], ['quest', null], ['sfx', 'chain'], hold(76, 39.6, 17, 13, 2.6, 1.5), hold(78.6, 45, 11.5, 8.4, 1.1, 2.2), ['say', 'ch8.child.oil'], ['flag', 'ch8.offered'], release, ['quest', 'Fill the lamp.']]
const FILL = [{ flag: 'ch8.filled' }, { quest: null }, { sound: 'pour' }, { nib: { mood: 'wonder' } }, { wait: 1.9, blocks: true }, { quest: 'Light it.' }]
/** Nobody says anything from the match until the light has reached the bed by the window. The music stops too. */
const KINDLE = [
  { quest: null }, hush, { flag: 'ch8.kindled' }, { sound: 'lamp' }, held(80.5, 43.4, 11.5, 8.4, 1.6, 2.2), { sound: 'chain' }, held(74.5, 37.6, 17.5, 14, 3, 1.5), { sound: 'warm' }, held(37, 33.6, 55, 31, 5.4),
  { cinematic: 'window' }, held(78.6, 45, 11.5, 8.4, 1.2, 2.2), { say: 'ch8.child.lit' }, { wait: 0.8, blocks: true }, { mood: { density: 0.14, bright: 0.6, tempo: 46 } }, { flag: 'ch8.lit' }, save, (c, g) => g.director.emit('enter:end'),
]

const PLATES = [['weir', 'the lake stands at 12', 17.3, 80, 142, { up: 70 }], ['trunk', 'drinks from the weir', 10.4, 81.6, 134, { bare: true }], ['core-dish', 'turns to a bearing', 37.4, 51, 132], ['ring-gate', 'shut until the main runs', 48.5, 51, 150], ['fog-crossing', 'ask the ground how far', 55.3, 51, 146, { up: 128 }]]
const chapter = {
  id: 'ch08', title: 'Final Infrastructure Core', subtitle: 'Read by:', year: '72',
  look: {
    palette: ['#101c33', '#6f8dba', '#ffcf7a', '#9ff5ea'], theme: 'core', terrain: 'plate', darkness: 0.52,
    props: [
      ...PLATES.map(([text, note, x, y, wide, o]) => ['k-plate', x, y, { text, note, wide, ...o }]),
      ['k-stump', 25, 78, { wide: 6 }], ['k-stump', 37, 76, { wide: 6 }], ['k-stump', 49, 77, { wide: 6 }],
      ['k-throne', 44.9, 80], ['k-lectern', 41, 80, { what: 'book', when: 'ch8.no' }], ['k-lectern', 31.5, 80, { what: 'letter', when: 'ch8.no' }],
      ['k-founders', 15.5, 64], ['k-board', 74.5, 51],
    ],
  },
  wear: { coat: 'ch8.dressed', slate: 'ch8.dressed' },
  music: { mode: 'dorian', root: 'D', bpm: 52, bed: 'room', voices: ['bell'] },
  zones: [
    { id: 'floor', rect: [16, 73, 56, 7.4], name: 'The Core', ambience: 'indoor', floor: 'metal' }, { id: 'decks', rect: [20, 64, 34, 9], name: 'The spires', ambience: 'indoor', floor: 'stone' },
    { id: 'names', rect: [54, 52, 9, 18], name: 'The names', ambience: 'indoor', floor: 'metal' }, { id: 'ring', rect: [28, 44, 28, 7.4], name: 'The top of the ring', ambience: 'indoor', floor: 'metal' },
    { id: 'founders', rect: [12, 60, 8, 4.4], name: 'The first room', ambience: 'indoor', zoom: 1.3 }, { id: 'home', rect: [72, 40, 20, 11.4], name: 'Small Hours', floor: 'stone' },
  ],
  posts: { 'core-post': { ws: 'core' } },
  pages: { core: { label: 'core', chips: ['init', 'plan', 'apply', 'validate', 'state list', 'output'] }, record: { label: 'record', chips: [], hidden: true, locked: 'never' } },
  bind: {
    weir: { entity: 'weir', core: true }, trunk: { entity: 'main', x2: 12.8 }, 'north-spire': { entity: 'tower', citadel: true }, 'east-spire': { entity: 'tower', citadel: true }, 'south-spire': { entity: 'tower', citadel: true },
    bettany: { entity: 'lamp' }, casimir: { entity: 'lamp' }, idony: { entity: 'lamp' }, ottoline: { entity: 'lamp' }, sorrel: { entity: 'lamp' }, tamsin: { entity: 'lamp' },
    'core-dish': { entity: 'relay' }, 'ring-gate': { entity: 'gate' }, 'fog-crossing': { entity: 'bridge' },
  },
  entities: [
    { id: 'heart', type: 'heart', x: 0, y: 0, w: 1, h: 1, path: [[0, 0]] }, { id: 'cables', type: 'trunk-cables', x: 30, y: 62, w: 1, h: 1, path: [[0, 0]] }, { id: 'lake', type: 'great-lake', x: 0, y: 0, w: 1, h: 1, path: [[0, 0]] },
    ...[['6', 'north-spire', 25, 78], ['4', 'east-spire', 37, 76], ['5', 'south-spire', 49, 77]].map(([figure, note, x, y]) => ({ id: `stump-${figure}`, type: 'carving', x, y: y + 1.3, figure, note })),
    { id: 'waver', type: 'waver', x: 5.1, y: 72, w: 1, h: 1 },
    { id: 'car', type: 'light-car', w: 2.6, path: [[65, 80], [65, 54.2], [61.6, 54.2]], speed: 190, wait: 3, when: c => sectors.gate(c.session) },
    // They come in behind the caretaker, and stay.
    { id: 'rusk', type: 'guest', who: 'rusk', x: 24.6, y: 78, from: 'ch8.in', spots: [{ x: 24.6, y: 78, face: 1 }, { when: 'ch8.met', x: 50.4, y: 77, face: -1 }, { when: 'ch8.over', x: 77, y: 51, face: 1 }], say: 'ch8.rusk.plain' },
    { id: 'sorrel', type: 'guest', who: 'sorrel', x: 23.2, y: 78, from: 'ch8.in', spots: [{ x: 23.2, y: 78, face: 1 }, { when: 'ch8.met', x: 55.6, y: 80, face: -1 }, { when: 'ch8.over', x: 83.6, y: 51, face: 1 }], say: 'ch8.sorrel.plain' },
    { id: 'ottoline', type: 'guest', who: 'ottoline', x: 26.2, y: 78, from: 'ch8.in', spots: [{ x: 26.2, y: 78, face: 1 }, { when: 'ch8.met', x: 38.9, y: 76, face: 1 }, { when: 'ch8.shown', x: 33, y: 80, face: -1, cut: true }, { when: 'ch8.over', x: 81, y: 51, face: -1 }], say: 'ch8.ottoline.plain' },
    { id: 'idony', type: 'guest', who: 'idony', x: 65.2, y: 51, from: 'ch8.clear', spots: [{ x: 65.2, y: 51, face: -1 }, { when: 'ch8.walked', x: 73.4, y: 51, face: 1 }], say: 'ch8.idony.plain' },
    { id: 'tee', type: 'tee-lamp', x: 77.9, y: 51, w: 24, h: 40, from: 'ch8.over' },
    { id: 'tamsin', type: 'guest', who: 'tamsin', x: 78.8, y: 51, from: 'ch8.over', face: -1, say: 'ch8.tamsin.plain' }, { id: 'wenna', type: 'guest', who: 'wenna', x: 79.9, y: 51, from: 'ch8.over', face: -1, say: 'ch8.wenna.plain' },
    { id: 'joss', type: 'guest', who: 'joss', x: 82.3, y: 51, from: 'ch8.over', face: -1, say: 'ch8.joss.plain' }, { id: 'child', type: 'guest', who: 'child', x: 84.9, y: 51, from: 'ch8.over', face: -1, say: 'ch8.child.plain' },
    { id: 'beacon', type: 'beacon', y: 51 },
    { id: 'fog', type: 'fog-bank', x: 0, y: 0, w: 1, h: 1, path: [[0, 0]] },
  ],

  start: [['flag', 'ch8.dressed'], ['nib', { mood: 'worried' }], ['wait', 0.8], ['card'], ['frame', [10, 43, 64, 39], 3.4], ['say', 'ch8.companion.wall'], ['quest', 'Find him.']],
  restart: [['quest', 'Find him.']],
  spots: {
    'core-post': { label: 'The empty page', once: [then(c => (c.flags['ch8.no'] && !c.flags['ch8.seated'] && !c.flags['ch8.over'] ? [{ flag: 'ch8.seated' }, { say: 'ch8.thole.chair' }] : []))], again: [then(c => (c.flags['ch8.no'] && !c.flags['ch8.seated'] && !c.flags['ch8.over'] ? [{ flag: 'ch8.seated' }, { say: 'ch8.thole.chair' }] : []))] },
    chair: { label: 'Talk to Casimir', who: 'thole', once: [then(c => [{ say: c.flags['ch8.no'] ? 'ch8.thole.again' : 'ch8.thole.waiting' }])], again: [then(c => [{ say: c.flags['ch8.over'] ? 'ch8.thole.plank' : c.flags['ch8.no'] ? 'ch8.thole.again' : 'ch8.thole.waiting' }])] },
    v2208: { label: 'Open volume 2208', when: g => has(g, 'ch8.no') && !over(g), once: [['say', 'ch8.thole.volume'], ['say', 'ch8.ottoline.volume'], ['lore', 'lore.ch8.v2208'], ['say', 'ch8.companion.volume']], again: [['lore', 'lore.ch8.v2208']] },
    request: { label: 'Look at the letter', when: g => has(g, 'ch8.no') && !over(g), once: [['say', 'ch8.ottoline.request']] },
    window: { label: 'Look out', once: [then(c => [{ camera: { x: 47, y: 72, w: 13, h: 8 }, time: 1.4 }, { say: c.flags['ch8.no'] ? 'ch8.thole.weather' : 'ch8.nib.window' }])] },
    dish: { label: 'Look', once: [['say', 'ch8.companion.dish']] },
    page: { label: 'Read', once: [(c, g) => g.director.check(), ['lore', 'lore.ch8.founders'], ['say', 'ch8.companion.founders']], again: [['lore', 'lore.ch8.founders']] },
    board: { label: 'Read', once: [['lore', 'lore.ch8.board'], ['say', 'ch8.companion.board']], again: [['lore', 'lore.ch8.board']] },
  },
  triggers: [
    { id: 'arrive', rect: [28.6, 60, 1.6, 20.4], when: g => !has(g, 'ch8.in'), do: ARRIVE },
    { id: 'meet', rect: [39.6, 60, 2.2, 20.4], when: g => !has(g, 'ch8.met'), do: MEET },
    { id: 'three', rect: [61.5, 44, 4, 7.6], when: over, do: [['quest', null], ['cinematic', 'three'], ['flag', 'ch8.clear'], ['nib', { mood: 'wonder' }]] },
    { id: 'idony', rect: [63, 44, 3, 7.6], when: over, do: [['flag', 'ch8.clear'], ['nib', { to: [61.4, 49.8], mood: 'worried' }], hold(56, 43.6, 17, 12, 1.4), ['say', 'end.idony.meet'], ['say', 'end.idony.coat'], ['wait', 0.6], ['nib', { to: [63.9, 49.6] }], ['say', 'end.nib.idony'], ['wait', 0.5], ['say', 'end.idony.nib'], ['nib', { mood: 'happy' }], ['say', 'end.nib.minded'], ['bark', 'end.idony.minded', { keep: true }], ['wait', 1.4], release, ['nib', { to: null }], ['flag', 'ch8.walked'], ['quest', 'There is a whole town here.']] },
    { id: 'light', rect: [72, 44, 2.6, 7.6], when: g => has(g, 'ch8.walked'), do: [['frame', [70, 39.5, 22, 12.4], 2.4], ['say', 'end.idony.light'], ['say', 'end.idony.sorry']] },
    { id: 'hinge', rect: [75.4, 44, 1.2, 7.6], when: over, do: [hold(73, 47, 9.8, 5.8, 1.5, 2.6), ['say', 'end.rusk.tamsin'], ['wait', 0.8], ['say', 'end.tamsin.rusk'], ['wait', 1.4], ['say', 'end.rusk.dust'], ['wait', 0.5], release] },
    { id: 'count', rect: [79.4, 44, 1, 7.6], when: over, do: [['say', 'end.ottoline.count']] },
    { id: 'keeper', rect: [82.4, 44, 1, 7.6], when: over, do: [['say', 'end.sorrel.keeper']] },
    { id: 'low', rect: [83.9, 44, 1.4, 7.6], when: g => has(g, 'ch8.walked'), do: LOW },
  ],
  on: [
    { event: 'command', once: false, do: [neighbours, witness] },
    { event: 'applied', once: false, do: [lights] },
    { event: 'command', once: false, when: g => g.done.has('ring') && calm(g), do: [(c, g) => g.achieve('nothing_to_do')] },
    { event: 'slate', once: true, when: g => has(g, 'ch8.no') && !g.done.has('ring'), do: [['bark', 'ch8.companion.ring_in']] },
    { event: 'command', once: true, when: g => told(g, /cannot look up/), do: [['bark', 'ch8.companion.ask_fail', { keep: true }]] },
    { event: 'command', once: true, when: g => told(g, /-upgrade/), do: [['bark', 'ch8.companion.upgrade', { keep: true }]] },
    { event: 'command', once: true, when: g => told(g, /LakeAboveCrest/), do: [['bark', 'ch8.ottoline.crest', { keep: true }]] },
    { event: 'command', once: true, when: g => told(g, /SiteOccupied/) && g.last.plan?.actions.some(a => a.type === 'reach_settlement' && a.action === 'create'), do: [['nib', { mood: 'alert' }], ['bark', 'ch8.companion.occupied', { keep: true }]] },
    { event: 'command', once: true, when: g => !!g.last.plan?.actions.some(a => a.type === 'reach_settlement' && a.action === 'update'), do: [['nib', { mood: 'alert' }], ['bark', 'ch8.companion.wrongcount', { keep: true }]] },
    { event: 'applied', once: true, when: g => !g.last.ok && !told(g, /LakeAboveCrest|SiteOccupied/), do: [['bark', 'ch8.companion.ring_fail', { keep: true }]] },
    { event: 'command', once: true, when: g => has(g, 'ch8.no') && g.last.ok && !!g.last.plan?.actions.some(a => a.type === 'reach_settlement' && a.after?.id === TOWN) && !g.done.has('ring') && !has(g, 'ch8.chose'), do: [['bark', 'ch8.companion.choice', { keep: true, told: 'ch8.chose' }]] },
  ],
  puzzles: {
    ask: { zone: 'floor', solved: [
      ['quest', null], ['beat', 2.6], close, ['wait', 0.5], then(c => (c.flags['ch8.met'] ? [] : BRIEF)),
      ['flag', 'ch8.beacon'], hold(44.5, 70.5, 17, 13, 2.8), ['say', 'ch8.sorrel.beacon'], ['nib', { mood: 'wonder' }], ['say', 'ch8.companion.alive'], ['bark', 'ch8.rusk.alive', { keep: true }],
      hold(38.6, 72.4, 13, 10.6, 1.8), ['wait', 6.2], ['say', 'ch8.thole.no'], release, ['flag', 'ch8.no'], ['flag', 'ch8.shown'], papers, ['wait', 0.4], ['quest', 'There is an empty page.'], save,
    ] },
    ring: { zone: 'floor', solved: [
      ['quest', null], ['mood', 'wonder'], ['beat', 2.4], close, ['wait', 0.4], sweep, plainly,
      hold(26.6, 74.4, 13, 7.6, 1.6, 2.2), ['sfx', 'paper'], ['wait', 0.5], ['say', 'ch8.ottoline.rest'], ['wait', 0.7], release, ['frame', [8, 42, 66, 40], 4.4], decide, ['cinematic', 'finale'], ['flag', 'ch8.over'], ['nib', { mood: 'happy' }], ['say', 'ch8.nib.over'], ['quest', 'Walk over.'], save,
    ] },
  },
  hints: [
    { id: 'find', when: g => !has(g, 'ch8.met') && !g.done.has('ask'), tiers: ['All the tubes go one way.', 'He is under them. Keep right.'] },
    { id: 'ask', when: g => !g.done.has('ask'), concept: 'data-sources', mark: 'version', tiers: 'hint.ch8.ask' },
    { id: 'water', when: g => !sectors.water(g.s), concept: 'dependencies', mark: 'crest', tiers: 'hint.ch8.water' },
    { id: 'spires', when: g => !sectors.spires(g.s), concept: 'modules', mark: 'module', tiers: 'hint.ch8.spires' },
    { id: 'lamps', when: g => !sectors.lamps(g.s), concept: 'count-for-each', mark: 'reach_lamp', tiers: 'hint.ch8.lamps' },
    { id: 'gate', when: g => !sectors.gate(g.s), concept: 'dependencies', mark: 'reach_gate', tiers: 'hint.ch8.gate' },
    { id: 'crossing', when: g => !sectors.crossing(g.s), concept: 'outputs', mark: 'reach_bridge', tiers: 'hint.ch8.crossing' },
    { id: 'rest', when: g => !g.done.has('ring'), concept: 'plan', tiers: ['Every light is on. So what does the page still want? It will say, if you ask.', 'The town should stand once, and the page should want nothing from it.', 'Ask for a plan. If it still wants something, let it, or take that part off the page.'] },
    { id: 'beacon', when: g => has(g, 'ch8.offered') && !has(g, 'ch8.kindled'), tiers: ['The great lamp has come down its chain.', 'Oil first, then a light. It is at the end of the street.'] },
    { id: 'walk', when: () => true, tiers: ['There is a bridge at the top of the ring.', 'The car by the hooks runs again. Or climb: spires, names, ring.'] },
  ],
  finale: [
    ['quest', null], hold(65, 44.4, 14, 10.4, 2.4), ['say', 'end.thole.idony'], ['wait', 1], ['say', 'end.idony.thole'], ['wait', 0.6], release, epilogue, ['end', 'title'],
  ],
  ends: g => over(g) && has(g, 'ch8.walked') && has(g, 'ch8.lit'),
  forget: ['ch8.in', 'ch8.met', 'ch8.no', 'ch8.shown', 'ch8.beacon', 'ch8.seated', 'ch8.read', 'ch8.over', 'ch8.clear', 'ch8.walked', 'ch8.course', 'ch8.chose', 'ch8.low', 'ch8.offered', 'ch8.filled', 'ch8.kindled', 'ch8.lit', ...Object.keys(LIT).map(k => `lit:${k}`)],
  cinematics: { finale: FINALE, three: THREE, window: WINDOW, import: EPILOGUE.import, data: EPILOGUE.data },
  lore: {
    'lore.ch8.v2208': { title: 'Volume 2208, returned', record: true, text: "Everything in 2207, less 37 entries.\nDestroyed: nothing.\n\nIn the margin:\n*It can't take what it doesn't know. Forgive me, all of you. I'm making you nobody.*" },
    'lore.ch8.board': { title: 'Small Hours notice board', text: 'Beacon rota, year 11. If your night is foggy, light it anyway. *Especially* then. Biscuits in the tin.\n\nMotion to sign the beacon: defeated again, thirty to seven. While he can still read a page, nobody writes us on one.\n\nOn the back, in the Caretaker\u2019s hand, a page with a nail-hole:\nridge-step, length 7.' },
    'lore.ch8.founders': { title: "The founders' first page", text: 'We write it down so that anyone may read it, and anyone may tell us we are wrong.' },
    'plate.ch8.ring': { title: 'The ring, as surveyed', record: true, text: 'weir . . . . . . a wall, for the lake\ntrunk  . . . . . a main\nnorth-spire  . . 6\neast-spire . . . 4\nsouth-spire  . . 5\nsix hooks  . . . by name\nring-gate  . . . a gate\ncore-dish  . . . a relay\nfog-crossing . . a bridge\n\nScratched underneath, not in brass:\nsmall-hours' },
  },
  dialogue: {
    'ch8.companion.wall': [nib('Four hundred and twelve sockets. All dark.', 'worried'), nib('And a bare patch. Nobody even drilled it.', 'sad')],
    'ch8.rusk.arrive': [rusk('You left the roads up. Did you think nobody would *use* them?')],
    'ch8.nib.ring': [nib('Every hole in this place, and what it was for. Heights and all.', 'calm')],
    'ch8.nib.window': [nib('Fog. And one light in it, being stubborn.', 'wonder')],
    'ch8.thole.prompt': [thole('Four hundred and forty-nine to add. And there they are. Small Hours.'), thole('I read it this time. All of it. It\u2019s beautiful.')],
    'ch8.ottoline.sum': [ottoline('You are thirty-seven over, Casimir.'), ottoline('Before you add a thing, one asks whether it is already there.')],
    'ch8.thole.wait': [thole('Then ask. I have waited eleven years. I can wait for one question.')],
    'ch8.thole.waiting': [thole('It says *Enter a value*. I have not entered one. I am told that is new for me.')],
    'ch8.nib.ours': [nib("Ask it on ours. There's nothing on it yet. Quick.", 'alert')],
    'ch8.companion.ask_fail': [nib('One-point-four. "It does not look first." It said so on a plate, in a forest.', 'worried')],
    'ch8.companion.upgrade': [nib("You've asked for the new one. It's still holding on to the old one. People do.", 'calm')],
    'ch8.sorrel.beacon': [sorrel("Seventy-four. That's my echo."), sorrel("That's my echo's *address*.")],
    'ch8.companion.alive': [nib("She didn't destroy them. She made it *forget* them.", 'wonder'), nib("That's who was bringing the oil.", 'happy')],
    'ch8.rusk.alive': [rusk("Tamsin's been over there eleven years with no lamp?"), rusk("I'll kill her. Build the bridge.")],
    'ch8.thole.no': [thole('It would have built the town on top of the town.'), thole('No.'), thole('...There. My brother would have liked that word.')],
    'ch8.thole.volume': [thole('This is yours. I left a flower. It seemed inadequate at the time.')],
    'ch8.ottoline.volume': [ottoline('There is no fine for grief, Casimir.'), ottoline('There is a fine for *books*.')],
    'ch8.companion.volume': [nib('"I\'m making you nobody." That\'s a terrible thing to say to someone.', 'sad'), nib("It's the kindest thing I ever heard.", 'calm')],
    'ch8.ottoline.request': [ottoline('8,113. Opened, at last, with a butter knife. "Read by: C. Thole."'), ottoline('The ink is still wet. Let it dry. Some things ought to.')],
    'ch8.thole.weather': [thole('Sorrel Vane wrote to me about a light. Twice. I filed it under weather.')],
    'ch8.thole.chair': [thole('It ought to be somebody who never signed anything. Sit, please.')],
    'ch8.thole.again': { rotate: [thole('I am told I may carry things. I am carrying things.'), thole('Every tube in the Reach comes out here. It was very quiet, for that.')] },
    'ch8.thole.plank': [thole('I can see it perfectly well from here.')],
    'ch8.companion.ring_in': [nib("There's nothing on it.", 'calm'), nib("No, that's not sad. That's *room*.", 'happy')],
    'ch8.companion.ring_fail': [nib("Some of it stood up. Look, it's still standing. Mend the bit that didn't.", 'calm')],
    'ch8.ottoline.crest': [ottoline('Nine is what we wrote. It was never what we needed.')],
    'ch8.thole.water_ok': [thole('It is holding. I keep looking at it, and it keeps holding.')],
    'ch8.companion.course': [nib('Somebody just put another course on it. By *hand*.', 'wonder'), nib("They waved. I waved back. I haven't got a hand.", 'happy')],
    'ch8.companion.spires_ok': [nib("Three towers, one drawing, no crack. He's smiling. I think that's what that is.", 'happy')],
    'ch8.rusk.names': [rusk('Every one of them. Spelled right, too.'), rusk("And that one's got a T on it. I brought my nail.")],
    'ch8.thole.hook': [thole('There is one with my name on. I had not expected to be on the list.')],
    'ch8.ottoline.gate_ok': [ottoline('It waited for the main. Somebody has finally taught this place to queue.')],
    'ch8.companion.dish': [nib('Three hundred and sixty ways to point it. We only ever needed the one.', 'calm')],
    'ch8.sorrel.crossing_ok': [sorrel('Steady on seventy-four. And listen.'), sorrel("Not an echo. Echoes don't say it first.")],
    'ch8.companion.occupied': [nib('"Site occupied." By *people*. I need to sit down. I can\'t sit down.', 'alert')],
    'ch8.companion.wrongcount': [nib('It wants to change how many of them there are. And the maker says no.', 'alert'), nib('Good maker.', 'calm')],
    'ch8.companion.choice': [nib('Put them in the book, and we can look after them. And lose them.', 'worried'), nib("Or just know they're there. It's how you've always done me.", 'calm')],
    'ch8.nib.carted': [nib("There's a second town on top of the first. An empty one. They've carted it off.", 'worried')],
    'ch8.nib.byhand': [nib("They've put it back how they like it. By hand. They've had practice.", 'worried')],
    'ch8.companion.founders': [nib('"Anyone may tell us we are wrong." Page *one*.', 'calm'), nib('It was the first thing they wrote down, and the first thing they stopped reading.', 'sad')],
    'ch8.thole.review': [thole('Before you answer it, would someone read this with me? Aloud?')],
    'ch8.review.ottoline': [ottoline('The wall first. Higher than the lake. I have checked that it says so.')],
    'ch8.review.rusk': [rusk("Lamps, six, by name. Mine's there. So's hers.")],
    'ch8.review.sorrel': [sorrel("One relay. That's for saying good evening.")],
    'ch8.review.data': [nib('And one town. Asked after. Not touched.', 'calm')],
    'ch8.review.import': [nib('And one town. Written in. Nobody moved an inch.', 'calm')],
    'ch8.review.thole': [thole('Nothing to destroy. I have read that line twice.'), thole('Read by: all of us.')],
    'ch8.review.red': [thole('There is something here to destroy.'), thole('Shall we go and ask what it did?')],
    'ch8.companion.yes': [nib("Go on, then. It's only a word.", 'happy')],
    'ch8.ottoline.rest': [ottoline('My page goes behind yours. Four hundred and twelve, less what you have put up already.'), ottoline('I have asked who is there.')],
    'ch8.nib.over': [nib("There's a way over. There's an *over*.", 'wonder')],
    'ch8.companion.board': [nib('Thirty to seven. They *voted* on not telling us.', 'wonder'), nib('And then all of them, every night, with the lamp. Oh, you lovely stubborn people.', 'happy')],
    'ch8.rusk.plain': { rotate: [rusk("I'd have brought the big spanner. It's holding a door."), rusk('Wall, main, gate. Same as a kettle, only wetter.')] },
    'ch8.sorrel.plain': { rotate: [sorrel('Nine years I set my clock by that. And called it an echo.'), sorrel('It goes flat after rain. So do I.')] },
    'ch8.ottoline.plain': { rotate: [ottoline('I shut the library. There is a note on the door. It says "Back".'), ottoline('One ought to read the figures on the stumps. Somebody went to the trouble.')] },
    'ch8.idony.plain': [idony("Go and look round. I'm not going anywhere. I've checked.")],
    'ch8.tamsin.plain': [tamsin("She's going to fix my door, isn't she. It's a good door.")],
    'ch8.wenna.plain': [wenna('I asked for one not too bright. I work nights.'), nib('Wenna Pike! *Everybody* works nights here.', 'happy')],
    'ch8.joss.plain': [joss('That was me on your wall. Fourteen seemed a bit near it.'), joss("I'm not afraid of the dark. I'd just like that written down somewhere.")],
    'ch8.child.plain': [child("I'm not up late. I'm up *early*.")],
    'ch8.child.oil': [child("It's my night. You can do it, if you want. Mind, it's hot.")],
    'ch8.child.lit': [child("There. Now somebody's up.")],
    'end.idony.meet': [idony('You took your time.'), idony('No, I mean it. I hoped you would.')],
    'end.idony.coat': [idony("It doesn't fit you either. Good. Get your own.")],
    'end.nib.idony': [nib('You said "wait here".', 'sad')],
    'end.idony.nib': [idony('I did. I was wrong about how long, and I thought about it every night.')],
    'end.nib.minded': [nib('I minded the slate. It came out all right.', 'happy')],
    'end.idony.minded': [idony('It came out better than I wrote it.')],
    'end.idony.light': [idony('One lamp, turned on that window, every night. We took it in shifts.'), idony("There's a whole town here that made you. They'd like to see how you came out.")],
    'end.idony.sorry': [idony('I gave you a job before I gave you a name. That was badly done.'), idony('"Put it back." Well. It\'s back. You can put it *down*.')],
    'end.rusk.tamsin': [rusk("Your hinge is wrong. I've brought forty more.")],
    'end.tamsin.rusk': [tamsin('You put a T on it.')],
    'end.rusk.dust': [rusk("There's *dust*. It's a bridge, there's dust.")],
    'end.sorrel.keeper': [sorrel('Evening. You go flat after rain.'), sorrel("Don't change it.")],
    'end.ottoline.count': [ottoline('Thirty-five. Thirty-six. Thirty-seven doors. I knocked.'), ottoline('There is somebody behind every one.')],
    'end.thole.idony': [thole('I let them say it was you.')],
    'end.idony.thole': [idony('I know. We could see your window from here. You never once looked out of it.'), idony("Mind the last plank, Casimir. There's tea. Nobody's finished being cross.")],
    'hint.ch8.ask': ['One does not add a thing before asking whether it is there.', 'This release does not know how to ask. A later one does.', 'Raise the version, upgrade, and look the town up. Looking changes nothing.'],
    'hint.ch8.water': ["Lake's at twelve. What's your wall at?", 'Wall first, and the main drinks from it.', "Set the crest above the lake, and give the main the wall's id."],
    'hint.ch8.spires': ['Three stumps, three figures carved in them.', "We've got a good drawing. Ask it three times.", 'One call, three names, each with its own height.'],
    'hint.ch8.lamps': ['Six hooks. Go and read them.', "Names, not numbers. We've been through this.", 'One lamp block, a set of six names, each hung on its own hook.'],
    'hint.ch8.gate': ['The gate would like something behind it.', "It uses nothing of the main's, and still needs it first.", 'Say outright that it waits for the main.'],
    'hint.ch8.crossing': ['You know where they are. Turn and face them.', 'Bearing off the town, length off the fog. Ask both.', "Relay, bridge, and one output called reach. That's what's carved on the chair."],
  },
  report: {
    tally: s => (s.ending === 'import' ? 'In the book: Small Hours. Changes wanted: none. Read by: everyone who was awake.' : 'Not in the book: Small Hours. Lit when: last night. Read by: everyone who was awake.'),
    concepts: ['iac', 'providers', 'resources', 'data-sources', 'variables', 'outputs', 'locals', 'init', 'validate', 'plan', 'apply', 'count-for-each', 'state', 'drift', 'remote-state', 'dependencies', 'modules', 'destroy'],
    /** The whole save, not only this chapter. */
    whole(game) {
      const p = game.profile; const sec = Object.values(p.chapters).reduce((n, c) => n + (c.stats?.seconds ?? c.snapshot?.stats?.seconds ?? 0), 0); const m = Math.floor(sec / 60)
      return [[m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`, 'in the Reach'], [p.stats.plans, 'plans, all told'], [p.stats.applies, 'applies, all told'], [standing(game), 'still standing'], [`${p.lore.filter(id => id.startsWith('lore.')).length}/24`, 'papers read'], [`${ROOMS.filter(r => p.rooms?.includes(r)).length}/${ROOMS.length}`, 'odd rooms']]
    },
  },
}

// Marks that this chapter can give (GAME_DESIGN.md 5.3).
const here = ev => ev.chapter === 'ch08'
const made = (ev, re) => !!ev.steps?.some(s => s.action === 'create' && re.test(s.address))
defineEvidence('iac', { mastered: (ev, m, c) => here(ev) && ev.ok && !!ev.steps?.length && Object.values(sectors).some(f => f(c.session)) })
defineEvidence('providers', { mastered: ev => here(ev) && ev.sub === 'init' && ev.ok && /-upgrade/.test(ev.cmd) })
defineEvidence('apply', { mastered: (ev, m, c) => { if (!here(ev) || !ev.steps?.length) return false; m.coreApplies = (m.coreApplies ?? 0) + 1; if (ev.summaries.some(s => /LakeAboveCrest/.test(s))) m.lakeOver = true; return ev.ok && ((!!m.lakeOver && sectors.water(c.session)) || (m.coreApplies <= 3 && Object.values(sectors).every(f => f(c.session)))) } })
defineEvidence('modules', { mastered: (ev, m, c) => here(ev) && ev.ok && !!ev.steps?.length && sectors.spires(c.session) && ev.after.filter(a => /^module\..*reach_tower\./.test(a)).length >= 3 })
defineEvidence('count-for-each', { mastered: ev => here(ev) && made(ev, /\["/) && !ev.steps.some(s => s.action === 'delete') })
defineEvidence('drift', { mastered: (ev, m, c) => { if (!here(ev)) return false; if (ev.plan?.drift?.length) m.course = true; return !!m.course && ev.ok && ev.sub === 'apply' && (at(c.session.cloud, 'reach_weir', 'weir')?.crest ?? 0) > 12 } })
defineEvidence('destroy', { mastered: ev => here(ev) && ev.ok && !!ev.steps?.some(s => s.action === 'delete') && !ev.steps.some(s => s.action === 'delete' && s.type === 'reach_settlement') })

export { chapter }
const L = layouts.ch08
const built = compile(chapter, L)
for (const [id, x] of [['core-post', 43], ['v2208', 41], ['request', 31.5], ['window', 53.6], ['board', 74.5], ['page', 15.5], ['dish', 34.9]]) built.entities.find(e => e.id === id).x = x
built.entities = built.entities.map(e => (e.id === 'chair' ? { ...e, type: 'guest', who: 'thole', x: 44.9, spots: [{ x: 44.9, y: 80, face: -1 }, { when: 'ch8.no', x: 45.7, y: 80, face: -1 }, { when: 'ch8.over', x: 70.9, y: 51, face: 1 }] } : e)).concat(
  { id: 'ring-plan', type: 'inspect', x: 20.6, y: 80, label: 'Read the brass', do: [{ lore: 'plate.ch8.ring' }, { if: 'saw:plan', then: [], else: [{ flag: 'saw:plan' }, { bark: 'ch8.nib.ring' }] }] },
)
built.sockets.push({ id: 'settlement@small-hours', type: 'reach_settlement', site: 'small-hours', x: TOWN_AT, y: 51, datum: L.datum, core: true })
built.triggers.push(
  { id: 'course', on: 'course', do: [{ event: 'oneMoreCourse' }, then((c, g) => [{ bark: 'ch8.companion.course', keep: true }, ...(g.ui.slate.open ? [] : [cam('water', 3)])])] },
  { id: 'fill', on: 'beacon:fill', do: FILL }, { id: 'kindle', on: 'beacon:kindle', do: KINDLE },
  { id: 'review', on: 'asked', once: false, if: c => !!c.flags['ch8.no'] && !c.flags['ch8.read'], do: [review] },
)
built.oneWays = [...(built.oneWays ?? []), { x: 52.7, y: 70.5, w: 1.6, surface: 'metal' }] // a step off the south deck, so that the first hook is a jump and not a dare
built.moss = built.moss.map(([x, y, w, ...o]) => [x - 0.4, y, w + 0.8, ...o]) // kind feet: nobody should have to climb this twice, tonight of all nights
// Thole gives way to a town that has been looked at, not to a page that only could look: otherwise `init -upgrade` alone would
// set the scene going, and it would shut the slate on somebody who is still typing the plan.
const found = chapters.ch08.puzzles.find(p => p.id === 'ask').goal
Object.assign(built.puzzles.find(p => p.id === 'ask'), { goal: c => c.last?.ws === 'core' && !!c.last.plan && found(c.session) })
built.puzzles.push({ id: 'page', optional: true, room: 'page', goal: c => !!c.flags['spot:page'], do: [{ sound: 'secret' }] })

built.theme.orb = null // the only light out there is the one behind the fog
export default Object.assign(built, { behind: BEHIND })
