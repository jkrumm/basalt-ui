/**
 * The `sign-act` fixture: a rail list and a flat `RowList` whose second row makes its sign a
 * button. `window.log` holds what was pressed and followed. Entry of `sign-act.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { RowList } from '../../../src/cards/row-list'
import { RailList } from '../../../src/shell/parts/rail-list'

const Check = ({
  size,
  className,
}: {
  size?: number | string
  className?: string
}): ReactElement => (
  <svg width={size} height={size} viewBox="0 0 16 16" className={className}>
    <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
  </svg>
)

const log: string[] = []
Object.assign(window, { log, basaltMountFixture: () => Promise.resolve() })
addEventListener('hashchange', () => log.push(`followed ${location.hash}`))
const signAct = (id: string) => ({ icon: Check, label: 'Close', onPress: () => log.push(id) })

createRoot(document.body.appendChild(document.createElement('main'))).render(
  <>
    <div data-testid="rail" className="w-64 p-2">
      <RailList
        block={{
          kind: 'list',
          id: 'chats',
          label: 'Chats',
          icon: Check,
          groups: [
            {
              id: 'a',
              head: { name: 'Product', href: '#head' },
              rows: [
                { id: 'w', title: 'Calendar sync', state: 'work', href: '#w' },
                {
                  id: 'e',
                  title: 'Deploy lock',
                  state: 'ended',
                  signAct: signAct('rail'),
                  href: '#e',
                },
                {
                  id: 's',
                  title: 'Mail in daily use',
                  say: 'Start the plan as proposed?',
                  state: 'asks',
                  signAct: signAct('rail-say'),
                  href: '#s',
                },
              ],
            },
          ],
        }}
      />
    </div>
    <div data-testid="flat" className="w-90 p-2">
      <RowList
        size={32}
        label="Chats"
        items={[
          { label: 'Calendar sync', sign: { icon: Check, label: 'at work' }, href: '#f1' },
          {
            label: 'Deploy lock',
            sign: { icon: Check, label: 'ended' },
            signAct: signAct('flat'),
            href: '#f2',
          },
        ]}
      />
    </div>
  </>,
)
