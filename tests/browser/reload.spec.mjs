// Leaving in the middle of a scene: the tab is reloaded, and the scene goes on. Nothing is lost, and nothing happens twice.
import { hands } from './journey.mjs'
import { after } from './polish.spec.mjs'
import { ascend, LOCK } from './ch05.spec.mjs'

/** Reloads the tab and presses Continue. */
async function again(t) {
  await t.page.reload(); await t.ready(); await t.step(300)
  await t.page.getByRole('button', { name: 'Continue' }).click()
  await t.until(s => s.scene !== 'title' && s.fade === 0, { why: 'the chapter again' })
}
/** Presses Enter through talk until `done`; every `n`-th line that is on screen, the tab is reloaded instead. */
async function through(t, done, { lines = [], max = 90_000, why }) {
  const left = [...lines]
  await t.until(async s => {
    if (done(s)) return true
    const i = left.findIndex(l => l.test(s.dialogue?.text ?? s.bark ?? ''))
    if (i >= 0) { left.splice(i, 1); await again(t); return false }
    if (s.dialogue) await t.page.keyboard.press('Enter')
    if (s.menu.includes('reader')) { await t.step(300); await t.page.keyboard.press('e') }
    return false
  }, { why, max, every: 150 })
  t.assert.deepEqual(left, [], 'every one of these lines was reached, and left')
}
const put = (t, id, p, n = 0) => t.page.evaluate(async ([id, p, n]) => { const { chapters } = await import('/src/content/configs/index.js'); for (const [f, x] of Object.entries(chapters[id].puzzles.find(q => q.id === p).solutions[n].files)) window.__game.ws.setFile(f, x); window.__game.game.ui.slate.refresh() }, [id, p, n])

export default test => {
  test('chapter 4: the Correction survives a reload at every turn', { limit: 300_000 }, async t => {
    const { state, type, assert } = t
    const k = await after(t, 'ch04', ['row', 'names'], { at: [100, 11], ws: 'hall' })
    await k.openSlate(); await put(t, 'ch04', 'order'); await k.swap(); await type('terraform init'); await type('terraform apply -auto-approve')
    await through(t, s => s.quest === 'Put her lamp back.' && !s.held, { why: 'the end of the Correction', lines: [/Hang on|Everybody else stayed/, /So she.ll know which/, /lamp on a hook I have no name/, /One destroyed/, /That was not an instruction/, /as long as it takes to climb/] })
    let s = await state()
    assert.ok(s.flags.corrected); assert.ok(!s.solved.includes('again')); assert.ok(!s.sockets.find(q => q.site === 'tamsin').real)
    assert.equal(s.sockets.filter(q => ['maud', 'isolde', 'orrin'].includes(q.site) && q.real).length, 3)
    await again(t); await k.settle(); s = await state(); assert.equal(s.quest, 'Put her lamp back.')
    await k.openSlate(); assert.match(await k.text(), /tamsin/); await k.swap(); await type('terraform apply -auto-approve')
    await through(t, q => q.quest === 'To the dock.' && !q.held, { why: 'the end of the evening', lines: [/Write it down/, /leave the hall be/, /got a nail/] })
    s = await state(); assert.ok(s.solved.includes('again')); assert.ok(s.sockets.find(q => q.site === 'tamsin').real)
  })

  test('chapter 5: the ticket is not lost by leaving in the middle of the rules', { limit: 120_000 }, async t => {
    const { state, assert } = t
    const k = await after(t, 'ch05', [], { at: [6.5, 24] })
    await t.until(s => !s.held && !s.dialogue); await k.walk(6.5); await k.use(); await t.until(s => s.menu.includes('reader'), { why: 'the rules' })
    await again(t); await t.until(s => s.menu.includes('reader'), { why: 'the rules once more' }); await t.step(300); await t.page.keyboard.press('e')
    await k.settle(); const s = await state(); assert.ok(s.flags.ticket); assert.equal(s.quest, 'Up the stair, to the gate.')
  })

  test('chapter 5: the forced lock leads to the end card, also when one leaves on the way', { limit: 300_000 }, async t => {
    const { state, step, type, output, until, assert, hold } = t
    const k = await after(t, 'ch05', ['stair'], { at: [46.5, 33], ws: 'archive' })
    await t.page.evaluate(() => { const w = window.__game.game.world; for (const f of ['ch5.met', 'ticket', 'ch5.passed']) w.setFlag(f) })
    await k.settle(); await k.openSlate(); await k.swap(); await type('terraform init'); await type('terraform plan'); assert.match(await output(), /Error acquiring the state lock/)
    await again(t); await k.settle(); await k.openSlate(); await k.swap(); await type('terraform plan'); assert.match(await output(), /Error acquiring the state lock/, 'she still holds it')
    await type(`terraform force-unlock ${LOCK}`); await type('yes'); assert.match(await output(), /successfully unlocked/)
    await until(s => /took the pen/.test(s.bark ?? ''), { why: 'Ottoline', max: 60_000 }); await again(t)
    assert.ok((await state()).flags['ch5.forced']); await k.settle()
    await t.teleport(46.5, 33); await k.settle() // the tests' own way back from the last lantern stone
    await k.openSlate(); await k.swap(); await type('terraform apply -auto-approve'); assert.ok((await state()).solved.includes('stacks'))
    await k.close(); await k.settle(); await t.teleport(61, 33); await k.settle()
    await k.openSlate(); await put(t, 'ch05', 'volume'); await k.swap(); await type('terraform apply -auto-approve'); assert.ok((await state()).solved.includes('volume')); await k.close(); await k.settle()
    const up = [[33, 61.2, 'ArrowRight', { up: 330 }], [30, 63.6, 'ArrowRight', { up: 430 }], [27, 67.6, 'ArrowRight', { up: 430 }], [24, 71.6, 'ArrowRight', { up: 430 }]]
    await ascend(t, k, up, 21); await k.walk(76.4); await k.settle(); await k.use(); await k.read()
    await through(t, s => s.quest === 'Out, by the high door.' && !s.held, { why: 'what the book says', lines: [/No storm at all/] })
    await t.teleport(76.4, 21); await k.settle(); await hold('ArrowRight', 500)
    await through(t, s => s.scene === 'cinematic', { why: 'the way out', lines: [/do not hold a grudge/, /The lock is off/] })
    await again(t) // the closing shot starts over
    await until(s => s.menu.includes('report'), { why: 'the end card', max: 60_000 })
    const s = await state(); assert.ok(!s.achievements.includes('patience')); assert.match(await t.page.locator('.report').innerText(), /Locks: none\./)
  })
}
