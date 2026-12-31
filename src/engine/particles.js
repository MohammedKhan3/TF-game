// Two systems: weather (fixed count, wraps around the view) and bursts (short-lived world particles).
import { TAU, alpha, glowSprite, rng } from './util.js'

const WEATHER = {
  ash: { n: 90, size: [0.7, 2], fall: [10, 26], sway: 14, alpha: 0.5, color: '#d8dce4', wind: -14 },
  snow: { n: 130, size: [0.8, 2.4], fall: [22, 50], sway: 18, alpha: 0.75, color: '#eef5fb', wind: -20 },
  dust: { n: 60, size: [0.6, 1.6], fall: [-3, 5], sway: 9, alpha: 0.4, color: '#f3e3c2', wind: 3 },
  spores: { n: 80, size: [0.9, 2.3], fall: [-14, -3], sway: 22, alpha: 0.85, color: '#9fd8b4', wind: 5, glow: 6, pulse: true },
  embers: { n: 60, size: [0.8, 2], fall: [-52, -18], sway: 16, alpha: 0.95, color: '#ff9a4a', wind: 10, glow: 5, pulse: true },
  motes: { n: 55, size: [0.7, 1.7], fall: [-7, 6], sway: 14, alpha: 0.8, color: '#5fd0c5', wind: 0, glow: 5, pulse: true },
  petals: { n: 44, size: [1.4, 2.8], fall: [16, 34], sway: 30, alpha: 0.8, color: '#d05060', wind: -28 },
  rain: { n: 150, size: [0.7, 1.2], fall: [560, 760], sway: 0, alpha: 0.28, color: '#b8cbe0', wind: -90, streak: 14 },
}

export class Weather {
  constructor(kind, o = {}) {
    const d = { ...WEATHER[kind], ...o }
    this.d = d
    const r = rng(kind)
    this.items = Array.from({ length: Math.round(d.n * (o.density ?? 1)) }, () => ({ x: r(), y: r(), z: r.range(0.45, 1.5), s: r.range(...d.size), v: r.range(...d.fall), p: r() * TAU, f: r.range(0.3, 1.1) }))
    this.t = 0
    this.pulse = 0
  }
  update(dt) { this.t += dt; this.pulse = Math.max(0, this.pulse - dt * 1.4) }
  /** Draws in view space; `front` selects the near half so that some pass before the player. */
  draw(g, cam, front) {
    const d = this.d
    const w = cam.w
    const h = cam.h
    const span = w + 80
    const vspan = h + 80
    g.save()
    g.fillStyle = d.color
    if (d.streak) { g.strokeStyle = alpha(d.color, d.alpha); g.lineWidth = 1; g.beginPath() }
    for (const p of this.items) {
      if ((p.z > 1) !== front) continue
      const x = ((((p.x * span + (d.wind * this.t + Math.sin(this.t * p.f + p.p) * d.sway) * p.z - cam.x * p.z * 0.9) % span) + span) % span) - 40
      const y = ((((p.y * vspan + p.v * this.t * p.z - cam.y * p.z * 0.9) % vspan) + vspan) % vspan) - 40
      if (d.streak) { g.moveTo(x, y); g.lineTo(x + d.wind * 0.03, y + d.streak * p.z); continue }
      const pu = d.pulse ? 0.45 + 0.55 * Math.sin(this.t * 1.7 * p.f + p.p) ** 2 + this.pulse : 1
      g.globalAlpha = Math.min(1, d.alpha * pu * (front ? 1 : 0.65))
      const s = p.s * p.z
      if (d.glow) { const r = s * d.glow * (0.8 + this.pulse); g.globalCompositeOperation = 'lighter'; g.drawImage(glowSprite(d.color), x - r, y - r, r * 2, r * 2) }
      g.beginPath()
      if (s > 1.5 && !d.glow) g.ellipse(x, y, s, s * 0.62, p.p + this.t * p.f, 0, TAU)
      else g.arc(x, y, s * (d.glow ? 0.62 : 1), 0, TAU)
      g.fill()
    }
    if (d.streak) g.stroke()
    g.restore()
  }
}

export class Bursts {
  constructor() { this.list = [] }
  add(p) { if (this.list.length < 700) this.list.push({ vx: 0, vy: 0, g: 0, life: 0.6, t: 0, size: 2, color: '#fff', drag: 0, kind: 'dot', ...p }) }
  dust(x, y, n = 6, color = '#b9b4ac', power = 1) {
    for (let i = 0; i < n; i++) this.add({ kind: 'puff', x: x + (Math.random() - 0.5) * 14, y: y - Math.random() * 3, vx: (Math.random() - 0.5) * 70 * power, vy: -Math.random() * 24 * power, drag: 3, g: -6, life: 0.4 + Math.random() * 0.4, size: 3 + Math.random() * 4, color })
  }
  sparks(x, y, n = 12, color = '#ffd38a', power = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU; const v = (60 + Math.random() * 170) * power; this.add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50 * power, g: 420, drag: 1.2, life: 0.25 + Math.random() * 0.5, size: 1.4, color }) }
  }
  motes(x, y, w, h, n = 10, color = '#7ff0e0', up = 1) {
    for (let i = 0; i < n; i++) this.add({ kind: 'glow', x: x + Math.random() * w, y: y + Math.random() * h, vx: (Math.random() - 0.5) * 20, vy: -(10 + Math.random() * 45) * up, drag: 0.5, life: 0.6 + Math.random() * 1.1, size: 3 + Math.random() * 5, color })
  }
  splash(x, y, n = 14, color = '#a8e6e2') { for (let i = 0; i < n; i++) this.add({ kind: 'dot', x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 130, vy: -60 - Math.random() * 170, g: 620, life: 0.55, size: 1 + Math.random() * 1.7, color }) }
  shard(o) { this.add({ kind: 'shard', g: 260, life: 0.8, ...o }) }
  update(dt) {
    let n = 0
    for (const p of this.list) {
      p.t += dt
      if (p.t >= p.life) continue
      const d = Math.exp(-p.drag * dt)
      p.vx *= d
      p.vy = p.vy * d + p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      this.list[n++] = p
    }
    this.list.length = n
  }
  draw(g, glowPass) {
    if (!this.list.length) return
    g.save()
    if (glowPass) g.globalCompositeOperation = 'lighter'
    for (const p of this.list) {
      const lit = p.kind === 'glow' || p.kind === 'spark'
      if (lit !== glowPass) continue
      const k = 1 - p.t / p.life
      if (p.kind === 'puff') { g.globalAlpha = 0.34 * k; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size * (1.7 - k * 0.8), 0, TAU); g.fill() } else if (p.kind === 'glow') { const r = p.size * (0.5 + k); g.globalAlpha = k; g.drawImage(glowSprite(p.color), p.x - r, p.y - r, r * 2, r * 2) } else if (p.kind === 'spark') {
        g.globalAlpha = k
        g.strokeStyle = p.color
        g.lineWidth = p.size
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028); g.stroke()
      } else if (p.kind === 'shard') { g.save(); g.globalAlpha = k; g.translate(p.x, p.y); g.rotate(p.t * (p.spin ?? 6)); g.fillStyle = p.color; g.fillRect(-p.size, -p.size / 2, p.size * 2, p.size); g.restore() } else { g.globalAlpha = Math.min(1, k * 2); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.fill() }
    }
    g.restore()
  }
}
