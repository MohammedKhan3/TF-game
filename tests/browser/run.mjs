// Browser tests: node tests/browser/run.mjs [filter ...] [--jobs=4]
// A filter is part of "file > test name"; several mean any of them.
// Starts the game on a local server and runs every *.spec.mjs in this folder. A spec exports default (test, tools) => void and
// registers test(name, async ({page, ...helpers}) => {...}). Each test has its own browser context. Page errors, console errors
// and requests to other hosts fail the test. Tests run side by side, each worker with a browser of its own, the longest first.
// Options of a test: context (Playwright), limit (ms), rate (speed of the game's clock, 3 unless said otherwise; 1 is real time),
// fps (draws no more frames a second than this, as a slow machine does), sharp (keep full canvas resolution; else it is lowered, because four software renderers share the machine). Screenshots go to tests/browser/out (not committed).
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdir, readdir } from 'node:fs/promises'
import { cpus } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { serve } from '../../tools/serve.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const out = `${here}out`
const LIMIT = 90_000
const args = process.argv.slice(2)
const filters = args.filter(a => !a.startsWith('--'))
const JOBS = Number(args.find(a => a.startsWith('--jobs='))?.slice(7) ?? Math.min(4, Math.max(1, cpus().length)))
const RATE = 3

function playwright() {
  for (const base of [import.meta.url, `${execSync('npm root -g').toString().trim()}/`]) { try { return createRequire(base)('playwright') } catch { /* try the next place */ } }
  throw new Error('Playwright is not installed: npm install -g playwright && npx playwright install chromium')
}
const { chromium, devices } = playwright()
await mkdir(out, { recursive: true })
const { server, url } = await serve(0)

/**
 * Runs in every page. Twice a second it walks the game's state for numbers that are not finite, and checks that the clock moves
 * whenever the game drives itself. Either one is a console error, and a console error fails the test.
 */
function watchdog() {
  let last = null
  let told = 0
  const bad = (v, path, out, depth = 0) => { if (typeof v === 'number') { if (!Number.isFinite(v)) out.push(path) } else if (v && typeof v === 'object' && depth < 7) for (const k in v) bad(v[k], `${path}.${k}`, out, depth + 1); return out }
  setInterval(() => {
    const t = window.__game
    if (!t || told > 2) return
    const g = t.game
    const c = g.world?.camera
    const wrong = bad({ state: t.state(), time: g.time, camera: c && { x: c.x, y: c.y, zoom: c.zoom, fx: c.fx, fy: c.fy }, nib: g.world && { x: g.world.nib.x, y: g.world.nib.y } }, 'game', [])
    if (wrong.length) { told++; console.error(`not a finite number: ${wrong.slice(0, 6).join(', ')}`) }
    const now = performance.now()
    if (g.manual || document.hidden) { last = null; return }
    if (last && now - last.now > 1500) { if (!(g.time > last.time)) { told++; console.error(`the clock stands still at ${g.time}`) } last = null }
    last ??= { now, time: g.time }
  }, 500)
}

/** Runs in the page of a test with `fps`: frames come no more often than that. Events and clocks stay as they are. */
function slow(fps) {
  const raf = window.requestAnimationFrame.bind(window)
  let last = 0
  window.requestAnimationFrame = f => raf(function look(now) { if (now !== last && now - last < 1000 / fps - 2) raf(look); else { last = now; f(now) } })
}

/** What a test receives. Key presses are real and so is time, unless a test asks for `load({ manual: true })`: then step() runs it. */
function helpers(page, { rate = RATE, sharp = false } = {}) {
  const state = () => page.evaluate(() => window.__game.state())
  let manual = false
  // Waits on the game's own clock: a busy machine makes a test slower, not different. A page that shows no moving game falls back to the wall clock.
  const step = async ms => {
    if (manual) return page.evaluate(n => window.__game.step(n), ms)
    const wait = page.evaluate(n => new Promise(done => {
      const g = window.__game?.game
      const until = performance.now() + n * 5 + 1000
      if (!g || g.manual) { setTimeout(done, n); return }
      const goal = g.time + n / 1000
      const look = () => (g.time >= goal || performance.now() > until ? done() : setTimeout(look, 4))
      look()
    }), ms)
    return wait.catch(e => { if (/context was destroyed|navigation/i.test(e.message)) return page.waitForTimeout(ms); throw e })
  }
  const tune = () => page.evaluate(([r, s]) => { const g = window.__game.game; g.rate = r; if (!s) { g.fixed = true; g.quality = 0.5; g.resize() } }, [rate, sharp])
  const nap = ms => new Promise(done => setTimeout(done, ms))
  const notes = []
  const h = {
    page, state, step, url, assert, notes,
    /** Something that went differently than meant, and was put right by playing on. It is printed with the result. */
    note(text) { notes.push(text) },
    /** After a page load: waits for the game and sets its clock. */
    async ready() { await page.waitForFunction(() => window.__game, null, { timeout: 20_000 }); await tune() },
    async load({ manual: m = false, path = '', at = url + path } = {}) { manual = m; await page.goto(at, { timeout: 20_000 }); await h.ready(); if (manual) await page.evaluate(() => window.__game.manual(true)) },
    /** Opens a level and closes its opening talk with real presses. */
    async play(id = 'sandbox', { talk = true } = {}) { await page.evaluate(i => window.__game.start(i), id); await step(2600); if (talk) await h.skipTalk() },
    async skipTalk() { for (let i = 0; i < 40 && (await state()).dialogue; i++) { await page.keyboard.press('Enter'); await step(120) } await step(200) },
    async teleport(x, y) { await page.evaluate(([a, b]) => window.__game.teleport(a * 32, b * 32), [x, y]); await step(250) },
    async hold(keys, ms) { await h.keys([].concat(keys).flatMap(k => [[0, 'down', k], [ms, 'up', k]])) },
    /** Presses and releases real keys at set moments of the game's clock: [[ms, 'down' | 'up', key], ...]. Returns once the game has seen the last one. */
    async keys(plan) {
      const sorted = plan.map((p, i) => [...p, i]).sort((a, b) => a[0] - b[0] || a[3] - b[3])
      const pace = manual ? 1 : await page.evaluate(() => window.__game?.game.rate ?? 1) // a test may change it on the way
      const t0 = performance.now(); const sent = []; let at = 0
      for (const [ms, what, key] of sorted) {
        if (manual) { if (ms > at) await step(ms - at); at = ms; await page.keyboard[what](key); continue }
        const wait = t0 + ms / pace - performance.now() // timed here, not in the page: a page busy drawing would let go late
        if (wait > 0) await nap(wait)
        sent.push(page.keyboard[what](key)) // not waited for: the browser stamps it when it arrives
      }
      await Promise.all(sent)
      if (!manual) await step(20)
    },
    async press(key, ms = 60) { await page.keyboard.press(key); await step(ms) },
    async until(fn, { max = 15_000, every = 100, why = 'condition' } = {}) { for (let t = 0; t <= max; t += every) { const s = await state(); if (await fn(s)) return s; await step(every) } throw new Error(`timed out waiting for ${why}: ${JSON.stringify({ ...(await state()), entities: undefined, sockets: undefined })}`) },
    /** Types a command at the slate prompt and waits until the slate is idle again and has printed everything. */
    async type(line) { await page.keyboard.type(line); await page.keyboard.press('Enter'); await step(100); return h.until(s => !s.slate.busy && !s.slate.printing, { why: `"${line}" to finish` }) },
    output: () => page.locator('.term-out').innerText(),
    shot: name => page.screenshot({ path: `${out}/${name}.png` }),
  }
  return h
}

/** Every test of every spec, filtered; the ones that may take longest come first. */
const tests = []
// The saga plays every chapter on one save. It is long, so it only runs when asked for: npm run test:saga.
const saga = args.includes('--saga')
for (const file of (await readdir(here)).filter(f => f.endsWith('.spec.mjs') && (f === 'saga.spec.mjs') === saga).sort()) {
  const register = (name, a, b) => { const title = `${file.replace('.spec.mjs', '')} > ${name}`; if (!filters.length || filters.some(f => title.includes(f))) tests.push(b ? { title, opts: a, fn: b } : { title, opts: {}, fn: a }) }
  ;(await import(new URL(file, import.meta.url))).default(register, { devices, url })
}
const limitOf = t => t.opts.limit ?? LIMIT
tests.sort((a, b) => limitOf(b) - limitOf(a))

let pass = 0
const failed = []
const started = Date.now()
async function runOne(browser, { title, opts, fn, ...t }) {
  const limit = limitOf({ opts, ...t })
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts.context })
  const problems = []
  const t0 = Date.now()
  let timer
  let page
  let h
  const notes = () => (h?.notes ?? []).map(n => `\n     note: ${n}`).join('')
  try {
    await ctx.addInitScript(watchdog)
    if (opts.fps) await ctx.addInitScript(slow, opts.fps)
    page = await ctx.newPage()
    page.setDefaultTimeout(15_000)
    page.on('pageerror', e => problems.push(`page error: ${e.stack ?? e.message}`))
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(`console ${m.type()}: ${m.text()}`) })
    page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob|file|about):/.test(r.url())) problems.push(`outside request: ${r.url()}`) })
    h = helpers(page, opts)
    const run = fn(h)
    run.catch(() => {}) // after a timeout nobody listens any more
    await Promise.race([run, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`test took longer than ${limit / 1000} s`)), limit) })])
    if (problems.length) throw new Error(problems.join('\n'))
    pass++
    console.log(`ok   ${title} (${((Date.now() - t0) / 1000).toFixed(1)} s)${notes()}`)
  } catch (e) {
    failed.push(title)
    const said = await page?.locator('.term-out').innerText({ timeout: 2000 }).catch(() => '')
    console.log(`FAIL ${title}\n${[e.stack ?? e, ...problems].join('\n').replace(/^/gm, '     ')}${notes()}${said ? `\n     the terminal, last: ${said.slice(-900).replace(/\n/g, '\n     | ')}` : ''}`)
    await page?.screenshot({ path: `${out}/FAIL-${title.replace(/[^\w]+/g, '-')}.png`, timeout: 5000 }).catch(() => {})
  }
  clearTimeout(timer)
  await ctx.close().catch(() => {})
}
async function worker() {
  let browser = null
  while (tests.length) {
    const t = tests.shift()
    if (!browser?.isConnected()) browser = await chromium.launch()
    await runOne(browser, t)
  }
  await browser?.close().catch(() => {})
}
await Promise.all(Array.from({ length: Math.min(JOBS, tests.length) }, worker))
server.close()
console.log(`\n${pass} passed, ${failed.length} failed (${((Date.now() - started) / 1000).toFixed(0)} s, ${JOBS} at a time)${failed.length ? `\n${failed.map(f => `  ${f}`).join('\n')}` : ''}`)
process.exit(failed.length || !pass ? 1 : 0)
