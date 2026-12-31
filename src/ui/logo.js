// Lettering built like the structures in the game: every letter is a truss of girders with riveted joints.
import { alpha, dot, line, mix, rng } from '../engine/util.js'

// Strokes on a 4 x 6 grid (x 0..4, y 0..6 downward).
const GLYPHS = {
  A: [[0, 6, 0, 2], [0, 2, 2, 0], [2, 0, 4, 2], [4, 2, 4, 6], [0, 4, 4, 4]], B: [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 3, 3], [0, 3, 3, 3], [3, 3, 4, 4.5], [4, 4.5, 3, 6], [3, 6, 0, 6]], C: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5]],
  D: [[0, 0, 0, 6], [0, 0, 2.5, 0], [2.5, 0, 4, 2], [4, 2, 4, 4], [4, 4, 2.5, 6], [2.5, 6, 0, 6]], E: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 3, 3, 3], [0, 6, 4, 6]], F: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 3, 3, 3]], G: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 4, 6], [4, 6, 4, 3], [4, 3, 2.4, 3]],
  H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[2, 0, 2, 6], [1, 0, 3, 0], [1, 6, 3, 6]], K: [[0, 0, 0, 6], [4, 0, 0, 3.4], [1.4, 2.6, 4, 6]], L: [[0, 0, 0, 6], [0, 6, 4, 6]], M: [[0, 6, 0, 0], [0, 0, 2, 3], [2, 3, 4, 0], [4, 0, 4, 6]], N: [[0, 6, 0, 0], [0, 0, 4, 6], [4, 6, 4, 0]],
  O: [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5], [0, 5, 0, 1], [0, 1, 1, 0]], P: [[0, 6, 0, 0], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2.4], [4, 2.4, 3, 3.4], [3, 3.4, 0, 3.4]], R: [[0, 6, 0, 0], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2.2], [4, 2.2, 3, 3.2], [3, 3.2, 0, 3.2], [2, 3.2, 4, 6]],
  S: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 2], [0, 2, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5]], T: [[0, 0, 4, 0], [2, 0, 2, 6]], U: [[0, 0, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 0]], V: [[0, 0, 2, 6], [2, 6, 4, 0]], W: [[0, 0, 1, 6], [1, 6, 2, 3], [2, 3, 3, 6], [3, 6, 4, 0]], X: [[0, 0, 4, 6], [4, 0, 0, 6]], Y: [[0, 0, 2, 3], [4, 0, 2, 3], [2, 3, 2, 6]], Z: [[0, 0, 4, 0], [4, 0, 0, 6], [0, 6, 4, 6]],
}
export const girderWidth = (text, s) => [...text].reduce((n, c) => n + (c === ' ' ? 3.4 : 5.5) * s, 0) - 1.5 * s
/** k: 0..1 assembly progress. Letters land one girder at a time. */
export function drawGirders(g, text, x, y, s, { k = 1, metal = '#9aa7b8', light = '#e8a23d', t = 0, ghost = 0 } = {}) {
  const r = rng(text)
  const total = [...text].reduce((n, c) => n + (GLYPHS[c]?.length ?? 0), 0)
  let i = 0
  g.save()
  g.lineCap = 'butt'
  for (const c of text) {
    for (const [x0, y0, x1, y1] of GLYPHS[c] ?? []) {
      const q = Math.min(1, Math.max(0, (k * (total + 8) - i) / 8))
      const [dx, dy, da] = [r.range(-60, 60), r.range(-90, -20), r.range(-1, 1)]
      i++
      if (ghost > 0.01) { g.globalAlpha = ghost * (1 - q); g.strokeStyle = '#4fe3d0'; g.lineWidth = 1; line(g, x + x0 * s, y + y0 * s, x + x1 * s, y + y1 * s) }
      if (q <= 0) continue
      const e = 1 - (1 - q) ** 3
      const ax = x + x0 * s
      const ay = y + y0 * s
      const len = Math.hypot(x1 - x0, y1 - y0) * s
      g.save()
      g.globalAlpha = e
      g.translate(ax + dx * (1 - e), ay + dy * (1 - e))
      g.rotate(Math.atan2(y1 - y0, x1 - x0) + da * (1 - e))
      const w = s * 0.92
      g.fillStyle = '#0a0e15'; g.fillRect(-w * 0.34, -w / 2 - 1.2, len + w * 0.68, w + 3)
      const gr = g.createLinearGradient(0, -w / 2, 0, w / 2)
      gr.addColorStop(0, mix(metal, light, 0.35)); gr.addColorStop(0.18, metal); gr.addColorStop(0.82, mix(metal, '#0a0e15', 0.45)); gr.addColorStop(1, mix(metal, '#0a0e15', 0.7))
      g.fillStyle = gr
      g.fillRect(-w * 0.3, -w / 2, len + w * 0.6, w * 0.24); g.fillRect(-w * 0.3, w * 0.26, len + w * 0.6, w * 0.24)
      g.strokeStyle = mix(metal, '#0a0e15', 0.3); g.lineWidth = Math.max(1, s * 0.12)
      const n = Math.max(1, Math.round(len / (w * 0.9)))
      for (let j = 0; j < n; j++) { const a = j * len / n; const b = (j + 1) * len / n; if (j % 2) line(g, a, -w * 0.28, b, w * 0.28); else line(g, a, w * 0.28, b, -w * 0.28) }
      g.fillStyle = alpha(light, 0.9); g.fillRect(-w * 0.3, -w / 2, len + w * 0.6, 1)
      g.restore()
      if (q === 1) for (const [px, py] of [[x0, y0], [x1, y1]]) { g.fillStyle = '#0a0e15'; dot(g, x + px * s, y + py * s, s * 0.5); g.fillStyle = mix(metal, light, 0.25); dot(g, x + px * s, y + py * s, s * 0.36); g.fillStyle = mix(light, '#ffffff', 0.4 + 0.2 * Math.sin(t * 2 + px + i)); dot(g, x + px * s - s * 0.08, y + py * s - s * 0.08, s * 0.12) }
    }
    x += (c === ' ' ? 3.4 : 5.5) * s
  }
  g.restore()
}
