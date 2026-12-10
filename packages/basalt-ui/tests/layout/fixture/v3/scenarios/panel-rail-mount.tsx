/**
 * The panel-rail scenario's browser half: a room-like screen, as `PanelRail`'s consumer draws it. A
 * sticky bar, a centred table, `People`, `Topics` and `Insights` in the rail and a `Feedback` panel
 * with no button, which the screen opens itself.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { PanelRail } from '../../../../../src/page/panel-rail'
import type { RailPanel } from '../../../../../src/page/panel-rail'
import type { FixtureSpec } from '../../spec'

const RESET = document.createElement('style')
RESET.textContent = '*,::before,::after{box-sizing:border-box}body{margin:0}'

function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-panel-rail]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['panelRail'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const Glyph = (props: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" {...props}>
    <circle cx="8" cy="8" r="5" />
  </svg>
)

const lines = (name: string, count: number): ReactElement[] =>
  Array.from({ length: count }, (_, i) => (
    <p key={i} data-testid={`${name}-line`}>
      {name} {i}
    </p>
  ))

const PANELS: readonly RailPanel[] = [
  {
    id: 'people',
    label: 'People',
    icon: Glyph,
    shortcut: 'P',
    badge: 3,
    render: () => lines('people', 3),
  },
  { id: 'topics', label: 'Topics', icon: Glyph, shortcut: 'T', render: () => lines('topics', 3) },
  { id: 'insights', label: 'Insights', icon: Glyph, render: () => lines('insights', 60) },
  { id: 'feedback', label: 'Feedback', render: () => lines('feedback', 2) },
]

function Screen(): ReactElement {
  const [open, setOpen] = useState('')
  return (
    <PanelRail
      aria-label="Panels"
      panels={PANELS}
      state={{ useValue: () => [open, setOpen] }}
      header={
        <div
          data-testid="bar"
          className="flex h-16 items-center border-b border-border bg-background px-4"
        >
          Room
        </div>
      }
    >
      <div data-testid="surface" className="mx-auto h-300 w-100 border border-border">
        <button type="button" data-testid="help" onClick={() => setOpen('feedback')}>
          Help
        </button>
      </div>
    </PanelRail>
  )
}

let root: Root | null = null

export async function mount(_spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  window.scrollTo(0, 0)
  window.localStorage.clear()
  root = createRoot(container)
  root.render(<Screen />)
}
