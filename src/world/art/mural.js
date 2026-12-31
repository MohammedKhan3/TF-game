// The far wall of an interior: painted once, in blocks, behind the water and the terrain. A level hands it over as `behind`.
// paint(g, area, world) draws everything that touches area (world pixels); see art/ch03.js and art/ch04.js.
import { makeCanvas } from '../../engine/util.js'

const SIZE = 512
export function mural(paint, live) {
  let cache = new Map()
  let owner = null
  return (g, view, world) => {
    const k = Math.min(world.scale ?? 1, 2)
    if (owner !== world) { owner = world; cache = new Map() } // another visit: nothing of the last one is kept
    const last = [Math.floor((Math.min(view.x + view.w, world.size.w) - 1) / SIZE), Math.floor((Math.min(view.y + view.h, world.size.h) - 1) / SIZE)]
    for (let cy = Math.max(0, Math.floor(view.y / SIZE)); cy <= last[1]; cy++) {
      for (let cx = Math.max(0, Math.floor(view.x / SIZE)); cx <= last[0]; cx++) {
        const key = `${cx},${cy},${k}`
        let c = cache.get(key)
        if (!c) {
          c = makeCanvas((SIZE + 1) * k, (SIZE + 1) * k)
          const q = c.getContext('2d')
          q.scale(k, k); q.translate(-cx * SIZE, -cy * SIZE)
          paint(q, { x: cx * SIZE, y: cy * SIZE, w: SIZE, h: SIZE }, world)
          cache.set(key, c)
        }
        g.drawImage(c, cx * SIZE, cy * SIZE, SIZE + 1, SIZE + 1)
      }
    }
    live?.(g, view, world)
  }
}
export const touches = (a, x, y, w, h, m = 40) => x < a.x + a.w + m && x + w > a.x - m && y < a.y + a.h + m && y + h > a.y - m
