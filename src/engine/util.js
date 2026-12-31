// Small maths, colour and noise helpers shared by the engine and the art code.
export const TILE = 32
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt))
export const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target))
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
export const easeOut = t => 1 - (1 - clamp(t, 0, 1)) ** 3
export const easeIn = t => clamp(t, 0, 1) ** 3
export const easeInOut = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2 }
export const backOut = t => { t = clamp(t, 0, 1); const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 }
export const TAU = Math.PI * 2
export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
export const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

/** Deterministic random generator (mulberry32). Seeds may be strings. */
export function rng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hash(String(seed))
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.range = (lo, hi) => lo + f() * (hi - lo)
  f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1))
  f.pick = list => list[Math.floor(f() * list.length)]
  return f
}
export function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Periodic 1D value noise with `period` lattice points; returns 0..1. */
export function noise1(seed, period = 256) {
  const r = rng(seed)
  const v = Array.from({ length: period }, r)
  return x => {
    const i = Math.floor(x)
    const f = x - i
    const u = f * f * (3 - 2 * f)
    return lerp(v[((i % period) + period) % period], v[(((i + 1) % period) + period) % period], u)
  }
}
/** Fractal periodic noise over 0..1 (wraps seamlessly). `ridged` gives mountain crests. */
export function fractal(seed, { base = 4, octaves = 5, gain = 0.5, ridged = false } = {}) {
  const n = Array.from({ length: octaves }, (_, i) => noise1(`${seed}/${i}`, base * 2 ** i))
  let norm = 0
  for (let i = 0; i < octaves; i++) norm += gain ** i
  return u => {
    let s = 0
    for (let i = 0; i < octaves; i++) {
      let v = n[i](u * base * 2 ** i)
      if (ridged) v = 1 - Math.abs(v * 2 - 1)
      s += v * gain ** i
    }
    return s / norm
  }
}

// --- colour
const cache = new Map()
export function rgb(hex) {
  let c = cache.get(hex)
  if (!c) {
    const h = hex.slice(1)
    const n = h.length === 3 ? [...h].map(x => x + x).join('') : h
    c = [0, 2, 4].map(i => parseInt(n.slice(i, i + 2), 16))
    cache.set(hex, c)
  }
  return c
}
const hex2 = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')
export const mix = (a, b, t) => { const A = rgb(a); const B = rgb(b); return `#${A.map((v, i) => hex2(lerp(v, B[i], t))).join('')}` }
export const alpha = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})` }
export const shade = (hex, k) => (k < 0 ? mix(hex, '#000000', -k) : mix(hex, '#ffffff', k))

// --- canvas helpers
export function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return c
}
export function linear(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((s, i) => (Array.isArray(s) ? gr.addColorStop(s[0], s[1]) : gr.addColorStop(i / (stops.length - 1), s)))
  return gr
}
export function radial(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r)
  stops.forEach((s, i) => (Array.isArray(s) ? gr.addColorStop(s[0], s[1]) : gr.addColorStop(i / (stops.length - 1), s)))
  return gr
}
export function poly(g, pts, close = true) {
  g.beginPath()
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])))
  if (close) g.closePath()
}
/** Smooth curve through points. */
export function curve(g, pts, close = false) {
  g.beginPath()
  const n = pts.length
  const at = i => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)])
  g.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1])
  }
  if (close) g.closePath()
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r) }
export function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke() }
export function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }

/** Soft round sprite in a colour; cached. Drawn with 'lighter' for glows. */
const glows = new Map()
export function glowSprite(color) {
  let c = glows.get(color)
  if (!c) {
    c = makeCanvas(128, 128)
    const g = c.getContext('2d')
    g.fillStyle = radial(g, 64, 64, 64, [[0, alpha(color, 1)], [0.18, alpha(color, 0.55)], [0.45, alpha(color, 0.18)], [0.75, alpha(color, 0.045)], [1, alpha(color, 0)]])
    g.fillRect(0, 0, 128, 128)
    glows.set(color, c)
  }
  return c
}
export function glow(g, x, y, r, color, a = 1) {
  if (a <= 0.004) return
  const old = g.globalAlpha
  g.globalAlpha = old * Math.min(a, 1)
  g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2)
  g.globalAlpha = old
}
