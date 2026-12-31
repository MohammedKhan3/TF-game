// Keyboard and touch -> game actions. Keyboard events that a focused DOM control wants are left alone.
export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space'], interact: ['KeyE'], look: ['KeyQ'],
  slate: ['KeyT'], hint: ['KeyH'], journal: ['KeyJ'], inventory: ['KeyI'], mute: ['KeyM'], pause: ['Escape'], confirm: ['Enter'],
}
/** Keys that keep their meaning whatever else is bound. */
const FIXED = ['Escape', 'Enter']
const NAMES = { ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193', Escape: 'Esc', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl' }
export const keyName = code => NAMES[code] ?? code.replace(/^Key|^Digit/, '')

export class Input {
  constructor(target) {
    this.down = {}
    this.touch = {}
    this.latch = {} // actions held by a first press until the next one (accessibility: toggle instead of hold)
    this.toggles = {}
    this.queue = []
    this.enabled = true
    this.lastDevice = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard'
    this.bind()
    target.addEventListener('keydown', e => { if (!this.capture) return; e.preventDefault(); e.stopImmediatePropagation(); const c = this.capture; this.capture = null; c(e.code) }, { capture: true })
    target.addEventListener('keydown', e => {
      const a = this.map[e.code]
      if (!a || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (/^(BUTTON|A|SUMMARY)$/.test(t.tagName) && ['Space', 'Enter'].includes(e.code)) return
      this.lastDevice = globalThis.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard'
      // Decided before the press: opening the slate must not type the T that opened it.
      if (this.enabled || a === 'jump') e.preventDefault()
      if (!e.repeat) { this.down[a] = true; this.press(a, e) }
    })
    target.addEventListener('keyup', e => { const a = this.map[e.code]; if (a) this.down[a] = false })
    target.addEventListener('blur', () => { this.down = {}; this.touch = {} })
  }
  /** custom: {action: code} from the settings; a rebound key replaces the first default and loses its old meaning. */
  bind(custom = {}) {
    this.custom = custom
    this.map = {}
    for (const [a, codes] of Object.entries(DEFAULT_KEYS)) for (const c of codes.slice(custom[a] ? 1 : 0)) this.map[c] = a
    for (const [a, c] of Object.entries(custom)) if (DEFAULT_KEYS[a] && !FIXED.includes(c)) this.map[c] = a
  }
  /** Key shown for an action. */
  label(a) { return keyName(this.custom[a] ?? DEFAULT_KEYS[a][0]) }
  /** Calls fn(code) with the next key pressed, whatever it is. */
  listen(fn) { this.capture = fn }
  press(a, e) {
    if (this.enabled && this.toggles[a]) this.latch[a] = !this.latch[a]
    if (this.onPress?.(a, e) !== true) this.queue.push(a)
  }
  setTouch(a, on) { this.lastDevice = 'touch'; if (on && !this.touch[a]) this.press(a); this.touch[a] = on }
  held(a) { return this.enabled && (this.toggles[a] ? !!this.latch[a] : !!(this.down[a] || this.touch[a])) }
  /** Physically down, whatever the toggles say. */
  raw(a) { return this.enabled && !!(this.down[a] || this.touch[a]) }
  release(a) { this.latch[a] = false }
  /** Takes one queued press of the action. */
  take(a) { const i = this.queue.indexOf(a); if (i < 0) return false; this.queue.splice(i, 1); return this.enabled }
  clear() { this.queue.length = 0 }
  reset() { this.down = {}; this.touch = {}; this.latch = {}; this.queue.length = 0 }
}
