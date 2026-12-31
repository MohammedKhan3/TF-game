// Darkness mask (low resolution, punched by lights) plus additive glow pools.
import { alpha, clamp, glow, makeCanvas, mix, radial } from './util.js'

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
  constructor() { this.mask = null; this.lights = []; this.t = 0 }
  begin() { this.lights.length = 0 }
  add(l) { this.lights.push(l) }
  level(l) { const f = l.flicker ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(this.t * 11 + l.x) * Math.sin(this.t * 6.3 + l.y)) : 1; return clamp((l.power ?? 1) * f, 0, 1.5) }
  /** g is in view space (zoom 1); cam maps world to view. */
  draw(g, cam, darkness, color) {
    const w = Math.ceil(cam.w / Q)
    const h = Math.ceil(cam.h / Q)
    if (darkness > 0.01) {
      if (!this.mask || this.mask.width !== w || this.mask.height !== h) this.mask = makeCanvas(w, h)
      const m = this.mask.getContext('2d')
      m.globalCompositeOperation = 'copy'
      m.fillStyle = alpha(color, darkness)
      m.fillRect(0, 0, w, h)
      m.globalCompositeOperation = 'destination-out'
      const z = cam.zoom / Q
      for (const l of this.lights) {
        const x = (l.x - cam.x) * z
        const y = (l.y - cam.y) * z
        const r = l.r * z
        if (x < -r || y < -r || x > w + r || y > h + r) continue
        m.globalAlpha = clamp(this.level(l), 0, 1)
        if (l.cone) { this.coneShape(m, x, y, l, z); m.fillStyle = radial(m, x, y, l.cone.length * z, [[0, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]); m.fill() }
        m.drawImage(holeSprite(), x - r, y - r, r * 2, r * 2)
      }
      m.globalAlpha = 1
      g.imageSmoothingEnabled = true
      g.drawImage(this.mask, 0, 0, cam.w, cam.h)
    }
  }
  glows(g, cam) {
    this.pool = this.pool?.width === Math.ceil(cam.w / 3) && this.pool.height === Math.ceil(cam.h / 3) ? this.pool : makeCanvas(cam.w / 3, cam.h / 3)
    const out = g
    g = this.pool.getContext('2d')
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, this.pool.width, this.pool.height)
    g.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0)
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (const l of this.lights) {
      if (l.glow === 0) continue
      const x = (l.x - cam.x) * cam.zoom
      const y = (l.y - cam.y) * cam.zoom
      const r = l.r * cam.zoom
      if (x < -r || y < -r || x > cam.w + r || y > cam.h + r) continue
      const k = this.level(l)
      const c = l.color ?? '#e8a23d'
      if (l.cone) { g.globalAlpha = 0.24 * k; this.coneShape(g, x, y, l, cam.zoom); g.fillStyle = radial(g, x, y, l.cone.length * cam.zoom, [[0, alpha(c, 0.9)], [0.5, alpha(c, 0.25)], [1, alpha(c, 0)]]); g.fill(); g.globalAlpha = 1 }
      glow(g, x, y, r * 0.95, c, 0.27 * k * (l.glow ?? 1))
      glow(g, x, y, r * 0.24, mix(c, '#ffffff', 0.35), 0.5 * k * (l.glow ?? 1))
    }
    g.restore()
    out.save()
    out.globalCompositeOperation = 'lighter'
    out.drawImage(this.pool, 0, 0, cam.w, cam.h)
    out.restore()
  }
  coneShape(g, x, y, l, z) {
    const { angle, spread, length } = l.cone
    g.beginPath()
    g.moveTo(x, y)
    g.arc(x, y, length * z, angle - spread, angle + spread)
    g.closePath()
  }
}
