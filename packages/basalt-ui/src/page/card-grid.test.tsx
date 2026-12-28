import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { StatCard } from '../cards/stat-card'
import { Card } from '../ui/card'
import { CardGrid, cardGridVariants } from './card-grid'

afterEach(cleanup)

describe('CardGrid', () => {
  test('renders its children in a slot', () => {
    const { container } = render(
      <CardGrid>
        <i>a</i>
        <i>b</i>
      </CardGrid>,
    )
    const grid = container.querySelector('[data-slot="card-grid"]')
    expect(grid?.children).toHaveLength(2)
  })

  test.each([
    ['narrow', '--container-narrow'],
    ['regular', '--container-regular'],
    ['wide', '--container-wide'],
  ] as const)('min %s sizes its tracks from the %s tier', (min, token) => {
    const classes = cardGridVariants({ min })
    expect(classes).toContain(`[--basalt-card-grid-min:var(${token})]`)
    expect(classes).toContain('min(100%,var(--basalt-card-grid-min))')
  })

  test('each count from 3 to 8 allows only the column counts that leave no lone card', () => {
    const rules = cardGridVariants({ min: 'narrow' })
      .split(' ')
      .filter((name) => name.startsWith('has-'))
    const allowed = rules.map((rule) => [
      Number(/nth-child\((\d)_of_/.exec(rule)?.[1]),
      [...rule.matchAll(/\)\/(\d)_-_1px/g)].map((m) => Number(m[1])),
    ])
    expect(allowed).toEqual(
      [3, 4, 5, 6, 7, 8].map((n) => [
        n,
        Array.from({ length: n - 1 }, (_, i) => i + 2).filter((k) => n % k !== 1),
      ]),
    )
    // A smaller step leaves a window under a threshold where the track fits one column fewer.
    expect(new Set([...rules.join(' ').matchAll(/\*(\d+)\)/g)].map((m) => m[1]))).toEqual(
      new Set(['999999']),
    )
    expect(cardGridVariants({ min: 'tile' })).not.toContain('has-')
  })

  test('min tile is three fifths of the narrow tier and keeps empty tracks', () => {
    const classes = cardGridVariants({ min: 'tile' })
    expect(classes).toContain('minmax(min(100%,calc(var(--container-narrow)*0.6)),1fr)')
    expect(classes).toContain('repeat(auto-fill,')
  })

  test('min list is four thirds of the narrow tier and keeps its tracks for any card count', () => {
    const classes = cardGridVariants({ min: 'list' })
    expect(classes).toContain('minmax(min(100%,calc(var(--container-narrow)*4/3)),1fr)')
    expect(classes).toContain('repeat(auto-fill,')
    expect(classes).not.toContain('has-')
  })

  test('the default min is narrow', () => {
    const html = renderToString(<CardGrid />)
    expect(html).toContain('var(--container-narrow)')
  })

  test('a track never exceeds its container: min(100%, tier) is in every variant', () => {
    for (const min of ['narrow', 'regular', 'wide'] as const)
      expect(cardGridVariants({ min })).toContain('min(100%,var(--basalt-card-grid-min))')
  })

  test('the container tiers auto-fit: empty tracks collapse, no column count is written anywhere', () => {
    for (const min of ['narrow', 'regular', 'wide'] as const)
      expect(cardGridVariants({ min })).toContain('repeat(auto-fit,')
  })
})

describe('CardGrid split', () => {
  test.each([
    ['2:1', ['@wide:grid-cols-3', '@wide:[&>:nth-child(1_of_:not([popover]))]:col-span-2']],
    [
      '3:2',
      [
        '@wide:grid-cols-5',
        '@wide:[&>:nth-child(1_of_:not([popover]))]:col-span-3',
        '@wide:[&>:nth-last-child(1_of_:not([popover]))]:col-span-2',
      ],
    ],
  ] as const)('%s is one column, then the ratio from wide in its own container', (split, ratio) => {
    const { container } = render(
      <CardGrid split={split}>
        <i>lead</i>
        <i>side</i>
      </CardGrid>,
    )
    const grid = container.querySelector('[data-slot="card-grid"]')
    expect(grid?.parentElement?.className).toContain('@container')
    expect(grid?.className.split(' ')).toEqual(
      expect.arrayContaining(['grid-cols-1', '[&>*:not([popover])]:min-w-0', ...ratio]),
    )
    expect(grid?.className).not.toContain('has-')
  })

  test('a split of stat cards never becomes a scroll row', () => {
    render(
      <CardGrid split="2:1">
        <StatCard title="a" value={1} />
        <StatCard title="b" value={2} />
      </CardGrid>,
    )
    expect(document.querySelector('[data-slot="scroll-area"]')).toBeNull()
  })
})

describe('a Card in a cell', () => {
  test.each(['h-20', 'min-h-40', 'max-h-80', 'size-24', '@regular:h-40'])(
    'keeps its own %s: no fill class beside it',
    (height) => {
      expect(renderToString(<Card className={height} />)).not.toContain('nth-last-child(1_of_')
    },
  )

  test('keeps its content height with fill={false}, and the prop stays off the element', () => {
    const html = renderToString(<Card fill={false} />)
    expect(html).not.toContain('nth-last-child(1_of_')
    expect(html).not.toContain('fill=')
  })

  test('fills its parent otherwise, never shorter than its content', () => {
    const html = renderToString(<Card className="col-span-2" />)
    expect(html).toContain(
      '[:where(&amp;:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:h-full',
    )
    expect(html).toContain(
      '[:where(&amp;:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:min-h-fit',
    )
  })
})

describe('CardGrid stat row', () => {
  const stats = (n: number) =>
    Array.from({ length: n }, (_, i) => <StatCard key={i} title={`S${i}`} value={i} />)
  const scroller = (): Element | null => document.querySelector('[data-slot="scroll-area"]')

  test('a grid of only stat cards sits in the scroll primitive and snaps its cards', () => {
    render(<CardGrid>{stats(4)}</CardGrid>)
    expect(scroller()).not.toBeNull()
    expect(scroller()?.className).toContain('@max-regular:snap-mandatory')
    const grid = document.querySelector('[data-slot="card-grid"]')
    expect(grid?.className).toContain('@max-regular:[&>*:not([popover])]:snap-start')
    expect(grid?.getAttribute('data-narrow')).toBe('scroll')
  })

  test('mixed children and `narrow="stack"` keep the plain grid', () => {
    const { unmount } = render(
      <CardGrid>
        {stats(2)}
        <i>chart</i>
      </CardGrid>,
    )
    expect(scroller()).toBeNull()
    unmount()
    render(<CardGrid narrow="stack">{stats(2)}</CardGrid>)
    expect(scroller()).toBeNull()
  })

  test('`narrow="scroll"` scrolls any cards', () => {
    render(
      <CardGrid narrow="scroll">
        <i>a</i>
      </CardGrid>,
    )
    expect(scroller()).not.toBeNull()
  })
})
