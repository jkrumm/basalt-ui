import { describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteBento, SiteFeature } from './bento'
import type { SiteBentoProps } from './bento'

const markup = (node: ReactElement): string => renderToStaticMarkup(node)

const grid = (props: Partial<SiteBentoProps> = {}): string =>
  markup(
    <SiteBento {...props}>
      <SiteFeature title="t" />
    </SiteBento>,
  )

const TWELVE = [
  '@[64rem]:grid-cols-12',
  '@[64rem]:*:col-span-4',
  '@[64rem]:*:data-[span=wide]:col-span-8',
  '@[64rem]:*:data-[span=large]:col-span-8',
]

/** Attribute values come out escaped. */
const classes = (html: string): string[] =>
  [...html.matchAll(/class="([^"]+)"/g)].flatMap((m) =>
    m[1]!.replaceAll('&amp;', '&').replaceAll('&gt;', '>').split(' '),
  )

describe('SiteBento: the recipe', () => {
  test('asymmetric writes the 12-column classes in place of the three columns', () => {
    const written = classes(grid({ recipe: 'asymmetric' }))
    for (const name of TWELVE) expect(written).toContain(name)
    expect(written).not.toContain('@[64rem]:grid-cols-3')
    expect(written).toContain('@[40rem]:grid-cols-2')
  })

  test('the default is the even grid, with none of them', () => {
    for (const html of [grid(), grid({ recipe: 'even' })]) {
      const written = classes(html)
      for (const name of TWELVE) expect(written).not.toContain(name)
      expect(written).toContain('@[64rem]:grid-cols-3')
    }
  })

  test('a tile names its span for the grid, and only when it has one', () => {
    expect(markup(<SiteFeature title="t" span="large" />)).toContain('data-span="large"')
    expect(markup(<SiteFeature title="t" />)).not.toContain('data-span')
  })
})

describe('SiteBento: hover light and enter stagger', () => {
  test('both are written by default: the following light, not the beam', () => {
    const html = grid()
    const written = classes(html)
    expect(html).toContain('data-basalt-follow=""')
    expect(written).toContain('*:border-light')
    expect(html).not.toContain('border-beam-hover')
    expect(written).toContain('scroll-stagger')
  })

  test('light={true} writes the beam and no pointer mark', () => {
    const html = grid({ light: true })
    expect(classes(html)).toContain('*:border-beam-hover')
    expect(html).not.toContain('data-basalt-follow')
    expect(html).not.toContain('border-light')
  })

  test('light="follow" is the default spelled out', () => {
    expect(grid({ light: 'follow' })).toBe(grid())
  })

  test('the script mark and the follow class are written for nothing else', () => {
    for (const html of [grid({ light: true }), grid({ light: false })]) {
      expect(html).not.toContain('data-basalt-follow')
      expect(html).not.toContain('border-light')
    }
  })

  test('neither is written when its prop is false', () => {
    expect(grid({ light: false })).not.toContain('border-beam-hover')
    expect(grid({ light: false })).toContain('scroll-stagger')
    expect(grid({ stagger: false })).not.toContain('scroll-stagger')
    expect(grid({ stagger: false })).toContain('border-light')
  })
})

const partTile = (body: 'inset' | 'part'): string[] =>
  classes(
    markup(
      <SiteFeature title="t" body={body}>
        <p>x</p>
      </SiteFeature>,
    ),
  )

describe('SiteFeature: a part body', () => {
  test('body="part" writes no well and no padding on the body, and a floor of 16rem', () => {
    const written = partTile('part')
    expect(written).not.toContain('bg-inset')
    expect(written).not.toContain('p-3')
    expect(written).toContain('min-h-64')
    expect(written).toContain('flex-1')
  })

  test('the inset well stays the default', () => {
    expect(partTile('inset')).toContain('bg-inset')
  })
})
