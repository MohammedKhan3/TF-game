// Chapter 8, played with keys from its first line to the last page of the report, once for each ending. The hands are in journey.mjs.
import { hands } from './journey.mjs'

const T = 32
async function begin(t) { const k = hands(t); await t.load(); await t.page.evaluate(() => window.__game.start('ch08', { fresh: true })); await t.step(900); await k.settle(); return k }
const quest = (t, q, max = 90_000) => t.until(async s => { if (s.dialogue) await t.skipTalk(); return s.quest === q }, { why: q, max })
const tab = (t, name) => t.page.locator('.slate button', { hasText: name }).first().click()
async function write(t, text) { await tab(t, 'main.tf'); await t.page.locator('textarea').focus(); await t.page.keyboard.press('Control+a'); await t.page.keyboard.type(text); await t.step(60) }
/** Answers people until one of them says this. */
const hear = (t, re, max = 60_000) => t.until(async s => { if (re.test(s.dialogue?.text ?? '')) return true; if (s.dialogue) await t.page.keyboard.press('e'); return false }, { why: String(re), max, every: 90 })
const maker = (v, signal = '') => `terraform {\nrequired_providers {\nreach = {\nsource = "farrow/reach"\nversion = "${v}"\n}\n${signal}}\n}\n`
const SIGNAL = 'signal = {\nsource = "vane/signal"\nversion = "~> 1.2"\n}\n'
const ASK = '\ndata "reach_settlement" "town" {\nname = "Small Hours"\n}\n'
const ADOPT = '\nimport {\nto = reach_settlement.town\nid = "stl-small-hours"\n}\n'
const TOWN = '\nresource "reach_settlement" "town" {\nname = "Small Hours"\nsite = "small-hours"\nhouseholds = 37\n}\n'
const WATER = '\nresource "reach_weir" "lake" {\nsite = "weir"\ncrest = 9\n}\n\nresource "reach_main" "trunk" {\nsite = "trunk"\nsource_id = reach_weir.lake.id\n}\n'
const SPIRES = '\nmodule "spire" {\nsource = "./modules/tower"\nfor_each = { north = 6, east = 4, south = 5 }\nsite = "${each.key}-spire"\nheight = each.value\n}\n'
const LAMPS = '\nresource "reach_lamp" "ring" {\nfor_each = toset(["bettany", "casimir", "idony", "ottoline", "sorrel", "tamsin"])\nsite = each.key\nbrightness = 5\n}\n'
const GATE = '\nresource "reach_gate" "ring" {\nsite = "ring-gate"\ndepends_on = [reach_main.trunk]\n}\n'
const CROSS = town => `\ndata "reach_site" "fog" {\nname = "fog-crossing"\n}\n\nresource "signal_relay" "core" {\nsite = "core-dish"\nbearing = ${town}.bearing\npower = 9\n}\n\nresource "reach_bridge" "home" {\nsite = "fog-crossing"\nlength = data.reach_site.fog.span\ndepends_on = [reach_gate.ring]\n}\n\noutput "reach" {\nvalue = "\${reach_bridge.home.length} to \${${town}.name}"\n}\n`

/** From the first line to his "No.": he is met, the question is asked, and somebody turns out to be there. */
async function asked(t, k, show) {
  const { page, state, step, type, output, until, assert } = t
  assert.equal((await state()).quest, 'Find him.')
  await k.walk(20.6); await k.use(); await step(400); await show('02-ring-plan'); await k.read(); await k.settle()
  await k.walk(21); await k.leap('ArrowRight', { up: 420 }); await k.walk(26.6, 0.3); await t.hold('ArrowRight', 700)
  await hear(t, /nobody would/); await step(900); await show('03-they-came'); await k.settle()
  await k.walk(33); await k.leap('ArrowRight', { run: 60, up: 640 }); if ((await k.pos()).y > 77) { await k.walk(33.2, 0.25); await k.leap('ArrowRight', { up: 640 }) } await k.walk(38, 0.4); await t.hold('ArrowRight', 500)
  await hear(t, /forty-nine to add/); await step(900); await show('04-prompt'); await quest(t, 'He is about to say yes.'); await k.settle()
  await k.walk(43); await k.use(); await until(s => s.slate.open, { why: 'the page' }); assert.equal((await state()).activeWs, 'core')
  await page.locator('textarea').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type(ASK); await k.swap(); await type('terraform plan')
  assert.match(await output(), /release 1\.4 cannot look up/); await until(s => /does not look first/.test(s.bark ?? ''), { why: 'a plate in a forest', max: 20_000 }); await show('05-does-not-look')
  await page.locator('textarea').focus(); await k.number('version', '1.4"', '2.0"'); await k.swap(); await type('terraform init'); assert.match(await output(), /-upgrade/)
  await until(s => /holding on/.test(s.bark ?? ''), { why: 'the old one', max: 20_000 })
  await type('terraform init -upgrade'); assert.match(await output(), /successfully initialized/)
  await type('terraform plan'); await until(s => s.solved.includes('ask'), { why: 'the town' })
  await hear(t, /address/); await step(900); await show('06-seventy-four'); await hear(t, /^No\.$/); await step(500); await show('07-no')
  await quest(t, 'There is an empty page.'); await k.settle()
}
/** Everything that is read out, then the word. */
async function readAloud(t, k, show, last) {
  const { page, state, step, type, until, assert } = t
  assert.equal((await type('terraform apply')).slate.awaiting, 'approve')
  await until(s => /would someone read this/.test(s.bark ?? ''), { why: 'Thole asks', max: 20_000 }); await step(1300); await show('20-read-aloud')
  await page.keyboard.type('yes'); await page.keyboard.press('Enter'); await step(300)
  assert.equal((await state()).slate.awaiting, 'approve', 'nobody answers before it has been read'); assert.ok(!(await state()).solved.includes('ring'))
  await until(s => /wall first/i.test(s.bark ?? ''), { why: 'Ottoline reads', max: 20_000 }); await step(1300); await show('21-wall')
  await until(s => /six, by name/.test(s.bark ?? ''), { why: 'Rusk reads', max: 20_000 }); await step(1300); await show('22-lamps')
  await until(s => last.test(s.bark ?? ''), { why: 'Nib reads', max: 30_000 }); await step(1300); await show('23-town')
  await until(s => /all of us/.test(s.bark ?? ''), { why: 'read by', max: 30_000 }); await step(600); await show('24-all-of-us')
  await until(s => /only a word/.test(s.bark ?? ''), { why: 'only a word', max: 30_000 })
  const prompt = page.locator('.slate input'); if (await prompt.inputValue() !== 'yes') { await prompt.fill(''); await page.keyboard.type('yes') } await page.keyboard.press('Enter')
  await until(s => s.solved.includes('ring'), { why: 'the ring', max: 90_000 })
}
/** Up by the names, from the floor to the top of the ring, in real time: with the clock at 3 and a full canvas a key press is too coarse for a jump. */
async function byTheNames(t, k, show) {
  const { page, until, assert } = t; const rate = await page.evaluate(() => { const g = window.__game.game; const r = g.rate; g.rate = 1; return r })
  // From wherever the feet are to the next plate; a missed one costs a plate or two, as it does everybody.
  const NEXT = [[72, 51, 'ArrowRight', { up: 260 }], [70.5, 53.6, 'ArrowRight', { up: 300 }], [69, 56.6, 'ArrowRight'], [66, 59.3, 'ArrowLeft'], [63, 56.6, 'ArrowRight'], [60, 59.3, 'ArrowLeft'], [57, 56.6, 'ArrowRight'], [54, 59.3, 'ArrowLeft']]
  let seen = false
  for (let i = 0; i < 40 && (await k.pos()).y > 51.1; i++) {
    const p = await k.pos()
    if (p.y > 79) { await k.walk(p.x < 49 ? 45.2 : 53, 0.2); await k.leap(p.x < 49 ? 'ArrowRight' : 'ArrowLeft', { up: 640 }); continue }
    if (p.y > 76.5) { await k.walk(49.5, 0.2); await page.keyboard.down('ArrowUp'); await until(s => s.player.y / T <= 72.1 && s.player.grounded, { why: 'the south deck', max: 25_000, every: 50 }); await page.keyboard.up('ArrowUp'); if (!seen) { seen = true; await show('33-decks') } continue }
    const s = NEXT.find(q => Math.abs(q[0] - p.y) < 0.2); assert.ok(s, `nowhere to go from ${JSON.stringify(p)}`); await k.walk(s[1], 0.2); await k.leap(s[2], s[3] ?? { up: 420 })
  }
  assert.ok(Math.abs((await k.pos()).y - 51) < 0.1, 'on top of the ring')
  await page.evaluate(r => { window.__game.game.rate = r }, rate)
}
async function finale(t, show) {
  const { page, step, until } = t
  await until(async s => { if (s.dialogue) await t.skipTalk(); return s.scene === 'cinematic' }, { why: 'the Reach', max: 90_000, every: 60 })
  await step(6800); await show('30-wall'); await step(6500); await show('31-mains'); await step(5500); await show('31b-citadel'); await step(9500); await show('32-lamps'); await step(16000); await show('32b-bridge')
  await until(async s => { if (s.dialogue) await t.skipTalk(); return s.quest === 'Walk over.' }, { why: 'the way over', max: 90_000 }); void page
}
/** Over the bridge, past everyone, and out to the report. */
async function over(t, k, show, { word, card }) {
  const { page, state, step, until, assert } = t
  const pace = r => page.evaluate(q => { const g = window.__game.game; const was = g.rate; g.rate = q; return was }, r); const was = await pace(1) // the walk over, in its own time
  await k.walk(59.8, 0.3); await t.hold('ArrowRight', 420)
  await until(s => s.scene === 'cinematic', { why: 'three in the morning', every: 50 }); await step(4500); await show('40-three'); await until(s => s.scene === 'play', { why: 'the bridge', max: 20_000 }); await step(900)
  if (!(await state()).held && !(await state()).dialogue) await t.hold('ArrowRight', 300); await hear(t, /took your time/); await step(900); await show('41-idony'); await hear(t, /wait here/); await step(700); await show('42-nib'); await quest(t, 'There is a whole town here.'); await k.settle(); await pace(was)
  /** To the right, until somebody has something to say. */
  const on = async () => { for (let i = 0; i < 60; i++) { const s = await state(); if (s.dialogue || s.held) return; await t.hold('ArrowRight', 110); await step(30) } throw new Error('nobody said anything') }
  await k.walk(69, 0.3); await on(); await hear(t, /put it down|put it \*down/); await step(800); await show('43-down'); await k.settle()
  await k.walk(74.5); await k.use(); await k.read(); await k.settle(); await on(); await hear(t, /put a T/); await show('44-T'); await k.settle()
  await k.walk(78.4, 0.3); await on(); await hear(t, /thirty-seven/i); await k.settle(); await on(); await hear(t, /flat after rain/); await show('45-keeper'); await k.settle()
  await on(); await hear(t, /It's my night/); await step(900); await show('45a-the-rota'); await k.settle(); assert.equal((await state()).quest, 'Fill the lamp.')
  await k.walk(86.9, 0.3); await k.use(); await until(s => s.quest === 'Light it.', { why: 'the oil', max: 20_000 }); await k.use(); await until(s => s.flags['ch8.kindled'], { why: 'the match' })
  // From the match until the light has reached the bed by the window nobody says a word, and there is no music.
  const lit = (await state()).time; let words = ''; let arrived = false
  await until(async s => { const cap = await page.evaluate(() => { const c = document.querySelector('.caption'); return c && !c.hidden ? c.innerText : '' }); if (s.scene === 'cinematic' && !arrived) { arrived = true; await step(4600); await show('45c-the-window') } words = s.dialogue?.text ?? s.bark ?? cap; return !!words }, { why: 'the first word', max: 60_000, every: 90 })
  assert.match(words, /Now somebody's up/); assert.ok(arrived, 'the light reaches the window'); assert.ok((await state()).time - lit >= 4, 'four seconds without a word'); await show('45d-somebody-up'); await t.skipTalk()
  await hear(t, /it was you/); await step(700); await show('46-last-plank'); await t.skipTalk()
  await until(async s => { if (s.dialogue) await t.skipTalk(); return s.scene === 'cinematic' }, { why: 'the epilogue', every: 60, max: 40_000 }); await step(3000)
  assert.match(await page.locator('.caption').innerText(), word); const { town, ending } = await page.evaluate(() => window.__game.game.stats); assert.equal(town.households, 37); assert.equal(town.adopted, ending === 'import', 'the board shows what the page really did'); assert.equal(town.change, false); await show('50-epilogue'); await step(6000); await show('51-vote')
  await until(async s => s.scene === 'cinematic' && /next/.test(await page.locator('.caption').innerText()), { why: 'the step at dawn', max: 90_000, every: 400 }); await step(2500); await show('52-dawn')
  await until(async s => s.scene === 'cinematic' && /All of them/.test(await page.locator('.caption').innerText()), { why: 'the last line', max: 90_000, every: 400 }); await step(1500); await show('53-all-of-them')
  await until(s => s.menu.includes('report'), { why: 'the report', max: 40_000 }); await step(4500); await show('60-card'); assert.match(await page.locator('.report').innerText(), card)
  await page.locator('.report button', { hasText: 'In the journal' }).click(); await step(400); await show('61-journal'); return page.locator('.report').innerText()
}

/** The chapter from its first line to the last card. begun: it is on screen already, as after the chapter before. */
export async function journey(t, { begun = false } = {}) {
  const { page, state, step, type, output, until, shot, assert } = t
  const k = begun ? hands(t) : await begin(t); await k.settle(); const show = n => shot(`ch08-${n}`)
  await show('01-core'); await asked(t, k, show)
  // What only opens after a no.
  await k.walk(41.1); await k.use(); await k.read(); await k.settle()
  await k.walk(43); await k.use(); await hear(t, /never signed/); await t.skipTalk(); await until(s => s.slate.open, { why: 'the empty page' }); await until(s => /nothing on it/.test(s.bark ?? ''), { why: 'room', max: 20_000 }); await show('08-room')
  // Nine is what was written.
  await write(t, `${maker('~> 2.0', SIGNAL)}${ASK}${WATER}${LAMPS}`); await k.swap(); await type('terraform init'); await k.apply()
  await until(s => !s.slate.busy, { why: 'the end of the apply', max: 60_000 }); assert.match(await output(), /LakeAboveCrest/); await until(s => /never what we needed/.test(s.bark ?? ''), { why: 'Ottoline on nine', max: 30_000 }); await show('09-crest-nine')
  assert.ok((await state()).sockets.find(q => q.site === 'tamsin').real, 'what did not wait for the wall was built')
  await page.locator('textarea').focus(); await k.number('crest', '9', '14'); await k.swap(); await k.apply(); await until(s => /keeps holding/.test(s.bark ?? ''), { why: 'the wall holds', max: 60_000 }); await step(1500); await show('10-holding')
  await until(s => /another course/.test(s.bark ?? ''), { why: 'a stone from the other side', max: 90_000 }); await show('11-course')
  if (!(await state()).slate.open) await k.openSlate()
  await type('terraform plan'); assert.match(await output(), /15 -> 14/)
  await page.locator('textarea').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type(SPIRES + GATE + CROSS('data.reach_settlement.town')); await k.swap(); await type('terraform init')
  await type('terraform plan'); await step(1500); await show('12-plan')
  await readAloud(t, k, show, /Asked after/); await hear(t, /Four hundred and twelve/, 90_000); await step(1300); await show('25-four-hundred-and-twelve'); await finale(t, show)
  // Up by the names.
  if ((await state()).slate.open) await k.close(); await k.settle()
  await byTheNames(t, k, show)
  await show('34-names')
  const text = await over(t, k, show, { word: /each evening/, card: /Not in the book: Small Hours\./ })
  for (const c of ['iac', 'providers', 'apply', 'modules', 'count-for-each', 'drift']) assert.equal((await state()).mastery[c]?.mark, 3, `${c} was used again`)
  assert.match(text, /still standing/)
}

export default test => {
  test('played from the first line to the last, known by asking: crest nine first, then everything', { limit: 590_000, rate: 1.6, sharp: true }, t => journey(t))

  test('the other ending: the town declared by mistake, nobody harmed, then written in; up by the light-rail', { limit: 590_000 }, async t => {
    const { page, state, step, type, output, until, shot, assert } = t
    const k = await begin(t); const show = n => shot(`ch08b-${n}`)
    await asked(t, k, show)
    await k.openSlate(); await write(t, `${maker('~> 2.0', SIGNAL)}${TOWN}${WATER.replace('9', '14')}${SPIRES}${LAMPS}${GATE}${CROSS('reach_settlement.town')}`); await k.swap(); await type('terraform init')
    await k.apply(); await until(s => !s.slate.busy, { why: 'the end of the apply', max: 60_000 }); assert.match(await output(), /SiteOccupied/); await until(s => /By people|By \*people/.test(s.bark ?? ''), { why: 'occupied', max: 40_000 }); await show('10-occupied')
    assert.ok(!(await state()).solved.includes('ring'))
    await page.locator('textarea').focus(); await page.keyboard.press('Control+End'); await page.keyboard.type(ADOPT); await k.swap()
    await readAloud(t, k, show, /Written in/); await hear(t, /Four hundred and twelve/, 90_000); await finale(t, show)
    if ((await state()).slate.open) await k.close(); await k.settle()
    // The car runs again, now that the main does.
    await k.walk(45.2, 0.2); await k.leap('ArrowRight', { up: 640 }); await k.walk(64, 0.3); await page.evaluate(() => { window.__game.game.rate = 1 })
    const car = () => page.evaluate(() => { const s = window.__game.game.world.byId.car.solid; return { x: s.x / 32, y: s.y / 32 } })
    await until(async () => { const c = await car(); return c.y > 79.95 }, { why: 'the car at the floor', max: 60_000, every: 60 }); await k.walk(66.2, 0.4)
    await until(async s => s.player.y / T < 54.6 && (await car()).x < 62.2, { why: 'the ride', max: 60_000, every: 60 }); await show('33-ride')
    await t.hold('ArrowLeft', 420); await until(s => s.player.grounded && Math.abs(s.player.y / T - 54) < 0.3, { why: 'the last plate' }); await k.walk(59.3, 0.2); await k.leap('ArrowLeft', { up: 420 })
    await page.evaluate(() => { window.__game.game.rate = 3 })
    assert.ok(Math.abs((await k.pos()).y - 51) < 0.1, JSON.stringify(await k.pos()))
    await over(t, k, show, { word: /went round and knocked/, card: /In the book: Small Hours\. ?\s*Changes wanted: none\./ })
  })
}
