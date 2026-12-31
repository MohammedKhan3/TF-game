// Bundles index.html, styles and ES modules into one self-contained dist/index.html. No dependencies.
// Supports the module syntax used in src/: named/default/namespace imports, export declarations and lists, re-exports.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const names = s => s.replace(/\/\/.*$/gm, '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const [a, b] = x.split(/\s+as\s+/); return [a, b ?? a] })

export async function bundle(entry) {
  const mods = new Map() // path -> {id, code, deps}
  const order = []
  const visit = async (path, stack) => {
    if (stack.includes(path)) throw new Error(`import cycle: ${[...stack, path].map(p => relative(ROOT, p)).join(' -> ')}`)
    if (mods.has(path)) return mods.get(path).id
    const m = { id: mods.size }
    mods.set(path, m)
    let code = await readFile(path, 'utf8')
    const out = []
    const head = []
    const dep = async spec => { if (!spec.startsWith('.')) throw new Error(`${path}: bare import "${spec}"`); return visit(resolve(dirname(path), spec), [...stack, path]) }
    // Statements start at the beginning of a line; that is a rule of this code base.
    const IMPORT = /^import\s+(?:([\w$]+)\s*,?\s*)?(?:\*\s+as\s+([\w$]+)|\{([^}]*)\})?\s*(?:from\s*)?['"]([^'"]+)['"];?[ \t]*(?:\/\/.*)?$/gm
    for (const [all, def, ns, list, spec] of [...code.matchAll(IMPORT)]) {
      const r = `__m[${await dep(spec)}]`
      const parts = [...(def ? [['default', def]] : []), ...(list ? names(list) : [])]
      if (ns) head.push(`const ${ns} = ${r};`)
      if (parts.length) head.push(`const {${parts.map(([a, b]) => (a === b ? a : `${a}: ${b}`)).join(', ')}} = ${r};`)
      code = code.replace(all, '')
    }
    for (const [all, list, spec] of [...code.matchAll(/^export\s*(\*|\{[^}]*\})\s*from\s*['"]([^'"]+)['"];?[ \t]*$/gm)]) {
      const r = `__m[${await dep(spec)}]`
      if (list === '*') out.push(`Object.assign(__e, ${r});`); else for (const [a, b] of names(list.slice(1, -1))) out.push(`__e.${b} = ${r}.${a};`)
      code = code.replace(all, '')
    }
    code = code.replace(/^export\s*\{([^}]*)\};?[ \t]*$/gm, (_, list) => { for (const [a, b] of names(list)) out.push(`__e.${b} = ${a};`); return '' })
    code = code.replace(/^export\s+default\s+/m, () => '__e.default = ')
    code = code.replace(/^export\s+((?:async\s+)?function\s*\*?|class|const|let)\s+([\w$]+)/gm, (_, kind, name) => { if (kind === 'let') throw new Error(`${path}: exported let "${name}" needs live bindings`); out.push(`__e.${name} = ${name};`); return `${kind} ${name}` })
    // Page texts in template strings may hold HCL `import {` blocks; only ES syntax is an error.
    if (/^(import\s+[\w{*][^=;`]*?\sfrom\s*['"]|import\s*['"]|export\s)/m.test(code)) throw new Error(`${relative(ROOT, path)}: unsupported module syntax: ${/^(import\s+[\w{*][^=;`]*?\sfrom\s*['"]|import\s*['"]|export\s).*$/m.exec(code)[0]}`)
    m.code = `// ${relative(ROOT, path)}\n(function () { const __e = __m[${m.id}] = {};\n${head.join('\n')}\n${code}\n${out.join('\n')}\n})();`
    order.push(m)
    return m.id
  }
  await visit(entry, [])
  return `(function () {\n'use strict';\nconst __m = [];\n${order.map(m => m.code).join('\n')}\n})();`
}
export async function build(outFile = resolve(ROOT, 'dist/index.html')) {
  let html = await readFile(resolve(ROOT, 'index.html'), 'utf8')
  for (const [tag, href] of [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)]) { const css = await readFile(resolve(ROOT, href), 'utf8'); html = html.replace(tag, () => `<style>\n${css}</style>`) }
  for (const [tag, src] of [...html.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)]) { const js = await bundle(resolve(ROOT, src)); html = html.replace(tag, () => `<script>\n${js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}\n</script>`) }
  await mkdir(dirname(outFile), { recursive: true })
  await writeFile(outFile, html)
  return { file: outFile, bytes: Buffer.byteLength(html) }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = await build(); console.log(`${relative(process.cwd(), r.file)} ${(r.bytes / 1024).toFixed(0)} KiB`) }
