// Dressing of the Module Citadel: white, exact, and four times the same. One drawing paints every wing; only the ground differs, and one clock.
import { TAU, TILE, alpha, clamp, dot, fractal, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { STRUCTURES, defineStructure } from '../structures.js'
import { mural, touches } from './mural.js'
import { drawPerson } from './people.js'
import { defineProp } from './props.js'

const T = TILE
const SERIF = '"Iowan Old Style", Palatino, Georgia, serif'
const WHITE = '#f4f1ea'
const COOL = '#9aa5b1'
const INK = '#2d3e50'
const RED = '#c1121f'
/** Left edge of each tower and its ground line, in tiles. */
export const WINGS = [{ id: 'north', x: 16, y: 28 }, { id: 'east', x: 46, y: 26 }, { id: 'south', x: 76, y: 24 }, { id: 'west', x: 106, y: 27 }]
const arch = (g, x, y, w, h) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h + w / 2); g.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y); g.closePath() }

/** One wing, as drawn. It is painted in the colours of distance, so that what can be touched stands out in front of it. */
function facade(g, x0, y0, wrong) {
  const x = x0 - 3 * T; const w = 14 * T; const top = y0 - 10.2 * T
  g.fillStyle = linear(g, 0, top, 0, y0 + 120, ['#dfe1de', '#ccd2d4', '#aab5bd']); g.fillRect(x, top, w, y0 - top + 6 * T)
  g.fillStyle = linear(g, x, 0, x + w, 0, [alpha('#ffffff', 0.35), alpha('#ffffff', 0), alpha('#5a6c7c', 0.22)]); g.fillRect(x, top, w, y0 - top + 6 * T)
  // Coursing
  g.strokeStyle = alpha('#7b8c9a', 0.22); g.lineWidth = 1; for (let y = y0; y > top; y -= 26) line(g, x, y, x + w, y)
  // Cornice, balustrade, finials
  g.fillStyle = '#eceae4'; g.fillRect(x - 12, top - 10, w + 24, 14); g.fillStyle = '#b4bec5'; g.fillRect(x - 8, top + 4, w + 16, 6)
  for (let i = 0; i <= 28; i++) { g.fillStyle = '#d6dad9'; g.fillRect(x - 6 + i * (w + 6) / 28, top - 30, 5, 21) } g.fillStyle = '#eceae4'; g.fillRect(x - 12, top - 35, w + 24, 6)
  for (const q of [0, 0.5, 1]) { const f = x + q * w; g.fillStyle = '#dfe1de'; g.fillRect(f - 9, top - 46, 18, 38); poly(g, [[f - 7, top - 46], [f, top - 78], [f + 7, top - 46]]); g.fill() }
  // Five bays: tall windows above, blind arches below. All alike.
  for (let i = 0; i < 5; i++) {
    const bx = x + 14 + i * (w - 28) / 5; const bw = (w - 28) / 5
    g.fillStyle = linear(g, bx, 0, bx + 12, 0, ['#f3f1eb', '#c3cbd0']); g.fillRect(bx - 5, top + 10, 11, y0 - top - 10)
    arch(g, bx + 18, y0 - 5.4 * T, bw - 30, 3.3 * T); g.fillStyle = linear(g, 0, y0 - 9 * T, 0, y0 - 5.4 * T, ['#8ea3b3', '#c8d3d8']); g.fill(); g.strokeStyle = '#eeece6'; g.lineWidth = 3; g.stroke(); g.lineWidth = 1.6; line(g, bx + 3 + bw / 2, y0 - 8.6 * T, bx + 3 + bw / 2, y0 - 5.4 * T); line(g, bx + 18, y0 - 7 * T, bx + bw - 12, y0 - 7 * T)
    arch(g, bx + 16, y0, bw - 26, 4 * T); g.fillStyle = linear(g, 0, y0 - 4 * T, 0, y0, ['#a9b6bf', '#bcc6cb']); g.fill(); g.strokeStyle = alpha('#eeece6', 0.8); g.lineWidth = 2.4; g.stroke()
  }
  g.fillStyle = linear(g, x + w - 8, 0, x + w + 3, 0, ['#f3f1eb', '#aeb9c1']); g.fillRect(x + w - 9, top + 10, 11, y0 - top - 10)
  // The clock over the middle bay: ten to ten. In one wing somebody stopped it.
  const [cx, cy] = [x + w / 2 + 96, top + 46]
  g.fillStyle = '#c4ccd0'; dot(g, cx, cy, 25); g.fillStyle = '#fbfaf5'; dot(g, cx, cy, 21); g.strokeStyle = INK; g.lineWidth = 1.4; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(g, cx + Math.sin(a) * 17, cy - Math.cos(a) * 17, cx + Math.sin(a) * 19.6, cy - Math.cos(a) * 19.6) }
  const [hr, mn] = wrong ? [2 + 40 / 60, 40] : [9 + 50 / 60, 50]
  g.lineCap = 'round'; g.lineWidth = 2.8; line(g, cx, cy, cx + Math.sin(hr / 12 * TAU) * 10, cy - Math.cos(hr / 12 * TAU) * 10); g.lineWidth = 1.7; line(g, cx, cy, cx + Math.sin(mn / 60 * TAU) * 15.5, cy - Math.cos(mn / 60 * TAU) * 15.5); g.fillStyle = RED; dot(g, cx, cy, 2)
}
/** Thole's study: the back wall of the terrace, its shelves and its one window. */
function study(g) {
  const x = 117 * T; const y = 14 * T; const w = 14.6 * T; const h = 8.4 * T; const top = y - h
  g.fillStyle = linear(g, 0, top, 0, y, ['#e2e2de', '#cfd4d5', '#b9c2c7']); g.fillRect(x, top, w, h)
  g.strokeStyle = alpha('#7b8c9a', 0.2); g.lineWidth = 1; for (let q = top + 24; q < y; q += 26) line(g, x, q, x + w, q)
  g.fillStyle = '#f2f0ea'; g.fillRect(x - 14, top - 12, w + 28, 15); g.fillStyle = '#aab5bd'; g.fillRect(x - 8, top + 3, w + 16, 5)
  for (const q of [0, 0.345, 0.66, 1]) { const c = x + q * w; g.fillStyle = linear(g, c - 9, 0, c + 9, 0, ['#c3cbd0', '#fbfaf5', '#a5b0b8']); g.fillRect(c - 8, top + 8, 16, h - 8); g.fillStyle = '#eceae4'; g.fillRect(c - 12, y - 10, 24, 10); g.fillRect(c - 12, top + 8, 24, 8) }
}
const EDGE = { x: 126.9, y: 13, w: 3.2, h: 6.4 } // the window, tiles: middle, sill
const walls = mural((g, a) => {
  for (const w of WINGS) if (touches(a, (w.x - 4) * T, (w.y - 14) * T, 17 * T, 22 * T)) facade(g, w.x * T, w.y * T, w.id === 'west')
  if (touches(a, 116 * T, 4 * T, 17 * T, 12 * T)) study(g)
}, (g, view, w) => {
  const k = w.dusk ?? 0
  // Under the whole road: air. Mist lies in the chasm, whiter than the stone.
  for (let i = 0; i < 4; i++) { const x = (95 + Math.sin(w.t * 0.1 + i * 1.8) * 3) * T; g.save(); g.translate(x, (30 + i * 2.4) * T); g.scale(1, 0.2); glow(g, 0, 0, 440, '#ffffff', 0.55 - 0.3 * k); g.restore() }
  if (view.x + view.w > 114 * T) far(g, w.t, k)
  void view
})
/** Behind it all: the evening, once there is one, laid over the day's sky, and the lights of nobody in it. */
export const PAINT = (g, view, w) => {
  const k = w.dusk ?? 0
  if (k > 0.01) {
    g.fillStyle = linear(g, 0, view.y, 0, view.y + view.h, [[0, alpha('#0a1226', 0.93 * k)], [0.45, alpha('#26385c', 0.86 * k)], [0.72, alpha('#8a6a72', 0.72 * k)], [1, alpha('#c98f5a', 0.5 * k)]]); g.fillRect(view.x, view.y, view.w, view.h)
    const r = rng('dusk'); g.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) { g.globalAlpha = Math.max(0, k - 0.4) * r(); dot(g, view.x + r() * view.w, view.y + r() ** 1.7 * view.h * 0.6, 0.6 + r() * 0.9) } g.globalAlpha = 1
  }
  walls(g, view, w)
}
const hills = fractal('citadel-window', { base: 5, octaves: 4 })
/** What the window shows. By day: haze. In the evening: one point of light, eastward, that was there all the time. */
function far(g, t, k) {
  const w = EDGE.w * T; const x = EDGE.x * T - w / 2; const y = EDGE.y * T; const h = EDGE.h * T
  g.save(); arch(g, x, y, w, h); g.fillStyle = linear(g, 0, y - h, 0, y, [mix('#9fb8c8', '#0b1326', k), mix('#d5dedf', '#243a5c', k), mix('#f3ead6', '#8a6a62', k)]); g.fill(); g.clip()
  if (k > 0.3) { const r = rng('win'); g.fillStyle = alpha('#ffffff', (k - 0.3) * 0.9); for (let i = 0; i < 26; i++) dot(g, x + r() * w, y - h + r() * h * 0.6, 0.5 + r() * 0.7) }
  for (const [d, amp, c, o] of [[0.36, 0.2, mix('#b8c6cc', '#1c2c48', k), 0.1], [0.2, 0.18, mix('#94a7b1', '#0e1930', k), 0.5]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); for (let q = 0; q <= w; q += 4) g.lineTo(x + q, y - h * d - hills((q / 500 + o) % 1) * h * amp); g.lineTo(x + w, y); g.closePath(); g.fill() }
  if (k > 0.35) { const a = smooth((k - 0.35) / 0.5); const [lx, ly] = [x + w * 0.62, y - h * 0.5]; g.globalCompositeOperation = 'lighter'; glow(g, lx, ly, 34 + Math.sin(t * 2.1) * 3, '#ffcf7a', a); glow(g, lx, ly, 90, '#ffb95a', a * 0.5); g.globalCompositeOperation = 'source-over'; g.fillStyle = alpha('#fff6dc', a); dot(g, lx, ly, 2.2) }
  g.restore()
  g.strokeStyle = '#f6f4ee'; g.lineWidth = 7; arch(g, x, y, w, h); g.stroke(); g.lineWidth = 3; line(g, x + w / 2, y - h, x + w / 2, y); line(g, x, y - h * 0.45, x + w, y - h * 0.45); g.fillStyle = '#eceae4'; g.fillRect(x - 10, y - 2, w + 20, 9); g.fillStyle = '#98a5ae'; g.fillRect(x - 6, y + 7, w + 12, 3)
  if (k > 0.4) { const a = (k - 0.4) * 0.5; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = linear(g, x, 0, x - 190, 0, [alpha('#ffcf7a', a * 0.6), alpha('#ffcf7a', 0)]); poly(g, [[x - 4, y - h * 0.6], [x - 4, y - h * 0.34], [x - 200, y + T], [x - 260, y + T]]); g.fill(); g.restore() }
}

// ---------------------------------------------------------------- structures as this place builds them
const tower = STRUCTURES.reach_tower
defineStructure('reach_tower', {
  ...tower,
  geom(e, s) { const b = tower.geom(e, s); if (!e.citadel) return b; return { ...b, box: { ...b.box, y: b.box.y - 30, h: b.box.h + 30 }, label: { x: e.x, y: b.top - 100 }, lights: e.core ? [{ x: e.x, y: b.top + 60, r: 170, color: '#fff0e0', power: 0.75 }, { x: e.x, y: e.y - 20, r: 130, color: '#ffe0c0', power: 0.5 }] : [] } },
  paint(g, e, s, th, geo) {
    if (!e.citadel) return tower.paint(g, e, s, th, geo)
    const w = e.w * T; const x = e.x - w / 2; const { top } = geo; const H = e.y - top
    // Shaft of white ashlar with a slight batter, lit from the left
    poly(g, [[x + 8, top + 14], [x + w - 8, top + 14], [x + w, e.y], [x, e.y]]); g.fillStyle = linear(g, x, 0, x + w, 0, [[0, '#e6e5e0'], [0.18, '#ffffff'], [0.55, '#f1efe8'], [1, '#a9b6c0']]); g.fill(); g.save(); g.clip()
    const r = rng('wing') // the same stones in the same places, four times
    for (let y = e.y, k = 0; y > top; y -= 20, k++) { g.strokeStyle = alpha('#75838e', 0.34); g.lineWidth = 1; line(g, x, y, x + w, y); for (let i = (k % 2) * 21; i < w; i += 42) { line(g, x + i, y, x + i, y - 20); if (r() < 0.22) { g.fillStyle = alpha(r() < 0.5 ? '#8fa0ad' : '#ffffff', 0.18); g.fillRect(x + i, y - 20, 42, 20) } } }
    // Slits of window, one above the other, and the ladder's shadow between them
    for (let y = top + 62; y < e.y - 70; y += 96) for (const d of [-0.31, 0.31]) { const c = e.x + d * w + (d < 0 ? 0 : 6); arch(g, c - 9, y + 40, 18, 44); g.fillStyle = e.core ? linear(g, 0, y, 0, y + 40, ['#ffb95a', '#ffe2a0']) : linear(g, 0, y, 0, y + 40, ['#3b5064', '#7b93a4']); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 2.4; g.stroke() }
    g.fillStyle = alpha('#4c5c6b', 0.13); g.fillRect(e.x - 4, top, 46, H)
    g.fillStyle = '#5f7080'; for (let y = top + 22; y < e.y - 12; y += 15) g.fillRect(e.x + 3, y, 26, 3); g.fillStyle = 'rgba(255,255,255,.7)'; for (let y = top + 22; y < e.y - 12; y += 15) g.fillRect(e.x + 3, y - 1, 26, 1)
    for (const d of [2, 27]) { g.fillStyle = linear(g, e.x + d, 0, e.x + d + 4, 0, ['#93a3b0', '#3f4f5e']); g.fillRect(e.x + d, top + 6, 4, H - 18) }
    if (s.cracked) { // always from the same stone: the crack is in the drawing
      const c = rng('crack'); g.lineJoin = 'round'
      for (const [col, lw, o] of [['#ffffff', 5, 1.6], ['#53616e', 3, 0]]) { const q = rng('crack'); let cx = x + w * 0.2; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(cx + o, top + 8); for (let i = 0, y = top + 8; i < 11 && y < e.y - 6; i++) { cx += q.range(-15, 21); y += 19; g.lineTo(cx + o, y) } g.stroke() }
      g.strokeStyle = '#53616e'; g.lineWidth = 1.5; let cx = x + w * 0.2; for (let i = 0, y = top + 8; i < 11 && y < e.y - 20; i++) { cx += c.range(-15, 21); y += 19; if (i % 3 === 1) line(g, cx, y, cx + 24, y + 13) }
    }
    g.restore()
    // Head: corbels, parapet with a gap for the road, banner pole
    for (let i = 0; i <= 8; i++) { g.fillStyle = '#c3ccd1'; const c = x - 2 + i * (w + 4) / 8; poly(g, [[c - 6, top + 15], [c + 6, top + 15], [c + 3, top + 27], [c - 3, top + 27]]); g.fill() }
    g.fillStyle = linear(g, 0, top, 0, top + 16, ['#ffffff', '#b8c2c9']); g.fillRect(x - 12, top + (s.cracked ? 2 : 0), w + 24, 15); g.fillStyle = '#ffffff'; g.fillRect(x - 12, top + (s.cracked ? 2 : 0), w + 24, 2)
    if (s.cracked) { g.fillStyle = '#53616e'; poly(g, [[x + w * 0.17, top], [x + w * 0.25, top], [x + w * 0.22, top + 18], [x + w * 0.19, top + 18]]); g.fill() }
    if (s.attrs.banner && s.attrs.banner !== 'none') { const c = s.attrs.banner === 'red' ? RED : COOL; g.fillStyle = INK; g.fillRect(x + w - 32, top - 84, 3, 85); g.fillStyle = linear(g, x + w - 29, 0, x + w + 14, 0, [shade(c, 0.12), c, shade(c, -0.25)]); g.beginPath(); g.moveTo(x + w - 29, top - 82); g.quadraticCurveTo(x + w - 10, top - 90, x + w + 14, top - 78); g.lineTo(x + w + 4, top - 66); g.lineTo(x + w + 14, top - 53); g.quadraticCurveTo(x + w - 10, top - 62, x + w - 29, top - 55); g.closePath(); g.fill() }
    // Plinth: a course for every step of ground
    g.fillStyle = linear(g, 0, e.y - 18, 0, e.y, ['#ffffff', '#93a1ad']); g.fillRect(x - 10, e.y - 16, w + 20, 16)
  },
})
const gate = STRUCTURES.reach_gate
defineStructure('reach_gate', {
  ...gate,
  assemble: { axis: 'x', size: 32 },
  geom(e, s) {
    if (!e.road) return gate.geom(e, s)
    const w = e.w * T; const x = e.x - w / 2
    return { box: { x: x - 14, y: e.y - 118, w: w + 28, h: 214 }, label: { x: e.x, y: e.y - 132 }, ticks: null, lights: [] }
  },
  paint(g, e, s, th, geo) {
    if (!e.road) return gate.paint(g, e, s, th, geo)
    const w = e.w * T; const x = e.x - w / 2; const { y } = e
    // The road: one long flat arch of white stone, zipped shut in the middle
    g.beginPath(); g.moveTo(x - 6, y + 10); g.lineTo(x + w + 6, y + 10); g.lineTo(x + w + 6, y + 78); g.quadraticCurveTo(x + w * 0.82, y + 32, x + w / 2, y + 30); g.quadraticCurveTo(x + w * 0.18, y + 32, x - 6, y + 78); g.closePath(); g.fillStyle = linear(g, 0, y, 0, y + 78, ['#f3f0e8', '#c0c9ce', '#8797a4']); g.fill()
    g.strokeStyle = alpha('#75838e', 0.5); g.lineWidth = 1.1; for (let i = 0; i <= 22; i++) { const q = i / 22; const d = 30 + 48 * Math.abs(q * 2 - 1) ** 2.2; line(g, x + q * w, y + 12, x + q * w + (q - 0.5) * 16, y + d) }
    g.fillStyle = linear(g, 0, y - 1, 0, y + 13, ['#ffffff', '#dcdfdd', '#9eabb5']); g.fillRect(x - 12, y - 1, w + 24, 14)
    // Balustrade behind the walker
    for (let i = 0; i <= 44; i++) { g.fillStyle = i % 11 ? '#d3d8d8' : '#f0eee8'; const q = x + i * w / 44; if (i % 11) g.fillRect(q - 2, y - 24, 4, 24); else { g.fillRect(q - 6, y - 32, 12, 32) } } g.fillStyle = '#f3f1ea'; g.fillRect(x - 6, y - 28, w + 12, 5); g.fillStyle = '#aab6bf'; g.fillRect(x - 6, y - 23, w + 12, 1.6)
    // The gate itself, over the middle, with a red keystone
    const c = e.x; for (const d of [-1, 1]) { g.fillStyle = linear(g, c + d * 44 - 9, 0, c + d * 44 + 9, 0, ['#dfe2e0', '#ffffff', '#9ba8b2']); g.fillRect(c + d * 44 - 9, y - 72, 18, 73); g.fillStyle = '#f6f4ee'; g.fillRect(c + d * 44 - 13, y - 9, 26, 10); g.fillRect(c + d * 44 - 13, y - 77, 26, 8) }
    g.strokeStyle = '#9ba8b2'; g.lineWidth = 17; g.beginPath(); g.ellipse(c, y - 72, 44, 32, 0, Math.PI, TAU); g.stroke(); g.strokeStyle = '#f8f6f0'; g.lineWidth = 12; g.stroke(); g.fillStyle = RED; poly(g, [[c - 9, y - 115], [c + 9, y - 115], [c + 5, y - 94], [c - 5, y - 94]]); g.fill()
  },
  live(g, e, s, th, geo, t, w) { if (!e.road) gate.live(g, e, s, th, geo, t, w) },
})

// ---------------------------------------------------------------- props
const box = (g, x, y, w, h, c) => { g.fillStyle = linear(g, 0, y, 0, y + h, [shade(c, 0.3), c, shade(c, -0.25)]); g.fillRect(x, y, w, h) }
defineProp('c-plan', (g, p) => { // the corridor plan: YOU ARE HERE, in four places
  const { x, y } = p; g.fillStyle = INK; for (const d of [-34, 34]) g.fillRect(x + d - 2, y - 74, 4, 74); g.fillStyle = '#fbf9f2'; rr(g, x - 44, y - 82, 88, 58, 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke()
  g.strokeStyle = COOL; g.lineWidth = 1.4; for (const [i, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = x - 35 + i * 38; const b = y - 73 + q * 21; g.strokeRect(a, b, 30, 15); g.strokeRect(a + 11, b + 4, 8, 7); g.fillStyle = RED; dot(g, a + 15, b + 7.5, 2.6) } line(g, x - 5, y - 66, x + 3, y - 66); line(g, x - 5, y - 45, x + 3, y - 45)
  g.fillStyle = INK; g.font = `700 6.4px ${SERIF}`; g.textAlign = 'center'; g.fillText('YOU ARE HERE', x, y - 27.5)
}, { w: 100, h: 90 })
defineProp('c-plinth', (g, p) => { // an engraved step: how far this ground stands above the first
  const { x, y } = p; for (let i = 0; i < p.n; i++) box(g, x - 25 + i * 2, y - 8 * (i + 1), 50 - i * 4, 7.4, '#dfe1de')
  const t = y - 8 * p.n; box(g, x - 15, t - 26, 30, 26, '#eeece6'); g.fillStyle = INK; g.font = `700 17px ${SERIF}`; g.textAlign = 'center'; g.fillText(p.n ? `+${p.n}` : '0', x, t - 7)
}, { w: 60, h: 70 })
defineProp('c-mark', (g, p) => { // where the road ought to be, engraved beside every tower
  const { x, y } = p; g.strokeStyle = alpha(RED, 0.75); g.lineWidth = 2; g.setLineDash([9, 7]); line(g, x, y, p.x2, y); g.setLineDash([])
}, { span: true, h: 20 })
defineProp('c-rule', (g, p, th) => { // a measuring staff: tiles above this wing's own ground
  const { x, y } = p; box(g, x - 4, y - p.n * T, 8, p.n * T, '#f3f1ea'); g.font = '700 10px ui-monospace, Menlo, monospace'; g.textAlign = 'left'
  for (let i = 1; i <= p.n; i++) { const big = i % 5 === 0 || i === p.n; g.fillStyle = i === p.n ? RED : INK; g.fillRect(x - 4, y - i * T, big ? 13 : 7, big ? 2.4 : 1.4); if (big) g.fillText(i, x + 12, y - i * T + 5) }
  void th
}, { w: 60, h: 470 })
defineProp('c-bust', (g, p) => {
  const { x, y } = p; box(g, x - 13, y - 14, 26, 14, '#e6e5e0'); g.fillStyle = linear(g, x - 14, 0, x + 14, 0, ['#ffffff', '#e6e5e0', '#8c9aa6'])
  g.beginPath(); g.moveTo(x - 14, y - 14); g.quadraticCurveTo(x - 14, y - 27, x - 5, y - 29); g.lineTo(x - 5, y - 34); g.quadraticCurveTo(x - 11, y - 40, x - 8, y - 48); g.quadraticCurveTo(x, y - 56, x + 8, y - 48); g.lineTo(x + 9, y - 43); g.lineTo(x + (p.whole ? 14 : 11), y - 39); g.lineTo(x + 9, y - 37); g.lineTo(x + 8, y - 32); g.lineTo(x + 4, y - 30); g.quadraticCurveTo(x + 14, y - 27, x + 14, y - 14); g.closePath(); g.fill(); g.strokeStyle = '#75838e'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#75838e'; dot(g, x + 5, y - 44, 1.2)
}, { w: 50, h: 70, live: true })
defineProp('c-portraits', (g, p) => { // two brothers. One is finished.
  const { x, y } = p
  for (const [d, done] of [[-26, true], [26, false]]) {
    const a = x + d - 22; const b = y - 96; g.fillStyle = linear(g, a, b, a + 44, b + 58, ['#c9a24a', '#7d5c1e', '#d9b45a']); g.fillRect(a, b, 44, 58); g.fillStyle = done ? '#4b3d52' : '#e9e2d0'; g.fillRect(a + 5, b + 5, 34, 48)
    if (done) { g.fillStyle = '#b98f74'; g.beginPath(); g.ellipse(a + 22, b + 23, 8, 10, 0, 0, TAU); g.fill(); g.fillStyle = '#4a3528'; g.beginPath(); g.arc(a + 22, b + 18, 9, Math.PI, 0); g.fill(); g.fillStyle = '#3a2750'; g.beginPath(); g.ellipse(a + 22, b + 54, 17, 17, 0, Math.PI, 0); g.fill(); g.fillStyle = '#1b1210'; dot(g, a + 19, b + 23, 1); dot(g, a + 26, b + 23, 1); g.fillStyle = '#d9b44a'; for (let i = 0; i < 3; i++) dot(g, a + 22, b + 41 + i * 4, 1) } else { g.strokeStyle = '#8b7a66'; g.lineWidth = 1; g.beginPath(); g.ellipse(a + 22, b + 23, 8, 10, 0, 0, TAU); g.stroke(); g.fillStyle = '#6a7f95'; g.beginPath(); g.ellipse(a + 22, b + 54, 17, 16, 0, Math.PI, 0); g.fill(); g.fillStyle = '#e9e2d0'; poly(g, [[a + 17, b + 38], [a + 27, b + 38], [a + 22, b + 47]]); g.fill() }
  }
}, { w: 110, h: 110, z: -1 })
defineProp('c-trophies', (g, p) => { // a glazed case, and in it, mounted, everything that was refused
  const { x, y } = p; const w = 148; const a = x - w / 2; const b = y - 80
  g.fillStyle = '#5b4030'; g.fillRect(a - 5, b - 6, w + 10, 86); g.fillStyle = linear(g, 0, b, 0, y - 8, ['#f3e7cd', '#cdb98f']); g.fillRect(a, b, w, 76)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const q = a + 9 + i * 28; const v = b + 7 + j * 35; g.fillStyle = '#8a6a3f'; rr(g, q - 2, v - 2, 25, 30, 2); g.fill(); g.fillStyle = '#fdf8ea'; g.fillRect(q, v, 21, 24); g.fillStyle = alpha(INK, 0.6); for (let k = 0; k < 4; k++) g.fillRect(q + 3, v + 4 + k * 4, 14 - (k * 5) % 7, 1); if (i !== 2 || j) { g.save(); g.translate(q + 11, v + 15); g.rotate(-0.35); g.strokeStyle = RED; g.lineWidth = 1.4; g.strokeRect(-10, -4, 20, 8); g.restore() } }
  g.fillStyle = 'rgba(255,255,255,.18)'; poly(g, [[a + 20, b], [a + 60, b], [a + 20, y - 8], [a - 0, y - 8]]); g.fill(); g.fillStyle = '#d9b44a'; g.fillRect(x - 30, b - 12, 60, 9); g.fillStyle = INK; g.font = `700 7px ${SERIF}`; g.textAlign = 'center'; g.fillText('REFUSED', x, b - 5)
}, { w: 170, h: 110, light: p => ({ x: p.x, y: p.y - 46, r: 150, color: '#ffe6b0', power: 0.8, glow: 0.35 }) })
defineProp('c-shelf', (g, p, th, t, r) => { // his shelf: a folder that was hers, a book he has never opened, a pressed flower
  const { x, y } = p; g.fillStyle = '#6b4c38'; g.fillRect(x - 40, y - 92, 80, 92); g.fillStyle = '#4a3427'; for (const d of [6, 36, 66]) g.fillRect(x - 36, y - 92 + d, 72, 26)
  for (const [row, n] of [[0, 9], [2, 10]]) for (let i = 0, q = x - 34; i < n && q < x + 30; i++) { const bw = r.range(5, 9); const bh = r.range(15, 24); g.fillStyle = r.pick(['#2d3e50', '#9aa5b1', '#7d8c9a', '#e2ded2', '#8a1c24']); g.fillRect(q, y - 60 + row * 30 - bh, bw - 1, bh); q += bw }
  g.fillStyle = '#1f2a38'; rr(g, x + 12, y - 54, 11, 24, 1); g.fill(); g.fillStyle = '#d9b44a'; g.font = `700 6px ${SERIF}`; g.textAlign = 'center'; g.save(); g.translate(x + 19.5, y - 42); g.rotate(-Math.PI / 2); g.fillText('2208', 0, 0); g.restore(); g.fillStyle = '#c08fae'; for (let i = 0; i < 5; i++) dot(g, x + 28 + Math.cos(i * 1.26) * 3, y - 36 + Math.sin(i * 1.26) * 3, 1.7)
}, { w: 100, h: 110 })
defineProp('c-folder', (g, p) => { const { x, y } = p; g.fillStyle = '#c8862f'; poly(g, [[x - 26, y - 32], [x - 26, y - 51], [x - 16, y - 51], [x - 13, y - 48], [x + 2, y - 48], [x + 2, y - 32]]); g.fill(); g.fillStyle = '#efb75a'; poly(g, [[x - 28, y - 32], [x - 24, y - 45], [x + 5, y - 45], [x + 2, y - 32]]); g.fill() }, { w: 60, h: 60, live: true })
defineProp('c-chair', (g, p) => { // high-backed, facing the road
  const { x, y } = p; g.fillStyle = '#3a2750'; rr(g, x - 3, y - 78, 13, 60, 5); g.fill(); g.fillStyle = '#5b3f78'; rr(g, x - 24, y - 30, 32, 9, 3); g.fill(); g.strokeStyle = '#6b4c38'; g.lineWidth = 4; g.lineCap = 'round'; line(g, x - 21, y - 21, x - 23, y - 1); line(g, x + 6, y - 21, x + 9, y - 1); g.lineWidth = 3; line(g, x - 22, y - 42, x + 3, y - 42); line(g, x - 21, y - 41, x - 21, y - 28); g.fillStyle = '#d9b44a'; dot(g, x + 3.5, y - 80, 3.4)
}, { w: 60, h: 90 })
defineProp('c-rug', (g, p) => { const { x, y } = p; g.fillStyle = '#8a1c24'; g.fillRect(x - 74, y - 2.6, 148, 4); g.fillStyle = '#d9b44a'; g.fillRect(x - 74, y - 1.4, 148, 1); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) g.fillRect(x + d * (75 + (i % 2) * 2), y - 2 + i, 2.4, 0.8) }, { w: 170, h: 12 })
defineProp('c-table', (g, p) => { const { x, y } = p; g.strokeStyle = '#6b4c38'; g.lineWidth = 3; line(g, x - 14, y, x - 14, y - 26); line(g, x + 14, y, x + 14, y - 26); g.fillStyle = '#8a6448'; g.fillRect(x - 20, y - 29, 40, 4); g.fillStyle = '#f2ead6'; poly(g, [[x - 12, y - 30], [x + 5, y - 30], [x + 7, y - 33], [x - 10, y - 33]]); g.fill(); g.fillStyle = '#eef1f3'; rr(g, x + 8, y - 37, 8, 8, 2); g.fill() }, { w: 50, h: 50 })
defineProp('c-stool', (g, p) => { const { x, y } = p; g.fillStyle = '#e6e5e0'; rr(g, x - 26, y - 17, 52, 7, 2); g.fill(); g.fillStyle = '#b4bec5'; g.fillRect(x - 20, y - 10, 9, 10); g.fillRect(x + 11, y - 10, 9, 10); g.fillStyle = '#c1121f'; rr(g, x - 23, y - 20, 46, 4, 2); g.fill() }, { w: 60, h: 30 })
/** Long banners on the fronts, all moved by the same wind at the same moment. `fall`: a flag that lets all of them go at once. */
defineProp('c-banner', (g, p, th, t, r, w) => {
  const down = w?.flags[p.fall]; if (down) p.f = Math.min(1, (p.f ?? (w.t < 1 ? 1 : 0)) + 0.011)
  const f = p.f ?? 0; if (f >= 1) return
  const h = 118; const s = Math.sin(t * 1.3) * 6; g.fillStyle = INK; g.fillRect(p.x - 22, p.y - 4, 44, 4); g.translate(0, f * f * 620); g.globalAlpha = 1 - f ** 4
  g.fillStyle = linear(g, p.x - 18, 0, p.x + 18, 0, ['#e0252f', RED, '#8d0d17']); g.beginPath(); g.moveTo(p.x - 18, p.y); g.lineTo(p.x + 18, p.y); g.quadraticCurveTo(p.x + 18 + s * 0.4, p.y + h * 0.5, p.x + 18 + s, p.y + h); g.lineTo(p.x + s, p.y + h - 16); g.lineTo(p.x - 18 + s, p.y + h); g.quadraticCurveTo(p.x - 18 + s * 0.4, p.y + h * 0.5, p.x - 18, p.y); g.fill()
  g.strokeStyle = alpha('#ffffff', 0.85); g.lineWidth = 2.6; const c = p.y + h * 0.4; const q = p.x + s * 0.35; g.strokeRect(q - 7, c - 14, 14, 28); g.beginPath(); for (const d of [-7, 0, 7]) { g.moveTo(q + d, c - 14); g.lineTo(q + d, c - 19) } g.stroke()
}, { live: true, w: 80, h: 20, below: 260 })
defineProp('c-hedge', (g, p, th, t, r) => { const n = p.n ?? 3; for (let i = 0; i < n; i++) { const x = p.x + (i - (n - 1) / 2) * 34; g.fillStyle = '#c9ced0'; poly(g, [[x - 9, p.y], [x - 11, p.y - 14], [x + 11, p.y - 14], [x + 9, p.y]]); g.fill(); g.fillStyle = radial(g, x - 5, p.y - 32, 26, ['#8fae9b', '#4d7263', '#2f4a44']); g.beginPath(); g.moveTo(x - 12, p.y - 14); g.quadraticCurveTo(x - 15, p.y - 36, x, p.y - 54); g.quadraticCurveTo(x + 15, p.y - 36, x + 12, p.y - 14); g.fill() } void r }, { w: 130, h: 60 })

// ---------------------------------------------------------------- cinematics
/** The outpost by night, once more: the slate at the east window, a small lantern pushing it, and a light nobody had asked about. */
export const LIGHT = { mood: { density: 0.08, bright: 0.2, tempo: 40 }, shots: [{ dur: 7.5, draw(g, w, h, t, k) {
  const u = h / 540; const z = 1.12 - 0.1 * smooth(k); g.translate(w / 2, h / 2); g.scale(z, z); g.translate(-w / 2, -h / 2)
  g.fillStyle = linear(g, 0, 0, 0, h, ['#070a12', '#101725', '#0b0f18']); g.fillRect(-w, -h, w * 3, h * 3)
  const [x, y, W, H] = [w * 0.5, h * 0.17, 270 * u, 250 * u]
  g.fillStyle = linear(g, 0, y, 0, y + H, ['#0c1428', '#24395c', '#6f6a78', '#b98a63']); g.fillRect(x, y, W, H); const r = rng('stars-e'); g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { g.globalAlpha = r() * 0.8; dot(g, x + r() * W, y + r() ** 1.5 * H * 0.6, 0.5 + r() * 0.8) } g.globalAlpha = 1
  g.fillStyle = '#101a2d'; g.beginPath(); g.moveTo(x, y + H); for (let q = 0; q <= W; q += 5) g.lineTo(x + q, y + H * 0.82 - hills(q / 900 + 0.2) * H * 0.3); g.lineTo(x + W, y + H); g.fill()
  const on = smooth((k - 0.12) * 4); const [lx, ly] = [x + W * 0.66, y + H * 0.56]; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, lx, ly, 120 * u, '#ffb95a', 0.7 * on); glow(g, lx, ly, 26 * u, '#fff0c4', on)
  g.fillStyle = linear(g, lx, 0, w * 0.2, 0, [alpha('#ffcf7a', 0.32 * on), alpha('#ffcf7a', 0.05 * on)]); poly(g, [[lx, ly - 2], [lx, ly + 2], [w * 0.305, h * 0.705], [w * 0.305, h * 0.51]]); g.fill(); g.restore()
  g.strokeStyle = '#05070c'; g.lineWidth = 13 * u; g.strokeRect(x, y, W, H); g.lineWidth = 7 * u; line(g, x + W / 2, y, x + W / 2, y + H); line(g, x, y + H * 0.46, x + W, y + H * 0.46)
  g.fillStyle = '#0a0d15'; g.fillRect(-20, h * 0.8, w + 40, h * 0.3); g.fillStyle = alpha('#ffcf7a', 0.2 * on); g.fillRect(-20, h * 0.8, w + 40, 2)
  // The slate comes round as it is pushed: k carries it from the room to the window.
  const q = smooth((k - 0.2) * 1.7); const sx = w * 0.27; const sy = h * 0.6; g.save(); g.translate(sx, sy); g.scale(u, u); g.fillStyle = '#0d131d'; poly(g, [[-16, 110], [-7, 50], [7, 50], [16, 110]]); g.fill(); g.transform(1 - 0.62 * q, 0.12 * q, 0, 1, 0, 0)
  g.fillStyle = '#1b2431'; rr(g, -92, -58, 184, 112, 7); g.fill(); g.fillStyle = linear(g, 92, 0, -92, 0, [mix('#10393c', '#b98a4a', on * q), '#0a2127']); rr(g, -82, -48, 164, 90, 3); g.fill(); g.fillStyle = '#7ff0e0'; g.font = '600 11px ui-monospace, Menlo, monospace'; g.textAlign = 'left'; g.fillText('Still creating...', -70, -20); g.fillText('[6y2m elapsed]', -70, -4); if (t % 1.1 < 0.6) g.fillRect(-70, 8, 8, 12); g.restore()
  const nx = sx - (128 - 40 * q) * u - Math.abs(Math.sin(t * 5)) * 5 * u; const ny = sy + 8 * u; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, nx, ny, 110 * u, '#ffb95a', 0.6); g.restore(); g.save(); g.translate(nx, ny); g.scale(1.9 * u, 1.9 * u); g.rotate(0.12); g.strokeStyle = '#8c6a4c'; g.lineWidth = 2; g.beginPath(); g.arc(0, -9, 7, Math.PI, 0); g.stroke(); g.fillStyle = linear(g, -12, 0, 12, 0, ['#4a2717', '#c07a45', '#f2b878']); g.beginPath(); g.ellipse(0, 1, 12, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#fff0c4'; g.beginPath(); g.ellipse(6, 0, 4.4, 2.6, 0, 0, TAU); g.fill(); g.restore()
} }] }
/** Four wings, one gesture. */
export const BANNERS = { mood: { density: 0.14, bright: 0.3 }, shots: [{ dur: 7, draw(g, w, h, t, k) {
  const u = h / 540; g.fillStyle = linear(g, 0, 0, 0, h, ['#26364f', '#5d6f88', '#c39a83', '#f0c79a']); g.fillRect(0, 0, w, h)
  const y = h * 0.8; const road = h * 0.4
  for (const [d, amp, c, o] of [[0.62, 0.2, '#8a7f8c', 0.2], [0.72, 0.2, '#6d6c80', 0.6]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * d - hills((x / 1300 + o + k * 0.01) % 1) * h * amp); g.lineTo(w, h); g.closePath(); g.fill() }
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w * 0.86, h * 0.62, 360 * u, '#ffcf9a', 0.5); g.restore()
  for (let i = 0; i < 4; i++) {
    const x = w * (0.13 + i * 0.247); const base = y - [0, 26, 52, 13][i] * u; const W = 84 * u
    g.fillStyle = linear(g, x - W / 2, 0, x + W / 2, 0, ['#e9e4da', '#cfd2d2', '#5b6c7e']); g.fillRect(x - W / 2, road, W, h); g.fillStyle = '#f7f3ea'; g.fillRect(x - W / 2 - 7 * u, road - 7 * u, W + 14 * u, 10 * u)
    for (let q = 0; q < 5; q++) { g.fillStyle = '#eceae4'; g.fillRect(x - W / 2 - 5 * u + q * (W - 2 * u) / 4 - 3 * u, road - 17 * u, 10 * u, 12 * u) }
    g.fillStyle = '#33465a'; for (let q = 0; q < 2; q++) { arch(g, x - 30 * u + q * 44 * u, road + 70 * u, 15 * u, 38 * u); g.fill() }
    const f = clamp((k - 0.3) / 0.55, 0, 1); if (f < 1) { g.save(); g.globalAlpha = 1 - f ** 3; g.translate(x, road + 16 * u + f * f * h * 0.6); g.rotate(f * 0.35); g.fillStyle = linear(g, -16 * u, 0, 16 * u, 0, ['#e0252f', '#8d0d17']); const s = Math.sin(t * 2) * 5 * u * (1 + f * 3); g.beginPath(); g.moveTo(-15 * u, 0); g.lineTo(15 * u, 0); g.quadraticCurveTo(15 * u + s, 60 * u, 15 * u + s, 130 * u * (1 - f * 0.4)); g.lineTo(s, 116 * u * (1 - f * 0.4)); g.lineTo(-15 * u + s, 130 * u * (1 - f * 0.4)); g.quadraticCurveTo(-15 * u - s, 60 * u, -15 * u, 0); g.fill(); g.restore() }
  }
  g.fillStyle = linear(g, 0, road - 4 * u, 0, road + 12 * u, ['#fffaf0', '#9aa5b1']); g.fillRect(0, road - 5 * u, w, 10 * u)
  // Somebody small goes along the top of it, with a lamp.
  const px = w * (0.56 + 0.14 * k); g.save(); g.translate(px, road - 5 * u); g.scale(1.3 * u, 1.3 * u); const q = Math.sin(t * 7) * 3; g.fillStyle = '#141218'; g.fillRect(-4 + q, -8, 3.4, 8); g.fillRect(1 - q, -8, 3.4, 8); g.fillStyle = '#c8862f'; g.beginPath(); g.moveTo(-9, -6); g.quadraticCurveTo(-8, -24, 0, -34); g.quadraticCurveTo(8, -24, 9, -6); g.fill(); g.restore(); glow(g, px - 30 * u, road - 46 * u, 40 * u, '#ffcf7a', 0.9); g.fillStyle = '#c07a45'; dot(g, px - 30 * u, road - 46 * u, 7 * u)
  g.fillStyle = linear(g, 0, h * 0.74, 0, h, [alpha('#e9e4da', 0), alpha('#e9e4da', 0.85)]); g.fillRect(0, h * 0.74, w, h * 0.26)
} }] }
export { drawPerson, INK, RED, WHITE }
