// Chapter 1: Forgotten Outpost. Drama and dressing (GAME_DESIGN.md 3.1, 6.4). Geometry: configs/layouts.js. Truth: configs/ch01.js.
// Lines with a `ch1.companion.*` or `lore.*` id are the story bible's; `ch1.nib.*` are short connecting remarks written for the level.
import { crossedWell } from '../achievements.js'
import { at, lit, spans } from '../configs/geometry.js'
import { layouts } from '../configs/layouts.js'
import { compile } from '../../world/compile.js'

const nib = (text, mood) => ({ who: 'nib', text, mood })
const ran = (g, cmd) => !!g.last?.ok && g.last.cmd.startsWith(cmd)
const said = (g, re) => !!g.last && !g.last.ok && g.last.summaries.some(s => re.test(s))
const bridge = g => at(g.s.cloud, 'reach_bridge', 'outpost-gorge')
const lamp = g => at(g.s.cloud, 'reach_lamp', 'way-lamp')
const has = (g, ...f) => f.every(x => g.flags.has(x))
const got = g => g.items.has('lamp')

const chapter = {
  id: 'ch01', title: 'Forgotten Outpost', subtitle: 'Year 72. Nobody has said good morning here for eleven years.', year: '72', intro: 'opening',
  look: {
    palette: ['#1b2433', '#3d4f66', '#e8a23d', '#f3e3c2'],
    sky: { top: '#0d1320', bottom: '#3f5069', horizon: '#d9a066', orb: { x: 0.72, y: 0.3, r: 26, color: '#ffe2b0' }, stars: 0.8, ridges: 'terraces' },
    terrain: 'rock', weather: 'ash', darkness: 0.36,
    styles: { 0: 'wood', 1: 'wood', 2: 'wood', 4: 'wood', 7: 'wood', 8: 'wood', 9: 'wood', 10: 'masonry', 11: 'masonry', 12: 'masonry' },
    props: [
      // The outpost
      ['room', 1, 14, { w: 20, h: 6 }], ['roof', 0, 13, { w: 22, h: 2.7 }],
      ['window', 6.4, 18.1, { lit: 'warm' }], ['window', 14.2, 18.1, { lit: 'warm' }], ['cot', 3.8, 20], ['footprints', 5.8, 20, { x2: 14.6 }],
      ['table', 8.5, 20], ['mug', 8, 19.13, { color: '#7d93a8', furred: true }], ['mug', 9, 19.13], ['shelf', 9.9, 16.9, { w: 2.2 }], ['desk', 11, 20, { w: 1.5 * 32 }], ['calendar', 12.5, 18.1], ['lantern', 11.4, 14, { len: 0.8, lit: 'warm', r: 6 }],
      ['coat', 17.5, 17.6, { until: 'coat' }], ['barrel', 20.2, 20], ['poster', 19.2, 18.4, { color: '#3d4f66' }],
      // Ash yard
      ['telegraph', 23.4, 20, { x2: 38 }], ['lamppost', 24.6, 20, { lit: 'warm', h: 3.4 }], ['fence', 28.4, 20, { w: 2.4 }], ['grass', 25.4, 20], ['rock', 30.4, 20, { s: 0.5 }], ['grass', 29.2, 20], ['crate', 27.4, 18], ['vent', 33.5, 20], ['cloth', 33.5, 19.6, { rise: 8.2 }],
      ['deadtree', 35.2, 20, { s: 1.2 }], ['scope', 37.9, 11], ['timber-rack', 38.1, 20], ['socket', 39.5, 20], ['survey-posts', 40, 20.7, { count: 12 }], ['fog-pool', 46, 27.4, { w: 12 }],
      // Sunken yard and the loft
      ['socket', 52.5, 20, { flip: true }], ['grass', 56, 26], ['rock', 58.8, 26, { s: 0.7 }], ['deadtree', 60, 26, { s: 1.5 }], ['fence', 61.6, 26, { w: 2 }], ['crate', 67.4, 26], ['barrel', 68.4, 26], ['grass', 64, 26], ['mushrooms', 66.4, 26],
      ['room', 61, 14, { w: 6, h: 6 }], ['kettle-workshop', 64.2, 20], ['lantern', 62.3, 14, { len: 0.7, lit: false }],
      // Way-tower
      ['room', 71, 6, { w: 13, h: 20, style: 'stone' }], ['cable', 77.5, 6, { x2: 77.5, y2: 20, sag: 0 }], ['rings', 77.5, 20, { radii: [3, 6, 9] }], ['window', 82, 10.6, { lit: false, w: 0.8, h: 1.7 }], ['crate', 82.8, 26], ['mushrooms', 81.4, 26], ['column', 71.6, 26, { h: 6 }], ['banner', 72.4, 7, { h: 3, color: '#5b3a36' }],
      // Ridge
      ['grass', 85.4, 12], ['deadtree', 87.6, 12, { s: 1.3 }], ['vent', 90.5, 12], ['cloth', 90.5, 11.6, { rise: 7.4 }], ['lamppost', 93.2, 12, { h: 3.2, lit: false }], ['bench', 95.4, 4], ['grass', 94.6, 12], ['rock', 91.9, 12, { s: 0.6 }],
      ['sign', 95.5, 12, { text: 'RIDGE-STEP', w: 2.2 }], ['socket', 99.5, 12], ['survey-posts', 100, 12.7, { count: 7 }], ['fog-pool', 103.5, 23, { w: 9 }],
      // Overlook
      ['socket', 107.5, 12, { flip: true }], ['grass', 110.6, 12], ['lamppost', 112.6, 12, { h: 3.4, lit: false }], ['deadtree', 115.4, 12, { s: 1.6 }], ['rock', 117.6, 12, { s: 0.8 }], ['fence', 119.4, 12, { w: 3 }], ['grass', 122, 12], ['lamppost', 121.4, 12, { h: 3.4, lit: false }], ['bench', 125.2, 12], ['way-lamp', 129, 12, { lit: 'waylamp' }], ['grass', 130.6, 12],
    ],
  },
  wear: { coat: 'coat', slate: 'slate' },
  music: { mode: 'aeolian', root: 'D', bpm: 56, bed: 'wind', voices: ['bell'] },

  zones: [
    { id: 'outpost', rect: [0, 13, 22, 8], darkness: 0.5, zoom: 1.3, floor: 'wood', ambience: 'indoor' },
    { id: 'yard', rect: [22, 0, 18, 21], name: 'The ash yard' },
    { id: 'gorge', rect: [40, 0, 12, 30] },
    { id: 'sunken', rect: [52, 0, 18, 30], name: 'The sunken yard' },
    { id: 'loft', rect: [61, 14, 6, 6], darkness: 0.5, ambience: 'indoor', floor: 'wood' },
    { id: 'tower', rect: [70, 6, 14, 24], name: 'The way-tower', darkness: 0.68, ambience: 'indoor', floor: 'masonry' },
    { id: 'ridge', rect: [84, 0, 23, 30], name: 'The ridge' },
    { id: 'overlook', rect: [107, 0, 25, 30], darkness: 0.42 },
  ],
  posts: {
    desk: { ws: 'outpost', frame: [35, 13, 22, 10], later: true },
    'tower-post': { ws: 'outpost', frame: [69, 11, 16, 16] },
    'ridge-post': { ws: 'outpost', frame: [94, 6, 19, 9] },
  },
  // `next` can be looked at once the first bridge stands. It is somebody else's page: nothing on it can be changed.
  pages: { outpost: { label: 'outpost', chips: ['init', 'validate', 'plan', 'apply', 'state list', 'destroy'] }, next: { label: 'next', readonly: ['main.tf'], newFiles: false, hidden: true, locked: 'solved:gorge' } },
  slate: { needs: 'slate', missing: 'ch1.nib.no_slate' },
  bind: { 'outpost-gorge': { entity: 'bridge' }, 'way-lamp': { entity: 'lamp' }, 'ridge-step': { entity: 'bridge' } },
  toy: { kind: 'sail', needs: 'coat', gust: { on: 3, off: 0.9 } },
  entities: [{ id: 'front', type: 'door', x: 21.5, y: 20, w: 0.6, h: 3, open: c => !!c.flags.coat && !!c.flags.slate }],

  start: [
    ['pose', 'sleep'], ['nib', { to: [11, 16.4], mood: 'worried' }], ['wait', 1.3], ['nib', { to: [6.4, 17.7], mood: 'alert', flare: 1 }], ['wait', 1.1], ['pose', 'sit'], ['sfx', 'interact'], ['wait', 0.9],
    ['say', 'ch1.companion.wake'], ['pose', null], ['nib', { to: null }], ['card'], ['quest', 'Get up. Look around.'], ['keys', 'move'],
  ],
  spots: {
    bed: { label: 'Look at the ash', once: [['say', 'ch1.companion.footprints']] },
    mugs: { label: 'Look', once: [['say', 'ch1.nib.mugs']] },
    log: { label: 'Read', once: [['lore', 'lore.ch1.log']] },
    calendar: { label: 'Look', once: [['bark', 'ch1.nib.calendar']] },
    desk: { label: 'Take the slate', once: [['lore', 'scrollback'], ['say', 'ch1.companion.scrollback'], ['sfx', 'pickup'], ['flag', 'slate'], ['give', 'slate'], ready], again: [['page', 'outpost']] },
    coat: { label: 'Take the coat', when: g => !has(g, 'coat'), once: [['sfx', 'cloth'], ['flag', 'coat'], ['give', 'coat'], ['say', 'ch1.companion.coat'], ready] },
    label: { label: 'Read the label', when: g => has(g, 'coat'), once: [['lore', 'lore.ch1.label']] },
    gust: { label: 'Look', once: [['bark', 'ch1.nib.gust'], ['keys', 'sail']] },
    'post-ledge': { label: 'Look through', once: [['frame', [40, -6, 60, 30], 3.2], ['say', 'ch1.nib.scope']] },
    edge: { label: 'Look', once: [['say', 'ch1.companion.sockets'], ['keys', 'look']] },
    store: { label: 'Look', once: [['bark', 'ch1.nib.store']] },
    fragment: { label: 'Pick up', once: [['give', 'fragment.lamp'], ['bark', 'ch1.nib.torn']] },
    receipt: { label: 'Read', once: [['mood', 'worried'], ['lore', 'lore.ch1.receipt'], ['bark', 'ch1.nib.receipt']] },
    'tower-post': { label: 'Slate dock', once: [['bark', 'ch1.nib.rings']] },
    'ridge-post': { label: 'Slate dock', once: [['bark', 'ch1.nib.ridge']] },
    lookout: { label: 'Sit', once: [['pose', 'sit'], ['frame', [74, -8, 60, 30], 3], ['say', 'ch1.nib.lookout'], ['pose', null]] },
  },
  triggers: [
    { id: 'name', rect: [9, 17, 3, 4], do: [['say', 'ch1.companion.name']] },
    { id: 'door', rect: [19.4, 16, 2, 5], once: false, when: g => !has(g, 'coat', 'slate') && g.at.x > 18, do: [door] },
    { id: 'crate', rect: [23.6, 16, 2, 5], do: [['keys', 'jump']] },
    { id: 'gust', rect: [31, 15, 5, 6], do: [['keys', 'sail']] },
    { id: 'gorge', rect: [35.4, 15, 5, 6], do: [['frame', [35, 11, 22, 13], 2.6], ['say', 'ch1.companion.gorge'], ['keys', 'slate']] },
    { id: 'gorge-quest', rect: [35, 14, 5, 7], once: false, when: g => !g.done.has('gorge'), do: [['quest', 'There is a page about a bridge.']] },
    { id: 'crossed', rect: [52, 17, 2, 4], do: [['say', 'ch1.companion.bridge'], (c, g) => crossedWell(g) && g.achieve('measure_twice')] },
    { id: 'down', rect: [52, 17, 4, 4], once: false, when: g => !g.done.has('lamp'), do: [['quest', 'Find a way up to the ridge.']] },
    { id: 'ladder', rect: [53, 17, 2, 4], do: [['keys', 'climb']] },
    { id: 'dark', rect: [70.4, 22, 3, 5], do: [['say', 'ch1.nib.dark'], ['look', 'tower-post'], ['wait', 1], ['nib', { look: null }]] },
    { id: 'dark-quest', rect: [70, 22, 6, 5], once: false, when: g => !g.done.has('lamp'), do: [['quest', 'It is dark in the way-tower.']] },
    { id: 'ridge', rect: [84, 9, 3, 4], do: [['quest', 'Follow the ridge.']] },
    { id: 'gap', rect: [96, 9, 4, 4], do: [['frame', [93, 5, 20, 11], 1.8], ['bark', 'ch1.nib.gap']] },
    { id: 'gap-quest', rect: [94, 9, 6, 4], once: false, when: g => !g.done.has('ridge'), do: [['quest', 'Another gap. No page for this one.']] },
    { id: 'over', rect: [107, 9, 4, 4], do: [['bark', 'ch1.nib.over'], ['quest', 'To the lamp on the overlook.']] },
  ],
  on: [
    { event: 'slate', once: true, do: [['bark', 'ch1.nib.page']] },
    { event: 'command', once: true, when: g => ran(g, 'terraform init') && g.last.ws === 'outpost', do: [['sfx', 'warm'], ['flag', 'warm'], ['say', 'ch1.companion.init']] },
    { event: 'command', once: true, when: g => said(g, /lock file/), do: [['bark', 'ch1.nib.makers']] },
    { event: 'command', once: true, when: g => g.last.ws === 'next' && !g.last.ok, do: [['mood', 'worried'], ['bark', 'ch1.nib.next']] },
    { event: 'command', once: true, when: g => said(g, /NotEnoughInStore/), do: [['bark', 'ch1.nib.rack']] },
    { event: 'command', once: true, when: g => ran(g, 'terraform plan') && !!g.last.plan?.summary.add, do: [['flag', 'planned'], ['say', 'ch1.companion.first_plan']] },
    { event: 'applied', once: true, when: g => !!bridge(g) && !spans(g.s.cloud, 'outpost-gorge', 12), do: [['flag', 'planned'], ['say', 'ch1.companion.short']] },
    { event: 'applied', once: true, when: g => !!lamp(g) && !lit(g.s.cloud, 'way-lamp', 6), do: [['bark', 'ch1.nib.dim']] },
  ],
  puzzles: {
    gorge: { zone: 'gorge', bypass: [52, 17, 3, 4], solved: [['flag', 'planned'], ['mood', 'wonder'], ['quest', 'Cross.']] },
    lamp: { zone: 'tower', bypass: [82, 9, 4, 3], solved: [['mood', 'happy'], ['quest', 'Climb.']] },
    ridge: { zone: 'ridge', bypass: [107, 9, 3, 4], solved: [['quest', 'To the overlook.']] },
    loft: { zone: 'loft', bypass: [61.5, 15, 5, 5], room: 'loft', solved: [['sfx', 'secret']] },
  },
  hints: [
    { id: 'wake', when: g => !has(g, 'coat', 'slate'), tiers: ["Cold out. You'd want something to wear, and something to read.", "The slate's on its dock. The coat's on its hook, by the door."] },
    { id: 'timber', when: g => said(g, /NotEnoughInStore/), concept: 'plan', mark: 'length', tiers: ['Twenty lengths in the rack, and not one more.', 'Everything that stands is borrowing from the same rack.', 'Add up every length on the page. The sum has to fit in the rack.'] },
    { id: 'yard', when: g => !g.done.has('gorge') && !has(g, 'planned') && g.at.x < 33, tiers: ["East. It's mostly east, from here."] },
    { id: 'page', when: g => !g.done.has('gorge') && !has(g, 'planned') && g.at.x < 53, concept: 'init', mark: 'resource "reach_bridge"', tiers: ['The bridge is gone. The *writing* about the bridge is still on the slate.', "A page does nothing until something reads it. First it has to know who builds bridges.", 'Under the terminal: init wakes the makers, plan shows you the ghost, apply makes it real. In that order.'] },
    { id: 'gorge', when: g => !g.done.has('gorge') && g.at.x < 53, concept: 'plan', mark: 'length', tiers: 'hint.ch1' },
    { id: 'cross', when: g => g.at.x < 52 && !g.done.has('ridge'), tiers: ["It holds. I've been over it twice already. In spirit."] },
    { id: 'fragment', when: g => !g.done.has('lamp') && !got(g), tiers: ["There's paper down there, under the loft. I can see an edge of it.", 'Down the ladder, then along to the right.'] },
    { id: 'dark', when: g => !g.done.has('lamp') && !lamp(g), concept: 'resources', tiers: ["Moss goes hard where light touches it. There's no light.", "The torn piece describes a lamp. Your page doesn't. Not yet.", 'The piece is waiting above the page: put it *under* the bridge, not over it. Then plan and apply, as before.'] },
    { id: 'lamp', when: g => !g.done.has('lamp'), concept: 'plan', mark: 'brightness', tiers: ['The top ledge is still soft. The light gives out before it gets there.', 'The rings on the wall say how far. The page says how bright.', "One number in the lamp's block is too small. The rings are numbered."] },
    { id: 'climb', when: g => g.at.x < 84 && !g.done.has('ridge'), tiers: ["Up, ledge to ledge. I'll go first and look worried."] },
    { id: 'walk', when: g => !g.done.has('ridge') && g.at.x < 93, tiers: ['Along the ridge. The lamp at the far end is the big one.'] },
    { id: 'ridge', when: g => !g.done.has('ridge'), concept: 'resources', tiers: ['Two sockets, clean as spoons, and not a word written about them.', 'One block, one bridge. So: two bridges...', "Write a second block under the first. A new name, and the site that's painted on the sign."] },
    { id: 'end', when: g => g.at.x >= 84, tiers: ["The big lamp. That's where we'll see the others from."] },
  ],
  finale: [
    ['quest', null], ['pose', 'sit'], ['nib', { to: [122.9, 9.4], look: [129, 7], mood: 'wonder' }], ['wait', 0.8], ['sfx', 'lamp'], ['flag', 'waylamp'], ['shake', 0.12], ['frame', [98, -4, 36, 20], 3.4], ['nib', { look: [90, 2] }], ['sfx', 'bell'], ['frame', [84, -10, 50, 27], 3.6],
    ['mood', 'sad'], ['say', 'ch1.companion.end'], ['cinematic', 'lone-lamp'], ['end', 'ch02'],
  ],
  restart: [['quest', 'See what is outside.']],
  forget: ['warm', 'waylamp', 'planned'],

  items: {
    slate: { title: 'The slate', text: 'Cracked across one corner. It holds pages, and something behind the pages that acts on them.' },
    coat: { title: 'An ochre coat', text: 'Too large. It fills when the air goes up.' },
  },
  fragments: { lamp: { title: 'A page about a lamp', note: 'Torn from something longer. The figure at the end looks small.' } },
  lore: {
    'lore.ch1.log': { title: 'Outpost Log, last page', text: 'Wind nil. Fog low. Lamps out along the ridge one at a time, far end first, like someone going round the house at bedtime. I have never been so frightened of anything so tidy.' },
    'lore.ch1.label': { title: 'Label in the coat', text: 'PROPERTY OF THE CARETAKER.\nUnder it, in newer thread: *whoever that is by now.*' },
    'lore.ch1.receipt': { title: 'Receipt, kettle parts', text: "One kettle, dented. One survey lens.\nPurpose of purchase: 'company'.\nNot entered on the inventory. Nobody needs to know I've started talking to it." },
    scrollback: { title: 'Old scrollback, under the crack', record: true, text: '\u2571\u2571\u2571\u2571\u2571\u2571\u2571: Still creating... [10y11m elapsed]\n\u2571\u2571\u2571\u2571\u2571\u2571\u2571: Still creating... [11y elapsed]\n\nApply complete! Resources: 1 added, 0 changed, 0 destroyed.' },
  },
  dialogue: {
    'ch1.companion.wake': [nib("You're up. Good. That's good. You're very... up.", 'happy'), nib("Don't talk if you don't want to. I'll cover for us both.", 'calm')],
    'ch1.companion.name': [nib("I'm Nib. Survey lantern. Not a kettle, whatever you're thinking.", 'cross')],
    'ch1.companion.coat': [nib("That was the Caretaker's. So I suppose... well. It's cold out.", 'sad')],
    'ch1.companion.footprints': [nib("Ash gets everywhere. Shall we look at the door? It's an excellent door.", 'worried')],
    'ch1.companion.scrollback': [nib("\"One added.\" I've had a look round for it.", 'worried'), nib("Couldn't tell you what it was. Anyway! Bridge.", 'happy')],
    'ch1.companion.gorge': [nib("There was a bridge here. There's still a *page* about a bridge.", 'sad')],
    'ch1.companion.sockets': [nib("Not a splinter. Tidy sort of storm, wasn't it.", 'worried')],
    'ch1.companion.init': [nib("Hear that? The outpost's remembered who it knows.", 'wonder')],
    'ch1.companion.first_plan': [nib("Don't step on it! It's only what you've *said* so far.", 'alert')],
    'ch1.companion.short': [nib("A very fine half of a bridge. The page doesn't mind being changed.", 'calm')],
    'ch1.companion.bridge': [nib("Eleven years I've looked at that gap.", 'wonder'), nib("I'm fine. It's condensation.", 'sad')],
    'ch1.companion.end': [nib('The others used to light back, all down the ridge.', 'sad'), nib("Let's go and ask them why not.", 'calm')],
    'ch1.nib.mugs': [nib('Two mugs. One of them has grown a coat.', 'wonder'), nib("The other one's never been used.", 'worried')],
    'ch1.nib.calendar': [nib("Stopped at sixty-one. I'd have turned the page. No thumbs.", 'calm')],
    'ch1.nib.no_slate': [nib("Nothing to write on yet. There's a slate on the dock.", 'calm')],
    'ch1.nib.door_coat': [nib('Not dressed like that. There\'s a coat.', 'calm')],
    'ch1.nib.door_slate': [nib("Bring the slate. You'll want something to read.", 'calm')],
    'ch1.nib.gust': [nib('Warm air, up out of the old workings. It lifts anything with enough coat.', 'calm')],
    'ch1.nib.scope': [nib('Every one of those was lit. I still count them. Habit.', 'sad'), nib('None. Still none.', 'sad')],
    'ch1.nib.store': [nib("Twenty lengths. That's all the timber there is.", 'calm')],
    'ch1.nib.page': [nib("There it is. In writing, it's a perfectly good bridge.", 'calm')],
    'ch1.nib.makers': [nib("It's forgotten who builds bridges. It does say what would remind it.", 'calm')],
    'ch1.nib.next': [nib('That one? Old. Not ours. It never opened for me either.', 'worried')],
    'ch1.nib.rack': [nib("Twenty lengths in the rack. It can count. It's a good rack.", 'calm')],
    'ch1.nib.torn': [nib('A page about a lamp. Half of one. It still reads.', 'happy')],
    'ch1.nib.receipt': [nib("That's... private. Lots of people buy kettle parts.", 'worried')],
    'ch1.nib.dark': [nib('Way-tower. The moss used to hold, when there was light to hold it.', 'worried')],
    'ch1.nib.rings': [nib('Three, six, nine. Somebody measured how far the light got.', 'calm')],
    'ch1.nib.dim': [nib("Cosy. It doesn't reach the top, mind.", 'calm')],
    'ch1.nib.ridge': [nib('RIDGE-STEP, the sign says. Every site has a name.', 'calm')],
    'ch1.nib.lookout': [nib("Somebody used to sit up here. It's a bench for two.", 'sad')],
    'ch1.nib.gap': [nib('Same trouble, smaller. Only nobody ever wrote this one down.', 'calm')],
    'ch1.nib.over': [nib('You wrote that one yourself. From nothing. I watched.', 'wonder')],
    'hint.ch1': ['The ghost stops before the far ledge does.', 'The page says how long. The gorge has its own opinion.', "Count the ledge posts, then look at the number inside the bridge's braces."],
  },
  report: { text: 'Nothing fell here. It was removed.', concepts: ['iac', 'init', 'plan', 'apply', 'resources', 'validate', 'destroy'], next: "The road goes down into the Provider's Forest. To be continued." },
}
/** Once both are taken there is somewhere to go. */
function ready(c, g) { if (c.flags.slate && c.flags.coat) g.director.setQuest('See what is outside.'); if (!c.flags.told && c.flags.slate) { c.flags.told = true; g.ui.toast('The slate', 'slate', `${g.input.label('slate')} opens it anywhere`) } }
function door(c, g) { if (g.time - (c.flags.knocked ?? -99) < 9) return; c.flags.knocked = g.time; g.director.speak(c.flags.coat ? 'ch1.nib.door_slate' : 'ch1.nib.door_coat'); g.world.lookAt = g.director.point(c.flags.coat ? 'desk' : 'coat'); g.world.lookFor = 2.5 }

export { chapter }
export default compile(chapter, layouts.ch01)
