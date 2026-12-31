// Help that is offered, never pushed (GAME_DESIGN.md 5.1). Watches how the player is doing, lights Nib's lamp when a hint is ready,
// and answers H. A level supplies `hints: [{id, when, tiers: [world, idea, place], who?, concept?, mark?}]`; the first match is meant.
//   mark: text to look for on the page; tier 3 puts a pencil dot beside its line (or at the end of the page when it is not there yet)
import { test } from './entities.js'

const PATIENCE = 90 // seconds near a puzzle without anything new
const NEXT = 45 // seconds before a deeper tier, unless another attempt failed

export class Hints {
  constructor(director, saved) {
    this.d = director
    this.tier = saved?.tier ?? {} // hint id -> tiers already heard
    this.used = saved?.used ?? 0
    this.deepest = saved?.deepest ?? 0
    this.offeredAir = !!saved?.offeredAir
    this.reset()
    this.said = null // {id, at}
    this.t = 0
  }
  serialize() { return { tier: this.tier, used: this.used, deepest: this.deepest, offeredAir: this.offeredAir } }
  reset() { this.quiet = 0; this.same = 0; this.lastError = null; this.applies = 0; this.falls = {}; this.misses = 0; this.ready = false }
  get current() { return (this.d.level.hints ?? []).find(h => test(h.when, this.d.world)) ?? null }
  /** Highest tier heard in the last three minutes: the report says "with help". */
  get recent() { return this.tier3At !== undefined && this.t - this.tier3At < 180 ? 3 : 0 }

  update(dt) {
    this.t += dt
    if ((this.poll = (this.poll ?? 0) - dt) <= 0) { this.poll = 0.5; const id = this.current?.id ?? null; if (id !== this.id) { this.id = id; this.reset() } }
    if (!this.id) { this.d.world.nib.offering = false; return }
    this.quiet += dt
    if (this.quiet > PATIENCE) this.offer()
    this.d.world.nib.offering = this.ready
  }
  offer() { if (this.ready) return; this.ready = true; this.d.game.audio.play('hint'); this.d.game.ui.tutor.show('hint') }
  /** Something new happened: the player is not stuck. */
  progress() { this.quiet = 0 }
  command(r, goalMet) {
    this.quiet = 0
    const summary = r.ok ? null : r.diagnostics?.[0]?.summary ?? 'failed'
    this.same = summary && summary === this.lastError ? this.same + 1 : summary ? 1 : 0
    this.lastError = summary
    this.pointed = false
    const missed = r.steps?.length && !goalMet
    if (missed) this.applies++
    if (summary || missed) this.misses++
    if (this.same >= 3 || this.applies >= 3) this.offer()
  }
  fell(place) {
    this.misses++
    this.falls[place] = (this.falls[place] ?? 0) + 1
    if (this.falls[place] !== 3) return
    const { game } = this.d
    if (this.current?.tiers.length === 3) { this.offer(); return } // a puzzle is in the way, not a jump
    if (this.offeredAir || game.settings.assistJump) return
    this.offeredAir = true
    this.d.run([{ say: 'sys.nib.offer_air' }, { choose: [{ text: 'Yes, hold the air', do: [(c, g) => { g.settings.assistJump = true; g.applySettings() }] }, { text: 'I can do it', do: [] }] }])
  }
  /** Answers H. Returns the line. */
  ask() {
    const { d } = this
    const say = line => { d.speak([line], { replace: true }); return line }
    // What the terminal just said beats anything Nib could say.
    const err = d.game.lastRun
    const at = !this.pointed && err && !err.ok && err.where
    if (at) { this.pointed = true; d.game.ui.slate.goto(at.file, at.line); return say({ who: 'nib', text: `Down here. Line ${at.line} of ${at.file}. It says what it minds.`, mood: 'alert' }) }
    const h = this.current
    if (!h) return say({ who: 'nib', text: 'Nothing is stuck. Have a look around.', mood: 'happy' })
    this.used++
    const heard = this.tier[h.id] ?? 0
    const deeper = !this.said || this.said.id !== h.id || this.t - this.said.at > NEXT || this.misses > this.said.misses
    if (heard >= h.tiers.length && h.concept && this.misses - (this.said?.misses ?? 0) >= 3) {
      d.run([{ say: 'sys.nib.read_out' }, { choose: [{ text: 'Read it out', do: [(c, g) => { g.unlockJournal(h.concept); g.ui.journal('concepts', h.concept) }] }, { text: 'Not yet', do: [] }] }])
      this.said = { id: h.id, at: this.t, misses: this.misses }
      return null
    }
    const n = Math.min(h.tiers.length, Math.max(1, heard + (deeper ? 1 : 0)))
    if (n > heard) this.said = { id: h.id, at: this.t, misses: this.misses }
    this.tier[h.id] = n
    this.deepest = Math.max(this.deepest, n)
    if (n >= 3) { this.tier3At = this.t; if (h.mark) d.game.ui.slate.pencil(h.mark) }
    this.ready = false
    this.quiet = 0
    return say({ who: h.who ?? 'nib', text: h.tiers[n - 1], hint: n, of: h.tiers.length })
  }
}
