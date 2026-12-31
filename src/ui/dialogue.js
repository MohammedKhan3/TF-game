// Conversation box: portrait, typewriter with voice blips, skip and choices. Lines: {who, text, mood?}.
import { drawPortrait, PEOPLE } from '../world/art/people.js'
import { Caretaker } from '../world/art/caretaker.js'
import { Nib } from '../world/art/nib.js'
import { clear, h, rich, trap } from './dom.js'

export class Dialogue {
  constructor(root, game) {
    this.game = game
    this.canvas = h('canvas.dlg-portrait', { width: 320, height: 320, 'aria-hidden': true })
    this.name = h('div.dlg-name')
    this.text = h('p.dlg-text')
    this.more = h('div.dlg-more', { 'aria-hidden': true })
    this.choices = h('div.dlg-choices', { 'data-row': '' })
    this.el = h('section.dlg', { hidden: true, 'aria-label': 'Conversation' }, this.canvas, h('div.dlg-body', {}, this.name, this.text, this.choices), this.more)
    this.live = h('div.sr', { 'aria-live': 'polite' })
    this.el.addEventListener('click', e => { if (!e.target.closest('button')) this.next() })
    trap(this.choices)
    root.append(this.el, this.live)
    this.nib = new Nib()
    this.lines = null
    this.t = 0
  }
  get active() { return !!this.lines || !!this.options }
  get who() { return this.lines && this.shown < this.full.length ? this.lines[this.i].who : null }
  play(lines, done) { this.game.ui.hideCard(); this.lines = lines; this.done = done; this.i = -1; this.el.hidden = false; this.game.input.clear(); this.next(true) }
  choose(options, done) {
    this.options = options
    this.el.hidden = false
    clear(this.choices).append(...options.map(o => h('button.btn', { onclick: () => { this.options = null; clear(this.choices); this.close(); done(o) } }, o.text)))
    this.choices.querySelector('button').focus()
  }
  next(first) {
    if (!this.lines) return
    if (!first && this.shown < this.full.length) { this.shown = this.full.length; this.render(); return }
    this.i++
    if (this.i >= this.lines.length) { this.close(); return }
    const l = this.lines[this.i]
    const P = PEOPLE[l.who]
    this.el.style.setProperty('--who', P?.color ?? '#f3e3c2')
    this.el.classList.toggle('system', !P)
    this.name.textContent = l.name ?? P?.name ?? ''
    this.full = l.text.replace(/\*/g, '')
    this.rich = l.text
    this.shown = 0
    this.acc = 0
    this.rest = 0
    this.hold = 0
    this.live.textContent = `${P?.name ?? ''}: ${this.full}`
    if (l.mood) this.nib.mood = l.mood; else this.nib.mood = 'calm'
    if (l.who === 'nib') this.game.world.nib.mood = l.mood ?? 'calm'
    this.game.ui.log(l.who, this.full)
    this.render()
  }
  close() { const d = this.done; this.lines = null; this.done = null; if (!this.options) this.el.hidden = true; this.game.input.clear(); d?.() }
  render() {
    const all = this.shown >= this.full.length
    // The full text is laid out from the start so that lines do not jump while typing.
    if (all) this.text.replaceChildren(...rich(this.rich))
    else this.text.replaceChildren(this.full.slice(0, this.shown), h('span.ghost', { 'aria-hidden': true }, this.full.slice(this.shown)))
    this.el.classList.toggle('ready', all)
  }
  update(dt) {
    if (!this.active) return
    this.t += dt
    if (this.lines && this.shown < this.full.length) {
      // A breath at the end of a phrase is time that passes before the next letter, never letters taken back.
      this.rest = Math.max(0, (this.rest ?? 0) - dt)
      if (!this.rest) this.acc += dt * (this.game.settings.reducedMotion ? 400 : 46)
      const n = Math.floor(this.acc)
      if (n > 0) {
        this.acc -= n
        const before = this.shown
        // Stop right behind the first punctuation mark so that the pause falls where the eye is.
        const part = this.full.slice(before, before + n)
        const stop = /[.!?]+["'\u2019]?(?=\s)|[,;:](?=\s)/.exec(this.full.slice(before, before + n + 1))
        this.shown = Math.min(this.full.length, before + (stop ? stop.index + stop[0].length : part.length))
        if (stop && this.shown < this.full.length && !this.game.settings.reducedMotion) { this.rest = /[,;:]/.test(stop[0]) ? 0.12 : 0.3; this.acc = 0 }
        const ch = this.full[before]
        if (this.i !== undefined && before % 2 === 0) this.game.audio.voice(this.lines[this.i].who, ch)
        this.talk = 1
        this.render()
      }
    } else { this.talk = 0; if (this.lines && this.game.settings.autoAdvance) { this.hold = (this.hold ?? 0) + dt; if (this.hold > 1.6 + this.full.length * 0.03) { this.hold = 0; this.next() } } }
    this.portrait(dt)
  }
  portrait(dt) {
    const l = this.lines?.[Math.min(this.i, this.lines.length - 1)]
    const who = l?.who ?? this.lastWho
    if (!who || !PEOPLE[who]) { this.canvas.hidden = true; return }
    this.canvas.hidden = false
    this.lastWho = who
    const g = this.canvas.getContext('2d')
    g.setTransform(2, 0, 0, 2, 0, 0)
    const special = drawPortrait(g, who, this.t, this.talk, l?.mood)
    if (special === 'nib') { const n = this.nib; n.t += dt; n.talk = this.talk ? 0.5 + 0.5 * Math.abs(Math.sin(this.t * 14)) : 0; n.update(0.0001, { cx: 0, feet: 0, face: 1 }, { x: 999, y: 100 }); n.look = { x: 0.75, y: 0.05 }; n.vx = 0; for (const f of ['lid', 'pupil', 'tilt', 'smile']) { const M = NIB_MOODS[n.mood] ?? NIB_MOODS.calm; n.m[f] += ((M[f] ?? 0) - n.m[f]) * Math.min(1, dt * 9) } n.blink -= dt; if (n.blink < -0.14) n.blink = 2.4; n.draw(g, 78, 92 + Math.sin(this.t * 2) * 3, 3.9) }
    if (special === 'caretaker') { this.me ??= new Caretaker(); g.save(); g.scale(4, 4); this.me.breath = this.t; this.me.hood(g, 26, 0, { mode: 'ground' }, this.t); g.restore() }
  }
}
const NIB_MOODS = { calm: { lid: 0.12, pupil: 1, tilt: 0 }, happy: { lid: 0.42, pupil: 1.15, tilt: 0, smile: 1 }, worried: { lid: 0.18, pupil: 0.72, tilt: 0.42 }, alert: { lid: 0, pupil: 0.6, tilt: 0 }, sad: { lid: 0.46, pupil: 0.95, tilt: 0.34 }, cross: { lid: 0.34, pupil: 0.85, tilt: -0.4 }, sleep: { lid: 0.96, pupil: 1, tilt: 0 }, wonder: { lid: 0, pupil: 1.4, tilt: 0 } }
