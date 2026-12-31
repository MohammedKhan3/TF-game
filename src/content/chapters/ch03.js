// Chapter 3: Variable Vault (GAME_DESIGN.md 3.3). Geometry: configs/layouts.js. Truth: configs/ch03.js. Look: world/art/ch03.js.
// `ch3.companion.*`, `ch3.thole.*` and `lore.*` are the story bible's; `ch3.nib.*` and `ch3.tube.*` are plain remarks written for the level.
import { alpha, glow, linear, smooth } from '../../engine/util.js'
import { compile } from '../../world/compile.js'
import { dial, vaultWall } from '../../world/art/ch03.js'
import '../../world/toys/vault.js'
import { floatOpen, peek, said } from '../configs/geometry.js'
import { level } from '../configs/ch03.js'
import { layouts } from '../configs/layouts.js'
import { defineEvidence } from '../evidence.js'

const L = layouts.ch03
const nib = (text, mood) => ({ who: 'nib', text, mood })
const tube = text => ({ who: 'thole', text, mood: 'tube' })
const has = (g, ...f) => f.every(x => g.flags.has(x))
const heights = s => ['west', 'centre', 'east'].map(n => level(s, n))
const basins = c => { const [west, centre, east] = heights(c.session); return { west, centre, east } }
const even = l => l.every(v => v !== null && v === l[0])
const failed = (g, re) => !!g.last && !g.last.ok && (g.last.summaries.some(x => re.test(x)) || g.last.details.some(x => re.test(x)))
const stated = g => said(g.s.ws.vault, 'surface')
const outputs = g => Object.keys(g.s.ws.vault.state?.outputs ?? {})
/** Does the page still ask, or has the answer been written down? */
const asks = s => { const r = peek(s, 'vault'); return !r.ok && r.diagnostics?.some(d => /No value for required/.test(d.summary)) }
const files = s => s.ws.vault.files
const WORDS = ['Nothing', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen']
const word = v => WORDS[v] ?? (typeof v === 'string' ? `"${v.slice(0, 20)}"` : String(JSON.stringify(v)).slice(0, 20))
const TUBES = [['tube-hall', 5, 22, 146.8, 1], ['tube-gallery', 13.05, 26, 164.8, -1], ['tube-pump', 51.6, 31, 110, 1], ['tube-door', 59.2, 27, 130.8, 1], ['tube-dome', 35.3, 18, 196, -1], ['tube-east', 58, 22, 146.8, -1]]

const chapter = {
  id: 'ch03', title: 'Variable Vault', subtitle: 'Every town\u2019s figures, kept as questions.', year: '72',
  look: {
    palette: ['#2a1b3d', '#6b4e9b', '#d9b44a', '#efe6d2'], sky: { top: '#0b0614', bottom: '#2a1b3d', stars: 0 }, terrain: 'masonry', weather: 'dust', darkness: 0.62,
    props: [
      // West hall and its mirror image behind the bars
      ['v-inlay', 1, 22, { w: 13 }], ['v-inlay', 50, 22, { w: 13 }], ['v-chair', 2.4, 22], ['v-chair', 61.6, 22, { open: true }], ['v-plaque', 9.1, 21.4],
      ['v-pipe', 0, 0, { w: 64, h: 40, pts: [[4.55, 20], [4.55, 11.7], [27, 11.7], [27.6, 11.7], [36.4, 11.7], [58.45, 11.7], [58.45, 20]] }],
      ['v-sconce', 7.3, 18.8], ['v-sconce', 12.6, 18.8], ['v-sconce', 56.7, 18.8], ['v-sconce', 51.4, 18.8], ['v-chandelier', 18, 10, { len: 3.4 }], ['v-chandelier', 46, 10, { len: 3.4 }], ['v-chandelier', 32, 5.9, { len: 2.2 }],
      ['v-bars', 27, 10, { w: 1, h: 12 }], ['v-bars', 36, 10, { w: 1, h: 12 }],
      ['v-sconce', 26.4, 21, { r: 130 }], ['v-sconce', 37.6, 21, { r: 130 }],
      // Settings wall
      ['v-card', 7.5, 26], ['v-card', 9.5, 26, { tilt: -0.05 }], ['v-sconce', 11.5, 24.9, { r: 110 }], ['v-sconce', 2.4, 24.9, { r: 100 }],
      // Ranges, cut beside every shutter
      ['v-range', 15.1, 24.6, { text: '5 \u2013 7' }], ['v-range', 20.7, 29.1, { text: '3 \u2013 5' }], ['v-range', 29.3, 29.1, { text: '3 \u2013 5' }], ['v-range', 34.7, 29.1, { text: '3 \u2013 5' }], ['v-range', 43.2, 29.1, { text: '3 \u2013 5' }],
      ['v-range', 20.7, 25.1, { text: '7 \u2013 9' }], ['v-range', 29.3, 25.1, { text: '7 \u2013 9' }], ['v-range', 34.7, 25.1, { text: '7 \u2013 9' }], ['v-range', 43.2, 25.1, { text: '7 \u2013 9' }], ['v-range', 48.8, 25.1, { text: '7 \u2013 9' }],
      // Pump room, vestibule, dome
      ['v-curtain', 50.2, 31, { h: 2 }], ['v-curtain', 51.3, 27, { h: 2 }], ['v-sconce', 58.05, 30, { r: 120 }], ['v-heard', 55.4, 26.1], ['v-iris', 61.6, 27], ['v-card', 53.5, 27],
      ['v-sconce', 29, 9, { r: 150 }], ['v-sconce', 35, 9, { r: 150 }],
    ],
  },
  music: { mode: 'phrygian', root: 'G', bpm: 66, bed: 'pipes', voices: ['bell'] },
  zones: [
    { id: 'hall', rect: [0, 10, 14, 12.2], name: 'The west hall', zoom: 1.12, darkness: 0.58, ambience: 'indoor' },
    { id: 'basins', rect: [14, 10, 36, 26], ambience: 'indoor' },
    { id: 'gallery', rect: [0, 24, 14, 2.2], name: 'The settings wall', zoom: 1.6, darkness: 0.62, ambience: 'indoor' },
    { id: 'pump', rect: [50, 29, 13, 2.2], name: 'The pump room', zoom: 1.6, darkness: 0.68, ambience: 'indoor' },
    { id: 'vestibule', rect: [50, 25, 13, 2.2], name: 'The last door', zoom: 1.6, darkness: 0.62, ambience: 'indoor' },
    { id: 'dome', rect: [28, 5, 8, 13.2], name: 'The dome', zoom: 1.2, darkness: 0.5, ambience: 'indoor' },
  ],
  posts: { 'hall-post': { ws: 'vault', frame: [13, 20.5, 38, 15.5] }, 'door-post': { ws: 'vault', frame: [27, 21, 36, 15] } },
  pages: { vault: { label: 'vault', chips: ['init', 'plan', 'apply', 'output', 'console', 'validate'] } },
  bind: { 'west-cistern': { entity: 'cistern' }, 'centre-cistern': { entity: 'cistern' }, 'east-cistern': { entity: 'cistern' } },
  entities: [
    ...TUBES.map(([id, x, y, f, dir]) => ({ id, type: 'horn', x, y, f, dir, silent: id === 'tube-hall' })),
    { id: 'tholes-voice', type: 'voice', who: 'thole', x: 5, y: 22, w: 1, h: 1 },
    ...[[18.6, 34], [32, 32], [46, 35]].map(([x, y], i) => ({ id: `jet-${i}`, type: 'jet', x, y })),
    { id: 'undertow', type: 'undertow', x: 0, y: 0, w: 1, h: 1, ys: [25, 29] },
    // Shutters are held by the water itself (configs/layouts.js `floats`). The high ones hang on the lever as well.
    ...L.floats.map((f, i) => ({ id: `shutter-${i}`, type: 'shutter', x: f[0], y: f[1], w: f[2], h: f[3], sides: f[4].map(b => b[0]), latch: i > 2 ? 'used:lever' : undefined, tunnel: { 1: [22, 29, 6, 2], 2: [36, 29, 6, 2], 3: [22, 25, 6, 2], 4: [36, 25, 6, 2] }[i], open: c => (i < 3 || !!c.flags['used:lever']) && floatOpen(f, basins(c)) })),
  ],

  start: [['card'], ['wait', 0.6], ['say', 'ch3.nib.feet'], ['quest', 'There is a brass horn on the wall.']],
  spots: {
    thole: { who: 'tube', label: 'Speak into the horn', once: [['say', 'ch3.thole.greet'], ['say', 'ch3.companion.tube'], ['quest', 'The dial is asking.']], again: [['say', 'ch3.tube.plain']] },
    storm: { label: 'Read', once: [['say', 'ch3.thole.storm']] },
    'hall-post': { label: 'Slate dock', once: [['say', 'ch3.thole.ask_in']] },
    chair: { label: 'Look', once: [['say', 'ch3.companion.chair']], again: [['sit', 2.4, 1], ['sfx', 'cloth'], ['wait', 0.7], ['say', 'ch3.tube.chair'], ['pose', null]] },
    dials: { label: 'Look', once: [['frame', [1.6, 23.4, 6, 3.2], 1.8], ['say', 'ch3.companion.nine']] },
    'centre-dial': { label: 'Take the card', once: [['give', 'fragment.centre'], ['bark', 'ch3.nib.centre']] },
    'local-card': { label: 'Take the card', once: [['give', 'fragment.local'], ['bark', 'ch3.nib.once']] },
    etiquette: { label: 'Read', once: [['lore', 'lore.ch3.etiquette']] },
    nameplate: { label: 'Look', once: [['say', 'ch3.companion.plate'], ['say', 'ch3.thole.plate']] },
    request: { label: 'Read', once: [['lore', 'lore.ch3.request'], ['say', 'ch3.companion.tray'], ['say', 'ch3.companion.sorrel']] },
    lever: { label: 'Pull', once: [clacks, ['say', 'ch3.companion.lever'], ['quest', 'Raise all of it. Then say so.']] },
    note: { label: 'Read', once: [['lore', 'lore.ch3.note'], ['mood', 'sad'], ['say', 'ch3.companion.note']] },
    'output-card': { label: 'Take the card', once: [['give', 'fragment.output'], ['bark', 'ch3.nib.blank']] },
    'door-post': { label: 'Slate dock', once: [['say', 'ch3.thole.door_in']] },
  },
  triggers: [
    { id: 'greet', rect: [4, 18, 2, 4.2], when: g => !has(g, 'spot:thole'), do: [['flag', 'spot:thole'], ['nib', { look: [5, 20.6], mood: 'alert' }], ['say', 'ch3.thole.greet'], ['say', 'ch3.companion.tube'], ['nib', { look: null }], ['quest', 'The dial is asking.']] },
    { id: 'pit', rect: [12.7, 18, 5, 16], when: g => !g.done.has('ask'), do: [['frame', [12, 20, 26, 15], 2.2], ['bark', 'ch3.nib.pit']] },
    { id: 'gallery', rect: [9, 24, 4, 2.2], do: [['frame', [13, 21, 38, 15], 2.8], ['say', 'ch3.companion.culvert_in'], (c, g) => { if (!c.solved.has('culvert')) g.director.setQuest('Three basins, one level.') }] },
    { id: 'pump', rect: [50.6, 29, 3, 2.2], when: g => !has(g, 'used:lever'), do: [['bark', 'ch3.nib.trays'], ['quest', 'There is a lever at the far end.']] },
    { id: 'vestibule', rect: [51.6, 25, 2, 2.2], when: g => !g.done.has('door'), do: [['nib', { look: [61.6, 26] }], ['bark', 'ch3.nib.door'], ['wait', 1.4], ['nib', { look: null }]] },
    { id: 'dome', rect: [31, 14, 5, 4.2], do: [['mood', 'wonder'], ['bark', 'ch3.nib.dome']] },
    { id: 'mirror', rect: [50.5, 18, 6, 4.2], do: [['bark', 'ch3.nib.mirror']] },
  ],
  on: [
    { event: 'command', once: true, when: g => failed(g, /number is required/), do: [['say', 'ch3.thole.badtype']] },
    { event: 'command', once: true, when: g => failed(g, /No value for required variable/), do: [['bark', 'ch3.companion.ask_fail']] },
    { event: 'command', once: true, when: g => failed(g, /range \(0 - 12\)/), do: [['bark', 'ch3.nib.twelve']] },
    { event: 'command', once: true, when: g => failed(g, /SiteNotSurveyed/), do: [['bark', 'ch3.nib.site']] },
    { event: 'applied', once: true, when: g => level(g.s, 'west') > 9 && level(g.s, 'centre') === null, do: [['bark', 'ch3.companion.brim']] },
    { event: 'applied', once: true, when: g => !g.done.has('ask') && level(g.s, 'west') !== null && level(g.s, 'west') < 5, do: [['bark', 'ch3.nib.low']] },
    { event: 'applied', once: true, when: g => g.last.ok && !/-var/.test(g.last.cmd) && !files(g.s)['terraform.tfvars'] && !asks(g.s) && /cistern_level/.test(files(g.s)['main.tf'] ?? ''), do: [['say', 'ch3.thole.default'], ['say', 'ch3.companion.default']] },
    { event: 'applied', once: true, when: g => { const l = heights(g.s); const a = l.map((v, i) => v - [0, 2, -1][i]); return !l.includes(null) && even(a) }, do: [['say', 'ch3.companion.culvert_fail']] },
    { event: 'applied', once: true, when: g => !g.done.has('culvert') && level(g.s, 'centre') !== null && level(g.s, 'east') === null, do: [['bark', 'ch3.nib.east']] },
    { event: 'applied', when: g => g.at.x < 13 && g.at.y > 24 && !floatOpen(L.floats[0], basins({ session: g.s })), do: [['bark', 'ch3.nib.shut']] },
    { event: 'applied', once: true, when: g => (files(g.s)['main.tf']?.match(/local\.\w+/g) ?? []).length > 2 && even(heights(g.s)), do: [['bark', 'ch3.companion.local']] },
    // The door listens to what was applied, and to nothing else.
    { event: 'command', when: g => g.last.ok && !g.last.cancelled && /^terraform apply/.test(g.last.cmd) && !g.done.has('door') && stated(g) !== undefined && !(even(heights(g.s)) && stated(g) === level(g.s, 'west')), do: [refused] },
    { event: 'command', once: true, when: g => g.last.ok && !g.last.steps?.length && /output\s+"surface"/.test(Object.values(files(g.s)).join('\n')) && stated(g) === undefined, do: [['bark', 'ch3.companion.unsaid']] },
    { event: 'command', once: true, when: g => g.last.ok && stated(g) === undefined && outputs(g).length > 0, do: [['bark', 'ch3.nib.name']] },
    { event: 'closed', once: true, when: g => g.done.has('ask') && asks(g.s), do: [['bark', 'ch3.companion.asks_twice']] },
    { event: 'applied', do: [oneFigure] },
  ],
  puzzles: {
    ask: { zone: 'basins', solved: [['quest', null], ['mood', 'wonder'], ['bark', 'ch3.companion.ask_ok'], ['beat', 2.6], (c, g) => { if (!c.solved.has('culvert')) g.director.setQuest('Something has opened, low in the west wall.') }] },
    culvert: { zone: 'basins', bypass: [50.6, 29, 3, 2.2], solved: [(c, g) => g.director.bypass('ask'), ['quest', null], ['say', 'ch3.thole.culvert_ok'], ['beat', 2.4], (c, g) => { if (!c.flags['used:lever']) g.director.setQuest('Through the low culverts, to the pump room.') }] },
    door: { zone: 'vestibule', solved: [['quest', null], readAloud, ['say', 'ch3.thole.output'], ['sfx', 'thud'], ['shake', 0.12], ['beat', 2.4], ['quest', 'It has opened.'], (c, g) => { g.world.byId.door.on = false }] },
    dome: { zone: 'dome', here: [31, 14, 5, 4.2], bypass: [32, 15, 4, 3.2], room: 'dome', solved: [['sfx', 'secret']] },
  },
  hints: [
    { id: 'shut', when: g => g.at.x < 13 && g.at.y > 24 && !floatOpen(L.floats[0], basins({ session: g.s })), tiers: ['That shutter opens for the water, not for us.', 'Five to seven, it says. West was up there a moment ago.', 'Five does for both: this shutter, and the low ones.'] },
    { id: 'ask', when: g => !g.done.has('ask'), concept: 'variables', tiers: 'hint.ch3.ask' },
    { id: 'gallery', when: g => !g.done.has('culvert') && level(g.s, 'west') !== null && !has(g, 'spot:dials') && !g.items.has('centre-dial'), tiers: ['A shutter went up in the west wall. There\'s a light behind it.', 'The pontoon goes up and down with the water. Stand on it, and hop left.'] },
    { id: 'culvert', when: g => !g.done.has('culvert'), concept: 'locals', mark: 'level', tiers: 'hint.ch3.culvert' },
    { id: 'lever', when: g => !has(g, 'used:lever'), tiers: ['The low shutters are up, all along the bottom.', 'Swim across. Nobody minds. The pump room\'s at the far end, up the short ladder.', 'There\'s a lever at the back of the pump room.'] },
    { id: 'door', when: g => !g.done.has('door'), concept: 'outputs', mark: 'surface', tiers: 'hint.ch3.door' },
    { id: 'end', when: g => g.done.has('door'), tiers: ['Up with the water, along the high gallery, and through the round door.'] },
  ],
  finale: [
    ['quest', null], ['nib', { look: [61.6, 26], mood: 'wonder' }], ['wait', 0.7], ['say', 'ch3.thole.end'], ['say', 'ch3.nib.ask'],
    (c, g) => { g.stats.surface = stated({ s: c.session }) }, ['cinematic', 'three-levels'], ['end', 'ch04'],
  ],
  restart: [['quest', 'The dial is asking.']],
  ends: g => g.done.has('door'),
  forget: ['used:lever', 'blown', 'page'],

  fragments: {
    centre: { title: 'The centre dial\u2019s card', note: 'Filled in once, neatly, by someone standing on a different floor.' },
    local: { title: 'A card headed \u201CWorked out once\u201D', note: 'The rest is empty. That may be the point.' },
    output: { title: 'A blank card', note: 'A line for a name, a line for a value. The door has several of these and trusts none.' },
  },
  lore: {
    'lore.ch3.request': { title: 'Amendment request 8,113', text: 'Crest raised to 14 by hand, all crews, two nights. Please correct the record before the Correction corrects us. Third time of asking.\nYours, Small Hours.\n\nStamped: *RECEIVED.*' },
    'lore.ch3.etiquette': { title: 'Vault etiquette', text: 'A default is not a fact. It is what we say when you say nothing.\nPlease say something.' },
    'lore.ch3.note': { title: 'Private note, C. Thole', text: 'A bridge was shortened by hand, and a boy of nineteen was told it was the usual length.\nI will have one true book. I will be hated for it, and nobody will fall.' },
  },
  dialogue: {
    'ch3.thole.greet': [tube('Good evening. You are standing on the inlay.'), tube('Casimir Thole. I keep the Core. What\u2019s left of it.')],
    'ch3.companion.tube': [nib('He\u2019s talking to us through plumbing. Be polite to the plumbing.', 'worried')],
    'ch3.thole.greet_again': [tube('I am still here. One is always still here.')],
    'ch3.tube.plain': { rotate: [
      tube('I am still here. One is always still here.'), tube('The pit to your right is the west basin. It is dry because nobody has answered its question.'), tube('Three basins. The floors are not level with each other. The builders ran short of patience.'),
      tube('Have you eaten? There is a tin in the pump room. I would not.'), tube('You may write on the page. That is what it is for.'), tube('There were forty clerks here once. It was never quiet. I complained about it.'),
    ] },
    'ch3.tube.chair': { rotate: [tube('That crinkles. I can hear it from here.'), tube('Do sit. It has only been waiting twenty-eight years.'), tube('Is it comfortable? I never found out.')] },
    'ch3.tube.horn': { rotate: [tube('Who is that?'), tube('That was flat. The pipe is tuned to G.'), nib('Do the other one! Do them *all*!', 'happy'), tube('I am trying to read.'), tube('...Again, please. The second one.')] },
    'ch3.thole.storm': [tube('A storm, yes. One says \u201Ca storm\u201D. It saves everyone time.')],
    'ch3.companion.chair': [nib('A chair for visitors, still in its wrapping. Since year forty-four.', 'sad')],
    'ch3.thole.ask_in': [tube('Every town\u2019s figures, kept as questions. That one has been waiting some time.')],
    'ch3.thole.badtype': [tube('It asked how high. You have told it a word.')],
    'ch3.companion.ask_fail': [nib('It asked, and nobody said anything. I know the feeling.', 'sad')],
    'ch3.companion.asks_twice': [nib('It\u2019ll ask again, you know. You *told* it. It didn\u2019t write it down. Perhaps you should.', 'worried')],
    'ch3.companion.brim': [nib('Lovely view of the ceiling. The door\u2019s down there.', 'calm')],
    'ch3.thole.default': [tube('You said nothing, so the vault assumed. Most people prefer it.')],
    'ch3.companion.default': [nib('Assumed. For a whole town. From a *cupboard*.', 'cross')],
    'ch3.companion.ask_ok': [nib('Up it comes. I\u2019d forgotten water could do as it\u2019s told.', 'wonder')],
    'ch3.companion.nine': [nib('Nine, in brass. Fourteen, in pencil. Guess who won.', 'worried')],
    'ch3.companion.culvert_in': [nib('The shutters only open when both sides stand level. Very fair-minded shutters.', 'calm')],
    'ch3.companion.culvert_fail': [nib('Same number in every basin, and three different heights. Look at the floors.', 'wonder')],
    'ch3.companion.plate': [nib('Four screw holes. Someone took a town off the wall.', 'worried')],
    'ch3.thole.plate': [tube('That dial served Small Hours. I found I could not walk past it.')],
    'ch3.companion.local': [nib('Worked out once, used three times. That\u2019s nearly rest.', 'happy')],
    'ch3.thole.culvert_ok': [tube('Level. All three.'), tube('You have no idea how long it is since anyone did that for me.')],
    'ch3.companion.tray': [nib('Third time of asking. It\u2019s got a stamp on it. The stamp says he *got* it.', 'cross')],
    'ch3.companion.sorrel': [nib('\u201CLight observed, east fog. S. Vane.\u201D Filed under weather.', 'alert'), nib('That\u2019s a funny place to file it.', 'worried')],
    'ch3.companion.lever': [nib('Seven clacks. That\u2019s the high shutters. I counted. I always count.', 'happy')],
    'ch3.thole.door_in': [tube('It will not open for a guess. Tell it what is so. It checks.')],
    'ch3.thole.door_fail': [tube('You said one thing and built another.'), tube('I have some experience of where that leads.')],
    'ch3.companion.unsaid': [nib('You\u2019ve written it. You haven\u2019t *said* it yet. It only hears the ones we apply.', 'calm')],
    'ch3.thole.output': [tube('Clearly stated. You\u2019d be surprised how rarely that happens.')],
    'ch3.companion.note': [nib('Nineteen. He was only nineteen.', 'sad'), nib('I liked it better when I could just not like him.', 'worried')],
    'ch3.thole.end': [tube('The archive has been locked a long while. I should like it opened.'), tube('I ask, you understand. I no longer instruct.')],
    'ch3.nib.feet': [nib('Sorrel said to wipe your feet. I haven\u2019t got feet. Do mine.', 'calm')],
    'ch3.nib.pit': [nib('That\u2019s a basin. Mind the edge. There\u2019s a ladder, if you don\u2019t.', 'calm')],
    'ch3.nib.low': [nib('It\u2019s wet. The shutter wants more than wet. There are numbers by it.', 'calm')],
    'ch3.nib.twelve': [nib('Twelve at most. After that it\u2019s everybody\u2019s water.', 'worried')],
    'ch3.nib.centre': [nib('That\u2019s the middle one\u2019s card. Somebody\u2019s filled it in already.', 'calm')],
    'ch3.nib.once': [nib('\u201CWorked out once.\u201D And then they stopped. I hope it was lunch.', 'happy')],
    'ch3.nib.blank': [nib('A name and a value. It\u2019s very short, for a key.', 'calm')],
    'ch3.nib.site': [nib('It doesn\u2019t know that place. The names are cut into the basins, up top.', 'calm')],
    'ch3.nib.east': [nib('West and centre. The east one never had a card. We\u2019d have to write it.', 'calm')],
    'ch3.nib.shut': [nib('The shutter\u2019s come down behind us. It wants the west water at five to seven.', 'worried')],
    'ch3.nib.trays': [nib('Look at all that paper. It goes up to the *ceiling*.', 'wonder')],
    'ch3.nib.door': [nib('That\u2019s the door. It\u2019s got a little window for what it\u2019s been told.', 'calm')],
    'ch3.nib.name': [nib('You told it something. It\u2019s listening for `surface`. It\u2019s very literal, for a door.', 'calm')],
    'ch3.nib.dome': [nib('Somebody used to sit up here. You can hear the whole vault breathe.', 'wonder')],
    'ch3.nib.mirror': [nib('It\u2019s the same as the other side. Except somebody\u2019s unwrapped the chair.', 'wonder')],
    'ch3.nib.ask': [nib('He said \u201Cask\u201D. You heard him.', 'worried')],
    'hint.ch3.ask': ['It keeps asking. We could write the answer down.', 'A figure can live in the question, or in a file of answers.', 'Six would float us in nicely. Put it as the default, or in the values file.'],
    'hint.ch3.culvert': ['The figures match. The water doesn\u2019t.', 'Every floor\u2019s at a different height. It\u2019s carved on the walls.', 'Pick one height for the water. Take each floor away from it. Write a dial for the east one.'],
    'hint.ch3.door': ['It wants all three higher, and then it wants telling.', 'If the height\u2019s written once, you only change it once.', 'State an output with the name that\u2019s on the door, and let it borrow the figure you built from.'],
  },
  cinematics: { 'three-levels': { id: 'three-levels', firm: true, mood: { density: 0.1, bright: 0.2 }, shots: [{ dur: 8, draw: threeLevels }] } },
  report: { tally: s => `The water stands at ${s.surface}, and says so. The Weir is written down as 9.`, concepts: ['variables', 'locals', 'outputs', 'resources', 'validate'], next: 'North, to the Factory.' },
}

/** Seven weights along the wall. */
function clacks(c, g) { for (let i = 0; i < 7; i++) g.director.run([{ wait: 0.12 + i * 0.13 }, { sound: 'lock' }], true) }
/** The door says what it was told, and what it can see. */
function refused(c, g) {
  const v = said(c.session.ws.vault, 'surface')
  const l = heights(c.session)
  const truth = even(l) ? `It is ${word(l[0]).toLowerCase()}.` : 'It is not even level.'
  const first = !c.flags.lied
  g.world.setFlag('lied')
  g.director.speak([tube(`${word(v)}, you say. ${truth}`), ...(first ? chapter.dialogue['ch3.thole.door_fail'] : [])], { keep: true, fresh: true })
}
function readAloud(c, g) { g.director.speak([tube(`${word(said(c.session.ws.vault, 'surface'))}.`)], { keep: true, fresh: true }) }
/** Did one edited line move all three waters? Lines that were only added do not count as edits. */
function oneFigure(c, g) {
  const now = Object.entries(files(c.session)).filter(([f]) => /\.tf(vars)?$/.test(f)).flatMap(([, t]) => t.split('\n').map(l => l.trim()).filter(Boolean))
  const was = c.flags.page
  c.flags.page = now
  if (!was || g.lastRun?.steps?.filter(q => q.type === 'reach_cistern' && q.action === 'update').length !== 3) return
  const rest = [...now]
  const gone = was.filter(l => { const i = rest.indexOf(l); if (i < 0) return true; rest.splice(i, 1); return false })
  if (gone.length === 1) g.achieve('one_figure')
}
/** The building in section: three waters come to one line, and the great dial above them keeps saying nine. */
function threeLevels(g, w, h, t, k) {
  g.fillStyle = linear(g, 0, 0, 0, h, ['#0b0614', '#2a1b3d', '#1a1029']); g.fillRect(0, 0, w, h)
  const z = 1 + 0.5 * smooth((k - 0.45) / 0.55)
  g.save(); g.translate(w / 2, h * 0.34); g.scale(z, z); g.translate(-w / 2, -h * 0.34)
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w / 2, h * 0.3, h * 0.6, '#d9b44a', 0.28); g.restore()
  g.fillStyle = '#120a1e'; for (const d of [-1, 1]) for (let i = 0; i < 5; i++) g.fillRect(w / 2 + d * (110 + i * 86) - 9, h * 0.12, 18, h * 0.5)
  dial(g, w / 2, h * 0.33, h * 0.14, 9 / 14, 'HEIGHT OF THE WEIR', { plate: h * 0.3 })
  const line = h * 0.735
  const q = smooth(k * 2)
  for (const [x, floor, from] of [[-0.3, 0.88, 0.05], [0, 0.82, -0.07], [0.3, 0.91, 0.09]]) {
    const cx = w * (0.5 + x); const bw = w * 0.19; const top = line + h * from * (1 - q)
    g.fillStyle = '#05030a'; g.fillRect(cx - bw / 2, h * 0.62, bw, h * floor - h * 0.62)
    g.fillStyle = linear(g, 0, top, 0, h * floor, ['#6fd6cf', '#1b5f74', '#0b2a3c']); g.fillRect(cx - bw / 2, top, bw, h * floor - top)
    g.strokeStyle = alpha('#e8fffb', 0.9); g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= bw; i += 6) g[i ? 'lineTo' : 'moveTo'](cx - bw / 2 + i, top + Math.sin(i * 0.06 + t * 2 + x * 9) * (1 + 2 * (1 - q))); g.stroke()
    g.strokeStyle = alpha('#d9b44a', 0.8); g.lineWidth = 3; g.strokeRect(cx - bw / 2, h * 0.62, bw, h * floor - h * 0.62)
  }
  g.strokeStyle = alpha('#d9b44a', 0.7 * smooth((k - 0.3) * 4)); g.setLineDash([4, 9]); g.lineWidth = 1.4; g.beginPath(); g.moveTo(w * 0.06, line); g.lineTo(w * 0.94, line); g.stroke(); g.setLineDash([])
  g.restore()
}

// What counts as understanding here (GAME_DESIGN.md 5.3).
const here = (ev, id = 'ch03') => ev.chapter === id
defineEvidence('variables', { discovered: ev => here(ev) && ['plan', 'apply'].includes(ev.sub), applied: (ev, m, c) => here(ev) && ev.ok && !!ev.steps?.length && (/-var/.test(ev.cmd) || !asks(c.session)) })
defineEvidence('locals', { discovered: (ev, m, c) => here(ev) && !!c.taken['local-card'], applied: (ev, m, c) => here(ev) && ev.ok && ev.steps?.filter(q => q.type === 'reach_cistern' && q.action === 'update').length === 3 && Object.values(files(c.session)).some(t => (t.match(/\blocal\.\w+/g) ?? []).length > 2) })
defineEvidence('outputs', { applied: (ev, m, c) => { if (!here(ev)) return false; const l = heights(c.session); return even(l) && said(c.session.ws.vault, 'surface') === l[0] } })
defineEvidence('resources', { mastered: ev => here(ev) && ev.ok && ev.hintTier < 3 && !!ev.steps?.some(q => q.action === 'create' && q.attrs?.site === 'east-cistern') })

export { chapter }
const built = compile(chapter, { ...L, floats: [] })
built.triggers.push({ id: 'horn', on: 'horn', once: false, if: c => c.flags.blown < 6 || c.flags.blown % 5 === 0, do: [{ bark: 'ch3.tube.horn', fresh: true }] })
export default Object.assign(built, { behind: vaultWall })
