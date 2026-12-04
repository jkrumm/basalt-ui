/** Gradient text in a template: the one class form that reads an element, not a token. */
import { describe, expect, it } from 'bun:test'

import { templateClassFindings } from './template-classes'

const lint = (source: string): string[] =>
  templateClassFindings(source, new Set(['gradient-text'])).map((f) => `${f.line} ${f.id}`)

describe('templateClassFindings: gradient-text', () => {
  it('reads one element, across class and class:list', () => {
    expect(lint('<h1 class="bg-linear-to-r bg-clip-text">Spend</h1>')).toEqual([
      '1 basalt/gradient-text',
    ])
    expect(lint('<h1 class:list={["bg-clip-text", "bg-linear-to-r"]}>Spend</h1>')).toHaveLength(1)
    expect(
      lint('<p>a</p>\n<h1\n  class="bg-clip-text"\n  class:list={[big && "bg-gradient-to-r"]}\n/>'),
    ).toEqual(['2 basalt/gradient-text'])
  })

  it('reads past a block-bodied handler, and prose with a quote or a lone <', () => {
    expect(
      lint(`<Btn onSelect={() => { go({ id: 1 }) }} class="bg-clip-text bg-linear-to-r">Go</Btn>`),
    ).toHaveLength(1)
    expect(lint(`<p>don't a <b</p>\n<h1 class="bg-clip-text bg-conic">x</h1>`)).toEqual([
      '2 basalt/gradient-text',
    ])
  })

  it('passes halves on two elements, and a waived line', () => {
    expect(lint('<div class="bg-linear-to-r"><span class="bg-clip-text" /></div>')).toEqual([])
    expect(
      lint(
        '<!-- oxlint-disable-next-line basalt/gradient-text -- logotype -->\n<h1 class="bg-clip-text bg-radial" />',
      ),
    ).toEqual([])
  })
})
