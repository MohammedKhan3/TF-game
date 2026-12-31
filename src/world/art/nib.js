// Nib: a hovering survey lantern made from a kettle and a lens.
import { TAU, alpha, clamp, damp, glow, lerp, line, linear, mix, radial } from '../../engine/util.js'

const MOODS = { // lid: how closed the eye is, pupil size, brow tilt
  calm: { lid: 0.12, pupil: 1, tilt: 0 }, happy: { lid: 0.42, pupil: 1.15, tilt: 0, smile: 1 }, worried: { lid: 0.18, pupil: 0.72, tilt: 0.42 }, alert: { lid: 0, pupil: 0.6, tilt: 0 },
  sad: { lid: 0.46, pupil: 0.95, tilt: 0.34 }, cross: { lid: 0.34, pupil: 0.85, tilt: -0.4 }, sleep: { lid: 0.96, pupil: 1, tilt: 0 }, wonder: { lid: 0, pupil: 1.4, tilt: 0 },
}
export class Nib {
  constructor() { this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.t = 0; this.mood = 'calm'; this.m = { ...MOODS.calm, smile: 0 }; this.blink = 3; this.look = { x: 1, y: 0 }; this.goal = null; this.talk = 0; this.visible = true; this.flare = 0; this.spin = 0; this.offer = 0; this.offering = false }
  place(x, y) { this.x = x; this.y = y; this.vx = this.vy = 0 }
  /** Follows a point behind the player's shoulder, or `goal` when set. */
  update(dt, p, lookAt) {
    this.t += dt
    const tx = this.goal ? this.goal.x : p.cx - (this.aside ?? p.face) * 36
    const ty = this.goal ? this.goal.y : p.feet - 58
    const bx = Math.sin(this.t * 0.9) * 6
    const by = Math.sin(this.t * 2.1) * 4
    const dx = tx + bx - this.x
    const dy = ty + by - this.y
    const far = Math.hypot(dx, dy)
    if (far > 900) this.place(tx, ty)
    const k = 26 + Math.min(far, 200) * 0.12
    this.vx += (dx * k - this.vx * 8.6) * dt
    this.vy += (dy * k - this.vy * 8.6) * dt
    this.x += this.vx * dt
    this.y += this.vy * dt
    const M = MOODS[this.mood] ?? MOODS.calm
    for (const f of ['lid', 'pupil', 'tilt']) this.m[f] = damp(this.m[f], M[f], 9, dt)
    this.m.smile = damp(this.m.smile, M.smile ?? 0, 9, dt)
    const lx = lookAt ? lookAt.x - this.x : p.cx - this.x + p.face * 90
    const ly = lookAt ? lookAt.y - this.y : p.feet - 30 - this.y
    const ld = Math.hypot(lx, ly) || 1
    this.look.x = damp(this.look.x, lx / ld, 7, dt)
    this.look.y = damp(this.look.y, ly / ld, 7, dt)
    this.blink -= dt
    if (this.blink < -0.14) this.blink = 1.6 + Math.random() * 4.5
    this.offer = damp(this.offer, this.offering ? 1 : 0, 3, dt)
    this.talk = Math.max(0, this.talk - dt * 5)
    this.flare = Math.max(0, this.flare - dt * 1.3)
  }
  light() { return { x: this.x, y: this.y + 1, r: 190 + this.flare * 120 + this.talk * 14, color: '#ffb95a', power: 0.92, flicker: 0.12, glow: 0.5 } }
  draw(g, x = this.x, y = this.y, s = 1) {
    if (!this.visible) return
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    g.rotate(clamp(this.vx * 0.0016, -0.3, 0.3) + Math.sin(this.t * 1.7) * 0.05)
    const f = this.look.x >= 0 ? 1 : -1
    // Spout behind, handle above
    g.lineCap = 'round'
    g.strokeStyle = '#6d3f22'; g.lineWidth = 4
    g.beginPath(); g.moveTo(-f * 8, 3); g.quadraticCurveTo(-f * 15, 2, -f * 16.5, -5.5); g.stroke()
    g.strokeStyle = '#b87845'; g.lineWidth = 1.6
    g.beginPath(); g.moveTo(-f * 8, 1.6); g.quadraticCurveTo(-f * 13.8, 1, -f * 15.6, -5.5); g.stroke()
    const hang = clamp(-this.vx * 0.004, -0.5, 0.5)
    g.save(); g.rotate(hang)
    g.strokeStyle = '#2f2320'; g.lineWidth = 2
    g.beginPath(); g.moveTo(-8, -7); g.bezierCurveTo(-9, -21, 9, -21, 8, -7); g.stroke()
    g.strokeStyle = '#8c6a4c'; g.lineWidth = 3
    g.beginPath(); g.moveTo(-4, -17.3); g.lineTo(4, -17.3); g.stroke()
    g.restore()
    // Body: dented copper
    const body = () => { g.beginPath(); g.moveTo(-8, -8); g.bezierCurveTo(-14, -5, -13.5, 9, -8.5, 11); g.lineTo(8.5, 11); g.bezierCurveTo(13, 9.5, 13.6, 2, 12, -1.5); g.bezierCurveTo(11.2, -4, 9.5, -7, 8, -8); g.closePath() }
    body()
    g.fillStyle = linear(g, -12, -8, 12, 11, [[0, '#f2b878'], [0.35, '#c07a45'], [0.75, '#7b4526'], [1, '#4a2717']])
    g.fill()
    g.strokeStyle = '#2f1a10'; g.lineWidth = 1; g.stroke()
    g.fillStyle = '#4e2d1c'; g.beginPath(); g.roundRect(-9.6, 9.4, 19.2, 3.2, 1.4); g.fill()
    g.fillStyle = '#a56a3e'; g.beginPath(); g.ellipse(0, -8.4, 8.4, 2.7, 0, 0, TAU); g.fill()
    g.fillStyle = '#e4a868'; g.beginPath(); g.arc(0, -11.4, 1.9, 0, TAU); g.fill()
    g.fillStyle = alpha('#ffffff', 0.35); g.beginPath(); g.ellipse(-6.6, -2.6, 1.6, 4, 0.4, 0, TAU); g.fill()
    g.fillStyle = '#3a2116'; for (const [rx, ry] of [[-10.4, 6.6], [10.2, 6.8]]) { g.beginPath(); g.arc(rx, ry, 0.9, 0, TAU); g.fill() }
    // Lens eye
    const ex = this.look.x * 2.6
    const ey = 1.4 + this.look.y * 1.6
    g.fillStyle = '#2a1a14'; g.beginPath(); g.arc(ex, ey, 7.6, 0, TAU); g.fill()
    g.strokeStyle = '#d9a466'; g.lineWidth = 1.5; g.stroke()
    const lit = 0.86 + 0.14 * Math.sin(this.t * 9) + this.talk * 0.3
    g.fillStyle = radial(g, ex, ey, 6.6, [[0, '#fffbe6'], [0.45, mix('#ffcf6e', '#ffffff', clamp(this.flare + this.talk * 0.2, 0, 1) * 0.5)], [1, '#d9731f']])
    g.globalAlpha = clamp(lit, 0, 1); g.beginPath(); g.arc(ex, ey, 6.3, 0, TAU); g.fill(); g.globalAlpha = 1
    const px = ex + this.look.x * 2.4
    const py = ey + this.look.y * 2
    g.fillStyle = '#3b1a0c'; g.beginPath(); g.arc(px, py, 2.3 * this.m.pupil, 0, TAU); g.fill()
    g.fillStyle = '#fff'; g.beginPath(); g.arc(px - 0.9, py - 1, 0.8, 0, TAU); g.fill()
    // Lids: upper lid with tilt, lower lid rises for a smile
    const lid = this.blink < 0 ? 1 : this.m.lid
    g.save(); g.beginPath(); g.arc(ex, ey, 6.8, 0, TAU); g.clip()
    g.translate(ex, ey); g.rotate(this.m.tilt * -f)
    g.fillStyle = '#9a5b34'; g.fillRect(-10, -10, 20, 3.2 + lid * 13 * (this.m.smile > 0.5 ? 0.35 : 1))
    if (this.m.smile > 0.05 && this.blink >= 0) { g.beginPath(); g.ellipse(0, 10.5 - this.m.smile * 2.4, 9, 7, 0, 0, TAU); g.fill() }
    g.restore()
    if (this.mood === 'happy') { g.strokeStyle = '#5a321d'; g.lineWidth = 1; line(g, -3, 9.7, 3, 9.7) }
    g.restore()
    g.save(); g.globalCompositeOperation = 'lighter'
    glow(g, x + ex * s, y + ey * s, lerp(16, 22, this.talk) * s, '#ffb347', 0.34 * lit)
    // Has something to say, if asked: the knob on the lid lights up and a ring opens from it.
    if (this.offer > 0.02) {
      const q = (this.t * 0.55) % 1
      glow(g, x, y - 13 * s, (15 + 4 * Math.sin(this.t * 5)) * s, '#aef3ff', this.offer)
      g.globalAlpha = this.offer * (1 - q) * 0.9; g.strokeStyle = '#aef3ff'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y - 13 * s, (4 + q * 17) * s, 0, TAU); g.stroke(); g.globalAlpha = 1
    }
    g.restore()
  }
}
