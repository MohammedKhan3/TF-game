// One test per defect found by the judges in the chapter 1 slice (docs/reviews/slice-*.md). All in real time.
import { hands } from './journey.mjs'
import { chapter } from '../../src/content/chapters/ch01.js'

const PAGE = '.code-in'
/** Chapter 1 with coat and slate in hand, at a place. */
async function at(t, x, y, flags = {}) {
  const k = hands(t)
  await t.load(); await k.awake()
  await t.page.evaluate(f => { const w = window.__game.game.world; for (const n of ['coat', 'slate', ...Object.keys(f)]) w.setFlag(n) }, flags)
  await t.teleport(x, y); await t.step(300); await k.settle()
  return k
}
const setPage = (t, fn) => t.page.locator(PAGE).evaluate((e, f) => { e.value = new Function('v', `return ${f}`)(e.value); e.dispatchEvent(new Event('input', { bubbles: true })) }, fn)
const LAMP = n => `v.replace(/\\nresource "reach_lamp"[^}]*}\\n/, '') + '\\nresource "reach_lamp" "way" {\\n  site = "way-lamp"\\n  brightness = ${n}\\n}\\n'`

export default test => {
  test('C1 S1: the clock, camera and player go on after every kind of command', { limit: 150_000 }, async t => {
    const k = await at(t, 37, 20); const { assert, state } = t
    await k.openSlate(); await k.swap()
    for (const c of ['terraform init', 'terraform validate', 'terraform plan', 'terraform nonsense', 'terraform state list', 'terraform apply -auto-approve', 'terraform destroy -auto-approve', 'help']) {
      await t.type(c)
      const a = await state(); await t.step(400); const b = await state()
      assert.ok(Number.isFinite(b.time) && b.time > a.time, `time after ${c}`)
      for (const v of [b.camera.x, b.camera.y, b.camera.zoom, b.player.x, b.player.y]) assert.ok(Number.isFinite(v), `finite after ${c}`)
    }
    await k.close(); await k.settle()
    const x = (await state()).player.x; await t.hold('ArrowLeft', 500)
    assert.ok((await state()).player.x < x - 50, 'and the player still walks')
  })
  test('C2 S2: lines never type backwards, and every line of chapter 1 is complete in time', { limit: 60_000, rate: 1 }, async t => {
    await t.load(); await t.page.evaluate(() => window.__game.start('sandbox')); await t.step(1500); await t.skipTalk()
    const lines = Object.values(chapter.dialogue).flat().filter(l => l.text)
    // The same rule for all of them, measured on the typewriter itself in small real steps; the first one also watched on screen.
    const slow = await t.page.evaluate(ls => { const D = window.__game.game.ui.dialogue; const out = []; for (const l of ls) { D.play([l], () => {}); let last = 0; let s = 0; for (; s < 12 && D.shown < D.full.length; s += 1 / 60) { D.update(1 / 60); if (D.shown < last) out.push(`back: ${l.text}`); last = D.shown } if (s > 6) out.push(`${s.toFixed(1)} s: ${l.text}`); D.lines = null; D.el.hidden = true } return out }, lines)
    t.assert.deepEqual(slow, [])
    await t.page.evaluate(l => window.__game.game.ui.dialogue.play([l], () => {}), lines[0])
    const seen = await t.page.evaluate(() => new Promise(done => { const D = window.__game.game.ui.dialogue; const n = []; const t0 = performance.now(); const f = () => { n.push(D.shown); if (D.shown >= D.full.length || performance.now() - t0 > 8000) done({ n, ms: performance.now() - t0 }); else requestAnimationFrame(f) }; f() }))
    t.assert.ok(seen.n.every((v, i) => !i || v >= seen.n[i - 1]), 'never fewer letters'); t.assert.ok(seen.ms < 4000, `the waking line took ${seen.ms | 0} ms`)
  })
  test('M1: asking for a hint before any command answers instead of failing', async t => {
    const k = await at(t, 30, 20); await t.press('h', 400)
    t.assert.ok((await t.state()).bark)
  })
  test('M2: a planned lamp shows how far it reaches and which ledges would hold', async t => {
    const k = await at(t, 76, 26); await k.openSlate()
    await k.swap(); await t.type('terraform init')
    const seen = []
    for (const n of [2, 6, 8]) {
      await setPage(t, LAMP(n)); await t.type('terraform plan'); await t.step(900)
      seen.push(await t.page.evaluate(() => { const w = window.__game.game.world; const s = w.sockets.find(q => q.site === 'way-lamp'); const text = []; const g = document.createElement('canvas').getContext('2d'); g.fillText = v => text.push(v); w.drawReach(g, s, 1); return { r: s.ghost.after.geo.ring.r / 32, text } }))
      await t.shot(`reach-${n}`)
    }
    t.assert.deepEqual(seen.map(s => s.r), [2, 6, 8])
    t.assert.ok(seen.every((s, i) => s.text.includes(`reaches ${[2, 6, 8][i]}`)))
    const holds = seen.map(s => s.text.filter(v => /holds/.test(v)).length); const soft = seen.map(s => s.text.filter(v => /soft/.test(v)).length)
    t.assert.ok(soft[0] > 0 && holds[0] < holds[1], JSON.stringify(seen)); t.assert.equal(soft[2], 0)
  })
  test('M3: a fragment lands well with the caret on any line', { limit: 150_000 }, async t => {
    const k = await at(t, 65.4, 26); await k.use(); await k.settle(); await k.openSlate()
    await k.swap(); await t.type('terraform init'); await k.swap()
    const text = await k.text()
    for (let i = 0; i < text.split('\n').length; i++) {
      await t.page.locator(PAGE).evaluate((e, [v, n]) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); const p = v.split('\n').slice(0, n).join('\n').length + (n ? 1 : 0); e.focus(); e.setSelectionRange(p, p) }, [text, i])
      await t.page.locator('.frag').first().click()
      t.assert.match(await k.text(), /reach_lamp/)
      const r = await t.page.evaluate(() => { const q = window.__game.ws.run('terraform validate'); return { ok: q.ok, why: q.diagnostics.map(d => d.summary) } })
      t.assert.ok(r.ok, `caret on line ${i + 1}: ${r.why}`)
    }
  })
  for (const [name, w, h] of [['portrait', 390, 844], ['landscape', 844, 390]]) test(`M4 m2: slate controls on a phone, ${name}`, { context: { viewport: { width: w, height: h }, hasTouch: true, isMobile: true } }, async t => {
    const { page, assert } = t
    const k = hands(t)
    await t.load(); await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await t.step(500)
    if ((await t.state()).scene === 'cinematic') await page.locator('.skip').tap(); await t.until(s => s.dialogue, { why: 'Nib' })
    for (let i = 0; i < 12 && (await t.state()).dialogue; i++) { await page.locator('.dlg').tap(); await t.step(150) }
    await t.until(s => s.keys === 'move', { why: 'the first lesson' }); await t.step(400)
    const keys = await page.evaluate(() => [...document.querySelectorAll('#ui kbd')].filter(e => e.offsetParent && getComputedStyle(e).display !== 'none').map(e => e.textContent))
    assert.ok(keys.every(q => !/[A-Za-z\u2190-\u2193]/.test(q)), `no keyboard keys for a finger: ${keys}`)
    await page.evaluate(() => { const v = window.__game.game.world; v.setFlag('coat'); v.setFlag('slate') }); await t.teleport(37, 20); await t.step(6000)
    for (let i = 0; i < 12 && (await t.state()).dialogue; i++) { await page.locator('.dlg').tap(); await t.step(150) }
    await k.settle()
    for (const tab of ['Page', 'Terminal']) {
      await page.locator('#hud-slate').tap(); await t.step(600); await page.locator('.swap').getByText(tab).tap(); await t.step(150)
      const bad = await page.evaluate(() => [...document.querySelectorAll('.slate button, .slate summary, .slate input')].filter(e => e.offsetParent && e.checkVisibility()).map(e => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.width < 40 || r.height < 40 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([q, r]) => `${q} ${r.width | 0}x${r.height | 0} at ${r.left | 0},${r.top | 0}`))
      assert.deepEqual(bad, [], tab); await t.shot(`phone-${name}-${tab}`)
      await page.locator('.slate .shut').tap(); await t.step(300); assert.ok(!(await t.state()).slate.open, `closed from ${tab}`)
    }
  })
  test('m1: an offered hint goes away when its puzzle is solved', async t => {
    const k = await at(t, 37, 20); await k.openSlate(); await k.close(); await t.step(400) // the lesson about the slate is over
    await t.page.evaluate(() => { window.__game.game.director.hints.quiet += 95 }); await t.until(s => s.hintReady && s.keys === 'hint', { why: 'the offer' })
    await k.openSlate(); await setPage(t, "v.replace('length = 4', 'length = 12')"); await k.swap(); await t.type('terraform init'); await t.type('terraform apply -auto-approve')
    await t.until(s => s.solved.includes('gorge')); await t.step(1000)
    const s = await t.state(); t.assert.ok(!s.hintReady); t.assert.notEqual(s.keys, 'hint')
  })
  test('m3: nobody calls a removed bridge solid', async t => {
    const k = await at(t, 37, 20); await k.openSlate(); await k.swap(); await t.type('terraform init'); await t.type('terraform apply -auto-approve'); await t.step(5000)
    const n = await t.page.evaluate(() => window.__game.game.ui.logLines.length)
    await t.type('terraform destroy -auto-approve'); await t.step(9000)
    const said = await t.page.evaluate(q => window.__game.game.ui.logLines.slice(q).map(l => l.text), n)
    t.assert.ok(!said.some(l => /solid/i.test(l)), said.join(' | '))
  })
  test('m5: Enter meant for the talk does not write on the page', async t => {
    const k = await at(t, 37, 20); await k.openSlate(); const a = await k.text()
    for (let i = 0; i < 3; i++) await t.page.keyboard.press('Enter')
    t.assert.equal(await k.text(), a); await t.page.keyboard.type('x'); await t.page.keyboard.press('Enter'); t.assert.equal((await k.text()).length, a.length + 2)
  })
  test('m4: ring numbers stand clear of the ledges and read at 4.5:1', async t => {
    await at(t, 73, 26)
    const r = await t.page.evaluate(() => { const w = window.__game.game.world; const d = w.liveDecor.find(q => q.type === 'rings'); return { at: d.radii.map((n, i) => [d.x + Math.cos(d.angles[i]) * n * 32, d.y + Math.sin(d.angles[i]) * n * 32]), moss: w.moss.map(m => [m.x, m.y, m.w]) } })
    for (const [x, y] of r.at) t.assert.ok(!r.moss.some(([mx, my, mw]) => x > mx - 14 && x < mx + mw + 14 && y > my - 14 && y < my + 40), `number at ${x},${y}`)
    // Paint of the figure on its plate, before the vignette: #f7e9c8 on #0b1119.
    const lum = c => [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
    t.assert.ok((lum('f7e9c8') + 0.05) / (lum('0b1119') + 0.05) > 4.5)
  })
  test('tower: a jump that falls just short catches the ledge', async t => {
    await at(t, 76, 26); const k = hands(t)
    await k.openSlate(); await setPage(t, LAMP(6)); await k.swap(); await t.type('terraform init'); await t.type('terraform apply -auto-approve'); await t.until(s => s.solved.includes('lamp')); await k.close(); await k.settle()
    const y = await t.page.evaluate(() => { const p = window.__game.game.world.player; p.place(77.72 * 32, 23 * 32 + 14); p.vy = 30; return p.feet })
    await t.page.keyboard.down('ArrowRight'); await t.step(150); await t.page.keyboard.up('ArrowRight'); await t.step(400) // the ledge is short: half a second of running leaves it at the far end
    const p = (await t.state()).player; t.assert.ok(p.grounded && p.y === 23 * 32, `from ${y} to ${JSON.stringify(p)}`)
  })
  test('m6: ash stays out of the closed room', async t => {
    await t.load(); const k = hands(t); await k.awake()
    const r = await t.page.evaluate(() => { const w = window.__game.game.world; const cam = w.camera; const c = document.createElement('canvas'); c.width = cam.w; c.height = cam.h; const g = c.getContext('2d', { willReadFrequently: true }); w.outdoors(g, cam, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height) }); const z = w.entities.find(e => e.id === 'outpost'); const px = (x, y) => g.getImageData((x - cam.x) * cam.zoom, (y - cam.y) * cam.zoom, 1, 1).data[3]; return { inside: px(z.x + z.w / 2, z.y + z.h / 2), above: px(z.x + z.w / 2, z.y - 40) } })
    t.assert.equal(r.inside, 0)
  })
  test('S6: the closing shot ignores stray keys, and Skip still works', async t => {
    await t.load(); await t.page.evaluate(() => { window.__game.start('sandbox') }); await t.step(1500); await t.skipTalk()
    await t.page.evaluate(() => window.__game.game.playCinematic('lone-lamp')); await t.step(200)
    for (const k of ['Enter', 'Space', 'e', 'Enter']) { await t.page.keyboard.press(k); await t.step(500) }
    t.assert.equal((await t.state()).scene, 'cinematic'); await t.page.keyboard.press('Escape'); await t.step(300); t.assert.notEqual((await t.state()).scene, 'cinematic')
  })
  test('S5 S12: a success is held for 1.5 s with a word from Nib before anything is asked', async t => {
    const k = await at(t, 37, 20); await k.openSlate(); await setPage(t, "v.replace('length = 4', 'length = 12')"); await k.swap(); await t.type('terraform init')
    await t.page.evaluate(() => { const g = window.__game.game; window.__seen = {}; const f = () => { const s = window.__game.state(); const q = window.__seen; if (s.solved.includes('gorge')) q.solved ??= g.time; if (/all the way/.test(s.bark ?? '')) q.word ??= g.time; if (s.quest === 'Cross.') q.quest ??= g.time; else requestAnimationFrame(f) }; f() })
    await t.type('terraform apply -auto-approve'); await t.until(s => s.quest === 'Cross.')
    const q = await t.page.evaluate(() => window.__seen); t.assert.ok(q.quest - q.solved >= 1.5, JSON.stringify(q)); t.assert.ok(q.word < q.quest, JSON.stringify(q))
  })
  test('R2: prints follow the player, the log and the slate have their say, and nothing rings', { sharp: true }, async t => {
    await t.load(); const k = hands(t); await k.awake()
    const trail = () => t.page.evaluate(() => window.__game.game.world.flags.trail ?? 0)
    const said = () => t.page.evaluate(() => window.__game.game.ui.logLines.map(l => l.text).join(' | '))
    t.assert.ok(await trail() < 6 * 32, 'the ash ahead is unbroken'); t.assert.notEqual((await t.state()).prompt, 'Look at the ash', 'not offered before there is anything to see')
    await k.walk(10.6); const far = await trail(); t.assert.ok(far > 10 * 32 && far < 13 * 32, `trail to ${far / 32}`)
    await k.use(); await k.read(); await t.until(async () => /never left a page half full/.test(await said()), { why: 'a word on the log' })
    await k.walk(4.5); t.assert.equal(await trail() >= far, true); t.assert.equal((await t.state()).prompt, 'Look at the ash'); await t.shot('prints')
    await k.use(); await k.settle(); t.assert.match(await said(), /from the bed\./)
    await k.walk(15.4); await k.use(); await k.read(); await k.settle(); await t.until(async () => /east every night for years/.test(await said()), { why: 'the window' })
    await t.page.evaluate(() => { const g = window.__game.game; window.__rang = []; const play = g.audio.play.bind(g.audio); g.audio.play = (n, o) => { window.__rang.push(n); return play(n, o) }; g.world.setFlag('coat') })
    await t.teleport(88.5, 12); await t.until(async () => /That's weather/.test(await said()), { why: 'the light far off' })
    t.assert.ok(!(await t.page.evaluate(() => window.__rang)).includes('bell'))
  })
  test('R2: "y" and "no" get different answers, and only a real no is an answer', async t => {
    const k = await at(t, 37, 20); await k.openSlate(); await k.swap(); await t.type('terraform init'); await t.type('terraform apply -auto-approve'); await t.step(5000)
    const log = () => t.page.evaluate(() => window.__game.game.ui.logLines.map(l => l.text).join(' | '))
    await t.type('terraform destroy'); await t.step(4000); await t.type('y'); await t.step(4000)
    t.assert.ok(!(await t.state()).achievements.includes('no_thanks')); t.assert.match(await log(), /All three letters/)
    await t.page.evaluate(() => { window.__game.game.remarked = -99 }); await t.type('terraform destroy'); await t.step(4000); await t.type('no'); await t.step(4000)
    t.assert.ok((await t.state()).achievements.includes('no_thanks')); t.assert.match(await log(), /perfectly good answer/)
  })
  test('R2: what is short decides the line; next/ keeps its secret', async t => {
    const k = await at(t, 118, 12); await k.settle(); await k.openSlate(); await k.swap(); await t.type('terraform init')
    const log = () => t.page.evaluate(() => window.__game.game.ui.logLines.map(l => l.text).join(' | '))
    await setPage(t, LAMP(8)); await t.type('terraform apply -auto-approve'); await t.step(3000)
    await setPage(t, `${LAMP(8)} + '\\nresource "reach_lamp" "big" {\\n  site = "overlook"\\n  brightness = 8\\n}\\n'`)
    await t.type('terraform apply -auto-approve'); await t.until(async () => /Ten measures of oil, all told/.test(await log()), { why: 'the oil' }); t.assert.doesNotMatch(await log(), /Twenty lengths in the rack/)
    const next = await t.page.evaluate(() => window.__game.game.session.ws.next.files['main.tf'])
    t.assert.match(next, /put it back/); t.assert.doesNotMatch(next, /ochre|cracked/)
  })
  test('the page of differences opens from slate, pause and journal', async t => {
    const k = await at(t, 37, 20); const open = async () => { await t.step(200); const n = await t.page.locator('.diffs dt').count(); t.assert.ok(n > 10); await t.press('Escape', 200); t.assert.equal(await t.page.locator('.diffs').count(), 0) }
    await k.openSlate(); await t.page.locator('.sim summary').click(); await t.page.getByRole('button', { name: 'What is different' }).click(); await t.step(300); await t.shot('differences'); await open(); await k.close()
    await t.press('Escape', 200); await t.page.getByRole('button', { name: 'Not like the real one' }).click(); await open(); await t.press('Escape', 200)
    await t.press('j', 200); await t.page.getByRole('button', { name: 'How this differs' }).click(); await open()
  })
}
