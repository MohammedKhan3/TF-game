// Runs in the page. Chapter data in the GAME_DESIGN.md 6.2 format: chapter 1 of 6.4 (shortened) and bare shells of all layouts.
import { layouts } from '/src/content/configs/layouts.js'
import { chapters, openChapter } from '/src/content/configs/index.js'
import { at, collide, spans } from '/src/content/configs/geometry.js'
import { GRAVITY } from '/src/engine/physics.js'

const line = text => [{ who: 'nib', text }]
export const ch01 = {
  id: 'ch01', title: 'Forgotten Outpost', year: '72',
  look: { palette: ['#1b2433', '#3d4f66', '#e8a23d', '#f3e3c2'], weather: 'ash', darkness: 0.42, props: [['cot', 3, 20], ['desk', 14, 20], ['bench', 95, 4]] },
  music: { mode: 'aeolian', root: 'D', bpm: 56, bed: 'wind', voices: ['bell'] },
  zones: [
    { id: 'outpost', rect: [0, 13, 22, 8], name: 'The outpost', darkness: 0.55 }, { id: 'gorge', rect: [40, 0, 12, 30], camera: [36, 12, 20, 11] },
    { id: 'tower', rect: [70, 0, 14, 30], name: 'The way-tower', darkness: 0.8 }, { id: 'ridge', rect: [84, 0, 23, 30] },
  ],
  posts: { desk: { ws: 'outpost', frame: [34, 12, 24, 12] }, 'tower-post': { ws: 'outpost', frame: [70, 11, 15, 16] }, 'ridge-post': { ws: 'outpost', frame: [92, 4, 22, 12] } },
  bind: { 'outpost-gorge': { entity: 'bridge' }, 'way-lamp': { entity: 'lamp' }, 'ridge-step': { entity: 'bridge' } },
  toy: { kind: 'sail', needs: 'coat' },
  spots: {
    coat: { label: 'Take', when: g => !g.flags.has('coat'), once: [['flag', 'coat'], ['say', 'coat'], ['quest', 'See what is outside.']] },
    desk: { label: 'Slate', once: [['say', 'desk'], ['page', 'outpost']], again: [['page', 'outpost']] },
    fragment: { label: 'Pick up', once: [['give', 'fragment.lamp']] },
  },
  triggers: [{ id: 'gorge', rect: [34, 14, 6, 7], once: true, do: [['quest', 'There is a page about a bridge.']] }],
  on: [
    { event: 'applied', once: true, when: g => !!at(g.s.cloud, 'reach_bridge', 'outpost-gorge') && !spans(g.s.cloud, 'outpost-gorge', 12), do: [['say', 'short']] },
    { event: 'command', once: true, when: g => g.last.cmd.startsWith('terraform init') && g.last.ok, do: [['say', 'init']] },
  ],
  puzzles: { gorge: { quest: '', zone: 'gorge', bypass: [52, 17, 3, 4], hints: 'hint.ch1', solved: [['quest', 'Cross.']] }, lamp: { quest: '', zone: 'tower', hints: 'hint.ch1', solved: [['quest', 'Climb.']] } },
  finale: [['wait', 0.2], ['say', 'end'], ['end', 'ch02']],
  dialogue: { coat: line('It fits. In a way.'), desk: line('A page.'), short: line('Half a bridge.'), init: line('Warm.'), end: line('None answers.'), 'hint.ch1': { gorge: ['a', 'b', 'c'], lamp: ['d', 'e', 'f'] } },
}
/** Everything that any solution puts at a site of this layout, as `bind` entries. */
function binds(id) {
  const names = { reach_bridge: 'bridge', reach_lamp: 'lamp', reach_cistern: 'cistern', reach_stair: 'stair', reach_lift: 'lift', reach_tower: 'tower', reach_scaffold: 'scaffold', reach_weir: 'weir', signal_mast: 'mast', reach_gate: 'gate' }
  const s = solved(id)
  const out = {}
  for (const cloud of [openChapter(id).cloud, s.cloud]) for (const [type, entity] of Object.entries(names)) for (const o of cloud.list(type)) { const site = o.attrs.site ?? o.attrs.shaft; if (layouts[id].sockets[site] && !(out[site] ??= []).some(b => b.entity === entity)) out[site].push({ entity }) }
  return out
}
function solved(id) {
  const s = openChapter(id)
  for (const p of chapters[id].puzzles) { const q = p.solutions[0]; p.begin?.(s); q.before?.(s); for (const [f, t] of Object.entries(q.files ?? {})) s.ws[p.ws].setFile(f, t); for (const c of q.run) s.ws[p.ws].run(c) }
  return s
}
/** Loads a bare chapter, shows a cloud (as found, or with every puzzle solved) and lists surfaces of `collide` that the world lacks, and the other way round. */
export function parity(id, done) {
  const G = window.__game
  G.addLevel({ id, title: id, puzzles: {}, bind: binds(id) }, layouts[id])
  G.start(id)
  const game = G.game
  const L = layouts[id]
  const cloud = done ? solved(id).cloud : game.session.cloud
  const w = game.world
  if (done) { w.sockets.forEach(s => { s.cloud = cloud; s.sync() }); game.session.cloud = cloud; for (const p of chapters[id].puzzles) w.flags[`solved:${p.id}`] = true }
  G.step(1200)
  const places = Object.keys(L.places)
  for (const p of places) if (done) w.flags[`passed:${p}`] = true
  G.step(1200)
  const want = collide(L, cloud, { gravity: GRAVITY, passed: done ? places : [], done: done ? chapters[id].puzzles.map(p => p.id) : [] })
  const mover = s => L.movers?.some(m => m.w * 32 === s.w && m.path.some(q => Math.abs(q[0] * 32 - s.x) <= 170 && Math.abs(q[1] * 32 - s.y) <= 460))
  const swap = s => [...(L.swap?.a ?? []), ...(L.swap?.b ?? [])].some(q => q[0] * 32 === s.x && q[1] * 32 === s.y)
  const lift = s => Object.entries(L.sockets).some(([site, q]) => at(cloud, 'reach_lift', site) && q.at[0] * 32 === s.x)
  const missing = []
  for (const s of want.solids) {
    // `collide` calls the plate tile that holds the hook lit even without a lamp (distance 0 <= brightness 0).
    const dark = (L.plates ?? []).some(([px, py, n, site, hook]) => { const k = hook ?? L.sockets[site].at; return !at(cloud, 'reach_lamp', site) && py * 32 === s.y && s.w === 32 && Math.hypot(s.x / 32 + 0.5 - k[0], py + 0.5 - k[1]) === 0 })
    if (dark || s.hurts || s.cold || mover(s) || swap(s) || lift(s)) continue
    const x = s.x + s.w / 2
    const near = w.solids({ x: x - 1, y: s.y - 2, w: 2, h: 6 }).filter(q => x > q.x && x < q.x + q.w)
    if (!near.some(q => Math.abs(q.y - s.y) < 3 && q.x <= s.x + 3 && q.x + q.w >= s.x + s.w - 3)) missing.push(['solid', s.x / 32, s.y / 32, s.w / 32, s.h / 32])
  }
  for (const s of want.ladders) if (!w.ladders.some(q => Math.abs(q.x - s.x) < 2 && Math.abs(q.y - s.y) < 2 && Math.abs(q.h - s.h) < 2)) missing.push(['ladder', s.x / 32, s.y / 32, s.h / 32])
  for (const s of want.waters) if (!w.waters.some(q => Math.abs(q.y - s.y) < 2 && Math.abs(q.x - s.x) < 2 && Math.abs(q.h - s.h) < 2)) missing.push(['water', s.x / 32, s.y / 32, s.w / 32, s.h / 32])
  const extra = w.sockets.flatMap(s => s.solids).filter(q => !want.solids.some(s => Math.abs(s.x - q.x) < 3 && (Math.abs(s.y - q.y) < 3 || lift(s)))).map(q => [q.owner?.id, q.x / 32, q.y / 32])
  return { missing, extra, sockets: w.sockets.length }
}
export { layouts }
