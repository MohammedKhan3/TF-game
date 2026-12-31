// Ties everything together: scenes, main loop, simulator commands, saving. The only module that knows all others.
import { AudioEngine } from './engine/audio.js'
import { Input } from './engine/input.js'
import { STEP } from './engine/physics.js'
import { clamp, damp, line, TILE } from './engine/util.js'
import { CINEMATICS } from './content/cinematics.js'
import { chapters, openChapter, saveChapter } from './content/configs/index.js'
import { FAULTS, LEVELS } from './content/chapters/index.js'
import { ACHIEVEMENTS } from './content/achievements.js'
import { CONCEPTS } from './content/concepts.js'
import title from './content/chapters/title.js'
import { emptyProfile, eraseProfile, loadProfile, loadSettings, saveProfile, saveSettings, selectSlot } from './save.js'
import { drawGirders, girderWidth } from './ui/logo.js'
import { UI } from './ui/ui.js'
import { h } from './ui/dom.js'
import { PEOPLE } from './world/art/people.js'
import { compile } from './world/compile.js'
import { Director } from './world/director.js'
import { Mastery } from './world/mastery.js'
import { union } from './world/sockets.js'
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
    this.mastery = new Mastery(this)
    this.audio.onPlay = n => this.ui.heard(n)
    this.input.onPress = a => this.press(a)
    canvas.addEventListener('pointerdown', () => { if (this.ui.dialogue.active && !this.ui.dialogue.options && !this.ui.modal && !this.cinematic) this.ui.dialogue.next() })
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => this.audio.unlock(), { capture: true })
    addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.audio.ctx?.suspend?.() } else { this.stamp = performance.now(); this.audio.ctx?.resume?.() } })
    addEventListener('pagehide', () => this.save())
    this.applySettings(true)
    this.resize()
    this.toTitle(true)
    this.stamp = performance.now() // time of the previous frame. The last command lives in `lastRun`: never share a field between the two.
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
    const px = Math.max(Math.min(full, 0.75), full * (this.quality ?? 1))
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
  /**
   * Vignette and a still grain in one layer over the canvas. Nothing in it ever changes or blends, so the browser composites it for
   * next to nothing. (A moving grain with a blend mode cost a third of the frame rate on machines without a graphics card.)
   */
  film() {
    const day = !!this.world?.th.day
    if (this.filmed === day) return
    this.filmed = day
    const v = document.getElementById('vignette')
    const [W, H] = [960, 540]
    v.width = W; v.height = H
    const g = v.getContext('2d')
    const d = g.createImageData(W, H)
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = Math.hypot(x / W * 2 - 1, y / H * 2 - 1 + 0.05) / 1.5
      const dark = r < 0.5 ? 0 : r < 0.78 ? (r - 0.5) / 0.28 * 0.34 : 0.34 + Math.min(1, (r - 0.78) / 0.22) * 0.46
      const n = Math.random() - 0.5
      const a = dark * (day ? 0.6 : 1)
      const grain = Math.abs(n) * 0.085
      const up = n > 0 ? grain * 150 / (a + grain) : 0
      d.data[i] = (day ? 60 : 4) + up; d.data[i + 1] = (day ? 78 : 6) + up; d.data[i + 2] = (day ? 96 : 11) + up; d.data[i + 3] = (a + grain) * 255
    }
    g.putImageData(d, 0, 0)
  }
  get touchOn() { return this.ui.touch.on && this.input.lastDevice === 'touch' }
  applySettings(boot) {
    const s = this.settings
    this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, ambience: s.ambience, voice: s.voice })
    this.audio.setMuted(s.muted)
    const c = document.documentElement
    c.style.setProperty('--text', String(s.textSize))
    c.classList.toggle('plainfont', s.readableFont)
    c.classList.toggle('bigtext', s.textSize >= 1.4)
    c.classList.toggle('contrast', s.highContrast)
    c.classList.toggle('still', s.reducedMotion)
    this.input.toggles = { down: s.toggleCrouch, jump: s.toggleSail, look: s.toggleLook }
    this.input.bind(s.keys)
    this.world?.setFlat(s.highContrast)
    if (this.world) { this.world.pace = s.unhurried ? 0.5 : 1; this.world.camera.shake = s.shake && !s.reducedMotion ? 1 : 0; this.world.player.assist = s.assistJump }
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
    this.lastRun = null
    this.mastery.files = undefined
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
    this.stats = saved?.stats ?? { seconds: 0, plans: 0, applies: 0, falls: 0, hints: 0, sinceFail: 0 }
    this.found = saved?.fragments ?? []
    this.applySettings(true)
    w.dress()
    w.camera.rest = w.zoneZoom()
    w.camera.snap(w.player)
    this.cameraFrame = null
    this.busy = false
    this.audio.setMood({ ...w.th.music, ...level.music })
  }
  startLevel(id, { fresh = false } = {}) {
    const level = this.levels.find(l => l.id === id)
    if (!level) throw new Error(`no level ${id}${FAULTS[id] ? `: ${FAULTS[id]}` : ''}`)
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
    this.ui.quest(null) // what the chapter before asked for is no longer wanted
    this.director.setQuest(this.director.quest)
    this.fade = 1
    this.fadeGoal = 0
    this.idle = 0
    this.ui.tutor.hide()
    if (!snap) { if (!level.intro) this.ui.chapterCard(level); this.director.emit('start') } else { this.director.emit('resume'); this.director.check() }
    this.save()
  }
  /** Starts over in a slot; what was achieved there stays achieved. */
  newGame(slot) { if (slot) { selectSlot(slot); this.profile = loadProfile() } const keep = this.profile.achievements; this.profile = emptyProfile(); this.profile.achievements = keep; this.startLevel((this.levels.find(l => !l.hidden && l.number === 1) ?? this.levels[0]).id, { fresh: true }) }
  openSlot(n) { selectSlot(n); this.profile = loadProfile(); this.resume() }
  eraseSlot(n) { eraseProfile(n); this.profile = loadProfile() }
  resume() { this.startLevel(this.levels.some(l => l.id === this.profile.current) ? this.profile.current : this.levels[0].id) }
  isUnlocked(l) { const i = this.levels.indexOf(l); return l.open || this.profile.unlocked.includes(l.id) || !!this.profile.chapters[l.id] || i === 0 || this.levels.slice(0, i).filter(q => q.number).every(q => this.profile.chapters[q.id]?.done) }
  toCheckpoint() { this.closeSlate(); this.onFall(true) }
  onFall(quiet) {
    if (!quiet) this.stats.falls++
    this.world.dropping = true
    this.fadeTo(1, () => { this.world.respawn(); this.fadeTo(0); if (!quiet) { this.director?.hints.fell(this.world.checkpoint.id); if (this.stats.falls % 3 === 1) this.director?.speak('sys.nib.fall') } this.director?.emit('fell') })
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

  // --- putting things back (pause menu and slate). The story remembers; only the page or the place returns.
  /** The files a page had when the chapter began. */
  startFiles(id = this.activeWs) { return chapters[this.session.id].workspaces[id]?.files ?? {} }
  restorePage() {
    const { ws } = this
    ws.abandon()
    const start = this.startFiles()
    for (const f of Object.keys(ws.files)) if (start[f] === undefined && f !== '.terraform.lock.hcl') ws.removeFile(f)
    for (const [f, t] of Object.entries(start)) ws.setFile(f, t)
    this.world.clearPlan(); this.ui.plan(null)
    this.ui.slate.marks = {}; this.ui.slate.prompt(null); this.ui.slate.file = null
    this.ui.slate.refresh(); this.ui.slate.aim()
    this.ui.toast('The page is as you found it', 'slate')
    this.save()
  }
  /** Reopens the chapter's world: objects, books and pages as found. Clothes, papers and fragments stay. */
  restorePlace() {
    const { level, director, world } = this
    const keep = Object.fromEntries(Object.entries(world.flags).filter(([k]) => !k.startsWith('solved:') && !k.startsWith('passed:') && !(level.forget ?? []).includes(k)))
    const snap = { session: null, flags: keep, taken: { ...world.taken }, seen: world.entities.filter(e => e.seen).map(e => e.id), checkpoint: null, stats: this.stats, fragments: this.found }
    const story = { ...director.serialize(), solved: [], begun: [], quest: null, scripts: [], barks: [] }
    this.closeSlate(true); this.ui.plan(null); this.ui.bark(null)
    this.build(level, snap)
    this.director = new Director(this, level, this.world, story)
    this.ui.slate.reset()
    this.ui.quest(null)
    this.fade = 1; this.fadeGoal = 0
    this.director.run(level.restart?.length ? level.restart : [])
    this.ui.toast('The place is as you found it', 'quest')
    this.save()
  }

  // --- simulator
  get ws() { return this.session?.ws[this.activeWs] }
  wsInfo(id = this.activeWs) { return this.level.workspaces?.[id] ?? {} }
  workspaces() { return Object.keys(this.session.ws).map(id => { const i = this.wsInfo(id); const locked = i.locked === undefined ? false : typeof i.locked === 'function' ? !!i.locked(this.ctx()) : !this.world.flags[i.locked]; return { id, label: i.label ?? id, locked, hidden: i.hidden && locked } }).filter(w => !w.hidden) }
  useWorkspace(id) { if (this.activeWs === id) return; this.ws?.abandon(); this.ui.slate.prompt(null); this.world.clearPlan(); this.ui.plan(null); this.activeWs = id }
  /** What predicates, triggers and conditions receive. */
  ctx() { const ws = this.ws; const w = this.world; return { s: this.session, session: this.session, ws, workspaces: this.session.ws, cloud: this.session.cloud, state: ws?.state, outputs: Object.fromEntries(Object.entries(ws?.state?.outputs ?? {}).map(([k, o]) => [k, o.value])), flags: w.flags, taken: w.taken, last: this.lastRun ?? null, jumps: w.jumps, player: { x: w.player.cx / TILE, y: w.player.feet / TILE, grounded: w.player.grounded }, entities: w.byId, sockets: Object.fromEntries(w.sockets.map(q => [q.id, q])), solved: this.director?.solved ?? new Set(), quest: this.director?.quest, game: this } }

  openSlate(ws, from) {
    if (this.mode !== 'play' || this.ui.modal || this.cinematic || this.ui.dialogue.active || this.ui.slate.open) return
    if (this.level.slate !== undefined && !this.slateReady()) { this.director.speak(this.level.slate.missing ?? [{ who: 'nib', text: 'Nothing to write on yet.' }]); return }
    if (ws && this.session.ws[ws]) this.useWorkspace(ws)
    else if (this.workspaces().find(w => w.id === this.activeWs)?.locked !== false) { const o = this.workspaces().find(w => !w.locked); if (o) this.useWorkspace(o.id) }
    this.slateFrom = this.world.slateAt = from ? this.world.byId[from] : null
    this.input.enabled = false
    this.input.reset()
    this.world.art.pose = 'slate'
    this.audio.play('open')
    this.ui.hideCard()
    this.ui.slate.show()
    this.mastery.record({}, { sub: 'page' })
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
    this.slateFrom = this.world.slateAt = null
    if (!this.world.ghosts.length) this.planFocus = null
    if (!quiet) { this.audio.play('close'); this.director?.emit('slate-closed') }
    this.save()
  }
  exec(text) { if (this.busy) return; const r = this.ws.run(text); this.handle(r) }
  /** `holding`: a scene keeps the question open while people read the plan; trying to answer calls it. */
  answer(text) { if (this.holding) { this.holding(); return } const kind = this.ui.slate.awaiting?.kind; const r = this.ws.answer(text); if (kind === 'approve' && text.trim() !== 'yes') { r.cancelled = true; r.declined = text.trim().toLowerCase() === 'no'; r.blank = !text.trim() } this.handle(r) }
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
    if (r.prompt?.kind === 'approve') this.asked = r.plan
    if (r.steps?.length || (fresh && !r.prompt)) this.director.overtaken(!!r.steps?.length)
    if (fresh) {
      const n = this.world.showPlan(r.plan)
      const { add, change, destroy } = r.plan.summary
      this.ui.plan(add || change || destroy ? r.plan.summary : null)
      this.ui.slate.peek(n > 0)
      this.planFocus = n ? this.sitesFrame(this.world.ghosts) : null
      // Nib goes to look, unless something is about to leave.
      const s = this.world.ghosts.at(-1)
      this.world.nib.goal = !s || s.ghost.kind === 'delete' || s.ghost.kind === 'replace' ? null : { x: s.bounds().x - 26, y: s.bounds().y - 4 }
      this.sent = !!this.world.nib.goal
      if (cmd === 'plan') { this.stats.plans++; this.profile.stats.plans++ }
    } else if (!r.prompt || !this.world.ghosts.length) { this.ui.slate.peek(!!r.steps?.length); this.world.clearPlan(); this.ui.plan(null); this.planFocus = null }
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
      this.planFocus = this.sitesFrame(touched)
      this.world.playSteps(r.steps, () => { slate.print([...this.stepLines.splice(0), ...rest]); this.busy = false; slate.el.classList.remove('busy'); if (r.ok) this.audio.play('applied'); this.world.nib.flare = 1; this.finish(r) })
      return
    }
    slate.anchor = fresh || !r.ok
    slate.print(r.prompt ? r.lines.filter(l => !/^\s*Enter a value:\s*$/.test(l.text ?? '')) : r.lines) // the prompt line below asks already
    slate.prompt(r.prompt ?? null)
    if (!r.ok) this.audio.play('error')
    else if (!r.prompt && !fresh) this.audio.play('ok')
    if (r.prompt) { if (r.plan) this.react(r, cmd); if (r.prompt.kind === 'approve') this.director.emit('asked', r); return }
    this.finish(r)
  }
  /** The part of the world that sites belong to: their own bounds with room for labels, and the view of the post that looks at them. */
  sitesFrame(sockets) {
    if (!sockets.length) return null
    if (this.ui.slate.el.classList.contains('peek')) return { ...union(sockets.map(s => { const b = s.bounds(); return { x: b.x - 6, y: b.y - 110, w: b.w + 12, h: b.h + 130 } })), maxZoom: 2 } // head room for a remark
    const posts = this.world.entities.filter(e => e.type === 'terminal' && e.frame).map(e => ({ x: e.frame[0] * TILE, y: e.frame[1] * TILE, w: e.frame[2] * TILE, h: e.frame[3] * TILE }))
    return union(sockets.flatMap(s => {
      const b = s.bounds()
      const view = posts.filter(p => s.def.x >= p.x && s.def.x <= p.x + p.w && s.def.y >= p.y && s.def.y <= p.y + p.h).sort((a, c) => a.w * a.h - c.w * c.h)[0]
      return [{ x: b.x - 40, y: b.y - 78, w: b.w + 80, h: b.h + 112 }, ...(view ? [view] : [])]
    }))
  }
  finish(r) {
    this.ui.slate.refresh()
    const at = r.diagnostics.find(d => d.file && d.line && this.ws.files[d.file] !== undefined)
    if (r.cancelled) r.plan ??= this.asked
    this.lastRun = { cmd: r.command, ok: r.ok, where: at ? { file: at.file, line: at.line } : null, summaries: r.diagnostics.map(d => d.summary), details: r.diagnostics.map(d => d.detail ?? ''), plan: r.plan ?? null, steps: r.steps ?? null, cancelled: !!r.cancelled, chapter: this.level.id, ws: this.activeWs }
    this.mastery.record(r)
    const had = this.director.solved.size
    this.director.check()
    this.director.commandDone(r, this.director.solved.size > had)
    this.react(r, r.command.trim().split(/\s+/)[1] ?? '')
    this.save()
    this.ui.slate.proceed(r.exitCode)
  }
  skipAnimation() { if (this.busy) this.world.settle() }
  /** Nib's general remarks, when the level itself had nothing to say. */
  react(r, cmd) {
    const d = this.director
    if (d.barks.length || d.bark || d.scripts.length) return
    // At most one general remark every twenty seconds; anything red is always worth a word.
    const red = r.plan?.actions.some(a => a.action === 'delete' || a.action === 'replace') && !r.steps
    if (!red && r.ok && this.time - (this.remarked ?? -99) < 20) return
    this.remarked = this.time
    const p = r.plan
    const say = id => d.speak(id, { about: p && !r.steps?.length ? 'plan' : undefined })
    if (r.cancelled) return say(r.declined ? 'sys.nib.apply_said_no' : r.blank ? 'sys.nib.apply_no' : 'sys.nib.apply_y')
    if (r.diagnostics.some(x => /state lock/.test(x.summary))) return say('sys.nib.locked')
    if (!r.ok && r.steps?.length) return say('sys.nib.apply_partial')
    if (!r.ok) { const n = this.stats.sinceFail = (this.stats.sinceFail ?? 0) + 1; return n % 2 ? say(r.diagnostics.some(x => x.line) ? 'sys.nib.fail_line' : 'sys.nib.error_noline') : null }
    if (r.steps?.length) return say(r.steps.some(s => s.action !== 'delete') ? 'sys.nib.apply_ok' : 'sys.nib.apply_gone')
    if (cmd === 'validate') return say('sys.nib.validate_ok')
    if (!p || r.prompt) return null
    if (this.stats.plans === 5 && !this.profile.nibPlans) { this.profile.nibPlans = true; return say('sys.nib.plan_nib') }
    const acts = p.actions.map(a => a.action)
    if (acts.includes('replace')) return say('sys.nib.plan_replace')
    if (acts.includes('delete')) return say('sys.nib.plan_destroy')
    if (acts.includes('update')) return say('sys.nib.plan_change')
    if (acts.includes('create')) return this.stats.plans % 2 ? say('sys.nib.plan_create') : null
    return cmd === 'plan' ? say('sys.nib.plan_none') : null
  }

  // --- things found
  collect(e) { if (e.fragment) this.give(e.fragment); if (e.lore) this.unlockLore(e.lore, true); if (e.journal) this.unlockJournal(e.journal); if (e.item) this.ui.toast(this.level.items?.[e.item]?.title ?? e.item, 'bag', 'Picked up') }
  give(id) { if (this.found.some(f => f.id === id)) return; const meta = this.level.fragments?.[id] ?? {}; const code = meta.code ?? chapters[this.session.id].fragments?.[id]; if (code === undefined) throw new Error(`no fragment "${id}"`); this.found.push({ id, title: meta.title ?? id, note: meta.note, code, fresh: true }); this.ui.toast(meta.title ?? id, 'slate', 'Code fragment'); if (this.ui.slate.open) this.ui.slate.paintTray(); this.save() }
  fragments() { return this.found }
  items() { return Object.entries(this.level.items ?? {}).filter(([id, i]) => i.start || this.world.taken[id] || this.world.flags[`item:${id}`]).map(([id, i]) => ({ id, ...i })) }
  loreEntry(id) { for (const l of this.levels) if (l.lore?.[id]) return { id, ...l.lore[id] }; return null }
  unlockLore(id, open) { const l = this.loreEntry(id); if (!l) throw new Error(`no lore "${id}"`); if (!this.profile.lore.includes(id)) { this.profile.lore.push(id); this.mastery.check('lore'); this.save() } if (open) this.ui.reader(l) }
  /** Opens journal pages; several at once make one note. */
  unlockJournal(ids) {
    const fresh = [ids].flat().filter(id => CONCEPTS[id] && !this.profile.journal.includes(id))
    if (!fresh.length) return
    this.profile.journal.push(...fresh)
    // The journal keeps the course vocabulary to itself; over the world it is only news that there is more to read.
    this.ui.toast('The journal has new pages.', 'journal', 'Journal')
  }
  achieve(id) { if (this.profile.achievements.includes(id)) return; this.profile.achievements.push(id); const a = { ...ACHIEVEMENTS, ...this.level.achievements }[id]; this.audio.play('achievement'); this.ui.toast(a?.title ?? id, 'star', a?.text ?? 'Achievement'); this.save() }
  hint() { if (this.mode !== 'play' || this.cinematic || this.ui.dialogue.active) return; const h = this.director.hint(); if (h?.hint) this.stats.hints = (this.stats.hints ?? 0) + 1; this.ui.tutor.done('hint') }
  completeChapter(o) {
    const l = this.level
    const first = !this.profile.chapters[l.id]?.done
    this.profile.chapters[l.id] = { ...this.profile.chapters[l.id], done: true }
    const next = l.number ? this.levels.find(q => q.number === l.number + 1) : null
    if (next && !this.profile.unlocked.includes(next.id)) this.profile.unlocked.push(next.id)
    const pick = this.world.entities.filter(e => e.type === 'pickup')
    const side = this.director.puzzles().filter(p => p.optional)
    const papers = Object.keys(l.lore ?? {}).filter(id => id.startsWith('lore.'))
    const room = side.find(p => p.room)
    const standing = type => this.session.cloud.list(type).length
    const stats = { ...this.stats, bridges: standing('reach_bridge'), lamps: standing('reach_lamp'), papers: papers.filter(id => this.profile.lore.includes(id)).length, papersOf: papers.length, room: room ? this.director.solved.has(room.id) : null, found: pick.filter(e => this.world.taken[e.id]).length, foundOf: pick.length, optional: side.filter(p => this.director.solved.has(p.id)).length, optionalOf: side.length }
    if (next && !next.hidden) this.profile.current = next.id
    this.profile.chapters[l.id].stats = stats
    this.mastery.check('complete', { id: l.id })
    this.closeSlate(true)
    this.save()
    if (first) this.audio.play('achievement')
    const show = () => this.ui.report(l, stats, next?.hidden ? null : next)
    if (o?.cinematic) this.playCinematic(o.cinematic, show); else show()
  }

  // --- cinematics
  playCinematic(id, done) {
    const c = typeof id === 'string' ? this.level.cinematics?.[id] ?? CINEMATICS[id] : id
    if (!c) throw new Error(`no cinematic "${id}"`)
    this.closeSlate(true)
    this.cinematic = { c, i: 0, t: 0, total: 0, done }
    this.ui.skipEl.hidden = false
    if (c.mood) this.audio.setMood({ ...this.world.th.music, ...c.mood })
    this.showCaption()
  }
  /** A key that was meant for the last line of talk never cuts a scene: confirm keys wake up after 1.5 s, and never for a closing shot. */
  get canAdvance() { const c = this.cinematic; return !c.c.firm && c.total >= 1.5 }
  showCaption() { const s = this.cinematic?.c.shots[this.cinematic.i]; this.ui.caption.hidden = !s?.caption; if (s?.caption) { this.ui.caption.replaceChildren(...(s.who ? [h('b', { style: `color:${PEOPLE[s.who].color}` }, PEOPLE[s.who].name.split(' ')[0]), ' '] : []), s.caption); this.ui.caption.classList.remove('in'); void this.ui.caption.offsetWidth; this.ui.caption.classList.add('in') } }
  skipCinematic() { const c = this.cinematic; if (!c) return; this.cinematic = null; this.ui.caption.hidden = true; this.ui.skipEl.hidden = true; this.fade = 1; this.fadeGoal = 0; if (c.c.mood) this.audio.setMood({ ...this.world.th.music, ...this.level.music }); c.done?.() }
  updateCinematic(dt) { const c = this.cinematic; c.t += dt; c.total += dt; if (c.t >= c.c.shots[c.i].dur) { c.i++; c.t = 0; if (c.i >= c.c.shots.length) this.skipCinematic(); else this.showCaption() } }

  // --- input
  press(a) {
    if (a === 'mute') { this.settings.muted = !this.settings.muted; this.applySettings(); this.ui.toast(this.settings.muted ? 'Muted' : 'Sound on', 'hint'); return true }
    if (this.cinematic) { if (a === 'pause') this.skipCinematic(); else if (['confirm', 'jump', 'interact'].includes(a) && this.canAdvance) this.cinematic.t = this.cinematic.c.shots[this.cinematic.i].dur; return true }
    if (this.ui.modal) { const top = this.ui.stack.at(-1).id; if (a === 'pause' || (a === 'journal' && top === 'journal') || (a === 'inventory' && top === 'bag') || (['interact', 'confirm'].includes(a) && top === 'reader')) this.ui.back(); return true }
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
    const dt = clamp((now - this.stamp) / 1000, 0, 0.1) * (this.rate ?? 1) // rate: tests may run the clock faster
    this.clock = { to: now, per: dt ? (now - this.stamp) / dt : 0 } // where this frame ends, and how many ms of key presses a second of the game stands for
    this.stamp = now
    this.tick(dt)
    this.clock = null
    this.perf.frames++
    this.perf.since ??= now
    if (now - this.perf.since > 1000) { this.perf.fps = Math.round(this.perf.frames * 1000 / (now - this.perf.since)); this.perf.frames = 0; this.perf.since = now; this.perf.worst = 0; this.adapt() }
  }
  /**
   * Trades sharpness for speed, one step at a time, and takes it back when there is time to spare. `perf.draw` is time spent issuing
   * drawing; `perf.fps` also sees the browser's own work. A step up that did not hold is not tried again for a while.
   */
  adapt() {
    if (document.hidden || this.fixed) return
    const steps = [1, 0.86, 0.72, 0.6, 0.5]
    this.step ??= 0
    this.calm = this.perf.fps >= 57 && this.perf.draw < 10 ? (this.calm ?? 0) + 1 : 0
    this.slow = this.perf.fps < 50 ? (this.slow ?? 0) + 1 : 0
    const go = n => { this.step = n; this.quality = steps[n]; this.slow = this.calm = 0; this.resize() }
    if (this.slow >= 2 && this.step < steps.length - 1) { if (this.rose && this.time - this.rose < 12) this.wait = Math.min(480, (this.wait ?? 15) * 4); go(this.step + 1) } else if (this.step && this.calm >= (this.wait ?? 15)) { this.rose = this.time; go(this.step - 1) }
  }
  tick(dt) {
    this.update(dt)
    const a = performance.now()
    this.draw(dt)
    const ms = performance.now() - a
    this.perf.draw = this.perf.draw * 0.93 + ms * 0.07
    this.perf.worst = Math.max(this.perf.worst, ms)
    if (ms < 9) this.world.prefetch()
    this.ui.frame()
  }
  update(dt) {
    this.time += dt
    const w = this.world
    if (this.fade !== this.fadeGoal) { this.fade = this.fade < this.fadeGoal ? Math.min(this.fadeGoal, this.fade + dt * 3.4) : Math.max(this.fadeGoal, this.fade - dt * 1.9); if (this.fade === this.fadeGoal && this.fadeThen) { const f = this.fadeThen; this.fadeThen = null; f() } }
    this.audio.update()
    if (this.cinematic) { this.input.sync(); this.updateCinematic(dt); return }
    if (this.dirty) { this.dirty -= dt; if (this.dirty <= 0) { this.dirty = 0; this.save() } }
    const paused = this.ui.modal && this.mode === 'play'
    if (paused) { this.input.sync(); return }
    if (this.mode === 'play') {
      this.stats.seconds += dt
      this.director.update(dt)
      this.ui.dialogue.update(dt)
      if (this.busy) { this.stepT += dt; if (this.stepT > 0.24 && this.stepLines.length) { this.stepT = 0; this.ui.slate.print([this.stepLines.shift()], true) } }
      this.ui.slate.update(dt)
    } else if (this.mode === 'title') this.titleLoop(dt)
    const frozen = this.mode !== 'play' || this.ui.dialogue.active || this.ui.slate.open || this.director.blocking || w.dropping || this.fade > 0.9
    this.acc = Math.min(this.acc + dt, STEP + Math.max(dt, 0.1))
    const pressed = !frozen && this.input.jumping
    if (!frozen && this.input.take('interact')) w.use()
    if (frozen) this.input.clear()
    // Toggled actions let go by themselves: crouching ends with a jump or a ladder, sailing when the feet are back on the ground.
    if (pressed || w.player.mode === 'climb') this.input.release('down')
    if (this.input.toggles.jump && w.player.grounded && !pressed && !w.inGust) this.input.release('jump')
    while (this.acc >= STEP) {
      const i = this.input
      this.acc -= STEP
      const jumpPressed = !frozen && i.play(this.clock ? this.clock.to - this.acc * this.clock.per : Infinity)
      w.step(STEP, frozen ? NO_CTL : { left: i.at('left'), right: i.at('right'), up: i.at('up'), down: w.player.grounded ? i.at('down') : i.raw('down'), jump: i.at('jump'), jumpPressed })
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
    cam.cover = open ? this.ui.slate.height / Math.max(1, this.view.cssH) : 0
    if (!open && this.sent) { this.world.nib.goal = null; this.sent = false }
    const P = this.world.player
    const nearest = () => { let best = null; for (const e of this.world.entities) if (e.type === 'terminal' && e.frame && (!e.ws || e.ws === this.activeWs)) { const f = e.frame; const d = Math.max(f[0] * TILE - P.cx, P.cx - (f[0] + f[2]) * TILE, 0) + Math.abs(P.feet - (f[1] + f[3] / 2) * TILE) * 0.2; if (!best || d < best.d) best = { d, f } } return best?.f }
    const fallback = () => { const f = this.slateFrom?.frame ?? nearest() ?? this.wsInfo().frame; if (f) return { x: f[0] * TILE, y: f[1] * TILE, w: f[2] * TILE, h: f[3] * TILE }; return { x: P.cx - 260, y: P.feet - 170, w: 520, h: 210, maxZoom: 1.1 } }
    cam.frame = this.cameraFrame ?? (this.mode === 'title' ? { x: 24.4 * TILE, y: 6.1 * TILE, w: 25 * TILE, h: 13 * TILE, minZoom: 0.2, maxZoom: 2 } : open ? this.planFocus ?? fallback() : this.zoneFrame())
    cam.rest = this.world.zoneZoom()
    // With the pad under the thumbs the camera may look past the ends of a level, so that nobody walks in under the buttons.
    const room = this.mode === 'play' && !open && this.touchOn ? 190 / this.view.scale / cam.zoom : 0
    const size = this.world.size
    cam.bounds = room ? { x: -room, y: 0, w: size.w + room * 2, h: size.h } : this.world.bounds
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
    g.imageSmoothingQuality = 'low'
    if (this.cinematic) this.drawCinematic(g)
    else {
      // What the slate covers is not painted.
      const cam = this.world.camera
      const free = this.ui.slate.open && cam.cover && cam.coverT > cam.cover * 0.985 ? view.h * (1 - Math.min(cam.cover, cam.coverT)) + 24 : 0
      if (free) { g.save(); g.beginPath(); g.rect(0, 0, view.w, free); g.clip() }
      this.world.draw(g, dt, this.acc / STEP, { reduced: this.settings.reducedMotion, slate: this.ui.slate.open, covered: !!free, scale: view.scale, avoid: this.world.ghosts.length ? this.ui.taken() : [] })
      if (free) g.restore()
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
    const edge = Math.min(c.shots[i - 1]?.join ? 1 : t / 0.7, s.join ? 1 : (s.dur - t) / 0.5, 1) // `join`: goes on into the next shot without a blink
    if (edge < 1) { g.fillStyle = `rgba(5,7,12,${1 - Math.max(0, edge)})`; g.fillRect(0, 0, w, h) }
    const bar = h * 0.115
    g.fillStyle = '#04060a'; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar)
  }
  /** Serialisable snapshot for browser tests. */
  state() {
    const w = this.world
    const d = this.director
    return { time: this.time, held: !!d?.blocking || this.fade > 0, scene: this.cinematic ? 'cinematic' : this.mode, chapter: this.level.id, ...w.summary(), flags: { ...w.flags }, taken: { ...w.taken }, quest: d?.quest ?? null, questText: d?.questText ?? null, hintReady: d?.hints.ready ?? false, keys: this.ui.tutor.id, wear: { coat: w.art.coat, slate: w.art.slate }, mastery: { ...this.profile.mastery }, achievements: [...this.profile.achievements], solved: [...(d?.solved ?? [])], inventory: this.found.map(f => f.id), journal: [...this.profile.journal], lore: [...this.profile.lore], dialogue: this.ui.dialogue.lines ? { who: this.ui.dialogue.lines[this.ui.dialogue.i]?.who, text: this.ui.dialogue.full, i: this.ui.dialogue.i, of: this.ui.dialogue.lines.length } : null, bark: d?.bark?.line.text ?? null, measure: w.ruler ? w.ruler.tiles : null, prompt: w.nearest ? w.promptText : null, slate: { open: this.ui.slate.open, file: this.ui.slate.file, awaiting: this.ui.slate.awaiting?.kind ?? null, busy: this.busy, printing: this.ui.slate.pending.length > 0 }, menu: this.ui.stack.map(s => s.id), camera: { x: Math.round(w.camera.x), y: Math.round(w.camera.y), zoom: Number(w.camera.zoom.toFixed(3)), w: this.view.w, h: this.view.h, free: this.view.h * (1 - w.camera.cover) }, stats: { ...this.stats }, fade: this.fade, fps: this.perf.fps, draw: Number(this.perf.draw.toFixed(2)), activeWs: this.activeWs, level: { w: w.size.w, h: w.size.h } }
  }
}
export { damp }
