/**
 * The `charts-canvas` fixture: the same CartesianChart (one dot series of 300 points, brand-colored) twice,
 * once on the SVG path and once on the canvas path, each beside a DataTable of the same rows and joined to
 * the chart through its own `useChartFocus`. Each section prints the focused row id in `readout`.
 * `window.basaltFixture` exposes the shipped scheme and appearance setters for the test.
 * Entry of `charts-canvas.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { useChartFocus } from '../../../src/charts/focus'
import { CartesianChart } from '../../../src/charts/parts/cartesian'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'
import { setAppearance, resetAppearance } from '../../../src/core/appearance'
import { setScheme } from '../../../src/core/scheme'

type Point = { id: string; i: number; v: number }
const POINTS: readonly Point[] = Array.from({ length: 300 }, (_, i) => ({
  id: `p${String(i).padStart(3, '0')}`,
  i,
  v: 50 + Math.round(Math.sin(i / 9) * 30) + ((i * 37) % 17),
}))
const BRAND = { light: 'var(--basalt-brand)', dark: 'var(--basalt-brand)' }
const c = col<Point>()

function Section({ id, renderer }: { id: string; renderer: 'svg' | 'canvas' }): ReactElement {
  const focus = useChartFocus(POINTS, { announce: (p) => `${p.id}: ${p.v}` })
  const table = useDataTable<Point>({
    id: `charts-canvas-${id}`,
    label: 'Points',
    columns: [c.text('id', { header: 'Id' }), c.number('v', { header: 'Value' })],
    data: POINTS,
    getRowId: (p) => p.id,
    mode: { kind: 'client' },
    onRowActivate: () => undefined,
  })
  return (
    <section data-testid={`path-${id}`} className="flex flex-col gap-2">
      <h2 className="text-sm">{id}</h2>
      <div className="flex items-start gap-4">
        <div className="w-[800px] shrink-0">
          <CartesianChart
            label="Values per point"
            data={POINTS}
            x={{ value: (p: Point) => p.i }}
            series={[{ mark: 'dot', key: 'v', label: 'Value', color: BRAND, y: (p: Point) => p.v }]}
            height={320}
            renderer={renderer}
            focus={focus}
          />
        </div>
        <div className="w-80 min-w-0">
          <DataTable table={table} focus={focus} />
        </div>
      </div>
      <p data-testid="readout">{focus.datum?.id ?? 'none'}</p>
    </section>
  )
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <Section id="svg" renderer="svg" />
      <Section id="canvas" renderer="canvas" />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
;(window as unknown as { basaltFixture: unknown }).basaltFixture = {
  scheme: (value: 'light' | 'dark') => setScheme(value),
  accent: (accent: string) => setAppearance({ accent: accent as 'violet' }),
  reset: () => {
    setScheme('light')
    resetAppearance()
  },
}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
