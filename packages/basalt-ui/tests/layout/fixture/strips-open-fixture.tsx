/**
 * The `strips-open` fixture: `Strips` with a select and actions, in a card that has a menu of its
 * own. Entry of `strips-open.layout.test.ts`, which bundles it in memory.
 */
import { useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Strips } from '../../../src/charts/parts/strips'

type Value = { row: string; v: number }
const DATA: readonly Value[] = [
  { row: 'a', v: 10 },
  { row: 'a', v: 50 },
  { row: 'a', v: 90 },
]

function App(): ReactElement {
  const [said, setSaid] = useState<string[]>([])
  const say = (line: string): void => setSaid((was) => [...was, line])
  return (
    <div style={{ width: 360 }}>
      <output data-testid="said" style={{ display: 'block', height: 24 }}>
        {said.join(' ')}
      </output>
      <ChartCard
        title="Times"
        menu={[
          { id: 'card', label: 'Card act', run: () => say('card') },
          { id: 'other', label: 'Other act', run: () => say('other') },
        ]}
        chart={() => (
          <Strips<Value>
            label="Times"
            data={DATA}
            getRow={(d) => d.row}
            getValue={(d) => d.v}
            selection={{ selected: null, onSelect: (d) => say(`select:${d?.v ?? 'none'}`) }}
            actions={[{ id: 'open', label: 'Open change', run: (d) => say(`open:${d.v}`) }]}
          />
        )}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
