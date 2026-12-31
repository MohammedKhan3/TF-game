// Words over holograms. Everything that wants to be written over a plan is collected during a frame and then given a place in which it
// covers no other label, no bubble, no remark, not the quest and, if there is room, no structure either. A label that had to move keeps
// a thin line to the thing it is about. Units here are view units (540 high), not world pixels.
import { alpha, clamp, damp, rr } from '../engine/util.js'

const FONT = '600 11px ui-monospace, Menlo, Consolas, monospace'
const GAP = 4
const MARGIN = 6
const FAR = 330 // nothing moves further than this
const shared = (a, b, m = 0) => Math.max(0, Math.min(a.x + a.w, b.x + b.w + m) - Math.max(a.x, b.x - m)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h + m) - Math.max(a.y, b.y - m))
/** Offsets around a wished place, nearest first. */
const RING = []
for (let x = -13; x <= 13; x++) for (let y = -24; y <= 24; y++) { const d = Math.hypot(x * 24, y * 13); if (d && d <= FAR) RING.push([x * 24, y * 13, d]) }
RING.sort((a, b) => a[2] - b[2])

export class Labels {
  constructor() { this.memory = new Map(); this.list = []; this.placed = [] }
  /** scale: CSS pixels per view unit. Letters are never smaller than 9.5 CSS pixels, whatever the screen. */
  begin(cam, scale = 1) { this.list = []; this.cam = cam; this.s = Math.max(1, cam.zoom, 9.5 / 11 / scale) }
  /** World point -> view point. */
  view(x, y) { const c = this.cam; return [(x - c.x) * c.zoom, (y - c.y) * c.zoom] }
  /**
   * id: stays the same from frame to frame. at: world point the label is about. rows: lines of text. color. want(w, h) -> world point of the
   * middle of the label's lower edge; `w` and `h` are its size in world pixels. small: a word beside a thing, not a box with a heading.
   */
  add(g, { id, at, rows, color, want, small = false, k = 1, stem = false }) {
    const { s, cam } = this
    g.save(); g.font = FONT
    const w = (Math.max(...rows.map(r => g.measureText(r).width)) + (small ? 10 : 18)) * s
    g.restore()
    const h = (small ? 15 : rows.length * 15 + 9) * s
    const [px, py] = this.view(...want(w / cam.zoom, h / cam.zoom))
    this.list.push({ id, rows, color, small, k, stem, w, h, at: this.view(...at), x: px - w / 2, y: py - h })
  }
  /** avoid: view rectangles nothing may touch. soft: [{x, y, w, h, k}] better left free. */
  layout(dt, { w: W, free, avoid = [], soft = [], still = false }) {
    this.placed = []
    const lo = MARGIN
    const cost = (l, x, y) => {
      const r = { x, y, w: l.w, h: l.h }
      if (x < lo - 0.5 || y < lo - 0.5 || x + l.w > W - lo + 0.5 || y + l.h > free - lo + 0.5) return Infinity
      for (const a of avoid) if (shared(r, a, GAP)) return Infinity
      for (const p of this.placed) if (shared(r, p, GAP)) return Infinity
      let n = 0
      for (const q of soft) n += shared(r, q) * q.k
      return n
    }
    const seen = new Set()
    const crowd = this.list.filter(l => !l.small).length > 6 // a whole world in one plan: only what is in view is named, and only where there is room
    // Headings first, then the small words; from the top down, so that the order does not depend on the page.
    for (const l of [...this.list].sort((a, b) => a.small - b.small || a.y - b.y || a.x - b.x)) {
      seen.add(l.id)
      if (crowd && !l.small && (l.at[0] < -20 || l.at[0] > W + 20 || l.at[1] < -20 || l.at[1] > free + 20)) continue
      const home = { x: clamp(l.x, lo, Math.max(lo, W - lo - l.w)), y: clamp(l.y, lo, Math.max(lo, free - lo - l.h)) }
      const m = this.memory.get(l.id)
      const old = m && cost(l, home.x + m.dx, home.y + m.dy)
      let best = { dx: 0, dy: 0, n: cost(l, home.x, home.y) }
      // What was good a moment ago stays, unless the wished place has become free or something now stands in the way.
      if (best.n > 1 && m && old <= m.n + 40) best = { dx: m.dx, dy: m.dy, n: old }
      else if (best.n > 1) for (const [dx, dy, d] of RING) { if (d >= best.n) break; if (l.small && d > 70 * this.s) break; const n = cost(l, home.x + dx, home.y + dy) + d; if (n < best.n) best = { dx, dy, n } }
      const lost = best.n === Infinity || (l.small && Math.hypot(best.dx, best.dy) > 70 * this.s) // far from its thing a small word says nothing
      const now = { x: home.x + best.dx, y: home.y + best.dy }
      const p = m && !still && !m.lost ? { ox: damp(m.ox, best.dx, 14, dt), oy: damp(m.oy, best.dy, 14, dt) } : { ox: best.dx, oy: best.dy }
      this.memory.set(l.id, { dx: best.dx, dy: best.dy, n: Math.max(best.n, 0), lost, ...p })
      if (lost && (l.small || crowd)) continue // no room for a small word: the drawing says it too
      this.placed.push({ ...now, w: l.w, h: l.h, id: l.id, lost, l, dx: home.x + p.ox, dy: home.y + p.oy })
    }
    for (const id of this.memory.keys()) if (!seen.has(id)) this.memory.delete(id)
  }
  draw(g) {
    const { s } = this
    g.save(); g.font = FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    for (const { l, dx: x, dy: y } of this.placed) {
      const [ax, ay] = l.at
      const moved = Math.hypot(x - l.x, y - l.y) > 9 * s
      if (!moved && !l.stem) continue
      const ex = clamp(ax, x, x + l.w); const ey = clamp(ay, y, y + l.h)
      if (Math.hypot(ax - ex, ay - ey) < 5) continue
      g.globalAlpha = l.k; g.strokeStyle = 'rgba(5,12,18,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ax, ay); g.stroke()
      g.strokeStyle = alpha(l.color, 0.75); g.lineWidth = 1.1; g.stroke()
      if (moved) { g.fillStyle = l.color; g.beginPath(); g.arc(ax, ay, 2.2, 0, 7); g.fill() }
    }
    for (const { l, dx, dy } of this.placed) {
      g.save(); g.globalAlpha = l.k; g.translate(dx, dy); g.scale(s, s)
      const w = l.w / s; const h = l.h / s
      g.fillStyle = 'rgba(5,12,18,.86)'
      if (l.small) { g.fillRect(0, 0, w, h); g.fillStyle = l.color; g.fillText(l.rows[0], 5, 11) } else {
        rr(g, 0, 0, w, h, 3); g.fill(); g.strokeStyle = alpha(l.color, 0.8); g.lineWidth = 1; g.stroke()
        g.fillStyle = l.color; g.fillRect(0, 0, 3, h)
        l.rows.forEach((x, i) => { g.fillStyle = i ? '#dfeaf0' : l.color; g.fillText(x, 10, 16 + i * 15) })
      }
      g.restore()
    }
    g.restore()
  }
}
