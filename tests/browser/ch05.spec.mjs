// Chapter 5, played with keys from its first line to the end card. The hands are in journey.mjs.
import { hands } from './journey.mjs'

export const LOCK = '7c1e2208-449a-0231-0240-61a4b1c2d3e4'
const T = 32

async function begin(t) { const k = hands(t); await t.load(); await t.page.evaluate(() => window.__game.start('ch05', { fresh: true })); await t.step(900); await k.settle(); return k }
/** Leaves the ground at `from` and lands on a trading shelf at height y. */
async function shelf(t, k, from, key, y, o) {
  for (let i = 0; i < 3; i++) { await k.walk(from, 0.3); await k.leap(key, o); const p = await k.pos(); if (Math.abs(p.y - y) < 0.1) return; if (p.y > y + 3.1) break }
  throw new Error(`no footing at ${y}: ${JSON.stringify(await k.pos())}`)
}
/** From ledge to ledge: steps are [y one stands on, from x, key, how]. A miss goes on from wherever it ends. */
export async function ascend(t, k, steps, goal) {
  for (let i = 0; i < 16; i++) { const { y } = await k.pos(); if (Math.abs(y - goal) < 0.1) return; const s = steps.find(q => Math.abs(q[0] - y) < 0.1); if (!s) break; await k.walk(s[1], 0.3); await k.leap(s[2], s[3]) }
  throw new Error(`never reached ${goal}: ${JSON.stringify(await k.pos())}`)
}
/** Red, blue, red, blue, balcony. A miss costs the way back up, as it would anybody. */
async function climbShelves(t, k, seen) {
  for (let i = 0; i < 24; i++) {
    const { x, y } = await k.pos()
    if (y < 24.1) return
    if (y < 38) seen = seen && void await seen()
    if (y > 41) { if (await t.page.evaluate(() => window.__game.game.world.jumps) % 2 === 0) { await t.page.keyboard.press('Space'); await t.step(900) } await k.walk(7.4, 0.3); await k.leap('ArrowLeft', { up: 260 }) } else if (y < 27.1) { await k.walk(5, 0.3); await k.leap('ArrowRight', { up: 160 }) } else if (x < 8) { await k.walk(6.4, 0.3); await k.leap('ArrowRight', { up: 420 }) } else { await k.walk(9.7, 0.3); await k.leap('ArrowLeft', { up: 420 }) }
  }
  throw new Error(`never reached the balcony: ${JSON.stringify(await k.pos())}`)
}
/** Up the reading stair and over its last step to the landing. */
async function climbStair(t, k) {
  await k.walk(23, 0.3)
  await t.page.keyboard.down('ArrowRight'); await t.until(s => s.player.x / T > 30.2, { why: 'the top of the stair', every: 30 })
  await t.page.keyboard.down('Space'); await t.step(520); await t.page.keyboard.up('Space'); await t.page.keyboard.up('ArrowRight')
  await t.until(s => s.player.grounded, { why: 'landing' }); await k.settle()
  t.assert.ok(Math.abs((await k.pos()).y - 33) < 0.1, `on the landing: ${JSON.stringify(await k.pos())}`)
}

/** The chapter from its first line to its end card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = begun ? hands(t) : await begin(t)
  await k.settle()
  const show = n => shot(`ch05-${n}`)
  await show('01-hall')
  await k.walk(14.9); await k.use()
  await until(s => s.dialogue, { why: 'Ottoline' }); await step(700); await show('02-ottoline'); await k.settle()
  assert.equal((await state()).quest, "A reader's ticket, from the balcony.")
  await k.walk(16.5); await k.use(); await step(300); await k.read(); await k.settle(); await show('03-screen')

  // Red, blue, red, blue: a shelf is there after every second jump. From the floor a hop first, so that the red one is away.
  await k.walk(7.2); await k.settle()
  await climbShelves(t, k, () => show('04-shelves'))
  await k.walk(6.5); await k.use(); await k.read(); await k.settle()
  assert.equal((await state()).quest, 'Up the stair, to the gate.')
  await show('05-balcony')

  // The bell before the book: the Correction drops the stair, and the gate stays shut.
  await k.walk(11); await until(s => s.player.grounded, { why: 'the floor' })
  await climbStair(t, k)
  await show('06-mezzanine')
  await k.walk(34.5); await k.use(); await k.read(); await k.settle()
  await k.walk(43.2); await k.use(); await step(1600); await show('07-correction')
  await until(s => /unusable/.test(s.dialogue?.text ?? ''), { why: 'Ottoline on the stair' }); await k.settle()
  let s = await state()
  assert.equal(s.sockets.find(q => q.site === 'reading-room').real.rise, 4)
  assert.ok(!s.solved.includes('stair'))
  // Back down, and the page is told what was so.
  await k.walk(30.9, 0.5); await until(q => q.player.grounded && q.player.y / T > 36, { why: 'the way down' })
  await k.settle(); await shot('ch05-07b-far-side')
  // On the wrong side of a stair that has come down: over the heap of books that used to hold it up.
  if ((await k.pos()).x > 27.5) { if ((await k.pos()).y > 41) await shelf(t, k, 32.2, 'ArrowLeft', 40, { up: 260 }); await shelf(t, k, 29.6, 'ArrowLeft', 38, { up: 300 }) }
  await k.walk(21.5); await k.settle(); await k.use(); await step(700); await k.settle(); assert.ok((await state()).slate.open)
  await k.number('rise', '4', '7'); await k.swap()
  await type('terraform plan'); await step(1200); await show('08-stair-plan')
  await k.apply(); await until(q => q.solved.includes('stair'), { why: 'the stair' })
  await k.close(); await k.settle()
  assert.equal((await state()).quest, 'Ring for the gate.')
  await climbStair(t, k)
  await k.walk(43.2); await k.use(); await k.settle(); await until(q => q.quest === 'Through the gate.', { why: 'the gate' })

  // One writer at a time.
  await k.walk(46.5); await k.settle(); await show('09-seal')
  await k.use(); await step(700); assert.ok((await state()).slate.open)
  await k.swap()
  await type('terraform plan'); assert.match(await output(), /[Ii]nit/)
  await type('terraform init')
  await type('terraform plan')
  assert.match(await output(), /Error acquiring the state lock/); assert.match(await output(), /ottoline@archive/)
  await show('10-lock')
  await until(q => /number's right there/.test(q.bark ?? ''), { why: 'the choice', max: 40_000 }); await k.close(); await k.settle()
  // The kind way is a walk.
  await k.walk(30.4); await until(q => q.player.grounded, { why: 'the stair' })
  await k.walk(14.9); await k.use()
  await until(q => /changed the/.test(q.dialogue?.text ?? ''), { why: 'Ottoline to have noticed' })
  await t.skipTalk()
  await step(3000); await show('11-no')
  await until(q => /mean I'd let them go/.test(q.dialogue?.text ?? ''), { why: 'her answer' })
  await t.skipTalk(); await step(3300); await show('12-seal-breaks'); await k.settle(); await show('13-clocks')
  await climbStair(t, k)
  await k.walk(46.5); await k.use(); await step(700)
  await k.swap()
  await type('terraform plan'); await step(1200); await show('14-planks-plan')
  await k.apply(); assert.ok((await state()).solved.includes('stacks'))
  await until(q => q.quest === 'Across, to the stacks.', { why: 'the way over', max: 30_000 }); await k.close(); await k.settle()
  await k.walk(61); await k.settle(); await show('15-stacks')

  // 2209 is on a dark shelf.
  await k.walk(65.5); await k.use(); await step(700); await k.settle(); await k.line('for_each')
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft') // before the closing brackets
  await page.keyboard.type(', "2209"'); await k.swap()
  await type('terraform plan'); await step(1200); await show('16-shelf-plan')
  await k.apply(); await until(q => q.solved.includes('volume'), { why: 'the third lamp' })
  await until(q => q.quest === 'Up the shelves, to 2209.', { why: 'the way up', max: 30_000 }); await k.close()
  const up = [[33, 61.2, 'ArrowRight', { up: 330 }], [30, 63.6, 'ArrowRight', { up: 430 }], [27, 67.6, 'ArrowRight', { up: 430 }], [24, 71.6, 'ArrowRight', { up: 430 }]]
  await ascend(t, k, up, 24); await show('17-up'); await ascend(t, k, up, 21)
  await k.walk(76.4); await k.settle(); await k.use(); await k.read()
  await until(q => /No storm at all/.test(q.dialogue?.text ?? ''), { why: 'what it says' }); await step(900); await show('18-who'); await k.settle()
  assert.equal((await state()).scene, 'play')
  await hold('ArrowRight', 500)
  await until(q => /stand up now/.test(q.dialogue?.text ?? ''), { why: 'her goodbye', max: 25_000 }); await step(800); await show('19-farewell')
  await t.skipTalk(); await until(q => /The lock is off/.test(q.dialogue?.text ?? ''), { why: 'Thole' }); await step(700); await show('20-thole'); await t.skipTalk()
  await until(q => q.scene === 'cinematic', { why: 'the way out', every: 40 })
  await step(6000); await show('21-admit')
  await until(q => q.menu.includes('report'), { why: 'the end card', max: 40_000 }); await step(1500); await show('22-card')
  const card = await page.locator('.report').innerText()
  assert.match(card, /one short\.\s+Locks: none\./); assert.match(card, /None of them knows the\s+year\./)
  s = await state()
  assert.ok(s.achievements.includes('patience'), 'nobody was forced')
  assert.ok(!s.achievements.includes('both_ways'), 'the stair had to be put back, so its drift was not accepted')
  for (const c of ['state', 'drift', 'remote-state']) assert.ok(s.mastery[c]?.mark >= 1 || c === 'state', `${c} was met`)
}

export default test => {
  test('played from the first line to the end card, asking rather than forcing', { limit: 560_000, rate: 1, sharp: true }, t => journey(t))

  test('the lock can be forced with its own ID, never with another, and she says what that was', { limit: 240_000, rate: 1.5 }, async t => {
    const { page, state, step, type, output, until, assert, shot } = t
    const k = await begin(t)
    await page.evaluate(() => { const w = window.__game.game.world; w.setFlag('ch5.met'); w.setFlag('ticket') })
    await k.openSlate(); await k.number('rise', '4', '7'); await k.swap(); await type('terraform apply'); assert.match(await output(), /No changes/); await k.close(); await k.settle()
    assert.ok((await state()).solved.includes('stair'), 'the propped stair can be accepted before anybody rings')
    await page.evaluate(() => window.__game.game.world.setFlag('ch5.passed'))
    await t.teleport(46.5, 33); await k.settle(); await k.use(); await step(700); await k.swap()
    await type('terraform init'); await type('terraform plan')
    await type('terraform force-unlock -force 2208'); assert.match(await output(), /does not match/)
    await type(`terraform force-unlock ${LOCK}`); await type('yes')
    await until(s => /took the pen/.test(s.bark ?? ''), { why: 'Ottoline', max: 60_000 })
    await shot('ch05-forced')
    await k.apply()
    // A lamp for the volume that is not there, and the room behind it.
    await k.close(); await k.settle(); await t.teleport(61, 33); await k.settle(); await k.openSlate(); await k.line('for_each')
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft')
    await page.keyboard.type(', "2208"'); await k.swap(); await k.apply(); await k.close(); await k.settle()
    await ascend(t, k, [[33, 61.2, 'ArrowRight', { up: 330 }], [30, 63.6, 'ArrowRight', { up: 430 }], [27, 66.4, 'ArrowLeft', { up: 430 }], [24, 62.4, 'ArrowLeft', { up: 430 }]], 21)
    await k.walk(56.6); await k.use(); await step(2200); await shot('ch05-alcove'); await k.settle()
    const s = await state()
    assert.ok(s.solved.includes('gap'))
    assert.ok(s.solved.includes('stacks')); assert.ok(s.achievements.includes('both_ways')); assert.ok(!s.achievements.includes('patience'))
  })
}
