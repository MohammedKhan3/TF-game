// Dressing of the Core: a ring of 412 sockets in the dark, with a bare patch, and what comes back into it. Each sector lights in the
// colours of the chapter that taught it. Behind the fog, the only thing that never went out.
import { TAU, TILE, alpha, clamp, dot, glow, line, linear, mix, poly, radial, rng, rr, shade } from '../../engine/util.js'
import { STRUCTURES, defineStructure } from '../structures.js'
import { mural, touches } from './mural.js'
import { defineProp } from './props.js'
import './ch07.js'

const T = TILE
const BRASS = '#d9b44a'
const SERIF = '"Iowan Old Style", Palatino, Georgia, serif'
export const RING = { x: 41 * T, y: 62 * T, r: 25.5 * T }
/** Where each sector sits on the ring (degrees, clockwise from the top) and the light it brings back. */
export const SECTORS = {
  water: { from: 200, to: 268, colors: ['#8f6bd0', '#e2c15a'], at: [6, 80] },
  spires: { from: 142, to: 198, colors: ['#ffffff', '#e0454e'], at: [37, 73] },
  lamps: { from: 100, to: 140, colors: ['#ffb04a', '#f0762c'], at: [58, 60] },
  gate: { from: 270, to: 352, colors: ['#5fd0c5', '#c97b2a'], at: [52, 49] },
  crossing: { from: -6, to: 80, colors: ['#8fd3a4', '#f2c14e'], at: [64, 50] },
}
const rad = d => (d - 90) * Math.PI / 180
const on = (r, d) => [RING.x + Math.cos(rad(d)) * r, RING.y + Math.sin(rad(d)) * r]
/** 412 of them: three rows round the ring, none at all between 82 and 98 degrees. */
const SOCKETS = (() => {
  const out = []; const span = 344; const rows = [138, 137, 137]
  rows.forEach((n, j) => { for (let i = 0; i < n; i++) { const d = 98 + (i + 0.5) * span / n; const a = d % 360; const s = Object.entries(SECTORS).find(([, q]) => (a >= q.from && a <= q.to) || (a - 360 >= q.from && a - 360 <= q.to)); const [x, y] = on(RING.r + (j - 1) * 24, d); out.push({ x, y, a: rad(d), id: s?.[0] ?? null, k: s ? ((a > 270 && s[1].from < 0 ? a - 360 : a) - s[1].from) / (s[1].to - s[1].from) : 0, j }) } })
  return out
})()

const walls = mural((g, a) => {
  // The band itself, and what holds it
  const near = touches(a, RING.x - RING.r - 60, RING.y - RING.r - 60, RING.r * 2 + 120, RING.r * 2 + 120)
  if (near) {
    g.save()
    for (const [lw, c] of [[104, '#070c17'], [96, '#182743'], [88, '#101c33']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(RING.x, RING.y, RING.r, 0, TAU); g.stroke() }
    for (const [r, c] of [[-46, '#3e5a86'], [46, '#2a4068'], [-13, '#1d2f50'], [13, '#1d2f50']]) { g.strokeStyle = c; g.lineWidth = r * r > 400 ? 2.4 : 1; g.beginPath(); g.arc(RING.x, RING.y, RING.r + r, 0, TAU); g.stroke() }
    for (let d = 0; d < 360; d += 12) { g.strokeStyle = '#0a1222'; g.lineWidth = 5; line(g, ...on(RING.r - 45, d), ...on(RING.r + 45, d)); g.strokeStyle = '#33507c'; g.lineWidth = 1; line(g, ...on(RING.r - 45, d + 0.22), ...on(RING.r + 45, d + 0.22)); for (const r of [-38, 38]) { g.fillStyle = '#5673a0'; dot(g, ...on(RING.r + r, d), 2.2) } }
    // The bare patch: a clean plate, brushed, never drilled
    g.strokeStyle = '#223658'; g.lineWidth = 86; g.beginPath(); g.arc(RING.x, RING.y, RING.r, rad(81.5), rad(98.5)); g.stroke(); g.strokeStyle = alpha('#6f8dba', 0.22); g.lineWidth = 0.8; for (let i = -40; i <= 40; i += 5) { g.beginPath(); g.arc(RING.x, RING.y, RING.r + i, rad(82), rad(98)); g.stroke() }
    for (const s of SOCKETS) { g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.fillStyle = '#04070e'; rr(g, -7.5, -5, 15, 10, 3); g.fill(); g.strokeStyle = '#3a5580'; g.lineWidth = 1.1; g.stroke(); g.restore() }
    // Spokes of old pipework to the middle
    for (const d of [24, 52, 128, 160, 214, 246, 292, 330]) { const [x, y] = on(RING.r - 48, d); const [u, v] = on(90, d); g.strokeStyle = '#0b1426'; g.lineWidth = 13; line(g, x, y, u, v); g.strokeStyle = '#1b2c4a'; g.lineWidth = 9; line(g, x, y, u, v); g.strokeStyle = alpha('#54719e', 0.35); g.lineWidth = 1.4; line(g, x - 2, y - 2, u - 2, v - 2) }
    g.restore()
  }
  // Every speaking tube ends at one chair
  if (touches(a, 34 * T, 56 * T, 24 * T, 25 * T)) {
    const r = rng('tubes')
    for (let i = 0; i < 13; i++) { const x0 = (35 + i * 1.75 + r.range(-0.3, 0.3)) * T; const x1 = (44.9 + (i - 6) * 0.11) * T; for (const [lw, k] of [[8, -0.72], [5.4, -0.45], [1.4, -0.05]]) { g.strokeStyle = shade(BRASS, k); g.lineWidth = lw; g.beginPath(); g.moveTo(x0, 57 * T); g.bezierCurveTo(x0, 70 * T, x1, 67 * T, x1, 77.6 * T); g.stroke() } }
    g.fillStyle = linear(g, 0, 76.9 * T, 0, 78 * T, [shade(BRASS, 0), shade(BRASS, -0.6)]); rr(g, 43.9 * T, 77 * T, 2 * T, 0.8 * T, 8); g.fill()
  }
  // Hook mast: six arms, six names
  if (touches(a, 54 * T, 46 * T, 9 * T, 35 * T)) {
    g.fillStyle = linear(g, 57.8 * T, 0, 58.3 * T, 0, ['#5673a0', '#1b2c4a', '#0b1426']); g.fillRect(57.85 * T, 47 * T, 0.32 * T, 33 * T)
    for (const [n, x, y] of HOOKS) { const cx = 58 * T; const hx = x * T; g.strokeStyle = '#0b1426'; g.lineWidth = 7; line(g, cx, y * T - 30, hx, y * T - 8); g.strokeStyle = '#4a6896'; g.lineWidth = 3; line(g, cx, y * T - 31, hx, y * T - 9); g.fillStyle = '#4a6896'; dot(g, hx, y * T - 7, 4)
      const w = 74; const px = x < 58 ? hx - 92 : hx + 18; g.fillStyle = linear(g, 0, y * T - 27, 0, y * T - 7, ['#e2c477', '#8a6a2c']); rr(g, px, y * T - 27, w, 20, 2); g.fill(); g.fillStyle = '#21180a'; g.font = '600 13px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillText(n, px + w / 2, y * T - 12.6) }
  }
  // Round window onto the fog
  if (touches(a, 50 * T, 73 * T, 7 * T, 7 * T)) { g.fillStyle = '#0b1426'; dot(g, WIN.x, WIN.y, WIN.r + 11); g.strokeStyle = '#4a6896'; g.lineWidth = 3; g.beginPath(); g.arc(WIN.x, WIN.y, WIN.r + 9, 0, TAU); g.stroke() }
}, (g, view, w) => {
  const L = w.core ?? {}
  g.save(); g.globalCompositeOperation = 'lighter'
  for (const [id, s] of Object.entries(SECTORS)) { const k = L[id] ?? 0; if (k < 0.01) continue; const breathe = 0.9 + 0.1 * Math.sin(w.t * 0.8 + s.from); const mid = on(RING.r, (s.from + s.to) / 2)
    glow(g, ...mid, 520, s.colors[1], 0.2 * k * breathe); glow(g, s.at[0] * T, s.at[1] * T, 420, s.colors[0], 0.16 * k)
    g.lineWidth = 92; g.strokeStyle = alpha(s.colors[0], 0.13 * k * breathe); g.beginPath(); g.arc(RING.x, RING.y, RING.r, rad(s.from), rad(s.from + (s.to - s.from) * k)); g.stroke() }
  g.restore()
  for (const s of SOCKETS) { if (!s.id || s.x < view.x - 20 || s.x > view.x + view.w + 20 || s.y < view.y - 20 || s.y > view.y + view.h + 20) continue
    const k = clamp((L[s.id] ?? 0) * 1.15 - s.k * 0.15 - (1 - (L[s.id] ?? 0)) * s.k, 0, 1); if (k < 0.02) continue
    const c = SECTORS[s.id].colors[(s.j + Math.floor(s.k * 30)) % 5 === 0 ? 1 : 0]; g.save(); g.translate(s.x, s.y); g.rotate(s.a); g.fillStyle = alpha(c, k * (0.82 + 0.18 * Math.sin(w.t * 1.7 + s.k * 40 + s.j))); rr(g, -6, -3.6, 12, 7.2, 2.4); g.fill(); g.fillStyle = alpha('#ffffff', 0.55 * k); g.fillRect(-3, -1.4, 6, 1.4); g.restore() }
  window_(g, w)
})
export const HOOKS = [['bettany', 56, 64.7], ['casimir', 60, 61.7], ['idony', 56, 58.7], ['ottoline', 60, 55.7], ['sorrel', 56, 52.7], ['tamsin', 60, 49.7]]
const WIN = { x: 53.6 * T, y: 76.4 * T, r: 62 }
function window_(g, w) {
  g.save(); g.beginPath(); g.arc(WIN.x, WIN.y, WIN.r, 0, TAU); g.clip()
  g.fillStyle = linear(g, 0, WIN.y - WIN.r, 0, WIN.y + WIN.r, ['#0a1428', '#1f3558', '#4b668e']); g.fillRect(WIN.x - WIN.r, WIN.y - WIN.r, WIN.r * 2, WIN.r * 2)
  for (let i = 0; i < 6; i++) { g.save(); g.translate(WIN.x - 60 + ((i * 47 + w.t * (4 + i)) % 170), WIN.y + 8 + i * 9); g.scale(1, 0.3); glow(g, 0, 0, 74, '#9db6d8', 0.35); g.restore() }
  const k = w.flags['ch8.beacon'] ? 1 : 0.34; const blink = 0.8 + 0.2 * Math.sin(w.t * 1.9)
  g.globalCompositeOperation = 'lighter'; glow(g, WIN.x + 18, WIN.y - 6, 40 * k + 8, '#ffcf7a', k * blink); glow(g, WIN.x + 18, WIN.y - 6, 10, '#fff2cf', k * blink); g.restore()
  g.strokeStyle = '#22365a'; g.lineWidth = 5; line(g, WIN.x, WIN.y - WIN.r, WIN.x, WIN.y + WIN.r); line(g, WIN.x - WIN.r, WIN.y, WIN.x + WIN.r, WIN.y); g.strokeStyle = '#0b1426'; g.lineWidth = 9; g.beginPath(); g.arc(WIN.x, WIN.y, WIN.r + 1, 0, TAU); g.stroke()
}
export const BEHIND = (g, view, w) => { walls(g, view, w) }

// ---------------------------------------------------------------- structures as this place builds them
const weir = STRUCTURES.reach_weir
defineStructure('reach_weir', {
  ...weir,
  geom(e, s) { const b = weir.geom(e, s); return e.core ? { ...b, solids: [], focus: { x: 0, y: b.box.y - 80, w: b.wall.x + b.wall.w + 60, h: b.box.h - 20 }, box: { x: 0, y: b.box.y - 10, w: b.wall.x + b.wall.w + 60, h: b.box.h + 200 }, lights: [{ x: e.x, y: b.wall.y, r: 190, color: '#c9b4ff', power: 0.6 }] } : b },
  paint(g, e, s, th, geo) {
    if (!e.core) return weir.paint(g, e, s, th, geo)
    const b = geo.wall; const foot = e.y + 190
    poly(g, [[b.x + b.w * 0.34, b.y], [b.x + b.w * 0.84, b.y], [b.x + b.w + 40, foot], [b.x - 26, foot]]); g.fillStyle = linear(g, b.x, 0, b.x + b.w + 30, 0, ['#8c86b8', '#6a6a98', '#33365e']); g.fill(); g.save(); g.clip()
    for (let y = b.y + 32, i = 0; y < foot; y += 32, i++) { g.fillStyle = 'rgba(10,8,30,.4)'; g.fillRect(0, y, b.x + b.w + 80, 2.2); g.fillStyle = 'rgba(230,220,255,.16)'; g.fillRect(0, y + 2, b.x + b.w + 80, 1.2); for (let x = b.x - 40 + (i % 2) * 24; x < b.x + b.w + 60; x += 48) { g.fillStyle = 'rgba(10,8,30,.26)'; g.fillRect(x, y, 1.6, 32) } }
    g.restore(); g.fillStyle = linear(g, 0, b.y - 6, 0, b.y + 10, ['#f1e6ff', '#9f95cc']); rr(g, b.x + b.w * 0.34 - 10, b.y - 4, b.w * 0.5 + 20, 13, 2); g.fill()
    const n = Math.round(s.h); g.fillStyle = BRASS; g.font = `700 24px ${SERIF}`; g.textAlign = 'center'; g.fillText(String(n), b.x + b.w * 0.6, b.y + 42)
  },
  live() {},
})
const town = STRUCTURES.reach_settlement
/** Small Hours: thirty-seven front doors, a lamp by each, and one great one that is turned outward. */
defineStructure('reach_settlement', {
  ...town,
  geom(e, s) { if (!e.core) return town.geom(e, s); const w = 19 * T; return { box: { x: e.x - w / 2, y: e.y - 330, w, h: 334 }, label: { x: e.x - 60, y: e.y - 250 }, lights: [{ x: e.x - 150, y: e.y - 60, r: 330, color: '#ffcf7a', power: 0.9, glow: 0 }, { x: e.x + 150, y: e.y - 60, r: 330, color: '#ffb95a', power: 0.9, glow: 0 }] } },
  paint(g, e, s, th, geo) {
    if (!e.core) return town.paint(g, e, s, th, geo)
    const r = rng('small-hours'); const x0 = geo.box.x; const COL = ['#5b6a8e', '#7a5a62', '#4d6f72', '#8a7452', '#5a5480']
    const row = (y, n, x, step, back) => { for (let i = 0; i < n; i++) { const q = x + i * step; const h = r.range(74, 112) - back * 8; const c = mix(r.pick(COL), '#0c1526', 0.35 + back * 0.12)
      g.fillStyle = linear(g, q, 0, q + step, 0, [shade(c, 0.12), c, shade(c, -0.3)]); g.fillRect(q, y - h, step - 1, h); g.fillStyle = shade(c, -0.45); poly(g, [[q - 3, y - h], [q + step * 0.5, y - h - 22 - r() * 12], [q + step + 2, y - h]]); g.fill(); if (r() < 0.45) { g.fillRect(q + step * 0.68, y - h - 26, 6, 20) }
      g.fillStyle = r() < 0.5 ? '#ffd98a' : '#ffbf66'; for (const [a, b] of [[0.22, 0.26], [0.62, 0.26], [0.62, 0.55]]) g.fillRect(q + step * a, y - h + h * b, 7, 10); g.fillStyle = '#24160f'; g.fillRect(q + 7, y - 26, 10, 26); g.fillStyle = BRASS; dot(g, q + 15, y - 13, 1.1) // the door
      g.strokeStyle = '#1a2233'; g.lineWidth = 1.4; line(g, q + 20, y - 34, q + 25, y - 34); g.fillStyle = '#fff0c4'; dot(g, q + 25, y - 30, 3) } }
    // Upper lane on its own terrace, lower lane on ours: 18 and 19.
    row(e.y - 122, 18, x0 + 16, 32, 1); g.fillStyle = linear(g, 0, e.y - 122, 0, e.y, ['#6d7da0', '#1b2740']); g.fillRect(x0 + 6, e.y - 122, 19 * T - 14, 24); g.fillStyle = '#a9b9d8'; g.fillRect(x0 + 6, e.y - 122, 19 * T - 14, 2); g.fillStyle = '#152038'; g.fillRect(x0 + 6, e.y - 98, 19 * T - 14, 98)
    row(e.y, 19, x0 + 2, 32, 0)
    // The beacon, on a mast of many woods
    const bx = x0 + 14.6 * T; g.strokeStyle = '#1a140f'; g.lineWidth = 9; line(g, bx, e.y - 120, bx, e.y - 300); g.strokeStyle = '#8a6a48'; g.lineWidth = 5; line(g, bx, e.y - 120, bx, e.y - 300); g.strokeStyle = '#c9b089'; g.lineWidth = 1.6; for (const y of [150, 196, 240, 280]) line(g, bx - 5, e.y - y, bx + 5, e.y - y - 4); g.fillStyle = '#5b4030'; g.fillRect(bx - 22, e.y - 304, 44, 6)
  },
  live(g, e, s, th, geo, t) { if (!e.core) return; const [x, y] = BEACON; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 90 + Math.sin(t * 2.1) * 5, '#ffcf7a', 0.9); const a = Math.PI + 0.09 + Math.sin(t * 0.3) * 0.02; g.fillStyle = radial(g, x, y, 900, [alpha('#ffe2a0', 0.32), alpha('#ffcf7a', 0.1), alpha('#ffcf7a', 0)]); poly(g, [[x, y - 9], [x + Math.cos(a - 0.08) * 900, y + Math.sin(a - 0.08) * 900], [x + Math.cos(a + 0.08) * 900, y + Math.sin(a + 0.08) * 900], [x, y + 9]]); g.fill(); g.restore(); g.fillStyle = '#fff6dc'; dot(g, x, y, 11); g.strokeStyle = '#5b4030'; g.lineWidth = 3; g.strokeRect(x - 13, y - 15, 26, 28) },
})
export const TOWN_AT = 82.1
export const BEACON = [(TOWN_AT - 9.5 + 14.6) * T, 51 * T - 318]

// ---------------------------------------------------------------- props
defineProp('k-plate', (g, p) => { // engraved brass on a post
  const w = p.wide ?? 104; if (!p.bare) { g.fillStyle = '#0b1426'; g.fillRect(p.x - 3, p.y - 30 - (p.up ?? 0), 6, 30 + (p.up ?? 0)) } g.save(); g.translate(0, -(p.up ?? 0)); g.fillStyle = linear(g, 0, p.y - 58, 0, p.y - 24, ['#f0d48c', '#8a6a2c']); rr(g, p.x - w / 2, p.y - 60, w, 35, 3); g.fill(); g.strokeStyle = '#4d3a16'; g.lineWidth = 1; g.strokeRect(p.x - w / 2 + 3, p.y - 57, w - 6, 29); g.fillStyle = '#21180a'; g.textAlign = 'center'; g.font = '600 11px ui-monospace, Menlo, monospace'; g.fillText(p.text, p.x, p.y - 46); g.font = `italic 11px ${SERIF}`; g.fillText(p.note ?? '', p.x, p.y - 33); g.restore()
}, { w: 160, h: 140, light: p => ({ x: p.x, y: p.y - 44, r: 74, color: '#ffe0a0', power: 0.42, glow: 0.12 }) })
defineProp('k-desk', (g, p) => {
  const { x, y } = p; g.fillStyle = '#3a2a24'; g.fillRect(x - 44, y - 30, 7, 30); g.fillRect(x + 37, y - 30, 7, 30); g.fillStyle = linear(g, 0, y - 36, 0, y - 28, ['#a87a52', '#5b3d28']); g.fillRect(x - 50, y - 36, 100, 7); g.fillStyle = '#fbf3de'; poly(g, [[x - 34, y - 37], [x - 8, y - 37], [x - 5, y - 40], [x - 31, y - 40]]); g.fill()
}, { w: 110, h: 50 })
defineProp('k-throne', (g, p) => { // STATE THE REACH
  const { x, y } = p; g.fillStyle = linear(g, x - 30, 0, x + 30, 0, ['#7c5fa8', '#4a2f6b', '#221433']); g.beginPath(); g.moveTo(x - 27, y); g.lineTo(x - 30, y - 84); g.quadraticCurveTo(x, y - 116, x + 30, y - 84); g.lineTo(x + 27, y); g.closePath(); g.fill(); g.strokeStyle = BRASS; g.lineWidth = 2.6; g.stroke(); g.fillStyle = '#2d1b43'; g.fillRect(x - 21, y - 34, 42, 34); g.fillStyle = '#8b6fb8'; rr(g, x - 25, y - 39, 50, 9, 3); g.fill(); g.fillStyle = BRASS; g.font = `700 8.4px ${SERIF}`; g.textAlign = 'center'; g.fillText('STATE', x, y - 81); g.fillText('THE REACH', x, y - 70)
}, { w: 80, h: 120, light: p => ({ x: p.x, y: p.y - 60, r: 150, color: '#ffd9a0', power: 0.6, glow: 0.25 }) })
defineProp('k-lectern', (g, p) => { const { x, y } = p; g.fillStyle = '#4a3427'; poly(g, [[x - 5, y], [x - 3, y - 32], [x + 3, y - 32], [x + 5, y]]); g.fill(); g.fillStyle = '#7a563c'; poly(g, [[x - 19, y - 30], [x + 19, y - 40], [x + 19, y - 35], [x - 19, y - 25]]); g.fill(); if (p.what === 'book') { g.fillStyle = '#1f2a38'; poly(g, [[x - 15, y - 33], [x + 15, y - 41], [x + 15, y - 46], [x - 15, y - 38]]); g.fill(); g.fillStyle = '#e6b3cd'; for (let i = 0; i < 5; i++) dot(g, x + 3 + Math.cos(i * 1.26) * 2.6, y - 44 + Math.sin(i * 1.26) * 2, 1.6) } else { g.fillStyle = '#fbf3de'; poly(g, [[x - 14, y - 31], [x + 13, y - 38.6], [x + 14, y - 41], [x - 13, y - 34]]); g.fill(); g.fillStyle = '#c1121f'; dot(g, x + 8, y - 38, 1.8) } }, { w: 50, h: 56, light: p => ({ x: p.x, y: p.y - 40, r: 80, color: '#ffe6b0', power: 0.45, glow: 0.2 }) })
defineProp('k-board', (g, p) => { const { x, y } = p; g.fillStyle = '#4a3427'; for (const d of [-30, 30]) g.fillRect(x + d - 3, y - 84, 6, 84); g.fillStyle = '#8a6448'; g.fillRect(x - 38, y - 86, 76, 50); poly(g, [[x - 44, y - 86], [x, y - 102], [x + 44, y - 86]]); g.fill(); const r = rng('board'); for (let i = 0; i < 6; i++) { g.save(); g.translate(x - 26 + (i % 3) * 25, y - 74 + Math.floor(i / 3) * 23); g.rotate(r.range(-0.1, 0.1)); g.fillStyle = r.pick(['#fbf3de', '#f4dfb4', '#e3ecf4']); g.fillRect(-9, -8, 19, 17); g.fillStyle = 'rgba(40,30,50,.5)'; for (let q = 0; q < 3; q++) g.fillRect(-6, -4 + q * 4, 12 - q * 3, 1); g.restore() } }, { w: 100, h: 110, light: p => ({ x: p.x, y: p.y - 60, r: 110, color: '#ffd98a', power: 0.7, glow: 0.2 }) })
defineProp('k-founders', (g, p) => { // the first page, framed, in the first room
  const { x, y } = p; g.fillStyle = linear(g, x - 34, y - 96, x + 34, y - 20, ['#d9b44a', '#6b4f1c']); g.fillRect(x - 34, y - 96, 68, 82); g.fillStyle = '#f6ecd0'; g.fillRect(x - 27, y - 89, 54, 68); g.fillStyle = 'rgba(50,36,20,.65)'; for (let i = 0; i < 8; i++) g.fillRect(x - 20, y - 78 + i * 6, 40 - (i * 13) % 17, 1.5)
}, { w: 80, h: 110, light: p => ({ x: p.x, y: p.y - 56, r: 160, color: '#ffe6b0', power: 0.9, glow: 0.4 }) })
defineProp('k-stump', (g, p) => { // the foot of a spire that is not there: its figure is cut in the stone
  const { x, y } = p; const w = p.wide * T; g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, ['#c9d2dc', '#8b9bb0', '#3f5068']); g.fillRect(x - w / 2, y - 12, w, 12); g.fillStyle = '#eef2f6'; g.fillRect(x - w / 2, y - 12, w, 1.6)
}, { w: 210, h: 20 })
