// Things that behave in the Statekeeper's Library: the shelves that trade places, the stillness of the air, and the front desk.
import { alpha, damp, linear, mix, rng, rr, shade } from '../../engine/util.js'
import { answered, books } from '../art/ch05.js'
import { ENTITIES, defineEntity } from '../entities.js'

// Two sets of shelves swap on every jump. `set` 0 is out while the number of jumps is even, 1 while it is odd. x, y = top left; w wide.
const SETS = [{ body: '#8f4433', spines: ['#b5533c', '#8f4433', '#c9a08c', '#6d3329'] }, { body: '#4a6478', spines: ['#7f9db0', '#4a6478', '#c9d6df', '#33495a'] }]
defineEntity('trade-shelf', {
  init(e) { e.w ??= 96; e.solid = { x: e.x, y: e.y, w: e.w, h: 8, oneWay: true, grab: true, surface: 'wood' }; e.k = e.set ? 0 : 1; e.on = !e.set },
  solids: e => (e.on ? [e.solid] : []),
  update(e, dt, w) {
    const on = w.jumps % 2 === e.set
    if (on !== e.on) { e.on = on; if (on && Math.abs(w.player.cx - e.x) < 420 && Math.abs(w.player.feet - e.y) < 420) { w.bursts.motes(e.x, e.y - 6, e.w, 16, 5, '#eef5f8', 0.7); if (e.lead) w.sound('cloth') } }
    e.k = damp(e.k, on ? 1 : 0, 15, dt)
    // It helps a jump that is a little short, but it never pulls back somebody who walks off its end.
    if (!on) e.solid.grab = true; else if (w.player.ground === e.solid) e.solid.grab = false
  },
  draw(g, e, w) {
    const { th } = w; const S = SETS[e.set]; const { k } = e; const cx = e.x + e.w / 2
    // The slot in the wall is always there: that is where this one will be after the next jump.
    g.strokeStyle = alpha(S.spines[0], 0.55 - 0.35 * k); g.lineWidth = 1.4; g.setLineDash([5, 5]); g.strokeRect(e.x + 1, e.y + 1, e.w - 2, 34); g.setLineDash([])
    if (k < 0.03) return
    g.globalAlpha = k; g.translate(cx, e.y); g.scale(0.55 + 0.45 * k, 1); g.translate(-cx, -e.y)
    g.fillStyle = shade(S.body, -0.72); g.fillRect(e.x + 3, e.y + 6, e.w - 6, 28)
    books(g, rng(e.x + e.y), e.x + 6, e.x + e.w - 6, e.y + 32, 20, S.spines, 0.95)
    g.fillStyle = linear(g, 0, e.y, 0, e.y + 8, [mix(S.body, th.pale, 0.55), shade(S.body, -0.1)]); rr(g, e.x, e.y, e.w, 8, 1.5); g.fill(); g.fillStyle = alpha('#ffffff', 0.85); g.fillRect(e.x + 1, e.y, e.w - 2, 1.4)
    g.fillStyle = shade(S.body, -0.2); g.fillRect(e.x, e.y + 32, e.w, 4); for (const x of [e.x, e.x + e.w - 4]) g.fillRect(x, e.y + 6, 4, 28)
  },
})

// The books that held the stair up. When it is pulled down they end in a heap beside it: a way back over for whoever fell on the far side.
defineEntity('book-heap', {
  init(e) { e.solid = { x: e.x, y: e.y - 64, w: 62, h: 8, oneWay: true, surface: 'wood' }; e.k = 0 },
  solids: e => (e.on ? [e.solid] : []),
  update(e, dt, w) { const s = w.sockets.find(q => q.site === e.site); const on = !s.anim && (s.real?.shape.h ?? 0) < 6; if (on && !e.on && w.t > 0.5) { w.sound('thud'); w.bursts.dust(e.x + 30, e.y, 14, '#c9d6df', 1.4) } e.on = on; e.k = damp(e.k, on ? 1 : 0, 7, dt) },
  draw(g, e, w) {
    if (e.k < 0.02) return
    const r = rng('heap')
    g.beginPath(); g.rect(e.x - 40, e.y - 90, 150, 90); g.clip(); g.translate(0, (1 - e.k) * 60)
    for (let y = e.y; y > e.y - 62; y -= 8) { const k = (e.y - y) / 62; for (let x = e.x - 14 * (1 - k); x < e.x + 60 + 14 * (1 - k) - 10;) { const bw = r.range(18, 30); const c = r.pick(['#4a5d6b', '#8f4433', '#6c7f8b', '#5b4a45', '#a99f8c', '#38495a']); g.fillStyle = linear(g, 0, y - 8, 0, y, [shade(c, 0.12), shade(c, -0.45)]); g.fillRect(x, y - 8, bw, 7.4); g.fillStyle = alpha(w.th.pale, 0.5); g.fillRect(x + 1, y - 6.4, 2, 4.4); x += bw + 1 } }
    g.fillStyle = alpha('#ffffff', 0.7); g.fillRect(e.x, e.y - 64, 62, 1.4)
  },
})

// Dust hangs where it hung eleven years ago. When Ottoline has answered, it falls.
defineEntity('stillness', {
  area: true,
  update(e, dt, w) {
    const W = w.weather
    if (!W) return
    if (answered(w)) { if (!e.go) { e.go = true; for (const p of W.items) p.v = 9 + Math.abs(p.v) * 5; W.d.sway = 16 } return }
    e.at ??= W.t; W.t = e.at - dt // the world adds dt again this very step
  },
})

// Somebody on a chair: an npc of whom only the part above the seat shows, until they get up.
defineEntity('seated', { ...ENTITIES.npc, draw(g, e, w) { g.beginPath(); g.rect(e.x - 60, e.y - 140, 120, e.sunk < -1 ? 140 - 30 - e.sunk : 144); g.clip(); ENTITIES.npc.draw(g, e, w) } })
// The desk stands in front of the Statekeeper, the glowing prompt on it. `npc` sits behind it until the flag `up` is set.
const LINES = ['Plan: 449 to add, 0 to change,', '0 to destroy.', '', 'Do you want to perform', 'these actions?', '']
defineEntity('front-desk', {
  update(e, dt, w) {
    const n = w.byId[e.npc]
    e.seat ??= n.y
    const up = !!w.flags[e.up]
    n.sunk = damp(n.sunk ?? -15, up ? 0 : -15, 3, dt); n.y = e.seat + n.sunk
    if (!up) { n.watch = false; n.face = Math.abs(w.player.cx - n.x) < 150 && w.speaking ? Math.sign(w.player.cx - n.x) || 1 : 1 } else n.watch = true
    if (w.flags['ch5.typing']) e.t = (e.t ?? 0) + dt
  },
  draw(g, e, w) {
    const { x, y } = e; const { th, t } = w; const c = th.wood
    // top, front, brass rail
    g.fillStyle = linear(g, 0, y - 30, 0, y, [shade(c, 0.06), shade(c, -0.5)]); rr(g, x - 66, y - 27, 132, 27, 2); g.fill()
    for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.2; g.strokeRect(x - 60 + i * 31, y - 20, 26, 15); g.strokeStyle = alpha(th.pale, 0.14); g.strokeRect(x - 59 + i * 31, y - 19, 26, 15) }
    g.fillStyle = linear(g, 0, y - 33, 0, y - 26, [mix(c, th.pale, 0.42), shade(c, -0.1)]); rr(g, x - 71, y - 33, 142, 7, 2); g.fill(); g.fillStyle = alpha('#fff', 0.55); g.fillRect(x - 70, y - 33, 140, 1.2)
    // her cup, worn thin on one side; papers; the pen
    g.fillStyle = '#eef1f3'; g.beginPath(); g.moveTo(x - 58, y - 42); g.lineTo(x - 47, y - 42); g.quadraticCurveTo(x - 47, y - 33, x - 52, y - 33); g.quadraticCurveTo(x - 58, y - 33, x - 58, y - 42); g.fill(); g.strokeStyle = '#aebac2'; g.lineWidth = 1.3; g.beginPath(); g.arc(x - 59.5, y - 38, 2.6, 1.4, 4.9); g.stroke()
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#dfe5e4' : '#c6d0d3'; g.fillRect(x - 38 + (i % 3), y - 35 - i * 1.6, 25, 1.6) }
    // The old screen, turned to us; one line has burned in
    const sx = x + 30; const sy = y - 33; const off = answered(w)
    g.fillStyle = shade(th.metal, -0.45); rr(g, sx - 14, sy - 6, 28, 6, 2); g.fill(); g.fillStyle = linear(g, 0, sy - 72, 0, sy - 5, [shade(th.metal, 0.12), shade(th.metal, -0.5)]); rr(g, sx - 48, sy - 71, 96, 66, 6); g.fill(); g.strokeStyle = alpha(th.pale, 0.3); g.lineWidth = 1; g.stroke()
    g.fillStyle = off ? '#0e1a1e' : linear(g, 0, sy - 66, 0, sy - 12, ['#123a3e', '#0b2529']); rr(g, sx - 43, sy - 66, 86, 54, 4); g.fill()
    g.save(); g.clip(); g.font = '600 5.1px ui-monospace, Menlo, monospace'; g.textAlign = 'left'; g.fillStyle = alpha('#9ff5ea', off ? 0.3 : 0.85); LINES.forEach((l, i) => g.fillText(l, sx - 40, sy - 58 + i * 6.2))
    const typed = 'no'.slice(0, Math.floor((e.t ?? (off ? 9 : 0)) / 0.9))
    g.font = '700 7.4px ui-monospace, Menlo, monospace'; if (!off) { g.shadowColor = '#7ff0e0'; g.shadowBlur = 7 } g.fillStyle = off ? alpha('#d9fff8', 0.5) : '#d9fff8'; g.fillText(`Enter a value: ${typed}${!off && Math.sin(t * 5) > 0 ? '\u2588' : ''}`, sx - 40, sy - 19); g.restore()
  },
  lights: (e, w) => [{ x: e.x + 30, y: e.y - 70, r: answered(w) ? 80 : 190, color: '#7ff0e0', power: answered(w) ? 0.35 : 0.8, glow: answered(w) ? 0.15 : 0.5 }, { x: e.x - 20, y: e.y - 60, r: 130, color: answered(w) ? '#ffe3a8' : '#c9d6df', power: 0.6, glow: 0.2 }],
})
