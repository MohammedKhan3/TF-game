// One theme per place. Colours come from STORY_BIBLE.md section 4; the extra tones are mixes of them.
// sky: top -> horizon. ridge: far -> near. darkness: strength of the lighting mask.
export const THEMES = {
  outpost: {
    sky: ['#0d1320', '#1b2433', '#3d4f66', '#8a7f7c', '#d9a066'], fog: '#5d6f88', ridge: ['#4a5d77', '#36475f', '#263449', '#192334'], ink: '#0b101a',
    ground: { base: '#2d3a4e', deep: '#0d131e', top: '#8d97a6', rim: '#e8c79a', line: '#101724' }, light: '#e8a23d', pale: '#f3e3c2', metal: '#4c5a6e', wood: '#5a4636',
    orb: { x: 0.72, y: 0.34, r: 26, color: '#ffe2b0', halo: 260 }, stars: 0.8, feature: 'pylons', style: 'rock', surface: 'ash', weather: 'ash', darkness: 0.36, dark: '#070b16', fogA: 0.62,
    music: { root: 110, scale: 'aeolian', tempo: 54, density: 0.26, bright: 0.35, wind: 1, hum: 0.2, seed: 'outpost', prog: [0, 5, 2, 4] },
  },
  forest: {
    sky: ['#071718', '#0f2a2a', '#1f5148', '#2f6f5e', '#9fd8b4'], fog: '#4f9a80', ridge: ['#2d6a5a', '#1f4f46', '#153a36', '#0d2626'], ink: '#061212',
    ground: { base: '#17302b', deep: '#071312', top: '#4fa07c', rim: '#c8f0cf', line: '#0a1b19' }, light: '#f2c14e', pale: '#d8f3de', metal: '#4a6f68', wood: '#4d4634',
    orb: { x: 0.3, y: 0.3, r: 18, color: '#e9ffe9', halo: 300 }, stars: 0.35, feature: 'masts', shafts: '#9fd8b4', style: 'moss', surface: 'grass', weather: 'spores', darkness: 0.36, dark: '#031010', fogA: 0.6,
    music: { root: 130.8, scale: 'dorian', tempo: 62, density: 0.42, bright: 0.55, wind: 0.6, hum: 0.5, seed: 'forest' },
  },
  vault: {
    sky: ['#150c22', '#2a1b3d', '#46306a', '#6b4e9b', '#a487b8'], fog: '#6b4e9b', ridge: ['#513a78', '#3d2a5c', '#2c1d44', '#1d122f'], ink: '#0f0819',
    ground: { base: '#33234a', deep: '#130b20', top: '#8a73a8', rim: '#e8c86a', line: '#1a1029' }, light: '#d9b44a', pale: '#efe6d2', metal: '#8a6f3a', wood: '#5b3d3a',
    orb: null, stars: 0, feature: 'columns', shafts: '#d9b44a', style: 'masonry', surface: 'stone', weather: 'dust', darkness: 0.44, dark: '#0a0514', fogA: 0.4, indoor: true,
    music: { root: 98, scale: 'phrygian', tempo: 66, density: 0.38, bright: 0.45, wind: 0.15, hum: 0.8, drip: 0.5, seed: 'vault' },
  },
  factory: {
    sky: ['#160c09', '#2b1a14', '#5c2a1f', '#a8432f', '#f08a3c'], fog: '#a8583a', ridge: ['#74382a', '#54281f', '#3a1c16', '#25120e'], ink: '#120806',
    ground: { base: '#3a2821', deep: '#150c09', top: '#8c7568', rim: '#ffb066', line: '#1c100c' }, light: '#f08a3c', pale: '#d8d2c4', metal: '#6f6259', wood: '#6b4630',
    orb: { x: 0.6, y: 0.4, r: 40, color: '#ffb066', halo: 340 }, stars: 0, feature: 'chimneys', style: 'plate', surface: 'metal', weather: 'embers', darkness: 0.42, dark: '#0f0503', fogA: 0.5,
    music: { root: 87.3, scale: 'dorian', tempo: 96, density: 0.4, bright: 0.6, wind: 0.2, hum: 1, pulse: 0.55, seed: 'factory' },
  },
  library: {
    sky: ['#0c0e14', '#14171f', '#25303b', '#394b59', '#7f95a3'], fog: '#7b909d', ridge: ['#37474f', '#2a3741', '#1e2830', '#141a21'], ink: '#0a0c11',
    ground: { base: '#2b353f', deep: '#0e1218', top: '#c9d6df', rim: '#f0f7fb', line: '#151b22' }, light: '#dfe9ef', pale: '#eef5f8', metal: '#5f717d', wood: '#4c4440',
    orb: null, stars: 0, feature: 'shelves', shafts: '#c9d6df', style: 'frost', surface: 'wood', weather: 'dust', darkness: 0.4, dark: '#06080d', fogA: 0.5, indoor: true, accent: '#b5533c',
    music: { root: 103.8, scale: 'aeolian', tempo: 44, density: 0.2, bright: 0.3, wind: 0.3, hum: 0.3, seed: 'library' },
  },
  mines: {
    sky: ['#060507', '#0c0a0d', '#1b1413', '#2f211a', '#4a3426'], fog: '#3b2c25', ridge: ['#2a1e18', '#1f1613', '#16100f', '#0e0a0b'], ink: '#070507',
    ground: { base: '#2c211d', deep: '#0a0708', top: '#6b4e3a', rim: '#e09a4a', line: '#120c0b' }, light: '#c97b2a', pale: '#f0d9b8', metal: '#5e5148', wood: '#6a4a2e',
    orb: null, stars: 0, feature: 'timbers', style: 'mine', surface: 'stone', weather: 'motes', darkness: 0.72, dark: '#030204', fogA: 0.4, indoor: true, accent: '#5fd0c5',
    music: { root: 73.4, scale: 'phrygian', tempo: 50, density: 0.24, bright: 0.25, wind: 0.35, hum: 0.8, drip: 0.9, seed: 'mines' },
  },
  citadel: {
    sky: ['#56718c', '#8fa6b8', '#c5cfd4', '#e9e4da', '#fbf3e2'], fog: '#e6e6e0', ridge: ['#b9c3c9', '#9aa9b4', '#7b8c9a', '#5a6c7c'], ink: '#2d3e50',
    ground: { base: '#a9b0b3', deep: '#4c5c6b', top: '#f5f1e8', rim: '#ffffff', line: '#75838e' }, light: '#fff0cf', pale: '#ffffff', metal: '#8794a0', wood: '#7d6a5c',
    orb: { x: 0.35, y: 0.3, r: 30, color: '#ffffff', halo: 320 }, stars: 0, feature: 'towers', style: 'ashlar', surface: 'stone', weather: 'petals', darkness: 0.06, dark: '#1a2736', fogA: 0.7, accent: '#c1121f', day: true,
    music: { root: 146.8, scale: 'lydian', tempo: 58, density: 0.34, bright: 0.7, wind: 0.8, hum: 0.2, seed: 'citadel' },
  },
  core: {
    sky: ['#050811', '#0a0f1e', '#152a4c', '#26456e', '#c98f5a'], fog: '#3f618c', ridge: ['#25426a', '#1a3152', '#11213b', '#0a1427'], ink: '#050911',
    ground: { base: '#1a2740', deep: '#070c18', top: '#5b7ba6', rim: '#ffd38a', line: '#0c1424' }, light: '#ffd38a', pale: '#ffffff', metal: '#4a6186', wood: '#4a4452',
    orb: { x: 0.8, y: 0.5, r: 34, color: '#ffd38a', halo: 420 }, stars: 1, feature: 'ring', style: 'plate', surface: 'metal', weather: 'dust', darkness: 0.5, dark: '#02040b', fogA: 0.65,
    music: { root: 110, scale: 'lydian', tempo: 60, density: 0.34, bright: 0.55, wind: 0.7, hum: 0.6, seed: 'core' },
  },
}
/** Theme by name, or an object extending one: {extends: 'outpost', darkness: .7}. */
export function theme(t) {
  if (typeof t === 'string') { if (!THEMES[t]) throw new Error(`unknown theme "${t}"`); return { name: t, ...THEMES[t] } }
  return { ...theme(t.extends ?? 'outpost'), ...t }
}
export const HOLO = { create: '#4fe3d0', update: '#ffb340', delete: '#ff4d4d', replace: '#ff6a5a', read: '#b48cff' }
