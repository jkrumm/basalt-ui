/**
 * A Markdown table. No column is narrower than its longest word, whatever `overflow-wrap` the
 * surroundings set (an app's `wrap-anywhere` on a chat answer is inherited into the cells), and a
 * table wider than the text scrolls sideways inside its own box, never the page. A short word with a
 * hyphen or a slash (a date, a range, a package name) stays on one line; a long address still wraps.
 */
import { cloneElement, isValidElement, useEffect, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import type { ExtraProps } from 'react-markdown'

// Past this length a token is an address or code, which may break.
const WHOLE_MAX = 32
const BREAKS_INSIDE = /[-/‐–—]/

function keepWhole(node: ReactNode): ReactNode {
  if (typeof node === 'string') {
    if (!BREAKS_INSIDE.test(node)) return node
    return node.split(/(\s+)/).map((token, at) =>
      token.length > 1 && token.length <= WHOLE_MAX && BREAKS_INSIDE.test(token) ? (
        <span key={at} className="whitespace-nowrap">
          {token}
        </span>
      ) : (
        token
      ),
    )
  }
  if (Array.isArray(node)) return node.map(keepWhole)
  if (!isValidElement<{ children?: ReactNode }>(node) || node.props.children === undefined) {
    return node
  }
  return cloneElement(node, undefined, keepWhole(node.props.children))
}

export function MarkdownCell({
  children,
  node: _node,
  ...rest
}: ComponentProps<'td'> & ExtraProps) {
  return <td {...rest}>{keepWhole(children)}</td>
}

export function MarkdownHeadCell({
  children,
  node: _node,
  ...rest
}: ComponentProps<'th'> & ExtraProps) {
  return <th {...rest}>{keepWhole(children)}</th>
}

export function MarkdownTable({ node: _node, ...rest }: ComponentProps<'table'> & ExtraProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  // A keyboard stop only while it scrolls; `false` on the server and on the first client render.
  const [scrolls, setScrolls] = useState(false)
  useEffect(() => {
    if (box === null) return undefined
    const observer = new ResizeObserver(() => setScrolls(box.scrollWidth > box.clientWidth))
    observer.observe(box)
    // A streamed row changes the table's size without changing the box's.
    if (box.firstElementChild !== null) observer.observe(box.firstElementChild)
    return () => observer.disconnect()
  }, [box])
  return (
    <div
      ref={setBox}
      data-slot="markdown-table"
      className="max-w-full overflow-x-auto wrap-break-word focus-ring [&_:is(td,th)]:hyphens-manual"
      {...(scrolls && { tabIndex: 0 })}
    >
      <table {...rest} />
    </div>
  )
}
