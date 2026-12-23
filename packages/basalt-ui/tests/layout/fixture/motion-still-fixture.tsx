/**
 * The `motion-still` fixture: a Button (with its spinner), a Menu, a Bars chart and a bar chart that
 * times its own arrival, inside `[data-testid="ms-root"]`. `ms-change` turns the button to loading,
 * gives both charts one more bar and adds a row that enters. The test sets `data-motion` before load.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Bars } from '../../../src/charts/parts/bars'
import { Button } from '../../../src/ui/button'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../../../src/ui/menu'

const COLOR = { light: 'var(--basalt-chart-1)', dark: 'var(--basalt-chart-1)' }
const WEEKS = ['W1', 'W2', 'W3', 'W4', 'W5'].map((week, i) => ({ week, rounds: 4 + i }))

function Fixture() {
  const [changed, setChanged] = useState(false)
  const data = WEEKS.slice(0, changed ? 5 : 4)
  const series = {
    mark: 'bar' as const,
    key: 'rounds',
    label: 'Rounds',
    color: COLOR,
    y: (d: (typeof WEEKS)[number]) => d.rounds,
  }
  return (
    <main data-testid="ms-root" className="flex flex-col gap-4 p-4 text-foreground">
      <Button data-testid="ms-change" onClick={() => setChanged(true)}>
        Change
      </Button>
      <Button loading={changed}>Save</Button>
      <Menu>
        <MenuTrigger render={<Button />} data-testid="ms-menu">
          Open
        </MenuTrigger>
        <MenuContent>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>
      {changed && <p className="animate-enter-item">Changed</p>}
      <section data-testid="ms-bars">
        <Bars
          label="Rounds per week"
          height={160}
          data={data}
          x={{ value: (d) => d.week }}
          series={[series]}
        />
      </section>
      <section data-testid="ms-enters">
        <Bars
          label="Rounds arriving"
          height={160}
          data={data}
          x={{ value: (d) => d.week }}
          series={[{ ...series, enterDelay: () => 2000 }]}
        />
      </section>
      <section data-testid="ms-units">
        <Bars
          label="Rounds by block"
          height={160}
          data={data}
          x={{ value: (d) => d.week }}
          series={[{ ...series, unit: 1, enterDelay: (_, block) => (block === 0 ? 0 : 60_000) }]}
        />
      </section>
    </main>
  )
}

const w = window as unknown as { basaltMountFixture: () => void }
w.basaltMountFixture = () => {}
createRoot(document.getElementById('root')!).render(<Fixture />)
