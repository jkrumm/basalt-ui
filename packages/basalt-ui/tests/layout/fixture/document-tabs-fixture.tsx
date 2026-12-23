/**
 * The `document-tabs` fixture: a `DocumentTabs` strip of 12 open documents (the first two pinned)
 * in a full-width page, the host holding the order, the pins and the shown document. Probes:
 * `doc-active` (the shown id) and `doc-moves` (how many moves reached the host). No shell.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { DocumentTabs } from '../../../src/ui/document-tabs'
import type { DocumentTab } from '../../../src/ui/document-tabs'

const NAMES = [
  'README.md',
  'plan.md',
  'architecture-overview.md',
  'package.json',
  'document-tabs.tsx',
  'sortable-list.tsx',
  'notes-2026-12-19.md',
  'release-checklist.md',
  'tokens.css',
  'AGENTS.md',
  'makefile',
  'changelog.md',
]

/** `window.lone` swaps the twelve for one document of that name; `window.shown` is the one shown first. */
declare global {
  var lone: string | undefined
  var shown: string | undefined
}

const open = (): DocumentTab[] =>
  globalThis.lone === undefined
    ? NAMES.map((label, index) => ({ id: `doc-${index}`, label, pinned: index < 2 }))
    : [{ id: 'doc-2', label: globalThis.lone }]

function App(): ReactElement {
  const [tabs, setTabs] = useState(open)
  const [active, setActive] = useState(globalThis.shown ?? 'doc-2')
  const [moves, setMoves] = useState(0)
  return (
    <main className="min-h-screen bg-background p-2 text-foreground">
      <DocumentTabs
        label="Open files"
        tabs={tabs}
        activeId={active}
        onSelect={setActive}
        onClose={(id) => setTabs((all) => all.filter((tab) => tab.id !== id))}
        onMove={({ from, to }) => {
          setMoves((n) => n + 1)
          setTabs((all) => all.toSpliced(from, 1).toSpliced(to, 0, all[from]!))
        }}
        onPin={(id, pinned) =>
          setTabs((all) => all.map((tab) => (tab.id === id ? { ...tab, pinned } : tab)))
        }
        onCloseOthers={(id) =>
          setTabs((all) => all.filter((tab) => tab.id === id || tab.pinned === true))
        }
      />
      <output data-testid="doc-active">{active}</output>
      <output data-testid="doc-moves">{moves}</output>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
