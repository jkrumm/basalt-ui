/**
 * The `row-list-status` fixture: `RowList`s whose figures differ in width beside a `status`, as plain
 * rows and as links and buttons with inline actions. Entry of `row-list-status.layout.test.ts`, which
 * bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { RowList } from '../../../src/cards/row-list'
import type { RowListItem } from '../../../src/cards/row-list'
import { externalHref } from '../../../src/core/href'

const PLAIN: readonly RowListItem[] = [
  { label: 'web', status: { tone: 'info', label: 'Deploying' }, valueDetail: 'now' },
  {
    label: 'docs',
    status: { tone: 'good', label: 'Live' },
    value: '9 s',
    valueDetail: '12 min ago',
  },
]

const TARGETS: readonly RowListItem[] = [
  {
    label: 'api',
    href: externalHref('https://example.com/api'),
    status: { tone: 'good', label: 'Live' },
    value: '30 s',
  },
  {
    label: 'worker',
    onClick: () => {},
    status: { tone: 'bad', label: 'Failed' },
    valueDetail: '38 min ago',
  },
  { label: 'cron', value: '1 s' },
  { label: 'queue', status: { tone: 'neutral', label: 'Idle' } },
]

const Icon = (): ReactElement => <svg aria-hidden="true" viewBox="0 0 16 16" />

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-4 p-4">
      <div data-testid="plain">
        <RowList title="Deploys" lines={2} items={PLAIN} />
      </div>
      <div data-testid="targets">
        <RowList
          title="Services"
          lines={2}
          items={TARGETS}
          actions={[{ id: 'pin', label: 'Pin', icon: Icon, run: () => {} }]}
          inlineActions={1}
        />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
