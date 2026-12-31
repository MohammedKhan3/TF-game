// Chapter 1 as a player plays it, in real time: every action is a real key press, and the test only reads state and waits.
const T = 32

export function hands({ page, state, step, hold, keys, note, skipTalk, type, assert, until }) {
  const pos = async () => { const { player } = await state(); return { x: player.x / T, y: player.y / T, grounded: player.grounded } }
  const h = {
    pos,
    /** Walks to a column, answering talk on the way. Looks where the feet are after every stretch; hops over what stands in the way. */
    async walk(x, near = 0.35) {
      let stuck = 0
      let hops = 0
      for (let i = 0, waited = 0; i < 90 && waited < 400;) {
        const s = await state()
        if (s.dialogue) { await skipTalk(); continue }
        if (s.held) { waited++; await step(100); continue } // a scene is holding the player still
        i++
        const d = x - s.player.x / T
        if (Math.abs(d) < near) { await step(150); return }
        const key = d > 0 ? 'ArrowRight' : 'ArrowLeft'
        // Off at 2100 px/s2 up to 210 px/s, and to a stop at 2300: how long to hold for this far.
        const ms = Math.abs(d) < 0.66 ? 126 * Math.sqrt(Math.abs(d)) : Math.abs(d) * 152
        await hold(key, Math.min(420, ms))
        await step(ms > 420 ? 30 : 110)
        const e = await state()
        stuck = Math.abs(e.player.x - s.player.x) < 2 && !e.held && !e.dialogue ? stuck + 1 : 0
        if (stuck < 4) continue
        if (++hops > 3) break
        note(`hopped at ${(e.player.x / T).toFixed(1)}, ${(e.player.y / T).toFixed(1)} on the way to ${x}`)
        await h.leap(key, { run: 60, up: 560 }); stuck = 0
      }
      throw new Error(`could not walk to ${x}: ${JSON.stringify(await pos())}`)
    },
    /** Jump, then steer. */
    async leap(key, { run = 0, up = 560 } = {}) {
      const off = run ? run + 10 : 120
      await keys([[0, 'down', run ? key : 'Space'], [run || 120, 'down', run ? 'Space' : key], [off + up, 'up', 'Space'], [off + up, 'up', key]])
      await until(s => s.player.grounded, { why: 'landing', every: 30 })
      await step(200)
    },
    /**
     * Up from footing to footing, from wherever the feet are. route: [y one stands on, x to leave from, key, how to leap].
     * goal: a footing, or a test of {x, y}. `go` may leave the ground in another way. Whoever misses goes on from where they land; three misses are let pass, and told.
     */
    async climb(route, goal, { misses = 3, near = 0.25, go = q => h.leap(q[2], q[3]) } = {}) {
      for (let missed = 0; ;) {
        const { x, y } = await pos()
        if (typeof goal === 'function' ? goal({ x, y }) : Math.abs(y - goal) < 0.12) return
        const q = route.find(r => Math.abs(r[0] - y) < 0.12)
        if (!q || missed > misses) throw new Error(`no way up to ${goal} (${missed} missed): ${JSON.stringify(await pos())}`)
        await h.walk(q[1], near)
        if (Math.abs((await pos()).y - y) > 0.12) { missed++; note(`slipped off ${y} at ${x.toFixed(1)}`); continue }
        await go(q)
        const to = (await pos()).y
        if (to > y - 0.3) { missed++; note(`missed the jump from ${y} at ${q[1]}: now at ${to.toFixed(1)}`) }
      }
    },
    /** Chapter 1 from its first line, past the opening. */
    async awake() { await page.evaluate(() => window.__game.start('ch01', { fresh: true })); await step(400); if ((await state()).scene === 'cinematic') await page.keyboard.press('Escape'); await until(s => s.dialogue, { why: 'Nib to speak' }); await skipTalk(); await h.settle() },
    /** Answers talk and waits until no scene holds the player. */
    async settle() { await step(150); await until(async s => { if (s.dialogue) { await skipTalk(); return false } return !s.held }, { why: 'the scene to end', max: 25_000 }); await step(100) },
    async use() { await page.keyboard.press('e'); await step(500); await page.waitForTimeout(60) },
    async read() { await until(async s => { if (s.dialogue) await skipTalk(); return s.menu.includes('reader') }, { why: 'a paper to open' }); await step(250); await page.keyboard.press('e'); await step(300); await skipTalk() },
    async openSlate() { await page.keyboard.press('t'); await step(700); await page.waitForTimeout(80); assert.ok((await state()).slate.open) },
    async close() { await page.keyboard.press('Escape'); await step(500); assert.ok(!(await state()).slate.open) },
    text: () => page.locator('textarea').inputValue(),
    /** From the page to the prompt; back with the same keys. */
    swap: async () => { await page.keyboard.press('Control+Enter'); await step(60) },
    /** Caret to the end of the first line holding `text`, with arrow keys. */
    async line(text) {
      await page.keyboard.press('Control+Home')
      const n = (await h.text()).split('\n').findIndex(l => l.includes(text))
      assert.ok(n >= 0, `no line with ${text}`)
      for (let i = 0; i < n; i++) await page.keyboard.press('ArrowDown')
      await page.keyboard.press('End')
    },
    async number(text, from, to) { await h.line(text); for (const _ of from) await page.keyboard.press('Backspace'); await page.keyboard.type(to) },
    async apply() { const s = await type('terraform apply'); assert.equal(s.slate.awaiting, 'approve'); await type('yes'); await step(400) },
  }
  return h
}

/** Title screen, opening, waking, slate and coat: up to the open door. */
export async function wake(t, k) {
  const { page, step, state, skipTalk, until, assert } = t
  await t.load({ at: t.at })
  await step(1200)
  await page.keyboard.press('Enter')
  await step(400)
  assert.equal((await state()).scene, 'cinematic')
  await page.keyboard.press('Escape')
  await until(s => s.scene === 'play' && s.dialogue, { why: 'Nib to speak' })
  await skipTalk()
  await until(s => s.keys === 'move', { why: 'the first key lesson' })
}
export async function outside(t, k) {
  const { page, step, state, skipTalk, until, assert } = t
  await wake(t, k)
  // The door stays shut for someone with neither coat nor slate, and Nib says why.
  await k.walk(20)
  await until(s => /coat/.test(s.bark ?? ''), { why: 'Nib at the door' })
  await k.walk(14.9)
  await k.use(); await k.read()
  await k.walk(17.4)
  await k.use(); await k.read(); await k.settle() // the label in the collar is read while putting it on
  const s = await state()
  assert.ok(s.wear.coat && s.wear.slate)
  assert.ok(s.lore.includes('lore.ch1.label'))
  assert.equal(s.quest, 'See what is outside.')
}
export async function toGorge(t, k) {
  await outside(t, k)
  await k.walk(24.9)
  await k.leap('ArrowRight', { up: 600 })
  await k.walk(36.4)
  await k.settle()
}

/** New Game to the end card. `at` picks the build. */
export async function chapterOne(t, { at, name = 'ch01' } = {}) {
  t.at = at
  const { page, state, step, type, output, until, shot, assert, hold } = t
  const k = hands(t)
  const show = n => shot(`${name}-${n}`)
  await outside(t, k)
  await show('02-outpost')
  await k.walk(24.9)
  await k.leap('ArrowRight', { up: 600 })
  // The vent lifts the coat up to the old telescope.
  await k.walk(33.5)
  await page.keyboard.down('Space'); await until(q => q.player.y / T < 10.4, { why: 'the updraft', every: 30 }); await page.keyboard.down('ArrowRight'); await step(450); await page.keyboard.up('ArrowRight'); await page.keyboard.up('Space')
  await step(700)
  await show('03-updraft')
  assert.ok(Math.abs((await k.pos()).y - 11) < 0.1, `up on the telescope ledge: ${JSON.stringify(await k.pos())}`)
  await page.keyboard.down('ArrowDown'); await step(80); await page.keyboard.press('Space', { delay: 60 }); await step(200); await page.keyboard.up('ArrowDown'); await step(900)
  await k.walk(36.4)
  await k.settle()
  await show('04-gorge')
  assert.equal((await state()).quest, 'There is a page about a bridge.')
  assert.ok(await page.evaluate(() => window.__game.game.ui.logLines.some(l => /Not a splinter/.test(l.text))), 'everyone hears about the sockets')

  // Four planks across twelve tiles: the mistake most people make first.
  await k.openSlate()
  await k.swap()
  await type('terraform plan')
  assert.match(await output(), /Inconsistent dependency lock file/)
  await type('terraform init')
  assert.match(await output(), /successfully initialized/)
  await type('terraform plan')
  await step(900)
  await show('05-hologram')
  await k.apply()
  assert.match(await output(), /1 added, 0 changed, 0 destroyed/)
  assert.ok(!(await state()).solved.includes('gorge'))
  await until(s => /third of a bridge/.test(s.bark ?? ''), { why: 'Nib on the short bridge', max: 20_000 })
  await show('06-too-short')
  await k.close()
  // Walking off the short bridge costs nothing but the walk back.
  await k.walk(43)
  await hold('ArrowRight', 700)
  await until(q => q.stats.falls >= 1 && q.player.grounded && q.player.y / T <= 20.1, { why: 'coming back from the fall' })
  await k.settle()

  await k.openSlate()
  await k.number('length', '4', '12')
  await k.swap()
  await k.apply()
  assert.match(await output(), /0 added, 1 changed, 0 destroyed/)
  let s = await state()
  assert.ok(s.solved.includes('gorge'))
  assert.equal(s.quest, null, 'nothing new is asked while the bridge has its moment')
  await until(q => /all the way/.test(q.bark ?? ''), { why: 'Nib to be glad' })
  await show('07-bridge')
  await until(q => q.quest === 'Cross.', { why: 'the next thing to do' })
  await k.close()
  await k.walk(53.4)
  await k.settle()

  // Down the ladder; a torn page; a dark tower.
  await k.walk(54.5, 0.2)
  await hold('ArrowDown', 2600)
  await k.walk(65.4)
  await k.use()
  assert.deepEqual((await state()).inventory, ['lamp'])
  await k.walk(72.6)
  await k.settle()
  await show('08-dark-tower')
  await k.openSlate()
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nresource "reach_lamp" "way" {\nsite = "way-lamp"\nbrightness = 2\n}\n')
  await k.swap()
  await k.apply()
  assert.ok(!(await state()).solved.includes('lamp'), 'a dim lamp is not enough')
  await k.swap()
  await k.number('brightness', '2', '6')
  await k.swap()
  await k.apply()
  assert.ok((await state()).solved.includes('lamp'))
  await until(q => q.quest === 'Climb.', { why: 'the way up' })
  await k.close()
  await k.settle()
  await show('09-lit-tower')

  // Leave in the middle and come back: same place, same page, same bridge.
  await page.keyboard.press('Escape'); await step(300)
  for (let i = 0; i < 12 && !/Save and leave/.test(await page.evaluate(() => document.activeElement.textContent)); i++) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await until(q => q.scene === 'title', { why: 'the title' })
  await page.reload(); await t.ready()
  await step(1200)
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Continue/)
  await page.keyboard.press('Enter')
  await until(q => q.scene === 'play' && q.fade === 0, { why: 'the chapter again' })
  await step(500)
  s = await state()
  assert.deepEqual([...s.solved].sort(), ['gorge', 'lamp'])
  assert.equal(s.sockets.find(q => q.site === 'outpost-gorge').real.length, 12)

  // Up by the moss, ledge to ledge.
  await k.climb([[26, 76.9, 'ArrowRight', { up: 430 }], [23, 78.4, 'ArrowLeft', { up: 430 }], [20, 76.6, 'ArrowRight', { up: 430 }], [17, 78.4, 'ArrowLeft', { up: 430 }], [14, 75.4, 'ArrowRight', { run: 200, up: 600 }]], 12)

  // A gap, and its page is missing.
  await k.walk(88.5); await k.settle()
  await k.walk(97.9)
  await k.settle()
  await k.use(); await step(600)
  assert.ok((await state()).slate.open, 'the dock on the ridge opens the slate')
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nresource "reach_bridge" "step" {\nsite = "ridge-step"\nlength = 7\n}\n')
  await k.swap()
  await type('terraform plan')
  await step(900)
  await show('10-ridge-plan')
  await k.apply()
  assert.ok((await state()).solved.includes('ridge'))
  await until(q => q.quest === 'To the overlook.', { why: 'the way on' })
  await k.close()

  // The big lamp is only a post until the page says otherwise.
  await k.walk(121.9)
  await k.settle()
  assert.equal((await state()).quest, 'The big lamp ought to reach its bench.')
  await k.use(); await step(600)
  assert.ok((await state()).slate.open)
  await page.keyboard.press('Control+End')
  await page.keyboard.type('\nresource "reach_lamp" "big" {\nsite = "overlook"\nbrightness = 4\n}\n')
  await k.swap()
  await k.apply()
  assert.ok(!(await state()).solved.includes('beacon'), 'the oil that is left does not reach the bench')
  await show('11a-short-of-the-bench')
  // The tower has done its work: it gives some oil back. In one run the big lamp asks a moment too early, and Nib says so.
  await k.swap()
  await k.number('brightness = 6', '6', '4')
  await page.keyboard.press('Control+End')
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowUp')
  await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.keyboard.type('6')
  await k.swap()
  await type('terraform plan'); await step(900); await show('11b-budget')
  await k.apply()
  if (!(await state()).solved.includes('beacon')) { await until(q => /Ask again/.test(q.bark ?? ''), { why: 'Nib on the oil' }); await k.apply() }
  assert.ok((await state()).solved.includes('beacon'))
  await until(q => q.quest === 'Sit down a minute.', { why: 'a moment with the lamp' })
  await k.close()
  await show('11-overlook')
  await k.walk(123.8)
  await hold('ArrowRight', 700)
  await until(q => /used to answer/.test(q.dialogue?.text ?? ''), { why: 'the last words', max: 20_000 })
  await t.skipTalk()
  await until(q => q.scene === 'cinematic', { why: 'the closing shot', every: 40 })
  await page.keyboard.press('Enter'); await page.keyboard.press('Space'); await page.keyboard.press('e')
  await step(1500)
  assert.equal((await state()).scene, 'cinematic', 'a stray key does not end the closing shot')
  await until(q => q.menu.includes('report'), { why: 'the report', max: 25_000 })
  await step(1800)
  await show('12-report')
  const report = await page.locator('.report').innerText()
  assert.match(report, /Forgotten Outpost/); assert.match(report, /Bridges: 2\.\s*Lamps: 2\.\s*Answers: 0\./); assert.match(report, /goes down into the Provider's Forest\./)
  assert.doesNotMatch(report, /applies|Validate/, 'the story has the first page to itself')
  await page.getByRole('button', { name: 'In the journal' }).click()
  assert.match(await page.locator('.report').innerText(), /applies/)
  s = await state()
  assert.ok(s.stats.falls >= 1); assert.ok(s.time > 60, 'played on the real clock')
  assert.ok(s.achievements.includes('first_light'))
  for (const c of ['init', 'plan', 'apply', 'resources']) assert.ok(s.mastery[c]?.mark >= 1, `${c} was shown`)
}
