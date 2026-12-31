// The slate: file tabs, HCL editor and terminal in the lower part of the screen. DOM only; the simulator is reached through game.exec().
import { fmt, highlight, splitLine } from '../tf/index.js'
import { clamp, makeCanvas, rng } from '../engine/util.js'
import { clear, focusables, h, icon } from './dom.js'

const LOCK = '.terraform.lock.hcl'
const CHIPS = ['init', 'validate', 'plan', 'apply', 'fmt', 'state list', 'output', 'destroy']
const SUBCOMMANDS = ['init', 'validate', 'plan', 'apply', 'destroy', 'fmt', 'output', 'show', 'state list', 'state show', 'state mv', 'state rm', 'import', 'force-unlock', 'providers', 'console', 'version', 'graph']
const FLAGS = { init: ['-upgrade', '-reconfigure', '-migrate-state'], plan: ['-out=', '-var', '-target=', '-destroy', '-refresh-only', '-replace='], apply: ['-auto-approve', '-var', '-target=', '-refresh-only', '-replace='], destroy: ['-auto-approve', '-target='], output: ['-json', '-raw'], fmt: ['-check', '-recursive'] }

/** How many braces are open in front of every character. Strings, templates and comments do not count. */
export function braces(text) {
  const depth = new Uint16Array(text.length + 1)
  let n = 0
  let at = 0
  const walk = toks => { for (const t of toks) { const code = !/string|comment|escape|interp|error/.test(t.cls); for (const c of t.text) { depth[at++] = n; if (code) { if (c === '{') n++; else if (c === '}') n = Math.max(0, n - 1) } } } }
  try { walk(highlight(text)) } catch { walk([{ text, cls: 'plain' }]) }
  depth[text.length] = n
  return { depth, open: n }
}

export class Slate {
  constructor(root, game) {
    this.game = game
    this.open = false
    this.file = null
    this.marks = {} // file -> [{line, text, severity}]
    this.history = []
    this.hi = 0
    this.pending = [] // terminal lines waiting to be printed
    this.scroll = {}
    this.back = h('canvas.slate-back', { 'aria-hidden': true })
    this.tabs = h('div.tabs', { role: 'tablist', 'aria-label': 'Files' })
    this.dirs = h('div.dirs', { role: 'tablist', 'aria-label': 'Folders' })
    this.hl = h('pre.code-hl', { 'aria-hidden': true })
    this.gutter = h('div.gutter', { 'aria-hidden': true })
    this.area = h('textarea.code-in', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', wrap: 'off', 'aria-label': 'Configuration editor' })
    this.note = h('div.ed-note', { role: 'status' })
    this.tray = h('div.tray', { 'aria-label': 'Found fragments' })
    this.out = h('div.term-out', { role: 'log', 'aria-live': 'polite', 'aria-label': 'Terminal output', tabindex: '0' })
    this.inp = h('input.term-in', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Terminal command', enterkeyhint: 'go' })
    this.ghost = h('span.term-ghost', { 'aria-hidden': true })
    this.ps1 = h('span.ps1', {}, '$')
    this.chips = h('div.chips', { 'aria-label': 'Quick commands' })
    this.sim = h('details.sim', {}, h('summary', { 'aria-label': 'About this simulation' }, h('span.lg', {}, 'simulation'), h('span.sm', {}, '?')), h('p', {}, 'This slate runs a simulator written for this game. It reads real HCL and follows Terraform 1.x, but every provider, bridge and lamp is fictional. Nothing here reaches a cloud, a registry or your computer.', h('button.btn', { onclick: () => { this.sim.open = false; game.ui.differences() } }, 'What is different')))
    this.edPane = h('div.pane.ed', {}, h('div.tabbar', {}, this.dirs, this.tabs), h('div.code', {}, this.gutter, h('div.code-wrap', {}, this.hl, this.area)), this.note, this.tray)
    this.termPane = h('div.pane.term', {}, h('div.termbar', {}, h('span.termname', {}, 'terminal'), this.gauge = h('span.gauge', { hidden: true })), this.out, h('label.term-line', {}, this.ps1, h('span.term-field', {}, this.ghost, this.inp)), this.chips)
    // One set of tools for page and terminal: always on screen, whichever of the two a small screen shows.
    const both = (word, small) => [h('span.lg', {}, word), h('span.sm', {}, small)]
    this.tools = h('div.tools', {}, this.sim, this.ask = h('button.x.ask', { onclick: () => game.hint(), 'aria-label': 'Ask Nib' }, both('ask Nib', icon('hint'))), h('button.x', { onclick: () => game.ui.restore(), 'aria-label': 'Restore the page or the place' }, both('restore', icon('back'))), h('button.x.shut', { onclick: () => game.closeSlate(), 'aria-label': 'Close the slate (Escape)' }, both('esc', icon('close'))))
    this.swap = h('div.swap', { role: 'tablist' }, h('button', { onclick: () => this.pane('ed') }, 'Page'), h('button', { onclick: () => { this.pane('term'); this.el.classList.remove('peek') } }, 'Terminal'))
    this.el = h('section.slate', { hidden: true, 'aria-label': 'Slate' }, this.back, this.swap, h('div.slate-in', {}, this.edPane, this.termPane), this.tools, h('div.sr', {}, 'Control+Enter moves between page and terminal. Escape closes the slate.'))
    root.append(this.el)
    this.pane('ed')
    this.wire()
  }
  get ws() { return this.game.ws }
  pane(p) { this.el.dataset.pane = p; if (p === 'ed') this.el.classList.remove('peek'); [...this.swap.children].forEach((b, i) => b.classList.toggle('on', (i === 0) === (p === 'ed'))) }

  wire() {
    const { area, inp } = this
    // Until the page has been touched, Enter belongs to the talk that was on screen a moment ago.
    for (const ev of ['pointerdown', 'input']) area.addEventListener(ev, () => { this.untouched = false })
    area.addEventListener('input', () => { this.store(); this.paint(); this.game.audio.play('type') })
    area.addEventListener('scroll', () => this.sync())
    area.addEventListener('keydown', e => this.edKey(e))
    inp.addEventListener('keydown', e => this.termKey(e))
    inp.addEventListener('input', () => this.suggest())
    // Clicking "on main.tf line 14" goes there.
    this.out.addEventListener('click', e => { const m = /on (\S+) line (\d+)/.exec(e.target.textContent ?? ''); if (m && e.target.classList.contains('l') && !String(getSelection())) this.goto(m[1], Number(m[2])) })
    this.out.addEventListener('mouseup', () => { if (!String(getSelection())) inp.focus({ preventScroll: true }) })
    this.el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.game.closeSlate() } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (document.activeElement === area) { this.pane('term'); inp.focus() } else { this.pane('ed'); area.focus() } } else if (e.key === 'Tab' && e.target !== area && e.target !== inp) { const f = focusables(this.el); const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus() }
      e.stopPropagation()
    })
    new ResizeObserver(() => { if (this.open) this.paintBack() }).observe(this.el)
  }

  // --- opening
  show() {
    this.open = true
    this.untouched = true
    this.el.hidden = false
    this.refresh()
    this.paintBack()
    requestAnimationFrame(() => this.el.classList.add('up'))
    if (!this.greeted) { this.greeted = true; this.print([{ text: 'Buttons below, or type. "help" lists what the slate knows.', cls: 'dim' }]) }
    if (!this.scroll.seen) { this.scroll.seen = true; this.aim() }
    ;(matchMedia('(pointer: coarse)').matches ? this.out : this.focusFirst === 'term' ? this.inp : this.area).focus({ preventScroll: true })
  }
  /** Selects a line of a file, for Nib and for clicks on an error. */
  goto(file, line) {
    if (this.ws.files[file] === undefined) return
    if (this.file !== file) { this.file = file; this.refresh() }
    const lines = this.area.value.split('\n')
    const at = lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0)
    this.pane('ed')
    if (this.open) this.area.focus({ preventScroll: true })
    this.area.setSelectionRange(at, at + (lines[line - 1]?.length ?? 0))
    this.reveal(line)
  }
  reveal(line) { const lh = parseFloat(getComputedStyle(this.area).lineHeight) || 19; const y = (line - 1) * lh; if (y < this.area.scrollTop || y > this.area.scrollTop + this.area.clientHeight - lh * 2) this.area.scrollTop = Math.max(0, y - this.area.clientHeight / 2); this.sync() }
  /** A pencil dot in the margin where the hint is about: the line holding `text`, or the end of the page. */
  pencil(text) { this.dot = text; if (this.open) { this.paint(); const n = this.dotLine(); if (n) this.reveal(n) } }
  dotLine() { if (!this.dot) return 0; const lines = this.area.value.split('\n'); const i = lines.findIndex(l => l.includes(this.dot)); return i >= 0 ? i + 1 : lines.length }
  offer(on) { if (this.offered !== on) { this.offered = on; this.ask.classList.toggle('ready', on) } }
  /** `timber 12 / 20`: what the place can spend. Only where there is a store. */
  paintGauge() {
    const { cloud } = this.game.session
    const store = cloud.find('reach_store')?.attrs
    this.gauge.hidden = !store
    if (!store) return
    const used = { timber: cloud.list('reach_bridge').reduce((n, b) => n + b.attrs.length, 0), oil: cloud.list('reach_lamp').reduce((n, b) => n + b.attrs.brightness, 0) }
    this.gauge.replaceChildren(...['timber', 'oil'].filter(k => store[k] !== undefined && (k === 'timber' || used.oil || this.game.found.some(f => f.id === 'lamp'))).map(k => h('span', { title: `${store[k] - used[k]} of ${store[k]} left` }, `${k} `, h('b', {}, `${used[k]}/${store[k]}`))))
  }
  /** Forgets everything that belongs to the previous level. */
  reset() { this.file = null; this.marks = {}; this.pending = []; this.scroll = {}; this.greeted = false; this.awaiting = null; this.dot = null; this.rest = []; clear(this.out); this.pane('ed'); this.say(''); this.prompt(null); this.el.classList.remove('busy') }
  /** On a very low screen a plan needs the room more than the page does: only the prompt stays, until somebody asks for the rest. */
  peek(on) { this.el.classList.toggle('peek', on && matchMedia('(max-height: 460px)').matches); if (on) this.pane('term') }
  /** Height that covers the world, in CSS pixels. */
  get height() { return this.el.offsetHeight * (this.el.classList.contains('bow') ? 0.3 : 1) }
  /** Makes way for what was just built, then comes back. Typing goes on meanwhile. */
  bow(s) { if (!this.open) return; this.el.classList.add('bow'); this.bowed = s }
  hide() { this.open = false; this.bowed = 0; this.el.classList.remove('up', 'bow', 'peek'); this.el.hidden = true; document.activeElement?.blur() }
  /** Rebuilds tabs, chips and tray from the workspace. */
  refresh() {
    const ws = this.ws
    if (!ws) return
    const files = this.files()
    if (!files.includes(this.file)) this.file = this.game.wsInfo().open && files.includes(this.game.wsInfo().open) ? this.game.wsInfo().open : files[0]
    const list = this.game.workspaces()
    clear(this.dirs)
    if (list.length > 1) this.dirs.append(...list.map(w => h('button.dir', { role: 'tab', 'aria-selected': String(w.id === this.game.activeWs), disabled: w.locked, title: w.locked ? 'It will not open.' : null, onclick: () => { this.game.useWorkspace(w.id); this.file = null; this.refresh() } }, `${w.label ?? w.id}/`)))
    clear(this.tabs).append(...files.map(f => h('button.tab', { role: 'tab', 'aria-selected': String(f === this.file), onclick: () => this.select(f) }, f, this.marks[f]?.length ? h('i.bad', {}, '!') : null, this.readonly(f) ? h('i.ro', { title: 'read only' }, 'ro') : null)), this.game.wsInfo().newFiles === false ? '' : h('button.tab.new', { onclick: () => this.newFile(), 'aria-label': 'New file' }, '+'))
    this.load()
    this.paintTray()
    this.paintChips()
    this.paintGauge()
  }
  files() { const order = f => (f === 'main.tf' ? 0 : f === LOCK ? 9 : f.includes('/') ? 5 : f.endsWith('.tfvars') ? 3 : 1); return Object.keys(this.ws.files).sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1)) }
  readonly(f) { return f === LOCK || (this.game.wsInfo().readonly ?? []).includes(f) }
  select(f) { this.scroll[this.file] = [this.area.scrollTop, this.area.selectionStart]; this.file = f; this.refresh(); const s = this.scroll[f]; if (s) { this.area.scrollTop = s[0]; this.area.setSelectionRange(s[1], s[1]) } this.area.focus() }
  newFile() {
    const box = h('input.newfile', { type: 'text', value: '', placeholder: 'lights.tf', 'aria-label': 'New file name', spellcheck: 'false' })
    const done = ok => { const n = box.value.trim(); box.remove(); if (ok && /^[\w.-]+(\/[\w.-]+)*\.(tf|tfvars)$/.test(n)) { if (this.ws.files[n] === undefined) this.ws.setFile(n, ''); this.select(n) } else { if (ok && n) this.say('A file name ends in .tf or .tfvars'); this.refresh() } }
    box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(true) } else if (e.key === 'Escape') { e.preventDefault(); done(false) } e.stopPropagation() })
    this.tabs.lastChild.replaceWith(box)
    box.focus()
  }
  load() {
    const text = this.ws.files[this.file] ?? ''
    if (this.area.value !== text) this.area.value = text
    this.area.readOnly = this.readonly(this.file)
    this.edPane.classList.toggle('readonly', this.area.readOnly)
    this.paint()
  }
  /** Opens a page at its first block of substance instead of the preamble. */
  aim() { const lines = this.area.value.split('\n'); const i = lines.findIndex(l => /^(resource|variable|module|locals|data)\b/.test(l)); if (i < 0) return; const at = lines.slice(0, i).join('\n').length + 1; const end = lines.findIndex((l, j) => j > i && l === '}'); const lh = parseFloat(getComputedStyle(this.area).lineHeight) || 19; if ((end < 0 ? lines.length : end) * lh > this.area.clientHeight) this.area.scrollTop = Math.max(0, (i - 1) * lh); this.area.setSelectionRange(at, at); this.sync() }
  store() { this.ws.setFile(this.file, this.area.value); this.game.touched(); if (this.marks[this.file]) { delete this.marks[this.file]; this.say('') } }
  say(t) { this.note.textContent = t }

  // --- editor
  paint() {
    const text = this.area.value
    let toks
    try { toks = highlight(text) } catch { toks = [{ text, cls: 'plain' }] }
    this.hl.replaceChildren(...toks.map(t => (t.cls === 'plain' ? t.text : h(`span.t-${t.cls}`, {}, t.text))), '\n')
    const n = text.split('\n').length
    const marks = new Map((this.marks[this.file] ?? []).map(m => [m.line, m]))
    const dot = this.dotLine()
    this.gutter.replaceChildren(...Array.from({ length: n }, (_, i) => h(marks.has(i + 1) ? `div.ln.${marks.get(i + 1).severity}` : i + 1 === dot ? 'div.ln.dot' : 'div.ln', {}, i + 1)))
    this.hl.querySelectorAll('.errline').forEach(e => e.remove())
    for (const [line, m] of marks) this.hl.append(h(`div.errline.${m.severity}`, { style: `top: calc(var(--lh) * ${line - 1})` }))
    this.sync()
  }
  sync() { const { scrollTop: y, scrollLeft: x } = this.area; this.hl.style.transform = `translate(${-x}px, ${-y}px)`; this.gutter.style.transform = `translateY(${-y}px)` }
  /** Inserts through the browser so that undo keeps working. */
  insert(text) {
    const a = this.area
    if (a.readOnly) return
    a.focus()
    let ok = false
    try { ok = document.execCommand('insertText', false, text) } catch { ok = false }
    if (!ok) { a.setRangeText(text, a.selectionStart, a.selectionEnd, 'end'); this.store(); this.paint() }
  }
  edKey(e) {
    const a = this.area
    const { selectionStart: s, selectionEnd: z, value: v } = a
    if (this.untouched && e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return }
    if (!['Control', 'Shift', 'Meta', 'Alt'].includes(e.key)) this.untouched = false
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      if (a.readOnly) return
      const from = v.lastIndexOf('\n', s - 1) + 1
      if (s !== z || e.shiftKey) {
        const block = v.slice(from, z)
        const next = block.split('\n').map(l => (e.shiftKey ? l.replace(/^ {1,2}/, '') : `  ${l}`)).join('\n')
        a.setSelectionRange(from, z)
        this.insert(next)
        if (s !== z) a.setSelectionRange(from, from + next.length)
        else { const p = Math.max(from, s - (block.length - next.length)); a.setSelectionRange(p, p) }
      } else this.insert('  ')
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !a.readOnly) {
      const line = v.slice(v.lastIndexOf('\n', s - 1) + 1, s)
      const pad = /^ */.exec(line)[0]
      const opens = /[{[(]\s*$/.test(line)
      const closes = /^\s*[}\])]/.test(v.slice(z))
      e.preventDefault()
      this.insert(`\n${pad}${opens ? '  ' : ''}`)
      if (opens && closes) { const p = a.selectionStart; this.insert(`\n${pad}`); a.setSelectionRange(p, p) }
    } else if (e.key === '}' && !a.readOnly && s === z) {
      const from = v.lastIndexOf('\n', s - 1) + 1
      if (/^ {2,}$/.test(v.slice(from, s))) { e.preventDefault(); a.setSelectionRange(s - 2, s); this.insert('}') }
    }
  }
  mark(diags) {
    this.marks = {}
    for (const d of diags ?? []) if (d.file && d.line) (this.marks[d.file] ??= []).push({ line: d.line, text: d.summary, severity: d.severity === 'error' ? 'error' : 'warning' })
    const first = diags?.find(d => d.file && this.ws.files[d.file] !== undefined)
    // A maker's refusal is named by a code; the sentence with the figures is what helps.
    if (first) { this.file = first.file; const why = /: [A-Z]\w+$/.test(first.summary) && first.detail ? first.detail.split(/(?<=\.) If /)[0] : first.summary; this.say(`${first.file} line ${first.line}: ${why}`) } else this.say('')
    this.refresh()
    if (first) { const lh = parseFloat(getComputedStyle(this.area).lineHeight) || 19; const y = (first.line - 1) * lh; if (y < this.area.scrollTop || y > this.area.scrollTop + this.area.clientHeight - lh * 2) this.area.scrollTop = Math.max(0, y - this.area.clientHeight / 2) }
  }
  paintTray() {
    const list = this.game.fragments()
    this.tray.hidden = !list.length
    clear(this.tray).append(h('span.tray-l', {}, 'fragments'), ...list.map(f => h(`button.frag${f.fresh ? '.fresh' : ''}`, { title: `${f.code.trim()}\n\nPut it on the page`, onclick: () => { f.fresh = false; this.insertFragment(f); this.paintTray() } }, icon('slate'), f.title)))
  }
  /**
   * One press never breaks a page. A whole block goes on lines of its own, outside every other block, just below the caret; a loose
   * argument goes on its own line inside the block that holds the caret. A block that is already there is shown instead of doubled.
   */
  insertFragment(f) {
    if (this.area.readOnly) { this.say('This page is read only. Pick another one.'); return }
    const a = this.area
    const v = a.value
    const code = f.code.replace(/^\n+|\s+$/g, '')
    const map = braces(v)
    const top = /^\s*(resource|data|variable|output|locals|module|terraform|provider|import|moved|removed|check)\b/.test(code)
    if (top) {
      const head = /^\s*(\w+)((?:\s+"[^"]*")+)\s*\{/.exec(code)
      if (head) {
        const twin = new RegExp(`^\\s*${head[1]}\\s+${[...head[2].matchAll(/"[^"]*"/g)].map(m => m[0]).join('\\s+')}\\s*\\{`)
        for (const [name, text] of Object.entries(this.ws.files)) {
          if (name.includes('/') || !name.endsWith('.tf')) continue
          const n = text.split('\n').findIndex(l => twin.test(l))
          if (n >= 0) { this.goto(name, n + 1); this.say(`It is on the page already: ${name} line ${n + 1}.`); return }
        }
      }
      // The first line end at or after the caret that is outside every block; else the end of the page.
      let p = a.selectionStart
      while (p < v.length && !(v[p] === '\n' && map.depth[p] === 0)) p++
      const before = v.slice(0, p)
      const after = v.slice(p).replace(/^\n+/, '')
      const lead = before.trim() ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
      a.setSelectionRange(p, v.length - after.length)
      this.insert(`${lead}${code}\n${after ? '\n' : ''}`)
      this.land(before.length + lead.length, code)
    } else {
      const p = a.selectionStart
      if (!map.depth[p]) { this.say('This piece goes inside a block. Put the cursor between its braces first.'); return }
      // Behind the line of the caret, or in front of a line that closes the block.
      let e = v.indexOf('\n', p)
      if (e < 0) e = v.length
      const from = v.lastIndexOf('\n', p - 1) + 1
      const closing = /^\s*\}/.test(v.slice(from, e))
      const at = closing || !map.depth[e] ? from - 1 : e
      const pad = '  '.repeat(Math.max(1, map.depth[Math.max(0, at)] ?? 1))
      a.setSelectionRange(at, at)
      const text = code.split('\n').map(l => pad + l.trimStart()).join('\n')
      this.insert(`\n${text}`)
      this.land(at + 1, text)
    }
    this.game.audio.play('interact')
  }
  /** Shows what was put on the page, caret on its last argument. */
  land(at, code) { const a = this.area; const lines = code.split('\n'); const last = lines.length > 2 ? lines.slice(0, -1).join('\n').length : code.length; a.setSelectionRange(at + last, at + last); a.scrollTop = Math.max(0, (a.value.slice(0, at).split('\n').length - 2) * (parseFloat(getComputedStyle(a).lineHeight) || 19)); this.sync() }

  // --- terminal
  prompt(p) { this.awaiting = p; this.ps1.textContent = p ? (p.kind === 'approve' ? 'Enter a value:' : `${p.message}:`.replace(/^Do you.*:$/, 'Enter a value:')) : '$'; this.el.classList.toggle('asking', !!p); this.paintChips(); this.suggest() }
  paintChips() {
    const a = this.awaiting
    const mk = (label, fn, cls = '') => h(`button.chip${cls}`, { onclick: () => { fn(); if (!matchMedia('(pointer: coarse)').matches) this.inp.focus({ preventScroll: true }) } }, label)
    if (a && a.kind !== 'variable') clear(this.chips).append(mk('yes', () => this.submit('yes'), '.yes'), mk('no', () => this.submit('no'), '.no'))
    else if (a) clear(this.chips)
    else clear(this.chips).append(...(this.game.wsInfo()?.chips ?? CHIPS).map(c => mk(c, () => this.submit(`terraform ${c}`))))
  }
  submit(text) {
    if (this.game.busy) { this.game.skipAnimation(); return }
    if (this.awaiting && this.game.holding) { this.game.holding(); return }
    this.flush()
    const asking = this.awaiting
    this.print([{ text: `${asking ? this.ps1.textContent : '$'} ${text}`, cls: 'cmd' }], true)
    this.inp.value = ''
    if (!asking && text.trim() && this.history.at(-1) !== text) this.history.push(text)
    this.hi = this.history.length
    this.suggest()
    this.game.audio.play('tick')
    if (asking) { this.game.answer(text); return }
    this.runLine(text.trim())
  }
  /**
   * One line, run as a shell would: `&&` goes on after success, `||` after failure, `;` always. A line of terraform commands goes to
   * the simulator whole; a mixed one is taken part by part, and each part waits for the one before it (see `proceed`).
   */
  runLine(line) {
    this.rest = []
    const list = splitLine(line)
    if (!list.length && !list.error && !list.unsupported) return
    if (/^terraform\s+console\s/.test(line) || list.error || list.unsupported || list.every(c => c.words[0] === 'terraform')) { this.game.exec(line); return }
    this.rest = list
    this.proceed(0)
  }
  /** The part that ran last ended with this exit code: starts the next one that is due. The game calls it when a command is finished. */
  proceed(code) {
    while (this.rest?.length) {
      const c = this.rest.shift()
      if ((c.op === '&&' && code) || (c.op === '||' && !code)) continue
      if (c.words[0] === 'terraform') { this.game.exec(c.raw); return }
      code = this.builtin(c.words)
    }
  }
  /** The few words the slate knows besides terraform. Returns the exit code. */
  builtin([name, ...args]) {
    const fail = (text, code = 1) => { this.print([{ text, cls: 'err' }], true); return code }
    switch (name) {
      case 'clear': this.flush(); clear(this.out); return 0
      case 'ls': {
        const found = this.files().filter(f => !args.length || args.some(a => f.startsWith(a)))
        if (args.length && !found.length) return fail(`ls: cannot access '${args[0]}': No such file or directory`, 2)
        this.print([{ text: found.join('  ') || '(empty)' }], true)
        return 0
      }
      case 'cat': {
        let code = 0
        for (const f of args.length ? args : ['']) { const t = this.ws.files[f]; if (t === undefined) code = fail(`cat: ${f}: No such file or directory`); else this.print(t.replace(/\n$/, '').split('\n').map(x => ({ text: x, cls: 'code' })), true) }
        return code
      }
      case 'help': this.print(['terraform init       fetch the makers this page names', 'terraform validate   check that the page makes sense', 'terraform plan       see what would change', 'terraform apply      change it, after a yes', 'terraform fmt        tidy the page', 'ls, cat FILE, clear  look around', 'terraform -help      everything else'].map(x => ({ text: x, cls: 'dim' })), true); return 0
      case 'cd': {
        const id = args[0]?.replace(/\/$/, '').replace(/^\.\.\//, '')
        const w = this.game.workspaces().find(q => q.id === id || q.label === id)
        if (!w || w.locked) return fail(`cd: ${args[0] ?? ''}: ${w ? 'It will not open' : 'No such file or directory'}`)
        this.game.useWorkspace(w.id); this.file = null; this.refresh()
        return 0
      }
      default: return fail(`slate: ${name}: command not found`, 127)
    }
  }
  print(lines, now) { this.pending.push(...lines.map(l => (typeof l === 'string' ? { text: l } : l))); if (now) this.flush() }
  flush() { if (this.pending.length) this.emitLines(this.pending.splice(0)) }
  emitLines(lines) {
    const out = this.out
    const frag = document.createDocumentFragment()
    for (const l of lines) {
      const el = h(`div.l${l.cls ? `.c-${l.cls}` : ''}${/^\s*\u2500{20,}$/.test(l.text ?? '') ? '.rule' : ''}`, {}, l.text || '\u200b')
      if (this.anchor === true && /^( {2}# |(\u2502 )?Error: )/.test(l.text ?? '')) this.anchor = el
      frag.append(el)
    }
    out.append(frag)
    while (out.childElementCount > 900) out.firstChild.remove()
    out.scrollTop = out.scrollHeight
    // Long results stop at the first change or error, not at the closing remarks.
    if (this.anchor && this.anchor !== true) { out.scrollTop = Math.min(out.scrollTop, this.anchor.offsetTop - 6); if (!this.pending.length) this.anchor = null }
  }
  /** Prints queued lines in a quick stream. */
  update(dt) { if (this.bowed > 0 && (this.bowed -= dt) <= 0) this.el.classList.remove('bow'); if (!this.pending.length) return; this.acc = (this.acc ?? 0) + dt * (this.pending.length > 60 ? 900 : 260); const n = Math.floor(this.acc); if (n) { this.acc -= n; this.emitLines(this.pending.splice(0, n)) } }
  suggest() {
    const v = this.inp.value
    const s = this.complete(v)
    this.hint = s && s.startsWith(v) && s !== v ? s : null
    this.ghost.textContent = this.hint ?? ''
  }
  complete(v) {
    if (!v || this.awaiting) return this.awaiting && v && 'yes'.startsWith(v) ? 'yes' : null
    if (!v.startsWith('terraform ')) return ['terraform ', 'clear', 'ls', 'cat main.tf', 'help'].find(c => c.startsWith(v)) ?? (v.startsWith('cat ') ? this.files().map(f => `cat ${f}`).find(f => f.startsWith(v)) : null)
    const rest = v.slice(10)
    const sub = SUBCOMMANDS.find(c => c.startsWith(rest))
    if (sub) return `terraform ${sub}`
    const words = rest.split(' ')
    const last = words.at(-1)
    const base = v.slice(0, v.length - last.length)
    const addrs = (this.ws.state?.resources ?? []).flatMap(r => r.instances.map(i => `${r.module ? `${r.module}.` : ''}${r.mode === 'data' ? 'data.' : ''}${r.type}.${r.name}${i.index_key === undefined ? '' : `[${JSON.stringify(i.index_key)}]`}`))
    const m = /^(-(?:target|replace)=)(.*)$/.exec(last)
    if (m) { const a = addrs.find(x => x.startsWith(m[2])); return a ? base + m[1] + a : null }
    if (last.startsWith('-')) { const f = (FLAGS[words[0]] ?? []).find(x => x.startsWith(last)); return f ? base + f : null }
    if (words[0] === 'state' && words.length > 2) { const a = addrs.find(x => x.startsWith(last)); return a ? base + a : null }
    if (words[0] === 'output') { const o = Object.keys(this.ws.state?.outputs ?? {}).find(x => x.startsWith(last)); return o ? base + o : null }
    if (words[0] === 'apply') { const p = Object.keys(this.ws.plans ?? {}).find(x => x.startsWith(last)); return p && last ? base + p : null }
    return null
  }
  termKey(e) {
    const i = this.inp
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); this.submit(i.value) } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      if (this.awaiting) return
      this.hi = clamp(this.hi + (e.key === 'ArrowUp' ? -1 : 1), 0, this.history.length)
      i.value = this.history[this.hi] ?? ''
      this.suggest()
      i.setSelectionRange(i.value.length, i.value.length) // now, not a frame later: the next key may already select
    } else if (e.key === 'Tab' && !e.shiftKey && i.value) { e.preventDefault(); if (this.hint) { i.value = this.hint; this.suggest() } } else if (e.key === 'ArrowRight' && this.hint && i.selectionStart === i.value.length) { e.preventDefault(); i.value = this.hint; this.suggest() } else if (e.key === 'c' && e.ctrlKey && !String(getSelection())) { e.preventDefault(); this.print([{ text: `${this.ps1.textContent} ${i.value}^C`, cls: 'cmd' }], true); i.value = ''; this.rest = []; if (this.awaiting) { this.ws.abandon(); this.prompt(null); this.game.afterCancel() } this.suggest() } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); clear(this.out) } else if (e.key === 'Tab') { e.preventDefault(); const f = focusables(this.el); f[(f.indexOf(i) + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus() }
  }
  formatFile() { this.area.value = fmt(this.area.value); this.store(); this.paint() }

  // --- frame: a broken slab of slate with light in the crack
  paintBack() {
    const w = this.el.clientWidth
    const H = this.el.clientHeight
    const k = Math.min(devicePixelRatio || 1, 2)
    const c = this.back
    if (!w || (c.width === Math.round(w * k) && c.height === Math.round(H * k))) return
    c.width = Math.round(w * k); c.height = Math.round(H * k)
    const g = c.getContext('2d')
    g.scale(k, k)
    const r = rng('slate')
    const edge = [[0, 12]]
    for (let x = 0; x < w; x += r.range(24, 80)) edge.push([x, 5 + r() * 9])
    edge.push([w, 10], [w, H], [0, H])
    const path = () => { g.beginPath(); edge.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath() }
    path()
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, '#28303b'); gr.addColorStop(0.12, '#1a2029'); gr.addColorStop(1, '#0f1319')
    g.fillStyle = gr; g.fill(); g.save(); g.clip()
    for (let i = 0; i < 260; i++) { g.globalAlpha = r() * 0.09; g.strokeStyle = r() < 0.6 ? '#9fb0c4' : '#000'; g.lineWidth = r.range(0.5, 1.8); const x = r() * w; const y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(20, 160), y + r.range(-5, 5)); g.stroke() }
    // The crack
    g.globalAlpha = 1
    const crack = (x, y, a, n, width, glowOn) => {
      const pts = [[x, y]]
      for (let i = 0; i < n; i++) { a += r.range(-0.7, 0.7); x += Math.cos(a) * r.range(9, 24); y += Math.sin(a) * r.range(9, 24); pts.push([x, y]); if (r() < 0.24 && width > 0.8) crack(x, y, a + r.range(-1.2, 1.2), n / 2, width * 0.5, glowOn) }
      const draw = () => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke() }
      g.lineJoin = 'round'
      if (glowOn) { g.strokeStyle = 'rgba(79,227,208,.10)'; g.lineWidth = width * 7; draw(); g.strokeStyle = 'rgba(79,227,208,.30)'; g.lineWidth = width * 2.4; draw() }
      g.strokeStyle = '#030506'; g.lineWidth = width; draw()
    }
    crack(w * 0.985, 4, 2.2, 11, 2, true); crack(w * 0.002, H * 0.6, -0.3, 6, 1.6, true)
    g.restore()
    path(); g.strokeStyle = 'rgba(190,210,230,.35)'; g.lineWidth = 1.2; g.stroke()
    void makeCanvas
  }
}
