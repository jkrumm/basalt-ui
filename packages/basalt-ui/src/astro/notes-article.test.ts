/**
 * The two plain Markdown forms of the article type, through both of Astro's real processors: a bold-only
 * first paragraph is the markup of the MDX `Lead`, a `> [!pull]` blockquote that of `Pull`.
 */
import { describe, expect, spyOn, test } from 'bun:test'
import { dirname } from 'node:path'
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { siteMdxComponents } from '../static/mdx'
import { rehypeNotes, satteriNotes } from './notes'

const labels = { copyLabel: 'Copy', copiedLabel: 'Copied' }

type Processor = { render(markdown: string): Promise<{ code: string }> }
/** Both processors, resolved as Astro resolves them: the package depends on neither. */
const fromAstro = async (specifier: string): Promise<unknown> =>
  import(Bun.resolveSync(specifier, dirname(Bun.resolveSync('astro', import.meta.dir))))
const satteri = (await fromAstro('@astrojs/markdown-satteri')) as {
  createSatteriMarkdownProcessor(options: object): Promise<Processor>
}
const unified = (await fromAstro('@astrojs/markdown-remark')) as {
  createMarkdownProcessor(options: object): Promise<Processor>
}

const render = {
  async satteri(markdown: string, plugins = [satteriNotes(labels)]): Promise<string> {
    const processor = await satteri.createSatteriMarkdownProcessor({
      syntaxHighlight: false,
      hastPlugins: plugins,
    })
    return (await processor.render(markdown)).code
  },
  async unified(markdown: string, plugins = [rehypeNotes(labels)]): Promise<string> {
    const processor = await unified.createMarkdownProcessor({
      syntaxHighlight: false,
      rehypePlugins: plugins,
    })
    return (await processor.render(markdown)).code
  },
}

/** One spelling of the markup, whichever serializer wrote it. */
function normalized(html: string): string {
  const host = document.createElement('div')
  host.innerHTML = html
  // The unified processor keeps the newlines inside a table it wraps; no reader sees them.
  return host.innerHTML.replace(/\s*(<\/?(?:table|thead|tbody|tr|th|td)\b[^>]*>)\s*/g, '$1').trim()
}

/** The article parts' markup, as `.mdx` writes it. */
function part(name: 'Lead' | 'Pull', props: Record<string, unknown>): string {
  const Part = siteMdxComponents(labels)[name] as unknown as ComponentType<Record<string, unknown>>
  return normalized(renderToStaticMarkup(createElement(Part, props)))
}

/** Both processors' output of one document, asserted equal. */
async function both(markdown: string): Promise<string> {
  const html = normalized(await render.satteri(markdown))
  expect(normalized(await render.unified(markdown))).toBe(html)
  return html
}

describe('a bold-only first paragraph', () => {
  test('is the lead, as the MDX Lead writes it', async () => {
    expect(await both('**An intro.**')).toBe(part('Lead', { children: 'An intro.' }))
  })

  test('keeps what the bold words hold, and leads after a comment', async () => {
    expect(await both('<!-- draft -->\n\n**Read [this](/a) first.**\n\n**Not this.**')).toBe(
      '<!-- draft -->\n<p data-lead="">Read <a href="/a">this</a> first.</p>\n<p><strong>Not this.</strong></p>',
    )
  })

  test.each([
    ['**Bold**, then more.'],
    ['Words.\n\n**Later.**'],
    ['## Title\n\n**Under a heading.**'],
    ['> **Quoted.**'],
    ['- **Listed.**'],
  ])('is not the lead in %p', async (markdown) => {
    expect(await both(markdown)).not.toContain('data-lead')
  })
})

describe('a [!pull] blockquote', () => {
  const quote = 'Nothing, until it opens.'

  test('is the pull quote, as the MDX Pull writes it', async () => {
    expect(await both(`> [!pull]\n> ${quote}`)).toBe(part('Pull', { children: quote }))
    expect(await both(`> [!pull] ${quote}`)).toBe(part('Pull', { children: quote }))
    expect(await both(`> [!PULL]\\\n> ${quote}`)).toBe(part('Pull', { children: quote }))
    expect(await both(`> [!pull]\n>\n> ${quote}`)).toBe(part('Pull', { children: quote }))
  })

  test('takes who said it from a last paragraph that starts with an em dash', async () => {
    expect(await both(`> [!pull]\n> ${quote}\n>\n> — Ada`)).toBe(
      part('Pull', { cite: 'Ada', children: quote }),
    )
  })

  test('keeps inline markup in the words and the source, and two paragraphs apart', async () => {
    expect(await both('> [!pull]\n> *One* <b>a</b>.\n>\n> Two.\n>\n> — *Ada*, <i>x</i>')).toBe(
      '<blockquote data-pull="" data-wide=""><p><em>One</em> <b>a</b>.</p><p>Two.</p><footer><em>Ada</em>, <i>x</i></footer></blockquote>',
    )
  })

  test('leaves a quote inside a pull quote as written', async () => {
    const html = await both('> [!pull]\n> Outer.\n>\n> > [!pull]\n> > Inner.')
    expect(html.match(/data-pull/g)).toHaveLength(1)
    expect(html).toContain('[!pull]')
  })

  test('finds the mark after a comment', async () => {
    expect(await both(`> <!-- note -->\n> [!pull] ${quote}`)).toBe(
      part('Pull', { children: quote }),
    )
  })

  test('has no footer where the only words start with a dash', async () => {
    expect(await both('> [!pull]\n>\n> — and then none.')).toBe(
      part('Pull', { children: '— and then none.' }),
    )
  })

  test('still frames a table and a code block and anchors a heading inside it', async () => {
    const warnings = spyOn(console, 'warn')
    const html = await both(
      '> [!pull]\n> ## Title\n>\n> | a |\n> |-|\n> | 1 |\n>\n> ```\n> x\n> ```',
    )
    expect(html).toContain('data-pull=""')
    expect(html).toContain('href="#title"')
    expect(html).toContain('overflow-x-auto')
    expect(html).toContain('data-basalt-code')
    // Sätteri warns when it drops a patch.
    expect(warnings).not.toHaveBeenCalled()
    warnings.mockRestore()
  })
})

/** The notes plugin without the article forms: their pass, the `before` hook, left out. */
const withoutArticleForms = (document: { sourceFormat: string }): unknown => {
  const { before: _, ...plugin } = satteriNotes(labels)(document) as Record<string, unknown>
  return plugin
}

describe('a document with neither form', () => {
  const markdown = [
    '## Setup',
    'Words with **bold** in them.',
    '> A quote.\n>\n> — Ada',
    '> [!NOTE]\n> An alert.',
    '> [!pulled] no.',
    '| a |\n|-|\n| 1 |',
  ].join('\n\n')

  test('is byte-equal to the output without them', async () => {
    const html = await render.satteri(markdown)
    expect(html).toBe(await render.satteri(markdown, [withoutArticleForms]))
    expect(html).not.toMatch(/data-(lead|pull|wide)/)
    const plain = await render.unified(markdown)
    expect(plain).not.toMatch(/data-(lead|pull|wide)/)
    expect(plain).toContain('<blockquote>\n<p>[!pulled] no.</p>\n</blockquote>')
    expect(normalized(plain)).toBe(normalized(html))
  })
})
