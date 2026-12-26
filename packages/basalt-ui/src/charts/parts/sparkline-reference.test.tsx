/** `Sparkline` `reference`: a quiet dashed hairline, in the domain, never a series. */
import { describe, expect, test } from 'bun:test'
import { render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import type { ReactElement } from 'react'
import { Sparkline } from '../../core/spark/sparkline'

const data = [10, 20, 30, 40, 50]
/** A 30 px box has a 30 unit plot with a 3 unit inset. */
const H = 30
const INSET = 3

const dom = (node: ReactElement): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = renderToString(node)
  return el
}
const refs = (node: ReactElement): Element[] => [
  ...dom(node).querySelectorAll('[data-slot="spark-reference"]'),
]
const refY = (node: ReactElement): number => Number(refs(node)[0]?.getAttribute('y1'))
/** The y a value lands on for a domain [lo, hi]. */
const yOf = (v: number, [lo, hi]: [number, number]): number =>
  INSET + (H - 2 * INSET) * (1 - (v - lo) / (hi - lo))

const spark = (
  props: Partial<Omit<Parameters<typeof Sparkline>[0], 'label'>> = {},
): ReactElement => <Sparkline points={data} sentence="S" height={H} {...props} />

describe('Sparkline reference', () => {
  test('a number reference draws one rule at y(42), inside the data domain', () => {
    expect(refs(spark({ reference: 42 }))).toHaveLength(1)
    expect(refY(spark({ reference: 42 }))).toBeCloseTo(yOf(42, [10, 50]), 1)
  })

  test("'mean' draws at the mean of the plotted, non-null values", () => {
    const points = [10, null, 30, 20]
    expect(refY(spark({ points, reference: 'mean' }))).toBeCloseTo(yOf(20, [10, 30]), 1)
  })

  test('an out-of-range reference widens the y domain so it is never clipped', () => {
    const y = refY(spark({ reference: 100 }))
    expect(y).toBeGreaterThanOrEqual(0)
    expect(y).toBeLessThanOrEqual(H)
    expect(y).toBeCloseTo(yOf(100, [10, 100]), 1)
  })

  test('the reference is dashed, tokenised and not a legend item', () => {
    const html = renderToString(spark({ reference: 30 }))
    const el = refs(spark({ reference: 30 }))[0]
    expect(el?.getAttribute('stroke-dasharray')).toBeTruthy()
    expect(el?.getAttribute('class')).toContain('stroke-line')
    expect(html).not.toContain('legend')
  })

  test('the area form includes the reference too', () => {
    expect(refs(spark({ form: 'area', reference: 30 }))).toHaveLength(1)
  })

  test('NaN and an all-gap series draw no reference', () => {
    expect(refs(spark({ reference: Number.NaN }))).toHaveLength(0)
    expect(refs(spark({ points: [null, null], reference: 'mean' }))).toHaveLength(0)
  })

  describe('a { min, max } band', () => {
    const band = (node: ReactElement): Element | null =>
      dom(node).querySelector('[data-slot="spark-band"]')
    const ys = (node: ReactElement): number[] =>
      refs(node).map((el) => Number(el.getAttribute('y1')))

    test('draws two dashed lines on the line token and a faint band between them', () => {
      const node = spark({ reference: { min: 20, max: 40 } })
      expect(ys(node)).toHaveLength(2)
      expect(ys(node)[0]).toBeCloseTo(yOf(20, [10, 50]), 1)
      expect(ys(node)[1]).toBeCloseTo(yOf(40, [10, 50]), 1)
      for (const el of refs(node)) {
        expect(el.getAttribute('stroke-dasharray')).toBeTruthy()
        expect(el.getAttribute('class')).toContain('stroke-line')
      }
      const rect = band(node)
      expect(rect).not.toBeNull()
      expect(Number(rect?.getAttribute('y'))).toBeCloseTo(yOf(40, [10, 50]), 1)
      expect(Number(rect?.getAttribute('height'))).toBeCloseTo(
        yOf(20, [10, 50]) - yOf(40, [10, 50]),
        1,
      )
    })

    test('both ends widen the y domain, and a reversed pair reads the same', () => {
      const wide = spark({ reference: { min: 0, max: 100 } })
      expect(ys(wide)[0]).toBeCloseTo(yOf(0, [0, 100]), 1)
      expect(ys(wide)[1]).toBeCloseTo(yOf(100, [0, 100]), 1)
      const rect = (min: number, max: number): (string | null | undefined)[] => {
        const el = band(spark({ reference: { min, max } }))
        return [el?.getAttribute('y'), el?.getAttribute('height')]
      }
      expect(rect(40, 20)).toEqual(rect(20, 40))
      expect(ys(spark({ reference: { min: 40, max: 20 } })).toSorted()).toEqual(
        ys(spark({ reference: { min: 20, max: 40 } })).toSorted(),
      )
    })

    test('a non-finite end draws neither the band nor a line', () => {
      const node = spark({ reference: { min: 20, max: Number.NaN } })
      expect(refs(node)).toHaveLength(0)
      expect(band(node)).toBeNull()
    })

    test('a number reference has no band', () => {
      expect(band(spark({ reference: 30 }))).toBeNull()
    })

    test('a null in the series stays a gap with the band drawn', () => {
      const node = spark({ points: [10, 20, null, 40, 50], reference: { min: 20, max: 40 } })
      const d = dom(node).querySelector('[data-slot="spark-line"]')?.getAttribute('d') ?? ''
      expect(d.split('M').length - 1).toBe(2)
      expect(band(node)).not.toBeNull()
    })
  })

  test('no reference prop: no reference mark', () => {
    expect(refs(spark())).toHaveLength(0)
  })

  test('the reference is not a points: the line is the same with or without it inside the domain', () => {
    const line = (r?: number): string | null | undefined =>
      dom(spark(r === undefined ? {} : { reference: r }))
        .querySelector('[data-slot="spark-line"]')
        ?.getAttribute('d')
    expect(line(30)).toBe(line())
  })
})

/** happy-dom lays nothing out: the plot is 206 x 48 px and the name 56 x 11 px. */
const SIZES = { clientWidth: 206, clientHeight: 48, offsetWidth: 56, offsetHeight: 11 } as const

/** The name's classes once mounted, in a fluid plot (no `width`) tall enough to name its rule. */
function nameClass(points: (number | null)[], compare?: number[]): string {
  const keys = Object.keys(SIZES) as (keyof typeof SIZES)[]
  const had = keys.map(
    (k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)] as const,
  )
  for (const k of keys)
    Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => SIZES[k] })
  try {
    const { container, unmount } = render(
      <Sparkline
        points={points}
        {...(compare !== undefined && { compare })}
        sentence="S"
        height={48}
        threshold={{ value: 40, label: 'SLO 40%', breach: 'below' }}
      />,
    )
    const name = container.querySelector('[data-slot="spark-threshold-label"]')
    const classes = name?.getAttribute('class') ?? ''
    unmount()
    return classes
  } finally {
    for (const [k, d] of had) {
      if (d === undefined) Reflect.deleteProperty(HTMLElement.prototype, k)
      else Object.defineProperty(HTMLElement.prototype, k, d)
    }
  }
}

describe('Sparkline threshold name', () => {
  test('a series along the top left moves the name to a clear spot, the end edge', () => {
    // Under the rule: the line drops through the start edge, and its end runs clear along the top.
    expect(nameClass([10, 50, 50, 50, 50])).toContain('end-0')
  })

  test('a series clear of the start keeps the name on the start edge', () => {
    expect(nameClass([50, 50, 50, 50, 50])).toContain('start-0')
  })

  test('the comparison line counts as a drawn line', () => {
    expect(nameClass([50, 50, 50, 50, 50], [10, 50, 50, 50, 50])).toContain('end-0')
  })

  test('a server render, with no layout to measure by, keeps the start edge', () => {
    const name = dom(
      <Sparkline
        points={[10, 50, 50, 50, 50]}
        sentence="S"
        height={48}
        threshold={{ value: 40, label: 'SLO 40%', breach: 'below' }}
      />,
    ).querySelector('[data-slot="spark-threshold-label"]')
    expect(name?.getAttribute('class')).toContain('start-0')
  })
})
