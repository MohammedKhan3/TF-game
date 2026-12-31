// Chapter 7, played with keys from its first line to the end card. The hands are in journey.mjs.
import { hands } from './journey.mjs'

const T = 32
async function begin(t) { const k = hands(t); await t.load(); await t.page.evaluate(() => window.__game.start('ch07', { fresh: true })); await t.step(900); await k.settle(); return k }
/** Up a tower: its ladder runs up the middle. */
async function climb(t, k, x, y) {
  await k.walk(x, 0.2); await t.page.keyboard.down('ArrowUp')
  await t.until(s => s.player.y / T <= y + 0.1 && s.player.grounded, { why: `the top of the tower at ${y}`, max: 25_000, every: 50 })
  await t.page.keyboard.up('ArrowUp'); await t.step(300)
}
const quest = (t, q) => t.until(async s => { if (s.dialogue) await t.skipTalk(); return s.quest === q }, { why: q, max: 60_000 })
const tab = (t, name) => t.page.locator('.slate button', { hasText: name }).first().click()
/** The whole page, typed over what is there. */
async function write(t, name, text) { await tab(t, name); await t.page.locator('textarea').focus(); await t.page.keyboard.press('Control+a'); await t.page.keyboard.type(text); await t.step(60) }
const MAKER = 'terraform {\nrequired_providers {\nreach = {\nsource = "farrow/reach"\nversion = "~> 2.0"\n}\n}\n}\n'
const call = (w, h) => `\nmodule "${w}" {\nsource = "./modules/tower"\nsite = "${w}-wing"\nheight = ${h}\n}\n`
const moved = ['north', 'east', 'south', 'west'].map(w => `\nmoved {\nfrom = reach_tower.${w}\nto = module.${w}.reach_tower.this\n}\n`).join('')
const gate = (a, b) => `\nresource "reach_gate" "${a}_${b}" {\nsite = "${a}-${b}"\nfrom = module.${a}.id\nopens_to = module.${b}.id\n}\n`

/** The chapter from its first line to its end card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert } = t
  const k = begun ? hands(t) : await begin(t); await k.settle()
  const show = n => shot(`ch07-${n}`)
  await show('01-court')
  await k.walk(6.5); await k.use(); await until(s => /same wing/.test(s.dialogue?.text ?? ''), { why: 'the horn', every: 40 }); await step(1500); await show('02-horn'); await k.settle()
  assert.equal((await state()).quest, 'Four towers, four different mistakes.')
  await k.walk(10.3); await k.use(); await k.settle()
  await k.walk(12.7); await k.use(); await step(2600); await show('03-four-towers'); await k.settle(); await until(s => s.slate.open, { why: 'the slate' })
  // Call the drawing, with a height it has no gap for.
  await write(t, 'main.tf', `${MAKER}${call('north', 14)}${call('east', 14)}${call('south', 14)}${call('west', 14)}${moved}`)
  await k.swap(); await type('terraform plan'); assert.match(await output(), /Module not installed/); await until(s => /introducing/.test(s.bark ?? ''), { why: 'Nib on the word', max: 20_000 }); await show('04-not-installed')
  await type('terraform init'); assert.match(await output(), /Unsupported argument/)
  await until(s => /no gap/.test(s.bark ?? ''), { why: 'Nib on the gap', max: 20_000 }); await show('05-no-gap')
  await tab(t, 'modules/tower/main.tf'); await page.locator('textarea').focus(); await k.number('height = 12', '12', 'var.height'); await k.number('mortar', '"sand"', '"lime"')
  await page.keyboard.press('Control+End'); await page.keyboard.type('\nvariable "height" {\ntype = number\n}\n')
  await k.swap(); await type('terraform init'); await type('terraform plan'); assert.match(await output(), /0 to add, 4 to change, 0 to destroy/); await step(1500); await show('06-plan')
  await k.apply(); assert.ok(!(await state()).solved.includes('level'), 'the same height on four floors is not level')
  await until(s => /four different floors/.test(s.bark ?? ''), { why: 'Nib on the floors', max: 30_000 }); await step(500); await show('07-uneven')
  await k.close(); await k.settle()
  // The south tower stands four above the road: that is the way to a door nobody uses.
  await k.walk(36); await k.leap('ArrowRight', { run: 260 }); await k.walk(41.5); await k.use(); await k.settle(); await k.walk(45.6); await k.use(); await k.settle()
  await k.walk(53.2); await k.use(); await step(3600); await show('08-echo')
  await k.walk(66); await k.leap('ArrowRight', { run: 260 }); await k.walk(71.5); await k.use(); await k.read(); await k.settle(); await k.walk(72.5); await k.use(); await k.settle(); await k.walk(74.5); await k.use(); await step(900); await show('09-south'); await k.settle()
  await climb(t, k, 80.5, 10); await show('10-above'); await k.walk(83, 0.3); await k.leap('ArrowRight', { run: 200 }); await k.settle()
  assert.ok(Math.abs((await k.pos()).y - 8) < 0.1, 'in the trophy room')
  await k.walk(91.4); await k.use(); await step(700); await show('11-trophies'); await k.read(); await k.settle(); assert.ok((await state()).solved.includes('trophies'))
  // Plinths say what is left over.
  await k.openSlate(); await tab(t, 'main.tf'); await page.locator('textarea').focus()
  for (const [w, h] of [['east', 12], ['south', 10], ['west', 13]]) { await k.line(`site = "${w}-wing"`); await page.keyboard.press('ArrowDown'); await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.type(String(h)) }
  await k.swap(); await k.apply(); await until(s => s.solved.includes('level'), { why: 'four tops, one line' }); await step(1400); await show('12-level')
  await quest(t, 'Each tower must tell the next where it is.'); assert.ok((await state()).achievements.includes('standing'))
  // A gate asks a tower who it is.
  if (!(await state()).slate.open) await k.openSlate()
  await tab(t, 'main.tf'); await page.locator('textarea').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type(gate('north', 'east') + gate('east', 'south') + gate('south', 'west'))
  await k.swap(); await type('terraform plan'); assert.match(await output(), /Unsupported attribute/); await until(s => /telling/.test(s.bark ?? ''), { why: 'Nib on telling', max: 20_000 })
  await tab(t, 'modules/tower/main.tf'); await page.locator('textarea').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type('\noutput "id" {\nvalue = reach_tower.this.id\n}\n')
  await k.swap(); await type('terraform plan'); await step(1500); await show('13-road-plan')
  await k.apply(); await until(s => s.solved.includes('road'), { why: 'the road' }); await step(1500); await show('14-road'); await quest(t, 'Up a ladder, and along the high road.')
  if ((await state()).slate.open) await k.close(); await k.settle()
  // Down from the trophies onto the road.
  await k.walk(87.4, 0.25); await t.hold('ArrowLeft', 260); await until(s => s.player.grounded && Math.abs(s.player.y / T - 14) < 0.2, { why: 'the road under the trophy room' })
  await k.walk(91.2, 0.25); await t.hold('ArrowRight', 260); await until(s => /subtraction|hundred/.test(s.dialogue?.text ?? ''), { why: 'the letter', max: 20_000, every: 50 }); await step(700); await show('15-letter'); await k.settle()
  await k.walk(110); await step(700); await show('16-gate')
  await k.walk(116.2, 0.3); await t.hold('ArrowRight', 260); await until(s => /Idony/.test(s.dialogue?.text ?? ''), { why: 'Thole', max: 20_000, every: 50 }); await step(900); await show('17-thole')
  await until(async s => { if (/seen the blank/.test(s.dialogue?.text ?? '')) return true; if (s.dialogue) await page.keyboard.press('e'); return false }, { why: 'what the trophy room told', max: 30_000, every: 120 })
  await quest(t, 'There is a folder on his shelf.'); await k.settle()
  await k.walk(122.8); await k.use(); await k.read(); await quest(t, 'There was a folder that would not open.'); await k.settle()
  await k.walk(125); await k.use(); await step(700); await k.settle(); await until(s => s.slate.open, { why: 'the page next' }); assert.equal((await state()).activeWs, 'next')
  await k.swap(); await type('terraform init'); assert.match(await output(), /caretaker/)
  await tab(t, 'main.tf'); await page.locator('textarea').focus(); await k.number('source = "./caretaker"', 'caretaker"', 'modules/caretaker"')
  await k.swap(); await type('terraform init'); await type('terraform plan'); assert.match(await output(), /No changes\./); await step(700); await show('18-no-changes')
  await until(s => /could be anything/.test(s.dialogue?.text ?? ''), { why: 'the confession', max: 20_000 })
  await until(async s => { if (s.scene === 'cinematic') return true; if (s.dialogue) await page.keyboard.press('e'); return false }, { why: 'the window', every: 150, max: 40_000 }); await step(4200); await show('19-light')
  await quest(t, 'The slate still faces the room.'); await k.settle()
  // The act is the player's: the slate turns to the window, and the evening comes in.
  await k.walk(125); await show('20-turn'); await k.use(); await until(s => /No thumbs/.test(s.dialogue?.text ?? ''), { why: 'the hour with no thumbs', max: 20_000 }); await show('21-turned')
  await until(async s => { if (/hadn't happened/.test(s.dialogue?.text ?? '')) return true; if (s.dialogue) await page.keyboard.press('e'); return false }, { why: 'not you', max: 40_000, every: 150 }); await step(1500); await show('22-not-you')
  await quest(t, 'The horn at the end is swinging.'); await k.settle(); await show('23-empty-chair')
  await k.walk(127.4, 0.3); await t.hold('ArrowRight', 300); await until(s => /old record/.test(s.dialogue?.text ?? ''), { why: 'the last horn', max: 20_000, every: 50 }); await show('24-horn'); await t.skipTalk()
  await until(s => s.scene === 'cinematic', { why: 'the banners', every: 40 }); await step(3600); await show('25-banners')
  await until(async s => { if (s.dialogue) await t.skipTalk(); return s.menu.includes('report') }, { why: 'the end card', max: 40_000 }); await step(1500); await show('26-card')
  const card = await page.locator('.report').innerText(); assert.match(card, /Towers: 4\./); assert.match(card, /year 72: 1\./)
  const s = await state(); for (const c of ['modules', 'variables', 'outputs']) assert.ok(s.mastery[c]?.mark >= 2, `${c} was used`)
}

export default test => {
  test('played from the first line to the end card: one drawing, four towers, and who the caretaker is', { limit: 580_000, rate: 1, sharp: true }, t => journey(t))

  test('four copies mended by hand also make a road, and Nib yawns; the towers fall and rise without moved', { limit: 420_000 }, async t => {
    const { state, step, type, output, until, assert, shot } = t
    const k = await begin(t)
    const hand = n => `${MAKER}${[['north', 14], ['east', 12], ['south', 10], ['west', 13]].map(([w, h], i) => `\nresource "reach_tower" "${w}" {\nsite = "${w}-wing"\nheight = ${h}\nmortar = "${i < n ? 'lime' : 'sand'}"\n}\n`).join('')}`
    await k.openSlate(); await write(t, 'main.tf', hand(3)); await k.swap(); await k.apply()
    await until(s => /better idea/.test(s.bark ?? ''), { why: 'a yawn', max: 30_000 }); assert.ok(!(await state()).solved.includes('level'))
    await write(t, 'main.tf', hand(4)); await k.swap(); await k.apply(); await until(s => s.solved.includes('level'), { why: 'level by hand' })
    assert.ok(!(await state()).achievements.includes('standing'))
    const ids = ['north', 'east', 'south', 'west']; const link = (a, b) => `\nresource "reach_gate" "${a}" {\nsite = "${a}-${b}"\nfrom = reach_tower.${a}.id\nopens_to = reach_tower.${b}.id\n}\n`
    await write(t, 'main.tf', hand(4) + ids.slice(0, 3).map((a, i) => link(a, ids[i + 1])).join('')); await k.swap(); await k.apply(); await until(s => s.solved.includes('road'), { why: 'the road by hand' })
    await quest(t, 'Up a ladder, and along the high road.'); if ((await state()).slate.open) await k.close(); await k.settle()
    await climb(t, k, 20.5, 14); await k.walk(50); await k.settle(); await k.walk(91); await k.walk(94); await step(2800); await k.settle(); await k.walk(112); await k.settle(); await shot('ch07-high-road')
    assert.ok(Math.abs((await k.pos()).y - 14) < 0.1)
    // Changing one's mind now: all four go, and come back, and nobody is hurt.
    await k.openSlate(); await tab(t, 'modules/tower/main.tf'); await t.page.locator('textarea').focus(); await k.number('height = 12', '12', 'var.height'); await k.number('mortar', '"sand"', '"lime"'); await t.page.keyboard.press('Control+End'); await t.page.keyboard.type('\nvariable "height" {\ntype = number\n}\noutput "id" {\nvalue = reach_tower.this.id\n}\n')
    await write(t, 'main.tf', `${MAKER}${call('north', 14)}${call('east', 12)}${call('south', 10)}${call('west', 13)}${gate('north', 'east')}${gate('east', 'south')}${gate('south', 'west')}`)
    await k.swap(); await type('terraform init'); await type('terraform plan'); assert.match(await output(), /destroy/); await k.apply()
    await until(s => /4 destroyed|7 destroyed/.test(JSON.stringify(s)) || !s.slate.busy, { why: 'the end of it', max: 60_000 }); await step(3000)
    await k.close(); await k.settle(); const p = await k.pos(); assert.ok(p.grounded, 'standing somewhere'); await k.walk(p.x > 100 ? 109 : p.x)
  })
}
