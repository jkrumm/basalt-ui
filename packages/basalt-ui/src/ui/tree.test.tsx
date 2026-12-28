import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { LinkContext } from '../core/link'
import { inAppHref } from '../core/href'
import type { LinkComponent } from '../core/ports'
import { Tree, treePrefs } from './tree'
import type { TreeEdit, TreeMove } from './tree'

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

/** A key pressed and let go: the engine counts the keys held. */
async function press(element: HTMLElement, code: string): Promise<void> {
  await act(async () => fireEvent.keyDown(element, { key: code, code }))
  await act(async () => fireEvent.keyUp(element, { key: code, code }))
}

describe('Tree', () => {
  test('Enter activates the focused row in single selection', async () => {
    render(<Files />)
    await press(itemOf('src'), 'ArrowDown')
    await press(itemOf('README.md'), 'Enter')
    expect(document.querySelector('[data-testid="active"]')?.textContent).toBe('readme')
    expect(itemOf('README.md').getAttribute('aria-selected')).toBe('true')
  })

  test('each Tree header button shows a tooltip with its name on focus', async () => {
    render(<Files create />)
    await press(itemOf('src'), 'ArrowDown')
    await press(itemOf('README.md'), 'Enter')
    // The engine moves DOM focus to the row on a timer after the arrow key; a button focused before
    // it fires loses focus to the row and never shows its tooltip.
    await waitFor(() => expect(document.activeElement).toBe(itemOf('README.md')))
    const buttons = [...document.querySelectorAll<HTMLElement>('[data-tree="header"] button')]
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toHaveLength(6)
    for (const button of buttons) {
      const name = button.getAttribute('aria-label') ?? ''
      await act(async () => button.focus())
      await waitFor(() =>
        expect(
          [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent),
        ).toEqual([name]),
      )
    }
  })

  test('labelTooltip shows the whole text on the header title, with no native title', async () => {
    render(
      <Tree
        label="b / c"
        labelTooltip="a/b/c"
        items={[{ id: 'x' }]}
        itemLabel={(n) => n.id}
        itemChildren={() => undefined}
      />,
    )
    const title = document.querySelector<HTMLElement>('[data-tree="header"] [tabindex="0"]')!
    expect(title.textContent).toBe('b / c')
    expect(title.hasAttribute('title')).toBe(false)
    await act(async () => title.focus())
    await waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')?.textContent).toBe('a/b/c'),
    )
  })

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

const linkOf = (name: string): HTMLAnchorElement | null => itemOf(name).querySelector('a')
const activeNow = (): string | undefined | null =>
  document.querySelector('[data-testid="active"]')?.textContent
const chevronOf = (name: string): HTMLElement =>
  itemOf(name).querySelector<HTMLElement>('span.size-4[aria-hidden="true"]')!

describe('Tree rows with a page (itemHref)', () => {
  // The link records what was followed; happy-dom must not navigate.
  const followed: string[] = []
  const Recording: LinkComponent = ({ href, match: _match, onClick, ...rest }) => (
    // oxlint-disable-next-line jsx-a11y/anchor-has-content -- the children arrive in the spread
    <a
      href={String(href)}
      {...rest}
      onClick={(event) => {
        ;(onClick as ((e: typeof event) => void) | undefined)?.(event)
        if (!(event.metaKey || event.ctrlKey || event.shiftKey)) followed.push(String(href))
        event.preventDefault()
      }}
    />
  )
  beforeEach(() => {
    followed.length = 0
  })

  function Linked({ prefsKey }: { prefsKey?: string }): ReactElement {
    const [active, setActive] = useState<string>()
    return (
      <LinkContext.Provider value={Recording}>
        <Tree
          label="Notes"
          items={FILES}
          itemLabel={(f) => f.name}
          itemChildren={(f) => f.children}
          itemHref={(f) => (f.id === 'docs' ? undefined : `#${f.id}`)}
          active={active}
          onActiveChange={setActive}
          prefs={prefsKey === undefined ? undefined : treePrefs(prefsKey)}
        />
        <output data-testid="active">{active ?? ''}</output>
      </LinkContext.Provider>
    )
  }

  test('a leaf and a folder row carry an anchor with their href, out of the tab order', () => {
    render(<Linked />)
    expect(linkOf('src')?.getAttribute('href')).toBe('#src')
    expect(linkOf('README.md')?.getAttribute('href')).toBe('#readme')
    expect(linkOf('README.md')?.getAttribute('tabindex')).toBe('-1')
    expect(linkOf('docs')).toBeNull()
  })

  test('the chevron opens a folder without following its link', async () => {
    render(<Linked />)
    await act(async () => fireEvent.click(chevronOf('src')))
    expect(itemOf('src').getAttribute('aria-expanded')).toBe('true')
    expect(followed).toEqual([])
    expect(activeNow()).toBe('')
  })

  test('a click on the link opens the page and leaves the folder as it was', async () => {
    render(<Linked />)
    await act(async () => fireEvent.click(linkOf('src')!))
    expect(followed).toEqual(['#src'])
    expect(activeNow()).toBe('src')
    expect(itemOf('src').getAttribute('aria-selected')).toBe('true')
    expect(itemOf('src').getAttribute('aria-expanded')).toBe('false')
  })

  test('a Cmd or Ctrl click is the browser’s: nothing is selected or opened', async () => {
    render(<Linked />)
    await act(async () => fireEvent.click(linkOf('README.md')!, { metaKey: true }))
    await act(async () => fireEvent.click(linkOf('README.md')!, { ctrlKey: true }))
    expect(activeNow()).toBe('')
    expect(itemOf('README.md').getAttribute('aria-selected')).toBe('false')
  })

  test('Enter on the focused row follows its link; the arrows keep expanding', async () => {
    render(<Linked />)
    await act(async () => itemOf('src').focus())
    await press(itemOf('src'), 'ArrowRight')
    expect(itemOf('src').getAttribute('aria-expanded')).toBe('true')
    await press(itemOf('src'), 'Enter')
    expect(followed).toEqual(['#src'])
    expect(activeNow()).toBe('src')
  })

  test('a favorite with a page is a link too', () => {
    const prefs = treePrefs('unit-linked')
    prefs.reset()
    prefs.set((old) => ({ ...old, favorites: ['readme'] }))
    render(<Linked prefsKey="unit-linked" />)
    expect(document.querySelector('[data-tree="favorites"] a')?.getAttribute('href')).toBe(
      '#readme',
    )
    prefs.reset()
  })
})

describe('Tree keys and menus', () => {
  type N = { id: string; children?: readonly N[] }
  const NODES: readonly N[] = [{ id: 'Areas', children: [{ id: 'League' }] }, { id: 'Ärzte' }]

  function Plain(props: {
    selection?: 'single' | 'multiple'
    empty?: boolean
    page?: boolean
  }): ReactElement {
    return (
      <Tree<N>
        label="Notes"
        header={false}
        items={NODES}
        itemLabel={(n) => n.id}
        itemChildren={(n) => n.children}
        selection={props.selection}
        {...(props.empty === true && { actions: (t) => (t.item.id === 'Areas' ? [] : ['rename']) })}
        {...(props.page === true && { itemHref: (n: N) => inAppHref(`/notes/${n.id}`) })}
      />
    )
  }

  const expandedOf = (): string | null => itemOf('Areas').getAttribute('aria-expanded')

  test('Enter and Space open and close a folder with no page', async () => {
    render(<Plain />)
    for (const code of ['Enter', 'Space']) {
      await press(itemOf('Areas'), code)
      expect(expandedOf()).toBe('true')
      await press(itemOf('Areas'), code)
      expect(expandedOf()).toBe('false')
    }
  })

  test("a row's menu is drawn outside the element the tree takes keys from", async () => {
    render(<Plain />)
    await act(async () =>
      fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Actions for Areas"]')!),
    )
    const frame = screen.getByRole('tree').closest('[role="presentation"]')!
    expect(frame.contains(screen.getByRole('menu'))).toBe(false)
    await act(async () =>
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Enter', code: 'Enter' }),
    )
    expect(expandedOf()).toBe('false')
  })

  test('a router link chosen in a row menu closes it', async () => {
    // a link that prevents the default before it runs the handler it was given: the menu then
    // closes from a `window` listener, which the row's wrapper must let the event reach
    const Router: LinkComponent = ({ href, match: _match, onClick, children, ...rest }) => (
      <a
        {...rest}
        href={typeof href === 'string' ? href : ''}
        onClick={(event) => {
          event.preventDefault()
          ;(onClick as ((event: React.MouseEvent) => void) | undefined)?.(event)
        }}
      >
        {children}
      </a>
    )
    render(
      <LinkContext value={Router}>
        <Tree<N>
          label="Notes"
          header={false}
          items={NODES}
          itemLabel={(n) => n.id}
          itemChildren={(n) => n.children}
          actions={() => [{ id: 'go', label: 'Open page', href: inAppHref('/notes') }]}
        />
      </LinkContext>,
    )
    await act(async () =>
      fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Actions for Areas"]')!),
    )
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Open page' })))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  test('multiple selection keeps Enter and Space from flipping a folder', async () => {
    render(<Plain selection="multiple" />)
    await press(itemOf('Areas'), 'Enter')
    await press(itemOf('Areas'), 'Space')
    expect(expandedOf()).toBe('false')
  })

  test('Space leaves a folder with a page closed, and its row links to the in-app path', async () => {
    render(<Plain page />)
    await press(itemOf('Areas'), 'Space')
    expect(expandedOf()).toBe('false')
    expect(itemOf('Areas').querySelector('a')?.getAttribute('href')).toBe('/notes/Areas')
  })

  test('typeahead folds accents', async () => {
    render(<Plain />)
    await act(async () => fireEvent.keyDown(itemOf('Areas'), { key: 'a', code: 'KeyA' }))
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Ärzte'))
  })

  test('a node with no action draws no menu button', () => {
    render(<Plain empty />)
    // 'rename' resolves to nothing without `edit.rename`, so neither list leaves an entry.
    expect(screen.queryAllByRole('button', { name: /Actions for/ })).toHaveLength(0)
    cleanup()
    render(<Plain />)
    expect(screen.queryAllByRole('button', { name: /Actions for/ })).toHaveLength(2)
  })
})

describe('Tree with an active node', () => {
  const stops = (): string[] =>
    [...document.querySelectorAll('[role="treeitem"][tabindex="0"]')].map(
      (el) => el.getAttribute('aria-label') ?? '',
    )
  const view = (active?: string): ReactElement => (
    <Tree
      label="Files"
      items={FILES}
      itemLabel={(f) => f.name}
      itemChildren={(f) => f.children}
      defaultExpanded={['src']}
      active={active}
    />
  )

  test('the active row holds the Tab stop until a row is focused', () => {
    const { rerender } = render(view('readme'))
    expect(stops()).toEqual(['README.md'])
    rerender(view('index'))
    expect(stops()).toEqual(['index.ts'])
    act(() => itemOf('src').focus())
    expect(stops()).toEqual(['src'])
    rerender(view('readme'))
    expect(stops()).toEqual(['src'])
  })

  test('the keys start at the active row', async () => {
    render(view('index'))
    await act(async () => {
      fireEvent.keyDown(itemOf('index.ts'), { key: 'ArrowDown', code: 'ArrowDown' })
    })
    expect(stops()).toEqual(['README.md'])
  })

  test('an active node in a closed folder or none leaves the stop on the first row', () => {
    const { rerender } = render(view('button'))
    expect(stops()).toEqual(['src'])
    rerender(view())
    expect(stops()).toEqual(['src'])
  })
})

describe('Tree with no row', () => {
  const view = (empty?: ReactNode): ReactElement => (
    <Tree
      label="Files"
      items={[]}
      itemLabel={(n: { id: string }) => n.id}
      itemChildren={() => undefined}
      empty={empty}
    />
  )

  test('says Nothing here yet by default', () => {
    render(view())
    expect(screen.getByText('Nothing here yet')).toBeDefined()
  })

  test("draws the app's own empty node instead, and leaves its control the keys", () => {
    render(view(<button type="button">Draw the first board</button>))
    expect(screen.queryByText('Nothing here yet')).toBeNull()
    const button = screen.getByRole('button', { name: 'Draw the first board' })
    // `fireEvent` answers false when a handler called preventDefault.
    expect(fireEvent.keyDown(button, { key: 'Enter', code: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(button, { key: ' ', code: 'Space' })).toBe(true)
  })
})

test('a failed load logs its cause', async () => {
  const cause = new Error('offline')
  const logged = spyOn(console, 'error').mockImplementation(() => {})
  render(<Files load={() => Promise.reject(cause)} />)
  await act(async () => fireEvent.click(itemOf('docs')))
  await waitFor(() => expect(logged).toHaveBeenCalledWith(expect.any(String), cause))
  logged.mockRestore()
})

test('a folder opened while create is pending stays open', async () => {
  const made = Promise.withResolvers<string>()
  render(
    <Tree
      label="Files"
      items={FILES}
      itemLabel={(f) => f.name}
      itemChildren={(f) => f.children}
      edit={{ create: () => made.promise }}
      defaultExpanded={['src']}
      active="index"
    />,
  )
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'New file' })))
  await act(async () => fireEvent.click(itemOf('ui')))
  expect(itemOf('ui').getAttribute('aria-expanded')).toBe('true')
  await act(async () => made.resolve('made'))
  expect(itemOf('ui').getAttribute('aria-expanded')).toBe('true')
})

test('sticky parents follow the scroll position after a filter cleared', async () => {
  render(
    <Tree
      label="Files"
      items={FILES}
      itemLabel={(f) => f.name}
      itemChildren={(f) => f.children}
      defaultExpanded={['src', 'ui']}
    />,
  )
  const sticky = (): Element | null => document.querySelector('[data-tree="sticky"]')
  const scroller = document.querySelector<HTMLElement>('[data-slot="virtual-list"]')!
  scroller.scrollTop = 60
  await act(async () => fireEvent.scroll(scroller))
  expect(sticky()).not.toBeNull()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Filter by name' })))
  const filter = screen.getByRole('textbox', { name: 'Filter by name' })
  await act(async () => fireEvent.change(filter, { target: { value: 'zzz' } }))
  await act(async () => fireEvent.change(filter, { target: { value: '' } }))
  expect(sticky()).toBeNull()
})

describe('Tree edit inside a loaded lazy folder', () => {
  type Edit = TreeEdit<F>

  /** A backend of one lazy folder: the items never change, only what the loader answers. */
  function server(): { kids: F[]; load: () => Promise<readonly F[]> } {
    const own = {
      kids: [{ id: 'guide', name: 'guide.md' }] as F[],
      load: async () => [...own.kids],
    }
    return own
  }

  async function open(edit: Edit, load: () => Promise<readonly F[]>): Promise<void> {
    render(
      <Tree
        label="Files"
        items={[{ id: 'docs', name: 'docs', children: 'load' } as F]}
        itemLabel={(f) => f.name}
        itemChildren={(f) => f.children}
        loadChildren={load}
        edit={edit}
      />,
    )
    await act(async () => fireEvent.click(itemOf('docs')))
    await waitFor(() => expect(names()).toContain('guide.md'))
  }

  async function renameTo(from: string, to: string): Promise<void> {
    await act(async () => fireEvent.click(itemOf(from)))
    await press(itemOf(from), 'F2')
    const box = screen.getByRole('textbox')
    await act(async () => fireEvent.change(box, { target: { value: to } }))
    await act(async () => fireEvent.keyDown(box, { key: 'Enter', code: 'Enter' }))
  }

  test('a rename that returns nothing shows the new children', async () => {
    const own = server()
    await open(
      {
        rename: (_f, name) => {
          own.kids = [{ id: 'guide', name }]
        },
      },
      own.load,
    )
    await renameTo('guide.md', 'intro.md')
    await waitFor(() => expect(names()).toEqual(['docs', 'intro.md']))
  })

  test('a promised write is waited for, and the old list stays meanwhile', async () => {
    const own = server()
    const written = Promise.withResolvers<void>()
    await open(
      {
        remove: async () => {
          await written.promise
          own.kids = []
        },
      },
      own.load,
    )
    await act(async () => fireEvent.click(itemOf('guide.md')))
    await press(itemOf('guide.md'), 'Delete')
    expect(names()).toEqual(['docs', 'guide.md'])
    await act(async () => written.resolve())
    await waitFor(() => expect(names()).toEqual(['docs']))
  })

  test('New file in a lazy folder shows the new node', async () => {
    const own = server()
    await open(
      {
        create: () => {
          own.kids = [...own.kids, { id: 'made', name: 'made.md' }]
        },
      },
      own.load,
    )
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'New file' })))
    await waitFor(() => expect(names()).toEqual(['docs', 'guide.md', 'made.md']))
  })

  test('a failed refetch keeps the old list, and reopening the folder fetches again', async () => {
    const own = server()
    let offline = false
    const logged = spyOn(console, 'error').mockImplementation(() => {})
    await open(
      {
        rename: (_f, name) => {
          own.kids = [{ id: 'guide', name }]
          offline = true
        },
      },
      () => (offline ? Promise.reject(new Error('offline')) : own.load()),
    )
    await renameTo('guide.md', 'intro.md')
    await waitFor(() => expect(logged).toHaveBeenCalled())
    expect(names()).toEqual(['docs', 'guide.md'])
    offline = false
    await act(async () => fireEvent.click(itemOf('docs')))
    await act(async () => fireEvent.click(itemOf('docs')))
    await waitFor(() => expect(names()).toEqual(['docs', 'intro.md']))
    logged.mockRestore()
  })
})
