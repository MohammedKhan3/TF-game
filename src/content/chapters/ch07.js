// Chapter 7: Module Citadel. Drama and dressing (GAME_DESIGN.md 3.7, STORY_BIBLE.md 5). Geometry: configs/layouts.js. Truth: configs/ch07.js.
// Four wings built from one list, so that they cannot help being the same. At the end of the road somebody stops being an echo.
import { at, objects } from '../configs/geometry.js'
import { chapters } from '../configs/index.js'
import { layouts } from '../configs/layouts.js'
import { defineEvidence } from '../evidence.js'
import { compile } from '../../world/compile.js'
import { BANNERS, LIGHT, PAINT, WINGS } from '../../world/art/ch07.js'
import '../../world/toys/citadel.js'
import '../../world/toys/vault.js'

const nib = (text, mood) => ({ who: 'nib', text, mood })
const thole = (text, mood) => ({ who: 'thole', text, mood })
const tube = text => ({ who: 'thole', text, mood: 'tube' })
const ottoline = text => ({ who: 'ottoline', text })
const has = (g, ...f) => f.every(x => g.flags.has(x))
const said = (g, re) => !!g.last && !g.last.ok && g.last.summaries.some(s => re.test(s))
const SITES = WINGS.map(w => `${w.id}-wing`)
const tower = (s, wing) => at(s.cloud, 'reach_tower', `${wing}-wing`)
const level = s => WINGS.every(w => tower(s, w.id)?.deck === 14)
const mended = s => objects(s.cloud, 'reach_tower').filter(a => a.deck === 14 && a.mortar === 'lime').length
/** Towers in the book that came from the drawing, and those written out by hand. */
const book = s => { const r = (s.ws.citadel.state?.resources ?? []).filter(q => q.type === 'reach_tower'); const n = f => r.filter(f).reduce((k, q) => k + q.instances.length, 0); return { asked: n(q => q.module), copied: n(q => !q.module) } }
const called = g => (g.last?.plan?.actions ?? []).filter(a => a.type === 'reach_tower' && /^module\./.test(a.address) && a.action !== 'delete').length
const fell = last => !!last?.steps?.some(q => q.type === 'reach_tower' && q.action === 'delete')
const close = (c, g) => g.closeSlate()
/** Runs more of the scene from here: what is said may depend on what the player has seen. */
const then = f => (c, g) => { const s = g.director.scripts[0]; s.actions.splice(s.i, 0, ...f(c, g)) }

/** One wing. x0, y0: where its tower stands; nothing here knows which wing it is, except the last line. */
const wing = ({ x: x0, y: y0, id }, i) => [
  ['c-banner', x0 - 1.5, y0 - 9.4, { fall: 'ch7.down' }], ...(id === 'west' ? [] : [['c-banner', x0 + 10, y0 - 7.3, { fall: 'ch7.down' }]]),
  ['c-bust', x0 - 1.4, y0 - 6, { whole: id === 'west' }], ['c-rule', x0 + 8.6, y0, { n: 14 - [0, 2, 4, 1][i] }],
  ...(id === 'west' ? [] : [['c-stool', x0 + 10.6, y0], ['c-hedge', x0 - 5.6, y0, { n: 1 }]]),
]
const MEET = [
  ['flag', 'spot:thole'], ['quest', null], ['nib', { mood: 'alert' }], ['frame', [112, 4, 20, 12], 1.4], ['say', 'ch7.thole.face'], ['wait', 0.7], ['say', 'ch7.companion.face'], ['wait', 0.5],
  then(c => [{ say: c.flags['spot:trophies'] ? 'ch7.thole.knows' : 'ch7.thole.record' }]), ['say', 'ch7.thole.blame'], ['nib', { mood: 'sad' }], ['quest', 'There is a folder on his shelf.'],
]

const chapter = {
  id: 'ch07', title: 'Module Citadel', subtitle: 'Every wing is this wing.', year: '72',
  look: {
    palette: ['#e9e4da', '#9aa5b1', '#c1121f', '#2d3e50'], theme: 'citadel', terrain: 'ashlar', weather: 'petals', darkness: 0.04,
    props: [
      ...WINGS.flatMap(wing),
      ['c-hedge', 3, 28, { n: 2 }], ['c-plan', 10.5, 28], ['c-plinth', 14.7, 28, { n: 0 }], ['c-plinth', 43.6, 26, { n: 2 }], ['c-plinth', 68.6, 24, { n: 4 }], ['c-plinth', 105, 27, { n: 1 }],
      ['c-portraits', 74.5, 23.7], ['c-hedge', 34, 28, { n: 3 }], ['c-hedge', 63.4, 26, { n: 3 }],
      // Trophy room, under a roof of its own
      ['c-trophies', 90.5, 8],
      // The terrace: somebody lives here
      ['c-rug', 120.4, 14], ['c-chair', 120.6, 14], ['c-table', 119, 14], ['c-shelf', 122.6, 14], ['c-folder', 122.8, 14, { until: 'spot:folder' }], ['c-hedge', 115.6, 14, { n: 1 }], ['c-hedge', 131, 14, { n: 1 }],
    ],
  },
  wear: { coat: 'ch7.dressed', slate: 'ch7.dressed' },
  music: { mode: 'lydian', root: 'D', bpm: 58, bed: 'wind', voices: ['bell'] },
  zones: [
    { id: 'north', rect: [0, 13, 38, 16], name: 'The north wing', floor: 'stone' },
    { id: 'east', rect: [38, 15, 29.4, 12], name: 'The east wing', floor: 'stone' },
    { id: 'south', rect: [67.6, 15, 18.4, 10], name: 'The south wing', floor: 'stone' },
    { id: 'west', rect: [103, 15, 11, 13], name: 'The west wing', floor: 'stone' },
    { id: 'high', rect: [24, 8.6, 90, 6], name: 'The high road', zoom: 0.92, floor: 'stone' },
    { id: 'trophies', rect: [87, 5, 6, 3.4], darkness: 0.4, ambience: 'indoor', zoom: 1.3, floor: 'stone' },
    { id: 'terrace', rect: [115, 4, 17, 11], name: 'The terrace', ambience: 'indoor', zoom: 1.12, floor: 'stone' },
  ],
  posts: { 'court-post': { ws: 'citadel', frame: [6, 8, 34, 21] }, 'terrace-post': { ws: 'next', frame: [114, 4, 18, 11] } },
  pages: { citadel: { label: 'citadel', chips: ['init', 'plan', 'apply', 'validate', 'state list'] }, next: { label: 'next', chips: ['init', 'plan', 'state list'], hidden: true, locked: 'spot:folder' } },
  bind: {
    ...Object.fromEntries(SITES.map(s => [s, { entity: 'tower', citadel: true }])),
    'north-east': { entity: 'gate', road: true }, 'east-south': { entity: 'gate', road: true }, 'south-west': { entity: 'gate', road: true },
  },
  entities: [
    { id: 'echo', type: 'wing-echo', x: 0, y: 0, w: 1, h: 1, path: [[0, 0]], slabs: WINGS.map(w => [w.x - 7, w.y - 2.6]), rise: 3.4 },
    ...WINGS.map(w => ({ id: `lever-${w.id}`, type: 'echo-lever', x: w.x + 7.2, y: w.y })),
    ...WINGS.slice(0, 3).map((w, i) => ({ id: `horn-${w.id}`, type: 'horn', x: w.x + 9.6 - (i === 2 ? 1 : 0), y: w.y, f: [146.8, 185, 220][i], dir: -1, silent: true })),
    { id: 'horn-gate', type: 'horn', x: 6.5, y: 28, f: 146.8, dir: 1, silent: true }, { id: 'horn-road', type: 'horn', x: 90, y: 10.8, f: 293.7, dir: 1, silent: true }, { id: 'horn-terrace', type: 'horn', x: 129.8, y: 14, f: 146.8, dir: -1, silent: true },
    { id: 'tholes-voice', type: 'voice', who: 'thole', x: 6, y: 28, w: 1, h: 1 },
    { id: 'evening', type: 'evening', x: 0, y: 0, w: 1, h: 1, flag: 'ch7.turned', dark: 0.42 },
    { id: 'letter-falls', type: 'falling-paper', x: 95.2, y: 14, w: 1, h: 1, flag: 'ch7.letter', drop: 4 },
  ],

  start: [['flag', 'ch7.dressed'], ['nib', { mood: 'calm' }], ['wait', 0.8], ['card'], ['say', 'ch7.nib.start'], ['quest', 'There is a brass horn by the door.']],
  restart: [['quest', 'Four towers, four different mistakes.']],
  spots: {
    tube: { label: 'Listen', once: [['say', 'ch7.thole.welcome'], ['bark', 'ch7.nib.same'], ['quest', 'Four towers, four different mistakes.']], again: [then(c => [{ say: c.flags['ch7.told'] ? 'ch7.nib.empty' : c.flags.again ? 'ch7.tube.plain' : 'ch7.thole.welcome_again' }, { flag: 'again' }])] },
    map: { label: 'Look', once: [['say', 'ch7.companion.map']] },
    'court-post': { label: 'Slate dock', once: [['frame', [8, 7, 108, 22], 3.4], ['say', 'ch7.companion.level_in']] },
    plinth: { label: 'Look', once: [['say', 'ch7.companion.plinth']] },
    crack: { label: 'Look at the crack', once: [['say', 'ch7.thole.crack']] },
    call: { label: 'Take', once: [['give', 'fragment.call'], ['bark', 'ch7.nib.call']] },
    mason: { label: 'Read', once: [['lore', 'lore.ch7.mason'], ['bark', 'ch7.nib.mason']] },
    portraits: { label: 'Look', once: [['say', 'ch7.companion.portraits']] },
    'gate-card': { label: 'Take', once: [['give', 'fragment.gate'], ['bark', 'ch7.companion.road_in']] },
    trophies: { label: 'Read', once: [(c, g) => g.director.check(), ['lore', 'lore.ch7.record'], ['mood', 'worried'], ['say', 'ch7.companion.trophies']], again: [['lore', 'lore.ch7.record']] },
    thole: { label: 'Talk to Casimir', once: MEET, again: [then(c => [{ say: c.flags['spot:folder'] ? 'ch7.thole.plain' : 'ch7.thole.again' }])] },
    folder: { label: 'Take the folder', when: g => has(g, 'spot:thole') && !has(g, 'spot:folder'), once: [['say', 'ch7.thole.shelf'], ['event', 'takeCaretaker'], ['lore', 'lore.ch7.caretaker'], ['nib', { mood: 'sad' }], ['say', 'ch7.companion.folder'], ['quest', 'There was a folder that would not open.']] },
    'terrace-post': { label: 'Slate dock', when: g => has(g, 'spot:folder') && !has(g, 'ch7.turn'), once: [['say', 'ch7.companion.next_in']] },
  },
  triggers: [
    { id: 'second', rect: [40, 22, 5, 4], do: [['bark', 'ch7.companion.wings']] },
    { id: 'third', rect: [68, 20, 2, 4], do: [['bark', 'ch7.nib.third']] },
    { id: 'chasm', rect: [84.4, 20, 1.6, 4], when: g => !g.done.has('road'), do: [['frame', [80, 6, 36, 24], 2.4], ['bark', 'ch7.nib.chasm']] },
    { id: 'high', rect: [26, 11, 6, 3.4], when: g => g.done.has('road'), do: [['bark', 'ch7.nib.high']] },
    { id: 'letter', rect: [92, 10, 4, 4.4], when: g => g.done.has('road'), do: [['flag', 'ch7.letter'], ['sfx', 'paper'], ['wait', 2.4], ['say', 'ch7.ottoline.letter'], ['nib', { mood: 'worried' }], ['say', 'ch7.companion.letter'], ['quest', 'Somebody is waiting on the terrace.']] },
    { id: 'west', rect: [106, 10, 5, 4.4], when: g => g.done.has('road'), do: [['bark', 'ch7.nib.west']] },
    { id: 'meet', rect: [117, 10, 1.6, 4.4], when: g => !has(g, 'spot:thole'), do: MEET },
  ],
  on: [
    { event: 'command', once: true, when: g => said(g, /Module not installed/) && g.last.ws === 'citadel', do: [['bark', 'ch7.companion.notinstalled']] },
    { event: 'command', once: true, when: g => said(g, /Unsupported argument/) && !g.done.has('level'), do: [['bark', 'ch7.companion.level_fail']] },
    { event: 'command', once: true, when: g => said(g, /Missing required argument/) && g.last.ws === 'citadel', do: [['bark', 'ch7.nib.blank']] },
    { event: 'command', once: true, when: g => said(g, /Unsupported attribute/), do: [['bark', 'ch7.companion.road_fail']] },
    { event: 'command', once: true, when: g => said(g, /NowhereToOpen/), do: [['bark', 'ch7.nib.nowhere']] },
    { event: 'command', once: true, when: g => g.last.ws === 'next' && !g.last.ok, do: [['bark', 'ch7.companion.next_fail']] },
    { event: 'command', once: true, when: g => g.last.ok && called(g) >= 2 && g.last.plan.actions.filter(a => a.type === 'reach_tower' && a.action === 'delete').length > 1, do: [['nib', { mood: 'alert' }], ['bark', 'ch7.nib.four_red']] },
    { event: 'command', once: true, when: g => g.last.ok && called(g) >= 2, do: [['bark', 'ch7.companion.module']] },
    { event: 'applied', once: true, when: g => !level(g.s) && book(g.s).copied >= 3 && mended(g.s) === 3, do: [['nib', { mood: 'sad' }], ['bark', 'ch7.companion.yawn']] },
    { event: 'applied', once: false, when: g => fell(g.last), do: [['flag', 'ch7.fell'], ['shake', 0.6]] },
    { event: 'applied', once: true, when: g => !level(g.s) && book(g.s).asked === 4 && new Set(objects(g.s.cloud, 'reach_tower').map(a => a.height)).size === 1, do: [['bark', 'ch7.nib.uneven']] },
    { event: 'applied', once: true, when: g => !level(g.s) && book(g.s).asked === 4 && objects(g.s.cloud, 'reach_tower').every(a => a.mortar === 'sand'), do: [['bark', 'ch7.nib.crack']] },
    { event: 'applied', once: false, when: g => (tower(g.s, 'south')?.deck ?? 0) === 18 && !has(g, 'spot:trophies'), do: [['bark', 'ch7.nib.tall']] },
  ],
  puzzles: {
    level: { zone: 'north', solved: [
      ['quest', null], ['mood', 'happy'], ['frame', [10, 6, 106, 22], 3], ['say', 'ch7.companion.level_ok'],
      then((c, g) => { const b = book(c.session); if (b.asked === 4 && !c.flags['ch7.fell'] && !fell(c.last)) g.achieve('standing'); return b.asked === 4 && mended(c.session) === 4 ? [{ bark: 'ch7.companion.fixed' }] : [] }), ['beat', 1.6], ['quest', 'Each tower must tell the next where it is.'],
    ] },
    road: { zone: 'south', solved: [['quest', null], ['mood', 'wonder'], ['sfx', 'thud'], ['frame', [20, 6, 98, 20], 2.8], ['say', 'ch7.companion.road_ok'], ['beat', 1.4], ['quest', 'Up a ladder, and along the high road.']] },
    next: { zone: 'terrace', solved: [
      ['quest', null], ['mood', 'sad'], ['beat', 3], close, ['wait', 0.8], ['say', 'ch7.companion.next'], ['wait', 1], ['say', 'ch7.companion.new'], ['cinematic', 'light'], ['say', 'ch7.companion.light'],
      ['flag', 'ch7.turn'], ['nib', { to: [126.4, 11.8], look: [127, 10] }], ['quest', 'The slate still faces the room.'], (c, g) => g.save(),
    ] },
  },
  hints: [
    { id: 'tube', when: g => !has(g, 'spot:court-post') && g.at.x < 11, tiers: ['The slate dock is just past the plan of the place.'] },
    { id: 'level', when: g => !g.done.has('level'), concept: 'modules', mark: 'height', tiers: 'hint.ch7.level' },
    { id: 'road', when: g => !g.done.has('road'), concept: 'modules', mark: 'module', tiers: 'hint.ch7.road' },
    { id: 'climb', when: g => g.at.x < 114, tiers: ['Every tower has a ladder up the middle.', 'Up the nearest one, then along the top towards the west wing. The gate is open now.'] },
    { id: 'meet', when: g => !has(g, 'spot:folder'), tiers: ['He is standing right there. And then the shelf behind him.'] },
    { id: 'next', when: g => !g.done.has('next'), concept: 'modules', mark: 'source', tiers: 'hint.ch7.next' },
    { id: 'turn', when: g => !has(g, 'ch7.turned'), tiers: ['It used to face a window. There is a window here.'] },
    { id: 'end', when: () => true, tiers: ['There is a horn at the far end. It is making a noise.'] },
  ],
  finale: [
    ['quest', null], ['nib', { look: [120.6, 13], mood: 'worried' }], ['frame', [112, 4, 20, 12], 1.8], ['say', 'ch7.thole.resolve'], ['wait', 0.5], ['flag', 'ch7.down'], ['cinematic', 'banners'], ['nib', { look: null }], ['say', 'ch7.companion.end'], ['end', 'ch08'],
  ],
  ends: g => has(g, 'ch7.told'),
  forget: ['ch7.fell', 'ch7.turn', 'ch7.turned', 'ch7.told', 'ch7.letter', 'ch7.down', 'spot:folder', 'spot:thole', 'spot:terrace-post'],
  cinematics: { light: { ...LIGHT, firm: true }, banners: { ...BANNERS, firm: true } },
  fragments: { call: { title: 'A requisition slip', note: '"As drawn." The rest of the form is gaps.' }, gate: { title: 'A card on a gate-post', note: 'From: ____. Opens to: ____.' }, moved: { title: 'A removal form', note: '"Same thing. New place in the book."' } },
  lore: {
    'lore.ch7.mason': { title: "Mason's note", text: 'They asked why all four towers have the crack.\n\nBecause the *drawing* has the crack.\n\nMend the drawing.' },
    'lore.ch7.record': { title: 'Correction record, year 61, dusk', record: true, text: '~ crest = 14 -> 9\n\nWho: thole@core\nApproved: automatically\nRead by:' },
    'lore.ch7.caretaker': { title: 'Description, modules/caretaker', text: "One caretaker. Don't give them my reasons; they'll spend their life being loyal to them. Give them a slate and somewhere to walk.\n\nThere'll be no mains after tonight. By one lamp at a window I make it eleven years. Sorry about that, too.\n\ncoat: ochre, too large\nslate: cracked\npurpose:" },
  },
  dialogue: {
    'ch7.nib.start': [nib("It's very *clean*. Wipe your feet. Wipe mine.", 'wonder')],
    'ch7.thole.welcome': [tube("You'll find it easy to navigate. Every wing is the same wing.")],
    'ch7.thole.welcome_again': [tube('I am on the terrace. There is no hurry. There is, in fact, no road.')],
    'ch7.tube.plain': { rotate: [tube('The slate dock is beside the north tower.'), tube('Please use the stairs. No. There are no stairs. Use the ladder.'), tube('I had the hedges measured.'), tube('Is that lantern speaking? It is not entered under *speaking*.')] },
    'ch7.nib.empty': [nib('Nobody. Just the wind, being the same wind.', 'sad')],
    'ch7.nib.same': [nib('That was a nice thing to say, and I hated it.', 'worried')],
    'ch7.companion.map': [nib('YOU ARE HERE. And here. And here, and here. *Pick* one.', 'worried')],
    'ch7.companion.plinth': [nib('Same stone, different steps. The ground never read the drawing.', 'calm')],
    'ch7.companion.wings': [nib("We've been here. No, we haven't. I miss the mine.", 'worried')],
    'ch7.nib.third': [nib("If there's a hedge round this corner, I'm going to scream. ...There's a hedge.", 'worried')],
    'ch7.nib.chasm': [nib('And one more on the other side. The only way over is up *there*.', 'calm')],
    'ch7.companion.level_in': [nib("Four towers, all meant to meet up there. They've been missing each other for years.", 'calm')],
    'ch7.thole.crack': [tube('Four towers, copied by hand. Four sets of mistakes. Mine.')],
    'ch7.nib.call': [nib('An order form for a tower. "As drawn." You just say *where*.', 'calm')],
    'ch7.nib.mason': [nib('I like whoever wrote that.', 'happy')],
    'ch7.companion.level_fail': [nib("The drawing's got no gap to write that in. It thinks every wing's the same.", 'worried')],
    'ch7.nib.blank': [nib('There\'s a gap in the drawing, and nobody\'s filled it in for that one.', 'calm')],
    'ch7.companion.notinstalled': [nib("It's never met that drawing. It'll want introducing first. You know the word.", 'calm')],
    'ch7.companion.yawn': [nib("One more after this. Unless anyone's got a better idea. No? Fine.", 'sad')],
    'ch7.companion.module': [nib('One drawing, and you just keep *asking* it. Cheeky.', 'happy')],
    'ch7.nib.four_red': [nib("It's knocking all four down first. New names, so it thinks they're new towers.", 'alert')],
    'ch7.nib.uneven': [nib('All the same height! On four different floors. So, not the same at all.', 'worried')],
    'ch7.nib.crack': [nib("There's the crack again. Same place, four times. It's in the *drawing*.", 'worried')],
    'ch7.nib.tall': [nib("The south one's gone right past the road. There's a *door* up there.", 'wonder')],
    'ch7.companion.level_ok': [nib('Four tops, one line. You could roll an egg along that.', 'happy')],
    'ch7.companion.fixed': [nib("That crack's gone. And that one. And *that* one. We only mended a drawing. Somebody tell people.", 'happy')],
    'ch7.companion.portraits': [nib("Two brothers. One's finished.", 'calm'), nib('The other one stops at the collar.', 'sad')],
    'ch7.companion.road_in': [nib("A gate wants to know what's on each side of it. Sensible. I would.", 'calm')],
    'ch7.companion.road_fail': [nib("The tower knows its own name. It just isn't *telling* anyone.", 'calm')],
    'ch7.nib.nowhere': [nib("That's what the wing's called. The gate wants the *tower*.", 'worried')],
    'ch7.companion.road_ok': [nib('Click, click, click. All the way across. After you. No, really.', 'happy')],
    'ch7.nib.high': [nib('Oh, look at it! You can see the *lake* from here. You can see where everything was.', 'wonder')],
    'ch7.nib.west': [nib("Last one. He'll be just through there. Do I look all right?", 'worried')],
    'ch7.companion.trophies': [nib('Refused, refused, refused. In a *trophy* case.', 'cross'), nib('And that last one. "Read by", and then nobody.', 'sad')],
    'ch7.nib.echo': [nib('You pulled one. *Four* went.', 'wonder')],
    'ch7.nib.bust1': [nib("Somebody important. There's a bit off his nose.", 'calm')],
    'ch7.nib.bust2': [nib('Him again. Same bit, off the same nose.', 'worried')],
    'ch7.nib.bust3': [nib('Same nose. They *copied the chip*.', 'worried')],
    'ch7.nib.bust4': [nib("This one's got all of his nose! ...I don't trust him.", 'alert')],
    'ch7.nib.clock': [nib('Twenty to three. The others all say ten to ten.', 'wonder'), nib("That's when it went quiet, at home. Somebody stopped this one *on purpose*.", 'sad')],
    'ch7.ottoline.letter': [ottoline('Four hundred and twelve destroyed. Four hundred and forty-nine to add.'), ottoline('I have done the subtraction eleven times. It will not come out as nothing.')],
    'ch7.companion.letter': [nib('Thirty-seven over. The ones she *removed*.', 'worried'), nib("So those never... No. Keep walking. I can't think and hover.", 'alert')],
    'ch7.thole.face': [thole('At last. Idony, I owe you...'), thole("No. Forgive me. You're not her. You are nothing like her.")],
    'ch7.companion.face': [nib("No. They're not. I've been meaning to bring that up.", 'worried')],
    'ch7.thole.record': [thole('I resumed it at dusk. I had a dinner. I did not read the plan.'), thole('It took the Weir from fourteen to nine. The lake stood at twelve.')],
    'ch7.thole.knows': [thole('You have seen the blank, then. I had a dinner. I did not read it.'), thole('It took the Weir from fourteen to nine. The lake stood at twelve.')],
    'ch7.thole.blame': [thole('They said "storm", and I let them. Then "Idony", and I let them.')],
    'ch7.thole.shelf': [thole('Take what is hers. She drew it, and I only kept it.'), thole('There is a book beside it I have never opened. I know which year it is.')],
    'ch7.thole.again': [thole('I owe Miss Rusk a lamp. I find I cannot get past that one, either.')],
    'ch7.thole.plain': { rotate: [thole('The dock is by the window. Mind the rug.'), thole('My brother painted. He was going to finish it that spring.'), thole('I have not had a visitor. I am not sure what one does.')] },
    'ch7.companion.folder': [nib("Coat. Slate. Purpose. That's all there's room for.", 'calm'), nib("There's no line for what you remember. She'd have put one in, if there was anything.", 'sad')],
    'ch7.companion.next_in': [nib("It's looking for the drawing in the old place. It could be told.", 'worried'), nib("You don't have to. I'd just like it noted that I didn't stop you.", 'sad')],
    'ch7.companion.next_fail': [nib("It still can't find it. ...I could go on not saying it. I'm very good at that.", 'sad')],
    'ch7.companion.next': [nib('"One added." I said it could be anything.', 'sad'), nib('It was you. Sitting on a cot, looking at your hands.', 'sad')],
    'ch7.companion.new': [nib("You didn't forget anything. There wasn't anything yet.", 'calm')],
    'ch7.companion.light': [nib('The mains were gone, so it came in at the window. One far lamp, every night.', 'calm'), nib('That light you saw. I said it was weather.', 'sad'), nib("It's what you're made of.", 'wonder')],
    'ch7.companion.minded': [nib('Every evening I shoved the slate round to face it. No thumbs. Took an hour.', 'calm'), nib('That\'s what "wait here" was. I thought I was waiting for *her*.', 'sad')],
    'ch7.companion.sorry': [nib('And then you sat up, and I said "good". And I was disappointed. For about a minute.', 'sad'), nib("I've felt bad about that minute ever since.", 'sad')],
    'ch7.companion.notyou': [nib("So. It wasn't you. Whatever she did, you hadn't happened yet.", 'calm'), nib("You don't owe anybody. I looked for it, in the page. It isn't there.", 'happy')],
    'ch7.nib.chair': [nib("He's gone. The chair's still warm. The horn's swinging.", 'worried')],
    'ch7.thole.resolve': [tube('The old record is complete. I can put back every stone of it.'), tube("I can give them back their town. Don't stop me doing one good thing.")],
    'ch7.companion.end': [nib("He's going to put it *all* back. Why does that frighten me?", 'worried')],
    'hint.ch7.level': ['Four towers, four different mistakes. Which would you like to fix four times?', "Draw it once. Leave a gap for whatever's allowed to differ.", "Give the drawing a height it can be told. Call it once per wing. Plinths say what's left over."],
    'hint.ch7.road': ["The gate's asking a tower its name, and the tower's saying nothing.", 'You can only see what a drawing chooses to report.', 'Add an output to the drawing for its id. Then each gate borrows two of them.'],
    'hint.ch7.next': ["The folder's here now. The page is looking somewhere else for it.", "It says where it's looking. That's the bit to change.", 'Point its source at modules/caretaker. Then the first word you ever typed.'],
  },
  report: { text: 'Towers: 4. Drawings: 1. Caretakers added, year 72: 1. Never lost: anything.', concepts: ['modules', 'variables', 'outputs', 'init', 'remote-state'], next: 'The Core.' },
}

// Marks that this chapter can give (GAME_DESIGN.md 5.3).
const wings = ev => ev.after.filter(a => /^module\..*reach_tower\./.test(a)).length
defineEvidence('modules', { discovered: ev => ev.summaries.some(s => /Module not installed/.test(s)) || (ev.chapter === 'ch07' && !!ev.plan?.actions.some(a => /^module\./.test(a.address))), applied: (ev, m, c) => ev.chapter === 'ch07' && ev.ok && !!ev.steps?.length && wings(ev) >= 2 && level(c.session) })
defineEvidence('variables', { mastered: (ev, m, c) => ev.chapter === 'ch07' && ev.ok && !!ev.steps?.length && wings(ev) >= 2 && level(c.session) })
defineEvidence('outputs', { mastered: ev => ev.chapter === 'ch07' && ev.ok && wings(ev) >= 2 && !!ev.steps?.some(s => s.type === 'reach_gate' && s.action === 'create') })
defineEvidence('init', { mastered: (ev, m) => { const here = ev.chapter === 'ch07' && ev.ws === 'next'; if (here && ev.summaries.some(s => /not installed|initiali[sz]/i.test(s))) m.nextRefused = true; return here && ev.sub === 'init' && ev.ok && !m.nextRefused } })
defineEvidence('remote-state', { mastered: (ev, m) => { if (m.locked && /-lock=false/.test(ev.cmd)) m.unlocked = true; return ev.chapter === 'ch07' && ev.ws === 'next' && ev.sub === 'plan' && ev.ok && !m.unlocked } })
defineEvidence('state', { mastered: ev => Number(ev.chapter.slice(2)) >= 7 && ev.ok && ((ev.sub === 'state' && /state (mv|rm)\b/.test(ev.cmd)) || (!!ev.steps?.length && !!ev.plan?.actions.some(a => a.prevAddress) && !ev.steps.some(s => s.action === 'delete'))) })

export { chapter }
const L = layouts.ch07
const built = compile(chapter, L)
// Things that stand off their column, so that no two of them share it.
for (const [id, x] of [['court-post', 12.7], ['map', 10.5], ['folder', 122.8], ['terrace-post', 125]]) built.entities.find(e => e.id === id).x = x
built.oneWays = [...(built.oneWays ?? []), ...WINGS.map(w => ({ x: w.x - 3, y: w.y - 6, w: 3, surface: 'stone' }))]
const n = c => c.flags['ch7.busts'] ?? 0
built.entities = built.entities.map(e => (e.id === 'thole' ? { ...e, type: 'guest', x: 119.6, face: -1, until: 'ch7.told' } : /^deck-/.test(e.id) ? { ...e, type: 'road-deck' } : e.type === 'door' ? { ...e, type: 'portcullis' } : e)).concat(
  WINGS.map(w => ({ id: `bust-${w.id}`, type: 'inspect', x: w.x - 1.4, y: w.y - 6, label: 'Look', do: [w.id === 'west' ? { say: 'ch7.nib.bust4' } : (c, g) => { const k = c.flags[`bust:${w.id}`] ?? Math.min(3, n(c) + 1); if (!c.flags[`bust:${w.id}`]) { g.world.setFlag(`bust:${w.id}`, k); g.world.setFlag('ch7.busts', n(c) + 1) } g.director.run([{ say: `ch7.nib.bust${k}` }]) }] })),
  { id: 'clock', type: 'inspect', x: 112.4, y: 27, label: 'Look up at the clock', do: [{ say: 'ch7.nib.clock' }] },
  { id: 'turning', type: 'turning-slate', x: 125, y: 14, from: 'ch7.turn', flag: 'ch7.turned', label: 'Turn it to the window', do: [
    { quest: null }, { nib: { mood: 'wonder' } }, { wait: 3.4, blocks: true }, { say: 'ch7.companion.minded' }, { wait: 2, blocks: true }, { say: 'ch7.companion.sorry' }, { wait: 0.6, blocks: true }, { sit: 126.6, face: 1 }, { nib: { to: [127.75, 13.1], mood: 'calm' } }, { wait: 1.6, blocks: true }, { say: 'ch7.companion.notyou' }, { wait: 2.4, blocks: true },
    { flag: 'ch7.told' }, { pose: null }, { nib: { to: null, look: null } }, { bark: 'ch7.nib.chair' }, { quest: 'The horn at the end is swinging.' }, (c, g) => g.save(),
  ] },
)
built.triggers.push({ id: 'echo-first', on: 'wing-echo', do: [{ bark: 'ch7.nib.echo' }] })
built.puzzles.push({ id: 'trophies', optional: true, room: 'trophies', goal: c => !!c.flags['spot:trophies'], do: [{ sound: 'secret' }] })
// The folder opens when a plan has been asked for and wants nothing: that is the page the scene talks about.
const calm = chapters.ch07.puzzles.find(p => p.id === 'next').goal
Object.assign(built.puzzles.find(p => p.id === 'next'), { goal: c => !!c.flags['spot:folder'] && c.last?.ws === 'next' && c.last.ok && !!c.last.plan && calm(c.session) })
export default Object.assign(built, { behind: PAINT })
