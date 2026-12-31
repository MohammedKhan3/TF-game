import { FAULTS, loadLevels } from './content/chapters/index.js'
import { Game } from './game.js'

const boot = async () => {
  await loadLevels()
  const game = new Game(document.getElementById('view'), document.getElementById('ui'))
  // Hooks for browser tests. See ARCHITECTURE.md.
  window.__game = {
    game,
    faults: FAULTS, // chapters that could not be loaded, with the reason
    state: () => game.state(),
    get ws() { return game.ws },
    teleport(x, y) { game.world.player.place(x, y); game.world.nib.place(x - 40, y - 60); game.world.camera.snap(game.world.player) },
    /** Runs game time without waiting for it; draws once at the end. */
    step(ms) { for (let t = ms / 1000; t > 1e-6; t -= 1 / 60) game.update(Math.min(t, 1 / 60)); game.tick(0) },
    /** Opens a chapter in the GAME_DESIGN.md 6.2 format. */
    addLevel: (def, layout) => game.addLevel(def, layout),
    manual(on) { game.manual = on; game.stamp = performance.now() },
    start(id, o = { fresh: true }) { while (game.ui.stack.length) game.ui.pop(); game.startLevel(id, o) },
  }
  document.documentElement.dataset.ready = 'true'
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot()
