/** A hand-written eyebrow in a template: a site's pages are `.astro`, which oxlint cannot parse. */
import { describe, expect, it } from 'bun:test'

import { templateClassFindings } from './template-classes'

const lint = (source: string): string[] =>
  templateClassFindings(source, new Set(['no-eyebrow'])).map((f) => `${f.line} ${f.id}`)

describe('templateClassFindings: no-eyebrow', () => {
  it('reads one element, across class and class:list, once', () => {
    expect(lint('<p class="text-micro uppercase tracking-widest">Pricing</p>')).toEqual([
      '1 basalt/no-eyebrow',
    ])
    expect(
      lint('<p\n  class="uppercase"\n  class:list={[wide && "@wide:tracking-wide"]}\n/>'),
    ).toEqual(['1 basalt/no-eyebrow'])
  })

  it('passes one half, halves on two elements and a waived line', () => {
    expect(lint('<p class="uppercase">ISO</p>')).toEqual([])
    expect(lint('<div class="uppercase"><span class="tracking-wide" /></div>')).toEqual([])
    expect(
      lint(
        '<!-- oxlint-disable-next-line basalt/no-eyebrow -- unit label -->\n<th class="uppercase tracking-wide" />',
      ),
    ).toEqual([])
  })
})
