// Opens a chapter: seeds its world, creates its workspaces, runs its history. Used by the game and by puzzles.test.mjs.
import { Backend, Cloud, Workspace } from '../../tf/index.js'
import { createRegistry } from '../provider.js'
import ch01 from './ch01.js'
import ch02 from './ch02.js'
import ch03 from './ch03.js'
import ch04 from './ch04.js'
import ch05 from './ch05.js'
import ch06 from './ch06.js'
import ch07 from './ch07.js'
import ch08 from './ch08.js'

export const chapters = { ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08 }

/**
 * A chapter file:
 *   sites, seeds(cloud)            what exists before the player arrives
 *   workspaces: {id: {files, who?}}
 *   history(s)?                    commands that ran, and hands that meddled, before the player arrives
 *   fragments: {id: text}          found HCL, inserted at the cursor
 *   puzzles: [{id, ws, goal(s), solutions:[{name, files?, remove?, run}], mistakes:[{name, files?, run, expect, harmless?}], begin?(s)}]
 *   events: {id(s)}                scripted world changes the level can trigger
 * Session s = {id, cloud, backends, ws, registryOf(wsId)}.
 */
export function openChapter(id, saved = null) {
  const def = chapters[id]
  const cloud = saved ? Cloud.restore(saved.cloud) : new Cloud(id)
  const backends = new Map((saved?.backends ?? []).map(([k, b]) => [k, Backend.restore(b)]))
  const s = { id, cloud, backends, ws: {}, registries: {}, registryOf: w => s.registries[w] }
  for (const [w, spec] of Object.entries(def.workspaces)) {
    s.registries[w] = createRegistry(() => s.ws[w]?.files['.terraform.lock.hcl'])
    s.ws[w] = saved
      ? Workspace.restore(saved.ws[w], { registry: s.registries[w], cloud, backends })
      : new Workspace({ files: { ...spec.files }, who: spec.who ?? 'caretaker@slate', registry: s.registries[w], cloud, backends })
  }
  if (!saved) {
    for (const site of def.sites ?? []) cloud.seed('reach_site', { span: null, elevation: 0, ...site }, `site-${site.name}`)
    def.seeds?.(cloud)
    def.history?.(s)
  }
  return s
}
export const saveChapter = s => ({
  id: s.id, cloud: s.cloud.serialize(), backends: [...s.backends].map(([k, b]) => [k, b.serialize()]),
  ws: Object.fromEntries(Object.entries(s.ws).map(([k, w]) => [k, w.serialize()])),
})
