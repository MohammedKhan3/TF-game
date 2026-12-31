// Non-player characters: small figures for the world and large portraits for dialogue. Shapes first, detail second.
import { TAU, alpha, curve, dot, glow, line, linear, makeCanvas, mix, poly, radial, rr, shade } from '../../engine/util.js'

export const PEOPLE = {
  caretaker: { name: 'You', color: '#efb75a' },
  nib: { name: 'Nib', color: '#ffb95a' },
  sorrel: { name: 'Sorrel Vane', color: '#8fd3a4', coat: '#2f5a49', skin: '#8a5a3f', hair: '#d8d5cc' },
  rusk: { name: 'Bettany Rusk', color: '#f08a3c', coat: '#6d3a2a', skin: '#c98d68', hair: '#7a2f1c' },
  ottoline: { name: 'Ottoline Fenn', color: '#c9d6df', coat: '#26313c', skin: '#e2c3ae', hair: '#eef1f3' },
  thole: { name: 'Casimir Thole', color: '#d9b44a', coat: '#3a2750', skin: '#b98f74', hair: '#c9c4bc' },
  idony: { name: 'Idony Marsh', color: '#b7a6e8', coat: '#4a5a78', skin: '#7a4a35', hair: '#4b3a38' },
  slate: { name: 'The slate', color: '#4fe3d0' },
  // Small Hours
  tamsin: { name: 'Tamsin Rusk', color: '#ffa36b', coat: '#3f5f52', skin: '#c98d68', hair: '#7a2f1c', town: true, scarf: '#d8743a' },
  wenna: { name: 'Wenna Pike', color: '#9fc4ff', coat: '#3a4468', skin: '#5f3a2a', hair: '#1f1a1c', town: true, scarf: '#9fb7e0' },
  joss: { name: 'Joss Arkwright', color: '#e3d37a', coat: '#6a5a34', skin: '#e0b48f', hair: '#b88a3e', town: true, scarf: '#4a6a4e' },
  child: { name: 'On the rota tonight', color: '#f4c6d2', coat: '#8a4a5e', skin: '#a86f4e', hair: '#2f211c', town: true, scarf: '#ffd98a', size: 0.72 },
}

/** Figure about 1.1 player heights tall, feet at (x, y). o: {face, t, talk (0..1), pose} */
export function drawPerson(g, who, x, y, o = {}) {
  const P = PEOPLE[who]
  if (!P) return // a voice without a body, such as a speaking tube: the prop on the wall is drawn by the level
  const t = o.t ?? 0
  const f = o.face ?? 1
  const br = Math.sin(t * 1.7) * 0.6
  const nod = (o.talk ?? 0) * Math.sin(t * 17) * 0.8
  g.save()
  g.translate(x, y)
  g.scale(f * (P.size ?? 1), P.size ?? 1)
  g.lineCap = g.lineJoin = 'round'
  const coat = (pts, c = P.coat) => { curve(g, pts, true); g.fillStyle = linear(g, -14, 0, 14, 0, [shade(c, -0.4), c, shade(c, 0.22)]); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 0.9; g.stroke() }
  const boots = c => { g.fillStyle = c; rr(g, -8, -5, 8, 5, 2); g.fill(); rr(g, 1, -5, 9, 5, 2); g.fill() }
  const face = (fx, fy, r) => { g.fillStyle = linear(g, fx - r, 0, fx + r, 0, [shade(P.skin, -0.35), P.skin]); g.beginPath(); g.ellipse(fx, fy, r, r * 1.12, 0, 0, TAU); g.fill(); g.fillStyle = '#1a1210'; dot(g, fx + r * 0.42, fy - 0.4, 0.8) }
  const arm = (x0, y0, x1, y1, c, w = 5) => { g.strokeStyle = shade(c, -0.2); g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 - 2, (y0 + y1) / 2 + 2, x1, y1); g.stroke() }
  if (who === 'sorrel') {
    boots('#2a1e16')
    arm(6, -34, 15, -28 + br * 0.4, P.coat); g.strokeStyle = '#5a4a33'; g.lineWidth = 2.6; line(g, 16, 0, 16, -58); g.strokeStyle = '#c9b978'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, -72); g.lineTo(12, -63); g.quadraticCurveTo(16, -55, 20, -63); g.lineTo(20, -72); g.stroke()
    coat([[-9, -3], [-12, -20], [-8, -40 + br], [0, -43 + br], [8, -39 + br], [10, -20], [11, -3], [0, -5]])
    g.fillStyle = alpha('#000', 0.25); g.fillRect(-1, -38, 1.4, 34)
    g.fillStyle = '#c9a34a'; curve(g, [[-7, -41 + br], [0, -37 + br], [8, -40 + br], [6, -44 + br], [-6, -45 + br]], true); g.fill()
    face(1.5, -49 + br + nod, 6); g.fillStyle = P.hair; curve(g, [[-5, -50 + br], [-9, -44 + br], [-7, -36 + br], [-3, -44 + br]], true); g.fill()
    g.fillStyle = '#3d3423'; g.beginPath(); g.ellipse(0, -54 + br + nod, 15, 3.4, -0.06, 0, TAU); g.fill(); curve(g, [[-8, -54 + br + nod], [-6, -62 + br + nod], [3, -64 + br + nod], [8, -55 + br + nod]], true); g.fill(); g.strokeStyle = '#8fd3a4'; g.lineWidth = 1.4; line(g, -7, -56.5 + br + nod, 7.4, -57.4 + br + nod)
  } else if (who === 'rusk') {
    boots('#1d1513')
    coat([[-13, -4], [-15, -20], [-12, -34 + br], [0, -38 + br], [12, -34 + br], [15, -20], [13, -4], [0, -5]])
    g.fillStyle = '#8a6a48'; rr(g, -9, -29 + br, 18, 25, 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-6, -18, 12, 8)
    face(1, -42 + br + nod, 6.6); g.fillStyle = P.hair; curve(g, [[-7, -43 + br + nod], [-6, -50 + br + nod], [2, -52 + br + nod], [8, -47 + br + nod], [2, -46.5 + br + nod], [-4, -40 + br + nod]], true); g.fill()
    g.strokeStyle = '#2a201c'; g.lineWidth = 2.4; line(g, -6, -46.6 + br + nod, 7.6, -46.6 + br + nod); g.fillStyle = '#ffcf7a'; dot(g, 4.4, -47 + br + nod, 2.6)
    arm(-11, -30, -15, -14, P.coat, 7); arm(11, -30, 15, -15 - (o.talk ?? 0) * 5, P.coat, 7); g.fillStyle = '#b5793a'; for (const [ax, ay] of [[-15, -11], [15, -12 - (o.talk ?? 0) * 5]]) { rr(g, ax - 6, ay - 5, 12, 13, 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke() }
  } else if (who === 'ottoline') {
    coat([[-10, 0], [-7, -18], [-6, -40 + br], [0, -43 + br], [6, -40 + br], [6, -18], [10, 0], [0, 0]])
    g.fillStyle = '#eef1f3'; poly(g, [[-4, -43 + br], [6, -43 + br], [2, -34 + br]]); g.fill(); g.fillStyle = '#b5533c'; dot(g, 2, -36 + br, 1.6)
    arm(-4, -37, 5, -25, P.coat, 4.4); arm(5, -37, 9, -25, P.coat, 4.4); g.fillStyle = '#1b2440'; dot(g, 9, -24, 2.4); dot(g, 5, -24, 2.4)
    face(1, -48 + br + nod, 5.4); g.fillStyle = P.hair; curve(g, [[-6, -46 + br + nod], [-6, -54 + br + nod], [2, -56 + br + nod], [6, -51 + br + nod], [0, -50 + br + nod]], true); g.fill(); dot(g, -4, -58 + br + nod, 4.4); g.strokeStyle = '#8b9aa5'; g.lineWidth = 0.8; g.beginPath(); g.arc(4, -48 + br + nod, 2.2, 0, TAU); g.stroke()
  } else if (who === 'thole') {
    boots('#120d18')
    coat([[-13, -2], [-11, -22], [-10, -42 + br], [0, -46 + br], [9, -42 + br], [9, -22], [11, -2], [0, -4]])
    g.fillStyle = '#d9b44a'; for (let i = 0; i < 4; i++) dot(g, 3, -38 + i * 7 + br, 1.1); g.fillStyle = shade(P.coat, -0.35); poly(g, [[-10, -44 + br], [-5, -54 + br], [0, -44 + br]]); g.fill(); poly(g, [[9, -44 + br], [7, -52 + br], [2, -44 + br]]); g.fill()
    arm(7, -39, 14, -28, P.coat); g.strokeStyle = '#1c1420'; g.lineWidth = 2.4; line(g, 15, -29, 17, 0); g.fillStyle = '#d9b44a'; dot(g, 15, -31, 3)
    face(1, -52 + br + nod, 5.7); g.fillStyle = P.hair; curve(g, [[-6, -51 + br + nod], [-5, -58 + br + nod], [3, -59 + br + nod], [6, -55 + br + nod], [-1, -55 + br + nod]], true); g.fill(); curve(g, [[2, -49 + br + nod], [6, -49 + br + nod], [4, -44.5 + br + nod]], true); g.fill()
  } else if (who === 'idony') {
    boots('#231a18')
    coat([[-10, -5], [-9, -20], [-8, -36 + br], [0, -39 + br], [8, -36 + br], [8, -20], [10, -5], [0, -6]])
    g.strokeStyle = '#2f2430'; g.lineWidth = 2; line(g, 6, -37, -8, -18); g.fillStyle = '#6b4a34'; rr(g, -13, -20, 10, 9, 2); g.fill()
    arm(6, -34, 10, -20, P.coat); face(1.5, -45 + br + nod, 5.8); g.fillStyle = P.hair; curve(g, [[-5, -44 + br + nod], [-7, -52 + br + nod], [2, -54 + br + nod], [8, -50 + br + nod], [3, -49 + br + nod], [-2, -46 + br + nod], [-6, -36 + br + nod]], true); g.fill(); g.strokeStyle = '#b8b0b8'; g.lineWidth = 1; line(g, -2, -53 + br + nod, 4, -51 + br + nod)
  } else if (P.town) { // neighbours: a good coat, a scarf somebody made, hair they did themselves
    boots('#241a16')
    coat([[-10, -4], [-10, -20], [-8, -36 + br], [0, -39 + br], [8, -36 + br], [9, -20], [10, -4], [0, -5]])
    arm(6, -34, 11, -21 - (o.talk ?? 0) * 4, P.coat); g.fillStyle = P.skin; dot(g, 11.4, -20 - (o.talk ?? 0) * 4, 2.2)
    face(1.4, -45 + br + nod, 5.8); g.fillStyle = P.hair; curve(g, [[-5, -43 + br + nod], [-6.5, -51 + br + nod], [1, -53.5 + br + nod], [8, -49.5 + br + nod], [2, -48.4 + br + nod], [-2, -45 + br + nod]], true); g.fill()
    if (who === 'tamsin') { dot(g, -6, -52 + br + nod, 3.4) } else if (who === 'wenna') { g.fillStyle = P.scarf; curve(g, [[-7, -46 + br + nod], [-6, -54 + br + nod], [2, -56 + br + nod], [8, -50 + br + nod], [1, -50 + br + nod]], true); g.fill() } else if (who === 'joss') { curve(g, [[2, -41 + br + nod], [7, -43 + br + nod], [5, -36 + br + nod]], true); g.fill() } else { for (const d of [-6, 5]) dot(g, d, -50 + br + nod, 3) }
    g.strokeStyle = P.scarf; g.lineWidth = 4.4; g.beginPath(); g.moveTo(-6, -38 + br); g.quadraticCurveTo(1, -35 + br, 7, -39 + br); g.stroke(); g.lineWidth = 3.4; line(g, -4, -37 + br, -7, -26 + br)
  }
  g.restore()
}

/** Somebody who is only a voice in the plumbing: a brass horn on a wall, seen a little from the side. */
function speakingTube(g, t, talk) {
  const c = '#d9b44a'
  const shake = talk * Math.sin(t * 60) * 0.7
  g.lineCap = 'round'
  for (const [w, k] of [[24, -0.65], [18, -0.25], [6, 0.25]]) { g.strokeStyle = shade(c, k); g.lineWidth = w; g.beginPath(); g.moveTo(26, -10); g.bezierCurveTo(20, 60, 24, 104, 66, 96); g.stroke() }
  for (const y of [22, 58]) { g.fillStyle = shade(c, -0.5); g.fillRect(8, y, 32, 9); g.fillStyle = shade(c, 0.1); g.fillRect(8, y, 32, 2.4) }
  g.save(); g.translate(shake, 0)
  curve(g, [[60, 86], [80, 74], [104, 44], [118, 80], [104, 128], [80, 112], [60, 106]], true); g.fillStyle = linear(g, 60, 50, 90, 130, [shade(c, 0.35), c, shade(c, -0.6)]); g.fill()
  g.fillStyle = shade(c, -0.15); g.beginPath(); g.ellipse(110, 85, 24, 44, 0.05, 0, TAU); g.fill()
  g.fillStyle = radial(g, 104, 86, 40, ['#05030a', '#1b1020', '#5b3f1c']); g.beginPath(); g.ellipse(111, 85, 18, 37, 0.05, 0, TAU); g.fill()
  g.strokeStyle = shade(c, 0.6); g.lineWidth = 2.2; g.beginPath(); g.ellipse(110, 85, 24, 44, 0.05, 3.6, 5.6); g.stroke()
  g.restore()
  g.save(); g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) { const k = (t * 1.7 + i / 3) % 1; g.strokeStyle = alpha(c, talk * (1 - k) * 0.55); g.lineWidth = 2.4; g.beginPath(); g.ellipse(114 + k * 34, 85, 12 + k * 14, 30 + k * 26, 0, -1.1, 1.1); g.stroke() }
  glow(g, 150, 30, 90, c, 0.2); g.restore()
}
/** Bust portrait, drawn in a 160 x 160 box. `talk` 0..1 opens the mouth, `mood` tilts the brow. */
export function drawPortrait(g, who, t, talk = 0, mood = 'calm') {
  const P = PEOPLE[who] ?? PEOPLE.slate
  const c = P.color
  g.clearRect(0, 0, 160, 160)
  g.fillStyle = radial(g, 104, 48, 130, [[0, mix(c, '#0b0f18', 0.45)], [0.55, mix(c, '#0b0f18', 0.8)], [1, '#080b12']])
  g.fillRect(0, 0, 160, 160)
  g.fillStyle = alpha(c, 0.12)
  for (let i = 0; i < 12; i++) dot(g, (i * 53 + t * (4 + i % 3)) % 170, 160 - ((i * 37 + t * (6 + i % 4)) % 170), 1 + (i % 3))
  if (who === 'slate') { g.save(); g.translate(80, 84); g.rotate(-0.08); g.fillStyle = '#1b2028'; rr(g, -44, -56, 88, 112, 10); g.fill(); g.fillStyle = linear(g, 0, -46, 0, 46, ['#17343a', '#0c1c22']); rr(g, -36, -46, 72, 84, 4); g.fill(); g.fillStyle = c; g.globalAlpha = 0.85; for (let i = 0; i < 6; i++) g.fillRect(-28, -36 + i * 12, 20 + (i * 17) % 36, 3); if (Math.sin(t * 6) > 0) g.fillRect(-28, 34, 9, 3); g.restore(); return }
  if (who === 'nib' || who === 'caretaker') return who
  if (mood === 'tube') { speakingTube(g, t, talk); return }
  const S = P.skin
  const nod = Math.sin(t * 1.5) * 1.2
  const brow = mood === 'cross' ? 4 : mood === 'worried' || mood === 'sad' ? -4 : 0
  g.lineCap = g.lineJoin = 'round'
  const fill = (pts, f) => { curve(g, pts, true); g.fillStyle = f; g.fill() }
  const body = (pts, col) => { fill(pts, linear(g, 20, 0, 140, 0, [shade(col, -0.55), col, shade(col, 0.15)])); g.save(); g.clip(); g.strokeStyle = alpha(c, 0.75); g.lineWidth = 5; curve(g, pts, true); g.stroke(); g.restore() }
  const head = (cx, cy, rx, ry, jaw = 0.86) => {
    const pts = [[cx - rx, cy - ry * 0.2], [cx - rx * 0.7, cy - ry], [cx + rx * 0.4, cy - ry * 1.04], [cx + rx, cy - ry * 0.35], [cx + rx * 0.96, cy + ry * 0.3], [cx + rx * 0.62, cy + ry], [cx - rx * 0.2 * jaw, cy + ry * 1.02], [cx - rx * 0.86, cy + ry * 0.45]]
    fill(pts, linear(g, cx - rx, 0, cx + rx, 0, [shade(S, -0.62), shade(S, -0.25), S, shade(S, 0.16)]))
    // Nose, eyes, mouth in three-quarter view looking right
    g.strokeStyle = shade(S, -0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(cx + rx * 0.5, cy - ry * 0.2); g.quadraticCurveTo(cx + rx * 0.98, cy + ry * 0.18, cx + rx * 0.5, cy + ry * 0.22); g.stroke()
    const shut = Math.sin(t * 0.9 + rx) > 0.985
    for (const [ex, w] of [[cx + rx * 0.02, 6], [cx + rx * 0.68, 4.6]]) {
      g.fillStyle = '#f3ece0'; if (!shut) { g.beginPath(); g.ellipse(ex, cy - ry * 0.1, w, 3.6, 0, 0, TAU); g.fill(); g.fillStyle = '#1b1412'; dot(g, ex + 1.8, cy - ry * 0.1, 2.5); g.fillStyle = '#fff'; dot(g, ex + 1, cy - ry * 0.1 - 1, 0.8) }
      g.strokeStyle = shade(S, -0.7); g.lineWidth = 1.8; g.beginPath(); g.moveTo(ex - w - 1, cy - ry * 0.1); g.quadraticCurveTo(ex, cy - ry * 0.1 - (shut ? -2 : 5.4), ex + w + 1, cy - ry * 0.1); g.stroke()
      g.strokeStyle = shade(P.hair, -0.25); g.lineWidth = 3.2; line(g, ex - w - 1, cy - ry * 0.36 - brow * 0.6, ex + w, cy - ry * 0.36 + brow * 0.6)
    }
    const open = talk * (0.5 + 0.5 * Math.abs(Math.sin(t * 15)))
    g.fillStyle = '#3a1514'; g.beginPath(); g.ellipse(cx + rx * 0.4, cy + ry * 0.56, 7.6, 1.3 + open * 4.6, 0.04, 0, TAU); g.fill()
    g.strokeStyle = shade(S, -0.45); g.lineWidth = 1; g.globalAlpha = 0.6; line(g, cx - rx * 0.1, cy + ry * 0.36, cx + rx * 0.02, cy + ry * 0.56); line(g, cx - rx * 0.32, cy - ry * 0.02, cx - rx * 0.2, cy + ry * 0.1); g.globalAlpha = 1
  }
  if (who === 'sorrel') {
    fill([[30, 78], [22, 112], [34, 150], [56, 142], [52, 92]], P.hair)
    body([[8, 168], [22, 128], [58, 114], [104, 114], [138, 128], [152, 168]], P.coat); fill([[46, 118], [80, 134], [116, 116], [108, 106], [56, 106]], '#c9a34a')
    head(80, 78 + nod, 29, 34); fill([[44, 82 + nod], [50, 54 + nod], [66, 52 + nod], [55, 84 + nod], [50, 118 + nod]], P.hair)
    g.fillStyle = linear(g, 20, 0, 140, 0, ['#1d1a11', '#5b4e33']); g.beginPath(); g.ellipse(80, 50 + nod, 62, 11, -0.08, 0, TAU); g.fill(); fill([[46, 50 + nod], [50, 16 + nod], [84, 9 + nod], [112, 22 + nod], [113, 46 + nod], [80, 53 + nod]], linear(g, 40, 0, 120, 0, ['#231f14', '#6a5b3c'])); g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(47, 44 + nod); g.quadraticCurveTo(80, 48 + nod, 112, 39 + nod); g.stroke()
  } else if (who === 'rusk') {
    body([[0, 168], [12, 122], [50, 108], [110, 108], [148, 122], [160, 168]], P.coat); g.fillStyle = '#8a6a48'; rr(g, 46, 124, 68, 50, 6); g.fill(); g.strokeStyle = '#5d4530'; g.lineWidth = 6; line(g, 50, 128, 40, 106); line(g, 110, 128, 118, 106)
    fill([[42, 82 + nod], [36, 48 + nod], [70, 28 + nod], [112, 38 + nod], [116, 62 + nod], [76, 60 + nod], [52, 108 + nod]], shade(P.hair, -0.2)); head(80, 78 + nod, 33, 33, 1.2)
    fill([[44, 66 + nod], [50, 38 + nod], [88, 30 + nod], [114, 48 + nod], [88, 52 + nod], [62, 58 + nod]], P.hair); g.strokeStyle = '#221a18'; g.lineWidth = 9; g.beginPath(); g.moveTo(44, 54 + nod); g.quadraticCurveTo(80, 42 + nod, 115, 50 + nod); g.stroke(); for (const gx of [72, 101]) { g.fillStyle = '#3a2c26'; dot(g, gx, 45 + nod, 11); g.fillStyle = radial(g, gx - 2, 42 + nod, 9, ['#ffe9b0', '#e2792a']); dot(g, gx, 45 + nod, 7.6) }
    g.fillStyle = alpha('#3a1c10', 0.4); dot(g, 62, 92 + nod, 6)
  } else if (who === 'ottoline') {
    body([[22, 168], [34, 128], [62, 116], [98, 116], [126, 128], [140, 168]], P.coat); g.fillStyle = '#eef1f3'; poly(g, [[56, 110], [108, 110], [92, 150], [82, 128], [70, 146]]); g.fill(); g.fillStyle = '#b5533c'; dot(g, 82, 128, 6)
    fill([[50, 84 + nod], [48, 46 + nod], [74, 32 + nod], [112, 50 + nod], [70, 60 + nod]], P.hair); g.fillStyle = linear(g, 40, 0, 90, 0, [shade(P.hair, -0.35), P.hair]); dot(g, 60, 26 + nod, 19); g.strokeStyle = 'rgba(80,90,105,.5)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(60, 26 + nod, 6 + i * 5, 0.4, 3.6); g.stroke() }
    head(82, 80 + nod, 26, 34, 0.7); fill([[54, 74 + nod], [58, 48 + nod], [90, 42 + nod], [110, 58 + nod], [84, 54 + nod], [64, 62 + nod]], P.hair); g.strokeStyle = '#a9b6c0'; g.lineWidth = 1.8; g.beginPath(); g.arc(100, 77 + nod, 9, 0, TAU); g.stroke(); g.beginPath(); g.arc(82, 77 + nod, 9.6, 0, TAU); g.stroke()
  } else if (who === 'thole') {
    body([[12, 168], [24, 126], [58, 112], [102, 112], [136, 126], [150, 168]], P.coat); fill([[36, 132], [42, 84], [62, 112], [80, 134]], shade(P.coat, -0.4)); fill([[124, 132], [122, 88], [102, 112], [86, 134]], shade(P.coat, -0.15)); g.fillStyle = c; for (let i = 0; i < 3; i++) dot(g, 84, 136 + i * 14, 3.4)
    head(82, 76 + nod, 28, 36, 0.8); fill([[52, 76 + nod], [54, 40 + nod], [84, 30 + nod], [112, 48 + nod], [84, 48 + nod], [62, 56 + nod]], P.hair); fill([[76, 100 + nod], [92, 95 + nod], [108, 99 + nod], [100, 118 + nod], [88, 124 + nod], [78, 114 + nod]], P.hair); g.strokeStyle = shade(P.hair, -0.1); g.lineWidth = 5; g.beginPath(); g.moveTo(80, 94 + nod); g.quadraticCurveTo(93, 88 + nod, 108, 94 + nod); g.stroke()
  } else if (who === 'idony') {
    body([[18, 168], [30, 128], [60, 114], [100, 114], [130, 128], [144, 168]], P.coat); g.strokeStyle = '#2f2430'; g.lineWidth = 8; line(g, 112, 116, 60, 168)
    fill([[44, 84 + nod], [40, 44 + nod], [76, 26 + nod], [114, 42 + nod], [116, 66 + nod], [70, 60 + nod], [54, 122 + nod], [36, 122 + nod]], shade(P.hair, -0.25)); head(82, 78 + nod, 29, 33, 0.9); fill([[50, 78 + nod], [50, 42 + nod], [84, 30 + nod], [114, 48 + nod], [98, 58 + nod], [74, 50 + nod], [58, 66 + nod]], P.hair); g.strokeStyle = '#b8b0b8'; g.lineWidth = 3; g.beginPath(); g.moveTo(74, 34 + nod); g.quadraticCurveTo(92, 38 + nod, 106, 52 + nod); g.stroke()
  } else if (P.town) {
    const small = who === 'child' ? 14 : 0
    body([[16 + small, 168], [28 + small, 130], [58, 116 + small], [102, 116 + small], [132 - small, 130], [146 - small, 168]], P.coat)
    fill([[48, 80 + nod], [46, 46 + nod], [76, 30 + nod], [112, 46 + nod], [112, 70 + nod], [70, 62 + nod], [56, 104 + nod]], shade(P.hair, -0.25)); if (who === 'tamsin') { g.fillStyle = P.hair; dot(g, 52, 36 + nod, 15) } if (who === 'child') { g.fillStyle = P.hair; dot(g, 48, 48 + nod, 13); dot(g, 112, 46 + nod, 12) }
    head(82, 80 + nod, 28 - small / 4, 32 - small / 4, 0.95); fill([[52, 74 + nod], [54, 44 + nod], [84, 33 + nod], [112, 50 + nod], [92, 56 + nod], [68, 54 + nod]], P.hair)
    if (who === 'wenna') fill([[46, 66 + nod], [50, 34 + nod], [84, 20 + nod], [114, 42 + nod], [108, 54 + nod], [70, 50 + nod]], P.scarf)
    if (who === 'joss') { fill([[72, 104 + nod], [88, 100 + nod], [106, 100 + nod], [98, 120 + nod], [84, 122 + nod]], P.hair) }
    if (who === 'tamsin') { g.fillStyle = alpha('#3a1c10', 0.35); dot(g, 66, 94 + nod, 4) }
    g.strokeStyle = shade(P.scarf, -0.35); g.lineWidth = 20; g.beginPath(); g.moveTo(48, 122); g.quadraticCurveTo(82, 142, 114, 120); g.stroke(); g.strokeStyle = P.scarf; g.lineWidth = 15; g.stroke()
  }
  g.globalCompositeOperation = 'lighter'
  glow(g, 150, 30, 90, c, 0.2)
  g.globalCompositeOperation = 'source-over'
}
export { makeCanvas }
