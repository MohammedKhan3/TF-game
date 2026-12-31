// Chapter 6, played with keys from its first line to the end card. The hands are in journey.mjs.
import { hands } from './journey.mjs'

const T = 32
async function begin(t) { const k = hands(t); await t.load(); await t.page.evaluate(() => window.__game.start('ch06', { fresh: true })); await t.step(900); await k.settle(); return k }
/** Down (or up) a ladder at x until the feet are at y. */
async function ladder(t, k, x, y) {
  await k.walk(x, 0.2)
  const key = (await k.pos()).y < y ? 'ArrowDown' : 'ArrowUp'
  await t.page.keyboard.down(key)
  await t.until(s => (key === 'ArrowDown' ? s.player.y / T >= y - 0.1 : s.player.y / T <= y + 0.1), { why: `the end of the ladder at ${y}`, max: 25_000, every: 50 })
  await t.page.keyboard.up(key); await t.step(300)
}
const quest = (t, q) => t.until(async s => { if (s.dialogue) await t.skipTalk(); return s.quest === q }, { why: q, max: 40_000 })

/** The chapter from its first line to its end card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = begun ? hands(t) : await begin(t)
  await k.settle()
  const show = n => shot(`ch06-${n}`)
  await show('01-head')
  await k.walk(5); await k.use(); await until(s => /spanner/.test(s.dialogue?.text ?? ''), { why: 'Rusk', every: 40 }).catch(() => {}); await show('02-rusk'); await k.settle()
  assert.equal((await state()).quest, 'Down the ladder, to the buckets.')
  await ladder(t, k, 9.5, 20)
  await k.walk(15.4); await k.settle(); await k.use(); await step(900); await show('03-sockets'); await k.settle()
  // Into the bucket, and stand still.
  await k.walk(20.6); await k.walk(21.9, 0.4); await step(2500); await show('04-buckets')
  await until(s => s.player.grounded && Math.abs(s.player.y / T - 34) < 0.2, { why: 'the foot of the shaft', max: 20_000 }); await step(500)
  await k.walk(14); await ladder(t, k, 11.5, 44)
  await k.walk(6.4); await k.settle(); await k.use(); await k.settle(); await show('05-helmets')
  await k.walk(12.5); await k.use(); await step(700); await k.settle(); assert.ok((await state()).slate.open)
  // The page as it was found: a new pipe, and a pump that asks for the old one.
  await k.swap(); await type('terraform init'); await type('terraform plan'); await step(1000); await show('06-drain-plan')
  await k.apply(); assert.match(await output(), /mn-0061/); assert.ok(!(await state()).solved.includes('drain'))
  await until(s => /old one/.test(s.bark ?? ''), { why: 'Rusk on the pipe', max: 20_000 })
  await k.swap(); await k.number('source_id', '"mn-0061"', 'reach_main.feeder.id'); await k.swap()
  await k.apply(); assert.ok((await state()).solved.includes('drain'))
  await step(1100); await show('07-draining')
  await quest(t, 'Through the tunnel, while it is dry.'); await k.close(); await k.settle()
  await k.walk(24.4); await k.settle(); await k.use(); await k.read(); await show('08-tunnel')
  await k.walk(29.2); await k.use(); await k.settle()
  await ladder(t, k, 30.5, 70); await k.walk(31.8); await k.settle(); await show('09-gallery')

  // Lift and pump on one greasy page, and neither mentions the other.
  await k.walk(33.4); await k.use(); await k.settle()
  assert.ok((await state()).inventory.includes('cage'))
  await k.walk(32.5); await k.use(); await step(700); await k.settle(); assert.ok((await state()).slate.open)
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nresource "reach_pump" "deep" {\nshaft = "main-shaft"\nrate = 8\nsource_id = reach_main.feeder.id\n}\n\nresource "reach_lift" "cage" {\nshaft = "main-shaft"\nheight = 24\n}\n')
  await k.swap(); await type('terraform plan'); await step(1300); await show('10-cage-plan')
  await k.apply(); assert.match(await output(), /ShaftFlooded/)
  await until(s => /told the lift/.test(s.bark ?? ''), { why: 'Rusk on the lift', max: 20_000 }); await show('11-flooded')
  // It works the second time, and nobody will ride it.
  await k.apply(); assert.ok(!(await state()).solved.includes('cage'))
  await until(s => /second time/.test(s.bark ?? ''), { why: 'Rusk on the second time', max: 20_000 }); await step(1500); await show('12-slack')
  await k.swap(); await k.line('height'); await page.keyboard.press('Enter'); await page.keyboard.type('depends_on = [reach_pump.deep]'); await k.swap()
  const s1 = await type('terraform apply'); if (s1.slate.awaiting) await type('yes')
  await until(s => s.solved.includes('cage'), { why: 'a taut cable' })
  await step(1500); await show('13-taut')
  await quest(t, 'Get in.'); await k.close(); await k.settle()
  await k.walk(38, 0.5); await step(3200); await until(s => s.dialogue, { why: 'Nib on the way up' }); await show('14-ride')
  await until(s => s.player.y / T < 46.2, { why: 'the landing', max: 20_000 }); await k.settle()

  // Three scaffolds, one floor, one page.
  await k.walk(40.5, 0.3); await k.settle(); await show('15-landing')
  assert.equal((await state()).checkpoint, 'check-landing', 'a reload now returns to the landing, not to the mine head')
  await k.walk(43.5); await k.settle(); await k.use(); await k.read(); await k.settle()
  await k.walk(40.5, 0.3); await k.use(); await step(700); await k.settle(); assert.ok((await state()).slate.open)
  await k.swap(); await type('terraform destroy'); await step(1300); await show('16-four-red')
  await type('no'); await until(s => /You read it/.test(s.bark ?? ''), { why: 'Rusk on reading', max: 20_000 })
  await k.swap(); await k.line('reach_scaffold'); await page.keyboard.press('Home'); await page.keyboard.press('Control+Shift+End'); await page.keyboard.press('Delete')
  assert.match(await k.text(), /reach_bridge/); assert.doesNotMatch(await k.text(), /reach_scaffold/)
  await k.swap(); await type('terraform plan'); await step(1000); await show('17-three-red')
  await k.apply(); assert.match(await output(), /3 destroyed/); assert.ok((await state()).solved.includes('scaffold'))
  await quest(t, 'Over the gallery.'); await k.close(); await k.settle()
  await k.walk(46); await step(3500); await show('18-rising')
  await k.walk(55.4); await k.settle(); await show('19-adit'); await k.use(); await k.read(); await k.settle()
  await hold('ArrowRight', 700)
  await until(s => /took away the mains/.test(s.dialogue?.text ?? ''), { why: 'the last words', max: 25_000, every: 50 }); await show('20-end'); await t.skipTalk()
  await until(s => s.scene === 'cinematic', { why: 'the morning', every: 40 }); await step(3000); await show('21-morning')
  await until(s => s.menu.includes('report'), { why: 'the end card', max: 30_000 }); await step(1500); await show('22-card')
  const card = await page.locator('.report').innerText()
  assert.match(card, /Taken down: 3 scaffolds\./); assert.match(card, /one ladder, unlisted\./)
  const s = await state()
  assert.ok(s.achievements.includes('no_thanks')); assert.ok(!s.achievements.includes('first_time'))
  for (const c of ['dependencies', 'destroy']) assert.ok(s.mastery[c]?.mark >= 1, `${c} was met`)
}

export default test => {
  test('played from the first line to the end card, with the floor kept', { limit: 560_000, rate: 1, sharp: true }, t => journey(t))

  test('the floor can go, and costs a ladder; a taller lift stops at the landing and goes on to the cache', async t => {
    const { page, state, step, type, output, until, assert, shot } = t
    const k = await begin(t)
    await page.evaluate(() => { const w = window.__game.game.world; for (const f of ['spot:rusk', 'ch6.s1', 'ch6.s2']) w.setFlag(f) })
    await t.teleport(32.5, 70); await k.settle(); await k.openSlate()
    await k.number('source_id', '"mn-0061"', 'reach_main.feeder.id'); await page.keyboard.press('Control+End')
    await page.keyboard.type('\nresource "reach_pump" "deep" {\nshaft = "main-shaft"\nrate = 8\nsource_id = reach_main.feeder.id\n}\n\nresource "reach_lift" "cage" {\nshaft = reach_pump.deep.shaft\nheight = 32\n}\n')
    await k.swap(); await type('terraform init'); await k.apply()
    let s = await state(); assert.ok(s.solved.includes('cage'))
    await k.close(); await k.settle(); await until(q => q.achievements.includes('first_time'), { why: 'the mark for one clean apply' })
    await k.walk(38, 0.5); await until(async q => { if (q.dialogue) await t.skipTalk(); return q.player.y / T < 46.2 && q.player.grounded }, { why: 'the landing', max: 40_000 })
    await step(1500); await k.settle(); assert.ok(Math.abs((await k.pos()).y - 46) < 0.1, 'it halts at the landing first')
    await k.walk(41.6); await k.settle(); await k.walk(40.5, 0.3); await k.use(); await step(700); await k.settle(); assert.ok((await state()).slate.open); await k.swap()
    await type('terraform destroy'); await type('yes'); assert.match(await output(), /4 destroyed/)
    await until(q => /That was the floor/.test(q.bark ?? ''), { why: 'Rusk, from below', max: 40_000 }); await shot('ch06-no-floor'); await k.close(); await k.settle()
    // Everyone uses the ladder once.
    await t.hold('ArrowRight', 500); await until(q => q.player.grounded && q.player.y / T > 59, { why: 'the lower tunnel' }); await k.settle(); await shot('ch06-below')
    await ladder(t, k, 41.5, 46.2)
    await k.openSlate(); s = await state(); assert.equal(s.activeWs, 'works')
    await k.swap(); await type('terraform apply'); await type('yes'); assert.ok(!(await state()).solved.includes('scaffold'), 'the page still asks for the scaffolds'); await k.close()
    // Back into the lift: this time it goes on up.
    await k.walk(38, 0.5); await until(async q => { if (q.dialogue) await t.skipTalk(); return q.player.y / T < 38.2 && q.player.grounded }, { why: 'the cache', max: 30_000 })
    await k.walk(34.4); await k.settle(); await k.use(); await k.read(); await k.settle(); await shot('ch06-cache')
    assert.ok((await state()).lore.includes('lore.ch6.pipe'))
  })
}
