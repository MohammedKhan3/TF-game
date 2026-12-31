// Scripted canvas scenes. A cinematic is {id, shots: [{caption?, who?, dur, draw(g, w, h, t, k)}]}; t = seconds in the shot, k = 0..1.
// Level files may bring their own through `cinematics`.
import { TAU, alpha, clamp, dot, easeOut, fractal, glow, line, linear, mix, poly, radial, rng, smooth } from '../engine/util.js'

const INK = '#070a12'
const ridge = fractal('cine', { base: 5, octaves: 5, ridged: true })
const ridge2 = fractal('cine2', { base: 7, octaves: 5 })
function night(g, w, h, warm = 0.4) {
  g.fillStyle = linear(g, 0, 0, 0, h, ['#060a14', '#111a2b', mix('#26364f', '#5b4a4a', warm), mix('#3d4f66', '#d9a066', warm)]); g.fillRect(0, 0, w, h)
  const r = rng('stars')
  for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.6})`; dot(g, r() * w, r() ** 1.6 * h * 0.6, r() * 1.1 + 0.2) }
}
function land(g, w, h, y, amp, fn, c, x0 = 0, fog = null) { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, y - fn(((x + x0) / 1700) % 1) * amp); g.lineTo(w, h); g.closePath(); g.fillStyle = fog ? linear(g, 0, y - amp, 0, h, [c, fog]) : c; g.fill() }
const at = (fn, x, y, amp, x0 = 0) => y - fn(((x + x0) / 1700) % 1) * amp
const lampPoints = (w, h) => Array.from({ length: 13 }, (_, i) => { const k = i / 12; const x = w * (0.96 - k * 0.86); const s = 0.35 + k * 0.95; return { x, y: k < 0.5 ? at(ridge, x, h * 0.66, h * 0.34) : at(ridge2, x, h * 0.86, h * 0.26), s, k } })
/** far lamps first; on(i) -> 0..1 */
function terraces(g, w, h, t, on) {
  night(g, w, h)
  land(g, w, h, h * 0.66, h * 0.34, ridge, '#1c2a40', 0, '#3a4b63')
  g.fillStyle = linear(g, 0, h * 0.5, 0, h * 0.85, [alpha('#5d6f88', 0), alpha('#5d6f88', 0.55), alpha('#5d6f88', 0.1)]); g.fillRect(0, h * 0.5, w, h * 0.35)
  const P = lampPoints(w, h)
  const post = (p, i) => { const l = on(i); const hh = 46 * p.s; g.strokeStyle = p.k < 0.5 ? '#131d2e' : '#0a101b'; g.lineWidth = 2.6 * p.s; line(g, p.x, p.y + 4, p.x, p.y - hh); line(g, p.x, p.y - hh, p.x + 9 * p.s, p.y - hh); if (l > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, p.x + 9 * p.s, p.y - hh + 6 * p.s, 74 * p.s, '#ffb95a', l * (0.8 + 0.1 * Math.sin(t * 9 + i))); g.restore(); g.fillStyle = `rgba(255,236,190,${l})`; dot(g, p.x + 9 * p.s, p.y - hh + 6 * p.s, 3 * p.s) } }
  const span = (a, b) => { g.strokeStyle = '#0d1524'; g.lineWidth = 2.4 * b.s; g.beginPath(); g.moveTo(a.x, a.y - 6 * a.s); g.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 20 * b.s, b.x, b.y - 6 * b.s); g.stroke() }
  P.forEach((p, i) => { if (p.k < 0.5) { if (i) span(P[i - 1], p); post(p, i) } })
  land(g, w, h, h * 0.86, h * 0.26, ridge2, '#0b121f')
  P.forEach((p, i) => { if (p.k >= 0.5) { span(P[i - 1], p); post(p, i) } })
}
/** The Caretaker's hand on the blanket: linen sleeve (the shirt they sit up in), wrist, palm down; the fingers stir one after another. */
function wakingHand(g, w, h, t, k) {
  const m = smooth((k - 0.3) * 2.2)
  const u = h / 540
  // Mattress, blanket, the rail of the cot against the window light
  g.fillStyle = '#0a0e16'; g.fillRect(0, h * 0.8, w, h)
  g.fillStyle = linear(g, 0, h * 0.62, 0, h * 0.92, ['#5b2f2a', '#2a1618']); g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.16, h * 0.63, w * 0.3, h * 0.72, w * 0.46, h * 0.7); g.bezierCurveTo(w * 0.6, h * 0.685, w * 0.72, h * 0.71, w * 0.8, h * 0.74); g.lineTo(w * 0.83, h); g.lineTo(0, h); g.fill()
  g.strokeStyle = 'rgba(10,6,10,.45)'; g.lineWidth = 3 * u; for (const [x, y, d] of [[0.1, 0.72, 0.06], [0.3, 0.76, -0.05], [0.52, 0.75, 0.05], [0.68, 0.76, -0.03]]) { g.beginPath(); g.moveTo(w * x, h * y); g.quadraticCurveTo(w * (x + d), h * 0.86, w * (x + d * 0.4), h); g.stroke() }
  g.strokeStyle = 'rgba(243,227,194,.16)'; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.16, h * 0.63, w * 0.3, h * 0.72, w * 0.46, h * 0.7); g.bezierCurveTo(w * 0.6, h * 0.685, w * 0.72, h * 0.71, w * 0.8, h * 0.74); g.stroke()
  g.save(); g.translate(w * 0.5, h * 0.66); g.scale(1.5 * u, 1.5 * u); g.rotate(0.05)
  g.lineJoin = g.lineCap = 'round'
  g.fillStyle = 'rgba(5,4,8,.4)'; g.beginPath(); g.ellipse(-30, 22, 170, 9, 0, 0, TAU); g.fill()
  const SKIN = ['#c99a7c', '#8d5f4a']
  // Fingers, far to near. Each has two joints; waking lifts them in turn.
  const finger = (x, y, a, l1, l2, th, i) => {
    const lift = m * (0.16 + 0.2 * Math.max(0, Math.sin(t * 2.6 - i * 0.75)))
    const x1 = x + Math.cos(a - lift) * l1; const y1 = y + Math.sin(a - lift) * l1
    const b = a + 0.5 + lift * 0.9
    const x2 = x1 + Math.cos(b) * l2; const y2 = y1 + Math.sin(b) * l2
    for (const [c, e] of [['#2b1712', 2.4], [mix(SKIN[1], SKIN[0], 0.35 + i * 0.2), 0]]) { g.strokeStyle = c; g.lineWidth = th + e; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
    g.strokeStyle = 'rgba(255,226,190,.35)'; g.lineWidth = 1.4; line(g, x + 3, y - th * 0.3, x1 - 1, y1 - th * 0.32)
  }
  finger(24, -7, -0.16, 25, 20, 8, 0)
  finger(28, -4, -0.05, 29, 22, 8.6, 1)
  finger(28, 1, 0.06, 28, 21, 8.8, 2)
  // Back of the hand
  const palm = () => { g.beginPath(); g.moveTo(-22, -9); g.bezierCurveTo(-8, -17, 16, -19, 31, -11); g.bezierCurveTo(38, -4, 36, 9, 26, 13); g.bezierCurveTo(8, 17, -10, 15, -22, 12); g.closePath() }
  palm(); g.fillStyle = linear(g, 0, -17, 0, 16, SKIN); g.fill(); g.strokeStyle = '#2b1712'; g.lineWidth = 1.3; g.stroke()
  g.strokeStyle = 'rgba(90,50,36,.5)'; g.lineWidth = 1.2; for (const [y0, y1] of [[-8, -9], [-3, -3], [3, 4]]) { g.beginPath(); g.moveTo(-4, y0); g.quadraticCurveTo(12, y0 - 2, 25, y1); g.stroke() }
  finger(25, 8, 0.16, 21, 16, 8, 3)
  // Thumb, folded under towards us
  const a = 0.5 - m * 0.22; const tx = 2 + Math.cos(a) * 24; const ty = 10 + Math.sin(a) * 15
  for (const [c, e] of [['#2b1712', 2.4], [SKIN[0], 0]]) { g.strokeStyle = c; g.lineWidth = 10 + e; g.beginPath(); g.moveTo(-6, 7); g.lineTo(tx - 8, ty - 1); g.lineTo(tx + 10, ty); g.stroke() }
  // Linen sleeve and cuff
  g.beginPath(); g.moveTo(-300, -18); g.bezierCurveTo(-210, -44, -90, -34, -18, -18); g.quadraticCurveTo(-10, 0, -18, 19); g.bezierCurveTo(-90, 30, -210, 34, -300, 40); g.closePath(); g.fillStyle = linear(g, 0, -40, 0, 36, ['#c3c9d3', '#8a92a3', '#4a5164']); g.fill(); g.strokeStyle = '#1c2130'; g.lineWidth = 1.6; g.stroke()
  g.strokeStyle = 'rgba(40,46,64,.5)'; g.lineWidth = 2; for (const [x, d] of [[-66, 9], [-104, -12], [-150, 14], [-196, -10]]) { g.beginPath(); g.moveTo(x, -31); g.quadraticCurveTo(x + d, 0, x + d * 0.3, 27); g.stroke() }
  g.beginPath(); g.moveTo(-34, -23); g.quadraticCurveTo(-24, 0, -34, 23); g.lineTo(-17, 20); g.quadraticCurveTo(-8, 0, -17, -19); g.closePath(); g.fillStyle = linear(g, 0, -22, 0, 22, ['#dfe3ea', '#6d7588']); g.fill(); g.stroke()
  g.restore()
}
/** The Reach through the old telescope, every lamp out. */
function throughScope(g, w, h, t, k, pan) {
  g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h)
  const R = h * 0.4; const x = w / 2 + Math.sin(t * 0.8) * 3; const y = h * 0.47 + Math.sin(t * 1.1) * 2
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip()
  const z = 2.1; const P = lampPoints(w, h)[pan]
  const next = lampPoints(w, h)[pan + 2]; const q = smooth(k); const cx = P.x + (next.x - P.x) * q; const cy = P.y + (next.y - P.y) * q - 20
  g.translate(x - cx * z, y - cy * z); g.scale(z, z); terraces(g, w, h, t, () => 0)
  g.restore()
  g.fillStyle = radial(g, x, y, R, [[0, 'rgba(4,6,10,0)'], [0.72, 'rgba(4,6,10,0)'], [1, 'rgba(4,6,10,.92)']]); g.beginPath(); g.arc(x, y, R + 1, 0, TAU); g.fill()
  g.strokeStyle = '#6b4a22'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, R + 4, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(243,205,140,.7)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, R + 7, 3.4, 5.2); g.stroke()
  g.strokeStyle = 'rgba(243,227,194,.28)'; g.lineWidth = 1; line(g, x - R * 0.12, y, x + R * 0.12, y); line(g, x, y - R * 0.12, x, y + R * 0.12)
}
const CODE = ['resource "reach_bridge" "gorge" {', '  site   = "outpost-gorge"', '  length = 12', '}']

export const CINEMATICS = {
  opening: { id: 'opening', mood: { density: 0.12, bright: 0.2 }, shots: [
    { caption: 'The Farrow Reach was written down before it was built.', dur: 5.2, draw(g, w, h, t) { terraces(g, w, h, t, () => 1) } },
    { caption: 'Every bridge. Every lamp. Every gate.', dur: 5.6, draw(g, w, h, t, k) {
      g.fillStyle = linear(g, 0, 0, w, h, ['#0b0f18', '#141b28']); g.fillRect(0, 0, w, h)
      const px = w * 0.13
      const py = h * 0.24
      g.save(); g.translate(px, py); g.rotate(-0.045)
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 150, 110, 330, '#e8a23d', 0.22); g.restore()
      g.fillStyle = linear(g, 0, 0, 330, 220, ['#f6ead0', '#d9c59c']); poly(g, [[0, 4], [326, 0], [332, 214], [6, 220]]); g.fill()
      g.font = '600 15px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'left'
      let n = Math.floor(t * 34)
      CODE.forEach((l, i) => { g.fillStyle = i === 2 ? '#a8432f' : '#3a3026'; g.fillText(l.slice(0, Math.max(0, n)), 22, 62 + i * 30); n -= l.length })
      g.restore()
      const q = clamp((k - 0.42) / 0.5, 0, 1)
      const x0 = w * 0.5
      const y = h * 0.62
      const L = w * 0.46
      for (let i = 0; i < 24; i++) { const u = i / 24; const e = clamp(q * 1.35 - u * 0.35 - u * 0.65, 0, 0.2) / 0.2; if (e <= 0) continue; const o = (1 - easeOut(e)) * 50; const x = x0 + u * L; g.globalAlpha = e; g.fillStyle = mix('#4fe3d0', '#caa66a', smooth(q * 1.6 - u)); g.fillRect(x, y - o, L / 24 - 1.4, 7); g.strokeStyle = g.fillStyle; g.lineWidth = 1.8; line(g, x, y + 8 - o, x + L / 24, y + 24 - o); if (i % 4 === 0) line(g, x, y - o, x, y - 26 - o) }
      g.globalAlpha = 1; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x0 + L * clamp(q * 1.1, 0, 1), y, 120, '#4fe3d0', q < 1 ? 0.6 * q : 0.2); g.restore()
      g.fillStyle = '#05070c'; poly(g, [[w * 0.44, h], [x0 - 26, y + 4], [x0 + 5, y + 2], [x0 + 26, h]]); g.fill(); poly(g, [[x0 + L - 8, y + 2], [w, y + 2], [w, h], [x0 + L - 30, h]]); g.fill()
    } },
    { caption: 'Then, one night, it went quiet.', dur: 6, draw(g, w, h, t, k) { terraces(g, w, h, t, i => 1 - smooth((k * 1.25 - 0.08 - i / 13) * 9)) } },
    { caption: 'People said it was a storm.', dur: 5, draw(g, w, h, t) {
      night(g, w, h, 0.1); land(g, w, h, h * 0.6, h * 0.24, ridge, '#22314a', 300 + t * 5, '#46566f')
      const y = h * 0.66
      g.fillStyle = linear(g, 0, y - 6, 0, h, ['#2b3850', '#0a0e17']); poly(g, [[0, y], [w * 0.36, y], [w * 0.38, h], [0, h]]); g.fill(); poly(g, [[w * 0.68, y + 4], [w, y + 4], [w, h], [w * 0.66, h]]); g.fill()
      g.fillStyle = '#9fb0c4'; g.fillRect(0, y - 1, w * 0.36, 1.6); g.fillRect(w * 0.68, y + 3, w * 0.32, 1.6)
      for (const x of [w * 0.26, w * 0.325, w * 0.715, w * 0.78]) { g.fillStyle = '#5a6a80'; g.fillRect(x - 22, y - 16, 44, 18); g.fillStyle = '#04060a'; g.fillRect(x - 11, y - 13, 22, 13); g.strokeStyle = 'rgba(232,162,61,.75)'; g.lineWidth = 1.2; g.strokeRect(x - 11, y - 13, 22, 13) }
      for (let i = 0; i < 7; i++) { const x = ((i * 260 + t * (14 + i * 4)) % (w + 500)) - 250; g.fillStyle = alpha('#8b9cb4', 0.09); g.beginPath(); g.ellipse(x, h * (0.76 + (i % 3) * 0.08), 260, 40, 0, 0, TAU); g.fill() }
    } },
    { caption: 'People were not there to see it.', dur: 5, draw(g, w, h, t) {
      g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h)
      const x = w * 0.56
      const y = h * 0.3
      g.fillStyle = linear(g, 0, y, 0, y + 170, ['#1b2638', '#3d4f66']); g.fillRect(x, y, 130, 160); g.strokeStyle = '#0d1017'; g.lineWidth = 9; g.strokeRect(x, y, 130, 160); g.lineWidth = 5; line(g, x + 65, y, x + 65, y + 160); line(g, x, y + 72, x + 130, y + 72)
      g.fillStyle = alpha('#54688a', 0.12); poly(g, [[x, y + 160], [x + 130, y + 160], [x + 40, h], [x - 260, h]]); g.fill()
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w * 0.27, h * 0.56, 190, '#4fe3d0', 0.28 + 0.04 * Math.sin(t * 3)); g.restore()
      g.save(); g.translate(w * 0.27, h * 0.56); g.rotate(-0.12); g.fillStyle = '#161c25'; g.beginPath(); g.roundRect(-96, -62, 192, 124, 8); g.fill(); g.fillStyle = '#0c2529'; g.fillRect(-82, -50, 164, 98); g.fillStyle = '#7ff0e0'; g.font = '600 12px ui-monospace, Menlo, monospace'; g.textAlign = 'left'; g.fillText('Still creating...', -70, -22); g.fillText('[11y elapsed]', -70, -4); if (t % 1.1 < 0.6) g.fillRect(-70, 10, 9, 14); g.restore()
    } },
    { caption: 'Eleven years later, something finished.', dur: 5.4, draw(g, w, h, t, k) {
      g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h)
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w * 0.7, h * 0.36, 300, '#4fe3d0', 0.3 * (1 - k * 0.4)); glow(g, w * 0.34, h * 0.4, 330, '#e8a23d', 0.34 * smooth(k * 1.6)); g.restore()
      g.fillStyle = '#7ff0e0'; g.font = '600 13px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillText('Apply complete!'.slice(0, Math.floor(t * 18)), w * 0.7, h * 0.36)
      wakingHand(g, w, h, t, k)
    } },
  ] },
  // The old telescope on the watch ledge.
  scope: { id: 'scope', shots: [
    { who: 'nib', caption: 'Every one of those was lit. I still count them. Habit.', dur: 4.6, draw(g, w, h, t, k) { throughScope(g, w, h, t, k, 7) } },
    { who: 'nib', caption: 'None. Still none.', dur: 3.8, draw(g, w, h, t, k) { throughScope(g, w, h, t, k, 4) } },
  ] },
  // After chapter 1: the same ridge as in the opening. One lamp burns, the nearest; the others stay dark.
  'lone-lamp': { id: 'lone-lamp', firm: true, mood: { density: 0.08, bright: 0.15 }, shots: [{ dur: 7, draw(g, w, h, t, k) { g.save(); const z = 1.5 - 0.5 * smooth(k * 1.15); const P = lampPoints(w, h).at(-1); g.translate(P.x * (1 - z), P.y * (1 - z)); g.scale(z, z); terraces(g, w, h, t, i => (i === 12 ? 1 : 0)); g.restore() } }] },
}
export { INK }
