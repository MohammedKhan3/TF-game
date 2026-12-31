// Keyboard and touch -> game actions. Keyboard events that a focused DOM control wants are left alone.
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyE: 'interact', Enter: 'confirm', KeyI: 'inventory', Escape: 'pause', KeyT: 'slate', KeyJ: 'journal', KeyH: 'hint', KeyM: 'mute', KeyQ: 'look',
}
export class Input {
  constructor(target = window) {
    this.down = {}
    this.touch = {}
    this.queue = [] // pressed actions, consumed by the game
    this.pressedAt = {}
    this.enabled = true // false while a DOM overlay owns the keyboard
    this.onPress = null
    this.lastDevice = 'keyboard'
    target.addEventListener('keydown', e => {
      const a = KEYS[e.code]
      if (!a || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (/^(BUTTON|A|SUMMARY)$/.test(t.tagName) && ['Space', 'Enter'].includes(e.code)) return
      this.lastDevice = 'keyboard'
      // Decided before the press: opening the slate must not type the T that opened it.
      if (this.enabled || a === 'jump') e.preventDefault()
      if (!e.repeat) { this.down[a] = true; this.press(a, e) }
    })
    target.addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.down[a] = false })
    target.addEventListener('blur', () => { this.down = {}; this.touch = {} })
  }
  press(a, e) { if (this.onPress?.(a, e) !== true) this.queue.push(a) }
  setTouch(a, on) { this.lastDevice = 'touch'; if (on && !this.touch[a]) this.press(a); this.touch[a] = on }
  held(a) { return this.enabled && !!(this.down[a] || this.touch[a]) }
  /** Takes one queued press of the action. */
  take(a) { const i = this.queue.indexOf(a); if (i < 0) return false; this.queue.splice(i, 1); return this.enabled }
  clear() { this.queue.length = 0 }
  reset() { this.down = {}; this.touch = {}; this.queue.length = 0 }
}
