// Reality -> physics. The ONLY place where attributes become tiles. Used by the world, by plan holograms (same call
// with planned attributes) and by puzzle goals. All results are in tiles unless noted.
import { Workspace } from '../../tf/index.js'
import { deckOf, siteOf } from '../provider.js'

export const objects = (cloud, type) => cloud.list(type).map(o => o.attrs)
/** The object standing at a site (or in a shaft). */
export const at = (cloud, type, site) => objects(cloud, type).find(a => (a.site ?? a.shaft) === site)

/** attrs, cloud -> shape. `anchor` is the entity's socket in the level file. */
export const shapes = {
  reach_bridge: a => ({ w: a.length, h: 0.25, from: 'left' }), // one-way deck, grows right from the socket
  reach_lamp: a => ({ radius: a.brightness }), // moss tiles whose centre is within radius are solid
  reach_cistern: (a, cloud) => ({ surface: surface(a, cloud) }), // absolute water line above the vault datum
  reach_stair: a => ({ steps: a.rise, w: a.rise, h: a.rise }), // one tile up per tile along
  reach_lift: a => ({ travel: a.height }),
  reach_tower: (a, cloud) => ({ h: a.height, deck: deckOf(a, cloud), cracked: a.mortar === 'sand' }),
  reach_weir: a => ({ h: a.crest }),
  reach_scaffold: () => ({ w: 6, h: 4 }),
  signal_mast: a => ({ bounce: BOUNCE[a.tone] }), // apex of a spore bounce near this mast
  signal_relay: a => ({ degrees: a.bearing, reach: a.power }),
}
export const BOUNCE = { low: 4, mid: 6, high: 9 }
export const surface = (a, cloud) => (siteOf(cloud, a.site)?.elevation ?? 0) + a.level

// --- goal helpers --------------------------------------------------------------------------------------------
export const spans = (cloud, site, tiles) => (at(cloud, 'reach_bridge', site)?.length ?? 0) >= tiles
export const lit = (cloud, site, tiles = 1) => (at(cloud, 'reach_lamp', site)?.brightness ?? 0) >= tiles
/** Smallest angle between two bearings. */
export const offBy = (a, b) => Math.abs(((a - b + 540) % 360) - 180)

/** Runs a command on a throwaway copy, so looking never changes files, state, cloud or lock. */
export function peek(s, wsId, command = 'terraform plan -lock=false -input=false') {
  const backends = new Map([...s.backends].map(([k, b]) => [k, b.constructor.restore(b.serialize())]))
  const ws = s.ws[wsId]
  return Workspace.restore(ws.serialize(), { registry: s.registryOf(wsId), cloud: ws.cloud.constructor.restore(ws.cloud.serialize()), backends }).run(command)
}
/** Page, book and world agree: the next plan would change nothing. */
export const settled = (s, wsId) => { const r = peek(s, wsId); return !!r.ok && !!r.plan && r.plan.actions.every(a => a.action === 'no-op' && !a.importing) }
/** Does a managed type in state record a dependency on another type (a taut cable)? */
export const cabled = (ws, type, on) => (ws.state?.resources ?? []).some(r => r.type === type && r.instances.length && r.instances.every(i => (i.dependencies ?? []).some(d => d.split('.').at(-2) === on)))
/** The applied value of a root output (from state, never from the page). */
export const said = (ws, name) => ws.state?.outputs?.[name]?.value
export { siteOf }

// --- collision -----------------------------------------------------------------------------------------------
const T = 32
const box = (x, y, w, h, extra = {}) => ({ x: x * T, y: y * T, w: w * T, h: h * T, ...extra })
/** px/s that lifts the player n tiles (GRAVITY in engine/physics.js). */
export const bounceSpeed = (tiles, gravity) => Math.sqrt(2 * gravity * tiles * T)
/** Is the plate tile at (x, y) within the light of the lamp at `hook`? Without a lamp (brightness 0) nothing is lit, not even the hook's own tile. */
export const plateLit = (x, y, hook, brightness) => brightness > 0 && Math.hypot(x + 0.5 - hook[0], y + 0.5 - hook[1]) <= brightness
/** Is a shutter open? levels: basin -> surface or null. */
export const floatOpen = ([, , , , basins, lo, hi], levels) => basins.every(b => levels[b] !== null && levels[b] === levels[basins[0]]) && levels[basins[0]] >= lo && levels[basins[0]] <= hi
export const pumped = (cloud, shaft) => {
  const out = objects(cloud, 'reach_pump').reduce((n, p) => n + (p.shaft === shaft ? p.rate : 0), 0)
  return out >= (cloud.find('reach_shaft', a => a.name === shaft)?.attrs.inflow ?? 0)
}
/**
 * Everything the player can touch, in px, for a cloud. Movers are given at every path point (and halfway): the engine
 * animates them, the test only needs where they can be. `passed` lists places already reached (one-way latches), `done` solved puzzles (doors).
 */
export function collide(L, cloud, { gravity = 1430, passed = [], done = [] } = {}) {
  const solids = L.solids.map(a => box(...a))
  const out = { solids, ladders: L.ladders.map(([x, y, h]) => box(x, y, 1, h)), winds: (L.winds ?? []).map(a => box(...a, { vy: -2600 })), waters: [] }
  const ledge = (x, y, w, extra) => solids.push(box(x, y, w, 0.25, { oneWay: true, ...extra }))
  for (const a of L.ledges ?? []) ledge(...a)
  for (const [x, y, w, v] of L.belts ?? []) solids.push(box(x, y, w, 0.25, { belt: v }))
  for (const a of [...(L.swap?.a ?? []), ...(L.swap?.b ?? [])]) ledge(...a)
  for (const [x, y, h, place] of L.lateLadders ?? []) if (passed.includes(place)) out.ladders.push(box(x, y, 1, h))
  for (const m of L.movers ?? []) for (let i = 0; i <= 4; i++) { const [p, q] = m.path; ledge(p[0] + (q[0] - p[0]) * i / 4, p[1] + (q[1] - p[1]) * i / 4, m.w) }
  for (const [x, y, w, site, hook] of L.plates ?? []) {
    const b = at(cloud, 'reach_lamp', site)?.brightness ?? 0
    for (let i = x; i < x + w; i++) if (plateLit(i, y, hook ?? L.sockets[site].at, b)) ledge(i, y, 1)
  }
  for (const [x, y, w, site] of L.pads ?? []) { const m = at(cloud, 'signal_mast', site); if (m) ledge(x, y, w, { bounce: bounceSpeed(BOUNCE[m.tone], gravity) }) }
  for (const [x, y, w, site] of L.trays ?? []) if (!at(cloud, 'reach_lamp', site)) ledge(x, y, w)
  for (const [x, y, w, h, site] of L.arcs ?? []) if (at(cloud, 'reach_lamp', site)) solids.push(box(x, y, w, h, { hurts: true }))
  for (const [x, y, w, h, puzzle] of L.doors ?? []) if (!done.includes(puzzle)) solids.push(box(x, y, w, h))
  const levels = Object.fromEntries(['west', 'centre', 'east'].map(b => { const c = at(cloud, 'reach_cistern', `${b}-cistern`); return [b, c ? surface(c, cloud) : null] }))
  for (const f of L.floats ?? []) if (!floatOpen(f, levels)) solids.push(box(...f.slice(0, 4)))
  for (const [x, y, w, h, shaft] of L.floods ?? []) if (!pumped(cloud, shaft)) solids.push(box(x, y, w, h, { cold: true }))
  for (const [site, s] of Object.entries(L.sockets)) {
    const [x, y] = s.at
    const o = type => at(cloud, type, site)
    let a
    if ((a = o('reach_bridge'))) ledge(x, y, a.length)
    if ((a = o('reach_stair'))) for (let i = 0; i < a.rise * 2; i++) solids.push(box(x + i / 2, y - (i + 1) / 2, 0.5, (i + 1) / 2))
    if ((a = o('reach_cistern'))) {
      const top = L.datum - surface(a, cloud)
      const floor = L.datum - siteOf(cloud, a.site).elevation
      out.waters.push(box(x, top, s.w, floor - top))
      ledge(x + 2, top - 0.25, 4, { pontoon: true })
    }
    if ((a = o('reach_lift'))) for (let i = 0; i <= a.height; i++) ledge(x, y - i, s.w) // the cage, at every height it can stop
    if ((a = o('reach_tower'))) { const top = L.datum - deckOf(a, cloud); ledge(x, top, s.w); out.ladders.push(box(x + s.w / 2, top, 1, y - top)) }
    if (o('reach_scaffold')) solids.push(box(x, y - 4, 6, 4))
    if (s.w && (a = o('reach_gate'))) {
      const [p, q] = [cloud.get(a.from), cloud.get(a.opens_to)]
      if (p && q && L.datum - deckOf(p.attrs, cloud) === y && L.datum - deckOf(q.attrs, cloud) === y) ledge(x, y, s.w)
    }
    if (site === 'ring-gate' && !o('reach_gate')) solids.push(box(x, y - s.h, 1, s.h))
  }
  return out
}
