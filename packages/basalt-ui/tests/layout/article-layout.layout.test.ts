/**
 * Four docs pages with a section navigation in real Chrome, with and without contents, with narrow and
 * wide tables and with code in Steps and tabs: the navigation and the title stand at one x on all of
 * them, a page's tables have one width and its code frames one right edge, and at 390 no page scrolls
 * sideways.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteArticle } from '../../src/static/article-layout'
import { siteMdxComponents } from '../../src/static/mdx'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  closeLayoutSuite,
  compileSheet,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const parts = siteMdxComponents({
  copyLabel: 'Copy code',
  copiedLabel: 'Copied',
}) as unknown as Record<string, ComponentType<Record<string, unknown>>>

function part(name: string, props: Record<string, unknown>, ...children: ReactNode[]): ReactNode {
  const component = parts[name]
  if (component === undefined) throw new Error(`no part ${name}`)
  return createElement(component, props, ...children)
}

const SENTENCE =
  'A guide reads in lines of a comfortable length, so the eye finds the next line without a search. '
const LINE =
  "const room = await join(code, { player: 'ada', role: 'voter', reveal: 'facilitator', round: 1 })"

const code = (): ReactNode => part('pre', {}, createElement('code', null, LINE))

function table(columns: number): ReactNode {
  const row = (cell: 'th' | 'td'): ReactNode =>
    createElement(
      'tr',
      null,
      ...Array.from({ length: columns }, (_, index) =>
        createElement(cell, { key: index }, `setting_${index}`),
      ),
    )
  return part(
    'table',
    {},
    createElement('thead', null, row('th')),
    createElement('tbody', null, row('td')),
  )
}

function page(contents: boolean, columns: number): string {
  const html = renderToStaticMarkup(
    createElement(
      SiteArticle,
      {
        title: 'Settings',
        nav: createElement('a', { href: '/' }, 'Start'),
        navLabel: 'Docs',
        ...(contents && {
          toc: [{ id: 'one', label: 'The room', level: 2 }],
          tocLabel: 'On this page',
        }),
      } as unknown as Parameters<typeof SiteArticle>[0],
      createElement('h2', { id: 'one' }, 'The room'),
      createElement('p', null, SENTENCE.repeat(4)),
      table(2),
      table(columns),
      code(),
      part(
        'Steps',
        {},
        part('Step', { title: 'Join' }, createElement('p', null, SENTENCE.repeat(3)), code()),
        part('Step', { title: 'Vote' }, code()),
      ),
      part('Tabs', { label: 'Install with', tabs: ['bun'] }, part('Tab', { label: 'bun' }, code())),
      part('SiteCallout', {}, createElement('p', null, SENTENCE.repeat(3)), code(), table(3)),
    ),
  )
  return (
    '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>article-layout</title>' +
    `<style>${css}</style></head><body>${html}</body></html>`
  )
}

let css = ''

beforeAll(() => {
  if (ready)
    css = compileSheet('article-layout', join(import.meta.dirname, 'fixture', 'static-article.css'))
})

const PAGES = [
  { contents: true, columns: 3 },
  { contents: true, columns: 14 },
  { contents: false, columns: 3 },
  { contents: false, columns: 14 },
] as const

async function measure(viewport: Viewport, index: number) {
  const { contents, columns } = PAGES[index] ?? PAGES[0]
  const opened = await openDocument(page(contents, columns), viewport)
  await opened.settle()
  return await opened.raw.evaluate(() => {
    const boxes = (selector: string) =>
      [...document.querySelectorAll(selector)].map((node) => node.getBoundingClientRect())
    const probe = document.createElement('div')
    probe.style.inlineSize = 'var(--basalt-measure)'
    document.querySelector('.basalt-prose')?.append(probe)
    const measure = probe.getBoundingClientRect().width
    probe.remove()
    return {
      measure,
      navX: boxes('.site-nav-aside')[0]?.left ?? Number.NaN,
      titleX: boxes('h1')[0]?.left ?? Number.NaN,
      text: boxes('.basalt-prose > p')[0]?.width ?? Number.NaN,
      tables: boxes('[data-slot="markdown-table"]').map((box) => Math.round(box.width)),
      tableEnds: boxes('[data-slot="markdown-table"]').map((box) => Math.round(box.right)),
      codeEnds: boxes('[data-basalt-code]').map((box) => Math.round(box.right)),
      callout: boxes('[data-slot="callout"]').map((box) => Math.round(box.right)),
      calloutText: boxes('[data-slot="callout"] p')[0]?.width ?? Number.NaN,
      pageWidth: document.documentElement.scrollWidth,
    }
  })
}

const all = (viewport: Viewport) => Promise.all(PAGES.map((_, index) => measure(viewport, index)))

layout('docs pages with a section navigation', () => {
  // 1100 is under the 80rem where the navigation gets its column, over the 64rem of the contents rail.
  for (const width of [1600, 1100]) {
    test(`at ${width} the navigation and the title stand at one x, tables and code at one width`, async () => {
      const pages = await all({ name: `${width}`, width, height: 1100 })
      expect(new Set(pages.map((m) => m.navX)).size).toBe(1)
      expect(new Set(pages.map((m) => m.titleX)).size).toBe(1)
      for (const m of pages) {
        expect(m.tables).toHaveLength(3)
        // The third table sits in the callout, narrower by the callout's start side.
        expect(new Set(m.tables.slice(0, 2)).size).toBe(1)
        expect(m.tableEnds).toEqual(Array(3).fill(m.codeEnds[0]))
        expect(m.codeEnds).toHaveLength(5)
        expect(new Set(m.codeEnds).size).toBe(1)
        expect(m.callout).toEqual(m.codeEnds.slice(0, 1))
        expect(m.calloutText).toBeLessThanOrEqual(m.measure + 1)
        expect(m.text).toBeLessThanOrEqual(m.measure + 1)
        expect(m.pageWidth).toBe(width)
      }
    })
  }

  test('on a phone no page scrolls sideways', async () => {
    for (const m of await all(PHONE)) expect(m.pageWidth).toBe(PHONE.width)
  })
})
