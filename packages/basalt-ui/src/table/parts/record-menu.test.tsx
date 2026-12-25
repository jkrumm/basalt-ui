/**
 * What a record's menu offers wherever the table draws it: the same actions on a row, a gallery
 * card and a board card, the record's own address, and a cell's value as the cell shows it.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { copiedText, specOf } from '../core/kinds-spec'
import { createFormat } from '../../core/format'
import type { KindColumn } from '../contract'
import type { ExternalHref } from '../../core/ports'
import { renderTable } from '../invariants/harness'
import type { Row } from '../invariants/harness'
import { DataTable } from './data-table'
import { modelOf, useDataTable } from '../use-data-table'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

type Tagged = Row & { tags: readonly string[]; note: string | null }

const c = col<Tagged>()
const DATA = [
  { id: 'a', name: 'Acme', amount: 1, state: 'Eng', tags: ['alpha', 'beta'], note: null },
] satisfies Tagged[]
const url = (row: Tagged): ExternalHref => `https://example.com/rows/${row.id}`
const actions = [{ id: 'rename', label: 'Rename', run: () => undefined }]
const columns = [
  c.entity('name', { href: url }),
  c.tags('tags'),
  c.text('note'),
  c.status('state', { options: ['Eng'] }),
  c.actions(actions),
]
const names = (): string[] => screen.queryAllByRole('menuitem').map((el) => el.textContent ?? '')
const find = (container: HTMLElement, selector: string): HTMLElement =>
  container.querySelector(selector) as HTMLElement

function Layout({
  layout,
  contextMenu = true,
}: {
  layout: 'gallery' | 'board'
  contextMenu?: boolean
}): ReactElement {
  const table = useDataTable<Tagged>({
    id: 'records',
    label: 'Records',
    columns: [
      c.entity('name', { href: url }),
      c.select('state', { options: ['Eng', 'Ops'], commit: () => undefined, label: () => 'State' }),
      c.actions(actions),
    ],
    data: DATA,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    layouts: ['table', 'gallery', 'board'],
    contextMenu,
  })
  const model = modelOf(table)
  useEffect(() => {
    if (model.layout !== layout) model.setLayout(layout)
  })
  return <DataTable table={table} />
}

async function rightClick(target: HTMLElement): Promise<void> {
  fireEvent.contextMenu(target, { clientX: 10, clientY: 10 })
  await waitFor(() => expect(screen.queryAllByRole('menuitem').length).toBeGreaterThan(0))
  await settled()
}

async function copied(target: HTMLElement): Promise<string | undefined> {
  // The clipboard API is the secure context's; happy-dom's default is not one.
  const secure = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
  const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined)
  try {
    await rightClick(target)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy value' }))
    await settled()
    return write.mock.calls[0]?.[0]
  } finally {
    write.mockRestore()
    if (secure) Object.defineProperty(window, 'isSecureContext', secure)
    else Reflect.deleteProperty(window, 'isSecureContext')
  }
}

const LINK = ['Open in new tab', 'Copy link']

describe("a record's menu", () => {
  test('Copy value takes every tag a cell shows', async () => {
    const { container } = renderTable({ data: DATA, columns: columns as never })
    expect(await copied(find(container, 'tbody [data-column="tags"]'))).toBe('alpha, beta')
  })

  test('Copy value takes the figure or name a cell shows, never its words for a screen reader', () => {
    type Mark = {
      who: string
      crew: readonly string[]
      note: string
      change: number
      done: number
      shipped: number
    }
    const m = col<Mark>()
    const row: Mark = {
      who: 'Ada',
      crew: ['Ada', 'Lin'],
      note: 'first\nsecond',
      change: 0,
      done: 3,
      shipped: 1242,
    }
    const format = createFormat()
    const spark = { sentence: () => 'Min 0, max 5', points: () => [] }
    const read = (column: KindColumn<Mark>): string => copiedText(specOf(column), row, format, 0)
    expect(read(m.person('who', { role: () => 'Owner' }))).toBe('Ada')
    expect(read(m.people('crew'))).toBe('Ada, Lin')
    expect(read(m.text('note'))).toBe('first\nsecond')
    expect(read(m.delta('change', { polarity: 'up-good' }))).toBe('')
    expect(read(m.spark('trend', { ...spark, value: (r) => r.shipped }))).toBe('1,242')
    expect(read(m.spark('shape', spark))).toBe('')
    expect(
      read(
        m.meter('done', {
          segments: () =>
            ['good', 'good', 'good', 'neutral', 'neutral'].map((tone, i) => ({
              label: `step ${i + 1}`,
              tone: tone as 'good' | 'neutral',
            })),
        }),
      ),
    ).toBe('3/5')
    expect(read(m.meter('done', { max: 5, format: (n) => `${n} of 5` }))).toBe('3 of 5')
    expect(read(m.meter('done', { max: 5, fraction: true }))).toBe('3/5')
  })

  test('an absent cell offers no Copy value, so the dash is never copied', async () => {
    const { container } = renderTable({ data: DATA, columns: columns as never })
    await rightClick(find(container, 'tbody [data-column="note"]'))
    expect(names()).toEqual(['Rename', 'Open', ...LINK])
  })

  test('a gallery card carries the address its row does', async () => {
    render(<Layout layout="gallery" />)
    await waitFor(() =>
      expect(document.querySelector('[data-slot="table-gallery-open"]')).not.toBeNull(),
    )
    await rightClick(find(document.body, '[data-slot="table-gallery-open"]'))
    expect(names()).toEqual(['Rename', 'Open', ...LINK, 'Copy value'])
  })

  test("a board card lists the record's actions and its address, with one Open", async () => {
    render(<Layout layout="board" />)
    await waitFor(() => expect(document.querySelector('[data-slot="kanban-card"]')).not.toBeNull())
    await rightClick(find(document.body, '[data-slot="kanban-card"]'))
    await waitFor(() => expect(names()).toContain('Rename'))
    expect(names()).toEqual(expect.arrayContaining(['Rename', 'Open', ...LINK]))
    expect(names().filter((name) => name === 'Open')).toHaveLength(1)
  })

  test('contextMenu: false leaves a board card the browser menu and its button the actions', async () => {
    render(<Layout layout="board" contextMenu={false} />)
    await waitFor(() => expect(document.querySelector('[data-slot="kanban-card"]')).not.toBeNull())
    expect(fireEvent.contextMenu(find(document.body, '[data-slot="kanban-card"]'))).toBe(true)
    const button = find(document.body, '[data-slot="kanban-menu"]')
    fireEvent.pointerEnter(button)
    fireEvent.click(button)
    await waitFor(() => expect(names()).toContain('Rename'))
  })
})
