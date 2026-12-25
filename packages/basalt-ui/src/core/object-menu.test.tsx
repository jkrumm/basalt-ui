/**
 * One object's menu: its actions then the standard items, and the places where the browser keeps
 * its own menu (fields, prose, code, Shift).
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { BarList } from '../cards/bar-list'
import { EventList } from '../cards/event-list'
import { RowList } from '../cards/row-list'
import { StatCard } from '../cards/stat-card'
import { useChartFocus } from '../charts/focus'
import { Tabs, TabsList, TabsTrigger } from '../ui/tabs'
import { ObjectMenu, objectMenuChunk } from './object-menu'
import { useStandardActions } from './use-standard-actions'
import { bindActions, elementTarget } from './standard-actions'

// happy-dom draws no popover: the native menu of a tab only needs the two calls to exist.
beforeEach(() => {
  Object.assign(HTMLElement.prototype, {
    showPopover: () => undefined,
    hidePopover: () => undefined,
  })
})
afterEach(cleanup)

const names = (): string[] => screen.queryAllByRole('menuitem').map((el) => el.textContent ?? '')

const POINTS = [{ day: 'a' }, { day: 'b' }]

function LinkedRules({ ran }: { ran: string[] }) {
  const focus = useChartFocus(POINTS, { announce: (point) => point.day })
  return (
    <BarList
      title="Rules"
      items={[
        { label: 'first', value: 2 },
        { label: 'second', value: 1 },
      ]}
      actions={[{ id: 'drop', label: 'Drop', run: (row) => void ran.push(row.label) }]}
      focus={{ focus, series: () => 'rules' }}
    />
  )
}

function PlainRules() {
  const focus = useChartFocus(POINTS, { announce: (point) => point.day })
  return (
    <RowList
      title="Rules"
      items={[{ key: 'a', label: 'No secrets' }]}
      focus={{ focus, id: (point) => point.day }}
    />
  )
}

function Card() {
  const standard = useStandardActions()
  return (
    <ObjectMenu
      enabled
      groups={({ host }) => [
        bindActions([{ id: 'archive', label: 'Archive', run: () => undefined }], 'x'),
        standard({
          ...elementTarget(host.querySelector('a')),
          value: '42',
        }),
      ]}
    >
      {(menu) => (
        <div data-testid="card" {...menu}>
          <a href="https://example.com/x">Record</a>
          <input aria-label="field" />
          <div className="basalt-prose">
            <p data-testid="prose">Plain text</p>
          </div>
          <code data-testid="code">make check</code>
        </div>
      )}
    </ObjectMenu>
  )
}

describe('an object menu', () => {
  const REVIEW = [{ id: 'review', label: 'Review', run: () => undefined }]

  test('a text row with actions takes a tab stop, so the menu key reaches it', async () => {
    const { container } = render(
      <RowList title="Rules" items={[{ label: 'No secrets' }]} actions={REVIEW} />,
    )
    const row = container.querySelector('[data-slot="row-list-row"]') as HTMLElement
    expect(row.getAttribute('tabindex')).toBe('0')
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true })
    await waitFor(() => expect(names()).toEqual(['Review']))
  })

  test('an event with actions and nothing else to focus takes a tab stop', () => {
    const { container } = render(
      <EventList
        title="Activity"
        items={[{ id: 'e1', at: 0, title: 'merged' }]}
        actions={REVIEW}
      />,
    )
    const row = container.querySelector('[data-slot="event-list-row"]') as HTMLElement
    expect(row.getAttribute('tabindex')).toBe('0')
  })

  test('a list that is one tab stop leaves the key to the browser on a row with no menu', () => {
    render(<PlainRules />)
    const list = screen.getByRole('list', { name: 'Rules' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(fireEvent.keyDown(list, { key: 'ContextMenu' })).toBe(true)
  })

  test('a list that is one tab stop sends the menu key to the row its cursor is on', async () => {
    const ran: string[] = []
    render(<LinkedRules ran={ran} />)
    const list = screen.getByRole('list', { name: 'Rules' })
    // Both rows are one series, so the cursor on the second marks them both.
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ContextMenu' })
    await waitFor(() => expect(names()).toEqual(['Drop', 'Copy value']))
    // The popup takes the focus; the list keeps its cursor for when the focus comes back.
    fireEvent.blur(list, { relatedTarget: screen.getByRole('menuitem', { name: 'Drop' }) })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Drop' }))
    expect(ran).toEqual(['second'])
    await waitFor(() => expect(names()).toEqual([]))
    fireEvent.keyDown(list, { key: 'ContextMenu' })
    await waitFor(() => expect(names()).toEqual(['Drop', 'Copy value']))
  })

  test('a tab that names the props and gives them nothing keeps the browser menu', () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Notes">
          <TabsTrigger value="a" actions={undefined} onCloseOthers={undefined}>
            Only note
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    )
    expect(fireEvent.contextMenu(screen.getByRole('tab', { name: 'Only note' }))).toBe(true)
  })

  test('lists the actions, then the standard items its target gives', async () => {
    render(<Card />)
    expect(fireEvent.contextMenu(screen.getByTestId('card'))).toBe(false)
    await waitFor(() => expect(names().length).toBeGreaterThan(0))
    expect(names()).toEqual(['Archive', 'Open', 'Open in new tab', 'Copy link', 'Copy value'])
  })

  test('a word the right press itself selects does not take the menu away', () => {
    let collapsed = true
    let cleared = 0
    const rect = { left: 0, right: 100, top: 0, bottom: 100 }
    const selection = spyOn(window, 'getSelection').mockImplementation(
      () =>
        ({
          get isCollapsed() {
            return collapsed
          },
          rangeCount: 1,
          getRangeAt: () => ({ getClientRects: () => [rect] }),
          removeAllRanges: () => void cleared++,
        }) as unknown as Selection,
    )
    render(<Card />)
    const card = screen.getByTestId('card')
    const press = { button: 2, clientX: 10, clientY: 10 }
    // WebKit on macOS: nothing is selected at the press, the word under it is at the event.
    fireEvent.mouseDown(card, press)
    collapsed = false
    expect(fireEvent.contextMenu(card, press)).toBe(false)
    expect(cleared).toBe(1)
    cleanup()
    // The reader's own selection is there at the press: the browser keeps its menu.
    render(<Card />)
    fireEvent.mouseDown(screen.getByTestId('card'), press)
    expect(fireEvent.contextMenu(screen.getByTestId('card'), press)).toBe(true)
    expect(cleared).toBe(1)
    selection.mockRestore()
  })

  test('a linked figure that is still loading offers no Copy value', async () => {
    /** The native popover's rows: it draws buttons, not menu items. */
    const popover = (): string[] =>
      [...document.querySelectorAll('[data-slot="target-menu"] button')].map(
        (el) => el.textContent ?? '',
      )
    render(<StatCard title="Shipped" value={0} phase="loading" href="https://example.com/s" />)
    fireEvent.contextMenu(screen.getByRole('link', { name: 'Shipped' }))
    await waitFor(() => expect(popover()).toContain('Copy link'))
    expect(popover()).not.toContain('Copy value')
    cleanup()
    render(<StatCard title="Shipped" value={12} href="https://example.com/s" />)
    fireEvent.contextMenu(screen.getByRole('link', { name: 'Shipped' }))
    await waitFor(() => expect(popover()).toContain('Copy value'))
  })

  test('a field, prose, code and a Shift right click keep the browser menu', () => {
    render(<Card />)
    expect(fireEvent.contextMenu(screen.getByLabelText('field'))).toBe(true)
    expect(fireEvent.contextMenu(screen.getByTestId('prose'))).toBe(true)
    expect(fireEvent.contextMenu(screen.getByTestId('code'))).toBe(true)
    expect(fireEvent.contextMenu(screen.getByTestId('card'), { shiftKey: true })).toBe(true)
    expect(names()).toEqual([])
  })

  test('a list inside an article still answers: only text between target and part counts', () => {
    const { container } = render(
      <div className="basalt-prose">
        <RowList title="Rows" items={[{ label: 'one', onClick: () => undefined }]} />
      </div>,
    )
    const row = container.querySelector('[data-slot="row-list-row"]') as HTMLElement
    expect(fireEvent.contextMenu(row)).toBe(false)
  })

  test('a part with no action and no target keeps the browser menu', () => {
    const { container } = render(
      <>
        <RowList title="Rows" items={[{ label: 'inert' }]} />
        <EventList title="Events" items={[{ id: 'e', at: 0, title: 'Happened' }]} />
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">A</TabsTrigger>
          </TabsList>
        </Tabs>
      </>,
    )
    for (const slot of ['row-list-row', 'event-list-row', 'tabs-trigger']) {
      const part = container.querySelector(`[data-slot="${slot}"]`) as HTMLElement
      expect(fireEvent.contextMenu(part)).toBe(true)
    }
  })

  test('a tab lists its actions, Open and Close others', async () => {
    const { container } = render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a" onCloseOthers={() => undefined}>
            A
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    )
    fireEvent.contextMenu(container.querySelector('[data-slot="tabs-trigger"]') as HTMLElement)
    // A tab's menu is the native popover a card's menu uses, so a tab carries no menu library.
    await waitFor(() =>
      expect(
        [...container.querySelectorAll('[data-slot="target-menu"] button')].map(
          (el) => el.textContent,
        ),
      ).toEqual(['Open', 'Close others']),
    )
  })
})

describe('a popup chunk that fails', () => {
  test('after a long press that followed the touch preload, the part is not left open', async () => {
    const load = objectMenuChunk.load
    let fail: (error: Error) => void = () => undefined
    objectMenuChunk.load = () => new Promise((_, reject) => (fail = reject))
    try {
      render(<Card />)
      const card = screen.getByTestId('card')
      fireEvent.touchStart(card, { touches: [{ clientX: 5, clientY: 5 }] })
      await waitFor(() => expect(card.hasAttribute('data-popup-open')).toBe(true), {
        timeout: 2000,
      })
      fail(new Error('chunk'))
      await waitFor(() => expect(card.hasAttribute('data-popup-open')).toBe(false))
    } finally {
      objectMenuChunk.load = load
    }
  })
})
