/**
 * One locale context, read end to end: what `BasaltProvider locale` says, the stat card, the chart
 * tooltip, the number field, the range filter and a sorted text column do. German and Chinese,
 * because they disagree with English on the decimal mark, the date and the order of text.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import type { ReactElement } from 'react'
import { StatCard } from '../cards/stat-card'
import { Lines } from '../charts/parts/lines'
import { installLayoutDoubles, restoreLayoutDoubles } from '../page/page.test-support'
import { createState, useMemoryHandle } from '../table/core/state'
import { tableCodec } from '../table/core/codec'
import { matchesFilter } from '../table/core/filters'
import { col, specOf } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { NumberRangeEditor } from '../table/parts/range-editor'
import type { FilterModel } from '../table/contract'
import { useDataTable } from '../table/use-data-table'
import { NumberField } from '../ui/number-field'
import { parseNumber } from './parse-number'
import { BasaltProvider } from './provider'

beforeEach(installLayoutDoubles)
afterEach(() => {
  cleanup()
  restoreLayoutDoubles()
  document.body.innerHTML = ''
})

type Point = { t: Date; v: number }
const POINTS: Point[] = [
  { t: new Date(Date.UTC(2026, 8, 1)), v: 2 },
  { t: new Date(Date.UTC(2026, 8, 2)), v: 2.25 },
]

async function tooltipText(el: HTMLElement): Promise<string> {
  const svg = el.querySelector('svg[role], [data-basalt-chart] svg')
  if (!svg) throw new Error('chart did not mount')
  act(() => {
    svg.dispatchEvent(
      new PointerEvent('pointermove', { clientX: 10_000, clientY: 100, bubbles: true }),
    )
  })
  const text = (): string => document.querySelector('.ts-chart-tooltip')?.textContent ?? ''
  await settle({ until: () => expect(text()).not.toBe('') })
  return text()
}

/** What the range editor writes when `typed` is committed in its min field under `locale`. */
function typedRange(locale: string, typed: string): readonly string[] {
  const spec = specOf(col<{ amount: number }>().number('amount', { header: 'Amount' }))
  let filters: readonly FilterModel[] = []
  const model = {
    state: {
      request: { filters },
      setRequest: (patch: { filters: FilterModel[] }) => {
        filters = patch.filters
      },
    },
  }
  const view = render(
    <BasaltProvider locale={locale}>
      <NumberRangeEditor model={model as never} spec={{ ...spec, filter: 'range' } as never} />
    </BasaltProvider>,
  )
  const min = view.getByRole('textbox', { name: 'Min' })
  act(() => min.focus())
  fireEvent.change(min, { target: { value: typed } })
  act(() => min.blur())
  view.unmount()
  return filters[0]?.values ?? []
}

type Named = { id: string; name: string }

function Names({ names }: { names: readonly string[] }): ReactElement {
  const c = col<Named>()
  const handle = useMemoryHandle()
  const table = useDataTable<Named>({
    id: 'locale-names',
    label: 'Names',
    columns: [c.text('name', { header: 'Name' })],
    data: names.map((name) => ({ id: name, name })),
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    state: handle,
  })
  return <DataTable table={table} />
}

const firstColumn = (): (string | null)[] =>
  [...document.querySelectorAll('tbody tr')].map(
    (row) => row.querySelector('td')?.textContent ?? null,
  )

function sortAscending(): void {
  fireEvent.click(screen.getByRole('button', { name: /^Name(, |$)/ }))
  const radio = screen.getByRole('menuitemradio', { name: 'Sort ascending' })
  fireEvent.click(radio)
  fireEvent.keyDown(radio, { key: 'Escape' })
}

const CASES = [
  {
    locale: 'de',
    figure: '12.345,6',
    change: '+12,5\u00a0%',
    reading: '2,25',
    day: '2. Sept. 2026',
    // `1,5` is one and a half.
    parsed: '1.5',
    names: ['Zebra', 'Äpfel', 'Apfel'],
    sorted: ['Apfel', 'Äpfel', 'Zebra'],
  },
  {
    locale: 'zh',
    figure: '12,345.6',
    change: '+12.5%',
    reading: '2.25',
    day: '2026年9月2日',
    // The comma groups in Chinese: `1,5` is no decimal there.
    parsed: '15',
    // Pinyin order (li, wang, zhang); code points would put 张 first.
    names: ['王', '张', '李'],
    sorted: ['李', '王', '张'],
  },
] as const

describe.each([...CASES])('under $locale', (c) => {
  test("a stat card prints the locale's decimal mark and grouping", () => {
    render(
      <BasaltProvider locale={c.locale}>
        <StatCard title="Total" value={12345.6} />
      </BasaltProvider>,
    )
    expect(document.body.textContent).toContain(c.figure)
  })

  test('a chart tooltip prints the day, the value and the change in the locale', async () => {
    const view = render(
      <BasaltProvider locale={c.locale}>
        <Lines
          label="Load"
          data={POINTS}
          x={{ value: (d) => d.t }}
          series={[
            {
              mark: 'line',
              key: 'v',
              label: 'V',
              color: { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' },
              y: (d) => d.v,
            },
          ]}
          tooltip={{ change: 'previous' }}
        />
      </BasaltProvider>,
    )
    const text = await tooltipText(view.container)
    for (const part of [c.day, c.reading, c.change]) expect(text).toContain(part)
  })

  test("a number field shows the locale's marks", () => {
    render(
      <BasaltProvider locale={c.locale}>
        <NumberField aria-label="Amount" defaultValue={12345.6} />
      </BasaltProvider>,
    )
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Amount' }).value).toBe(c.figure)
  })

  test("the range filter parses '1,5' as the locale writes it", () => {
    const values = typedRange(c.locale, '1,5')
    expect(values).toEqual([c.parsed, ''])
    const bound = Number(c.parsed)
    expect(matchesFilter('range', bound - 0.1, values)).toBe(false)
    expect(matchesFilter('range', bound, values)).toBe(true)
  })

  test("a sorted text column follows the locale's order", () => {
    render(
      <BasaltProvider locale={c.locale}>
        <Names names={c.names} />
      </BasaltProvider>,
    )
    sortAscending()
    expect(firstColumn()).toEqual([...c.sorted])
  })
})

describe('the URL of a filtered table', () => {
  const c = col<{ amount: number }>()
  const codec = tableCodec(c.codec([c.number('amount', { header: 'Amount' })]))
  const urlOf = (values: readonly string[]): string => {
    const state = createState()
    const filters: FilterModel[] = [{ id: 'amount', op: 'range', values: [...values] }]
    const value = { ...state, request: { ...state.request, filters } }
    return JSON.stringify(codec.encode('table', value as never))
  }

  test("is identical under en and de: ISO days and plain numbers, never the locale's writing", () => {
    // One amount, typed as each locale writes it.
    const en = urlOf(typedRange('en', '1,234.5'))
    expect(urlOf(typedRange('de', '1.234,5'))).toBe(en)
    expect(en).toContain('1234.5')
    expect(en).not.toContain('1,234')
  })
})

describe('a typed number takes the group sizes of its locale', () => {
  test('en-IN groups in twos before the last three', () => {
    expect(parseNumber('12,34,567', 'en-IN')).toBe(1234567)
    expect(parseNumber('1,234', 'en-IN')).toBe(1234)
    expect(parseNumber('1,234,567', 'en-IN')).toBeNull()
  })

  test('a formatted negative with a direction mark reads back', () => {
    for (const locale of ['he', 'ar', 'fa']) {
      const draft = new Intl.NumberFormat(locale, {
        numberingSystem: 'latn',
        useGrouping: false,
      }).format(-12.5)
      expect(parseNumber(draft, locale)).toBe(-12.5)
    }
  })

  test('a misplaced group mark is refused, never read', () => {
    expect(parseNumber('1.234.567,5', 'de')).toBe(1234567.5)
    expect(parseNumber('1.5', 'de')).toBeNull()
    expect(parseNumber('12,34', 'en')).toBeNull()
  })
})
