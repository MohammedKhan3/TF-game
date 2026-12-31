// Chapters 2 to 6 with fingers only, on a phone held either way: the opening, a walk, and one plan on the slate.
const PLACE = { ch02: [16.3, 78], ch03: [11.5, 24], ch04: [13.6, 20], ch05: [21.5, 42], ch06: [12.5, 44] }
export default test => {
  for (const [name, width, height] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
    test(`fingers only, ${name}`, { context: { viewport: { width, height }, hasTouch: true, isMobile: true }, limit: 300_000, sharp: true }, async t => {
      const { page, state, step, until, assert, shot } = t
      const cdp = await page.context().newCDPSession(page)
      const press = async (label, ms) => { const b = await page.getByRole('button', { name: label, exact: true }).boundingBox(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await step(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await step(60) }
      const talk = async () => { for (let i = 0; i < 300; i++) { const s = await state(); if (s.scene === 'cinematic') await page.locator('.skip').tap(); else if (s.menu.includes('reader')) await page.locator('.reader .btn').tap(); else if (s.dialogue) await page.locator('.dlg').tap(); else if (!s.held) return; await step(150) } throw new Error('the talk never ends') }
      /** Everything a finger is meant for is on the screen, large enough, and not under something else. */
      const reach = (sel, what) => page.evaluate(([sel, W, H]) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && e.checkVisibility()).flatMap(e => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const why = r.width < 38 || r.height < 38 ? 'small' : r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1 ? 'off the screen' : top && !e.contains(top) && !top.contains(e) ? `under ${top.className}` : null; return why ? [`${e.textContent || e.getAttribute('aria-label')}: ${why} ${[r.left, r.top, r.width, r.height].map(Math.round)}`] : [] }), [sel, width, height]).then(l => assert.deepEqual(l, [], what))
      await t.load()
      for (const id of Object.keys(PLACE)) {
        await page.evaluate(i => window.__game.start(i, { fresh: true }), id)
        await step(1800)
        const s0 = await state(); assert.ok(!s0.quest === !await page.locator('.quest').innerText(), `${id}: the quest of the chapter before is gone`)
        if (s0.dialogue) { await shot(`touch-${id}-${name}-talk`); const cut = await page.evaluate(() => { const e = document.querySelector('.dlg'); const r = e.getBoundingClientRect(); return e.scrollHeight > e.clientHeight + 2 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight }); assert.ok(!cut, `${id}: talk fits`) }
        await talk()
        await until(s => !s.dialogue && !s.held && s.fade === 0, { why: `${id}: the first step` })
        await reach('.touch .tc, .hud-btn', `${id}: buttons`)
        const x = (await state()).player.x; await press('Right', 500); await talk()
        assert.ok(Math.abs((await state()).player.x - x) > 6, `${id}: a thumb walks`)
        await shot(`touch-${id}-${name}-walk`)
        await talk(); await until(q => q.player.grounded, { why: 'the ground' })
        const jumps = () => page.evaluate(() => window.__game.game.world.jumps); const n = await jumps(); await press('Jump', 300); assert.ok(await jumps() > n, `${id}: jumps`)
        // At a dock.
        await page.evaluate(() => { const w = window.__game.game.world; for (const f of ['coat', 'slate']) w.setFlag(f) })
        await t.teleport(...PLACE[id]); await step(500); await talk()
        await page.locator('#hud-slate').tap(); await step(700); assert.ok((await state()).slate.open, `${id}: the slate`)
        await reach('.slate button, .slate summary, .slate input', `${id}: slate, page`); await shot(`touch-${id}-${name}-page`)
        await page.locator('.swap').getByText('Terminal').tap(); await step(200)
        await reach('.slate button, .slate summary, .slate input', `${id}: slate, terminal`)
        for (const chip of ['init', 'plan']) { const c = page.locator('.chips .chip', { hasText: new RegExp(`^${chip}$`) }); if (await c.count()) { await c.tap(); await until(s => !s.slate.busy); await step(600) } }
        const s = await state(); if (s.slate.awaiting === 'variable') { await page.locator('.term-in').tap(); await page.keyboard.type('6'); await page.keyboard.press('Enter'); await step(600) }
        assert.match(await t.output(), /Plan: |No changes|Error: /, `${id}: a plan was asked for`)
        await step(700); await shot(`touch-${id}-${name}-plan`)
        await reach('.slate button, .slate summary, .slate input', `${id}: after a plan`)
        await page.locator('.slate .shut').tap(); await step(400); assert.ok(!(await state()).slate.open); await talk()
      }
    })
  }
}
