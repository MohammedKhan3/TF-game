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
    this.edges = [] // keys that went down or up and that the physics has not come to yet: {a, on, t, jump}
    this.seen = {} // what is down as far as the physics has come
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
    target.addEventListener('keyup', e => { const a = this.map[e.code]; if (a) { this.down[a] = false; this.edge(a, e.timeStamp) } })
    target.addEventListener('blur', () => { this.down = {}; this.touch = {}; this.sync() })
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
    const ours = this.onPress?.(a, e) !== true
    if (ours && a !== 'jump') this.queue.push(a)
    this.edge(a, e?.timeStamp, ours && a === 'jump')
  }
  setTouch(a, on, t) { this.lastDevice = 'touch'; const was = !!this.touch[a]; this.touch[a] = on; if (on && !was) this.press(a, { timeStamp: t }); else if (was !== on) this.edge(a, t) }
  edge(a, t = performance.now(), jump = false) { this.edges.push({ a, on: !!(this.down[a] || this.touch[a]), t, jump }) }
  /**
   * Brings the keys up to moment `t` (ms, as events are stamped); true when jump was pressed on the way. The physics calls it before
   * every step, so a key counts from when it was pressed and for as long as it was held, however few frames a slow machine draws.
   */
  play(t) { let jump = false; while (this.edges.length && this.edges[0].t <= t) { const e = this.edges.shift(); this.seen[e.a] = e.on; jump ||= e.jump } return jump && this.enabled }
  /** Has jump been pressed since the physics last looked? */
  get jumping() { return this.enabled && this.edges.some(e => e.jump) }
  /** Forgets how the keys came to be where they are. */
  sync() { this.edges.length = 0; this.seen = {}; for (const m of [this.down, this.touch]) for (const a in m) if (m[a]) this.seen[a] = true }
  held(a) { return this.enabled && (this.toggles[a] ? !!this.latch[a] : !!(this.down[a] || this.touch[a])) }
  /** Held at the moment the physics has come to. */
  at(a) { return this.enabled && !!(this.toggles[a] ? this.latch[a] : this.seen[a]) }
  /** The same, whatever the toggles say. */
  raw(a) { return this.enabled && !!this.seen[a] }
  release(a) { this.latch[a] = false }
  /** Takes one queued press of the action. */
  take(a) { const i = this.queue.indexOf(a); if (i < 0) return false; this.queue.splice(i, 1); return this.enabled }
  clear() { this.queue.length = 0; this.sync() }
  reset() { this.down = {}; this.touch = {}; this.latch = {}; this.clear() }
}
