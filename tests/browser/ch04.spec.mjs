// Chapter 4 from its first line to its end card, played with keys. Hands: journey.mjs.
import { hands } from './journey.mjs'
const T = 32
const begin = async t => { await t.load(); await t.page.evaluate(() => window.__game.start('ch04', { fresh: true })); await t.step(1500) }
const tray = t => t.page.evaluate(() => { const e = window.__game.game.world.byId.hoist; return { k: e.k, x: e.solid.x / 32, right: (e.solid.x + e.solid.w) / 32 } })
const SET = 'for_each = toset(["1", "2", "4", "5", "6", "7", "8"])'
/** Walks right to a column; jumps wherever the floor ends. */
async function along(t, k, x) {
  for (let i = 0; i < 60; i++) {
    const p = await k.pos()
    if (p.x >= x) return
    const s = await t.state()
    if (s.dialogue) { await t.skipTalk(); continue }
    const edge = p.x < 15 ? 15 : Math.floor(p.x / 8) * 8 + 7
    const far = edge - 0.55 - p.x
    if (far > 0.32 && x > edge) await k.walk(edge - 0.55, 0.3)
    else if (x <= edge) { await k.walk(x); return }
    else await k.leap('ArrowRight', { run: 60, up: 330 })
  }
  throw new Error(`could not reach ${x}: ${JSON.stringify(await k.pos())}`)
}
const pull = async k => { await k.number('count = ', 'count = 7', SET); await k.number('count.index', '${count.index + 1}"', '${each.key}"') }

/** The chapter from its first line to its end card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = hands(t)
  if (!begun) await begin(t)
  await k.settle()
  // Under the stampers, which only number people
  await k.walk(9.1, 0.4); await until(async () => page.evaluate(() => !!window.__game.game.world.stamped), { why: 'a stamp', max: 9000, every: 30 }).catch(() => {})
  await shot('ch04-01-stamped')
  await k.walk(11.6); await k.settle()
  assert.equal((await state()).quest, 'There is a page on the dock.')
  await k.walk(13.6, 0.25); await k.use(); await k.settle(); await step(600)
  assert.ok((await state()).slate.open)
  assert.equal((await state()).quest, 'Pull number three.')

  // The obvious way: one less. The last one goes, not the third.
  await k.number('count = 8', '8', '7')
  await k.swap()
  await type('terraform plan'); await step(1500); await shot('ch04-02-count-seven')
  assert.match(await output(), /reach_lamp\.line\[7\] will be destroyed/)
  await k.apply()
  // Only then does she show what three off a list would have done: every number down the line walks one hook along.
  await until(s => /nothing wrong with the last one/.test(s.bark ?? ''), { why: 'Bettany on the last one', max: 20_000 })
  await until(s => /Four thinks/.test(s.bark ?? ''), { why: 'Bettany on the shift', max: 45_000 }); await shot('ch04-02b-the-shift')
  assert.deepEqual(await t.page.evaluate(() => { const l = window.__game.game.world.byId.numbers.list; return [l.filter(q => q.to).length, l.filter(q => !q.to).length] }), [5, 1], 'five numbers move along, and the last has nowhere to go')
  await until(s => /Nobody moved/.test(s.bark ?? ''), { why: 'and nobody moved', max: 45_000 })
  assert.ok(!(await state()).solved.includes('row'))
  // By name instead of by place.
  await k.swap()
  await pull(k)
  await k.swap()
  await type('terraform plan'); await step(1500); await shot('ch04-03-by-key')
  await k.apply()
  assert.ok((await state()).solved.includes('row'))
  await until(s => /to the hall/.test(s.quest ?? ''), { why: 'the way on', max: 60_000 })
  await k.close(); await k.settle()
  await shot('ch04-04-ride')

  // Over the gap on the hoist
  await along(t, k, 28); await k.settle()
  for (let i = 0; i < 6 && (await k.pos()).x < 40; i++) {
    await along(t, k, 30.3)
    await until(async () => { const h = await tray(t); return h.k > 0.97 && h.x < 32.8 }, { why: 'the tray', every: 30 })
    await k.leap('ArrowRight', { run: 40, up: 330 })
    if (Math.abs((await k.pos()).y - 19) > 0.3) continue
    if (!i) await shot('ch04-05-hoist')
    await until(async () => (await tray(t)).right > 38.1, { why: 'the far side', every: 30 })
    await k.leap('ArrowRight', { run: 40, up: 420 })
  }
  await along(t, k, 80.5); await k.settle()
  await hold('ArrowRight', 900); await k.settle(); await step(400)
  await k.walk(86.3); await k.settle()
  await shot('ch04-06-hall')
  await k.walk(88.4, 0.25); await k.use(); await k.read(); await k.settle()
  assert.ok((await state()).lore.includes('order'))
  await k.walk(87.4, 0.25); await k.use(); await k.settle()
  await k.walk(86.4, 0.25); await k.use(); await k.settle(); await step(600)
  assert.equal((await state()).quest, 'Hang them by name.')
  await k.swap()
  await type('terraform init')
  await type('terraform plan')
  assert.match(await output(), /Invalid for_each argument/)
  await k.swap()
  await k.number('for_each = var.crew', 'var.crew', '{\nisolde = 4\nmaud = 3\norrin = 7\npiet = 5\n}')
  await k.number('brightness = 5', '5', 'each.value')
  await k.swap()
  await type('terraform plan'); await step(1600); await shot('ch04-07-by-name')
  await k.apply()
  assert.ok((await state()).solved.includes('names'))
  await until(s => /shelf by shelf/.test(s.quest ?? ''), { why: 'the way up', max: 25_000 })
  await k.close(); await k.settle(); await shot('ch04-08-all-lit')
  const far = { run: 60, up: 480 }
  await k.climb([[26, 89.3, 'ArrowRight', { up: 380 }], [23, 91.4, 'ArrowRight', far], [20, 94.6, 'ArrowLeft', far], [17, 91.4, 'ArrowRight', far], [14, 95, 'ArrowRight', { run: 70, up: 560 }]], 11)
  await k.walk(100.5); await k.settle()
  assert.ok((await state()).flags['passed:gallery'])
  await k.walk(101.7, 0.25); await k.use(); await k.read(); await k.settle()
  await k.walk(102.7, 0.25); await k.use(); await k.settle()
  await shot('ch04-09-gallery')
  await k.walk(99.3, 0.25); await k.use(); await k.settle(); await step(600)
  assert.match((await state()).quest, /Piet has retired/)
  await k.number('piet = 5', 'piet = 5', 'tamsin = 6')
  await k.swap()
  await type('terraform plan'); await step(1600); await shot('ch04-10-order-plan')
  await k.apply()
  // It is lit, scratched with a T, and corrected. Nobody asked for that.
  await until(async s => { if (s.dialogue && !/hook I have no name/.test(s.dialogue.text)) { await page.keyboard.press('Enter'); return false } return !!s.dialogue }, { why: 'the voice in the plumbing', max: 45_000, every: 250 })
  await shot('ch04-11-notice')
  const lit = (await state()).sockets.find(q => q.site === 'tamsin').real
  assert.ok(lit, 'her lamp burns while he speaks')
  await t.skipTalk()
  await until(s => s.sockets.some(q => q.site === 'tamsin' && q.ghost), { why: 'the red ghost', every: 50 })
  await step(500); await shot('ch04-12-red')
  await until(s => !!s.flags.corrected, { why: 'the correction', max: 20_000 })
  await step(700); await shot('ch04-13-corrected')
  assert.ok(!(await state()).sockets.find(q => q.site === 'tamsin').real, 'it is gone')
  await until(async s => { if (s.dialogue) { await page.keyboard.press('Enter'); return false } return s.quest === 'Put her lamp back.' && !s.held }, { why: 'what to do about it', max: 45_000, every: 250 })
  assert.ok(!(await state()).solved.includes('again'))
  await k.openSlate()
  assert.match(await k.text(), /tamsin = 6/, 'our page never changed')
  await k.swap()
  await type('terraform plan')
  assert.match(await output(), /1 to add, 0 to change, 0 to destroy/)
  await k.apply()
  assert.ok((await state()).solved.includes('again'))
  await until(async s => { if (s.dialogue) { await page.keyboard.press('Enter'); return false } return s.quest === 'To the dock.' && !s.held }, { why: 'the end of a long evening', max: 60_000, every: 250 })
  if ((await state()).slate.open) await k.close()
  assert.notEqual((await state()).sockets.find(q => q.site === 'tamsin').real.id, lit.id)
  await shot('ch04-14-again')
  for (let i = 0; i < 4 && (await k.pos()).x < 107; i++) { await k.walk(103.3, 0.2); await k.leap('ArrowRight', { run: 90, up: 520 }); if ((await k.pos()).y > 12) throw new Error(`fell: ${JSON.stringify(await k.pos())}`) }
  for (let i = 0; i < 4 && (await k.pos()).x < 113; i++) { await k.walk(109.3, 0.2); await k.leap('ArrowRight', { run: 90, up: 520 }); if ((await k.pos()).y > 12) throw new Error(`fell: ${JSON.stringify(await k.pos())}`) }
  await k.walk(116); await k.settle(); await shot('ch04-15-dock')
  await hold('ArrowRight', 1100)
  await until(async s => { if (s.dialogue) { await page.keyboard.press('Enter'); return false } return s.scene === 'cinematic' }, { why: 'the closing shot', max: 40_000, every: 150 })
  await step(7000); await shot('ch04-16-closing')
  await until(s => s.menu.includes('report'), { why: 'the report', max: 25_000 })
  await step(1500); await shot('ch04-17-report')
  const report = await page.locator('.report').innerText()
  assert.match(report, /Lamps on their hooks: 4\.\s*Hung twice: 1\.\s*One crate still has no address\./); assert.match(report, /Bring a cushion\./)
  const s = await state()
  assert.ok(s.mastery['count-for-each']?.mark >= 2)
  assert.ok(!s.achievements.includes('nobody_moved'), 'this time they were moved')
}

export default test => {
  test('the factory can be played from its first line to its end card with keys', { limit: 480_000, rate: 1, sharp: true }, t => journey(t))

  test('the bell applies the page as written, and undoes what was done behind its back', { limit: 120_000 }, async t => {
    const { state, step, type, until, assert } = t
    const k = hands(t)
    await begin(t); await k.settle()
    await k.openSlate(); await k.swap()
    await type("terraform destroy -auto-approve -target 'reach_lamp.line[2]'"); await step(1500)
    const at3 = async () => (await state()).sockets.find(q => q.site === 'hook-3').real
    assert.ok(!(await at3())); assert.ok(!(await state()).solved.includes('row'), 'an empty hook is not enough while the page says eight')
    await k.close()
    await until(async () => !!(await at3()), { why: 'the bell to put lamp three back', max: 25_000 })
    assert.equal((await state()).player.y, 20 * T)
  })

  test('lamps that are told apart keep their own things, and Maud can light the attic', { limit: 240_000, rate: 1 }, async t => {
    const { page, state, step, type, assert, shot } = t
    const k = hands(t)
    await begin(t); await k.settle()
    await k.openSlate()
    await k.number('count = 8', '8', '7'); await pull(k)
    await page.keyboard.press('Control+End')
    await page.keyboard.type([1, 2, 4, 5, 6, 7, 8].map(n => `\nmoved {\nfrom = reach_lamp.line[${n - 1}]\nto = reach_lamp.line["${n}"]\n}\n`).join(''))
    await k.swap(); await k.apply(); await step(1500)
    let s = await state()
    assert.ok(s.solved.includes('row')); assert.ok(s.achievements.includes('nobody_moved')); assert.ok(!s.flags['gone:lift-key'], 'the key still hangs on lamp six')
    await k.close(); await k.settle()
    await t.teleport(88, 26); await step(300); await k.settle()
    await page.evaluate(() => window.__game.game.useWorkspace?.('hall'))
    await k.openSlate()
    await k.number('for_each = var.crew', 'var.crew', '{\nisolde = 4\nmaud = 7\norrin = 7\npiet = 5\n}'); await k.number('brightness = 5', '5', 'each.value')
    await k.swap(); await type('terraform init'); await k.apply(); await step(2500)
    assert.ok(!(await state()).solved.includes('attic'), 'not found from the floor')
    await k.close(); await k.settle()
    await t.teleport(101.5, 11); await step(300); await k.settle()
    await k.climb([[11, 102.6, 'ArrowLeft', { up: 300 }], [8, 101.3, 'ArrowRight', { up: 560 }]], 5)
    await k.walk(107.4, 0.25); await k.settle(); await k.use(); await k.read(); await k.settle()
    await shot('ch04-20-attic')
    s = await state(); assert.ok(s.lore.includes('lore.ch4.letter')); assert.ok(s.solved.includes('attic'), 'found by being there')
  })
}
