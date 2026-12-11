import { Children, cloneElement, Fragment, isValidElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { Slot } from './types'

// A comment or a raw-text element whole (nothing inside is a tag), else one tag with its quoted attributes.
const TOKEN =
  /<!--[\s\S]*?-->|<(script|style|textarea)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>|<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi

const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/

/** Where the second `h2` that no element wraps starts in rendered HTML; -1 where there is none. */
function secondHeading(html: string): number {
  let depth = 0
  let seen = 0
  for (const match of html.matchAll(TOKEN)) {
    const [, , close, name, attributes = ''] = match
    if (name === undefined) continue
    const tag = name.toLowerCase()
    if (close === '/') depth -= 1
    else if (!VOID.test(tag) && !attributes.endsWith('/')) {
      if (tag === 'h2' && depth === 0 && ++seen === 2) return match.index
      depth += 1
    }
  }
  return -1
}

/**
 * A body cut where its first section ends (before the second `h2`), or `null` where it has one section or
 * hides its headings. Two shapes carry headings a pure part can read: the HTML string Astro hands a React
 * component for a slot (an element with that string as `value`), and plain `h2` elements among the children.
 */
export function splitFirstSection(body: Slot): readonly [ReactNode, ReactNode] | null {
  if (isValidElement(body)) {
    const { value, children } = body.props as { value?: unknown; children?: ReactNode }
    if (typeof body.type !== 'string' && (typeof value === 'string' || value instanceof String)) {
      const html = String(value)
      const at = secondHeading(html)
      if (at === -1) return null
      const part = (slice: string): ReactElement =>
        cloneElement(body as ReactElement<{ value: string }>, { value: slice })
      return [part(html.slice(0, at)), part(html.slice(at))]
    }
    return body.type === Fragment ? splitFirstSection(children) : null
  }
  if (!Array.isArray(body)) return null
  const nodes = Children.toArray(body)
  let seen = 0
  const at = nodes.findIndex((node) => isValidElement(node) && node.type === 'h2' && ++seen === 2)
  return at === -1 ? null : [nodes.slice(0, at), nodes.slice(at)]
}
