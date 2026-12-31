// Broken Blueprint Factory: brick, soot and big dirty windows. The walls behind the line and the hall, and the machinery in front of them.
import { TAU, TILE, alpha, dot, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { mural, touches } from './mural.js'
import { defineProp, gear } from './props.js'

const T = TILE
const RUST = '#a8432f'
const AMBER = '#f08a3c'
const PALE = '#d8d2c4'
const IRON = '#574a43'
const BRICK = '#4a2a20'
const steel = (g, y0, y1, c = IRON) => linear(g, 0, y0, 0, y1, [shade(c, 0.28), c, shade(c, -0.55)])
const across = (g, x0, x1, c = IRON) => linear(g, x0, 0, x1, 0, [shade(c, -0.5), shade(c, 0.2), c, shade(c, -0.55)])
const text = (g, s, x, y, size, c, o = {}) => { g.font = `${o.weight ?? 700} ${size}px ${o.face ?? '"Arial Narrow", Impact, sans-serif'}`; g.textAlign = o.align ?? 'center'; g.fillStyle = c; g.fillText(s, x, y) }

function bricks(g, a, x, y, w, h, c = BRICK) {
  const x0 = Math.max(x, a.x - 30); const x1 = Math.min(x + w, a.x + a.w + 30); const y0 = Math.max(y, a.y - 14); const y1 = Math.min(y + h, a.y + a.h + 14)
  if (x1 <= x0 || y1 <= y0) return
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip()
  g.fillStyle = linear(g, 0, y, 0, y + h, [shade(c, -0.3), shade(c, -0.1), shade(c, -0.42)]); g.fillRect(x0, y0, x1 - x0, y1 - y0)
  for (let j = Math.floor(y0 / 12); j * 12 < y1; j++) for (let i = Math.floor(x0 / 28) - 1; i * 28 < x1; i++) {
    const n = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1
    const bx = i * 28 + (j % 2 ? 14 : 0)
    g.fillStyle = n < 0.55 ? `rgba(0,0,0,${n * 0.32})` : `rgba(255,150,100,${(n - 0.55) * 0.2})`; g.fillRect(bx, j * 12, 26.6, 10.6)
  }
  g.restore()
}
/** A tall window of small panes; the panes are left open to the sky behind the building, a few are broken or painted over. */
function panes(g, a, x, y, w, h, seed) {
  if (!touches(a, x, y, w, h, 20)) return
  const r = rng(seed)
  const n = Math.round(w / 26); const m = Math.round(h / 34)
  const pw = w / n; const ph = h / m
  g.fillStyle = '#160c09'; g.fillRect(x - 7, y - 7, w + 14, h + 14)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const k = r()
    const [px, py] = [x + i * pw + 1.5, y + j * ph + 1.5]
    if (k < 0.1) { g.fillStyle = '#2a1712'; g.fillRect(px, py, pw - 3, ph - 3); continue }
    g.clearRect(px, py, pw - 3, ph - 3)
    g.fillStyle = `rgba(255,176,102,${0.05 + k * 0.1})`; g.fillRect(px, py, pw - 3, ph - 3)
    if (k > 0.75) { g.fillStyle = 'rgba(20,8,4,.35)'; g.fillRect(px, py + ph * 0.5, pw - 3, ph * 0.5 - 3) }
    g.fillStyle = 'rgba(255,240,214,.1)'; poly(g, [[px, py], [px + pw * 0.45, py], [px, py + ph * 0.6]]); g.fill()
  }
  g.fillStyle = steel(g, y + h + 4, y + h + 14); g.fillRect(x - 14, y + h + 4, w + 28, 9)
}
function girder(g, x, y, w, h = 18) { g.fillStyle = steel(g, y, y + h, shade(IRON, -0.2)); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, y + 5, w, h - 10); g.strokeStyle = shade(IRON, -0.05); g.lineWidth = 2.4; for (let i = 0; i < w; i += h * 1.6) { line(g, x + i, y + h - 4, x + i + h * 0.8, y + 4); line(g, x + i + h * 0.8, y + 4, x + i + h * 1.6, y + h - 4) } }
const pillar = (g, x, y0, y1, w = 26) => { g.fillStyle = across(g, x - w / 2, x + w / 2, shade(IRON, -0.22)); g.fillRect(x - w / 2, y0, w, y1 - y0); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4, y0, 8, y1 - y0); g.fillStyle = alpha(PALE, 0.22); for (let y = y0 + 14; y < y1; y += 26) { dot(g, x - w / 2 + 4, y, 1.6); dot(g, x + w / 2 - 4, y, 1.6) } }

function wall(g, a) {
  const see = (x, y, w, h) => touches(a, x * T, y * T, w * T, h * T, 80)
  bricks(g, a, 0, 0, 126 * T, 32 * T)
  // The line: windows between iron pillars, a number over every place, bins underneath.
  if (see(0, 9, 84, 23)) {
    if (see(0, 9, 15, 11)) panes(g, a, 5.4 * T, 10 * T, 4.4 * T, 3 * T, 'locker')
    for (let n = 1; n <= 8; n++) {
      const x = (8 + n * 8) * T
      if (!touches(a, x - 40, 9 * T, 320, 23 * T)) continue
      panes(g, a, x + 22, 9.9 * T, 6 * T - 12, 4.6 * T, `line${n}`)
      pillar(g, x - 16, 9 * T, 32 * T)
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 80, 15.35 * T, 72, 62); text(g, String(n), x + 116, 15.35 * T + 53, 62, alpha(PALE, 0.42), { face: 'Impact, "Arial Black", sans-serif' })
      // Bin with everything that ever fell off
      const by = 29.6 * T
      const r = rng(`bin${n}`)
      g.fillStyle = steel(g, by, by + 80, RUST); poly(g, [[x + 20, by], [x + 212, by], [x + 196, by + 80], [x + 36, by + 80]])
      g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 20, by, 192, 6)
      for (let i = 0; i < 16; i++) { const px = x + 34 + r() * 160; const py = by - r() * 10; g.save(); g.translate(px, py); g.rotate(r.range(-1.4, 1.4)); g.fillStyle = r.pick(['#6f6259', '#8c5a3a', '#4c3f38']); g.fillRect(-6, -9, 12, 16); g.fillStyle = r() < 0.4 ? '#c9a46a' : '#241712'; g.fillRect(-4, -6, 8, 9); g.restore() }
      text(g, 'BIN', x + 116, by + 40, 22, 'rgba(20,8,4,.55)')
    }
    girder(g, 0, 9 * T, 84 * T, 22)
    if (a.y + a.h > 21 * T) { g.fillStyle = linear(g, 0, 21 * T, 0, 32 * T, ['rgba(10,4,2,0)', 'rgba(10,4,2,.55)', 'rgba(10,4,2,.3)']); g.fillRect(15 * T, 21 * T, 64 * T, 11 * T) }
  }
  // Lockers
  if (see(0, 14, 15, 7)) for (let i = 0; i < 4; i++) {
    const x = 0.55 * T + i * 34; const y = 16.6 * T
    g.fillStyle = linear(g, x, 0, x + 32, 0, [shade('#6a5a4e', -0.1), '#6a5a4e', shade('#6a5a4e', -0.35)]); g.fillRect(x, y, 32, 3.4 * T)
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.4; g.strokeRect(x + 0.7, y + 0.7, 30.6, 3.4 * T - 1.4)
    for (let j = 0; j < 4; j++) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 8, y + 9 + j * 5, 16, 2) }
    text(g, String(i + 1), x + 10, y + 44, 13, 'rgba(20,10,6,.7)'); g.strokeStyle = RUST; g.lineWidth = 2; line(g, x + 4, y + 40, x + 16, y + 38); if (i > 1) text(g, String(i), x + 22, y + 44, 13, alpha(RUST, 0.95))
    g.save(); g.translate(x + 16, y + 66); g.rotate(-0.1); text(g, ['Hob', 'Edda', 'Bett', 'Wick'][i], 0, 0, 13, 'rgba(240,234,220,.88)', { face: '"Segoe Print", "Bradley Hand", cursive', weight: 600 }); g.restore()
    g.fillStyle = '#c9a46a'; dot(g, x + 27, y + 56, 1.8)
  }
  // Hall: four people wide and three storeys high.
  if (see(84, 0, 42, 26)) {
    panes(g, a, 85.6 * T, 2 * T, 3.3 * T, 12 * T, 'hall1'); panes(g, a, 96.6 * T, 12.6 * T, 5.6 * T, 9 * T, 'hall2'); panes(g, a, 105.7 * T, 7 * T, 3.6 * T, 3 * T, 'attic')
    for (const x of [84.5, 97.6, 112.6]) pillar(g, x * T, 0, 26 * T, 30)
    girder(g, 84 * T, 0, 42 * T, 26); girder(g, 84 * T, 18.2 * T, 4.6 * T, 14)
    // Furnace: what all the light in here comes from
    const fx = 105.8 * T
    if (touches(a, fx - 120, 18 * T, 260, 9 * T)) {
      g.fillStyle = across(g, fx - 92, fx + 92, '#3a2a24'); g.beginPath(); g.moveTo(fx - 92, 26 * T); g.lineTo(fx - 92, 21.4 * T); g.quadraticCurveTo(fx, 17.8 * T, fx + 92, 21.4 * T); g.lineTo(fx + 92, 26 * T); g.fill()
      g.fillRect(fx - 20, 12 * T, 40, 8 * T); for (let i = 0; i < 9; i++) { g.fillStyle = alpha(PALE, 0.25); dot(g, fx - 80 + i * 20, 21.6 * T + Math.abs(i - 4) * 3, 2.4) }
      g.fillStyle = '#120806'; rr(g, fx - 52, 22.6 * T, 104, 78, 10); g.fill()
      text(g, 'NO. 1', fx, 22.2 * T, 13, alpha(PALE, 0.6))
    }
    // Dock: the big door stands open on the night
    const dx = 117.2 * T
    if (touches(a, dx - 20, 3 * T, 8 * T, 9 * T)) {
      g.fillStyle = '#160c09'; g.fillRect(dx - 10, 3.6 * T - 10, 6.9 * T + 20, 7.4 * T + 10); g.clearRect(dx, 3.6 * T, 6.9 * T, 7.4 * T)
      g.fillStyle = steel(g, 2.6 * T, 3.5 * T, RUST); g.fillRect(dx - 14, 2.5 * T, 6.9 * T + 28, 34); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(dx - 14, 2.5 * T + 5 + i * 6, 6.9 * T + 28, 1.6) }
      text(g, 'GOODS OUT', dx + 3.45 * T, 2.2 * T, 20, alpha(PALE, 0.6))
    }
  }
}
/** Half-made lamps on their way round, wheels, and the fire. */
function living(g, view, w) {
  const t = w.t * (w.pace ?? 1)
  const near = (x, m = 100) => x > view.x - m && x < view.x + view.w + m
  // Wheels behind the walkways
  for (const [x, y, r, v] of [[19.5, 25, 74, 0.5], [22.9, 27.2, 44, -0.86], [43, 24.6, 58, 0.6], [46.2, 26.8, 72, -0.48], [67.4, 25.4, 80, 0.44], [71.3, 27.4, 42, -0.85], [87.2, 21.6, 40, 0.5]]) if (near(x * T)) gear(g, x * T, y * T, r, Math.round(r / 6), t * v, shade(IRON, -0.66))
  // The chain: hooks with lamps at every stage of being made, always going round
  const y = 14.55 * T
  const step = 116
  if (view.x < 84 * T && view.y < y + 60 && view.y + view.h > y - 40) {
    g.strokeStyle = '#1b100c'; g.lineWidth = 3; line(g, Math.max(0, view.x), y, Math.min(84 * T, view.x + view.w), y)
    const o = (t * 34) % step
    for (let x = Math.floor(view.x / step) * step - step; x < view.x + view.w + step; x += step) {
      const px = x + o
      if (px < 13 * T || px > 83.4 * T) continue
      const stage = Math.min(3, Math.max(0, Math.floor((px / T - 13) / 18)))
      g.strokeStyle = '#1b100c'; g.lineWidth = 2; line(g, px, y, px, y + 12)
      const sw = Math.sin(t * 2 + x) * 0.05
      g.save(); g.translate(px, y + 12); g.rotate(sw); g.fillStyle = '#231510'
      if (stage > 0) { poly(g, [[-9, 6], [0, 0], [9, 6]]); g.fill() } g.fillRect(-6, 22, 12, 3); if (stage > 1) { g.fillRect(-7, 6, 2, 17); g.fillRect(5, 6, 2, 17) }
      if (stage > 2) { g.fillStyle = alpha('#ffc36a', 0.75); g.fillRect(-4, 9, 8, 12) }
      g.restore()
    }
  }
  const fx = 105.8 * T
  if (near(fx, 160)) { const k = 0.8 + 0.2 * Math.sin(t * 7) * Math.sin(t * 3.1); g.fillStyle = linear(g, 0, 22.7 * T, 0, 25 * T, [alpha(AMBER, 0.55 * k), alpha('#ffd27a', 0.95 * k), '#fff0c4']); rr(g, fx - 46, 22.8 * T, 92, 66, 8); g.fill(); g.fillStyle = '#1b100c'; for (let i = -3; i <= 3; i++) g.fillRect(fx + i * 13 - 2, 22.7 * T, 4, 72) }
}
export const factoryWall = mural(wall, living)

/** What holds here is not moss but louvres of iron and glass: they hang open in the dark and close under a lamp. */
export function louvres(g, l, w) {
  const { x, y, w: ww, k } = l
  const n = Math.max(1, Math.round(ww / 16))
  const s = ww / n
  g.strokeStyle = shade(IRON, -0.45); g.lineWidth = 3; line(g, x, y + 9, x + ww, y + 9)
  g.fillStyle = shade(IRON, -0.3); for (let i = 0; i <= ww; i += 32) g.fillRect(x + i - 1.5, y + 6, 3, 9)
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * s
    const q = (1 - k) * (1.22 + Math.sin(w.t * 1.3 + i * 0.9 + x) * 0.07 * (1 - k))
    g.save(); g.translate(cx, y + 4); g.rotate(q)
    g.fillStyle = steel(g, -4, 5, mix('#4c4038', '#8c7a66', k)); g.fillRect(-s / 2 + 0.6, -4, s - 1.2, 8)
    g.fillStyle = mix('#2a1c16', '#ffc36a', k); g.fillRect(-s / 2 + 3, -2.2, s - 6, 4.4)
    g.fillStyle = alpha(mix('#8c7a66', '#ffe9b8', k), 0.35 + 0.6 * k); g.fillRect(-s / 2 + 0.6, -4, s - 1.2, 1.3)
    g.restore()
  }
}

// ---------------------------------------------------------------- props (x, y = foot)
defineProp('f-poster', (g, p) => {
  const { x, y } = p
  g.save(); g.translate(x, y); g.rotate(p.tilt ?? -0.02)
  g.fillStyle = '#d6c39a'; g.fillRect(-32, -78, 64, 74); g.fillStyle = RUST; g.fillRect(-32, -78, 64, 17); text(g, 'SAFETY', 0, -65, 12, '#f3e9d2'); text(g, 'DAYS SINCE LAST', 0, -51, 6.8, '#3a221a'); text(g, 'RENUMBERING', 0, -42, 7.6, '#3a221a'); text(g, '0', 0, -12, 32, RUST)
  g.fillStyle = 'rgba(60,30,16,.28)'; poly(g, [[32, -4], [18, -4], [32, -18]]); g.fill(); g.restore()
})
defineProp('f-notice', (g, p) => { const { x, y } = p; g.fillStyle = '#5a3a26'; g.fillRect(x - 17, y - 66, 34, 28); for (const [a, b, c, q] of [[-13, -63, '#e2d8bf', -0.05], [2, -61, '#d3c09a', 0.07]]) { g.save(); g.translate(x + a, y + b); g.rotate(q); g.fillStyle = c; g.fillRect(0, 0, 12, 19); g.fillStyle = 'rgba(50,30,20,.6)'; for (let i = 0; i < 5; i++) g.fillRect(2, 3 + i * 3, 8 - (i % 3) * 2, 1); g.restore() } })
defineProp('f-lamp', (g, p, th, t) => { const { x, y } = p; const ly = y + p.len; g.strokeStyle = '#1b100c'; g.lineWidth = 2; line(g, x, y, x, ly - 8); g.fillStyle = steel(g, ly - 9, ly + 2); poly(g, [[x - 5, ly - 9], [x + 5, ly - 9], [x + 17, ly + 2], [x - 17, ly + 2]]); g.fill(); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, ly + 4, 20 + Math.sin(t * 5 + x), '#ffb066', 0.6); g.restore() }, { live: true, w: 50, h: 10, below: 200, light: p => ({ x: p.x, y: p.y + p.len + 8, r: p.r ?? 190, color: '#ffab5e', power: 0.55, flicker: 0.04, glow: 0.1 }) })
defineProp('f-fire', () => {}, { live: true, w: 60, h: 60, light: p => ({ x: p.x, y: p.y - 40, r: 260, color: '#ff8a3a', power: 0.6, flicker: 0.16, glow: 0.22 }) })
/** Hook with its owner's name, how far they want to see, and a chalk line to the shelf that is theirs. */
defineProp('f-hook', (g, p) => {
  const { x, y } = p
  if (p.shelf) { g.setLineDash([3, 7]); g.strokeStyle = 'rgba(240,234,220,.3)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(p.shelf[0] * T, p.shelf[1] * T); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(p.shelf[0] * T, p.shelf[1] * T, 4, 0, TAU); g.stroke() }
  g.fillStyle = steel(g, y - 14, y - 6); g.fillRect(x - 3, y - 14, 6, 9); g.strokeStyle = shade(IRON, 0.1); g.lineWidth = 3; g.beginPath(); g.arc(x, y - 3, 5, -1.2, 2.6); g.stroke()
  const w = p.name.length * 9 + (p.reach ? 22 : 14)
  const py = y - 34
  g.fillStyle = linear(g, 0, py, 0, py + 20, ['#c9a463', '#96713c', '#5d4222']); rr(g, x - w / 2, py, w, 20, 2); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.stroke()
  g.fillStyle = 'rgba(0,0,0,.45)'; dot(g, x - w / 2 + 4, py + 10, 1.3); dot(g, x + w / 2 - 4, py + 10, 1.3)
  if (p.reach) { text(g, p.name, x - 7, py + 14.4, 12, '#2a170c'); text(g, String(p.reach), x + w / 2 - 14, py + 15, 14, '#6e1f12') } else { text(g, p.name, x, py + 14.4, 12, '#2a170c'); g.fillStyle = 'rgba(216,190,140,.55)'; g.fillRect(x + w / 2 - 6, py + 3, 9, 13) } // the figure is worn away by a thumb
}, { w: 130, h: 60, below: 400 })
/** One shelf, forty lamps, all of them nearly right. */
defineProp('f-forty', (g, p) => {
  const { x, y } = p
  g.fillStyle = shade('#5a3a26', -0.3); g.fillRect(x - 38, y - 114, 76, 114)
  const r = rng('forty')
  for (let j = 0; j < 5; j++) { const yy = y - 6 - j * 22; g.fillStyle = '#6b4630'; g.fillRect(x - 40, yy, 80, 3.4); for (let i = 0; i < 8; i++) { const px = x - 34 + i * 9.7; g.save(); g.translate(px, yy); g.rotate(r.range(-0.06, 0.06)); g.fillStyle = r.pick(['#8c7055', '#7c614a', '#9a7c5c']); g.fillRect(-3.6, -13, 7.2, 13); g.fillStyle = alpha('#ffc36a', r.range(0.15, 0.4)); g.fillRect(-2.2, -10, 4.4, 7); g.fillStyle = '#5a463a'; poly(g, [[-4.6, -12.6], [0, -16.4], [4.6, -12.6]]); g.fill(); g.restore() } }
  g.fillStyle = '#d6c39a'; g.fillRect(x - 24, y - 130, 48, 14); text(g, 'TAMSIN', x, y - 119.5, 11, '#4a2418')
}, { w: 120, h: 140 })
defineProp('f-lectern', (g, p) => { const { x, y } = p; g.fillStyle = '#5a3a26'; g.fillRect(x - 3, y - 30, 6, 30); g.fillRect(x - 10, y - 4, 20, 4); g.save(); g.translate(x, y - 34); g.rotate(-0.2); g.fillStyle = '#6b4630'; g.fillRect(-17, -2, 34, 5); g.fillStyle = '#e2d8bf'; g.fillRect(-15, -5, 14, 4); g.fillRect(1, -5, 14, 4); g.restore() })
defineProp('f-order', (g, p) => { const { x, y } = p; g.fillStyle = '#5a3a26'; g.fillRect(x - 20, y - 74, 40, 52); g.fillStyle = '#e6dcc4'; g.fillRect(x - 14, y - 70, 28, 45); g.fillStyle = '#8a6b3a'; g.fillRect(x - 6, y - 74, 12, 6); g.fillStyle = 'rgba(50,30,20,.62)'; for (let i = 0; i < 12; i++) g.fillRect(x - 11, y - 62 + i * 3, 10 + ((i * 7) % 11), 1); text(g, '37', x + 7, y - 28, 9, RUST) })
defineProp('f-crate', (g, p) => {
  const { x, y } = p
  g.fillStyle = linear(g, 0, y - 62, 0, y, ['#9a6c42', '#5d3d24']); g.fillRect(x - 42, y - 60, 84, 60); g.strokeStyle = '#3a2414'; g.lineWidth = 2; g.strokeRect(x - 41, y - 59, 82, 58); for (const d of [-20, 0, 20]) line(g, x + d, y - 59, x + d, y - 1); g.fillStyle = '#7a5232'; g.fillRect(x - 43, y - 50, 86, 8); g.fillRect(x - 43, y - 14, 86, 8)
  g.fillStyle = '#e2d8bf'; g.save(); g.translate(x, y - 27); g.rotate(-0.03); g.fillRect(-29, -12, 58, 23); text(g, '37 PIECES', 0, -3, 9, '#4a2418'); g.fillStyle = 'rgba(74,36,24,.35)'; g.fillRect(-23, 4, 46, 1.2); text(g, 'to:', -20, 3, 7, '#4a2418'); g.restore()
  g.save(); g.translate(x + 14, y - 46); g.rotate(-0.22); g.strokeStyle = alpha(RUST, 0.9); g.lineWidth = 1.6; g.strokeRect(-24, -7, 48, 13); text(g, 'NO SUCH ADDRESS', 0, 2.4, 6, alpha(RUST, 0.95)); g.restore()
}, { w: 100, h: 80 })
/** Number stamped on whoever stood under a stamper. Drawn over the player, wears off. */
defineProp('f-mark', () => {}, { live: true, w: 4000, h: 1400, glint(g, p, th, t, w) {
  const m = w.stamped
  if (!m || w.t > m.until || w.hidePlayer) return
  const q = w.player
  g.globalAlpha = smooth((m.until - w.t) / 2)
  g.translate(q.cx, q.feet - 23); g.rotate(-0.1); g.fillStyle = 'rgba(24,10,6,.72)'; rr(g, -12, -7, 24, 13, 2); g.fill(); text(g, `No.${m.n}`, 0, 3.4, 9, '#ffcf8a')
} })
/** The record of the Correction: brass, short, and one line of it left blank. */
defineProp('f-record', () => {}, { live: true, w: 300, h: 200, glint(g, p, th, t, w) {
  const at = w.recordAt
  if (at === undefined) return
  const age = w.t - at
  if (age < 0 || age > 13) return
  g.globalAlpha = smooth(age * 2) * smooth((13 - age) / 1.2)
  g.translate(p.x, p.y + (1 - smooth(age * 1.6)) * 14)
  g.fillStyle = linear(g, 0, -62, 0, 62, ['#d9b46a', '#a57f42', '#6b4d25']); rr(g, -124, -62, 248, 124, 5); g.fill(); g.strokeStyle = 'rgba(40,20,8,.8)'; g.lineWidth = 1.4; g.strokeRect(-117, -55, 234, 110)
  const rows = [['Operation', 'apply'], ['Who', 'thole@core'], ['Approved', 'automatically'], ['Read by', '']]
  rows.forEach(([a, b], i) => { const k = smooth((age - 0.4 - i * 0.55) * 3); if (k <= 0) return; g.fillStyle = alpha('#2a170c', k); g.textAlign = 'left'; g.font = '600 14px Georgia, serif'; g.fillText(`${a}:`, -102, -28 + i * 24); g.font = '600 14px ui-monospace, Menlo, monospace'; g.fillText(b, -14, -28 + i * 24); if (!b) { g.fillRect(-14, -26 + i * 24, 110, 1.2) } })
} })

export { radial }
