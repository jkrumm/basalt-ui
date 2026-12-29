/**
 * A Markdown table. In a box under 28rem (a phone) a table of three or more columns stacks: each row
 * is a block, its first cell the title, every other cell a header/value pair, so nothing is off
 * screen. The header row stays for a screen reader, and `rehypeStackTables` names the roles that
 * `display: block` would drop. Elsewhere it stays a table: no column is narrower than its longest
 * word, whatever `overflow-wrap` the surroundings set (an app's `wrap-anywhere` on a chat answer is
 * inherited into the cells), and one wider than the text scrolls inside its own box, never the page,
 * with a faded edge while more follows and the first column held in place. A short word with a
 * hyphen or a slash (a date, a range, a package name) and a short figure with its unit stay on one
 * line; a long address still wraps.
 */
import { cloneElement, isValidElement, useEffect, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import type { ExtraProps, Options } from 'react-markdown'

// Past this length a token is an address or code, which may break.
const WHOLE_MAX = 32
const BREAKS_INSIDE = /[-/‐–—]/
// A figure with its unit or count (`TB 10,99 €`, `1 of 3`), up to the next comma or semicolon.
const FIGURE_MAX = 14
const LIST_BREAK = /((?<=[,;])\s+)/

const whole = (text: string, at: number | string) => (
  <span key={at} className="whitespace-nowrap">
    {text}
  </span>
)

function keepTokens(text: string, key: number): ReactNode {
  if (!BREAKS_INSIDE.test(text)) return text
  return text
    .split(/(\s+)/)
    .map((token, at) =>
      token.length > 1 && token.length <= WHOLE_MAX && BREAKS_INSIDE.test(token)
        ? whole(token, `${key}-${at}`)
        : token,
    )
}

function keepWhole(node: ReactNode): ReactNode {
  if (typeof node === 'string') {
    return node.split(LIST_BREAK).map((segment, at) => {
      const figure = segment.trim()
      return figure === segment &&
        figure.length <= FIGURE_MAX &&
        /\d/.test(figure) &&
        /\s/.test(figure)
        ? whole(segment, at)
        : keepTokens(segment, at)
    })
  }
  if (Array.isArray(node)) return node.map(keepWhole)
  if (!isValidElement<{ children?: ReactNode }>(node) || node.props.children === undefined) {
    return node
  }
  return cloneElement(node, undefined, keepWhole(node.props.children))
}

type HastNode = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

const textOf = (node: HastNode): string => node.value ?? (node.children ?? []).map(textOf).join('')

const elements = (node: HastNode, ...tags: string[]): HastNode[] =>
  (node.children ?? []).filter((child) => tags.includes(child.tagName ?? ''))

const mark = (node: HastNode, properties: Record<string, unknown>) => {
  node.properties = { ...node.properties, ...properties }
}

// Below three columns a table fits a phone by wrapping, and stacking would only make it longer.
const STACK_FROM = 3

function stack(table: HastNode): void {
  const [head] = elements(table, 'thead')
  const [headRow] = head ? elements(head, 'tr') : []
  if (head === undefined || headRow === undefined) return
  const headCells = elements(headRow, 'th', 'td')
  if (headCells.length < STACK_FROM) return
  const labels = headCells.map((cell) => textOf(cell).trim())
  mark(table, { dataStack: '', role: 'table' })
  for (const section of elements(table, 'thead', 'tbody', 'tfoot')) {
    mark(section, { role: 'rowgroup' })
    for (const row of elements(section, 'tr')) {
      mark(row, { role: 'row' })
      elements(row, 'th', 'td').forEach((cell, column) => {
        if (section === head) return mark(cell, { role: 'columnheader' })
        const label = column > 0 ? labels[column] : undefined
        mark(cell, { role: 'cell', ...(label && { dataLabel: label }) })
      })
    }
  }
}

function visit(node: HastNode): void {
  if (node.tagName === 'table') stack(node)
  for (const child of node.children ?? []) visit(child)
}

/** Runs after the sanitizer, which would drop what it writes. */
export const rehypeStackTables: NonNullable<Options['rehypePlugins']>[number] = () => visit

export function MarkdownCell({
  children,
  node: _node,
  ...rest
}: ComponentProps<'td'> & ExtraProps & { 'data-label'?: string }) {
  const content = keepWhole(children)
  // One element beside the label, so inline code and links do not each take a grid cell.
  const labelled = rest['data-label'] !== undefined && content !== undefined
  return <td {...rest}>{labelled ? <span className="min-w-0">{content}</span> : content}</td>
}

export function MarkdownHeadCell({
  children,
  node: _node,
  ...rest
}: ComponentProps<'th'> & ExtraProps) {
  return <th {...rest}>{keepWhole(children)}</th>
}

// Written out so Tailwind finds each class; `@max-md` reads the box, which is a container only
// around a table that can stack. Its intrinsic width keeps a shrink-wrapped parent from collapsing it.
const STACKED = [
  'has-[>[data-stack]]:@container has-[>[data-stack]]:[contain-intrinsic-inline-size:40rem]',
  '@max-md:[&_[data-stack]]:block @max-md:[&_[data-stack]_:is(tbody,tr,td)]:block',
  '@max-md:[&_[data-stack]_thead]:sr-only',
  '@max-md:[&_[data-stack]_tbody_tr]:border-b @max-md:[&_[data-stack]_tbody_tr]:border-border @max-md:[&_[data-stack]_tbody_tr]:py-2',
  '@max-md:[&_[data-stack]_td]:border-0 @max-md:[&_[data-stack]_td]:p-0 @max-md:[&_[data-stack]_td]:text-start!',
  '@max-md:[&_[data-stack]_td:first-child]:font-semibold',
  '@max-md:[&_[data-stack]_td:empty]:hidden',
  '@max-md:[&_[data-stack]_td[data-label]]:grid @max-md:[&_[data-stack]_td[data-label]]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @max-md:[&_[data-stack]_td[data-label]]:gap-x-3 @max-md:[&_[data-stack]_td[data-label]]:pt-1',
  '@max-md:[&_[data-stack]_td[data-label]]:before:[content:attr(data-label)_/_""] @max-md:[&_[data-stack]_td[data-label]]:before:text-muted-foreground',
].join(' ')

// The scroll that is left: a faded edge while more follows, and the first column held once it moved.
const SCROLLING = [
  'data-more:not-focus-visible:[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)]',
  'data-pinned:[&_tr>:first-child]:sticky data-pinned:[&_tr>:first-child]:left-0 data-pinned:[&_tbody_tr>:first-child]:bg-background',
].join(' ')

type Scroll = { scrolls: boolean; more: boolean; pinned: boolean }

const STILL: Scroll = { scrolls: false, more: false, pinned: false }

function measure(box: HTMLElement): Scroll {
  const overflow = box.scrollWidth - box.clientWidth
  if (overflow <= 0) return STILL
  const first = box.querySelector<HTMLElement>('tr > :first-child')
  return {
    scrolls: true,
    more: overflow - box.scrollLeft > 1,
    // A column over half the box would cover what it is held beside.
    pinned: box.scrollLeft > 0 && first !== null && first.offsetWidth <= box.clientWidth / 2,
  }
}

export function MarkdownTable({ node: _node, ...rest }: ComponentProps<'table'> & ExtraProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  // A keyboard stop only while it scrolls; still on the server and on the first client render.
  const [scroll, setScroll] = useState(STILL)
  const { scrolls, more, pinned } = scroll
  useEffect(() => {
    if (box === null) return undefined
    const update = () =>
      setScroll((last) => {
        const next = measure(box)
        const same =
          next.scrolls === last.scrolls && next.more === last.more && next.pinned === last.pinned
        return same ? last : next
      })
    const observer = new ResizeObserver(update)
    observer.observe(box)
    // A streamed row changes the table's size without changing the box's.
    if (box.firstElementChild !== null) observer.observe(box.firstElementChild)
    box.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', update)
    }
  }, [box])
  return (
    <div
      ref={setBox}
      data-slot="markdown-table"
      className={`max-w-full overflow-x-auto wrap-break-word focus-ring [&_:is(td,th)]:hyphens-manual ${STACKED} ${SCROLLING}`}
      {...(scrolls && { tabIndex: 0 })}
      {...(more && { 'data-more': '' })}
      {...(pinned && { 'data-pinned': '' })}
    >
      <table {...rest} />
    </div>
  )
}
