// HUD and every overlay except the slate: title, pause, settings, controls, inventory, journal, chapter select, report, toasts.
import { CONCEPTS } from '../content/concepts.js'
import { ACHIEVEMENTS } from '../content/achievements.js'
import { AHEAD } from '../content/chapters/index.js'
import { DIFFERENCES } from '../content/differences.js'
import { CAPTIONS } from '../content/captions.js'
import { DEFAULT_KEYS } from '../engine/input.js'
import { currentSlot, DEFAULT_SETTINGS, listSlots, persistent } from '../save.js'
import { WORDS } from '../world/mastery.js'
import { highlight } from '../tf/index.js'
import { TILE } from '../engine/util.js'
import { PEOPLE } from '../world/art/people.js'
import { TIP_URL } from '../content/tip.js'
import { clear, focusables, h, icon, rich, trap } from './dom.js'
import { Dialogue } from './dialogue.js'
import { drawGraph } from './graph.js'
import { Slate } from './slate.js'
import { Touch } from './touch.js'
import { Tutor } from './tutor.js'

// An optional tip. A plain link: it opens Stripe in a new tab, and the game sends nothing.
const tip = sel => h(sel, { href: TIP_URL, target: '_blank', rel: 'noopener noreferrer' }, 'Buy me a coffee')

export class UI {
  constructor(root, game) {
    this.root = root
    this.game = game
    this.stack = []
    this.logLines = []
    this.waiting = [] // toasts
    const btn = (id, name, key, fn) => h('button.hud-btn', { id: `hud-${id}`, title: `${name} (${key})`, 'aria-label': `${name} (${key})`, onclick: e => { e.currentTarget.blur(); fn() } }, icon(id), h('kbd', {}, key))
    this.hud = h('div.hud', { hidden: true },
      this.questEl = h('div.quest', { role: 'status' }),
      this.btns = h('div.hud-btns', {}, btn('slate', 'Slate', 'T', () => game.openSlate()), btn('journal', 'Journal', 'J', () => this.journal()), btn('bag', 'Bag', 'I', () => this.inventory()), btn('hint', 'Hint', 'H', () => game.hint()), btn('pause', 'Pause', 'Esc', () => this.pause())))
    // The buttons step back when nobody wants them. They stay where they are: Tab, a finger and every key still find them.
    for (const ev of ['pointermove', 'pointerdown', 'focusin']) addEventListener(ev, () => this.wake(), { passive: true })
    this.promptEl = h('div.prompt', { hidden: true })
    this.barkEl = h('div.bark', { hidden: true, role: 'status' })
    this.toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' })
    this.caption = h('div.caption', { hidden: true, 'aria-live': 'polite' })
    this.skipEl = h('button.skip', { hidden: true, onclick: () => game.skipCinematic() }, 'Skip', h('kbd', {}, 'Esc'))
    this.card = h('div.chapter-card', { hidden: true })
    this.placeEl = h('div.place', { role: 'status', onanimationend: () => this.placeEl.classList.remove('go') })
    root.append(this.placeEl)
    this.planbar = h('div.planbar', { hidden: true })
    root.append(this.hud, this.promptEl, this.barkEl, this.planbar, this.card, this.caption, this.skipEl)
    this.sounds = h('div.sounds', { hidden: true, 'aria-hidden': true })
    root.append(this.sounds)
    this.tutor = new Tutor(root, game)
    this.dialogue = new Dialogue(root, game)
    root.append(this.toasts) // under the slate and the panels
    this.slate = new Slate(root, game)
    this.touch = new Touch(root, game)
    this.layer = h('div.layer')
    root.append(this.layer)
  }
  wake() { this.woken = this.game.time ?? 0 }
  log(who, text) { this.logLines.push({ who, text }); if (this.logLines.length > 80) this.logLines.shift() }

  // --- per-frame positions
  frame() {
    const g = this.game
    const w = g.world
    const play = g.mode === 'play' && !g.cinematic && !this.stack.length
    this.root.classList.toggle('film', !!g.cinematic)
    this.hud.hidden = !(g.mode === 'play') || !!g.cinematic
    this.hud.classList.toggle('slate-open', this.slate.open)
    if (!play || g.stats.seconds < 6) this.wake()
    this.hud.classList.toggle('idle', g.time - this.woken > 5)
    this.planbar.classList.toggle('low', this.slate.open)
    this.hud.classList.toggle('offer', !!g.director?.hints.ready)
    this.slate.offer(!!g.director?.hints.ready)
    this.tutor.frame(play && !this.slate.open && !this.dialogue.active && !g.director?.blocking)
    if (this.waiting.length && !this.slate.open) this.nextToast()
    this.placeEl.style.visibility = this.slate.open ? 'hidden' : '' // hidden would restart the animation and show the name again
    const near = play && !this.slate.open && !this.dialogue.active && !g.director?.blocking && !w?.art.pose && w?.nearest
    if (near) {
      const text = w.promptText
      if (this.promptFor !== near || this.promptText !== text) { this.promptFor = near; this.promptText = text; clear(this.promptEl).append(h('kbd', {}, g.touchOn ? icon('hand') : g.input.label('interact')), text) }
      this.at(this.promptEl, near.x, near.y - (near.type === 'npc' ? 84 : near.type === 'terminal' ? 82 : 66))
    }
    this.promptEl.hidden = !near
    if (this.barkLine && w) {
      this.barkEl.hidden = !!this.stack.length || !!g.cinematic
      const who = this.barkLine.who
      // With the slate open, talk sits on its upper edge: the world above belongs to the hologram.
      this.barkEl.classList.toggle('docked', this.slate.open)
      if (this.slate.open) { this.barkEl.style.transform = this.barkEl.style.translate = ''; this.barkEl.style.top = this.questEl.firstChild ? `${this.questEl.offsetTop + this.questEl.offsetHeight + 6}px` : ''; this.pastToasts(); this.touch.frame(); return }
      this.barkEl.style.top = ''
      const e = who === 'nib' ? null : w.entities.find(q => q.who === who)
      this.at(this.barkEl, e ? e.x : w.nib.x, (e ? e.y - 78 : w.nib.y - 30) - (near && Math.abs(near.x - (e ? e.x : w.nib.x)) < 260 ? 42 : 0), 14)
    }
    this.touch.frame()
    this.apart()
  }
  /** On a narrow screen a remark on the slate's edge goes below news that is still there. */
  pastToasts() {
    const last = this.toasts.lastElementChild
    if (!last) return
    const a = this.barkEl.getBoundingClientRect(); const b = this.toasts.getBoundingClientRect()
    if (a.right > b.left && a.bottom > b.top && a.top < b.bottom) this.barkEl.style.top = `${Math.round(b.bottom - this.root.getBoundingClientRect().top) + 6}px`
  }
  /** Prompt, talk and key lesson never share a pixel, nor touch the quest: the later one moves over the earlier one, or under it when there is no room. */
  apart() {
    // News in the corner and the name of a chapter stay where they are; the others keep clear of them.
    const fixed = [...this.toasts.children, ...(this.card.hidden ? [] : this.card.children)]
    const seen = [this.promptEl, this.barkEl, this.tutor.el].filter(e => !e.hidden)
    for (const e of [this.promptEl, this.barkEl, this.tutor.el]) if (e.style.translate) e.style.translate = ''
    if (!seen.length || seen.length + fixed.length < 2) return
    const home = this.root.getBoundingClientRect()
    const roof = this.questEl.firstChild ? this.questEl.getBoundingClientRect().bottom + 4 : home.top + 4
    const put = fixed.map(e => { const c = document.createRange(); c.selectNodeContents(e); return (e.classList.contains('toast') ? e : c).getBoundingClientRect() }).filter(b => b.width)
    for (const e of seen) {
      const b = e.getBoundingClientRect()
      const r = { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
      const hit = () => put.find(q => r.left < q.right + 4 && r.right > q.left - 4 && r.top < q.bottom + 4 && r.bottom > q.top - 4)
      const move = d => { r.top += d; r.bottom += d }
      for (let i = 0, q; i < 4 && (q = hit()); i++) move(q.top - 7 - r.bottom)
      if (r.top < roof) { move(b.top - r.top); for (let i = 0, q; i < 4 && (q = hit()); i++) move(q.bottom + 7 - r.top) }
      if (r.top !== b.top) e.style.translate = `0 ${Math.round(r.top - b.top)}px`
      put.push(r)
    }
  }
  /** What the overlay covers at the moment, in view units: labels in the world keep clear of it. */
  taken() {
    const k = this.game.view.scale
    const home = this.root.getBoundingClientRect()
    return [this.questEl, this.barkEl, this.promptEl, this.tutor.el, this.planbar, this.btns, ...this.toasts.children].map(e => e.getBoundingClientRect()).filter(b => b.width && b.height).map(b => ({ x: (b.left - home.left) / k, y: (b.top - home.top) / k, w: b.width / k, h: b.height / k }))
  }
  /** Places an element over a world point, kept on screen. */
  at(el, x, y, pad = 10) {
    const p = this.game.world.camera.toScreen(x, y)
    const s = this.game.view.scale
    const W = this.game.view.cssW
    const half = el.offsetWidth / 2 + pad
    const left = Math.max(half, Math.min(W - half, p.x * s))
    // Lines never cover the quest in the corner.
    const quest = this.questEl.firstChild && left - half < this.questEl.offsetLeft + this.questEl.offsetWidth ? this.questEl.offsetTop + this.questEl.offsetHeight : 0
    const top = Math.max(el.offsetHeight + 8 + quest, p.y * s)
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px) translate(-50%, -100%)`
  }
  quest(q) {
    this.wake()
    if (!q) { this.questEl.replaceChildren(); return }
    this.questEl.replaceChildren(icon('quest'), h('span', {}, q.text ?? q))
    this.questEl.classList.remove('new'); void this.questEl.offsetWidth; this.questEl.classList.add('new')
  }
  /** Captions for sounds that mean something. */
  heard(name) {
    const text = this.game.settings?.captions && CAPTIONS[name]
    if (!text || (this.soundText === text && !this.sounds.hidden)) return
    this.soundText = text
    this.sounds.textContent = `[ ${text} ]`
    this.sounds.hidden = false
    clearTimeout(this.soundT)
    this.soundT = setTimeout(() => { this.sounds.hidden = true }, 2200)
  }
  bark(line) { this.barkLine = line; this.barkEl.hidden = !line; if (line) { if (!line.heard) this.log(line.who, line.text.replace(/\*/g, '')); this.barkEl.style.setProperty('--who', PEOPLE[line.who]?.color ?? '#f3e3c2'); this.barkEl.replaceChildren(h('b', {}, line.name ?? PEOPLE[line.who]?.name.split(' ')[0] ?? ''), h('span', {}, ...rich(line.text)), line.hint ? h('i', {}, `hint ${line.hint} of ${line.of}`) : '') } }
  barkProgress() { /* the whole line is shown at once: it must be readable on the move */ }
  toast(text, kind = 'star', sub) {
    const same = sub && this.waiting.find(t => t.sub === sub && t.kind === kind)
    if (same && same.text === text) return
    if (same) { same.n++; if (same.n < 3) same.text += `, ${text}` } else this.waiting.push({ text, kind, sub, n: 1 })
    this.nextToast()
  }
  /** At most two at a time; the rest wait their turn. */
  nextToast() { while (this.toasts.childElementCount < 2) {
    // News waits until the slate is closed: the strip above the slate belongs to the hologram.
    const i = this.waiting.findIndex(t => !t.sub || !this.slate.open)
    if (i < 0) return
    const { text, kind, sub, n } = this.waiting.splice(i, 1)[0]
    const el = h('div.toast', {}, icon(kind), h('div', {}, sub ? h('small', {}, sub) : null, h('b', {}, n > 2 ? `${text} and ${n - 2} more` : text)))
    this.toasts.append(el); setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => { el.remove(); this.nextToast() }, 4000) } }
  hideCard() { this.card.hidden = true }
  /** Name of a zone, shown once on entering it. */
  place(name) { if (!this.card.hidden) return; this.placeEl.textContent = name; this.placeEl.classList.remove('go'); void this.placeEl.offsetWidth; this.placeEl.classList.add('go') }
  chapterCard(level) { this.card.replaceChildren(h('small', {}, level.number ? `Chapter ${level.number}` : level.kicker ?? ''), h('h2', {}, level.title), level.subtitle ? h('p', {}, level.subtitle) : ''); this.card.hidden = false; this.card.classList.remove('go'); void this.card.offsetWidth; this.card.classList.add('go'); clearTimeout(this.cardT); this.cardT = setTimeout(() => { this.card.hidden = true }, 5200) }
  /** Legend while a plan is visible. */
  plan(summary) {
    this.planbar.hidden = !summary
    if (!summary) return
    const part = (n, cls, sign, word) => (n ? h(`span.${cls}`, {}, h('b', {}, `${sign}${n}`), ` ${word}`) : null)
    this.planbar.replaceChildren(h('em', {}, 'plan'), ...[part(summary.add, 'add', '+', 'to add'), part(summary.change, 'chg', '~', 'to change'), part(summary.destroy, 'del', '\u2212', 'to destroy')].filter(Boolean), h('small', {}, 'not real yet'))
  }

  // --- overlay stack
  isOpen(id) { return this.stack.some(s => s.id === id) }
  get modal() { return this.stack.length > 0 }
  push(id, el, { close = true, onclose } = {}) {
    const back = document.activeElement
    trap(el)
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true')
    this.stack.at(-1)?.el.setAttribute('inert', '')
    this.stack.push({ id, el, close, onclose, back })
    this.layer.append(el)
    this.layer.classList.add('on')
    this.game.input.enabled = false
    this.game.input.reset()
    this.game.audio.play('open')
    requestAnimationFrame(() => { el.classList.add('in'); if (window !== parent && !navigator.userActivation?.hasBeenActive) return; (el.querySelector('[data-first]') ?? focusables(el)[0])?.focus({ preventScroll: true }) })
    return el
  }
  pop(id) {
    const i = id ? this.stack.findIndex(s => s.id === id) : this.stack.length - 1
    if (i < 0) return false
    for (const s of this.stack.splice(i)) { s.el.remove(); s.onclose?.(); s.back?.focus?.({ preventScroll: true }) }
    this.stack.at(-1)?.el.removeAttribute('inert')
    if (!this.stack.length) { this.layer.classList.remove('on'); this.game.input.enabled = !this.slate.open; this.game.input.clear() }
    this.game.audio.play('close')
    return true
  }
  /** Escape or pause key. Returns true when handled here. */
  back() { const top = this.stack.at(-1); if (!top) return false; if (top.close) this.pop(); return true }
  panel(title, cls, ...kids) { return h(`div.panel.${cls}`, { 'aria-label': title }, h('header', {}, h('h2', {}, title), h('button.x', { onclick: () => this.pop(), 'aria-label': 'Close' }, h('span.lg', {}, 'esc'), h('span.sm', {}, icon('close')))), h('div.panel-in', {}, ...kids)) }

  // --- title
  title() {
    const g = this.game
    const saved = g.profile.current
    const item = (t, fn, o) => h('button.t-item', { onclick: fn, ...o }, t)
    const el = h('nav.title', { 'aria-label': 'Main menu' },
      h('h1.sr', {}, 'The Lost Infrastructure'),
      saved ? item('Continue', () => { this.pop('title'); g.resume() }, { 'data-first': true }) : null,
      item(saved ? 'New game' : 'Begin', () => (saved ? this.slots() : (this.pop('title'), g.newGame())), saved ? {} : { 'data-first': true }),
      saved || listSlots().some(Boolean) ? item('Journeys', () => this.slots()) : null,
      item('Chapters', () => this.chapters()),
      item('Settings', () => this.settings()),
      item('Controls', () => this.controls()),
      tip('a.t-item'),
      h('p.t-note', {}, persistent() ? 'A mystery adventure for learning Terraform.' : 'Saving is blocked here, so progress lasts until this page closes.'),
      h('p.t-legal', {}, 'Terraform is a trademark of HashiCorp. This game is not affiliated with or endorsed by HashiCorp.'))
    this.push('title', el, { close: false })
  }
  /** Three journeys, each with its own story, journal and marks. */
  slots() {
    const g = this.game
    const go = fn => { while (this.stack.length) this.pop(); fn() }
    const list = listSlots()
    const row = (p, i) => {
      const n = i + 1
      const l = p && g.levels.find(q => q.id === p.current)
      const secs = p ? Object.values(p.chapters).reduce((t, c) => t + (c.snapshot?.stats?.seconds ?? 0), 0) : 0
      const fresh = () => go(() => g.newGame(n))
      return h(`article.slot${p && n === currentSlot() ? '.now' : ''}`, {}, h('div', {}, h('b', {}, p ? l ? l.number ? `Chapter ${l.number}: ${l.title}` : l.title : 'A journey' : 'Nobody yet'), h('small', {}, p ? `${Math.max(1, Math.round(secs / 60))} min \u00b7 ${p.lore.length} papers \u00b7 ${p.achievements.length} marks` : 'An empty cot, a cold stove.')),
        h('div.row', { 'data-row': '' }, p ? h('button.btn.hot', { onclick: () => go(() => g.openSlot(n)) }, 'Continue') : null, h('button.btn', { onclick: () => (p ? this.confirm('Begin again here?', 'This replaces the journey in this place. The other two stay.', 'Begin again', fresh) : fresh()) }, p ? 'Begin again' : 'Begin here'), p ? h('button.btn', { onclick: () => this.confirm('Clear this place?', 'The journey is forgotten. There is no copy.', 'Forget it', () => { g.eraseSlot(n); while (this.stack.length) this.pop(); this.title(); this.slots() }) }, 'Clear') : null))
    }
    this.push('slots', this.panel('Journeys', 'mid', ...list.map(row)))
  }
  /** Two ways back, told as what the slate remembers. */
  restore() {
    const g = this.game
    if (g.busy) g.skipAnimation()
    const choice = (title, text, fn) => h('button.choice', { onclick: () => { while (this.stack.length) this.pop(); fn() } }, h('b', {}, title), h('span', {}, text))
    this.push('restore', this.panel('What the slate remembers', 'mid', h('p.dim', {}, 'It keeps a rubbing of every page, and of the place, as you first found them.'),
      choice('Restore this page', 'Your writing on this page is wiped away. What stands outside stays standing.', () => g.restorePage()),
      choice('Restore this place', 'Everything outside goes back to how you found it, and the pages with it. You keep your coat, your papers and your pieces. Real infrastructure has no such button.', () => g.restorePlace()),
      h('div.row', {}, h('button.btn', { 'data-first': true, onclick: () => this.pop('restore') }, 'Leave it'))))
  }
  confirm(title, text, yes, fn) { this.push('confirm', this.panel(title, 'small', h('p', {}, text), h('div.row', { 'data-row': '' }, h('button.btn', { onclick: () => this.pop('confirm') }, 'Not now'), h('button.btn.hot', { onclick: () => { this.pop('confirm'); fn() } }, yes)))) }
  chapters() {
    const g = this.game
    const list = g.levels.filter(l => !l.hidden)
    this.push('chapters', this.panel('Chapters', 'wide', h('div.cards', {}, ...list.map(l => {
      const c = g.profile.chapters[l.id]
      const open = g.isUnlocked(l)
      return h('button.card', { disabled: !open, style: `--a:${l.palette?.[0] ?? '#1b2433'};--b:${l.palette?.[1] ?? '#3d4f66'};--c:${l.palette?.[2] ?? '#e8a23d'}`, onclick: () => { this.pop('title') || this.pop(); while (this.stack.length) this.pop(); g.startLevel(l.id, { fresh: !c?.snapshot || c.done }) } }, h('i.card-art', { 'aria-hidden': true }), h('small', {}, l.number ? `Chapter ${l.number}` : l.kicker ?? 'Extra'), h('b', {}, open ? l.title : 'Unlit'), h('span', {}, !open ? 'Finish the one before' : c?.done ? `Complete${c.stats?.papersOf ? ` \u00b7 ${c.stats.papers}/${c.stats.papersOf} papers` : ''}${c.stats?.room ? ' \u00b7 room found' : ''}` : c?.snapshot ? 'In progress' : 'Not started'))
    }), ...AHEAD.filter(([n]) => !list.some(l => l.number === n)).map(([n, title]) => h('button.card', { disabled: true, style: '--a:#141b27;--b:#2a3546;--c:#4a5a70' }, h('i.card-art', { 'aria-hidden': true }), h('small', {}, `Chapter ${n}`), h('b', {}, title), h('span', {}, 'Nobody has lit this yet'))))))
  }
  pause() {
    if (this.isOpen('pause')) return
    const g = this.game
    if (g.mode !== 'play') return
    g.save()
    this.push('pause', this.panel('Paused', 'small.pause', h('div.menu', {}, h('button.btn', { 'data-first': true, onclick: () => this.pop('pause') }, 'Resume'), h('button.btn', { onclick: () => { this.pop('pause'); g.toCheckpoint() } }, 'Return to checkpoint'), h('button.btn', { onclick: () => this.restore() }, 'What the slate remembers'), h('button.btn', { onclick: () => this.confirm('Restart this chapter?', 'The page and the world go back to how you found them.', 'Restart', () => { this.pop('pause'); g.startLevel(g.level.id, { fresh: true }) }) }, 'Restart chapter'), h('button.btn', { onclick: () => this.settings() }, 'Settings'), h('button.btn', { onclick: () => this.controls() }, 'Controls'), h('button.btn', { onclick: () => this.transcript() }, 'What was said'), h('button.btn', { onclick: () => this.differences() }, 'Not like the real one'), h('button.btn', { onclick: () => { this.pop('pause'); g.toTitle() } }, 'Save and leave'))))
  }
  /** How the slate differs from real Terraform. Reached from the slate, the pause menu and the journal. */
  differences() { if (this.isOpen('differences')) return; this.push('differences', this.panel('How this differs from real Terraform', 'wide', h('p.dim', {}, 'The language and the way of working are real, and carry over. These things do not.'), h('dl.diffs', { tabindex: '0' }, ...DIFFERENCES.map(d => h('div', {}, h('dt', {}, d.title), h('dd', {}, d.body)))))) }
  transcript() { this.push('transcript', this.panel('What was said', 'wide', h('div.talk', {}, ...(this.logLines.length ? this.logLines.map(l => h('p', { style: `--who:${PEOPLE[l.who]?.color ?? '#f3e3c2'}` }, h('b', {}, PEOPLE[l.who]?.name.split(' ')[0] ?? ''), l.text)) : [h('p', {}, 'Nothing yet.')])))) }
  settings() {
    const s = this.game.settings
    const set = (k, v) => { s[k] = v; this.game.applySettings() }
    const range = (k, label, o = {}) => h('label.opt', {}, h('span', {}, label), h('input', { type: 'range', min: String(o.min ?? 0), max: String(o.max ?? 1), step: String(o.step ?? 0.05), value: String(s[k]), 'data-k': k, oninput: e => set(k, Number(e.target.value)), onchange: () => this.game.audio.play('ok') }))
    const flip = (k, label, note) => h('label.opt', {}, h('span', {}, label, note ? h('small', {}, note) : null), h('input.switch', { type: 'checkbox', role: 'switch', checked: !!s[k], 'data-k': k, onchange: e => set(k, e.target.checked) }))
    const pick = (k, label, options) => h('label.opt', {}, h('span', {}, label), h('select', { 'data-k': k, onchange: e => set(k, e.target.value) }, ...options.map(([v, t]) => h('option', { value: v, selected: s[k] === v }, t))))
    this.push('settings', this.panel('Settings', 'wide', h('div.cols', {},
      h('fieldset', {}, h('legend', {}, 'Sound'), flip('muted', 'Mute everything'), range('master', 'Volume'), range('music', 'Music'), range('sfx', 'Effects'), range('ambience', 'Ambience'), range('voice', 'Voices')),
      h('fieldset', {}, h('legend', {}, 'Seeing and reading'), range('textSize', 'Text size', { min: 0.85, max: 1.75, step: 0.05 }), flip('readableFont', 'Plain font', 'Simpler letters everywhere'), flip('highContrast', 'High contrast'), flip('reducedMotion', 'Reduced motion', 'Still holograms and pictures'), flip('shake', 'Screen shake'), flip('autoAdvance', 'Dialogue moves on by itself'), flip('captions', 'Sound captions', 'Words for sounds that mean something')),
      h('fieldset', {}, h('legend', {}, 'Playing'), flip('assistJump', 'Assisted jump', 'Longer, more forgiving jumps'), flip('unhurried', 'Unhurried', 'Moving things at half speed; vents never pause'), flip('toggleCrouch', 'Crouch: press once'), flip('toggleSail', 'Sail: press once'), flip('toggleLook', 'Measure: press once'), pick('touch', 'Touch controls', [['auto', 'When touched'], ['on', 'Always'], ['off', 'Never']]), h('button.btn', { onclick: () => { Object.assign(s, DEFAULT_SETTINGS, { keys: {} }); this.game.applySettings(); this.pop('settings'); this.settings() } }, 'Reset settings'))), persistent() ? '' : h('p.note', {}, 'Storage is blocked here; settings last until this page closes.')))
  }
  controls() {
    const g = this.game
    const row = (keys, what) => h('div.key-row', {}, h('span', {}, ...keys.split(' ').map(k => h('kbd', {}, k))), h('span', {}, what))
    // Click a key, press another. Escape gives the old one back.
    const own = (a, what) => {
      const b = h('button.rebind', { 'aria-label': `${what}: ${g.input.label(a)}. Press to change` }, h('kbd', {}, g.input.label(a)))
      b.addEventListener('click', () => {
        b.classList.add('wait'); b.firstChild.textContent = '\u2026'
        g.input.listen(code => {
          const keys = { ...g.settings.keys }
          if (code !== 'Escape') { for (const k in keys) if (keys[k] === code) delete keys[k]; if (DEFAULT_KEYS[a][0] === code) delete keys[a]; else if (code !== 'Enter' && code !== 'Tab') keys[a] = code } else delete keys[a]
          g.settings.keys = keys; g.applySettings()
          b.classList.remove('wait'); this.pop('controls'); this.controls()
        })
      })
      return h('div.key-row', {}, b, h('span', {}, what))
    }
    this.push('controls', this.panel('Controls', 'wide', h('div.cols', {}, h('div', {}, h('h3', {}, 'On foot'), own('left', 'Walk left (also A)'), own('right', 'Walk right (also D)'), own('jump', 'Jump; hold for higher'), own('up', 'Climb (also W)'), own('down', 'Crouch; with jump, drop through a plank'), own('interact', 'Talk, look, take, use'), own('look', 'Hold: Nib measures the next gap')), h('div', {}, h('h3', {}, 'Looking things up'), own('slate', 'Open the slate'), own('hint', 'Ask Nib'), own('journal', 'Journal'), own('inventory', 'Bag'), own('mute', 'Mute'), row('Esc', 'Pause, or close anything')), h('div', {}, h('h3', {}, 'On the slate'), row('Tab', 'Indent the page; complete a command'), row('\u2191 \u2193', 'Earlier commands'), row('Ctrl Enter', 'Between page and terminal'), row('Ctrl Z', 'Undo'), row('Ctrl C', 'Give up on a question'))), h('p.note', {}, 'Click a key on the left to choose another one.')))
  }
  inventory() {
    if (this.isOpen('bag')) { this.pop('bag'); return }
    const g = this.game
    const frags = g.fragments()
    const items = g.items()
    const code = c => h('pre.snip', {}, ...highlight(c.trim()).map(t => h(`span.t-${t.cls}`, {}, t.text)))
    this.push('bag', this.panel('Bag', 'wide', h('div.cols', {}, h('section', {}, h('h3', {}, 'Code fragments'), ...(frags.length ? frags.map(f => h('article.frag-card', {}, h('b', {}, f.title), f.note ? h('p', {}, f.note) : null, code(f.code))) : [h('p.dim', {}, 'None yet. Pages come apart; pieces turn up.')])), h('section', {}, h('h3', {}, 'Things'), ...(items.length ? items.map(i => h('article.thing', {}, h('b', {}, i.title), h('p', {}, i.text))) : [h('p.dim', {}, 'Pockets. Lint.')])))))
  }
  journal(tab = 'concepts', focus) {
    if (this.isOpen('journal')) { this.pop('journal'); if (tab === 'concepts' && !focus) return }
    const g = this.game
    const body = h('div.j-body')
    const show = t => {
      tabs.forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)))
      clear(body)
      if (t === 'concepts') {
        const got = g.profile.journal.filter(id => CONCEPTS[id])
        body.append(...(got.length ? got.map(id => h('article.concept', { 'data-c': id }, h('h3', {}, CONCEPTS[id].title, g.profile.mastery[id] ? h('small', {}, WORDS[g.profile.mastery[id].mark]) : null), h('p', {}, CONCEPTS[id].text), h('details', {}, h('summary', {}, 'Outside the Reach'), h('pre.snip', {}, ...highlight(CONCEPTS[id].code.trim()).map(x => h(`span.t-${x.cls}`, {}, x.text)))))) : [h('p.dim', {}, 'Blank pages, so far.')]), h('button.btn.more', { onclick: () => this.differences() }, 'How this differs from real Terraform'))
      } else if (t === 'lore') {
        const got = g.profile.lore.map(id => g.loreEntry(id)).filter(Boolean)
        body.append(...(got.length ? got.map(l => h(`article.paper${l.record ? '.record' : ''}`, {}, h('h3', {}, l.title), h('p', {}, ...rich(l.text)))) : [h('p.dim', {}, 'Nothing found. Look behind things.')]))
      } else if (t === 'marks') {
        const got = g.profile.achievements.filter(id => ACHIEVEMENTS[id])
        body.append(...got.map(id => h('article.mark', {}, icon('star'), h('div', {}, h('b', {}, ACHIEVEMENTS[id].title), h('p', {}, ACHIEVEMENTS[id].text)))), h('p.dim', {}, got.length ? `${got.length} of ${Object.keys(ACHIEVEMENTS).length}. The rest would rather surprise you.` : 'Nothing yet. These find you.'))
      } else {
        const c = h('canvas.graph', { role: 'img', 'aria-label': 'Dependency map of the current page' })
        const listing = h('ul.graph-list')
        body.append(h('p.dim', {}, 'Each cable runs from a thing to what it needs. Terraform builds from the bottom row up.'), c, listing)
        requestAnimationFrame(() => drawGraph(c, g.ws, listing, g))
      }
    }
    const tabs = [['concepts', 'Concepts'], ['lore', 'Found papers'], ['map', 'Dependencies'], ['marks', 'Marks']].map(([t, label]) => h('button.j-tab', { role: 'tab', 'data-t': t, onclick: () => show(t) }, label))
    this.push('journal', this.panel('Journal', 'wide.journal', h('div.j-tabs', { role: 'tablist', 'data-row': '' }, ...tabs), body))
    show(tab)
    if (focus) requestAnimationFrame(() => { const el = body.querySelector(`[data-c="${focus}"]`); el?.scrollIntoView({ block: 'start' }); el?.classList.add('lit') })
  }
  /** Full-screen paper for a found text. */
  reader(l) { this.push('reader', h(`div.panel.reader${l.record ? '.record' : ''}`, { 'aria-label': l.title }, h('div.panel-in', {}, h('h2', {}, l.title), h('p', {}, ...rich(l.text)), h('button.btn', { 'data-first': true, onclick: () => this.pop('reader') }, 'Keep it')))) }
  /** The story closes first; what was practised is on the next page. */
  report(level, stats, next) {
    const mins = Math.floor(stats.seconds / 60)
    const cell = (n, t) => h('div.cell', {}, h('b', {}, n), h('span', {}, t))
    const marks = (level.report?.concepts ?? []).filter(id => CONCEPTS[id]).map(id => [id, this.game.profile.mastery[id]])
    const go = fn => { this.pop('report'); fn() }
    const text = level.report?.tally?.(stats) ?? level.report?.text
    const story = h('div.panel-in.story', {}, h('small.kick', {}, level.number ? `Chapter ${level.number}` : 'Complete'), h('h2', {}, level.title), text ? h('p.lead', {}, ...text.split(/(?<=\.) /).map(l => h('span', {}, l))) : null, level.report?.next ? h('p.next', {}, level.report.next) : null,
      level.report?.whole ? h('p.tip', {}, 'Enjoyed it? A tip is optional. ', tip('a')) : null,
      h('div.row', { 'data-row': '' }, h('button.btn', { onclick: () => turn(true) }, 'In the journal'), h('button.btn.hot', { 'data-first': true, onclick: () => go(() => (next ? this.game.startLevel(next.id, { fresh: true }) : this.game.toTitle())) }, next ? `On to ${next.title}` : 'Title')))
    const notes = h('div.panel-in.notes', { hidden: true }, h('small.kick', {}, level.title), h('h2', {}, 'In the journal'),
      level.report?.whole ? null : h('div.cells', {}, cell(`${mins}:${String(Math.floor(stats.seconds % 60)).padStart(2, '0')}`, 'time'), cell(stats.plans, 'plans read'), cell(stats.applies, 'applies'), stats.papersOf ? cell(`${stats.papers}/${stats.papersOf}`, 'papers') : cell(`${stats.found}/${stats.foundOf}`, 'papers and pieces'), stats.room !== null ? cell(stats.room ? 'found' : '\u2014', 'hidden room') : cell(`${stats.optional}/${stats.optionalOf}`, 'side works')),
      level.report?.whole ? h('div.cells.whole', {}, ...level.report.whole(this.game).map(([n, t]) => cell(n, t))) : null,
      marks.length ? h('div.learned', {}, ...marks.map(([id, m]) => h(`div.learn.m${m?.mark ?? 0}`, {}, h('i', { 'aria-hidden': true }), h('b', {}, CONCEPTS[id].title), h('span', {}, m ? `${WORDS[m.mark]}${m.help ? ', with help' : ''}${level.report?.whole ? `, ch ${Number(m.chapter?.slice(2)) || 0}` : ''}` : 'not met yet')))) : null,
      h('div.row', { 'data-row': '' }, h('button.btn', { onclick: () => turn(false) }, 'Back'), h('button.btn', { onclick: () => go(() => {}) }, 'Stay here')))
    const turn = on => { story.hidden = on; notes.hidden = !on; (on ? notes : story).querySelector('button').focus({ preventScroll: true }) }
    this.push('report', h('div.panel.wide.report', { 'aria-label': 'Chapter complete' }, story, notes), { close: true })
  }
}
export { TILE }
