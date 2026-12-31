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
  const post = (p, i) => { const l = on(i); const hh = 46 * p.s; g.strokeStyle = p.k < 0.5 ? '#131d2e' : '#0a101b'; g.lineWidth = 2.6 * p.s; line(g, p.x, p.y + 4, p.x, p.y - hh); line(g, p.x, p.y - hh, p.x + 9 * p.s, p.y - hh); const q = p.s; const lx = p.x + 9 * q; const ly = p.y - hh; g.fillStyle = g.strokeStyle; g.fillRect(p.x - 3 * q, p.y - 1, 6 * q, 5 * q); if (l <= 0.01) { g.lineWidth = 1.2 * q; line(g, lx, ly, lx, ly + 4 * q); return } /* what went out was taken, not switched off */ poly(g, [[lx - 5 * q, ly + 3 * q], [lx, ly - 1.5 * q], [lx + 5 * q, ly + 3 * q]]); g.fill(); g.fillRect(lx - 3.6 * q, ly + 10 * q, 7.2 * q, 1.8 * q); g.lineWidth = 1 * q; line(g, lx - 3.2 * q, ly + 3 * q, lx - 3.2 * q, ly + 11 * q); line(g, lx + 3.2 * q, ly + 3 * q, lx + 3.2 * q, ly + 11 * q); g.fillRect(p.x - 3 * q, p.y - 1, 6 * q, 5 * q); if (l > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, p.x + 9 * p.s, p.y - hh + 6 * p.s, 74 * p.s, '#ffb95a', l * (0.8 + 0.1 * Math.sin(t * 9 + i))); g.restore(); g.fillStyle = `rgba(255,236,190,${l})`; dot(g, p.x + 9 * p.s, p.y - hh + 6 * p.s, 3 * p.s) } }
  // A span goes with the lamp at its near end.
  const span = (a, b) => { if (on(P.indexOf(b)) <= 0.01) return; g.strokeStyle = '#0d1524'; g.lineWidth = 2.4 * b.s; g.beginPath(); g.moveTo(a.x, a.y - 6 * a.s); g.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 20 * b.s, b.x, b.y - 6 * b.s); g.stroke() }
  P.forEach((p, i) => { if (p.k < 0.5) { if (i) span(P[i - 1], p); post(p, i) } })
  land(g, w, h, h * 0.86, h * 0.26, ridge2, '#0b121f')
  // Lamps throw light on the ground they stand on. The cable of the far ridge goes down into the fog and is not seen to arrive.
  const near = P.filter(p => p.k >= 0.5)
  g.save(); g.clip(); g.globalCompositeOperation = 'lighter'; P.forEach((p, i) => { const l = p.k >= 0.5 ? on(i) : 0; if (l > 0.01) { g.save(); g.translate(p.x + 9 * p.s, p.y + 6); g.scale(1, 0.34); glow(g, 0, 0, 120 * p.s, '#e8a23d', 0.5 * l); g.restore() } }); g.restore()
  const d = P.indexOf(near[0])
  const drop = (a, x1, y1) => { const c = linear(g, a.x, 0, x1, 0, ['#0d1524', 'rgba(13,21,36,0)']); g.strokeStyle = c; g.lineWidth = 2 * a.s; g.beginPath(); g.moveTo(a.x, a.y - 6 * a.s); g.quadraticCurveTo((a.x + x1) / 2, a.y, x1, y1); g.stroke() }
  if (d > 0 && on(d) > 0.01) { const f = P[d - 1]; drop(f, f.x - 74, f.y + 46); const q = P[d]; g.strokeStyle = linear(g, q.x, 0, q.x + 96, 0, ['#0b121f', 'rgba(11,18,31,0)']); g.lineWidth = 2.4 * q.s; g.beginPath(); g.moveTo(q.x, q.y - 6 * q.s); g.quadraticCurveTo(q.x + 46, q.y + 8, q.x + 96, q.y + 30); g.stroke() }
  P.forEach((p, i) => { if (p.k >= 0.5) { if (i > d) span(P[i - 1], p); post(p, i) } })
  const r = rng('blades'); g.strokeStyle = '#0b121f'; g.lineWidth = 1.2; for (let i = 0; i < 90; i++) { const x = r() * w; const y = at(ridge2, x, h * 0.86, h * 0.26); g.beginPath(); g.moveTo(x, y + 2); g.quadraticCurveTo(x + 1, y - 4, x + r.range(-3, 5), y - r.range(4, 11)); g.stroke() }
}
/** The Caretaker on a bench under the nearest lamp, Nib beside them, both small and seen from behind the night. */
function twoUnder(g, w, h, P, t) {
  const x = P.x + 44; const y = at(ridge2, x, h * 0.86, h * 0.26) + 1
  g.save(); g.translate(x, y); g.scale(1.15, 1.15)
  g.fillStyle = '#080d17'; g.fillRect(-15, -10, 30, 2.4); g.fillRect(-13, -9, 2, 10); g.fillRect(11, -9, 2, 10); g.fillRect(-15, -19, 30, 2)
  g.fillStyle = linear(g, -9, 0, 8, 0, ['#d9943a', '#7a4a1e', '#24160f']) // the coat, lit from the left
  g.beginPath(); g.moveTo(-8, -9); g.quadraticCurveTo(-8.5, -20, -3, -24); g.quadraticCurveTo(-3.5, -32, 2, -32.5); g.quadraticCurveTo(7.5, -32, 6.5, -24.5); g.quadraticCurveTo(10, -19, 9, -9); g.closePath(); g.fill()
  g.fillStyle = '#080d17'; g.fillRect(-7, -9, 4, 9); g.fillRect(1, -9, 4, 9)
  const ny = -31 + Math.sin(t * 1.5) * 1.6
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 25, ny, 30, '#ffb95a', 0.55); g.restore()
  g.fillStyle = linear(g, 19, 0, 31, 0, ['#e79a52', '#7c4420']); g.beginPath(); g.ellipse(25, ny, 5.4, 4.9, 0, 0, TAU); g.fill(); g.strokeStyle = '#7c4420'; g.lineWidth = 1.1; g.beginPath(); g.arc(25, ny - 5, 3.2, Math.PI, 0); g.stroke(); g.fillStyle = '#fff0c4'; dot(g, 23.4, ny, 2)
  g.restore()
}
/** A tapering limb through points [x, y, half width]: filled, with light along its upper side. */
function limb(g, pts, fill, rim, dark = '#1a0f12') {
  const side = d => pts.map(([x, y, r], i) => { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)]; const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x + d * (b[1] - a[1]) / n * r, y - d * (b[0] - a[0]) / n * r] })
  const run = (q, first) => { g[first ? 'moveTo' : 'lineTo'](...q[0]); for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); g.lineTo(...q.at(-1)) }
  const up = side(1); const low = side(-1)
  const [ex, ey, er] = pts.at(-1); const [px, py] = pts.at(-2); const a = Math.atan2(ey - py, ex - px)
  g.beginPath(); run(up, true); g.arc(ex, ey, er, a - Math.PI / 2, a + Math.PI / 2); run(low.reverse(), false)
  g.fillStyle = fill; g.fill(); g.strokeStyle = dark; g.lineWidth = 0.9; g.stroke()
  g.beginPath(); run(up.map(([x, y]) => [x, y + 0.7]), true); g.strokeStyle = rim; g.lineWidth = 1.5; g.stroke()
}
/** Waking: a dark room, the slate on its dock with its one line, and in front of it a hand on a blanket, first an outline, then warm. */
function waking(g, w, h, t, k) {
  const u = h / 540
  const m = smooth((k - 0.28) * 2.2)
  const warm = smooth((k - 0.1) * 1.5)
  g.fillStyle = linear(g, 0, 0, 0, h, ['#070a11', '#0d131d']); g.fillRect(0, 0, w, h)
  // Boards, a window with the night in it
  for (let x = 0, i = 0; x < w; x += 46 * u, i++) { g.fillStyle = `rgba(160,185,215,${0.012 + (i * 7 % 5) * 0.006})`; g.fillRect(x, 0, 44 * u, h) }
  const [wx, wy, ww, wh] = [w * 0.13, h * 0.15, 132 * u, 150 * u]
  g.fillStyle = linear(g, 0, wy, 0, wy + wh, ['#1a2740', '#4a5570', '#9a7a5c']); g.fillRect(wx, wy, ww, wh)
  g.fillStyle = 'rgba(220,232,250,.8)'; for (const [a, b] of [[0.2, 0.16], [0.68, 0.1], [0.82, 0.34], [0.36, 0.38]]) dot(g, wx + ww * a, wy + wh * b, 1.1 * u)
  g.strokeStyle = '#05070c'; g.lineWidth = 9 * u; g.strokeRect(wx, wy, ww, wh); g.lineWidth = 5 * u; line(g, wx + ww / 2, wy, wx + ww / 2, wy + wh); line(g, wx, wy + wh * 0.46, wx + ww, wy + wh * 0.46)
  g.save(); g.globalCompositeOperation = 'lighter'
  g.fillStyle = linear(g, 0, wy + wh, 0, h * 0.8, ['rgba(130,155,200,.10)', 'rgba(130,155,200,0)']); poly(g, [[wx, wy + wh], [wx + ww, wy + wh], [wx + ww * 2, h * 0.8], [wx + ww * 0.5, h * 0.8]]); g.fill()
  // Slate and dock
  const [sx, sy] = [w * 0.73, h * 0.36]
  glow(g, sx, sy, 330 * u, '#4fe3d0', 0.34 + 0.03 * Math.sin(t * 2.4)); g.restore()
  g.fillStyle = '#0a1018'; poly(g, [[sx - 17 * u, h * 0.82], [sx - 9 * u, sy + 60 * u], [sx + 9 * u, sy + 60 * u], [sx + 17 * u, h * 0.82]]); g.fill()
  g.save(); g.translate(sx, sy); g.rotate(-0.05); g.scale(u, u)
  g.fillStyle = '#1b2431'; g.beginPath(); g.roundRect(-128, -78, 256, 154, 9); g.fill(); g.strokeStyle = 'rgba(150,175,205,.4)'; g.lineWidth = 1.4; g.stroke()
  g.fillStyle = linear(g, 0, -64, 0, 62, ['#10393c', '#0a2127']); g.beginPath(); g.roundRect(-114, -64, 228, 126, 4); g.fill()
  g.fillStyle = 'rgba(127,240,224,.34)'; g.font = '600 13px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'left'; g.fillText('Still creating...', -96, -34); g.fillText('Still creating...', -96, -14)
  const say = 'Apply complete!'; const n = Math.floor(t * 18)
  g.fillStyle = '#a4fff0'; g.font = '700 17px ui-monospace, Menlo, Consolas, monospace'; g.fillText(say.slice(0, n), -96, 18); if (t % 1.1 < 0.6) g.fillRect(-96, 30, 10, 15)
  g.strokeStyle = '#04191b'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(114, -50); g.lineTo(84, -30); g.lineTo(92, -8); g.lineTo(62, 12); g.lineTo(66, 28); g.stroke(); g.strokeStyle = 'rgba(127,240,224,.5)'; g.lineWidth = 0.7; g.stroke()
  g.restore()
  // Nib's light comes in from the left and brings the colour with it
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, w * 0.36, h * 0.42, 380 * u, '#e8a23d', 0.3 * warm); g.restore()
  // Blanket, in soft folds that fall over the edge of the cot
  const top = [[-10, 0.735], [0.12, 0.69], [0.27, 0.725], [0.43, 0.712], [0.58, 0.7], [0.72, 0.728], [0.86, 0.765], [1.02, 0.79]]
  const fold = () => { g.beginPath(); g.moveTo(-10, h * 0.735); for (let i = 1; i < top.length - 1; i++) g.quadraticCurveTo(w * top[i][0], h * top[i][1], w * (top[i][0] + top[i + 1][0]) / 2, h * (top[i][1] + top[i + 1][1]) / 2); g.lineTo(w * 1.02, h * 0.79) }
  fold(); g.lineTo(w * 1.02, h); g.lineTo(-10, h); g.closePath(); g.fillStyle = linear(g, 0, h * 0.68, 0, h * 0.92, [mix('#2c1c26', '#6d352c', warm), '#160d14']); g.fill()
  fold(); g.strokeStyle = mix('#5b8f97', '#d79a68', warm * 0.8); g.lineWidth = 1.6 * u; g.stroke()
  for (const [x, y, d, q] of [[0.07, 0.72, 0.05, 1], [0.2, 0.725, -0.04, 0.7], [0.34, 0.75, 0.05, 1], [0.6, 0.745, 0.06, 1], [0.69, 0.74, -0.03, 0.6], [0.82, 0.775, 0.05, 0.9]]) { const c = linear(g, w * (x - 0.02), 0, w * (x + 0.035), 0, ['rgba(5,3,7,0)', `rgba(5,3,7,${0.5 * q})`, 'rgba(230,160,120,.05)', 'rgba(5,3,7,0)']); g.fillStyle = c; g.beginPath(); g.moveTo(w * (x - 0.02), h * y); g.quadraticCurveTo(w * (x + d), h * 0.86, w * (x + d * 0.3 - 0.02), h); g.lineTo(w * (x + d * 0.3 + 0.045), h); g.quadraticCurveTo(w * (x + d + 0.05), h * 0.86, w * (x + 0.025), h * y); g.fill() }

  g.save(); g.translate(w * 0.47, h * 0.675); g.scale(1.75 * u, 1.75 * u); g.rotate(0.035); g.lineJoin = g.lineCap = 'round'
  g.fillStyle = 'rgba(4,3,7,.5)'; g.beginPath(); g.ellipse(6, 19, 110, 6.5, 0.02, 0, TAU); g.fill()
  const tone = f => mix(mix('#241a22', '#3a2a30', f), mix('#7c4f3d', '#c2906f', f), 0.25 + 0.75 * warm)
  const rim = `rgba(140,240,226,${0.75 - 0.35 * warm})`
  // Fingers from the far one to the near one. Each lifts in its turn, as if remembering how.
  const finger = (i, x, y, l, th) => {
    const lift = m * Math.max(0, Math.sin(t * 2.3 - i * 0.7)) * 0.34
    let a = -0.02 - lift; const pts = [[x - 10, y + 1, th * 1.1], [x, y, th]]
    for (const [len, bend, r] of [[l, 0.5 - lift * 0.5, 0.94], [l * 0.66, 0.42, 0.82], [l * 0.42, 0, 0.62]]) { x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y, th * r]); a += bend }
    limb(g, pts, linear(g, 0, y - 22, 0, y + 6, [tone(0.55 + i * 0.14), tone(0.05 + i * 0.1)]), rim)
    const [ex, ey] = pts.at(-1); const [px, py] = pts.at(-2); g.save(); g.translate(ex, ey); g.rotate(Math.atan2(ey - py, ex - px)); g.fillStyle = mix('#5b4a50', '#e6c0a4', 0.2 + 0.7 * warm); g.beginPath(); g.ellipse(0.4, -th * 0.34, 2.7, 1.2, 0.1, 0, TAU); g.fill(); g.restore()
  }
  finger(0, 25, -9, 18, 4.3)
  finger(1, 29, -6.5, 22, 4.7)
  finger(2, 29, -2.5, 21.5, 4.9)
  // Back of the hand: wrist, knuckles, tendons
  g.beginPath(); g.moveTo(-34, -8); g.bezierCurveTo(-18, -12, -4, -17.5, 14, -17.5); g.bezierCurveTo(25, -17.5, 34, -13, 36, -6); g.bezierCurveTo(37, 3, 31, 10, 20, 12.5); g.bezierCurveTo(4, 15.5, -14, 12, -34, 10); g.closePath()
  g.fillStyle = linear(g, 0, -18, 0, 14, [tone(0.95), tone(0.55), tone(0.05)]); g.fill(); g.strokeStyle = '#1a0f12'; g.lineWidth = 0.9; g.stroke()
  g.strokeStyle = rim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-30, -8); g.bezierCurveTo(-16, -11.5, -4, -16.6, 14, -16.6); g.bezierCurveTo(24, -16.6, 31, -13, 34.5, -8); g.stroke()
  g.strokeStyle = 'rgba(40,20,18,.28)'; g.lineWidth = 1.3; for (const [y0, y1] of [[-9, -11], [-5, -5.5], [0, 0.5]]) { g.beginPath(); g.moveTo(-8, y0); g.quadraticCurveTo(10, y0 - 2, 25, y1); g.stroke() }
  finger(3, 25, 3.5, 17, 4.5)
  const o = m * 2.5 * Math.max(0, Math.sin(t * 2.3 - 3)); limb(g, [[-22, 1, 5], [2, 10, 6.6], [21, 14.5 - o * 0.5, 5], [33, 14.5 - o, 3.6]], linear(g, 0, 2, 0, 20, [tone(0.9), tone(0.1)]), 'rgba(255,214,170,.18)')
  // Linen sleeve, in from beyond the frame, and its cuff
  const cloth = f => mix(mix('#1b2230', '#4a566c', f), mix('#4d5262', '#d3d6da', f), 0.2 + 0.8 * warm)
  g.beginPath(); g.moveTo(-460, -20); g.bezierCurveTo(-300, -52, -140, -40, -36, -19); g.quadraticCurveTo(-28, 0, -36, 18); g.bezierCurveTo(-130, 31, -290, 36, -460, 44); g.closePath(); g.fillStyle = linear(g, 0, -42, 0, 34, [cloth(0.95), cloth(0.55), cloth(0.02)]); g.fill(); g.strokeStyle = '#0f131d'; g.lineWidth = 1.2; g.stroke()
  g.strokeStyle = rim; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-460, -19); g.bezierCurveTo(-300, -51, -140, -39, -40, -18.4); g.stroke()
  for (const [x, d, q] of [[-62, 7, 1], [-84, -9, 0.7], [-118, 12, 1], [-146, -8, 0.6], [-186, 13, 0.9], [-228, -10, 0.7]]) { g.fillStyle = `rgba(16,20,34,${0.3 * q})`; g.beginPath(); g.moveTo(x, -30); g.quadraticCurveTo(x + d, -4, x + d * 0.4, 24); g.quadraticCurveTo(x + d + 9, -2, x, -30); g.fill() }
  g.beginPath(); g.moveTo(-50, -23.5); g.quadraticCurveTo(-41, 0, -50, 21.5); g.lineTo(-33, 18.5); g.quadraticCurveTo(-25, 0, -33, -19.5); g.closePath(); g.fillStyle = linear(g, 0, -23, 0, 21, [cloth(1), cloth(0.7), cloth(0.1)]); g.fill(); g.strokeStyle = '#0f131d'; g.lineWidth = 1.1; g.stroke(); g.fillStyle = mix('#39404e', '#8a7f6e', warm); dot(g, -40, 9, 1.9)
  g.restore()
  g.fillStyle = radial(g, w * 0.55, h * 0.52, w * 0.62, [[0, 'rgba(3,4,8,0)'], [0.55, 'rgba(3,4,8,.1)'], [1, 'rgba(3,4,8,.85)']]); g.fillRect(0, 0, w, h)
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
const CODE = ['resource "reach_bridge" "mill" {', '  site   = "mill-race"', '  length = 9', '}']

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
    { caption: 'Eleven years later, something finished.', dur: 5.4, draw: waking },
  ] },
  // The old telescope on the watch ledge.
  scope: { id: 'scope', shots: [
    { who: 'nib', caption: 'Every one of those was lit. I still count them. Habit.', dur: 4.6, draw(g, w, h, t, k) { throughScope(g, w, h, t, k, 7) } },
    { who: 'nib', caption: 'None. Still none.', dur: 3.8, draw(g, w, h, t, k) { throughScope(g, w, h, t, k, 4) } },
  ] },
  // After chapter 1: the same ridge as in the opening. One lamp burns, the nearest; the others stay dark.
  'lone-lamp': { id: 'lone-lamp', firm: true, mood: { density: 0.08, bright: 0.15 }, shots: [{ dur: 7, draw(g, w, h, t, k) {
    g.save(); const z = 2.3 - 1.3 * smooth(k * 1.12); const P = lampPoints(w, h).at(-1); g.translate(P.x * (1 - z), P.y * (1 - z)); g.scale(z, z)
    terraces(g, w, h, t, i => (i === 12 ? 1 : 0)); twoUnder(g, w, h, P, t)
    for (let i = 0; i < 6; i++) { const x = ((i * 290 + t * (9 + i * 3)) % (w + 600)) - 300; g.save(); g.translate(x, h * (0.66 + (i % 3) * 0.05)); g.scale(1, 0.11); glow(g, 0, 0, 300, '#8b9cb4', 0.13); g.restore() }
    g.restore()
  } }] },
}
export { INK, at as riseAt, lampPoints, land, night, ridge, ridge2, terraces, throughScope, twoUnder }
