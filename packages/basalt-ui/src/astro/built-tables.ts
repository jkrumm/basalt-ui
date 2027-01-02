/**
 * The tables a built page's table parts drew (`<table data-slot="table">`: `StaticTable`, `SiteDataTable`,
 * `DataTable`), as Markdown. A Markdown pipe table carries no `data-slot` and already stands in the source.
 */

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
])

/** The text of a piece of HTML with its character references read. */
export const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, name: string) => {
    if (name[0] !== '#') return ENTITIES.get(name) ?? all
    const hex = name[1]?.toLowerCase() === 'x'
    return String.fromCodePoint(Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10))
  })

export type BuiltTable = {
  caption: string
  /** The head row's words; empty for a table without one. */
  head: readonly string[]
  /** The table as a Markdown table, its caption above it. */
  markdown: string
}

const ATTRIBUTES = `(?:"[^"]*"|'[^']*'|[^>"'])*`

/** Tags that run on inside a word; any other tag parts the words on its two sides. */
const INLINE = /^<\/?(?:a|abbr|b|code|em|i|mark|strong|sub|sup|time)\b/i

const words = (html: string): string =>
  decode(html.replace(new RegExp(`<${ATTRIBUTES}>`, 'g'), (tag) => (INLINE.test(tag) ? '' : ' ')))
    .replace(/\s+/g, ' ')
    .trim()

/** One cell as Markdown: its words, its links kept, no bare `|` to end the cell early. */
function cell(html: string): string {
  const linked = html
    .replace(/<(svg|script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(
      new RegExp(`<a\\b(${ATTRIBUTES})>([\\s\\S]*?)</a>`, 'gi'),
      (all, attributes: string, inner: string) => {
        const href = /\shref="([^"]*)"/.exec(attributes)?.[1]
        return href === undefined || words(inner) === '' ? all : `[${inner}](${href})`
      },
    )
  return words(linked).replaceAll('|', '\\|')
}

const row = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`

/** The table parts' tables of a built page, in the order the page shows them. */
export function builtTables(html: string): BuiltTable[] {
  const tables = new RegExp(`<table\\b(${ATTRIBUTES})>([\\s\\S]*?)</table>`, 'gi')
  return [...html.matchAll(tables)].flatMap(([, attributes = '', inner = '']) => {
    if (!/\sdata-slot="table"/.test(attributes)) return []
    const caption = words(
      new RegExp(`<caption\\b${ATTRIBUTES}>([\\s\\S]*?)</caption>`, 'i').exec(inner)?.[1] ?? '',
    )
    const rows = (part: string): string[][] =>
      [...part.matchAll(new RegExp(`<tr\\b${ATTRIBUTES}>([\\s\\S]*?)</tr>`, 'gi'))].map((tr) =>
        [
          ...(tr[1] ?? '').matchAll(
            new RegExp(`<(t[hd])\\b${ATTRIBUTES}>([\\s\\S]*?)</\\1>`, 'gi'),
          ),
        ].map((td) => cell(td[2] ?? '')),
      )
    const thead =
      new RegExp(`<thead\\b${ATTRIBUTES}>[\\s\\S]*?</thead>`, 'i').exec(inner)?.[0] ?? ''
    const head = rows(thead)[0] ?? []
    const body = rows(inner.replace(thead, () => ''))
    const width = Math.max(head.length, ...body.map((cells) => cells.length))
    if (width === 0) return []
    const filled = (cells: readonly string[]): string[] =>
      Array.from({ length: width }, (_, column) => cells[column] ?? '')
    const table = [
      row(filled(head)),
      `|${'-|'.repeat(width)}`,
      ...body.map((cells) => row(filled(cells))),
    ].join('\n')
    return [{ caption, head, markdown: caption === '' ? table : `${caption}\n\n${table}` }]
  })
}
