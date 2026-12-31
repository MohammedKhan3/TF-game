import { clamp, damp, noise1 } from './util.js'

const n1 = noise1('shake-x')
const n2 = noise1('shake-y')
/** Follows the player, or frames a rectangle in the part of the screen that is not covered (`cover` = bottom fraction). */
export class Camera {
  constructor() { this.x = 0; this.y = 0; this.zoom = 1; this.w = 960; this.h = 540; this.look = 0; this.lookY = 0; this.trauma = 0; this.cover = 0; this.coverT = 0; this.frame = null; this.t = 0; this.shake = 1; this.bounds = null; this.anchorY = 0; this.rest = 1; this.low = 108 }
  get view() { return { x: this.x, y: this.y, w: this.w / this.zoom, h: this.h / this.zoom } }
  target(p) {
    if (this.frame) {
      const f = this.frame
      const availH = this.h * (1 - this.cover)
      const zoom = clamp(Math.min(this.w * 0.94 / f.w, availH * 0.94 / f.h), f.minZoom ?? 0.3, f.maxZoom ?? 1.25)
      return { cx: f.x + f.w / 2, cy: f.y + f.h / 2, zoom }
    }
    return { cx: p.cx + this.look, cy: this.anchorY - this.low / this.rest + this.lookY, zoom: this.rest }
  }
  update(dt, p, rate = 1) {
    this.t += dt
    this.look = damp(this.look, p.face * 70 + p.vx * 0.22, 2.2, dt)
    // Vertical anchor follows the ground, not every hop.
    const feet = p.feet - p.stepOffset * 0
    if (p.grounded || p.mode !== 'air' || feet > this.anchorY || feet < this.anchorY - 150) this.anchorY = damp(this.anchorY, feet, p.grounded ? 6 : 9, dt)
    this.lookY = damp(this.lookY, p.crouching && p.crouchT > 0.5 ? 90 : 0, 3, dt)
    this.coverT = damp(this.coverT, this.cover, 7, dt)
    const t = this.target(p)
    const k = (this.cover ? 6 : this.frame ? 3.4 : 5.5) * rate
    this.zoom = damp(this.zoom, t.zoom, k * 0.9, dt)
    this.fx = damp(this.fx ?? t.cx, t.cx, k, dt)
    this.fy = damp(this.fy ?? t.cy, t.cy, k * 1.15, dt)
    this.trauma = Math.max(0, this.trauma - dt * 1.5)
    this.settle()
  }
  settle() {
    const vw = this.w / this.zoom
    const vh = this.h / this.zoom
    let x = this.fx - vw / 2
    let y = this.fy - vh * (1 - this.coverT) / 2
    const b = this.bounds
    if (b) {
      x = b.w < vw ? b.x + (b.w - vw) / 2 : clamp(x, b.x, b.x + b.w - vw)
      y = b.h < vh && !this.frame ? b.y + b.h - vh : clamp(y, this.frame ? Math.min(y, b.y) : b.y, b.y + b.h - vh + vh * this.coverT)
    }
    const s = this.trauma ** 2 * 11 * this.shake
    this.x = x + (n1(this.t * 26) - 0.5) * 2 * s
    this.y = y + (n2(this.t * 26) - 0.5) * 2 * s
  }
  snap(p) { this.anchorY = p.feet; this.look = p.face * 70; const t = this.target(p); this.fx = t.cx; this.fy = t.cy; this.zoom = t.zoom; this.coverT = this.cover; this.settle() }
  kick(a) { this.trauma = clamp(this.trauma + a, 0, 1) }
  toScreen(x, y) { return { x: (x - this.x) * this.zoom, y: (y - this.y) * this.zoom } }
}
