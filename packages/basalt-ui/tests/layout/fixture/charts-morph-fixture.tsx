/**
 * The `charts-morph` fixture (Issue 11611): a line and a bar chart with `morph`, the same two without
 * it and in a subtree the app stilled. Entry of `charts-morph.browser.test.ts`.
 *
 * Probes: `morph-on`, `morph-off`, `morph-still` (the pairs), `morph-next` (changes the data),
 * `morph-narrow` (narrows every chart).
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Bars } from '../../../src/charts/parts/bars'
import { Lines } from '../../../src/charts/parts/lines'

type Row = { day: string; count: number }

const BEFORE = [12, 40, 22, 65, 31, 54, 18]
const AFTER = [58, 14, 70, 20, 62, 9, 47]
const rowsOf = (values: number[]): Row[] =>
  values.map((count, i) => ({ day: `2026-01-0${i + 1}`, count }))

const color = { light: 'var(--basalt-ink)', dark: 'var(--basalt-ink)' }

function Pair({ id, data, morph }: { id: string; data: Row[]; morph?: boolean }) {
  const shared = {
    data,
    x: { value: (d: Row) => d.day },
    height: 200,
    ...(morph && { morph }),
  }
  const series = { key: 'count', label: 'Count', color, y: (d: Row) => d.count }
  return (
    <div data-testid={id}>
      <Lines {...shared} label={`${id} lines`} series={[{ ...series, mark: 'line' }]} />
      <Bars {...shared} label={`${id} bars`} series={[{ ...series, mark: 'bar' }]} />
    </div>
  )
}

function Story() {
  const [next, setNext] = useState(false)
  const [narrow, setNarrow] = useState(false)
  const data = rowsOf(next ? AFTER : BEFORE)
  return (
    <div style={{ width: narrow ? 420 : 640 }}>
      <button type="button" data-testid="morph-next" onClick={() => setNext((v) => !v)}>
        Next
      </button>
      <button type="button" data-testid="morph-narrow" onClick={() => setNarrow((v) => !v)}>
        Narrow
      </button>
      <Pair id="morph-on" data={data} morph />
      <Pair id="morph-off" data={data} />
      <div data-motion="reduced">
        <Pair id="morph-still" data={data} morph />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Story />)
