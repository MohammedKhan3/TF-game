// Entity registry. Every entity is {id, type, x, y (foot, px), ...data}. Handlers:
//   init(e, w)  update(e, dt, w)  draw(g, e, w)  front(g, e, w)  light(e, w)  solids(e)  prompt(e, w) -> text | null  use(e, w)
// New kinds are added with defineEntity(); level files refer to them by type.
import { TAU, TILE, alpha, approach, clamp, damp, dot, glow, line, linear, mix, overlap, poly, rr, shade, smooth } from '../engine/util.js'
import { drawPerson, PEOPLE } from './art/people.js'
import { PROPS, gear } from './art/props.js'
import { paintLadder, paintOneWay } from './art/terrain.js'

export const ENTITIES = {}
export function defineEntity(type, h) { ENTITIES[type] = h }
const rect = e => ({ x: e.x - (e.w ?? 32) / 2, y: e.y - (e.h ?? 48), w: e.w ?? 32, h: e.h ?? 48 })
const steel = (g, y0, y1, c) => linear(g, 0, y0, 0, y1, [shade(c, 0.28), c, shade(c, -0.45)])
/** Conditions in data may be a function (ctx), a flag name, or '!flag'. */
export const test = (cond, w) => (cond === undefined ? true : typeof cond === 'function' ? !!cond(w.ctx()) : cond[0] === '!' ? !w.flags[cond.slice(1)] : !!w.flags[cond])

/** Someone to talk to. talk: id of a dialogue, or [{if, say}] where the first match wins; barks: [ids] when near. */
defineEntity('npc', {
  init(e) { e.face ??= -1; e.w ??= 40; e.h ??= 60; e.home = e.x },
  update(e, dt, w) {
    const d = w.player.cx - e.x
    if (Math.abs(d) < 220 && e.watch !== false) e.face = d > 0 ? 1 : -1
    e.talkT = damp(e.talkT ?? 0, w.speaking === e.who ? 1 : 0, 12, dt)
    if (e.walkTo !== undefined) { const s = Math.sign(e.walkTo - e.x); e.x = approach(e.x, e.walkTo, 70 * dt); e.face = s || e.face; if (e.x === e.walkTo) delete e.walkTo }
  },
  draw(g, e, w) { drawPerson(g, e.who, e.x, e.y + (e.walkTo !== undefined ? -Math.abs(Math.sin(w.t * 9)) * 2 : 0), { t: w.t + e.x, face: e.face, talk: e.talkT, pose: e.pose }) },
  light: e => ({ x: e.x, y: e.y - 34, r: 95, color: PEOPLE[e.who]?.color ?? '#ffffff', power: 0.45, glow: 0.35 }),
  prompt: e => (e.talk || e.do ? e.label ?? `Talk to ${PEOPLE[e.who]?.name.split(' ')[0]}` : null),
  use(e, w) { w.emit(`talk:${e.id}`, { entity: e }); if (e.do) w.run(e.do); else w.talk(e.talk) },
})
/** Anything to look at. say: dialogue id(s) or do: [actions]; prop: optional decor type drawn at the spot. */
defineEntity('inspect', {
  init(e) { e.w ??= 44; e.h ??= 56 },
  draw(g, e, w) {
    if (!e.seen && w.nearest !== e && !e.quiet && test(e.when, w)) { const k = 0.5 + 0.5 * Math.sin(w.t * 2.6 + e.x); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - (e.eye ?? 24), 15 + k * 5, w.th.light, 0.5); g.restore() }
  },
  prompt: e => (e.say || e.do ? e.label ?? 'Look' : null),
  use(e, w) { e.seen = true; w.emit(`inspect:${e.id}`, { entity: e }); if (e.say) w.talk(e.say); if (e.do) w.run(e.do) },
})
/** A desk terminal or slate dock: opens the slate on a workspace. scripted: `do` opens it itself ({slate, from}). */
defineEntity('terminal', {
  init(e) { e.w ??= 50; e.h ??= 60 },
  /** Is there a slate in it? A dock (`dock`: the flag that says the player carries the slate) is an empty cradle otherwise. */
  full: (e, w) => (e.dock ? (e.holds && !w.flags[e.dock]) || w.slateAt === e : true),
  draw(g, e, w) {
    const { th, t } = w
    const { x, y } = e
    const m = mix(th.metal, '#2c3a4c', 0.35)
    // Cast foot, stem, a cable to the ground
    g.strokeStyle = shade(m, -0.65); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + 7, y - 14); g.bezierCurveTo(x + 24, y - 12, x + 22, y - 1, x + 36, y); g.stroke()
    g.fillStyle = steel(g, y - 9, y, m); poly(g, [[x - 17, y], [x - 13, y - 8], [x + 13, y - 8], [x + 17, y]]); g.fill()
    g.fillStyle = linear(g, x - 8, 0, x + 8, 0, [shade(m, -0.5), shade(m, 0.2), shade(m, -0.55)]); poly(g, [[x - 8, y - 8], [x - 5, y - 36], [x + 5, y - 36], [x + 8, y - 8]]); g.fill()
    g.fillStyle = alpha(th.light, 0.75); for (const d of [-12, 12]) dot(g, x + d, y - 4, 1.1)
    g.save(); g.translate(x, y - 46); g.rotate(-0.06)
    if (ENTITIES.terminal.full(e, w)) {
      g.fillStyle = shade(m, -0.55); rr(g, -24, -17, 48, 33, 4); g.fill(); g.strokeStyle = shade(m, 0.2); g.lineWidth = 1.4; g.stroke()
      g.fillStyle = linear(g, 0, -13, 0, 12, ['#0f3f42', '#0a2228']); rr(g, -20, -13, 40, 25, 2); g.fill()
      g.fillStyle = '#7ff0e0'; for (let i = 0; i < 5; i++) { g.globalAlpha = 0.85; g.fillRect(-16, -9 + i * 4.4, 8 + ((i * 29 + Math.floor(t * 0.6) * 7) % 22), 1.7) }
      if (Math.sin(t * 5) > 0) g.fillRect(-16, 8.4, 4, 2)
      g.globalAlpha = 1; g.strokeStyle = '#04191b'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(20, -11); g.lineTo(11, -5); g.lineTo(14, 1); g.lineTo(6, 6); g.stroke() // the crack
    } else {
      // An empty cradle: two arms, a lip, and a strip of light that waits for a slate.
      g.fillStyle = steel(g, 8, 17, m); rr(g, -25, 9, 50, 7, 2); g.fill()
      for (const d of [-1, 1]) { g.fillStyle = linear(g, d * 25, 0, d * 19, 0, [shade(m, 0.25), shade(m, -0.5)]); poly(g, [[d * 25, 12], [d * 25, -11], [d * 21, -15], [d * 19, -11], [d * 20, 12]]); g.fill() }
      const k = 0.55 + 0.35 * Math.sin(t * 2.2 + x)
      g.fillStyle = alpha('#7ff0e0', k); g.fillRect(-17, 7, 34, 1.8)
      g.globalCompositeOperation = 'lighter'; g.fillStyle = linear(g, 0, 7, 0, -14, [alpha('#4fe3d0', 0.3 * k), alpha('#4fe3d0', 0)]); g.fillRect(-18, -14, 36, 21)
      g.strokeStyle = alpha('#7ff0e0', 0.5 * k); g.lineWidth = 1; g.setLineDash([3, 4]); g.strokeRect(-14, -10, 28, 15); g.setLineDash([])
    }
    g.restore()
  },
  light: () => null,
  lights: (e, w) => { const on = ENTITIES.terminal.full(e, w); return [{ x: e.x, y: e.y - 46, r: (on ? 110 : 74) + Math.sin(w.t * 2) * 4, color: '#4fe3d0', power: on ? 0.75 : 0.5 }] },
  prompt: (e, w) => (e.dock ? (e.holds && !w.flags[e.dock] ? e.label ?? 'Take the slate' : 'Dock the slate') : e.label ?? 'Use the terminal'),
  use(e, w) { w.emit(`terminal:${e.id}`, { entity: e }); if (e.do) w.run(e.do); if (!e.scripted) w.openSlate(e.ws, e.id) },
})
/** give: {fragment|lore|item} id. Floats and glows until taken. */
defineEntity('pickup', {
  init(e) { e.w ??= 40; e.h ??= 60 },
  hidden: (e, w) => !!w.taken[e.id],
  draw(g, e, w) {
    const by = e.y - 20 + Math.sin(w.t * 2 + e.x) * 3
    const c = e.lore ? '#f3e3c2' : e.fragment ? '#4fe3d0' : w.th.light
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, e.x, by, 30 + Math.sin(w.t * 3) * 3, c, 0.7); g.restore()
    g.save(); g.translate(e.x, by); g.rotate(Math.sin(w.t * 1.3 + e.x) * 0.12)
    if (e.fragment) { poly(g, [[-8, -10], [5, -11], [9, -3], [6, 9], [-7, 10], [-10, 1]]); g.fillStyle = '#123038'; g.fill(); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); g.fillStyle = c; for (let i = 0; i < 4; i++) g.fillRect(-5, -6 + i * 4, 5 + (i * 5) % 7, 1.5) } else if (e.lore) { g.fillStyle = c; poly(g, [[-7, -9], [6, -10], [8, 8], [-6, 9]]); g.fill(); g.fillStyle = 'rgba(60,40,30,.6)'; for (let i = 0; i < 4; i++) g.fillRect(-4, -5 + i * 3.4, 8 - (i % 2) * 3, 1) } else { g.fillStyle = c; poly(g, [[0, -10], [8, 0], [0, 10], [-8, 0]]); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; poly(g, [[0, -10], [8, 0], [0, 0]]); g.fill() }
    g.restore()
  },
  light: e => ({ x: e.x, y: e.y - 20, r: 70, color: e.fragment ? '#4fe3d0' : '#ffe0a0', power: 0.6 }),
  update(e, dt, w) { if (e.auto && overlap(w.player, rect(e))) this.use(e, w) },
  prompt: e => (e.auto ? null : e.label ?? 'Take'),
  use(e, w) { if (w.taken[e.id]) return; w.taken[e.id] = true; w.sound('pickup'); w.bursts.sparks(e.x, e.y - 20, 14, '#ffe9b0', 0.7); w.collect(e); w.emit(`pickup:${e.id}`, { entity: e }); if (e.do) w.run(e.do) },
})
/** Optional name (shown once), darkness 0..1 and camera [x, y, w, h] in tiles hold while the player is inside. */
/** Invisible area; emits enter:<id> and exit:<id>. x, y, w, h: top-left rectangle. */
defineEntity('zone', {
  area: true,
  update(e, dt, w) { const r = { x: e.x, y: e.y, w: e.w, h: e.h }; const on = overlap(w.player, r); if (on && e.name && !e.named) { e.stay = w.player.grounded && !w.dropping ? (e.stay ?? 0) + dt : 0; if (e.stay > 0.35) { e.named = true; w.hooks.place?.(e.name) } } if (on !== !!e.on) { e.on = on; w.emit(`${on ? 'enter' : 'exit'}:${e.id}`, { entity: e }) } },
})
/** A small lantern stone. Lights when passed; falling returns here. */
defineEntity('checkpoint', {
  init(e) { e.w ??= 40; e.h ??= 70 },
  update(e, dt, w) { e.lit = damp(e.lit ?? 0, w.checkpoint?.id === e.id ? 1 : 0, 5, dt); if (w.checkpoint?.id !== e.id && w.player.grounded && overlap(w.player, rect(e))) w.setCheckpoint(e) },
  draw(g, e, w) {
    const { th } = w
    g.fillStyle = linear(g, e.x - 9, 0, e.x + 9, 0, [mix(th.ground.top, th.ground.base, 0.4), th.ground.deep]); poly(g, [[e.x - 9, e.y], [e.x - 7, e.y - 26], [e.x + 7, e.y - 26], [e.x + 9, e.y]]); g.fill()
    g.fillStyle = shade(th.metal, -0.2); g.fillRect(e.x - 9, e.y - 29, 18, 4); g.fillRect(e.x - 6, e.y - 45, 12, 3)
    g.fillStyle = mix('#1a2230', '#ffd58a', e.lit ?? 0); g.fillRect(e.x - 4.5, e.y - 42, 9, 13); g.strokeStyle = shade(th.metal, -0.4); g.lineWidth = 1.4; g.strokeRect(e.x - 4.5, e.y - 42, 9, 13)
  },
  light: e => (e.lit > 0.03 ? { x: e.x, y: e.y - 35, r: 60 + 80 * e.lit, color: '#ffd58a', power: 0.8 * e.lit, flicker: 0.1 } : null),
})
/** Sliding door. open: condition (function, 'flag', '!flag'). locked label shown when closed. */
defineEntity('door', {
  init(e) { e.w ??= 18; e.h ??= 96; e.k = 0; e.solid = { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h, surface: 'metal' } },
  solids: e => (e.k < 0.8 ? [e.solid] : []),
  update(e, dt, w) { const o = test(e.open ?? `door:${e.id}`, w); if (o && !e.was && w.t > 0.5) { w.sound('thud'); w.emit(`opened:${e.id}`) } e.was = o; e.k = damp(e.k, o ? 1 : 0, 3, dt); e.solid.y = e.y - e.h - e.k * e.h * 0.92 },
  draw(g, e, w) {
    const { th } = w
    const x = e.x - e.w / 2
    const y = e.solid.y
    g.save(); g.beginPath(); g.rect(x - 8, e.y - e.h, e.w + 16, e.h); g.clip()
    g.fillStyle = linear(g, x, 0, x + e.w, 0, [shade(th.metal, -0.45), shade(th.metal, 0.15), shade(th.metal, -0.5)]); g.fillRect(x, y, e.w, e.h)
    g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 10; i < e.h; i += 24) g.fillRect(x, y + i, e.w, 2)
    g.fillStyle = alpha(th.light, 0.8); for (let i = 20; i < e.h; i += 24) dot(g, x + e.w / 2, y + i, 2)
    g.restore()
    g.fillStyle = steel(g, e.y - e.h - 10, e.y - e.h, th.metal); g.fillRect(x - 10, e.y - e.h - 9, e.w + 20, 10); g.fillStyle = shade(th.metal, -0.5); g.fillRect(x - 5, e.y - e.h, 3, e.h); g.fillRect(x + e.w + 2, e.y - e.h, 3, e.h)
    g.fillStyle = e.k > 0.5 ? '#7fe0a0' : '#e0604a'; dot(g, e.x, e.y - e.h - 4, 2.6)
  },
  prompt: (e, w) => (e.k < 0.5 && e.say ? e.label ?? 'Examine the door' : null && w),
  use(e, w) { w.talk(e.say) },
})
/** Moving platform along points (px, top-left of the deck). when: condition; wait: seconds at the ends. */
defineEntity('platform', {
  init(e) { e.w ??= 96; if (e.period) { e.wait ??= 0.8; const [a, b] = e.path; e.speed = Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(0.5, e.period / 2 - e.wait) } e.solid = { x: e.path[0][0], y: e.path[0][1], w: e.w, h: 10, oneWay: true, surface: 'metal', dx: 0, dy: 0 }; e.seg = 0; e.d = 0; e.pause = 0; e.dir = 1 },
  solids: e => [e.solid],
  update(e, dt, w) {
    const s = e.solid
    const ox = s.x
    const oy = s.y
    if (test(e.when, w)) {
      if (e.pause > 0) e.pause -= dt
      else {
        const a = e.path[e.seg]
        const b = e.path[e.seg + 1]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        e.d = clamp(e.d + e.dir * (e.speed ?? 80) * dt, 0, len)
        const k = smooth(e.d / len)
        s.x = a[0] + (b[0] - a[0]) * k; s.y = a[1] + (b[1] - a[1]) * k
        if (e.dir > 0 && e.d >= len) { if (e.seg + 2 < e.path.length) { e.seg++; e.d = 0 } else { e.dir = -1; e.pause = e.wait ?? 0.8 } } else if (e.dir < 0 && e.d <= 0) { if (e.seg > 0) { e.seg--; e.d = Math.hypot(e.path[e.seg + 1][0] - e.path[e.seg][0], e.path[e.seg + 1][1] - e.path[e.seg][1]) } else { e.dir = 1; e.pause = e.wait ?? 0.8 } }
      }
    }
    s.dx = s.x - ox; s.dy = s.y - oy
  },
  draw(g, e, w) {
    const s = e.solid
    const { th } = w
    g.strokeStyle = alpha(th.metal, 0.35); g.lineWidth = 2; g.setLineDash([3, 7]); g.beginPath(); e.path.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] + e.w / 2, p[1] + 14)); g.stroke(); g.setLineDash([])
    g.fillStyle = steel(g, s.y + 8, s.y + 20, shade(th.metal, -0.25)); poly(g, [[s.x + 12, s.y + 9], [s.x + s.w - 12, s.y + 9], [s.x + s.w - 26, s.y + 20], [s.x + 26, s.y + 20]]); g.fill(); gear(g, s.x + s.w / 2, s.y + 15, 9, 8, (s.x + s.y) * 0.06, shade(th.light, -0.25))
    g.fillStyle = steel(g, s.y, s.y + 10, th.metal); rr(g, s.x, s.y, s.w, 10, 2.5); g.fill(); g.fillStyle = alpha(th.ground.rim, 0.8); g.fillRect(s.x + 2, s.y, s.w - 4, 1.3); g.fillStyle = alpha(th.pale, 0.5); for (let i = 8; i < s.w; i += 16) dot(g, s.x + i, s.y + 5.4, 1.2)
  },
})
/** Conveyor belt: x, y top-left; w px; speed px/s (sign = direction). */
defineEntity('belt', {
  init(e) { e.w ??= 160; e.speed ??= 90; e.solid = { x: e.x, y: e.y, w: e.w, h: 16, belt: 0, surface: 'metal' } },
  solids: e => [e.solid],
  update(e, dt, w) { const v = test(e.when, w) ? e.speed : 0; e.solid.belt = v; e.phase = (e.phase ?? 0) + v * dt },
  draw(g, e, w) {
    const { th } = w
    g.fillStyle = '#17120f'; rr(g, e.x, e.y, e.w, 16, 8); g.fill(); g.save(); g.clip(); g.strokeStyle = alpha(th.light, 0.5); g.lineWidth = 2.4; const o = ((e.phase ?? 0) % 18 + 18) % 18; for (let x = -18; x < e.w + 18; x += 18) { const d = Math.sign(e.speed) * 4; g.beginPath(); g.moveTo(e.x + x + o - d, e.y + 1); g.lineTo(e.x + x + o + d, e.y + 4); g.lineTo(e.x + x + o - d, e.y + 7); g.stroke() } g.restore()
    for (let x = 10; x < e.w; x += Math.max(28, (e.w - 20) / Math.floor(e.w / 32))) gear(g, e.x + x, e.y + 9, 6, 6, (e.phase ?? 0) * 0.1, th.metal)
    g.fillStyle = alpha(th.pale, 0.5); g.fillRect(e.x + 6, e.y, e.w - 12, 1.2)
  },
})
/** Spring pad: throws the player `tiles` high. tiles may be a function (ctx) -> number | null; null leaves it limp. soft: spore cushion. */
defineEntity('bounce', {
  init(e) { e.tiles ??= 6; e.w ??= 52; e.solid = { x: e.x - e.w / 2, y: e.y - 14, w: e.w, h: 14, bounce: 0, surface: e.soft ? 'grass' : 'metal', oneWay: !!e.soft }; e.k = 0; e.up = 1 },
  solids: e => (e.live ? [e.solid] : []),
  update(e, dt, w) { const n = typeof e.tiles === 'function' ? e.tiles(w.ctx()) : e.tiles; e.live = !!n; if (n) e.solid.bounce = Math.sqrt(2 * 1430.6 * (n * TILE + 4)); e.up = damp(e.up, n ? 1 : 0.3, 5, dt); e.k = damp(e.k, 0, 8, dt) },
  bounced(e) { e.k = 1 },
  draw(g, e, w) {
    const c = Math.sin(e.k * 6) * 7 * e.k
    if (e.soft) {
      const h = (14 + c) * e.up + Math.sin(w.t * 2 + e.x) * 0.6
      const b = mix(w.th.ground.base, w.th.light, 0.25 + 0.4 * e.up)
      g.fillStyle = linear(g, 0, e.y - h, 0, e.y, [mix(b, '#ffffff', 0.35 * e.up), shade(b, -0.45)]); g.beginPath(); g.moveTo(e.x - e.w / 2, e.y); g.bezierCurveTo(e.x - e.w / 2, e.y - h * 1.3, e.x + e.w / 2, e.y - h * 1.3, e.x + e.w / 2, e.y); g.fill()
      g.fillStyle = alpha(w.th.pale, 0.25 + 0.5 * e.up); for (let i = -2; i <= 2; i++) dot(g, e.x + i * e.w / 6, e.y - h * (0.72 - Math.abs(i) * 0.14), 2 - Math.abs(i) * 0.3)
      return
    }
    g.strokeStyle = w.th.metal; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 6; i++) g[i ? 'lineTo' : 'moveTo'](e.x + (i % 2 ? 12 : -12), e.y - (9 + c) * i / 6); g.stroke(); g.fillStyle = steel(g, e.y - 15 - c, e.y - 8 - c, w.th.light); rr(g, e.x - e.w / 2, e.y - 15 - c, e.w, 7, 3); g.fill() },
})
/** Lever that sets or toggles a flag. */
defineEntity('lever', {
  init(e) { e.w ??= 36; e.h ??= 50 },
  update(e, dt, w) { e.k = damp(e.k ?? 0, w.flags[e.flag] ? 1 : 0, 10, dt) },
  draw(g, e, w) { const a = -0.7 + e.k * 1.4; g.strokeStyle = shade(w.th.metal, 0.2); g.lineWidth = 3.4; g.lineCap = 'round'; line(g, e.x, e.y - 8, e.x + Math.sin(a) * 25, e.y - 8 - Math.cos(a) * 25); g.fillStyle = '#c1442e'; dot(g, e.x + Math.sin(a) * 26, e.y - 8 - Math.cos(a) * 26, 4.4); g.fillStyle = steel(g, e.y - 12, e.y, w.th.metal); rr(g, e.x - 14, e.y - 11, 28, 11, 3); g.fill() },
  prompt: e => e.label ?? 'Pull the lever',
  use(e, w) { w.setFlag(e.flag, e.once ? true : !w.flags[e.flag]); w.sound('thud'); if (e.do) w.run(e.do) },
})
/** Steam, spikes, crusher: touching the rectangle (top-left x, y, w, h) returns the player to the checkpoint. */
defineEntity('hazard', {
  area: true,
  draw(g, e, w) {
    if (!test(e.when, w)) return
    if (e.look === 'water') w.drawWater(g, e)
    if (e.look === 'arc') { g.globalCompositeOperation = 'lighter'; for (const [c, k, n] of [['#ffb066', 5, 0], ['#fff3d6', 1.6, 1]]) { g.strokeStyle = alpha(c, 0.75); g.lineWidth = k; g.beginPath(); const tall = e.h > e.w; const len = tall ? e.h : e.w; for (let i = 0; i <= len; i += 12) { const j = Math.sin(i * 7.3 + Math.floor(w.t * 18) * 2.1 + n) * 8; g[i ? 'lineTo' : 'moveTo'](tall ? e.x + e.w / 2 + j : e.x + i, tall ? e.y + i : e.y + e.h / 2 + j) } g.stroke() } }
  },
  light: (e, w) => (e.look === 'arc' && test(e.when, w) ? { x: e.x + e.w / 2, y: e.y + e.h / 2, r: Math.max(e.w, e.h) * 0.7, color: '#ffb066', power: 0.8, flicker: 0.4 } : null),
  update(e, dt, w) { const p = e.period ? ((w.t + (e.offset ?? 0)) % e.period) / e.period : 0; e.hot = e.period ? p < (e.duty ?? 0.45) : true; e.warn = e.period && p > 0.85; if (e.hot && test(e.when, w) && overlap(w.player, { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 6 })) w.fall(e.look === 'water' ? 'cold' : 'hazard'); if (e.hot && (e.look ?? 'steam') === 'steam' && Math.random() < 0.6) w.bursts.add({ kind: 'puff', x: e.x + Math.random() * e.w, y: e.y + e.h, vx: 0, vy: -e.h * 1.6, life: 0.6, size: 7, color: '#e8e4dc', drag: 0.4 }) },
})
/** Thin platform that exists only while `when` holds (hoist trays, trading shelves). x, y top-left; w wide. */
defineEntity('ledge', {
  init(e) { e.w ??= 96; e.solid = { x: e.x, y: e.y, w: e.w, h: 8, oneWay: true, surface: e.surface ?? 'wood' }; e.k = 0 },
  solids: e => (e.on ? [e.solid] : []),
  update(e, dt, w) { e.on = test(e.when, w); e.k = damp(e.k, e.on ? 1 : 0, 14, dt) },
  draw(g, e, w) { g.globalAlpha = 0.16 + 0.84 * e.k; if (e.k < 0.5) { g.setLineDash([4, 6]); g.strokeStyle = alpha(w.th.pale, 0.7); g.strokeRect(e.x + 1, e.y + 1, e.w - 2, 8); g.setLineDash([]) } else paintOneWay(g, { ...e.solid, y: e.y + (1 - e.k) * 6 }, w.th) },
})
/** Ladder that is let down once `when` holds. x, y top; h long. */
defineEntity('climb', {
  init(e) { e.w = TILE; e.rect = { x: e.x, y: e.y, w: TILE, h: e.h }; e.k = 0 },
  ladders: e => (e.k > 0.9 ? [e.rect] : null),
  update(e, dt, w) { e.k = approach(e.k, test(e.when, w) ? 1 : 0, dt * 1.6) },
  draw(g, e, w) { if (e.k < 0.02) return; g.beginPath(); g.rect(e.x - 8, e.y - 40, 48, 40 + e.h); g.clip(); g.translate(0, (e.k - 1) * e.h); paintLadder(g, e.rect, w.th) },
})
/** Walking here finishes the chapter (if `when` holds). Top-left rectangle. */
defineEntity('exit', { area: true, update(e, dt, w) { if (!e.done && test(e.when, w) && overlap(w.player, e)) { e.done = true; w.emit(`exit:${e.id}`); w.run(e.do ?? [{ complete: true }]) } } })
/** Decor that can be switched: {prop: 'lamppost', lit: condition}. */
defineEntity('prop', {
  init(e) { e.p = { ...e, type: e.prop } },
  update(e, dt, w) { if (e.lit !== undefined) e.p.lit = test(e.lit, w) },
  draw(g, e, w) { PROPS[e.prop].draw(g, e.p, w.th, w.t, w.rngFor(e)) },
  light: (e, w) => PROPS[e.prop].light?.(e.p, w.th) ?? null,
})
export { rect as entityRect, TAU }
