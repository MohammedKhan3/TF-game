// Chapter 1, played in real time. The hands that play it are in journey.mjs.
import { chapterOne, hands } from './journey.mjs'

/** At the gorge with coat and slate, without the walk. */
async function atGorge(t, k) { await t.load(); await k.awake(); await t.page.evaluate(() => { const w = window.__game.game.world; w.setFlag('coat'); w.setFlag('slate') }); await t.teleport(37, 20); await t.step(300); await k.settle() }

/** From New Game to the end card. */
export const journey = t => chapterOne(t)

export default test => {
  test('a new player can play chapter 1 from New Game to its end with keys alone', { limit: 480_000, rate: 1, sharp: true }, t => chapterOne(t))

  test('with the slate open every hologram stays in the free strip above it', async t => {
    const { page, state, step, type, assert } = t
    const k = hands(t)
    await t.load()
    await k.awake()
    await page.evaluate(() => { const w = window.__game.game.world; w.setFlag('coat'); w.setFlag('slate') })
    for (const [x, y] of [[37, 20], [73, 26]]) {
      await t.teleport(x, y); await step(300); await k.settle()
      await k.openSlate()
      if (x === 37) { await k.number('length', '4', '12'); await page.keyboard.press('Control+End'); await page.keyboard.type('\nresource "reach_lamp" "way" {\nsite = "way-lamp"\nbrightness = 9\n}\n'); await k.swap(); await type('terraform init') } else await k.swap()
      await type('terraform plan')
      await step(1800)
      const s = await state()
      const ghosts = s.sockets.filter(q => q.ghost)
      assert.equal(ghosts.length, 2)
      for (const { box, site } of ghosts) {
        const c = s.camera
        const top = (box.y - c.y) * c.zoom; const bottom = (box.y + box.h - c.y) * c.zoom; const left = (box.x - c.x) * c.zoom; const right = (box.x + box.w - c.x) * c.zoom
        assert.ok(top >= 0 && bottom <= c.free + 2 && left >= -2 && right <= c.w + 2, `${site}: ${[top, bottom, left, right].map(Math.round)} in ${Math.round(c.w)}x${Math.round(c.free)}`)
      }
      await k.close()
    }
  })

  test('a player who stands still is offered hints, and each says a little more', async t => {
    const { page, state, step, until, assert } = t
    const k = hands(t)
    await atGorge(t, k)
    await page.evaluate(() => { window.__game.game.director.hints.quiet += 95 }) // an idle minute and a half
    await until(s => s.hintReady, { why: 'Nib to have a thought' })
    const heard = []
    for (let i = 0; i < 3; i++) { await page.keyboard.press('h'); await step(300); const s = await state(); heard.push(s.bark ?? s.dialogue?.text); await step(2500); await page.evaluate(() => { window.__game.game.director.hints.t += 60 }) }
    assert.equal(new Set(heard).size, 3, heard.join(' | '))
    assert.ok(heard.every(l => l && !/length *= *12/.test(l)))
  })

  test('the page can be put back as it was found', async t => {
    const { page, state, step, assert } = t
    const k = hands(t)
    await atGorge(t, k)
    await k.openSlate()
    await page.keyboard.press('Control+a'); await page.keyboard.press('Delete')
    assert.equal(await k.text(), '')
    await page.getByRole('button', { name: 'Restore the page or the place' }).click()
    await step(100)
    await page.getByRole('button', { name: /^Restore this page/ }).click()
    await step(300)
    assert.match(await k.text(), /reach_bridge/)
  })
}
