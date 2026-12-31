// Nobody says a thing after it has stopped being true: a line that waits, or that talk cut short, is dropped once its puzzle is solved
// or its scene has passed, however fast or slowly the player reads. Real lines, with the real actions that say them.
import { after } from './polish.spec.mjs'

const PACE = [120, 900, 2600, 6000] // ms between the line and what makes it out of date
/** at: what stands already; say(d): the line, as the level says it; then(d): what overtakes it. */
const CASES = [
  { name: 'ch2: "Do I look all right?" is not asked again after the talk with Sorrel', id: 'ch02', late: /look all right|lid straight/, say: d => d.run(d.level.triggers.find(t => t.id === 'near').do), then: d => d.run([{ say: Object.keys(d.level.dialogue).find(k => k.startsWith('ch2.sorrel.')) }]) },
  { name: 'ch3: the refusal does not follow "Clearly stated"', id: 'ch03', solved: ['door'], late: /built another|some experience of where/, say: d => d.speak('ch3.thole.door_fail', { keep: true }), then: d => d.bypass('door') },
  { name: 'ch4: the hook has its lamp, and nobody says it never had one', id: 'ch04', solved: ['row'], slate: true, late: /never had its lamp|Sent a card/, say: d => d.run([{ say: 'ch4.rusk.order_in' }]), then: d => d.bypass('order') },
  { name: 'ch4: "Nobody moved" is not said about a row that has been put right', id: 'ch04', slate: true, late: /Nobody moved/, say: d => d.run([{ say: 'ch4.companion.shift' }]), then: d => { d.level = { ...d.level, puzzles: d.level.puzzles.map(p => (p.id === 'row' ? { ...p, do: [{ say: 'ch4.rusk.row_ok' }] } : p)) }; d.bypass('row') } },
  { name: 'ch8: the choice is not offered after it has been made', id: 'ch08', solved: ['ask', 'ring'], slate: true, late: /Put them in the book|Or just know/, say: d => d.run(d.level.triggers.find(t => JSON.stringify(t.do ?? '').includes('ch8.companion.choice')).do), then: d => d.bypass('ring') },
]

export default test => {
  for (const c of CASES) test(c.name, { limit: 240_000 }, async t => {
    const { page, assert } = t
    for (const ms of PACE) {
      await after(t, c.id, c.solved ?? [])
      // By the game's own clock from here: a busy machine changes nothing.
      await page.evaluate(() => window.__game.manual(true))
      const step = n => page.evaluate(m => window.__game.step(m), n)
      await page.evaluate(([say, slate, solved]) => {
        const g = window.__game.game; const d = g.director; for (const s of solved) d.solved.delete(s)
        d.scripts = []; d.forget(); g.ui.dialogue.active && g.ui.dialogue.close?.(); if (slate) g.openSlate(d.level.slate && Object.keys(g.session.ws)[0])
        window.__said = []; const show = g.ui.bark.bind(g.ui); g.ui.bark = l => { if (l) window.__said.push(l.text); return show(l) }
        window.eval(`(${say})`)(d)
      }, [c.say.toString(), !!c.slate, c.solved ?? []])
      await step(ms)
      const before = await page.evaluate(then => { const g = window.__game.game; const n = window.__said.length; window.eval(`(${then})`)(g.director); return n }, c.then.toString())
      for (let i = 0; i < 26; i++) { const s = await t.state(); if (s.dialogue) await page.keyboard.press('Enter'); else if (s.scene === 'cinematic') await page.keyboard.press('Escape'); await step(700) }
      const said = await page.evaluate(() => window.__said)
      assert.ok(!said.slice(before).some(l => c.late.test(l)), `${ms} ms: said too late: ${JSON.stringify(said.slice(before))}`)
      if (ms > 2000) assert.ok(said.slice(0, before).some(l => c.late.test(l)), `${ms} ms: it was said in its time: ${JSON.stringify(said)}`)
    }
  })

  test('a story line that talk cuts short still goes on, while its moment lasts', async t => {
    await after(t, 'ch01', [])
    await t.page.evaluate(() => { const d = window.__game.game.director; d.scripts = []; d.forget(); d.speak([{ who: 'nib', text: 'This one matters, and it is long enough to be cut in two by somebody.' }], { keep: true }) }); await t.step(700)
    await t.page.evaluate(() => window.__game.game.ui.dialogue.play([{ who: 'nib', text: 'Hm.' }], () => {})); await t.step(400); await t.skipTalk(); await t.step(200)
    t.assert.match((await t.state()).bark ?? '', /This one matters/)
  })
}
