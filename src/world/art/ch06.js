// Decor of the Dependency Mines: black depth, warm lamps, teal water, and everything that was taken away taken away in order.
import { TAU, alpha, dot, fractal, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { defineProp, gear } from './props.js'

const SERIF = '"Iowan Old Style", Palatino, Georgia, serif'
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'
const TEAL = '#5fd0c5'
const EMBER = '#ffb45e'

// A set of pit props: two legs, a cap, a sprag. x = middle, y = floor. `order` lights its lamp during the way out.
defineProp('pit-set', (g, p, th, t, r) => {
  const { w, h } = p; const x0 = p.x - w / 2; const x1 = p.x + w / 2; const c = mix(th.wood, th.pale, 0.08)
  for (const [x, lean] of [[x0, 5], [x1, -5]]) { g.fillStyle = linear(g, x - 7, 0, x + 7, 0, [shade(c, -0.55), shade(c, 0.12), shade(c, -0.6)]); poly(g, [[x - 7, p.y], [x - 5 + lean, p.y - h], [x + 6 + lean, p.y - h], [x + 7, p.y]]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; for (let i = 0; i < 3; i++) line(g, x - 3 + i * 3, p.y - 6, x - 3 + i * 3 + lean, p.y - h + r.range(4, 30)) }
  g.fillStyle = linear(g, 0, p.y - h - 12, 0, p.y - h + 3, [shade(c, 0.2), shade(c, -0.5)]); g.fillRect(x0 - 12, p.y - h - 11, w + 24, 14); g.fillStyle = alpha(th.ground.rim, 0.5); g.fillRect(x0 - 12, p.y - h - 11, w + 24, 1.2)
  g.strokeStyle = shade(c, -0.3); g.lineWidth = 5; line(g, x0 + 5, p.y - h + 34, x0 + 34, p.y - h + 4); line(g, x1 - 5, p.y - h + 34, x1 - 34, p.y - h + 4)
}, { w: 180, h: 130, z: -1 })

// A miner's lamp on a nail or a chain. Warm, everywhere, so that the dark is something you walk between.
defineProp('pit-lamp', (g, p, th, t, r, w) => {
  const len = p.drop ?? 14; const sway = Math.sin(t * 0.9 + p.x) * 0.05
  const on = p.order === undefined || (w?.flags['ch6.rise'] && (p.lit = Math.min(1, (p.lit ?? (w.t < 1 ? 1 : -p.order * 0.75)) + 0.016)) > 0)
  g.save(); g.translate(p.x, p.y); g.rotate(sway); g.strokeStyle = shade(th.metal, 0.05); g.lineWidth = 1.4; line(g, 0, 0, 0, len)
  g.fillStyle = shade(th.metal, -0.3); rr(g, -7, len, 14, 5, 1.5); g.fill(); rr(g, -8, len + 20, 16, 5, 1.5); g.fill()
  g.fillStyle = on ? linear(g, 0, len + 5, 0, len + 20, ['#fff0c4', '#ffb24a', '#b8641e']) : '#1d1714'; g.fillRect(-5.5, len + 5, 11, 15); g.strokeStyle = shade(th.metal, -0.45); g.lineWidth = 1.1; for (const d of [-5.5, 0, 5.5]) line(g, d, len + 5, d, len + 20)
  g.restore(); p.on = on
}, { live: true, w: 40, h: 20, below: 70, light: p => (p.on === false ? null : { x: p.x, y: p.y + (p.drop ?? 14) + 12, r: p.rad ?? 190, color: EMBER, power: p.power ?? 0.9, glow: 0.7, flicker: 0.07 }) })

// Where things stood: a clean plate, two bolt holes, and a label nobody took down.
defineProp('taken', (g, p, th) => {
  const { x, y } = p; const lamp = p.kind === 'lamp'; const wide = p.kind === 'main' ? 74 : p.kind === 'lift' ? 60 : 30
  g.fillStyle = linear(g, 0, y - 8, 0, y, ['#cdb393', '#6b5644']); g.fillRect(x - wide / 2, y - 6, wide, 6); g.fillStyle = '#1b1310'; for (const d of [-wide / 2 + 6, wide / 2 - 6]) dot(g, x + d, y - 3, 1.8)
  g.strokeStyle = alpha(th.pale, 0.5); g.lineWidth = 1.2; g.setLineDash([4, 5])
  if (lamp) { line(g, x, y - 8, x, y - 62); g.beginPath(); g.arc(x, y - 71, 9, 0, TAU); g.stroke() } else if (p.kind === 'lift') g.strokeRect(x - 24, y - 72, 48, 62); else { line(g, x - 34, y - 30, x + 34, y - 30); line(g, x - 34, y - 48, x + 34, y - 48); g.beginPath(); g.ellipse(x + 34, y - 39, 4, 9, 0, 0, TAU); g.stroke() }
  g.setLineDash([])
  g.fillStyle = shade(th.wood, -0.1); rr(g, x - 21, y - 27, 42, 14, 2); g.fill(); g.fillStyle = '#e9d5b2'; g.font = `700 10px ${SERIF}`; g.textAlign = 'center'; g.fillText(p.text, x, y - 16.5)
}, { w: 80, h: 90 })

defineProp('helmets', (g, p, th, t, r) => { // a board of pegs. None is empty.
  const n = p.n ?? 6; const w = n * 23 + 12; const x = p.x - w / 2
  g.fillStyle = linear(g, 0, p.y - 74, 0, p.y - 62, [shade(th.wood, 0.12), shade(th.wood, -0.4)]); g.fillRect(x, p.y - 74, w, 11); g.fillStyle = alpha(th.ground.rim, 0.5); g.fillRect(x, p.y - 74, w, 1)
  for (let i = 0; i < n; i++) { const cx = x + 17 + i * 23; const c = r.pick(['#c97b2a', '#a8642a', '#8f7a52', '#b0522e']); g.strokeStyle = th.metal; g.lineWidth = 2; line(g, cx, p.y - 66, cx, p.y - 60); g.fillStyle = radial(g, cx - 3, p.y - 58, 12, [shade(c, 0.4), c, shade(c, -0.5)]); g.beginPath(); g.arc(cx, p.y - 50, 9, Math.PI, 0); g.fill(); g.fillStyle = shade(c, -0.3); rr(g, cx - 11, p.y - 51, 22, 3.4, 1.5); g.fill(); g.fillStyle = '#2a211c'; dot(g, cx, p.y - 55, 2.8); g.fillStyle = '#ffe3a8'; dot(g, cx, p.y - 55, 1.5); g.fillStyle = alpha(th.pale, 0.75); g.font = `600 7px ${SERIF}`; g.textAlign = 'center'; g.fillText(String(i + 1 + (p.from ?? 0)), cx, p.y - 65.5) }
}, { w: 180, h: 84, light: p => ({ x: p.x, y: p.y - 56, r: 120, color: EMBER, power: 0.6, glow: 0.1 }) })

defineProp('ore-cart', (g, p, th, t, r) => {
  const { x, y } = p; const c = mix(th.metal, '#7a4a2a', 0.35)
  if (p.full !== false) { for (let i = 0; i < 9; i++) { g.fillStyle = r.pick(['#3b2f2a', '#55423a', '#2c2421']); poly(g, [[x - 26 + i * 6, y - 31], [x - 22 + i * 6, y - 40 - r() * 5], [x - 16 + i * 6, y - 31]]); g.fill() } g.fillStyle = TEAL; for (const d of [-13, 2, 17]) poly(g, [[x + d, y - 34], [x + d + 3, y - 42], [x + d + 6, y - 34]]), g.fill() }
  g.fillStyle = linear(g, 0, y - 33, 0, y - 9, [shade(c, 0.2), shade(c, -0.5)]); poly(g, [[x - 31, y - 33], [x + 31, y - 33], [x + 24, y - 9], [x - 24, y - 9]]); g.fill(); g.fillStyle = shade(c, 0.25); g.fillRect(x - 33, y - 35, 66, 4); for (const d of [-14, 14]) { g.fillStyle = '#15100e'; dot(g, x + d, y - 6, 6); g.fillStyle = shade(c, 0.1); dot(g, x + d, y - 6, 2.4) }
}, { w: 80, h: 60, light: p => (p.full === false ? null : { x: p.x, y: p.y - 38, r: 70, color: TEAL, power: 0.4, glow: 0.35 }) })
defineProp('rails', (g, p, th) => { g.fillStyle = shade(th.wood, -0.35); for (let x = p.x + 6; x < p.x2; x += 20) g.fillRect(x, p.y - 2, 11, 3.4); g.fillStyle = linear(g, 0, p.y - 5, 0, p.y - 2, ['#b9a48a', '#4d4139']); g.fillRect(p.x, p.y - 5, p.x2 - p.x, 2.6) }, { span: true, z: 5 })
defineProp('ore', (g, p, th, t, r) => { // teal crystals in the rock
  for (let i = 0; i < (p.n ?? 5); i++) { const a = r.range(-1.1, 1.1) + (p.a ?? -Math.PI / 2); const L = r.range(9, 22) * (p.big ?? 1); const x = p.x + r.range(-12, 12); const w = r.range(2.4, 4.4); const [cx, sx] = [Math.cos(a), Math.sin(a)]; g.fillStyle = linear(g, x, p.y, x + cx * L, p.y + sx * L, ['#174c4c', '#4fc4b9', '#d5fff8']); poly(g, [[x - sx * w, p.y + cx * w], [x + cx * L * 0.8 - sx * w * 0.7, p.y + sx * L * 0.8 + cx * w * 0.7], [x + cx * L, p.y + sx * L], [x + cx * L * 0.8 + sx * w * 0.7, p.y + sx * L * 0.8 - cx * w * 0.7], [x + sx * w, p.y - cx * w]]); g.fill() }
}, { w: 60, h: 40, below: 30, light: p => ({ x: p.x, y: p.y, r: 84, color: TEAL, power: 0.55, glow: 0.5 }) })

// Handmade, crooked, nailed by one person with one hammer. Drawn over the ordinary rungs. x = middle, y = foot.
defineProp('own-ladder', (g, p, th, t, r) => {
  const { x, y, h } = p
  for (const s of [-1, 1]) { g.lineCap = 'round'; for (const [c, w] of [['#2a1a10', 8], ['#a8794a', 5], ['#d6a871', 1.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let q = 0; q <= h; q += 26) g[q ? 'lineTo' : 'moveTo'](x + s * 12 + Math.sin(q * 0.05 + s) * 1.8, y - q); g.stroke() } }
  for (let q = 10; q < h; q += 15) { const d = r.range(-2.4, 2.4); g.strokeStyle = '#2a1a10'; g.lineWidth = 6; line(g, x - 16, y - q + d, x + 16, y - q - d); g.strokeStyle = r() < 0.2 ? '#c9a06a' : '#8f6238'; g.lineWidth = 3.6; line(g, x - 16, y - q + d, x + 16, y - q - d); g.strokeStyle = '#d9c8a4'; g.lineWidth = 1.5; for (const s of [-1, 1]) { line(g, x + s * 15, y - q - 4, x + s * 9, y - q + 4); line(g, x + s * 9, y - q - 4, x + s * 15, y - q + 4) } }
}, { w: 50, h: 840, z: 2 })

// Water stood to here. The line stops dead at a pipe with a square end.
defineProp('high-water', (g, p, th, t, r) => {
  const { x, x2, y } = p
  g.fillStyle = linear(g, 0, y, 0, y + 46, [alpha('#9fc9bd', 0.26), alpha('#9fc9bd', 0.05)]); g.fillRect(x, y, x2 - x, 46)
  g.strokeStyle = '#cfe9dd'; g.lineWidth = 2.2; g.beginPath(); for (let q = x; q <= x2; q += 6) g[q > x ? 'lineTo' : 'moveTo'](q, y + r.range(-0.9, 0.9)); g.stroke(); g.lineWidth = 0.8; for (const d of [5, 9, 15]) { g.globalAlpha = 0.4; g.beginPath(); for (let q = x; q <= x2; q += 9) g[q > x ? 'lineTo' : 'moveTo'](q, y + d + r.range(-1, 1)); g.stroke() } g.globalAlpha = 1
}, { span: true, h: 10, below: 60 })
defineProp('cut-pipe', (g, p, th) => { const { x, y } = p; const c = mix(th.metal, '#5fa8a4', 0.4); const L = p.long ?? 60; const f = p.flip ? -1 : 1; const a = Math.min(x, x + f * L); g.fillStyle = linear(g, 0, y - 13, 0, y + 13, [shade(c, -0.4), shade(c, 0.35), c, shade(c, -0.6)]); g.fillRect(a, y - 13, L, 26); g.fillStyle = shade(c, 0.1); rr(g, x + f * L * 0.6 - 5, y - 17, 10, 34, 2); g.fill(); g.fillStyle = '#0a0706'; g.beginPath(); g.ellipse(x, y, 5, 13, 0, 0, TAU); g.fill(); g.strokeStyle = '#d8f3ea'; g.lineWidth = 1.6; g.stroke() }, { w: 150, h: 40, below: 30 })

// Paper and brass: the three records of that night.
defineProp('torn-record', (g, p) => { const { x, y } = p; g.save(); g.translate(x, y - 46); g.rotate(-0.05); g.fillStyle = '#e8dcc0'; poly(g, [[-34, -24], [33, -26], [35, 12], [27, 9], [20, 17], [10, 11], [-3, 20], [-16, 12], [-26, 19], [-33, 13]]); g.fill(); g.fillStyle = '#3a2d22'; g.textAlign = 'left'; g.font = '600 7px ui-monospace, Menlo, monospace'; g.fillText('02:31', -28, -14); g.fillText('removed 37', -28, -4); g.fillText('instance(s).', -28, 5); g.fillStyle = '#b5533c'; dot(g, 0, -22, 2.6); g.restore() }, { w: 80, h: 80, light: p => ({ x: p.x, y: p.y - 46, r: 96, color: '#ffe9c4', power: 0.75, glow: 0.25 }) })
defineProp('brass-record', (g, p) => { // etched while it ran; scratched beside, by hand
  const { x, y } = p; const W = 116; const H = 86; const a = x - W / 2; const b = y - H - 14
  g.fillStyle = '#4a3214'; rr(g, a - 4, b - 4, W + 8, H + 8, 4); g.fill(); g.fillStyle = linear(g, a, b, a + W, b + H, ['#8f6a30', '#e6c179', '#b18a45', '#7c5a26']); rr(g, a, b, W, H, 2); g.fill(); g.fillStyle = '#3a270e'; for (const [q, z] of [[6, 6], [W - 6, 6], [6, H - 6], [W - 6, H - 6]]) dot(g, a + q, b + z, 2)
  g.textAlign = 'left'; g.font = `700 10px ${SERIF}`; ;['Lamps.', 'Bridges.', 'Mains.', 'Weir.'].forEach((s, i) => g.fillText(s, a + 13, b + 19 + i * 13)); g.font = '600 7px ui-monospace, Menlo, monospace'; g.fillText('412 destroyed.', a + 13, b + 75)
  g.save(); g.translate(a + 58, b + 26); g.rotate(-0.06); g.strokeStyle = '#fff0c8'; g.lineWidth = 0.9; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(0, j * 8); for (let q = 0; q < 46 - j * 5; q += 3) g.lineTo(q, j * 8 + (q % 6 ? -2.4 : 1.4)); g.stroke() } g.restore()
}, { w: 130, h: 110, light: p => ({ x: p.x, y: p.y - 56, r: 130, color: '#f0cd86', power: 0.8, glow: 0.3 }) })
defineProp('wall-writing', (g, p) => { g.save(); g.translate(p.x, p.y); g.rotate(p.tilt ?? -0.03); g.fillStyle = alpha('#f0dfc0', p.k ?? 0.8); g.font = `${p.size ?? 13}px ${HAND}`; g.textAlign = 'center'; String(p.text).split('\n').forEach((s, i) => g.fillText(s, 0, i * (p.size ?? 13) * 1.3)); g.restore() }, { w: 200, h: 40, below: 60, light: p => ({ x: p.x, y: p.y, r: 80, color: '#f0dfc0', power: 0.5, glow: 0 }) })
defineProp('night-nook', (g, p, th) => { // somebody sat here for a quarter of an hour, eleven years ago
  const { x, y } = p
  g.fillStyle = linear(g, 0, y - 12, 0, y, ['#7a5a3a', '#3e2c1c']); rr(g, x - 40, y - 7, 46, 7, 3); g.fill(); g.fillStyle = '#8a5b46'; g.beginPath(); g.moveTo(x - 38, y - 7); g.quadraticCurveTo(x - 24, y - 18, x - 6, y - 10); g.lineTo(x + 3, y - 7); g.closePath(); g.fill()
  for (const [d, h] of [[20, 13], [27, 8]]) { g.fillStyle = '#efe3c8'; g.fillRect(x + d - 2.6, y - h, 5.2, h); g.fillStyle = '#ffe0a0'; g.beginPath(); g.ellipse(x + d, y - h - 4, 1.8, 4, 0, 0, TAU); g.fill() }
}, { w: 100, h: 40, light: p => ({ x: p.x + 24, y: p.y - 16, r: 150, color: '#ffcf8a', power: 0.9, glow: 0.7, flicker: 0.16 }) })

// The shaft: a hole that goes on, and the riveted casing around the wet part of it. x = left edge, y = top, w, h.
defineProp('shaft-back', (g, p, th, t, r) => {
  g.fillStyle = linear(g, p.x, 0, p.x + p.w, 0, ['#0c0807', '#1c1411', '#0a0606']); g.fillRect(p.x, p.y, p.w, p.h)
  for (let y = p.y + 18; y < p.y + p.h; y += 40) { g.fillStyle = alpha('#6b4a2e', 0.28); g.fillRect(p.x, y, p.w, 7); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(p.x, y + 7, p.w, 2) }
  for (let i = 0; i < p.h / 60; i++) { const x = p.x + r() * p.w; g.strokeStyle = alpha('#8fb8ae', 0.16); g.lineWidth = 1.4; const y = p.y + r() * p.h; line(g, x, y, x + r.range(-2, 2), y + r.range(20, 60)) }
}, { box: false, z: -3, w: 120, h: 100, below: 1400 })
defineProp('casing', (g, p, th) => { const c = mix(th.metal, '#5fa8a4', 0.18); for (let y = p.y; y < p.y + p.h; y += 64) { g.fillStyle = linear(g, p.x, 0, p.x + p.w, 0, [shade(c, -0.5), shade(c, 0.12), shade(c, -0.45)]); g.fillRect(p.x, y, p.w, 63); g.fillStyle = shade(c, -0.6); g.fillRect(p.x, y + 62, p.w, 2); g.fillStyle = alpha(th.pale, 0.5); for (const d of [8, 32, 54]) dot(g, p.x + p.w / 2, y + d, 1.6) } }, { box: false, w: 20, h: 40, below: 1300, z: 3 })
defineProp('sheave', (g, p, th, t, r, w) => { const lift = w?.sockets.find(s => s.type === 'reach_lift')?.real?.e; g.strokeStyle = shade(th.wood, -0.2); g.lineWidth = 8; line(g, p.x - 34, p.y + 44, p.x, p.y); line(g, p.x + 34, p.y + 44, p.x, p.y); gear(g, p.x, p.y, 19, 12, (lift?.pos ?? 0) * 0.05, mix(th.metal, EMBER, 0.25)) }, { live: true, w: 100, h: 40, below: 60, light: p => ({ x: p.x, y: p.y + 10, r: 110, color: EMBER, power: 0.5, glow: 0.2 }) })

// Daylight. The first in the whole mine: it has a colour that nothing else down here has.
const hills = fractal('adit-hills', { base: 5, octaves: 4 })
defineProp('adit', (g, p, th, t) => {
  const { x, y, w, h } = p; const a = x - w / 2; const b = y - h
  const mouth = d => { g.beginPath(); g.moveTo(a - d, y + 1); g.quadraticCurveTo(a - d - 6, b + h * 0.35, a + w * 0.2, b - d); g.quadraticCurveTo(a + w * 0.6, b - 14 - d, a + w * 0.9, b + 8 - d); g.quadraticCurveTo(a + w + d + 10, b + h * 0.4, a + w + d, y + 1); g.closePath() }
  mouth(12); g.fillStyle = '#3a2a20'; g.fill(); mouth(0); g.save(); g.clip()
  g.fillStyle = linear(g, 0, b - 14, 0, y, ['#6fa3c4', '#b9d3dc', '#f6e3bd', '#ffd08a']); g.fillRect(a - 20, b - 20, w + 40, h + 40); g.fillStyle = radial(g, a + w * 0.66, y - h * 0.34, 70, ['#fffdf0', '#ffe9b0', alpha('#ffe9b0', 0)]); g.fillRect(a - 20, b - 20, w + 40, h + 40)
  for (const [k, c, o] of [[0.36, '#8fa9a6', 0], [0.22, '#5d7a72', 0.4]]) { g.fillStyle = c; g.beginPath(); g.moveTo(a - 20, y + 4); for (let q = -20; q <= w + 20; q += 4) g.lineTo(a + q, y - h * k * 0.5 - hills(((q / 400 + o) % 1 + 1) % 1) * h * 0.3); g.lineTo(a + w + 20, y + 4); g.closePath(); g.fill() }
  g.fillStyle = '#3f5a3a'; g.fillRect(a - 20, y - 5, w + 40, 8); g.restore()
  g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const q = 0.1 + 0.05 * Math.sin(t * 0.5 + i * 2); g.fillStyle = linear(g, a, 0, a - 330, 0, [alpha('#ffe2a8', q * 1.5), alpha('#ffe2a8', 0)]); poly(g, [[a + 10, b + h * (0.1 + i * 0.17)], [a + 10, b + h * (0.2 + i * 0.17)], [a - 330, b + h * (0.55 + i * 0.16)], [a - 330, b + h * (0.28 + i * 0.16)]]); g.fill() } g.restore()
}, { live: true, w: 260, h: 220, light: p => ({ x: p.x, y: p.y - p.h * 0.5, r: 520, color: '#fff0cf', power: 1, glow: 0.7 }) })

// ---------------------------------------------------------------- closing shot: the hillside, morning, mains cut square all the way down
export const MORNING = { mood: { density: 0.16, tempo: 52, bright: 0.6, wind: 1, hum: 0, drip: 0 }, shots: [{ dur: 6.5, draw(g, w, h, t, k) {
  const u = h / 540
  g.fillStyle = linear(g, 0, 0, 0, h, ['#4f7f9f', '#9dc0cc', '#f0dcb4', '#f7c27c']); g.fillRect(0, 0, w, h); glow(g, w * 0.74, h * 0.5, 320 * u, '#fff3cf', 0.8); g.fillStyle = '#fffbe8'; dot(g, w * 0.74, h * (0.52 - 0.03 * k), 25 * u)
  const land = (y, amp, c, o) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y - hills(((x / 1500 + o + k * 0.008) % 1 + 1) % 1) * amp); g.lineTo(w, h); g.closePath(); g.fill() }
  land(h * 0.74, h * 0.24, '#8fabad', 0.1); g.fillStyle = 'rgba(247,232,205,.5)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(w * (0.1 + i * 0.18) + Math.sin(t * 0.1 + i) * 14, h * 0.74, 150 * u, 13 * u, 0, 0, TAU); g.fill() }
  land(h * 0.84, h * 0.2, '#5b7a72', 0.5)
  // One old main across the valley: piers, and a gap with clean ends
  g.fillStyle = '#3d5553'; for (let i = 0; i < 9; i++) if (i < 3 || i > 5) { g.fillRect(w * (0.06 + i * 0.11), h * 0.655, 7 * u, 90 * u); g.fillRect(w * (0.06 + i * 0.11) - 3 * u, h * 0.64, w * 0.11 + 6 * u, 9 * u) }
  land(h * 0.95, h * 0.17, '#22312b', 0.8)
  const gy = x => h * 0.95 - hills(((x / 1500 + 0.8 + k * 0.008) % 1 + 1) % 1) * h * 0.17
  g.fillStyle = '#120c0a'; g.beginPath(); g.ellipse(w * 0.1, gy(w * 0.1) - 24 * u, 60 * u, 62 * u, 0, Math.PI, 0); g.lineTo(w * 0.1 + 60 * u, gy(w * 0.1) + 30 * u); g.lineTo(w * 0.1 - 60 * u, gy(w * 0.1) + 30 * u); g.fill()
  const walk = smooth(k) * 0.05
  const body = (x, c, s, fn) => { const y = gy(x) + 3; g.save(); g.translate(x, y); g.scale(s * u, s * u); const q = Math.sin(t * 6 + x) * 2.6; g.fillStyle = '#15100e'; g.fillRect(-5 + q, -9, 4, 10); g.fillRect(2 - q, -9, 4, 10); g.fillStyle = linear(g, -10, 0, 12, 0, [shade(c, -0.55), c, shade(c, 0.3)]); g.beginPath(); g.moveTo(-9, -7); g.quadraticCurveTo(-9, -24, -4, -29); g.quadraticCurveTo(-5, -39, 2, -40); g.quadraticCurveTo(9, -39, 7, -29); g.quadraticCurveTo(11, -22, 9, -7); g.closePath(); g.fill(); fn?.(); g.restore() }
  body(w * (0.3 + walk), '#9a5238', 2, () => { g.fillStyle = '#7a2f1c'; g.beginPath(); g.arc(1, -37, 7, Math.PI * 0.9, Math.PI * 2.1); g.fill(); g.strokeStyle = '#b9a48a'; g.lineWidth = 3; line(g, 8, -20, 17, -36) })
  body(w * (0.4 + walk), '#e8a23d', 1.9, () => { g.fillStyle = TEAL; g.fillRect(-9, -16, 4, 6) })
  const nx = w * (0.455 + walk); const ny = gy(nx) - 74 * u + Math.sin(t * 1.8) * 4; glow(g, nx, ny, 60 * u, '#ffd98a', 0.6); g.fillStyle = '#b06a3a'; g.beginPath(); g.ellipse(nx, ny, 17 * u, 18 * u, 0, 0, TAU); g.fill(); g.fillStyle = '#fff0c0'; dot(g, nx + 7 * u, ny - 2 * u, 7 * u)
} }] }
