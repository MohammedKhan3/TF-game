// Runs the story of a level: triggers, action scripts, dialogue, puzzles, quests and hints. Time comes from update(dt), so it is
// deterministic under window.__game.step().
import { chapters } from '../content/configs/index.js'
import { SYSTEM } from '../content/system.js'
import { TILE } from '../engine/util.js'
import { ENTITIES, test } from './entities.js'
import { Hints } from './hints.js'

const PATIENCE = { keep: 45, remark: 20 } // seconds a line may wait for its turn before nobody would say it any more
const FAR = 20 // tiles. A line that talk cut short is not taken up again further away than this
const TOLD = ['ch5.ottoline.no', 'ch5.ottoline.closes', 'ch6.companion.confess'] // what later remarks lean on, in whatever chapter they are made
const talks = list => arr(list).some(a => a.say !== undefined || a.bark !== undefined)
const arr = x => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x])

/**
 * A name for every action a level is written with, so that a scene that a reload cuts short can go on. The name holds the place of the
 * action and a trace of what it says: after an update of the game an action that has changed is not mistaken for another.
 */
function nameActions(level) {
  const names = new Map()
  const walk = (list, path) => arr(list).forEach((a, i) => {
    if (a === null || (typeof a !== 'object' && typeof a !== 'function')) return
    const at = `${path}/${i}`
    if (!names.has(a)) names.set(a, `${at} ${typeof a === 'function' ? a.name : JSON.stringify(a).slice(0, 48)}`)
    if (a.if !== undefined) { walk(a.then, `${at}/t`); walk(a.else, `${at}/e`) }
    for (const [j, o] of arr(a.choose).entries()) walk(o.do, `${at}/${j}`)
  })
  ;(level.triggers ?? []).forEach((t, i) => walk(t.do, `t:${t.id ?? i}`))
  for (const p of level.puzzles ?? []) walk(p.do, `p:${p.id}`)
  for (const e of level.entities ?? []) walk(e.do, `e:${e.id}`)
  walk(level.restart, 'restart')
  return names
}
const plain = a => { if (typeof a === 'function') return false; if (a && typeof a === 'object') return Object.values(a).every(plain); return true }

export class Director {
  constructor(game, level, world, saved) {
    this.game = game
    this.level = level
    this.world = world
    this.lines = { ...SYSTEM, ...level.dialogue }
    this.fired = new Set(saved?.fired)
    this.solved = new Set(saved?.solved)
    this.begun = new Set(saved?.begun)
    this.quest = saved?.quest ?? null
    this.rotation = saved?.rotation ?? {}
    this.hints = new Hints(this, saved?.hints)
    this.scripts = [] // FIFO of {actions, i, busy}
    this.barks = saved?.barks ?? []
    this.bark = null
    this.names = nameActions(level)
    this.recall(saved?.scripts)
  }
  /** What the running scenes still have to do. The step in hand is done again; an event that has happened is not. */
  remaining() {
    return this.scripts.map(s => [...(s.busy && s.now && s.now.event === undefined ? [s.now] : []), ...s.actions.slice(s.i)].map(a => (this.names.has(a) ? this.names.get(a) : plain(a) ? { a } : null)).filter(Boolean)).filter(l => l.length)
  }
  recall(list) {
    if (!list?.length) return
    const back = new Map([...this.names].map(([a, n]) => [n, a]))
    for (const l of list) { const actions = l.map(q => (typeof q === 'string' ? back.get(q) : q.a)).filter(Boolean); if (actions.length) this.scripts.push({ actions, i: 0, busy: null }) }
  }
  serialize() { return { fired: [...this.fired], solved: [...this.solved], begun: [...this.begun], quest: this.quest, rotation: this.rotation, hints: this.hints.serialize(), scripts: this.remaining(), barks: [...(this.bark?.line.keep && !this.bark.line.over ? [this.bark.line] : []), ...this.barks.filter(l => l.keep)] } }
  get def() { return chapters[this.game.session.id] }

  // --- triggers: {id?, on: 'event' | [events], if?, once? (default true), do: [actions], parallel?}
  emit(name, data = {}) {
    const list = this.level.triggers ?? []
    const spoken = new Set()
    list.forEach((t, i) => {
      if (!arr(t.on).some(o => o === name || (o.endsWith('*') && name.startsWith(o.slice(0, -1))))) return
      const id = t.id ?? `t${i}`
      if (t.once !== false && this.fired.has(id)) return
      if (!test(t.if, this.world)) return
      // Triggers of one group share a voice: only the first that talks is heard, the others wait for a later event.
      if (t.group && talks(t.do)) { if (spoken.has(t.group)) return; spoken.add(t.group) }
      this.fired.add(id)
      this.run(t.do, t.parallel)
    })
    if (/^(inspect|pickup|flag|talk|solved):/.test(name)) this.hints.progress()
    if (name.startsWith('enter:here:')) this.check()
    if (name.startsWith('enter:')) this.game.mastery.check('enter', { id: name.slice(6) })
    this.game.onEvent?.(name, data)
  }
  run(actions, parallel) { const s = { actions: [...arr(actions)], i: 0, busy: null, about: this.about }; if (parallel) { this.side = [...(this.side ?? []), s] } else this.scripts.push(s) }
  get blocking() { return this.scripts.some(s => s.busy?.blocks) }

  update(dt) {
    this.dt = dt
    for (const l of this.barks) l.waited = (l.waited ?? 0) + dt
    this.hints.update(dt)
    this.advance(this.scripts)
    if (this.side?.length) { for (const s of [...this.side]) { const one = [s]; this.advance(one); if (!one.length) this.side.splice(this.side.indexOf(s), 1) } }
    this.updateBarks(dt)
  }
  advance(list) {
    for (let guard = 0; guard < 50 && list.length; guard++) {
      const s = list[0]
      if (s.busy) { if (!s.busy.done(this.dt)) return; s.busy = null }
      if (s.i >= s.actions.length) { list.shift(); continue }
      s.now = s.actions[s.i++]
      const r = this.act(s.now, s)
      if (r) s.busy = r
    }
  }
  /** Performs one action. Returns {done(dt) -> bool, blocks} when it takes time. */
  act(a, script) {
    const { game: G, world: W } = this
    if (typeof a === 'function') { a(G.ctx(), G); return null }
    const timer = (t, blocks = true) => ({ blocks, done: dt => (t -= dt) <= 0 })
    if (a.if !== undefined) { script.actions.splice(script.i, 0, ...arr(test(a.if, W) ? a.then : a.else)); return null }
    if (a.say !== undefined) {
      const lines = this.resolve(a.say)
      if (!lines.length) return null
      // Over an open slate people talk past it: nothing takes the keyboard away from the page.
      if (G.ui.slate.open) { this.speak(a.say, { fresh: true, keep: true, about: script.about }); return null }
      let over = false; G.ui.dialogue.play(lines, () => { over = true })
      return { blocks: true, done: () => over }
    }
    if (a.choose) { if (G.ui.slate.open) G.closeSlate(true); let over = false; G.ui.dialogue.choose(a.choose, o => { over = true; script.actions.splice(script.i, 0, ...arr(o.do)) }); return { blocks: true, done: () => over } }
    if (a.bark !== undefined) { this.speak(a.bark, { ...a, fresh: G.ui.slate.open, about: a.about ?? script.about }); return null }
    if (a.wait !== undefined) return timer(a.wait, a.blocks ?? false)
    // Until everything said over the world has been heard out: a scene goes on with a picture that the words are about.
    if (a.hush !== undefined) { let t = 0; return { blocks: true, done: dt => (t += dt) > 0.1 && ((!this.bark && !this.barks.length) || t > a.hush) } }
    // Something worked: the slate bows out of the way and nothing new is asked for a moment.
    if (a.beat !== undefined) { G.ui.slate.bow(a.beat); return timer(a.beat) }
    if (a.flag !== undefined) { if (typeof a.flag === 'string') W.setFlag(a.flag, a.value ?? true); else for (const [k, v] of Object.entries(a.flag)) W.setFlag(k, v); return null }
    if (a.give !== undefined) { for (const id of arr(a.give)) G.give(id); return null }
    if (a.lore !== undefined) { G.unlockLore(a.lore, a.open !== false); return a.open === false ? null : { blocks: true, done: () => !G.ui.isOpen('reader') } }
    if (a.journal !== undefined) { G.unlockJournal(arr(a.journal)); return null }
    if (a.quest !== undefined) { this.setQuest(a.quest); return null }
    if (a.bypass !== undefined) { this.bypass(a.bypass); return null }
    if (a.begin !== undefined) { this.begin(a.begin); return null }
    if (a.camera !== undefined) { const f = this.frame(a.camera); G.cameraFrame = f; const t = timer(a.time ?? 2, true); return { blocks: true, done: dt => { if (!t.done(dt)) return false; if (!a.hold) G.cameraFrame = null; return true } } }
    if (a.cinematic !== undefined) { this.forget(); let over = false; G.playCinematic(a.cinematic, () => { over = true }); return { blocks: true, done: () => over } }
    if (a.nib !== undefined) { const n = a.nib ?? {}; if (n.mood) W.nib.mood = n.mood; if (n.to !== undefined) W.nib.goal = n.to && { x: n.to[0] * TILE, y: n.to[1] * TILE }; if (n.visible !== undefined) W.nib.visible = n.visible; if (n.flare) W.nib.flare = n.flare; if (n.look !== undefined) W.lookAt = n.look && this.point(n.look); return null }
    if (a.event !== undefined) { this.def.events[a.event](G.session); let over = false; W.reconcile(() => { over = true; this.check() }); return { blocks: false, done: () => over } }
    if (a.walk) { W.byId[a.walk.id].walkTo = a.walk.to * TILE; return null }
    // Goes to a seat on their own feet, then sits: the pose never hangs in the air.
    if (a.sit !== undefined) { const x = a.sit * TILE; let t = 0; W.auto = { x }; return { blocks: true, done: dt => { t += dt; if (W.auto && t < 6) return false; if (W.auto) W.player.x = x - W.player.w / 2; W.auto = null; W.player.vx = 0; if (a.face) W.player.face = a.face; W.art.pose = 'sit'; W.art.poseHold = 0; return true } } }
    if (a.pose !== undefined) { W.art.pose = a.pose; W.art.poseHold = 0; return null }
    if (a.keys) { G.ui.tutor.show(a.keys); return null }
    if (a.card) { G.ui.chapterCard(this.level); return null }
    if (a.place) { W.nib.place(a.place[0] * TILE, a.place[1] * TILE); return null }
    if (a.slate !== undefined) { if (typeof a.slate === 'string' && G.level.slate && !G.slateReady()) return null; if (a.slate) G.openSlate(typeof a.slate === 'string' ? a.slate : undefined, a.from); else G.closeSlate(); return null }
    if (a.sound) { G.audio.play(a.sound); return null }
    if (a.shake) { W.camera.kick(a.shake); return null }
    if (a.toast) { G.ui.toast(a.toast, a.icon); return null }
    if (a.achievement) { G.achieve(a.achievement); return null }
    if (a.checkpoint) { const e = W.byId[a.checkpoint]; W.setCheckpoint(e); return null }
    if (a.teleport) { W.player.place(a.teleport[0] * TILE, a.teleport[1] * TILE); W.nib.place(W.player.cx - 40, W.player.feet - 60); W.camera.snap(W.player); return null }
    if (a.fade) { G.fadeTo(a.fade === 'out' ? 1 : 0); return timer(0.5) }
    if (a.mood) { G.audio.setMood({ ...W.th.music, ...a.mood }); return null }
    if (a.next) { G.startLevel(a.next); return null }
    if (a.complete) { G.completeChapter(a.complete); return null }
    throw new Error(`unknown action ${JSON.stringify(a)}`)
  }
  point(p) { if (Array.isArray(p)) return { x: p[0] * TILE, y: p[1] * TILE }; const e = this.world.byId[p]; if (e) return { x: e.x, y: e.y - 30 }; const s = this.world.sockets.find(q => q.id === p || q.site === p); const b = s.bounds(); return { x: b.x + b.w / 2, y: b.y + b.h / 2 } }
  frame(c) { if (typeof c === 'object' && !Array.isArray(c) && c.x !== undefined) return { x: c.x * TILE, y: c.y * TILE, w: c.w * TILE, h: c.h * TILE, minZoom: c.zoom ?? 0.6, maxZoom: c.zoom ?? 1.4 }; const p = this.point(c.to ?? c); const w = (c.w ?? 18) * TILE; return { x: p.x - w / 2, y: p.y - w * 0.28, w, h: w * 0.56, minZoom: 0.5, maxZoom: 1.6 } }

  // --- lines
  /** id | [ids] | [{who, text, mood}] | [{if, say}] -> playable lines. Ids that hold several variants rotate. */
  resolve(x) {
    if (typeof x === 'string') { const d = this.lines[x]; if (!d) throw new Error(`${this.level.id}: no dialogue "${x}"`); if (TOLD.includes(x) && !(this.game.profile.told ??= []).includes(x)) this.game.profile.told.push(x); return d.rotate ? [this.rotate(x, d.rotate)] : arr(d) }
    const list = arr(x)
    if (list[0] && list[0].say !== undefined) { const m = list.find(o => test(o.if, this.world)); return m ? (this.marks(m), this.resolve(m.say)) : [] }
    return list.flatMap(o => (typeof o === 'string' ? this.resolve(o) : [o]))
  }
  marks(m) { if (m.flag) this.world.setFlag(m.flag); if (m.do) this.run(m.do) }
  /** A variant may have an `if`: it is not said before it can be true. */
  rotate(id, all) { const list = all.filter(l => test(l.if, this.world)); const i = ((this.rotation[id] ?? -1) + 1) % list.length; this.rotation[id] = i; return list[i] }
  talk(id) { this.run([{ say: id }]) }
  /**
   * Ambient lines above the speaker; never blocks.
   *   keep: part of the story. It waits its turn, is always shown long enough to read, and goes on after talk that cuts it short.
   *         Anything else is a remark: talk puts an end to it.
   *   fresh: remarks that were waiting no longer matter, and the current one makes room soon. replace: nothing that waited matters.
   *   while: a flag, '!flag' or test(ctx). lasting: solving a puzzle does not make it untrue. told: flag to set once it has been heard out.
   *   about: 'plan' | 'apply' (an attempt: out of date with the next one) | 'solved' (the word on a success, which comes first).
   * No line outlives its moment: see `stale`, `overtaken`, `finishPuzzle` and the end of a scene, `forget`.
   */
  speak(x, o = {}) {
    if (o.fresh) { this.barks = this.barks.filter(l => l.keep); if (this.bark && !this.bark.line.keep) this.bark.dur = Math.min(this.bark.dur, Math.max(1 + this.bark.line.text.length * 0.035, this.bark.t + 0.2)) }
    if (o.replace) this.forget()
    const p = this.world.player
    const said = this.resolve(x).map(l => ({ ...l, from: o.from, keep: o.keep, about: o.about, while: o.while, lasting: o.lasting, at: [Math.round(p.cx / TILE), Math.round(p.feet / TILE)] }))
    if (o.told && said.length) said.at(-1).told = o.told
    if (o.about === 'solved') { const i = this.barks.findIndex(l => l.about !== 'solved'); this.barks.splice(i < 0 ? this.barks.length : i, 0, ...said) } else this.barks.push(...said)
  }
  /** Is it too late to say this? Asked when a line gets its turn, and again when it could go on after talk. */
  stale(l) {
    if (l.while !== undefined && !test(l.while, this.world)) return true
    if ((l.waited ?? 0) > (l.keep ? PATIENCE.keep : PATIENCE.remark)) return true
    const p = this.world.player
    return l.heard !== undefined && !!l.at && Math.hypot(p.cx / TILE - l.at[0], p.feet / TILE - l.at[1]) > FAR
  }
  /** Drops what waits, but for the lines that `stays` lets through. One that is up may be finished, but does not come back. */
  drop(stays) { this.barks = this.barks.filter(stays); if (this.bark && !stays(this.bark.line)) this.bark.line.over = true }
  /** The scene has changed: nothing said in the one before is taken up again. */
  forget() { this.barks = []; if (this.bark) this.game.ui.bark(null); this.bark = null }
  /** A plan was carried out or replaced: what was said about it is out of date. So is talk about an apply, once there is another. */
  overtaken(applied) {
    this.drop(l => l.about !== 'plan' && !(applied && l.about === 'apply'))
    if (this.bark?.line.about === 'plan') this.bark.dur = Math.min(this.bark.dur, this.bark.t + 0.15)
  }
  updateBarks(dt) {
    const ui = this.game.ui
    const talk = ui.dialogue.active
    if (talk) {
      if (!this.talking) this.drop(l => l.keep || l.hint)
      this.talking = true
      if (this.bark) {
        const { line, t, dur } = this.bark
        ui.bark(null); this.bark = null
        if (!line.over && t < (line.keep ? Math.min(dur, 1.2 + line.text.length * 0.04) : 0.8)) this.barks.unshift({ ...line, heard: t }); else if (line.told) this.world.setFlag(line.told)
      }
      this.world.speaking = ui.dialogue.who
      return
    }
    this.talking = false
    if (!this.bark) while (this.barks.length && this.stale(this.barks[0])) this.barks.shift()
    if (!this.bark && this.barks.length) { const line = this.barks.shift(); const dur = 1.5 + line.text.length * 0.055; const t = line.heard ?? 0; /* cut short by talk: it goes on where it was, with time to find it again */ this.bark = { line, t, n: Math.floor(t * 38), dur: Math.max(dur, t && t + 1.6) }; ui.bark(line); if (line.mood) this.world.nib.mood = line.mood }
    if (this.bark) {
      const b = this.bark
      b.t += dt
      const n = Math.floor(b.t * 38)
      if (n !== b.n && n < b.line.text.length) { b.n = n; if (n % 3 === 0) { this.game.audio.voice(b.line.who, b.line.text[n]); if (b.line.who === 'nib') this.world.nib.talk = 1 } }
      ui.barkProgress(n)
      if (b.t > b.dur) { ui.bark(null); this.bark = null; if (b.line.told) this.world.setFlag(b.line.told) }
    }
    this.world.speaking = this.bark && this.bark.t < this.bark.line.text.length / 38 ? this.bark.line.who : null
  }

  // --- puzzles. Config puzzles (content/configs) supply goal(session); a level may add or replace with goal(ctx).
  puzzles() {
    const own = Object.fromEntries((this.level.puzzles ?? []).map(p => [p.id, p]))
    const base = this.def?.puzzles ?? []
    return [...base.map(p => ({ ...own[p.id], id: p.id, optional: p.optional, begin: p.begin, goal: own[p.id]?.goal ? () => own[p.id].goal(this.game.ctx()) : () => p.goal(this.game.session) })), ...(this.level.puzzles ?? []).filter(p => !base.some(b => b.id === p.id)).map(p => ({ ...p, goal: () => p.goal(this.game.ctx()) }))]
  }
  begin(id) { if (this.begun.has(id)) return; this.begun.add(id); this.puzzles().find(p => p.id === id)?.begin?.(this.game.session); this.check() }
  /** Tests goals after every command and scripted change. Solving never unsolves. */
  check() {
    for (const p of this.puzzles()) {
      if (this.solved.has(p.id) || !test(p.when, this.world) || (p.here && !this.world.byId[p.here]?.on)) continue // `here`: solved from afar, it waits for the player to come and see
      let ok = false
      try { ok = !!p.goal() } catch (e) { console.warn(`goal ${p.id}`, e) }
      if (ok) this.finishPuzzle(p)
    }
  }
  /** The player got past a puzzle some other way: the story moves on just the same. */
  bypass(id) { if (this.solved.has(id)) return; this.finishPuzzle(this.puzzles().find(p => p.id === id)) }
  finishPuzzle(p) {
    this.solved.add(p.id)
    // Whatever was said about the attempt is out of date the moment it works, however important it was. The word on another success is not, if this one was only by the way.
    this.drop(l => l.lasting || (p.optional && (l.about === 'solved' || !l.about) && l.keep))
    this.speak([], { fresh: true })
    // The word on a success comes first; a story line that is already up gets just long enough to be read.
    if (this.bark) this.bark.dur = Math.min(this.bark.dur, Math.max(this.bark.t + 0.25, this.bark.line.keep ? 0.8 + this.bark.line.text.length * 0.03 : 0))
    this.hints.reset()
    this.game.audio.play('ok')
    if (p.room && !(this.game.profile.rooms ??= []).includes(p.room)) this.game.profile.rooms.push(p.room)
    this.world.setFlag(`solved:${p.id}`)
    const about = this.about; this.about = 'solved'; if (p.do) this.run(p.do); this.about = about
    this.emit(`solved:${p.id}`)
    this.game.mastery.check('solved', { id: p.id })
    this.game.save()
  }
  setQuest(id) { if (id === this.quest && this.game.ui.questEl.firstChild) return; const q = id && (this.level.quests?.[id] ?? { text: id }); this.quest = id; this.game.ui.quest(q) }
  get questText() { return this.quest ? this.level.quests?.[this.quest]?.text ?? this.quest : null }

  hint() { return this.hints.ask() }
  /** Called after each command. */
  commandDone(r, met) {
    const name = r.command.trim().split(/\s+/)[1] ?? ''
    if (!r.cancelled) this.hints.command(r, met)
    this.about = r.steps?.length ? 'apply' : r.plan ? 'plan' : undefined
    this.emit(`${r.ok ? 'ok' : 'error'}:${name}`, r)
    this.emit('command', r)
    if (r.steps?.length) this.emit('applied', r)
    this.about = undefined
  }
}
export { ENTITIES }
