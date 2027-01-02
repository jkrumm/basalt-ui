/**
 * The prose of an MDX page as plain Markdown, which a twin is: each `{…}` expression replaced by what the
 * built page shows in its place, found in the page's text by the words around it, and each JSX tag by the
 * words its attributes show (a figure's caption, a picture's alt text, a step's title). Code is left as written.
 */

import type { BuiltTable } from './built-tables'

/** Markdown syntax a built page does not print, a blank line and a list item's marker: the words around an expression end here. */
const SYNTAX = /[[\]()<>{}|#~\\]|\n[ \t]*\n|\n[ \t]*(?:[-+*]|\d+\.) /

/** Emphasis and code marks, which the page prints nothing for: the words run on through them. */
const unmarked = (text: string): string => text.replace(/\*+|`+/g, '')
const ANCHOR = 40

/** Quotes, dashes, ellipses and spaces alike on both sides: the build's typography rewrites them. */
const plain = (text: string): string =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—|---/g, '—')
    .replace(/–|--/g, '–')
    .replaceAll('…', '...')
    .replace(/\s+/g, ' ')

const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The end of the JSX tag, or of the braces, that opens at `from`: the index after it. */
function closing(body: string, from: number): number {
  const tag = body[from] === '<'
  let depth = 0
  let quote = ''
  for (let i = from; i < body.length; i++) {
    const char = body[i] as string
    if (quote !== '') {
      if (char === '\\') i++
      else if (char === quote) quote = ''
    } else if ((depth > 0 || tag) && (char === '"' || char === "'" || char === '`')) quote = char
    else if (char === '{') depth++
    else if (char === '}') {
      depth--
      if (!tag && depth === 0) return i + 1
    } else if (tag && depth === 0 && char === '>') return i + 1
  }
  return body.length
}

/** The one value the page prints between the words before and after an expression, or `undefined`. */
function shown(page: string, before: string, after: string): string | undefined {
  const left = plain(unmarked(before).split(SYNTAX).at(-1) ?? '')
    .replace(/^ ?(?:[-+*]|\d+\.) /, '')
    .slice(-ANCHOR)
    .trimStart()
  const right = plain(unmarked(after).split(SYNTAX)[0] ?? '')
    .slice(0, ANCHOR)
    .trimEnd()
  if (left === '' && right === '') return undefined
  const value = left === '' || right === '' ? '([^ ]{1,80}?)' : '(.{1,80}?)'
  const open = left === '' ? '(?<![^ ])' : literal(left)
  const close = right === '' ? '(?=[.,;:!?]?(?: |$))' : literal(right)
  const found = new Set(
    [...page.matchAll(new RegExp(`${open}${value}${close}`, 'g'))].map((m) => m[1] as string),
  )
  return found.size === 1 ? [...found][0] : undefined
}

/** A fenced block, whose `#` lines are no headings. */
const FENCED = /^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1/gm
const HEADING_LINE = /^(#{1,6}) +(.*)$/
/** A tag, an expression or a link: words the build prints differently from the source. */
const MARKUP = /[<>{}[\]\\]/

const headingWords = (text: string): string => plain(unmarked(text))

/**
 * The word a part draws in a heading: what the built heading of the same level holds between the words of
 * the source's line. A built heading the source writes out in full is another one. `undefined` where the
 * line holds other markup, or the built headings give no single word.
 */
function headingWord(
  headings: BuiltPage['headings'],
  before: string,
  after: string,
): string | undefined {
  const start = before.lastIndexOf('\n') + 1
  const own = HEADING_LINE.exec(before.slice(start))
  const left = headingWords(own?.[2] ?? '').trimStart()
  const [rest = ''] = after.split('\n', 1)
  const right = headingWords(rest).trimEnd()
  if (own === null || MARKUP.test(left + right)) return undefined
  const others = `${before.slice(0, start)}\n${after.slice(rest.length)}`
    .replace(FENCED, '')
    .split('\n')
    .flatMap((line) => {
      const heading = HEADING_LINE.exec(line)
      return heading === null ? [] : [headingWords(heading[2] ?? '').trim()]
    })
  const level = own[1]?.length
  const alike = headings.filter((heading) => heading.level === level)
  // A heading that reads as the source does without the part: it drew nothing, so no other one answers.
  const bare = plain(left + right).trim()
  if (alike.some(({ text }) => text === bare)) return undefined
  const drawn = new RegExp(`^${literal(left.trimEnd())}\\s*(.+?)\\s*${literal(right.trimStart())}$`)
  const found = new Set(
    alike
      .filter(({ text }) => !others.includes(text))
      .flatMap(({ text }) => drawn.exec(text)?.[1] ?? []),
  )
  return found.size === 1 ? [...found][0] : undefined
}

/** The attributes of a tag whose value a reader sees, in the order the words are written. */
const BEFORE_CHILDREN = ['title', 'label', 'description', 'alt']
const AFTER_CHILDREN = ['caption', 'cite']

/**
 * What stands in a tag's place: words of its own and the Markdown around a link's text (after the words of
 * an opening tag, before those of a closing one); `depth` is what the tag does to the nesting.
 */
type Stand = { words: string[]; glue: string; depth: -1 | 0 | 1; inline?: boolean }

/** A tag's attributes: the text of a quoted value, or the source between the braces. */
function attributes(tag: string): Map<string, { text: string } | { expression: string }> {
  const found = new Map<string, { text: string } | { expression: string }>()
  const inside = tag.replace(/^<[\w.:-]*/, '').replace(/\/?>$/, '')
  const next = /\s*(?:\{|([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\{)))?)/y
  for (let match = next.exec(inside); match !== null; match = next.exec(inside)) {
    const [all, name, double, single, brace] = match
    if (name === undefined || brace !== undefined) {
      const open = match.index + all.length - 1
      next.lastIndex = closing(inside, open)
      if (name !== undefined)
        found.set(name, { expression: inside.slice(open + 1, next.lastIndex - 1).trim() })
    } else found.set(name, { text: double ?? single ?? '' })
  }
  return found
}

/** The words of an attribute written as a string or template literal, or `undefined` where the page shows none. */
function literalWords(page: string, expression: string): string | undefined {
  const string = /^(['"])((?:(?!\1)[^\\])*)\1$/.exec(expression)?.[2]
  if (string !== undefined) return string
  const template = /^`([^`\\]*)`$/.exec(expression)?.[1]
  if (template === undefined) return undefined
  const [first = '', ...rest] = template.split(/\$\{[^{}]*\}/)
  let words = first
  for (const after of rest) {
    const value = shown(page, words, after)
    if (value === undefined) return undefined
    words += value + after
  }
  return words
}

/** The strings written in an expression, such as the headings of `head={['A', 'B']}`. */
const strings = (expression: string): string[] =>
  [...expression.matchAll(/(['"])((?:(?!\1)[^\\]|\\.)*)\1/g)].map((m) => plain(m[2] as string))

/** The only item, or `undefined` where there are none or several: then no name says which is meant. */
const single = <T>(items: readonly T[]): T | undefined =>
  items.length === 1 ? items[0] : undefined

/** The built table a tag with `rows` names by its caption or its head row, or `undefined`. */
function named(
  found: ReturnType<typeof attributes>,
  tables: readonly BuiltTable[],
): BuiltTable | undefined {
  for (const name of ['label', 'caption']) {
    const value = found.get(name)
    if (value === undefined || !('text' in value)) continue
    const table = single(tables.filter(({ caption }) => plain(caption) === plain(value.text)))
    if (table !== undefined) return table
  }
  const head = found.get('head')
  if (head === undefined || !('expression' in head)) return undefined
  const wanted = strings(head.expression).join('\n')
  return wanted === ''
    ? undefined
    : single(tables.filter((table) => table.head.map(plain).join('\n') === wanted))
}

/** Where a tag stands: the source around it, and whether its line has words of its own. */
type Place = { before: string; after: string; inProse: boolean }

/** What a built page shows: all its words, those of each heading, and its table parts' tables. */
export type BuiltPage = {
  text: string
  headings: readonly { level: number; text: string }[]
  tables: readonly BuiltTable[]
}

/**
 * Reads the tags of one page, each closing tag paired with what its opening one left to write after the children.
 * `finish` fills the tables no caption or head row named, by their order: only where the page drew exactly
 * one table per tag with `rows`.
 */
function tagReader(
  { text: page, headings, tables }: BuiltPage,
  source: string,
): { read: (tag: string, place: Place) => Stand; finish: () => void } {
  const open: Stand[] = []
  const withRows: { stand: Stand; table: BuiltTable | undefined }[] = []
  const warn = (message: string): void => {
    // oxlint-disable-next-line no-console -- the build log is where a word a twin lacks belongs
    console.warn(`[basalt-ui] crawl: ${source}: ${message}`)
  }
  const finish = (): void => {
    withRows.forEach(({ stand, table }, index) => {
      const drawn = table ?? (withRows.length === tables.length ? tables[index] : undefined)
      if (drawn === undefined) warn('the twin leaves out the rows of a table it cannot find')
      else stand.words = [drawn.markdown]
    })
  }
  const read = (tag: string, place: Place): Stand => {
    if (tag.startsWith('</')) return open.pop() ?? { words: [], glue: '', depth: -1 }
    const found = attributes(tag)
    const words = (names: readonly string[]): string[] =>
      names.flatMap((name) => {
        const value = found.get(name)
        if (value === undefined) return []
        const text = 'text' in value ? value.text : literalWords(page, value.expression)
        if (text === undefined)
          warn(
            `the twin leaves out ${name}={${'expression' in value ? value.expression : ''}}, which the built page shows no single value for`,
          )
        const line = text?.replace(/\s+/g, ' ').trim()
        return line === undefined || line === '' ? [] : [line]
      })
    const href = /^<a[\s>]/.test(tag) ? found.get('href') : undefined
    const link = href !== undefined && 'text' in href ? href.text : undefined
    const first = words(BEFORE_CHILDREN)
    const last = words(AFTER_CHILDREN)
    if (tag.endsWith('/>')) {
      const stand: Stand = { words: [...first, ...last], glue: '', depth: 0 }
      // A part (a capitalized tag) draws words its attributes do not spell: rows, or a mark such as a badge.
      if (!/^<[A-Z]/.test(tag)) return stand
      if (found.has('rows')) withRows.push({ stand, table: named(found, tables) })
      else if (stand.words.length === 0 && place.inProse) {
        // A heading's words stand in the table of contents too, so only the built headings are read.
        const heading = /(?:^|\n)#{1,6} [^\n]*$/.test(place.before)
        const value = heading
          ? headingWord(headings, place.before, place.after)
          : shown(page, place.before, place.after)
        if (value === undefined)
          warn(`the twin leaves out what ${tag} draws: the built page shows no single value for it`)
        else Object.assign(stand, { words: [value], inline: true })
      }
      return stand
    }
    open.push({ words: last, glue: link === undefined ? '' : `](${link})`, depth: -1 })
    return { words: first, glue: link === undefined ? '' : '[', depth: 1 }
  }
  return { read, finish }
}

const MARK = /\0(\d+)\0/g

/** The words of the marks that open or close a line, taken off it: each is a block of its own. */
function peel(line: string, stands: readonly Stand[], end: 'start' | 'end'): [string[], string] {
  const edge = end === 'start' ? /^[ \t]*\0(\d+)\0/ : /\0(\d+)\0[ \t]*$/
  const words: string[] = []
  let rest = line
  for (let match = edge.exec(rest); match !== null; match = edge.exec(rest)) {
    const stand = stands[Number(match[1])] as Stand
    if (stand.glue !== '' || stand.inline === true) break
    if (end === 'start') words.push(...stand.words)
    else words.unshift(...stand.words)
    rest = end === 'start' ? rest.slice(match[0].length) : rest.slice(0, match.index)
  }
  return [words, rest]
}

/** The words of a mark inside a line, a space kept between them and the words beside it. */
const inline = (line: string, stands: readonly Stand[]): string =>
  line.replace(MARK, (mark: string, index: string, at: number) => {
    const { words, glue, depth } = stands[Number(index)] as Stand
    if (words.length === 0) return glue
    const before = /[^\s\0([]$/.test(line.slice(0, at)) ? ' ' : ''
    const after = /^[\p{L}\p{N}]/u.test(line.slice(at + mark.length)) ? ' ' : ''
    const said = words.join(' ')
    if (glue === '') return `${before}${said}${after}`
    return depth === 1 ? `${before}${said} ${glue}` : `${glue} ${said}${after}`
  })

type Line = { text: string; nested: boolean }

/**
 * A run of lines as one block, without its outer blank lines. Lines inside a tag (`nested`) also lose the
 * indentation they share: children are written indented, while outside a tag it means indented code.
 */
function block(lines: readonly Line[]): string {
  const indent = Math.min(
    ...lines
      .filter(({ text, nested }) => nested && text.trim() !== '')
      .map(({ text }) => text.search(/\S/)),
  )
  return lines
    .map(({ text, nested }) => (nested ? text.slice(indent) : text))
    .join('\n')
    .replace(/^(?:[ \t]*\n)+|\s+$/g, '')
}

/** The marked body as Markdown: a line that held only tags is gone, and parts the text around it. */
function unmark(marked: string, stands: readonly Stand[]): string {
  if (stands.length === 0) return marked
  const blocks: string[] = []
  let lines: Line[] = []
  let depth = 0
  const flush = (): void => {
    const text = block(lines)
    if (text !== '') blocks.push(text)
    lines = []
  }
  for (const line of marked.split('\n')) {
    if (!line.includes('\0')) {
      lines.push({ text: line, nested: depth > 0 })
      continue
    }
    const step = [...line.matchAll(MARK)].reduce(
      (sum, mark) => sum + (stands[Number(mark[1])] as Stand).depth,
      0,
    )
    const [first, opened] = peel(line, stands, 'start')
    const [last, middle] = peel(opened, stands, 'end')
    const text = inline(middle, stands)
    if (text.trim() !== '' && first.length === 0 && last.length === 0) {
      // The line keeps its own indentation, which a removed leading tag would otherwise add to.
      const indented = text.replace(/^\s*/, /^[ \t]*/.exec(line)?.[0] ?? '')
      lines.push({ text: indented, nested: depth > 0 })
      depth += step
      continue
    }
    flush()
    depth += step
    blocks.push(...first, ...(text.trim() === '' ? [] : [text.trim()]), ...last)
  }
  flush()
  return blocks.join('\n\n')
}

/**
 * `body` with every expression of its prose resolved against the built page and every JSX tag replaced by its
 * words, a table part by the table it drew; throws, naming the expression, when the page does not show one value for one in the prose.
 */
export function resolveProse(body: string, built: BuiltPage, source: string): string {
  const page = plain(built.text)
  const { read, finish } = tagReader(
    {
      text: page,
      headings: built.headings.map(({ level, text }) => ({ level, text: plain(text).trim() })),
      tables: built.tables,
    },
    source,
  )
  const stands: Stand[] = []
  // `out` keeps the tags, which end the words around an expression; `twin` holds a mark for each.
  let twin = ''
  let out = ''
  let fence = ''
  let i = 0
  while (i < body.length) {
    if (i === 0 || body[i - 1] === '\n') {
      const line = body.slice(i).split('\n', 1)[0] as string
      const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
      if (fence !== '' || mark !== undefined) {
        if (fence === '') fence = mark as string
        else if (mark?.startsWith(fence)) fence = ''
        out += body.slice(i, i + line.length + 1)
        twin += body.slice(i, i + line.length + 1)
        i += line.length + 1
        continue
      }
    }
    const char = body[i] as string
    let end = i + 1
    if (char === '\\') end = i + 2
    else if (char === '`') {
      const ticks = /^`+/.exec(body.slice(i))?.[0] as string
      const close = body.indexOf(ticks, i + ticks.length)
      end = close === -1 ? i + ticks.length : close + ticks.length
    } else if (char === '<' && /^<\/?[A-Za-z>]/.test(body.slice(i))) {
      end = closing(body, i)
      const tag = body.slice(i, end)
      const lineStart = body.lastIndexOf('\n', i) + 1
      const lineEnd = body.indexOf('\n', end)
      const beside = `${body.slice(lineStart, i)}${body.slice(end, lineEnd === -1 ? body.length : lineEnd)}`
      const inProse = beside.replace(/<[^>]*>|^[ \t#>*+-]+/g, '').trim() !== ''
      const stand = read(tag, { before: out, after: body.slice(end), inProse })
      out += tag
      twin += `\0${stands.push(stand) - 1}\0`
      i = end
      continue
    } else if (char === '{') {
      end = closing(body, i)
      const expression = body.slice(i + 1, end - 1).trim()
      const string = /^(['"])((?:(?!\1)[^\\])*)\1$/.exec(expression)?.[2]
      if (/^\/\*[\s\S]*\*\/$/.test(expression)) {
        i = end
        continue
      }
      // An expression that builds elements has no one value to read, so it fails like any other without one.
      const elements = /<[A-Za-z>]/.test(expression)
      const value = string ?? (elements ? undefined : shown(page, out, body.slice(end)))
      if (value === undefined)
        throw new Error(
          `basalt-ui: crawl.twins: ${source}: the built page shows no single value for {${expression}}. Give it words of its own sentence to stand in, or keep it out of the prose`,
        )
      out += value
      twin += value
      i = end
      continue
    }
    out += body.slice(i, end)
    twin += body.slice(i, end)
    i = end
  }
  finish()
  return unmark(twin, stands)
}
