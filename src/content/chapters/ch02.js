// Chapter 2: Provider's Forest. Drama and dressing (GAME_DESIGN.md 3.2). Geometry: configs/layouts.js. Truth: configs/ch02.js.
// Lines with a `ch2.*` id are the story bible's. The forest itself is painted in world/art/ch02.js.
import { at, BOUNCE, offBy } from '../configs/geometry.js'
import { defineEvidence } from '../evidence.js'
import { layouts } from '../configs/layouts.js'
import { compile } from '../../world/compile.js'
import { forest } from '../../world/art/ch02.js'

const nib = (text, mood) => ({ who: 'nib', text, mood })
const sorrel = (text, mood) => ({ who: 'sorrel', text, mood })
const has = (g, ...f) => f.every(x => g.flags.has(x))
const failed = g => !!g.last && !g.last.ok && !g.last.cancelled
const said = (g, re) => failed(g) && [...g.last.summaries, ...g.last.details].some(s => re.test(s))
const mast = (g, site) => at(g.s.cloud, 'signal_mast', site)
const throws = (g, site) => BOUNCE[mast(g, site)?.tone] ?? 0
const bridge = g => at(g.s.cloud, 'reach_bridge', 'bough')
const relay = g => at(g.s.cloud, 'signal_relay', 'crown')
const looked = (g, type, key, v) => !!g.last?.ok && !!g.last.plan?.actions.some(a => a.mode === 'data' && a.type === type && (v === undefined || a.after?.[key] === v))
const finds = (g, bearing, distance) => !!relay(g) && offBy(relay(g).bearing, bearing) <= 2 && relay(g).power >= distance
/** Did the page ask the beacon, rather than being told? Read from the state, where a lookup leaves its answer. */
const asked = s => (s.ws.canopy.state?.resources ?? []).some(r => r.mode === 'data' && r.type === 'signal_beacon' && r.instances?.some(i => i.attributes?.region === 'east-fog'))
const stamp = (c, g) => { g.give('maker'); g.world.taken['maker-stamp'] = true }
const quiet = on => (c, g) => g.audio.setMood(on ? null : g.world.th.music)

const chapter = {
  id: 'ch02', title: "Provider's Forest", subtitle: 'They were built to talk. Nobody has asked them anything lately.', year: '72',
  look: {
    palette: ['#0f2a2a', '#2f6f5e', '#f2c14e', '#d8f3de'],
    sky: { top: '#061519', bottom: '#2c6a5c', horizon: '#b9e6c4', orb: { x: 0.52, y: 0.2, r: 34, color: '#e9ffe9' }, stars: 0.9 },
    weather: 'spores', darkness: 0.34,
    props: [
      ['socket', 19, 78], ['bench', 34.5, 78], ['crate', 21.5, 78, { s: 0.95 }], ['crate', 22.4, 78], ['barrel', 15.2, 78], ['lantern', 11.4, 75.4, { len: 0.5, lit: 'warm', r: 5 }],
      ['mushrooms', 2.8, 78], ['mushrooms', 26.2, 78], ['mushrooms', 40.6, 78], ['grass', 3.6, 78], ['grass', 17.4, 78], ['grass', 27.6, 78], ['grass', 36.6, 78], ['grass', 38.4, 78], ['rock', 24.9, 78, { s: 0.4 }],
      ['socket', 8, 66], ['mushrooms', 6.7, 66], ['nail-post', 13.4, 66], ['grass', 21, 70], ['grass', 32, 74], ['mushrooms', 27, 57], ['crate', 19, 57],
      ['socket', 13.6, 48], ['socket', 27.4, 48, { flip: true }], ['grass', 3, 48], ['lamppost', 6.4, 48, { h: 3, lit: false }], ['wire-nest', 36.5, 48], ['grass', 30, 48], ['mushrooms', 41, 48], ['grass', 26, 39], ['mushrooms', 35, 39],
      ['fog-bank', 17.5, 46.6, { w: 20, until_: 'solved:bough' }],
      ['rose', 19, 30], ['socket', 19, 30.02], ['dead-lamp', 5.2, 15.5, { when: 'north' }], ['answer', 38.4, 20.4, { when: 'answered' }],
    ],
  },
  wear: { coat: () => true, slate: () => true },
  music: { mode: 'dorian', root: 'C', bpm: 60, bed: 'masts' },
  zones: [
    { id: 'glade', rect: [2, 74, 40, 10], darkness: 0.5 },
    { id: 'under', rect: [2, 58, 32, 16], name: 'Under the canopy', darkness: 0.42 },
    { id: 'hollow', rect: [35, 62, 7, 3], darkness: 0.55, zoom: 1.35, floor: 'wood', ambience: 'indoor' },
    { id: 'canopy', rect: [2, 50, 40, 8], darkness: 0.36 },
    { id: 'bough', rect: [2, 40, 40, 9], name: 'The fog line', darkness: 0.3 },
    { id: 'crown', rect: [2, 0, 40, 39], name: 'The crown', darkness: 0.26 },
  ],
  posts: {
    'root-post': { ws: 'canopy', frame: [9, 68, 26, 11.5] },
    'canopy-post': { ws: 'canopy', frame: [2, 54, 26, 13] },
    'bough-post': { ws: 'canopy', frame: [8, 42, 24, 9.5] },
    'crown-post': { ws: 'canopy', frame: [8, 17, 22, 14] },
  },
  pages: { canopy: { label: 'canopy', chips: ['init', 'validate', 'plan', 'apply', 'state list', 'destroy'] } },
  bind: { 'root-mast': { entity: 'mast', h: 236 }, 'canopy-mast': { entity: 'mast', h: 250 }, bough: { entity: 'bridge', span: 13 }, crown: { entity: 'relay' } },
  entities: [
    { id: 'peg', type: 'peg', x: 12.8, y: 48, text: 'BOUGH', reads: 'reach_site', site: 'bough' },
    { id: 'echo-east', type: 'echo', x: 19, y: 23, site: 'east-fog', reads: 'signal_beacon', bearing: 74, distance: 7, lit: '"last night"', by: '""' },
    { id: 'echo-north', type: 'echo', x: 19, y: 23, site: 'north-ridge', reads: 'signal_beacon', bearing: 338, distance: 3, lit: '"year 61"', by: '"core"', dead: true },
    { id: 'choir', type: 'choir', x: 22, y: 40, path: [] },
    { id: 'sorrel-bough', type: 'visitor', x: 30.4, y: 48, who: 'sorrel', shown: c => c.solved.has('bough') && c.player.y > 39.2 && !c.solved.has('relay'), do: [{ say: 'ch2.sorrel.ladder' }] },
    { id: 'sorrel-crown', type: 'visitor', x: 22.6, y: 30, who: 'sorrel', shown: c => c.solved.has('bough') && (c.player.y <= 39.2 || c.solved.has('relay')), do: [{ if: 'answered', then: [{ say: 'ch2.sorrel.managed' }], else: [{ say: 'ch2.sorrel.plates' }] }] },
  ],

  start: [['wait', 0.7], ['card'], ['quest', 'Down among the masts.'], ['bark', 'ch2.nib.in']],
  spots: {
    'rhyme-stub': { label: 'Look at the carving', once: [['frame', [3, 72, 9, 6.4], 1.4], ['say', 'ch2.sorrel.version']] },
    sorrel: { when: g => !g.done.has('bough'), once: [['say', 'ch2.sorrel.meet'], ['say', 'ch2.companion.deflect'], ['quest', 'Nobody has told the masts who is speaking.']], again: [['say', 'ch2.sorrel.meet_again']] },
    'root-post': { label: 'Slate dock', once: [['bark', 'ch2.sorrel.masts']] },
    'maker-stamp': { stay: true, label: 'Look at the crate', when: g => !g.items.has('maker'), once: [stamp, ['sfx', 'pickup'], ['bark', 'ch2.nib.stamp']] },
    card: { label: 'Read the card', once: [['lore', 'lore.ch2.card']] },
    bench: { label: 'Look', once: [['nib', { look: [39.6, 74.4] }], ['frame', [29, 69, 14, 9.6], 1.8], ['say', 'ch2.sorrel.bench'], ['say', 'ch2.companion.bench'], ['nib', { look: null }]] },
    'canopy-post': { label: 'Slate dock', once: [['bark', 'ch2.companion.canopy_in']] },
    plate: { label: 'Read the plate', once: [['lore', 'lore.ch2.plate']] },
    rhyme: { label: 'Read', once: [['lore', 'lore.ch2.rhyme'], ['say', 'ch2.companion.hollow']] },
    'bough-post': { label: 'Slate dock', once: [['bark', 'ch2.companion.bough_in']] },
    nest: { label: 'Look', once: [['bark', 'ch2.companion.nest']] },
    'crown-post': { label: 'Slate dock', once: [['bark', 'ch2.companion.relay_in']] },
    'relay-note': { label: 'Take the pages', once: [(c, g) => g.give('beacon'), ['bark', 'ch2.nib.pages']] },
  },
  triggers: [
    { id: 'near', rect: [8.4, 74, 3, 5], when: g => !has(g, 'spot:sorrel'), do: [['nib', { look: [12, 76] }], ['bark', 'ch2.nib.someone'], ['wait', 1.4], ['nib', { look: null }]] },
    { id: 'limp', rect: [22.6, 74, 3, 5], when: g => !g.done.has('maker'), do: [['bark', 'ch2.nib.limp']] },
    { id: 'gap', rect: [29, 74, 2, 5], once: false, when: g => !g.done.has('maker') && !has(g, 'spot:root-post'), do: [['quest', 'Nobody has told the masts who is speaking.']] },
    { id: 'spores', rect: [26, 69.5, 7, 4.8], do: [['bark', 'ch2.companion.spores']] },
    { id: 'canopy', rect: [9, 62, 4, 4.4], when: g => !g.done.has('canopy'), do: [['frame', [3, 54, 26, 14.4], 2.2], ['quest', 'The canopy mast hums a wrong note.']] },
    { id: 'high', rect: [18, 53, 10, 4.4], do: [['bark', 'ch2.nib.swings'], ['quest', 'Up, by the nests.']] },
    { id: 'west', rect: [2, 44, 9, 4.4], when: g => !g.done.has('bough'), do: [['frame', [4, 39, 26, 14], 2.2], ['quest', 'The far side is somewhere in the fog.']] },
    { id: 'east', rect: [27.4, 44, 3, 4.4], when: g => g.done.has('bough'), do: [['quest', 'Up the ladder, to the crown.']] },
    { id: 'crown', rect: [14, 26, 9, 4.4], when: g => !g.done.has('relay'), do: [['frame', [8, 16.4, 22, 15], 2.6], ['say', 'ch2.sorrel.came_up'], ['quest', 'Something out there answers.']] },
  ],
  on: [
    { event: 'command', once: true, when: g => !g.done.has('maker') && failed(g) && !g.items.has('maker'), do: [['bark', 'ch2.sorrel.maker'], stamp, ['sfx', 'pickup']] },
    { event: 'command', once: true, when: g => !g.done.has('maker') && g.items.has('maker') && said(g, /lock file|not installed|terraform init/i), do: [['bark', 'ch2.nib.fetch']] },
    { event: 'command', once: true, when: g => g.done.has('maker') && !g.done.has('canopy') && failed(g), do: [['bark', 'ch2.companion.hum']] },
    { event: 'applied', once: true, when: g => !!mast(g, 'canopy-mast') && throws(g, 'canopy-mast') < 9, do: [['bark', 'ch2.companion.canopy_low']] },
    { event: 'applied', once: true, when: g => !!bridge(g) && bridge(g).length < 13, do: [['bark', 'ch2.companion.bough_fail']] },
    { event: 'command', once: true, when: g => said(g, /no site matches/), do: [['bark', 'ch2.nib.peg']] },
    { event: 'command', once: true, when: g => looked(g, 'reach_site') || looked(g, 'signal_beacon'), do: [['bark', 'ch2.companion.data']] },
    { event: 'command', once: true, when: g => looked(g, 'signal_beacon', 'region', 'east-fog'), do: [['flag', 'read:east-fog'], ['sfx', 'hint']] },
    { event: 'command', once: true, when: g => looked(g, 'signal_beacon', 'region', 'north-ridge'), do: [['flag', 'read:north-ridge'], ['sfx', 'hint']] },
    { event: 'applied', once: true, when: g => finds(g, 338, 3), do: [['flag', 'north'], ['flag', 'read:north-ridge'], ['mood', 'sad'], ['say', 'ch2.companion.north']] },
    { event: 'applied', once: true, when: g => !!relay(g) && offBy(relay(g).bearing, 74) <= 2 && relay(g).power < 7, do: [['bark', 'ch2.sorrel.relay_weak']] },
    { event: 'applied', once: true, when: g => !!relay(g) && offBy(relay(g).bearing, 74) > 2 && !finds(g, 338, 3), do: [['bark', 'ch2.nib.nothing']] },
    { event: 'command', once: true, when: g => g.done.has('bough') && !g.done.has('relay') && failed(g) && g.at.y < 39, do: [['bark', 'ch2.sorrel.relay_fail']] },
  ],
  puzzles: {
    maker: { zone: 'glade', bypass: [26, 70, 7, 4.2], solved: [['quest', null], ['mood', 'wonder'], ['say', 'ch2.sorrel.maker_ok'], ['beat', 2], ['quest', 'Up. The spores will have you.']] },
    canopy: { zone: 'under', bypass: [18, 53, 10, 4.2], solved: [['quest', null], ['mood', 'happy'], ['say', 'ch2.companion.canopy_ok'], ['beat', 2], ['quest', 'Up, on the high note.']] },
    bough: { zone: 'bough', bypass: [27.4, 44, 14, 4.2], solved: [['quest', null], ['mood', 'wonder'], ['say', 'ch2.companion.bough_ok'], ['beat', 2.2], ['quest', 'Across.']] },
    relay: {
      zone: 'crown',
      solved: [
        ['quest', null], ['mood', 'wonder'], ['flag', 'read:east-fog'], ['beat', 2.4], (c, g) => g.closeSlate(true),
        ['say', 'ch2.nib.record'], ['say', 'ch2.sorrel.beacon'],
        ['nib', { look: [12.4, 12.5] }], ['flag', 'wave'], ['frame', [5, 10, 34, 19], 1.8], ['frame', [5, 32, 34, 19], 2], ['frame', [5, 55, 34, 19], 2.2], quiet(true),
        ['nib', { look: [38.4, 20.4] }], ['frame', [13, 14.4, 32, 21], 4.4], ['flag', 'answered'], ['frame', [13, 14.4, 32, 21], 3], ['say', 'ch2.companion.two'], quiet(false),
        ['say', 'ch2.sorrel.told'], ['nib', { look: null }], (c, g) => asked(g.session) && g.achieve('asked_nicely'), ['beat', 1.2], ['quest', 'Stand with Sorrel a minute.'],
      ],
    },
  },
  hints: [
    { id: 'meet', when: g => !g.done.has('maker') && !has(g, 'spot:sorrel') && g.at.y > 74, tiers: ["There's somebody by the sheds. Shall we? You go first."] },
    { id: 'maker', when: g => !g.done.has('maker'), concept: 'providers', mark: 'required_providers', tiers: ["Nobody's told it who makes the signals.", "Page names one maker. There's two things on it.", "Maker's stamp goes up top, beside the other one. Then wake them again."] },
    { id: 'climb', when: g => g.done.has('maker') && !g.done.has('canopy') && g.at.y > 67, tiers: ['Land on a spore and let it sing. It does the rest.', 'Three of them. Right, up, and then back over to the left.'] },
    { id: 'canopy', when: g => g.done.has('maker') && !g.done.has('canopy'), concept: 'validate', mark: 'signal_mast', tiers: ["It's asking after a mast that isn't there.", 'Right mast, wrong name. And then: is that note loud enough for up here?', 'Fix the name it borrows from. Then either raise the root, or give this one its own tone.'] },
    { id: 'nests', when: g => g.done.has('canopy') && !g.done.has('bough') && g.at.y > 49, tiers: ['The spore by the canopy mast throws right up to the next deck.', 'Then left, nest to nest. They swing. Wait for them.'] },
    { id: 'bough', when: g => g.done.has('canopy') && !g.done.has('bough'), concept: 'data-sources', mark: 'length', tiers: ['We could build into the fog until it stops being fog.', "Somebody measured this once. Their card's by the post.", 'The survey card asks; the bridge can use the answer. Borrow its span for the length.'] },
    { id: 'crown', when: g => g.done.has('bough') && !g.done.has('relay') && g.at.y > 31, tiers: ['Over the bridge, and up the ladder.', 'One more spore, at the left end of the top deck. It listens to the canopy mast.'] },
    { id: 'relay', when: g => g.done.has('bough') && !g.done.has('relay'), concept: 'data-sources', mark: 'bearing', tiers: ["Two plates up there. One's a dead lamp.", 'Card says east. Ask the east one where it stands.', "Aim by the bearing it gives you. And it's a fair way off, so mind the power."] },
    { id: 'end', when: g => g.done.has('relay'), tiers: ["Sorrel's gone quiet. I think that's company, for Sorrel. Let's go and stand there."] },
  ],
  ends: g => has(g, 'answered') && g.done.has('relay'),
  finale: [['quest', null], ['nib', { look: [38.4, 20.4], mood: 'wonder' }], ['frame', [13, 14.4, 32, 21], 1.6], ['say', 'ch2.companion.auto'], ['wait', 0.8], ['say', 'ch2.sorrel.end'], ['frame', [13, 14.4, 32, 21], 2.6], ['end', 'ch03']],

  items: {},
  fragments: {
    maker: { title: "A tin maker's stamp", note: 'Still sticky. It came off a crate, and a crate came from somewhere.' },
    mast: { title: 'A page nailed to a mast', note: "One name on it is spelled the way you'd say it, not the way it's written." },
    survey: { title: "The surveyor's card", note: '"Stood here till noon for a gap in the fog. Didn\'t get one. Measured it anyway."' },
    relay: { title: 'A page about a relay', note: 'The bearing is blank. Somebody has rubbed it out more than once.' },
    beacon: { title: 'Rubbing of a beacon plate', note: 'It names a region. It does not name an owner.' },
  },
  lore: {
    'lore.ch2.card': { title: "Sorrel's tuning card", text: "Mast nine sings flat after rain. Mast twelve sings in a voice I don't know, always the same hour, always from the east.\nI have written *echo*. I wrote it in pencil." },
    'lore.ch2.plate': { title: "Maker's plate, 1.4", text: 'This release builds where it is told. It does not look first.\nScratched beneath: *Fixed in 2.0. Core won\'t upgrade. Core says it has never needed to look.*' },
    'lore.ch2.rhyme': { title: "Child's rhyme, carved low", text: "Name the maker, name the thing,\nask it kindly, make it sing.\nIf it's there and isn't yours,\nknock, and mind you shut the doors." },
  },
  dialogue: {
    'ch2.sorrel.meet': [sorrel("That's the Caretaker's coat."), sorrel('Only ever saw it on the ridge, mind. Never the face.')],
    'ch2.companion.deflect': [nib('Lots of people have coats!', 'worried')],
    'ch2.sorrel.meet_again': [sorrel("I'm listening. Not to you. No offence.")],
    'ch2.sorrel.version': [sorrel('One-point-four built my shed. On my other shed.')],
    'ch2.sorrel.masts': [sorrel("They're not dead. Nobody's told them who's speaking.")],
    'ch2.sorrel.maker': [sorrel("Your bridge-maker's grand with bridges. Wouldn't know a signal if it bit."), sorrel("Here. That's the stamp off the crate they came in.")],
    'ch2.sorrel.maker_ok': [sorrel("There she goes. Low and a bit rude. That's a root mast.")],
    'ch2.sorrel.bench': [sorrel('Good spot for not looking at anything in particular.')],
    'ch2.companion.bench': [nib("The seat's worn right through on the side facing that gap.", 'worried')],
    'ch2.companion.spores': [nib("It sang and it threw you. I'd be offended. You seem delighted.", 'happy')],
    'ch2.companion.canopy_in': [nib('This page is nailed on. Somebody was in a hurry, or in a temper.', 'calm')],
    'ch2.companion.hum': [nib('That mast is humming a semitone of pure disagreement.', 'cross')],
    'ch2.companion.canopy_low': [nib("It works. It just hasn't got much *throw*. Same note as the one below.", 'calm')],
    'ch2.companion.canopy_ok': [nib("Oh, that's high. I'll meet you up there. I'm going the long way.", 'wonder')],
    'ch2.companion.hollow': [nib('A house in a tree, for someone about this tall. Mind the ceiling.', 'wonder')],
    'ch2.companion.bough_in': [nib("I can see eight along, and then it's all just white.", 'worried'), nib("I don't like measuring what I can't see. Is there anyone we could ask?", 'worried')],
    'ch2.companion.bough_fail': [nib("It goes into the fog and doesn't come out. That's not a bridge, that's a pier.", 'worried')],
    'ch2.companion.data': [nib("We didn't make that. We only asked. And it *answered*.", 'wonder')],
    'ch2.companion.bough_ok': [nib("Somebody stood here once and measured it, so we wouldn't have to. Bless them.", 'happy')],
    'ch2.companion.nest': [nib('Signal wire. The birds have been listening in for years.', 'wonder')],
    'ch2.companion.relay_in': [nib("Three hundred and sixty ways to point it. I vote we don't guess.", 'calm')],
    'ch2.sorrel.relay_fail': [sorrel("You can't make a thing that's already lit. Ask it where it is.")],
    'ch2.companion.north': [nib("That's a lamp post. It was lit in sixty-one.", 'sad'), nib('Hello, lamp post.', 'sad')],
    'ch2.sorrel.relay_weak': [sorrel('Right way. Wrong shout. Louder.')],
    'ch2.sorrel.beacon': [sorrel('Say that again. Lit when?'), sorrel("Nine years I've had that down as an echo."), sorrel("The first two, I wasn't writing anything down.")],
    'ch2.companion.two': [nib('...Two.', 'wonder'), nib("Does that count? I'm counting it.", 'happy')],
    'ch2.sorrel.told': [sorrel("Fog lifts one hour a night. You'd have to be up, and looking."), sorrel('I did write to the Core. Twice. They sent a form.')],
    'ch2.companion.auto': [nib('Could be automatic. Things can be automatic.', 'worried'), nib('Somebody would still have to bring the oil.', 'sad')],
    'ch2.sorrel.managed': [sorrel('"Managed by", and then nothing. Funny thing to leave off.'), sorrel("Most folk forget to sign. That's somebody *not signing*.")],
    'ch2.sorrel.end': [sorrel('Road east goes by the Vault. Wipe your feet. He notices.')],
    'ch2.sorrel.ladder': [sorrel("I've a ladder round the back. You never asked.")],
    'ch2.sorrel.came_up': [sorrel('Came up the back ladder. I wanted to hear this one.')],
    'ch2.sorrel.plates': [sorrel('Two plates. One I know. The other one I only ever *heard*.')],
    'ch2.nib.in': [nib('Signal masts. They used to hum. You could hear it from the ridge, on a good night.', 'sad')],
    'ch2.nib.someone': [nib("There's somebody *there*. Do I look all right? Is my lid straight?", 'alert')],
    'ch2.nib.limp': [nib("Bouncy once, by the scuff marks. It's got nothing to sing along to.", 'sad')],
    'ch2.nib.stamp': [nib("A maker's stamp. It names whoever made the signals.", 'calm')],
    'ch2.nib.fetch': [nib("Named, but not sent for. It says how, there, under the red.", 'calm')],
    'ch2.nib.swings': [nib("Nests. Wire ones. They swing, so I shan't be looking.", 'worried')],
    'ch2.nib.peg': [nib("Nobody surveyed one called that. There's a peg by the edge with the name on.", 'calm')],
    'ch2.nib.pages': [nib('Two pages. One points at things. One only asks about them.', 'calm')],
    'ch2.nib.nothing': [nib("It's shouting at nothing. Beautifully, though.", 'calm')],
    'ch2.nib.record': [nib('It says: last lit, *last night*.', 'wonder')],
  },
  report: { tally: () => 'Lights that answered: 1. Names given: 0. Echoes, corrected: 1.', concepts: ['providers', 'validate', 'data-sources'], next: 'East, by the Vault.' },
}

const vane = files => /registry\.terraform\.io\/vane\/signal/.test(files?.['.terraform.lock.hcl'] ?? '')
defineEvidence('providers', {
  discovered: ev => ev.sub === 'init' && ev.chapter !== 'ch01',
  applied: (ev, m, c) => ev.sub === 'init' && ev.ok && ev.chapter === 'ch02' && ev.ws === 'canopy' && vane(c.session.ws.canopy.files),
})
const lookup = ev => !!ev.ok && !!ev.plan?.actions.some(a => a.mode === 'data')
defineEvidence('data-sources', { discovered: lookup, applied: (ev, m) => lookup(ev) && !!ev.steps?.length, mastered: ev => lookup(ev) && !!ev.steps?.length && Number(ev.chapter.slice(2)) >= 5 && !ev.hintTier })

const level = compile(chapter, layouts.ch02)
level.behind = forest
/** In the fog Nib measures eight tiles and no more. */
level.sight = w => (w.player.feet < 50 * 32 && w.player.feet > 40 * 32 && !w.flags['solved:bough'] ? 8 : 30)
// The layout's pads and movers, as this forest grows them.
const pads = layouts.ch02.pads
level.entities = level.entities.map(e => (e.type === 'bounce' ? { ...e, type: 'spore', site: pads[Number(e.id.slice(4))][3] } : e.type === 'platform' ? { ...e, type: 'nest' } : e))
// A room that no goal asks for: finding it is the puzzle.
level.entities.push({ id: 'in-hollow', type: 'zone', x: 35.4, y: 62.4, w: 6.4, h: 2.8 })
level.puzzles.push({ id: 'hollow', room: 'hollow', optional: true, goal: () => false, do: [{ sound: 'secret' }] })
level.triggers.push({ id: 'in-hollow', on: 'enter:in-hollow', do: [{ bypass: 'hollow' }] })

export { chapter }
export default level
