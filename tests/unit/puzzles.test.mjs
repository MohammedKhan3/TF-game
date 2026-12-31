// Every puzzle of the game, played in the real simulator: starts unsolved, has several real solutions, wrong answers
// tell the player something and never block, and the chapter can be played from first to last puzzle.
import test from 'node:test'
import assert from 'node:assert/strict'
import { chapters, openChapter, saveChapter } from '../../src/content/configs/index.js'
import { at, peek } from '../../src/content/configs/geometry.js'
import { ending, sectors, TOWN } from '../../src/content/configs/ch08.js'
import { correction } from '../../src/content/configs/ch05.js'
import { who } from '../../src/content/configs/ch04.js'
import { createRegistry, lockedVersion } from '../../src/content/provider.js'
import { fmt, parseHCL } from '../../src/tf/index.js'

const text = r => r.lines.map(l => l.text).join('\n')
/** Plays one solution or mistake. '>x' answers a prompt; '=copy-main-id' is the player copying an id out of state. */
function play(s, p, step) {
  step.before?.(s)
  const ws = s.ws[p.ws]
  for (const [f, t] of Object.entries(step.files ?? {})) ws.setFile(f, t)
  const results = []
  for (const cmd of step.run) {
    if (cmd === '=copy-main-id') { ws.setFile('main.tf', ws.files['main.tf'].replace('"mn-0061"', `"${at(s.cloud, 'reach_main', 'feeder').id}"`)); continue }
    if (cmd.startsWith('=')) { for (const [f, t] of Object.entries(chapters[s.id].pages[cmd.slice(1)])) ws.setFile(f, t); continue }
    const line = cmd.replace('$STAIR', () => at(s.cloud, 'reach_stair', 'reading-room').id)
    results.push(line.startsWith('>') ? ws.answer(line.slice(1)) : ws.run(line))
  }
  return { results, out: results.map(text).join('\n') }
}
function solve(s, p, sol) {
  const { results, out } = play(s, p, sol)
  const bad = results.filter(r => !r.ok && !r.prompt)
  assert.equal(bad.length, sol.refused ?? 0, `"${sol.name}" had failing commands:\n${bad.map(text).join('\n')}`)
  assert.equal(p.goal(s), true, `"${sol.name}" does not reach the goal:\n${out}`)
}
/** The chapter as the player finds it when puzzle n begins (first solutions of all required puzzles before it). */
function reach(id, n) {
  const s = openChapter(id)
  const { puzzles } = chapters[id]
  for (const p of puzzles.slice(0, n)) if (!p.optional) { p.begin?.(s); solve(s, p, p.solutions[0]) }
  puzzles[n].begin?.(s)
  return s
}

for (const [id, def] of Object.entries(chapters)) {
  def.puzzles.forEach((p, n) => {
    test(`${id}/${p.id}: starts unsolved, and has at least two solutions`, () => {
      assert.equal(p.goal(reach(id, n)), false)
      assert.ok(p.solutions.length >= 2)
    })
    for (const sol of p.solutions) test(`${id}/${p.id} solution: ${sol.name}`, () => solve(reach(id, n), p, sol))
    for (const m of p.mistakes) {
      test(`${id}/${p.id} mistake: ${m.name}`, () => {
        const s = reach(id, n)
        const { out } = play(s, p, m)
        assert.match(out, m.expect)
        assert.equal(p.goal(s), false, `the mistake solves the puzzle:\n${out}`)
        if (m.recover) play(s, p, m.recover)
        // Recover forward, without a reset: the second attempt is a complete answer on top of the wreckage.
        const sol = p.solutions[0]
        const retry = () => play(s, p, { ...sol, run: sol.run.includes('terraform apply') ? sol.run : [...new Set(['terraform init', ...sol.run])] })
        let last = retry()
        if (!p.goal(s)) last = retry() // a second apply is allowed, as with real partial failures
        assert.equal(p.goal(s), true, `not recoverable:\n${last.out}`)
      })
    }
  })
  test(`${id}: plays through in order, and survives save and load after every puzzle`, () => {
    let s = openChapter(id)
    for (const p of def.puzzles) {
      if (p.optional) continue
      p.begin?.(s)
      s = openChapter(id, JSON.parse(JSON.stringify(saveChapter(s))))
      assert.equal(p.goal(s), false, p.id)
      solve(s, p, p.solutions[0])
    }
  })
  test(`${id}: pages are in canonical format`, () => {
    const files = [...Object.values(def.workspaces).map(w => w.files), ...def.puzzles.flatMap(p => p.solutions.map(x => x.files ?? {}))]
    for (const f of files) for (const [name, t] of Object.entries(f)) if (!parseHCL(t).diags.length) assert.equal(fmt(t), t, `${id} ${name}`)
  })
}

test('looking (peek) never changes anything', () => {
  const s = openChapter('ch05')
  const before = JSON.stringify(saveChapter(s))
  peek(s, 'archive', 'terraform apply -auto-approve -lock=false')
  peek(s, 'reading', 'terraform apply -auto-approve')
  assert.equal(JSON.stringify(saveChapter(s)), before)
})
test('ch01: a finished bridge needs nothing more', () => {
  const s = reach('ch01', 1)
  assert.match(text(s.ws.outpost.run('terraform plan')), /No changes/)
})
test('ch01: next/ refuses until its module is found, and its object is real', () => {
  const s = openChapter('ch01')
  assert.equal(s.cloud.list('reach_caretaker').length, 1)
  assert.equal(s.ws.next.run('terraform plan').ok, false)
  assert.equal(s.ws.next.run('terraform init').ok, false)
})
test('ch02: hard-coded aim does not follow the beacon, a lookup does', () => {
  for (const [n, follows] of [[0, true], [1, false]]) {
    const s = reach('ch02', 3)
    const p = chapters.ch02.puzzles[3]
    solve(s, p, p.solutions[n])
    s.cloud.mutate('bcn-east-fog', { bearing: 80 })
    s.ws.canopy.run('terraform apply -auto-approve')
    assert.equal(p.goal(s), follows)
  }
})
test('ch04: the plan shows who is disturbed', () => {
  const p = chapters.ch04.puzzles[0]
  const kept = sol => { const s = reach('ch04', 0); const a = who(s); solve(s, p, sol); const b = who(s); return Object.keys(a).filter(k => a[k] === b[k]).length }
  assert.deepEqual(p.solutions.map(kept), [0, 7, 2], 'for_each: all rebuilt; for_each + moved: nobody moved; count over a list: all after the gap')
})
test('ch04: swapping one key leaves the others alone', () => {
  const s = reach('ch04', 2)
  const a = who(s)
  solve(s, chapters.ch04.puzzles[2], chapters.ch04.puzzles[2].solutions[0])
  const b = who(s)
  for (const n of ['isolde', 'maud', 'orrin']) assert.equal(a[n], b[n])
})
test('ch05: the Correction drops an uncorrected stair, and leaves a true page alone', () => {
  const s = openChapter('ch05')
  correction(s)
  assert.equal(at(s.cloud, 'reach_stair', 'reading-room').rise, 4)
  const t = reach('ch05', 1)
  correction(t)
  assert.equal(at(t.cloud, 'reach_stair', 'reading-room').rise, 7)
})
test('ch06: scaffolds fold crown first', () => {
  const s = reach('ch06', 2)
  const [r] = play(s, chapters.ch06.puzzles[2], chapters.ch06.puzzles[2].solutions[1]).results
  assert.deepEqual(r.steps.map(x => x.name), ['crown', 'deck', 'footing'])
})
test('ch07: moved blocks keep every tower standing', () => {
  const s = openChapter('ch07')
  const [, r] = play(s, chapters.ch07.puzzles[0], chapters.ch07.puzzles[0].solutions[1]).results
  assert.deepEqual([...new Set(r.steps.map(x => x.action))], ['update'])
})
test('ch08: Thole\'s old record would build a second town on the first; 2.x refuses', () => {
  const s = openChapter('ch08')
  assert.equal(lockedVersion(s.ws.record.files['.terraform.lock.hcl'], 'farrow/reach'), '1.4.0')
  const r = peek(s, 'record')
  assert.equal(r.plan.summary.add, 2)
  s.ws.record.run('terraform apply -auto-approve') // what he was about to do, on a world we throw away
  assert.equal(s.cloud.list('reach_settlement').length, 2)
})
test('ch08: endings are read from the applied book', () => {
  const p = chapters.ch08.puzzles[1]
  const ends = p.solutions.map(x => { const s = reach('ch08', 1); assert.equal(ending(s), null); solve(s, p, x); return ending(s) })
  assert.deepEqual(ends, ['data', 'import', 'data'])
})
test('ch08: one more course by hand is safe either way, and the town cannot be destroyed', () => {
  const p = chapters.ch08.puzzles[1]
  const s = reach('ch08', 1)
  solve(s, p, p.solutions[1])
  chapters.ch08.events.oneMoreCourse(s)
  assert.equal(p.goal(s), true)
  assert.match(text(s.ws.core.run('terraform plan')), /15 -> 14/)
  s.ws.core.run('terraform destroy -auto-approve')
  assert.equal(s.cloud.get(TOWN).attrs.households, 37)
  assert.equal(sectors.lamps(s), false)
  solve(s, p, { name: 'again', files: p.solutions[1].files, run: ['terraform apply -auto-approve'] })
})
test('the world is built mains first, bridge last', () => {
  const s = reach('ch08', 1)
  const { results } = play(s, chapters.ch08.puzzles[1], chapters.ch08.puzzles[1].solutions[0])
  const wave = Object.fromEntries(results.at(-1).steps.map(x => [`${x.type}.${x.name}`, x.wave]))
  assert.ok(wave['reach_weir.lake'] < wave['reach_main.trunk'] && wave['reach_main.trunk'] < wave['reach_gate.ring'] && wave['reach_gate.ring'] < wave['reach_bridge.home'])
})
test('provider registry: every type of the story bible exists', () => {
  const r = createRegistry()
  for (const t of ['bridge', 'lamp', 'cistern', 'lift', 'stair', 'pump', 'scaffold', 'tower', 'gate', 'weir', 'main', 'settlement', 'caretaker']) assert.ok(r['farrow/reach'].resources[`reach_${t}`], t)
  for (const t of ['mast', 'relay']) assert.ok(r['vane/signal'].resources[`signal_${t}`], t)
  assert.ok(r['vane/signal'].dataSources.signal_beacon && r['farrow/reach'].dataSources.reach_settlement)
})
