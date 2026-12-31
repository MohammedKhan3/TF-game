// Movement with real key events in the sandbox level.
export default test => {
  test('runs, stops and turns', async h => {
    await h.load({ manual: true }); await h.play()
    const a = (await h.state()).player
    await h.hold('ArrowRight', 1000)
    const b = (await h.state()).player
    h.assert.ok(b.x - a.x > 170 && b.x - a.x < 225, `ran ${b.x - a.x} px in a second`)
    await h.step(300)
    h.assert.equal((await h.state()).player.vx, 0)
    await h.hold('KeyA', 300)
    h.assert.equal((await h.state()).player.face, -1)
  })
  test('jump height follows the key: tap, hold, apex near 3.3 tiles', async h => {
    await h.load({ manual: true }); await h.play(); await h.teleport(22, 20)
    const apex = async ms => { const y = (await h.state()).player.y; let top = y; await h.page.keyboard.down('Space'); for (let t = 0; t < 900; t += 17) { if (t >= ms) await h.page.keyboard.up('Space'); await h.step(17); top = Math.min(top, (await h.state()).player.y) } h.assert.ok((await h.state()).player.grounded); return (y - top) / 32 }
    const full = await apex(600)
    const tap = await apex(40)
    h.assert.ok(full > 3 && full < 3.6, `full jump ${full} tiles`)
    h.assert.ok(tap < full * 0.6, `tap ${tap} tiles`)
  })
  test('climbs a ladder and steps off at the top', async h => {
    await h.load({ manual: true }); await h.play(); await h.teleport(62.5, 20)
    await h.page.keyboard.down('ArrowUp'); await h.step(500)
    h.assert.equal((await h.state()).player.mode, 'climb')
    await h.step(2200); await h.page.keyboard.up('ArrowUp'); await h.step(200)
    h.assert.equal((await h.state()).player.y, 12 * 32, 'holds on at the top')
    await h.hold('ArrowRight', 500); await h.step(200)
    const { player } = await h.state()
    h.assert.equal(player.y, 12 * 32); h.assert.ok(player.grounded); h.assert.ok(player.x > 63 * 32)
  })
  test('crouches, and drops through a plank', async h => {
    await h.load({ manual: true }); await h.play(); await h.teleport(14.5, 16.5)
    await h.page.keyboard.down('ArrowDown'); await h.step(100)
    h.assert.ok((await h.state()).player.crouching)
    await h.hold('Space', 60); await h.page.keyboard.up('ArrowDown'); await h.step(900)
    h.assert.equal((await h.state()).player.y, 640)
  })
  test('a moving platform carries the player', async h => {
    await h.load({ manual: true }); await h.play()
    const at = () => h.page.evaluate(() => { const s = window.__game.game.world.byId.raft.solid; return [s.x, s.y] })
    const [x, y] = await at(); await h.teleport((x + 48) / 32, y / 32)
    await h.step(600)
    const off = async () => (await h.state()).player.x - (await at())[0]
    const before = await off(); const p0 = await at()
    let far = 0
    for (let i = 0; i < 20; i++) { await h.step(200); const p1 = await at(); far = Math.max(far, Math.hypot(p1[0] - p0[0], p1[1] - p0[1])); h.assert.ok(Math.abs(await off() - before) < 3, 'player stayed on it') }
    h.assert.ok(far > 90, `platform moved ${far} px`)
    h.assert.ok((await h.state()).player.grounded)
  })
  test('falling fades back to the last checkpoint', async h => {
    await h.load({ manual: true }); await h.play(); await h.teleport(24.4, 20); await h.step(300)
    h.assert.equal((await h.state()).checkpoint, 'start')
    await h.hold('ArrowRight', 2600)
    let dark = false
    const s = await h.until(q => { dark ||= q.fade > 0.5; return dark && q.stats.falls === 1 && q.fade === 0 }, { why: 'respawn' })
    h.assert.ok(Math.abs(s.player.x - 24.4 * 32) < 4, `back at ${s.player.x}`)
  })
  test('holding Q measures the gorge', async h => {
    await h.load({ manual: true }); await h.play(); await h.teleport(28.5, 20); await h.step(2500); await h.skipTalk()
    await h.hold('ArrowRight', 60)
    await h.page.keyboard.down('KeyQ'); await h.step(400)
    h.assert.equal((await h.state()).measure, 12)
    await h.shot('measure'); await h.page.keyboard.up('KeyQ')
  })
}
