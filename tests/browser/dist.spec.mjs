// The single-file build runs from disk and inside a sandboxed frame without storage or network.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { build as make } from '../../tools/build.mjs'

import { chapterOne } from './journey.mjs'

const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"
let made
const build = () => (made ??= make()) // once: the tests run side by side and share the file
export default test => {
  test('runs from file://', async h => {
    const { file } = await build()
    await h.load({ at: pathToFileURL(file).href })
    await h.play(); h.assert.equal((await h.state()).chapter, 'sandbox')
  })
  test('runs in a sandboxed frame with a strict CSP', async h => {
    const { file } = await build()
    const html = (await readFile(file, 'utf8')).replace('<head>', () => `<head><meta http-equiv="Content-Security-Policy" content="${CSP}">`)
    await h.page.goto('about:blank')
    await h.page.evaluate(doc => { document.body.style.margin = 0; const f = document.createElement('iframe'); f.sandbox = 'allow-scripts'; f.srcdoc = doc; f.style.cssText = 'width:1200px;height:675px;border:0'; document.body.append(f) }, html)
    const f = await (await h.page.waitForSelector('iframe')).contentFrame()
    await f.waitForFunction(() => window.__game)
    await f.evaluate(() => { window.__game.start('sandbox') })
    await h.step(1500)
    h.assert.equal(await f.evaluate(() => window.__game.state().scene), 'play'); h.assert.ok(await f.evaluate(() => window.__game.game.time > 0.5), 'time passes')
    h.assert.equal(await f.evaluate(() => { try { return typeof localStorage } catch { return 'blocked' } }), 'blocked')
  })
  test('chapter 1 can be played from New Game to its end in the single file', { limit: 480_000, rate: 1, sharp: true }, async h => { const { file } = await build(); await chapterOne(h, { at: pathToFileURL(file).href, name: 'dist' }) })
}
