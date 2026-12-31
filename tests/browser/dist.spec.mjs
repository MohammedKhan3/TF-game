// The single-file build runs from disk and inside a sandboxed frame without storage or network.
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from '../../tools/build.mjs'

const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"
export default test => {
  test('runs from file://', async h => {
    const { file } = await build()
    await h.page.goto(pathToFileURL(file).href); await h.page.waitForFunction(() => window.__game)
    await h.page.evaluate(() => window.__game.manual(true)); await h.play(); h.assert.equal((await h.state()).chapter, 'sandbox')
  })
  test('runs in a sandboxed frame with a strict CSP', async h => {
    const { file } = await build()
    const html = (await readFile(file, 'utf8')).replace('<head>', () => `<head><meta http-equiv="Content-Security-Policy" content="${CSP}">`)
    await h.page.goto('about:blank')
    await h.page.evaluate(doc => { document.body.style.margin = 0; const f = document.createElement('iframe'); f.sandbox = 'allow-scripts'; f.srcdoc = doc; f.style.cssText = 'width:1200px;height:675px;border:0'; document.body.append(f) }, html)
    const f = await (await h.page.waitForSelector('iframe')).contentFrame()
    await f.waitForFunction(() => window.__game)
    await f.evaluate(() => { window.__game.manual(true); window.__game.start('sandbox'); window.__game.step(1000) })
    h.assert.equal(await f.evaluate(() => window.__game.state().scene), 'play')
    h.assert.equal(await f.evaluate(() => { try { return typeof localStorage } catch { return 'blocked' } }), 'blocked')
  })
  void fileURLToPath
}
