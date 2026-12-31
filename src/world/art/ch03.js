// Variable Vault: a section through a building that is the same on both sides. The far walls (vaultWall), and what hangs on them.
import { TAU, TILE, alpha, dot, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { mural, touches } from './mural.js'
import { defineProp } from './props.js'

export const GOLD = '#d9b44a'
const CREAM = '#efe6d2'
const STONE = '#40305c'
const DEEP = '#140b22'
const T = TILE
const metal = (g, y0, y1, c = GOLD) => linear(g, 0, y0, 0, y1, [shade(c, 0.3), c, shade(c, -0.6)])
const across = (g, x0, x1, c = GOLD) => linear(g, x0, 0, x1, 0, [shade(c, -0.55), shade(c, 0.25), c, shade(c, -0.6)])
const engrave = (g, text, x, y, size, c = GOLD, a = 0.85, face = 'Georgia, serif') => { g.font = `600 ${size}px ${face}`; g.textAlign = 'center'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(text, x, y + 1.4); g.fillStyle = alpha(c, a); g.fillText(text, x, y) }

/** Ashlar: courses of large stones, hardly different from each other. */
function ashlar(g, a, x, y, w, h, c, course = 40, brick = 88) {
  const r = rng(`ash${x},${y}`)
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = linear(g, 0, y, 0, y + h, [shade(c, -0.12), shade(c, -0.34), shade(c, -0.5)]); g.fillRect(x, y, w, h)
  for (let j = 0, row = 0; j < h; j += course, row++) for (let i = -(row % 2) * brick / 2; i < w; i += brick) {
    const k = r()
    if (!touches(a, x + i, y + j, brick, course, 4)) continue
    g.fillStyle = k < 0.5 ? `rgba(0,0,0,${k * 0.16})` : `rgba(255,236,214,${(k - 0.5) * 0.07})`; g.fillRect(x + i, y + j, brick, course)
    g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x + i, y + j, brick, 1.4); g.fillRect(x + i, y + j, 1.4, course)
    g.fillStyle = 'rgba(255,240,220,.05)'; g.fillRect(x + i + 1.4, y + j + 1.4, brick - 2, 1)
  }
  g.restore()
}
/** A fluted column from y0 down to y1, with a brass collar. */
function column(g, x, y0, y1, w = 40) {
  g.fillStyle = linear(g, x - w / 2, 0, x + w / 2, 0, [shade(STONE, -0.6), shade(STONE, 0.1), shade(STONE, 0.24), shade(STONE, -0.2), shade(STONE, -0.65)]); g.fillRect(x - w / 2, y0, w, y1 - y0)
  for (let i = 1; i < 6; i++) { g.fillStyle = `rgba(0,0,0,${0.16 + (i > 3 ? 0.08 : 0)})`; g.fillRect(x - w / 2 + i * w / 6, y0 + 26, 1.6, y1 - y0 - 52) }
  for (const [y, h, e] of [[y0, 12, 14], [y0 + 12, 8, 8], [y1 - 20, 8, 7], [y1 - 12, 12, 13]]) { g.fillStyle = linear(g, 0, y, 0, y + h, [shade(STONE, 0.2), shade(STONE, -0.45)]); g.fillRect(x - w / 2 - e, y, w + e * 2, h) }
  g.fillStyle = metal(g, y0 + 21, y0 + 26); g.fillRect(x - w / 2 - 2, y0 + 21, w + 4, 5)
}
/** One town's dial. v 0..1; name on a brass plate, or four screw holes where a plate was. */
export function dial(g, x, y, r, v, name, o = {}) {
  g.fillStyle = radial(g, x, y, r * 1.5, [[0, 'rgba(0,0,0,.5)'], [0.7, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]); dot(g, x, y + 3, r * 1.4)
  g.fillStyle = across(g, x - r, x + r); dot(g, x, y, r)
  g.fillStyle = radial(g, x - r * 0.2, y - r * 0.25, r, [shade('#cbb98f', 0.1), '#a68d5c', '#5b4730']); dot(g, x, y, r * 0.87)
  g.strokeStyle = '#33251c'
  for (let i = 0; i <= 14; i++) { const q = Math.PI * (0.8 + 1.4 * i / 14); const l = i % 7 === 0 ? 0.24 : 0.12; g.lineWidth = i % 7 === 0 ? 1.8 : 1; line(g, x + Math.cos(q) * r * 0.78, y + Math.sin(q) * r * 0.78, x + Math.cos(q) * r * (0.78 - l), y + Math.sin(q) * r * (0.78 - l)) }
  if (!o.bare) { const q = Math.PI * (0.8 + 1.4 * v); g.strokeStyle = '#7a2418'; g.lineWidth = Math.max(1.6, r * 0.055); g.lineCap = 'round'; line(g, x - Math.cos(q) * r * 0.2, y - Math.sin(q) * r * 0.2, x + Math.cos(q) * r * 0.68, y + Math.sin(q) * r * 0.68) }
  g.fillStyle = '#33251c'; dot(g, x, y, r * 0.09); g.fillStyle = shade(GOLD, 0.3); dot(g, x - 0.6, y - 0.6, r * 0.05)
  g.strokeStyle = 'rgba(255,246,220,.3)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r * 0.93, 3.7, 5.2); g.stroke()
  if (name === undefined) return
  const w = o.plate ?? r * 1.9
  const py = y + r + 8
  if (name === null) { // taken off the wall: a paler patch and the holes
    g.fillStyle = 'rgba(239,230,210,.1)'; g.fillRect(x - w / 2, py, w, 15); g.fillStyle = '#08040e'; for (const [dx, dy] of [[4, 3], [w - 4, 3], [4, 12], [w - 4, 12]]) dot(g, x - w / 2 + dx, py + dy, 1.7)
  } else { g.fillStyle = metal(g, py, py + 15); g.fillRect(x - w / 2, py, w, 15); g.fillStyle = '#2a1c10'; g.font = `600 ${Math.min(9.5, w / name.length * 1.35)}px Georgia, serif`; g.textAlign = 'center'; g.fillText(name, x, py + 11); g.fillStyle = 'rgba(0,0,0,.5)'; dot(g, x - w / 2 + 3, py + 7.5, 1); dot(g, x + w / 2 - 3, py + 7.5, 1) }
}
/** Heights above the vault's own zero, cut into the wall of a basin. */
function staff(g, x, floor, side) {
  for (let s = floor; s <= 12; s++) {
    const y = (34 - s) * T
    g.fillStyle = alpha(GOLD, s % 5 === 0 ? 0.95 : 0.6); g.fillRect(side > 0 ? x : x - (s % 5 === 0 ? 18 : 11), y - 1, s % 5 === 0 ? 18 : 11, 2)
    if (s < 12) for (let i = 1; i < 4; i++) { g.fillStyle = alpha(GOLD, 0.25); g.fillRect(side > 0 ? x : x - 6, y - i * T / 4, 6, 1) }
    g.font = '600 11px Georgia, serif'; g.textAlign = side > 0 ? 'left' : 'right'; g.fillStyle = alpha(CREAM, 0.8); g.fillText(String(s), x + side * (s % 5 === 0 ? 22 : 15), y + 4)
  }
}
const TOWNS = [['MILL RACE', 0.35], ['LOW FERRY', 0.7], ['HARROW', 0.2], ['BELL YARD', 0.55]]
/** The rooms, in tiles: [x, y, w, h, colour]. */
const ROOMS = [[1, 10, 62, 12, STONE], [28, 6, 8, 5, '#5a4378'], [14, 22, 8, 12, '#2e3a55'], [28, 22, 8, 10, '#2e3a55'], [42, 22, 8, 13, '#2e3a55'], [0, 24, 14, 2, '#574068'], [22, 25, 6, 2, '#33304e'], [36, 25, 6, 2, '#33304e'], [22, 29, 6, 2, '#2b2c48'], [36, 29, 6, 2, '#2b2c48'], [50, 25, 13, 2, '#5a4378'], [50, 29, 13, 2, '#4d3a58']]
const BASINS = [[14, 22, 34, 0, 'WEST', '0'], [28, 22, 32, 2, 'CENTRE', '+2'], [42, 22, 35, -1, 'EAST', '\u22121']]

function wall(g, a) {
  const see = (x, y, w, h, m = 60) => touches(a, x * T, y * T, w * T, h * T, m)
  // Everything that is not a room is the hill the vault was cut into.
  g.fillStyle = linear(g, 0, 0, 0, 40 * T, ['#1b1029', DEEP, '#0c0616']); g.fillRect(a.x, a.y, a.w, a.h)
  if (a.y < 10 * T) { const r = rng('strata'); for (let i = 0; i < 26; i++) { const y = r() * 9.4 * T; const x = r() * 64 * T; g.fillStyle = `rgba(150,120,190,${r.range(0.02, 0.06)})`; g.fillRect(x - 160, y, r.range(120, 420), r.range(1, 5)) } }
  for (const [x, y, w, h, c] of ROOMS) if (see(x, y, w, h, 4)) ashlar(g, a, x * T, y * T, w * T, h * T, c, h < 3 ? 32 : 40, h < 3 ? 64 : 88)
  // The nave: columns, arches, a dial for every town, and the sentence that runs round the whole building.
  if (see(1, 10, 62, 12)) {
    g.fillStyle = linear(g, 0, 10 * T, 0, 22 * T, ['rgba(6,2,14,.6)', 'rgba(6,2,14,0)', 'rgba(6,2,14,0)', 'rgba(6,2,14,.4)']); g.fillRect(T, 10 * T, 62 * T, 12 * T)
    for (const side of [-1, 1]) {
      const X = d => (32 + side * d) * T // distance from the axis, in tiles
      for (let i = 0; i < 4; i++) {
        const x = X(8 + i * 6 + 0)
        const mid = X(11 + i * 6)
        if (!touches(a, Math.min(x, mid) - 110, 10 * T, 300, 12 * T)) continue
        // Blind arch between two columns
        g.fillStyle = 'rgba(8,3,18,.42)'; g.beginPath(); g.moveTo(mid - 66, 20.6 * T); g.lineTo(mid - 66, 14.9 * T); g.arc(mid, 14.9 * T, 66, Math.PI, 0); g.lineTo(mid + 66, 20.6 * T); g.closePath(); g.fill()
        g.strokeStyle = alpha(GOLD, 0.35); g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(255,240,220,.06)'; g.lineWidth = 7; g.beginPath(); g.arc(mid, 14.9 * T, 74, Math.PI, 0); g.stroke()
        const [name, v] = TOWNS[i]
        dial(g, mid, 15.5 * T, 40, side < 0 ? v : 1 - v, side < 0 ? name : ['ORCHARD END', 'SALT STAIR', 'GREAT TARN', 'FAR HARROW'][i])
        // Pigeonholes full of requests under each dial
        for (let q = 0; q < 6; q++) for (let p = 0; p < 2; p++) { const px = mid - 48 + q * 16; const py = 18.2 * T + p * 24; g.fillStyle = '#0c0616'; g.fillRect(px, py, 14, 21); const n = (q * 7 + p * 3 + i * 5 + (side < 0 ? 1 : 0)) % 6; for (let z = 0; z < n; z++) { g.fillStyle = z % 2 ? '#b9a98a' : '#8f7f69'; g.fillRect(px + 1.5, py + 19 - z * 3, 11, 2) } }
      }
      for (let i = 0; i < 5; i++) { const x = X(8 + i * 6 - (i ? 0 : -0.4)); if (i && touches(a, x - 50, 10 * T, 100, 12 * T)) column(g, x, 10 * T + 44, 22 * T, 38) }
    }
    // Frieze
    g.fillStyle = linear(g, 0, 10 * T, 0, 10 * T + 46, [shade(STONE, 0.1), shade(STONE, -0.35)]); g.fillRect(T, 10 * T, 62 * T, 46)
    g.fillStyle = metal(g, 10 * T + 42, 10 * T + 47); g.fillRect(T, 10 * T + 42, 62 * T, 5); g.fillStyle = alpha(GOLD, 0.5); g.fillRect(T, 10 * T + 7, 62 * T, 1.6)
    for (const [t, x] of [['EVERY TOWN', 6], ['HAS ITS FIGURES', 13.6], ['EVERY FIGURE', 21.4], ['WAS SOMEBODY\u2019S ANSWER', 45], ['WRITTEN DOWN', 52.6], ['BEFORE IT WAS BUILT', 59]]) engrave(g, t, x * T, 10 * T + 31, 13, GOLD, 0.7)
  }
  // Under the dome: the great dial of the vault, which nobody has read for years.
  if (see(26, 5, 12, 18)) {
    const x = 32 * T
    g.fillStyle = radial(g, x, 9.4 * T, 190, [[0, 'rgba(217,180,74,.32)'], [0.5, 'rgba(120,80,160,.18)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(28 * T, 6 * T, 8 * T, 9 * T)
    for (let i = 0; i < 9; i++) { const q = Math.PI + Math.PI * (i + 0.5) / 9; g.strokeStyle = alpha(GOLD, 0.22); g.lineWidth = 2; line(g, x, 10 * T, x + Math.cos(q) * 126, 10 * T + Math.sin(q) * 126) }
    g.strokeStyle = alpha(GOLD, 0.6); g.lineWidth = 3; g.beginPath(); g.arc(x, 10 * T, 126, Math.PI, 0); g.stroke()
    dial(g, x, 14.6 * T, 74, 9 / 14, undefined)
    g.font = '600 13px Georgia, serif'; g.fillStyle = '#33251c'; g.textAlign = 'center'; for (const [n, i] of [['0', 0], ['7', 7], ['14', 14]]) { const q = Math.PI * (0.8 + 1.4 * i / 14); g.fillText(n, x + Math.cos(q) * 40, 14.6 * T + Math.sin(q) * 40 + 4) }
    g.fillStyle = metal(g, 17.3 * T, 17.3 * T + 18); g.fillRect(x - 74, 17.3 * T, 148, 18); g.fillStyle = '#2a1c10'; g.font = '600 11px Georgia, serif'; g.fillText('HEIGHT OF THE WEIR', x, 17.3 * T + 13)
  }
  // Basins: tide marks, the ruler on both walls, the height of the floor.
  for (const [x, y0, y1, f, name, n] of BASINS) {
    if (!see(x, y0, 8, y1 - y0)) continue
    g.fillStyle = linear(g, 0, y0 * T, 0, y1 * T, ['rgba(20,60,80,0)', 'rgba(20,70,84,.35)', 'rgba(6,22,34,.6)']); g.fillRect(x * T, y0 * T, 8 * T, (y1 - y0) * T)
    const r = rng(name); for (let i = 0; i < 26; i++) { const px = x * T + r() * 8 * T; const py = (y0 + 1) * T + r() * (y1 - y0 - 2) * T; g.strokeStyle = `rgba(160,220,210,${r.range(0.02, 0.09)})`; g.lineWidth = r.range(1, 3); line(g, px, py, px, py + r.range(20, 90)) }
    for (const d of [2, 6]) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect((x + d) * T - 5, y0 * T, 10, (y1 - y0) * T); g.fillStyle = 'rgba(217,180,74,.16)'; g.fillRect((x + d) * T - 1, y0 * T, 2, (y1 - y0) * T) } // pontoon rails
    if (f === 2) staff(g, (x + 8) * T, f, -1); else staff(g, x * T, f, 1) // the other wall has the ladder
    const cx = (x + 4) * T
    engrave(g, name, cx, (y0 + 0.9) * T, 14, GOLD, 0.75)
    engrave(g, n, cx, (y0 + 2.5) * T, 44, GOLD, 0.8); engrave(g, 'FLOOR', cx, (y0 + 3.2) * T, 11, CREAM, 0.6); engrave(g, `${name.toLowerCase()}-cistern`, cx, (y0 + 1.35) * T, 11, CREAM, 0.65, 'ui-monospace, Menlo, monospace')
    g.fillStyle = metal(g, y1 * T - 7, y1 * T); g.fillRect(x * T, y1 * T - 5, 8 * T, 5)
  }
  // The settings wall: small dials shoulder to shoulder, and one entry that matters.
  if (see(0, 24, 14, 2)) {
    const y = 24.95 * T
    for (const [x, v, n] of [[1.5, 0.3, 'OIL'], [5.95, 0.62, 'BELLS'], [8.1, 0.4, 'TIDES'], [12.45, 0.8, 'MISC.']]) dial(g, x * T, y - 6, 15, v, n, { plate: 40 })
    const [px, py] = [3.02 * T, 24.18 * T]
    g.fillStyle = metal(g, py, py + 44); rr(g, px, py, 74, 44, 2); g.fill(); g.strokeStyle = shade(GOLD, -0.5); g.lineWidth = 1; g.strokeRect(px + 3, py + 3, 68, 38)
    g.fillStyle = '#2a1c10'; g.textAlign = 'center'; g.font = '600 8px Georgia, serif'; g.fillText('THE WEIR', px + 37, py + 13); g.font = '700 25px Georgia, serif'; g.fillText('9', px + 26, py + 36)
    g.save(); g.translate(px + 54, py + 34); g.rotate(-0.12); g.font = 'italic 17px "Segoe Print", "Bradley Hand", cursive'; g.fillStyle = 'rgba(60,54,66,.75)'; g.fillText('14', 0, 0); g.restore()
    g.strokeStyle = 'rgba(240,226,190,.35)'; g.lineWidth = 5; line(g, px + 42, py + 27, px + 66, py + 31) // somebody tried to wipe it off
  }
  // Culverts and high galleries: ribs, so that the eye reads tunnels.
  for (const [x, y] of [[22, 25], [36, 25], [22, 29], [36, 29]]) if (see(x, y, 6, 2)) { for (let i = 0; i <= 6; i += 1.5) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect((x + i) * T - 4, y * T, 8, 2 * T); g.fillStyle = 'rgba(217,180,74,.14)'; g.fillRect((x + i) * T - 4, y * T, 1.4, 2 * T) } g.fillStyle = 'rgba(4,2,12,.35)'; g.fillRect(x * T, y * T, 6 * T, 2 * T) }
  // Pump room: request trays from floor to ceiling, and one dial without a name.
  if (see(50, 29, 13, 2)) {
    dial(g, 53.5 * T, 29.62 * T, 16, 0, null, { plate: 52 })
    const r = rng('trays'); for (let i = 0; i < 9; i++) { const x = (54.9 + i * 0.52 + (i > 5 ? 0.3 : 0)) * T; let y = 31 * T; const top = 29.15 * T + r() * 8; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 1, top, 15, y - top); while (y > top) { const h = r.range(2, 4); y -= h; g.fillStyle = r.pick(['#d6c8a8', '#b8a583', '#e6dcc4', '#9d8a6b', '#8a4636']); g.fillRect(x + r.range(-1.5, 1.5), y, 13, h - 0.7) } }
    // The rack of seven weights that the lever works
    for (let i = 0; i < 7; i++) { const x = (60.9 + i * 0.26) * T; g.strokeStyle = alpha(GOLD, 0.6); g.lineWidth = 1.2; line(g, x, 29 * T, x, 29.7 * T); g.fillStyle = across(g, x - 3, x + 3); rr(g, x - 3, 29.7 * T, 6, 13, 2); g.fill() }
  }
  if (see(50, 25, 13, 2)) { for (let i = 0; i < 5; i++) { const x = (52.1 + i * 2) * T; g.fillStyle = 'rgba(8,3,18,.4)'; g.beginPath(); g.moveTo(x - 24, 27 * T); g.lineTo(x - 24, 25.9 * T); g.arc(x, 25.9 * T, 24, Math.PI, 0); g.lineTo(x + 24, 27 * T); g.fill(); g.strokeStyle = alpha(GOLD, 0.3); g.lineWidth = 1.4; g.stroke() } }
}
/** Light that comes down from the dome, and water that finds its own level in the tunnels. */
function living(g, view, w) {
  const t = w.t
  g.save(); g.globalCompositeOperation = 'lighter'
  for (const [x, a, k] of [[30, 0.12, 0.07], [32, 0, 0.1], [34, -0.12, 0.07]]) { g.save(); g.translate(x * T, 6 * T); g.rotate(a + Math.sin(t * 0.17 + x) * 0.02); g.fillStyle = linear(g, 0, 0, 0, 15 * T, [alpha('#ffe6a8', k), alpha('#d9b44a', k * 0.35), alpha('#d9b44a', 0)]); poly(g, [[-12, 0], [12, 0], [58, 15 * T], [-58, 15 * T]]); g.fill(); g.restore() }
  g.restore()
  const top = n => { const s = w.sockets.find(q => q.site === n); return s?.real && s.anim?.kind !== 'delete' ? (s.anim?.kind === 'update' ? s.easedTop() : s.real.geo.top) : null }
  const tops = { w: top('west-cistern'), c: top('centre-cistern'), e: top('east-cistern') }
  for (const e of w.entities) {
    if (e.type !== 'shutter' || !e.tunnel || e.k < 0.3) continue
    const [x, y, ww, h] = e.tunnel.map(v => v * T)
    const levels = e.sides.map(s => tops[s]).filter(v => v !== null)
    if (!levels.length) continue
    const y0 = Math.max(y, Math.max(...levels))
    if (y0 > y + h - 2) continue
    g.globalAlpha = smooth((e.k - 0.3) / 0.5)
    g.fillStyle = linear(g, 0, y0, 0, y + h, [alpha('#6fd6cf', 0.5), alpha('#1b5f74', 0.78)]); g.fillRect(x, y0, ww, y + h - y0)
    g.strokeStyle = alpha('#d8fff8', 0.7); g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= ww; i += 6) g[i ? 'lineTo' : 'moveTo'](x + i, y0 + Math.sin(i * 0.07 + t * 2.1) * 1.2); g.stroke()
    g.globalAlpha = 1
  }
}
export const vaultWall = mural(wall, living)

// ---------------------------------------------------------------- things in the rooms (props: x, y = foot)
defineProp('v-sconce', (g, p, th, t) => {
  const { x, y } = p
  g.fillStyle = metal(g, y - 6, y + 10); poly(g, [[x - 5, y + 10], [x - 8, y], [x + 8, y], [x + 5, y + 10]]); g.fill(); g.fillRect(x - 1.5, y + 10, 3, 12)
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y - 7, 18 + Math.sin(t * 6 + x) * 2, '#ffd27a', 0.6); g.restore()
  g.fillStyle = '#fff0c4'; g.beginPath(); g.ellipse(x, y - 6, 3, 6 + Math.sin(t * 9 + x) * 0.8, 0, 0, TAU); g.fill()
}, { live: true, w: 40, h: 40, light: p => ({ x: p.x, y: p.y - 6, r: p.r ?? 150, color: '#ffc870', power: 0.5, flicker: 0.05, glow: 0.12 }) })
defineProp('v-chandelier', (g, p, th, t) => {
  const { x } = p
  const y = p.y + p.len
  const sw = Math.sin(t * 0.7 + x) * 1.2
  g.strokeStyle = shade(GOLD, -0.35); g.lineWidth = 2; line(g, x, p.y, x + sw, y)
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.ellipse(x + sw, y + 10, 54, 9, 0, 0, TAU); g.stroke(); g.lineWidth = 1.2; for (const d of [-50, 0, 50]) line(g, x + sw, y - 14, x + sw + d, y + 9)
  for (let i = -3; i <= 3; i++) { const cx = x + sw + i * 17; const cy = y + 10 + Math.sqrt(1 - (i / 3.4) ** 2) * 8; g.fillStyle = CREAM; g.fillRect(cx - 1.6, cy - 9, 3.2, 9); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, cx, cy - 13, 13, '#ffd27a', 0.8); g.restore() }
}, { live: true, w: 130, h: 10, below: 260, light: p => ({ x: p.x, y: p.y + p.len + 6, r: 250, color: '#ffcf80', power: 0.5, flicker: 0.03, glow: 0.1 }) })
/** A chair for visitors, still in its paper. */
defineProp('v-chair', (g, p) => {
  const { x, y } = p
  g.fillStyle = '#4a2f22'; for (const d of [-14, 11]) g.fillRect(x + d, y - 16, 4, 16); g.fillRect(x - 16, y - 52, 5, 40)
  g.fillStyle = linear(g, 0, y - 24, 0, y - 12, ['#8c3f52', '#4d1f30']); rr(g, x - 15, y - 24, 32, 11, 4); g.fill(); rr(g, x - 17, y - 56, 9, 36, 4); g.fill()
  if (p.open) return
  g.fillStyle = 'rgba(214,196,150,.82)'; poly(g, [[x - 19, y - 58], [x - 6, y - 58], [x - 5, y - 28], [x + 19, y - 26], [x + 18, y - 9], [x - 18, y - 9]]); g.fill()
  g.strokeStyle = 'rgba(110,86,50,.55)'; g.lineWidth = 1; for (const [a, b, c, d] of [[-17, -46, -7, -50], [-16, -34, -6, -30], [-8, -22, 14, -20], [2, -25, 6, -10], [-12, -20, -4, -10]]) line(g, x + a, y + b, x + c, y + d)
  g.strokeStyle = '#8a6b3a'; g.lineWidth = 1.6; line(g, x - 19, y - 18, x + 19, y - 17); line(g, x + 1, y - 27, x + 2, y - 9); g.fillStyle = CREAM; g.save(); g.translate(x + 9, y - 13); g.rotate(0.2); g.fillRect(0, 0, 13, 8); g.fillStyle = '#6b5a3c'; g.font = '6px Georgia, serif'; g.fillText('44', 3, 6.4); g.restore()
})
defineProp('v-plaque', (g, p) => {
  const { x, y } = p
  g.fillStyle = metal(g, y - 56, y - 18); rr(g, x - 38, y - 58, 76, 40, 3); g.fill(); g.strokeStyle = shade(GOLD, -0.55); g.lineWidth = 1.2; g.strokeRect(x - 34, y - 54, 68, 32)
  g.fillStyle = '#2a1c10'; g.textAlign = 'center'; for (const [i, l] of ['YEAR 61', 'A STORM', 'THE RECORD STANDS'].entries()) { g.font = `600 ${i === 1 ? 11 : 6.6}px Georgia, serif`; g.fillText(l, x, y - 45 + i * 10.4) }
})
/** Horns and pipes: Thole's way of being in a room. */
defineProp('v-pipe', (g, p) => {
  g.lineCap = 'round'; g.lineJoin = 'round'
  for (const [w, k] of [[9, -0.62], [6.4, -0.1], [2, 0.4]]) { g.strokeStyle = shade(GOLD, k); g.lineWidth = w; g.beginPath(); p.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](p.x + x * T - (w < 3 ? 1.4 : 0), p.y + y * T - (w < 3 ? 1.4 : 0))); g.stroke() }
  for (const [x, y] of p.pts.slice(1, -1)) { g.fillStyle = shade(GOLD, -0.35); dot(g, p.x + x * T, p.y + y * T, 7); g.fillStyle = shade(GOLD, 0.1); dot(g, p.x + x * T - 1, p.y + y * T - 1, 5) }
}, { box: true })
defineProp('v-inlay', (g, p) => { // the floor one is asked not to stand on
  g.fillStyle = metal(g, p.y, p.y + 5); g.fillRect(p.x, p.y, p.w, 4)
  for (let x = 0; x < p.w - 8; x += 32) { g.fillStyle = shade(GOLD, -0.2); poly(g, [[p.x + x + 4, p.y + 13], [p.x + x + 16, p.y + 7], [p.x + x + 28, p.y + 13], [p.x + x + 16, p.y + 19]]); g.fill(); g.fillStyle = alpha(CREAM, 0.5); poly(g, [[p.x + x + 11, p.y + 13], [p.x + x + 16, p.y + 10.4], [p.x + x + 21, p.y + 13], [p.x + x + 16, p.y + 15.6]]); g.fill() }
}, { box: true, z: 6 })
defineProp('v-bars', (g, p) => { // the grille between two parts of the nave
  const { x, y, w, h } = p
  g.fillStyle = '#150b22'; g.fillRect(x, y, w, h)
  for (let i = 4; i < w; i += 8) { g.fillStyle = across(g, x + i - 2.4, x + i + 2.4, shade(GOLD, -0.15)); g.fillRect(x + i - 2, y, 4.4, h) }
  for (let j = 20; j < h; j += 62) { g.fillStyle = metal(g, y + j, y + j + 7); g.fillRect(x - 3, y + j, w + 6, 7); g.fillStyle = shade(GOLD, 0.3); dot(g, x + w / 2, y + j + 3.5, 3) }
}, { box: true, z: 6 })
/** Bubbles in a sheet: what keeps a dry room dry. */
defineProp('v-curtain', (g, p, th, t, r) => {
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = linear(g, p.x - 7, 0, p.x + 7, 0, [alpha('#9ff0e6', 0), alpha('#9ff0e6', 0.2), alpha('#9ff0e6', 0)]); g.fillRect(p.x - 7, p.y - p.h, 14, p.h)
  g.strokeStyle = alpha('#d8fff8', 0.6); g.lineWidth = 1; for (let i = 0; i < 15; i++) { const k = (r() + t * r.range(0.35, 0.7)) % 1; g.beginPath(); g.arc(p.x + Math.sin(i * 2 + t * 3) * 4, p.y - k * p.h, 1 + r() * 2.2, 0, TAU); g.stroke() }
}, { live: true, w: 30, h: 70 })
/** The last door: an iris of nine leaves. Over it what it was told and what it can see. */
defineProp('v-iris', (g, p, th, t, r, w) => {
  const { x } = p
  const R = 29
  const y = p.y - 31
  p.k = (p.k ?? 0) + ((w.flags['solved:door'] ? 1 : 0) - (p.k ?? 0)) * 0.03
  g.fillStyle = across(g, x - R - 7, x + R + 7); dot(g, x, y, R + 5)
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip()
  g.fillStyle = radial(g, x, y, R * 1.2, ['#fff3cf', '#ffc870', '#8a5a34']); g.fillRect(x - R, y - R, R * 2, R * 2)
  for (let i = 0; i < 9; i++) { const q = i / 9 * TAU + p.k * 1.5; const o = R * (0.02 + p.k * 1.15); g.save(); g.translate(x, y); g.rotate(q); g.fillStyle = linear(g, 0, 0, R, R, [shade(GOLD, -0.3), shade(GOLD, -0.62), shade(GOLD, -0.2)]); poly(g, [[o, -2], [o + R * 1.3, -R * 0.5], [o + R * 1.3, R * 1.3], [o + 2, R * 0.72]]); g.fill(); g.strokeStyle = '#1b1020'; g.lineWidth = 1.2; g.stroke(); g.restore() }
  g.restore()
  g.strokeStyle = shade(GOLD, 0.35); g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, R + 3, 3.5, 5.6); g.stroke()
}, { live: true, w: 90, h: 80, light: () => null })
defineProp('v-heard', (g, p, th, t, r, w) => {
  const { x, y } = p
  const said = w.session.ws.vault.state?.outputs?.surface?.value
  const list = ['west', 'centre', 'east'].map(n => w.sockets.find(s => s.site === `${n}-cistern`)?.real?.shape.surface)
  const one = list[0] !== undefined && list.every(v => v === list[0]) ? list[0] : null
  g.fillStyle = metal(g, y - 34, y); rr(g, x - 52, y - 34, 104, 34, 3); g.fill()
  g.fillStyle = '#2a1c10'; g.font = '600 7.4px Georgia, serif'; g.textAlign = 'center'; g.fillText('STATE THE SURFACE', x, y - 25)
  for (const [d, label, v] of [[-26, 'SAID', said], [26, 'IS', one]]) { g.fillStyle = '#120a1c'; g.fillRect(x + d - 21, y - 21, 42, 17); g.font = '700 11px ui-monospace, Menlo, monospace'; g.fillStyle = v === undefined || v === null ? '#6d5a80' : said === one ? '#9ff0c0' : '#ffd27a'; g.fillText(v === undefined || v === null ? '\u2013' : String(v).slice(0, 5), x + d + 8, y - 8.6); g.font = '600 6px Georgia, serif'; g.fillStyle = alpha(CREAM, 0.7); g.fillText(label, x + d - 11, y - 10) }
}, { live: true, w: 120, h: 40, light: p => ({ x: p.x, y: p.y - 16, r: 70, color: '#ffd27a', power: 0.35, glow: 0 }) })
defineProp('v-range', (g, p) => { // beside a shutter: between which heights it opens
  const { x, y } = p
  g.fillStyle = metal(g, y - 15, y); rr(g, x - 21, y - 15, 42, 15, 2); g.fill(); g.fillStyle = '#2a1c10'; g.font = '700 10px Georgia, serif'; g.textAlign = 'center'; g.fillText(p.text, x, y - 4)
}, { w: 50, h: 20, z: 6 })
defineProp('v-card', (g, p) => { const { x, y } = p; g.fillStyle = shade(GOLD, -0.4); g.fillRect(x - 14, y - 42, 28, 3); g.fillStyle = CREAM; g.save(); g.translate(x, y - 40); g.rotate(p.tilt ?? 0.04); g.fillRect(-10, 0, 20, 14); g.fillStyle = '#7a6a52'; for (let i = 0; i < 3; i++) g.fillRect(-7, 3 + i * 3.4, 14 - i * 3, 1); g.restore() })

export { mix }
