/**
 * The `charts-area-fill` fixture: the `area-fill` recipe's series over twelve months, its rule in
 * `charts-area-fill.css`. Entry of `charts-area-fill.browser.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import { patternedArea } from '../../../../../apps/playground/src/recipes/area-fill'
import { CartesianChart } from '../../../src/charts'

const months = Array.from({ length: 12 }, (_, i) => ({
  at: new Date(Date.UTC(2026, i, 1)),
  leads: 400 + ((i * 53) % 90),
}))
const color = { light: '#0b6bcb', dark: '#5aa9f0' }

function Fixture() {
  return (
    <main className="flex min-w-0 flex-col gap-6 p-4 text-foreground">
      <section data-testid="area" className="flex min-w-0 flex-col">
        <CartesianChart
          height={280}
          label="Leads per month"
          data={months}
          x={{ value: (m) => m.at }}
          series={[patternedArea(color)]}
        />
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Fixture />)
