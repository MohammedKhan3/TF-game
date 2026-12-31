// Toys and mechanisms of the Variable Vault: speaking tubes, the voice that lives in them, shutters held by water, jets.
import { TAU, TILE, alpha, damp, glow, line, linear, overlap, rr, shade } from '../../engine/util.js'
import { defineEntity, test } from '../entities.js'

const GOLD = '#d9b44a'
const note = (f, o = {}) => [(c, g) => { if (g.audio.ready) { g.audio.tone({ f, a: 0.03, d: 0.7, v: 0.13, type: 'sawtooth', cut: 900, wet: 0.5, ...o }); g.audio.tone({ f: f * 1.5, a: 0.04, d: 0.5, v: 0.03, wet: 0.6, ...o }) } }]

/** Blow into one end and every other end answers, the near ones first. f: its note. */
defineEntity('horn', {
  init(e) { e.w ??= 46; e.h ??= 58; e.k = 0; e.dir ??= 1 },
  update(e, dt, w) {
    e.k = damp(e.k, w.speaking === 'thole' && w.voiceAt === e ? 0.7 + 0.3 * Math.sin(w.t * 31) : 0, 9, dt)
    if (e.due !== undefined && (e.due -= dt) <= 0) { delete e.due; e.puff = 1; if (e.near) w.run(note(e.f)) }
    e.puff = Math.max(0, (e.puff ?? 0) - dt * 1.7)
  },
  draw(g, e, w) {
    const s = 1 + e.k * 0.05 + e.puff * 0.16
    g.translate(e.x, e.y - 40); g.scale(e.dir * s, s)
    // Bracket, bend, bell, and the dark inside
    g.lineCap = 'round'
    for (const [lw, k] of [[10, -0.6], [7, -0.05], [2, 0.45]]) { g.strokeStyle = shade(GOLD, k); g.lineWidth = lw; g.beginPath(); g.moveTo(-14, -26); g.quadraticCurveTo(-15, 1, 0, 0); g.stroke() }
    g.fillStyle = linear(g, 0, -16, 0, 16, [shade(GOLD, 0.35), GOLD, shade(GOLD, -0.6)]); g.beginPath(); g.moveTo(-3, -4); g.quadraticCurveTo(9, -5, 15, -16); g.lineTo(15, 16); g.quadraticCurveTo(9, 5, -3, 4); g.fill()
    g.fillStyle = shade(GOLD, 0.15); g.beginPath(); g.ellipse(15, 0, 5.5, 16, 0, 0, TAU); g.fill(); g.fillStyle = '#0c0614'; g.beginPath(); g.ellipse(15.6, 0, 3.8, 12.6, 0, 0, TAU); g.fill()
    if (e.k > 0.05 || e.puff > 0) { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const q = (w.t * 1.8 + i / 3) % 1; g.strokeStyle = alpha('#ffe2a0', Math.max(e.k, e.puff) * (1 - q) * 0.7); g.lineWidth = 1.6; g.beginPath(); g.ellipse(18 + q * 18, 0, 4 + q * 6, 12 + q * 12, 0, -1.1, 1.1); g.stroke() } }
  },
  light: e => ({ x: e.x + 12, y: e.y - 40, r: 56 + e.k * 40 + (e.puff ?? 0) * 60, color: '#ffd27a', power: 0.25 + e.k * 0.2, glow: 0 }),
  prompt: e => (e.silent ? null : 'Blow'),
  use(e, w) {
    w.emit(`inspect:${e.id}`, { entity: e })
    e.puff = 1; w.run(note(e.f, { v: 0.18 }))
    for (const q of w.entities) if (q.type === 'horn' && q !== e) { const d = Math.hypot(q.x - e.x, q.y - e.y); q.due = 0.25 + d / 900; q.near = d < 1500 }
    w.flags.blown = (w.flags.blown ?? 0) + 1
    w.emit('horn', { n: w.flags.blown })
    if (e.do) w.run(e.do)
  },
})
/** Somebody who is only heard: speaks out of the nearest horn. Not drawn. */
defineEntity('voice', {
  area: true,
  update(e, dt, w) {
    if (w.speaking === e.who && w.voiceAt) return // does not move house in the middle of a sentence
    let best = null
    let bd = 1e9
    for (const q of w.entities) if (q.type === 'horn') { const d = Math.hypot(q.x - w.player.cx, (q.y - w.player.feet) * 1.6); if (d < bd) { bd = d; best = q } }
    if (best) { w.voiceAt = best; e.x = best.x; e.y = best.y + 14 }
  },
})
/** Louvre between two basins: opens while both stand equally high and within its range. `latch`: a flag it needs besides. */
defineEntity('shutter', {
  init(e) { e.k = 0; e.solid = { x: e.x, y: e.y, w: e.w, h: e.h, surface: 'metal' } },
  solids: e => (e.k < 0.75 ? [e.solid] : []),
  update(e, dt, w) {
    const o = test(e.open, w)
    if (o !== e.was && e.was !== undefined && w.t > 0.5) w.sound('thud')
    e.was = o
    e.free = !e.latch || !!w.flags[e.latch]
    e.k = damp(e.k, o ? 1 : 0, 3, dt)
  },
  draw(g, e, w) {
    const { x, y, h } = e
    const cx = x + e.w / 2
    const n = 6
    const s = h / n
    g.fillStyle = 'rgba(8,4,18,.55)'; g.fillRect(cx - 4, y, 8, h)
    for (let i = 0; i < n; i++) { // the slats turn edge on
      const yy = y + (i + 0.5) * s
      const hh = (s - 1) * (1 - e.k * 0.8)
      g.fillStyle = linear(g, 0, yy - hh / 2, 0, yy + hh / 2, [shade(GOLD, 0.05), shade(GOLD, -0.35), shade(GOLD, -0.7)]); rr(g, x + 5 - e.k * 3, yy - hh / 2, e.w - 10 + e.k * 6, hh, 2); g.fill()
      g.fillStyle = shade(GOLD, 0.35); g.beginPath(); g.arc(cx, yy, 2, 0, TAU); g.fill()
    }
    g.fillStyle = linear(g, x, 0, x + e.w, 0, [shade(GOLD, -0.5), shade(GOLD, 0.05), shade(GOLD, -0.6)]); g.fillRect(x, y - 3, e.w, 5); g.fillRect(x, y + h - 2, e.w, 4)
    if (!e.free) { g.strokeStyle = '#1a1024'; g.lineWidth = 5; line(g, x + 3, y + 5, x + e.w - 3, y + h - 5); g.strokeStyle = '#9a8fb0'; g.lineWidth = 2; line(g, x + 3, y + 4, x + e.w - 3, y + h - 6) } // the bar the lever lifts
    const c = e.k > 0.5 ? '#9ff0c0' : e.free ? '#e8905a' : '#7d6a94'
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, cx, y - 8, 9, c, 0.8); g.restore(); g.fillStyle = c; g.beginPath(); g.arc(cx, y - 8, 2.6, 0, TAU); g.fill()
  },
  light: e => ({ x: e.x + e.w / 2, y: e.y - 8, r: 40, color: e.k > 0.5 ? '#9ff0c0' : '#e8905a', power: 0.3, glow: 0 }),
})
/** A vent in the floor of a basin. Under water it is a column of bubbles that throws a swimmer up; dry it only sighs. */
defineEntity('jet', {
  init(e, w) { e.w ??= 48; w.windZones.push(e.zone = { x: e.x - 24, y: e.y - 88, w: 48, h: 88, vx: 0, vy: -2100, k: 0, bubbles: true }) },
  update(e, dt, w) {
    const wet = w.waters?.find(q => e.x > q.x && e.x < q.x + q.w && q.y < e.y - 40)
    e.top = wet ? wet.y : null
    e.zone.k = wet ? 1 : 0
    e.zone.y = Math.max(e.y - 88, (e.top ?? 0) + 8); e.zone.h = e.y - e.zone.y
    if (wet && Math.random() < 0.35) w.bursts.add({ kind: 'puff', x: e.x + (Math.random() - 0.5) * 26, y: e.y - 4, vx: (Math.random() - 0.5) * 16, vy: -120, g: 0, life: Math.min(1.5, (e.y - e.top) / 120), size: 2.2 + Math.random() * 2.4, color: '#d8fff8' })
    const on = !!wet && overlap(w.player, e.zone)
    if (on && !e.on) w.sound('bounce')
    e.on = on
  },
  draw(g, e, w) {
    g.fillStyle = shade(GOLD, -0.45); rr(g, e.x - 20, e.y - 6, 40, 7, 2); g.fill(); g.fillStyle = '#0a0614'; for (let i = -2; i <= 2; i++) g.fillRect(e.x + i * 7 - 2, e.y - 5, 4, 3)
    if (e.top === null || e.top === undefined) return
    g.globalCompositeOperation = 'lighter'
    g.strokeStyle = alpha('#d8fff8', 0.5); g.lineWidth = 1.1
    for (let i = 0; i < 14; i++) { const k = (w.t * (0.5 + (i % 4) * 0.12) + i * 0.31) % 1; const y = e.y - 6 - k * (e.y - 6 - e.top); g.beginPath(); g.arc(e.x + Math.sin(i * 2.4 + w.t * 4 + k * 5) * (6 + k * 10), y, 1.4 + (i % 3) + k, 0, TAU); g.stroke() }
  },
})
/** Mouths of the tunnels draw a swimmer in: who pushes against the lintel is pulled under it. ys: heights of the lintels. */
defineEntity('undertow', {
  area: true,
  init(e) { e.ys = e.ys.map(y => y * TILE) },
  update(e, dt, w) { const p = w.player; if (p.mode === 'swim' && p.blocked && e.ys.some(y => p.y < y + 2 && p.y > y - TILE)) p.vy = Math.max(p.vy, 0) + 1500 * dt },
})
