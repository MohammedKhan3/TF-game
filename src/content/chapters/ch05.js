// Chapter 5: Statekeeper's Library. Drama and dressing (GAME_DESIGN.md 3.5). Geometry: configs/layouts.js. Truth: configs/ch05.js.
// Three accounts of one stair: the page, the book, the stair itself. Later, three accounts of one bridge, and the other way round.
import { at } from '../configs/geometry.js'
import { LOCK_ID, lockOf } from '../configs/ch05.js'
import { layouts } from '../configs/layouts.js'
import { defineEvidence } from '../evidence.js'
import { compile } from '../../world/compile.js'
import { LEAVING } from '../../world/art/ch05.js'
import '../../world/toys/library.js'

const line = who => (text, mood) => ({ who, text, mood })
const nib = line('nib')
const ott = line('ottoline')
const thole = line('thole')
const has = (g, ...f) => f.every(x => g.flags.has(x))
const ran = (g, re) => !!g.last && !g.last.cancelled && re.test(g.last.cmd)
const said = (g, re) => !!g.last && !g.last.ok && g.last.summaries.some(s => re.test(s))
const rise = s => at(s.cloud, 'reach_stair', 'reading-room')?.rise ?? 0
const LOCKED = /state lock/i
const T = 32
/** A held view, in tiles. It stays until `free`. */
const hold = (x, y, w, h) => (c, g) => { g.cameraFrame = { x: x * T, y: y * T, w: w * T, h: h * T, minZoom: 0.5, maxZoom: 2 } }
const free = (c, g) => { g.cameraFrame = null }
const DESK = hold(3, 33.4, 22, 14.6) // with room below for what is said

const chapter = {
  id: 'ch05', title: "Statekeeper's Library", subtitle: 'What was remembered of the Reach, in 2,209 volumes, less one.', year: '72',
  look: {
    palette: ['#14171f', '#394b59', '#c9d6df', '#b5533c'], theme: 'library', terrain: 'frost', weather: 'dust', darkness: 0.34,
    styles: { 3: 'wood', 4: 'wood', 5: 'wood', 6: 'wood', 7: 'wood', 8: 'wood' },
    props: [
      // The back wall of the hall: bays and windows, left to right
      ['bay', 3.6, 42, { w: 4.6, h: 6, label: '1 - 299' }], ['lancet', 7.5, 34.5], ['bay', 12.6, 36, { w: 5, h: 9, deep: 0.6, fade: 0.55, full: 0.8 }], ['lancet', 17.8, 35], ['bay', 21.6, 35, { w: 4, h: 9, deep: 0.6, fade: 0.55 }], ['bay', 27.6, 33.4, { w: 6, h: 9, deep: 0.62, fade: 0.55 }],
      ['lancet', 12.6, 25.6, { w: 2.4, h: 9 }], ['lancet', 21.4, 24.6, { w: 2.4, h: 9 }], ['lancet', 27.4, 23, { w: 2.4, h: 9 }], ['lancet', 38, 25.4, { w: 2.4, h: 8 }],
      ['rail-ladder', 21, 35, { h: 8, rail: 60 }], ['lancet', 32.5, 27], ['bay', 38, 32.98, { w: 5, h: 6.4, label: '300 - 1100' }], ['lancet', 42.4, 30],
      ['bay', 36.6, 42, { w: 6, h: 6.6, deep: 0.55, fade: 0.5 }], ['bay', 43.4, 42, { w: 6, h: 6.6, deep: 0.55, fade: 0.5 }], ['lancet', 50.6, 39.6], ['lancet', 55.4, 39.6], ['bay', 62, 42, { w: 7, h: 6.6, deep: 0.55, fade: 0.5 }], ['bay', 70, 42, { w: 7, h: 6.6, deep: 0.55, fade: 0.5 }],
      ['bay', 61.3, 32.98, { w: 3.8, h: 2.4, deep: 0.5, fade: 0.45 }], ['bay', 68.4, 32.98, { w: 4, h: 4.6, label: '1101 - 2205' }], ['lancet', 50, 26], ['lancet', 56.6, 27.5], ['lancet', 66, 19], ['lancet', 69, 19],
      // The desk
      ['runner', 11, 42, { x2: 40 }], ['tall-clock', 10.6, 42, { order: 0 }], ['tall-clock', 47.4, 42, { order: 1 }], ['book-pile', 17.9, 42, { n: 6 }], ['drawers', 34.2, 42, { w: 3, h: 2.6 }], ['tall-clock', 39.9, 42, { order: 6 }],
      // Three accounts of a stair: chalked on the wall, engraved in the book, and the thing itself on its chocks
      ['chocks', 24, 42], ['height-marks', 32.6, 42, { n: 8, mark: 7 }], ['state-plate', 21, 39.4, { ws: 'reading', of: 'reach_stair', name: 'reading', attr: 'rise' }],
      ['lectern', 5.6, 24], ['tall-clock', 3.1, 24, { order: 2 }], ['book-pile', 7.8, 24, { n: 4 }],
      // Mezzanine and the chasm
      ['runner', 32.4, 33, { x2: 47.6 }], ['lectern', 34.5, 33, { color: '#394b59' }], ['tall-clock', 36, 33, { order: 3 }], ['gate-bell', 42.6, 28], ['book-pile', 41.2, 33, { n: 3 }],
      ['state-plate', 47.6, 30.1, { ws: 'archive', of: 'reach_bridge', name: 'stacks', attr: 'length', lock: true }], ['survey-posts', 48, 33.7, { count: 11 }],
      ['lock-seal', 53.5, 28.2, { top: 18 * T, ends: [[48 * T, 31 * T], [59 * T, 31 * T]] }], ['socket', 47.5, 33], ['socket', 59.5, 33, { flip: true }],
      // The stacks
      ['runner', 59.6, 33, { x2: 78 }], ['tall-clock', 72, 33, { order: 4 }], ['serial-shelf', 75.5, 33], ['drawers', 77.9, 33, { w: 1.4, h: 3.2 }], ['book-pile', 64, 33, { n: 7 }],
      ['hook-plate', 63, 27, { text: '2206' }], ['hook-plate', 67, 24, { text: '2207' }], ['hook-plate', 63, 21, { text: '2208' }], ['hook-plate', 71, 21, { text: '2209' }],
      ['empty-case', 56.5, 21], ['book-pile', 58.7, 21, { n: 3 }], ['candles', 54.8, 21],
      ['lectern', 76.5, 21, { color: '#8f4433' }], ['tall-clock', 74.2, 21, { order: 5 }], ['tube', 77.6, 21, { h: 5 }], ['high-door', 78.1, 21],
    ],
  },
  wear: { coat: 'ch5.dressed', slate: 'ch5.dressed' },
  music: { mode: 'aeolian', root: 'G', bpm: 40, bed: 'room' },
  zones: [
    { id: 'hall', rect: [0, 34, 80, 8], name: 'The reading room', floor: 'wood', ambience: 'indoor' },
    { id: 'balcony', rect: [1, 20, 9, 5], ambience: 'indoor', floor: 'wood' },
    { id: 'mezzanine', rect: [32, 20, 27, 13.5], name: 'The mezzanine', ambience: 'indoor', floor: 'wood' },
    { id: 'stacks', rect: [59, 16, 20, 17.5], name: 'The stacks', darkness: 0.56, ambience: 'indoor', floor: 'wood' },
    { id: 'alcove', rect: [53, 17, 7, 4], darkness: 0.6, zoom: 1.4, ambience: 'indoor' },
  ],
  posts: {
    'stair-post': { ws: 'reading', frame: [17, 32, 19, 11] },
    'stacks-post': { ws: 'archive', frame: [43, 25, 20, 12] },
    'shelf-post': { ws: 'archive', frame: [58, 18, 21, 16] },
  },
  pages: { reading: { label: 'reading', chips: ['plan', 'plan -refresh-only', 'apply', 'state show reach_stair.reading'] }, archive: { label: 'archive', chips: ['init', 'plan', 'apply', 'state list', 'state show reach_bridge.stacks'] } },
  bind: {
    'reading-room': { entity: 'stair' }, stacks: { entity: 'bridge', span: 11 },
    'volume-2206': { entity: 'lamp' }, 'volume-2207': { entity: 'lamp' }, 'volume-2208': { entity: 'lamp' }, 'volume-2209': { entity: 'lamp' },
  },
  entities: [{ id: 'heap', type: 'book-heap', x: 29.1, y: 42, site: 'reading-room' }, { id: 'still', type: 'stillness', x: 0, y: 0 }, { id: 'desk', type: 'front-desk', npc: 'ottoline', up: 'ch5.up', x: 15.6, y: 42 }],

  start: [
    ['flag', 'ch5.dressed'], ['nib', { mood: 'worried' }], ['wait', 0.8], ['card'], ['nib', { look: [14, 40] }], ['say', 'ch5.nib.hush'], ['nib', { look: null }], ['quest', 'Someone is at the desk.'],
  ],
  restart: [['quest', 'Someone is at the desk.']],
  spots: {
    ottoline: { label: 'Talk to Ottoline', once: [desk], again: [desk] },
    screen: { label: 'Look at the screen', once: [hold(12, 37, 9, 5.4), ['lore', 'screen'], ['say', 'ch5.ottoline.prompt'], free] },
    shelves: { label: 'Look', once: [['say', 'ch5.ottoline.state']] },
    flip: { label: 'Look', once: [['say', 'ch5.companion.flip'], ['say', 'ch5.nib.flip']] },
    rules: { label: 'Read', once: [['lore', 'lore.ch5.rules'], ['give', 'ticket'], ['flag', 'ticket'], ['sfx', 'pickup'], ['say', 'ch5.nib.ticket'], ['quest', 'Up the stair, to the gate.']], again: [['lore', 'lore.ch5.rules']] },
    chocks: { label: 'Look', once: [stairs, ['bark', 'ch5.nib.chocks']], again: [['bark', 'ch5.nib.chocks']] },
    'stair-post': { label: 'Slate dock', once: [stairs] },
    slip: { label: 'Read', once: [['lore', 'lore.ch5.slip'], ['bark', 'ch5.nib.slip']] },
    gate: { label: 'Ring for the gate', once: [ring] },
    'stacks-post': { label: 'Slate dock', once: [['bark', 'ch5.nib.archive']] },
    'shelf-post': { label: 'Slate dock', once: [['say', 'ch5.ottoline.volume_in']] },
    serial: { label: 'Look', once: [['say', 'ch5.ottoline.gap']] },
    v2208: { label: 'Look', once: [['frame', [53, 17, 8, 4.6], 1.6], ['say', 'ch5.companion.alcove']] },
    v2209: { label: 'Open 2209', when: g => g.done.has('volume'), once: [
      ['lore', 'lore.ch5.v2209'], ['wait', 0.5], DESK, ['wait', 1], ['say', 'ch5.ottoline.who'], free, ['nib', { mood: 'worried', look: [73, 19] }], ['wait', 0.6], ['say', 'ch5.companion.who'], ['nib', { look: null }], ['quest', 'Out, by the high door.'],
      c => { c.flags['ch5.read'] = true; c.entities.end.on = false }, // the door may be under their feet already
    ], again: [['lore', 'lore.ch5.v2209']] },
  },
  triggers: [
    { id: 'shelf', rect: [2.5, 38, 4, 4], when: g => has(g, 'ch5.met') && !has(g, 'ticket'), do: [['say', 'ch5.companion.flip'], ['bark', 'ch5.nib.flip']] },
    { id: 'up', rect: [33, 30, 3, 3], do: [['bark', 'ch5.nib.up']] },
    { id: 'chasm', rect: [45.2, 29, 3, 4], do: [['nib', { look: [53, 28], mood: 'worried' }], ['frame', [43, 23, 20, 12], 2.6], ['say', 'ch5.nib.seal'], ['nib', { look: null }], ['quest', 'One writer at a time.']] },
    { id: 'over', rect: [59, 30, 3, 3], do: [['frame', [58, 17, 21, 16], 2.4], ['bark', 'ch5.nib.over'], ['quest', '2209 is on a dark shelf.']] },
    { id: 'top', rect: [73, 18, 2, 3], do: [['bark', 'ch5.nib.top']] },
  ],
  on: [
    { event: 'command', once: true, when: g => g.last.ws === 'reading' && g.last.ok && !!g.last.plan?.actions.some(a => a.type === 'reach_stair' && a.action === 'update' && a.after.rise < 6), do: [['say', 'ch5.companion.stairs']] },
    { event: 'command', once: true, when: g => g.last.ws === 'reading' && g.last.ok && ran(g, /apply.*-refresh-only/) && !g.done.has('stair'), do: [['say', 'ch5.companion.refreshed']] },
    { event: 'applied', once: true, when: g => g.last.ws === 'reading' && rise(g.s) < 6 && !has(g, 'ch5.dropped'), do: [['flag', 'ch5.dropped'], ['say', 'ch5.ottoline.dropped']] },
    { event: 'command', once: true, when: g => g.last.ws === 'archive' && said(g, LOCKED), do: [['flag', 'ch5.locked'], ['sfx', 'thud'], ['say', 'ch5.ottoline.lock'], ['say', 'ch5.companion.lock'], ['say', 'ch5.nib.choice'], ['quest', 'Tell her about the stair. Or take the pen.']] },
    { event: 'command', once: true, when: g => ran(g, /apply.*-lock=false/) && g.last.ok, do: [['flag', 'ch5.around'], ['say', 'ch5.ottoline.around']] },
    { event: 'command', once: true, when: g => ran(g, /force-unlock/) && !g.last.ok, do: [['say', 'ch5.companion.wrongid']] },
    { event: 'command', once: true, when: g => ran(g, /force-unlock/) && g.last.ok && !lockOf(g.s) && !has(g, 'ch5.answered'), do: [['flag', 'ch5.forced'], ['shake', 0.2], ['say', 'ch5.ottoline.forced'], ['quest', 'The bridge in the page is longer.']] },
    { event: 'command', once: true, when: g => g.last.ws === 'archive' && !lockOf(g.s) && g.last.ok && !g.done.has('stacks') && !!g.last.plan?.actions.some(a => a.type === 'reach_bridge' && a.action === 'update'), do: [['say', 'ch5.nib.which']] },
    { event: 'command', once: true, when: g => g.done.has('stacks') && !g.done.has('volume') && !!g.last.plan?.actions.some(a => a.type === 'reach_lamp' && a.action === 'delete'), do: [['say', 'ch5.companion.volume_fail']] },
  ],
  puzzles: {
    stair: { zone: 'hall', solved: [c => { if (!c.flags['ch5.dropped']) c.flags['ch5.accepted'] = true }, ['mood', 'happy'], ['say', 'ch5.nib.agree'], ['beat', 1.6], (c, g) => g.director.setQuest(c.flags.ticket ? 'Ring for the gate.' : "A reader's ticket, from the balcony.")] },
    stacks: { zone: 'mezzanine', here: [36, 27, 26, 7], solved: [['quest', null], ['mood', 'wonder'], (c, g) => c.flags['ch5.accepted'] && g.achieve('both_ways'), ['say', 'ch5.companion.stacks_ok'], ['beat', 2], ['quest', 'Across, to the stacks.']] },
    volume: { zone: 'stacks', here: [58, 20, 22, 14], solved: [['mood', 'happy'], ['say', 'ch5.companion.volume_ok'], ['beat', 1.6], ['quest', 'Up the shelves, to 2209.']] },
    gap: { zone: 'alcove', bypass: [54, 18, 5, 3], room: 'alcove', solved: [['sfx', 'secret'], ['bark', 'ch5.nib.gap']] },
  },
  hints: [
    { id: 'meet', when: g => !has(g, 'ch5.met'), tiers: ["There's a light on at the desk. Left of the door."] },
    { id: 'ticket', when: g => !has(g, 'ticket') && g.at.x < 20, tiers: ['The balcony is up on the left. The shelves are the way.', 'When you jump, the red shelves go in and the blue ones come out.', 'From the floor: if the red one is out, hop once so that it goes in. Then jump at it. Red, blue, red, blue, balcony.'] },
    { id: 'stair', when: g => !g.done.has('stair'), who: 'ottoline', concept: 'drift', mark: 'rise', tiers: 'hint.ch5.stair' },
    { id: 'ticket2', when: g => !has(g, 'ticket'), tiers: ["The gate wants a reader's ticket. They're on the balcony, over the red and blue shelves."] },
    { id: 'gate', when: g => !has(g, 'ch5.passed'), tiers: ['The bell by the gate. It has nothing left to correct now.'] },
    { id: 'archive', when: g => !g.done.has('stacks') && !has(g, 'ch5.locked') && !!lockOf(g.s), concept: 'remote-state', tiers: ['Dock at the chasm, and ask the archive page for a plan.', "It keeps its book somewhere else. It needs introducing first: that's init."] },
    { id: 'lock', when: g => !g.done.has('stacks') && !!lockOf(g.s), who: 'ottoline', concept: 'remote-state', tiers: ['I hold the pen. You might show me something worth putting it down for.', 'Mend the stair and tell me about it. Or take the pen; the lock has a number on it.', 'My desk is back down the stair. If you would rather force it: terraform force-unlock, then the ID from the error.'] },
    { id: 'stacks', when: g => !g.done.has('stacks'), who: 'ottoline', concept: 'drift', mark: 'length', tiers: ['It is free. Read the plan.', 'Three planks stand there. The page says eleven. Which one would you like to walk on?', 'This time the *page* is right. Apply it as it is.'] },
    { id: 'cross', when: g => g.at.x < 59 && !g.done.has('volume'), tiers: ['Over the bridge. It holds.'] },
    { id: 'volume', when: g => !g.done.has('volume'), who: 'ottoline', concept: 'count-for-each', mark: 'toset', tiers: 'hint.ch5.volume' },
    { id: 'climb', when: g => !has(g, 'ch5.read'), tiers: ['Ledge to ledge, wherever a lamp has made one. 2209 is at the top, on the right.'] },
    { id: 'end', when: () => true, tiers: ['The high door, top right.'] },
  ],
  finale: [
    ['quest', null], DESK, ['wait', 1.2],
    (c, g) => { if (c.flags['ch5.answered']) return; g.director.scripts[0].actions.splice(g.director.scripts[0].i, 0, { flag: 'ch5.typing' }, { wait: 2.2, blocks: true }, { flag: 'ch5.answered' }, { say: 'ch5.ottoline.closes' }, { wait: 3.4, blocks: true }) },
    ['flag', 'ch5.up'], ['wait', 0.9], (c, g) => { c.entities.ottoline.walkTo = 12.4 * T }, ['wait', 1.4], (c, g) => { g.director.scripts[0].actions.splice(g.director.scripts[0].i, 0, { say: c.flags['ch5.forced'] ? 'ch5.ottoline.farewell_forced' : 'ch5.ottoline.farewell' }) }, ['wait', 0.8],
    free, ['nib', { look: [77.6, 19], mood: 'alert' }], ['frame', [68, 15, 13, 7.4], 1.4], ['say', 'ch5.thole.end'], ['nib', { look: null, mood: 'worried' }], ['say', 'ch5.companion.sting'],
    (c, g) => { if (!c.flags['ch5.forced'] && !c.flags['ch5.around']) g.achieve('patience') }, ['wait', 1.5], ['cinematic', 'leaving'], ['end', 'ch06'],
  ],
  ends: g => g.done.has('volume') && has(g, 'ch5.read'),
  cinematics: { leaving: { ...LEAVING, firm: true } },
  items: { ticket: { title: "A reader's ticket", text: 'Admits one, quietly. Nobody has clipped it.' } },
  fragments: { moved: { title: 'A change-of-address slip', note: 'From, to. "So the post doesn\'t go to Worker 4\'s wife."' } },
  lore: {
    screen: { title: 'The screen on the desk', record: true, text: 'Plan: 449 to add, 0 to change, 0 to destroy.\n\nDo you want to perform these actions?\n  Terraform will perform the actions described above.\n  Only \'yes\' will be accepted to approve.\n\n  Enter a value: ' },
    'lore.ch5.slip': { title: 'Lock slip', text: `Operation: apply. Who: ottoline@archive.\nID: ${LOCK_ID}\nCreated: the morning after.\nReason, if any: *I am thinking.*` },
    'lore.ch5.v2209': { title: 'Volume 2209, flyleaf', text: 'Operation: destroy. Who: caretaker@slate. Complete.\nThe hand is steady. I looked for a tremor, and I am ashamed of how much I wanted one.\nO.F.' },
    'lore.ch5.rules': { title: 'Rules of the reading room', text: 'The book is not the town.\nIf they differ, go and look.\nIf you cannot go and look, do not write.\n\n*Readers\' tickets below. Please take one.*' },
  },
  dialogue: {
    'ch5.nib.hush': [nib('Listen to that. Nothing. Not one clock.', 'worried'), nib("There's somebody at the desk, though. She's *blinking*.", 'wonder')],
    'ch5.ottoline.meet': [ott('Quietly, please. I am in the middle of something.')],
    'ch5.companion.meet': [nib('How long have you been in the middle of it?', 'worried')],
    'ch5.ottoline.year': [ott('What year have you got?')],
    'ch5.nib.year': [nib('Seventy-two.', 'sad')],
    'ch5.ottoline.ticket': [ott('Then I am late with everything. You will be wanting the stacks.'), ott("Up the stair and through the gate. You need a reader's ticket for the gate. They are on the balcony, over there.")],
    'ch5.ottoline.meet_again': [ott('I have not been idle. I have been *undecided*, with great discipline.')],
    'ch5.ottoline.where': [ott("Tickets are on the balcony, to your right as I look at it. Mind the shelves.")],
    'ch5.ottoline.trystair': [ott('That stair is not in order. Ask for a plan before you ring anything.')],
    'ch5.ottoline.state': [ott('This is not the Reach. It is what was *remembered* of it.'), ott('Visitors confuse the two. So did we.')],
    'ch5.companion.flip': [nib("The shelves change places when you jump. Don't look at me. I hover.", 'calm')],
    'ch5.nib.flip': [nib('Red ones out, then blue ones out. Every jump.', 'calm')],
    'ch5.nib.ticket': [nib("One ticket. And from up here you can see the gate, look. Over the stair.", 'happy')],
    'ch5.ottoline.prompt': [ott('It offers me a town. Thirty-seven front doors.'), ott('It does not say who would be behind them.')],
    'ch5.ottoline.stairs': [ott('The book says that stair is lower. The book has never climbed it.')],
    'ch5.nib.chocks': [nib("Somebody's jacked it up with books. Seven high, the chalk says.", 'wonder')],
    'ch5.companion.stairs': [nib("It wants to fix it. That's the trouble. It really wants to help.", 'worried')],
    'ch5.companion.gate': [nib("That bell's a Correction. We've met one of those.", 'worried'), nib('It put the stair where the page says. Four.', 'sad')],
    'ch5.ottoline.dropped': [ott("Correct, and unusable. I've known men like that. Try again.")],
    'ch5.companion.refreshed': [nib("So the book knows now. The page doesn't. It'll still pull it down.", 'worried')],
    'ch5.nib.agree': [nib('No changes. The page, the book and the stair all say the same thing.', 'happy')],
    'ch5.nib.noticket': [nib("There's a slot for a ticket. We haven't got one.", 'calm')],
    'ch5.nib.stands': [nib('It rang, and nothing fell down! I could get used to that.', 'happy')],
    'ch5.nib.wrongheight': [nib("That's no height for a stair. It ought to meet the landing.", 'worried')],
    'ch5.nib.rung': [nib("It's open. We can stop ringing.", 'calm')],
    'ch5.nib.up': [nib("Seven steps up on other people's books. Don't tell her I enjoyed it.", 'happy')],
    'ch5.nib.slip': [nib("That's still stuck on? She's been holding that lock for eleven years.", 'wonder')],
    'ch5.nib.seal': [nib("There's a bridge, three planks of it. And there's a seal on it.", 'worried')],
    'ch5.nib.archive': [nib('This page keeps its book somewhere else. Everybody shares it.', 'calm')],
    'ch5.ottoline.lock': [ott('Yes, that is me. One writer at a time. I have not finished.')],
    'ch5.companion.lock': [nib("It's the lock that keeps *him* off this shelf. You saw what he did to one lamp.", 'worried'), nib('And we want it open. I just thought someone should say it.', 'sad')],
    'ch5.nib.choice': [nib("We could go down and tell her the stair's mended. Or force it. The number's right there.", 'calm')],
    'ch5.ottoline.around': [ott('I felt that. You wrote in my book while I was holding it.')],
    'ch5.companion.wrongid': [nib("It wants the number off the lock. It won't open for just anyone.", 'calm')],
    'ch5.ottoline.agree': [ott('You changed the *page*.'), ott('In sixty years I never saw that done without a form.')],
    'ch5.ottoline.goon': [ott('The gate will let you by now. Go up and see the stacks. Then come and tell me what you want with them.')],
    'ch5.nib.ask': [nib('She wants to get to the other side. The caretaker does, I mean. You\'ve got the pen.', 'calm')],
    'ch5.ottoline.no': [ott("I thought \"no\" would mean I'd let them go."), ott('It only means "not like this". Eleven years. How silly.')],
    'ch5.ottoline.after': [ott('It is your turn. The archive is open.')],
    'ch5.ottoline.forced': [ott('You took the pen out of my hand.'), ott('You were within your rights. Do not make a habit of it.')],
    'ch5.ottoline.forced_again': [ott('I am still reading the question. Nobody is waiting for the answer. It is very odd.')],
    'ch5.ottoline.closes': [ott('It is asking nobody, now. I may as well answer.')],
    'ch5.nib.which': [nib('Three to eleven. This time I *like* what it wants.', 'happy')],
    'ch5.companion.stacks_ok': [nib('So the stair was right and the page was wrong. And here the page was right.', 'worried'), nib('How is anyone supposed to know? ...You go and look. Oh. *Oh.*', 'wonder')],
    'ch5.nib.over': [nib('Lamps where the books are. Two lit, two not.', 'calm')],
    'ch5.ottoline.gap': [ott('One volume was never returned. I have drafted some very firm letters.')],
    'ch5.ottoline.volume_in': [ott('2209 is on the dark shelf. I have not been up there. I know what it is about.')],
    'ch5.companion.volume_fail': [nib("Leave the others burning. We're adding one, not swapping.", 'worried')],
    'ch5.companion.volume_ok': [nib('Three lamps, one dark tooth. Up we go.', 'happy')],
    'ch5.nib.gap': [nib("You lit a book that isn't there. And there's a room behind it.", 'wonder')],
    'ch5.companion.alcove': [nib("The dust has the shape of a book in it. And there's a flower, pressed flat.", 'wonder'), nib('Who steals a book and leaves a flower?', 'sad')],
    'ch5.nib.top': [nib('That one. The red one.', 'worried')],
    'ch5.ottoline.who': [ott('Destroy. Complete. No storm at all, then.'), ott("caretaker@slate. My dear... what is that you're carrying?")],
    'ch5.companion.who': [nib("It's the *slate's* name. It says that for anyone.", 'worried'), nib("It'd say it for anyone.", 'sad')],
    'ch5.ottoline.farewell': [ott('I am going to stand up now. Do look away. I should like it to go well.')],
    'ch5.ottoline.farewell_forced': [ott('You will find I do not hold a grudge. I hold a *record*.')],
    'ch5.thole.end': [thole("The lock is off. Thank you. I mean that more than you'll like.", 'tube')],
    'ch5.companion.sting': [nib("One lamp, he did. Now he's got the whole shelf.", 'worried')],
    'hint.ch5.stair': ['Before you correct the stair, climb it.', 'Three accounts: the page, the book, the stair. Which one can you stand on?', 'Read what the plan would undo. Then make the page say what is already so.'],
    'hint.ch5.volume': ['The shelf lamps go by volume number.', 'It is a set. One may add to a set.', 'Put 2209 in beside the others, in quotation marks, and leave the others in.'],
  },
  report: { text: 'Volumes on the shelf: one short. Locks: none.\nEvery clock is running. None of them knows the year.', concepts: ['state', 'drift', 'remote-state', 'plan', 'apply', 'count-for-each'], next: 'Down.' },
}

/** She speaks of the stair once, whether at the dock or under it. */
function stairs(c, g) { if (c.flags['ch5.stairs']) return; c.flags['ch5.stairs'] = true; next(g, { say: 'ch5.ottoline.stairs' }) }
/** Puts native actions right after the one that is running. */
function next(g, ...a) { const s = g.director.scripts[0]; s.actions.splice(s.i, 0, ...a) }

/** The desk. What she says depends on what is so. */
function desk(c, g) {
  const f = c.flags
  if (!f['ch5.met']) { f['ch5.met'] = true; next(g, { say: 'ch5.ottoline.meet' }, { say: 'ch5.companion.meet' }, { say: 'ch5.ottoline.year' }, { wait: 0.5, blocks: true }, { say: 'ch5.nib.year' }, { say: 'ch5.ottoline.ticket' }, { quest: f.ticket ? 'Up the stair, to the gate.' : "A reader's ticket, from the balcony." }); return }
  if (f['ch5.answered']) return next(g, { say: 'ch5.ottoline.after' })
  if (f['ch5.forced']) return next(g, { say: 'ch5.ottoline.forced_again' })
  if (!c.solved.has('stair')) return next(g, { say: 'ch5.ottoline.meet_again' }, { say: f.ticket ? 'ch5.ottoline.trystair' : 'ch5.ottoline.where' })
  const agree = f['ch5.agreed'] ? [] : [{ say: 'ch5.ottoline.agree' }]
  f['ch5.agreed'] = true
  if (!f['ch5.locked']) return next(g, ...agree, { say: 'ch5.ottoline.goon' })
  next(g, ...agree, { say: 'ch5.nib.ask' }, hold(11.5, 35.4, 10, 7), { wait: 1.1, blocks: true }, { flag: 'ch5.typing' }, { wait: 2.3, blocks: true }, { event: 'ottolineAnswers' }, { flag: 'ch5.answered' }, { sound: 'ok' }, { wait: 0.9, blocks: true }, { say: 'ch5.ottoline.no' },
    hold(5, 31, 24, 12), { wait: 1.6, blocks: true }, hold(42, 22, 22, 13), { wait: 2.6, blocks: true }, free, { quest: 'The archive is free. Your turn.' })
}

/** The gate rings the Correction: a real apply of whatever the reading-room page says. It opens if there is still a stair to come up by. */
function ring(c, g) {
  if (!c.flags.ticket) return next(g, { say: 'ch5.nib.noticket' }, { quest: "A reader's ticket, from the balcony." })
  if (c.flags['ch5.passed']) return next(g, { bark: 'ch5.nib.rung' })
  g.world.flags['ch5.rang'] = g.world.t
  next(g, { sound: 'bell' }, { shake: 0.15 }, hold(20, 26, 27, 16.5), { wait: 1.5, blocks: true }, { event: 'correction' }, { wait: 0.7, blocks: true }, (q, G) => {
    G.cameraFrame = null
    const r = rise(q.s)
    if (r >= 6 && r <= 8) { q.flags['ch5.passed'] = true; next(G, { say: 'ch5.nib.stands' }, { quest: 'Through the gate.' }) } else {
      const first = !q.flags['ch5.dropped']
      q.flags['ch5.dropped'] = true
      next(G, ...(r < 6 ? first ? [{ say: 'ch5.ottoline.dropped' }, { say: 'ch5.companion.gate' }] : [{ say: 'ch5.companion.gate' }] : [{ say: 'ch5.nib.wrongheight' }]), { quest: 'The page says four. The stair was seven.' })
    }
  })
}

defineEvidence('state', { applied: ev => ev.sub === 'state' && ev.ok && /state (show|rm|mv)/.test(ev.cmd) })
defineEvidence('drift', { applied: (ev, m) => { if (ev.plan?.drift?.length) m.drift = true; return !!m.drift && ev.ok && ev.sub === 'apply' && (/-refresh-only/.test(ev.cmd) || !!ev.steps?.length) } })
defineEvidence('remote-state', { discovered: ev => ev.summaries.some(s => LOCKED.test(s)), applied: (ev, m) => { if (ev.summaries.some(s => LOCKED.test(s))) m.locked = true; return !!m.locked && ev.ok && ev.ws === 'archive' && ev.sub === 'plan' && !/-lock=false/.test(ev.cmd) } })

export { chapter }
const level = compile(chapter, layouts.ch05)
// The trading shelves have a look of their own, the gate opens once it has rung in vain, and the old ladder at the far end led nowhere.
level.entities = level.entities.map(e => {
  if (e.id === 'ottoline') return { ...e, type: 'seated' }
  const s = /^swap-([ab])(\d)$/.exec(e.id)
  if (s) return { id: e.id, type: 'trade-shelf', x: e.x, y: e.y, w: e.w, set: s[1] === 'a' ? 0 : 1, lead: s[2] === '0' }
  if (e.id === 'door-0') return { ...e, open: 'ch5.passed' }
  if (e.id === 'gate') return { ...e, once: true }
  return e
})
// The desk is drawn in front of the one who sits at it.
level.entities.sort((a, b) => (a.type === 'front-desk') - (b.type === 'front-desk'))
level.ladders = []
export default level
