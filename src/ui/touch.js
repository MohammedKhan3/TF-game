// On-screen controls. Shown on first touch (or always / never, see settings).
import { h, icon } from './dom.js'

/** What a key lesson shows on a touch screen: the picture on the button, never a letter. */
const GLYPH = { left: '\u25c0', right: '\u25b6', up: '\u25b2', down: '\u25bc', jump: '\u2912', look: '\u25c9', interact: 'hand', slate: 'slate', hint: 'hint', journal: 'journal', inventory: 'bag' }
export const touchKey = a => (GLYPH[a]?.length > 1 ? icon(GLYPH[a]) : GLYPH[a] ?? '')

export class Touch {
  constructor(root, game) {
    this.game = game
    this.used = matchMedia('(pointer: coarse)').matches
    const pad = (a, label, cls, content) => { const b = h(`button.tc.${cls}`, { 'aria-label': label, tabindex: '-1' }, content); const set = on => e => { e.preventDefault(); game.audio.unlock(); game.input.setTouch(a, on, e.timeStamp); b.classList.toggle('on', on) }; b.addEventListener('pointerdown', e => { b.setPointerCapture?.(e.pointerId); set(true)(e) }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, set(false)); b.addEventListener('contextmenu', e => e.preventDefault()); return b }
    this.el = h('div.touch', { hidden: true }, h('div.tc-move', {}, pad('left', 'Left', 'left', '\u25c0'), pad('right', 'Right', 'right', '\u25b6'), pad('up', 'Up', 'up', '\u25b2'), pad('down', 'Down', 'down', '\u25bc')), h('div.tc-act', {}, pad('look', 'Hold to measure', 'look', '\u25c9'), pad('interact', 'Interact', 'act', icon('hand')), pad('jump', 'Jump', 'jump', '\u2912')))
    root.append(this.el)
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.used = true }, { passive: true })
  }
  get on() { const s = this.game.settings.touch; return s === 'on' || (s === 'auto' && this.used) }
  frame() { const g = this.game; if (this.shown !== this.on) { this.shown = this.on; g.ui.root.classList.toggle('touching', this.on) } const show = this.on && g.mode === 'play' && !g.ui.stack.length && !g.ui.slate.open && !g.cinematic && !g.ui.dialogue.active; if (this.el.hidden === show) { this.el.hidden = !show; if (!show) g.input.touch = {} } }
}
