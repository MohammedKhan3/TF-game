// Full-game review 2, N1: high contrast must not wash out anything that carries text, a number or a clue.
import { hands } from './journey.mjs'

// [level, player tile, what, world rectangle x, y, w, h]
const CLUES = [
  ['ch07', [15, 28], 'the corridor plan', 292, 814, 88, 64],
  ['ch07', [20, 28], 'the counter on the step', 455, 870, 30, 26],
  ['ch02', [10, 78], 'the release numbers cut into the mast', 218, 2355, 50, 100],
  ['ch06', [6, 8], 'the sign HEAD', 34, 212, 48, 20],
]

export default test => {
  test('high contrast leaves signs, numbers and clues as sharp as before', { limit: 120_000 }, async t => {
    const k = hands(t)
    await t.load()
    for (const [level, [tx, ty], what, x, y, w, h] of CLUES) {
      await t.page.evaluate(l => window.__game.start(l, { fresh: true }), level)
      await t.step(800); await k.settle()
      await t.teleport(tx, ty); await t.step(1500); await k.settle()
      // Spread of brightness inside the rectangle: what is left of the difference between ink and paper.
      const spread = async on => {
        await t.page.evaluate(v => { const g = window.__game.game; g.settings.highContrast = v; g.applySettings() }, on)
        await t.step(900)
        await t.shot(`contrast-${level}-${on ? 'on' : 'off'}`)
        return t.page.evaluate(([X, Y, W, H]) => {
          const g = window.__game.game; const cam = g.world.camera; const view = cam.view; const c = document.getElementById('view')
          const s = c.width / view.w
          const px = Math.round((X - view.x) * s); const py = Math.round((Y - view.y) * s)
          if (px < 0 || py < 0 || px + W * s > c.width || py + H * s > c.height) return null
          const copy = document.createElement('canvas'); copy.width = Math.round(W * s); copy.height = Math.round(H * s)
          const q = copy.getContext('2d', { willReadFrequently: true })
          q.drawImage(c, px, py, copy.width, copy.height, 0, 0, copy.width, copy.height)
          const d = q.getImageData(0, 0, copy.width, copy.height).data
          const lum = []
          for (let i = 0; i < d.length; i += 4) lum.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])
          const mean = lum.reduce((a, b) => a + b, 0) / lum.length
          return Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length)
        }, [x, y, w, h])
      }
      const off = await spread(false)
      const on = await spread(true)
      t.assert.ok(off !== null && on !== null, `${what} is on screen`)
      t.assert.ok(off > 8, `${what} can be told apart without high contrast (${off.toFixed(1)})`)
      t.assert.ok(on >= off * 0.85, `${level}: ${what}: ${off.toFixed(1)} without high contrast, ${on.toFixed(1)} with it`)
    }
  })
}
