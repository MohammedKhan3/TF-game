// Sockets bind the simulated cloud to the level: one socket shows the object of one resource type at one site.
// A socket has what really stands there (`real`), what a plan promises (`ghost`) and an animation between the two.
import { TAU, TILE, alpha, backOut, clamp, easeIn, easeOut, glow, line, makeCanvas, mix, rng, rr, smooth } from '../engine/util.js'
import { HOLO } from '../content/palettes.js'
import { shapeOf, structureFor } from './structures.js'

const SCALE = 2
const GLYPH = { create: '+', update: '~', delete: '\u2212', replace: '\u00b1', read: '?' }
const placeOf = a => a?.site ?? a?.shaft ?? a?.region ?? a?.name

export class Socket {
  constructor(def, cloud) {
    this.def = def
    this.id = def.id ?? `${def.type}@${def.site}`
    this.type = def.type
    this.site = def.site
    this.S = structureFor(def.type)
    this.e = { ...def, live: true }
    this.cloud = cloud
    this.real = null
    this.ghost = null
    this.anim = null
    this.t = 0
  }
  matches(type, attrs) { return type === this.type && !!attrs && placeOf(attrs) === this.site }
  build(attrs, e = this.e) {
    const shape = shapeOf(this.type, attrs, this.cloud, e)
    const geo = this.S.geom(e, shape)
    geo.solids ??= []
    for (const s of geo.solids) s.owner = this
    return { attrs, shape, geo, e, sprite: null }
  }
  sprite(b, th) {
    if (b.sprite) return b.sprite
    const { box } = b.geo
    const k = Math.min(SCALE, 4000 / Math.max(box.w, box.h))
    const c = makeCanvas(box.w * k, box.h * k)
    const g = c.getContext('2d')
    g.scale(k, k)
    g.translate(-box.x, -box.y)
    this.S.paint(g, b.e, b.shape, th, b.geo)
    b.sprite = c
    return c
  }
  find() { return this.cloud.find(this.type, a => placeOf(a) === this.site) }
  /** Shows the cloud's object without animation. */
  sync() {
    const o = this.find()
    this.anim = null
    if (!o) { this.real = null; return }
    if (JSON.stringify(this.real?.attrs) !== JSON.stringify(o.attrs)) this.real = this.build({ ...o.attrs })
  }
  /** Built and standing (not still flying together, not falling apart). */
  get solid() { return this.solids !== NONE }
  get ladders() { return this.solid ? this.real.geo.ladders ?? NONE : NONE }
  get solids() { return this.real && !(this.anim?.kind === 'create' && this.anim.t < this.anim.solidAt) && !(this.anim?.kind === 'delete' && this.anim.t > 0.3) ? this.real.geo.solids : NONE }
  get waters() { return this.real?.geo.waters && this.anim?.kind !== 'delete' ? this.waterNow() : NONE }
  waterNow() { const w = this.real.geo.waters; return this.anim?.kind === 'update' && this.S.ease ? [{ ...w[0], y: this.easedTop(), h: w[0].y + w[0].h - this.easedTop() }] : w }
  easedTop() { const a = this.anim; return a.from.geo.top + (this.real.geo.top - a.from.geo.top) * smooth(a.t / a.dur) }

  // --- plan ghosts
  setGhost(kind, before, after) {
    const e = { ...this.def }
    this.ghost = { kind, before: before && (this.real ?? this.build(before, e)), after: after && this.build(after, e), t: 0, attrs: { before, after } }
  }
  clearGhost() { this.ghost = null }

  // --- apply animation
  animate(kind, attrs, world) {
    const from = this.real
    if (kind === 'create') {
      this.real = this.build(attrs)
      const n = this.slices(this.real).length
      const dur = clamp(0.5 + n * 0.055, 0.8, 2.4)
      this.anim = { kind, t: 0, dur, solidAt: dur - 0.12, from: null, locked: 0 }
    } else if (kind === 'update') {
      const keep = from ? { pos: from.e.pos } : {}
      Object.assign(this.e, keep)
      this.real = this.build(attrs)
      this.anim = { kind, t: 0, dur: this.S.ease ? 1.8 : 1.2, from, locked: 0 }
    } else { this.anim = { kind: 'delete', t: 0, dur: 1.1, from }; world.sound('destroy') }
    this.ghost = null
    return this.anim.dur
  }
  slices(b) {
    const { box } = b.geo
    const { axis, size } = this.S.assemble
    const len = axis === 'x' ? box.w : box.h
    const n = Math.max(1, Math.round(len / size))
    const s = len / n
    return Array.from({ length: n }, (_, i) => (axis === 'x' ? { x: i * s, y: 0, w: s, h: box.h, i, n } : { x: 0, y: box.h - (i + 1) * s, w: box.w, h: s, i, n }))
  }
  update(dt, world) {
    this.t += dt
    if (this.ghost) this.ghost.t += dt
    const a = this.anim
    if (a) {
      a.t += dt
      if (a.kind !== 'delete' && !this.S.ease) {
        const sl = this.slices(this.real)
        const from = a.kind === 'update' && a.from ? this.slices(a.from).length : 0
        const fresh = sl.length - from
        while (a.locked < fresh && a.t > this.lockTime(a, a.locked, fresh)) {
          const p = sl[from + a.locked]
          const { box } = this.real.geo
          world.bursts.sparks(box.x + p.x + p.w / 2, box.y + p.y + p.h / 2, 4, '#ffe0a0', 0.6)
          if (a.locked % 2 === 0) world.sound('lock', { k: 0.8 + a.locked / fresh * 0.7 })
          a.locked++
        }
      }
      if (a.kind === 'delete' && Math.random() < 0.8) { const { box } = a.from?.geo ?? this.real.geo; world.bursts.motes(box.x, box.y, box.w, box.h, 2, HOLO.delete, 1) }
      if (a.t >= a.dur) {
        this.anim = null
        if (a.kind === 'delete') this.real = null
        else {
          const { box, label } = this.real.geo
          world.bursts.motes(box.x, box.y, box.w, box.h, 16, '#ffe3a8')
          world.camera.kick(0.16)
          this.flash = 1
          void label
        }
      }
    }
    if (this.flash) this.flash = Math.max(0, this.flash - dt * 1.6)
    // A pontoon rides its water, also while the level is changing.
    if (this.def.pontoon && this.real) { const s = this.real.geo.solids[0]; const y = (this.anim?.kind === 'update' && this.S.ease ? this.easedTop() : this.real.geo.top) - 8; s.dy = this.floatY === undefined ? 0 : y - this.floatY; s.y = this.floatY = y; if (this.anim) return } else this.floatY = undefined
    if (this.real && !this.anim) this.S.update?.(this.real.e, this.real.shape, dt, world, this.real.geo)
    else if (this.real) for (const s of this.real.geo.solids) s.dy = 0
  }
  lockTime(a, i, n) { return 0.3 + (i / Math.max(1, n)) * (a.dur - 0.5) }

  draw(g, th, t, world) {
    const a = this.anim
    if (!this.real && a?.kind !== 'delete') return
    const b = this.real ?? a.from
    const { box } = b.geo
    if (!a) {
      this.S.behind?.(g, b.e, b.shape, th, b.geo, t, world)
      g.drawImage(this.sprite(b, th), box.x, box.y, box.w, box.h)
      this.S.live?.(g, b.e, b.shape, th, b.geo, t, world)
      if (this.flash) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = this.flash * 0.5; g.drawImage(this.sprite(b, th), box.x, box.y, box.w, box.h); g.restore() }
      return
    }
    const img = this.sprite(b, th)
    const kx = img.width / box.w
    const ky = img.height / box.h
    if (a.kind === 'update' && this.S.ease) { // liquid level
      const top = this.easedTop()
      const h = b.geo.box.y + b.geo.box.h - top
      const tmp = { ...b.geo, box: { ...box, y: top, h } }
      this.S.paint(g, b.e, b.shape, th, tmp); this.S.live?.(g, b.e, b.shape, th, tmp, t, world)
      return
    }
    const old = a.kind === 'update' && a.from ? this.slices(a.from).length : 0
    const r = rng(this.id)
    const list = this.slices(b)
    const fresh = list.length - old
    for (const s of list) {
      const spin = r.range(-1, 1)
      const dx = r.range(-90, 90)
      const dy = r.range(-150, -50)
      let ox = 0
      let oy = 0
      let rot = 0
      let al = 1
      if (a.kind === 'delete') { // leaves in reverse
        const k = clamp((a.t / a.dur) * 1.9 - (1 - s.i / s.n) * 0.8, 0, 1)
        oy = -easeIn(k) * 60 + Math.sin(k * 9 + s.i) * k * 5
        ox = dx * easeIn(k) * 0.35
        al = 1 - k
        rot = spin * k * 0.5
      } else if (s.i >= old) {
        const end = this.lockTime(a, s.i - old, fresh)
        const k = clamp((a.t - (end - 0.42)) / 0.42, 0, 1)
        if (k <= 0) continue
        const q = k < 1 ? easeOut(k) : 1
        ox = dx * (1 - q); oy = dy * (1 - backOut(k)); rot = spin * (1 - q) * 1.2; al = Math.min(1, k * 2)
      }
      g.save()
      g.globalAlpha *= al
      g.translate(box.x + s.x + s.w / 2 + ox, box.y + s.y + s.h / 2 + oy)
      if (rot) g.rotate(rot)
      g.drawImage(img, s.x * kx, s.y * ky, s.w * kx, s.h * ky, -s.w / 2, -s.h / 2, s.w + 0.4, s.h + 0.4)
      g.restore()
    }
    if (a.kind === 'update' && a.from && this.slices(a.from).length > list.length) { // surplus falls away in amber
      const img0 = this.sprite(a.from, th)
      const b0 = a.from.geo.box
      const k = clamp(a.t / a.dur, 0, 1)
      for (const s of this.slices(a.from).slice(list.length)) { g.save(); g.globalAlpha = 1 - k; g.translate(0, easeIn(k) * 160); g.drawImage(img0, s.x * img0.width / b0.w, s.y * img0.height / b0.h, s.w * img0.width / b0.w, s.h * img0.height / b0.h, b0.x + s.x, b0.y + s.y, s.w, s.h); g.restore() }
    }
    if (a.kind !== 'delete') { // welding light that travels with the front
      const front = clamp((a.t - 0.2) / (a.dur - 0.4), 0, 1)
      const ax = this.S.assemble.axis === 'x'
      g.save(); g.globalCompositeOperation = 'lighter'
      glow(g, ax ? box.x + box.w * front : box.x + box.w / 2, ax ? box.y + box.h * 0.5 : box.y + box.h * (1 - front), 70, a.kind === 'update' ? HOLO.update : HOLO.create, 0.75 * (1 - front * 0.4))
      g.restore()
    } else { this.dissolve(g, img, box, clamp(a.t / a.dur, 0, 1), th) }
  }
  dissolve(g, img, box, k) {
    const tint = tinted(img, HOLO.delete, 0.9)
    g.save(); g.globalAlpha = (1 - k) * 0.8; g.globalCompositeOperation = 'lighter'
    const h = 6
    for (let y = 0; y < box.h; y += h * 2) { const o = Math.sin(y * 0.6 + k * 20) * 14 * k; g.drawImage(tint, 0, y * img.height / box.h, img.width, Math.min(h, box.h - y) * img.height / box.h, box.x + o, box.y + y - k * 26, box.w, Math.min(h, box.h - y)) }
    g.restore()
  }
  lights(out, world) {
    if (this.real && !(this.anim && this.anim.kind === 'create' && this.anim.t < this.anim.dur * 0.75)) {
      const k = this.anim?.kind === 'delete' ? 1 - this.anim.t / this.anim.dur : 1
      for (const l of this.real.geo.lights ?? []) out.add({ ...l, y: l.follow ? l.follow.y + l.oy : l.y, r: l.r * (1 + (this.flash ?? 0) * 0.5), power: (l.power ?? 1) * k })
    }
    if (this.ghost) { const b = (this.ghost.after ?? this.ghost.before)?.geo.box; if (b) out.add({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: clamp(Math.max(b.w, b.h) * 0.75, 90, 460), color: HOLO[this.ghost.kind], power: 0.4, glow: 0.3 }) }
    void world
  }
  /** Bounds of everything this socket currently shows or promises. */
  bounds() { const list = [this.real?.geo.box, this.ghost?.before?.geo.box, this.ghost?.after?.geo.box].filter(Boolean); return list.length ? union(list) : { x: this.def.x - 60, y: this.def.y - 90, w: 120, h: 120 } }

  // --- hologram: drawn after the darkness so that it glows
  drawGhost(g, th, t, zoom, motion = true) {
    const G = this.ghost
    if (!G) return
    const inK = motion ? smooth(G.t / 0.7) : 1
    const put = (b, color, o) => hologram(g, this.sprite(b, th), b.geo.box, color, t, { seed: this.id.length, reveal: inK, ...o })
    const { kind } = G
    if (kind === 'create') put(G.after, HOLO.create, { glyph: GLYPH.create })
    if (kind === 'delete') put(G.before, HOLO.delete, { glyph: GLYPH.delete, hatch: true })
    if (kind === 'update') { put(G.before, HOLO.update, { fill: 0.1, outline: 0.5, dash: true }); put(G.after, HOLO.update, { glyph: GLYPH.update }) }
    if (kind === 'replace') { const p = motion ? (t * 0.45) % 1 : 0.6; put(G.before, HOLO.delete, { alpha: p < 0.5 ? 1 : 0.18, hatch: true, glyph: GLYPH.delete }); if (G.after) put(G.after, HOLO.create, { alpha: p < 0.5 ? 0.18 : 1, glyph: GLYPH.replace }) }
    if (kind === 'read') readRing(g, this.def.x, this.def.y - 40, t, motion)
    this.label(g, G, zoom, inK)
  }
  label(g, G, zoom, k) {
    const b = G.after ?? G.before
    const at = b?.geo.label ?? { x: this.def.x, y: this.def.y - 100 }
    const c = HOLO[G.kind]
    const A = G.attrs.after
    const B = G.attrs.before
    const rows = []
    const skip = new Set(['id', 'site', 'shaft'])
    for (const n of new Set([...Object.keys(A ?? {}), ...Object.keys(B ?? {})])) {
      if (skip.has(n)) continue
      const [a, o] = [A?.[n], B?.[n]]
      if (A && B && JSON.stringify(a) !== JSON.stringify(o)) rows.push(`${n} ${short(o)} \u2192 ${short(a)}`)
      else if (A && !B && a !== null) rows.push(`${n} = ${short(a)}`)
    }
    // Where many ghosts stand close together a level may ask for the key alone, under the lamp itself (`brief: true`) or to its left or right (-1, 1).
    const brief = this.def.brief && b?.geo.ring && G.address?.match(/\[.+\]$/)?.[0]
    const text = brief ? [`${GLYPH[G.kind]} ${brief}`] : [`${GLYPH[G.kind]} ${G.address ?? this.type}`, ...rows.slice(0, 2)]
    const s = 1 / Math.min(1, zoom)
    const ring = b?.geo.ring
    const side = Math.sign(+this.def.brief || 0) * (this.def.brief !== true)
    const beside = ring && !brief && this.def.mount !== 'great'
    g.save()
    g.globalAlpha *= k
    g.font = '600 11px ui-monospace, Menlo, Consolas, monospace'
    const w = Math.max(...text.map(x => g.measureText(x).width)) + 18
    const h = text.length * 15 + 9
    // A lamp's ghost is a circle full of marks: its label stands outside.
    // It stays on the screen: on the other side of the circle if there is no room, and never past an edge.
    const m = g.getTransform()
    const [lo, hi] = [(8 - m.e) / m.a + w / 2 * s, (g.canvas.width - 8 - m.e) / m.a - w / 2 * s]
    const off = beside ? ring.r + (w / 2 + 12) * s : 0
    const want = beside ? (ring.x + off > hi && ring.x - off > lo ? ring.x - off : ring.x + off) : brief ? ring.x + side * (w / 2 + 16) * s : at.x
    // Nor over the top edge, or over the quest in the top left corner.
    const X = Math.max(lo, Math.min(hi, want))
    const roof = (h + (X * m.a + m.e < g.canvas.width * 0.45 ? 50 : 8)) * s
    g.translate(X, Math.max(beside ? ring.y + h / 2 * s : brief ? ring.y + (side ? -7 : h + 14) * s : at.y, roof - m.f / m.d))
    g.scale(s, s)
    g.fillStyle = 'rgba(5,12,18,.82)'; rr(g, -w / 2, -h, w, h, 3); g.fill()
    g.strokeStyle = alpha(c, 0.8); g.lineWidth = 1; g.stroke()
    g.fillStyle = c; g.fillRect(-w / 2, -h, 3, h)
    g.textAlign = 'left'
    text.forEach((x, i) => { g.fillStyle = i ? '#dfeaf0' : c; g.fillText(x, -w / 2 + 10, -h + 16 + i * 15) })
    if (!beside && !brief) { g.strokeStyle = alpha(c, 0.55); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 12); g.stroke() }
    g.restore()
    // A ruler, one mark per tile, where length matters.
    const tk = b?.geo.ticks
    if (tk && G.kind !== 'delete') {
      g.save(); g.globalAlpha *= k; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 1; g.font = '600 9px ui-monospace, Menlo, monospace'; g.textAlign = 'center'
      const n = Math.round(tk.w / TILE)
      line(g, tk.x, tk.y + 50, tk.x + tk.w, tk.y + 50)
      for (let i = 0; i <= n; i++) { const big = i % 5 === 0 || i === n; line(g, tk.x + i * TILE, tk.y + 50, tk.x + i * TILE, tk.y + (big ? 42 : 46)); if (big && i) g.fillText(i, tk.x + i * TILE, tk.y + 62) }
      g.restore()
    }
  }
}
const NONE = []
const short = v => (v === undefined || v === null ? '?' : typeof v === 'string' ? JSON.stringify(v.length > 18 ? `${v.slice(0, 17)}\u2026` : v) : JSON.stringify(v))
export const union = l => { const x = Math.min(...l.map(b => b.x)); const y = Math.min(...l.map(b => b.y)); return { x, y, w: Math.max(...l.map(b => b.x + b.w)) - x, h: Math.max(...l.map(b => b.y + b.h)) - y } }

// --- hologram rendering from any sprite
const cache = new WeakMap()
function variant(img, key, make) { let m = cache.get(img); if (!m) cache.set(img, m = new Map()); if (!m.has(key)) m.set(key, make()); return m.get(key) }
function tinted(img, color, k) {
  return variant(img, `t${color}${k}`, () => {
    const c = makeCanvas(img.width, img.height)
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0)
    g.globalCompositeOperation = 'source-atop'
    g.globalAlpha = k; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height)
    return c
  })
}
function outlined(img, color) {
  return variant(img, `o${color}`, () => {
    const c = makeCanvas(img.width, img.height)
    const g = c.getContext('2d')
    const flat = tinted(img, color, 1)
    for (let i = 0; i < 8; i++) g.drawImage(flat, Math.cos(i / 8 * TAU) * 2.6, Math.sin(i / 8 * TAU) * 2.6)
    g.globalCompositeOperation = 'destination-out'
    g.drawImage(flat, 0, 0)
    return c
  })
}
let scan = null
function scanTexture() { if (!scan) { scan = makeCanvas(4, 12); const g = scan.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, 0, 4, 5) } return scan }
function ghostBody(img, color) { // scan lines cut out of a tinted copy
  return variant(img, `g${color}`, () => {
    const c = makeCanvas(img.width, img.height)
    const g = c.getContext('2d')
    g.drawImage(tinted(img, color, 0.72), 0, 0)
    g.globalCompositeOperation = 'destination-out'
    g.fillStyle = g.createPattern(scanTexture(), 'repeat'); g.fillRect(0, 0, c.width, c.height)
    return c
  })
}
export function hologram(g, img, box, color, t, o = {}) {
  const { glyph, reveal = 1, hatch, fill = 0.42, outline = 0.95 } = o
  const al = (o.alpha ?? 1) * g.globalAlpha
  const flick = 0.92 + 0.08 * Math.sin(t * 23) * Math.sin(t * 7.1)
  g.save()
  g.beginPath(); g.rect(box.x - 60, box.y - 60 + (box.h + 120) * (1 - reveal), box.w + 120, (box.h + 120) * reveal); g.clip()
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha = al * fill * flick
  g.drawImage(ghostBody(img, color), box.x, box.y, box.w, box.h)
  g.globalAlpha = al * outline * (0.75 + 0.25 * Math.sin(t * 3))
  g.drawImage(outlined(img, color), box.x, box.y, box.w, box.h)
  // Bright bar sweeping upward
  const y = box.y + box.h - ((t * 46) % (box.h + 40))
  g.globalAlpha = al * 0.55
  if (y > box.y && y < box.y + box.h - 5) g.drawImage(tinted(img, color, 1), 0, (y - box.y) * img.height / box.h, img.width, 5 * img.height / box.h, box.x, y, box.w, 5)
  g.globalCompositeOperation = 'source-over'
  if (hatch) { // diagonal red strokes, clipped to the shape by drawing through a pattern once
    g.globalAlpha = al * 0.7
    const h = variant(img, 'hatch', () => { const c = makeCanvas(img.width, img.height); const q = c.getContext('2d'); q.strokeStyle = '#ff8a80'; q.lineWidth = 3; q.beginPath(); for (let x = -c.height; x < c.width; x += 22) { q.moveTo(x, c.height); q.lineTo(x + c.height, 0) } q.stroke(); q.globalCompositeOperation = 'destination-in'; q.drawImage(img, 0, 0); return c })
    g.drawImage(h, box.x, box.y, box.w, box.h)
  }
  g.globalAlpha = al
  if (glyph) glyphs(g, box, glyph, color, t)
  g.restore()
}
function glyphs(g, box, glyph, color, t) {
  const n = clamp(Math.round(box.w * box.h / 9000), 3, 16)
  const r = rng(Math.round(box.x + box.w))
  g.font = '700 15px ui-monospace, Menlo, Consolas, monospace'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = 0; i < n; i++) {
    const x = box.x + (i + 0.5) * box.w / n
    const y = box.y + box.h * r.range(0.25, 0.85) - ((t * 13 + r() * 40) % 40) + 14
    g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2.4 + i * 1.9)
    g.strokeStyle = 'rgba(4,10,14,.75)'; g.lineWidth = 3; g.strokeText(glyph, x, y)
    g.fillStyle = mix(color, '#ffffff', 0.45); g.fillText(glyph, x, y)
  }
  g.textBaseline = 'alphabetic'
}
export function readRing(g, x, y, t, motion = true) {
  g.save(); g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) { const p = motion ? (t * 0.5 + i / 3) % 1 : (i + 1) / 4; g.globalAlpha = 1 - p; g.strokeStyle = HOLO.read; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, 14 + p * 62, 14 + p * 62, 0, 0, TAU); g.stroke() }
  g.globalAlpha = 1; glow(g, x, y, 60, HOLO.read, 0.5); g.restore()
}
