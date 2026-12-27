import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { dot } from '@tanstack/charts/dot'
import { lineY } from '@tanstack/charts/line'
import { nearestFocus } from '../core/compile'
import { useChartFocus } from '../focus'
import type { ChartFocus } from '../contract'
import { overlaps } from '../label-place'
import { CartesianChart } from './cartesian'
import { Scatter, scatterLabels } from './scatter'
import { settle } from '../../../tests/support/settle'

type Route = { id: string; calls: number; ms: number }
const ROUTES: readonly Route[] = [
  { id: 'search', calls: 10, ms: 900 },
  { id: 'login', calls: 10, ms: 100 },
  { id: 'export', calls: 1000, ms: 500 },
]

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function mount(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  el.dataset['motion'] = 'reduced'
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(node))
  await settle()
  return el
}

const dots = (el: HTMLElement) =>
  [...el.querySelectorAll('circle[data-ts-key*="points"]')].map((c) => ({
    x: Number(c.getAttribute('cx')),
    y: Number(c.getAttribute('cy')),
  }))

const point = (datum: Route, x: number, y: number) =>
  ({ datum: { datum }, x, y }) as unknown as Parameters<
    ReturnType<typeof nearestFocus>['resolve']
  >[0][number]

describe('nearest focus', () => {
  const [search, login] = ROUTES as [Route, Route, Route]
  const focus = nearestFocus(ROUTES)
  const points = [point(search, 50, 20), point(login, 50, 120)]

  test('two points sharing an x are told apart by y', () => {
    const at = (y: number): string | undefined => {
      const hit = focus.resolve(points, { x: 50, y, maxDistance: 24 })[0]
      return (hit?.datum as { datum?: Route } | undefined)?.datum?.id
    }
    expect(at(30)).toBe('search')
    expect(at(110)).toBe('login')
  })

  test('nothing is focused outside the capture radius', () => {
    expect(focus.resolve(points, { x: 50, y: 70, maxDistance: 24 })).toEqual([])
  })

  test('a zone or label point takes no focus', () => {
    const foreign = { datum: {}, x: 50, y: 70 } as unknown as (typeof points)[number]
    expect(focus.resolve([foreign], { x: 50, y: 70, maxDistance: 24 })).toEqual([])
  })
})

function chart(extra: { reverse?: boolean; focus?: ChartFocus<Route> } = {}): ReactElement {
  return (
    <Scatter
      label="Latency against calls"
      data={ROUTES}
      x={{
        value: (d) => d.calls,
        scale: 'log',
        ...(extra.reverse === true && { domain: [2000, 5] as const }),
      }}
      y={{ value: (d) => d.ms, title: 'ms' }}
      name={(d) => d.id}
      labelled={() => true}
      height={320}
      table
      {...(extra.focus && { focus: extra.focus })}
    />
  )
}

describe('Scatter', () => {
  test('a reversed log axis places the smallest x rightmost', async () => {
    const forward = dots(await mount(chart()))
    expect(forward).toHaveLength(3)
    expect(Math.max(...forward.map((d) => d.x))).toBe(forward[2]?.x as number)
    act(() => root?.unmount())
    const back = dots(await mount(chart({ reverse: true })))
    expect(Math.min(...back.map((d) => d.x))).toBe(back[2]?.x as number)
  })

  test('the table names each point beside its x and y', async () => {
    const el = await mount(chart())
    const first = el.querySelector('[data-basalt-chart-table] tbody tr')
    expect([...(first?.children ?? [])].map((c) => c.textContent)).toEqual(['search', '10', '900'])
  })

  test('arrow keys step the points in x order, following a linked focus', async () => {
    const shuffled = [ROUTES[2], ROUTES[0], ROUTES[1]] as Route[]
    let held: ChartFocus<Route> | undefined
    function Linked(): ReactElement {
      const focus = useChartFocus(shuffled, { announce: (d) => d.id })
      held = focus
      return (
        <Scatter
          label="Linked"
          data={shuffled}
          x={{ value: (d) => d.calls }}
          y={{ value: (d) => d.ms }}
          name={(d) => d.id}
          focus={focus}
          height={320}
        />
      )
    }
    const el = await mount(<Linked />)
    const target = el.querySelector<HTMLElement>('[role="group"][tabindex="0"]')
    const seen: (string | undefined)[] = []
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      })
      await settle()
      seen.push(held?.datum?.id)
    }
    // search and login share an x: each is reached once, then the larger x.
    expect(seen).toEqual(['search', 'login', 'export'])
  })
})

describe('Scatter marks', () => {
  test('lines and rings draw under the dots, on the plot scales, a reversed y too', async () => {
    let seen: { y: number; height: number } | undefined
    const el = await mount(
      <Scatter
        label="Marked"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms, domain: [1000, 0] }}
        name={(d) => d.id}
        marks={(plot) => {
          seen = { y: plot.y(900), height: plot.plotHeight }
          return [
            lineY(plot.data, { id: 'ladder', x: (d) => d.calls, y: (d) => d.ms }),
            dot(plot.data.slice(0, 1), {
              id: 'ring',
              x: (d) => d.calls,
              y: (d) => d.ms,
              r: 9,
              fill: 'none',
              stroke: 'currentColor',
            }),
          ]
        }}
        height={320}
      />,
    )
    const ring = el.querySelector('circle[data-ts-key^="ring"]')
    const points = [...el.querySelectorAll('circle[data-ts-key*="points"]')]
    expect(el.querySelector('[data-ts-key^="ladder"]')).not.toBeNull()
    expect(ring?.getAttribute('cy')).toBe(points[0]?.getAttribute('cy') as string)
    expect(
      ring!.compareDocumentPosition(points[0]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    // 900 of [1000, 0] sits near the bottom: `plot.y` follows the reversed axis.
    expect(seen!.y).toBeGreaterThan(seen!.height * 0.8)
  })
})

describe('Scatter point looks and legend marks', () => {
  test('a point dims, a point is a ring, and a mark toggles from the legend', async () => {
    const el = await mount(
      <Scatter
        label="Looks"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms }}
        name={(d) => d.id}
        opacity={(d) => (d.id === 'login' ? 0.3 : 1)}
        hollow={(d) => d.id === 'export'}
        marks={[
          {
            key: 'frontier',
            label: 'Frontier',
            swatch: 'dashed',
            draw: (plot, ink) => [
              lineY(plot.data, {
                id: 'frontier',
                x: (d) => d.calls,
                y: (d) => d.ms,
                stroke: ink,
              }),
            ],
          },
        ]}
        height={320}
      />,
    )
    const points = [...el.querySelectorAll('circle[data-ts-key*="points"]')]
    expect(
      points.map((c) => c.getAttribute('fill-opacity')).filter((o) => o === '0.3'),
    ).toHaveLength(1)
    expect(points.filter((c) => c.getAttribute('fill') === 'none')).toHaveLength(1)
    const line = (): Element | null => el.querySelector('[data-ts-key^="frontier"]')
    expect(line()).not.toBeNull()
    const entries = [...el.querySelectorAll<HTMLButtonElement>('button[data-legend-key]')]
    expect(entries.map((b) => b.textContent)).toEqual(['Frontier'])
    await act(async () => entries[0]?.click())
    await settle()
    expect(line()).toBeNull()
    expect(el.querySelectorAll('circle[data-ts-key*="points"]')).toHaveLength(3)
  })
})

describe('Scatter on reversed axes and gaps', () => {
  type Row = { id: string; x: number; y: number | null }

  test('the arrow keys pass a row with no y', async () => {
    const rows: Row[] = [
      { id: 'a', x: 1, y: 10 },
      { id: 'gap', x: 2, y: null },
      { id: 'c', x: 3, y: 30 },
    ]
    let held: ChartFocus<Row> | undefined
    function Linked(): ReactElement {
      const focus = useChartFocus(rows, { announce: (d) => d.id })
      held = focus
      return (
        <Scatter
          label="Gaps"
          data={rows}
          x={{ value: (d) => d.x }}
          y={{ value: (d) => d.y }}
          name={(d) => d.id}
          focus={focus}
          height={320}
        />
      )
    }
    const el = await mount(<Linked />)
    const target = el.querySelector<HTMLElement>('[role="group"][tabindex="0"]')
    const seen: (string | undefined)[] = []
    for (let i = 0; i < 2; i++) {
      await act(async () => {
        target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      })
      await settle()
      seen.push(held?.datum?.id)
    }
    expect(seen).toEqual(['a', 'c'])
  })

  test('a zone caption stays inside the plot on a reversed y', async () => {
    const el = await mount(
      <Scatter
        label="Reversed"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms, domain: [1000, 0] }}
        name={(d) => d.id}
        zones={[{ axis: 'x', from: 10, to: 600, fill: 'var(--basalt-selected)', label: 'Busy' }]}
        height={320}
      />,
    )
    const caption = [...el.querySelectorAll('text')].find((t) => t.textContent === 'Busy')
    const top = Number(caption?.getAttribute('y'))
    // Near the plot's top edge, not under its bottom.
    expect(top).toBeGreaterThan(0)
    expect(top).toBeLessThan(100)
  })

  test.each(['linear', 'log'] as const)(
    'labels sit by their own dots on a reversed %s y',
    async (scale) => {
      const el = await mount(
        <Scatter
          label="Reversed labels"
          data={ROUTES}
          x={{ value: (d) => d.calls }}
          y={{ value: (d) => d.ms, scale, domain: [1000, 50] }}
          name={(d) => d.id}
          labelled={() => true}
          height={320}
        />,
      )
      const dotY = dots(el).map((d) => d.y)
      // search (900 ms) is drawn below login (100 ms).
      expect(dotY[0]).toBeGreaterThan(dotY[1] as number)
      ROUTES.forEach((route, i) => {
        const label = [...el.querySelectorAll('text')].find((t) => t.textContent === route.id)
        expect(Math.abs(Number(label?.getAttribute('y')) - (dotY[i] as number))).toBeLessThan(30)
      })
    },
  )

  test('a value past a reversed y leaves at the bottom edge', async () => {
    const el = await mount(
      <Scatter
        label="Past"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms, domain: [600, 0] }}
        name={(d) => d.id}
        height={320}
      />,
    )
    const caret = [...el.querySelectorAll('text')].find((t) => /[▲▼]/.test(t.textContent ?? ''))
    // search (900 ms) is past 600, which is the bottom of this axis.
    expect(caret?.textContent).toBe('▼')
    expect(Number(caret?.getAttribute('y'))).toBeGreaterThan(160)
  })

  test('a y-bounded zone keeps its caption at its top on a reversed y', async () => {
    const el = await mount(
      <Scatter
        label="Bounded"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms, domain: [1000, 0] }}
        name={(d) => d.id}
        zones={[
          { axis: 'x', from: 10, to: 600, y: { from: 200, to: 900 }, fill: 'none', label: 'Busy' },
        ]}
        height={320}
      />,
    )
    const caption = [...el.querySelectorAll('text')].find((t) => t.textContent === 'Busy')
    // 200 ms is the zone's top edge here: a fifth of the way down.
    expect(Number(caption?.getAttribute('y'))).toBeLessThan(120)
  })

  test('a descending x domain stays refused on a chart that is no point chart', async () => {
    const warned: unknown[] = []
    const original = console.warn
    console.warn = (...args: unknown[]) => void warned.push(args[0])
    try {
      await mount(
        <CartesianChart
          label="Plain"
          data={ROUTES}
          x={{ value: (d) => d.calls, domain: [1000, 0] }}
          series={[{ mark: 'dot', key: 'n', label: 'N', y: (d) => d.ms }]}
          height={320}
        />,
      )
    } finally {
      console.warn = original
    }
    expect(String(warned[0])).toContain('needs finite min < max')
  })
})

describe('Scatter tooltip rows', () => {
  const read = (): string[] => {
    const tip = document.querySelector('.ts-chart-tooltip')
    return [
      tip?.querySelector('.ts-chart-tooltip__title')?.textContent ?? '',
      ...[...(tip?.querySelectorAll('.ts-chart-tooltip__row') ?? [])].map((r) =>
        [...r.children]
          .map((c) => c.textContent)
          .filter(Boolean)
          .join(' '),
      ),
    ]
  }
  const own = (
    <Scatter
      label="Latency against calls"
      data={ROUTES}
      x={{ value: (d) => d.calls, title: 'Calls' }}
      y={{ value: (d) => d.ms, title: 'ms' }}
      name={(d) => d.id}
      tooltip={{
        rows: (d) => [
          { label: 'Clicks', value: String(d.calls / 10) },
          { label: 'Position', value: d.calls < 100 ? '–' : String(d.ms) },
        ],
      }}
      height={320}
    />
  )

  test('the pointed point shows exactly its own rows under its name', async () => {
    const el = await mount(own)
    const at = dots(el)[2]!
    await act(async () => {
      el.querySelector('svg')?.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: at.x,
          clientY: at.y,
          pointerType: 'mouse',
        }),
      )
    })
    await settle({ until: () => read()[0] !== '' })
    await settle()
    expect(read()).toEqual(['export', 'Clicks 100', 'Position 500'])
  })

  test('an arrow-key-focused point shows the same rows', async () => {
    const el = await mount(own)
    const target = el.querySelector<SVGSVGElement>('svg[tabindex="0"]')
    await act(async () => target?.focus())
    await act(async () => {
      target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    await settle()
    await settle({ until: () => read()[0] !== '' })
    await settle()
    expect(read()).toEqual(['login', 'Clicks 1', 'Position –'])
  })
})

describe('scatterLabels', () => {
  const of = { name: (d: string) => d, labelled: () => true }
  const frame = { width: 300, height: 200 }

  test('two close labels never overlap each other or a dot', () => {
    const points = [
      { datum: 'first label', x: 100, y: 100, r: 5 },
      { datum: 'second label', x: 104, y: 103, r: 5 },
    ]
    const placed = scatterLabels(points, of, frame)
    expect(placed).toHaveLength(2)
    expect(overlaps(placed[0]!, placed[1]!)).toBe(false)
    for (const label of placed)
      for (const p of points)
        expect(overlaps(label, { left: p.x - p.r, top: p.y - p.r, width: 10, height: 10 })).toBe(
          false,
        )
  })

  test('a label with no room is left out', () => {
    const points = [{ datum: 'much too long a name', x: 20, y: 6, r: 5 }]
    expect(scatterLabels(points, of, { width: 40, height: 12 })).toEqual([])
  })

  test('required labels in a crowd on a phone are all placed inside the plot', () => {
    const small = { width: 280, height: 200 }
    // Four wide required labels on a tight cluster by the right edge, optional points around it.
    const points = Array.from({ length: 14 }, (_, i) => ({
      datum: `model number ${i} high · 12 routes`,
      x: i < 4 ? 250 + (i % 2) * 12 : 40 + i * 16,
      y: i < 4 ? 20 + i * 9 : 30 + ((i * 37) % 150),
      r: i < 4 ? 9 : 4,
    }))
    const required = (d: string): boolean => points.findIndex((p) => p.datum === d) < 4
    expect(scatterLabels(points, of, small).filter((l) => required(l.datum)).length).toBeLessThan(4)
    const placed = scatterLabels(points, { ...of, required }, small)
    const must = placed.filter((l) => required(l.datum))
    expect(must).toHaveLength(4)
    for (const label of must) {
      expect(label.left).toBeGreaterThanOrEqual(0)
      expect(label.top).toBeGreaterThanOrEqual(0)
      expect(label.left + label.width).toBeLessThanOrEqual(small.width)
      expect(label.top + label.height).toBeLessThanOrEqual(small.height)
      for (const other of placed) if (other !== label) expect(overlaps(label, other)).toBe(false)
    }
  })
})

describe('Scatter labels of their own', () => {
  test('a label says its own text in its tone while the tooltip title stays the name', async () => {
    const el = await mount(
      <Scatter
        label="Own labels"
        data={ROUTES}
        x={{ value: (d) => d.calls }}
        y={{ value: (d) => d.ms }}
        name={(d) => d.id}
        required={(d) => d.id !== 'login'}
        labelled={() => true}
        labelText={(d) => `${d.id} · ${d.calls}`}
        labelTone={(d) => (d.id === 'export' ? 'strong' : undefined)}
        height={320}
      />,
    )
    const text = (s: string) => [...el.querySelectorAll('text')].find((t) => t.textContent === s)
    expect(text('export · 1000')?.getAttribute('font-weight')).toBe('600')
    expect(text('search · 10')?.getAttribute('font-weight')).toBeNull()
    expect(text('login · 10')).toBeDefined()
    expect(text('export')).toBeUndefined()
    const at = dots(el)[2]!
    await act(async () => {
      el.querySelector('svg')?.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: at.x,
          clientY: at.y,
          pointerType: 'mouse',
        }),
      )
    })
    const title = (): string =>
      document.querySelector('.ts-chart-tooltip__title')?.textContent ?? ''
    await settle({ until: () => title() !== '' })
    expect(title()).toBe('export')
  })
})

describe('Scatter x readout', () => {
  type Dot = { id: string; pos: number; ms: number }
  const DOTS: readonly Dot[] = [{ id: 'a', pos: 44.9, ms: 5 }]

  function Position({ readout }: { readout?: boolean }): ReactElement {
    const focus = useChartFocus(DOTS, { announce: (d) => d.id })
    return (
      <Scatter
        label="Position"
        data={DOTS}
        x={{ value: (d) => d.pos, domain: [0, 100], ...(readout !== undefined && { readout }) }}
        y={{ value: (d) => d.ms }}
        name={(d) => d.id}
        tooltip={{ rows: () => [{ label: 'Position', value: '–' }] }}
        focus={focus}
        height={320}
      />
    )
  }

  const focused = async (readout?: boolean): Promise<HTMLElement> => {
    const el = await mount(<Position {...(readout !== undefined && { readout })} />)
    const target = el.querySelector<HTMLElement>('[role="group"][tabindex="0"]')
    await act(async () => {
      target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    await settle()
    return el
  }
  const chip = (el: HTMLElement, axis: 'x' | 'y') =>
    el.querySelector(`.ts-chart__crosshair-label--${axis}`)?.textContent ?? undefined

  test('the axis names the focused x by default', async () => {
    expect(chip(await focused(), 'x')).toBe('44.9')
  })

  test('readout: false draws no x chip and keeps the y chip and the ticks', async () => {
    const el = await focused(false)
    expect(chip(el, 'x')).toBeUndefined()
    expect(chip(el, 'y')).toBe('5')
    expect([...el.querySelectorAll('svg text')].map((n) => n.textContent)).toContain('100')
  })
})

describe('Scatter server render', () => {
  test('dots that share an x and repeat a y log no unique-key warning', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, y: i % 7 }))
    const warnings: string[] = []
    const warn = console.warn
    console.warn = (...args: unknown[]) => {
      warnings.push(args.map(String).join(' '))
    }
    try {
      renderToString(
        <Scatter
          label="Repeated y at one x"
          data={rows}
          x={{ value: () => 100, title: 'x' }}
          y={{ value: (d) => d.y, title: 'y' }}
          name={(d) => d.id}
          labelled={() => true}
          required={() => true}
        />,
      )
    } finally {
      console.warn = warn
    }
    expect(warnings.filter((w) => w.includes('unique key'))).toEqual([])
  })
})
