// The optional tip link: there on the title screen, reachable with the keyboard, opens in a new tab.
const URL = 'https://buy.stripe.com/9B6aEZ9XF601dmTcB7co001'

export default test => {
  test('the tip link is on the title screen and opens from the keyboard', async t => {
    await t.load(); await t.step(1200)
    const link = t.page.getByRole('link', { name: 'Buy me a coffee' })
    t.assert.equal(await link.getAttribute('href'), URL)
    // Never reach Stripe from a test.
    const asked = []
    await t.page.context().route('https://buy.stripe.com/**', r => { asked.push(r.request().url()); return r.fulfill({ body: 'stub', contentType: 'text/html' }) })
    for (let i = 0; i < 8 && !(await link.evaluate(e => e === document.activeElement)); i++) await t.page.keyboard.press('ArrowDown')
    const [tab] = await Promise.all([t.page.context().waitForEvent('page'), t.page.keyboard.press('Enter')])
    await tab.waitForLoadState()
    t.assert.deepEqual(asked, [URL])
    t.assert.equal((await t.state()).scene, 'title')
    await tab.close()
  })
}
