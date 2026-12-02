/**
 * The plugins `basaltAstro({ markdown })` adds to Astro's Markdown processors, run on hand-built trees:
 * a copy button on a code block, an anchor on `h2`-`h4`, a scroller around a table, and nothing for `.mdx`.
 */
import { describe, expect, test } from 'bun:test'
import { rehypeNotes, satteriNotes, wireNotes } from './notes'

const labels = { copyLabel: 'Copy', copiedLabel: 'Copied' }

type Node = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: Node[]
}
const text = (value: string): Node => ({ type: 'text', value })
const el = (
  tagName: string,
  children: Node[] = [],
  properties: Record<string, unknown> = {},
): Node => ({
  type: 'element',
  tagName,
  properties,
  children,
})
const tree = (): Node => ({
  type: 'root',
  children: [
    el('h2', [text('Setup')]),
    el('h2', [text('Setup')]),
    el('h5', [text('Deep')]),
    el('pre', [el('code', [text('bun add x')])], { className: ['astro-code'] }),
    el('table', [el('tbody')]),
    el('p', [text('hi')]),
  ],
})

describe('rehypeNotes (unified)', () => {
  const run = (path: string): Node => {
    const root = tree()
    rehypeNotes(labels)()(root as never, { path })
    return root
  }

  test('anchors h2-h4, numbers a repeated slug and gives h5 an id without a link', () => {
    const [first, second, deep] = run('/n.md').children as Node[]
    expect(first?.properties?.['id']).toBe('setup')
    expect(first?.children?.[0]?.properties?.['href']).toBe('#setup')
    expect(second?.properties?.['id']).toBe('setup-1')
    expect(deep?.properties?.['id']).toBe('deep')
    expect(deep?.children?.[0]?.type).toBe('text')
  })

  test('wraps a code block with its copy button, the pre unchanged inside', () => {
    const figure = (run('/n.md').children as Node[])[3] as Node
    expect(figure.tagName).toBe('figure')
    expect(figure.properties?.['dataBasaltCode']).toBe('')
    const [pre, button, status] = figure.children as Node[]
    expect(pre?.properties?.['className']).toEqual(['astro-code'])
    expect(button?.properties?.['ariaLabel']).toBe('Copy')
    expect(button?.properties?.['dataCopiedLabel']).toBe('Copied')
    expect(status?.tagName).toBe('output')
  })

  test('wraps a table in a scroller and leaves other nodes alone', () => {
    const [scroller, para] = (run('/n.md').children as Node[]).slice(4)
    expect(scroller?.tagName).toBe('div')
    expect(String(scroller?.properties?.['className'])).toContain('overflow-x-auto')
    expect(scroller?.children?.[0]?.tagName).toBe('table')
    expect(para?.tagName).toBe('p')
  })

  test('leaves an .mdx file to its component map', () => {
    expect(run('/n.mdx')).toEqual(tree())
  })
})

describe('satteriNotes', () => {
  test('is no plugin for an MDX document', () => {
    expect(satteriNotes(labels)({ sourceFormat: 'mdx' })).toBe(false)
  })

  test('wraps through the context and gives each document its own slugs', () => {
    const calls: string[] = []
    const ctx = {
      textContent: () => 'Setup',
      setProperty: (_n: unknown, key: string, value: unknown) =>
        calls.push(`${key}=${String(value)}`),
      setField: (_n: unknown, key: string) => calls.push(`field ${key}`),
      wrapNode: (_n: unknown, parent: { tagName: string }) => calls.push(`wrap ${parent.tagName}`),
    }
    const plugin = satteriNotes(labels)({ sourceFormat: 'markdown' }) as {
      element: { filter: string[]; visit(node: unknown, ctx: unknown): void }[]
    }
    const [heading, pre, table] = plugin.element as [
      (typeof plugin.element)[number],
      (typeof plugin.element)[number],
      (typeof plugin.element)[number],
    ]
    heading.visit({ tagName: 'h2', children: [] }, ctx)
    pre.visit({}, ctx)
    table.visit({}, ctx)
    expect(calls).toEqual([
      'id=setup',
      'field children',
      'wrap figure',
      'className=m-0',
      'wrap div',
    ])
    expect(heading.filter).toContain('h4')
  })
})

describe('wireNotes', () => {
  test('adds the plugin to the processor Astro will run', () => {
    const satteri = { processor: { name: 'satteri', options: { hastPlugins: [] as unknown[] } } }
    wireNotes(satteri, labels)
    expect(satteri.processor.options.hastPlugins).toHaveLength(1)
    const unified = { processor: { name: 'unified', options: {} as Record<string, unknown> } }
    wireNotes(unified, labels)
    expect(unified.processor.options['rehypePlugins']).toHaveLength(1)
  })

  test('refuses a processor it does not know, naming it', () => {
    expect(() => wireNotes({ processor: { name: 'other' } }, labels)).toThrow('"other"')
    expect(() => wireNotes(undefined, labels)).toThrow('missing')
  })
})
