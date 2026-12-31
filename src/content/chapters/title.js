// The place behind the main menu: a gorge, a waiting bridge, and two people looking at it.
export default {
  id: 'title', hidden: true, title: 'Title', theme: { extends: 'outpost', orb: { x: 0.87, y: 0.2, r: 30, color: '#ffe2b0', halo: 300 } }, size: { w: 64, h: 24 }, spawn: { x: 32.6, y: 15 }, config: { sites: [], workspaces: { main: { files: {} } }, puzzles: [] },
  solids: [[0, 15, 34, 9], [46, 15, 18, 9], [51, 12.5, 13, 2.5], [0, 13, 21, 2]],
  decor: [
    ['deadtree', 24.6, 15, { s: 1.7 }], ['lamppost', 29.4, 15, { lit: true, h: 3.4 }], ['socket', 33.2, 15], ['socket', 46.8, 15, { flip: true }], ['rock', 26.4, 15, { s: 0.7 }], ['grass', 27.4, 15], ['grass', 31.1, 15], ['grass', 48.4, 15],
    ['lamppost', 53, 12.5, { h: 3 }], ['deadtree', 56.4, 12.5, { s: 1.4 }], ['fence', 47.6, 15, { w: 3 }], ['grass', 52, 12.5], ['cable', 17, 9.6, { x2: 29.4, y2: 11.7, sag: 1.4 }],
  ],
  sockets: [{ type: 'reach_bridge', site: 'gorge', x: 34, y: 15 }],
}
