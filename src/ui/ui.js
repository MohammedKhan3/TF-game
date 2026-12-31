// HUD and every overlay except the slate: title, pause, settings, controls, inventory, journal, chapter select, report, toasts.
import { CONCEPTS } from '../content/concepts.js'
import { DEFAULT_SETTINGS, persistent } from '../save.js'
import { highlight } from '../tf/index.js'
import { TILE } from '../engine/util.js'
import { PEOPLE } from '../world/art/people.js'
import { clear, focusables, h, icon, rich, trap } from './dom.js'
import { Dialogue } from './dialogue.js'
import { drawGraph } from './graph.js'
import { Slate } from './slate.js'
import { Touch } from './touch.js'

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
      h('div.hud-btns', {}, btn('slate', 'Slate', 'T', () => game.openSlate()), btn('journal', 'Journal', 'J', () => this.journal()), btn('bag', 'Bag', 'I', () => this.inventory()), btn('hint', 'Hint', 'H', () => game.hint()), btn('pause', 'Pause', 'Esc', () => this.pause())))
    this.promptEl = h('div.prompt', { hidden: true })
    this.barkEl = h('div.bark', { hidden: true, role: 'status' })
    this.toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' })
    this.caption = h('div.caption', { hidden: true, 'aria-live': 'polite' })
    this.skipEl = h('button.skip', { hidden: true, onclick: () => game.skipCinematic() }, 'Skip', h('kbd', {}, 'Esc'))
    this.card = h('div.chapter-card', { hidden: true })
    this.placeEl = h('div.place', { role: 'status' })
    root.append(this.placeEl)
    this.planbar = h('div.planbar', { hidden: true })
    root.append(this.hud, this.promptEl, this.barkEl, this.planbar, this.card, this.caption, this.skipEl)
    this.dialogue = new Dialogue(root, game)
    root.append(this.toasts) // under the slate and the panels
    this.slate = new Slate(root, game)
    this.touch = new Touch(root, game)
    this.layer = h('div.layer')
    root.append(this.layer)
  }
  log(who, text) { this.logLines.push({ who, text }); if (this.logLines.length > 80) this.logLines.shift() }

  // --- per-frame positions
  frame() {
    const g = this.game
    const w = g.world
    const play = g.mode === 'play' && !g.cinematic && !this.stack.length
    this.root.classList.toggle('film', !!g.cinematic)
    this.hud.hidden = !(g.mode === 'play') || !!g.cinematic
    this.hud.classList.toggle('slate-open', this.slate.open)
    this.planbar.classList.toggle('low', this.slate.open)
    const near = play && !this.slate.open && !this.dialogue.active && w?.nearest
    if (near) {
      const text = w.promptText
      if (this.promptFor !== near || this.promptText !== text) { this.promptFor = near; this.promptText = text; clear(this.promptEl).append(h('kbd', {}, g.touchOn ? 'Tap' : 'E'), text) }
      this.at(this.promptEl, near.x, near.y - (near.type === 'npc' ? 84 : near.type === 'terminal' ? 82 : 66))
    }
    this.promptEl.hidden = !near
    if (this.barkLine && w) {
      this.barkEl.hidden = !!this.stack.length || !!g.cinematic
      const who = this.barkLine.who
      const e = who === 'nib' ? null : w.entities.find(q => q.who === who)
      this.at(this.barkEl, e ? e.x : w.nib.x, (e ? e.y - 78 : w.nib.y - 30) - (near && Math.abs(near.x - (e ? e.x : w.nib.x)) < 260 ? 42 : 0), 14)
    }
    this.touch.frame()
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
    if (!q) { this.questEl.replaceChildren(); return }
    this.questEl.replaceChildren(icon('quest'), h('span', {}, q.text ?? q))
    this.questEl.classList.remove('new'); void this.questEl.offsetWidth; this.questEl.classList.add('new')
  }
  bark(line) { this.barkLine = line; this.barkEl.hidden = !line; if (line) { this.log(line.who, line.text.replace(/\*/g, '')); this.barkEl.style.setProperty('--who', PEOPLE[line.who]?.color ?? '#f3e3c2'); this.barkEl.replaceChildren(h('b', {}, line.name ?? PEOPLE[line.who]?.name.split(' ')[0] ?? ''), h('span', {}, ...rich(line.text)), line.hint ? h('i', {}, `hint ${line.hint} of ${line.of}`) : '') } }
  barkProgress() { /* the whole line is shown at once: it must be readable on the move */ }
  toast(text, kind = 'star', sub) { const el = h('div.toast', {}, icon(kind), h('div', {}, sub ? h('small', {}, sub) : null, h('b', {}, text))); this.waiting.push(el); this.nextToast() }
  /** At most two at a time; the rest wait their turn. */
  nextToast() { while (this.toasts.childElementCount < 2 && this.waiting.length) { const el = this.waiting.shift(); this.toasts.append(el); setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => { el.remove(); this.nextToast() }, 4000) } }
  hideCard() { this.card.hidden = true }
  /** Name of a zone, shown once on entering it. */
  place(name) { this.placeEl.textContent = name; this.placeEl.classList.remove('go'); void this.placeEl.offsetWidth; this.placeEl.classList.add('go') }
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
  panel(title, cls, ...kids) { return h(`div.panel.${cls}`, { 'aria-label': title }, h('header', {}, h('h2', {}, title), h('button.x', { onclick: () => this.pop(), 'aria-label': 'Close' }, 'esc')), h('div.panel-in', {}, ...kids)) }

  // --- title
  title() {
    const g = this.game
    const saved = g.profile.current
    const item = (t, fn, o) => h('button.t-item', { onclick: fn, ...o }, t)
    const el = h('nav.title', { 'aria-label': 'Main menu' },
      h('h1.sr', {}, 'Terraform: The Lost Infrastructure'),
      saved ? item('Continue', () => { this.pop('title'); g.resume() }, { 'data-first': true }) : null,
      item(saved ? 'New game' : 'Begin', () => (saved ? this.confirm('Begin again?', 'This replaces your saved journey.', 'Begin again', () => { this.pop('title'); g.newGame() }) : (this.pop('title'), g.newGame())), saved ? {} : { 'data-first': true }),
      item('Chapters', () => this.chapters()),
      item('Settings', () => this.settings()),
      item('Controls', () => this.controls()),
      h('p.t-note', {}, persistent() ? 'A mystery told in infrastructure.' : 'Saving is blocked here, so progress lasts until this page closes.'))
    this.push('title', el, { close: false })
  }
  confirm(title, text, yes, fn) { this.push('confirm', this.panel(title, 'small', h('p', {}, text), h('div.row', { 'data-row': '' }, h('button.btn', { onclick: () => this.pop('confirm') }, 'Not now'), h('button.btn.hot', { onclick: () => { this.pop('confirm'); fn() } }, yes)))) }
  chapters() {
    const g = this.game
    const list = g.levels.filter(l => !l.hidden)
    this.push('chapters', this.panel('Chapters', 'wide', h('div.cards', {}, ...list.map(l => {
      const c = g.profile.chapters[l.id]
      const open = g.isUnlocked(l)
      return h('button.card', { disabled: !open, style: `--a:${l.palette?.[0] ?? '#1b2433'};--b:${l.palette?.[1] ?? '#3d4f66'};--c:${l.palette?.[2] ?? '#e8a23d'}`, onclick: () => { this.pop('title') || this.pop(); while (this.stack.length) this.pop(); g.startLevel(l.id, { fresh: !c?.snapshot || c.done }) } }, h('i.card-art', { 'aria-hidden': true }), h('small', {}, l.number ? `Chapter ${l.number}` : l.kicker ?? 'Extra'), h('b', {}, open ? l.title : 'Unlit'), h('span', {}, !open ? 'Finish the one before' : c?.done ? 'Complete' : c?.snapshot ? 'In progress' : 'Not started'))
    }))))
  }
  pause() {
    if (this.isOpen('pause')) return
    const g = this.game
    if (g.mode !== 'play') return
    g.save()
    this.push('pause', this.panel('Paused', 'small.pause', h('div.menu', {}, h('button.btn', { 'data-first': true, onclick: () => this.pop('pause') }, 'Resume'), h('button.btn', { onclick: () => { this.pop('pause'); g.toCheckpoint() } }, 'Return to checkpoint'), h('button.btn', { onclick: () => this.confirm('Restart this chapter?', 'The page and the world go back to how you found them.', 'Restart', () => { this.pop('pause'); g.startLevel(g.level.id, { fresh: true }) }) }, 'Restart chapter'), h('button.btn', { onclick: () => this.settings() }, 'Settings'), h('button.btn', { onclick: () => this.controls() }, 'Controls'), h('button.btn', { onclick: () => this.transcript() }, 'What was said'), h('button.btn', { onclick: () => { this.pop('pause'); g.toTitle() } }, 'Save and leave'))))
  }
  transcript() { this.push('transcript', this.panel('What was said', 'wide', h('div.talk', {}, ...(this.logLines.length ? this.logLines.map(l => h('p', { style: `--who:${PEOPLE[l.who]?.color ?? '#f3e3c2'}` }, h('b', {}, PEOPLE[l.who]?.name.split(' ')[0] ?? ''), l.text)) : [h('p', {}, 'Nothing yet.')])))) }
  settings() {
    const s = this.game.settings
    const set = (k, v) => { s[k] = v; this.game.applySettings() }
    const range = (k, label, o = {}) => h('label.opt', {}, h('span', {}, label), h('input', { type: 'range', min: String(o.min ?? 0), max: String(o.max ?? 1), step: String(o.step ?? 0.05), value: String(s[k]), 'data-k': k, oninput: e => set(k, Number(e.target.value)), onchange: () => this.game.audio.play('ok') }))
    const flip = (k, label, note) => h('label.opt', {}, h('span', {}, label, note ? h('small', {}, note) : null), h('input.switch', { type: 'checkbox', role: 'switch', checked: !!s[k], 'data-k': k, onchange: e => set(k, e.target.checked) }))
    const pick = (k, label, options) => h('label.opt', {}, h('span', {}, label), h('select', { 'data-k': k, onchange: e => set(k, e.target.value) }, ...options.map(([v, t]) => h('option', { value: v, selected: s[k] === v }, t))))
    this.push('settings', this.panel('Settings', 'wide', h('div.cols', {},
      h('fieldset', {}, h('legend', {}, 'Sound'), flip('muted', 'Mute everything'), range('master', 'Volume'), range('music', 'Music'), range('sfx', 'Effects'), range('ambience', 'Ambience'), range('voice', 'Voices')),
      h('fieldset', {}, h('legend', {}, 'Seeing and reading'), range('textSize', 'Text size', { min: 0.85, max: 1.75, step: 0.05 }), flip('readableFont', 'Plain font', 'Simpler letters everywhere'), flip('highContrast', 'High contrast'), flip('reducedMotion', 'Reduced motion', 'Still holograms, no grain'), flip('shake', 'Screen shake'), flip('autoAdvance', 'Dialogue moves on by itself')),
      h('fieldset', {}, h('legend', {}, 'Playing'), flip('assistJump', 'Assisted jump', 'Longer, more forgiving jumps'), pick('touch', 'Touch controls', [['auto', 'When touched'], ['on', 'Always'], ['off', 'Never']]), h('button.btn', { onclick: () => { Object.assign(s, DEFAULT_SETTINGS); this.game.applySettings(); this.pop('settings'); this.settings() } }, 'Reset settings'))), persistent() ? '' : h('p.note', {}, 'Storage is blocked here; settings last until this page closes.')))
  }
  controls() {
    const row = (keys, what) => h('div.key-row', {}, h('span', {}, ...keys.split(' ').map(k => h('kbd', {}, k))), h('span', {}, what))
    this.push('controls', this.panel('Controls', 'wide', h('div.cols', {}, h('div', {}, h('h3', {}, 'On foot'), row('\u2190 \u2192 A D', 'Walk'), row('Space', 'Jump; hold for higher'), row('\u2191 \u2193 W S', 'Climb'), row('\u2193 S', 'Crouch; with Space, drop through a plank'), row('E', 'Talk, look, take, use'), row('Q', 'Hold: Nib measures the next gap'), row('H', 'Ask for a hint')), h('div', {}, h('h3', {}, 'Looking things up'), row('T', 'Open the slate'), row('J', 'Journal'), row('I', 'Bag'), row('M', 'Mute'), row('Esc', 'Pause, or close anything')), h('div', {}, h('h3', {}, 'On the slate'), row('Tab', 'Indent the page; complete a command'), row('\u2191 \u2193', 'Earlier commands'), row('Ctrl Enter', 'Between page and terminal'), row('Ctrl Z', 'Undo'), row('Ctrl C', 'Give up on a question')))))
  }
  inventory() {
    if (this.isOpen('bag')) { this.pop('bag'); return }
    const g = this.game
    const frags = g.fragments()
    const items = g.items()
    const code = c => h('pre.snip', {}, ...highlight(c.trim()).map(t => h(`span.t-${t.cls}`, {}, t.text)))
    this.push('bag', this.panel('Bag', 'wide', h('div.cols', {}, h('section', {}, h('h3', {}, 'Code fragments'), ...(frags.length ? frags.map(f => h('article.frag-card', {}, h('b', {}, f.title), f.note ? h('p', {}, f.note) : null, code(f.code))) : [h('p.dim', {}, 'None yet. Pages come apart; pieces turn up.')])), h('section', {}, h('h3', {}, 'Things'), ...(items.length ? items.map(i => h('article.thing', {}, h('b', {}, i.title), h('p', {}, i.text))) : [h('p.dim', {}, 'Pockets. Lint.')])))))
  }
  journal(tab = 'concepts') {
    if (this.isOpen('journal')) { this.pop('journal'); if (tab === 'concepts') return }
    const g = this.game
    const body = h('div.j-body')
    const show = t => {
      tabs.forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)))
      clear(body)
      if (t === 'concepts') {
        const got = g.profile.journal.filter(id => CONCEPTS[id])
        body.append(...(got.length ? got.map(id => h('article.concept', {}, h('h3', {}, CONCEPTS[id].title), h('p', {}, CONCEPTS[id].text), h('details', {}, h('summary', {}, 'Outside the Reach'), h('pre.snip', {}, ...highlight(CONCEPTS[id].code.trim()).map(x => h(`span.t-${x.cls}`, {}, x.text)))))) : [h('p.dim', {}, 'Blank pages, so far.')]))
      } else if (t === 'lore') {
        const got = g.profile.lore.map(id => g.loreEntry(id)).filter(Boolean)
        body.append(...(got.length ? got.map(l => h(`article.paper${l.record ? '.record' : ''}`, {}, h('h3', {}, l.title), h('p', {}, ...rich(l.text)))) : [h('p.dim', {}, 'Nothing found. Look behind things.')]))
      } else {
        const c = h('canvas.graph', { role: 'img', 'aria-label': 'Dependency map of the current page' })
        const listing = h('ul.graph-list')
        body.append(h('p.dim', {}, 'Each cable runs from a thing to what it needs. Terraform builds from the bottom row up.'), c, listing)
        requestAnimationFrame(() => drawGraph(c, g.ws, listing, g))
      }
    }
    const tabs = [['concepts', 'Concepts'], ['lore', 'Found papers'], ['map', 'Dependencies']].map(([t, label]) => h('button.j-tab', { role: 'tab', 'data-t': t, onclick: () => show(t) }, label))
    this.push('journal', this.panel('Journal', 'wide.journal', h('div.j-tabs', { role: 'tablist', 'data-row': '' }, ...tabs), body))
    show(tab)
  }
  /** Full-screen paper for a found text. */
  reader(l) { this.push('reader', h(`div.panel.reader${l.record ? '.record' : ''}`, { 'aria-label': l.title }, h('div.panel-in', {}, h('h2', {}, l.title), h('p', {}, ...rich(l.text)), h('button.btn', { 'data-first': true, onclick: () => this.pop('reader') }, 'Keep it')))) }
  report(level, stats, next) {
    const mins = Math.floor(stats.seconds / 60)
    const cell = (n, t) => h('div.cell', {}, h('b', {}, n), h('span', {}, t))
    const got = (level.report?.concepts ?? []).filter(id => CONCEPTS[id])
    this.push('report', h('div.panel.wide.report', { 'aria-label': 'Chapter complete' }, h('div.panel-in', {}, h('small.kick', {}, level.number ? `Chapter ${level.number} complete` : 'Complete'), h('h2', {}, level.title), level.report?.text ? h('p.lead', {}, level.report.text) : null, h('div.cells', {}, cell(`${mins}:${String(Math.floor(stats.seconds % 60)).padStart(2, '0')}`, 'time'), cell(stats.plans, 'plans read'), cell(stats.applies, 'applies'), cell(`${stats.found}/${stats.foundOf}`, 'papers and pieces'), cell(`${stats.optional}/${stats.optionalOf}`, 'side works')), got.length ? h('div.learned', {}, h('h3', {}, 'You used'), h('p', {}, got.map(id => CONCEPTS[id].title).join(' \u00b7 '))) : null, h('div.row', { 'data-row': '' }, next ? h('button.btn.hot', { 'data-first': true, onclick: () => { this.pop('report'); this.game.startLevel(next.id, { fresh: true }) } }, `On to ${next.title}`) : null, h('button.btn', { onclick: () => this.pop('report') }, 'Stay here'), h('button.btn', { onclick: () => { this.pop('report'); this.game.toTitle() } }, 'Title'))) ), { close: true })
  }
}
export { TILE }
