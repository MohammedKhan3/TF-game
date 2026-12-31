// Everything audible is synthesised here: effects, voices, ambience and generative music. Starts on the first user gesture.
import { clamp, rng } from './util.js'

const SCALES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], pentatonic: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], whole: [0, 2, 4, 6, 8, 10],
}
const VOICES = {
  nib: { f: 620, type: 'triangle', vary: 0.35, len: 0.045, bright: 3200 }, sorrel: { f: 165, type: 'triangle', vary: 0.12, len: 0.07, bright: 900 },
  rusk: { f: 235, type: 'sawtooth', vary: 0.2, len: 0.045, bright: 1100 }, ottoline: { f: 340, type: 'sine', vary: 0.1, len: 0.06, bright: 1800 },
  thole: { f: 120, type: 'sawtooth', vary: 0.08, len: 0.075, bright: 700 }, idony: { f: 285, type: 'triangle', vary: 0.18, len: 0.055, bright: 1500 },
}
const AIR = 2.8 // a band cut out of noise is about 9 dB quieter than a tone of the same peak
const SURFACE = { stone: [900, 0.9], ash: [500, 1.4], wood: [320, 0.8], metal: [1700, 0.6], grass: [700, 1.5], snow: [1100, 1.7], water: [600, 1.2] }

export class AudioEngine {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, voice: 0.6 }; this.muted = false; this.mood = null; this.amb = null }
  /** Safe to call repeatedly; the context can only start after a gesture. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!AC) return
    let c
    try { c = new AC() } catch { return }
    this.wire(c)
  }
  /** Builds the desk on a context. `offline`: a test renders into a buffer; such a context never says "running" while things are scheduled. */
  wire(c, offline = false) {
    this.ctx = c
    this.offline = offline
    this.out = c.createDynamicsCompressor()
    this.out.connect(c.destination)
    this.master = c.createGain()
    this.master.connect(this.out)
    this.bus = {}
    for (const n of ['music', 'sfx', 'ambience', 'voice']) { this.bus[n] = c.createGain(); this.bus[n].connect(this.master) }
    // Shared reverb: a decaying noise impulse.
    const len = c.sampleRate * 2.6
    const ir = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8 }
    this.verb = c.createConvolver()
    this.verb.buffer = ir
    const wet = c.createGain()
    wet.gain.value = 0.5
    this.verb.connect(wet)
    wet.connect(this.master)
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const nd = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    this.applyVolumes()
    if (this.mood) this.setMood(this.mood, true)
  }
  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes() }
  setMuted(m) { this.muted = m; this.applyVolumes() }
  applyVolumes() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, 0.05)
    for (const n in this.bus) this.bus[n].gain.setTargetAtTime(this.vol[n], t, 0.05)
  }
  get ready() { return this.ctx && (this.offline || this.ctx.state === 'running') && !this.muted }

  // --- building blocks
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d) }
  tone({ f, f2, type = 'sine', t = 0, a = 0.005, d = 0.2, v = 0.2, bus = 'sfx', wet = 0, cut, detune = 0 }) {
    if (!this.ready) return
    const c = this.ctx
    const at = c.currentTime + t
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    o.detune.value = detune
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + a + d)
    const g = c.createGain()
    this.env(g, at, a, v, d)
    let n = o
    if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); n = l }
    n.connect(g)
    g.connect(this.bus[bus])
    if (wet) { const w = c.createGain(); w.gain.value = wet * this.vol[bus]; g.connect(w); w.connect(this.verb) }
    o.start(at)
    o.stop(at + a + d + 0.05)
  }
  noise({ f = 800, f2, q = 1, type = 'bandpass', t = 0, a = 0.003, d = 0.1, v = 0.2, bus = 'sfx', wet = 0 }) {
    if (!this.ready) return
    const c = this.ctx
    const at = c.currentTime + t
    const s = c.createBufferSource()
    s.buffer = this.noiseBuf
    s.loop = true
    const b = c.createBiquadFilter()
    b.type = type
    b.frequency.setValueAtTime(f, at)
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + a + d)
    b.Q.value = q
    const g = c.createGain()
    this.env(g, at, a, bus === 'sfx' ? v * AIR : v, d)
    s.connect(b); b.connect(g); g.connect(this.bus[bus])
    if (wet) { const w = c.createGain(); w.gain.value = wet * this.vol[bus]; g.connect(w); w.connect(this.verb) }
    s.start(at, Math.random())
    s.stop(at + a + d + 0.05)
  }

  // --- effects
  step(surface = 'stone', soft = false) { const [f, k] = SURFACE[surface] ?? SURFACE.stone; const r = 0.85 + Math.random() * 0.3; this.noise({ f: f * r, q: surface === 'metal' ? 6 : 1.1, d: 0.05 * k, v: soft ? 0.05 : 0.11 }); if (surface === 'wood') this.tone({ f: 130 * r, d: 0.06, v: 0.1 }); if (surface === 'metal') this.tone({ f: 640 * r, d: 0.09, v: 0.025, type: 'triangle' }) }
  play(name, o = {}) {
    this.onPlay?.(name) // sound captions work without sound
    if (!this.ready) return
    switch (name) {
      case 'jump': this.noise({ f: 500, f2: 1500, d: 0.12, v: 0.07 }); this.tone({ f: 190, f2: 330, d: 0.1, v: 0.05, type: 'triangle' }); break
      case 'land': this.step(o.surface); this.tone({ f: 95, f2: 55, d: 0.12, v: clamp((o.v ?? 300) / 1800, 0.06, 0.3) }); break
      case 'bounce': this.tone({ f: 180, f2: 620, d: 0.24, v: 0.16, type: 'triangle', wet: 0.3 }); break
      case 'splash': this.noise({ f: 900, f2: 300, d: 0.4, v: 0.2, wet: 0.3 }); break
      case 'interact': this.tone({ f: 520, d: 0.07, v: 0.08, type: 'triangle' }); this.tone({ f: 780, t: 0.05, d: 0.12, v: 0.07, type: 'triangle', wet: 0.2 }); break
      case 'open': this.noise({ f: 300, f2: 1600, d: 0.22, v: 0.08 }); [392, 587].forEach((f, i) => this.tone({ f, t: i * 0.06, d: 0.25, v: 0.05, wet: 0.3 })); break
      case 'close': this.noise({ f: 1600, f2: 300, d: 0.18, v: 0.07 }); this.tone({ f: 392, f2: 294, d: 0.18, v: 0.05 }); break
      case 'type': this.noise({ f: 2600 + Math.random() * 1200, q: 2, d: 0.022, v: 0.07 }); break
      case 'tick': this.tone({ f: 900, d: 0.03, v: 0.04, type: 'square', cut: 2400 }); break
      case 'plan': [523, 659, 784, 988, 1175].forEach((f, i) => this.tone({ f, t: i * 0.055, a: 0.03, d: 0.7, v: 0.045, wet: 0.8 })); this.noise({ f: 5200, q: 3, a: 0.2, d: 0.8, v: 0.02, wet: 0.6 }); break
      case 'whoosh': this.noise({ f: 350, f2: 1400, a: 0.06, d: 0.16, v: 0.06 }); break
      case 'lock': this.tone({ f: 150 * (o.k ?? 1), f2: 80, d: 0.1, v: 0.17, type: 'triangle' }); this.noise({ f: 2400, q: 3, d: 0.06, v: 0.09 }); this.tone({ f: 660 * (o.k ?? 1), d: 0.32, v: 0.03, wet: 0.5 }); break
      case 'applied': [0, 4, 7, 12, 16].forEach((s, i) => this.tone({ f: 262 * 2 ** (s / 12), t: i * 0.08, a: 0.01, d: 1.2, v: 0.08, type: 'triangle', wet: 0.7 })); break
      case 'destroy': this.noise({ f: 1400, f2: 120, a: 0.02, d: 0.7, v: 0.14, wet: 0.5 }); this.tone({ f: 220, f2: 55, d: 0.7, v: 0.12, type: 'sawtooth', cut: 700, wet: 0.4 }); break
      case 'error': this.tone({ f: 196, d: 0.18, v: 0.1, type: 'triangle' }); this.tone({ f: 185, t: 0.11, d: 0.32, v: 0.1, type: 'triangle', wet: 0.2 }); break
      case 'ok': this.tone({ f: 587, d: 0.12, v: 0.06, type: 'triangle' }); this.tone({ f: 880, t: 0.08, d: 0.3, v: 0.06, type: 'triangle', wet: 0.4 }); break
      case 'pickup': [659, 880, 1319].forEach((f, i) => this.tone({ f, t: i * 0.06, d: 0.35, v: 0.06, wet: 0.5 })); break
      case 'paper': this.noise({ f: 2400, f2: 3800, q: 0.8, a: 0.02, d: 0.13, v: 0.09 }); this.noise({ f: 1700, q: 1.2, t: 0.12, a: 0.01, d: 0.09, v: 0.05 }); break
      case 'checkpoint': [440, 554, 659].forEach((f, i) => this.tone({ f, t: i * 0.1, a: 0.02, d: 0.8, v: 0.05, wet: 0.7 })); break
      case 'lamp': this.noise({ f: 1200, f2: 3000, d: 0.12, v: 0.06 }); this.tone({ f: 523, a: 0.05, d: 1.1, v: 0.07, wet: 0.7 }); break
      case 'fall': this.tone({ f: 300, f2: 70, d: 0.6, v: 0.09, type: 'triangle', wet: 0.4 }); break
      case 'achievement': [523, 659, 784, 1047].forEach((f, i) => this.tone({ f, t: i * 0.09, d: 0.5, v: 0.07, type: 'triangle', wet: 0.5 })); break
      case 'thud': this.tone({ f: 70, f2: 35, d: 0.5, v: 0.3 }); this.noise({ f: 200, d: 0.3, v: 0.12 }); break
      case 'stamp': this.tone({ f: 120, f2: 60, d: 0.14, v: 0.26, type: 'triangle' }); this.noise({ f: 700, d: 0.05, v: 0.14 }); break
      case 'warm': this.tone({ f: 73, f2: 110, a: 0.9, d: 2.6, v: 0.13, type: 'sawtooth', cut: 420, wet: 0.5 }); [294, 440, 587].forEach((f, i) => this.tone({ f, t: 0.5 + i * 0.35, a: 0.25, d: 1.8, v: 0.045, wet: 0.8 })); break
      case 'secret': [784, 988, 1175, 1568].forEach((f, i) => this.tone({ f, t: i * 0.13, a: 0.02, d: 0.9, v: 0.05, wet: 0.8 })); this.noise({ f: 2600, f2: 3400, q: 9, a: 0.5, d: 1.2, v: 0.03, wet: 0.6 }); break
      case 'gust': this.noise({ f: 260, f2: 900, q: 1.2, a: 0.5, d: 1.5, v: 0.09, wet: 0.3 }); break
      case 'cloth': this.noise({ f: 420, f2: 190, q: 0.9, a: 0.02, d: 0.22, v: 0.16 }); this.noise({ f: 1300, q: 1.4, t: 0.05, d: 0.09, v: 0.05 }); break
      case 'hint': this.tone({ f: 1175, d: 0.07, v: 0.08, type: 'triangle' }); this.tone({ f: 1175, t: 0.18, d: 0.07, v: 0.07, type: 'triangle' }); break
      case 'note': this.tone({ f: o.f ?? 262, t: o.t ?? 0, a: 0.008, d: o.long ? 2.6 : 0.9, v: 0.11, type: 'triangle', cut: 2600, wet: 0.8 }); this.tone({ f: (o.f ?? 262) * 2.003, t: o.t ?? 0, a: 0.004, d: 0.4, v: 0.03, wet: 0.8 }); break
      case 'chain': for (let i = 0; i < 9; i++) { this.noise({ f: 2600 + (i % 3) * 500, q: 5, t: i * 0.22, d: 0.05, v: 0.07, wet: 0.2 }); this.tone({ f: 340 + (i % 2) * 40, t: i * 0.22, d: 0.05, v: 0.025, type: 'triangle' }) } break
      case 'pour': this.noise({ f: 520, f2: 1500, q: 3, a: 0.15, d: 1.5, v: 0.12, wet: 0.2 }); for (let i = 0; i < 7; i++) this.tone({ f: 210 + i * 34, f2: 260 + i * 40, t: 0.1 + i * 0.19, d: 0.11, v: 0.05 }); break
      case 'bell': this.tone({ f: 294, a: 0.004, d: 4.2, v: 0.14, wet: 0.9 }); this.tone({ f: 811, a: 0.003, d: 2.2, v: 0.035, wet: 0.9 }); break
      default: break
    }
  }
  voice(who, ch) {
    const v = VOICES[who]
    if (!v || !this.ready || !/[a-z0-9]/i.test(ch)) return
    const k = 1 + ((ch.toLowerCase().charCodeAt(0) % 11) / 11 - 0.5) * v.vary * 2
    this.tone({ f: v.f * k, type: v.type, d: v.len, v: 0.09, bus: 'voice', cut: v.bright })
  }

  // --- mood: ambience + generative music
  /** mood: {root (Hz), scale, tempo, density, bright, wind, hum, drip, seed} */
  setMood(mood, force) {
    if (!force && this.mood === mood) return
    this.mood = mood
    if (!this.ctx) return
    this.stopMood()
    if (!mood) return
    const c = this.ctx
    const t = c.currentTime
    const amb = c.createGain()
    amb.gain.setValueAtTime(0, t)
    amb.gain.linearRampToValueAtTime(1, t + 2.5)
    amb.connect(this.bus.ambience)
    const nodes = []
    const wind = (f, q, v, rate) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = 0.7
      const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q
      const g = c.createGain(); g.gain.value = v
      const l = c.createOscillator(); l.frequency.value = rate
      const lg = c.createGain(); lg.gain.value = v * 0.7
      const lf = c.createGain(); lf.gain.value = f * 0.35
      l.connect(lg); lg.connect(g.gain); l.connect(lf); lf.connect(b.frequency)
      s.connect(b); b.connect(g); g.connect(amb)
      s.start(); l.start(); nodes.push(s, l)
    }
    if (mood.wind) { wind(320, 1.4, 0.1 * mood.wind, 0.07); wind(780, 3, 0.035 * mood.wind, 0.11) }
    if (mood.hum) for (const [m, v] of [[1, 0.05], [1.5, 0.02], [2.01, 0.018]]) { const o = c.createOscillator(); o.frequency.value = (mood.root ?? 110) / 2 * m; o.type = 'triangle'; const g = c.createGain(); g.gain.value = v * mood.hum; o.connect(g); g.connect(amb); o.start(); nodes.push(o) }
    this.amb = { gain: amb, nodes }
    const r = rng(mood.seed ?? 'mood')
    this.gen = { r, bar: 0, next: t + 0.6, degree: 0, last: 4 }
  }
  stopMood() {
    if (!this.amb) return
    const t = this.ctx.currentTime
    const { gain, nodes } = this.amb
    gain.gain.cancelScheduledValues(t)
    gain.gain.setTargetAtTime(0, t, 0.5)
    for (const n of nodes) n.stop(t + 2.5)
    this.amb = null
    this.gen = null
  }
  note(semi) { return (this.mood.root ?? 110) * 2 ** (semi / 12) }
  deg(d) { const s = SCALES[this.mood.scale] ?? SCALES.aeolian; const n = s.length; return s[((d % n) + n) % n] + 12 * Math.floor(d / n) }
  /** Called every frame; schedules one bar ahead. */
  update() {
    const G = this.gen
    if (!G || !this.ready) return
    const m = this.mood
    const now = this.ctx.currentTime
    if (now < G.next - 0.3) return
    if (now > G.next + 1) G.next = now + 0.1
    const beat = 60 / (m.tempo ?? 60)
    const at = G.next - now
    const { r } = G
    const PROG = m.prog ?? [0, 5, 3, 4, 0, 2, 5, 4]
    const root = PROG[G.bar % PROG.length]
    const bright = m.bright ?? 0.5
    // Pad
    for (const [d, v] of [[0, 0.05], [2, 0.035], [4, 0.035], [r() < 0.4 ? 6 : 7, 0.022]]) {
      const f = this.note(this.deg(root + d) + (d === 0 ? 0 : 12) - 12 * (root > 3 ? 1 : 0))
      for (const dt of [-5, 5]) this.tone({ f, t: at, a: beat * 1.6, d: beat * 3.4, v, type: 'sawtooth', cut: 260 + 700 * bright, bus: 'music', wet: 0.5, detune: dt })
    }
    // Sparse melody walking near the last note
    for (let i = 0; i < 8; i++) {
      if (r() > (m.density ?? 0.3) * (i % 2 ? 0.7 : 1.25)) continue
      G.last = clamp(G.last + r.int(-2, 2), 0, 10)
      const f = this.note(this.deg(G.last) + 24)
      this.tone({ f, t: at + i * beat / 2, a: 0.012, d: 1.4 + r() * 1.6, v: 0.045 + r() * 0.03, type: 'triangle', cut: 900 + 2600 * bright, bus: 'music', wet: 0.9 })
      this.tone({ f: f * 2.003, t: at + i * beat / 2, a: 0.004, d: 0.5, v: 0.012, bus: 'music', wet: 0.9 })
    }
    if (m.pulse) for (let i = 0; i < 8; i++) if (r() < m.pulse) this.noise({ f: i % 4 ? 3400 : 180, q: 1.5, t: at + i * beat / 2, d: 0.07, v: i % 4 ? 0.02 : 0.12, bus: 'music' })
    if (m.drip && r() < m.drip) this.tone({ f: 900 + r() * 900, f2: 1900, t: at + r() * 3, d: 0.09, v: 0.05, bus: 'ambience', wet: 1 })
    G.bar++
    G.next += beat * 4
  }
}
