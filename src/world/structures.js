// Structures: how a Terraform-managed object looks and collides. Keyed by resource type.
// The attribute -> tiles step lives in content/configs/geometry.js (`shapes`); here tiles become pixels, solids and pictures.
//
// defineStructure(type, {
//   geom(e, s, w) -> {box, solids, ladders, waters, lights, label}   px; e = entity {x, y, ...options}, s = shape, w = world or null
//   paint(g, e, s, th, geom)      static picture, cached as a sprite and reused for the hologram and for assembly
//   live(g, e, s, th, geom, t, w) moving parts, drawn every frame
//   update(e, s, dt, w)           behaviour (lifts, dishes)
//   assemble: {axis: 'x' | 'y', size}   how the sprite is cut into flying parts
// })
import { shapes } from '../content/configs/geometry.js'
import { TAU, TILE, alpha, approach, clamp, damp, dot, glow, line, linear, mix, poly, radial, rng, rr, shade } from '../engine/util.js'
import { gear, lampHead } from './art/props.js'

export const STRUCTURES = {}
export function defineStructure(type, def) { STRUCTURES[type] = { assemble: { axis: 'y', size: 24 }, ...def } }
/** Shape in tiles for planned or real attributes. Unknown values fall back to what the entity suggests. */
export function shapeOf(type, attrs, cloud, e = {}) {
  const a = { ...e.assume, ...Object.fromEntries(Object.entries(attrs ?? {}).filter(([, v]) => v !== null && v !== undefined)) }
  const s = shapes[type] ? shapes[type](a, cloud) : { ...a }
  for (const k in s) if (typeof s[k] === 'number' && !Number.isFinite(s[k])) s[k] = 1
  return { ...s, attrs: a }
}

const steel = (g, y0, y1, c) => linear(g, 0, y0, 0, y1, [shade(c, 0.28), c, shade(c, -0.45)])
const upright = (g, x, w, c) => linear(g, x, 0, x + w, 0, [[0, shade(c, -0.4)], [0.35, shade(c, 0.2)], [1, shade(c, -0.55)]])
const rivets = (g, x0, x1, y, step, c) => { g.fillStyle = c; for (let x = x0; x <= x1; x += step) dot(g, x, y, 1.1) }

// ---------------------------------------------------------------- bridge: one-way deck on a truss, with a water main below
defineStructure('reach_bridge', {
  assemble: { axis: 'x', size: 16 },
  geom(e, s) {
    const w = s.w * TILE
    return { box: { x: e.x - 18, y: e.y - 46, w: w + 36, h: 96 }, solids: [{ x: e.x, y: e.y, w, h: 8, oneWay: true, surface: 'wood' }], lights: Array.from({ length: Math.floor(w / 128) + 1 }, (_, i) => ({ x: e.x + 4 + Math.min(i * 128, w - 8), y: e.y - 36, r: 62, color: '#ffcf7a', power: 0.65, glow: 0.8 })), label: { x: e.x + w / 2, y: e.y - 62 }, ticks: { x: e.x, y: e.y, w } }
  },
  paint(g, e, s, th) {
    const w = s.w * TILE
    const { x, y } = e
    const m = mix(th.metal, th.pale, 0.12)
    // Water main slung under the deck
    const main = mix(th.metal, '#5fa8a4', 0.42)
    g.fillStyle = linear(g, 0, y + 19, 0, y + 35, [[0, shade(main, -0.45)], [0.28, shade(main, 0.38)], [0.55, main], [1, shade(main, -0.62)]]); g.fillRect(x - 10, y + 19, w + 20, 16)
    for (let i = 0; i <= w; i += 64) { const fx = x + Math.min(i, w); g.fillStyle = steel(g, y + 16, y + 38, shade(main, -0.1)); rr(g, fx - 5, y + 16, 10, 22, 2); g.fill(); g.fillStyle = 'rgba(0,0,0,.5)'; for (const d of [20, 27, 34]) dot(g, fx, y + d, 1.1); g.strokeStyle = shade(th.metal, -0.3); g.lineWidth = 1.6; line(g, fx, y + 10, fx, y + 17) }
    // Sight glasses: the water can be seen going by (see live)
    for (let i = 32; i < w; i += 64) { g.fillStyle = '#06181b'; rr(g, x + i - 13, y + 23, 26, 7, 3.5); g.fill(); g.strokeStyle = shade(main, 0.3); g.lineWidth = 1; g.stroke() }
    // Truss: bottom chord deepens towards the middle
    const depth = i => 15 + Math.sin(Math.PI * clamp(i / w, 0, 1)) * Math.min(18, w * 0.06)
    g.lineCap = 'round'
    for (const [c, lw, o] of [[shade(m, -0.6), 4.2, 0.8], [m, 2.2, 0]]) {
      g.strokeStyle = c; g.lineWidth = lw
      g.beginPath(); for (let i = 0; i <= w; i += 8) g[i ? 'lineTo' : 'moveTo'](x + i, y + 9 + depth(i) + o); g.stroke()
      g.lineWidth = lw * 0.75
      for (let i = 0, k = 0; i < w - 1; i += TILE, k++) { const j = Math.min(i + TILE, w); if (k % 2) line(g, x + i, y + 8 + o, x + j, y + 9 + depth(j) + o); else line(g, x + i, y + 9 + depth(i) + o, x + j, y + 8 + o); line(g, x + j, y + 8 + o, x + j, y + 9 + depth(j) + o) }
    }
    g.fillStyle = alpha(th.pale, 0.6); for (let i = 0; i <= w; i += TILE) dot(g, x + i, y + 9 + depth(i), 1.5)
    // Deck planks
    const r = rng(7)
    for (let i = 0; i < w; i += 8) { const c = mix(th.wood, th.pale, r.range(0.08, 0.3)); g.fillStyle = linear(g, 0, y, 0, y + 7, [shade(c, 0.1), shade(c, -0.4)]); g.fillRect(x + i + 0.4, y + (r() < 0.12 ? 0.6 : 0), 7.2, 7) }
    g.fillStyle = steel(g, y + 6, y + 11, m); g.fillRect(x - 6, y + 6, w + 12, 5); rivets(g, x, x + w, y + 8.5, 16, alpha(th.pale, 0.45))
    g.fillStyle = alpha(th.ground.rim, 0.75); g.fillRect(x, y - 0.3, w, 1.2)
    // Railing: posts and two slack cables
    for (let i = 0; i <= w; i += 64) { const px = x + clamp(i, 3, w - 3); g.fillStyle = upright(g, px - 2, 4, m); g.fillRect(px - 2, y - 26, 4, 27); g.fillStyle = shade(m, 0.3); g.fillRect(px - 3.2, y - 27.5, 6.4, 2.4) }
    g.strokeStyle = shade(m, 0.12); g.lineWidth = 1.2
    for (const h of [24, 14]) for (let i = 0; i < w; i += 64) { const a = x + clamp(i, 3, w - 3); const b = x + clamp(i + 64, 3, w - 3); g.beginPath(); g.moveTo(a, y - h); g.quadraticCurveTo((a + b) / 2, y - h + 6, b, y - h); g.stroke() }
    for (let i = 0; i <= w; i += 128) { const px = x + Math.min(4 + i, w - 4); g.fillStyle = shade(m, -0.3); g.fillRect(px - 1, y - 34, 2, 8); lampHead(g, px, y - 37, th, true, 0.5, '#ffcf7a') }
  },
  live(g, e, s, th, geo, t) { // water only runs when the main meets its other half
    const w = s.w * TILE
    const full = !e.span || s.w >= e.span
    if (!full) { const k = (t * 0.9) % 1; g.fillStyle = alpha('#9ff5ea', 0.8 * (1 - k)); for (const d of [0, 0.37]) { const q = (k + d) % 1; g.beginPath(); g.ellipse(e.x + w + 9, e.y + 36 + q * q * 130, 1.5, 3 + q * 3, 0, 0, TAU); g.fill() } return }
    g.save(); g.globalCompositeOperation = 'lighter'
    for (let i = 32; i < w; i += 64) { const x = e.x + i; g.fillStyle = 'rgba(79,227,208,.34)'; rr(g, x - 12, e.y + 24, 24, 5, 2.5); g.fill(); g.fillStyle = 'rgba(190,255,246,.85)'; for (const d of [0, 11]) { const q = (t * 26 + d + i) % 22; g.fillRect(x - 11 + q, e.y + 25 + (d ? 2 : 0), Math.min(6, 22 - q), 1.2) } }
    g.restore()
  },
})

// ---------------------------------------------------------------- lamp: post, hook or wall lamp; its reach is its brightness
defineStructure('reach_lamp', {
  assemble: { axis: 'y', size: 20 },
  geom(e, s) {
    if (e.mount === 'great') { const y = e.y - 160; return { box: { x: e.x - 34, y: y - 40, w: 68, h: 76 }, lamp: { x: e.x, y }, lights: [{ x: e.x, y, r: 250 + s.radius * 58, color: '#ffbe5c', power: 1, flicker: 0.04 }], label: { x: e.x, y: y - 52 }, ring: { x: e.x, y, r: s.radius * TILE } } }
    const hang = e.mount === 'hook'
    const h = e.h ?? 100
    const lx = hang ? e.x : e.x + 15
    const ly = hang ? e.y + (e.len ?? 24) + 12 : e.y - h + 16
    return { box: hang ? { x: e.x - 18, y: e.y - 8, w: 36, h: (e.len ?? 24) + 42 } : { x: e.x - 20, y: e.y - h - 12, w: 60, h: h + 16 }, lamp: { x: lx, y: ly }, lights: [{ x: lx, y: ly, r: 60 + s.radius * TILE * 1.25, color: th0(e, '#ffbe5c'), power: 0.95, flicker: 0.05 }], label: { x: e.x, y: hang ? e.y - 30 : e.y - h - 30 }, ring: { x: lx, y: ly, r: s.radius * TILE } }
  },
  paint(g, e, s, th, geo) {
    const m = mix(th.metal, th.light, 0.12)
    if (e.mount === 'great') { g.save(); g.translate(geo.lamp.x, geo.lamp.y); g.scale(2.1, 2.1); lampHead(g, 0, 0, th, true, 1, '#ffc566'); g.strokeStyle = '#fff3cf'; g.lineWidth = 0.7; for (const d of [-3, 3]) line(g, d, -6.5, d * 0.85, 7.5); g.restore(); return }
    if (e.mount === 'hook') { g.strokeStyle = shade(m, -0.3); g.lineWidth = 2; line(g, e.x, e.y - 6, e.x, geo.lamp.y - 12); g.fillStyle = shade(m, -0.2); rr(g, e.x - 7, e.y - 7, 14, 5, 1); g.fill() } else {
      const h = e.h ?? 100
      g.fillStyle = upright(g, e.x - 4, 8, m); poly(g, [[e.x - 4, e.y], [e.x - 2.2, e.y - h + 8], [e.x + 2.2, e.y - h + 8], [e.x + 4, e.y]]); g.fill()
      g.fillStyle = steel(g, e.y - 10, e.y, m); rr(g, e.x - 10, e.y - 7, 20, 7, 1.5); g.fill(); rr(g, e.x - 7, e.y - 12, 14, 6, 1.5); g.fill(); rivets(g, e.x - 7, e.x + 7, e.y - 3.5, 7, alpha(th.pale, 0.6))
      for (const k of [0.35, 0.62]) { g.fillStyle = shade(m, 0.15); g.fillRect(e.x - 4.6, e.y - h * k, 9.2, 3) }
      g.strokeStyle = m; g.lineWidth = 3; g.beginPath(); g.moveTo(e.x, e.y - h + 14); g.bezierCurveTo(e.x, e.y - h - 6, e.x + 14, e.y - h - 6, e.x + 15, e.y - h + 4); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.arc(e.x + 6, e.y - h + 8, 4, 0, TAU * 0.8); g.stroke()
    }
    lampHead(g, geo.lamp.x, geo.lamp.y, th, true, 1.05)
  },
  live(g, e, s, th, geo, t) { if (e.mount === 'great') { greatRays(g, geo.lamp, s.radius, t); return } g.save(); g.globalCompositeOperation = 'lighter'; glow(g, geo.lamp.x, geo.lamp.y, 26 + Math.sin(t * 7 + e.x) * 1.5, '#ffd98a', 0.75); g.restore() },
})
const th0 = (e, c) => e.color ?? c
/** Slow beams of the great lamp: as long as it is bright. */
function greatRays(g, { x, y }, n, t) {
  g.save(); g.globalCompositeOperation = 'lighter'
  glow(g, x, y, 78 + n * 6 + Math.sin(t * 5) * 3, '#ffd98a', 0.8)
  for (const d of [-1, 1]) { const a = Math.sin(t * 0.35) * 0.07 + (d < 0 ? Math.PI + 0.06 : -0.06); const L = 170 + n * 46; g.fillStyle = radial(g, x, y, L, [alpha('#ffe2a0', 0.34), alpha('#ffcf7a', 0.1), alpha('#ffcf7a', 0)]); poly(g, [[x, y - 9], [x + Math.cos(a - 0.12) * L, y + Math.sin(a - 0.12) * L], [x + Math.cos(a + 0.12) * L, y + Math.sin(a + 0.12) * L], [x, y + 9]]); g.fill() }
  g.restore()
}

// ---------------------------------------------------------------- cistern: water surface in a basin
defineStructure('reach_cistern', {
  assemble: { axis: 'y', size: 16 },
  geom(e, s) { // e.basin: {x, y, w, h} px; e.datum: y px of level zero
    const b = e.basin
    const top = clamp(e.datum - s.surface * TILE, b.y, b.y + b.h)
    return { top, solids: e.pontoon ? [{ x: b.x + 2 * TILE, y: top - 8, w: 4 * TILE, h: 8, oneWay: true, surface: 'wood', dy: 0 }] : [], box: { x: b.x, y: Math.min(top, b.y + b.h - 4), w: b.w, h: Math.max(4, b.y + b.h - top) }, waters: [{ x: b.x, y: top, w: b.w, h: b.y + b.h - top }], lights: [{ x: b.x + b.w / 2, y: top, r: b.w * 0.6, color: '#4fb6b0', power: 0.35 }], label: { x: b.x + b.w / 2, y: top - 26 } }
  },
  ease: 'top', // level changes slide instead of rebuilding
  paint(g, e, s, th, geo) { const b = geo.box; g.fillStyle = linear(g, 0, b.y, 0, b.y + Math.max(b.h, 60), [alpha('#6fd6cf', 0.62), alpha('#1b5f74', 0.78), alpha('#0b2a3c', 0.9)]); g.fillRect(b.x, b.y, b.w, b.h) },
  live(g, e, s, th, geo, t) {
    const b = geo.box
    const p = geo.solids[0]
    if (p) { g.fillStyle = steel(g, p.y + 6, p.y + 18, th.metal); for (const k of [0.14, 0.5, 0.86]) { rr(g, p.x + p.w * k - 13, p.y + 6, 26, 12, 6); g.fill() } g.fillStyle = steel(g, p.y, p.y + 8, mix(th.wood, th.pale, 0.2)); rr(g, p.x, p.y, p.w, 8, 2); g.fill(); g.fillStyle = alpha(th.ground.rim, 0.8); g.fillRect(p.x + 1, p.y, p.w - 2, 1.2) }
    g.strokeStyle = alpha('#d8fff8', 0.8); g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= b.w; x += 6) g[x ? 'lineTo' : 'moveTo'](b.x + x, b.y + Math.sin(x * 0.07 + t * 2.1) * 1.2 + Math.sin(x * 0.031 - t * 1.3) * 1.1); g.stroke()
    g.strokeStyle = alpha('#d8fff8', 0.12); g.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = b.y + 12 + i * 15; if (y > b.y + b.h - 4) break; const o = ((t * (9 + i * 3) + i * 60) % (b.w + 60)) - 60; g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip(); line(g, b.x + o, y, b.x + o + 46, y); g.restore() }
  },
})

// ---------------------------------------------------------------- stair: one tile up per tile along, in half steps
defineStructure('reach_stair', {
  assemble: { axis: 'x', size: 16 },
  geom(e, s) {
    const d = e.flip ? -1 : 1
    const n = s.steps * 2
    const solids = Array.from({ length: n }, (_, i) => ({ x: d > 0 ? e.x + i * 16 : e.x - (i + 1) * 16, y: e.y - (i + 1) * 16, w: 16, h: e.open === false ? (i + 1) * 16 : 16, surface: 'wood' }))
    const w = s.w * TILE
    return { solids, box: { x: d > 0 ? e.x - 8 : e.x - w - 8, y: e.y - s.h * TILE - 34, w: w + 16, h: s.h * TILE + 38 }, label: { x: e.x + d * w / 2, y: e.y - s.h * TILE - 46 } }
  },
  paint(g, e, s, th, geo) {
    const d = e.flip ? -1 : 1
    const W = s.w * TILE
    const m = mix(th.metal, th.pale, 0.15)
    for (const [c, lw] of [[shade(th.wood, -0.55), 11], [shade(th.wood, -0.05), 7]]) { g.strokeStyle = c; g.lineWidth = lw; line(g, e.x + d * 3, e.y - 2, e.x + d * W, e.y - s.h * TILE + 15) }
    for (const b of geo.solids) { g.fillStyle = linear(g, 0, b.y, 0, b.y + 7, [mix(th.wood, th.pale, 0.35), shade(th.wood, -0.3)]); rr(g, b.x - 2, b.y, 20, 6, 1); g.fill(); g.fillStyle = alpha(th.ground.rim, 0.75); g.fillRect(b.x - 2, b.y, 20, 1.1); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(b.x + (d > 0 ? 0 : 14), b.y + 6, 2, 10) }
    for (let i = 0; i < geo.solids.length; i += 3) { const b = geo.solids[i]; g.fillStyle = upright(g, b.x + 7, 2.6, m); g.fillRect(b.x + 7, b.y - 26, 2.6, 27) }
    g.strokeStyle = mix(th.wood, th.pale, 0.3); g.lineWidth = 3; line(g, e.x + d * 8, e.y - 42, e.x + d * (W - 8), e.y - s.h * TILE - 26)
  },
})

// ---------------------------------------------------------------- lift: a caged deck that travels when ridden or called
defineStructure('reach_lift', {
  assemble: { axis: 'y', size: 32 },
  geom(e, s) {
    const w = (e.w ?? 3) * TILE
    const h = s.travel * TILE
    e.pos = clamp(e.pos ?? 0, 0, h)
    const deck = (e.deck ??= { h: 10, surface: 'metal', oneWay: true })
    Object.assign(deck, { x: e.x - w / 2, w }); if (deck.y === undefined || !e.live) deck.y = e.y - e.pos
    return { solids: [deck], box: { x: e.x - w / 2 - 18, y: e.y - h - 74, w: w + 36, h: h + 80 }, deck, travel: h, label: { x: e.x, y: e.y - 92 }, lights: [{ x: e.x, y: deck.y - 50, r: 120, color: '#ffcf7a', power: 0.7, follow: deck, oy: -50 }] }
  },
  paint(g, e, s, th, geo) {
    const w = (e.w ?? 3) * TILE
    const top = e.y - geo.travel - 62
    const m = th.metal
    for (const sx of [-1, 1]) { const x = e.x + sx * (w / 2 + 9); g.fillStyle = upright(g, x - 4, 8, m); g.fillRect(x - 4, top, 8, e.y - top); g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = top + 6; y < e.y; y += 12) g.fillRect(x - 2, y, 4, 5) }
    g.fillStyle = steel(g, top - 6, top + 8, m); g.fillRect(e.x - w / 2 - 17, top - 6, w + 34, 13); rivets(g, e.x - w / 2 - 10, e.x + w / 2 + 10, top, 12, alpha(th.pale, 0.5))
    g.strokeStyle = shade(m, -0.3); g.lineWidth = 2; for (let y = top + 40; y < e.y - 20; y += 96) { line(g, e.x - w / 2 - 6, y, e.x + w / 2 + 6, y) }
  },
  live(g, e, s, th, geo, t) {
    const d = geo.deck
    const top = e.y - geo.travel - 62
    g.strokeStyle = alpha(th.pale, 0.55); g.lineWidth = 1.3; line(g, e.x - 6, top, e.x - 6, d.y - 62); line(g, e.x + 6, top, e.x + 6, d.y - 62)
    gear(g, e.x, top + 2, 13, 9, d.y * 0.05, shade(th.light, -0.2))
    g.strokeStyle = shade(th.metal, 0.05); g.lineWidth = 3; g.strokeRect(d.x + 3, d.y - 60, d.w - 6, 60); g.lineWidth = 1.2; line(g, d.x + 3, d.y - 24, d.x + 16, d.y - 24); line(g, d.x + d.w - 16, d.y - 24, d.x + d.w - 3, d.y - 24)
    g.fillStyle = steel(g, d.y - 64, d.y - 56, th.metal); g.fillRect(d.x - 2, d.y - 64, d.w + 4, 8)
    lampHead(g, e.x, d.y - 47, th, true, 0.55, '#ffcf7a')
    g.fillStyle = steel(g, d.y, d.y + 10, th.metal); rr(g, d.x - 3, d.y, d.w + 6, 10, 2); g.fill(); g.fillStyle = alpha(th.ground.rim, 0.8); g.fillRect(d.x - 2, d.y, d.w + 4, 1.2)
    if (e.moving) { g.fillStyle = alpha(th.light, 0.6 + 0.4 * Math.sin(t * 14)); dot(g, d.x + d.w - 4, d.y - 60, 2.4) }
  },
  update(e, s, dt, w, geo) {
    const d = geo.deck
    const on = w.player.ground === d
    e.wait = on ? (e.wait ?? 0) + dt : 0
    if (e.braked) { d.dy = 0; return }
    if (e.goal === undefined) e.goal = 0
    if (on && !e.rode && e.wait > 0.45) { e.goal = e.pos > geo.travel / 2 ? 0 : geo.travel; e.rode = true; w.sound('thud') }
    if (!on) e.rode = false
    const old = e.pos
    e.speed = approach(e.speed ?? 0, Math.abs(e.goal - e.pos) < 24 ? 40 : 120, 160 * dt)
    e.pos = approach(e.pos, clamp(e.goal, 0, geo.travel), e.speed * dt)
    e.moving = Math.abs(e.pos - old) > 0.001
    d.dy = -(e.pos - old)
    d.y = e.y - e.pos
  },
  use(e) { e.goal = (e.goal ?? 0) > 0 ? 0 : 1e9 },
})

// ---------------------------------------------------------------- tower with a walkable deck
defineStructure('reach_tower', {
  assemble: { axis: 'y', size: 32 },
  geom(e, s) {
    const w = (e.w ?? 4) * TILE
    const top = e.datum === undefined ? e.y - s.h * TILE : e.datum - s.deck * TILE
    return { top, solids: [{ x: e.x - w / 2, y: top, w, h: 14, surface: 'stone', oneWay: true }], ladders: [{ x: e.x, y: top, w: TILE, h: e.y - top }], box: { x: e.x - w / 2 - 22, y: top - 60, w: w + 44, h: e.y - top + 64 }, lights: [{ x: e.x, y: top + 60, r: 90, color: '#ffd58a', power: 0.5 }], label: { x: e.x, y: top - 70 } }
  },
  paint(g, e, s, th, geo) {
    const w = (e.w ?? 4) * TILE
    const base = mix(th.ground.top, th.ground.base, 0.35)
    const x = e.x - w / 2
    const { top } = geo
    g.fillStyle = upright(g, x, w, base); poly(g, [[x + 5, top + 12], [x + w - 5, top + 12], [x + w + 4, e.y], [x - 4, e.y]]); g.fill(); g.save(); g.clip()
    const r = rng(e.x)
    for (let y = e.y, k = 0; y > top; y -= 16, k++) for (let i = -((k % 2) * 16); i < w + 16; i += 32) { g.fillStyle = alpha(r() < 0.5 ? '#000000' : '#ffffff', r() * 0.09); g.fillRect(x - 6 + i, y - 16, 32, 16); g.strokeStyle = alpha(th.ground.line, 0.45); g.lineWidth = 0.8; g.strokeRect(x - 6 + i, y - 16, 32, 16) }
    if (s.cracked) { g.strokeStyle = alpha(th.ground.line, 0.9); g.lineWidth = 2; g.beginPath(); let cx = e.x - 10; g.moveTo(cx, top); for (let y = top; y < e.y; y += 14) { cx += r.range(-9, 9); g.lineTo(cx, y) } g.stroke() }
    g.restore()
    for (let y = top + 44; y < e.y - 30; y += 70) { g.fillStyle = '#ffd58a'; g.beginPath(); g.moveTo(e.x - 7, y + 26); g.lineTo(e.x - 7, y + 7); g.arc(e.x, y + 7, 7, Math.PI, 0); g.lineTo(e.x + 7, y + 26); g.fill(); g.strokeStyle = shade(base, -0.5); g.lineWidth = 2.4; g.stroke(); line(g, e.x, y, e.x, y + 26) }
    g.fillStyle = steel(g, top, top + 16, th.ground.top); g.fillRect(x - 10, top, w + 20, 9); g.fillRect(x - 5, top + 9, w + 10, 6)
    g.fillStyle = alpha(th.ground.rim, 0.9); g.fillRect(x - 10, top, w + 20, 1.4)
    if (s.attrs.banner && s.attrs.banner !== 'none') { g.fillStyle = shade(th.metal, -0.3); g.fillRect(e.x - 1.2, top - 56, 2.4, 57); g.fillStyle = th.accent ?? '#c1121f'; poly(g, [[e.x + 1, top - 55], [e.x + 34, top - 46], [e.x + 1, top - 35]]); g.fill() }
  },
})

// ---------------------------------------------------------------- weir: a wall as high as its crest
defineStructure('reach_weir', {
  assemble: { axis: 'y', size: 32 },
  geom(e, s) { const w = (e.w ?? 3) * TILE; const h = s.h * TILE * (e.scale ?? 1); return { wall: { x: e.x - w / 2, y: e.y - h, w, h }, solids: e.solid === false ? [] : [{ x: e.x - w / 2, y: e.y - h, w, h, surface: 'stone' }], box: { x: e.x - w / 2 - 26, y: e.y - h - 14, w: w + 52, h: h + 18 }, label: { x: e.x, y: e.y - h - 30 } } },
  paint(g, e, s, th, geo) {
    const b = geo.wall
    const c = mix(th.ground.top, th.metal, 0.5)
    g.fillStyle = upright(g, b.x - 20, b.w + 40, c); poly(g, [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w + 22, e.y], [b.x - 22, e.y]]); g.fill()
    for (let y = e.y; y > b.y + 2; y -= 32) { g.fillStyle = alpha('#000', 0.26); g.fillRect(b.x - 22, y - 2, b.w + 44, 2); g.fillStyle = alpha('#fff', 0.12); g.fillRect(b.x - 14, y, b.w + 28, 1) ; g.fillStyle = alpha(th.pale, 0.7); g.fillRect(b.x + b.w / 2 - 6, y - 32, 12, 1.4) }
    g.fillStyle = steel(g, b.y - 8, b.y + 6, shade(c, 0.1)); g.fillRect(b.x - 8, b.y, b.w + 16, 9); rivets(g, b.x, b.x + b.w, b.y + 5, 14, alpha('#000', 0.4))
  },
})

// ---------------------------------------------------------------- scaffold: temporary frame with a deck
defineStructure('reach_scaffold', {
  assemble: { axis: 'y', size: 32 },
  geom(e, s) { const w = s.w * TILE; const h = s.h * TILE; return { solids: e.wall === 'full' ? [{ x: e.x, y: e.y - h, w, h, surface: 'wood' }] : [{ x: e.x, y: e.y - h, w, h: 8, oneWay: true, surface: 'wood' }, ...(e.wall ? [{ x: e.x + w / 2 - 12, y: e.y - h, w: 24, h, surface: 'wood' }] : [])], box: { x: e.x - 10, y: e.y - h - 6, w: w + 20, h: h + 10 }, label: { x: e.x + w / 2, y: e.y - h - 22 } } },
  paint(g, e, s, th) {
    const w = s.w * TILE
    const h = s.h * TILE
    const c = th.wood
    g.lineCap = 'round'
    for (const [o, col, k] of [[1.4, shade(c, -0.6), 7], [0, mix(c, th.pale, 0.12), 4.4]]) { g.strokeStyle = col; g.lineWidth = k; for (let i = 0; i <= w; i += w / 3) line(g, e.x + clamp(i, 4, w - 4) + o, e.y, e.x + clamp(i, 4, w - 4) + o, e.y - h); g.lineWidth = k * 0.65; for (let i = 0; i < 3; i++) { line(g, e.x + i * w / 3 + 5 + o, e.y - 6, e.x + (i + 1) * w / 3 - 5 + o, e.y - h + 12); line(g, e.x + (i + 1) * w / 3 - 5 + o, e.y - 6, e.x + i * w / 3 + 5 + o, e.y - h + 12) } line(g, e.x, e.y - h / 2, e.x + w, e.y - h / 2) }
    g.fillStyle = linear(g, 0, e.y - h, 0, e.y - h + 8, [mix(c, th.pale, 0.35), shade(c, -0.3)]); g.fillRect(e.x - 6, e.y - h, w + 12, 8); g.fillStyle = alpha(th.ground.rim, 0.7); g.fillRect(e.x - 6, e.y - h, w + 12, 1.2)
    g.strokeStyle = '#c9b089'; g.lineWidth = 1.6; for (let i = 0; i <= w; i += w / 3) for (const y of [e.y - h + 11, e.y - h / 2]) { const x = e.x + clamp(i, 4, w - 4); line(g, x - 4, y - 3, x + 4, y + 3); line(g, x - 4, y + 3, x + 4, y - 3) }
  },
})

// ---------------------------------------------------------------- water main: a pipe between two points
defineStructure('reach_main', {
  assemble: { axis: 'x', size: 32 },
  geom(e) { const x2 = e.x2 ?? e.x + 160; return { box: { x: Math.min(e.x, x2) - 8, y: e.y - 18, w: Math.abs(x2 - e.x) + 16, h: 36 }, label: { x: (e.x + x2) / 2, y: e.y - 30 } } },
  paint(g, e, s, th) {
    const x0 = Math.min(e.x, e.x2 ?? e.x + 160)
    const x1 = Math.max(e.x, e.x2 ?? e.x + 160)
    const c = mix(th.metal, '#5fa8a4', 0.35)
    g.fillStyle = linear(g, 0, e.y - 11, 0, e.y + 11, [[0, shade(c, -0.4)], [0.3, shade(c, 0.35)], [0.6, c], [1, shade(c, -0.6)]]); g.fillRect(x0, e.y - 11, x1 - x0, 22)
    for (let x = x0; x <= x1; x += 64) { g.fillStyle = steel(g, e.y - 15, e.y + 15, c); rr(g, x - 5, e.y - 15, 10, 30, 2); g.fill(); rivets(g, x, x, e.y - 9, 5, 'rgba(0,0,0,.5)'); rivets(g, x, x, e.y + 9, 5, 'rgba(0,0,0,.5)') }
  },
  live(g, e, s, th, geo, t) { const b = geo.box; g.fillStyle = alpha('#9ff5ea', 0.5); for (let i = 0; i < b.w / 46; i++) { const x = b.x + 8 + ((i * 46 + t * 70) % (b.w - 24)); g.fillRect(x, e.y - 4, 12, 1.6) } },
})

// ---------------------------------------------------------------- pump
defineStructure('reach_pump', {
  geom(e) { return { box: { x: e.x - 46, y: e.y - 78, w: 92, h: 82 }, label: { x: e.x, y: e.y - 92 }, lights: [{ x: e.x - 22, y: e.y - 40, r: 70, color: '#5fd0c5', power: 0.6 }] } },
  paint(g, e, s, th) {
    const c = th.metal
    g.fillStyle = steel(g, e.y - 58, e.y, c); rr(g, e.x - 40, e.y - 54, 52, 54, 6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.2; g.stroke()
    g.fillStyle = steel(g, e.y - 10, e.y, shade(c, -0.2)); g.fillRect(e.x - 44, e.y - 8, 88, 8); g.fillStyle = upright(g, e.x + 18, 16, mix(c, '#5fa8a4', 0.4)); g.fillRect(e.x + 18, e.y - 74, 16, 70); for (const y of [70, 40, 14]) { g.fillStyle = shade(c, 0.1); rr(g, e.x + 14, e.y - y, 24, 6, 1); g.fill() }
    g.fillStyle = '#071014'; dot(g, e.x - 22, e.y - 36, 12); rivets(g, e.x - 34, e.x + 6, e.y - 49, 10, alpha(th.pale, 0.5))
  },
  live(g, e, s, th, geo, t) { const sp = 1 + (s.attrs.rate ?? 5) * 0.4; g.fillStyle = radial(g, e.x - 22, e.y - 36, 11, ['#d9fff8', '#5fd0c5', '#12454a']); dot(g, e.x - 22, e.y - 36, 10); gear(g, e.x - 4, e.y - 24, 13, 9, t * sp, shade(th.light, -0.2)); const k = Math.sin(t * sp * 2) * 7; g.fillStyle = upright(g, e.x - 10, 8, th.metal); g.fillRect(e.x - 10, e.y - 68 + k, 7, 16 - k) },
})

// ---------------------------------------------------------------- gate: an arch; while it does not exist the way is barred by e.barrier
defineStructure('reach_gate', {
  geom(e) { const h = (e.h ?? 4) * TILE; const w = (e.w ?? 3) * TILE; return { box: { x: e.x - w / 2 - 20, y: e.y - h - 34, w: w + 40, h: h + 38 }, label: { x: e.x, y: e.y - h - 48 }, lights: [{ x: e.x, y: e.y - h * 0.6, r: 130, color: '#ffd58a', power: 0.6 }] } },
  paint(g, e, s, th) {
    const h = (e.h ?? 4) * TILE
    const w = (e.w ?? 3) * TILE
    const c = mix(th.ground.top, th.metal, 0.35)
    for (const x of [e.x - w / 2 - 14, e.x + w / 2 - 4]) { g.fillStyle = upright(g, x, 18, c); g.fillRect(x, e.y - h + 20, 18, h - 20); g.fillStyle = shade(c, 0.15); g.fillRect(x - 3, e.y - 9, 24, 9); g.fillRect(x - 3, e.y - h + 16, 24, 7) }
    g.strokeStyle = shade(c, -0.4); g.lineWidth = 17; g.beginPath(); g.ellipse(e.x, e.y - h + 22, w / 2 + 5, 36, 0, Math.PI, TAU); g.stroke(); g.strokeStyle = c; g.lineWidth = 12; g.stroke()
    g.fillStyle = th.light; poly(g, [[e.x - 8, e.y - h - 22], [e.x + 8, e.y - h - 22], [e.x + 5, e.y - h - 4], [e.x - 5, e.y - h - 4]]); g.fill()
  },
  live(g, e, s, th) { const h = (e.h ?? 4) * TILE; const w = (e.w ?? 3) * TILE; g.fillStyle = alpha(th.metal, 0.9); for (let i = 1; i < 6; i++) { const x = e.x - w / 2 + i * w / 6; g.fillRect(x - 1.6, e.y - h - 6, 3.2, 16); poly(g, [[x - 3, e.y - h + 10], [x + 3, e.y - h + 10], [x, e.y - h + 17]]); g.fill() } },
})

// ---------------------------------------------------------------- settlement: windows in the fog
defineStructure('reach_settlement', {
  assemble: { axis: 'x', size: 32 },
  geom(e) { const w = (e.w ?? 14) * TILE; return { box: { x: e.x - w / 2, y: e.y - 150, w, h: 154 }, label: { x: e.x, y: e.y - 170 }, lights: [{ x: e.x, y: e.y - 40, r: w * 0.6, color: '#ffcf7a', power: 0.6 }] } },
  paint(g, e, s, th, geo) {
    const r = rng('small-hours')
    const b = geo.box
    for (let x = b.x + 6; x < b.x + b.w - 34;) { const w = r.range(26, 44); const h = r.range(40, 104); const c = mix(th.ridge[2], th.ink, r.range(0, 0.4)); g.fillStyle = c; g.fillRect(x, e.y - h, w, h); poly(g, [[x - 4, e.y - h], [x + w / 2, e.y - h - r.range(14, 30)], [x + w + 4, e.y - h]]); g.fill(); if (r() < 0.5) g.fillRect(x + w * 0.7, e.y - h - 26, 6, 22); for (let y = e.y - h + 9; y < e.y - 12; y += 17) for (let q = x + 6; q < x + w - 8; q += 11) if (r() < 0.72) { g.fillStyle = r() < 0.5 ? '#ffd98a' : '#ffb95a'; g.fillRect(q, y, 6, 8) } x += w + r.range(-4, 8) }
  },
})

// ---------------------------------------------------------------- signal mast with a spore cap that throws you upward
const TONE = { low: '#6fbf8b', mid: '#d9c25a', high: '#e88fb0' }
defineStructure('signal_mast', {
  geom(e, s) { const px = (e.pad ?? 0) * TILE; return { solids: e.pad === false ? [] : [{ x: e.x + px - 30, y: e.y - 18, w: 60, h: 12, bounce: Math.sqrt(2 * 1430.6 * (s.bounce * TILE + 6)), oneWay: true, surface: 'grass' }], box: { x: e.x - 70, y: e.y - (e.h ?? 190) - 24, w: 140 + Math.abs(px), h: (e.h ?? 190) + 30 }, lights: [{ x: e.x, y: e.y - (e.h ?? 190) - 6, r: 130, color: TONE[s.attrs.tone] ?? '#f2c14e', power: 0.8 }, { x: e.x + px, y: e.y - 16, r: 80, color: TONE[s.attrs.tone] ?? '#9fd8b4', power: 0.6 }], label: { x: e.x, y: e.y - (e.h ?? 190) - 40 } } },
  paint(g, e, s, th) {
    const h = e.h ?? 190
    const c = TONE[s.attrs.tone] ?? th.light
    g.fillStyle = upright(g, e.x - 6, 12, mix(th.metal, th.wood, 0.4)); poly(g, [[e.x - 7, e.y], [e.x - 2, e.y - h], [e.x + 2, e.y - h], [e.x + 7, e.y]]); g.fill()
    for (let i = 0; i < 8; i++) { const k = i / 8; const w = 9 + 44 * k ** 0.8; const y = e.y - h + 14 + k * h * 0.6; g.fillStyle = mix(th.ridge[1], th.ground.deep, 0.2); poly(g, [[e.x, y - 12], [e.x + w, y + 9], [e.x + w * 0.4, y + 4], [e.x, y + 8], [e.x - w * 0.4, y + 4], [e.x - w, y + 9]]); g.fill(); g.strokeStyle = alpha(c, 0.8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(e.x - w, y + 9); g.lineTo(e.x, y - 12); g.lineTo(e.x + w, y + 9); g.stroke() }
    const px = e.x + (e.pad ?? 0) * TILE
    g.fillStyle = mix(th.pale, c, 0.3); g.fillRect(px - 5, e.y - 12, 10, 12); g.fillStyle = linear(g, 0, e.y - 24, 0, e.y - 6, [mix(c, '#ffffff', 0.45), c, shade(c, -0.45)]); g.beginPath(); g.ellipse(px, e.y - 8, 33, 13, 0, Math.PI, TAU); g.fill(); g.fillStyle = alpha('#ffffff', 0.5); for (const [dx, dy, q] of [[-14, -13, 3], [4, -17, 4], [18, -11, 2.4]]) dot(g, px + dx, e.y + dy, q)
  },
  live(g, e, s, th, geo, t) { const h = e.h ?? 190; const c = TONE[s.attrs.tone] ?? th.light; const p = ((t * 0.6 + e.x * 0.01) % 1); g.strokeStyle = alpha(c, (1 - p) * 0.6); g.lineWidth = 1.6; g.beginPath(); g.arc(e.x, e.y - h - 6, 6 + p * 34, 0, TAU); g.stroke(); g.fillStyle = mix(c, '#ffffff', 0.5); dot(g, e.x, e.y - h - 6, 3.6) },
})

// ---------------------------------------------------------------- relay dish: turns to its bearing
defineStructure('signal_relay', {
  geom(e) { return { box: { x: e.x - 50, y: e.y - 110, w: 100, h: 114 }, label: { x: e.x, y: e.y - 130 }, lights: [{ x: e.x, y: e.y - 74, r: 120, color: '#f2c14e', power: 0.7 }] } },
  paint(g, e, s, th) { g.fillStyle = upright(g, e.x - 5, 10, th.metal); poly(g, [[e.x - 14, e.y], [e.x - 4, e.y - 66], [e.x + 4, e.y - 66], [e.x + 14, e.y]]); g.fill(); g.strokeStyle = shade(th.metal, -0.5); g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { const w = 12 - i * 2.4; line(g, e.x - w, e.y - 6 - i * 15, e.x + w - 2.4, e.y - 21 - i * 15) } g.fillStyle = steel(g, e.y - 7, e.y, th.metal); g.fillRect(e.x - 22, e.y - 7, 44, 7) },
  live(g, e, s, th, geo, t) {
    const a = ((e.shown ?? s.degrees) - 90) * Math.PI / 180
    const k = Math.cos(a)
    g.save(); g.translate(e.x, e.y - 74); g.scale(k >= 0 ? 1 : -1, 1); g.rotate(-0.35 - Math.sin(a) * 0.2)
    g.fillStyle = linear(g, 0, -30, 0, 30, [shade(th.metal, 0.4), shade(th.metal, -0.3)]); g.beginPath(); g.ellipse(6, 0, 7 + Math.abs(k) * 7, 32, 0, 0, TAU); g.fill(); g.fillStyle = shade(th.metal, -0.45); g.beginPath(); g.ellipse(10, 0, 5 + Math.abs(k) * 6, 27, 0, 0, TAU); g.fill(); g.strokeStyle = shade(th.metal, 0.2); g.lineWidth = 2; line(g, 10, -18, 30, 0); line(g, 10, 18, 30, 0); g.fillStyle = th.light; dot(g, 31, 0, 3.6); g.restore()
    for (let i = 0; i < 3; i++) { const p = (t * 0.7 + i / 3) % 1; g.strokeStyle = alpha(th.light, (1 - p) * 0.5); g.lineWidth = 1.6; const d = k >= 0 ? 0 : Math.PI; g.beginPath(); g.arc(e.x + (k >= 0 ? 30 : -30), e.y - 84, 6 + p * 12 * (2 + (s.reach ?? 1)), d - 0.5, d + 0.5); g.stroke() }
  },
  update(e, s, dt) { const d = (((s.degrees - (e.shown ?? s.degrees)) % 360) + 540) % 360 - 180; e.shown = (e.shown ?? s.degrees) + damp(0, d, 2.4, dt) },
})
// Fallback: a sealed crate stencilled with the type, so that an unknown type is still visible.
defineStructure('*', {
  geom(e) { return { solids: [{ x: e.x - 20, y: e.y - 40, w: 40, h: 40, surface: 'wood' }], box: { x: e.x - 24, y: e.y - 44, w: 48, h: 48 }, label: { x: e.x, y: e.y - 60 } } },
  paint(g, e, s, th) { g.fillStyle = steel(g, e.y - 40, e.y, th.wood); rr(g, e.x - 20, e.y - 40, 40, 40, 2); g.fill(); g.strokeStyle = mix(th.wood, th.pale, 0.3); g.lineWidth = 3; g.strokeRect(e.x - 17, e.y - 37, 34, 34); line(g, e.x - 16, e.y - 4, e.x + 16, e.y - 36) },
})
export const structureFor = type => STRUCTURES[type] ?? STRUCTURES['*']
