// Slow machines, and very fast ones: a key counts from when it was pressed and for as long as it was held, whatever the frame rate.
import { after } from './polish.spec.mjs'

/**
 * Plays key presses in a frozen room of time: frames at `fps`, events with the stamps a browser would give them, no waiting.
 * plan: [[ms, 'keydown' | 'keyup', code]]. Returns where the feet went.
 */
const ride = (t, fps, plan, ms, at) => t.page.evaluate(([fps, plan, ms, at]) => {
  const { game } = window.__game
  const raf = window.requestAnimationFrame
  window.requestAnimationFrame = () => 0
  game.draw = () => {}
  const p = game.world.player
  p.place(at[0] * 32, at[1] * 32)
  const t0 = game.stamp + 50
  game.frame(t0); game.acc = 0
  for (let i = 1; i < fps / 3; i++) game.frame(t0 + i * 1000 / fps) // on the ground, at rest
  const from = game.stamp
  const jumps = game.world.jumps
  const x0 = p.cx
  let top = p.feet
  const left = [...plan]
  // The game is asked for every step, not every frame: what is compared is the path, not the pictures of it.
  const step = game.world.step
  game.world.step = function (...a) { step.apply(this, a); top = Math.min(top, p.feet) }
  for (let i = 1; i * 1000 / fps <= ms; i++) {
    const now = from + i * 1000 / fps
    while (left.length && from + left[0][0] <= now) { const [at, type, code] = left.shift(); const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true }); Object.defineProperty(e, 'timeStamp', { value: from + at }); window.dispatchEvent(e) }
    game.frame(now)
  }
  delete game.world.step; delete game.draw
  window.requestAnimationFrame = raf
  game.input.reset(); game.stamp = performance.now(); requestAnimationFrame(q => game.frame(q))
  return { reach: Math.abs(p.cx - x0) / 32, high: (at[1] * 32 - top) / 32, jumps: game.world.jumps - jumps, feet: p.feet / 32, grounded: p.grounded }
}, [fps, plan, ms, at])
const press = (code, from, to) => [[from, 'keydown', code], [to, 'keyup', code]]
const plan = (...l) => l.flat().sort((a, b) => a[0] - b[0])

export default test => {
  test('a jump reaches as far and as high at 10 frames a second as at 240', { rate: 1 }, async t => {
    await t.load(); await t.play()
    const { assert } = t
    for (const [name, keys] of Object.entries({
      'a running jump': plan(press('ArrowRight', 20, 900), press('Space', 220, 900)),
      'a jump on the spot, then steered': plan(press('Space', 35, 400), press('ArrowRight', 155, 585)),
      'a hop': plan(press('Space', 35, 95)),
      'a step': plan(press('ArrowRight', 41, 86)),
    })) {
      const want = await ride(t, 120, keys, 1800, [4, 20])
      assert.ok(want.grounded, name)
      for (const fps of [240, 144, 60, 30, 20, 15, 10]) {
        const got = await ride(t, fps, keys, 1800, [4, 20])
        assert.equal(got.jumps, want.jumps, `${name} at ${fps}`)
        assert.ok(Math.abs(got.reach - want.reach) < 0.12, `${name} at ${fps}: ${got.reach.toFixed(2)} tiles, not ${want.reach.toFixed(2)}`)
        assert.ok(Math.abs(got.high - want.high) < 0.12, `${name} at ${fps}: ${got.high.toFixed(2)} high, not ${want.high.toFixed(2)}`)
      }
      if (name === 'a step') assert.ok(want.reach > 0.05, 'a tap moves the feet')
    }
  })

  test('no jump is lost, at any frame rate', { rate: 1 }, async t => {
    await t.load(); await t.play()
    const keys = plan(...Array.from({ length: 12 }, (_, i) => press('Space', 13 + i * 803, 13 + i * 803 + 25)))
    for (const fps of [240, 165, 144, 60, 20, 15, 10]) t.assert.equal((await ride(t, fps, keys, 10_000, [4, 20])).jumps, 12, `at ${fps}`)
  })

  test('the way-tower can be climbed with real keys at 15 frames a second', { limit: 120_000, rate: 1, fps: 15 }, async t => {
    const k = await after(t, 'ch01', ['gorge', 'lamp'], { at: [75, 26] })
    const f = await t.page.evaluate(() => new Promise(done => { let n = 0; const t0 = performance.now(); const look = () => { n++; if (performance.now() - t0 > 2000) done(n / 2); else requestAnimationFrame(look) }; look() }))
    t.assert.ok(f < 17, `it is slow: ${f} frames a second`)
    await k.climb([[26, 76.9, 'ArrowRight', { up: 430 }], [23, 78.4, 'ArrowLeft', { up: 430 }], [20, 76.6, 'ArrowRight', { up: 430 }], [17, 78.4, 'ArrowLeft', { up: 430 }], [14, 75.4, 'ArrowRight', { run: 200, up: 600 }]], 12)
  })
}
