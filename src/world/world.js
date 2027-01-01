// The level at run time: geometry, player, companion, sockets and entities, plus the full draw pipeline.
import { Bursts, Weather } from '../engine/particles.js'
import { Camera } from '../engine/camera.js'
import { Lighting } from '../engine/lighting.js'
import { Player, SolidIndex, STEP } from '../engine/physics.js'
import { TILE, alpha, approach, clamp, damp, glow, inside, linear, makeCanvas, mix, overlap, rng, shade } from '../engine/util.js'
import { plateLit } from '../content/configs/geometry.js'
import { theme } from '../content/palettes.js'
import { Backdrop } from './art/sky.js'
import { Caretaker, slateGlow } from './art/caretaker.js'
import { Nib } from './art/nib.js'
import { Labels } from './labels.js'
import { PROPS } from './art/props.js'
import { edgesOf, layFloor, paintLadder, paintOneWay, paintTerrain } from './art/terrain.js'
import { ENTITIES, entityRect, test } from './entities.js'
import { readRing, Socket, union } from './sockets.js'

const CHUNK = 512
const EMPTY = []
const PACED = new Set(['platform', 'belt', 'hazard', 'float']) // slowed by unhurried mode
const px = v => v * TILE
/** Normalises level geometry written in tiles: arrays [x, y, w, h, opts] or objects. */
const box = a => { const o = Array.isArray(a) ? { x: a[0], y: a[1], w: a[2], h: a[3], ...a[4] } : { ...a }; for (const k of ['x', 'y', 'w', 'h']) o[k] = px(o[k] ?? 1); return o }
/** A plate names its lamp and hook: same rule as geometry.js `plateLit`. */
const lampAt = (w, m) => { const s = w.sockets.find(q => q.type === 'reach_lamp' && q.site === m.site); return !!s?.solid && plateLit(m.x / TILE, m.y / TILE, m.hook, s.real.shape.radius) }
const TILE_KEYS = ['x', 'y', 'w', 'h', 'x2', 'y2', 'rise', 'len', 'r', 's', 'sag', 'pipe', 'datum', 'from', 'to']

/** Three or more instances of one block that would each say the same thing are named once, on the first of them: {lead, keys} by socket. */
function groupGhosts(list) {
  const by = new Map()
  for (const s of list) { const a = s.ghost.address; if (!s.def.brief && /\[/.test(a ?? '')) { const k = `${s.ghost.kind} ${a.replace(/\[[^\]]*\]/g, '')}`; by.set(k, [...(by.get(k) ?? []), s]) } }
  const out = new Map()
  for (const group of by.values()) if (group.length > 2) { const keys = group.map(s => /\["?([^"\]]+)"?\]/.exec(s.ghost.address)[1]); group.forEach((s, i) => out.set(s, { lead: !i, keys })) }
  return out
}

export class World {
  /** hooks: {sound, emit, run, talk, openSlate, collect, setCheckpoint, onFall, ctx} supplied by the game. */
  constructor(level, session, hooks, opts = {}) {
    this.level = level
    this.session = session
    this.hooks = hooks
    this.opts = opts
    this.th = theme(level.theme ?? 'outpost')
    this.t = 0
    this.flags = {}
    this.taken = {}
    this.size = { w: px(level.size.w), h: px(level.size.h) }
    this.bounds = { x: 0, y: 0, ...this.size }
    this.camera = new Camera()
    this.camera.bounds = this.bounds
    this.backdrop = new Backdrop(this.th, level.id)
    this.weather = this.th.weather ? new Weather(this.th.weather, level.weather) : null
    this.bursts = new Bursts()
    this.lighting = new Lighting()
    this.art = new Caretaker()
    this.nib = new Nib()
    this.labels = new Labels()
    this.wind = 0
    this.nearest = null
    this.speaking = null
    this.reads = []
    this.queue = null
    this.fade = 0
    this.lookAt = null

    this.solidList = (level.solids ?? []).map(box)
    // Side walls keep the player inside; they are not painted.
    this.solidList.push({ x: -64, y: -2000, w: 64, h: this.size.h + 2600, hidden: true }, { x: this.size.w, y: -2000, w: 64, h: this.size.h + 2600, hidden: true })
    this.oneWays = (level.oneWays ?? []).map(a => ({ ...box(Array.isArray(a) ? [a[0], a[1], a[2], 0.25, a[3]] : { h: 0.25, ...a }), oneWay: true, surface: a.surface ?? (this.th.surface === 'metal' ? 'metal' : 'wood') }))
    this.fixedLadders = (level.ladders ?? []).map(a => box(Array.isArray(a) ? [a[0], a[1], 1, a[2], a[3]] : { w: 1, ...a }))
    this.index = new SolidIndex()
    for (const s of [...this.solidList, ...this.oneWays]) this.index.add(s)
    this.edges = edgesOf(this.solidList.filter(s => !s.hidden))
    for (const e of level.entities ?? []) if (e.floor) this.edges = layFloor(this.edges, box(e), e.floor)
    this.waterZones = (level.waters ?? []).map(box)
    this.windZones = (level.winds ?? []).map(a => ({ ...box(a), vx: a.vx ?? a[4]?.vx ?? 0, vy: a.vy ?? a[4]?.vy ?? 0 })) // sail: only while jump is held (needs: flag)
    this.moss = (level.moss ?? []).flatMap(a => { const b = box(a); const out = []; for (let y = b.y; y < b.y + b.h; y += TILE) for (let x = b.x; x < b.x + b.w; x += TILE) out.push({ x, y, w: TILE, h: b.ledge ? 8 : TILE, k: 0, on: false, surface: 'grass', oneWay: !!b.ledge, grab: !!b.ledge, site: b.site, hook: b.hook }); return out })
    this.jumps = 0
    this.pace = 1
    this.dark = null
    this.decor = (level.decor ?? []).map((d, i) => { const o = Array.isArray(d) ? { type: d[0], x: d[1], y: d[2], ...d[3] } : { ...d }; for (const k of TILE_KEYS) if (typeof o[k] === 'number') o[k] = px(o[k]); o.i = i; if (!PROPS[o.type]) throw new Error(`${level.id}: unknown prop "${o.type}"`); return o })
    // Decor with conditions follows the flags; everything that never changes is baked into the chunks.
    for (const d of this.decor) if (d.when !== undefined || d.until !== undefined || typeof d.lit === 'string' || typeof d.lit === 'function') { d.cond = { when: d.when, until: d.until, lit: d.lit }; d.shown = true }
    const live = d => PROPS[d.type].live || d.cond
    this.liveDecor = this.decor.filter(live)
    this.bakedDecor = this.decor.filter(d => !live(d))
    this.entities = (level.entities ?? []).map(d => {
      const H = ENTITIES[d.type]
      if (!H) throw new Error(`${level.id}: unknown entity type "${d.type}"`)
      const e = { ...d }
      for (const k of ['x', 'y', 'w', 'h']) if (typeof e[k] === 'number') e[k] = px(e[k])
      if (e.path) e.path = e.path.map(p => p.map(px))
      H.init?.(e, this)
      return e
    })
    this.byId = Object.fromEntries(this.entities.map(e => [e.id, e]))
    this.sockets = (level.sockets ?? []).map(d => {
      const o = { ...d }
      for (const k of ['x', 'y', 'x2', 'datum']) if (typeof o[k] === 'number') o[k] = px(o[k])
      if (o.basin) o.basin = box(o.basin)
      return new Socket(o, session.cloud)
    })
    for (const s of this.sockets) s.sync()
    const sp = level.spawn
    this.player = new Player(px(sp.x), px(sp.y))
    this.player.face = sp.face ?? 1
    this.checkpoint = { id: 'spawn', x: px(sp.x), y: px(sp.y) }
    this.nib.place(px(sp.x) - 40, px(sp.y) - 60)
    this.nib.visible = level.nib !== false
    this.trail = this.liveDecor.find(d => d.type === 'footprints')
    this.chunks = new Map()
    this.chunkUse = 0
    this.warm()
  }

  // --- services for entities
  sound(n, o) { this.hooks.sound?.(n, o) }
  emit(n, d) { this.hooks.emit?.(n, d) }
  run(a) { this.hooks.run?.(a) }
  talk(id) { this.hooks.talk?.(id) }
  openSlate(ws, from) { this.hooks.openSlate?.(ws, from) }
  collect(e) { this.hooks.collect?.(e) }
  ctx() { return this.hooks.ctx() }
  /** Conditions of decor and what the Caretaker wears. Checked a few times a second. */
  dress() {
    for (const d of this.decor) { const c = d.cond; if (!c) continue; d.shown = test(c.when, this) && !(c.until !== undefined && test(c.until, this)); if (c.lit !== undefined && typeof c.lit !== 'boolean') d.lit = test(c.lit, this) }
    const w = this.level.wear
    if (w) this.art.wear({ coat: test(w.coat, this), slate: test(w.slate, this) })
  }
  setFlag(n, v = true) { if (this.flags[n] === v) return; this.flags[n] = v; this.emit(`flag:${n}`, { value: v }) }
  setCheckpoint(e) { this.checkpoint = { id: e.id, x: e.x, y: e.y }; this.sound('checkpoint'); this.bursts.motes(e.x - 12, e.y - 44, 24, 30, 14, '#ffd58a'); this.hooks.setCheckpoint?.(e) }
  rngFor(e) { return rng(`${e.type}${e.i ?? e.id}${Math.round(e.x)}`) }

  // --- collision queries
  solids(r) {
    const out = this.index.query(r, [])
    for (const list of this.dynamic) for (const s of list) if (s.x < r.x + r.w + 4 && s.x + s.w > r.x - 4 && s.y < r.y + r.h + 24 && s.y + s.h > r.y - 24) out.push(s)
    return out
  }
  gather(ctl) {
    this.ladders = [...this.fixedLadders, ...this.sockets.flatMap(s => s.ladders)]
    for (const e of this.entities) { const l = ENTITIES[e.type].ladders?.(e, this); if (l) this.ladders.push(...l) }
    this.dynamic = this.sockets.map(s => s.solids)
    for (const e of this.entities) { const l = ENTITIES[e.type].solids?.(e); if (l) this.dynamic.push(l) }
    this.dynamic.push(this.moss.filter(m => m.on))
    this.waters = [...this.waterZones, ...this.sockets.flatMap(s => s.waters)]
    this.gusts = this.windZones.filter(z => test(z.when, this))
    this.winds = this.gusts.filter(z => (z.k ?? 1) > 0.5 && (!z.sail || (ctl?.jump && test(z.needs, this))))
  }

  // --- simulator events
  /** Shows a plan as holograms. Data reads show a ring. */
  showPlan(plan) {
    this.clearPlan()
    const acts = plan.actions.filter(a => a.action !== 'no-op')
    for (const s of this.sockets) {
      const here = []
      for (const a of acts) {
        if (a.mode === 'data' || a.action === 'read') continue
        const b = s.matches(a.type, a.before)
        const n = s.matches(a.type, a.after)
        if (b || n) here.push({ a, b, n })
      }
      if (!here.length) continue
      const gone = here.find(h => h.b && (h.a.action !== 'update'))
      const comes = here.find(h => h.n && (h.a.action !== 'update'))
      const upd = here.find(h => h.a.action === 'update')
      if (upd) s.setGhost('update', s.real?.attrs ?? upd.a.before, upd.a.after)
      else if (gone && comes) s.setGhost('replace', gone.a.before, comes.a.after)
      else if (gone) s.setGhost('delete', gone.a.before, null)
      else s.setGhost('create', null, comes.a.after)
      s.ghost.address = (upd ?? comes ?? gone).a.address
    }
    // Lookups in state are "no-op" data actions; fresh ones are "read". Both ask the world.
    for (const a of plan.actions) if (a.mode === 'data') { const s = this.sockets.find(q => q.matches(a.type, a.after)) ?? this.sockets.find(q => q.site === a.after?.site); const e = this.entities.find(q => q.reads === a.type && (!q.site || Object.values(a.after ?? {}).includes(q.site))); const at = e ? { x: e.x, y: e.y - 40 } : s ? { x: s.def.x, y: s.def.y - 40 } : null; this.reads.push({ at, t: 0, address: a.address }) }
    if (this.ghosts.length) this.sound('plan')
    return this.ghosts.length
  }
  get ghosts() { return this.sockets.filter(s => s.ghost) }
  clearPlan() { for (const s of this.sockets) s.clearGhost(); this.reads = [] }
  /** Rectangle around everything a plan or a set of steps touches. */
  focusOf(list) { const b = list.map(s => s.bounds()); return b.length ? union(b) : null }
  /** Plays apply steps wave by wave. Calls done() after the last one; then the world equals the cloud. */
  playSteps(steps, done) {
    this.clearPlan()
    const waves = new Map()
    for (const st of steps) if (st.action !== 'read' && st.action !== 'no-op') waves.set(st.wave, [...(waves.get(st.wave) ?? []), st])
    const list = [...waves.keys()].sort((a, b) => a - b).map(k => waves.get(k))
    this.queue = { list, wait: 0, done, pending: [] }
    this.advanceQueue()
  }
  advanceQueue() {
    const q = this.queue
    const wave = q.list.shift()
    if (!wave) { this.queue = null; for (const s of this.sockets) s.sync(); q.done?.(); return }
    let max = 0.05
    q.pending = []
    // Objects of one wave start slightly apart: they may run in parallel.
    wave.forEach((st, i) => { const s = this.sockets.find(k => k.matches(st.type, st.attrs)) ?? (st.action === 'delete' ? this.sockets.find(k => k.real?.attrs.id === st.id) : null); if (s) q.pending.push({ at: this.t + Math.min(i, 8) * 0.12, s, st }) })
    for (const p of q.pending) max = Math.max(max, p.at - this.t + 0.8)
    q.until = this.t + max
  }
  updateQueue() {
    const q = this.queue
    if (!q) return
    q.pending = q.pending.filter(p => {
      if (this.t < p.at) return true
      // A site that is emptied and refilled in the same apply: the old object leaves first.
      if (p.st.action === 'create' && p.s.anim) return true
      if (p.st.action === 'delete' && !p.s.real) return false
      if (p.st.action === 'delete' && p.st.id && p.s.real.attrs.id && p.s.real.attrs.id !== p.st.id) return false
      const dur = p.s.animate(p.st.action === 'delete' ? 'delete' : p.st.action === 'update' ? 'update' : 'create', p.st.attrs, this)
      q.until = Math.max(q.until, this.t + dur + 0.05)
      this.emit(`${p.st.action}:${p.s.type}@${p.s.site}`, { step: p.st })
      return false
    })
    if (!q.pending.length && this.t >= q.until) this.advanceQueue()
  }
  /** Animates whatever changed in the cloud without an apply (drift, scripted events). */
  reconcile(done) {
    const steps = []
    for (const s of this.sockets) { const o = s.find(); const a = s.real?.attrs; if (o && !a) steps.push({ action: 'create', type: s.type, attrs: { ...o.attrs }, wave: 0 }); else if (!o && a) steps.push({ action: 'delete', type: s.type, attrs: a, id: a.id, wave: 0 }); else if (o && JSON.stringify(a) !== JSON.stringify(o.attrs)) steps.push({ action: 'update', type: s.type, attrs: { ...o.attrs }, wave: 0 }) }
    this.playSteps(steps, done)
  }
  /** Ends all animation at once (tests, skipping, loading). */
  settle() { while (this.queue) { this.queue.pending = []; const d = this.queue.done; this.queue = null; for (const s of this.sockets) s.sync(); d?.() } for (const s of this.sockets) s.sync() }

  /** Vents breathe: `gust` {on, off} in seconds. Unhurried mode keeps them blowing. */
  breathe(dt) {
    for (const z of this.windZones) {
      if (!z.gust) continue
      const on = this.pace < 1 || this.t % (z.gust.on + z.gust.off) < z.gust.on
      if (on && !z.on && overlap(this.player, { x: z.x - 200, y: z.y - 60, w: z.w + 400, h: z.h + 120 })) this.sound('gust')
      z.on = on
      z.k = approach(z.k ?? 0, on ? 1 : 0, dt * 2.6)
    }
  }
  /** Is a gust with a sail under the player (for the key hint)? */
  get inGust() { return (this.gusts ?? []).some(z => z.sail && overlap(this.player, z) && test(z.needs, this)) }

  // --- update
  step(dt, ctl) {
    this.t += dt
    this.breathe(dt)
    this.updateQueue()
    for (const s of this.sockets) s.update(dt, this)
    this.lampLight()
    for (const e of this.entities) if (!ENTITIES[e.type].hidden?.(e, this)) ENTITIES[e.type].update?.(e, PACED.has(e.type) || ENTITIES[e.type].paced ? dt * this.pace : dt, this)
    this.gather(ctl)
    const p = this.player
    const sail = this.winds.some(z => z.sail && overlap(p, z))
    if (sail && !p.sailing) this.sound('cloth')
    p.sailing = sail
    p.crouchT = p.crouching ? (p.crouchT ?? 0) + dt : 0
    if (this.auto) { const d = this.auto.x - p.cx; if (Math.abs(d) < 4 && p.grounded) { p.x = this.auto.x - p.w / 2; p.vx = 0; this.auto = null; ctl = { ...ctl, left: false, right: false } } else ctl = { ...ctl, left: d < 0, right: d > 0 } }
    p.update(dt, ctl, this)
    for (const ev of p.events) {
      if (ev.type === 'jump') { this.jumps++; this.sound('jump'); this.bursts.dust(p.cx, p.feet, 4, this.dustColor()) }
      if (ev.type === 'land') { this.sound('land', ev); this.bursts.dust(p.cx, p.feet, ev.v > 420 ? 12 : 5, this.dustColor(), ev.v > 420 ? 1.6 : 1); if (ev.v > 620) this.camera.kick(0.22) }
      if (ev.type === 'bounce') { this.sound('bounce'); this.bursts.motes(p.cx - 26, p.feet - 6, 52, 8, 16, '#c8f0cf', 2.4); const e = this.entities.find(q => q.solid === ev.solid); if (e) ENTITIES[e.type].bounced?.(e, this) }
      if (ev.type === 'splash') { this.sound('splash'); this.bursts.splash(p.cx, p.feet - 20, ev.big ? 26 : 12) }
      if (ev.type === 'grab') this.sound('interact')
    }
    if (this.trail && p.grounded && Math.abs(p.feet - this.trail.y) < 4 && p.cx < this.trail.x2 + TILE && p.cx > (this.flags.trail ?? 0)) this.flags.trail = Math.round(p.cx)
    const w = this.winds.find(z => overlap(p, z))
    this.wind = damp(this.wind, (this.th.indoor ? 0 : Math.sin(this.t * 0.4) * 0.5 - 0.6) + (w ? w.vx / 300 : 0), 2, dt)
    const foot = this.art.update(dt, p, this.wind)
    if (foot) { this.hooks.step?.(foot === 'rung' ? 'wood' : p.ground?.surface ?? this.th.surface, p.crouching); if (foot === 'step' && ['ash', 'snow', 'grass'].includes(p.ground?.surface ?? this.th.surface)) this.bursts.dust(p.cx - p.face * 4, p.feet, 1, this.dustColor(), 0.6) }
    this.nib.aside = this.nearest?.type === 'npc' ? Math.sign(this.nearest.x - p.cx) || 1 : null
    this.nib.update(dt, p, this.lookAt ?? (this.nearest ? { x: this.nearest.x, y: this.nearest.y - 24 } : null))
    this.bursts.update(dt)
    if (this.weather) this.weather.update(dt)
    for (const r of this.reads) r.t += dt
    if (this.lookFor > 0 && (this.lookFor -= dt) <= 0) this.lookAt = null
    if (!this.dropping && p.y > this.size.h + 90) this.fall('fell')
    if (!(this.tick = ((this.tick ?? 0) + 1) % 8)) { this.scanNearest(); this.dress() }
  }
  /** Small rooms may bring the camera closer. */
  zoneZoom() { const p = this.player; const z = this.entities.find(e => e.type === 'zone' && e.zoom && p.cx >= e.x && p.cx <= e.x + e.w && p.feet > e.y && p.feet <= e.y + e.h); return z?.zoom ?? 1 }
  /** Darkness of the innermost zone that names one, else of the level. */
  zoneDark() { let d = this.th.darkness * (this.level.darkness ?? 1); for (const e of this.entities) if (e.type === 'zone' && e.on && e.darkness !== undefined) d = e.darkness; return d }
  /** Distance to the next edge, gap or wall in the facing direction, in tiles. */
  measure() {
    const p = this.player
    const f = p.face
    const hit = (x, y) => this.solids({ x: x - 1, y: y - 1, w: 2, h: 2 }).find(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)
    const y = p.feet
    let edge = null
    const far = this.level.sight?.(this) ?? 30 // tiles Nib can see along: fewer in fog
    for (let d = 0; d < far * TILE; d += 4) {
      const x = p.cx + f * d
      const wall = hit(x, y - 20)
      if (wall && !wall.oneWay) { if (edge !== null) return { x0: edge, x1: f > 0 ? wall.x : wall.x + wall.w, y0: y, y1: y, tiles: Math.abs((f > 0 ? wall.x : wall.x + wall.w) - edge) / TILE }; if (wall.hidden) return null; const wx = f > 0 ? wall.x : wall.x + wall.w; return { x0: wx, x1: wx, y0: y, y1: wall.y, tiles: (y - wall.y) / TILE } }
      const floor = hit(x, y + 6)
      if (!floor && edge === null) edge = x
      else if (floor && edge !== null) {
        const side = s => (f > 0 ? s.x : s.x + s.w)
        // Back to the exact edge we left
        const from = hit(edge - f * 6, y + 6)
        const a = from ? (f > 0 ? from.x + from.w : from.x) : edge
        return { x0: a, x1: side(floor), y0: y, y1: y, tiles: Math.abs(side(floor) - a) / TILE }
      }
    }
    return edge === null ? null : { x0: edge, x1: edge + f * 4 * TILE, y0: y, y1: y, tiles: null }
  }
  drawMeasure(g, m) {
    const up = m.x0 === m.x1
    const n = Math.floor((up ? m.y0 - m.y1 : Math.abs(m.x1 - m.x0)) / TILE + 0.01)
    const s = Math.sign(m.x1 - m.x0)
    const oy = up ? 0 : -14
    g.save(); g.strokeStyle = '#fff3d6'; g.fillStyle = '#fff3d6'; g.lineWidth = 1.6; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(m.x0, m.y0 + oy); g.lineTo(m.x1, m.y1 + oy); g.stroke(); g.setLineDash([])
    for (let i = 0; i <= n; i++) { const long = i % 5 === 0 ? 7 : 4; g.beginPath(); if (up) { g.moveTo(m.x0 - long, m.y0 - i * TILE); g.lineTo(m.x0 + long, m.y0 - i * TILE) } else { g.moveTo(m.x0 + s * i * TILE, m.y0 + oy - long); g.lineTo(m.x0 + s * i * TILE, m.y0 + oy + long) } g.stroke() }
    g.font = '600 15px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 6
    g.fillText(m.tiles === null ? 'far' : String(Math.round(m.tiles * 2) / 2), (m.x0 + m.x1) / 2 + (up ? -20 : 0), (m.y0 + m.y1) / 2 + (up ? 4 : -28)); g.restore()
  }
  dustColor() { return this.th.ground.top }
  fall(why) { if (this.dropping) return; this.dropping = true; this.sound('fall'); this.hooks.onFall?.(why) }
  respawn() { const c = this.checkpoint; this.player.place(c.x, c.y); this.nib.place(c.x - 40, c.y - 60); this.camera.snap(this.player); this.dropping = false }
  scanNearest() {
    let best = null
    let bd = 1e9
    const p = this.player
    const r = { x: p.x - 14, y: p.y - 6, w: p.w + 28, h: p.h + 12 }
    for (const e of [...this.entities, ...this.useableSockets()]) {
      const H = e.socket ? null : ENTITIES[e.type]
      if (H && (H.area || H.hidden?.(e, this) || !H.prompt || !test(e.when, this))) continue
      if (!overlap(r, H ? entityRect(e) : e.rect)) continue
      const text = H ? H.prompt(e, this) : e.text
      if (!text) continue
      const d = Math.abs(e.x - p.cx)
      if (d < bd) { bd = d; best = e; this.promptText = text }
    }
    this.nearest = best
  }
  /** Lifts can be called from any landing beside them. */
  useableSockets() { return this.sockets.filter(s => s.type === 'reach_lift' && s.real && !s.anim && this.player.ground !== s.real.geo.deck && !s.real.e.moving && Math.abs(s.real.geo.deck.y - this.player.feet) > 20).map(s => ({ socket: s, x: s.def.x, y: s.def.y, text: 'Call the lift', rect: { x: s.def.x - px(3), y: s.def.y - s.real.geo.travel - 60, w: px(6), h: s.real.geo.travel + 80 } })) }
  use() {
    const e = this.nearest
    if (!e) return false
    if (e.socket) { e.socket.S.use(e.socket.real.e); this.sound('thud'); return true }
    this.art.pose = 'interact'; this.art.poseHold = 0.35
    this.sound('interact')
    ENTITIES[e.type].use(e, this)
    return true
  }
  /** Moss answers to lamp light: tiles whose centre is within the radius become solid. */
  lampLight() {
    if (!this.moss.length) return
    const lamps = this.sockets.filter(s => s.type === 'reach_lamp' && s.real && !(s.anim?.kind === 'delete' && s.anim.t > 0.2) && !(s.anim?.kind === 'create' && s.anim.t < s.anim.solidAt)).map(s => s.real.geo.ring)
    for (const m of this.moss) { m.on = m.site ? lampAt(this, m) : lamps.some(l => Math.hypot(m.x + 16 - l.x, m.y + 16 - l.y) <= l.r + 1); m.k = damp(m.k, m.on ? 1 : 0, 6, STEP) }
  }

  // --- static chunks: walls and decor behind, terrain in front of them
  /** Past the last column of a level (only a touch screen looks there) it is simply dark. */
  drawEnds(g, view) {
    for (const [edge, dir] of [[0, -1], [this.size.w, 1]]) {
      if (dir < 0 ? view.x >= 0 : view.x + view.w <= this.size.w) continue
      g.fillStyle = linear(g, edge, 0, edge + dir * TILE * 3, 0, [[0, 'rgba(5,7,12,0)'], [1, 'rgba(5,7,12,.92)']])
      g.fillRect(dir < 0 ? view.x - 4 : edge, view.y - 4, dir < 0 ? edge - view.x + 4 : view.x + view.w - edge + 4, view.h + 8)
    }
  }
  /**
   * High contrast: the sky and the far scenery go flat under one colour, and what can be stood on gets a hard outline.
   * Rooms, walls and props are left as they are: they carry the signs, numbers and clues.
   */
  setFlat(on) { const flat = on ? (this.th.day ? 'rgba(236,240,244,.72)' : 'rgba(7,10,16,.76)') : null; if (flat !== (this.flat ?? null)) { this.flat = flat; this.chunks.clear() } }
  resize(vw, vh, scale) { this.camera.w = vw; this.camera.h = vh; if (this.scale !== scale) { this.scale = scale /* chunks of another sharpness are repainted one a frame: see drawChunks */ } this.backdrop.build(vw, vh, scale) }
  chunk(cx, cy, again = false) {
    const key = `${cx},${cy}`
    let c = this.chunks.get(key)
    const k = Math.min(this.scale ?? 1, 2)
    if (!c || again) {
      const area = { x: cx * CHUNK, y: cy * CHUNK, w: CHUNK, h: CHUNK }
      const wide = { x: area.x - 24, y: area.y - 40, w: CHUNK + 48, h: CHUNK + 80 }
      const props = this.bakedDecor.filter(d => overlap(wide, this.propBox(d)))
      const any = props.length || this.solidList.some(s => !s.hidden && overlap(wide, s)) || this.oneWays.some(s => overlap(wide, { ...s, h: 26 })) || this.ladders.some(s => overlap(wide, s))
      c = { empty: !any, k }
      if (any) {
        c.c = makeCanvas((CHUNK + 1) * k, (CHUNK + 1) * k)
        const g = c.c.getContext('2d')
        g.scale(k, k); g.translate(-area.x, -area.y)
        const paint = d => { g.save(); PROPS[d.type].draw(g, d, this.th, 0, this.rngFor(d)); g.restore() }
        const z = d => d.z ?? PROPS[d.type].z ?? 0
        props.sort((a, b) => z(a) - z(b))
        props.filter(d => z(d) < 5).forEach(paint)
        paintTerrain(g, area, this.solidList, this.edges, this.th)
        for (const s of this.oneWays) if (overlap(wide, { ...s, h: 26 })) paintOneWay(g, s, this.th)
        // ... and everything that carries a foot gets a hard line along its top, thinner ones down its sides.
        if (this.flat) { g.fillStyle = this.th.day ? '#111820' : '#fff3d6'; for (const e of this.edges) { if (e.side === 'top') g.fillRect(e.x0, e.y, e.x1 - e.x0, 3); else if (e.side === 'left' || e.side === 'right') g.fillRect(e.x - (e.side === 'right' ? 2 : 0), e.y0, 2, e.y1 - e.y0) }; for (const s of this.oneWays) g.fillRect(s.x, s.y, s.w, 2) }
        for (const l of this.fixedLadders) if (overlap(wide, l)) paintLadder(g, l, this.th)
        props.filter(d => z(d) >= 5).forEach(paint)
      }
      this.chunks.set(key, c)
    }
    c.used = this.chunkUse
    return c
  }
  /** At normal zoom chunks are copied to whole screen pixels, unscaled. */
  drawChunks(g, view, cam) {
    const k = Math.min(this.scale, 2)
    const flat = Math.abs(cam.zoom - 1) < 0.002 && k === this.scale
    if (flat) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0) }
    let budget = 1
    for (const [cx, cy] of this.visible(view)) {
      let q = this.chunk(cx, cy)
      if (!q.empty && q.k !== k && budget-- > 0) q = this.chunk(cx, cy, true)
      const { c, empty } = q
      if (empty) continue
      if (flat && q.k !== k) g.drawImage(c, Math.round((cx * CHUNK - cam.x) * k), Math.round((cy * CHUNK - cam.y) * k), (CHUNK + 1) * k, (CHUNK + 1) * k); else if (flat) g.drawImage(c, Math.round((cx * CHUNK - cam.x) * k), Math.round((cy * CHUNK - cam.y) * k)); else g.drawImage(c, cx * CHUNK, cy * CHUNK, CHUNK + 1, CHUNK + 1)
    }
    if (flat) g.restore()
  }
  propBox(d) {
    const P = PROPS[d.type]
    if (P.box) return { x: d.x - 40, y: d.y - (d.h ?? 80) - 40, w: d.w + 80, h: (d.h ?? 80) * 2 + 80 }
    if (P.span) return { x: Math.min(d.x, d.x2) - 30, y: Math.min(d.y, d.y2 ?? d.y) - 30 - (P.above ?? 0), w: Math.abs(d.x2 - d.x) + 60, h: Math.abs((d.y2 ?? d.y) - d.y) + 90 + (P.above ?? 0) }
    const w = Math.max(P.w, d.w ?? 0, (d.s ?? 0) * 3)
    const h = Math.max(P.h, d.h ?? 0, (d.s ?? 0) * 4)
    return { x: d.x - w / 2 - 20, y: d.y - h - 20, w: w + (d.type === 'fence' ? w : 0) + 40, h: h + 40 + (P.below ?? 0) }
  }
  /** Paints the chunks around the start so that the first frames do not stutter. */
  warm() { this.warmQueue = null }
  visible(view, pad = 0) { const out = []; for (let cy = Math.floor((view.y - pad) / CHUNK); cy <= Math.floor((view.y + view.h + pad) / CHUNK); cy++) for (let cx = Math.floor((view.x - pad) / CHUNK); cx <= Math.floor((view.x + view.w + pad) / CHUNK); cx++) out.push([cx, cy]); return out }

  // --- draw. g is in view units (960 x 540 and up); ui: {dim, reduced}
  draw(g, dt, a, ui = {}) {
    const cam = this.camera
    const { th, t } = this
    const p = this.player
    // Whole screen pixels only: still edges stay still, and cached layers can be copied unscaled.
    const snap = v => Math.round(v * cam.zoom * this.scale) / (cam.zoom * this.scale)
    cam.x = snap(cam.x); cam.y = snap(cam.y)
    const view = cam.view
    this.chunkUse++
    if (!this.level.behind?.covers?.(view, this)) this.backdrop.draw(g, cam, dt, this.bounds)
    if (this.weather) this.outdoors(g, cam, () => this.weather.draw(g, cam, false))
    if (this.flat) { g.fillStyle = this.flat; g.fillRect(0, 0, view.w * cam.zoom, view.h * cam.zoom) }
    g.save()
    g.scale(cam.zoom, cam.zoom)
    g.translate(-cam.x, -cam.y)
    const near = (b, m = 120) => b.x < view.x + view.w + m && b.x + b.w > view.x - m && b.y < view.y + view.h + m && b.y + b.h > view.y - m
    this.level.behind?.(g, view, this) // the far walls of an interior (art/mural.js)
    this.drawEnds(g, view)
    // Water and basins sit behind the terrain so that shores overlap them.
    for (const s of this.sockets) if (s.type === 'reach_cistern' && near(s.bounds(), 300)) s.draw(g, th, t, this)
    this.drawChunks(g, view, cam)
    for (const z of this.waterZones) if (near(z)) this.drawWater(g, z)
    for (const z of this.gusts ?? this.winds) if (near(z)) this.drawWind(g, z)
    for (const d of this.liveDecor) if (d.shown !== false && near(this.propBox(d), 60)) { g.save(); PROPS[d.type].draw(g, d, th, t, this.rngFor(d), this); g.restore() }
    this.drawMoss(g, near)
    for (const s of this.sockets) if (s.type !== 'reach_cistern' && near(s.bounds(), 300)) { g.save(); s.draw(g, th, t, this); g.restore() }
    for (const e of this.entities) { const H = ENTITIES[e.type]; if (H.draw && !H.hidden?.(e, this) && (e.path || near({ x: e.x - 200, y: e.y - 200, w: 400 + (e.w ?? 0), h: 400 }))) { g.save(); H.draw(g, e, this); g.restore() } }
    // Contact shadow, player, companion
    const x = p.px + (p.x - p.px) * a + p.w / 2
    const y = p.py + (p.y - p.py) * a + p.h
    const dy = p.stepOffset
    if (p.grounded) { g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x, y + 1.2, 13, 2.6, 0, 0, 7); g.fill() }
    if (this.art.poseHold > 0) { this.art.poseHold -= dt; if (this.art.poseHold <= 0 && this.art.pose === 'interact') this.art.pose = ui.slate ? 'slate' : null }
    // A ring of light behind the player, so that they are never lost against a busy wall.
    if (this.flat && !this.hidePlayer) { g.strokeStyle = this.th.day ? '#111820' : '#fff3d6'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y + dy - 23, 19, 30, 0, 0, 7); g.stroke() }
    if (!this.hidePlayer) this.art.draw(g, x, y + dy, p, th)
    this.nib.draw(g)
    this.bursts.draw(g, false)
    g.restore()

    this.lighting.begin()
    this.lighting.t = t
    const L = this.lighting
    for (const d of this.decor) { if (d.shown === false) continue; const l = PROPS[d.type].light?.(d, th); if (l) L.add(l) }
    for (const s of this.sockets) s.lights(L, this)
    for (const e of this.entities) { const H = ENTITIES[e.type]; if (H.hidden?.(e, this)) continue; const l = H.light?.(e, this); if (l) L.add(l); if (H.lights) for (const q of H.lights(e, this)) L.add(q) }
    if (this.nib.visible) L.add(this.nib.light())
    L.add({ x, y: y - 24, r: 120, color: '#9fb4d0', power: 0.42, glow: 0 })
    for (const l of this.shelves) if (l.k > 0.05) L.add({ x: l.x + l.w / 2, y: l.y + 8, r: 54 + l.w * 0.4, color: '#e6c98a', power: 0.42 * l.k, glow: 0.35 })
    this.dark = damp(this.dark ?? this.zoneDark(), this.zoneDark(), 1.6, dt)
    L.draw(g, cam, this.dark, th.dark, this.scale)

    // Emissive pass: holograms, sparks, slate
    g.save()
    g.scale(cam.zoom, cam.zoom)
    g.translate(-cam.x, -cam.y)
    this.labels.begin(cam, ui.scale)
    const faint = this.stale ? 0.4 : 1
    // While a plan is read aloud, only what is in the picture is labelled.
    const shown = this.sockets.filter(s => s.ghost && near(s.bounds(), this.reading ? -30 : 200))
    const groups = groupGhosts(shown)
    for (const s of shown) { g.globalAlpha = faint; s.drawGhost(g, th, t, this.labels, !ui.reduced, faint, groups.get(s)); g.globalAlpha = 1 }
    for (const d of this.liveDecor) if (PROPS[d.type].glint && d.shown !== false && near(this.propBox(d), 60)) { g.save(); PROPS[d.type].glint(g, d, th, t, this); g.restore() }
    for (const s of this.sockets) if (s.ghost && s.type === 'reach_lamp') this.drawReach(g, s, cam.zoom, this.labels)
    for (const r of this.reads) readRing(g, r.at?.x ?? this.nib.x, r.at?.y ?? this.nib.y, r.t, !ui.reduced)
    this.bursts.draw(g, true)
    if (this.ruler) this.drawMeasure(g, this.ruler)
    if (ui.slate) { g.save(); g.globalCompositeOperation = 'lighter'; slateGlow(g, x + p.face * 13, y - 26, 1); g.restore() }
    g.restore()
    if (this.weather) this.outdoors(g, cam, () => this.weather.draw(g, cam, true))
    if (!ui.covered) this.backdrop.front(g, cam, this.bounds)
    this.write(g, dt, ui)
    if (this.chunks.size > 60) for (const [k, c] of this.chunks) if (this.chunkUse - c.used > 600) this.chunks.delete(k)
  }
  /** Spends spare time painting chunks that will be needed soon. */
  prefetch() { for (const [cx, cy] of this.visible(this.camera.view, 420)) if (!this.chunks.has(`${cx},${cy}`)) { this.chunk(cx, cy); return true } return false }
  drawWater(g, z) {
    const t = this.t
    g.fillStyle = linear(g, 0, z.y, 0, z.y + z.h, [alpha('#6fd6cf', 0.5), alpha('#1b5f74', 0.74), alpha('#0b2a3c', 0.9)]); g.fillRect(z.x, z.y, z.w, z.h)
    g.strokeStyle = alpha('#d8fff8', 0.75); g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x <= z.w; x += 6) g[x ? 'lineTo' : 'moveTo'](z.x + x, z.y + Math.sin(x * 0.06 + t * 2) * 1.3 + Math.sin(x * 0.027 - t * 1.2)); g.stroke()
  }
  drawWind(g, z) {
    const blow = z.k ?? 1
    if (z.sail && this.t - (z.last ?? 0) > 0.06 && blow > 0.4) { z.last = this.t; this.bursts.add({ kind: 'puff', x: z.x + Math.random() * z.w, y: z.y + z.h, vx: (Math.random() - 0.5) * 24, vy: -260 - Math.random() * 130, drag: 0.7, g: 0, life: 1.1, size: 2 + Math.random() * 2.4, color: this.th.pale }) }
    g.save(); g.beginPath(); g.rect(z.x, z.y, z.w, z.h); g.clip(); g.strokeStyle = alpha(this.th.pale, 0.05 + 0.24 * blow); g.lineWidth = 1.4
    const up = Math.abs(z.vy) > Math.abs(z.vx)
    for (let i = 0; i < 9; i++) { const len = 26 + (i * 17) % 34; const sp = 150 + (i * 37) % 90; if (up) { const yy = z.y + z.h - ((this.t * sp + i * 97) % (z.h + len)); const xx = z.x + ((i + 0.5) / 9) * z.w; g.beginPath(); g.moveTo(xx, yy + len); g.quadraticCurveTo(xx + 5 * Math.sin(this.t * 2 + i), yy + len / 2, xx, yy); g.stroke() } else { const xx = z.x + ((this.t * sp * Math.sign(z.vx) + i * 97) % (z.w + len) + z.w + len) % (z.w + len) - len; const yy = z.y + ((i + 0.5) / 9) * z.h; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + len, yy); g.stroke() } }
    g.restore()
  }
  /** Moss tiles side by side, seen as one ledge. Rebuilt when a tile changes. */
  get shelves() {
    const key = this.moss.map(m => (m.on ? 1 : 0)).join('')
    if (key !== this.shelfKey) {
      this.shelfKey = key
      this.shelfList = []
      for (const m of [...this.moss].sort((a, b) => a.y - b.y || a.x - b.x)) { const l = this.shelfList.at(-1); if (l && l.y === m.y && l.x + l.w === m.x && l.tiles[0].on === m.on) { l.w += m.w; l.tiles.push(m) } else this.shelfList.push({ x: m.x, y: m.y, w: m.w, h: 24, tiles: [m], get k() { return this.tiles[0].k } }) }
    }
    return this.shelfList
  }
  /** Shelf moss: a sagging grey curtain in the dark; in lamp light it draws itself up into a firm ledge with a warm edge. */
  drawMoss(g, near) {
    const { th, t } = this
    for (const l of this.shelves) {
      if (!near(l)) continue
      if (this.level.shelf) { this.level.shelf(g, l, this); continue } // what the light hardens here is not moss
      const { x, y, w, k } = l
      const r = rng(x * 7 + y)
      const soft = 1 - k
      const body = mix(mix(th.ground.top, th.ground.base, 0.55), '#8b8f5e', k * 0.85)
      const sag = i => soft * Math.sin(i * Math.PI) * 7
      g.globalAlpha = 0.62 + 0.38 * k
      // Hanging strands, longer when limp
      g.lineCap = 'round'
      for (let i = 0; i < w / 5; i++) { const u = (i + r()) / (w / 5); const px = x + u * w; const len = r.range(8, 20) + soft * r.range(4, 16); g.strokeStyle = mix(body, th.ground.deep, r.range(0.25, 0.65)); g.lineWidth = r.range(1.2, 2.6); g.beginPath(); g.moveTo(px, y + 5 + sag(u)); g.quadraticCurveTo(px + Math.sin(t * 0.9 + i) * 1.5, y + 8 + len * 0.6, px + Math.sin(t * 0.9 + i * 1.7) * (2 + soft * 2), y + 6 + len + sag(u)); g.stroke() }
      // Cushion
      g.fillStyle = linear(g, 0, y, 0, y + 16, [mix(body, '#f0dca0', 0.3 * k), shade(body, -0.5)])
      g.beginPath(); g.moveTo(x - 2 * k, y + 2)
      const n = Math.round(w / 8)
      for (let i = 0; i <= n; i++) { const u = i / n; g.lineTo(x + u * w, y + sag(u) + soft * (i % 2) * 2) }
      g.lineTo(x + w + 2 * k, y + 2)
      for (let i = n; i >= 0; i--) { const u = i / n; g.quadraticCurveTo(x + (u + 0.5 / n) * w, y + 15 + sag(u) + r() * 4, x + u * w, y + 11 + sag(u)) }
      g.closePath(); g.fill()
      for (let i = 0; i < w / 7; i++) { const u = r(); const px = x + u * w; const h = r.range(2, 6) * (0.4 + k); g.strokeStyle = alpha(mix(body, '#f3e3c2', 0.35 + 0.3 * k), 0.55 + 0.4 * k); g.lineWidth = 1.1; g.beginPath(); g.moveTo(px, y + 1 + sag(u)); g.lineTo(px + Math.sin(t * 1.6 + px) * 1.3, y - h + sag(u)); g.stroke() }
      if (k > 0.04) { g.globalAlpha = k; g.fillStyle = alpha('#ffe2a0', 0.95); g.fillRect(x, y - 0.4, w, 1.8); for (let i = 0; i < w / 16; i++) { const px = x + 6 + r() * (w - 12); g.fillStyle = alpha('#fff0c4', 0.5 + 0.5 * Math.sin(t * 2 + px)); g.beginPath(); g.arc(px, y + 6 + r() * 6, 1.1, 0, 7); g.fill() } }
      g.globalAlpha = 1
    }
  }
  /** Gives every label a place and draws it, above everything else in the world. */
  write(g, dt, ui) {
    const { labels, camera: cam } = this
    if (!labels.list.length) { labels.layout(dt, { w: cam.w, free: cam.h }); return }
    const at = (b, k) => { const [x, y] = labels.view(b.x, b.y); return { x, y, w: b.w * cam.zoom, h: b.h * cam.zoom, k } }
    const soft = []
    for (const s of this.sockets) {
      if (s.ghost) for (const b of [s.ghost.before, s.ghost.after]) { if (b) { soft.push(at(b.geo.box, 0.07)); if (b.geo.ticks) soft.push(at({ x: b.geo.ticks.x, y: b.geo.ticks.y + 38, w: b.geo.ticks.w, h: 28 }, 0.02)) } }
      else if (s.real) soft.push(at(s.real.geo.box, 0.006))
    }
    const p = this.player
    soft.push(at({ x: p.x - 8, y: p.y - 6, w: p.w + 16, h: p.h + 8 }, 0.02), at({ x: this.nib.x - 16, y: this.nib.y - 18, w: 32, h: 34 }, 0.02))
    const cards = []
    for (const e of this.entities) { const c = !ENTITIES[e.type].hidden?.(e, this) && ENTITIES[e.type].card?.(e, this); if (c) cards.push(at(c)); else if (e.type === 'npc') soft.push(at({ x: e.x - 20, y: e.y - 60, w: 40, h: 62 }, 0.02)) }
    labels.layout(dt, { w: cam.w, free: cam.h * (1 - Math.min(cam.cover, cam.coverT)), avoid: [...(ui.avoid ?? []), ...cards], soft, still: ui.reduced })
    labels.draw(g)
  }
  /** What a planned lamp would reach: its circle in tiles, and for every ledge whether it would hold. */
  drawReach(g, s, zoom, labels) {
    let words = 0
    // A word beside a thing: laid out with the others, or drawn at once when there is no layout. (x, y): middle of its base line.
    const tag = (x, y, text, color, at) => (labels ? labels.add(g, { id: `${s.id}/${words++}`, at, rows: [text], color, small: true, k: Math.min(1, s.ghost.t * 1.6), want: (w, h) => [x, y + 4 * h / 15] }) : this.tag(g, x, y, text, color, u))
    const G = s.ghost
    const now = s.real?.geo.ring
    const next = G.kind === 'delete' ? null : G.after?.geo.ring
    const c = next ?? now ?? G.before?.geo.ring
    if (!c) return
    const k = Math.min(1, G.t * 1.6)
    const u = 1 / Math.min(1, zoom)
    const HOLDS = '#7ff0e0'
    const LIMP = '#ff9d94'
    g.save(); g.lineCap = 'round'
    if (now && Math.abs(now.r - (next?.r ?? 0)) > 1) { g.strokeStyle = 'rgba(255,214,140,.55)'; g.lineWidth = 1.4 * u; g.setLineDash([3 * u, 7 * u]); g.beginPath(); g.arc(now.x, now.y, now.r, 0, 7); g.stroke() }
    if (next) {
      const R = next.r * (1 - (1 - k) ** 3)
      g.fillStyle = 'rgba(79,227,208,.075)'; g.beginPath(); g.arc(c.x, c.y, R, 0, 7); g.fill()
      g.strokeStyle = HOLDS; g.lineWidth = 2.2 * u; g.setLineDash([10 * u, 6 * u]); g.lineDashOffset = -this.t * 9; g.beginPath(); g.arc(c.x, c.y, R, 0, 7); g.stroke(); g.setLineDash([])
      const tiles = Math.round(next.r / TILE)
      const d = c.x + next.r > this.bounds.x + this.bounds.w - 8 ? -1 : 1 // the ruler points into the level
      g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + d * R, c.y); g.stroke()
      for (let i = 1; i <= tiles; i++) { g.beginPath(); g.moveTo(c.x + d * i * TILE, c.y - 4 * u); g.lineTo(c.x + d * i * TILE, c.y + 4 * u); g.stroke() }
      tag(c.x, c.y + next.r + 16 * u, `reaches ${tiles}`, HOLDS, [c.x, c.y + next.r])
    }
    // Ledges that answer to this lamp
    const list = []
    for (const m of this.moss) if (m.site === s.site) { const on = !!next && plateLit(m.x / TILE, m.y / TILE, m.hook, next.r / TILE); const l = list.at(-1); if (l && l.y === m.y && l.x + l.w === m.x && l.on === on) l.w += m.w; else list.push({ x: m.x, y: m.y, w: m.w, on }) }
    g.globalAlpha = k
    for (const l of list) {
      const col = l.on ? HOLDS : LIMP
      g.fillStyle = alpha(col, l.on ? 0.3 : 0.08); g.fillRect(l.x, l.y, l.w, 13)
      g.strokeStyle = col; g.lineWidth = (l.on ? 2.4 : 1.4) * u; g.setLineDash(l.on ? [] : [4 * u, 5 * u]); g.strokeRect(l.x, l.y, l.w, 13); g.setLineDash([])
      tag(l.x + l.w / 2, l.on ? l.y - 7 * u : l.y + 13 + 14 * u, l.on ? '\u2713 holds' : '\u2715 stays soft', col, [l.x + l.w / 2, l.y + 6])
    }
    // One thing this lamp ought to light, named in the level: `target {at: [x, y] tiles, yes, no}`.
    const T = s.def.target
    if (T) {
      const [x, y] = [T.at[0] * TILE, T.at[1] * TILE]
      const on = !!next && Math.hypot(x - c.x, y - c.y) <= next.r
      const col = on ? HOLDS : LIMP
      g.strokeStyle = col; g.lineWidth = 2 * u; g.setLineDash(on ? [] : [4 * u, 5 * u]); g.strokeRect(x - 34, y - 14, 68, 32); g.setLineDash([])
      tag(x - 34 - 62 * u, y + 6, on ? T.yes : T.no, col, [x - 34, y + 2])
    }
    g.restore()
  }
  tag(g, x, y, text, color, u) { g.save(); g.translate(x, y); g.scale(u, u); g.font = '600 11px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'center'; const w = g.measureText(text).width + 10; g.fillStyle = 'rgba(5,12,18,.8)'; g.fillRect(-w / 2, -11, w, 15); g.fillStyle = color; g.fillText(text, 0, 0); g.restore() }
  /** Weather stays out of rooms: everything but the closed ones that are in view. */
  outdoors(g, cam, draw) {
    this.rooms ??= this.entities.filter(e => e.type === 'zone' && e.indoor)
    const v = cam.view
    const here = this.rooms.filter(r => overlap(v, r))
    if (!here.length) { draw(); return }
    g.save(); g.beginPath(); g.rect(0, 0, cam.w, cam.h)
    for (const r of here) g.rect((r.x - cam.x) * cam.zoom, (r.y - cam.y) * cam.zoom, r.w * cam.zoom, r.h * cam.zoom)
    g.clip('evenodd'); draw(); g.restore()
  }
  /** Summary for tests and saves. */
  summary() { return { player: { x: Math.round(this.player.cx), y: Math.round(this.player.feet), vx: Math.round(this.player.vx), vy: Math.round(this.player.vy), grounded: this.player.grounded, mode: this.player.mode, crouching: this.player.crouching, face: this.player.face }, checkpoint: this.checkpoint.id, sockets: this.sockets.map(s => ({ id: s.id, type: s.type, site: s.site, real: s.real ? s.real.attrs : null, ghost: s.ghost?.kind ?? null, busy: !!s.anim, solid: s.solids.length > 0, box: s.bounds() })), entities: this.entities.map(e => ({ id: e.id, type: e.type, x: Math.round(e.x ?? e.solid?.x ?? 0), y: Math.round(e.y ?? e.solid?.y ?? 0) })), nearest: this.nearest ? this.nearest.id ?? this.nearest.socket?.id : null, busy: !!this.queue } }
}
export { inside, clamp, glow, EMPTY }
