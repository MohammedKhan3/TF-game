// On-screen controls. Shown on first touch (or always / never, see settings).
import { h, icon } from './dom.js'

export class Touch {
  constructor(root, game) {
    this.game = game
    this.used = matchMedia('(pointer: coarse)').matches
    const pad = (a, label, cls, content) => { const b = h(`button.tc.${cls}`, { 'aria-label': label, tabindex: '-1' }, content); const set = on => e => { e.preventDefault(); game.audio.unlock(); game.input.setTouch(a, on); b.classList.toggle('on', on) }; b.addEventListener('pointerdown', e => { b.setPointerCapture?.(e.pointerId); set(true)(e) }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, set(false)); b.addEventListener('contextmenu', e => e.preventDefault()); return b }
    this.el = h('div.touch', { hidden: true }, h('div.tc-move', {}, pad('left', 'Left', 'left', '\u25c0'), pad('right', 'Right', 'right', '\u25b6'), pad('up', 'Up', 'up', '\u25b2'), pad('down', 'Down', 'down', '\u25bc')), h('div.tc-act', {}, pad('look', 'Hold to measure', 'look', '\u25c9'), pad('interact', 'Interact', 'act', 'E'), pad('jump', 'Jump', 'jump', icon('hint') && '\u2912')))
    root.append(this.el)
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.used = true }, { passive: true })
  }
  get on() { const s = this.game.settings.touch; return s === 'on' || (s === 'auto' && this.used) }
  frame() { const g = this.game; const show = this.on && g.mode === 'play' && !g.ui.stack.length && !g.ui.slate.open && !g.cinematic && !g.ui.dialogue.active; if (this.el.hidden === show) { this.el.hidden = !show; if (!show) g.input.touch = {} } }
}
