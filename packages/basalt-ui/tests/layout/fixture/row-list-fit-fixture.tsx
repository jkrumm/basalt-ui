/**
 * The `row-list-fit` fixture: a card `RowList` with `bodyRows="fit"` in a 320 px box, its rows longer
 * than the box. Entry of `row-list-fit.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import { RowList } from '../../../src/cards/row-list'
import type { RowListItem } from '../../../src/cards/row-list'

const LONG =
  'Unlock the mini console and stay connected until every waiting job has run through to its end'

const ITEMS: readonly RowListItem[] = [
  { label: LONG, meta: 'building', detail: LONG, value: '12 min' },
  { label: `https://example.com/${'unbroken'.repeat(12)}`, detail: LONG, href: '#x' },
  ...Array.from({ length: 6 }, (_, i) => ({ label: `Row ${i}`, detail: LONG })),
]

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
const WAITING: readonly RowListItem[] = [
  {
    label: 'Infrastructure cost overview',
    detail: "Last month's billing data is still incomplete",
    value: 'waiting for an answer from the accounting team',
    valueDetail: 'asked on Monday, reminded on Wednesday',
  },
]

createRoot(document.getElementById('root')!).render(
  <>
    <div data-testid="fit" style={{ width: 320 }}>
      <RowList title="Open Issues" items={ITEMS} lines={2} bodyRows="fit" />
    </div>
    <div data-testid="bare" style={{ width: 320, paddingInline: 12 }}>
      <RowList bare title="Waiting" items={WAITING} lines={2} bodyRows="fit" />
    </div>
  </>,
)
