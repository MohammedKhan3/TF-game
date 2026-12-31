// The whole Reach in one picture, west to east along the water: the Weir, the outpost, and every place of the story up to the Core and
// the fog. The last apply is seen here: what waits for something lights after it, and all of it stands twice, once in the water.
// Units: 540 to a screen height at zoom 1; the water's edge is y = 0, up is negative.
import { TAU, alpha, clamp, dot, fractal, glow, line, linear, mix, poly, rng, rr, shade, smooth } from '../../engine/util.js'

const far = fractal('reach-far', { base: 5, octaves: 5, ridged: true })
const mid = fractal('reach-mid', { base: 6, octaves: 5 })
const INK = '#0b1324'
const add = (g, f) => { g.save(); g.globalCompositeOperation = 'lighter'; f(); g.restore() }
const dark = (c, on, k = 1) => mix(INK, c, on * k)
const upright = (g, x, w, c) => linear(g, x, 0, x + w, 0, [shade(c, 0.14), c, shade(c, -0.42)])
const box = (g, x, y, w, h, c) => { g.fillStyle = upright(g, x, w, c); g.fillRect(x, y, w, h) }
const pane = (g, x, y, w, h, c, on) => { g.fillStyle = mix('#060b16', c, on); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill() }

// ---------------------------------------------------------------- places: (g, on, t), x = 0 is their middle
const PLACES = [
  { x: 560, c: '#ffb95a', draw(g, on, t) { // The outpost, its window, its big lamp
    g.fillStyle = dark('#3a4636', on, 0.6); g.beginPath(); g.moveTo(-150, 2); g.quadraticCurveTo(-60, -58, 10, -52); g.quadraticCurveTo(90, -46, 150, 2); g.fill()
    box(g, -70, -112, 84, 62, dark('#7a5a44', on)); g.fillStyle = dark('#4a342a', on); poly(g, [[-82, -110], [-28, -146], [26, -110]]); g.fill(); pane(g, -52, -96, 15, 24, '#ffd98a', on); pane(g, -16, -96, 18, 46, '#e8a24a', on)
    g.strokeStyle = dark('#6a5a48', on); g.lineWidth = 6; line(g, 70, -44, 70, -176); g.lineWidth = 3; line(g, 70, -176, 90, -176); add(g, () => { glow(g, 90, -168, 130, '#ffcf7a', on); glow(g, 90, -168, 26, '#fff2cf', on) }); void t
  } },
  { x: 905, c: '#8fd3a4', draw(g, on, t) { // The forest: trunks, a walk between the crowns, a mast that turns
    const r = rng('wood')
    for (let i = 0; i < 9; i++) { const x = -165 + i * 41 + r.range(-8, 8); const h = r.range(130, 236); const c = dark(r.pick(['#2f7a5c', '#3f8f66', '#256650']), on); g.fillStyle = dark('#4a3a2c', on); g.fillRect(x - 5, -h * 0.7, 10, h * 0.7); for (let q = 0; q < 3; q++) { g.fillStyle = shade(c, 0.1 - q * 0.12); const y = -h + q * h * 0.2; const w = 26 + q * 12; poly(g, [[x, y - 26], [x + w, y + 34], [x - w, y + 34]]); g.fill() } if (i % 2) add(g, () => { glow(g, x + 6, -h * 0.42, 34, '#c8ffb0', 0.8 * on); glow(g, x + 6, -h * 0.42, 6, '#ffffff', on) }) }
    g.strokeStyle = dark('#d9b06a', on); g.lineWidth = 4; g.beginPath(); g.moveTo(-130, -96); g.quadraticCurveTo(0, -78, 128, -102); g.stroke()
    g.lineWidth = 5; line(g, 34, 0, 34, -272); add(g, () => { glow(g, 34, -274, 120, '#8fd3a4', 0.9 * on); glow(g, 34, -274, 18, '#ffffff', on); const a = -0.12 + Math.sin(t * 0.5) * 0.05; g.fillStyle = linear(g, 34, 0, 620, 0, [alpha('#b8ffd0', 0.34 * on), alpha('#b8ffd0', 0)]); poly(g, [[34, -274], [620, -274 + Math.tan(a - 0.05) * 586], [620, -274 + Math.tan(a + 0.05) * 586]]); g.fill() })
  } },
  { x: 1270, c: '#9a78ff', draw(g, on, t) { // The vault: a dome over three waters
    const c = dark('#6d4fb0', on); box(g, -150, -92, 300, 94, shade(c, -0.2)); g.fillStyle = linear(g, -130, 0, 130, 0, [shade(c, 0.2), c, shade(c, -0.45)]); g.beginPath(); g.arc(0, -90, 130, Math.PI, 0); g.fill()
    g.strokeStyle = dark('#e2c15a', on, 0.9); g.lineWidth = 2.4; for (const q of [-0.8, -0.42, 0, 0.42, 0.8]) { g.beginPath(); g.ellipse(0, -90, Math.abs(130 * q), 130, 0, q < 0 ? Math.PI : -Math.PI / 2, q < 0 ? Math.PI * 1.5 : 0); g.stroke() } g.fillStyle = dark('#e2c15a', on); g.fillRect(-156, -98, 312, 8); box(g, -15, -252, 30, 34, dark('#e2c15a', on)); g.beginPath(); g.arc(0, -252, 15, Math.PI, 0); g.fill()
    for (let i = 0; i < 7; i++) pane(g, -132 + i * 39, -76, 24, 56, i % 3 === 1 ? '#ffe08a' : '#c9a8ff', on); add(g, () => { glow(g, 0, -234, 110, '#ffe08a', on); for (const x of [-86, 0, 86]) glow(g, x, -40, 74, '#a88aff', 0.5 * on) }); void t
  } },
  { x: 1665, c: '#ff9a3a', draw(g, on, t) { // The factory: saw-tooth roof, chimneys, a line of lamps
    const c = dark('#8a4a34', on); box(g, -170, -112, 340, 114, c); for (let i = 0; i < 5; i++) { const x = -170 + i * 68; g.fillStyle = shade(c, -0.1); poly(g, [[x, -110], [x, -158], [x + 68, -110]]); g.fill(); g.fillStyle = mix('#060b16', '#ffcf7a', on); poly(g, [[x + 5, -114], [x + 5, -146], [x + 50, -114]]); g.fill() }
    for (const [x, h] of [[-120, 262], [-66, 230]]) { box(g, x - 13, -h, 26, h - 110, shade(c, -0.15)); g.fillStyle = dark('#f0762c', on); g.fillRect(x - 16, -h, 32, 9); for (let i = 0; i < 7; i++) { const q = (t * 0.09 + i / 7) % 1; g.fillStyle = alpha(mix('#ffb98a', '#8a90b0', q), 0.26 * on * (1 - q)); dot(g, x + q * 90 + Math.sin(q * 7 + x) * 8, -h - 8 - q * 130, 9 + q * 30) } }
    for (let i = 0; i < 8; i++) { pane(g, -152 + i * 39, -70, 20, 44, '#ffb04a', on * (0.75 + 0.25 * Math.sin(t * 2 + i * 2))); } g.strokeStyle = INK; g.lineWidth = 2; line(g, -166, -92, 166, -92); add(g, () => { for (let i = 0; i < 9; i++) { glow(g, -152 + i * 38, -84, 26, '#ffcf7a', on); glow(g, -152 + i * 38, -84, 5, '#ffffff', on) } })
  } },
  { x: 2045, c: '#7fc4ff', draw(g, on, t) { // The library: tall windows, a clock that runs
    const c = dark('#4d6f94', on); box(g, -130, -164, 260, 166, c); g.fillStyle = shade(c, 0.12); poly(g, [[-146, -162], [0, -226], [146, -162]]); g.fill(); for (let i = 0; i < 5; i++) pane(g, -112 + i * 48, -140, 30, 116, i % 2 ? '#ffe2a8' : '#cfe8ff', on)
    box(g, 142, -262, 50, 264, shade(c, -0.08)); g.fillStyle = shade(c, 0.1); poly(g, [[134, -260], [167, -312], [200, -260]]); g.fill(); g.fillStyle = mix('#101a2e', '#fff3d0', on); dot(g, 167, -226, 18); g.strokeStyle = '#1a2438'; g.lineWidth = 2.6; const a = t * 0.8; line(g, 167, -226, 167 + Math.sin(a) * 14, -226 - Math.cos(a) * 14); line(g, 167, -226, 167 + Math.sin(a / 12) * 9, -226 - Math.cos(a / 12) * 9); add(g, () => { glow(g, 167, -226, 80, '#ffe9b0', 0.8 * on); glow(g, 0, -90, 170, '#7fc4ff', 0.35 * on) })
  } },
  { x: 2425, c: '#45e0cc', draw(g, on, t) { // The mines: a headframe, its wheel, a pump that answers
    const c = dark('#b8763a', on); g.strokeStyle = c; g.lineWidth = 9; line(g, -70, 0, -16, -236); line(g, 70, 0, 16, -236); g.lineWidth = 4; for (let i = 0; i < 5; i++) { const y = -i * 46; const w = 70 - i * 11; line(g, -w, y, w - 11, y - 46); line(g, w, y, -w + 11, y - 46); line(g, -w, y, w, y) }
    g.save(); g.translate(0, -246); g.rotate(on * t * 0.9); g.strokeStyle = dark('#45e0cc', on); g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 42, 0, TAU); g.stroke(); g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.rotate(TAU / 8); line(g, -40, 0, 40, 0) } g.restore(); g.strokeStyle = dark('#d8c8a0', on); g.lineWidth = 2; line(g, 40, -238, 128, -66)
    box(g, 96, -72, 92, 74, dark('#2f7f7a', on)); g.fillStyle = dark('#c97b2a', on); poly(g, [[88, -70], [142, -104], [196, -70]]); g.fill(); pane(g, 112, -52, 18, 30, '#9ff5ea', on); pane(g, 152, -52, 18, 30, '#ffcf7a', on); add(g, () => { glow(g, 0, -246, 130, '#45e0cc', 0.75 * on); glow(g, 0, -10, 90, '#ffb04a', 0.6 * on) })
  } },
  { x: 2850, c: '#ffffff', draw(g, on, t) { // The citadel: four towers, one line, four red banners
    const c = dark('#e9e6de', on, 0.9)
    for (let i = 0; i < 4; i++) { const x = -186 + i * 124; const foot = [0, 14, 28, 7][i]; box(g, x - 40, -foot - 4, 80, foot + 6, shade(c, -0.3)); box(g, x - 27, -238, 54, 238 - foot, c); g.fillStyle = shade(c, 0.1); for (let q = 0; q < 4; q++) g.fillRect(x - 33 + q * 18, -252, 11, 16); g.fillRect(x - 33, -240, 66, 7); for (let q = 0; q < 3; q++) pane(g, x - 6, -206 + q * 52, 12, 26, '#ffd98a', on); const f = smooth(on * 2 - 0.7) * 108; g.fillStyle = dark('#c1121f', on); g.beginPath(); g.moveTo(x - 17, -226); g.lineTo(x + 17, -226); g.lineTo(x + 17 + Math.sin(t * 1.6 + i) * 4, -226 + f); g.lineTo(x + Math.sin(t * 1.6 + i) * 4, -226 + f * 0.86); g.lineTo(x - 17 + Math.sin(t * 1.6 + i) * 4, -226 + f); g.closePath(); g.globalAlpha = 0.94; g.fill(); g.globalAlpha = 1; if (i < 3) { g.fillStyle = c; g.beginPath(); g.moveTo(x + 27, -222); g.lineTo(x + 97, -222); g.lineTo(x + 97, -190); g.quadraticCurveTo(x + 62, -216, x + 27, -190); g.closePath(); g.fill() } }
    add(g, () => { glow(g, 0, -150, 300, '#ffe9d8', 0.4 * on); for (let i = 0; i < 4; i++) glow(g, -186 + i * 124, -250, 46, '#ff8a80', 0.5 * on) })
  } },
  { x: 3420, c: '#ffd38a', draw(g, on, t) { // The Core: the ring, socket by socket, a chair's worth of light in the middle, one bare patch
    const R = 196; const cy = -214; g.lineWidth = 44; g.strokeStyle = dark('#33507c', on, 0.8); g.beginPath(); g.arc(0, cy, R, 0, TAU); g.stroke(); g.strokeStyle = '#070d1a'; g.lineWidth = 30; g.beginPath(); g.arc(0, cy, R, 0, TAU); g.stroke(); box(g, -120, -34, 240, 36, dark('#3f5a86', on, 0.8))
    const C = ['#a88aff', '#ffffff', '#ffb04a', '#5fe0d0', '#9be8b0', '#ffd38a']; add(g, () => { for (let i = 0; i < 132; i++) { const a = i / 132 * TAU - Math.PI / 2; if (Math.abs(i - 33) < 5) continue; const k = clamp(on * 150 - i, 0, 1); if (!k) continue; const c = C[Math.floor(i / 22)]; const q = R + (i % 3 - 1) * 9; const x = Math.cos(a) * q; const y = cy + Math.sin(a) * q; g.globalAlpha = k * (0.8 + 0.2 * Math.sin(t * 2 + i)); g.fillStyle = c; dot(g, x, y, 3.4); glow(g, x, y, 16, c, 0.7); g.globalAlpha = 1 } glow(g, 0, cy, 330, '#ffd38a', 0.42 * on) })
    for (let i = 0; i < 9; i++) { g.strokeStyle = dark('#d9b44a', on); g.lineWidth = 3; g.beginPath(); g.moveTo(-88 + i * 22, cy - 90); g.bezierCurveTo(-88 + i * 22, cy + 20, (i - 4) * 3, cy + 40, (i - 4) * 3, -62); g.stroke() } add(g, () => { glow(g, 0, -52, 60, '#ffe9b0', on); glow(g, 0, -52, 12, '#ffffff', on) })
  } },
]
export const EAST = 3700
/** The front of the light, in units along the water -> how far a place has come back. */
const lit = (front, p) => smooth((front - (p.x - 150)) / 330)

function weir(g, k, lake, t) {
  // Course by course: each stone comes down and takes the light for a moment
  const n = 13; const H = 21
  g.fillStyle = '#0d1628'; poly(g, [[262, 6], [420, 6], [396, -30], [282, -26]]); g.fill()
  if (lake > 0) { const y = -lake * 226; g.fillStyle = linear(g, 0, y, 0, 8, ['#a896ee', '#5a48a8', '#1d1546']); g.fillRect(-2400, y, 2700, -y + 10); g.fillStyle = '#f0e8ff'; g.fillRect(-2400, y, 2700, 1.8); add(g, () => { const r = rng('lake'); for (let i = 0; i < 70; i++) { const q = r(); const x = -900 + r() * 1190; const yy = y + 5 + q * -y * 0.8; g.fillStyle = alpha('#e8dcff', (0.1 + 0.16 * Math.sin(t * 1.7 + i * 2)) * (1 - q * 0.6)); g.fillRect(x + Math.sin(t * 0.6 + i) * 9, yy, 16 + r() * 56, 1.4) } }) }
  for (let i = 0; i < n; i++) { const e = clamp(k * (n + 2.2) - i, 0, 1); if (e <= 0) continue; const f = 1 - (1 - e) ** 3; const y = -i * H; const x0 = 280 - i * 0.6; const x1 = 408 - i * 4.4; g.save(); g.globalAlpha = Math.min(1, e * 3); g.translate(0, -(1 - f) * 60); poly(g, [[x0, y], [x1, y], [x1 - 4.4, y - H], [x0 - 0.6, y - H]]); g.fillStyle = mix('#7ff0e0', '#a79fd6', f); g.fillStyle = linear(g, x0, 0, x1, 0, [mix('#4fe3d0', '#ddd4ff', f), mix('#4fe3d0', '#9a92c8', f), mix('#4fe3d0', '#3d3f6e', f)]); g.fill(); g.strokeStyle = 'rgba(12,10,36,.4)'; g.lineWidth = 1.4; line(g, x0, y, x1, y); for (let q = x0 + 14 + (i % 2) * 14; q < x1; q += 28) line(g, q, y, q, y - H); g.restore(); if (e < 1) add(g, () => glow(g, (x0 + x1) / 2, y - 10 - (1 - f) * 60, 110, '#4fe3d0', 1 - e)) }
  if (k > 0.95) { g.fillStyle = '#f3ecff'; rr(g, 266, -n * H - 8, 96, 10, 2); g.fill() }
}

/** One frame. o: x, z (what the camera looks at, how near), wall, lake, front (light along the water), lamps 0..1 (the far ones, from the east), dawn */
export function reach(g, w, h, t, o) {
  const u = h / 540; const z = o.z * u; const base = h * (o.base ?? 0.7); const front = o.front ?? 0; const dawn = o.dawn ?? 0
  const X = x => (x - o.x) * z + w / 2
  g.fillStyle = linear(g, 0, 0, 0, base, ['#040814', mix('#0c1a38', '#1c3560', dawn), mix('#1f3a66', '#6a6a90', dawn), mix('#35517c', '#f0b078', dawn)]); g.fillRect(0, 0, w, h)
  const r = rng('reach-sky'); g.fillStyle = '#ffffff'; for (let i = 0; i < 260; i++) { const m = r(); const x = ((r() * 1.2 - o.x * 0.00004) % 1) * w; const y = r() ** 1.5 * base * 0.92; g.globalAlpha = (0.25 + 0.6 * m) * (0.75 + 0.25 * Math.sin(t * (0.6 + m) + i)) * (1 - dawn * 0.6); dot(g, x, y, (0.35 + m * m * 1.2) * u) } g.globalAlpha = 1
  add(g, () => { for (let i = 0; i < 26; i++) { const q = i / 25; g.save(); g.translate(w * (q * 1.1 - 0.05), base * (0.44 - q * 0.36 + Math.sin(i * 1.7) * 0.03)); g.rotate(-0.3); g.scale(1, 0.5); glow(g, 0, 0, (90 + (i * 37) % 60) * u, i % 3 ? '#4a5f9a' : '#7a6aa8', 0.16); g.restore() } })
  // Two ridges, further than anything that was ever lost
  for (const [fn, par, amp, y, c0, c1] of [[far, 0.05, 190, 8, mix('#1b2c4e', '#5a6288', dawn), mix('#2c4672', '#a88a94', dawn)], [mid, 0.12, 110, 2, mix('#121e38', '#33405f', dawn), mix('#1c2f52', '#6a6478', dawn)]]) { g.fillStyle = linear(g, 0, base - amp * u, 0, base, [c0, c1]); g.beginPath(); g.moveTo(0, base + 4); for (let x = 0; x <= w + 6; x += 6) g.lineTo(x, base + y * u - fn((((x / u + o.x * par * 6) / 2300) % 1 + 1) % 1) * amp * u); g.lineTo(w, base + 4); g.closePath(); g.fill() }
  // The far lamps, and the line they make: they go on from the east, one after another
  const N = 13; const lamp = i => { const q = i / (N - 1); const x = w * (0.93 - q * 0.86); return { x, y: base + 8 * u - far((((x / u + o.x * 0.3) / 2300) % 1 + 1) % 1) * 190 * u } }
  if (o.lamps > 0) add(g, () => { for (let i = 0; i < N; i++) { const k = smooth((o.lamps * (N + 1) - i) * 1.4); if (k <= 0) continue; const p = lamp(i); const y = p.y - 15 * u; g.strokeStyle = alpha('#ffcf7a', 0.28 * k); g.lineWidth = 1.6 * u; if (i) { const b = lamp(i - 1); g.beginPath(); g.moveTo(b.x, b.y - 15 * u); g.quadraticCurveTo((b.x + p.x) / 2, Math.max(b.y, p.y) + 6 * u, p.x, y); g.stroke() } glow(g, p.x, y, (46 + 60 * (1 - k)) * u, '#ffcf7a', k); glow(g, p.x, y, 9 * u, '#ffffff', k) } })
  // What stands along the water
  g.save(); g.translate(w / 2 - o.x * z, base); g.scale(z, z)
  const L = o.x - w / 2 / z - 60; const Rr = o.x + w / 2 / z + 60
  add(g, () => { for (const p of PLACES) { const on = lit(front, p); if (on > 0 && p.x > L - 500 && p.x < Rr + 500) glow(g, p.x, -120, 420, p.c, 0.26 * on) } glow(g, 4300, -90, 760, '#ffb95a', o.beacon ? 0.16 : 0.3) })
  g.fillStyle = mix('#0e1830', '#2a2c44', dawn); for (const [a, b, k] of [[400, 1080, 26], [1050, 1900, 18], [1830, 2650, 30], [2560, 3300, 20], [3180, 3900, 26]]) { g.beginPath(); g.moveTo(a, 4); g.quadraticCurveTo((a + b) / 2, -k * 2, b, 4); g.fill() }
  if (o.wall !== undefined && L < 460) weir(g, o.wall, o.lake ?? 0, t)
  for (const p of PLACES) { if (p.x < L - 260 || p.x > Rr + 260) continue; const on = lit(front, p); g.save(); g.translate(p.x, 0); p.draw(g, on, t); g.restore(); if (on > 0.02 && on < 0.98) add(g, () => { const q = rng(`up${p.x}`); for (let i = 0; i < 34; i++) { const k = (on * 1.1 + q() * 0.5) % 1; g.fillStyle = alpha(i % 2 ? p.c : '#ffe9b0', (1 - k) * Math.sin(on * Math.PI)); dot(g, p.x + q.range(-170, 170), -k * q.range(140, 360), q.range(1.4, 3.4)) } }) }
  // The bank, and the main in it
  g.fillStyle = linear(g, 0, -6, 0, 12, ['#5a7096', '#16223c']); g.fillRect(Math.max(L, 396), -5, Math.max(0, Math.min(Rr, EAST) - Math.max(L, 396)), 13)
  if (front > 400) add(g, () => { const a = Math.max(L, 400); const b = Math.min(front, EAST); if (b > a) { g.fillStyle = alpha('#9ff5ea', 0.85); g.fillRect(a, -1, b - a, 3.4); g.fillStyle = '#ffffff'; for (let i = 0; i < 60; i++) { const x = 400 + ((i * 61 + t * 210) % 3300); if (x > a && x < b) { g.globalAlpha = 0.7; g.fillRect(x, -0.6, 17, 2.4) } } g.globalAlpha = 1 } if (front < EAST) { glow(g, front, 0, 150, '#9ff5ea', 0.9); glow(g, front, 0, 34, '#ffffff', 1) } })
  if (Rr > EAST - 60) { // Fog, and what has been shining in it all along
    add(g, () => { for (let i = 0; i < 12; i++) { g.save(); g.translate(3960 + (i * 97) % 760 + Math.sin(t * 0.13 + i) * 34, -20 - (i * 53) % 240); g.scale(1, 0.36); glow(g, 0, 0, 300, i % 2 ? '#7f9bc8' : '#5f7aa8', 0.13); g.restore() } const b = 0.85 + 0.15 * Math.sin(t * 1.8); const f = o.beacon ?? 0.6; glow(g, 4290, -128, 220, '#ffb95a', f * 0.62 * b); glow(g, 4290, -128, 30, '#ffffff', b) })
    if (o.town > 0) { const q = rng('town-far'); for (let i = 0; i < 26; i++) { const x = 4190 + i * 23; const hh = q.range(26, 62); g.fillStyle = alpha('#26365a', 0.5 * o.town); g.fillRect(x, -hh, 21, hh); poly(g, [[x - 2, -hh], [x + 10, -hh - 14], [x + 23, -hh]]); g.fill(); add(g, () => { for (const [a, c] of [[5, 0.3], [13, 0.6]]) if (q() < 0.8) glow(g, x + a, -hh * c, 13, '#ffcf7a', 0.9 * o.town) }) } }
  }
  o.over?.(g)
  g.restore()
  // The water: everything above, once more, upside down and never quite still. Until the light has come by, a dry bed.
  const c = g.canvas; const m = g.getTransform(); const by = base + 8 * z; const depth = h - by; const N2 = Math.ceil(depth / (4 * u))
  if (depth > 2) {
    g.fillStyle = '#090f1d'; g.fillRect(0, by, w, depth + 1)
    { const q = rng('bed'); for (let i = 0; i < 90; i++) { const x = q() * 4600; const y = by + q() ** 1.3 * depth; const s = (6 + q() * 26) * u; g.fillStyle = alpha('#22314f', 0.2 + q() * 0.3); g.beginPath(); g.ellipse(X(x), y, s, s * 0.22, 0, 0, TAU); g.fill() } }
    const x1 = clamp(X(Math.min(front, 1e5)), 0, w); const wet = front >= EAST ? w : x1; const bed = clamp(X(410), 0, w)
    if (wet > bed + 1) {
      g.save(); g.beginPath(); g.rect(bed, by, wet - bed, depth + 1); g.clip(); g.globalAlpha = 0.74
      for (let i = 0; i < N2; i++) { const y = i * 4 * u; const sy = by - (y + 4 * u) * 1.06; if (sy < 0) break; const sway = Math.sin(i * 0.62 + t * 1.9) * (0.6 + i * 0.13) * u + Math.sin(i * 0.23 - t * 1.1) * i * 0.06 * u; g.drawImage(c, m.e, m.f + sy * m.d, w * m.a, 4 * u * 1.06 * m.d, sway - 22 * u, by + y, w + 44 * u, 4 * u + 0.6) }
      g.globalAlpha = 1; g.fillStyle = linear(g, 0, by, 0, h, ['rgba(8,16,38,.10)', 'rgba(8,16,38,.4)', 'rgba(5,10,24,.82)']); g.fillRect(0, by, w, depth + 1)
      add(g, () => { const q = rng('glint'); for (let i = 0; i < 60; i++) { const y = by + q() ** 1.4 * depth; g.fillStyle = alpha('#cfe4ff', 0.05 + 0.12 * Math.max(0, Math.sin(t * 2.2 + i * 1.9))); g.fillRect((q() * 1.1 * w + t * 9) % w, y, (12 + q() * 52) * u, 1.1 * u) } }); g.restore()
      // It comes in as water does: thin at its edge
      if (wet < w) { const a = Math.max(bed, wet - 190 * u); g.fillStyle = linear(g, a, 0, wet, 0, ['rgba(9,15,29,0)', '#090f1d']); g.fillRect(a, by, wet - a + 1, depth + 1); add(g, () => { g.save(); g.translate(wet - 40 * u, by + 6 * u); g.scale(1, 0.24); glow(g, 0, 0, 210 * u, '#9ff5ea', 0.7); g.restore() }) }
      if (bed > 0) { g.fillStyle = linear(g, bed, 0, bed + 130 * u, 0, ['#090f1d', 'rgba(9,15,29,0)']); g.fillRect(bed, by, 130 * u, depth + 1) }
    }
  }
}
