// The whole story on one save: New Game, then every chapter that exists, each entered by the button at the end of the one before.
// A chapter joins by exporting `journey(t, {begun})` from its chNN.spec.mjs. Long: npm run test:saga. SAGA_TO=ch03 stops early.
import { existsSync } from 'node:fs'
import { hands } from './journey.mjs'

const IDS = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07', 'ch08']
const file = id => new URL(`./${id}.spec.mjs`, import.meta.url)

export default test => {
  test('one save from New Game through every chapter', { limit: 3_600_000, rate: 1 }, async t => {
    const { page, state, step, until, assert } = t
    const chapterShot = t.shot
    // The chapters' own tests take their pictures; here only the very last cards, which sum up a whole save.
    t.shot = async name => { if (/^ch08-6\d/.test(name)) await chapterShot(`saga-${name}`) }
    const profile = () => page.evaluate(() => { const g = window.__game.game; const p = g.profile; return { current: p.current, journal: [...p.journal], lore: [...p.lore], achievements: [...p.achievements], mastery: Object.fromEntries(Object.entries(p.mastery).map(([k, v]) => [k, v.mark])), done: Object.keys(p.chapters).filter(c => p.chapters[c].done), open: g.levels.filter(l => l.number && g.isUnlocked(l)).map(l => l.id), levels: g.levels.filter(l => l.number && !l.hidden).map(l => l.id), titles: Object.fromEntries(g.levels.map(l => [l.id, l.title])) } })
    const played = []
    let before = null
    for (const id of IDS) {
      const spec = existsSync(file(id)) ? await import(file(id)) : {}
      if (!spec.journey) { console.log(`     saga: ${id} has no journey yet; the story stops here`); break }
      if (before) {
        // On to the next, by its button.
        const back = page.getByRole('button', { name: 'Back', exact: true })
        if (await back.isVisible()) { await back.click(); await step(200) }
        const on = page.locator('.report .btn.hot'); assert.equal(await on.innerText(), `On to ${before.titles[id]}`)
        await on.click(); await step(1500)
        const s = await state(); assert.equal(s.chapter, id); assert.deepEqual(s.solved, [], `${id} begins at its beginning`)
        const p = await profile()
        for (const k of ['journal', 'lore', 'achievements']) for (const x of before[k]) assert.ok(p[k].includes(x), `${k}: ${x} came along to ${id}`)
        for (const [k, m] of Object.entries(before.mastery)) assert.ok(p.mastery[k] >= m, `what was shown of ${k} is remembered`)
      }
      const t0 = Date.now()
      await spec.journey(t, { begun: !!before })
      const s = await state(); assert.ok(s.menu.includes('report'), `${id} ends on its card`)
      played.push(id)
      const p = await profile()
      assert.deepEqual(await page.evaluate(() => window.__game.faults), {})
      assert.deepEqual(p.done, played); assert.deepEqual(p.open, p.levels.slice(0, played.length + 1), 'the next one is open, and no further')
      if (before) assert.ok(p.journal.length >= before.journal.length && p.lore.length > before.lore.length, `${id} adds to the journal`)
      console.log(`     saga: ${id} played (${((Date.now() - t0) / 1000).toFixed(0)} s), ${p.journal.length} concepts, ${p.lore.length} papers, ${p.achievements.length} marks`)
      before = p
      if (process.env.SAGA_TO === id) break
    }
    // Everything is still there after a reload, and chapter select tells the same.
    await page.reload(); await t.ready(); await step(800)
    const p = await profile(); for (const k of ['journal', 'lore', 'achievements', 'done', 'open', 'mastery']) assert.deepEqual(p[k], before[k], `${k} after a reload`)
    await page.getByRole('button', { name: 'Chapters' }).click(); await step(300)
    const cards = await page.locator('.card').evaluateAll(l => l.map(e => ({ text: e.innerText, off: e.disabled })))
    played.forEach((id, i) => { assert.match(cards[i].text, /Complete/); assert.ok(!cards[i].off, id) })
    t.shot = chapterShot; await page.waitForTimeout(300); await t.shot('saga-chapters')
    await page.keyboard.press('Escape'); await step(200)
    // An old chapter can be opened again without losing the rest.
    await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await step(500); if ((await state()).scene === 'cinematic') await page.keyboard.press('Escape'); await until(s => s.dialogue, { why: 'Nib, once more' }); await hands(t).settle()
    const q = await profile(); assert.deepEqual(q.done, played); assert.deepEqual(q.lore, before.lore)
  })
}
