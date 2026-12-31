// Decor registry. A prop is {type, x, y, ...options}; (x, y) is the middle of its foot in world pixels.
// draw(g, prop, theme, t, rng, world). Props with `live: true` are redrawn every frame, the others are baked into cached chunks
// (and get no world). Any prop may carry `when`, `until` or `lit` conditions (flag, '!flag', function of ctx): it is then live too.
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
defineProp('lamppost', (g, p, th) => { post(g, p.x, p.y, p.h ?? 92, th); if (p.lit === true || p.lantern) lampHead(g, p.x + 14, p.y - (p.h ?? 92) + 13, th, p.lit === true, 1); else bareHook(g, p.x + 14, p.y - (p.h ?? 92), th) }, { live: true, h: 130, light: (p, th) => (p.lit ? { x: p.x + 14, y: p.y - (p.h ?? 92) + 13, r: 210, color: th.light, power: 0.9, flicker: 0.06 } : null) })
/** Every lamp on record was taken in the Quiet: the bracket is there, clean and empty. `lantern: true` keeps a dark one where nobody had written it down. */
function bareHook(g, x, y, th) { g.strokeStyle = shade(th.metal, 0.25); g.lineWidth = 1.6; line(g, x, y, x, y + 5); g.beginPath(); g.arc(x, y + 8, 3, -1.4, 2.6); g.stroke(); g.fillStyle = alpha(th.pale, 0.8); dot(g, x, y + 0.5, 1.4) }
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
defineProp('ash', (g, p, th, t, r) => { // a drift of ash on a floor, from x to x2
  const [x0, x1, y] = [p.x, p.x2, p.y]
  const ash = mix(th.ground.top, th.pale, 0.42)
  g.fillStyle = linear(g, 0, y - 1, 0, y + 13, [ash, mix(ash, th.wood, 0.45)])
  g.beginPath(); g.moveTo(x0, y); for (let x = x0; x <= x1; x += 9) { const e = Math.min(1, (x - x0) / 40, (x1 - x) / 40); g.lineTo(x, y - (0.6 + r() * 1.7) * e) } for (let x = x1; x >= x0; x -= 9) { const e = Math.min(1, (x - x0) / 40, (x1 - x) / 40); g.lineTo(x, y + 1 + (12 + r() * 3) * e) } g.closePath(); g.fill()
  g.fillStyle = alpha('#ffffff', 0.18); for (let x = x0 + 30; x < x1 - 30; x += r.range(6, 22)) g.fillRect(x, y + r.range(1, 9), r.range(2, 7), 0.8)
}, { span: true, z: 6 })
defineProp('footprints', (g, p, th, t, r, w) => { // the player's own bare feet in the ash, from the bed (x) to the furthest point they have been
  const n = Math.floor((Math.min(p.x2, w.flags.trail ?? 0) - p.x) / 31)
  for (let i = 0; i < n; i++) {
    const near = i % 2
    const s = near ? 1.25 : 1.05
    // One sole from heel to ball, pinched at the arch, with five toes in front of it.
    const foot = c => {
      g.fillStyle = c
      g.beginPath(); g.moveTo(-8, 0); g.bezierCurveTo(-8, -2.6, -3, -2.2, 0, -1.4); g.bezierCurveTo(3, -2.9, 7, -2.7, 7, 0); g.bezierCurveTo(7, 2.6, 3, 2.5, 0, 1.5); g.bezierCurveTo(-3, 2, -8, 2.5, -8, 0); g.fill()
      for (const [x, y, q] of near ? [[9.4, -2, 1.5], [10, -0.6, 1], [9.8, 0.7, 0.9], [9.1, 1.9, 0.8]] : [[9.4, 2, 1.5], [10, 0.6, 1], [9.8, -0.7, 0.9], [9.1, -1.9, 0.8]]) { g.beginPath(); g.ellipse(x, y, q, q * 0.72, 0, 0, TAU); g.fill() }
    }
    g.save(); g.translate(p.x + i * 31, p.y + (near ? 8.4 : 3)); g.scale(s, s); g.rotate(near ? 0.05 : -0.05); g.translate(0.4, 0.9); foot(alpha('#ffffff', 0.45)); g.translate(-0.4, -0.9); foot(mix(th.wood, '#05060a', 0.6)); g.restore()
  }
}, { span: true, live: true })
defineProp('nail-post', (g, p, th) => { // where a page was: a bare nail, the paler square it kept clean, and one corner that stayed
  const { x, y } = p
  const c = mix(th.wood, th.pale, 0.12)
  g.fillStyle = linear(g, x - 12, 0, x + 12, 0, [shade(c, 0.05), shade(c, -0.5)]); poly(g, [[x - 11, y + 2], [x - 10, y - 66], [x + 9, y - 69], [x + 11, y + 2]]); g.fill()
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (const d of [-5, 1, 6]) line(g, x + d, y - 2, x + d + 0.6, y - 64)
  g.save(); g.translate(x, y - 44); g.rotate(0.04)
  g.fillStyle = alpha(th.pale, 0.34); g.fillRect(-9, -15, 18, 28)
  g.fillStyle = th.pale; poly(g, [[-9, -15], [6, -15], [3, -10], [-3, -9], [-9, -4]]); g.fill()
  g.restore()
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.6; line(g, x + 1, y - 53, x + 5, y - 49)
  g.fillStyle = '#dfe7f2'; dot(g, x, y - 55, 2.5); g.strokeStyle = '#10151f'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y - 55, 2.5, 0, TAU); g.stroke()
}, { h: 80 })
defineProp('chain', (g, p, th, t) => { const n = Math.round((p.len ?? 70) / 7); g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(t * 0.9 + p.x) * 0.03); g.strokeStyle = shade(th.metal, -0.2); g.lineWidth = 1.7; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(0, i * 7, i % 2 ? 1 : 2.8, 4.4, 0, 0, TAU); g.stroke() } if (p.hook !== false) { g.lineWidth = 2.6; g.beginPath(); g.arc(0, n * 7 + 4, 5, -1.5, 2.6); g.stroke() } g.restore() }, { live: true, h: 10, below: 200 })

// --- infrastructure
defineProp('socket', (g, p, th) => { // clean empty mount for a removed structure
  const f = p.flip ? -1 : 1
  box(g, p.x - 12, p.y - 9, 24, 12, th.metal, 1); g.fillStyle = '#05070b'; rr(g, p.x - 6, p.y - 7, 12, 8, 1); g.fill(); g.strokeStyle = alpha(th.light, 0.95); g.lineWidth = 1.4; g.stroke()
  g.fillStyle = alpha(th.pale, 0.9); dot(g, p.x - 9 * f, p.y - 5, 1.2); dot(g, p.x + 9 * f, p.y - 5, 1.2); rim(g, p.x - 12, p.y - 9, 24, th.ground.rim)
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

// --- the outpost and the ridge (chapter 1)
defineProp('table', (g, p, th) => { const w = p.w ?? 62; box(g, p.x - w / 2, p.y - 24, w, 4, th.wood); rim(g, p.x - w / 2, p.y - 24, w, th.ground.rim, 0.5); g.strokeStyle = shade(th.wood, -0.4); g.lineWidth = 3; line(g, p.x - w / 2 + 7, p.y - 20, p.x - w / 2 + 3, p.y); line(g, p.x + w / 2 - 7, p.y - 20, p.x + w / 2 - 3, p.y); g.lineWidth = 2; line(g, p.x - w / 2 + 6, p.y - 8, p.x + w / 2 - 6, p.y - 8) })
defineProp('coat', (g, p, th, t) => { // on its hook, until somebody needs it; (x, y) is the hook
  const { x, y } = p
  g.fillStyle = shade(th.metal, -0.2); g.fillRect(x - 9, y - 3, 18, 3); g.strokeStyle = th.metal; g.lineWidth = 2; g.beginPath(); g.arc(x, y + 2, 3, 0, Math.PI); g.stroke()
  g.save(); g.translate(x, y + 3); g.rotate(Math.sin(t * 0.8) * 0.025)
  const fold = () => { g.beginPath(); g.moveTo(-3, 0); g.bezierCurveTo(-15, 5, -11, 22, -15, 40); g.quadraticCurveTo(-6, 45, 0, 42); g.quadraticCurveTo(8, 46, 14, 40); g.bezierCurveTo(10, 24, 14, 6, 3, 0); g.closePath() }
  fold(); g.fillStyle = linear(g, -14, 0, 14, 0, ['#7d4a1b', '#c8862f', '#efb75a']); g.fill(); g.strokeStyle = '#2a1408'; g.lineWidth = 1; g.stroke()
  g.strokeStyle = 'rgba(74,39,15,.7)'; for (const k of [-6, 0, 6]) { g.beginPath(); g.moveTo(k * 0.4, 6); g.quadraticCurveTo(k * 1.2, 24, k * 1.3, 40); g.stroke() }
  g.fillStyle = '#7d4a1b'; g.beginPath(); g.ellipse(0, 3, 6, 4.4, 0, 0, TAU); g.fill()
  g.strokeStyle = '#a8372a'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-5, 3); g.quadraticCurveTo(-9, 18, -6 + Math.sin(t * 1.3) * 1.2, 31); g.stroke(); g.restore()
}, { live: true, below: 60, light: p => ({ x: p.x, y: p.y + 24, r: 74, color: '#e8a23d', power: 0.55, glow: 0.35 }) })
defineProp('vent', (g, p, th, t, r) => { // cracked floor vent that breathes warm air
  const { x, y } = p
  g.fillStyle = '#05070b'; poly(g, [[x - 40, y], [x - 27, y + 6], [x - 8, y + 3], [x + 6, y + 8], [x + 24, y + 4], [x + 40, y]]); g.fill()
  box(g, x - 46, y - 5, 92, 5, th.metal, 1); g.fillStyle = '#0a0d13'; for (let i = -38; i < 38; i += 9) g.fillRect(x + i, y - 4, 5, 3)
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y - 2, 46, '#d9773a', 0.3 + 0.1 * Math.sin(t * 1.8)); g.restore()
  g.strokeStyle = alpha(th.ground.line, 0.9); g.lineWidth = 1.3; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * 44, y); g.lineTo(x + d * r.range(52, 60), y + 5); g.lineTo(x + d * r.range(58, 74), y + 14); g.stroke() }
}, { live: true, w: 140, light: p => ({ x: p.x, y: p.y - 12, r: 100, color: '#d9773a', power: 0.45 }) })
defineProp('cloth', (g, p, th, t) => { // a scrap that rides the rising air: rests at the top while it blows, sinks when it stops
  const k = (t * 0.16) % 1
  const up = k < 0.3 ? 1 - (1 - k / 0.3) ** 2 : k < 0.72 ? 1 : 1 - ((k - 0.72) / 0.28) ** 2
  const y = p.y - up * (p.rise ?? 260) + Math.sin(t * 3) * 7
  const x = p.x + Math.sin(t * 1.1) * 17
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2.2) * 0.5); g.fillStyle = '#b7603f'; g.beginPath(); g.moveTo(-11, -5); g.quadraticCurveTo(-3, -11 + Math.sin(t * 7) * 3, 10, -6); g.quadraticCurveTo(13, 2, 9, 7 + Math.sin(t * 6) * 2); g.quadraticCurveTo(0, 2, -10, 7); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke(); g.restore()
}, { live: true, w: 80, h: 420 })
defineProp('timber-rack', (g, p, th, t, r, w) => { // twenty lengths; those in use are missing from the rack
  const store = w?.session.cloud.find('reach_store')?.attrs.timber ?? 20
  const used = w ? w.session.cloud.list('reach_bridge').reduce((n, b) => n + b.attrs.length, 0) : 0
  const { x, y } = p
  g.fillStyle = shade(th.metal, -0.3); for (const d of [-39, 35]) g.fillRect(x + d, y - 52, 4, 52)
  for (const h of [2, 27]) g.fillRect(x - 39, y - h - 2, 78, 3)
  for (let i = 0; i < store; i++) { const row = Math.floor(i / 10); const cx = x - 32 + (i % 5) * 16; const cy = y - 8 - row * 25 - Math.floor((i % 10) / 5) * 8; if (i < store - used) { g.fillStyle = mix(th.wood, th.pale, 0.2 + (i * 7 % 5) * 0.03); g.beginPath(); g.roundRect(cx - 7, cy - 3.6, 14, 7.2, 1.5); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 0.8; g.stroke(); g.beginPath(); g.ellipse(cx, cy, 3, 1.7, 0, 0, TAU); g.stroke() } else { g.strokeStyle = alpha(th.pale, 0.2); g.lineWidth = 0.8; g.strokeRect(cx - 7, cy - 3.6, 14, 7.2) } }
}, { live: true })
defineProp('survey-posts', (g, p, th) => { // numbered markers hung on a line across a gap: x is the first ledge, one tile per number
  const n = p.count ?? 12
  g.strokeStyle = alpha(th.pale, 0.34); g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](p.x + i * 32, p.y + Math.sin(i / n * Math.PI) * 10); g.stroke()
  g.textAlign = 'center'
  for (let i = 1; i <= n; i++) {
    const x = p.x + i * 32 - 16
    const y = p.y + Math.sin((i - 0.5) / n * Math.PI) * 10
    const big = i % 5 === 0 || i === n
    g.strokeStyle = alpha(th.pale, 0.5); line(g, x, y, x, y + (big ? 13 : 10))
    g.save(); g.translate(x, y + (big ? 21 : 17)); g.fillStyle = big ? mix(th.light, th.pale, 0.25) : mix(th.metal, th.pale, 0.45); g.beginPath(); g.roundRect(big ? -10 : -8, -8, big ? 20 : 16, 15, 2); g.fill(); g.fillStyle = '#10151f'; g.font = `700 ${big ? 12 : 10}px Georgia, serif`; g.fillText(i, 0, 3.6); g.restore()
  }
}, { w: 1000, h: 60, below: 60 })
defineProp('telegraph', (g, p, th, t, r) => { // poles and a wire that no longer reaches the other side
  const step = 32 * 7
  const tops = []
  for (let x = p.x; x <= p.x2; x += step) { const h = 118 + r.range(-8, 8); g.save(); g.translate(x, p.y); g.rotate(r.range(-0.05, 0.05)); g.fillStyle = metalFill(g, -3, 6, th.wood); g.fillRect(-3, -h, 6, h); g.fillRect(-17, -h + 9, 34, 4); g.fillStyle = alpha(th.pale, 0.7); for (const d of [-14, 14]) g.fillRect(d - 1.6, -h + 4, 3.2, 5); g.restore(); tops.push([x, p.y - h + 5]) }
  g.strokeStyle = alpha(th.ink, 0.85); g.lineWidth = 1.3
  tops.slice(1).forEach(([x, y], i) => { const [a, b] = tops[i]; for (const d of [-14, 14]) { g.beginPath(); g.moveTo(a + d, b); g.quadraticCurveTo((a + x) / 2 + d, Math.max(b, y) + 26, x + d, y); g.stroke() } })
  const [x, y] = tops.at(-1); g.beginPath(); g.moveTo(x + 14, y); g.bezierCurveTo(x + 50, y + 30, x + 34, y + 70, x + 60, y + 104); g.stroke()
}, { span: true, z: -1, above: 140 })
defineProp('kettle-workshop', (g, p, th) => { // where somebody made a friend out of parts
  const { x, y } = p
  box(g, x - 52, y - 28, 104, 6, th.wood); rim(g, x - 52, y - 28, 104, th.ground.rim); g.fillStyle = shade(th.wood, -0.45); for (const d of [-48, 43]) g.fillRect(x + d, y - 22, 5, 22)
  const kettle = (kx, ky, s, tilt = 0) => { g.save(); g.translate(kx, ky); g.scale(s, s); g.rotate(tilt); g.fillStyle = metalFill(g, -10, 20, '#a5683c'); g.beginPath(); g.moveTo(-9, 0); g.bezierCurveTo(-13, -8, -8, -16, 0, -16); g.bezierCurveTo(8, -16, 13, -8, 9, 0); g.closePath(); g.fill(); g.strokeStyle = '#a5683c'; g.lineWidth = 2.6; line(g, 9, -6, 16, -12); g.strokeStyle = '#3a2620'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -15, 7, Math.PI, 0); g.stroke(); g.restore() }
  kettle(x - 34, y - 28, 0.9); kettle(x + 30, y - 28, 0.7, 0.5); kettle(x + 62, y, 0.8, -0.3)
  g.strokeStyle = th.metal; g.lineWidth = 1.4; for (const [d, r] of [[-8, 6], [6, 4.4], [15, 3]]) { g.beginPath(); g.arc(x + d, y - 28 - r, r, 0, TAU); g.stroke(); g.fillStyle = alpha('#bfe4ee', 0.3); g.fill() }
  g.fillStyle = shade(th.wood, -0.3); g.fillRect(x - 50, y - 92, 100, 4); for (const d of [-40, -22, 0, 18, 38]) { g.strokeStyle = shade(th.metal, 0.1); g.lineWidth = 1.8; line(g, x + d, y - 88, x + d, y - 74); g.lineWidth = 3; line(g, x + d - 3, y - 74, x + d + 3, y - 74) }
  g.fillStyle = alpha(th.pale, 0.8); g.save(); g.translate(x + 2, y - 64); g.rotate(-0.05); g.fillRect(-15, 0, 30, 24); g.strokeStyle = 'rgba(60,40,30,.8)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 12, 7, 0, TAU); g.moveTo(-3, 5); g.lineTo(3, 5); g.moveTo(7, 11); g.lineTo(11, 7); g.stroke(); g.restore()
}, { w: 160, h: 110 })
defineProp('rings', (g, p, th) => { // chalk rings around a lamp hook; the figures are luminous paint, read even in the dark (glint)
  g.setLineDash([9, 7]); g.lineWidth = 1.6
  for (const r of p.radii ?? [3, 6, 9]) { g.strokeStyle = alpha(th.pale, 0.3); g.beginPath(); g.arc(p.x, p.y, r * 32, 0, TAU); g.stroke() }
  g.setLineDash([])
}, { live: true, w: 660, h: 330, below: 330, glint: (g, p, th) => {
  g.textAlign = 'center'; g.font = '700 15px Georgia, serif'
  ;(p.radii ?? [3, 6, 9]).forEach((r, i) => { const a = p.angles?.[i] ?? -0.72; const x = p.x + Math.cos(a) * r * 32; const y = p.y + Math.sin(a) * r * 32; g.fillStyle = '#0b1119'; dot(g, x, y, 12); g.strokeStyle = '#d8c79f'; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#f7e9c8'; g.fillText(r, x, y + 5.2) })
} })
defineProp('scope', (g, p, th) => { const { x, y } = p; g.strokeStyle = shade(th.metal, -0.25); g.lineWidth = 3; for (const d of [-11, 0, 11]) line(g, x, y - 26, x + d, y); g.save(); g.translate(x, y - 31); g.rotate(-0.16); g.fillStyle = linear(g, 0, -6, 0, 6, [mix(th.light, th.pale, 0.35), shade(th.light, -0.55)]); g.fillRect(-19, -5, 26, 10); g.fillRect(5, -6.5, 17, 13); g.fillStyle = alpha('#bfe4ee', 0.8); g.fillRect(21, -5, 2, 10); g.restore() })
defineProp('way-lamp', (g, p, th, t) => { // the post of the great lamp. The lamp itself is a reach_lamp at the site `overlook`; until then the bracket is bare.
  const { x, y } = p
  box(g, x - 21, y - 14, 42, 14, th.ground.top, 2); box(g, x - 15, y - 24, 30, 11, mix(th.ground.top, th.ground.base, 0.3), 2)
  g.fillStyle = metalFill(g, x - 6, 12, th.metal); poly(g, [[x - 7, y - 22], [x - 4, y - 138], [x + 4, y - 138], [x + 7, y - 22]]); g.fill()
  for (const k of [52, 88, 120]) { g.fillStyle = shade(th.metal, 0.15); g.fillRect(x - 7, y - k, 14, 4) }
  g.strokeStyle = th.metal; g.lineWidth = 2.4; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * 4, y - 118); g.quadraticCurveTo(x + d * 18, y - 124, x + d * 15, y - 140); g.stroke() }
  box(g, x - 9, y - 143, 18, 6, th.metal, 1); g.fillStyle = '#05070b'; g.fillRect(x - 5, y - 142, 10, 3); g.fillStyle = alpha(th.pale, 0.65); for (const d of [-7, 7]) dot(g, x + d, y - 140, 1.2)
  g.strokeStyle = shade(th.metal, -0.1); g.lineWidth = 3; g.beginPath(); g.moveTo(x - 15, y - 140); g.bezierCurveTo(x - 36, y - 168, x - 26, y - 196, x, y - 200); g.bezierCurveTo(x + 26, y - 196, x + 36, y - 168, x + 15, y - 140); g.stroke()
  g.fillStyle = th.metal; dot(g, x, y - 201, 4)
}, { w: 120, h: 240 })
defineProp('fog-pool', (g, p, th, t) => { for (let i = 0; i < 4; i++) { const w = p.w ?? 380; const x = p.x + Math.sin(t * 0.12 + i * 2) * 40; g.globalAlpha = 0.16; g.fillStyle = radial(g, 0, 0, 1, ['#8ea2bd', 'rgba(142,162,189,0)']); g.save(); g.translate(x, p.y + i * 26); g.scale(w * 0.62, 46 + i * 9); g.fillStyle = radial(g, 0, 0, 1, ['#8ea2bd', 'rgba(142,162,189,0)']); g.fillRect(-1, -1, 2, 2); g.restore() } g.globalAlpha = 1 }, { live: true, w: 700, h: 160, below: 200 })

// --- what lies in the ground, and what holds things up
const MAIN = th => mix(th.metal, '#5fa8a4', 0.42)
defineProp('buried-main', (g, p, th, t, r) => { // the old water main, cut open by the cliff: from x to x2, y = its middle
  const [x0, x1] = [Math.min(p.x, p.x2), Math.max(p.x, p.x2)]
  const { y } = p
  const c = MAIN(th)
  g.fillStyle = alpha('#04070c', 0.6); g.beginPath(); g.moveTo(x0, y - 15); for (let x = x0; x <= x1; x += 14) g.lineTo(x, y - 14 - r() * 5); g.lineTo(x1, y + 15); for (let x = x1; x >= x0; x -= 14) g.lineTo(x, y + 13 + r() * 6); g.closePath(); g.fill()
  g.fillStyle = linear(g, 0, y - 8, 0, y + 8, [[0, shade(c, -0.5)], [0.28, shade(c, 0.16)], [0.55, shade(c, -0.12)], [1, shade(c, -0.7)]]); g.fillRect(x0, y - 8, x1 - x0, 16)
  for (let x = x0 + 26; x < x1 - 6; x += 78) { g.fillStyle = linear(g, 0, y - 11, 0, y + 11, [shade(c, 0.1), shade(c, -0.6)]); rr(g, x - 5, y - 11, 10, 22, 2); g.fill(); g.fillStyle = 'rgba(0,0,0,.55)'; for (const d of [-7, 0, 7]) dot(g, x, y + d, 1.1) }
  g.fillStyle = alpha('#8a4a2c', 0.3); for (let i = 0; i < (x1 - x0) / 60; i++) g.fillRect(x0 + r() * (x1 - x0), y - 4 + r() * 6, r.range(6, 22), r.range(2, 6))
}, { span: true, z: 6, below: 20 })
defineProp('main-stub', (g, p, th, t, r, w) => { // where the main leaves the cliff: a clean cut that drips, until a bridge carries it on
  const d = p.flip ? -1 : 1
  const c = MAIN(th)
  const { x, y } = p
  g.fillStyle = linear(g, 0, y - 8, 0, y + 8, [[0, shade(c, -0.4)], [0.3, shade(c, 0.35)], [0.6, c], [1, shade(c, -0.6)]]); g.fillRect(Math.min(x - d * 12, x + d * 10), y - 8, 22, 16)
  g.fillStyle = linear(g, 0, y - 12, 0, y + 12, [shade(c, 0.3), shade(c, -0.5)]); rr(g, x + d * 8 - 4, y - 12, 8, 24, 2); g.fill()
  if (w?.sockets.find(s => s.site === p.site)?.solid) return
  g.fillStyle = '#04080c'; g.beginPath(); g.ellipse(x + d * 12, y, 2.6, 7, 0, 0, TAU); g.fill(); g.strokeStyle = shade(c, 0.5); g.lineWidth = 1; g.stroke()
  for (const o of [0, 0.5]) { const k = (t * 0.55 + o + (p.flip ? 0.2 : 0)) % 1; g.fillStyle = alpha('#9ff5ea', 0.75 * (1 - k)); g.beginPath(); g.ellipse(x + d * 13, y + 8 + k * k * 150, 1.4, 2 + k * 5, 0, 0, TAU); g.fill() }
}, { live: true, w: 60, h: 40, below: 190 })
defineProp('relic', (g, p, th, t, r) => { // things the ash has buried: only just lighter than the rock
  const s = p.s ?? 40
  const c = mix(th.ground.base, th.ground.top, 0.16)
  g.save(); g.translate(p.x, p.y); g.rotate(p.tilt ?? 0); g.globalAlpha = 0.75
  if (p.kind === 'gear') gear(g, 0, 0, s, 14, 0.3, c)
  else if (p.kind === 'arch') { g.strokeStyle = shade(c, -0.55); g.lineWidth = s * 0.42; g.beginPath(); g.arc(0, 0, s, Math.PI, TAU); g.stroke(); g.strokeStyle = c; g.lineWidth = s * 0.34; g.stroke(); g.strokeStyle = shade(c, -0.55); g.lineWidth = 1.4; for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI; line(g, Math.cos(a) * s * 0.83, Math.sin(a) * s * 0.83, Math.cos(a) * s * 1.17, Math.sin(a) * s * 1.17) } } else if (p.kind === 'lamp') { g.strokeStyle = c; g.lineWidth = 5; line(g, 0, s * 1.5, 0, 0); g.scale(s / 16, s / 16); lampHead(g, 0, -8, th, false, 1.4) } else { g.fillStyle = shade(c, -0.15); for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { rr(g, (i - 2 + j * 0.5) * s * 0.62, j * -s * 0.36, s * 0.58, s * 0.32, 2); g.fill() } }
  g.restore()
}, { w: 200, h: 120, below: 90, z: 6 })
defineProp('stilts', (g, p, th) => { // timber legs with cross braces: x = left leg, w wide, y = ground, h high
  const { x, y } = p; const w = p.w ?? 180; const h = p.h ?? 128; const c = shade(th.wood, -0.18)
  g.lineCap = 'round'
  for (const [o, col, lw] of [[1.6, shade(c, -0.65), 9], [0, c, 6]]) { g.strokeStyle = col; for (const k of [0, 0.5, 1]) { g.lineWidth = lw; line(g, x + w * k + o, y + 1, x + w * k + o, y - h) } g.lineWidth = lw * 0.55; for (const k of [0, 0.5]) { line(g, x + w * k + 4 + o, y - 10, x + w * (k + 0.5) - 4 + o, y - h + 8); line(g, x + w * (k + 0.5) - 4 + o, y - 10, x + w * k + 4 + o, y - h + 8) } }
  g.fillStyle = alpha(th.ground.rim, 0.28); for (const k of [0, 0.5, 1]) g.fillRect(x + w * k - 3, y - h, 1.2, h)
}, { box: true, z: -1 })
defineProp('doorway', (g, p, th) => { // stone surround of an opening; x = its middle, w wide, h high
  const w = p.w ?? 40; const h = p.h ?? 128; const c = mix(th.ground.top, th.ground.base, 0.45); const x = p.x - w / 2
  g.fillStyle = linear(g, x - 12, 0, x + w + 12, 0, [shade(c, -0.2), c, shade(c, -0.5)])
  box(g, x - 13, p.y - h - 16, w + 26, 18, c, 2); rim(g, x - 13, p.y - h - 16, w + 26, th.ground.rim, 0.8)
  poly(g, [[p.x - 9, p.y - h - 24], [p.x + 9, p.y - h - 24], [p.x + 6, p.y - h + 4], [p.x - 6, p.y - h + 4]]); g.fillStyle = shade(c, 0.14); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke()
  g.strokeStyle = shade(c, -0.1); g.lineWidth = 2; g.beginPath(); g.moveTo(x - 13, p.y - h + 2); g.quadraticCurveTo(x - 34, p.y - h + 2, x - 34, p.y - h + 18); g.stroke(); lampHead(g, x - 34, p.y - h + 28, th, false, 0.9)
}, { z: 6, w: 120, h: 200 })
defineProp('crown', (g, p, th, t, r) => { // the top of the way-tower: parapet, a broken lantern room, a bent mast. x, y = left end of the roof slab
  const { x, y } = p; const w = p.w ?? 448; const c = mix(th.ground.top, th.ground.base, 0.55)
  for (let i = 0; i < w - 10; i += 40) if (r() < 0.86) { box(g, x + i, y - 24, 26, 25, c, 1); rim(g, x + i, y - 24, 26, th.ground.rim, 0.7) }
  const cx = x + w * 0.5
  g.strokeStyle = shade(th.metal, -0.25); g.lineWidth = 5; for (const d of [-54, -18, 18, 54]) line(g, cx + d, y - 4, cx + d * 0.94, y - 92 + (d === 54 ? 30 : 0))
  g.lineWidth = 3; line(g, cx - 56, y - 48, cx + 54, y - 48)
  g.fillStyle = linear(g, 0, y - 150, 0, y - 86, [shade(th.metal, -0.1), shade(th.metal, -0.6)]); poly(g, [[cx - 70, y - 88], [cx - 6, y - 148], [cx + 10, y - 134], [cx + 30, y - 100], [cx + 22, y - 88]]); g.fill(); g.strokeStyle = alpha(th.ground.rim, 0.6); g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - 70, y - 88); g.lineTo(cx - 6, y - 148); g.stroke()
  g.strokeStyle = shade(th.metal, -0.4); g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx - 6, y - 146); g.quadraticCurveTo(cx - 8, y - 180, cx + 12, y - 196); g.stroke()
}, { box: true, z: 6 })
defineProp('beam', (g, p, th) => { // moonlight through a window onto the floor
  const w = p.w ?? 34; const L = p.len ?? 60; const c = p.color ?? '#a9c0e0'
  g.fillStyle = linear(g, 0, p.y - 42, 0, p.y + L, [alpha(c, 0.24), alpha(c, 0.05)]); poly(g, [[p.x - w / 2, p.y - 42], [p.x + w / 2, p.y - 42], [p.x + w / 2 - L * 0.62, p.y + L], [p.x - w / 2 - L * 0.95, p.y + L]]); g.fill()
}, { w: 180, below: 90, z: 3 })
defineProp('far-light', (g, p, th, t, r, w) => { // once, far off, something answers. It is gone when Nib looks.
  p.since ??= t
  const k = t - p.since
  const a = k < 0.5 ? k * 2 : k < 1.9 ? 1 - 0.25 * Math.sin(k * 21) : Math.max(0, 1 - (k - 1.9) * 5)
  if (a <= 0) return
  g.globalCompositeOperation = 'lighter'; glow(g, p.x, p.y, 62, '#cfe6ff', 0.75 * a); g.fillStyle = alpha('#ffffff', a); dot(g, p.x, p.y, 2.4); g.fillStyle = alpha('#cfe6ff', 0.35 * a); g.fillRect(p.x - 46, p.y - 0.6, 92, 1.2)
}, { live: true, w: 140, h: 80, below: 80 })
export { curve, glow, rng }
