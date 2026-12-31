// Recursive-descent parser for the HCL2 subset used by Terraform. Produces bodies and an expression AST.
// Expression nodes (all carry `range`):
//  lit{v} tmpl{parts} wrap{e} tuple{items} object{items:[{key,value}]} call{name,args,expand} paren{e}
//  trav{root,steps:[{name}|{idx}]} rel{e,steps} index{e,key} splat{e,steps} un{op,e} bin{op,l,r} cond{c,t,f}
//  for{keyVar,valVar,coll,key,val,cond,group} tif{c,t,f} tfor{keyVar,valVar,coll,body}
import { lex } from './lexer.js'
import { TfError, at, err } from './diag.js'

class Parser {
  constructor(text, file) {
    const { toks, diags } = lex(text, file)
    this.file = file
    this.lexDiags = diags
    this.t = toks.filter(t => t.type !== 'COMMENT')
    this.i = 0
    this.nl = [false] // stack: true = newlines are ignored
    this.context = ''
    this.dupes = []
  }

  // --- token helpers
  skip() { if (this.nl.at(-1)) while (this.t[this.i].type === 'NEWLINE') this.i++ }
  get tok() { this.skip(); return this.t[this.i] }
  get prev() { return this.t[this.i - 1] }
  is(type) { return this.tok.type === type }
  next() { const t = this.tok; if (t.type !== 'EOF') this.i++; return t }
  accept(type) { return this.is(type) ? this.next() : null }
  within(ignore, fn) { this.nl.push(ignore); const r = fn(); this.nl.pop(); return r }
  range(start, end = this.prev) { return { file: this.file, start: start.start ?? start, end: end.end ?? end } }
  fail(summary, detail, a, b = a, extra = {}) {
    // A lexical error earlier in the file explains the syntax error better.
    if (this.lexDiags.length && this.lexDiags[0].range.start.off <= (a.end ?? a).off) throw this.lexError()
    throw new TfError(err(summary, detail, this.range(a, b), { context: this.context, ...extra }))
  }
  lexError() { return new TfError({ ...this.lexDiags[0], context: this.context }) }
  checkLex() { if (this.lexDiags.length && this.lexDiags[0].range.start.off < this.t[this.i].start.off) throw this.lexError() }

  // --- structure
  body(end) {
    const body = { attrs: new Map(), blocks: [] }
    for (;;) {
      while (this.accept('NEWLINE'));
      const t = this.tok
      if (t.type === end) return body
      if (t.type === 'EOF') return null
      if (t.type !== 'IDENT') {
        if (t.type === 'OQUOTE') this.fail('Invalid argument name', 'Argument names must not be quoted.', t)
        this.fail('Argument or block definition required', 'An argument or block definition is required here.', t)
      }
      this.next()
      if (this.is('=')) this.attribute(body, t, false)
      else if (['OQUOTE', '{', 'IDENT'].includes(this.tok.type)) this.block(body, t)
      else if (this.tok.type === 'NEWLINE' && this.t[this.i + 1]?.type === '{') this.badOpen(t)
      else this.fail('Argument or block definition required', 'An argument or block definition is required here. To set an argument, use the equals sign "=" to introduce the argument value.', t)
    }
  }
  badOpen(t) {
    this.fail('Invalid block definition', 'A block definition must have block content delimited by "{" and "}", starting on the same line as the block header.', this.tok, this.tok, { showFrom: t.start.line })
  }
  attribute(body, name, single) {
    this.next()
    const expr = this.expr()
    if (!single && !this.is('NEWLINE') && !this.is('EOF')) {
      const from = { showFrom: name.start.line }
      if (this.is(',')) this.fail('Unexpected comma after argument', 'Argument definitions must be separated by newlines, not commas. An argument definition must end with a newline.', this.tok, this.tok, from)
      this.fail('Missing newline after argument', 'An argument definition must end with a newline.', this.tok, this.tok, from)
    }
    const a = { name: name.text, nameRange: this.range(name, name), expr, range: this.range(name) }
    this.checkLex()
    const old = body.attrs.get(a.name)
    if (old) this.dupes.push(err('Attribute redefined', `The argument "${a.name}" was already set at ${at(old.nameRange)}. Each argument may be set only once.`, a.nameRange, { context: this.context }))
    else body.attrs.set(a.name, a)
  }
  block(body, type) {
    const labels = []
    const labelRanges = []
    let last = type
    while (!this.is('{')) {
      const t = this.tok
      if (t.type === 'OQUOTE') {
        const s = this.template('CQUOTE')
        if (s.k !== 'lit') this.fail('Invalid string literal', 'Template sequences are not allowed in this string. To include a literal "$", double it (as "$$") to escape it.', t, t, { context: `${type.text}${labels.map(l => ` "${l}"`).join('')} "${s.shown}"` })
        labels.push(s.v)
      } else if (t.type === 'IDENT') { labels.push(t.text); this.next() } else if (t.type === 'NEWLINE') this.badOpen(type)
      else if (t.type === '=') this.fail('Invalid block definition', 'The equals sign "=" indicates an argument definition, and must not be used when defining a block.', t, t, { showFrom: type.start.line })
      else this.fail('Invalid block definition', 'Either a quoted string block label or an opening brace ("{") is expected here.', t, t, { showFrom: type.start.line })
      last = this.prev
      labelRanges.push(this.range(t, last))
    }
    this.checkLex()
    const outer = this.context
    if (!outer) this.context = type.text + labels.map(l => ` "${l}"`).join('')
    const open = this.next()
    const hdr = this.range(type, last)
    let inner
    if (this.is('NEWLINE') || this.is('}')) inner = this.within(false, () => this.body('}'))
    else {
      const t = this.next()
      if (t.type !== 'IDENT' || !(this.is('=') || this.is('OQUOTE') || this.is('{'))) this.fail('Argument or block definition required', 'An argument or block definition is required here.', t)
      if (!this.is('=')) this.fail('Argument definition required', 'A single-line block definition can contain only a single argument. If you meant to define argument "' + t.text + '", use an equals sign to assign it a value. To define a nested block, place it on a line of its own within its parent block.', t)
      inner = { attrs: new Map(), blocks: [] }
      this.attribute(inner, t, true)
      if (this.is(',')) this.fail('Invalid single-argument block definition', 'Single-line block syntax can include only one argument definition. To define multiple arguments, use the multi-line block syntax with one argument definition per line.', this.tok)
      if (!this.is('}') && !this.is('EOF') && !this.is('NEWLINE')) this.fail('Invalid single-argument block definition', 'A single-line block definition must end with a closing brace immediately after its single argument definition.', this.tok)
      if (this.is('EOF')) inner = null
      else if (this.is('NEWLINE')) this.fail('Invalid single-argument block definition', 'An argument definition on the same line as its containing block creates a single-line block definition, which must also be closed on the same line. Place the block\'s closing brace immediately after the argument definition.', this.tok)
    }
    if (!inner) {
      this.checkLex()
      throw new TfError(err('Unclosed configuration block', 'There is no closing brace for this block before the end of the file. This may be caused by incorrect brace nesting elsewhere in this file.', this.range(open, open), { context: this.context }))
    }
    const close = this.next()
    if (!this.is('NEWLINE') && !this.is('EOF') && !(this.is('}') && outer)) {
      // The named block is the one just before the unexpected text; after a gap that is none at the top level.
      this.fail('Missing newline after block definition', 'A block definition must end with a newline.', this.tok, this.tok, { showFrom: type.start.line, ...(outer || this.tok.start.off === close.end.off ? {} : { context: '' }) })
    }
    body.blocks.push({ type: type.text, typeRange: this.range(type, type), labels, labelRanges, hdrRange: hdr, openRange: this.range(open, open), body: inner, range: this.range(type, close) })
    this.context = outer
  }

  // --- expressions
  expr() { return this.ternary() }
  ternary() {
    const start = this.tok
    const c = this.binary(0)
    if (!this.accept('?')) return c
    const t = this.expr()
    if (!this.accept(':')) this.fail('Missing false expression in conditional', 'The conditional operator (...?...:...) requires a false expression, delimited by a colon.', this.tok)
    const f = this.expr()
    return { k: 'cond', c, t, f, range: this.range(start) }
  }
  binary(level) {
    const LEVELS = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']]
    if (level === LEVELS.length) return this.unary()
    const start = this.tok
    let l = this.binary(level + 1)
    while (LEVELS[level].includes(this.tok.type)) {
      const op = this.next().type
      const r = this.binary(level + 1)
      l = { k: 'bin', op, l, r, range: this.range(start) }
    }
    return l
  }
  unary() {
    const t = this.tok
    if (t.type === '-' || t.type === '!') {
      this.next()
      const e = this.unary()
      return { k: 'un', op: t.type, e, range: this.range(t) }
    }
    return this.postfix(this.term())
  }
  postfix(e) {
    for (;;) {
      const t = this.tok
      if (t.type === '.') {
        this.next()
        const n = this.tok
        if (n.type === 'IDENT') { this.next(); e = this.step(e, { name: n.text, range: this.range(t) }) } else if (n.type === 'NUMBER') {
          this.next()
          for (const part of n.text.split('.')) e = this.step(e, { idx: Number(part), range: this.range(t) })
        } else if (n.type === '*') {
          this.next()
          const steps = []
          while (this.is('.') && this.t[this.i + 1]?.type === 'IDENT') { const d = this.next(); steps.push({ name: this.next().text, range: this.range(d) }) }
          e = { k: 'splat', e, steps, range: this.range(e.range) }
        } else this.fail('Invalid attribute name', 'An attribute name is required after a dot.', n)
      } else if (t.type === '[') {
        this.next()
        e = this.within(true, () => {
          if (this.is('*') && this.t[this.i + 1]?.type === ']') {
            this.next(); this.next()
            return { k: 'splat', e, steps: null, range: this.range(e.range) }
          }
          const key = this.expr()
          if (!this.accept(']')) this.openIndex()
          if (key.k === 'lit' && typeof key.v !== 'boolean' && key.v !== null) return this.step(e, { idx: key.v, range: this.range(t) })
          return { k: 'index', e, key, range: this.range(e.range) }
        })
        if (e.k === 'splat') {
          const steps = []
          while (this.is('.') || this.is('[')) {
            const d = this.next()
            if (d.type === '.') {
              const n = this.next()
              if (n.type !== 'IDENT') this.fail('Invalid attribute name', 'An attribute name is required after a dot.', n)
              steps.push({ name: n.text, range: this.range(d) })
            } else {
              const key = this.within(true, () => { const x = this.expr(); if (!this.accept(']')) this.openIndex(); return x })
              steps.push({ expr: key, range: this.range(d) })
            }
          }
          e = { ...e, steps, range: this.range(e.range) }
        }
      } else return e
    }
  }
  /** Reported where the next unmatched closing bracket is, or at the end of the file. */
  openIndex() {
    let i = this.i
    for (let nest = 0; this.t[i].type !== 'EOF'; i++) {
      if (this.t[i].type === '[') nest++
      else if (this.t[i].type === ']' && nest-- < 1) break
    }
    this.fail('Missing close bracket on index', 'The index operator must end with a closing bracket ("]").', this.t[i])
  }
  step(e, s) {
    const range = { file: this.file, start: e.range.start, end: s.range.end }
    if (e.k === 'trav' || e.k === 'rel') return { ...e, steps: [...e.steps, s], range }
    return { k: 'rel', e, steps: [s], range }
  }
  term() {
    const t = this.tok
    switch (t.type) {
      case 'NUMBER': this.next(); return { k: 'lit', v: Number(t.text), range: this.range(t) }
      case 'OQUOTE': return this.template('CQUOTE')
      case 'OHEREDOC': return this.template('CHEREDOC')
      case '(': {
        this.next()
        const e = this.within(true, () => {
          const x = this.expr()
          if (!this.accept(')')) this.fail('Unbalanced parentheses', 'Expected a closing parenthesis to terminate the expression.', this.tok, this.tok, { showFrom: t.start.line })
          return x
        })
        return { k: 'paren', e, range: this.range(t) }
      }
      case '[': return this.tuple()
      case '{': return this.object()
      case 'IDENT': {
        this.next()
        if (this.t[this.i].type === '::') {
          // Namespaced function: core::upper(...) or provider::name::function(...).
          let text = t.text
          while (this.accept('::')) { if (!this.is('IDENT')) this.fail('Missing function name', 'Function scope resolution symbol :: must be followed by a function name in this scope.', this.tok); text += `::${this.next().text}` }
          if (this.t[this.i].type !== '(') this.fail('Missing open parenthesis', 'Function selector must be followed by an open parenthesis to begin the function call.', this.tok)
          return this.call({ ...t, text, end: this.prev.end })
        }
        if (this.t[this.i].type === '(') return this.call(t)
        if (t.text === 'true' || t.text === 'false') return { k: 'lit', v: t.text === 'true', range: this.range(t) }
        if (t.text === 'null') return { k: 'lit', v: null, range: this.range(t) }
        return { k: 'trav', root: t.text, steps: [], range: this.range(t) }
      }
      case 'EOF': return this.fail('Missing expression', 'Expected the start of an expression, but found the end of the file.', t)
      default: return this.fail('Invalid expression', 'Expected the start of an expression, but found an invalid expression token.', t)
    }
  }
  call(name) {
    this.next()
    return this.within(true, () => {
      const args = []
      let expand = false
      while (!this.accept(')')) {
        args.push(this.expr())
        if (this.accept('...')) {
          expand = true
          if (!this.is(')')) this.fail('Missing closing parenthesis', 'An expanded function argument (with ...) must be immediately followed by closing parentheses.', this.tok, this.tok, { showFrom: name.start.line })
          continue
        }
        if (this.is(')') || this.accept(',')) continue
        if (this.is('EOF')) this.fail('Unterminated function call', 'There is no closing parenthesis for this function call before the end of the file. This may be caused by incorrect parenthesis nesting elsewhere in this file.', name)
        this.fail('Missing argument separator', 'A comma is required to separate each function argument from the next.', this.tok, this.tok, { showFrom: name.start.line })
      }
      return { k: 'call', name: name.text, nameRange: this.range(name, name), args, expand, range: this.range(name) }
    })
  }
  tuple() {
    const open = this.next()
    return this.within(true, () => {
      if (this.is('IDENT') && this.tok.text === 'for') return this.forExpr(open, ']')
      const items = []
      while (!this.accept(']')) {
        if (this.is('EOF')) this.fail('Unterminated tuple constructor expression', 'There is no corresponding closing bracket before the end of the file. This may be caused by incorrect bracket nesting elsewhere in this file.', open)
        items.push(this.expr())
        if (this.is(']') || this.accept(',') || this.is('EOF')) continue
        this.fail('Missing item separator', 'Expected a comma to mark the beginning of the next item.', this.tok, this.tok, { showFrom: open.start.line })
      }
      return { k: 'tuple', items, range: this.range(open) }
    })
  }
  object() {
    const open = this.next()
    const isFor = this.within(true, () => this.is('IDENT') && this.tok.text === 'for' && this.t[this.i + 1].type !== '=' && this.t[this.i + 1].type !== ':')
    if (isFor) return this.within(true, () => this.forExpr(open, '}'))
    return this.within(false, () => {
      const items = []
      for (;;) {
        while (this.accept('NEWLINE'));
        if (this.accept('}')) break
        if (this.is('EOF')) this.fail('Unterminated object constructor expression', 'There is no corresponding closing brace before the end of the file. This may be caused by incorrect brace nesting elsewhere in this file.', open)
        const t = this.tok
        let key = this.expr()
        if (key.k === 'trav' && !key.steps.length) key = { k: 'lit', v: key.root, range: key.range, bare: true }
        else if (key.k === 'lit' && typeof key.v !== 'string') key = { ...key, v: String(key.v) }
        if (!this.accept('=') && !this.accept(':')) {
          if (this.is('NEWLINE') || this.is(',') || this.is('}')) this.fail('Missing attribute value', 'Expected an attribute value, introduced by an equals sign ("=").', this.tok, this.tok, { showFrom: open.start.line })
          this.fail('Missing key/value separator', `Expected an equals sign ("=") to mark the beginning of the attribute value.${this.is('IDENT') ? ' If you intended to given an attribute name containing periods or spaces, write the name in quotes to create a string literal.' : ''}`, this.tok, this.tok, { showFrom: open.start.line })
        }
        items.push({ key, value: this.expr() })
        if (this.is('}') || this.accept(',') || this.is('NEWLINE')) continue
        if (this.is('EOF')) continue
        this.fail('Missing attribute separator', 'Expected a newline or comma to mark the beginning of the next attribute.', this.tok, this.tok, { showFrom: open.start.line })
      }
      return { k: 'object', items, range: this.range(open) }
    })
  }
  forExpr(open, closer) {
    this.next()
    const [keyVar, valVar, coll] = this.forIntro()
    if (!this.accept(':')) this.fail("Invalid 'for' expression", "For expression requires a colon after the collection expression.", this.tok)
    let key = null
    let val = this.expr()
    if (this.accept('=>')) { key = val; val = this.expr() }
    if (closer === '}' && !key) this.fail("Invalid 'for' expression", "Key expression is required when building an object.", val.range)
    if (closer === ']' && key) this.fail("Invalid 'for' expression", "Key expression is not valid when building a tuple.", key.range)
    const group = !!this.accept('...')
    let cond = null
    if (this.is('IDENT') && this.tok.text === 'if') { this.next(); cond = this.expr() }
    if (!this.accept(closer)) this.fail("Invalid 'for' expression", `Extra characters after the end of the 'for' expression.`, this.tok, this.tok, { showFrom: open.start.line })
    return { k: 'for', keyVar, valVar, coll, key, val, cond, group, range: this.range(open) }
  }
  forIntro() {
    const id = () => { if (!this.is('IDENT')) this.fail("Invalid 'for' expression", "For expression requires variable name after 'for'.", this.tok); return this.next().text }
    let keyVar = null
    let valVar = id()
    if (this.accept(',')) { keyVar = valVar; valVar = id() }
    if (!(this.is('IDENT') && this.tok.text === 'in')) this.fail("Invalid 'for' expression", "For expression requires the 'in' keyword after its name declarations.", this.tok)
    this.next()
    return [keyVar, valVar, this.expr()]
  }

  // --- templates
  template(closer) {
    const open = this.next()
    const flat = []
    this.nl.push(false)
    let trimNext = false
    while (!this.is(closer)) {
      const t = this.next()
      if (t.type === 'EOF') {
        if (this.lexDiags.length) throw this.lexError()
        this.fail('Unterminated template string', 'No closing marker was found for the string.', t, t, { showFrom: closer === 'CHEREDOC' ? open.end.line : open.start.line })
      }
      if (t.type === 'LIT') {
        if (closer === 'CQUOTE' && t.text.endsWith('\n')) throw this.lexError()
        flat.push({ lit: trimNext ? t.value.replace(/^\s+/, '') : t.value, bol: t.start.col === 1, range: this.range(t) })
        trimNext = false
        continue
      }
      if (t.trim && flat.at(-1)?.lit !== undefined) flat.at(-1).lit = flat.at(-1).lit.replace(/\s+$/, '')
      if (t.type === 'INTERP') flat.push({ e: this.templateSeq(t, () => this.expr()) })
      else flat.push(this.templateSeq(t, () => this.control(t)))
      trimNext = !!this.prev.trim
    }
    this.next()
    this.nl.pop()
    const range = this.range(open)
    if (open.flush) unindent(flat)
    const parts = this.assemble(flat.filter(p => p.lit !== ''), range)
    if (!parts.length) return { k: 'lit', v: '', range }
    const shown = flat.map(p => p.lit ?? '${ ... }').join('')
    if (!flat.some(p => p.e || p.ctl)) return { k: 'lit', v: parts.map(p => p.v).join(''), range }
    if (parts.length === 1 && parts[0].k !== 'tif' && parts[0].k !== 'tfor') return { k: 'wrap', e: parts[0], range, shown }
    return { k: 'tmpl', parts, range, shown }
  }
  templateSeq(open, fn) {
    return this.within(true, () => {
      const r = fn()
      if (!this.is('TEND')) {
        if (this.is('CQUOTE') || this.is('OQUOTE') || this.is('EOF')) throw new TfError(err('Unclosed template interpolation sequence', 'There is no closing brace for this interpolation sequence before the end of the quoted template. This might be caused by incorrect nesting inside the given expression.', this.range(open, open), { context: this.context }))
        this.fail('Extra characters after interpolation expression', 'Expected a closing brace to end the interpolation expression, but found extra characters.\n\nThis can happen when you include interpolation syntax for another language, such as shell scripting, but forget to escape the interpolation start token. If this is an embedded sequence for another language, escape it by starting with "$${" instead of just "${".', this.tok)
      }
      this.next()
      return r
    })
  }
  control(open) {
    const kw = this.next()
    const range = this.range(open, kw)
    if (kw.text === 'if') return { ctl: 'if', c: this.expr(), range }
    if (kw.text === 'for') { const [keyVar, valVar, coll] = this.forIntro(); return { ctl: 'for', keyVar, valVar, coll, range } }
    if (['else', 'endif', 'endfor'].includes(kw.text)) return { ctl: kw.text, range }
    return this.fail('Invalid template control keyword', `"${kw.text}" is not a valid template control keyword.`, kw)
  }
  assemble(flat, range) {
    let i = 0
    const seq = (...stops) => {
      const out = []
      while (i < flat.length) {
        const p = flat[i]
        if (p.ctl && stops.includes(p.ctl)) return out
        i++
        if (p.lit !== undefined) out.push({ k: 'lit', v: p.lit, range: p.range })
        else if (p.e) out.push(p.e)
        else if (p.ctl === 'if') {
          const t = seq('else', 'endif')
          let f = []
          if (flat[i]?.ctl === 'else') { i++; f = seq('endif') }
          close('endif', p)
          out.push({ k: 'tif', c: p.c, t: { k: 'tmpl', parts: t, range }, f: { k: 'tmpl', parts: f, range }, range: p.range })
        } else if (p.ctl === 'for') {
          const body = seq('endfor')
          close('endfor', p)
          out.push({ k: 'tfor', keyVar: p.keyVar, valVar: p.valVar, coll: p.coll, body: { k: 'tmpl', parts: body, range }, range: p.range })
        } else this.fail('Unexpected template directive', `The "${p.ctl}" directive has no matching opening directive.`, p.range)
      }
      return out
    }
    const close = (kw, p) => {
      if (flat[i]?.ctl !== kw) this.fail('Unexpected end of template', `The ${p.ctl} directive at ${at(p.range)} is missing its corresponding ${kw} directive.`, p.range)
      i++
    }
    return seq()
  }
}

/** Removes the common indentation of a <<- heredoc. */
function unindent(flat) {
  let min = Infinity
  flat.forEach((p, i) => {
    if (!p.bol && !(p.e || p.ctl)) return
    if (p.bol && p.lit !== undefined) {
      if (p.lit.trim() === '' && p.lit.endsWith('\n')) return
      min = Math.min(min, /^[ \t]*/.exec(p.lit)[0].length)
    } else if (i === 0 || flat[i - 1].lit?.endsWith('\n')) min = 0
  })
  if (!min || min === Infinity) return
  for (const p of flat) if (p.bol && p.lit !== undefined) p.lit = p.lit.replace(new RegExp(`^[ \\t]{0,${min}}`), '')
}

/** Parses a configuration file. Returns {text, file, ast:{attrs, blocks}, diags}. Never throws for syntax errors. */
export function parseHCL(text, file = 'main.tf') {
  text = text.replace(/^\ufeff/, '') // a byte order mark at the start is accepted
  const p = new Parser(text, file)
  const out = { text, file, ast: { attrs: new Map(), blocks: [] }, diags: [] }
  try {
    const partial = p.body('EOF')
    out.ast = partial
    if (p.lexDiags.length) throw p.lexError()
    out.diags.push(...p.dupes)
  } catch (e) {
    if (!(e instanceof TfError)) throw e
    out.diags.push(...e.diags)
  }
  return out
}

/** Parses a single expression (console, -var values, type constraints from provider schemas). Throws TfError. */
export function parseExpr(text, file = '<console-input>') {
  const p = new Parser(text, file)
  p.nl = [true]
  const e = p.expr()
  if (!p.is('EOF')) p.fail('Extra characters after expression', 'An expression was successfully parsed, but extra characters were found after it.', p.tok)
  if (p.lexDiags.length) throw p.lexError()
  return e
}
