// The Caretaker: a small procedural skeleton in an oversized coat, with springy hem, sleeves and scarf.
import { TAU, alpha, clamp, damp, glow, lerp, line, linear, mix } from '../../engine/util.js'

const OCHRE = { mid: '#c8862f', dark: '#7d4a1b', light: '#efb75a', line: '#2a1408' }
const LINEN = { mid: '#8a92a3', dark: '#565d70', light: '#c3c9d3', line: '#1c2130' } // the shirt you wake in
const DARK = '#141218'

export class Caretaker {
  constructor() {
    this.phase = 0
    this.lean = 0
    this.squash = 0
    this.hem = [0, 0, 0]
    this.hemV = [0, 0, 0]
    this.lift = 0
    this.scarf = Array.from({ length: 8 }, () => ({ x: 0, y: 0, px: 0, py: 0 }))
    this.init = false
    this.blink = 2
    this.breath = 0
    this.turn = 1
    this.look = 0
    this.pose = null // 'slate' | 'interact' | 'sleep' | 'sit'
    this.poseT = 0
    this.stepSide = 0
    this.C = OCHRE
    this.coat = true
    this.slate = true
  }
  /** What the Caretaker has on: {coat, slate}. */
  wear({ coat = true, slate = true }) { this.coat = coat; this.slate = slate; this.C = coat ? OCHRE : LINEN }
  /** Returns 'step' when a foot lands. */
  update(dt, p, wind = 0) {
    let ev = null
    this.breath += dt
    const run = Math.abs(p.vx) / 210
    const old = this.phase
    if (p.mode === 'ground') this.phase += Math.abs(p.vx) * dt / 27
    else if (p.mode === 'climb') this.phase = (p.climbPhase ?? 0) / 13
    else if (p.mode === 'swim') this.phase += dt * 5
    if (p.mode === 'ground' && run > 0.12 && Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI)) ev = 'step'
    if (p.mode === 'climb' && Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI)) ev = 'rung'
    this.turn = damp(this.turn, p.face, 16, dt)
    this.lean = damp(this.lean, clamp(p.vx / 210, -1.2, 1.2) * 0.17, 9, dt)
    if (p.events.some(e => e.type === 'jump')) this.squash = -0.22
    if (p.events.some(e => e.type === 'land')) this.squash = clamp(p.landing * 1.15, 0.1, 0.34)
    this.squash = damp(this.squash, 0, 11, dt)
    this.lift = damp(this.lift, p.mode === 'air' ? clamp(p.vy / 420, -0.7, 1) : 0, 9, dt)
    // Hem springs trail behind the motion.
    for (let i = 0; i < 3; i++) {
      const target = -p.vx * 0.034 * (0.7 + i * 0.25) + wind * 2 + Math.sin(this.breath * (1.3 + i * 0.4) + i) * 0.7
      this.hemV[i] += ((target - this.hem[i]) * 150 - this.hemV[i] * 13) * dt
      this.hem[i] += this.hemV[i] * dt
    }
    this.blink -= dt
    if (this.blink < -0.12) this.blink = 1.8 + Math.random() * 4
    this.sat = damp(this.sat ?? 0, this.pose === 'sit' || this.pose === 'sleep' ? 1 : 0, 7, dt) // blends sitting down and getting up
    this.poseT = this.pose ? Math.min(1, this.poseT + dt * 5) : Math.max(0, this.poseT - dt * 6)
    // Scarf: verlet rope pinned at the nape, in world space.
    const crouch = p.crouching ? 13 : 0
    const ax = p.cx - p.face * 4 + this.lean * 20
    const ay = p.feet - 31 + crouch + p.stepOffset
    if (!this.init) { for (const s of this.scarf) { s.x = s.px = ax; s.y = s.py = ay } this.init = true }
    if (Math.hypot(this.scarf[0].x - ax, this.scarf[0].y - ay) > 120) for (const s of this.scarf) { s.x = s.px = ax; s.y = s.py = ay }
    this.scarf.forEach((s, i) => {
      if (!i) { s.x = ax; s.y = ay; return }
      const vx = (s.x - s.px) * 0.93
      const vy = (s.y - s.py) * 0.93
      s.px = s.x; s.py = s.y
      s.x += vx + (-p.face * 26 + wind * 60 + Math.sin(this.breath * 5 + i * 0.9) * 26) * dt * dt * 7
      s.y += vy + (420 + Math.cos(this.breath * 4.2 + i * 1.1) * 130) * dt * dt
    })
    for (let k = 0; k < 4; k++) for (let i = 1; i < this.scarf.length; i++) {
      const a = this.scarf[i - 1]
      const b = this.scarf[i]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 0.001
      const m = (d - 3.6) / d
      if (i > 1) { a.x += dx * m * 0.5; a.y += dy * m * 0.5; b.x -= dx * m * 0.5; b.y -= dy * m * 0.5 } else { b.x -= dx * m; b.y -= dy * m }
    }
    return ev
  }

  draw(g, x, feet, p, th) {
    const t = this.breath
    const face = this.turn >= 0 ? 1 : -1
    const turnK = Math.max(0.35, Math.abs(this.turn))
    const run = p.mode === 'ground' ? clamp(Math.abs(p.vx) / 210, 0, 1) : 0
    const climbing = p.mode === 'climb'
    const swim = p.mode === 'swim'
    const ph = this.phase
    const lying = this.pose === 'sleep'
    const sit = this.sat ?? 0
    if (this.coat && !lying) this.drawScarf(g, th)
    g.save()
    g.translate(x, feet - sit * 9)
    if (lying) { g.translate(-22, -14); g.rotate(-1.5) }
    g.scale(1 + this.squash * 0.6, 1 - this.squash)
    g.scale(face * turnK, 1)
    g.rotate((climbing ? 0 : this.lean * face) + (swim ? 0.25 : 0))
    const crouch = p.crouching ? 1 : 0
    const bob = run ? Math.abs(Math.sin(ph)) * 2.2 * run : Math.sin(t * 1.9) * 0.5
    const hip = -15 + crouch * 6 - bob
    const sh = -31 + crouch * 13 - bob + Math.sin(t * 1.9 + 0.6) * 0.35
    // Legs
    const air = p.mode === 'air'
    const foot = s => {
      if (sit > 0.05 && !lying) return [(s ? 12 : 9) * sit, sit * 9]
      const a = ph + (s ? Math.PI : 0)
      if (climbing) return [s ? 3 : -3, -3 - (Math.sin(a) * 0.5 + 0.5) * 7]
      if (air) return s ? [lerp(5, 7, this.lift), lerp(-9, -2, clamp(this.lift + 0.5, 0, 1))] : [lerp(-7, -4, this.lift), lerp(-2, -4, clamp(this.lift + 0.5, 0, 1))]
      if (swim) return [-6 + Math.sin(a) * 4, -3 + Math.cos(a) * 3]
      return run > 0.05 ? [Math.cos(a) * 9.5 * run + 1, -Math.max(0, Math.sin(a)) * 7 * run] : [s ? 4 : -4, 0]
    }
    g.lineCap = g.lineJoin = 'round'
    for (const s of [1, 0]) {
      const [fx, fy] = foot(s)
      const hx = s ? 2 : -2
      const kx = (hx + fx) / 2 + 3 + crouch * 5
      const ky = (hip + fy) / 2 - 1
      g.strokeStyle = s ? '#0c0b10' : '#1d1a22'
      g.lineWidth = 5
      g.beginPath(); g.moveTo(hx, hip); g.quadraticCurveTo(kx, ky, fx, fy - 3); g.stroke()
      g.fillStyle = s ? '#17120f' : '#33251b'
      g.beginPath(); g.moveTo(fx - 3.6, fy - 5.5); g.lineTo(fx + 2.2, fy - 5.5); g.quadraticCurveTo(fx + 7, fy - 3, fx + 6.6, fy); g.lineTo(fx - 3.8, fy); g.closePath(); g.fill()
    }
    // Far sleeve
    const swing = climbing ? Math.sin(ph) * 6 : run ? Math.sin(ph) * 8 * run : Math.sin(t * 1.4) * 0.6
    const slate = this.pose === 'slate' ? this.poseT : 0
    const reach = this.pose === 'interact' ? Math.sin(this.poseT * Math.PI * 0.5) : 0
    this.sleeve(g, 3, sh + 4, climbing ? [6, sh - 6 - swing] : [lerp(4 - swing, 11, Math.max(slate, 0)), lerp(sh + 17, sh + 11, slate)], this.C.dark, 0.75)
    // Coat body
    const h = this.hem.map(v => v * face)
    const flare = (this.coat ? 1 : 0.72) + Math.max(0, -this.lift) * 0.1 + Math.max(0, this.lift) * 0.45
    const hemY = (this.coat ? -6.5 : -10.5) + crouch * 2.5 - Math.max(0, this.lift) * 7
    const back = [-11.5 * flare + h[2], hemY - 1 + Math.abs(h[2]) * -0.22]
    const mid = [h[1] * 0.8, hemY + 2]
    const front = [10.5 * flare + h[0] * 0.7, hemY]
    const body = () => {
      g.beginPath()
      g.moveTo(-6, sh - 1)
      g.bezierCurveTo(-11, sh + 7, -9 + h[2] * 0.3, hip, back[0], back[1])
      g.quadraticCurveTo((back[0] + mid[0]) / 2, back[1] + 3.4, mid[0], mid[1])
      g.quadraticCurveTo((front[0] + mid[0]) / 2, front[1] + 3.2, front[0], front[1])
      g.bezierCurveTo(8 + h[0] * 0.2, hip, 9, sh + 8, 6, sh - 1)
      g.closePath()
    }
    body()
    g.fillStyle = linear(g, -10, 0, 11, -4, [[0, this.C.dark], [0.42, this.C.mid], [0.85, this.C.light], [1, mix(this.C.light, th?.light ?? this.C.light, 0.4)]])
    g.fill()
    g.save()
    g.clip()
    g.fillStyle = linear(g, 0, sh, 0, 0, [alpha('#3a1c0c', 0), alpha('#3a1c0c', 0.55)])
    g.fillRect(-26, sh, 52, 44)
    g.strokeStyle = alpha('#4a270f', 0.65) // folds and seam
    g.lineWidth = 1
    g.beginPath(); g.moveTo(2, sh + 5); g.quadraticCurveTo(4, hip, 4 + h[0] * 0.5, 2); g.moveTo(-4, sh + 8); g.quadraticCurveTo(-6, hip, -5 + h[2] * 0.7, 2); g.stroke()
    if (this.coat) {
    g.fillStyle = '#5d3514'
    g.fillRect(-14, hip - 6.5, 30, 2.6) // belt
    g.fillStyle = '#f7d48a'
    g.fillRect(3.4, hip - 7, 3, 3.4)
    g.fillStyle = alpha(this.C.light, 0.5) // patch
    g.fillRect(-7.5, hip + 0.5, 4.6, 4.4)
    g.strokeStyle = alpha('#4a270f', 0.8); g.lineWidth = 0.6; g.setLineDash([1.2, 1]); g.strokeRect(-7.5, hip + 0.5, 4.6, 4.4); g.setLineDash([])
    }
    g.restore()
    body(); g.strokeStyle = alpha('#2a1408', 0.55); g.lineWidth = 0.9; g.stroke()
    // Strap and slate at the hip
    if (this.slate) { g.strokeStyle = '#33201a'; g.lineWidth = 1.7; line(g, 5, sh + 1, -7, hip + 1) }
    if (this.slate && slate < 0.5) { g.save(); g.translate(-8.5 + h[2] * 0.25, hip + 2); g.rotate(0.18 + h[2] * 0.02); slab(g, 0.92); g.restore() }
    // Hood
    if (this.coat) this.hood(g, sh, run, p, t); else this.head(g, sh, t)
    // Near sleeve, over everything
    if (slate > 0.02) { g.save(); g.translate(lerp(6, 12.5, slate), lerp(hip, sh + 9, slate)); g.rotate(-0.25); slab(g, 1.25); g.restore() }
    const hand = climbing ? [6.5, sh - 4 + swing] : [lerp(lerp(-1 + swing, 9.5, slate), 15, reach), lerp(lerp(sh + 18 - Math.abs(swing) * 0.3, sh + 13, slate), sh + 6, reach)]
    if (air && !slate) { hand[0] = lerp(-7, 8, clamp(this.lift + 0.5, 0, 1)); hand[1] = sh + lerp(15, 3, clamp(this.lift, 0, 1)) }
    this.sleeve(g, -2.5, sh + 4, hand, this.C.mid, 1)
    g.restore()
  }
  sleeve(g, x, y, [hx, hy], color, k) {
    const dx = hx - x
    const dy = hy - y
    const d = Math.hypot(dx, dy) || 1
    const nx = -dy / d
    const ny = dx / d
    g.fillStyle = linear(g, x, y, hx, hy, [color, mix(color, '#3a1c0c', 0.35)])
    g.beginPath()
    g.moveTo(x - nx * 3.4, y - ny * 3.4)
    g.quadraticCurveTo(x + dx * 0.5 - nx * 5, y + dy * 0.5 - ny * 5 + 1.5, hx - nx * 4.6, hy - ny * 4.6)
    g.quadraticCurveTo(hx + dx / d * 2.4, hy + dy / d * 2.4, hx + nx * 4.6, hy + ny * 4.6)
    g.quadraticCurveTo(x + dx * 0.5 + nx * 3.4, y + dy * 0.5 + ny * 3.4, x + nx * 3.4, y + ny * 3.4)
    g.closePath(); g.fill()
    g.strokeStyle = alpha('#2a1408', 0.5 * k); g.lineWidth = 0.8; g.stroke()
    g.strokeStyle = alpha(this.C.light, 0.7 * k); g.lineWidth = 1.2
    line(g, hx - nx * 4.2 - dx / d * 2, hy - ny * 4.2 - dy / d * 2, hx + nx * 4.2 - dx / d * 2, hy + ny * 4.2 - dy / d * 2)
  }
  hood(g, sh, run, p, t) {
    g.save()
    g.translate(0.5, sh - 1)
    g.rotate(-this.lean * 0.4 + (p.mode === 'air' ? -this.lift * 0.12 : Math.sin(t * 0.9) * 0.02) + this.look)
    const tip = [-10 - run * 3 + this.hem[1] * 0.22, -11 + Math.sin(t * 2 + this.phase) * 0.8 + run * 2]
    g.beginPath()
    g.moveTo(-7.5, 3)
    g.bezierCurveTo(-10.5, -5, tip[0] + 2, tip[1] + 3, tip[0], tip[1])
    g.bezierCurveTo(-7, -15.5, 1, -17, 5.5, -13)
    g.bezierCurveTo(10, -9.5, 10, -2, 7.5, 3)
    g.quadraticCurveTo(0, 6.2, -7.5, 3)
    g.closePath()
    g.fillStyle = linear(g, -9, -8, 9, -4, [[0, this.C.dark], [0.5, this.C.mid], [1, this.C.light]])
    g.fill()
    g.strokeStyle = alpha('#2a1408', 0.55); g.lineWidth = 0.9; g.stroke()
    g.fillStyle = DARK // the dark inside the hood
    g.beginPath(); g.ellipse(4.2, -5.2, 5, 6.6, -0.1, 0, TAU); g.fill()
    g.strokeStyle = alpha(this.C.light, 0.9); g.lineWidth = 1.3
    g.beginPath(); g.ellipse(4.2, -5.2, 5, 6.6, -0.1, -2.4, 1.5); g.stroke()
    const shut = this.blink < 0 || this.pose === 'sleep'
    g.fillStyle = '#ffeec2'
    for (const ex of [3.4, 7]) { if (shut) g.fillRect(ex - 1.1, -4.7, 2.2, 0.7); else { g.beginPath(); g.ellipse(ex, -5, 0.95, 1.55, 0, 0, TAU); g.fill() } }
    g.restore()
  }
  /** Bare-headed: dark hair on end, the same two small lights. */
  head(g, sh, t) {
    g.save()
    g.translate(1, sh - 1)
    g.rotate(-this.lean * 0.4 + Math.sin(t * 0.9) * 0.02 + this.look)
    g.fillStyle = '#17141b'
    g.beginPath(); g.ellipse(0.4, -6, 6.6, 7.4, 0, 0, TAU); g.fill()
    g.beginPath(); g.moveTo(-6, -7); for (const [x, y] of [[-10, -11], [-5.6, -11.5], [-7.4, -17], [-2.2, -13.4], [-0.6, -18.6], [2.4, -13.6], [6.4, -16], [6.4, -9]]) g.lineTo(x, y); g.closePath(); g.fill()
    g.strokeStyle = alpha('#c3c9d3', 0.35); g.lineWidth = 0.9; g.beginPath(); g.arc(0.4, -6, 6.6, -1.2, 0.5); g.stroke()
    const shut = this.blink < 0 || this.pose === 'sleep'
    g.fillStyle = '#ffeec2'
    for (const ex of [2.6, 5.4]) { if (shut) g.fillRect(ex - 1, -5.6, 2, 0.7); else { g.beginPath(); g.ellipse(ex, -5.9, 0.9, 1.4, 0, 0, TAU); g.fill() } }
    g.restore()
  }
  drawScarf(g, th) {
    const s = this.scarf
    if (!this.init) return
    g.save()
    g.lineCap = g.lineJoin = 'round'
    const path = o => { g.beginPath(); g.moveTo(s[0].x, s[0].y + o); for (let i = 1; i < s.length - 1; i++) g.quadraticCurveTo(s[i].x, s[i].y + o, (s[i].x + s[i + 1].x) / 2, (s[i].y + s[i + 1].y) / 2 + o); g.stroke() }
    g.strokeStyle = '#4d1713'; g.lineWidth = 5.2; path(0.8)
    g.strokeStyle = mix('#a8372a', th?.light ?? '#a8372a', 0.12); g.lineWidth = 3.4; path(-0.3)
    g.restore()
  }
}
function slab(g, k) {
  g.scale(k, k)
  g.fillStyle = '#20252e'; g.beginPath(); g.roundRect(-4.5, -5.5, 9, 11, 1.4); g.fill()
  g.fillStyle = '#4fe3d0'; g.globalAlpha *= 0.85; g.fillRect(-3.1, -4, 6.2, 7.2); g.globalAlpha /= 0.85
  g.strokeStyle = '#123a3a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-3, -1.8); g.lineTo(-0.4, 0.2); g.lineTo(3, -2.6); g.moveTo(-0.4, 0.2); g.lineTo(0.6, 3.2); g.stroke()
}
export const slateGlow = (g, x, y, k) => glow(g, x, y, 34, '#4fe3d0', 0.32 * k)
