/**
 * The `charts-range` fixture: one line chart with `compare` and a zoom handle whose writes the page
 * prints. Entry of `charts-range.browser.test.ts`.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Lines } from '../../../src/charts/parts/lines'
import type { RangeValue } from '../../../src/router/controls/codec'

const blue = { light: '#0b6bcb', dark: '#5aa9f0' }

type Row = { day: Date; a: number }
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 8, i + 1)),
  a: 100 + i * 2,
}))

function Fixture() {
  const [value, setValue] = useState<RangeValue<'all' | 'custom'>>({ preset: 'all' })
  const [later, setLater] = useState(false)
  const data = later ? rows.map((r) => ({ ...r, day: new Date(+r.day + 90 * 86_400_000) })) : rows
  return (
    <section
      className="mx-auto flex max-w-3xl min-w-0 flex-col gap-2 p-4 text-foreground"
      data-testid="cr-chart"
    >
      <Lines
        label="Requests per day"
        data={data}
        x={{ value: (d: Row) => d.day }}
        series={[{ mark: 'line', key: 'a', label: 'Requests', color: blue, y: (d: Row) => d.a }]}
        compare={{ zoom: { useValue: () => [value, setValue] } }}
      />
      <button type="button" data-testid="cr-swap" onClick={() => setLater(true)}>
        Later rows
      </button>
      <output data-testid="cr-window">{JSON.stringify(value)}</output>
    </section>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
