// Things that behave in the Core: the heart that knows which sectors stand, the light-rail, the lake behind its wall, a fog that can
// change its mind, and somebody on the far bank who adds a course by hand.
import { TILE, alpha, approach, clamp, dot, glow, line, linear, mix, poly, radial, rr, smooth } from '../../engine/util.js'
import { sectors } from '../../content/configs/ch08.js'
import { at, cabled } from '../../content/configs/geometry.js'
import { BEACON } from '../art/ch08.js'
import { ENTITIES, defineEntity, test } from '../entities.js'
import { drawPerson } from '../art/people.js'

const px = v => v * TILE
// Cables: what waits for what, as the book has it. They hang in the hall and light when the dependency is recorded.
const RUNS = [
  { id: 'main', pts: [[5.4, 74], [8.2, 77.6], [12.8, 78]], of: ['reach_main', 'reach_weir'] },
  { id: 'gate', pts: [[12.8, 78], [17, 74.6], [30, 68.6], [43, 58.4], [52.5, 50.4]], of: ['reach_gate', 'reach_main'] },
  { id: 'home', pts: [[52.5, 50.4], [54.6, 50], [56, 51]], of: ['reach_bridge', 'reach_gate'] },
]
defineEntity('heart', {
  area: true,
  init(e, w) { w.core = {}; e.next = 0; e.on = {}; e.k = {}; e.cable = {}; e.wait = null },
  update(e, dt, w) {
    if ((e.next -= dt) <= 0) {
      e.next = 0.4
      const c = w.hooks.ctx(); const g = c.game
      if (!g.busy) {
        for (const [id, f] of Object.entries(sectors)) { let ok = false; try { ok = !!f(c.session) } catch { /* a page in the middle of a word */ } e.on[id] = ok }
        for (const r of RUNS) e.cable[r.id] = cabled(c.session.ws.core, ...r.of)
        w.wall = at(c.session.cloud, 'reach_weir', 'weir')?.crest ?? 0
        // The course that somebody adds by hand: a while after the first wall stands, and never in the middle of a question.
        if (w.wall > 12 && !w.flags['ch8.course'] && !w.flags['solved:ring']) { e.wait ??= 40 } else e.wait = null
        if (e.wait !== null && e.wait <= 0 && !g.ui.slate.awaiting && !g.cinematic && !g.ui.dialogue.active) { e.wait = null; w.setFlag('ch8.course'); w.emit('course') }
      }
    }
    if (e.wait > 0) e.wait -= dt
    for (const id of Object.keys(sectors)) w.core[id] = w.t < 0.6 && e.on[id] ? 1 : approach(w.core[id] ?? 0, e.on[id] ? 1 : 0, dt / 2.6)
    for (const r of RUNS) e.k[r.id] = approach(e.k[r.id] ?? 0, e.cable[r.id] ? 1 : 0, dt / 1.4)
    const lit = Object.values(w.core).reduce((a, b) => a + b, 0) / 5
    w.th.darkness = 0.52 - 0.2 * lit
  },
})
defineEntity('trunk-cables', {
  area: true,
  draw(g, e, w) {
    const h = w.byId.heart
    for (const r of RUNS) {
      const k = h.k?.[r.id] ?? 0; const P = r.pts.map(([x, y]) => [px(x), px(y)])
      const path = () => { g.beginPath(); g.moveTo(...P[0]); for (let i = 1; i < P.length; i++) g.quadraticCurveTo((P[i - 1][0] + P[i][0]) / 2, (P[i - 1][1] + P[i][1]) / 2 + 12, ...P[i]); g.stroke() }
      g.lineCap = 'round'; g.strokeStyle = '#050911'; g.lineWidth = 7; path(); g.strokeStyle = mix('#22365a', '#5fd0c5', k); g.lineWidth = 3.4; path()
      if (k > 0.05) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = alpha('#9ff5ea', 0.55 * k); g.setLineDash([10, 46]); g.lineDashOffset = -w.t * 90; g.lineWidth = 4; path(); g.restore() }
    }
  },
})
// The light-rail's car: a slab that runs on what the main sends. Dark and still until there is a main to drive it.
defineEntity('light-car', {
  ...ENTITIES.platform,
  draw(g, e, w) {
    const on = test(e.when, w); const s = e.solid
    g.lineCap = 'round'; g.strokeStyle = '#0a1222'; g.lineWidth = 6; const P = e.path; const q = s.w / 2; for (let i = 1; i < P.length; i++) line(g, P[i - 1][0] + q, P[i - 1][1] + 16, P[i][0] + q, P[i][1] + 16)
    g.strokeStyle = on ? '#9ff5ea' : '#2a4068'; g.lineWidth = 2; for (let i = 1; i < P.length; i++) line(g, P[i - 1][0] + q, P[i - 1][1] + 16, P[i][0] + q, P[i][1] + 16)
    if (on) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, s.x + q, s.y + 8, 74, '#5fd0c5', 0.6); g.restore() }
    g.fillStyle = linear(g, 0, s.y, 0, s.y + 12, on ? ['#eafffb', '#5fd0c5', '#1d5a58'] : ['#6f8dba', '#2a4068', '#101c33']); rr(g, s.x, s.y, s.w, 12, 4); g.fill(); g.fillStyle = on ? '#ffe2a0' : '#1b2c4a'; dot(g, s.x + q, s.y + 17, 6)
  },
  light: (e, w) => (test(e.when, w) ? { x: e.solid.x + e.solid.w / 2, y: e.solid.y, r: 130, color: '#9ff5ea', power: 0.8, glow: 0.3 } : null),
})
// The lake: low and far while nothing holds it; behind a wall that is high enough it gathers, and stays.
defineEntity('great-lake', {
  area: true,
  update(e, dt, w) { const c = w.wall ?? 0; const goal = c > 12 ? 12 : Math.max(0, Math.min(c - 0.2, 12)); e.k = w.t < 0.6 ? goal : approach(e.k ?? 0, goal, dt * 1.6) },
  draw(g, e, w) {
    const c = w.wall ?? 0; const y = px(86 - (e.k ?? 0)) + Math.sin(w.t * 0.9) * 1.5; const x1 = px(4 + (e.k ?? 0) * 0.02)
    g.fillStyle = linear(g, 0, y, 0, px(92), [alpha('#a89adf', 0.94), alpha('#4a3f86', 0.95), alpha('#120e2c', 0.98)]); g.beginPath(); g.moveTo(0, y); g.lineTo(x1, y); g.lineTo(px(1.2), px(92)); g.lineTo(0, px(92)); g.closePath(); g.fill(); g.fillStyle = '#f0e6ff'; g.fillRect(0, y, x1, 1.8)
    // Dry side: a thread of what the ground lets through; if the wall is too low, a great deal more
    const over = c > 0 && c <= 12; g.fillStyle = linear(g, 0, px(86), 0, px(92), [alpha('#4a3f86', 0.5), '#0a0818']); g.fillRect(px(8.6), px(over ? 82 : 89.4), px(7.4), px(10))
    if (over) { g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = alpha('#c9b4ff', 0.5); for (let i = 0; i < 26; i++) { const q = (w.t * 1.3 + i / 26) % 1; g.fillRect(px(6.8) + i * 3 + q * 26, px(86 - c) + q * px(c - 3), 2.4, 30) } g.restore() }
  },
  light: (e) => ({ x: px(2), y: px(86 - (e.k ?? 0)), r: 170, color: '#b9a6f0', power: 0.35 + (e.k ?? 0) * 0.03, glow: 0.1 }),
})
// Someone very small on the wall, with a stone, and afterwards an arm in the air.
defineEntity('waver', {
  hidden: (e, w) => !w.flags['ch8.course'] || (e.t ?? 0) > 14,
  update(e, dt) { e.t = (e.t ?? 0) + dt },
  draw(g, e, w) { const y = px(86 - (w.wall ?? 14)); g.save(); g.translate(e.x, y); g.scale(0.8, 0.8); drawPerson(g, 'joss', 0, 0, { t: w.t, face: 1 }); g.strokeStyle = '#6a5a34'; g.lineWidth = 4.6; g.lineCap = 'round'; const a = -1.1 + Math.sin(w.t * 8) * 0.4; line(g, 4, -34, 4 + Math.cos(a) * 18, -34 + Math.sin(a) * 18); g.restore(); glow(g, e.x - 14, y - 16, 40, '#ffcf7a', 0.8) },
  light: (e, w) => ({ x: e.x, y: px(86 - (w.wall ?? 14)) - 20, r: 90, color: '#ffcf7a', power: 0.8, glow: 0.5 }),
})
// The great lamp of Small Hours. All night it stands lit; when it burns low it comes down its chain to be filled, and somebody lights it
// again (flags ch8.low, ch8.filled, ch8.kindled). Up it goes, and its beam comes round from the east until it lies across the Reach.
const WEST = -Math.PI + 0.09
defineEntity('beacon', {
  init(e) { [e.x, e.top] = BEACON; e.w = 84; e.h = 70; e.up = 1; e.fire = 1; e.beam = 1; e.turn = 1 },
  update(e, dt, w) {
    const f = w.flags; const low = !!f['ch8.low'] && !f['ch8.kindled']; const now = w.t < 0.6; const to = (k, goal, s) => { e[k] = now ? goal : approach(e[k], goal, dt / s) }
    e.since = f['ch8.kindled'] ? (e.since ?? (now ? 99 : 0)) + dt : undefined
    to('fire', low ? (f['ch8.filled'] ? 0 : 0.14) : 1, 1.1); to('up', low || (e.since ?? 99) < 1.6 ? 0 : 1, 3)
    const free = !low && e.up > 0.98; to('beam', free ? 1 : 0, free ? 1.4 : 0.8)
    if (!free) e.turn = 0; else to('turn', 1, 3.2)
    // While it is being lit everybody looks the way it will point.
    w.gaze = f['ch8.kindled'] ? -1 : 0
    w.th.darkness += 0.13 * (1 - e.fire)
    e.py = e.top + (1 - smooth(e.up)) * (e.y - 58 - e.top)
  },
  power: (e, w) => e.fire * (0.93 + 0.07 * Math.sin(w.t * 2.1) + (e.fire < 0.5 ? 0.3 * Math.sin(w.t * 13) * Math.sin(w.t * 5.3) : 0)),
  draw(g, e, w) {
    const x = e.x; const y = e.py ?? e.top; const p = ENTITIES.beacon.power(e, w); const far = w.flags['ch8.kindled'] ? 2700 : 900
    g.strokeStyle = '#1a140f'; g.lineWidth = 2.4; line(g, x, e.top - 12, x, y - 14)
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 34 + 60 * p, '#ffcf7a', 0.9 * p)
    if (e.beam > 0.01) {
      const a = -0.35 + (WEST + 0.35 - (far > 1000 ? 0.05 : 0)) * smooth(e.turn) + Math.sin(w.t * 0.3) * 0.02; const l = far * smooth(e.beam); const s = far > 1000 ? 0.055 : 0.08
      g.fillStyle = radial(g, x, y, l, [alpha('#ffe2a0', (far > 1000 ? 0.52 : 0.36) * e.beam), alpha('#ffcf7a', (far > 1000 ? 0.24 : 0.12) * e.beam), alpha('#ffcf7a', 0)]); const n = [Math.sin(a) * 9, -Math.cos(a) * 9]
      poly(g, [[x + n[0], y + n[1]], [x + Math.cos(a + s) * l, y + Math.sin(a + s) * l], [x + Math.cos(a - s) * l, y + Math.sin(a - s) * l], [x - n[0], y - n[1]]]); g.fill()
    }
    g.restore()
    g.fillStyle = mix('#3a2c26', '#fff6dc', clamp(p * 1.4, 0, 1)); dot(g, x, y, 11); if (p > 0.03) { g.fillStyle = alpha('#ffb04a', 0.9); dot(g, x, y + 3, 2 + 4 * p) }
    g.strokeStyle = '#5b4030'; g.lineWidth = 3; g.strokeRect(x - 13, y - 15, 26, 28); g.fillStyle = '#5b4030'; g.fillRect(x - 17, y + 12, 34, 5); poly(g, [[x - 17, y - 14], [x, y - 25], [x + 17, y - 14]]); g.fill()
    if (w.flags['ch8.low'] && !w.flags['ch8.filled']) { const q = x - 34; g.fillStyle = linear(g, q - 9, 0, q + 9, 0, ['#d8a860', '#8a5a2c', '#4a2f1c']); rr(g, q - 9, e.y - 20, 18, 20, 3); g.fill(); g.strokeStyle = '#c9954e'; g.lineWidth = 2.4; line(g, q + 8, e.y - 14, q + 19, e.y - 25); g.beginPath(); g.arc(q - 1, e.y - 21, 6, Math.PI, 0); g.stroke() }
  },
  light: (e, w) => ({ x: e.x, y: e.py ?? e.top, r: 120 + 190 * e.fire, color: '#ffcf7a', power: 0.25 + 0.65 * ENTITIES.beacon.power(e, w), glow: 0 }),
  prompt: (e, w) => (!w.flags['ch8.offered'] || w.flags['ch8.kindled'] ? null : w.flags['ch8.filled'] ? 'Light it' : 'Fill it'),
  use(e, w) { w.emit(w.flags['ch8.filled'] ? 'beacon:kindle' : 'beacon:fill') },
})
// The lamp Rusk brought over by hand, set down on the step between the two of them. There is a letter scratched in its cap.
defineEntity('tee-lamp', {
  hidden: (e, w) => !w.flags[e.from],
  draw(g, e, w) {
    const { x, y } = e; const b = 0.92 + 0.08 * Math.sin(w.t * 3.1); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y - 13, 44, '#ffb95a', 0.6 * b); g.restore()
    g.fillStyle = '#6b4a2e'; g.fillRect(x - 9, y - 4, 18, 4); g.fillStyle = '#ffe6b0'; rr(g, x - 7, y - 20, 14, 16, 3); g.fill(); g.fillStyle = '#fff8e4'; dot(g, x, y - 11, 3.4); g.fillStyle = linear(g, x - 10, 0, x + 10, 0, ['#d8a860', '#a8702f', '#6b4322']); g.fillRect(x - 10, y - 32, 20, 13)
    g.strokeStyle = '#d8a860'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y - 32, 6, Math.PI, 0); g.stroke(); g.strokeStyle = '#fff3cf'; g.lineWidth = 1.7; g.lineCap = 'round'; line(g, x - 4, y - 29.5, x + 3.6, y - 29); line(g, x, y - 29, x - 0.6, y - 21.6)
  },
  light: e => ({ x: e.x, y: e.y - 14, r: 90, color: '#ffb95a', power: 0.7, glow: 0.2 }),
})
// Fog in front of the far bank. It thins with the crossing and goes when somebody walks over; the light behind it is always there.
defineEntity('fog-bank', {
  area: true,
  update(e, dt, w) { const goal = w.flags['ch8.clear'] ? 0 : 1 - 0.22 * (w.core?.crossing ?? 0); e.k = w.t < 0.6 ? goal : approach(e.k ?? 1, goal, dt / 5) },
  glow(g, w, k) { g.save(); g.globalCompositeOperation = 'lighter'; const b = 0.86 + 0.14 * Math.sin(w.t * 1.7); glow(g, ...BEACON, 200, '#ffcf7a', 0.5 * b * k); glow(g, ...BEACON, 46, '#fff2cf', 0.75 * b); g.restore() },
  draw(g, e, w) {
    const k = e.k ?? 1; if (k < 0.01) return
    const x0 = px(63); g.fillStyle = linear(g, x0, 0, px(75), 0, [alpha('#7f9bc4', 0), alpha('#5c789f', 0.86 * k), alpha('#4a648c', 0.985 * k)]); g.fillRect(x0, 0, px(140) - x0, px(92))
    for (let i = 0; i < 16; i++) { const y = px(30 + (i * 17) % 60); const x = px(68 + (i * 7) % 20) + Math.sin(w.t * 0.09 * (1 + i % 3) + i) * 90; g.save(); g.translate(x, y); g.scale(1, 0.34); glow(g, 0, 0, 260, i % 2 ? '#9db6d8' : '#6f8dba', 0.3 * k); g.restore() }
    ENTITIES['fog-bank'].glow(g, w, k)
  },
})
// Figures cut into the face of a stone, and what the place was called.
defineEntity('carving', { area: true, draw(g, e) {
  g.textAlign = 'center'
  for (const [t, y, f] of [[e.figure, 0, '700 28px "Iowan Old Style", Palatino, Georgia, serif'], [e.note, 17, '600 12px ui-monospace, Menlo, monospace']]) { g.font = f; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(t, e.x, e.y + y + 1.6); g.fillStyle = '#e8c877'; g.fillText(t, e.x, e.y + y) }
} })
