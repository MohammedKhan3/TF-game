// Chapter 1 as a player plays it. Every action is a real key press; the tests only read state and drive time.
const T = 32

function hands({ page, state, step, hold, skipTalk, type, assert, until }) {
  const pos = async () => { const { player } = await state(); return { x: player.x / T, y: player.y / T, grounded: player.grounded } }
  const h = {
    pos,
    /** Walks to a column, answering talk on the way. */
    async walk(x, near = 0.35) {
      let stuck = 0
      for (let i = 0; i < 90; i++) {
        const s = await state()
        if (s.dialogue) { await skipTalk(); continue }
        const d = x - s.player.x / T
        if (Math.abs(d) < near) { await step(150); return }
        await hold(d > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(320, Math.max(30, Math.abs(d) * 145)))
        await step(40)
        stuck = Math.abs((await state()).player.x - s.player.x) < 2 ? stuck + 1 : 0
        if (stuck > 3) await step(300) // a scene is holding the player still
        if (stuck > 24) break
      }
      throw new Error(`could not walk to ${x}: ${JSON.stringify(await pos())}`)
    },
    /** Jump, then steer. */
    async leap(key, { run = 0, up = 560 } = {}) {
      if (run) { await page.keyboard.down(key); await step(run) }
      await page.keyboard.down('Space')
      await step(run ? 10 : 120)
      if (!run) await page.keyboard.down(key)
      await step(up)
      await page.keyboard.up('Space'); await page.keyboard.up(key)
      await until(s => s.player.grounded, { why: 'landing' })
      await step(200)
    },
    async use() { await page.keyboard.press('e'); await step(500); await page.waitForTimeout(60) },
    async read() { await until(s => s.menu.includes('reader'), { why: 'a paper to open' }); await page.keyboard.press('e'); await step(300); await skipTalk() },
    async openSlate() { await page.keyboard.press('t'); await step(700); await page.waitForTimeout(80); assert.ok((await state()).slate.open) },
    async close() { await page.keyboard.press('Escape'); await step(900); assert.ok(!(await state()).slate.open) },
    text: () => page.locator('textarea').inputValue(),
    /** From the page to the prompt; back with the same keys. */
    swap: async () => { await page.keyboard.press('Control+Enter'); await step(60) },
    /** Caret to the end of the first line holding `text`, with arrow keys. */
    async line(text) {
      await page.keyboard.press('Control+Home')
      const n = (await h.text()).split('\n').findIndex(l => l.includes(text))
      assert.ok(n >= 0, `no line with ${text}`)
      for (let i = 0; i < n; i++) await page.keyboard.press('ArrowDown')
      await page.keyboard.press('End')
    },
    async number(text, from, to) { await h.line(text); for (const _ of from) await page.keyboard.press('Backspace'); await page.keyboard.type(to) },
    async apply() { const s = await type('terraform apply'); assert.equal(s.slate.awaiting, 'approve'); await type('yes'); await step(3200) },
  }
  return h
}

/** Title screen, opening, waking, slate and coat: up to the open door. */
async function wake(t, k) {
  const { page, step, state, skipTalk, until, assert } = t
  await t.load()
  await step(1200)
  await page.keyboard.press('Enter')
  await step(400)
  assert.equal((await state()).scene, 'cinematic')
  await page.keyboard.press('Escape')
  await until(s => s.scene === 'play' && s.dialogue, { why: 'Nib to speak' })
  await skipTalk()
  await until(s => s.keys === 'move', { why: 'the first key lesson' })
}
async function outside(t, k) {
  const { page, step, state, skipTalk, until, assert } = t
  await wake(t, k)
  // The door stays shut for someone with neither coat nor slate, and Nib says why.
  await k.walk(20)
  await until(s => /coat/.test(s.bark ?? ''), { why: 'Nib at the door' })
  await k.walk(14.9)
  await k.use(); await k.read()
  await k.walk(17.4)
  await k.use(); await step(400); await skipTalk()
  const s = await state()
  assert.ok(s.wear.coat && s.wear.slate)
  assert.equal(s.quest, 'See what is outside.')
}
async function toGorge(t, k) {
  await outside(t, k)
  await k.walk(24.9)
  await k.leap('ArrowRight', { up: 600 })
  await k.walk(36.4)
  await t.step(2800)
  await t.skipTalk()
}

export default test => {
  test('a new player can play chapter 1 from New Game to its end with keys alone', { limit: 280_000 }, async t => {
    const { page, state, step, skipTalk, type, output, until, shot, assert, hold } = t
    const k = hands(t)
    await outside(t, k)
    await shot('ch01-02-outpost')
    await k.walk(24.9)
    await k.leap('ArrowRight', { up: 600 })
    // The vent lifts the coat up to the old telescope.
    await k.walk(33.5)
    await page.keyboard.down('Space'); await until(q => q.player.y / T < 10.4, { why: 'the updraft', every: 50 }); await page.keyboard.down('ArrowRight'); await step(450); await page.keyboard.up('ArrowRight'); await page.keyboard.up('Space')
    await step(700)
    await shot('ch01-03-updraft')
    assert.ok(Math.abs((await k.pos()).y - 11) < 0.1, 'up on the telescope ledge')
    await page.keyboard.down('ArrowDown'); await step(60); await page.keyboard.press('Space'); await step(200); await page.keyboard.up('ArrowDown'); await step(900)
    await k.walk(36.4)
    await step(2800)
    await skipTalk()
    await shot('ch01-04-gorge')
    assert.equal((await state()).quest, 'There is a page about a bridge.')

    // Four planks across twelve tiles: the mistake most people make first.
    await k.openSlate()
    await k.swap()
    await type('terraform plan')
    assert.match(await output(), /Inconsistent dependency lock file/)
    await type('terraform init')
    assert.match(await output(), /successfully initialized/)
    await type('terraform plan')
    await step(900)
    await shot('ch01-05-hologram')
    await k.apply()
    assert.match(await output(), /1 added, 0 changed, 0 destroyed/)
    let s = await state()
    assert.ok(!s.solved.includes('gorge'))
    assert.match(s.bark ?? '', /half of a bridge/)
    await shot('ch01-06-too-short')
    await k.close()
    // Walking off the short bridge costs nothing but the walk back.
    await k.walk(43)
    await hold('ArrowRight', 700)
    await until(q => q.stats.falls >= 1 && q.player.grounded && q.player.y / T <= 20.1, { why: 'coming back from the fall' })
    await step(500); await skipTalk()

    await k.openSlate()
    await k.number('length', '4', '12')
    await k.swap()
    await k.apply()
    assert.match(await output(), /0 added, 1 changed, 0 destroyed/)
    assert.ok((await state()).solved.includes('gorge'))
    await shot('ch01-07-bridge')
    await k.close()
    await k.walk(53.4)
    await skipTalk()

    // Down the ladder; a torn page; a dark tower.
    await k.walk(54.5, 0.2)
    await hold('ArrowDown', 2600)
    await k.walk(65.4)
    await k.use()
    assert.deepEqual((await state()).inventory, ['lamp'])
    await k.walk(72.6)
    await step(1800); await skipTalk()
    await shot('ch01-08-dark-tower')
    await k.openSlate()
    await page.keyboard.press('Control+End')
    await page.keyboard.type('\nresource "reach_lamp" "way" {\nsite = "way-lamp"\nbrightness = 2\n}\n')
    await k.swap()
    await k.apply()
    assert.ok(!(await state()).solved.includes('lamp'), 'a dim lamp is not enough')
    await k.swap()
    await k.number('brightness', '2', '6')
    await k.swap()
    await k.apply()
    assert.ok((await state()).solved.includes('lamp'))
    await k.close()
    await step(500)
    await shot('ch01-09-lit-tower')

    // Leave in the middle and come back: same place, same page, same bridge.
    await page.keyboard.press('Escape'); await step(200); await page.waitForTimeout(60)
    for (let i = 0; i < 12 && !/Save and leave/.test(await page.evaluate(() => document.activeElement.textContent)); i++) await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await step(1500)
    assert.equal((await state()).scene, 'title')
    await page.reload(); await page.waitForFunction(() => window.__game); await page.evaluate(() => window.__game.manual(true))
    await step(1200)
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Continue/)
    await page.keyboard.press('Enter')
    await step(1500)
    s = await state()
    assert.equal(s.scene, 'play')
    assert.deepEqual(s.solved.sort(), ['gorge', 'lamp'])
    assert.equal(s.sockets.find(q => q.site === 'outpost-gorge').real.length, 12)

    // Up by the moss.
    await k.walk(76.8); await k.leap('ArrowRight', { up: 430 })
    assert.ok(Math.abs((await k.pos()).y - 23) < 0.1, JSON.stringify(await k.pos()))
    await k.walk(78.4, 0.2); await k.leap('ArrowLeft', { up: 430 })
    await k.walk(75.6, 0.2); await k.leap('ArrowRight', { up: 430 })
    await k.walk(78.4, 0.2); await k.leap('ArrowLeft', { up: 430 })
    assert.ok(Math.abs((await k.pos()).y - 14) < 0.1, JSON.stringify(await k.pos()))
    await k.walk(75.4, 0.2); await k.leap('ArrowRight', { run: 200, up: 600 })
    assert.ok(Math.abs((await k.pos()).y - 12) < 0.1, JSON.stringify(await k.pos()))

    // A gap nobody wrote down.
    await k.walk(97.9)
    await step(2000); await skipTalk()
    await k.use(); await step(600)
    assert.ok((await state()).slate.open, 'the dock on the ridge opens the slate')
    await page.keyboard.press('Control+End')
    await page.keyboard.type('\nresource "reach_bridge" "step" {\nsite = "ridge-step"\nlength = 7\n}\n')
    await k.swap()
    await type('terraform plan')
    await step(900)
    await shot('ch01-10-ridge-plan')
    await k.apply()
    await k.close()
    assert.ok((await state()).solved.includes('ridge'))

    await k.walk(120)
    await hold('ArrowRight', 1200)
    await until(q => q.dialogue, { why: 'the last words', max: 20_000 })
    await shot('ch01-11-overlook')
    await skipTalk()
    await until(q => q.scene === 'cinematic', { why: 'the closing shot' })
    await until(q => q.menu.includes('report'), { why: 'the report', max: 20_000 })
    await page.waitForTimeout(500)
    await shot('ch01-12-report')
    const report = await page.locator('.report').innerText()
    assert.match(report, /Forgotten Outpost/)
    assert.match(report, /To be continued/)
    s = await state()
    assert.equal(s.stats.falls >= 1, true)
    assert.ok(s.achievements.includes('first_light'))
    for (const c of ['init', 'plan', 'apply', 'resources']) assert.ok(s.mastery[c]?.mark >= 1, `${c} was shown`)
  })

  test('with the slate open every hologram stays in the free strip above it', async t => {
    const { page, state, step, type, assert } = t
    const k = hands(t)
    await t.load()
    await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await step(300); await page.keyboard.press('Escape'); await step(5500); await t.skipTalk()
    await page.evaluate(() => { const w = window.__game.game.world; w.setFlag('coat'); w.setFlag('slate') })
    for (const [x, y] of [[37, 20], [73, 26]]) {
      await t.teleport(x, y); await step(3200); await t.skipTalk()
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
    await toGorge(t, k)
    await step(30_000); await step(30_000); await step(32_000)
    await until(s => s.hintReady, { why: 'Nib to have a thought' })
    const heard = []
    for (let i = 0; i < 3; i++) { await page.keyboard.press('h'); await step(300); const s = await state(); heard.push(s.bark ?? s.dialogue?.text); await step(50_000) }
    assert.equal(new Set(heard).size, 3, heard.join(' | '))
    assert.ok(heard.every(l => l && !/length *= *12/.test(l)))
  })

  test('the page can be put back as it was found', async t => {
    const { page, state, step, assert } = t
    const k = hands(t)
    await toGorge(t, k)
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
