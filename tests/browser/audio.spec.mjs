// Sound without ears: every bed of music and air and every effect is rendered into a buffer and measured.
import { readFileSync, readdirSync } from 'node:fs'
const src = new URL('../../src/', import.meta.url)
const all = readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8')).join('\n')
const engine = readFileSync(new URL('engine/audio.js', src), 'utf8')
const body = engine.slice(engine.indexOf('  play(name'), engine.indexOf('  voice(who'))
const NAMES = [...body.matchAll(/case '([\w-]+)'/g)].map(m => m[1])
/** Every name the game asks for. */
const ASKED = [...new Set([...all.matchAll(/(?:\bsound\(|\baudio\.play\(|\bsound: |\['sfx', )'([\w-]+)'/g)].map(m => m[1]))]
/** Decoration: nothing is missed by not hearing these. */
const QUIET = ['jump', 'land', 'interact', 'open', 'close', 'type', 'tick', 'whoosh', 'paper', 'note']

/** Runs in the page: plays into a buffer and measures it. */
const measure = async ([kind, what, seconds]) => {
  const { AudioEngine } = await import('/src/engine/audio.js')
  const { LEVELS } = await import('/src/content/chapters/index.js')
  const { theme } = await import('/src/content/palettes.js')
  const { DEFAULT_SETTINGS } = await import('/src/save.js')
  const rate = 44100
  const c = new OfflineAudioContext(2, rate * seconds, rate)
  const e = new AudioEngine()
  const { master, music, sfx, ambience, voice } = DEFAULT_SETTINGS
  Object.assign(e.vol, { master, music, sfx, ambience, voice })
  e.wire(c, true)
  for (const [n, v] of Object.entries({ master, music, sfx, ambience, voice })) (n === 'master' ? e.master : e.bus[n]).gain.setValueAtTime(v, 0)
  const at = (t, fn) => c.suspend(t).then(() => { fn(); c.resume() })
  if (kind === 'mood' || kind === 'crowd') {
    const l = LEVELS.find(q => q.id === what)
    e.setMood({ ...theme(l.theme ?? 'outpost').music, ...l.music }, true)
    if (kind === 'crowd') e.bus.music.gain.value = music
    for (let t = 0.1; t < seconds - 0.1; t += 0.2) at(Math.round(t * 10) / 10, () => { e.update(); if (kind === 'crowd') { e.step('metal'); if (Math.round(t * 10) % 6 === 1) { e.play('thud'); e.play('applied'); e.play('lock'); e.play('stamp') } e.voice('thole', 'a') } })
  } else at(0.05, () => { if (kind === 'step') e.step(what); else if (kind === 'voice') for (const ch of 'a') e.voice(what, ch); else e.play(what, {}) })
  const b = await c.startRendering()
  let peak = 0; let sum = 0; let bad = 0; let loud = 0
  const win = rate * 0.05; let part = 0
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); part = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) { bad++; continue } const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; part += v * v; if (i % win === win - 1) { loud = Math.max(loud, part / win); part = 0 } } }
  const db = v => Math.round(200 * Math.log10(Math.max(v, 1e-9))) / 10
  return { what, bad, peak: Math.round(peak * 1000) / 1000, rms: db(Math.sqrt(sum / b.length / 2)), loud: db(Math.sqrt(loud)) }
}

export default test => {
  const run = async (t, list) => { const out = []; for (const q of list) out.push(await t.page.evaluate(measure, q)); if (process.env.SHOW) console.log(out.map(r => `     ${r.what.padEnd(12)} peak ${String(r.peak).padEnd(6)} rms ${String(r.rms).padEnd(7)} loudest ${r.loud}`).join('\n')); return out }
  const sound = (t, r) => { t.assert.equal(r.bad, 0, `${r.what}: not a number`); t.assert.ok(r.peak < 1, `${r.what} clips: ${r.peak}`) }
  test('music and air of every chapter: there, never clipping, and about as loud as each other', { limit: 240_000 }, async t => {
    await t.load()
    const ids = await t.page.evaluate(() => window.__game.game.levels.filter(l => l.number).map(l => l.id))
    const out = await run(t, ids.map(id => ['mood', id, 40]))
    for (const r of out) { sound(t, r); t.assert.ok(r.rms > -42 && r.rms < -18, `${r.what}: ${r.rms} dB`) }
    const v = out.map(r => r.rms); t.assert.ok(Math.max(...v) - Math.min(...v) < 9, `between chapters: ${v}`)
    for (const r of await run(t, ids.map(id => ['crowd', id, 8]))) sound(t, r)
  })
  test('every effect, step and voice can be heard and none clips; what the game asks for exists', { limit: 240_000 }, async t => {
    await t.load()
    t.assert.deepEqual(ASKED.filter(n => !NAMES.includes(n)), [], 'asked for, but never written')
    const out = await run(t, [...NAMES.map(n => ['play', n, 3]), ...['stone', 'ash', 'wood', 'metal', 'grass', 'snow', 'water'].map(n => ['step', n, 1]), ...['nib', 'sorrel', 'rusk', 'ottoline', 'thole', 'idony'].map(n => ['voice', n, 1])])
    for (const r of out) { sound(t, r); t.assert.ok(r.loud > -50 && r.loud < -8, `${r.what}: ${r.loud} dB at its loudest`) }
  })
  test('sounds that mean something have words, and the words name real sounds', async t => {
    const words = await (await t.load(), t.page.evaluate(async () => Object.keys((await import('/src/content/captions.js')).CAPTIONS)))
    t.assert.deepEqual(words.filter(n => !NAMES.includes(n)), []); t.assert.deepEqual(NAMES.filter(n => !words.includes(n) && !QUIET.includes(n)), [])
    await t.play(); await t.page.evaluate(() => { const g = window.__game.game; g.settings.captions = true; g.audio.play('bell') }); t.assert.match(await t.page.locator('.sounds').innerText(), /one bell/)
  })
}
