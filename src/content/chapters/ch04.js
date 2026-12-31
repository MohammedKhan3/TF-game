// Chapter 4: Broken Blueprint Factory (GAME_DESIGN.md 3.4, STORY_BIBLE.md 9.4). Geometry: configs/layouts.js. Truth: configs/ch04.js.
// `ch4.rusk.*`, `ch4.companion.*`, `ch4.thole.*` and `lore.*` are the story bible's; `ch4.nib.*` and `ch4.shop.*` are plain remarks written for the level.
import { alpha, clamp, glow, linear, smooth } from '../../engine/util.js'
import { factoryWall, louvres } from '../../world/art/ch04.js'
import { compile } from '../../world/compile.js'
import '../../world/toys/factory.js'
import '../../world/toys/vault.js'
import { correctionPlan, who } from '../configs/ch04.js'
import { needs, REACH } from '../configs/common.js'
import { openChapter } from '../configs/index.js'
import { at, lit, settled } from '../configs/geometry.js'
import { layouts } from '../configs/layouts.js'
import { defineEvidence } from '../evidence.js'

const L = layouts.ch04
const nib = (text, mood) => ({ who: 'nib', text, mood })
const rusk = (text, mood) => ({ who: 'rusk', text, mood })
const tube = text => ({ who: 'thole', text, mood: 'tube' })
const has = (g, ...f) => f.every(x => g.flags.has(x))
const lamp = (s, site) => at(s.cloud, 'reach_lamp', site)
const failed = (g, re, ws) => !!g.last && !g.last.ok && (!ws || g.last.ws === ws) && (g.last.summaries.some(x => re.test(x)) || g.last.details.some(x => re.test(x)))
const HALL = ['maud', 'isolde', 'piet', 'orrin', 'tamsin']
const hung = s => HALL.map(n => lamp(s, n)).filter(Boolean)
/** Bettany's own page, from a bad week: three struck off a list, and the lamps still counted. Only ever planned, on eight lamps as they were. */
const LIST = `${needs(REACH)}
locals {
  hooks = [1, 2, 4, 5, 6, 7, 8]
}

resource "reach_lamp" "line" {
  count = length(local.hooks)

  site       = "hook-\${local.hooks[count.index]}"
  brightness = 3
}
`
/** Lamps that keep their number and lose their hook. Read from a plan, never assumed: [{n, from, to}]; to is null for the one that is left over. */
const shifted = plan => {
  const row = (plan?.actions ?? []).filter(a => a.type === 'reach_lamp' && /\.line\[\d+\]$/.test(a.address))
  const swaps = row.filter(a => a.before && a.after && a.before.site !== a.after.site)
  return swaps.length ? [...swaps, ...row.filter(a => a.action === 'delete')].map(a => ({ n: Number(a.address.match(/\[(\d+)\]/)[1]) + 1, from: a.before.site, to: a.after?.site ?? null })) : []
}
const order = s => lit(s.cloud, 'isolde', 4) && lit(s.cloud, 'maud', 3) && lit(s.cloud, 'orrin', 7) && lit(s.cloud, 'tamsin', 6) && !lamp(s, 'piet')
const ride = (...pts) => (c, g) => g.world.byId.ride.go(pts, 260)
const stand = (x, y) => (c, g) => g.world.byId.ride.stand(x, y)
const close = (c, g) => { if (g.ui.slate.open) g.closeSlate() }
const hook = (x, y, name, reach, shelf) => ['f-hook', x, y, { name, reach, shelf }]

const chapter = {
  id: 'ch04', title: 'Broken Blueprint Factory', subtitle: 'Mind the belt. Mind the other belt.', year: '72',
  look: {
    palette: ['#2b1a14', '#a8432f', '#f08a3c', '#d8d2c4'], terrain: 'plate', weather: 'embers', darkness: 0.5,
    props: [
      ['f-notice', 1.5, 18.2], ['f-poster', 12.2, 17.2], ['f-lamp', 3, 9.7, { len: 3 }], ['f-lamp', 11.4, 9.7, { len: 2.4 }], ['f-lamp', 14.2, 9.7, { len: 1.6, r: 130 }],
      ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ['f-lamp', 11.6 + 8 * n + 3.9, 9.7, { len: 1.3, r: 150 }]),
      ['f-lamp', 81.5, 9.7, { len: 3 }], ['f-poster', 82, 18.6, { tilt: 0.03 }],
      hook(91, 20.7, 'MAUD', 3, [91, 23.2]), hook(95, 16.7, 'ISOLDE', 4, [95, 20.2]), hook(91, 12.7, 'PIET', 5, [91, 17.2]), hook(95, 21.3, 'ORRIN', 7, [95, 14.3]), hook(108.5, 17.3, 'TAMSIN', 0, [108.5, 11.3]),
      ['f-order', 88.5, 26], ['f-fire', 105.8, 26], ['f-lamp', 87, 0.8, { len: 15.5, r: 210 }],
      ['f-lectern', 101.5, 11], ['f-forty', 103, 11, { z: -1 }], ['f-lamp', 100.4, 0.8, { len: 5.4, r: 200 }], ['f-crate', 119, 11], ['f-lamp', 115, 0.8, { len: 5, r: 200 }],
      ['f-mark', 63, 24], ['f-record', 105.2, 8.4],
    ],
  },
  music: { mode: 'dorian', root: 'F', bpm: 96, bed: 'belts', voices: ['stamp'] },
  zones: [
    { id: 'lockers', rect: [0, 8, 15, 13], name: 'The lockers', zoom: 1.18, darkness: 0.4, ambience: 'indoor', floor: 'metal' },
    { id: 'line', rect: [15, 8, 64, 24], name: 'The lamp line', darkness: 0.5, ambience: 'indoor' },
    { id: 'after', rect: [79, 8, 5, 13], ambience: 'indoor' },
    { id: 'hall', rect: [84, 0, 14, 27], name: 'The hall', darkness: 0.52, ambience: 'indoor' },
    { id: 'gallery', rect: [98, 6, 8, 5.4], name: 'The gallery', zoom: 1.14, darkness: 0.46, ambience: 'indoor' },
    { id: 'attic', rect: [103, 0, 7, 5.3], name: 'The attic', zoom: 1.3, darkness: 0.6, ambience: 'indoor' },
    { id: 'dock', rect: [112, 1, 14, 11], name: 'Goods out', darkness: 0.4 },
  ],
  posts: { 'line-post': { ws: 'line', frame: [14, 11, 33, 13] }, 'hall-post': { ws: 'hall', frame: [84, 10.5, 16, 16] }, 'gallery-post': { ws: 'hall', frame: [90.5, 8, 26, 16] } },
  pages: { line: { label: 'line', chips: ['plan', 'apply', 'state list', 'validate', 'destroy'] }, hall: { label: 'hall', chips: ['init', 'plan', 'apply', 'state list', 'console'] } },
  bind: { ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(n => [`hook-${n}`, { entity: 'lamp', brief: true }])), ...Object.fromEntries(HALL.map(n => [n, { entity: 'lamp', brief: { maud: -1, piet: -1, isolde: 1, orrin: 1, tamsin: 1 }[n] }])) },
  entities: [
    { id: 'stamper-a', type: 'stamper', x: 6.1, y: 20, top: 14.4, lead: true, from: 4, to: 12, w: 1.7, h: 5 }, { id: 'stamper-b', type: 'stamper', x: 9.1, y: 20, top: 14.4, offset: 1.2, w: 1.7, h: 5 },
    { id: 'hoist', type: 'hoist', x: 34, y: 19, w: 3, h: 1, from: 32.4, to: 35.4, high: 10.6, when: c => !lamp(c.session, 'hook-3') },
    // Hook three emptied, the page still says eight: a few seconds later it is the shift that decides.
    { id: 'shiftbell', type: 'shiftbell', x: 14.72, y: 15.4, w: 1, h: 1, after: 9, when: c => !c.solved.has('row') && !lamp(c.session, 'hook-3') && !settled(c.session, 'line') },
    { id: 'numbers', type: 'number-tags', x: 0, y: 0, w: 1, h: 1, path: [[0, 0]] },
    { id: 'lift-key', type: 'keepsake', site: 'hook-6', x: 59.5, y: 21, w: 1, h: 1 },
    { id: 'ride', type: 'rider', who_: 'rusk', x: 0, y: 0, w: 1, h: 1 },
    { id: 'tee', type: 'scratch', site: 'tamsin', x: 108.5, y: 18, w: 1, h: 1 },
    { id: 'tube-hall', type: 'horn', x: 97.6, y: 26, f: 146.8, dir: -1 }, { id: 'tube-gallery', type: 'horn', x: 98.4, y: 9.7, f: 164.8, dir: 1 },
    { id: 'tholes-voice', type: 'voice', who: 'thole', x: 98, y: 11, w: 1, h: 1 },
  ],

  start: [count, ['card'], ['wait', 0.8], ['say', 'ch4.nib.loud'], ['quest', 'Somebody is shouting, past the stampers.']],
  spots: {
    lockers: { label: 'Look at the names', once: [['say', 'ch4.rusk.names'], ['bark', 'ch4.nib.lockers']] },
    notice: { label: 'Read', once: [['lore', 'lore.ch4.notice']] },
    rusk: { label: 'Talk to Bettany', once: [['say', 'ch4.rusk.meet'], ['say', 'ch4.companion.meet'], ['say', 'ch4.rusk.lamps'], ['quest', 'There is a page on the dock.']], again: [chat] },
    'line-post': { label: 'Slate dock', once: [['say', 'ch4.rusk.row'], ['quest', 'Pull number three.']] },
    bell: { label: 'Ring the shift bell', once: [ring] },
    key: { label: 'Look', once: [(c, g) => g.director.speak(c.flags['gone:lift-key'] ? 'ch4.nib.key_gone' : 'ch4.nib.key')] },
    order: { label: 'Read the order', once: [['lore', 'order'], ['say', 'ch4.rusk.order'], ['say', 'ch4.nib.order']] },
    'hall-post': { label: 'Slate dock', once: [['say', 'ch4.rusk.names_in'], ['quest', 'Hang them by name.']] },
    tag: { label: 'Copy the chalk', once: [['give', 'fragment.each'], ['give', 'fragment.tags'], ['bark', 'ch4.nib.chalk']] },
    catalogue: { label: 'Read', once: [['lore', 'lore.ch4.catalogue'], ['say', 'ch4.companion.catalogue']] },
    tamsin: { label: 'Look at the shelf', once: [['say', 'ch4.rusk.tamsin'], ['say', 'ch4.companion.tamsin'], ['say', 'ch4.rusk.hinge']] },
    'gallery-post': { label: 'Slate dock', once: [(c, g) => { if (!c.solved.has('order')) g.director.run([{ say: 'ch4.rusk.order_in' }, { quest: 'Piet has retired. Tamsin\u2019s hook wants a lamp.' }]) }] },
    letter: { label: 'Read', once: [['lore', 'lore.ch4.letter'], ['mood', 'sad'], ['say', 'ch4.companion.attic']] },
  },
  triggers: [
    { id: 'meet', rect: [10.7, 17, 2, 3.4], when: g => !has(g, 'spot:rusk'), do: [['flag', 'spot:rusk'], ['say', 'ch4.rusk.meet'], ['say', 'ch4.companion.meet'], ['say', 'ch4.rusk.lamps'], ['quest', 'There is a page on the dock.']] },
    { id: 'spark', rect: [26, 15, 5, 6], when: g => !g.done.has('row'), do: [['frame', [24, 9, 19, 12.5], 2], ['bark', 'ch4.nib.spark']] },
    { id: 'bench', rect: [79.4, 17, 4, 3.4], do: [['bark', 'ch4.nib.after']] },
    { id: 'hall', rect: [84.4, 22, 5, 4.4], when: g => !g.done.has('names'), do: [['frame', [84, 10, 17, 17], 2.6], ['bark', 'ch4.nib.hall'], ['quest', 'Four hooks, four names, and nobody home.']] },
    { id: 'gallery', rect: [98, 7, 5, 4.4], do: [['bark', 'ch4.nib.gallery'], ['quest', 'Bettany has something on her mind.']] },
    { id: 'thumb', rect: [103, 8, 1.2, 3.4], when: g => !g.done.has('order'), do: [['frame', [101, 7, 15, 13], 2.2], ['bark', 'ch4.nib.thumb']] },
    { id: 'dock', rect: [113, 8, 3, 3.4], when: g => g.done.has('again'), do: [['bark', 'ch4.nib.dock']] },
  ],
  on: [
    { event: 'applied', once: true, when: g => g.last.ws === 'line' && !!lamp(g.s, 'hook-3') && !lamp(g.s, 'hook-8'), do: [['say', 'ch4.rusk.last'], ['hush'], (c, g) => { if (!g.director.solved.has('row')) list(c, g) }] },
    // The player's own page moves the numbers along: then nobody has to tell a story about it.
    { event: 'command', once: true, when: g => g.last.ws === 'line' && g.last.ok && !g.last.cancelled && shifted(g.last.plan).length > 0 && !has(g, 'ch4.shift'), do: [['flag', 'ch4.shift'], (c, g) => tags(g, c.last.plan), ['say', 'ch4.rusk.shift'], ['say', 'ch4.companion.shift']] },
    { event: 'command', once: true, when: g => failed(g, /Invalid for_each argument/, 'line'), do: [['bark', 'ch4.shop.list']] },
    { event: 'command', once: true, when: g => failed(g, /Invalid combination of "count" and "for_each"/), do: [['bark', 'ch4.shop.both']] },
    { event: 'command', once: true, when: g => failed(g, /Invalid for_each argument/, 'hall'), do: [['bark', 'ch4.companion.names_fail']] },
    { event: 'command', once: true, when: g => failed(g, /SiteNotSurveyed/), do: [['bark', 'ch4.shop.hook']] },
    { event: 'command', once: true, when: g => failed(g, /lock file|not installed/), do: [['bark', 'ch4.shop.init']] },
    { event: 'command', once: true, when: g => failed(g, /NotEnoughInStore/) && !g.done.has('names'), do: [['bark', 'ch4.shop.oil']] },
    { event: 'command', once: true, when: g => failed(g, /NotEnoughInStore/) && g.done.has('names'), do: [['bark', 'ch4.rusk.order_fail']] },
    { event: 'command', once: true, when: g => g.last.ok && g.last.ws === 'hall' && g.last.plan?.actions.filter(a => a.action === 'create' && HALL.includes(a.after?.site)).length > 3, do: [['say', 'ch4.rusk.foreach']] },
    { event: 'applied', once: true, when: g => !g.done.has('names') && hung(g.s).length === 4 && new Set(hung(g.s).map(a => a.brightness)).size === 1, do: [['bark', 'ch4.companion.orrin']] },
    { event: 'applied', once: true, when: g => g.done.has('names') && !!lamp(g.s, 'tamsin') && !lit(g.s.cloud, 'tamsin', 6), do: [['bark', 'ch4.shop.short']] },
    { event: 'applied', once: true, when: g => order(g.s) && g.at.y > 12 && !g.done.has('order'), do: [['bark', 'ch4.shop.come'], ['quest', 'Up to the gallery. Bettany is calling.']] },
    { event: 'slate', once: true, when: g => has(g, 'corrected') && !g.done.has('again'), do: [['say', 'ch4.companion.book']] },
  ],
  puzzles: {
    row: { zone: 'line', bypass: [79.2, 17, 4.4, 3.4], solved: [['quest', null], moved, rowOk, ['beat', 2.4], ['hush'], list, ride([12.1, 12.6], [92.6, 12.6], [92.6, 26]), ['quest', 'Along the line, to the hall.']] },
    names: { zone: 'hall', bypass: [98, 8, 5, 3.4], solved: [['quest', null], stand(92.6, 26), ['say', 'ch4.rusk.names_ok'], ['beat', 2.4], ride([92.6, 9.8], [100.2, 9.8], [100.2, 11]), ['quest', 'Up, shelf by shelf.']] },
    attic: { zone: 'attic', here: [103, 0, 7, 5.3], bypass: [103.4, 2, 6, 3.4], room: 'attic', solved: [['sfx', 'secret'], ['bark', 'ch4.nib.attic']] },
    // It is lit; he takes it down; nobody asked him. STORY_BIBLE.md 9.4.
    order: { zone: 'gallery', here: [96, 1, 30, 10.6], solved: [
      ['quest', null], ['mood', 'wonder'], ['beat', 1.6], close, (c, g) => { if (!c.solved.has('names')) g.director.bypass('names') }, stand(100.2, 11), ['say', 'ch4.rusk.hook'], ride([104.6, 9.9], [106.9, 13.4], [107.3, 18.7]), ['frame', [98, 6.5, 18, 13.5], 2.6], tee, ['frame', [104, 12.6, 9, 7.6], 1.6], ['say', 'ch4.rusk.tee'], ['frame', [101, 8, 14, 11.5], 2],
      ['mood', 'alert'], ['sfx', 'error'], ['say', 'ch4.thole.notice'], ghost, ['bark', 'ch4.companion.red'], ['frame', [101, 8, 14, 11.5], 2.4], ['event', 'correction'], ['frame', [101, 8, 14, 11.5], 1.8], ['flag', 'corrected'], record,
      ['say', 'ch4.thole.done'], ['say', 'ch4.companion.instruct'], ['say', 'ch4.thole.instruct'], turned, ['wait', 0.8], ['say', 'ch4.rusk.gone'], ['quest', 'Put her lamp back.'], (c, g) => g.save(),
    ] },
    again: { zone: 'gallery', solved: [
      ['quest', null], ['beat', 1.4], close, ['frame', [101, 8, 14, 11.5], 1.8], ['say', 'ch4.rusk.again_ok'], ['wait', 4], ['say', 'ch4.thole.pause'], ['say', 'ch4.rusk.nail'], tee, ['frame', [104, 12.6, 9, 7.6], 1.8], ['mood', 'sad'], ['say', 'ch4.companion.kettle'],
      ride([107.3, 9.6], [117, 9.6], [117, 11]), ['quest', 'To the dock.'],
    ] },
  },
  hints: [
    { id: 'row', when: g => !g.done.has('row'), concept: 'count-for-each', mark: 'count', tiers: 'hint.ch4.row' },
    { id: 'walk', when: g => g.at.x < 84 && !g.done.has('names'), tiers: ['Seven lit and a tray over the gap. Walk along and mind the eighth step.', 'Wait for the tray to come to you. Then hop on, and off.'] },
    { id: 'names', when: g => !g.done.has('names'), concept: 'count-for-each', mark: 'for_each', tiers: 'hint.ch4.names' },
    { id: 'climb', when: g => g.at.y > 12 && !has(g, 'passed:gallery'), tiers: ['Up the shelves. Maud, Isolde, Piet, Orrin. In that order.'] },
    { id: 'order', when: g => !g.done.has('order') && !order(g.s), concept: 'count-for-each', mark: 'piet', tiers: 'hint.ch4.order' },
    { id: 'come', when: g => !g.done.has('order'), tiers: ['It\u2019s lit. Come up to the gallery and see.'] },
    { id: 'again', when: g => !g.done.has('again'), concept: 'state', tiers: 'hint.ch4.again' },
    { id: 'end', when: () => true, tiers: ['Over Tamsin\u2019s shelf, to the big door.'] },
  ],
  finale: [
    ['quest', null], ['nib', { look: [119, 10], mood: 'wonder' }], ['frame', [111, 3, 15, 9], 1.6], ['say', 'ch4.nib.crate'], ['nib', { look: null }], ['say', 'ch4.rusk.end'],
    (c, g) => { g.stats.hall = hung(c.session).length }, ['cinematic', 'by-name'], ['end', 'ch05'],
  ],
  restart: [['quest', 'Pull number three.'], (c, g) => g.world.byId.ride.stand(12.1, 20)],
  ends: g => g.done.has('again'),
  forget: ['ch4.shift', 'corrected', 'gone:lift-key', 'owner:lift-key', 'scratch:tee', 'at:rusk', 'passed:gallery', 'lamps', 'stamps'],

  items: {},
  fragments: {
    each: { title: 'A line of chalk', note: 'Bettany\u2019s. Under it, smaller: *for each WHAT, though.*' },
    tags: { title: 'Four brass tags on a ring', note: 'Name on one side, figure on the other.' },
  },
  lore: {
    'lore.ch4.notice': { title: 'Shift notice', text: 'Following the departure of Worker 3, Worker 4 is now Worker 3.\nWorker 4\u2019s wife has asked us to stop writing to her.' },
    'lore.ch4.catalogue': { title: 'Catalogue, page 40: ATTENDANT', text: 'Raised to order. Steady hands, sound judgement, arrives without a past. Allow one night on full mains. Without mains, allow patience.\n\n*Discontinued: customers kept apologising to them.*' },
    'lore.ch4.letter': { title: 'Tamsin to Bettany', text: 'You\u2019d like it here. Everybody\u2019s awake at the wrong time and nobody minds.\nSend a lamp. Not a number eleven. *Mine.*' },
    order: { title: 'Order for Small Hours', record: true, text: 'Thirty-seven lamps. One to a door, please, and each with its own name on.\n\nWenna Pike: not too bright, she works nights.\nJoss Arkwright: bright. He says he isn\u2019t afraid of the dark. Send it bright.\nTamsin Rusk: her sister knows.\n\n...and thirty-four more, all in the same careful hand.\n\nStamped across it: *QUANTITY 37. ADDRESS NOT FOUND.*' },
  },
  dialogue: {
    'ch4.rusk.meet': [rusk('Mind the belt. Mind the other belt. Who are you, and can you lift?')],
    'ch4.companion.meet': [nib('We\u2019re here about the lamps.', 'calm')],
    'ch4.rusk.lamps': [rusk('It\u2019s always about the lamps.')],
    'ch4.rusk.meet_again': [rusk('Still here? Good. Hold this. No, other hand. Never mind.')],
    'ch4.shop.line': { rotate: [rusk('Still here? Good. Hold this. No, other hand. Never mind.'), rusk('The page is on the dock. It runs the whole line. I only shout.'), rusk('Lamp three\u2019s been spitting since Tuesday.'), rusk('My key\u2019s on lamp six. If you see it, that\u2019s where it lives.'), rusk('I\u2019ve got soup on. If it boils over, that\u2019s your fault now.')] },
    'ch4.shop.hall': { rotate: [rusk('The reach is on the plate. Three, four, five, seven. Don\u2019t round up.'), rusk('Forty-four measures of oil in the whole building. The line drinks half.'), rusk('Isolde ran the kiln. Maud did the glass. They didn\u2019t speak, and it was the best glass we made.'), rusk('Those plates shut when there\u2019s light on them. Until then they\u2019re a hole.')] },
    'ch4.shop.gallery': { rotate: [rusk('Piet sends his regards. He\u2019s got chickens.'), rusk('Mind the edge. I\u2019ve fallen off it. Twice, same day.'), rusk('Is it cold up here? I can never tell. It\u2019s the gloves.')] },
    'ch4.shop.after': { rotate: [rusk('I\u2019m not looking at it. Tell me when it\u2019s lit.'), rusk('Go on. The page still says her name.')] },
    'ch4.shop.stamp': { rotate: [rusk('That\u2019s you done, then. Number eleven.'), rusk('Again? You\u2019ll go through the paint.'), rusk('It\u2019s only ink. It says it\u2019s only ink.'), nib('Do me! No. Don\u2019t. ...Do me?', 'happy')] },
    'ch4.shop.list': [rusk('That\u2019s a list. Lists have a first and a last. Tell it they\u2019re a *set*.')],
    'ch4.shop.both': [rusk('You can count them or you can call them. Not both at once. I\u2019ve tried.')],
    'ch4.shop.hook': [rusk('There\u2019s no hook called that. They\u2019re called what it says on them.')],
    'ch4.shop.init': [rusk('That page has never been opened. It doesn\u2019t know what a lamp *is*. Init it.')],
    'ch4.shop.oil': [rusk('Everybody at seven? With my oil? Only Orrin needs seven.')],
    'ch4.shop.short': [rusk('Bit short. Hers reaches further than that. She never sat near anything.')],
    'ch4.shop.come': [rusk('Is that... Come up. Come up here and look at this.')],
    'ch4.shop.horn': [rusk('Don\u2019t blow that. He *answers*.')],
    'ch4.rusk.names': [rusk('Tried numbers for people too. Got two resignations and a poem.')],
    'ch4.rusk.row': [rusk('One to eight. Number three\u2019s cracked, so pull three. Simple!')],
    'ch4.rusk.last': [rusk('That took the *last* one. There was nothing wrong with the last one.'), nib('Three\u2019s still up there. Spitting.', 'worried')],
    'ch4.rusk.list': [rusk('I struck three off a list, once. This is what it wanted to do.')],
    'ch4.rusk.shift': [rusk('Four thinks it\u2019s three. Five thinks it\u2019s four. All down the line, and the last one\u2019s in the bin.')],
    'ch4.companion.shift': [nib('Nobody moved, and everyone\u2019s somebody else. I hate it.', 'worried')],
    'ch4.rusk.bell': [rusk('That\u2019s the bell. Whatever\u2019s on the page, that\u2019s what you get.'), rusk('Don\u2019t argue with it. I\u2019ve tried.')],
    'ch4.rusk.key': [rusk('My key was on that! New lamp, no key. They never keep your *things*.')],
    'ch4.rusk.row_ok': [rusk('One gone and seven where I left them. Who taught you that?'), rusk('Don\u2019t tell me. I\u2019ll want to hire them.')],
    'ch4.rusk.row_new': [rusk('Three\u2019s out and the rest are lit. That\u2019ll do me.'), rusk('Some of those are new lamps on old hooks, mind. I knew the old ones.')],
    'ch4.rusk.names_in': [rusk('Four hooks, four people. They each want their own reach. Fussy, the lot.')],
    'ch4.companion.names_fail': [nib('It wants to know who\u2019s who, not who\u2019s first.', 'calm')],
    'ch4.companion.orrin': [nib('Orrin can\u2019t reach. I expect Orrin\u2019s used to that.', 'sad')],
    'ch4.rusk.foreach': [rusk('You\u2019ve put their names on.'), rusk('No. Good. Dust. It\u2019s a factory, there\u2019s dust.')],
    'ch4.rusk.names_ok': [rusk('Maud. Isolde. Piet. Orrin. All in, all lit.'), rusk('I used to say that every night at the gate.')],
    'ch4.companion.catalogue': [nib('\u201CArrives without a past.\u201D Well. That\u2019s just how they talk in catalogues.', 'worried'), nib('Put it back exactly where it was, would you?', 'worried')],
    'ch4.rusk.tamsin': [rusk('My sister\u2019s. She was in Small Hours. I keep getting the hinge wrong.', 'sad')],
    'ch4.companion.tamsin': [nib('There are forty of them, Bettany.', 'sad')],
    'ch4.rusk.hinge': [rusk('I *said* I keep getting it wrong.', 'cross')],
    'ch4.rusk.order': [rusk('Thirty-seven, all by name. The system wouldn\u2019t take names.')],
    'ch4.rusk.order_in': [rusk('Piet\u2019s retired. Sent a card and everything. So that\u2019s a measure of oil.'), rusk('There\u2019s a hook that never had its lamp. If you\u2019ve a minute.')],
    'ch4.rusk.order_fail': [rusk('There\u2019s only so much oil. Somebody has to go home first.')],
    'ch4.companion.attic': [nib('\u201CMine.\u201D With a line under it.', 'sad'), nib('We should get this one right, I think.', 'calm')],
    'ch4.rusk.hook': [rusk('Everybody else stayed put. Well, look at that.'), rusk('...Hang on. Hold the ladder.')],
    'ch4.rusk.tee': [rusk('T. So she\u2019ll know which.')],
    'ch4.thole.notice': [tube('Good evening. There is a lamp on a hook I have no name for.'), tube('Do stand clear. It is only a correction.')],
    'ch4.companion.red': [nib('That\u2019s red. We didn\u2019t say that. *We didn\u2019t say that!*', 'alert')],
    'ch4.thole.done': [tube('One destroyed. There is no Tamsin on the record.'), tube('Nobody was hurt. That is what a record is for.')],
    'ch4.companion.instruct': [nib('You said you didn\u2019t instruct any more!', 'cross')],
    'ch4.thole.instruct': [tube('That was not an instruction. It was a correction.')],
    'ch4.rusk.gone': [rusk('It was lit. It was lit for as long as it takes to climb down a ladder.', 'sad')],
    'ch4.companion.book': [nib('Our page never changed. He\u2019s got his own page, and the same book.', 'worried'), nib('I want to go last. Can we go last?', 'worried')],
    'ch4.rusk.again_ok': [rusk('TAMSIN. T, A, M. Write it *down*, you long streak of brass!', 'cross')],
    'ch4.thole.pause': [tube('I know the name, Miss Rusk.'), tube('I shall leave the hall be, tonight.')],
    'ch4.rusk.nail': [rusk('No T on it. Course not. It\u2019s a new one.', 'sad'), rusk('Hold the light, kettle. I\u2019ve got a nail.')],
    'ch4.companion.kettle': [nib('...I\u2019ll allow it. This once.', 'calm')],
    'ch4.rusk.end': [rusk('He\u2019ll be back with his page. I\u2019ll be here with my nail.'), rusk('If you\u2019re off to the archive, take a cushion. She doesn\u2019t get up.')],
    'ch4.nib.loud': [nib('IT\u2019S VERY LOUD.', 'alert'), nib('I like it.', 'happy')],
    'ch4.nib.lockers': [nib('Edda. Edda was three, and then two, and then Edda again.', 'calm')],
    'ch4.nib.spark': [nib('That one\u2019s cracked. It bites. Don\u2019t.', 'worried')],
    'ch4.nib.after': [nib('She went straight over our heads. On a *hook*.', 'wonder')],
    'ch4.nib.hall': [nib('Every hook\u2019s got a name on. And a number, for how far they like to see.', 'wonder')],
    'ch4.nib.chalk': [nib('Chalk, and four tags on a ring. Name one side, number the other.', 'calm')],
    'ch4.nib.key': [nib('That\u2019s a key, on a bit of ribbon. On *that* lamp.', 'calm')],
    'ch4.nib.key_gone': [nib('There was a key on it. It looks just like the old lamp. It isn\u2019t, though.', 'sad')],
    'ch4.nib.order': [nib('Wenna Pike works nights. Joss Arkwright isn\u2019t afraid of the dark.', 'wonder'), nib('Thirty-seven doors. That\u2019s not a *quantity*.', 'sad')],
    'ch4.nib.gallery': [nib('Look at the shelf. They\u2019re all the same lamp.', 'wonder')],
    'ch4.nib.thumb': [nib('The figure\u2019s worn off that one. Somebody\u2019s had their thumb on it for years.', 'sad')],
    'ch4.nib.attic': [nib('Seven, for Maud. She only wanted three. I bet she\u2019s thrilled.', 'happy')],
    'ch4.nib.dock': [nib('One crate. It\u2019s been packed the whole time.', 'worried')],
    'ch4.nib.crate': [nib('Thirty-seven pieces. \u201CTo:\u201D And then nothing.', 'sad'), rusk('It says there\u2019s no such address. I\u2019ve written it out nine times.')],
    'hint.ch4.row': ['Take one off the count and see who goes. It\u2019s not three.', 'They\u2019ve got places. They haven\u2019t got names.', 'Swap the count for a set of hook numbers, and leave three out of it.'],
    'hint.ch4.names': ['It won\u2019t take a list. Lists have an order. People don\u2019t.', 'Each of them wants a name *and* a reach.', 'Give it a map. Name on the left, how far on the right. It\u2019s all on the hooks.'],
    'hint.ch4.order': ['There\u2019s one too many up there for the oil.', 'Take a name out, put a name in. Don\u2019t touch the rest.', 'Piet\u2019s line goes, Tamsin\u2019s comes. The hook\u2019s worn, so measure it, or ask it.'],
    'hint.ch4.again': ['The page still says Tamsin. Only the world doesn\u2019t.', 'Ask for a plan. See what it thinks is missing.', 'Nothing to edit. Just apply our page again, and say yes.'],
  },
  cinematics: { 'by-name': { id: 'by-name', firm: true, mood: { density: 0.2, bright: 0.4 }, shots: [{ dur: 9, draw: byName }] } },
  report: { tally: s => `Lamps on their hooks: ${s.hall}. Hung twice: 1. One crate still has no address.`, concepts: ['count-for-each', 'plan', 'apply', 'data-sources', 'state'], next: 'The Archive. Bring a cushion.' },
}

/** Who hangs where at the start, to see later who was disturbed. */
function count(c) { c.flags.lamps = who(c.session) }
function moved(c, g) { const was = c.flags.lamps ?? {}; const now = who(c.session); if ([1, 2, 4, 5, 6, 7, 8].every(n => was[`hook-${n}`] && was[`hook-${n}`] === now[`hook-${n}`])) g.achieve('nobody_moved') }
/** Were they the same lamps all along? She can tell. */
function rowOk(c, g) { const was = c.flags.lamps ?? {}; const now = who(c.session); const row = [1, 2, 4, 5, 6, 7, 8].map(n => `hook-${n}`); if (now['hook-3'] || !row.every(h => now[h])) return; const same = row.every(h => was[h] === now[h]); next(g, { say: same ? 'ch4.rusk.row_ok' : 'ch4.rusk.row_new' }) }
const next = (g, ...a) => { const s = g.director.scripts[0]; s.actions.splice(s.i, 0, ...a) }
/** The numbers walk from hook to hook as a plan has it. */
function tags(g, plan) { g.world.byId.numbers.show(shifted(plan)) }
/** What her list would do to eight lamps: a real plan, made on a copy of the morning, shown over the real line. Once, and only if the player's own page has not shown it. */
function list(c, g) {
  if (c.flags['ch4.shift'] || (g.director.solved.has('row') && c.player.x > 40)) return
  const s = openChapter('ch04'); s.ws.line.setFile('main.tf', LIST); const { plan } = s.ws.line.run('terraform plan')
  g.world.setFlag('ch4.shift')
  const back = () => { g.cameraFrame = null; if (g.world.byId.numbers.on) { g.world.byId.numbers.show([]); g.world.clearPlan() } }
  next(g, { say: 'ch4.rusk.list' }, () => { g.ui.slate.bow(11) }, { hush: 8 }, () => { g.world.showPlan(plan); tags(g, plan) }, { camera: { x: 31, y: 11.5, w: 24, h: 12.4 }, time: 3.4, hold: true }, { say: 'ch4.rusk.shift' }, { camera: { x: 51, y: 11.5, w: 28, h: 12.4 }, time: 5, hold: true }, { hush: 6 }, back, { say: 'ch4.companion.shift' })
}
function ring(c, g) {
  g.world.byId.shiftbell.swing = 1
  g.audio.play('bell')
  g.director.run([...(c.flags.rung ? [] : [{ bark: 'ch4.rusk.bell' }]), { event: 'bell' }], true)
  c.flags.rung = true
}
function chat(c, g) { g.director.run([{ say: c.flags.corrected && !c.solved.has('again') ? 'ch4.shop.after' : c.solved.has('names') ? 'ch4.shop.gallery' : c.solved.has('row') ? 'ch4.shop.hall' : 'ch4.shop.line' }]) }
/** A letter in the glass belongs to this lamp, not to the hook. */
function tee(c, g) { const a = lamp(c.session, 'tamsin'); if (!a) return; g.world.setFlag('scratch:tee', { id: a.id }); g.world.scratching = { id: a.id, t: g.world.t + 0.4 }; g.audio.play('tick') }
function ghost(c, g) { const p = correctionPlan(c.session); if (p) g.world.showPlan(p) }
function record(c, g) { g.world.recordAt = g.world.t + 0.3; g.world.clearPlan() }
function turned(c, g) { const r = g.world.byId.rusk; r.watch = false; r.face = -1 }

/** Lamps let go of the line, one after another, and each finds the hook that has its name. The crate stays where it is. */
function byName(g, w, h, t, k) {
  g.fillStyle = linear(g, 0, 0, 0, h, ['#120806', '#2b1a14', '#4a2418']); g.fillRect(0, 0, w, h)
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w * 0.5, h * 1.05, h * 0.9, '#a8432f', 0.4); g.restore()
  g.fillStyle = '#160b08'; for (let i = 0; i < 7; i++) g.fillRect(w * (0.06 + i * 0.147) - 8, 0, 16, h)
  g.fillStyle = '#0c0503'; g.fillRect(0, h * 0.84, w, h * 0.16)
  g.strokeStyle = '#0c0503'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h * 0.2); g.lineTo(w, h * 0.2); g.stroke()
  const names = ['MAUD', 'ISOLDE', 'ORRIN', 'TAMSIN']
  g.textAlign = 'center'
  const lampShape = (x, y, on) => {
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 34 + on * 70, '#ffb95a', 0.2 + 0.6 * on); g.restore()
    g.fillStyle = '#1b100c'; g.beginPath(); g.moveTo(x - 13, y - 10); g.lineTo(x, y - 20); g.lineTo(x + 13, y - 10); g.fill(); g.fillRect(x - 9, y + 12, 18, 4); g.fillRect(x - 10, y - 10, 2.4, 23); g.fillRect(x + 7.6, y - 10, 2.4, 23)
    g.fillStyle = `rgba(255,222,160,${0.25 + 0.75 * on})`; g.fillRect(x - 6, y - 7, 12, 17)
  }
  names.forEach((n, i) => {
    const x0 = w * 0.1 + i * 54 + t * 5
    const x1 = w * (0.36 + i * 0.165)
    const y1 = h * (0.46 + (i % 2) * 0.1)
    const q = smooth(clamp((k - 0.1 - i * 0.13) / 0.22, 0, 1))
    const x = x0 + (x1 - x0) * q
    const y = h * 0.26 + (y1 - h * 0.26) * q - Math.sin(q * Math.PI) * h * 0.09
    g.strokeStyle = '#0c0503'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, h * 0.2); g.lineTo(x1, y1 - 22); g.stroke()
    const on = smooth(clamp((k - 0.32 - i * 0.13) * 9, 0, 1))
    g.fillStyle = alpha('#c9a463', 0.35 + 0.65 * on); g.fillRect(x1 - 38, y1 + 30, 76, 20); g.fillStyle = '#2a170c'; g.font = '700 13px "Arial Narrow", Impact, sans-serif'; g.fillText(n, x1, y1 + 45)
    lampShape(x, y, on)
    if (i === 3 && on > 0.4) { g.strokeStyle = '#5a2c10'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 4, y - 3.6); g.moveTo(x, y - 3); g.lineTo(x + 0.4, y + 7); g.stroke() }
  })
  const [cx, cy] = [w * 0.17, h * 0.84]
  g.fillStyle = linear(g, 0, cy - 86, 0, cy, ['#8a5d38', '#4a2f1c']); g.fillRect(cx - 62, cy - 86, 124, 86); g.strokeStyle = '#2a170c'; g.lineWidth = 2.4; g.strokeRect(cx - 61, cy - 85, 122, 84); g.beginPath(); for (const d of [-30, 0, 30]) { g.moveTo(cx + d, cy - 85); g.lineTo(cx + d, cy) } g.stroke()
  g.fillStyle = '#e2d8bf'; g.fillRect(cx - 40, cy - 58, 80, 32); g.fillStyle = '#4a2418'; g.font = '700 13px "Arial Narrow", Impact, sans-serif'; g.fillText('37 PIECES', cx, cy - 44); g.textAlign = 'left'; g.font = '11px Georgia, serif'; g.fillText('to:', cx - 33, cy - 31); g.fillStyle = 'rgba(74,36,24,.4)'; g.fillRect(cx - 18, cy - 31, 50, 1.4)
}

// What counts as understanding here (GAME_DESIGN.md 5.3).
const later = (ev, n) => Number(ev.chapter.slice(2)) >= n
defineEvidence('count-for-each', {
  discovered: ev => ev.chapter === 'ch04' && (ev.plan?.actions ?? []).some(a => a.action !== 'no-op' && /^reach_lamp\.\w+\[/.test(a.address)),
  applied: (ev, m, c) => ev.chapter === 'ch04' && ev.ws === 'line' && ev.ok && !lamp(c.session, 'hook-3') && [1, 2, 4, 5, 6, 7, 8].every(n => lamp(c.session, `hook-${n}`)) && settled(c.session, 'line'),
})
defineEvidence('data-sources', { mastered: ev => ev.chapter === 'ch04' && ev.ok && !!ev.steps?.some(q => q.attrs?.site === 'tamsin') && !!ev.plan?.actions.some(a => a.mode === 'data') })
defineEvidence('locals', { mastered: (ev, m, c) => later(ev, 4) && ev.ok && !!ev.steps?.length && Object.values(c.ws?.files ?? {}).some(t => /^locals\s*\{/m.test(t) && /\blocal\.\w+/.test(t)) })

export { chapter }
const built = compile(chapter, { ...L, trays: [] })
for (const [id, x] of [['rusk', 12.1], ['line-post', 13.62], ['bell', 14.72]]) built.entities.find(e => e.id === id).x = x // three things on three tiles
// `again` counts only after his correction; before it the same goal is `order`.
built.puzzles.find(p => p.id === 'again').when = c => !!c.flags.corrected
const correction = built.puzzles.find(p => p.id === 'order').do
built.triggers.push(
  { id: 'shift', on: 'shift', once: false, do: [ring] },
  { id: 'stamped', on: 'stamped', once: false, if: c => !c.solved.has('row'), do: [{ bark: 'ch4.shop.stamp', fresh: true }] },
  { id: 'key-falls', on: 'keepsake', do: [{ bark: 'ch4.rusk.key', keep: true, lasting: true }] },
  { id: 'horn', on: 'horn', if: c => !c.flags.corrected, do: [{ bark: 'ch4.shop.horn', fresh: true }] },
  // Left in the middle of it, in a save that does not know how far it had come: it happens again from the top, once.
  { id: 'resume-correction', on: 'resume', once: false, if: c => c.solved.has('order') && !c.flags.corrected && !c.game.director.scripts.length, do: correction },
)
export default Object.assign(built, { behind: factoryWall, shelf: louvres })
