// Decor registry. A prop is {type, x, y, ...options}; (x, y) is the middle of its foot in world pixels.
// draw(g, prop, theme, t, rng). Props with `live: true` are redrawn every frame, the others are baked into cached chunks.
import { TAU, alpha, curve, dot, glow, line, linear, mix, poly, radial, rng, rr, shade } from '../../engine/util.js'

export const PROPS = {}
/** Registers a prop. opts: {live, w, h} (bounds used for culling), light(prop, theme) -> light or null. */
export function defineProp(type, draw, opts = {}) { PROPS[type] = { draw, w: 90, h: 120, ...opts } }

const metalFill = (g, x, w, c) => linear(g, x, 0, x + w, 0, [[0, shade(c, -0.45)], [0.3, shade(c, 0.12)], [0.55, c], [1, shade(c, -0.55)]])
const box = (g, x, y, w, h, c, r = 2) => { g.fillStyle = linear(g, 0, y, 0, y + h, [shade(c, 0.1), shade(c, -0.35)]); rr(g, x, y, w, h, r); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke() }
const rim = (g, x, y, w, c, a = 0.6) => { g.fillStyle = alpha(c, a); g.fillRect(x, y, w, 1.1) }

// --- buildings and rooms: x,y = top-left corner, w,h in pixels
defineProp('room', (g, p, th, t, r) => {
  const { x, y, w, h } = p
  const c = p.color ?? mix(th.wood, th.ground.deep, 0.45)
  g.save()
  rr(g, x, y, w, h, 3); g.clip()
  g.fillStyle = linear(g, 0, y, 0, y + h, [shade(c, -0.35), shade(c, 0.02)]); g.fillRect(x, y, w, h)
  if ((p.style ?? 'plank') === 'plank') for (let i = 0; i < w; i += 15) { g.fillStyle = alpha(r() < 0.5 ? '#000000' : th.pale, r.range(0.02, 0.07)); g.fillRect(x + i, y, 15, h); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + i, y, 1.2, h); if (r() < 0.5) { g.fillStyle = 'rgba(0,0,0,.35)'; dot(g, x + i + r.range(4, 11), y + r() * h, 1.4) } }
  else for (let j = 0; j < h; j += 22) for (let i = -((j / 22) % 2) * 24; i < w; i += 48) { g.fillStyle = alpha(r() < 0.5 ? '#000000' : th.pale, r.range(0.01, 0.07)); g.fillRect(x + i, y + j, 48, 22); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.strokeRect(x + i, y + j, 48, 22) }
  for (let i = 0; i <= w; i += Math.max(96, w / Math.round(w / 130))) { g.fillStyle = shade(c, -0.5); g.fillRect(x + i - 5, y, 10, h); g.fillStyle = alpha(th.pale, 0.1); g.fillRect(x + i - 5, y, 1.4, h) }
  g.fillStyle = shade(c, -0.55); g.fillRect(x, y, w, 9); g.fillRect(x, y + h - 7, w, 7)
  g.fillStyle = radial(g, x + w / 2, y + h * 0.45, Math.max(w, h) * 0.75, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); g.fillRect(x, y, w, h)
  g.restore()
}, { box: true, z: -2 })
defineProp('roof', (g, p, th) => { // shingled gable; x,y = top-left of the wall it covers
  const { x, y, w } = p
  const h = p.h ?? 70
  const c = p.color ?? mix(th.wood, th.ink, 0.45)
  g.save()
  poly(g, [[x - 24, y + 5], [x + w * 0.24, y - h], [x + w * 0.76, y - h], [x + w + 24, y + 5]])
  g.fillStyle = linear(g, 0, y - h, 0, y, [shade(c, 0.12), shade(c, -0.4)]); g.fill(); g.clip()
  g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.2
  for (let j = 0, row = 0; j < h; j += 11, row++) { line(g, x - 30, y - j, x + w + 30, y - j); for (let i = (row % 2) * 9; i < w + 60; i += 18) line(g, x - 30 + i, y - j, x - 30 + i, y - j - 11) }
  g.restore()
  g.strokeStyle = alpha(th.ground.rim, 0.55); g.lineWidth = 1.6
  g.beginPath(); g.moveTo(x - 24, y + 5); g.lineTo(x + w * 0.24, y - h); g.lineTo(x + w * 0.76, y - h); g.lineTo(x + w + 24, y + 5); g.stroke()
  g.fillStyle = shade(c, -0.6); g.fillRect(x - 26, y + 3, w + 52, 5)
  if (p.chimney !== false) { box(g, x + w * 0.66, y - h - 26, 18, 34, th.metal, 1); g.fillStyle = shade(th.metal, -0.5); g.fillRect(x + w * 0.66 - 3, y - h - 29, 24, 5) }
}, { box: true, z: -1 })

defineProp('window', (g, p, th, t) => {
  const w = p.w ?? 34
  const h = p.h ?? 42
  const x = p.x - w / 2
  const y = p.y - h
  const on = p.lit !== false
  g.fillStyle = on ? linear(g, 0, y, 0, y + h, [mix(th.light, '#ffffff', 0.45), th.light]) : linear(g, 0, y, 0, y + h, [th.sky[2], th.sky.at(-1)]); g.fillRect(x, y, w, h)
  g.strokeStyle = shade(th.wood, -0.5); g.lineWidth = 4; g.strokeRect(x, y, w, h)
  g.lineWidth = 2.4; line(g, p.x, y, p.x, y + h); line(g, x, y + h * 0.45, x + w, y + h * 0.45)
  g.fillStyle = shade(th.wood, 0.08); g.fillRect(x - 5, y + h + 1, w + 10, 4)
}, { light: (p, th) => (p.lit === false ? null : { x: p.x, y: p.y - 20, r: 120, color: th.light, power: 0.6, glow: 0.7 }) })
defineProp('cot', (g, p, th) => {
  g.fillStyle = shade(th.wood, -0.4); g.fillRect(p.x - 36, p.y - 25, 4, 25); g.fillRect(p.x + 32, p.y - 17, 4, 17); g.fillRect(p.x - 34, p.y - 12, 68, 4)
  g.fillStyle = mix(th.pale, th.fog, 0.35); rr(g, p.x - 33, p.y - 18, 66, 8, 3); g.fill()
  g.fillStyle = th.pale; rr(g, p.x - 31, p.y - 23, 18, 7, 3.5); g.fill()
  g.fillStyle = mix('#7b3a30', th.fog, 0.3); g.beginPath(); g.moveTo(p.x - 10, p.y - 19.5); g.quadraticCurveTo(p.x + 10, p.y - 23, p.x + 33, p.y - 18); g.lineTo(p.x + 34, p.y - 7); g.quadraticCurveTo(p.x + 14, p.y - 3, p.x - 4, p.y - 8); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (const k of [4, 14, 24]) line(g, p.x + k, p.y - 21, p.x + k + 2, p.y - 6)
})
defineProp('desk', (g, p, th) => {
  const w = p.w ?? 72
  box(g, p.x - w / 2, p.y - 27, w, 5, th.wood); rim(g, p.x - w / 2, p.y - 27, w, th.ground.rim)
  g.fillStyle = shade(th.wood, -0.45); g.fillRect(p.x - w / 2 + 3, p.y - 22, 4, 22); g.fillRect(p.x + w / 2 - 7, p.y - 22, 4, 22)
  box(g, p.x + w / 2 - 25, p.y - 22, 18, 14, shade(th.wood, -0.15), 1); g.fillStyle = th.light; dot(g, p.x + w / 2 - 16, p.y - 15, 1.5)
})
defineProp('mug', (g, p, th) => { const c = p.color ?? '#9a5147'; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x + 4, p.y - 4, 2.4, -1.4, 1.5); g.stroke(); g.fillStyle = metalFill(g, p.x - 4, 8, c); g.fillRect(p.x - 4, p.y - 8, 8, 8); if (p.furred) { g.fillStyle = mix(th.fog, '#7d9a6b', 0.5); g.beginPath(); g.ellipse(p.x, p.y - 8, 4.4, 2, 0, 0, TAU); g.fill() } })
defineProp('calendar', (g, p, th) => { g.fillStyle = th.pale; g.fillRect(p.x - 10, p.y - 28, 20, 26); g.fillStyle = '#a8432f'; g.fillRect(p.x - 10, p.y - 28, 20, 6); g.fillStyle = '#33302e'; g.font = 'bold 9px Georgia, serif'; g.textAlign = 'center'; g.fillText(p.text ?? '61', p.x, p.y - 12); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) g.fillRect(p.x - 7 + (i % 4) * 4, p.y - 9 + (i >> 2) * 3, 2, 1.4) })
defineProp('shelf', (g, p, th, t, r) => {
  const w = p.w ?? 60
  g.fillStyle = shade(th.wood, -0.2); g.fillRect(p.x - w / 2, p.y - 4, w, 4); rim(g, p.x - w / 2, p.y - 4, w, th.ground.rim, 0.4)
  for (let x = p.x - w / 2 + 3; x < p.x + w / 2 - 6;) { const bw = r.range(4, 9); const bh = r.range(9, 19); if (r() < 0.8) { g.fillStyle = r.pick([th.metal, th.wood, mix(th.light, th.ink, 0.45), mix(th.fog, th.ink, 0.3), '#6d3a33']); g.fillRect(x, p.y - 4 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, p.y - 4 - bh, 1, bh) } x += bw + 1 }
})
defineProp('bookcase', (g, p, th, t, r) => {
  const w = p.w ?? 64
  const h = p.h ?? 128
  box(g, p.x - w / 2, p.y - h, w, h, shade(th.wood, -0.25), 1)
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(p.x - w / 2 + 4, p.y - h + 4, w - 8, h - 8)
  for (let y = p.y - h + 28; y <= p.y - 2; y += 25) { for (let x = p.x - w / 2 + 5; x < p.x + w / 2 - 8;) { const bw = r.range(3, 7); if (r() < 0.9) { g.fillStyle = r.pick([th.metal, th.ridge[0], mix(th.pale, th.metal, 0.4), th.accent ?? th.light, th.ridge[1]]); const bh = r.range(14, 20); g.fillRect(x, y - bh, bw - 0.6, bh); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y - bh + 3, bw - 0.6, 1) } x += bw } g.fillStyle = shade(th.wood, 0.05); g.fillRect(p.x - w / 2 + 3, y, w - 6, 3) }
}, { h: 200 })
defineProp('crate', (g, p, th) => { const s = p.s ?? 26; box(g, p.x - s / 2, p.y - s, s, s, th.wood, 1); g.strokeStyle = shade(th.wood, 0.2); g.lineWidth = 2.4; g.strokeRect(p.x - s / 2 + 2, p.y - s + 2, s - 4, s - 4); line(g, p.x - s / 2 + 3, p.y - 3, p.x + s / 2 - 3, p.y - s + 3); rim(g, p.x - s / 2, p.y - s, s, th.ground.rim) })
defineProp('barrel', (g, p, th) => { g.fillStyle = metalFill(g, p.x - 11, 22, th.wood); g.beginPath(); g.moveTo(p.x - 9, p.y); g.quadraticCurveTo(p.x - 14, p.y - 14, p.x - 9, p.y - 28); g.lineTo(p.x + 9, p.y - 28); g.quadraticCurveTo(p.x + 14, p.y - 14, p.x + 9, p.y); g.fill(); g.fillStyle = th.metal; g.fillRect(p.x - 11.6, p.y - 22, 23.2, 2.6); g.fillRect(p.x - 11.6, p.y - 9, 23.2, 2.6) })
defineProp('chair', (g, p, th) => { g.strokeStyle = shade(th.wood, -0.1); g.lineWidth = 3; g.lineCap = 'round'; const f = p.flip ? -1 : 1; line(g, p.x - 8 * f, p.y, p.x - 9 * f, p.y - 32); line(g, p.x + 8 * f, p.y, p.x + 8 * f, p.y - 15); line(g, p.x - 9 * f, p.y - 15, p.x + 9 * f, p.y - 15); g.lineWidth = 2; line(g, p.x - 9 * f, p.y - 30, p.x - 6 * f, p.y - 30) })
defineProp('bench', (g, p, th) => { box(g, p.x - 30, p.y - 17, 60, 4, th.wood); box(g, p.x - 30, p.y - 32, 60, 5, th.wood); g.fillStyle = shade(th.wood, -0.5); for (const d of [-24, 21]) g.fillRect(p.x + d, p.y - 30, 3.4, 30); rim(g, p.x - 30, p.y - 32, 60, th.ground.rim) })
defineProp('stove', (g, p, th, t) => {
  g.fillStyle = shade(th.metal, -0.45); g.fillRect(p.x - 4, p.y - (p.pipe ?? 100), 8, (p.pipe ?? 100) - 30)
  box(g, p.x - 17, p.y - 36, 34, 32, shade(th.metal, -0.35), 4); g.fillStyle = shade(th.metal, -0.6); g.fillRect(p.x - 15, p.y - 4, 5, 4); g.fillRect(p.x + 10, p.y - 4, 5, 4)
  g.fillStyle = radial(g, p.x, p.y - 17, 11, ['#fff0c0', '#ff9a3c', '#7a2510']); rr(g, p.x - 9, p.y - 25 + Math.sin(t * 9) * 0.4, 18, 14, 3); g.fill()
  g.strokeStyle = '#1b1413'; g.lineWidth = 1.6; for (const d of [-4, 0, 4]) line(g, p.x + d, p.y - 25, p.x + d, p.y - 11)
}, { live: true, light: p => ({ x: p.x, y: p.y - 18, r: 150, color: '#ff9a3c', power: 0.8, flicker: 0.3 }) })

// --- lights
defineProp('lantern', (g, p, th, t) => { // hanging from (x, y)
  const s = Math.sin(t * 1.1 + p.x) * 0.05
  const len = p.len ?? 26
  g.save(); g.translate(p.x, p.y); g.rotate(s)
  g.strokeStyle = shade(th.metal, -0.5); g.lineWidth = 1.4; line(g, 0, 0, 0, len)
  lampHead(g, 0, len + 9, th, p.lit !== false, 0.9)
  g.restore()
}, { live: true, light: (p, th) => (p.lit === false ? null : { x: p.x, y: p.y + (p.len ?? 26) + 9, r: p.r ?? 170, color: p.color ?? th.light, power: 0.85, flicker: 0.08 }) })
defineProp('lamppost', (g, p, th) => { post(g, p.x, p.y, p.h ?? 92, th); lampHead(g, p.x + 14, p.y - (p.h ?? 92) + 13, th, p.lit === true, 1) }, { live: true, h: 130, light: (p, th) => (p.lit ? { x: p.x + 14, y: p.y - (p.h ?? 92) + 13, r: 210, color: th.light, power: 0.9, flicker: 0.06 } : null) })
export function post(g, x, y, h, th) {
  g.fillStyle = metalFill(g, x - 3, 6, th.metal); poly(g, [[x - 3.4, y], [x - 2, y - h], [x + 2, y - h], [x + 3.4, y]]); g.fill()
  box(g, x - 7, y - 7, 14, 7, th.metal, 1); box(g, x - 5, y - 11, 10, 4, th.metal, 1)
  g.strokeStyle = shade(th.metal, -0.1); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y - h + 12); g.quadraticCurveTo(x + 1, y - h, x + 14, y - h); g.stroke()
}
export function lampHead(g, x, y, th, lit, s = 1, color = th.light) {
  g.save(); g.translate(x, y); g.scale(s, s)
  g.fillStyle = shade(th.metal, -0.45); poly(g, [[-3, -13], [3, -13], [9, -7], [-9, -7]]); g.fill(); g.fillRect(-7, 8, 14, 3)
  g.fillStyle = lit ? radial(g, 0, 1, 10, ['#fffbe9', mix(color, '#ffffff', 0.35), color]) : linear(g, -7, 0, 7, 0, [alpha(th.fog, 0.6), alpha(th.ink, 0.8)])
  poly(g, [[-7, -7], [7, -7], [5.4, 8], [-5.4, 8]]); g.fill()
  g.strokeStyle = shade(th.metal, -0.35); g.lineWidth = 1.2; line(g, 0, -7, 0, 8); line(g, -7, -7, -5.4, 8); line(g, 7, -7, 5.4, 8)
  g.restore()
}
defineProp('candles', (g, p, th, t, r) => { for (const d of [-7, 0, 6]) { const h = 7 + Math.abs(d); g.fillStyle = th.pale; g.fillRect(p.x + d - 1.7, p.y - h, 3.4, h); g.fillStyle = '#ffdf8f'; g.beginPath(); g.ellipse(p.x + d + Math.sin(t * 8 + d) * 0.5, p.y - h - 3.2, 1.3, 3.2, 0, 0, TAU); g.fill() } }, { live: true, light: p => ({ x: p.x, y: p.y - 12, r: 90, color: '#ffcf7a', power: 0.7, flicker: 0.25 }) })

// --- nature and ruin
defineProp('rock', (g, p, th, t, r) => { const s = p.s ?? 22; const pts = Array.from({ length: 8 }, (_, i) => [p.x + Math.cos(Math.PI + i / 7 * Math.PI) * s * r.range(0.85, 1.1), p.y + 2 + Math.sin(Math.PI + i / 7 * Math.PI) * s * 0.75 * r.range(0.8, 1.1)]); poly(g, pts); g.fillStyle = linear(g, p.x - s, p.y - s, p.x + s, p.y, [mix(th.ground.top, th.ground.base, 0.35), th.ground.deep]); g.fill(); g.strokeStyle = alpha(th.ground.rim, 0.45); g.lineWidth = 1.1; g.beginPath(); pts.slice(1, 5).forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.stroke(); g.strokeStyle = alpha(th.ground.line, 0.7); line(g, p.x - s * 0.1, p.y - s * 0.6, p.x + s * 0.2, p.y) })
defineProp('grass', (g, p, th, t, r) => { g.lineCap = 'round'; for (let i = 0; i < (p.n ?? 16); i++) { const x = p.x + r.range(-18, 18); const h = r.range(8, p.h ?? 26); const s = Math.sin(t * 1.4 + x * 0.05) * h * 0.13 + r.range(-6, 6); g.strokeStyle = mix(th.ground.top, th.ground.deep, r.range(0.1, 0.6)); g.lineWidth = r.range(0.9, 1.9); g.beginPath(); g.moveTo(x, p.y + 1); g.quadraticCurveTo(x, p.y - h * 0.6, x + s, p.y - h); g.stroke() } }, { live: true })
defineProp('deadtree', (g, p, th, t, r) => {
  g.strokeStyle = g.fillStyle = mix(th.ridge[3], th.ground.top, 0.12); g.lineCap = 'round'
  const branch = (x, y, a, len, w, d) => { const x2 = x + Math.cos(a) * len; const y2 = y + Math.sin(a) * len; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a - 0.2) * len * 0.5, y + Math.sin(a - 0.2) * len * 0.5, x2, y2); g.stroke(); if (d < 5) for (let i = 0; i < (d < 2 ? 3 : 2); i++) branch(x2, y2, a + r.range(-0.75, 0.75), len * r.range(0.55, 0.8), w * 0.62, d + 1) }
  branch(p.x, p.y + 4, -1.5 + r.range(-0.15, 0.15), p.s ?? 44, (p.s ?? 44) * 0.2, 0)
}, { h: 190, w: 180 })
defineProp('mast', (g, p, th, t, r) => { // living signal mast
  const h = p.h ?? 210
  g.fillStyle = metalFill(g, p.x - 6, 12, mix(th.metal, th.wood, 0.4)); poly(g, [[p.x - 7, p.y + 3], [p.x - 2, p.y - h], [p.x + 2, p.y - h], [p.x + 7, p.y + 3]]); g.fill()
  for (let i = 0; i < 9; i++) { const k = i / 9; const w = 10 + 44 * k ** 0.8; const y = p.y - h + 14 + k * h * 0.66; for (const q of [0, 1]) { g.fillStyle = q ? alpha(th.ground.top, 0.5) : mix(th.ridge[2], th.ground.deep, 0.3); poly(g, [[p.x, y - 12 + q], [p.x + w, y + 9 + q], [p.x + w * 0.5, y + 5 - q * 3], [p.x + w * 0.2, y + 8 - q * 5], [p.x - w * 0.2, y + 5 - q * 3], [p.x - w * 0.5, y + 8 - q * 4], [p.x - w, y + 9 + q]]); g.fill() } }
  g.fillStyle = th.light; dot(g, p.x, p.y - h - 4, 3)
}, { h: 260, w: 120, light: (p, th) => (p.lit ? { x: p.x, y: p.y - (p.h ?? 210) - 4, r: 110, color: th.light, power: 0.7 } : null) })
defineProp('mushrooms', (g, p, th, t) => { for (const [d, h, s] of [[-9, 10, 6], [0, 17, 9], [10, 8, 5]]) { g.strokeStyle = mix(th.pale, th.fog, 0.3); g.lineWidth = 2; line(g, p.x + d, p.y, p.x + d, p.y - h); g.fillStyle = mix(th.ground.top, th.pale, 0.4 + 0.15 * Math.sin(t * 1.3 + d)); g.beginPath(); g.ellipse(p.x + d, p.y - h, s, s * 0.7, 0, Math.PI, TAU); g.fill() } }, { live: true, light: (p, th) => ({ x: p.x, y: p.y - 14, r: 62, color: th.ground.top, power: 0.5 }) })
defineProp('footprints', (g, p, th) => { const n = p.n ?? 8; g.fillStyle = alpha(th.ground.deep, 0.65); for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(p.x + i * 17, p.y + 2.4, 4.4, 1.3, 0, 0, TAU); g.fill() } }, { w: 300 })
defineProp('chain', (g, p, th, t) => { const n = Math.round((p.len ?? 70) / 7); g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(t * 0.9 + p.x) * 0.03); g.strokeStyle = shade(th.metal, -0.2); g.lineWidth = 1.7; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(0, i * 7, i % 2 ? 1 : 2.8, 4.4, 0, 0, TAU); g.stroke() } if (p.hook !== false) { g.lineWidth = 2.6; g.beginPath(); g.arc(0, n * 7 + 4, 5, -1.5, 2.6); g.stroke() } g.restore() }, { live: true, h: 10, below: 200 })

// --- infrastructure
defineProp('socket', (g, p, th) => { // clean empty mount for a removed structure
  const f = p.flip ? -1 : 1
  box(g, p.x - 12, p.y - 9, 24, 12, th.metal, 1); g.fillStyle = '#05070b'; rr(g, p.x - 6, p.y - 7, 12, 8, 1); g.fill(); g.strokeStyle = alpha(th.light, 0.75); g.lineWidth = 1; g.stroke()
  g.fillStyle = alpha(th.pale, 0.7); dot(g, p.x - 9 * f, p.y - 5, 1.2); dot(g, p.x + 9 * f, p.y - 5, 1.2); rim(g, p.x - 12, p.y - 9, 24, th.ground.rim)
})
defineProp('pipe', (g, p, th) => { // from (x, y) to (x2, y2), axis aligned
  const v = p.x === p.x2
  const w = p.r ?? 8
  const [x0, x1, y0, y1] = [Math.min(p.x, p.x2), Math.max(p.x, p.x2), Math.min(p.y, p.y2), Math.max(p.y, p.y2)]
  const c = p.color ?? th.metal
  const st = [[0, shade(c, -0.55)], [0.3, shade(c, 0.22)], [0.6, shade(c, -0.1)], [1, shade(c, -0.65)]]
  g.fillStyle = v ? linear(g, x0 - w, 0, x0 + w, 0, st) : linear(g, 0, y0 - w, 0, y0 + w, st)
  if (v) g.fillRect(x0 - w, y0, w * 2, y1 - y0); else g.fillRect(x0, y0 - w, x1 - x0, w * 2)
  g.fillStyle = shade(c, -0.2); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1
  for (let k = 0; k <= (v ? y1 - y0 : x1 - x0); k += 64) { if (v) rr(g, x0 - w - 3, y0 + k - 3, w * 2 + 6, 7, 1); else rr(g, x0 + k - 3, y0 - w - 3, 7, w * 2 + 6, 1); g.fill(); g.stroke() }
}, { span: true, z: -1 })
defineProp('gear', (g, p, th, t) => { gear(g, p.x, p.y, p.r ?? 26, p.teeth ?? 12, t * (p.speed ?? 0), p.color ?? th.metal) }, { live: true, below: 90, h: 90 })
export function gear(g, x, y, r, n, a, c) {
  g.save(); g.translate(x, y); g.rotate(a)
  g.beginPath(); for (let i = 0; i < n; i++) { const q = i / n * TAU; const s = TAU / n; g.arc(0, 0, r, q, q + s * 0.45); g.arc(0, 0, r * 0.84, q + s * 0.55, q + s * 0.95) } g.closePath()
  g.moveTo(r * 0.24, 0); g.arc(0, 0, r * 0.24, 0, TAU, true)
  for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; g.moveTo(Math.cos(q) * r * 0.54 + r * 0.16, Math.sin(q) * r * 0.54); g.arc(Math.cos(q) * r * 0.54, Math.sin(q) * r * 0.54, r * 0.16, 0, TAU, true) }
  g.fillStyle = linear(g, -r, -r, r, r, [shade(c, 0.25), shade(c, -0.45)]); g.fill('evenodd'); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.stroke(); g.restore()
}
defineProp('gauge', (g, p, th, t) => { const r = p.r ?? 14; g.fillStyle = shade(th.metal, -0.4); dot(g, p.x, p.y, r + 3); g.fillStyle = th.pale; dot(g, p.x, p.y, r); g.strokeStyle = '#3a3030'; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { const a = 2.4 + i / 8 * 4.6; line(g, p.x + Math.cos(a) * r * 0.75, p.y + Math.sin(a) * r * 0.75, p.x + Math.cos(a) * r * 0.92, p.y + Math.sin(a) * r * 0.92) } const a = 2.4 + (p.value ?? 0.3) * 4.6 + Math.sin(t * 5 + p.x) * 0.03; g.strokeStyle = '#a8322a'; g.lineWidth = 1.8; line(g, p.x, p.y, p.x + Math.cos(a) * r * 0.75, p.y + Math.sin(a) * r * 0.75); g.fillStyle = '#3a3030'; dot(g, p.x, p.y, 2) }, { live: true, below: 30 })
defineProp('column', (g, p, th) => { const h = p.h ?? 160; const w = p.w ?? 26; g.fillStyle = metalFill(g, p.x - w / 2, w, mix(th.ground.base, th.ground.top, 0.35)); g.fillRect(p.x - w / 2, p.y - h, w, h); g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 4; i < w; i += 6) g.fillRect(p.x - w / 2 + i, p.y - h + 12, 1.6, h - 22); box(g, p.x - w / 2 - 6, p.y - h, w + 12, 10, th.ground.top, 1); box(g, p.x - w / 2 - 6, p.y - 10, w + 12, 10, th.ground.top, 1); rim(g, p.x - w / 2 - 6, p.y - h, w + 12, th.ground.rim) }, { h: 400, z: -1 })
defineProp('sign', (g, p, th) => { const w = p.w ?? 54; g.fillStyle = shade(th.wood, -0.45); g.fillRect(p.x - 2, p.y - 40, 4, 40); box(g, p.x - w / 2, p.y - 44, w, 20, th.wood, 2); rim(g, p.x - w / 2, p.y - 44, w, th.ground.rim); g.fillStyle = th.pale; g.font = '600 9px Georgia, serif'; g.textAlign = 'center'; g.fillText(p.text ?? '', p.x, p.y - 31, w - 6) })
defineProp('plaque', (g, p, th) => { const w = p.w ?? 60; const h = p.h ?? 22; box(g, p.x - w / 2, p.y - h, w, h, mix(th.light, th.ink, 0.45), 2); g.fillStyle = alpha(th.pale, 0.9); g.font = '600 8.5px Georgia, serif'; g.textAlign = 'center'; g.fillText(p.text ?? '', p.x, p.y - h / 2 + 3, w - 6) })
defineProp('poster', (g, p, th) => { g.save(); g.translate(p.x, p.y); g.rotate(p.tilt ?? -0.03); g.fillStyle = th.pale; g.fillRect(-16, -44, 32, 42); g.fillStyle = p.color ?? '#a8432f'; g.fillRect(-13, -41, 26, 16); g.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 4; i++) g.fillRect(-12, -20 + i * 4, 24 - (i % 2) * 7, 1.6); g.restore() })
defineProp('banner', (g, p, th, t) => { const h = p.h ?? 90; const w = p.w ?? 26; const c = p.color ?? th.accent ?? '#c1121f'; g.fillStyle = linear(g, p.x, 0, p.x + w, 0, [shade(c, 0.1), shade(c, -0.3), c, shade(c, -0.35)]); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + w, p.y); for (let i = 0; i <= 8; i++) g.lineTo(p.x + w + Math.sin(t * 1.7 + i * 0.6) * i * 0.6, p.y + h * i / 8); g.lineTo(p.x + w / 2 + Math.sin(t * 1.7 + 5) * 4, p.y + h - 12); for (let i = 8; i >= 0; i--) g.lineTo(p.x + Math.sin(t * 1.7 + i * 0.6) * i * 0.6, p.y + h * i / 8); g.closePath(); g.fill(); g.fillStyle = shade(th.metal, -0.3); g.fillRect(p.x - 5, p.y - 3, w + 10, 4) }, { live: true, below: 200, h: 10 })
defineProp('cable', (g, p, th) => { g.strokeStyle = p.color ?? alpha(th.ink, 0.9); g.lineWidth = p.r ?? 1.8; const sag = p.sag ?? 30; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo((p.x + p.x2) / 2, Math.max(p.y, p.y2) + sag, p.x2, p.y2); g.stroke() }, { span: true, z: -1, below: 60 })
defineProp('fence', (g, p, th, t, r) => { const w = p.w ?? 90; g.strokeStyle = shade(th.wood, -0.25); g.lineCap = 'round'; g.lineWidth = 3; for (let i = 0; i <= w; i += 18) line(g, p.x + i, p.y + 1, p.x + i + r.range(-2, 2), p.y - r.range(17, 23)); g.lineWidth = 2; line(g, p.x, p.y - 15, p.x + w, p.y - 13); line(g, p.x, p.y - 8, p.x + w, p.y - 9) }, { w: 260 })
defineProp('machine', (g, p, th, t) => { const w = p.w ?? 90; const h = p.h ?? 74; box(g, p.x - w / 2, p.y - h, w, h, th.metal, 4); g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, p.x - w / 2 + 8, p.y - h + 8, w * 0.42, h * 0.4, 3); g.fill(); gear(g, p.x + w * 0.22, p.y - h * 0.62, h * 0.21, 10, t * 0.8, shade(th.light, -0.25)); g.fillStyle = alpha(th.light, 0.5 + 0.4 * Math.sin(t * 3 + p.x)); dot(g, p.x - w / 2 + 16, p.y - h * 0.32, 3); g.fillStyle = shade(th.metal, 0.3); for (let i = 8; i < w; i += 14) dot(g, p.x - w / 2 + i, p.y - 6, 1.4) }, { live: true })
defineProp('text', (g, p, th) => { g.fillStyle = p.color ?? alpha(th.pale, 0.55); g.font = p.font ?? `${p.size ?? 14}px "Segoe Print", "Bradley Hand", cursive`; g.textAlign = 'center'; g.save(); g.translate(p.x, p.y); g.rotate(p.tilt ?? 0); g.fillText(p.text, 0, 0); g.restore() })
export { curve, glow, rng }
