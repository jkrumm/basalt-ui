/**
 * One fence per `SiteCodeBlock` variant, highlighted with `basaltShiki`: the two Markdown processors'
 * plugin entries and the MDX map draw the same figure around it. The JavaScript regex engine, because the DOM
 * preload's `Response` cannot unpack the inlined WebAssembly one.
 */
import { describe, expect, test } from 'bun:test'
import { dirname } from 'node:path'
import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHighlighter, hastToHtml } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { siteMdxComponents } from '../static/mdx'
import { rehypeNotes, satteriNotes } from './notes'
import { basaltShiki } from './shiki'

const labels = { copyLabel: 'Copy code', copiedLabel: 'Copied' }

const fences = {
  plain: { lang: 'ts', meta: '', source: 'const a = 1' },
  file: { lang: 'ts', meta: 'title="room.ts"', source: 'const a = 1' },
  terminal: { lang: 'bash', meta: '', source: 'bun add basalt-ui' },
  diff: { lang: 'diff', meta: '', source: '-a\n+b' },
}
type Fence = (typeof fences)[keyof typeof fences]

/** Astro 7's default processor, resolved as Astro resolves it: the package has no dependency on it. */
type Satteri = {
  satteriHighlightPlugin(
    highlight: (code: string, lang: string, meta?: string) => Promise<unknown>,
  ): unknown
  createSatteriMarkdownProcessor(options: object): Promise<{
    render(markdown: string): Promise<{ code: string }>
  }>
}
const satteri = (await import(
  Bun.resolveSync('@astrojs/markdown-satteri', dirname(Bun.resolveSync('astro', import.meta.dir)))
)) as Satteri

const highlighter = await createHighlighter({
  themes: Object.values(basaltShiki.themes),
  langs: ['ts', 'bash', 'diff'],
  engine: createJavaScriptRegexEngine(),
})

/** The highlight pass, as Astro calls it: satteri hands the meta as a string, unified as `{ __raw }`. */
const highlight = (source: string, lang: string, meta?: string | { __raw: string }) =>
  highlighter.codeToHast(source, {
    ...basaltShiki,
    lang,
    ...(meta === undefined ? {} : { meta: meta as { __raw: string } }),
  })

/** The figure with its attributes in one order, and the `pre` the highlighter wrote left out. */
function figureOf(html: string): string {
  const host = document.createElement('div')
  host.innerHTML = html
  const figure = host.querySelector('figure')
  if (figure === null) throw new Error(`no figure in ${html}`)
  figure.querySelector('pre')?.replaceWith(document.createElement('pre'))
  for (const element of [figure, ...figure.querySelectorAll('*')]) {
    const attributes = [...element.attributes].map((a) => [a.name, a.value] as const)
    for (const [name] of attributes) element.removeAttribute(name)
    for (const [name, value] of attributes.toSorted(([a], [b]) => a.localeCompare(b)))
      element.setAttribute(name, value)
  }
  return figure.outerHTML
}

async function fromSatteri({ lang, meta, source }: Fence): Promise<string> {
  const processor = await satteri.createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [
      satteri.satteriHighlightPlugin(async (code, language, raw) =>
        highlight(code, language, raw).children.at(0),
      ),
      satteriNotes(labels),
    ],
  })
  return (await processor.render(`\`\`\`${lang} ${meta}\n${source}\n\`\`\`\n`)).code
}

async function fromUnified({ lang, meta, source }: Fence): Promise<string> {
  const tree = highlight(source, lang, { __raw: meta })
  rehypeNotes(labels)()(tree, { path: '/note.md' })
  return hastToHtml(tree)
}

/** The MDX map's `pre`, given what MDX hands it: the highlighted element's `data-*` attributes. */
async function fromMdx({ lang, meta, source }: Fence): Promise<string> {
  const pre = highlight(source, lang, meta).children[0]
  if (pre?.type !== 'element') throw new Error('no pre')
  const Pre = siteMdxComponents(labels)['pre'] as unknown as ComponentType<Record<string, unknown>>
  return renderToStaticMarkup(
    createElement(Pre, {
      'data-title': pre.properties['dataTitle'],
      'data-variant': pre.properties['dataVariant'],
    }),
  )
}

describe('a .md fence and an .mdx fence draw the same figure', () => {
  for (const [variant, fence] of Object.entries(fences)) {
    test(variant, async () => {
      const mdx = figureOf(await fromMdx(fence))
      expect(mdx.includes(`data-variant="${variant}"`)).toBe(variant !== 'plain')
      expect(mdx.includes('<figcaption')).toBe(variant === 'file' || variant === 'terminal')
      expect(figureOf(await fromSatteri(fence))).toBe(mdx)
      expect(figureOf(await fromUnified(fence))).toBe(mdx)
    })
  }

  test('the pre keeps its title and its highlighted text inside the frame', async () => {
    for (const render of [fromSatteri, fromUnified]) {
      const host = document.createElement('div')
      host.innerHTML = await render(fences.file)
      expect(host.querySelectorAll('figure')).toHaveLength(1)
      const pre = host.querySelector('figure > figcaption + pre')
      expect(pre?.getAttribute('data-title')).toBe('room.ts')
      expect(pre?.textContent).toBe(fences.file.source)
    }
  })
})

/** A fence in a `Tab` reaches the map's `pre` as a child of the tab panel: the install tabs of the guides draw a code block. */
describe('a code block inside a tab panel', () => {
  test('the tab panel holds a figure with a copy button and no bare code', () => {
    const components = siteMdxComponents(labels)
    const Pre = components['pre'] as unknown as ComponentType<Record<string, unknown>>
    const Tab = components['Tab'] as unknown as ComponentType<{
      label: string
      children?: ReactNode
    }>
    const html = renderToStaticMarkup(
      createElement(
        Tab,
        { label: 'bun' },
        createElement(Pre, null, createElement('code', null, 'bun add basalt-ui')),
      ),
    )
    const host = document.createElement('div')
    host.innerHTML = html
    const panel = host.querySelector('[role="tabpanel"]')
    expect(panel?.querySelector('figure[data-slot="code-block"] pre')?.textContent).toBe(
      'bun add basalt-ui',
    )
    expect(panel?.querySelector('button')).not.toBeNull()
    expect(panel?.querySelector(':scope > code')).toBeNull()
  })
})
