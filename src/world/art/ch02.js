// Provider's Forest: signal masts so old that they have grown into trees. Two of them hold the whole chapter up.
// `forest` is the level's far wall (see art/mural.js): slender masts swaying in the mist, then the two great trunks with their boughs.
import { TAU, TILE, alpha, clamp, damp, dot, glow, line, linear, makeCanvas, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { defineEntity, ENTITIES, test } from '../entities.js'
import { defineStructure } from '../structures.js'
import { defineProp } from './props.js'
import { mural, touches } from './mural.js'

const T = TILE
export const TONE = { low: '#57c49a', mid: '#f2c14e', high: '#f08fb4' }
const SONG = { low: 0, mid: 7, high: 12 } // semitones above the forest's root
const ROOT = 130.8
export const pitch = semi => ROOT * 2 ** (semi / 12)
/** The forest breathes once a second; everything that sings keeps to it. 1 on the beat, falling to 0. */
export const beat = (t, off = 0) => (1 - (((t + off) % 1) + 1) % 1) ** 2.2

// ---------------------------------------------------------------- the two great trunks
const TRUNKS = [{ x: 7, foot: 2.7, top: 1.5, lean: 0.5, seed: 'west' }, { x: 29.6, foot: 2.9, top: 1.5, lean: -0.7, seed: 'east' }]
const BASE = 78 * T
const middle = (q, y) => (q.x + q.lean * Math.sin(y / 900) + q.lean * 0.4 * Math.sin(y / 310)) * T
const half = (q, y) => (q.top + (q.foot - q.top) * clamp(y / BASE, 0, 1) ** 1.6 + 1.5 * clamp((y - BASE + 110) / 110, 0, 1) ** 2) * T
const BARK = ['#0a1c1b', '#1c4138', '#3a6b57', '#12302b']

function trunk(g, a, q) {
  const y0 = Math.max(-40, a.y - 40)
  const y1 = Math.min(BASE + 6, a.y + a.h + 40)
  if (y1 <= y0) return
  const ys = []
  for (let y = y0; y <= y1; y += 16) ys.push(y)
  ys.push(y1)
  const path = (k0, k1) => { g.beginPath(); ys.forEach((y, i) => g[i ? 'lineTo' : 'moveTo'](middle(q, y) + half(q, y) * k0, y)); [...ys].reverse().forEach(y => g.lineTo(middle(q, y) + half(q, y) * k1, y)); g.closePath() }
  g.save()
  path(-1, 1)
  const c = middle(q, y0)
  const w = half(q, y1)
  g.fillStyle = linear(g, c - w, 0, c + w, 0, [[0, BARK[0]], [0.22, BARK[1]], [0.42, BARK[2]], [0.62, BARK[1]], [1, BARK[0]]]); g.fill(); g.clip()
  // Bark: old cable, grown together
  const r = rng(`bark/${q.seed}`)
  for (let i = 0; i < 26; i++) {
    const k = -0.98 + i / 25 * 1.96
    const p = r() * 9
    g.strokeStyle = i % 3 ? alpha('#04100f', 0.55) : alpha('#7fc4a0', 0.13 + 0.12 * (1 - Math.abs(k)))
    g.lineWidth = i % 3 ? r.range(1.6, 4) : 1.4
    g.beginPath(); ys.forEach((y, j) => g[j ? 'lineTo' : 'moveTo'](middle(q, y) + half(q, y) * (k + 0.05 * Math.sin(y / 130 + p)), y)); g.stroke()
  }
  // Iron collars from when this was a mast, each with its ceramic bells
  for (let n = 0, y = 60; y < BASE - 60; n++, y += 236) {
    if (y < y0 - 60 || y > y1 + 60) continue
    const m = middle(q, y)
    const h = half(q, y)
    g.fillStyle = linear(g, m - h, 0, m + h, 0, ['#0b1a1c', '#4a6f68', '#8fb8a6', '#3b5a55', '#0b1a1c'])
    g.beginPath(); g.moveTo(m - h, y); g.quadraticCurveTo(m, y + 13, m + h, y); g.lineTo(m + h, y + 15); g.quadraticCurveTo(m, y + 28, m - h, y + 15); g.closePath(); g.fill()
    g.fillStyle = '#0a1817'; for (let i = -3; i <= 3; i++) dot(g, m + i * h * 0.28, y + 13 - Math.abs(i) * 1.1, 2)
    g.fillStyle = alpha('#c98f4e', 0.25); g.fillRect(m + (n % 2 ? 0.2 : -0.5) * h, y + 20, 5, 46) // rust that ran
  }
  // Moss on the side the rain comes from
  for (let i = 0; i < 90; i++) { const y = r() * BASE; if (y < y0 - 20 || y > y1 + 20) { r(); r(); continue } const x = middle(q, y) - half(q, y) * r.range(0.35, 1); g.fillStyle = alpha(mix('#2f6f5e', '#9fd8b4', r() * 0.5), 0.35); g.beginPath(); g.ellipse(x, y, 13, 5, -0.4, 0, TAU); g.fill() }
  g.restore()
  g.strokeStyle = alpha('#c8f0cf', 0.32); g.lineWidth = 1.5; g.beginPath(); ys.forEach((y, i) => g[i ? 'lineTo' : 'moveTo'](middle(q, y) - half(q, y) + 1, y)); g.stroke()
}
/** Limbs that carry the decks: [trunk, deck x, deck width, y]. */
const DECKS = [[1, 26, 7, 74], [1, 20, 8.5, 70], [0, 6, 12, 66], [1, 18, 10, 57], [0, 2, 12, 48], [1, 27, 15, 48], [1, 24, 18, 39]]
function limb(g, [n, x, w, y]) {
  const q = TRUNKS[n]
  const root = y * T + 92
  const m = middle(q, root)
  for (const [end, thick] of [[(x + 0.5) * T, 1], [(x + w - 0.5) * T, 1]]) {
    if (Math.abs(end - m) < 40) continue
    const d = Math.sign(end - m)
    const t = Math.min(26, 12 + Math.abs(end - m) * 0.045) * thick
    const from = m + d * half(q, root) * 0.6
    g.beginPath(); g.moveTo(from, root - t); g.quadraticCurveTo(from + (end - from) * 0.42, y * T + 20, end, y * T + 8); g.lineTo(end, y * T + 15); g.quadraticCurveTo(from + (end - from) * 0.5, y * T + 32 + t, from, root + t * 1.5); g.closePath()
    g.fillStyle = linear(g, 0, y * T, 0, root + t, [BARK[2], BARK[1], BARK[0]]); g.fill(); g.strokeStyle = alpha('#9fd8b4', 0.28); g.lineWidth = 1.2; g.beginPath(); g.moveTo(from, root - t); g.quadraticCurveTo(from + (end - from) * 0.42, y * T + 20, end, y * T + 8); g.stroke()
  }
}
const bell = (g, x, y, s, c = '#d8e6da') => { g.fillStyle = linear(g, x - 7 * s, 0, x + 7 * s, 0, [shade(c, -0.45), shade(c, 0.25), c, shade(c, -0.6)]); for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y + i * 6 * s, (5 + i * 1.6) * s, 3.4 * s, 0, 0, TAU); g.fill() } }

function wall(g, a) {
  // Mist fills the lower wood; the crown stands clear of it.
  g.fillStyle = linear(g, 0, 26 * T, 0, 84 * T, [[0, 'rgba(40,96,82,0)'], [0.3, 'rgba(66,134,112,.2)'], [0.62, 'rgba(28,74,66,.38)'], [1, 'rgba(4,16,17,.86)']]); g.fillRect(a.x, a.y, a.w + 2, a.h + 2)
  // The one gap in the trees: past the bench there is nothing, and it goes a long way back.
  if (touches(a, 34 * T, 66 * T, 8 * T, 12 * T)) { g.save(); g.translate(39.6 * T, 74.4 * T); g.scale(0.72, 1); g.fillStyle = radial(g, 0, 0, 170, [[0, 'rgba(1,5,8,.96)'], [0.6, 'rgba(1,6,9,.8)'], [1, 'rgba(1,6,9,0)']]); g.fillRect(-170, -170, 340, 340); g.restore() }
  for (const d of DECKS) if (touches(a, Math.min(d[1], TRUNKS[d[0]].x - 3) * T, d[3] * T, 24 * T, 5 * T)) limb(g, d)
  for (const q of TRUNKS) if (touches(a, (q.x - 6) * T, 0, 12 * T, BASE)) trunk(g, a, q)
  // Roots
  for (const q of TRUNKS) for (const d of [-1, 1]) for (const [k, h] of [[150, 40], [104, 64]]) { const x = middle(q, BASE); if (!touches(a, x - 190, BASE - 80, 380, 90)) continue; g.fillStyle = linear(g, 0, BASE - h, 0, BASE, [BARK[1], BARK[0]]); g.beginPath(); g.moveTo(x + d * 40, BASE - h * 1.5); g.quadraticCurveTo(x + d * 74, BASE - 12, x + d * k * 1.25, BASE + 2); g.lineTo(x + d * 30, BASE + 2); g.closePath(); g.fill(); g.strokeStyle = alpha('#9fd8b4', 0.2); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + d * 40, BASE - h * 1.5); g.quadraticCurveTo(x + d * 74, BASE - 12, x + d * k * 1.25, BASE + 1); g.stroke() }
  // The relay's platform hangs from both trees by its cables.
  if (touches(a, 6 * T, 12 * T, 26 * T, 19 * T)) { g.lineWidth = 2.6; for (const [x0, y0, x1] of [[8, 19, 14.3], [8, 21.5, 16], [29.2, 19, 22.7], [29.2, 21.5, 21]]) { g.strokeStyle = '#0b1d1c'; g.beginPath(); g.moveTo(x0 * T, y0 * T); g.quadraticCurveTo((x0 + x1) / 2 * T, 28.6 * T, x1 * T, 30 * T + 4); g.stroke() } bell(g, 8.4 * T, 19 * T, 1.2); bell(g, 28.8 * T, 19 * T, 1.2) }
  if (touches(a, 8 * T, 70 * T, 9 * T, 9 * T)) sheds(g)
  if (touches(a, 4 * T, 72 * T, 6 * T, 5 * T)) carving(g)
  if (touches(a, 34 * T, 61 * T, 9 * T, 5 * T)) hollow(g)
  if (touches(a, 28 * T, 74 * T, 5 * T, 5 * T)) forks(g, 30.6 * T, BASE)
}

/** Release 1.4 built where it was told: one shed, on the other shed. */
function sheds(g) {
  const shed = (x, y, a, wood) => {
    g.save(); g.translate(x, y); g.rotate(a)
    g.fillStyle = linear(g, -50, 0, 50, 0, [shade(wood, -0.4), wood, shade(wood, -0.5)]); g.fillRect(-48, -86, 96, 88)
    g.strokeStyle = 'rgba(0,0,0,.38)'; g.lineWidth = 1.2; for (let i = -40; i < 48; i += 12) line(g, i, -86, i, 2)
    g.fillStyle = linear(g, 0, -118, 0, -80, ['#6f8f86', '#2b4540']); poly(g, [[-60, -80], [-50, -112], [54, -122], [62, -88]]); g.fill(); g.strokeStyle = 'rgba(4,14,14,.55)'; for (let i = -44; i < 56; i += 9) line(g, i, -82, i + 3, -116)
    g.fillStyle = '#0d1a17'; g.fillRect(-34, -58, 30, 60); g.strokeStyle = shade(wood, 0.2); g.lineWidth = 2; g.strokeRect(-34, -58, 30, 60)
    g.fillStyle = '#ffd58a'; g.fillRect(12, -58, 22, 20); g.strokeStyle = shade(wood, -0.5); g.strokeRect(12, -58, 22, 20); line(g, 23, -58, 23, -38); line(g, 12, -48, 34, -48)
    g.restore()
  }
  shed(12.2 * T, BASE, 0, '#4a4433')
  shed(13.9 * T, BASE - 46, 0.24, '#5a4a35')
  g.fillStyle = '#0a1614'; g.font = '600 9px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillStyle = alpha('#f2c14e', 0.75); g.fillText('1.4', 11.6 * T, BASE - 66); g.save(); g.translate(13.6 * T, BASE - 118); g.rotate(0.24); g.fillText('1.4', 0, 0); g.restore()
}
/** Release numbers cut into the bark, each struck out by the next. */
function carving(g) {
  const x = middle(TRUNKS[0], 76 * T)
  g.save(); g.translate(x + 6, 74.6 * T)
  g.fillStyle = linear(g, 0, -38, 0, 74, ['#8c7a55', '#5c5139']); g.beginPath(); g.moveTo(-30, -32); g.quadraticCurveTo(0, -46, 29, -34); g.quadraticCurveTo(36, 20, 26, 66); g.quadraticCurveTo(-2, 78, -27, 64); g.quadraticCurveTo(-37, 18, -30, -32); g.fill(); g.strokeStyle = '#0a1715'; g.lineWidth = 2.4; g.stroke()
  g.textAlign = 'center'; g.fillStyle = '#231b10'; g.strokeStyle = '#231b10'
  ;['0.9', '1.0', '1.2', '1.4', '2.0'].forEach((v, i) => { const y = -18 + i * 18; g.font = `700 ${13 + (i === 4 ? 4 : 0)}px Georgia, serif`; g.fillText(v, (i % 2) * 4 - 2, y); if (i < 4) { g.lineWidth = 2; line(g, -17, y - 3 + (i % 2) * 2, 18, y - 7 + (i % 3)) } })
  g.restore()
}
/** Somebody small lived here. */
function hollow(g) {
  const [x, y, w, h] = [35 * T, 63 * T, 7 * T, 2 * T]
  g.fillStyle = linear(g, 0, y, 0, y + h, ['#3b2a1b', '#6d4a2a']); g.fillRect(x, y - 2, w, h + 2)
  g.strokeStyle = 'rgba(20,12,6,.5)'; g.lineWidth = 1.4; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + w * 0.55, y + h * 0.4, 20 + i * 22, 9 + i * 11, 0, 0, TAU); g.stroke() }
  g.fillStyle = '#ffd58a'; dot(g, x + 60, y + 24, 10); g.strokeStyle = '#2a1a0e'; g.lineWidth = 3; g.beginPath(); g.arc(x + 60, y + 24, 10, 0, TAU); g.stroke(); g.lineWidth = 1.6; line(g, x + 50, y + 24, x + 70, y + 24); line(g, x + 60, y + 14, x + 60, y + 34)
  g.fillStyle = '#4a3320'; g.fillRect(x + 150, y + h - 13, 46, 4); g.fillRect(x + 154, y + h - 10, 3, 10); g.fillRect(x + 190, y + h - 10, 3, 10) // a table for someone this tall
  g.fillStyle = '#d8f3de'; g.fillRect(x + 162, y + h - 18, 5, 5); g.fillStyle = '#c9543f'; g.fillRect(x + 178, y + h - 19, 9, 6)
  g.strokeStyle = '#d9b77a'; g.lineWidth = 1.2; g.font = 'italic 8px Georgia, serif'; g.textAlign = 'left'; g.fillStyle = '#e8cf9a'; ;['Name the maker,', 'name the thing...'].forEach((s, i) => g.fillText(s, x + 84, y + 38 + i * 10))
}
/** Sorrel's reference tones: twelve tubes on a rail. The ninth is flat; the twelfth has no name. */
function forks(g, x, y) {
  g.fillStyle = '#3c3626'; g.fillRect(x - 58, y - 84, 5, 84); g.fillRect(x + 53, y - 84, 5, 84); g.fillRect(x - 64, y - 88, 128, 6)
  for (let i = 0; i < 12; i++) { const h = 62 - i * 3.6; const X = x - 48 + i * 8.6; g.strokeStyle = '#1a2422'; g.lineWidth = 1; line(g, X, y - 82, X, y - 76); g.fillStyle = linear(g, X - 3, 0, X + 3, 0, ['#5a4a22', i === 11 ? '#9fd8b4' : '#e0b85c', '#4a3a18']); g.fillRect(X - 2.6, y - 76 + (i === 8 ? 5 : 0), 5.2, h) }
}

// ---------------------------------------------------------------- what moves: far masts, boughs, hanging bells
let far = null
let bough = null
/** One length of a distant mast; lengths are stacked. */
function farSprite() {
  if (far) return far
  far = makeCanvas(260, 640)
  const g = far.getContext('2d')
  g.fillStyle = g.strokeStyle = '#ffffff'
  g.fillRect(122, 0, 16, 640)
  for (let i = 0; i < 8; i++) { const y = i * 80 + 12; const w = 60 + (i * 37) % 56; g.lineWidth = 5; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(130, y); g.quadraticCurveTo(130 + d * w * 0.6, y + 2, 130 + d * w, y + 30); g.stroke(); g.lineWidth = 1.8; for (let j = 1; j < 9; j++) { const k = j / 9; line(g, 130 + d * w * k, y + 26 * k * k, 130 + d * w * k - d * 5, y + 26 * k * k + 25 - Math.abs(j - 5) * 2.4) } } g.fillRect(112, y - 7, 36, 6) }
  return far
}
const tints = {}
const tint = (img, c) => (tints[c] ??= (() => { const q = makeCanvas(img.width, img.height); const g = q.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = c; g.fillRect(0, 0, q.width, q.height); return q })())
/** A bough: an aerial that has learnt to be a fir. It hangs from its left end. */
function boughSprite() {
  if (bough) return bough
  bough = makeCanvas(420, 220)
  const g = bough.getContext('2d')
  const at = k => [10 + k * 390, 40 + 74 * k * k - 22 * Math.sin(k * 3)]
  const r = rng('bough')
  for (const [n, c, l, w] of [[70, '#0c2624', 74, 3], [84, '#1d4f43', 62, 2.2], [60, '#4f9a7c', 46, 1.3]]) for (let i = 0; i < n; i++) { const k = 0.05 + 0.95 * i / n; const [x, y] = at(k); const h = l * (0.45 + 0.75 * Math.sin(k * 3.0)) * r.range(0.6, 1.1); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 5, y + h * 0.5, x - 6 + r.range(-8, 8), y + h); g.stroke() }
  g.strokeStyle = '#0b1f1d'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 20; i++) g[i ? 'lineTo' : 'moveTo'](...at(i / 20)); g.stroke(); g.strokeStyle = '#6fae8f'; g.lineWidth = 1.6; g.stroke()
  for (const k of [0.16, 0.24, 0.32]) { const [x, y] = at(k); bell(g, x, y - 9, 1) }
  return bough
}
const r0 = rng('boughs')
const BOUGHS = TRUNKS.flatMap((q, n) => Array.from({ length: 15 }, (_, i) => { const y = (6 + i * 4.7 + r0.range(-0.8, 0.8)) * T; return { x: 0, q, y, d: (i + n) % 2 ? 1 : -1, s: r0.range(0.62, 1.05), p: r0() * 9 } }).filter(b => b.y < 71 * T && !(n && b.d > 0 && b.y > 55 * T && b.y < 67 * T))) // the hollow stays in sight
const FAR = [[0.42, '#3f8f78', 0.34, [130, 430, 700, 1020, 1290], 0.7], [0.66, '#17463f', 0.62, [330, 640, 905, 1220], 1.15]]

function moving(g, view, w) {
  const t = w.t
  const img = boughSprite()
  for (const b of BOUGHS) {
    if (b.y < view.y - 260 || b.y > view.y + view.h + 120) continue
    const x = middle(b.q, b.y) + b.d * half(b.q, b.y) * 0.8
    if (x < view.x - 460 || x > view.x + view.w + 460) continue
    g.save(); g.translate(x, b.y); g.scale(b.d * b.s, b.s); g.rotate(-0.06 + Math.sin(t * 0.55 + b.p) * 0.035 + Math.sin(t * 1.3 + b.p * 2) * 0.012); g.drawImage(img, -14, -40); g.restore()
  }
}
function distance(g, view, w) {
  const img = farSprite()
  for (const [k, c, a, xs, s] of FAR) {
    const ox = view.x * (1 - k)
    const oy = view.y * (1 - k)
    const pic = tint(img, c)
    const H = 640 * s
    for (const [i, x] of xs.entries()) {
      const X = x + ox * 0.8
      if (X < view.x - 200 || X > view.x + view.w + 200) continue
      const y0 = oy + (i * 170) % 300
      // The higher it is, the further it swings.
      const lean = Math.sin(w.t * 0.42 + i * 1.9 + k * 5) * 0.022
      g.save(); g.globalAlpha = a; g.transform(1, 0, lean, 1, X - lean * (view.y + view.h), 0)
      for (let y = y0 + Math.floor((view.y - y0) / H) * H; y < view.y + view.h; y += H) g.drawImage(pic, -130 * s, y, 260 * s, H + 1)
      g.restore()
    }
  }
}
const near = mural(wall, moving)
export const forest = (g, view, w) => { distance(g, view, w); near(g, view, w) }

// ---------------------------------------------------------------- the masts the player raises
defineStructure('signal_mast', {
  geom(e, s) {
    const h = e.h ?? 230
    const c = TONE[s.attrs.tone] ?? '#9fd8b4'
    return { solids: [], box: { x: e.x - 74, y: e.y - h - 56, w: 148, h: h + 60 }, lights: [{ x: e.x, y: e.y - h - 20, r: 190, color: c, power: 0.85 }, { x: e.x, y: e.y - h * 0.45, r: 110, color: c, power: 0.4 }], label: { x: e.x, y: e.y - h - 66 } }
  },
  paint(g, e, s) {
    const h = e.h ?? 230
    const tone = s.attrs.tone
    const c = TONE[tone] ?? '#9fd8b4'
    const { x, y } = e
    g.fillStyle = linear(g, x - 7, 0, x + 7, 0, ['#0e2421', '#7fae9b', '#2c4f47']); poly(g, [[x - 8, y], [x - 3, y - h], [x + 3, y - h], [x + 8, y]]); g.fill()
    g.fillStyle = '#17332f'; poly(g, [[x - 26, y], [x - 9, y - 24], [x + 9, y - 24], [x + 26, y]]); g.fill()
    // Low notes have few large bells, high notes many small ones: the tone can be seen.
    const n = { low: 3, mid: 5, high: 8 }[tone] ?? 4
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n
      const Y = y - 46 - k * (h - 76)
      const w = (tone === 'low' ? 60 : tone === 'mid' ? 46 : 34) * (1.08 - k * 0.45)
      g.strokeStyle = '#17332f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - w, Y + 8); g.quadraticCurveTo(x, Y - 12, x + w, Y + 8); g.stroke(); g.strokeStyle = alpha(c, 0.9); g.lineWidth = 1.4; g.stroke()
      const b = tone === 'low' ? 1.5 : tone === 'mid' ? 1.15 : 0.85
      for (const d of [-1, 1]) { bell(g, x + d * w, Y + 9, b, mix('#e6efe4', c, 0.35)); g.fillStyle = c; dot(g, x + d * w, Y + 9 + 17 * b, 2.6 * b) }
    }
    // The mouth
    g.fillStyle = linear(g, 0, y - h - 44, 0, y - h, [mix(c, '#ffffff', 0.35), c, shade(c, -0.55)]); g.beginPath(); g.moveTo(x - 4, y - h + 6); g.quadraticCurveTo(x - 6, y - h - 22, x - 30, y - h - 40); g.quadraticCurveTo(x, y - h - 30, x + 30, y - h - 40); g.quadraticCurveTo(x + 6, y - h - 22, x + 4, y - h + 6); g.closePath(); g.fill()
  },
  live(g, e, s, th, geo, t, w) {
    const h = e.h ?? 230
    const c = TONE[s.attrs.tone] ?? '#9fd8b4'
    const sung = w?.sung?.[e.site] === undefined ? 0 : clamp(1 - (t - w.sung[e.site]) / 0.9, 0, 1)
    g.globalCompositeOperation = 'lighter'
    for (const k of [0, 0.5]) { const p = (t + k) % 1; g.strokeStyle = alpha(c, (1 - p) * (0.4 + sung * 0.6)); g.lineWidth = 1.6 + sung * 3; g.beginPath(); g.ellipse(e.x, e.y - h - 40, 12 + p * (46 + sung * 70), 5 + p * (18 + sung * 34), 0, 0, TAU); g.stroke() }
    glow(g, e.x, e.y - h - 34, 40 + 50 * sung, c, 0.35 + 0.35 * beat(t) + sung * 0.5)
  },
})

// ---------------------------------------------------------------- spores: the masts' voice, near the ground
/** x = middle, y = top of the cap when it is awake; the stem is a tile high. site: the mast it listens to. */
defineEntity('spore', {
  init(e) { ENTITIES.bounce.init(e); e.h = 14 },
  solids: e => ENTITIES.bounce.solids(e),
  update(e, dt, w) {
    ENTITIES.bounce.update(e, dt, w)
    const mast = w.session.cloud.find('signal_mast', a => a.site === e.site)
    e.tone = mast?.attrs.tone ?? e.tone
    if (w.player.grounded && !w.player.ground?.bounce) w.chain = 0
  },
  bounced(e, w) {
    e.k = 1
    w.chain = (w.chain ?? 0) + 1
    ;(w.sung ??= {})[e.site] = w.t
    const b = (w.t % 1)
    const true_ = b < 0.16 || b > 0.86 // caught on the beat: it sings in harmony
    const step = [0, 4, 7, 12, 16][Math.min(4, w.chain - 1)]
    const semi = (SONG[e.tone] ?? 0) + step
    w.sound('note', { f: pitch(semi) * 2 }); if (true_) { w.sound('note', { f: pitch(semi + 7) * 2, t: 0.09 }); w.sound('note', { f: pitch(semi + 12) * 2, t: 0.18 }) }
    w.bursts.motes(e.x - e.w / 2, e.y - 30, e.w, 14, true_ ? 34 : 16, TONE[e.tone] ?? '#c8f0cf', 3)
    e.ring = { t: w.t, big: true_ }
  },
  draw(g, e, w) {
    const up = e.up
    const c = mix('#3b5a52', TONE[e.tone] ?? '#57c49a', clamp((up - 0.3) / 0.7, 0, 1))
    const base = e.y - 14 + T
    const p = e.live ? beat(w.t) : 0
    const squash = Math.sin(e.k * 7) * 9 * e.k
    const top = base - T * (0.42 + 0.58 * clamp((up - 0.3) / 0.7, 0, 1)) + 1 + squash
    const W = e.w / 2 + 5 + p * 2 - squash * 0.4
    const H = 25 * (0.55 + 0.45 * up) + p * 2
    g.strokeStyle = mix(c, '#d8f3de', 0.5); g.lineCap = 'round'
    g.lineWidth = 13; g.beginPath(); g.moveTo(e.x, base); g.quadraticCurveTo(e.x - 5, (base + top) / 2, e.x, top + 12); g.stroke(); g.strokeStyle = alpha('#0a1f1d', 0.35); g.lineWidth = 2; for (const d of [-3, 2]) { g.beginPath(); g.moveTo(e.x + d, base); g.quadraticCurveTo(e.x + d - 5, (base + top) / 2, e.x + d, top + 12); g.stroke() }
    const droop = (1 - up) * 14
    g.beginPath(); g.moveTo(e.x - W, top + 13 + droop); g.bezierCurveTo(e.x - W, top - H * 0.32, e.x + W, top - H * 0.32, e.x + W, top + 13 + droop); g.quadraticCurveTo(e.x, top + 21 - droop * 0.3, e.x - W, top + 13 + droop); g.closePath()
    g.fillStyle = linear(g, 0, top - 4, 0, top + 20, [mix(c, '#ffffff', 0.45 * up), c, shade(c, -0.5)]); g.fill(); g.strokeStyle = alpha('#ffffff', 0.35 * up); g.lineWidth = 1.3; g.stroke()
    g.fillStyle = alpha('#fffbe8', 0.3 + 0.55 * up); for (const [dx, dy, q] of [[-0.55, 7, 2.6], [-0.18, 3, 3.6], [0.24, 5, 2.8], [0.6, 9, 2.2]]) dot(g, e.x + dx * W, top + dy + droop * Math.abs(dx), q)
    if (!e.live) return
    g.globalCompositeOperation = 'lighter'
    // A soft column shows where it would throw you.
    const n = typeof e.tiles === 'function' ? e.tiles(w.ctx()) : e.tiles
    const reach = n * T
    g.fillStyle = linear(g, 0, top - reach, 0, top, [alpha(c, 0), alpha(c, 0.05 + 0.1 * p)]); g.fillRect(e.x - W * 0.6, top - reach, W * 1.2, reach)
    for (let i = 0; i < 6; i++) { const k = (w.t * 0.5 + i / 6) % 1; glow(g, e.x + Math.sin(i * 2.4 + w.t) * W * 0.5, top - 4 - k * reach, 6 * (1 - k * 0.6), c, (1 - k) * 0.7) }
    if (e.ring && w.t - e.ring.t < 0.7) { const k = (w.t - e.ring.t) / 0.7; g.strokeStyle = alpha(c, 1 - k); g.lineWidth = 3 * (1 - k) + 0.6; for (let i = 0; i < (e.ring.big ? 3 : 1); i++) { g.beginPath(); g.ellipse(e.x, top + 6, W + k * (50 + i * 34), 8 + k * (12 + i * 8), 0, 0, TAU); g.stroke() } }
  },
  light: (e, w) => (e.live ? { x: e.x, y: e.y - 14, r: 92 + 26 * beat(w.t), color: TONE[e.tone] ?? '#57c49a', power: 0.75 } : null),
})
/** A swaying platform: a wire nest on a long cable, with something asleep in it. */
defineEntity('nest', {
  paced: true,
  init: e => ENTITIES.platform.init(e),
  solids: e => [e.solid],
  update: (e, dt, w) => ENTITIES.platform.update(e, dt, w),
  draw(g, e, w) {
    const s = e.solid
    const cx = s.x + s.w / 2
    const ax = (e.path[0][0] + e.path[1][0] + s.w) / 2
    g.strokeStyle = '#0a1f1d'; g.lineWidth = 2; for (const d of [-1, 1]) line(g, cx + d * (s.w / 2 - 6), s.y + 4, ax + d * 5, s.y - 178)
    g.strokeStyle = alpha('#8fc9ad', 0.35); g.lineWidth = 0.8; for (const d of [-1, 1]) line(g, cx + d * (s.w / 2 - 6) - 1, s.y + 4, ax + d * 5 - 1, s.y - 178)
    bell(g, ax, s.y - 190, 1.2)
    const r = rng(e.id)
    for (const [c, k, n] of [['#1a1710', 3.4, 26], ['#8a6f3c', 1.5, 30], ['#e0b85c', 0.9, 16]]) { g.strokeStyle = c; g.lineWidth = k; for (let i = 0; i < n; i++) { const a = r.range(-0.5, 0.5); const b = r.range(-0.5, 0.5); g.beginPath(); g.moveTo(cx + a * s.w * 1.06, s.y + 3 + r() * 5); g.quadraticCurveTo(cx + (a + b) * s.w * 0.5, s.y + 14 + r() * 19, cx + b * s.w * 1.06, s.y + 3 + r() * 5); g.stroke() } }
    g.fillStyle = '#b58f4a'; g.fillRect(s.x, s.y, s.w, 3); g.fillStyle = '#f4dfa4'; g.fillRect(s.x + 3, s.y, s.w - 6, 1.2)
    const p = beat(w.t); g.globalCompositeOperation = 'lighter'; glow(g, cx, s.y + 17, 20 + 6 * p, '#f2c14e', 0.35 + 0.3 * p)
  },
  light: e => ({ x: e.solid.x + e.solid.w / 2, y: e.solid.y + 12, r: 90, color: '#f2c14e', power: 0.5 }),
})
defineProp('wire-nest', (g, p, th, t) => { // on a deck, lined with signal wire; three eggs, and one is an insulator
  const r = rng('nest'); const { x, y } = p
  g.fillStyle = '#e4efe2'; for (const [d, h] of [[-9, 13], [2, 15]]) { g.beginPath(); g.ellipse(x + d, y - h, 6, 8, 0.1 * d, 0, TAU); g.fill() } bell(g, x + 14, y - 24, 0.8)
  for (const [c, k, n] of [['#1a1710', 3, 24], ['#a8823f', 1.4, 30], ['#f0cf7a', 0.9, 14]]) { g.strokeStyle = c; g.lineWidth = k; for (let i = 0; i < n; i++) { const a = r.range(-1, 1); const b = r.range(-1, 1); g.beginPath(); g.moveTo(x + a * 30, y - 13 + r() * 5); g.quadraticCurveTo(x + (a + b) * 14, y + 2 + r() * 2, x + b * 30, y - 13 + r() * 5); g.stroke() } }
  void th; void t
}, { live: true, w: 90, h: 60 })
/** Someone who turns up where they are needed: hidden unless `shown`. */
defineEntity('visitor', { ...ENTITIES.npc, hidden: (e, w) => !test(e.shown, w) })
/** The surveyor's brass peg. It is also where a lookup of the place is heard. */
defineEntity('peg', {
  draw(g, e) { g.fillStyle = linear(g, e.x - 4, 0, e.x + 4, 0, ['#6b5220', '#f0cf7a', '#6b5220']); g.fillRect(e.x - 3, e.y - 26, 6, 26); g.fillStyle = '#a8823f'; rr(g, e.x - 22, e.y - 40, 44, 16, 2); g.fill(); g.strokeStyle = '#3a2c10'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#231a08'; g.font = '700 10px Georgia, serif'; g.textAlign = 'center'; g.fillText(e.text, e.x, e.y - 28.4) },
})

// ---------------------------------------------------------------- fog over the bough
let blob = null
function fogBlob() {
  if (blob) return blob
  blob = makeCanvas(256, 192)
  const g = blob.getContext('2d')
  const r = rng('blob')
  // Billows: each one paler on top, darker beneath.
  for (let i = 0; i < 34; i++) { const x = 128 + r.range(-66, 66); const y = 60 + i / 34 * 76 + r.range(-10, 10); const q = r.range(26, 54); const c = i % 3 ? '96,150,134' : '176,218,200'; g.fillStyle = radial(g, x, y - (i % 3 ? 0 : 9), q, [[0, `rgba(${c},.62)`], [0.55, `rgba(${c},.3)`], [1, `rgba(${c},0)`]]); g.fillRect(0, 0, 256, 192) }
  return blob
}
defineProp('fog-bank', () => {}, {
  live: true, w: 900, h: 600, below: 300,
  /** Drawn after the light: a plan's ghost goes into it and does not come out. */
  glint(g, p, th, t, w) {
    p.open = damp(p.open ?? (w.flags[p.until_] ? 1 : 0), w.flags[p.until_] ? 1 : 0, 1.1, Math.max(0, t - (p.seen ?? t)))
    if (p.open > 0.99) return
    const img = fogBlob()
    const level = w.player.feet < p.y + 160
    const here = level && w.player.feet > p.y - 120 ? w.player.cx : p.x - 320
    p.thick = damp(p.thick ?? 1, level ? 1 : 0.5, 2, Math.max(0, t - (p.seen ?? t)))
    p.seen = t
    for (let i = 0; i < 22; i++) {
      const x = p.x + (i * 7 % 11) * (p.w / 10) + Math.sin(t * 0.13 + i * 1.7) * 26
      const y = p.y + (i < 11 ? -58 : 30) + ((i * 5) % 7 - 3) * 9 + Math.sin(t * 0.17 + i * 2.3) * 16
      const d = (x - here) / T
      g.globalAlpha = clamp((d - 4.6) / 3.2, 0, 1) * (1 - p.open) * p.thick
      if (g.globalAlpha > 0.01) { const W = 420 + p.open * 320; const H = 300 + p.open * 120; g.drawImage(img, x - W / 2, y - H / 2, W, H) }
    }
  },
})

// ---------------------------------------------------------------- the relay, and the rose it is aimed by
export const ROSE = { x: 19, y: 23, r: 4.1 * T, leagues: 9 }
const rose = (deg, leagues) => { const a = (deg - 90) * Math.PI / 180; const d = leagues / ROSE.leagues * ROSE.r; return [ROSE.x * T + Math.cos(a) * d, ROSE.y * T + Math.sin(a) * d] }
defineProp('rose', (g, p, th, t) => { // seen from above, set upright: north is up, one ring for every three leagues
  const [x, y, R] = [ROSE.x * T, ROSE.y * T, ROSE.r]
  g.fillStyle = 'rgba(4,17,19,.72)'; dot(g, x, y, R + 13)
  g.strokeStyle = '#17332f'; g.lineWidth = 13; g.beginPath(); g.arc(x, y, R + 9, 0, TAU); g.stroke(); g.strokeStyle = '#7fae9b'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, R + 15, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, R + 3, 0, TAU); g.stroke()
  g.strokeStyle = '#d8f3de'; for (let d = 0; d < 360; d += 5) { const a = (d - 90) * Math.PI / 180; const l = d % 90 ? (d % 30 ? 4 : 8) : 11; g.lineWidth = d % 30 ? 0.8 : 1.6; line(g, x + Math.cos(a) * (R + 14), y + Math.sin(a) * (R + 14), x + Math.cos(a) * (R + 14 - l), y + Math.sin(a) * (R + 14 - l)) }
  g.setLineDash([2, 6]); g.lineWidth = 1; g.strokeStyle = alpha('#9fd8b4', 0.4); for (const q of [3, 6]) { g.beginPath(); g.arc(x, y, R * q / 9, 0, TAU); g.stroke() } g.setLineDash([])
  g.font = '700 12px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#f3e3c2'; for (const [s, d] of [['0', 0], ['90', 90], ['180', 180], ['270', 270]]) { const [X, Y] = rose(d, 8.1); g.fillText(s, X, Y + 4) }
  g.font = '600 9px Georgia, serif'; g.fillStyle = alpha('#9fd8b4', 0.75); for (const q of [3, 6]) g.fillText(q, x + 5, y + R * q / 9 - 3)
  g.fillStyle = '#17332f'; g.fillRect(x - 4, y + R + 12, 8, 30 * T - y - R - 12)
  for (const [d, s] of [[-1, 'north-ridge'], [1, 'east-fog']]) { const X = x + d * 152; const Y = y + R - 24; g.strokeStyle = '#7fae9b'; g.lineWidth = 1.4; line(g, x + d * 112, y + 86, X, Y); g.fillStyle = linear(g, 0, Y, 0, Y + 20, ['#f0cf7a', '#8a6628']); rr(g, X - 42, Y, 84, 20, 2); g.fill(); g.fillStyle = '#231a08'; g.font = '700 12px Georgia, serif'; g.fillText(s, X, Y + 14) }
  void th; void t
}, { live: true, w: 400, h: 400, below: 400 })
/** A lookup answered: the place it named, on the rose, with what it said. Before that only something like a sound. */
defineEntity('echo', {
  init(e) { const [x, y] = rose(e.bearing, e.distance); e.x = x; e.y = y + 40; e.mx = x; e.my = y },
  update(e, dt, w) { e.k = damp(e.k ?? 0, w.flags[`read:${e.site}`] ? 1 : 0, 5, dt) },
  draw(g, e, w) {
    const c = e.dead ? '#8fa6a8' : '#f2c14e'
    if (!e.dead && !w.flags.answered) { const p = (w.t % 6) / 2.2; if (p < 1) { g.strokeStyle = alpha('#9fd8b4', (1 - p) * 0.35); g.lineWidth = 1; g.beginPath(); g.arc(e.mx, e.my, 3 + p * 17, 0, TAU); g.stroke() } }
    if (e.k < 0.02) return
    g.globalAlpha = e.k
    g.save(); if (!e.dead) { g.globalCompositeOperation = 'lighter'; glow(g, e.mx, e.my, 22 + 8 * beat(w.t), c, 0.8) } g.restore()
    g.fillStyle = c; dot(g, e.mx, e.my, 3.6); g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.arc(e.mx, e.my, 8, 0, TAU); g.stroke()
    // The record, pinned beside the rose
    const rows = [e.site, `bearing    ${e.bearing}`, `distance   ${e.distance}`, `last_lit   ${e.lit}`, `managed_by ${e.by}`]
    const { x: X, y: Y } = record(e)
    g.strokeStyle = alpha(c, 0.6); g.beginPath(); g.moveTo(e.mx + (e.dead ? -9 : 9), e.my); g.lineTo(e.dead ? X + 174 : X, Y + 44); g.stroke()
    g.fillStyle = 'rgba(5,14,17,.92)'; rr(g, X, Y, 174, 88, 3); g.fill(); g.strokeStyle = alpha(c, 0.8); g.stroke()
    g.textAlign = 'left'; g.font = '600 11px ui-monospace, Menlo, monospace'; rows.forEach((s, i) => { g.fillStyle = i ? '#d8f3de' : c; g.fillText(s, X + 10, Y + 18 + i * 15) })
  },
  card: e => (e.k > 0.1 ? record(e) : null),
  light: e => (e.k > 0.1 ? { x: e.mx, y: e.my, r: 70, color: e.dead ? '#8fa6a8' : '#f2c14e', power: 0.6 * e.k } : null),
})
/** Where a beacon's record is pinned. */
const record = e => ({ x: ROSE.x * T + (e.dead ? -ROSE.r - 214 : ROSE.r + 40), y: ROSE.y * T - 84, w: 174, h: 88 })
function beam(g, deg, reach, c, a = 1) {
  const [x0, y0] = rose(0, 0)
  const at = (deg - 90) * Math.PI / 180
  const R = reach / ROSE.leagues * ROSE.r
  g.fillStyle = radial(g, x0, y0, Math.max(R, 1), [[0, alpha(c, 0.75 * a)], [0.9, alpha(c, 0.4 * a)], [1, alpha(c, 0)]]); g.beginPath(); g.moveTo(x0, y0); g.arc(x0, y0, R, at - 0.055, at + 0.055); g.closePath(); g.fill()
  g.strokeStyle = alpha(c, 0.95 * a); g.lineWidth = 1.6; line(g, x0, y0, x0 + Math.cos(at) * R, y0 + Math.sin(at) * R)
  g.fillStyle = c; dot(g, x0, y0, 4)
}
defineStructure('signal_relay', {
  geom(e, s) {
    const forestSite = e.site === 'crown'
    return { box: forestSite ? { x: ROSE.x * T - ROSE.r - 20, y: ROSE.y * T - ROSE.r - 20, w: ROSE.r * 2 + 40, h: e.y - ROSE.y * T + ROSE.r + 24 } : { x: e.x - 60, y: e.y - 116, w: 120, h: 120 }, label: forestSite ? { x: ROSE.x * T + ROSE.r + 122, y: ROSE.y * T + 74 } : { x: e.x, y: e.y - 130 }, lights: [{ x: e.x, y: e.y - 74, r: 150, color: '#f2c14e', power: 0.8 }, ...(forestSite ? [{ x: ROSE.x * T, y: ROSE.y * T, r: 190, color: '#f2c14e', power: 0.5 }] : [])], forestSite, reach: s.reach }
  },
  paint(g, e, s, th, geo) {
    const { x, y } = e
    g.fillStyle = linear(g, x - 14, 0, x + 14, 0, ['#0e2421', '#7fae9b', '#2c4f47']); poly(g, [[x - 18, y], [x - 5, y - 62], [x + 5, y - 62], [x + 18, y]]); g.fill(); g.strokeStyle = '#0e2421'; g.lineWidth = 1.8; for (let i = 0; i < 4; i++) { const w = 14 - i * 2.6; line(g, x - w, y - 6 - i * 14, x + w - 2.6, y - 20 - i * 14) }
    if (!e.live) { dish(g, x, y - 76, s.degrees); if (geo.forestSite) beam(g, s.degrees, s.reach, '#f2c14e') }
  },
  live(g, e, s, th, geo, t, w) {
    const deg = e.shown ?? s.degrees
    dish(g, e.x, e.y - 76, deg)
    g.save(); g.globalCompositeOperation = 'lighter'
    if (geo.forestSite) beam(g, deg, s.reach, '#f2c14e', 0.85 + 0.15 * beat(t))
    const d = Math.sin(deg * Math.PI / 180) >= 0 ? 1 : -1
    const L = 90 + s.reach * 130
    // Out over the trees: the further it carries, the further it can be seen.
    g.translate(e.x + d * 16, e.y - 78); g.scale(d, 1); g.fillStyle = linear(g, 0, 0, L, 0, [alpha('#ffe9b0', 0.32), alpha('#f2c14e', 0.14), alpha('#f2c14e', 0)]); poly(g, [[0, -5], [L, -52 - L * 0.16], [L, 8 - L * 0.1], [0, 6]]); g.fill()
    g.restore(); void w; void th
  },
  update(e, s, dt) { const from = e.shown ?? 0; const d = ((s.degrees - from) % 360 + 540) % 360 - 180; e.shown = from + damp(0, d, 1.8, dt) },
})
function dish(g, x, y, deg) {
  const a = deg * Math.PI / 180
  const k = Math.sin(a)
  g.save(); g.translate(x, y); g.scale(k >= 0 ? 1 : -1, 1); g.rotate(-0.22)
  const w = 8 + 9 * (1 - Math.abs(k))
  g.fillStyle = linear(g, -10, -34, 10, 34, ['#e4efe2', '#7fae9b', '#24443d']); g.beginPath(); g.ellipse(0, 0, w, 36, 0, 0, TAU); g.fill(); g.fillStyle = '#17332f'; g.beginPath(); g.ellipse(3, 0, w * 0.76, 31, 0, 0, TAU); g.fill()
  g.strokeStyle = '#9fc7b5'; g.lineWidth = 2; line(g, 5, -20, 30, 0); line(g, 5, 20, 30, 0); g.fillStyle = '#f2c14e'; dot(g, 31, 0, 4); g.restore()
}

// ---------------------------------------------------------------- the whole wood answers
const CHOIR = [[12.4, 12.5], [25.4, 15], [4.2, 19], [33.8, 22.5], [11.6, 27], [34.4, 31], [4, 35], [22.6, 41], [12.6, 44], [36.4, 52], [4.4, 57], [14.2, 62], [24, 66], [12.4, 72], [35.6, 72.6]]
const TUNE = [24, 19, 21, 16, 19, 14, 16, 12, 14, 9, 12, 7, 9, 4, 0]
/** Lamps in the boughs, crown first. Flag `wave` starts them; each is one mast and one note. */
defineEntity('choir', {
  area: true,
  update(e, dt, w) {
    if (!w.flags.wave) return
    if (e.n === undefined && w.flags.answered) e.n = CHOIR.length // loaded after it happened
    e.t = (e.t ?? 0) + dt; e.n ??= 0
    while (e.n < CHOIR.length && e.t > 0.3 + e.n * 0.34) { const [x, y] = CHOIR[e.n]; w.sound('note', { f: pitch(TUNE[e.n]) * 2, long: true }); w.bursts.motes(x * T - 20, y * T - 20, 40, 40, 12, '#ffe3a8', 1.4); e.n++ }
  },
  draw(g, e, w) {
    CHOIR.forEach(([x, y], i) => {
      const [X, Y] = [x * T, y * T]
      if (!w.camera || Y < w.camera.view.y - 160 || Y > w.camera.view.y + w.camera.view.h + 80) return
      const on = i < (e.n ?? 0)
      const s = Math.sin(w.t * 0.7 + i * 1.9) * 0.05
      g.save(); g.translate(X, Y - 110); g.rotate(s)
      g.strokeStyle = '#0a1f1d'; g.lineWidth = 2; line(g, 0, 0, 0, 96); bell(g, 0, 92, 1.15, on ? '#fff0c4' : '#6f8f86')
      g.fillStyle = on ? '#ffe9b0' : '#1c3a36'; g.beginPath(); g.ellipse(0, 114, 7, 9, 0, 0, TAU); g.fill()
      if (on) { const k = clamp(1 - (e.t - 0.3 - i * 0.34), 0, 1) || 0; g.globalCompositeOperation = 'lighter'; glow(g, 0, 112, 50 + 60 * k, '#f2c14e', 0.6 + 0.4 * k) }
      g.restore()
    })
  },
  lights: (e, w) => CHOIR.slice(0, e.n ?? 0).filter(([, y]) => Math.abs(y * T - w.camera.y - 300) < 900).map(([x, y]) => ({ x: x * T, y: y * T + 4, r: 190, color: '#f2c14e', power: 0.75 })),
})
/** One point, a long way east. */
defineProp('answer', () => {}, {
  live: true, w: 500, h: 300, below: 200,
  glint(g, p, th, t) {
    p.since ??= t
    const k = t - p.since
    const a = k < 0.9 ? smooth(k / 0.9) : k < 1.5 ? 1 - smooth((k - 0.9) / 0.6) * 0.85 : k < 2.2 ? 0.15 + 0.85 * smooth((k - 1.5) / 0.7) : 0.85 + 0.15 * Math.sin(k * 2)
    g.globalCompositeOperation = 'lighter'; glow(g, p.x, p.y, 74, '#cfe6ff', 0.85 * a); glow(g, p.x, p.y, 22, '#ffffff', a); g.fillStyle = alpha('#cfe6ff', 0.4 * a); g.fillRect(p.x - 74, p.y - 0.7, 148, 1.4)
  },
})
/** The dead lamp on the north ridge: only the beam ever shows it. */
defineProp('dead-lamp', (g, p, th, t) => { p.k = Math.min(1, (p.k ?? 0) + 0.02); g.globalAlpha = p.k; g.fillStyle = '#0c2624'; g.beginPath(); g.moveTo(p.x - 150, p.y + 60); g.quadraticCurveTo(p.x - 20, p.y - 14, p.x + 120, p.y + 60); g.closePath(); g.fill(); g.strokeStyle = '#cfe0d6'; g.lineWidth = 2.6; line(g, p.x, p.y + 6, p.x, p.y - 44); line(g, p.x, p.y - 44, p.x + 12, p.y - 44); g.lineWidth = 1.4; g.strokeRect(p.x + 8, p.y - 42, 8, 11); void th; void t }, { live: true, w: 320, h: 100, below: 80 })
