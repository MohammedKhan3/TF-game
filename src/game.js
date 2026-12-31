// Ties everything together: scenes, main loop, simulator commands, saving. The only module that knows all others.
import { AudioEngine } from './engine/audio.js'
import { Input } from './engine/input.js'
import { STEP } from './engine/physics.js'
import { clamp, damp, line, TILE } from './engine/util.js'
import { CINEMATICS } from './content/cinematics.js'
import { chapters, openChapter, saveChapter } from './content/configs/index.js'
import { LEVELS } from './content/chapters/index.js'
import { ACHIEVEMENTS } from './content/achievements.js'
import { CONCEPTS } from './content/concepts.js'
import title from './content/chapters/title.js'
import { emptyProfile, loadProfile, loadSettings, saveProfile, saveSettings } from './save.js'
import { drawGirders, girderWidth } from './ui/logo.js'
import { UI } from './ui/ui.js'
import { compile } from './world/compile.js'
import { Director } from './world/director.js'
import { World } from './world/world.js'

const NO_CTL = { left: false, right: false, up: false, down: false, jump: false, jumpPressed: false }

export class Game {
  /** Adds a level at run time: a native one, or a design chapter (GAME_DESIGN.md 6.2) with its layout. Used by tests. */
  addLevel(def, layout) { const l = layout ? compile(def, layout) : def; this.levels = [...this.levels.filter(q => q.id !== l.id), l]; return l.id }
  constructor(canvas, root) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })
    this.levels = LEVELS
    this.profile = loadProfile()
    this.settings = loadSettings()
    this.audio = new AudioEngine()
    this.input = new Input(window)
    this.view = { w: 960, h: 540, scale: 1, px: 1, cssW: 960, cssH: 540 }
    this.mode = 'boot'
    this.fade = 1
    this.fadeGoal = 0
    this.acc = 0
    this.time = 0
    this.perf = { fps: 0, draw: 0, frames: 0, worst: 0 }
    this.ui = new UI(root, this)
    this.input.onPress = a => this.press(a)
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => this.audio.unlock(), { capture: true })
    addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.audio.ctx?.suspend?.() } else { this.last = performance.now(); this.audio.ctx?.resume?.() } })
    addEventListener('pagehide', () => this.save())
    this.applySettings(true)
    this.resize()
    this.toTitle(true)
    this.last = performance.now()
    requestAnimationFrame(t => this.frame(t))
  }

  // --- view: 540 units high, width follows the window from 16:9 to 21:9; narrower windows get more height
  resize() {
    const cssW = innerWidth
    const cssH = innerHeight
    const aspect = cssW / cssH
    let w = 960
    let h = 540
    if (aspect >= 16 / 9) w = Math.min(540 * aspect, 1260)
    else if (aspect >= 1) h = 960 / aspect
    else { w = 640; h = Math.min(640 / aspect, 1180) }
    const scale = Math.min(cssW / w, cssH / h)
    const full = clamp(scale * Math.min(devicePixelRatio || 1, 2), 0.5, 2.6)
    const px = Math.max(Math.min(full, 1), full * (this.quality ?? 1))
    Object.assign(this.view, { w, h, scale, px, cssW: w * scale, cssH: h * scale })
    this.canvas.width = Math.round(w * px)
    this.canvas.height = Math.round(h * px)
    const stage = document.getElementById('stage')
    stage.style.width = `${w * scale}px`
    stage.style.height = `${h * scale}px`
    document.documentElement.style.setProperty('--u', `${clamp(scale, 0.62, 1.7)}px`)
    this.film()
    if (!this.world) return
    this.world.resize(w, h, px)
    this.draw(0) // setting the canvas size cleared it
  }
  /** Vignette and grain are separate layers over the canvas: the browser composites them for free. */
  film() {
    const day = this.world?.th.day
    const v = document.getElementById('vignette')
    v.width = 240; v.height = 135
    const g = v.getContext('2d')
    g.setTransform(120, 0, 0, 67.5, 120, 67.5)
    const c = day ? '60,78,96' : '4,6,11'
    const gr = g.createRadialGradient(0, -0.05, 0, 0, -0.05, 1.5)
    for (const [o, a] of [[0, 0], [0.5, 0], [0.78, 0.34], [1, 0.8]]) gr.addColorStop(o, `rgba(${c},${day ? a * 0.6 : a})`)
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2)
    const n = document.getElementById('grain')
    if (n.dataset.ok) return
    n.dataset.ok = '1'
    n.width = 960; n.height = 600
    const q = n.getContext('2d')
    const d = q.createImageData(960, 600)
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255 }
    q.putImageData(d, 0, 0)
    this.grainEl = n
  }
  get touchOn() { return this.ui.touch.on && this.input.lastDevice === 'touch' }
  applySettings(boot) {
    const s = this.settings
    this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, ambience: s.ambience, voice: s.voice })
    this.audio.setMuted(s.muted)
    const c = document.documentElement
    c.style.setProperty('--text', String(s.textSize))
    c.classList.toggle('plainfont', s.readableFont)
    c.classList.toggle('contrast', s.highContrast)
    c.classList.toggle('still', s.reducedMotion)
    if (this.world) { this.world.camera.shake = s.shake && !s.reducedMotion ? 1 : 0; this.world.player.assist = s.assistJump }
    if (!boot) saveSettings(s)
  }

  // --- scenes
  toTitle(boot) {
    if (!boot) { this.save(); this.closeSlate(true); this.ui.plan(null) }
    this.director = null
    this.cinematic = null
    this.build(title, null)
    this.mode = 'title'
    this.titleT = 0
    this.ui.bark(null)
    this.ui.quest(null)
    this.ui.title()
    this.fade = 1
    this.fadeGoal = 0
  }
  build(level, saved) {
    this.level = level
    this.last = null
    if (typeof level.config === 'object') chapters[level.id] = level.config
    this.session = openChapter(typeof level.config === 'string' ? level.config : level.id, saved?.session ?? null)
    this.activeWs = saved?.activeWs ?? Object.keys(this.session.ws)[0]
    const w = new World(level, this.session, {
      sound: (n, o) => this.audio.play(n, o), emit: (n, d) => this.director?.emit(n, d), run: a => this.director?.run(a), talk: id => this.director?.talk(id),
      openSlate: (ws, from) => this.openSlate(ws, from), collect: e => this.collect(e), setCheckpoint: () => this.save(), onFall: () => this.onFall(), ctx: () => this.ctx(), place: n => this.mode === 'play' && this.ui.place(n), step: (s, soft) => this.audio.step(s, soft),
    })
    this.world = w
    w.resize(this.view.w, this.view.h, this.view.px)
    this.film()
    if (saved) {
      w.flags = { ...saved.flags }
      w.taken = { ...saved.taken }
      for (const e of w.entities) if (saved.seen?.includes(e.id)) e.seen = true
      const c = saved.checkpoint
      if (c) { w.checkpoint = c; w.player.place(c.x, c.y); w.nib.place(c.x - 40, c.y - 60) }
    }
    w.gather()
    this.stats = saved?.stats ?? { seconds: 0, plans: 0, applies: 0, falls: 0 }
    this.found = saved?.fragments ?? []
    this.applySettings(true)
    w.camera.snap(w.player)
    this.cameraFrame = null
    this.busy = false
    this.audio.setMood({ ...w.th.music, ...level.music })
  }
  startLevel(id, { fresh = false } = {}) {
    const level = this.levels.find(l => l.id === id)
    if (!level) throw new Error(`no level ${id}`)
    const rec = (this.profile.chapters[id] ??= {})
    if (fresh) delete rec.snapshot
    const snap = rec.snapshot
    this.profile.current = id
    this.closeSlate(true)
    this.ui.plan(null)
    this.ui.bark(null)
    this.build(level, snap)
    this.director = new Director(this, level, this.world, snap?.director)
    this.mode = 'play'
    this.ui.slate.reset()
    this.director.setQuest(this.director.quest)
    this.fade = 1
    this.fadeGoal = 0
    this.idle = 0
    if (!snap) { if (!level.intro) this.ui.chapterCard(level); this.director.emit('start') } else this.director.emit('resume')
    this.save()
  }
  newGame() { const keep = this.profile.achievements; this.profile = emptyProfile(); this.profile.achievements = keep; this.startLevel((this.levels.find(l => !l.hidden && l.number === 1) ?? this.levels[0]).id, { fresh: true }) }
  resume() { this.startLevel(this.profile.current ?? this.levels[0].id) }
  isUnlocked(l) { const i = this.levels.indexOf(l); return l.open || this.profile.unlocked.includes(l.id) || !!this.profile.chapters[l.id] || i === 0 || this.levels.slice(0, i).filter(q => q.number).every(q => this.profile.chapters[q.id]?.done) }
  toCheckpoint() { this.closeSlate(); this.onFall(true) }
  onFall(quiet) {
    if (!quiet) this.stats.falls++
    this.world.dropping = true
    this.fadeTo(1, () => { this.world.respawn(); this.fadeTo(0); if (!quiet && this.stats.falls % 3 === 1) this.director?.speak('sys.nib.fall') ; this.director?.emit('fell') })
  }
  fadeTo(v, then) { this.fadeGoal = v; this.fadeThen = then ?? null }

  // --- saving
  save() {
    if (this.mode !== 'play' || !this.director) return
    const w = this.world
    this.profile.chapters[this.level.id] = { ...this.profile.chapters[this.level.id], snapshot: { session: saveChapter(this.session), activeWs: this.activeWs, flags: w.flags, taken: w.taken, seen: w.entities.filter(e => e.seen).map(e => e.id), checkpoint: w.checkpoint, stats: this.stats, fragments: this.found, director: this.director.serialize() } }
    saveProfile(this.profile)
  }
  touched() { this.dirty = 1.2; if (this.world.ghosts.length && !this.stale) { this.stale = true; this.world.stale = true; this.ui.planbar.classList.add('stale') } }

  // --- simulator
  get ws() { return this.session?.ws[this.activeWs] }
  wsInfo(id = this.activeWs) { return this.level.workspaces?.[id] ?? {} }
  workspaces() { return Object.keys(this.session.ws).map(id => { const i = this.wsInfo(id); const locked = i.locked === undefined ? false : typeof i.locked === 'function' ? !!i.locked(this.ctx()) : !this.world.flags[i.locked]; return { id, label: i.label ?? id, locked, hidden: i.hidden && locked } }).filter(w => !w.hidden) }
  useWorkspace(id) { if (this.activeWs === id) return; this.ws?.abandon(); this.ui.slate.prompt(null); this.world.clearPlan(); this.ui.plan(null); this.activeWs = id }
  /** What predicates, triggers and conditions receive. */
  ctx() { const ws = this.ws; const w = this.world; return { s: this.session, session: this.session, ws, workspaces: this.session.ws, cloud: this.session.cloud, state: ws?.state, outputs: Object.fromEntries(Object.entries(ws?.state?.outputs ?? {}).map(([k, o]) => [k, o.value])), flags: w.flags, taken: w.taken, last: this.last ?? null, jumps: w.jumps, player: { x: w.player.cx / TILE, y: w.player.feet / TILE, grounded: w.player.grounded }, entities: w.byId, sockets: Object.fromEntries(w.sockets.map(q => [q.id, q])), solved: this.director?.solved ?? new Set(), quest: this.director?.quest, game: this } }

  openSlate(ws, from) {
    if (this.mode !== 'play' || this.ui.modal || this.cinematic || this.ui.dialogue.active || this.ui.slate.open) return
    if (this.level.slate !== undefined && !this.slateReady()) { this.director.speak(this.level.slate.missing ?? [{ who: 'nib', text: 'Nothing to write on yet.' }]); return }
    if (ws && this.session.ws[ws]) this.useWorkspace(ws)
    else if (this.workspaces().find(w => w.id === this.activeWs)?.locked) { const o = this.workspaces().find(w => !w.locked); if (o) this.useWorkspace(o.id) }
    this.slateFrom = from ? this.world.byId[from] : null
    this.input.enabled = false
    this.input.reset()
    this.world.art.pose = 'slate'
    this.audio.play('open')
    this.ui.hideCard()
    this.ui.slate.show()
    this.director.emit('slate')
  }
  slateReady() { const n = this.level.slate.needs; return !n || !!this.world.flags[n] }
  closeSlate(quiet) {
    const s = this.ui.slate
    if (!s.open) return
    s.hide()
    this.input.enabled = !this.ui.modal
    this.input.reset()
    this.world.art.pose = null
    this.slateFrom = null
    if (!quiet) { this.audio.play('close'); this.director?.emit('slate-closed') }
    this.save()
  }
  exec(text) { if (this.busy) return; const r = this.ws.run(text); this.handle(r) }
  answer(text) { const kind = this.ui.slate.awaiting?.kind; const r = this.ws.answer(text); if (kind === 'approve' && text.trim() !== 'yes') r.cancelled = true; this.handle(r) }
  afterCancel() { this.world.clearPlan(); this.ui.plan(null) }
  /** Shows a simulator result: text, marks, holograms, then the animated apply. */
  handle(r) {
    const { slate } = this.ui
    const cmd = r.command.trim().split(/\s+/)[1] ?? ''
    slate.mark(r.diagnostics)
    this.stale = false
    this.world.stale = false
    this.ui.planbar.classList.remove('stale')
    const fresh = r.plan && r.ok && !r.steps
    if (fresh) {
      const n = this.world.showPlan(r.plan)
      const { add, change, destroy } = r.plan.summary
      this.ui.plan(add || change || destroy ? r.plan.summary : null)
      this.planFocus = n ? this.world.focusOf(this.world.ghosts) : null
      if (cmd === 'plan') { this.stats.plans++; this.profile.stats.plans++ }
    } else if (!r.prompt || !this.world.ghosts.length) { this.world.clearPlan(); this.ui.plan(null); this.planFocus = null }
    if (r.steps?.length) {
      this.stats.applies++
      this.profile.stats.applies++
      const cut = r.lines.findLastIndex(l => l.cls === 'step') + 1
      slate.print(r.lines.slice(0, 1))
      this.busy = true
      this.stepLines = r.lines.slice(1, cut)
      this.stepT = 0
      const rest = r.lines.slice(cut)
      slate.prompt(null)
      slate.el.classList.add('busy')
      const touched = this.world.sockets.filter(s => r.steps.some(st => s.matches(st.type, st.attrs)))
      this.planFocus = this.world.focusOf(touched)
      this.world.playSteps(r.steps, () => { slate.print([...this.stepLines.splice(0), ...rest]); this.busy = false; slate.el.classList.remove('busy'); if (r.ok) this.audio.play('applied'); this.world.nib.flare = 1; this.finish(r) })
      return
    }
    slate.anchor = fresh || !r.ok
    slate.print(r.lines)
    slate.prompt(r.prompt ?? null)
    if (!r.ok) this.audio.play('error')
    else if (!r.prompt && !fresh) this.audio.play('ok')
    if (r.prompt) { if (r.plan) this.react(r, cmd); return }
    this.finish(r)
  }
  finish(r) {
    this.ui.slate.refresh()
    this.last = { cmd: r.command, ok: r.ok, summaries: r.diagnostics.map(d => d.summary), plan: r.plan ?? null, steps: r.steps ?? null, cancelled: !!r.cancelled, chapter: this.level.id, ws: this.activeWs }
    this.director.check()
    this.director.commandDone(r)
    this.react(r, r.command.trim().split(/\s+/)[1] ?? '')
    this.save()
  }
  skipAnimation() { if (this.busy) this.world.settle() }
  /** Nib's general remarks, when the level itself had nothing to say. */
  react(r, cmd) {
    const d = this.director
    if (d.barks.length || d.bark || d.scripts.length) return
    const p = r.plan
    const say = id => d.speak(id)
    if (r.cancelled) return say('sys.nib.apply_no')
    if (r.diagnostics.some(x => /state lock/.test(x.summary))) return say('sys.nib.locked')
    if (!r.ok && r.steps?.length) return say('sys.nib.apply_partial')
    if (!r.ok) return this.stats.sinceFail++ % 2 ? null : say('sys.nib.validate_fail')
    if (r.steps?.length) return say('sys.nib.apply_ok')
    if (cmd === 'validate') return say('sys.nib.validate_ok')
    if (!p || r.prompt) return null
    if (this.stats.plans === 5 && !this.profile.nibPlans) { this.profile.nibPlans = true; return say('sys.nib.plan_nib') }
    const acts = p.actions.map(a => a.action)
    if (acts.includes('replace')) return say('sys.nib.plan_replace')
    if (acts.includes('delete')) return say('sys.nib.plan_destroy')
    if (acts.includes('update')) return say('sys.nib.plan_change')
    if (acts.includes('create')) return this.stats.plans % 2 ? say('sys.nib.plan_create') : null
    return say('sys.nib.plan_none')
  }

  // --- things found
  collect(e) { if (e.fragment) this.give(e.fragment); if (e.lore) this.unlockLore(e.lore, true); if (e.journal) this.unlockJournal(e.journal); if (e.item) this.ui.toast(this.level.items?.[e.item]?.title ?? e.item, 'bag', 'Picked up') }
  give(id) { if (this.found.some(f => f.id === id)) return; const meta = this.level.fragments?.[id] ?? {}; const code = meta.code ?? chapters[this.session.id].fragments?.[id]; if (code === undefined) throw new Error(`no fragment "${id}"`); this.found.push({ id, title: meta.title ?? id, note: meta.note, code, fresh: true }); this.ui.toast(meta.title ?? id, 'slate', 'Code fragment'); if (this.ui.slate.open) this.ui.slate.paintTray(); this.save() }
  fragments() { return this.found }
  items() { return Object.entries(this.level.items ?? {}).filter(([id, i]) => i.start || this.world.taken[id] || this.world.flags[`item:${id}`]).map(([id, i]) => ({ id, ...i })) }
  loreEntry(id) { for (const l of this.levels) if (l.lore?.[id]) return { id, ...l.lore[id] }; return null }
  unlockLore(id, open) { const l = this.loreEntry(id); if (!l) throw new Error(`no lore "${id}"`); if (!this.profile.lore.includes(id)) { this.profile.lore.push(id); this.save() } if (open) this.ui.reader(l) }
  unlockJournal(id) { if (this.profile.journal.includes(id)) return; this.profile.journal.push(id); this.ui.toast(CONCEPTS[id]?.title ?? id, 'journal', 'Journal') }
  achieve(id) { if (this.profile.achievements.includes(id)) return; this.profile.achievements.push(id); const a = { ...ACHIEVEMENTS, ...this.level.achievements }[id]; this.audio.play('achievement'); this.ui.toast(a?.title ?? id, 'star', a?.text ?? 'Achievement'); this.save() }
  hint() { if (this.mode === 'play' && !this.cinematic && !this.ui.dialogue.active) this.director.hint() }
  completeChapter(o) {
    const l = this.level
    const first = !this.profile.chapters[l.id]?.done
    this.profile.chapters[l.id] = { ...this.profile.chapters[l.id], done: true }
    const next = this.levels[this.levels.indexOf(l) + 1]
    if (next && !this.profile.unlocked.includes(next.id)) this.profile.unlocked.push(next.id)
    const pick = this.world.entities.filter(e => e.type === 'pickup')
    const side = this.director.puzzles().filter(p => p.optional)
    const stats = { ...this.stats, found: pick.filter(e => this.world.taken[e.id]).length, foundOf: pick.length, optional: side.filter(p => this.director.solved.has(p.id)).length, optionalOf: side.length }
    if (next) this.profile.current = next.id
    this.closeSlate(true)
    this.save()
    if (first) this.audio.play('achievement')
    const show = () => this.ui.report(l, stats, next?.hidden ? null : next)
    if (typeof o === 'object' && o.cinematic) this.playCinematic(o.cinematic, show); else show()
  }

  // --- cinematics
  playCinematic(id, done) {
    const c = typeof id === 'string' ? this.level.cinematics?.[id] ?? CINEMATICS[id] : id
    if (!c) throw new Error(`no cinematic "${id}"`)
    this.closeSlate(true)
    this.cinematic = { c, i: 0, t: 0, done }
    this.ui.skipEl.hidden = false
    if (c.mood) this.audio.setMood({ ...this.world.th.music, ...c.mood })
    this.showCaption()
  }
  showCaption() { const s = this.cinematic?.c.shots[this.cinematic.i]; this.ui.caption.hidden = !s?.caption; if (s?.caption) { this.ui.caption.textContent = s.caption; this.ui.caption.classList.remove('in'); void this.ui.caption.offsetWidth; this.ui.caption.classList.add('in') } }
  skipCinematic() { const c = this.cinematic; if (!c) return; this.cinematic = null; this.ui.caption.hidden = true; this.ui.skipEl.hidden = true; this.fade = 1; this.fadeGoal = 0; if (c.c.mood) this.audio.setMood({ ...this.world.th.music, ...this.level.music }); if (this.mode === 'play' && this.level.intro === c.c.id) this.ui.chapterCard(this.level); c.done?.() }
  updateCinematic(dt) { const c = this.cinematic; c.t += dt; if (c.t >= c.c.shots[c.i].dur) { c.i++; c.t = 0; if (c.i >= c.c.shots.length) this.skipCinematic(); else this.showCaption() } }

  // --- input
  press(a) {
    if (a === 'mute') { this.settings.muted = !this.settings.muted; this.applySettings(); this.ui.toast(this.settings.muted ? 'Muted' : 'Sound on', 'hint'); return true }
    if (this.cinematic) { if (a === 'pause') this.skipCinematic(); else if (['confirm', 'jump', 'interact'].includes(a)) this.cinematic.t = this.cinematic.c.shots[this.cinematic.i].dur; return true }
    if (this.ui.modal) { const top = this.ui.stack.at(-1).id; if (a === 'pause' || (a === 'journal' && top === 'journal') || (a === 'inventory' && top === 'bag')) this.ui.back(); return true }
    if (this.mode !== 'play') return true
    if (this.ui.dialogue.active) { if (['confirm', 'jump', 'interact'].includes(a) && !this.ui.dialogue.options) this.ui.dialogue.next(); else if (a === 'pause') this.ui.pause(); return true }
    if (this.ui.slate.open) { if (a === 'pause') this.closeSlate(); return true }
    if (a === 'pause') { this.ui.pause(); return true }
    if (a === 'slate') { this.openSlate(); return true }
    if (a === 'journal') { this.ui.journal(); return true }
    if (a === 'inventory') { this.ui.inventory(); return true }
    if (a === 'hint') { this.hint(); return true }
    return false
  }

  // --- loop
  frame(now) {
    requestAnimationFrame(t => this.frame(t))
    if (this.manual) return
    const dt = Math.min((now - this.last) / 1000, 0.1)
    this.last = now
    this.tick(dt)
    this.perf.frames++
    this.perf.since ??= now
    if (now - this.perf.since > 1000) { this.perf.fps = Math.round(this.perf.frames * 1000 / (now - this.perf.since)); this.perf.frames = 0; this.perf.since = now; this.perf.worst = 0; this.adapt() }
  }
  /** Lowers the drawing resolution (never below one pixel per unit) when a machine cannot keep up. */
  adapt() { const slow = !document.hidden && this.perf.fps < 46; this.slow = slow ? (this.slow ?? 0) + 1 : 0; if (this.slow > 3 && this.view.px > 1.01) { this.quality = (this.quality ?? 1) * 0.8; this.slow = 0; this.resize() } }
  tick(dt) {
    this.update(dt)
    const a = performance.now()
    this.draw(dt)
    const ms = performance.now() - a
    this.perf.draw = this.perf.draw * 0.93 + ms * 0.07
    this.perf.worst = Math.max(this.perf.worst, ms)
    if (ms < 9) this.world.prefetch()
    this.ui.frame()
    if (!this.settings.reducedMotion && (this.beat = ((this.beat ?? 0) + 1) % 4) === 0) this.grainEl.style.transform = `translate(${Math.random() * 90 | 0}px, ${Math.random() * 90 | 0}px)`
  }
  update(dt) {
    this.time += dt
    const w = this.world
    if (this.fade !== this.fadeGoal) { this.fade = this.fade < this.fadeGoal ? Math.min(this.fadeGoal, this.fade + dt * 3.4) : Math.max(this.fadeGoal, this.fade - dt * 1.9); if (this.fade === this.fadeGoal && this.fadeThen) { const f = this.fadeThen; this.fadeThen = null; f() } }
    this.audio.update()
    if (this.cinematic) { this.updateCinematic(dt); return }
    if (this.dirty) { this.dirty -= dt; if (this.dirty <= 0) { this.dirty = 0; this.save() } }
    const paused = this.ui.modal && this.mode === 'play'
    if (paused) return
    if (this.mode === 'play') {
      this.stats.seconds += dt
      this.director.update(dt)
      this.ui.dialogue.update(dt)
      if (this.busy) { this.stepT += dt; if (this.stepT > 0.24 && this.stepLines.length) { this.stepT = 0; this.ui.slate.print([this.stepLines.shift()], true) } }
      this.ui.slate.update(dt)
    } else if (this.mode === 'title') this.titleLoop(dt)
    const frozen = this.mode !== 'play' || this.ui.dialogue.active || this.ui.slate.open || this.director.blocking || w.dropping || this.fade > 0.9
    this.acc = Math.min(this.acc + dt, 0.12)
    let pressed = !frozen && this.input.take('jump')
    if (!frozen && this.input.take('interact')) w.use()
    if (frozen) this.input.clear()
    while (this.acc >= STEP) {
      const i = this.input
      const ctl = frozen ? NO_CTL : { left: i.held('left'), right: i.held('right'), up: i.held('up'), down: i.held('down'), jump: i.held('jump'), jumpPressed: pressed }
      w.step(STEP, ctl)
      pressed = false
      this.acc -= STEP
    }
    if (this.mode === 'play') { this.idle = Math.abs(w.player.vx) > 5 || this.ui.slate.open || this.ui.dialogue.active ? 0 : this.idle + dt; if (this.idle > 60) { this.idle = -240; this.director.emit('idle'); if (!this.director.scripts.length) this.director.speak('sys.nib.idle') } }
    // Hold Q: Nib measures the next gap or wall.
    w.ruler = !frozen && this.input.held('look') && w.player.grounded ? w.measure() : null
    if (w.ruler) w.lookAt = { x: w.ruler.x1, y: w.ruler.y1 - 10 }; else if (this.ruling) w.lookAt = null
    this.ruling = !!w.ruler
    this.updateCamera(dt)
  }
  updateCamera(dt) {
    const cam = this.world.camera
    const open = this.ui.slate.open && this.mode === 'play'
    cam.cover = open ? this.ui.slate.el.offsetHeight / Math.max(1, this.view.cssH) : 0
    const near = f => (f ? { ...f, x: f.x - 40, y: f.y - 30, w: f.w + 80, h: f.h + 60 } : null)
    const P = this.world.player
    const fallback = () => { const f = this.slateFrom?.frame ?? this.wsInfo().frame; if (f) return { x: f[0] * TILE, y: f[1] * TILE, w: f[2] * TILE, h: f[3] * TILE }; return { x: P.cx - 260, y: P.feet - 170, w: 520, h: 210, maxZoom: 1.1 } }
    cam.frame = this.cameraFrame ?? (this.mode === 'title' ? { x: 24.4 * TILE, y: 6.1 * TILE, w: 25 * TILE, h: 13 * TILE, minZoom: 0.2, maxZoom: 2 } : open ? near(this.planFocus) ?? fallback() : this.zoneFrame())
    cam.update(dt, P)
  }
  zoneFrame() { const z = this.world.entities.find(e => e.type === 'zone' && e.on && e.camera); return z ? { x: z.camera[0] * TILE, y: z.camera[1] * TILE, w: z.camera[2] * TILE, h: z.camera[3] * TILE, minZoom: 0.6, maxZoom: 1.3 } : null }
  titleLoop(dt) {
    this.titleT += dt
    const s = this.world.sockets[0]
    const t = this.titleT % 21
    const A = { site: 'gorge', length: 12 }
    if (t < 9 && !s.ghost && !s.real) { s.setGhost('create', null, A); s.label = () => {} }
    if (t >= 9 && t < 17 && s.ghost) s.animate('create', A, this.world)
    if (t >= 17 && s.real && !s.anim) s.animate('delete', A, this.world)
    this.world.nib.goal = { x: 31.1 * TILE, y: 13.1 * TILE }
    this.world.lookAt = { x: 40 * TILE, y: 13 * TILE }
  }

  draw(dt) {
    const { g, view } = this
    g.setTransform(view.px, 0, 0, view.px, 0, 0)
    g.imageSmoothingQuality = 'medium'
    if (this.cinematic) this.drawCinematic(g)
    else {
      this.world.draw(g, dt, this.acc / STEP, { reduced: this.settings.reducedMotion, slate: this.ui.slate.open })
      if (this.mode === 'title') this.drawTitle(g)
    }
    if (this.fade > 0.002) { g.fillStyle = `rgba(5,7,12,${this.fade})`; g.fillRect(0, 0, view.w, view.h) }
  }
  drawTitle(g) {
    const { w, h } = this.view
    const narrow = w < 900
    const k = this.settings.reducedMotion ? 1 : clamp((this.titleT - 0.5) / 2.6, 0, 1)
    const s = Math.min(narrow ? 11 : 13.4, (w - 80) / (girderWidth('TERRAFORM', 1)))
    const x = narrow ? (w - girderWidth('TERRAFORM', s)) / 2 : 64
    const y = h * 0.115
    const gr = g.createLinearGradient(0, 0, 0, y + s * 14); gr.addColorStop(0, 'rgba(5,8,15,.6)'); gr.addColorStop(1, 'rgba(5,8,15,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, y + s * 14)
    drawGirders(g, 'TERRAFORM', x, y, s, { k, t: this.titleT, ghost: 0.7 })
    const a = clamp((this.titleT - 2.5) / 1.2, 0, 1)
    g.globalAlpha = this.settings.reducedMotion ? 1 : a
    g.fillStyle = '#f3e3c2'
    const W = girderWidth('TERRAFORM', s)
    const text = 'THE LOST INFRASTRUCTURE'
    g.font = `500 ${s * 1.55}px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    const bare = [...text].reduce((n, c) => n + g.measureText(c).width, 0)
    const gap = (W - bare) / (text.length - 1)
    let cx = x
    for (const c of text) { g.fillText(c, cx, y + s * 9.1); cx += g.measureText(c).width + gap }
    g.strokeStyle = 'rgba(232,162,61,.7)'; g.lineWidth = 1; line(g, x, y + s * 10.1, x + W * a, y + s * 10.1)
    g.globalAlpha = 1
  }
  drawCinematic(g) {
    const { w, h } = this.view
    const { c, i, t } = this.cinematic
    const s = c.shots[i]
    g.save()
    s.draw(g, w, h, this.settings.reducedMotion ? Math.min(t + 2, s.dur) : t, clamp(t / s.dur, 0, 1), this)
    g.restore()
    const edge = Math.min(t / 0.7, (s.dur - t) / 0.5, 1)
    if (edge < 1) { g.fillStyle = `rgba(5,7,12,${1 - Math.max(0, edge)})`; g.fillRect(0, 0, w, h) }
    const bar = h * 0.115
    g.fillStyle = '#04060a'; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar)
  }
  /** Serialisable snapshot for browser tests. */
  state() {
    const w = this.world
    const d = this.director
    return { scene: this.cinematic ? 'cinematic' : this.mode, chapter: this.level.id, ...w.summary(), flags: { ...w.flags }, taken: { ...w.taken }, quest: d?.quest ?? null, questText: d?.questText ?? null, solved: [...(d?.solved ?? [])], inventory: this.found.map(f => f.id), journal: [...this.profile.journal], lore: [...this.profile.lore], dialogue: this.ui.dialogue.lines ? { who: this.ui.dialogue.lines[this.ui.dialogue.i]?.who, text: this.ui.dialogue.full, i: this.ui.dialogue.i, of: this.ui.dialogue.lines.length } : null, bark: d?.bark?.line.text ?? null, measure: w.ruler ? w.ruler.tiles : null, prompt: w.nearest ? w.promptText : null, slate: { open: this.ui.slate.open, file: this.ui.slate.file, awaiting: this.ui.slate.awaiting?.kind ?? null, busy: this.busy }, menu: this.ui.stack.map(s => s.id), camera: { x: Math.round(w.camera.x), y: Math.round(w.camera.y), zoom: Number(w.camera.zoom.toFixed(3)) }, stats: { ...this.stats }, fade: this.fade, fps: this.perf.fps, draw: Number(this.perf.draw.toFixed(2)), activeWs: this.activeWs, level: { w: w.size.w, h: w.size.h } }
  }
}
export { damp }
