// Walks every level with the real player physics: each puzzle opens the way it is supposed to open, and nothing opens
// it earlier. A breadth-first search over short input macros; jumps start at full run, so "unreachable" is strict.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GRAVITY, Player, RUN, STEP } from '../../src/engine/physics.js'
import { collide } from '../../src/content/configs/geometry.js'
import { layouts } from '../../src/content/configs/layouts.js'
import { chapters, openChapter } from '../../src/content/configs/index.js'

const T = 32
const C = o => Object.fromEntries(['left', 'right', 'up', 'down', 'jump', 'jumpPressed'].map(k => [k, !!o?.[k]]))
const LEFT = C({ left: 1 })
const RIGHT = C({ right: 1 })
const IDLE = C()
const back = d => (d === LEFT ? RIGHT : d === RIGHT ? LEFT : IDLE)
/** Macros: {input(t) -> controls | null, air?: stop on the next landing, run?: direction of the run-up, wind?}. */
const MACROS = [{ input: t => (t < 0.15 ? C({ up: 1 }) : null) }, { input: t => (t < 0.15 ? C({ down: 1 }) : null) }, { air: true, input: t => C({ down: t < 0.1, jump: t < 0.1, jumpPressed: t === 0 }) }]
for (const d of [LEFT, RIGHT, IDLE]) {
  if (d !== IDLE) MACROS.push({ run: d, input: t => (t < 0.1 ? d : null) }, { air: true, run: d, input: t => (t < 0.15 ? d : back(d)) }, { air: true, run: d, input: t => (t < 0.15 ? d : IDLE) }, { air: true, run: d, input: () => d })
  for (const hold of [0.12, 0.6]) for (const turn of [9, 0.25, 0.5]) MACROS.push({ air: true, run: d, input: t => ({ ...(t < turn ? d : back(d)), jump: t < hold, jumpPressed: t === 0 }) })
  for (const lift of [0.6, 1.1, 1.5, 2]) MACROS.push({ air: true, wind: true, input: t => ({ ...(t < lift ? IDLE : d), jump: true, jumpPressed: t === 0 }) })
}

/** Names of the places reachable from a tile. Stops early once `want` has been seen. */
export function walk(L, cloud, { from = L.spawn, want = null, passed = [], done = [] } = {}) {
  const w = collide(L, cloud, { gravity: GRAVITY, passed, done })
  // Candidate lists per 64 px cell, padded so that every rectangle the player asks about (at most 28 x 80 px) is covered.
  const cells = new Map()
  for (const s of w.solids) for (let i = Math.floor((s.x - 40) / 64); i <= (s.x + s.w + 8) / 64; i++) for (let j = Math.floor((s.y - 108) / 64); j <= (s.y + s.h + 28) / 64; j++) { const k = i * 4096 + j; if (cells.has(k)) cells.get(k).push(s); else cells.set(k, [s]) }
  const none = []
  const solids = r => cells.get(Math.floor(r.x / 64) * 4096 + Math.floor(r.y / 64)) ?? none
  const calm = { ...w, solids, winds: [] }
  const windy = { ...w, solids }
  const seen = new Set()
  const queue = []
  const found = new Set()
  const note = p => {
    const cell = p.mode === 'swim' ? 28 : 14
    const key = `${Math.round(p.cx / cell)},${Math.round(p.feet / cell)},${p.mode[0]}`
    if (seen.has(key)) return
    seen.add(key)
    for (const [n, [x, y]] of Object.entries(L.places)) if (Math.abs(p.cx / T - x - 0.5) < 1.2 && Math.abs(p.feet / T - y) < 0.6) found.add(n)
    queue.push({ x: p.x, y: p.y, h: p.h, vx: p.vx, vy: p.vy, mode: p.mode, grounded: p.grounded, ground: p.ground, crouching: p.crouching })
  }
  const p = new Player(from[0] * T + 16, from[1] * T)
  for (let i = 0; i < 60; i++) p.update(STEP, IDLE, calm)
  note(p)
  while (queue.length && !(want && found.has(want))) {
    const s = queue.shift()
    for (const m of MACROS) {
      if (m.wind && !w.winds.length) continue
      Object.assign(p, s, { coyote: s.grounded ? 0.1 : 0, buffer: 0, climbLock: 0, dropThrough: null, dropT: 0, launched: false, left: null })
      if (m.run && s.grounded) p.vx = m.run === LEFT ? -RUN : RUN
      for (let i = 0; i < 420; i++) {
        const c = m.input(i * STEP)
        if (!c) break
        p.update(STEP, c, c.jump ? windy : calm)
        if (p.y > L.h * T || (m.air && i > 14 && (p.grounded || p.mode === 'climb'))) break
        if (p.mode === 'swim' && i % 30 === 29) note(p)
      }
      if (p.y < L.h * T && (p.grounded || p.mode === 'climb' || p.mode === 'swim')) note(p)
    }
  }
  return found
}

/** What each puzzle opens. Every place here is out of reach until exactly that puzzle is solved. */
const OPENS = {
  ch01: { gorge: 'tower', lamp: 'ridge', ridge: 'end', loft: 'loft' },
  ch02: { maker: 'canopy', canopy: 'west', bough: 'crown' },
  ch03: { ask: 'gallery', culvert: 'pumproom', door: 'door' },
  ch04: { row: 'after', names: 'gallery', order: 'dock' },
  ch05: { stacks: 'stacks', volume: 'catalogue', gap: 'alcove' },
  ch06: { drain: 'cage', cage: 'landing', scaffold: 'adit' },
  ch07: { road: 'terrace' },
  ch08: { ring: 'town' },
}
function solve(s, p) {
  const sol = p.solutions[0]
  p.begin?.(s)
  sol.before?.(s)
  for (const [f, t] of Object.entries(sol.files ?? {})) s.ws[p.ws].setFile(f, t)
  for (const c of sol.run) s.ws[p.ws].run(c)
}
for (const [id, opens] of Object.entries(OPENS)) {
  test(`${id}: every puzzle opens its own way and nothing opens it earlier`, () => {
    const s = openChapter(id)
    const L = layouts[id]
    const done = []
    const passed = []
    for (const p of chapters[id].puzzles) {
      const place = opens[p.id]
      if (place && !p.optional) assert.ok(!walk(L, s.cloud, { passed, done }).has(place), `${place} is open before "${p.id}"`)
      solve(s, p)
      done.push(p.id)
      if (!place) continue
      assert.ok(walk(L, s.cloud, { want: place, passed, done }).has(place), `${place} stays closed after "${p.id}"`)
      passed.push(place)
    }
  })
}

/** Hidden rooms that only an unusual page opens. Two arguments of edit: old text, new text. */
const HIDDEN = [
  ['ch02', 'maker', 'canopy', 'hollow', ['"low"', '"high"']],
  ['ch03', 'culvert', 'vault', 'dome', ['local.surface - 2', '11'], [30, 31]],
  ['ch04', 'names', 'hall', 'attic', ['maud   = 3', 'maud   = 7']],
  ['ch06', 'cage', 'mine', 'cache', ['height = 24', 'height = 32']],
  ['ch07', 'level', 'citadel', 'trophies', ['height = 10', 'height = 14']],
  ['ch08', 'ring', 'core', 'page', ['north = 6', 'north = 12']],
]
for (const [id, after, wsId, place, [a, b], from] of HIDDEN) {
  test(`${id}: "${place}" opens only to a creative page`, () => {
    const s = openChapter(id)
    const done = []
    for (const p of chapters[id].puzzles) { if (!p.optional) { solve(s, p); done.push(p.id) } if (p.id === after) break }
    assert.ok(!walk(layouts[id], s.cloud, { done, from }).has(place), 'open without the unusual page')
    const ws = s.ws[wsId]
    assert.ok(ws.files['main.tf'].includes(a))
    ws.setFile('main.tf', ws.files['main.tf'].replace(a, b))
    assert.ok(ws.run('terraform apply -auto-approve').ok)
    assert.ok(walk(layouts[id], s.cloud, { done, from, want: place }).has(place))
  })
}
test('sockets stand where the sites are', () => {
  for (const [id, def] of Object.entries(chapters)) {
    const sites = new Set(def.sites.map(x => x.name))
    for (const n of Object.keys(layouts[id].sockets)) assert.ok(sites.has(n), `${id}: ${n}`)
  }
})
test('a ruined bridge always leaves a gap nobody can jump', () => {
  // 7 tiles is out of reach even with coyote time; 5 is not. See GAME_DESIGN.md 3.0.
  const cloud = { list: () => [], find: () => undefined }
  const L = gap => ({ w: 60, h: 20, spawn: [2, 10], solids: [[0, 10, 20, 2], [20 + gap, 10, 20, 2]], ladders: [], sockets: {}, places: { over: [22 + gap, 10] } })
  assert.ok(walk(L(5), cloud).has('over'))
  assert.ok(!walk(L(7), cloud).has('over'))
})
test('every spot has ground under it, and every dialogue id exists in the story bible', () => {
  const bible = readFileSync(new URL('../../STORY_BIBLE.md', import.meta.url), 'utf8')
  for (const [id, L] of Object.entries(layouts)) {
    const ground = []
    const s = openChapter(id)
    const add = () => ground.push(...collide(L, s.cloud, { gravity: GRAVITY }).solids)
    add()
    for (const p of chapters[id].puzzles) if (!p.optional) { solve(s, p); add() }
    const kinds = {}
    for (const [name, [kind, x, y, ref]] of Object.entries(L.spots)) {
      kinds[kind] = (kinds[kind] ?? 0) + 1
      const px = x * T + 16
      assert.ok(ground.some(g => Math.abs(g.y - y * T) < 9 && g.x <= px && g.x + g.w >= px), `${id}.${name}: nothing to stand on at ${x},${y}`)
      if (ref?.startsWith('fragment.')) assert.ok(ref.slice(9) in chapters[id].fragments, `${id}: ${ref}`)
      else if (ref && !ref.startsWith('lore.')) assert.ok(bible.includes(`\`${ref}\``), `${id}: ${ref} is not in the story bible`)
    }
    assert.equal(kinds.lore, 3, `${id} has three lore pieces`)
    assert.equal(kinds.end, 1, id)
    assert.ok(kinds.post >= 1 && kinds.check >= 2, id)
  }
})
