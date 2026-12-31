// Things that behave in the Module Citadel: echo levers and their slabs, people who come and go with the story, a slate that is turned
// to a window, and the evening that comes with it.
import { TILE, alpha, approach, clamp, damp, dot, line, linear, mix, poly, rr, shade, smooth } from '../../engine/util.js'
import { ENTITIES, defineEntity, test } from '../entities.js'

const px = v => v * TILE
const NOTES = [293.7, 370, 440, 587.3] // one chord, a wing at a time

// Pull a lever anywhere and the same slab moves in all four wings: a bell in each, a moment to get there, up, a moment to get off, down.
// slabs: [[x, y] where each rests, in tiles]; span, rise in tiles.
defineEntity('wing-echo', {
  area: true,
  init(e) { e.k = 0; e.t = null; e.pan = e.slabs.map(([x, y]) => ({ x: px(x), y: px(y) - 7, y0: px(y) - 7, w: px(e.span ?? 3), h: 9, oneWay: true, grab: false, surface: 'stone', dx: 0, dy: 0 })) },
  solids: e => e.pan,
  pull(e, w) { if (e.t !== null) return; e.t = 0; e.rung = 0; w.sound('thud'); w.emit('wing-echo') },
  update(e, dt, w) {
    if (e.t !== null) {
      e.t += dt
      if (e.rung < 4 && e.t > 0.15 + e.rung * 0.32) { const f = NOTES[e.rung++]; w.run([(c, g) => { if (g.audio.ready) { g.audio.tone({ f, a: 0.01, d: 1.6, v: 0.12, wet: 0.6 }); g.audio.tone({ f: f * 2, a: 0.01, d: 0.9, v: 0.04, wet: 0.6 }) } }]) }
      if (e.t > 11.5) e.t = null
    }
    const up = e.t !== null && e.t > 2.4 && e.t < 8.6
    e.k = approach(e.k, up ? 1 : 0, dt / 1.7)
    for (const p of e.pan) { const y = p.y0 - smooth(e.k) * px(e.rise); p.dy = y - p.y; p.y = y }
  },
  draw(g, e, w) {
    const { th } = w
    for (const p of e.pan) {
      // Two slim guides in the wall, a counterweight, the slab
      const top = p.y0 - px(e.rise)
      for (const x of [p.x + 5, p.x + p.w - 9]) { g.fillStyle = alpha('#5d6f80', 0.55); g.fillRect(x, top - 14, 4, p.y0 - top + 14) }
      const cy = top + (p.y0 - p.y)
      g.fillStyle = linear(g, 0, cy, 0, cy + 22, ['#7f8f9d', '#46586a']); g.fillRect(p.x + p.w / 2 - 7, cy, 14, 22); g.strokeStyle = alpha('#46586a', 0.6); g.lineWidth = 1.2; line(g, p.x + p.w / 2, top - 14, p.x + p.w / 2, cy)
      g.fillStyle = linear(g, 0, p.y, 0, p.y + 13, ['#ffffff', '#c9ced0', '#7c8995']); rr(g, p.x, p.y, p.w, 13, 2); g.fill(); g.fillStyle = '#c1121f'; g.fillRect(p.x + 6, p.y + 5, p.w - 12, 2.4)
      if (e.t !== null && e.t < 2.4) { g.fillStyle = alpha('#c1121f', 0.4 + 0.6 * Math.abs(Math.sin(e.t * 9))); g.fillRect(p.x + 6, p.y + 4, p.w - 12, 4.4) }
    }
    void th
  },
})
defineEntity('echo-lever', {
  init(e) { e.w ??= 38; e.h ??= 52 },
  update(e, dt, w) { const q = w.byId.echo; e.k = damp(e.k ?? 0, q.t !== null && q.t < 8.6 ? 1 : 0, 10, dt) },
  draw(g, e) {
    const a = -0.6 + e.k * 1.2; const tip = [e.x + Math.sin(a) * 28, e.y - 10 - Math.cos(a) * 28]
    g.strokeStyle = '#3f5163'; g.lineWidth = 4; g.lineCap = 'round'; line(g, e.x, e.y - 10, ...tip); g.fillStyle = '#c1121f'; dot(g, ...tip, 5.4); g.fillStyle = '#ff8a86'; dot(g, tip[0] - 1.6, tip[1] - 1.8, 1.7)
    g.fillStyle = linear(g, 0, e.y - 14, 0, e.y, ['#f6f3ec', '#8d9aa5']); rr(g, e.x - 16, e.y - 13, 32, 13, 3); g.fill(); g.fillStyle = '#46586a'; for (let i = 0; i < 4; i++) dot(g, e.x - 9 + i * 6, e.y - 5, 1.4)
  },
  prompt: (e, w) => (w.byId.echo.t === null ? 'Pull' : null),
  use(e, w) { ENTITIES['wing-echo'].pull(w.byId.echo, w); if (e.do) w.run(e.do) },
})

// Somebody who is only here for part of the story. `from`, `until`: conditions; spots: [{when, x, y, face}], the last that holds is where they are
// (they walk there if it is on the same floor and near).
defineEntity('guest', {
  ...ENTITIES.npc,
  init(e, w) { ENTITIES.npc.init(e, w); e.spots = e.spots?.map(s => ({ ...s, x: px(s.x), y: px(s.y) })) },
  hidden: (e, w) => !(test(e.from, w) && !(e.until !== undefined && test(e.until, w))),
  update(e, dt, w) {
    const s = e.spots?.findLast(q => test(q.when, w))
    if (s && s !== e.at) { if (w.t > 1 && Math.abs(s.y - e.y) < 4 && Math.abs(s.x - e.x) < px(14) && !s.cut) e.walkTo = s.x; else { e.x = s.x; e.y = s.y; delete e.walkTo } e.at = s; if (s.face) e.face = s.face }
    ENTITIES.npc.update(e, dt, w)
    if (w.gaze && e.walkTo === undefined) e.face = w.gaze // something worth turning round for
    if (e.k !== 1) e.k = Math.min(1, (e.k ?? (w.t < 1 ? 1 : 0)) + dt * 2.2)
  },
  draw(g, e, w) { g.globalAlpha = e.k ?? 1; ENTITIES.npc.draw(g, e, w) },
  prompt: (e, w) => (e.mute && test(e.mute, w) ? null : ENTITIES.npc.prompt(e, w)),
})

// The slate on its stand at the end of the terrace. Once Nib has said what the light was, it can be turned to face it.
defineEntity('turning-slate', {
  init(e) { e.w ??= 60; e.h ??= 64; e.k = null },
  hidden: (e, w) => !w.flags[e.from],
  update(e, dt, w) { const on = !!w.flags[e.flag]; e.k = approach(e.k ?? (on ? 1 : 0), on ? 1 : 0, dt / 1.8) },
  draw(g, e, w) {
    const q = smooth(e.k ?? 0); const s = 1 - 2 * q // turns about its foot: it faced the room, it ends up facing the window
    const lit = clamp((q - 0.5) * 2, 0, 1)
    g.fillStyle = '#33424f'; poly(g, [[e.x - 13, e.y], [e.x - 4, e.y - 8], [e.x - 3, e.y - 34], [e.x + 3, e.y - 34], [e.x + 4, e.y - 8], [e.x + 13, e.y]]); g.fill()
    g.save(); g.translate(e.x, e.y - 48); g.scale(Math.abs(s) < 0.12 ? 0.12 : Math.abs(s), 1)
    g.fillStyle = '#161d27'; rr(g, -25, -18, 50, 35, 4); g.fill(); g.strokeStyle = mix('#5b6f82', '#ffd98a', lit); g.lineWidth = 1.6; g.stroke()
    if (s > 0) { g.fillStyle = '#0c2a2f'; g.fillRect(-20, -13, 40, 25); g.fillStyle = '#7ff0e0'; for (let i = 0; i < 4; i++) g.fillRect(-16, -9 + i * 5, 12 + (i * 11) % 18, 1.8) } else { g.fillStyle = linear(g, 25, 0, -25, 0, [alpha('#ffdf9a', 0.75 * lit), alpha('#ffdf9a', 0)]); rr(g, -24, -17, 48, 33, 3); g.fill() }
    g.restore()
  },
  light: e => ({ x: e.x, y: e.y - 48, r: 90 + 60 * (e.k ?? 0), color: mix('#4fe3d0', '#ffd98a', smooth(e.k ?? 0)), power: 0.8, glow: 0.6 }),
  prompt: (e, w) => (w.flags[e.flag] ? null : e.label),
  use(e, w) { if (w.flags[e.flag]) return; w.setFlag(e.flag); w.sound('cloth'); w.run(e.do) },
})
// Evening. While its flag holds the day goes out of the place, slowly; after the turn the far light has the terrace to itself.
defineEntity('evening', {
  area: true,
  init(e, w) { e.day = w.th.darkness; e.k = null },
  update(e, dt, w) { const on = w.flags[e.flag] ? 1 : 0; e.k = approach(e.k ?? on, on, dt / 7); w.dusk = smooth(e.k); w.th.darkness = e.day + (e.dark ?? 0.5) * w.dusk },
})
// A sheet that slides out of a tube and comes down by itself. x, y: where it lands.
defineEntity('falling-paper', {
  area: true,
  update(e, dt, w) { if (w.flags[e.flag] && !(e.done ??= w.t < 1)) e.t = (e.t ?? 0) + dt },
  draw(g, e, w) {
    if (!w.flags[e.flag]) return
    const k = clamp((e.t ?? 9) / 2.6, 0, 1); const y = e.y - px(e.drop) * (1 - k) ** 1.3; const x = e.x + Math.sin(k * 9) * 26 * (1 - k)
    g.translate(x, y - 3); g.rotate(Math.sin(k * 9 + 1) * 0.6 * (1 - k)); g.fillStyle = '#fbf6e6'; poly(g, [[-13, -5], [13, -6], [14, 3], [-12, 4]]); g.fill(); g.strokeStyle = '#8b9aa5'; g.lineWidth = 0.9; g.stroke(); g.fillStyle = '#2d3e50'; g.fillRect(-9, -3, 16, 0.9); g.fillRect(-9, -0.6, 12, 0.9); g.fillStyle = '#b5533c'; dot(g, 9, 0.6, 1.8)
  },
})
export { shade }
/** The walkable top of a gate's road: the gate itself is what one sees. */
defineEntity('road-deck', { ...ENTITIES.ledge, draw() {} })
/** The way onto the terrace: a white gatehouse and an iron grille, let up when all of the road is there. */
defineEntity('portcullis', { ...ENTITIES.door, draw(g, e) {
  const [x, top] = [e.x - e.w / 2, e.y - e.h + 26]; const y = e.solid.y
  g.save(); g.beginPath(); g.rect(x - 8, top - 6, e.w + 16, e.y - top + 6); g.clip(); g.fillStyle = 'rgba(30,42,56,.3)'; g.fillRect(x - 8, top - 6, e.w + 16, e.h)
  g.strokeStyle = '#33424f'; g.lineWidth = 3.4; for (let i = 0; i < 4; i++) line(g, x - 1 + i * 11.3, y, x - 1 + i * 11.3, y + e.h - 7); g.lineWidth = 2.6; for (let i = 14; i < e.h - 8; i += 22) line(g, x - 8, y + i, x + e.w + 8, y + i); g.fillStyle = '#33424f'; for (let i = 0; i < 4; i++) poly(g, [[x - 4 + i * 11.3, y + e.h - 9], [x + 2 + i * 11.3, y + e.h - 9], [x - 1 + i * 11.3, y + e.h]]), g.fill(); g.restore()
  for (const d of [-1, 1]) { const c = e.x + d * (e.w / 2 + 15); g.fillStyle = linear(g, c - 9, 0, c + 9, 0, ['#c3cbd0', '#ffffff', '#98a5ae']); g.fillRect(c - 8, top - 8, 16, e.y - top + 8); g.fillStyle = '#f4f1ea'; g.fillRect(c - 12, e.y - 11, 24, 11); g.fillRect(c - 12, top - 6, 24, 8) }
  g.fillStyle = linear(g, 0, top - 32, 0, top - 4, ['#ffffff', '#b8c2c9']); g.fillRect(x - 32, top - 26, e.w + 64, 21); g.fillStyle = '#f4f1ea'; g.fillRect(x - 37, top - 33, e.w + 74, 8); poly(g, [[x - 26, top - 33], [e.x, top - 56], [x + e.w + 26, top - 33]]); g.fill(); g.fillStyle = '#c1121f'; poly(g, [[e.x - 8, top - 27], [e.x + 8, top - 27], [e.x + 4, top - 5], [e.x - 4, top - 5]]); g.fill()
  g.fillStyle = e.k > 0.5 ? '#7fe0a0' : '#e0604a'; dot(g, e.x, top - 40, 2.6)
} })
