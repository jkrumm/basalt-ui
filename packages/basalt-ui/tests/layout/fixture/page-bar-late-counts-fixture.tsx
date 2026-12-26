/**
 * The `page-bar-late-counts` fixture: a shell-less `PageBar` of five tabs with the last one selected,
 * whose counts arrive when the test dispatches `fixture:counts` on the window, after Base UI's own
 * scroll on mount.
 */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { externalField } from '../../../src/core/external-field'
import { PageBar } from '../../../src/page/page-bar'

const VIEWS = ['inbox', 'waiting', 'scheduled', 'archived', 'newsletters'] as const
type View = (typeof VIEWS)[number]

let view: View = 'newsletters'
const listeners = new Set<() => void>()
const state = externalField<View>(
  {
    get: () => view,
    set: (next) => {
      view = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  },
  {
    key: 'late-counts-view',
    kind: 'enum',
    fallback: 'inbox',
    options: VIEWS.map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) })),
  },
)

const COUNTS = {
  inbox: { count: 236 },
  waiting: { count: 17 },
  scheduled: { count: 41 },
  archived: { count: 1280 },
}

function Fixture() {
  const [badges, setBadges] = useState<Partial<Record<View, { count: number }>>>({})
  useEffect(() => {
    const arrive = (): void => setBadges(COUNTS)
    window.addEventListener('fixture:counts', arrive)
    return () => window.removeEventListener('fixture:counts', arrive)
  }, [])
  return (
    <main className="p-4 text-foreground">
      <PageBar title="Mail" tabs={{ state, badges, label: 'Mail' }} />
    </main>
  )
}

document.body.classList.add('bg-background')
createRoot(document.getElementById('root')!).render(<Fixture />)
