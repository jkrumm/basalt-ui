/**
 * The `charts-pinned-tooltip` fixture: a shell-like scroller (`pt-main`, a fixed height, `overflow: auto`,
 * `overscroll-behavior: contain`, with the document itself not scrolling) holding one line chart between two
 * spacers. A click on the chart pins its tooltip, a fixed top-layer element whose wheel turn the browser
 * sends to the viewport, not to `pt-main` (Issue 7322). Entry of `charts-pinned-tooltip.browser.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import { Lines } from '../../../src/charts/parts/lines'

const blue = { light: '#0b6bcb', dark: '#5aa9f0' }

type Row = { day: Date; a: number }
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({
  day: new Date(Date.UTC(2026, 8, i + 1)),
  a: 40 + Math.round(Math.sin(i / 3) * 20) + i,
}))

function Fixture() {
  return (
    <div
      data-testid="pt-main"
      className="h-screen overflow-auto overscroll-contain text-foreground"
    >
      <div className="h-[600px]" />
      <section className="mx-auto flex max-w-3xl min-w-0 flex-col gap-2 p-4" data-testid="pt-chart">
        <h2 className="text-sm">Requests</h2>
        <Lines
          label="Requests per day"
          data={rows}
          x={{ value: (d: Row) => d.day }}
          series={[{ mark: 'line', key: 'a', label: 'Requests', color: blue, y: (d: Row) => d.a }]}
        />
      </section>
      <div className="h-[1200px]" />
    </div>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.documentElement.style.overflow = 'hidden'
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
