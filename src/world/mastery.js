// Turns commands into evidence and evidence into marks: 1 met, 2 used, 3 used again unprompted. Marks never go down.
import { EVIDENCE, remember } from '../content/evidence.js'
import { ACHIEVEMENTS } from '../content/achievements.js'

const KEYS = ['discovered', 'applied', 'mastered']
export const WORDS = ['', 'met', 'used', 'used again, unprompted']
const managed = ws => (ws?.state?.resources ?? []).filter(r => r.mode !== 'data').flatMap(r => r.instances.map(i => `${r.module ? `${r.module}.` : ''}${r.type}.${r.name}${i.index_key === undefined ? '' : `[${JSON.stringify(i.index_key)}]`}`))
/** Addresses written on a page as the chapter hands it over. */
const written = files => Object.values(files ?? {}).flatMap(t => [...t.matchAll(/^resource\s+"([^"]+)"\s+"([^"]+)"/gm)].map(m => `${m[1]}.${m[2]}`))

export class Mastery {
  constructor(game) { this.game = game }
  get marks() { return this.game.profile.mastery }
  /** One event per command (GAME_DESIGN.md 5.3), or {sub: 'page'} when a page is opened for the first time. */
  record(r, extra = {}) {
    const g = this.game
    const m = (g.profile.facts ??= {})
    const files = JSON.stringify(g.ws.files)
    const cmd = r.command ?? ''
    const ev = {
      cmd, sub: extra.sub ?? cmd.trim().split(/\s+/)[1] ?? '', ok: r.ok !== false, cancelled: !!r.cancelled, declined: !!r.declined, summaries: (r.diagnostics ?? []).map(d => d.summary), plan: r.plan ?? null, steps: r.steps ?? null,
      before: this.before ?? [], after: managed(g.ws), started: written(g.startFiles()), edited: this.files !== undefined && this.files !== files, chapter: g.level.id, ws: g.activeWs, puzzle: g.director?.hints.current?.id ?? null, hintTier: g.director?.hints.recent ?? 0,
    }
    const met = []
    if (!g.level.practice) {
      for (const [id, rules] of Object.entries(EVIDENCE)) {
        const now = this.marks[id]?.mark ?? 0
        for (let k = 2; k >= now; k--) {
          if (!rules[KEYS[k]]?.(ev, m, g.ctx())) continue
          this.marks[id] = { mark: k + 1, chapter: ev.chapter, help: ev.hintTier === 3 }
          if (!now) met.push(id)
          break
        }
      }
      remember(ev, m)
    }
    this.before = ev.after
    this.files = files
    if (met.length) g.unlockJournal(met)
    this.check('command', ev)
    return ev
  }
  /** Achievements with a `when(ev, game, memory)`; `kind` is 'command', 'solved', 'lore', 'enter', 'complete'. */
  check(kind, ev = {}) {
    const g = this.game
    if (g.level.practice) return
    for (const [id, a] of Object.entries(ACHIEVEMENTS)) if (!g.profile.achievements.includes(id) && a.on === kind && a.when(ev, g, (g.profile.facts ??= {}))) g.achieve(id)
  }
}
