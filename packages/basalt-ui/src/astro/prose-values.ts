/**
 * The `{…}` expressions of an MDX page's prose, replaced by what the built page shows in their place: a twin
 * is plain Markdown, so it cannot evaluate them. Each is found in the page's text by the words around it.
 * Code, JSX tags and their attributes are left as written.
 */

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

/**
 * `body` with every expression of its prose resolved against `pageText`; throws, naming the expression, when
 * the page does not show one value for it.
 */
export function resolveProse(body: string, pageText: string, source: string): string {
  const page = plain(pageText)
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
    } else if (char === '<' && /^<\/?[A-Za-z>]/.test(body.slice(i))) end = closing(body, i)
    else if (char === '{') {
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
      i = end
      continue
    }
    out += body.slice(i, end)
    i = end
  }
  return out
}
