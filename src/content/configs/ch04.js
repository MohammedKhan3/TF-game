// Broken Blueprint Factory: count and for_each.
import { APPLY, INIT, needs, past, REACH } from './common.js'
import { at, lit, settled } from './geometry.js'

const head = `# Lamp line. Do not lean on it.\n\n${needs(REACH)}`
const LINE = `
resource "reach_lamp" "line" {
  count = 8

  site       = "hook-\${count.index + 1}"
  brightness = 3
}
`
const lineEach = (keys, extra = '') => `
resource "reach_lamp" "line" {
  for_each = ${keys}

  site       = "hook-\${each.key}"
  brightness = 3
}
${extra}`
const seven = '["1", "2", "4", "5", "6", "7", "8"]'
const moves = [1, 2, 4, 5, 6, 7, 8].map(n => `
moved {
  from = reach_lamp.line[${n - 1}]
  to   = reach_lamp.line["${n}"]
}
`).join('')
const hall = (names, body = 'each.value', key = 'each.key') => `
resource "reach_lamp" "hall" {
  for_each = ${names}

  site       = ${key}
  brightness = ${body}
}
`
const people = o => `{\n${Object.entries(o).map(([k, v]) => `    ${k.padEnd(6)} = ${v}`).join('\n')}\n  }`
const NEED = { isolde: 4, maud: 3, orrin: 7, piet: 5 }
const NEXT = { isolde: 4, maud: 3, orrin: 7, tamsin: 6 }
const allLit = (s, need) => Object.entries(need).every(([n, b]) => lit(s.cloud, n, b))
const line = head + LINE
const FOUND = `${head}
variable "crew" {
  type    = list(string)
  default = ["maud", "orrin", "piet", "isolde"]
}
${hall('var.crew', 5)}`
const hallPage = (map, more = '') => ({ 'main.tf': `${head}${hall(people(map))}${more}` })

/** Lamp ids by site: compare before and after to see who was disturbed. */
export const who = s => Object.fromEntries(s.cloud.list('reach_lamp').map(o => [o.attrs.site, o.id]))

export default {
  sites: [
    ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ name: `hook-${n}`, kind: 'hook', span: 3 })),
    ...Object.entries({ ...NEED, tamsin: 6 }).map(([name, span]) => ({ name, kind: 'hook', span })),
  ],
  seeds(cloud) { cloud.seed('reach_store', { timber: 0, oil: 44 }, 'store-factory') }, // 24 for the line, 20 for the hall
  workspaces: { line: { files: { 'main.tf': line } }, hall: { files: { 'main.tf': FOUND } } },
  history(s) { past(s.ws.line, INIT, APPLY) },
  events: { /** The shift bell. */ bell: s => s.ws.line.run(APPLY) },
  fragments: { each: 'for_each = toset([])\n', tags: `${people(NEED)}\n` },
  puzzles: [
    {
      id: 'row', ws: 'line', // It must also survive the shift bell, which applies the page as written.
      goal: s => settled(s, 'line') && !at(s.cloud, 'reach_lamp', 'hook-3') && [1, 2, 4, 5, 6, 7, 8].every(n => lit(s.cloud, `hook-${n}`, 3)),
      solutions: [
        { name: 'hang each by its own key', files: { 'main.tf': head + lineEach(`toset(${seven})`) }, run: [APPLY] },
        { name: 'same, and tell the book who moved where', files: { 'main.tf': head + lineEach(`toset(${seven})`, moves) }, run: [APPLY] },
        { name: 'keep counting, over a list of hooks', files: { 'main.tf': `${head}
locals {
  hooks = [1, 2, 4, 5, 6, 7, 8]
}
${LINE.replace('count = 8', 'count = length(local.hooks)').replace('count.index + 1', 'local.hooks[count.index]')}` }, run: [APPLY] },
      ],
      mistakes: [
        { name: 'pull one: count = 7', files: { 'main.tf': line.replace('count = 8', 'count = 7') }, run: [APPLY], expect: /1 destroyed/ },
        { name: 'destroy only number three', run: ["terraform destroy -auto-approve -target 'reach_lamp.line[2]'", 'terraform plan'], expect: /reach_lamp\.line\[2\] will be created/ },
        { name: 'a list for for_each', files: { 'main.tf': head + lineEach(seven) }, run: ['terraform validate'], expect: /Invalid for_each argument/ },
        { name: 'count and for_each together', files: { 'main.tf': head + lineEach(`toset(${seven})`).replace('  for_each', '  count    = 7\n  for_each') }, run: ['terraform validate'], expect: /Invalid combination of "count" and "for_each"/ },
        { name: 'count.index left behind', files: { 'main.tf': head + lineEach(`toset(${seven})`).replace('each.key', 'count.index') }, run: ['terraform validate'], expect: /count/ },
      ],
    },
    {
      id: 'names', ws: 'hall', goal: s => allLit(s, NEED),
      solutions: [
        { name: 'a map: name to brightness', files: hallPage(NEED), run: [INIT, APPLY] },
        { name: 'a set of names, one exception', files: { 'main.tf': head + hall('toset(["isolde", "maud", "orrin", "piet"])', 'each.key == "orrin" ? 7 : each.key == "maud" ? 3 : 5') }, run: [INIT, APPLY] },
        { name: 'keep the list, look the figures up', files: { 'main.tf': FOUND.replace('= var.crew', '= toset(var.crew)').replace('brightness = 5', 'brightness = lookup({ orrin = 7, maud = 3 }, each.key, 5)') }, run: [INIT, APPLY] },
      ],
      mistakes: [
        { name: 'page as found', run: [INIT, 'terraform plan'], expect: /Invalid for_each argument/ },
        { name: 'everybody at five', files: { 'main.tf': FOUND.replace('= var.crew', '= toset(var.crew)') }, run: [INIT, APPLY], expect: /4 added/ },
        { name: 'everybody at seven', files: { 'main.tf': FOUND.replace('= var.crew', '= toset(var.crew)').replace('brightness = 5', 'brightness = 7') }, run: [INIT, APPLY], expect: /NotEnoughInStore/ },
        { name: 'hung by hook number', files: { 'main.tf': head + hall(people(NEED), 'each.value', '"hook-${each.key}"') }, run: [INIT, APPLY], expect: /SiteNotSurveyed/ },
      ],
    },
    {
      id: 'order', ws: 'hall', goal: s => allLit(s, NEXT) && !at(s.cloud, 'reach_lamp', 'piet'),
      solutions: [
        { name: 'swap one key', files: hallPage(NEXT), run: [APPLY] },
        { name: 'ask the worn hook how far it must reach', files: hallPage({ ...NEXT, tamsin: 'data.reach_site.tamsin.span' }, '\ndata "reach_site" "tamsin" {\n  name = "tamsin"\n}\n'), run: [APPLY] },
      ],
      mistakes: [
        { name: 'adding without taking piet down', files: hallPage({ ...NEXT, piet: 5 }), run: [APPLY], expect: /NotEnoughInStore/ },
        { name: 'piet\'s old brightness', files: hallPage({ ...NEXT, tamsin: 5 }), run: [APPLY], expect: /1 added/ },
        { name: 'keeping the key, renaming the hook', files: { 'main.tf': head + hall(people(NEED), 'each.value', 'each.key == "piet" ? "tamsin" : each.key') }, run: ['terraform plan'], expect: /forces replacement/ },
      ],
    },
  ],
}
