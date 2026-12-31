// Layered background: gradient sky, orb, stars, noise ridges with silhouettes, volumetric fog, light shafts. Static parts are cached.
import { TAU, alpha, clamp, curve, dot, fractal, glow, lerp, line, linear, makeCanvas, mix, poly, radial, rng } from '../../engine/util.js'

const PERIOD = 1800
const LAYERS = [
  { f: 0.08, y: 0.38, h: 210, base: 5, ridged: true }, { f: 0.18, y: 0.5, h: 180, base: 6, ridged: true },
  { f: 0.34, y: 0.62, h: 130, base: 7 }, { f: 0.55, y: 0.76, h: 105, base: 8 },
]

/** Tileable cloud texture, white with alpha. */
let fogTex = null
function fogTexture() {
  if (fogTex) return fogTex
  const W = 512
  const H = 128
  fogTex = makeCanvas(W, H)
  const g = fogTex.getContext('2d')
  const d = g.createImageData(W, H)
  const r = rng('fog')
  const grids = [[8, 3], [16, 6], [32, 12], [64, 24]].map(([w, h]) => ({ w, h, v: Array.from({ length: w * (h + 1) }, r) }))
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let s = 0
      let amp = 0.5
      for (const q of grids) {
        const gx = x / W * q.w
        const gy = y / H * q.h
        const i = Math.floor(gx)
        const j = Math.floor(gy)
        const u = (gx - i) ** 2 * (3 - 2 * (gx - i))
        const v = (gy - j) ** 2 * (3 - 2 * (gy - j))
        const at = (a, b) => q.v[(a % q.w) + b * q.w]
        s += amp * lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v)
        amp /= 2
      }
      const fall = Math.sin(Math.PI * clamp(y / H, 0, 1)) ** 0.9
      const k = clamp((s - 0.3) * 2.2, 0, 1) * fall
      const o = (y * W + x) * 4
      d.data[o] = d.data[o + 1] = d.data[o + 2] = 255
      d.data[o + 3] = k * 255
    }
  }
  g.putImageData(d, 0, 0)
  return fogTex
}
const tints = new Map()
function fogTint(color) {
  if (!tints.has(color)) {
    const src = fogTexture()
    const c = makeCanvas(src.width, src.height)
    const g = c.getContext('2d')
    g.drawImage(src, 0, 0)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = color
    g.fillRect(0, 0, c.width, c.height)
    tints.set(color, c)
  }
  return tints.get(color)
}
/** Scrolling fog band across the view. */
export function fogBand(g, vw, y, h, color, a, scroll, scale = 2.2) {
  const tex = fogTint(color)
  const w = tex.width * scale
  g.globalAlpha = a
  for (let x = -((((scroll % w) + w) % w)); x < vw; x += w) g.drawImage(tex, x, y, w + 0.5, h)
  g.globalAlpha = 1
}

// --- silhouettes standing on ridges
const FEATURES = {
  pylons(g, x, y, s, r, th) { // way-lamp posts with nothing on the hook, and bare bridge posts
    g.lineWidth = 2.6 * s
    line(g, x, y + 8, x, y - 46 * s)
    if (r() < 0.55) { g.lineWidth = 1.6 * s; line(g, x, y - 46 * s, x + 13 * s, y - 52 * s); line(g, x + 13 * s, y - 52 * s, x + 13 * s, y - 47 * s) } else { line(g, x - 7 * s, y - 38 * s, x + 7 * s, y - 38 * s); g.lineWidth = 1.2 * s; line(g, x - 7 * s, y - 38 * s, x, y - 22 * s); line(g, x + 7 * s, y - 38 * s, x, y - 22 * s) }
  },
  masts(g, x, y, s, r) {
    const h = r.range(80, 170) * s
    g.lineWidth = 3.4 * s
    line(g, x, y + 10, x + 3 * s, y - h)
    const n = 5 + Math.floor(r() * 4)
    for (let i = 0; i < n; i++) {
      const k = i / n
      const w = lerp(6, 30, k ** 0.8) * s
      const yy = y - h + h * 0.12 + k * h * 0.62
      poly(g, [[x + 2, yy - 9 * s], [x + w, yy + 6 * s], [x + w * 0.3, yy + 2 * s], [x - w * 0.3, yy + 2 * s], [x - w, yy + 6 * s]])
      g.fill()
    }
    g.lineWidth = 1.1 * s
    line(g, x + 3 * s, y - h, x + 3 * s, y - h - 14 * s)
    dot(g, x + 3 * s, y - h - 15 * s, 2.2 * s)
  },
  columns(g, x, y, s) {
    const h = 230 * s
    g.fillRect(x - 13 * s, y - h, 26 * s, h + 60)
    g.fillRect(x - 20 * s, y - h, 40 * s, 9 * s)
    g.fillRect(x - 18 * s, y - h + 12 * s, 36 * s, 5 * s)
    g.lineWidth = 8 * s
    g.beginPath(); g.arc(x + 62 * s, y - h, 60 * s, Math.PI, TAU); g.stroke()
  },
  chimneys(g, x, y, s, r) {
    const h = r.range(80, 180) * s
    poly(g, [[x - 10 * s, y + 10], [x - 7 * s, y - h], [x + 7 * s, y - h], [x + 10 * s, y + 10]]); g.fill()
    g.fillRect(x - 10 * s, y - h, 20 * s, 6 * s)
    const w = r.range(40, 80) * s
    g.fillRect(x + 8 * s, y - h * 0.35, w, h * 0.4 + 40)
    for (let i = 0; i < 3; i++) { poly(g, [[x + 8 * s + i * w / 3, y - h * 0.35], [x + 8 * s + i * w / 3, y - h * 0.35 - 14 * s], [x + 8 * s + (i + 1) * w / 3, y - h * 0.35]]); g.fill() }
  },
  shelves(g, x, y, s, r) {
    const h = 260 * s
    const w = 74 * s
    g.fillRect(x, y - h, 5 * s, h + 60)
    g.fillRect(x + w, y - h, 5 * s, h + 60)
    for (let yy = y - h; yy < y + 40; yy += 30 * s) {
      g.fillRect(x, yy, w, 4 * s)
      for (let xx = x + 6 * s; xx < x + w - 5 * s;) { const bw = r.range(3, 8) * s; if (r() < 0.86) { const bh = r.range(14, 24) * s; g.fillRect(xx, yy + 30 * s - bh, bw - 1, bh) } xx += bw }
    }
  },
  timbers(g, x, y, s, r) {
    const h = 190 * s
    g.lineWidth = 9 * s
    line(g, x, y + 40, x, y - h); line(g, x + 92 * s, y + 40, x + 92 * s, y - h)
    line(g, x - 14 * s, y - h, x + 106 * s, y - h)
    g.lineWidth = 5 * s
    line(g, x, y - h + 34 * s, x + 32 * s, y - h); line(g, x + 92 * s, y - h + 34 * s, x + 60 * s, y - h)
    if (r() < 0.5) { g.lineWidth = 1.2 * s; line(g, x + 46 * s, y - h, x + 46 * s, y - h + 40 * s); dot(g, x + 46 * s, y - h + 44 * s, 5 * s) }
  },
  towers(g, x, y, s) {
    const h = 210 * s
    g.fillRect(x - 17 * s, y - h, 34 * s, h + 60)
    for (let i = -2; i <= 2; i++) g.fillRect(x + i * 9 * s - 3 * s, y - h - 9 * s, 6 * s, 10 * s)
    g.fillRect(x - 22 * s, y - h, 44 * s, 6 * s)
    poly(g, [[x - 14 * s, y - h - 8 * s], [x, y - h - 60 * s], [x + 14 * s, y - h - 8 * s]]); g.fill()
  },
  ring(g, x, y, s, r) {
    g.lineWidth = 5 * s
    const h = r.range(50, 120) * s
    line(g, x, y + 10, x, y - h)
    g.beginPath(); g.arc(x, y - h - 16 * s, 16 * s, 0.6, TAU - 0.4); g.stroke()
  },
}
/** One large thing on the horizon that tells the traveller where they are. */
const LANDMARK = {
  aqueduct(g, x, y, ground, th) { // eleven arches, and one that is gone
    const S = 58
    for (let i = 0; i <= 11; i++) {
      const px = x + i * S
      const foot = ground(px) + 30
      const w = i % 4 ? 8 : 12
      g.fillRect(px - w / 2, y + 4, w, Math.max(20, foot - y))
      g.fillRect(px - w / 2 - 3, y + 32, w + 6, 4)
      if (i === 11 || i === 7) { if (i === 7) { g.fillRect(px, y, 13, 9); g.fillRect(px, y + 9, 7, 6) } continue }
      if (i === 6) { /* the last whole arch before the gap */ }
      g.beginPath(); g.moveTo(px, y); g.lineTo(px + S, y); g.lineTo(px + S, y + 34); g.arc(px + S / 2, y + 36, S / 2 - 5, 0, Math.PI, true); g.lineTo(px, y + 34); g.closePath(); g.fill()
      g.fillRect(px, y - 5, S, 3)
      for (let q = 6; q < S; q += 13) g.fillRect(px + q, y - 4, 2, 5)
    }
    g.fillRect(x + 8 * S - 11, y, 11, 8)
    // Light on the parapet
    g.fillStyle = alpha(mix(th.sky.at(-1), '#ffffff', 0.2), 0.4)
    g.fillRect(x, y - 5.6, S * 7 + 12, 1); g.fillRect(x + S * 8 - 10, y - 5.6, S * 3 + 10, 1)
  },
}
const SPACING = { pylons: 190, masts: 62, columns: 124, chimneys: 170, shelves: 96, timbers: 190, towers: 230, ring: 150 }

/** Browsers put off painting a canvas until it is first used. This uses it now, so that the cost falls on the frame that asked for it. */
let pin = null
function settle(c) { pin ??= makeCanvas(1, 1).getContext('2d'); pin.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1) }

export class Backdrop {
  constructor(th, seed = th.name) { this.th = th; this.seed = seed; this.key = ''; this.layers = null; this.t = 0 }
  /** Paints everything for a screen. When only the sharpness changes, the old pictures stay up while the new ones are painted, a piece each frame. */
  build(vw, vh, scale) {
    const key = `${Math.round(vw)}x${Math.round(vh)}@${scale.toFixed(2)}`
    if (key === this.key) return
    this.key = key
    this.scale = scale
    const work = this.bake(vw, vh, Math.min(scale, 1.6))
    const size = `${Math.round(vw)}x${Math.round(vh)}`
    if (this.sky && this.size === size) { this.work = work; return }
    this.size = size
    this.work = work
    while (this.work) this.piece()
  }
  piece() { const r = this.work.next(); if (r.done) { Object.assign(this, r.value); this.work = null } }
  * bake(vw, vh, k) {
    const th = this.th
    const sky = makeCanvas(vw * k, vh * k)
    const g = sky.getContext('2d')
    g.scale(k, k)
    g.fillStyle = linear(g, 0, 0, 0, vh * (th.indoor ? 0.86 : 0.7), th.sky)
    g.fillRect(0, 0, vw, vh)
    const r = rng(`${this.seed}/sky`)
    if (th.stars) {
      for (let i = 0; i < 260 * th.stars; i++) {
        const y = r() ** 1.7 * vh * 0.6
        g.globalAlpha = r.range(0.15, 0.85) * (1 - y / (vh * 0.66)) * th.stars
        g.fillStyle = r() < 0.2 ? th.light : '#ffffff'
        dot(g, r() * vw, y, r() ** 4 * 1.25 + 0.35)
      }
      g.globalAlpha = 1
    }
    if (th.orb) {
      const o = th.orb
      const x = o.x * vw
      const y = o.y * vh
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = radial(g, x, y, o.halo, [[0, alpha(o.color, 0.55)], [0.12, alpha(o.color, 0.3)], [0.4, alpha(th.sky.at(-1), 0.16)], [1, alpha(o.color, 0)]])
      g.fillRect(0, 0, vw, vh)
      g.globalCompositeOperation = 'source-over'
      g.fillStyle = radial(g, x - o.r * 0.3, y - o.r * 0.3, o.r * 1.6, [mix(o.color, '#ffffff', 0.6), o.color])
      dot(g, x, y, o.r)
      g.fillStyle = alpha(th.sky[3], 0.18)
      for (const [dx, dy, q] of [[-8, -4, 0.2], [6, 7, 0.28], [9, -9, 0.13], [-4, 11, 0.12]]) dot(g, x + dx * o.r / 26, y + dy * o.r / 26, q * o.r)
    }
    // High cloud streaks
    for (let i = 0; i < 5; i++) fogBand(g, vw, vh * (0.06 + i * 0.1), vh * 0.14, i % 2 ? th.sky.at(-1) : th.fog, 0.1, i * 317, 2.6 + i * 0.5)
    // Ridges
    settle(sky)
    yield
    const layers = []
    const fogs = []
    for (const [i, L] of LAYERS.entries()) { layers.push(this.ridge(L, i, vh, k)); settle(layers[i].c); yield }
    for (const [i] of LAYERS.entries()) { fogs.push(fogStrip(170 + i * 16, mix(th.fog, th.sky.at(-1), 0.35 - i * 0.08), 2.4 - i * 0.25, k)); yield }
    fogs.push(fogStrip(vh * 0.46, th.fog, 3, k))
    yield
    const near = this.foreground(vh, k)
    settle(near.c)
    return { k, sky, layers, fogs, near }
  }
  ridge(L, i, vh, k) {
    const th = this.th
    const H = Math.ceil(L.h + vh * (1.06 - L.y) + 190 + 60)
    const c = makeCanvas(PERIOD * k, H * k)
    const g = c.getContext('2d')
    g.scale(k, k)
    const f = fractal(`${this.seed}/${i}`, { base: L.base, octaves: i < 2 ? 6 : 5, ridged: L.ridged, gain: L.ridged ? 0.46 : 0.42 })
    const top0 = 190
    const yAt = x => top0 + L.h * (1 - f((((x % PERIOD) + PERIOD) % PERIOD) / PERIOD) ** (L.ridged ? 1.5 : 1)) - (th.indoor ? L.h * 0.2 : 0)
    const col = th.ridge[i]
    const shape = (dx, dy) => { g.beginPath(); g.moveTo(-4, H); for (let x = -4; x <= PERIOD + 4; x += 3) g.lineTo(x, yAt(x + dx) + dy); g.lineTo(PERIOD + 4, H); g.closePath() }
    const r = rng(`${this.seed}/f${i}`)
    // Features first: rooted behind the ridge line.
    const draw = FEATURES[th.feature]
    if (draw && i > 0) {
      const s = [0, 0.55, 0.85, 1.25][i]
      const step = SPACING[th.feature] * s * (i === 3 ? 1.5 : 1)
      const n = Math.max(2, Math.round(PERIOD / step))
      const pts = []
      const tone = mix(col, th.fog, 0.08)
      for (let j = 0; j < n; j++) {
        const x = (j + (th.indoor ? 0.5 : r.range(0.2, 0.8))) * PERIOD / n
        if (!th.indoor && r() < (th.feature === 'masts' ? 0.14 : 0.3)) continue
        const y = yAt(x)
        pts.push([x, y])
        const seed = r()
        for (const off of [-PERIOD, 0, PERIOD]) {
          if (x + off < -260 || x + off > PERIOD + 260) continue
          g.fillStyle = g.strokeStyle = linear(g, 0, y - 180 * s, 0, y + 20, [mix(tone, th.fog, 0.18), tone])
          g.lineCap = 'round'
          draw(g, x + off, y, s, rng(seed * 1e9), th)
        }
      }
      if (th.feature === 'pylons' || th.feature === 'ring') { // slack cables, some cut
        g.strokeStyle = alpha(tone, 0.8)
        g.lineWidth = 0.9 * s
        for (let j = 1; j < pts.length; j++) {
          const [a, b] = [pts[j - 1], pts[j]]
          if (b[0] - a[0] > 330 * s) continue
          g.beginPath(); g.moveTo(a[0], a[1] - 44 * s); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) - 14 * s, b[0], b[1] - 44 * s); g.stroke()
        }
      }
    }
    if (th.landmark && i === 1) { const x = PERIOD * 0.36; g.fillStyle = g.strokeStyle = linear(g, 0, top0 - 60, 0, top0 + 150, [mix(col, th.sky.at(-1), 0.12), mix(col, th.fog, 0.2)]); LANDMARK[th.landmark](g, x, top0 + 8, yAt, th) }
    // Body, then darker shapes offset away from the light to leave lit edges.
    g.save()
    shape(0, 0)
    g.fillStyle = linear(g, 0, top0, 0, H, [[0, mix(col, th.sky.at(-1), i < 2 ? 0.3 : 0.16)], [0.35, col], [1, mix(col, th.fog, 0.5)]])
    g.fill()
    g.clip()
    const dark = th.day ? th.ink : th.ink
    for (const [dx, dy, a] of [[-5, 3.5, 0.22], [-17, 15, 0.16], [-38, 38, 0.14], [22, 66, 0.12]]) {
      shape(dx, dy)
      g.fillStyle = linear(g, 0, top0, 0, top0 + L.h + 130, [[0, alpha(dark, a)], [1, alpha(dark, 0)]])
      g.fill()
    }
    if (i >= 2) { // brush strokes: strata and scrub
      g.strokeStyle = alpha(th.sky.at(-1), 0.06)
      for (let j = 0; j < 80; j++) { const x = r() * PERIOD; const y = yAt(x) + r.range(6, 90); g.lineWidth = r.range(0.6, 2); line(g, x, y, x + r.range(14, 60), y + r.range(-3, 5)) }
    }
    g.restore()
    // Rim light and tufts on the crest.
    g.strokeStyle = alpha(mix(th.sky.at(-1), '#ffffff', 0.15), [0.34, 0.26, 0.2, 0.15][i])
    g.lineWidth = i < 2 ? 1 : 1.3
    g.beginPath()
    for (let x = 0; x <= PERIOD; x += 3) g[x ? 'lineTo' : 'moveTo'](x, yAt(x) + 0.6)
    g.stroke()
    if (i === 3 && !th.indoor) {
      g.strokeStyle = th.ridge[3]
      g.lineWidth = 1.1
      for (let j = 0; j < 420; j++) { const x = r() * PERIOD; const y = yAt(x); line(g, x, y + 2, x + r.range(-3, 5), y - r.range(3, 11)) }
    }
    return { c, L, H, top: top0 }
  }
  /** Dark blurred shapes very close to the camera. */
  foreground(vh, k) {
    const th = this.th
    const H = 170
    const c = makeCanvas(PERIOD * k, H * k)
    const g = c.getContext('2d')
    g.scale(k, k)
    const r = rng(`${this.seed}/near`)
    const blur = 'filter' in g
    g.fillStyle = g.strokeStyle = th.day ? mix(th.ink, th.fog, 0.35) : th.ink
    g.lineCap = 'round'
    for (let j = 0; j < 9; j++) {
      const x = 90 + (j + r.range(0, 0.6)) * (PERIOD - 180) / 9
      const w = r.range(70, 170)
      const h = r.range(18, 54)
      curve(g, [[x - w, H + 20], [x - w * 0.6, H - h * 0.5], [x - w * 0.1, H - h], [x + w * 0.4, H - h * 0.7], [x + w, H + 20]], true); g.fill()
      if (th.style === 'rock' || th.style === 'moss') for (let q = 0; q < 16; q++) { const gx = x + r.range(-w * 0.6, w * 0.6); g.lineWidth = r.range(1.5, 3.4); g.beginPath(); g.moveTo(gx, H); g.quadraticCurveTo(gx + r.range(-6, 6), H - h, gx + r.range(-22, 22), H - h - r.range(14, 58)); g.stroke() }
    }
    if (!blur) return { c, H }
    // Blurred once, as a whole: a filter on every stroke took half a second.
    const soft = makeCanvas(PERIOD * k, H * k)
    const s = soft.getContext('2d')
    s.filter = `blur(${2.2 * k}px)`
    s.drawImage(c, 0, 0)
    return { c: soft, H }
  }

  /**
   * Every layer is baked at screen resolution and copied to whole pixels: an unscaled copy costs a tenth of a scaled one when a
   * machine has no graphics card. Above 1.6 pixels per unit (dense screens) the sprites are scaled instead, to save memory.
   */
  draw(g, cam, dt, bounds, quality = 1) {
    this.t += dt
    if (this.work && (this.turn = !this.turn)) this.piece()
    const { th, k } = this
    const vw = cam.w
    const vh = cam.h
    const X = this.scale / k // sprite pixels -> screen pixels
    const W = Math.ceil(vw * k)
    const H = Math.ceil(vh * k)
    g.save()
    g.setTransform(X, 0, 0, X, 0, 0)
    g.imageSmoothingQuality = 'low'
    g.drawImage(this.sky, 0, 0)
    // Vertical parallax relative to the middle of the level.
    const midY = bounds ? bounds.y + bounds.h - vh * 0.5 : 0
    const dy = clamp((cam.y + cam.h / cam.zoom / 2) - midY, -900, 400)
    const topOf = l => Math.round((vh * l.L.y - l.top - dy * l.L.f * 0.5) * k)
    this.layers.forEach((l, i) => {
      const w = l.c.width
      const x0 = -Math.round((((cam.x * l.L.f + i * 411) % PERIOD) + PERIOD) % PERIOD * k)
      const y = topOf(l)
      const next = this.layers[i + 1]
      // Only the part that nearer ridges do not cover.
      const h = Math.round(Math.min(l.c.height, next ? topOf(next) + (next.top + next.L.h + 12) * k - y : H - y))
      if (h > 0) for (let x = x0; x < W; x += w) { const a = Math.max(0, -x); const b = Math.min(w, W - x); if (b > a) g.drawImage(l.c, a, 0, b - a, h, x + a, y, b - a, h) }
      if (y + l.c.height < H) { g.fillStyle = mix(th.ridge[i], th.fog, 0.5); g.fillRect(0, y + l.c.height - 1, W, H - y - l.c.height + 1) }
      this.fogs[i](g, W, H, y + Math.round((l.top + l.L.h * 0.25) * k), th.fogA * [0.75, 0.7, 0.55, 0.4][i], (cam.x * l.L.f * 1.1 + this.t * (5 + i * 5) + i * 200) * k)
    })
    g.restore()
    if (th.shafts && quality) this.shafts(g, vw, vh, cam)
  }
  shafts(g, vw, vh, cam) {
    g.save()
    g.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 5; i++) {
      const x = (((i * 271 - cam.x * 0.3) % (vw + 400)) + vw + 400) % (vw + 400) - 160
      const a = 0.075 * (0.6 + 0.4 * Math.sin(this.t * 0.35 + i * 2.1))
      const w = 50 + (i * 37) % 60
      g.fillStyle = linear(g, 0, 0, 0, vh * 0.92, [alpha(this.th.shafts, a), alpha(this.th.shafts, a * 0.5), alpha(this.th.shafts, 0)])
      poly(g, [[x, -10], [x + w, -10], [x + w + 170, vh], [x + 60, vh]]); g.fill()
    }
    g.restore()
  }
  front(g, cam, bounds) {
    const { k } = this
    const X = this.scale / k
    const W = Math.ceil(cam.w * k)
    const H = Math.ceil(cam.h * k)
    const low = bounds ? clamp((cam.y + cam.h / cam.zoom - (bounds.y + bounds.h)) * 0.5, -46, 0) : 0
    const y = Math.round((cam.h - this.near.H + 34 - low) * k)
    g.save()
    g.setTransform(X, 0, 0, X, 0, 0)
    const { c } = this.near
    if (y < H) for (let x = -Math.round((((cam.x * 1.45) % PERIOD) + PERIOD) % PERIOD * k); x < W; x += c.width) if (x + c.width > 0) g.drawImage(c, x, y)
    this.fogs[4](g, W, H, Math.round((cam.h * 0.66 - low * 0.4) * k), this.th.fogA * 0.28, (cam.x * 1.15 + this.t * 26) * k)
    g.restore()
  }
}
/** A fog band baked at its final size, so that drawing it is a plain copy. */
function fogStrip(h, color, scale, k) {
  const tex = fogTint(color)
  const c = makeCanvas(tex.width * scale * k, h * k)
  c.getContext('2d').drawImage(tex, 0, 0, c.width, c.height)
  settle(c)
  return (g, W, H, y, a, scroll) => {
    if (y >= H || y + c.height <= 0) return
    g.globalAlpha = a
    for (let x = -Math.round(((scroll % c.width) + c.width) % c.width); x < W; x += c.width) { const s = Math.max(0, -x); const w = Math.min(c.width - s, W - x - s); if (w > 0) g.drawImage(c, s, 0, w, c.height, x + s, y, w, c.height) }
    g.globalAlpha = 1
  }
}
export { glow }
