// Browser tests: node tests/browser/run.mjs [filter] [--dist]
// Starts the game on a local server and runs every *.spec.mjs in this folder. A spec exports default (test, tools) => void and
// registers test(name, async ({page, ...helpers}) => {...}). Each test has its own browser context. Page errors, console errors
// and requests to other hosts fail the test. Screenshots go to tests/browser/out (not committed).
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdir, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { serve } from '../../tools/serve.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const out = `${here}out`
const LIMIT = 90_000
const filter = process.argv.slice(2).find(a => !a.startsWith('--')) ?? ''

function playwright() {
  for (const base of [import.meta.url, `${execSync('npm root -g').toString().trim()}/`]) { try { return createRequire(base)('playwright') } catch { /* try the next place */ } }
  throw new Error('Playwright is not installed: npm install -g playwright && npx playwright install chromium')
}
const { chromium, devices } = playwright()
await mkdir(out, { recursive: true })
const { server, url } = await serve(0)
const browser = await chromium.launch()

/** What a test receives. Key presses are real; only time is driven by the test (window.__game.step). */
function helpers(page) {
  const state = () => page.evaluate(() => window.__game.state())
  const step = ms => page.evaluate(n => window.__game.step(n), ms)
  const h = {
    page, state, step, url, assert,
    async load({ manual = true, path = '' } = {}) { await page.goto(url + path, { timeout: 20_000 }); await page.waitForFunction(() => window.__game, null, { timeout: 20_000 }); if (manual) await page.evaluate(() => window.__game.manual(true)) },
    /** Opens a level and closes its opening talk with real presses. */
    async play(id = 'sandbox', { talk = true } = {}) { await page.evaluate(i => window.__game.start(i), id); await step(2600); if (talk) await h.skipTalk() },
    async skipTalk() { for (let i = 0; i < 40 && (await state()).dialogue; i++) { await page.keyboard.press('Enter'); await step(120) } await step(200) },
    async teleport(x, y) { await page.evaluate(([a, b]) => window.__game.teleport(a * 32, b * 32), [x, y]); await step(250) },
    async hold(keys, ms) { for (const k of [].concat(keys)) await page.keyboard.down(k); await step(ms); for (const k of [].concat(keys)) await page.keyboard.up(k) },
    async press(key, ms = 60) { await page.keyboard.press(key); await step(ms) },
    async until(fn, { max = 15_000, every = 100, why = 'condition' } = {}) { for (let t = 0; t <= max; t += every) { const s = await state(); if (fn(s)) return s; await step(every) } throw new Error(`timed out waiting for ${why}: ${JSON.stringify({ ...(await state()), entities: undefined, sockets: undefined })}`) },
    /** Types a command at the slate prompt and waits until the slate is idle again. */
    async type(line) { await page.keyboard.type(line); await page.keyboard.press('Enter'); await step(100); return h.until(s => !s.slate.busy, { why: `"${line}" to finish` }) },
    output: () => page.locator('.term-out').innerText(),
    shot: name => page.screenshot({ path: `${out}/${name}.png` }),
  }
  return h
}

let pass = 0
const failed = []
const started = Date.now()
for (const file of (await readdir(here)).filter(f => f.endsWith('.spec.mjs')).sort()) {
  const tests = []
  const register = (name, a, b) => tests.push(b ? { name, opts: a, fn: b } : { name, opts: {}, fn: a })
  ;(await import(new URL(file, import.meta.url))).default(register, { devices, url })
  for (const { name, opts, fn } of tests) {
    const title = `${file.replace('.spec.mjs', '')} > ${name}`
    if (!title.includes(filter)) continue
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts.context })
    const page = await ctx.newPage()
    page.setDefaultTimeout(10_000)
    const problems = []
    page.on('pageerror', e => problems.push(`page error: ${e.stack ?? e.message}`))
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(`console ${m.type()}: ${m.text()}`) })
    page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob|file|about):/.test(r.url())) problems.push(`outside request: ${r.url()}`) })
    const t0 = Date.now()
    let timer
    try {
      await Promise.race([fn(helpers(page)), new Promise((_, no) => { timer = setTimeout(() => no(new Error(`test took longer than ${(opts.limit ?? LIMIT) / 1000} s`)), opts.limit ?? LIMIT) })])
      if (problems.length) throw new Error(problems.join('\n'))
      pass++
      console.log(`ok   ${title} (${Date.now() - t0} ms)`)
    } catch (e) {
      failed.push(title)
      console.log(`FAIL ${title}\n${[e.stack ?? e, ...problems].join('\n').replace(/^/gm, '     ')}`)
      await page.screenshot({ path: `${out}/FAIL-${title.replace(/[^\w]+/g, '-')}.png` }).catch(() => {})
    }
    clearTimeout(timer)
    await ctx.close()
  }
}
await browser.close()
server.close()
console.log(`\n${pass} passed, ${failed.length} failed (${((Date.now() - started) / 1000).toFixed(0)} s)`)
process.exitCode = failed.length || !pass ? 1 : 0
