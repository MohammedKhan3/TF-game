// Tiny DOM helpers and shared behaviour for overlays.
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.')
  const el = document.createElement(name || 'div')
  if (cls.length) el.className = cls.join(' ')
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v)
    else if (k === 'html') throw new Error('html is not allowed')
    else if (k in el && !['list', 'form'].includes(k) && typeof v !== 'string') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false).map(k => (typeof k === 'object' ? k : document.createTextNode(k))))
  return el
}
export const clear = el => { el.replaceChildren(); return el }
export const focusables = el => [...el.querySelectorAll('button, input, select, textarea, a[href], [tabindex="0"]')].filter(e => !e.disabled && e.offsetParent !== null)
/** Arrow keys and Tab stay inside an overlay. */
export function trap(el, { arrows = true } = {}) {
  el.addEventListener('keydown', e => {
    const f = focusables(el)
    const i = f.indexOf(document.activeElement)
    const t = document.activeElement
    const range = t?.tagName === 'INPUT' && t.type === 'range'
    const go = n => { e.preventDefault(); f[(n + f.length) % f.length]?.focus() }
    if (e.key === 'Tab') go(i + (e.shiftKey ? -1 : 1))
    else if (arrows && !/^(TEXTAREA|SELECT)$/.test(t?.tagName) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) go(i + (e.key === 'ArrowDown' ? 1 : -1))
    else if (arrows && !range && t?.tagName === 'BUTTON' && t.closest('[data-row]') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) go(i + (e.key === 'ArrowRight' ? 1 : -1))
  })
}
/** *emphasis* in dialogue text becomes <em>. */
export function rich(text) { return text.split(/(\*[^*]+\*)/).filter(Boolean).map(s => (s[0] === '*' && s.at(-1) === '*' && s.length > 2 ? h('em', {}, s.slice(1, -1)) : s)) }
export const ICONS = {
  slate: 'M5 3h14v18H5zM8 7h8M8 11h5M8 15h7', journal: 'M4 4h7a2 2 0 0 1 1 1 2 2 0 0 1 1-1h7v15h-7a2 2 0 0 0-1 1 2 2 0 0 0-1-1H4zM12 5v14', bag: 'M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0', pause: 'M8 5v14M16 5v14', hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z', quest: 'M12 3l8 9-8 9-8-9z',
  hand: 'M9 12V5a1.5 1.5 0 0 1 3 0v6M12 11V4a1.5 1.5 0 0 1 3 0v7M15 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6 7-3 0-4.5-1.5-6-4.5L4 13a1.6 1.6 0 0 1 2.6-1.800L9 14',
  back: 'M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3', close: 'M5 5l14 14M19 5L5 19',
  star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z',
}
const NS = 'http://www.w3.org/2000/svg'
export function icon(name) {
  const s = document.createElementNS(NS, 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(NS, 'path')
  p.setAttribute('d', ICONS[name])
  s.append(p)
  return s
}
