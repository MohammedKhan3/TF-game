// All playable levels in order. Chapter files are data only; see "Level files" in ARCHITECTURE.md. A chapter is chapters/chNN.js with
// `export default compile(chapter, layouts.chNN)`, or `export default null` while nobody has built it. Nothing is registered by hand.
// Each file is loaded on its own: one that is missing or broken is left out, its reason is kept in FAULTS, and the others play on.
// The order of the list gives unlocking, the hand-over from the chapter before, chapter select and reports.
import sandbox from './sandbox.js'

const FILES = {
  ch01: () => import('./ch01.js'),
  ch02: () => import('./ch02.js'),
  ch03: () => import('./ch03.js'),
  ch04: () => import('./ch04.js'),
  ch05: () => import('./ch05.js'),
  ch06: () => import('./ch06.js'),
  ch07: () => import('./ch07.js'),
  ch08: () => import('./ch08.js'),
}
export const LEVELS = [sandbox]
/** id -> why this chapter could not be loaded. */
export const FAULTS = {}
/** Called once before the game starts. */
export async function loadLevels() {
  const found = await Promise.all(Object.entries(FILES).map(async ([id, load]) => { try { return (await load()).default } catch (e) { FAULTS[id] = String(e?.stack ?? e); console.info(`chapter ${id} was left out: ${e?.message ?? e}`); return null } }))
  LEVELS.splice(0, LEVELS.length, ...found.filter(Boolean), sandbox)
  return LEVELS
}
/** Shown in chapter select as places nobody has lit yet, until their file exists. */
export const AHEAD = [[2, "Provider's Forest"], [3, 'Variable Vault'], [4, 'Broken Blueprint Factory'], [5, "Statekeeper's Library"], [6, 'Dependency Mines'], [7, 'Module Citadel'], [8, 'Final Infrastructure Core']]
