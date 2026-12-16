/**
 * The parts of an `.mdx` page, for the `.md` notes of an Astro site: `SiteCodeBlock`'s frame on every code
 * block (its file tab or terminal bar, and the copy button), an anchor on every `h2`-`h4` and a scroller around every table, in the markup `siteMdxComponents` draws,
 * so a note and an article read alike. Two plain Markdown forms draw the article type the map's `Lead` and
 * `Pull` do: a bold-only first paragraph and a `> [!pull]` blockquote. Plain Markdown has no component map to carry them, so
 * `basaltAstro({ markdown })` adds one hast plugin to the Markdown processor: Astro 7's default
 * (`satteri`) and `unified`. Neither plugin touches an `.mdx` file: its map does that job.
 */
import { cn } from '../core/cn'
import { SlugTracker } from '../core/slug'
import { GLYPH_PATHS } from '../static/glyphs'
import {
  CODE_BAR,
  CODE_FRAME,
  CODE_FRAME_BARRED,
  CODE_MARK,
  CODE_TAB,
  COPY_BAR_BUTTON,
  COPY_BUTTON,
  HEADING_LINK,
  isBarred,
  TABLE_SCROLLER,
} from '../static/markup'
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

const text = (value: string): Hast => ({ type: 'text', value })

const copyButton = (labels: SiteMdxLabels, className: string): Hast =>
  el(
    'button',
    {
      type: 'button',
      dataBasaltCopy: '',
      ariaLabel: labels.copyLabel,
      dataCopiedLabel: labels.copiedLabel,
      className,
    },
    el('span', { dataGlyph: 'copy', className: 'contents' }, glyph('copy')),
    el('span', { dataGlyph: 'check', className: 'contents text-good' }, glyph('check')),
  )

/**
 * What `SiteCodeBlock` draws around one `pre`: the figure's properties, and its children before and after
 * the `pre`. `basaltShiki` writes the fence's title and kind on the `pre`; a bar holds the copy button.
 */
function codeFrame(
  pre: Properties | undefined,
  labels: SiteMdxLabels,
): { properties: Properties; before: Hast[]; after: Hast[] } {
  const title = pre?.['dataTitle']
  const variant = pre?.['dataVariant']
  const barred = isBarred(variant)
  const properties: Properties = {
    dataSlot: 'code-block',
    dataBasaltCode: '',
    ...(typeof variant === 'string' ? { dataVariant: variant } : {}),
    className: cn(CODE_FRAME, barred && CODE_FRAME_BARRED),
  }
  const status = el('output', { className: 'sr-only', dataBasaltCopyStatus: '' })
  if (!barred) return { properties, before: [], after: [copyButton(labels, COPY_BUTTON), status] }
  const bar = el(
    'figcaption',
    { className: CODE_BAR },
    ...(variant === 'terminal'
      ? [el('span', { ariaHidden: 'true', className: CODE_MARK }, text('>_'))]
      : []),
    ...(typeof title === 'string' ? [el('span', { className: CODE_TAB }, text(title))] : []),
    copyButton(labels, COPY_BAR_BUTTON),
  )
  return { properties, before: [bar], after: [status] }
}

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

type Element = { type: 'element'; tagName: string; properties?: Properties; children?: unknown[] }
type Text = { type: 'text'; value: string }
const isElement = (node: unknown): node is Element =>
  typeof node === 'object' && node !== null && (node as { type?: unknown }).type === 'element'
const isParagraph = (node: unknown): node is Element => isElement(node) && node.tagName === 'p'
const isText = (node: unknown): node is Text =>
  typeof node === 'object' && node !== null && (node as { type?: unknown }).type === 'text'
const isBlank = (node: unknown): boolean => isText(node) && node.value.trim() === ''

const COMMENTS = /^(?:\s*<!--(?:(?!-->)[\s\S])*-->)+\s*$/
/** A node that draws nothing: whitespace or an HTML comment, which the processors hand on as `raw`. */
function isSilent(node: unknown): boolean {
  const { type, value } = node as { type?: string; value?: unknown }
  if (type === 'comment') return true
  return isBlank(node) || (type === 'raw' && COMMENTS.test(String(value)))
}

/** The words of a lead: what a paragraph's only child, a `strong`, holds. */
function leadOf(children: readonly unknown[]): unknown[] | undefined {
  const [only, ...more] = children
  if (more.length > 0 || !isElement(only) || only.tagName !== 'strong') return undefined
  return only.children ?? []
}

const PULL_MARK = /^\[!pull\](?:\s+|$)/i
const CITE_DASH = /^—\s*/

/** A paragraph's inline nodes without the mark it starts with, or `undefined` when it does not. */
function unmark(paragraph: Element, mark: RegExp): unknown[] | undefined {
  const [first, ...rest] = paragraph.children ?? []
  if (!isText(first)) return undefined
  const found = mark.exec(first.value)
  if (found === null) return undefined
  const value = first.value.slice(found[0].length)
  if (value !== '') return [text(value), ...rest]
  // The mark's own line may end in a hard break: the break and its newline go with the mark.
  if (isElement(rest[0]) && rest[0].tagName === 'br') rest.shift()
  while (isBlank(rest[0])) rest.shift()
  if (isText(rest[0])) rest[0] = text(rest[0].value.trimStart())
  return rest
}

/**
 * The children of a pull quote, or `undefined` for a blockquote whose first paragraph has no `[!pull]`.
 * A last paragraph that starts with an em dash names who said it, in the `footer` `Pull`'s `cite` writes,
 * and one paragraph of words loses its `p`, as inline words in `<Pull>` have none.
 */
function pullOf(children: readonly unknown[]): unknown[] | undefined {
  const [head, ...others] = children.filter((node) => !isSilent(node))
  if (!isParagraph(head)) return undefined
  const words = unmark(head, PULL_MARK)
  if (words === undefined) return undefined
  const body = words.length === 0 ? others : [el('p', {}, ...(words as Hast[])), ...others]
  const last = body.at(-1)
  const cite = body.length > 1 && isParagraph(last) ? unmark(last, CITE_DASH) : undefined
  const cited = cite !== undefined && cite.length > 0
  const quote = cited ? body.slice(0, -1) : body
  const [only] = quote
  const inner = quote.length === 1 && isParagraph(only) ? (only.children ?? []) : quote
  return cited ? [...inner, el('footer', {}, ...(cite as Hast[]))] : inner
}

const PULL: Properties = { dataPull: '', dataWide: '' }

/** The Sätteri slice this plugin calls: a visitor, its context and the node it reads. */
type SatteriNode = { properties?: Properties; children?: readonly unknown[] }
type SatteriContext = {
  textContent(node: SatteriNode): string
  setProperty(node: SatteriNode, key: string, value: unknown): void
  setField(node: SatteriNode, key: 'children', value: readonly unknown[]): void
  wrapNode(node: SatteriNode, parent: Hast): void
  replaceNode(node: SatteriNode, next: unknown): void
}
type SatteriVisitor = { filter: string[]; visit(node: SatteriNode, ctx: SatteriContext): void }

/** Every `[!pull]` blockquote under `parent`; a quote inside a pull quote stays as written. */
function rewritePulls(parent: SatteriNode, ctx: SatteriContext): void {
  for (const node of parent.children ?? []) {
    if (!isElement(node)) continue
    const children = node.tagName === 'blockquote' ? pullOf(node.children ?? []) : undefined
    if (children === undefined) {
      rewritePulls(node, ctx)
      continue
    }
    for (const [key, value] of Object.entries(PULL)) ctx.setProperty(node, key, value)
    ctx.setField(node, 'children', children)
  }
}

/**
 * The article forms, as the plugin's `before` hook. They rewrite whole blocks, so they run in a pass of
 * their own, ahead of the visitors: in one pass Sätteri drops a patch to a table or a code block inside a
 * rewritten quote.
 */
function rewriteArticle(root: SatteriNode, ctx: SatteriContext): void {
  const first = (root.children ?? []).find((node) => !isSilent(node))
  if (isParagraph(first)) {
    const words = leadOf(first.children ?? [])
    if (words !== undefined) {
      ctx.setProperty(first, 'dataLead', '')
      ctx.setField(first, 'children', words)
    }
  }
  rewritePulls(root, ctx)
}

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
      visit(node, ctx) {
        const { properties, before, after } = codeFrame(node.properties, labels)
        // `wrapNode` keeps the node first, so a block with a bar is rebuilt around it instead.
        if (before.length === 0) ctx.wrapNode(node, el('figure', properties, ...after))
        else
          ctx.replaceNode(
            node,
            el('figure', properties, ...before, node as unknown as Hast, ...after),
          )
      },
    }
    const table: SatteriVisitor = {
      filter: ['table'],
      visit(node, ctx) {
        ctx.setProperty(node, 'className', TABLE_CLASS)
        ctx.wrapNode(node, el('div', SCROLLER))
      },
    }
    return { name: 'basalt-notes', before: rewriteArticle, element: [anchors, pre, table] }
  }
}

type Parent = { children: unknown[] }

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
      const { properties, before, after } = codeFrame(child.properties, labels)
      parent.children[index] = el(
        'figure',
        properties,
        ...before,
        child as unknown as Hast,
        ...after,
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

/** Every `[!pull]` blockquote under `parent`, as `rewritePulls` does for Sätteri. */
function markPulls(parent: Parent): void {
  for (const node of parent.children) {
    if (!isElement(node) || node.children === undefined) continue
    const children = node.tagName === 'blockquote' ? pullOf(node.children) : undefined
    if (children === undefined) {
      markPulls(node as Parent)
      continue
    }
    node.properties = { ...node.properties, ...PULL }
    node.children = children
  }
}

/** Marks the document's first block as its lead, where it is a bold-only paragraph. */
function markLead(root: Parent): void {
  const first = root.children.find((node) => !isSilent(node))
  if (!isParagraph(first)) return
  const words = leadOf(first.children ?? [])
  if (words === undefined) return
  first.properties = { ...first.properties, dataLead: '' }
  first.children = words
}

/** The `rehypePlugins` entry for `markdown.processor` `unified()`: skips a file whose path ends in `.mdx`. */
export function rehypeNotes(
  labels: SiteMdxLabels,
): () => (tree: Parent, file: { path?: string }) => void {
  return () => (tree, file) => {
    if (file.path?.endsWith('.mdx') === true) return
    markLead(tree)
    markPulls(tree)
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
