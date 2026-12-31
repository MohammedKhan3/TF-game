// Systems every chapter shares: journeys, captions, comfort settings, restoring, hidden rooms, feel of movement in numbers.
const T = 32
const setting = (page, o) => page.evaluate(q => { const g = window.__game.game; Object.assign(g.settings, q); g.applySettings() }, o)

export default test => {
  test('three journeys are kept apart', async ({ load, page, step, state, assert }) => {
    await load(); await step(800)
    await page.keyboard.press('Enter'); await step(300); await page.keyboard.press('Escape'); await step(5000)
    await page.evaluate(() => { const g = window.__game.game; g.profile.journal.push('init'); g.save() })
    await page.reload(); await page.waitForFunction(() => window.__game); await page.evaluate(() => window.__game.manual(true)); await step(800)
    await page.getByRole('button', { name: 'Journeys' }).click()
    assert.equal(await page.locator('.slot').count(), 3)
    await page.waitForTimeout(400); await page.screenshot({ path: 'tests/browser/out/journeys.png' })
    await page.locator('.slot').nth(1).getByRole('button', { name: 'Begin here' }).click()
    await step(300); await page.keyboard.press('Escape'); await step(5000)
    assert.deepEqual((await state()).journal, [], 'the second journey starts with an empty journal')
    await page.reload(); await page.waitForFunction(() => window.__game); await page.evaluate(() => window.__game.manual(true)); await step(800)
    await page.getByRole('button', { name: 'Journeys' }).click()
    await page.locator('.slot').nth(0).getByRole('button', { name: 'Continue' }).click(); await step(800)
    assert.deepEqual((await state()).journal, ['init'])
  })

  test('sound captions, latched crouch and unhurried mode', async ({ load, play, page, step, state, press, assert }) => {
    await load(); await play()
    await setting(page, { captions: true, toggleCrouch: true, unhurried: true })
    await page.evaluate(() => window.__game.game.audio.play('bell'))
    assert.match(await page.locator('.sounds').innerText(), /one bell/)
    await press('ArrowDown', 300)
    assert.ok((await state()).player.crouching, 'one press keeps crouching')
    await press('ArrowDown', 300)
    assert.ok(!(await state()).player.crouching, 'the next stands up')
    assert.equal(await page.evaluate(() => window.__game.game.world.pace), 0.5)
  })

  test('restoring the place puts world and page back, and keeps what was found', async ({ load, page, step, state, skipTalk, teleport, press, type, assert }) => {
    await load(); await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await step(300); await page.keyboard.press('Escape'); await step(5500); await skipTalk()
    await page.evaluate(() => { const w = window.__game.game.world; w.setFlag('coat'); w.setFlag('slate') })
    await teleport(37, 20); await step(3500); await skipTalk()
    await press('t', 700); await page.keyboard.press('Control+Enter')
    await type('terraform init'); await type('terraform apply'); await type('yes'); await step(3500)
    const at = async () => (await state()).sockets.find(s => s.site === 'outpost-gorge').real
    assert.equal((await at()).length, 4)
    await page.getByRole('button', { name: 'Restore the page or the place' }).click()
    await page.getByRole('button', { name: /^Restore this place/ }).click(); await step(1500)
    assert.equal(await at(), null)
    const s = await state()
    assert.ok(s.wear.coat && s.wear.slate)
  })

  test('a bridge longer than needed reaches the hidden loft', async ({ load, page, step, state, skipTalk, teleport, press, type, hold, assert }) => {
    await load(); await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await step(300); await page.keyboard.press('Escape'); await step(5500); await skipTalk()
    await page.evaluate(() => { const w = window.__game.game.world; w.setFlag('coat'); w.setFlag('slate') })
    await teleport(37, 20); await step(3500); await skipTalk()
    await press('t', 700)
    await page.keyboard.press('Control+End'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.keyboard.type('16')
    await page.keyboard.press('Control+Enter')
    await type('terraform init'); await type('terraform apply'); await type('yes'); await step(3500)
    await press('Escape', 600)
    await hold('ArrowRight', 2600); await skipTalk()
    await page.keyboard.down('ArrowRight')
    for (let i = 0; i < 30 && (await state()).player.x < 55.2 * T; i++) await step(16)
    await page.keyboard.down('Space'); await step(700); await page.keyboard.up('Space'); await step(500); await page.keyboard.up('ArrowRight'); await step(300)
    const s = await state()
    assert.ok(s.solved.includes('loft'), JSON.stringify(s.player))
  })

  test('movement in numbers: start-up and jump buffer', async ({ load, play, teleport, page, step, state, assert }) => {
    await load(); await play(); await teleport(8, 20)
    await page.keyboard.down('ArrowRight')
    let ms = 0; let top = 0
    for (; ms < 600; ms += 17) { await step(17); const v = (await state()).player.vx; top = Math.max(top, v); if (v >= 200) break }
    await step(300); top = Math.max(top, (await state()).player.vx)
    await page.keyboard.up('ArrowRight'); await step(400)
    assert.ok(ms <= 200, `reaches running speed in ${ms} ms`)
    // Pressed about 80 ms before landing: the jump still happens.
    await page.keyboard.press('Space'); await step(60)
    let s = await state(); const floor = 20 * T
    for (let i = 0; i < 80 && !(s.player.vy > 0 && floor - s.player.y < s.player.vy * 0.08); i++) { await step(17); s = await state() }
    assert.ok(!s.player.grounded)
    await page.keyboard.press('Space'); await step(170)
    s = await state()
    assert.ok(s.player.vy < 0 || s.player.y < floor - 6, `buffered jump: ${JSON.stringify(s.player)}`)
    console.log(`     run speed ${top} px/s reached after ${ms} ms`)
  })
}
