// Decor of the Statekeeper's Library: pale frost, books by the thousand, clocks that stand still, one red seal.
// Importing this file registers the props. Live ones read the world (books, lock, flags), so they never tell anything untrue.
import { TAU, alpha, dot, fractal, glow, line, linear, mix, poly, radial, rng, rr, shade, smooth } from '../../engine/util.js'
import { at } from '../../content/configs/geometry.js'
import { lockOf } from '../../content/configs/ch05.js'
import { defineProp } from './props.js'

const SERIF = '"Iowan Old Style", Palatino, Georgia, serif'
const RED = '#b5533c'
const RUST = '#8f4433'
const SPINES = ['#4a5d6b', '#38495a', '#6c7f8b', '#8a9aa4', '#5b4a45', RUST, '#2f3d49', '#a99f8c']
export const answered = w => !!w?.flags['ch5.answered']

/** A row of books standing on y, between x0 and x1. */
export function books(g, r, x0, x1, y, tall = 20, pal = SPINES, full = 0.9) {
  for (let x = x0; x < x1 - 3;) {
    const bw = r.range(3.4, 8)
    if (x + bw > x1) break
    if (r() < full) {
      const h = tall * r.range(0.66, 1); const c = r.pick(pal)
      g.fillStyle = linear(g, x, 0, x + bw, 0, [shade(c, 0.12), shade(c, -0.35)]); g.fillRect(x, y - h, bw - 0.7, h)
      if (bw > 5) { g.fillStyle = 'rgba(238,245,248,.35)'; g.fillRect(x + 1, y - h + 3, bw - 2.7, 1); g.fillRect(x + 1, y - h * 0.35, bw - 2.7, 1) }
    }
    x += bw
  }
}

// A bay of the stacks: uprights, boards, books, a frozen edge on every board. x, y = middle of the foot.
defineProp('bay', (g, p, th, t, r) => {
  const { w, h } = p
  const x = p.x - w / 2; const y = p.y - h
  const c = mix(th.metal, th.ink, p.deep ?? 0.42)
  g.fillStyle = linear(g, 0, y, 0, p.y, [shade(c, -0.62), shade(c, -0.48)]); g.fillRect(x, y, w, h)
  const rows = Math.max(1, Math.round(h / 38)); const step = h / rows
  for (let i = 1; i <= rows; i++) {
    const by = y + i * step
    books(g, r, x + 7, x + w - 7, by - 4, step - 13, SPINES.map(s => mix(s, th.ink, p.fade ?? 0.38)), p.full ?? 0.88)
    g.fillStyle = shade(c, -0.12); g.fillRect(x + 4, by - 4, w - 8, 4); g.fillStyle = alpha(th.ground.rim, 0.34); g.fillRect(x + 4, by - 4, w - 8, 1)
    for (let q = x + 9; q < x + w - 8; q += r.range(9, 30)) { g.fillStyle = alpha('#ffffff', 0.28); poly(g, [[q, by], [q + 2.6, by], [q + 1.2, by + r.range(3, 8)]]); g.fill() }
  }
  for (const d of [0, w - 7]) { g.fillStyle = linear(g, x + d, 0, x + d + 7, 0, [shade(c, 0.16), shade(c, -0.4)]); g.fillRect(x + d, y - 6, 7, h + 6) }
  g.fillStyle = shade(c, 0.05); g.fillRect(x - 5, y - 10, w + 10, 7); g.fillStyle = alpha('#ffffff', 0.45); g.fillRect(x - 5, y - 10, w + 10, 1.6)
  if (p.label) { g.fillStyle = mix(th.pale, th.ink, 0.3); rr(g, p.x - 27, y - 5, 54, 14, 2); g.fill(); g.fillStyle = '#1b232b'; g.font = `600 9.5px ${SERIF}`; g.textAlign = 'center'; g.fillText(p.label, p.x, y + 5) }
}, { box: false, w: 200, h: 400, z: -2 })

// Pointed windows with moonlight in them.
defineProp('lancet', (g, p, th) => {
  const w = p.w ?? 54; const h = p.h ?? 200; const x = p.x - w / 2; const y = p.y - h
  const arch = d => { g.beginPath(); g.moveTo(x - d, p.y + d); g.lineTo(x - d, y + w * 0.8); g.quadraticCurveTo(x - d, y + w * 0.2, p.x, y - d * 1.4); g.quadraticCurveTo(x + w + d, y + w * 0.2, x + w + d, y + w * 0.8); g.lineTo(x + w + d, p.y + d); g.closePath() }
  arch(7); g.fillStyle = shade(th.ground.base, -0.2); g.fill(); g.strokeStyle = alpha(th.ground.rim, 0.4); g.lineWidth = 1.2; g.stroke()
  arch(0); g.fillStyle = linear(g, 0, y, 0, p.y, ['#c4d6e2', '#7d98aa', '#3b4f5f']); g.fill()
  g.save(); g.clip(); g.strokeStyle = '#1a222b'; g.lineWidth = 1.6; for (let q = -h; q < w + h; q += 15) { line(g, x + q, y, x + q + h, p.y); line(g, x + q, p.y, x + q + h, y) } g.lineWidth = 3; line(g, p.x, y, p.x, p.y); g.restore()
  g.fillStyle = '#eef5f8'; g.fillRect(x - 11, p.y + 5, w + 22, 4)
}, { w: 90, h: 260, z: -1, light: p => ({ x: p.x, y: p.y - (p.h ?? 200) * 0.55, r: 210, color: '#a9c4d6', power: 0.62, glow: 0.5 }) })

// The tall clocks. All of them stopped at the same minute; once Ottoline has answered they start, one after another.
defineProp('tall-clock', (g, p, th, t, r, w) => {
  const { x, y } = p
  const go = answered(w)
  if (go) p.go = Math.min(1e4, (p.go ?? (w.t < 1 ? 60 : -(p.order ?? 0) * 0.75)) + Math.min(0.05, Math.max(0, w.t - (p.was ?? w.t)))); p.was = w?.t ?? 0
  const on = (p.go ?? -1) > 0
  if (on && !p.rang) { p.rang = true; if (p.go < 1) { w.sound('bell'); w.bursts.motes(x - 14, y - 150, 28, 30, 9, '#ffe3a8') } }
  const c = mix(th.wood, th.metal, 0.35)
  g.fillStyle = linear(g, x - 17, 0, x + 17, 0, [shade(c, -0.45), shade(c, 0.06), shade(c, -0.55)]); g.fillRect(x - 14, y - 118, 28, 112); g.fillRect(x - 18, y - 10, 36, 10)
  rr(g, x - 20, y - 156, 40, 42, 4); g.fill(); poly(g, [[x - 23, y - 154], [x, y - 174], [x + 23, y - 154]]); g.fill()
  g.strokeStyle = alpha(th.ground.rim, 0.5); g.lineWidth = 1; g.strokeRect(x - 14, y - 118, 28, 112)
  g.fillStyle = '#0b1016'; rr(g, x - 9, y - 106, 18, 84, 3); g.fill()
  const a = on ? Math.sin(p.go * Math.PI) * 0.22 * Math.min(1, p.go) : 0
  g.save(); g.translate(x, y - 104); g.rotate(a); g.strokeStyle = '#d9b36a'; g.lineWidth = 1.5; line(g, 0, 0, 0, 62); g.fillStyle = radial(g, -2, 60, 8, ['#fff1c4', '#d9a24a', '#6b4a1c']); dot(g, 0, 64, 6.4); g.restore()
  g.fillStyle = on ? radial(g, x, y - 136, 17, ['#fffdf2', '#f6e6be']) : radial(g, x, y - 136, 17, ['#dfe9ef', '#a9bac5']); dot(g, x, y - 136, 15.5)
  g.strokeStyle = '#1c232a'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; line(g, x + Math.cos(q) * 12, y - 136 + Math.sin(q) * 12, x + Math.cos(q) * 14, y - 136 + Math.sin(q) * 14) }
  const m = 2.1 + (on ? p.go * 0.05 + Math.floor(p.go) * 0.02 : 0)
  g.lineCap = 'round'; g.lineWidth = 2; line(g, x, y - 136, x + Math.cos(m / 12 - 0.6) * 7.5, y - 136 + Math.sin(m / 12 - 0.6) * 7.5); g.lineWidth = 1.3; line(g, x, y - 136, x + Math.cos(m) * 11.5, y - 136 + Math.sin(m) * 11.5)
}, { live: true, w: 60, h: 180, light: p => ({ x: p.x, y: p.y - 134, r: (p.go ?? 0) > 0 ? 120 : 66, color: (p.go ?? 0) > 0 ? '#ffe3a8' : '#a9c4d6', power: (p.go ?? 0) > 0 ? 0.7 : 0.42 }) })

// A ladder on a rail.
defineProp('rail-ladder', (g, p, th) => {
  const h = p.h ?? 200; const { x, y } = p; const c = mix(th.wood, th.pale, 0.12)
  g.strokeStyle = shade(th.metal, 0.1); g.lineWidth = 2.4; line(g, x - (p.rail ?? 90), y - h, x + (p.rail ?? 90), y - h)
  g.save(); g.translate(x, y); g.lineCap = 'round'
  for (const [col, lw] of [[shade(c, -0.6), 5], [c, 2.6]]) { g.strokeStyle = col; g.lineWidth = lw; line(g, -4, 0, 16, -h); line(g, 14, 0, 34, -h); g.lineWidth = lw * 0.7; for (let i = 12; i < h; i += 13) line(g, -4 + 20 * i / h, -i, 14 + 20 * i / h, -i) }
  g.fillStyle = '#d9a24a'; dot(g, 16, -h, 3.6); dot(g, 34, -h, 3.6); g.restore()
}, { w: 240, h: 330, z: -1 })

// A strip of red carpet on the flagstones, worn pale in the middle.
defineProp('runner', (g, p, th, t, r) => {
  g.fillStyle = linear(g, 0, p.y - 1, 0, p.y + 9, [mix(RED, th.pale, 0.12), shade(RED, -0.5)]); g.fillRect(p.x, p.y - 1.2, p.x2 - p.x, 8)
  g.fillStyle = alpha(th.pale, 0.45); g.fillRect(p.x + 4, p.y + 4.4, p.x2 - p.x - 8, 0.9)
  g.strokeStyle = alpha(th.pale, 0.55); g.lineWidth = 1; for (const [x, d] of [[p.x, -1], [p.x2, 1]]) for (let i = 0; i < 4; i++) line(g, x, p.y + i * 2, x + d * r.range(3, 6), p.y + i * 2 + 0.6)
}, { span: true, z: 6 })

defineProp('book-pile', (g, p, th, t, r) => { let y = p.y; const n = p.n ?? 5; for (let i = 0; i < n; i++) { const w = r.range(20, 30); const h = r.range(4, 7); const x = p.x + r.range(-3, 3); const c = r.pick(SPINES); g.fillStyle = linear(g, 0, y - h, 0, y, [shade(c, 0.2), shade(c, -0.3)]); rr(g, x - w / 2, y - h, w, h, 1); g.fill(); g.fillStyle = alpha(th.pale, 0.6); g.fillRect(x + w / 2 - 3, y - h + 1, 2.4, h - 2); y -= h } }, { h: 60 })

// Books wedged under the reading stair: they reach up to it while it stands high, and lie about once it has been corrected.
defineProp('chocks', (g, p, th, t, r, w) => {
  const rise = w ? at(w.session.cloud, 'reach_stair', 'reading-room')?.rise ?? 0 : 7
  for (let i = 1; i < 7; i++) {
    const x = p.x + i * 32 + 6
    const top = Math.min(i * 32 - 22, 190)
    if (rise < 6) { g.save(); g.translate(x, p.y); g.rotate(r.range(-0.5, 0.5)); const c = r.pick(SPINES); g.fillStyle = c; g.fillRect(-13, -6 - (i % 3) * 4, 26, 6); g.fillStyle = alpha(th.pale, 0.7); g.fillRect(-12, -5 - (i % 3) * 4, 24, 1); g.restore(); continue }
    let y = p.y
    while (p.y - y < top) { const bw = r.range(20, 27); const h = r.range(5, 9); const c = r.pick(SPINES); const ox = r.range(-2.5, 2.5); g.fillStyle = linear(g, 0, y - h, 0, y, [shade(c, 0.1), shade(c, -0.45)]); g.fillRect(x - bw / 2 + ox, y - h, bw, h - 0.6); g.fillStyle = alpha(th.pale, 0.42); g.fillRect(x - bw / 2 + ox + 1, y - h + 1.4, 2, h - 3); y -= h }
  }
}, { live: true, w: 520, h: 230 })

// Heights painted on a wall: one line per tile, from the floor up.
defineProp('height-marks', (g, p, th) => {
  g.fillStyle = shade(th.metal, -0.3); g.fillRect(p.x - 2, p.y - p.n * 32 - 6, 5, p.n * 32 + 6)
  for (let i = 1; i <= p.n; i++) { const y = p.y - i * 32; const big = i === p.mark; g.strokeStyle = big ? RED : alpha(th.pale, 0.75); g.lineWidth = big ? 2.4 : 1.4; line(g, p.x - (big ? 13 : 8), y, p.x + 2, y); g.fillStyle = big ? '#ff9d80' : alpha(th.pale, 0.9); g.font = `${big ? 700 : 600} ${big ? 15 : 12}px ${SERIF}`; g.textAlign = 'right'; g.fillText(i, p.x - (big ? 17 : 12), y + 4) }
}, { w: 80, h: 340, z: -1 })

// What the book remembers, engraved. Reads the state itself: {ws, type, name, attr}. A red dot while somebody holds the pen.
defineProp('state-plate', (g, p, th, t, r, w) => {
  const st = w?.session.ws[p.ws]?.state
  const row = (st?.resources ?? []).find(q => q.type === p.of && q.name === p.name)
  const val = row?.instances?.[0]?.attributes?.[p.attr]
  const W = p.w ?? 132; const H = 58; const x = p.x - W / 2; const y = p.y - H
  const locked = p.lock && w && lockOf(w.session)
  if (val !== p.val) { if (p.val !== undefined) p.flash = 1; p.val = val } p.flash = Math.max(0, (p.flash ?? 0) - 0.015)
  g.strokeStyle = shade(th.metal, -0.2); g.lineWidth = 2; line(g, x + 16, y, x + 16, y - 14); line(g, x + W - 16, y, x + W - 16, y - 14)
  g.fillStyle = linear(g, x, y, x + W, y + H, ['#eef5f8', '#b9c9d3', '#dfe9ef']); rr(g, x, y, W, H, 3); g.fill(); g.strokeStyle = '#6d7f8b'; g.lineWidth = 1.4; rr(g, x + 3, y + 3, W - 6, H - 6, 2); g.stroke()
  g.textAlign = 'left'; g.fillStyle = '#4a5a66'; g.font = `600 9.5px ${SERIF}`; g.fillText('IN THE BOOK', x + 10, y + 15); g.textAlign = 'right'; g.fillText(st ? `serial ${st.serial}` : 'not opened', x + W - 10, y + 15)
  g.textAlign = 'center'; g.fillStyle = '#151d24'; g.font = `600 13px ui-monospace, Menlo, monospace`; g.fillText(p.name, p.x, y + 31); g.font = `700 14px ${SERIF}`; g.fillText(val === undefined ? (locked ? 'held shut' : 'no entry') : `${p.attr}  ${val}`, p.x, y + 48)
  if (p.flash > 0) { g.fillStyle = alpha('#ffe3a8', p.flash * 0.7); rr(g, x, y, W, H, 3); g.fill() }
  if (locked) { g.fillStyle = RED; dot(g, x + W - 8, y + H - 6, 9); g.fillStyle = '#ffb9a4'; dot(g, x + W - 10, y + H - 8, 2.4) }
}, { live: true, w: 150, h: 90, light: p => ({ x: p.x, y: p.y - 28, r: 96, color: '#c9d6df', power: 0.66, glow: 0.2 }) })

// The seal on the stacks: a hand's weight of red wax on a chain, ribbons tied to both sides of the chasm. It is there while the lock is.
defineProp('lock-seal', (g, p, th, t, r, w) => {
  const held = !w || !!lockOf(w.session)
  if (!held && p.k === undefined) p.k = w.t < 1 ? 9 : 0
  if (p.k !== undefined) { p.k += Math.min(0.05, Math.max(0, w.t - (p.was ?? w.t))) } p.was = w?.t ?? 0
  const k = p.k ?? 0
  const { x } = p; const y = p.y
  // chain
  g.strokeStyle = shade(th.metal, 0.05); g.lineWidth = 2.2; for (let q = p.top, i = 0; q < y - 34; q += 8, i++) { g.beginPath(); g.ellipse(x, q, i % 2 ? 1.4 : 4, 5, 0, 0, TAU); g.stroke() }
  if (k > 4) return
  const fade = k > 2.6 ? Math.max(0, 1 - (k - 2.6) / 1.2) : 1
  g.globalAlpha = fade
  for (const [ex, ey] of p.ends) { // ribbons
    const slack = smooth(k / 1.1) * 150
    g.strokeStyle = shade(RED, -0.25); g.lineWidth = 7; const c = [(x + ex) / 2, (y + ey) / 2 + 26 + slack]; const e = [ex, ey + slack * 0.7]
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(...c, ...e); g.stroke(); g.strokeStyle = shade(RED, 0.14); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 2); g.quadraticCurveTo(c[0], c[1] - 2, e[0], e[1] - 2); g.stroke()
  }
  const drop = k > 0.7 ? ((k - 0.7) ** 2) * 210 : 0
  for (const side of k > 0.25 ? [-1, 1] : [0]) {
    g.save(); g.translate(x + side * Math.min(30, k * 16), y + drop); g.rotate(side * k * 0.35 + Math.sin(t * 0.6) * 0.015)
    if (side) { g.beginPath(); poly(g, side < 0 ? [[-60, -60], [2, -60], [-7, -20], [6, 4], [-5, 60], [-60, 60]] : [[60, -60], [2, -60], [-7, -20], [6, 4], [-5, 60], [60, 60]]); g.clip() }
    g.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU; const q = 41 + Math.sin(a * 5 + 1) * 2.6 + Math.sin(a * 3) * 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } g.closePath()
    g.fillStyle = radial(g, -12, -14, 62, ['#f0866a', '#c4543c', '#7e2a1e']); g.fill()
    g.strokeStyle = '#5c1c14'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 29, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,205,185,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 1.4, 29, 0, TAU); g.stroke()
    g.strokeStyle = '#6a2016'; g.lineWidth = 4; g.beginPath(); g.arc(0, -7, 8, Math.PI, 0); g.stroke(); g.fillStyle = '#6a2016'; rr(g, -12, -7, 24, 19, 3); g.fill(); g.fillStyle = '#e07a60'; dot(g, 0, 1, 2.6); g.fillRect(-1.1, 1, 2.2, 7)
    g.restore()
  }
  g.globalAlpha = 1
}, { live: true, w: 420, h: 220, below: 260, light: p => ((p.k ?? 0) > 0.7 ? null : { x: p.x, y: p.y, r: 250, color: '#d9553c', power: 0.85, glow: 0.75, flicker: 0.05 }) })

// The four slots everybody notices. Numerals glow while their lamp burns.
defineProp('serial-shelf', (g, p, th, t, r, w) => {
  const W = 176; const x = p.x - W / 2; const y = p.y - 88
  g.fillStyle = shade(th.wood, -0.25); rr(g, x - 6, y - 8, W + 12, 96, 2); g.fill(); g.fillStyle = alpha('#fff', 0.4); g.fillRect(x - 6, y - 8, W + 12, 1.4); g.fillStyle = '#0c1117'; g.fillRect(x, y, W, 72)
  ;['2206', '2207', '2208', '2209'].forEach((v, i) => {
    const cx = x + 22 + i * 44; const lit = w && !!at(w.session.cloud, 'reach_lamp', `volume-${v}`)
    if (v !== '2208') { g.fillStyle = linear(g, cx - 13, 0, cx + 13, 0, [shade(v === '2209' ? RUST : '#4a5d6b', 0.2), shade(v === '2209' ? RUST : '#4a5d6b', -0.5)]); rr(g, cx - 13, y + 8, 26, 64, 1.5); g.fill(); g.fillStyle = 'rgba(238,245,248,.4)'; g.fillRect(cx - 12, y + 18, 24, 1.2); g.fillRect(cx - 12, y + 60, 24, 1.2) } else { g.strokeStyle = alpha(th.pale, 0.25); g.setLineDash([3, 4]); g.lineWidth = 1; g.strokeRect(cx - 13, y + 8, 26, 63); g.setLineDash([]) }
    g.fillStyle = lit ? '#ffe3a8' : alpha(th.pale, v === '2208' ? 0.35 : 0.72); g.font = `700 11px ${SERIF}`; g.textAlign = 'center'; g.fillText(v, cx, y + 84)
  })
}, { live: true, w: 200, h: 110, light: p => ({ x: p.x, y: p.y - 40, r: 120, color: '#c9d6df', power: 0.5, glow: 0.15 }) })
// A brass numeral beside each hanging hook.
defineProp('hook-plate', (g, p, th) => { g.strokeStyle = shade(th.metal, 0.12); g.lineWidth = 3; g.lineCap = 'round'; line(g, p.x, p.y - 34, p.x, p.y - 8); g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y - 4, 4, -1.5, 2.6); g.stroke(); g.fillStyle = linear(g, 0, p.y - 56, 0, p.y - 36, ['#e7c98a', '#8f6d34']); rr(g, p.x - 22, p.y - 54, 44, 19, 2); g.fill(); g.fillStyle = '#20180c'; g.font = `700 13px ${SERIF}`; g.textAlign = 'center'; g.fillText(p.text, p.x, p.y - 40) }, { h: 70, light: p => ({ x: p.x, y: p.y - 44, r: 46, color: '#c9d6df', power: 0.5, glow: 0 }) })

// Card catalogue, lectern, the empty case, speaking tube, high door.
defineProp('drawers', (g, p, th) => { const W = p.w ?? 90; const H = p.h ?? 84; const x = p.x - W / 2; const y = p.y - H; g.fillStyle = shade(th.wood, -0.12); rr(g, x, y, W, H, 2); g.fill(); g.fillStyle = alpha('#fff', 0.35); g.fillRect(x, y, W, 1.4); for (let j = 0; j < Math.floor(H / 17); j++) for (let i = 0; i < Math.floor(W / 22); i++) { const a = x + 3 + i * 22; const b = y + 5 + j * 17; g.fillStyle = shade(th.wood, 0.06); g.fillRect(a, b, 19, 13); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(a, b, 19, 13); g.fillStyle = alpha(th.pale, 0.8); g.fillRect(a + 5, b + 2.4, 9, 4); g.fillStyle = '#d9a24a'; dot(g, a + 9.5, b + 9.6, 1.5) } }, { w: 140, h: 130 })
defineProp('lectern', (g, p, th) => { const { x, y } = p; g.fillStyle = shade(th.wood, -0.1); poly(g, [[x - 5, y], [x - 3, y - 34], [x + 3, y - 34], [x + 5, y]]); g.fill(); g.fillRect(x - 13, y - 4, 26, 4); g.save(); g.translate(x, y - 38); g.rotate(-0.16); g.fillStyle = shade(th.wood, 0.1); g.fillRect(-21, 0, 42, 4); if (p.book !== false) { g.fillStyle = p.color ?? RUST; g.fillRect(-18, -5, 36, 5); g.fillStyle = '#f0ead9'; g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(-9, -12, -17, -7); g.lineTo(-17, -4); g.lineTo(17, -4); g.lineTo(17, -7); g.quadraticCurveTo(9, -12, 0, -5); g.fill() } g.restore() }, { h: 70, light: p => ({ x: p.x, y: p.y - 44, r: 90, color: '#f3e3c2', power: 0.6, glow: 0.25 }) })
defineProp('empty-case', (g, p, th) => { // a glass case on a plinth; in its dust, the shape of a book, and a flower
  const { x, y } = p
  g.fillStyle = linear(g, x - 30, 0, x + 30, 0, [shade(th.metal, -0.4), shade(th.metal, 0.1), shade(th.metal, -0.5)]); poly(g, [[x - 27, y], [x - 23, y - 30], [x + 23, y - 30], [x + 27, y]]); g.fill(); g.fillStyle = '#d9a24a'; g.font = `700 10px ${SERIF}`; g.textAlign = 'center'; g.fillText('2208', x, y - 11)
  g.fillStyle = mix('#8b8f8c', th.ink, 0.2); g.fillRect(x - 25, y - 36, 50, 6); g.fillStyle = '#10161c'; poly(g, [[x - 13, y - 36], [x + 11, y - 36], [x + 14, y - 31], [x - 15, y - 31]]); g.fill()
  g.strokeStyle = '#7da06a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 7, y - 32); g.quadraticCurveTo(x, y - 36, x + 5, y - 38); g.stroke(); g.fillStyle = '#c98fb0'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.ellipse(x + 6 + Math.cos(a) * 3, y - 38.5 + Math.sin(a) * 1.8, 2.3, 1.4, a, 0, TAU); g.fill() } g.fillStyle = '#f0d98a'; dot(g, x + 6, y - 38.5, 1.2)
  g.strokeStyle = alpha('#dff0fa', 0.6); g.lineWidth = 1.3; g.strokeRect(x - 25, y - 74, 50, 38); g.fillStyle = alpha('#dff0fa', 0.07); g.fillRect(x - 25, y - 74, 50, 38); g.fillStyle = alpha('#fff', 0.2); poly(g, [[x - 18, y - 74], [x - 8, y - 74], [x - 22, y - 40], [x - 25, y - 40], [x - 25, y - 54]]); g.fill()
}, { h: 90, light: p => ({ x: p.x, y: p.y - 46, r: 130, color: '#c9d6df', power: 0.75, glow: 0.4 }) })
defineProp('tube', (g, p, th) => { // a brass speaking tube out of the wall
  const { x, y } = p; const f = p.flip ? -1 : 1
  const run = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y - (p.h ?? 150)); g.lineTo(x, y - 62); g.quadraticCurveTo(x, y - 48, x + 11 * f, y - 48); g.stroke() }
  g.lineCap = 'butt'; run('#4d371a', 9); run('#b98a45', 5.6); run('#f1d596', 1.4)
  g.fillStyle = linear(g, 0, y - 62, 0, y - 34, ['#f1d596', '#a5762f', '#5a3f1a']); poly(g, [[x + 9 * f, y - 53], [x + 25 * f, y - 62], [x + 25 * f, y - 34], [x + 9 * f, y - 43]]); g.fill(); g.fillStyle = '#160f08'; g.beginPath(); g.ellipse(x + 25 * f, y - 48, 4.4, 13, 0, 0, TAU); g.fill()
}, { h: 330, w: 80, z: -1 })
defineProp('high-door', (g, p, th) => { // the way out at the top: night, a road, somewhere to go
  const { x, y } = p; const w = 58; const h = 112
  const arch = d => { g.beginPath(); g.moveTo(x - w / 2 - d, y); g.lineTo(x - w / 2 - d, y - h + 28); g.quadraticCurveTo(x - w / 2 - d, y - h - d, x, y - h - d); g.quadraticCurveTo(x + w / 2 + d, y - h - d, x + w / 2 + d, y - h + 28); g.lineTo(x + w / 2 + d, y); g.closePath() }
  arch(9); g.fillStyle = shade(th.ground.top, -0.35); g.fill(); g.strokeStyle = alpha('#fff', 0.5); g.lineWidth = 1.2; g.stroke()
  arch(0); g.save(); g.clip(); g.fillStyle = linear(g, 0, y - h, 0, y, ['#0d1626', '#243a55', '#7f95a3']); g.fillRect(x - w / 2, y - h, w, h)
  const r = rng('door'); g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { g.globalAlpha = r.range(0.3, 1); dot(g, x - w / 2 + r() * w, y - h + r() * h * 0.6, r.range(0.5, 1.2)) } g.globalAlpha = 1
  g.fillStyle = '#1a2836'; poly(g, [[x - w / 2, y], [x - w / 2, y - 30], [x - 4, y - 44], [x + 14, y - 32], [x + w / 2, y - 38], [x + w / 2, y]]); g.fill(); g.strokeStyle = '#8ea3b1'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x + 14, y - 14, x + 2, y - 26); g.quadraticCurveTo(x - 6, y - 34, x + 8, y - 37); g.stroke(); g.restore()
}, { w: 90, h: 130, light: p => ({ x: p.x, y: p.y - 56, r: 190, color: '#a9c4d6', power: 0.85, glow: 0.6 }) })
defineProp('gate-bell', (g, p, th, t, r, w) => { // over the gate; it swings while it rings
  const k = Math.max(0, 1 - (w.t - (w.flags['ch5.rang'] ?? -99)) / 3)
  g.save(); g.translate(p.x, p.y); g.strokeStyle = shade(th.metal, -0.1); g.lineWidth = 3; line(g, -20, 0, 20, 0); g.rotate(Math.sin(w.t * 9) * 0.5 * k)
  g.fillStyle = linear(g, -14, 0, 14, 0, ['#8b6428', '#f1d596', '#6b4a1c']); g.beginPath(); g.moveTo(-5, 3); g.quadraticCurveTo(-8, 18, -15, 27); g.lineTo(15, 27); g.quadraticCurveTo(8, 18, 5, 3); g.closePath(); g.fill(); g.fillStyle = '#4d371a'; dot(g, 0, 29, 3.4); g.restore()
}, { live: true, h: 60, below: 40, light: p => ({ x: p.x, y: p.y + 16, r: 80, color: '#e7c98a', power: 0.5, glow: 0.2 }) })

// ---------------------------------------------------------------- closing shot: out by the high door, Nib ahead and looking away
const hill = fractal('ch5-hill', { base: 4, octaves: 4 })
const far = fractal('ch5-far', { base: 6, octaves: 5, ridged: true })
function road(g, w, h, t, k, o) {
  g.fillStyle = linear(g, 0, 0, 0, h, ['#070b13', '#14202f', '#33485b', '#6e8796']); g.fillRect(0, 0, w, h)
  const r = rng('ch5-stars'); for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(238,245,248,${r() * 0.75})`; dot(g, r() * w, r() ** 1.4 * h * 0.62, r() * 1.2 + 0.2) }
  const land = (fn, y, amp, c, dx) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y - fn((((x + dx) / 1900) % 1 + 1) % 1) * amp); g.lineTo(w, h); g.closePath(); g.fillStyle = c; g.fill() }
  land(far, h * 0.72, h * 0.3, '#22313f', k * 14)
  // The library, behind them: tall, narrow, and every window with a clock's light in it.
  const u = h / 540; const lx = w * 0.17 - k * 20; const ly = h * 0.76
  g.fillStyle = '#0d141c'; for (const [dx, ww, hh] of [[-120, 60, 190], [-62, 90, 300], [26, 66, 236], [90, 50, 150]]) { g.fillRect(lx + dx * u, ly - hh * u, ww * u, hh * u + 60); poly(g, [[lx + (dx - 5) * u, ly - hh * u], [lx + (dx + ww / 2) * u, ly - (hh + 46) * u], [lx + (dx + ww + 5) * u, ly - hh * u]]); g.fill() }
  g.save(); g.globalCompositeOperation = 'lighter'
  for (const [dx, dy] of [[-92, -150], [-92, -95], [-20, -250], [-34, -190], [6, -190], [-20, -120], [58, -190], [58, -130], [114, -104]]) { const q = 0.75 + 0.25 * Math.sin(t * 2 + dx); glow(g, lx + dx * u, ly + dy * u, 26 * u, '#ffe3a8', 0.5 * q); g.fillStyle = `rgba(255,232,180,${0.75 * q})`; rr(g, lx + (dx - 5) * u, ly + (dy - 10) * u, 10 * u, 20 * u, 5 * u); g.fill() }
  g.restore()
  land(hill, h * 0.86, h * 0.14, '#0a1017', 300 + k * 40)
  const gy = x => h * 0.86 - hill((((x + 300 + k * 40) / 1900) % 1 + 1) % 1) * h * 0.14
  // Dust that has been still for eleven years follows them out of the door.
  for (let i = 0; i < 46; i++) { const x = (r() * w * 0.5 + t * (6 + r() * 12)) % w; g.fillStyle = `rgba(243,227,194,${0.12 + r() * 0.3})`; dot(g, x, h * (0.42 + r() * 0.44) + Math.sin(t + i) * 5, 0.8 + r()) }
  const px = w * (0.52 + 0.045 * smooth(o.walk + k * o.pace)); const py = gy(px) + 3
  const step = Math.sin(t * 7) * (o.still && k > 0.45 ? 0 : 1)
  g.save(); g.translate(px, py); g.scale(1.9 * u, 1.9 * u)
  g.fillStyle = '#0a0d12'; g.fillRect(-5 + step * 3, -9, 4, 10); g.fillRect(2 - step * 3, -9, 4, 10)
  g.fillStyle = linear(g, -10, 0, 12, 0, ['#3a2412', '#9a6426', '#e8a94e']); g.beginPath(); g.moveTo(-9, -7); g.quadraticCurveTo(-9, -24, -4, -29); g.quadraticCurveTo(-5, -39, 2, -40); g.quadraticCurveTo(9, -39, 7, -29); g.quadraticCurveTo(11, -22, 9, -7); g.closePath(); g.fill()
  g.fillStyle = '#4fe3d0'; g.fillRect(-9, -16, 4, 6); g.restore()
  // Nib: ahead, lens to the road. We only get the back of the kettle.
  const nx = px + (118 + 16 * smooth(k)) * u; const ny = py - 66 * u + Math.sin(t * 1.6) * 3
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, nx + 16 * u, ny, 120 * u, '#ffb95a', 0.5); glow(g, nx + 9 * u, ny, 30 * u, '#ffe3a8', 0.7); g.restore()
  g.save(); g.translate(nx, ny); g.scale(1.75 * u, 1.75 * u); g.rotate(o.hang ? 0.12 : 0.03)
  g.strokeStyle = '#5a341d'; g.lineWidth = 2; g.beginPath(); g.arc(0, -8, 7, Math.PI, 0); g.stroke(); g.fillStyle = linear(g, -11, 0, 12, 0, ['#4a2717', '#8a5230', '#f2b878']); g.beginPath(); g.moveTo(-8, -8); g.bezierCurveTo(-14, -5, -13, 9, -8, 11); g.lineTo(8, 11); g.bezierCurveTo(13, 9, 13, -4, 8, -8); g.closePath(); g.fill(); g.strokeStyle = '#2f1a10'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#3a2116'; for (const y of [-2, 5]) dot(g, -2, y, 1)
  g.restore()
}
export const LEAVING = { mood: { density: 0.05, tempo: 40, wind: 0.8, hum: 0.1 }, shots: [
  { dur: 4, draw: (g, w, h, t, k) => road(g, w, h, t, k, { walk: 0, pace: 0.4 }) },
  { dur: 4.2, who: 'nib', caption: "It wasn't you.", draw: (g, w, h, t, k) => road(g, w, h, t + 4, k * 0.5, { walk: 0.4, pace: 0.6, still: true, hang: true }) },
  { dur: 7.4, who: 'nib', caption: "I was there that whole night, and you weren't. That's as much as I can say in one go.", draw: (g, w, h, t, k) => road(g, w, h, t + 8, 0.5 + k * 0.5, { walk: 0.7, pace: 0.3, still: true, hang: true }) },
] }
