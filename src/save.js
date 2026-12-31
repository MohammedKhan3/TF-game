// Versioned saves in localStorage, with an in-memory fallback when storage is blocked (sandboxed frames, private windows).
const KEY = 'tf-lost-infrastructure'
export const SAVE_VERSION = 1
export const DEFAULT_SETTINGS = {
  master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, voice: 0.6, muted: false, reducedMotion: false, shake: true, textSize: 1, highContrast: false, readableFont: false, assistJump: false,
  touch: 'auto', autoAdvance: false,
}
const memory = new Map()
let store = null
try { const s = globalThis.localStorage; s.setItem(`${KEY}.probe`, '1'); s.removeItem(`${KEY}.probe`); store = s } catch { store = null }
export const persistent = () => store !== null

const read = k => { try { return JSON.parse((store ? store.getItem(k) : memory.get(k)) ?? 'null') } catch { return null } }
function write(k, v) {
  const text = JSON.stringify(v)
  memory.set(k, text)
  if (!store) return false
  try { store.setItem(k, text); return true } catch { return false }
}
const MIGRATIONS = { /* 1: old => ({...old, v: 2}) */ }

export const emptyProfile = () => ({ v: SAVE_VERSION, current: null, chapters: {}, unlocked: [], journal: [], lore: [], achievements: [], stats: { plans: 0, applies: 0, falls: 0, seconds: 0 } })
export function loadProfile() {
  let p = read(`${KEY}.save`)
  if (!p || typeof p.v !== 'number' || p.v > SAVE_VERSION) return emptyProfile()
  while (p.v < SAVE_VERSION) { const m = MIGRATIONS[p.v]; if (!m) return emptyProfile(); p = m(p) }
  return { ...emptyProfile(), ...p }
}
export const saveProfile = p => write(`${KEY}.save`, p)
export function loadSettings() {
  const s = { ...DEFAULT_SETTINGS, ...(read(`${KEY}.settings`) ?? {}) }
  if (!read(`${KEY}.settings`) && globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { s.reducedMotion = true; s.shake = false }
  return s
}
export const saveSettings = s => write(`${KEY}.settings`, s)
export function eraseProfile() { memory.delete(`${KEY}.save`); try { store?.removeItem(`${KEY}.save`) } catch { /* memory only */ } }
