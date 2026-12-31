// Dependency map: ws.graph() laid out in layers (needs below), drawn as sockets and cables.
import { HOLO } from '../content/palettes.js'
import { alpha } from '../engine/util.js'
import { h } from './dom.js'

const COLORS = { resource: HOLO.create, data: HOLO.read, variable: '#e8a23d', local: '#d9b44a', output: '#f3e3c2', provider: '#7b8c9a', module: '#9aa5b1' }
export function drawGraph(canvas, ws, list) {
  let gr = { nodes: [], edges: [] }
  try { gr = ws?.graph() ?? gr } catch { /* unreadable page */ }
  const nodes = gr.nodes.filter(n => n.kind !== 'provider')
  const ids = new Set(nodes.map(n => n.id))
  const edges = gr.edges.filter(e => ids.has(e.from) && ids.has(e.to))
  const depth = new Map()
  const level = (id, seen = new Set()) => { if (depth.has(id)) return depth.get(id); if (seen.has(id)) return 0; seen.add(id); const d = Math.max(-1, ...edges.filter(e => e.from === id).map(e => level(e.to, seen))) + 1; depth.set(id, d); return d }
  nodes.forEach(n => level(n.id))
  const rows = []
  for (const n of nodes) (rows[depth.get(n.id)] ??= []).push(n)
  const W = canvas.parentElement.clientWidth
  const H = Math.max(150, rows.length * 92 + 24)
  const k = Math.min(devicePixelRatio || 1, 2)
  canvas.width = W * k; canvas.height = H * k
  canvas.style.height = `${H}px`
  const g = canvas.getContext('2d')
  g.scale(k, k)
  if (!nodes.length) { g.fillStyle = '#9fb0c4'; g.font = '14px Georgia, serif'; g.fillText('The page declares nothing, or cannot be read.', 16, 40); return }
  const pos = new Map()
  g.font = '600 12px ui-monospace, Menlo, Consolas, monospace'
  const cols = rows.map(r => r.length)
  rows.forEach((r, i) => r.forEach((n, j) => pos.set(n.id, [W * (j + 0.5) / cols[i], H - 46 - i * 92])))
  for (const e of edges) { const [a, b] = [pos.get(e.from), pos.get(e.to)]; for (const [c, w] of [[alpha(HOLO.create, 0.16), 7], [alpha(HOLO.create, 0.85), 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] + 14); g.bezierCurveTo(a[0], (a[1] + b[1]) / 2 + 8, b[0], (a[1] + b[1]) / 2 - 8, b[0], b[1] - 15); g.stroke() } }
  for (const n of nodes) {
    const [x, y] = pos.get(n.id)
    const c = COLORS[n.kind] ?? '#9fb0c4'
    const max = W / cols[depth.get(n.id)] - 12
    let text = n.id
    while (g.measureText(text).width > max - 22 && text.length > 6) text = `${text.slice(0, -2)}\u2026`.replace('\u2026\u2026', '\u2026')
    const w = Math.min(max, g.measureText(text).width + 24)
    g.fillStyle = '#0d141c'; g.beginPath(); g.roundRect(x - w / 2, y - 14, w, 28, 4); g.fill(); g.strokeStyle = c; g.lineWidth = 1.5; g.stroke()
    g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 0.5)
  }
  list?.replaceChildren(...nodes.map(n => { const d = edges.filter(e => e.from === n.id).map(e => e.to); return h('li.sr', {}, `${n.id}${d.length ? ` needs ${d.join(', ')}` : ''}`) }))
}
