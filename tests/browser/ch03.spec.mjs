// Chapter 3 from its first line to its end card, played with keys (and a click for a file tab). Hands: journey.mjs.
import { hands } from './journey.mjs'
const T = 32
const begin = async (t, id = 'ch03') => { await t.load(); await t.page.evaluate(i => window.__game.start(i, { fresh: true }), id); await t.step(1500) }
const tab = async (t, name) => { await t.page.locator('button.tab', { hasText: name }).first().click(); await t.step(120) }

/** The chapter from its first line to its end card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = hands(t)
  if (!begun) await begin(t)
  await k.settle()
  assert.equal((await state()).quest, 'There is a brass horn on the wall.')
  await hold('ArrowRight', 260)
  await until(s => /inlay/.test(s.dialogue?.text ?? ''), { why: 'Thole to speak first' })
  await shot('ch03-01-tube')
  await k.settle()
  assert.equal((await state()).quest, 'The dial is asking.')
  await k.walk(5.2); await k.use(); await until(s => s.dialogue, { why: 'Thole again' }); await k.settle()
  await k.walk(9.5); await k.use(); await k.settle()
  await k.walk(11.5); await k.use(); await k.settle(); await step(600)
  assert.ok((await state()).slate.open, 'the dock opens the slate after he has spoken')

  // It asks how high. First a word, then too little; both are answered and cost nothing.
  await k.swap()
  await type('terraform init')
  await type('terraform apply -auto-approve -var cistern_level=high')
  assert.match(await output(), /a number is required/)
  await type('terraform apply')
  assert.equal((await state()).slate.awaiting, 'variable')
  await shot('ch03-02-asking')
  await type('3')
  assert.equal((await state()).slate.awaiting, 'approve')
  await step(700); await shot('ch03-03-plan')
  await type('yes'); await step(2400)
  assert.ok(!(await state()).solved.includes('ask'), 'three is not up to the shutter')
  // Written down as a default it never asks again.
  await k.swap()
  await tab(t, 'variables.tf')
  await k.line('type        = number'); await page.keyboard.type('\ndefault = 6')
  await k.swap()
  await k.apply()
  assert.ok((await state()).solved.includes('ask'))
  await until(s => /low in the west wall/.test(s.quest ?? ''), { why: 'where to go' })
  await k.close(); await k.settle()

  // Down on to the pontoon, and across to the settings wall.
  const aboard = async (x, y) => { for (let i = 0; i < 8; i++) { await k.walk(x, 0.5); await k.settle(); const p = await k.pos(); if (p.grounded && Math.abs(p.y - y) < 0.2) return; await hold('Space', 600); await step(500) } throw new Error(`not on the pontoon: ${JSON.stringify(await k.pos())}`) }
  await aboard(18, 27.75)
  await shot('ch03-04-pontoon')
  for (let i = 0; i < 6 && !((await k.pos()).x < 14 && (await k.pos()).grounded); i++) { await aboard(17.4, 27.75); await page.keyboard.down('ArrowLeft'); await step(90); await page.keyboard.down('Space'); await step(620); await page.keyboard.up('Space'); await step(500); await page.keyboard.up('ArrowLeft'); await step(300) }
  await k.walk(11); await k.settle()
  assert.equal((await state()).quest, 'Three basins, one level.')
  await shot('ch03-05-settings-wall')
  await k.walk(9.5); await k.use(); await k.settle()
  await k.walk(7.5); await k.use(); await k.settle()
  await k.walk(4.5); await k.use(); await k.settle()
  assert.deepEqual((await state()).inventory.sort(), ['centre', 'local'])

  // The same number everywhere: three heights. Then the floors are taken into account, once.
  await k.openSlate()
  await tab(t, 'main.tf')
  await k.number('level = var.cistern_level', 'var.cistern_level', '4')
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nresource "reach_cistern" "centre" {\nsite = "centre-cistern"\nlevel = 4\n}\n\nresource "reach_cistern" "east" {\nsite = "east-cistern"\nlevel = 4\n}\n')
  await k.swap()
  await k.apply(); await step(2500)
  assert.ok(!(await state()).solved.includes('culvert'))
  await until(s => /three different heights/.test(s.bark ?? ''), { why: 'Nib on the floors', max: 25_000 })
  await shot('ch03-06-three-heights')
  await k.swap()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nlocals {\nsurface = 5\n}\n')
  for (const v of ['local.surface', 'local.surface - 2', 'local.surface + 1']) await k.number('level = 4', '4', v)
  await k.swap()
  await type('terraform plan'); await step(1500); await shot('ch03-07-level-plan')
  await k.apply()
  assert.ok((await state()).solved.includes('culvert'))
  await until(s => /low culverts/.test(s.quest ?? ''), { why: 'where to go', max: 25_000 })
  await k.close(); await k.settle()
  await shot('ch03-08-level')

  // Swim through both low culverts to the pump room.
  const swim = async (key, x) => { for (let i = 0; i < 40; i++) { const p = await k.pos(); if (key === 'ArrowRight' ? p.x >= x : p.x <= x) return; if ((await state()).dialogue) { await t.skipTalk(); continue } await hold(key, 300) } throw new Error(`cannot swim to ${x}: ${JSON.stringify(await k.pos())}`) }
  await swim('ArrowRight', 25); await shot('ch03-09-culvert')
  await swim('ArrowRight', 51.5)
  await k.settle()
  assert.equal((await state()).quest, 'There is a lever at the far end.')
  await k.walk(53.5); await k.use(); await k.settle()
  await k.walk(57.5); await k.use(); await k.read(); await k.settle()
  await shot('ch03-10-pump-room')
  await k.walk(60.5); await k.use(); await k.settle()
  assert.equal((await state()).quest, 'Raise all of it. Then say so.')

  // One figure moves all three waters.
  await k.openSlate()
  await k.number('surface = 5', '5', '8')
  await k.swap()
  await k.apply(); await step(2500)
  let s = await state()
  assert.ok(s.achievements.includes('one_figure'), 'three waters, one edited line')
  assert.ok(!s.solved.includes('door'), 'nobody has said it yet')
  await k.close(); await k.settle()
  await swim('ArrowLeft', 48.7)
  await until(async q => { await hold('ArrowUp', 200); return q.player.y / T < 27 }, { why: 'the surface', every: 40 })
  await swim('ArrowRight', 53.2); await k.settle()
  await k.walk(53.5); await k.use(); await k.settle()
  await k.walk(57.5); await k.use(); await k.settle(); await step(700)
  assert.ok((await state()).slate.open)
  // A lie is read aloud, and refused.
  await page.keyboard.press('Control+End'); await page.keyboard.type('\noutput "surface" {\nvalue = 9\n}\n')
  await k.swap()
  await k.apply()
  await until(q => /Nine, you say\. It is eight\./.test(q.bark ?? ''), { why: 'the door to answer', max: 20_000 })
  assert.ok(!(await state()).solved.includes('door'))
  await k.close(); await k.settle(); await shot('ch03-11-refused')
  await k.openSlate()
  await k.number('value = 9', '9', 'local.surface')
  await k.swap()
  await k.apply()
  assert.ok((await state()).solved.includes('door'))
  await until(q => q.quest === 'It has opened.', { why: 'the iris', max: 25_000 })
  await k.close(); await k.settle()
  await shot('ch03-12-open')
  await hold('ArrowRight', 900)
  await until(q => /archive has been locked/.test(q.dialogue?.text ?? ''), { why: 'the last words', max: 20_000 })
  await t.skipTalk()
  await until(q => q.scene === 'cinematic', { why: 'the closing shot', every: 40 })
  await step(6000); await shot('ch03-13-closing')
  await until(q => q.menu.includes('report'), { why: 'the report', max: 25_000 })
  await step(1500); await shot('ch03-14-report')
  const report = await page.locator('.report').innerText()
  assert.match(report, /Variable Vault/); assert.match(report, /stands at 8, and says so\.\s*The Weir is written down as 9\./); assert.match(report, /North, to the Factory\./)
  s = await state()
  for (const c of ['variables', 'locals', 'outputs']) assert.ok(s.mastery[c]?.mark >= 2, `${c} was used`)
  assert.ok(s.lore.includes('lore.ch3.request'))
}

export default test => {
  test('the vault can be played from its first line to its end card with keys', { limit: 420_000, rate: 1, sharp: true }, t => journey(t))

  test('an extravagant middle basin lifts the player into the dome', { limit: 120_000 }, async t => {
    const { page, state, step, type, assert, shot } = t
    const k = hands(t)
    await begin(t); await k.settle()
    await t.teleport(32, 32); await step(300)
    await k.openSlate()
    await page.keyboard.press('Control+End'); await page.keyboard.type('\nresource "reach_cistern" "centre" {\nsite = "centre-cistern"\nlevel = 11\n}\n')
    await k.swap(); await type('terraform init'); await type('terraform apply -auto-approve -var cistern_level=6'); await step(3000)
    await k.close(); await k.settle()
    assert.ok(!(await state()).solved.includes('dome'), 'not found from below')
    // On the pontoon, then up to the ledge
    await page.keyboard.down('Space'); await step(1500); await page.keyboard.up('Space'); await step(900)
    for (let i = 0; i < 5 && (await k.pos()).y > 18.3; i++) { await k.walk(33, 0.3); await page.keyboard.down('Space'); await step(520); await page.keyboard.up('Space'); await step(700) }
    assert.ok(Math.abs((await k.pos()).y - 18) < 0.1, JSON.stringify(await k.pos()))
    await step(300); assert.ok((await state()).solved.includes('dome'), 'found by being there')
    await k.walk(34.5); await k.settle(); await k.use(); await k.read(); await k.settle()
    await shot('ch03-20-dome')
    assert.ok((await state()).lore.includes('lore.ch3.note'))
  })
}
