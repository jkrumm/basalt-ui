/**
 * `BandStrip` behaviour through its public props and the rendered DOM: gap-free state bands,
 * intensity fills, markers, fold, the legend toggle and the derived tooltip row.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { alpha, BASALT } from '../../tokens'
import { contrastRatio } from '../../tokens/hct'
import { hexToOklab } from '../../tokens/oklab'
import { CV } from '../core/theme'
import { cssColor } from './cartesian-adapt'
import { INK_FLIP } from '../marks'
import { groupsOf } from './band-fold'
import { BandStrip } from './band-strip'
import type { BandSpan, BandStripProps, BandStripSeries } from './band-strip'
import { settle } from '../../../tests/support/settle'

const TOKENS_CSS = readFileSync(join(import.meta.dirname, '../../css/tokens.css'), 'utf8')
/** A token's hex in one scheme, read from the generated stylesheet: `var(--basalt-*)` or a bare name. */
const tokenHex = (expr: string, scheme: 'light' | 'dark'): string => {
  const name = /--basalt-[a-z0-9-]+/.exec(expr)?.[0].slice(2)
  const hits = [...TOKENS_CSS.matchAll(new RegExp(`${name}: (#[0-9a-f]{6});`, 'g'))]
  return (hits[scheme === 'light' ? 0 : 1]?.[1] ?? '') as string
}
/** `alpha` of a hex over a hex, as the card shows it: per channel. */
const composite = (fg: string, bg: string, a: number): string =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const mix =
        Number.parseInt(fg.slice(i, i + 2), 16) * a +
        Number.parseInt(bg.slice(i, i + 2), 16) * (1 - a)
      return Math.round(mix).toString(16).padStart(2, '0')
    })
    .join('')

/** A color over the card face at 18%, as the repro's `alpha(…, 0.18)` paints it. */
const over = (c: string): string => `color-mix(in srgb, ${c} 18%, ${CV.surface})`

type Slot = { t: string; s: string; loss?: number; a?: number }
const slots = (n: number, state: (i: number) => string = () => 'up'): Slot[] =>
  Array.from({ length: n }, (_, i) => ({ t: `s${String(i).padStart(3, '0')}`, s: state(i) }))

const up: BandStripSeries<Slot> = {
  key: 'up',
  label: 'Up',
  color: { light: 'var(--basalt-good)', dark: 'var(--basalt-good)' },
}
const down: BandStripSeries<Slot> = {
  key: 'down',
  label: 'Down',
  color: { light: 'var(--basalt-bad)', dark: 'var(--basalt-bad)' },
  format: (d) => (d.loss === undefined ? null : `${d.loss}% loss`),
}
const none: BandStripSeries<Slot> = {
  key: 'none',
  label: 'Not measured',
  color: { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' },
}

const getBand = (d: Slot): BandSpan => ({ state: d.s })

const props = (
  over: Partial<Omit<BandStripProps<Slot, string>, 'label'>> = {},
): BandStripProps<Slot, string> => ({
  label: 'Availability',
  data: slots(10, (i) => (i % 3 === 0 ? 'down' : 'up')),
  x: { value: (d) => d.t },
  states: [up, down],
  getBand,
  ...over,
})

/** The drawn bands: every rect of a `band-N` mark. */
const bands = (root: ParentNode): Element[] => [
  ...root.querySelectorAll('[data-ts-key^="band-"] rect'),
]
const html = (node: React.ReactElement): Document => {
  const doc = document.implementation.createHTMLDocument('')
  doc.body.innerHTML = renderToString(node)
  return doc
}
const fills = (root: ParentNode): Set<string | null> =>
  new Set(bands(root).map((r) => r.getAttribute('fill')))

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})
async function mount(node: React.ReactNode): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => {
    root?.render(node)
  })
  return el
}

/** Moves the pointer over the first chart in `el` and waits for the tooltip to paint. */
async function hover(el: HTMLElement): Promise<string> {
  const svg = el.querySelector('svg')
  if (!svg) throw new Error('chart did not mount')
  await act(async () => {
    svg.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 300, clientY: 100, bubbles: true }),
    )
  })
  await settle()
  return document.querySelector('.ts-chart-tooltip')?.textContent ?? ''
}

/** The `band-N` groups in paint order, as the fill of their first rect. */
const layerFills = (root: ParentNode): (string | null | undefined)[] =>
  [...root.querySelectorAll('g[data-ts-key^="band-"]')].map((g) =>
    g.querySelector('rect')?.getAttribute('fill'),
  )

const NEUTRAL = alpha(cssColor({ light: CV.neutral, dark: CV.neutral }), 1)
const GOOD_INK = cssColor({ light: BASALT.good, dark: BASALT.good })
const GOOD = alpha(GOOD_INK, 1)
const width = (r: Element): number => Number(r.getAttribute('width'))
const sumWidth = (rs: Element[]): number => rs.reduce((n, r) => n + width(r), 0)
const isMeasured = (r: Element): boolean => r.getAttribute('fill') === GOOD
const isMarker = (r: Element): boolean => r.getAttribute('fill') === GOOD_INK
const partial = (fraction: number | undefined): BandStripProps<Slot, string> =>
  props({
    states: [up, none],
    absentState: 'none',
    data: slots(4),
    getBand: (): BandSpan => ({ state: 'up', absentFraction: fraction }),
  })
const withMarker = (f: number): Document =>
  html(
    <BandStrip
      {...props({
        states: [up, none],
        absentState: 'none',
        data: slots(4),
        getBand: (): BandSpan => ({ state: 'up', absentFraction: f, marker: {} }),
      })}
    />,
  )
const foldedProps = (f: number) =>
  props({
    states: [up, none],
    absentState: 'none',
    data: slots(600),
    fold: { merge: (g) => ({ ...(g[0] as Slot), a: f }) },
    getBand: (d): BandSpan => ({ state: d.s, absentFraction: d.a }),
  })
const widthOf = (el: HTMLElement, fill: (r: Element) => boolean) => sumWidth(bands(el).filter(fill))
async function toggleLegend(el: HTMLElement, key: string): Promise<void> {
  const toggle = el.querySelector(`button[data-legend-key="${key}"]`)
  if (!(toggle instanceof HTMLButtonElement)) throw new Error('no toggleable legend entry')
  await act(async () => toggle.click())
}

describe('BandStrip', () => {
  test('draws one gap-free band per slot, each in its state color', () => {
    const doc = html(<BandStrip {...props()} />)
    const rects = bands(doc)
    expect(rects.length).toBe(10)
    const spans = rects
      .map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('width'))] as const)
      .toSorted((a, b) => a[0] - b[0])
    // Adjacent slots abut: the strip owns the width, a band scale's padding does not.
    for (let i = 1; i < spans.length; i++)
      expect(
        (spans[i]?.[0] ?? 0) - ((spans[i - 1]?.[0] ?? 0) + (spans[i - 1]?.[1] ?? 0)),
      ).toBeCloseTo(0, 3)
    expect(fills(doc)).toEqual(
      new Set([
        'color-mix(in srgb, light-dark(var(--basalt-good), var(--basalt-good)) 100%, transparent)',
        'color-mix(in srgb, light-dark(var(--basalt-bad), var(--basalt-bad)) 100%, transparent)',
      ]),
    )
  })

  test('a state fillOpacity and a span fill tint the band', () => {
    const doc = html(
      <BandStrip
        {...props({
          states: [{ ...up, fillOpacity: 0.5 }, down],
          getBand: (d) => ({
            state: d.s,
            ...(d.s === 'down' && {
              fill: 'color-mix(in srgb, light-dark(var(--basalt-bad), var(--basalt-bad)) 30%, transparent)',
            }),
          }),
        })}
      />,
    )
    expect(fills(doc)).toEqual(
      new Set([
        'color-mix(in srgb, light-dark(var(--basalt-good), var(--basalt-good)) 50%, transparent)',
        'color-mix(in srgb, light-dark(var(--basalt-bad), var(--basalt-bad)) 30%, transparent)',
      ]),
    )
  })

  test('the absent state is a flat neutral fill with no hatch pattern', () => {
    const doc = html(
      <BandStrip {...props({ states: [up, none], data: slots(4, () => 'none'), getBand })} />,
    )
    expect(fills(doc)).toEqual(new Set([NEUTRAL]))
    expect(doc.querySelector('pattern')).toBeNull()
  })

  describe('absentFraction', () => {
    test('paints the unmeasured share flat neutral from the right edge, no hatch', () => {
      const doc = html(<BandStrip {...partial(0.25)} />)
      const rects = bands(doc)
      const measured = rects.filter((r) => isMeasured(r))
      const absent = rects.filter((r) => r.getAttribute('fill') === NEUTRAL)
      expect(measured.length).toBe(4)
      expect(absent.length).toBe(4)
      const m = measured[0] as Element
      const a = absent[0] as Element
      expect(width(a) / (width(a) + width(m))).toBeCloseTo(0.25, 2)
      expect(Number(a.getAttribute('x'))).toBeCloseTo(Number(m.getAttribute('x')) + width(m), 1)
      expect(doc.querySelector('pattern')).toBeNull()
    })

    test('0, undefined and NaN paint no absent share; 1 paints only the absent fill', () => {
      for (const f of [0, undefined, Number.NaN]) {
        const rects = bands(html(<BandStrip {...partial(f)} />))
        expect(rects.some((r) => r.getAttribute('fill') === NEUTRAL)).toBe(false)
      }
      const full = bands(html(<BandStrip {...partial(1)} />))
      expect(full.every((r) => r.getAttribute('fill') === NEUTRAL)).toBe(true)
    })

    test('a band in the absent state ignores the fraction', () => {
      const doc = html(
        <BandStrip
          {...props({
            states: [up, none],
            absentState: 'none',
            data: slots(2, () => 'none'),
            getBand: (): BandSpan => ({ state: 'none', absentFraction: 0.5 }),
          })}
        />,
      )
      expect(fills(doc)).toEqual(new Set([NEUTRAL]))
    })

    test('a fold merge reporting 2/3 absent paints two thirds of each folded band', () => {
      const doc = html(
        <BandStrip
          {...props({
            states: [up, none],
            absentState: 'none',
            data: slots(600),
            fold: { merge: (g) => ({ ...(g[0] as Slot), a: 2 / 3 }) },
            getBand: (d): BandSpan => ({ state: d.s, absentFraction: d.a }),
          })}
        />,
      )
      const rects = bands(doc)
      const absent = rects.filter((r) => r.getAttribute('fill') === NEUTRAL)
      const measured = rects.filter((r) => isMeasured(r))
      expect(absent.length).toBe(measured.length)
      expect(sumWidth(absent) / (sumWidth(absent) + sumWidth(measured))).toBeCloseTo(2 / 3, 2)
    })

    test('a marker covers only the measured width, and is suppressed at 1', () => {
      const half = bands(withMarker(0.5))
      const band = half.find(isMeasured) as Element
      const marker = half.find(isMarker) as Element
      expect(Number(marker.getAttribute('width'))).toBeCloseTo(
        Number(band.getAttribute('width')),
        3,
      )
      expect(bands(withMarker(1)).some(isMarker)).toBe(false)
    })

    test('at 1 the primary state answers no pointer: only "Not measured" shows', async () => {
      const text = await hover(await mount(<BandStrip {...partial(1)} />))
      expect(text).toContain('Not measured')
      expect(text).not.toContain('Up')
    })

    test('a hidden absent state leaves no hole and no row', async () => {
      const el = await mount(<BandStrip {...partial(0.5)} />)
      await toggleLegend(el, 'none')
      const rects = bands(el)
      expect(rects.length).toBe(4)
      expect(rects.every((r) => isMeasured(r))).toBe(true)
      const [first, second] = rects as [Element, Element]
      expect(Number(second.getAttribute('x')) - Number(first.getAttribute('x'))).toBeCloseTo(
        width(first),
        3,
      )
      const text = await hover(el)
      expect(text).toContain('Up')
      expect(text).not.toContain('Not measured')
    })

    test('hidden absent state + fraction 1: the primary fill and row take the slot back', async () => {
      const el = await mount(<BandStrip {...partial(1)} />)
      await toggleLegend(el, 'none')
      expect(bands(el).length).toBe(4)
      expect(bands(el).every(isMeasured)).toBe(true)
      const text = await hover(el)
      expect(text).toContain('Up')
      expect(text).not.toContain('Not measured')
    })

    test('a hidden primary state leaves its part unpainted; the absent part stays, with its row', async () => {
      const el = await mount(<BandStrip {...partial(0.5)} />)
      await toggleLegend(el, 'up')
      const rects = bands(el)
      expect(rects.length).toBe(4)
      expect(rects.every((r) => r.getAttribute('fill') === NEUTRAL)).toBe(true)
      const text = await hover(el)
      expect(text).toContain('Not measured')
      expect(text).not.toContain('Up')
    })

    test('fractions clamp: 1.5 and Infinity paint all absent, -0.25 and NaN none', () => {
      for (const f of [1.5, Number.POSITIVE_INFINITY]) {
        const rects = bands(html(<BandStrip {...partial(f)} />))
        expect(rects.every((r) => r.getAttribute('fill') === NEUTRAL)).toBe(true)
      }
      expect(bands(html(<BandStrip {...partial(-0.25)} />)).every(isMeasured)).toBe(true)
    })

    test('a span fill overrides the primary part only; the absent part keeps its state color', () => {
      const tint = alpha(BASALT.good, 0.4)
      const doc = html(
        <BandStrip
          {...props({
            states: [up, none],
            absentState: 'none',
            data: slots(4),
            getBand: (): BandSpan => ({ state: 'up', fill: tint, absentFraction: 0.5 }),
          })}
        />,
      )
      expect(fills(doc)).toEqual(new Set([tint, NEUTRAL]))
    })

    describe('folded, with the legend toggled', () => {
      test('hidden absent at 0.5 and 1: the primary fill spans every folded band', async () => {
        for (const f of [0.5, 1]) {
          const el = await mount(<BandStrip {...foldedProps(f)} />)
          const whole = widthOf(el, () => true)
          await toggleLegend(el, 'none')
          expect(bands(el).every(isMeasured)).toBe(true)
          expect(widthOf(el, isMeasured)).toBeCloseTo(whole, 3)
          act(() => root?.unmount())
          document.body.innerHTML = ''
        }
      })

      test('hidden primary at 0.5: only the absent halves paint', async () => {
        const el = await mount(<BandStrip {...foldedProps(0.5)} />)
        const whole = widthOf(el, () => true)
        await toggleLegend(el, 'up')
        expect(bands(el).every((r) => r.getAttribute('fill') === NEUTRAL)).toBe(true)
        expect(widthOf(el, () => true)).toBeCloseTo(whole / 2, 3)
      })
    })

    describe('in production', () => {
      const env = process.env.NODE_ENV
      afterEach(() => {
        process.env.NODE_ENV = env ?? 'test'
      })

      test('an unknown absentState degrades to primary-only paint and rows, no throw', async () => {
        process.env.NODE_ENV = 'production'
        const el = await mount(<BandStrip {...partial(0.5)} absentState="typo" />)
        expect(bands(el).length).toBe(4)
        expect(bands(el).every(isMeasured)).toBe(true)
        const text = await hover(el)
        expect(text).toContain('Up')
        expect(text).not.toContain('Not measured')
      })

      test('absentFraction without an absentState paints the primary band, no throw', () => {
        process.env.NODE_ENV = 'production'
        const doc = html(<BandStrip {...partial(0.5)} absentState={undefined} />)
        expect(bands(doc).every(isMeasured)).toBe(true)
      })
    })

    test('a primary state with tooltip: false gets no re-added row; tooltip={false} shows none', async () => {
      const hushed = { ...up, tooltip: false } as const
      const quiet = await mount(<BandStrip {...partial(1)} states={[hushed, none]} />)
      await toggleLegend(quiet, 'none')
      expect(await hover(quiet)).not.toContain('Up')
      act(() => root?.unmount())
      document.body.innerHTML = ''
      const off = await mount(<BandStrip {...partial(1)} tooltip={false} />)
      await toggleLegend(off, 'none')
      expect(await hover(off)).toBe('')
    })

    test('absentFraction without an absentState throws in dev', () => {
      expect(() => renderToString(<BandStrip {...partial(0.5)} absentState={undefined} />)).toThrow(
        'absentState',
      )
    })

    test('an unknown absentState throws in dev', () => {
      expect(() => renderToString(<BandStrip {...partial(0.5)} absentState="typo" />)).toThrow(
        'BandStrip.absentState',
      )
    })

    test('the tooltip names "Not measured" beside the band state', async () => {
      const el = await mount(<BandStrip {...partial(0.5)} />)
      const text = await hover(el)
      expect(text).toContain('Up')
      expect(text).toContain('Not measured')
    })
  })

  test('a marker draws an inset bar in its state color over the band', () => {
    const doc = html(
      <BandStrip
        {...props({
          getBand: (d) => ({ state: d.s, ...(d.s === 'down' && { marker: { inset: 10 } }) }),
        })}
      />,
    )
    const inset = bands(doc).filter(
      (r) => r.getAttribute('fill') === 'light-dark(var(--basalt-bad), var(--basalt-bad))',
    )
    const full = bands(doc).filter((r) => r.getAttribute('fill')?.includes('--basalt-bad)) 100%'))
    expect(inset.length).toBe(4)
    expect(full.length).toBe(4)
    expect(Number(inset[0]?.getAttribute('y'))).toBeGreaterThan(Number(full[0]?.getAttribute('y')))
    expect(Number(inset[0]?.getAttribute('height'))).toBeLessThan(
      Number(full[0]?.getAttribute('height')),
    )
  })

  test('fold collapses adjacent slots through the consumer merge', () => {
    const data = slots(600, (i) => (i < 300 ? 'up' : 'down'))
    const merged: number[] = []
    const doc = html(
      <BandStrip
        {...props({
          data,
          states: [up, { ...down, glyph: '' }],
          fold: {
            merge: (group) => {
              merged.push(group.length)
              return group.find((d) => d.s === 'down') ?? (group[0] as Slot)
            },
          },
        })}
      />,
    )
    // 640px / 3px floor = 213 groups of ceil(600 / 213) = 3 slots.
    expect(bands(doc).length).toBe(200)
    expect(merged.every((n) => n === 3)).toBe(true)
    // The folded bands still tile the strip: their widths sum to the span they cover.
    const edges = bands(doc).map((r) => [
      Number(r.getAttribute('x')),
      Number(r.getAttribute('width')),
    ])
    const covered = edges.reduce((sum, [, w]) => sum + (w ?? 0), 0)
    const left = Math.min(...edges.map(([x]) => x ?? 0))
    const right = Math.max(...edges.map(([x, w]) => (x ?? 0) + (w ?? 0)))
    // The SVG rounds each rect to 0.01px, so 200 rects drift under a pixel.
    expect(Math.abs(right - left - covered)).toBeLessThan(1)
  })

  test('an uneven run of slots groups in equal sizes, the last one shorter', () => {
    const groups = groupsOf(
      slots(7, () => 'up'),
      3,
    )
    expect(groups.map((g) => [g.start, g.items.length])).toEqual([
      [0, 3],
      [3, 3],
      [6, 1],
    ])
  })

  test('data that fits is never folded', () => {
    let calls = 0
    const doc = html(
      <BandStrip
        {...props({
          fold: {
            merge: (g) => {
              calls++
              return g[0] as Slot
            },
          },
        })}
      />,
    )
    expect(calls).toBe(0)
    expect(bands(doc).length).toBe(10)
  })

  test('a legend toggle hides a state from the strip', async () => {
    const el = await mount(<BandStrip {...props()} />)
    expect(bands(el).length).toBe(10)
    const toggle = el.querySelector('button[data-legend-key="down"]')
    if (!(toggle instanceof HTMLButtonElement)) throw new Error('no toggleable legend entry')
    await act(async () => toggle.click())
    expect(bands(el).length).toBe(6)
    expect(fills(el)).toEqual(
      new Set([
        'color-mix(in srgb, light-dark(var(--basalt-good), var(--basalt-good)) 100%, transparent)',
      ]),
    )
  })

  test('a state outside `states` throws in development', () => {
    expect(() =>
      renderToString(<BandStrip {...props({ getBand: () => ({ state: 'typo' }) })} />),
    ).toThrow('BandSpan.state')
  })

  test('the tooltip shows one row for the hovered band: its state and formatted reading', async () => {
    const data = slots(10, () => 'down').map((d) => ({ ...d, loss: 5 }))
    const el = await mount(<BandStrip {...props({ data })} />)
    const text = await hover(el)
    expect(text).toContain('Down')
    expect(text).toContain('5% loss')
    expect(text).not.toContain('Up')
  })

  test('a null reading renders an em dash, not an empty value', async () => {
    const el = await mount(<BandStrip {...props({ data: slots(10, () => 'down') })} />)
    const text = await hover(el)
    expect(text).toContain('—')
  })

  test('draws no y axis labels', () => {
    const doc = html(<BandStrip {...props()} />)
    expect(doc.querySelector('[data-ts-key^="y-tick-label"]')).toBeNull()
  })

  test('markers paint after every base band, even a marker in another state', () => {
    // An up band carrying a down marker, then a down band: the marker must not sit under it.
    const data = slots(4, (i) => (i < 2 ? 'up' : 'down'))
    const doc = html(
      <BandStrip
        {...props({
          data,
          states: [up, { ...down, glyph: '' }],
          getBand: (d) => ({ state: d.s, ...(d.s === 'up' && { marker: { state: 'down' } }) }),
        })}
      />,
    )
    const order = layerFills(doc)
    expect(order.at(-1)).toBe('light-dark(var(--basalt-bad), var(--basalt-bad))')
    expect(order.slice(0, -1).every((f) => f?.startsWith('color-mix'))).toBe(true)
    expect(order.length).toBe(3)
  })

  test('a marker naming no state throws in development, like a band does', () => {
    expect(() =>
      renderToString(
        <BandStrip {...props({ getBand: (d) => ({ state: d.s, marker: { state: 'typo' } }) })} />,
      ),
    ).toThrow('BandSpan.marker.state')
  })

  test('hovering a legend entry dims the other states', async () => {
    const el = await mount(<BandStrip {...props()} />)
    const entry = el.querySelector('button[data-legend-key="down"]')
    if (!entry) throw new Error('no legend entry')
    await act(async () => {
      entry.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    })
    const opacity = (fill: string): string | null | undefined =>
      [...el.querySelectorAll('[data-ts-key^="band-"]')]
        .find((g) => g.querySelector('rect')?.getAttribute('fill')?.includes(fill))
        ?.getAttribute('fill-opacity') ??
      el.querySelector(`[fill*="${fill}"]`)?.getAttribute('fill-opacity')
    expect(opacity('--basalt-bad')).toBeNull()
    expect(Number(opacity('--basalt-good'))).toBeLessThan(1)
  })

  test('empty data and a single datum render', () => {
    expect(bands(html(<BandStrip {...props({ data: [] })} />)).length).toBe(0)
    const one = html(<BandStrip {...props({ data: slots(1) })} />)
    expect(bands(one).length).toBe(1)
    expect(Number(bands(one)[0]?.getAttribute('width'))).toBeGreaterThan(600)
  })

  test('fold: data that equals the cap is drawn whole, one more folds in pairs', () => {
    const fold = { merge: (g: Slot[]) => g[0] as Slot }
    // 640px / 3px floor = 213 bands.
    expect(bands(html(<BandStrip {...props({ data: slots(213), fold })} />)).length).toBe(213)
    expect(bands(html(<BandStrip {...props({ data: slots(214), fold })} />)).length).toBe(107)
  })

  test('fold: a count that does not divide leaves a shorter final group', () => {
    const sizes: number[] = []
    const fold = {
      merge: (g: Slot[]) => {
        sizes.push(g.length)
        return g[0] as Slot
      },
    }
    const doc = html(<BandStrip {...props({ data: slots(500), fold })} />)
    // ceil(500 / 213) = 3 per group: 166 full groups and one of 2.
    expect(bands(doc).length).toBe(167)
    expect(sizes.filter((n) => n === 3).length).toBe(166)
    expect(sizes.at(-1)).toBe(2)
  })

  test('hovering a folded band reads the merged datum', async () => {
    const data = slots(600, () => 'up')
    const fold = { merge: (g: Slot[]) => ({ ...(g[0] as Slot), s: 'down', loss: g.length }) }
    const el = await mount(<BandStrip {...props({ data, fold })} />)
    const text = await hover(el)
    expect(text).toContain('Down')
    expect(text).toContain('3% loss')
  })
})

describe('labels in the bands', () => {
  const work: BandStripSeries<Slot> = {
    key: 'work',
    label: 'Working',
    short: 'W',
    color: { light: '#000000', dark: '#f0f0f0' },
  }
  const wait: BandStripSeries<Slot> = {
    key: 'wait',
    label: 'Waiting for a review',
    short: 'Wait',
    color: { light: '#cccccc', dark: '#222222' },
  }
  const two = (workSlots: number, total = 10): BandStripProps<Slot, string> =>
    props({
      states: [work, wait],
      labels: true,
      data: slots(total, (i) => (i < workSlots ? 'work' : 'wait')),
    })
  const words = (root: ParentNode): string[] =>
    [...root.querySelectorAll('text[data-ts-key^="band-labels"]')].map((t) => t.textContent ?? '')

  test('neighbouring bands of one state are one stretch with one label, left aligned', async () => {
    const el = await mount(<BandStrip {...two(5)} />)
    await settle()
    expect(words(el)).toEqual(['Working', 'Waiting for a review'])
    const [first] = el.querySelectorAll('text[data-ts-key^="band-labels"]')
    expect(first?.getAttribute('text-anchor')).not.toBe('end')
  })

  test('the short label where the long one does not fit, none where that does not either', () => {
    // 640 px server frame, 100 slots: 9 slots are about 56 px, 2 slots about 12 px.
    expect(words(html(<BandStrip {...two(91, 100)} />))).toEqual(['Working', 'Wait'])
    expect(words(html(<BandStrip {...two(98, 100)} />))).toEqual(['Working'])
  })

  test('a label fits the plot, not the frame: the gutter is no room for it', async () => {
    // 9 of 100 slots: about 56 px of the 640 px frame, about 28 px of the plot beside the gutter.
    const el = await mount(<BandStrip {...two(91, 100)} y={{ gutter: 320 }} />)
    await settle()
    expect(words(el)).toEqual(['Working'])
  })

  test('a 32 px strip with its x axis still names its stretches', async () => {
    const el = await mount(<BandStrip {...two(5)} height={32} />)
    await settle()
    expect(words(el)).toEqual(['Working', 'Waiting for a review'])
  })

  test('the legend goes once every stretch is named, stays when one is not or when asked', async () => {
    const legends = (el: ParentNode) => el.querySelectorAll('[data-basalt-chart-legend]').length
    const all = await mount(<BandStrip {...two(5)} />)
    await settle()
    expect(legends(all)).toBe(0)
    act(() => root?.unmount())
    const dropped = await mount(<BandStrip {...two(98, 100)} />)
    await settle()
    expect(legends(dropped)).toBe(1)
    act(() => root?.unmount())
    const asked = await mount(<BandStrip {...two(5)} legend />)
    await settle()
    expect(legends(asked)).toBe(1)
  })

  const channel = (hex: string): number[] =>
    [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))

  test('the absent state stays quiet, translucent or not: its legend key keeps the name', async () => {
    const unjudged: BandStripSeries<Slot> = {
      key: 'none',
      label: 'Not judged',
      color: { light: alpha(BASALT.inkMuted, 0.18), dark: alpha(BASALT.inkMuted, 0.18) },
    }
    const el = await mount(
      <BandStrip
        {...props({
          states: [work, unjudged],
          absentState: 'none',
          labels: true,
          data: slots(10, (i) => (i < 5 ? 'work' : 'none')),
          getBand: (d: Slot): BandSpan => ({ state: d.s }),
        })}
      />,
    )
    await settle()
    expect(words(el)).toEqual(['Working'])
    expect(el.querySelectorAll('[data-basalt-chart-legend]')).toHaveLength(1)
  })

  test('the label ink holds 4.5:1 on its band in both schemes', () => {
    const doc = html(<BandStrip {...two(5)} />)
    const inks = [...doc.querySelectorAll('text[data-ts-key^="band-labels"]')].map(
      (t) => t.getAttribute('fill') ?? '',
    )
    expect(inks).toHaveLength(2)
    for (const [i, state] of [work, wait].entries()) {
      expect(inks[i]).toContain(
        `oklch(from color-mix(in srgb, light-dark(${state.color.light}, ${state.color.dark}) 100%, ${CV.surface}) `,
      )
      for (const scheme of ['light', 'dark'] as const) {
        const ground = state.color[scheme]
        // `inkOn`'s switch: black on a fill lighter than OKLab L `INK_FLIP`, else white.
        const ink = hexToOklab(ground).L < INK_FLIP ? '#ffffff' : '#000000'
        expect(channel(ground)).toHaveLength(3)
        expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  test('a translucent state names its stretch with the ink of what shows on the card', () => {
    const faint: BandStripSeries<Slot> = {
      key: 'faint',
      label: 'Faint',
      color: { light: alpha(BASALT.inkMuted, 0.18), dark: alpha(BASALT.inkMuted, 0.18) },
    }
    const doc = html(
      <BandStrip
        {...props({
          states: [work, faint],
          labels: true,
          data: slots(10, (i) => (i < 5 ? 'work' : 'faint')),
          getBand: (d: Slot): BandSpan => ({ state: d.s }),
        })}
      />,
    )
    const inks = [...doc.querySelectorAll('text[data-ts-key^="band-labels"]')].map(
      (t) => t.getAttribute('fill') ?? '',
    )
    expect(inks).toHaveLength(2)
    expect(inks[1]).toContain(
      `oklch(from color-mix(in srgb, light-dark(${over(BASALT.inkMuted)}, ${over(BASALT.inkMuted)}) 100%, ${CV.surface}) `,
    )
    for (const scheme of ['light', 'dark'] as const) {
      const ground = composite(
        tokenHex(BASALT.inkMuted, scheme),
        tokenHex(CV.surface, scheme),
        0.18,
      )
      const ink = hexToOklab(ground).L < INK_FLIP ? '#ffffff' : '#000000'
      expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('selection', () => {
  const data = slots(10, (i) => (i < 4 ? 'up' : 'down'))
  test('a click proposes the stretch by its first and last datum, blank ground null', async () => {
    const calls: unknown[] = []
    const el = await mount(
      <BandStrip
        {...props({ data, height: 100 })}
        selection={{ selected: null, onSelect: (s) => calls.push(s) }}
      />,
    )
    await settle()
    const svg = el.querySelector('svg') as SVGSVGElement
    const at = (type: string, x: number, y: number) =>
      act(async () => {
        svg.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerType: 'mouse' }),
        )
      })
    await at('pointermove', 100, 40)
    await at('pointerdown', 100, 40)
    await at('pointerup', 100, 40)
    await act(async () => {
      svg.dispatchEvent(new MouseEvent('click', { clientX: 100, clientY: 40, bubbles: true }))
    })
    expect(calls.at(-1)).toEqual({ first: data[0], last: data[3] })
  })

  test('Enter proposes the stretch of the focused slot', async () => {
    const calls: unknown[] = []
    const el = await mount(
      <BandStrip
        {...props({ data })}
        selection={{ selected: null, onSelect: (s) => calls.push(s) }}
      />,
    )
    await settle()
    const svg = el.querySelector('svg') as SVGSVGElement
    const key = (k: string) =>
      act(async () => {
        svg.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
      })
    await key('End')
    await key('Enter')
    expect(calls.at(-1)).toEqual({ first: data[4], last: data[9] })
  })

  test('the selected stretch takes a ring', () => {
    const doc = html(
      <BandStrip
        {...props({ data })}
        selection={{ selected: { first: data[4] as Slot, last: data[9] as Slot }, onSelect() {} }}
      />,
    )
    expect(doc.querySelectorAll('rect[data-ts-key^="selection"]')).toHaveLength(1)
  })
})

describe('hatched absence', () => {
  test('the absent bands and share paint a pattern, and so does the legend', () => {
    const doc = html(<BandStrip {...partial(0.25)} absent="hatched" />)
    const id = doc.querySelector('pattern')?.getAttribute('id')
    expect(bands(doc).filter((r) => r.getAttribute('fill') === `url(#${id})`)).toHaveLength(4)
    expect(doc.querySelectorAll('[data-legend-hatch]').length).toBeGreaterThan(0)
  })
})

describe('the legend key', () => {
  test('draws the glyph its bands draw, and none where the state has none', async () => {
    const el = await mount(<BandStrip {...props({ states: [up, { ...down, glyph: '×' }] })} />)
    expect(el.querySelector('[data-legend-key="down"] [data-legend-glyph]')?.textContent).toBe('×')
    expect(el.querySelector('[data-legend-key="up"] [data-legend-glyph]')).toBeNull()
    const bandGlyphs = [...el.querySelectorAll('g[data-ts-key="band-glyphs"] text')].map(
      (t) => t.textContent,
    )
    expect(bandGlyphs).toContain('×')
  })
  test('a hatched absent state with a glyph keeps its glyph in the key', async () => {
    const el = await mount(
      <BandStrip
        {...props({
          states: [up, { ...none, glyph: '?' }],
          absentState: 'none',
          absent: 'hatched',
          data: slots(4),
          getBand: (): BandSpan => ({ state: 'none' }),
        })}
      />,
    )
    expect(el.querySelector('[data-legend-key="none"] [data-legend-glyph]')?.textContent).toBe('?')
    expect(el.querySelector('[data-legend-key="none"] [data-legend-hatch]')).toBeNull()
  })
})

describe('as a pane and at 14 px', () => {
  test('at 14 px the tooltip still names the state, and the legend stays', async () => {
    const el = await mount(<BandStrip {...props({ height: 14 })} />)
    expect(el.textContent).toContain('Down')
    expect(await hover(el)).toContain('Up')
    expect(document.querySelector('[data-basalt-slot]')).toBeNull()
  })

  test('at 14 px the bands take the whole box, with no words', () => {
    const doc = html(<BandStrip {...props({ height: 14, labels: true, legend: false })} />)
    expect(bands(doc).map((r) => Number(r.getAttribute('height')))).toEqual(
      Array.from({ length: 10 }, () => 14),
    )
    expect(doc.querySelectorAll('text, [data-basalt-chart-legend]')).toHaveLength(0)
  })
})

describe('focus', () => {
  test('a focused strip draws no y chip: no lone "1" reading on the cursor', async () => {
    const el = await mount(<BandStrip {...props({ height: 100 })} />)
    await settle()
    const svg = el.querySelector('svg') as SVGSVGElement
    await act(async () => {
      svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    })
    await settle()
    const chips = [...document.body.querySelectorAll('*')].filter(
      (n) => n.children.length === 0 && n.textContent?.trim() === '1',
    )
    expect(chips.map((n) => n.outerHTML)).toEqual([])
  })
})
