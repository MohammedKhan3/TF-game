// The loader accepts chapters written to GAME_DESIGN.md 6.2, and the world built from a layout is the one that `collide` describes.
const load = (h, fn, arg) => h.page.evaluate(`import('/tests/browser/fixtures/design.js').then(m => (${fn})(m, ${JSON.stringify(arg ?? null)}))`)
export default test => {
  for (let n = 1; n <= 8; n++) test(`layout ch0${n} matches collide()`, async h => {
    await h.load()
    for (const done of [false, true]) { const r = await load(h, (m, a) => m.parity(...a), [`ch0${n}`, done]); h.assert.deepEqual({ missing: r.missing, extra: r.extra }, { missing: [], extra: [] }, done ? 'solved' : 'as found'); h.assert.ok(r.sockets > 0) }
    await h.shot(`layout-ch0${n}`)
  })
  test('chapter 1 in the design format: script, sail, slate, puzzle', async h => {
    await h.load(); await load(h, m => { window.__game.addLevel(m.ch01, m.layouts.ch01); window.__game.start('ch01') }); await h.step(1500)
    await h.teleport(33.5, 20); await h.hold('Space', 1500)
    h.assert.ok((await h.state()).player.y > 14 * 32, 'no sail without the coat')
    await h.teleport(17.5, 20); await h.press('KeyE', 200); h.assert.equal((await h.state()).dialogue.text, 'It fits. In a way.')
    await h.skipTalk(); h.assert.equal((await h.state()).questText, 'See what is outside.')
    await h.teleport(33.5, 20); await h.page.keyboard.down('Space'); await h.step(1500); h.assert.ok((await h.state()).player.y < 14 * 32, 'the coat lifts'); await h.page.keyboard.up('Space')
    await h.teleport(15.5, 20); await h.press('KeyE', 300); await h.skipTalk(); await h.step(300); h.assert.ok((await h.state()).slate.open, 'the post opens the slate after the talk')
    await h.page.keyboard.press('Control+Enter'); await h.type('terraform init'); await h.step(200); h.assert.equal((await h.state()).bark, 'Warm.', 'talk over an open slate never takes the keyboard'); await h.press('Escape', 300)
    await h.teleport(53, 20); await h.step(300); h.assert.ok((await h.state()).solved.includes('gorge'), 'reaching the far side counts'); h.assert.equal((await h.state()).questText, 'Cross.')
    await h.shot('design-ch01')
    await h.teleport(126, 12); await h.step(800); h.assert.equal((await h.state()).dialogue.text, 'None answers.')
  })
  test('unknown ids are refused at load time', async h => {
    await h.load()
    const e = await load(h, m => { const out = []; for (const bad of [{ bind: { nowhere: { entity: 'bridge' } } }, { spots: { ghost: {} } }, { finale: [['say', 'missing']] }, { puzzles: { nope: {} } }]) { try { window.__game.addLevel({ ...m.ch01, ...bad }, m.layouts.ch01); out.push('accepted') } catch (x) { out.push(x.message) } } return out })
    for (const [i, re] of [/unknown site/, /unknown spot/, /unknown dialogue/, /unknown puzzle/].entries()) h.assert.match(e[i], re)
  })
}
