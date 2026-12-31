// Every found piece of HCL, in every chapter, with the caret at the start and at the end of every line of every page.
import test from 'node:test'
import assert from 'node:assert/strict'
import { place, kindOf } from '../../src/ui/place.js'
import { parseHCL } from '../../src/tf/parser.js'
import { chapters, openChapter } from '../../src/content/configs/index.js'
import { loadLevels } from '../../src/content/chapters/index.js'

const levels = (await loadLevels()).filter(l => chapters[l.id])
const clean = text => parseHCL(text).diags.filter(d => d.severity === 'error').map(d => d.summary)
/** Templates leave blanks for the player to fill; filled with anything, the page has to parse. */
const filled = text => text.replace(/^(\s*[\w-]+\s*=)[ \t]*$/gm, '$1 1')
const apply = (text, e) => text.slice(0, e.from) + e.text + text.slice(e.to)
const carets = text => { const out = [0]; let at = 0; for (const l of text.split('\n')) { out.push(at, at + l.length, at + l.search(/\S|$/)); at += l.length + 1 } return [...new Set(out)] }
const piecesOf = l => ({ ...chapters[l.id].fragments })
const all = Object.assign({}, ...levels.map(piecesOf))

for (const l of levels) {
  test(`${l.id}: a piece never lands where it cannot stand`, () => {
    const pieces = l.id === 'ch08' ? { ...all, ...piecesOf(l) } : piecesOf(l)
    let tried = 0
    for (const [ws, spec] of Object.entries(chapters[l.id].workspaces)) {
      for (const [file, start] of Object.entries(spec.files)) {
        if (!file.endsWith('.tf') || clean(start).length) continue
        for (const [id, code] of Object.entries(pieces)) {
          for (const pos of carets(start)) {
            const e = place(start, pos, code)
            tried++
            if (e.say || e.elsewhere) continue // nothing changes
            const next = apply(start, e)
            const where = `${ws}/${file}, ${id}, caret at ${pos} (line ${start.slice(0, pos).split('\n').length})\n${next}`
            assert.deepEqual(clean(filled(next)), [], where)
            assert.equal(next.slice(e.land[0], e.land[0] + e.land[1].length), e.land[1], `lands where it says: ${where}`)
          }
        }
      }
    }
    assert.ok(!Object.keys(pieces).length || tried)
  })
}

test('ch02: from every caret on the starting page the stamp gives a page that init accepts', () => {
  const code = chapters.ch02.fragments.maker
  const start = chapters.ch02.workspaces.canopy.files['main.tf']
  assert.equal(kindOf(code), 'maker')
  for (let pos = 0; pos <= start.length; pos++) {
    const e = place(start, pos, code)
    assert.ok(!e.say && !e.elsewhere, `caret at ${pos}`)
    const s = openChapter('ch02')
    s.ws.canopy.setFile('main.tf', apply(start, e))
    const r = s.ws.canopy.run('terraform init')
    assert.ok(r.ok, `caret at ${pos}: ${r.diagnostics.map(d => d.summary)}\n${apply(start, e)}`)
  }
})

test('a loose argument goes into the block at the caret, once; a value only replaces a value', () => {
  const page = 'resource "reach_lamp" "hall" {\n  for_each = var.crew\n\n  site = each.key\n}\n'
  const each = chapters.ch04.fragments.each
  const tags = chapters.ch04.fragments.tags
  assert.match(place(page, page.indexOf('site'), each).say, /already/)
  assert.match(place(page, page.length, each).say, /inside a block/)
  assert.match(place(page, page.indexOf('site'), tags).say, /value/)
  assert.match(apply(page, place(page, page.indexOf('var.crew'), tags)), /for_each = \{\n    isolde = 4\n/)
})
