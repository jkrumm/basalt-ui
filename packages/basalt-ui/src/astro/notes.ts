/**
 * The parts of an `.mdx` page, for the `.md` notes of an Astro site: a copy button on every code block,
 * an anchor on every `h2`-`h4` and a scroller around every table, in the markup `siteMdxComponents` draws,
 * so a note and an article read alike. Plain Markdown has no component map to carry them, so
 * `basaltAstro({ markdown })` adds one hast plugin to the Markdown processor: Astro 7's default
 * (`satteri`) and `unified`. Neither plugin touches an `.mdx` file: its map does that job.
 */
import { SlugTracker } from '../core/slug'
import { GLYPH_PATHS } from '../static/glyphs'
import { CODE_FRAME, COPY_BUTTON, HEADING_LINK, TABLE_SCROLLER } from '../static/markup'
import type { SiteMdxLabels } from '../static/mdx'

type Properties = Record<string, unknown>
/** A hast element or text node, written by hand: basalt takes no `hast` dependency. */
type Hast =
  | { type: 'element'; tagName: string; properties: Properties; children: Hast[] }
  | { type: 'text'; value: string }

const el = (tagName: string, properties: Properties, ...children: Hast[]): Hast => ({
  type: 'element',
  tagName,
  properties,
  children,
})

const glyph = (name: 'copy' | 'check'): Hast =>
  el(
    'svg',
    {
      viewBox: '0 0 16 16',
      className: 'size-4 shrink-0',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '1.5',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      ariaHidden: 'true',
      focusable: 'false',
    },
    el('path', { d: GLYPH_PATHS[name] }),
  )

/** The copy button and its status line: what `SiteCodeBlock` draws after the `pre`. */
function copyControls(labels: SiteMdxLabels): Hast[] {
  return [
    el(
      'button',
      {
        type: 'button',
        dataBasaltCopy: '',
        ariaLabel: labels.copyLabel,
        dataCopiedLabel: labels.copiedLabel,
        className: COPY_BUTTON,
      },
      el('span', { dataGlyph: 'copy', className: 'contents' }, glyph('copy')),
      el('span', { dataGlyph: 'check', className: 'contents text-good' }, glyph('check')),
    ),
    el('output', { className: 'sr-only', dataBasaltCopyStatus: '' }),
  ]
}

const FIGURE: Properties = { dataSlot: 'code-block', dataBasaltCode: '', className: CODE_FRAME }
const SCROLLER: Properties = { className: TABLE_SCROLLER }
/** The table's own margin goes: its scroller carries the rhythm, as in the MDX map. */
const TABLE_CLASS = 'm-0'
const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']
/** The headings that carry an anchor link, as in the MDX map. */
const ANCHORED = new Set(['h2', 'h3', 'h4'])

/** The id a heading carries: its own, else the next free slug of its text. */
function idOf(existing: unknown, text: string, slugs: SlugTracker): string {
  return typeof existing === 'string' && existing !== '' ? existing : slugs.slug(text)
}

/** The Sätteri slice this plugin calls: a visitor, its context and the node it reads. */
type SatteriNode = { properties?: Properties; children?: readonly unknown[] }
type SatteriContext = {
  textContent(node: SatteriNode): string
  setProperty(node: SatteriNode, key: string, value: unknown): void
  setField(node: SatteriNode, key: 'children', value: readonly unknown[]): void
  wrapNode(node: SatteriNode, parent: Hast): void
}
type SatteriVisitor = { filter: string[]; visit(node: SatteriNode, ctx: SatteriContext): void }

/**
 * The plugin entry for `markdown.processor` `satteri()`'s `hastPlugins`: a factory, so each document gets
 * its own slug tracker and an `.mdx` file gets no plugin. The highlight pass has run by then, so a
 * block Shiki colored is wrapped with its colors.
 */
export function satteriNotes(
  labels: SiteMdxLabels,
): (document: { sourceFormat: string }) => unknown {
  return ({ sourceFormat }) => {
    if (sourceFormat === 'mdx') return false
    const slugs = new SlugTracker()
    const anchors: SatteriVisitor = {
      filter: HEADINGS,
      visit(node, ctx) {
        const tag = (node as { tagName?: string }).tagName ?? ''
        const id = idOf(node.properties?.['id'], ctx.textContent(node), slugs)
        if (id === '') return
        ctx.setProperty(node, 'id', id)
        if (!ANCHORED.has(tag)) return
        const link = el(
          'a',
          { href: `#${id}`, className: HEADING_LINK },
          ...((node.children ?? []) as Hast[]),
        )
        ctx.setField(node, 'children', [link])
      },
    }
    const pre: SatteriVisitor = {
      filter: ['pre'],
      visit: (node, ctx) => ctx.wrapNode(node, el('figure', FIGURE, ...copyControls(labels))),
    }
    const table: SatteriVisitor = {
      filter: ['table'],
      visit(node, ctx) {
        ctx.setProperty(node, 'className', TABLE_CLASS)
        ctx.wrapNode(node, el('div', SCROLLER))
      },
    }
    return { name: 'basalt-notes', element: [anchors, pre, table] }
  }
}

type Parent = { children: unknown[] }
type Element = { type: 'element'; tagName: string; properties?: Properties; children?: unknown[] }
const isElement = (node: unknown): node is Element =>
  typeof node === 'object' && node !== null && (node as { type?: unknown }).type === 'element'

/** The text of a hast node, as the heading id reads it. */
function textOf(node: unknown): string {
  if (typeof node !== 'object' || node === null) return ''
  const { value, children } = node as { value?: unknown; children?: unknown[] }
  if (typeof value === 'string') return value
  return Array.isArray(children) ? children.map(textOf).join('') : ''
}

function visitUnified(parent: Parent, labels: SiteMdxLabels, slugs: SlugTracker): void {
  parent.children.forEach((child, index) => {
    if (!isElement(child)) return
    if (child.tagName === 'pre') {
      parent.children[index] = el(
        'figure',
        FIGURE,
        child as unknown as Hast,
        ...copyControls(labels),
      )
      return
    }
    if (child.tagName === 'table') {
      child.properties = { ...child.properties, className: TABLE_CLASS }
      parent.children[index] = el('div', SCROLLER, child as unknown as Hast)
      return
    }
    if (HEADINGS.includes(child.tagName)) {
      const id = idOf(child.properties?.['id'], textOf(child), slugs)
      if (id === '') return
      child.properties = { ...child.properties, id }
      if (ANCHORED.has(child.tagName)) {
        const link = el(
          'a',
          { href: `#${id}`, className: HEADING_LINK },
          ...((child.children ?? []) as Hast[]),
        )
        child.children = [link]
      }
      return
    }
    if (child.children !== undefined) visitUnified(child as Parent, labels, slugs)
  })
}

/** The `rehypePlugins` entry for `markdown.processor` `unified()`: skips a file whose path ends in `.mdx`. */
export function rehypeNotes(
  labels: SiteMdxLabels,
): () => (tree: Parent, file: { path?: string }) => void {
  return () => (tree, file) => {
    if (file.path?.endsWith('.mdx') === true) return
    visitUnified(tree, labels, new SlugTracker())
  }
}

/**
 * The slice of Astro's resolved `markdown` config this wiring reads: the processor and its option bag,
 * typed `object` as Astro types it, so `basaltAstro()` stays an Astro integration under `astro check`.
 */
export type MarkdownConfig = { processor?: { name: string; options?: object } }

/** Adds the notes plugin to the Markdown processor Astro will run. Throws for a processor it does not know. */
export function wireNotes(markdown: MarkdownConfig | undefined, labels: SiteMdxLabels): void {
  const processor = markdown?.processor
  const name = processor?.name
  if (processor === undefined || (name !== 'satteri' && name !== 'unified'))
    throw new Error(
      `basaltAstro({ markdown }) adds its parts to the satteri and unified Markdown processors; markdown.processor is ${name === undefined ? 'missing' : `"${name}"`}. Drop the option or switch the processor.`,
    )
  const options = (processor.options ??= {}) as Record<string, unknown>
  const key = name === 'satteri' ? 'hastPlugins' : 'rehypePlugins'
  const list = Array.isArray(options[key]) ? (options[key] as unknown[]) : (options[key] = [])
  list.push(name === 'satteri' ? satteriNotes(labels) : rehypeNotes(labels))
}
