// Turns a chapter written to GAME_DESIGN.md 6.2 plus its layout (content/configs/layouts.js) into a native level.
// Unknown ids throw here, at load time. The rules of the world (what is solid when) are those of geometry.js `collide`.
import { chapters } from '../content/configs/index.js'
import { BOUNCE, at, floatOpen, pumped, surface } from '../content/configs/geometry.js'
import { deckOf } from '../content/provider.js'
import { THEMES } from '../content/palettes.js'
import { mix } from '../engine/util.js'
import { PROPS } from './art/props.js'

const T = 32
const TYPES = { bridge: 'reach_bridge', lamp: 'reach_lamp', cistern: 'reach_cistern', stair: 'reach_stair', lift: 'reach_lift', tower: 'reach_tower', weir: 'reach_weir', scaffold: 'reach_scaffold', main: 'reach_main', pump: 'reach_pump', gate: 'reach_gate', settlement: 'reach_settlement', mast: 'signal_mast', relay: 'signal_relay' }
const THEME = { ch01: 'outpost', ch02: 'forest', ch03: 'vault', ch04: 'factory', ch05: 'library', ch06: 'mines', ch07: 'citadel', ch08: 'core' }
const TERRAIN = ['rock', 'moss', 'mine', 'frost', 'masonry', 'plate', 'ashlar', 'wood']
const NOTE = { C: 65.41, 'C♯': 69.3, D: 73.42, 'E♭': 77.78, E: 82.41, F: 87.31, 'F♯': 92.5, G: 98, A: 110, B: 123.47 }
const BED = { wind: { wind: 1 }, masts: { hum: 1, wind: 0.4 }, pipes: { drip: 0.6, hum: 0.5 }, belts: { pulse: 0.6, hum: 0.8 }, room: { hum: 0.15 }, drips: { drip: 1, hum: 0.8 } }
const list = x => (x === undefined ? [] : x)

/** The Game that a design predicate reads (6.2). */
export const viewOf = c => ({ s: c.session, flags: new Set(Object.keys(c.flags).filter(k => c.flags[k])), items: new Set([...Object.keys(c.taken).filter(k => c.taken[k]), ...c.game.found.map(f => f.id)]), done: c.solved, at: { x: c.player.x, y: c.player.y }, last: c.last })
const when = f => (f ? c => f(viewOf(c)) : undefined)

export function compile(ch, L) {
  const fail = m => { throw new Error(`${ch.id}: ${m}`) }
  const def = chapters[ch.config ?? ch.id] ?? fail('no config')
  const says = ch.dialogue ?? {}
  const need = (set, id, what) => (Object.hasOwn(set, id) ? id : fail(`unknown ${what} "${id}"`))
  const fragment = id => { const k = id.replace(/^fragment\./, ''); need(def.fragments ?? {}, k, 'fragment'); return k }
  const site = id => { if (!L.sockets[id]) fail(`unknown site "${id}"`); return L.sockets[id].at }
  const spot = id => need(L.spots, id, 'spot')
  const rect = ([x, y, w, h]) => ({ x, y, w, h })

  // --- scripts
  const ACT = {
    say: id => ({ say: need(says, id, 'dialogue') }), bark: (id, o) => ({ bark: need(says, id, 'dialogue'), ...o }), keys: k => ({ keys: k }), card: () => ({ card: true }), nib: o => ({ nib: o }), shake: n => ({ shake: n }), cinematic: id => ({ cinematic: id }), achievement: id => ({ achievement: id }), checkpoint: id => ({ checkpoint: spot(id) }), lore: id => ({ lore: need(ch.lore ?? {}, id, 'lore') }), flag: (f, value = true) => ({ flag: f, value }), quest: t => ({ quest: t || null }),
    give: id => (id.startsWith('fragment.') ? { give: fragment(id) } : { flag: `item:${need(ch.items ?? {}, id, 'item')}` }),
    event: id => ({ event: need(def.events ?? {}, id, 'event') }), sfx: n => ({ sound: n }), mood: m => ({ nib: { mood: m } }), look: id => ({ nib: { look: spot(id) } }),
    frame: (r, s = 2) => ({ camera: rect(r), time: s }), wait: s => ({ wait: s, blocks: true }), beat: s => ({ beat: s }), hush: (s = 14) => ({ hush: s }), pose: p => ({ pose: p }), sit: (x, face) => ({ sit: x, face }), page: w => ({ slate: need(def.workspaces, w, 'page') }), end: () => ({ complete: true }),
  }
  const acts = a => list(a).map(q => {
    if (typeof q === 'function') return q
    const [k, ...v] = q
    if (!ACT[k]) fail(`unknown action "${k}"`)
    return ACT[k](...v)
  })

  // --- things standing at sites
  const sockets = Object.entries(ch.bind ?? {}).flatMap(([id, b]) => [].concat(b).map(({ entity, ...o }) => {
    const type = TYPES[entity] ?? fail(`unknown entity "${entity}" at ${id}`)
    const [x, y] = site(id)
    const w = L.sockets[id].w
    const s = { id: `${entity}@${id}`, type, site: id, x, y, datum: L.datum, ...o }
    if (type === 'reach_lamp') Object.assign(s, { mount: 'hook', len: 0 }, o)
    if (type === 'reach_lift' || type === 'reach_tower' || type === 'reach_gate' || type === 'reach_weir') Object.assign(s, { w: w ?? 3, x: x + (w ?? 3) / 2 }, o)
    if (type === 'reach_stair') s.open = false
    if (type === 'reach_weir') s.solid = false // scenery at the edge of the map
    if (type === 'reach_scaffold') s.wall = 'full'
    if (type === 'signal_mast') s.pad = false
    // The basin reaches from the floor of the site to well above any level the store allows.
    if (type === 'reach_cistern') { const floor = L.datum - (def.sites.find(q => q.name === id)?.elevation ?? 0); s.pontoon = true; s.basin = { x, y: floor - 16, w, h: 16 } }
    if (type === 'reach_main') s.x2 = o.to ? site(o.to)[0] : x + 5
    return s
  }))

  // --- mechanisms of the layout
  const E = []
  const add = (type, id, o) => E.push({ type, id, ...o })
  const lamp = id => c => !!at(c.cloud, 'reach_lamp', id)
  const levels = c => Object.fromEntries(['west', 'centre', 'east'].map(b => { const o = at(c.cloud, 'reach_cistern', `${b}-cistern`); return [b, o ? surface(o, c.cloud) : null] }))
  list(L.belts).forEach(([x, y, w, v], i) => add('belt', `belt-${i}`, { x, y, w, speed: v }))
  list(L.swap?.a).forEach(([x, y, w], i) => add('ledge', `swap-a${i}`, { x, y, w, when: c => c.jumps % 2 === 0 }))
  list(L.swap?.b).forEach(([x, y, w], i) => add('ledge', `swap-b${i}`, { x, y, w, when: c => c.jumps % 2 === 1 }))
  list(L.lateLadders).forEach(([x, y, h, place], i) => add('climb', `ladder-${i}`, { x, y, h, when: `passed:${need(L.places, place, 'place')}` }))
  list(L.movers).forEach(m => add('platform', m.id, { w: m.w, path: m.path, period: m.period }))
  list(L.pads).forEach(([x, y, w, id], i) => { site(id); add('bounce', `pad-${i}`, { x: x + w / 2, y: y + 14 / T, w, soft: true, tiles: c => BOUNCE[at(c.cloud, 'signal_mast', id)?.tone] ?? null }) })
  list(L.trays).forEach(([x, y, w, id], i) => add('ledge', `tray-${i}`, { x, y, w, surface: 'metal', when: c => !lamp(id)(c) }))
  list(L.arcs).forEach(([x, y, w, h, id], i) => add('hazard', `arc-${i}`, { x, y, w, h, look: 'arc', when: lamp(id) }))
  list(L.doors).forEach(([x, y, w, h, puzzle], i) => add('door', `door-${i}`, { x: x + w / 2, y: y + h, w, h, open: `solved:${puzzle}` }))
  list(L.floats).forEach((f, i) => add('door', `float-${i}`, { x: f[0] + f[2] / 2, y: f[1] + f[3], w: f[2], h: f[3], open: c => floatOpen(f, levels(c)) }))
  list(L.floods).forEach(([x, y, w, h, shaft], i) => add('hazard', `flood-${i}`, { x, y, w, h, look: 'water', when: c => !pumped(c.cloud, shaft) }))
  // A gate carries a deck only while both of its ends stand level with it.
  for (const [id, q] of Object.entries(L.sockets)) if ([].concat(ch.bind?.[id] ?? []).some(b => b.entity === 'gate') && q.w) add('ledge', `deck-${id}`, { x: q.at[0], y: q.at[1], w: q.w, surface: 'stone', when: ({ cloud }) => { const g = at(cloud, 'reach_gate', id); const ends = g ? [cloud.get(g.from), cloud.get(g.opens_to)] : []; return ends.length > 0 && ends.every(e => e && L.datum - deckOf(e.attrs, cloud) === q.at[1]) } })
  const ring = L.sockets['ring-gate']
  if (ring) add('door', 'ring-gate', { x: ring.at[0] + 0.5, y: ring.at[1], w: 1, h: ring.h, open: c => !!at(c.cloud, 'reach_gate', 'ring-gate') })
  for (const p of new Set(list(L.lateLadders).map(l => l[3]))) { const [x, y] = L.places[p]; add('zone', `place-${p}`, { x: x - 1, y: y - 2, w: 3, h: 3 }) }

  // --- spots, zones
  for (const id of [...Object.keys(ch.spots ?? {}), ...Object.keys(ch.posts ?? {})]) spot(id)
  for (const [id, [kind, x, y, ref, note]] of Object.entries(L.spots)) {
    const d = ch.spots?.[id] ?? {}
    const post = ch.posts?.[id]
    const known = ref && (says[ref] || ch.lore?.[ref]) ? ref : null
    const first = d.once ? acts(d.once) : kind === 'gift' && ref ? acts([['give', ref]]) : known ? acts([[kind === 'lore' ? 'lore' : 'say', ref]]) : post || !note ? [] : [{ bark: [{ who: 'nib', text: note }] }]
    const again = d.again ? acts(d.again) : first.filter(a => a.say || a.lore || a.bark || a.slate)
    const script = [{ if: `spot:${id}`, then: again, else: [{ flag: `spot:${id}` }, ...first] }]
    const o = { x: x + 0.5, y, when: when(d.when), label: d.label }
    if (kind === 'check') add('checkpoint', id, o)
    else if (kind === 'end') add('zone', id, { x: x - 1, y: y - 3, w: 3, h: 3 })
    else if (kind === 'post') {
      if (post) need(def.workspaces, post.ws, 'page')
      const page = post?.ws ?? Object.keys(def.workspaces)[0]
      const open = a => [...a.filter(q => !q.slate), { slate: page, from: id }]
      add('terminal', id, { ...o, dock: ch.slate?.needs, holds: !!post?.later, ws: page, frame: post?.frame, scripted: true, do: [{ if: `spot:${id}`, then: open(again), else: [{ flag: `spot:${id}` }, ...(post?.later ? first.filter(q => !q.slate) : open(first))] }] })
    }
    else if (kind === 'gift' && !d.stay) add('pickup', id, { ...o, fragment: ref?.startsWith('fragment.') ? fragment(ref) : undefined, do: first.filter(a => !a.give) })
    else if (kind === 'npc') add('npc', id, { ...o, who: d.who ?? id.replace(/\d+$/, ''), do: script })
    else if (kind === 'use') add('lever', id, { ...o, flag: d.flag ?? `used:${id}`, do: first })
    else add('inspect', id, { ...o, do: script })
  }
  // Anything else in the native format (ARCHITECTURE.md).
  E.push(...(ch.entities ?? []))
  for (const z of ch.zones ?? []) add('zone', z.id, { ...rect(z.rect), name: z.name, darkness: z.darkness, camera: z.camera, zoom: z.zoom, floor: z.floor, indoor: z.ambience === 'indoor' })

  // --- what happens
  const triggers = []
  if (ch.intro || ch.start) triggers.push({ id: 'start', on: 'start', do: [...(ch.intro ? [{ cinematic: ch.intro }] : []), ...acts(ch.start)] })
  for (const t of ch.triggers ?? []) { add('zone', `t:${t.id}`, rect(t.rect)); triggers.push({ id: t.id, on: `enter:t:${t.id}`, if: when(t.when), once: t.once !== false, do: acts(t.do) }) }
  for (const p of new Set(list(L.lateLadders).map(l => l[3]))) triggers.push({ id: `place-${p}`, on: `enter:place-${p}`, do: [{ flag: `passed:${p}` }] })
  const EVENT = { slate: 'slate', closed: 'slate-closed', command: 'command', applied: 'applied', goal: 'solved:*', fall: 'fell', idle: 'idle' }
  ;(ch.on ?? []).forEach((o, i) => triggers.push({ id: `on-${i}`, on: EVENT[o.event] ?? fail(`unknown event "${o.event}"`), if: when(o.when), once: !!o.once, group: 'on', do: acts(o.do) }))
  const goals = def.puzzles.map(p => p.id)
  const puzzles = []
  for (const [id, p] of Object.entries(ch.puzzles ?? {})) {
    if (!goals.includes(id)) fail(`unknown puzzle "${id}"`)
    if (p.zone && !(ch.zones ?? []).some(z => z.id === p.zone)) fail(`unknown zone "${p.zone}"`)
    puzzles.push({ id, room: p.room, here: p.here && `here:${id}`, do: acts(p.solved) })
    if (p.here) add('zone', `here:${id}`, rect(p.here))
    if (p.bypass) { add('zone', `past:${id}`, rect(p.bypass)); triggers.push({ id: `past-${id}`, on: `enter:past:${id}`, do: [{ bypass: id }] }) }
  }
  const end = Object.entries(L.spots).find(([, s]) => s[0] === 'end')?.[0]
  if (end) triggers.push({ id: 'finale', on: `enter:${end}`, if: when(ch.ends), do: ch.finale ? acts(ch.finale) : [{ complete: true }] })
  // Hints: dialogue "hint.chN" is {puzzle: [tier1, tier2, tier3]} or one list of tiers for the chapter.
  // A chapter that needs hints by situation gives `hints` instead: [{id, when(g), tiers: dialogue id of a list, concept, mark}].
  const hints = ch.hints ? ch.hints.map(h => ({ ...h, when: when(h.when), tiers: Array.isArray(h.tiers) ? h.tiers : says[need(says, h.tiers, 'dialogue')] })) : Object.entries(ch.puzzles ?? {}).flatMap(([id, p]) => {
    const h = says[p.hints]
    const tiers = Array.isArray(h) ? h : h?.[id]
    if (!tiers) return []
    const z = (ch.zones ?? []).find(q => q.id === p.zone)
    return [{ id, tiers: tiers.map(t => (typeof t === 'string' ? t : t.text)), when: c => !c.solved.has(id) && (!z || (c.player.x >= z.rect[0] - 6 && c.player.x <= z.rect[0] + z.rect[2] + 6)) }]
  })

  // --- looks
  const k = ch.look ?? {}
  const base = k.theme ?? THEME[ch.id] ?? 'outpost'
  const theme = { extends: base }
  if (k.weather) theme.weather = k.weather === 'none' ? null : k.weather
  if (k.darkness !== undefined) theme.darkness = k.darkness
  if (k.sky?.orb) theme.orb = { halo: 260, ...k.sky.orb }
  if (k.sky?.stars !== undefined) theme.stars = k.sky.stars
  // Sky: two colours, and the glow on the horizon if it should differ from the theme's. `ridges` names the silhouettes.
  if (k.sky?.top) { const [t, b] = [k.sky.top, k.sky.bottom ?? THEMES[base].sky[2]]; theme.sky = [t, mix(t, b, 0.3), mix(t, b, 0.72), mix(b, k.sky.horizon ?? THEMES[base].sky[4], 0.4), k.sky.horizon ?? THEMES[base].sky[4]] }
  if (k.sky?.landmark) theme.landmark = k.sky.landmark
  if (k.sky?.ridges) theme.feature = { terraces: 'pylons' }[k.sky.ridges] ?? k.sky.ridges
  if (k.terrain) theme.style = TERRAIN.includes(k.terrain) ? k.terrain : fail(`unknown terrain "${k.terrain}"`)
  for (const [p] of k.props ?? []) if (!PROPS[p]) fail(`unknown prop "${p}"`)
  const m = ch.music
  const gust = ch.toy?.kind === 'sail' ? { sail: true, needs: ch.toy.needs, gust: ch.toy.gust } : { sail: true }
  return {
    id: ch.id, number: ch.number ?? Number(ch.id.replace(/\D/g, '')), title: ch.title, subtitle: ch.subtitle, kicker: ch.year ? `Year ${ch.year}` : undefined, palette: k.palette?.slice(0, 3), open: ch.open, hidden: ch.hidden,
    config: ch.config, theme, size: { w: L.w, h: L.h }, spawn: { x: L.spawn[0] + 0.5, y: L.spawn[1] },
    workspaces: Object.fromEntries(Object.keys(def.workspaces).map(id => [id, { label: id, frame: Object.values(ch.posts ?? {}).find(p => p.ws === id)?.frame, ...ch.pages?.[id] }])),
    // `look.styles`: {index in layout.solids: terrain style}
    solids: L.solids.map((q, i) => (k.styles?.[i] ? [...q, { style: k.styles[i] }] : q)), wear: ch.wear, restart: acts(ch.restart), forget: ch.forget, oneWays: L.ledges, ladders: L.ladders, winds: list(L.winds).map(([x, y, w, h]) => ({ x, y, w, h, vy: -2600, ...gust })),
    moss: list(L.plates).map(([x, y, w, id, hook]) => [x, y, w, 1, { ledge: true, site: id, hook: hook ?? site(id) }]),
    decor: (k.props ?? []).map(([p, x, y, o]) => [p, x, y, o]), sockets, entities: E, triggers, puzzles, hints,
    dialogue: says, lore: ch.lore, items: ch.items, quests: ch.quests, achievements: ch.achievements, cinematics: ch.cinematics, intro: ch.intro, slate: ch.slate && { ...ch.slate, missing: typeof ch.slate.missing === 'string' ? need(says, ch.slate.missing, 'dialogue') : ch.slate.missing }, report: ch.report,
    fragments: ch.fragments, music: m && { scale: m.mode, tempo: m.bpm, root: NOTE[m.root] ?? 110, ...BED[m.bed] },
  }
}
