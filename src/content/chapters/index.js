// All playable levels in order. Chapter files are data only; see "Level files" in ARCHITECTURE.md. To add a chapter: write chapters/chNN.js
// (export default compile(chapter, layouts.chNN)), import it here and put it before the sandbox. Unlocking, the hand-over from the
// chapter before, chapter select and reports follow from the order of this list.
import ch01 from './ch01.js'
import sandbox from './sandbox.js'

export const LEVELS = [ch01, sandbox]
/** Shown in chapter select as places nobody has lit yet, until their file exists. */
export const AHEAD = [[2, "Provider's Forest"], [3, 'Variable Vault'], [4, 'Broken Blueprint Factory'], [5, "Statekeeper's Library"], [6, 'Dependency Mines'], [7, 'Module Citadel'], [8, 'Final Infrastructure Core']]
