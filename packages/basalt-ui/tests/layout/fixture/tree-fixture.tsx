/**
 * The `tree` fixture: a `Tree` of a small repository (`?mode=big`: about 10,000 nodes) in a
 * 480 px frame, with rename, drag and Move to, delete, favorites, hidden nodes and icons on a prefs
 * store, and an app action (`Pin note`) after the built-ins. Probes: `tree-frame`, `tree-active`,
 * `tree-note`. `?mode=links` gives every row a page (`itemHref`, a `#` fragment). `?mode=reveal`
 * and `?mode=free` open with an active file that two buttons move, in a tree that scrolls itself and
 * in one as tall as its rows inside a scrolling host (`tree-host`). No shell.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { TREE_DEFAULTS, Tree, treePrefs } from '../../../src/ui/tree'
import type { TreeMove } from '../../../src/ui/tree'

type F = { id: string; name: string; children?: readonly F[] }

const small = (): F[] => [
  {
    id: 'src',
    name: 'src',
    children: [
      {
        id: 'src/ui',
        name: 'ui',
        children: [
          { id: 'src/ui/button.tsx', name: 'button.tsx' },
          { id: 'src/ui/alert.tsx', name: 'alert.tsx' },
          { id: 'src/ui/menu.tsx', name: 'menu.tsx' },
        ],
      },
      { id: 'src/index.ts', name: 'index.ts' },
    ],
  },
  { id: 'docs', name: 'docs', children: [{ id: 'docs/guide.md', name: 'guide.md' }] },
  { id: 'README.md', name: 'README.md' },
  { id: 'package.json', name: 'package.json' },
]

const big = (): F[] =>
  Array.from({ length: 20 }, (_, a) => ({
    id: `p${a}`,
    name: `package-${a}`,
    children: Array.from({ length: 10 }, (_, b) => ({
      id: `p${a}/${b}`,
      name: `folder-${b}`,
      children: Array.from({ length: 49 }, (_, c) => ({
        id: `p${a}/${b}/${c}`,
        name: `file-${a}-${b}-${c}.ts`,
      })),
    })),
  }))

const map = (nodes: readonly F[], fn: (n: F) => F | null): F[] =>
  nodes.flatMap((n) => {
    const next = fn(n)
    if (next === null) return []
    return [next.children === undefined ? next : { ...next, children: map(next.children, fn) }]
  })
const find = (nodes: readonly F[], id: string): F | undefined => {
  for (const n of nodes) {
    if (n.id === id) return n
    const below = find(n.children ?? [], id)
    if (below !== undefined) return below
  }
  return undefined
}
function move(nodes: readonly F[], m: TreeMove): F[] {
  const moved = m.ids.flatMap((id) => find(nodes, id) ?? [])
  const siblings = m.parent === null ? nodes : (find(nodes, m.parent)?.children ?? [])
  const before = siblings.slice(0, m.index).filter((n) => m.ids.includes(n.id)).length
  const without = map(nodes, (n) => (m.ids.includes(n.id) ? null : n))
  const at = m.index - before
  if (m.parent === null) return without.toSpliced(at, 0, ...moved)
  return map(without, (n) =>
    n.id === m.parent ? { ...n, children: (n.children ?? []).toSpliced(at, 0, ...moved) } : n,
  )
}

const StarGlyph = ({ className }: { className?: string }): ReactElement => (
  <svg
    data-icon="star"
    viewBox="0 0 16 16"
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="m8 2 1.8 3.7 4 .6-2.9 2.8.7 4L8 11.2 4.4 13l.7-4L2.2 6.3l4-.6z" />
  </svg>
)
const FlagGlyph = ({ className }: { className?: string }): ReactElement => (
  <svg
    data-icon="flag"
    viewBox="0 0 16 16"
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M3 2h1v12H3zM5 2h7l-2 3 2 3H5z" />
  </svg>
)

const mode = (window as { TREE_MODE?: string }).TREE_MODE
const prefs = treePrefs(mode === 'big' ? 'layout-tree-big' : 'layout-tree')

function App(): ReactElement {
  const [files, setFiles] = useState(() => (mode === 'big' ? big() : small()))
  const [active, setActive] = useState<string>()
  const [note, setNote] = useState('')
  return (
    <main className="flex min-h-screen gap-4 bg-background p-4 text-foreground">
      <div data-testid="tree-frame" className="h-120 w-80 border">
        <Tree
          label="Files"
          items={files}
          itemLabel={(f) => f.name}
          itemChildren={(f) => f.children}
          active={active}
          onActiveChange={setActive}
          selection="multiple"
          prefs={prefs}
          itemHref={mode === 'links' ? (f) => `#${f.id}` : undefined}
          icons={{ star: StarGlyph, flag: FlagGlyph }}
          actions={() => [
            ...TREE_DEFAULTS,
            'separator',
            {
              id: 'pin-note',
              label: 'Pin note',
              run: ({ item }) => setNote(`pinned ${item.name}`),
            },
          ]}
          edit={{
            rename: (f, name) =>
              setFiles((all) => map(all, (n) => (n.id === f.id ? { ...n, name } : n))),
            move: (m) => setFiles((all) => move(all, m)),
            remove: (gone) =>
              setFiles((all) => map(all, (n) => (gone.some((g) => g.id === n.id) ? null : n))),
          }}
        />
      </div>
      <output data-testid="tree-active">{active ?? ''}</output>
      <output data-testid="tree-note">{note}</output>
    </main>
  )
}

const dirs = Array.from({ length: 6 }, (_, a) => ({
  id: `d${a}`,
  name: `dir-${a}`,
  children: Array.from({ length: 20 }, (_, b) => ({ id: `d${a}/${b}`, name: `f-${a}-${b}.ts` })),
}))

function Reveal({ free }: { free: boolean }): ReactElement {
  const [active, setActive] = useState('d4/10')
  const tree = (
    <Tree
      label="Files"
      header={false}
      items={dirs as readonly F[]}
      itemLabel={(f) => f.name}
      itemChildren={(f) => f.children}
      defaultExpanded={dirs.map((d) => d.id)}
      active={active}
    />
  )
  return (
    <main className="min-h-screen bg-background p-4 text-foreground">
      <button type="button" onClick={() => setActive('d1/3')}>
        up
      </button>
      <button type="button" onClick={() => setActive('d5/15')}>
        down
      </button>
      <div data-testid="tree-host" className={free ? 'h-120 w-80 overflow-auto' : 'h-120 w-80'}>
        {free ? <div>{tree}</div> : tree}
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  mode === 'reveal' || mode === 'free' ? <Reveal free={mode === 'free'} /> : <App />,
)
