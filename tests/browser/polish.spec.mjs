// Round 3: the slate's little shell, ledges, interrupted remarks, labels that keep out of each other's way, buttons that step back.
import { hands } from './journey.mjs'

/** A chapter as it stands after some of its puzzles, solved the way the config solves them; the story of it is taken as told. */
export async function after(t, id, solved, { at, ws, view } = {}) {
  await t.load()
  await t.page.evaluate(async ([id, solved, at, ws]) => {
    const { chapters } = await import('/src/content/configs/index.js')
    window.__game.start(id, { fresh: true })
    const g = window.__game.game
    if (g.cinematic) g.skipCinematic()
    for (const n of solved) {
      const p = chapters[id].puzzles.find(q => q.id === n)
      p.begin?.(g.session)
      for (const [f, x] of Object.entries(p.solutions[0].files ?? {})) g.session.ws[p.ws].setFile(f, x)
      for (const c of p.solutions[0].run) g.session.ws[p.ws].run(c)
      g.director.begun.add(n); g.director.solved.add(n); g.world.flags[`solved:${n}`] = true
    }
    g.world.settle()
    for (const n of (Array.isArray(g.level.slate?.needs) ? g.level.slate.needs : [g.level.slate?.needs]).filter(Boolean)) g.world.flags[n] = true
    if (ws) g.useWorkspace(ws)
    if (at) window.__game.teleport(at[0] * 32, at[1] * 32)
  }, [id, solved, at, ws])
  void view
  const k = hands(t)
  await t.step(600); await k.settle().catch(() => {})
  return k
}
const hit = (a, b) => a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1
/** Every label on screen, checked against every other thing that is written there. */
async function clear(t, name, { min = 1 } = {}) {
  const r = await t.page.evaluate(() => { const g = window.__game.game; const c = g.world.camera; return { labels: g.world.labels.placed.map(p => ({ id: p.id, text: p.l.rows[0], x: p.dx, y: p.dy, w: p.w, h: p.h })), taken: g.ui.taken(), w: c.w, free: c.h * (1 - c.cover) } })
  t.assert.ok(r.labels.length >= min, `${name}: ${r.labels.length} labels`)
  r.labels.forEach((a, i) => {
    t.assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= r.w && a.y + a.h <= r.free + 1, `${name}: ${a.text} is off the free part of the screen ${JSON.stringify([a, r.w, r.free])}`)
    for (const b of r.labels.slice(i + 1)) t.assert.ok(!hit(a, b), `${name}: ${a.text} on ${b.text}`)
    for (const b of r.taken) t.assert.ok(!hit(a, b), `${name}: ${a.text} under ${JSON.stringify(b)}`)
  })
  return r
}
const REMARK = [{ who: 'nib', text: "It works. It just hasn't got much throw. Same note as the one below, and that is a good while to be reading." }]
/** Plans a page with the slate open and a long remark on its upper edge. */
async function planned(t, name, files, line = 'terraform plan') {
  await t.page.evaluate(([f, line, remark]) => { const g = window.__game.game; g.openSlate(); for (const [n, x] of Object.entries(f)) g.ws.setFile(n, x); g.exec('terraform init'); g.exec(line); g.director.barks = []; g.director.bark = null; g.director.speak(remark, { keep: true }) }, [files, line, REMARK])
  await t.step(1800)
  t.assert.ok((await t.state()).bark, 'the remark is up')
  await t.shot(`labels-${name}`)
}
const page = (t, id, puzzle, n = 0) => t.page.evaluate(async ([id, p, n]) => (await import('/src/content/configs/index.js')).chapters[id].puzzles.find(q => q.id === p).solutions[n].files, [id, puzzle, n])

const SIZES = [['wide', {}], ['landscape phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }], ['portrait phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]

export default test => {
  for (const [size, context] of SIZES) {
    const n = size.split(' ')[0]
    test(`labels keep clear of each other, of talk and of the quest: ${size}`, { context, limit: 200_000 }, async t => {
      await after(t, 'ch02', ['maker'], { at: [12, 66] }); await planned(t, `ch02-first-${n}`, { 'main.tf': (await page(t, 'ch02', 'canopy'))['main.tf'] }); await clear(t, 'ch02 first')
      await after(t, 'ch02', ['maker'], { at: [12, 66] })
      await t.page.evaluate(f => { const g = window.__game.game; g.ws.setFile('main.tf', f.replace('"high"', '"low"')); g.ws.run('terraform apply -auto-approve'); g.world.settle() }, (await page(t, 'ch02', 'canopy', 1))['main.tf'])
      await planned(t, `ch02-both-${n}`, await page(t, 'ch02', 'canopy', 1)); await clear(t, 'ch02 both')
      await after(t, 'ch04', ['row'], { at: [87, 26], ws: 'hall' }); await planned(t, `ch04-hall-${n}`, await page(t, 'ch04', 'names')); await clear(t, 'ch04 hall', { min: 4 })
      await after(t, 'ch04', ['row', 'names'], { at: [100, 11], ws: 'hall' }); await planned(t, `ch04-order-${n}`, await page(t, 'ch04', 'order')); await clear(t, 'ch04 order', { min: 2 })
      await after(t, 'ch04', [], { at: [14, 20], ws: 'line' }); await planned(t, `ch04-line-${n}`, await page(t, 'ch04', 'row')); await clear(t, 'ch04 line', { min: 5 })
      await after(t, 'ch06', ['drain', 'cage'], { at: [40.5, 46], ws: 'works' }); await planned(t, `ch06-four-${n}`, {}, 'terraform plan -destroy'); await clear(t, 'ch06 works', { min: 4 })
    })
  }

  test('a line of several commands runs as a shell would, whatever they are', { limit: 120_000 }, async t => {
    const { page, state, output, type, assert } = t
    const k = await after(t, 'ch04', ['row'], { at: [87, 26], ws: 'line' })
    await k.openSlate(); await k.swap()
    const run = async line => { await type('clear'); await type(line); await t.step(300); return output() }
    let o = await run('cat main.tf && terraform plan')
    assert.match(o, /for_each[\s\S]*No changes/)
    o = await run('ls; terraform validate')
    assert.match(o, /main\.tf[\s\S]*configuration is valid/)
    o = await run('cat nothing.tf && terraform plan')
    assert.match(o, /nothing\.tf: No such file/); assert.doesNotMatch(o, /No changes/)
    o = await run('cat nothing.tf || ls ; help')
    assert.match(o, /No such file[\s\S]*main\.tf[\s\S]*see what would change/)
    o = await run('cd hall && terraform init && ls')
    assert.equal((await state()).activeWs, 'hall'); assert.match(o, /successfully initialized[\s\S]*main\.tf/)
    o = await run('terraform validate && ls')
    assert.match(o, /Invalid for_each/); assert.doesNotMatch(o, /main\.tf {2}/, '&& stops at a failure')
    o = await run('ls | terraform plan'); assert.match(o, /pipe \(\|\) is not available/)
    // A question in the middle: what follows waits for the answer, and is dropped by a no or by Ctrl-C.
    await run('cd line && terraform apply -replace \'reach_lamp.line["1"]\' && ls')
    assert.equal((await state()).slate.awaiting, 'approve'); assert.doesNotMatch(await output(), /main\.tf {2}/)
    await type('yes'); await t.step(800); assert.match(await output(), /1 added, 0 changed, 1 destroyed[\s\S]*main\.tf/)
    await run('ls && terraform destroy && cat main.tf'); await type('no'); assert.match(await output(), /cancelled/); assert.doesNotMatch(await output(), /for_each/)
    await run('ls && terraform destroy ; cat main.tf'); await page.keyboard.press('Control+c'); await t.step(300); assert.equal((await state()).slate.awaiting, null); assert.doesNotMatch(await output(), /for_each/)
    assert.equal((await state()).sockets.filter(s => s.real).length, 7)
  })

  test('a remark that talk cuts short goes on where it was', async t => {
    await t.load(); await t.play()
    await t.page.evaluate(() => { const d = window.__game.game.director; d.barks = []; d.bark = null; d.speak([{ who: 'nib', text: 'This is a remark of a certain length that somebody has to read to its very end, please.' }], { keep: true }) })
    await t.step(1500)
    await t.page.evaluate(() => { const g = window.__game.game; window.__n = g.ui.logLines.length; g.ui.dialogue.play([{ who: 'nib', text: 'Hm.' }], () => {}) }); await t.step(500); await t.skipTalk()
    const r = await t.page.evaluate(() => { const g = window.__game.game; return { t: g.director.bark?.t, dur: g.director.bark?.dur, log: g.ui.logLines.slice(window.__n).map(l => l.text) } })
    t.assert.ok(r.t > 1.4 && r.dur - 1.4 < 5, JSON.stringify(r)); t.assert.deepEqual(r.log, ['Hm.'], 'said once')
  })

  test('nobody who walks off a ledge is pulled back onto it; a short jump still catches it', async t => {
    const k = await after(t, 'ch01', ['gorge', 'lamp'], { at: [77.5, 23] })
    const { page, state, assert } = t
    const ends = await page.evaluate(() => { const m = window.__game.game.world.moss.filter(q => q.on && q.y === 23 * 32).map(q => q.x / 32); return [Math.min(...m), Math.max(...m) + 1] })
    for (const [key, x] of [['ArrowLeft', ends[0] + 0.3], ['ArrowRight', ends[1] - 0.3]]) {
      await t.teleport(x, 23); await k.settle(); assert.equal((await state()).player.y, 23 * 32, 'on the moss')
      let grabs = await page.evaluate(() => { const w = window.__game.game.world; window.__grab = 0; const s = w.sound.bind(w); w.sound = (n, o) => { if (n === 'interact') window.__grab++; return s(n, o) }; return 0 })
      for (let i = 0; i < 40 && (await state()).player.y === 23 * 32; i++) { await page.keyboard.down(key); await t.step(30); await page.keyboard.up(key); await t.step(60) }
      await t.step(900); grabs = await page.evaluate(() => window.__grab)
      assert.equal(grabs, 0, key); assert.ok((await state()).player.y > 24 * 32, `${key}: down, at ${(await state()).player.y / 32}`)
    }
  })

  test('the buttons step back when nobody wants them, and come back for a pointer, for Tab and for a finger', async t => {
    const { page, assert } = t
    await t.load(); await t.play(); await page.mouse.move(600, 400); await t.step(300)
    const see = id => page.evaluate(i => Number(getComputedStyle(document.getElementById(i)).opacity), id)
    const settle = async () => { await t.step(200); await page.waitForTimeout(700) }
    await settle(); assert.equal(await see('hud-bag'), 1)
    await t.step(9000); await settle(); assert.equal(await see('hud-bag'), 0)
    await page.evaluate(() => { window.__game.game.director.hints.quiet += 95 }); await t.until(s => s.hintReady); await settle()
    assert.equal(await see('hud-hint'), 1, 'an offer is seen'); assert.equal(await see('hud-bag'), 0)
    await page.mouse.move(500, 300); await settle(); assert.equal(await see('hud-bag'), 1)
    await t.step(9000); await settle(); await page.locator('#hud-journal').focus(); await settle(); assert.equal(await see('hud-journal'), 1)
    await t.step(9000); await settle(); assert.equal(await see('hud-journal'), 1, 'as long as it has the focus')
    await page.keyboard.press('Enter'); await t.step(300); assert.deepEqual((await t.state()).menu, ['journal'])
  })
}
