/**
 * The `split-page-resize` fixture: `SplitPage` on its own markup with no shell and no provider, one
 * `data-case` per shape. The first is the resizable list (`resize={{ id: 'mail' }}`), then the default
 * column with and without a selection and the two with nothing for the pane. The list is a `nav` of rows
 * and the pane a paragraph; each wrapper is the `@container` the tiers read.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { SplitPage } from '../../../src/page/parts/split-page'
import type { SplitPageProps } from '../../../src/page/contract'

const ROWS = ['Inbox', 'Sent', 'Drafts', 'Archive', 'Spam', 'Trash']

const list = (): ReactElement => (
  <nav>
    {ROWS.map((row) => (
      <a key={row} href={'#' + row} className="block p-2">
        {row}
      </a>
    ))}
  </nav>
)

const pane = (): ReactElement => <p>Pane</p>
const nothing = (): null => null

const CASES: readonly [name: string, props: Omit<SplitPageProps, 'list'>][] = [
  ['resize', { selected: false, resize: { id: 'mail' }, detail: pane }],
  ['chosen', { selected: true, detail: pane }],
  ['hint', { selected: false, detail: pane }],
  ['blank', { selected: false, detail: nothing }],
  ['blank-resize', { selected: false, resize: { id: 'blank' }, detail: nothing }],
  ['blank-panes', { selected: false, scroll: 'panes', detail: nothing }],
]

function Fixture(): ReactElement {
  return (
    <main className="p-4">
      {CASES.map(([name, props]) => (
        <div key={name} data-case={name} className="@container w-full">
          <SplitPage {...props} list={list} />
        </div>
      ))}
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
