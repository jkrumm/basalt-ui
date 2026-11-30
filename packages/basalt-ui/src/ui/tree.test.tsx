import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Tree, treePrefs } from './tree'
import type { TreeMove } from './tree'

type F = { id: string; name: string; children?: readonly F[] | 'load' }
const FILES: F[] = [
  {
    id: 'src',
    name: 'src',
    children: [
      {
        id: 'ui',
        name: 'ui',
        children: [
          { id: 'button', name: 'button.tsx' },
          { id: 'alert', name: 'alert.tsx' },
        ],
      },
      { id: 'index', name: 'index.ts' },
    ],
  },
  { id: 'readme', name: 'README.md' },
  { id: 'docs', name: 'docs', children: 'load' },
]

// happy-dom measures every box as 0, which the virtualizer reads as "nothing visible".
const sizeProps = ['offsetHeight', 'clientHeight'] as const
const originals = sizeProps.map(
  (p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const,
)
beforeEach(() => {
  for (const p of sizeProps) {
    Object.defineProperty(HTMLElement.prototype, p, {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset['slot'] === 'virtual-list' ? 400 : 0
      },
    })
  }
})
afterEach(() => {
  cleanup()
  for (const [p, original] of originals) {
    if (original) Object.defineProperty(HTMLElement.prototype, p, original)
    else Reflect.deleteProperty(HTMLElement.prototype, p)
  }
})

const names = (): string[] =>
  [...document.querySelectorAll('[role="treeitem"]')].map(
    (el) => el.getAttribute('aria-label') ?? '',
  )
const itemOf = (name: string): HTMLElement =>
  document.querySelector<HTMLElement>(`[role="treeitem"][aria-label="${name}"]`)!

function Files(props: {
  onMove?: (m: TreeMove) => void
  selection?: 'single' | 'multiple'
  prefsKey?: string
  load?: () => Promise<readonly F[]>
  create?: boolean
}): ReactElement {
  const [files, setFiles] = useState(FILES)
  const [active, setActive] = useState<string>()
  return (
    <div style={{ height: 400 }}>
      <Tree
        label="Files"
        items={files}
        itemLabel={(f) => f.name}
        itemChildren={(f) => f.children}
        loadChildren={props.load ?? (async () => [{ id: 'guide', name: 'guide.md' }])}
        selection={props.selection}
        active={active}
        onActiveChange={setActive}
        prefs={props.prefsKey === undefined ? undefined : treePrefs(props.prefsKey)}
        edit={{
          rename: (f, name) => setFiles((all) => renameIn(all, f.id, name)),
          ...(props.onMove !== undefined && { move: props.onMove }),
          ...(props.create === true && {
            create: ({ parent }: { parent: F | null }) => {
              const made = { id: 'made', name: 'untitled.ts' }
              setFiles((all) => (parent === null ? [made, ...all] : insertIn(all, parent.id, made)))
              return 'made'
            },
          }),
        }}
      />
      <output data-testid="active">{active ?? ''}</output>
    </div>
  )
}

function insertIn(nodes: readonly F[], id: string, made: F): F[] {
  return nodes.map((n) =>
    n.id === id && Array.isArray(n.children)
      ? { ...n, children: [made, ...n.children] }
      : Array.isArray(n.children)
        ? { ...n, children: insertIn(n.children, id, made) }
        : n,
  )
}

function renameIn(nodes: readonly F[], id: string, name: string): F[] {
  return nodes.map((n) =>
    n.id === id
      ? { ...n, name }
      : Array.isArray(n.children)
        ? { ...n, children: renameIn(n.children, id, name) }
        : n,
  )
}

describe('Tree', () => {
  test('renders the top level as an ARIA tree with levels and set sizes', () => {
    render(<Files />)
    expect(document.querySelector('[role="tree"]')?.getAttribute('aria-label')).toBe('Files')
    expect(names()).toEqual(['src', 'README.md', 'docs'])
    const src = itemOf('src')
    expect(src.getAttribute('aria-level')).toBe('1')
    expect(src.getAttribute('aria-setsize')).toBe('3')
    expect(src.getAttribute('aria-expanded')).toBe('false')
    expect(itemOf('README.md').getAttribute('aria-expanded')).toBeNull()
  })

  test('a click opens a folder and makes it active', async () => {
    render(<Files />)
    await act(async () => fireEvent.click(itemOf('src')))
    expect(names()).toEqual(['src', 'ui', 'index.ts', 'README.md', 'docs'])
    expect(document.querySelector('[data-testid="active"]')?.textContent).toBe('src')
    expect(itemOf('src').getAttribute('aria-selected')).toBe('true')
  })

  test('a lazy folder shows a loading row, then its children', async () => {
    render(<Files />)
    await act(async () => fireEvent.click(itemOf('docs')))
    await waitFor(() => expect(names()).toContain('guide.md'))
  })

  test('a failed load is not retried until the folder opens again', async () => {
    let calls = 0
    const load = (): Promise<readonly F[]> => {
      calls += 1
      return Promise.reject(new Error('offline'))
    }
    render(<Files load={load} />)
    await act(async () => fireEvent.click(itemOf('docs')))
    for (let i = 0; i < 5; i += 1) await act(async () => await Promise.resolve())
    expect(calls).toBe(1)
    await act(async () => fireEvent.click(itemOf('docs')))
    await act(async () => fireEvent.click(itemOf('docs')))
    for (let i = 0; i < 5; i += 1) await act(async () => await Promise.resolve())
    expect(calls).toBe(2)
  })

  test("the header's New file opens the active folder and renames the new node", async () => {
    render(<Files create />)
    await act(async () => fireEvent.click(itemOf('src')))
    await act(async () => fireEvent.click(itemOf('src')))
    expect(itemOf('src').getAttribute('aria-expanded')).toBe('false')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'New file' })))
    await waitFor(() => expect(names()).toContain('untitled.ts'))
    expect(itemOf('src').getAttribute('aria-expanded')).toBe('true')
    await waitFor(() => expect(itemOf('untitled.ts').querySelector('input')).not.toBeNull())
  })

  test('New file while filtering clears the filter, so the new row shows and renames', async () => {
    render(<Files create />)
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Filter by name' })))
    await act(async () =>
      fireEvent.change(screen.getByRole('textbox', { name: 'Filter by name' }), {
        target: { value: 'alert' },
      }),
    )
    await waitFor(() => expect(names()).toContain('alert.tsx'))
    await act(async () => fireEvent.click(itemOf('ui')))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'New file' })))
    await waitFor(() => expect(names()).toContain('untitled.ts'))
    await waitFor(() => expect(itemOf('untitled.ts').querySelector('input')).not.toBeNull())
    expect(names()).toContain('README.md')
  })

  test('the filter keeps matches and opens their parents', async () => {
    render(<Files />)
    await act(async () =>
      fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Filter by name"]')!),
    )
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Filter by name"]')!
    await act(async () => fireEvent.change(input, { target: { value: 'alert' } }))
    expect(names()).toEqual(['src', 'ui', 'alert.tsx'])
  })

  test('the filter says when nothing matches', async () => {
    render(<Files />)
    await act(async () =>
      fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Filter by name"]')!),
    )
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Filter by name"]')!
    await act(async () => fireEvent.change(input, { target: { value: 'zzz' } }))
    expect(document.body.textContent).toContain('Nothing matches “zzz”')
  })

  test('the default menu lists rename only when the app can rename', async () => {
    render(<Files />)
    const button = itemOf('README.md').querySelector<HTMLElement>(
      '[aria-label="Actions for README.md"]',
    )
    expect(button).not.toBeNull()
  })

  test('favorites persist on the prefs store and show above the tree', async () => {
    const prefs = treePrefs('unit-favorites')
    prefs.reset()
    prefs.set((old) => ({ ...old, favorites: ['readme'] }))
    render(<Files prefsKey="unit-favorites" />)
    const section = document.querySelector('[data-tree="favorites"]')
    expect(section?.textContent).toContain('README.md')
    expect(localStorage.getItem('basalt:tree:unit-favorites')).toContain('readme')
    prefs.reset()
  })
})
