// Toys and machines of the Broken Blueprint Factory: stampers, the hoist, the shift bell, a key on a lamp, a scratched T.
import { TAU, TILE, alpha, approach, clamp, damp, dot, glow, line, linear, poly, rr, shade, smooth } from '../../engine/util.js'
import { ENTITIES, defineEntity, test } from '../entities.js'

const IRON = '#6f6259'
const steel = (g, y0, y1, c = IRON) => linear(g, 0, y0, 0, y1, [shade(c, 0.28), c, shade(c, -0.55)])
const lampAt = (w, site) => w.sockets.find(s => s.type === 'reach_lamp' && s.site === site)

/** Comes down every `period` seconds, with a shadow 0.6 s ahead, and numbers whatever stands there. Nobody is hurt. */
defineEntity('stamper', {
  init(e) { e.period ??= 2.4; e.k = 0; e.c = e.offset ?? 0; e.tins = [] },
  update(e, dt, w) {
    e.c += dt * w.pace
    const p = e.c % e.period
    const down = e.period - 0.5
    e.warn = p > down - 0.6 && p < down ? (p - down + 0.6) / 0.6 : p >= down ? 1 : 0
    e.k = p < down ? damp(e.k, 0, 5, dt) : approach(e.k, 1, dt * 9)
    if (p >= down && !e.hit) {
      e.hit = true
      if (Math.abs(w.player.cx - e.x) < 700) { w.sound('stamp'); w.camera.kick(Math.abs(w.player.cx - e.x) < 200 ? 0.12 : 0.03) }
      w.bursts.dust(e.x - 14, e.y, 4, '#8c7568'); w.bursts.dust(e.x + 14, e.y, 4, '#8c7568')
      for (const q of e.tins) if (Math.abs(q.x - e.x) < 24) q.flat = true
      const u = w.player
      if (Math.abs(u.cx - e.x) < 27 && u.feet > e.y - 70 && u.feet <= e.y + 4) {
        const n = w.flags.stamps = (w.flags.stamps ?? 10) + 1
        w.stamped = { n, until: w.t + 14 }
        e.held = 0.42
        w.emit('stamped', { n })
      }
    }
    if (p < down) e.hit = false
    if (e.held > 0) { e.held -= dt; w.art.squash = 0.5; w.player.vx = 0; w.player.vy = Math.max(0, w.player.vy) }
    // Tins ride by; the first press of the line carries them for both
    if (e.lead) {
      const move = (w.byId['belt-0']?.solid.belt ?? 70) * dt * w.pace
      if ((e.next = (e.next ?? 0) - dt * w.pace) <= 0) { e.next = 1.7; e.tins.push({ x: e.from * TILE }) }
      for (const q of e.tins) { if (q.x < e.to * TILE) q.x += move; else { q.vy = (q.vy ?? 0) + 900 * dt; q.y = (q.y ?? 0) + q.vy * dt; q.x += 40 * dt } }
      e.tins = e.tins.filter(q => (q.y ?? 0) < 60)
      for (const o of w.entities) if (o.type === 'stamper' && o !== e) o.tins = e.tins
    }
  },
  draw(g, e, w) {
    const top = e.top * TILE
    const hy = top + 34 + (e.y - 30 - top - 34) * e.k
    if (e.warn) { g.fillStyle = `rgba(0,0,0,${0.5 * e.warn})`; g.beginPath(); g.ellipse(e.x, e.y + 1, 12 + 16 * e.warn, 3.4, 0, 0, TAU); g.fill() }
    if (e.lead) for (const q of e.tins) { const y = e.y + (q.y ?? 0); g.fillStyle = steel(g, y - 16, y, '#8c7a66'); if (q.flat) { g.fillRect(q.x - 11, y - 4, 22, 4); g.fillStyle = '#ffcf8a'; g.fillRect(q.x - 5, y - 4, 10, 1) } else { g.fillRect(q.x - 6, y - 15, 12, 15); poly(g, [[q.x - 9, y - 14], [q.x, y - 20], [q.x + 9, y - 14]]); g.fill(); g.fillStyle = '#2a1a14'; g.fillRect(q.x - 3.6, y - 12, 7.2, 8) } }
    // Frame, piston, head with teeth of type
    g.fillStyle = steel(g, top, top + 26, shade(IRON, -0.25)); rr(g, e.x - 34, top, 68, 24, 3); g.fill(); g.fillStyle = '#e2a13c'; for (let i = 0; i < 4; i++) { poly(g, [[e.x - 32 + i * 17, top + 24], [e.x - 24 + i * 17, top + 18], [e.x - 16 + i * 17, top + 18], [e.x - 24 + i * 17, top + 24]]); g.fill() }
    g.fillStyle = linear(g, e.x - 8, 0, e.x + 8, 0, ['#3a302b', '#b9aa9a', '#4a3e37']); g.fillRect(e.x - 7, top + 24, 14, Math.max(4, hy - top - 24))
    g.fillStyle = steel(g, hy - 4, hy + 26, shade(IRON, -0.1)); rr(g, e.x - 26, hy - 2, 52, 24, 3); g.fill(); g.fillStyle = '#231713'; g.fillRect(e.x - 22, hy + 22, 44, 7)
    g.fillStyle = e.warn ? '#ff7a4a' : '#5c2a1f'; dot(g, e.x, hy + 9, 3.4); if (e.warn) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, hy + 9, 16, '#ff7a4a', 0.7 * e.warn) }
  },
  light: e => (e.warn ? { x: e.x, y: e.y - 60, r: 90, color: '#ff8a5a', power: 0.35 * e.warn } : null),
})

/** Tray on a chain. It is let down once `when` holds, and then goes to and fro between two columns. */
defineEntity('hoist', {
  init(e) { e.k = 0; e.solid = { x: e.from * TILE, y: e.y, w: e.w, h: 10, oneWay: true, surface: 'metal', dx: 0, dy: 0 }; e.c = 0 },
  solids: e => (e.k > 0.97 ? [e.solid] : []),
  update(e, dt, w) {
    const on = test(e.when, w)
    e.k = approach(e.k, on ? 1 : 0, dt * 0.8)
    if (on && e.k > 0.97 && !e.down) { e.down = true; w.sound('lock') }
    if (!on) e.down = false
    const s = e.solid
    const x = s.x
    if (e.k > 0.97) e.c += dt * w.pace
    s.x = (e.from + (e.to - e.from) * (0.5 - 0.5 * Math.cos(e.c * 1.05))) * TILE
    s.dx = s.x - x
  },
  draw(g, e, w) {
    const s = e.solid
    const y = e.high * TILE + (e.y - e.high * TILE) * smooth(e.k)
    const cx = s.x + s.w / 2
    g.fillStyle = '#231510'; g.fillRect((e.from - 0.5) * TILE, e.high * TILE - 20, (e.to - e.from + 1) * TILE + e.w, 6)
    g.fillStyle = steel(g, e.high * TILE - 16, e.high * TILE); rr(g, cx - 14, e.high * TILE - 15, 28, 11, 3); g.fill()
    g.strokeStyle = '#1b100c'; g.lineWidth = 2; g.setLineDash([5, 3]); line(g, cx, e.high * TILE - 6, cx, y - 34); g.setLineDash([]); g.lineWidth = 1.8; line(g, cx, y - 34, s.x + 6, y); line(g, cx, y - 34, s.x + s.w - 6, y)
    g.fillStyle = steel(g, y, y + 11, w.th.metal); rr(g, s.x, y, s.w, 10, 2); g.fill(); g.fillStyle = '#e2a13c'; for (let i = 6; i < s.w - 10; i += 18) { poly(g, [[s.x + i, y + 9], [s.x + i + 6, y + 2], [s.x + i + 11, y + 2], [s.x + i + 5, y + 9]]); g.fill() }
    g.fillStyle = alpha('#ffe9c8', 0.7); g.fillRect(s.x + 1, y, s.w - 2, 1.2)
  },
})

/** The shift bell. Whatever is on the page, that is what you get. It rings by itself soon after hook three was emptied behind the page's back. */
defineEntity('shiftbell', {
  init(e) { e.swing = 0 },
  update(e, dt, w) { e.swing = Math.max(0, e.swing - dt * 0.45); if (test(e.when, w)) { e.wait = (e.wait ?? e.after) - dt; if (e.wait <= 0) { delete e.wait; w.emit('shift') } } else delete e.wait },
  draw(g, e, w) {
    const a = Math.sin(w.t * 15) * 0.42 * e.swing
    g.fillStyle = '#231510'; g.fillRect(e.x - 3, e.y - 34, 6, 34); g.save(); g.translate(e.x, e.y); g.rotate(a)
    g.fillStyle = linear(g, -16, 0, 16, 0, ['#7a5228', '#f0c878', '#6b4520']); g.beginPath(); g.moveTo(-5, 0); g.bezierCurveTo(-13, 4, -12, 20, -18, 26); g.lineTo(18, 26); g.bezierCurveTo(12, 20, 13, 4, 5, 0); g.fill(); g.fillStyle = '#3a2414'; dot(g, a * 12, 29, 4); g.restore()
    if (e.swing > 0) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = alpha('#ffd9a0', e.swing * 0.5); g.lineWidth = 2; for (let i = 0; i < 3; i++) { const q = (w.t * 1.6 + i / 3) % 1; g.beginPath(); g.arc(e.x, e.y + 14, 22 + q * 44, 0, TAU); g.stroke() } }
  },
})

/** Hangs on one lamp, not on a hook: when that lamp is replaced it falls, though the next lamp looks just the same. */
defineEntity('keepsake', {
  init(e) { e.fall = 0 },
  update(e, dt, w) {
    const o = lampAt(w, e.site)?.real
    e.owner ??= w.flags[`owner:${e.id}`]
    if (!e.owner && o) e.owner = w.flags[`owner:${e.id}`] = o.attrs.id
    if (e.gone === undefined) e.gone = !!w.flags[`gone:${e.id}`]
    if (!e.gone && e.owner && (!o || o.attrs.id !== e.owner)) { e.gone = true; e.v = -60; w.setFlag(`gone:${e.id}`); w.emit('keepsake', { id: e.id }); w.sound('tick') }
    if (e.gone && e.fall < 320) { e.v = (e.v ?? 900) + 900 * dt; e.fall += e.v * dt }
  },
  draw(g, e) {
    if (e.gone && e.fall >= 320) return
    const y = e.y + e.fall
    g.translate(e.x + 9, y); g.rotate(e.fall * 0.03); g.strokeStyle = '#c1442e'; g.lineWidth = 1.6; if (!e.gone) line(g, 0, -12, 0, 0)
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 4, 3.6, 0, TAU); g.stroke(); line(g, 0, 7.6, 0, 18); line(g, 0, 17, 4, 17); line(g, 0, 13, 3, 13)
  },
})
/** Rides a hook on a chain: moves another entity through points [x, y] in tiles. Start it with w.byId[id].go(points, speed). */
defineEntity('rider', {
  area: true,
  init(e, w) { e.go = (pts, speed = 210) => { e.pts = pts.map(p => p.map(v => v * TILE)); e.speed = speed; e.off = false }; e.stand = (x, y) => { const q = w.byId[e.who_]; q.x = x * TILE; q.y = y * TILE; e.pts = null; e.hang = false; w.flags[`at:${e.who_}`] = [x, y] } },
  update(e, dt, w) {
    const q = w.byId[e.who_]
    if (e.back === undefined) { e.back = true; const at = w.flags[`at:${e.who_}`]; if (at) { q.x = at[0] * TILE; q.y = at[1] * TILE } }
    e.x = q.x; e.y = q.y
    e.k = damp(e.k ?? 0, e.pts?.length || e.hang ? 1 : 0, 9, dt)
    if (!e.pts?.length) return
    const [x, y] = e.pts[0]
    const d = Math.hypot(x - q.x, y - q.y)
    const s = e.speed * dt
    if (Math.abs(x - q.x) > 4) q.face = Math.sign(x - q.x)
    if (d <= s) { q.x = x; q.y = y; e.pts.shift(); if (!e.pts.length) { e.hang = !w.solids({ x: q.x - 4, y: q.y - 2, w: 8, h: 6 }).some(b => q.y >= b.y - 2 && q.y <= b.y + 4); w.flags[`at:${e.who_}`] = [x / TILE, y / TILE]; w.sound('land', { v: 200, surface: 'metal' }) } } else { q.x += (x - q.x) / d * s; q.y += (y - q.y) / d * s }
  },
  draw(g, e) { // a hook, a chain and a plank
    if ((e.k ?? 0) < 0.03) return
    g.globalAlpha = Math.min(1, e.k * 1.5)
    g.strokeStyle = '#1b100c'; g.lineWidth = 2.4; g.setLineDash([6, 3]); line(g, e.x + 13, 0, e.x + 13, e.y - 30); g.setLineDash([]); g.lineWidth = 2; line(g, e.x + 13, e.y - 30, e.x - 20, e.y); line(g, e.x + 13, e.y - 30, e.x + 24, e.y)
    g.fillStyle = steel(g, e.y, e.y + 7, '#8c5a3a'); rr(g, e.x - 24, e.y, 52, 7, 2); g.fill()
  },
})
/** Letter scratched into the glass of one particular lamp. */
defineEntity('scratch', {
  area: true,
  draw(g, e, w) {
    const s = lampAt(w, e.site)
    const m = w.flags[`scratch:${e.id}`]
    if (!m || s?.real?.attrs.id !== m.id || s.anim) return
    const at = s.real.geo.lamp
    const k = w.scratching?.id === m.id ? clamp((w.t - w.scratching.t) / 0.9, 0, 1) : 1
    g.translate(at.x, at.y); g.strokeStyle = '#3a1c0c'; g.lineWidth = 1.7; g.lineCap = 'round'
    if (k > 0) line(g, -3.4, -4, -3.4 + 6.8 * Math.min(1, k * 2), -4.6); if (k > 0.5) line(g, 0, -4, 0.4, -4 + 9 * (k - 0.5) * 2)
  },
})

/**
 * Numbers on brass, one to a lamp, while a plan would move them along: each leaves the hook it hangs over for the next one, and the one
 * that is left over drops. show([{n, from, to}]) starts it, with what the plan says; to = null is the one that goes.
 */
defineEntity('number-tags', {
  area: true,
  init(e, w) { e.show = list => { e.on = list.length > 0; e.list = [...list].sort((a, b) => b.n - a.n); e.c = 0; e.plan = w.ghosts[0]?.ghost } },
  update(e, dt, w) {
    if (!e.on) return
    e.c += dt
    if (e.c > 14 || (e.plan && w.ghosts[0]?.ghost !== e.plan)) { e.on = false; return }
    const k = Math.floor((e.c - 1.2) / 0.2); if (k !== e.click && k >= 0 && k < e.list.length) w.sound('tick'); e.click = k
  },
  /** Where each number is now: [tag, x, y, alpha]. The last of the row moves first, to make room. */
  spots(e, w) {
    const over = site => { const a = lampAt(w, site); return a && [a.def.x, 17.9 * TILE] }
    return e.list.map((q, i) => {
      const [x, y] = over(q.from) ?? [0, 0]; const k = smooth(clamp((e.c - 1.2 - i * 0.2) / 0.9, 0, 1)); const at = Math.min(1, e.c * 2.5) * Math.min(1, 14 - e.c)
      if (!q.to) { const f = clamp((e.c - 1.2 - i * 0.2) / 1.1, 0, 1); return [q, x + f * 26, y - Math.sin(f * 2) * 34 + f * f * 190, at * (1 - f)] }
      const [x1] = over(q.to); return [q, x + (x1 - x) * k, y - Math.sin(k * Math.PI) * 30, at]
    })
  },
  draw(g, e, w) {
    if (!e.on) return
    for (const [q, x, y, a] of ENTITIES['number-tags'].spots(e, w)) {
      if (a < 0.02) continue
      g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(Math.sin(w.t * 2 + q.n) * 0.06)
      g.strokeStyle = '#1b100c'; g.lineWidth = 2; line(g, 0, -34, 0, -17)
      g.fillStyle = '#2a170c'; dot(g, 0, 1.5, 21); g.fillStyle = linear(g, -18, -18, 18, 18, ['#ffe9b0', '#e0ae4e', '#9a6a28']); dot(g, 0, 0, 19); g.strokeStyle = '#5c3a14'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.stroke()
      g.fillStyle = '#2a170c'; g.font = '700 23px "Arial Narrow", Impact, sans-serif'; g.textAlign = 'center'; g.fillText(String(q.n), 0, 8); g.restore()
    }
  },
  lights: (e, w) => (e.on ? ENTITIES['number-tags'].spots(e, w).map(([, x, y, a]) => ({ x, y, r: 62, color: '#ffe0a0', power: 0.95 * a, glow: 0.12 })) : []),
})
