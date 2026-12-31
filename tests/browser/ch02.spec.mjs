// Chapter 2 as a player plays it, in real time: every action is a real key press, and the test only reads state and waits.
import { hands } from './journey.mjs'

const T = 32

function climber(t, k) {
  const { page, state, step, until } = t
  /** Hop onto a spore at column `x` (cap at row `top`), be thrown, steer with `key` to a footing at row `y`. */
  const jump = async ([, x, top, key, y, { from = 0, stop, near = 0.2 } = {}]) => {
    await k.walk(x, near)
    await page.keyboard.down('Space'); await step(170); await page.keyboard.up('Space')
    // The spore throws; steer at once, as a player with a thumb on the key does.
    try { await until(() => page.evaluate(() => window.__game.game.world.chain > 0), { why: 'the throw', every: 15, max: 3000 }) } catch { return }
    if (from) await until(s => s.player.y / T < top - from, { why: 'the height', every: 15 })
    if (key) await page.keyboard.down(key)
    if (stop) { await until(s => s.player.x / T < stop || s.player.grounded, { why: 'far enough', every: 15 }); await page.keyboard.up(key) }
    await until(s => (s.player.grounded && Math.abs(s.player.y / T - y) < 0.12) || (s.player.grounded && s.player.y / T > top + 0.5), { why: 'footing', every: 20 })
    if (key) await page.keyboard.up(key)
    await step(120)
  }
  /** From spore to spore: [y one stands on, column, cap row, key to steer with, footing row, how]. A miss goes on from where the feet land; three are let pass. */
  return async function fling(route, goal) {
    for (let missed = 0; ;) {
      const { x, y } = await k.pos()
      if (Math.abs(y - goal) < 0.12) return
      const q = route.find(r => Math.abs(r[0] - y) < 0.12)
      if (!q || missed > 3) throw new Error(`no footing at ${goal} (${missed} missed): ${JSON.stringify({ x, y })} ${JSON.stringify((await state()).sockets.map(s => [s.site, s.real?.tone]))}`)
      await jump(q)
      const to = (await k.pos()).y
      if (Math.abs(to - q[4]) > 0.12) { missed++; t.note(`missed ${q[4]} from the spore at ${q[1]}: now at ${to.toFixed(1)}`) }
    }
  }
}

export async function chapterTwo(t, { name = 'ch02', begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = hands(t)
  const fling = climber(t, k)
  const show = n => shot(`${name}-${n}`)
  const append = async text => { await page.keyboard.press('Control+End'); await page.keyboard.type(text) }
  const manual = !!process.env.MANUAL // quicker while writing the test: game time by hand, keys as ever
  if (!begun) { await t.load({ manual }); await page.evaluate(() => window.__game.start('ch02', { fresh: true })) }
  await step(3200)
  await show('01-glade')

  // Somebody by the sheds.
  await k.walk(11.6)
  await k.use(); await until(s => s.dialogue, { why: 'Sorrel' }); await show('02-sorrel'); await k.settle()
  assert.equal((await state()).quest, 'Nobody has told the masts who is speaking.')
  await k.walk(16.3); await k.use(); await step(400)
  assert.ok((await state()).slate.open)
  await k.swap()

  // Wrong first: nobody has named the signal-maker, so Terraform looks for one that does not exist.
  await type('terraform init')
  assert.match(await output(), /hashicorp\/signal/)
  await until(s => /stamp off the crate/.test(s.bark ?? ''), { why: 'Sorrel to hand over the stamp', max: 20_000 })
  assert.ok((await state()).inventory.includes('maker'))
  await show('03-nobody-by-that-name')
  await k.swap()
  await k.line('version = "~> 2.0"')
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('End')
  await page.keyboard.type('\nsignal = {\nsource = "vane/signal"\nversion = "~> 1.2"\n}')
  await k.swap()
  await type('terraform init')
  assert.match(await output(), /successfully initialized/)
  await type('terraform plan'); await step(900); await show('04-mast-plan')
  await k.apply()
  let s = await state()
  assert.ok(s.solved.includes('maker'))
  await until(q => /Up\. The spores/.test(q.quest ?? ''), { why: 'the way up' })
  await k.close(); await k.settle(); await show('05-awake')

  // Three spores on a low note.
  const spores = o => [[78, 24, 77, 'ArrowRight', 74, o && { from: 6 }], [74, 31.4, 73, 'ArrowLeft', 70, o && { from: 2 }], [70, 20.4, 69, 'ArrowLeft', 66, o && { from: 2, stop: 14 }]]
  await fling(spores(), 74)
  await until(q => /threw you/.test(q.bark ?? ''), { why: 'Nib on spores' })
  await fling(spores(), 66)
  await k.settle(); await k.walk(12.5); await k.settle(); await k.use(); await k.settle()
  assert.ok((await state()).inventory.includes('mast'))
  await k.walk(10.5); await k.use(); await step(400)
  assert.ok((await state()).slate.open)
  await append('\nresource "signal_mast" "canopy" {\nsite = "canopy-mast"\ntone = signal_mast.roots.tone\n}\n')
  await k.swap()
  await type('terraform validate')
  assert.match(await output(), /Reference to undeclared resource/)
  await until(q => /disagreement/.test(q.bark ?? ''), { why: 'Nib on the hum' })
  await k.swap(); await k.number('roots', 's.tone', '.tone'); await k.swap()
  await type('terraform validate'); assert.match(await output(), /configuration is valid/)
  await k.apply()
  assert.ok(!(await state()).solved.includes('canopy'), 'the same low note is not enough up here')
  await until(q => /throw/.test(q.bark ?? ''), { why: 'Nib on the low note', max: 20_000 }); await show('06-too-low')
  // One change at the root: both masts follow, and the forest's low spores throw high as well.
  await k.swap(); await k.number('"low"', '"low"', '"high"'); await k.swap()
  await type('terraform plan'); await step(900); await show('07-both-follow')
  assert.match(await output(), /0 to add, 2 to change, 0 to destroy/)
  await k.apply()
  assert.ok((await state()).solved.includes('canopy'))
  await until(q => q.quest === 'Up, on the high note.', { why: 'the way up' })
  await k.close(); await k.settle()

  // The hollow: only a high root throws that far.
  await k.walk(17); await k.leap('ArrowRight', { run: 120, up: 620 }) // over the spore, down to the ledge
  await k.walk(29.2); await until(q => q.player.grounded, { why: 'the ledge below' })
  await fling([[78, 24, 77, 'ArrowRight', 74, { from: 6 }], [74, 32.4, 73, 'ArrowRight', 65]], 65)
  await k.settle(); await show('08-hollow')
  s = await state()
  assert.ok(s.solved.includes('hollow'))
  await k.walk(38.4); await k.use(); await k.read(); await k.settle()
  assert.ok((await state()).lore.includes('lore.ch2.rhyme'))

  // Leave in the middle and come back: same place, same masts.
  await page.keyboard.press('Escape'); await step(300)
  for (let i = 0; i < 12 && !/Save and leave/.test(await page.evaluate(() => document.activeElement.textContent)); i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await until(q => q.scene === 'title', { why: 'the title' })
  await page.reload(); await t.ready(); if (manual) await page.evaluate(() => window.__game.manual(true)); await step(1200)
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Continue/)
  await page.keyboard.press('Enter')
  await until(q => q.scene === 'play' && q.fade === 0, { why: 'the chapter again' })
  await step(500)
  s = await state()
  assert.deepEqual([...s.solved].sort(), ['canopy', 'hollow', 'maker'])
  assert.equal(s.sockets.find(q => q.site === 'canopy-mast').real.tone, 'high')

  // Back to the canopy, up on the high note, and across the nests.
  if ((await k.pos()).y > 66.5 || (await k.pos()).x > 17) { await k.walk(28); await until(q => q.player.grounded, { why: 'the ledge' }); await fling(spores(true), 66) }
  await fling([...spores(true), [66, 16, 65, 'ArrowRight', 57, { from: 7.5 }]], 57)
  await show('09-deck')
  await k.walk(26.4); await k.use(); await k.read(); await k.settle()
  const nest = async (id, stand, y) => {
    for (let i = 0; i < 6; i++) {
      await k.walk(stand, 0.25)
      const over = () => page.evaluate(n => { const w = window.__game.game.world; const q = w.byId[n].solid; return { x: q.x / 32, w: q.w / 32, dx: q.dx } }, id)
      await until(async () => { const q = await over(); return Math.abs(q.x + q.w / 2 - stand) < 0.8 }, { why: `${id} overhead`, every: 20, max: 12_000 })
      await page.keyboard.down('Space'); await step(520); await page.keyboard.up('Space')
      await until(q => q.player.grounded, { why: 'landing' }); await step(80)
      if (Math.abs((await k.pos()).y - y) < 0.3) return
    }
    throw new Error(`missed ${id}: ${JSON.stringify(await k.pos())}`)
  }
  await nest('nest-low', 22.6, 54)
  await show('10-nest')
  // From nest to nest, then to the west deck.
  const hop = async (id, y, key, until_, press = 300) => { for (let i = 0; i < 800; i++) { if (await page.evaluate(until_)) break; await step(20) } await page.keyboard.down(key); await page.keyboard.down('Space'); await step(press); await page.keyboard.up(key); await step(620 - press); await page.keyboard.up('Space'); await until(q => q.player.grounded, { why: 'landing', every: 20 }); await step(60); if (process.env.MANUAL) console.log(id, JSON.stringify(await k.pos())); return Math.abs((await k.pos()).y - y) < 0.3 }
  let up = false
  for (let i = 0; i < 6 && !up; i++) {
    if (Math.abs((await k.pos()).y - 54) > 0.3) await nest('nest-low', 22.6, 54)
    if (!await hop('nest-high', 51, 'ArrowLeft', () => { const w = window.__game.game.world; return w.byId['nest-low'].solid.x < 21 * 32 && w.byId['nest-high'].solid.x > 18 * 32 })) continue
    up = await hop('west', 48, 'ArrowLeft', () => window.__game.game.world.byId['nest-high'].solid.x < 14.6 * 32, 450)
  }
  assert.ok(up, `on the west deck: ${JSON.stringify(await k.pos())}`)
  await k.settle()

  // Into the fog: guess, then ask.
  await k.walk(9.5); await k.use(); await k.settle()
  await k.walk(11.5); await k.settle(); await k.use(); await step(400)
  await append('\nresource "reach_bridge" "bough" {\nsite = "bough"\nlength = 7\n}\n')
  await k.swap(); await type('terraform plan'); await step(900); await show('11-into-the-fog'); await k.apply()
  assert.ok(!(await state()).solved.includes('bough'))
  await until(q => /pier/.test(q.bark ?? ''), { why: 'Nib on the pier', max: 20_000 }); await show('12-pier')
  await k.swap()
  await k.number('length', '7', 'data.reach_site.bough.span')
  await append('\ndata "reach_site" "bough" {\nname = "bough"\n}\n')
  await k.swap(); await k.apply()
  s = await state()
  assert.ok(s.solved.includes('bough'))
  assert.equal(s.sockets.find(q => q.site === 'bough').real.length, 13)
  await until(q => q.quest === 'Across.', { why: 'the way on' }); await k.close(); await show('13-fog-lifts')

  // Over, up the ladder, and the last spore.
  await k.walk(30); await k.settle()
  await k.walk(36.5); await k.use(); await k.settle()
  await k.walk(39.5, 0.2); await page.keyboard.down('ArrowUp'); await until(q => q.player.y / T <= 39.05, { why: 'the ladder' }); await page.keyboard.up('ArrowUp'); await step(200)
  await fling([[39, 25, 38, 'ArrowLeft', 30, { from: 8.2 }]], 30)
  await k.settle(); await show('14-crown')
  assert.match((await state()).quest, /Something out there answers/)
  await k.walk(21.4); await k.use(); await k.settle()
  assert.ok(['relay', 'beacon'].every(async f => (await state()).inventory.includes(f)))
  await k.walk(16.5); await k.settle(); await k.use(); await step(400)
  // The beacon plate names a dead lamp: a stop on the way, not a mistake to be scolded for.
  await append('\ndata "signal_beacon" "far" {\nregion = "north-ridge"\n}\n\nresource "signal_relay" "crown" {\nsite = "crown"\nbearing = data.signal_beacon.far.bearing\npower = data.signal_beacon.far.distance\n}\n')
  await k.swap(); await type('terraform plan'); await step(900); await show('15-rose-plan'); await k.apply()
  assert.ok(!(await state()).solved.includes('relay'))
  await until(q => /Hello, lamp post/.test(q.bark ?? ''), { why: 'the dead lamp', max: 20_000 }); await show('16-lamp-post')
  await k.swap(); await k.number('region', '"north-ridge"', '"east-fog"'); await k.swap()
  await k.apply()
  s = await state()
  assert.ok(s.solved.includes('relay'))
  await until(q => q.dialogue, { why: 'the record', max: 20_000 }); await show('17-last-night')
  await t.skipTalk()
  await step(3000); await show('18-wave')
  await until(q => /Two/.test(q.dialogue?.text ?? ''), { why: 'the answer', max: 30_000 }); await show('19-two')
  await k.settle()
  await until(q => /Stand with Sorrel/.test(q.quest ?? ''), { why: 'a minute' })
  await k.walk(20, 0.3)
  await hold('ArrowRight', 400)
  await until(q => q.dialogue, { why: 'the last words' }); await show('20-end')
  for (let i = 0; i < 12 && !(await state()).menu.includes('report'); i++) { await t.skipTalk(); await step(700) }
  await until(q => q.menu.includes('report'), { why: 'the report', max: 25_000 }); await step(1800); await show('21-report')
  assert.ok((await state()).achievements.includes('asked_nicely'))
  const report = await page.locator('.report').innerText()
  assert.match(report, /Provider's Forest/); assert.match(report, /Lights that answered: 1\./); assert.match(report, /East, by the Vault\./)
  s = await state()
  for (const c of ['providers', 'validate', 'data-sources']) assert.ok(s.mastery[c]?.mark >= 1, `${c} was shown`)
}
export const journey = (t, o) => chapterTwo(t, o)

export default test => {
  test('a new player can play chapter 2 from its first line to its end with keys alone', { limit: 420_000, rate: 1, sharp: true }, t => chapterTwo(t))
}
