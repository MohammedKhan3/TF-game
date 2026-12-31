// Darkness mask (low resolution, punched by lights) plus additive glow pools.
import { alpha, clamp, glow, makeCanvas, mix, radial } from './util.js'

const M = 24 // margin around the screen, in view units
const Q = 4 // mask resolution divisor, in view units
let hole = null
function holeSprite() {
  if (hole) return hole
  hole = makeCanvas(128, 128)
  const g = hole.getContext('2d')
  g.fillStyle = radial(g, 64, 64, 64, [[0, 'rgba(0,0,0,1)'], [0.3, 'rgba(0,0,0,.78)'], [0.6, 'rgba(0,0,0,.32)'], [0.85, 'rgba(0,0,0,.07)'], [1, 'rgba(0,0,0,0)']])
  g.fillRect(0, 0, 128, 128)
  return hole
}

/** Light: {x, y, r, color, power (0..1), flicker?, cone?: {angle, spread, length}, glow?} */
export class Lighting {
  constructor() { this.mask = null; this.dark = null; this.pools = null; this.lights = []; this.t = 0 }
  begin() { this.lights.length = 0 }
  add(l) { this.lights.push(l) }
  level(l) { const f = l.flicker ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(this.t * 11 + l.x) * Math.sin(this.t * 6.3 + l.y)) : 1; return clamp((l.power ?? 1) * f, 0, 1.5) }
  /**
   * Darkness and glows, both painted small. Scaling them up is the expensive part, so each has a copy at half the
   * screen's resolution, doubled without smoothing (soft light hides it, and doubling is cheap). The two copies are refreshed on alternate frames and shifted with the camera in between. `scale` is screen pixels per view unit.
   */
  draw(g, cam, darkness, color, scale = 1) {
    this.n = (this.n ?? 0) + 1
    scale /= 2
    const W = Math.ceil(cam.w * scale)
    const H = Math.ceil(cam.h * scale)
    const both = this.W !== W || this.H !== H || Math.abs((this.zoom ?? 0) - cam.zoom) > 0.001 || Math.abs(this.at?.x - cam.x) + Math.abs(this.at?.y - cam.y) > 40
    this.W = W; this.H = H; this.zoom = cam.zoom; this.at = { x: cam.x, y: cam.y }
    if (both || this.n % 2) this.dark = darkness > 0.01 ? this.enlarge(this.dark, this.paintMask(cam, darkness, color), Q, cam, scale) : null
    if (both || !(this.n % 2)) this.pools = this.enlarge(this.pools, this.paintGlows(cam), 3, cam, scale, this.lit)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.imageSmoothingEnabled = false
    const put = l => l && l.w > 0 && l.h > 0 && g.drawImage(l.c, l.sx, l.sy, l.w, l.h, Math.round((l.x - cam.x) * cam.zoom * scale * 2) + (l.sx - l.pad) * 2, Math.round((l.y - cam.y) * cam.zoom * scale * 2) + (l.sy - l.pad) * 2, l.w * 2, l.h * 2)
    put(this.dark)
    g.globalCompositeOperation = 'lighter'
    put(this.pools)
    g.restore()
  }
  /** Copies a small layer to half the screen's size, with a margin for the camera to move into. */
  enlarge(old, small, q, cam, scale, part = null) {
    const pad = Math.ceil(M * scale)
    const w = this.W + pad * 2
    const h = this.H + pad * 2
    const c = old?.c.width === w && old.c.height === h ? old.c : makeCanvas(w, h)
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'low'
    // `part`: the rectangle of `small` that holds anything at all.
    const [a, b, e, f] = part ?? [0, 0, small.width, small.height]
    const z = q * scale
    const [sx, sy] = [Math.floor(a * z), Math.floor(b * z)]
    const r = { c, x: cam.x, y: cam.y, pad, sx, sy, w: Math.min(w, Math.ceil(e * z)) - sx, h: Math.min(h, Math.ceil(f * z)) - sy }
    if (r.w > 0 && r.h > 0) { g.clearRect(sx, sy, r.w, r.h); g.drawImage(small, a, b, e - a, f - b, a * z, b * z, (e - a) * z, (f - b) * z) }
    return r
  }
  paintMask(cam, darkness, color) {
    const w = Math.ceil((cam.w + M * 2) / Q)
    const h = Math.ceil((cam.h + M * 2) / Q)
    if (!this.mask || this.mask.width !== w || this.mask.height !== h) this.mask = makeCanvas(w, h)
    const m = this.mask.getContext('2d')
    m.globalCompositeOperation = 'copy'
    m.fillStyle = alpha(color, darkness)
    m.fillRect(0, 0, w, h)
    m.globalCompositeOperation = 'destination-out'
    const z = cam.zoom / Q
    for (const l of this.lights) {
      const x = (l.x - cam.x) * z + M / Q
      const y = (l.y - cam.y) * z + M / Q
      const r = l.r * z
      if (x < -r || y < -r || x > w + r || y > h + r) continue
      m.globalAlpha = clamp(this.level(l), 0, 1)
      if (l.cone) { this.coneShape(m, x, y, l, z); m.fillStyle = radial(m, x, y, l.cone.length * z, [[0, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]); m.fill() }
      m.drawImage(holeSprite(), x - r, y - r, r * 2, r * 2)
    }
    m.globalAlpha = 1
    return this.mask
  }
  paintGlows(cam) {
    const w = Math.ceil((cam.w + M * 2) / 3)
    const h = Math.ceil((cam.h + M * 2) / 3)
    if (this.pool?.width !== w || this.pool.height !== h) this.pool = makeCanvas(w, h)
    const g = this.pool.getContext('2d')
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, w, h)
    g.setTransform(1 / 3, 0, 0, 1 / 3, M / 3, M / 3)
    g.globalCompositeOperation = 'lighter'
    const box = [w, h, 0, 0]
    for (const l of this.lights) {
      if (l.glow === 0) continue
      const x = (l.x - cam.x) * cam.zoom
      const y = (l.y - cam.y) * cam.zoom
      const r = l.r * cam.zoom
      if (x < -r - M || y < -r - M || x > cam.w + r + M || y > cam.h + r + M) continue
      const wide = l.cone ? l.cone.length * cam.zoom : r
      box[0] = Math.min(box[0], Math.floor((x - wide + M) / 3)); box[1] = Math.min(box[1], Math.floor((y - wide + M) / 3)); box[2] = Math.max(box[2], Math.ceil((x + wide + M) / 3)); box[3] = Math.max(box[3], Math.ceil((y + wide + M) / 3))
      const k = this.level(l)
      const c = l.color ?? '#e8a23d'
      if (l.cone) { g.globalAlpha = 0.24 * k; this.coneShape(g, x, y, l, cam.zoom); g.fillStyle = radial(g, x, y, l.cone.length * cam.zoom, [[0, alpha(c, 0.9)], [0.5, alpha(c, 0.25)], [1, alpha(c, 0)]]); g.fill(); g.globalAlpha = 1 }
      glow(g, x, y, r * 0.95, c, 0.27 * k * (l.glow ?? 1))
      glow(g, x, y, r * 0.24, mix(c, '#ffffff', 0.35), 0.5 * k * (l.glow ?? 1))
    }
    this.lit = [Math.max(0, box[0]), Math.max(0, box[1]), Math.min(w, box[2]), Math.min(h, box[3])]
    return this.pool
  }
  coneShape(g, x, y, l, z) {
    const { angle, spread, length } = l.cone
    g.beginPath()
    g.moveTo(x, y)
    g.arc(x, y, length * z, angle - spread, angle + spread)
    g.closePath()
  }
}
