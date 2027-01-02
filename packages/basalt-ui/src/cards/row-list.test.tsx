import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { act } from 'react'
import { useChartFocus } from '../charts/focus'
import { RowList } from './row-list'
import type { RowListItem, RowListProps } from './row-list'
import { settle } from '../../tests/support/settle'

afterEach(cleanup)

// The list shapes the owner's review found hand-written: n02 (two lines, two figures), n04 (one
// line, one figure), n07 (a verdict dot and word) and c10 (a tree depth with a chip).
const N02: RowListItem[] = [
  {
    key: 'issue_1',
    label: 'issue_1',
    meta: 'building',
    detail: 'Lists: a bare border',
    value: '3.1 d',
    valueDetail: '2.4× of 1.3 d',
  },
  { key: 'issue_2', label: 'issue_2', meta: 'review', detail: 'Row rules', value: '1 d' },
]
const N04: RowListItem[] = [
  { key: 'a', label: 'Mon 06:00 – 09:00', value: '3 h' },
  { key: 'b', label: 'Tue 14:00 – 15:00', value: '1 h' },
]
const N07: RowListItem[] = [
  { label: 'Fri 12 Nov', status: { tone: 'accent', label: 'Best' }, detail: 'Moon', value: '71°' },
  { label: 'Sat 13 Nov', status: { tone: 'neutral', label: 'Clear' }, value: '64°' },
]
const C10: RowListItem[] = [
  { label: 'root', value: '0' },
  { label: 'child', indent: 2, status: { tone: 'bad', label: 'Affected' } },
]

const draw = (props: Partial<RowListProps> = {}): ReturnType<typeof render> =>
  render(<RowList title="Open Issues" items={N02} {...props} />)

/** True when any element under the root carries a border or divide utility other than the hairline opt-in. */
const borderClasses = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[class]')].flatMap((el) =>
    el.className
      .toString()
      .split(/\s+/)
      .filter((c) => /^(border|divide)(-|$)/.test(c) && !/^border-(0|none)$/.test(c)),
  )

describe('a bare RowList', () => {
  test('draws no card, head or scroll cue and keeps the name of the list', () => {
    const { container, getByRole } = render(
      <RowList bare title="Open Issues" items={N02} bodyRows={1} />,
    )
    expect(container.querySelector('[data-slot="card"], [data-slot="card-band"]')).toBeNull()
    expect(container.querySelector('[data-slot="inset"]')).toBeNull()
    expect(container.querySelector('[data-slot="row-list-scroll-cue"]')).toBeNull()
    expect(container.querySelector('h3')).toBeNull()
    expect(getByRole('list', { name: 'Open Issues' }).children).toHaveLength(2)
  })
})

describe("RowList body 'fit'", () => {
  const long = Array.from({ length: 8 }, (_, i) => ({ label: `row ${i}`, detail: 'second line' }))

  test('no height, no inner scroll, no cue, and every line wraps', () => {
    const { container } = draw({ items: long, bodyRows: 'fit' })
    expect(container.querySelector<HTMLElement>('[data-slot="inset"]')?.style.height).toBe('')
    expect(container.querySelector('[data-slot="list-scroll"]')?.className).not.toContain(
      'overflow-y-auto',
    )
    expect(container.querySelector('[data-slot="row-list-scroll-cue"]')).toBeNull()
    expect(container.querySelectorAll('[data-slot="row-list-row"]')).toHaveLength(8)
    for (const slot of ['row-list-label', 'row-list-detail']) {
      expect(container.querySelector(`[data-slot="${slot}"]`)?.className).not.toContain('truncate')
    }
  })

  test("a row's own line count still clamps it", () => {
    const { container } = draw({
      items: [{ label: 'a', detail: 'b', detailLines: 2 }],
      bodyRows: 'fit',
    })
    expect(container.querySelector('[data-slot="row-list-detail"]')?.className).toContain(
      'line-clamp-2',
    )
  })
})

describe("a 'fit' list of one or two rows", () => {
  const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ label: `row ${i}` }))
  const phaseClass = (count: number, bodyRows: 'fit' | 5): string =>
    draw({ items: rows(count), bodyRows }).container.querySelector('[data-slot="card-phase"]')
      ?.className ?? ''

  test('drops the 96 px floor of the stacked arms', () => {
    expect(phaseClass(1, 'fit')).not.toContain('min-h-24')
    cleanup()
    expect(phaseClass(2, 'fit')).not.toContain('min-h-24')
  })

  test('keeps it for an empty list and for a counted body', () => {
    expect(phaseClass(0, 'fit')).toContain('min-h-24')
    cleanup()
    expect(phaseClass(1, 5)).toContain('min-h-24')
  })
})

describe('RowList', () => {
  test('a value with a valueTooltip names it to a screen reader and marks the shot trigger', () => {
    const full = '10 December 2026 at 03:23'
    const { getByRole, container } = draw({
      items: [
        { label: 'Bank feed', value: '23 h ago', valueTooltip: full, href: 'https://example.com' },
        { label: 'Mail', value: '2' },
      ],
    })
    expect(getByRole('link').textContent).toContain(`23 h ago, ${full}`)
    const marked = container.querySelectorAll('[data-shot-tooltip]')
    expect(marked).toHaveLength(1)
    expect(marked[0]?.getAttribute('data-slot')).toBe('row-list-value')
  })

  test('hovering the value shows the valueTooltip', async () => {
    const full = '10 December 2026 at 03:23'
    const { container } = draw({
      items: [{ label: 'Bank feed', value: '23 h ago', valueTooltip: full }],
    })
    // The tooltip's chunk (row-tooltip) is asked for at mount and wraps the value anew when it arrives:
    // load it first, then read the value and hover it once; re-firing hovers would restart the delay.
    await act(async () => {
      await import('./row-tooltip')
    })
    const value = container.querySelector('[data-shot-tooltip]') as HTMLElement
    await act(async () => {
      fireEvent.pointerEnter(value, { pointerType: 'mouse' })
      fireEvent.mouseEnter(value)
      fireEvent.mouseMove(value)
    })
    // `basalt-ui shot` finds a tooltip crop by its role.
    await waitFor(
      () => {
        expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(full)
      },
      { timeout: 3000 },
    )
  })

  test('is a list with an accessible name and one row per item', () => {
    const { getByRole, container } = draw()
    expect(getByRole('list', { name: 'Open Issues' })).toBeTruthy()
    expect(container.querySelectorAll('[data-slot="row-list-row"]')).toHaveLength(2)
  })

  test('n02 and n04 rows are written with the part and no page-local border class', () => {
    for (const items of [N02, N04, N07, C10]) {
      const { container, unmount } = draw({ items })
      expect(borderClasses(container), JSON.stringify(items[0])).toEqual([])
      unmount()
    }
  })

  test('a row prints label, meta, detail, value and value detail as given', () => {
    const { container } = draw({ lines: 2, mono: true })
    const first = container.querySelector('[data-slot="row-list-row"]')!
    expect(first.querySelector('[data-slot="row-list-label"]')?.textContent).toBe('issue_1')
    expect(first.querySelector('[data-slot="row-list-label"]')?.className).toContain('font-mono')
    expect(first.querySelector('[data-slot="row-list-meta"]')?.textContent).toBe('building')
    expect(first.querySelector('[data-slot="row-list-detail"]')?.textContent).toBe(
      'Lists: a bare border',
    )
    expect(first.querySelector('[data-slot="row-list-value"]')?.textContent).toBe('3.1 d')
    expect(first.querySelector('[data-slot="row-list-value-detail"]')?.textContent).toBe(
      '2.4× of 1.3 d',
    )
  })

  test('the label is mono only when the list says so', () => {
    const { container } = draw()
    expect(container.querySelector('[data-slot="row-list-label"]')?.className).not.toContain(
      'font-mono',
    )
  })

  test('a status is a dot and a word', () => {
    const { container } = draw({ items: N07 })
    const status = container.querySelector('[data-slot="status"]')
    expect(status?.textContent).toBe('Best')
  })

  test('indent pads the label by the spacing step', () => {
    const { container } = draw({ items: C10 })
    const mains = [...container.querySelectorAll<HTMLElement>('[data-slot="row-list-main"]')]
    expect(mains[0]!.style.paddingInlineStart).toBe('')
    expect(mains[1]!.style.paddingInlineStart).toBe('calc(var(--spacing) * 6)')
  })

  test('rows are separated by spacing by default; hairline opts in to the grid token, never ink', () => {
    const quiet = draw()
    expect(borderClasses(quiet.container)).toEqual([])
    quiet.unmount()
    const ruled = draw({ separator: 'hairline' })
    const rows = [...ruled.container.querySelectorAll('[data-slot="row-list-row"]')]
    for (const row of rows) {
      expect(row.className).toContain('before:bg-grid')
      expect(row.className).not.toContain('border-foreground')
    }
    expect(rows[0]!.className).toContain('first:before:hidden')
  })

  test('a row and its target share one radius, stepped down from the inset', () => {
    const { container } = draw({
      separator: 'hairline',
      lines: 2,
      bodyRows: 3,
      items: [
        { key: 'a', label: 'One', detail: 'On you', value: '1 d', href: 'https://example.com' },
        { key: 'b', label: 'Two', detail: 'Waiting', value: '2 d', href: 'https://example.com' },
      ],
    })
    expect(container.querySelector('[data-slot="inset"]')?.className).toContain('rounded-inset')
    expect(container.querySelector('[data-slot="row-list-row"]')?.className).toContain(
      'rounded-chip',
    )
    expect(container.querySelector('[data-slot="row-list-target"]')?.className).toContain(
      'rounded-chip',
    )
    expect(container.innerHTML).not.toContain('rounded-ctrl')
  })

  test('the row draws the hover surface when it does something: a link, a button or actions', () => {
    const hovers = (root: ParentNode): boolean[] =>
      [...root.querySelectorAll('[data-slot="row-list-row"]')].map((row) =>
        row.className.split(' ').includes('hover:bg-accent/60'),
      )
    const items: RowListItem[] = [
      { label: 'Link', href: 'https://example.com/a' },
      { label: 'Button', onClick: () => undefined },
      { label: 'Plain' },
    ]
    const bare = draw({ items })
    expect(hovers(bare.container)).toEqual([true, true, false])
    bare.unmount()
    const acting = draw({ items, actions: [{ id: 'pin', label: 'Pin', run: () => undefined }] })
    expect(hovers(acting.container)).toEqual([true, true, true])
  })

  test('bodyRows holds as few as one row, and its empty arm draws as one line', () => {
    const one = draw({ items: N04.slice(0, 1), bodyRows: 1 })
    const inset = one.container.querySelector<HTMLElement>('[data-slot="inset"]')!
    expect(inset.style.height).toBe('calc(var(--spacing) * (1 * var(--basalt-card-bar-row) + 6))')
    expect(one.container.querySelector('[data-slot="card-phase"]')?.className).not.toContain(
      'min-h-24',
    )
    one.unmount()
    const empty = draw({ items: [], bodyRows: 1 })
    expect(empty.container.querySelector('[data-slot="card-phase"]')?.className).not.toContain(
      'min-h-24',
    )
    empty.unmount()
    const three = draw({ bodyRows: 3 })
    expect(three.container.querySelector('[data-slot="card-phase"]')?.className).toContain(
      'min-h-24',
    )
  })

  test('a row is a link, a button or plain text', () => {
    const onClick = mock(() => undefined)
    const { container } = draw({
      items: [
        { label: 'a', href: 'https://example.com/a' },
        { label: 'b', onClick },
        { label: 'c' },
      ],
    })
    const targets = container.querySelectorAll('[data-slot="row-list-target"]')
    expect(targets).toHaveLength(2)
    expect(targets[0]!.tagName).toBe('A')
    fireEvent.click(targets[1]!)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  test('an empty list says so, and a caller cause replaces it', () => {
    expect(draw({ items: [] }).container.textContent).toContain('Nothing to list yet')
    const custom = draw({ items: [], empty: { cause: 'No windows today' } })
    expect(custom.container.textContent).toContain('No windows today')
  })

  test('a measured empty does not hide rows with a ready, stale, absent or query phase', () => {
    const query = { isPending: false, isError: false, error: null, data: N02 }
    for (const phase of ['ready', 'stale', undefined, query] as const) {
      const { container, unmount } = draw({ phase, empty: { cause: 'Nothing' } })
      expect(container.textContent).toContain('issue_1')
      expect(container.textContent).not.toContain('Nothing')
      unmount()
    }
  })

  test('a ready list with no rows shows its caller cause', () => {
    const { container } = draw({ phase: 'ready', items: [], empty: { cause: 'Nothing' } })
    expect(container.textContent).toContain('Nothing')
    expect(container.querySelector('[data-slot="row-list-row"]')).toBeNull()
  })

  test('the body holds the same height at every phase', () => {
    const heightOf = (root: ParentNode): string | undefined =>
      root.querySelector<HTMLElement>('[data-slot="inset"]')?.style.height
    const ready = draw({ bodyRows: 6, lines: 2 })
    expect(heightOf(ready.container)).toBe('calc(var(--spacing) * 78)')
    ready.unmount()
    const loading = draw({ bodyRows: 6, lines: 2, phase: 'loading' })
    expect(heightOf(loading.container)).toBe('calc(var(--spacing) * 78)')
  })

  test('a one-line body takes the 44 px step on a touch pointer', () => {
    const ready = draw({ bodyRows: 6 })
    const inset = ready.container.querySelector<HTMLElement>('[data-slot="inset"]')!
    expect(inset.className).toContain('pointer-coarse:[--basalt-card-bar-row:11]')
    expect(inset.style.height).toBe('calc(var(--spacing) * (6 * var(--basalt-card-bar-row) + 6))')
  })

  test('a long list says how many rows show', () => {
    const items = Array.from({ length: 9 }, (_, i) => ({ label: `row ${i}` }))
    const { container } = draw({ items, bodyRows: 4 })
    expect(container.querySelector('[data-slot="row-list-scroll-cue"]')?.textContent).toBe(
      '4 of 9 shown',
    )
  })
})

describe('RowList active row', () => {
  const current = (root: ParentNode): (string | null)[] =>
    [...root.querySelectorAll('[data-slot="row-list-row"] > :first-child')].map((el) =>
      el.getAttribute('aria-current'),
    )

  test('`active` marks the row of that key, whether a link, a button or plain text', () => {
    const items: RowListItem[] = [
      { key: 'a', label: 'Link', href: 'https://example.com/a' },
      { key: 'b', label: 'Button', onClick: () => undefined },
      { label: 'Plain' },
    ]
    const { container, rerender } = draw({ items, active: 'a' })
    expect(current(container)).toEqual(['true', null, null])
    rerender(<RowList title="Open Issues" items={items} active="b" />)
    expect(current(container)).toEqual([null, 'true', null])
    rerender(<RowList title="Open Issues" items={items} active="Plain" />)
    expect(current(container)).toEqual([null, null, 'true'])
    rerender(<RowList title="Open Issues" items={items} active={null} />)
    expect(current(container)).toEqual([null, null, null])
  })
})

describe('RowList inline actions', () => {
  const Pin = (): null => null
  const Trash = (): null => null
  const pin = { id: 'pin', label: 'Pin', icon: Pin, run: mock() }
  const remove = { id: 'remove', label: 'Remove', icon: Trash, destructive: true, run: mock() }
  const plain = { id: 'rename', label: 'Rename', run: mock() }
  const rooms: RowListItem[] = [
    { label: 'Team', href: 'https://example.com/room/1' },
    { label: 'Retro', href: 'https://example.com/room/2' },
  ]

  test('draws no button unless inlineActions asks, and the menu is unchanged', () => {
    const { container } = draw({ items: rooms, actions: [pin] })
    expect(
      container.querySelector('[data-slot="row-list-actions"] [data-slot="button"]'),
    ).toBeNull()
    expect(container.querySelector('[data-slot="row-list-actions"]')).toBeNull()
  })

  test('shows the first N iconed actions as named buttons beside the link, never inside it', () => {
    const { container } = draw({
      items: rooms,
      actions: [plain, pin, remove],
      inlineActions: 2,
    })
    const row = container.querySelector('[data-slot="row-list-row"]')!
    const buttons = [...row.querySelectorAll('[data-slot="row-list-actions"] [data-slot="button"]')]
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Pin', 'Remove'])
    const target = row.querySelector('[data-slot="row-list-target"]')!
    expect(target.tagName).toBe('A')
    expect(target.contains(buttons[0]!)).toBe(false)
    expect(
      container.querySelectorAll('[data-slot="row-list-actions"] [data-slot="button"]'),
    ).toHaveLength(4)
  })

  test('a button runs its action on its own row and does not follow the link', () => {
    const run = mock()
    const { container } = draw({
      items: rooms,
      actions: [{ ...pin, run }],
      inlineActions: 1,
    })
    const second = container.querySelectorAll('[data-slot="row-list-row"]')[1]!
    fireEvent.click(second.querySelector('[data-slot="row-list-actions"] [data-slot="button"]')!)
    expect(run).toHaveBeenCalledTimes(1)
    expect(run.mock.calls[0]![0]).toBe(rooms[1])
  })

  test('a disabled action is a disabled button and a destructive one is drawn in the bad ink', () => {
    const { container } = draw({
      items: rooms,
      actions: [{ ...pin, enabled: () => false }, remove],
      inlineActions: 2,
    })
    const [first, second] = container.querySelectorAll(
      '[data-slot="row-list-actions"] [data-slot="button"]',
    )
    expect(first!.hasAttribute('disabled') || first!.hasAttribute('data-disabled')).toBe(true)
    expect(second!.className).toContain('text-bad')
  })

  test('an action with an href is a link', () => {
    const { container } = draw({
      items: rooms,
      actions: [{ id: 'edit', label: 'Edit', icon: Pin, href: 'https://example.com/room/1/edit' }],
      inlineActions: 1,
    })
    const action = container.querySelector('[data-slot="row-list-actions"] [data-slot="button"]')!
    expect(action.tagName).toBe('A')
    expect(action.getAttribute('href')).toBe('https://example.com/room/1/edit')
  })
})

describe('RowList inline actions with a pinning focus', () => {
  const Pin = (): null => null
  test('a button click does not pin the row, a click on the row does', () => {
    const run = mock()
    function Pinning(): ReturnType<typeof RowList> {
      const focus = useChartFocus(N04, { announce: (d) => d.label, pinBy: (d) => d.key ?? d.label })
      return (
        <>
          <output data-testid="pinned">{String(focus.pinned)}</output>
          <RowList
            title="Open Issues"
            items={N04}
            actions={[{ id: 'pin', label: 'Pin', icon: Pin, run }]}
            inlineActions={1}
            focus={{ focus, id: (d) => d.key ?? d.label }}
          />
        </>
      )
    }
    const { container, getByTestId } = render(<Pinning />)
    const row = container.querySelectorAll('[data-slot="row-list-row"]')[0]!
    act(() => {
      fireEvent.click(row.querySelector('[data-slot="row-list-actions"] [data-slot="button"]')!)
    })
    expect(run).toHaveBeenCalledTimes(1)
    expect(getByTestId('pinned').textContent).toBe('null')
    act(() => {
      fireEvent.click(row)
    })
    expect(getByTestId('pinned').textContent).not.toBe('null')
  })
})

function Linked({ items }: { items: RowListItem[] }): ReturnType<typeof RowList> {
  const focus = useChartFocus(items, { announce: (d) => d.label })
  return (
    <>
      <output data-testid="index">{String(focus.index)}</output>
      <RowList title="Open Issues" items={items} focus={{ focus, id: (d) => d.key ?? d.label }} />
    </>
  )
}

describe('RowList focus', () => {
  test('pointing at a row focuses its item and leaving clears it', async () => {
    const { container, getByTestId } = render(<Linked items={N04} />)
    const rows = container.querySelectorAll('[data-slot="row-list-row"]')
    act(() => {
      fireEvent.pointerEnter(rows[1]!)
    })
    expect(getByTestId('index').textContent).toBe('1')
    expect(rows[1]!.hasAttribute('data-focused')).toBe(true)
    act(() => {
      fireEvent.pointerLeave(container.querySelector('ul')!)
    })
    await settle({ until: () => expect(getByTestId('index').textContent).toBe('null') })
  })

  test("a row's pointerover alone focuses it, as a pointer arriving from a removed chart node", () => {
    const { container, getByTestId } = render(<Linked items={N04} />)
    const rows = container.querySelectorAll('[data-slot="row-list-row"]')
    act(() => {
      fireEvent.pointerOver(rows[1]!, { relatedTarget: container.querySelector('ul')! })
    })
    expect(getByTestId('index').textContent).toBe('1')
  })

  test('the list is one tab stop that steps the shared focus with the arrow keys', () => {
    const { container, getByTestId } = render(<Linked items={N04} />)
    const list = container.querySelector('ul')!
    expect(list.getAttribute('tabindex')).toBe('0')
    act(() => {
      fireEvent.keyDown(list, { key: 'ArrowDown' })
    })
    expect(getByTestId('index').textContent).toBe('0')
    act(() => {
      fireEvent.keyDown(list, { key: 'End' })
    })
    expect(getByTestId('index').textContent).toBe('1')
    act(() => {
      fireEvent.keyDown(list, { key: 'Escape' })
    })
    expect(getByTestId('index').textContent).toBe('null')
  })
})

describe('RowList badge', () => {
  test('draws its badge beside the title', () => {
    const { container } = draw({ badge: { label: 'Warn', tone: 'warn' } })
    const band = container.querySelector('[data-slot="card-band"]')
    expect(band?.textContent).toContain('Warn')
  })

  test('a badge with an empty label draws no chip', () => {
    const { container } = draw({ badge: { label: '' } })
    expect(container.querySelector('[data-slot="card-band"] [data-slot="badge"]')).toBeNull()
  })
})

describe('RowList fresh rows', () => {
  test('draws a fresh label semibold and no other', () => {
    const { getByText } = render(
      <RowList title="Chats" items={[{ label: 'Unread', fresh: true }, { label: 'Read' }]} />,
    )
    expect(getByText('Unread').className).toContain('font-semibold')
    expect(getByText('Read').className).not.toContain('font-semibold')
  })
})
