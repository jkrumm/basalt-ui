/**
 * The `charts-band-edge` fixture: `Bars` over 52, 30 and 12 weeks with a category x (`Dec 15`). Entry of
 * `charts-band-edge.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import { Bars } from '../../../src/charts/parts/bars'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const weeks = Array.from({ length: 52 }, (_, i) => {
  const d = new Date(Date.UTC(2025, 11, 15 + i * 7))
  return {
    dayLabel: MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate(),
    rounds: 100 + ((i * 37) % 450),
  }
})
const color = { light: '#0b6bcb', dark: '#5aa9f0' }

function Fixture() {
  return (
    <main className="flex min-w-0 flex-col gap-6 p-4 text-foreground">
      {[52, 12, 30].map((n) => (
        <section key={n} className="flex min-w-0 flex-col" data-testid={'w' + n}>
          <Bars
            height={280}
            label="Rounds per week"
            data={weeks.slice(0, n)}
            x={{ value: (d) => d.dayLabel }}
            series={[{ mark: 'bar', key: 'rounds', label: 'Rounds', color, y: (d) => d.rounds }]}
          />
        </section>
      ))}
    </main>
  )
}
const w = window as unknown as { basaltMountFixture: () => void }
w.basaltMountFixture = () => {}
createRoot(document.getElementById('root')!).render(<Fixture />)
