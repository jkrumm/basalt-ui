/**
 * The `bar-list-parts` fixture: stacked rows whose parts carry a sentence, one short and one that
 * wraps. Entry of `bar-list-parts.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import { BarList } from '../../../src/cards/bar-list'
import type { BarListItem } from '../../../src/cards/bar-list'

const SERIES = [
  { key: 'a', label: 'Done', color: { light: 'var(--basalt-info)', dark: 'var(--basalt-info)' } },
  {
    key: 'b',
    label: 'Waiting',
    color: { light: 'var(--basalt-warn)', dark: 'var(--basalt-warn)' },
  },
]

const ITEMS: readonly BarListItem[] = [
  {
    label: 'Imports',
    value: 90,
    parts: { a: 60, b: 30 },
    partDetails: {
      a: 'All finished before noon.',
      b: 'Thirty files wait for a reviewer, the oldest since Monday, and none can be published until then.',
    },
  },
  { label: 'Exports', value: 40, parts: { a: 40 } },
]

function Fixture() {
  return (
    <main className="max-w-md p-4">
      <BarList title="Jobs" series={SERIES} items={ITEMS} />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
