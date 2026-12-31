// One quiet key at a time, drawn in the ground under the player's feet until the thing has been done once. Never repeated in a journey.
import { TILE } from '../engine/util.js'
import { clear, h } from './dom.js'
import { touchKey } from './touch.js'

/** keys: actions (see engine/input.js); hold: must be held; done(g, start): has the player done it? */
const LESSONS = {
  move: { keys: ['left', 'right'], word: 'walk', done: (g, s) => Math.abs(g.world.player.cx - s.x) > 40 },
  jump: { keys: ['jump'], word: 'jump', done: (g, s) => g.world.jumps > s.jumps },
  sail: { keys: ['jump'], hold: true, word: 'let the coat fill', done: g => g.world.player.sailing && g.world.player.feet < g.world.checkpoint.y - 5 * TILE },
  climb: { keys: ['up', 'down'], word: 'climb', done: (g, s) => g.world.player.mode === 'climb' || Math.abs(g.world.player.feet - s.y) > 60 },
  slate: { keys: ['slate'], word: 'the slate', done: g => g.ui.slate.open },
  look: { keys: ['look'], hold: true, word: 'Nib measures', done: g => !!g.world.ruler },
  hint: { keys: ['hint'], word: 'Nib has a thought', done: () => false, gone: g => !g.director?.hints.ready },
  use: { keys: ['interact'], word: 'look', done: g => g.ui.dialogue.active || g.ui.modal },
}


export class Tutor {
  constructor(root, game) { this.game = game; this.el = h('div.tutor', { hidden: true, role: 'status' }); root.append(this.el); this.id = null }
  show(id) {
    const g = this.game
    const seen = (g.profile.seen ??= {})
    if (seen[id] || this.id === id) return
    if (this.id && id === 'hint') return
    this.id = id
    this.t = 0
    const p = g.world.player
    this.start = { x: p.cx, y: p.feet, jumps: g.world.jumps }
    const L = LESSONS[id]
    this.el.classList.toggle('tap', g.touchOn)
    clear(this.el).append(...(L.hold ? [h('i', {}, 'hold')] : []), ...L.keys.map(a => h('kbd', {}, g.touchOn ? touchKey(a) : g.input.label(a))), h('span', {}, L.word))
  }
  done(id) { if (this.id !== id) return; this.game.profile.seen[id] = true; this.hide() }
  hide() { this.id = null; this.el.hidden = true }
  frame(free) {
    if (!this.id) return
    const g = this.game
    if (LESSONS[this.id].done(g, this.start)) { this.done(this.id); return }
    if (LESSONS[this.id].gone?.(g)) { this.hide(); return } // no longer true; may be offered again
    this.el.hidden = !free
    if (!free) return
    const p = g.world.player
    // Under the feet; with touch controls over the head, because the thumbs are down there.
    const s = g.world.camera.toScreen(p.cx, g.touchOn ? p.feet - 132 : p.feet + 46)
    const k = g.view.scale
    this.el.style.transform = `translate(${Math.round(s.x * k)}px, ${Math.round(Math.min(s.y * k, g.view.cssH - 40))}px) translate(-50%, 0)`
  }
}
