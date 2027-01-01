// Chapter 6: Dependency Mines. Drama and dressing (GAME_DESIGN.md 3.6). Geometry: configs/layouts.js. Truth: configs/ch06.js.
// Straight down, then up by lift, then out. Cables are drawn from the book, never from the page.
import { at, cabled, objects, spans } from '../configs/geometry.js'
import { layouts } from '../configs/layouts.js'
import { defineEvidence } from '../evidence.js'
import { compile } from '../../world/compile.js'
import { MORNING } from '../../world/art/ch06.js'
import '../../world/toys/mines.js'

const line = who => (text, mood) => ({ who, text, mood })
const nib = line('nib')
const rusk = line('rusk')
const has = (g, ...f) => f.every(x => g.flags.has(x))
const ran = (g, re) => !!g.last && re.test(g.last.cmd)
const said = (g, re) => !!g.last && !g.last.ok && g.last.summaries.some(s => re.test(s))
const lift = g => at(g.s.cloud, 'reach_lift', 'main-shaft')
const taut = g => cabled(g.s.ws.mine, 'reach_lift', 'reach_pump')
const floor = g => spans(g.s.cloud, 'gallery-floor', 10)
const red = (g, type) => !!g.last?.plan?.actions.some(a => a.type === type && a.action === 'delete')
const T = 32
const hold = (x, y, w, h) => (c, g) => { g.cameraFrame = { x: x * T, y: y * T, w: w * T, h: h * T, minZoom: 0.45, maxZoom: 2 } }
const free = (c, g) => { g.cameraFrame = null }

const chapter = {
  id: 'ch06', title: 'Dependency Mines', subtitle: 'Everything down here was waiting for something else.', year: '72',
  look: {
    palette: ['#0c0a0d', '#4a3426', '#c97b2a', '#5fd0c5'], theme: 'mines', terrain: 'mine', weather: 'motes', darkness: 0.6,
    props: [
      // Head of the mine
      ['pit-set', 4.6, 8, { w: 7, h: 5 }], ['pit-lamp', 2.4, 3.2, { drop: 20 }], ['pit-lamp', 6.8, 3.2, { drop: 26 }], ['ore-cart', 7.7, 8, { full: false }], ['sign', 1.8, 8, { text: 'HEAD', w: 1.5 }], ['rails', 1, 8, { x2: 8.6 }], ['wall-writing', 4.7, 4.6, { text: 'mind the order', size: 12, k: 0.55 }],
      // The shelf: what was here, in the order it went
      ['pit-set', 11.4, 20, { w: 5.4, h: 5.6 }], ['pit-set', 17.6, 20, { w: 5.4, h: 5.6 }], ['pit-lamp', 9.8, 14.6, { drop: 30 }], ['pit-lamp', 14.5, 13.4, { drop: 34, rad: 230 }], ['pit-lamp', 19.6, 14.6, { drop: 30 }],
      ['taken', 10.8, 20, { kind: 'lamp', text: '1' }], ['taken', 12.3, 20, { kind: 'lamp', text: '2' }], ['taken', 14.6, 20, { kind: 'lift', text: '3' }], ['taken', 17.9, 20, { kind: 'main', text: '4' }], ['rails', 9.9, 20, { x2: 20.8 }], ['ore', 6.9, 22, { n: 6, a: 0.4 }], ['ore', 18.4, 24, { n: 5, a: 1.4 }], ['ore', 26.4, 15, { n: 5, a: 2.8 }],
      // Down the buckets
      ['shaft-back', 21, 20, { w: 4, h: 16 }], ['pit-lamp', 20.4, 26.2, { drop: 12, rad: 160 }], ['pit-lamp', 24.7, 31.2, { drop: 12, rad: 160 }], ['pit-lamp', 15, 29, { drop: 70, rad: 230 }], ['pit-set', 16.8, 34, { w: 5.4, h: 4.6 }], ['ore-cart', 18.7, 34], ['rails', 12.6, 34, { x2: 20.8 }], ['ore', 9.2, 30.4, { n: 6, a: 0.2 }],
      // The sump
      ['pit-set', 5.2, 44, { w: 7, h: 5 }], ['pit-set', 14.6, 44, { w: 8, h: 5.4 }], ['pit-lamp', 3.4, 39.4, { drop: 22 }], ['pit-lamp', 8.4, 39.4, { drop: 26 }], ['pit-lamp', 17.8, 38.8, { drop: 24 }], ['helmets', 5.4, 44, { n: 7 }], ['cut-pipe', 11.6, 40.6, { long: 220, flip: true }], ['wall-writing', 14.4, 41.4, { text: 'FEEDER', size: 11, k: 0.6, tilt: 0 }], ['ore', 24.6, 40.9, { n: 6, a: 1.5, big: 0.7 }], ['wall-writing', 24.4, 42.4, { text: 'what went up last\ncomes down first', size: 11 }],
      // The long ladder
      ['shaft-back', 29, 46, { w: 2, h: 24 }], ['own-ladder', 30.5, 70, { h: 26 }], ['pit-lamp', 29.5, 46.6, { drop: 12, rad: 150 }], ['pit-lamp', 29.4, 53, { drop: 12, rad: 150 }], ['pit-lamp', 29.4, 60, { drop: 12, rad: 150 }],
      // Drowned halls to the west: nobody goes there, but somebody left the lamps on
      ['pit-set', 22.4, 70, { w: 7, h: 6 }], ['pit-set', 13.4, 70, { w: 8, h: 7 }], ['pit-set', 4.6, 70, { w: 6, h: 6 }], ['pit-lamp', 21, 64.4, { drop: 20, rad: 230, power: 0.6 }], ['pit-lamp', 11.6, 63.4, { drop: 40, rad: 230, power: 0.5 }], ['pit-lamp', 4.8, 64.4, { drop: 20, rad: 210, power: 0.4 }], ['rails', 1, 70, { x2: 26.8 }], ['ore-cart', 24.6, 70], ['ore-cart', 16, 70, { full: false }], ['ore', 26.7, 57, { n: 7, a: 3 }], ['ore', 26.6, 63, { n: 5, a: 2.8 }], ['ore', 8.6, 69.8, { n: 7 }], ['ore', 19, 69.8, { n: 5 }], ['taken', 10.8, 70, { kind: 'lift', text: '3' }], ['pit-lamp', 24, 46, { drop: 150, rad: 230, power: 0.5 }], ['pit-lamp', 15, 46, { drop: 230, rad: 230, power: 0.4 }],
      ['ore', 43, 62.2, { n: 7, a: 1.5 }], ['ore', 48.6, 62.2, { n: 5, a: 1.7 }], ['ore', 57, 62.1, { n: 8, a: 1.5 }],
      // Cage gallery and shaft
      ['shaft-back', 32, 46, { w: 4, h: 20 }], ['shaft-back', 36, 34, { w: 4, h: 37 }], ['casing', 35.75, 46, { w: 0.4, h: 20 }], ['casing', 40, 46.2, { w: 0.3, h: 24 }], ['pit-lamp', 32.4, 66, { drop: 14, rad: 210 }], ['pit-lamp', 29.4, 66, { drop: 12, rad: 170 }], ['high-water', 29, 67.5, { x2: 33.9 }], ['cut-pipe', 34.1, 67.8, { long: 44 }], ['sheave', 38, 35.6],
      ['ore', 33.2, 52, { n: 6, a: 0.3 }], ['ore', 33.6, 59, { n: 5, a: 2.9 }], ['pit-lamp', 33.6, 47, { drop: 40, rad: 200 }],
      // The cache, above the landing
      ['night-nook', 33.4, 38], ['cut-pipe', 32.2, 35.4, { long: 116 }], ['wall-writing', 34.1, 36.6, { text: 'I.M.', size: 10, k: 0.65 }],
      // Old workings
      ['pit-set', 33.4, 44, { w: 3.6, h: 3.4 }], ['pit-lamp', 33.4, 40.8, { drop: 16, rad: 160 }], ['pit-lamp', 41.4, 34, { drop: 150, rad: 260 }], ['pit-lamp', 44.2, 34, { drop: 200, rad: 240 }], ['torn-record', 43.5, 46], ['survey-posts', 41, 46.7, { count: 10 }],
      ['shaft-back', 41, 47, { w: 10, h: 13 }], ['pit-set', 46, 60, { w: 8, h: 5 }], ['pit-lamp', 43, 55, { drop: 24, rad: 210 }], ['pit-lamp', 49, 55, { drop: 24, rad: 210 }], ['ore-cart', 48.4, 60], ['ore', 50.6, 52, { n: 7, a: 3 }], ['rails', 41, 60, { x2: 51 }],
      // The way out. These light one by one, in the order they were put up.
      ['pit-set', 53.4, 46, { w: 4, h: 4.6 }], ['pit-set', 57.6, 46, { w: 3.6, h: 4.6 }], ['pit-lamp', 45.6, 34, { drop: 120, order: 0 }], ['pit-lamp', 48, 34, { drop: 150, order: 1 }], ['pit-lamp', 50.6, 34, { drop: 190, order: 2 }], ['pit-lamp', 53.4, 41.8, { drop: 14, order: 3 }], ['pit-lamp', 57.4, 41.8, { drop: 14, order: 4 }], ['brass-record', 55.4, 45.4], ['rails', 51, 46, { x2: 62 }], ['adit', 60.4, 46, { w: 3.4, h: 4.8 }], ['grass', 59.2, 46], ['grass', 61.2, 46],
    ],
  },
  wear: { coat: 'ch6.dressed', slate: 'ch6.dressed' },
  music: { mode: 'phrygian', root: 'D', bpm: 50, bed: 'drips' },
  zones: [
    { id: 'head', rect: [1, 0, 9, 9], darkness: 0.44, ambience: 'indoor', floor: 'stone' },
    { id: 'shelf', rect: [1, 10, 24, 11], name: 'The first shelf', ambience: 'indoor', floor: 'stone' },
    { id: 'bucketway', rect: [11, 22, 14, 13], ambience: 'indoor', floor: 'stone' },
    { id: 'sump', rect: [1, 35, 28, 10], name: 'The sump', ambience: 'indoor', floor: 'stone' },
    { id: 'ladderway', rect: [29, 46, 2, 20], darkness: 0.68, ambience: 'indoor' },
    { id: 'gallery', rect: [29, 66, 7, 5], name: 'The cage gallery', zoom: 1.2, ambience: 'indoor', floor: 'stone' },
    { id: 'shaft', rect: [36, 48, 4, 23], darkness: 0.66, ambience: 'indoor' },
    { id: 'cache', rect: [32, 34, 4, 4.2], darkness: 0.56, zoom: 1.5, ambience: 'indoor' },
    { id: 'landing', rect: [36, 38.5, 9, 8], name: 'Old workings', ambience: 'indoor', floor: 'stone' },
    { id: 'lower', rect: [41, 48, 10, 13], ambience: 'indoor', floor: 'stone' },
    { id: 'adit', rect: [51, 38, 11, 9], darkness: 0.3, ambience: 'indoor', floor: 'stone' },
  ],
  posts: {
    'sump-post': { ws: 'mine', frame: [9, 36, 20, 10] },
    'cage-post': { ws: 'mine', frame: [27, 55, 16, 17] },
    'works-post': { ws: 'works', frame: [35, 33, 20, 15] },
  },
  pages: { mine: { label: 'mine', chips: ['init', 'plan', 'apply', 'state list', 'graph'] }, works: { label: 'works', chips: ['plan', 'apply', 'state list', 'destroy'], hidden: true, locked: 'spot:works-post' } },
  bind: {
    feeder: { entity: 'main', to: 'upper-sump', y: 42.9 }, 'upper-sump': { entity: 'pump' },
    'main-shaft': [{ entity: 'pump', x: 34.2, y: 66.6 }, { entity: 'lift' }],
    'gallery-floor': { entity: 'bridge', span: 10 }, footing: { entity: 'scaffold' }, deck: { entity: 'scaffold' }, crown: { entity: 'scaffold' },
  },
  entities: [
    { id: 'crew', type: 'crew', npc: 'rusk', stations: [{ x: 5.5, y: 8 }, { flag: 'ch6.s1', x: 14.3, y: 44 }, { flag: 'ch6.s2', x: 34.9, y: 70 }, { flag: 'ch6.s3', x: 42.4, y: 46, floor: 'gallery-floor', below: 60 }, { flag: 'ch6.s4', x: 57.2, y: 46, walk: true }] },
    { id: 'shaft-water', type: 'sump-water', x: 36, y: 49, w: 4, h: 22, shaft: 'main-shaft', time: 3 }, { id: 'sluice', type: 'sluice', x: 35.85, y: 70, w: 0.4, h: 4, water: 'shaft-water' },
    { id: 'cables', type: 'cables', x: 35.6, y: 58 },
    { id: 'rise-a', type: 'returning', x: 32, y: 47.2, w: 8, h: 23.8, from: 0.72 }, { id: 'rise-b', type: 'returning', x: 41, y: 47.2, w: 10, h: 12.8, delay: 0.6, from: 0.4 },
  ],

  start: [['flag', 'ch6.dressed'], ['nib', { mood: 'worried' }], ['wait', 0.8], ['card'], ['bark', 'ch6.nib.start'], ['quest', 'Somebody is humming down here.']],
  restart: [['quest', 'Down.']],
  spots: {
    rusk: { label: 'Talk to Rusk', once: [['say', 'ch6.rusk.meet'], ['say', 'ch6.rusk.slate'], ['nib', { mood: 'cross', flare: 1 }], ['say', 'ch6.companion.defend'], ['wait', 0.6], ['say', 'ch6.rusk.deal'], ['quest', 'Down the ladder, to the buckets.']], again: [chat] },
    sockets: { label: 'Look', once: [['frame', [8, 13.4, 14, 7.6], 1.8], ['say', 'ch6.rusk.order']], again: [['say', 'ch6.rusk.order']] },
    helmets: { label: 'Look', once: [['say', 'ch6.companion.helmets']] },
    'sump-post': { label: 'Slate dock', once: [['say', 'ch6.rusk.drain_in']] },
    ladder: { label: 'Look at the ladder', once: [['say', 'ch6.companion.ladder']] },
    'cage-post': { label: 'Slate dock', once: [['say', 'ch6.companion.cage_in']] },
    'cage-note': { label: 'Take', once: [['give', 'fragment.cage'], ['bark', 'ch6.nib.note']] },
    waterline: { label: 'Look', once: [['say', 'ch6.companion.cut']] },
    saying: { label: 'Read', once: [['lore', 'lore.ch6.saying'], ['bark', 'ch6.nib.saying']] },
    removed: { label: 'Read', once: [['lore', 'removed'], ['say', 'ch6.rusk.removed'], ['say', 'ch6.companion.word']], again: [['lore', 'removed']] },
    'works-post': { label: 'Slate dock', once: [['say', 'ch6.rusk.scaffold_in']] },
    pipe: { label: 'Read', once: [['lore', 'lore.ch6.pipe'], ['say', 'ch6.companion.cache']] },
    brass: { label: 'Read', once: [['lore', 'lore.ch6.brass'], ['say', 'ch6.rusk.brass'], ['say', 'ch6.rusk.walked'], ['say', 'ch6.companion.twice']], again: [['lore', 'lore.ch6.brass'], ['say', 'ch6.rusk.walked']] },
  },
  triggers: [
    { id: 'shelf', rect: [9, 17, 4, 3], do: [['bark', 'ch6.nib.shelf']] },
    { id: 'bucket', rect: [17.5, 16, 3.4, 4], do: [['bark', 'ch6.rusk.bucket']] },
    { id: 's1', rect: [21, 26, 4, 4], do: [['flag', 'ch6.s1']] },
    { id: 'sump', rect: [10, 41, 4, 3], do: [['bark', 'ch6.rusk.ahead'], ['quest', 'The pump wants a main.']] },
    { id: 'tunnel', rect: [24, 41, 4, 3], when: g => g.done.has('drain'), do: [['quest', 'Down the ladder. All of it.']] },
    { id: 's2', rect: [29, 57, 2, 3], do: [['flag', 'ch6.s2']] },
    { id: 'gallery', rect: [31.2, 67, 1.4, 3], when: g => !g.done.has('cage'), do: [['frame', [27, 52, 16, 19], 2.6], ['say', 'ch6.rusk.cage_in'], ['quest', 'A lift, and a shaft full of lake.']] },
    { id: 's3', rect: [36, 61, 4, 3], do: [['flag', 'ch6.s3']] },
    { id: 'ride', rect: [36, 63.5, 4, 3], when: g => g.done.has('cage'), do: [['say', 'ch6.companion.edge'], ['wait', 0.6], ['nib', { mood: 'sad' }], ['say', 'ch6.companion.confess']] },
    { id: 'landing', rect: [40, 42, 2, 4], when: g => !g.done.has('scaffold'), do: [['frame', [36, 33, 20, 14], 2.4], ['say', 'ch6.rusk.landing'], ['quest', 'Take it down. Not the floor.']] },
    { id: 'lower', rect: [41, 57, 10, 3], once: false, when: g => !floor(g) && !g.done.has('scaffold'), do: [['quest', 'Put the floor back. There is a ladder.']] },
    { id: 'run', rect: [44, 42, 3, 4], when: g => g.done.has('scaffold'), do: [['flag', 'ch6.rise'], ['shake', 0.45], ['sfx', 'thud'], ['nib', { mood: 'alert', look: [57, 44] }], ['bark', 'ch6.nib.rise'], ['bark', 'ch6.rusk.rise'], ['quest', 'Out. There is a light on out there.']] },
    { id: 'light', rect: [52, 42, 3, 4], do: [['nib', { look: null }], ['mood', 'wonder'], ['bark', 'ch6.nib.light']] },
  ],
  on: [
    { event: 'command', once: true, when: g => said(g, /MainNotFound/), do: [['bark', 'ch6.rusk.drain_fail']] },
    { event: 'command', once: true, when: g => said(g, /ShaftFlooded/), do: [['shake', 0.35], ['sfx', 'splash'], ['say', 'ch6.rusk.flood'], ['quest', "Lift's fine. Shaft's full of lake."]] },
    { event: 'command', once: true, when: g => !!lift(g) && !taut(g) && !!g.last.steps?.some(s => s.type === 'reach_lift'), do: [['say', 'ch6.rusk.slack'], ['bark', 'ch6.nib.slack'], ['quest', 'The lift ought to wait for the pump.']] },
    { event: 'command', once: true, when: g => said(g, /Cycle/), do: [['say', 'ch6.nib.cycle']] },
    { event: 'applied', once: true, when: g => g.last.ok && ['reach_lift', 'reach_pump'].every(t => g.last.steps.some(s => s.type === t && s.action === 'create' && s.attrs?.shaft === 'main-shaft')), do: [['achievement', 'first_time']] },
    { event: 'command', once: true, when: g => g.last.ws === 'works' && !g.last.steps?.length && !g.last.cancelled && red(g, 'reach_bridge'), do: [['nib', { mood: 'alert', flare: 1 }], ['say', 'ch6.companion.scaffold_red']] },
    { event: 'command', once: true, when: g => g.last.ws === 'works' && g.last.cancelled && red(g, 'reach_bridge'), do: [['say', 'ch6.rusk.scaffold_no']] },
    { event: 'applied', once: true, when: g => g.last.ws === 'works' && !at(g.s.cloud, 'reach_bridge', 'gallery-floor'), do: [['shake', 0.5], ['say', 'ch6.rusk.scaffold_fail']] },
  ],
  puzzles: {
    drain: { zone: 'sump', solved: [['quest', null], ['mood', 'happy'], ['sfx', 'splash'], ['say', 'ch6.companion.drain_ok'], ['beat', 2.4], ['quest', 'Through the tunnel, while it is dry.']] },
    cage: { zone: 'gallery', here: [28, 64, 13, 8], solved: [['quest', null], ['mood', 'wonder'], ['bark', 'ch6.rusk.cage_ok'], ['beat', 2], ['quest', 'Get in.']] },
    scaffold: { zone: 'landing', here: [36, 36, 16, 25], solved: [['quest', null], ['flag', 'ch6.s4'], ['say', 'ch6.rusk.destroy'], ['beat', 2], ['quest', 'Over the gallery.']] },
  },
  hints: [
    { id: 'rusk', when: g => !has(g, 'spot:rusk'), tiers: ["That's Bettany. She has a spanner. Go gently."] },
    { id: 'down', when: g => g.at.y < 22, tiers: ['Down the ladder, along the shelf, and into a bucket.', 'Step into the bucket and stand still. It knows what to do.'] },
    { id: 'down2', when: g => g.at.y < 40 && g.at.x < 28 && !g.done.has('drain'), tiers: ['Left, and down the ladder.'] },
    { id: 'drain-in', when: g => !g.done.has('drain') && !has(g, 'ch6.tried') && !objects(g.s.cloud, 'reach_main').length, who: 'rusk', concept: 'init', tiers: ["Page is all there. Wake it up first, then see what it does.", "init, then plan. Then have a go. It won't bite."] },
    { id: 'drain', when: g => !g.done.has('drain'), who: 'rusk', concept: 'dependencies', mark: 'source_id', tiers: 'hint.ch6.drain' },
    { id: 'walk', when: g => !g.done.has('cage') && g.at.y < 60, tiers: ["It's dry. Through the low tunnel, and down somebody's ladder."] },
    { id: 'note', when: g => !g.done.has('cage') && !g.items.has('cage'), tiers: ['A greasy page, right by the dock. It has a lift on it.'] },
    { id: 'cage', when: g => !g.done.has('cage'), who: 'rusk', concept: 'dependencies', mark: 'reach_lift', tiers: 'hint.ch6.cage' },
    { id: 'lift', when: g => g.at.y > 50 && !g.done.has('scaffold') && floor(g), tiers: ['Stand in the middle of the lift. Give it a moment.'] },
    { id: 'scaffold', when: g => !g.done.has('scaffold'), who: 'rusk', concept: 'destroy', mark: 'reach_scaffold', tiers: 'hint.ch6.scaffold' },
    { id: 'end', when: () => true, tiers: ['Towards the light. It has been a while since I said that.'] },
  ],
  finale: [
    ['quest', null], c => { if (c.entities.rusk.x > 58 * T || c.entities.rusk.x < 54 * T) { delete c.entities.rusk.walkTo; c.entities.rusk.x = 56.6 * T } c.entities.crew.v = 0 },
    ['sit', 58.6, 1], hold(47, 37.6, 15, 13), ['pose', null], ['nib', { to: [57.6, 43.6], look: [61, 44], mood: 'sad' }], ['wait', 1.6], ['say', 'ch6.rusk.end'], ['wait', 0.8], saw, free, ['cinematic', 'morning'], ['end', 'ch07'],
  ],
  ends: g => g.done.has('scaffold'),
  cinematics: { morning: { ...MORNING, firm: true } },
  fragments: { cage: { title: 'One greasy page', note: 'Lift and pump. Somebody has drawn a line between them in pencil, and a question mark.' }, depends: { title: 'A strip of cable-tape', note: '*Waits for:* and then a blank.' } },
  lore: {
    removed: { title: 'A torn record', record: true, text: '02:31\nRemoved reach_settlement.small_hours\n\u2571\u2571\u2571\u2571\u2571\u2571\u2571\u2571\nSuccessfully removed 37 resource instance(s).' },
    'lore.ch6.brass': { title: 'Etched record, on brass', text: '02:40. `destroy`, from slate.\nLamps. Bridges, near end first. Mains. Weir.\n`Destroy complete! Resources: 412 destroyed.`\n\nScratched in the margin, by hand, level with *Bridges*:\n*Nobody is standing on any of it. I checked. Twice.*' },
    'lore.ch6.saying': { title: "Miners' saying", text: 'What went up last comes down first.\nAny fool can remember the going up.' },
    'lore.ch6.pipe': { title: 'On a pipe, in grease pencil', text: "Every bridge is a pipe tonight and they all point at the same beds.\nCan't stop water. Can stop it having anywhere to go.\nI.M." },
  },
  dialogue: {
    'ch6.nib.start': [nib('Down, the card said. It meant it.', 'worried')],
    'ch6.rusk.meet': [rusk("Don't look at me like that. Lamps need ore, and ore's down here.")],
    'ch6.rusk.slate': [rusk('Ottoline wrote to me. She says it was your slate.'), rusk("I'm holding a very large spanner. I'd like you to say something.")],
    'ch6.companion.defend': [nib("It wasn't them. I was *there*. And they don't talk. They build.", 'cross'), nib('So let them build, and *then* hit them.', 'alert')],
    'ch6.rusk.deal': [rusk("...All right. There's a lift shaft at the bottom, and a way out from there. It's all flooded."), rusk('Get the water out and I\'ll listen. Ladder\'s behind you.')],
    'ch6.rusk.meet_again': [rusk("Your lantern says it wasn't you. Your lantern would.")],
    'ch6.nib.shelf': [nib("It's the same down here. Everything's gone, and swept up after.", 'sad')],
    'ch6.rusk.bucket': [rusk('Get in one and stand still! Other one comes up, yours goes down!')],
    'ch6.rusk.order': [rusk("Lamps first. Then lifts. Then mains. That's not breakage."), rusk("That's how I'd do it. If I was being *careful*.")],
    'ch6.companion.helmets': [nib('All on their pegs. Nobody left in a hurry. Somebody sent them home early.', 'wonder')],
    'ch6.rusk.ahead': [rusk('I know a short way. No, you can\'t. You\'d have to be thinner.')],
    'ch6.rusk.drain_in': [rusk("Pump wants a main. It's asking for one that went eleven years ago.")],
    'ch6.rusk.drain_fail': [rusk('You built a lovely new pipe and then asked for the old one!'), nib('The main did get built, though. Look. It just needs *pointing at*.', 'calm')],
    'ch6.companion.drain_ok': [nib('It said "that one there", so it waited for it. Good manners, for a pump.', 'happy')],
    'ch6.nib.saying': [nib("That was under water this morning.", 'wonder')],
    'ch6.companion.ladder': [nib('Still here. Nobody wrote it down, so nobody took it.', 'wonder'), nib('Unlisted. Like some lanterns.', 'sad')],
    'ch6.companion.cut': [nib("The water came to here. Then there wasn't any more *here*.", 'worried')],
    'ch6.rusk.cage_in': [rusk("That's the lift shaft. That's lake, that is, all the way up."), rusk('It wants a pump, and then a lift. Page is on the hook.')],
    'ch6.companion.cage_in': [nib("Lift and pump on one page, and neither's been introduced.", 'calm')],
    'ch6.nib.note': [nib("There's a line in pencil between them. And a question mark.", 'calm')],
    'ch6.rusk.flood': [rusk("Lift's fine! Shaft's full of lake! Nobody told the lift!")],
    'ch6.rusk.slack': [rusk('It worked the *second* time. I\'m not riding "the second time".')],
    'ch6.nib.slack': [nib("The cable's just hanging there. It's not holding on to anything.", 'worried')],
    'ch6.nib.cycle': [nib('Now they\'re each waiting for the other. "After you." "No, after you."', 'worried')],
    'ch6.companion.edge': [nib("They never touch, and one still can't start without the other.", 'wonder'), nib("I'm not going to say anything about that.", 'sad')],
    'ch6.rusk.cage_ok': [rusk("Hear that cable? That's a cable that knows what it's holding.")],
    'ch6.companion.confess': [nib('I knew Idony. She said wait here and mind the slate. So I did.', 'sad'), nib("There's another thing. I'll tell you at the top.", 'worried'), nib("...I'll tell you near the top.", 'sad')],
    'ch6.companion.cache': [nib('She was down here. That night. Before she came home.', 'wonder'), nib('She had pipe dust on her sleeves. I told her off about the floor.', 'sad')],
    'ch6.rusk.landing': [rusk("Way out's behind that lot. We propped the roof for a week. Fifteen years ago.")],
    'ch6.rusk.removed': [rusk("Thirty-seven removed. That's one for every front door in Small Hours."), rusk('Nine minutes before the rest. She did them *first*.')],
    'ch6.companion.word': [nib('It says "removed". The others say "destroyed".', 'worried'), nib("I only mention it. I'm fussy about words.", 'sad')],
    'ch6.rusk.scaffold_in': [rusk("Scaffolds out. Floor stays. I'm particularly keen on the floor.")],
    'ch6.companion.scaffold_red': [nib("Four red. Three over there, and one... under us. It's under *us*.", 'alert')],
    'ch6.rusk.scaffold_no': [rusk("Good. You read it. You'd be amazed who doesn't.")],
    'ch6.rusk.scaffold_fail': [rusk("That was the floor! There's a ladder. Everyone uses the ladder once.")],
    'ch6.rusk.destroy': [rusk("Top to bottom, and we're still standing. I'd have charged for that.")],
    'ch6.nib.rise': [nib('That noise. That\'s water. That\'s *water*!', 'alert')],
    'ch6.rusk.rise': [rusk("Pump's had enough! It's not fast. Walk like you mean it!")],
    'ch6.nib.light': [nib("That's not a lamp. That's *outside*.", 'wonder')],
    'ch6.rusk.brass': [rusk('"Nobody is standing on any of it. I checked. Twice."'), rusk("You don't check twice if you're wrecking the place.")],
    'ch6.rusk.walked': [rusk('Bridges went near end first. She was walking in front of it.')],
    'ch6.companion.twice': [nib('That\'s in the log, at home. "I have counted twice."', 'sad'), nib('...I thought she meant the lamps.', 'sad'), nib("I watched her say yes to it. I've told everyone it was weather.", 'sad')],
    'ch6.companion.saw': [nib("I watched her tell the slate yes. I've told everyone it was weather.", 'sad')],
    'ch6.rusk.end': [rusk('Mains full of lake, all running one way. So she took away the mains.'), rusk("I'm still angry. I've just run out of people to aim it at.")],
    'ch6.rusk.sump_again': [rusk('Pipe first, then pump. Same page. The pump has to know *which* pipe.')],
    'ch6.rusk.cage_again': [rusk('Pump clears the shaft. Then the lift. Get the page to say so.')],
    'ch6.rusk.ride_again': [rusk("After you. I'll take the ladder. I like the ladder.")],
    'ch6.rusk.works_again': [rusk('Three scaffolds. One floor. All on the one page. Watch what goes red.')],
    'hint.ch6.drain': ["It's asking for a pipe with an old number on.", "You've got a new pipe right there on the page. Use *that*.", "Where the number is, point at the new main's own id. Don't copy it. Point."],
    'hint.ch6.cage': ['They both started at once. Only one of them minds the wet.', "If one thing uses another's name, it waits. The lift never mentions the pump.", "Where there's nothing to borrow, say outright what the lift depends on."],
    'hint.ch6.scaffold': ["Read it before you say yes. Count what's red.", "The floor's on the same page. So don't pull the *whole* page down.", 'Strike the three scaffolds off the page and leave the floor on it. Then apply.'],
  },
  report: { text: 'Taken down: 3 scaffolds. Still standing: one ladder, unlisted.\nHelmets on their pegs: all.', concepts: ['dependencies', 'destroy', 'state', 'plan', 'apply'], next: 'The high road.' },
}

/** Nib owes this before the terrace. Whoever read the brass has heard it already. */
function saw(c, g) { if (c.flags['spot:brass']) return; const s = g.director.scripts[0]; s.actions.splice(s.i, 0, { say: 'ch6.companion.saw' }, { wait: 1.4, blocks: true }) }
/** Rusk, asked again: what matters where she is standing. */
function chat(c, g) {
  const f = c.flags; const s = g.director.scripts[0]
  const id = f['ch6.s4'] ? 'destroy' : f['ch6.s3'] ? 'works_again' : f['ch6.s2'] ? c.solved.has('cage') ? 'ride_again' : 'cage_again' : f['ch6.s1'] ? 'sump_again' : 'meet_again'
  s.actions.splice(s.i, 0, { say: `ch6.rusk.${id}` })
}

const waited = ev => ev.ok && !!ev.steps?.some(s => s.action === 'create' && s.wave > 0)
defineEvidence('dependencies', { discovered: ev => Number(ev.chapter.slice(2)) >= 6 && (ev.summaries.some(s => /MainNotFound|ShaftFlooded|Cycle/.test(s)) || waited(ev)), applied: ev => ev.chapter === 'ch06' && waited(ev), mastered: ev => Number(ev.chapter.slice(2)) >= 7 && waited(ev) && !ev.hintTier })
defineEvidence('destroy', { applied: ev => ev.ok && !!ev.steps?.length && ev.steps.every(s => s.action === 'delete') })

export { chapter }
const level = compile(chapter, layouts.ch06)
level.entities = level.entities.flatMap(e => {
  if (e.id === 'bucket-a') return [{ id: 'buckets', type: 'buckets', x: 23, y: 27, top: 20, foot: 34, path: [[23, 20], [23, 34]] }]
  if (e.id === 'flood-0') return [{ id: 'sump-water', type: 'sump-water', x: e.x, y: e.y, w: e.w, h: e.h, shaft: 'upper-sump' }]
  if (e.id === 'rusk') return [{ ...e, type: 'spanner-npc' }]
  return [e]
})
export default level
