// Ground and walls. Solids are painted as one mass, textured by style, with dressing only on exposed edges.
import { TAU, alpha, dot, fractal, line, linear, mix, poly, rng } from '../../engine/util.js'

/** Parts of [a, b] not covered by the given intervals. */
export function uncovered(a, b, covers) {
  let out = [[a, b]]
  for (const [c, d] of covers) out = out.flatMap(([p, q]) => (d <= p || c >= q ? [[p, q]] : [[p, c], [d, q]].filter(([x, y]) => y - x > 0.5)))
  return out
}
/** Exposed edges of a list of solids: {side, x0, x1, y | x, y0, y1, solid}. */
export function edgesOf(solids) {
  const out = []
  for (const s of solids) {
    const near = solids.filter(o => o !== s && o.x <= s.x + s.w && o.x + o.w >= s.x && o.y <= s.y + s.h && o.y + o.h >= s.y)
    const span = (test, lo, hi) => near.filter(test).map(o => [o[lo], o[lo] + o[hi]])
    for (const [p, q] of uncovered(s.x, s.x + s.w, span(o => o.y < s.y && o.y + o.h >= s.y, 'x', 'w'))) out.push({ side: 'top', x0: p, x1: q, y: s.y, solid: s })
    for (const [p, q] of uncovered(s.x, s.x + s.w, span(o => o.y <= s.y + s.h && o.y + o.h > s.y + s.h, 'x', 'w'))) out.push({ side: 'bottom', x0: p, x1: q, y: s.y + s.h, solid: s })
    for (const [p, q] of uncovered(s.y, s.y + s.h, span(o => o.x < s.x && o.x + o.w >= s.x, 'y', 'h'))) out.push({ side: 'left', y0: p, y1: q, x: s.x, solid: s })
    for (const [p, q] of uncovered(s.y, s.y + s.h, span(o => o.x <= s.x + s.w && o.x + o.w > s.x + s.w, 'y', 'h'))) out.push({ side: 'right', y0: p, y1: q, x: s.x + s.w, solid: s })
  }
  return out
}

/** Lays a floor over the ground inside a room: no ash drifts and no weeds indoors. */
export function layFloor(edges, room, floor) {
  return edges.flatMap(e => {
    const x0 = Math.max(e.x0, room.x)
    const x1 = Math.min(e.x1, room.x + room.w)
    if (e.side !== 'top' || x1 <= x0 || e.y <= room.y || e.y > room.y + room.h) return [e]
    return [[e.x0, x0], [x0, x1, floor], [x1, e.x1]].filter(([a, b]) => b > a).map(([a, b, f]) => ({ ...e, x0: a, x1: b, floor: f }))
  })
}

const rough = { rock: 5, moss: 5, mine: 6, frost: 1.5, masonry: 0, plate: 0, ashlar: 0, wood: 0 }
const wob = fractal('wobble', { base: 64, octaves: 3 })
const jag = (v, amp) => (wob(((v / 2400) % 1 + 1) % 1) - 0.5) * 2 * amp

/** Outline of a solid; exposed vertical and bottom sides wobble on natural styles. The walkable top stays straight. */
function outline(g, s, exposed, amp) {
  const has = side => amp && exposed.some(e => e.solid === s && e.side === side)
  const [l, r, b] = [has('left'), has('right'), has('bottom')]
  g.moveTo(s.x, s.y)
  g.lineTo(s.x + s.w, s.y)
  if (r) for (let y = s.y + 8; y < s.y + s.h; y += 9) g.lineTo(s.x + s.w - Math.abs(jag(y + s.x * 3, amp)) * Math.min(1, (y - s.y) / 30) - 0.5, y)
  g.lineTo(s.x + s.w, s.y + s.h)
  if (b) for (let x = s.x + s.w - 8; x > s.x; x -= 9) g.lineTo(x, s.y + s.h + jag(x + s.y * 5, amp * 1.6))
  g.lineTo(s.x, s.y + s.h)
  if (l) for (let y = s.y + s.h - 8; y > s.y; y -= 9) g.lineTo(s.x + Math.abs(jag(y - s.x * 2, amp)) * Math.min(1, (y - s.y) / 30) + 0.5, y)
  g.closePath()
}

const TEXTURE = {
  rock(g, a, p, r) {
    // Beds of the old ground, laid down flat and since bent a little. World coordinates, so chunks agree.
    const bed = (x, n) => n * 62 + Math.sin(x * 0.0093 + n * 1.7) * 11 + Math.sin(x * 0.031 + n) * 3.5
    for (let n = Math.floor((a.y - 90) / 62); n * 62 < a.y + a.h + 20; n++) {
      const h = 16 + (((n * 37) % 23) + 23) % 23
      g.fillStyle = n % 3 ? alpha(p.top, 0.075) : alpha(p.line, 0.34)
      g.beginPath(); for (let x = a.x; x <= a.x + a.w; x += 16) g.lineTo(x, bed(x, n)); for (let x = a.x + a.w; x >= a.x; x -= 16) g.lineTo(x, bed(x, n) + h + Math.sin(x * 0.05) * 2); g.closePath(); g.fill()
      g.strokeStyle = alpha(p.top, 0.2); g.lineWidth = 1; g.beginPath(); for (let x = a.x; x <= a.x + a.w; x += 16) g.lineTo(x, bed(x, n)); g.stroke()
    }
    for (let i = 0; i < a.w * a.h / 2600; i++) {
      const x = a.x + r() * a.w
      const y = a.y + r() * a.h
      const s = r.range(8, 34)
      g.fillStyle = r() < 0.5 ? alpha(p.top, 0.045) : alpha(p.line, 0.28)
      const n = r.int(5, 7)
      poly(g, Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * TAU) * s * r.range(0.7, 1.2), y + Math.sin(k / n * TAU) * s * 0.55 * r.range(0.7, 1.2)])); g.fill()
      if (r() < 0.5) { g.strokeStyle = alpha(p.top, 0.09); g.lineWidth = 0.8; line(g, x - s * 0.7, y - s * 0.35, x + s * 0.5, y - s * 0.45) }
    }
    g.strokeStyle = alpha(p.line, 0.6)
    for (let i = 0; i < a.w * a.h / 14000; i++) {
      let x = a.x + r() * a.w
      let y = a.y + r() * a.h
      g.lineWidth = r.range(0.7, 1.6)
      g.beginPath(); g.moveTo(x, y)
      for (let k = 0; k < 4; k++) { x += r.range(-14, 16); y += r.range(6, 20); g.lineTo(x, y) }
      g.stroke()
    }
  },
  mine(g, a, p, r, th) {
    TEXTURE.rock(g, a, p, r)
    for (let i = 0; i < a.w * a.h / 9000; i++) { const x = a.x + r() * a.w; const y = a.y + r() * a.h; g.fillStyle = alpha(r() < 0.3 ? th.accent ?? th.light : th.light, 0.55); poly(g, [[x, y - 2.6], [x + 2, y], [x, y + 2.4], [x - 1.8, y]]); g.fill() }
  },
  masonry(g, a, p, r) { bricks(g, a, p, r, 44, 20, 0.5) },
  ashlar(g, a, p, r) { bricks(g, a, p, r, 64, 32, 0.35) },
  frost(g, a, p, r) { bricks(g, a, p, r, 52, 26, 0.4); for (let i = 0; i < a.w * a.h / 5000; i++) { g.fillStyle = alpha('#ffffff', 0.035); dot(g, a.x + r() * a.w, a.y + r() * a.h, r.range(3, 16)) } },
  plate(g, a, p, r) {
    const S = 64
    for (let y = Math.floor(a.y / S) * S; y < a.y + a.h; y += S) {
      for (let x = Math.floor(a.x / S) * S; x < a.x + a.w; x += S) {
        const q = rng(x * 31 + y * 17 + 5)
        g.fillStyle = q() < 0.5 ? alpha(p.top, q.range(0, 0.07)) : alpha(p.line, q.range(0, 0.25))
        g.fillRect(x, y, S, S)
        g.strokeStyle = alpha(p.line, 0.8); g.lineWidth = 1.4; g.strokeRect(x, y, S, S)
        g.strokeStyle = alpha(p.top, 0.14); g.lineWidth = 0.8; line(g, x + 1.5, y + 1.5, x + S - 1.5, y + 1.5)
        g.fillStyle = alpha(p.top, 0.26)
        for (const [dx, dy] of [[6, 6], [S - 6, 6], [6, S - 6], [S - 6, S - 6]]) dot(g, x + dx, y + dy, 1.5)
        if (q() < 0.16) { g.strokeStyle = alpha(p.line, 0.7); g.lineWidth = 2; for (let k = 0; k < 4; k++) line(g, x + 18, y + 22 + k * 7, x + 46, y + 22 + k * 7) }
        if (q() < 0.3) { g.fillStyle = linear(g, 0, y, 0, y + S, ['rgba(120,60,30,.18)', 'rgba(120,60,30,0)']); g.fillRect(x + q() * 40, y, q.range(3, 14), S) }
      }
    }
  },
  wood(g, a, p, r) {
    for (let y = Math.floor(a.y / 11) * 11; y < a.y + a.h; y += 11) { g.fillStyle = alpha(r() < 0.5 ? '#000000' : p.top, r.range(0.02, 0.12)); g.fillRect(a.x, y, a.w, 11); g.fillStyle = alpha(p.line, 0.7); g.fillRect(a.x, y, a.w, 1) }
  },
}
TEXTURE.moss = TEXTURE.rock
function bricks(g, a, p, r, bw, bh, contrast) {
  for (let y = Math.floor(a.y / bh) * bh; y < a.y + a.h; y += bh) {
    const off = (Math.round(y / bh) & 1) * bw / 2
    for (let x = Math.floor(a.x / bw) * bw - off; x < a.x + a.w; x += bw) {
      const q = rng(Math.round(x) * 31 + y * 17)
      g.fillStyle = q() < 0.5 ? alpha(p.top, q() * 0.16 * contrast * 2) : alpha(p.line, q() * 0.5 * contrast)
      g.fillRect(x, y, bw, bh)
      g.fillStyle = alpha(p.line, 0.75); g.fillRect(x, y, bw, 1.3); g.fillRect(x, y, 1.3, bh)
      g.fillStyle = alpha(p.top, 0.16); g.fillRect(x + 1.4, y + 1.4, bw - 2, 0.9)
      if (q() < 0.07) { g.strokeStyle = alpha(p.line, 0.8); g.lineWidth = 0.9; g.beginPath(); g.moveTo(x + q() * bw, y); g.lineTo(x + q() * bw, y + bh * 0.5); g.lineTo(x + q() * bw, y + bh); g.stroke() }
    }
  }
}

const TOP = {
  rock(g, e, p, r) { // drifted ash cap
    cap(g, e, p, 5, 7, r)
    for (let x = e.x0 + r.range(4, 30); x < e.x1 - 4; x += r.range(12, 58)) {
      const k = r()
      if (k < 0.55) tuft(g, x, e.y, r, mix(p.top, p.line, 0.45), 4, 13)
      else if (k < 0.8) { g.fillStyle = mix(p.base, p.top, 0.35); g.beginPath(); g.ellipse(x, e.y + 0.5, r.range(3, 7), r.range(2, 4), 0, Math.PI, TAU); g.fill() }
    }
  },
  moss(g, e, p, r) {
    cap(g, e, p, 8, 13, r)
    for (let x = e.x0 + 3; x < e.x1 - 3; x += r.range(5, 15)) tuft(g, x, e.y + 1, r, r() < 0.35 ? p.top : mix(p.top, p.deep, 0.35), 5, r() < 0.12 ? 26 : 13)
    for (let x = e.x0 + r.range(10, 90); x < e.x1 - 8; x += r.range(70, 190)) { const h = r.range(7, 13); g.strokeStyle = mix(p.rim, p.base, 0.4); g.lineWidth = 1.4; line(g, x, e.y, x, e.y - h); g.fillStyle = p.rim; g.beginPath(); g.ellipse(x, e.y - h, 4.4, 3.2, 0, Math.PI, TAU); g.fill() }
  },
  masonry(g, e, p) { slab(g, e, p, 7, 4); g.fillStyle = p.rim; g.globalAlpha = 0.8; g.fillRect(e.x0, e.y + 9.5, e.x1 - e.x0, 1.3); g.globalAlpha = 1; g.fillStyle = alpha(p.rim, 0.5); for (let x = Math.ceil(e.x0 / 32) * 32; x < e.x1 - 6; x += 32) { poly(g, [[x, e.y + 14], [x + 4, e.y + 18], [x, e.y + 22], [x - 4, e.y + 18]]); g.fill() } },
  ashlar(g, e, p) { slab(g, e, p, 9, 5) },
  frost(g, e, p, r) { slab(g, e, p, 5, 2); g.fillStyle = alpha('#ffffff', 0.6); for (let x = e.x0 + 4; x < e.x1 - 6; x += r.range(8, 26)) { g.beginPath(); g.moveTo(x, e.y + 5); g.lineTo(x + 1.6, e.y + r.range(8, 16)); g.lineTo(x + 3.2, e.y + 5); g.fill() } },
  plate(g, e, p) {
    slab(g, e, p, 6, 1)
    g.fillStyle = alpha(p.line, 0.9)
    for (let x = Math.ceil(e.x0 / 16) * 16; x < e.x1 - 3; x += 16) dot(g, x, e.y + 3.2, 1.1)
    g.save(); g.beginPath(); g.rect(e.x0, e.y + 8, e.x1 - e.x0, 5); g.clip()
    g.fillStyle = alpha(p.rim, 0.3)
    for (let x = Math.floor(e.x0 / 14) * 14; x < e.x1; x += 14) { poly(g, [[x, e.y + 13], [x + 5, e.y + 8], [x + 11, e.y + 8], [x + 6, e.y + 13]]); g.fill() }
    g.restore()
  },
  wood(g, e, p) { slab(g, e, p, 4, 2) },
}
TOP.mine = (g, e, p, r) => { cap(g, e, p, 3, 6, r); for (let x = e.x0 + r.range(8, 40); x < e.x1 - 6; x += r.range(26, 80)) { g.fillStyle = mix(p.base, p.top, r.range(0.1, 0.5)); const s = r.range(2.5, 7); poly(g, [[x - s, e.y + 1], [x - s * 0.5, e.y - s * 0.8], [x + s * 0.4, e.y - s], [x + s, e.y + 1]]); g.fill() } }

function cap(g, e, p, depth, vary, r) {
  const w = e.x1 - e.x0
  g.fillStyle = linear(g, 0, e.y - 1, 0, e.y + depth + vary, [p.top, mix(p.top, p.base, 0.7)])
  g.beginPath(); g.moveTo(e.x0, e.y)
  g.lineTo(e.x1, e.y)
  for (let x = e.x1; x > e.x0; x -= 6) g.lineTo(x, e.y + depth * 0.4 + (wob((((x + e.y * 7) / 900) % 1 + 1) % 1)) * vary)
  g.lineTo(e.x0, e.y + depth * 0.5); g.closePath(); g.fill()
  g.fillStyle = alpha(p.rim, 0.75)
  g.fillRect(e.x0, e.y - 0.5, w, 1.3)
}
function slab(g, e, p, h, over) {
  const w = e.x1 - e.x0
  g.fillStyle = linear(g, 0, e.y, 0, e.y + h, [p.top, mix(p.top, p.base, 0.55)])
  g.fillRect(e.x0 - (over ? 2 : 0), e.y, w + (over ? 4 : 0), h)
  g.fillStyle = alpha(p.rim, 0.85); g.fillRect(e.x0 - (over ? 2 : 0), e.y, w + (over ? 4 : 0), 1.3)
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(e.x0, e.y + h, w, 2.4)
}
function tuft(g, x, y, r, color, n, h) {
  g.strokeStyle = color
  g.lineCap = 'round'
  for (let i = 0; i < n; i++) { g.lineWidth = r.range(0.7, 1.4); const lean = r.range(-6, 7); const hh = r.range(h * 0.4, h); g.beginPath(); g.moveTo(x + r.range(-3, 3), y + 1); g.quadraticCurveTo(x + lean * 0.3, y - hh * 0.6, x + lean, y - hh); g.stroke() }
}

/** Paints all solids that intersect the area. */
export function paintTerrain(g, area, solids, edges, th) {
  const big = { x: area.x - 40, y: area.y - 40, w: area.w + 80, h: area.h + 80 }
  const hit = solids.filter(s => !s.hidden && s.x < big.x + big.w && s.x + s.w > big.x && s.y < big.y + big.h && s.y + s.h > big.y)
  if (!hit.length) return
  const p = th.ground
  const woodPal = p => ({ ...p, base: th.wood, top: mix(th.wood, th.pale, 0.35), deep: mix(th.wood, '#000000', 0.6), line: mix(th.wood, '#000000', 0.6) })
  const byStyle = new Map()
  for (const s of hit) { const k = s.style ?? th.style; byStyle.set(k, [...(byStyle.get(k) ?? []), s]) }
  for (const [style, list] of byStyle) {
    const pal = style === 'wood' ? woodPal(p) : p
    const amp = rough[style] ?? 0
    g.save()
    g.beginPath()
    for (const s of list) outline(g, s, edges, amp)
    g.fillStyle = pal.base
    g.fill()
    g.clip()
    const seed = rng(`${Math.round(area.x)},${Math.round(area.y)},${style}`)
    // Texture is generated on a fixed grid so that neighbouring chunks agree.
    const G = 256
    for (let cy = Math.floor(big.y / G) * G; cy < big.y + big.h; cy += G) for (let cx = Math.floor(big.x / G) * G; cx < big.x + big.w; cx += G) (TEXTURE[style] ?? TEXTURE.rock)(g, { x: cx, y: cy, w: G, h: G }, pal, rng(`${cx},${cy}`), th)
    seed()
    // Depth: darker away from exposed tops.
    for (const s of list) {
      const depth = Math.min(s.h, 300)
      g.fillStyle = linear(g, 0, s.y, 0, s.y + depth, [[0, alpha(pal.deep, 0)], [0.25, alpha(pal.deep, 0.22)], [1, alpha(pal.deep, 0.94)]])
      g.fillRect(s.x - 6, s.y, s.w + 12, depth)
      if (s.h > depth) { g.fillStyle = alpha(pal.deep, 0.94); g.fillRect(s.x - 6, s.y + depth - 0.5, s.w + 12, s.h - depth + 12) }
    }
    for (const e of edges) {
      if (!list.includes(e.solid)) continue
      if (e.side === 'left') { g.fillStyle = linear(g, e.x, 0, e.x + 16, 0, [alpha(pal.rim, 0.2), alpha(pal.rim, 0)]); g.fillRect(e.x, e.y0, 16, e.y1 - e.y0) }
      if (e.side === 'right') { g.fillStyle = linear(g, e.x - 16, 0, e.x, 0, ['rgba(0,0,0,0)', 'rgba(0,0,0,.35)']); g.fillRect(e.x - 16, e.y0, 16, e.y1 - e.y0) }
      if (e.side === 'bottom') { g.fillStyle = linear(g, 0, e.y - 22, 0, e.y, ['rgba(0,0,0,0)', 'rgba(0,0,0,.5)']); g.fillRect(e.x0, e.y - 22, e.x1 - e.x0, 30) }
    }
    g.restore()
    for (const e of edges) if (e.side === 'top' && list.includes(e.solid)) (TOP[e.floor ?? style] ?? TOP.rock)(g, e, e.floor === 'wood' ? woodPal(p) : pal, rng(`${e.x0},${e.y}`))
    if (amp) for (const e of edges) { // roots and drips under overhangs
      if (e.side !== 'bottom' || !list.includes(e.solid)) continue
      const r = rng(`b${e.x0},${e.y}`)
      g.strokeStyle = mix(pal.deep, pal.base, 0.5)
      for (let x = e.x0 + 8; x < e.x1 - 8; x += r.range(18, 60)) { g.lineWidth = r.range(0.8, 1.8); g.beginPath(); g.moveTo(x, e.y - 2); g.quadraticCurveTo(x + r.range(-6, 6), e.y + 10, x + r.range(-9, 9), e.y + r.range(9, 26)); g.stroke() }
    }
  }
}

/** One-way platforms: planks on brackets, or metal grating. */
export function paintOneWay(g, s, th) {
  const metal = th.surface === 'metal' || s.style === 'metal'
  const base = metal ? th.metal : th.wood
  const h = 8
  g.fillStyle = linear(g, 0, s.y, 0, s.y + h, [mix(base, th.pale, 0.35), mix(base, '#000000', 0.35)])
  g.beginPath(); g.roundRect(s.x, s.y, s.w, h, 1.5); g.fill()
  g.fillStyle = alpha(th.ground.rim, 0.6); g.fillRect(s.x + 1, s.y, s.w - 2, 1.1)
  g.strokeStyle = 'rgba(0,0,0,.45)'
  g.lineWidth = 1
  for (let x = s.x + 16; x < s.x + s.w - 4; x += 16) line(g, x, s.y + 1, x, s.y + h)
  g.strokeStyle = g.fillStyle = mix(base, '#000000', 0.45)
  g.lineWidth = 3
  for (const [x, d] of [[s.x + 5, 1], [s.x + s.w - 5, -1]]) { line(g, x, s.y + h, x, s.y + h + 13); line(g, x, s.y + h + 12, x + d * 11, s.y + h) }
}
export function paintLadder(g, l, th) {
  const metal = ['metal', 'stone'].includes(th.surface) && l.style !== 'wood'
  const c = metal ? th.metal : th.wood
  const cx = l.x + l.w / 2
  g.lineCap = 'round'
  for (const dx of [-9, 9]) { g.strokeStyle = mix(c, '#000000', 0.45); g.lineWidth = 4; line(g, cx + dx, l.y - 12, cx + dx, l.y + l.h); g.strokeStyle = mix(c, th.pale, 0.28); g.lineWidth = 1.4; line(g, cx + dx - 0.8, l.y - 12, cx + dx - 0.8, l.y + l.h) }
  for (let y = l.y + 4; y < l.y + l.h - 2; y += 11) { g.strokeStyle = mix(c, '#000000', 0.5); g.lineWidth = 3.4; line(g, cx - 9, y + 1, cx + 9, y + 1); g.strokeStyle = mix(c, th.pale, 0.36); g.lineWidth = 1.7; line(g, cx - 8, y, cx + 8, y) }
}
