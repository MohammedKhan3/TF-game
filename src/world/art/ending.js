// The last scenes: the Reach lit again in the order it depends on, a town at three in the morning, two epilogues, a step at dawn, the
// credits, and one more look through the telescope. Everything is drawn; nothing explains itself.
import { TAU, alpha, clamp, dot, fractal, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { lampPoints, night, terraces } from '../../content/cinematics.js'
import { drawPerson } from './people.js'
import { reach } from './reach.js'

const SERIF = '"Iowan Old Style", Palatino, Georgia, serif'
const MONO = 'ui-monospace, Menlo, Consolas, monospace'
const hills = fractal('ending', { base: 5, octaves: 5 })
const far = fractal('ending-far', { base: 7, octaves: 4, ridged: true })
const land = (g, w, h, y, amp, c, o = 0, fn = hills) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 5) g.lineTo(x, y - fn((x / 1700 + o) % 1) * amp); g.lineTo(w, h); g.closePath(); g.fill() }
const light = (g, f) => { g.save(); g.globalCompositeOperation = 'lighter'; f(); g.restore() }
/** The Caretaker, small, from the side. */
function keeper(g, x, y, s, { coat = '#d9943a', sit = false, t = 0, walk = false } = {}) {
  g.save(); g.translate(x, y); g.scale(s, s); const q = walk ? Math.sin(t * 7) * 3 : 0
  g.fillStyle = '#15110f'; if (sit) { g.fillRect(0, -10, 11, 4); g.fillRect(8, -10, 4, 11) } else { g.fillRect(-4.6 + q, -9, 3.8, 9); g.fillRect(1 - q, -9, 3.8, 9) }
  g.fillStyle = linear(g, -9, 0, 9, 0, [shade(coat, -0.45), coat, shade(coat, 0.2)]); g.beginPath(); g.moveTo(-8.6, -7); g.quadraticCurveTo(-9, -24, -3.6, -29); g.quadraticCurveTo(0, -31, 3.6, -29); g.quadraticCurveTo(9, -23, 8.6, -7); g.closePath(); g.fill()
  g.beginPath(); g.ellipse(0.4, -34, 6.8, 7.4, 0, 0, TAU); g.fill(); g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(2.6, -33.4, 4.2, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; dot(g, 2, -34, 0.9); dot(g, 4.8, -34, 0.9); g.restore()
}
function nib(g, x, y, s, t, a = 0.6) {
  const yy = y + Math.sin(t * 1.5) * 2 * s; light(g, () => glow(g, x, yy, 42 * s, '#ffb95a', a)); g.save(); g.translate(x, yy); g.scale(s, s); g.strokeStyle = '#7c4420'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -7.6, 5, Math.PI, 0); g.stroke(); g.fillStyle = linear(g, -8, 0, 8, 0, ['#e79a52', '#b5672f', '#6a3818']); g.beginPath(); g.ellipse(0, 0, 8.4, 7.8, 0, 0, TAU); g.fill(); g.fillStyle = '#fff0c4'; dot(g, 1.6, 0, 3.4); g.fillStyle = '#2a1608'; dot(g, 2.4, 0, 1.4); g.restore()
}
const lantern = (g, x, y, s, on, c = '#ffcf7a') => { if (on > 0.02) light(g, () => { glow(g, x, y, 46 * s, c, 0.75 * on); glow(g, x, y, 9 * s, '#fff2cf', on) }); g.fillStyle = mix('#2a3448', '#ffe9b0', on); dot(g, x, y, 3 * s) }

// ---------------------------------------------------------------- the last apply, seen from the high road
const tween = (k, ...stops) => { // [at, value], eased between
  for (let i = 1; i < stops.length; i++) if (k <= stops[i][0]) { const [a, v] = stops[i - 1]; const [b, z] = stops[i]; return v + (z - v) * smooth((k - a) / (b - a)) }
  return stops.at(-1)[1]
}
/** One long look: the wall and its lake; the light that runs along the main and wakes each place in turn; all of it at once; the lamps. */
const wall = { caption: 'First the wall, at the height it needed to be.', dur: 8.5, join: true, draw(g, w, h, t, k) { reach(g, w, h, t, { x: tween(k, [0, 235], [0.7, 250], [1, 300]), z: tween(k, [0, 1.42], [1, 1.12]), base: 0.76, wall: smooth(k * 1.75), lake: tween(k, [0.34, 0], [0.9, 1]), front: 0 }) } }
const run = { caption: 'Then everything that had been waiting on it.', dur: 15, join: true, draw(g, w, h, t, k) { const front = 330 + smooth(k * 1.04) * 3560; reach(g, w, h, t + 8.5, { x: tween(k, [0, 300], [0.1, 420], [0.18, 760], [0.92, 3440], [1, 3380]), z: tween(k, [0, 1.12], [0.2, 0.92], [0.86, 0.86], [1, 0.72]), base: tween(k, [0, 0.76], [0.2, 0.7], [1, 0.7]), wall: 1, lake: 1, front, dawn: k * 0.12 }) } }
const all = (caption, dur, t0, from, to, who, join = true) => ({ caption, who, dur, join, draw(g, w, h, t, k) { const q = clamp((t0 + t) / 5, 0, 1); const s = Math.max(1, (w / h) / (16 / 9)); reach(g, w, h, t0 + t + 23.5, { x: 3380 + (2075 - 3380) * smooth(q), z: 0.72 + (0.262 * s - 0.72) * smooth(q), base: 0.7 - 0.1 * smooth(q), wall: 1, lake: 1, front: 9999, lamps: from + (to - from) * k, dawn: 0.12 + 0.3 * clamp((t0 + t) / 16, 0, 1) }) } })
/** The bridge that no record had: plank after plank, out into the fog. */
const fogShot = { caption: 'And one bridge went where no record said to go.', dur: 10, draw(g, w, h, t, k) {
  const n = 16; const f = clamp((k - 0.1) * 1.35, 0, 1) * n; const X0 = 3696; const S = 37
  const over = q => {
    for (let i = 0; i < n; i++) { const e = clamp(f - i, 0, 1); if (e <= 0) continue; const x = X0 + i * S; const y = -5 - Math.sin((i + 0.5) / n * Math.PI) * 26; const s = smooth(e * 1.5 - 0.5); const up = (1 - smooth(e * 1.6)) * 60; q.globalAlpha = Math.min(1, e * 2) * (1 - i / n * 0.35)
      q.fillStyle = mix('#4fe3d0', '#d0a868', s); q.fillRect(x, y - up, S - 2, 8); q.fillStyle = mix('#2a8f86', '#6b4a2e', s); q.fillRect(x, y + 8 - up, S - 2, 4)
      if (i % 2 === 0) { q.fillRect(x + 4, y - 30 - up, 3.4, 30); q.strokeStyle = mix('#2a8f86', '#a5825a', s); q.lineWidth = 2.4; const y1 = -5 - Math.sin((i + 2.5) / n * Math.PI) * 26; if (f > i + 2) { q.beginPath(); q.moveTo(x + 5, y - 28); q.quadraticCurveTo(x + S, (y + y1) / 2 - 20, x + S * 2 + 5, y1 - 28); q.stroke() } }
      if (e < 1) light(q, () => glow(q, x + S / 2, y - up, 80, '#4fe3d0', 1 - e * 0.5)); if (i % 4 === 0) { q.globalAlpha = 1; light(q, () => { glow(q, x + 6, y - 34, 40, '#ffcf7a', s); glow(q, x + 6, y - 34, 6, '#ffffff', s) }) } }
    q.globalAlpha = 1; keeper(q, 3672, -5, 1.15); nib(q, 3642, -52, 1.1, t)
  }
  reach(g, w, h, t + 40, { x: 3950 + k * 60, z: 1.3 + k * 0.08, base: 0.68, wall: 1, lake: 1, front: 9999, dawn: 0.3 + k * 0.2, beacon: 0.6 + 0.4 * k, town: smooth((k - 0.55) * 2.4), over })
} }
export const FINALE = { firm: false, mood: { density: 0.3, bright: 0.75, tempo: 58 }, shots: [wall, run, all('The far lamps lit back.', 7, 0, -0.35, 0.4), all('Three. Four. Seven... no. Nine. Hold still!', 3.8, 7, 0.4, 0.78, 'nib'), all("I've lost count.", 2.8, 10.8, 0.78, 1.02, 'nib'), all("I've lost count!", 3.6, 13.6, 1.02, 1.1, 'nib', false), fogShot] }

/** Thirty-seven doors, each with a lamp by it. o: {dawn, notice, hands} */
function square(g, w, h, t, k, o = {}) {
  const u = h / 540; const d = o.dawn ?? 0
  g.fillStyle = linear(g, 0, 0, 0, h, [mix('#0a1226', '#5a86a8', d), mix('#1f3558', '#c8c0b4', d), mix('#5b5a78', '#f6cf96', d)]); g.fillRect(0, 0, w, h); if (d < 0.6) { const r = rng('sq'); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = r() * 0.7 * (1 - d); dot(g, r() * w, r() ** 1.6 * h * 0.4, r() + 0.3) } g.globalAlpha = 1 }
  land(g, w, h, h * 0.46, h * 0.18, mix('#1b2946', '#8296a4', d), 0.2, far)
  const r = rng('small-hours'); const rows = [[h * 0.5, 13, 0.7], [h * 0.64, 12, 0.86], [h * 0.8, 12, 1.06]]; const COL = ['#5b6a8e', '#7a5a62', '#4d6f72', '#8a7452', '#5a5480']
  for (const [y, n, s] of rows) for (let i = 0; i < n; i++) { const W = w / n; const x = i * W; const H = r.range(66, 96) * s * u; const c = mix(r.pick(COL), mix('#0c1526', '#e9d3b0', d * 0.5), 0.36); g.fillStyle = linear(g, x, 0, x + W, 0, [shade(c, 0.12), c, shade(c, -0.3)]); g.fillRect(x + 1, y - H, W - 3, H + 30 * u); g.fillStyle = shade(c, -0.42); poly(g, [[x - 3, y - H], [x + W / 2, y - H - r.range(20, 34) * s * u], [x + W + 1, y - H]]); g.fill()
    g.fillStyle = mix('#ffd98a', '#ffe9c4', d); for (const [a, b] of [[0.18, 0.2], [0.62, 0.2], [0.64, 0.54]]) g.fillRect(x + W * a, y - H + H * b, 12 * s * u, 14 * s * u); g.fillStyle = '#2a1a12'; g.fillRect(x + W * 0.24, y - 32 * s * u, 14 * s * u, 32 * s * u); lantern(g, x + W * 0.24 + 23 * s * u, y - 36 * s * u, s * u, 1 - d * 0.45) }
  g.fillStyle = linear(g, 0, h * 0.8, 0, h, [mix('#33415f', '#b09c82', d), mix('#0c1322', '#5c5148', d)]); g.fillRect(0, h * 0.8, w, h * 0.2); g.fillStyle = alpha('#ffe2a0', 0.4); g.fillRect(0, h * 0.8, w, 1.5 * u)
  if (o.notice) { const x = w * 0.5; const y = h * 0.86; g.fillStyle = '#4a3427'; g.fillRect(x - 62 * u, y - 168 * u, 8 * u, 170 * u); g.fillRect(x + 54 * u, y - 168 * u, 8 * u, 170 * u); g.fillStyle = '#8a6448'; g.fillRect(x - 76 * u, y - 176 * u, 152 * u, 104 * u); g.fillStyle = '#5b4030'; poly(g, [[x - 88 * u, y - 176 * u], [x, y - 206 * u], [x + 88 * u, y - 176 * u]]); g.fill(); g.fillStyle = '#fbf3de'; g.fillRect(x - 56 * u, y - 166 * u, 112 * u, 84 * u); g.fillStyle = '#2f3b30'; g.font = `600 ${8 * u}px ${MONO}`; g.textAlign = 'left'; o.notice.forEach((l, i) => { g.fillStyle = l.startsWith('~') ? '#a8432f' : '#3a3026'; g.fillText(l, x - 50 * u, y - (151 - i * 13) * u) }) }
}
const crowd = (g, w, h, t, list, y = 0.872, s = 1.6) => { const u = h / 540; for (const [who, x, f = 1, talk = 0] of list) { g.save(); g.translate(w * x, h * y); g.scale(s * u, s * u); drawPerson(g, who, 0, 0, { t: t + x * 9, face: f, talk }); g.restore() } }
const hands = (g, w, h, t, k) => { const u = h / 540; const r = rng('hands'); const list = Array.from({ length: 37 }, (_, i) => ({ x: (i % 19 + 0.5 + (i > 18 ? 0.5 : 0)) / 19.4, y: i > 18 ? 0.875 : 0.83, i, s: r.range(0.9, 1.15), d: r() })); for (const p of list) { const X = p.x * w; const Y = p.y * h; const up = smooth((k - 0.1 - p.d * 0.35) * 5); const c = ['#4a5a78', '#6d3a2a', '#2f5a49', '#6a5a34', '#3a4468', '#8a4a5e'][p.i % 6]; g.fillStyle = shade(c, -0.25); g.beginPath(); g.ellipse(X, Y + 20 * u, 17 * u * p.s, 34 * u * p.s, 0, Math.PI, 0); g.fill(); g.fillStyle = ['#c98d68', '#7a4a35', '#e2c3ae', '#5f3a2a'][p.i % 4]; dot(g, X, Y - 22 * u * p.s, 8.4 * u * p.s); g.strokeStyle = shade(c, -0.1); g.lineWidth = 6.4 * u; g.lineCap = 'round'; const hx = X + 14 * u; const hy = Y - (2 + 48 * up) * u; line(g, X + 11 * u, Y + 4 * u, hx, hy); g.fillStyle = ['#c98d68', '#7a4a35', '#e2c3ae', '#5f3a2a'][p.i % 4]; dot(g, hx, hy - 3 * u, 4.4 * u) } }
export const THREE = { firm: false, mood: { density: 0.24, bright: 0.8, tempo: 54 }, shots: [{ caption: 'It was three in the morning. Everybody was up.', dur: 7, draw(g, w, h, t, k) {
  square(g, w, h, t, k); crowd(g, w, h, t, [['idony', 0.3], ['tamsin', 0.4, -1], ['wenna', 0.47], ['joss', 0.56, -1], ['child', 0.62, -1]], 0.868, 1.25)
  const a = 1 - smooth(k * 1.6); g.fillStyle = alpha('#6f8dba', 0.96 * a); g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; g.save(); g.translate(w * ((i * 0.19) % 1) + s * k * 340, h * (0.3 + (i * 0.11) % 0.6)); g.scale(1, 0.32); glow(g, 0, 0, 340, '#a9c0e2', 0.5 * (1 - k * 0.8)); g.restore() }
} }] }

/**
 * The other end of the beam: the room where the first line was read. A cot with its blanket thrown back, a bare hook, the calendar still
 * at 72. The light comes in at the window and crosses the floor to the pillow. No words, and no music: somebody was looking after this.
 */
function room(g, w, h, t, k) {
  const u = h / 540; const q = smooth((k - 0.16) * 1.75); const warm = smooth((k - 0.2) * 2.2)
  g.fillStyle = linear(g, 0, 0, 0, h, [mix('#080b13', '#2a1e1a', warm), mix('#0e1420', '#3a2a20', warm)]); g.fillRect(0, 0, w, h)
  for (let x = 0, i = 0; x < w; x += 46 * u, i++) { g.fillStyle = `rgba(190,190,205,${0.014 + (i * 7 % 5) * 0.007})`; g.fillRect(x, 0, 44 * u, h) }
  const [X, Y, W, H] = [w * 0.6, h * 0.13, 190 * u, 176 * u]; const [sx, sy] = [X + W * 0.62, Y + H * 0.6]
  g.fillStyle = linear(g, 0, Y, 0, Y + H, ['#141f38', '#33415f', '#5b5a78']); g.fillRect(X, Y, W, H); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = '#fff'; for (const [a, b] of [[0.12, 0.14], [0.36, 0.3], [0.8, 0.12], [0.9, 0.36], [0.24, 0.46]]) { g.globalAlpha = 0.7; dot(g, X + W * a, Y + H * b, 1.1 * u) } g.globalAlpha = 1
  g.fillStyle = '#141d33'; g.beginPath(); g.moveTo(X, Y + H); for (let i = 0; i <= 20; i++) g.lineTo(X + W * i / 20, Y + H * 0.74 - far((i / 60 + 0.2) % 1) * H * 0.26); g.lineTo(X + W, Y + H); g.fill(); g.restore()
  // Floor and cot
  g.fillStyle = linear(g, 0, h * 0.76, 0, h, [mix('#141823', '#4a3324', warm * 0.8), '#080a10']); g.fillRect(0, h * 0.76, w, h * 0.24); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, h * 0.755, w, 4 * u)
  const [cx, cy] = [w * 0.13, h * 0.66]; const L = 330 * u; g.fillStyle = '#15100e'; for (const a of [0.03, 0.94]) g.fillRect(cx + L * a, cy, 10 * u, 92 * u); g.fillStyle = mix('#1b1518', '#5a3d2a', warm); g.fillRect(cx - 6 * u, cy + 26 * u, L + 12 * u, 12 * u); g.fillRect(cx - 8 * u, cy - 44 * u, 10 * u, 130 * u)
  g.fillStyle = mix('#3a4254', '#e6dcc8', warm); rr(g, cx, cy, L, 28 * u, 9 * u); g.fill(); g.fillStyle = mix('#566076', '#fff6e2', warm); g.beginPath(); g.ellipse(cx + 48 * u, cy - 7 * u, 44 * u, 17 * u, -0.06, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,20,40,.22)'; g.beginPath(); g.ellipse(cx + 52 * u, cy - 11 * u, 21 * u, 7 * u, -0.06, 0, TAU); g.fill() // where a head was
  g.fillStyle = linear(g, 0, cy - 20 * u, 0, cy + 62 * u, [mix('#33202b', '#a4523f', warm), mix('#1a1018', '#5b2c28', warm)]); g.beginPath(); g.moveTo(cx + L * 0.44, cy + 4 * u); g.bezierCurveTo(cx + L * 0.5, cy - 34 * u, cx + L * 0.62, cy - 20 * u, cx + L * 0.72, cy - 12 * u); g.quadraticCurveTo(cx + L * 0.9, cy - 14 * u, cx + L + 5 * u, cy); g.lineTo(cx + L + 7 * u, cy + 56 * u); g.quadraticCurveTo(cx + L * 0.8, cy + 70 * u, cx + L * 0.62, cy + 58 * u); g.quadraticCurveTo(cx + L * 0.5, cy + 40 * u, cx + L * 0.44, cy + 4 * u); g.fill()
  g.strokeStyle = 'rgba(10,5,10,.35)'; g.lineWidth = 2 * u; for (const a of [0.58, 0.72, 0.86]) { g.beginPath(); g.moveTo(cx + L * a, cy - 10 * u); g.quadraticCurveTo(cx + L * (a + 0.03), cy + 24 * u, cx + L * (a - 0.02), cy + 56 * u); g.stroke() }
  // A hook with nothing on it, and the year nobody turned
  const wall = c => mix(shade(c, -0.7), c, 0.25 + 0.75 * warm); g.fillStyle = wall('#5b4030'); g.fillRect(w * 0.41, h * 0.3, 60 * u, 9 * u); g.strokeStyle = wall('#c9954e'); g.lineWidth = 3.4 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.41 + 30 * u, h * 0.3 + 9 * u); g.quadraticCurveTo(w * 0.41 + 30 * u, h * 0.3 + 26 * u, w * 0.41 + 41 * u, h * 0.3 + 18 * u); g.stroke()
  g.fillStyle = wall('#fbf3de'); g.fillRect(w * 0.5, h * 0.27, 44 * u, 50 * u); g.fillStyle = wall('#b5533c'); g.fillRect(w * 0.5, h * 0.27, 44 * u, 12 * u); g.fillStyle = wall('#3a3026'); g.font = `700 ${20 * u}px ${SERIF}`; g.textAlign = 'center'; g.fillText('72', w * 0.5 + 22 * u, h * 0.27 + 38 * u)
  // The light: a spark on the hills, then a warm window that walks over the boards to the pillow
  const lx = w * 0.58 + (cx + 74 * u - w * 0.58) * q; const ly = h * 0.86 + (cy - 6 * u - h * 0.86) * smooth((q - 0.45) * 1.9); const s = (1 - 0.35 * q) * u; const on = smooth(k * 7)
  light(g, () => {
    glow(g, sx, sy, (16 + 130 * warm) * u, '#ffcf7a', on); glow(g, sx, sy, 8 * u, '#fff6dc', on)
    g.fillStyle = linear(g, sx, sy, lx, ly, [alpha('#ffe2a0', 0.4 * warm), alpha('#ffcf7a', 0.07 * warm)]); poly(g, [[X + 8 * u, Y + 8 * u], [X + W - 8 * u, Y + H - 8 * u], [lx + 96 * s, ly + 30 * s], [lx - 96 * s, ly - 26 * s]]); g.fill()
    for (const [a, b] of [[-1, -1], [0.06, -1], [-1, 0.08], [0.06, 0.08]]) { g.fillStyle = alpha('#ffcf7a', 0.42 * warm); poly(g, [[lx + a * 92 * s + b * 20 * s, ly + b * 40 * s], [lx + (a + 0.92) * 92 * s + b * 20 * s, ly + b * 40 * s], [lx + (a + 0.92) * 92 * s + (b + 0.9) * 20 * s, ly + (b + 0.9) * 40 * s], [lx + a * 92 * s + (b + 0.9) * 20 * s, ly + (b + 0.9) * 40 * s]]); g.fill() }
    glow(g, lx, ly, 260 * u, '#ffb95a', 0.34 * warm); const r = rng('motes'); for (let i = 0; i < 26; i++) { const a = r(); glow(g, sx + (lx - sx) * a + Math.sin(t * 0.5 + i) * 24 * u, sy + (ly - sy) * a + Math.cos(t * 0.4 + i * 2) * 20 * u, 3.4 * u, '#ffe9b0', 0.7 * warm) }
  })
  g.strokeStyle = mix('#05070c', '#2c1c14', warm); g.lineWidth = 10 * u; g.strokeRect(X, Y, W, H); g.lineWidth = 5 * u; line(g, X + W / 2, Y, X + W / 2, Y + H); line(g, X, Y + H * 0.46, X + W, Y + H * 0.46)
  g.fillStyle = radial(g, w * 0.46, h * 0.5, w * 0.66, [[0, 'rgba(3,4,8,0)'], [0.55, 'rgba(3,4,8,.08)'], [1, 'rgba(3,4,8,.8)']]); g.fillRect(0, 0, w, h)
}
export const WINDOW = { firm: true, shots: [{ dur: 6.4, draw: room }] }

// ---------------------------------------------------------------- epilogues
/** The town's lines of the player's own page, as their own plan had them: written in, or looked up. Nothing here is made up. */
function posted(game) {
  const t = game?.stats?.town ?? { type: 'reach_settlement', name: 'town', households: 37 }; const name = `  .${t.name}`.slice(0, 21); const n = `  households = ${t.households}`
  if (game?.stats?.ending !== 'import') return ['data', `  ${t.type}`, name, '', n, '  read, not written']
  return [t.type, name, t.adopted ? '  will be imported' : '  in the book', '', n, t.change ? '~ 1 to change' : '  0 to change']
}
const pinned = (caption, who, dur, talk, dawn) => ({ caption, who, dur, draw(g, w, h, t, k, game) { square(g, w, h, t, k, { notice: posted(game), dawn }); crowd(g, w, h, t, [['ottoline', 0.37, 1, talk], ['rusk', 0.27], ['tamsin', 0.21], ['idony', 0.65, -1], ['wenna', 0.73, -1], ['joss', 0.79, -1]]) } })
const vote = (caption, dawn) => ({ caption, who: 'idony', dur: 6, draw(g, w, h, t, k) { square(g, w, h, t, k, { notice: ['A motion.', '', '  For:', '  37', '  Against:', '  0'], dawn }); hands(g, w, h, t, k); crowd(g, w, h, t, [['idony', 0.385, 1, 1]], 0.835, 1.6) } })
function desk(g, w, h, t) { const u = h / 540; g.fillStyle = linear(g, 0, 0, 0, h, ['#131b30', '#33415f', '#5b5a78']); g.fillRect(0, 0, w, h); light(g, () => glow(g, w * 0.58, h * 0.5, 330 * u, '#ffcf7a', 0.5)); for (let i = 0; i < 9; i++) { g.fillStyle = '#1a2440'; g.fillRect(w * 0.06 + i * w * 0.105, h * 0.12, w * 0.095, h * 0.5); g.fillStyle = '#0f1729'; for (let q = 0; q < 4; q++) g.fillRect(w * 0.065 + i * w * 0.105, h * (0.14 + q * 0.12), w * 0.085, h * 0.1) } g.fillStyle = linear(g, 0, h * 0.7, 0, h, ['#a87a52', '#4a3020']); g.fillRect(0, h * 0.72, w, h * 0.28); g.fillStyle = '#e9c08c'; g.fillRect(0, h * 0.72, w, 2 * u); void t }
const amended = (caption, dur) => ({ caption, who: 'thole', dur, draw(g, w, h, t, k) { const u = h / 540; desk(g, w, h, t); crowd(g, w, h, t, [['thole', 0.36, 1, 1]], 0.86, 3.2); g.save(); g.translate(w * 0.6, h * 0.755); g.rotate(-0.05); g.fillStyle = '#fbf3de'; poly(g, [[-120 * u, 0], [100 * u, 0], [126 * u, 52 * u], [-140 * u, 52 * u]]); g.fill(); g.fillStyle = '#3a3026'; g.font = `600 ${13 * u}px ${SERIF}`; g.textAlign = 'left'; g.fillText('8,113.  Read by: C. Thole', -104 * u, 21 * u); g.globalAlpha = smooth((k - 0.3) * 4); g.fillText('and:  O. Fenn', -108 * u, 40 * u); g.restore() } })
const bare = (caption, dur) => ({ caption, who: 'thole', dur, draw(g, w, h, t) { const u = h / 540; g.fillStyle = linear(g, 0, 0, 0, h, ['#0b1426', '#182743', '#101c33']); g.fillRect(0, 0, w, h); const C = ['#8f6bd0', '#ffffff', '#ffb04a', '#5fd0c5', '#f2c14e']; const cx = w * 0.64; for (let y = 0; y < 11; y++) for (let x = 0; x < 28; x++) { const px = (x + 0.5) * w / 28; const py = h * 0.12 + y * h * 0.063; if (Math.abs(px - cx) < w * 0.13 && y > 2 && y < 9) continue; const c = C[(x * 3 + y * 7) % 5]; light(g, () => glow(g, px, py, 17 * u, c, 0.3)); g.fillStyle = alpha(c, 0.75 + 0.2 * Math.sin(t + x + y)); rr(g, px - 8 * u, py - 4.6 * u, 16 * u, 9.2 * u, 3 * u); g.fill() } g.strokeStyle = alpha('#6f8dba', 0.3); for (let i = 0; i < 24; i++) line(g, cx - w * 0.115, h * (0.32 + i * 0.0145), cx + w * 0.115, h * (0.32 + i * 0.0145)); g.fillStyle = '#070c17'; g.fillRect(0, h * 0.86, w, h * 0.14); crowd(g, w, h, t, [['thole', 0.44, 1, 1]], 0.87, 3) } })
const watch = (caption, dur, t0, label) => ({ caption, who: 'nib', dur, draw(g, w, h, t, k) { const u = h / 540; square(g, w, h, t, k, { dawn: 0.25 }); g.fillStyle = 'rgba(8,12,24,.34)'; g.fillRect(0, 0, w, h); keeper(g, w * 0.4, h * 0.94, 3.1 * u); g.save(); g.translate(w * 0.47, h * 0.8); g.rotate(-0.08); g.fillStyle = '#1b2431'; rr(g, -10 * u, -64 * u, 190 * u, 96 * u, 7 * u); g.fill(); g.fillStyle = '#0c2a2f'; g.fillRect(0, -54 * u, 170 * u, 76 * u); g.fillStyle = '#8ff0c0'; g.font = `600 ${17 * u}px ${MONO}`; g.textAlign = 'left'; g.fillText('No changes.', 18 * u, -14 * u); g.restore(); nib(g, w * 0.63, h * 0.52, 3.6 * u, t + t0); if (label) { g.save(); g.translate(w * 0.63, h * 0.52 + 48 * u + Math.sin((t + t0) * 1.5) * 7 * u); g.rotate(Math.sin(t) * 0.06); g.strokeStyle = '#d8743a'; g.lineWidth = 2 * u; line(g, 0, -22 * u, 0, -8 * u); g.fillStyle = '#d8743a'; rr(g, -26 * u, -8 * u, 52 * u, 24 * u, 4 * u); g.fill(); g.strokeStyle = alpha('#ffe2c0', 0.5); g.lineWidth = 1; for (let i = -22; i < 24; i += 5) line(g, i * u, -6 * u, i * u, 14 * u); g.fillStyle = '#fff6dc'; g.font = `700 ${14 * u}px ${SERIF}`; g.textAlign = 'center'; g.fillText('NIB', 0, 9 * u); g.restore() } } })
const plateShot = { caption: 'Small Hours, written down, by people who had been to look.', dur: 7, draw(g, w, h, t, k) { const u = h / 540; g.fillStyle = linear(g, 0, 0, w, h, ['#2b1a3f', '#4a3070', '#241436']); g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 62 * u) for (let x = (y / (62 * u)) % 2 * 60 * u - 60 * u; x < w; x += 120 * u) { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; g.strokeRect(x, y, 120 * u, 62 * u) } light(g, () => glow(g, w * 0.5, h * 0.44, 340 * u, '#ffcf7a', 0.4)); const [x, y, W, H] = [w * 0.5 - 200 * u, h * 0.3, 400 * u, 160 * u]; g.fillStyle = linear(g, x, y, x + W, y + H, ['#f3d98e', '#b98f3d', '#e6c878', '#8a6a2c']); rr(g, x, y, W, H, 6 * u); g.fill(); g.strokeStyle = '#5b4316'; g.lineWidth = 2 * u; g.strokeRect(x + 11 * u, y + 11 * u, W - 22 * u, H - 22 * u); g.fillStyle = '#33260c'; g.textAlign = 'center'; g.font = `700 ${36 * u}px ${SERIF}`; g.fillText('SMALL HOURS', x + W / 2, y + 80 * u); g.font = `italic ${20 * u}px ${SERIF}`; g.fillText('thirty-seven households', x + W / 2, y + 112 * u); [[0.06, 0.13], [0.94, 0.13], [0.06, 0.87], [0.94, 0.87]].forEach(([a, b], i) => { const q = smooth((k - 0.08 - i * 0.14) * 7); if (q <= 0) return; g.save(); g.translate(x + W * a, y + H * b); g.rotate((1 - q) * 9); g.scale(2 - q, 2 - q); g.globalAlpha = q; g.fillStyle = '#6b4f1c'; dot(g, 0, 0, 8.4 * u); g.fillStyle = '#f3e3b0'; dot(g, -1 * u, -1 * u, 6 * u); g.strokeStyle = '#4d3a16'; g.lineWidth = 2 * u; line(g, -4.6 * u, 0, 4.6 * u, 0); g.restore() }) } }
const blinkShot = { caption: 'Small Hours stayed off the record, and on the map.', dur: 7.5, draw(g, w, h, t) { const u = h / 540; night(g, w, h, 0.2); land(g, w, h, h * 0.66, h * 0.26, '#1b2946', 0.12, far); for (let i = 0; i < 8; i++) { g.save(); g.translate((w * (i * 0.17) + t * (6 + i)) % (w + 300) - 100, h * (0.66 + (i % 3) * 0.05)); g.scale(1, 0.16); glow(g, 0, 0, 320, '#8ba6cf', 0.3); g.restore() } land(g, w, h, h * 0.96, h * 0.2, '#0a1120', 0.5); const turn = (t % 3) < 1.5; const q = Math.min(1, (t % 1.5) * 4) * Math.min(1, (1.5 - t % 1.5) * 4); for (const [x, y, o, c] of [[0.2, 0.62, turn, '#8fd3a4'], [0.8, 0.5, !turn, '#ffcf7a']]) { g.strokeStyle = '#070b16'; g.lineWidth = 6 * u; line(g, w * x, h * y, w * x, h * (y + 0.3)); lantern(g, w * x, h * y, 3.4 * u, o ? q : 0.12, c) } } }

// ---------------------------------------------------------------- the step at dawn
function step(g, w, h, t, o = {}) {
  const u = h / 540; g.fillStyle = linear(g, 0, 0, 0, h, ['#6f9bbb', '#c9d2cc', '#f9d9a0', '#f4b26a']); g.fillRect(0, 0, w, h); const sx = w * 0.74; const sy = h * (0.5 - (o.k ?? 0) * 0.03); light(g, () => glow(g, sx, sy, 230 * u, '#fff0c4', 0.55)); g.fillStyle = '#fffbe8'; dot(g, sx, sy, 24 * u)
  light(g, () => { for (let i = 0; i < 9; i++) { const a = -2.75 + i * 0.29 + Math.sin(t * 0.05 + i) * 0.03; g.fillStyle = radial(g, sx, sy, 620 * u, [alpha('#fff0c4', 0.13), alpha('#fff0c4', 0)]); poly(g, [[sx, sy], [sx + Math.cos(a - 0.045) * 620 * u, sy + Math.sin(a - 0.045) * 620 * u], [sx + Math.cos(a + 0.045) * 620 * u, sy + Math.sin(a + 0.045) * 620 * u]]); g.fill() } })
  { const r = rng('morning'); for (let i = 0; i < 16; i++) { const x = (r() * 1.3 * w + t * (2 + r() * 2)) % (w * 1.3) - w * 0.15; const y = h * (0.1 + r() * 0.32); g.save(); g.translate(x, y); g.scale(1, 0.1); glow(g, 0, 0, (90 + r() * 190) * u, y > h * 0.26 ? '#ffd9a8' : '#ffeedd', 0.6); g.restore() } }
  g.strokeStyle = 'rgba(50,60,80,.6)'; g.lineWidth = 1.5 * u; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = w * (0.5 + ((i * 0.031 + t * 0.006) % 0.4)); const y = h * (0.2 + (i % 3) * 0.022 + i * 0.006); const f = Math.sin(t * 5 + i * 1.3) * 3 * u; g.beginPath(); g.moveTo(x - 6 * u, y - f); g.quadraticCurveTo(x - 2 * u, y - 2 * u, x, y); g.quadraticCurveTo(x + 2 * u, y - 2 * u, x + 6 * u, y - f); g.stroke() }
  g.fillStyle = linear(g, 0, h * 0.42, 0, h * 0.66, ['#9db4bc', '#d6cbb0']); land(g, w, h, h * 0.66, h * 0.24, g.fillStyle, 0.1, far)
  g.fillStyle = linear(g, 0, h * 0.6, 0, h * 0.72, ['#fbe3b0', '#a9bcb8']); g.fillRect(0, h * 0.605, w, h * 0.2); light(g, () => { for (let i = 0; i < 22; i++) { g.fillStyle = alpha('#fff3cf', 0.3 + 0.3 * Math.sin(t * 1.6 + i * 2)); const q = i / 22; g.fillRect(sx - (14 + q * 70 + Math.sin(i * 5) * 20) * u, h * (0.61 + q * 0.1), (30 + q * 120) * u, 1.6 * u) } })
  land(g, w, h, h * 0.78, h * 0.2, linear(g, 0, h * 0.6, 0, h * 0.86, ['#7f9a86', '#4d6a60']), 0.45); const P = 7; for (let i = 0; i < P; i++) { const x = w * (0.46 + i * 0.085); const y = h * 0.78 - hills((x / 1700 + 0.45) % 1) * h * 0.2; g.strokeStyle = '#31443f'; g.lineWidth = 2 * u; line(g, x, y, x, y - 30 * u); lantern(g, x, y - 32 * u, 0.7 * u, 0.8); if (i) { g.beginPath(); const x1 = w * (0.46 + (i - 1) * 0.085); const y1 = h * 0.78 - hills((x1 / 1700 + 0.45) % 1) * h * 0.2; g.moveTo(x1, y1 - 3); g.quadraticCurveTo((x + x1) / 2, (y + y1) / 2 - 12 * u, x, y - 3); g.stroke() } }
  // The outpost wall, door open, the coat on its hook, the calendar turned
  g.fillStyle = linear(g, 0, 0, w * 0.34, 0, ['#2c2320', '#5b4638']); g.fillRect(0, 0, w * 0.34, h * 0.86); for (let y = 0; y < h * 0.86; y += 30 * u) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w * 0.34, 2 * u) } g.fillStyle = '#3a2c25'; poly(g, [[0, 0], [w * 0.39, 0], [w * 0.36, h * 0.07], [0, h * 0.11]]); g.fill()
  g.fillStyle = linear(g, 0, h * 0.24, 0, h * 0.86, ['#e8b56a', '#8a5a34']); g.fillRect(w * 0.12, h * 0.24, w * 0.135, h * 0.62); g.strokeStyle = '#241a16'; g.lineWidth = 8 * u; g.strokeRect(w * 0.12, h * 0.24, w * 0.135, h * 0.62)
  g.save(); g.translate(w * 0.162, h * 0.4); g.scale(u, u); g.fillStyle = '#4a3324'; g.fillRect(-26, -22, 52, 6); dot(g, 0, -14, 4.6); g.fillStyle = linear(g, -30, 0, 30, 0, ['#8a5220', '#d9943a', '#a8662a']); g.beginPath(); g.moveTo(-6, -10); g.quadraticCurveTo(-24, -4, -29, 18); g.lineTo(-35, 76); g.lineTo(-23, 79); g.lineTo(-19, 32); g.quadraticCurveTo(-23, 84, -25, 118); g.quadraticCurveTo(0, 126, 25, 118); g.quadraticCurveTo(23, 84, 19, 32); g.lineTo(23, 79); g.lineTo(35, 76); g.lineTo(29, 18); g.quadraticCurveTo(24, -4, 6, -10); g.closePath(); g.fill(); g.strokeStyle = 'rgba(70,38,14,.75)'; g.lineWidth = 1.8; line(g, 0, 8, 1, 120); line(g, -19, 32, -21, 60); line(g, 19, 32, 21, 60); g.fillStyle = '#7a4a1e'; g.beginPath(); g.ellipse(0, 2, 13, 11, 0, 0, TAU); g.fill(); g.fillStyle = '#fbf3de'; g.fillRect(-5, -4, 10, 5); g.restore()
  g.fillStyle = '#fbf3de'; g.fillRect(w * 0.274, h * 0.36, 44 * u, 50 * u); g.fillStyle = '#b5533c'; g.fillRect(w * 0.274, h * 0.36, 44 * u, 12 * u); g.fillStyle = '#3a3026'; g.font = `700 ${20 * u}px ${SERIF}`; g.textAlign = 'center'; g.fillText('73', w * 0.274 + 22 * u, h * 0.36 + 38 * u)
  g.fillStyle = linear(g, 0, h * 0.86, 0, h, ['#a89a88', '#5b4f48']); g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#e6d6bc'; g.fillRect(0, h * 0.86, w, 2.4 * u); g.fillStyle = '#8b7d6e'; g.fillRect(w * 0.3, h * 0.78, w * 0.24, h * 0.085); g.fillStyle = '#d8c8ae'; g.fillRect(w * 0.3, h * 0.78, w * 0.24, 3 * u)
  g.fillStyle = 'rgba(40,26,20,.28)'; g.fillRect(w * 0.27, h * 0.864, w * 0.23, 5 * u); for (let i = 0; i < 60; i++) { const x = w * (0.55 + ((i * 0.618) % 1) * 0.46); const a = Math.sin(t * 1.3 + x * 0.02) * 4 * u; g.strokeStyle = i % 3 ? '#3f5648' : '#8c8a54'; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(x, h * 0.864); g.quadraticCurveTo(x, h * 0.845, x + a + ((i * 7) % 9 - 4) * u, h * (0.838 - (i * 0.37 % 1) * 0.045)); g.stroke() }
  keeper(g, w * 0.37, h * 0.814, 2.7 * u, { coat: '#d9cdb8', sit: true }); g.save(); g.translate(w * 0.497, h * 0.86); g.scale(2.35 * u, 2.35 * u); drawPerson(g, 'idony', 0, 0, { t, face: -1, talk: o.idony ?? 0 }); g.restore()
  for (const [x, y] of [[0.402, 0.722], [0.45, 0.728]]) { // one in the lap, one held out
    if (x < 0.41) { g.strokeStyle = '#b8a88e'; g.lineWidth = 9 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.374, h * 0.7); g.quadraticCurveTo(w * 0.384, h * 0.752, w * 0.399, h * 0.744); g.stroke() } else { g.strokeStyle = '#4b5f82'; g.lineWidth = 9 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.488, h * 0.712); g.quadraticCurveTo(w * 0.474, h * 0.755, w * 0.46, h * 0.744); g.stroke(); g.fillStyle = '#7a4a35'; dot(g, w * 0.458, h * 0.743, 4.6 * u) }
    g.fillStyle = linear(g, w * x - 8 * u, 0, w * x + 8 * u, 0, ['#ffffff', '#c4ced2']); rr(g, w * x - 7 * u, h * y, 14 * u, 15 * u, 2.4 * u); g.fill(); g.fillStyle = '#7a4a2a'; g.fillRect(w * x - 5.6 * u, h * y + 0.6 * u, 11.2 * u, 1.8 * u)
    g.lineWidth = 2.6 * u; for (let i = 0; i < 3; i++) { g.strokeStyle = alpha('#ffffff', 0.24); g.beginPath(); for (let q = 0; q <= 9; q++) { const X = w * x + (i - 1) * 4 * u + Math.sin(q * 0.8 - t * 1.7 + i * 2) * (0.6 + q * 0.5) * u; g[q ? 'lineTo' : 'moveTo'](X, h * y - (3 + q * 4) * u) } g.stroke() }
  }
  nib(g, w * 0.325, h * 0.6, 2.3 * u, t, 0.4)
}
const LAST = [
  { caption: 'I only ever wrote you down as "next". You\'ll want a name.', who: 'idony', dur: 6.5, draw(g, w, h, t, k) { step(g, w, h, t, { k, idony: 1 - smooth((k - 0.5) * 4) }) } },
  { caption: "No rush. It isn't a name yet. It's a direction.", who: 'nib', dur: 6.5, draw(g, w, h, t) { step(g, w, h, t + 6.5, { k: 1 }) } },
  { caption: 'main.tf', dur: 6.5, draw(g, w, h, t) { const u = h / 540; g.fillStyle = linear(g, 0, 0, w, h, ['#f3cf94', '#b98a63', '#5b4a4a']); g.fillRect(0, 0, w, h); light(g, () => glow(g, w * 0.86, h * 0.1, 420 * u, '#fff0c4', 0.6)); g.save(); g.translate(w * 0.5, h * 0.47); g.rotate(-0.03); g.fillStyle = 'rgba(40,20,10,.35)'; rr(g, -268 * u, -146 * u, 560 * u, 316 * u, 16 * u); g.fill(); g.fillStyle = '#1b2431'; rr(g, -280 * u, -160 * u, 560 * u, 316 * u, 16 * u); g.fill(); g.fillStyle = linear(g, 0, -140 * u, 0, 140 * u, ['#0e3036', '#0a2127']); g.fillRect(-258 * u, -138 * u, 516 * u, 272 * u); g.strokeStyle = alpha('#cfe', 0.25); g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(170 * u, -138 * u); g.lineTo(205 * u, -96 * u); g.lineTo(200 * u, -60 * u); g.lineTo(258 * u, -22 * u); g.stroke(); g.font = `600 ${18 * u}px ${MONO}`; g.textAlign = 'left'; g.fillStyle = 'rgba(127,240,224,.4)'; g.fillText('1', -238 * u, -96 * u); if (t % 1.1 < 0.6) { g.fillStyle = '#7ff0e0'; g.fillRect(-208 * u, -112 * u, 10 * u, 21 * u) } g.restore() } },
]

// ---------------------------------------------------------------- credits: brass on dark, a record and not an output
const brass = (rows, o = {}) => ({ dur: o.dur ?? 4.2, draw(g, w, h, t, k, game) {
  const u = h / 540; g.fillStyle = '#05070c'; g.fillRect(0, 0, w, h); if (o.ridge) { g.save(); g.globalAlpha = 0.5; terraces(g, w, h, t, () => 1); g.restore(); g.fillStyle = 'rgba(5,7,12,.45)'; g.fillRect(0, 0, w, h) }
  const a = Math.min(1, t * 1.6) * Math.min(1, Math.max(0, (1 - k) * 6)); g.globalAlpha = a; const list = typeof rows === 'function' ? rows(game) : rows; let y = h * 0.47 - list.reduce((n, r) => n + (r[1] ?? 22) * 0.78, 0) * u
  for (const [text, size = 22, mono] of list) { y += size * 1.56 * u; g.font = `${mono ? '600' : '500'} ${size * u}px ${mono ? MONO : SERIF}`; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.8)'; g.fillText(text, w / 2, y + 1.6 * u); g.fillStyle = linear(g, 0, y - size * u, 0, y, ['#f6dfa2', '#c89b45']); g.fillText(text, w / 2, y) }
  if (o.gap) { g.strokeStyle = alpha('#6f8dba', 0.4); g.lineWidth = 1; g.strokeRect(w / 2 - 150 * u, h * 0.66, 300 * u, 46 * u) } g.globalAlpha = 1
} })
/** Things that stand in every world of this save, by the player's own hand. */
export function standing(game) {
  const count = cloud => (cloud?.objects ?? []).filter(o => /^(reach_(bridge|lamp|cistern|stair|lift|tower|weir|scaffold|main|pump|gate)|signal_)/.test(o.type)).length
  return Object.entries(game?.profile?.chapters ?? {}).reduce((n, [id, c]) => n + (id === game.level.id ? 0 : count(c.snapshot?.session?.cloud)), count(game?.session?.cloud.serialize()))
}
const scope = (caption, dur, from) => ({ caption, who: 'nib', dur, draw(g, w, h, t, k) {
  g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h); const R = h * 0.4; const x = w / 2 + Math.sin(t * 0.8) * 3; const y = h * 0.47 + Math.sin(t * 1.1) * 2; g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip(); const P = lampPoints(w, h); const q = from + smooth(k) * 3; const i = Math.floor(q); const f = q - i; const [a, b] = [P[i], P[Math.min(12, i + 1)]]; g.translate(x - (a.x + (b.x - a.x) * f) * 1.9, y - (a.y + (b.y - a.y) * f - 20) * 1.9); g.scale(1.9, 1.9); terraces(g, w, h, t, () => 1); g.restore()
  g.fillStyle = radial(g, x, y, R, [[0, 'rgba(4,6,10,0)'], [0.72, 'rgba(4,6,10,0)'], [1, 'rgba(4,6,10,.92)']]); g.beginPath(); g.arc(x, y, R + 1, 0, TAU); g.fill(); g.strokeStyle = '#6b4a22'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, R + 4, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(243,205,140,.7)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, R + 7, 3.4, 5.2); g.stroke()
} })
const credits = which => [
  brass([['TERRAFORM', 40], ['THE LOST INFRASTRUCTURE', 24], ['The Small Hours', 19]], { ridge: true, dur: 5 }),
  brass([['In the book:', 19], ...['bettany', 'casimir', 'idony', 'ottoline', 'sorrel', 'tamsin'].map(n => [n, 19, true])], { dur: 5 }),
  brass([['Not in the book:', 19], ['One ladder.', 24], ['One lantern.', 24], ...(which === 'data' ? [['One echo.', 24]] : [])], { gap: true }),
  brass(g => [[`Still standing: ${standing(g)}.`, 27], ['Written by: you.', 27]]),
  brass([['For whoever has the pager tonight.', 25]], { dur: 5 }),
  scope('All of them.', 5, 9), scope("...I'll just check again.", 7, 5),
]
const quiet = { density: 0.14, bright: 0.6, tempo: 48 }
export const EPILOGUE = {
  import: { firm: false, mood: quiet, shots: [
    pinned('The page says thirty-seven. I went round and knocked before I believed it.', 'ottoline', 6.5, 1, 0.1), vote("Thirty-seven to nothing. They'd have liked to be asked first. They'd have said yes.", 0.16), amended('Amended. I have read it twice, and so has somebody else.', 6),
    watch('No changes. All of them in the book, and not a door moved.', 5.5, 0, true), watch("I had a look for me. Still not there. Rusk's knitted me a label.", 5.5, 5.5, true), plateShot, ...LAST, ...credits('import')] },
  data: { firm: false, mood: quiet, shots: [
    pinned("I ask after them each evening. They answer. I don't file it.", 'ottoline', 6.5, 1, 0.1), vote("Thirty-seven to nothing. They'll stay off the page. But they'll sign the beacon.", 0.16), bare("There ought to be something we can't correct. I find I can bear it.", 6),
    watch("No changes. It knows they're there, and it'll leave them be.", 5.5, 0, false), watch("That's the nicest thing a page has ever said about anyone like me.", 5.5, 5.5, false), blinkShot, ...LAST, ...credits('data')] },
}
