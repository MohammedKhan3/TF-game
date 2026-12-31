// Things that behave in the Dependency Mines: counterweight buckets, water that leaves (and comes back), cables that are drawn from the book,
// a lift that will not move on a slack one, and Rusk, who is always there before you.
import { cabled, pumped } from '../../content/configs/geometry.js'
import { TAU, TILE, alpha, approach, damp, dot, line, linear, mix, overlap, poly, rr, shade, smooth } from '../../engine/util.js'
import { drawPerson } from '../art/people.js'
import { gear } from '../art/props.js'
import { ENTITIES, defineEntity } from '../entities.js'

const px = v => v * TILE
const RISE = 24 * TILE // height of the landing above the bottom of the shaft
const lift = w => w.sockets.find(s => s.type === 'reach_lift')
const book = w => w.session.ws.mine

// Two buckets on one chain. Whoever steps into one takes it to the other end, and the other comes the other way. x = middle of the shaft; top, foot in px.
defineEntity('buckets', {
  init(e) { e.top = px(e.top); e.foot = px(e.foot); e.k = 0; e.v = 0; e.goal = 0; e.pan = [-1, 1].map(d => ({ x: e.x + d * 34 - 30, y: 0, w: 60, h: 10, oneWay: true, grab: false, surface: 'metal', dx: 0, dy: 0 })); this.set(e) },
  set(e) { e.pan[0].y = e.top + (e.foot - e.top) * e.k; e.pan[1].y = e.foot - (e.foot - e.top) * e.k },
  solids: e => e.pan,
  update(e, dt, w) {
    const [a, b] = e.pan; const was = [a.y, b.y]
    const on = e.pan.indexOf(w.player.ground)
    e.held = on >= 0 && on === e.last ? (e.held ?? 0) + dt : 0; if (on < 0) e.sent = false; e.last = on
    if (on >= 0 && e.held > 0.3 && !e.sent) { e.sent = true; e.goal = on ? (b.y < (e.top + e.foot) / 2 ? 0 : 1) : a.y < (e.top + e.foot) / 2 ? 1 : 0; w.sound('thud') }
    const left = Math.abs(e.goal - e.k) * (e.foot - e.top)
    e.v = approach(e.v, left < 40 ? 45 : 170, 190 * dt); if (left < 0.5) e.v = 0
    e.k = approach(e.k, e.goal, e.v * dt / (e.foot - e.top)); this.set(e)
    a.dy = a.y - was[0]; b.dy = b.y - was[1]
    if (Math.abs(a.dy) > 0.01 && Math.floor(a.y / 48) !== Math.floor(was[0] / 48)) w.sound('lock', { k: 0.6 })
  },
  draw(g, e, w) {
    const { th } = w; const y0 = e.top - 176
    g.fillStyle = linear(g, 0, y0 - 14, 0, y0, [shade(th.wood, 0.15), shade(th.wood, -0.45)]); g.fillRect(e.x - 76, y0 - 14, 152, 13)
    for (const d of [-1, 1]) gear(g, e.x + d * 34, y0 + 10, 13, 9, d * e.k * 30, mix(th.metal, '#ffb45e', 0.3))
    for (const p of e.pan) {
      const cx = p.x + p.w / 2
      g.strokeStyle = shade(th.metal, 0.25); g.lineWidth = 1.7; for (let y = y0 + 22 + ((p.y - y0) % 9); y < p.y - 58; y += 9) { g.beginPath(); g.ellipse(cx, y, 1.8, 4.6, 0, 0, TAU); g.stroke() }
      g.lineWidth = 2; line(g, cx, p.y - 58, p.x + 4, p.y - 22); line(g, cx, p.y - 58, p.x + p.w - 4, p.y - 22)
      g.fillStyle = linear(g, p.x, 0, p.x + p.w, 0, [shade(th.metal, -0.5), mix(th.metal, '#c97b2a', 0.4), shade(th.metal, -0.55)]); poly(g, [[p.x, p.y + 2], [p.x + p.w, p.y + 2], [p.x + p.w - 8, p.y + 26], [p.x + 8, p.y + 26]]); g.fill()
      g.strokeStyle = shade(th.metal, 0.1); g.lineWidth = 2.4; line(g, p.x + 1, p.y, p.x + 3, p.y - 23); line(g, p.x + p.w - 1, p.y, p.x + p.w - 3, p.y - 23)
      g.fillStyle = shade(th.metal, 0.3); rr(g, p.x - 2, p.y, p.w + 4, 5, 2); g.fill()
    }
  },
  lights: e => e.pan.map(p => ({ x: p.x + p.w / 2, y: p.y - 30, r: 100, color: '#ffb45e', power: 0.6, glow: 0.3 })),
})

// Standing water in a shaft. It goes when the pumps can keep up, and you can watch it go. Cold: it sends you back to the last lamp.
defineEntity('sump-water', {
  area: true,
  init(e) { e.k = null },
  update(e, dt, w) {
    const dry = pumped(w.session.cloud, e.shaft); e.k ??= dry ? 0 : 1
    const pump = w.sockets.find(s => s.type === 'reach_pump' && s.site === e.shaft)
    if (dry ? e.k > 0 && !pump?.anim : e.k < 1) { e.k = approach(e.k, dry ? 0 : 1, dt / (e.time ?? 2.4)); if (Math.random() < 0.25) w.bursts.motes(e.x, e.y + e.h * (1 - e.k), e.w, 6, 1, '#a8e6e2') ; if (!e.told) { e.told = true; w.sound('splash') } } else e.told = false
    if (e.k > 0.12 && overlap(w.player, { x: e.x + 4, y: e.y + e.h * (1 - e.k) + 6, w: e.w - 8, h: e.h * e.k - 6 })) w.fall('cold')
  },
  draw(g, e, w) { if (e.k > 0.004) w.drawWater(g, { x: e.x, y: e.y + e.h * (1 - e.k), w: e.w, h: e.h * e.k }) },
  light: e => (e.k > 0.05 ? { x: e.x + e.w / 2, y: e.y + e.h * (1 - e.k) + 20, r: Math.min(260, e.w * 0.9), color: '#5fd0c5', power: 0.6 * e.k, glow: 0.35 } : null),
})
// The sluice into the shaft: shut while there is lake behind it.
defineEntity('sluice', {
  init(e) { e.k = 0; e.solid = { x: e.x, y: e.y - e.h, w: e.w, h: e.h, surface: 'metal' } },
  solids: e => (e.k < 0.8 ? [e.solid] : []),
  update(e, dt, w) { const o = w.byId[e.water].k < 0.04; if (o && !e.was && w.t > 0.5) w.sound('thud'); e.was = o; e.k = damp(e.k, o ? 1 : 0, 3, dt); e.solid.y = e.y - e.h - e.k * e.h * 0.94 },
  draw(g, e, w) {
    const { th } = w; const c = mix(th.metal, '#5fa8a4', 0.3); const y = e.solid.y
    g.beginPath(); g.rect(e.x - 10, e.y - e.h - 12, e.w + 20, e.h + 12); g.clip()
    g.fillStyle = linear(g, e.x, 0, e.x + e.w, 0, [shade(c, -0.4), shade(c, 0.2), shade(c, -0.5)]); g.fillRect(e.x, y, e.w, e.h); g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 14; i < e.h; i += 28) g.fillRect(e.x, y + i, e.w, 2)
    if (e.k < 0.5) { g.fillStyle = alpha('#a8e6e2', 0.8); for (let i = 0; i < 3; i++) { const q = (w.t * 1.3 + i * 0.37) % 1; dot(g, e.x - 2 - q * 7, e.y - 70 + i * 22 + q * q * 40, 1.6) } }
    g.fillStyle = e.k > 0.5 ? '#7fe0a0' : '#e0604a'; dot(g, e.x + e.w / 2, e.y - e.h - 5, 3)
  },
})

// Cables follow the book: one for every dependency that is written down between things that stand here. Taut and lit, or slack and dark.
const LINKS = [
  { a: 'reach_pump@upper-sump', b: 'reach_main@feeder', type: 'reach_pump', on: 'reach_main', from: [18.9, 41.8], to: [16.4, 42.6], sag: 10 },
  { a: 'reach_lift@main-shaft', b: 'reach_pump@main-shaft', type: 'reach_lift', on: 'reach_pump', from: [35.6, 64.9], to: [35.6, 45.2], sag: 34, wall: true },
]
defineEntity('cables', {
  update(e, dt, w) {
    e.k ??= LINKS.map(() => 0); e.up = []
    LINKS.forEach((l, i) => { const both = [l.a, l.b].every(id => w.sockets.find(s => s.id === id || `${s.type}@${s.site}` === id)?.solid && w.sockets.some(s => `${s.type}@${s.site}` === id && s.real)); const taut = both && cabled(book(w), l.type, l.on); e.up[i] = both; if (taut && e.k[i] < 0.02 && w.t > 1) { w.sound('lock', { k: 1.6 }); w.bursts.sparks(px(l.from[0]), px(l.from[1]), 14, '#9ff5ea', 0.8) } e.k[i] = damp(e.k[i], taut ? 1 : 0, taut ? 9 : 3, dt) })
    e.taut = e.k[1] > 0.5
    const s = lift(w); const r = s?.real?.e
    if (!r) { e.stop = null; return }
    // The winch: it halts at the landing on its way to anything higher, and comes to whoever waits at the shaft.
    const travel = s.real.geo.travel; const p = w.player; const on = p.ground === s.real.geo.deck
    r.braked = !cabled(book(w), 'reach_lift', 'reach_pump') || (on && !r.moving && Math.abs(p.cx - s.real.e.x) > 40) // it leaves with somebody who stands in the middle
    const stops = [0, RISE, travel].filter((q, i, l) => q <= travel && l.indexOf(q) === i)
    if (on && !e.on) e.fresh = true; e.on = on
    if (on && r.rode && e.fresh) { e.fresh = false; const i = stops.findIndex(q => Math.abs(q - r.pos) < 6); if (i >= 0) { r.goal = i === 0 ? stops[1] ?? 0 : i < stops.length - 1 && !w.flags['spot:pipe'] ? stops[i + 1] : i === stops.length - 1 && i > 1 ? stops[1] : 0 } }
    if (!on && p.grounded && Math.abs(p.cx - px(38)) < px(5) && !r.moving) { const near = stops.find(q => Math.abs(px(70) - q - p.feet) < 10 && Math.abs(q - r.pos) > 6); e.wait = near === undefined ? 0 : (e.wait ?? 0) + dt; if (e.wait > 0.7) { e.wait = 0; r.goal = near } } else e.wait = 0
  },
  draw(g, e, w) {
    LINKS.forEach((l, i) => {
      if (!e.up?.[i]) return
      const k = e.k[i]; const [x0, y0] = l.from.map(px); const [x1, y1] = l.to.map(px); const tight = smooth(k); const sag = l.sag * (1 - tight) + Math.sin(w.t * 26) * 1.4 * tight * Math.max(0, 1 - tight)
      const path = () => { g.beginPath(); g.moveTo(x0, y0); if (l.wall) g.bezierCurveTo(x0 - sag * 1.4, y0 - (y0 - y1) * 0.2, x1 - sag * 1.1, y1 + (y0 - y1) * 0.35, x1, y1); else g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1); if (l.wall) g.lineTo(px(38), px(44.4)) }
      g.lineCap = 'round'; path(); g.strokeStyle = '#0b0807'; g.lineWidth = 6; g.stroke(); path(); g.strokeStyle = mix('#55453a', '#5fd0c5', tight); g.lineWidth = 3; g.stroke()
      if (tight > 0.3) { g.save(); g.globalCompositeOperation = 'lighter'; path(); g.strokeStyle = alpha('#9ff5ea', 0.3 * tight); g.lineWidth = 8; g.stroke(); path(); g.setLineDash([10, 34]); g.lineDashOffset = -w.t * 60; g.strokeStyle = alpha('#e6fffb', 0.9 * tight); g.lineWidth = 1.8; g.stroke(); g.restore() }
      for (const [x, y] of [[x0, y0], [x1, y1]]) { g.fillStyle = shade(w.th.metal, 0.1); dot(g, x, y, 5); g.fillStyle = tight > 0.5 ? '#d9fff8' : '#1c1512'; dot(g, x, y, 2.4) }
    })
  },
  lights: (e, w) => LINKS.flatMap((l, i) => ((e.k?.[i] ?? 0) > 0.1 && e.up[i] ? [0.05, 0.35, 0.65, 0.95].map(q => ({ x: px(l.from[0] + (l.to[0] - l.from[0]) * q), y: px(l.from[1] + (l.to[1] - l.from[1]) * q), r: 90, color: '#5fd0c5', power: 0.6 * e.k[i], glow: 0.4 })) : [])),
})

// The way out: once the scaffolds are down the mine takes its water back, slower than anybody walks. x, y, w, h = the most it will ever fill.
defineEntity('returning', {
  area: true,
  update(e, dt, w) {
    if (!w.flags['ch6.rise']) return
    if (w.t >= 1 && (e.late = (e.late ?? 0) + dt) < (e.delay ?? 0)) return
    e.k = Math.min(1, (e.k ?? (w.t < 1 ? 1 : e.from ?? 0)) + dt * 1.2 * TILE / e.h)
    if (!e.zone) { e.zone = { x: e.x, y: e.y + e.h, w: e.w, h: 0 }; w.waterZones.push(e.zone) }
    e.zone.y = e.y + e.h * (1 - e.k); e.zone.h = e.h * e.k
    if (e.k < 1 && !e.delay) { if (Math.random() < 0.12) w.bursts.splash(e.x + Math.random() * e.w, e.zone.y, 5); e.n = (e.n ?? 0) + dt; if (e.n > 2.2) { e.n = 0; w.camera.kick(0.16); w.sound('thud'); w.bursts.dust(w.player.cx + (Math.random() - 0.5) * 420, w.player.feet - 330, 6, '#6b5a4c') } }
  },
  light: e => (e.zone ? { x: e.x + e.w / 2, y: e.zone.y, r: 300, color: '#5fd0c5', power: 0.6, glow: 0.35 } : null),
})

// Rusk gets about by ways of her own: she stands at the last station whose flag is set. On the old floor she needs the floor.
defineEntity('crew', {
  update(e, dt, w) {
    const n = w.byId[e.npc]; const at = e.stations.findLast(s => !s.flag || w.flags[s.flag])
    if (at !== e.at) { e.at = at; if (at.walk && w.t > 1) n.walkTo = px(at.x); else { n.x = px(at.x); delete n.walkTo } n.y = px(at.y); e.v = 0 }
    if (at.floor) { const s = w.sockets.find(q => q.site === at.floor); const down = !s?.solid || (s.real.shape.w ?? 0) < n.x / TILE - 41; const goal = px(down ? at.below : at.y); if (n.y < goal) { e.v = (e.v ?? 0) + 1100 * dt; n.y = Math.min(goal, n.y + e.v * dt); if (n.y === goal) w.bursts.dust(n.x, n.y, 8) } else { e.v = 0; n.y = goal } }
  },
})
// She carries a very large spanner.
defineEntity('spanner-npc', { ...ENTITIES.npc, draw(g, e, w) {
  const f = e.face; g.save(); g.translate(e.x - f * 11, e.y - 30); g.rotate(f * (0.5 + Math.sin(w.t * 1.4) * 0.03)); g.strokeStyle = '#3a312b'; g.lineWidth = 6; g.lineCap = 'round'; line(g, 0, 16, 0, -26); g.strokeStyle = '#b8a894'; g.lineWidth = 3.4; line(g, 0, 16, 0, -26); g.beginPath(); g.arc(0, -32, 7, 0.9, TAU + 0.2 - 1.9 + 1.4); g.stroke(); g.restore()
  if (w.th) drawPerson(g, e.who, e.x, e.y + (e.walkTo !== undefined ? -Math.abs(Math.sin(w.t * 9)) * 2 : 0), { t: w.t + e.x, face: e.face, talk: e.talkT, pose: e.pose })
} })
