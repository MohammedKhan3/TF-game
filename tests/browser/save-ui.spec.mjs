// Saving, menus and access options.
export default test => {
  test('save and reload keeps world, page, place and progress', async h => {
    await h.load(); await h.play(); await h.teleport(27, 20); await h.press('KeyT', 400); await h.page.keyboard.press('Control+Enter')
    for (const c of ['terraform init', 'terraform apply -auto-approve']) await h.type(c)
    await h.press('Escape', 300); await h.skipTalk(); await h.teleport(24.4, 20); await h.step(1500)
    const a = await h.state()
    await h.load(); h.assert.equal((await h.state()).scene, 'title')
    await h.page.getByRole('button', { name: 'Continue' }).click(); await h.step(800)
    const b = await h.state()
    for (const k of ['chapter', 'checkpoint', 'solved', 'quest', 'journal']) h.assert.deepEqual(b[k], a[k], k)
    h.assert.equal(b.sockets[0].real.length, 4); h.assert.ok(b.sockets[0].solid)
    h.assert.equal(await h.page.evaluate(() => window.__game.ws.state.resources.length), 1)
  })
  test('broken save data starts a new profile', async h => {
    await h.load(); await h.page.evaluate(() => localStorage.setItem('tf-lost-infrastructure.save', '{"v":99')); await h.load()
    h.assert.equal(await h.page.getByRole('button', { name: 'Begin' }).count(), 1)
  })
  test('pause stops the world; menu works by keyboard', async h => {
    await h.load(); await h.play(); await h.press('Escape', 200)
    h.assert.deepEqual((await h.state()).menu, ['pause'])
    const x = (await h.state()).player.x
    await h.hold('KeyD', 500); h.assert.equal((await h.state()).player.x, x)
    await h.page.waitForTimeout(80); await h.shot('pause')
    await h.press('Escape', 200); h.assert.equal((await h.state()).menu.length, 0)
    await h.hold('KeyD', 500); h.assert.ok((await h.state()).player.x > x + 60)
  })
  test('settings apply at once and survive a reload', async h => {
    await h.load(); await h.play(); await h.press('Escape', 200); await h.page.getByRole('button', { name: 'Settings' }).click()
    await h.page.locator('[data-k=highContrast]').check(); await h.page.locator('[data-k=assistJump]').check(); await h.page.locator('[data-k=reducedMotion]').check()
    await h.page.locator('[data-k=textSize]').fill('1.25'); await h.step(100); await h.page.waitForTimeout(80); await h.shot('settings')
    h.assert.ok(await h.page.evaluate(() => window.__game.game.world.player.assist && document.documentElement.classList.contains('contrast') && document.documentElement.classList.contains('still')))
    await h.load()
    h.assert.deepEqual(await h.page.evaluate(() => { const s = window.__game.game.settings; return [s.highContrast, s.assistJump, s.reducedMotion, s.textSize] }), [true, true, true, 1.25])
  })
  test('journal, bag, hint, dialogue and chapter exit', async h => {
    await h.load(); await h.play('sandbox', { talk: false })
    h.assert.equal((await h.state()).dialogue.who, 'nib'); await h.shot('dialogue'); await h.skipTalk(); h.assert.equal((await h.state()).dialogue, null)
    await h.press('KeyH', 200); h.assert.match((await h.state()).bark, /ghost stops before/)
    for (const [k, id] of [['KeyJ', 'journal'], ['KeyI', 'bag']]) { await h.press(k, 150); h.assert.deepEqual((await h.state()).menu, [id]); await h.press(k, 150); h.assert.equal((await h.state()).menu.length, 0) }
    await h.teleport(53.6, 20); await h.press('KeyE', 300); h.assert.deepEqual((await h.state()).inventory, ['lamp'])
    await h.teleport(124.4, 12); await h.step(1500); h.assert.deepEqual((await h.state()).menu, ['report'])
  })
  test('new game opens with a cinematic that can be skipped', async h => {
    await h.load(); await h.page.evaluate(() => window.__game.game.playCinematic('opening')); await h.step(3000)
    h.assert.equal((await h.state()).scene, 'cinematic'); await h.shot('cinematic'); await h.press('Escape', 200); h.assert.notEqual((await h.state()).scene, 'cinematic')
  })
  test('touch: on-screen buttons move and jump', { context: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } }, async h => {
    await h.load(); await h.play()
    const b = await h.page.getByRole('button', { name: 'Right', exact: true }).boundingBox()
    const x = (await h.state()).player.x
    const c = await h.page.context().newCDPSession(h.page)
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await h.step(500); await h.shot('touch')
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await h.step(100)
    h.assert.ok((await h.state()).player.x > x + 60)
  })
}
