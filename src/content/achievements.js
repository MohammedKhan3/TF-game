// GAME_DESIGN.md 5.2. `on` + `when(ev, game, facts)` are evaluated by world/mastery.js: 'command' (ev: see evidence.js), 'enter' (ev.id: a
// zone), 'solved' (ev.id: a puzzle), 'lore', 'complete'. Entries without `when` belong to chapters that award them with an action.
import { at } from './configs/geometry.js'

export const ROOMS = ['loft', 'hollow', 'dome', 'attic', 'cache', 'trophies', 'page']
const LORE = 24
export const ACHIEVEMENTS = {
  first_light: { title: 'Properly Solid', text: 'Applied something, and it stood.', on: 'command', when: ev => ev.ok && !!ev.steps?.some(s => s.action === 'create') },
  measure_twice: {
    title: 'Measure Twice', text: 'Crossed the gorge on a first bridge of exactly twelve.', on: 'command',
    when(ev, g, facts) { // only the very first bridge counts, whatever becomes of it; `crossed` awards it
      const s = ev.chapter === 'ch01' && ev.steps?.find(q => q.type === 'reach_bridge' && q.attrs?.site === 'outpost-gorge' && q.action === 'create')
      if (s && facts.firstBridge === undefined) facts.firstBridge = s.attrs.length
      return false
    },
  },
  overshoot: { title: 'A Very Long Reach', text: 'Found the loft.', on: 'solved', when: ev => ev.id === 'loft' },
  no_thanks: { title: 'No Is an Answer', text: 'Declined an apply that would have destroyed something.', on: 'command', when: ev => ev.cancelled && !!ev.plan?.actions.some(a => a.action === 'delete' || a.action === 'replace') },
  asked_nicely: { title: 'Knock First', text: 'Aimed the relay by asking where to aim it.' },
  one_figure: { title: 'Worked Out Once', text: 'Moved all three waters with a single line.' },
  nobody_moved: { title: 'Nobody Moved', text: 'Cleared one hook, and no other lamp was replaced.' },
  patience: { title: 'One Writer at a Time', text: 'Freed the archive without breaking the lock.' },
  both_ways: { title: 'Which One Can You Stand On?', text: 'Accepted one drift and reverted another.' },
  first_time: { title: 'Worked the First Time', text: 'Lift and pump, one apply.' },
  standing: { title: 'Still Standing', text: 'Four towers from one drawing, none destroyed.' },
  next_door: { title: 'Seven Odd Rooms', text: 'Every hidden room outside the library.', on: 'solved', when: (ev, g) => ROOMS.every(r => g.profile.rooms?.includes(r)) },
  reader: { title: 'Read By:', text: 'All twenty-four papers.', on: 'lore', when: (ev, g) => g.profile.lore.filter(id => id.startsWith('lore.')).length >= LORE },
  nothing_to_do: { title: 'Savour It', text: 'Ended with a plan that wanted nothing.' },
}
/** The crossing itself: called by chapter 1 when the far side is reached. */
export const crossedWell = g => g.profile.facts?.firstBridge === 12 && at(g.session.cloud, 'reach_bridge', 'outpost-gorge')?.length === 12
